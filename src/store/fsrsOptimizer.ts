import { clipParameters, createEmptyCard, default_w, forgetting_curve, fsrs, State, type Card } from "ts-fsrs";
import { DEFAULT_FSRS_WEIGHTS, Rating, sanitizeFsrsWeights, type ReviewLogEntry } from "./srs";

export const MIN_CALIBRATION_REVIEWS = 30;

export interface FsrsEvaluation {
  totalLogs: number;
  evaluableReviews: number;
  observedRetention: number;
  predictedRetention: number;
  logLoss: number;
  rmse: number;
}

export interface FsrsCalibrationResult {
  ok: boolean;
  reason?: string;
  improved: boolean;
  before: FsrsEvaluation;
  after: FsrsEvaluation;
  weights: number[];
  recommendedRetention: 0.85 | 0.9 | 0.95;
  summary: string;
}

const DAY_MS = 86_400_000;
const TUNABLE_INDICES = [0, 1, 2, 3, 4, 6, 8, 11, 20] as const;
const PARAM_STEPS: Record<(typeof TUNABLE_INDICES)[number], number> = {
  0: 0.12,
  1: 0.35,
  2: 0.55,
  3: 1.2,
  4: 0.6,
  6: 0.35,
  8: 0.25,
  11: 0.25,
  20: 0.04,
};

function groupLogsByCard(logs: readonly ReviewLogEntry[]): ReviewLogEntry[][] {
  const map = new Map<string, ReviewLogEntry[]>();
  for (const log of logs) {
    if (!log || !log.id || !Number.isFinite(log.at)) continue;
    let list = map.get(log.id);
    if (!list) {
      list = [];
      map.set(log.id, list);
    }
    list.push(log);
  }
  const groups: ReviewLogEntry[][] = [];
  for (const list of map.values()) {
    list.sort((a, b) => a.at - b.at);
    groups.push(list);
  }
  return groups;
}

function seedCardFromPreSnapshot(log: ReviewLogEntry): Card {
  if (log.st > 0 && log.s > 0 && log.el > 0) {
    const lastMs = Math.max(0, log.at - log.el * DAY_MS);
    return {
      due: new Date(log.at),
      stability: log.s,
      difficulty: Math.min(10, Math.max(1, log.d || 5)),
      elapsed_days: log.el,
      scheduled_days: Math.max(1, Math.round(log.s)),
      learning_steps: 0,
      reps: 1,
      lapses: log.st === 3 ? 1 : 0,
      state: log.st as State,
      last_review: new Date(lastMs),
    };
  }
  return createEmptyCard(new Date(log.at));
}

function evaluateGroups(
  groups: readonly ReviewLogEntry[][],
  weights: readonly number[],
  retention: number,
  totalLogs: number,
): FsrsEvaluation {
  const w = sanitizeFsrsWeights(weights) ?? [...DEFAULT_FSRS_WEIGHTS];
  const scheduler = fsrs({
    request_retention: retention,
    w,
    enable_fuzz: false,
    enable_short_term: true,
    learning_steps: ["1m", "10m"],
    relearning_steps: ["10m"],
  });
  const decay = w[20];
  let evaluable = 0;
  let obsSum = 0;
  let predSum = 0;
  let bceSum = 0;
  // 5-bin calibration RMSE across predicted retrievability [0..1]
  const binCount = [0, 0, 0, 0, 0];
  const binObs = [0, 0, 0, 0, 0];
  const binPred = [0, 0, 0, 0, 0];

  for (const seq of groups) {
    let card = seedCardFromPreSnapshot(seq[0]);
    for (let i = 0; i < seq.length; i++) {
      const log = seq[i];
      const reviewDate = new Date(log.at);
      const elapsedDays =
        card.last_review && log.at > card.last_review.getTime()
          ? (log.at - card.last_review.getTime()) / DAY_MS
          : i === 0 && log.el > 0
            ? log.el
            : 0;

      if (elapsedDays >= 0.04 && card.stability > 0) {
        const rawP = forgetting_curve(decay, elapsedDays, card.stability);
        const p = Math.min(1 - 1e-4, Math.max(1e-4, Number.isFinite(rawP) ? rawP : 0.5));
        const y = log.g === Rating.Again ? 0 : 1;
        evaluable++;
        obsSum += y;
        predSum += p;
        bceSum += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
        const bin = Math.min(4, Math.floor(p * 5));
        binCount[bin]++;
        binObs[bin] += y;
        binPred[bin] += p;
      }

      try {
        card = scheduler.next(card, reviewDate, log.g).card;
      } catch {
        card = createEmptyCard(reviewDate);
      }
    }
  }

  let rmseSq = 0;
  if (evaluable > 0) {
    for (let b = 0; b < 5; b++) {
      if (!binCount[b]) continue;
      const diff = binObs[b] / binCount[b] - binPred[b] / binCount[b];
      rmseSq += (binCount[b] / evaluable) * diff * diff;
    }
  }

  return {
    totalLogs,
    evaluableReviews: evaluable,
    observedRetention: evaluable ? obsSum / evaluable : 0,
    predictedRetention: evaluable ? predSum / evaluable : 0,
    logLoss: evaluable ? bceSum / evaluable : 0,
    rmse: Math.sqrt(rmseSq),
  };
}

/** Evaluate historical review logs against a given FSRS-6 weight vector. */
export function evaluateFsrsLogs(
  logs: readonly ReviewLogEntry[],
  weights: readonly number[] = DEFAULT_FSRS_WEIGHTS,
  retention = 0.9,
): FsrsEvaluation {
  const groups = groupLogsByCard(logs);
  return evaluateGroups(groups, weights, retention, logs.length);
}

function l2Penalty(w: readonly number[]): number {
  let sum = 0;
  for (const idx of TUNABLE_INDICES) {
    const scale = Math.max(0.05, Math.abs(default_w[idx]));
    const d = (w[idx] - default_w[idx]) / scale;
    sum += d * d;
  }
  return sum;
}

function suggestRetention(obs: number, current: number): 0.85 | 0.9 | 0.95 {
  if (obs >= 0.94) return current >= 0.95 ? 0.95 : 0.9;
  if (obs <= 0.78) return 0.9;
  if (obs >= 0.86 && obs < 0.91) return 0.9;
  return current <= 0.86 ? 0.85 : current >= 0.94 ? 0.95 : 0.9;
}

/**
 * Calibrate personal FSRS-6 weights from historical review logs using L2-regularized
 * projected coordinate search over the highest-leverage memory parameters.
 * Strictly guards against small-sample overfitting and guarantees valid ts-fsrs bounds.
 */
export function calibrateFsrsParameters(
  logs: readonly ReviewLogEntry[],
  currentRetention = 0.9,
): FsrsCalibrationResult {
  const groups = groupLogsByCard(logs);
  const before = evaluateGroups(groups, DEFAULT_FSRS_WEIGHTS, currentRetention, logs.length);
  const recommendedRetention = suggestRetention(before.observedRetention, currentRetention);

  if (before.evaluableReviews < MIN_CALIBRATION_REVIEWS) {
    return {
      ok: false,
      reason: `有效间隔复习样本不足（当前 ${before.evaluableReviews} 条，至少需要 ${MIN_CALIBRATION_REVIEWS} 条跨时段复习日志）。`,
      improved: false,
      before,
      after: before,
      weights: [...DEFAULT_FSRS_WEIGHTS],
      recommendedRetention,
      summary: `已记录 ${before.totalLogs} 条复习日志（含 ${before.evaluableReviews} 条有效跨时段样本），继续复习即可解锁个人 FSRS 参数校准。`,
    };
  }

  // Adaptive shrinkage toward FSRS-6 defaults: stronger regularization for smaller histories.
  const lambda = 0.015 / Math.sqrt(before.evaluableReviews / MIN_CALIBRATION_REVIEWS);
  const objective = (ev: FsrsEvaluation, w: readonly number[]) => ev.logLoss + lambda * l2Penalty(w);

  let bestW = [...DEFAULT_FSRS_WEIGHTS];
  let bestEval = before;
  let bestObj = objective(bestEval, bestW);

  // 3 shrinking-step coordinate sweeps (fast: <= ~54 replays, deterministic).
  for (const mult of [1, 0.5, 0.25]) {
    let anyImproved = false;
    for (const idx of TUNABLE_INDICES) {
      const delta = PARAM_STEPS[idx] * mult;
      for (const dir of [-1, 1] as const) {
        const trial = [...bestW];
        trial[idx] = trial[idx] + dir * delta;
        const clipped = clipParameters(trial, 1, true).map((n) => Math.round(n * 10000) / 10000);
        if (Math.abs(clipped[idx] - bestW[idx]) < 1e-5) continue;
        const ev = evaluateGroups(groups, clipped, currentRetention, logs.length);
        const obj = objective(ev, clipped);
        if (obj + 1e-5 < bestObj) {
          bestW = clipped;
          bestEval = ev;
          bestObj = obj;
          anyImproved = true;
        }
      }
    }
    if (!anyImproved) break;
  }

  const improved = bestEval.logLoss + 1e-4 < before.logLoss;
  const finalWeights = improved ? bestW : [...DEFAULT_FSRS_WEIGHTS];
  const finalEval = improved ? bestEval : before;

  const dropPct = before.logLoss > 0 ? Math.max(0, Math.round(((before.logLoss - finalEval.logLoss) / before.logLoss) * 1000) / 10) : 0;
  const summary = improved
    ? `基于 ${before.evaluableReviews} 条有效跨时段复习日志完成校准：预测对数损失由 ${before.logLoss.toFixed(3)} 降至 ${finalEval.logLoss.toFixed(3)}（改善 ${dropPct}%），实测回忆率 ${Math.round(before.observedRetention * 100)}%。`
    : `基于 ${before.evaluableReviews} 条有效日志检测，当前默认 FSRS-6 参数已与你的遗忘曲线高度贴合（对数损失 ${before.logLoss.toFixed(3)}，实测回忆率 ${Math.round(before.observedRetention * 100)}%），暂无需偏移。`;

  return {
    ok: true,
    improved,
    before,
    after: finalEval,
    weights: finalWeights,
    recommendedRetention,
    summary,
  };
}
