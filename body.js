/* Схема тела со подсветкой работающих мышц (вид спереди и сзади).
   Тело и контуры мышц — из проекта MuscleMap (MIT, см. LICENSE-MuscleMap.txt); подсветка, обрезка и стиль — наши. */
// «Середина спины» и «ромбовидные» — это средняя и нижняя часть трапеции (между лопатками) плюс зона у лопаток
const BODY_MAP = {
  'Грудь': ['CHEST'], 'Верх груди': ['CHEST^U'],   // Градиентная подсветка (ярче в одном месте, плавно слабее дальше): ^U — верх и внутренний край (верх груди),
// ^L — низ (нижний пресс, нижняя часть бицепса, камбаловидная), ^T — верх (длинная головка трицепса), ^O — наружный край (длинная головка бицепса)
  'Трицепс': ['TRICEPS'], 'Трицепс (длинная головка)': ['TRICEPS^T'],
  'Передние дельты': ['SHOULDERS_FRONT'], 'Средние дельты': ['SHOULDERS_SIDE'], 'Задние дельты': ['SHOULDERS_REAR'],
  'Плечи (дельты)': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'], 'Плечи': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'],   // жимы работают передней и средней дельтой
  'Широчайшие': ['LATS'], 'Середина спины': ['TRAPEZIUS^L', 'RHOMBOIDS'], 'Ромбовидные': ['TRAPEZIUS^L', 'RHOMBOIDS'], 'Трапеции': ['TRAPEZIUS^T'], 'Разгибатели спины': ['BACK_LOWER'],
  'Бицепс': ['BICEPS'], 'Бицепс (нижняя часть)': ['BICEPS^L'], 'Бицепс (длинная головка)': ['BICEPS^O'], 'Брахиалис': ['BICEPS'], 'Предплечья': ['FOREARMS'],
  'Пресс': ['CORE'], 'Косые мышцы живота': ['OBLIQUES'], 'Нижний пресс': ['CORE^L'], 'Кор': ['CORE', 'OBLIQUES', 'BACK_LOWER'], 'Сгибатели бедра': ['QUADS'],
  'Квадрицепс': ['QUADS'], 'Ягодицы': ['GLUTES'], 'Бицепс бедра': ['HAMSTRINGS'],
  'Икры': ['CALVES'], 'Икры (камбаловидная+икроножная)': ['CALVES'], 'Камбаловидная мышца': ['CALVES^L']
};
const bodyBase = (g) => g.split('^')[0];
let bodyUid = 0;
const bodyGroups = (prim, sec) => {
  const g = (list) => new Set(list.flatMap((n) => BODY_MAP[n] || []));
  const P = g(prim), S = new Set([...g(sec)].filter((x) => !P.has(x)));
  return {P, S, all: [...P, ...S]};
};
// серый, чуть затемнённый снимок тела (в оригинале он цветной): цветовая матрица + яркость
const bodyDim = (id) => `<svg width="0" height="0" style="position:absolute"><filter id="${id}d" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope=".78" intercept="-.08"/><feFuncG type="linear" slope=".78" intercept="-.08"/><feFuncB type="linear" slope=".78" intercept="-.08"/></feComponentTransfer></filter></svg>`;
// невидимые «кнопки» поверх каждой мышцы (для экрана «Тело»): нажатие → ACT.muscle; тонкий контур подсказывает, что мышцы нажимаются
const bodyHit = (v) => '<g class="hit">' + Object.entries(v.muscles).map(([g, ds]) => ds.map((d) => `<path class="mh" d="${d}" data-act="muscle" data-g="${g}" fill="rgba(0,0,0,0)" pointer-events="all"/>`).join('')).join('') + '</g>';
// один рисунок тела (k — front|back) в рамке vb. Подсветка не плоская заливка, а «окраска» самого снимка: мышца
// тонируется лаймом (blend color), поверх объёмный блик (soft-light/screen), мягкое свечение снизу и тёмный край — рельеф и волокна остаются видны
function bodyView(k, id, vb, P, S, glow = 5, hit = false) {
  const v = BODY_DATA[k], cid = `${id}${k}`, defs = [], LIME = '#d4ff1a';
  const st = (o, f, c = LIME) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${f}"/>`, fade = `${st(0, 1)}${st(.35, .9)}${st(.7, .4)}${st(1, .12)}`;
  const L = (d, fill, blend, extra = '') => `<path d="${d}" fill="${fill}" style="mix-blend-mode:${blend}" ${extra}/>`;
  const strong = (d, fill, fade_) => `<path d="${d}" fill="${fill}" filter="url(#${cid}b)" style="mix-blend-mode:screen" opacity=".5"/>`
    + L(d, fill, 'color') + (fade_ ? L(d, fill, 'screen', 'opacity=".32"') : L(d, `url(#${cid}h)`, 'soft-light') + L(d, `url(#${cid}h)`, 'screen', 'opacity=".4"') + `<path d="${d}" fill="none" stroke="rgba(30,50,0,.5)" stroke-width="2.4" style="mix-blend-mode:multiply"/>`);
  const weak = (d) => L(d, LIME, 'color', 'opacity=".55"');
  const paths = (set, main) => [...set].map((g) => {
    const [base, mod] = g.split('^'), ds = v.muscles[base] || [];
    if (!mod || !v.pbox || !v.pbox[base]) return ds.map((d) => (main ? strong(d, LIME, false) : weak(d))).join('');
    // градиентное затухание: цвет с убывающей прозрачностью по рамке каждой мышцы
    return ds.map((d, i) => {
      const [x0, py0, x1, py1] = v.pbox[base][i], gb = v.box[base], y0 = mod === 'L' || mod === 'T' ? gb[0] : py0, y1 = mod === 'L' || mod === 'T' ? gb[1] : py1, w = x1 - x0, h = y1 - y0, pid = `${cid}${base}${mod}${i}`, inner = (x0 + x1) / 2 < 512;
      let grad;
      if (mod === 'U') grad = `<radialGradient id="${pid}" gradientUnits="userSpaceOnUse" cx="${inner ? x1 - w * .12 : x0 + w * .12}" cy="${Math.round(y0 + h * .1)}" r="${Math.round(Math.max(w, h) * 1.05)}">${fade}</radialGradient>`;
      else if (mod === 'L') grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y0}">${fade}</linearGradient>`;
      else if (mod === 'T') grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">${fade}</linearGradient>`;
      else grad = `<linearGradient id="${pid}" gradientUnits="userSpaceOnUse" x1="${inner ? x0 : x1}" y1="0" x2="${inner ? x1 : x0}" y2="0">${fade}</linearGradient>`;   // O: от наружного края к внутреннему
      defs.push(grad);
      return main ? strong(d, `url(#${pid})`, true) : L(d, `url(#${pid})`, 'color', 'opacity=".55"');
    }).join('');
  }).join('');
  const body = `<g class="bs">${paths(S, false)}</g><g class="bp">${paths(P, true)}</g>`;
  return `<svg viewBox="${vb}" role="img" aria-label="${k === 'front' ? 'Вид спереди' : 'Вид сзади'}">
    <defs><clipPath id="${cid}">${v.outline.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
      <filter id="${cid}b" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1536"><feGaussianBlur stdDeviation="${glow + 2}"/></filter>
      <radialGradient id="${cid}h" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="#f6ffb0" stop-opacity=".95"/><stop offset=".55" stop-color="${LIME}" stop-opacity=".55"/><stop offset="1" stop-color="#8fb800" stop-opacity=".25"/></radialGradient>${defs.join('')}</defs>
    <g clip-path="url(#${cid})"><image href="img/body-${k}.webp" width="1024" height="1536" filter="url(#${id}d)"/></g>
    ${body}${hit ? bodyHit(v) : ''}</svg>`;
}
/* prim / sec — списки названий мышц (как в EX.m / EX.m2). Два рисунка рядом (спереди и сзади), обрезанные по работающим мышцам. */
function bodyFig(prim, sec) {
  const {P, S, all} = bodyGroups(prim, sec);
  if (!all.length) return '';
  const id = 'bf' + (++bodyUid);
  let y0 = 1536, y1 = 0;
  [BODY_DATA.front, BODY_DATA.back].forEach((v) => all.forEach((g) => { const b = v.box[bodyBase(g)]; if (b) { y0 = Math.min(y0, b[0]); y1 = Math.max(y1, b[1]); } }));
  y0 -= 110; y1 += 110;
  if (y1 - y0 < 560) { const m = (y0 + y1) / 2; y0 = m - 280; y1 = m + 280; }
  y0 = Math.max(0, Math.round(y0)); y1 = Math.min(1536, Math.round(y1));
  const vb = `180 ${y0} 664 ${y1 - y0}`;
  return `<div class="bodyfig">${bodyDim(id)}${bodyView('front', id, vb, P, S)}${bodyView('back', id, vb, P, S)}</div>`;
}
/* маленькая квадратная схема для списка упражнений: один вид (где больше работающих мышц), кадр вокруг них */
function bodyThumb(prim, sec) {
  const {P, S, all} = bodyGroups(prim, sec);
  if (!all.length) return '';
  // вид, где работающие мышцы видны лучше всего: по площади их зон (основные весят больше помощников); при равенстве — спереди
  const area = (k) => [...P, ...S].reduce((t, g) => t + ((BODY_DATA[k].pbox[bodyBase(g)] || []).reduce((q, [x0, y0, x1, y1]) => q + (x1 - x0) * (y1 - y0), 0)) * (P.has(g) ? 1 : .05) * (k === 'back' && bodyBase(g) === 'CALVES' ? 2 : 1), 0);   // икры красивее и понятнее сзади
  const k = area('back') > area('front') * 1.4 ? 'back' : 'front', box = BODY_DATA[k].box;
  const use = all.filter((g) => box[bodyBase(g)]);
  let y0 = Math.min(...use.map((g) => box[bodyBase(g)][0])), y1 = Math.max(...use.map((g) => box[bodyBase(g)][1]));
  const size = Math.min(1500, Math.max(y1 - y0 + 200, 640)), cy = (y0 + y1) / 2;
  const top = Math.max(0, Math.min(1536 - size, Math.round(cy - size / 2)));
  const id = 'bt' + (++bodyUid);
  return `<div class="bt">${bodyDim(id)}${bodyView(k, id, `${Math.round(512 - size / 2)} ${top} ${size} ${size}`, P, S, 9)}</div>`;
}

/* ---------- экран «Тело»: нажимаемая модель и связь мышц с упражнениями ---------- */
const BODY_NAMES = {CHEST: 'Грудь', SHOULDERS_FRONT: 'Передние дельты', SHOULDERS_SIDE: 'Средние дельты', SHOULDERS_REAR: 'Задние дельты', BICEPS: 'Бицепс', TRICEPS: 'Трицепс', FOREARMS: 'Предплечья',
  TRAPEZIUS: 'Трапеции', LATS: 'Широчайшие', RHOMBOIDS: 'Ромбовидные и лопатка', BACK_LOWER: 'Низ спины', CORE: 'Пресс', OBLIQUES: 'Косые мышцы живота', QUADS: 'Квадрицепс', HAMSTRINGS: 'Бицепс бедра',
  GLUTES: 'Ягодицы', CALVES: 'Икры', ABDUCTORS: 'Отводящие мышцы бедра', ADDUCTORS: 'Приводящие мышцы бедра'};
// обе проекции полного роста: спереди и сзади; sel — выбранная группа мышц (подсвечивается)
function bodyStage(sel) {
  const id = 'bs' + (++bodyUid), vb = '180 30 664 1440', P = new Set(sel ? [sel] : []), none = new Set();
  return bodyDim(id) + `<div class="vf">${bodyView('front', id, vb, P, none, 6, true)}</div><div class="vb">${bodyView('back', id, vb, P, none, 6, true)}</div>`;
}
// какие упражнения из справочника качают группу g: [{id, role: 'main' | 'help'}]
function bodyExercises(g) {
  const has = (names) => names.some((n) => (BODY_MAP[n] || []).some((x) => bodyBase(x) === g));
  return Object.entries(EX).flatMap(([id, e]) => has(e.m) ? [{id, role: 'main'}] : has(e.m2) ? [{id, role: 'help'}] : []);
}
// в каких тренировках (из показанных в приложении) есть упражнение: основной вариант или вариант замены
function bodyPrograms(exId) {
  const days = SHOW_GROUPS ? Object.keys(DAYS) : GROUPS['3'].days, res = [];
  days.forEach((d) => DAYS[d].slots.forEach((s, i) => { if (s.opts.includes(exId)) res.push({title: DAYS[d].title, def: exOf(d, i) === exId}); }));
  return res;
}
