import 'server-only';
import { cookies } from 'next/headers';
import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { verifySession, createSession, MAX_AGE } from './session.mjs';
export const COOKIE = 'pigeon_session';
export function credentials() {
  const username = process.env.APP_USERNAME;
  const password = process.env.APP_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!username || !password || !secret || secret.length < 32) throw new Error('Invalid auth configuration');
  return { username, password, secret };
}
export async function authenticated() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const { secret, username, password } = credentials();
  return verifySession(token, secret, username, password);
}
export async function setSession() {
  const { secret, username, password } = credentials();
  (await cookies()).set(COOKIE, createSession(secret, username, password), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: MAX_AGE });
}
export async function clearSession() {
  (await cookies()).set(COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 });
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).host === new URL(req.url).host || new URL(origin).host === req.headers.get('host'); } catch { return false; }
}
export function attemptKey(req: Request) {
  const ip = (process.env.VERCEL ? req.headers.get('x-vercel-forwarded-for') : null)?.split(',')[0].trim() || 'local';
  return createHmac('sha256', credentials().secret).update(ip).digest('hex');
}
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
export async function guard(req: Request, write = false) {
  if (write && !sameOrigin(req)) return json({ error: 'Solicitud no permitida.' }, 403);
  if (!await authenticated()) return json({ error: 'La sesión expiró. Volvé a ingresar.' }, 401);
  return null;
}
