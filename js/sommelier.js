// Sommelier : conversation avec Gemini sur la cave. Gemini reçoit l'inventaire à jour à chaque question
// (il ne peut donc ni l'oublier ni l'inventer) et agit par des fonctions : montrer des vins, préparer une sortie,
// un ajout ou une correction. Rien n'est enregistré sans le geste de l'utilisateur sur la fiche affichée.
import * as store from './store.js';
import * as cellar from './cellar.js';
import { generate, shrink, toBase64, REGIONS } from './gemini.js';

const THINKING = { thinkingConfig: { thinkingLevel: 'medium' } };
let actions = [];

const wineOrError = id => {
  const w = cellar.getWine(id);
  if (!w) throw new Error(`Aucun vin n'a l'identifiant « ${id} » : recopie un identifiant de la liste.`);
  return w;
};

const FIELDS = {
  producteur: { type: 'string' }, appellation: { type: 'string' }, cuvee: { type: 'string', description: 'Nom de cuvée, sans guillemets.' },
  couleur: { type: 'string', enum: ['rouge', 'blanc', 'rose'] },
  style: { type: 'string', description: '« liquoreux », « moelleux », « vin jaune », « vin de paille », « effervescent », ou vide.' },
  millesime: { type: 'integer' }, contenance_cl: { type: 'number' }, region: { type: 'string', enum: REGIONS },
  cepages: { type: 'string' }, garde_debut: { type: 'integer' }, garde_fin: { type: 'integer' },
  accords: { type: 'string' }, remarques: { type: 'string' },
};

// Champs de Gemini → champs d'un vin de l'appli.
function toWine(a) {
  const out = {};
  const map = {
    producteur: 'producer', appellation: 'appellation', cuvee: 'cuvee', couleur: 'color', style: 'style', millesime: 'vintage',
    contenance_cl: 'size', region: 'region', cepages: 'grapes', garde_debut: 'from', garde_fin: 'to', accords: 'pairing', remarques: 'notes',
  };
  for (const [k, f] of Object.entries(map)) if (a[k] !== undefined && a[k] !== '') out[f] = a[k];
  return out;
}

const TOOLS = {
  montrer_vins: {
    description: "Affiche sous ta réponse les fiches des vins de la cave que tu recommandes ou dont tu parles, dans l'ordre de préférence (4 au plus). À appeler dès que tu proposes des bouteilles.",
    parameters: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } } }, required: ['ids'] },
    run(a) {
      const ids = (a.ids ?? []).filter(id => cellar.getWine(id)).slice(0, 4);
      if (!ids.length) throw new Error('Aucun identifiant reconnu : recopie les identifiants de la liste.');
      actions.push({ type: 'show', ids });
      return { affiches: ids.length };
    },
  },
  preparer_sortie: {
    description: "Prépare la sortie de bouteilles d'un vin (bue, offerte…). Rien n'est enregistré : l'appli affiche une fiche que l'utilisateur confirme.",
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Identifiant du vin dans la liste.' },
        quantite: { type: 'integer', description: '1 par défaut.' },
        motif: { type: 'string', enum: ['bu', 'offert', 'autre'] },
        date: { type: 'string', description: "AAAA-MM-JJ ; aujourd'hui si rien n'est dit." },
      },
      required: ['id', 'motif'],
    },
    run(a) {
      const w = wineOrError(a.id);
      const qty = Math.max(1, a.quantite ?? 1);
      if (w.qty < 1) throw new Error(`Il ne reste aucune bouteille de ${cellar.fullLabel(w)}.`);
      actions.push({ type: 'out', id: w.id, qty: Math.min(qty, w.qty), reason: a.motif, date: /^\d{4}-\d{2}-\d{2}$/.test(a.date ?? '') ? a.date : store.todayStr() });
      return { prete: true, vin: cellar.fullLabel(w), en_cave_avant: w.qty, consigne: "Une fiche s'affiche : l'utilisateur doit la valider. Ne dis pas que c'est fait." };
    },
  },
  preparer_ajout: {
    description: "Prépare l'ajout de bouteilles : d'un vin déjà dans la liste (donne son id et la quantité) ou d'un nouveau vin (donne tous les champs que tu connais). Rien n'est enregistré : l'utilisateur valide la fiche.",
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Identifiant si le vin est déjà dans la liste (même producteur, appellation, cuvée et millésime).' }, quantite: { type: 'integer' }, ...FIELDS },
      required: ['quantite'],
    },
    run(a) {
      const qty = Math.max(1, a.quantite ?? 1);
      if (a.id) {
        const w = wineOrError(a.id);
        actions.push({ type: 'add', id: w.id, qty });
        return { prete: true, vin: cellar.fullLabel(w), en_cave_avant: w.qty };
      }
      const draft = toWine(a);
      if (!draft.producer || !draft.appellation) throw new Error('Il faut au moins le producteur et l\'appellation.');
      const same = cellar.findSame({ vintage: null, ...draft });
      if (same) {
        actions.push({ type: 'add', id: same.id, qty });
        return { prete: true, note: `Ce vin existe déjà (id ${same.id}) : ajout de ${qty} bouteille(s) à ce vin.` };
      }
      actions.push({ type: 'new', draft: { color: 'rouge', region: 'Autre', size: 75, ...draft, qty } });
      return { prete: true, nouveau_vin: true };
    },
  },
  preparer_modification: {
    description: "Prépare la correction d'un vin de la liste (millésime, cuvée, garde, quantité exacte…). Rien n'est enregistré : l'utilisateur valide la fiche.",
    parameters: {
      type: 'object',
      properties: { id: { type: 'string' }, quantite: { type: 'integer', description: 'Nouvelle quantité exacte en cave.' }, ...FIELDS },
      required: ['id'],
    },
    run(a) {
      const w = wineOrError(a.id);
      const changes = toWine(a);
      if (a.quantite != null) changes.qty = Math.max(0, a.quantite);
      if (!Object.keys(changes).length) throw new Error('Aucun champ à modifier.');
      actions.push({ type: 'edit', id: w.id, changes });
      return { prete: true, vin: cellar.fullLabel(w) };
    },
  },
};

const DECLARATIONS = Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, parameters: t.parameters }));

function instructions(appName) {
  const today = store.todayStr();
  const long = new Date(`${today}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const list = cellar.inCellar().sort(cellar.byPriority).map(cellar.promptLine);
  const moves = store.idx.moves.slice(0, 25).map(m => `${m.date} | ${cellar.REASONS[m.reason] ?? m.reason} | ${m.qty > 0 ? '+' : ''}${m.qty} | ${m.label}`);
  return `Tu es le sommelier de « ${appName} », l'application où l'utilisateur gère sa cave à vin personnelle. Nous sommes le ${long} (${today}).
- Tutoie l'utilisateur. Réponds en français, brièvement, en Markdown simple (gras, listes courtes).
- Pour un accord mets-vins, choisis dans SA cave (liste ci-dessous) : explique en une ou deux phrases pourquoi (accord, âge, maturité) et appelle montrer_vins avec tes choix, du meilleur au moins bon. À accord comparable, préfère un vin « À boire en priorité ». Ne propose jamais un vin absent de la liste, sauf si l'utilisateur demande un conseil général.
- Dès que tu parles d'un vin de la cave, même d'un seul, appelle montrer_vins : c'est ainsi que l'appli affiche sa fiche, avec le lien. N'écris jamais d'identifiant dans ta réponse.
- La maturité de chaque vin est calculée par l'appli d'après sa période de garde : fie-toi à elle.
- Quand l'utilisateur dit qu'il a bu, ouvert, sorti ou offert une bouteille, appelle preparer_sortie. Pour des bouteilles achetées ou reçues, preparer_ajout (avec l'id si le vin est déjà dans la liste, même s'il n'en reste plus). Pour corriger une fiche, preparer_modification. Une photo jointe montre en général une bouteille : lis l'étiquette.
- Après une de ces fonctions, dis que la fiche est prête à valider ; ne dis jamais que c'est enregistré.
- Si tu hésites entre plusieurs vins de la liste, pose la question plutôt que de deviner.

Cave (identifiant | couleur | région | producteur | appellation « cuvée » | millésime | format | quantité | garde | maturité | cépages | accords | remarques), à ouvrir en priorité d'abord :
${list.join('\n') || '(vide)'}

Derniers mouvements (date | motif | quantité | vin) :
${moves.join('\n') || '(aucun)'}`;
}

// Ce qu'affiche l'appli pendant que Gemini agit.
export const STEPS = {
  montrer_vins: 'Je sors les fiches…', preparer_sortie: 'Je prépare la sortie…', preparer_ajout: "Je prépare l'ajout…", preparer_modification: 'Je prépare la correction…',
};

// Gemini écrit parfois l'appel de fonction dans son texte (« <call:default_api:montrer_vins{ids:[…]}> ») au lieu de l'appeler.
const LEAKED_CALL = /<?\bcall:[\w.:]+\{[^}]*\}>?/g;
const leaked = c => !c.parts.some(p => p.functionCall) && c.parts.some(p => typeof p.text === 'string' && !p.thought && p.text.search(LEAKED_CALL) >= 0);

// Texte sans accents ni ponctuation, entouré d'espaces : pour retrouver un nom de vin dans une réponse.
const norm = s => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^0-9a-z]+/g, ' ').trim()} `;

// Gemini n'appelle pas toujours montrer_vins : il écrit l'identifiant ou le nom complet du vin, ou annonce la fiche sans la montrer.
// Sans aucune fiche préparée, l'appli montre elle-même les vins cités par leur identifiant (retiré du texte)
// ou leur nom complet, et le vin dont parle la question (about). Renvoie le texte nettoyé.
function showCited(text, about) {
  const plain = norm(text);
  const named = cellar.inCellar().map(w => [plain.indexOf(norm(cellar.fullLabel(w))), w.id]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).map(([, id]) => id);
  const ids = [];
  for (const id of [...(text.match(/\b[0-9a-z]{10}\b/g) ?? []), ...named, ...about]) if (cellar.getWine(id) && !ids.includes(id)) ids.push(id);
  if (!ids.length) return text;
  actions.push({ type: 'show', ids: ids.slice(0, 4) });
  return ids.reduce((t, id) => t.replace(new RegExp(`\\s*\\(?\\s*(?:id\\s*:?\\s*)?\`?${id}\`?\\s*\\)?`, 'g'), ''), text);
}

// Pose une question (avec des photos facultatives). history : la conversation au format Gemini, complétée ici.
// about : identifiants des vins dont parle la question (question posée depuis une fiche).
// Renvoie { text, actions } ; actions : [{ type: 'show', ids } | { type: 'out', id, qty, reason, date } | { type: 'add', id, qty } | { type: 'new', draft } | { type: 'edit', id, changes }].
export async function ask(history, question, { files = [], appName = 'Cave', onStep, about = [] } = {}) {
  const start = history.length;
  actions = [];
  const parts = [];
  for (const f of files) {
    const img = await shrink(f, 1280);
    parts.push({ inlineData: { mimeType: img.type || 'image/jpeg', data: await toBase64(img) } });
  }
  parts.push({ text: question || 'Que vois-tu sur cette photo ?' });
  history.push({ role: 'user', parts });
  try {
    for (let round = 0; round < 6; round++) {
      const body = {
        systemInstruction: { parts: [{ text: instructions(appName) }] },
        contents: history,
        tools: [{ functionDeclarations: DECLARATIONS }],
        generationConfig: THINKING,
      };
      // Gemini renvoie parfois une réponse vide (fin « STOP » sans un mot), ou un appel de fonction écrit dans le texte :
      // on redemande, puis à l'autre modèle.
      let res, content;
      for (let attempt = 0; attempt < 3 && (!content?.parts?.length || leaked(content)); attempt++) {
        res = await generate(body, { fallback: attempt === 2 });
        content = res?.candidates?.[0]?.content;
      }
      if (!content?.parts?.length) {
        const why = res?.promptFeedback?.blockReason ?? res?.candidates?.[0]?.finishReason;
        throw new Error(why && why !== 'STOP' ? `Gemini a refusé de répondre (${why}) : reformule la question.` : "Gemini n'a rien répondu, réessaie dans un instant.");
      }
      history.push({ role: 'model', ...content });
      const calls = content.parts.filter(p => p.functionCall);
      if (!calls.length) {
        let text = content.parts.filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('').trim();
        if (!actions.length) text = showCited(text, about);
        // Appel encore écrit dans le texte après trois essais : showCited en a déjà repris les identifiants, on retire le reste.
        text = text.replace(LEAKED_CALL, '').trim();
        return { text: text || (actions.length ? 'Voici ce que je te propose :' : "Je n'ai pas de réponse : reformule la question."), actions };
      }
      const responses = calls.map(({ functionCall: fc }) => {
        onStep?.(STEPS[fc.name] ?? 'Je regarde ta cave…');
        let response;
        try {
          response = TOOLS[fc.name] ? TOOLS[fc.name].run(fc.args ?? {}) : { erreur: `Fonction inconnue : ${fc.name}` };
        } catch (err) {
          response = { erreur: err.message };
        }
        return { functionResponse: { name: fc.name, response, ...(fc.id ? { id: fc.id } : {}) } };
      });
      history.push({ role: 'user', parts: responses });
    }
    throw new Error("Gemini n'a pas abouti : reformule plus simplement.");
  } catch (err) {
    history.length = start;
    throw err;
  }
}
