'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { GripVertical, Mic, MicOff, PhoneOff, Volume2, X } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Height of the strip: the bar of the floating window, or the row that holds the pill. */
export const GUARD_STRIP_H = 36;

/** Under this width of the row the pill gives its room to what is drawn beside it: the service is said, not written. */
const PILL_NAMES_FROM_PX = 480;

export type GuardStripProps = {
  /** `ended`: nothing is captured any more, the strip only closes what is left on screen. */
  state: 'open' | 'muted' | 'ended';
  /** Who receives the voice, as the signed manifest names it. */
  service: string;
  /** The device refused to play the voice: only a gesture starts it. */
  silent: boolean;
  /** In the page's row: a pill at its end, the rest of the row left to the page. */
  docked: boolean;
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
 * custom properties do, they are inherited. The bar has the surface of the
 * window it lies on, so its lower corners only show when a dialog covers the
 * window and leaves the bar.
 */
const STYLES = `
:host { all: initial; }
* { box-sizing: border-box; }
.strip { display: flex; align-items: center; gap: 6px; width: 100%; height: 100%; padding: 0 4px 0 6px;
  font: 500 12px/1.2 var(--font-sans, system-ui), var(--font-cjk, system-ui), system-ui, sans-serif; color: hsl(var(--popover-foreground));
  background: hsl(var(--popover)); border-radius: 12px;
  user-select: none; -webkit-user-select: none; -webkit-app-region: no-drag; }
.strip[data-alone] { box-shadow: var(--shadow-3); }
.strip[data-moves] { cursor: grab; touch-action: none; }
.strip[data-moves]:active { cursor: grabbing; }
.strip[data-docked] { width: max-content; max-width: 30%; height: 32px; margin: 2px 0 2px auto; padding: 0 1px 0 10px;
  color: hsl(var(--foreground)); background: hsl(var(--background) / 0.9); border: 1px solid hsl(var(--border) / 0.6); border-radius: 9999px;
  box-shadow: var(--shadow-1); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.strip[data-docked][data-compact] { max-width: none; }
.service { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
svg { flex: none; display: block; width: 16px; height: 16px; }
.mic[data-state='muted'] { color: hsl(var(--muted-foreground)); }
button { display: grid; place-items: center; flex: none; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 9999px;
  font: inherit; color: inherit; background: transparent; cursor: pointer; }
button:hover { background: hsl(var(--foreground) / 0.08); }
button:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 1px; }
.grip { width: 18px; color: hsl(var(--muted-foreground)); cursor: inherit; }
.grip:hover { background: transparent; }
.end { color: hsl(var(--destructive)); }
.end:hover, .end:active { color: hsl(var(--destructive-foreground)); background: hsl(var(--destructive)); }
.hear { color: hsl(var(--primary)); background: hsl(var(--primary) / 0.15); }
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
export function CallGuardStrip({ state, service, silent, docked, box, onEnd, onHear, move, alone }: GuardStripProps & {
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
      // Explicit, against the `none` a modal dialog puts on the body. Docked, the
      // pill says it for itself: the row around it belongs to the page.
      + `pointer-events:${docked ? 'none' : 'auto'};`
      + 'z-index:2147483647;margin:0;padding:0;border:0;background:transparent;overflow:visible;-webkit-app-region:no-drag;';
  }, [box.left, box.top, box.width, docked, root]);

  if (!root) return null;
  const status = t(state === 'ended' ? 'call.guard.ended' : state === 'muted' ? 'call.guard.muted' : 'call.guard.open');
  const compact = docked && box.width < PILL_NAMES_FROM_PX;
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
        data-alone={alone && !docked ? '' : undefined}
        data-docked={docked ? '' : undefined}
        data-compact={compact ? '' : undefined}
        style={docked ? { pointerEvents: 'auto' } : undefined}
        // Keeps the caret where the person was typing: the strip needs no focus to be clicked.
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={(event) => { if (!(event.target as Element).closest('[data-action]')) move?.onPointerDown(event); }}
      >
        {move && (
          <button type="button" className="grip" aria-label={t('call.guard.move')} title={t('call.guard.move')} onKeyDown={move.onKeyDown}>
            <GripVertical aria-hidden />
          </button>
        )}
        {state !== 'ended' && <span className="mic" data-state={state} title={compact ? `${status} · ${service}` : status}><Icon aria-hidden /></span>}
        <span className={state === 'ended' ? 'service' : 'sr'}>{status}</span>
        {state !== 'ended' && <span className={compact ? 'sr' : 'service'} title={service}>{service}</span>}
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
