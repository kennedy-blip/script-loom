import sample from '../../assets/night.fountain?raw';
import { prefs, ui, notice, openPanel, changeMode } from '../studio.svelte.js';
import * as vault from '../db/vault.js';
import { clock } from '../db/crdt.js';
import { analyze } from './analyze.js';

const uuid = () => crypto.randomUUID();
const stamp = clock(uuid());
const bare = () => ({ id:uuid(), title:'Untitled screenplay', author:'', source:'', contact:'', copyright:'', raw:'',
  color:'White', modified:Date.now(), prefix:'', deleted:[], revisionHistory:[], sample:false });
const example = () => ({ ...bare(), title:'Night of the Living Dead', author:'George A. Romero & John A. Russo',
  source:'1968 film · Cemetery and farmhouse excerpt', copyright:'Public domain film · Fountain transcription',
  raw:sample.trimEnd(), sample:true });
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const recordDelta = (prev, rows) => {
  const old = new Map(prev.map(r=>[r.id,r]));
  const writes = rows.filter(row=>{
    const existing = old.get(row.id);
    old.delete(row.id);
    return !existing || !equal(existing,row);
  });
  return { writes, deletes:[...old.keys()] };
};
function storageError() {
  ui.saved = 'Not saved';
  notice('Local storage unavailable. Export a copy before closing.', 5000);
}

class Project {
  record = $state.raw(bare());
  plan = $state.raw(analyze(''));
  scenes = $state.raw([]);
  characters = $state.raw([]);
  revisions = $state.raw([]);
  cursor = $state(0);
  jump = $state.raw(null);
  suggested = $state.raw(null);
  history = $state.raw([]);
  future = $state.raw([]);
  version = 0;
  #pending = 0;
  #committed = 0;
  #worker;
  #busy=false;
  #queued;
  #storage = true;
  #backup = new Map();
  #order;
  #notify = () => {};

  get raw() { return this.record.raw; }
  get id() { return this.record.id; }
  get activeRevision() { return this.revisions.find(r=>r.color===this.record.color); }

  // pagehide can abort pending IndexedDB transactions (e.g. a hard reload
  // during a paste). Only journal the latest uncommitted edit in this tab.
  checkpoint = () => {
    if (this.#committed===this.#pending || !ui.ready) return;
    try { sessionStorage.setItem('loom.pending', JSON.stringify(this.snapshot())); }
    catch { /* IndexedDB is the primary copy */ }
  };
  async boot() {
    let data, recover;
    try {
      recover=JSON.parse(sessionStorage.getItem('loom.pending'));
      sessionStorage.removeItem('loom.pending');
    } catch { /* storage disabled */ }
    try {
      const settings = await vault.setting('preferences');
      if (settings) Object.assign(prefs, settings);
      const list = await vault.library();
      const previous = list.find(r=>r.id===(recover?.id||prefs.lastId)) ?? list[0];
      if (previous) data = await vault.load(previous.id);
    } catch { this.#storage = false; storageError(); }
    if (recover && (data?.id!==recover.id || recover.modified>=data.modified)) this.activate(recover);
    else this.activate(data || example(), !data);
    ui.ready = true;
  }
  activate(data, save = true) {
    const { scenes=[], characters=[], revisions=[], ...record } = data;
    this.version++;
    this.record = record;
    this.scenes = scenes;
    this.characters = characters;
    this.revisions = revisions;
    this.history = []; this.future = [];
    this.#order = null;
    this.suggested = null;
    stamp(record.clock);
    for (const scene of scenes) if(scene.clock) stamp(scene.clock);
    // A reload may happen after the durable text write but before the
    // worker's index transaction. Repair that version before it can sync.
    this.#index(analyze(record.raw), !record.indexPending || save);
    this.cursor = this.scenes[0] ? this.scenes[0].start + this.plan.source[this.scenes[0].line].length : 0;
    ui.page = 1;
    prefs.lastId = record.id;
    ui.saved = this.#storage ? 'Saved locally' : 'Not saved';
    if (save) this.#save({ scenes:this.scenes, characters:this.characters, revisions:this.revisions });
  }
  async list() { return this.#storage ? vault.library() : [...this.#backup.values()]; }
  async load(id) {
    const data = this.#storage ? await vault.load(id) : this.#backup.get(id);
    if (!data) return notice('This script could not be opened.');
    this.activate(data, false);
    changeMode('write');
  }
  receive(snapshot) {
    const pos=this.cursor;
    this.activate(snapshot,false);
    this.seek(Math.min(this.raw.length,pos),false);
  }
  async remove(id) {
    this.#notify(id,true);
    if (this.#storage) await vault.remove(id);
    this.#backup.delete(id);
    if (id === this.id) {
      const others = await this.list();
      if (others.length) await this.load(others[0].id);
      else this.create();
    }
    notice('Screenplay deleted.');
  }
  create = (raw = '', fields = {}) => {
    if (typeof raw !== 'string') raw = '';
    this.activate({ ...bare(), ...fields, raw });
    changeMode('write');
  };
  sample() { this.activate(example()); changeMode('write'); }
  snapshot() { return { ...this.record, scenes:this.scenes, characters:this.characters, revisions:this.revisions }; }
  onSave(fn) { this.#notify = fn; }
  #save(delta = {}) {
    this.record = { ...this.record, modified: Date.now(), clock:stamp(), revisionHistory:this.revisions.map(r=>r.id) };
    this.#backup.set(this.id, this.snapshot());
    if (!this.#storage) return;
    const seq = ++this.#pending;
    const started=performance.now();
    vault.save(this.record, delta).then(()=>{
      if (seq === this.#pending) {
        this.#committed=seq;
        ui.saved = 'Saved locally';
        ui.saveMs=performance.now()-started;
      }
    }).catch(storageError);
    this.#notify(this.id);
  }
  #index(result, initial = false) {
    const old = this.scenes, cast = this.characters, scriptId = this.id;
    const previousRows = new Map(old.map(s => [s.id,s]));
    const available = new Map(previousRows);
    // Match headings before falling back to position. Inserting a scene must
    // not transfer the beat and identity of the following scene to the new one.
    const mapped = result.scenes.map((s,i) => {
      const previous = this.#order?.[i] ?? (old[i]?.heading===s.heading && available.has(old[i].id) ? old[i]
        : old.find(row=>row.heading===s.heading && available.has(row.id)));
      if (previous) available.delete(previous.id);
      return previous;
    });
    this.#order = null;
    const scenes = result.scenes.map((s,i)=>{
      const prev = mapped[i] ?? available.get(old[i]?.id);
      if (prev) available.delete(prev.id);
      const row = { ...s, id:prev?.id ?? uuid(), scriptId, beat:prev?.beat ?? '',
        synopsis:s.synopsis || prev?.synopsis || '', clock:prev?.clock };
      const current=previousRows.get(row.id);
      row.clock=(!current || row.chunk!==current.chunk || row.order!==current.order || row.beat!==current.beat)
        ? stamp() : current.clock;
      return row;
    });
    const byName = new Map(cast.map(c => [c.name,c]));
    const characters = result.characters.map((ch,i)=>{
      const prev = byName.get(ch.name);
      return { voice:'', pitch:[1,.88,1.14,.96][i%4], rate:1, pan:i%2===0 ? -.28 : .28,
        ...prev, ...ch, scriptId, id:prev?.id ?? uuid() };
    });
    const liveIds=new Set(scenes.map(s=>s.id));
    const deleted = this.record.deleted.filter(row=>!liveIds.has(row.id)).concat([...available.keys()].map(id=>({ id, deleted:true, clock:stamp() })));
    this.plan = result;
    this.scenes = scenes;
    this.characters = characters;
    this.record = { ...this.record, prefix:result.prefix, deleted, indexPending:false };
    if (initial) return;
    const sc = recordDelta(old,scenes), ca = recordDelta(cast,characters);
    if (sc.writes.length || ca.writes.length || sc.deletes.length || ca.deletes.length) {
      this.#save({ scenes:sc.writes, characters:ca.writes, removed:{ scenes:sc.deletes, characters:ca.deletes } });
    } else this.#save();
  }
  // Keep one browser-native edit history across page breaks, not one per row.
  #state() { return { raw:this.raw, pos:this.cursor, pending:this.suggested, scenes:this.scenes }; }
  edit(raw, pos, pending = null, remember = true) {
    if (remember && raw !== this.raw) {
      this.history = [...this.history.slice(-99), this.#state()];
      this.future = [];
    }
    this.record = { ...this.record, raw };
    this.cursor = Math.max(0, Math.min(raw.length, pos));
    this.suggested = pending;
    const version = ++this.version;
    ui.typing = performance.now();
    if (!ui.drawer && raw.length > 40000 && typeof Worker !== 'undefined') {
      if (!this.#worker) {
        this.#worker = new Worker(new URL('./parser.worker.js', import.meta.url), {type:'module'});
        this.#worker.onmessage = ({data})=>{
          const next=this.#queued;
          this.#queued=null;
          if (next && next.version===this.version) return this.#worker.postMessage(next);
          this.#busy=false;
          if (data.version===this.version) { ui.workerMs=data.elapsed;this.#index(data.result); }
        };
        this.#worker.onerror = () => {
          this.#worker?.terminate();this.#worker=this.#queued=null;this.#busy=false;
          this.#index(analyze(this.raw,this.suggested));
        };
      }
      this.record={...this.record,indexPending:true};
      this.#save(); // durable text first, derived rows follow the worker
      // A burst of edits may outpace structured cloning. Retain just one
      // pending pass, so the next render always analyzes the newest draft.
      const job={version,raw,pending};
      if (this.#busy) this.#queued=job;
      else { this.#busy=true;this.#worker.postMessage(job); }
    } else this.#index(analyze(raw, pending));
  }
  undo(redo = false) {
    const from = redo ? this.future : this.history;
    if (!from.length) return;
    if (redo) { this.history = [...this.history, this.#state()]; this.future = from.slice(0,-1); }
    else { this.future = [...this.future, this.#state()]; this.history = from.slice(0,-1); }
    const { raw,pos,pending,scenes } = from.at(-1);
    this.#order = scenes;
    this.edit(raw,pos,pending,false);
    this.seek(pos);
  }
  seek(pos, center = true) { this.cursor=pos; this.jump={pos,center,id:this.id}; }
  navigate(s) {
    changeMode('write');
    this.seek(s.start + this.plan.source[s.line].length);
  }
  reorder(from, to) {
    if (from===to || to<0 || to>=this.scenes.length) return;
    const order = [...this.scenes];
    order.splice(to, 0, order.splice(from,1)[0]);
    this.#order = order;
    const raw = this.plan.prefix + order.map(s=>s.chunk.trimEnd()).join('\n\n');
    this.edit(raw, this.plan.prefix.length);
    this.seek(this.plan.prefix.length);
  }
  update(fields) { this.record = { ...this.record, ...fields }; this.#save(); }
  setScene(id, fields) {
    this.scenes = this.scenes.map(s=>s.id===id ? {...s, ...fields, clock:stamp()} : s);
    this.#save({ scenes:this.scenes.filter(s=>s.id===id) });
  }
  setVoice(id, fields) {
    this.characters = this.characters.map(c=>c.id===id ? {...c,...fields,clock:stamp()} : c);
    this.#save({ characters:this.characters.filter(c=>c.id===id) });
  }
  setRevision(color) {
    const snapshot = { id:uuid(), scriptId:this.id, color, timestamp:Date.now(), author:this.record.author,
      raw:this.raw, pages:this.plan.pages };
    this.revisions = [snapshot,...this.revisions];
    this.record = {...this.record, color};
    this.#save({ revisions:[snapshot] });
  }
  restore(rev) {
    this.edit(rev.raw,0);
    this.seek(0);
    openPanel();
    notice('Snapshot restored. Undo to go back.');
  }
}
export const project = new Project();
export function savePreferences(data) {
  vault.setSetting('preferences',data).catch(storageError);
}
