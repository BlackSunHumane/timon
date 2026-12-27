'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { confirmAction } from '@/components/confirm-dialog/confirm-dialog-context';
import { PluginBoundary } from '@/lib/plugin-host/plugin-boundary';
import { clientPluginHolds } from '@/lib/plugin-host/plugin-permissions';
import { useSlotEntries } from '@/lib/plugin-host/render';
import { desktopBridge } from '@/lib/desktop';
import { t } from '@/lib/i18n';
import { coverNativeViews } from '@/lib/native-view-cover';
import { CallBubbleSlot } from '@/lib/voice/bubble';
import { CALL_BUBBLE_SLOT, type CallBubbleContext } from '@/lib/voice/contract';
import { callDock, subscribeCallDock } from '@/lib/voice/dock';
import {
  frameSize, isInside, keepInside, readPlace, shownSize, snap, storePlace, toPlace, toPoint, type Bounds, type Box, type Place, type Point,
} from '@/lib/voice/frame-position';
import { callConsentAsk, callFrame, hangUpCall, hearCall, mountCallStage, subscribeCall, type CallFrame } from '@/lib/voice/lease';
import { cn } from '@/lib/utils';
import { CallGuardStrip, GUARD_STRIP_H } from './call-guard-strip';
import { VoiceConsentCard } from './voice-consent-card';

const ARROWS: Record<string, Point> = {
  ArrowLeft: { left: -1, top: 0 }, ArrowRight: { left: 1, top: 0 }, ArrowUp: { left: 0, top: -1 }, ArrowDown: { left: 0, top: 1 },
};
const STEP_PX = 16;
/** The pages change under the frame without an event for it. */
const COVER_LOOK_MS = 500;

/** The part of the window a person sees and the app paints: no on-screen keyboard, no pinned browser, no title band. */
function measureBounds(): Bounds {
  const view = window.visualViewport;
  const shell = document.getElementById('timon-shell')?.getBoundingClientRect();
  const band = window.getComputedStyle(document.documentElement).getPropertyValue('--timon-window-band-h').trim();
  const bandPx = band.endsWith('rem') ? parseFloat(band) * parseFloat(window.getComputedStyle(document.documentElement).fontSize || '16') : parseFloat(band) || 0;
  let left = view?.offsetLeft ?? 0;
  let top = view?.offsetTop ?? 0;
  let right = left + (view?.width ?? window.innerWidth);
  const bottom = top + (view?.height ?? window.innerHeight);
  top = Math.max(top, bandPx);
  // The width only: a page may be taller than the window, or not laid out yet.
  if (shell && shell.width > 0) { left = Math.max(left, shell.left); right = Math.min(right, shell.right); }
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

const same = (a: Bounds | null, b: Bounds | null) => a === b
  || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);

function useBounds(): Bounds {
  const [bounds, setBounds] = useState(measureBounds);
  useEffect(() => {
    const measure = () => setBounds((before) => { const next = measureBounds(); return same(before, next) ? before : next; });
    measure();
    const shell = document.getElementById('timon-shell');
    const observer = shell && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (shell) observer?.observe(shell);
    const view = window.visualViewport;
    window.addEventListener('resize', measure);
    view?.addEventListener('resize', measure);
    view?.addEventListener('scroll', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      view?.removeEventListener('resize', measure);
      view?.removeEventListener('scroll', measure);
    };
  }, []);
  return bounds;
}

/**
 * The rectangle of the page's own place for this call; `null` when no page has
 * one whole on screen. Scrolled away, it would take the strip and its hang-up
 * button along: the frame goes back to where the person keeps it.
 */
function useDockBox(frame: CallFrame, bounds: Bounds, minHeight: number): Box | null {
  const { missionId, draftKey } = frame;
  const find = useCallback(() => callDock({ missionId, draftKey }), [missionId, draftKey]);
  const anchor = useSyncExternalStore(subscribeCallDock, find, () => null);
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    if (!anchor) { setBox(null); return; }
    const measure = () => {
      const { left, top, width, height } = anchor.getBoundingClientRect();
      const at = { left, top, width, height };
      const next = width > 0 && height >= minHeight && isInside(at, bounds) ? at : null;
      setBox((before) => (same(before, next) ? before : next));
    };
    measure();
    // A neighbour that grows (a tray, the text being typed) pushes the anchor
    // without an event for it: it is looked at with every picture.
    let picture = requestAnimationFrame(function look() { measure(); picture = requestAnimationFrame(look); });
    document.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(picture);
      document.removeEventListener('scroll', measure, true);
    };
  }, [anchor, bounds, minHeight]);
  return anchor ? box : null;
}

/**
 * The desktop paints its browser view above the whole page, the strip
 * included. While the frame is over one, the browser shows its last picture
 * instead, as it does under a dialog.
 */
function useCoverBrowser(box: Box): void {
  const at = useRef(box);
  at.current = box;
  useEffect(() => {
    if (!desktopBridge()?.browser) return;
    let release: (() => void) | null = null;
    const look = () => {
      const mine = at.current;
      const over = Array.from(document.querySelectorAll('[data-browser-chrome]')).some((chrome) => {
        const r = (chrome.closest('[data-island]') ?? chrome.parentElement ?? chrome).getBoundingClientRect();
        return r.left < mine.left + mine.width && mine.left < r.right && r.top < mine.top + mine.height && mine.top < r.bottom;
      });
      if (over) release ??= coverNativeViews();
      else { release?.(); release = null; }
    };
    look();
    const timer = setInterval(look, COVER_LOOK_MS);
    return () => { clearInterval(timer); release?.(); };
  }, []);
}

function Frame({ frame }: { frame: CallFrame }): ReactElement | null {
  const bounds = useBounds();
  const [place, setPlace] = useState<Place>(readPlace);
  const [dragged, setDragged] = useState<Point | null>(null);
  const bubbles = useSlotEntries(CALL_BUBBLE_SLOT);
  // The product's bubble knows how to draw around a place as high as the strip
  // alone; another one is given a frame of its own rather than none.
  const replaced = bubbles.some((entry) => !entry.fallback && clientPluginHolds(entry.pluginId, 'call:bubble'));
  // Over, the call only has something to say, which needs room: it leaves the page's place.
  const dockBox = useDockBox(frame, bounds, !frame.live ? Infinity : replaced ? frameSize('mini', bounds, GUARD_STRIP_H).height : GUARD_STRIP_H);
  const { view, commands } = frame;
  const bare = !view || !commands || bubbles.length === 0;
  const size = shownSize(frame.size, bounds);
  const outer = frameSize(size, bounds, GUARD_STRIP_H, bare);
  const box: Box = dockBox ? { ...dockBox, height: bare ? GUARD_STRIP_H : dockBox.height } : { ...(dragged ?? toPoint(place, bounds, outer)), ...outer };
  const docked = dockBox !== null;
  const stripOnly = docked && box.height <= GUARD_STRIP_H;
  // Floating, the window is one surface and its bar lies on it; docked, the row of the pill stays the page's.
  const above = docked ? GUARD_STRIP_H : 0;
  useCoverBrowser(box);

  const settle = (point: Point) => {
    const next = toPlace(point, bounds, outer, place);
    setPlace(next);
    storePlace(next);
  };
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const target = event.currentTarget;
    const from = { x: event.clientX - box.left, y: event.clientY - box.top };
    const at = (e: globalThis.PointerEvent): Point => keepInside({ left: e.clientX - from.x, top: e.clientY - from.y }, bounds, outer);
    const onMove = (e: globalThis.PointerEvent) => setDragged(at(e));
    const stop = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', stop);
      setDragged(null);
    };
    const onUp = (e: globalThis.PointerEvent) => { stop(); settle(snap(at(e), bounds, outer)); };
    try { target.setPointerCapture(event.pointerId); } catch { /* the pointer already left */ }
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', stop);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const step = event.shiftKey ? STEP_PX * 4 : STEP_PX;
    // Not snapped: a step shorter than the magnet would never leave the edge.
    settle(keepInside({ left: box.left + arrow.left * step, top: box.top + arrow.top * step }, bounds, outer));
  };

  const { muted, levels } = frame;
  // Kept while only the frame moves: the bubble is not painted again for a drag.
  const bubble = useMemo(() => {
    if (!view || !commands) return null;
    // The microphone's state is the core's word, not the view's.
    const value: CallBubbleContext = { call: { ...view, muted }, commands, size, docked, levels };
    return <CallBubbleSlot callId={frame.id} value={value} />;
  }, [frame.id, view, commands, muted, size, docked, levels]);

  if (!frame.live && bare) return null;
  return (
    <>
      <CallGuardStrip
        state={!frame.live ? 'ended' : muted ? 'muted' : 'open'}
        // The service first, whole: the account is the engine's word and only follows it.
        service={view?.engine.account ? `${frame.service} · ${view.engine.account}` : frame.service}
        silent={frame.silent}
        docked={docked}
        alone={bare}
        box={box}
        onEnd={hangUpCall}
        onHear={hearCall}
        move={docked ? null : { onPointerDown, onKeyDown }}
      />
      {/* Under the dialogs, unlike the strip: a plugin draws here. */}
      {!bare && createPortal(
        <section
          aria-label={t('call.frame.label')}
          data-timon-call-frame={size}
          className={cn(
            'fixed z-[45]',
            // Only the pill has a place of its own there: the bubble draws over the page and lets it work.
            stripOnly ? 'pointer-events-none' : 'overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-elev-3',
          )}
          style={{ left: box.left, top: box.top + above, width: box.width, height: Math.max(0, box.height - above), paddingTop: GUARD_STRIP_H - above }}
        >
          {/* The slot has its own boundaries; this one is for what is ours around them. */}
          <div className="relative h-full">
            <PluginBoundary pluginId={CALL_BUBBLE_SLOT} fallback={null}>{bubble}</PluginBoundary>
          </div>
        </section>,
        document.body,
      )}
    </>
  );
}

const nothing = () => null;

/**
 * The call's place in the app: mounted once by the root layout, outside every
 * page, so that going from one to another moves nothing. Paints nothing
 * without a call.
 */
export function CallFrameHost(): ReactElement | null {
  const frame = useSyncExternalStore(subscribeCall, callFrame, nothing);
  const ask = useSyncExternalStore(subscribeCall, callConsentAsk, nothing);
  useEffect(() => mountCallStage({
    confirmReplace: () => confirmAction({
      title: t('call.replace.title'), description: t('call.replace.body'), confirmLabel: t('call.replace.confirm'), destructive: true,
    }),
  }), []);
  return (
    <>
      {ask && <VoiceConsentCard ask={ask} />}
      {frame && <Frame key={frame.id} frame={frame} />}
    </>
  );
}
