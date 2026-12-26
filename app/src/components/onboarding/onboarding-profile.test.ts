import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agentViewFor, isOnboardingProfile, loadOnboardingProfile, ONBOARDING_PROFILE_PATH, ONBOARDING_PROFILES,
  resetOnboardingProfile,
} from './onboarding-profile';

type Call = { url: string; method: string; body: unknown };

function fakeDaemon(answer: (call: Call) => Response | Promise<Response>): { calls: Call[]; fetcher: (input: string, init?: RequestInit) => Promise<Response> } {
  const calls: Call[] = [];
  return {
    calls,
    fetcher: async (input, init) => {
      const call = { url: input, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined };
      calls.push(call);
      return answer(call);
    },
  };
}

test('the three profiles are the daemon\'s, and each opens its agent view', () => {
  assert.deepEqual([...ONBOARDING_PROFILES], ['developer', 'automation', 'beginner']);
  assert.equal(isOnboardingProfile('automation'), true);
  assert.equal(isOnboardingProfile('expert'), false);
  assert.equal(agentViewFor('developer'), 'sheet');
  assert.equal(agentViewFor('automation'), 'interview');
  assert.equal(agentViewFor('beginner'), 'templates');
  assert.equal(agentViewFor(null), 'templates', 'no profile: the simplest view');
});

test('a read asks the daemon once, whoever asks, and drops an unknown value', async () => {
  resetOnboardingProfile();
  const daemon = fakeDaemon(() => Response.json({ profile: 'developer', at: 1 }));
  const [a, b] = await Promise.all([loadOnboardingProfile(daemon.fetcher), loadOnboardingProfile(daemon.fetcher)]);
  assert.equal(a, 'developer');
  assert.equal(b, 'developer');
  assert.deepEqual(daemon.calls, [{ url: ONBOARDING_PROFILE_PATH, method: 'GET', body: undefined }]);
  resetOnboardingProfile();
  assert.equal(await loadOnboardingProfile(fakeDaemon(() => Response.json({ profile: 'wizard' })).fetcher), null);
});

test('a failed read is not final: the next read asks the daemon again', async () => {
  resetOnboardingProfile();
  const down = fakeDaemon(() => Response.json({ error: 'unreachable' }, { status: 502 }));
  await assert.rejects(loadOnboardingProfile(down.fetcher), /502/);
  const up = fakeDaemon(() => Response.json({ profile: 'developer', at: 1 }));
  assert.equal(await loadOnboardingProfile(up.fetcher), 'developer');
  assert.equal(up.calls.length, 1);
  resetOnboardingProfile();
});
