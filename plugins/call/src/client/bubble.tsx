/**
 * What a call looks like: the voice sphere, alone. In its own conversation it
 * is laid over the composer, where the thread already shows the words.
 * Elsewhere it fills the square Timon moves and resizes. The microphone, the
 * name and the buttons are the core's, beside it.
 */
import { createElement, type ReactElement } from 'react';
import { CallSphere } from '@timon/system';
import { cn, useCallBubble } from '@timon/ui';

/**
 * Docked, the sphere takes no height: the row the chat keeps holds the core's
 * pill, at its right end. A quarter of the sphere rises into that row, the rest
 * covers the composer, which stays clickable through it. 14rem in a chat, 10rem
 * in a cell of a split screen; narrower still, it shrinks rather than reach the
 * pill, 6.25rem wide at most there: at the foot of the row the sphere is 0.87 of
 * its size across, hence 100/0.87.
 */
const DOCKED = 'left-1/2 top-0 size-[max(5rem,min(clamp(10rem,52cqw-6.4rem,14rem),115cqw-14.5rem))] -translate-x-1/2 -translate-y-1/4';
/** The square is the glass and a little air: what circles around it goes past. */
const ALONE = '-inset-[28%]';

export function CallBubble(): ReactElement {
  const { call, docked } = useCallBubble();
  // One tree for both places: another would mount the sphere again.
  return (
    <div
      data-voice-stage={docked ? '' : undefined}
      className={cn('pointer-events-none absolute inset-x-0 top-0', docked ? 'h-0 [container-type:inline-size]' : 'h-full')}
    >
      <CallSphere
        working={call.pendingRequests > 0}
        speaking={call.activity === 'speaking'}
        className={cn('absolute', docked ? DOCKED : ALONE)}
      />
    </div>
  );
}
