/**
 * Settings › Interface › Voice: which engine carries the calls, on which account,
 * what the person allowed it, and the engine's own settings, which its package
 * paints.
 */
import { createElement, useEffect, useRef, useState, type ReactElement } from 'react';
import {
  callEngines, chooseAccount, chooseEngine, chosenAccount, chosenEngine, consentRequest, currentAccount, onAccountChange,
  subscribeCallConsent, subscribeCallEngines, type AccountChoice, type VoiceAccount,
} from '@timon/system';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SlotKeyed } from '@timon/ui';
import { whenText } from './accounts.js';
import { CHANGED } from './engine.js';
import { t } from './strings.js';

const AUTO = 'auto';
/** Before an account's id, which an engine could have named `auto`. */
const PICKED = 'account:';
const idOf = (ref: { pluginId: string; engineId: string }): string => `${ref.pluginId}/${ref.engineId}`;

/** What the person can expect of the account they picked, in one line. */
function accountLine(choice: AccountChoice | null, chosen: VoiceAccount | undefined): string {
  if (!choice) return t('accountAutoHint');
  if (!chosen) return t('accountGone', { account: choice.label });
  if (chosen.usable) return t('accountChosenHint');
  return chosen.reopensAt ? t('accountUntil', { when: whenText(chosen.reopensAt) }) : t('accountUnavailable');
}

/** Which of the person's accounts an engine runs on. Nothing for an engine that offers no choice. */
function AccountRow({ user, engine }: { user: string; engine: ReturnType<typeof callEngines>[number] }): ReactElement | null {
  const [accounts, setAccounts] = useState<readonly VoiceAccount[]>([]);
  const [, repaint] = useState(0);
  const latest = useRef(engine);
  latest.current = engine;
  const id = idOf(engine);
  useEffect(() => {
    let left = false;
    const read = () => { void latest.current.accounts().then((listed) => { if (!left) setAccounts(listed ?? []); }); };
    read();
    // Its package may have been turned on, or signed in, on this very page.
    window.addEventListener(CHANGED, read);
    return () => { left = true; window.removeEventListener(CHANGED, read); };
  }, [id]);
  if (accounts.length < 2) return null;

  const choice = chosenAccount(user, engine);
  const chosen = accounts.find((account) => account.id === choice?.id);
  const choose = (value: string) => {
    const picked = accounts.find((account) => PICKED + account.id === value);
    if (value !== AUTO && !picked) return;
    chooseAccount(user, engine, picked ? { id: picked.id, label: picked.label } : null);
    repaint((n) => n + 1);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[13px] font-medium leading-snug">{t('account')}</p>
        <p role="status" className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{accountLine(choice, chosen)}</p>
      </div>
      <Select value={choice ? PICKED + choice.id : AUTO} onValueChange={choose}>
        <SelectTrigger className="h-7 w-56 max-w-full text-[12px]" aria-label={t('account')}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO}>{t('engineAuto')}</SelectItem>
          {accounts.map((account) => <SelectItem key={account.id} value={PICKED + account.id}>{account.label}</SelectItem>)}
          {choice && !chosen && <SelectItem value={PICKED + choice.id} disabled>{choice.label}</SelectItem>}
        </SelectContent>
      </Select>
    </div>
  );
}

export function settingsOf(choiceChanged: () => void): () => ReactElement | null {
  return function CallSettings() {
    // Everything below is read as it is painted: an engine, a choice or an answer that changes paints it again.
    const [, repaint] = useState(0);
    useEffect(() => {
      const again = () => repaint((n) => n + 1);
      const offs = [subscribeCallEngines(again), subscribeCallConsent(again), onAccountChange(again)];
      return () => { for (const off of offs) off(); };
    }, []);
    const user = currentAccount();
    if (!user) return null;

    const engines = callEngines('voice');
    const choice = chosenEngine(user, 'voice');
    const gone = choice && !engines.some((engine) => idOf(engine) === idOf(choice)) ? choice : null;
    const choose = (id: string) => {
      const engine = engines.find((one) => idOf(one) === id);
      if (id !== AUTO && !engine) return;
      chooseEngine(user, 'voice', engine ? { pluginId: engine.pluginId, engineId: engine.engineId, label: engine.label } : null);
      repaint((n) => n + 1);
      choiceChanged();
    };

    return (
      <section className="mt-8 max-w-2xl">
        <h3 className="text-[13px] font-semibold tracking-[-0.01em]">{t('settingsTitle')}</h3>
        <div className="mt-2 space-y-5 rounded-lg bg-card p-4 shadow-elev-1">
          {engines.length === 0 && <p role="status" className="text-[13px] leading-snug text-muted-foreground">{t('noEngine')}</p>}
          {(engines.length > 1 || choice) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] font-medium leading-snug">{t('engine')}</p>
              <Select value={choice ? idOf(choice) : AUTO} onValueChange={choose}>
                <SelectTrigger className="h-7 w-56 max-w-full text-[12px]" aria-label={t('engine')}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO}>{t('engineAuto')}</SelectItem>
                  {engines.map((engine) => <SelectItem key={idOf(engine)} value={idOf(engine)}>{engine.label}</SelectItem>)}
                  {gone && <SelectItem value={idOf(gone)} disabled>{t('engineGone', { engine: gone.label })}</SelectItem>}
                </SelectContent>
              </Select>
            </div>
          )}
          {engines.map((engine) => {
            const consent = consentRequest(user, 'voice', engine);
            return (
              <div key={idOf(engine)} className="space-y-4">
                {engines.length > 1 && <h4 className="text-[12px] font-medium text-muted-foreground">{engine.label}</h4>}
                <SlotKeyed name="voice.engine" entryKey={engine.engineId} />
                <AccountRow key={user} user={user} engine={engine} />
                {consent && consent.decision !== 'ask' && (
                  <div className="flex items-center justify-between gap-6">
                    <p role="status" className="min-w-0 text-[13px] leading-snug">
                      {t(consent.decision === 'refused' ? 'consentRefused' : 'consentGranted', { engine: engine.label })}
                    </p>
                    <Button type="button" variant="outline" size="sm" className="h-7 shrink-0 text-[12px]" onClick={() => { consent.decide(null); }}>
                      {t('consentAgain')}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };
}
