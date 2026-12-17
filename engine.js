(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  root.MoonshotEngine = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (start, end, amount) => start + (end - start) * amount;

  function getPitchPosition(pitch, progress) {
    const t = clamp(progress, 0, 1);
    const bend = Math.sin(t * Math.PI) * (pitch.breakX || 0);
    const sink = Math.sin(t * Math.PI * 0.5) * (pitch.drop || 0);
    return {
      x: lerp(pitch.startX, pitch.targetX, t) + bend,
      y: lerp(pitch.startY || 170, pitch.targetY, t) + sink,
      radius: lerp(6, 15, t)
    };
  }

  function evaluateSwing(options) {
    const duration = Math.max(0.1, Number(options.duration) || 1);
    const elapsed = Math.max(0, Number(options.elapsed) || 0);
    const x = Number(options.x) || 0;
    const sweetSpotX = Number(options.sweetSpotX) || 500;
    const tolerance = clamp(Number(options.tolerance) || 1, 0.6, 1.5);
    const timingError = Math.abs(elapsed - duration * 0.985);
    const horizontalError = Math.abs(x - sweetSpotX);
    const timingWindow = duration * tolerance;

    let quality = "miss";
    if (timingError <= timingWindow * 0.035 && horizontalError <= 28) quality = "perfect";
    else if (timingError <= timingWindow * 0.075 && horizontalError <= 52) quality = "great";
    else if (timingError <= timingWindow * 0.14 && horizontalError <= 78) quality = "good";
    else if (timingError <= timingWindow * 0.22 && horizontalError <= 105) quality = "weak";

    const timingAccuracy = clamp(1 - timingError / (timingWindow * 0.28), 0, 1);
    const centerAccuracy = clamp(1 - horizontalError / 125, 0, 1);
    const qualityBonus = { perfect: 1, great: 0.91, good: 0.77, weak: 0.56, miss: 0 }[quality];

    return {
      quality, timingError, horizontalError, timingAccuracy, centerAccuracy,
      power: clamp((timingAccuracy * 0.68 + centerAccuracy * 0.32) * qualityBonus, 0, 1)
    };
  }

  function calculateDistance(power, wind, variation) {
    const normalizedPower = clamp(Number(power) || 0, 0, 1);
    const windBonus = clamp(Number(wind) || 0, -18, 18);
    const randomVariation = clamp(Number(variation) || 0, -12, 12);
    return Math.round(clamp(88 + normalizedPower * 405 + windBonus + randomVariation, 65, 510));
  }

  function calculatePoints(distance, quality, combo) {
    const multipliers = { perfect: 18, great: 14, good: 10, weak: 6 };
    const multiplier = multipliers[quality] || 0;
    const comboMultiplier = clamp(Number(combo) || 1, 1, 3);
    return Math.round(Math.max(0, Number(distance) || 0) * multiplier * comboMultiplier);
  }

  return Object.freeze({ clamp, getPitchPosition, evaluateSwing, calculateDistance, calculatePoints });
});
