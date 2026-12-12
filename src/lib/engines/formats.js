import { nativeAndroid, nativeSave } from '../native.js';
import { notice } from '../studio.svelte.js';
import { parseFountain } from './fountainParser.js';
import { emphasis } from './emphasis.js';

export function download(name, type, data) {
  if (nativeAndroid) {
    nativeSave(name,type,data).catch(error=>notice(error.message));
    return;
  }
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const fields = { title:'Title',author:'Author',source:'Source',contact:'Contact',copyright:'Copyright' };
export function fountainFile(record) {
  if (!record.includeTitle) return record.raw;
  const title = Object.entries(fields).filter(([k])=>record[k]).map(([k,name])=>`${name}: ${record[k].replace(/\n/g,'\n    ')}`);
  return title.join('\n')+'\n\n'+record.raw;
}
export function readFountain(text,name) {
  const raw = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const title = parseFountain(raw,true).filter(t=>t.type==='title_page');
  const info={title:name};
  if (!title.length) return {raw,info};
  for (const t of title) {
    const key=t.key==='authors'?'author':t.key;
    if (Object.hasOwn(fields,key)) info[key]=t.text;
  }
  info.includeTitle=true;
  return {raw:raw.replace(/^[\s\S]*?\n\s*\n/,''),info};
}
const types = { scene_heading:'Scene Heading', character:'Character', dialogue:'Dialogue', parenthetical:'Parenthetical',
  transition:'Transition', action:'Action', lyrics:'Lyrics', centered:'Action', section:'General', synopsis:'General' };
const escape = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function paragraph(type,text,attr='',rich=false) {
  const runs=rich?emphasis(text):[{text}];
  const body=runs.map(r=>`<Text${r.style?` Style="${r.style}"`:''}>${escape(r.text)}</Text>`).join('');
  return `<Paragraph Type="${type}"${attr}>${body}</Paragraph>`;
}
export function writeFDX(record,tokens) {
  let body='', newPage=false;
  for (const t of tokens) {
    if (t.type==='dual_dialogue_begin') { body+='<Paragraph Type="Action"><DualDialogue>';continue; }
    if (t.type==='dual_dialogue_end') { body+='</DualDialogue></Paragraph>';continue; }
    if (t.type==='page_break') { newPage=true;continue; }
    if (t.type==='note') { body+=`<ScriptNote><Paragraph><Text>${escape(t.text)}</Text></Paragraph></ScriptNote>`; continue; }
    if (!Object.hasOwn(types,t.type) || t.blank) continue;
    let attr=t.type==='centered'?' Alignment="Center"':'';
    if (newPage) attr+=' StartsNewPage="Yes"';
    if (t.number) attr+=` Number="${escape(t.number)}"`;
    newPage=false;
    const marker=t.type==='section'?'# ':t.type==='synopsis'?'= ':'';
    body+=paragraph(types[t.type],marker+t.text,attr,true)+'\n';
  }
  const title=Object.keys(fields).filter(k=>record[k]).map(k=>paragraph('General',record[k],` Alignment="Center" ScriptLoomField="${k}"`)).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<FinalDraft DocumentType="Script" Template="No" Version="1"><Content>${body}</Content><TitlePage><Content>${title}</Content></TitlePage></FinalDraft>`;
}
export function readFDX(text,name) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('This XML document contains unsupported entities.');
  const xml=new DOMParser().parseFromString(text,'application/xml');
  const content=xml.querySelector('FinalDraft > Content');
  if (!content||xml.querySelector('parsererror')) throw new Error('Not a Final Draft screenplay.');
  const paragraphs=xml.querySelectorAll('TitlePage > Content > Paragraph');
  const info={title:name};
  for (const p of paragraphs) {
    const key=p.getAttribute('ScriptLoomField');
    if (Object.hasOwn(fields,key)) info[key]=p.textContent;
    else if (info.title===name && p.textContent.trim()) info.title=p.textContent.trim();
  }
  if (paragraphs.length) info.includeTitle=true;
  const blocks=[];
  function add(p, right=false) {
    const d=p.querySelector('DualDialogue');
    if (d) {
      let cues=0;
      for (const child of d.children) {
        if (child.getAttribute('Type')==='Character') cues++;
        add(child,cues===2);
      }
      return;
    }
    if (p.tagName==='ScriptNote') { blocks.push(`[[${p.textContent.trim()}]]`);return; }
    let value=Array.from(p.querySelectorAll(':scope > Text')).map(t=>{
      const style=t.getAttribute('Style')||'';
      const mark=(style.includes('Bold')?'**':'')+(style.includes('Italic')?'*':'')+(style.includes('Underline')?'_':'');
      return mark+t.textContent+mark.split('').reverse().join('');
    }).join('').trim();
    if (!value) return;
    if (p.getAttribute('StartsNewPage')==='Yes') blocks.push('===');
    switch (p.getAttribute('Type')) {
      case 'Character': value='@'+value+(right?' ^':''); break;
      case 'Scene Heading': value='.'+value+(p.hasAttribute('Number')?` #${p.getAttribute('Number')}#`:''); break;
      case 'Dialogue': case 'Parenthetical':
        if (blocks.length) { blocks[blocks.length-1]+='\n'+value;return; }
        break;
      case 'Transition': value='>'+value; break;
      case 'Lyrics': value='~'+value; break;
      case 'Action': value=p.getAttribute('Alignment')==='Center'?`>${value}<`:'!'+value; break;
    }
    blocks.push(value);
  }
  for (const p of content.children) add(p);
  return {raw:blocks.join('\n\n'),info};
}
