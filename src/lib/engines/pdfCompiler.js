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
const center=(s,y,bold=false)=>draw(s,(85-s.length)/2,y,bold?2:1);
function titlePage(doc) {
  let output = center(doc.title.toUpperCase(), 490, true) + center('Written by', 450) + center(doc.author, 426);
  if (doc.source) output += center(doc.source, 374);
  for (const [i,line] of (doc.contact||'').split('\n').entries()) output+=draw(line,15,118-i*13);
  if (doc.copyright) output += draw(doc.copyright, 15, 72);
  return output;
}
export function compilePDF(doc, pages, tokens = []) {
  const streams = doc.includeTitle ? [titlePage(doc)] : [];
  let heading = '';
  const revision = doc.color==='White' ? null : doc.revisions?.find(r=>r.color===doc.color);
  const marks = revision ? revisionMarks(revision.raw.split('\n'),doc.raw.split('\n')) : null;
  for (const page of pages) {
    let body = draw(`${page.number}.`, 73, 750);
    if (heading && page.lines[0]?.type!=='scene_heading') body+=draw(heading.slice(0,55), 15, 750);
    if (revision) body+=draw(`${doc.color} - ${new Date(revision.timestamp).toISOString().slice(0,10)}`, 15, 734);
    for (const line of page.lines) {
      let text=line.text;
      if (['scene_heading','transition','character','continued'].includes(line.type)) text=text.toUpperCase();
      const t=tokens[line.index];
      const y=710-(line.row-1)*648/55;
      if (line.type==='scene_heading') {
        heading = text;
        if (t?.number) body+=draw(t.number,9,y);
      }
      const face=line.type==='scene_heading'||t?.text?.startsWith('**') ? 2 : t?.text?.startsWith('*')?3:1;
      body+=draw(text,line.col,y,face);
      if (revision && t && marks.has(t.line)) body+=draw('*',78,y);
    }
    streams.push(body);
  }
  const kids=streams.map((_,i)=>`${6+2*i} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${streams.length} /Kids [${kids}] >>`,
    ...['Courier','Courier-Bold','Courier-Oblique'].map(font=>`<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`)
  ];
  for (const stream of streams) {
    const ref=objects.length+2;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${ref} 0 R >>`);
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
