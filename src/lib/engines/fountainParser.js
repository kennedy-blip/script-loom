// Fountain has meaningful *physical* line breaks. Preserve them even across
// non-printing comments so an editor can link the AST back to its source.
const slug = /^(?:INT\.?\/EXT|EXT\.?\/INT|INT|EXT|EST|I\/E)(?:\.|\s|$)/i;
const titleKey = /^(title|credit|author[s]?|source|draft date|contact|copyright|notes|watermark|revision)\s*:\s*(.*)$/i;
const invisible = /\/\*[\s\S]*?\*\/|\[\[[\s\S]*?\]\]/g;
const caps = text => text !== text.toLowerCase() && text === text.toUpperCase();
const forcedSlug = text => text.startsWith('.') && !text.startsWith('..');
export const isHeading = text => forcedSlug(text) || slug.test(text);
export const baseName = text => text.replace(/(?:\s*\([^()]*\))+\s*$/, '').trim().toUpperCase();

export function parseFountain(source, locations = false) {
  const notes = new Map();
  let cursor = 0, noteLine = 0;
  const clean = source.replace(/\r\n?/g, '\n').replace(invisible, (block, offset, raw) => {
    const breaks = block.split('\n').length - 1;
    if (block[0] === '[') {
      noteLine += raw.slice(cursor, offset).split('\n').length - 1;
      cursor = offset;
      if (!notes.has(noteLine)) notes.set(noteLine, []);
      notes.get(noteLine).push(block.slice(2, -2).trim());
    }
    return '\n'.repeat(breaks);
  });
  const lines = clean.split('\n');
  const ast = [];
  let title = titleKey.test(lines[0].trim());
  let speech = false, cue = -1, paired = false;
  function append(type, text, line, extra) {
    const t = { type };
    if (text !== undefined) t.text = text;
    if (extra) Object.assign(t, extra);
    if (locations) t.line = line;
    ast.push(t);
  }
  function endPair(line) {
    if (paired) append('dual_dialogue_end', undefined, line);
    paired = false;
  }
  for (let i = 0; i < lines.length; ++i) {
    const s = lines[i].trim();
    if (notes.has(i)) for (const note of notes.get(i)) append('note', note, i);
    if (title) {
      const match = s.match(titleKey);
      if (match) {
        append('title_page', match[2], i, { key: match[1].toLowerCase() });
        continue;
      }
      if (s && /^\s/.test(lines[i])) {
        ast.at(-1).text += (ast.at(-1).text ? '\n' : '') + s;
        continue;
      }
      title = false;
    }
    if (!s) {
      if (speech && lines[i] === '  ') append('dialogue', '', i);
      else { endPair(i); speech = false; }
      continue;
    }
    let type, text = s, attributes;
    if (/^={3,}$/.test(s)) type = 'page_break';
    else if (s.startsWith('#')) { type = 'section'; text = s.replace(/^#+\s*/, ''); }
    else if (s.startsWith('=')) { type = 'synopsis'; text = s.slice(1).trim(); }
    else if (s.startsWith('!')) { type = 'action'; text = s.slice(1); }
    else if (s.startsWith('~')) { type = 'lyrics'; text = s.slice(1).trim(); }
    else if (s.startsWith('>') && s.endsWith('<')) { type = 'centered'; text = s.slice(1, -1).trim(); }
    else if (s.startsWith('>') || (caps(s) && s.endsWith('TO:'))) {
      type = 'transition'; text = s.replace(/^>\s*/, '');
    } else if (isHeading(s)) {
      type = 'scene_heading';
      if (forcedSlug(s)) text = text.slice(1);
      const number = text.match(/\s+#([^#]+)#$/);
      if (number) { attributes = { number: number[1] }; text = text.slice(0, number.index); }
    } else if (speech && s.startsWith('(') && s.endsWith(')')) {
      append('parenthetical', text, i);
      continue;
    } else {
      const right = s.endsWith('^');
      const name = s.replace(/^@/, '').replace(/\s*\^$/, '').trim();
      const head = name.replace(/(?:\s*\([^()]*\))+$/, '');
      const next = lines[i + 1]?.trim();
      const uppercase = caps(head) && !/[.!?:]$/.test(head) && next && !isHeading(next) && !next.startsWith('>');
      if (s.startsWith('@') || (uppercase && (!speech || right || next.startsWith('(')))) {
        endPair(i);
        if (right && cue >= 0 && !ast[cue].dual) {
          const first = ast[cue];
          first.dual = 'left';
          const marker = { type: 'dual_dialogue_begin' };
          if (locations) marker.line = first.line;
          ast.splice(cue, 0, marker);
          paired = true;
        }
        speech = true;
        cue = ast.length;
        append('character', name, i, paired ? { dual: 'right' } : null);
        continue;
      }
      if (speech) { append('dialogue', text, i); continue; }
      type = 'action';
    }
    endPair(i);
    speech = false; cue = -1;
    append(type, text, i, attributes);
  }
  endPair(lines.length);
  return ast;
}
