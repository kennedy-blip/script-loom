// Lexicographic HLCs: physical milliseconds, logical counter, actor UUID.
// Tie-breaking never uses localeCompare (different collations on devices).
export function compare(a = [0,0,''], b = [0,0,'']) {
  return a[0] - b[0] || a[1] - b[1] || (a[2] > b[2] ? 1 : a[2] < b[2] ? -1 : 0);
}
export function clock(actor, now = Date.now) {
  let wall = 0, counter = 0;
  return (remote = [0,0]) => {
    const time = Math.max(now(), wall, remote[0]);
    counter = time === wall && time === remote[0] ? Math.max(counter, remote[1]) + 1
      : time === wall ? counter + 1 : time === remote[0] ? remote[1] + 1 : 0;
    wall = time;
    return [wall, counter, actor];
  };
}
export function mergeRows(a, b) {
  const byId = new Map();
  for (const row of [...a, ...b]) {
    const previous = byId.get(row.id);
    if (!previous || compare(row.clock, previous.clock) > 0) byId.set(row.id, row);
  }
  return [...byId.values()].sort((a,b)=> (a.order-b.order || (a.id < b.id ? -1 : 1)));
}
export function mergeScripts(a, b) {
  if (a.id !== b.id) throw new Error('This code belongs to another project.');
  const latest = compare(a.clock,b.clock) > 0 ? a : b;
  const all = mergeRows([...a.scenes, ...a.deleted], [...b.scenes, ...b.deleted]);
  const scenes = all.filter(row=>!row.deleted);
  const deleted = all.filter(row=>row.deleted);
  const raw = latest.prefix + scenes.map(s=>s.chunk).join('');
  return { ...latest, raw, scenes, deleted, revisions:mergeRows(a.revisions,b.revisions) };
}
