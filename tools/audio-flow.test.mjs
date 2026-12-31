import { test } from "node:test";
import assert from "node:assert/strict";
import { createVoiceCoach, playChime, MILESTONE_CUES } from "../modules/coach-audio.js";
import { createSessionFlow, WARMUP_STEPS, COOLDOWN_STEPS, ALLOW_SKIP_EXERCISE, canSkipExercise } from "../modules/session-flow.js";

test("VoiceCoach suppresses spam bursts and honors priority-3 interrupts", () => {
  const spoken = [];
  let cancels = 0;
  let now = 0;
  const coach = createVoiceCoach({
    speakFn: (text, opts) => spoken.push({ text, ...opts }),
    cancelFn: () => { cancels++; },
    nowFn: () => now,
    debounceMs: 1400,
    rate: 0.9,
    lang: "en"
  });

  for (let i = 0; i < 10; i++) {
    coach.cue("goodForm", { priority: 1 });
    now += 50;
  }
  assert.equal(spoken.length, 1);
  assert.equal(coach.getStats().suppressed, 9);

  coach.cue("sessionDone", { priority: 3 });
  assert.equal(cancels, 1);
  assert.equal(spoken.length, 2);
  assert.equal(spoken[1].text, MILESTONE_CUES.sessionDone.en);
});

test("VoiceCoach fires bilingual EN/HI rep milestones and clamps rate", () => {
  const spoken = [];
  let now = 0;
  const coach = createVoiceCoach({
    speakFn: (text, opts) => spoken.push({ text, ...opts }),
    nowFn: () => now,
    lang: "hi",
    rate: 1.0
  });

  coach.onRep(5, 10); now += 2000;
  coach.onRep(7, 10); now += 2000;
  coach.onRep(9, 10); now += 2000;
  assert.deepEqual(
    spoken.map(x => x.text),
    [MILESTONE_CUES.halfway.hi, MILESTONE_CUES.lastThree.hi, MILESTONE_CUES.lastOne.hi]
  );

  assert.equal(coach.setRate(0.4), 0.75);
  assert.equal(coach.setRate(1.5), 1.1);
  coach.resetSet();
  coach.setLang("en");
  coach.onRep(5, 10);
  assert.equal(spoken[3].text, MILESTONE_CUES.halfway.en);
});

test("playChime synthesizes distinct cues and handles null AudioContext", () => {
  let oscCount = 0;
  const actx = {
    currentTime: 0,
    destination: {},
    createOscillator: () => {
      oscCount++;
      return {
        type: "",
        frequency: { setValueAtTime: () => {} },
        connect: () => {},
        start: () => {},
        stop: () => {}
      };
    },
    createGain: () => ({
      gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
      connect: () => {}
    })
  };

  assert.equal(playChime(null, "rep"), false);
  assert.equal(playChime(actx, "rep"), true);
  assert.equal(playChime(actx, "milestone"), true);
  assert.equal(playChime(actx, "restTick"), true);
  assert.equal(playChime(actx, "complete"), true);
  assert.ok(oscCount >= 7);
});

test("SessionFlow sequences warmup, work, interactive rest, cooldown and done cleanly", () => {
  assert.equal(WARMUP_STEPS.length, 2);
  assert.equal(COOLDOWN_STEPS.length, 2);

  const flow = createSessionFlow({ moveIds: ["march", "squat"], includeWarmup: true, includeCooldown: true, restSeconds: 20 });
  assert.equal(flow.current().type, "warmup");
  flow.next();
  assert.equal(flow.current().type, "warmup");
  flow.next();
  assert.equal(flow.current().type, "work");
  assert.equal(flow.current().moveId, "march");

  flow.next();
  assert.equal(flow.current().type, "rest");
  assert.equal(flow.progress().restRemaining, 20);
  assert.equal(flow.progress().nextMoveId, "squat");

  flow.extendRest(15);
  assert.equal(flow.progress().restRemaining, 35);
  flow.togglePause();
  flow.tickRest(10);
  assert.equal(flow.progress().restRemaining, 35);
  flow.togglePause();
  flow.tickRest(5);
  assert.equal(flow.progress().restRemaining, 30);

  flow.skipRest();
  assert.equal(flow.current().type, "work");
  assert.equal(flow.current().moveId, "squat");

  // No trailing rest after last move -> goes directly to cooldown
  flow.next();
  assert.equal(flow.current().type, "cooldown");
  flow.next();
  assert.equal(flow.current().type, "cooldown");
  flow.next();
  assert.equal(flow.current().type, "done");
  assert.equal(flow.progress().percent, 100);
});

test("SessionFlow strictly disables skipping exercises during workouts", () => {
  assert.equal(ALLOW_SKIP_EXERCISE, false);
  assert.equal(canSkipExercise(), false);
  const flow = createSessionFlow({ moveIds: ["march", "squat"], includeWarmup: false, includeCooldown: false, restSeconds: 10 });
  assert.equal(flow.current().type, "work");
  assert.equal(flow.current().moveId, "march");
  const res = flow.skipExercise();
  assert.equal(res.skipped, false);
  assert.equal(res.reason, "skip_disabled");
  assert.equal(flow.current().moveId, "march");
});
