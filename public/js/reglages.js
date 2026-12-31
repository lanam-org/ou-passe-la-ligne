// reglages.js — ce que l'enseignant·e peut adapter, sans toucher au code.
//
//   · la DURÉE : trois formats prêts (35, 50 et 100 min) ou sur mesure, puis chaque
//     étape à la minute près, avant ou pendant la séance ;
//   · les QUESTIONS : chacune des 33 questions de la banque se pose (requise ou
//     facultative) ou non, et l'enseignant·e peut en ajouter ;
//   · les OPTIONS : des documents en plus (un article de magazine), avec leurs questions ;
//   · les CORRECTIONS : un fait, un texte ou une source qui change avec le temps
//     se corrige ici, avec sa raison, sans effacer l'original ;
//   · le CHRONO de la classe : démarrer, mettre en pause, reprendre.
//
// Tout tient dans un objet « réglages » : celui de l'enseignant·e (sa version,
// réutilisée à chaque nouvelle séance) est copié dans la séance à sa création,
// puis peut changer pendant la séance. Les équipes lisent les réglages de LEUR
// séance : un changement en cours de partie arrive chez elles en direct. Les
// réponses attendues, elles, n'y sont jamais (separerReponses, plus bas).
//
// Fonctions pures, sans affichage : la page élève et la page enseignant·e
// calculent exactement la même chose.

import { esc } from './outils.js';
import { repondu } from './jeu.js';

const copie = (o) => JSON.parse(JSON.stringify(o));

/* ------------------------------------------------------------ les formats */

// Le socle de tous les formats : dix questions écrites et quatre orales. Un format ne précise que ce qui
// en diffère (50 min rend quatre écrites facultatives ; deux périodes ajoute les questions de reprise).
// F3.4 : pourquoi ces trois documents, avant le verdict (retour d'essai, 21 déc. 2026)
const ECRITES_STANDARD = ['F1.2', 'F2.1', 'F2.4', 'F3.4', 'F3.2', 'F4.3', 'F5.1', 'F5.4', 'F6.1', 'F8.1', 'F8.2'];
const ORALES_STANDARD = ['F7.1', 'F7.2', 'F7.5', 'F7.8'];

// 50 minutes est le standard : une période de 75 minutes est déjà trop longue dans bien des écoles.
const QUESTIONS_50 = { 'F1.2': 'requise', 'F2.1': 'facultative', 'F2.4': 'facultative', 'F3.4': 'requise', 'F3.2': 'requise', 'F4.3': 'requise',
  'F5.1': 'facultative', 'F5.4': 'requise', 'F6.1': 'facultative', 'F8.1': 'facultative', 'F8.2': 'requise',
  'F2.7': 'facultative', 'F6.2': 'facultative', 'F7.1': 'on', 'F7.2': 'on', 'F7.5': 'off', 'F7.8': 'on' };
// « Agir aujourd'hui » (retours d'expert, 4 déc. 2026) : ses minutes sont prises sur le retour sur la démarche
// les étapes 4 et 5 fusionnées (retours d'essai, 21 et 22 déc. 2026) : « Prendre position » garde le temps des deux
const MINUTES_50 = { arrivee: 3, marche: 7, dossier: 8, trace: 15, bilan: 3, agir: 4, debrief: 5, avis: 3 };

export const FORMATS = {
  courte: {
    nom: 'Courte · 35 min', resume: 'Le cœur du jeu : trois questions requises et une seule à l\'oral.',
    miseEnRoute: 3, minutes: { arrivee: 2, marche: 5, dossier: 6, trace: 11, bilan: 2, agir: 3, debrief: 3, avis: 3 },
    questions: { 'F1.2': 'requise', 'F2.1': 'off', 'F2.4': 'off', 'F3.4': 'facultative', 'F3.2': 'facultative', 'F4.3': 'requise',
      'F5.1': 'off', 'F5.4': 'requise', 'F6.1': 'off', 'F8.1': 'off', 'F8.2': 'facultative', 'F7.1': 'on', 'F7.2': 'off', 'F7.5': 'off',
      'F2.7': 'off', 'F6.2': 'off', 'F7.8': 'off' }
  },
  standard: {
    nom: 'Standard · 50 min', resume: 'Une période : six questions requises, sept facultatives, trois à l\'oral.',
    miseEnRoute: 5, minutes: MINUTES_50, questions: QUESTIONS_50
  },
  deux: {
    nom: 'Deux périodes · 100 min', resume: 'Les 33 questions : onze requises, les questions de reprise facultatives. Coupure conseillée après le dossier (étape 3).',
    // la coupure : après le dossier ; la ligne et les points de vue se font dans la même période (étapes 4 et 5 fusionnées)
    miseEnRoute: 10, coupure: 'dossier',
    minutes: { arrivee: 4, marche: 13, dossier: 15, trace: 27, bilan: 9, agir: 10, debrief: 12, avis: 3 },
    questions: { 'F2.2': 'facultative', 'F2.3': 'facultative', 'F2.5': 'facultative', 'F2.6': 'facultative', 'F2.7': 'facultative',
      'F3.3': 'facultative', 'F4.1': 'facultative', 'F4.2': 'facultative', 'F4.4': 'facultative',
      'F5.2': 'facultative', 'F5.3': 'facultative', 'F6.2': 'facultative', 'F6.3': 'facultative',
      'F7.3': 'on', 'F7.4': 'on', 'F7.6': 'on' }
  },
  // la durée totale au choix ; les minutes de chaque étape suivent les proportions du standard
  mesure: {
    nom: 'Sur mesure', resume: 'La durée de votre choix. De 40 à 89 min : les questions du Standard, avec plus de temps à chaque étape ; dès 90 min : toutes les questions, en deux périodes ; sous 40 min : la version courte. Vous ajustez ensuite question par question.',
    miseEnRoute: 5, minutes: MINUTES_50, questions: QUESTIONS_50
  }
};

/**
 * Réglages « sur mesure » : `total` minutes réparties comme le standard (mise en route
 * comprise), chaque étape au moins une minute. Les questions : celles du format le plus proche.
 */
export function reglagesSurMesure(base, total, garder = {}) {
  const r = reglagesDuFormat(base, 'mesure', garder);
  const t = Math.max(15, Math.min(240, Math.round(Number(total) || 50)));
  const proche = formatProche(t);
  if (proche) r.questions = reglagesDuFormat(base, proche, garder).questions;
  const etapes = Object.keys(MINUTES_50).filter((k) => k !== 'avis');
  const somme = etapes.reduce((s, k) => s + MINUTES_50[k], 0) + FORMATS.standard.miseEnRoute;
  r.miseEnRoute = Math.max(1, Math.round(FORMATS.standard.miseEnRoute * t / somme));
  const reste = t - r.miseEnRoute;
  etapes.forEach((k) => { r.minutes[k] = Math.max(1, Math.round(MINUTES_50[k] * reste / (somme - FORMATS.standard.miseEnRoute))); });
  // l'arrondi peut décaler d'une minute ou deux : le débrief absorbe l'écart
  const ecart = t - r.miseEnRoute - etapes.reduce((s, k) => s + r.minutes[k], 0);
  r.minutes.debrief = Math.max(1, r.minutes.debrief + ecart);
  return r;
}

/** Le format le plus proche d'une durée : la version courte sous 40 min, celle des deux périodes dès 90 min. */
export const formatProche = (t) => (t < 40 ? 'courte' : t >= 90 ? 'deux' : null);
/** La durée totale de réglages (mise en route comprise, sans le questionnaire). */
export const totalReglages = (r) => (Number(r?.miseEnRoute) || 0)
  + Object.entries(migrerMinutes(r?.minutes)).filter(([k]) => k !== 'avis' && Object.hasOwn(MINUTES_50, k)).reduce((s, [, m]) => s + (Number(m) || 0), 0);

/**
 * Des minutes d'avant le Playtest 4 (deux étapes, « trace » et « comp ») : les deux s'additionnent dans « Prendre
 * position », la nouvelle étape 4. Ne modifie pas `m`.
 */
export function migrerMinutes(m) {
  const x = { ...(m || {}) };
  if (!Object.hasOwn(x, 'comp')) return x;
  const t = Number(x.trace), k = Number(x.comp);
  const somme = (Number.isFinite(t) ? t : 0) + (Number.isFinite(k) ? k : 0);
  if (somme > 0) x.trace = Math.min(90, somme);
  delete x.comp;
  return x;
}

/** Le mode d'une question de la banque : 'ecrite', 'orale', 'geste' (F3.1, le tri) ou 'enseignant' (F1.1). */
export function modeQuestion(q) {
  if (q.id === 'F3.1') return 'geste';
  if (q.id === 'F1.1') return 'enseignant';
  if (q.id.startsWith('F7.')) return 'orale';
  return 'ecrite';
}

// Le chiffre d'une question de la banque dit son étape : F2.x, l'exploration… F4.x et F5.x, « Prendre position » (les
// étapes 4 et 5 sont fusionnées depuis le Playtest 4) ; F6.x, la décision de 1970 (cinquième) ; F8.x, « Agir aujourd'hui »
// (sixième) ; F7.x, le retour sur la démarche (septième). Les identifiants enregistrés ne changent pas ; une question
// peut aussi dire son étape elle-même (champ `etape` du contenu : F2.5 et F2.7 se posent à la cinquième).
const ETAPE_DU_CHIFFRE = { 1: 'arrivee', 2: 'marche', 3: 'dossier', 4: 'trace', 5: 'trace', 6: 'bilan', 7: 'debrief', 8: 'agir' };

/** L'étape d'une question de la banque : F2.x → l'exploration, etc. */
export const etapeQuestion = (c, q) => q.etape || ETAPE_DU_CHIFFRE[String(q.id)[1]] || c.etapes[Number(q.id[1]) - 1]?.id;

/**
 * Le numéro affiché d'une question de la banque : le numéro de son étape, puis son rang dans l'étape (« 2.4 »).
 * F8.1, posée à la sixième étape, s'affiche 6.1 ; F7.1, au retour sur la démarche (septième), 7.1. Sans
 * contenu, ou pour une question qui n'est pas de la banque (avant / après, ajout) : '' (à chacun son libellé).
 */
export function numeroQuestion(c, id) {
  const m = /^F(\d)\.(\d+)$/.exec(String(id));
  if (!m) return '';
  const banque = c?.banqueTous || c?.banque || [];
  const q = banque.find((b) => b.id === id);
  if (!q || !c?.etapes) return `${m[1]}.${m[2]}`;
  const et = etapeQuestion(c, q);
  const x = c.etapes.find((y) => y.id === et);
  const k = banque.filter((b) => /^F\d\.\d+$/.test(b.id) && etapeQuestion(c, b) === et).findIndex((b) => b.id === id) + 1;
  return x && k ? `${x.n}.${k}` : `${m[1]}.${m[2]}`;
}

// Des documents en plus, au choix de l'enseignant·e : ils entrent dans le dossier (étape 3) avec leurs questions.
// Un document ou une question de la banque qui porte `option` n'existe dans la séance que si l'option est choisie.
export const OPTIONS = {
  'nature-sauvage': { nom: 'Nature sauvage, automne 2026', resume: 'Le homard de Forillon ; les aires protégées des Premières Nations' }
};
const optionsConnues = (l) => (Array.isArray(l) ? l.filter((k) => Object.hasOwn(OPTIONS, k)) : []);
// une question en option se pose dès que son option est choisie : facultative à l'écrit, posée à l'oral
const etatOption = (q) => (modeQuestion(q) === 'orale' ? 'on' : 'facultative');

/** Choisit ou retire une option ; ses questions suivent (posées, ou retirées). */
export function choisirOption(base, r, cle, oui) {
  if (!Object.hasOwn(OPTIONS, cle)) return r;
  r.options = oui ? [...new Set([...optionsConnues(r.options), cle])] : optionsConnues(r.options).filter((k) => k !== cle);
  for (const q of base.banque) if (q.option === cle) r.questions[q.id] = oui ? etatOption(q) : 'off';
  return r;
}

/** L'état d'une question dans le socle commun, quand un format ne la précise pas. */
function etatStandard(q) {
  const m = modeQuestion(q);
  if (m === 'ecrite') return ECRITES_STANDARD.includes(q.id) ? 'requise' : 'off';
  if (m === 'orale') return ORALES_STANDARD.includes(q.id) ? 'on' : 'off';
  return 'fixe';
}

/** Réglages complets d'un format, prêts à être enregistrés. */
export function reglagesDuFormat(base, format = 'standard', garder = {}) {
  // hasOwn : un format « __proto__ » venu d'un fichier importé ne tombe pas sur Object.prototype
  const f = Object.hasOwn(FORMATS, format) ? FORMATS[format] : FORMATS.standard;
  const options = optionsConnues(garder.options);
  const questions = {};
  for (const q of base.banque) {
    if (etatStandard(q) === 'fixe') continue;
    // une enquête créée par l'enseignant·e (enquete/modele.js) dit l'état de chacune de ses questions (`defaut`) ;
    // en version courte, ses facultatives se retirent
    questions[q.id] = q.option ? (options.includes(q.option) ? etatOption(q) : 'off')
      : q.defaut ? (format === 'courte' && q.defaut === 'facultative' ? 'off' : q.defaut)
        : f.questions[q.id] || etatStandard(q);
  }
  return {
    format, miseEnRoute: f.miseEnRoute, minutes: { ...f.minutes }, questions,
    ajouts: garder.ajouts || [], corrections: garder.corrections || {}, options,
    // le temps qui reste, à l'écran des équipes : éteint par défaut (stressant, retours des enseignant·es)
    tempsEquipes: garder.tempsEquipes === true,
    // les deux questions avant / après (la mesure de ce que la partie change) : allumées par défaut
    avantApres: garder.avantApres !== false
  };
}

/** Complète des réglages partiels (anciens, ou venus d'un import) avec les valeurs du format. */
export function completer(base, r) {
  const d = reglagesDuFormat(base, r?.format, { options: r?.options });
  if (!r) return d;
  return {
    format: r.format || d.format,
    miseEnRoute: Number.isFinite(r.miseEnRoute) ? r.miseEnRoute : d.miseEnRoute,
    // seulement les étapes du jeu : une version d'avant la fusion des étapes 4 et 5 garde ses minutes, additionnées
    minutes: Object.fromEntries(Object.entries({ ...d.minutes, ...migrerMinutes(r.minutes) }).filter(([k]) => Object.hasOwn(d.minutes, k))),
    questions: { ...d.questions, ...(r.questions || {}) },
    ajouts: Array.isArray(r.ajouts) ? r.ajouts : [],
    corrections: r.corrections || {},
    options: optionsConnues(r.options),
    tempsEquipes: r.tempsEquipes === true,
    avantApres: r.avantApres !== false
  };
}

/* ------------------------------------------------------------ les corrections */

// Les champs affichés tels quels (ils contiennent du HTML d'origine) : une
// correction y est toujours ÉCHAPPÉE, pour qu'aucun texte saisi ne s'exécute
// chez les élèves.
const BRUTS = new Set(['complications.x', 'complications.quoi']);

// Les SEULS champs qu'une correction peut toucher : [clé, libellé, texte long].
// Une correction venue d'ailleurs (un fichier importé, la base) qui viserait un
// autre champ — un lien, le tracé d'un secteur, un identifiant — est ignorée.
const CHAMPS = {
  releves: [['t', 'Titre'], ['x', 'Texte', 1], ['s', 'Source']],
  documents: [['t', 'Titre'], ['x', 'Texte', 1], ['s', 'Source'], ['v', 'Verdict affiché après le tri', 1]],
  complications: [['t', 'Titre'], ['x', 'Texte', 1], ['s', 'Source'], ['quoi', 'Consigne', 1]],
  secteurs: [['fait', 'Fait affiché', 1], ['src', 'Source']],
  bilan: [['texte', 'Texte', 1], ['src', 'Source', 1]],
  ailleurs: [['t', 'Titre'], ['x', 'Texte', 1], ['s', 'Source']],
  banque: [['eleve', 'Question posée aux élèves', 1], ['attendu', 'Ce qu\'on attend (sous la question, chez les équipes)', 1], ['reponse', 'Réponse attendue', 1]]
};
const corrigeable = (groupe, champ) => Object.hasOwn(CHAMPS, groupe) && CHAMPS[groupe].some(([k]) => k === champ);

/** Ce qui se corrige, groupé comme à l'écran. Clé : « groupe|identifiant|champ ». */
export function corrigeables(base) {
  const sansBalises = (t) => String(t || '').replace(/<[^>]+>/g, '');
  const item = (groupe, id, titre, src) => ({ groupe, id, titre,
    champs: CHAMPS[groupe].map(([k, label, long]) => ({ cle: `${groupe}|${id}|${k}`, k, label, long: !!long,
      origine: sansBalises(src[k]) })) });
  return [
    { t: 'Documents de terrain (les relevés, étape 2)', items: base.releves.map((r, i) => item('releves', i, `Relevé ${i + 1} · ${r.t}`, r)) },
    { t: 'Documents du dossier (étape 3)', items: base.documents.map((d) => item('documents', d.id, d.t, d)) },
    { t: 'Points de vue (étape 4)', items: base.complications.map((x) => item('complications', x.id, x.t, x)) },
    { t: 'Secteurs de la carte', items: base.secteurs.map((s) => item('secteurs', s.id, s.nom, s)) },
    { t: 'La décision de 1970 (étape 5)', items: base.bilan.map((b, i) => item('bilan', i, b.t, b)) },
    { t: 'Ailleurs dans le monde (étape 6)', items: (base.ailleurs || []).map((a) => item('ailleurs', a.id, `${a.pays} · ${a.t}`, a)) },
    { t: 'Questions et réponses attendues', items: base.banque.map((q) => item('banque', q.id, `${q.id} · ${q.eleve || q.q}`,
      { ...q, eleve: q.eleve || q.q })) }
  ];
}

/* ------------------------------------------------------------ les réponses attendues, à part */

// Toute équipe qui a le code lit les réglages de sa séance : une réponse attendue
// n'y va jamais. Celles de l'enseignant·e (questions ajoutées, réponses corrigées)
// vivent dans un document à part, que seul·e l'enseignant·e lit (seance.js).
const reponseCorrigee = (cle) => /^banque\|[^|]+\|reponse$/.test(cle);

/** Coupe des réglages en deux : `publics` (la séance) et `reponses` (l'enseignant·e seulement). */
export function separerReponses(r) {
  const reponses = { ajouts: {}, corrections: {} };
  if (!r) return { publics: null, reponses };
  const publics = copie(r);
  for (const a of publics.ajouts || []) {
    if (a.reponse) reponses.ajouts[a.id] = a.reponse;
    delete a.reponse;
  }
  for (const cle of Object.keys(publics.corrections || {})) {
    if (!reponseCorrigee(cle)) continue;
    reponses.corrections[cle] = publics.corrections[cle];
    delete publics.corrections[cle];
  }
  return { publics, reponses };
}

/** L'inverse, côté enseignant·e : les réglages complets, réponses attendues remises. */
export function joindreReponses(r, reponses) {
  if (!r || !reponses) return r;
  const j = copie(r);
  for (const a of j.ajouts || []) if (reponses.ajouts?.[a.id]) a.reponse = reponses.ajouts[a.id];
  j.corrections = { ...(j.corrections || {}), ...(reponses.corrections || {}) };
  return j;
}

/** Le contenu, réglages appliqués. Ne modifie jamais `base`. */
export function appliquer(base, reglages) {
  const r = completer(base, reglages);
  const c = copie(base);
  // corrections
  for (const [cle, corr] of Object.entries(r.corrections || {})) {
    const [groupe, id, champ] = cle.split('|');
    if (!corrigeable(groupe, champ)) continue;
    const liste = c[groupe];
    if (!Array.isArray(liste)) continue;
    const cible = /^\d+$/.test(id) && groupe !== 'banque' ? liste[Number(id)] : liste.find((x) => x.id === id);
    if (!cible || typeof corr?.valeur !== 'string') continue;
    cible[champ] = BRUTS.has(`${groupe}.${champ}`) ? esc(corr.valeur) : corr.valeur;
    if (groupe === 'banque' && champ === 'eleve') cible.q = corr.valeur;
  }
  // les documents et les questions en option : seulement si l'enseignant·e les a choisis
  const choisies = new Set(r.options);
  // (gardés à part, tous : un document déjà retenu, une réponse déjà écrite restent lisibles si l'option s'éteint)
  const garde = (x) => !x.option || choisies.has(x.option);
  c.documentsTous = c.documents; c.documents = c.documents.filter(garde);
  c.banqueTous = c.banque; c.banque = c.banque.filter(garde);
  // minutes
  c.etapes = c.etapes.map((x) => ({ ...x, min: Math.max(1, Math.min(90, Number(r.minutes[x.id]) || x.min)) }));
  c.miseEnRoute = { ...c.miseEnRoute, min: r.miseEnRoute };
  // questions
  const ecrites = [], orales = [];
  for (const q of c.banque) {
    const m = modeQuestion(q);
    const etape = etapeQuestion(c, q);
    const e = r.questions[q.id];
    q.eleve ||= q.q;
    if (m === 'ecrite' && (e === 'requise' || e === 'facultative'))
      ecrites.push({ id: q.id, etape, eleve: q.eleve, attendu: q.attendu, reponse: q.reponse, sources: q.sources, requise: e === 'requise', quete: q.quete });
    if (m === 'orale' && e === 'on') orales.push({ id: q.id, eleve: q.eleve, reponse: q.reponse, sources: q.sources });
  }
  for (const a of r.ajouts || []) {
    if (!a || !a.id || !a.q) continue;
    // une question ajoutée aux « autres points de vue » d'avant le Playtest 4 se pose à « Prendre position »
    const q = { id: a.id, etape: a.etape === 'comp' ? 'trace' : a.etape, eleve: a.q, reponse: a.reponse || '', sources: a.source ? [a.source] : [],
      requise: !!a.requise, ajout: true };
    if (a.mode === 'orale') orales.push(q); else ecrites.push(q);
  }
  const ordre = (x) => c.etapes.findIndex((y) => y.id === x.etape);
  ecrites.sort((a, b) => ordre(a) - ordre(b));
  c.q = { ecrites, orales };
  c.reglages = r;
  c.tempsEquipes = r.tempsEquipes === true;
  c.avantApresQ = r.avantApres !== false ? (base.avantApres || []) : [];
  c.avantApresTous = base.avantApres || [];   // pour relire des réponses écrites avant qu'on éteigne le réglage
  // sur mesure, dès 90 minutes (celles appliquées) : deux périodes, la coupure après le tracé, comme « Deux périodes »
  c.coupure = FORMATS[r.format]?.coupure || (r.format === 'mesure' && c.miseEnRoute.min + totalPrevu(c) >= 90 ? FORMATS.deux.coupure : null);
  return c;
}

/* ------------------------------------------------------------ les questions, chez l'équipe */

/**
 * Une question écrite apparaît quand l'équipe a vu ce qui sert à y répondre :
 * F2.n après le relevé n, F3.x après le tri, F5.n après la complication n.
 * Une question ajoutée apparaît en arrivant à l'étape, sauf au dossier (après
 * le tri), à la marche (après le dernier relevé) et aux complications (après
 * la dernière).
 */
export function debloquee(q, e, c) {
  const m = /^F(\d)\.(\d)$/.exec(q.id);
  if (!m) {
    if (q.etape === 'dossier') return !!e.juge;
    if (q.etape === 'marche') return e.releves.length >= (c?.releves.length ?? 0);
    return true;
  }
  const n = Number(m[1]), k = Number(m[2]);
  // F2.n, posée à l'exploration : après le relevé qui la sert (son champ « sert ») ; à défaut, le relevé n.
  // (F2.5 et F2.7 se posent à la décision de 1970 depuis le Playtest 4 : leur étape le dit, elles sont libres.)
  if (n === 2 && (q.etape || 'marche') === 'marche') {
    const i = (c?.releves || []).findIndex((r) => (r.sert || []).includes(q.id));
    return e.releves.includes(i >= 0 ? i : k - 1);
  }
  // F3.x : après le verdict ; sauf F3.4, la justification du choix, posée AVANT (retour d'essai, 21 déc. 2026)
  if (n === 3) return q.id === 'F3.4' || !!e.juge;
  // F5.n : après le point de vue n (dans « Prendre position », une fois la ligne arrêtée)
  if (n === 5) return e.comps >= k;
  return true;
}

/** Les questions écrites d'une étape, déjà visibles pour cette équipe. */
export const questionsVisibles = (c, e, etapeId) =>
  (c.q?.ecrites || []).filter((q) => q.etape === etapeId && debloquee(q, e, c));

/** Vrai si toutes les questions REQUISES visibles de l'étape ont une réponse. */
export const requisesOK = (c, e, etapeId) => questionsVisibles(c, e, etapeId).every((q) => !q.requise || repondu(e, q.id));

/**
 * Les questions d'étapes déjà passées restées sans réponse : une question
 * ajoutée (ou rendue requise) en cours de partie, par exemple. Les questions
 * facultatives laissées de côté ne reviennent pas.
 */
export function aRattraper(c, e) {
  return (c.q?.ecrites || []).filter((q) => {
    const i = c.etapes.findIndex((x) => x.id === q.etape);
    return i > -1 && i < e.etape && (q.requise || q.ajout) && debloquee(q, e, c) && !repondu(e, q.id);
  });
}

/* ------------------------------------------------------------ le chrono de la classe */

// chrono = { debut, pause, pauses: [{ a, b }, …] } — tout en millisecondes.
// (Des objets, pas des paires [a, b] : Firestore refuse un tableau dans un tableau.)

const chevauche = (a, b, x, y) => Math.max(0, Math.min(b, y) - Math.max(a, x));

/** Temps de pause compris entre deux instants. */
export function enPause(chrono, de, a) {
  if (!chrono) return 0;
  let t = (chrono.pauses || []).reduce((s, p) => s + chevauche(de, a, p.a, p.b), 0);
  if (chrono.pause) t += chevauche(de, a, chrono.pause, a);
  return t;
}

/** Temps écoulé au chrono de la classe, pauses retirées. */
export function ecoule(chrono, maintenant = Date.now()) {
  if (!chrono?.debut) return 0;
  return Math.max(0, maintenant - chrono.debut - enPause(chrono, chrono.debut, maintenant));
}

/** Temps passé par l'équipe dans son étape en cours, pauses de la classe retirées. */
export function tempsDansEtape(e, chrono, maintenant = Date.now()) {
  const de = e.entree || maintenant;
  return Math.max(0, maintenant - de - enPause(chrono, de, maintenant));
}

export const totalPrevu = (c) => c.etapes.filter((x) => x.id !== 'avis').reduce((s, x) => s + x.min, 0);

/** Ce qu'il reste à l'équipe dans son étape en cours, en ms (négatif : temps prévu dépassé). */
export function resteEtape(c, e, chrono, maintenant = Date.now()) {
  const x = c.etapes[e.etape];
  if (!x) return 0;
  return x.min * 60000 - (e.temps?.[x.id] || 0) - tempsDansEtape(e, chrono, maintenant);
}

/** L'étape où se trouvent le plus d'équipes encore en jeu (pour « +5 min à l'étape de la classe »). */
export function etapeDeLaClasse(c, equipes) {
  const n = {};
  for (const e of equipes) if (!e.fini) n[e.etape] = (n[e.etape] || 0) + 1;
  const i = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  return i == null ? null : c.etapes[Number(i)];
}
