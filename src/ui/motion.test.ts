import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeMagneticOffset,
  computeSpotlightCoords,
  computeTiltAngles,
  easeOutExpo,
  PIGMENT_COLORS,
  prefersReducedMotion,
  shouldSkipPointerFx,
} from "./motion";
import { computeLinkAlpha, stepStarNode } from "./ConstellationBackdrop";

const rect = { left: 100, top: 200, width: 200, height: 100 };

test("computeSpotlightCoords normalizes and clamps pointer coordinates", () => {
  assert.deepEqual(computeSpotlightCoords(200, 250, rect), {
    xPct: 50,
    yPct: 50,
    xPx: 100,
    yPx: 50,
  });
  assert.deepEqual(computeSpotlightCoords(-50, 999, rect), {
    xPct: 0,
    yPct: 100,
    xPx: 0,
    yPx: 100,
  });
  // Degenerate zero-size rect never yields NaN.
  const zero = computeSpotlightCoords(5, 5, { left: 0, top: 0, width: 0, height: 0 });
  assert.ok(Number.isFinite(zero.xPct) && Number.isFinite(zero.yPct));
});

test("computeTiltAngles maps corners symmetrically within maxDeg", () => {
  const center = computeTiltAngles(200, 250, rect, 5);
  assert.equal(center.rx, 0);
  assert.equal(center.ry, 0);
  assert.equal(center.gx, 50);
  assert.equal(center.gy, 50);

  const topLeft = computeTiltAngles(100, 200, rect, 4.5);
  assert.equal(topLeft.rx, 4.5);
  assert.equal(topLeft.ry, -4.5);
  assert.equal(topLeft.gx, 0);
  assert.equal(topLeft.gy, 0);

  const bottomRight = computeTiltAngles(500, 500, rect, 4.5);
  assert.equal(bottomRight.rx, -4.5);
  assert.equal(bottomRight.ry, 4.5);
  assert.equal(bottomRight.gx, 100);
  assert.equal(bottomRight.gy, 100);
});

test("computeMagneticOffset clamps gently inside maxPx", () => {
  assert.deepEqual(computeMagneticOffset(200, 250, rect, 4), { dx: 0, dy: 0 });
  assert.deepEqual(computeMagneticOffset(999, -999, rect, 4), { dx: 4, dy: -4 });
});

test("easeOutExpo is monotonic, bounded, and hits exact endpoints", () => {
  assert.equal(easeOutExpo(0), 0);
  assert.equal(easeOutExpo(1), 1);
  assert.equal(easeOutExpo(-0.2), 0);
  assert.equal(easeOutExpo(1.5), 1);
  assert.ok(easeOutExpo(0.25) > 0.7);
  assert.ok(easeOutExpo(0.5) > easeOutExpo(0.25));
  assert.ok(easeOutExpo(0.9) > easeOutExpo(0.5));
});

test("Node SSR environment safely checks reduced motion and defines field-guide pigments", () => {
  assert.equal(prefersReducedMotion(), false);
  assert.equal(shouldSkipPointerFx(), true);
  assert.ok(PIGMENT_COLORS.length >= 4);
});

test("constellation helpers decay monotonically and wrap star nodes across viewport edges", () => {
  assert.equal(computeLinkAlpha(0, 150, 0.3), 0.3);
  assert.equal(computeLinkAlpha(150, 150, 0.3), 0);
  assert.equal(computeLinkAlpha(200, 150, 0.3), 0);
  assert.ok(computeLinkAlpha(50, 150, 0.3) > computeLinkAlpha(100, 150, 0.3));

  const star = { x: -13, y: 815, vx: -0.5, vy: 0.5, r: 1.5, alpha: 0.6, phase: 0, hue: "gold" as const };
  stepStarNode(star, 1280, 800);
  assert.equal(star.x, 1292);
  assert.equal(star.y, -12);
});
