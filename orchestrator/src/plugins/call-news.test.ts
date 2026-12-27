/**
 * The jobs that settle during a call: told once, never twice between the voice
 * and the agent, to the person they belong to, and at no cost for the agent.
 *
 * `npm test -- src/plugins/call-news.test.ts`
 */
import '../test-home.js';
import '../../tests/helpers/paid-license.js';
import '../../tests/helpers/no-load-gate.js';
import { randomUUID } from 'node:crypto';
import { after, test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { BusEvent } from '../bus.js';
import type { EventRow } from '../db.js';
import type { JobSettled } from '../../../plugins/call/src/news.js';

process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';
const { getHost } = await import('../host/index.js');
await import('../../tests/helpers/claude-provider.js');
const { createCalls } = await import('../../../plugins/call/src/calls.js');
const { CallError } = await import('../../../plugins/call/src/errors.js');
const { names, spokenSummary, spokenTitle } = await import('../../../plugins/call/src/news.js');
const { useTimon } = await import('../../../plugins/call/src/timon.js');
const { callControl, voiceFor } = await import('./voice-facade.js');
const { systemApi } = await import('../../tests/helpers/system-api.js');
const { upsertAgent } = await import('../agent.js');
const { bus } = await import('../bus.js');
const { dbApi } = await import('../db.js');
const { startJobEvents } = await import('../job-events.js');
const { startTaskChain } = await import('../task-chain.js');
useTimon(await systemApi('call'));

// Whatever would start an agent is caught here.
const host = getHost();
const originalSpawn = host.spawn;
let spawned = 0;
host.spawn = (() => { spawned += 1; throw new Error('no process in this test'); }) as typeof host.spawn;
after(() => { host.spawn = originalSpawn; });

const AGAIN = 'About that:';
const as = (id: string) => ({ auth: { kind: 'session', user: { id } } });

function rig(t: TestContext) {
  t.mock.method(console, 'info', () => {});
  const said: string[] = [];
  const unload: Array<() => void> = [];
  const engine = voiceFor('acme', [{ id: 'one' }], (dispose) => unload.push(dispose));
  engine.onAnswer('one', async (_, utterance) => { said.push(`${utterance.kind}: ${utterance.text}`); return true; });
  const changed: string[] = [];
  const calls = createCalls({ voice: callControl(), changed: (user, callId) => { changed.push(`${user} ${callId}`); } });
  t.after(() => { calls.dispose(); for (const dispose of unload) dispose(); });
  return {
    calls, said, changed,
    start: (user: string, conversation?: Mission['conversation']) =>
      calls.start(as(user), user, { engine: { pluginId: 'acme', engineId: 'one' }, ...(conversation ? { conversation } : {}) }),
    titles: (user: string, id: string) => calls.takeNews(user, id, AGAIN).map(({ title }) => title),
  };
}

let row = 0;
function mission(missionId = 'm1', ownerId: string | null = 'ada') {
  const events: EventRow[] = [];
  const add = (type: string, payload: Record<string, unknown>): void => {
    row += 1;
    events.push({ id: row, mission_id: missionId, type, timestamp: Date.now(), payload: JSON.stringify({ type, ...payload }) });
  };
  const state = { readable: true };
  return {
    state,
    conversation: { missionId, ownerId, events: () => (state.readable ? events : null) },
    asked: (text: string) => add('user', { message: { content: text } }),
    read: (content: string) => add('user', { message: { content: [{ type: 'tool_result', content }] } }),
    turn(text: string) {
      add('assistant', { message: { content: [{ type: 'text', text }] } });
      add('result', {});
    },
  };
}
type Mission = ReturnType<typeof mission>;

const job = (title: string | null, over: Partial<JobSettled> = {}): JobSettled => ({
  missionId: 'm1', job: { kind: 'task', id: randomUUID() }, title, outcome: 'done', merged: false, summary: null, at: Date.now(), ...over,
});
const settle = (ms = 250) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** As the wake writes it: the return of a task names it. */
const returnOf = (one: JobSettled) => `[Task finished] ${one.title} (${one.job.id})`;

test('the page learns that something settled, takes it once, and gets words fit to be said', async (t) => {
  const { calls, changed, start } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  calls.jobSettled(job('feat(call): Floating sphere (#412)', { merged: true, summary: 'See `app/src/lib/a.ts`. It follows you **everywhere**.' }));
  calls.jobSettled(job('Price list', { outcome: 'needs_person' }));
  assert.deepEqual((await calls.poll('ada', id, 0)).events, [{ seq: 1, type: 'news' }, { seq: 2, type: 'news' }]);
  assert.deepEqual(changed, [`ada ${id}`, `ada ${id}`], 'told to come and read at once');
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), [
    { title: 'Floating sphere', outcome: 'done', merged: true, summary: 'It follows you everywhere.' },
    { title: 'Price list', outcome: 'needs_person', merged: false, summary: null },
  ]);
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), []);
});

test('a job that settles twice before it is told has its last word said', (t) => {
  const { calls, start } = rig(t);
  const id = start('ada', mission().conversation);
  const blocked = job('Export the invoices', { outcome: 'blocked' });
  calls.jobSettled(blocked);
  calls.jobSettled({ ...blocked, outcome: 'done', merged: true });
  assert.deepEqual(calls.takeNews('ada', id, AGAIN).map((one) => [one.title, one.outcome]), [['Export the invoices', 'done']]);
});

test('another conversation, another person and an access withdrawn stay silent', async (t) => {
  const { calls, start } = rig(t);
  const m = mission();
  const ada = start('ada', m.conversation);
  // Bob may read the mission: it is still not his work.
  const bob = start('bob', m.conversation);
  const none = start('eve');
  calls.jobSettled(job('Elsewhere', { missionId: 'm2' }));
  assert.deepEqual((await calls.poll('ada', ada, 0)).events, []);
  calls.jobSettled(job('Here'));
  assert.equal((await calls.poll('ada', ada, 0)).events.length, 1);
  assert.deepEqual((await calls.poll('bob', bob, 0)).events, []);
  assert.deepEqual((await calls.poll('eve', none, 0)).events, []);
  const refused = (error: unknown) => error instanceof CallError && error.body.code === 'call_not_found';
  assert.throws(() => calls.takeNews('bob', ada, AGAIN), refused);
  assert.throws(() => calls.muteNews('bob', ada), refused);

  m.state.readable = false;
  calls.jobSettled(job('Withdrawn'));
  assert.equal((await calls.poll('ada', ada, 1)).events.length, 0);
});

test('a job over before the call is not told, nor one of the conversation the call left', (t) => {
  const { calls, start, titles } = rig(t);
  const m = mission();
  calls.jobSettled(job('Before the call'));
  const id = start('ada', m.conversation);
  assert.deepEqual(titles('ada', id), []);
  calls.jobSettled(job('During the call'));
  calls.join('ada', id, mission('m2').conversation);
  assert.deepEqual(titles('ada', id), []);
});

test('the agent told it first: the voice does not', (t) => {
  const { calls, said, start, titles } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  const sphere = job('Floating sphere');
  const prices = job('New price list');
  calls.jobSettled(sphere);
  calls.jobSettled(prices);
  // Its return opened a turn before any silence.
  m.asked(returnOf(sphere));
  m.turn('The floating sphere is ready, you can try it now.');
  calls.turnEnded('m1');
  assert.deepEqual(said, ['note: The floating sphere is ready, you can try it now.']);
  assert.deepEqual(titles('ada', id), ['New price list'], 'what it did not mention is still news');
});

test('"what is finished?" is answered by the agent, and its answer is not followed by the same news', (t) => {
  const { calls, said, start, titles } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  const sphere = job('Floating sphere');
  calls.jobSettled(sphere);
  calls.expect('ada', id, 'r1', { conversation: m.conversation, text: 'What is finished?', fallback: 'Nothing.', askedAt: Date.now() });
  m.asked('What is finished?');
  m.read(`[{"id":"${sphere.job.id}","status":"DONE"}]`);
  m.turn('The floating sphere is finished.');
  calls.turnEnded('m1');
  assert.deepEqual(said, ['answer: The floating sphere is finished.']);
  assert.deepEqual(titles('ada', id), []);
});

test('an answer about a job, written before it settled, does not hide its end', (t) => {
  const { calls, start, titles } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  const sphere = job('Floating sphere', { at: Date.now() + 60_000 });
  m.asked('Where is the sphere?');
  m.read(sphere.job.id);
  m.turn('The floating sphere is still in progress.');
  calls.turnEnded('m1');
  calls.jobSettled(sphere);
  assert.deepEqual(titles('ada', id), ['Floating sphere']);
});

test('the voice told it first: the return of the agent adds what is new, or nothing', (t) => {
  const { calls, said, start, titles } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  const sphere = job('Floating sphere');
  const prices = job('New price list');
  calls.jobSettled(sphere);
  calls.jobSettled(prices);
  assert.equal(titles('ada', id).length, 2);
  m.asked(`${returnOf(sphere)}\n${returnOf(prices)}`);
  m.turn('The floating sphere is finished. The new price list is ready.');
  calls.turnEnded('m1');
  assert.deepEqual(said, [], 'nothing the person has not heard');

  m.asked(returnOf(sphere));
  m.turn('The floating sphere is finished. Two settings are left for you to choose: its size and its colour.');
  calls.turnEnded('m1');
  assert.deepEqual(said, [`note: ${AGAIN} The floating sphere is finished. Two settings are left for you to choose: its size and its colour.`]);

  // A turn that no return opened is said as before.
  m.asked('typed in the chat');
  m.turn('The floating sphere is blue.');
  calls.turnEnded('m1');
  assert.equal(said.at(-1), 'note: The floating sphere is blue.');
});

test('asked to stop, neither the voice nor a return tells a job until the call ends', async (t) => {
  const { calls, said, start, titles } = rig(t);
  const m = mission();
  const id = start('ada', m.conversation);
  const waiting = job('Floating sphere');
  calls.jobSettled(waiting);
  calls.muteNews('ada', id);
  const late = job('New price list');
  calls.jobSettled(late);
  assert.deepEqual(titles('ada', id), []);
  assert.equal((await calls.poll('ada', id, 1)).events.length, 0);
  m.asked(returnOf(late));
  m.turn('The new price list is ready, and there is a lot to say about it.');
  calls.turnEnded('m1');
  assert.deepEqual(said, []);
  // What the person asks for or types is still told.
  m.asked('typed');
  m.turn('Typed answer.');
  calls.turnEnded('m1');
  assert.deepEqual(said, ['note: Typed answer.']);

  calls.stop('ada', id);
  const next = start('ada', m.conversation);
  calls.jobSettled(job('Next call'));
  assert.deepEqual(titles('ada', next), ['Next call']);
});

test('a title and a summary lose what nobody wants read aloud, and are bounded', () => {
  for (const [written, said] of [
    ['fix(app): Sidebar jumps on reload', 'Sidebar jumps on reload'],
    ['Rework app/src/lib/voice/call.ts for iOS', 'Rework for iOS'],
    ['Works on Win/Mac/Linux', 'Works on Win/Mac/Linux'],
    ['Port the API to Node.js', 'Port the API to Node.js'],
    ['Land 318c91730 on feat/voice-news', 'Land on'],
    ['Close TODO #41 — price list', 'Close — price list'],
    ['318c91730', null],
    ['Plan the work – #3', null],
    [null, null],
  ] as const) assert.equal(spokenTitle(written), said, String(written));
  assert.ok(spokenTitle('word '.repeat(100))!.length <= 121);
  assert.equal(spokenSummary('Merged as 318c91730. The sphere follows you. And more.'), 'The sphere follows you.');
  assert.equal(spokenSummary('Merged as 318c91730.'), null);
  assert.ok(spokenSummary('word '.repeat(200))!.length <= 241);
});

test('a job is recognised in the words of an agent, whatever the language', () => {
  for (const [text, title] of [
    ['The sphere now floats over every page.', 'Floating sphere'],
    ['Les factures sont exportées.', 'Export des factures'], // french-ok: a spoken sample
    ['結論から言うと、価格表の更新が終わりました。', '価格表の更新'],
    ['가격표를 새로 만들었습니다.', '가격표 만들기'],
  ] as const) assert.ok(names(text, title), text);
  for (const [text, title] of [
    ['The build is green.', 'Floating sphere'],
    ['날씨가 좋습니다.', '가격표 만들기'],
  ] as const) assert.ok(!names(text, title), text);
});

/** A call about a real mission, fed by the real chain. */
function fromTheChain(t: TestContext) {
  const { calls, start } = rig(t);
  const stops = [startTaskChain(), startJobEvents()];
  const listen = (ev: BusEvent) => { if (ev.kind === 'job_settled') calls.jobSettled(ev); };
  bus.on('event', listen);
  t.after(() => { bus.off('event', listen); for (const stop of stops) stop(); });
  upsertAgent({
    name: 'news.worker', system_prompt: 'Test agent.',
    config: { cwd: process.env.TIMON_HOME, backend: 'claude', skills: [], mcp_servers: [], memory_scope: 'NONE' },
  });
  const missionId = randomUUID();
  dbApi.createMission(missionId, 'news.worker', 'Plan the work.');
  return { calls, missionId, id: start('ada', { missionId, ownerId: 'ada', events: () => dbApi.listEvents(missionId) }) };
}

test('a job already told to wait for a person is not told again when their step opens', async (t) => {
  const { calls, missionId, id } = fromTheChain(t);
  const code = randomUUID();
  dbApi.createTask(code, 'New price list', 'news.worker', { type: 'code', creatorMissionId: missionId });
  bus.publish({ kind: 'approval_pending', approvalId: 'a1', taskId: code, rootId: code, stepId: 'ok', missionId: null });
  await settle();
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), [{ title: 'New price list', outcome: 'needs_person', merged: false, summary: null }]);
  const step = randomUUID();
  dbApi.createTask(step, 'check: new price list', 'news.worker', { type: 'chore', deps: [code], parentTaskId: code });
  dbApi.createHumanStep({
    id: randomUUID(), root_task_id: code, task_id: step, step_id: 'check', iteration: 1, assignee_user_id: null,
    opened_at: Date.now(), deadline_at: null,
  });
  bus.publish({ kind: 'task_created', taskId: step });
  await settle();
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), []);
  assert.equal(calls.poll('ada', id, 0).events.length, 1, 'the page was told once');
});

test('from the real chain to the voice: one news for the three steps of a job, and no turn opened', async (t) => {
  const { calls, missionId, id } = fromTheChain(t);
  const plan = (title: string, type: 'code' | 'review' | 'merge', deps: string[] = []) => {
    const task = randomUUID();
    dbApi.createTask(task, title, 'news.worker', { type, creatorMissionId: missionId, deps, ...(type === 'code' ? { pipeline: 'full' as const } : {}) });
    return task;
  };
  const close = async (task: string, comment: string, sha?: string) => {
    const work = randomUUID();
    dbApi.createMission(work, 'news.worker', 'work', { channel: 'dispatcher' });
    dbApi.assignTaskMission(task, work);
    if (sha) dbApi.setTaskMergedSha(task, sha);
    dbApi.updateTaskStatus(task, 'DONE', { doneComment: comment });
    await settle();
  };
  const code = plan('Floating sphere', 'code');
  const review = plan('review: floating sphere', 'review', [code]);
  const merge = plan('merge: floating sphere', 'merge', [review]);
  await close(code, 'done');
  await close(review, '{"verdict":"pass"}');
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), []);
  await close(merge, 'merged', 'a'.repeat(40));
  assert.deepEqual(calls.takeNews('ada', id, AGAIN), [{ title: 'Floating sphere', outcome: 'done', merged: true, summary: null }]);
  assert.equal(dbApi.listEvents(missionId).length, 0, 'nothing was written to the agent');
  assert.equal(spawned, 0);
});
