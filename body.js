/* Схема тела со подсветкой работающих мышц (вид спереди и сзади).
   Тело и контуры мышц — из проекта MuscleMap (MIT, см. LICENSE-MuscleMap.txt); подсветка, обрезка и стиль — наши. */
const BODY_MAP = {
  'Грудь': ['CHEST'], 'Верх груди': ['CHEST'],
  'Трицепс': ['TRICEPS'], 'Трицепс (длинная головка)': ['TRICEPS'],
  'Передние дельты': ['SHOULDERS_FRONT'], 'Средние дельты': ['SHOULDERS_SIDE'], 'Задние дельты': ['SHOULDERS_REAR'],
  'Плечи (дельты)': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE', 'SHOULDERS_REAR'], 'Плечи': ['SHOULDERS_FRONT', 'SHOULDERS_SIDE', 'SHOULDERS_REAR'],
  'Широчайшие': ['LATS'], 'Середина спины': ['RHOMBOIDS'], 'Ромбовидные': ['RHOMBOIDS'], 'Трапеции': ['TRAPEZIUS'], 'Разгибатели спины': ['BACK_LOWER'],
  'Бицепс': ['BICEPS'], 'Бицепс (нижняя часть)': ['BICEPS'], 'Бицепс (длинная головка)': ['BICEPS'], 'Брахиалис': ['BICEPS'], 'Предплечья': ['FOREARMS'],
  'Пресс': ['CORE', 'OBLIQUES'], 'Нижний пресс': ['CORE'], 'Кор': ['CORE', 'OBLIQUES', 'BACK_LOWER'], 'Сгибатели бедра': ['QUADS'],
  'Квадрицепс': ['QUADS'], 'Ягодицы': ['GLUTES'], 'Бицепс бедра': ['HAMSTRINGS'],
  'Икры': ['CALVES'], 'Икры (камбаловидная+икроножная)': ['CALVES'], 'Камбаловидная мышца': ['CALVES']
};
let bodyUid = 0;
/* prim / sec — списки названий мышц (как в EX.m / EX.m2). Вернёт разметку: два рисунка рядом (спереди и сзади), обрезанные по работающим мышцам. */
function bodyFig(prim, sec) {
  const groups = (list) => new Set(list.flatMap((n) => BODY_MAP[n] || []));
  const P = groups(prim), S = new Set([...groups(sec)].filter((g) => !P.has(g)));
  const all = [...P, ...S];
  if (!all.length) return '';
  const id = 'bf' + (++bodyUid);
  let y0 = 1536, y1 = 0;
  [BODY_DATA.front, BODY_DATA.back].forEach((v) => all.forEach((g) => { if (v.box[g]) { y0 = Math.min(y0, v.box[g][0]); y1 = Math.max(y1, v.box[g][1]); } }));
  y0 -= 110; y1 += 110;
  if (y1 - y0 < 560) { const m = (y0 + y1) / 2; y0 = m - 280; y1 = m + 280; }
  y0 = Math.max(0, Math.round(y0)); y1 = Math.min(1536, Math.round(y1));
  const x0 = 180, w = 664, vb = `${x0} ${y0} ${w} ${y1 - y0}`;
  const one = (k, img) => {
    const v = BODY_DATA[k], cid = `${id}${k}`;
    const paths = (set, cls) => [...set].flatMap((g) => (v.muscles[g] || []).map((d) => `<path class="${cls}" d="${d}"/>`)).join('');
    return `<svg viewBox="${vb}" role="img" aria-label="${k === 'front' ? 'Вид спереди' : 'Вид сзади'}">
      <defs><clipPath id="${cid}">${v.outline.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
        <filter id="${cid}g" filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1536"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <g clip-path="url(#${cid})"><image href="img/body-${k}.webp" width="1024" height="1536" filter="url(#${id}d)"/></g>
      <g class="bs">${paths(S, 'bm s')}</g><g class="bp" filter="url(#${cid}g)">${paths(P, 'bm p')}</g></svg>`;
  };
  // серый, чуть затемнённый снимок тела (в оригинале он цветной): цветовая матрица + яркость
  const dim = `<svg width="0" height="0" style="position:absolute"><filter id="${id}d" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope=".78" intercept="-.08"/><feFuncG type="linear" slope=".78" intercept="-.08"/><feFuncB type="linear" slope=".78" intercept="-.08"/></feComponentTransfer></filter></svg>`;
  return `<div class="bodyfig">${dim}${one('front')}${one('back')}</div>`;
}
