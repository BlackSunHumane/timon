/** The call stays whole on screen, where it was put, at the size it was given, whatever the window becomes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  centreOf, controlsPoint, isInside, keepInside, sphereAround, sphereSize, SPHERE_MAX, SPHERE_MIN, toPlace, toPoint, windowSize, type Bounds, type Box,
} from './frame-position';

const wide: Bounds = { left: 0, top: 0, width: 1200, height: 800 };
const phone: Bounds = { left: 0, top: 0, width: 375, height: 667 };
const STRIP = 36;

const square = (left: number, top: number, width: number): Box => ({ left, top, width, height: width });
const overlap = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

test('a sphere against an edge stays on it when the window shrinks, and stays whole', () => {
  const size = square(0, 0, 200);
  const place = toPlace({ left: 1200 - 8 - 200, top: 300 }, wide, size, { x: 0, y: 0 });
  assert.equal(place.x, 1);
  for (const bounds of [{ ...wide, width: 700, height: 400 }, { left: 40, top: 48, width: 660, height: 300 }]) {
    const width = sphereSize(200, bounds);
    const at = toPoint(place, bounds, square(0, 0, width));
    assert.equal(at.left + width, bounds.left + bounds.width - 8);
    assert.ok(isInside({ ...at, width, height: width }, bounds));
  }
});

test('the sphere starts large, and is kept between a least and a most that leaves room for its controls', () => {
  assert.equal(sphereSize(null, wide), 192);
  assert.ok(sphereSize(null, phone) > 120 && sphereSize(null, phone) < 150);
  assert.equal(sphereSize(5, wide), SPHERE_MIN);
  assert.equal(sphereSize(5000, { ...wide, width: 3000, height: 2000 }), SPHERE_MAX);
  assert.equal(sphereSize(5000, phone), 375 - 16);
  // The keyboard of a phone leaves next to nothing: the least still wins.
  assert.equal(sphereSize(300, { ...phone, height: 120 }), SPHERE_MIN);
});

test('it grows around its centre, and is pushed back when it would leave the window', () => {
  const grown = sphereAround({ left: 600, top: 400 }, 300, wide);
  assert.deepEqual(grown, square(450, 250, 300));
  assert.deepEqual(centreOf(grown), { left: 600, top: 400 });
  assert.deepEqual(sphereAround({ left: 1150, top: 750 }, 300, wide), square(1200 - 8 - 300, 800 - 8 - 300, 300));
});

test('wherever the sphere is and however large, one line of controls is whole on screen and never over it', () => {
  for (const bounds of [wide, phone, { left: 60, top: 40, width: 700, height: 330 }]) {
    const controls = { width: 230, height: 46 };
    for (const asked of [SPHERE_MIN, 200, SPHERE_MAX]) for (const x of [0, 0.3, 1]) for (const y of [0, 0.5, 1]) {
      const width = sphereSize(asked, bounds);
      const sphere = { ...toPoint({ x, y }, bounds, square(0, 0, width)), width, height: width };
      const at = { ...controlsPoint(sphere, controls, bounds), ...controls };
      assert.ok(isInside(at, bounds), JSON.stringify({ bounds, sphere, at }));
      assert.ok(!overlap(at, sphere), JSON.stringify({ bounds, sphere, at }));
    }
  }
  // Under it as long as there is room, so that they do not jump about.
  const { left, top } = controlsPoint(square(500, 300, 200), { width: 240, height: 40 }, wide);
  assert.deepEqual([left, Math.round(top)], [480, 508]);
});

test('the window of a bubble that keeps one is never larger than the screen', () => {
  assert.deepEqual(windowSize(wide, STRIP), { width: 320, height: 256 });
  assert.deepEqual(windowSize({ ...phone, width: 300, height: 180 }, STRIP), { width: 284, height: 164 });
  // The bar is what must remain.
  assert.equal(windowSize({ ...phone, height: 30 }, STRIP).height, STRIP);
});

test('a place of the page counts only when it is whole on screen, to a pixel', () => {
  const bounds: Bounds = { left: 40, top: 48, width: 660, height: 300 };
  const box = { left: 40, top: 48, width: 660, height: 300 };
  assert.equal(isInside(box, bounds), true);
  assert.equal(isInside({ ...box, top: 47.4 }, bounds), true);
  for (const out of [{ top: 40 }, { left: 30 }, { width: 670 }, { height: 310 }]) assert.equal(isInside({ ...box, ...out }, bounds), false);
});

test('dragged out it comes back; let go near an edge it stays there; without room the old share is kept', () => {
  const size = square(0, 0, 200);
  assert.deepEqual(keepInside({ left: -500, top: 5000 }, wide, size), { left: 8, top: 800 - 8 - 200 });
  assert.deepEqual(keepInside({ left: 20, top: 300 }, wide, size), { left: 20, top: 300 });
  assert.equal(toPlace({ left: 8, top: 8 }, { ...wide, width: 216 }, size, { x: 0.7, y: 0 }).x, 0.7);
});
