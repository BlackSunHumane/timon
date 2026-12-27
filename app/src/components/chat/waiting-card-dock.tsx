'use client';

/**
 * The card the agent waits on, right above the composer: a question, a plan, a
 * permission. It holds the turn, so it stays under the person's hand wherever
 * they are in the thread; its place in the thread only says it was asked, until
 * it is answered there (`AskedLine`). One live copy, oldest first.
 *
 * It never takes the screen: a bounded height with its own scroll, the actions
 * of the card kept in view (`data-card-actions`, globals.css), and one line when
 * folded. Folding hides it, it decides nothing.
 */
import { useSyncExternalStore, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { PermissionCountdown } from '@/components/chat/permission-countdown';
import { askQuestionAnswered, type AskUserQuestion } from '@/lib/ask-user-answers';
import { t } from '@/lib/i18n';
import { useQuestionForm } from '@/lib/question-forms';
import { cn } from '@/lib/utils';

/** Conversations whose waiting area is folded. Outside the component: a chat
 *  left and opened again during the same turn finds it as it was. */
const folded = new Set<string>();
const foldListeners = new Set<() => void>();

export function foldWaitingCard(conversation: string, fold: boolean): void {
  if (folded.has(conversation) === fold) return;
  if (fold) folded.add(conversation);
  else folded.delete(conversation);
  for (const listener of [...foldListeners]) listener();
}

export function useWaitingCardFold(conversation: string): boolean {
  return useSyncExternalStore(
    (changed) => { foldListeners.add(changed); return () => { foldListeners.delete(changed); }; },
    () => folded.has(conversation),
    () => false,
  );
}

export type WaitingCard = {
  id: string;
  missionId: string | null;
  /** What the folded line says: the question, the plan's title, the command. */
  title: string;
  /** The questions of a form, for the count of those left. */
  questions: readonly AskUserQuestion[];
  /** A form to fill, as opposed to a decision (Allow / Deny). */
  form: boolean;
  expiresAt?: number;
};

export function WaitingCardDock({
  card, waiting, agent, folded: isFolded, onFold, highlighted = false, compact, wide, children,
}: {
  card: WaitingCard;
  /** Cards that wait behind this one. */
  waiting: number;
  agent: string;
  folded: boolean;
  onFold: (fold: boolean) => void;
  /** A link led here: a short ring, as on a card of the thread. */
  highlighted?: boolean;
  compact: boolean;
  wide: boolean;
  children: ReactNode;
}) {
  // Only the forms have a live state to count; the source is the card's own.
  const live = useQuestionForm(card.questions.length > 0
    ? { id: card.id, missionId: card.missionId, questions: card.questions }
    : null);
  const left = live
    ? live.questions.filter((q) => !askQuestionAnswered(q, { ...live.picks }, { ...live.custom })).length
    : 0;
  const shown = live?.questions[live.tab]?.question ?? card.title;
  const heading = t(card.form ? 'chatSurface.waitingCard.answer' : 'chatSurface.waitingCard.decide', { agent });
  return (
    <section
      data-waiting-dock={isFolded ? 'folded' : 'open'}
      aria-label={heading}
      className={cn('relative z-10 flex min-h-[2.75rem] shrink flex-col', compact ? 'px-2 pt-1.5' : 'px-[var(--chat-pad,0.375rem)] pt-2')}
    >
      <div className={cn('flex min-h-0 w-full flex-col', !compact && !wide && 'mx-auto max-w-[calc(var(--chat-col,780px)+48px)]')}>
        <div
          className={cn(
            'flex min-h-0 flex-col rounded-xl border border-[hsl(var(--warning)/0.45)] bg-card shadow-elev-1 dark:bg-surface-2',
            !isFolded && 'max-h-[min(26rem,50dvh)]',
            // The message field's own margin on a phone, where the thread has none.
            !compact && 'max-sm:mx-2',
            highlighted && 'ring-2 ring-[hsl(var(--warning))]',
          )}
        >
          <button
            type="button"
            aria-expanded={!isFolded}
            title={t(isFolded ? 'chatSurface.waitingCard.unfold' : 'chatSurface.waitingCard.fold')}
            onClick={() => onFold(!isFolded)}
            className="flex min-h-9 w-full shrink-0 items-center gap-2 rounded-xl px-3.5 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <span data-waiting-title className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{isFolded ? shown : heading}</span>
            <span className="flex shrink-0 items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
              {card.expiresAt !== undefined && <PermissionCountdown expiresAt={card.expiresAt} />}
              {left > 0 && live && live.questions.length > 1 && (
                <span data-waiting-left>{t('chatSurface.waitingCard.left', { count: left })}</span>
              )}
              {waiting > 0 && <span data-waiting-more>{t('chatSurface.waitingCard.more', { count: waiting })}</span>}
            </span>
            <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground', isFolded && 'rotate-180')} />
          </button>
          {/* Kept mounted while folded: a plan being filled in has its state in the card. */}
          <div
            hidden={isFolded}
            data-waiting-body
            className="min-h-0 overflow-y-auto overscroll-contain px-3.5 pb-3 scrollbar-hover"
          >
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Where the card was asked, while it waits above the composer. */
export function AskedLine({ id, agent, form, title, onShow }: {
  id: string;
  agent: string;
  form: boolean;
  title: string;
  onShow: () => void;
}) {
  return (
    <button
      type="button"
      data-asked-id={id}
      onClick={onShow}
      title={title}
      className="mx-auto max-w-full scroll-mt-24 text-balance break-words rounded-md px-2 py-1 text-center text-[11.5px] text-muted-foreground/80 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      {t(form ? 'chatSurface.waitingCard.asked' : 'chatSurface.waitingCard.askedDecision', { agent })}
    </button>
  );
}
