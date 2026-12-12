// Encode on multiples of three. Interior padding would corrupt large scripts.
export function base64url(bytes) {
  const chunks=[];
  for(let i=0;i<bytes.length;i+=24576) chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return chunks.join('').replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export const bytesFromURL=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export async function sha256(bytes) {
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
