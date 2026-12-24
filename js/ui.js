// Écrans de l'appli : liste de la cave, fiche d'un vin, saisie, ajout par photo, sommelier, journal, réglages.
// app.js fournit l'accueil (cfg.home), la carte de vin (cfg.card) et le logo.
import * as store from './store.js';
import * as drive from './drive.js';
import * as cellar from './cellar.js';
import * as gemini from './gemini.js';
import * as somm from './sommelier.js';
import { bottleSvg } from './bottle.js';

export { store, cellar, bottleSvg };

let cfg = null;
const view = () => document.getElementById('view');
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const go = hash => { location.hash = hash; };
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
export const bottlesLabel = n => plural(n, 'bouteille');

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  home: svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>'),
  rack: svg('<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 12h17M12 4v16"/><circle cx="7.8" cy="8" r="1.6"/><circle cx="16.2" cy="16" r="1.6"/>'),
  glass: svg('<path d="M7 3h10l-.6 5.2A4.4 4.4 0 0 1 12 12a4.4 4.4 0 0 1-4.4-3.8z"/><path d="M12 12v8M8.5 20.5h7"/>'),
  book: svg('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 7.5h6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  camera: svg('<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-9 8.5"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  send: svg('<path d="M5 12h13M13 6l6 6-6 6"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
  trash: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  sparkle: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'),
  out: svg('<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};

// ---------- Petits composants ----------
export function maturityChip(w) {
  const m = cellar.maturity(w);
  return `<span class="chip mat-${m}" title="${esc(cellar.maturityNote(w))}">${cellar.MATURITY[m].short}</span>`;
}

// Photo de l'étiquette (touchée : elle s'agrandit), sinon la bouteille dessinée.
export function visual(w, h = 120) {
  return w.photo
    ? `<button class="label-photo" type="button" data-zoom aria-label="Agrandir l'étiquette"><img src="${w.photo}" alt="Étiquette ${esc(cellar.fullLabel(w))}" style="max-height:${h}px"></button>`
    : bottleSvg(w, { h });
}

// Photo en plein écran ; un toucher ou Échap la referme.
function zoomPhoto(w) {
  const box = document.createElement('div');
  box.className = 'zoom';
  box.innerHTML = `<figure><img src="${w.photo}" alt="Étiquette ${esc(cellar.fullLabel(w))}"><figcaption>${esc(cellar.fullLabel(w))}</figcaption></figure>
  <button class="icon-btn" type="button" aria-label="Fermer">${ICONS.close}</button>`;
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  box.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.append(box);
}

// Ligne de vin par défaut (app.js peut fournir la sienne avec cfg.card).
export function wineRow(w) {
  return `<a class="wine-row${w.qty ? '' : ' gone'}" href="#/vin/${w.id}">
  <span class="wr-bottle">${bottleSvg(w, { h: 54, label: false })}</span>
  <span class="wr-main"><span class="wr-title">${esc(w.producer)}</span>
  <span class="wr-sub">${esc(cellar.nameLabel(w))} · <b>${cellar.vintageLabel(w)}</b></span>
  <span class="wr-meta">${esc(w.region)} · ${maturityChip(w)}</span></span>
  <span class="wr-qty" aria-label="${bottlesLabel(w.qty)}">${w.qty}</span></a>`;
}
const card = (w, opts) => (cfg.card ?? wineRow)(w, opts);

// Frise de la période de garde, avec l'année en cours.
export function windowBar(w) {
  const y = cellar.thisYear();
  const from = w.from ?? Math.min(y, w.to ?? y), to = w.to ?? Math.max(y, w.from ?? y);
  const lo = Math.min(from, y, w.vintage ?? from) - 1, hi = Math.max(to, y) + 1;
  const pct = v => ((v - lo) / (hi - lo)) * 100;
  return `<div class="wbar" role="img" aria-label="Garde ${esc(cellar.windowLabel(w))}, nous sommes en ${y}">
  <div class="wbar-track"><span class="wbar-range mat-${cellar.maturity(w)}" style="left:${pct(from)}%;width:${Math.max(2, pct(to + 1) - pct(from))}%"></span>
  <span class="wbar-now" style="left:${pct(y + 0.5)}%"><i>${y}</i></span></div>
  <div class="wbar-scale"><span>${lo}</span><span>${hi}</span></div></div>`;
}

export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

// Feuille modale en bas de l'écran. Renvoie l'élément ; close() la ferme.
export function sheet(html, { onClose } = {}) {
  closeSheet();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="icon-btn sheet-x" type="button" aria-label="Fermer">${ICONS.close}</button>${html}</div>`;
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('.sheet-x,[data-close]')) closeSheet(); });
  wrap._onClose = onClose;
  return wrap;
}
export function closeSheet() {
  const w = document.querySelector('.sheet-wrap');
  if (!w) return;
  w._onClose?.();
  w.remove();
}

// Markdown simple des réponses du sommelier : paragraphes, listes, gras, italique, petits tableaux.
function inline(s) {
  return s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])[*_](?!\s)(.+?)[*_](?=[\s).,;:!?]|$)/g, '$1<em>$2</em>').replace(/`(.+?)`/g, '<code>$1</code>');
}
export function md(text) {
  const out = [];
  let list = null, table = null;
  const flush = () => {
    if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; }
    if (table) {
      const rows = table.filter(r => !/^\|?\s*:?-{2,}/.test(r));
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
      out.push(`<table>${rows.map((r, i) => `<tr>${cells(r).map(c => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`);
      table = null;
    }
  };
  for (const raw of esc(text).split('\n')) {
    const line = raw.trimEnd();
    let m;
    if (/^\s*\|.*\|\s*$/.test(line)) { if (list) flush(); (table ??= []).push(line.trim()); continue; }
    if (table) flush();
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { if (list?.tag !== 'ul') { flush(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { if (list?.tag !== 'ol') { flush(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    flush();
    if ((m = line.match(/^#{1,4}\s+(.*)/))) out.push(`<p class="md-h">${inline(m[1])}</p>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('');
}

// Dictée (Chrome, Android) : remplit le champ au fil de la voix.
export function dictate(btn, input, onEnd) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.hidden = true; return; }
  let rec = null;
  btn.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = 'fr-FR';
    rec.interimResults = true;
    const before = input.value ? `${input.value} ` : '';
    rec.onresult = e => { input.value = before + [...e.results].map(r => r[0].transcript).join(''); input.dispatchEvent(new Event('input')); };
    rec.onend = () => { rec = null; btn.classList.remove('rec'); onEnd?.(); };
    rec.onerror = () => { rec = null; btn.classList.remove('rec'); };
    btn.classList.add('rec');
    rec.start();
  });
}

const fileToDataUrl = async (file, max = 420) => {
  const blob = await gemini.shrink(file, max, 0.78);
  return `data:image/jpeg;base64,${await gemini.toBase64(blob)}`;
};

// ---------- Sorties et entrées ----------
export function openOut(id, { reason = 'bu', qty = 1, date, onDone } = {}) {
  const w = cellar.getWine(id);
  if (!w || !w.qty) return;
  const s = sheet(`<h3>Sortir une bouteille</h3>
  <p class="sheet-wine">${esc(cellar.fullLabel(w))} · ${bottlesLabel(w.qty)} en cave</p>
  <div class="seg" role="radiogroup">
    ${['bu', 'offert', 'autre'].map(r => `<label><input type="radio" name="reason" value="${r}"${r === reason ? ' checked' : ''}><span>${{ bu: 'Bue', offert: 'Offerte', autre: 'Autre' }[r]}</span></label>`).join('')}
  </div>
  <div class="row2">
    <label class="field"><span>Bouteilles</span>${stepper('qty', Math.min(qty, w.qty), 1, w.qty)}</label>
    <label class="field"><span>Date</span><input type="date" name="date" value="${date ?? store.todayStr()}"></label>
  </div>
  <label class="field"><span>Note (facultatif)</span><input name="note" placeholder="Avec quel plat, pour qui…"></label>
  <div class="actions"><button class="btn" data-close type="button">Annuler</button><button class="btn primary" id="out-ok" type="button">${ICONS.out} Sortir</button></div>`);
  wireSteppers(s);
  $('#out-ok', s).onclick = async () => {
    const q = Number($('[name=qty]', s).value);
    await cellar.changeQty(w.id, -q, $('[name=reason]:checked', s).value, $('[name=date]', s).value, $('[name=note]', s).value.trim());
    closeSheet();
    toast(`${q > 1 ? `${q} bouteilles sorties` : 'Bouteille sortie'} : ${w.producer}`);
    onDone ? onDone() : render();
  };
}

export function openIn(id, { qty = 1, onDone } = {}) {
  const w = cellar.getWine(id);
  if (!w) return;
  const s = sheet(`<h3>Ajouter des bouteilles</h3>
  <p class="sheet-wine">${esc(cellar.fullLabel(w))} · ${bottlesLabel(w.qty)} en cave</p>
  <div class="row2"><label class="field"><span>Bouteilles</span>${stepper('qty', qty, 1, 48)}</label>
  <label class="field"><span>Date</span><input type="date" name="date" value="${store.todayStr()}"></label></div>
  <div class="actions"><button class="btn" data-close type="button">Annuler</button><button class="btn primary" id="in-ok" type="button">${ICONS.plus} Ajouter</button></div>`);
  wireSteppers(s);
  $('#in-ok', s).onclick = async () => {
    const q = Number($('[name=qty]', s).value);
    await cellar.changeQty(w.id, q, 'ajout', $('[name=date]', s).value);
    closeSheet();
    toast(`${bottlesLabel(q)} ajoutée${q > 1 ? 's' : ''} : ${w.producer}`);
    onDone ? onDone() : render();
  };
}

export function openAdd() {
  sheet(`<h3>Ajouter un vin</h3>
  <div class="menu-list">
    <a href="#/photo" data-close class="menu-item">${ICONS.camera}<span><b>Par photo</b><small>Gemini lit l'étiquette et remplit la fiche</small></span></a>
    <a href="#/sommelier" data-close class="menu-item">${ICONS.mic}<span><b>En le disant au sommelier</b><small>« J'ai acheté 3 Brouilly 2022 »</small></span></a>
    <a href="#/ajouter" data-close class="menu-item">${ICONS.edit}<span><b>À la main</b><small>Remplir la fiche soi-même</small></span></a>
  </div>`);
}

function stepper(name, value, min, max) {
  return `<span class="stepper"><button type="button" data-step="-1" aria-label="Moins">${ICONS.minus}</button><input name="${name}" type="number" inputmode="numeric" value="${value}" min="${min}" max="${max}"><button type="button" data-step="1" aria-label="Plus">${ICONS.plus}</button></span>`;
}
function wireSteppers(root) {
  for (const st of $$('.stepper', root)) {
    const input = $('input', st);
    for (const b of $$('button', st)) b.onclick = () => {
      const v = Math.min(Number(input.max), Math.max(Number(input.min), Number(input.value || 0) + Number(b.dataset.step)));
      input.value = v;
      input.dispatchEvent(new Event('input'));
    };
  }
}

// ---------- Liste de la cave ----------
export const filters = { q: '', color: '', maturity: '', region: '', sort: 'priority', gone: false };

function filtered() {
  let list = filters.gone ? cellar.wines().filter(w => !w.qty) : cellar.inCellar();
  list = cellar.search(list, filters.q);
  if (filters.color) list = list.filter(w => w.color === filters.color);
  if (filters.maturity) list = list.filter(w => cellar.maturity(w) === filters.maturity);
  if (filters.region) list = list.filter(w => w.region === filters.region);
  const sorts = {
    priority: cellar.byPriority,
    region: (a, b) => a.region.localeCompare(b.region) || a.appellation.localeCompare(b.appellation) || (a.vintage ?? 0) - (b.vintage ?? 0),
    vintage: (a, b) => (a.vintage ?? 9999) - (b.vintage ?? 9999),
    name: (a, b) => a.producer.localeCompare(b.producer),
  };
  return list.sort(sorts[filters.sort] ?? sorts.priority);
}

function chipGroup(name, options, value) {
  return `<div class="chips-row" data-filter="${name}">${options.map(([v, label]) => `<button type="button" class="fchip${value === v ? ' on' : ''}" data-v="${v}">${label}</button>`).join('')}</div>`;
}

function renderList() {
  setTitle(filters.gone ? 'Vins sortis' : 'La cave');
  const regions = [...new Set(cellar.wines().map(w => w.region))].sort();
  view().innerHTML = `<section class="list-head">
    <div class="search"><span>${ICONS.search}</span><input id="q" type="search" placeholder="Domaine, appellation, cépage, plat…" value="${esc(filters.q)}" autocomplete="off"></div>
    ${chipGroup('color', [['', 'Toutes'], ['rouge', 'Rouges'], ['blanc', 'Blancs'], ['rose', 'Rosés']], filters.color)}
    ${chipGroup('maturity', [['', 'Toute maturité'], ['urgent', 'Priorité'], ['peak', 'À point'], ['young', 'À garder']], filters.maturity)}
    <div class="list-tools">
      <select id="region" aria-label="Région"><option value="">Toutes les régions</option>${regions.map(r => `<option${r === filters.region ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>
      <select id="sort" aria-label="Tri">${[['priority', 'À ouvrir d\'abord'], ['region', 'Par région'], ['vintage', 'Par millésime'], ['name', 'Par domaine']].map(([v, l]) => `<option value="${v}"${v === filters.sort ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button class="btn small" id="add" type="button">${ICONS.plus} Ajouter</button>
    </div>
  </section>
  <p id="count" class="muted count"></p>
  <section id="results" class="wine-list"></section>
  ${filters.gone ? '<p class="center"><button class="btn" id="back-cellar" type="button">Revenir à la cave</button></p>' : `<p class="center"><button class="btn ghost" id="gone" type="button">Voir les vins sortis</button></p>`}`;
  const draw = () => {
    const list = filtered();
    const bottles = list.reduce((s, w) => s + w.qty, 0);
    $('#count').textContent = filters.gone ? plural(list.length, 'vin') : `${plural(list.length, 'cuvée')} · ${bottlesLabel(bottles)}`;
    if (filters.sort === 'region') {
      $('#results').innerHTML = [...cellar.groupBy(list, 'region')].map(([r, ws]) => `<h3 class="group-title">${esc(r)} <small>${bottlesLabel(ws.reduce((s, w) => s + w.qty, 0))}</small></h3>${ws.map(card).join('')}`).join('');
    } else {
      $('#results').innerHTML = list.map(card).join('') || '<p class="empty">Aucun vin ne correspond.</p>';
    }
  };
  draw();
  $('#q').addEventListener('input', e => { filters.q = e.target.value; draw(); });
  for (const g of $$('[data-filter]')) g.addEventListener('click', e => {
    const b = e.target.closest('.fchip');
    if (!b) return;
    filters[g.dataset.filter] = b.dataset.v;
    $$('.fchip', g).forEach(x => x.classList.toggle('on', x === b));
    draw();
  });
  $('#region').onchange = e => { filters.region = e.target.value; draw(); };
  $('#sort').onchange = e => { filters.sort = e.target.value; draw(); };
  $('#add').onclick = openAdd;
  $('#gone')?.addEventListener('click', () => { filters.gone = true; renderList(); });
  $('#back-cellar')?.addEventListener('click', () => { filters.gone = false; renderList(); });
}

// ---------- Fiche d'un vin ----------
function renderWine(id) {
  const w = cellar.getWine(id);
  if (!w) { view().innerHTML = '<p class="empty">Ce vin n\'existe plus.</p>'; return; }
  setTitle(w.producer);
  const moves = store.idx.movesByWine.get(w.id) ?? [];
  const fact = (label, value) => (value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : '');
  view().innerHTML = `<article class="wine-page">
  <section class="wine-hero color-${w.color}">
    <div class="wine-visual">${visual(w, 210)}</div>
    <div class="wine-head">
      <p class="eyebrow">${esc(w.region)} · ${esc(cellar.colorLabel(w))}</p>
      <h2>${esc(w.producer)}</h2>
      <p class="wine-name">${esc(cellar.nameLabel(w))}</p>
      <p class="wine-vintage">${cellar.vintageLabel(w)}</p>
      <div class="chips">${maturityChip(w)}${w.bio ? '<span class="chip">Bio</span>' : ''}<span class="chip">${esc(cellar.sizeLabel(w.size))}</span></div>
    </div>
  </section>
  <section class="card qty-card">
    <div><p class="muted">En cave</p><p class="qty-big">${w.qty}<small> ${w.qty > 1 ? 'bouteilles' : 'bouteille'}</small></p></div>
    <div class="qty-actions">
      <button class="btn primary" id="out" type="button"${w.qty ? '' : ' disabled'}>${ICONS.out} Sortir</button>
      <button class="btn" id="in" type="button">${ICONS.plus} Ajouter</button>
    </div>
  </section>
  <section class="card qty-card">
    <div><p class="muted">Valeur${w.valueEst ? ' estimée' : ''}</p>
    ${w.value != null ? `<p class="qty-big">${euros(w.value)}<small> la bouteille</small></p>
    ${w.qty > 1 ? `<p class="muted small">${euros(w.value * w.qty)} pour les ${w.qty} bouteilles</p>` : ''}
    ${w.valueEst ? `<p class="muted small">Estimation Gemini, ${monthLabel(w.valueEst)}</p>` : ''}` : '<p class="muted small">Pas encore estimée.</p>'}</div>
    <button class="btn" id="estimate" type="button">${ICONS.sparkle} ${w.value != null ? 'Réestimer' : 'Estimer'}</button>
  </section>
  <section class="card"><h3>Garde</h3>${windowBar(w)}<p class="muted">${esc(cellar.windowLabel(w))} — ${esc(cellar.maturityNote(w))}</p></section>
  <section class="card"><dl class="facts">
    ${fact('Cépages', w.grapes)}${fact('Accords', w.pairing)}${fact('Format', cellar.sizeLabel(w.size))}${fact('Remarques', w.notes)}${fact('Dans la cave depuis', w.added ? new Date(`${w.added}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '')}
  </dl></section>
  <section class="card"><h3>Historique</h3>${moves.length ? `<ul class="moves">${moves.map(moveLine).join('')}</ul>` : '<p class="muted">Aucun mouvement depuis l\'import.</p>'}</section>
  <div class="actions wrap">
    <button class="btn" id="ask" type="button">${ICONS.glass} Avec quoi le servir ?</button>
    <a class="btn" href="#/vin/${w.id}/modifier">${ICONS.edit} Modifier</a>
    <label class="btn">${ICONS.camera} Photo de l'étiquette<input id="photo" type="file" accept="image/*" hidden></label>
    ${w.photo ? `<button class="btn ghost" id="nophoto" type="button">Retirer la photo</button>` : ''}
  </div>
  </article>`;
  $('[data-zoom]')?.addEventListener('click', () => zoomPhoto(w));
  $('#out').onclick = () => openOut(w.id);
  $('#in').onclick = () => openIn(w.id);
  $('#estimate').onclick = async e => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = 'Estimation…';
    try {
      toast(await estimateValues([w]) ? 'Valeur estimée' : "Gemini ne connaît pas assez ce vin pour l'estimer.", 4000);
    } catch (err) { toast(err.message, 5000); }
    render();
  };
  $('#ask').onclick = () => { pendingQuestion = `Avec quel plat servir ${cellar.fullLabel(w)} ?`; pendingAbout = [w.id]; go('#/sommelier'); };
  $('#photo').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    await cellar.saveWine({ ...w, photo: await fileToDataUrl(f) });
    toast('Photo enregistrée');
    render();
  };
  $('#nophoto')?.addEventListener('click', async () => { const { photo, ...rest } = w; await cellar.saveWine(rest); render(); });
}

export const euros = n =>`${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €`;
const monthLabel = ym => new Date(`${ym}-15T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

// Fait estimer par Gemini la valeur d'une bouteille de chaque vin, par paquets de 25. Renvoie le nombre de vins estimés.
async function estimateValues(list, progress = () => {}) {
  let n = 0;
  for (let i = 0; i < list.length; i += 25) {
    progress(i, list.length);
    const part = list.slice(i, i + 25);
    const { vins = [] } = await gemini.estimateValues(part.map(cellar.valueLine));
    const month = store.todayStr().slice(0, 7);
    const items = [];
    for (const v of vins) {
      const w = part.find(x => x.id === v.id) && cellar.getWine(v.id);
      if (w && Number.isFinite(v.valeur) && v.valeur > 0) items.push(['wines', { ...w, value: Math.round(v.valeur), valueEst: month }]);
    }
    if (items.length) await store.upsertMany(items);
    n += items.length;
  }
  return n;
}

function moveLine(m) {
  const d = new Date(`${m.date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  return `<li class="move ${m.qty > 0 ? 'in' : 'out'}"><span class="mv-qty">${m.qty > 0 ? '+' : '−'}${Math.abs(m.qty)}</span>
  <span class="mv-main"><b>${esc(cellar.REASONS[m.reason] ?? m.reason)}</b>${m.note ? ` · ${esc(m.note)}` : ''}<small>${d}</small></span></li>`;
}

// ---------- Saisie ----------
let pendingDraft = null; // fiche préparée par le sommelier ou la photo, à compléter dans le formulaire
let pendingQuestion = null; // question à poser en ouvrant le sommelier
let pendingAbout = []; // vins dont parle cette question (posée depuis une fiche)

function renderForm(id) {
  const old = id ? cellar.getWine(id) : null;
  const w = old ?? { color: 'rouge', region: 'Bordeaux', size: 75, qty: 1, ...pendingDraft };
  pendingDraft = null;
  setTitle(old ? 'Modifier' : 'Nouveau vin');
  const opt = (list, v) => list.map(([val, label]) => `<option value="${esc(val)}"${String(val) === String(v ?? '') ? ' selected' : ''}>${esc(label)}</option>`).join('');
  view().innerHTML = `<form class="wine-form card" autocomplete="off">
  ${old ? '' : `<a class="banner" href="#/photo">${ICONS.camera}<span><b>Plus rapide : photographie l'étiquette</b><small>Gemini remplit la fiche pour toi</small></span></a>`}
  <label class="field"><span>Domaine / producteur</span><input name="producer" required value="${esc(w.producer)}"></label>
  <div class="row2"><label class="field"><span>Appellation</span><input name="appellation" required value="${esc(w.appellation)}"></label>
  <label class="field"><span>Cuvée</span><input name="cuvee" value="${esc(w.cuvee)}" placeholder="facultatif"></label></div>
  <div class="row3"><label class="field"><span>Couleur</span><select name="color">${opt([['rouge', 'Rouge'], ['blanc', 'Blanc'], ['rose', 'Rosé']], w.color)}</select></label>
  <label class="field"><span>Style</span><select name="style">${opt([['', 'Sec / tranquille'], ['moelleux', 'Moelleux'], ['liquoreux', 'Liquoreux'], ['vin jaune', 'Vin jaune'], ['vin de paille', 'Vin de paille'], ['effervescent', 'Effervescent']], w.style)}</select></label>
  <label class="field"><span>Millésime</span><input name="vintage" type="number" inputmode="numeric" min="1900" max="2100" value="${w.vintage ?? ''}" placeholder="NM"></label></div>
  <div class="row3"><label class="field"><span>Région</span><select name="region">${opt(gemini.REGIONS.map(r => [r, r]), w.region)}</select></label>
  <label class="field"><span>Format</span><select name="size">${opt([[37.5, '37,5 cl (demi)'], [50, '50 cl'], [62, '62 cl (clavelin)'], [75, '75 cl'], [150, '150 cl (magnum)'], [300, '300 cl (jéroboam)']], w.size)}</select></label>
  <label class="field"><span>Quantité</span>${stepper('qty', w.qty ?? 1, 0, 240)}</label></div>
  <label class="field"><span>Valeur d'une bouteille (€)</span><input name="value" type="number" inputmode="numeric" min="0" step="1" value="${w.value ?? ''}" placeholder="non estimée"></label>
  <div class="row2"><label class="field"><span>À boire à partir de</span><input name="from" type="number" inputmode="numeric" value="${w.from ?? ''}" placeholder="année"></label>
  <label class="field"><span>Jusqu'en</span><input name="to" type="number" inputmode="numeric" value="${w.to ?? ''}" placeholder="année"></label></div>
  <label class="field"><span>Cépages</span><input name="grapes" value="${esc(w.grapes)}"></label>
  <label class="field"><span>Accords mets & vins</span><textarea name="pairing" rows="2">${esc(w.pairing)}</textarea></label>
  <label class="field"><span>Remarques</span><textarea name="notes" rows="2">${esc(w.notes)}</textarea></label>
  <label class="check"><input type="checkbox" name="bio"${w.bio ? ' checked' : ''}> Bio / biodynamie</label>
  <div class="actions">${old ? `<button class="btn ghost danger" id="del" type="button">${ICONS.trash} Supprimer</button>` : ''}<button class="btn" type="button" id="cancel">Annuler</button><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>`;
  const form = $('form', view());
  wireSteppers(form);
  $('#cancel').onclick = () => history.back();
  form.onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const num = v => (v === '' ? null : Number(v));
    const saved = await cellar.saveWine({
      ...(old ?? {}), ...(w.photo ? { photo: w.photo } : {}),
      producer: f.producer.trim(), appellation: f.appellation.trim(), cuvee: f.cuvee.trim() || null, color: f.color, style: f.style || null,
      vintage: num(f.vintage), region: f.region, size: Number(f.size), qty: Number(f.qty) || 0, from: num(f.from), to: num(f.to),
      grapes: f.grapes.trim(), pairing: f.pairing.trim(), notes: f.notes.trim(), bio: !!f.bio,
      // Valeur retouchée à la main : ce n'est plus l'estimation de Gemini.
      value: num(f.value), valueEst: num(f.value) === (old?.value ?? null) ? (old?.valueEst ?? null) : null,
    });
    toast(old ? 'Fiche modifiée' : 'Vin ajouté à la cave');
    location.replace(`#/vin/${saved.id}`);
  };
  $('#del')?.addEventListener('click', async () => {
    if (!confirm(`Supprimer définitivement la fiche « ${cellar.fullLabel(old)} » et son historique ? Pour une bouteille bue, utilise plutôt « Sortir ».`)) return;
    await cellar.deleteWine(old.id);
    toast('Fiche supprimée');
    location.replace('#/cave');
  });
}

// ---------- Ajout par photo ----------
let photoState = { files: [], result: null, done: {} };

function draftFromLabel(b) {
  return {
    producer: b.producteur ?? '', appellation: b.appellation ?? '', cuvee: b.cuvee || null, color: b.couleur ?? 'rouge', style: b.style || null,
    vintage: b.millesime ?? null, size: b.contenance_cl ?? 75, qty: Math.max(1, b.quantite ?? 1), region: gemini.REGIONS.includes(b.region) ? b.region : 'Autre',
    grapes: b.cepages ?? '', bio: !!b.bio, from: b.garde_debut ?? null, to: b.garde_fin ?? null, pairing: b.accords ?? '',
  };
}

function renderPhoto() {
  setTitle('Ajouter par photo');
  const { files, result } = photoState;
  const thumbs = files.map((f, i) => `<figure class="thumb"><img src="${URL.createObjectURL(f)}" alt=""><button type="button" class="icon-btn" data-rm="${i}" aria-label="Retirer">${ICONS.close}</button></figure>`).join('');
  view().innerHTML = `<section class="card photo-pick">
    <p class="lead">Photographie l'étiquette (et la contre-étiquette si tu veux les cépages), ou plusieurs bouteilles d'un coup.</p>
    <div class="actions">
      <label class="btn primary">${ICONS.camera} Prendre une photo<input id="cam" type="file" accept="image/*" capture="environment" hidden></label>
      <label class="btn">${ICONS.image} Choisir des photos<input id="pick" type="file" accept="image/*" multiple hidden></label>
    </div>
    ${files.length ? `<div class="thumbs">${thumbs}</div><button class="btn primary wide" id="read" type="button">${ICONS.sparkle} Lire ${files.length > 1 ? 'les étiquettes' : "l'étiquette"}</button>` : ''}
  </section>
  <section id="label-results"></section>`;
  const addFiles = e => { photoState = { files: [...photoState.files, ...e.target.files], result: null, done: {} }; renderPhoto(); };
  $('#cam').onchange = addFiles;
  $('#pick').onchange = addFiles;
  for (const b of $$('[data-rm]')) b.onclick = () => { photoState.files.splice(Number(b.dataset.rm), 1); photoState.result = null; renderPhoto(); };
  $('#read')?.addEventListener('click', readPhotos);
  if (result) drawLabelResults();
}

async function readPhotos() {
  const box = $('#label-results');
  box.innerHTML = `<p class="thinking"><span class="dots"></span> Gemini lit ${photoState.files.length > 1 ? 'les étiquettes' : "l'étiquette"}…</p>`;
  $('#read').disabled = true;
  try {
    const lines = cellar.wines().map(w => [w.id, w.producer, w.appellation, w.cuvee ?? '', cellar.vintageLabel(w)].join(' | '));
    const r = await gemini.readLabel(photoState.files, lines);
    if (!r.lisible || !r.bouteilles?.length) throw new Error("Je n'ai pas reconnu de bouteille sur cette photo. Essaie plus près de l'étiquette.");
    photoState.result = r.bouteilles.map(b => {
      const draft = draftFromLabel(b);
      const match = (b.correspond_a && cellar.getWine(b.correspond_a)) || cellar.findSame(draft);
      return { draft, matchId: match?.id ?? null };
    });
    photoState.done = {};
    drawLabelResults();
  } catch (err) {
    box.innerHTML = `<p class="error">${esc(err.message)}</p>`;
  } finally {
    const b = $('#read');
    if (b) b.disabled = false;
  }
}

function drawLabelResults() {
  const box = $('#label-results');
  box.innerHTML = `<h3 class="group-title">${photoState.result.length > 1 ? `${photoState.result.length} vins reconnus` : 'Vin reconnu'}</h3>` + photoState.result.map((r, i) => {
    const d = r.draft, match = r.matchId ? cellar.getWine(r.matchId) : null, done = photoState.done[i];
    return `<article class="card found">
      <div class="found-head"><span class="found-bottle">${bottleSvg(d, { h: 96 })}</span>
      <div><p class="eyebrow">${esc(d.region)} · ${esc(cellar.colorLabel(d))}</p><h4>${esc(d.producer)}</h4><p>${esc(cellar.nameLabel(d))} · <b>${cellar.vintageLabel(d)}</b></p>
      <p class="muted small">${esc(d.grapes)}${d.from || d.to ? ` · garde ${esc(cellar.windowLabel(d))}` : ''}</p></div></div>
      ${done ? `<p class="ok">${ICONS.check} ${esc(done)}</p>` : match
        ? `<p class="match">Déjà dans ta cave : ${bottlesLabel(match.qty)}.</p>
           <div class="actions"><span class="stepper-label">Ajouter</span>${stepper(`q${i}`, d.qty, 1, 48)}<button class="btn primary" data-add="${i}" type="button">${ICONS.plus} Ajouter</button></div>`
        : `<div class="actions"><button class="btn" data-edit="${i}" type="button">${ICONS.edit} Vérifier d'abord</button><button class="btn primary" data-new="${i}" type="button">${ICONS.plus} Ajouter ${bottlesLabel(d.qty)}</button></div>`}
    </article>`;
  }).join('');
  wireSteppers(box);
  const photo = async () => (photoState.files[0] ? fileToDataUrl(photoState.files[0]) : undefined);
  for (const b of $$('[data-add]', box)) b.onclick = async () => {
    const i = Number(b.dataset.add), r = photoState.result[i], q = Number($(`[name=q${i}]`, box).value);
    await cellar.changeQty(r.matchId, q, 'ajout');
    photoState.done[i] = `${bottlesLabel(q)} ajoutée${q > 1 ? 's' : ''}`;
    drawLabelResults();
  };
  for (const b of $$('[data-new]', box)) b.onclick = async () => {
    const i = Number(b.dataset.new), r = photoState.result[i];
    const w = await cellar.saveWine({ ...r.draft, photo: photoState.result.length === 1 ? await photo() : undefined });
    r.matchId = w.id;
    photoState.done[i] = 'Ajouté à la cave';
    drawLabelResults();
  };
  for (const b of $$('[data-edit]', box)) b.onclick = async () => {
    const r = photoState.result[Number(b.dataset.edit)];
    pendingDraft = { ...r.draft, photo: photoState.result.length === 1 ? await photo() : undefined };
    go('#/ajouter');
  };
}

// ---------- Sommelier ----------
const chat = { history: [], items: [], busy: false, files: [] };
const SUGGESTIONS = [
  'Quelle bouteille ce soir avec un poulet rôti ?',
  'Quelles bouteilles dois-je ouvrir en priorité ?',
  'J\'ai bu une bouteille de Rasteau',
  'Un vin à offrir, pas trop cher, à boire vite',
];

function renderSommelier() {
  setTitle('Sommelier');
  view().innerHTML = `<section class="chat" id="chat"></section>
  <form class="chat-bar" id="chat-form" autocomplete="off">
    <div id="chat-files" class="chat-files"></div>
    <div class="chat-row">
      <label class="icon-btn" aria-label="Joindre une photo" title="Joindre une photo">${ICONS.camera}<input id="chat-photo" type="file" accept="image/*" multiple hidden></label>
      <textarea id="chat-input" rows="1" placeholder="Que mange-t-on ?"></textarea>
      <button class="icon-btn" id="chat-mic" type="button" aria-label="Dicter">${ICONS.mic}</button>
      <button class="icon-btn send" id="chat-send" type="submit" aria-label="Envoyer">${ICONS.send}</button>
    </div>
  </form>`;
  drawChat();
  const input = $('#chat-input');
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(140, input.scrollHeight)}px`;
    input.style.overflowY = input.scrollHeight > 140 ? 'auto' : 'hidden';
  };
  input.addEventListener('input', grow);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); $('#chat-form').requestSubmit(); } });
  dictate($('#chat-mic'), input);
  $('#chat-photo').onchange = e => { chat.files.push(...e.target.files); drawFiles(); };
  $('#chat-form').onsubmit = e => { e.preventDefault(); send(input.value.trim()); };
  if (pendingQuestion) { const q = pendingQuestion, about = pendingAbout; pendingQuestion = null; pendingAbout = []; send(q, about); }
}

function drawFiles() {
  $('#chat-files').innerHTML = chat.files.map((f, i) => `<figure class="thumb small"><img src="${URL.createObjectURL(f)}" alt=""><button type="button" class="icon-btn" data-rmf="${i}" aria-label="Retirer">${ICONS.close}</button></figure>`).join('');
  for (const b of $$('[data-rmf]')) b.onclick = () => { chat.files.splice(Number(b.dataset.rmf), 1); drawFiles(); };
}

async function send(text, about = []) {
  if (chat.busy || (!text && !chat.files.length)) return;
  const files = chat.files;
  chat.files = [];
  chat.items.push({ role: 'user', text, images: files.map(f => URL.createObjectURL(f)) });
  const step = { role: 'step', text: 'Je regarde ta cave…' };
  chat.items.push(step);
  chat.busy = true;
  if ($('#chat-input')) { $('#chat-input').value = ''; $('#chat-input').style.height = 'auto'; drawFiles(); }
  drawChat();
  try {
    const r = await somm.ask(chat.history, text, { files, about, appName: cfg.name, onStep: t => { step.text = t; drawChat(); } });
    chat.items.splice(chat.items.indexOf(step), 1, { role: 'bot', text: r.text, actions: r.actions, done: {} });
  } catch (err) {
    chat.items.splice(chat.items.indexOf(step), 1, { role: 'error', text: err.message });
  } finally {
    chat.busy = false;
    drawChat();
  }
}

function actionCard(a, k, item) {
  const done = item.done[k];
  const status = done ? `<p class="${done === 'Annulé' ? 'muted' : 'ok'}">${done === 'Annulé' ? '' : ICONS.check} ${esc(done)}</p>` : '';
  const buttons = (ok, label) => (done ? status : `<div class="actions"><button class="btn small" data-act="cancel" data-k="${k}" type="button">Annuler</button><button class="btn small primary" data-act="${ok}" data-k="${k}" type="button">${label}</button></div>`);
  if (a.type === 'show') {
    return `<div class="reco">${a.ids.map(id => cellar.getWine(id)).filter(Boolean).map(w => `<div class="reco-item">${card(w, { photo: true })}${w.qty ? `<button class="btn small" data-open="${w.id}" type="button">${ICONS.out} Je l'ouvre</button>` : ''}</div>`).join('')}</div>`;
  }
  const w = a.id ? cellar.getWine(a.id) : null;
  if (a.type === 'out') {
    return `<div class="act-card out"><p class="act-kind">${ICONS.out} Sortie à valider</p><p><b>${a.qty} × ${esc(w ? cellar.fullLabel(w) : '?')}</b> — ${esc(cellar.REASONS[a.reason] ?? a.reason)}${a.date !== store.todayStr() ? ` le ${new Date(`${a.date}T12:00`).toLocaleDateString('fr-FR')}` : ''}</p>${buttons('ok', 'Valider la sortie')}</div>`;
  }
  if (a.type === 'add') {
    return `<div class="act-card in"><p class="act-kind">${ICONS.plus} Ajout à valider</p><p><b>+${a.qty} × ${esc(w ? cellar.fullLabel(w) : '?')}</b> (${bottlesLabel(w?.qty ?? 0)} en cave)</p>${buttons('ok', 'Valider l\'ajout')}</div>`;
  }
  if (a.type === 'new') {
    const d = a.draft;
    return `<div class="act-card in"><p class="act-kind">${ICONS.plus} Nouveau vin à valider</p><div class="found-head"><span class="found-bottle">${bottleSvg(d, { h: 80 })}</span>
    <div><p><b>${esc(d.producer)}</b></p><p>${esc(cellar.nameLabel(d))} · ${cellar.vintageLabel(d)} · ${bottlesLabel(d.qty)}</p><p class="muted small">${esc(d.region)}${d.grapes ? ` · ${esc(d.grapes)}` : ''}</p></div></div>
    ${done ? status : `<div class="actions"><button class="btn small" data-act="edit" data-k="${k}" type="button">${ICONS.edit} Vérifier</button><button class="btn small primary" data-act="ok" data-k="${k}" type="button">Ajouter à la cave</button></div>`}</div>`;
  }
  if (a.type === 'edit') {
    const names = { producer: 'Producteur', appellation: 'Appellation', cuvee: 'Cuvée', color: 'Couleur', style: 'Style', vintage: 'Millésime', size: 'Format', region: 'Région', grapes: 'Cépages', from: 'Garde dès', to: "Garde jusqu'en", pairing: 'Accords', notes: 'Remarques', qty: 'Quantité' };
    const rows = Object.entries(a.changes).map(([f, v]) => `<li>${names[f] ?? f} : <s>${esc(w?.[f] ?? '—')}</s> → <b>${esc(v)}</b></li>`).join('');
    return `<div class="act-card"><p class="act-kind">${ICONS.edit} Correction à valider</p><p><b>${esc(w ? cellar.fullLabel(w) : '?')}</b></p><ul>${rows}</ul>${buttons('ok', 'Valider')}</div>`;
  }
  return '';
}

async function runAction(item, k, act) {
  const a = item.actions[k];
  if (act === 'cancel') { item.done[k] = 'Annulé'; return drawChat(); }
  if (act === 'edit') { pendingDraft = { ...a.draft }; item.done[k] = 'Ouvert dans la fiche'; go('#/ajouter'); return; }
  if (a.type === 'out') { await cellar.changeQty(a.id, -a.qty, a.reason, a.date); item.done[k] = `${a.qty > 1 ? 'Sorties' : 'Sortie'} enregistrée${a.qty > 1 ? 's' : ''}`; }
  if (a.type === 'add') { await cellar.changeQty(a.id, a.qty, 'ajout'); item.done[k] = 'Ajout enregistré'; }
  if (a.type === 'new') { await cellar.saveWine({ ...a.draft }); item.done[k] = 'Ajouté à la cave'; }
  if (a.type === 'edit') { const w = cellar.getWine(a.id); await cellar.saveWine({ ...w, ...a.changes }); item.done[k] = 'Fiche corrigée'; }
  drawChat();
}

function drawChat() {
  const box = $('#chat');
  if (!box) return;
  if (!chat.items.length) {
    box.innerHTML = `<div class="chat-empty">${cfg.sommelierIntro ?? `<p class="lead">Dis-moi ce que tu manges, je choisis dans ta cave.</p>`}
    <div class="sugg">${SUGGESTIONS.map(s => `<button type="button" class="fchip" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <p class="muted small">Tu peux aussi joindre une photo de bouteille pour l'ajouter, ou dicter.</p></div>`;
    for (const b of $$('[data-sugg]', box)) b.onclick = () => send(b.dataset.sugg);
    return;
  }
  box.innerHTML = chat.items.map((it, i) => {
    if (it.role === 'user') return `<div class="msg user">${it.images.map(src => `<img src="${src}" alt="">`).join('')}${it.text ? `<p>${esc(it.text)}</p>` : ''}</div>`;
    if (it.role === 'step') return `<div class="msg bot thinking"><span class="dots"></span> ${esc(it.text)}</div>`;
    if (it.role === 'error') return `<div class="msg bot error">${esc(it.text)}</div>`;
    return `<div class="msg bot" data-i="${i}">${md(it.text)}${it.actions.map((a, k) => actionCard(a, k, it)).join('')}</div>`;
  }).join('');
  for (const b of $$('[data-act]', box)) b.onclick = () => runAction(chat.items[Number(b.closest('[data-i]').dataset.i)], Number(b.dataset.k), b.dataset.act);
  for (const b of $$('[data-open]', box)) b.onclick = () => openOut(b.dataset.open, { onDone: drawChat });
  box.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' });
}

// ---------- Journal ----------
function renderJournal() {
  setTitle('Journal');
  const moves = store.idx.moves;
  const y = String(cellar.thisYear());
  const thisYear = moves.filter(m => m.date.startsWith(y));
  const sum = r => thisYear.filter(m => m.reason === r).reduce((s, m) => s + Math.abs(m.qty), 0);
  const months = cellar.groupBy(moves, m => m.date.slice(0, 7));
  view().innerHTML = `<section class="kpis small">
    <div><b>${sum('bu')}</b><span>bues en ${y}</span></div><div><b>${sum('offert')}</b><span>offertes</span></div><div><b>${sum('ajout')}</b><span>ajoutées</span></div>
  </section>
  ${moves.length ? [...months].map(([ym, ms]) => `<h3 class="group-title">${new Date(`${ym}-15T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h3>
  <ul class="moves card">${ms.map(m => {
    const w = cellar.getWine(m.wine);
    const d = new Date(`${m.date}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    return `<li class="move ${m.qty > 0 ? 'in' : 'out'}"><span class="mv-qty">${m.qty > 0 ? '+' : '−'}${Math.abs(m.qty)}</span>
    <span class="mv-main">${w ? `<a href="#/vin/${w.id}">${esc(m.label)}</a>` : esc(m.label)}<small>${d} · ${esc(cellar.REASONS[m.reason] ?? m.reason)}${m.note ? ` · ${esc(m.note)}` : ''}</small></span></li>`;
  }).join('')}</ul>`).join('') : '<p class="empty">Rien pour l\'instant. Chaque bouteille sortie ou ajoutée apparaîtra ici.</p>'}`;
}

// ---------- Réglages ----------
const SYNC_TEXT = {
  local: 'Données gardées sur cet appareil seulement.', login: 'Non connecté à Google Drive.', syncing: 'Synchronisation…',
  ok: 'Synchronisé avec Google Drive.', offline: 'Hors ligne : synchronisation au retour du réseau.', error: 'Erreur de synchronisation',
};

function renderSettings() {
  setTitle('Réglages');
  const shared = !gemini.ownKey() && gemini.getKey();
  const st = drive.status;
  const unvalued = cellar.inCellar().filter(w => w.value == null);
  view().innerHTML = `<section class="card"><h3>Google Drive</h3>
    <p>${esc(SYNC_TEXT[st.state] ?? st.state)}${st.message ? ` <span class="muted">(${esc(st.message)})</span>` : ''}</p>
    <p class="muted small">Ta cave est enregistrée dans le fichier <b>cave-donnees.json.gz</b> de ton Drive, et sur chaque appareil.</p>
    <div class="actions">${st.state === 'login' || st.state === 'error' ? `<button class="btn primary" id="login" type="button">Se connecter</button>` : ''}
    ${st.state === 'ok' ? `<button class="btn" id="sync-now" type="button">Synchroniser</button><button class="btn ghost" id="logout" type="button">Se déconnecter</button>` : ''}</div>
  </section>
  <section class="card"><h3>Gemini</h3>
    <p class="muted small">Clé de l'API Gemini (Google AI Studio, offre gratuite). Elle reste sur cet appareil.${shared ? ' La clé de ton appli des comptes est utilisée.' : ''}</p>
    <div class="row-inline"><input id="key" type="password" placeholder="${shared ? 'Clé partagée avec Orbe' : 'AIza…'}" value="${esc(gemini.ownKey())}"><button class="btn" id="save-key" type="button">Enregistrer</button></div>
    ${unvalued.length ? `<div class="actions"><button class="btn" id="estimate-all" type="button">${ICONS.sparkle} Estimer la valeur de ${unvalued.length > 1 ? `${unvalued.length} vins` : '1 vin'}</button></div>
    <p class="muted small">Pour les vins en cave qui n'ont pas encore de valeur. Chaque fiche a aussi son bouton « Estimer ».</p>` : ''}
  </section>
  ${installCard()}
  <section class="card"><h3>Données</h3>
    <div class="actions wrap">
      <button class="btn" id="export" type="button">Exporter en CSV</button>
      <label class="btn">Importer un fichier<input id="import" type="file" accept="${IMPORT_ACCEPT}" hidden></label>
      <a class="btn ghost" href="#/cave" id="gone-link">Vins sortis</a>
    </div>
    <p class="muted small">Un CSV, ou une sauvegarde .json avec les photos des étiquettes. L'import remplace toute la cave (fiches et journal).</p>
  </section>
  <p class="center muted small">${esc(cfg.name)}</p>`;
  $('#install')?.addEventListener('click', async () => {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    render();
  });
  $('#login')?.addEventListener('click', () => drive.signIn().catch(err => toast(err.message)));
  $('#sync-now')?.addEventListener('click', () => drive.sync());
  $('#logout')?.addEventListener('click', () => { drive.signOut(); render(); });
  $('#save-key').onclick = () => { gemini.setKey($('#key').value.trim()); toast('Clé enregistrée'); render(); };
  $('#estimate-all')?.addEventListener('click', async e => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const n = await estimateValues(unvalued, (i, total) => { b.textContent = `Estimation… ${i}/${total}`; });
      toast(`${n} ${n > 1 ? 'vins estimés' : 'vin estimé'}`);
    } catch (err) { toast(err.message, 5000); }
    render();
  });
  $('#export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([cellar.exportCsv()], { type: 'text/csv' }));
    a.download = `cave-${store.todayStr()}.csv`;
    a.click();
  };
  $('#import').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    if (store.data?.wines?.length && !confirm('Remplacer toute la cave par ce fichier ?')) return;
    try { toast(`${await importFile(f)} vins importés`); go('#/'); } catch (err) { toast(err.message, 5000); }
  };
  $('#gone-link').onclick = () => { filters.gone = true; };
}

// ---------- Cadre : en-tête, barre de navigation, routeur ----------
const TABS = [
  ['#/', 'Accueil', 'home'], ['#/cave', 'Cave', 'rack'], ['#/sommelier', 'Sommelier', 'glass'], ['#/journal', 'Journal', 'book'], ['#/reglages', 'Réglages', 'gear'],
];

function setTitle(t) {
  const el = document.getElementById('title');
  if (el) el.textContent = t;
  document.title = t === cfg.name ? cfg.name : `${t} · ${cfg.name}`;
}

function drawTabbar(path) {
  const nav = document.getElementById('tabbar');
  const top = `#/${path.split('/')[0]}`.replace(/#\/(vin|ajouter|photo)$/, '#/cave');
  nav.innerHTML = `<a class="brand-rail" href="#/">${cfg.logo ?? ''}<span>${esc(cfg.name)}</span></a>` + TABS.map(([href, label, icon]) =>
    `<a href="${href}" class="tab${href === top || (href === '#/' && top === '#/') ? ' on' : ''}${icon === 'glass' ? ' main' : ''}"${href === top ? ' aria-current="page"' : ''}>${ICONS[icon]}<span>${label}</span></a>`).join('');
}

function drawSync() {
  const b = document.getElementById('sync');
  if (!b) return;
  const st = drive.status.state;
  b.dataset.state = st;
  b.hidden = st === 'local';
  b.textContent = { login: 'Drive', syncing: '…', ok: '✓', offline: 'Hors ligne', error: '!' }[st] ?? '';
  b.title = SYNC_TEXT[st] ?? '';
}

export function render() {
  const path = location.hash.replace(/^#\/?/, '');
  closeSheet();
  const isTop = ['', 'cave', 'sommelier', 'journal', 'reglages'].includes(path);
  document.getElementById('back').hidden = isTop;
  document.body.dataset.route = path.split('/')[0] || 'home';
  drawTabbar(path);
  let m;
  if (!path) { setTitle(cfg.name); cfg.home(view()); }
  else if (path === 'cave') renderList();
  else if ((m = path.match(/^vin\/(\w+)$/))) renderWine(m[1]);
  else if ((m = path.match(/^vin\/(\w+)\/modifier$/))) renderForm(m[1]);
  else if (path === 'ajouter') renderForm(null);
  else if (path === 'photo') renderPhoto();
  else if (path === 'sommelier') renderSommelier();
  else if (path === 'journal') renderJournal();
  else if (path === 'reglages') renderSettings();
  else go('#/');
  if (path !== 'sommelier') window.scrollTo(0, 0);
}

// Import : sauvegarde .json (avec les photos) ou CSV.
const IMPORT_ACCEPT = '.json,application/json,.csv,text/csv';
async function importFile(f) {
  const text = await f.text();
  return /\.json$/i.test(f.name) || text.trimStart().startsWith('{') ? cellar.importBackup(text) : cellar.importCsv(text);
}

// Installation sur l'écran d'accueil : Chrome propose sa fenêtre, l'iPhone passe par « Partager ».
let installPrompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installCard() {
  if (standalone()) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (!installPrompt && !ios) return '';
  return `<section class="card"><h3>Installer l'appli</h3>
    <p class="muted small">${esc(cfg.name)} s'ouvre alors depuis l'écran d'accueil, en plein écran, comme une appli du téléphone.</p>
    ${installPrompt ? '<div class="actions wrap"><button class="btn primary" id="install" type="button">Installer sur cet appareil</button></div>'
    : '<p class="small">Dans Safari, touche le bouton <b>Partager</b> puis <b>Sur l\'écran d\'accueil</b>.</p>'}</section>`;
}

// Écran d'accueil vide (aucune donnée).
export function emptyHome() {
  return `<section class="empty-home"><p class="lead">Ta cave est vide.</p>
  <div class="actions wrap"><button class="btn primary" id="e-login" type="button">Récupérer depuis Google Drive</button>
  <label class="btn">Importer un fichier<input id="e-import" type="file" accept="${IMPORT_ACCEPT}" hidden></label>
  <a class="btn" href="#/photo">${ICONS.camera} Ajouter par photo</a></div>
  <p class="muted small">Fichier : une sauvegarde .json (avec les photos) ou un CSV.</p></section>`;
}
export function wireEmptyHome() {
  $('#e-login')?.addEventListener('click', () => drive.signIn().catch(err => toast(err.message)));
  $('#e-import')?.addEventListener('change', async e => {
    try { toast(`${await importFile(e.target.files[0])} vins importés`); render(); } catch (err) { toast(err.message, 5000); }
  });
}

export const askSommelier = q => { pendingQuestion = q; go('#/sommelier'); };

export async function start(config) {
  cfg = config;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
    if (location.hash === '#/reglages') render();
  });
  await store.load();
  document.getElementById('back').innerHTML = ICONS.back;
  document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : go('#/'));
  const logo = document.getElementById('logo');
  if (logo) { logo.innerHTML = cfg.logo ?? ''; logo.onclick = () => go('#/'); }
  const add = document.getElementById('add-top');
  if (add) { add.innerHTML = ICONS.plus; add.onclick = openAdd; }
  document.getElementById('sync')?.addEventListener('click', () => go('#/reglages'));
  window.addEventListener('hashchange', render);
  store.onChange(kind => {
    // Un import (replace) doit aussi partir tout de suite sur le Drive, sinon les autres appareils restent vides.
    if (kind === 'local' || kind === 'replace') drive.scheduleSync();
    if (kind === 'local') return;
    if (!document.querySelector('.sheet-wrap') && !location.hash.startsWith('#/sommelier')) render();
  });
  drive.onStatus(drawSync);
  drive.init();
  render();
}
