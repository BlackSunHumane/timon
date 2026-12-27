/**
 * The call's place in the app outlives the pages: going from one to another,
 * resizing or a crash of the bubble never mounts it again nor ends the call,
 * and without a call nothing at all is painted.
 */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { fakeMedia } from '@/lib/voice/call-media.fixture';
import type { CallCommands, CallView } from '@/lib/voice/contract';

const flush = () => new Promise((r) => setTimeout(r, 5));
const ref = { pluginId: 'acme', engineId: 'acme-voice' };
const commands: CallCommands = { hangUp() {}, setMuted() {}, interrupt() {}, restart() {}, openConversation() {}, requestSize() {} };
const view: CallView = {
  phase: 'live', activity: 'listening', muted: false, startedAt: 0, interlocutor: { agent: 'a', label: 'A', missionId: 'm1' },
  engine: { id: 'acme-voice', label: 'Acme', account: null }, turns: [], pendingRequests: 0, problem: null,
};

async function mount(t: TestContext) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/chat', pretendToBeVisual: true });
  const win = dom.window as unknown as Record<string, unknown>;
  let stop = async () => {};
  // First in line: the end of the call still needs the browser taken away below.
  t.after(() => stop());
  const { media, navigatorOf } = fakeMedia(t);
  for (const key of ['window', 'document', 'localStorage', 'HTMLElement', 'Element', 'Node', 'NodeFilter', 'Event', 'CustomEvent',
    'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'HTMLInputElement', 'DocumentFragment', 'ShadowRoot',
    'requestAnimationFrame', 'cancelAnimationFrame']) media.install(key, win[key]);
  media.install('navigator', navigatorOf(dom.window.navigator));
  media.install('IS_REACT_ACT_ENVIRONMENT', true);
  const shadows: ShadowRoot[] = [];
  const attach = dom.window.Element.prototype.attachShadow;
  dom.window.Element.prototype.attachShadow = function (init) { const root = attach.call(this, init); shadows.push(root); return root; };

  const React = await import('react');
  media.install('React', React);
  const { createRoot } = await import('react-dom/client');
  const { announceAccount } = await import('@/lib/account-change');
  const { grantClientPermissions } = await import('@/lib/plugin-host/plugin-permissions');
  const { register, resetSlotsForTests } = await import('@/lib/plugin-host/slots');
  const { useCallBubble } = await import('@/lib/voice/bubble');
  const { recordCallDeclarations } = await import('@/lib/voice/destination');
  const { useCallDock } = await import('@/lib/voice/dock');
  const lease = await import('@/lib/voice/lease');
  const { CallFrameHost } = await import('./call-frame-host');
  resetSlotsForTests();
  recordCallDeclarations([{ id: 'acme', label: 'Acme Calls', state: 'active', client: {}, voice: { engines: [{ id: 'acme-voice', runtime: 'page', egress: ['api.acme.com'] }] } }]);
  const revokes = [grantClientPermissions('acme', ['voice:engine', 'call:bubble']), grantClientPermissions('skin', ['call:bubble'])];
  register({ slot: 'voice.engine', pluginId: 'acme', voice: {
    id: 'acme-voice', label: 'Acme', languages: { codes: [], mode: 'auto' }, capabilities: { bargeIn: true, verbatim: true },
    availability: async () => ({ state: 'ready' }), start: async () => ({ say: async () => 'said', interrupt() {}, stop() {} }),
  } });
  const seen = { mounts: 0, unmounts: 0, paints: 0, docked: false, size: '', broken: false };
  const h = React.createElement;
  const Product = () => {
    const bubble = useCallBubble();
    if (seen.broken) throw new Error('product');
    seen.paints += 1;
    seen.docked = bubble.docked;
    seen.size = bubble.size;
    React.useEffect(() => { seen.mounts += 1; return () => { seen.unmounts += 1; }; }, []);
    return h('p', { id: 'product' }, bubble.call.phase);
  };
  register({ slot: 'call.bubble', pluginId: 'acme', official: true, fallback: true }, Product);
  announceAccount('rom');

  const Chat = () => h('main', { id: 'chat' }, h('div', { id: 'anchor', ref: useCallDock({ missionId: 'm1', draftKey: null }) }));
  const App = ({ path }: { path: string }) => h(React.Fragment, null,
    path === '/chat' ? h(Chat) : h('main', { key: path }, path), h(CallFrameHost));
  const root = createRoot(document.getElementById('root')!);
  const act = (run: () => unknown) => React.act(async () => { await run(); await flush(); });
  const go = (path: string) => act(() => { root.render(h(App, { path })); });
  await go('/agents');
  stop = async () => {
    await React.act(async () => { root.unmount(); });
    for (const revoke of revokes) revoke();
    announceAccount(null);
    resetSlotsForTests();
    recordCallDeclarations([]);
  };
  const call = async () => {
    const opening: Array<ReturnType<typeof lease.callHost.open>> = [];
    await act(() => { opening.push(lease.callHost.open({ engine: ref })); });
    // Asked the first time only.
    await act(() => { button('Allow')?.click(); });
    const got = await opening[0];
    assert.ok(got);
    await act(() => { got.publish(view, commands); });
    return got;
  };
  const button = (label: string) => Array.from(document.querySelectorAll('button')).find((node) => node.textContent === label);
  const strip = () => ({ host: document.querySelector<HTMLElement>('[data-timon-call-guard]'), root: shadows.at(-1)! });
  const resize = (width: number, height: number) => act(() => {
    Object.assign(dom.window, { innerWidth: width, innerHeight: height });
    dom.window.dispatchEvent(new dom.window.Event('resize'));
  });
  return { React, dom, media, lease, register, seen, go, act, call, button, strip, resize };
}

const rect = (node: HTMLElement) => ({ left: parseFloat(node.style.left), top: parseFloat(node.style.top), width: parseFloat(node.style.width), height: parseFloat(node.style.height) });

test('nothing is painted without a call, and the consent card comes before the microphone', async (t) => {
  const page = await mount(t);
  assert.equal(document.body.children.length, 1);
  assert.equal(document.getElementById('root')!.innerHTML, '<main>/agents</main>');
  await page.act(() => { void page.lease.callHost.open({ engine: ref }); });
  const card = document.querySelector('[role="dialog"]');
  assert.match(card?.textContent ?? '', /api\.acme\.com/);
  assert.match(card?.textContent ?? '', /Acme Calls/);
  assert.equal(page.media.streams.length, 0);
  assert.equal(page.strip().host, null);
  await page.act(() => { document.activeElement!.dispatchEvent(new page.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  assert.ok(!document.querySelector('[role="dialog"]'));
  assert.equal(page.media.streams.length, 0);
  assert.equal(page.lease.callHost.current(), null);
});

test('the bubble is mounted once whatever page is on screen, and takes the place the page of its conversation offers', async (t) => {
  const page = await mount(t);
  const lease = await page.call();
  const stream = page.media.streams[0];
  assert.equal(page.seen.docked, false);
  const width = page.dom.window.HTMLElement.prototype.getBoundingClientRect;
  page.dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    return this.id === 'anchor' ? { left: 40, top: 60, width: 500, height: 300, right: 540, bottom: 360, x: 40, y: 60, toJSON() {} } : width.call(this);
  };
  await page.go('/chat');
  assert.equal(page.seen.docked, true);
  const { left, top, width: wide } = rect(page.strip().host!);
  assert.deepEqual([left, top, wide], [40, 60, 500]);
  assert.ok(!page.strip().root.querySelector('.grip'));
  await page.go('/settings');
  assert.equal(page.seen.docked, false);
  await page.go('/agents');
  assert.deepEqual([page.seen.mounts, page.seen.unmounts], [1, 0]);
  assert.equal(page.lease.callHost.current(), lease);
  assert.equal(page.media.streams.length, 1);
  assert.equal(stream!.tracks[0]!.readyState, 'live');
});

test('a place that scrolls out of the window lets the frame go back to its own, whole on screen, without mounting the bubble again', async (t) => {
  const page = await mount(t);
  await page.resize(1200, 800);
  await page.call();
  const own = rect(page.strip().host!);
  let top = 60;
  const measured = page.dom.window.HTMLElement.prototype.getBoundingClientRect;
  page.dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    return this.id === 'anchor' ? { left: 40, top, width: 500, height: 300, right: 540, bottom: top + 300, x: 40, y: top, toJSON() {} } : measured.call(this);
  };
  await page.go('/chat');
  assert.equal(page.seen.docked, true);
  const scrollTo = (next: number) => page.act(() => { top = next; document.dispatchEvent(new page.dom.window.Event('scroll')); });
  // Gone above, then only its foot under the window: hanging up stays in reach.
  for (const away of [-500, 600]) {
    await scrollTo(away);
    assert.equal(page.seen.docked, false);
    assert.deepEqual(rect(page.strip().host!), own);
    assert.ok(page.strip().root.querySelector('.grip'), 'it can be moved again');
    await scrollTo(60);
    assert.equal(page.seen.docked, true);
    assert.equal(rect(page.strip().host!).top, 60);
  }
  // The window shrinks over it, without a scroll.
  await page.resize(1200, 300);
  assert.equal(page.seen.docked, false);
  const strip = rect(page.strip().host!);
  assert.ok(strip.top >= 8 && strip.top + strip.height <= 300);
  assert.deepEqual([page.seen.mounts, page.seen.unmounts], [1, 0]);
});

/** Where the page puts the anchor of its conversation, and how big. */
function placeAnchor(page: Awaited<ReturnType<typeof mount>>, at: () => { left: number; top: number; width: number; height: number }) {
  const measured = page.dom.window.HTMLElement.prototype.getBoundingClientRect;
  page.dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    if (this.id !== 'anchor') return measured.call(this);
    const { left, top, width, height } = at();
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} };
  };
}

test('an anchor pushed by what grows beside it takes the frame along, without a scroll nor a resize', async (t) => {
  const page = await mount(t);
  await page.resize(1200, 800);
  await page.call();
  let top = 600;
  placeAnchor(page, () => ({ left: 40, top, width: 700, height: 36 }));
  await page.go('/chat');
  assert.equal(rect(page.strip().host!).top, 600);
  await page.act(async () => { top = 520; await new Promise((r) => setTimeout(r, 60)); });
  assert.equal(rect(page.strip().host!).top, 520);
  assert.equal(page.seen.docked, true);
});

test('the place the chat offers fits a phone and a low window: the strip whole, and the page usable under the bubble', async (t) => {
  const page = await mount(t);
  await page.call();
  let at = { left: 0, top: 0, width: 0, height: 36 };
  placeAnchor(page, () => at);
  await page.go('/chat');
  for (const [width, height] of [[375, 667], [375, 330], [1200, 260]] as const) {
    // Just above a composer of 110 px.
    at = { left: 8, top: height - 110 - 36, width: Math.min(768, width - 16), height: 36 };
    await page.resize(width, height);
    assert.equal(page.seen.docked, true, `${width}x${height}`);
    assert.deepEqual(rect(page.strip().host!), at);
    const section = document.querySelector<HTMLElement>('[data-timon-call-frame]')!;
    assert.equal(rect(section).height, 0);
    assert.match(section.className, /pointer-events-none/);
    assert.doesNotMatch(section.className, /overflow-hidden/);
    const { host, root } = page.strip();
    assert.equal(host!.style.pointerEvents, 'none', 'the row beside the pill is the page\'s');
    // A narrow chat gives the name's room to the bubble: it is still said, and in the title.
    const name = Array.from(root.querySelectorAll('span')).find((node) => node.textContent === 'api.acme.com')!;
    assert.equal(name.className, width < 480 ? 'sr' : 'service');
    assert.equal(root.querySelector('.mic')!.getAttribute('title')!.includes('api.acme.com'), width < 480);
  }
});

test('another bubble than the product one, and what a call leaves to say, ask for more room than the strip', async (t) => {
  const page = await mount(t);
  await page.resize(1200, 800);
  const lease = await page.call();
  let height = 36;
  placeAnchor(page, () => ({ left: 40, top: 400, width: 700, height }));
  await page.go('/chat');
  assert.equal(page.seen.docked, true);
  let skinned = false;
  await page.act(() => { page.register({ slot: 'call.bubble', pluginId: 'skin' }, () => { skinned = true; return null; }); });
  assert.equal(skinned, true);
  assert.notEqual(rect(page.strip().host!).top, 400, 'it floats rather than being given no height');
  await page.act(async () => { height = 200; await new Promise((r) => setTimeout(r, 60)); });
  assert.equal(rect(page.strip().host!).top, 400);
  await page.act(() => { lease.release(); });
  assert.notEqual(rect(page.strip().host!).top, 400);
  assert.match(page.strip().root.textContent ?? '', /ended/i);
});

test('a plugin that sends the page elsewhere goes through the router during a call: a full load would hang up', async (t) => {
  const page = await mount(t);
  const { clientContext } = await import('@/lib/plugin-host/loader');
  const { NAVIGATE_EVENT } = await import('@/lib/navigate-proposals');
  const asked: unknown[] = [];
  window.addEventListener(NAVIGATE_EVENT, (event) => { asked.push((event as CustomEvent).detail); });
  const plugin = clientContext('fixture', []);
  t.after(() => plugin.dispose());
  plugin.navigate('#loaded');
  assert.equal(window.location.hash, '#loaded');
  assert.deepEqual(asked, []);
  await page.call();
  plugin.navigate('/agents?a=1#b');
  assert.deepEqual(asked, ['/agents?a=1#b']);
});

test('a bubble that crashes gives way to the product one, and one with nothing left keeps the strip; the call goes on', async (t) => {
  const page = await mount(t);
  t.mock.method(console, 'error', () => {});
  page.register({ slot: 'call.bubble', pluginId: 'skin' }, () => { throw new Error('skin'); });
  const lease = await page.call();
  assert.equal(document.getElementById('product')?.textContent, 'live');
  // The state of the microphone is the core's, whatever the plugin publishes.
  await page.act(() => { lease.setMuted(true); });
  assert.match(page.strip().root.textContent ?? '', /Microphone muted/);
  assert.match(page.strip().root.textContent ?? '', /api\.acme\.com/);
  // The account comes after the service, which it can neither replace nor hide.
  await page.act(() => { lease.publish({ ...view, engine: { ...view.engine, account: 'Work' } }, commands); });
  assert.equal(page.strip().root.querySelector('.service')?.textContent, 'api.acme.com · Work');
  assert.throws(() => lease.publish({ ...view, interlocutor: null as never }, commands));
  page.seen.broken = true;
  await page.act(() => { lease.publish({ ...view, activity: 'speaking' }, commands); });
  assert.equal(document.getElementById('product'), null);
  assert.ok(page.strip().host);
  assert.equal(page.lease.callHost.current(), lease);
  await page.act(() => { page.strip().root.querySelector<HTMLButtonElement>('[data-action="end"]')!.click(); });
  assert.equal(page.media.streams[0]!.tracks[0]!.readyState, 'ended');
  assert.equal(page.strip().host, null);
  assert.ok(!document.querySelector('[data-timon-call-frame]'));
});

test('the frame moves by keyboard and pointer, stays on screen when the window shrinks, and comes back where it was', async (t) => {
  const page = await mount(t);
  await page.resize(1200, 800);
  await page.call();
  const host = () => rect(page.strip().host!);
  const start = host();
  const under = rect(document.querySelector<HTMLElement>('[data-timon-call-frame]')!);
  assert.deepEqual([under.left, under.top, under.width], [start.left, start.top, start.width], 'the bar lies on the window, not above it');
  assert.equal(start.left + start.width, 1200 - 8);
  const grip = page.strip().root.querySelector<HTMLButtonElement>('.grip')!;
  await page.act(() => { grip.dispatchEvent(new page.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true })); });
  assert.equal(host().left, start.left - 16);
  await page.resize(700, 420);
  const shrunk = host();
  const frame = rect(document.querySelector<HTMLElement>('[data-timon-call-frame]')!);
  assert.ok(shrunk.left >= 8 && shrunk.left + shrunk.width <= 700 - 8);
  assert.ok(shrunk.top >= 8 && frame.top + frame.height <= 420 - 8);
  await page.resize(1200, 800);
  assert.ok(Math.abs(host().left - (start.left - 16)) < 0.01);

  const strip = page.strip().root.querySelector<HTMLElement>('.strip')!;
  const pointer = (type: string, x: number, y: number) => page.act(() => {
    const event = new page.dom.window.MouseEvent(type, { bubbles: true, composed: true, clientX: x, clientY: y, button: 0 });
    Object.assign(event, { pointerId: 1, isPrimary: true });
    strip.dispatchEvent(event);
  });
  const from = host();
  const paints = page.seen.paints;
  await pointer('pointerdown', from.left + 60, from.top + 10);
  await pointer('pointermove', 90, 300);
  assert.equal(host().left, 30);
  await pointer('pointermove', -400, 300);
  assert.equal(host().left, 8);
  await pointer('pointermove', 80, 300);
  await pointer('pointerup', 80, 300);
  assert.equal(host().left, 8, 'let go near the edge, it goes to it');
  assert.equal(page.seen.paints, paints, 'moving the frame does not paint the bubble again');
  assert.equal(page.seen.mounts, 1);

  await page.act(() => { page.lease.callFrame()!.commands!.requestSize('mini'); });
  assert.equal(page.seen.size, 'mini');
  assert.equal(host().left, 8);
  await page.act(() => { page.lease.hangUpCall(); });
  await page.call();
  assert.equal(host().left, 8, 'the next call starts where the last one was left');
});
