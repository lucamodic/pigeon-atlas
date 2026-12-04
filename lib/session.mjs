import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';
export const MAX_AGE = 365 * 24 * 60 * 60;
export function safeEqual(a, b) {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}
function sign(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}
export function createSession(secret, username, password, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(now / 1000) + MAX_AGE, nonce: randomBytes(16).toString('hex'), account: sign(JSON.stringify([username, password]), secret) })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}
export function verifySession(token, secret, username, password, now = Date.now()) {
  try {
    if (typeof token !== 'string' || token.length > 2048) return false;
    const parts = token.split('.');
    if (parts.length !== 2 || !safeEqual(parts[1], sign(parts[0], secret))) return false;
    const data = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return Number.isInteger(data.exp) && data.exp > Math.floor(now / 1000) && typeof data.account === 'string' && safeEqual(data.account, sign(JSON.stringify([username, password]), secret));
  } catch { return false; }
}
