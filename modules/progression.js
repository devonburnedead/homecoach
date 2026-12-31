export const PAIN_AREAS = ["knees", "shoulders", "back", "ankles"];

export const GENTLE_SUBSTITUTES = {
  squat: "step",
  lunge: "step",
  sumo: "step",
  jacks: "march",
  press: "open",
  lateral: "open",
  thold: "open",
  hinge: "bend",
  balance: "step",
  calf: "chairmarch",
  kickback: "hamcurl",
  wallangel: "open",
  tandem: "balance",
  widesqueeze: "open",
  highreach: "raise"
};

export function daysSinceLastSession(sessions = [], now = Date.now()) {
  if (!Array.isArray(sessions) || sessions.length === 0) return 0;
  let latest = 0;
  for (const s of sessions) {
    const t = typeof s?.t === "number" ? s.t : typeof s?.ts === "number" ? s.ts : s?.d ? Date.parse(s.d + "T12:00:00Z") : 0;
    if (Number.isFinite(t) && t > latest) latest = t;
  }
  if (!latest) return 0;
  return Math.max(0, Math.floor((now - latest) / 86400000));
}

export function computeAdaptiveTarget({
  baseTarget = 10,
  level = 0,
  maxLevel = 5,
  daysSinceLast = 0,
  checkin = null,
  moveId = ""
} = {}) {
  let deloadFactor = 1;
  let deloadReason = null;
  let holdLevel = false;
  let substitute = null;

  if (daysSinceLast >= 14) {
    deloadFactor = 0.65;
    deloadReason = "inactivity";
    holdLevel = true;
  } else if (daysSinceLast >= 7) {
    deloadFactor = 0.75;
    deloadReason = "inactivity";
    holdLevel = true;
  }

  if (checkin?.pain?.length > 0) {
    deloadFactor = Math.min(deloadFactor, 0.75);
    deloadReason = "pain";
    holdLevel = true;
    substitute = GENTLE_SUBSTITUTES[moveId] || null;
  } else if (checkin?.effort === "hard") {
    deloadFactor = Math.min(deloadFactor, 0.85);
    deloadReason = deloadReason || "fatigue";
    holdLevel = true;
  }

  let nextLevel = level;
  let target = Math.max(4, Math.round(baseTarget * deloadFactor));

  if (!holdLevel && checkin?.effort === "easy") {
    nextLevel = Math.min(maxLevel, level + 1);
    target = Math.max(4, Math.round(baseTarget * 1.1));
  }

  const enAdvice = {
    inactivity: "Welcome back! Today's targets are eased so your joints warm up safely.",
    pain: "Protect sore joints—targets are eased. Swap in the gentler move if needed.",
    fatigue: "You worked hard last time—keep today steady to recover well."
  };

  const hiAdvice = {
    inactivity: "वापसी पर स्वागत है! जोड़ों की सुरक्षा के लिए आज लक्ष्य हल्का रखा गया है।",
    pain: "दर्द वाले जोड़ का ध्यान रखें—लक्ष्य कम किया गया है, चाहें तो हल्का विकल्प चुनें।",
    fatigue: "पिछली बार अच्छा श्रम किया—आज आराम से और संतुलित गति से करें।"
  };

  return {
    target,
    nextLevel,
    deloadFactor,
    deloadReason,
    holdLevel,
    substitute,
    advice: {
      en: enAdvice[deloadReason] || "Steady pace—keep up the great work!",
      hi: hiAdvice[deloadReason] || "बढ़िया लय—इसी तरह जारी रखें!"
    }
  };
}

export function summarizeCheckin(checkin, lang = "en") {
  if (!checkin) return lang === "hi" ? "कोई चेक-इन नहीं।" : "No check-in yet.";

  const effortMap = {
    easy: { en: "Easy", hi: "आसान" },
    good: { en: "Just right", hi: "बिल्कुल ठीक" },
    hard: { en: "Hard", hi: "कठिन" }
  };
  const painMap = {
    knees: { en: "knees", hi: "घुटने" },
    shoulders: { en: "shoulders", hi: "कंधे" },
    back: { en: "back", hi: "कमर" },
    ankles: { en: "ankles", hi: "टखने" }
  };

  const eff = effortMap[checkin.effort]?.[lang] || (lang === "hi" ? "सामान्य" : "Normal");
  const pains = (checkin.pain || []).map(p => painMap[p]?.[lang] || p);

  if (lang === "hi") {
    return pains.length ? `अनुभव: ${eff} · दर्द: ${pains.join(", ")}` : `अनुभव: ${eff} · कोई दर्द नहीं`;
  }
  return pains.length ? `Effort: ${eff} · Sore: ${pains.join(", ")}` : `Effort: ${eff} · No soreness`;
}
