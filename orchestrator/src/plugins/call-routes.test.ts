/**
 * What the `call` package serves: a spoken turn is written only into a mission
 * the caller may talk to. Isolated TIMON_HOME, witness on 127.0.0.1:0.
 */
import { createTestAccount } from '../../tests/helpers/accounts.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.TIMON_HOME = mkdtempSync(join(tmpdir(), 'timon-call-'));
await import('../../tests/helpers/paid-license.js');
process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';

const { createDaemonAuthMiddleware } = await import('../plugins-bundled/http/auth.js');
const { registerRoutes: registerUserRoutes } = await import('../plugins-bundled/users/routes.js');
const { registerRoutes } = await import('../../../plugins/call/src/routes.js');
const { setSetting } = await import('../settings.js');
const { SESSION_COOKIE } = await import('../users/session.js');
const { dbApi } = await import('../db.js');
const { hashPassword } = await import('../users/password.js');
const { useTimon } = await import('../../../plugins/call/src/timon.js');
const { systemApi } = await import('../../tests/helpers/system-api.js');
useTimon(await systemApi('call'));

const TOKEN = 'witness-daemon-token';

const app = express();
app.use(createDaemonAuthMiddleware({ token: TOKEN, required: true }));
app.use(express.json());
registerUserRoutes(app, { setupPolicy: 'free' });
registerRoutes(app);

const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const { port } = server.address() as AddressInfo;
const base = `http://127.0.0.1:${port}`;
test.after(() => { server.close(); });

async function call(method: string, path: string, opts: { body?: unknown; cookie?: string; bearer?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.cookie) headers.cookie = `${SESSION_COOKIE}=${encodeURIComponent(opts.cookie)}`;
  if (opts.bearer) headers.authorization = `Bearer ${opts.bearer}`;
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
  });
  const text = await res.text();
  return { status: res.status, text, json: text.startsWith('{') ? JSON.parse(text) as Record<string, unknown> : null, res };
}

function sessionCookie(res: Response): string {
  const line = res.headers.getSetCookie().find((l) => l.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(line);
  return decodeURIComponent(line.split(';')[0]!.slice(SESSION_COOKIE.length + 1));
}

const setup = await call('POST', '/api/auth/setup', {
  body: { email: 'admin@example.com', name: 'Admin', password: 'admin-secret' },
});
assert.equal(setup.status, 201);
const admin = sessionCookie(setup.res);

test('a spoken turn is written into the mission history, without waking its agent', async () => {
  const me = dbApi.getUserByEmail('admin@example.com')!;
  const missionId = 'mission-voice-1';
  dbApi.createMission(missionId, 'demo.agent', 'voice mission', undefined, me.id);
  const body = { role: 'user', text: '  Où en est le build ?  ', startMs: 1000, endMs: 2400, clientId: 'v_1' }; // french-ok: a spoken sample

  assert.deepEqual(setSetting('TIMON_GPT_LIVE_ENABLED', '1'), { ok: true });
  assert.equal((await call('POST', `/api/missions/${missionId}/voice-transcript`, { body })).status, 401);
  assert.equal((await call('POST', '/api/missions/nope/voice-transcript', { cookie: admin, body })).status, 404);
  assert.equal((await call('POST', `/api/missions/${missionId}/voice-transcript`, { cookie: admin, body: { role: 'user', text: '   ' } })).status, 400);
  assert.equal((await call('POST', `/api/missions/${missionId}/voice-transcript`, { cookie: admin, body: { role: 'agent', text: 'x' } })).status, 400);
  assert.equal(dbApi.listEvents(missionId).length, 0);

  const ok = await call('POST', `/api/missions/${missionId}/voice-transcript`, { cookie: admin, body });
  assert.equal(ok.status, 201);
  const events = dbApi.listEvents(missionId);
  assert.equal(events.length, 1);
  assert.equal(events[0]!.type, 'voice_transcript');
  assert.deepEqual(JSON.parse(events[0]!.payload), {
    type: 'voice_transcript', role: 'user', text: 'Où en est le build ?', start_ms: 1000, end_ms: 2400, client_id: 'v_1', // french-ok: a spoken sample
  });
});

test('a voice turn reading out the agent answer is journaled with its relay mark', async () => {
  const me = dbApi.getUserByEmail('admin@example.com')!;
  const missionId = 'mission-voice-relay';
  dbApi.createMission(missionId, 'demo.agent', 'voice mission', undefined, me.id);
  const url = `/api/missions/${missionId}/voice-transcript`;

  assert.equal((await call('POST', url, { body: { role: 'voice', text: 'Done.', relay: true } })).status, 401);
  assert.equal((await call('POST', url, { cookie: admin, body: { role: 'voice', text: 'Done.', relay: 'yes' } })).status, 400);
  assert.equal(dbApi.listEvents(missionId).length, 0);

  assert.equal((await call('POST', url, { cookie: admin, body: { role: 'voice', text: 'Done.', relay: true } })).status, 201);
  // Only GPT-Live can read an answer out: a user turn never carries the mark.
  assert.equal((await call('POST', url, { cookie: admin, body: { role: 'user', text: 'Thanks', relay: true } })).status, 201);
  const [voice, user] = dbApi.listEvents(missionId).map((event) => JSON.parse(event.payload) as { relay?: unknown });
  assert.equal(voice!.relay, true);
  assert.equal(user!.relay, undefined);
});

test('a signed-in user without the right to talk to missions is refused and writes nothing', async () => {
  const missionId = 'mission-voice-2';
  dbApi.createMission(missionId, 'demo.agent', 'someone else');
  createTestAccount(dbApi, { email: 'ada@example.com', name: 'Ada', passwordHash: await hashPassword('ada-secret'), isSuperadmin: false });
  const login = await call('POST', '/api/auth/login', { body: { email: 'ada@example.com', password: 'ada-secret' } });
  assert.equal(login.status, 200);
  const ada = sessionCookie(login.res);
  const res = await call('POST', `/api/missions/${missionId}/voice-transcript`, { cookie: ada, body: { role: 'voice', text: 'hello' } });
  assert.ok(res.status === 403 || res.status === 404, `got ${res.status}`);
  assert.equal(dbApi.listEvents(missionId).length, 0);
});
