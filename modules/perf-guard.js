export function createFrameBudget({ targetFps = 18 } = {}) {
  const minIntervalMs = 1000 / Math.max(1, targetFps);
  let totalFrames = 0;
  let executedFrames = 0;
  let skippedFrames = 0;
  let lastRunMs = -Infinity;

  function shouldRun(nowMs) {
    totalFrames++;
    if (lastRunMs === -Infinity || (nowMs - lastRunMs) >= minIntervalMs) {
      lastRunMs = nowMs;
      executedFrames++;
      return true;
    }
    skippedFrames++;
    return false;
  }

  function getStats() {
    return {
      totalFrames,
      executedFrames,
      skippedFrames,
      savedPct: totalFrames ? Math.round((skippedFrames / totalFrames) * 100) : 0
    };
  }

  function reset() {
    totalFrames = 0;
    executedFrames = 0;
    skippedFrames = 0;
    lastRunMs = -Infinity;
  }

  return { shouldRun, getStats, reset };
}

export function createResourceGuard() {
  const rafs = new Set();
  const timers = new Set();
  const streams = new Set();
  const wakeLocks = new Set();

  function trackRaf(id, cancelFn = globalThis.cancelAnimationFrame) {
    if (id != null) rafs.add({ id, cancelFn });
    return id;
  }

  function trackTimer(id, clearFn = globalThis.clearTimeout) {
    if (id != null) timers.add({ id, clearFn });
    return id;
  }

  function trackStream(stream) {
    if (stream) streams.add(stream);
    return stream;
  }

  function trackWakeLock(lock) {
    if (lock) wakeLocks.add(lock);
    return lock;
  }

  function activeCount() {
    return rafs.size + timers.size + streams.size + wakeLocks.size;
  }

  function cleanupAll() {
    for (const { id, cancelFn } of rafs) {
      try {
        cancelFn?.(id);
      } catch {}
    }
    rafs.clear();

    for (const { id, clearFn } of timers) {
      try {
        clearFn?.(id);
      } catch {}
    }
    timers.clear();

    for (const stream of streams) {
      try {
        if (typeof stream.getTracks === "function") {
          stream.getTracks().forEach(t => t.stop?.());
        } else if (typeof stream.stop === "function") {
          stream.stop();
        }
      } catch {}
    }
    streams.clear();

    for (const lock of wakeLocks) {
      try {
        lock.release?.();
      } catch {}
    }
    wakeLocks.clear();
  }

  return { trackRaf, trackTimer, trackStream, trackWakeLock, activeCount, cleanupAll };
}
