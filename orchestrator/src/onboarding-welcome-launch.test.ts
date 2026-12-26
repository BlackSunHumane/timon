/**
 * The welcome as it is launched, on a witness CLI: what its mission is granted
 * for the preset, and what a reload, a dead mission and a skip make of it.
 */
import { createTestAccount } from '../tests/helpers/accounts.js';
import './test-home.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import type { Dialect, NormalizedEvent } from './backends/types.js';

process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';
await import('../tests/helpers/paid-license.js');
const { witnessCli } = await import('../tests/helpers/witness-cli.js');
const WITNESS_CLI = witnessCli(tmpdir(), 'welcome-witness-cli');

const { upsertAgent, patchAgentConfig, killAgent, isRunning, missionToolRules } = await import('./agent.js');
const { dbApi } = await import('./db.js');
const { registerDialect, registerProfile } = await import('./backends/registry.js');
const { MAIN_AGENT_KEY } = await import('./main-agent.js');
const { TEAM_STATE_KEY } = await import('./onboarding-team-state.js');
const { mainAgentOnboardingPending, skipMainAgent } = await import('./onboarding-main-agent.js');
const { setupChatMission, startSetupChat, stopSetupChat } = await import('./onboarding-main-agent-chat.js');

const { seedBundledSkills } = await import('./skills.js');
seedBundledSkills();

/** What each launch was given: its grants, its mode and its first message. */
const launches: Array<{ allowed: readonly string[]; mode: string | undefined; message: string }> = [];

const SCRIPT = `
const out = (e) => console.log(JSON.stringify(e));
out({ type: 'system', payload: { subtype: 'init', session_id: 'welcome-session' } });
out({ type: 'result', payload: { subtype: 'success', is_error: false, result: 'ok' } });
process.stdin.resume();
`;

const dialect: Dialect = {
  defaultCmd: WITNESS_CLI, persistentProcess: true, finishMissionOnExit: false,
  sessionResumable: true, sessionStore: 'global', permissionModel: 'mcp-bridge', rateLimitReporting: 'none', hostedConnectors: false,
  async buildSpawn(opts) {
    launches.push({ allowed: [...(opts.cfg.allowed_tools ?? [])], mode: opts.cfg.permission_mode, message: opts.message });
    return { cmd: WITNESS_CLI, args: ['-e', SCRIPT], cwd: opts.cfg.cwd, initialStdin: null };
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

test('a skipped welcome closes the step: its mission may not finish it a second time, nor start another', async () => {
  const { missionId } = await start();
  assert.equal(setupChatMission(dbApi.getMission(missionId)).ok, true);
  skipMainAgent();
  assert.deepEqual(setupChatMission(dbApi.getMission(missionId)), { ok: false, reason: 'step_not_pending' });
  await assert.rejects(start(), /step_not_pending/);
});
