// Apogée — ma cave à vin : les bouteilles rangées sur des étagères, région par région.
// Thème papier crème, encre et cire rouge ; le reste des écrans est dans ui.js.
import * as ui from './ui.js';

const { cellar, esc, ICONS, bottleSvg } = ui;

const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5.4Q40.5 .4 45.5 8.5Q54.4 9.6 54.8 18.8Q63.3 23.6 59 32Q63.8 40.5 54.7 45.1Q54.5 54.5 45.4 55.2Q40.4 63.4 32 59.1Q23.8 62.5 18.9 54.8Q8.9 55.1 8.8 45.4Q1.1 40.3 5.9 32Q.9 23.7 8.7 18.6Q8.8 8.8 18.8 9.1Q23.7 1.2 32 5.4Z" fill="#8c1c13"/>
<circle cx="32" cy="32" r="19" fill="none" stroke="#c9493b" stroke-width="1.5"/><g fill="none" stroke="#f6e6d8" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 44L32 19.5 41.5 44" stroke-width="4.2"/><path d="M26.8 35.5h10.4" stroke-width="2.8"/><path d="M19.5 44.2h6.5M38 44.2h6.5" stroke-width="2.2"/></g></svg>`;

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const COLOR_ORDER = { rouge: 0, blanc: 1, rose: 2 };
const state = { q: '', color: '' };

// photo : la photo de l'étiquette à la place de la bouteille dessinée, s'il y en a une (cartes du sommelier).
function card(w, { photo = false } = {}) {
  return `<a class="wine-row d-label${w.qty ? '' : ' gone'}" href="#/vin/${w.id}">
  ${photo && w.photo ? `<span class="wr-photo"><img src="${w.photo}" alt=""></span>` : `<span class="wr-bottle">${bottleSvg(w, { h: 56, label: false })}</span>`}
  <span class="d-l-main"><span class="d-l-prod">${esc(w.producer)}</span><span class="d-l-app">${esc(cellar.nameLabel(w))}</span>
  <span class="d-l-meta">${esc(w.region)} · ${ui.maturityChip(w)}</span></span>
  <span class="d-l-vint">${cellar.vintageLabel(w)}<small>×${w.qty}</small></span></a>`;
}

function item(w) {
  return `<a class="d-item" href="#/vin/${w.id}" title="${esc(cellar.fullLabel(w))} — ${plural(w.qty, 'bouteille')}">
  <span class="d-bottle">${bottleSvg(w, { h: 96 })}${w.qty > 1 ? `<span class="d-qty">×${w.qty}</span>` : ''}</span>
  <span class="d-cap">${esc(w.producer.replace(/^(Château|Domaine|Dom\.|Clos|Maison)\s+(de la |de l'|du |des |de )?/i, ''))}</span></a>`;
}

function shelf(title, list, cls = '') {
  const n = list.reduce((s, w) => s + w.qty, 0);
  return `<section class="d-shelf ${cls}"><header><h3>${esc(title)}</h3><span>${plural(n, 'bouteille')}</span></header>
  <div class="d-rack">${list.map(item).join('')}</div></section>`;
}

function drawShelves(box) {
  let list = cellar.search(cellar.inCellar(), state.q);
  if (state.color) list = list.filter(w => w.color === state.color);
  if (!list.length) { box.innerHTML = '<p class="empty">Aucune bouteille ne correspond.</p>'; return; }
  const prio = list.filter(w => cellar.maturity(w) === 'urgent').sort(cellar.byPriority);
  const regions = [...cellar.groupBy(list, 'region')].sort((a, b) => b[1].reduce((s, w) => s + w.qty, 0) - a[1].reduce((s, w) => s + w.qty, 0));
  const sortShelf = ws => ws.sort((a, b) => COLOR_ORDER[a.color] - COLOR_ORDER[b.color] || (a.vintage ?? 9999) - (b.vintage ?? 9999));
  box.innerHTML = (prio.length && !state.q ? shelf('À boire en priorité', prio, 'd-prio') : '')
    + regions.map(([r, ws]) => shelf(r, sortShelf(ws))).join('');
}

function home(view) {
  const list = cellar.inCellar();
  if (!list.length) { view.innerHTML = ui.emptyHome(); ui.wireEmptyHome(); return; }
  const st = cellar.stats(list);
  view.innerHTML = `<section class="d-head">
    <p class="d-orn" aria-hidden="true">— ❦ —</p>
    <h2>Ma cave</h2>
    <p class="d-tot"><b>${st.bottles}</b> bouteilles · <b>${st.cuvees}</b> cuvées · <b>${st.maturity.urgent}</b> à boire vite</p>
    ${st.unvalued < st.cuvees ? `<p class="d-tot d-val">Valeur de la cave <b>${ui.euros(st.value)}</b>${st.unvalued ? ` · ${plural(st.unvalued, 'vin')} sans valeur` : ''}</p>` : ''}
  </section>
  <section class="d-tools">
    <div class="search"><span>${ICONS.search}</span><input id="d-q" type="search" placeholder="Chercher un vin, un cépage, un plat…" value="${esc(state.q)}" autocomplete="off"></div>
    <div class="chips-row" id="d-colors">${[['', 'Toutes'], ['rouge', 'Rouges'], ['blanc', 'Blancs'], ['rose', 'Rosés']].map(([v, l]) => `<button type="button" class="fchip${state.color === v ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
  </section>
  <div id="shelves"></div>
  <a class="d-fab" href="#/sommelier">${ICONS.glass}<span>Le sommelier</span></a>`;
  const box = view.querySelector('#shelves');
  drawShelves(box);
  view.querySelector('#d-q').addEventListener('input', e => { state.q = e.target.value; drawShelves(box); });
  view.querySelector('#d-colors').addEventListener('click', e => {
    const b = e.target.closest('.fchip');
    if (!b) return;
    state.color = b.dataset.v;
    for (const x of view.querySelectorAll('#d-colors .fchip')) x.classList.toggle('on', x === b);
    drawShelves(box);
  });
}

ui.start({
  name: 'Apogée', logo: LOGO, home, card,
  sommelierIntro: `<p class="lead">Dis-moi ce que tu manges,<br>je choisis la bouteille à son apogée.</p>`,
});
