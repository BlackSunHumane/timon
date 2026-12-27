/**
 * The "Choose your AI" step, pure (docs/ONBOARDING-LLM.md): which AIs can be
 * chosen, in which order, and whether the free offer or going on without an AI shows.
 */
import { BRAND } from '@/lib/brand';
import { FREE_BACKEND, FREE_MODEL, type CatalogBackend } from '@/lib/backends';
import type { BackendBinary } from '@/lib/backend-binaries';
import { providerCliStatus, type ProviderCli } from '@/lib/provider-clis';
import type { OnboardingScreenDetail } from '@/lib/usage-events';

export type AiPick = { backend: string; model: string | null };
export type LocalState = { installed: boolean; pick?: AiPick; needsRunner?: string };
export type Inventory = { backends: CatalogBackend[]; binaries: BackendBinary[]; local: LocalState };
export const EMPTY_INVENTORY: Inventory = { backends: [], binaries: [], local: { installed: false } };

/** Ollama's list says nothing of what a model does: an embedding model, often the only one there, cannot chat. */
const EMBEDDING = /embed|minilm|(^|\/)bge-|rerank/i;

const isLocalProfile = (b: CatalogBackend): boolean => b.brand === 'ollama' && b.id === b.brand + '-local';

export function localChoice(backends: CatalogBackend[], binaries: BackendBinary[], models: string[]): LocalState {
  // The host activates the local profile only when it finds the Ollama
  // binary. A stopped server and an empty model list are both installed.
  const entry = backends.find(isLocalProfile);
  if (!entry) return { installed: false };
  const runner = binaries.find((b) => b.backends.includes(entry.id));
  const local = models.filter((m) => m && !/[:-]cloud$/i.test(m) && !EMBEDDING.test(m));
  if (!local.length || !runner) return { installed: true };
  if (!runner.path) return { installed: true, needsRunner: runner.cmd };
  const model = entry.defaultModel && local.includes(entry.defaultModel) ? entry.defaultModel : local[0]!;
  return { installed: true, pick: { backend: entry.id, model } };
}

/** What a CLI's row chooses. A program may serve several profiles: never borrow
 * its sign-in for an API-key profile on the same program, nor match a profile
 * by name when the daemon says another program runs it (`kimi`). */
function pickFor(cli: ProviderCli, { backends, binaries }: Inventory): AiPick | undefined {
  const binary = binaries.find((b) => b.cmd === cli.name);
  const own = backends.filter((b) => !b.custom && !b.instanceOf && (binary ? binary.backends.includes(b.id) : b.id === cli.name));
  const entry = own.find((b) => b.id === cli.name) ?? own[0];
  return entry && { backend: entry.id, model: entry.defaultModel };
}

/**
 * What came before this visit of the step. `chosen`: the row picked earlier in
 * this tab (`FREE_BACKEND` for the free offer), which "Back" and a reload find
 * again. `reopened`: the welcome sent the person back here because the agent's
 * AI did not work; `failed` is that backend, when the agent could be read.
 */
export type PreviousAi = { chosen: string | null; reopened: boolean; failed: string | null };
export const NO_PREVIOUS_AI: PreviousAi = { chosen: null, reopened: false, failed: null };

const FREE_PICK: AiPick = { backend: FREE_BACKEND, model: FREE_MODEL };

/** The row of the AI that failed, connected or not: a sign-in that expired has no pick any more. */
function failedRow(failed: string | null, clis: ProviderCli[], inventory: Inventory): string | undefined {
  if (!failed || failed === FREE_BACKEND) return failed ?? undefined;
  if (inventory.backends.some((b) => b.id === failed && isLocalProfile(b))) return OLLAMA_NAME;
  return clis.find((cli) => pickFor(cli, inventory)?.backend === failed)?.name;
}

/**
 * `preferred`: the row clicked in this visit, `null` for one let go,
 * `undefined` before any click: the earlier choice stands.
 */
export function aiChoices(
  clis: ProviderCli[], inventory: Inventory, preferred: string | null | undefined, offline: boolean, error?: AiError, previous: PreviousAi = NO_PREVIOUS_AI,
) {
  const picks = new Map<string, AiPick>();
  // Some CLIs cannot say whether they are signed in. They are never counted as
  // ready, but the person who knows better can still choose one.
  const unproven = new Map<string, AiPick>();
  for (const cli of clis) {
    if (cli.unsupportedVersion || cli.name === FREE_BACKEND) continue;
    const status = providerCliStatus(cli);
    const pick = status === 'connected' || status === 'available' ? pickFor(cli, inventory) : undefined;
    if (pick) (status === 'connected' ? picks : unproven).set(cli.name, pick);
  }
  if (inventory.local.pick) picks.set(OLLAMA_NAME, inventory.local.pick);
  const offer = clis.find((cli) => cli.name === FREE_BACKEND);
  const unsupported = offer?.unsupportedVersion || error === 'unsupported';
  const free = !offline && !!offer && !unsupported && !!(offer.path || offer.installable);
  const failed = failedRow(previous.failed, clis, inventory);
  const wanted = preferred === undefined ? previous.chosen : preferred;
  const pickOf = (row: string): AiPick | undefined => (row === FREE_BACKEND && free ? FREE_PICK : picks.get(row) ?? unproven.get(row));
  // The AI that just failed is never the one offered first; a click still chooses it.
  const selected = wanted && pickOf(wanted) ? wanted : [...picks.keys()].find((row) => row !== failed);
  const ready = selected ? pickOf(selected) : undefined;
  const rows = clis.filter((cli) => cli !== offer || (!free && !unsupported))
    .sort((a, b) => Number(picks.has(b.name)) - Number(picks.has(a.name)) || Number(!!b.path) - Number(!!a.path));
  return {
    picks, unproven, selected, ready, rows, free, unsupported, failed, installed: rows.some((cli) => !!cli.path),
    /** The free offer was picked earlier: a row of its own, so it reads as the other choices do. */
    freeRow: free && previous.chosen === FREE_BACKEND ? offer : undefined,
    /** After a failure the free offer stays on screen, whatever else is connected. */
    freeBeside: free && previous.reopened && !!ready,
    // A browser can call itself online with no way out: an offer that just failed is not possible either.
    skip: (!ready || selected === FREE_BACKEND) && (!free || error === 'failed' || error === 'withdrawn'),
  };
}

export type FreeStep = 'installing' | 'checking' | 'saving';
/** `unverified`: the live list never came. The daemon asks for it again only half an hour later, so
 * a second click goes on: the mission itself stops before sending anything if the model is gone. */
export type AiError = 'failed' | 'withdrawn' | 'unverified' | 'saveFailed' | 'unsupported';

export function freeModelState(entry: CatalogBackend | undefined): 'checking' | 'withdrawn' | 'offered' {
  if (!entry?.models.length) return 'checking';
  if (!entry.models.some((m) => m.slug === FREE_MODEL)) return 'withdrawn';
  // The profile ships just DeepSeek as a static fallback. Wait for discovery
  // instead of treating that one entry as evidence of a live offer.
  return entry.models.length === 1 && entry.models[0]?.presetLabel ? 'checking' : 'offered';
}

/** How the person left the step with an AI, for the onboarding funnel. */
export function llmOutcome(pick: AiPick, kind: 'connected' | 'unproven' | 'local'): OnboardingScreenDetail {
  const detail: OnboardingScreenDetail = {
    llmChoice: kind === 'local' ? 'local' : 'plan', connection: kind === 'unproven' ? 'unknown' : 'ok',
  };
  // The shape the daemon accepts for a name; anything else is not reported at all.
  return /^[a-z][a-z0-9-]{0,31}$/.test(pick.backend) ? { ...detail, backend: pick.backend } : detail;
}

/** Why the person went on without one. */
export function skipOutcome(clis: readonly ProviderCli[] | null | undefined): OnboardingScreenDetail {
  const failureCode = !clis ? 'unreachable'
    : clis.some((cli) => providerCliStatus(cli) === 'not-connected') ? 'signed_out' : 'not_installed';
  return { llmChoice: 'plan', connection: 'failed', failureCode };
}

export const LEGAL_LINKS = {
  terms: `https://${BRAND.domain}/terms`,
  privacy: `https://docs.${BRAND.domain}/usage/privacy`,
} as const;

/** A product name, the same in every language. */
export const OLLAMA_NAME = 'Ollama';

/** Ollama's own download page: Timon does not install it, nor run its installer. */
export const OLLAMA_DOWNLOAD_URL = 'https://ollama.com/download';

/**
 * A message with links in it: the translated sentence is cut at its
 * placeholders, so each link keeps its own translated label wherever the
 * language puts it.
 */
export type TextPart = { kind: 'text'; text: string } | { kind: 'slot'; name: string };

const MARK = '\u0000';

export function splitAtSlots(render: (vars: Record<string, string>) => string, names: readonly string[]): TextPart[] {
  const vars = Object.fromEntries(names.map((name) => [name, `${MARK}${name}${MARK}`]));
  const parts = render(vars).split(MARK);
  return parts.flatMap((piece, i): TextPart[] => {
    if (i % 2 === 1 && names.includes(piece)) return [{ kind: 'slot', name: piece }];
    return piece ? [{ kind: 'text', text: piece }] : [];
  });
}
