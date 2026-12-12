import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/lib/editor/analyze.js';
import { changeElement, rowsFor, advance, pocketRows } from '../src/lib/editor/writing.js';
import { revisionMarks } from '../src/lib/editor/revisions.js';
import { compilePDF } from '../src/lib/engines/pdfCompiler.js';

test('Keyboard entry routes a new cue into dialogue with a printable caret target',()=>{
  const [cue,pos]=changeElement('INT. ROOM\n\n',11,'character');
  const [raw,next,slot]=advance(cue+'FRAN',pos+4,pos+4,'character',false);
  const plan=analyze(raw,slot);
  const row=rowsFor(plan.pages[0],plan).at(-1);
  assert.equal(row.type,'dialogue');assert.equal(row.start,next);assert.equal(row.col,25);
});
test('Mobile reflow preserves each visible source word and revision marks anchor to unchanged text',()=>{
  const l='The quick brown fox jumps over the lazy dog. '.repeat(6).trim();
  const p=analyze(l);const {rows}=pocketRows(rowsFor(p.pages[0],p));
  assert.ok(rows.every(row=>row.text.length<=42));
  assert.equal(rows.map(row=>row.text).join(' '),l);
  assert.deepEqual([...revisionMarks(['a','b','c'],['a','new','b','c'])],[1]);
});
test('PDF has letter media boxes, built-in Courier, one object offset per xref entry and no markup',()=>{
  const doc={title:'Story',author:'Ada',raw:'EXT. ROOF - DAY\n\nHe **jumps**.',includeTitle:true,color:'White'};
  const plan=analyze(doc.raw);
  const pdf=new TextDecoder().decode(compilePDF(doc,plan.pages,plan.tokens));
  assert.match(pdf,/^%PDF-1\.4/);assert.match(pdf,/\/MediaBox \[0 0 612 792\]/);assert.match(pdf,/\/BaseFont \/Courier/);
  assert.match(pdf,/\/Count 2/);
  const offset=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(offset,offset+4),'xref');
  pdf.slice(offset).split('trailer')[0].trim().split('\n').slice(3).forEach((entry,i)=>{
    const at=Number(entry.slice(0,10));assert.ok(pdf.slice(at).startsWith(`${i+1} 0 obj`));
  });
});

test('Only adjacent speeches can be paired; removing the caret is lossless',async()=>{
  const {dialoguePairs,pairSpeech}=await import('../src/lib/editor/writing.js');
  const raw='ANN\nWait.\n\nJACK\nGo.\n\nA car leaves.\n\nKIM\nWhere?';
  const plan=analyze(raw);
  assert.deepEqual(dialoguePairs(plan).map(c=>c.partner),[null,0,null]);
  const paired=analyze(pairSpeech(plan,3)[0]);
  assert.equal(dialoguePairs(paired)[1].paired,true);
  assert.equal(pairSpeech(paired,3)[0],raw);
});

test('Inline emphasis is preserved across wrapped PDF rows without printing delimiters',()=>{
  const doc={raw:'She runs **out** and *back* to the _stage_ before the ***curtain falls***.'};
  const plan=analyze(doc.raw);
  const pdf=new TextDecoder().decode(compilePDF(doc,plan.pages,plan.tokens));
  assert.match(pdf,/\/F2 12 Tf .*<6f7574>/);assert.match(pdf,/\/F3 12 Tf .*<6261636b>/);
  assert.match(pdf,/\/F4 12 Tf/);assert.match(pdf,/0\.5 w [^\n]* l S/);
  assert.match(pdf,/\/F4 6 0 R/);
  const text=Array.from(pdf.matchAll(/<([\da-f]+)> Tj/g),m=>Buffer.from(m[1],'hex').toString()).join('');
  assert.doesNotMatch(text,/[\*_]/);
});
