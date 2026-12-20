import assert from "node:assert/strict";
import { test } from "node:test";
import { calibrateFsrsParameters, evaluateFsrsLogs, MIN_CALIBRATION_REVIEWS } from "./fsrsOptimizer";
import { DEFAULT_FSRS_WEIGHTS, Rating, review, sanitizeFsrsWeights, type ReviewLogEntry } from "./srs";

const DAY = 86_400_000;

test("calibrateFsrsParameters guards small histories below MIN_CALIBRATION_REVIEWS", () => {
  const small: ReviewLogEntry[] = Array.from({ length: 10 }, (_, i) => ({
    id: `w-${i}`,
    at: 1_700_000_000_000 + i * DAY,
    g: Rating.Good,
    st: 0,
    s: 0,
    d: 5,
    el: 0,
  }));
  const res = calibrateFsrsParameters(small, 0.9);
  assert.equal(res.ok, false);
  assert.equal(res.improved, false);
  assert.deepEqual(res.weights, [...DEFAULT_FSRS_WEIGHTS]);
  assert.ok(res.before.evaluableReviews < MIN_CALIBRATION_REVIEWS);
});

test("calibrateFsrsParameters lowers log-loss for a faster-forgetting learner and produces valid ts-fsrs weights", () => {
  const base = Date.UTC(2026, 9, 1);
  const logs: ReviewLogEntry[] = [];
  // 45 words seen on day 0 (Good), then reviewed 3 days later where this learner forgets ~65% of them
  for (let i = 0; i < 45; i++) {
    const t0 = base + i * 60_000;
    logs.push({ id: `fast-${i}`, at: t0, g: Rating.Good, st: 0, s: 0, d: 0, el: 0 });
    const forgot = i % 3 !== 0; // 30/45 forgotten -> 33% retention vs default ~85% predicted
    logs.push({
      id: `fast-${i}`,
      at: t0 + 3 * DAY,
      g: forgot ? Rating.Again : Rating.Good,
      st: 1,
      s: 2.3,
      d: 5,
      el: 3,
    });
  }

  const res = calibrateFsrsParameters(logs, 0.9);
  assert.equal(res.ok, true);
  assert.equal(res.improved, true);
  assert.equal(res.before.evaluableReviews, 45);
  assert.ok(res.after.logLoss < res.before.logLoss, `expected logLoss drop: ${res.before.logLoss} -> ${res.after.logLoss}`);
  assert.ok(sanitizeFsrsWeights(res.weights), "calibrated weights must pass ts-fsrs bounds");

  // Calibrated faster-forgetting weights should yield a shorter initial Good stability than default
  const defaultCard = review(undefined, Rating.Good, base, 0.9);
  const calibratedCard = review(undefined, Rating.Good, base, 0.9, res.weights);
  assert.ok(calibratedCard.s <= defaultCard.s, `expected stability <= default (${calibratedCard.s} vs ${defaultCard.s})`);
});

test("calibrateFsrsParameters lowers log-loss for a high-retention learner and evaluates mid-history snapshots", () => {
  const base = Date.UTC(2026, 9, 1);
  const logs: ReviewLogEntry[] = [];
  // 40 existing Review cards reviewed way overdue (14 days elapsed on s=3) yet almost always remembered
  for (let i = 0; i < 40; i++) {
    logs.push({
      id: `strong-${i}`,
      at: base + i * 60_000,
      g: i === 0 ? Rating.Again : Rating.Good,
      st: 2,
      s: 3,
      d: 5,
      el: 14,
    });
  }
  const evalBefore = evaluateFsrsLogs(logs, DEFAULT_FSRS_WEIGHTS, 0.9);
  assert.equal(evalBefore.evaluableReviews, 40);
  assert.ok(evalBefore.observedRetention > 0.95);

  const res = calibrateFsrsParameters(logs, 0.9);
  assert.equal(res.ok, true);
  assert.equal(res.improved, true);
  assert.ok(res.after.logLoss < res.before.logLoss);
});
