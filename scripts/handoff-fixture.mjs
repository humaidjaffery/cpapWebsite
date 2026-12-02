// Synthetic, loopback-only QA service. Never deploy this server.
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const hash = token => createHash('sha256').update(token).digest('hex');
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PROJECT = 'demo-dreamseal-waitlist';
const PREVIEW_ORIGINS = ['http://127.0.0.1:4200', 'http://127.0.0.1:4287'];

export function fixtureServer({ now = Date.now, read = readFixture } = {}) {
  const tickets = new Map();
  const byWaitlist = new Map();
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const reply = (status, body) => { res.writeHead(status); res.end(JSON.stringify(body)); };
    if (req.method !== 'POST' || !['/api/waitlist-handoffs', '/api/waitlist-handoffs/redeem'].includes(req.url)) {
      reply(404, { error: 'not_found' }); return;
    }
    if (req.headers.origin && !PREVIEW_ORIGINS.includes(req.headers.origin)) {
      reply(403, { error: 'fixture_origin_only' }); return;
    }
    try {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 1024) { reply(413, { error: 'too_large' }); return; } }
      const body = JSON.parse(raw);
      for (const [key, ticket] of tickets) if (ticket.expiresAt <= now()) { tickets.delete(key); if (byWaitlist.get(ticket.waitlistId) === key) byWaitlist.delete(ticket.waitlistId); }
      if (req.url.endsWith('/redeem')) {
        if (req.headers.authorization !== 'Bearer dreamseal-synthetic-fixture') { reply(401, { error: 'fixture_auth_required' }); return; }
        if (!TOKEN.test(body.token)) { reply(400, { error: 'invalid_token' }); return; }
        const key = hash(body.token), ticket = tickets.get(key);
        if (!ticket) { reply(410, { error: 'expired_or_used' }); return; }
        tickets.delete(key); byWaitlist.delete(ticket.waitlistId);
        reply(200, { version: 1, fixture: true, waitlistId: ticket.waitlistId, survey: ticket.survey }); return;
      }
      if (req.headers['x-dreamseal-fixture'] !== 'synthetic-only') { reply(403, { error: 'synthetic_only' }); return; }
      if (!/^[A-Za-z0-9]{20}$/.test(body.waitlistId)) { reply(400, { error: 'invalid_reference' }); return; }
      const survey = await read(body.waitlistId);
      if (!survey?.emailOrPhone?.endsWith('@example.test') || survey.privacyPolicyVersion !== '2026-11-20' ||
          !survey.healthDataConsentAt || !survey.surveyCompletedAt) { reply(403, { error: 'completed_synthetic_survey_required' }); return; }
      const prior = byWaitlist.get(body.waitlistId); if (prior) tickets.delete(prior);
      if (tickets.size >= 1000) { reply(503, { error: 'fixture_full' }); return; }
      const token = randomBytes(32).toString('base64url'), expiresAt = now() + 600000, key = hash(token);
      tickets.set(key, { waitlistId: body.waitlistId, survey, expiresAt }); byWaitlist.set(body.waitlistId, key);
      reply(201, { token, expiresAt: new Date(expiresAt).toISOString() });
    } catch { reply(400, { error: 'invalid_request_or_emulator_unavailable' }); }
  });
}

async function readFixture(id) {
  const response = await fetch(`http://127.0.0.1:8189/v1/projects/${PROJECT}/databases/(default)/documents/waitlist/${id}`, {
    headers: { Authorization: 'Bearer owner' }
  });
  if (!response.ok) return null;
  function decode(value) {
    if (value.mapValue) return Object.fromEntries(Object.entries(value.mapValue.fields ?? {}).map(([key, field]) => [key, decode(field)]));
    if (value.arrayValue) return (value.arrayValue.values ?? []).map(decode);
    if (value.integerValue !== undefined) return Number(value.integerValue);
    if (value.doubleValue !== undefined) return value.doubleValue;
    return value.stringValue ?? value.timestampValue ?? null;
  }
  return decode({ mapValue: await response.json() });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fixtureServer().listen(8190, '127.0.0.1', () => console.log('Synthetic handoff fixture: http://127.0.0.1:8190'));
}
