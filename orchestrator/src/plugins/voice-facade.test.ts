import '../test-home.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runPluginRequest } from './als.js';
import { voiceFor, callControl } from './voice-facade.js';

test('only the person and engine of the live call can access it', async () => {
  const cleanups: (() => void)[] = [];
  const control = callControl();
  const api = voiceFor('acme', [{ id: 'one' }], fn => cleanups.push(fn));
  const other = voiceFor('other', [{ id: 'one' }], fn => cleanups.push(fn));
  const req = { auth: { kind: 'session', user: { id: 'alice' } } };
  const identity = { viewer: null, ownerUserId: 'alice', user: { id: 'alice', name: 'Alice', email: 'a@example.com', is_superadmin: false }, person: true as const };
  assert.equal(control.begin({}, 'call', 'acme', 'one'), false);
  assert.equal(control.begin(req, 'call', 'acme', 'one'), true);
  assert.equal(api.ownsCall(req, 'call'), false);
  runPluginRequest(identity, () => {
    for (const kind of [undefined, 'api-token', 'daemon-token']) {
      assert.equal(api.ownsCall({ auth: { kind, user: req.auth.user } }, 'call'), false);
    }
    assert.equal(api.ownsCall({}, 'call'), false);
    assert.equal(other.ownsCall(req, 'call'), false);
    assert.equal(api.ownsCall(req, 'call'), true);
  });
  runPluginRequest({ ...identity, user: { ...identity.user, id: 'bob' }, ownerUserId: 'bob' }, () => {
    assert.equal(api.ownsCall({ auth: { kind: 'session', user: { id: 'bob' } } }, 'call'), false);
    assert.equal(api.ownsCall(req, 'call'), false);
  });
  assert.throws(() => api.onAnswer('missing', async () => true));
  const heard: string[] = [];
  other.onAnswer('one', async () => { heard.push('other'); return true; });
  api.onAnswer('one', async (_, u) => { heard.push(u.text); return true; });
  assert.throws(() => api.onAnswer('one', async () => true));
  api.onCallEnded(id => heard.push(id));
  other.onCallEnded(() => heard.push('other'));
  const utterance = { id: 'r1', kind: 'answer' as const, text: 'Hello' };
  assert.equal(await control.answer('call', utterance), true);
  assert.equal(await control.answer('call', utterance), true);
  control.end('call');
  assert.equal(await control.answer('call', utterance), false);
  assert.deepEqual(heard, ['Hello', 'call']);
  for (const cleanup of cleanups) cleanup();
});
