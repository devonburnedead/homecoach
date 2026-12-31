export const DEFAULT_STATE = {
  v: 8,
  lang: "en",
  sound: "all",
  rounds: 1,
  on: [],
  data: {},
  sessions: [],
  prefs: {}
};

export function sanitizeState(raw) {
  const state = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const clean = {
    v: typeof state.v === "number" && Number.isFinite(state.v) ? state.v : DEFAULT_STATE.v,
    lang: typeof state.lang === "string" && state.lang ? state.lang : DEFAULT_STATE.lang,
    sound: typeof state.sound === "string" && state.sound ? state.sound : DEFAULT_STATE.sound,
    rounds: typeof state.rounds === "number" && state.rounds >= 1 ? state.rounds : DEFAULT_STATE.rounds,
    on: Array.isArray(state.on) ? [...state.on] : [],
    data: state.data && typeof state.data === "object" && !Array.isArray(state.data) ? { ...state.data } : {},
    sessions: Array.isArray(state.sessions) ? [...state.sessions] : [],
    prefs: state.prefs && typeof state.prefs === "object" && !Array.isArray(state.prefs) ? { ...state.prefs } : {}
  };

  if (state.remind !== undefined) clean.remind = state.remind ? 1 : 0;
  if (typeof state.rem === "number" || (state.rem && typeof state.rem === "object")) clean.rem = state.rem;
  if (typeof state.lastCheckin === "number" || (state.lastCheckin && typeof state.lastCheckin === "object")) {
    clean.lastCheckin = state.lastCheckin;
  }

  return clean;
}

function tryParse(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function loadStateSafe(storage, key = "homecoach2") {
  let primaryRaw = null;
  let primaryThrew = false;
  try {
    primaryRaw = storage?.getItem?.(key) ?? null;
  } catch {
    primaryThrew = true;
  }

  const primaryParsed = tryParse(primaryRaw);
  if (primaryParsed) {
    return { state: sanitizeState(primaryParsed), recovered: false, source: "primary" };
  }

  const hadCorruptPrimary = primaryThrew || (typeof primaryRaw === "string" && primaryRaw.length > 0);
  try {
    const lkgRaw = storage?.getItem?.(key + ":lkg") ?? null;
    const lkgParsed = tryParse(lkgRaw);
    if (lkgParsed) {
      return { state: sanitizeState(lkgParsed), recovered: true, source: "lkg" };
    }
  } catch {
    // fall through to default
  }

  return { state: sanitizeState(null), recovered: hadCorruptPrimary ? false : false, source: "default" };
}

export function saveStateSafe(storage, state, key = "homecoach2") {
  const clean = sanitizeState(state);
  const json = JSON.stringify(clean);
  try {
    storage.setItem(key, json);
    storage.setItem(key + ":lkg", json);
    return { ok: true, bytes: json.length };
  } catch (error) {
    return { ok: false, bytes: 0, error };
  }
}

export function fnv1aHex(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function exportBackupJSON(state) {
  const clean = sanitizeState(state);
  const exportedAt = new Date().toISOString();
  const checksum = fnv1aHex(JSON.stringify(clean));
  return JSON.stringify({
    app: "homecoach",
    schema: 1,
    exportedAt,
    checksum,
    state: clean
  }, null, 2);
}

export function importBackupJSON(jsonStr, currentState = null) {
  const parsed = JSON.parse(jsonStr);
  if (!parsed || parsed.app !== "homecoach" || !parsed.state) {
    throw new Error("Invalid app identifier");
  }

  const checksum = fnv1aHex(JSON.stringify(parsed.state));
  if (checksum !== parsed.checksum) {
    throw new Error("Checksum mismatch: data may be tampered");
  }

  const clean = sanitizeState(parsed.state);
  const merged = { ...clean, data: { ...clean.data }, sessions: [...clean.sessions] };

  if (currentState) {
    const currentClean = sanitizeState(currentState);
    const sessionMap = new Map();
    const sessionKey = s => `${s.t || s.ts || s.d || s.date || ""}:${(s.ex || []).reduce((a, e) => a + (e.reps || 0), 0)}`;

    for (const s of currentClean.sessions) sessionMap.set(sessionKey(s), s);
    for (const s of merged.sessions) {
      const k = sessionKey(s);
      if (!sessionMap.has(k)) sessionMap.set(k, s);
    }
    merged.sessions = Array.from(sessionMap.values());

    for (const [id, curData] of Object.entries(currentClean.data)) {
      const inc = merged.data[id];
      if (!inc) {
        merged.data[id] = curData;
      } else {
        const bestLevel = Math.max(curData.level || 0, inc.level || 0);
        const curBest = curData.best || 0;
        const incBest = inc.best || 0;
        const logs = Array.isArray(curData.log) || Array.isArray(inc.log)
          ? [...(curData.log || []), ...(inc.log || [])]
              .filter((row, idx, arr) => arr.findIndex(r => r.t === row.t && r.reps === row.reps) === idx)
          : undefined;
        merged.data[id] = {
          ...curData,
          ...inc,
          level: bestLevel,
          ...(curBest || incBest ? { best: Math.max(curBest, incBest) } : {}),
          ...(logs ? { log: logs } : {})
        };
      }
    }
  }

  return { state: merged, mergedSessions: merged.sessions.length };
}
