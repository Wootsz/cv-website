// Checks the token that Cloudflare Access adds to a request after sign-in.
// The Worker always checks it itself, so the notes stay private on every
// address that reaches this Worker (also workers.dev), and if Access is
// missing or misconfigured nobody gets in.

let keyCache = { url: '', keys: [], fetched: 0 }; // Access's public keys, not request data

function fromBase64Url(text) {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
const parse = part => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));

async function findKey(team, kid) {
  const url = `${team}/cdn-cgi/access/certs`;
  const known = () => keyCache.url === url && keyCache.keys.find(k => k.kid === kid);
  const age = Date.now() - keyCache.fetched;
  // Keys rotate: refresh hourly, and for an unknown key at most once a minute.
  if (keyCache.url !== url || age > 3600e3 || (!known() && age > 60e3)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not fetch Access keys: ${res.status}`);
    keyCache = { url, keys: (await res.json()).keys, fetched: Date.now() };
  }
  return known();
}

export async function verifyAccessToken(token, team, audience) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header, payload, signature;
  try {
    header = parse(parts[0]);
    payload = parse(parts[1]);
    signature = fromBase64Url(parts[2]);
  } catch { return null; }
  if (header.alg !== 'RS256') return null;

  const now = Date.now() / 1000;
  if (payload.iss !== team || ![].concat(payload.aud).includes(audience)) return null;
  if (!(payload.exp > now) || payload.nbf > now + 60) return null;

  const jwk = await findKey(team, header.kid);
  if (!jwk) return null;
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, algorithm, false, ['verify']);
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  return await crypto.subtle.verify(algorithm, key, signature, signed) ? payload : null;
}

export async function isOwner(request, env) {
  // `npm run dev` has no Access in front of it. NOTES_DEV_OPEN is only set in .dev.vars.
  if (env.NOTES_DEV_OPEN === 'yes' && ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)) return true;
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return false;
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  return !!token && !!await verifyAccessToken(token, env.ACCESS_TEAM, env.ACCESS_AUD);
}
