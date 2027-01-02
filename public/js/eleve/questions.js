// eleve/questions.js — les questions écrites en équipe : la case, le compteur, le « bravo »
// de l'enseignant·e, ce qui manque encore, et « À rattraper ».

import { esc } from '../outils.js';
import * as J from '../jeu.js';
import * as Rg from '../reglages.js';
import { aUnBravo, retourDe, RETOURS, texteRetour } from '../seance.js';
import { etat } from './etat.js';

export const MAX_REPONSE = 400;   // deux ou trois phrases ; le compteur sous la case le montre
export const PAS_FINI = 'Répondez à la question avant de continuer.';

/**
 * Où chercher la réponse : le relevé, le point de vue ou le document qui sert à cette question (son champ `sert`
 * dans le contenu). Un relevé ou un point de vue déjà vus se rouvrent d'un clic.
 */
function ouChercher(q) {
  const { c, E } = etat;
  const ici = c.etapes[E.etape]?.id;
  const l = [];
  c.releves.forEach((r, i) => { if ((r.sert || []).includes(q.id) && E.releves.includes(i)) l.push(ici === 'marche'
    ? `<button type="button" class="lien lien-ou" data-releve="${i}">relevé ${i + 1}, « ${esc(r.t)} »</button>` : `relevé ${i + 1}, « ${esc(r.t)} »`); });
  c.complications.forEach((x, i) => { if ((x.sert || []).includes(q.id) && i < E.comps) l.push(ici === 'trace'
    ? `<button type="button" class="lien lien-ou" data-pov="${i}">point de vue ${i + 1}, « ${esc(x.t)} »</button>` : `point de vue ${i + 1}, « ${esc(x.t)} »`); });
  // au dossier, après le verdict : le document qui sert est montré ici, en entier (retour d'essai, 22 déc. 2026 :
  // « relire les douze documents » noyait la question)
  const docs = q.etape === 'dossier' && E.juge ? c.documents.filter((d) => (d.sert || []).includes(q.id)) : [];
  if (docs.length) return `<div class="qe-docs"><p class="qe-ou">Le document qui sert à répondre :</p>${docs.map((d) => `<div class="qe-doc">
    <p class="doc-k">${esc(d.genre)}</p><p class="qe-doc-t">${esc(d.t)}</p><p>${esc(d.x)}</p>
    ${d.s ? `<p class="ref-src">Source : ${esc(d.s)}</p>` : ''}</div>`).join('')}</div>`;
  if (q.etape === 'dossier') c.documents.forEach((d) => { if ((d.sert || []).includes(q.id)) l.push(`le document « ${esc(d.t)} »`); });
  (c.ailleurs || []).forEach((a) => { if ((a.sert || []).includes(q.id)) l.push(`${esc(a.pays)}, « ${esc(a.t)} »`); });
  // à la décision de 1970 : l'encadré qui sert (F2.5 et F2.7, « Et les familles, après ? »)
  if (q.etape === 'bilan') (c.bilan || []).slice(1).forEach((b) => { if ((b.sert || []).includes(q.id)) l.push(`l'encadré « ${esc(b.t)} »`); });
  return l.length ? `<p class="qe-ou">Où chercher : ${l.join(' · ')}</p>` : '';
}

/**
 * Le numéro de la carte d'une question : celui de son étape, puis son rang (2.1 pour F2.1 ; 7.1 pour F8.1, à la
 * septième étape) ; « Début 1 », « Fin 1 » pour les questions avant / après.
 */
export function numeroCarte(id) {
  const n = Rg.numeroQuestion(etat.c, id);
  if (n) return n;
  let m = /^F(\d+\.\d+)$/.exec(id);
  if (m) return m[1];
  // « Hypothèse 1 », « Hypothèse 2 » : « Début 1 / 2 » faisait croire à deux scénarios (retour d'essai, 22 déc. 2026)
  m = /^AV(\d+)$/.exec(id);
  if (m) return `Hypothèse ${m[1]}`;
  m = /^AP(\d+)$/.exec(id);
  return m ? `Hypothèse ${m[1]}, à la fin` : '';
}

/**
 * Une question écrite : la question, ce qu'on attend, où chercher, la case. `court` : dans la colonne de droite.
 * Elle a l'allure d'une carte de jeu (son numéro, une épaisseur) ; répondue, elle reçoit un tampon « Répondu ».
 */
export function blocQuestion(q, { court = false } = {}) {
  const { E, S, idEq } = etat;
  const bravo = aUnBravo(S, idEq, q.id), ret = retourDe(S, idEq, q.id), num = numeroCarte(q.id);
  return `<div class="qe qe--carte${J.repondu(E, q.id) ? ' qe--faite' : ''}${bravo ? ' qe--bravo' : ''}${court ? ' qe--court' : ''}">
    <label class="qe-l" for="r-${esc(q.id)}"><span class="sur">${num ? `<span class="qe-num" aria-hidden="true">${esc(num)}</span>` : ''}Question pour l'équipe${q.requise ? '' : ' · facultative'}</span>${esc(q.eleve)}</label>
    ${q.attendu ? `<p class="qe-att"><span>Ce qu'on attend :</span> ${esc(q.attendu)}</p>` : ''}
    ${ouChercher(q)}
    <textarea id="r-${esc(q.id)}" data-rep="${esc(q.id)}" rows="${court ? 3 : 2}" maxlength="${MAX_REPONSE}"
      placeholder="Une ou deux phrases, écrites ensemble.">${esc(E.reponses?.[q.id] || '')}</textarea>
    <div class="qe-pied"><span class="qe-tampon" aria-hidden="true">✓ Répondu</span>
      <p class="qe-compte" data-compte="${esc(q.id)}" aria-hidden="true">${String(E.reponses?.[q.id] || '').length} / ${MAX_REPONSE}</p></div>
    ${ret ? `<p class="qe-bravo${bravo ? '' : ' qe-bravo--piste'}"><span aria-hidden="true">${RETOURS[ret.k].s}</span>
      ${esc(texteRetour(ret.k))}.</p>` : ''}
  </div>`;
}

/** Les questions qui ont reçu un « bravo » de l'enseignant·e (écrites dans cette séance). */
export const questionsBravo = () => (etat.c.q?.ecrites || []).filter((q) => aUnBravo(etat.S, etat.idEq, q.id));

/**
 * Les questions écrites REQUISES de l'étape que l'équipe peut déjà voir ; les facultatives vont à part, dans
 * « Pour aller plus loin » (plusLoin), en bas de l'étape (retour d'essai, 21 déc. 2026). `o.toutes` : les deux.
 */
export const blocQuestions = (etapeId, filtre = () => true, o = {}) =>
  Rg.questionsVisibles(etat.c, etat.E, etapeId).filter(filtre).filter((q) => o.toutes || q.requise)
    .map((q) => blocQuestion(q, o)).join('');

/** Ce qui débloque une question pas encore visible, en une phrase (sa place reste marquée). */
function quandVient(q) {
  const { c } = etat;
  const i = c.releves.findIndex((r) => (r.sert || []).includes(q.id));
  if (q.etape === 'marche' && i >= 0) return `Elle arrive avec le relevé ${i + 1}, une fois son lieu repéré sur la carte.`;
  const m = /^F5\.(\d+)$/.exec(q.id);
  if (m) return `Elle arrive avec le point de vue ${m[1]}.`;
  return 'Elle arrive plus loin dans l\'étape.';
}

/**
 * Les questions facultatives de l'étape, à part : les « quêtes secondaires » (Playtest 7 ; « Pour aller plus loin »
 * avant). Ouvert, mais séparé des questions requises, et elles ne bloquent rien. Chacune a un titre court, si le
 * contenu lui en donne un (q.quete). Vide s'il n'y en a aucune.
 */
export function plusLoin(etapeId, o = {}) {
  const { c, E } = etat;
  const toutes = (c.q?.ecrites || []).filter((q) => q.etape === etapeId && !q.requise && (!o.filtre || o.filtre(q)));
  const vues = toutes.filter((q) => Rg.debloquee(q, E, c));
  if (!toutes.length) return '';
  const n = vues.length, reste = toutes.length - n;
  return `<details class="plus-loin" open><summary><span aria-hidden="true">✦</span> Quêtes secondaires <span class="plus-loin-k">· ${n
    ? `${n} facultative${n > 1 ? 's' : ''}` : 'facultatif'}</span></summary>
    <p class="hint">Si votre équipe a le temps : elles ne bloquent rien.${reste ? ` D'autres arriveront dans l'étape.` : ''}</p>
    ${vues.map((q) => `${q.quete ? `<p class="sq-t${J.repondu(E, q.id) ? ' sq-t--faite' : ''}"><span aria-hidden="true">✦</span> ${esc(q.quete)}${
      J.repondu(E, q.id) ? ' <small>· faite</small>' : ''}</p>` : ''}${blocQuestion(q, o)}`).join('')}</details>`;
}

/**
 * Les quêtes secondaires de l'étape, pour le journal (Playtest 7) : celles déjà arrivées, faites ou pas. Rien de
 * plus quand elles sont faites : ni point ni récompense.
 */
export function quetesSecondaires(etapeId) {
  const { c, E } = etat;
  return (c.q?.ecrites || []).filter((q) => q.etape === etapeId && !q.requise && Rg.debloquee(q, E, c))
    .map((q) => ({ t: q.quete || `Question ${numeroCarte(q.id) || ''}`.trim(), fait: J.repondu(E, q.id) }));
}

/**
 * Toutes les questions de l'étape sous la carte, toujours au même endroit et dans le même ordre (retours d'essai,
 * 21 et 22 déc. 2026) : une question requise pas encore débloquée garde sa place, et dit ce qui l'amène ; puis
 * les quêtes secondaires.
 */
export function questionsSous(etapeId) {
  const { c, E } = etat;
  const req = (c.q?.ecrites || []).filter((q) => q.etape === etapeId && q.requise);
  const cartes = req.map((q) => (Rg.debloquee(q, E, c) ? blocQuestion(q) : `<div class="qe qe--bientot" aria-label="Question à venir">
      <p class="sur">${numeroCarte(q.id) ? `<span class="qe-num">${esc(numeroCarte(q.id))}</span>` : ''}Question pour l'équipe</p>
      <p class="hint">${esc(quandVient(q))}</p></div>`)).join('');
  const plus = plusLoin(etapeId);
  return cartes || plus ? `<div class="q-sous">${cartes ? `<h3 class="sous q-sous-t">Les questions de l'équipe</h3>${cartes}` : ''}${plus}</div>` : '';
}
/** Toutes les questions requises visibles de l'étape ont une réponse. */
export const ok = (etapeId) => Rg.requisesOK(etat.c, etat.E, etapeId);
export const R = (id) => J.repondu(etat.E, id);

/** Les questions requises d'une étape déjà passée, restées sans réponse. */
/**
 * Les questions requises d'une étape précédente, encore vides. Jamais dans l'aperçu de l'enseignant·e (demande d'Ana,
 * 2 janv. 2027) : il ouvre n'importe quelle étape sans réponses, et « À rattraper » s'y mêlait à l'étape montrée. Une
 * équipe, elle, ne passe pas une étape sans ses questions requises.
 */
export const aRattraper = () => (etat.apercu ? [] : Rg.aRattraper(etat.c, etat.E));

export function rattrapage() {
  const qs = aRattraper();
  if (!qs.length) return '';
  return `<div class="rattrapage"><p class="sur">À rattraper</p>
    <p class="hint">${qs.length > 1 ? 'Ces questions d\'une étape précédente attendent' : 'Cette question d\'une étape précédente attend'} votre réponse.</p>
    ${qs.map((q) => blocQuestion(q)).join('')}</div>`;
}

/** La première réponse requise encore vide : « À rattraper » d'abord, puis l'étape en cours. */
export function reponseManquante() {
  const { c, E } = etat;
  const ici = c.etapes[E.etape].id;
  // au retour sur la démarche, les deux questions du début (avant / après) passent avant celles de l'étape
  const apres = ici === 'debrief' && J.apresDemande(c, E) ? J.questionsAvantApres(c).map((q, i) => ({ id: J.idApres(i), requise: true })) : [];
  return [...aRattraper(), ...apres, ...Rg.questionsVisibles(c, E, ici)].find((q) => q.requise && !R(q.id));
}
