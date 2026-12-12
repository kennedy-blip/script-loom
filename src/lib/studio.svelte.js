export const motion = { stiffness: 0.18, damping: 0.65 };
export const themes = [
  { id: 'obsidian', name: 'Dark Obsidian', color: '#ffb84c', base: '#101319' },
  { id: 'daylight', name: 'Daylight Frost', color: '#b07a32', base: '#f8fafc' },
  { id: 'cinema', name: 'Cinema Amber', color: '#ff5b00', base: '#260e00' },
  { id: 'eco', name: 'Eco-Glass', color: '#8bd5be', base: '#1c2427' }
];
export const roles = ['Standard', 'Pro', 'Admin'];
export const prefs = $state({
  theme: 'obsidian', tier: 'Pro', preset: 'Studio Pro', zoom: 100,
  wpm: 180, size: 60, phoneSize: 38, margin: 12, eyeline: 40, glow: 70, flipX: false, flipY: false,
  orientation: 'auto', hardwareFlip:false, quietStage:false, pedals:{ toggle:'Enter', faster:'PageUp', slower:'PageDown' },
  voiceSync: false, firstUse: true, lastId: null
});
export const ui = $state({
  ready: false, offline: '', mode: 'write', drawer: '', menu: '', phone: false, focus: false,
  toast: '', typing: 0, playing: false, page: 1, saved: 'Saved locally', saveMs: null, workerMs: null
});
export const panels = {
  settings: 'Studio settings', permissions: 'Permissions & devices', inspector: 'Admin Inspector',
  share:'Share project', receive:'Import code', vault: 'Production vault', export: 'Export & share', title: 'Title page',
  scenes: 'Scene navigator', cast: 'Character breakdown', beats: 'Beat board',
  read: 'Table read', revisions: 'Revisions', rig: 'Prompter controls',
  help: 'Keyboard shortcuts', apk: 'Android download', studio: 'Screenplay studio'
};
let toastTimer;
export function notice(text, duration = 3200) {
  ui.toast = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast = '', duration);
}
export function openPanel(key = '') {
  ui.menu = '';
  if (['beats', 'revisions'].includes(key) && prefs.tier === 'Standard') {
    ui.menu = 'role';
    return notice('Switch to Pro for free to use this tool.');
  }
  if (key === 'inspector' && prefs.tier !== 'Admin') return;
  ui.drawer = key;
}
export function changeMode(mode) {
  openPanel();
  ui.focus = mode==='prompt' && prefs.preset==='Live Stage';
  ui.mode = mode;
  ui.playing = mode === 'prompt';
}
