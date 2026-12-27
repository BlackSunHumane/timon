/**
 * The welcome as it is launched, on a witness CLI: what its mission is granted
 * for the preset, and what a reload, a dead mission and a skip make of it.
 */
import { createTestAccount } from '../tests/helpers/accounts.js';
import './test-home.js';
import { test, after, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import type { Dialect, NormalizedEvent } from './backends/types.js';

process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';
await import('../tests/helpers/paid-license.js');
const { witnessCli } = await import('../tests/helpers/witness-cli.js');
const WITNESS_CLI = witnessCli(tmpdir(), 'welcome-witness-cli');

const { upsertAgent, patchAgentConfig, killAgent, isRunning, loadConfig, missionToolRules, sendToAgent } = await import('./agent.js');
const { clearBackendCooldown } = await import('./backend-fallback.js');
const { getHost } = await import('./host/index.js');
const { dbApi } = await import('./db.js');
const { registerDialect, registerProfile } = await import('./backends/registry.js');
const { MAIN_AGENT_KEY } = await import('./main-agent.js');
const { TEAM_STATE_KEY } = await import('./onboarding-team-state.js');
const { forgetMainAgentAiChoice, mainAgentAiChosen } = await import('./onboarding-ai-choice.js');
const { mainAgentOnboardingPending, noteMainAgentAiChoice, skipMainAgent } = await import('./onboarding-main-agent.js');
const { SetupChatFailed, setupChatMission, startSetupChat, stopSetupChat } = await import('./onboarding-main-agent-chat.js');

const { seedBundledSkills } = await import('./skills.js');
seedBundledSkills();

/** What each launch was given: its backend, its grants, its mode and its first message. */
const launches: Array<{ backend: string | undefined; allowed: readonly string[]; mode: string | undefined; message: string }> = [];

type Result = { subtype: string; is_error: boolean; result?: string; error?: string; api_error_status?: number };
const OK: Result = { subtype: 'success', is_error: false, result: 'ok' };
const LIMIT: Result = { subtype: 'error', is_error: true, error: 'The free quota is used up', api_error_status: 429 };
/** How the first turn ends on a backend; the next one always meets the quota. */
const firstTurn = new Map<string, Result>();

const script = (first: Result): string => `
const out = (e) => console.log(JSON.stringify(e));
out({ type: 'system', payload: { subtype: 'init', session_id: 'welcome-session' } });
out({ type: 'result', payload: ${JSON.stringify(first)} });
process.stdin.on('data', () => out({ type: 'result', payload: ${JSON.stringify(LIMIT)} }));
`;

const dialect: Dialect = {
  defaultCmd: WITNESS_CLI, persistentProcess: true, finishMissionOnExit: false,
  sessionResumable: true, sessionStore: 'global', permissionModel: 'mcp-bridge', rateLimitReporting: 'none', hostedConnectors: false,
  async buildSpawn(opts) {
    const { backend } = opts.cfg;
    launches.push({ backend, allowed: [...(opts.cfg.allowed_tools ?? [])], mode: opts.cfg.permission_mode, message: opts.message });
    return { cmd: WITNESS_CLI, args: ['-e', script(firstTurn.get(backend ?? '') ?? OK)], cwd: opts.cfg.cwd, initialStdin: null };
  },
  writeUserInput(proc, text) { proc.stdin.write(`${text.replace(/\n/g, ' ')}\n`); },
  parseLine(line) { return [JSON.parse(line) as NormalizedEvent]; },
  extractSessionId(event) { const payload = event.payload as { session_id?: string }; return payload.session_id ?? null; },
};
const removeDialect = registerDialect('welcome-launch-test', 'welcome-launch', dialect);
const removeProfile = registerProfile('welcome-launch-test', {
  id: 'welcome-launch', dialect: 'welcome-launch', label: 'Welcome', vendor: 'Test', custom: true,
  defaultModel: 'witness', models: [{ slug: 'witness', label: 'Witness' }],
});
// The other CLI found on the machine, under the name the seeding order knows: the witness too, never the real one.
const removeOther = registerProfile('welcome-launch-test', {
  id: 'claude', dialect: 'welcome-launch', label: 'Other', vendor: 'Test', fallbackRank: 1,
  defaultModel: 'other', models: [{ slug: 'other', label: 'Other' }],
}, { trusted: true });

const AGENT = 'Nova';
upsertAgent({
  name: AGENT,
  system_prompt: 'You are a witness.',
  config: { backend: 'welcome-launch', cwd: tmpdir(), skills: [], mcp_servers: [], memory_scope: 'NONE', permission_mode: 'auto', role: 'orchestrator' },
});
dbApi.setSetting(MAIN_AGENT_KEY, AGENT);
dbApi.setSetting(TEAM_STATE_KEY, JSON.stringify({ status: 'pending' }));
const admin = createTestAccount(dbApi, { email: 'welcome@example.com', name: 'Camille', passwordHash: 'x', isSuperadmin: true });

after(() => {
  stopSetupChat({ source: 'test' });
  removeOther();
  removeProfile();
  removeDialect();
});

async function until(check: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + 5000;
  while (!check()) {
    if (Date.now() > deadline) assert.fail(`timed out waiting for: ${what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

const start = () => startSetupChat({ ownerUserId: admin.id, locale: 'fr' }, { firstTurnMs: 5_000 });
const PROJECT = ['mcp__timon__project_create', 'mcp__timon__project_demo_create'];

test('the welcome is launched with the tools of its preset, in the agent\'s own mode, and reopened by a reload', async () => {
  assert.equal(mainAgentOnboardingPending(), true);
  patchAgentConfig(AGENT, { directives: 'Onboarding preset: code\nYou pair on code.' });
  const first = await start();
  assert.equal(first.resumed, false);
  const launch = launches.at(-1)!;
  assert.match(launch.message, /Your one question/, 'the first turn is the skill, expanded');
  assert.match(launch.message, /Your preset is `code`/);
  assert.equal(launch.mode, 'auto', 'the welcome never widens the permission mode');
  for (const tool of PROJECT) assert.ok(launch.allowed.includes(tool), tool);
  assert.equal(launch.allowed.includes('WebSearch'), false);
  // Recorded on the mission, not on the agent: its other conversations keep their cards.
  assert.deepEqual(missionToolRules(first.missionId, AGENT).allowed.filter((t) => PROJECT.includes(t)), PROJECT);
  dbApi.createMission('welcome-plain', AGENT, 'hello', undefined, admin.id);
  assert.equal(missionToolRules('welcome-plain', AGENT).allowed.some((t) => PROJECT.includes(t)), false);

  const count = launches.length;
  const reload = await start();
  assert.deepEqual(reload, { missionId: first.missionId, agent: AGENT, resumed: true });
  assert.equal(launches.length, count, 'a reload launches nothing');
});

test('a dead welcome starts over, on the preset as it reads now', async () => {
  const dead = (await start()).missionId;
  killAgent(dead, { source: 'test' });
  await until(() => !isRunning(dead), 'the end of the mission');
  assert.equal(mainAgentOnboardingPending(), true, 'a dead mission does not answer the step');
  patchAgentConfig(AGENT, { directives: 'Onboarding preset: watch\nYou follow topics.' });
  const again = await start();
  assert.equal(again.resumed, false);
  assert.notEqual(again.missionId, dead);
  const launch = launches.at(-1)!;
  assert.ok(launch.allowed.includes('WebSearch'));
  assert.equal(launch.allowed.some((t) => PROJECT.includes(t)), false);
});

/** A main agent on the witness, no welcome open, `claude` the only other CLI found. */
async function fresh(t: TestContext, model: string | null | undefined, first: Result): Promise<void> {
  const open = dbApi.listRunningMissions().map((m) => m.id).filter(isRunning);
  stopSetupChat({ source: 'test' });
  await until(() => !open.some(isRunning), 'the end of the open welcomes');
  forgetMainAgentAiChoice();
  for (const backend of ['welcome-launch', 'claude']) clearBackendCooldown(backend);
  firstTurn.clear();
  firstTurn.set('welcome-launch', first);
  launches.length = 0;
  patchAgentConfig(AGENT, { backend: 'welcome-launch', model: model as string | undefined, permission_mode: 'acceptEdits' });
  const bin = getHost().bin.bind(getHost());
  t.mock.method(getHost(), 'bin', (name: string) => {
    if (name === 'claude' || name === WITNESS_CLI) return bin(WITNESS_CLI);
    throw new Error(`${name} not found`);
  });
}
const chosen = () => { const { backend, model, permission_mode: mode } = loadConfig(AGENT); return { backend, model, mode }; };
const ran = () => launches.map((l) => l.backend);

test('an AI the person chose is never replaced when its first turn fails, with or without a model', async (t) => {
  for (const model of ['witness', null]) {
    await fresh(t, model, LIMIT);
    noteMainAgentAiChoice(AGENT);
    const before = chosen();
    await assert.rejects(start(), (error: unknown) => {
      assert.ok(error instanceof SetupChatFailed);
      assert.deepEqual([error.ai, error.reason, error.cli], ['Welcome', 'limit', WITNESS_CLI]);
      return true;
    });
    assert.deepEqual(chosen(), before);
    // Trying again, the quota back: the same AI, the same model.
    clearBackendCooldown('welcome-launch');
    await until(() => !dbApi.listRunningMissions().some((m) => isRunning(m.id)), 'the end of the failed welcome');
    firstTurn.set('welcome-launch', OK);
    assert.equal((await start()).resumed, false);
    assert.deepEqual(chosen(), before);
    assert.deepEqual(ran(), ['welcome-launch', 'welcome-launch'], 'no other AI met the person');
  }
});

test('an agent seeded without a choice still falls back on another CLI of the machine', async (t) => {
  await fresh(t, undefined, { subtype: 'error', is_error: true, error: 'boom' });
  assert.equal((await start()).resumed, false);
  assert.deepEqual(ran(), ['welcome-launch', 'claude']);
  assert.equal(chosen().backend, 'claude');
});

test('a quota met later in the welcome does not move a chosen AI either, and moves one nobody chose', async (t) => {
  await fresh(t, 'witness', OK);
  const seeded = (await start()).missionId;
  await sendToAgent(seeded, 'hello');
  await until(() => ran().includes('claude'), 'the fallback of a conversation nobody chose an AI for');

  await fresh(t, 'witness', OK);
  noteMainAgentAiChoice(AGENT);
  const { missionId } = await start();
  await sendToAgent(missionId, 'hello');
  await until(() => !!dbApi.getBackendCooldown('welcome-launch'), 'the quota met');
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(ran(), ['welcome-launch']);
  assert.equal(dbApi.getMission(missionId)?.backend_override ?? null, null);
});

test('a skipped welcome closes the step: its mission may not finish it a second time, nor start another', async (t) => {
  await fresh(t, undefined, OK);
  noteMainAgentAiChoice(AGENT);
  const { missionId } = await start();
  assert.equal(setupChatMission(dbApi.getMission(missionId)).ok, true);
  skipMainAgent();
  assert.deepEqual(setupChatMission(dbApi.getMission(missionId)), { ok: false, reason: 'step_not_pending' });
  await assert.rejects(start(), /step_not_pending/);
  assert.equal(mainAgentAiChosen(), false, 'the conversation goes on as a plain one, fallbacks included');
  noteMainAgentAiChoice(AGENT);
  assert.equal(mainAgentAiChosen(), false, 'an AI set later, from the editor, is no onboarding choice');
});
