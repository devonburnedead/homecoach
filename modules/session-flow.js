export const ALLOW_SKIP_EXERCISE = false;

export function canSkipExercise() {
  return ALLOW_SKIP_EXERCISE;
}

export const WARMUP_STEPS = [
  { id: "shoulder_rolls", en: "Gentle shoulder rolls (20s)", hi: "धीरे-धीरे कंधे घुमाएँ (20 सेकंड)", seconds: 20, duration: 20 },
  { id: "easy_march", en: "Easy march in place (25s)", hi: "अपनी जगह पर हल्का चलें (25 सेकंड)", seconds: 25, duration: 25 }
];

export const COOLDOWN_STEPS = [
  { id: "deep_breathe", en: "Slow deep breathing (25s)", hi: "धीरे-धीरे गहरी साँस लें (25 सेकंड)", seconds: 25, duration: 25 },
  { id: "chest_calf_stretch", en: "Gentle chest & calf stretch (25s)", hi: "सीने और पिंडली का हल्का खिंचाव (25 सेकंड)", seconds: 25, duration: 25 }
];

export function createSessionFlow({
  moveIds = [],
  includeWarmup = true,
  includeCooldown = true,
  restSeconds = 25
} = {}) {
  const phases = [];
  let currentPhase = 0;
  let restRemaining = 0;
  let paused = false;

  if (includeWarmup) {
    phases.push(...WARMUP_STEPS.map(step => ({ type: "warmup", step, seconds: step.seconds, duration: step.duration })));
  }

  for (let i = 0; i < moveIds.length; i++) {
    phases.push({ type: "work", moveId: moveIds[i] });
    if (i < moveIds.length - 1 && restSeconds > 0) {
      phases.push({ type: "rest", seconds: restSeconds, duration: restSeconds, nextMoveId: moveIds[i + 1] });
    }
  }

  if (includeCooldown) {
    phases.push(...COOLDOWN_STEPS.map(step => ({ type: "cooldown", step, seconds: step.seconds, duration: step.duration })));
  }

  phases.push({ type: "done" });

  function syncTimerForCurrent() {
    const p = phases[currentPhase];
    if (p?.type === "rest" || p?.type === "warmup" || p?.type === "cooldown") {
      restRemaining = p.seconds ?? p.duration ?? restSeconds;
    } else {
      restRemaining = 0;
    }
  }

  syncTimerForCurrent();

  function current() {
    return phases[currentPhase];
  }

  function next() {
    if (currentPhase < phases.length - 1) {
      currentPhase++;
      paused = false;
      syncTimerForCurrent();
    }
    return phases[currentPhase];
  }

  function startRest(seconds) {
    restRemaining = Math.max(0, Number(seconds ?? restSeconds));
    paused = false;
    return restRemaining;
  }

  function tickRest(deltaSec = 1) {
    if (paused) return restRemaining;
    if (restRemaining > 0) {
      restRemaining = Math.max(0, restRemaining - deltaSec);
      if (restRemaining <= 0) {
        next();
      }
    }
    return restRemaining;
  }

  function extendRest(addSec = 15) {
    restRemaining = Math.max(0, restRemaining + addSec);
    return restRemaining;
  }

  function skipRest() {
    restRemaining = 0;
    return next();
  }

  function skipExercise() {
    return { skipped: false, reason: "skip_disabled" };
  }

  function togglePause() {
    paused = !paused;
    return paused;
  }

  function progress() {
    const p = phases[currentPhase] || { type: "done" };
    const nextWork = phases.slice(currentPhase + 1).find(x => x.type === "work");
    return {
      phase: p.type,
      index: currentPhase,
      totalSteps: phases.length,
      percent: Math.round((currentPhase / Math.max(1, phases.length - 1)) * 100),
      restRemaining,
      paused,
      nextMoveId: nextWork?.moveId ?? null
    };
  }

  return {
    current,
    next,
    startRest,
    tickRest,
    extendRest,
    skipRest,
    skipExercise,
    togglePause,
    progress
  };
}
