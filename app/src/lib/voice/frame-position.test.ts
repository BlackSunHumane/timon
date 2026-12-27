/** The call frame stays on screen, against the edge it was put on, whatever the window becomes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameSize, isInside, keepInside, shownSize, snap, toPlace, toPoint, type Bounds } from './frame-position';

const wide: Bounds = { left: 0, top: 0, width: 1200, height: 800 };
const STRIP = 36;

const inside = (at: { left: number; top: number }, size: { width: number; height: number }, bounds: Bounds) => at.left >= bounds.left + 8
  && at.top >= bounds.top + 8 && at.left + size.width <= bounds.left + bounds.width - 8 && at.top + size.height <= bounds.top + bounds.height - 8;

test('a frame against an edge stays on it when the window shrinks, and stays whole', () => {
  const size = frameSize('normal', wide, STRIP);
  const place = toPlace({ left: 1200 - 8 - size.width, top: 300 }, wide, size, { x: 0, y: 0 });
  assert.equal(place.x, 1);
  for (const bounds of [{ ...wide, width: 700, height: 400 }, { left: 40, top: 48, width: 660, height: 300 }]) {
    const at = toPoint(place, bounds, frameSize('normal', bounds, STRIP));
    assert.equal(at.left + size.width, bounds.left + bounds.width - 8);
    assert.ok(inside(at, frameSize('normal', bounds, STRIP), bounds));
  }
});

test('no size is larger than the window, and a phone gets the small one or the full width', () => {
  const phone: Bounds = { left: 0, top: 0, width: 360, height: 640 };
  assert.equal(shownSize(null, wide), 'normal');
  assert.equal(shownSize(null, phone), 'mini');
  assert.equal(shownSize('normal', phone), 'mini');
  assert.deepEqual(frameSize(shownSize('large', phone), phone, STRIP), { width: 344, height: 596 });
  // The keyboard of the phone leaves little: the strip is what must remain.
  const keyboard = { ...phone, height: 180 };
  assert.deepEqual(frameSize('large', keyboard, STRIP), { width: 344, height: 164 });
  assert.ok(inside(toPoint({ x: 1, y: 1 }, keyboard, frameSize('large', keyboard, STRIP)), frameSize('large', keyboard, STRIP), keyboard));
  assert.equal(frameSize('normal', wide, STRIP, true).height, STRIP);
});

test('a place of the page counts only when it is whole on screen, to a pixel', () => {
  const bounds: Bounds = { left: 40, top: 48, width: 660, height: 300 };
  const box = { left: 40, top: 48, width: 660, height: 300 };
  assert.equal(isInside(box, bounds), true);
  assert.equal(isInside({ ...box, top: 47.4 }, bounds), true);
  for (const out of [{ top: 40 }, { left: 30 }, { width: 670 }, { height: 310 }]) assert.equal(isInside({ ...box, ...out }, bounds), false);
});

test('let go near an edge it goes to it; dragged out it comes back; without room the old share is kept', () => {
  const size = frameSize('mini', wide, STRIP);
  assert.deepEqual(snap({ left: 30, top: 300 }, wide, size), { left: 8, top: 300 });
  assert.deepEqual(snap({ left: 40, top: 800 - 8 - size.height - 20 }, wide, size), { left: 40, top: 800 - 8 - size.height });
  assert.deepEqual(keepInside({ left: -500, top: 5000 }, wide, size), { left: 8, top: 800 - 8 - size.height });
  const narrow = { ...wide, width: 360 };
  assert.equal(toPlace({ left: 8, top: 8 }, narrow, frameSize('large', narrow, STRIP), { x: 0.7, y: 0 }).x, 0.7);
});
