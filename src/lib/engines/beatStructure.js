export const beats = [
  ['Opening Image', 1], ['Theme Stated', 5], ['Set-Up', 1, 10], ['Catalyst', 10],
  ['Debate', 10, 20], ['Break into Two', 20], ['B Story', 22], ['Fun and Games', 20, 50],
  ['Midpoint', 50], ['Bad Guys Close In', 50, 75], ['All Is Lost', 75],
  ['Dark Night of the Soul', 75, 80], ['Break into Three', 80], ['Finale', 80, 99], ['Final Image', 100]
].map(([name, min, max = min]) => ({ name, min, max }));

// Ranges are windows of acceptable pacing. Score distance to the nearest
// edge only when the placement falls outside the window.
export function analyzeBeats(tags, totalPages) {
  let sum = 0;
  const points = [];
  for (const { beat, page } of tags) {
    const spec = beats.find(b => b.name === beat);
    if (!spec || !page) continue;
    const actual = page * 100 / Math.max(1, totalPages);
    const target = Math.min(spec.max, Math.max(spec.min, actual));
    const delta = actual - target;
    sum += delta * delta;
    points.push({ beat, page, actual, target, delta });
  }
  const sigma = Math.sqrt(sum / Math.max(1, points.length));
  const rating = !points.length ? 'No beats tagged' : sigma <= 3 ? 'EXCELLENT (Tight Structure)'
    : sigma <= 7 ? 'GOOD (On Track)' : 'REVIEW (Check Placement)';
  return { points, sum, sigma, rating };
}
