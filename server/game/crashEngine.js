// Crash point distribution (party-game friendly):
// 33% → 1.0–1.5x  |  33% → 1.5–3x  |  20% → 3–10x  |  10% → 10–50x  |  4% → 50–100x
function generateCrashPoint() {
  const r = Math.random();
  let raw;
  if      (r < 0.33) raw = 1.0  + Math.random() * 0.5;
  else if (r < 0.66) raw = 1.5  + Math.random() * 1.5;
  else if (r < 0.86) raw = 3.0  + Math.random() * 7;
  else if (r < 0.96) raw = 10.0 + Math.random() * 40;
  else               raw = 50.0 + Math.random() * 50;
  return Math.round(raw * 100) / 100;
}

// Multiplier grows ~6% per second per 100ms tick: doubles every ~11.6s
function getMultiplier(ticks) {
  return Math.round(Math.pow(1.006, ticks) * 100) / 100;
}

module.exports = { generateCrashPoint, getMultiplier };
