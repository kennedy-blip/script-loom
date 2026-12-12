import { notice } from '../studio.svelte.js';

export async function copy(value, label, input) {
  try { await navigator.clipboard.writeText(value); }
  catch {
    input?.focus();input?.select();
    if (!input || !document.execCommand?.('copy')) return notice('Select the text and use Copy on your device.');
  }
  notice(`${label} copied.`);
}
