export function createLandmarkSmoother(opts = {}) {
  const {
    minCutoff = 1.0,
    beta = 0.02,
    dCutoff = 1.0,
    minVisibility = 0.45
  } = opts;

  const prevX = new Array(33).fill(null);
  const prevY = new Array(33).fill(null);
  const prevZ = new Array(33).fill(null);
  const prevDx = new Array(33).fill(0);
  const prevDy = new Array(33).fill(0);
  const prevDz = new Array(33).fill(0);
  let prevTime = null;
  let framesIn = 0;
  let framesAccepted = 0;
  let framesRejected = 0;

  function alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  function filter(lm, nowMs) {
    framesIn++;

    if (!Array.isArray(lm) || lm.length < 33) {
      framesRejected++;
      prevTime = null;
      return null;
    }

    const coreJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    let avgVisibility = 0;
    let count = 0;

    for (const idx of coreJoints) {
      const joint = lm[idx];
      if (joint && typeof joint.visibility === "number") {
        avgVisibility += joint.visibility;
        count++;
      }
    }

    if (count > 0 && avgVisibility / count < minVisibility) {
      framesRejected++;
      prevTime = null;
      return null;
    }

    const dt = prevTime !== null ? Math.max(0.001, (nowMs - prevTime) / 1000) : 1 / 30;
    prevTime = nowMs;
    const ad = alpha(dCutoff, dt);
    const smoothed = new Array(33);

    for (let i = 0; i < 33; i++) {
      const joint = lm[i];
      if (!joint) {
        smoothed[i] = null;
        continue;
      }

      const x = joint.x;
      const y = joint.y;
      const z = joint.z ?? 0;
      const visibility = joint.visibility;

      if (prevX[i] === null) {
        prevX[i] = x;
        prevY[i] = y;
        prevZ[i] = z;
        prevDx[i] = 0;
        prevDy[i] = 0;
        prevDz[i] = 0;
        smoothed[i] = { ...joint, x, y, z, visibility };
        continue;
      }

      const edx = ad * ((x - prevX[i]) / dt) + (1 - ad) * prevDx[i];
      const edy = ad * ((y - prevY[i]) / dt) + (1 - ad) * prevDy[i];
      const edz = ad * ((z - prevZ[i]) / dt) + (1 - ad) * prevDz[i];

      const ax = alpha(minCutoff + beta * Math.abs(edx), dt);
      const ay = alpha(minCutoff + beta * Math.abs(edy), dt);
      const az = alpha(minCutoff + beta * Math.abs(edz), dt);

      const xHat = ax * x + (1 - ax) * prevX[i];
      const yHat = ay * y + (1 - ay) * prevY[i];
      const zHat = az * z + (1 - az) * prevZ[i];

      prevX[i] = xHat;
      prevY[i] = yHat;
      prevZ[i] = zHat;
      prevDx[i] = edx;
      prevDy[i] = edy;
      prevDz[i] = edz;

      smoothed[i] = { ...joint, x: xHat, y: yHat, z: zHat, visibility };
    }

    framesAccepted++;
    return smoothed;
  }

  function reset() {
    prevX.fill(null);
    prevY.fill(null);
    prevZ.fill(null);
    prevDx.fill(0);
    prevDy.fill(0);
    prevDz.fill(0);
    prevTime = null;
    framesIn = 0;
    framesAccepted = 0;
    framesRejected = 0;
  }

  function getStats() {
    return { framesIn, framesAccepted, framesRejected };
  }

  return { filter, reset, getStats };
}

export function createHysteresisGuard({ minDwellMs = 180 } = {}) {
  let committed = null;
  let candidate = null;
  let candidateSince = 0;

  function update(phase, nowMs) {
    if (committed === null) {
      committed = phase;
      return committed;
    }

    if (phase === committed) {
      candidate = null;
      return committed;
    }

    if (phase !== candidate) {
      candidate = phase;
      candidateSince = nowMs;
    }

    if (nowMs - candidateSince >= minDwellMs) {
      committed = phase;
      candidate = null;
    }

    return committed;
  }

  function reset() {
    committed = null;
    candidate = null;
    candidateSince = 0;
  }

  return { update, reset };
}

export function measureJitterVariance(series) {
  if (!Array.isArray(series) || series.length < 2) return 0;

  let sum = 0;
  for (let i = 1; i < series.length; i++) {
    const diff = series[i] - series[i - 1];
    sum += diff * diff;
  }

  return sum / (series.length - 1);
}
