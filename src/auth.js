import { json } from './util.js';

export function firebaseConfigured(env) {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_API_KEY);
}

async function firebaseUser(token, env) {
  let claims;
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    claims = JSON.parse(atob(part));
  } catch {
    return { error: json({ error: 'Invalid session.' }, 401) };
  }
  const project = env.FIREBASE_PROJECT_ID;
  if (!claims || claims.aud !== project || claims.iss !== 'https://securetoken.google.com/' + project ||
      typeof claims.sub !== 'string' || !claims.sub || !Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) {
    return { error: json({ error: 'Invalid session.' }, 401) };
  }
  // Firebase verifies the signature and token validity before returning an account.
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(env.FIREBASE_API_KEY), {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: token })
  });
  if (!response.ok) return { error: json({ error: 'Unable to verify session.' }, response.status >= 500 || response.status === 429 ? 503 : 401) };
  const { users } = await response.json();
  const user = users?.[0];
  if (user?.localId !== claims.sub || user.disabled || !user.emailVerified) {
    return { error: json({ error: 'Verify your email and sign in again.' }, 401) };
  }
  return { user: { id: user.localId, email: user.email }, token, provider: 'firebase' };
}

// Always resolve the user ID from a provider-verified token.
export async function requireUser(request, env) {
  const firebase = env.AUTH_PROVIDER === 'firebase';
  if (firebase ? !firebaseConfigured(env) : !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return { error: json({ error: 'Authentication is not configured.' }, 503) };
  }
  const token = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { error: json({error:'Sign in to continue.'},401) };
  if (firebase) return firebaseUser(token, env);
  const response = await fetch(env.SUPABASE_URL.replace(/\/$/,'') + '/auth/v1/user', {
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: 'Bearer ' + token }
  });
  if (!response.ok) return { error: json({error:'Session expired or invalid.'},401) };
  const user = await response.json();
  if (!user.id) return { error: json({error:'Invalid session.'},401) };
  return { user, token };
}
export function userHeaders(env, token, extra={}) {
  return {apikey:env.SUPABASE_ANON_KEY, authorization:'Bearer '+token, 'content-type':'application/json',...extra};
}
