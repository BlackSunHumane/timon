'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { confirmAction } from '@/components/confirm-dialog/confirm-dialog-context';
import { PluginBoundary } from '@/lib/plugin-host/plugin-boundary';
import { desktopBridge } from '@/lib/desktop';
import { t } from '@/lib/i18n';
import { coverNativeViews } from '@/lib/native-view-cover';
import { CallBubbleSlot, useCallBubbles, type BubbleFall } from '@/lib/voice/bubble';
import { CALL_BUBBLE_SLOT, type CallBubbleContext } from '@/lib/voice/contract';
import { callDock, subscribeCallDock } from '@/lib/voice/dock';
import {
  isInside, readSpot, sphereSize, storeSpot, toPlace, toPoint, windowSize, type Bounds, type Box, type Spot,
} from '@/lib/voice/frame-position';
import { callConsentAsk, callFrame, hangUpCall, hearCall, mountCallStage, subscribeCall, type CallFrame } from '@/lib/voice/lease';
import { cn } from '@/lib/utils';
import { CallGuard } from './call-guard';
import { CallGuardSphere } from './call-guard-sphere';
import { CallGuardStrip, GUARD_STRIP_H } from './call-guard-strip';
import { useAskedFor, useCallHold, useCovered } from './use-call-hold';
import { VoiceConsentCard } from './voice-consent-card';

/** The pages change under the frame without an event for it. */
const COVER_LOOK_MS = 500;
/** How far around the sphere its controls may lie. */
const CONTROLS_REACH = 130;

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
function useCoverBrowser(at: { readonly current: Box }, reach: number): void {
  useEffect(() => {
    if (!desktopBridge()?.browser) return;
    let release: (() => void) | null = null;
    const look = () => {
      const mine = at.current;
      const over = Array.from(document.querySelectorAll('[data-browser-chrome]')).some((chrome) => {
        const r = (chrome.closest('[data-island]') ?? chrome.parentElement ?? chrome).getBoundingClientRect();
        return r.left < mine.left + mine.width + reach && mine.left - reach < r.right && r.top < mine.top + mine.height + reach && mine.top - reach < r.bottom;
      });
      if (over) release ??= coverNativeViews();
      else { release?.(); release = null; }
    };
    look();
    const timer = setInterval(look, COVER_LOOK_MS);
    return () => { clearInterval(timer); release?.(); };
  }, [at, reach]);
}

/** What a window needs of the page to be laid over it: its bar, and a line of its own. */
const WINDOW_DOCK_H = GUARD_STRIP_H + 56;

function Frame({ frame }: { frame: CallFrame }): ReactElement | null {
  const bounds = useBounds();
  const [spot, setSpot] = useState<Spot>(readSpot);
  const [fallen, setFallen] = useState<BubbleFall | null>(null);
  const onFall = useCallback((to: BubbleFall) => setFallen((before) => (before === 'nothing' ? before : to)), []);
  const { product, replacement } = useCallBubbles();
  const { view, commands, muted, silent, levels, live: calling } = frame;
  const empty = !view || !commands || fallen === 'nothing' || (!product && !replacement);
  const windowed = !empty && !fallen && !!replacement && replacement.bubble?.frame !== 'none';
  // Over, the call only has something to say, which needs room: it leaves the page's place.
  const dockBox = useDockBox(frame, bounds, !calling ? Infinity : windowed ? WINDOW_DOCK_H : GUARD_STRIP_H);
  const docked = dockBox !== null;
  const kind = docked ? 'docked' : windowed ? 'window' : 'sphere';
  const over = !calling;

  const width = sphereSize(spot.size, bounds);
  const outer = windowed ? windowSize(bounds, GUARD_STRIP_H) : { width, height: width };
  const box: Box = dockBox ?? { ...toPoint(spot.place, bounds, outer), ...outer };
  const strip: Box = { ...box, height: GUARD_STRIP_H };

  const { stage, guard, live, hold, arrange } = useCallHold({
    box, row: GUARD_STRIP_H, bounds, kind, over,
    settle: (at, resized) => {
      const next = { place: toPlace(at, bounds, at, spot.place), size: resized ? at.width : spot.size };
      setSpot(next);
      storeSpot(next);
    },
  });
  const { asked, stay, onPress } = useAskedFor(hold.moved, (target) => !!stage.current?.contains(target) || target === guard.current);
  const covered = useCovered(kind === 'sphere' && calling, live, stage);
  useCoverBrowser(live, kind === 'sphere' ? CONTROLS_REACH : 0);
  useEffect(() => {
    if (kind !== 'sphere' || over) return;
    const offs = [stage.current, guard.current].map((node) => node && hold.listen(node));
    return () => { for (const off of offs) off?.(); };
  }, [hold, kind, stage, guard, over]);

  // Kept while only the frame moves: the bubble is not painted again for a drag.
  const bubble = useMemo(() => {
    if (!view || !commands) return null;
    // The microphone's state is the core's word, not the view's.
    const value: CallBubbleContext = { call: { ...view, muted }, commands, docked, levels };
    return <CallBubbleSlot callId={frame.id} value={value} onFall={onFall} />;
  }, [frame.id, view, commands, muted, docked, levels, onFall]);

  if (over && empty) return null;
  const state = over ? 'ended' : muted ? 'muted' : 'open';
  // The service first, whole: the account is the engine's word and only follows it.
  const service = view?.engine.account ? `${frame.service} · ${view.engine.account}` : frame.service;
  const name = view?.interlocutor.label || service;
  const shown = asked || covered || over || empty || silent || !!view?.problem;
  const phase = view && (view.phase === 'connecting' || view.phase === 'reconnecting') ? t(`call.guard.${view.phase}`) : null;
  return (
    <>
      <CallGuard box={kind === 'sphere' ? box : strip} through={kind !== 'window'} hostRef={guard}>
        {kind === 'sphere' ? (
          <CallGuardSphere
            state={state}
            name={name}
            service={service}
            line={view?.problem?.message ?? (over ? t('call.guard.ended') : phase)}
            problem={!!view?.problem}
            silent={silent}
            shown={shown}
            arrange={arrange}
            onEnd={hangUpCall}
            onHear={hearCall}
            onMute={over || !commands ? null : () => commands.setMuted(!muted)}
            onOpen={commands && commands.openConversation}
            onRestart={over && commands ? commands.restart : null}
            grab={over ? null : hold.down}
            onPress={onPress}
            stay={stay}
          />
        ) : (
          <CallGuardStrip
            state={state}
            service={service}
            silent={silent}
            docked={docked}
            width={box.width}
            onEnd={hangUpCall}
            onHear={hearCall}
            move={docked ? null : { onPointerDown: hold.down, onKeyDown: hold.key }}
          />
        )}
      </CallGuard>
      {/* Under the dialogs, unlike the guard: a plugin draws here. */}
      {(kind === 'sphere' ? !over : !empty) && createPortal(
        <section
          ref={stage}
          aria-label={t('call.frame.label')}
          data-timon-call-frame={kind}
          className={cn(
            'fixed z-[45]',
            // The sphere, or the row of the pill: what is drawn there lets the page work around it.
            kind === 'sphere' || (docked && box.height <= GUARD_STRIP_H)
              ? 'pointer-events-none origin-top-left'
              : 'overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-elev-3',
          )}
          // The window is one surface and its bar lies on it; docked, the row of the pill stays the page's.
          style={{ paddingTop: kind === 'window' ? GUARD_STRIP_H : 0 }}
        >
          {/* The slot has its own boundaries; this one is for what is ours around them. */}
          <div className="relative h-full">
            <PluginBoundary pluginId={CALL_BUBBLE_SLOT} fallback={null}>{bubble}</PluginBoundary>
          </div>
          {kind === 'sphere' && (
            <button
              type="button"
              aria-label={t('call.guard.sphere', { name })}
              aria-expanded={shown}
              className={cn(
                'pointer-events-auto absolute inset-0 cursor-grab touch-none select-none rounded-full [-webkit-app-region:no-drag] active:cursor-grabbing',
                'outline-none focus-visible:ring-2 focus-visible:ring-ring',
                // Nobody draws the call: it is still there to be seen.
                empty && 'bg-[radial-gradient(closest-side,white_12%,hsl(var(--primary))_44%,transparent_72%)]',
              )}
              // Keeps the caret where the person was typing.
              onMouseDown={(event) => event.preventDefault()}
              onPointerDown={hold.down}
              onKeyDown={hold.key}
              onClick={onPress}
              {...stay}
            />
          )}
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
