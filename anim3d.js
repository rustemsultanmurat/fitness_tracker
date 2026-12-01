/* 3D-анимация техники упражнений (three.js).
   Манекен с костями и мышцами; руки и ноги решаются 2-звенным IK по целям (кисти/стопы),
   поэтому хват, опора стоп и траектории снарядов анатомически согласованы.
   Работающие мышцы подсвечены: красный — основные, оранжевый — вспомогательные; яркость растёт в фазе сокращения. */
(function () {
  'use strict';
  if (!window.THREE) { window.mountAnim = h => { h.innerHTML = '<div class="mut sm" style="padding:40px 10px;text-align:center">3D-анимация недоступна</div>'; }; return; }
  const T = THREE, rad = d => d * Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), VA = a => new T.Vector3(a[0], a[1], a[2]);
  const L = {th: .43, sh: .43, ua: .30, fa: .27}, HIPW = .09, SHW = .2;

  /* ---------- материалы ---------- */
  T.ColorManagement.enabled = true;
  const SKIN = 0xb2b4ba, MUSC = 0xeceaea;
  const skin = new T.MeshStandardMaterial({color: SKIN, roughness: .6, metalness: 0});
  const hair = new T.MeshStandardMaterial({color: 0xc9cace, roughness: .7});
  const shoe = new T.MeshStandardMaterial({color: 0xd2d3d7, roughness: .65}), sole = shoe;
  const eyeM = new T.MeshStandardMaterial({color: 0x30343b, roughness: .4});
  const shorts = new T.MeshStandardMaterial({color: 0x15171b, roughness: .85, transparent: true, opacity: 1});
  const fib = (() => {   // волокна мышц: светлые полосы разной яркости вдоль мышцы
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ececec'; g.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 1) { const v = 188 + Math.random() * 56; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1 + Math.random() * 2.5, 128); }
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(120,120,120,.2)'; g.fillRect(Math.random() * 256, 0, 1, 128); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1); t.anisotropy = 4; return t;
  })();
  const KEYS = ['chest','front_delt','side_delt','rear_delt','biceps','triceps','forearm','lats','traps','mid_back','abs','erector','glutes','quads','hamstrings','calves'];
  const MUS = {}; KEYS.forEach(k => MUS[k] = new T.MeshStandardMaterial({color: MUSC, roughness: .5, metalness: 0, map: fib, bumpMap: fib, bumpScale: .5}));
  const RULES = [[/верх груди|грудь/i,['chest']],[/трицепс/i,['triceps']],[/бицепс бедра/i,['hamstrings']],[/бицепс|брахиалис/i,['biceps']],[/передн/i,['front_delt']],
    [/средн/i,['side_delt']],[/задн/i,['rear_delt']],[/плечи/i,['front_delt','side_delt']],[/широчайш/i,['lats']],[/середина спины|ромбовид/i,['mid_back']],[/трапец/i,['traps']],
    [/предплеч/i,['forearm']],[/квадрицепс/i,['quads']],[/ягодиц/i,['glutes']],[/икр|камбал/i,['calves']],[/пресс|^кор/i,['abs']],[/разгибатели спины/i,['erector']]];
  const keysOf = list => { const s = new Set(); list.forEach(n => { const r = RULES.find(r => r[0].test(n)); if (r) r[1].forEach(k => s.add(k)); }); return s; };

  /* ---------- геометрия: лофт эллиптических сечений ---------- */
  function cr(a, f) { // Catmull-Rom по массиву чисел
    const n = a.length, i = Math.min(n - 2, Math.max(0, Math.floor(f))), t = f - i;
    const p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(n - 1, i + 2)];
    return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  }
  function loftGeo(prof, seg = 24) { // prof: [y, rx, rz, cx, cz]
    const n = prof.length, R = Math.max(10, n * 4), pos = [], uv = [], idx = [];
    const col = k => prof.map(p => p[k || 0]);
    const cols = [0, 1, 2, 3, 4].map(col);
    for (let i = 0; i < R; i++) {
      const f = i / (R - 1) * (n - 1), y = cr(cols[0], f), rx = Math.max(.0005, cr(cols[1], f)), rz = Math.max(.0005, cr(cols[2], f)), cx = cr(cols[3], f), cz = cr(cols[4], f);
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(cx + rx * Math.cos(a), y, cz + rz * Math.sin(a)); uv.push(j / seg, i / (R - 1)); }
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const shade = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const mat = k => typeof k === 'string' ? (k === 'skin' ? skin : MUS[k]) : k;
  function body(par, m, prof, p = [0, 0, 0], rot) { const x = shade(new T.Mesh(loftGeo(prof), mat(m))); x.position.set(p[0], p[1], p[2]); if (rot) x.rotation.set(rot[0], rot[1], rot[2]); par.add(x); return x; }
  function fus(par, key, p, len, rx, rz, o = {}) { // веретенообразная мышца, тянется вниз (или вверх при o.up)
    const a = o.a || .45, N = 9, pr = [];
    for (let i = 0; i < N; i++) { const t = i / (N - 1), tt = Math.pow(t, Math.log(.5) / Math.log(a)), r = Math.pow(Math.max(0, Math.sin(Math.PI * tt)), .7); pr.push([-t * len, rx * r, rz * r, 0, 0]); }
    return body(par, key, pr, p, o.up ? [Math.PI, 0, o.rz || 0] : o.r);
  }
  const sph = new T.SphereGeometry(1, 24, 16);
  function ell(par, m, p, r, rot) { const x = shade(new T.Mesh(sph, mat(m))); x.position.set(p[0], p[1], p[2]); x.scale.set(r[0], r[1], r[2]); if (rot) x.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); par.add(x); return x; }
  const grp = (par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); return g; };

  /* ---------- сцена ---------- */
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xe8eeff, 0x3a2a1c, .7));
  const sun = new T.DirectionalLight(0xfff4e8, .95); sun.position.set(2.2, 4.5, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: .5, far: 12}); sun.shadow.bias = -.0006; sun.shadow.radius = 4;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xaac0ff, .45); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const fill = new T.DirectionalLight(0xffffff, .25); fill.position.set(-3, 1, 3); scene.add(fill);
  const wood = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    for (let y = 0; y < 512; y += 64) { const row = y / 64; for (let x = -(row % 2) * 128; x < 512; x += 256) {
      const l = 33 + Math.random() * 8; g.fillStyle = `hsl(28,48%,${l}%)`; g.fillRect(x, y, 254, 62);
      for (let k = 0; k < 14; k++) { g.fillStyle = `hsla(26,45%,${l - 8}%,.35)`; g.fillRect(x, y + Math.random() * 60, 254, 1); } } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(6, 6); t.anisotropy = 4; return t;
  })();
  const wallM = new T.MeshStandardMaterial({color: 0x3b3c41, roughness: 1, side: T.BackSide});
  const room = new T.Mesh(new T.BoxGeometry(16, 6, 16), [wallM, wallM, new T.MeshStandardMaterial({color: 0x2a2b2f, roughness: 1, side: T.BackSide}), new T.MeshStandardMaterial({color: 0xffffff, map: wood, roughness: .55, side: T.BackSide}), wallM, wallM]);
  room.position.y = 3; room.receiveShadow = true; scene.add(room);

  /* ---------- фигура (мужской атлетичный манекен ~177 см) ---------- */
  const F = {};
  F.root = grp(scene, 0, .94, 0);
  F.pel = grp(F.root, 0, 0, 0);
  // таз и поясница
  body(F.pel, 'skin', [[-.12,.01,.01,0,0],[-.09,.1,.085,0,-.012],[-.04,.165,.11,0,-.014],[.03,.168,.112,0,-.012],[.1,.15,.104,0,0],[.18,.14,.098,0,.002],[.25,.146,.102,0,.004],[.27,.01,.01,0,.004]]);
  body(F.pel, shorts, [[-.13,.01,.01,0,0],[-.1,.12,.1,0,-.012],[-.04,.176,.122,0,-.014],[.04,.178,.124,0,-.012],[.085,.16,.112,0,0],[.1,.01,.01,0,0]]);
  F.chest = grp(F.pel, 0, .22, 0);
  // грудная клетка и плечевой пояс
  body(F.chest, 'skin', [[-.04,.01,.01,0,.004],[-.02,.145,.1,0,.004],[.04,.158,.108,0,.008],[.12,.178,.118,0,.012],[.2,.19,.118,0,.008],[.27,.17,.1,0,-.004],[.33,.115,.078,0,-.014],[.38,.06,.056,0,-.014],[.4,.01,.01,0,-.014]]);
  [1, -1].forEach(s => {
    ell(F.chest, 'skin', [s * .135, .275, -.012], [.085, .045, .06], [0, 0, -s * .25]);          // ключица/надплечье
    // грудные: верхний и нижний пучки
    ell(F.chest, 'chest', [s * .082, .215, .098], [.088, .05, .034], [0, s * .12, s * .28]);
    ell(F.chest, 'chest', [s * .088, .15, .108], [.097, .055, .032], [0, s * .08, -s * .14]);
    ell(F.chest, 'chest', [s * .15, .19, .075], [.04, .06, .035], [0, 0, 0]);
    // широчайшая, ромбовидная, подостная
    ell(F.chest, 'lats', [s * .125, .06, -.07], [.062, .17, .034], [0, 0, -s * .28]);
    ell(F.chest, 'lats', [s * .15, .2, -.075], [.04, .03, .03]);
    ell(F.chest, 'mid_back', [s * .13, .235, -.098], [.065, .05, .022], [0, 0, s * .2]);
    ell(F.chest, 'mid_back', [s * .05, .17, -.108], [.045, .075, .02], [0, 0, s * .1]);
    for (let k = 0; k < 4; k++) ell(F.chest, 'abs', [s * (.152 - k * .004), .125 - k * .037, .05 - k * .006], [.02, .02, .03], [0, 0, s * .4]);   // зубчатые
    // трапеция: верх, середина, низ
    ell(F.chest, 'traps', [s * .075, .325, -.045], [.09, .035, .032], [0, 0, -s * .32]);
    ell(F.chest, 'traps', [s * .055, .235, -.108], [.085, .06, .02], [0, 0, -s * .12]);
    ell(F.chest, 'traps', [s * .03, .1, -.108], [.05, .11, .018], [0, 0, 0]);
    // пресс (прямая + косые), поясничные разгибатели, ягодицы
    [.065, .125, .185].forEach((y, k) => ell(F.pel, 'abs', [s * .032, y, .099 - k * 0], [.031, .027, .018]));
    ell(F.pel, 'abs', [s * .032, .245, .1], [.033, .03, .018]);
    ell(F.pel, 'abs', [s * .122, .14, .03], [.024, .09, .055], [0, 0, s * .12]);
    fus(F.pel, 'erector', [s * .042, .28, -.088], .36, .036, .03, {up: false, r: [Math.PI, 0, 0], a: .5});
    ell(F.pel, 'glutes', [s * .088, -.02, -.1], [.092, .088, .066], [.2, 0, 0]);
    ell(F.pel, 'glutes', [s * .13, .06, -.068], [.05, .055, .04]);
  });
  // шея и голова
  F.neck = grp(F.chest, 0, .36, 0);
  body(F.neck, 'skin', [[-.03,.065,.06,0,-.01],[.03,.052,.052,0,0],[.1,.05,.05,0,.004],[.14,.045,.045,0,.01]]);
  [1, -1].forEach(s => fus(F.neck, 'traps', [s * .03, .09, .035], .15, .016, .016, {a: .5, r: [0, 0, -s * .3]}));
  F.head = grp(F.neck, 0, .1, 0);
  ell(F.head, 'skin', [0, .115, -.006], [.088, .108, .098]);          // череп
  ell(F.head, 'skin', [0, .045, .03], [.074, .062, .082]);            // челюсть
  ell(F.head, 'skin', [0, .016, .074], [.032, .028, .03]);            // подбородок
  ell(F.head, 'skin', [0, .078, .097], [.014, .028, .022], [.2, 0, 0]); // нос
  ell(F.head, 'skin', [0, .108, .086], [.062, .014, .022]);           // надбровье
  ell(F.head, hair, [0, .15, -.014], [.093, .08, .1]);                // волосы
  [1, -1].forEach(s => { ell(F.head, 'skin', [s * .092, .085, 0], [.011, .03, .02]); ell(F.head, eyeM, [s * .032, .098, .092], [.008, .008, .006]); });

  F.arm = [1, -1].map(s => {
    const ua = grp(F.chest, s * .2, .25, 0), fa = grp(ua, 0, -L.ua, 0);
    body(ua, 'skin', [[.03,.036,.036,0,0],[0,.048,.046,0,0],[-.06,.042,.04,0,0],[-.16,.038,.036,0,0],[-.26,.033,.032,0,0],[-.31,.03,.03,0,0]]);
    ell(ua, 'skin', [0, 0, 0], [.056, .056, .056]);
    // дельты
    fus(ua, 'front_delt', [0, .045, .033], .16, .03, .029, {a: .3});
    fus(ua, 'side_delt', [s * .04, .05, 0], .16, .027, .042, {a: .3});
    fus(ua, 'rear_delt', [0, .045, -.036], .16, .031, .029, {a: .3});
    // бицепс (две головки), трицепс (три головки)
    fus(ua, 'biceps', [s * .013, -.04, .034], .23, .024, .032, {a: .45}); fus(ua, 'biceps', [-s * .013, -.04, .032], .23, .022, .03, {a: .42});
    fus(ua, 'triceps', [s * .028, -.04, -.032], .23, .03, .032, {a: .4}); fus(ua, 'triceps', [-s * .006, -.035, -.038], .25, .032, .032, {a: .4});
    // предплечье + кисть
    body(fa, 'skin', [[.03,.036,.036,0,0],[0,.04,.04,0,0],[-.05,.04,.04,0,0],[-.12,.034,.032,0,0],[-.2,.026,.025,0,0],[-.27,.022,.02,0,0]]);
    ell(fa, 'skin', [0, 0, 0], [.04, .04, .04]);
    fus(fa, 'forearm', [0, -.008, .012], .22, .038, .034, {a: .25}); fus(fa, 'forearm', [s * .006, -.008, -.016], .21, .033, .03, {a: .25});
    ell(fa, 'skin', [0, -.305, .006], [.04, .045, .022]);                                   // ладонь
    for (let k = 0; k < 4; k++) ell(fa, 'skin', [(k - 1.5) * .02, -.345, .022], [.01, .026, .012]);   // пальцы (сжатые)
    ell(fa, 'skin', [-s * .036, -.31, .02], [.012, .03, .012], [0, 0, -s * .5]);            // большой палец
    return {ua, fa};
  });
  F.leg = [1, -1].map(s => {
    const th = grp(scene, s * HIPW, .94, 0), sh = grp(th, 0, -L.th, 0), foot = grp(scene, 0, 0, 0);
    body(th, 'skin', [[.02,.07,.07,0,0],[0,.086,.084,0,-.004],[-.1,.082,.08,0,0],[-.2,.068,.068,0,.004],[-.33,.052,.054,0,.006],[-.43,.046,.046,0,0]]);
    ell(th, 'skin', [0, -L.th, 0], [.06, .06, .06]);
    body(th, shorts, [[.03,.01,.01,0,0],[.02,.132,.122,0,0],[-.06,.13,.124,0,0],[-.13,.118,.112,0,0],[-.145,.01,.01,0,0]]);
    fus(th, 'quads', [0, -.04, .062], .33, .04, .036, {a: .5}); fus(th, 'quads', [s * .06, -.05, .038], .34, .045, .044, {a: .4}); fus(th, 'quads', [-s * .05, -.12, .046], .26, .042, .038, {a: .7});
    fus(th, 'hamstrings', [s * .036, -.04, -.052], .36, .043, .04, {a: .45}); fus(th, 'hamstrings', [-s * .036, -.04, -.052], .36, .041, .037, {a: .45});
    body(sh, 'skin', [[.03,.046,.046,0,0],[0,.05,.05,0,0],[-.1,.046,.05,0,-.012],[-.22,.036,.038,0,-.004],[-.34,.03,.03,0,.002],[-.43,.027,.027,0,0]]);
    fus(sh, 'calves', [-s * .026, -.01, -.044], .27, .04, .038, {a: .3}); fus(sh, 'calves', [s * .026, -.01, -.04], .25, .037, .034, {a: .3}); fus(sh, 'calves', [0, -.1, -.03], .24, .034, .028, {a: .4});
    // стопа: кроссовок
    ell(foot, shoe, [0, -.045, .07], [.044, .032, .12]); ell(foot, shoe, [0, -.025, -.012], [.036, .05, .046]);
    for (let k = 0; k < 5; k++) ell(foot, shoe, [(k - 2) * .016, -.062, .185 - Math.abs(k - 1.2) * .006], [.011, .011, .02]);
    return {th, sh, foot};
  });
  F.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  F.leg.forEach(l => { l.th.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); l.foot.traverse(o => { if (o.isMesh) o.castShadow = true; }); });

  /* ---------- IK ---------- */
  const _x = new T.Vector3(), _m = new T.Matrix4();
  function orient(g, down, ant, parentQ) {
    const y = down.clone().negate(), z = ant.clone().addScaledVector(y, -ant.dot(y));
    if (z.lengthSq() < 1e-8) z.set(0, 0, 1).addScaledVector(y, -y.z);
    z.normalize(); _x.crossVectors(y, z);
    const q = new T.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, y, z));
    g.quaternion.copy(parentQ.clone().invert().multiply(q)); return q;
  }
  function limb(S, Tg, pole, L1, L2, ant, G1, G2, parentQ) {
    const dv = Tg.clone().sub(S), d = dv.length() || 1e-6, dir = dv.clone().divideScalar(d);
    const dc = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, d));
    const Tc = S.clone().addScaledVector(dir, dc);
    const a = (L1 * L1 - L2 * L2 + dc * dc) / (2 * dc), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pp = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (pp.lengthSq() < 1e-6) pp.set(0, 0, 1).addScaledVector(dir, -dir.z);
    pp.normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(pp, h), av = pp.clone().multiplyScalar(ant);
    const q1 = orient(G1, E.clone().sub(S).normalize(), av, parentQ);
    orient(G2, Tc.clone().sub(E).normalize(), av, q1);
    return Tc;
  }

  /* ---------- позы ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const bez = (a, m, b, t) => { const u = 1 - t, c = 2 * m - (a + b) / 2; return u * u * a + 2 * u * t * c + t * t * b; };
  function samp(an, k, t) {
    const a = an.A[k], b = an.B && an.B[k] !== undefined ? an.B[k] : a, m = an.M && an.M[k];
    if (typeof a === 'number') return m !== undefined ? bez(a, m, b, t) : lerp(a, b, t);
    return a.map((x, i) => m ? bez(x, m[i], b[i], t) : lerp(x, b[i], t));
  }
  const BENCH = [{p:[0,.40,-.1], s:[.34,.1,1.3]}, {p:[0,.2,-.55], s:[.3,.4,.06]}, {p:[0,.2,.35], s:[.3,.4,.06]}];
  const SEAT = (y = .4) => ({p:[0,y - .03,0], s:[.4,.07,.42]});
  const BACKPAD = {p:[0,.95,-.18], s:[.38,.9,.06]};
  const BARUP = [{p:[0,2.1,0], s:[1.3,.04,.04]}, {p:[.68,1.05,0], s:[.06,2.1,.06]}, {p:[-.68,1.05,0], s:[.06,2.1,.06]}];
  const P0 = [.93, 0];

  const AN = {
    bench: {cam:[-40,20,3.2,.65], ct:'B', hmode:'free', headk:0, eq:BENCH,
      A:{P:[.57,0], lean:-90, h:[.27,.74,-.36], hp:[1,-1,.4], f:[.22,.1,.45], fp:[0,1,.4]}, B:{h:[.24,1.12,-.45]}},
    incline: {cam:[-55,20,3.4,.8], ct:'B', hmode:'free', headk:0,
      eq:[{p:[0,.61,-.16], s:[.34,.75,.07], r:[-45,0,0]}, {p:[0,.38,.2], s:[.34,.07,.35]}, {p:[0,.19,.1], s:[.06,.38,.06]}],
      A:{P:[.5,.15], lean:-45, h:[.27,.93,-.09], hp:[1,-1,.2], f:[.25,.08,.45], fp:[0,1,.4]}, B:{h:[.24,1.32,.08]}},
    seatrow: {cam:[-50,12,3.8,.75], ct:'B', hmode:'free', headk:.2, anchor:[0,.84,1.7], eq:[SEAT(.4), {p:[0,.2,.72], s:[.5,.4,.05]}],
      A:{P:[.47,0], lean:12, h:[.11,.84,.6], hp:[.5,-1,-.5], f:[.12,.22,.62], fp:[0,1,.2]}, B:{lean:-8, h:[.12,.84,.16], hp:[.6,.2,-1]}},
    row: {cam:[150,14,3.6,.8], ct:'B', hmode:'free', headk:.75, eq:[],
      A:{P:[.82,-.18], lean:62, h:[.24,.49,.26], hp:[.3,.3,-1], f:[.14,.08,0], fp:[0,.2,1]}, B:{h:[.22,.85,.02], hp:[.5,.2,-1]}},
    rear: {cam:[150,14,3.6,.8], ct:'B', hmode:'free', headk:.75, eq:[],
      A:{P:[.82,-.18], lean:60, h:[.2,.5,.3], hp:[0,-.3,-1], f:[.14,.08,0], fp:[0,.2,1]}, B:{h:[.55,1,.22]}, M:{h:[.42,.76,.28]}},
    ohp: {cam:[-35,10,3.6,.95], ct:'B', hmode:'free', headk:0, eq:[SEAT(.4), BACKPAD],
      A:{P:[.47,0], lean:0, h:[.34,1.12,.05], hp:[1,-1,-.2], f:[.17,.08,.34], fp:[0,1,.4]}, B:{h:[.2,1.47,.02], hp:[1,-.4,-.2]}},
    pulldown: {cam:[160,10,3.8,1.0], ct:'B', hmode:'free', headk:.2, anchor:[0,2.35,.15], eq:[SEAT(.4), {p:[0,.64,.3], s:[.38,.08,.32]}],
      A:{P:[.47,-.02], lean:-10, h:[.36,1.45,.03], hp:[.5,-1,-.5], f:[.17,.08,.38], fp:[0,1,.2]}, B:{lean:-16, h:[.29,1.14,.12], hp:[.5,-1,-.7]}},
    pullup: {cam:[160,8,4.6,1.15], ct:'B', hmode:'free', headk:0, eq:BARUP,
      A:{P:[1.05,0], lean:3, h:[.3,2.1,.05], hp:[.5,.5,-1], f:[.1,.27,-.12], fp:[0,.2,1]}, B:{P:[1.52,-.14], lean:-12, hp:[.6,-1,-.4], f:[.1,.62,-.4]}},
    lat: {cam:[-22,8,3.6,.95], ct:'B', hmode:'free', headk:0, eq:[],
      A:{P:P0, h:[.26,.86,.03], hp:[.3,-1,-.5], f:[.12,.08,0], fp:[0,.2,1]}, B:{h:[.74,1.4,.1], hp:[.2,-1,-.4]}, M:{h:[.59,1.02,.06]}},
    curl: {cam:[-30,8,3.5,.95], ct:'B', hmode:'free', headk:0, eq:[],
      A:{P:P0, h:[.25,.86,.1], hp:[.2,-1,-.4], f:[.12,.08,0], fp:[0,.2,1]}, B:{h:[.2,1.27,.27]}, M:{h:[.22,1.1,.31]}},
    pushdown: {cam:[-30,8,3.6,.95], ct:'B', hmode:'free', headk:.2, anchor:[0,2.35,.35], eq:[],
      A:{P:P0, lean:8, h:[.14,1.12,.3], hp:[.4,-1,-.5], f:[.12,.08,0], fp:[0,.2,1]}, B:{h:[.15,.84,.12]}, M:{h:[.17,.92,.26]}},
    skull: {cam:[-55,25,3.3,.7], ct:'A', hmode:'free', headk:0, eq:BENCH,
      A:{P:[.57,0], lean:-90, h:[.16,1.1,-.47], hp:[.3,1,0], f:[.22,.1,.45], fp:[0,1,.4]}, B:{h:[.14,.73,-.7]}, M:{h:[.17,1.02,-.66]}},
    ohext: {cam:[-70,8,4.5,1.05], ct:'A', hmode:'free', headk:0, eq:[],
      A:{P:P0, h:[.06,1.93,-.02], hp:[0,1,-.3], f:[.12,.08,0], fp:[0,.2,1]}, B:{h:[.06,1.55,-.15]}, M:{h:[.08,1.82,-.24]}},
    squat: {cam:[-70,8,3.6,.85], ct:'A', hmode:'back', hx:.3, headk:.4,
      A:{P:[.92,0], lean:4, hp:[.4,-.6,-1], f:[.2,.08,0], fp:[0,.2,1]}, B:{P:[.5,-.3], lean:48}, eq:[]},
    fsquat: {cam:[-70,8,3.6,.85], ct:'A', hmode:'front', hx:.12, headk:.4,
      A:{P:[.92,0], lean:2, hp:[.2,.3,1], f:[.2,.08,0], fp:[0,.2,1]}, B:{P:[.52,-.24], lean:36}, eq:[]},
    legpress: {cam:[-70,15,3.8,.6], ct:'B', hmode:'free', headk:0, load0:1,
      eq:[{p:[0,.55,-.45], s:[.4,.9,.08], r:[-50,0,0]}, {p:[0,.28,-.05], s:[.4,.07,.4]}, {follow:1, p:[0,0,.1], s:[.7,.5,.05], r:[-35,0,0]}],
      A:{P:[.36,-.15], lean:-50, h:[.27,.52,-.12], hp:[.5,-1,0], f:[.2,.62,.3], fp:[.2,1,.3], pitch:-1.25}, B:{f:[.2,.82,.56]}},
    rdl: {cam:[-75,8,3.5,.85], ct:'A', hmode:'hang', hz:0, headk:.7, eq:[],
      A:{P:[.92,0], lean:3, hp:[.3,.3,-1], f:[.12,.08,0], fp:[0,.2,1]}, B:{P:[.85,-.3], lean:60}},
    hyper: {cam:[-75,8,3.5,.85], ct:'A', hmode:'chest', headk:.7, eq:[],
      A:{P:[.92,0], lean:3, hp:[.5,-.5,.5], f:[.12,.08,0], fp:[0,.2,1]}, B:{P:[.85,-.3], lean:62}},
    legcurl: {cam:[140,30,3.5,.6], ct:'B', hmode:'free', headk:0,
      eq:[{p:[0,.46,-.3], s:[.32,.08,1.4]}],
      A:{P:[.56,.05], lean:90, h:[.2,.52,.72], hp:[.5,-1,.3], f:[.1,.58,-.8], fp:[0,-.5,-1], pitch:.3}, B:{f:[.1,.96,-.23]}, M:{f:[.1,.87,-.68]}},
    legcurls: {cam:[-115,14,3.6,.55], ct:'B', hmode:'free', headk:0,
      eq:[SEAT(.4), {p:[0,.85,-.18], s:[.38,.9,.06]}, {p:[0,.62,.28], s:[.3,.08,.3]}],
      A:{P:[.48,-.02], lean:-6, h:[.3,.62,.12], hp:[.5,-1,0], f:[.1,.62,.86], fp:[0,1,.2]}, B:{f:[.1,.1,.3]}, M:{f:[.1,.2,.72]}},
    legext: {cam:[-80,12,3.6,.55], ct:'B', hmode:'free', headk:0, eq:[SEAT(.4), {p:[0,.85,-.18], s:[.38,.9,.06]}],
      A:{P:[.48,-.02], lean:-8, h:[.3,.6,.12], hp:[.5,-1,0], f:[.1,.14,.46], fp:[0,1,.2]}, B:{f:[.1,.52,.87]}, M:{f:[.1,.2,.73]}},
    calf: {cam:[150,6,3.4,.8], ct:'B', hmode:'hang', hz:0, headk:0, eq:[],
      A:{P:P0, hp:[.3,.3,-.6], f:[.12,.08,0], fp:[0,.2,1], pitch:0}, B:{P:[1.04,.02], f:[.12,.18,.03], pitch:.5}},
    calfs: {cam:[140,12,3.4,.5], ct:'B', hmode:'free', headk:0, eq:[SEAT(.5), {p:[0,.7,.3], s:[.32,.12,.14]}],
      A:{P:[.55,0], lean:-4, h:[.22,.66,.3], hp:[.5,-1,0], f:[.12,.1,.44], fp:[0,1,.1], pitch:0}, B:{f:[.12,.2,.46], pitch:.5}},
    crunchm: {cam:[-80,10,3.4,.7], ct:'B', hmode:'chest', headk:.3, eq:[SEAT(.4), BACKPAD],
      A:{P:[.46,0], lean:-8, curl:0, hp:[.5,-.5,.5], f:[.16,.1,.4], fp:[0,1,.3]}, B:{P:[.44,.02], lean:20, curl:40}},
    crunchc: {cam:[-80,10,3.4,.85], ct:'B', hmode:'head', headk:.3, anchor:[0,2.35,.2], eq:[{p:[0,.02,-.2], s:[.4,.04,1]}],
      A:{P:[.5,0], lean:0, curl:0, hp:[.5,-.5,.5], f:[.1,.07,-.42], fp:[0,-.5,1], pitch:1}, B:{P:[.46,-.05], lean:30, curl:50}},
    hangraise: {cam:[-75,6,4.6,1.1], ct:'B', hmode:'free', headk:0, eq:BARUP,
      A:{P:[1.06,0], lean:0, h:[.22,2.1,0], hp:[.5,.3,-.3], f:[.1,.22,-.03], fp:[0,.2,1]}, B:{P:[1.05,-.06], lean:-8, f:[.1,1.08,.8]}, M:{f:[.1,.5,.58]}},
    plank: {cam:[-80,10,3.8,.3], ct:'A', hmode:'free', headk:.5, eq:[],
      A:{P:[.32,-.2], lean:80, h:[.12,.06,.52], hp:[.5,-.5,-1], f:[.1,.2,-1], fp:[0,.5,1], pitch:1}, B:{P:[.34,-.2], lean:79}},
    lunge: {cam:[-70,10,4.1,.8], ct:'A', hmode:'hang', hz:0, headk:.6, eq:[{p:[0,.225,-.55], s:[.36,.45,.35]}],
      A:{P:[.8,-.05], lean:6, hp:[.3,.3,-.6], f:[.12,.08,.4], fR:[-.12,.53,-.55], fp:[0,.3,1], fpR:[0,-1,.1], pitch:0, pitchR:.6}, B:{P:[.45,-.03], lean:12}}
  };

  /* ---------- снаряды ---------- */
  const EQ = new T.Group(); scene.add(EQ);
  const gray = new T.MeshStandardMaterial({color: 0xaeb2b9, roughness: .45, metalness: .5}), padM = new T.MeshStandardMaterial({color: 0x17181c, roughness: .8}), plate = new T.MeshStandardMaterial({color: 0x121316, roughness: .55, metalness: .15}), steel = new T.MeshStandardMaterial({color: 0xb4bcc8, roughness: .35, metalness: .7});
  function cylX(r, len, mat) { const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 14), mat); m.rotation.z = Math.PI / 2; return m; }
  function clearEq() { while (EQ.children.length) { const c = EQ.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } }
  let cur = null;
  function buildEq(an, load) {
    clearEq(); const o = {follow: [], bar: null, dbs: [], lines: [], handle: null};
    (an.eq || []).forEach(e => {
      const isPad = !e.follow && ((e.s[1] <= .1 && e.s[2] >= .3 && e.s[0] >= .32) || (e.s[2] <= .08 && e.s[1] >= .5 && e.s[0] >= .34));
      const m = new T.Mesh(new T.BoxGeometry(e.s[0], e.s[1], e.s[2]), isPad ? padM : gray); m.castShadow = true; m.receiveShadow = true;
      m.position.set(e.p[0], e.p[1], e.p[2]); if (e.r) m.rotation.set(rad(e.r[0]), rad(e.r[1] || 0), rad(e.r[2] || 0));
      EQ.add(m); if (e.follow) o.follow.push({m, off: e.p});
    });
    const disc = (g, x, r, th) => { const d = cylX(r, th, plate); d.position.x = x; g.add(d); };
    if (load === 'bar') { o.bar = new T.Group(); o.bar.add(cylX(.014, 1.5, steel)); [.6, .65, -.6, -.65].forEach(x => disc(o.bar, x, .2, .05)); [.56, -.56].forEach(x => disc(o.bar, x, .02, .05)); EQ.add(o.bar); }
    if (load === 'db' || load === 'dbn') for (let i = 0; i < 2; i++) { const g = new T.Group(); g.add(cylX(.014, .14, steel)); [.07, -.07].forEach(x => disc(g, x, .07, .035)); if (load === 'dbn') g.rotation.y = Math.PI / 2; EQ.add(g); o.dbs.push(g); }
    if (load === 'db1') { o.bar = new T.Group(); o.bar.add(cylX(.014, .2, steel)); [.11, -.11].forEach(x => disc(o.bar, x, .085, .04)); EQ.add(o.bar); }
    if (load === 'cable' && an.anchor) {
      o.handle = cylX(.014, 1, steel); EQ.add(o.handle);
      const anc = new T.Mesh(new T.BoxGeometry(.12, .08, .12), gray); anc.position.set(...an.anchor); EQ.add(anc);
      for (let i = 0; i < 2; i++) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)); const l = new T.Line(g, new T.LineBasicMaterial({color: 0xcfd8e6})); l.frustumCulled = false; EQ.add(l); o.lines.push(l); }
    }
    return o;
  }

  /* ---------- рендер ---------- */
  let renderer = null, view = {az: 0, el: 15, d: 3.5, ty: .85, azT: 0};
  function ensureRenderer() {
    if (renderer) return true;
    try {
      renderer = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: false});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0, 0);
      renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .85;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      const c = renderer.domElement; c.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab';
      let drag = null;
      c.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY}; c.setPointerCapture(e.pointerId); });
      c.addEventListener('pointermove', e => { if (!drag) return; view.azT -= (e.clientX - drag.x) * .5; view.az = view.azT; view.el = Math.max(-10, Math.min(70, view.el + (e.clientY - drag.y) * .3)); drag = {x: e.clientX, y: e.clientY}; });
      c.addEventListener('pointerup', () => drag = null); c.addEventListener('pointercancel', () => drag = null);
      return true;
    } catch (e) { renderer = null; return false; }
  }
  const camera = new T.PerspectiveCamera(32, 1, .1, 50);

  window.mountAnim = function (host, exId) {
    const ex = EX[exId], an = AN[ex.a] || AN.squat;
    if (!ensureRenderer()) { host.innerHTML = '<div class="mut sm" style="padding:40px 10px;text-align:center">WebGL недоступен в этом браузере</div>'; return; }
    host.innerHTML = ''; host.appendChild(renderer.domElement);
    const w = host.clientWidth || 340, h = host.clientHeight || 280;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const btn = document.createElement('button'); btn.className = 'viewbtn'; btn.textContent = '⟳ Ракурс';
    btn.onclick = (e) => { e.stopPropagation(); view.azT += 90; }; host.appendChild(btn);
    const hint = document.createElement('div'); hint.className = 'viewhint'; hint.textContent = 'Крути пальцем'; host.appendChild(hint);
    view = {az: an.cam[0], azT: an.cam[0], el: an.cam[1], d: an.cam[2] * 1.05, ty: an.cam[3]};
    const p = keysOf(ex.m), s = keysOf(ex.m2); p.forEach(k => s.delete(k));
    cur = {host, an, ex, eq: buildEq(an, ex.l), p, s, t0: performance.now()};
  };

  function apply(t, time) {
    const an = cur.an, P = {}; Object.keys(an.A).forEach(k => P[k] = samp(an, k, t));
    const lean = P.lean || 0, curl = P.curl || 0, s2 = [1, -1];
    F.root.position.set(0, P.P[0], P.P[1]); F.pel.rotation.x = rad(lean); F.chest.rotation.x = rad(curl);
    F.neck.rotation.x = -rad(lean + curl) * (an.headk === undefined ? .6 : an.headk);
    scene.updateMatrixWorld(true);
    const cq = F.chest.getWorldQuaternion(new T.Quaternion()), hands = [], hip = P.P;
    s2.forEach((s, i) => {
      const S = F.chest.localToWorld(V(s * SHW, .25, 0)); let tg;
      switch (an.hmode) {
        case 'hang': tg = S.clone().add(V(s * .04, -.55, an.hz || 0)); break;
        case 'back': { const B = F.chest.localToWorld(V(0, .3, -.09)); tg = V(s * (an.hx || .3), B.y, B.z); break; }
        case 'front': { const B = F.chest.localToWorld(V(0, .28, .105)); tg = V(s * (an.hx || .12), B.y, B.z); break; }
        case 'chest': tg = F.chest.localToWorld(V(-s * .07, .2, .12)); break;
        case 'head': tg = F.chest.localToWorld(V(s * .06, .32, .11)); break;
        default: tg = V(s * P.h[0], P.h[1], P.h[2]);
      }
      const hp = P.hp || [.5, -1, -.3];
      hands.push(limb(S, tg, V(s * hp[0], hp[1], hp[2]), L.ua, L.fa, -1, F.arm[i].ua, F.arm[i].fa, cq));
    });
    const ankles = [];
    s2.forEach((s, i) => {
      const lg = F.leg[i], H = V(s * HIPW, hip[0], hip[1]); lg.th.position.copy(H);
      const f = (i === 1 && P.fR) ? P.fR : P.f, fp = (i === 1 && P.fpR) ? P.fpR : (P.fp || [0, .2, 1]);
      const A = limb(H, V(i === 1 && P.fR ? f[0] : s * f[0], f[1], f[2]), V(s * fp[0], fp[1], fp[2]), L.th, L.sh, 1, lg.th, lg.sh, new T.Quaternion());
      lg.foot.position.copy(A); lg.foot.rotation.x = (i === 1 && P.pitchR !== undefined) ? P.pitchR : (P.pitch || 0); ankles.push(A);
    });
    /* снаряды */
    const e = cur.eq, mid = hands[0].clone().add(hands[1]).multiplyScalar(.5);
    if (e.bar) e.bar.position.copy(mid);
    e.dbs.forEach((g, i) => g.position.copy(hands[i]));
    if (e.handle) {
      const span = Math.abs(hands[0].x - hands[1].x) + .24; e.handle.scale.y = span; e.handle.position.copy(mid);
      const an2 = VA(an.anchor);
      e.lines.forEach((l, i) => { const a = l.geometry.attributes.position, h = hands[i].clone(); h.x += (i ? -.06 : .06) * 0; a.setXYZ(0, h.x, h.y, h.z); a.setXYZ(1, an2.x, an2.y, an2.z); a.needsUpdate = true; });
    }
    e.follow.forEach(f => f.m.position.set(0, ankles[0].y + f.off[1], ankles[0].z + f.off[2]));
    /* подсветка мышц */
    const c = an.ct === 'A' ? 1 - t : t, pulse = .5 + .5 * Math.sin(time * 5);
    KEYS.forEach(k => {
      const m = MUS[k];
      if (cur.p.has(k)) { m.color.setHex(0xe8501f); m.emissive.setHex(0xb02a10); m.emissiveIntensity = .12 + .3 * c + .04 * pulse; }
      else if (cur.s.has(k)) { m.color.setHex(0xf2a468); m.emissive.setHex(0xc86010); m.emissiveIntensity = .06 + .14 * c; }
      else { m.color.setHex(MUSC); m.emissive.setHex(0); m.emissiveIntensity = 0; }
    });
    shorts.opacity = (cur.p.has('glutes') || cur.s.has('glutes') || cur.p.has('quads')) ? .3 : 1;
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    if (!cur || !renderer || !cur.host.isConnected) return;
    const time = (ms - cur.t0) / 1000, ph = (time / 4.6) % 1, w = ph < .5 ? ph * 2 : (1 - ph) * 2;
    const x = Math.min(1, Math.max(0, (w - .06) / .88)), t = window.__force !== undefined ? window.__force : x * x * (3 - 2 * x);
    apply(t, time);
    view.az += (view.azT - view.az) * .12;
    const az = rad(view.az), el = rad(view.el);
    camera.position.set(view.d * Math.sin(az) * Math.cos(el), view.ty + view.d * Math.sin(el), view.d * Math.cos(az) * Math.cos(el));
    camera.lookAt(0, view.ty, 0);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  window.__anims = AN;
})();
