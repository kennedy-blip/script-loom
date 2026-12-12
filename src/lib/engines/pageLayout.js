// Horizontal units: decichar-inch columns at 10 cpi. Vertical units: 1-based
// baselines in the 9-inch writing area. Views and PDF use this same plan.
export const MAX_LINES = 55;
export const metrics = { character: [37, 37], dialogue: [25, 35], parenthetical: [31, 19] };
const skip = new Set(['note', 'synopsis', 'section', 'title_page', 'boneyard', 'dual_dialogue_begin', 'dual_dialogue_end']);
export const plainText = s => s.replace(/(?<!\\)(\*{1,3}|_)(?=\S)(.+?)(?<!\s)\1/g, '$2').replace(/\\([*_])/g, '$1');

function wrap(text, width) {
  const result = [];
  let offset = 0;
  for (const part of text.split('\n')) {
    const chars = Array.from(part);
    let start = 0;
    do {
      let end = Math.min(start + width, chars.length);
      if (end < chars.length && chars[end] !== ' ') {
        let space = end;
        while (space > start && chars[space] !== ' ') space--;
        if (space > start) end = space;
      }
      result.push({ text: chars.slice(start, end).join(''), offset: offset + start });
      start = end;
      while (chars[start] === ' ') start++;
    } while (start < chars.length);
    offset += chars.length + 1;
  }
  return result;
}

function linesOf(token, index, side) {
  const { type } = token;
  let [col, width] = metrics[type] || [15, 60];
  if (side) {
    col = (side === 'left' ? 15 : 46) + (type === 'parenthetical' ? 5 : 0);
    width = Math.min(29, width);
  }
  return wrap(plainText(token.text ?? ''), width).map(({ text, offset }) => {
    const n = Array.from(text).length;
    let x = col;
    if (type === 'transition') x = 75 - n;
    if (type === 'centered' || (side && type === 'character')) x += Math.floor((width - n) / 2);
    const line = { type, text, index, offset, col: x };
    if (side) line.dual = side;
    return line;
  });
}

function blocksOf(tokens) {
  const blocks = [];
  for (let i = 0; i < tokens.length; ++i) {
    const t = tokens[i];
    if (skip.has(t.type)) continue;
    const block = { type: t.type, line: t.line };
    if (t.type === 'character') {
      const side = { name: t.text, index: i, dual: t.dual, lines: linesOf(t, i, t.dual) };
      while (['dialogue','parenthetical','note'].includes(tokens[i + 1]?.type)) {
        i++;
        if (tokens[i].type !== 'note') side.lines.push(...linesOf(tokens[i], i, t.dual));
      }
      if (t.dual === 'right' && blocks.at(-1)?.sides?.[0].dual === 'left') {
        blocks.at(-1).sides.push(side);
        continue;
      }
      block.sides = [side];
    } else block.lines = linesOf(t, i);
    blocks.push(block);
  }
  return blocks;
}

function minHeight({ lines }) {
  const first = lines.findIndex(l => l.type === 'dialogue');
  const minimum = first === -1 ? lines.length : first + 1;
  return Math.max(3, Math.min(lines.length, minimum + 3));
}
function splitSpeech(side, capacity) {
  const { lines, dual, index, name } = side;
  if (lines.length <= capacity) return lines.splice(0);
  // Leave a blank before (MORE), a safety line below, and at least two
  // remaining dialogue lines. Don't separate a parenthetical from its line.
  let n = Math.min(capacity - 3, lines.length - 2);
  while (n > 2 && lines[n - 1]?.type === 'parenthetical') n--;
  const chunk = lines.splice(0, Math.max(1, n));
  const col = dual ? (dual === 'left' ? 26 : 57) : 37;
  const more = { type: 'more', text: '(MORE)', col, index, offset: 0 };
  if (dual) more.dual = dual;
  chunk.push(null, more);
  const continued = linesOf({ type: 'character', text: name + " (CONT'D)" }, index, dual);
  // An unusually long name must not turn its continuation into many more cues.
  const cue = continued[0];
  if (continued.length > 1) cue.text = Array.from(name).slice(0, dual ? 20 : 28).join('') + " (CONT'D)";
  lines.unshift({ ...cue, type: 'continued' });
  return chunk;
}

export function paginate(tokens) {
  const pages = [];
  let page;
  function next() {
    page = { number: pages.length + 1, used: 0, lines: [] };
    pages.push(page);
  }
  function place(line, row) {
    if (!line) return;
    page.lines.push({ ...line, row });
    page.used = Math.max(page.used, row);
  }
  next();
  const blocks = blocksOf(tokens);
  for (const [i, block] of blocks.entries()) {
    if (block.type === 'page_break') { next(); continue; }
    const prev = blocks[i - 1];
    const flush = block.type === 'action' && prev?.type === 'action' && block.line === prev.line + 1;
    let start = page.used + (page.used > 0 && !flush ? 2 : 1);
    let keep = 1;
    if (block.type === 'scene_heading') {
      const after = blocks[i + 1];
      keep = block.lines.length + 1 + (after?.sides ? Math.max(4, ...after.sides.map(minHeight)) : 2);
      if (after?.lines?.length === 1 && blocks[i + 2]?.sides) keep += 1 + Math.max(...blocks[i + 2].sides.map(minHeight));
    } else if (block.sides) keep = Math.max(...block.sides.map(minHeight));
    if (page.used && start + keep - 1 > MAX_LINES) { next(); start = 1; }
    if (block.sides) {
      for (;;) {
        for (const side of block.sides) {
          splitSpeech(side, MAX_LINES + 1 - start).forEach((line, j) => place(line, start + j));
        }
        if (!block.sides.some(side => side.lines.length)) break;
        next(); start = 1;
      }
    } else {
      for (const line of block.lines) {
        if (start > MAX_LINES) { next(); start = 1; }
        place(line, start++);
      }
    }
  }
  return pages;
}
