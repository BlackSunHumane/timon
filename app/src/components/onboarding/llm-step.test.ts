import '@/lib/i18n-test-locales';
import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocale, setLocale, t } from '@/lib/i18n';
import type { InstallJob, ProviderCli } from '@/lib/provider-clis';
import { waitUntil } from '@/lib/test-wait';
import { formatList } from '@/lib/intl';
import { FREE_MODEL } from '@/lib/backends';
import { prepareFree, startingMode } from './ai-setup';
import { aiChoices, EMPTY_INVENTORY, freeModelState, LEGAL_LINKS, llmOutcome, localChoice, skipOutcome, splitAtSlots } from './llm-choice';

function cli(name: string, over: Partial<ProviderCli> = {}): ProviderCli {
  return {
    name, label: name, brand: null, path: null, bundled: false, signedIn: null, installable: true,
    installCommand: `curl -fsSL https://${name}.invalid/install | bash`, installDocs: null, signInCommand: `${name} login`,
    signInThen: null, seedsMainAgent: true, version: null, latest: null, updateAvailable: false, unsupportedVersion: false, ...over,
  };
}

const offer = cli('opencode', { seedsMainAgent: false });
const connected = cli('claude', { label: 'Claude Code', path: '/bin/claude', signedIn: true });
const grok = cli('grok', { label: 'Grok', path: '/bin/grok' });
const backend = (id: string, models: string[] = []) => ({
  id, label: id, defaultModel: models[0] ?? null, models: models.map((slug) => ({ slug, label: slug })),
});

test('confirmed connections first, unknown and signed-out CLIs never qualify, offline can skip', () => {
  const inventory = { ...EMPTY_INVENTORY, backends: [backend('claude'), backend('grok')] };
  const signedOut = { ...grok, signedIn: false };
  for (const list of [[offer], [offer, grok], [offer, signedOut]]) {
    const choices = aiChoices(list, inventory, null, false);
    assert.equal(choices.selected, undefined);
    assert.equal(choices.installed, list.length > 1);
    assert.equal(choices.free, true);
    assert.equal(choices.skip, false);
    assert.equal(aiChoices(list, inventory, null, true).skip, true);
    // The browser may not know it is offline: an offer that failed lets the person go on too.
    assert.equal(aiChoices(list, inventory, null, false, 'failed').skip, true);
    assert.equal(aiChoices(list, inventory, null, false, 'withdrawn').skip, true);
    assert.equal(aiChoices(list, inventory, null, false, 'saveFailed').skip, false);
  }
  const state = aiChoices([cli('pi'), grok, connected, offer], inventory, 'pi', false);
  assert.deepEqual(state.rows.map((c) => c.name), ['claude', 'grok', 'pi']);
  assert.equal(state.selected, 'claude');
  assert.equal(aiChoices([{ ...connected, unsupportedVersion: true }], inventory, null, false).selected, undefined);
  assert.equal(aiChoices([{ ...offer, installable: false }], inventory, null, false).free, false);
  assert.deepEqual(llmOutcome(state.picks.get('claude')!, 'connected'), { llmChoice: 'plan', backend: 'claude', connection: 'ok' });
  assert.equal(llmOutcome({ backend: '/private/path', model: null }, 'connected').backend, undefined);
  assert.equal(skipOutcome(null).failureCode, 'unreachable');
  assert.equal(skipOutcome([offer, signedOut]).failureCode, 'signed_out');
  assert.equal(skipOutcome([offer]).failureCode, 'not_installed');
});

test('a CLI that cannot tell its sign-in is chosen by the person only, never counted as ready', () => {
  const inventory = { ...EMPTY_INVENTORY, backends: [backend('claude'), backend('grok', ['grok-4'])] };
  assert.equal(aiChoices([offer, grok], inventory, null, false).ready, undefined);
  const chosen = aiChoices([offer, grok], inventory, 'grok', false);
  assert.deepEqual(chosen.ready, { backend: 'grok', model: 'grok-4' });
  assert.equal(chosen.picks.size, 0);
  assert.equal(llmOutcome(chosen.ready!, 'unproven').connection, 'unknown');
  // Known to be signed out: there is nothing the person could know better.
  assert.equal(aiChoices([offer, { ...grok, signedIn: false }], inventory, 'grok', false).ready, undefined);
});

test('a CLI chooses the profile its own program runs, not one that shares its name', () => {
  const inventory = { ...EMPTY_INVENTORY, backends: [backend('kimi', ['api']), backend('kimi-code', ['code'])], binaries: [
    { cmd: 'claude', backends: ['claude', 'kimi'], path: '/bin/claude', pinned: false, pin: null },
    { cmd: 'kimi', backends: ['kimi-code'], path: '/bin/kimi', pinned: false, pin: null },
  ] };
  const state = aiChoices([cli('kimi', { path: '/bin/kimi', signedIn: true })], inventory, null, false);
  assert.deepEqual(state.ready, { backend: 'kimi-code', model: 'code' });
});

test('the starting mode is the backend’s default, and never bypass', () => {
  const backends = [backend('claude'), { ...backend('antigravity'), supportedPermissionModes: ['plan', 'acceptEdits', 'bypassPermissions'] }];
  assert.equal(startingMode({ backend: 'claude', model: null }, backends), 'auto');
  assert.equal(startingMode({ backend: 'antigravity', model: null }, backends), 'acceptEdits');
  assert.equal(startingMode({ backend: 'opencode', model: FREE_MODEL }, []), 'acceptEdits');
});

test('a live model list that never comes is unverified, a backend that never appears is a failure', async (t) => {
  t.mock.method(globalThis, 'setTimeout', (done: () => void) => { queueMicrotask(done); return 0; });
  let backends: unknown[] = [{ ...backend('opencode'), models: [{ slug: FREE_MODEL, label: 'Free', presetLabel: 'DeepSeek' }] }];
  t.mock.method(globalThis, 'fetch', async (url: string) => Response.json(
    url === '/api/ui/backends/catalog' ? { backends } : { backends: [{ ...offer, path: '/bin/opencode' }], jobs: {}, updateCheck: true },
  ));
  const steps: string[] = [];
  const run = () => prepareFree((step) => steps.push(step), new AbortController().signal);
  assert.equal(await run(), 'unverified');
  backends = [];
  assert.equal(await run(), 'failed');
  assert.deepEqual(steps, ['checking', 'checking'], 'an installed copy is never installed again');
});

test('a late version check and an install refused by the daemon both stop the free choice', async (t) => {
  let present = true;
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    if (url.endsWith('/install')) return Response.json({ error: 'unsupported_version' }, { status: 409 });
    const cli = present ? { ...offer, path: 'opencode', unsupportedVersion: url.endsWith('/check') } : offer;
    return Response.json({ backends: [cli], jobs: {}, updateCheck: true });
  });
  const run = () => prepareFree(() => {}, new AbortController().signal);
  assert.equal(await run(), 'unsupported');
  present = false;
  assert.equal(await run(), 'unsupported');
  assert.deepEqual(calls.map((url) => url.split('/').at(-1)), ['provider-clis', 'check', 'provider-clis', 'install']);
});

test('only the exact free model qualifies, and the static fallback is inconclusive', () => {
  assert.equal(freeModelState(undefined), 'checking');
  assert.equal(freeModelState(backend('opencode', ['opencode/other-free'])), 'withdrawn');
  assert.equal(freeModelState(backend('opencode', [FREE_MODEL, 'opencode/other-free'])), 'offered');
  assert.equal(freeModelState({ ...backend('opencode'), models: [{ slug: FREE_MODEL, label: 'Free', presetLabel: 'DeepSeek' }] }), 'checking');
});

test('Ollama requires a running server with a downloaded model and the CLI that runs the agent', () => {
  const catalog = [{ ...backend('ollama-cloud', ['cloud']), brand: 'ollama' }];
  const binary = { cmd: 'codex', backends: ['ollama-local'], path: '/bin/codex', pinned: false, pin: null };
  assert.equal(localChoice(catalog, [binary], ['model']).installed, false);
  catalog.push({ ...backend('ollama-local'), brand: 'ollama' });
  for (const models of [[], ['gpt:cloud', 'gpt:20b-cloud'], ['nomic-embed-text:latest', 'embeddinggemma:latest', 'bge-m3:latest', 'all-minilm:22m']]) {
    assert.deepEqual(localChoice(catalog, [binary], models), { installed: true });
  }
  assert.equal(localChoice(catalog, [{ ...binary, path: null }], ['qwen']).needsRunner, 'codex');
  const local = localChoice(catalog, [binary], ['qwen']);
  assert.deepEqual(local.pick, { backend: 'ollama-local', model: 'qwen' });
  assert.equal(aiChoices([], { ...EMPTY_INVENTORY, local }, null, true).selected, 'Ollama');
});

test('lists are joined the way the language joins them', () => {
  assert.equal(formatList(['Claude Code', 'Codex', 'Grok Build'], 'or', 'en'), 'Claude Code, Codex, or Grok Build');
  assert.equal(formatList(['Claude Code', 'Codex', 'Grok Build'], 'or', 'fr'), 'Claude Code, Codex ou Grok Build');
  assert.equal(formatList(['Claude Code', 'Codex'], 'and', 'fr'), 'Claude Code et Codex');
  assert.equal(formatList(['Codex'], 'and', 'en'), 'Codex');
});

test('the legal sentence is cut around its two links, in every language', () => {
  const before = getLocale();
  try {
    for (const tag of ['en', 'fr']) {
      setLocale(tag);
      const parts = splitAtSlots((vars) => t('onboarding.account.legal', vars), ['terms', 'privacy']);
      assert.deepEqual(parts.filter((p) => p.kind === 'slot').map((p) => (p.kind === 'slot' ? p.name : '')), ['terms', 'privacy'], tag);
      assert.ok(parts.every((p) => p.kind === 'slot' || !p.text.includes('\u0000')), tag);
    }
  } finally {
    setLocale(before);
  }
  assert.match(LEGAL_LINKS.terms, /^https:\/\//);
  assert.match(LEGAL_LINKS.privacy, /^https:\/\//);
});

test('an AI that just failed is never preselected, connected or not, and the free offer stays beside another one', () => {
  const codex = cli('codex', { label: 'Codex', path: '/bin/codex', signedIn: true });
  const inventory = { ...EMPTY_INVENTORY, backends: [backend('claude'), backend('codex'), backend('grok')] };
  const after = (failed: string | null) => ({ chosen: null, reopened: true, failed });
  const only = aiChoices([codex, offer], inventory, undefined, false, undefined, after('codex'));
  assert.equal(only.failed, 'codex');
  assert.equal(only.selected, undefined);
  assert.equal(only.free, true);
  assert.equal(aiChoices([codex, offer], inventory, 'codex', false, undefined, after('codex')).selected, 'codex', 'a click still chooses it');
  const other = aiChoices([codex, connected, offer], inventory, undefined, false, undefined, after('codex'));
  assert.equal(other.selected, 'claude');
  assert.equal(other.freeBeside, true);
  assert.equal(aiChoices([codex, connected, offer], inventory, undefined, false).freeBeside, false, 'a first visit is unchanged');
  assert.equal(aiChoices([{ ...codex, signedIn: false }, offer], inventory, undefined, false, undefined, after('codex')).failed, 'codex', 'its sign-in expired');
  assert.equal(aiChoices([offer], inventory, undefined, false, undefined, after('opencode')).failed, 'opencode');
  const local = { installed: true };
  const ollama = { ...inventory, local, backends: [{ ...backend('ollama-local'), brand: 'ollama' }] };
  assert.equal(aiChoices([offer], ollama, undefined, false, undefined, after('ollama-local')).failed, 'Ollama', 'its server stopped');
  assert.equal(aiChoices([codex, offer], inventory, undefined, false, undefined, after(null)).freeBeside, true, 'the agent could not be read');
});

type Server = { list: ProviderCli[]; requests: number; job: InstallJob | null;
  noOllama?: boolean;
  /** The signed-in account; none (nothing is remembered) unless a test says so. */
  user?: string;
  /** The AI the main agent runs on. */
  agentBackend?: string;
  offline?: boolean; failure?: boolean; models?: string[]; patch?: unknown; installs?: number; refuseSave?: boolean;
};

async function mountStep(server: Server, run: (ui: {
  click: (el: Element | null | undefined) => Promise<void>;
  until: (condition: () => boolean, what: string) => Promise<void>;
  $: (selector: string) => Element | null;
  text: () => string;
  steps: string[];
}) => Promise<void>, address = '?step=llm'): Promise<void> {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<div id="root"></div>', { url: `http://localhost/onboarding${address}`, pretendToBeVisual: true });
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const install = (key: string, value: unknown): void => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };
  for (const key of ['window', 'self', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'Event', 'CustomEvent', 'DocumentFragment'] as const) {
    install(key, (dom.window as unknown as Record<string, unknown>)[key]);
  }
  if (server.offline) Object.defineProperty(dom.window.navigator, 'onLine', { value: false });
  install('getComputedStyle', dom.window.getComputedStyle.bind(dom.window));
  install('sessionStorage', dom.window.sessionStorage);
  // The header's mascots are live: their shared frame runs on the window's clock.
  install('requestAnimationFrame', dom.window.requestAnimationFrame.bind(dom.window));
  install('cancelAnimationFrame', dom.window.cancelAnimationFrame.bind(dom.window));
  install('IS_REACT_ACT_ENVIRONMENT', true);
  install('fetch', async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url === '/api/ui/plugins') return Response.json({ plugins: [] });
    if (url === '/api/ui/backends/provider-clis') {
      server.requests += 1;
      return Response.json({ backends: server.list, jobs: {}, updateCheck: true });
    }
    if (url === '/api/ui/backends/catalog') return Response.json({ backends: [
      backend('claude', ['sonnet']), backend('grok'), backend('codex', ['chat']),
      backend('opencode', server.models ?? [FREE_MODEL, 'another']),
      ...(server.noOllama ? [] : [{ ...backend('ollama-local'), brand: 'ollama' }]),
    ] });
    if (url === '/api/ui/backends/binaries') return Response.json({ binaries: [] });
    if (url === '/api/ui/backends/custom/test') return Response.json({ outcome: 'ok', models: [] });
    if (url === '/api/ui/auth/me' && server.user) return Response.json({ user: { id: server.user }, needsSetup: false });
    if (url === '/api/ui/agents/seed' && server.agentBackend) return Response.json({ name: 'seed', backend: server.agentBackend });
    if (url === '/api/ui/setup/main-agent') return Response.json({ name: 'seed', status: 'pending' });
    if (url === '/api/ui/agents/seed/config' && init?.method === 'PATCH') {
      server.patch = JSON.parse(String(init.body));
      return Response.json({}, { status: server.refuseSave ? 409 : 200 });
    }
    const match = /^\/api\/ui\/backends\/provider-clis\/([^/]+)\/install$/.exec(url);
    if (match && init?.method === 'POST') {
      server.installs = (server.installs ?? 0) + 1;
      server.job = { name: match[1]!, command: 'install', state: 'running', startedAt: 1, finishedAt: null, lines: ['downloading'], dropped: 0, result: null };
      return Response.json({ job: server.job }, { status: 202 });
    }
    if (match) return Response.json({ job: { ...server.job, state: server.failure ? 'failed' : 'succeeded' } });
    return new Response(null, { status: 404 });
  });
  const React = await import('react');
  install('React', React);
  const before = getLocale();
  setLocale('en');
  const { createRoot } = await import('react-dom/client');
  const { OnboardingShell } = await import('./onboarding-shell');
  const { useOnboarding } = await import('./onboarding-context');
  const { LlmStep } = await import('./steps/llm');
  const h = React.createElement;
  const steps: string[] = [];
  const plain = (id: string) => function Plain() {
    const { step } = useOnboarding();
    React.useEffect(() => { steps.push(step); }, [step]);
    return h('section', { 'data-step': id });
  };
  const host = document.getElementById('root')!;
  const root = createRoot(host);
  try {
    await React.act(async () => {
      root.render(h(OnboardingShell, {
        steps: [
          { id: 'splash', Component: plain('splash') },
          { id: 'llm', Component: LlmStep },
          { id: 'agent', Component: plain('agent') },
        ],
        // Exercise the AI choices independently of service installation at the agent step.
        gate: ({ children }) => h(React.Fragment, null, children),
        companions: [],
      }));
    });
    await run({
      click: async (el) => {
        assert.ok(el, 'element to click');
        await React.act(async () => { (el as HTMLElement).click(); });
      },
      until: (condition, what) => waitUntil(React.act, condition, what),
      $: (selector) => host.querySelector(selector),
      text: () => host.textContent ?? '',
      steps,
    });
  } finally {
    await React.act(async () => { root.unmount(); });
    setLocale(before);
    dom.window.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  }
}

const backButton = (): Element | null =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent === t('onboarding.back')) ?? null;

test('without an installed CLI the rows are visible alongside Start for free', async () => {
  await mountStep({ list: [cli('pi'), offer], noOllama: true, requests: 0, job: null }, async (ui) => {
    await ui.until(() => !!ui.$('[data-free]'), 'free choice');
    assert.ok(ui.$('[data-provider-row="pi"]'));
    assert.ok(ui.$('[data-ollama]'));
    assert.equal(ui.$('[data-more]'), null);
  });
});

test('one list selects the connected AI, folds missing tools and keeps Ollama without a model unselected', async () => {
  const server: Server = { list: [grok, connected, cli('pi'), offer], requests: 0, job: null };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-continue]'), 'ready');
    assert.match(ui.$('h1')!.textContent!, /AI/);
    assert.equal(ui.$('[data-provider-row]')?.getAttribute('data-provider-row'), 'claude');
    assert.ok(ui.$('[data-provider-row="claude"] [aria-pressed=true]'));
    assert.equal(ui.$('[data-ollama] a'), null);
    assert.match(ui.$('[data-ollama]')!.textContent!, /Installed/);
    assert.equal(ui.$('[data-provider-row="pi"]'), null);
    await ui.click(ui.$('[data-more]'));
    assert.ok(ui.$('[data-provider-row="pi"]'));
    await ui.click(ui.$('[data-continue]'));
    await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent');
    assert.deepEqual(server.patch, { backend: 'claude', model: 'sonnet', permission_mode: 'auto' });
  });
});

test('a sign-in with unknown status leaves the explicit free choice and no skip', async () => {
  await mountStep({ list: [offer, grok], requests: 0, job: null }, async (ui) => {
    await ui.until(() => !!ui.$('[data-free]'), 'free choice');
    assert.match(ui.$('[data-provider-row="grok"]')!.textContent!, /Sign in/);
    assert.equal(ui.$('[data-continue], [data-anyway]'), null);
    await ui.click(backButton());
    await ui.until(() => !!ui.$('[data-step="splash"]'), 'welcome');
  });
});

test('the person can say an AI that cannot tell is signed in, and take it back', async () => {
  const server: Server = { list: [offer, grok], requests: 0, job: null };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-unproven="grok"]'), 'the row’s second way');
    await ui.click(ui.$('[data-unproven="grok"]'));
    assert.ok(ui.$('[data-continue]'));
    await ui.click(ui.$('[data-provider-row="grok"] [aria-pressed=true]'));
    assert.match(ui.$('[data-provider-row="grok"]')!.textContent!, /Sign in/);
    assert.ok(ui.$('[data-free]'));
    await ui.click(ui.$('[data-unproven="grok"]'));
    await ui.click(ui.$('[data-continue]'));
    await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent');
    assert.deepEqual(server.patch, { backend: 'grok', model: null, permission_mode: 'auto' });
  });
});

test('explicit install, progress, failure and retry save the exact choice and remove bypass before advancing', async () => {
  const server: Server = { list: [offer], requests: 0, job: null, failure: true };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-free]'), 'free choice');
    assert.equal(server.job, null);
    assert.match(ui.text(), /third-party.*external provider/);
    await ui.click(ui.$('[data-free]'));
    assert.match(ui.text(), /Installing OpenCode/);
    await ui.until(() => !!ui.$('[role=alert]'), 'install failure');
    assert.equal(server.patch, undefined);
    assert.ok(ui.$('[data-anyway]'), 'no network the browser knows of: the person is not held');
    assert.match(ui.text(), /won’t answer/);
    server.failure = false;
    await ui.click(ui.$('[data-free]'));
    await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent after retry');
    assert.equal(server.installs, 2);
    assert.deepEqual(server.patch, { backend: 'opencode', model: FREE_MODEL, permission_mode: 'acceptEdits' });
  });
});

test('OpenCode 2 is left untouched, including when it appears after the free offer', async () => {
  const unsupported = { ...offer, path: '/bin/opencode', version: '2.6.7', unsupportedVersion: true, installable: false };
  for (const late of [false, true]) {
    const server: Server = { list: [late ? offer : unsupported], requests: 0, job: null };
    await mountStep(server, async (ui) => {
      if (late) {
        await ui.until(() => !!ui.$('[data-free]'), 'free choice');
        server.list = [unsupported];
        await ui.click(ui.$('[data-free]'));
      }
      await ui.until(() => !!ui.$('[data-free-unsupported]'), 'unsupported version');
      assert.match(ui.text(), /OpenCode 1\.x.*OpenCode 2\.x.*won’t replace/);
      assert.ok(ui.$('[data-free-unsupported] a[href*="/usage/opencode"]'));
      assert.ok(ui.$('[data-anyway]'));
      assert.equal(ui.$('[data-free]'), null);
      assert.equal(server.job, null);
      assert.equal(server.patch, undefined);
    });
  }
});

test('an installed copy is reused and withdrawal or a refused write never silently advances', async () => {
  const server: Server = { list: [{ ...offer, path: '/bin/opencode' }], models: ['opencode/other-free'], requests: 0, job: null };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-free]'), 'free choice');
    await ui.click(ui.$('[data-free]'));
    assert.match(ui.text(), /DeepSeek is unavailable/);
    assert.equal(server.patch, undefined);
    server.models = [FREE_MODEL, 'another'];
    server.refuseSave = true;
    await ui.click(ui.$('[data-free]'));
    assert.match(ui.text(), /save your choice/);
    assert.equal(server.job, null);
    assert.equal(ui.$('[data-step="agent"]'), null);
  });
});

test('offline warns before going on without configuring an AI', async () => {
  const server: Server = { list: [offer], requests: 0, job: null, offline: true };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-anyway]'), 'offline fallback');
    assert.match(ui.text(), /won’t answer/);
    assert.equal(ui.$('[data-free]'), null);
    await ui.click(ui.$('[data-anyway]'));
    await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent');
    assert.equal(server.patch, undefined);
  });
});

const codexRow = cli('codex', { label: 'Codex', path: '/bin/codex', signedIn: true });

test('reopened after a failure, the AI that failed is not selected and says so, with the free offer on screen', async () => {
  const from = '?step=llm&from=welcome';
  await mountStep({ list: [codexRow, offer], requests: 0, job: null, agentBackend: 'codex' }, async (ui) => {
    await ui.until(() => !!ui.$('[data-free]'), 'the free offer');
    assert.equal(ui.$('[aria-pressed=true]'), null);
    assert.equal(ui.$('[data-just-failed="codex"]')?.textContent, 'Codex just failed.');
    assert.equal(ui.$('[data-continue]'), null);
    await ui.click(ui.$('[data-provider-row="codex"] [aria-pressed=false]'));
    assert.ok(ui.$('[data-continue]'), 'it can still be tried again');
    assert.ok(ui.$('[data-free]'), 'the offer stays');
  }, from);
  const server: Server = { list: [codexRow, connected, offer], requests: 0, job: null, agentBackend: 'codex' };
  await mountStep(server, async (ui) => {
    await ui.until(() => !!ui.$('[data-continue]'), 'another AI is ready');
    assert.ok(ui.$('[data-provider-row="claude"] [aria-pressed=true]'));
    assert.equal(ui.$('[data-free]')?.textContent, 'Start for free');
    await ui.click(ui.$('[data-free]'));
    await ui.until(() => !!server.patch, 'the free choice is saved');
    assert.equal(sessionStorage.getItem('timon.setup.chat.free'), '1');
    assert.deepEqual(server.patch, { backend: 'opencode', model: FREE_MODEL, permission_mode: 'acceptEdits' });
  }, from);
});

test('Back from the agent step shows the AI picked before, the free offer included, for that account only', async () => {
  const back = async (server: Server, pickIt: string, then: (ui: { $: (selector: string) => Element | null }) => void): Promise<void> => {
    await mountStep(server, async (ui) => {
      await ui.until(() => !!ui.$(pickIt), pickIt);
      await ui.click(ui.$(pickIt));
      if (!ui.$('[data-step="agent"]') && ui.$('[data-continue]')) await ui.click(ui.$('[data-continue]'));
      await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent');
      await ui.click(backButton());
      await ui.until(() => !!ui.$('[data-continue]'), 'the earlier choice');
      then(ui);
      // The instance was reset: another account, nothing chosen.
      if (server.user !== 'u1') return;
      await ui.click(ui.$('[data-continue]'));
      await ui.until(() => !!ui.$('[data-step="agent"]'), 'agent again');
      server.user = 'u2';
      await ui.click(backButton());
      await ui.until(() => !!ui.$('[data-free], [data-continue]'), 'a first visit');
      assert.equal(ui.$('[data-free-row]'), null);
    });
  };
  await back({ list: [{ ...offer, path: '/bin/opencode', label: 'OpenCode' }], requests: 0, job: null, user: 'u1' }, '[data-free]', (ui) => {
    assert.ok(ui.$('[data-free-row] [aria-pressed=true]'), 'the free offer is the current choice');
    assert.match(ui.$('[data-free-row]')!.textContent!, /OpenCode.*Free, with DeepSeek/);
    assert.equal(ui.$('[data-free]'), null);
  });
  await back({ list: [connected, codexRow, offer], requests: 0, job: null, user: 'u1' }, '[data-provider-row="codex"] [aria-pressed=false]', (ui) => {
    assert.ok(ui.$('[data-provider-row="codex"] [aria-pressed=true]'), 'not the first connected one');
  });
});
