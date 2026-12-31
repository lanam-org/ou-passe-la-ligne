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
import { aDecider, repondu, questionsAvantApres, idAvant, idApres, apresDemande, ligneArretee } from '../jeu.js';

/** Les quêtes portent des chiffres romains (look RPG, Playtest 6) ; le texte lu garde les chiffres arabes. */
export const romain = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Number(n)] || String(n);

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
    const dedans = etat === 'fait' ? '✓' : etat === 'ici' ? (emoji || PION_DESSIN) : romain(x.n);
    const qs = questionsDe(c, E, x.id), rep = qs.filter((id) => repondu(E, id)).length;
    const jetons = qs.length ? `<span class="sentier-q" aria-hidden="true">${qs.map((id) => `<i class="${repondu(E, id) ? 'on' : ''}"></i>`).join('')}</span>` : '';
    const dit = qs.length ? ` ; ${rep} question${qs.length > 1 ? 's' : ''} répondue${rep > 1 ? 's' : ''} sur ${qs.length}` : '';
    return `<button type="button" data-etape="${i}" class="sentier-c sentier-c--${etat}"
      ${etat === 'ici' ? 'aria-current="step"' : ''} ${i > E.atteinte ? 'disabled' : ''}
      aria-label="Quête ${esc(x.n)} : ${esc(x.t)}${etat === 'fait' ? ' (faite)' : ''}${dit}"
      title="Quête ${romain(x.n)} · ${esc(x.t)}${qs.length ? ` · un point par question : ${rep} sur ${qs.length} répondue${rep > 1 ? 's' : ''}` : ''}">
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
    sceau: [ligneArretee(E) ? 1 : 0, 1],
    cle: [E.compteurs?.cadenasOuvert ? 1 : 0, c.cadenas ? 1 : 0],
    questions: [qs.filter((id) => repondu(E, id)).length, qs.length]
  };
}

// Les objets du sac, dessinés au trait (couleur d'écorce) : une page de relevé, un document roulé, une carte de point
// de vue, le sceau de la ligne, la clé des archives.
const ICONES = {
  releve: 'M7,4 L22,4 L26,8 L26,28 L7,28 Z',
  doc: 'M6,7 Q6,4 9,4 L26,4 L26,25 Q26,28 23,28 L6,28 Z M9,4 Q12,4 12,7 L12,10 L6,10',
  pov: 'M8,5 L24,5 Q27,5 27,8 L27,25 Q27,28 24,28 L8,28 Q5,28 5,25 L5,8 Q5,5 8,5 Z',
  sceau: 'M16,3 L19,7 L24,6 L25,11 L29,14 L26,18 L27,23 L22,24 L19,28 L16,25 L13,28 L10,24 L5,23 L6,18 L3,14 L7,11 L8,6 L13,7 Z',
  cle: 'M5,16 A5,5 0 1 1 15,16 A5,5 0 1 1 5,16 Z M15,14.5 L28,14.5 L28,18 L25,18 L25,21 L22,21 L22,18 L15,18 Z'
};

/**
 * Le sac de terrain (look RPG, Playtest 6) : chaque chose rassemblée y entre comme un objet ; ce qui viendra reste
 * grisé, sans être dévoilé. `avant` : les compteurs au dernier affichage (les objets neufs sautent une fois).
 */
export function objetsSac(c, E, avant = null) {
  const l = [];
  const neuf = (k, i) => !!avant && i >= (avant[k]?.[0] ?? Infinity);
  const ajouter = (k, faits, total, f) => {
    for (let i = 0; i < total; i++) l.push(i < faits ? { k, ...f(i), neuf: neuf(k, i) } : { k, vide: true });
  };
  ajouter('releves', E.releves.length, c.releves.length, (i) => {
    const r = E.releves[i];
    return { icone: 'releve', marque: String(r + 1), court: `Relevé ${r + 1}`, nom: `Relevé ${r + 1} · ${c.releves[r].t}` };
  });
  ajouter('docs', E.docs.length, 3, (i) => {
    const d = c.documents.find((x) => x.id === E.docs[i]);
    return { icone: 'doc', marque: '', court: `Doc. ${String(E.docs[i]).replace(/^d/, '')}`, nom: `Document · ${d ? d.t : E.docs[i]}` };
  });
  ajouter('sceau', ligneArretee(E) ? 1 : 0, 1, () => ({ icone: 'sceau', marque: '', court: 'Sceau', nom: 'Le sceau « Ligne arrêtée »' }));
  ajouter('pov', E.comps, c.complications.length, (i) => ({ icone: 'pov', marque: String(i + 1), court: `P. de vue ${i + 1}`,
    nom: `Point de vue ${i + 1} · ${c.complications[i].t}` }));
  if (c.cadenas) ajouter('cle', E.compteurs?.cadenasOuvert ? 1 : 0, 1, () => ({ icone: 'cle', marque: '', court: 'Clé', nom: 'La clé des archives de 1970' }));
  return l.map((o) => ({ ...o, icone: o.icone || { releves: 'releve', docs: 'doc', pov: 'pov' }[o.k] || o.k }));
}

/**
 * Le bas du carnet (look RPG, Playtest 6) : trois onglets, le journal de quête (les objectifs de la quête en cours,
 * cochés au fur et à mesure, puis ses quêtes secondaires), le sac de terrain et les hauts faits (Playtest 7 : les
 * gestes reconnus et les bravos de l'enseignant·e, seulement ceux obtenus : ni liste d'avance, ni total). Dessous,
 * toujours : les questions répondues, et le défi de la classe. Aucun point, aucun classement.
 * `o` : { defi, objectifs: [{ t, fait, compte }], secondaires: [{ t, fait }], faits: [{ nom, court, neuf, ens }],
 * quete: { n, t }, onglet: 'journal'|'sac'|'faits' }.
 */
export function collecte(c, E, avant, o = {}) {
  const k = comptes(c, E);
  const sac = objetsSac(c, E, avant);
  const n = sac.filter((x) => !x.vide).length;
  const onglet = ['journal', 'sac', 'faits'].includes(o.onglet) ? o.onglet : 'journal';
  const journal = onglet === 'journal';
  const faits = o.faits || [];
  const secondaires = o.secondaires || [];
  const [qf, qt] = k.questions, qd = avant ? avant.questions?.[0] ?? qf : qf;
  const cs = Array.from({ length: qt }, (_, i) => `<i class="${i < qf ? 'on' : ''}${i < qf && i >= qd ? ' neuf' : ''}"></i>`).join('');
  const objectifs = o.objectifs || [];
  return `<div class="bloc collecte">
    <div class="onglets-c" role="tablist" aria-label="Votre carnet">
      <button type="button" role="tab" id="onglet-journal" data-carnet-onglet="journal" aria-selected="${journal}" aria-controls="panneau-carnet">Journal</button>
      <button type="button" role="tab" id="onglet-sac" data-carnet-onglet="sac" aria-selected="${onglet === 'sac'}" aria-controls="panneau-carnet">Sac (${n})</button>
      <button type="button" role="tab" id="onglet-faits" data-carnet-onglet="faits" aria-selected="${onglet === 'faits'}" aria-controls="panneau-carnet">Hauts faits</button>
    </div>
    <div class="panneau-c" id="panneau-carnet" role="tabpanel" aria-labelledby="onglet-${onglet}">${onglet === 'faits'
      ? `<p class="hint faits-h">Ce que votre équipe a fait de bien, quand elle l'a fait.</p>${faits.length
        ? `<ul class="faits">${faits.map((x) => `<li class="fait-l${x.neuf ? ' neuf' : ''}${x.ens ? ' fait-l--ens' : ''}"><span class="fait-s" aria-hidden="true">✦</span>
          <span><b>${esc(x.nom)}</b><span>${esc(x.court)}</span></span></li>`).join('')}</ul>`
        : '<p class="hint">Aucun pour l\'instant : ils viennent en faisant, pas en réussissant.</p>'}`
      : journal
      ? `${o.quete ? `<p class="journal-t">Quête ${romain(o.quete.n)} · ${esc(o.quete.t)}</p>` : ''}
        ${objectifs.length ? `<ul class="objectifs">${objectifs.map((x) => `<li class="${x.fait ? 'fait' : ''}"><span class="obj-c" aria-hidden="true">${x.fait ? '✓' : ''}</span>
          <span>${esc(x.t)}${x.compte ? ` <small>${esc(x.compte)}</small>` : ''}<span class="cache-visuel">${x.fait ? ' : fait' : ' : à faire'}</span></span></li>`).join('')}</ul>`
          : '<p class="hint">Rien d\'obligatoire ici : lisez, puis continuez.</p>'}
        ${secondaires.length ? `<p class="sq-j"><span aria-hidden="true">✦</span> Quêtes secondaires <small>· facultatives</small></p>
          <ul class="objectifs objectifs--sq">${secondaires.map((x) => `<li class="${x.fait ? 'fait' : ''}"><span class="obj-c" aria-hidden="true">${x.fait ? '✓' : ''}</span>
          <span>${esc(x.t)}<span class="cache-visuel">${x.fait ? ' : faite' : ' : facultative'}</span></span></li>`).join('')}</ul>` : ''}`
      : `<ul class="sac" aria-label="Le sac : ${n} objet${n > 1 ? 's' : ''}">${sac.map((x) => x.vide
        ? `<li class="sac-o sac-o--vide" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="${ICONES[x.icone]}"/></svg></li>`
        : `<li class="sac-o${x.neuf ? ' neuf' : ''}" title="${esc(x.nom)}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${ICONES[x.icone]}"/>${x.marque
          ? `<text x="16" y="21" text-anchor="middle">${esc(x.marque)}</text>` : ''}</svg><span class="sac-n" aria-hidden="true">${esc(x.court)}</span><span class="cache-visuel">${esc(x.nom)}</span></li>`).join('')}</ul>`}
    </div>
    <ul class="col-l"><li class="${qf >= qt ? 'complet' : ''}"><span class="col-k">Questions répondues</span>
      <span class="col-c" aria-hidden="true">${cs}</span><span class="col-n">${qf} sur ${qt}</span></li></ul>
    ${!o.defi || c.enquete ? '' : `<p class="defi-l"><span aria-hidden="true">✦</span> Vos lieux trouvés, vos points de vue et votre ligne comptent aussi
      pour le défi de toute la classe, sur l'écran de la classe.</p>`}</div>`;
}
