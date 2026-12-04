import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, verifySession, MAX_AGE, safeEqual } from '../lib/session.mjs';
import { parseSighting, parseDetails } from '../lib/validation.mjs';
const secret = 'a'.repeat(48);
const now = 1700000000000;
const sample = { id: '86ad55f4-b1df-4993-a514-e3b925db103a', latitude: -34.6, longitude: -58.4, accuracy: 15, pigeon_count: 3, notes: ' hola ', observed_at: new Date(now).toISOString() };
test('session valid, expires, rejects tampering and credential changes', () => {
  const token = createSession(secret, 'u', 'p', now);
  assert.equal(verifySession(token, secret, 'u', 'p', now), true);
  assert.equal(verifySession(token, secret, 'u', 'p2', now), false);
  assert.equal(verifySession(token + 'x', secret, 'u', 'p', now), false);
  assert.equal(verifySession(token, secret, 'u', 'p', now + MAX_AGE * 1000), false);
  assert.equal(verifySession(token, 'b'.repeat(48), 'u', 'p', now), false);
  assert.equal(safeEqual('a', 'ab'), false);
});
test('sighting validates count, coordinate, timestamp, uuid and notes', () => {
  assert.equal(parseSighting(sample, now).notes, 'hola');
  for (const patch of [{ latitude: 91 }, { longitude: -181 }, { accuracy: -1 }, { pigeon_count: 0 }, { pigeon_count: 1.5 }, { notes: 'x'.repeat(501) }, { id: 'no' }, { observed_at: 'no' }]) assert.equal(parseSighting({ ...sample, ...patch }, now), null);
  assert.equal(parseDetails(null), null);
});
