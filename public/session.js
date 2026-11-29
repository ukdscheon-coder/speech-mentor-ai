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
    const config = await configResponse.json();
    if (config.provider === 'firebase') return firebaseAuth(config, path, body);
    const { url, anonKey } = config;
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

  async function firebaseAuth(config, path, body) {
    const refreshing = path === 'token?grant_type=refresh_token';
    const signingUp = path === 'signup';
    const key = encodeURIComponent(config.apiKey);
    const endpoint = refreshing
      ? 'https://securetoken.googleapis.com/v1/token?key=' + key
      : 'https://identitytoolkit.googleapis.com/v1/accounts:' + (signingUp ? 'signUp' : 'signInWithPassword') + '?key=' + key;
    const response = await fetch(endpoint, refreshing ? {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: body.refresh_token })
    } : {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: body.email, password: body.password, returnSecureToken: true })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error('인증 요청에 실패했습니다. 로그인 정보와 이메일 인증 상태를 확인해 주세요.'), { status: response.status });
    if (signingUp) {
      const sent = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + key, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ requestType: 'VERIFY_EMAIL', idToken: data.idToken })
      });
      if (!sent.ok) throw new Error('계정은 생성됐으나 인증 메일을 보내지 못했습니다.');
      return {};
    }
    const token = data.idToken || data.id_token;
    const raw = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw), char => char.charCodeAt(0))));
    if (!claims.email_verified) throw new Error('이메일의 인증 링크를 먼저 열어 주세요.');
    return {
      provider: 'firebase',
      access_token: token,
      refresh_token: data.refreshToken || data.refresh_token,
      expires_at: claims.exp,
      user: { id: claims.sub, email: claims.email }
    };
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
    if (session?.access_token && session.provider !== 'firebase') await auth('logout?scope=local', undefined, session.access_token);
  }

  window.speechSession = { get, set, current, auth, request, signout };
})();
