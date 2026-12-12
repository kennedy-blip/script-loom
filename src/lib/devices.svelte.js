import { nativeAndroid, LoomPrompter } from './native.js';
import { prefs, notice, openPanel } from './studio.svelte.js';
import { supportsRecognition, audioConstraints } from './audio/speechRecognizer.js';

export const devices=$state({
  microphone:'RESTRICTED', recognition:'RESTRICTED', gamepad:'NO DEVICE', wake:'RESTRICTED',
  volume:'RESTRICTED', camera:'RESTRICTED', storage:'RESTRICTED'
});
export const session=$state({ mode:'manual', warning:'', voiceTest:false, requestVoice:false, volume:false, gamepad:false, policy:false });
export const speech=$state({ k:0, buffer:[], cost:0, ms:0 });
export const deviceLabels={ microphone:'Microphone', recognition:'Speech recognition', gamepad:'Gamepad / foot pedal', wake:'Screen wake lock', volume:'Android volume keys', camera:'QR camera', storage:'Persistent storage' };
export const active='ACTIVE', sim='SIMULATOR ACTIVE', denied='RESTRICTED';
export function toggleVoice() {
  if (prefs.tier==='Standard') return notice('Switch to Pro for free to enable speech sync.');
  if (prefs.voiceSync || session.voiceTest) {
    prefs.voiceSync=false;
    session.voiceTest=false;
    session.requestVoice=false;
    for (const key of ['microphone','recognition']) if (devices[key]===sim) devices[key]=denied;
  } else {
    session.requestVoice=true;
    openPanel('permissions');
  }
}
export function chooseVoice(allowed) {
  prefs.firstUse=false; session.voiceTest=false; session.requestVoice=false;
  prefs.voiceSync=allowed && prefs.tier!=='Standard';
  openPanel();
}
export function simulate(key) {
  const enabled=devices[key]!==sim;
  devices[key]=enabled?sim:key==='gamepad'?'NO DEVICE':denied;
  if (key==='microphone' || key==='recognition') {
    prefs.voiceSync=false;
    session.voiceTest=enabled;
    devices.recognition=devices.microphone=enabled?sim:denied;
  }
  if (key==='volume') session.volume=enabled;
  if (key==='gamepad') session.gamepad=enabled;
  if (enabled) notice(`${deviceLabels[key]} · ${sim}`);
}
export async function testDevice(key) {
  try {
    if (key==='storage') {
      if (!await navigator.storage.persist()) throw new Error('Standard browser storage · keep exported backups.');
    } else if (key==='wake') {
      const lock=await navigator.wakeLock.request('screen');
      await lock.release();
    } else if (key==='gamepad') {
      if (!navigator.getGamepads || !Array.from(navigator.getGamepads()).some(Boolean)) throw new Error('No controller detected. Press a button on a paired gamepad.');
    } else if (key==='volume') {
      if (devices.volume!==active) throw new Error('Use the native Android app for volume control.');
    } else if (key==='recognition') {
      if (!supportsRecognition()) throw new Error('Speech recognition unavailable. Try acoustic pacing.');
      return toggleVoice();
    } else {
      const stream=await navigator.mediaDevices.getUserMedia(key==='camera'?{video:true}:{audio:audioConstraints});
      stream.getTracks().forEach(track=>track.stop());
    }
    devices[key]=active;
    notice(`${deviceLabels[key]} test passed.`);
  } catch (e) {
    devices[key]=key==='gamepad'?'NO DEVICE':denied;
    notice(e.name==='Error'?e.message:`${deviceLabels[key]} unavailable or not allowed.`);
  }
}
export async function probeSensors() {
  for (const key of ['microphone','camera']) {
    try {
      const result=await navigator.permissions.query({name:key});
      result.onchange=()=>{if(devices[key]!==sim) devices[key]=result.state==='granted'?active:denied;};
      result.onchange();
    } catch { /* iOS: request on explicit interaction only */ }
  }
  try { devices.storage=await navigator.storage?.persisted()?active:denied; } catch { /* private mode */ }
}
export function keepAwake() {
  let lock, closed=false, trying=false;
  const acquire=async()=>{
    if (closed || trying || lock || document.hidden) return;
    trying=true;
    try {
      const result=await navigator.wakeLock.request('screen');
      if (closed) { await result.release();return; }
      lock=result;
      devices.wake=active;
      session.warning='';
      lock.addEventListener('release',()=>{lock=null;if(!closed) devices.wake=denied;});
    } catch {
      if (!closed) { devices.wake=denied; session.warning='Wake lock unavailable · check screen timeout'; }
    } finally { trying=false; }
  };
  acquire();
  const timer=setInterval(acquire,20000);
  document.addEventListener('visibilitychange',acquire);
  return ()=>{
    closed=true; clearInterval(timer);document.removeEventListener('visibilitychange',acquire);
    lock?.release().catch(()=>{}); session.warning=''; devices.wake=denied;
  };
}

export function androidControl(adjust) {
  const subscription=LoomPrompter.addListener('speed',({delta})=>adjust(delta));
  let released=false;
  LoomPrompter.session({enabled:true}).then(()=>{
    if(!released) devices.wake=devices.volume=active;
  }).catch(()=>notice('Android controls unavailable. Use the on-screen transport.'));
  return ()=>{
    released=true; subscription.then(handle=>handle.remove());
    LoomPrompter.session({enabled:false}); devices.wake=denied;
  };
}
export async function checkPower() {
  if (!nativeAndroid) return;
  try {
    const device=await LoomPrompter.environment();
    devices.volume=active;
    session.policy=!!device.policy;
    if(device.sdk<31||device.batterySaver) prefs.theme='eco';
  } catch { devices.volume=denied; }
}
