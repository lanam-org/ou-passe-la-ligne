// eleve/sentier.js — l'allure d'un jeu de plateau (inspirée d'Ecosystem, Clementoni, que l'étudiante a joué en
// novembre 2026) : un sentier à cases, le pion de l'équipe qui avance, un carnet qui se remplit. Seulement l'allure :
// ni le but du jeu, ni la façon d'avancer, ni les mesures ne changent. Aucun score, aucun classement.
//
//   sentier()     les étapes en haut de l'écran : des cases numérotées sur un sentier, le pion sur la case en cours ;
//   miniCarte()   la presqu'île, ses cases et le pion qui saute de l'une à l'autre (la carte de chaque nouvelle étape) ;
//   collecte()    ce que l'équipe a rassemblé : relevés, documents, secteurs, points de vue, questions (des cases qui
//                 se remplissent) ; chaque question est aussi un jeton sous sa case du sentier, et une carte (questions.js).
//
// Dessins faits pour le jeu, à partir de la carte schématique de la presqu'île (carte.js) : rien n'est repris du
// plateau d'Ecosystem. Le pion est l'animal de l'équipe.

import { esc } from '../outils.js';
import { aDecider, repondu, questionsAvantApres, idAvant, idApres, apresDemande } from '../jeu.js';

/** Le pion : l'animal de l'équipe ; à défaut (aperçu), un pion dessiné. */
const PION_DESSIN = '<svg viewBox="-8 -10 16 20" width="16" height="20" aria-hidden="true"><circle cx="0" cy="-5" r="4.2" fill="currentColor"/>'
  + '<path d="M-6.5,9 Q-6.5,0 0,0 Q6.5,0 6.5,9 Z" fill="currentColor"/></svg>';

/** Le phare du cap Gaspé, au bout du sentier (décor, contour seulement : le rouge reste réservé au sens). */
const PHARE_TRAITS = '<path d="M-4,12 L-2.5,-6 L2.5,-6 L4,12 Z M-3.5,-6 L3.5,-6 L2.5,-10 L-2.5,-10 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
  + '<path d="M-3.2,2 L3.2,2" stroke="currentColor" stroke-width="1.6"/><path d="M5,-9 L8,-11 M5,-7 L8.5,-7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>';
const PHARE = `<svg class="sentier-phare" viewBox="-9 -14 18 28" width="16" height="24" aria-hidden="true">${PHARE_TRAITS}</svg>`;

/**
 * Les questions écrites d'une étape, toutes (celles qui se débloquent en cours d'étape comprises) : leurs
 * identifiants. L'arrivée a aussi les deux questions du début ; le retour sur la démarche, celles de la fin.
 */
export function questionsDe(c, E, etapeId) {
  const ids = (c.q?.ecrites || []).filter((q) => q.etape === etapeId).map((q) => q.id);
  const aa = questionsAvantApres(c);
  if (etapeId === 'arrivee') ids.unshift(...aa.map((q, i) => idAvant(i)));
  if (etapeId === 'debrief' && apresDemande(c, E)) ids.unshift(...aa.map((q, i) => idApres(i)));
  return ids;
}

/**
 * Le sentier des étapes, en haut. Chaque case est un bouton (revenir à une étape déjà atteinte, comme avant) ;
 * le pion se tient sur la case en cours ; les cases franchies portent un ✓ ; le tracé est plein jusqu'au pion,
 * pointillé ensuite. Sous chaque case, un petit jeton par question de l'étape, plein une fois répondue.
 * @param c     le contenu
 * @param vis   les étapes visibles (etapesVisibles), dans l'ordre
 * @param idx   id d'étape → indice dans le contenu
 * @param E     la fiche de l'équipe
 * @param emoji l'animal de l'équipe ('' : pion dessiné)
 */
export function sentier(c, vis, idx, E, emoji) {
  const ici = vis.findIndex((x) => idx(x.id) === E.etape);
  const part = vis.length > 1 ? Math.max(0, ici) / (vis.length - 1) : 0;
  const cases = vis.map((x) => {
    const i = idx(x.id);
    const etat = i < E.etape ? 'fait' : i === E.etape ? 'ici' : 'avenir';
    const dedans = etat === 'fait' ? '✓' : etat === 'ici' ? (emoji || PION_DESSIN) : esc(x.n);
    const qs = questionsDe(c, E, x.id), rep = qs.filter((id) => repondu(E, id)).length;
    const jetons = qs.length ? `<span class="sentier-q" aria-hidden="true">${qs.map((id) => `<i class="${repondu(E, id) ? 'on' : ''}"></i>`).join('')}</span>` : '';
    const dit = qs.length ? ` ; ${rep} question${qs.length > 1 ? 's' : ''} répondue${rep > 1 ? 's' : ''} sur ${qs.length}` : '';
    return `<button type="button" data-etape="${i}" class="sentier-c sentier-c--${etat}"
      ${etat === 'ici' ? 'aria-current="step"' : ''} ${i > E.atteinte ? 'disabled' : ''}
      aria-label="Étape ${esc(x.n)} : ${esc(x.t)}${etat === 'fait' ? ' (faite)' : ''}${dit}"
      title="${esc(x.n)}. ${esc(x.t)}${qs.length ? ` · un point par question : ${rep} sur ${qs.length} répondue${rep > 1 ? 's' : ''}` : ''}">
      <span aria-hidden="true">${dedans}</span>${jetons}</button>`;
  }).join('');
  return `<div class="sentier" style="--avance:${part.toFixed(3)}">${cases}${PHARE}</div>`;
}

/* ------------------------------------------------------------------ la mini-carte de la presqu'île */

// Le chemin du pion sur la presqu'île, d'ouest en est, jusqu'au cap (coordonnées de carte.js, toutes sur la terre).
const CHEMIN = [[62, 140], [100, 215], [150, 290], [205, 205], [260, 280], [310, 215], [365, 240], [418, 236]];

/** n cases réparties à distances égales le long du chemin. */
export function cases(n) {
  const seg = CHEMIN.slice(1).map((p, i) => Math.hypot(p[0] - CHEMIN[i][0], p[1] - CHEMIN[i][1]));
  const total = seg.reduce((s, x) => s + x, 0);
  return Array.from({ length: n }, (_, k) => {
    let d = n > 1 ? (total * k) / (n - 1) : 0;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) {
        const t = seg[i] ? Math.min(1, d / seg[i]) : 0;
        return [CHEMIN[i][0] + (CHEMIN[i + 1][0] - CHEMIN[i][0]) * t, CHEMIN[i][1] + (CHEMIN[i + 1][1] - CHEMIN[i][1]) * t].map((v) => Math.round(v));
      }
      d -= seg[i];
    }
    return CHEMIN[CHEMIN.length - 1];
  });
}

/**
 * La presqu'île vue d'en haut, ses cases, et le pion qui saute de la case `de` à la case `a` (indices dans les
 * étapes visibles ; `de` absent : le pion se pose). Décoratif : la carte de chaque nouvelle étape est aria-hidden.
 */
export function miniCarte(c, n, de, a, emoji) {
  const pts = cases(n);
  const p = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  const trace = (k) => pts.slice(0, k + 1).map((q) => q.join(',')).join(' ');
  const terre = c.secteurs.map((s) => `<path d="${s.d}" fill="var(--terre)" stroke="var(--surface)" stroke-width="2" stroke-linejoin="round"/>`).join('');
  const ronds = pts.map(([x, y], i) => `<g class="mc-case${i < a ? ' mc-case--fait' : i === a ? ' mc-case--ici' : ''}">
      <circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 4.5}" text-anchor="middle">${i < a ? '✓' : i + 1}</text></g>`).join('');
  const [x0, y0] = p(de ?? a), [x1, y1] = p(a);
  const pion = emoji
    ? `<text class="mc-pion-e" x="0" y="7" text-anchor="middle">${esc(emoji)}</text>`
    : '<g fill="var(--primaire)"><circle cx="0" cy="-6" r="6"/><path d="M-9,12 Q-9,-1 0,-1 Q9,-1 9,12 Z"/></g>';
  return `<svg class="mini-carte" viewBox="30 92 420 252" aria-hidden="true" focusable="false">
    <rect x="30" y="92" width="420" height="252" fill="var(--mer)"/>
    <path d="M30,96 L40,108 L40,332 L30,336 Z" fill="var(--terre)"/>
    ${terre}
    <polyline points="${pts.map((q) => q.join(',')).join(' ')}" class="mc-chemin"/>
    <polyline points="${trace(Math.max(0, Math.min(a, de ?? a)))}" class="mc-chemin mc-chemin--fait"/>
    ${ronds}
    <g transform="translate(437 230) scale(1.3)" class="mc-phare">${PHARE_TRAITS}</g>
    <g class="mc-pion" style="--x0:${x0}px;--y0:${y0 - 22}px;--x1:${x1}px;--y1:${y1 - 22}px;--xm:${(x0 + x1) / 2}px;--ym:${Math.min(y0, y1) - 52}px">
      <circle r="17" class="mc-pion-f"/>${pion}</g>
  </svg>`;
}

/* ------------------------------------------------------------------ la collecte */

/** Les compteurs de la collecte : ce que l'équipe a rassemblé jusqu'ici (questions : toutes celles de la partie). */
export function comptes(c, E) {
  const qs = c.etapes.filter((x) => x.id !== 'avis').flatMap((x) => questionsDe(c, E, x.id));
  return {
    releves: [E.releves.length, c.releves.length],
    docs: [E.docs.length, 3],
    secteurs: [c.secteurs.length - aDecider(c, E).length, c.secteurs.length],
    pov: [E.comps, c.complications.length],
    questions: [qs.filter((id) => repondu(E, id)).length, qs.length]
  };
}

// chaque rangée dit son étape (retour d'essai, 22 déc. 2026 : « documents retenus 0 sur 3 », à l'étape 2, faisait
// croire à un oubli) ; une rangée d'une étape à venir est grisée et le dit
const LIGNES = [
  ['releves', 'Relevés lus', 'marche'],
  ['docs', 'Documents retenus', 'dossier'],
  ['secteurs', 'Secteurs décidés', 'trace'],
  ['pov', 'Points de vue entendus', 'trace'],
  ['questions', 'Questions répondues', '']
];

/**
 * Le carnet qui se remplit, comme une piste de plateau : une rangée de cases par chose à rassembler. Pas de points :
 * seulement ce qui est fait. Les cases remplies depuis le dernier affichage (`avant`) apparaissent avec un petit saut.
 */
export function collecte(c, E, avant, o = {}) {
  const k = comptes(c, E);
  const rangees = LIGNES.map(([id, nom, etapeId]) => {
    const [fait, total] = k[id];
    const deja = avant ? avant[id]?.[0] ?? fait : fait;
    const x = etapeId && c.etapes.find((y) => y.id === etapeId);
    const plusTard = x && c.etapes.indexOf(x) > E.atteinte;
    const cs = Array.from({ length: total }, (_, i) => `<i class="${i < fait ? 'on' : ''}${i < fait && i >= deja ? ' neuf' : ''}"></i>`).join('');
    return `<li class="${fait >= total ? 'complet' : ''}${plusTard ? ' col--plus-tard' : ''}"><span class="col-k">${x ? `<span class="col-e">Étape ${esc(x.n)}</span> ` : ''}${nom}</span>
      <span class="col-c" aria-hidden="true">${cs}</span><span class="col-n">${plusTard ? 'à venir' : `${fait} sur ${total}`}</span></li>`;
  }).join('');
  // le défi de la classe (Playtest 5) : une phrase, sans comparaison ; les barres communes sont à l'écran de la classe
  return `<div class="bloc collecte"><h3>Ce que vous avez rassemblé</h3><ul class="col-l">${rangees}</ul>
    ${!o.defi || c.enquete ? '' : `<p class="defi-l"><span aria-hidden="true">✦</span> Vos lieux trouvés, vos points de vue et votre ligne comptent aussi
      pour le défi de toute la classe, sur l'écran de la classe.</p>`}</div>`;
}
