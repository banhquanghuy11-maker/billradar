export function getChibiCatchGameReward(score: number): number {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  if (safeScore >= 120) return 15;
  if (safeScore >= 60) return 10;
  return 5;
}
