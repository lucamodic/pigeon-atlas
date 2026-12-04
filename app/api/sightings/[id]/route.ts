import { guard, json } from '@/lib/auth';
import { db } from '@/lib/db';
import { parseDetails, validUuid } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, { params }: Context) {
  const denied = await guard(req, true); if (denied) return denied;
  const { id } = await params;
  if (!validUuid(id)) return json({ error: 'Registro inválido.' }, 400);
  try {
    const details = parseDetails(await req.json());
    if (!details) return json({ error: 'Datos inválidos.' }, 400);
    const { data, error } = await db().from('pigeon_sightings').update(details).eq('id', id).select('*').maybeSingle();
    if (error) throw error;
    return data ? json(data) : json({ error: 'Registro inexistente.' }, 404);
  } catch { return json({ error: 'No se pudo editar.' }, 503); }
}
export async function DELETE(req: Request, { params }: Context) {
  const denied = await guard(req, true); if (denied) return denied;
  const { id } = await params;
  if (!validUuid(id)) return json({ error: 'Registro inválido.' }, 400);
  try {
    const { error } = await db().from('pigeon_sightings').delete().eq('id', id);
    if (error) throw error;
    return json({ ok: true });
  } catch { return json({ error: 'No se pudo eliminar.' }, 503); }
}
