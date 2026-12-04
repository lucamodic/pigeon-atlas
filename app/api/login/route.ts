import { attemptKey, credentials, json, sameOrigin, setSession } from '@/lib/auth';
import { safeEqual } from '@/lib/session.mjs';
import { db } from '@/lib/db';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'Solicitud no permitida.' }, 403);
  try {
    const body = await req.json();
    if (typeof body?.username !== 'string' || typeof body?.password !== 'string' || body.username.length > 256 || body.password.length > 1024) return json({ error: 'Credenciales inválidas.' }, 400);
    const key = attemptKey(req);
    const client = db();
    const { data: allowed, error } = await client.rpc('pigeon_login_attempt', { p_key: key });
    if (error) throw error;
    if (!allowed) return json({ error: 'Demasiados intentos. Probá en 15 minutos.' }, 429);
    const c = credentials();
    const correctUser = safeEqual(body.username, c.username);
    const correctPassword = safeEqual(body.password, c.password);
    if (!correctUser || !correctPassword) return json({ error: 'Usuario o contraseña incorrectos.' }, 401);
    await client.from('pigeon_login_limits').delete().eq('key', key);
    await setSession();
    return json({ ok: true });
  } catch { return json({ error: 'No se pudo iniciar sesión. Revisá la configuración del servidor.' }, 503); }
}
