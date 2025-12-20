export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function remainingCaffeineMg(initialMg: number, hoursPassed: number, halfLifeHours = 5.5) {
  const mg = initialMg * Math.pow(0.5, hoursPassed / halfLifeHours);
  return Math.max(0, mg);
}

export function riskLabel(
  remainingMg: number,
  safeThresholdMg: number = 30
): { tone: "good" | "meh" | "bad"; label: string } {
  if (remainingMg <= safeThresholdMg) {
    return { tone: "good", label: "Safe. Go sleep." };
  }
  if (remainingMg <= safeThresholdMg * 2) {
    return { tone: "meh", label: "Kinda safe-ish." };
  }
  return { tone: "bad", label: "Not safe. You’re cooked." };
}


export function hoursUntilBelow(initialMg: number, targetMg: number, halfLifeHours = 5.5) {
  if (initialMg <= targetMg) return 0;
  const t = halfLifeHours * (Math.log(targetMg / initialMg) / Math.log(0.5));
  return Math.max(0, t);
}
