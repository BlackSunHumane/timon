import '../test-home.js';
import '../../tests/helpers/paid-license.js';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { systemApi } from '../../tests/helpers/system-api.js';
import { createTestAccount } from '../../tests/helpers/accounts.js';
import { startMessagingDaemon } from '../../tests/helpers/messaging-daemon.js';
import { dbApi } from '../db.js';
import { CHANNELS_DIR, TIMON_HOME } from '../paths.js';
import { packagedSettings } from '../kernel/legacy-ids.js';
import { resolveBuiltins } from './builtin.js';
import { integrationService } from './integration-runtime.js';
import { installMessaging, type Messaging } from '../../../packages/messaging-kit/src/index.js';
import { FakeRelay } from '../../../packages/messaging-kit/testing/fake-relay.js';
import { useTimon } from '../../../plugins/telegram/src/timon.js';
import { openTelegram, telegram } from '../../../plugins/telegram/src/platform.js';
import { updates } from '../../../plugins/telegram/src/events.js';
import { importChannels } from '../../../plugins/telegram/src/legacy.js';
import { WORKERS } from '../../../plugins/telegram/src/workers.js';

process.env.TIMON_RESOURCE_GUARD_ENABLED = '0';
const api = await systemApi('telegram');
useTimon(api);

test('the package ships switched off: a daemon beside the compose stack takes no update', () => {
  assert.equal(resolveBuiltins({ release: null }).find((b) => b.pkg === '@timon-ai/plugin-telegram')?.enabledByDefault, false);
});

test("only an explicit yes of an old config carries over: 'auto', false and an empty object do not enable it", () => {
  const carried = (setting: unknown) => packagedSettings({ '@timon/telegram': setting }).telegram;
  assert.equal(carried('auto'), undefined);
  assert.equal(carried(false), false);
  assert.deepEqual(carried({}), {}, 'and the loader reads no `enabled: true` in it');
  assert.equal(carried(true), true);
  assert.deepEqual(carried({ enabled: true }), { enabled: true });
  assert.equal(packagedSettings({ telegram: true }).telegram, true, 'the short id of the first configs too');
});

const token = '123:fake_test_only';
const bot = { id: 123, username: 'test_bot', is_bot: true };
const message = (id: number, chat = 42, text = 'hello') => ({
  update_id: id, message: { date: 1, message_id: id, chat: { id: chat, type: chat > 0 ? 'private' : 'supergroup' },
    from: { id: chat > 0 ? chat : 51, is_bot: false }, text },
});

async function setup(t: TestContext, relay?: string) {
  const calls: { method: string; args: Record<string, unknown>; body: string }[] = [];
  const pending: unknown[] = [];
  const state = { webhook: '', conflicts: 0, noPhoto: false, noDocument: false, readers: 0, maxReaders: 0 };
  const server = createServer(async (req, res) => {
    const method = req.url!.split('/').at(-1)!;
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    const args = body.startsWith('{') ? JSON.parse(body) : {};
    calls.push({ method, args, body });
    let result: unknown = true;
    if (method === 'getMe') result = bot;
    if (method === 'getWebhookInfo') result = { url: state.webhook };
    if (method === 'getUpdates') {
      state.maxReaders = Math.max(state.maxReaders, ++state.readers);
      res.on('close', () => { state.readers--; });
      if (state.conflicts-- > 0) {
        res.writeHead(409).end(JSON.stringify({ ok: false, error_code: 409, description: token }));
        return;
      }
      result = pending.splice(0);
    }
    if ((method === 'sendPhoto' && state.noPhoto) || (method === 'sendDocument' && state.noDocument)) { res.writeHead(400).end(JSON.stringify({ ok: false, error_code: 400 })); return; }
    if (method === 'getFile') result = { file_path: 'docs/test.txt' };
    if (method === 'test.txt') { res.end('hello'); return; }
    if (method === 'sendMessage') result = { message_id: 501 };
    res.end(JSON.stringify({ ok: true, result }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = (server.address() as { port: number }).port;
  t.after(() => { server.closeAllConnections(); server.close(); });
  let kit!: Messaging;
  let kv!: Messaging['ctx']['storage']['kv'];
  const daemon = await startMessagingDaemon({ id: 'telegram', relay, apply(ctx) {
    const local = Object.create(ctx) as typeof ctx;
    Object.defineProperty(local, 'fetch', { value: (url: string, init: RequestInit) => {
      assert.ok(url.startsWith('https://api.telegram.org/'));
      return ctx.fetch!(url.replace('https://api.telegram.org', 'http://127.0.0.1:' + port), init);
    } });
    kit = installMessaging(local, telegram(ctx.storage.kv, { conflictMs: 20 }), { paceMs: 0 });
    kv = ctx.storage.kv;
  } });
  t.after(() => daemon.close());
  const connect = async () => {
    const made = await daemon.plugin('POST', '/connections', { mode: 'own', agent: 'witness', secrets: { token } });
    assert.equal(made.status, 200, made.text);
    assert.ok(!made.text.includes(token));
    return (made.body.connection as { id: string }).id;
  };
  /** The driver alone, on the fake server. */
  const driver = () => openTelegram({
    signal: new AbortController().signal, config: {}, secrets: { token }, log: kit.ctx.log, online() {}, connecting() {}, failed() {}, receive: async () => undefined,
    fetch: (url, init) => fetch(String(url).replace('https://api.telegram.org', 'http://127.0.0.1:' + port), init),
  }, kv, { conflictMs: 20 });
  return { calls, pending, state, daemon, connect, driver, shown: (id: string) => kit.open.get(id)?.known, migrate: () => importChannels(kit),
    of: (method: string) => calls.filter(c => c.method === method) };
}

/** A home as the channel worker of the app left it. */
function oldHome(t: TestContext, channels: Record<string, unknown>, tables = '') {
  rmSync(CHANNELS_DIR, { recursive: true, force: true });
  mkdirSync(CHANNELS_DIR, { recursive: true });
  for (const [name, channel] of Object.entries(channels)) writeFileSync(join(CHANNELS_DIR, `${name}.json`), JSON.stringify(channel));
  process.env.TEST_BOT = token;
  const db = new Database(join(TIMON_HOME, 'channels.db'));
  db.exec(`CREATE TABLE cursors(channel TEXT PRIMARY KEY, offset INTEGER NOT NULL);
    CREATE TABLE conversations(channel TEXT NOT NULL, chat_id TEXT NOT NULL, mission_id TEXT NOT NULL, agent TEXT NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY(channel, chat_id)); ${tables}`);
  t.after(() => { db.close(); rmSync(join(TIMON_HOME, 'channels.db'), { force: true }); rmSync(CHANNELS_DIR, { recursive: true, force: true }); delete process.env.TEST_BOT; });
  const admin = dbApi.getActiveSuperadmin() ?? createTestAccount(dbApi, { name: 'Admin', email: 'admin@example.test', passwordHash: 'unused', isSuperadmin: true });
  const { store } = integrationService();
  return {
    db, connections: () => integrationService().store.listConnections('telegram', admin.id), access: (id: string) => integrationService().store.access.read(id), store,
    cards: () => dbApi.listActiveNotificationsByAnchorPrefix('channel-import:', 'action_required'),
  };
}
const oldChannel = { type: 'telegram', bot_token_env: 'TEST_BOT', default_agent: 'witness' };

test('a bot that works today goes on after the update, and after a way back', async t => {
  const { daemon, pending, state, migrate, of, shown } = await setup(t);
  const source = { ...oldChannel, allowed_chat_ids: [42, -7], conversation_idle_minutes: 0 };
  const { db, connections, access, cards } = oldHome(t, { old: source, same: source, hook: { type: 'webhook' } }, "INSERT INTO cursors VALUES ('old',18)");
  assert.deepEqual(WORKERS, ['mission-watcher'], 'the worker that read the bot is gone');
  // A group answered every message the bot was given, without a mention.
  pending.push(message(18, 77, 'stranger'), message(19, 42), message(20, -7, 'to everyone'));
  await migrate();
  await migrate();
  assert.equal(connections().length, 1, 'one connection for the two files of one bot');
  const connection = connections()[0]!;
  assert.equal(connection.agent, 'witness');
  assert.equal(connection.idleMinutes, 0);
  assert.equal(access(connection.id).owner, null, 'nobody becomes the owner without a code');
  assert.equal((await daemon.plugin('GET', '/connections')).text.includes(connection.id), false, 'another account sees nothing of it');
  await daemon.until(() => of('sendMessage').filter(c => c.args.text === 'the answer').length === 2 && of('getUpdates').some(c => c.args.offset === 21), 'the two authorised chats');
  assert.deepEqual(daemon.prompts.map(p => p.text).sort(), ['hello', 'to everyone']);
  assert.deepEqual(access(connection.id).requests.map(p => p.id), ['77']);
  assert.equal(of('getUpdates')[0]!.args.offset, 18);
  assert.deepEqual(shown(connection.id), { id: '123', name: '@test_bot', url: 'https://t.me/test_bot?start={code}' }, 'Timon names the bot, not its number');
  assert.ok(!JSON.stringify([connection, daemon.receipts(), dbApi.pluginKvList('telegram')]).includes(token));
  assert.deepEqual(cards(), []);

  // The way back: the older worker reads its own file and its own place in the queue.
  delete process.env.TEST_BOT;
  await daemon.stop();
  assert.deepEqual(JSON.parse(readFileSync(join(CHANNELS_DIR, 'old.json'), 'utf8')), source);
  assert.deepEqual(db.prepare('SELECT offset FROM cursors WHERE channel=?').get('old'), { offset: 21 });
  db.prepare('UPDATE cursors SET offset=?').run(35);
  await daemon.restart();
  await migrate();
  await daemon.until(() => of('getUpdates').some(c => c.args.offset === 35), 'the token of the vault, the place the older worker reached');
  assert.equal(connections().length, 1);
  assert.equal(state.maxReaders, 1, 'never two readers');
});

test('a channel open to everybody keeps the chats it talked with, and nobody new', async t => {
  const { daemon, pending, migrate, of } = await setup(t);
  const { connections, access } = oldHome(t, { old: oldChannel }, "INSERT INTO conversations VALUES ('old','42','m','witness',2),('old','-7','m','witness',1),('other','99','m','witness',3)");
  await migrate();
  const { id } = connections()[0]!;
  assert.deepEqual([access(id).people.map(p => p.id), access(id).places.map(p => [p.id, p.members])], [['42'], [['-7', 'everyone']]]);
  pending.push(message(1, 77, 'stranger'), message(2, 42, 'known'));
  await daemon.until(() => of('sendMessage').some(c => c.args.text === 'the answer'), 'the known chat');
  assert.deepEqual(daemon.prompts.map(p => p.text), ['known']);
  assert.deepEqual(access(id).requests.map(p => p.id), ['77']);
});

test('two messages of a chat never seen before, read at once, keep their order', async t => {
  const { daemon, pending, migrate } = await setup(t);
  oldHome(t, { old: { ...oldChannel, allowed_chat_ids: [42, -7] } });
  pending.push(message(1, 42, 'first'), message(2, 42, 'second'), message(3, -7, 'group first'), message(4, -7, 'group second'));
  await migrate();
  await daemon.until(() => daemon.prompts.length === 4, 'the four messages');
  const texts = daemon.prompts.map(p => p.text);
  assert.deepEqual(texts.filter(text => !text.startsWith('group')), ['first', 'second']);
  assert.deepEqual(texts.filter(text => text.startsWith('group')), ['group first', 'group second']);
});

test('the agent of the file is kept, the unnamed main agent included', async t => {
  const { migrate } = await setup(t);
  const { connections } = oldHome(t, { old: { ...oldChannel, default_agent: '_main', allowed_chat_ids: [42] } });
  await migrate();
  assert.equal(connections()[0]?.agent, '_main');
});

test('a channel that cannot follow says so once, never acts for a wider account, and follows once repaired', async t => {
  const { migrate, state } = await setup(t);
  const { connections, cards } = oldHome(t, { old: { ...oldChannel, api_token_env: 'TEST_CHANNEL_ACCOUNT', allowed_chat_ids: [42] } });
  await migrate();
  await migrate();
  assert.deepEqual([connections().length, state.maxReaders, cards().length], [0, 0, 1], 'the token of its account is unknown: the administrator does not replace it');
  assert.ok(!JSON.stringify([cards(), dbApi.pluginKvList('telegram')]).includes(token));
  writeFileSync(join(CHANNELS_DIR, 'old.json'), JSON.stringify({ ...oldChannel, allowed_chat_ids: [42] }));
  await migrate();
  assert.deepEqual([connections().length, cards().length], [1, 0]);
});

test('another reader: one more try, then it is left alone, and Timon says why', async t => {
  const { daemon, connect, state, of } = await setup(t);
  state.conflicts = 10;
  const id = await connect();
  await daemon.until(() => of('getUpdates').length === 2, 'the second try');
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(of('getUpdates').length, 2);
  assert.match(daemon.status(id).reason!, /^Another program reads this bot/);
  assert.equal(daemon.status(id).retryAt, null, 'Timon does not open it again by itself');
  assert.equal(of('deleteWebhook').length, 0);
});

test('the wait of a daemon that just died is no other reader', async t => {
  const { daemon, connect, state, pending, of } = await setup(t);
  state.conflicts = 1;
  const id = await connect();
  pending.push(message(1, 77));
  await daemon.until(() => of('getUpdates').some(c => c.args.offset === 2), 'reading again');
  assert.equal(daemon.status(id).state, 'online');
  assert.deepEqual(of('getUpdates').slice(0, 3).map(c => c.args.timeout), [0, 0, 30], 'the first call says at once whether the bot is free');
});

test('a webhook set elsewhere is said, never removed, and nothing is read', async t => {
  const { daemon, connect, state, of } = await setup(t);
  state.webhook = 'https://example.test/' + token;
  const id = await connect();
  await daemon.until(() => !!daemon.status(id).reason, 'the reason');
  assert.match(daemon.status(id).reason!, /^A webhook is set on this bot/);
  assert.ok(!daemon.status(id).reason!.includes(token));
  assert.deepEqual([daemon.status(id).retryAt, of('deleteWebhook').length, of('getUpdates').length], [null, 0, 0]);
});

test('an own bot: its owner by the link, a file received, and the same place in the queue after a restart', async t => {
  const { daemon, connect, pending, of } = await setup(t);
  assert.equal((await daemon.plugin('POST', '/connections', {}, null)).status, 401);
  const id = await connect();
  const { body } = await daemon.connection('POST', id, 'claim', {});
  pending.push(message(1, 42, '/start ' + body.code));
  await daemon.until(() => of('sendMessage').length === 1, 'claimed');
  const msg = message(2);
  pending.push({ ...msg, message: { ...msg.message, document: { file_id: 'file', file_name: 'test.txt', file_size: 5 } } });
  await daemon.until(() => of('sendMessage').length === 2 && of('setMessageReaction').length >= 2, 'the answer');
  assert.deepEqual(daemon.prompts[0]?.files, ['test.txt']);
  assert.deepEqual((of('sendMessage')[1]!.args.reply_parameters as { message_id: number }).message_id, 2);
  assert.match(of('setMyCommands')[0]!.body, /"new".*"stop"/);
  const n = of('getUpdates').length;
  await daemon.restart();
  await daemon.until(() => of('getUpdates').length > n, 'restarted');
  assert.equal(of('getUpdates')[n]!.args.offset, 3);
});

test('the groups the bot joined can be opened in Timon, after a restart too, until it leaves', async t => {
  const { daemon, connect, pending, of } = await setup(t);
  const joined = (update: number, chat: number, status: string) => ({ update_id: update, my_chat_member: { chat: { id: chat, type: 'supergroup', title: 'Team ' + chat }, new_chat_member: { status } } });
  const id = await connect();
  pending.push(joined(1, -5, 'member'), joined(2, -6, 'member'), joined(3, -6, 'kicked'));
  await daemon.until(() => of('getUpdates').some(c => c.args.offset === 4), 'read');
  await daemon.restart();
  await daemon.until(() => daemon.status(id).state === 'online', 'online');
  const { body } = await daemon.connection('GET', id, 'places');
  assert.deepEqual(body.places, [{ id: '-5', kind: 'group', name: 'Team -5' }]);
});

test('a file leaves as a document, a picture as a photo, or as a document when Telegram refuses it', async t => {
  const { driver, of, state, calls } = await setup(t);
  const open = driver();
  const reply = { chat: '-5', message: '9', topic: '17' };
  await open.sendFile!(reply, { name: 'r\u00e9sum\u00e9.txt', mime: 'text/plain', data: Buffer.from('abc') });
  assert.match(of('sendDocument')[0]!.body, /name="message_thread_id"\r\n\r\n17\r\n[\s\S]*r\u00e9sum\u00e9\.txt[\s\S]*abc/);
  await open.sendFile!(reply, { name: 'a.png', mime: 'image/png', data: Buffer.from('png') });
  state.noPhoto = true;
  await open.sendFile!(reply, { name: 'b.png', mime: 'image/png', data: Buffer.from('png') });
  assert.deepEqual(calls.map(c => c.method).filter(m => /^send/.test(m)), ['sendDocument', 'sendPhoto', 'sendPhoto', 'sendDocument']);
  await open.close();
});

test('what an agent shows in its answer follows the words into the topic that asked, and a refusal is said', async t => {
  const { daemon, connect, pending, state, of, calls } = await setup(t);
  const picture = (marker: number) => `data:image/jpeg;base64,${Buffer.from([255, 216, 255, marker]).toString('base64')}`;
  const id = await connect();
  await daemon.connection('PUT', id, 'places', { id: '-5', name: 'Team', kind: 'group', members: 'everyone', post: false });
  const ask = (update: number) => {
    const msg = message(update, -5, '@test_bot show me');
    return { ...msg, message: { ...msg.message, is_topic_message: true, message_thread_id: 17, entities: [{ type: 'mention', offset: 0, length: 9 }] } };
  };
  daemon.agent.shows = [picture(1)];
  pending.push(ask(1));
  await daemon.until(() => of('sendPhoto').length === 1, 'the picture');
  const sent = of('sendPhoto')[0]!;
  assert.match(sent.body, /name="chat_id"\r\n\r\n-5\r\n/);
  assert.match(sent.body, /name="message_thread_id"\r\n\r\n17\r\n/);
  assert.match(sent.body, /name="photo"; filename="[a-f0-9-]+\.jpg"\r\nContent-Type: image\/jpeg/);
  assert.ok(calls.findIndex(c => c.args.text === 'the answer') < calls.indexOf(sent), 'the words first');

  state.noPhoto = state.noDocument = true;
  daemon.agent.shows = [picture(2)];
  pending.push(ask(2));
  const notice = 'At least one file stayed in Timon because delivery could not be confirmed.';
  await daemon.until(() => of('sendMessage').some(c => c.args.text === notice), 'the notice');
  assert.deepEqual([of('sendPhoto').length, of('sendDocument').length], [2, 1], 'each way is tried once');
  assert.equal(of('sendMessage').filter(c => c.args.text === 'the answer').length, 2, 'the words arrived all the same');
});

test('mentions and replies stay in their topic, actions keep the person who pressed', () => {
  const parse = updates();
  const identity = { id: '123', username: 'test_bot' };
  const msg = message(4, -5, 'Hi @Test_Bot');
  assert.equal(parse(msg, identity)?.event.addressed, false);
  const topic = { ...msg.message, is_topic_message: true, message_thread_id: 17 };
  const event = parse({ ...msg, message: { ...topic, entities: [{ type: 'mention', offset: 3, length: 9 }] } }, identity)?.event;
  assert.equal(event?.conversation, '-5:17');
  assert.equal(event?.text, 'Hi');
  assert.equal(event?.addressed, true);
  assert.equal(event?.reply.topic, '17');
  assert.equal(parse({ ...msg, message: { ...topic, reply_to_message: { from: bot } } }, identity)?.event.addressed, true);
  assert.equal(parse(message(5, -5, '/stop@other_bot'), identity), undefined);
  const action = parse({ update_id: 6, callback_query: { message: { ...topic, from: bot }, from: topic.from, id: 'query', data: '1|q:1' } }, identity)?.event;
  assert.equal(action?.sender.id, '51');
  assert.deepEqual(action?.action, { id: '1', value: 'q:1' });
});

test('the official app links a private chat, never a group owner, and answers through the relay', async t => {
  const relay = await FakeRelay.start();
  t.after(() => relay.close());
  const { daemon } = await setup(t, relay.url);
  const made = await daemon.plugin('POST', '/connections', { mode: 'official', agent: 'witness' });
  assert.equal(made.status, 200);
  const id = (made.body.connection as { id: string }).id;
  await daemon.until(() => daemon.status(id).state === 'online', 'relay ready');
  await daemon.connection('POST', id, 'claim', {});
  const link = await daemon.plugin('POST', '/connections/' + id + '/link', {});
  assert.equal(link.body.check, relay.check);
  const route = relay.link('42', 'Ada');
  await daemon.until(() => integrationService().store.access.owner(id)?.id === '42', 'the owner');
  await relay.say(route.id, { text: 'hello' });
  await daemon.until(() => relay.of('send').some(({ args }) => JSON.stringify(args).includes('the answer')), 'the answer');
  assert.equal(telegram({} as Messaging['ctx']['storage']['kv']).official!.ownerOf({ ...route, external: '-55' }), null);
});
