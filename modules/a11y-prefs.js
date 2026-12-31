export const TEXT_SCALES = {
  normal: 1.0,
  large: 1.18,
  xl: 1.35
};

export const HIGH_CONTRAST_VARS = {
  "--bg": "#ffffff",
  "--ink": "#000000",
  "--soft": "#1f2937",
  "--line": "#000000",
  "--card": "#ffffff",
  "--go": "#005a32",
  "--sun": "#7a4f00",
  "--bad": "#a61e00"
};

function sRGBToLinear(c) {
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const clean = String(hex).replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * sRGBToLinear(r) + 0.7152 * sRGBToLinear(g) + 0.0722 * sRGBToLinear(b);
}

export function contrastRatio(hex1, hex2) {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function normalizeA11yPrefs(raw = {}) {
  const key = Object.hasOwn(TEXT_SCALES, raw?.textScale) ? raw.textScale : "normal";
  const scaleFactor = TEXT_SCALES[key];
  const highContrast = raw?.highContrast === true || raw?.highContrast === "true";
  const reducedMotion = raw?.reducedMotion === true || raw?.reducedMotion === "true";
  const wakeLock = raw?.wakeLock === undefined ? true : (raw.wakeLock === true || raw.wakeLock === "true");
  const speechRate = Math.max(0.75, Math.min(1.1, parseFloat(raw?.speechRate) || 0.9));
  return { textScale: key, scaleFactor, highContrast, reducedMotion, wakeLock, speechRate };
}

export function applyA11yPrefs(doc, rawPrefs) {
  if (!doc || !doc.documentElement) return;
  const prefs = normalizeA11yPrefs(rawPrefs);
  const el = doc.documentElement;
  el.setAttribute("data-text-scale", prefs.textScale);
  el.setAttribute("data-contrast", prefs.highContrast ? "high" : "normal");
  el.setAttribute("data-reduced-motion", prefs.reducedMotion ? "true" : "false");
  el.style?.setProperty?.("--text-scale", String(prefs.scaleFactor));
}

export function announcePolite(liveEl, message) {
  if (!liveEl || !message) return;
  liveEl.textContent = String(message);
}
