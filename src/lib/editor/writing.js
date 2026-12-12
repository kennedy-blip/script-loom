import { plainText } from '../engines/pageLayout.js';
import { isHeading, parseFountain } from '../engines/fountainParser.js';

export const elements = {
  scene_heading:'Scene Heading', action:'Action', character:'Character', dialogue:'Dialogue',
  parenthetical:'Parenthetical', transition:'Transition', centered:'Centered', lyrics:'Lyrics'
};
export const cycle = ['action','character','parenthetical','transition'];
export function sourceRange(raw, pos) {
  const start = pos ? raw.lastIndexOf('\n',pos-1)+1 : 0;
  const next = raw.indexOf('\n',pos);
  const end = next<0 ? raw.length : next;
  return { start, end, text:raw.slice(start,end), line:raw.slice(0,start).split('\n').length-1 };
}
// The full page plan can be one worker pass behind rapid keystrokes. Route
// Tab, Enter and character capitalization from the current Fountain block.
export function editingType(raw, pos, pending) {
  const range=sourceRange(raw,pos);
  if (pending?.line===range.line) return pending.type;
  const start=Math.max(0,raw.lastIndexOf('\n\n',range.start-2));
  const block=raw.slice(start,range.end);
  return parseFountain(block).findLast(t=>!t.type.startsWith('dual_dialogue_'))?.type || 'action';
}
export function changeElement(raw, pos, type) {
  const { start,end,text,line } = sourceRange(raw,pos);
  const clean = text.trim().replace(/^[.!@>~]\s*/, '').replace(/\s*([<^])$/, '').replace(/^\((.*)\)$/,'$1');
  let value = clean, back = 0;
  if (type === 'scene_heading') value = (isHeading(clean) ? '' : '.') + clean.toUpperCase();
  if (type === 'action' && (isHeading(clean) || (clean && clean === clean.toUpperCase()))) value = '!' + clean;
  if (type === 'character') value = '@' + clean.toUpperCase();
  if (type === 'parenthetical') { value = `(${clean})`; back = 1; }
  if (type === 'transition') value = '>' + clean.toUpperCase();
  if (type === 'centered') { value = '>'+clean+'<'; back=1; }
  if (type === 'lyrics') value = '~' + clean;
  let before = raw.slice(0,start);
  if (['dialogue','parenthetical'].includes(type)) before = before.replace(/\n\n+$/, '\n');
  if (type === 'dialogue' && !before.trim()) before='@CHARACTER\n';
  return [before+value+raw.slice(end), before.length+value.length-back, { line:line+before.split('\n').length-raw.slice(0,start).split('\n').length, type }];
}
export function advance(raw, pos, end, type, soft) {
  const range = sourceRange(raw,pos);
  if (range.text === '@' && !soft) return changeElement(raw,pos,'action');
  const next = soft ? type : ['character','parenthetical'].includes(type) ? 'dialogue' : type==='dialogue' ? 'character' : 'action';
  const separator = soft || next==='dialogue' ? '\n' : next==='character' ? '\n\n@' : '\n\n';
  if (pos===end && type==='parenthetical' && raw[pos]===')') { pos++; end++; }
  return [raw.slice(0,pos)+separator+raw.slice(end),pos+separator.length,{ type:next,line:range.line+separator.split('\n').length-1 }];
}
export function decorate(raw, start, end, mark) {
  const closing = mark==='[[' ? ']]' : mark;
  if (start===end) {
    const range=sourceRange(raw,start);
    start=range.start+(/^[!@.>~]/.test(range.text)?1:0);
    end=range.end;
  }
  if (raw.slice(start-mark.length,start)===mark && raw.slice(end,end+closing.length)===closing) {
    start-=mark.length; end+=closing.length;
  }
  const value = raw.slice(start,end);
  const remove = value.startsWith(mark) && value.endsWith(closing);
  const result = remove ? value.slice(mark.length,-closing.length) : mark + value + closing;
  return [raw.slice(0,start)+result+raw.slice(end), start+result.length-(start===end?closing.length:0)];
}

// Map every visible glyph to a UTF-16 source selection boundary. Fountain
// delimiters are hidden on the page but never removed from the saved text.
export function displayMap(token, source, start) {
  const { text = '', type } = token;
  const plain = plainText(text);
  const prefix = /^[!@.>~]/.test(source.trimStart()) ? 1 : 0;
  let from = text.length && source.includes(text) ? source.indexOf(text) : prefix;
  const map = [];
  for (const ch of plain) {
    const found = source.indexOf(ch, from);
    if (found>=0) from = found;
    map.push(start+from);
    from += ch.length;
  }
  map.push(start+from);
  const styles = [];
  if (plain !== text) {
    const base = source.indexOf(text);
    for (const m of text.matchAll(/(?<!\\)(\*{1,3}|_)(?=\S)(.+?)(?<!\s)\1/g)) {
      const a = start+base+m.index+m[1].length, b = a+m[2].length;
      styles.push({ start:a, end:b, style:m[1]==='_' ? 'underline' : m[1]==='*'?'italic':m[1]==='**'?'bold':'both' });
    }
  }
  return { type,map,styles };
}
export function rowsFor(page,plan,byIndex=new Map()) {
  return page.lines.map(line=>{
    const {index,offset,type,text}=line;
    if (type==='more'||type==='continued') return { ...line, points:[] };
    const token=plan.tokens[index], start=plan.starts[token.line];
    if (!byIndex.has(index)) byIndex.set(index, displayMap(token,plan.source[token.line],start));
    const {map,styles}=byIndex.get(index);
    const points=map.slice(offset,offset+Array.from(text).length+1);
    const last=points.length+offset===map.length;
    const end=last ? start+plan.source[token.line].length : (map[points.length+offset]??points.at(-1))-1;
    // The parser trims spaces, but the caret must advance when typing a
    // space at the end of a line. Don't surface hidden markup or notes.
    let tail=last ? plan.source[token.line].slice(points.at(-1)-start) : '';
    if (!/^ +$/.test(tail)) tail='';
    for (let i=0;i<tail.length;i++) points.push(points.at(-1)+1);
    return {...line, text:line.text+tail, points, styles, line:token.line, start:offset===0?start:points[0], end};
  });
}
export function findRow(rows, pos) { return rows.find(r=>r.points.length && r.start<=pos && r.end>=pos); }
export function column(row,pos) {
  const i = row.points.findIndex(p=>p>=pos);
  return i<0 ? row.points.length-1 : i;
}
export function richText(row, start, end) {
  if (!row.points.length || (!row.styles.length && (start===end || row.end<start || row.start>=end))) return [{text:row.text,style:''}];
  const chunks=[];
  Array.from(row.text).forEach((ch,i)=>{
    const at=row.points[i];
    const selected=at>=start && at<end;
    const style=(row.styles.find(m=>at>=m.start && at<m.end)?.style ?? '') + (selected?' marked':'');
    if (chunks.at(-1)?.style===style) chunks.at(-1).text+=ch;
    else chunks.push({ text:ch,style });
  });
  return chunks;
}

// Phone glass preserves the physical page boundaries, but reflows each
// printed line into a narrower reading column instead of shrinking the font
// to 8px. All hit testing continues to use original source offsets.
export function pocketRows(rows) {
  const result=[];
  let extra=0;
  for (let i=0; i<rows.length; i++) {
    const first=rows[i];
    if (first.dual) {
      result.push({...first,row:first.row+extra,compressed:true});
      continue;
    }
    const type=first.type;
    let text=Array.from(first.text), points=first.points;
    const width=({dialogue:29, character:26, continued:26, parenthetical:19})[type] || 42;
    let col=({character:30, continued:30, more:30, parenthetical:25, dialogue:21})[type] || 15;
    const base=first.row+extra;
    let count=0;
    if (points.length) {
      while (rows[i+1]?.index===first.index && rows[i+1].points.length && rows[i+1].type===type) {
        const next=rows[++i];
        const gap=next.offset - first.offset - text.length;
        text.push(...Array(Math.max(gap,0)).fill(' '), ...next.text);
        points=points.slice(0,-1).concat(Array.from({length:Math.max(0,gap)},(_,k)=>points.at(-1)+k), next.points);
        extra--;
      }
    }
    let from=0;
    do {
      let until=Math.min(text.length, from+width);
      if (until<text.length && text[until]!==' ') {
        let split=until;
        while (split>from && text[split]!==' ') split--;
        if (split>from) until=split;
      }
      const piece=text.slice(from,until);
      if (type==='transition') col=57-piece.length;
      if (type==='centered') col=Math.floor(36-piece.length/2);
      const part=points.slice(from,until+1);
      result.push({...first,row:base+count++,text:piece.join(''),col,points:part,
        start:from===0?first.start:part[0],end:until===text.length?rows[i].end:part.at(-1)});
      from=until+(text[until]===' '?1:0);
    } while (from<text.length);
    extra+=count-1;
  }
  return {rows:result, extra};
}

// Pair only adjacent speeches. A cut, scene change or intervening action
// separates the two and cannot be expressed by Fountain's caret suffix.
export function dialoguePairs(plan) {
  const list=[];
  let previous;
  for (const t of plan.tokens) {
    if (['dialogue','parenthetical','note','dual_dialogue_begin','dual_dialogue_end'].includes(t.type)) continue;
    if (t.type!=='character') { previous=undefined; continue; }
    const withPrevious=previous && (!t.dual && !previous.dual || t.dual==='right' && previous.dual==='left');
    list.push({line:t.line,name:t.text,partner:withPrevious?previous.line:null,paired:t.dual==='right'});
    previous=t;
  }
  return list;
}
export function pairSpeech(plan, line) {
  const t=plan.source[line];
  const src=plan.source.slice();
  src[line]=t.endsWith('^')?t.replace(/\s*\^$/,''):t+' ^';
  return [src.join('\n'),plan.starts[line]+src[line].length];
}
