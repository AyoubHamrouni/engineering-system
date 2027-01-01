import { verify } from './session.mjs';
export function handle(req, secret) {
  const user = verify(req.token, secret);
  return user ? { status: 200, body: `notes of ${user}` } : { status: 401, body: 'sign in' };
}
