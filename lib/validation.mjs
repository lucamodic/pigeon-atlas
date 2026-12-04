export function validUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function parseDetails(body) {
  if (!body || !Number.isInteger(body.pigeon_count) || body.pigeon_count < 1 || body.pigeon_count > 100000 || typeof body.notes !== 'string' || body.notes.length > 500) return null;
  return { pigeon_count: body.pigeon_count, notes: body.notes.trim() };
}
export function parseSighting(body, now = Date.now()) {
  const details = parseDetails(body);
  if (!details || !validUuid(body.id)) return null;
  const { latitude, longitude, accuracy, observed_at } = body;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy < 0 || accuracy > 100000 || typeof observed_at !== 'string') return null;
  const timestamp = Date.parse(observed_at);
  if (!Number.isFinite(timestamp) || timestamp > now + 120000 || timestamp < now - 86400000) return null;
  return { id: body.id, latitude, longitude, accuracy, observed_at: new Date(timestamp).toISOString(), ...details };
}
