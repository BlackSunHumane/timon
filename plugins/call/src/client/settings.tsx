/**
 * Settings › Interface › Voice: which engine carries the calls, what the person
 * allowed it, and the engine's own settings, which its package paints.
 */
import { createElement, useEffect, useState, type ReactElement } from 'react';
import {
  callEngines, chooseEngine, chosenEngine, consentRequest, currentAccount, onAccountChange, subscribeCallConsent, subscribeCallEngines,
} from '@timon/system';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SlotKeyed } from '@timon/ui';
import { t } from './strings.js';

const AUTO = 'auto';
const idOf = (ref: { pluginId: string; engineId: string }): string => `${ref.pluginId}/${ref.engineId}`;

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
