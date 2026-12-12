export const colors={White:'#faf9f5',Blue:'#d3e7ff',Pink:'#ffdae4',Yellow:'#fff1a9',Green:'#d4efcd',Goldenrod:'#ffcf6a'};

// Line anchors keep an insertion near the top from marking every later page.
// Work in physical source lines, not display rows, so wrapping is immaterial.
export function revisionMarks(original,current) {
  const altered=new Set(), positions=new Map();
  let first=0,oldLast=original.length-1,newLast=current.length-1;
  while(first<=oldLast && first<=newLast && original[first]===current[first]) first++;
  while(oldLast>=first && newLast>=first && original[oldLast]===current[newLast]) {oldLast--;newLast--;}
  if(newLast<first && oldLast>=first) {
    let near=Math.min(first,current.length-1);
    while(near>0&&!current[near]) near--;
    altered.add(near);
  }
  for(let i=oldLast;i>=first;i--) {
    if(!original[i]) continue;
    if(!positions.has(original[i])) positions.set(original[i],[]);
    positions.get(original[i]).push(i);
  }
  let last=first-1;
  for(let i=first;i<=newLast;i++) {
    if(!current[i]) continue;
    const options=positions.get(current[i]);
    while(options?.length && options.at(-1)<=last) options.pop();
    if(options?.length) last=options.pop();else altered.add(i);
  }
  return altered;
}
