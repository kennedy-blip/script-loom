// Retain the same visible character offsets as pageLayout.plainText while
// carrying each Fountain emphasis run through to the FDX and PDF writers.
const styles={'*':'Italic','**':'Bold','***':'Bold+Italic','_':'Underline'};
export function emphasis(text) {
  const runs=[];
  let offset=0;
  const append=(value,style='')=>{
    if (value) runs.push({text:value.replace(/\\([*_])/g,'$1'),style});
  };
  for (const m of text.matchAll(/(?<!\\)(\*{1,3}|_)(?=\S)(.+?)(?<!\s)\1/g)) {
    append(text.slice(offset,m.index));
    append(m[2],styles[m[1]]);
    offset=m.index+m[0].length;
  }
  append(text.slice(offset));
  return runs;
}
