/* Трёхмерная модель тела. Поверхность «надувается» по силуэту: спереди и сзади на неё натянуты фото тела (спереди / сзади),
   мышцы подсвечиваются на текстуре, нажатие определяется по скрытой карте мышц. Вращение — пальцем, как у настоящей 3D-модели.
   Движок three.js (MIT, см. LICENSE-three.txt) подгружается только при открытии вкладки «Тело». */
const B3 = {t: null, img: {}, data: null, state: null};
const b3Script = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
const b3Img = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const b3WebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } };

// силуэт → «высота» (глубина) в каждой точке сетки: z = ρ·√(2dR − d²), d — расстояние до края, R — местная полуширина
function b3Shape() {
  if (B3.shape) return B3.shape;
  const W = 320, H = 480, K = 3.2, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.scale(1 / K, 1 / K); x.fillStyle = '#000';
  BODY_DATA.front.outline.forEach((d) => x.fill(new Path2D(d)));
  const px = x.getImageData(0, 0, W, H).data, n = W * H, inside = new Uint8Array(n);
  for (let i = 0; i < n; i++) inside[i] = px[i * 4] < 128 ? 1 : 0;
  // расстояние до края (проход вперёд-назад, «шахматная» метрика с диагональю)
  const d = new Float32Array(n).map((_, i) => (inside[i] ? 1e4 : 0)), idx = (i, j) => j * W + i;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = idx(i, j); if (!d[k]) continue; let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 1); if (j > 0) v = Math.min(v, d[k - W] + 1); if (i > 0 && j > 0) v = Math.min(v, d[k - W - 1] + 1.41); if (i < W - 1 && j > 0) v = Math.min(v, d[k - W + 1] + 1.41); d[k] = v; }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = idx(i, j); if (!d[k]) continue; let v = d[k];
    if (i < W - 1) v = Math.min(v, d[k + 1] + 1); if (j < H - 1) v = Math.min(v, d[k + W] + 1); if (i < W - 1 && j < H - 1) v = Math.min(v, d[k + W + 1] + 1.41); if (i > 0 && j < H - 1) v = Math.min(v, d[k + W - 1] + 1.41); d[k] = v; }
  // местная полуширина: максимум d в окне (разделимый фильтр), затем сглаживание
  const R = 28, tmp = new Float32Array(n), mx = new Float32Array(n);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = 0; for (let a = Math.max(0, i - R); a <= Math.min(W - 1, i + R); a++) m = Math.max(m, d[idx(a, j)]); tmp[idx(i, j)] = m; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = 0; for (let b = Math.max(0, j - R); b <= Math.min(H - 1, j + R); b++) m = Math.max(m, tmp[idx(i, b)]); mx[idx(i, j)] = m; }
  const z = new Float32Array(n), rho = .78;
  for (let k = 0; k < n; k++) if (d[k] > 0) { const r = Math.max(mx[k], 1), dd = Math.min(d[k], r); z[k] = rho * Math.sqrt(Math.max(0, 2 * dd * r - dd * dd)) * K; }
  return (B3.shape = {W, H, K, inside, z});
}

function b3Geometry(front) {
  const T = B3.t, {W, H, K, inside, z} = b3Shape(), pos = [], uv = [], idx = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
    const ii = Math.min(i, W - 1), jj = Math.min(j, H - 1), zz = z[jj * W + ii];
    pos.push(i * K - 512, 768 - j * K, front ? zz : -zz); uv.push(front ? i / W : 1 - i / W, 1 - j / H);
  }
  const N = W + 1, at = (i, j) => j * N + i, ins = (i, j) => (i < W && j < H ? inside[j * W + i] : 0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!(ins(i, j) || ins(i + 1, j) || ins(i, j + 1) || ins(i + 1, j + 1))) continue;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    if (front) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nrm = g.attributes.normal, col = new Float32Array(nrm.count * 3);
  for (let i = 0; i < nrm.count; i++) { const f = Math.abs(nrm.getZ(i)), v = .32 + .68 * Math.pow(f, 1.3); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}

// текстуры: серое фото тела + тонкие контуры мышц; подсветка выбранной группы рисуется поверх «окраской» (как на схемах)
function b3Base(k) {
  const v = BODY_DATA[k], c = document.createElement('canvas'); c.width = 1024; c.height = 1536;
  const x = c.getContext('2d'); x.save(); const clip = new Path2D(); v.outline.forEach((d) => clip.addPath(new Path2D(d))); x.clip(clip);
  x.drawImage(B3.img[k], 0, 0, 1024, 1536);
  const im = x.getImageData(0, 0, 1024, 1536), p = im.data;
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) * .78 - 20; p[i] = p[i + 1] = p[i + 2] = g < 0 ? 0 : g; }
  x.putImageData(im, 0, 0);
  x.strokeStyle = 'rgba(212,255,26,.22)'; x.lineWidth = 1.4;
  Object.values(v.muscles).forEach((ds) => ds.forEach((d) => x.stroke(new Path2D(d))));
  x.restore(); return c;
}
function b3Hit(k) {
  const v = BODY_DATA[k], c = document.createElement('canvas'); c.width = 512; c.height = 768; const x = c.getContext('2d');
  x.scale(.5, .5); const names = Object.keys(v.muscles);
  names.forEach((g, n) => { x.fillStyle = `rgb(${n + 1},0,0)`; v.muscles[g].forEach((d) => x.fill(new Path2D(d))); });
  return {c, x, names};
}
function b3Compose(k, sel) {
  const S = B3.state, v = BODY_DATA[k], out = S.tex[k].image, x = out.getContext('2d');
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 1024, 1536); x.drawImage(S.base[k], 0, 0);
  if (sel && v.muscles[sel]) {
    const paths = v.muscles[sel].map((d, i) => ({p: new Path2D(d), b: v.pbox[sel][i]}));
    const layer = (op, fn) => { x.globalCompositeOperation = op; paths.forEach(fn); };
    layer('color', (m) => { x.fillStyle = '#d4ff1a'; x.fill(m.p); });
    layer('soft-light', (m) => { const [x0, y0, x1, y1] = m.b, g = x.createRadialGradient(x0 + (x1 - x0) * .4, y0 + (y1 - y0) * .28, 0, x0 + (x1 - x0) * .4, y0 + (y1 - y0) * .28, Math.max(x1 - x0, y1 - y0) * .85);
      g.addColorStop(0, 'rgba(246,255,176,.95)'); g.addColorStop(.55, 'rgba(212,255,26,.55)'); g.addColorStop(1, 'rgba(143,184,0,.25)'); x.fillStyle = g; x.fill(m.p); });
    layer('screen', (m) => { x.globalAlpha = .38; x.fillStyle = '#d4ff1a'; x.fill(m.p); x.globalAlpha = 1; });
    layer('multiply', (m) => { x.strokeStyle = 'rgba(30,50,0,.55)'; x.lineWidth = 2.4; x.stroke(m.p); });
    x.globalCompositeOperation = 'source-over';
  }
  S.tex[k].needsUpdate = true;
}

async function body3dMount(host) {
  body3dUnmount();
  const tok = B3.tok = (B3.tok || 0) + 1;
  try {
    if (!B3.t) { await b3Script('three.min.js'); B3.t = window.THREE; }
    for (const k of ['front', 'back']) if (!B3.img[k]) B3.img[k] = await b3Img(`img/body-${k}.webp`);
  } catch (e) { return false; }
  if (tok !== B3.tok || !host.isConnected) return false;
  const T = B3.t, canvas = document.createElement('canvas'); host.innerHTML = ''; host.appendChild(canvas);
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, 200, 12000), root = new T.Group(); scene.add(root);
  scene.add(new T.AmbientLight(0xffffff, .95)); const sun = new T.DirectionalLight(0xffffff, .55); sun.position.set(300, 600, 900); scene.add(sun);
  const S = B3.state = {renderer, scene, cam, root, base: {}, tex: {}, hit: {}, meshes: [], dirty: true, alive: true, sel: ui.body.g, yaw: 0, pitch: 0, raf: 0};
  for (const k of ['front', 'back']) {
    S.base[k] = b3Base(k); S.hit[k] = b3Hit(k);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1536; S.tex[k] = new T.CanvasTexture(cv); S.tex[k].anisotropy = 4;
    const mesh = new T.Mesh(b3Geometry(k === 'front'), new T.MeshLambertMaterial({map: S.tex[k], vertexColors: true, alphaToCoverage: true, alphaTest: .0, side: T.DoubleSide}));
    mesh.userData.k = k; root.add(mesh); S.meshes.push(mesh); b3Compose(k, S.sel);
  }
  S.yaw = (ui.body.a * Math.PI) / 180; root.rotation.y = S.yaw;
  const size = () => { const w = host.clientWidth || 300, h = host.clientHeight || 500; renderer.setSize(w, h, false); cam.aspect = w / h; cam.position.set(0, 0, 760 / Math.tan((cam.fov / 2) * Math.PI / 180) * Math.max(1, (h / w) * .7)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); S.dirty = true; };
  size(); S.onResize = size; window.addEventListener('resize', size);
  const loop = () => { if (!S.alive) return; if (S.dirty) { S.dirty = false; renderer.render(scene, cam); } S.raf = requestAnimationFrame(loop); }; loop();
  // управление: перетаскивание вращает модель, короткое касание выбирает мышцу
  let drag = null;
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  canvas.addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, moved: false}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return; drag.moved = true;
    S.yaw = drag.yaw + dx * .009; S.pitch = Math.max(-.5, Math.min(.5, drag.pitch + dy * .004)); root.rotation.y = S.yaw; root.rotation.x = S.pitch; S.dirty = true; });
  const up = (e) => { if (!drag) return; const d = drag; drag = null;
    if (d.moved) { ui.body.a = ((S.yaw * 180 / Math.PI) % 360 + 360) % 360; return; }
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const hit = ray.intersectObjects(S.meshes)[0]; if (!hit || !hit.uv) return;
    const k = hit.object.userData.k, H = S.hit[k], px = Math.max(0, Math.min(511, Math.floor(hit.uv.x * 512))), py = Math.max(0, Math.min(767, Math.floor((1 - hit.uv.y) * 768)));
    const id = H.x.getImageData(px, py, 1, 1).data; const g = id[3] === 255 && id[1] === 0 && id[2] === 0 ? H.names[id[0] - 1] : null;
    if (g) body3dPick(g); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });
  S.canvas = canvas; return true;
}
function body3dSelect(g) { const S = B3.state; if (!S) return; S.sel = g; ['front', 'back'].forEach((k) => b3Compose(k, g)); S.dirty = true; }
function body3dTurn(delta) {   // плавный поворот на delta радиан
  const S = B3.state; if (!S) return; const from = S.yaw, to = from + delta, t0 = performance.now(), dur = 600;
  const step = (now) => { if (!S.alive) return; const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    S.yaw = from + (to - from) * e; S.root.rotation.y = S.yaw; S.dirty = true; if (k < 1) requestAnimationFrame(step); else ui.body.a = ((S.yaw * 180 / Math.PI) % 360 + 360) % 360; };
  requestAnimationFrame(step);
}
function body3dUnmount() {
  const S = B3.state; B3.tok = (B3.tok || 0) + 1; if (!S) return;
  S.alive = false; cancelAnimationFrame(S.raf); window.removeEventListener('resize', S.onResize);
  try { S.meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); Object.values(S.tex).forEach((t) => t.dispose()); S.renderer.dispose(); } catch (e) {}
  B3.state = null;
}
