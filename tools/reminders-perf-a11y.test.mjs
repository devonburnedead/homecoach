import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  QUIET_START_HOUR,
  QUIET_END_HOUR,
  REMINDER_SLOTS_1H,
  REMINDER_SLOTS_2H,
  ALL_NAG_MESSAGES,
  isWithinAllowedHours,
  buildDailyNagPlan,
  buildNativeReminderPlan,
  buildSnoozeNotification,
  syncNativeReminders
} from "../modules/reminders.js";
import { createFrameBudget, createResourceGuard } from "../modules/perf-guard.js";
import { TEXT_SCALES, HIGH_CONTRAST_VARS, contrastRatio, normalizeA11yPrefs, applyA11yPrefs, announcePolite } from "../modules/a11y-prefs.js";

test("Reminders skip today when completedToday is true and sync with Capacitor shape", async () => {
  const now = new Date("2026-12-30T09:00:00");
  const plan = buildNativeReminderPlan({ completedToday: true, now, lang: "hi" });
  assert.equal(plan.notifications.length, 6);
  assert.equal(plan.skippedToday, true);
  assert.ok(plan.notifications[0].title.includes("होम"));

  const snooze = buildSnoozeNotification({ minutes: 30, now });
  assert.equal(snooze.minutes, 30);
  assert.equal(snooze.schedule.at.getTime() - now.getTime(), 30 * 60000);

  let scheduledCount = 0;
  let canceledCount = 0;
  const mockLN = {
    getPending: async () => ({ notifications: [{ id: 7001 }] }),
    cancel: async ({ notifications }) => { canceledCount = notifications.length; },
    schedule: async ({ notifications }) => { scheduledCount = notifications.length; }
  };
  const res = await syncNativeReminders(mockLN, { hour: 9, minute: 0, completedToday: false, now });
  assert.equal(canceledCount, 1);
  assert.equal(scheduledCount, 7);
  assert.equal(res.native, true);
  assert.equal(res.scheduled, 7);
});

test("Hourly/2-hourly bilingual Hindi+English nags strictly respect 8 AM - 7:59 PM quiet hours (JS + Android Java)", () => {
  assert.equal(QUIET_END_HOUR, 8);
  assert.equal(QUIET_START_HOUR, 20);
  assert.equal(REMINDER_SLOTS_1H.length, 12);
  assert.equal(REMINDER_SLOTS_2H.length, 6);
  assert.ok(ALL_NAG_MESSAGES.length >= 48, `Expected >=48 bilingual nags, got ${ALL_NAG_MESSAGES.length}`);
  for (const m of ALL_NAG_MESSAGES) {
    assert.ok(m.et && m.eb && m.ht && m.hb, "Nag missing EN or HI fields");
    assert.match(m.ht + m.hb, /[\u0900-\u097F]/, "Hindi nag must contain Devanagari");
  }

  assert.equal(isWithinAllowedHours(7), false);
  assert.equal(isWithinAllowedHours(8), true);
  assert.equal(isWithinAllowedHours(19), true);
  assert.equal(isWithinAllowedHours(20), false);
  assert.equal(isWithinAllowedHours(23), false);

  const morning = new Date("2026-06-15T07:30:00");
  const plan1h = buildDailyNagPlan({ freqHours: 1, lang: "hi", completedToday: false, streak: 5, now: morning });
  const plan2h = buildDailyNagPlan({ freqHours: 2, lang: "en", completedToday: false, streak: 5, now: morning });
  assert.ok(plan1h.items.length >= 24);
  assert.ok(plan2h.items.length >= 12 && plan2h.items.length < plan1h.items.length);
  for (const item of [...plan1h.items, ...plan2h.items]) {
    const h = new Date(item.at).getHours();
    assert.ok(h >= 8 && h < 20, `Scheduled out-of-hours nag at ${h}:00`);
  }
  assert.match(plan1h.items[0].title + plan1h.items[0].body, /[\u0900-\u097F]/);

  // Snoozing at 19:45 for 30m would cross 20:00 -> suppressed!
  const lateSnooze = buildSnoozeNotification({ minutes: 30, lang: "hi", now: new Date("2026-06-15T19:45:00") });
  assert.equal(lateSnooze.suppressedByQuietHours, true);
  assert.equal(lateSnooze.schedule, null);

  // Native Android Reminders.java enforces QUIET_START_HOUR = 20 in replaceAll, armAll, and Fire
  const javaSrc = fs.readFileSync(path.resolve("android/app/src/main/java/com/devon/homecoach/Reminders.java"), "utf8");
  assert.ok(javaSrc.includes("QUIET_START_HOUR = 20"));
  assert.ok(javaSrc.includes("QUIET_END_HOUR = 8"));
  assert.ok(javaSrc.includes("isQuietTime"));
  assert.ok(javaSrc.includes("if (id != TEST_ID && isQuietTime"));
});

test("FrameBudget reduces 60Hz inference to <=18Hz (>=65% savings) and ResourceGuard leaks zero handles", () => {
  const budget = createFrameBudget({ targetFps: 18 });
  for (let i = 0; i < 60; i++) budget.shouldRun(i * (1000 / 60));
  const stats = budget.getStats();
  assert.ok(stats.savedPct >= 65, `Expected >=65% frame savings, got ${stats.savedPct}%`);

  const guard = createResourceGuard();
  let rafCleared = 0;
  let timerCleared = 0;
  let trackStopped = 0;
  let lockReleased = 0;
  guard.trackRaf(11, id => { rafCleared = id; });
  guard.trackTimer(22, id => { timerCleared = id; });
  guard.trackStream({ getTracks: () => [{ stop: () => { trackStopped++; } }] });
  guard.trackWakeLock({ release: () => { lockReleased++; } });
  assert.equal(guard.activeCount(), 4);

  guard.cleanupAll();
  assert.equal(guard.activeCount(), 0);
  assert.equal(rafCleared, 11);
  assert.equal(timerCleared, 22);
  assert.equal(trackStopped, 1);
  assert.equal(lockReleased, 1);
});

test("A11y high-contrast tokens meet WCAG AAA (>=7.0:1) and apply cleanly without browser globals", () => {
  const bg = HIGH_CONTRAST_VARS["--bg"];
  for (const key of ["--ink", "--soft", "--go", "--sun", "--bad"]) {
    const ratio = contrastRatio(bg, HIGH_CONTRAST_VARS[key]);
    assert.ok(ratio >= 7.0, `${key} contrast ${ratio.toFixed(2)} < 7.0`);
  }

  const attrs = {};
  const props = {};
  const mockDoc = {
    documentElement: {
      setAttribute: (k, v) => { attrs[k] = v; },
      style: { setProperty: (k, v) => { props[k] = v; } }
    }
  };
  const prefs = normalizeA11yPrefs({ textScale: "xl", highContrast: true, reducedMotion: true, speechRate: 0.8 });
  assert.equal(prefs.textScale, "xl");
  assert.equal(prefs.scaleFactor, TEXT_SCALES.xl);
  applyA11yPrefs(mockDoc, prefs);
  assert.equal(attrs["data-text-scale"], "xl");
  assert.equal(attrs["data-contrast"], "high");
  assert.equal(attrs["data-reduced-motion"], "true");
  assert.equal(props["--text-scale"], "1.35");

  const liveEl = { textContent: "" };
  announcePolite(liveEl, "Rep 5 complete");
  assert.equal(liveEl.textContent, "Rep 5 complete");
});
