/* Схема тела со подсветкой работающих мышц (вид спереди и сзади).
   Тело и контуры мышц — из проекта MuscleMap (MIT, см. LICENSE-MuscleMap.txt); подсветка, обрезка и стиль — наши. */
const BODY_MAP = {
  'Грудь': ['CHEST'], 'Верх груди': ['CHEST^U'],   // ^U — верхняя часть группы, ^L — нижняя
  'Трицепс': ['TRICEPS'], 'Трицепс (длинная головка)': ['TRICEPS'],
  'Передние дельты': ['SHOULDERS_FRONT'], 'Средние дельты': ['SHOULDERS_SIDE'], 'Задние дельты': ['SHOULDERS_REAR'],
  'Плечи (дельты)': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'], 'Плечи': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE'],   // жимы работают передней и средней дельтой
  'Широчайшие': ['LATS'], 'Середина спины': ['RHOMBOIDS'], 'Ромбовидные': ['RHOMBOIDS'], 'Трапеции': ['TRAPEZIUS'], 'Разгибатели спины': ['BACK_LOWER'],
  'Бицепс': ['BICEPS'], 'Бицепс (нижняя часть)': ['BICEPS'], 'Бицепс (длинная головка)': ['BICEPS'], 'Брахиалис': ['BICEPS'], 'Предплечья': ['FOREARMS'],
  'Пресс': ['CORE', 'OBLIQUES'], 'Нижний пресс': ['CORE^L'], 'Кор': ['CORE', 'OBLIQUES', 'BACK_LOWER'], 'Сгибатели бедра': ['QUADS'],
  'Квадрицепс': ['QUADS'], 'Ягодицы': ['GLUTES'], 'Бицепс бедра': ['HAMSTRINGS'],
  'Икры': ['CALVES'], 'Икры (камбаловидная+икроножная)': ['CALVES'], 'Камбаловидная мышца': ['CALVES']
};
const BODY_PART = {U: .5, L: .5};   // какую долю высоты группы закрашивать при ^U (сверху) и ^L (снизу)
const bodyBase = (g) => g.split('^')[0];
let bodyUid = 0;
const bodyGroups = (prim, sec) => {
  const g = (list) => new Set(list.flatMap((n) => BODY_MAP[n] || []));
  const P = g(prim), S = new Set([...g(sec)].filter((x) => !P.has(x)));
  return {P, S, all: [...P, ...S]};
};
// серый, чуть затемнённый снимок тела (в оригинале он цветной): цветовая матрица + яркость
const bodyDim = (id) => `<svg width="0" height="0" style="position:absolute"><filter id="${id}d" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope=".78" intercept="-.08"/><feFuncG type="linear" slope=".78" intercept="-.08"/><feFuncB type="linear" slope=".78" intercept="-.08"/></feComponentTransfer></filter></svg>`;
// один рисунок тела (k — front|back) в рамке vb; glow — свечение у основных мышц
function bodyView(k, id, vb, P, S, glow = 5) {
  const v = BODY_DATA[k], cid = `${id}${k}`;
  const clips = [];
  const paths = (set, cls) => [...set].map((g) => {
    const [base, mod] = g.split('^'), ds = (v.muscles[base] || []).map((d) => `<path class="${cls}" d="${d}"/>`).join('');
    if (!mod || !v.box[base]) return ds;
    const [a, b] = v.box[base], h = (b - a) * BODY_PART[mod], y = mod === 'U' ? a : b - h, pid = `${cid}${base}${mod}`;
    clips.push(`<clipPath id="${pid}"><rect x="0" y="${y}" width="1024" height="${h}"/></clipPath>`);
    return `<g clip-path="url(#${pid})">${ds}</g>`;
  }).join('');
  const body = `<g class="bs">${paths(S, 'bm s')}</g><g class="bp" filter="url(#${cid}g)">${paths(P, 'bm p')}</g>`;
  return `<svg viewBox="${vb}" role="img" aria-label="${k === 'front' ? 'Вид спереди' : 'Вид сзади'}">
    <defs><clipPath id="${cid}">${v.outline.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
      <filter id="${cid}g" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1536"><feGaussianBlur stdDeviation="${glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>${clips.join('')}</defs>
    <g clip-path="url(#${cid})"><image href="img/body-${k}.webp" width="1024" height="1536" filter="url(#${id}d)"/></g>
    ${body}</svg>`;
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
  const cnt = (k) => [...P].filter((g) => BODY_DATA[k].box[bodyBase(g)]).length;
  const k = cnt('back') > cnt('front') ? 'back' : 'front', box = BODY_DATA[k].box;
  const use = all.filter((g) => box[bodyBase(g)]);
  let y0 = Math.min(...use.map((g) => box[bodyBase(g)][0])), y1 = Math.max(...use.map((g) => box[bodyBase(g)][1]));
  const size = Math.min(1500, Math.max(y1 - y0 + 200, 640)), cy = (y0 + y1) / 2;
  const top = Math.max(0, Math.min(1536 - size, Math.round(cy - size / 2)));
  const id = 'bt' + (++bodyUid);
  return `<div class="bt">${bodyDim(id)}${bodyView(k, id, `${Math.round(512 - size / 2)} ${top} ${size} ${size}`, P, S, 9)}</div>`;
}
