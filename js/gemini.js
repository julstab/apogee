// Appels à l'API Gemini (offre gratuite), comme dans l'appli des comptes.
// La clé API est propre à chaque appareil : elle reste dans le navigateur, jamais dans le code ni sur le Drive.
const KEY_STORE = 'cave.geminiKey';
// Sur julstab.github.io, l'appli des comptes partage la même origine : sa clé sert aussi ici.
const SHARED_KEY_STORE = 'comptes.geminiKey';
const MODEL = 'gemini-3.5-flash-lite';
const FALLBACK = 'gemini-3.1-flash-lite';
const endpoint = model => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
// Gemini surchargé (erreur 5xx) : on réessaie seul, le même modèle après une pause, puis un autre modèle gratuit.
const TRIES = [[MODEL, 0], [MODEL, 1500], [FALLBACK, 0], [FALLBACK, 3000]];

export const getKey = () => localStorage.getItem(KEY_STORE) || localStorage.getItem(SHARED_KEY_STORE) || '';
export const ownKey = () => localStorage.getItem(KEY_STORE) ?? '';
export const setKey = k => (k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE));

// Photo réduite (1600 px de côté par défaut) en JPEG : envoi rapide en 4G, lecture tout aussi bonne.
export async function shrink(file, max = 1600, quality = 0.85) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob) return blob;
  } catch { /* format que le navigateur ne sait pas décoder : envoyé tel quel */ }
  return file;
}

export const toBase64 = blob => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

async function call(body, key, tries = TRIES) {
  let last;
  for (const [model, wait] of tries) {
    if (wait) await new Promise(resolve => setTimeout(resolve, wait + Math.random() * 500));
    try {
      return await callModel(model, body, key);
    } catch (err) {
      if (!(err.status >= 500)) throw err;
      last = err;
    }
  }
  throw last;
}

async function callModel(model, body, key) {
  // Banc d'essai local : un faux Gemini peut remplacer l'API (dev/faux-gemini.js).
  if (window.__fakeGemini) return window.__fakeGemini(model, body);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  let res;
  try {
    res = await fetch(endpoint(model), {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(err.name === 'AbortError' ? 'Gemini ne répond pas, réessayez.' : 'Pas de connexion à Internet.');
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return res.json();
  const msg = (await res.json().catch(() => null))?.error?.message ?? '';
  const keyError = /api key/i.test(msg) || res.status === 401 || res.status === 403;
  const err = new Error(
    res.status === 429 ? 'Quota gratuit Gemini atteint, réessayez plus tard.'
      : res.status === 503 ? 'Gemini est surchargé en ce moment, réessayez dans une minute.'
      : keyError ? 'Clé Gemini refusée : vérifiez-la dans les Réglages.'
        : `Gemini : erreur ${res.status}${msg ? ` (${msg})` : ''}`,
  );
  err.status = res.status;
  err.keyError = keyError;
  throw err;
}

function needKey() {
  const key = getKey();
  if (!key && !window.__fakeGemini) throw new Error('Ajoutez votre clé Gemini dans les Réglages.');
  return key;
}

function parse(response) {
  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('').trim();
  if (!text) throw new Error("Gemini n'a rien renvoyé.");
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new Error('Réponse de Gemini illisible, réessayez.');
  }
}

// Envoie une consigne à Gemini, précédée des images s'il y en a, et renvoie l'objet JSON décrit par le schéma.
async function ask(files, text, schema, maxSide = 1600) {
  const key = needKey();
  const parts = [];
  for (const file of files) {
    const image = await shrink(file, maxSide);
    parts.push({ inlineData: { mimeType: image.type || 'image/jpeg', data: await toBase64(image) } });
  }
  parts.push({ text });
  const contents = [{ role: 'user', parts }];
  let response;
  try {
    response = await call({ contents, generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema } }, key);
  } catch (err) {
    // Schéma refusé par cette version de l'API : on redemande du JSON simple, la consigne décrit déjà les champs.
    if (err.status !== 400 || err.keyError) throw err;
    response = await call({ contents, generationConfig: { responseMimeType: 'application/json' } }, key);
  }
  return parse(response);
}

// Requête libre (sommelier) : renvoie la réponse brute de Gemini, avec les mêmes relances.
// fallback : passer directement à l'autre modèle gratuit.
export async function generate(body, { fallback = false } = {}) {
  return call(body, needKey(), fallback ? TRIES.filter(([m]) => m === FALLBACK) : TRIES);
}

// ---------- Lecture d'étiquettes ----------
export const REGIONS = [
  'Alsace', 'Beaujolais', 'Bordeaux', 'Bourgogne', 'Champagne', 'Corse', 'Jura', 'Languedoc', 'Loire', 'Provence',
  'Roussillon', 'Savoie', 'Sud-Ouest', 'Vallée du Rhône', 'Vin de France', 'Italie', 'Espagne', 'Autre',
];

const LABEL_SCHEMA = {
  type: 'object',
  properties: {
    lisible: { type: 'boolean' },
    bouteilles: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          correspond_a: { type: ['string', 'null'] },
          producteur: { type: ['string', 'null'] },
          appellation: { type: ['string', 'null'] },
          cuvee: { type: ['string', 'null'] },
          couleur: { type: 'string', enum: ['rouge', 'blanc', 'rose'] },
          style: { type: ['string', 'null'] },
          millesime: { type: ['integer', 'null'] },
          contenance_cl: { type: ['number', 'null'] },
          quantite: { type: 'integer' },
          region: { type: ['string', 'null'] },
          cepages: { type: ['string', 'null'] },
          bio: { type: 'boolean' },
          garde_debut: { type: ['integer', 'null'] },
          garde_fin: { type: ['integer', 'null'] },
          accords: { type: ['string', 'null'] },
        },
        required: ['correspond_a', 'producteur', 'appellation', 'cuvee', 'couleur', 'style', 'millesime', 'contenance_cl',
          'quantite', 'region', 'cepages', 'bio', 'garde_debut', 'garde_fin', 'accords'],
      },
    },
  },
  required: ['lisible', 'bouteilles'],
};

const labelPrompt = (year, cellar) => `Tu es sommelier. Les images montrent une ou plusieurs bouteilles de vin (étiquette, contre-étiquette ou plusieurs bouteilles côte à côte). Nous sommes en ${year}.
Réponds uniquement par un objet JSON avec ces champs :
- lisible : false si les images ne montrent aucune bouteille de vin identifiable, sinon true.
- bouteilles : une entrée par vin différent (même producteur, même cuvée, même millésime = une seule entrée), avec :
  - correspond_a : si ce vin est déjà dans ma cave (liste ci-dessous : même producteur, même appellation, même cuvée et même millésime), recopie son identifiant exactement ; sinon null.
  - producteur : domaine, château ou maison, tel qu'écrit sur l'étiquette (sans majuscules partout).
  - appellation : l'appellation ou l'indication géographique (ex. « Saint-Émilion Grand Cru », « Alsace Riesling », « IGP Pays d'Oc »).
  - cuvee : le nom de cuvée s'il y en a un (ex. « Les Bécasses », « Vieilles Vignes »), sans guillemets ; sinon null.
  - couleur : rouge, blanc ou rose.
  - style : « liquoreux », « moelleux », « vin jaune », « vin de paille » ou « effervescent » si c'est le cas, sinon null.
  - millesime : l'année lue sur l'étiquette ; null si absente ou illisible (n'invente pas).
  - contenance_cl : la contenance en centilitres (75, 37.5, 50, 62, 150…), 75 si elle n'est pas lisible.
  - quantite : le nombre de bouteilles identiques visibles, 1 au moins.
  - region : recopie exactement l'une de : ${REGIONS.join(', ')}.
  - cepages : les cépages, lus sur la contre-étiquette ou d'après ce que tu sais de l'appellation et du domaine (ex. « Grenache, Syrah, Mourvèdre »).
  - bio : true si l'étiquette indique un vin biologique ou en biodynamie.
  - garde_debut, garde_fin : la période où ce vin sera le meilleur à boire, en années (ex. 2026 et 2030), d'après l'appellation, le millésime et le style.
  - accords : 3 ou 4 plats qui iront bien, séparés par des virgules.

Ma cave (identifiant | producteur | appellation | cuvée | millésime) :
${cellar.join('\n') || '(vide)'}`;

// Lit une ou plusieurs photos de bouteilles. cellar : lignes « id | producteur | appellation | cuvée | millésime ».
export const readLabel = (files, cellar, year = new Date().getFullYear()) => ask(files, labelPrompt(year, cellar), LABEL_SCHEMA, 1600);

// ---------- Valeur des bouteilles ----------
const VALUE_SCHEMA = {
  type: 'object',
  properties: {
    vins: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'string' }, valeur: { type: ['integer', 'null'] } }, required: ['id', 'valeur'] },
    },
  },
  required: ['vins'],
};

const valuePrompt = (year, lines) => `Tu es caviste en France. Nous sommes en ${year}.
Pour chaque vin de la liste, estime le prix auquel on trouverait aujourd'hui une bouteille de ce millésime et de ce format chez un caviste ou un site de vente de vins en France, en euros TTC.
Réponds uniquement par un objet JSON : vins, une entrée par ligne de la liste, avec :
- id : l'identifiant du vin, recopié exactement.
- valeur : le prix estimé d'une bouteille, en euros, nombre entier. Si tu ne connais pas ce vin précisément (petit domaine, marque, cuvée de négoce, sans millésime), donne le prix courant d'un vin de la même catégorie : appellation ou Vin de France, couleur, région, type de producteur. Une estimation approximative vaut mieux que rien : null seulement si la ligne ne décrit pas un vin.

Vins (identifiant | couleur | région | producteur | appellation et cuvée | millésime | format) :
${lines.join('\n')}`;

// Estime la valeur d'une bouteille de chaque vin. lines : lignes « id | couleur | région | producteur | appellation | millésime | format ».
export const estimateValues = (lines, year = new Date().getFullYear()) => ask([], valuePrompt(year, lines), VALUE_SCHEMA);
