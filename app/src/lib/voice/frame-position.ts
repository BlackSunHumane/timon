import { machineLocalStorage } from '../machines/machine-storage';
import type { BubbleSize } from './contract';

/** Where the call frame sits. Pure geometry, in CSS pixels of the window. */

export type Bounds = { left: number; top: number; width: number; height: number };
export type Box = Bounds;
export type Point = { left: number; top: number };
/** Shares of the free room, 0 to 1: a frame put against an edge stays there when the window or its own size changes. */
export type Place = { x: number; y: number };

export const FRAME_MARGIN = 8;
export const SNAP_PX = 24;
/** Under this width there is no room beside the page: the frame is small, or takes the width. */
export const PHONE_WIDTH = 640;
export const DEFAULT_PLACE: Place = { x: 1, y: 1 };

const SIZES: Record<BubbleSize, { width: number; height: number }> = {
  mini: { width: 200, height: 56 },
  normal: { width: 320, height: 220 },
  large: { width: 420, height: 560 },
};

const STORAGE_KEY = 'timon.calls.frame';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** The size shown for the one asked: a phone knows two. */
export function shownSize(size: BubbleSize | null, bounds: Bounds): BubbleSize {
  if (bounds.width >= PHONE_WIDTH) return size ?? 'normal';
  return size === 'large' ? 'large' : 'mini';
}

/** `strip`: the height of the guard strip above the bubble. `bare`: no bubble under it. */
export function frameSize(size: BubbleSize, bounds: Bounds, strip: number, bare = false): { width: number; height: number } {
  const room = { width: Math.max(0, bounds.width - 2 * FRAME_MARGIN), height: Math.max(strip, bounds.height - 2 * FRAME_MARGIN) };
  const asked = SIZES[size];
  const full = size === 'large' && bounds.width < PHONE_WIDTH;
  return {
    width: full ? room.width : Math.min(asked.width, room.width),
    height: bare ? strip : Math.min(asked.height + strip, room.height),
  };
}

function free(bounds: Bounds, size: { width: number; height: number }) {
  return {
    x: Math.max(0, bounds.width - 2 * FRAME_MARGIN - size.width),
    y: Math.max(0, bounds.height - 2 * FRAME_MARGIN - size.height),
  };
}

export function toPoint(place: Place, bounds: Bounds, size: { width: number; height: number }): Point {
  const room = free(bounds, size);
  return {
    left: bounds.left + FRAME_MARGIN + clamp(place.x, 0, 1) * room.x,
    top: bounds.top + FRAME_MARGIN + clamp(place.y, 0, 1) * room.y,
  };
}

/** Without room on an axis there is nothing to read: `before` is kept for the day there is. */
export function toPlace(point: Point, bounds: Bounds, size: { width: number; height: number }, before: Place): Place {
  const room = free(bounds, size);
  const share = (at: number, start: number, length: number, kept: number) => (length > 0 ? clamp((at - start - FRAME_MARGIN) / length, 0, 1) : kept);
  return {
    x: share(point.left, bounds.left, room.x, before.x),
    y: share(point.top, bounds.top, room.y, before.y),
  };
}

export function keepInside(point: Point, bounds: Bounds, size: { width: number; height: number }): Point {
  return toPoint(toPlace(point, bounds, size, { x: 0, y: 0 }), bounds, size);
}

/** Whole on screen. A pixel of slack: a page's own rectangles fall on fractions. */
export function isInside(box: Box, bounds: Bounds): boolean {
  return box.left >= bounds.left - 1 && box.top >= bounds.top - 1
    && box.left + box.width <= bounds.left + bounds.width + 1 && box.top + box.height <= bounds.top + bounds.height + 1;
}

/** Against the edges it was let go near. */
export function snap(point: Point, bounds: Bounds, size: { width: number; height: number }): Point {
  const room = free(bounds, size);
  const near = (at: number, start: number, length: number) => {
    const from = at - start - FRAME_MARGIN;
    return start + FRAME_MARGIN + (from <= SNAP_PX ? 0 : from >= length - SNAP_PX ? length : from);
  };
  return { left: near(point.left, bounds.left, room.x), top: near(point.top, bounds.top, room.y) };
}

export function readPlace(): Place {
  try {
    const stored = JSON.parse(machineLocalStorage()?.getItem(STORAGE_KEY) ?? 'null') as { v?: unknown; x?: unknown; y?: unknown } | null;
    if (stored?.v !== 1 || !Number.isFinite(stored.x) || !Number.isFinite(stored.y)) return DEFAULT_PLACE;
    return { x: clamp(stored.x as number, 0, 1), y: clamp(stored.y as number, 0, 1) };
  } catch {
    return DEFAULT_PLACE;
  }
}

export function storePlace(place: Place): void {
  try {
    machineLocalStorage()?.setItem(STORAGE_KEY, JSON.stringify({ v: 1, x: place.x, y: place.y }));
  } catch { /* Kept until the page goes. */ }
}
