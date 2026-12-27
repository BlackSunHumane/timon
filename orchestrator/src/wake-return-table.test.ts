/**
 * One return per delegated job, as a table (the rule is in `mission-wait.ts`):
 * who opened the turn x what the mission awaits x how that settles x what
 * happens meanwhile. Every row runs through `startWake` and the real launch,
 * send, steer, reap and boot paths, with a fake CLI.
 *
 * The rows of one test move together, phase by phase: a delivery waits for the
 * 1 s wake debounce, and a reap or a restart is an event of the whole daemon.
 *
 * `npm test -- src/wake-return-table.test.ts`
 */
import './test-home.js';
import '../tests/helpers/paid-license.js';
import '../tests/helpers/no-load-gate.js';
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { randomUUID } from 'node:crypto';

process.env.TIMON_WAKE_PAIR_MAX_MESSAGES = '1000';
process.env.TIMON_HARD_MAX_LIVE_MISSIONS = '500';
const { emit, exitWith, finishTurn, LIVE, ONE_SHOT, until } = await import('../tests/helpers/fake-cli.js');
const {
  isRunning, killAgent, killRunningForAgent, reapStaleMissions, respawnWithResume, sendToAgent, spawnAgent, steerMission,
  sweepZombieMissions, upsertAgent,
} = await import('./agent.js');
const { sendAgentMessage } = await import('./agent-messages.js');
const { bus } = await import('./bus.js');
const { db, dbApi } = await import('./db.js');
const { stopScope } = await import('./scope-stop.js');
const { handleMissionTurnComplete, startWake } = await import('./wake.js');

const PILOT = 'rt.main';
const PROJECT = 'rt.project';
const PEER = 'rt.peer';
const STOPPED = 'rt.stopped';
for (const name of [PILOT, PROJECT, PEER, STOPPED]) {
  upsertAgent({ name, system_prompt: 'Test agent.',
    config: { cwd: process.env.TIMON_HOME, backend: ONE_SHOT, skills: [], mcp_servers: [], memory_scope: 'NONE' } });
}

let stop = startWake();
const emptyInboxes = () => dbApi.expirePendingMessages(
  db.prepare("SELECT id FROM agent_messages WHERE status = 'pending'").pluck().all() as string[]);
after(() => { emptyInboxes(); stop(); });

const HOUR = 3_600_000;
const PRIVATE = 'Private answer.';
const settled = () => new Promise<void>((resolve) => setImmediate(resolve));

type Report = { status: string; final_text: string | null };
const reportsOf = (id: string): Report[] => (db.prepare(
  "SELECT payload FROM agent_messages WHERE from_mission = ? AND to_agent = ? AND kind = 'notification' ORDER BY rowid",
).pluck().all(id, PILOT) as string[]).map((payload) => JSON.parse(payload) as Report);

// The pilot stays in a turn of its own: what it receives waits in its inbox.
// Each test has its own, with an empty inbox.
let pilot = '';
beforeEach(async (t) => {
  if (!t.name.startsWith('[')) {
    if (pilot) killAgent(pilot, { source: 'test' });
    emptyInboxes();
    pilot = await spawnAgent(PILOT, 'Delegate everything.', undefined, { backendOverride: LIVE, explicitResume: null });
  }
});

async function project(backendOverride = ONE_SHOT, agent = PROJECT, parent = pilot, parentAgent = PILOT): Promise<string> {
  const id = await spawnAgent(agent, 'Organize the work.', {
    channel: 'agent', meta: { parent_agent: parentAgent, parent_mission_id: parent },
  }, { parentMissionId: parent, explicitResume: null, backendOverride });
  emit(id, { type: 'system', payload: { subtype: 'init', session_id: randomUUID() } });
  await until(() => !!dbApi.getMission(id)?.session_id, 'the session');
  return id;
}

/** A person writes in the mission, alive or not, as the chat does. */
async function personWrites(id: string): Promise<void> {
  if (await sendToAgent(id, 'Private question') !== 'delivered') {
    assert.equal(await respawnWithResume(id, 'Private question'), true);
  }
}

const task = (creatorMissionId: string, agent: string): string => {
  const id = randomUUID();
  dbApi.createTask(id, 'Subtask', agent, { creatorMissionId });
  return id;
};
const received = (id: string): string[] => db.prepare(
  "SELECT id FROM agent_messages WHERE to_mission = ? AND status = 'pending'").pluck().all(id) as string[];

type Opener = 'pilot' | 'person' | 'person during the pilot turn' | 'pilot during a person turn';
type Awaited = 'nothing' | 'task' | 'child' | 'request';
type Settles = 'message' | 'silently' | 'read during a person turn' | 'silently during a person turn' | '-';
type Meanwhile = 'nothing' | 'idle reap' | 'restart' | 'crash';
type Row = {
  opener: Opener; awaited: Awaited; settles: Settles; expected: 0 | 1; why: string; status: string; text: string | null;
  id: string; before: number; work: string; early: number;
};

const OPENERS: Opener[] = ['pilot', 'person', 'person during the pilot turn', 'pilot during a person turn'];
const SETTLES: Settles[] = ['message', 'silently', 'read during a person turn', 'silently during a person turn'];

function rowsOf(meanwhile: Meanwhile): Row[] {
  const cases: [Awaited, Settles][] = [['nothing', '-'],
    ...(['task', 'child', 'request'] as const).flatMap((awaited) => SETTLES.map((s): [Awaited, Settles] => [awaited, s]))];
  return OPENERS.flatMap((opener) => cases.map(([awaited, settles]) => {
    const crash = meanwhile === 'crash';
    const row = { opener, awaited, settles, id: '', before: 0, work: '', early: 0 };
    if (opener === 'person') return { ...row, expected: 0, why: 'the pilot is owed nothing', status: '', text: null };
    // The turn that answered the person stays private, whatever the pilot added to it.
    const first = opener === 'pilot during a person turn' ? null : 'Work started.';
    if (awaited === 'nothing') {
      return { ...row, expected: 1, why: 'nothing is awaited when the turn ends', status: 'completed', text: first };
    }
    if (crash) return { ...row, expected: 1, why: 'the crash is the report', status: 'failed', text: first };
    const text = settles === 'message' ? 'Result handled.' : settles === 'silently' ? first : null;
    return { ...row, expected: 1, why: 'it leaves once, when the last result is in', status: 'completed', text };
  }));
}

/** What the mission starts during its turn. A child waits on a task of its own. */
async function start(row: Row): Promise<void> {
  const silent = row.settles.startsWith('silently');
  if (row.awaited === 'task') row.work = task(row.id, silent ? PROJECT : PEER);
  if (row.awaited === 'request') {
    row.work = randomUUID();
    dbApi.enqueueMessage({ id: row.work, fromMission: row.id, fromAgent: PROJECT, toAgent: PILOT, kind: 'request', payload: 'Ready?' });
    dbApi.pickMessage(row.work);
  }
  if (row.awaited === 'child') {
    const agent = silent ? STOPPED : PEER;
    const child = await project(ONE_SHOT, agent, row.id, PROJECT);
    row.work = task(child, agent);
    await finishTurn(child, 'Child started.');
  }
}

/** The awaited work ends. Only a silent end sends nothing to the mission. */
function settle(row: Row): void {
  const silent = row.settles.startsWith('silently');
  // The scope that holds every silent child is stopped once, for all of them.
  if (row.awaited === 'child' && silent) return;
  if (row.awaited !== 'request') dbApi.updateTaskStatus(row.work, 'DONE', { doneComment: 'Delivered' });
  else if (silent) db.prepare("UPDATE agent_messages SET status = 'expired' WHERE id = ?").run(row.work);
  else {
    dbApi.enqueueMessage({ id: randomUUID(), fromMission: pilot, fromAgent: PILOT, toMission: row.id, toAgent: PROJECT,
      kind: 'response', inReplyTo: row.work, payload: 'Yes' });
  }
}

async function settleAll(rows: Row[]): Promise<void> {
  rows.forEach(settle);
  if (rows.some((row) => row.awaited === 'child' && row.settles.startsWith('silently'))) {
    stopScope({ agent: STOPPED }, { owner: undefined, by: 'test' });
  }
  bus.emit('mission_wait_changed');
  await settled();
}

const inTurn = (id: string): boolean => isRunning(id) && dbApi.missionTurnOpen(id);

for (const meanwhile of ['nothing', 'idle reap', 'restart', 'crash'] as const) {
  test(`meanwhile: ${meanwhile}`, { timeout: 60_000 }, async (t) => {
    const rows = rowsOf(meanwhile);
    const backend = meanwhile === 'crash' ? LIVE : ONE_SHOT;

    // The turn opens, starts the work and ends.
    await Promise.all(rows.map(async (row) => {
      row.id = await project(backend);
      if (row.opener === 'person' || row.opener === 'pilot during a person turn') {
        await finishTurn(row.id, 'First job done.');
        row.before = reportsOf(row.id).length;
        await personWrites(row.id);
        if (row.opener !== 'person') {
          const steered = await steerMission(row.id, 'Change direction.', { kind: 'agent', from: PILOT, mission_id: pilot });
          assert.equal(steered.outcome, 'steered');
        }
      } else if (row.opener === 'person during the pilot turn') {
        assert.equal((await steerMission(row.id, 'Change direction.')).outcome, 'steered');
      }
      await start(row);
      await finishTurn(row.id, row.opener === 'pilot' || row.opener === 'person during the pilot turn' ? 'Work started.' : PRIVATE);
    }));
    await settled();
    for (const row of rows) row.early = reportsOf(row.id).length - row.before;

    if (meanwhile === 'idle reap') {
      reapStaleMissions([], Date.now() + HOUR);
      assert.ok(rows.every((row) => dbApi.getMission(row.id)?.status === 'terminated'));
    }
    if (meanwhile === 'restart') {
      stop();
      sweepZombieMissions();
      assert.ok(rows.every((row) => dbApi.getMission(row.id)?.status === 'failed'));
      stop = startWake();
    }
    if (meanwhile === 'crash') {
      for (const row of rows) exitWith(row.id, 1);
      await until(() => rows.every((row) => !isRunning(row.id)), 'the crashes');
    }
    await settled();
    const reported = new Map(rows.map((row) => [row, reportsOf(row.id).length - row.before]));

    // Work that settles during a person's turn, then the others.
    const during = rows.filter((row) => row.settles.endsWith('person turn'));
    await Promise.all(during.map((row) => personWrites(row.id)));
    await settleAll(during);
    const midTurn = new Map(during.map((row) => [row, reportsOf(row.id).length - row.before]));
    for (const row of during) for (const id of received(row.id)) dbApi.pickMessage(id);
    await Promise.all(during.map((row) => finishTurn(row.id, PRIVATE)));

    const others = rows.filter((row) => !during.includes(row) && row.awaited !== 'nothing');
    await settleAll(others);
    await Promise.all(others.filter((row) => row.settles === 'message').map(async (row) => {
      await until(() => inTurn(row.id), `the result in ${row.awaited} / ${row.opener}`);
      await finishTurn(row.id, 'Result handled.');
    }));
    // Whatever could still send a second return gets its chance.
    reapStaleMissions([], Date.now() + HOUR);
    stop();
    sweepZombieMissions();
    stop = startWake();
    await settled();

    for (const row of rows) {
      await t.test(`[${meanwhile}] ${row.opener} / awaits ${row.awaited} / settles ${row.settles} -> ${row.expected}: ${row.why}`, () => {
        const reports = reportsOf(row.id).slice(row.before);
        assert.equal(row.early, row.expected === 1 && row.awaited === 'nothing' ? 1 : 0, 'no return before the work settles');
        if (meanwhile !== 'crash') assert.equal(reported.get(row), row.early, `the ${meanwhile} is not a report`);
        if (midTurn.has(row)) assert.equal(midTurn.get(row), reported.get(row), 'no return in the middle of a turn');
        assert.deepEqual(reports.map((r) => [r.status, r.final_text]), row.expected ? [[row.status, row.text]] : []);
      });
    }
  });
}

test('a child that asks its pilot a question holds the return until its own is read', { timeout: 30_000 }, async () => {
  const id = await project();
  const child = await project(ONE_SHOT, PEER, id, PROJECT);
  await finishTurn(id, 'Child started.');
  const question = sendAgentMessage({ id: randomUUID(), fromMission: child, fromAgent: PEER, toAgent: PROJECT,
    toMission: id, kind: 'request', payload: 'Which way?' });
  await finishTurn(child, 'Waiting for the answer.');
  await until(() => inTurn(id), 'the question');
  sendAgentMessage({ id: randomUUID(), fromMission: id, fromAgent: PROJECT, toAgent: PEER,
    kind: 'response', inReplyTo: question.id, payload: 'Left.' });
  await finishTurn(id, 'Answered the child.');
  await settled();
  assert.deepEqual(reportsOf(id), [], 'the answer is not the end of the job');
  await until(() => inTurn(child), 'the answer');
  await settled();
  assert.deepEqual(reportsOf(id), [], 'the child is at work again');
  await finishTurn(child, 'Went left.');
  await until(() => inTurn(id), 'the return of the child');
  assert.deepEqual(reportsOf(id), []);
  await finishTurn(id, 'All done.');
  await settled();
  assert.deepEqual(reportsOf(id).map((r) => [r.status, r.final_text]), [['completed', 'All done.']]);
});

test('an answer read in the turn that asked for it does not replace the return', async () => {
  const id = await project();
  const question = sendAgentMessage({ id: randomUUID(), fromMission: id, fromAgent: PROJECT, toAgent: PILOT,
    toMission: pilot, kind: 'request', payload: 'Which way?' });
  dbApi.pickMessage(question.id);
  const answer = dbApi.enqueueMessage({ id: randomUUID(), fromMission: pilot, fromAgent: PILOT, toMission: id, toAgent: PROJECT,
    kind: 'response', inReplyTo: question.id, payload: 'Left.' });
  dbApi.pickMessage(answer.id);
  await finishTurn(id, 'Went left.');
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), ['Went left.']);
});

for (const cut of ['the pilot turn', 'a person turn'] as const) {
  test(`${cut} stopped by a person never reads as completed`, async () => {
    const id = await project(LIVE);
    const work = task(id, PROJECT);
    if (cut === 'a person turn') {
      await finishTurn(id, 'Work started.');
      await personWrites(id);
    }
    // What a session protocol stores: the notice, then a result that is no error.
    dbApi.insertEvent(id, 'turn_interrupted', { type: 'turn_interrupted', turn_active: true, resumable: true });
    emit(id, { type: 'result', payload: { subtype: 'cancelled', is_error: false } });
    await until(() => dbApi.missionTurnEnded(id), 'the cancelled result');
    await settled();
    assert.deepEqual(reportsOf(id), [], 'the work goes on');
    dbApi.updateTaskStatus(work, 'DONE');
    await settled();
    assert.deepEqual(reportsOf(id).map((r) => r.status), ['terminated']);
  });
}

test('a sweep between the stop of a steered turn and its instruction sends nothing', async () => {
  const id = await project(LIVE);
  dbApi.insertEvent(id, 'turn_interrupted', { type: 'turn_interrupted', turn_active: true, reason: 'steered' });
  dbApi.insertEvent(id, 'result', { type: 'result', subtype: 'cancelled', timon_steered: true });
  bus.emit('mission_wait_changed');
  await settled();
  assert.deepEqual(reportsOf(id), []);
  assert.equal(await sendToAgent(id, 'Other road.'), 'delivered');
  await finishTurn(id, 'Took it.');
  assert.deepEqual(reportsOf(id).map((r) => [r.status, r.final_text]), [['completed', 'Took it.']]);
});

test('a turn the CLI opens by itself holds the return it still owes', async () => {
  const id = await project(LIVE);
  const work = task(id, PROJECT);
  await finishTurn(id, 'Work started.');
  emit(id, { type: 'assistant', payload: { message: { content: [{ type: 'text', text: 'The build ended.' }] } } });
  await until(() => dbApi.getMissionFinalText(id) === 'The build ended.', 'the turn it opened');
  dbApi.updateTaskStatus(work, 'DONE');
  await settled();
  assert.deepEqual(reportsOf(id), [], 'the turn is still open');
  emit(id, { type: 'result', payload: { subtype: 'success' } });
  await until(() => reportsOf(id).length > 0, 'the return');
  await settled();
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), ['The build ended.']);
});

test('a turn the CLI opens after a person turn stays private', async () => {
  const id = await project(LIVE);
  await finishTurn(id, 'Done.');
  await personWrites(id);
  await finishTurn(id, PRIVATE);
  emit(id, { type: 'assistant', payload: { message: { content: [{ type: 'text', text: 'Private follow-up.' }] } } });
  emit(id, { type: 'result', payload: { subtype: 'success' } });
  await until(() => dbApi.getMissionFinalText(id) === 'Private follow-up.', 'the follow-up');
  await settled();
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), ['Done.']);
});

test('a turn without a word does not forward an earlier private answer', async () => {
  const id = await project(LIVE);
  const work = task(id, PEER);
  await finishTurn(id, 'Work started.');
  await personWrites(id);
  await finishTurn(id, PRIVATE);
  dbApi.updateTaskStatus(work, 'DONE', { doneComment: 'Delivered' });
  await until(() => inTurn(id), 'the result');
  emit(id, { type: 'result', payload: { subtype: 'success' } });
  await until(() => reportsOf(id).length > 0, 'the return');
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), [null]);
});

test('a failed person turn while the work goes on reports nothing by itself', async () => {
  const id = await project(LIVE);
  const work = task(id, PEER);
  await finishTurn(id, 'Work started.');
  await personWrites(id);
  emit(id, { type: 'result', payload: { subtype: 'error', is_error: true, result: 'Not found', api_error_status: 404 } });
  await until(() => dbApi.missionTurnEnded(id), 'the failure');
  await settled();
  assert.deepEqual(reportsOf(id), []);
  dbApi.updateTaskStatus(work, 'DONE', { doneComment: 'Delivered' });
  await until(() => inTurn(id), 'the result');
  await finishTurn(id, 'All done.');
  assert.deepEqual(reportsOf(id).map((r) => [r.status, r.final_text]), [['completed', 'All done.']]);
});

test('releasing the process for new settings does not end the job, a kill does', async () => {
  const reloaded = await project(LIVE);
  const work = task(reloaded, PROJECT);
  await finishTurn(reloaded, 'Work started.');
  killRunningForAgent(PROJECT);
  await until(() => !isRunning(reloaded), 'the release');
  assert.deepEqual(reportsOf(reloaded), []);
  dbApi.updateTaskStatus(work, 'DONE');
  await settled();
  assert.deepEqual(reportsOf(reloaded).map((r) => r.status), ['completed']);

  const killed = await project(LIVE);
  task(killed, PROJECT);
  await finishTurn(killed, 'Work started.');
  killAgent(killed, { source: 'test' });
  await until(() => !isRunning(killed), 'the kill');
  assert.deepEqual(reportsOf(killed).map((r) => r.status), ['terminated']);
});

test('a restart in the middle of a delegated turn reports the cut', async () => {
  stop();
  const id = randomUUID();
  // The process of the previous daemon is gone: only its rows are left.
  dbApi.createMission(id, PROJECT, 'Organize the work.', { channel: 'agent' });
  dbApi.setMissionLineage(id, { parentMissionId: pilot, parentAgent: PILOT });
  dbApi.openMissionTurn(id);
  dbApi.insertEvent(id, 'user', { type: 'user', message: { content: 'Go' }, origin: { kind: 'agent', from: PILOT } });
  dbApi.setMissionReturnOwed(id, 1);
  sweepZombieMissions();
  stop = startWake();
  await settled();
  assert.deepEqual(reportsOf(id).map((r) => r.status), ['failed']);
});

test('work resumed after the return reports again', async () => {
  const id = await project();
  const work = task(id, PEER);
  dbApi.updateTaskStatus(work, 'BLOCKED', { byPerson: true });
  await finishTurn(id, 'One task is blocked.');
  handleMissionTurnComplete(id);
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), ['One task is blocked.']);
  // The dispatcher clears the task's flag when it starts it again.
  dbApi.updateTaskStatus(work, 'PENDING');
  dbApi.markTaskReturnNotified(work, false);
  dbApi.updateTaskStatus(work, 'DONE', { doneComment: 'Delivered' });
  await until(() => inTurn(id), 'the result');
  await finishTurn(id, 'Unblocked and delivered.');
  assert.deepEqual(reportsOf(id).map((r) => r.final_text), ['One task is blocked.', 'Unblocked and delivered.']);
});
