import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureServer } from './handoff-fixture.mjs';

test('synthetic handoff is opaque, authenticated, short-lived, replaced on retry, and one-time', async () => {
  let time = Date.now();
  const survey = { emailOrPhone: 'fixture@example.test', privacyPolicyVersion: '2026-11-20', healthDataConsentAt: 'now', surveyCompletedAt: 'now' };
  const server = fixtureServer({ now: () => time, read: async () => survey });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const origin = `http://127.0.0.1:${server.address().port}/api/waitlist-handoffs`;
    const post = (path, body, headers = {}) => fetch(origin + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const issue = () => post('', { waitlistId: 'abcdefghijklmnopqrst' }, { 'X-DreamSeal-Fixture': 'synthetic-only', Origin: 'http://127.0.0.1:4200' });
    const redeem = token => post('/redeem', { token }, { Authorization: 'Bearer dreamseal-synthetic-fixture' });
    assert.equal((await post('', { waitlistId: 'abcdefghijklmnopqrst' })).status, 403);
    assert.equal((await post('', { waitlistId: 'abcdefghijklmnopqrst' }, { 'X-DreamSeal-Fixture': 'synthetic-only', Origin: 'https://example.test' })).status, 403);
    const first = await (await issue()).json();
    assert.match(first.token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(Date.parse(first.expiresAt) - time, 600000);
    assert.equal((await post('/redeem', { token: first.token })).status, 401);
    const second = await (await issue()).json();
    assert.equal((await redeem(first.token)).status, 410);
    const response = await redeem(second.token);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).survey, survey);
    assert.equal((await redeem(second.token)).status, 410);
    const third = await (await issue()).json(); time += 600001;
    assert.equal((await redeem(third.token)).status, 410);
    survey.emailOrPhone = 'real@example.com';
    assert.equal((await issue()).status, 403);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
