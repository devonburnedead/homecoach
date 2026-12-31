import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStreakWithGrace, buildHeatmap28, computePersonalBests, computeFormTrend } from "../modules/analytics.js";
import { loadStateSafe, saveStateSafe, exportBackupJSON, importBackupJSON, sanitizeState, fnv1aHex } from "../modules/storage-safe.js";

const DAY = 86400000;

test("computeStreakWithGrace preserves streak across a single weekly rest day", () => {
  const today = Date.parse("2026-12-30T12:00:00Z");
  // Active on days 0,1,2,3, [miss day 4], 5,6,7,8,9 -> strict=4, grace=9
  const offsets = [0, 1, 2, 3, 5, 6, 7, 8, 9];
  const sessions = offsets.map(d => ({ t: today - d * DAY, ex: [{ id: "march", reps: 20, good: 18 }] }));
  const res = computeStreakWithGrace(sessions, { today, graceDaysPerWeek: 1 });
  assert.equal(res.strictStreak, 4);
  assert.equal(res.currentStreak, 9);
  assert.equal(res.graceUsed, 1);
  assert.ok(res.bestStreak >= 9);
});

test("buildHeatmap28 returns 28 daily buckets with intensity levels", () => {
  const today = Date.parse("2026-12-30T12:00:00Z");
  const sessions = [
    { t: today - 2 * DAY, ex: [{ id: "march", reps: 20 }] },
    { t: today - 1 * DAY, ex: [{ id: "squat", reps: 50 }] },
    { t: today, ex: [{ id: "step", reps: 90 }] }
  ];
  const heatmap = buildHeatmap28(sessions, today);
  assert.equal(heatmap.length, 28);
  assert.equal(heatmap[25].level, 1);
  assert.equal(heatmap[26].level, 2);
  assert.equal(heatmap[27].level, 3);
  assert.equal(heatmap[0].level, 0);
});

test("computePersonalBests and computeFormTrend track reps and accuracy delta", () => {
  const sessions = [
    { ex: [{ id: "squat", reps: 10, good: 6 }] },
    { ex: [{ id: "squat", reps: 12, good: 7 }] },
    { ex: [{ id: "squat", reps: 14, good: 12 }] },
    { ex: [{ id: "squat", reps: 15, good: 14 }] }
  ];
  const bests = computePersonalBests(sessions);
  assert.equal(bests.squat.bestReps, 15);
  assert.equal(bests.squat.bestFormPct, 93);
  assert.equal(bests.squat.totalSets, 4);

  const trend = computeFormTrend(sessions);
  assert.ok(trend.recentPct > trend.priorPct);
  assert.ok(trend.deltaPct > 0);
});

test("loadStateSafe recovers 100% from corrupt primary JSON via :lkg shadow", () => {
  const map = new Map();
  const storage = {
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v))
  };

  const saved = saveStateSafe(storage, { v: 8, lang: "hi", rounds: 2, on: ["march"], data: { march: { level: 2, log: [] } }, sessions: [{ d: "2026-12-30", t: 1000, ex: [{ id: "march", reps: 20 }] }] });
  assert.equal(saved.ok, true);

  // Corrupt primary key
  map.set("homecoach2", "{broken json{{{");
  const loaded = loadStateSafe(storage, "homecoach2");
  assert.equal(loaded.recovered, true);
  assert.equal(loaded.source, "lkg");
  assert.equal(loaded.state.lang, "hi");
  assert.equal(loaded.state.sessions.length, 1);
});

test("sanitizeState, fnv1aHex, exportBackupJSON and importBackupJSON merge & detect tampering", () => {
  assert.match(fnv1aHex("homecoach"), /^[0-9a-f]{8}$/);
  const clean = sanitizeState({ data: null, prefs: null, rounds: 0, on: "bad" });
  assert.deepEqual(clean.data, {});
  assert.deepEqual(clean.prefs, {});
  assert.equal(clean.rounds, 1);
  assert.deepEqual(clean.on, []);

  const s1 = { v: 8, lang: "en", sound: "all", rounds: 1, on: ["march"], data: { march: { level: 1, log: [] } }, sessions: [{ d: "2026-12-29", t: 100, ex: [{ id: "march", reps: 10 }] }] };
  const s2 = { v: 8, lang: "en", sound: "all", rounds: 1, on: ["march"], data: { march: { level: 3, log: [] } }, sessions: [{ d: "2026-12-30", t: 200, ex: [{ id: "march", reps: 15 }] }] };
  const backup = exportBackupJSON(s2);
  const imported = importBackupJSON(backup, s1);
  assert.equal(imported.mergedSessions, 2);
  assert.equal(imported.state.data.march.level, 3);

  const tampered = backup.replace('"lang": "en"', '"lang": "hi"');
  assert.throws(() => importBackupJSON(tampered), /Checksum mismatch/);
});
