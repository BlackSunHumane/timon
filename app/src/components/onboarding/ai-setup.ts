import { defaultPermissionModeFor, FREE_BACKEND, supportedPermissionModesFor, type CatalogBackend } from '@/lib/backends';
import { fetchBinaries } from '@/lib/backend-binaries';
import {
  checkProviderClis, fetchProviderCliInstall, fetchProviderClis, ProviderCliError, startProviderCliInstall,
  type InstallJob, type ProviderCli,
} from '@/lib/provider-clis';
import { MAIN_AGENT_STATUS_PATH, agentConfigPath, loadMainAgent } from './agent-create';
import { freeModelState, localChoice, type AiPick, type FreeStep, type Inventory, type PreviousAi } from './llm-choice';
import { draftOwner, readDraft, writeDraft } from './setup-draft';

/**
 * What came before this visit of the step. Reopened by the welcome: the AI the
 * agent runs on, the one that did not work. Else the one picked in this tab,
 * which the agent alone cannot tell: its seed names an AI nobody chose.
 */
export async function readPreviousAi(reopened: boolean): Promise<PreviousAi> {
  if (reopened) return { chosen: null, reopened, failed: (await loadMainAgent()).backend };
  return { chosen: readDraft(await draftOwner()).ai ?? null, reopened, failed: null };
}

/** The row picked, for "Back" and a reload. */
export async function rememberAi(row: string): Promise<void> {
  writeDraft(await draftOwner(), { ai: row });
}

async function catalog(signal: AbortSignal): Promise<CatalogBackend[]> {
  const res = await fetch('/api/ui/backends/catalog', { cache: 'no-store', signal });
  if (!res.ok) throw new Error('catalog unavailable');
  const body = await res.json() as { backends: CatalogBackend[] };
  return body.backends;
}

export async function readInventory(signal: AbortSignal): Promise<Inventory> {
  const [backends, binaries] = await Promise.all([catalog(signal), fetchBinaries().catch(() => [])]);
  // Probe from the daemon's machine, which may be different from the browser's.
  let models: string[] = [];
  if (localChoice(backends, binaries, []).installed) {
    const res = await fetch('/api/ui/backends/custom/test', {
      method: 'POST', signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ protocol: 'openai-responses', baseUrl: 'http://127.0.0.1:11434/v1' }),
    }).catch(() => null);
    if (res?.ok) {
      const body = await res.json() as { outcome: string; models?: string[] };
      if (body.outcome === 'ok') models = body.models ?? [];
    }
  }
  return { binaries, backends, local: localChoice(backends, binaries, models) };
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 1000));

/** How long the live model list may take: a first start of the CLI is slow on a small machine. */
const CHECKS = 60;

/** The first list starts the version check in the background. Wait for it before
 * using an installed copy, even when the machine has only just started. */
export async function freeCli(list?: ProviderCli[]): Promise<ProviderCli | undefined> {
  const installed = (list ?? (await fetchProviderClis()).backends).find((cli) => cli.name === FREE_BACKEND);
  if (!installed?.path || installed.version || installed.unsupportedVersion) return installed;
  const checked = await checkProviderClis().catch(() => null);
  return checked?.backends.find((cli) => cli.name === FREE_BACKEND) ?? installed;
}

/** Only called by the explicit offer button. A retry can rejoin a running install, and never
 * installs again over a copy the previous try already put there. */
export async function prepareFree(
  progress: (step: FreeStep) => void, signal: AbortSignal, acceptUnverified = false,
): Promise<'offered' | 'withdrawn' | 'unverified' | 'failed' | 'unsupported'> {
  const cli = await freeCli();
  signal.throwIfAborted();
  if (cli?.unsupportedVersion) return 'unsupported';
  if (!cli?.path) {
    progress('installing');
    let job: InstallJob;
    try {
      job = await startProviderCliInstall(FREE_BACKEND);
    } catch (error) {
      if (error instanceof ProviderCliError && error.code === 'unsupported_version') return 'unsupported';
      throw error;
    }
    while (job.state === 'running') {
      await pause();
      signal.throwIfAborted();
      job = await fetchProviderCliInstall(FREE_BACKEND);
    }
    if (job.state !== 'succeeded') return 'failed';
    if ((await freeCli())?.unsupportedVersion) return 'unsupported';
  } else if (acceptUnverified) {
    return 'offered';
  }
  progress('checking');
  // The first catalog read can itself start the asynchronous ACP probe.
  let known = false;
  for (let attempt = 0; attempt < CHECKS; attempt++) {
    signal.throwIfAborted();
    const entry = (await catalog(signal)).find((b) => b.id === FREE_BACKEND);
    const state = freeModelState(entry);
    if (state !== 'checking') return state;
    known = !!entry;
    await pause();
  }
  return known ? 'unverified' : 'failed';
}

/** The mode the agent starts in on `pick`: the product's default there, never bypass.
 * The free offer is named apart: before its install the catalog may not list it. */
export function startingMode(pick: AiPick, backends: CatalogBackend[]): string {
  if (pick.backend === FREE_BACKEND) return 'acceptEdits';
  return defaultPermissionModeFor(supportedPermissionModesFor({ defaultBackend: '', backends }, pick.backend));
}

/** The agent step can switch daemon and reload the page. Store the choice on
 * the seed before its rename, with the mode and model in the same write: coming
 * back to choose another AI must not keep the mode of the previous one. */
export async function saveChoice(pick: AiPick, mode: string, signal: AbortSignal): Promise<void> {
  const res = await fetch(MAIN_AGENT_STATUS_PATH, { cache: 'no-store', signal });
  if (!res.ok) throw new Error('main agent unavailable');
  const { name } = await res.json() as { name?: string };
  if (!name) throw new Error('missing main agent');
  const saved = await fetch(agentConfigPath(name), {
    method: 'PATCH', signal, headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ backend: pick.backend, model: pick.model, permission_mode: mode }),
  });
  if (!saved.ok) throw new Error('choice refused');
}
