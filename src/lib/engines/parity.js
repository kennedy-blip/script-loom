import vectors from '../../../python_script/tests/golden_vectors.json' with { type: 'json' };
import { parseFountain } from './fountainParser.js';
import { paginate } from './pageLayout.js';
import { alignSpeech, springStep } from './voiceScrollEngine.js';
import { analyzeBeats } from './beatStructure.js';

const cases = {
  fountain: v => parseFountain(v.input),
  pagination: v => paginate(v.tokens.concat(Array.from({ length: v.monologue }, (_, i) => ({ type: 'dialogue', text: `Line ${i + 1}.` })))),
  prompter: v => {
    const lock = alignSpeech(v.script.split(' '), v.positions, v.recognized);
    let step = { position: 0, velocity: 0 };
    for (let n = 0; n < 600; ++n) step = springStep(step.position, step.velocity, lock.target, 1 / 60);
    return { ...lock, ...step };
  },
  beats: v => analyzeBeats(v.tags, v.pages)
};
export const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const verify = {
  fountain: same,
  pagination: (pages, v) => pages.length === 2 && same(pages.map(p => p.used), v.used) &&
    same(pages.map(p => p.lines.filter(line => line.type === 'dialogue').length), v.counts) &&
    same(pages[0].lines.slice(0, 5).map(l => l.row), [1, 3, 4, 6, 7]) &&
    pages[0].lines.at(-2).row === 52 && pages[0].lines.at(-1).text === '(MORE)' &&
    pages[0].lines.at(-1).row === v.more && pages[1].lines[0].row === 1 && pages[1].lines[0].text === v.continued,
  prompter: (result, v) => result.k === v.k && result.target === v.target &&
    Math.abs(result.position - v.target) < .001 && Math.abs(result.velocity) < .001,
  beats: (r, v) => r.sum === v.sum && r.sigma === v.sigma && r.rating === v.rating && same(r.points.map(p => p.delta), v.deltas)
};
export function runVectors() {
  return Object.entries(cases).map(([key, execute]) => {
    const start = performance.now();
    const value = execute(vectors[key]);
    const micros = (performance.now() - start) * 1000;
    return { key, value, micros, pass: verify[key](value, vectors[key].expected) };
  });
}
