import { parseFountain, baseName } from '../engines/fountainParser.js';
import { paginate, plainText } from '../engines/pageLayout.js';

export function analyze(raw, pending) {
  const source = raw.split('\n');
  let offset = 0;
  const starts = source.map(s => { const start=offset; offset+=s.length+1; return start; });
  const tokens = parseFountain(raw, true);
  // Blank editable rows are transient, not invented Fountain syntax.
  if (pending && !source[pending.line]?.trim()) {
    const next = tokens.findIndex(t => t.line >= pending.line);
    tokens.splice(next < 0 ? tokens.length : next, 0, { ...pending, text: '', blank: true });
  }
  if (pending?.type==='parenthetical') {
    const token=tokens.find(t=>t.line===pending.line);
    if (token?.type==='action' && token.text.startsWith('(')) token.type='parenthetical';
  }
  if (!tokens.length) tokens.push({ type: 'scene_heading', text: '', line: 0, blank: true });
  const pages = paginate(tokens);
  const pageFor = new Map();
  for (const page of pages) {
    for (const { index } of page.lines) if (!pageFor.has(index)) pageFor.set(index, page.number);
  }
  const scenes = [], characters = new Map(), speech = [];
  let scene, speaker, wordCount = 0;
  tokens.forEach((t, index) => {
    const { type } = t;
    const text = plainText(t.text || '');
    if (pageFor.has(index) && text) wordCount += text.split(/\s+/).length;
    if (type === 'scene_heading' && !t.blank) {
      const [location, ...rest] = text.replace(/^(?:INT\.?\/EXT|EXT\.?\/INT|I\/E|INT|EXT|EST)\.?\s*/i, '').split(/\s+[-—–]\s+/);
      const time = rest.join(' - ');
      const setting = /^(?:INT\.?\/EXT|I\/E|EXT\.?\/INT)/i.test(text) ? 'I/E' : /^INT/i.test(text) ? 'INT' : /^EXT/i.test(text) ? 'EXT' : 'Other';
      if (scene) scene.chunk = raw.slice(scene.start, starts[t.line]);
      scene = { order: scenes.length, heading: text, line:t.line, start: starts[t.line], page:pageFor.get(index),
        location, time, setting, characters:[], synopsis:'' };
      scenes.push(scene);
    } else if (type === 'synopsis' && scene) scene.synopsis = text;
    if (type === 'character') {
      const name = baseName(text);
      if (!name) return;
      if (!characters.has(name)) characters.set(name, { name, lines:0, words:0, scenes:[] });
      speaker = characters.get(name);
      if (scene && !scene.characters.includes(name)) {
        scene.characters.push(name);
        speaker.scenes.push(scene.order);
      }
    } else if (type === 'dialogue' && speaker && text) {
      speaker.lines++;
      speaker.words += text.split(/\s+/).length;
      speech.push({ name:speaker.name, text, scene:scene?.order ?? 0, line:t.line, page:pageFor.get(index) });
    }
  });
  if (scene) scene.chunk = raw.slice(scene.start);
  const prefix = raw.slice(0, scenes[0]?.start ?? raw.length);
  return { source, starts, tokens, pages, wordCount, scenes, prefix, characters:[...characters.values()], speech };
}
