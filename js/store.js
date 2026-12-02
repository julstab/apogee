// Données de la cave : enregistrement dans le navigateur (IndexedDB), index, modifications, fusion entre appareils.
// Même mécanique que l'appli des comptes : chaque enregistrement porte sa date de modification (mod),
// une suppression est une « pierre tombale » { id, del: true } pour que la fusion la propage.

export const COLLECTIONS = ['wines', 'moves'];

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
export function newId(len = 10) {
  let s = '';
  for (const b of crypto.getRandomValues(new Uint8Array(len))) s += ALPHABET[b % 36];
  return s;
}

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function emptyData() {
  return { format: 'cave', version: 1, dsid: newId(), created: new Date().toISOString(), wines: [], moves: [] };
}

// ---------- IndexedDB (clé/valeur) ----------
let dbPromise;
function idb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('cave', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
async function kvGet(key) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('kv').objectStore('kv').get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function kvSet(key, value) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- État ----------
export let data = null;
// seq : compteur des modifications locales ; sent : dernier seq envoyé sur le Drive ;
// replace : un import a remplacé les données, le Drive doit être écrasé.
export let syncState = { seq: 0, sent: 0 };
export const idx = { wine: new Map(), movesByWine: new Map(), moves: [] };

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); }
function emit(kind) { for (const fn of listeners) fn(kind); }

export async function load() {
  data = (await kvGet('data')) ?? null;
  syncState = (await kvGet('sync')) ?? { seq: 0, sent: 0 };
  reindex();
}
export const saveSyncState = () => kvSet('sync', syncState);
export const isDirty = () => syncState.seq !== syncState.sent || !!syncState.replace;

function reindex() {
  idx.wine = new Map(); idx.movesByWine = new Map(); idx.moves = [];
  if (!data) return;
  for (const w of data.wines) if (!w.del) idx.wine.set(w.id, w);
  for (const m of data.moves) {
    if (m.del) continue;
    idx.moves.push(m);
    let list = idx.movesByWine.get(m.wine);
    if (!list) idx.movesByWine.set(m.wine, (list = []));
    list.push(m);
  }
  const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.mod ?? '').localeCompare(a.mod ?? ''));
  idx.moves.sort(byDate);
  for (const list of idx.movesByWine.values()) list.sort(byDate);
}

// ---------- Modifications ----------
async function commit(kind) {
  reindex();
  if (kind === 'local') syncState.seq++;
  await kvSet('data', data);
  await saveSyncState();
  emit(kind);
}

export const upsert = (coll, rec) => upsertMany([[coll, rec]]);

// Plusieurs enregistrements en une seule écriture : items = [[collection, enregistrement], …].
export async function upsertMany(items) {
  data ??= emptyData();
  const mod = new Date().toISOString();
  for (const [coll, rec] of items) {
    rec.mod = mod;
    const arr = data[coll];
    const i = arr.findIndex(r => r.id === rec.id);
    if (i >= 0) arr[i] = rec; else arr.push(rec);
  }
  await commit('local');
}

export async function remove(coll, id) {
  const arr = data[coll];
  const i = arr.findIndex(r => r.id === id);
  if (i < 0) return;
  arr[i] = { id, del: true, mod: new Date().toISOString() };
  await commit('local');
}

// Import : remplace tout, y compris le fichier du Drive à la prochaine synchro.
export async function replaceAll(newData) {
  data = newData;
  syncState.replace = true;
  syncState.seq++;
  await commit('replace');
}

// Données reçues du Drive : fusion si même jeu de données, sinon elles remplacent les locales.
export async function applyRemote(remote) {
  const same = !!data && remote.dsid === data.dsid;
  data = same ? merge(data, remote) : remote;
  await commit('remote');
  return same;
}

// Pour chaque enregistrement, la version modifiée le plus récemment gagne.
export function merge(local, remote) {
  const out = { ...remote };
  for (const c of COLLECTIONS) {
    const byId = new Map();
    for (const r of remote[c] ?? []) byId.set(r.id, r);
    for (const r of local[c] ?? []) {
      const o = byId.get(r.id);
      if (!o || (r.mod ?? '') > (o.mod ?? '')) byId.set(r.id, r);
    }
    out[c] = [...byId.values()];
  }
  return out;
}
