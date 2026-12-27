'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { GripVertical, Mic, MicOff, PhoneOff, Volume2, X } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Height of the strip, above the frame it moves. */
export const GUARD_STRIP_H = 36;

export type GuardStripProps = {
  /** `ended`: nothing is captured any more, the strip only closes what is left on screen. */
  state: 'open' | 'muted' | 'ended';
  /** Who receives the voice, as the signed manifest names it. */
  service: string;
  /** The device refused to play the voice: only a gesture starts it. */
  silent: boolean;
  box: { left: number; top: number; width: number };
  /** Hangs up, or closes the frame of a call already over. */
  onEnd(): void;
  onHear(): void;
  /** `null` while the frame follows an anchor of the page. */
  move: null | {
    onPointerDown(event: PointerEvent<HTMLElement>): void;
    onKeyDown(event: KeyboardEvent<HTMLElement>): void;
  };
};

/**
 * Its own sheet: the app's classes do not enter the shadow root. The theme's
 * custom properties do, they are inherited.
 */
const STYLES = `
:host { all: initial; }
* { box-sizing: border-box; }
.strip { display: flex; align-items: center; gap: 6px; width: 100%; height: 100%; padding: 0 4px 0 6px;
  font: 500 12px/1.2 var(--font-sans, system-ui), var(--font-cjk, system-ui), system-ui, sans-serif; color: hsl(var(--popover-foreground));
  background: linear-gradient(hsl(var(--foreground) / 0.06) 0 100%), hsl(var(--popover)); border-radius: 12px 12px 0 0;
  box-shadow: 0 2px 10px hsl(0 0% 0% / 0.12); clip-path: inset(-24px -24px 0 -24px);
  user-select: none; -webkit-user-select: none; -webkit-app-region: no-drag; }
.strip[data-alone] { border-radius: 12px; clip-path: none; }
.strip[data-moves] { cursor: grab; touch-action: none; }
.strip[data-moves]:active { cursor: grabbing; }
.service { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
svg { flex: none; display: block; width: 16px; height: 16px; }
.mic { color: hsl(var(--destructive)); }
.mic[data-state='muted'] { color: hsl(var(--muted-foreground)); }
button { display: grid; place-items: center; flex: none; height: 28px; padding: 0; border: 0; border-radius: 8px;
  font: inherit; color: inherit; background: transparent; cursor: pointer; }
button:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 1px; }
.grip { width: 18px; color: hsl(var(--muted-foreground)); cursor: inherit; }
.end { width: 36px; color: hsl(var(--destructive-foreground)); background: hsl(var(--destructive)); }
.close, .hear { width: 32px; background: hsl(var(--foreground) / 0.08); }
`;

/** Gestures a dialog takes for a click outside: they stop here, or hanging up would also close it. */
const OUTSIDE_GESTURES = ['pointerdown', 'mousedown', 'touchstart', 'focusin'] as const;

function buildHost(): { host: HTMLElement; root: ShadowRoot } {
  const host = document.createElement('div');
  host.setAttribute('data-timon-call-guard', '');
  // Two effects. The state of the microphone is told as it changes; and a modal
  // dialog, which marks the rest of the page `aria-hidden`, leaves live regions
  // alone (`aria-hidden` package, `hideOthers`).
  host.setAttribute('aria-live', 'polite');
  // The browser's top layer: above every z-index of the page, a dialog's included.
  host.setAttribute('popover', 'manual');
  for (const type of OUTSIDE_GESTURES) host.addEventListener(type, (event) => event.stopPropagation());
  return { host, root: host.attachShadow({ mode: 'closed' }) };
}

/** The top layer is ordered by entry: entering again puts the strip back over what came since. */
function raise(host: HTMLElement): void {
  if (typeof host.showPopover !== 'function') return;
  try {
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  } catch { /* An older engine: the z-index is what is left. */ }
}

/**
 * What the core says of an open microphone, whatever the page or a plugin
 * paints: its state, who hears it, and the way to end it. Outside the bubble's
 * tree, in a closed shadow root, over the page and its dialogs.
 */
export function CallGuardStrip({ state, service, silent, box, onEnd, onHear, move, alone }: GuardStripProps & {
  /** Nothing is painted under it. */
  alone: boolean;
}): ReactElement | null {
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const built = buildHost();
    hostRef.current = built.host;
    document.body.append(built.host);
    raise(built.host);
    setRoot(built.root);
    const onFullscreen = () => raise(built.host);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      hostRef.current = null;
      built.host.remove();
    };
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.style.cssText = `position:fixed;inset:auto;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${GUARD_STRIP_H}px;`
      // Explicit, against the `none` a modal dialog puts on the body.
      + 'pointer-events:auto;z-index:2147483647;margin:0;padding:0;border:0;background:transparent;overflow:visible;-webkit-app-region:no-drag;';
  }, [box.left, box.top, box.width, root]);

  if (!root) return null;
  const status = t(state === 'ended' ? 'call.guard.ended' : state === 'muted' ? 'call.guard.muted' : 'call.guard.open');
  const Icon = state === 'open' ? Mic : MicOff;
  const end = t(state === 'ended' ? 'call.guard.close' : 'call.guard.hangUp');
  return createPortal(
    <>
      <style>{STYLES}</style>
      <div
        className="strip"
        role="group"
        aria-label={t('call.guard.label')}
        data-moves={move ? '' : undefined}
        data-alone={alone ? '' : undefined}
        // Keeps the caret where the person was typing: the strip needs no focus to be clicked.
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={(event) => { if (!(event.target as Element).closest('[data-action]')) move?.onPointerDown(event); }}
      >
        {move && (
          <button type="button" className="grip" aria-label={t('call.guard.move')} title={t('call.guard.move')} onKeyDown={move.onKeyDown}>
            <GripVertical aria-hidden />
          </button>
        )}
        {state !== 'ended' && <span className="mic" data-state={state} title={status}><Icon aria-hidden /></span>}
        <span className={state === 'ended' ? 'service' : 'sr'}>{status}</span>
        {state !== 'ended' && <span className="service" title={service}>{service}</span>}
        {silent && state !== 'ended' && (
          <button type="button" className="hear" data-action="hear" aria-label={t('call.guard.hear')} title={t('call.guard.hear')} onClick={onHear}>
            <Volume2 aria-hidden />
          </button>
        )}
        <button type="button" className={state === 'ended' ? 'close' : 'end'} data-action="end" aria-label={end} title={end} onClick={onEnd}>
          {state === 'ended' ? <X aria-hidden /> : <PhoneOff aria-hidden />}
        </button>
      </div>
    </>,
    root,
  );
}
