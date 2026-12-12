const names = ['screenplays', 'scenes', 'characters', 'revisions', 'settings'];
const related = names.slice(1, 4);
let connection;

export function openVault() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('ScriptLoom', 1);
    request.onupgradeneeded = () => {
      for (const name of names) {
        const table = request.result.createObjectStore(name, { keyPath: name === 'settings' ? 'key' : 'id' });
        if (related.includes(name)) table.createIndex('scriptId', 'scriptId');
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); connection = null; };
      resolve(request.result);
    };
  });
  return connection;
}
const read = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function write(tables, run, defer = false) {
  const db = await openVault();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(tables, 'readwrite', { durability:'relaxed' });
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    try { run(table => tx.objectStore(table)); if (!defer) tx.commit?.(); }
    catch (error) { tx.abort(); reject(error); }
  });
}
export async function setting(key) {
  const db = await openVault();
  return (await read(db.transaction('settings').objectStore('settings').get(key)))?.value;
}
export function setSetting(key, value) {
  return write(['settings'], store => store('settings').put({ key, value }));
}
export async function library() {
  const db = await openVault();
  const all = await read(db.transaction('screenplays').objectStore('screenplays').getAll());
  return all.sort((a,b) => b.modified - a.modified);
}
export async function load(id) {
  const db = await openVault();
  const tx = db.transaction(names.slice(0,4));
  const [record, scenes, characters, revisions] = await Promise.all([
    read(tx.objectStore('screenplays').get(id)),
    ...related.map(name => read(tx.objectStore(name).index('scriptId').getAll(id)))
  ]);
  if (!record) return null;
  return { ...record, scenes: scenes.sort((a,b)=>a.order-b.order), characters, revisions: revisions.sort((a,b)=>b.timestamp-a.timestamp) };
}
// Text, derived tables and snapshots are committed together. Callers pass
// only changed rows; an older transaction cannot finish after a newer one.
export function save(record, delta = {}) {
  return write(names.slice(0,4), store => {
    store('screenplays').put(record);
    for (const table of related) {
      for (const row of delta[table] || []) store(table).put(row);
      for (const id of delta.removed?.[table] || []) store(table).delete(id);
    }
  });
}
export function remove(id) {
  return write(names.slice(0,4), store => {
    store('screenplays').delete(id);
    for (const table of related) {
      const tableStore = store(table);
      const keys = tableStore.index('scriptId').getAllKeys(id);
      keys.onsuccess = () => { for (const key of keys.result) tableStore.delete(key); };
    }
  }, true);
}
