import { Capacitor, registerPlugin } from '@capacitor/core';
export const nativeAndroid = Capacitor.getPlatform()==='android';
export const LoomPrompter = registerPlugin('LoomPrompter');
export const LoomAudio = registerPlugin('LoomAudio');
export async function nativeSave(name,mime,data) {
  const bytes=new Uint8Array(await new Blob([data]).arrayBuffer());
  const parts=[];
  for(let i=0;i<bytes.length;i+=24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return LoomPrompter.exportFile({ name, mime:mime.split(';')[0], base64:parts.join('') });
}
