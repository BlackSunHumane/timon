import { machineLocalStorage } from '../machines/machine-storage';

/** Where the call sits outside its own conversation, and how big. Pure geometry, in CSS pixels of the window. */

export type Bounds = { left: number; top: number; width: number; height: number };
export type Box = Bounds;
export type Point = { left: number; top: number };
export type Size = { width: number; height: number };
/** Shares of the free room, 0 to 1: a call put against an edge stays there when the window or its own size changes. */
export type Place = { x: number; y: number };
/** `size`: the diameter the person gave the sphere, `null` while they gave none. */
export type Spot = { place: Place; size: number | null };

export const FRAME_MARGIN = 8;
export const DEFAULT_PLACE: Place = { x: 1, y: 1 };

/** The window of a bubble that keeps one, without its bar. */
const WINDOW: Size = { width: 320, height: 220 };

/** Under it, a thumbnail nobody can aim at. */
export const SPHERE_MIN = 64;
export const SPHERE_MAX = 560;
const SPHERE_DEFAULT = { least: 120, most: 192, share: 0.34 };
/** Between the sphere and its controls. */
export const CONTROLS_GAP = 8;
/** The room of the controls on one line, with their gap. */
const CONTROLS_ROOM = 56;

const STORAGE_KEY = 'timon.calls.frame';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** `strip`: the height of the bar at the top of the window. */
export function windowSize(bounds: Bounds, strip: number): Size {
  return {
    width: clamp(WINDOW.width, 0, bounds.width - 2 * FRAME_MARGIN),
    height: clamp(WINDOW.height + strip, strip, bounds.height - 2 * FRAME_MARGIN),
  };
}

/**
 * The diameter shown for the one asked. It leaves the room of the controls
 * twice over: wherever the sphere is, they fit whole above or below it.
 */
export function sphereSize(asked: number | null, bounds: Bounds): number {
  const room = Math.min(bounds.width - 2 * FRAME_MARGIN, bounds.height - 2 * (FRAME_MARGIN + CONTROLS_ROOM));
  const { least, most, share } = SPHERE_DEFAULT;
  return clamp(asked ?? clamp(bounds.width * share, least, most), SPHERE_MIN, clamp(room, SPHERE_MIN, SPHERE_MAX));
}

function free(bounds: Bounds, size: Size) {
  return {
    x: Math.max(0, bounds.width - 2 * FRAME_MARGIN - size.width),
    y: Math.max(0, bounds.height - 2 * FRAME_MARGIN - size.height),
  };
}

export function toPoint(place: Place, bounds: Bounds, size: Size): Point {
  const room = free(bounds, size);
  return {
    left: bounds.left + FRAME_MARGIN + clamp(place.x, 0, 1) * room.x,
    top: bounds.top + FRAME_MARGIN + clamp(place.y, 0, 1) * room.y,
  };
}

/** Without room on an axis there is nothing to read: `before` is kept for the day there is. */
export function toPlace(point: Point, bounds: Bounds, size: Size, before: Place): Place {
  const room = free(bounds, size);
  const share = (at: number, start: number, length: number, kept: number) => (length > 0 ? clamp((at - start - FRAME_MARGIN) / length, 0, 1) : kept);
  return {
    x: share(point.left, bounds.left, room.x, before.x),
    y: share(point.top, bounds.top, room.y, before.y),
  };
}

export function keepInside(point: Point, bounds: Bounds, size: Size): Point {
  return toPoint(toPlace(point, bounds, size, { x: 0, y: 0 }), bounds, size);
}

export const centreOf = (box: Box): Point => ({ left: box.left + box.width / 2, top: box.top + box.height / 2 });

/** A sphere of this diameter around this point, pushed back whole into the window. */
export function sphereAround(centre: Point, asked: number, bounds: Bounds): Box {
  const width = sphereSize(asked, bounds);
  const size = { width, height: width };
  return { ...keepInside({ left: centre.left - width / 2, top: centre.top - width / 2 }, bounds, size), ...size };
}

/** Where the controls go: under the sphere, above it when the window ends there, always whole on screen. */
export function controlsPoint(sphere: Box, controls: Size, bounds: Bounds): Point {
  const below = sphere.top + sphere.height + CONTROLS_GAP;
  const above = sphere.top - CONTROLS_GAP - controls.height;
  const last = bounds.top + bounds.height - FRAME_MARGIN - controls.height;
  const first = bounds.top + FRAME_MARGIN;
  // On neither side: the one with more room, and the edge pushes them back over the sphere.
  const top = below <= last || (above < first && last - below >= above - first) ? below : above;
  return keepInside({ left: sphere.left + (sphere.width - controls.width) / 2, top }, bounds, controls);
}

/** Whole on screen. A pixel of slack: a page's own rectangles fall on fractions. */
export function isInside(box: Box, bounds: Bounds): boolean {
  return box.left >= bounds.left - 1 && box.top >= bounds.top - 1
    && box.left + box.width <= bounds.left + bounds.width + 1 && box.top + box.height <= bounds.top + bounds.height + 1;
}

export function readSpot(): Spot {
  try {
    const stored = JSON.parse(machineLocalStorage()?.getItem(STORAGE_KEY) ?? 'null') as { v?: unknown; x?: unknown; y?: unknown; size?: unknown } | null;
    if (stored?.v !== 1 || !Number.isFinite(stored.x) || !Number.isFinite(stored.y)) return { place: DEFAULT_PLACE, size: null };
    return {
      place: { x: clamp(stored.x as number, 0, 1), y: clamp(stored.y as number, 0, 1) },
      size: Number.isFinite(stored.size) ? clamp(stored.size as number, SPHERE_MIN, SPHERE_MAX) : null,
    };
  } catch {
    return { place: DEFAULT_PLACE, size: null };
  }
}

export function storeSpot({ place, size }: Spot): void {
  try {
    machineLocalStorage()?.setItem(STORAGE_KEY, JSON.stringify({ v: 1, x: place.x, y: place.y, ...(size === null ? {} : { size: Math.round(size) }) }));
  } catch { /* Kept until the page goes. */ }
}
