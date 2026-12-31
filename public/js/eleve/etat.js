// eleve/etat.js — ce que partagent les morceaux de la page des équipes.
//
// Une seule source de vérité, l'objet `etat` : eleve.js le modifie (l'équipe entre,
// la séance change) ; les écrans le lisent et rendent du HTML.

import { mesure } from '../config.js';
import { chargerContenu } from '../outils.js';
import * as Rg from '../reglages.js';
import { completerModele, versContenu, CLE_ENQUETE } from '../enquete/modele.js';

// Le contenu d'origine, puis le contenu tel que la séance le règle (questions,
// minutes, corrections). Les réglages arrivent avec la séance et peuvent
// changer en cours de partie : le contenu est alors recalculé et l'écran redessiné.
// L'aperçu d'une enquête créée par l'enseignant·e (eleve.html?apercu=1&enquete=1) joue son brouillon, gardé dans
// ce navigateur (enquete.html) : son contenu remplace celui de Forillon.
export const enEnquete = (() => { const p = new URLSearchParams(location.search); return p.get('apercu') === '1' && p.get('enquete') === '1'; })();
async function chargerBase() {
  const forillon = await chargerContenu();
  if (!enEnquete) return forillon;
  try {
    const m = completerModele(JSON.parse(localStorage.getItem(CLE_ENQUETE) || 'null'));
    if (m) return versContenu(m, forillon);
  } catch (e) { console.warn('Brouillon d\'enquête illisible : le jeu d\'origine', e); }
  return forillon;
}
export const base = await chargerBase();

export const etat = {
  code: null, idEq: null,   // la séance et l'équipe
  E: null,                  // la fiche de l'équipe, enregistrée à chaque geste
  S: null,                  // la séance : réglages, chrono, message, bravos, état
  c: null, B: {},           // le contenu réglé pour la séance, et ses questions par identifiant
  apercu: false             // l'aperçu de l'enseignant·e : ni séance ni équipe, rien n'est enregistré
};

/** Ce qui ne vit qu'à l'écran. lus : les documents ouverts avec « Lire ». */
// secteur : le secteur choisi sur la carte (on choisit sa zone ensuite) ; questionLue : l'écran « La question du jeu »
// est passé ; avantPasse : les deux questions du début aussi ; povVoir : le point de vue relu (null : le dernier arrivé).
// secteurTouche, secteurDecide : le secteur choisi l'a été par l'équipe (pas le suivant proposé), et a reçu sa zone.
// collecte : les compteurs du carnet au dernier affichage (les cases neuves sautent) ; jetonNeuf : le relevé lu à l'instant.
const uiDepart = () => ({ secteur: null, questionLue: false, avantPasse: false, povVoir: null, effet: null, nouvelles: [], avis: {}, avisEnvoye: false, avisPasse: false,
  secteurTouche: false, secteurDecide: false, ecran: null,
  // au tracé : le secteur que l'équipe a choisi de regarder d'abord (Playtest 7) s'est ouvert, une fois par étape
  choixOuvert: false,
  // le questionnaire allumé : l'équipe a demandé l'épilogue après les avis (Playtest 7)
  voirFin: false,
  rendue: -1, erreur: '', lus: new Set(), compVu: 0, compNeuf: false, bravos: '{}', releveVu: null,
  rythme: undefined, attend: undefined, finFetee: false, collecte: null, jetonNeuf: null,
  // au tracé : le secteur qui vient de recevoir sa zone, et ce qu'il était avant (la zone le balaie, une fois)
  pose: null, jaugesAvant: null, tamponNeuf: null,
  // avant l'étape 5 : le cadenas des archives (les chiffres des roues, les codes justes au dernier essai, les essais)
  cadenas: null, cadenasOk: null, cadenasEssais: 0, cadenasOuvre: false, cadenasSecoue: false,
  // le bas du carnet (look RPG) : l'onglet ouvert, « journal » (de quête) ou « sac »
  carnetOnglet: 'journal',
  // étape 2 : les essais ratés pour repérer le lieu de chaque relevé (un indice après deux), le relevé du dernier raté
  essais: {}, rate: null, contexteVu: false,
  // étape 4 : les encadrés du tracé ouverts ou repliés à la main (sinon : ouverts tant qu'aucun secteur n'est décidé)
  encadres: {} });
export const ui = { ...uiDepart(), signalFerme: 0, bravoVu: 0 };
/** Une autre équipe va jouer sur cet appareil : rien de l'écran de la précédente ne passe chez elle. */
export const remettreUi = () => Object.assign(ui, uiDepart());

/** Redessiner l'écran, mettre à jour la barre du bas : eleve.js les branche au démarrage. */
export const page = { rendre: () => {}, majPied: () => {} };

let empreinte = '';
/** Recalcule le contenu quand les réglages de la séance changent. Vrai si quelque chose a changé. */
export function appliquerReglages(config) {
  const k = JSON.stringify(config || null);
  if (k === empreinte) return false;
  empreinte = k;
  etat.c = Rg.appliquer(base, config || null);
  etat.B = Object.fromEntries((etat.c.banqueTous || etat.c.banque).map((q) => [q.id, q]));
  return true;
}
appliquerReglages(null);

export const idx = (id) => etat.c.etapes.findIndex((x) => x.id === id);
export const avisActif = () => mesure && !!etat.S?.questionnaire;
export const etapesVisibles = () => etat.c.etapes.filter((x) => x.id !== 'avis' || avisActif());
