// eleve/ecrans.js — les écrans du jeu, une fonction par étape. Chacune rend :
//   guide   la mission de l'étape (dite par la garde-parc) ;  h  la scène (carte, documents, questions) ;
//   carnet  les blocs de la colonne de droite ; btn, peut, hint  le bouton du bas, et pourquoi il attend.
// Plus le gabarit de la page de jeu, et l'écran de fin.
//
// Retours des enseignant·es (Playtest 2) : la question du jeu d'abord, puis rappelée partout ; on lit avant de
// répondre (le relevé ou le point de vue, puis la question qui s'en sert) ; chaque question dit ce qu'on attend ;
// la carte change à chaque choix ; pas de sources ni de compte à rebours à l'écran des équipes.

import * as donnees from '../donnees.js';
import { $, esc, typo } from '../outils.js';
import * as J from '../jeu.js';
import * as Rg from '../reglages.js';
import { carte, blocReleve, effetRecent, panneauSecteur, legendeComplete, blocJauges, MOMENTS } from '../carte.js';
import { aUnBravo, retourDe, texteRetour, EMOJIS_EQUIPES } from '../seance.js';
import { etat, ui, avisActif, etapesVisibles } from './etat.js';
import { blocQuestions, blocQuestion, ok, R, PAS_FINI, questionsBravo, plusLoin, questionsSous, numeroCarte, aRattraper } from './questions.js';
import { confettis } from './anime.js';
import { DECORS } from './decors.js';
import { carteQuebec } from './quebec.js';

// les quatre degrés de l'échelle : une couleur ET une forme chacun (comme les tuiles de Kahoot)
const FORMES = ['▲', '◆', '●', '■'];

const MOTS = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six'];
// le nombre de documents du dossier, et de ceux qui ne servent pas : onze et quatre, plus avec les documents en option
const EN_LETTRES = { 11: 'onze', 12: 'douze', 13: 'treize', 14: 'quatorze' };
const lettres = (n, maj = false) => {
  const t = EN_LETTRES[n] || MOTS[n] || String(n);
  return maj ? t[0].toUpperCase() + t.slice(1) : t;
};
const horsSujet = (c) => c.documents.filter((d) => !d.utile).length;
// La référence sous chaque affirmation (retour d'expert, 4 déc. 2026) : on prend l'habitude qu'une information a
// une source. Le nom seulement : les liens restent dans le dossier documentaire.
const refSource = (x) => (x?.s ? `<p class="ref-src">Source : ${esc(x.s)}</p>` : '');

/**
 * Les quatre visages de Jeanne (Playtest 7) : le visage suit la réplique, jamais une réponse de l'équipe. Calme par
 * défaut ; curieuse quand elle pose une question ou une tâche (le cadenas aussi) ; contente quand un lieu est trouvé
 * ou la ligne arrêtée ; calme quand les archives s'ouvrent, puis sérieuse à l'étape 5 et devant les points de vue durs. Des dessins du projet, à remplacer par
 * ceux d'Ana (mêmes noms de fichiers).
 */
export const VISAGES = { calme: 'images/jeanne-calme.svg', curieuse: 'images/jeanne-curieuse.svg',
  serieuse: 'images/jeanne-serieuse.svg', contente: 'images/jeanne-contente.svg' };

/** Le moment de la journée de l'étape en cours (Playtest 7) : il habille la carte du monde. */
const momentIci = () => MOMENTS[etat.c.etapes[etat.E?.etape]?.id] || 'jour';

/**
 * Répondre à Jeanne (Playtest 7) : au début des quêtes II, III et IV (`quand`), elle pose une question et l'équipe
 * choisit. Avant le choix : la question et les réponses ; après : sa réplique. Rien si l'enquête n'en a pas.
 */
function choixDe(c, E, etape, quand) {
  const C = c.choix?.[etape];
  if (!C || !quand) return null;
  const opt = J.optionChoisie(c, E, etape);
  if (opt) return { dit: opt.r };
  return { dit: C.q, pose: { etape, options: C.options.map((o) => ({ id: o.id, t: o.t })) } };
}

/**
 * Les points de vue, comme des cartes-personnages (l'allure d'un jeu de plateau) : face visible une fois entendus,
 * dos tourné pour ceux qui restent. Une carte entendue se touche pour relire son point de vue (1, 2, 3, 4) ;
 * la dernière arrivée se retourne une fois.
 */
function cartesPov(c, E, iVoir) {
  const n = c.complications.length;
  return `<div class="pov-cartes" role="group" aria-label="Points de vue : ${E.comps} sur ${n} entendus. Touchez-en un pour le relire.">${
    c.complications.map((x, i) => (i < E.comps
      ? `<button type="button" class="pov-b pov-carte${ui.compNeuf && i === E.comps - 1 ? ' pov-carte--neuve' : ''}" data-pov="${i}"
          aria-pressed="${i === iVoir}" aria-label="Point de vue ${i + 1} : ${esc(x.t)}${J.reagi(E, i) ? ` (${tamponPov(c, E, i)})` : ''}">
          <span class="pov-carte-n" aria-hidden="true">${i + 1}</span><span class="pov-carte-q" aria-hidden="true">${esc(x.qui || '')}</span>
          ${J.reagi(E, i) ? `<span class="pov-tampon${ui.tamponNeuf === i ? ' pov-tampon--neuf' : ''}" aria-hidden="true">${
            J.reactionPov(E, i).r === 'change' ? 'Changé' : 'Gardé'}</span>` : ''}</button>`
      : `<span class="pov-carte pov-carte--dos" aria-hidden="true"><span class="pov-carte-n">?</span></span>`)).join('')}</div>`;
}

/** Le nom d'une raison de réagir (le territoire ancestral : son nom dans l'enquête ; rien si elle n'en a pas). */
function nomRaison(c, id) {
  if (id !== 'gespeg') return J.RAISONS_POV.find(([k]) => k === id)?.[1] || '';
  const env = c.carte?.enveloppe === undefined ? { nom: 'Gespe\'gewa\'gi' } : c.carte.enveloppe;
  return env ? env.titre || env.nom : '';
}
/** « Changé · les familles » : la réaction de l'équipe à un point de vue, en mots. */
const tamponPov = (c, E, i) => {
  const x = J.reactionPov(E, i);
  return x ? `${x.r === 'change' ? 'Changé' : 'Gardé'} · ${nomRaison(c, x.p)}` : '';
};

/**
 * Points de vue piochés (Playtest 5) : sous le point de vue qui vient d'arriver, l'équipe réagit, puis dit pourquoi.
 * C'est ce qui ouvre la carte suivante (un tour de jeu). Un point de vue déjà joué garde son tampon.
 */
function reaction(c, E, i) {
  const x = J.reactionPov(E, i) || {};
  if (i !== E.comps - 1) return J.reagi(E, i) ? `<p class="reaction-faite">Votre réaction : <b>${esc(tamponPov(c, E, i))}</b></p>` : '';
  const raisons = J.RAISONS_POV.filter(([k]) => nomRaison(c, k));
  return `<div class="reaction" role="group" aria-labelledby="reaction-t">
      <p class="reaction-t" id="reaction-t">À vous : votre réaction</p>
      <div class="reaction-c">
        <button type="button" class="reaction-b" data-reaction="change" aria-pressed="${x.r === 'change'}">On change notre tracé</button>
        <button type="button" class="reaction-b" data-reaction="garde" aria-pressed="${x.r === 'garde'}">On garde notre ligne</button>
      </div>
      <p class="reaction-p" id="reaction-p">… parce que :</p>
      <div class="raisons" role="group" aria-labelledby="reaction-p">${raisons.map(([k]) =>
        `<button type="button" class="raison" data-raison="${k}" aria-pressed="${x.p === k}">${esc(nomRaison(c, k))}</button>`).join('')}</div>
      ${x.r === 'change' ? '<p class="hint">La carte est à côté : touchez un secteur pour changer sa zone.</p>' : ''}
    </div>`;
}

/** « Suivant : Se questionner » : le bouton du bas nomme toujours l'étape qui vient. */
function suivante() {
  const vis = etapesVisibles().filter((x) => x.id !== 'avis');
  const i = vis.findIndex((x) => x.id === etat.c.etapes[etat.E.etape].id);
  return vis[i + 1] ? `Suivant : ${vis[i + 1].t}` : 'Terminer la partie';
}

/**
 * La ligne telle que la décision de 1970 l'a tracée : les sept secteurs dans le parc, les six villages vidés. Une
 * enquête créée par l'enseignant·e dit sa décision, secteur par secteur (c.decision.zones).
 */
const zoneDecision = (c, s) => { const z = c.decision?.zones?.[s.id] || 'sauvage'; return z === 'hors' ? null : z; };
const ligne1970 = (c, E) => ({ zones: Object.fromEntries(c.secteurs.map((s) => [s.id, zoneDecision(c, s)])),
  historique: Object.fromEntries(c.secteurs.map((s) => [s.id, [zoneDecision(c, s) || 'hors']])), gespeg: E.gespeg, releves: [] });
/** L'année de la décision (1970 à Forillon). */
const annee = (c) => c.textes?.annee || '1970';

/**
 * La carte et le panneau de choix, côte à côte : on touche un secteur, puis on choisit sa zone. Sous la carte, ce que
 * le dernier geste vient de changer : carte, choix, conséquence et (à droite) la question, d'un seul regard.
 */
const carteEtChoix = (c, E, effet, o = {}) => `<div class="trace-g">
    <div class="trace-carte">${carte(c, E, { cliquable: true, choisi: ui.secteur, legendeCourte: true, touches: o.touches, pose: ui.pose, moment: momentIci(),
      entre: `<div class="bloc bloc--effet trace-effet">${effet}</div>${blocJauges(c, E, ui.jaugesAvant)}` })}</div>
    <div class="trace-choix">${panneauSecteur(c, E, ui.secteur)}</div>
  </div>`;

/** Ce qu'il faut avant d'arrêter la ligne, coché au fur et à mesure (le minimum demandé par les enseignant·es). */
function minimum(c, E) {
  const reste = J.aDecider(c, E).length, n = c.secteurs.length;
  const pres = c.secteurs.some((s) => E.zones[s.id] === 'preservation');
  const lignes = [[reste === 0, `Les ${n} secteurs ont une zone`, `${n - reste} sur ${n}`],
    [pres, 'Au moins un secteur en préservation', ''],
    ...Rg.questionsVisibles(c, E, 'trace').filter((q) => q.requise).map((q) => [R(q.id), 'Vous avez répondu à la question', ''])];
  return `<ul class="minimum">${lignes.map(([fait, t, k]) => `<li class="${fait ? 'fait' : ''}"><span class="minimum-i" aria-hidden="true">${fait ? '✓' : '○'}</span>
    <span>${esc(t)}${k ? ` <small>(${esc(k)})</small>` : ''}<span class="cache-visuel">${fait ? ' : fait' : ' : à faire'}</span></span></li>`).join('')}</ul>`;
}

/**
 * Les deux encadrés du début du tracé : le corridor écologique défini, la règle de 1970 (une information). Ouverts
 * tant qu'aucun secteur n'est décidé ; repliés ensuite (la carte, ses choix et la question restent d'un seul regard),
 * ils se rouvrent d'un clic et le restent.
 */
function encadresTrace(c, E) {
  const l = c.position?.encadres || [];
  const debut = J.aDecider(c, E).length === c.secteurs.length;
  return l.length ? `<div class="encadres">${l.map((x) => `<details class="encadre encadre--${esc(x.id)}" data-encadre="${esc(x.id)}"
      ${(ui.encadres[x.id] ?? debut) ? 'open' : ''}><summary class="encadre-t">${esc(x.t)}</summary><p>${esc(x.x)}</p>${refSource(x)}</details>`).join('')}</div>` : '';
}

/**
 * Ce que dit Jeanne pendant le tracé : la mission d'abord, puis elle réagit à la ligne qui se dessine (retour d'essai
 * et idée d'Ana : une garde-parc plus vivante). Jamais de jugement sur la ligne : elle fait regarder la carte.
 */
function guideTrace(c, E, reste, pres) {
  const n = c.secteurs.length;
  if (reste === n) return `Voici le territoire en ${annee(c)}. <b>À vous de tracer la limite du parc</b> : touchez un secteur, puis choisissez sa zone.
    Il n'y a pas de bonne réponse, mais chaque secteur doit avoir une zone, et au moins un doit être en préservation.`;
  const r = J.releve(c, E);
  if (reste) return `Encore ${reste} secteur${reste > 1 ? 's' : ''}. ${r.vides.length
    ? `<b>Regardez les maisons barrées :</b> ${r.vides.length === 1 ? 'un village que votre ligne vide' : `${lettres(r.vides.length)} villages que votre ligne vide`}.`
    : '<b>Regardez les maisons sur la carte</b> : chaque zone dit si le village reste.'}`;
  if (!pres) return 'Tous vos secteurs ont une zone. <b>Mais aucun n\'est en préservation</b> : votre ligne doit en protéger au moins un.';
  return `${r.vides.length ? `Votre ligne vide ${r.vides.length === 1 ? 'un village' : `${lettres(r.vides.length)} villages`}, et le corridor est ${esc(r.corridor)}.`
    : `Aucun village vidé, et le corridor est ${esc(r.corridor)}.`} <b>Vous la gardez ainsi ?</b> Dites pourquoi, à droite, puis arrêtez la ligne.`;
}

/** Tracer la ligne (la première partie de « Prendre position »). */
function tracer(c, E) {
  const manque = J.manqueLigne(c, E);
  const reste = J.aDecider(c, E).length;
  const pres = c.secteurs.some((s) => E.zones[s.id] === 'preservation');
  const ch = choixDe(c, E, 'trace', reste === c.secteurs.length);
  // le secteur que l'équipe a choisi de regarder d'abord s'ouvre, une fois (même après un rafraîchissement)
  const opt = J.optionChoisie(c, E, 'trace');
  if (opt?.secteur && reste === c.secteurs.length && !ui.choixOuvert) { ui.secteur = opt.secteur; ui.choixOuvert = true; }
  return {
    guide: ch ? ch.dit : guideTrace(c, E, reste, pres),
    choix: ch?.pose, visage: ch?.pose ? 'curieuse' : 'calme',
    sousTitre: 'Tracer votre ligne',
    h: encadresTrace(c, E) + carteEtChoix(c, E, effetRecent(c, ui.effet, c.position?.relance)),
    // à droite, sans défiler : ce qu'il faut pour arrêter la ligne, puis la question
    carnet: [{ t: 'Avant d\'arrêter votre ligne', h: minimum(c, E) },
      ...(Rg.questionsVisibles(c, E, 'trace').length ? [{ brut: `<div class="bloc">${blocQuestions('trace', undefined, { court: true })}${plusLoin('trace', { court: true })}</div>` }] : []),
      { t: 'Votre ligne', h: blocReleve(c, E, true) }],
    btn: 'Arrêter cette ligne', fleche: false,
    peut: !manque.length && ok('trace'),
    // la phrase sous le bouton : courte ; elle ne mène à la case de la réponse que si c'est elle qui manque
    hint: reste ? `Encore ${reste} secteur${reste > 1 ? 's' : ''} à décider.` : !pres ? 'Mettez au moins un secteur en préservation.'
      : ok('trace') ? '' : 'Répondez à la question.',
    lien: !reste && pres
  };
}

/**
 * « Changez-vous votre tracé ? » (retour d'essai, 22 déc. 2026) : sous le point de vue, les secteurs qu'il touche,
 * chacun un bouton qui l'ouvre dans le panneau de choix. Un point de vue qui ne se règle pas sur la carte le dit.
 */
function changez(c, E, pv) {
  const t = pv?.touche;
  if (!t) return '';
  const secteurs = (t.secteurs || []).map((id) => c.secteurs.find((s) => s.id === id)).filter(Boolean);
  return `<div class="changez"><p class="changez-t">Changez-vous votre tracé ?</p>
    <p class="changez-p">${esc(t.pourquoi)}</p>
    ${secteurs.length ? `<div class="choix-liste changez-s" role="group" aria-label="Les secteurs que ce point de vue touche">${secteurs.map((s) =>
      `<button type="button" class="choix-sect" data-sect="${s.id}" aria-pressed="${s.id === ui.secteur}"><b>${esc(s.nom)}</b>
        <small>${esc(J.nomZone(c, E.zones[s.id]))}</small></button>`).join('')}</div>
    <p class="hint">Touchez un secteur pour changer sa zone. Vous pouvez aussi garder votre ligne.</p>` : ''}</div>`;
}

/** Les autres points de vue (la seconde partie de « Prendre position », une fois la ligne arrêtée). */
function pointsDeVue(c, E) {
  const n = c.complications.length;
  // Le point de vue affiché : le dernier arrivé, ou celui qu'on relit (1, 2, 3, 4 : on peut revenir).
  const iVoir = E.comps ? Math.min(ui.povVoir ?? E.comps - 1, E.comps - 1) : -1;
  const pv = iVoir >= 0 ? c.complications[iVoir] : null;
  const tous = E.comps >= n;
  // « Ce que ça vient de changer » : seulement un geste fait après le point de vue affiché ; sinon, la consigne.
  const effet = ui.effet && ui.effet.pdv && ui.effet.comps === E.comps ? ui.effet : null;
  const sansProtection = !c.secteurs.some((s) => E.zones[s.id] === 'preservation');
  // la carte suivante se pioche une fois la réaction donnée (Playtest 5)
  const aReagir = E.comps > 0 && !J.reagi(E, E.comps - 1);
  const bouton = tous ? '' : `<button type="button" class="btn btn-pov" data-pov-suivant${aReagir ? ' disabled' : ''}>${E.comps
    ? `Piocher le point de vue ${E.comps + 1} sur ${n}` : 'Piocher le premier point de vue'}</button>${aReagir
    ? '<p class="hint reaction-avant">Réagissez d\'abord, juste au-dessus.</p>' : ''}`;
  return {
    guide: !E.comps ? `Votre ligne est arrêtée. Bon… maintenant, d'autres gens ont leur mot à dire : <b>${lettres(n)} points de vue.</b>
        Piochez la première carte, à droite : lisez-la, puis réagissez.`
      : tous ? `Voilà les ${lettres(n)}.${c.enquete ? '' : ' Le dernier change la question elle-même, je sais.'} <b>Votre ligne vous convient-elle encore ?</b>
        Répondez aux questions, puis passez à la suite.`
        : aReagir ? `${esc(c.complications[E.comps - 1]?.jeanne || `Point de vue ${E.comps} sur ${n}.`)} <b>Lisez-le, regardez votre carte, puis réagissez :</b> on change notre tracé, ou on le garde, et pourquoi ?`
          : 'Réaction notée. <b>Piochez la carte suivante</b>, à droite.',
    sousTitre: 'Entendre d\'autres points de vue',
    // contente : la ligne est arrêtée ; sérieuse devant un point de vue dur (le contenu le dit : visage)
    visage: !E.comps ? 'contente' : aReagir && c.complications[E.comps - 1]?.visage ? c.complications[E.comps - 1].visage : 'calme',
    h: carteEtChoix(c, E, effet ? effetRecent(c, effet) : `<p class="avert">${pv
      ? 'Chaque secteur que vous changez affiche ici ce que ça change.'
      : 'Votre ligne est arrêtée. Elle reste modifiable : chaque point de vue peut vous faire changer d\'avis.'}</p>`,
    { touches: pv?.touche?.secteurs })
      + questionsSous('trace'),
    carnet: [{ brut: pv ? `<div class="comp${ui.compNeuf && iVoir === E.comps - 1 ? ' comp--neuf' : ''}">
        ${cartesPov(c, E, iVoir)}
        <p class="sur">Point de vue ${iVoir + 1} sur ${n} · ${esc(pv.qui || '')}</p>
        <h3>${esc(pv.t)}</h3><p class="serif">${pv.x}</p>${refSource(pv)}
        <p class="quoi">${pv.quoi}</p>${changez(c, E, pv)}${reaction(c, E, iVoir)}${bouton}</div>`
      : `<div class="bloc"><h3>Votre ligne est arrêtée</h3><p class="hint" style="margin-bottom:12px">${lettres(n, true)} autres points de vue
          vont arriver, un à la fois. Après chacun, regardez votre carte : vous pourrez la changer.</p>${bouton}</div>` },
      { t: 'Votre ligne', h: blocReleve(c, E, true) }],
    btn: suivante(),
    // la ligne redessinée garde le minimum du tracé : au moins un secteur en préservation
    peut: tous && !aReagir && ok('trace') && !sansProtection,
    hint: aReagir ? 'Réagissez au point de vue : on change ou on garde, et pourquoi.'
      : !tous ? `Entendez les ${lettres(n)} points de vue (${E.comps} sur ${n}).` : sansProtection ? 'Gardez au moins un secteur en préservation.'
      : ok('trace') ? '' : PAS_FINI,
    // la phrase sous le bouton mène au bouton du point de vue suivant (à droite, parfois plus bas)
    versPov: !tous,
    lien: tous && !sansProtection
  };
}

/** Ce que dit Jeanne au portrait du territoire : une réplique par relevé (le contenu), puis la tâche du moment. */
function guideMarche(c, E, r, trouve, aReperer, brume = false) {
  const reste = c.releves.length - E.releves.length;
  if (!reste) return `Les ${lettres(c.releves.length)} relevés sont faits, et vous avez trouvé chaque lieu. ${brume ? 'La brume s\'est levée. ' : ''}<b>Chacun va servir.</b> Répondez aux questions sous la carte, puis passez à la suite.`;
  if (!r) return `Bienvenue sur le terrain ! ${brume ? 'Ce matin, la brume couvre le territoire. ' : 'Je fais cette tournée chaque matin. '}<b>Choisissez un relevé dans la liste, à droite.</b>
    Lisez-le, puis trouvez son lieu sur la carte${brume ? ' : la brume s\'y dissipe' : ''}. ${lettres(c.releves.length, true)} relevés, ${lettres(c.releves.length)} lieux.`;
  if (aReperer) return `${esc(r.jeanne || '')} <b>Maintenant, trouvez ce lieu sur la carte.</b>`;
  return `Trouvé ! ${trouve && ui.jetonNeuf != null ? `${brume ? 'La brume se lève. ' : ''}Votre pion y est. ` : ''}<b>Encore ${reste} relevé${reste > 1 ? 's' : ''}.</b> Choisissez le suivant dans la liste.`;
}

/**
 * La brume de l'étape 2 (Playtest 5, « brouillard sur la carte ») : le territoire se dévoile à mesure que l'équipe
 * trouve les lieux des relevés. Un lieu trouvé dissipe la brume de son secteur ; les six trouvés, elle se lève partout.
 * Rien si l'enquête n'a aucun lieu à repérer. `restent` : encore dans la brume ; `levees` : elle s'y lève à l'instant.
 */
export function brumeMarche(c, E, neuf = null) {
  if (!c.releves.some((r) => r.lieu)) return null;
  const cibles = (i) => c.releves[i]?.lieu?.cibles || [];
  const tous = c.releves.length - E.releves.length === 0;
  const avant = new Set(E.releves.filter((i) => i !== neuf).flatMap(cibles));
  const maintenant = new Set(E.releves.flatMap(cibles));
  const avantTous = tous && neuf == null;   // déjà toute dévoilée, avant ce rendu
  const ids = c.secteurs.map((s) => s.id);
  const restent = tous ? [] : ids.filter((id) => !maintenant.has(id));
  const levees = avantTous ? [] : ids.filter((id) => !avant.has(id) && (tous || maintenant.has(id)));
  const g = !c.releves.some((r) => r.lieu?.cibles.includes('gespeg')) ? null
    : tous || maintenant.has('gespeg') ? (!avantTous && !avant.has('gespeg') ? 'levee' : null) : 'reste';
  return { restent, levees, gespeg: g };
}

/** Sous la carte de l'étape 2 : où en est la brume (en mots ; la brume elle-même est décorative). */
function brumeTexte(c, b) {
  if (!b) return '';
  const n = b.restent.length, t = c.secteurs.length;
  return `<p class="hint brume-t">${n ? `<span aria-hidden="true">☁</span> Encore dans la brume : ${n} secteur${n > 1 ? 's' : ''} sur ${t}. Chaque lieu trouvé la dissipe.`
    : '<span aria-hidden="true">☀</span> La brume s\'est levée : tout le territoire est dévoilé.'}</p>`;
}

/* ------------------------------------------------------------ le journal de quête (look RPG, Playtest 6) */

/**
 * Les objectifs de la quête en cours, cochés au fur et à mesure : ce que le jeu demande vraiment pour passer (les
 * mêmes règles que le bouton du bas), dits comme une liste de quête. Les questions facultatives n'y sont pas.
 */
export function objectifsQuete(c, E) {
  const id = c.etapes[E.etape]?.id;
  const l = [];
  const qs = (etapeId) => Rg.questionsVisibles(c, E, etapeId).filter((q) => q.requise)
    .map((q) => ({ t: q.id === 'F3.4' ? 'Dire pourquoi ces trois documents' : `Répondre à la question ${numeroCarte(q.id)}`, fait: R(q.id) }));
  if (id === 'arrivee') l.push(...qs('arrivee'));
  if (id === 'marche') {
    l.push({ t: c.releves.some((r) => r.lieu) ? 'Trouver les lieux des relevés' : 'Lire les relevés', fait: E.releves.length >= c.releves.length,
      compte: `${E.releves.length} sur ${c.releves.length}` }, ...qs('marche'));
  }
  if (id === 'dossier') {
    l.push({ t: 'Retenir trois documents', fait: E.docs.length >= 3 || !!E.juge, compte: `${Math.min(E.docs.length, 3)} sur 3` }, ...qs('dossier'),
      { t: 'Découvrir le verdict', fait: !!E.juge });
  }
  if (id === 'trace') {
    const n = c.secteurs.length, reste = J.aDecider(c, E).length;
    const pres = c.secteurs.some((s) => E.zones[s.id] === 'preservation');
    l.push({ t: `Donner une zone aux ${lettres(n)} secteurs`, fait: !reste, compte: `${n - reste} sur ${n}` },
      { t: 'Au moins un secteur en préservation', fait: pres }, ...qs('trace'),
      { t: 'Arrêter votre ligne', fait: J.ligneArretee(E) });
    const nc = c.complications.length, reagis = Array.from({ length: E.comps }, (_, i) => J.reagi(E, i)).filter(Boolean).length;
    if (J.ligneArretee(E)) l.push({ t: `Entendre les ${lettres(nc)} points de vue, et réagir à chacun`, fait: reagis >= nc, compte: `${reagis} sur ${nc}` });
  }
  if (id === 'bilan') { if (c.cadenas) l.push({ t: 'Ouvrir les archives de 1970', fait: !!E.compteurs?.cadenasOuvert }); l.push(...qs('bilan')); }
  if (id === 'agir') l.push(...qs('agir'));
  if (id === 'debrief') l.push(...qs('debrief'));
  return l;
}

/* ------------------------------------------------------------ le cadenas des archives (Playtest 5) */

/** Les archives de 1970 restent sous clé tant que l'équipe ne les a pas ouvertes (rien si l'enquête n'a pas de cadenas). */
export const cadenasFerme = (c, E) => !!c.cadenas?.groupes?.length && !E.compteurs?.cadenasOuvert;
/** Le code de départ de chaque roue : des zéros, ou celui que le contenu donne (1900 pour une année). */
export const cadenasDepart = (c) => c.cadenas.groupes.map((g) => g.depart || '0'.repeat(String(g.code).length));

const BOITE = `<svg class="cad-boite" viewBox="0 0 320 260" aria-hidden="true" focusable="false">
    <rect class="cad-corps" x="40" y="96" width="240" height="140" rx="10"/>
    <rect class="cad-bande" x="60" y="130" width="200" height="16" rx="3"/>
    <rect class="cad-etiq" x="80" y="162" width="160" height="46" rx="6"/>
    <text x="160" y="181" text-anchor="middle" class="cad-etiq-t cad-etiq-t--g">ARCHIVES</text>
    <text x="160" y="199" text-anchor="middle" class="cad-etiq-t">FORILLON · 1970</text>
    <g class="cad-couvercle"><rect x="32" y="70" width="256" height="34" rx="8"/></g>
    <g class="cad-cadenas">
      <path class="cad-anse" d="M146,112 L146,98 Q146,84 160,84 Q174,84 174,98 L174,112"/>
      <rect x="138" y="108" width="44" height="36" rx="6"/>
      <circle cx="160" cy="122" r="5" class="cad-trou"/><rect x="158" y="124" width="4" height="10" rx="2" class="cad-trou"/>
    </g>
  </svg>`;

/**
 * Avant l'étape 5 : un cadenas à trois codes ouvre « les archives de 1970 » (une ambiance d'escape game). Chaque code
 * est dans ce que l'équipe a déjà lu ; après un essai raté, « Où chercher » et le point de vue à relire ; après trois,
 * on peut ouvrir sans le code (on ne bloque jamais une équipe). Des roues (▲ ▼) ET des cases où l'on tape.
 */
function cadenas(c, E) {
  const K = c.cadenas;
  if (!ui.cadenas || ui.cadenas.length !== K.groupes.length) ui.cadenas = cadenasDepart(c);
  const essais = ui.cadenasEssais || 0;
  const ouvre = ui.cadenasOuvre;
  const nomEtape = (i) => etat.c.etapes.find((x) => x.id === 'trace')?.n ?? 4;
  const groupes = K.groupes.map((g, gi) => {
    const bon = ui.cadenasOk?.[gi];
    const pv = c.complications[g.pov];
    return `<fieldset class="cad-g${bon ? ' cad-g--ok' : ''}"><legend>${esc(g.q)}${bon ? ' <span class="cad-ok">✓ <span class="cache-visuel">juste</span></span>' : ''}</legend>
      <div class="cad-roues">${[...ui.cadenas[gi]].map((ch, d) => `<div class="cad-roue">
          <button type="button" class="cad-pm" data-roue="${gi}:${d}" data-sens="1" aria-label="Code ${gi + 1}, chiffre ${d + 1} : plus un"${ouvre ? ' disabled' : ''}>▲</button>
          <input class="cad-chiffre" data-chiffre="${gi}:${d}" value="${esc(ch)}" inputmode="numeric" maxlength="1" autocomplete="off"
            aria-label="Code ${gi + 1}, chiffre ${d + 1}"${ouvre ? ' disabled' : ''}>
          <button type="button" class="cad-pm" data-roue="${gi}:${d}" data-sens="-1" aria-label="Code ${gi + 1}, chiffre ${d + 1} : moins un"${ouvre ? ' disabled' : ''}>▼</button>
        </div>`).join('')}${g.unite ? `<span class="cad-unite">${esc(g.unite)}</span>` : ''}</div>
      ${essais && !bon ? `<p class="cad-ou"><b>Où chercher :</b> ${esc(g.ou)}</p>${pv ? `<details class="cad-relire"><summary>Relire le point de vue ${g.pov + 1}</summary>
        <p class="serif"><b>${esc(pv.t)}.</b> ${pv.x}</p></details>` : ''}` : ''}
    </fieldset>`;
  }).join('');
  const sans = (essais >= 3 || etat.apercu) && !ouvre;
  return {
    visage: ouvre ? 'calme' : 'curieuse',
    guide: ouvre ? 'Le code est juste. <b>Les archives s\'ouvrent…</b>'
      : essais ? `Pas encore. <b>Regardez « Où chercher »</b> sous chaque code qui n'est pas juste : tout est dans les points de vue de l'étape ${nomEtape()}.`
        : `${esc(K.jeanne || '')} <b>Trouvez les trois codes, puis essayez d'ouvrir.</b>`,
    titre: K.t,
    h: `<div class="cad${ouvre ? ' cad--ouvre' : ''}${ui.cadenasSecoue ? ' cad--secoue' : ''}">
        <div class="cad-g-boite">${BOITE}</div>
        <div class="cad-codes"><p class="cad-intro">Le code a ${lettres(K.groupes.length)} parties. Chacune est dans ce que votre équipe a déjà lu.</p>
          ${groupes}
          <div class="cad-actions"><button type="button" class="btn" data-cad-essayer${ouvre ? ' disabled' : ''}>Essayer d'ouvrir</button>
            ${sans ? '<button type="button" class="btn btn--f" data-cad-sans>Ouvrir sans le code</button>' : ''}</div>
          ${essais && !ouvre ? `<p class="hint" role="status">Essai ${essais} : ${ui.cadenasOk?.filter(Boolean).length || 0} code${(ui.cadenasOk?.filter(Boolean).length || 0) > 1 ? 's' : ''} sur ${K.groupes.length} juste${(ui.cadenasOk?.filter(Boolean).length || 0) > 1 ? 's' : ''}.</p>` : ''}
        </div></div>`,
    carnet: [],
    btn: suivante(), peut: false, hint: 'Ouvrez d\'abord les archives.', lien: false
  };
}

/** Le décor dessiné du lieu d'un relevé (lot 3) : rien tant qu'il n'existe pas. */
const decorReleve = (i) => (!etat.c.enquete && DECORS[i] ? `<div class="decor" aria-hidden="true">${DECORS[i]}</div>` : '');

export const ECRANS = {
  arrivee: () => {
    const { c, E } = etat;
    const aa = J.questionsAvantApres(c);
    const debut = E.atteinte === 0 && !R('F1.2') && !etat.apercu;
    // Où sommes-nous ? Avant tout, un écran court et la carte du Québec (retour d'essai, 21 déc. 2026 : « mettre les
    // élèves en contexte » ; « situer Forillon au Québec »). L'aperçu de l'enseignant·e le montre aussi.
    const X = c.contexte;
    if (X && !ui.contexteVu && !ui.questionLue && ((debut && !(aa.length && R(J.idAvant(0)))) || (etat.apercu && E.etape === 0 && !ui.avantPasse))) return {
      ecran: 'contexte', titre: X.t, sansBandeau: true,
      guide: esc(X.jeanne || ''),
      h: `<div class="contexte">${X.sansCarte ? '' : `<figure class="contexte-carte">${carteQuebec()}
          <figcaption class="avert avert--court">${esc(X.legende || '')}</figcaption></figure>`}
        <ul class="contexte-l">${(X.lignes || []).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        ${X.s ? refSource({ s: X.s }) : ''}</div>`,
      btn: X.bouton || 'Continuer', peut: true, hint: ''
    };
    // La question du jeu, AVANT l'arrivée (Playtest 2) : lue à voix haute, en équipe, puis on entre.
    if (debut && !ui.questionLue && !(aa.length && R(J.idAvant(0)))) return {
      ecran: 'question', titre: 'La question du jeu', sansBandeau: true, visage: 'curieuse',
      guide: 'Avant de partir, une question. <b>Lisez-la à voix haute, en équipe :</b> tout le jeu sert à y répondre. Moi, je me la pose encore.',
      h: `<div class="grande-q"><p class="grande-q-t">${esc(c.question)}</p>
        <p class="hint">Elle reviendra en haut de l'écran, à chaque étape.</p></div>`,
      btn: 'Nous avons lu la question', peut: true, hint: ''
    };
    // Puis les deux questions du début (avant / après) : ce que l'équipe pense AVANT de jouer. Les mêmes reviennent
    // au retour sur la démarche ; la différence, c'est ce que la partie a changé. Passé une fois (« Commencer »), il ne
    // revient plus, même après un rafraîchissement. L'aperçu de l'enseignant·e le montre, sans rien exiger.
    const passe = ui.avantPasse || (E.compteurs?.envoyees || []).includes(J.idAvant(0));
    if (aa.length && !passe && (debut || (etat.apercu && E.etape === 0))) {
      const fait = J.avantFait(c, E) || etat.apercu;
      return {
        ecran: 'avant', titre: 'Avant de commencer', visage: 'curieuse',
        guide: 'Deux hypothèses, <b>avant de jouer.</b> Il n\'y a pas de bonne réponse : écrivez ce que vous pensez maintenant. Je vous reposerai les mêmes questions à la fin… pour voir ce qui a changé.',
        h: aa.map((q, i) => blocQuestion({ id: J.idAvant(i), eleve: q.q, requise: true })).join(''),
        btn: 'Commencer', peut: fait, hint: fait ? '' : 'Écrivez vos deux hypothèses.', lien: false
      };
    }
    return {
      visage: 'contente',
      // une seule fois, au début (« Où sommes-nous ? ») : Jeanne est inventée ; ce n'est pas répété à chaque écran
      guide: c.textes?.arriveeGuide || `Bienvenue à Forillon ! <b>Ici, tout est réel</b> : le territoire, les chiffres, les documents.
        Votre équipe va tracer la limite d'un parc. <b>D'abord, écrivez une hypothèse.</b>`,
      // la question tout de suite sous la mission : c'est ce qu'il y a à faire ; le reste se lit après.
      h: `<p class="serif lead">${c.textes?.arriveeLead ? esc(c.textes.arriveeLead) : `En 1970, le gouvernement a tracé une ligne sur ce territoire. À l'intérieur :
          un parc national. À l'extérieur : la vie continue.`}</p>
        ${blocQuestions('arrivee')}
        <p class="serif lead" style="margin-top:22px">Vous n'êtes pas des camps qui s'affrontent.
          Vous êtes <b>une équipe</b>. Vous avez la même question devant vous.</p>
        <div class="paires">
          <div class="paire"><span class="v">${c.secteurs.length}</span><span class="k">secteurs réels à zoner</span></div>
          <div class="paire"><span class="v">${c.documents.length}</span><span class="k">documents, dont ${lettres(horsSujet(c))} qui ne servent pas</span></div>
          <div class="paire"><span class="v">1</span><span class="k">ligne à tracer : la vôtre</span></div>
        </div>
        <p class="avert">${c.textes?.arriveeAvert ? esc(c.textes.arriveeAvert) : `Le lieu est réel : le parc national Forillon, en Gaspésie, créé le 8 juin 1970,
          sur Gespe'gewa'gi. La limite que vous tracerez est la vôtre.`}</p>
        ${plusLoin('arrivee')}`,
      carnet: [{ t: 'Le parcours', h: `<ol class="parcours">${etapesVisibles().filter((x) => x.id !== 'avis')
        .map((x) => `<li><span>${esc(x.t)}</span></li>`).join('')}</ol>
        <p class="hint parcours-l">En haut, sous chaque case du sentier : un point par question de l'étape. Il se remplit quand vous répondez.</p>` }],
      btn: suivante(), peut: ok('arrivee'),
      hint: ok('arrivee') ? '' : "Écrivez d'abord votre hypothèse."
    };
  },

  // Le portrait du territoire (retours d'essai, 21 et 22 déc. 2026) : les six relevés dans une liste, en haut à droite ;
  // chacun se lit, puis son lieu se repère sur la carte (une tâche par relevé) ; le jeton s'y pose et le pion de
  // l'équipe y saute. Les questions restent sous la carte, toujours au même endroit.
  marche: () => {
    const { c, E } = etat;
    const reste = c.releves.length - E.releves.length;
    // le relevé ouvert : celui choisi dans la liste (même pas encore repéré) ; sinon le dernier repéré
    const iVu = ui.releveVu ?? E.releves[E.releves.length - 1] ?? null;
    const r = iVu != null ? c.releves[iVu] : null;
    const trouve = iVu != null && E.releves.includes(iVu);
    const aReperer = r && !trouve ? r.lieu : null;
    const essais = (iVu != null && ui.essais[iVu]) || 0;
    const nomLieu = (id) => (id === 'gespeg' ? c.enquete?.ancestral || 'Gespe\'gewa\'gi' : c.secteurs.find((s) => s.id === id)?.nom || '');
    const qsIci = Rg.questionsVisibles(c, E, 'marche').filter((q) => (r?.sert || []).includes(q.id));
    const tache = !aReperer ? '' : `<div class="reperer" role="group" aria-label="Votre tâche">
        <p class="reperer-t"><span aria-hidden="true">⌖</span> Votre tâche : repérez le lieu sur la carte</p>
        <p>${esc(aReperer.consigne)}</p>
        ${aReperer.cibles.includes('gespeg') && !E.gespeg ? `<p class="hint">${esc(nomLieu('gespeg'))} est masqué : affichez-le, sous la carte.</p>` : ''}
        ${ui.rate === iVu ? `<p class="reperer-rate" role="status">Pas là. ${esc(essais >= 2 ? `Indice : ${aReperer.indice}` : 'Relisez la tâche, et regardez la flèche du nord.')}</p>` : ''}
      </div>`;
    const carteReleve = r ? `<div class="bloc releve-c${ui.jetonNeuf === iVu ? ' releve-c--trouve' : ''}">${decorReleve(iVu)}<div class="trouve">
        <p class="sur">Relevé ${iVu + 1} · ${E.releves.length} sur ${c.releves.length} faits</p>
        <h3>${esc(r.t)}</h3><p class="serif">${esc(r.x)}</p>${refSource(r)}</div>
        ${tache}
        ${trouve ? `<p class="reperer-ok"><span aria-hidden="true">✓</span> Lieu repéré${r.lieu ? ` : ${esc(r.lieu.cibles.map(nomLieu).join(', '))}` : ''}.${
          qsIci.length ? ' Sa question est sous la carte.' : ''}</p>` : ''}</div>`
      : `<div class="bloc"><h3>Carnet de terrain</h3><p class="hint">Choisissez un relevé dans la liste ci-dessus. Lisez-le, puis repérez son lieu sur la carte.</p></div>`;
    // le pion de l'équipe, sur le dernier lieu repéré ; il saute du lieu d'avant quand l'équipe vient d'en trouver un
    const dernier = E.releves[E.releves.length - 1];
    const pionCarte = dernier != null ? { a: dernier, de: ui.jetonNeuf === dernier ? E.releves[E.releves.length - 2] ?? null : dernier } : null;
    const manque = [reste ? `Encore ${reste} relevé${reste > 1 ? 's' : ''} à lire et à repérer` : '', ok('marche') ? '' : 'une question à répondre'].filter(Boolean);
    const brume = brumeMarche(c, E, ui.jetonNeuf);
    const ch = choixDe(c, E, 'marche', !E.releves.length && iVu == null);
    return {
      guide: ch ? ch.dit : guideMarche(c, E, r, trouve, aReperer, !!brume),
      choix: ch?.pose,
      visage: ch?.pose || aReperer ? 'curieuse' : !reste || (trouve && ui.jetonNeuf === iVu) ? 'contente' : 'calme',
      h: carte(c, E, { releves: true, seulsLus: true, neutre: true, jetonNeuf: ui.jetonNeuf, reperer: !!aReperer, moment: momentIci(),
        brume, entre: brumeTexte(c, brume),
        pion: pionCarte && { ...pionCarte, emoji: etat.apercu ? '' : EMOJIS_EQUIPES[E.nom] || '' } }) + questionsSous('marche'),
      // en haut à droite : la liste des six relevés ; dessous, celui qu'on lit et sa tâche
      // dans l'ordre que l'équipe a choisi (Playtest 7) ; chaque relevé garde son numéro
      carnet: [{ t: 'Vos relevés', h: `<ol class="releves-l">${J.ordreReleves(c, E).map((i) => {
        const x = c.releves[i];
        const lu = E.releves.includes(i);
        return `<li><button type="button" class="lien${i === iVu ? ' lien--ici' : ''}" data-releve="${i}" ${i === iVu ? 'aria-current="true"' : ''}>
          <span class="rl-i${lu ? ' rl-i--fait' : ''}" aria-hidden="true">${lu ? '✓' : i + 1}</span>${lu || i === iVu ? esc(x.t) : `Relevé ${i + 1}`}</button></li>`;
      }).join('')}</ol>` }, { brut: carteReleve }],
      btn: suivante(),
      peut: reste === 0 && ok('marche'),
      hint: manque.length ? manque.join(' · ') + '.' : ''
    };
  },

  dossier: () => {
    const { c, E, B } = etat;
    const justif = Rg.questionsVisibles(c, E, 'dossier').find((q) => q.id === 'F3.4');
    const ch = choixDe(c, E, 'dossier', !E.juge && !E.docs.length);
    if (!E.juge) return {
      choix: ch?.pose, visage: ch?.pose ? 'curieuse' : 'calme',
      guide: ch ? ch.dit : E.docs.length === 3 && justif?.requise && !R(justif.id)
        ? 'Trois choix. <b>Dites-moi pourquoi ceux-là</b>, à droite, avant que je vous montre le verdict.'
        : `Au bureau, maintenant. Mon tiroir déborde : <b>choisissez les trois documents les plus utiles</b> pour répondre à la
          question du jeu. Ouvrez-les avec « Lire ». Certains sont vrais, mais ne servent pas à cette question : ce n'est pas un piège, c'est le métier.`,
      // chaque document tient en deux lignes (sa nature, son titre) ; « Lire » ouvre le reste
      h: `<div class="docs">${J.ordreDocs(c, E).map((d) => `<div class="doc-c">
            <button class="doc" data-doc="${d.id}" aria-pressed="${E.docs.includes(d.id)}">
              <span class="doc-k">${esc(d.genre)}</span><span class="doc-t">${esc(d.t)}</span></button>
            <details class="doc-plus" data-lire="${d.id}" ${ui.lus.has(d.id) ? 'open' : ''}><summary>Lire</summary>
              <p class="doc-x">${esc(d.x)}</p>${refSource(d)}</details></div>`).join('')}</div>`,
      // pourquoi ces trois ? écrit AVANT le verdict (retour d'essai, 21 déc. 2026 : justifier, puis comparer)
      carnet: [{ t: 'Vos trois choix', h: (E.docs.length
        ? `<ol class="carnet-l">${E.docs.map((id) => `<li>${esc(J.docParId(c, id)?.t || '')}</li>`).join('')}</ol>`
        : '<p class="hint">Aucun pour l\'instant. Touchez un document pour le choisir.</p>')
        + (justif ? `<div class="justif">${blocQuestion(justif, { court: true })}</div>` : '') }],
      btn: 'Voir le verdict', fleche: false,
      peut: E.docs.length === 3 && (!justif?.requise || R(justif.id)),
      hint: E.docs.length < 3 ? `${E.docs.length} sur 3 choisis.` : justif?.requise && !R(justif.id) ? 'Dites pourquoi ces trois documents.' : '',
      lien: E.docs.length === 3
    };
    // Après le tri : un verdict net pour chacun des trois (bon choix ou pas), puis les bons documents manqués,
    // et les onze à relire, chacun avec son verdict. Le vert dit « bon choix », et rien d'autre.
    const pris = E.docs.map((id) => J.docParId(c, id)).filter(Boolean);
    const bons = pris.filter((d) => d.utile).length;
    const manques = c.documents.filter((d) => d.utile && !E.docs.includes(d.id));
    const marque = (d) => d.utile
      ? '<p class="verdict-m"><span aria-hidden="true">✓</span> Bon choix : ce document aide à répondre.</p>'
      : '<p class="verdict-m"><span aria-hidden="true">✗</span> Pas utile pour cette question.</p>';
    return {
      visage: bons === 3 ? 'contente' : 'calme',
      guide: `${bons === 3 ? 'Trois sur trois ! ' : bons === 2 ? 'Deux sur trois : bien vu. ' : 'Pas facile, ce tri. '}Voici le verdict,
        <b>document par document.</b> ${bons === 3 ? 'Savoir mettre de côté, c\'est la moitié du travail.' : 'Lisez surtout ceux qui étaient utiles : ils vont servir.'}`,
      h: `${justif && R(justif.id) ? `<p class="aa-avant justif-avant"><span class="sur">Avant le verdict, vous aviez écrit :</span> « ${esc(E.reponses[justif.id])} »</p>` : ''}
        <div class="verdicts">${pris.map((d) => `<div class="verdict verdict--${d.utile ? 'util' : 'hors'}">
            ${marque(d)}<p class="verdict-t">${esc(d.t)}</p><p>${esc(d.v)}</p></div>`).join('')}</div>
        ${manques.length ? `<p class="manques"><b>D'autres documents étaient utiles :</b> ${manques.map((d) => `« ${esc(d.t)} »`).join(', ')}.</p>` : ''}
        <details class="d-sources d-tous"><summary>Relire les ${lettres(c.documents.length)} documents, avec leur verdict</summary>
          <div class="verdicts verdicts--tous">${c.documents.map((d) => `<div class="verdict verdict--${d.utile ? 'util' : 'hors'}">
            ${marque(d)}<p class="verdict-t">${esc(d.t)}${E.docs.includes(d.id) ? ' <small>(votre choix)</small>' : ''}</p>
            <p>${esc(d.x)}</p>${refSource(d)}<p class="verdict-v">${esc(d.v)}</p></div>`).join('')}</div></details>
        ${blocQuestions('dossier', (q) => q.id !== 'F3.4')}${plusLoin('dossier', { filtre: (q) => q.id !== 'F3.4' })}`,
      btn: suivante(),
      peut: ok('dossier'),
      hint: ok('dossier') ? '' : 'Répondez à la question.'
    };
  },

  // « Prendre position » : les étapes 4 et 5 fusionnées (retours d'essai, 21 et 22 déc. 2026). D'abord tracer la
  // ligne (le corridor défini, la règle de 1970 en information, une seule relance si le corridor casse), puis
  // l'arrêter ; ensuite, dans la même étape, quatre autres points de vue, chacun avec son propre bouton (pas celui
  // du bas), et après chacun : « Changez-vous votre tracé ? », avec les secteurs que ce point de vue touche.
  trace: () => {
    const { c, E } = etat;
    return J.ligneArretee(E) ? pointsDeVue(c, E) : tracer(c, E);
  },

  bilan: () => {
    const { c, E } = etat;
    if (cadenasFerme(c, E) || ui.cadenasOuvre) return cadenas(c, E);
    const r = J.releve(c, E);
    const nv = J.nbVillages(c);
    const liste = (a) => a.map(esc).join(', ');
    const paires = (p) => p.length ? `<div class="paires">${p.map(([v, k]) =>
      `<div class="paire"><span class="v">${esc(v)}</span><span class="k">${esc(k)}</span></div>`).join('')}</div>` : '';
    const b0 = c.bilan[0];
    const rd = J.releve(c, ligne1970(c, E));   // ce que la vraie ligne fait, comme la ligne de l'équipe
    // après 1970-1975 : « Et les familles, après ? » (le laissez-passer, gardé pour ici : retour d'essai, 22 déc. 2026),
    // puis les autres blocs ; chaque question suit le bloc qui la sert
    const apres = c.bilan.find((b) => b.id === 'apres');
    const suite = [apres, ...c.bilan.slice(1).filter((b) => b !== apres)].filter(Boolean);
    return {
      guide: `Je ne vais pas vous dire si votre ligne est bonne. <b>Je vais vous montrer ce que la vraie ligne a fait, en ${annee(c)}.</b>
        Prenez votre temps : c'est le moment le plus dur de la tournée.`,
      h: `<div class="deux-cartes">
          <figure><figcaption>Votre ligne</figcaption>${carte(c, E, { sansLegende: true, moment: momentIci() })}
            <p class="serif texte">${r.vides.length === nv && nv === rd.vides.length ? `Vous videz ${nv > 1 ? `les ${lettres(nv)} villages` : 'le village'}, comme en ${annee(c)}. `
              : r.vides.length ? `Vous videz ${liste(r.vides)}. ` : 'Vous ne videz aucun village. '}${r.gardes.length ? `Vous gardez ${liste(r.gardes)} dans le parc. ` : ''}${
              r.dehors.length ? `Vous laissez ${liste(r.dehors)} hors du parc. ` : ''}Votre corridor : ${esc(r.corridor)}.</p></figure>
          <figure><figcaption>La ligne de ${annee(c)}</figcaption>${carte(c, ligne1970(c, E), { sansLegende: true, moment: momentIci(),
            titre: c.enquete ? `Carte schématique de la ligne de ${annee(c)} : ${rd.dans} secteurs dans le parc, ${rd.vides.length} villages vidés`
              : 'Carte schématique de la ligne de 1970 : les sept secteurs dans le parc, les six villages vidés' })}
            <p class="serif texte">${c.enquete ? `${rd.dans} secteur${rd.dans > 1 ? 's' : ''} sur ${rd.total} dans le parc. ${rd.vides.length
              ? `Villages vidés : ${liste(rd.vides)}.` : 'Aucun village vidé.'}${c.corridor.length ? ` Corridor : ${esc(rd.corridor)}.` : ''}`
              : `Les sept secteurs entrent dans le parc. Les six villages sont vidés : 225 familles partent.
              Le corridor reste continu, puisque tout est protégé.`}</p></figure>
        </div>
        ${legendeComplete(c, E)}
        ${(b0.chrono || []).length ? `<h3 class="sous">${esc(b0.chronoTitre || 'De 1970 à 1975')}</h3>` : ''}
        <ol class="chrono">${(b0.chrono || []).map((x) => `<li><span class="chrono-d">${esc(x.d)}</span><span>${esc(x.t)}</span></li>`).join('')}</ol>
        <h3 class="sous">${esc(b0.t)}</h3>${paires(b0.paires)}<p class="serif texte">${esc(b0.texte)}</p>${c.enquete ? refSource({ s: b0.src }) : ''}
        ${blocQuestions('bilan', (q) => !suite.some((b) => (b.sert || []).includes(q.id)))}
        ${suite.map((b) => `<details class="d-sources d-plus" open><summary>${esc(b.t)}</summary>${paires(b.paires)}
          <p class="serif texte">${esc(b.texte)}</p>${b.id === 'apres' || c.enquete ? refSource({ s: b.src }) : ''}</details>
          ${blocQuestions('bilan', (q) => (b.sert || []).includes(q.id))}`).join('')}
        ${plusLoin('bilan')}`,
      btn: suivante(), peut: ok('bilan'), hint: ok('bilan') ? '' : PAS_FINI
    };
  },

  // Après 1970, une suite (retour d'expert, 4 déc. 2026) : ce qui a été réparé, deux parcs d'ailleurs, puis un parc
  // près de chez soi et ce qu'on peut y faire. On ne laisse pas l'équipe sur un sentiment d'injustice.
  agir: () => {
    const { c } = etat;
    const A = c.agir || {};
    const rep = A.repare;
    const premiere = (q) => q.id === 'F8.1';
    return {
      guide: `1970 ne s'efface pas. C'est ma partie préférée, pourtant : <b>on peut regarder ce qui a été réparé, ce qui se fait ailleurs dans le monde,
        et ce qui se passe près de chez vous.</b>`,
      h: `${rep ? `<h3 class="sous" style="margin-top:0;padding-top:0;border:0">${esc(rep.t)}</h3>
          <ol class="chrono chrono--repare">${rep.chrono.map((x) => `<li><span class="chrono-d">${esc(x.d)}</span><span>${esc(x.t)}</span></li>`).join('')}</ol>
          <p class="serif texte">${esc(rep.texte)}</p>${refSource({ s: rep.src })}` : ''}
        <h3 class="sous">Ailleurs dans le monde</h3>
        <div class="ailleurs">${(c.ailleurs || []).map((a) => `<article class="ailleurs-c">
          <p class="sur">${esc(a.pays)}</p><h4>${esc(a.t)}</h4><p class="serif">${esc(a.x)}</p>${refSource(a)}</article>`).join('')}</div>
        ${blocQuestions('agir', premiere)}
        ${A.pres ? `<h3 class="sous">${esc(A.pres.t)}</h3><p class="serif texte">${esc(A.pres.x)}</p>` : ''}
        ${blocQuestions('agir', (q) => !premiere(q))}${plusLoin('agir')}`,
      btn: suivante(), peut: ok('agir'), hint: ok('agir') ? '' : PAS_FINI
    };
  },

  debrief: () => {
    const { c, E, S, idEq } = etat;
    const avis = avisActif();
    const ecrites = J.questionsEcrites(c).filter((q) => q.etape !== 'debrief' && R(q.id));
    const orales = c.q?.orales || [];
    const restent = aRattraper().filter((q) => q.requise).length;
    // les deux questions du début, encore une fois : seulement pour une équipe qui y a répondu au début
    // (l'aperçu de l'enseignant·e les montre aussi, pour voir ce que les équipes verront)
    const aa = J.apresDemande(c, E) || etat.apercu ? J.questionsAvantApres(c) : [];
    const apresOk = J.apresFait(c, E);
    const pret = ok('debrief') && !restent && apresOk;
    // vos deux hypothèses du début, revues : la réponse du début juste sous chaque question (retour d'essai, 22 déc. 2026)
    const blocApres = aa.length ? `<div class="aa-fin"><h3 class="sous" style="margin-top:0;padding-top:0;border:0">Vos deux hypothèses du début, revues</h3>
        <p class="hint">Les mêmes questions qu'au début de la partie. Répondez avec ce que vous savez maintenant : qu'est-ce qui a changé ?</p>
        ${aa.map((q, i) => `${blocQuestion({ id: J.idApres(i), eleve: q.q, requise: true })}${
          String(E.reponses?.[J.idAvant(i)] || '').trim() ? `<p class="aa-avant"><span class="sur">Au début, vous aviez écrit :</span> « ${esc(E.reponses[J.idAvant(i)])} »</p>` : ''}`).join('')}</div>` : '';
    return {
      guide: `On range les cartes. Merci d'avoir marché avec moi. <b>Ce qui reste, c'est ce que vous direz en classe.</b> Rappel de la question : ${esc(c.question)}`,
      h: `${blocApres}${orales.length ? `<h3 class="sous"${aa.length ? '' : ' style="margin-top:0;padding-top:0;border:0"'}>Les questions, en classe entière</h3>
        <ol class="qlist">${orales.map((q) => `<li>${esc(q.eleve)}</li>`).join('')}</ol>` : ''}
        ${blocQuestions('debrief')}${plusLoin('debrief')}
        <details class="d-sources"><summary>Ce que votre équipe a écrit <span class="hint">(pour en parler)</span></summary>
          <dl class="vos-rep">${ecrites.map((q) => `<dt>${esc(q.eleve)}</dt><dd>${esc(E.reponses[q.id])}${
            aUnBravo(S, idEq, q.id) ? ` <span class="vos-bravo">✦ ${esc(texteRetour(retourDe(S, idEq, q.id).k, true))}</span>` : ''}</dd>`).join('')}</dl>
        </details>
        <details class="d-sources" id="d-sources"><summary>D'où viennent les chiffres <span class="hint">(chaque source)</span></summary>
          ${c.sources.map((s) => `<p class="src"><b>${esc(s.t)}</b><br>${esc(s.x)}</p>`).join('')}
        </details>`,
      btn: avis ? 'Donner mon avis' : 'Terminer la partie', peut: pret,
      hint: pret ? '' : restent ? 'Une question d\'une étape précédente attend votre réponse.'
        : !apresOk ? 'Revenez sur vos deux hypothèses du début.' : PAS_FINI
    };
  },

  avis: () => {
    const { c } = etat;
    const faites = c.avis.filter((q) => String(ui.avis[q.id] || '').trim()).length;
    if (ui.avisEnvoye) return {
      guide: ui.avisPasse ? 'D\'accord : <b>rien n\'a été envoyé.</b>' : 'Merci. <b>Ton avis va servir à améliorer le jeu.</b> Sans ton nom.',
      h: `<div class="merci"><p class="merci-t">Merci !</p><p>Passe l'ordinateur à la prochaine personne de ton équipe.</p>
        ${etat.E?.fini ? '<p class="merci-fin">Quand tout le monde a répondu : <button class="lien" type="button" data-voir-fin>l\'épilogue et le carnet de l\'équipe</button>.</p>' : ''}</div>`,
      btn: 'Au tour de la personne suivante', peut: true
    };
    return {
      guide: `Dernière chose, et c'est pour toi seul·e. <b>Il n'y a pas de bonne réponse</b> : on veut savoir si
        le site t'a aidé ou t'a mêlé. Pas de nom.`,
      h: `<div class="avis">${c.avis.map((q, i) => `<fieldset class="q"><legend><span class="q-n">${i + 1}</span>${esc(q.t)}</legend>
        ${q.type === 'echelle' ? `<div class="ech">${c.echelle.map((x, j) => `<button type="button" class="ech-${j + 1}" data-avis="${q.id}"
            data-val="${j + 1}" aria-pressed="${ui.avis[q.id] === String(j + 1)}"><span class="ech-f" aria-hidden="true">${FORMES[j] || ''}</span>${esc(x)}</button>`).join('')}</div>`
        : q.type === 'choix' ? `<div class="choix">${q.options.map((x) => `<button type="button" data-avis="${q.id}"
            data-val="${esc(x)}" aria-pressed="${ui.avis[q.id] === x}">${esc(x)}</button>`).join('')}</div>`
        : `<textarea data-avis-t="${q.id}" rows="2" maxlength="300" placeholder="Une phrase suffit.">${esc(ui.avis[q.id] || '')}</textarea>`}
        </fieldset>`).join('')}</div>
        <p class="avis-passer"><button class="lien" type="button" data-avis-passer>Je préfère ne pas répondre</button></p>`,
      btn: 'Envoyer mon avis', fleche: false, peut: true, hint: `${faites} sur ${c.avis.length}. Facultatif : tu peux en laisser vides, ou passer.`
    };
  }
};

/**
 * La page de jeu : la question, la scène et Jeanne (sa réplique, son visage, parfois une question à laquelle l'équipe
 * répond), la barre du bas, le carnet.
 */
export const gabarit = () => `
  <div class="question" id="bandeau-q"><span class="sur">La question</span><p>${esc(etat.c.question)}</p></div>
  <div class="corps" id="corps">
    <div class="jeu">
      <section class="scene">
        <div class="scene-h"><h2 id="titre" tabindex="-1">…</h2>
          <span class="temps-z" id="temps-z"><span class="hint" id="minutes"></span><span class="temps-barre" aria-hidden="true"><i id="temps-i"></i></span></span></div>
        <!-- Jeanne a quatre visages (Playtest 7) : le portrait suit sa réplique -->
        <div class="guide guide--portrait"><img class="garde-portrait" id="garde-portrait" src="${VISAGES.calme}" data-v="calme" alt="" width="68" height="68"><div class="bulle">
          <p class="nom">Jeanne Element <small>· garde-parc</small></p>
          <p id="guide-txt" tabindex="-1">…</p>
          <div class="guide-choix" id="guide-choix" role="group" aria-label="Votre réponse à Jeanne" hidden></div>
          <button type="button" class="guide-tout" id="guide-tout" hidden>Tout afficher <span aria-hidden="true">▼</span></button></div></div>
        <div class="scene-c" id="scene"></div>
      </section>
      <div class="pied">
        <button class="btn btn--f" id="retour" title="Revenir à l'étape d'avant (vos réponses restent)">← Étape précédente</button>
        <span class="hint" id="hint"></span>
        <button class="btn" id="suivant">Continuer</button>
      </div>
    </div>
    <div class="carnet" id="carnet"></div>
  </div>`;

/**
 * Le chemin de l'équipe sur la carte (l'épilogue, Playtest 7) : ses `k` premiers relevés, dans l'ordre où elle les a
 * trouvés, et son pion sur le dernier. Le soir : la tournée est finie.
 */
export function carteChemin(c, E, k = E.releves.length) {
  const vus = E.releves.slice(0, Math.max(0, k));
  const dernier = vus[vus.length - 1];
  return carte(c, { ...E, releves: vus }, { releves: true, seulsLus: true, neutre: true, sansLegende: true, moment: 'soir', inertes: true, suffixe: 'ch',
    pion: dernier != null ? { a: dernier, de: vus[vus.length - 2] ?? dernier, emoji: etat.apercu ? '' : EMOJIS_EQUIPES[E.nom] || '' } : null,
    titre: `Le chemin de l'équipe : ${vus.length} relevé${vus.length > 1 ? 's' : ''} sur ${c.releves.length}, dans l'ordre où elle les a trouvés` });
}

/**
 * Le carnet de l'équipe (l'épilogue, Playtest 7) : une page à imprimer ou à garder. Sa ligne et celle de 1970, ce que
 * les points de vue lui ont fait, ses hauts faits, une de ses réponses. Aucun score, aucun prénom.
 */
function carnetEquipe(c, E, S, idEq) {
  const rd = J.releve(c, ligne1970(c, E));
  const reactions = c.complications.map((x, i) => ({ x, i, r: J.reactionPov(E, i) })).filter((o) => o.r?.r);
  const faits = [...questionsBravo().map((q) => texteRetour(retourDe(S, idEq, q.id).k)), ...E.mentions.filter((id) => c.mentions[id]).map((id) => c.mentions[id].nom)];
  // une de ses réponses : au retour, sinon une hypothèse de la fin, sinon la décision de 1970, sinon un parc près de chez soi
  const avantApres = J.questionsAvantApres(c).map((x, i) => ({ id: J.idApres(i), eleve: x.q }));
  const q = [...J.questionsEcrites(c).filter((x) => x.id === 'F7.5'), ...J.questionsEcrites(c).filter((x) => x.etape === 'debrief'),
    ...avantApres, ...J.questionsEcrites(c).filter((x) => ['F6.1', 'F8.2'].includes(x.id))].find((x) => R(x.id));
  const jour = new Date().toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<article class="carnet-imp" aria-label="Le carnet de l'équipe ${esc(E.nom)}">
    <div class="ci-h"><div><p class="ci-t">Carnet de terrain</p><p class="ci-s">Où passe la ligne ? · ${c.enquete ? esc(c.enquete.titre || '') : 'Forillon, 1970'}</p></div>
      <p class="ci-e">Équipe ${esc(E.nom)}<span>${esc(jour)}</span></p></div>
    <div class="ci-g">
      <div><h3 class="ci-k">Notre ligne</h3>${carte(c, E, { sansLegende: true, suffixe: 'ci' })}
        <p class="ci-n">En ${annee(c)} : ${rd.dans} secteur${rd.dans > 1 ? 's' : ''} sur ${rd.total} dans le parc, ${rd.vides.length} village${rd.vides.length > 1 ? 's' : ''} vidé${rd.vides.length > 1 ? 's' : ''}.</p></div>
      <div><h3 class="ci-k">Ce que notre ligne fait</h3>${blocReleve(c, E, true)}
        ${faits.length ? `<h3 class="ci-k">Nos hauts faits</h3><p class="ci-f">${faits.map(esc).join(' · ')}</p>` : ''}</div>
    </div>
    ${reactions.length ? `<h3 class="ci-k">Ce que les points de vue nous ont fait</h3><table class="ci-pdv"><tbody>${reactions.map((o) => `<tr>
      <th scope="row">${o.i + 1} · ${esc(o.x.t)}</th><td><span class="ci-r ci-r--${o.r.r}">${o.r.r === 'change' ? 'On change' : 'On garde'}</span></td>
      <td>${o.r.p ? esc(o.r.p === 'autre' ? 'autre chose' : `pour ${nomRaison(c, o.r.p)}`) : ''}</td></tr>`).join('')}</tbody></table>` : ''}
    ${q ? `<blockquote class="ci-rep"><p class="ci-rep-q">${esc(q.eleve)}</p><p>${esc(E.reponses[q.id])}</p></blockquote>` : ''}
    <p class="ci-pied">Aucun score : ce carnet raconte une démarche.</p>
  </article>`;
}

/** La fin : un merci, le rappel de quitter la séance, l'épilogue (le chemin rejoué, le carnet), puis toute la partie. */
export function rendreFin() {
  const { c, E, S, idEq } = etat;
  $('#prog').innerHTML = '';
  const ecrites = J.questionsEcrites(c).filter((q) => R(q.id));
  const bravos = questionsBravo();
  if (!ui.finFetee) { ui.finFetee = true; confettis(90); }   // la fin de la partie se fête une fois
  $('#app').innerHTML = typo(`<section class="scene fin"><div class="scene-c merci">
    <p class="merci-e" aria-hidden="true">${EMOJIS_EQUIPES[E.nom] || ''}</p>
    <p class="merci-t">Partie terminée</p>
    <p>Merci, équipe ${esc(E.nom)}. ${donnees.mode === 'local'
      ? 'Votre ligne et vos réponses sont gardées dans ce navigateur.'
      : 'Votre ligne et vos réponses sont envoyées à votre enseignant·e.'}</p>
    ${etat.apercu ? '' : `<div class="rappel-fin" role="note"><p><b>Dernière chose : quittez la séance.</b> L'ordinateur sera libre pour la
      prochaine équipe. ${donnees.mode === 'local' ? 'Votre partie reste gardée.' : 'Vos réponses restent chez votre enseignant·e.'}</p>
      <button class="btn" type="button" data-quitter-demander>Quitter la séance</button></div>`}
    </div></section>
    <section class="scene epilogue" aria-labelledby="epilogue-t"><div class="scene-c">
      <h2 id="epilogue-t" class="epilogue-t">Épilogue</h2>
      <div class="guide guide--portrait"><img class="garde-portrait" src="${VISAGES.contente}" alt="" width="68" height="68"><div class="bulle">
        <p class="nom">Jeanne Element <small>· garde-parc</small></p>
        <p>La tournée est finie. Je n'ai pas de note à vous donner : j'ai votre carnet. Il raconte ce que vous avez regardé, décidé, et changé. <b>Gardez-le.</b></p></div></div>
      ${E.releves.length ? `<div class="chemin-z"><h3 class="sous">Votre chemin, rejoué</h3><div id="chemin-rejoue">${carteChemin(c, E)}</div>
        <p class="hint" id="chemin-t" role="status">${E.releves.length} relevé${E.releves.length > 1 ? 's' : ''}, dans l'ordre où vous les avez trouvés.</p></div>` : ''}
      <div class="p-actions epilogue-actions">${E.releves.length > 1 ? '<button class="btn" type="button" data-rejouer>Revoir notre chemin</button>' : ''}
        <button class="btn" type="button" data-imprimer-carnet>Imprimer le carnet</button></div>
    </div></section>
    <section class="scene carnet-imp-z">${carnetEquipe(c, E, S, idEq)}</section>
    <section class="scene recap"><div class="scene-c">
      <h2><span class="nom-e" aria-hidden="true">${EMOJIS_EQUIPES[E.nom] || ''}</span> Votre partie, équipe ${esc(E.nom)}</h2>
      <div class="recap-g"><div>${carte(c, E, { moment: 'soir' })}</div><div>${blocReleve(c, E, true)}</div></div>
      ${bravos.length || E.mentions.length ? `<h3 class="sous">Ce que vous avez fait de bien</h3><div class="mentions">${
        bravos.map((q) => `<div class="mention mention--ens"><span class="mention-i" aria-hidden="true">✦</span>
          <span><b>${esc(texteRetour(retourDe(S, idEq, q.id).k))}</b><span>« ${esc(q.eleve)} »</span></span></div>`).join('')}${
        E.mentions.map((id) => `<div class="mention"><span class="mention-i" aria-hidden="true">✦</span>
          <span><b>${esc(c.mentions[id].nom)}</b><span>${esc(c.mentions[id].court)}</span></span></div>`).join('')}</div>` : ''}
      ${ecrites.length ? `<h3 class="sous">Vos réponses</h3><dl class="vos-rep">${ecrites.map((q) => `<dt>${esc(q.eleve)}</dt>
        <dd>${esc(E.reponses[q.id])}${aUnBravo(S, idEq, q.id) ? ` <span class="vos-bravo">✦ ${esc(texteRetour(retourDe(S, idEq, q.id).k, true))}</span>` : ''}</dd>`).join('')}</dl>` : ''}
      ${J.apresDemande(c, E) ? `<h3 class="sous">Au début, puis à la fin</h3><dl class="vos-rep">${J.questionsAvantApres(c).map((q, i) => `<dt>${esc(q.q)}</dt>
        <dd><span class="aa-k">Au début :</span> ${esc(E.reponses[J.idAvant(i)])}</dd>
        <dd><span class="aa-k">À la fin :</span> ${R(J.idApres(i)) ? esc(E.reponses[J.idApres(i)]) : '<i>pas de réponse</i>'}</dd>`).join('')}</dl>` : ''}
      <div class="p-actions fin-actions"><button class="btn btn--f" type="button" data-imprimer-fin>Imprimer toute la partie (ou en PDF)</button></div>
    </div></section>`);
}

