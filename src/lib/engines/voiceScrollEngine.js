export const clean = word => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const words = text => text.trim().split(/\s+/).map(clean).filter(Boolean);

export function distance(a, b) {
  const x = Array.from(clean(a)), y = Array.from(clean(b));
  if (!x.length && !y.length) return 0;
  let previous = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (const [i, ch] of x.entries()) {
    const row = [i + 1];
    for (let j = 0; j < y.length; j++) {
      row.push(Math.min(row[j] + 1, previous[j + 1] + 1, previous[j] + (ch !== y[j])));
    }
    previous = row;
  }
  return previous[y.length] / Math.max(x.length, y.length);
}

export function alignSpeech(script, positions, recognized, last = 0, eyeline = 0) {
  const buffer = recognized.slice(-8);
  let k = Math.max(0, Math.min(last, script.length - 1));
  let cost = buffer.length;
  for (let i = Math.max(buffer.length - 1, last - 2, 0); i <= Math.min(last + 12, script.length - 1); i++) {
    let score = 0;
    for (let j = 0; j < buffer.length && score <= cost; j++) {
      score += distance(script[i - buffer.length + 1 + j], buffer[j]);
    }
    if (score < cost || (score === cost && Math.abs(last - i) < Math.abs(last - k))) {
      k = i;
      cost = score;
    }
  }
  return { k, cost, target: (positions[k] ?? 0) - eyeline };
}

export function springStep(position, velocity, target, dt) {
  velocity += (-4.5 * (position - target) - 3.8 * velocity) * dt;
  return { position: position + velocity * dt, velocity };
}
