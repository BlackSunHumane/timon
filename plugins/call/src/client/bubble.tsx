/**
 * What a call looks like. In its own conversation: the voice sphere alone, laid
 * over the composer, where the thread already shows the words. Elsewhere: who it
 * is with, what is happening, and the last words. The microphone and the
 * hang-up are the core's: a pill beside the sphere, or the bar of the window.
 */
import { createElement, type ReactElement } from 'react';
import { MessageSquare, Mic, MicOff, Phone } from 'lucide-react';
import { CallSphere } from '@timon/system';
import { Button, cn, useCallBubble } from '@timon/ui';
import { t } from './strings.js';

export function CallBubble(): ReactElement {
  const { call, commands, size, docked } = useCallBubble();
  const speaking = call.activity === 'speaking';
  const working = call.pendingRequests > 0;
  if (docked) {
    // The sphere takes no height: the row the chat keeps holds the core's pill,
    // at its right end. A quarter of the sphere rises into that row, the rest
    // covers the composer, which stays clickable through it. 14rem in a chat,
    // 10rem in a cell of a split screen; narrower still, it shrinks rather than
    // reach the pill, 6.25rem wide at most there: at the foot of the row the
    // sphere is 0.87 of its size across, hence 100/0.87.
    return (
      <div data-voice-stage="" className="pointer-events-none absolute inset-x-0 top-0 h-0 [container-type:inline-size]">
        <CallSphere
          working={working}
          speaking={speaking}
          className="absolute left-1/2 top-0 size-[max(5rem,min(clamp(10rem,52cqw-6.4rem,14rem),115cqw-14.5rem))] -translate-x-1/2 -translate-y-1/4"
        />
      </div>
    );
  }

  const ended = call.phase === 'ended';
  const { label } = call.interlocutor;
  const status = call.problem?.message ?? t(call.phase === 'live' ? `activity.${call.activity}` : `phase.${call.phase}`);
  const last = call.turns.at(-1);
  const mute = t(call.muted ? 'unmute' : 'mute');
  return (
    <div className={cn('flex h-full min-h-0 items-center gap-2 p-2', size !== 'mini' && 'flex-col items-stretch p-3')}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {!ended && size !== 'mini' && <CallSphere working={working} speaking={speaking} className="size-14 shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-snug" title={label}>{label}</p>
          <p
            role="status"
            className={cn('text-[12px] leading-snug', size === 'mini' && 'truncate', call.problem ? 'text-destructive' : 'text-muted-foreground')}
            title={size === 'mini' ? status : undefined}
          >
            {status}
          </p>
          {size !== 'mini' && !call.problem && last && (
            <p className="mt-1 line-clamp-2 text-[12px] leading-snug [overflow-wrap:anywhere]">{last.text}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1">
        {!ended && (
          <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={mute} title={mute} aria-pressed={call.muted}
            onClick={() => commands.setMuted(!call.muted)}>
            {call.muted ? <MicOff className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={t('openConversation')} title={t('openConversation')}
          onClick={() => commands.openConversation()}>
          <MessageSquare className="size-4" aria-hidden />
        </Button>
        {ended && (
          <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={t('restart')} title={t('restart')}
            onClick={() => commands.restart()}>
            <Phone className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
