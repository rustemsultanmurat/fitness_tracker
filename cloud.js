/* Облачная копия данных: одна строка в таблице snapshots на пользователя (Supabase REST, без библиотек).
   Побеждает версия с более поздним savedAt. Приложение всегда работает с локальной копией; облако — резервная копия и синхронизация. */
const Cloud = (() => {
  const C = window.CLOUD_CONFIG || {}, AK = 'masa_auth';
  const enabled = !!(C.url && C.key);
  let auth = null, timer = null, busy = false, dirty = false;
  const st = {msg: ''};
  // понятная причина ошибки вместо «нет связи» на любую неполадку
  const why = (e) => e.status === 404 ? 'Не найдена таблица snapshots — выполни supabase/setup.sql (код 404)'
    : e.status === 401 || e.status === 403 ? 'Нет доступа к таблице: проверь supabase/setup.sql и правила (код ' + e.status + ')'
    : e.status ? 'Ошибка облака, код ' + e.status + (e.body && (e.body.message || e.body.msg) ? ': ' + String(e.body.message || e.body.msg).slice(0, 80) : '')
    : 'Нет связи — повторю позже';
  try { auth = JSON.parse(localStorage.getItem(AK)); } catch (e) {}
  const setAuth = (a) => { auth = a; try { a ? localStorage.setItem(AK, JSON.stringify(a)) : localStorage.removeItem(AK); } catch (e) {} };
  const api = async (path, opt = {}, token) => {
    const r = await fetch(C.url + path, Object.assign({}, opt, {headers: Object.assign({apikey: C.key, 'Content-Type': 'application/json'}, token ? {Authorization: 'Bearer ' + token} : {}, opt.headers || {})}));
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; try { e.body = await r.json(); } catch (x) {} throw e; }
    return r.status === 204 ? null : r.json().catch(() => null);
  };
  const keep = (j) => setAuth({access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, uid: j.user.id, email: j.user.email});
  async function token() {
    if (!auth) throw new Error('no auth');
    if (Date.now() < auth.exp) return auth.access;
    try { keep(await api('/auth/v1/token?grant_type=refresh_token', {method: 'POST', body: JSON.stringify({refresh_token: auth.refresh})})); }
    catch (e) { if (e.status === 400 || e.status === 401) setAuth(null); throw e; }
    return auth.access;
  }
  const upload = async (data) => api('/rest/v1/snapshots', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates,return=minimal'},
    body: JSON.stringify({user_id: auth.uid, data, updated_at: new Date(data.savedAt || Date.now()).toISOString()})}, await token());
  return {
    enabled, state: st,
    get user() { return auth && auth.email; },
    async login(email, pass) { keep(await api('/auth/v1/token?grant_type=password', {method: 'POST', body: JSON.stringify({email, password: pass})})); },
    logout() { setAuth(null); st.msg = ''; },
    /* сравнить локальную и облачную версии; вернёт 'pulled' (облако новее, локальные данные заменены), 'pushed' или 'same' */
    async sync(local, replaceLocal) {
      if (!enabled || !auth || busy) return 'skip';
      busy = true;
      try {
        const rows = await api('/rest/v1/snapshots?select=data&limit=1', {}, await token());
        const remote = rows && rows[0] && rows[0].data, ls = local.savedAt || 0, rs = remote ? (remote.savedAt || 0) : -1;
        let res = 'same';
        if (remote && rs > ls) { clearTimeout(timer); replaceLocal(remote); res = 'pulled'; }   // отложенная отправка старой копии отменяется, иначе она затёрла бы облако
        else if (ls > rs) { await upload(local); res = 'pushed'; }
        dirty = false; st.msg = 'Синхронизировано в ' + new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
        return res;
      } catch (e) { st.msg = !auth ? 'Нужно войти заново' : why(e); return 'error'; }
      finally { busy = false; }
    },
    /* что сейчас лежит в облаке (данные или null) — нужно при входе, чтобы не затереть облако */
    async fetchRemote() { const rows = await api('/rest/v1/snapshots?select=data&limit=1', {}, await token()); return rows && rows[0] && rows[0].data || null; },
    /* отправить данные принудительно (после «Стереть всё») */
    async forcePush(data) { if (!enabled || !auth) return; try { await upload(data); } catch (e) {} },
    /* вызывается после каждого сохранения: отправка через 2 секунды тишины */
    schedule(getLocal, onDone) {
      if (!enabled || !auth) return;
      dirty = true; clearTimeout(timer);
      timer = setTimeout(async () => { try { await upload(getLocal()); dirty = false; st.msg = 'Синхронизировано в ' + new Date().toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'}); } catch (e) { st.msg = !auth ? 'Нужно войти заново' : why(e); } onDone && onDone(); }, 2000);
    },
    get dirty() { return dirty; }
  };
})();
