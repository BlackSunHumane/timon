/**
 * `/api/plugins/gpt-live/*`: only a signed-in person holding `missions:spawn`,
 * and only the owner of a call drives it. Temporary home, a fake app-server.
 */
import { createTestAccount, grantTestPermissions } from '../../tests/helpers/accounts.js';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.TIMON_HOME = mkdtempSync(join(tmpdir(), 'timon-voice-routes-'));
await import('../../tests/helpers/paid-license.js');
process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';

const { createDaemonAuthMiddleware } = await import('../plugins-bundled/http/auth.js');
const { registerRoutes: registerUserRoutes } = await import('../plugins-bundled/users/routes.js');
const { createCodexVoice } = await import('../../../plugins/gpt-live/src/codex/calls.js');
const { codexAuthFile } = await import('../../../plugins/gpt-live/src/codex/home.js');
const { registerRoutes } = await import('../../../plugins/gpt-live/src/routes.js');
const { invalidateSettingsCache, resolve, retiredSettingsInUse, setSetting } = await import('../settings.js');
const { issueMissionApiToken } = await import('../users/api-tokens.js');
const { SESSION_COOKIE } = await import('../users/session.js');
const { dbApi } = await import('../db.js');
const { hashPassword } = await import('../users/password.js');
const { useTimon } = await import('../../../plugins/gpt-live/src/timon.js');
const { systemApi } = await import('../../tests/helpers/system-api.js');
const { identityFromRequest, runPluginRequest } = await import('./als.js');
const { callControl, voiceFor } = await import('./voice-facade.js');
useTimon(await systemApi('gpt-live'));

const TOKEN = 'witness-daemon-token';
const FAKE = fileURLToPath(new URL('../../tests/fixtures/fake-app-server.mjs', import.meta.url));

const dir = mkdtempSync(join(tmpdir(), 'voice-routes-'));
// The CLI's own sign-in, as the product resolves it: never the real `~/.codex`.
process.env.CODEX_AUTH_DIR = dir;
writeFileSync(join(dir, 'auth.json'), JSON.stringify({ tokens: { access_token: 'x' } }));
let spawned = 0;
let cliVersion: string | null = 'codex-cli 0.179.0';
const voice = createCodexVoice({
  launcher: {
    version: async () => cliVersion,
    spawn: (_args, options) => {
      spawned += 1;
      return spawn(process.execPath, [FAKE, 'ok', join(dir, 'log.jsonl')], { ...options, stdio: ['pipe', 'pipe', 'pipe'] });
    },
  },
  authFile: codexAuthFile,
  homeRoot: join(dir, 'runs'),
  limits: { pollWaitMs: 50 },
});
// As `apply` wires it.
const host = voiceFor('gpt-live', [{ id: 'gpt-live' }], () => {});
host.onAnswer('gpt-live', voice.say);
host.onCallEnded(voice.release);
/** The call package's own hold on the calls. */
const control = callControl();

const app = express();
app.use(createDaemonAuthMiddleware({ token: TOKEN, required: true }));
app.use(express.json());
registerUserRoutes(app, { setupPolicy: 'free' });
const engine = express.Router();
engine.use((req, _res, next) => { runPluginRequest(identityFromRequest(req), next); });
registerRoutes(engine, voice, host.ownsCall);
// Stands for `POST /api/call`: a call exists before its engine is asked anything.
engine.post('/begin/:id', (req, res) => {
  res.json({ begun: control.begin(req, req.params.id, 'gpt-live', 'gpt-live') });
});
const ROOT = '/api/plugins/gpt-live';
app.use(ROOT, engine);

const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const { port } = server.address() as AddressInfo;
test.after(async () => { server.close(); await voice.dispose(); });

async function call(method: string, path: string, opts: { body?: unknown; cookie?: string; bearer?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.cookie) headers.cookie = `${SESSION_COOKIE}=${encodeURIComponent(opts.cookie)}`;
  if (opts.bearer) headers.authorization = `Bearer ${opts.bearer}`;
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method, headers, ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) as Record<string, unknown> : null, res };
}

function sessionCookie(res: Response): string {
  const line = res.headers.getSetCookie().find((l) => l.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(line);
  return decodeURIComponent(line.split(';')[0]!.slice(SESSION_COOKIE.length + 1));
}

async function account(email: string, isSuperadmin: boolean): Promise<{ id: string; cookie: string }> {
  const user = createTestAccount(dbApi, { email, name: email, passwordHash: await hashPassword('a-long-secret'), isSuperadmin });
  const login = await call('POST', '/api/auth/login', { body: { email, password: 'a-long-secret' } });
  assert.equal(login.status, 200);
  return { id: user.id, cookie: sessionCookie(login.res) };
}

/** A call begun by the call package for the holder of `cookie`: its address on the engine. */
async function begun(cookie: string, last: number): Promise<{ id: string; url: string }> {
  const id = `00000000-0000-4000-8000-${String(last).padStart(12, '0')}`;
  assert.equal((await call('POST', `${ROOT}/begin/${id}`, { cookie })).json?.begun, true);
  return { id, url: `${ROOT}/calls/${id}` };
}

const setup = await call('POST', '/api/auth/setup', {
  body: { email: 'admin@example.com', name: 'Admin', password: 'admin-secret' },
});
assert.equal(setup.status, 201);
const admin = sessionCookie(setup.res);
const ada = await account('ada@example.com', false);
const mute = await account('mute@example.com', false);
grantTestPermissions(dbApi, ada.id, ['missions:spawn']);
grantTestPermissions(dbApi, mute.id, ['missions:spawn', '-missions:spawn']);

const OFFER = { sdp: 'v=0 offer' };
const said = (): string[] => readFileSync(join(dir, 'log.jsonl'), 'utf8').split('\n').filter((line) => line.includes('"thread/realtime/appendSpeech"'));

test('an anonymous caller, the daemon token, an agent and a user without the right are refused everywhere', async () => {
  // An agent of someone who may call: it is not that person.
  dbApi.createMission('ada-agent-mission', 'demo.agent', 'voice', undefined, ada.id);
  const agent = issueMissionApiToken('ada-agent-mission');
  const url = `${ROOT}/calls/00000000-0000-4000-8000-000000000000`;
  for (const [method, path, body] of [
    ['GET', `${ROOT}/status`], ['POST', url, OFFER], ['GET', `${url}/events`], ['POST', `${url}/say`, { text: 'x', kind: 'answer' }], ['DELETE', url],
  ] as Array<[string, string, unknown?]>) {
    assert.equal((await call(method, path, { body })).status, 401, `${method} ${path}`);
    assert.equal((await call(method, path, { body, bearer: TOKEN })).status, 403, `${method} ${path}`);
    assert.equal((await call(method, path, { body, bearer: agent })).status, 403, `${method} ${path}`);
    assert.equal((await call(method, path, { body, cookie: mute.cookie })).status, 403, `${method} ${path}`);
  }
  assert.equal(spawned, 0);
});

test('a call needs the engine on, an offer and a bounded history', async () => {
  const { id, url } = await begun(admin, 1);
  const start = (body: unknown) => call('POST', url, { cookie: admin, body });
  assert.equal((await start(OFFER)).json?.code, 'gpt_live_disabled');
  assert.equal((await call('GET', `${ROOT}/status`, { cookie: admin })).json?.enabled, false);
  assert.deepEqual(setSetting('TIMON_GPT_LIVE_ENABLED', '1'), { ok: true });
  const tooMany = Array.from({ length: 41 }, () => ({ role: 'user', text: 'x' }));
  for (const wrong of [{}, { ...OFFER, history: tooMany }, { ...OFFER, history: [{ role: 'system', text: 'x' }] }]) {
    assert.equal((await start(wrong)).status, 400);
  }
  assert.equal(spawned, 0);
  assert.deepEqual((await call('GET', `${ROOT}/status`, { cookie: admin })).json,
    { state: 'ready', version: '0.179.0', required: '0.179.0', enabled: true, pace: 'normal' });
  control.end(id);
});

// Someone who used the voice with an API key, before it was withdrawn.
test('a stored choice of connection is ignored, and without the Codex CLI the call says what is missing', async () => {
  dbApi.setSetting('TIMON_GPT_LIVE_SOURCE', 'api_key');
  invalidateSettingsCache();
  assert.equal(resolve('TIMON_GPT_LIVE_SOURCE'), undefined);
  assert.deepEqual(retiredSettingsInUse(), []);
  const { id, url } = await begun(admin, 2);
  cliVersion = null;
  const res = await call('POST', url, { cookie: admin, body: OFFER });
  cliVersion = 'codex-cli 0.179.0';
  assert.deepEqual([res.status, res.json?.code], [409, 'gpt_live_codex_cli_missing']);
  assert.equal(spawned, 0);
  control.end(id);
});

test('the engine speaks for a call of the call package, for its owner alone and until it is over', async () => {
  assert.deepEqual(setSetting('TIMON_GPT_LIVE_PACE', 'fast'), { ok: true });
  const by = (cookie: string) => (method: string, path: string, body?: unknown) => call(method, path, { cookie, body });
  const byAda = by(ada.cookie);
  const none = await byAda('POST', `${ROOT}/calls/00000000-0000-4000-8000-000000000003`, OFFER);
  assert.deepEqual([none.status, none.json?.code], [404, 'gpt_live_codex_call_not_found'], 'no such call');
  assert.equal((await byAda('GET', `${ROOT}/calls/not-an-id/events`)).status, 404);

  const { id, url } = await begun(ada.cookie, 3);
  // The administrator included.
  for (const [method, path, body] of [
    ['POST', url, OFFER], ['GET', `${url}/events`], ['POST', `${url}/say`, { text: 'x', kind: 'answer' }], ['DELETE', url],
  ] as Array<[string, string, unknown?]>) {
    assert.equal((await by(admin)(method, path, body)).status, 404, `${method} ${path}`);
  }
  assert.equal(spawned, 0);
  const started = await byAda('POST', url, OFFER);
  assert.deepEqual([started.status, started.json], [201, { sdp: 'v=0 answer to v=0 offer' }]);
  const opening = readFileSync(join(dir, 'log.jsonl'), 'utf8').split('\n').find((line) => line.includes('"thread/realtime/start"'));
  assert.match(opening ?? '', /Speaking pace: fast/);
  assert.match(opening ?? '', /a voice provided by OpenAI through Codex/);
  assert.deepEqual((await byAda('GET', `${url}/events?after=0`)).json, { events: [], ended: null });
  assert.equal((await byAda('GET', `${url}/events?after=-1`)).status, 400);

  assert.equal(await control.answer(id, { id: 'r1', kind: 'answer', text: 'From the daemon.' }), true);
  assert.equal((await byAda('POST', `${url}/say`, { text: 'From the page.', kind: 'answer' })).status, 204);
  assert.equal((await byAda('POST', `${url}/say`, { text: 'x', kind: 'shout' })).status, 400);
  assert.equal(said().length, 2);

  control.end(id);
  await voice.settled();
  assert.equal((await byAda('GET', `${url}/events`)).status, 404);
  assert.equal(await control.answer(id, { id: 'r2', kind: 'answer', text: 'Too late.' }), false);
});

test('the page that hangs up ends the session at once', async () => {
  const { id, url } = await begun(ada.cookie, 4);
  assert.equal((await call('POST', url, { cookie: ada.cookie, body: OFFER })).status, 201);
  assert.equal((await call('DELETE', url, { cookie: ada.cookie })).status, 204);
  await voice.settled();
  assert.deepEqual((await call('GET', `${url}/events`, { cookie: ada.cookie })).json, { events: [], ended: { error: null } });
  control.end(id);
});
