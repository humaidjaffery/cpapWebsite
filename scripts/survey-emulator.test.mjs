import { test } from 'node:test';
import assert from 'node:assert/strict';

const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8189';
const base = `http://${host}/v1/projects/demo-dreamseal-waitlist/databases/(default)/documents/waitlist/`;
const text = stringValue => ({ stringValue });
const time = () => ({ timestampValue: new Date().toISOString() });
const number = value => Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
const point = (x, y) => ({ mapValue: { fields: { x: number(x), y: number(y) } } });
const request = (id, fields, admin = false) => fetch(base + id, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(admin ? { Authorization: 'Bearer owner' } : {}) },
  body: JSON.stringify({ fields })
});

test('survey writes require final consent, reject bad fit, preserve legacy fields and deny reads', async () => {
  const id = 'emulator' + Date.now().toString().padStart(12, '0');
  const original = { emailOrPhone: text('flow@example.test'), timestamp: time(), userAgent: text('synthetic test') };
  assert.equal((await request(id, original)).status, 200);
  assert.equal((await request(id, { ...original, usedCpap: text('yes'), surveyCompletedAt: time() })).status, 403);
  const consent = { ...original, usedCpap: text('yes'), surveyCompletedAt: time(), healthDataConsentAt: time(), privacyPolicyVersion: text('2026-11-20') };
  const fit = { mapValue: { fields: { version: { integerValue: '1' }, center: point(0, 0), nose: point(32, -50), cheeks: point(66, 5), chin: point(46, 58) } } };
  assert.equal((await request(id, { ...consent, fitPreference: { mapValue: { fields: { ...fit.mapValue.fields, center: point(1, 0) } } } })).status, 403);
  assert.equal((await request(id, { ...consent, fitPreference: fit })).status, 200);
  const half = [[0, 33], [22, 15.5], [38, -5], [39, -29], [27, -49], [13, -55], [0, -56]].map(([x, y]) => point(x, y));
  const meshFit = (values) => ({ mapValue: { fields: { version: number(2), center: point(1.5, 36), half: { arrayValue: { values } } } } });
  assert.equal((await request(id, { ...consent, fitPreference: meshFit(half.slice(0, -1)) })).status, 403);
  assert.equal((await request(id, { ...consent, fitPreference: meshFit([point(1, 33), ...half.slice(1)]) })).status, 403);
  assert.equal((await request(id, { ...consent, fitPreference: meshFit(half) })).status, 200);
  assert.equal((await fetch(base + id)).status, 403);
  assert.equal((await request(id, { ...consent, emailOrPhone: text('changed@example.test') })).status, 403);
  const legacyId = id.slice(0, -1) + 'L';
  const legacy = { ...original, maskArtInterest: text('keep this historical answer'), emailStatus: text('sent'), unrelatedLegacyField: text('preserve') };
  assert.equal((await request(legacyId, legacy, true)).status, 200);
  assert.equal((await request(legacyId, { ...legacy, ...consent, fitPreference: fit })).status, 200);
  const saved = await (await fetch(base + legacyId, { headers: { Authorization: 'Bearer owner' } })).json();
  assert.equal(saved.fields.maskArtInterest.stringValue, 'keep this historical answer');
  assert.equal(saved.fields.unrelatedLegacyField.stringValue, 'preserve');
  assert.equal(saved.fields.emailStatus.stringValue, 'sent');
});
