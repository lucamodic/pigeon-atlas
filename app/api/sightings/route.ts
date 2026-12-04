import { guard, json } from '@/lib/auth';
import { db } from '@/lib/db';
import { parseSighting } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export async function GET(req: Request) {
  const denied = await guard(req); if (denied) return denied;
  const url = new URL(req.url);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return json({ error: 'Página inválida.' }, 400);
  try {
    const { data, error } = await db().from('pigeon_sightings').select('*').order('observed_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 499);
    if (error) throw error;
    return json({ items: data, next: data.length === 500 ? offset + 500 : null });
  } catch { return json({ error: 'No se pudieron cargar los registros.' }, 503); }
}
export async function POST(req: Request) {
  const denied = await guard(req, true); if (denied) return denied;
  try {
    const parsed = parseSighting(await req.json());
    if (!parsed) return json({ error: 'Datos inválidos. Actualizá el GPS y revisá la cantidad.' }, 400);
    const client = db();
    const { error } = await client.from('pigeon_sightings').upsert(parsed, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    const result = await client.from('pigeon_sightings').select('*').eq('id', parsed.id).single();
    if (result.error) throw result.error;
    return json(result.data, 201);
  } catch { return json({ error: 'No se pudo confirmar el guardado. Reintentá sin cerrar el formulario.' }, 503); }
}
