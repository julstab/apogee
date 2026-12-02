// Bouteille dessinée en SVG pour un vin : forme selon la région (bordelaise, bourguignonne, flûte d'Alsace,
// clavelin du Jura), taille selon la contenance, verre selon la couleur, capsule et étiquette variées selon le domaine.

const SHAPES = {
  // nw : largeur du col, nb : bas du col, se : fin de l'épaule, bw : largeur du corps, k1/k2 : rondeur de l'épaule
  bordelaise: { top: 4, nw: 8, nb: 34, se: 46, bw: 26, k1: 7, k2: 6, label: [64, 98] },
  bourguignonne: { top: 4, nw: 8, nb: 26, se: 64, bw: 28, k1: 20, k2: 16, label: [72, 102] },
  flute: { top: 2, nw: 7, nb: 34, se: 76, bw: 20, k1: 22, k2: 18, label: [84, 108] },
  clavelin: { top: 20, nw: 9, nb: 44, se: 60, bw: 30, k1: 5, k2: 9, label: [74, 102] },
};

const GLASS = {
  rouge: ['#2c0a11', '#6d1a27'],
  blanc: ['#cfc98d', '#f3efc9'],
  rose: ['#e49a98', '#f8d2cd'],
  jaune: ['#b67f27', '#e8c068'],
  doux: ['#c8922c', '#f0cd70'],
};
const CAPS = ['#7b1e2b', '#1d1b1b', '#b8902f', '#d8d2c4', '#2f4a3a', '#53284f', '#8c1c13'];
const LABELS = [['#f4eddc', '#3a2a22'], ['#ffffff', '#222222'], ['#ece2c8', '#5a1622'], ['#1c1a19', '#e9dcc0'], ['#f6f1e7', '#1f3a2c']];

const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
let uid = 0;

export function shapeOf(w) {
  if (/jaune/i.test(w.style ?? '') || (w.region === 'Jura' && Number(w.size) === 62)) return 'clavelin';
  if (w.region === 'Alsace') return 'flute';
  if (['Bourgogne', 'Beaujolais', 'Vallée du Rhône', 'Loire', 'Savoie', 'Jura'].includes(w.region)) return 'bourguignonne';
  return 'bordelaise';
}

function glassOf(w) {
  if (/jaune/i.test(w.style ?? '')) return GLASS.jaune;
  if (/liquoreux|moelleux|paille/i.test(w.style ?? '')) return GLASS.doux;
  return GLASS[w.color] ?? GLASS.rouge;
}

const scaleOf = size => {
  const n = Number(size) || 75;
  return n >= 150 ? 1.22 : n >= 75 ? 1 : n >= 62 ? 0.94 : n >= 50 ? 0.86 : 0.76;
};

// h : hauteur en pixels d'une bouteille de 75 cl ; les autres contenances sont plus grandes ou plus petites.
export function bottleSvg(w, { h = 120, label = true } = {}) {
  const s = SHAPES[shapeOf(w)];
  const cx = 20, bottom = 117, r = 3;
  const L = cx - s.nw / 2, R = cx + s.nw / 2, BL = cx - s.bw / 2, BR = cx + s.bw / 2;
  const body = `M${L},${s.top + 3} L${L},${s.nb} C${L},${s.nb + s.k1} ${BL},${s.se - s.k2} ${BL},${s.se} L${BL},${bottom - r}`
    + ` Q${BL},${bottom} ${BL + r},${bottom} L${BR - r},${bottom} Q${BR},${bottom} ${BR},${bottom - r} L${BR},${s.se}`
    + ` C${BR},${s.se - s.k2} ${R},${s.nb + s.k1} ${R},${s.nb} L${R},${s.top + 3} Z`;
  const [dark, light] = glassOf(w);
  const k = hash(`${w.producer}${w.appellation}`);
  const cap = CAPS[k % CAPS.length];
  const [lbg, lfg] = LABELS[(k >>> 3) % LABELS.length];
  const id = `b${++uid}`;
  const scale = scaleOf(w.size);
  const height = Math.round(h * scale);
  const width = Math.round(height * 40 / 120);
  const [ly1, ly2] = s.label;
  const lx = BL + 2, lw = s.bw - 4;
  const vint = w.vintage ? String(w.vintage) : 'NM';
  return `<svg class="bottle" viewBox="0 0 40 120" width="${width}" height="${height}" aria-hidden="true">
<defs>
<linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${dark}"/><stop offset=".38" stop-color="${light}"/><stop offset=".55" stop-color="${dark}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<clipPath id="${id}c"><path d="${body}"/></clipPath>
</defs>
<path d="${body}" fill="url(#${id}g)" stroke="rgba(0,0,0,.28)" stroke-width=".6"/>
<rect x="${L - 0.8}" y="${s.top}" width="${s.nw + 1.6}" height="${s.nb - s.top - 2}" rx="1.2" fill="${cap}"/>
<rect x="${L - 1.2}" y="${s.top}" width="${s.nw + 2.4}" height="3" rx="1" fill="${cap}" style="filter:brightness(1.25)"/>
${label ? `<g clip-path="url(#${id}c)"><rect x="${lx}" y="${ly1}" width="${lw}" height="${ly2 - ly1}" fill="${lbg}"/>
<rect x="${lx}" y="${ly1 + 3}" width="${lw}" height=".7" fill="${lfg}" opacity=".55"/>
<rect x="${lx + lw * 0.2}" y="${ly1 + 7}" width="${lw * 0.6}" height="2.2" rx=".6" fill="${lfg}" opacity=".8"/>
<rect x="${lx + lw * 0.28}" y="${ly1 + 11}" width="${lw * 0.44}" height="1.2" rx=".5" fill="${lfg}" opacity=".5"/>
<text x="${cx}" y="${ly2 - 5}" text-anchor="middle" font-family="Georgia, serif" font-size="${vint.length > 2 ? 6 : 5.5}" font-weight="700" fill="${lfg}">${vint}</text></g>` : ''}
<rect x="${cx - s.bw / 2 + 3}" y="${s.se + 2}" width="2.2" height="${bottom - s.se - 8}" rx="1.1" fill="#fff" opacity=".22" clip-path="url(#${id}c)"/>
</svg>`;
}
