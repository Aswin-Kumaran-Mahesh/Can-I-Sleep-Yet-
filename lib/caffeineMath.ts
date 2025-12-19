export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function remainingCaffeineMg(initialMg: number, hoursPassed: number, halfLifeHours = 5.5) {
  const mg = initialMg * Math.pow(0.5, hoursPassed / halfLifeHours);
  return Math.max(0, mg);
}

export function riskLabel(remainingMg: number) {
  if (remainingMg < 30) return { label: "Safe 😴", tone: "good" as const };
  if (remainingMg < 80) return { label: "Risky 😐", tone: "meh" as const };
  return { label: "Don’t do it 😵‍💫", tone: "bad" as const };
}

export function hoursUntilBelow(initialMg: number, targetMg: number, halfLifeHours = 5.5) {
  if (initialMg <= targetMg) return 0;
  const t = halfLifeHours * (Math.log(targetMg / initialMg) / Math.log(0.5));
  return Math.max(0, t);
}
