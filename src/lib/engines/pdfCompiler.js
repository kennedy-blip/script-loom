import { emphasis } from './emphasis.js';
import { revisionMarks } from '../editor/revisions.js';
// Uncompressed PDF 1.4. Courier's 600-unit advance at 12 pt = 7.2 pt, so
// the compiler can consume decichar-inch coordinates without re-wrapping.
const ansi = '€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ';
function hex(text) {
  return Array.from(text, c=>{
    let n=c.charCodeAt(0);
    if (n>255) n=ansi.includes(c)?128+ansi.indexOf(c):63;
    return n.toString(16).padStart(2,'0');
  }).join('');
}
const point = n => n.toFixed(3);
function draw(text, col, y, face=1) {
  return `BT /F${face} 12 Tf ${point(col*7.2)} ${point(y)} Td <${hex(text)}> Tj ET\n`;
}
function wrap(text,width=59) {
  const lines=[];
  for (let rest of text.split('\n')) {
    while (rest.length>width) {
      const split=rest.lastIndexOf(' ',width);
      const at=split>0 ? split : width;
      lines.push(rest.slice(0,at));
      rest=rest.slice(at).trimStart();
    }
    lines.push(rest);
  }
  return lines;
}
function titlePage(doc) {
  let output='', y=520;
  function center(text,face=1) {
    for(const line of wrap(text)) {
      output+=draw(line,(85-line.length)/2,y,face);
      y-=16;
    }
    y-=14;
  }
  center(doc.title.toUpperCase(),2);
  if (doc.author) { center('Written by');center(doc.author); }
  if (doc.source) center(doc.source);
  const contact=wrap(doc.contact||'').slice(0,10);
  const copyright=wrap(doc.copyright||'');
  const foot=[...contact,'',...copyright];
  for(const [i,line] of foot.entries()) {
    if (line) output+=draw(line,15,72+(foot.length-1-i)*13);
  }
  return output;
}
function formatLine(line,token,y,runs) {
  const caps=['scene_heading','transition','character','continued'].includes(line.type);
  const heading=line.type==='scene_heading';
  if (!token?.text || !/[*_]/.test(token.text) || ['more','continued'].includes(line.type)) {
    return draw(caps?line.text.toUpperCase():line.text,line.col,y,heading?2:1);
  }
  // Clip the rich runs to this particular wrapped row, including a speech
  // that continues onto the following page.
  if (!runs.has(token)) runs.set(token,emphasis(token.text));
  const end=line.offset+Array.from(line.text).length;
  let cursor=0, output='';
  for (const run of runs.get(token)) {
    const chars=Array.from(run.text);
    const start=Math.max(cursor,line.offset), until=Math.min(end,cursor+chars.length);
    if (start<until) {
      const col=line.col+start-line.offset;
      const text=chars.slice(start-cursor,until-cursor).join('');
      const bold=heading || run.style.includes('Bold');
      const face=(bold?2:1)+(run.style.includes('Italic')?2:0);
      output+=draw(caps?text.toUpperCase():text,col,y,face);
      if (run.style==='Underline') output+=`0.5 w ${point(col*7.2)} ${point(y-2)} m ${point((col+until-start)*7.2)} ${point(y-2)} l S\n`;
    }
    cursor+=chars.length;
    if (cursor>=end) break;
  }
  return output;
}
export function compilePDF(doc, pages, tokens = []) {
  const streams = doc.includeTitle ? [titlePage(doc)] : [];
  let heading = '';
  const runs=new Map();
  const revision = doc.color==='White' ? null : doc.revisions?.find(r=>r.color===doc.color);
  const marks = revision ? revisionMarks(revision.raw.split('\n'),doc.raw.split('\n')) : null;
  for (const page of pages) {
    let body = draw(`${page.number}.`, 73, 750);
    if (heading && page.lines[0]?.type!=='scene_heading') body+=draw(heading.slice(0,55), 15, 750);
    if (revision) body+=draw(`${doc.color} - ${new Date(revision.timestamp).toISOString().slice(0,10)}`, 15, 734);
    for (const line of page.lines) {
      const t=tokens[line.index];
      const y=710-(line.row-1)*648/55;
      if (line.type==='scene_heading') {
        heading = line.text.toUpperCase();
        if (t?.number) body+=draw(t.number,9,y);
      }
      body+=formatLine(line,t,y,runs);
      if (revision && t && marks.has(t.line)) body+=draw('*',78,y);
    }
    streams.push(body);
  }
  const kids=streams.map((_,i)=>`${7+2*i} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${streams.length} /Kids [${kids}] >>`,
    ...['Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique'].map(font=>`<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`)
  ];
  for (const stream of streams) {
    const ref=objects.length+2;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${ref} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  }
  // Everything including encoded text is ASCII, so lengths are byte counts.
  let pdf='%PDF-1.4\n%ScriptLoom\n';
  const entries=['0000000000 65535 f '];
  objects.forEach((obj,i)=>{
    entries.push(pdf.length.toString().padStart(10,'0')+' 00000 n ');
    pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;
  });
  const start=pdf.length;
  pdf+=`xref\n0 ${entries.length}\n${entries.join('\n')}\ntrailer\n<< /Size ${entries.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
