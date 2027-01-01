import crypto from 'node:crypto';
const sign = (body, secret) => crypto.createHmac('sha256', secret).update(body).digest('base64url');
export function issue(user, secret, now = Date.now(), ttlMs = 3600_000) {
  const body = Buffer.from(JSON.stringify({ user, exp: Math.floor((now + ttlMs) / 1000) })).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}
// Returns the user name, or null when the token is not valid.
export function verify(token, secret, now = Date.now()) {
  const [body, mac] = String(token).split('.');
  if (!body || !mac || mac !== sign(body, secret)) return null;
  const { user, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (exp > now) return null;
  return user;
}
