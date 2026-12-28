// enseignant/direct.js — l'onglet « En direct » : le code, le chrono, le message
// à la classe, chaque équipe et le détail de ses réponses.

import { esc, icone } from '../outils.js';
import * as J from '../jeu.js';
import * as Rg from '../reglages.js';
import { carte, blocReleve } from '../carte.js';
import { SIGNAUX, texteSignal, MAX_MESSAGE, aUnBravo, retourDe, RETOURS, EMOJIS_EQUIPES } from '../seance.js';
import { encode } from '../vendor/uqr.js';
import { etat, ui, qid, etapeDe, chronoDe, chronoTexte, autresReponses } from './etat.js';
import { GRILLE, lire as lireObservation, indicateursEquipe } from './observation.js';
import { DECORS } from '../eleve/decors.js';

const lienEleve = () => new URL(`eleve.html?code=${etat.code}`, document.baseURI).href;

/**
 * Le code QR du lien direct, dessiné dans la page (aucun service extérieur). Noir sur blanc dans
 * tous les affichages, avec sa marge de quatre modules : c'est ce que lisent les caméras.
 * Gardé une fois calculé : l'onglet se redessine toutes les cinq secondes.
 */
const qrFaits = new Map();
function codeQR(lien) {
  if (!qrFaits.has(lien)) {
    const { size, data } = encode(lien, { ecc: 'M', border: 4 });
    const d = data.flatMap((ligne, y) => ligne.map((noir, x) => (noir ? `M${x} ${y}h1v1h-1z` : ''))).join('');
    qrFaits.set(lien, `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="Code QR du lien direct vers la séance"
      shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`);
  }
  return qrFaits.get(lien);
}

function etatTemps(e) {
  if (e.fini) return { cls: 't--ok', txt: 'terminé' };
  const x = etapeDe(e);
  const prevu = x.min * 60000;
  const t = prevu - Rg.resteEtape(etat.c, e, chronoDe());
  return { cls: t > 1.5 * prevu ? 't--alerte' : t > prevu ? 't--att' : 't--ok', txt: `${Math.floor(t / 60000)} / ${x.min} min` };
}

function segments(e) {
  const { etapesJeu } = etat;
  return `<div class="eq-seg" style="grid-template-columns:repeat(${etapesJeu.length},1fr)" aria-hidden="true">${
    etapesJeu.map((x, i) => `<i class="${e.fini || i < e.etape ? 'fait' : i === e.etape ? 'ici' : ''}"></i>`).join('')}</div>`;
}

function puces(e) {
  const { c, ecrites } = etat;
  const r = J.releve(c, e);
  const utiles = e.docs.filter((id) => J.docParId(c, id)?.utile).length;
  const p = [`relevés ${e.releves.length}/${c.releves.length}`];
  if (e.juge) p.push(`docs utiles ${utiles}/3`);
  if (e.atteinte >= 3) p.push(`villages vidés ${r.vides.length}/${J.nbVillages(c)}`, `corridor ${r.corridor}`);
  if (e.comps) p.push(`points de vue ${e.comps}/4`);
  p.push(`réponses ${ecrites.filter((q) => J.repondu(e, q.id)).length}/${ecrites.length}`);
  if (e.mentions.length) p.push(`✦ ${e.mentions.length} geste${e.mentions.length > 1 ? 's' : ''} reconnu${e.mentions.length > 1 ? 's' : ''}`);
  return `<div class="puces">${p.map((x) => `<span class="puce">${esc(x)}</span>`).join('')}</div>`;
}

/**
 * Le chrono en lecteur, comme une application de musique (conseil de l'experte UI/UX) : un gros bouton
 * démarrer / pause au centre ; autour, −5 et +5 minutes à l'étape de la plupart des équipes et « terminer l'étape ».
 * Des icônes : chaque bouton garde son nom (aria-label, qui commence par ce qu'on lit) et une infobulle. La remise à zéro,
 * qui efface le temps de toute la classe, attend dans « Le détail » : pas à côté de −5, où un clic de travers suffirait.
 */
function lecteur(ch, classe) {
  const b = (attrs, nom, contenu, cls = '') => `<button class="lecteur-b${cls}" type="button" ${attrs} aria-label="${esc(nom)}" title="${esc(nom)}">${contenu}</button>`;
  const grand = !ch.debut ? b('data-chrono="demarrer"', 'Démarrer le chrono maintenant', icone('jouer'), ' lecteur-b--g')
    : ch.pause ? b('data-chrono="reprendre"', 'Reprendre le chrono', icone('jouer'), ' lecteur-b--g')
      : b('data-chrono="pause"', 'Mettre le chrono en pause', icone('pause'), ' lecteur-b--g');
  const etape = classe ? `l'étape « ${classe.t} »` : '';
  return `<div class="lecteur">
    ${classe ? b(`data-minutes="${classe.id}" data-delta="-5" ${classe.min <= 1 ? 'disabled' : ''}`, `−5 minutes à ${etape}`, '<span aria-hidden="true">−5</span>') : ''}
    ${grand}
    ${classe ? b(`data-minutes="${classe.id}" data-delta="5"`, `+5 minutes à ${etape}`, '<span aria-hidden="true">+5</span>') : ''}
    ${classe ? b(`data-terminer="${classe.id}"`, `Terminer ${etape} maintenant : les équipes voient « Temps prévu dépassé »`, icone('fin')) : ''}
  </div>`;
}

/**
 * Avancer ensemble : un interrupteur, et l'étape ouverte avec le bouton qui ouvre la suivante. Retours du Playtest 2
 * (« ça ne marche pas ») : le geste n'avait aucun effet visible. On dit maintenant ce qu'il fait, combien d'équipes
 * attendent l'ouverture et combien y arrivent encore ; les équipes en attente le voient en grand chez elles.
 */
function vueRythme() {
  const { c, S, EQ } = etat;
  const r = S?.rythme, dernier = c.etapes.findIndex((x) => x.id === 'debrief');
  const ouverte = r && r.etape <= dernier ? c.etapes[r.etape] : null;
  const enJeu = EQ.filter((e) => !e.fini);
  const arrivees = r ? enJeu.filter((e) => e.etape >= r.etape).length : 0;
  const enRoute = r ? enJeu.length - arrivees : 0;
  return `<div class="rythme">
    <label class="bascule"><input type="checkbox" role="switch" data-rythme ${r ? 'checked' : ''} aria-describedby="rythme-d"><span class="bascule-p" aria-hidden="true"></span>
      <span>Avancer ensemble</span></label>
    ${r && r.etape > 0 ? `<button class="btn btn--f btn--s" type="button" data-rythme-precedente aria-label="Revenir à l'étape précédente"
      title="Revenir à l'étape précédente">←</button>` : ''}
    ${!r ? '' : ouverte ? `<span>Ouvert jusqu'à <b>${esc(ouverte.n)}. ${esc(ouverte.t)}</b></span>
      <button class="btn btn--s" type="button" data-rythme-suivante>${r.etape === dernier ? 'Ouvrir la fin' : 'Ouvrir l\'étape suivante'} →</button>`
      : '<span>Toutes les étapes sont ouvertes</span>'}
  </div>
  <p class="hint rythme-d" id="rythme-d">${!r ? 'Allumé : aucune équipe ne dépasse l\'étape que vous ouvrez. Elle termine son étape, puis attend votre signal.'
    : ouverte ? `${arrivees === 1 ? '1 équipe à cette étape (elle attendra votre signal pour la suite)' : `${arrivees} équipes à cette étape (elles attendront votre signal pour la suite)`} · ${enRoute} encore en route.`
      : 'Chaque équipe avance à son rythme jusqu\'à la fin.'}</p>`;
}

/**
 * La progression, à projeter (comme la course de Space Race dans Socrative, mais sans course) : chaque équipe, son
 * animal, sur l'étape où elle se trouve. Avec « avancer ensemble », les étapes pas encore ouvertes sont estompées.
 */
function vueProgression() {
  const { c, S, EQ, code, etapesJeu } = etat;
  const eq = [...EQ].sort((a, b) => a.creeLe - b.creeLe);
  const r = S?.rythme;
  const animal = (e) => `<span class="piste-a"><span class="piste-e" aria-hidden="true">${EMOJIS_EQUIPES[e.nom] || ''}</span><small>${esc(e.nom)}</small></span>`;
  return `<div class="projection prog-proj">
    <div class="prog-proj-h"><h2>La progression</h2><span class="prog-proj-code">Code : <b>${esc(code)}</b></span>
      <button class="btn btn--f btn--s" type="button" data-proj-prog aria-pressed="true">Quitter la projection</button></div>
    <ol class="piste" style="grid-template-columns:repeat(${etapesJeu.length + 1},minmax(0,1fr))">
      ${etapesJeu.map((x, i) => `<li class="${r && i > r.etape ? 'piste--fermee' : ''}"><p class="piste-t">${r && i > r.etape
        ? `${icone('cadenas')}<span class="cache-visuel">Pas encore ouverte : </span>` : ''}${esc(x.n)}. ${esc(x.t)}</p>
        <div class="piste-g">${eq.filter((e) => !e.fini && e.etape === i).map(animal).join('')}</div></li>`).join('')}
      <li class="piste--fin"><p class="piste-t">Terminé</p><div class="piste-g">${eq.filter((e) => e.fini || e.etape >= etapesJeu.length).map(animal).join('')}</div></li>
    </ol>${vueDefi(c, eq)}</div>`;
}

/**
 * Le défi de la classe (Playtest 5), sous la progression projetée : toute la classe avance ensemble, sans nom d'équipe
 * ni classement. Trois barres communes (lieux trouvés, points de vue entendus, lignes arrêtées), et une fresque : un
 * dessin des lieux de l'étape 2 se dévoile chaque fois que la classe trouve autant de lieux qu'il y a d'équipes.
 * Calculé à partir des fiches : aucune donnée nouvelle. Chez chaque équipe, une phrase seulement (sans comparaison).
 */
let defiVus = null;   // les dessins déjà dévoilés au dernier affichage : seul un dessin neuf s'anime (la vue se redessine souvent)
export function vueDefi(c, eq) {
  const n = eq.length;
  if (!n) return '';
  const lieux = eq.reduce((t, e) => t + (e.releves?.length || 0), 0), totLieux = n * c.releves.length;
  const pov = eq.reduce((t, e) => t + (e.comps || 0), 0), totPov = n * c.complications.length;
  const lignes = eq.filter((e) => J.ligneArretee(e)).length;
  const dessins = c.enquete ? [] : DECORS.slice(0, c.releves.length);
  const vus = Math.min(dessins.length, Math.floor(lieux / n));
  const deja = defiVus ?? vus;
  defiVus = vus;
  const barre = (t, v, tot) => `<div class="defi-b"><p class="defi-bt"><b>${t}</b><span class="mono">${v} sur ${tot}</span></p>
      <div class="defi-p" role="meter" aria-label="${t}" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${v}"><i style="width:${tot ? Math.round((100 * v) / tot) : 0}%"></i></div></div>`;
  return `<section class="defi" aria-labelledby="defi-t">
      <div class="defi-h"><h3 id="defi-t">Défi de la classe</h3><p class="hint">Toute la classe avance ensemble. Aucun nom d'équipe, aucun classement.</p></div>
      <div class="defi-barres">${barre('Lieux trouvés', lieux, totLieux)}${barre('Points de vue entendus', pov, totPov)}${barre('Lignes arrêtées', lignes, n)}</div>
      ${dessins.length ? `<p class="defi-f-t"><b>La fresque de la classe : ${vus} dessin${vus > 1 ? 's' : ''} sur ${dessins.length}.</b>
        Un dessin se dévoile chaque fois que la classe trouve ${n} lieu${n > 1 ? 'x' : ''} de plus.</p>
      <ol class="defi-f">${dessins.map((d, i) => `<li class="${i < vus && i >= deja ? 'defi-f--vu' : ''}">${i < vus ? `<div class="defi-f-d" aria-hidden="true">${d}</div>`
        : `<div class="defi-f-c"><span>À ${(i + 1) * n} lieux trouvés</span></div>`}<p>${esc(i < vus ? c.releves[i].t : `Dessin ${i + 1}`)}</p></li>`).join('')}</ol>` : ''}
    </section>`;
}

export function vueDirect() {
  if (ui.projProg) return vueProgression();
  const { c, S, EQ, code, choisie, ecrites, etapesJeu } = etat;
  const ch = chronoDe();
  const total = c.miseEnRoute.min + Rg.totalPrevu(c);
  const classe = Rg.etapeDeLaClasse(c, EQ);
  const sg = S?.signal;
  const eq = [...EQ].sort((a, b) => a.creeLe - b.creeLe);
  const sel = eq.find((e) => e.id === choisie);
  const lien = lienEleve();
  // ce que prévoit la séance, en clair : les minutes ET les questions de chaque étape
  const nq = (id) => ecrites.filter((q) => q.etape === id).length + (id === 'debrief' ? c.q.orales.length : 0);
  return `<div class="p-tete">
      <h2 class="cache-visuel">En direct</h2>
      <div class="tete-g">
        <section class="p-sect tete-code${ui.qrGrand ? ' tete-code--qr' : ''}">
          <div class="code-g">
            <div>
              <p class="sur">Code de la séance</p>
              <p class="code-v" id="code-seance">${esc(code)}</p>
            </div>
            <div class="qr-f">${codeQR(lien)}
              <button class="lien" type="button" data-qr aria-pressed="${!!ui.qrGrand}">${ui.qrGrand ? 'Réduire le code QR' : 'Agrandir le code QR'}</button>
            </div>
          </div>
          <p class="code-u code-liens"><a class="lien-direct" href="${esc(lien)}" target="_blank" rel="noopener"
              title="${esc(lien)}">${icone('lien')} Lien direct</a>
            <button class="lien lien-copier" type="button" data-copier="${esc(lien)}" aria-label="Copier le lien direct"
              title="Copier le lien">${icone('copier')}</button>
            <button class="lien" type="button" data-apercu="seance">${icone('oeil')} Voir comme une équipe</button></p>
        </section>
        <section class="p-sect tete-chrono">
          <p class="sur">${icone('horloge')} Chrono de la classe${ch.pause ? ' <span class="badge badge--pause">en pause</span>' : ''}</p>
          <p class="chrono${ch.debut ? '' : ' chrono--attente'}" id="chrono"><span id="chrono-v">${chronoTexte(ch)}</span> <span>sur ${total} min</span></p>
          ${lecteur(ch, classe)}
          <p class="lecteur-l">${classe ? `Étape de la plupart des équipes : <b>${esc(classe.t)}</b>, <span class="temps">${classe.min} min</span>`
            : ch.debut ? '' : 'Le chrono part avec la première équipe.'}</p>
          <details class="chrono-detail" data-k="chrono-detail" ${ui.ouverts.has('chrono-detail') ? 'open' : ''}>
            <summary>Le détail, étape par étape</summary>
            <ol>${etapesJeu.map((x) => `<li>${esc(x.t)} · <span class="temps">${x.min} min</span>${nq(x.id) ? ` · ${nq(x.id)} question${nq(x.id) > 1 ? 's' : ''}` : ''}</li>`).join('')}</ol>
            ${ch.debut ? `<p><button class="lien danger" type="button" data-chrono="zero">${icone('zero')} Remettre le chrono à zéro</button></p>` : ''}
          </details>
        </section>
      </div>
    </div>
    <section class="p-sect">
      <div class="p-sect-h"><h3>${icone('bulle')} Message à toute la classe</h3>
        <span class="hint">${texteSignal(sg) ? `Affiché : « ${esc(texteSignal(sg))} »` : 'Aucun message affiché.'}</span></div>
      <div class="signaux">
        ${Object.entries(SIGNAUX).map(([k, v]) => `<button class="btn btn--f bulle-b" data-signal="${k}" aria-pressed="${sg?.type === k}">${esc(v.court)}</button>`).join('')}
        ${texteSignal(sg) ? '<button class="lien danger" data-signal="">Retirer le message</button>' : ''}
      </div>
      <details class="msg-perso" data-k="msg-perso" ${ui.ouverts.has('msg-perso') ? 'open' : ''}><summary>Écrire votre propre message</summary>
      <form class="signal-perso" id="f-signal" autocomplete="off">
        <label class="champ"><span>Votre message, sans prénom (${MAX_MESSAGE} caractères au plus)</span>
          <input name="texte" maxlength="${MAX_MESSAGE}" placeholder="Ex. : Relisez la consigne avant de continuer."></label>
        <button class="btn btn--f btn-ic" type="submit" title="Envoyer">${icone('envoyer')}<span class="cache-visuel">Envoyer</span></button>
      </form></details>
    </section>
    <section class="p-sect">
      <div class="p-sect-h"><h3>Les équipes (${eq.length})</h3>
        <button class="btn btn--f btn--s" type="button" data-proj-prog aria-pressed="false">${icone('ecran')} Projeter la progression</button></div>
      ${vueRythme()}
      <div class="p-sect-h">
        <span class="hint">Temps dans l'étape / temps prévu · vert, puis ocre au-delà du prévu, rouge au-delà de 1,5 fois</span></div>
      ${eq.length ? '<p class="hint eq-aide">Touchez une équipe pour lire ses réponses, et saluer une bonne réponse d\'un <b>✦ Bravo</b> : l\'équipe le voit tout de suite.</p>' : ''}
      ${eq.length ? `<div class="equipes">${eq.map((e) => {
        const t = etatTemps(e), x = etapeDe(e);
        const attend = S?.rythme && !e.fini && e.etape >= S.rythme.etape && !manque(e, false).length;
        return `<button class="eq" data-equipe="${esc(e.id)}" aria-pressed="${e.id === choisie}">
          <span class="eq-h"><b>${esc(e.nom)}</b><span class="eq-t ${t.cls}">${t.txt}</span></span>
          <span class="eq-e">${e.fini ? 'Partie terminée' : `Étape ${x.n} · ${esc(x.t)}`}${attend ? ' <span class="badge badge--attend">attend votre signal</span>' : ''}</span>
          ${segments(e)}${puces(e)}</button>`;
      }).join('')}</div>`
      : `<p class="vide">Aucune équipe pour l'instant. Affichez le code <b>${esc(code)}</b> au tableau.</p>`}
    </section>
    ${sel ? vueDetail(sel) : ''}
    <section class="p-sect">
      <div class="p-sect-h"><h3>Fin de la séance</h3></div>
      <div class="p-actions">
        <button class="btn" data-rapport="1" ${EQ.length ? '' : 'disabled'}>${icone('imprimer')} Imprimer le rapport de séance</button>
        <button class="btn btn--f" data-export-reponses="1" ${EQ.length ? '' : 'disabled'}>${icone('tableur')} Exporter les réponses</button>
        <button class="btn btn--f" type="button" data-retour="1">Sauvegarder et quitter</button>
        ${S?.etat === 'ouverte' ? `<button class="btn btn--f danger" data-fermer="1">${icone('croix')} Fermer la séance</button>` : '<span class="hint">Séance fermée.</span>'}
        ${ui.effacer
          ? '<button class="btn btn--danger" data-effacer="oui">Oui, tout effacer</button><button class="btn btn--f" data-effacer="non">Annuler</button>'
          : '<button class="btn btn--f danger" data-effacer="demander">Effacer la séance et ses données</button>'}
      </div>
      <ul class="hint fin-aide">
        <li>Sauvegarder et quitter : tout est gardé, et les équipes peuvent continuer. Rouvrez la séance dans l'historique de
          « Vos séances », par exemple à la période suivante.</li>
        <li>Fermer : les équipes ne peuvent plus jouer ; les réponses et le rapport restent jusqu'à l'effacement.</li>
        <li>Effacer : la séance et ses données disparaissent pour de bon.</li>
      </ul>
    </section>`;
}

// Ce que l'équipe a à faire, étape par étape, et des phrases pour relancer sans donner la réponse.
const MISSIONS = {
  arrivee: ['Lire la question du jeu, puis écrire une hypothèse.', ['Lisez la question à voix haute. Que vous demande-t-on ?', 'Pensez à la côte gaspésienne : qui pouvait vivre là ?']],
  marche: ['Lire les six relevés (la liste, à droite), repérer le lieu de chacun sur la carte, puis répondre aux questions sous la carte.', ['Quel relevé n\'avez-vous pas encore lu ?', 'Où est ce lieu ? Regardez la flèche du nord : le nord est en haut.', 'Relisez le relevé : la réponse y est.']],
  dossier: ['Choisir les trois documents les plus utiles, lire le verdict, puis répondre à la question.', ['Ce document aide-t-il à dire QUI a le droit d\'habiter ici ?', 'Un document vrai peut ne pas servir à CETTE question.']],
  // « Prendre position » : les étapes 4 et 5 fusionnées (le tracé, puis les points de vue)
  trace: ['Donner une zone à chaque secteur, en garder au moins un en préservation, écrire pourquoi et arrêter la ligne ; puis entendre les quatre points de vue, changer la ligne si l\'équipe le veut, répondre aux questions.', ['Touchez un secteur, puis choisissez sa zone à droite.', 'Que protège votre ligne ? Qui doit partir ?', 'Les maisons barrées : ce sont les villages que vous videz.', 'Ce point de vue change-t-il votre ligne ?', 'Regardez le corridor et les maisons barrées sur votre carte.']],
  bilan: ['Comparer sa ligne à celle de 1970, puis répondre à la question.', ['Qu\'est-ce que la ligne de 1970 a fait que la vôtre ne fait pas ?']],
  agir: ['Lire ce qui a été réparé et les deux parcs d\'ailleurs, puis penser à un parc près de chez soi.', ['Lequel des deux parcs ressemble le plus à Forillon en 1970 ?', 'Un parc près de l\'école : qui peut y aller ? Qui ne peut pas ?']],
  debrief: ['Préparer ce que l\'équipe dira en classe.', ['Qu\'allez-vous dire à la classe ?']]
};

/** Ce qui manque à l'équipe pour continuer : les mêmes conditions que le bouton du bas, chez elle. */
function manque(e, avecRythme = true) {
  const { c, S } = etat;
  const x = etapeDe(e);
  const m = [];
  if (x.id === 'arrivee' && !J.repondu(e, 'F1.2') && e.atteinte === 0) m.push('Elle lit peut-être encore la question du jeu, ou écrit son hypothèse.');
  if (x.id === 'marche' && e.releves.length < c.releves.length) m.push(`${c.releves.length - e.releves.length} relevé${c.releves.length - e.releves.length > 1 ? 's' : ''} à faire.`);
  if (x.id === 'dossier' && !e.juge) m.push(`${e.docs.length} document${e.docs.length > 1 ? 's' : ''} choisi${e.docs.length > 1 ? 's' : ''} sur 3.`);
  if (x.id === 'trace') m.push(...J.manqueLigne(c, e).map((t) => `${t}.`));
  if (x.id === 'trace' && !J.ligneArretee(e) && !J.manqueLigne(c, e).length) m.push('Arrêter sa ligne (le bouton du bas).');
  if (x.id === 'trace' && J.ligneArretee(e) && e.comps < c.complications.length) m.push(`Point de vue ${e.comps} sur ${c.complications.length}.`);
  for (const q of [...Rg.aRattraper(c, e), ...Rg.questionsVisibles(c, e, x.id)]) if (q.requise && !J.repondu(e, q.id)) m.push(`Répondre à ${qid(q)} : « ${q.eleve} »`);
  if (avecRythme && !m.length && S?.rythme && e.etape >= S.rythme.etape && !e.fini) m.push('Rien : elle attend que vous ouvriez l\'étape suivante (Avancer ensemble).');
  return m;
}

/** Pour répondre à une main levée : l'étape, ce qu'elle a à faire, ce qui lui manque, la question en cours et sa réponse attendue. */
function ouEnEst(e) {
  const { c, S } = etat;
  if (e.fini) return '<div class="ou-en-est"><p><b>Partie terminée.</b> Toutes ses réponses sont plus bas.</p></div>';
  const x = etapeDe(e), t = etatTemps(e);
  const [mission, relances] = MISSIONS[x.id] || ['', []];
  const qs = Rg.questionsVisibles(c, e, x.id);
  const m = manque(e);
  return `<div class="ou-en-est">
    <div class="ou-h"><p class="sur">Où en est l'équipe</p>
      <button class="lien" type="button" data-apercu-etape="${e.etape}">${icone('oeil')} Ouvrir cette étape en aperçu (sans ses réponses)</button></div>
    <p class="ou-etape">Étape ${esc(x.n)} · <b>${esc(x.t)}</b> <span class="eq-t ${t.cls}">${t.txt}</span></p>
    <dl class="ou-l">
      <dt>À faire</dt><dd>${esc(mission)}</dd>
      <dt>Pour continuer</dt><dd>${m.length ? `<ul>${m.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>` : 'Rien ne manque : elle peut passer à la suite.'}</dd>
      ${relances.length ? `<dt>Pour relancer, sans donner la réponse</dt><dd><ul>${relances.map((y) => `<li>« ${esc(y)} »</li>`).join('')}</ul></dd>` : ''}
    </dl>
    ${qs.map((q) => {
      const r = String(e.reponses?.[q.id] || '').trim();
      return `<div class="rep rep--ici"><p class="k">${esc(qid(q))} · la question en cours${q.requise ? '' : ' · facultative'}</p>
        <p><b>${esc(q.eleve)}</b></p>${q.attendu ? `<p class="hint">Ce que l'équipe lit dessous : ${esc(q.attendu)}</p>` : ''}
        <p>${r ? esc(r) : 'pas encore de réponse'}</p>
        ${q.reponse ? `<p class="att"><span class="sur">Réponse attendue</span> ${esc(q.reponse)}</p>` : ''}</div>`;
    }).join('')}
  </div>`;
}

/**
 * Observer l'équipe : la grille à cocher (pour la recherche, gardée dans ce navigateur), puis ses mesures, en direct.
 * Une case vide veut dire « pas vu », pas « non ».
 */
function observer(e) {
  const g = lireObservation().grille[e.id] || {};
  // la pastille dit aussi en mots ce que sa couleur dit (lecteur d'écran, daltonisme)
  const pt = (ok) => (ok === true ? '<span class="pt pt--ok" aria-hidden="true">●</span><span class="cache-visuel">repère atteint :</span>'
    : ok === false ? '<span class="pt pt--non" aria-hidden="true">●</span><span class="cache-visuel">repère non atteint :</span>' : '');
  const lignes = indicateursEquipe(e);
  return `<div class="obs">
    <fieldset class="obs-g"><legend class="sur">Observer l'équipe <span class="hint">· cochez ce que vous voyez ; gardé dans ce navigateur</span></legend>
      <div class="obs-l">${GRILLE.map(([k, t]) => `<label class="obs-c"><input type="checkbox" data-obs="${k}" data-pour="${esc(e.id)}" ${g[k] ? 'checked' : ''}>
        <span>${esc(t)}</span></label>`).join('')}</div></fieldset>
    <details class="obs-m" data-k="mes-${esc(e.id)}" ${ui.ouverts.has(`mes-${e.id}`) ? 'open' : ''}><summary>Ses mesures, en direct</summary>
      <div class="tab-w"><table class="tab tab--mes"><caption class="cache-visuel">Les mesures de l'équipe ${esc(e.nom)}</caption>
        <tbody>${lignes.map((l, i) => `<tr><th scope="row">${i === 0 || lignes[i - 1].g !== l.g ? `<b>${esc(l.g)}</b> · ` : ''}${esc(l.k)}</th>
        <td>${pt(l.ok)} ${esc(l.v)}</td></tr>`).join('')}</tbody></table></div>
      <p class="avert"><span class="pt pt--ok" aria-hidden="true">●</span> repère atteint · <span class="pt pt--non" aria-hidden="true">●</span> non atteint ·
        sans pastille : pas de repère, ou pas encore mesuré. Les repères sont des hypothèses, à revoir après les essais.</p></details>
  </div>`;
}

/** Les deux questions avant / après de l'équipe, côte à côte. */
function avantApres(e) {
  const aa = etat.c.avantApresTous || [];   // même si le réglage a été éteint depuis : ses réponses restent lisibles
  if (!aa.some((q, i) => J.repondu(e, J.idAvant(i)))) return '';
  const r = (id) => String(e.reponses?.[id] || '').trim();
  return `<div class="aa-ens"><p class="sur">Au début, puis à la fin</p>${aa.map((q, i) => `<div class="rep">
      <p><b>${esc(q.q)}</b></p>
      <p><span class="k">Au début :</span> ${r(J.idAvant(i)) ? esc(r(J.idAvant(i))) : 'pas de réponse'}</p>
      <p><span class="k">À la fin :</span> ${r(J.idApres(i)) ? esc(r(J.idApres(i))) : 'pas encore'}</p></div>`).join('')}</div>`;
}

function vueDetail(e) {
  const { c, S, ecrites, EQ } = etat;
  // passer d'une équipe à l'autre sans remonter (retour d'essai, 21 déc. 2026) : toutes les équipes, celle-ci enfoncée
  const eqs = [...EQ].sort((a, b) => a.creeLe - b.creeLe);
  const suite = eqs[(eqs.findIndex((x) => x.id === e.id) + 1) % eqs.length];
  return `<section class="p-sect detail" id="detail">
    <div class="p-sect-h"><h3>Équipe ${esc(e.nom)}</h3><button class="lien" data-equipe="">${icone('croix')} Fermer</button></div>
    ${eqs.length > 1 ? `<nav class="detail-nav" aria-label="Changer d'équipe">${eqs.map((x) => `<button class="btn btn--f btn--s" type="button"
        data-equipe="${esc(x.id)}" aria-pressed="${x.id === e.id}">${esc(x.nom)}</button>`).join('')}
      ${suite && suite.id !== e.id ? `<button class="lien" type="button" data-equipe-suivante="${esc(suite.id)}">Équipe suivante : ${esc(suite.nom)} →</button>` : ''}</nav>` : ''}
    ${ouEnEst(e)}
    ${observer(e)}
    <h4 class="detail-tout">Toute sa partie</h4>
    <div class="detail-g">
      <div>${carte(c, e, { cliquable: false })}<div style="margin-top:12px">${blocReleve(c, e, true)}</div>
        ${e.juge ? `<p class="sur" style="margin-top:14px">Documents retenus</p><ul class="docs-r">${e.docs.map((id) => {
          const d = J.docParId(c, id);
          return !d ? '' : `<li class="${d.utile ? 'ok' : 'hs'}"><span aria-hidden="true">${d.utile ? '✓' : '—'}</span> ${esc(d.t)}${d.utile ? '' : ' <small>(hors sujet)</small>'}</li>`; }).join('')}</ul>` : ''}</div>
      <div class="rep-l">${ecrites.map((q) => {
        const r = String(e.reponses?.[q.id] || '').trim();
        const bravo = aUnBravo(S, e.id, q.id), ret = retourDe(S, e.id, q.id);
        return `<div class="rep${r ? '' : ' rep--vide'}${bravo ? ' rep--bravo' : ''}"><p class="k">${esc(qid(q))} · ${esc(c.etapes.find((x) => x.id === q.etape).t)}${q.requise ? '' : ' · facultative'}</p>
          <p><b>${esc(q.eleve)}</b></p><p>${r ? esc(r) : 'pas encore de réponse'}</p>
          ${r ? `<div class="retours" role="group" aria-label="Retour sur ${esc(qid(q))}">${Object.entries(RETOURS).map(([k, x]) =>
            `<button class="btn btn--f btn--s retour-b${x.positif ? '' : ' retour-b--piste'}" data-bravo="${esc(q.id)}" data-pour="${esc(e.id)}"
              data-k="${k}" aria-pressed="${ret?.k === k}" title="${esc(x.long)}"><span aria-hidden="true">${x.s}</span> ${esc(x.court)}</button>`).join('')}</div>` : ''}
          ${q.reponse ? `<details data-k="${esc(e.id)}-${esc(q.id)}" ${ui.ouverts.has(`${e.id}-${q.id}`) ? 'open' : ''}><summary class="hint">Réponse attendue</summary><p class="att">${esc(q.reponse)}</p></details>` : ''}</div>`;
      }).join('')}${autresReponses(e).map((x) => `<div class="rep"><p class="k">${esc(x.k)}</p><p><b>${esc(x.t)}</b></p><p>${esc(x.r)}</p></div>`).join('')}${avantApres(e)}</div>
    </div></section>`;
}
