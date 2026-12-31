export const MILESTONE_CUES = {
  warmupStart: { en: "Let's begin with a gentle warm-up", hi: "चलिए हल्के वार्म-अप से शुरू करते हैं" },
  halfway: { en: "You're halfway through", hi: "आप आधे रास्ते पर हैं" },
  lastThree: { en: "Only three more to go", hi: "केवल तीन और बचे हैं" },
  lastOne: { en: "Just one more to go", hi: "केवल एक और बचा है" },
  restStart: { en: "Time to rest and breathe", hi: "आराम करें और गहरी साँस लें" },
  restDone: { en: "Rest is done, get ready", hi: "आराम पूरा, तैयार हो जाएँ" },
  cooldownStart: { en: "Now let's cool down slowly", hi: "अब धीरे-धीरे कूल-डाउन करें" },
  sessionDone: { en: "Session is complete, great job", hi: "आज का व्यायाम पूरा हुआ, शाबाश" },
  goodForm: { en: "Good form!", hi: "बढ़िया तरीका!" },
  slowDown: { en: "Slow down a bit", hi: "थोड़ा धीरे करें" }
};

export function createVoiceCoach({
  speakFn = () => {},
  cancelFn = () => {},
  nowFn = Date.now,
  debounceMs = 1400,
  rate = 0.9,
  lang = "en",
  muted = false
} = {}) {
  let lastSpokenAt = -Infinity;
  const stats = {
    requested: 0,
    spoken: 0,
    suppressed: 0
  };
  let setRepCues = {
    halfway: false,
    lastThree: false,
    lastOne: false
  };

  rate = Math.max(0.75, Math.min(1.1, rate));

  function cue(textOrKey, { priority = 2 } = {}) {
    stats.requested++;
    const text = MILESTONE_CUES[textOrKey]?.[lang] ?? String(textOrKey);

    if (muted) {
      stats.suppressed++;
      return { spoken: false, reason: "muted", text };
    }

    const now = nowFn();
    if (priority < 3 && (now - lastSpokenAt) < debounceMs) {
      stats.suppressed++;
      return { spoken: false, reason: "debounced", text };
    }

    if (priority >= 3) {
      cancelFn();
    }

    speakFn(text, { lang, rate });
    lastSpokenAt = now;
    stats.spoken++;
    return { spoken: true, reason: "ok", text };
  }

  function onRep(reps, target) {
    if (target >= 3 && target - reps === 1 && !setRepCues.lastOne) {
      setRepCues.lastOne = true;
      return cue("lastOne", { priority: 2 });
    }
    if (target >= 5 && target - reps === 3 && !setRepCues.lastThree) {
      setRepCues.lastThree = true;
      return cue("lastThree", { priority: 2 });
    }
    if (target >= 6 && reps === Math.floor(target / 2) && !setRepCues.halfway) {
      setRepCues.halfway = true;
      return cue("halfway", { priority: 2 });
    }
    return { spoken: false, reason: "none", text: "" };
  }

  function resetSet() {
    setRepCues = {
      halfway: false,
      lastThree: false,
      lastOne: false
    };
  }

  function setRate(newRate) {
    rate = Math.max(0.75, Math.min(1.1, Number(newRate) || 0.9));
    return rate;
  }

  function setLang(newLang) {
    lang = newLang === "hi" ? "hi" : "en";
    return lang;
  }

  function setMuted(newMuted) {
    muted = Boolean(newMuted);
    return muted;
  }

  function getStats() {
    return { ...stats };
  }

  return {
    cue,
    onRep,
    resetSet,
    setRate,
    setLang,
    setMuted,
    getStats
  };
}

export function playChime(actx, type = "rep") {
  if (!actx || typeof actx.createOscillator !== "function" || typeof actx.createGain !== "function") {
    return false;
  }

  const patterns = {
    rep: [[523.25, 0, 0.12, 0.11]],
    milestone: [[523.25, 0, 0.1, 0.12], [659.25, 0.08, 0.14, 0.12]],
    restTick: [[440, 0, 0.05, 0.06]],
    rest: [[330, 0, 0.18, 0.08]],
    cooldown: [[587.33, 0, 0.16, 0.08]],
    complete: [[523.25, 0, 0.1, 0.12], [659.25, 0.08, 0.1, 0.12], [783.99, 0.16, 0.18, 0.13]]
  };

  const notes = patterns[type] || patterns.rep;
  const base = actx.currentTime || 0;

  for (const [freq, dt, dur, gainVal] of notes) {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, base + dt);
    gain.gain.setValueAtTime(gainVal, base + dt);
    if (typeof gain.gain.exponentialRampToValueAtTime === "function") {
      gain.gain.exponentialRampToValueAtTime(0.0001, base + dt + dur);
    }
    osc.connect(gain);
    gain.connect(actx.destination);
    osc.start(base + dt);
    osc.stop(base + dt + dur);
  }

  return true;
}
