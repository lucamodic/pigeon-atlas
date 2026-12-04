import { clearSession, json, sameOrigin } from '@/lib/auth';
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'Solicitud no permitida.' }, 403);
  await clearSession();
  return json({ ok: true });
}
