import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runVectors } from '../src/lib/engines/parity.js';
import { parseFountain } from '../src/lib/engines/fountainParser.js';
import { paginate } from '../src/lib/engines/pageLayout.js';
import { alignSpeech } from '../src/lib/engines/voiceScrollEngine.js';
import { analyzeBeats } from '../src/lib/engines/beatStructure.js';

const python = process.env.PYTHON || 'python3';
const reference = JSON.parse(execFileSync(python, ['-m', 'python_script.parity']));
for (const { key, pass, value, micros } of runVectors()) {
  test(`Golden ${key}: JS ${micros.toFixed(1)} μs / Python ${reference.version} ${reference.micros[key]} μs`, () => {
    assert.ok(pass);
    assert.deepStrictEqual(value, reference.values[key]);
    assert.equal(JSON.stringify(value), JSON.stringify(reference.values[key]));
  });
}

test('Fountain forced elements, titles, metadata, comments, dual dialogue and transitions', () => {
  const source = `Title: A script\nAuthor:\n   Right here\n\n# ACT I\n= Synopsis\n\n.intro #33#\n\n/*Gone\nforever*/\n!NO DIALOGUE [[Check me]]\n\n@Alex (V.O.)\n(quietly)\nWhy?\n\nALICE ^\nNo.\n\nCUT TO:\n\n> DISSOLVE\n\n> TITLE <\n===\nI/E. CAR - DAY\n\n~Sing`;
  const ast = parseFountain(source, true);
  assert.deepEqual(ast.map(x=>x.type), 'title_page title_page section synopsis scene_heading note action dual_dialogue_begin character parenthetical dialogue character dialogue dual_dialogue_end transition transition centered page_break scene_heading lyrics'.split(' '));
  assert.equal(ast[4].number, '33');
  assert.equal(ast[6].text, 'NO DIALOGUE');
  const plan = paginate(ast);
  assert.equal(plan[0].lines.filter(l=>l.type==='character')[0].row, plan[0].lines.filter(l=>l.type==='character')[1].row);
  const comparison = JSON.parse(execFileSync(python, ['-c', `import json,sys
from python_script.fountain import parse_fountain
from python_script.paginate import paginate
ast=parse_fountain(sys.stdin.read(),True)
print(json.dumps([ast,paginate(ast)]))`], { input:source }));
  assert.deepEqual([ast,plan], comparison);
});

test('No orphan cue or overflow on long dialogue at every page offset', () => {
  for (let i = 0; i < 56; i++) {
    const plan = paginate([{type:'action',text:'A\n'.repeat(i)+'B'}, {type:'character',text:'DAVE'}, {type:'dialogue',text:'word '.repeat(1400)}]);
    for (const page of plan) {
      assert.ok(page.used<=55);
      for (const cue of page.lines.filter(l=>['character','continued'].includes(l.type))) {
        assert.ok(cue.row < 54);
        assert.ok(page.lines.some(l=>l.type==='dialogue' && l.row===cue.row+1));
      }
    }
  }
});

test('Fuzzy words, offset, bounded search, range beat',()=>{
  const words = 'she says the quick brown fox jumps over the lazy dog'.split(' ');
  const r = alignSpeech(words,words.map((_,i)=>i*30),['Quick', 'brawn!', 'fox...'],2,20);
  assert.equal(r.k,5); assert.equal(r.target,130); assert.equal(r.cost,.2);
  assert.equal(analyzeBeats([{beat:'Finale',page:86}],100).sigma,0);
});
