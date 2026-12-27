/**
 * The daemon side of a voice call opened through the Codex CLI: what the page
 * asks of the package's own routes (`codex/engine-routes.ts`). Audio and the
 * data channel stay the browser's; what the voice says and the hang-up go
 * through the daemon.
 */
/** `ctx.api`: a path under the package's routes. */
export type Api = (path: string, init?: RequestInit) => Promise<Response>;

/** After a failed poll. */
const RETRY_MS = 1_000;
/** Consecutive failed polls before the call is given up. */
const MAX_FAILURES = 5;

/** Whether Codex can open a session for this person, and GPT-Live is turned on. */
export type CodexStatus = {
  state: 'cli_missing' | 'cli_outdated' | 'no_account' | 'signed_out' | 'ready';
  version?: string;
  required: string;
  enabled: boolean;
  pace: 'calm' | 'normal' | 'fast';
};

export async function readStatus(api: Api): Promise<CodexStatus | null> {
  try {
    const res = await api('status', { cache: 'no-store' });
    return res.ok ? await res.json() as CodexStatus : null;
  } catch {
    return null;
  }
}

/** `label`: the account's name in Timon, `null` for the sign-in of the computer Timon runs on. */
export type CodexAccount = { id: string; label: string | null; usable: boolean; reopensAt: number | null };

export async function readAccounts(api: Api): Promise<CodexAccount[]> {
  const res = await api('accounts', { cache: 'no-store' });
  if (!res.ok) throw new Error('the accounts could not be read');
  return (await res.json() as { accounts: CodexAccount[] }).accounts;
}

const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const call = (id: string): string => `calls/${encodeURIComponent(id)}`;

export type Opened = { ok: true; sdp: string } | { ok: false; code: string };

const codeOf = (body: unknown): string => {
  const code = (body as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : '';
};

export async function openSession(
  api: Api, callId: string, input: { sdp: string; instructions: string; history: unknown; account?: string }, signal: AbortSignal,
): Promise<Opened> {
  const res = await api(call(callId), { ...json(input), signal });
  const body = await res.json().catch(() => null) as { sdp?: unknown } | null;
  return res.ok && typeof body?.sdp === 'string' ? { ok: true, sdp: body.sdp } : { ok: false, code: codeOf(body) };
}

type Poll = {
  events?: Array<{ seq?: unknown; type?: unknown; id?: unknown; request?: unknown }>;
  ended?: { error?: unknown } | null;
};

/**
 * Asks for the session's events until it ends or `signal` aborts. `ended` is
 * given the code of the reason, `null` without one, `'unreachable'` when the
 * daemon no longer answers.
 */
export async function watchSession(
  api: Api, callId: string, handlers: { delegation(id: string, request: string): void; ended(code: string | null): void },
  signal: AbortSignal, retryMs = RETRY_MS,
): Promise<void> {
  let after = 0;
  let failures = 0;
  while (!signal.aborted) {
    let body: Poll;
    try {
      const res = await api(`${call(callId)}/events?after=${after}`, { cache: 'no-store', signal });
      const answer: unknown = await res.json();
      // Gone for good: asking again would not bring it back.
      if (res.status === 404 || res.status === 401 || res.status === 403) {
        if (!signal.aborted) handlers.ended(codeOf(answer) || 'unreachable');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      body = answer as Poll;
    } catch {
      if (signal.aborted) return;
      failures += 1;
      if (failures >= MAX_FAILURES) { handlers.ended('unreachable'); return; }
      await new Promise((resolve) => setTimeout(resolve, retryMs));
      continue;
    }
    failures = 0;
    if (signal.aborted) return;
    for (const event of body.events ?? []) {
      if (typeof event.seq === 'number') after = Math.max(after, event.seq);
      if (event.type === 'delegation' && typeof event.id === 'string') {
        handlers.delegation(event.id, typeof event.request === 'string' ? event.request : '');
      }
    }
    if (body.ended) { handlers.ended(body.ended.error ? codeOf(body.ended.error) : null); return; }
  }
}

/** Whether the daemon handed these words to the voice. */
export async function sayInSession(api: Api, callId: string, text: string, kind: 'answer' | 'note' | 'notice'): Promise<boolean> {
  try {
    return (await api(`${call(callId)}/say`, json({ text: text.slice(0, 4_000), kind }))).ok;
  } catch {
    return false;
  }
}

/** `keepalive`: still sent while the page is being closed. */
export function closeSession(api: Api, callId: string): void {
  void api(call(callId), { method: 'DELETE', keepalive: true }).catch(() => { /* the call package ends a call nobody asks about */ });
}
