'use client';

import { Fragment, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowRight, Check, ChevronDown, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandMark } from '@/components/brand-mark';
import { AgentMascotHost } from '@/components/mascot/agent-mascot';
import type { AgentLook } from '@/components/mascot/agent-look';
import { ProviderCliCards } from '@/components/provider-cli/provider-cli-cards';
import { FREE_BACKEND, FREE_MODEL } from '@/lib/backends';
import { BRAND } from '@/lib/brand';
import type { ProviderCli } from '@/lib/provider-clis';
import { t } from '@/lib/i18n';
import {
  aiChoices, EMPTY_INVENTORY, llmOutcome, OLLAMA_DOWNLOAD_URL, OLLAMA_NAME, skipOutcome,
  type AiError, type AiPick, type FreeStep, type Inventory, type PreviousAi,
} from '../llm-choice';
import { freeCli, prepareFree, readInventory, readPreviousAi, rememberAi, saveChoice, startingMode } from '../ai-setup';
import { useOnboarding, useOnboardingBack } from '../onboarding-context';
import { reopenedFromWelcome } from '../onboarding-flow';
import { rememberFreeStart } from '../setup-entry';
import { TelemetryNotice } from '../telemetry-notice';

/** The row above the title: a small crowd of every skull, standing on one line. */
const TEAM: readonly { look: Partial<AgentLook>; size: number }[] = [
  { look: { shape: 'round', color: '#7ed957', eyes: 'happy' }, size: 54 },
  { look: { shape: 'squircle', color: '#ff5fbf', eyes: 'big' }, size: 38 },
  { look: { shape: 'hex', color: '#d4a373', eyes: 'pill', acc: 'loupe' }, size: 64 },
  { look: { shape: 'round', color: '#8a5a3b', eyes: 'wink', acc: 'coffee' }, size: 92 },
  { look: { shape: 'gem', color: '#a35bff', eyes: 'star' }, size: 70 },
  { look: { shape: 'squircle', color: '#3fa9ff', eyes: 'surprised' }, size: 36 },
  { look: { shape: 'cloud', color: '#ffc233', eyes: 'squint', acc: 'pen' }, size: 50 },
];

export function LlmStep(): ReactElement {
  const { next, setOutcome } = useOnboarding();
  const [list, setList] = useState<ProviderCli[] | null>();
  const [inventory, setInventory] = useState<Inventory>();
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const [expanded, setExpanded] = useState(false);
  const [previous, setPrevious] = useState<PreviousAi>();
  const [preferred, setPreferred] = useState<string | null>();
  const [busy, setBusy] = useState<FreeStep>();
  const [error, setError] = useState<AiError>();
  const action = useRef<AbortController | null>(null);
  const moreRows = useRef<HTMLDivElement>(null);
  const onBackends = useCallback((answer: ProviderCli[] | null) => setList(answer), []);

  useEffect(() => {
    if (!list) return;
    const offer = list.find((cli) => cli.name === FREE_BACKEND);
    if (!offer?.path || offer.version || offer.unsupportedVersion) return;
    void freeCli(list).then((checked) => {
      if (checked?.unsupportedVersion) {
        setList((current) => current === list ? list.map((cli) => cli === offer ? checked : cli) : current);
      }
    });
  }, [list]);

  useEffect(() => {
    let live = true;
    void readPreviousAi(reopenedFromWelcome(window.location.search)).then((value) => { if (live) setPrevious(value); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!list) return;
    const controller = new AbortController();
    void readInventory(controller.signal).catch(() => EMPTY_INVENTORY).then((value) => {
      if (!controller.signal.aborted) setInventory(value);
    });
    return () => controller.abort();
  }, [list]);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      action.current?.abort();
    };
  }, []);
  // The rows unfolded land below the fold on a small screen: bring them in, or the click seems to do nothing.
  useEffect(() => { if (expanded) moreRows.current?.scrollIntoView?.({ block: 'nearest' }); }, [expanded]);
  useOnboardingBack(() => busy === 'saving');
  // Nothing is selected before the earlier choice is known: the selection would jump.
  const known = previous && inventory ? inventory : EMPTY_INVENTORY;
  const { local } = known;
  const { rows, picks, unproven, selected, ready, free, unsupported, freeRow, freeBeside, failed, installed, skip } = aiChoices(
    list ?? [], known, preferred, offline, error, previous,
  );
  const loaded = !!previous && (list === null || (!!list && !!inventory));
  // The free offer's trouble says nothing once another AI is chosen, unless the offer is still on screen.
  const shownError = ready && selected !== FREE_BACKEND && !freeBeside && error !== 'saveFailed' ? undefined : error;

  async function choose(pick: AiPick, kind: 'connected' | 'unproven' | 'local') {
    if (action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setError(undefined);
    let saving = false;
    try {
      if (pick.backend === FREE_BACKEND) {
        setBusy('checking');
        const result = await prepareFree(setBusy, controller.signal, error === 'unverified');
        if (controller.signal.aborted) return;
        if (result !== 'offered') { setError(result); return; }
      }
      saving = true;
      setBusy('saving');
      await saveChoice(pick, startingMode(pick, inventory?.backends ?? []), controller.signal);
      if (!previous?.reopened) await rememberAi(pick.backend === FREE_BACKEND ? FREE_BACKEND : selected!);
      if (controller.signal.aborted) return;
      rememberFreeStart(pick.backend === FREE_BACKEND);
      setOutcome(llmOutcome(pick, kind));
      next();
    } catch {
      if (!controller.signal.aborted) setError(saving ? 'saveFailed' : 'failed');
    } finally {
      action.current = null;
      setBusy(undefined);
    }
  }

  const select = (name: string, label: string) => (
    <Button type="button" size="sm" variant={selected === name ? 'secondary' : 'ghost'}
      aria-pressed={selected === name} aria-label={t('onboarding.llm.choose', { name: label })}
      disabled={!!busy} onClick={() => {
        // An unproven AI is let go by a second click: its row gets "Sign in" back.
        setPreferred(selected === name && unproven.has(name) ? null : name);
        setError(undefined);
      }}>
      {selected === name && <Check className="size-4" aria-hidden />}
      {selected === name ? t('onboarding.llm.selected') : t('onboarding.llm.select')}
    </Button>
  );

  /** Said under the row of the AI the welcome came back from. */
  const justFailed = (row: string, label: string) => failed === row && (
    <p data-just-failed={row} className="pb-2 pl-[52px] pr-2 text-xs text-amber-700 dark:text-amber-300">{t('onboarding.llm.justFailed', { name: label })}</p>
  );

  const freeOffer = (
    <>
      {failed === FREE_BACKEND && (
        <p data-just-failed={FREE_BACKEND} className="text-xs text-amber-700 dark:text-amber-300">{t('onboarding.llm.justFailed', { name: 'OpenCode' })}</p>
      )}
      <Button type="button" variant={installed || freeBeside ? 'secondary' : 'default'} data-free
        onClick={() => void choose({ backend: FREE_BACKEND, model: FREE_MODEL }, 'connected')}>
        {freeBeside || !error ? t('onboarding.llm.free') : error === 'unverified' ? t('onboarding.continue') : t('providerClis.retry')}
      </Button>
      <p className="max-w-[420px] text-xs leading-relaxed text-muted-foreground">{t('onboarding.llm.notice')}</p>
    </>
  );

  const localSection = (
    <section aria-label={OLLAMA_NAME} data-ollama className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted/50">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background">
        <BrandMark brand="ollama" className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium">{OLLAMA_NAME}</span>
        <span className="block text-xs text-muted-foreground">
          {local.pick ? t('onboarding.llm.localReady', { model: local.pick.model ?? '' })
            : local.needsRunner ? t('onboarding.llm.runner', { name: local.needsRunner })
            : local.installed ? t('onboarding.llm.noModel') : t('onboarding.llm.local')}
        </span>
      </span>
      {local.pick && select(OLLAMA_NAME, OLLAMA_NAME)}
      {!local.installed && (
        <a href={OLLAMA_DOWNLOAD_URL} target="_blank" rel="noreferrer noopener"
          className="inline-flex h-8 items-center gap-1 rounded-md bg-secondary px-3 text-xs font-medium text-secondary-foreground hover:bg-secondary/80">
          {t('providerClis.install')}<ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </section>
  );
  const localRow = <>{localSection}{justFailed(OLLAMA_NAME, OLLAMA_NAME)}</>;
  const showAll = loaded && !installed && !local.installed && !freeRow && !picks.size;
  const more = !showAll && (!local.installed || rows.some((cli) => !cli.path));

  return (
    <section className="flex max-h-full min-h-0 w-[min(520px,100%)] flex-col items-center gap-3 px-3 text-center" data-llm-step>
      <div className="flex shrink-0 items-end justify-center gap-2" aria-hidden>
        {TEAM.map((member, i) => (
          <div key={i} className="timon-onboarding-drop" style={{ animationDelay: `${0.06 * i}s` }}>
            <AgentMascotHost look={member.look} size={Math.round(member.size * 0.7)} live fit shadow={false} />
          </div>
        ))}
      </div>
      <div className="shrink-0">
        <h1 className="text-[clamp(28px,5vh,38px)] font-bold leading-tight tracking-tight">{t('onboarding.llm.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('onboarding.llm.subtitle')}</p>
      </div>
      <ProviderCliCards mode="onboarding" disabled={!!busy} onBackends={onBackends} renderRows={(row) => (
        <>
          {freeRow && (
            <div data-free-row>
              {row(freeRow, select(FREE_BACKEND, freeRow.label))}
              <p className="pb-2 pl-[52px] pr-2 text-xs text-muted-foreground">{t('onboarding.llm.freeChosen')}</p>
            </div>
          )}
          {rows.filter((cli) => picks.has(cli.name)).map((cli) => (
            <Fragment key={cli.name}>{row(cli, select(cli.name, cli.label))}{justFailed(cli.name, cli.label)}</Fragment>
          ))}
          {local.pick && localRow}
          {rows.filter((cli) => cli.path && !picks.has(cli.name)).map((cli, i) => (
            <Fragment key={cli.name}>
              {row(cli, selected === cli.name ? select(cli.name, cli.label) : undefined, !ready && i === 0)}
              {justFailed(cli.name, cli.label)}
              {unproven.has(cli.name) && selected !== cli.name && (
                <button type="button" disabled={!!busy} data-unproven={cli.name}
                  className="mb-2 ml-[52px] block text-left text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  onClick={() => { setPreferred(cli.name); setError(undefined); }}>
                  {t('onboarding.llm.unproven', { name: cli.label })}
                </button>
              )}
            </Fragment>
          ))}
          {local.installed && !local.pick && localRow}
          {(showAll || expanded) && (
            <div ref={moreRows} className="scroll-mb-12">
              {rows.filter((cli) => !cli.path).map((cli) => row(cli))}
              {!local.installed && localRow}
            </div>
          )}
          {more && (
            // Held at the bottom of the list: on a small screen it was cut, and nothing said there was more.
            // It covers the list's own padding (`p-1.5`), so no row shows through under it.
            <div className="sticky -bottom-1.5 -mx-1.5 -mb-1.5 bg-card p-1.5">
              <button type="button" className="flex w-full items-center justify-center gap-1 rounded-xl py-2.5 text-sm font-medium hover:bg-muted"
                aria-expanded={expanded} onClick={() => setExpanded(!expanded)} data-more>
                {expanded ? t('onboarding.llm.less') : t('onboarding.llm.more')}
                <ChevronDown className={expanded ? 'size-4 rotate-180' : 'size-4'} aria-hidden />
              </button>
            </div>
          )}
        </>
      )} />
      {loaded && (
        <div className="flex shrink-0 flex-col items-center gap-2" aria-live="polite">
          {unsupported && (
            <p data-free-unsupported className="max-w-[420px] text-xs leading-relaxed text-muted-foreground">
              {t('onboarding.llm.unsupported')}{' '}
              <a className="underline underline-offset-2" href={`https://docs.${BRAND.domain}/usage/opencode#set-it-up`} target="_blank" rel="noopener noreferrer">
                {t('onboarding.llm.keepBoth')}
              </a>
            </p>
          )}
          {shownError && shownError !== 'unsupported' && <p role="alert" className="text-sm text-destructive">{t(`onboarding.llm.${shownError}`)}</p>}
          {busy ? (
            <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" aria-hidden />{t(`onboarding.llm.${busy}`)}</p>
          ) : ready ? (
            <>
              <Button type="button" className="gap-2" data-continue
                onClick={() => void choose(ready, selected === OLLAMA_NAME ? 'local' : unproven.has(selected!) ? 'unproven' : 'connected')}>
                {t('onboarding.continue')}<ArrowRight className="size-4" aria-hidden />
              </Button>
              {freeBeside && freeOffer}
            </>
          ) : free ? freeOffer : null}
          {skip && !busy && (
            <>
              <p className="text-sm text-muted-foreground">{t('onboarding.llm.offline')}</p>
              <Button type="button" variant="secondary" data-anyway onClick={() => { rememberFreeStart(false); setOutcome(skipOutcome(list)); next(); }}>
                {t('onboarding.llm.skip')}
              </Button>
            </>
          )}
          <TelemetryNotice />
        </div>
      )}
    </section>
  );
}
