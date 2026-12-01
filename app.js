/* Фитнес-трекер «Масса». Вся логика на клиенте, данные — в localStorage (слой Store можно заменить на API). */
'use strict';

/* ---------- утилиты ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const fmtDate = (s, o = {weekday:'short', day:'numeric', month:'long'}) => parseD(s).toLocaleDateString('ru-RU', o);
const r1 = (x) => Math.round(x * 10) / 10;
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const IC = {check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>', timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  drop:'<path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3z"/>', plus:'<path d="M12 5v14M5 12h14"/>', chev:'<path d="M6 9l6 6 6-6"/>', left:'<path d="M15 6l-6 6 6 6"/>', right:'<path d="M9 6l6 6-6 6"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', play:'<path d="M7 4.5v15l12-7.5z"/>', swap:'<path d="M7 7h11l-3-3M17 17H6l3 3"/>'};
const ic = (n, s) => `<svg class="ic" viewBox="0 0 24 24"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${IC[n]}</svg>`;
const topHead = (eyebrow, title) => `<div class="top"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- хранилище ---------- */
const Store = {
  KEY: 'masa_v1',
  load() { try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; } },
  save(s) { try { localStorage.setItem(this.KEY, JSON.stringify(s)); } catch (e) { toast('Не удалось сохранить данные'); } }
};
const today0 = ymd();
const DEFAULT_PROFILE = {weight: 76, height: 177, age: 35, sex: 'm', activity: 1.55, goal: 80, months: 8, start: today0};
const S = Object.assign({
  v: 1, profile: DEFAULT_PROFILE,
  choices: {}, session: null, workouts: [], food: {}, water: {}, weights: [{d: today0, w: 76}], recents: []
}, Store.load() || {});
S.profile = Object.assign({}, DEFAULT_PROFILE, S.profile);   // дозаполняем поля, которых нет в старых/импортированных данных
if (S.profile.height === 178 && S.profile.age === 28) { S.profile.height = 177; S.profile.age = 35; }   // миграция старых тестовых значений
const save = () => Store.save(S);

/* ---------- расчёты питания ---------- */
function currentWeight() { const w = S.weights.slice().sort((a, b) => a.d.localeCompare(b.d)); return w.length ? w[w.length - 1].w : S.profile.weight; }
function targets() {
  const p = S.profile, w = currentWeight();
  const bmr = 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.activity;
  const end = addDays(p.start, Math.round(p.months * 30.4));
  const daysLeft = Math.max(30, (parseD(end) - parseD(ymd())) / 864e5);
  let surplus = w >= p.goal ? 0 : Math.min(400, Math.max(150, (p.goal - w) * 7700 / daysLeft));
  const kcal = Math.round((tdee + surplus) / 10) * 10;
  const prot = Math.round(w * 2), fat = Math.round(w * 1);
  const carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return {bmr: Math.round(bmr), tdee: Math.round(tdee), surplus: Math.round(surplus), kcal, p: prot, f: fat, c: carb, water: Math.round(w * 35 / 50) * 50, end, perMonth: r1((p.goal - w) / (daysLeft / 30.4))};
}
function dayTotals(d) {
  const t = {k: 0, p: 0, f: 0, c: 0};
  (S.food[d] || []).forEach(e => { t.k += e.k; t.p += e.p; t.f += e.f; t.c += e.c; });
  return t;
}

/* ---------- состояние UI ---------- */
function defaultDay() {
  const wd = new Date().getDay() || 7; // 1..7
  let best = 'u1', bd = 9;
  DAY_ORDER.forEach(id => { const d = (DAYS[id].wd - wd + 7) % 7; if (d < bd) { bd = d; best = id; } });
  return best;
}
const ui = {tab: 'train', day: defaultDay(), open: 0, foodDate: today0, rest: null, add: null};

/* ---------- toast / sheet ---------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; ui.add = null; }

/* ---------- тренировки: логика ---------- */
const exOf = (dayId, i) => S.choices[dayId + '.' + i] || DAYS[dayId].slots[i].opts[0];
function lastPerf(exId) {
  for (const w of S.workouts) { const e = w.exercises.find(x => x.exId === exId); if (e && e.sets.length) return e; }
  return null;
}
function suggest(exId, slot) {
  const ex = EX[exId], last = lastPerf(exId);
  if (!last) return {w: 0, up: false, last: null};
  const maxW = Math.max(...last.sets.map(s => s.w));
  const hitTop = last.sets.length >= slot.sets && last.sets.every(s => s.r >= (s.max || slot.reps[1]));
  const inc = ex.inc || (ex.t === 'c' ? 2.5 : 1);
  return {w: hitTop ? maxW + inc : maxW, up: hitTop, last};
}
function newSets(dayId, i, exId) {
  const slot = DAYS[dayId].slots[i], sg = suggest(exId, slot);
  return Array.from({length: slot.sets}, () => ({w: sg.w || '', r: slot.reps[1], done: false}));
}
function startSession() {
  const day = DAYS[ui.day];
  S.session = {id: uid(), dayId: ui.day, start: Date.now(), warm: [false, false, false],
    ex: day.slots.map((s, i) => { const exId = exOf(ui.day, i); return {exId, sets: newSets(ui.day, i, exId)}; })};
  ui.open = 0; save(); render();
}
function sessionStats(ses) {
  let sets = 0, vol = 0, total = 0;
  ses.ex.forEach(e => e.sets.forEach(s => { total++; if (s.done) { sets++; vol += (s.w || 0) * s.r; } }));
  return {sets, vol, total};
}
function finishSession() {
  const ses = S.session; if (!ses) return;
  const day = DAYS[ses.dayId];
  const exs = ses.ex.map((e, i) => ({exId: e.exId, name: EX[e.exId].n, unit: EX[e.exId].unit || 'повт',
    sets: e.sets.filter(s => s.done).map(s => ({w: num(s.w), r: num(s.r), max: day.slots[i].reps[1]}))})).filter(e => e.sets.length);
  const st = sessionStats(ses);
  if (!exs.length) { S.session = null; save(); closeSheet(); stopRest(); render(); toast('Тренировка отменена'); return; }
  S.workouts.unshift({id: ses.id, dayId: ses.dayId, title: day.title, date: ymd(new Date(ses.start)), start: ses.start, end: Date.now(), vol: Math.round(st.vol), sets: st.sets, exercises: exs});
  S.session = null; save(); closeSheet(); stopRest(); ui.tab = 'prog'; render(); toast('Тренировка сохранена');
}
function restFor(slot, exId) {
  if (slot.ss === 'a') return 20;
  return EX[exId].t === 'c' ? 120 : 75;
}

/* ---------- таймер отдыха ---------- */
let audioCtx;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach(t => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(.2, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + t + .2); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + .22); });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
function startRest(sec, label) {
  ui.rest = {end: Date.now() + sec * 1000, total: sec, label, done: false};
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume && audioCtx.resume(); } catch (e) {}
  renderRest();
}
function stopRest() { ui.rest = null; renderRest(); }
function renderRest() {
  const el = $('#rest'), r = ui.rest;
  if (!r) { el.innerHTML = ''; return; }
  el.innerHTML = r.done
    ? `<div class="restbox end"><div class="row sp"><div><b>Отдых окончен</b><div class="sm">${esc(r.label)}</div></div><button data-act="restStop" class="btn-s">Дальше</button></div></div>`
    : `<div class="restbox"><div class="row sp"><div><div class="sm mut" style="font-weight:700">${ic('timer', 14)} Отдых · ${esc(r.label)}</div><div class="rt" id="rt">${mmss((r.end - Date.now()) / 1000)}</div></div>
       <div class="row"><button data-act="restAdd" data-v="-15" class="btn-s">−15</button><button data-act="restAdd" data-v="15" class="btn-s">+15</button><button data-act="restStop" class="btn-s btn-p">Пропустить</button></div></div>
       <div class="bar-o"><i id="rb" style="width:100%"></i></div></div>`;
}
setInterval(() => {
  const r = ui.rest;
  if (r && !r.done) {
    const left = (r.end - Date.now()) / 1000;
    if (left <= 0) { r.done = true; beep(); renderRest(); }
    else { const a = $('#rt'), b = $('#rb'); if (a) a.textContent = mmss(left); if (b) b.style.width = Math.max(0, left / r.total * 100) + '%'; }
  }
  const el = $('#elapsed'); if (el && S.session) el.textContent = mmss((Date.now() - S.session.start) / 1000);
}, 250);

/* ---------- рендер: вкладка «Тренировка» ---------- */
function weekStrip() {
  const now = new Date(), wd = now.getDay() || 7, mon = addDays(ymd(now), 1 - wd);
  const names = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const cells = names.map((n, i) => {
    const d = addDays(mon, i), plan = DAY_ORDER.find(id => DAYS[id].wd === i + 1);
    const done = S.workouts.some(w => w.date === d);
    return `<div class="wd ${d === today0 ? 'today' : ''} ${done ? 'done' : ''} ${plan ? 'plan' : ''}"><span>${n}</span><i class="dn">${done ? ic('check', 15) : parseD(d).getDate()}</i></div>`;
  }).join('');
  return `<div class="week">${cells}</div>`;
}
function weekDone() { const mon = addDays(today0, 1 - (new Date().getDay() || 7)); return S.workouts.filter(w => w.date >= mon && w.date <= addDays(mon, 6)).length; }
function viewTrain() {
  if (S.session) return viewSession();
  const day = DAYS[ui.day], wdone = weekDone(), pct = Math.min(100, Math.round(wdone / 4 * 100));
  const chips = DAY_ORDER.map(id => `<button class="chip ${id === ui.day ? 'on' : ''}" data-act="day" data-id="${id}">${DAYS[id].title}</button>`).join('');
  const slots = day.slots.map((s, i) => {
    const exId = exOf(ui.day, i), ex = EX[exId], multi = s.opts.length > 1;
    return `<div class="xcard"><div class="xb"><div><div class="gnum">${i + 1}. ${esc(s.g)}</div><div class="xt">${esc(ex.n)}</div></div>
      <div class="xm"><span class="ci"><i>${ic('list')}</i>${s.sets} × ${s.reps[0]}–${s.reps[1]} ${ex.unit || 'повт'}</span><span class="ci"><i>${ic('timer')}</i>${mmss(restFor(s, exId))}</span></div>
      ${multi ? `<button class="xbar" data-act="pick" data-i="${i}"><span>Заменить</span><i>${ic('swap', 15)}</i></button>` : `<div class="xbar" style="pointer-events:none"><span>${esc(ex.m.join(', '))}</span></div>`}</div></div>`;
  }).join('');
  const ring = `<div class="mring"><svg viewBox="0 0 62 62"><circle cx="31" cy="31" r="26" fill="none" style="stroke:var(--card3)" stroke-width="6"/><circle cx="31" cy="31" r="26" fill="none" style="stroke:var(--acc)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 26 * pct / 100} 999"/></svg><b>${pct}%</b></div>`;
  return `<div class="top"><div class="eyebrow">${fmtDate(today0)}</div><h1>Тренировка</h1></div>${weekStrip()}
    <div class="chips" style="margin-top:16px">${chips}</div>
    <div class="goal"><div class="gh"><div class="gicon"><svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg></div>
      <div class="grow"><h3>${day.title}</h3><div class="sm mut">${day.sub} · ≈ 55 мин</div></div>${ring}</div>
      <button class="btn-p btn-w" data-act="start">Начать тренировку ${ic('play', 16)}</button></div>
    <h2>План на день</h2>${slots}
    <details class="card rules"><summary>Общие правила${ic('chev', 18)}</summary>${RULES.map(r => `<p><b>${r[0]}.</b> ${r[1]}</p>`).join('')}</details>`;
}
function viewSession() {
  const ses = S.session, day = DAYS[ses.dayId], st = sessionStats(ses);
  const warm = ['5 мин лёгкого кардио', 'Суставная разминка', '1–2 разминочных подхода с лёгким весом'];
  const cards = ses.ex.map((e, i) => exCard(day, e, i)).join('');
  const pct = st.total ? st.sets / st.total * 100 : 0;
  return `<div class="sesbar"><div class="row sp"><div><div class="eyebrow">Идёт тренировка</div><h1>${day.title}</h1></div>
      <button class="btn-p btn-s" data-act="finish">Завершить</button></div>
      <div class="row sm" style="margin-top:10px;font-weight:700"><span class="mut">${ic('timer', 16)}</span><span id="elapsed" class="num" style="font-size:16px">${mmss((Date.now() - ses.start) / 1000)}</span><span class="mut">· ${st.sets} из ${st.total} подходов</span></div>
      <div class="pb"><i style="width:${pct}%"></i></div></div>
    <details class="card"${ses.warm.some(Boolean) ? '' : ' open'}><summary><span>Разминка <span class="mut sm">${ses.warm.filter(Boolean).length}/3</span></span>${ic('chev', 18)}</summary>
      ${warm.map((w, i) => `<label class="chk"><input type="checkbox" data-in="warm" data-i="${i}" ${ses.warm[i] ? 'checked' : ''}> <span>${w}</span></label>`).join('')}</details>
    ${cards}
    <button class="btn-d btn-w" data-act="cancel" style="margin-top:32px">Отменить тренировку</button>`;
}
function exCard(day, e, i) {
  const slot = day.slots[i], ex = EX[e.exId], done = e.sets.filter(s => s.done).length, open = ui.open === i;
  const head = `<div class="ex-h" data-act="open" data-i="${i}">
    <div class="grow"><div class="sm mut" style="font-weight:600">${slot.ss ? 'Суперсет · ' : ''}${esc(slot.g)}</div><div style="font-weight:700">${esc(ex.n)}</div></div>
    <div class="dots">${e.sets.map(s => `<i class="${s.done ? 'd' : ''}"></i>`).join('')}</div></div>`;
  if (!open) return `<div class="ex ${slot.ss ? 'ss' : ''}">${head}</div>`;
  const sg = suggest(e.exId, slot), unit = ex.unit || 'повт';
  const rows = e.sets.map((s, k) => `<div class="sr ${s.done ? 'done' : ''}"><span class="n">${k + 1}</span>
    <span class="pl num">${slot.reps[0]}–${slot.reps[1]}</span>
    ${ex.unit ? '<span class="mut" style="text-align:center">—</span>' : `<input type="number" inputmode="decimal" step="0.5" min="0" value="${s.w}" placeholder="кг" data-in="w" data-i="${i}" data-k="${k}">`}
    <input type="number" inputmode="numeric" min="0" value="${s.r}" data-in="r" data-i="${i}" data-k="${k}">
    <button class="ck" data-act="done" data-i="${i}" data-k="${k}" aria-label="Подход выполнен">${ic('check')}</button></div>`).join('');
  const last = sg.last ? `Прошлый раз: ${sg.last.sets.map(s => ex.unit ? s.r : s.w + '×' + s.r).join(', ')}` : 'Первый раз — подбери рабочий вес (1–2 повтора в запасе)';
  return `<div class="ex ${slot.ss ? 'ss' : ''}">${head}<div class="ex-b">
    <div>${ex.m.map(m => `<span class="tag p">${esc(m)}</span>`).join('')}${ex.m2.map(m => `<span class="tag s">${esc(m)}</span>`).join('')}</div>
    <div class="sm mut" style="margin:6px 0 4px">${esc(ex.tip)}</div>
    <div class="hint">${esc(last)}${sg.up ? '<br><b>↑ Верх диапазона выполнен — добавь вес: ' + sg.w + ' кг</b>' : ''}</div>
    <div class="sh"><span>#</span><span>План</span><span>${ex.unit ? '' : 'Вес, кг'}</span><span>Факт, ${unit}</span><span></span></div>${rows}
    <div class="row sp" style="margin-top:8px"><span class="sm mut" style="font-weight:600">${ic('timer', 14)} Отдых ${mmss(restFor(slot, e.exId))}</span>
    ${slot.opts.length > 1 ? `<button class="btn-s" data-act="swap" data-i="${i}">${ic('swap', 14)} Заменить</button>` : ''}</div></div></div>`;
}

/* ---------- вкладка «Питание» ---------- */
function ring(frac, color) {
  const r = 60, c = 2 * Math.PI * r, f = Math.min(1, frac), over = color === 'var(--warn)';
  return `<svg viewBox="0 0 148 148"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--acc2)"/></linearGradient></defs>
    <circle cx="74" cy="74" r="${r}" fill="none" style="stroke:var(--card2)" stroke-width="13"/><circle cx="74" cy="74" r="${r}" fill="none" ${over ? 'style="stroke:var(--warn)"' : 'stroke="url(#rg)"'} stroke-width="13" stroke-linecap="round" stroke-dasharray="${c * f} ${c}"/></svg>`;
}
function macBar(label, val, tgt, color, unit = 'г') {
  const pct = tgt ? Math.min(100, val / tgt * 100) : 0;
  return `<div class="mac"><div class="t"><span>${label}</span><span><b>${Math.round(val)}</b> <span class="mut">/ ${Math.round(tgt)} ${unit}</span></span></div><div class="pb"><i style="width:${pct}%;background:${color}"></i></div></div>`;
}
function viewFood() {
  const d = ui.foodDate, T = targets(), tot = dayTotals(d), water = S.water[d] || 0, left = T.kcal - tot.k;
  const meals = MEALS.map(([id, name]) => {
    const items = (S.food[d] || []).filter(e => e.meal === id);
    const kc = items.reduce((a, e) => a + e.k, 0);
    return `<div class="card"><div class="row sp"><h3>${name} <span class="mut sm num">${Math.round(kc)} ккал</span></h3><button class="btn-s btn-b" data-act="addFood" data-meal="${id}">${ic('plus', 14)} Добавить</button></div>
      ${items.map(e => `<div class="food"><div class="grow"><div>${esc(e.name)}${e.amt ? ` <span class="mut sm">${esc(e.amt)} ${esc(e.u || 'г')}</span>` : ''}</div><div class="sm mut">Б ${r1(e.p)} · Ж ${r1(e.f)} · У ${r1(e.c)}</div></div><b>${Math.round(e.k)}</b><button class="x" data-act="delFood" data-id="${e.id}" aria-label="Удалить">${ic('x')}</button></div>`).join('')}</div>`;
  }).join('');
  return `${topHead('Дневник', 'Питание')}
    <div class="daynav"><button data-act="fdate" data-v="-1" aria-label="Предыдущий день">${ic('left')}</button><b>${d === today0 ? 'Сегодня, ' : ''}${fmtDate(d)}</b><button data-act="fdate" data-v="1" aria-label="Следующий день" ${d >= today0 ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button></div>
    <div class="card"><div class="row"><div class="ring">${ring(tot.k / T.kcal, tot.k > T.kcal * 1.1 ? 'var(--warn)' : 'var(--acc)')}<div class="c"><b>${Math.round(tot.k)}</b><span class="sm mut">из ${T.kcal} ккал</span></div></div>
      <div class="grow"><div class="sm mut">${left >= 0 ? 'Осталось' : 'Перебор'}</div><div class="big ${left >= 0 ? 'acc' : 'warn'}">${Math.abs(Math.round(left))} <span class="sm mut" style="font-family:var(--font)">ккал</span></div>
      <div class="sm mut" style="margin-top:8px;line-height:1.35">Расход ${T.tdee} + профицит ${T.surplus} ккал</div></div></div>
      ${macBar('Белки', tot.p, T.p, 'var(--pro)')}${macBar('Жиры', tot.f, T.f, 'var(--fat)')}${macBar('Углеводы', tot.c, T.c, 'var(--carb)')}</div>
    <div class="card"><div class="row sp"><h3><span style="color:var(--acc2)">${ic('drop', 18)}</span> Вода <span class="mut sm num">${water} / ${T.water} мл</span></h3><div class="row"><button class="btn-s" data-act="water" data-v="250">+250</button><button class="btn-s" data-act="water" data-v="500">+500</button><button class="btn-s" data-act="water" data-v="-250">−</button></div></div>
      <div class="pb" style="margin-top:10px"><i style="width:${Math.min(100, water / T.water * 100)}%;background:linear-gradient(90deg,var(--acc2),var(--acc))"></i></div></div>
    ${meals}`;
}
function addSheet() {
  const a = ui.add;
  const tabs = [['db', 'База'], ['recent', 'Недавнее'], ['manual', 'Вручную']].map(([id, n]) => `<button class="chip ${a.tab === id ? 'on' : ''}" data-act="atab" data-v="${id}">${n}</button>`).join('');
  let body = '';
  if (a.tab === 'manual') {
    body = `<label>Название</label><input id="m_n" placeholder="Например, борщ"><div class="g2"><div><label>Ккал</label><input id="m_k" type="number" inputmode="decimal"></div><div><label>Белки, г</label><input id="m_p" type="number" inputmode="decimal"></div><div><label>Жиры, г</label><input id="m_f" type="number" inputmode="decimal"></div><div><label>Углеводы, г</label><input id="m_c" type="number" inputmode="decimal"></div></div>
      <div class="hint mut" style="margin-top:10px">Если вписать только ккал и название — БЖУ будут нули. Точное распознавание блюд по фото — задача для ИИ (см. README).</div>
      <button class="btn-p btn-w" data-act="saveManual" style="margin-top:10px">Добавить</button>`;
  } else if (a.sel) {
    const f = a.sel, g = a.grams;
    body = `<div class="row sp"><b>${esc(f.n)}</b><button class="btn-s" data-act="unsel">Назад</button></div><div class="sm mut">на 100 г: ${f.k} ккал · Б ${f.p} · Ж ${f.f} · У ${f.c}</div>
      <label>Количество (г / мл)</label><input id="grams" type="number" inputmode="decimal" value="${g}"><div class="chips" style="margin-top:8px">${[50, 100, 150, 200, 250, 300].map(v => `<button class="chip" data-act="g" data-v="${v}">${v}</button>`).join('')}</div>
      <div class="hint" id="calc"></div><button class="btn-p btn-w" data-act="saveFood">Добавить</button>`;
  } else {
    body = `${a.tab === 'db' ? '<input id="q" placeholder="Поиск продукта…" autocomplete="off" style="margin:10px 0">' : '<div style="height:8px"></div>'}<div id="flist"></div>`;
  }
  return `<div class="row sp"><h3>Добавить · ${MEALS.find(m => m[0] === a.meal)[1]}</h3><button class="btn-s" data-act="closeSheet">Закрыть</button></div><div class="chips" style="margin-top:10px">${tabs}</div>${body}`;
}
function fillFoodList() {
  const el = $('#flist'); if (!el) return;
  const a = ui.add;
  if (a.tab === 'db') {
    const q = ($('#q') ? $('#q').value : '').toLowerCase().trim();
    el.innerHTML = FOODS.map((f, i) => ({f, i})).filter(x => x.f.n.toLowerCase().includes(q)).map(({f, i}) =>
      `<button class="opt" data-act="selFood" data-i="${i}"><span class="grow">${esc(f.n)}</span><span class="sm mut">${f.k} ккал/100г</span></button>`).join('') || '<div class="mut">Ничего не найдено — добавь вручную</div>';
  } else {
    el.innerHTML = S.recents.length ? S.recents.map((f, i) => `<button class="opt" data-act="recFood" data-i="${i}"><span class="grow">${esc(f.name)}</span><span class="sm mut">${Math.round(f.k)} ккал</span></button>`).join('') : '<div class="mut">Пока пусто — добавленные продукты появятся здесь</div>';
  }
}
function updCalc() {
  const a = ui.add, el = $('#calc'); if (!el || !a || !a.sel) return;
  const g = num($('#grams').value), f = a.sel, m = g / 100;
  el.innerHTML = `<b>${Math.round(f.k * m)} ккал</b> · Б ${r1(f.p * m)} · Ж ${r1(f.f * m)} · У ${r1(f.c * m)}`;
}
function logFood(e) {
  const d = ui.foodDate;
  (S.food[d] = S.food[d] || []).push(Object.assign({id: uid()}, e));
  const key = e.name + '|' + Math.round(e.k);
  S.recents = [{name: e.name, k: e.k, p: e.p, f: e.f, c: e.c, amt: e.amt, u: e.u}].concat(S.recents.filter(r => r.name + '|' + Math.round(r.k) !== key)).slice(0, 25);
  save(); closeSheet(); render(); toast('Добавлено');
}

/* ---------- вкладка «Прогресс» ---------- */
function weightChart() {
  const p = S.profile, W = 340, H = 170, pl = 34, pb = 20, pt = 8;
  const t0 = parseD(p.start).getTime(), t1 = parseD(targets().end).getTime();
  const pts = S.weights.slice().sort((a, b) => a.d.localeCompare(b.d));
  const ws = pts.map(x => x.w).concat([p.weight, p.goal]);
  const lo = Math.floor(Math.min(...ws) - 1), hi = Math.ceil(Math.max(...ws) + 1);
  const X = (t) => pl + (t - t0) / Math.max(1, t1 - t0) * (W - pl - 6), Y = (w) => pt + (hi - w) / (hi - lo) * (H - pt - pb);
  const xs = (d) => Math.min(W - 6, Math.max(pl, X(parseD(d).getTime())));
  const grid = []; for (let w = lo; w <= hi; w++) grid.push(`<line x1="${pl}" x2="${W}" y1="${Y(w)}" y2="${Y(w)}" style="stroke:var(--line)"/><text x="${pl - 6}" y="${Y(w) + 4}" style="fill:var(--mut)" font-size="10" text-anchor="end">${w}</text>`);
  const line = pts.map(x => `${xs(x.d)},${Y(x.w)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%">${grid.join('')}
    <line x1="${X(t0)}" y1="${Y(p.weight)}" x2="${X(t1)}" y2="${Y(p.goal)}" style="stroke:var(--mut)" stroke-dasharray="5 5" stroke-width="2" stroke-linecap="round"/>
    <polyline points="${line}" fill="none" style="stroke:var(--acc)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>${pts.map(x => `<circle cx="${xs(x.d)}" cy="${Y(x.w)}" r="4.5" style="fill:var(--bg);stroke:var(--acc)" stroke-width="2.5"/>`).join('')}
    <text x="${pl}" y="${H - 4}" style="fill:var(--mut)" font-size="10">${fmtDate(p.start, {day: 'numeric', month: 'short'})}</text><text x="${W - 6}" y="${H - 4}" style="fill:var(--mut)" font-size="10" text-anchor="end">${fmtDate(targets().end, {month: 'short', year: '2-digit'})}</text></svg>
    <div class="sm mut" style="margin-top:4px;font-weight:600">Сплошная — факт, пунктир — план (${p.weight} → ${p.goal} кг за ${p.months} мес.)</div>`;
}
function viewProg() {
  const T = targets(), cw = currentWeight();
  const days = Array.from({length: 7}, (_, i) => addDays(today0, i - 6));
  const maxK = Math.max(T.kcal * 1.2, ...days.map(d => dayTotals(d).k));
  const bars = days.map(d => { const k = dayTotals(d).k; return `<div class="bc"><div class="tr"><i style="height:${Math.min(100, k / maxK * 100)}%;${k > 0 && k >= T.kcal * .95 ? '' : 'opacity:.75'}"></i></div><span>${fmtDate(d, {weekday: 'short'})}<br><b>${parseD(d).getDate()}</b></span></div>`; }).join('');
  const logged = days.filter(d => dayTotals(d).k > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, d) => a + dayTotals(d).k, 0) / logged.length) : 0;
  const wk = S.workouts.map(w => `<details class="wk"><summary class="row sp"><div><b>${esc(w.title)}</b> <span class="mut sm">${fmtDate(w.date)}</span><div class="sm mut">${w.sets} подходов · ${w.vol} кг объём · ${Math.max(1, Math.round((w.end - w.start) / 60000))} мин</div></div><span class="mut">${ic('chev', 18)}</span></summary>
    ${w.exercises.map(e => `<div style="margin-top:8px"><b class="sm">${esc(e.name)}</b><div class="sm mut">${e.sets.map(s => e.unit === 'сек' ? s.r + ' сек' : s.w + '×' + s.r).join(' · ')}</div></div>`).join('')}
    <button class="x sm" data-act="delWorkout" data-id="${w.id}" style="margin-top:6px">Удалить запись</button></details>`).join('');
  return `${topHead('Динамика', 'Прогресс')}
    <div class="card"><div class="g4"><div class="stat"><b>${cw}</b><span class="sm mut">кг сейчас</span></div><div class="stat"><b>${S.profile.goal}</b><span class="sm mut">цель</span></div><div class="stat"><b>${r1(S.profile.goal - cw)}</b><span class="sm mut">осталось</span></div><div class="stat"><b>${S.workouts.length}</b><span class="sm mut">тренировок</span></div></div>
      <h2 style="margin-top:20px">Вес</h2>${weightChart()}
      <div class="row" style="margin-top:10px"><input id="wnew" type="number" inputmode="decimal" step="0.1" placeholder="Вес сегодня, кг"><button class="btn-p" data-act="addWeight">Записать</button></div></div>
    <div class="card"><h3>Калории за 7 дней</h3><div class="sm mut" style="margin:4px 0 14px;font-weight:600">Среднее <b class="num" style="color:var(--fg)">${avg}</b> ккал · цель ${T.kcal}</div><div class="bars">${bars}</div></div>
    <div class="card"><h3>История тренировок</h3>${wk || '<div class="mut" style="margin-top:6px">Пока нет завершённых тренировок</div>'}</div>`;
}

/* ---------- вкладка «Профиль» ---------- */
function viewMe() {
  const p = S.profile, T = targets();
  const f = (id, l, v, t = 'number', st = '') => `<div><label>${l}</label><input id="p_${id}" type="${t}" inputmode="decimal" step="${st || 'any'}" value="${v}"></div>`;
  return `${topHead('Настройки', 'Профиль')}
    <div class="card"><div class="g2">${f('weight', 'Стартовый вес, кг', p.weight)}${f('goal', 'Цель, кг', p.goal)}${f('months', 'Срок, месяцев', p.months)}${f('height', 'Рост, см', p.height)}${f('age', 'Возраст', p.age)}
      <div><label>Пол</label><select id="p_sex"><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Мужской</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Женский</option></select></div></div>
      <label>Активность</label><select id="p_activity">${[[1.375, 'Низкая (1–3 тренировки)'], [1.55, '4 тренировки в неделю'], [1.725, 'Высокая (5–6 тренировок)']].map(([v, n]) => `<option value="${v}" ${p.activity == v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <button class="btn-p btn-w" data-act="saveProfile" style="margin-top:14px">Сохранить</button></div>
    <div class="card"><h3>Рассчитанный план питания</h3><div class="sm mut">Обмен покоя ${T.bmr} · с активностью ${T.tdee} ккал</div>
      <div class="g2" style="margin-top:10px"><div class="stat"><b>${T.kcal}</b><span class="sm mut">ккал/день</span></div><div class="stat"><b>+${T.surplus}</b><span class="sm mut">профицит</span></div><div class="stat"><b>${T.p} г</b><span class="sm mut">белки (2 г/кг)</span></div><div class="stat"><b>${T.f} г</b><span class="sm mut">жиры (1 г/кг)</span></div><div class="stat"><b>${T.c} г</b><span class="sm mut">углеводы</span></div><div class="stat"><b>${T.water} мл</b><span class="sm mut">вода</span></div></div>
      <div class="sm mut" style="margin-top:10px">Темп набора ≈ ${T.perMonth} кг/мес — это «чистый» набор с минимумом жира. Если вес за 3–4 недели не растёт — добавь 150–200 ккал; если растёт быстрее 1 кг/мес — убери.</div></div>
    <div class="card"><h3>Данные</h3><div class="sm mut">Сейчас всё хранится в этом браузере. Сделай копию, чтобы не потерять.</div>
      <div class="row wrap" style="margin-top:10px"><button data-act="export">Скачать копию</button><button data-act="import">Загрузить копию</button><button class="btn-d" data-act="reset">Стереть всё</button></div>
      <input type="file" id="file" accept="application/json" hidden></div>`;
}

/* ---------- главный рендер ---------- */
function render() {
  const v = $('#view');
  v.innerHTML = ({train: viewTrain, food: viewFood, prog: viewProg, me: viewMe}[ui.tab])();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
}

/* ---------- действия ---------- */
const ACT = {
  tab: (t) => { ui.tab = t.dataset.tab; render(); window.scrollTo(0, 0); },
  day: (t) => { ui.day = t.dataset.id; render(); },
  start: () => startSession(),
  open: (t) => { ui.open = ui.open === +t.dataset.i ? -1 : +t.dataset.i; render(); },
  pick: (t) => pickSheet(+t.dataset.i, false),
  swap: (t) => pickSheet(+t.dataset.i, true),
  choose: (t) => {
    const i = +t.dataset.i, id = t.dataset.id, dayId = S.session ? S.session.dayId : ui.day;
    S.choices[dayId + '.' + i] = id;
    if (S.session) { S.session.ex[i] = {exId: id, sets: newSets(dayId, i, id)}; }
    save(); closeSheet(); render();
  },
  done: (t) => {
    const ses = S.session, i = +t.dataset.i, k = +t.dataset.k, e = ses.ex[i], s = e.sets[k], slot = DAYS[ses.dayId].slots[i];
    s.done = !s.done; save();
    if (!s.done) { render(); return; }
    const allDone = ses.ex.every(x => x.sets.every(y => y.done));
    const exDone = e.sets.every(x => x.done);
    if (exDone) { const nx = ses.ex.findIndex(x => x.sets.some(y => !y.done)); if (nx >= 0) ui.open = nx; }
    render();
    if (allDone) { stopRest(); toast('Все подходы выполнены! Нажми «Завершить»'); return; }
    const nextEx = exDone ? ses.ex.findIndex(x => x.sets.some(y => !y.done)) : i;
    const nm = EX[ses.ex[nextEx].exId].n;
    startRest(restFor(slot, e.exId), exDone ? 'дальше: ' + nm : 'подход ' + (e.sets.findIndex(x => !x.done) + 1) + ' · ' + EX[e.exId].n);
  },
  restStop: () => stopRest(),
  restAdd: (t) => { if (ui.rest && !ui.rest.done) { ui.rest.end += +t.dataset.v * 1000; ui.rest.total = Math.max(5, ui.rest.total + +t.dataset.v); } },
  finish: () => {
    const st = sessionStats(S.session);
    openSheet(`<h3>Завершить тренировку?</h3><p class="mut">Выполнено подходов: ${st.sets} из ${st.total}<br>Объём: ${Math.round(st.vol)} кг</p><button class="btn-p btn-w" data-act="finishOk">Сохранить в историю</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Продолжить</button>`);
  },
  finishOk: () => finishSession(),
  cancel: () => openSheet(`<h3>Отменить тренировку?</h3><p class="mut">Выполненные подходы не попадут в историю.</p><button class="btn-d btn-w" data-act="cancelOk">Да, отменить</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Нет</button>`),
  cancelOk: () => { S.session = null; save(); closeSheet(); stopRest(); render(); },
  closeSheet: () => closeSheet(),
  /* питание */
  fdate: (t) => { const d = addDays(ui.foodDate, +t.dataset.v); if (d <= today0) { ui.foodDate = d; render(); } },
  water: (t) => { const d = ui.foodDate; S.water[d] = Math.max(0, (S.water[d] || 0) + +t.dataset.v); save(); render(); },
  addFood: (t) => { ui.add = {meal: t.dataset.meal, tab: 'db', sel: null, grams: 100}; openSheet(addSheet()); fillFoodList(); },
  atab: (t) => { ui.add.tab = t.dataset.v; ui.add.sel = null; openSheet(addSheet()); fillFoodList(); },
  selFood: (t) => { ui.add.sel = FOODS[+t.dataset.i]; ui.add.grams = 100; openSheet(addSheet()); updCalc(); },
  unsel: () => { ui.add.sel = null; openSheet(addSheet()); fillFoodList(); },
  g: (t) => { $('#grams').value = t.dataset.v; updCalc(); },
  saveFood: () => {
    const a = ui.add, f = a.sel, g = num($('#grams').value), m = g / 100;
    if (g <= 0) return toast('Укажи количество');
    logFood({name: f.n, meal: a.meal, k: f.k * m, p: f.p * m, f: f.f * m, c: f.c * m, amt: g, u: /кофе|сок|молок|кефир|какао|cola|коктейль/i.test(f.n) ? 'мл' : 'г'});
  },
  recFood: (t) => { const r = S.recents[+t.dataset.i]; logFood(Object.assign({}, r, {meal: ui.add.meal})); },
  saveManual: () => {
    const n = $('#m_n').value.trim(), k = num($('#m_k').value);
    if (!n || k <= 0) return toast('Нужны название и калории');
    logFood({name: n, meal: ui.add.meal, k, p: num($('#m_p').value), f: num($('#m_f').value), c: num($('#m_c').value)});
  },
  delFood: (t) => { const d = ui.foodDate; S.food[d] = (S.food[d] || []).filter(e => e.id !== t.dataset.id); save(); render(); },
  /* прогресс */
  addWeight: () => {
    const w = num($('#wnew').value); if (w < 30 || w > 300) return toast('Введи вес в кг');
    S.weights = S.weights.filter(x => x.d !== today0).concat([{d: today0, w}]); save(); render(); toast('Вес записан');
  },
  delWorkout: (t) => openSheet(`<h3>Удалить тренировку?</h3><p class="mut">Запись исчезнет из истории и прогрессии весов.</p><button class="btn-d btn-w" data-act="delWorkoutOk" data-id="${esc(t.dataset.id)}">Да, удалить</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Нет</button>`),
  delWorkoutOk: (t) => { S.workouts = S.workouts.filter(w => w.id !== t.dataset.id); save(); closeSheet(); render(); },
  /* профиль */
  saveProfile: () => {
    const p = S.profile, g = (id) => $('#p_' + id).value;
    const nw = num(g('weight')), ng = num(g('goal')), nm = num(g('months'));
    if (nw < 30 || ng < 30 || nm <= 0) return toast('Проверь значения');
    if (nw !== p.weight) S.weights = S.weights.filter(x => x.d !== today0).concat([{d: today0, w: nw}]);
    Object.assign(p, {weight: nw, goal: ng, months: nm, height: num(g('height')), age: num(g('age')), sex: g('sex'), activity: num(g('activity'))});
    save(); render(); toast('Сохранено');
  },
  export: () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], {type: 'application/json'}));
    a.download = 'masa-backup-' + today0 + '.json'; a.click();
  },
  import: () => $('#file').click(),
  reset: () => openSheet(`<h3>Стереть все данные?</h3><p class="mut">Тренировки, питание и вес будут удалены без возможности восстановления. Сначала можно скачать копию.</p><button class="btn-d btn-w" data-act="resetOk">Да, стереть всё</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Отмена</button>`),
  resetOk: () => { localStorage.removeItem(Store.KEY); location.reload(); }
};
function pickSheet(i, inSession) {
  const dayId = S.session ? S.session.dayId : ui.day, slot = DAYS[dayId].slots[i];
  if (inSession && S.session.ex[i].sets.some(s => s.done)) return toast('Сначала снимите отметки выполненных подходов');
  const cur = inSession ? S.session.ex[i].exId : exOf(dayId, i);
  openSheet(`<h3>${esc(slot.g)}</h3><div class="sm mut">Выбери, что делаешь сегодня</div>` + slot.opts.map(id => `<button class="opt ${id === cur ? 'on' : ''}" data-act="choose" data-i="${i}" data-id="${id}"><span class="grow"><b>${esc(EX[id].n)}</b><div class="sm mut">${EX[id].m.join(', ')}</div></span>${id === cur ? ic('check', 18) : ''}</button>`).join(''));
}

document.addEventListener('click', (e) => {
  if (e.target.id === 'sheet') return closeSheet();
  const t = e.target.closest('[data-act]'); if (!t || t.disabled) return;
  ACT[t.dataset.act] && ACT[t.dataset.act](t, e);
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') fillFoodList();
  if (t.id === 'grams') updCalc();
});
document.addEventListener('change', (e) => {
  const t = e.target, k = t.dataset.in;
  if (S.session && (k === 'w' || k === 'r')) { const s = S.session.ex[+t.dataset.i].sets[+t.dataset.k]; s[k] = t.value === '' ? '' : num(t.value); save(); }
  if (S.session && k === 'warm') { S.session.warm[+t.dataset.i] = t.checked; save(); const sp = t.closest('details').querySelector('summary .mut'); if (sp) sp.textContent = S.session.warm.filter(Boolean).length + '/3'; }
  if (t.id === 'file' && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { try { const o = JSON.parse(fr.result); if (!o.profile || !o.workouts) throw 0; localStorage.setItem(Store.KEY, JSON.stringify(o)); location.reload(); } catch (x) { toast('Файл не подходит'); } };
    fr.readAsText(t.files[0]);
  }
});

// приложение могло пролежать в фоне всю ночь — при возврате обновляем «сегодня»
document.addEventListener('visibilitychange', () => { if (!document.hidden && ymd() !== today0) location.reload(); });

render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
