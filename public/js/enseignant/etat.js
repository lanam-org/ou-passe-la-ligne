// enseignant/etat.js — ce que partagent les écrans de l'espace enseignant.
//
// Une seule source de vérité, l'objet `etat` : enseignant.js le modifie (une
// séance s'ouvre, une équipe avance, les réglages changent) ; les écrans
// (direct.js, debrief.js…) le lisent et rendent du HTML, sans rien écrire.

import * as J from '../jeu.js';
import * as Rg from '../reglages.js';
import { chargerContenu } from '../outils.js';

/** Le contenu d'origine, avec le guide de l'enseignant·e (réponses attendues, notes). */
export const base = await chargerContenu({ guide: true });

export const etat = {
  code: null,        // la séance ouverte ; null : l'accueil « Vos séances »
  S: null,           // son document : réglages, chrono, message, bravos
  reponses: null,    // ses réponses attendues, à part (seance.js) ; null tant qu'elles ne sont pas lues
  EQ: [], AV: [],    // ses équipes et ses avis, en direct
  MOI: null,         // l'identité de l'enseignant·e
  choisie: null,     // l'équipe dont on lit le détail
  onglet: 'direct',
  // le contenu réglé pour la séance (voir appliquerReglages)
  c: null, B: {}, ecrites: [], etapesJeu: []
};

/** Ce qui ne vit qu'à l'écran : sections ouvertes, confirmations en attente, l'éditeur de réglages. */
export const ui = { cacheAttendu: false, effacer: false, projection: false, ouverts: new Set(), effacerListe: null,
  effacerVersion: false, maVersion: null, ed: null, chronoLance: '', pastilles: true, confirmeOnglet: null, qrGrand: false, rechercheOuverte: false, projProg: false,
  comparer: [], voir1970: false,
  // la carte de la classe (Playtest 7) : 'zone' (la plus choisie) ou 'hors' ; la ligne de 1970 ; le secteur détaillé
  classeVue: 'zone', classe1970: false, classeSect: null,
  decouvrir: false };   // decouvrir : « Découvrir le jeu », le déroulement montré à l'accueil, sans séance

/**
 * Redessiner l'écran, ouvrir une séance, revenir à l'accueil : enseignant.js
 * branche ces trois gestes au démarrage. Un écran les appelle sans dépendre de lui.
 */
export const page = { rendre: (force) => {}, ouvrir: (code) => {}, accueil: (erreur) => {} };

/** Les réglages complets de la séance ouverte : ceux que lisent les équipes, plus les réponses attendues. */
export const configSeance = () => Rg.joindreReponses(etat.S?.config, etat.reponses);

let empreinte = '';
/** Recalcule le contenu de la séance quand ses réglages changent. Vrai si quelque chose a changé. */
export function appliquerReglages(config) {
  const k = JSON.stringify(config || null);
  if (etat.c && k === empreinte) return false;
  empreinte = k;
  const c = Rg.appliquer(base, config || null);
  etat.c = c;
  etat.B = Object.fromEntries((c.banqueTous || c.banque).map((q) => [q.id, q]));
  etat.ecrites = J.questionsEcrites(c);
  etat.etapesJeu = c.etapes.filter((x) => x.id !== 'avis');
  return true;
}
appliquerReglages(null);

/** La séance ouverte reste ouverte après un rafraîchissement (dans ce navigateur seulement). */
const CLE = 'forillon:seance-prof';
// la séance ouverte se rouvre seule après un rechargement, mais seulement le temps d'une période (2 h) :
// au-delà, on arrive sur « Vos séances »
const REPRISE_MS = 2 * 3600000;
export const seanceGardee = {
  lire: () => {
    try {
      const g = JSON.parse(localStorage.getItem(CLE) || 'null');
      return g && g.code && Date.now() - g.t < REPRISE_MS ? g.code : null;
    } catch { return null; }
  },
  garder: (code) => { try { localStorage.setItem(CLE, JSON.stringify({ code, t: Date.now() })); } catch { /* vide */ } },
  oublier: () => { try { localStorage.removeItem(CLE); } catch { /* vide */ } }
};

/* ------------------------------------------------------------ petits outils communs */

// « Q2.1 » à l'écran (Q pour question) ; l'identifiant enregistré reste « F2.1 » (réponses, guide, mesures).
// Le numéro suit l'ordre des étapes : F8.1, à la septième (« Agir aujourd'hui »), s'affiche Q7.1.
export const qid = (q) => {
  if (q.ajout) return 'ajout';
  const n = Rg.numeroQuestion(etat.c || base, q.id);
  return n ? `Q${n}` : String(q.id).replace(/^F/, 'Q');
};

/** Comparer deux réglages sans dépendre de l'ordre des clés (Firestore les renvoie triées). */
export const stable = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));

export const etapeDe = (e) => etat.c.etapes[e.etape] || etat.c.etapes[0];

/** Le chrono de la classe (une ancienne séance sans chrono compte depuis sa création). */
export const chronoDe = () => etat.S?.chrono || { debut: etat.S?.creeLe || null, pause: null, pauses: [] };

/** Le temps écoulé, en minutes et secondes (« 12:05 ») : on le voit avancer dès la première seconde. */
export const chronoTexte = (ch) => {
  const s = ch.debut ? Math.floor(Rg.ecoule(ch) / 1000) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Les réponses à des questions qui ne sont plus posées (retirées en cours de séance) : rien ne se perd. */
export function autresReponses(e) {
  const posees = new Set(etat.ecrites.map((q) => q.id));
  // les réponses avant / après (AV1, AP1…) ont leur propre place : elles ne sont pas des questions retirées
  return Object.entries(e.reponses || {}).filter(([id, r]) => !posees.has(id) && !J.estAvantApres(id) && String(r || '').trim())
    .map(([id, r]) => ({ id, k: 'question retirée depuis', t: etat.B[id]?.eleve || 'Question ajoutée puis retirée', r: String(r).trim() }));
}
