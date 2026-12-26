/* Схема тела со подсветкой работающих мышц (вид спереди и сзади).
   Тело и контуры мышц — из проекта MuscleMap (MIT, см. LICENSE-MuscleMap.txt); подсветка, обрезка и стиль — наши. */

// Крупные зоны модели состоят из нескольких кусков — разделяем их на отдельные мышцы (одна функция для мужской и женской модели: F — женская,
// у неё кусков меньше, поэтому ягодицы и трапеция сзади не делятся — зоны объединены, см. BODY_ALIAS)
const FNECK = {front: 'M466 232 C472 230 477 236 482 246 C490 262 500 280 508 296 L498 302 C488 290 478 274 470 258 C465 248 463 239 466 232 Z', back: 'M493.9 193.9 L512.4 193.9 L512.4 243.2 L503.2 243.2 C499.4 229.1 495.7 211.5 493.9 193.9 Z'};   // шея женской модели: спереди и сзади свои контуры (сзади — под масштаб женской модели)
function splitZones(BODY_DATA, F) {
  // в женской модели спереди подписи «отводящие» и «приводящие» перепутаны (первые — внутренняя поверхность у паха, вторые — наружная), меняем местами
  if (F) { const v = BODY_DATA.front; ['muscles', 'box', 'bx', 'pbox'].forEach((p) => { const t = v[p].ABDUCTORS; v[p].ABDUCTORS = v[p].ADDUCTORS; v[p].ADDUCTORS = t; }); }
  const sp = (k, from, name, idx) => {
    const v = BODY_DATA[k]; if (!v.muscles[from]) return;
    v.muscles[name] = idx.map((i) => v.muscles[from][i]); v.pbox[name] = idx.map((i) => v.pbox[from][i]);
    v.box[name] = [Math.min(...idx.map((i) => v.pbox[from][i][1])), Math.max(...idx.map((i) => v.pbox[from][i][3]))];
  };
  sp('back', 'TRAPEZIUS', 'TRAPEZIUS_UP', [0, 1]); sp('back', 'TRAPEZIUS', 'TRAPEZIUS_MID', [2, 3]);
  sp('front', 'TRAPEZIUS', 'TRAPEZIUS_UP', [0, 1]);
  sp('front', 'QUADS', 'QUADS_RF', [0, 1]); sp('front', 'QUADS', 'QUADS_VM', [2, 3]);
  // Предплечье: в модели каждая рука состоит из нескольких кусков с границами мышц. Делим куски по положению: дальше от тела — внешняя сторона
  // (плечелучевая и разгибатели), ближе к телу — внутренняя (сгибатели). Сзади то же правило.
  const pieces = (k, grp = 'FOREARMS') => BODY_DATA[k].muscles[grp].flatMap((d) => d.split(/(?=M)/).filter((x) => x.trim()).map((p) => {
    const n = (p.match(/-?\d+(\.\d+)?/g) || []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
    return {d: p, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]};
  }));
  const putZone = (k, name, list) => {
    const v = BODY_DATA[k]; if (!list.length) return;
    v.muscles[name] = list.map((x) => x.d); v.pbox[name] = list.map((x) => x.bb); v.box[name] = [Math.min(...list.map((x) => x.bb[1])), Math.max(...list.map((x) => x.bb[3]))];
  };
  const fa = pieces('front'), armOf = (x) => (x.bb[0] + x.bb[2]) / 2 < 512 ? 0 : 1, outer = (x, arm) => Math.abs((x.bb[0] + x.bb[2]) / 2 - 512) > Math.abs((Math.min(...arm.map((q) => q.bb[0])) + Math.max(...arm.map((q) => q.bb[2]))) / 2 - 512);
  const arms = [fa.filter((x) => armOf(x) === 0), fa.filter((x) => armOf(x) === 1)];
  putZone('front', 'FOREARMS_OUT', fa.filter((x) => outer(x, arms[armOf(x)]))); putZone('front', 'FOREARMS_IN', fa.filter((x) => !outer(x, arms[armOf(x)])));
  const fb = pieces('back'), armsB = [fb.filter((x) => armOf(x) === 0), fb.filter((x) => armOf(x) === 1)];   // сзади — то же правило: дальше от тела — внешняя сторона, ближе — внутренняя
  putZone('back', 'FOREARMS_OUT', fb.filter((x) => outer(x, armsB[armOf(x)]))); putZone('back', 'FOREARMS_IN', fb.filter((x) => !outer(x, armsB[armOf(x)])));
  // Голень: у модели «икры» вперемешку — спереди внутренние куски это икроножная/камбаловидная (видны сбоку), наружные — передняя большеберцовая и малоберцовые;
  // сзади тонкие наружные куски — малоберцовые (голень), остальное — икроножная и камбаловидная. Делим по положению и ширине куска.
  const legs = (list) => [list.filter((x) => armOf(x) === 0), list.filter((x) => armOf(x) === 1)];
  const legMid = (leg) => (Math.min(...leg.map((q) => q.bb[0])) + Math.max(...leg.map((q) => q.bb[2]))) / 2, farther = (x, leg) => Math.abs((x.bb[0] + x.bb[2]) / 2 - 512) > Math.abs(legMid(leg) - 512);
  const cf = pieces('front', 'CALVES'), lf = legs(cf), cb = pieces('back', 'CALVES'), lb = legs(cb);
  putZone('front', 'TIBIALIS', cf.filter((x) => farther(x, lf[armOf(x)]))); putZone('front', 'CALVES', cf.filter((x) => !farther(x, lf[armOf(x)])));
  const thin = (x) => x.bb[2] - x.bb[0] <= 26 && farther(x, lb[armOf(x)]);
  putZone('back', 'TIBIALIS', cb.filter(thin)); putZone('back', 'CALVES', cb.filter((x) => !thin(x)));
  ['back', 'front'].forEach((k) => { const v = BODY_DATA[k]; ['TRAPEZIUS', 'QUADS', 'FOREARMS'].forEach((g) => { delete v.muscles[g]; delete v.pbox[g]; delete v.box[g]; }); });
  // Икры: сзади три куска на ногу — две головки икроножной и (самый нижний) камбаловидная; спереди видны внутренний край икроножной и тонкая полоска камбаловидной
  // у мужской модели камбаловидная начинается ниже 1120; у женской икры расположены ниже — там две верхние головки (по высоте начала куска в пределах 60 от самого верхнего у ноги) это икроножная, остальное камбаловидная
  const isSoleus = (x, all) => F ? x.bb[1] - Math.min(...all.filter((q) => armOf(q) === armOf(x)).map((q) => q.bb[1])) >= 60 : x.bb[1] > 1120;
  ['front', 'back'].forEach((k) => { const cp = pieces(k, 'CALVES'); putZone(k, 'SOLEUS', cp.filter((x) => isSoleus(x, cp))); putZone(k, 'GASTROC', cp.filter((x) => !isSoleus(x, cp))); delete BODY_DATA[k].muscles.CALVES; delete BODY_DATA[k].pbox.CALVES; delete BODY_DATA[k].box.CALVES; });
  // Ягодицы: сзади три куска на сторону — самый верхний (у подвздошного гребня) средняя ягодичная, остальные — большая
  const gl = pieces('back', 'GLUTES'), topOf = (side) => { const s = gl.filter((x) => armOf(x) === side); return s.reduce((m, x) => (x.bb[1] < m.bb[1] ? x : m), s[0]); };
  if (F) putZone('back', 'GLUTES_MAX', gl); else { putZone('back', 'GLUTES_MED', gl.filter((x) => topOf(armOf(x)) === x)); putZone('back', 'GLUTES_MAX', gl.filter((x) => topOf(armOf(x)) !== x)); }
  delete BODY_DATA.back.muscles.GLUTES; delete BODY_DATA.back.pbox.GLUTES; delete BODY_DATA.back.box.GLUTES;
  // Пресс: спереди четыре куска на сторону (ряды кубиков) — два верхних это верх пресса, два нижних — низ
  const co = pieces('front', 'CORE'), rowsOf = (side) => co.filter((x) => armOf(x) === side).sort((p, q) => p.bb[1] - q.bb[1]);
  putZone('front', 'CORE_UP', [0, 1].flatMap((s) => rowsOf(s).slice(0, 2))); putZone('front', 'CORE_LOW', [0, 1].flatMap((s) => rowsOf(s).slice(2)));
  delete BODY_DATA.front.muscles.CORE; delete BODY_DATA.front.pbox.CORE; delete BODY_DATA.front.box.CORE;
  // Квадрицепс: в «прямой мышце бедра» были ещё узкие куски ленты по внутреннему краю бедра — это портняжная мышца (сгибатель бедра), она отдельная зона; в квадрицепсе остаётся самый широкий кусок каждой ноги
  const rf = pieces('front', 'QUADS_RF'), widest = (side) => { const s = rf.filter((x) => armOf(x) === side); return s.reduce((m, x) => (x.bb[2] - x.bb[0] > m.bb[2] - m.bb[0] ? x : m), s[0]); };
  // у женской модели тонкая полоска с наружной стороны от прямой мышцы — латеральная широкая, она относится к квадрицепсу
  const mid = (x) => Math.abs((x.bb[0] + x.bb[2]) / 2 - 512), outerRF = (x) => F && x !== widest(armOf(x)) && mid(x) > mid(widest(armOf(x)));
  putZone('front', 'SARTORIUS', rf.filter((x) => x !== widest(armOf(x)) && !outerRF(x))); putZone('front', 'QUADS_RF', [widest(0), widest(1)].concat(rf.filter(outerRF)));
  // Трицепс: сзади у каждой руки три куска. Самый низкий (дистальный) — медиальная головка; из двух верхних ближе к телу — длинная, дальше от тела — латеральная.
  // Спереди из-за плеча виден только узкий край руки — это наружная (латеральная) головка.
  const tb = pieces('back', 'TRICEPS'), tl = [tb.filter((x) => armOf(x) === 0), tb.filter((x) => armOf(x) === 1)];
  const medOf = (leg) => leg.reduce((m, x) => (x.bb[3] > m.bb[3] ? x : m), leg[0]), isMed = (x) => medOf(tl[armOf(x)]) === x;
  const longOf = (x) => { const rest = tl[armOf(x)].filter((q) => q !== medOf(tl[armOf(x)])); return rest.reduce((m, q) => (Math.abs((q.bb[0] + q.bb[2]) / 2 - 512) < Math.abs((m.bb[0] + m.bb[2]) / 2 - 512) ? q : m), rest[0]) === x; };
  if (F) { putZone('back', 'TRICEPS_LONG', tb); putZone('front', 'TRICEPS_LONG', pieces('front', 'TRICEPS')); }   // у женской модели куски трицепса другие (большой центральный и две тонкие полоски по краям) — головки не различаем
  else { putZone('back', 'TRICEPS_MED', tb.filter(isMed)); putZone('back', 'TRICEPS_LONG', tb.filter((x) => !isMed(x) && longOf(x))); putZone('back', 'TRICEPS_LAT', tb.filter((x) => !isMed(x) && !longOf(x))); putZone('front', 'TRICEPS_LAT', pieces('front', 'TRICEPS')); }
  ['back', 'front'].forEach((k) => { const v = BODY_DATA[k]; delete v.muscles.TRICEPS; delete v.pbox.TRICEPS; delete v.box.TRICEPS; });
  // Бицепс бедра: сзади три куска на ногу — самый близкий к центру тела внутренний (полусухожильная и полуперепончатая), остальные два — наружная часть (двуглавая: длинная и короткая головки)
  const hm = pieces('back', 'HAMSTRINGS'), medH = (side) => { const s = hm.filter((x) => armOf(x) === side); return s.reduce((m, x) => (Math.abs((x.bb[0] + x.bb[2]) / 2 - 512) < Math.abs((m.bb[0] + m.bb[2]) / 2 - 512) ? x : m), s[0]); };
  putZone('back', 'HAMSTRINGS_MED', hm.filter((x) => medH(armOf(x)) === x)); putZone('back', 'HAMSTRINGS_LAT', hm.filter((x) => medH(armOf(x)) !== x));
  delete BODY_DATA.back.muscles.HAMSTRINGS; delete BODY_DATA.back.pbox.HAMSTRINGS; delete BODY_DATA.back.box.HAMSTRINGS;
  // Трапеция (середина): три полосы на сторону — самая длинная, уходящая вниз к позвоночнику, это нижняя часть, две верхние — средняя
  const tm = pieces('back', 'TRAPEZIUS_MID'), lowT = (side) => { const s = tm.filter((x) => armOf(x) === side); return s.reduce((m, x) => (x.bb[3] > m.bb[3] ? x : m), s[0]); };
  if (!F) { putZone('back', 'TRAPEZIUS_LOW', tm.filter((x) => lowT(armOf(x)) === x)); putZone('back', 'TRAPEZIUS_MID', tm.filter((x) => lowT(armOf(x)) !== x)); }
  // Косые спереди: четыре куска на сторону — три узких «пальца» сверху это передняя зубчатая мышца, большой нижний — наружная косая
  const ob = pieces('front', 'OBLIQUES'), lowO = (side) => { const s = ob.filter((x) => armOf(x) === side); return s.reduce((m, x) => (x.bb[3] > m.bb[3] ? x : m), s[0]); };
  putZone('front', 'SERRATUS', ob.filter((x) => lowO(armOf(x)) !== x)); putZone('front', 'OBLIQUES', ob.filter((x) => lowO(armOf(x)) === x));
  // шеи в исходной модели нет (гладкая поверхность): рисуем свои зоны — спереди грудино-ключично-сосцевидные мышцы, сзади разгибатели шеи; вторая половина — зеркально
  const mirror = (d) => d.replace(/([MCLZ])([^MCLZ]*)/g, (m, c, args) => { const a = args.trim() ? args.trim().split(/[ ,]+/).map(Number) : [], o = []; for (let i = 0; i < a.length; i += 2) o.push((1024 - a[i]) + ' ' + a[i + 1]); return c + o.join(' ') + ' '; });
  const own = (k, name, d) => {
    const v = BODY_DATA[k], ds = [d, mirror(d)], nums = ds.map((p) => p.match(/-?\d+(\.\d+)?/g).map(Number)), bb = nums.map((a) => { const xs = a.filter((_, i) => i % 2 === 0), ys = a.filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
    v.muscles[name] = ds; v.pbox[name] = bb; v.box[name] = [Math.min(...bb.map((x) => x[1])), Math.max(...bb.map((x) => x[3]))];
  };
  const NECK = F ? FNECK : {front: 'M466 232 C472 230 477 236 482 246 C490 262 500 280 508 296 L498 302 C488 290 478 274 470 258 C465 248 463 239 466 232 Z', back: 'M490.3 210.3 L509.3 210.3 L509.3 264.4 L499.8 264.4 C496 249 492.2 229.6 490.3 210.3 Z'};
  own('front', 'NECK_F', NECK.front);
  own('back', 'NECK_B', NECK.back);
}
const BODY_SETS = {m: {front: BODY_DATA.front, back: BODY_DATA.back}, f: typeof BODY_DATA_F !== 'undefined' ? BODY_DATA_F : null};
splitZones(BODY_SETS.m, false); if (BODY_SETS.f) splitZones(BODY_SETS.f, true);

// «Середина спины» и «ромбовидные» — это средняя и нижняя часть трапеции (между лопатками) плюс зона у лопаток
const BODY_MAP = {
  'Грудь': ['CHEST'], 'Верх груди': ['CHEST^U'], 'Низ груди': ['CHEST^L'],   // ^U — верх (с плавным затуханием вниз), ^L — низ, ^T — верх по высоте группы, ^O / ^I — наружная / внутренняя часть
  'Трицепс': ['TRICEPS_LONG', 'TRICEPS_LAT', 'TRICEPS_MED'], 'Трицепс (длинная головка)': ['TRICEPS_LONG'], 'Трицепс (латеральная головка)': ['TRICEPS_LAT'], 'Трицепс (медиальная головка)': ['TRICEPS_MED'],
  'Передние дельты': ['SHOULDERS_FRONT'], 'Средние дельты': ['SHOULDERS_SIDE'], 'Задние дельты': ['SHOULDERS_REAR'],
  'Плечи (дельты)': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'], 'Плечи': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'],   // жимы работают передней и средней дельтой
  'Широчайшие': ['LATS'], 'Середина спины': ['TRAPEZIUS_MID'], 'Ромбовидные': ['TRAPEZIUS_MID'],   // середина спины и ромбовидные — средняя часть трапеции (между лопатками)
  'Круглые мышцы и подостная': ['RHOMBOIDS'], 'Трапеции': ['TRAPEZIUS_UP'], 'Разгибатели спины': ['BACK_LOWER'],
  'Бицепс': ['BICEPS'], 'Бицепс (нижняя часть)': ['BICEPS^L'], 'Бицепс (верхняя часть)': ['BICEPS^T'], 'Бицепс (длинная головка)': ['BICEPS^O'], 'Бицепс (короткая головка)': ['BICEPS^I'], 'Брахиалис': ['BICEPS^L'], 'Предплечья': ['FOREARMS_IN', 'FOREARMS_OUT'], 'Предплечья (внутренняя)': ['FOREARMS_IN'], 'Предплечья (внешняя)': ['FOREARMS_OUT'],
  'Пресс': ['CORE_UP', 'CORE_LOW'], 'Косые мышцы живота': ['OBLIQUES'], 'Нижний пресс': ['CORE_LOW'], 'Верхний пресс': ['CORE_UP'], 'Кор': ['CORE_UP', 'CORE_LOW', 'OBLIQUES', 'BACK_LOWER'], 'Сгибатели бедра': ['QUADS_RF', 'SARTORIUS'], 'Портняжная мышца': ['SARTORIUS'],
  'Квадрицепс (внутренняя широкая)': ['QUADS_VM'], 'Квадрицепс': ['QUADS_RF', 'QUADS_VM', 'ABDUCTORS^L'], 'Наружная поверхность бедра (верх)': ['ABDUCTORS^T'], 'Ягодицы': ['GLUTES_MAX'], 'Ягодицы (средняя, наружная часть)': ['GLUTES_MED'], 'Бицепс бедра': ['HAMSTRINGS_LAT', 'HAMSTRINGS_MED'], 'Бицепс бедра (наружная часть)': ['HAMSTRINGS_LAT'], 'Бицепс бедра (внутренняя часть)': ['HAMSTRINGS_MED'], 'Нижняя трапеция': ['TRAPEZIUS_LOW'], 'Зубчатая мышца': ['SERRATUS'],
  'Икры': ['GASTROC', 'SOLEUS'], 'Шея (сгибатели)': ['NECK_F'], 'Шея (разгибатели)': ['NECK_B'], 'Передняя большеберцовая': ['TIBIALIS'], 'Икроножная (верх икры)': ['GASTROC'], 'Приводящие мышцы': ['ADDUCTORS'], 'Икры (камбаловидная+икроножная)': ['GASTROC', 'SOLEUS'], 'Камбаловидная мышца': ['SOLEUS']
};
const bodyBase = (g) => g.split('^')[0];
let bodyUid = 0;
const bodyGroups = (prim, sec, weak = []) => {
  const g = (list) => new Set(list.flatMap((n) => BODY_MAP[n] || []));
  const P = g(prim), S = new Set([...g(sec)].filter((x) => !P.has(x))), W = new Set([...g(weak)].filter((x) => !P.has(x) && !S.has(x)));
  return {P, S, W, all: [...P, ...S, ...W]};
};
// (серый затемнённый вид тела запечён прямо в картинки img/body-*.webp; для превью есть уменьшенные -s.webp)
// невидимые «кнопки» поверх каждой мышцы (для экрана «Тело»): нажатие → ACT.muscle; тонкий контур подсказывает, что мышцы нажимаются
const bodyHit = (v) => '<g class="hit">' + Object.entries(v.muscles).map(([g, ds]) => ds.map((d) => `<path class="mh" d="${d}" data-act="muscle" data-g="${g}" fill="rgba(0,0,0,0)" pointer-events="all"/>`).join('')).join('') + '</g>';
// один рисунок тела (k — front|back) в рамке vb. Подсветка не плоская заливка, а «окраска» самого снимка: мышца
// тонируется лаймом (blend color), поверх объёмный блик (soft-light/screen), мягкое свечение снизу и тёмный край — рельеф и волокна остаются видны
function bodyView(k, id, vb, P, S, glow = 5, hit = false, small = false, W = new Set(), H = []) {
  const v = BODY_DATA[k], cid = `${id}${k}`, defs = [], LIME = '#d4ff1a';
  const st = (o, f, c = LIME) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${f}"/>`, fades = (c) => ({fade: `${st(0, 1, c)}${st(.3, 1, c)}${st(.5, .55, c)}${st(.68, .14, c)}${st(.82, 0, c)}`, fadeR: `${st(0, 1, c)}${st(.5, 1, c)}${st(.78, .35, c)}${st(1, 0, c)}`});   // часть мышцы: у края работающей части — полная яркость, потом быстрое затухание (примерно до трети–половины мышцы)
  const L = (d, fill, blend, extra = '') => `<path d="${d}" fill="${fill}" style="mix-blend-mode:${blend}" ${extra}/>`;
  const strong = (d, fill, fade_) => `<path d="${d}" fill="${fill}" filter="url(#${cid}b)" style="mix-blend-mode:screen" opacity=".5"/>`
    + L(d, fill, 'color') + (fade_ ? L(d, fill, 'screen', 'opacity=".32"') : L(d, `url(#${cid}h)`, 'soft-light') + L(d, `url(#${cid}h)`, 'screen', 'opacity=".4"') + `<path d="${d}" fill="none" stroke="rgba(30,50,0,.5)" stroke-width="2.4" style="mix-blend-mode:multiply"/>`);
  const tone = (d, fill, t) => (t === 2 ? strong(d, fill, fill !== LIME) : L(d, fill, 'color', `opacity="${t === 1 ? .55 : t === 0 ? .26 : t}"`) + (t > .35 && t < 1 ? L(d, fill, 'screen', `opacity="${((t - .35) * .55).toFixed(2)}"`) : ''));   // 2 — основная, 1 — помогает, 0 — слабо
  const paths = (set, tier, color = LIME) => [...set].map((g) => {
    const [base, mod] = g.split('^'), ds = v.muscles[base] || [], {fade, fadeR} = fades(color);
    if (!mod || !v.pbox || !v.pbox[base]) return ds.map((d) => tone(d, color, tier)).join('');
    // градиентное затухание: цвет с убывающей прозрачностью по рамке каждой мышцы
    return ds.map((d, i) => {
      const [x0, py0, x1, py1] = v.pbox[base][i], gb = v.box[base], y0 = mod === 'L' || mod === 'T' ? gb[0] : py0, y1 = mod === 'L' || mod === 'T' ? gb[1] : py1, w = x1 - x0, h = y1 - y0, pid = `${cid}${base}${mod}${i}`, inner = (x0 + x1) / 2 < 512;
      let grad;
      if (mod === 'U') grad = `<radialGradient id="${pid}" gradientUnits="userSpaceOnUse" cx="${inner ? x1 - w * .12 : x0 + w * .12}" cy="${Math.round(y0 + h * .1)}" r="${Math.round(Math.max(w, h) * .62)}">${fadeR}</radialGradient>`;
      else if (mod === 'L') grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y0}">${fade}</linearGradient>`;
      else if (mod === 'T') grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">${fade}</linearGradient>`;
      else if (mod === 'I') grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="${inner ? x1 : x0}" y1="0" x2="${inner ? x0 : x1}" y2="0">${fade}</linearGradient>`;
      else grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="${inner ? x0 : x1}" y1="0" x2="${inner ? x1 : x0}" y2="0">${fade}</linearGradient>`;   // O: от наружного края к внутреннему
      defs.push(grad);
      return tone(d, `url(#${pid})`, tier);
    }).join('');
  }).join('');
  const body = `<g class="bw">${paths(W, 0)}</g><g class="bs">${paths(S, 1)}</g><g class="bh">${H.map((h) => paths(h.set, h.op, h.color)).join('')}</g><g class="bp">${paths(P, 2)}</g>`;
  return `<svg viewBox="${vb}" role="img" aria-label="${k === 'front' ? 'Вид спереди' : 'Вид сзади'}">
    <defs><clipPath id="${cid}">${v.outline.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
      <filter id="${cid}b" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1536"><feGaussianBlur stdDeviation="${glow + 2}"/></filter>
      <radialGradient id="${cid}h" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="#f6ffb0" stop-opacity=".95"/><stop offset=".55" stop-color="${LIME}" stop-opacity=".55"/><stop offset="1" stop-color="#8fb800" stop-opacity=".25"/></radialGradient>${defs.join('')}</defs>
    <g clip-path="url(#${cid})"><image href="${bodyImg(k, small)}" width="1024" height="1536"/></g>
    ${body}${hit ? bodyHit(v) : ''}</svg>`;
}
/* prim / sec — списки названий мышц (как в EX.m / EX.m2). Два рисунка рядом (спереди и сзади), обрезанные по работающим мышцам. */
function bodyFig(prim, sec, weak) {
  const {P, S, W, all} = bodyGroups(prim, sec, weak);
  if (!all.length) return '';
  const id = 'bf' + (++bodyUid);
  let y0 = 1536, y1 = 0;
  [BODY_DATA.front, BODY_DATA.back].forEach((v) => all.forEach((g) => { const b = v.box[bodyBase(g)]; if (b) { y0 = Math.min(y0, b[0]); y1 = Math.max(y1, b[1]); } }));
  y0 -= 110; y1 += 110;
  if (y1 - y0 < 560) { const m = (y0 + y1) / 2; y0 = m - 280; y1 = m + 280; }
  y0 = Math.max(0, Math.round(y0)); y1 = Math.min(1536, Math.round(y1));
  const vb = `180 ${y0} 664 ${y1 - y0}`;
  return `<div class="bodyfig">${bodyView('front', id, vb, P, S, 5, false, false, W)}${bodyView('back', id, vb, P, S, 5, false, false, W)}</div>`;
}
/* маленькая квадратная схема для списка упражнений: один вид (где больше работающих мышц), кадр вокруг них */
function bodyThumb(prim, sec, weak) {
  const {P, S, W, all} = bodyGroups(prim, sec, weak);
  if (!all.length) return '';
  return bodyThumbSets(P, S, W);
}
// то же для одной зоны модели (id зоны, например 'LATS'): превью мышцы в списках «Мой прогресс»
const bodyZoneThumb = (g) => bodyThumbSets(new Set([g]), new Set(), new Set());
function bodyThumbSets(P, S, W) {
  // вид, где работающие мышцы видны лучше всего: по площади их зон (основные весят больше помощников); при равенстве — спереди
  const area = (k) => [...P, ...S].reduce((t, g) => t + ((BODY_DATA[k].pbox[bodyBase(g)] || []).reduce((q, [x0, y0, x1, y1]) => q + (x1 - x0) * (y1 - y0), 0)) * (P.has(g) ? 1 : .05) * (k === 'back' && ['GASTROC', 'SOLEUS'].includes(bodyBase(g)) ? 2 : 1), 0);   // икры красивее и понятнее сзади
  const k = area('back') > area('front') * 1.4 ? 'back' : 'front', box = BODY_DATA[k].box;
  const use = [...P, ...S].filter((g) => box[bodyBase(g)]);
  let y0 = Math.min(...use.map((g) => box[bodyBase(g)][0])), y1 = Math.max(...use.map((g) => box[bodyBase(g)][1]));
  const size = Math.min(1500, Math.max(y1 - y0 + 200, 640)), cy = (y0 + y1) / 2;
  const top = Math.max(0, Math.min(1536 - size, Math.round(cy - size / 2)));
  const id = 'bt' + (++bodyUid);
  return `<div class="bt">${bodyView(k, id, `${Math.round(512 - size / 2)} ${top} ${size} ${size}`, P, S, 9, false, true, W)}</div>`;
}

/* ---------- экран «Тело»: нажимаемая модель и связь мышц с упражнениями ---------- */
const BODY_NAMES = {CHEST: 'Грудь', SHOULDERS_FRONT: 'Передние дельты', SHOULDERS_SIDE: 'Средние дельты', SHOULDERS_REAR: 'Задние дельты', BICEPS: 'Бицепс', TRICEPS_LONG: 'Трицепс: длинная головка', TRICEPS_LAT: 'Трицепс: латеральная (наружная) головка', TRICEPS_MED: 'Трицепс: медиальная головка', FOREARMS_IN: 'Предплечье: внутренняя сторона (сгибатели)', FOREARMS_OUT: 'Предплечье: внешняя сторона (разгибатели)',
  TRAPEZIUS_UP: 'Трапеция: верхняя часть', TRAPEZIUS_MID: 'Трапеция: средняя часть', TRAPEZIUS_LOW: 'Трапеция: нижняя часть', SERRATUS: 'Передняя зубчатая мышца', LATS: 'Широчайшие', RHOMBOIDS: 'Подостная и круглые мышцы (зона у лопатки)', BACK_LOWER: 'Разгибатели спины (поясница)',
  CORE_UP: 'Пресс: верхняя часть', CORE_LOW: 'Пресс: нижняя часть', OBLIQUES: 'Косые мышцы живота', QUADS_RF: 'Квадрицепс: прямая мышца бедра', SARTORIUS: 'Портняжная мышца (сгибатель бедра)', QUADS_VM: 'Квадрицепс: внутренняя широкая', ABDUCTORS: 'Наружная широкая мышца бедра',
  HAMSTRINGS_LAT: 'Бицепс бедра: наружная часть (двуглавая)', HAMSTRINGS_MED: 'Бицепс бедра: внутренняя часть (полусухожильная и полуперепончатая)', GLUTES_MAX: 'Большая ягодичная', GLUTES_MED: 'Средняя ягодичная', GASTROC: 'Икроножная мышца', SOLEUS: 'Камбаловидная мышца', TIBIALIS: 'Передняя большеберцовая (голень спереди)', NECK_F: 'Шея: сгибатели (грудино-ключично-сосцевидные)', NECK_B: 'Шея: разгибатели', ADDUCTORS: 'Приводящие мышцы бедра'};
// обе проекции полного роста: спереди и сзади; sel — выбранная группа мышц (подсвечивается)
// нижняя граница рамки схемы: по самой нижней точке контуров (у женской модели сзади ступни ниже, чем у мужской — иначе ноги обрезаются)
const bodyStageEnd = () => Math.min(1536, Math.max(1470, ...[BODY_DATA.front, BODY_DATA.back].map((v) => Math.max(...(v.outline.join(' ').match(/-?\d+(\.\d+)?/g) || []).map(Number).filter((_, i) => i % 2)) + 14)));
function bodyStage(sel, heat) {   // heat — {front, back}: подсветка «Мой прогресс» для каждого вида отдельно
  const id = 'bs' + (++bodyUid), vb = `180 30 664 ${bodyStageEnd() - 30}`, one = (k) => {
    const h = heat ? heat[k] : null, P = h ? h.P : new Set(sel ? [sel] : []), S = h ? h.S : new Set(), W = h ? h.W : new Set(), H = h ? h.H : [];
    return bodyView(k, id, vb, P, S, 6, true, false, W, H);
  };
  return `<div class="vf">${one('front')}</div><div class="vb">${one('back')}</div>`;
}
// пол из профиля: «ж» — женская модель (свои картинки и контуры); у неё ягодицы и трапеция сзади нарисованы цельными кусками, поэтому
// «средняя ягодичная» и «нижняя трапеция» объединены с соседними зонами (BODY_ALIAS_F), а названия зон уточняются (BODY_NAMES_F)
const BODY_ALIAS_F = {TRAPEZIUS_LOW: 'TRAPEZIUS_MID', GLUTES_MED: 'GLUTES_MAX', TRICEPS_LAT: 'TRICEPS_LONG', TRICEPS_MED: 'TRICEPS_LONG'};
const BODY_NAMES_F = {TRAPEZIUS_MID: 'Трапеция: средняя и нижняя части', GLUTES_MAX: 'Ягодицы: большая и средняя', TRICEPS_LONG: 'Трицепс (все головки)'};
const BODY_MAP_M = JSON.parse(JSON.stringify(BODY_MAP)), BODY_NAMES_M = Object.assign({}, BODY_NAMES);
let bodySex = 'm';
const bodyImg = (k, small) => `img/body-${bodySex === 'f' ? 'f-' : ''}${k}${small ? '-s' : ''}.webp`;
function applyBodySex(sex) {
  const s = sex === 'f' && BODY_SETS.f ? 'f' : 'm';
  if (s === bodySex && BODY_DATA.front === BODY_SETS[s].front) return false;
  bodySex = s; BODY_DATA.front = BODY_SETS[s].front; BODY_DATA.back = BODY_SETS[s].back;
  const has = (z) => BODY_DATA.front.muscles[z] || BODY_DATA.back.muscles[z];
  Object.keys(BODY_MAP_M).forEach((n) => {
    BODY_MAP[n] = BODY_MAP_M[n].map((z) => { const [base, mod] = z.split('^'); if (has(base) || s === 'm') return z; const a = BODY_ALIAS_F[base]; return a ? a + (mod ? '^' + mod : '') : z; }).filter((z, i, l) => l.indexOf(z) === i);
  });
  Object.keys(BODY_NAMES).forEach((k) => { delete BODY_NAMES[k]; }); Object.assign(BODY_NAMES, BODY_NAMES_M, s === 'f' ? BODY_NAMES_F : {});
  return true;
}
// какие упражнения из справочника качают группу g: [{id, role: 'main' | 'help'}]
function bodyExercises(g) {
  const has = (names) => (names || []).some((n) => (BODY_MAP[n] || []).some((x) => bodyBase(x) === g));
  return Object.entries(EX).flatMap(([id, e]) => has(e.m) ? [{id, role: 'main'}] : has(e.m2) ? [{id, role: 'help'}] : has(e.m3) ? [{id, role: 'weak'}] : []);
}
// в каких тренировках (из показанных в приложении) есть упражнение: основной вариант или вариант замены
function bodyPrograms(exId) {
  const days = PROGRAMS, res = [];
  days.forEach((d) => slotsOf(d).forEach((s, i) => { if (slotOpts(s).includes(exId)) res.push({title: DAYS[d].title, def: exOf(d, i) === exId}); }));
  return res;
}

/* ---------- «Мой прогресс»: нагрузка на мышцы по истории тренировок ---------- */
// «Лучше всего» — мышца была основной в упражнениях за период; «слабее» — только как помощник (или слабо); иначе — не прорабатывалась
// цвета категорий «Мой прогресс» (лучшая — лаймовая, как везде в приложении)
const PROG_COLORS = {best: '#d4ff1a', mid: '#d9b43c', weak: '#d98aa6'};
function bodyProgress(workouts, days, todayStr) {
  const t1 = new Date(todayStr + 'T00:00:00'), dayMs = 864e5;
  const inRange = workouts.filter((w) => !days || (t1 - new Date(w.date + 'T00:00:00')) / dayMs < days);
  const raw = {}, by = {};   // raw: ключ зоны (с возможным ^модификатором) → {main, help, weak} — выполненные подходы за период; by: зона → {main: {id упражнения: подходы}, help: {…}} — откуда эти подходы
  inRange.forEach((w) => w.exercises.forEach((e) => {
    const ex = EX[e.exId]; if (!ex || !e.sets.length) return;
    const {P, S, W} = bodyGroups(ex.m, ex.m2 || [], ex.m3 || []);
    [['main', P], ['help', S], ['weak', W]].forEach(([k, set]) => set.forEach((g) => {
      (raw[g] = raw[g] || {main: 0, help: 0, weak: 0})[k] += e.sets.length;
      const z = (by[bodyBase(g)] = by[bodyBase(g)] || {main: {}, help: {}}), t = z[k === 'main' ? 'main' : 'help'];
      if (!(k !== 'main' && z.main[e.exId]) && !(k === 'main' && z.help[e.exId])) t[e.exId] = (t[e.exId] || 0) + e.sets.length;
    }));
  }));
  const base = {};
  Object.keys(raw).forEach((g) => { const r = raw[g], z = base[bodyBase(g)] = base[bodyBase(g)] || {main: 0, help: 0, weak: 0}; z.main += r.main; z.help += r.help; z.weak += r.weak; });
  const maxMain = Math.max(1, ...Object.values(base).map((z) => z.main));
  // Подсветка — по трём категориям, у каждой свой цвет (отдельно для каждой стороны тела, считая от самой нагруженной мышцы этой стороны):
  // «лучше всего» (больше половины подходов лучшей мышцы) — лаймово-зелёный; «средне» (половина и меньше) — жёлтый; только как помощник — розовый.
  // Категория — для зоны целиком (верх/низ мышцы не подсвечиваются отдельно): по сумме основных подходов всех её частей
  const views = {};
  ['front', 'back'].forEach((k) => {
    const zones = Object.keys(BODY_DATA[k].muscles).filter((g) => base[g]);
    const heat = {P: new Set(), S: new Set(), W: new Set(), H: []}, best = new Set(), mid = new Set(), weak = new Set(), cat = {}, top = Math.max(1, ...zones.map((g) => base[g].main));
    zones.forEach((g) => {
      const v = base[g].main;
      if (v * 2 > top) { best.add(g); cat[g] = 'best'; } else if (v) { mid.add(g); cat[g] = 'mid'; } else { weak.add(g); cat[g] = 'weak'; }
    });
    // внутри категории оттенков нет: все мышцы категории одного цвета
    heat.P = best;   // лучшая категория — тем же неоновым лаймом и в том же виде, что подсветка мышц в упражнениях
    if (mid.size) heat.H.push({set: mid, op: .9, color: PROG_COLORS.mid});
    if (weak.size) heat.H.push({set: weak, op: .9, color: PROG_COLORS.weak});
    views[k] = {heat, zones: Object.keys(BODY_DATA[k].muscles), cat};
  });
  return {views, base, by, maxMain, n: inRange.length};
}
