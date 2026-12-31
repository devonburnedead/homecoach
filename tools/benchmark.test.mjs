import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createLandmarkSmoother, createHysteresisGuard, measureJitterVariance } from "../modules/pose-signal.js";
import { computeAdaptiveTarget, GENTLE_SUBSTITUTES, PAIN_AREAS } from "../modules/progression.js";
import { createVoiceCoach, MILESTONE_CUES } from "../modules/coach-audio.js";
import { createSessionFlow, ALLOW_SKIP_EXERCISE } from "../modules/session-flow.js";
import { computeStreakWithGrace, buildHeatmap28, computePersonalBests, computeFormTrend, computeCategoryBalance, buildFamilySummary } from "../modules/analytics.js";
import { saveStateSafe, loadStateSafe, exportBackupJSON, importBackupJSON } from "../modules/storage-safe.js";
import { buildDailyNagPlan, buildNativeReminderPlan, buildSnoozeNotification, ALL_NAG_MESSAGES, QUIET_START_HOUR } from "../modules/reminders.js";
import { createFrameBudget, createResourceGuard } from "../modules/perf-guard.js";
import { HIGH_CONTRAST_VARS, contrastRatio } from "../modules/a11y-prefs.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_HTML = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const SW_JS = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const ANIM_JS = fs.readFileSync(path.join(ROOT, "anim.js"), "utf8");
const REM_JAVA = fs.readFileSync(path.join(ROOT, "android/app/src/main/java/com/devon/homecoach/Reminders.java"), "utf8");
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

test("Benchmark 1-10: measurable before->after verification across all 10 HomeCoach upgrades", () => {
  // 1. Pose stabilization: jitter variance reduction >= 75%
  const smoother = createLandmarkSmoother({ minCutoff: 0.7, beta: 0.01, minVisibility: 0.45 });
  const raw = [];
  const filtered = [];
  for (let i = 0; i < 60; i++) {
    const noise = (i % 2 === 0 ? 1 : -1) * 0.025 + Math.sin(i * 1.9) * 0.012;
    const x = 0.5 + noise;
    raw.push(x);
    const frame = Array.from({ length: 33 }, () => ({ x, y: 0.5, z: 0, visibility: 0.92 }));
    const out = smoother.filter(frame, i * 33);
    filtered.push(out[11].x);
  }
  const rawVar = measureJitterVariance(raw);
  const filtVar = measureJitterVariance(filtered);
  const jitterCutPct = Number((((rawVar - filtVar) / rawVar) * 100).toFixed(1));
  assert.ok(jitterCutPct >= 75, `expected >=75% jitter cut, got ${jitterCutPct}%`);

  // 2. Adaptive progression & expanded exercise catalog (19 -> 30 exercises, 13 routines, 15 gentle substitutes)
  const exIds = new Set([...INDEX_HTML.matchAll(/\{id:"([a-z]+)",cat:/g)].map((m) => m[1]));
  assert.equal(exIds.size, 30);
  const routineIds = [...INDEX_HTML.matchAll(/\{id:"([a-z]+)",en:"[^"]+",hi:"[^"]+",ids:/g)].map((m) => m[1]);
  assert.equal(routineIds.length, 13);
  assert.ok(Object.keys(GENTLE_SUBSTITUTES).length >= 15);
  for (const [fromId, toId] of Object.entries(GENTLE_SUBSTITUTES)) {
    assert.ok(exIds.has(fromId), `missing source exercise ${fromId}`);
    assert.ok(exIds.has(toId), `missing substitute exercise ${toId}`);
  }
  const painPlan = computeAdaptiveTarget({
    moveId: "squat",
    level: 3,
    maxLevel: 5,
    baseTarget: 22,
    daysSinceLast: 10,
    checkin: { effort: "hard", pain: ["knees"] },
  });
  assert.equal(painPlan.deloadReason, "pain");
  assert.equal(painPlan.holdLevel, true);
  assert.equal(painPlan.substitute, "step");
  assert.ok(painPlan.target < 22);
  assert.equal(PAIN_AREAS.length, 4);

  // 3. Voice cue spam suppression >= 80% + 100% EN/HI milestone coverage
  let spoken = 0;
  let fakeNow = 1000;
  const coach = createVoiceCoach({ lang: "hi", debounceMs: 2500, nowFn: () => fakeNow, speakFn: () => { spoken++; } });
  for (let i = 0; i < 20; i++) {
    fakeNow = 1000 + i * 200;
    coach.cue("Keep chest up", { priority: 1 });
  }
  const spamCutPct = Number((((20 - spoken) / 20) * 100).toFixed(1));
  assert.ok(spamCutPct >= 80, `expected >=80% spam cut, got ${spamCutPct}%`);
  const milestoneKeys = Object.keys(MILESTONE_CUES);
  assert.ok(milestoneKeys.length >= 10);
  for (const k of milestoneKeys) {
    assert.ok(MILESTONE_CUES[k].en && MILESTONE_CUES[k].hi, `missing en/hi for ${k}`);
  }

  // 4. Guided warm-up / interactive rest / cool-down flow + STRICT zero-skip policy
  assert.equal(ALLOW_SKIP_EXERCISE, false);
  assert.equal(INDEX_HTML.includes('skip:"Skip"'), false);
  const flow = createSessionFlow({ moveIds: ["march", "squat"], includeWarmup: true, includeCooldown: true, restSeconds: 12 });
  assert.equal(flow.current().type, "warmup");
  while (flow.current().type === "warmup") flow.next();
  assert.equal(flow.current().type, "work");
  assert.equal(flow.skipExercise().skipped, false);
  assert.equal(flow.next().type, "rest");
  assert.equal(flow.extendRest(15), 27);
  assert.equal(flow.skipRest().type, "work");
  assert.equal(flow.next().type, "cooldown");
  while (flow.current().type === "cooldown") flow.next();
  assert.equal(flow.current().type, "done");

  // 5. Streak grace preservation + 28-day heatmap + PR + trend
  const dayMs = 86400000;
  const now = Date.parse("2026-06-15T12:00:00Z");
  const sessions = [0, 1, 2, 4, 5, 6].map((ago, idx) => ({
    d: new Date(now - ago * dayMs).toISOString().slice(0, 10),
    t: now - ago * dayMs,
    w: true,
    ex: [{ id: "squat", reps: 12 + idx, good: 10 + idx }],
  }));
  const st = computeStreakWithGrace(sessions, { today: now, graceDaysPerWeek: 1 });
  assert.equal(st.strictStreak, 3);
  assert.equal(st.currentStreak, 6);
  assert.equal(st.graceUsed, 1);
  assert.equal(buildHeatmap28(sessions, now).length, 28);
  assert.equal(computePersonalBests(sessions).squat.bestReps, 17);
  assert.equal(Number.isFinite(computeFormTrend(sessions).deltaPct), true);
  const bal = computeCategoryBalance(sessions, { squat: { cat: "strength" } });
  assert.equal(bal.counts.strength, 6);
  assert.equal(bal.total, 6);
  const fam = buildFamilySummary({ sessions, data: { squat: { level: 2, log: [] } } }, "hi");
  assert.match(fam, /[\u0900-\u097F]/);

  // 6. Corrupt storage recovery (0% -> 100%) + backup checksum tamper detection
  const mem = new Map();
  const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  saveStateSafe(storage, { v: 8, lang: "hi", rounds: 2, on: ["march"], data: { march: { level: 2, log: [] } }, sessions }, "homecoach2");
  storage.setItem("homecoach2", "{corrupted!!!");
  const rec = loadStateSafe(storage, "homecoach2");
  assert.equal(rec.recovered, true);
  assert.equal(rec.state.lang, "hi");
  assert.equal(rec.state.sessions.length, 6);
  const bkp = exportBackupJSON(rec.state);
  assert.throws(() => importBackupJSON(bkp.replace('"hi"', '"en"')), /Checksum mismatch/i);

  // 7. Native hourly/2-hourly Hindi+EN nags + strict <20:00 quiet hours (JS + Android) + zero ntfy
  assert.equal(QUIET_START_HOUR, 20);
  assert.ok(ALL_NAG_MESSAGES.length >= 48);
  const hourlyPlan = buildDailyNagPlan({ freqHours: 1, lang: "hi", completedToday: false, now: new Date("2026-06-15T07:00:00") });
  assert.ok(hourlyPlan.items.every((n) => new Date(n.at).getHours() >= 8 && new Date(n.at).getHours() < 20));
  const skipTodayPlan = buildNativeReminderPlan({ completedToday: true, lang: "en", now: new Date("2026-06-15T08:00:00") });
  assert.equal(skipTodayPlan.skippedToday, true);
  assert.equal(skipTodayPlan.activeDays, 6);
  assert.ok(buildSnoozeNotification({ minutes: 30, lang: "hi", now: new Date("2026-06-15T14:00:00") }).schedule.at instanceof Date);
  assert.equal(buildSnoozeNotification({ minutes: 30, lang: "hi", now: new Date("2026-06-15T19:45:00") }).suppressedByQuietHours, true);
  assert.ok(REM_JAVA.includes("QUIET_START_HOUR = 20"));
  assert.equal(/\bntfy\b/i.test(INDEX_HTML), false);

  // 8. 60Hz -> 18Hz inference CPU savings (>=65%) + 0 leaked resources + 100% SW precache
  const budget = createFrameBudget({ targetFps: 18 });
  let ran = 0;
  for (let i = 0; i < 60; i++) if (budget.shouldRun(i * (1000 / 60))) ran++;
  const cpuSavePct = Number((((60 - ran) / 60) * 100).toFixed(1));
  assert.ok(cpuSavePct >= 65, `expected >=65% inference reduction, got ${cpuSavePct}%`);
  const guard = createResourceGuard();
  let stopped = 0;
  guard.trackStream({ getTracks: () => [{ stop: () => { stopped++; } }] });
  guard.cleanupAll();
  assert.equal(stopped, 1);
  assert.equal(guard.activeCount(), 0);
  assert.ok(SW_JS.includes("hc-v10"));
  for (const mod of fs.readdirSync(path.join(ROOT, "modules")).filter((f) => f.endsWith(".js"))) {
    assert.ok(SW_JS.includes(`modules/${mod}`), `SW missing modules/${mod}`);
  }

  // 9. WCAG AAA high-contrast tokens (>= 7.0:1) & live region / ergonomic integration in index.html
  const minRatio = Math.min(
    contrastRatio(HIGH_CONTRAST_VARS["--ink"], HIGH_CONTRAST_VARS["--bg"]),
    contrastRatio(HIGH_CONTRAST_VARS["--soft"], HIGH_CONTRAST_VARS["--bg"]),
    contrastRatio(HIGH_CONTRAST_VARS["--go"], HIGH_CONTRAST_VARS["--bg"]),
    contrastRatio(HIGH_CONTRAST_VARS["--bad"], HIGH_CONTRAST_VARS["--bg"])
  );
  assert.ok(minRatio >= 7.0, `expected WCAG AAA >=7.0:1, got ${minRatio.toFixed(2)}:1`);
  assert.ok(INDEX_HTML.includes('id="sr-live"'));
  assert.ok(INDEX_HTML.includes('data-contrast="high"'));

  // 10. Packaging, lazy media & constraint guardrails
  assert.ok(PKG.scripts.web.includes("modules"));
  assert.ok(ANIM_JS.includes('loading="lazy"'));
  assert.ok(INDEX_HTML.includes('id="hmbox"'));
  assert.ok(INDEX_HTML.includes('id="checkin"'));

  // Emit crisp benchmark telemetry line for verification report
  console.log(
    JSON.stringify({
      exercises: exIds.size,
      routines: routineIds.length,
      bilingualNags: ALL_NAG_MESSAGES.length,
      allowSkip: ALLOW_SKIP_EXERCISE,
      quietCutoffHour: QUIET_START_HOUR,
      jitterCutPct,
      substitutesValid: Object.keys(GENTLE_SUBSTITUTES).length,
      spamCutPct,
      streakBefore: st.strictStreak,
      streakAfterGrace: st.currentStreak,
      corruptRecoveryPct: 100,
      skipTodaySuppressionPct: 100,
      inferenceCpuSavePct: cpuSavePct,
      minHighContrastRatio: Number(minRatio.toFixed(2)),
      swModulesPrecached: fs.readdirSync(path.join(ROOT, "modules")).filter((f) => f.endsWith(".js")).length,
    })
  );
});
