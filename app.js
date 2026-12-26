/* Фитнес-трекер «FitBuddy». Вся логика на клиенте, данные — в localStorage (слой Store можно заменить на API). */
'use strict';

/* ---------- утилиты ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// дата в виде ДД.ММ.ГГГГ (в поле профиля) и обратно в ГГГГ-ММ-ДД (в хранилище)
const toDMY = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(8) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const fmtDate = (s, o = {weekday:'short', day:'numeric', month:'long'}) => parseD(s).toLocaleDateString('ru-RU', o);
const r1 = (x) => Math.round(x * 10) / 10;
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const IC = {check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>', timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  drop:'<path d="M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3z"/>', plus:'<path d="M12 5v14M5 12h14"/>', chev:'<path d="M6 9l6 6 6-6"/>', left:'<path d="M15 6l-6 6 6 6"/>', right:'<path d="M9 6l6 6-6 6"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', play:'<path d="M7 4.5v15l12-7.5z"/>', swap:'<path d="M7 7h11l-3-3M17 17H6l3 3"/>', up:'<path d="M6 15l6-6 6 6"/>', down:'<path d="M6 9l6 6 6-6"/>'};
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
const DEFAULT_PROFILE = {name: '', sex: '', age: null, weight: null, goal: null, months: null, start: today0};   // всё пустое: пользователь вписывает сам
const S = Object.assign({
  v: 1, profile: DEFAULT_PROFILE,
  choices: {}, plans: {}, session: null, workouts: [], meals: {}, water: {}, weights: [], lastBackup: null
}, Store.load() || {});
// программа дня: если пользователь менял состав (добавлял, убирал, переставлял) — его список из S.plans, иначе стандартный из DAYS
const slotsOf = (dayId) => (Array.isArray(S.plans[dayId]) && S.plans[dayId]) || DAYS[dayId].slots;
const dayOf = (dayId) => Object.assign({}, DAYS[dayId], {slots: slotsOf(dayId)});
// проверка собственных программ из сохранённых данных/облака: оставляем только правильные; всё лишнее — откат к стандартной программе дня
// свои программы: хранятся в S.customs ({id, title}), упражнения — в S.plans[id]; в DAYS и PROGRAMS добавляются при запуске
function regCustom(c) { DAYS[c.id] = {title: c.title, sub: 'Моя программа', slots: [], custom: true}; if (!PROGRAMS.includes(c.id)) PROGRAMS.push(c.id); }
function sanitizePlans(isObj) {
  Object.keys(S.plans).forEach((d) => {
    const pl = S.plans[d];
    const ok = DAYS[d] && Array.isArray(pl) && pl.length > 0 && pl.length <= 30 && pl.every((s, i) => isObj(s) && typeof s.g === 'string' && Number.isInteger(s.sets) && s.sets > 0 && s.sets < 11
      && Array.isArray(s.reps) && s.reps.length === 2 && s.reps.every((n) => typeof n === 'number' && isFinite(n) && n > 0 && n < 1000) && Array.isArray(s.opts) && s.opts.length > 0 && s.opts.every((id) => EX[id])
      && (s.ss === undefined || (s.ss === 'a' && isObj(pl[i + 1]) && pl[i + 1].ss === 'b') || (s.ss === 'b' && isObj(pl[i - 1]) && pl[i - 1].ss === 'a')) && (s.ss !== 'a' || (pl[i + 1] && pl[i + 1].ss === 'b')));
    if (!ok) return void delete S.plans[d];
    pl.forEach((s) => { s.id = String(s.id == null ? uid() : s.id).slice(0, 20); s.g = s.g.slice(0, 80); if (!POOLS[s.pool]) s.pool = ''; s.ch = EX[s.ch] ? s.ch : s.opts[0]; });
  });
}
S.profile = Object.assign({}, DEFAULT_PROFILE, S.profile);   // дозаполняем поля, которых нет в старых/импортированных данных
delete S.food; delete S.recents;   // старый учёт калорий и продуктов убран: теперь только счётчики приёмов пищи
// Проверка данных при загрузке: из облака, из файла-копии или от старых версий может прийти что-то неожиданное — не даём приложению упасть
(function sanitize() {
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const dateOk = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const n0 = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  S.theme = S.theme === 'light' ? 'light' : 'dark';   // оформление: тёмное (по умолчанию) или светлое
  delete S.group;   // раньше был выбор «3 / 4 раза в неделю»: теперь программы выбираются из одного списка
  // профиль: только известные поля нужных типов
  const pr = isObj(S.profile) ? S.profile : {}, pn = (v) => { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : null; };
  S.profile = {name: typeof pr.name === 'string' ? pr.name.slice(0, 40) : '', sex: pr.sex === 'm' || pr.sex === 'f' ? pr.sex : '', age: pn(pr.age), weight: pn(pr.weight), goal: pn(pr.goal), months: pn(pr.months), start: dateOk(pr.start) ? pr.start : today0};
  // история: у каждого подхода — числа, у каждой тренировки — id, даты и время (иначе падают расчёты и в разметку попадает чужой текст)
  S.workouts = (Array.isArray(S.workouts) ? S.workouts : []).filter(w => isObj(w) && dateOk(w.date) && Array.isArray(w.exercises))
    .map(w => ({id: String(w.id == null ? uid() : w.id), dayId: w.dayId, title: String(w.title || ''), date: w.date, start: n0(w.start), end: n0(w.end), vol: n0(w.vol), sets: n0(w.sets),
      exercises: w.exercises.filter(e => isObj(e) && Array.isArray(e.sets)).map(e => ({exId: e.exId, name: String(e.name || ''), unit: String(e.unit || 'повт'),
        sets: e.sets.filter(isObj).map(x => ({w: n0(x.w), r: n0(x.r), max: n0(x.max)}))}))}))
    .sort((a, b) => b.start - a.start);   // новые сверху: от этого зависит «прошлый раз»
  S.weights = (Array.isArray(S.weights) ? S.weights : []).filter(x => isObj(x) && dateOk(x.d) && isFinite(parseFloat(x.w))).map(x => ({d: x.d, w: parseFloat(x.w)}));
  ['meals', 'water', 'choices', 'plans'].forEach(k => { if (!isObj(S[k])) S[k] = {}; });
  S.customs = (Array.isArray(S.customs) ? S.customs : []).filter(c => isObj(c) && /^c_[a-z0-9]{3,20}$/.test(c.id) && !DAYS[c.id] && typeof c.title === 'string' && c.title.trim()).slice(0, 20).map(c => ({id: c.id, title: c.title.trim().slice(0, 30)}));
  S.customs.forEach(regCustom);
  sanitizePlans(isObj);
  Object.keys(S.water).forEach(d => { const n = parseFloat(S.water[d]); if (!dateOk(d) || !isFinite(n) || n < 0) delete S.water[d]; else S.water[d] = n; });
  Object.keys(S.meals).forEach(d => {
    if (!dateOk(d) || !isObj(S.meals[d])) return void delete S.meals[d];
    const m = {}; MEALS.forEach(([id]) => { const n = parseFloat(S.meals[d][id]); if (isFinite(n) && n > 0) m[id] = Math.floor(n); }); S.meals[d] = m;
  });
  const ses = S.session, day = ses && DAYS[ses.dayId] && {slots: slotsOf(ses.dayId)};
  if (ses && !(isObj(ses) && day && Array.isArray(ses.ex) && ses.ex.length === day.slots.length && ses.ex.every(e => isObj(e) && EX[e.exId] && Array.isArray(e.sets) && e.sets.length && e.sets.every(isObj)))) S.session = null;
  if (S.session && !Array.isArray(S.session.warm)) S.session.warm = [false, false];
  if (S.session) S.session.start = n0(S.session.start) || Date.now();
})();

// оформление: тема хранится в S.theme; ставим атрибут на <html> и цвет строки состояния браузера
const applyTheme = () => { const l = S.theme === 'light'; document.documentElement.toggleAttribute('data-theme', false); if (l) document.documentElement.setAttribute('data-theme', 'light'); const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', l ? '#f2f2f5' : '#0b0b0c'); };
applyTheme();
const save = () => { S.savedAt = Date.now(); Store.save(S); Cloud.schedule(() => S, () => { if (ui.tab === 'me') render(); }); };
// облако: забрать более свежую версию (например, с другого устройства) или отправить свою
let pendingRemote = null;
const isBlank = () => !S.workouts.length && !S.weights.length && !Object.keys(S.meals).length && !Object.keys(S.water).length && !S.session && !S.profile.name && !S.profile.weight && !S.profile.goal && !S.profile.months && !S.profile.age;
const takeRemote = (remote) => { try { localStorage.setItem(Store.KEY, JSON.stringify(remote)); } catch (e) {} location.reload(); };
const cloudSync = async (manual) => {
  const r = await Cloud.sync(S, (remote) => { try { localStorage.setItem(Store.KEY, JSON.stringify(remote)); } catch (e) {} });
  if (gated()) render();   // вход истёк — снова страница авторизации
  else if (r === 'pulled' && !ui.rest) location.reload();
  else if (manual || ui.tab === 'me') render();
  return r;
};

/* ---------- расчёты ---------- */
function currentWeight() { const w = S.weights.slice().sort((a, b) => a.d.localeCompare(b.d)); return w.length ? w[w.length - 1].w : S.profile.weight; }
const hasPlan = () => !!(S.profile.weight && S.profile.goal && S.profile.months);
function targets() {
  const p = S.profile, w = currentWeight();
  const end = addDays(p.start, Math.round((p.months || 0) * 30.4));
  const daysLeft = Math.max(30, (parseD(end) - parseD(ymd())) / 864e5);
  // без веса норма воды — 2 литра; без цели и срока темп набора неизвестен (null)
  return {water: w ? Math.round(w * 35 / 50) * 50 : 2000, end, perMonth: w && hasPlan() ? r1((p.goal - w) / (daysLeft / 30.4)) : null};
}
const backupHint = () => !S.lastBackup ? 'Копию ещё не делал — скачай её во вкладке ниже.' : (Date.now() - S.lastBackup > 14 * 864e5 ? 'Копия сделана больше двух недель назад — пора обновить.' : 'Последняя копия: ' + new Date(S.lastBackup).toLocaleDateString('ru-RU') + '.');
const dayMeals = (d) => S.meals[d] || {};
const mealsTotal = (d) => MEALS.reduce((a, m) => a + (dayMeals(d)[m[0]] || 0), 0);


/* ---------- состояние UI ---------- */
// набор программ по умолчанию зависит от пола в профиле: «Женский» — свои 7 программ, иначе стандартные; свои программы (S.customs) всегда в конце
const PROGRAMS_M = PROGRAMS.filter(id => !DAYS[id].custom);
function applyProgramSet(sex) { PROGRAMS.splice(0, PROGRAMS.length, ...(sex === 'f' ? PROGRAMS_F : PROGRAMS_M), ...S.customs.map(c => c.id)); }
applyProgramSet(S.profile.sex);
const ui = {tab: 'train', inSession: false, day: PROGRAMS[0], wk: null, mk: null, wtk: null, st: {mode: 'm', y: new Date().getFullYear(), m: new Date().getMonth()}, open: 0, body: {a: 0, g: null, mode: 'anat', days: 30}, foodDate: today0, rest: null, add: null};
/* ---------- toast / sheet ---------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; ui.add = null; ui.multi = null; }

/* ---------- тренировки: логика ---------- */
const exOf = (dayId, i) => { const s = slotsOf(dayId)[i], o = slotOpts(s), c = Array.isArray(S.plans[dayId]) ? s.ch : S.choices[dayId + '.' + i]; return o.includes(c) ? c : o[0]; };
function lastPerf(exId) {
  for (const w of S.workouts) { const e = w.exercises.find(x => x.exId === exId); if (e && e.sets.length) return e; }
  return null;
}
const noKg = (ex) => !!(ex.unit || ex.bw);   // планка (секунды) и упражнения с весом тела — без поля «кг»
function suggest(exId, slot) {
  const ex = EX[exId], last = lastPerf(exId);
  if (!last) return {w: 0, up: false, last: null};
  if (noKg(ex)) return {w: 0, up: false, last};
  const maxW = Math.max(...last.sets.map(s => s.w));
  const hitTop = last.sets.length >= slot.sets && last.sets.every(s => s.r >= (s.max || slot.reps[1]));
  const inc = ex.inc || (ex.t === 'c' ? 2.5 : 1);
  return {w: hitTop ? maxW + inc : maxW, up: hitTop, last};
}
function newSets(dayId, i, exId) {
  const slot = slotsOf(dayId)[i], sg = suggest(exId, slot), ex = EX[exId];
  const work = Array.from({length: slot.sets}, () => ({w: sg.w || '', r: slot.reps[1], done: false}));
  if (i !== 0) return work;
  // нулевой (разминочный) подход первого упражнения: лёгкий вес — примерно половина рабочего (или пусто, если веса ещё нет)
  // разминочный вес: у жима штанги лёжа по умолчанию 20 кг (пустой гриф), его можно поправить; у остальных — половина рабочего
  const ww = noKg(ex) ? '' : ex.warm ? ex.warm : !sg.w ? '' : Math.max(0, Math.round(sg.w * 0.5 / 2.5) * 2.5);
  return [{warm: true, w: ww, r: noKg(ex) ? slot.reps[1] : 10, done: false}].concat(work);
}
function startSession() {
  if (!slotsOf(ui.day).length) return toast('Сначала добавь в программу упражнения');
  const day = dayOf(ui.day);
  S.session = {id: uid(), dayId: ui.day, start: Date.now(), warm: [false, false],
    ex: day.slots.map((s, i) => { const exId = exOf(ui.day, i); return {exId, sets: newSets(ui.day, i, exId)}; })};
  ui.open = 0; ui.inSession = true; save(); render();
}
function sessionStats(ses) {
  let sets = 0, vol = 0, total = 0;
  ses.ex.forEach(e => e.sets.filter(s => !s.warm).forEach(s => { total++; if (s.done) { sets++; vol += (s.w || 0) * s.r; } }));
  return {sets, vol, total};
}
function finishSession() {
  const ses = S.session; if (!ses) return;
  const day = dayOf(ses.dayId);
  const exs = ses.ex.map((e, i) => ({exId: e.exId, name: EX[e.exId].n, unit: EX[e.exId].unit || 'повт',
    sets: e.sets.filter(s => s.done && !s.warm).map(s => ({w: num(s.w), r: num(s.r), max: day.slots[i].reps[1]}))})).filter(e => e.sets.length);
  const st = sessionStats(ses);
  if (!exs.length) { S.session = null; ui.inSession = false; save(); closeSheet(); stopRest(); render(); toast('Тренировка отменена'); return; }
  S.workouts.unshift({id: ses.id, dayId: ses.dayId, title: day.title, date: ymd(new Date(ses.start)), start: ses.start, end: Date.now(), vol: Math.round(st.vol), sets: st.sets, exercises: exs});
  S.session = null; ui.inSession = false; save(); closeSheet(); stopRest(); ui.tab = 'train'; render(); window.scrollTo(0, 0); toast('Тренировка сохранена');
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
const WEEKS_BACK = 26, WEEKS_AHEAD = 0, MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
function weekStrip() {
  const names = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], mon0 = addDays(today0, 1 - (new Date().getDay() || 7));
  const rng = (a, b) => { const x = parseD(a), y = parseD(b); return x.getDate() + (x.getMonth() !== y.getMonth() ? ' ' + MONTHS[x.getMonth()] : '') + ' – ' + y.getDate() + ' ' + MONTHS[y.getMonth()]; };
  const doneDates = new Set(S.workouts.map(w => w.date));
  let pages = '';
  for (let k = -WEEKS_BACK; k <= WEEKS_AHEAD; k++) {
    const mon = addDays(mon0, 7 * k), cells = names.map((n, i) => {
      const d = addDays(mon, i), done = doneDates.has(d);
      return `<div class="wd ${d === today0 ? 'today' : ''} ${done ? 'done' : ''}"><span>${n}</span><i class="dn">${done ? ic('check', 15) : parseD(d).getDate()}</i></div>`;
    }).join('');
    pages += `<div class="wpage"><div class="wlabel">${k === 0 ? 'Эта неделя' : k === -1 ? 'Прошлая неделя' : rng(mon, addDays(mon, 6))}</div><div class="week">${cells}</div></div>`;
  }
  return `<div class="weeks" id="weeks">${pages}</div>`;
}
// прокрутка недель: по умолчанию показываем текущую, выбранную неделю запоминаем между перерисовками
function restoreWeek() {
  const w = $('#weeks'); if (w) w.scrollLeft = w.clientWidth * (ui.wk === null ? WEEKS_BACK : ui.wk);
  const m = $('#mweeks'); if (m) m.scrollLeft = m.clientWidth * (ui.mk === null ? MEAL_PAGES - 1 : ui.mk);
  const q = $('#wtweeks'); if (q) q.scrollLeft = q.clientWidth * (ui.wtk === null ? MEAL_PAGES - 1 : ui.wtk);
}
document.addEventListener('scroll', (e) => {
  const w = e.target;
  if (w && w.clientWidth && w.id === 'weeks') ui.wk = Math.round(w.scrollLeft / w.clientWidth);
  if (w && w.clientWidth && w.id === 'mweeks') ui.mk = Math.round(w.scrollLeft / w.clientWidth);
  if (w && w.clientWidth && w.id === 'wtweeks') ui.wtk = Math.round(w.scrollLeft / w.clientWidth);
}, true);
// незавершённая тренировка не открывается сама при запуске — показываем плашку «Продолжить»
function resumeCard() {
  const ses = S.session, t = new Date(ses.start).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'}), st = sessionStats(ses);
  return `<div class="goal" style="margin-top:16px;border:1.5px solid var(--acc)"><div class="gh" style="margin-bottom:12px"><div class="gicon"><svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg></div>
    <div class="grow"><h3>Идёт тренировка</h3><div class="sm mut">${esc(DAYS[ses.dayId].title)} · с ${t} · ${st.sets} из ${st.total} подходов</div></div></div>
    <div class="row"><button class="btn-p grow" data-act="resume">Продолжить</button><button class="btn-d" data-act="cancel">Отменить</button></div></div>`;
}
// «единицы» программы: одиночное упражнение или суперсет (пара А + Б) — двигаются и убираются вместе
const planUnits = (slots) => { const u = []; for (let i = 0; i < slots.length; i++) { u.push({s: i, n: slots[i].ss === 'a' ? 2 : 1}); if (slots[i].ss === 'a') i++; } return u; };
function viewTrain() {
  if (S.session && ui.inSession) return viewSession();
  const day = dayOf(ui.day);
  const daySel = `<div class="dsel"><button id="daysel" class="dbtn" data-act="daymenu" data-v="${ui.day}" aria-haspopup="dialog" aria-label="Программа: ${esc(DAYS[ui.day].title)}"><b>${esc(DAYS[ui.day].title)}</b>${ic('chev', 20)}</button></div>`;
  let num = 0;   // суперсет (пара А + Б) — одно упражнение в плане
  const meta = (s, ex) => `<div class="xm2"><span>${ic('list', 13)}${s.sets} × ${s.reps[0]}–${s.reps[1]} ${ex.unit || 'повт'}</span><span>${ic('timer', 13)}${REST_SET / 60} мин</span></div>`;
  const card = (s, i) => {
    if (s.ss === 'b') return '';
    num++;
    const exId = exOf(ui.day, i), ex = EX[exId], multi = slotOpts(s).length > 1;
    if (s.ss === 'a') {
      const s2 = day.slots[i + 1], ex2 = EX[exOf(ui.day, i + 1)];
      return `<div class="xcard">${bodyThumb(ex.m.concat(ex2.m), ex.m2.concat(ex2.m2), (ex.m3 || []).concat(ex2.m3 || []))}<div class="grow"><div class="gnum">${num}. Суперсет · ${esc(s.g.replace('Суперсет · ', ''))} + ${esc(s2.g.replace('Суперсет · ', ''))}</div><div class="xt">${esc(ex.n)} + ${esc(ex2.n)}</div>${(s.reps.join() === s2.reps.join() && (ex.unit || '') === (ex2.unit || '')) ? meta(s, ex) : `<div class="xm2"><span>${ic('list', 13)}${s.sets} × ${s.reps[0]}–${s.reps[1]} ${ex.unit || 'повт'} + ${s2.reps[0]}–${s2.reps[1]} ${ex2.unit || 'повт'}</span><span>${ic('timer', 13)}${REST_SET / 60} мин</span></div>`}</div>
        <div class="sws">${slotOpts(s).length > 1 ? `<button class="swp" data-act="pick" data-i="${i}" aria-label="Заменить А">А ${ic('swap', 14)}</button>` : ''}${slotOpts(s2).length > 1 ? `<button class="swp" data-act="pick" data-i="${i + 1}" aria-label="Заменить Б">Б ${ic('swap', 14)}</button>` : ''}</div></div>`;
    }
    return `<div class="xcard">${bodyThumb(ex.m, ex.m2, ex.m3)}<div class="grow"><div class="gnum">${num}. ${esc(s.g)}</div><div class="xt">${esc(ex.n)}</div>${meta(s, ex)}${multi ? '' : `<div class="sm mut" style="margin-top:4px">${esc(ex.m.join(', '))}</div>`}</div>
      ${multi ? `<button class="swb" data-act="pick" data-i="${i}" aria-label="Заменить">${ic('swap', 16)}</button>` : ''}</div>`;
  };
  const units = planUnits(day.slots);
  const ctl = (i) => { const u = units.findIndex(x => x.s === i); return `<div class="ectl"><button class="eb" data-act="mv" data-i="${i}" data-d="-1" aria-label="Выше" ${u === 0 ? 'disabled' : ''}>${ic('up', 18)}</button><button class="eb" data-act="mv" data-i="${i}" data-d="1" aria-label="Ниже" ${u === units.length - 1 ? 'disabled' : ''}>${ic('down', 18)}</button><button class="eb del" data-act="del" data-i="${i}">${ic('x', 14)} Убрать</button></div>`; };
  const slots = day.slots.map((s, i) => { const h = card(s, i); return h && ui.edit ? h + ctl(i) : h; }).join('');
  const edited = Array.isArray(S.plans[ui.day]), mine = !!DAYS[ui.day].custom;
  return `<div class="top"><div class="eyebrow">${fmtDate(today0)}</div><h1>Тренировка</h1></div>${weekStrip()}
    ${S.session ? resumeCard() : ''}
    <h2 style="margin-top:22px">Программы тренировок</h2>
    ${daySel}
    <div class="goal"><div class="gh"><div class="gicon"><svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg></div>
      <div class="grow"><h3>${day.title}</h3><div class="sm mut">${mine ? day.slots.length + ' упр.' : day.sub + ' · ≈ 55 мин'}</div></div></div>
      ${S.session || !day.slots.length ? '' : `<button class="btn-p btn-w" data-act="start">Начать тренировку ${ic('play', 16)}</button>`}
      <div class="plan">${slots || '<div class="sm mut" style="padding:6px 2px 10px">В программе пока нет упражнений. Нажми «Добавить упражнение».</div>'}</div>
      <div class="planact"><button class="btn-p btn-s" data-act="add">${ic('plus', 15)} Добавить упражнение</button><button class="btn-g btn-s" data-act="edit">${ui.edit ? 'Готово' : 'Порядок и удаление'}</button></div>
      ${!mine && edited ? '<button class="linkb" data-act="resetplan">Вернуть стандартную программу</button>' : ''}${mine && ui.edit ? '<button class="linkb dangerb" data-act="delprog">Удалить программу</button>' : ''}</div>
    <details class="card rules"><summary>Общие правила${ic('chev', 18)}</summary>${RULES.map(r => `<p><b>${r[0]}.</b> ${r[1]}</p>`).join('')}</details>`;
}
function viewSession() {
  const ses = S.session, day = dayOf(ses.dayId), st = sessionStats(ses);
  const warm = ['5 мин лёгкого кардио', 'Суставная разминка'];
  const cards = ses.ex.map((e, i) => { const ss = day.slots[i].ss; return ss === 'b' ? '' : ss === 'a' ? ssCard(day, ses, i) : exCard(day, e, i); }).join('');
  const pct = st.total ? st.sets / st.total * 100 : 0;
  return `<div class="sesbar"><div class="row sp"><div><div class="eyebrow">Идёт тренировка</div><h1>${day.title}</h1></div></div>
      <div class="row sm" style="margin-top:10px;font-weight:700"><span class="mut">${ic('timer', 16)}</span><span id="elapsed" class="num" style="font-size:16px">${mmss((Date.now() - ses.start) / 1000)}</span><span class="mut">· ${st.sets} из ${st.total} подходов</span></div>
      <div class="pb"><i style="width:${pct}%"></i></div></div>
    <details class="card"${ses.warm.some(Boolean) ? '' : ' open'}><summary><span>Разминка <span class="mut sm">${ses.warm.slice(0, warm.length).filter(Boolean).length}/${warm.length}</span></span>${ic('chev', 18)}</summary>
      ${warm.map((w, i) => `<label class="chk"><input type="checkbox" data-in="warm" data-i="${i}" ${ses.warm[i] ? 'checked' : ''}> <span>${w}</span></label>`).join('')}</details>
    ${cards}
    <button class="btn-d btn-w" data-act="cancel" style="margin-top:32px">Отменить тренировку</button>
    <button class="btn-p btn-w" data-act="finish" style="margin-top:12px">Завершить тренировку</button>`;
}
// статус упражнения: кружок — пусто / заполняется по мере подходов / полностью сделано (галочка)
function statusRing(done, total) {
  if (total && done >= total) return `<svg class="sring" viewBox="0 0 30 30" aria-label="Упражнение выполнено"><circle cx="15" cy="15" r="15" style="fill:var(--acc)"/><path d="M9.5 15.5l4 4 7-8" fill="none" stroke="#0b0c04" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const c = 2 * Math.PI * 12;
  return `<svg class="sring" viewBox="0 0 30 30" aria-label="Выполнено ${done} из ${total}"><circle cx="15" cy="15" r="12" fill="none" style="stroke:var(--card3)" stroke-width="3"/>${done ? `<circle cx="15" cy="15" r="12" fill="none" style="stroke:var(--acc)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${c * done / total} 999" transform="rotate(-90 15 15)"/>` : ''}</svg>`;
}
function setRow(e, i, k, slot, n) {
  const s = e.sets[k], ex = EX[e.exId];
  return `<div class="sr ${s.done ? 'done' : ''} ${s.warm ? 'warm' : ''}"><span class="n">${n}</span>
    <span class="pl num">${s.warm ? 'разм.' : slot.reps[0] + '–' + slot.reps[1]}</span>
    ${noKg(ex) ? '<span class="mut" style="text-align:center">—</span>' : `<input type="number" inputmode="decimal" step="0.5" min="0" value="${esc(s.w)}" placeholder="кг" aria-label="Вес, кг, подход ${k}" data-in="w" data-i="${i}" data-k="${k}">`}
    <input type="number" inputmode="numeric" min="0" value="${esc(s.r)}" aria-label="${ex.unit === 'сек' ? 'Секунды' : 'Повторы'}, подход ${k}" data-in="r" data-i="${i}" data-k="${k}">
    <button class="ck" data-act="done" data-i="${i}" data-k="${k}" aria-label="Подход выполнен">${ic('check')}</button></div>`;
}
function lastText(sg, ex) {
  if (sg.last) return `Прошлый раз: ${sg.last.sets.map(s => noKg(ex) ? s.r : s.w + '×' + s.r).join(', ')}${ex.unit ? ' ' + ex.unit : ex.bw ? ' повт' : ''}`;
  if (ex.unit) return 'Стой в планке до отказа, пока тело держится ровной линией. С каждой тренировкой старайся продержаться чуть дольше';
  if (ex.bw) return 'Последние 1–2 повторения — на пределе, дальше уже отказ';
  return 'Рабочий вес: последние 1–2 повторения — на пределе, дальше уже отказ';
}
function exCard(day, e, i) {
  const slot = day.slots[i], ex = EX[e.exId], open = ui.open === i;
  const head = `<div class="ex-h" data-act="open" data-i="${i}">
    <div class="grow"><div class="sm mut" style="font-weight:600">${esc(slot.g)}</div><div style="font-weight:700">${esc(ex.n)}</div></div>
    ${statusRing(e.sets.filter(s => !s.warm).filter(s => s.done).length, e.sets.filter(s => !s.warm).length)}</div>`;
  if (!open) return `<div class="ex">${head}</div>`;
  const sg = suggest(e.exId, slot), unit = ex.unit || 'повт', off = e.sets.some(x => x.warm) ? 1 : 0;
  const rows = e.sets.map((s, k) => setRow(e, i, k, slot, s.warm ? '0' : k + 1 - off)).join('');
  return `<div class="ex">${head}<div class="ex-b">
    <div>${ex.m.map(m => `<span class="tag p">${esc(m)}</span>`).join('')}${ex.m2.map(m => `<span class="tag s">${esc(m)}</span>`).join('')}${(ex.m3 || []).map(m => `<span class="tag w">${esc(m)}</span>`).join('')}</div>
    ${bodyFig(ex.m, ex.m2, ex.m3)}
    <div class="sm mut" style="margin:6px 0 4px">${esc(ex.tip)}</div>
    <div class="hint">${off ? 'Подход 0 — разминочный: лёгкий вес, не попадает в историю и статистику.<br>' : ''}${esc(lastText(sg, ex))}${sg.up ? '<br><b>↑ Верх диапазона выполнен — добавь вес: ' + sg.w + ' кг</b>' : ''}</div>
    <div class="sh"><span>#</span><span>План</span><span>${noKg(ex) ? '' : 'Вес, кг'}</span><span>Факт, ${unit}</span><span></span></div>${rows}
    <div class="row wrap" style="margin-top:10px;justify-content:flex-end"><button class="btn-s btn-g" data-act="addset" data-i="${i}">${ic('plus', 14)} Добавить подход</button>${slotOpts(slot).length > 1 ? `<button class="btn-s" data-act="swap" data-i="${i}">${ic('swap', 14)} Заменить</button>` : ''}</div></div></div>`;
}
// суперсет: два упражнения идут по кругу — подход A, сразу подход B, затем отдых (1 мин); после последнего круга — 2 мин
function ssCard(day, ses, i) {
  const A = ses.ex[i], B = ses.ex[i + 1], sa = day.slots[i], sb = day.slots[i + 1], exA = EX[A.exId], exB = EX[B.exId];
  const open = ui.open === i || ui.open === i + 1, n = Math.min(A.sets.length, B.sets.length);
  const head = `<div class="ex-h" data-act="open" data-i="${i}"><div class="grow"><div class="sm mut" style="font-weight:600">Суперсет</div><div style="font-weight:700">${esc(exA.n)} + ${esc(exB.n)}</div></div>
    ${statusRing(Array.from({length: n}, (_, r) => r).filter(r => A.sets[r].done && B.sets[r].done).length, n)}</div>`;
  if (!open) return `<div class="ex ss">${head}</div>`;
  const info = (e, ex, slot) => { const sg = suggest(e.exId, slot); return `<div class="hint" style="margin:8px 0 0"><b style="color:var(--fg)">${esc(ex.n)}</b> · ${esc(ex.tip)}<br>${esc(lastText(sg, ex))}${sg.up ? '<br><b>↑ Верх диапазона выполнен — добавь вес: ' + sg.w + ' кг</b>' : ''}</div>`; };
  const rounds = Array.from({length: n}, (_, r) => `<div class="rnd"><div class="rh">Подход ${r + 1}</div>
    <div class="rl">${esc(exA.n)}</div>${setRow(A, i, r, sa, 'А')}
    <div class="rl">${esc(exB.n)}</div>${setRow(B, i + 1, r, sb, 'Б')}</div>`).join('');
  return `<div class="ex ss">${head}<div class="ex-b">
    <div>${[...new Set(exA.m.concat(exB.m))].map(m => `<span class="tag p">${esc(m)}</span>`).join('')}</div>
    ${bodyFig(exA.m.concat(exB.m), exA.m2.concat(exB.m2), (exA.m3 || []).concat(exB.m3 || []))}
    ${info(A, exA, sa)}${info(B, exB, sb)}
    <div class="sh" style="margin-top:12px"><span>#</span><span>План</span><span>${noKg(exA) && noKg(exB) ? '' : 'Вес, кг'}</span><span>Факт${(exA.unit || 'повт') === (exB.unit || 'повт') ? ', ' + (exA.unit || 'повт') : ''}</span><span></span></div>${rounds}
    <div class="row wrap" style="margin-top:8px"><button class="btn-s btn-g" data-act="addset" data-i="${i}">${ic('plus', 14)} Добавить подход</button>${slotOpts(sa).length > 1 ? `<button class="btn-s" data-act="swap" data-i="${i}">${ic('swap', 14)} Заменить А</button>` : ''}${slotOpts(sb).length > 1 ? `<button class="btn-s" data-act="swap" data-i="${i + 1}">${ic('swap', 14)} Заменить Б</button>` : ''}</div></div></div>`;
}

/* ---------- вкладка «Питание» ---------- */
function viewFood() {
  const d = ui.foodDate, T = targets(), water = S.water[d] || 0, dm = dayMeals(d);
  const meals = MEALS.map(([id, name]) => {
    const n = dm[id] || 0;
    return `<div class="meal"><div class="grow"><b>${name}</b></div><div class="row"><button class="btn-s" data-act="meal" data-id="${id}" data-v="-1" aria-label="Минус" ${n ? '' : 'disabled style="opacity:.3"'}>−</button><b class="num cnt">${n}</b><button class="btn-s btn-b" data-act="meal" data-id="${id}" data-v="1" aria-label="Плюс">${ic('plus', 14)}</button></div></div>`;
  }).join('');
  return `${topHead('Дневник', 'Питание')}
    <div class="daynav"><button data-act="fdate" data-v="-1" aria-label="Предыдущий день">${ic('left')}</button><b>${d === today0 ? 'Сегодня, ' : ''}${fmtDate(d)}</b><button data-act="fdate" data-v="1" aria-label="Следующий день" ${d >= today0 ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button></div>
    <div class="card"><h3>Приёмы пищи</h3>${meals}</div>
    <div class="card"><div class="row sp"><div><h3><span style="color:var(--acc2)">${ic('drop', 18)}</span> Вода</h3><div class="mut sm num" style="margin-top:4px;white-space:nowrap">${water} / ${T.water} мл</div></div><div class="row"><button class="btn-s" data-act="water" data-v="250">+250</button><button class="btn-s" data-act="water" data-v="500">+500</button><button class="btn-s" data-act="water" data-v="-250">−</button></div></div>
      <div class="pb" style="margin-top:10px"><i style="width:${Math.min(100, water / T.water * 100)}%;background:linear-gradient(90deg,var(--acc2),var(--acc))"></i></div></div>`;
}


/* ---------- вкладка «Прогресс» ---------- */
function weightChart() {
  const p = S.profile, W = 340, H = 170, pl = 34, pb = 20, pt = 8, plan = hasPlan();
  const pts = S.weights.slice().sort((a, b) => a.d.localeCompare(b.d));
  if (!pts.length && !plan) return '<div class="sm mut" style="margin-top:4px;font-weight:600">Впиши вес, цель и срок в профиле или запиши вес ниже — появится график.</div>';
  const endD = plan ? targets().end : addDays(p.start, 30);
  const t0 = parseD(p.start).getTime(), t1 = parseD(endD).getTime();
  const ws = pts.map(x => x.w).concat(plan ? [p.weight, p.goal] : []);
  const lo = Math.floor(Math.min(...ws) - 1), hi = Math.ceil(Math.max(...ws) + 1);
  const X = (t) => pl + (t - t0) / Math.max(1, t1 - t0) * (W - pl - 6), Y = (w) => pt + (hi - w) / (hi - lo) * (H - pt - pb);
  const xs = (d) => Math.min(W - 6, Math.max(pl, X(parseD(d).getTime())));
  const grid = []; for (let w = lo; w <= hi; w++) grid.push(`<line x1="${pl}" x2="${W}" y1="${Y(w)}" y2="${Y(w)}" style="stroke:var(--line)"/><text x="${pl - 6}" y="${Y(w) + 4}" style="fill:var(--mut)" font-size="10" text-anchor="end">${w}</text>`);
  const line = pts.map(x => `${xs(x.d)},${Y(x.w)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%">${grid.join('')}
    ${plan ? `<line x1="${X(t0)}" y1="${Y(p.weight)}" x2="${X(t1)}" y2="${Y(p.goal)}" style="stroke:var(--mut)" stroke-dasharray="5 5" stroke-width="2" stroke-linecap="round"/>` : ''}
    <polyline points="${line}" fill="none" style="stroke:var(--acc)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>${pts.map(x => `<circle cx="${xs(x.d)}" cy="${Y(x.w)}" r="4.5" style="fill:var(--bg);stroke:var(--acc)" stroke-width="2.5"/>`).join('')}
    <text x="${pl}" y="${H - 4}" style="fill:var(--mut)" font-size="10">${fmtDate(p.start, {day: 'numeric', month: 'short'})}</text><text x="${W - 6}" y="${H - 4}" style="fill:var(--mut)" font-size="10" text-anchor="end">${fmtDate(endD, {month: 'short', year: '2-digit'})}</text></svg>
    <div class="sm mut" style="margin-top:4px;font-weight:600">${plan ? `Сплошная — факт, пунктир — план (${p.weight} → ${p.goal} кг за ${p.months} мес.)` : 'Сплошная — факт. Укажи цель и срок в профиле — появится план.'}</div>`;
}

/* ---------- статистика активности: месяц / год ---------- */
const nfmt = (n) => Math.round(n).toLocaleString('ru-RU');
const hm = (min) => Math.floor(min / 60) + ' ч ' + String(Math.round(min % 60)).padStart(2, '0') + ' м';
function statsOf(list) {
  return {n: list.length, min: list.reduce((a, w) => a + Math.max(0, (w.end - w.start) / 60000), 0), sets: list.reduce((a, w) => a + (w.sets || 0), 0), vol: list.reduce((a, w) => a + (w.vol || 0), 0)};
}
function viewStats() {
  const st = ui.st, now = new Date(), isM = st.mode === 'm';
  const pre = isM ? st.y + '-' + String(st.m + 1).padStart(2, '0') : String(st.y);
  const list = S.workouts.filter(w => w.date.startsWith(pre)), T = statsOf(list);
  const atNow = isM ? (st.y === now.getFullYear() && st.m === now.getMonth()) : st.y === now.getFullYear();
  const title = isM ? new Date(st.y, st.m, 1).toLocaleDateString('ru-RU', {month: 'long'}) + ' ' + st.y : String(st.y);
  let body = '';
  if (isM) {
    const first = new Date(st.y, st.m, 1), lead = (first.getDay() || 7) - 1, dim = new Date(st.y, st.m + 1, 0).getDate();
    const on = new Set(list.map(w => +w.date.slice(8, 10)));
    const hd = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'].map(n => `<div class="dh">${n}</div>`).join('');
    const cells = Array.from({length: lead}, () => '<div></div>').join('') + Array.from({length: dim}, (_, i) => {
      const day = i + 1, isToday = st.y === now.getFullYear() && st.m === now.getMonth() && day === now.getDate();
      return `<div class="cd ${on.has(day) ? 'on' : ''} ${isToday ? 'today' : ''}">${day}</div>`;
    }).join('');
    body = `<div class="cal">${hd}${cells}</div>`;
  } else {
    const per = Array.from({length: 12}, (_, i) => S.workouts.filter(w => w.date.startsWith(st.y + '-' + String(i + 1).padStart(2, '0'))).length);
    const mx = Math.max(8, ...per);
    body = `<div class="bars" style="margin-top:6px">${per.map((k, i) => `<div class="bc"><div class="tr"><i style="height:${k / mx * 100}%;${k ? '' : 'opacity:0'}"></i></div><span>${i + 1}<br><b>${k || '·'}</b></span></div>`).join('')}</div>`;
  }
  const tile = (l, v) => `<div class="stat sq"><span class="sm mut">${l}</span><b>${v}</b></div>`;
  return `<div class="card"><div class="row sp"><h3>Активность</h3><div class="chips" style="padding:0"><button class="chip ${isM ? 'on' : ''}" data-act="stMode" data-v="m">Месяц</button><button class="chip ${isM ? '' : 'on'}" data-act="stMode" data-v="y">Год</button></div></div>
    <div class="daynav" style="margin:12px 0 10px"><button data-act="stNav" data-v="-1" aria-label="Назад">${ic('left')}</button><b>${title}</b><button data-act="stNav" data-v="1" aria-label="Вперёд" ${atNow ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button></div>
    ${body}
    <div class="g2" style="margin-top:14px">${tile('Тренировок', T.n)}${tile('Время', T.n ? hm(T.min) : '—')}${tile('Подходов', nfmt(T.sets))}${tile('Объём', nfmt(T.vol) + ' <small>кг</small>')}</div></div>`;
}

/* ---------- приёмы пищи: календарные недели (пн–вс), листаются назад ---------- */
const MEAL_PAGES = 26;
function weekCard(title, boxId, valFn, minMax, label, avgText) {
  const mon0 = addDays(today0, 1 - (new Date().getDay() || 7)), weekDays = (k) => Array.from({length: 7}, (_, i) => addDays(mon0, i - 7 * k));
  let mx = minMax; for (let k = 0; k < MEAL_PAGES; k++) weekDays(k).forEach(d => { mx = Math.max(mx, valFn(d)); });
  const f = (d) => { const x = parseD(d); return x.getDate() + ' ' + MONTHS[x.getMonth()]; };
  let pages = '';
  for (let k = MEAL_PAGES - 1; k >= 0; k--) {   // слева самые старые, справа — текущая неделя
    const days = weekDays(k), logged = days.filter(d => valFn(d) > 0);
    const avg = logged.length ? logged.reduce((a, d) => a + valFn(d), 0) / logged.length : 0;
    const bars = days.map(d => {
      const c = valFn(d), fut = d > today0, td = d === today0;
      return `<div class="bc"><div class="tr" ${fut ? 'style="opacity:.45"' : ''}><i class="${c > 0 ? 'cnt' : ''}" style="height:${Math.min(100, c / mx * 100)}%;${c > 0 ? '' : 'opacity:.75'}">${c > 0 ? label(c) : ''}</i></div><span ${td ? 'style="color:var(--acc)"' : ''}>${fmtDate(d, {weekday: 'short'})}<br><b ${td ? 'style="color:var(--acc)"' : ''}>${parseD(d).getDate()}</b></span></div>`;
    }).join('');
    pages += `<div class="wpage"><div class="sm mut" style="margin:4px 0 14px;font-weight:600">${k === 0 ? 'Эта неделя' : k === 1 ? 'Прошлая неделя' : f(days[0]) + ' – ' + f(days[6])} · в среднем <b class="num" style="color:var(--fg)">${avgText(avg)}</b> в день</div><div class="bars">${bars}</div></div>`;
  }
  return `<div class="card"><h3>${title}</h3><div class="weeks" id="${boxId}" style="margin-top:2px">${pages}</div></div>`;
}
const mealsCard = () => weekCard('Приёмы пищи', 'mweeks', mealsTotal, 5, (c) => c, (a) => r1(a));
const waterCard = () => weekCard('Вода', 'wtweeks', (d) => S.water[d] || 0, 2500, (c) => r1(c / 1000), (a) => r1(a / 1000) + ' л');
/* ---------- «Объём по тренировкам»: сколько кг поднято на каждой тренировке выбранной программы ---------- */
const doneProgs = () => { const m = new Map(); S.workouts.forEach((w) => { const k = w.dayId || w.title; const e = m.get(k) || {id: k, title: DAYS[w.dayId] ? DAYS[w.dayId].title : w.title || '—', n: 0, last: 0}; e.n++; e.last = Math.max(e.last, w.start); m.set(k, e); }); return [...m.values()].sort((x, y) => y.last - x.last); };
function volumeSection() {
  const progs = doneProgs();
  if (!progs.length) return '';
  const cur = progs.find((p) => p.id === ui.vol) || progs[0];
  const list = S.workouts.filter((w) => (w.dayId || w.title) === cur.id).slice().sort((x, y) => x.start - y.start).slice(-20);
  const vols = list.map((w) => Math.round(w.vol || 0)), n = vols.length;
  const W = 340, H = 180, pl = 44, pr = 12, pt = 16, pb = 26, hi0 = Math.max(...vols), lo0 = Math.min(...vols), pad = Math.max(1, (hi0 - lo0) * .15), hi = hi0 + pad, lo = Math.max(0, lo0 - pad);
  const X = (i) => n === 1 ? (pl + W - pr) / 2 : pl + i / (n - 1) * (W - pl - pr), Y = (v) => pt + (hi - v) / Math.max(1, hi - lo) * (H - pt - pb);
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => Math.round(v / 10) * 10);
  const grid = ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="${pl - 6}" y="${Y(v) + 4}" style="fill:var(--mut)" font-size="10" text-anchor="end">${nfmt(v)}</text>`).join('');
  const pts = vols.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  const labels = list.map((w, i) => (n <= 8 || i % Math.ceil(n / 8) === 0 || i === n - 1) ? `<text x="${X(i)}" y="${H - 6}" style="fill:var(--mut)" font-size="10" text-anchor="middle">${fmtDate(w.date, {day: 'numeric', month: 'numeric'})}</text>` : '').join('');
  // тренд: наклон прямой по всем точкам относительно среднего объёма
  let trend = '';
  if (n >= 2) {
    const mean = vols.reduce((s, v) => s + v, 0) / n, xm = (n - 1) / 2, slope = vols.reduce((s, v, i) => s + (i - xm) * (v - mean), 0) / vols.reduce((s, _, i) => s + (i - xm) ** 2, 0), rel = mean ? slope * (n - 1) / mean : 0;
    trend = rel > .03 ? `<b class="up">растёт ↑</b>` : rel < -.03 ? `<b class="down">снижается ↓</b>` : `<b>стоит на месте →</b>`;
  }
  const first = vols[0], last = vols[n - 1], diff = last - first, pct = first ? Math.round(diff / first * 100) : 0;
  const rows = list.slice().reverse().slice(0, 8).map((w, k, arr) => { const i = n - 1 - k, prev = i > 0 ? vols[i - 1] : null, d = prev === null ? '' : vols[i] - prev; return `<div class="mx"><div class="grow"><b>${fmtDate(w.date)}</b></div><div class="mtags"><span class="mt on">${nfmt(vols[i])} кг</span>${d === '' ? '' : `<span class="mt ${d > 0 ? 'on' : d < 0 ? 'no' : ''}">${d > 0 ? '+' : ''}${nfmt(d)}</span>`}</div></div>`; }).join('');
  return `<div class="card"><h3>Объём по тренировкам</h3><div class="sm mut">Сколько килограммов поднято за тренировку (вес × повторения) — по выбранной программе</div>
    <div class="dsel" style="margin-top:12px"><span>Программа — нажми, чтобы выбрать</span><button id="volsel" class="dbtn" data-act="volmenu"><b>${esc(cur.title)} · ${cur.n}</b>${ic('chev', 20)}</button></div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;margin-top:10px">${grid}${n > 1 ? `<polyline points="${pts}" fill="none" style="stroke:var(--acc)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${vols.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="4.5" style="fill:var(--bg);stroke:var(--acc)" stroke-width="2.5"/>`).join('')}${labels}</svg>
    <div class="sm" style="margin-top:6px;font-weight:600">${n >= 2 ? `Динамика: ${trend}. Было ${nfmt(first)} кг, стало ${nfmt(last)} кг (${diff >= 0 ? '+' : ''}${nfmt(diff)} кг, ${pct >= 0 ? '+' : ''}${pct}%).` : 'Пока одна тренировка этой программы — после второй появится динамика.'}</div>
    <div style="margin-top:10px">${rows}</div></div>`;
}
function viewProg() {
  const cw = currentWeight();
  const wk = S.workouts.map(w => `<details class="wk"><summary class="row sp"><div><b>${esc(DAYS[w.dayId] ? DAYS[w.dayId].title : w.title)}</b> <span class="mut sm">${fmtDate(w.date)}</span><div class="sm mut">${w.sets} подходов · ${w.vol} кг объём · ${Math.max(1, Math.round((w.end - w.start) / 60000))} мин</div></div><span class="mut">${ic('chev', 18)}</span></summary>
    ${w.exercises.map(e => `<div class="hx">${EX[e.exId] ? bodyThumb(EX[e.exId].m, EX[e.exId].m2, EX[e.exId].m3) : ''}<div class="grow"><b class="sm">${esc(e.name)}</b><div class="sm mut">${e.sets.map(s => e.unit === 'сек' ? s.r + ' сек' : s.w ? s.w + '×' + s.r : s.r + ' повт').join(' · ')}</div></div></div>`).join('')}
    <div class="row" style="margin-top:6px"><button class="x sm acc" data-act="editWorkout" data-id="${esc(w.id)}">Изменить</button><button class="x sm" data-act="delWorkout" data-id="${esc(w.id)}">Удалить запись</button></div></details>`).join('');
  return `${topHead('Динамика', 'Прогресс')}
    <div class="card"><div class="g3"><div class="stat"><b>${cw || '—'}</b><span class="sm mut">кг сейчас</span></div><div class="stat"><b>${S.profile.goal || '—'}</b><span class="sm mut">цель</span></div><div class="stat"><b>${cw && S.profile.goal ? r1(S.profile.goal - cw) : '—'}</b><span class="sm mut">осталось</span></div></div>
      <h2 style="margin-top:20px">Вес</h2>${weightChart()}
      <div class="row sp" style="margin-top:12px"><span class="sm mut" style="font-weight:600">Нужный темп набора</span><b class="num">${targets().perMonth === null ? '—' : Math.max(0, targets().perMonth) + ' кг в месяц'}</b></div>
      <div class="row" style="margin-top:10px"><input id="wnew" type="number" inputmode="decimal" step="0.1" placeholder="Вес сегодня, кг"><button class="btn-p" data-act="addWeight">Записать</button></div></div>
    ${viewStats()}
    ${SHOW_FOOD ? mealsCard() + waterCard() : ''}
    <div class="card"><h3>История тренировок</h3>${wk || '<div class="mut" style="margin-top:6px">Пока нет завершённых тренировок</div>'}</div>
    ${volumeSection()}`;
}

/* ---------- вкладка «Тело»: поворот и нажатие на мышцы ---------- */
// чипы программ у упражнения: где оно стоит по умолчанию (зелёные) и где есть как замена (одним серым чипом, без повторов)
const shortProg = (t) => t.replace('Upper Body ', 'Upper ');
function progChips(progs) {
  if (!progs.length) return '<span class="mt">нет в программах</span>';
  const uniq = (list) => [...new Set(list.map((p) => shortProg(p.title)))];
  const main = uniq(progs.filter((p) => p.def)), alt = uniq(progs.filter((p) => !p.def)).filter((t) => !main.includes(t));
  return main.map((t) => `<span class="mt on">${esc(t)}</span>`).join('') + (alt.length ? `<span class="mt">замена: ${alt.map(esc).join(', ')}</span>` : '');
}
function muscleInfo(g) {
  const items = bodyExercises(g).filter((x) => x.role === 'main').map((x) => Object.assign(x, {progs: bodyPrograms(x.id)}));   // только упражнения, которые лучше всего качают эту мышцу
  const inProg = items.filter((x) => x.progs.length), outProg = items.filter((x) => !x.progs.length);
  const card = (x) => {
    const ex = EX[x.id];
    return `<div class="ex2">${bodyThumb(ex.m, ex.m2, ex.m3)}<div class="grow"><b>${esc(ex.n)}</b>
      <div class="pchips">${progChips(x.progs)}</div></div>
      <button class="add ${x.progs.length ? '' : 'hot'}" data-act="addprog" data-id="${x.id}" aria-label="Добавить в программу">${ic('plus', 18)}</button></div>`;
  };
  const sec = (t, list) => list.length ? `<div class="msec">${t}</div>${list.map(card).join('')}` : '';
  const head = !items.length ? `<div class="mnote bad">В справочнике упражнений нет упражнений на эту мышцу.</div>`
    : `<div class="mnote ${inProg.length ? 'ok' : 'bad'}">${inProg.length ? `В ваших программах: ${inProg.length} ${inProg.length === 1 ? 'упражнение' : 'упражнения'}` : 'В ваших программах нет упражнения на эту мышцу'}</div>`;
  return `<div class="card minfo"><h3>${esc(BODY_NAMES[g] || g)}</h3>${head}${sec('В ваших программах', inProg)}${sec('Нет в программах — можно добавить', outProg)}</div>`;
}
// «Мой прогресс»: подсветка по истории и текст — что прорабатывается лучше всего, слабее и совсем нет (с советами по упражнениям)
function progressInfo(pr, view) {
  const nm = (g) => esc(BODY_NAMES[g] || g), list = pr.views[view].zones.map((g) => Object.assign({g}, pr.base[g] || {main: 0, help: 0, weak: 0}));
  const withMain = list.filter((x) => x.main).sort((x, y) => y.main - x.main), top = withMain.length ? withMain[0].main : 0;   // «лучше всего» — больше половины подходов самой нагруженной мышцы этой стороны; «средне» — половина и меньше
  const good = withMain.filter((x) => x.main * 2 > top), medium = withMain.filter((x) => x.main * 2 <= top), weak = list.filter((x) => !x.main && (x.help || x.weak)).sort((x, y) => (y.help + y.weak) - (x.help + x.weak)), none = list.filter((x) => !x.main && !x.help && !x.weak);
  const best = (g) => bodyExercises(g).filter((x) => x.role === 'main').slice(0, 3).map((x) => esc(EX[x.id].n)).join(', ');
  const src = (g, k) => { const e = Object.entries((pr.by[g] || {main: {}, help: {}})[k]).sort((p, q) => q[1] - p[1]), top = e.slice(0, 3).map(([id, n]) => `${esc(EX[id].n)} — ${n}`).join('; '); return top + (e.length > 3 ? ` и ещё ${e.length - 3}` : ''); };
  const row = (x, n, what) => what === 'main'
    ? `<div class="mx">${bodyZoneThumb(x.g)}<div class="grow"><b>${nm(x.g)}</b><div class="sm mut">${n} подх. основной нагрузки: ${src(x.g, 'main')}</div></div></div>`
    : `<div class="mx">${bodyZoneThumb(x.g)}<div class="grow"><b>${nm(x.g)}</b><div class="sm mut">${n} подх. только как помощник: ${src(x.g, 'help')}. Упражнений, где она основная, не было. Качает напрямую: ${best(x.g) || '—'}</div></div></div>`;
  const noneRow = (x) => `<div class="mx">${bodyZoneThumb(x.g)}<div class="grow"><b>${nm(x.g)}</b><div class="sm mut">Что делать: ${best(x.g) || 'в справочнике нет упражнения'}</div></div></div>`;
  const sec = (t, cls, items, fn, col) => `<div class="card minfo"><h3>${col ? `<i class="dot" style="background:${col}"></i>` : ''}${t}</h3>${items.length ? items.map(fn).join('') : `<div class="mnote ${cls}">${cls === 'bad' ? 'Таких мышц нет — всё прорабатывалось.' : 'Пока нет.'}</div>`}</div>`;
  const side = view === 'front' ? 'спереди' : 'сзади';
  return `<div class="sm mut" style="margin:14px 4px 0;font-weight:700">Мышцы, видимые ${side}. Нажми «Повернуть», чтобы увидеть другую сторону.</div>` + sec('Лучше всего прорабатываются', 'ok', good, (x) => row(x, x.main, 'main'), PROG_COLORS.best) + sec('Прорабатываются средне', 'ok', medium, (x) => row(x, x.main, 'main'), PROG_COLORS.mid) + sec('Прорабатываются слабее', 'ok', weak, (x) => row(x, x.help + x.weak, 'help'), PROG_COLORS.weak) + sec('Не прорабатываются', 'bad', none, noneRow);
}
function viewBody() {
  const b = ui.body, c = Math.cos(b.a * Math.PI / 180), prog = b.mode === 'prog';
  const pr = prog ? bodyProgress(S.workouts, b.days, today0) : null;
  ui.pr = pr;
  const modes = `<div class="chips" style="margin:2px 0 10px"><button class="chip ${prog ? '' : 'on'}" data-act="bmode" data-m="anat">Подбор упражнений</button><button class="chip ${prog ? 'on' : ''}" data-act="bmode" data-m="prog">Мой прогресс</button></div>`;
  const per = prog ? `<div class="chips per" style="margin:0 0 8px">${[[7, '7 дней'], [30, '30 дней'], [90, '90 дней'], [0, 'Всё время']].map(([d, t]) => `<button class="chip ${b.days === d ? 'on' : ''}" data-act="bper" data-d="${d}">${t}</button>`).join('')}</div>` : '';
  const stage = `<div class="bstage" id="bstage" data-v="${c >= 0 ? 'front' : 'back'}"><div class="bturn" id="bturn" style="transform:scaleX(${Math.max(.04, Math.abs(c)).toFixed(3)})">${bodyStage(b.g, prog ? {front: pr.views.front.heat, back: pr.views.back.heat} : null)}</div></div>`;
  if (prog) return `${topHead('Анатомия', 'Тело')}${modes}${per}${stage}
    <div class="legend"><span><i style="background:${PROG_COLORS.best}"></i>лучше всего</span><span><i style="background:${PROG_COLORS.mid}"></i>средне</span><span><i style="background:${PROG_COLORS.weak}"></i>слабее (помощник)</span></div>
    <div class="row sp" style="margin-top:10px"><div class="sm mut" style="flex:1">${pr.n ? `Тренировок за период: ${pr.n}. Цвет — по категории: лайм — прорабатывается лучше всего (больше половины подходов самой нагруженной мышцы этой стороны), жёлтый — средне (половина и меньше), розовый — только как помощник; без подсветки — не прорабатывалась. Считаются выполненные подходы.` : 'Пока нет завершённых тренировок за этот период: проведите тренировку, и здесь появится подсветка.'}</div><button class="btn-s" data-act="bflip">Повернуть</button></div>
    ${b.g ? (() => { const z = pr.base[b.g] || {main: 0, help: 0, weak: 0}; return `<div class="card"><div class="sm"><b>${esc(BODY_NAMES[b.g] || b.g)}</b>: ${z.main ? z.main + ' подх. основной нагрузки' : ''}${z.main && (z.help + z.weak) ? ', ' : ''}${z.help + z.weak ? (z.help + z.weak) + ' подх. вспомогательной' : ''}${z.main || z.help || z.weak ? '' : 'не прорабатывалась'}</div></div>`; })() : ''}
    ${pr.n ? `<div id="pinfo">${progressInfo(pr, c >= 0 ? 'front' : 'back')}</div>` : ''}`;
  return `${topHead('Анатомия', 'Тело')}${modes}
    <div class="bstage" id="bstage" data-v="${c >= 0 ? 'front' : 'back'}"><div class="bturn" id="bturn" style="transform:scaleX(${Math.max(.04, Math.abs(c)).toFixed(3)})">${bodyStage(b.g)}</div></div>
    <div class="row sp" style="margin-top:10px"><div class="sm mut" style="flex:1">Проведи пальцем вбок — тело повернётся. Нажми на мышцу — покажу, какие упражнения её качают.</div><button class="btn-s" data-act="bflip">Повернуть</button></div>
    ${b.g ? muscleInfo(b.g) : '<div class="card"><div class="sm mut">Мышца не выбрана. Нажми на любую мышцу на теле.</div></div>'}`;
}
// поворот: две проекции (спереди/сзади) «проворачиваются» сжатием по ширине; на 90° — смена вида
const BT = {x: 0, a0: 0, drag: false, moved: false, raf: 0};
function setBodyAngle(a) {
  ui.body.a = a;
  const st = $('#bstage'), tn = $('#bturn'); if (!st || !tn) return;
  const c = Math.cos(a * Math.PI / 180);
  const v = c >= 0 ? 'front' : 'back', changed = st.dataset.v !== v;
  st.dataset.v = v;
  if (changed && ui.body.mode === 'prog' && ui.pr && ui.pr.n && $('#pinfo')) $('#pinfo').innerHTML = progressInfo(ui.pr, v);   // список под моделью — для той стороны, что сейчас видна
  tn.style.transform = `scaleX(${Math.max(.04, Math.abs(c)).toFixed(3)})`;
}
function turnBodyTo(target) {
  cancelAnimationFrame(BT.raf);
  const from = ui.body.a, t0 = performance.now(), dur = 260 + Math.abs(target - from);
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    setBodyAngle(from + (target - from) * e);
    if (k < 1) BT.raf = requestAnimationFrame(step); else setBodyAngle(((target % 360) + 360) % 360);
  };
  BT.raf = requestAnimationFrame(step);
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#bstage')) return; cancelAnimationFrame(BT.raf); BT.x = e.clientX; BT.a0 = ui.body.a; BT.drag = true; BT.moved = false; });
document.addEventListener('pointermove', (e) => {
  if (!BT.drag) return;
  const dx = e.clientX - BT.x;
  if (!BT.moved && Math.abs(dx) < 8) return;
  BT.moved = true; setBodyAngle(BT.a0 + dx * .7);
});
const endBodyDrag = () => { if (!BT.drag) return; BT.drag = false; if (BT.moved) { turnBodyTo(Math.round(ui.body.a / 180) * 180); setTimeout(() => { BT.moved = false; }, 400); } };
document.addEventListener('pointerup', endBodyDrag); document.addEventListener('pointercancel', endBodyDrag);

/* ---------- вкладка «Профиль» ---------- */
function cloudCard() {
  if (!Cloud.enabled) return '';
  if (!Cloud.user) return `<div class="card"><h3>Облако</h3><div class="sm mut">Войди, чтобы данные хранились в облаке и не пропадали вместе с телефоном.</div>
    <label>Email</label><input id="c_email" type="email" autocomplete="username" inputmode="email"><label>Пароль</label><input id="c_pass" type="password" autocomplete="current-password">
    <button class="btn-p btn-w" data-act="cloudLogin" style="margin-top:12px">Войти</button></div>`;
  return `<div class="card"><h3>Облако</h3><div class="sm mut">Вошёл как ${esc(Cloud.user)}. ${esc(Cloud.state.msg || (Cloud.dirty ? 'Отправляю…' : ''))}</div>
    <div class="row wrap" style="margin-top:10px"><button data-act="cloudSync">Синхронизировать</button><button data-act="cloudLogout">Выйти</button></div></div>`;
}
function viewMe() {
  const p = S.profile;
  const f = (id, l, v, t = 'number', st = '') => `<div><label>${l}</label><input id="p_${id}" type="${t}" ${t === 'text' ? 'inputmode="text" autocapitalize="words" autocomplete="off" maxlength="40"' : `inputmode="decimal" step="${st || 'any'}"`} value="${v == null ? '' : esc(v)}"></div>`;
  return `${topHead('Настройки', 'Профиль')}
    <div class="card"><h3>Оформление</h3><div class="sm mut">Тёмная или светлая тема приложения</div><div class="themes"><button class="chip ${S.theme === 'light' ? '' : 'on'}" data-act="theme" data-t="dark">Тёмная</button><button class="chip ${S.theme === 'light' ? 'on' : ''}" data-act="theme" data-t="light">Светлая</button></div></div>
    <div class="card">${f('name', 'Имя', p.name, 'text')}
      <div class="g2"><div><label>Пол</label><select id="p_sex"><option value="">Не выбран</option><option value="m"${p.sex === 'm' ? ' selected' : ''}>Мужской</option><option value="f"${p.sex === 'f' ? ' selected' : ''}>Женский</option></select></div>${f('age', 'Возраст, лет', p.age)}</div>
      <div class="g2">${f('weight', 'Стартовый вес, кг', p.weight)}<div><label>Дата стартового веса</label><div class="datef"><div class="datev${p.weight ? '' : ' ph'}" id="p_start_txt">${p.weight ? esc(toDMY(p.start)) : 'ДД.ММ.ГГГГ'}<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></div><input type="date" id="p_start" max="${today0}" value="${p.weight ? esc(p.start) : ''}" aria-label="Дата стартового веса"></div></div></div>
      <div class="g2">${f('goal', 'Цель, кг', p.goal)}${f('months', 'Срок от старта, мес.', p.months)}</div>
      <button class="btn-p btn-w" data-act="saveProfile" style="margin-top:14px">Сохранить</button></div>
    ${cloudCard()}
    <div class="card"><h3>Данные</h3><div class="sm mut">${Cloud.user ? 'Данные синхронизируются с облаком. Файл-копия нужна как запасной вариант.' : 'Всё хранится только в этом телефоне. ' + backupHint()}</div>
      <div class="row wrap" style="margin-top:10px"><button data-act="export">Скачать копию</button><button data-act="import">Загрузить копию</button><button class="btn-d" data-act="reset">Стереть всё</button></div>
      <input type="file" id="file" accept="application/json" hidden></div>`;
}

/* ---------- главный рендер ---------- */
// вход обязателен, если подключено облако: без входа видна только страница авторизации
const gated = () => Cloud.enabled && !Cloud.user;
function viewLogin() {
  return `<div class="login"><div class="lg-bg"></div>
    <div class="lg-logo"><svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.2v5.6M20.5 9.2v5.6M6.5 12h11"/></svg></div>
    <h1 class="lg-name">Fit<span class="acc">Buddy</span></h1>
    <div class="card lg-card"><label style="margin-top:0">Email</label><input id="c_email" type="email" autocomplete="username" inputmode="email" autocapitalize="off">
    <label>Пароль</label><input id="c_pass" type="password" autocomplete="current-password">
    <button class="btn-p btn-w" data-act="cloudLogin" style="margin-top:18px">Войти</button></div></div>`;
}
function render() {
  const v = $('#view'), locked = gated();
  document.body.classList.toggle('locked', locked); document.documentElement.classList.toggle('locked', locked);
  if (locked) { closeSheet(); v.innerHTML = viewLogin(); return; }
  v.innerHTML = ({train: viewTrain, food: viewFood, body: viewBody, prog: viewProg, me: viewMe}[ui.tab])();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  restoreWeek();
}

/* ---------- действия ---------- */
const ACT = {
  muscle: (t) => { if (BT.moved) return; ui.body.g = ui.body.g === t.dataset.g ? null : t.dataset.g; render(); },
  bmode: (t) => { ui.body.mode = t.dataset.m; ui.body.g = null; render(); },
  bper: (t) => { ui.body.days = +t.dataset.d; render(); },
  bflip: () => turnBodyTo(Math.round(ui.body.a / 180) * 180 + 180),
  tab: (t) => { ui.tab = t.dataset.tab; render(); window.scrollTo(0, 0); },
  resume: () => { ui.inSession = true; render(); window.scrollTo(0, 0); },
  stMode: (t) => { ui.st.mode = t.dataset.v; render(); },
  stNav: (t) => {
    const st = ui.st, v = +t.dataset.v, now = new Date();
    if (st.mode === 'm') { const d = new Date(st.y, st.m + v, 1); if (d > new Date(now.getFullYear(), now.getMonth(), 1)) return; st.y = d.getFullYear(); st.m = d.getMonth(); }
    else { if (st.y + v > now.getFullYear()) return; st.y += v; }
    render();
  },
  start: () => startSession(),
  theme: (t) => { S.theme = t.dataset.t === 'light' ? 'light' : 'dark'; applyTheme(); save(); render(); },
  // выбор программы — свой список в нижней панели (а не системный выпадающий список телефона)
  daymenu: () => openSheet(`<h3>Программа тренировки</h3><div class="sm mut">Выбери, что делаешь сегодня</div>` + PROGRAMS.map((id, n) => (n === 3 ? '<div class="sm mut" style="margin:16px 2px 0;font-weight:700">Ещё программы</div>' : n === 7 ? '<div class="sm mut" style="margin:16px 2px 0;font-weight:700">Мои программы</div>' : '') + `<button class="opt ${id === ui.day ? 'on' : ''}" data-act="pickday" data-id="${id}"><span class="grow"><b>${esc(DAYS[id].title)}</b><div class="sm mut">${DAYS[id].custom ? slotsOf(id).length + ' упр.' : esc(DAYS[id].sub)}</div></span>${id === ui.day ? ic('check', 18) : ''}</button>`).join('') + `<button class="opt newprog" data-act="newprog">${ic('plus', 20)}<span class="grow"><b>Создать свою программу</b><div class="sm mut">Назвать и собрать из любых упражнений</div></span></button>`),
  newprog: () => openSheet(`<h3>Новая программа</h3><div class="sm mut">Назови её — потом выберешь сразу несколько упражнений</div><input id="np_name" type="text" maxlength="30" placeholder="Например: Руки и плечи" autocomplete="off" style="margin-top:12px"><div class="row" style="margin-top:14px"><button class="btn-p grow" data-act="newprogok">Создать</button><button class="btn-d" data-act="closesheet">Отмена</button></div>`),
  newprogok: () => {
    const el = document.getElementById('np_name'), title = el ? el.value.trim().slice(0, 30) : '';
    if (!title) return toast('Введи название программы');
    if (S.customs.length >= 20) return toast('Можно создать не больше 20 программ');
    ui.multi = {mode: 'new', title, sel: []}; addSheet();
  },
  delprog: () => { const d = DAYS[ui.day]; if (!d || !d.custom) return; openSheet(`<h3>Удалить программу «${esc(d.title)}»?</h3><div class="sm mut">Программа и её упражнения исчезнут. История прошлых тренировок останется.</div>
    <div class="row" style="margin-top:16px"><button class="btn-d grow" data-act="delprogok">Удалить</button><button class="btn-g" data-act="closesheet">Отмена</button></div>`); },
  delprogok: () => {
    const id = ui.day, d = DAYS[id]; if (!d || !d.custom || !planGuard()) return;
    S.customs = S.customs.filter(c => c.id !== id); delete S.plans[id]; Object.keys(S.choices).forEach(k => { if (k.startsWith(id + '.')) delete S.choices[k]; });
    delete DAYS[id]; PROGRAMS.splice(PROGRAMS.indexOf(id), 1); ui.day = PROGRAMS[0]; ui.edit = false; ui.open = 0; save(); closeSheet(); render(); toast('Программа удалена');
  },
  pickday: (t) => { if (!PROGRAMS.includes(t.dataset.id)) return; ui.day = t.dataset.id; ui.edit = false; ui.open = 0; closeSheet(); render(); },
  volmenu: () => openSheet(`<h3>Программа</h3><div class="sm mut">Из истории твоих тренировок</div>` + doneProgs().map((p) => `<button class="opt ${p.id === (ui.vol || doneProgs()[0].id) ? 'on' : ''}" data-act="volpick" data-id="${esc(p.id)}"><span class="grow"><b>${esc(p.title)}</b><div class="sm mut">${p.n} ${p.n === 1 ? 'тренировка' : 'тренировок'}</div></span>${p.id === (ui.vol || doneProgs()[0].id) ? ic('check', 18) : ''}</button>`).join('')),
  volpick: (t) => { ui.vol = t.dataset.id; closeSheet(); render(); },
  edit: () => { ui.edit = !ui.edit; render(); },
  // в идущей тренировке: ещё один рабочий подход (у суперсета — ещё один круг сразу у обоих упражнений); вес — как в последнем подходе
  addset: (t) => {
    const ses = S.session; if (!ses) return;
    const slots = slotsOf(ses.dayId), i = +t.dataset.i, a0 = slots[i] && slots[i].ss === 'b' ? i - 1 : i, grp = slots[a0] && slots[a0].ss === 'a' ? [a0, a0 + 1] : [a0];
    grp.forEach(j => { const e = ses.ex[j]; if (!e) return; const wk = e.sets.filter(s => !s.warm), last = wk[wk.length - 1]; e.sets.push({w: last ? last.w : '', r: slots[j].reps[1], done: false}); });
    ui.open = a0; save(); render(); toast('Подход добавлен');
  },
  mv: (t) => {
    if (!planGuard()) return;
    const pl = ensurePlan(ui.day), u = planUnits(pl), k = u.findIndex(x => x.s === +t.dataset.i), j = k + +t.dataset.d;
    if (k < 0 || j < 0 || j >= u.length) return;
    const parts = u.map(x => pl.slice(x.s, x.s + x.n)); [parts[k], parts[j]] = [parts[j], parts[k]];
    S.plans[ui.day] = parts.flat(); save(); render();
  },
  del: (t) => {
    if (!planGuard()) return;
    const pl = ensurePlan(ui.day), u = planUnits(pl), x = u.find(y => y.s === +t.dataset.i);
    if (!x) return;
    if (u.length < 2) return toast('В тренировке должно остаться хотя бы одно упражнение');
    pl.splice(x.s, x.n); save(); render();
  },
  add: () => { if (planGuard()) { ui.multi = {mode: 'add', sel: []}; addSheet(); } },
  addback: () => addSheet(),
  addcat: (t) => addSheet(t.dataset.c),
  togex: (t) => {
    const m = ui.multi, id = t.dataset.id; if (!m || !EX[id]) return;
    const k = m.sel.indexOf(id), room = 30 - (m.mode === 'add' ? slotsOf(ui.day).length : 0);
    if (k < 0 && m.sel.length >= room) return toast('В программе может быть не больше 30 упражнений');
    if (k < 0) m.sel.push(id); else m.sel.splice(k, 1);
    t.classList.toggle('on', k < 0); const b = t.querySelector('.addi'); b.classList.toggle('sel', k < 0); b.innerHTML = ic(k < 0 ? 'check' : 'plus', 18);
    const f = document.querySelector('#sheet .sfoot'); if (f) f.outerHTML = multiFoot();
  },
  multiok: () => {
    const m = ui.multi; if (!m || !m.sel.length) return;
    if (m.mode === 'new') {
      if (S.customs.length >= 20) return toast('Можно создать не больше 20 программ');
      const c = {id: 'c_' + uid().replace(/[^a-z0-9]/g, ''), title: m.title}; S.customs.push(c); regCustom(c);
      m.sel.forEach(id => addExToDay(c.id, id)); ui.day = c.id; ui.edit = false; ui.open = 0;
      save(); closeSheet(); render(); toast(`Программа «${c.title}» создана: ${m.sel.length} упр.`);
    } else {
      if (!planGuard()) return;
      m.sel.forEach(id => addExToDay(ui.day, id));
      const n = m.sel.length; save(); closeSheet(); render(); toast(n === 1 ? 'Добавлено в конец: ' + EX[m.sel[0]].n : `Добавлено в конец: ${n} упр.`);
    }
  },
  // «+» у упражнения в «Подборе упражнений»: выбрать программу, в которую добавить
  addprog: (t) => {
    const id = t.dataset.id; if (!EX[id]) return;
    openSheet(`<h3>Добавить в программу</h3><div class="sm mut">${esc(EX[id].n)} — встанет в конец выбранной программы</div>` + PROGRAMS.map((d) => {
      const has = slotsOf(d).some((s, i) => exOf(d, i) === id), alt = !has && slotsOf(d).some((s) => slotOpts(s).includes(id));
      return `<button class="opt ${has ? 'on' : ''}" data-act="addprogto" data-day="${d}" data-id="${id}" ${has ? 'disabled' : ''}><span class="grow"><b>${esc(DAYS[d].title)}</b><div class="sm mut">${has ? 'уже есть в программе' : alt ? 'есть как замена другого упражнения' : esc(DAYS[d].sub)}</div></span>${has ? ic('check', 18) : ic('plus', 18)}</button>`;
    }).join(''));
  },
  addprogto: (t) => {
    const d = t.dataset.day, id = t.dataset.id;
    if (!PROGRAMS.includes(d) || !EX[id] || !planGuard()) return;
    addExToDay(d, id); save(); closeSheet(); render(); toast(`Добавлено в ${DAYS[d].title}: ${EX[id].n}`);
  },
  resetplan: () => openSheet(`<h3>Вернуть стандартную программу?</h3><div class="sm mut">Добавленные, убранные и переставленные упражнения этого дня сбросятся. История тренировок не изменится.</div>
    <div class="row" style="margin-top:16px"><button class="btn-p grow" data-act="resetok">Вернуть</button><button class="btn-d" data-act="closesheet">Отмена</button></div>`),
  resetok: () => { if (!planGuard()) return; delete S.plans[ui.day]; ui.edit = false; save(); closeSheet(); render(); },
  closesheet: () => closeSheet(),
  open: (t) => { ui.open = ui.open === +t.dataset.i ? -1 : +t.dataset.i; render(); },
  pick: (t) => pickSheet(+t.dataset.i, false),
  swap: (t) => pickSheet(+t.dataset.i, true),
  choose: (t) => {
    const i = +t.dataset.i, id = t.dataset.id, inS = t.dataset.s === '1' && S.session, dayId = inS ? S.session.dayId : ui.day;
    if (!slotOpts(slotsOf(dayId)[i]).includes(id)) return;
    if (Array.isArray(S.plans[dayId])) S.plans[dayId][i].ch = id; else S.choices[dayId + '.' + i] = id;
    if (inS) { S.session.ex[i] = {exId: id, sets: newSets(dayId, i, id)}; }   // меняем идущую тренировку только если замена нажата в ней
    save(); closeSheet(); render();
  },
  done: (t) => {
    const ses = S.session, i = +t.dataset.i, k = +t.dataset.k, e = ses.ex[i], s = e.sets[k], slots = slotsOf(ses.dayId), ss = slots[i].ss;
    const wk = (x) => x.sets.filter(y => !y.warm);   // рабочие подходы (разминочный не считается)
    s.done = !s.done; save();
    if (!s.done) { render(); return; }
    const a0 = ss === 'b' ? i - 1 : i, grp = ss ? [a0, a0 + 1] : [i];   // упражнение или пара суперсета
    const exDone = grp.every(j => wk(ses.ex[j]).every(y => y.done));
    const allDone = ses.ex.every(x => wk(x).every(y => y.done));
    const openOf = (j) => slots[j].ss === 'b' ? j - 1 : j;
    if (exDone) { const nx = ses.ex.findIndex(x => wk(x).some(y => !y.done)); if (nx >= 0) ui.open = openOf(nx); }
    render();
    if (allDone) { stopRest(); toast('Все подходы выполнены! Нажми «Завершить»'); return; }
    if (ss === 'a') { stopRest(); return; }   // суперсет: после А сразу делаем Б, без отдыха
    if (exDone) { const nx = ses.ex.findIndex(x => wk(x).some(y => !y.done)); startRest(REST_EX, 'дальше: ' + (slots[nx].ss === 'a' ? EX[ses.ex[nx].exId].n + ' + ' + EX[ses.ex[nx + 1].exId].n : EX[ses.ex[nx].exId].n)); return; }
    const nr = wk(e).findIndex(x => !x.done) + 1;
    startRest(REST_SET, ss ? 'суперсет · подход ' + nr : 'подход ' + nr + ' · ' + EX[e.exId].n);
  },
  restStop: () => stopRest(),
  restAdd: (t) => { if (ui.rest && !ui.rest.done) { ui.rest.end += +t.dataset.v * 1000; ui.rest.total = Math.max(5, ui.rest.total + +t.dataset.v); } },
  finish: () => {
    const st = sessionStats(S.session);
    openSheet(`<h3>Завершить тренировку?</h3><p class="mut">Выполнено подходов: ${st.sets} из ${st.total}<br>Объём: ${Math.round(st.vol)} кг</p><button class="btn-p btn-w" data-act="finishOk">Сохранить в историю</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Продолжить</button>`);
  },
  finishOk: () => finishSession(),
  cancel: () => openSheet(`<h3>Отменить тренировку?</h3><p class="mut">Выполненные подходы не попадут в историю.</p><button class="btn-d btn-w" data-act="cancelOk">Да, отменить</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Нет</button>`),
  cancelOk: () => { S.session = null; ui.inSession = false; save(); closeSheet(); stopRest(); render(); },
  closeSheet: () => closeSheet(),
  /* питание */
  fdate: (t) => { const d = addDays(ui.foodDate, +t.dataset.v); if (d <= today0) { ui.foodDate = d; render(); } },
  water: (t) => { const d = ui.foodDate; S.water[d] = Math.max(0, (S.water[d] || 0) + +t.dataset.v); save(); render(); },
  meal: (t) => { const d = ui.foodDate, m = (S.meals[d] = S.meals[d] || {}); m[t.dataset.id] = Math.max(0, (m[t.dataset.id] || 0) + +t.dataset.v); save(); render(); },
  /* прогресс */
  addWeight: () => {
    const w = num($('#wnew').value); if (w < 30 || w > 300) return toast('Введи вес в кг');
    S.weights = S.weights.filter(x => x.d !== today0).concat([{d: today0, w}]); save(); render(); toast('Вес записан');
  },
  delWorkout: (t) => openSheet(`<h3>Удалить тренировку?</h3><p class="mut">Запись исчезнет из истории и прогрессии весов.</p><button class="btn-d btn-w" data-act="delWorkoutOk" data-id="${esc(t.dataset.id)}">Да, удалить</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Нет</button>`),
  /* правка записи в истории: вес и повторения (секунды у планки) каждого подхода; объём и число подходов пересчитываются */
  editWorkout: (t) => {
    const w = S.workouts.find(x => x.id === t.dataset.id); if (!w) return;
    const rows = w.exercises.map((e, i) => {
      const sec = e.unit === 'сек', noKgEx = sec || (EX[e.exId] && EX[e.exId].bw);
      return `<div style="margin-top:14px"><b class="sm">${esc(e.name)}</b>` + e.sets.map((s, k) => {
        const kg = !noKgEx || s.w > 0;
        return `<div class="row" style="margin-top:6px;gap:8px"><span class="mut sm" style="width:20px;text-align:center">${k + 1}</span>
          ${kg ? `<input id="ed_w_${i}_${k}" type="number" inputmode="decimal" step="0.5" min="0" value="${esc(s.w || '')}" placeholder="кг" style="text-align:center">` : ''}
          <input id="ed_r_${i}_${k}" type="number" inputmode="numeric" min="0" value="${esc(s.r)}" placeholder="${sec ? 'сек' : 'повт'}" style="text-align:center"><span class="mut sm" style="width:34px">${sec ? 'сек' : 'повт'}</span></div>`;
      }).join('') + `</div>`;
    }).join('');
    openSheet(`<h3>Изменить тренировку</h3><div class="sm mut">${esc(DAYS[w.dayId] ? DAYS[w.dayId].title : w.title)} · ${fmtDate(w.date)}</div>${rows}
      <button class="btn-p btn-w" data-act="editWorkoutOk" data-id="${esc(w.id)}" style="margin-top:18px">Сохранить</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Отмена</button>`);
  },
  editWorkoutOk: (t) => {
    const w = S.workouts.find(x => x.id === t.dataset.id); if (!w) return closeSheet();
    const val = (id) => { const el = $('#' + id); return el ? num(el.value) : null; };
    const next = []; 
    for (let i = 0; i < w.exercises.length; i++) {
      const e = w.exercises[i], sets = [];
      for (let k = 0; k < e.sets.length; k++) {
        const wv = val(`ed_w_${i}_${k}`), r = val(`ed_r_${i}_${k}`), w0 = wv === null ? e.sets[k].w : wv;
        if (r < 0 || r > 999 || w0 < 0 || w0 > 999) return toast('Проверь значения');
        sets.push(Object.assign({}, e.sets[k], {w: w0, r}));
      }
      next.push(sets);
    }
    w.exercises.forEach((e, i) => { e.sets = next[i]; });
    w.sets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
    w.vol = Math.round(w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.w || 0) * s.r, 0), 0));
    save(); closeSheet(); render(); toast('Сохранено');
  },
  delWorkoutOk: (t) => { S.workouts = S.workouts.filter(w => w.id !== t.dataset.id); save(); closeSheet(); render(); },
  /* профиль */
  saveProfile: () => {
    const p = S.profile, g = (id) => $('#p_' + id).value;
    const nw = num(g('weight')), ng = num(g('goal')), nm = num(g('months')), na = num(g('age'));
    // все поля необязательные; если заполнены — значения должны быть разумными
    if ((nw && (nw < 30 || nw > 300)) || (ng && (ng < 30 || ng > 300)) || nm < 0 || nm > 120 || (na && (na < 5 || na > 120))) return toast('Проверь значения');
    // дата стартового веса: от неё идут график и срок в месяцах; пока не указана — день, когда впервые вписан вес
    const sd = /^\d{4}-\d{2}-\d{2}$/.test(g('start')) ? g('start') : null;
    const newStart = nw ? (sd || (p.weight ? p.start : today0)) : p.start;
    if (nw && newStart > today0) return toast('Дата старта не может быть в будущем');
    if (nw && (nw !== p.weight || newStart !== p.start)) {
      // точка старта на графике переезжает вместе с датой и весом (старую убираем, если она была именно стартовой)
      S.weights = S.weights.filter(x => !(p.weight && x.d === p.start && x.w === p.weight) && x.d !== newStart).concat([{d: newStart, w: nw}]);
    }
    p.start = newStart;
    const sx = g('sex');
    Object.assign(p, {name: g('name').trim().slice(0, 40), sex: sx === 'm' || sx === 'f' ? sx : '', age: na || null, weight: nw || null, goal: ng || null, months: nm || null});
    applyBodySex(p.sex); applyProgramSet(p.sex); if (!PROGRAMS.includes(ui.day)) { ui.day = PROGRAMS[0]; ui.edit = false; ui.open = 0; } save(); render(); toast('Сохранено');
    [bodyImg('front', 1), bodyImg('back', 1), bodyImg('front'), bodyImg('back')].forEach((src) => { const i = new Image(); i.src = src; });
  },
  export: () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], {type: 'application/json'}));
    a.download = 'fitbuddy-backup-' + today0 + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    S.lastBackup = Date.now(); save(); render();
  },
  import: () => $('#file').click(),
  reset: () => openSheet(`<h3>Стереть все данные?</h3><p class="mut">Тренировки, питание, вода и вес будут удалены без возможности восстановления. Сначала можно скачать копию.</p><button class="btn-d btn-w" data-act="resetOk">Да, стереть всё</button><button class="btn-w" data-act="closeSheet" style="margin-top:8px">Отмена</button>`),
  resetOk: async () => { const fresh = {v: 1, savedAt: Date.now()}; try { localStorage.setItem(Store.KEY, JSON.stringify(fresh)); } catch (e) {} await Cloud.forcePush(fresh); location.reload(); },
  cloudLogin: async () => {
    const em = $('#c_email').value.trim(), pw = $('#c_pass').value;
    if (!em || !pw) return toast('Введи email и пароль');
    try { await Cloud.login(em, pw); } catch (e) { return toast(e.status === 400 ? 'Неверный email или пароль' : 'Не удалось войти — проверь связь'); }
    toast('Вошли');
    // защита от потери данных: на новом телефоне уже могла появиться пара записей, и они «новее» облака — нельзя молча затирать облако
    let remote = null; try { remote = await Cloud.fetchRemote(); } catch (e) {}
    if (remote && isBlank()) return takeRemote(remote);
    if (remote && (remote.savedAt || 0) !== (S.savedAt || 0)) {
      const cnt = (d) => (Array.isArray(d.workouts) ? d.workouts.length : 0) + ' трен., ' + (d.weights && Array.isArray(d.weights) ? d.weights.length : 0) + ' зап. веса';
      pendingRemote = remote;
      return openSheet(`<h3>В облаке уже есть данные</h3><p class="mut">В облаке: ${esc(cnt(remote))}.<br>На этом телефоне: ${esc(cnt(S))}.<br>Какие оставить? Вторые будут заменены.</p><button class="btn-p btn-w" data-act="cloudTake">Взять из облака</button><button class="btn-d btn-w" data-act="cloudKeep" style="margin-top:8px">Оставить с этого телефона</button>`);
    }
    await cloudSync(true);
  },
  cloudTake: () => { if (pendingRemote) takeRemote(pendingRemote); },
  cloudKeep: () => { pendingRemote = null; save(); closeSheet(); render(); toast('Данные этого телефона сохраняются в облако'); },
  cloudLogout: () => { Cloud.logout(); ui.tab = 'train'; ui.inSession = false; render(); window.scrollTo(0, 0); },
  cloudSync: async () => { const r = await cloudSync(true); toast(r === 'error' ? Cloud.state.msg : 'Готово'); },
};
// новое упражнение в конец программы дня (список замен берётся из его группы)
function addExToDay(dayId, exId) {
  const ex = EX[exId], pool = Object.keys(POOLS).find((k) => POOLS[k].includes(exId)) || '', pl = ensurePlan(dayId);
  pl.push({id: uid(), g: POOL_TITLE[pool] || 'Дополнительно', sets: 3, reps: ex.unit ? [30, 60] : ex.t === 'c' ? [8, 12] : [10, 15], opts: [exId], pool, ch: exId});
}
const planGuard = () => { if (S.session) { toast('Сначала заверши или отмени идущую тренировку'); return false; } return true; };
// первый раз меняя день, копируем стандартную программу в S.plans (с текущим выбором упражнений), дальше правим копию
function ensurePlan(dayId) {
  if (!Array.isArray(S.plans[dayId])) S.plans[dayId] = DAYS[dayId].slots.map((s, i) => ({id: 's' + i, g: s.g, sets: s.sets, reps: s.reps.slice(), opts: s.opts.slice(), pool: s.pool || '', ss: s.ss, ch: exOf(dayId, i)}));
  return S.plans[dayId];
}
// окно «Добавить упражнение»: сначала группы мышц, потом упражнения группы
// выбор упражнений сразу пачкой: ui.multi = {mode: 'new' | 'add', title, sel: [id…]}; «Создать / Добавить» внизу срабатывает один раз
const multiFoot = () => { const m = ui.multi, n = m.sel.length; return `<div class="sfoot"><button class="btn-p btn-w" data-act="multiok" ${n ? '' : 'disabled'}>${m.mode === 'new' ? 'Создать программу' : 'Добавить в программу'}${n ? ' (' + n + ')' : ''}</button></div>`; };
function addSheet(cat) {
  const m = ui.multi; if (!m) return;
  const inPlan = new Set(m.mode === 'add' ? slotsOf(ui.day).map((s, i) => exOf(ui.day, i)) : []), head = m.mode === 'new' ? `Упражнения для «${esc(m.title)}»` : 'Добавить упражнения';
  if (!cat || !POOLS[cat]) return openSheet(`<h3>${head}</h3><div class="sm mut">Заходи в группы и отмечай сколько нужно, потом нажми кнопку внизу. Упражнения встанут по порядку выбора</div>`
    + Object.keys(POOLS).map(k => { const c = POOLS[k].filter(id => m.sel.includes(id)).length; return `<button class="opt" data-act="addcat" data-c="${k}">${bodyThumb([...new Set(POOLS[k].flatMap(id => EX[id].m))], [], [])}<span class="grow"><b>${esc(POOL_TITLE[k])}</b><div class="sm mut">${POOLS[k].length} упр.${c ? ' · выбрано ' + c : ''}</div></span>${ic('right', 18)}</button>`; }).join('') + multiFoot());
  openSheet(`<button class="linkb" data-act="addback" style="margin:0 0 6px">${ic('left', 14)} Все группы</button><h3>${esc(POOL_TITLE[cat])}</h3>`
    + POOLS[cat].map(id => { const on = m.sel.includes(id); return `<button class="opt ${on ? 'on' : ''}" data-act="togex" data-id="${id}">${bodyThumb(EX[id].m, EX[id].m2, EX[id].m3)}<span class="grow"><b>${esc(EX[id].n)}</b><div class="sm mut">${esc(EX[id].m.join(', '))}${inPlan.has(id) ? ' · уже в тренировке' : ''}</div></span><span class="addi ${on ? 'sel' : ''}">${ic(on ? 'check' : 'plus', 18)}</span></button>`; }).join('') + multiFoot());
}
function pickSheet(i, inSession) {
  const dayId = inSession ? S.session.dayId : ui.day, slot = slotsOf(dayId)[i];
  if (inSession && S.session.ex[i].sets.some(s => s.done)) return toast('Сначала снимите отметки выполненных подходов');
  const cur = inSession ? S.session.ex[i].exId : exOf(dayId, i);
  const def = slot.opts[0], reset = cur !== def && EX[def] ? `<button class="opt reset" data-act="choose" data-i="${i}" data-id="${def}" data-s="${inSession ? 1 : 0}">${ic('swap', 20)}<span class="grow"><b>Вернуть по умолчанию</b><div class="sm mut">${esc(EX[def].n)}</div></span></button>` : '';
  openSheet(`<h3>${esc(slot.g)}</h3><div class="sm mut">Выбери, что делаешь сегодня. Сверху самые похожие на текущее упражнение</div>` + reset + rankedOpts(slot, cur).map((id) => `<button class="opt ${id === cur ? 'on' : ''}" data-act="choose" data-i="${i}" data-id="${id}" data-s="${inSession ? 1 : 0}">${bodyThumb(EX[id].m, EX[id].m2, EX[id].m3)}<span class="grow"><b>${esc(EX[id].n)}</b><div class="sm mut">${EX[id].m.join(', ')}${id === def ? ' · по умолчанию' : ''}</div></span>${id === cur ? ic('check', 18) : ''}</button>`).join(''));
}

document.addEventListener('click', (e) => {
  if (e.target.id === 'sheet') return closeSheet();
  const t = e.target.closest('[data-act]'); if (!t || t.disabled) return;
  ACT[t.dataset.act] && ACT[t.dataset.act](t, e);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'c_pass') ACT.cloudLogin(); });
document.addEventListener('change', (e) => {
  if (e.target.id === 'p_start') {   // выбрана дата в календаре — показываем её как ДД.ММ.ГГГГ
    const v = $('#p_start_txt'), d = toDMY(e.target.value);
    v.firstChild.nodeValue = d || 'ДД.ММ.ГГГГ'; v.classList.toggle('ph', !d); return;
  }
  const t = e.target, k = t.dataset.in;
  if (S.session && (k === 'w' || k === 'r')) { const s = S.session.ex[+t.dataset.i].sets[+t.dataset.k]; s[k] = t.value === '' ? '' : num(t.value); save(); }
  if (S.session && k === 'warm') { S.session.warm[+t.dataset.i] = t.checked; save(); const sp = t.closest('details').querySelector('summary .mut'); if (sp) sp.textContent = S.session.warm.slice(0, 2).filter(Boolean).length + '/2'; }
  if (t.id === 'file' && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { try { const o = JSON.parse(fr.result); if (!o.profile || !o.workouts) throw 0; o.savedAt = Date.now(); localStorage.setItem(Store.KEY, JSON.stringify(o)); location.reload(); } catch (x) { toast('Файл не подходит'); } };
    fr.readAsText(t.files[0]);
  }
});

// приложение могло пролежать в фоне всю ночь — при возврате обновляем «сегодня»
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (ymd() !== today0) location.reload(); else cloudSync(); });
window.addEventListener('online', () => cloudSync());

if (SHOW_FOOD) $('#tabFood').hidden = false;
// заранее подгружаем и «распаковываем» картинки тела, чтобы схемы мышц появлялись сразу, а не с задержкой
applyBodySex(S.profile.sex);   // пол «ж» в профиле — женская модель тела
const bodyPreload = [bodyImg('front', 1), bodyImg('back', 1), bodyImg('front'), bodyImg('back')].map((src) => { const i = new Image(); i.src = src; if (i.decode) i.decode().catch(() => {}); return i; });
render();
cloudSync();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // просим браузер не вычищать данные
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
// Safari на iPhone игнорирует запрет масштаба в разметке — гасим щипок отдельно
['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, (e) => e.preventDefault()));
