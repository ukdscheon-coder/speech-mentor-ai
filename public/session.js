(() => {
  const key = 'speech_session';
  let pendingRefresh;

  function get() {
    try {
      return JSON.parse(sessionStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function set(session) {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  }

  async function auth(path, body, token) {
    const configResponse = await fetch('/api/auth-config');
    if (!configResponse.ok) throw new Error('인증 서비스에 연결할 수 없습니다.');
    const { url, anonKey } = await configResponse.json();
    const headers = { apikey: anonKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(url.replace(/\/$/, '') + '/auth/v1/' + path, {
      method: 'POST', headers, body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw Object.assign(new Error(data.msg || data.error_description || '인증 요청에 실패했습니다.'), {
        status: response.status
      });
    }
    return data;
  }

  async function current() {
    const session = get();
    if (!session?.access_token) return null;
    if (!(Date.now() / 1000 >= Number(session.expires_at) - 60)) return session;
    if (!session.refresh_token) {
      set(null);
      return null;
    }
    pendingRefresh ||= auth('token?grant_type=refresh_token', { refresh_token: session.refresh_token })
      .then(next => {
        if (get()?.refresh_token !== session.refresh_token) return get();
        set(next);
        return next;
      })
      .catch(error => {
        if ((error.status === 400 || error.status === 401) && get()?.refresh_token === session.refresh_token) set(null);
        throw error;
      })
      .finally(() => { pendingRefresh = null; });
    return pendingRefresh;
  }

  async function request(path, options = {}) {
    const session = await current();
    if (!session) throw new Error('로그인 후 이용해 주세요.');
    const headers = new Headers(options.headers);
    headers.set('Authorization', 'Bearer ' + session.access_token);
    if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
    const response = await fetch(path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '요청에 실패했습니다.');
    return data;
  }

  async function signout() {
    const session = get();
    set(null);
    if (session?.access_token) await auth('logout?scope=local', undefined, session.access_token);
  }

  window.speechSession = { get, set, current, auth, request, signout };
})();
