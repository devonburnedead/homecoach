const DAY_MS = 86400000;

function toUtcMs(input) {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return Date.parse(input + "T00:00:00Z");
  }
  const d = input instanceof Date ? input : new Date(input);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function dayKey(ts) {
  if (typeof ts === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ts)) {
    return ts;
  }
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function sessionDay(s) {
  if (!s) return "";
  if (typeof s.d === "string" && s.d) return s.d;
  if (typeof s.date === "string" && s.date) return dayKey(s.date);
  if (s.ts != null) return dayKey(s.ts);
  if (s.t != null) return dayKey(s.t);
  return "";
}

function sessionReps(s) {
  if (!s) return 0;
  let total = typeof s.reps === "number" && s.reps > 0 ? s.reps : 0;
  if (Array.isArray(s.ex)) {
    for (const e of s.ex) {
      if (e && typeof e.reps === "number" && e.reps > 0) total += e.reps;
    }
  }
  return total;
}

export function computeStreakWithGrace(sessions = [], { today = Date.now(), graceDaysPerWeek = 1 } = {}) {
  const activeDays = new Set();
  for (const s of sessions) {
    if (s?.w === false) continue;
    const dk = sessionDay(s);
    if (dk && sessionReps(s) > 0) activeDays.add(dk);
  }

  if (activeDays.size === 0) {
    return { currentStreak: 0, bestStreak: 0, graceUsed: 0, strictStreak: 0 };
  }

  const todayMs = toUtcMs(today);
  const startMs = activeDays.has(dayKey(todayMs)) ? todayMs : todayMs - DAY_MS;

  // Strict consecutive streak
  let strictStreak = 0;
  for (let ms = startMs; activeDays.has(dayKey(ms)); ms -= DAY_MS) {
    strictStreak++;
  }

  // Current streak with rolling 7-day grace window
  let currentStreak = 0;
  let graceUsed = 0;
  const windowMisses = [];
  let offset = 0;
  let missedInRow = 0;

  // Walk backward from today (or yesterday if today isn't completed yet)
  const walkStartMs = activeDays.has(dayKey(todayMs)) ? todayMs : todayMs - DAY_MS;
  while (offset < 3650) {
    const ms = walkStartMs - offset * DAY_MS;
    const dk = dayKey(ms);
    if (activeDays.has(dk)) {
      currentStreak++;
      missedInRow = 0;
    } else {
      // Remove misses outside the rolling 7-day window from current offset
      while (windowMisses.length && offset - windowMisses[0] >= 7) {
        windowMisses.shift();
      }
      if (windowMisses.length < graceDaysPerWeek && missedInRow < graceDaysPerWeek) {
        windowMisses.push(offset);
        graceUsed++;
        missedInRow++;
      } else {
        break;
      }
    }
    offset++;
  }

  // If trail ended on a trailing grace day without an earlier active day behind it, do not inflate graceUsed
  if (currentStreak === 0) graceUsed = 0;

  // Best strict consecutive streak across history
  const sortedMs = Array.from(activeDays).map(toUtcMs).sort((a, b) => a - b);
  let bestStreak = 0;
  let cur = 0;
  for (let i = 0; i < sortedMs.length; i++) {
    if (i === 0 || Math.round((sortedMs[i] - sortedMs[i - 1]) / DAY_MS) === 1) {
      cur++;
    } else {
      cur = 1;
    }
    if (cur > bestStreak) bestStreak = cur;
  }
  bestStreak = Math.max(bestStreak, currentStreak);

  return { currentStreak, bestStreak, graceUsed, strictStreak };
}

export function buildHeatmap28(sessions = [], today = Date.now()) {
  const byDay = new Map();
  for (const s of sessions) {
    const dk = sessionDay(s);
    if (!dk) continue;
    const reps = sessionReps(s);
    if (reps <= 0) continue;
    const entry = byDay.get(dk) || { count: 0, totalReps: 0 };
    entry.count++;
    entry.totalReps += reps;
    byDay.set(dk, entry);
  }

  const todayMs = toUtcMs(today);
  const startMs = todayMs - 27 * DAY_MS;
  const heatmap = [];

  for (let i = 0; i < 28; i++) {
    const dk = dayKey(startMs + i * DAY_MS);
    const info = byDay.get(dk) || { count: 0, totalReps: 0 };
    let level = 0;
    if (info.count > 0) {
      level = info.totalReps < 30 ? 1 : info.totalReps < 80 ? 2 : 3;
    }
    heatmap.push({ date: dk, count: info.count, totalReps: info.totalReps, level });
  }

  return heatmap;
}

export function computePersonalBests(sessions = []) {
  const personalBests = {};

  for (const s of sessions) {
    if (!Array.isArray(s?.ex)) continue;
    for (const e of s.ex) {
      if (!e?.id || !(e.reps > 0)) continue;
      if (!personalBests[e.id]) {
        personalBests[e.id] = { bestReps: 0, bestFormPct: 0, totalSets: 0 };
      }
      if (e.reps > personalBests[e.id].bestReps) {
        personalBests[e.id].bestReps = e.reps;
      }
      if (typeof e.good === "number") {
        const formPct = Math.round((e.good / e.reps) * 100);
        if (formPct > personalBests[e.id].bestFormPct) {
          personalBests[e.id].bestFormPct = formPct;
        }
      }
      personalBests[e.id].totalSets++;
    }
  }

  return personalBests;
}

export function computeFormTrend(sessions = []) {
  const formData = [];

  for (const s of sessions) {
    let totalReps = 0;
    let totalGood = 0;

    if (typeof s?.reps === "number" && s.reps > 0) {
      totalReps += s.reps;
      if (typeof s.good === "number") totalGood += s.good;
    }
    if (Array.isArray(s?.ex)) {
      for (const e of s.ex) {
        if (e && typeof e.reps === "number" && e.reps > 0) {
          totalReps += e.reps;
          if (typeof e.good === "number") totalGood += e.good;
        }
      }
    }

    if (totalReps > 0) {
      formData.push(Math.round((totalGood / totalReps) * 100));
    }
  }

  if (formData.length === 0) {
    return { recentPct: 0, priorPct: 0, deltaPct: 0 };
  }
  if (formData.length === 1) {
    return { recentPct: formData[0], priorPct: formData[0], deltaPct: 0 };
  }

  const recentSlice = formData.length > 7 ? formData.slice(-7) : formData.slice(Math.floor(formData.length / 2));
  const priorSlice = formData.length > 7 ? formData.slice(0, -7) : formData.slice(0, Math.floor(formData.length / 2));

  const recentPct = Math.round(recentSlice.reduce((a, b) => a + b, 0) / recentSlice.length);
  const priorPct = Math.round(priorSlice.reduce((a, b) => a + b, 0) / priorSlice.length);
  const deltaPct = recentPct - priorPct;

  return { recentPct, priorPct, deltaPct };
}

export function computeCategoryBalance(sessions = [], exMap = {}) {
  const counts = { cardio: 0, strength: 0, mobility: 0, balance: 0 };
  for (const s of sessions) {
    if (!Array.isArray(s?.ex)) continue;
    for (const e of s.ex) {
      if (!e?.id || !(e.reps > 0)) continue;
      const cat = exMap[e.id]?.cat;
      if (cat && cat in counts) counts[cat]++;
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const weakest = Object.entries(counts).sort((a, b) => a[1] - b[1])[0]?.[0] || "balance";
  return { counts, total, weakest };
}

export function buildFamilySummary(state = {}, lang = "en") {
  const sessions = Array.isArray(state?.sessions) ? state.sessions : [];
  const streak = computeStreakWithGrace(sessions);
  const trend = computeFormTrend(sessions);
  const totalWorkouts = sessions.filter(s => s?.w !== false).length;
  if (lang === "hi") {
    return `होम कोच प्रगति: ${totalWorkouts} पूरे व्यायाम, ${streak.currentStreak} दिन की लड़ी, सही मुद्रा ${trend.recentPct}%।`;
  }
  return `HomeCoach update: ${totalWorkouts} completed workouts, ${streak.currentStreak}-day streak, ${trend.recentPct}% good form.`;
}
