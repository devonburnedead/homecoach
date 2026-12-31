import { test } from "node:test";
import assert from "node:assert/strict";
import { createLandmarkSmoother, createHysteresisGuard, measureJitterVariance } from "../modules/pose-signal.js";
import { computeAdaptiveTarget, summarizeCheckin, daysSinceLastSession, PAIN_AREAS, GENTLE_SUBSTITUTES } from "../modules/progression.js";

test("LandmarkSmoother cuts high-frequency pose jitter variance by >= 75%", () => {
  const smoother = createLandmarkSmoother({ minCutoff: 1.0, beta: 0.02, minVisibility: 0.45 });
  const rawSeries = [];
  const smoothSeries = [];
  for (let i = 0; i < 60; i++) {
    const noise = (i % 2 === 0 ? 1 : -1) * 0.03;
    const x = 0.5 + noise;
    rawSeries.push(x);
    const lm = Array.from({ length: 33 }, () => ({ x, y: 0.5, z: 0, visibility: 0.95 }));
    const out = smoother.filter(lm, i * 33);
    assert.ok(out);
    smoothSeries.push(out[11].x);
  }
  const rawVar = measureJitterVariance(rawSeries);
  const smoothVar = measureJitterVariance(smoothSeries);
  assert.ok(smoothVar <= rawVar * 0.25, `Expected >=75% reduction, got raw=${rawVar} smooth=${smoothVar}`);
  assert.equal(smoother.getStats().framesAccepted, 60);
});

test("LandmarkSmoother rejects low visibility and resets cleanly", () => {
  const smoother = createLandmarkSmoother({ minVisibility: 0.45 });
  const lowVis = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.15 }));
  assert.equal(smoother.filter(lowVis, 1000), null);
  assert.equal(smoother.getStats().framesRejected, 1);
  smoother.reset();
  assert.equal(smoother.getStats().framesIn, 0);
});

test("HysteresisGuard ignores transient spikes and commits after dwell", () => {
  const guard = createHysteresisGuard({ minDwellMs: 180 });
  assert.equal(guard.update("rest", 100), "rest");
  assert.equal(guard.update("peak", 200), "rest");
  assert.equal(guard.update("peak", 320), "rest");
  assert.equal(guard.update("peak", 380), "peak");
  guard.reset();
  assert.equal(guard.update("rest", 500), "rest");
});

test("computeAdaptiveTarget handles easy progression, maxLevel cap, inactivity and pain deloads", () => {
  assert.equal(PAIN_AREAS.length, 4);
  assert.equal(GENTLE_SUBSTITUTES.squat, "step");

  const easy = computeAdaptiveTarget({ baseTarget: 10, level: 2, maxLevel: 5, daysSinceLast: 1, checkin: { effort: "easy" }, moveId: "squat" });
  assert.equal(easy.nextLevel, 3);
  assert.equal(easy.target, 11);
  assert.equal(easy.deloadFactor, 1);
  assert.equal(easy.holdLevel, false);

  const capped = computeAdaptiveTarget({ baseTarget: 10, level: 5, maxLevel: 5, daysSinceLast: 1, checkin: { effort: "easy" }, moveId: "squat" });
  assert.equal(capped.nextLevel, 5);

  const inactive10 = computeAdaptiveTarget({ baseTarget: 10, level: 2, maxLevel: 5, daysSinceLast: 10, checkin: { effort: "easy" }, moveId: "squat" });
  assert.equal(inactive10.target, 8);
  assert.equal(inactive10.deloadFactor, 0.75);
  assert.equal(inactive10.deloadReason, "inactivity");
  assert.equal(inactive10.holdLevel, true);

  const inactive21 = computeAdaptiveTarget({ baseTarget: 10, level: 2, maxLevel: 5, daysSinceLast: 21, checkin: { effort: "easy" }, moveId: "squat" });
  assert.equal(inactive21.target, 7);
  assert.equal(inactive21.deloadFactor, 0.65);

  const pain = computeAdaptiveTarget({ baseTarget: 10, level: 2, maxLevel: 5, daysSinceLast: 1, checkin: { effort: "good", pain: ["knees"] }, moveId: "squat" });
  assert.equal(pain.target, 8);
  assert.equal(pain.deloadReason, "pain");
  assert.equal(pain.substitute, "step");
  assert.ok(pain.advice.en.length > 10 && pain.advice.hi.length > 10);

  assert.match(summarizeCheckin({ effort: "hard", pain: ["knees"] }, "en"), /knees/i);
  assert.match(summarizeCheckin({ effort: "hard", pain: ["knees"] }, "hi"), /घुटने/);
  assert.equal(daysSinceLastSession([{ t: Date.now() - 86400000 * 9 }]), 9);
});
