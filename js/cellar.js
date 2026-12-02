// Logique de la cave : vins, maturité, recherche, mouvements (entrées / sorties), import et export CSV.
import * as store from './store.js';

export const COLORS = { rouge: 'Rouge', blanc: 'Blanc', rose: 'Rosé' };
export const REASONS = { bu: 'Bue', offert: 'Offerte', ajout: 'Ajout', correction: 'Correction', autre: 'Sortie' };
export const thisYear = () => new Date().getFullYear();

export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------- Vins ----------
export const wines = () => [...store.idx.wine.values()];
export const inCellar = () => wines().filter(w => w.qty > 0);
export const getWine = id => store.idx.wine.get(id);

export const vintageLabel = w => (w.vintage ? String(w.vintage) : 'NM');
export const nameLabel = w => `${w.appellation}${w.cuvee ? ` « ${w.cuvee} »` : ''}`;
export const fullLabel = w => `${w.producer} — ${nameLabel(w)} ${vintageLabel(w)}`;
export const colorLabel = w => `${COLORS[w.color] ?? w.color}${w.style ? ` ${w.style}` : ''}`;
export function sizeLabel(cl) {
  const n = Number(cl) || 75;
  const txt = `${String(n).replace('.', ',')} cl`;
  return n === 150 ? `${txt} (magnum)` : n === 37.5 ? `${txt} (demi)` : n === 62 ? `${txt} (clavelin)` : txt;
}

// Période de garde à partir d'un texte libre : « 2024 - 2027 », « 2022 - 2050+ », « À boire (2026) », « À boire ».
export function parseWindow(text) {
  const t = String(text ?? '');
  const range = t.match(/((?:19|20)\d{2})\s*[-–à]+\s*((?:19|20)\d{2})/);
  if (range) return { from: +range[1], to: +range[2] };
  const one = t.match(/\b((?:19|20)\d{2})\b/);
  if (one) return /boire/i.test(t) ? { from: null, to: +one[1] } : { from: +one[1], to: +one[1] };
  return { from: null, to: null };
}

export const windowLabel = w => (w.from && w.to ? `${w.from} – ${w.to}` : w.to ? `jusqu'en ${w.to}` : w.from ? `dès ${w.from}` : 'À boire');

// Maturité : urgent (période finie, finit cette année ou « À boire »), peak (à point), young (à garder).
export const MATURITY = {
  urgent: { label: 'À boire en priorité', short: 'Priorité', rank: 0 },
  peak: { label: 'À point', short: 'À point', rank: 1 },
  young: { label: 'À garder', short: 'À garder', rank: 2 },
};
export function maturity(w, y = thisYear()) {
  if (w.from && w.from > y) return 'young';
  if (!w.to || w.to <= y) return 'urgent';
  return 'peak';
}
export function maturityNote(w, y = thisYear()) {
  const m = maturity(w, y);
  if (m === 'young') return `à ouvrir dès ${w.from}`;
  if (m === 'peak') return `à boire d'ici ${w.to}`;
  if (w.to && w.to < y) return `période idéale finie en ${w.to}`;
  return 'à boire maintenant';
}

// Ordre « à ouvrir d'abord » : maturité, puis fin de période la plus proche, puis le plus vieux millésime.
export function byPriority(a, b) {
  const y = thisYear();
  const r = MATURITY[maturity(a, y)].rank - MATURITY[maturity(b, y)].rank;
  if (r) return r;
  const ta = a.to ?? y, tb = b.to ?? y;
  if (ta !== tb) return ta - tb;
  return (a.vintage ?? 9999) - (b.vintage ?? 9999);
}

export function search(list, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter(w => {
    const text = norm(`${w.producer} ${w.appellation} ${w.cuvee ?? ''} ${w.region} ${COLORS[w.color]} ${w.style ?? ''} ${w.vintage ?? ''} ${w.grapes ?? ''} ${w.pairing ?? ''}`);
    return words.every(x => text.includes(x));
  });
}

export function groupBy(list, key) {
  const map = new Map();
  for (const w of list) {
    const k = typeof key === 'function' ? key(w) : w[key];
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(w);
  }
  return map;
}

export function stats(list = inCellar()) {
  const bottles = list.reduce((s, w) => s + w.qty, 0);
  const count = f => list.filter(f).reduce((s, w) => s + w.qty, 0);
  return {
    cuvees: list.length, bottles,
    color: { rouge: count(w => w.color === 'rouge'), blanc: count(w => w.color === 'blanc'), rose: count(w => w.color === 'rose') },
    maturity: { urgent: count(w => maturity(w) === 'urgent'), peak: count(w => maturity(w) === 'peak'), young: count(w => maturity(w) === 'young') },
    // Valeur des bouteilles en cave (vins qui ont une valeur) et nombre de vins encore sans valeur.
    value: list.reduce((s, w) => s + (w.value ?? 0) * w.qty, 0), unvalued: list.filter(w => w.value == null).length,
  };
}

// Ligne de description d'un vin, pour Gemini.
export function promptLine(w) {
  return [
    w.id, colorLabel(w), w.region, w.producer, nameLabel(w), vintageLabel(w), sizeLabel(w.size), `${w.qty} bout.`,
    `garde ${windowLabel(w)}`, MATURITY[maturity(w)].label, w.grapes || '?', w.pairing || '', w.notes || '',
  ].join(' | ');
}

// Ligne courte d'un vin, pour l'estimation de sa valeur par Gemini.
export const valueLine = w => [w.id, colorLabel(w), w.region, w.producer, nameLabel(w), vintageLabel(w), sizeLabel(w.size)].join(' | ');

// Vin déjà en cave (ou sorti) qui correspond : même producteur, même appellation, même millésime.
export function findSame(draft) {
  const p = norm(draft.producer), a = norm(draft.appellation), c = norm(draft.cuvee);
  return wines().find(w => norm(w.producer) === p && norm(w.appellation) === a && (w.vintage ?? null) === (draft.vintage ?? null)
    && (!c || !w.cuvee || norm(w.cuvee) === c));
}

// ---------- Modifications ----------
const move = (w, qty, reason, date, note) => ({
  id: store.newId(), wine: w.id, label: fullLabel(w), date: date || store.todayStr(), qty, reason, ...(note ? { note } : {}),
});

// Sortie (qty négative) ou entrée (positive) de bouteilles d'un vin existant.
export async function changeQty(id, delta, reason, date, note) {
  const w = getWine(id);
  if (!w || !delta) return;
  const qty = Math.max(0, w.qty + delta);
  const real = qty - w.qty;
  if (!real) return;
  await store.upsertMany([['wines', { ...w, qty }], ['moves', move(w, real, reason, date, note)]]);
}

export async function saveWine(fields, { reason = 'ajout' } = {}) {
  const old = fields.id ? getWine(fields.id) : null;
  const w = { ...old, ...fields, id: old?.id ?? store.newId(), added: old?.added ?? store.todayStr() };
  const items = [['wines', w]];
  const delta = w.qty - (old?.qty ?? 0);
  if (delta) items.push(['moves', move(w, delta, old ? 'correction' : reason)]);
  await store.upsertMany(items);
  return w;
}

export async function deleteWine(id) {
  await store.remove('wines', id);
}

// ---------- CSV ----------
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const sep = (text.split('\n')[0].match(/;/g)?.length ?? 0) >= (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim())) rows.push(row);
  return rows;
}

// « Juliénas « Les Mouilles » (Bio) » → appellation, cuvée, bio, remarque.
function splitName(text) {
  let s = String(text ?? '').trim(), cuvee = null, bio = false;
  const notes = [];
  s = s.replace(/«\s*(.+?)\s*»/, (_, c) => { cuvee = c; return ''; });
  s = s.replace(/\(([^)]*)\)/g, (_, inner) => {
    if (/^bio$/i.test(inner.trim())) bio = true;
    else if (!/^(rouge|blanc|ros[ée])$/i.test(inner.trim())) notes.push(inner.trim());
    return '';
  });
  return { appellation: s.replace(/\s+/g, ' ').trim(), cuvee, bio, note: notes.join(', ') };
}

const COL = {
  color: ['couleur'], region: ['region', 'région'], producer: ['domaine / producteur', 'domaine', 'producteur'],
  name: ['appellation / cuvee', 'appellation / cuvée', 'appellation'], vintage: ['millesime', 'millésime'],
  size: ['format', 'contenance'], qty: ['quantite', 'quantité', 'qte', 'qté'], grapes: ['cepages', 'cépages'],
  window: ['apogee / garde', 'apogée / garde', 'garde'], pairing: ['accords mets & vins', 'accords'],
  value: ['valeur (€ / bouteille)', 'valeur'],
};

export function winesFromCsv(text) {
  const [head, ...rows] = parseCsv(text);
  const h = head.map(norm);
  const col = k => h.findIndex(x => COL[k].map(norm).includes(x));
  const at = Object.fromEntries(Object.keys(COL).map(k => [k, col(k)]));
  if (at.producer < 0 || at.name < 0) throw new Error('Colonnes « Domaine / Producteur » et « Appellation / Cuvée » introuvables.');
  return rows.map(r => {
    const get = k => (at[k] >= 0 ? (r[at[k]] ?? '').trim() : '');
    const c = get('color');
    const color = /ros/i.test(c) ? 'rose' : /blanc/i.test(c) ? 'blanc' : 'rouge';
    const style = c.match(/\(([^)]+)\)/)?.[1]?.trim() ?? null;
    const { appellation, cuvee, bio, note } = splitName(get('name'));
    const win = parseWindow(get('window'));
    return {
      id: store.newId(), color, style, region: get('region') || 'Autre', producer: get('producer'), appellation, cuvee, bio,
      vintage: parseInt(get('vintage'), 10) || null, size: parseFloat(get('size').replace(',', '.')) || 75,
      qty: parseInt(get('qty'), 10) || 0, grapes: get('grapes'), from: win.from, to: win.to, drink: get('window'),
      pairing: get('pairing'), notes: note,
      value: Math.round(parseFloat(get('value').replace(',', '.'))) || null,
    };
  }).filter(w => w.producer && w.appellation);
}

export async function importCsv(text) {
  const list = winesFromCsv(text);
  if (!list.length) throw new Error('Aucun vin trouvé dans ce fichier.');
  await store.replaceAll({ ...store.emptyData(), wines: list.map(w => ({ ...w, mod: new Date().toISOString() })) });
  return list.length;
}

// Sauvegarde complète (même format que le fichier du Drive, photos comprises).
export async function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Fichier illisible.'); }
  if (data?.format !== 'cave' || !Array.isArray(data.wines)) throw new Error("Ce fichier n'est pas une sauvegarde de cave.");
  await store.replaceAll({ ...store.emptyData(), ...data, moves: data.moves ?? [] });
  return data.wines.filter(w => !w.del).length;
}

export function exportCsv() {
  const cell = v => (/[;"\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
  const head = ['Couleur', 'Région', 'Domaine / Producteur', 'Appellation / Cuvée', 'Millésime', 'Format', 'Quantité', 'Cépages', 'Apogée / Garde', 'Accords mets & vins', 'Remarques', 'Valeur (€ / bouteille)'];
  const lines = inCellar().sort((a, b) => a.region.localeCompare(b.region) || a.appellation.localeCompare(b.appellation)).map(w => [
    `${COLORS[w.color]}${w.style ? ` (${w.style})` : ''}`, w.region, w.producer, `${nameLabel(w)}${w.bio ? ' (Bio)' : ''}`,
    vintageLabel(w).replace('NM', 'N.V.'), `${String(w.size).replace('.', ',')} cl`, w.qty, w.grapes, windowLabel(w), w.pairing, w.notes, w.value,
  ].map(cell).join(';'));
  return `﻿${[head.join(';'), ...lines].join('\r\n')}\r\n`;
}
