// carte.js — la carte schématique de la presqu'île, et ce qu'elle affiche.
//
// La carte change à chaque choix de l'équipe (retours des enseignant·es, Playtest 2) : la zone de chaque secteur
// se lit à la couleur ET au motif — jamais la couleur seule ; un secteur pas encore décidé est hachuré ; chaque
// village est une maison, entière s'il reste habité, barrée s'il est vidé ; le corridor écologique est un trait
// (continu, affaibli, rompu). Carte schématique, dessinée pour le jeu : positions justes, pas les formes ni les
// tailles — et l'écran le dit. Ce n'est pas une image à faire autoriser : `images` (config.js) ne la touche pas.
//
// Le geste, au tracé : on touche un secteur, puis on choisit sa zone dans le panneau à côté (panneauSecteur).

import { esc } from './outils.js';
import { releve, nomZone, nbVillages, decide, aDecider, jauges, niveauJauge } from './jeu.js';

export const MOTIFS = `<defs>
  <pattern id="m-pres" width="7" height="7" patternUnits="userSpaceOnUse">
    <rect width="7" height="7" fill="var(--z-pres)"/></pattern>
  <pattern id="m-sauv" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="7" height="7" fill="var(--z-sauv)"/>
    <line x1="0" y1="0" x2="0" y2="7" stroke="var(--z-trait)" stroke-width="2.2"/></pattern>
  <pattern id="m-plein" width="8" height="8" patternUnits="userSpaceOnUse">
    <rect width="8" height="8" fill="var(--z-plein)"/>
    <circle cx="4" cy="4" r="1.5" fill="var(--z-trait)"/></pattern>
  <pattern id="m-vill" width="9" height="9" patternUnits="userSpaceOnUse">
    <rect width="9" height="9" fill="var(--z-vill)"/>
    <rect x="2" y="2" width="4" height="4" fill="none" stroke="var(--z-trait)" stroke-width="1.4"/></pattern>
  <pattern id="m-decider" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
    <rect width="10" height="10" fill="var(--terre)"/>
    <line x1="0" y1="0" x2="0" y2="10" stroke="var(--fort)" stroke-width="3"/></pattern>
</defs>`;

// La carte du monde (look RPG, Playtest 6) : des vagues dans la mer, un trait de côte dessiné à la main, des arbres dans
// la forêt, une rose des vents à QUATRE branches (l'étoile à huit pointes est un symbole mi'gmaq : pas sans la Nation),
// un cartouche. Pour la carte de Forillon seulement (une enquête créée garde la carte simple). Positions inchangées.
const MONDE = `<defs>
  <pattern id="m-vagues" width="34" height="20" patternUnits="userSpaceOnUse">
    <path d="M3,12 q5,-5 10,0 t10,0" fill="none" stroke="var(--vague)" stroke-width="1.2" stroke-linecap="round"/></pattern>
  <filter id="f-crayon" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/>
    <feDisplacementMap in="SourceGraphic" scale="3"/></filter>
</defs>`;
const COTE = 'M40,108 L140,112 L262,136 L360,176 L428,236 L380,262 L292,292 L150,318 L40,332';
const ARBRES = 'M170,190 l6,-12 l6,12 Z M190,206 l6,-12 l6,12 Z M226,214 l7,-14 l7,14 Z M246,230 l6,-12 l6,12 Z M270,196 l6,-12 l6,12 Z '
  + 'M318,216 l6,-12 l6,12 Z M332,196 l6,-12 l6,12 Z M372,214 l6,-12 l6,12 Z M206,242 l6,-12 l6,12 Z M160,238 l6,-12 l6,12 Z M396,226 l5,-10 l5,10 Z';
const ROSE = `<g class="rose" transform="translate(420,46)" aria-hidden="true">
    <circle r="18" class="rose-f"/><path d="M0,-15 L3.5,0 L0,15 L-3.5,0 Z" class="rose-ns"/><path d="M-15,0 L0,-3.5 L15,0 L0,3.5 Z" class="rose-eo"/>
    <path d="M0,-15 L3.5,0 L-3.5,0 Z" class="rose-n"/><text y="-21" text-anchor="middle" class="rose-t">N</text></g>`;
const CARTOUCHE = `<g class="cartouche" aria-hidden="true"><rect x="6" y="6" width="132" height="36" rx="3"/><rect x="9" y="9" width="126" height="30" rx="2" class="cartouche-i"/>
    <text x="72" y="22" text-anchor="middle" class="cartouche-t">Presqu'île de Forillon</text>
    <text x="72" y="33" text-anchor="middle" class="cartouche-s">carte schématique · 1970</text></g>`;

// La journée avance (Playtest 7) : le matin aux quêtes I et II, le plein jour aux III et IV, la fin de journée aux V et
// VI, le soir à la VII. Un voile léger sous les noms (ils gardent leur halo et leur contraste), le soleil près du
// cartouche ; le soir, la lune, des étoiles sur la mer et une fenêtre allumée dans chaque village habité. Le décor
// seulement : rien ne change dans les règles. En sombre, pas de voile (le fond l'est déjà) ; en contraste élevé, rien
// (la feuille de style les éteint).
export const MOMENTS = { arrivee: 'matin', marche: 'matin', dossier: 'jour', trace: 'jour', bilan: 'fin', agir: 'fin', debrief: 'soir', avis: 'soir' };
const ETOILES = [[40, 30], [92, 54], [300, 62], [380, 24], [440, 112], [330, 92], [196, 20], [12, 60]];
const ASTRE = { matin: '<circle class="astre astre--soleil" cx="154" cy="26" r="7"/>', jour: '<circle class="astre astre--soleil" cx="154" cy="22" r="7"/>',
  fin: '<circle class="astre astre--couchant" cx="154" cy="30" r="7"/>',
  soir: '<path class="astre astre--lune" d="M157,16 a8,8 0 1,0 0,16 a6,6 0 1,1 0,-16 Z"/>' };

// La brume de l'étape 2 (Playtest 5) : des volutes floues, posées sur les secteurs pas encore dévoilés.
const BRUME = `<defs>
  <pattern id="m-brume" width="60" height="40" patternUnits="userSpaceOnUse">
    <rect width="60" height="40" fill="var(--brume)"/>
    <path d="M4,14 q10,-8 20,0 t20,0 M18,32 q10,-8 20,0 t20,0" fill="none" stroke="var(--brume-v)" stroke-width="3" stroke-linecap="round"/></pattern>
  <filter id="f-brume" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>`;

// La maison de chaque village, posée au-dessus de son nom (positions du schéma, pas des données du jeu).
const MAISONS = { anse: [90, 125], rosiers: [205, 136], morris: [90, 198], penouille: [92, 280], grave: [218, 271], ship: [334, 248] };
const DECALAGE_NOM = { ship: 7 };   // Ship Head : le nom descend un peu pour laisser la place à sa maison

// La règle de chaque zone, en une phrase courte (le panneau de choix et la légende).
export const REGLES = {
  preservation: 'Personne n\'entre. Personne n\'habite.',
  sauvage: 'Des sentiers. Personne n\'habite.',
  plein: 'Des visiteurs. Personne n\'habite.',
  village: 'On peut y habiter.',
  hors: 'Pas protégé. Personne ne part.'
};

/**
 * L'état d'un village sur la carte : 'habite' (personne ne part), 'vide' (la zone ne permet pas d'habiter),
 * 'decider' (pas encore décidé, au tracé). Avant le tracé, tous les villages sont habités.
 */
function etatVillage(c, e, s, neutre) {
  if (neutre) return 'habite';
  if (!decide(e, s.id)) return 'decider';
  const z = e.zones[s.id];
  return !z || c.zones[z].habite ? 'habite' : 'vide';
}

function maison(x, y, etatV) {
  // une maison : un toit et un mur ; barrée d'une croix si le village est vidé
  const corps = '<path d="M-7,1 L0,-6 L7,1 L7,8 L-7,8 Z"/>';
  if (etatV === 'vide') return `<g class="maison maison--vide" transform="translate(${x} ${y})" aria-hidden="true" pointer-events="none">${corps}
    <path class="maison-x" d="M-9,-7 L9,10 M9,-7 L-9,10"/></g>`;
  return `<g class="maison${etatV === 'decider' ? ' maison--decider' : ''}" transform="translate(${x} ${y})" aria-hidden="true" pointer-events="none">${corps}</g>`;
}

/**
 * @param c   le contenu
 * @param e   l'état de l'équipe
 * @param o   { releves: bool (les jetons des relevés), jetonNeuf: indice du relevé lu à l'instant, cliquable: bool,
 *              choisi: id du secteur choisi, neutre: bool (avant le tracé : le territoire sans zones),
 *              mini: bool, titre: texte de l'étiquette (lecteur d'écran), sansLegende: bool,
 *              touches: ids des secteurs qu'un point de vue touche (un contour en tirets),
 *              seulsLus: bool (seulement les jetons des relevés déjà repérés), reperer: bool (les secteurs et le nom
 *              Gespe'gewa'gi se touchent pour repérer le lieu d'un relevé), pion: { a, de, emoji } (le pion de l'équipe
 *              sur le jeton du relevé a, qui saute depuis celui du relevé de),
 *              brume: { restent: ids, levees: ids, gespeg: 'reste'|'levee'|null } (étape 2 : les secteurs encore dans
 *              la brume, et ceux où elle se lève à l'instant), pose: { id, avant, etaitDecide } (au tracé : la zone
 *              qu'on vient de poser balaie son secteur, par-dessus l'ancienne), moment: 'matin'|'jour'|'fin'|'soir'
 *              (Playtest 7 : la journée avance avec les quêtes ; la carte du monde seulement), suffixe: 'ci' (des id
 *              propres à cette carte, quand une page en montre plusieurs à imprimer), inertes (jetons à regarder) }
 */
export function carte(c, e, o = {}) {
  const { releves: avecReleves = false, cliquable = false, choisi = null, neutre = false, mini = false, reperer = false } = o;

  const fill = (s) => {
    if (neutre) return 'var(--terre)';
    if (!decide(e, s.id)) return 'url(#m-decider)';
    const z = e.zones[s.id];
    return z ? c.zones[z].motif : 'var(--sable)';
  };
  const libelle = (s) => {
    if (neutre) return s.habite ? 'village habité' : 'forêt';
    if (!decide(e, s.id)) return 'à décider';
    const z = e.zones[s.id];
    const v = s.habite ? (etatVillage(c, e, s) === 'vide' ? ', village vidé' : ', village habité') : '';
    return `${nomZone(c, z)}${v}`;
  };

  // au tracé : le secteur qui vient de recevoir sa zone garde, dessous, ce qu'il était ; la nouvelle zone le balaie
  const pose = o.pose && !neutre && decide(e, o.pose.id) ? o.pose : null;
  const avant = (p) => (!p.etaitDecide ? 'url(#m-decider)' : p.avant ? c.zones[p.avant].motif : 'var(--sable)');
  const brumeNoms = new Set(o.brume ? o.brume.restent : []);

  const zones = c.secteurs.map((s) => {
    const hors = !neutre && decide(e, s.id) && !e.zones[s.id];
    const dessous = pose && pose.id === s.id ? `<path d="${s.d}" fill="${avant(pose)}" stroke="var(--surface)" stroke-width="2.5"
      stroke-linejoin="round" pointer-events="none" aria-hidden="true"/>` : '';
    // repérer le lieu d'un relevé (étape 2) : chaque secteur se touche, sans rien dire de plus que son nom
    if (reperer) return `<path class="sect sect--reperer" d="${s.d}" data-reperer="${s.id}" fill="${fill(s)}" stroke="var(--surface)"
      stroke-width="2.5" stroke-linejoin="round" role="button" tabindex="0" aria-label="${esc(s.nom)}"><title>${esc(s.nom)}</title></path>`;
    return `${dessous}<path class="sect${s.id === choisi ? ' sect--choisi' : ''}${dessous ? ' sect--balaye' : ''}" d="${s.d}" ${cliquable ? `data-sect="${s.id}"` : ''}
      fill="${fill(s)}" stroke="${hors ? 'var(--fort)' : 'var(--surface)'}" stroke-width="2.5" stroke-linejoin="round"
      ${hors ? 'stroke-dasharray="5 4"' : ''}
      ${cliquable ? `role="button" tabindex="0" aria-pressed="${s.id === choisi}"` : 'pointer-events="none"'}
      aria-label="${esc(s.nom)} : ${esc(libelle(s))}"><title>${esc(s.nom)} : ${esc(libelle(s))}</title></path>`;
  }).join('');
  // le secteur choisi, redessiné par-dessus : son contour se voit entier
  const sc = choisi && c.secteurs.find((s) => s.id === choisi);
  const contour = sc ? `<path d="${sc.d}" fill="none" stroke="var(--encre)" stroke-width="4" stroke-linejoin="round" pointer-events="none"/>
    <path d="${sc.d}" fill="none" stroke="var(--surface)" stroke-width="1.5" stroke-dasharray="4 4" stroke-linejoin="round" pointer-events="none"/>` : '';
  // les secteurs que le point de vue affiché touche (« Changez-vous votre tracé ? ») : un contour en tirets, sans couleur de sens
  const touches = (o.touches || []).map((id) => c.secteurs.find((s) => s.id === id)).filter((s) => s && s.id !== choisi)
    .map((s) => `<path class="sect-touche" d="${s.d}" fill="none" stroke="var(--encre)" stroke-width="2.5" stroke-dasharray="7 5"
      stroke-linejoin="round" pointer-events="none"/>`).join('');

  // la maison d'un village : sa place dans le contenu (une enquête créée par l'enseignant·e), sinon celle du schéma
  const place = (s) => s.maison || MAISONS[s.id];
  const maisons = c.secteurs.filter((s) => s.habite && place(s)).map((s) => maison(...place(s), etatVillage(c, e, s, neutre))).join('');

  // le nom écrit sur la carte : déjà dit par le secteur lui-même (aria-label), pas deux fois au lecteur d'écran
  const noms = mini ? '' : c.secteurs.map((s) =>
    `<text class="sect-nom${brumeNoms.has(s.id) ? ' sect-nom--brume' : ''}" x="${s.tx}" y="${s.ty + (DECALAGE_NOM[s.id] || 0) + 4}" text-anchor="middle" aria-hidden="true">${esc(s.nom)}</text>`).join('');

  // La brume (étape 2) : par-dessus le territoire, sous les noms (ils restent lisibles : la tâche les nomme) et sous les
  // jetons. Elle ne capte aucun clic : on touche le secteur à travers elle. Où elle se lève à l'instant, elle s'efface.
  const brume = !o.brume || mini ? '' : (() => {
    const b = o.brume;
    const nappes = (ids, cls) => c.secteurs.filter((s) => ids.includes(s.id)).map((s) => `<path class="brume-s${cls}" d="${s.d}"/>`).join('');
    const g = b.gespeg && e.gespeg ? `<ellipse class="brume-s${b.gespeg === 'levee' ? ' brume-s--leve' : ''}" cx="240" cy="66" rx="118" ry="22"/>` : '';
    const tout = nappes(b.restent, '') + nappes(b.levees, ' brume-s--leve') + g;
    return tout ? `${BRUME}<g class="brume" aria-hidden="true" pointer-events="none">${tout}</g>` : '';
  })();

  // le corridor : de l'intérieur de la Gaspésie (à l'ouest) vers la forêt du parc
  const r = releve(c, e);
  const corridor = neutre ? 'continu' : r.corridor;
  const etatLien = (id) => (neutre ? 'continu' : !decide(e, id) ? 'à décider' : !e.zones[id] ? 'rompu'
    : ['preservation', 'sauvage'].includes(e.zones[id]) ? 'continu' : 'affaibli');
  const pire = (a, b) => ['rompu', 'à décider', 'affaibli', 'continu'].find((x) => [a, b].includes(x));
  // Forillon : de la Gaspésie à Rivière-Morris, puis à la forêt ; une enquête créée : ses segments (contenu, carte.liens),
  // chacun aussi abîmé que le pire des secteurs déjà traversés
  const G = c.carte || {};
  let liens;
  if (G.liens) {
    let cumul = 'continu';
    liens = G.liens.map(([a, b, sid]) => { cumul = pire(cumul, etatLien(sid)); return [a, b, cumul]; });
  } else {
    const eMorris = etatLien('morris');
    liens = [[[6, 226], [92, 232], eMorris], [[92, 232], [300, 224], pire(eMorris, etatLien('foret'))]];
  }
  const trait = liens.map(([a, b, x]) => {
    const coul = x === 'continu' ? 'var(--env)' : x === 'affaibli' ? 'var(--eco)' : x === 'rompu' ? 'var(--action)' : 'var(--pale)';
    const tiret = x === 'continu' ? '0' : x === 'affaibli' ? '3 5' : x === 'rompu' ? '7 6' : '2 4';
    // pointer-events:none : sinon le trait passe devant les secteurs et avale le clic. Un liseré de la couleur
    // du fond, dessous : le trait se lit sur le vert foncé de la préservation, dans les trois affichages.
    const l = `x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke-dasharray="${tiret}" stroke-linecap="round" pointer-events="none"`;
    return `<line ${l} stroke="var(--surface)" stroke-width="7"/><line ${l} stroke="${coul}" stroke-width="3.5"/>`;
  }).join('') + (mini || !liens.length ? '' : `<text class="carte-corr" x="${G.corrTexte?.[0] ?? 170}" y="${G.corrTexte?.[1] ?? 243}" aria-hidden="true">corridor ${neutre ? '' : esc(corridor)}</text>`);

  // Gespe'gewa'gi entoure TOUS les secteurs, dedans comme dehors : la ligne de
  // l'équipe ne le découpe pas, parce qu'elle ne parle pas de la même chose.
  // (une enquête créée nomme son territoire ancestral, ou n'en dessine pas : G.enveloppe)
  const env = G.enveloppe === undefined ? { d: 'M0,84 L150,90 L300,110 L404,160 L452,238 L404,290 L292,326 L150,352 L0,364',
    nom: 'GESPE\'GEWA\'GI', sous: 'territoire Mi\'gmaq · depuis des temps immémoriaux' } : G.enveloppe;
  const enveloppe = e.gespeg && env ? `
    <path d="${env.d}"
      fill="none" stroke="var(--gespeg)" stroke-width="3" stroke-dasharray="11 7"
      stroke-linejoin="round" pointer-events="none" opacity=".92"/>
    ${mini ? '' : `<g ${reperer ? `class="reperer-g" data-reperer="gespeg" role="button" tabindex="0" aria-label="${esc(env.titre || env.nom)}"` : 'pointer-events="none"'}>
      ${reperer ? '<rect x="142" y="48" width="196" height="34" rx="6" class="reperer-zone"/>' : ''}
      <text x="150" y="62" class="mono" font-size="12" fill="var(--gespeg)" pointer-events="none"
      font-weight="600">${esc(env.nom)}</text>
    ${env.sous ? `<text x="150" y="76" font-size="10" fill="var(--gespeg)" pointer-events="none">${esc(env.sous)}</text>` : ''}</g>`}` : '';

  // Les relevés, comme des jetons posés sur le plateau : blancs et numérotés tant qu'ils restent à faire, retournés
  // (vert) une fois lus, avec un petit ✓ ; ils gardent leur numéro (retour d'essai, 22 déc. 2026) ; le jeton qu'on
  // vient de lire se retourne une fois (o.jetonNeuf).
  const pins = avecReleves ? c.releves.map((a, i) => {
    const vu = e.releves.includes(i);
    if (o.seulsLus && !vu) return '';   // à l'étape 2, un jeton se pose quand l'équipe a trouvé le lieu
    // o.inertes : des jetons à regarder seulement (l'épilogue rejoue le chemin ; rien à toucher)
    return `<g class="pin jeton${vu ? ' jeton--lu' : ''}${o.jetonNeuf === i ? ' jeton--neuf' : ''}" ${o.inertes ? 'aria-hidden="true" pointer-events="none"'
      : `data-releve="${i}" role="button" tabindex="0" aria-pressed="${vu}" aria-label="Relevé ${i + 1}${vu ? ` (lu) : ${esc(a.t)}` : ''}"`}><title>Relevé ${i + 1}${vu ? ` : ${esc(a.t)}` : ''}</title>
      <circle class="jeton-ep" cx="${a.cx}" cy="${a.cy + 3}" r="16"/>
      <circle class="jeton-f" cx="${a.cx}" cy="${a.cy}" r="16" fill="${vu ? 'var(--env)' : 'var(--surface)'}"
        stroke="${vu ? 'var(--surface)' : 'var(--primaire)'}" stroke-width="3"/>
      <text x="${a.cx}" y="${a.cy + 4.5}" text-anchor="middle" class="pin-n" fill="${vu ? 'var(--surface)' : 'var(--primaire)'}">${i + 1}</text>
      ${vu ? `<circle class="jeton-v" cx="${a.cx + 13}" cy="${a.cy - 13}" r="7" fill="var(--surface)" stroke="var(--env)" stroke-width="2"/>
      <text x="${a.cx + 13}" y="${a.cy - 9.5}" text-anchor="middle" class="jeton-vt" fill="var(--env)" font-size="10" font-weight="800">✓</text>` : ''}
    </g>`;
  }).join('') : '';

  // le chemin de l'équipe, en pointillés, d'un lieu trouvé à l'autre (look RPG, Playtest 6)
  const chemin = avecReleves && o.seulsLus && e.releves.length > 1 && !mini
    ? `<polyline class="chemin-eq" points="${e.releves.map((i) => `${c.releves[i].cx},${c.releves[i].cy}`).join(' ')}" pointer-events="none" aria-hidden="true"/>` : '';

  // Le pion de l'équipe (son animal ; un pion dessiné dans l'aperçu), au-dessus du jeton du dernier lieu repéré ; il
  // saute depuis le lieu d'avant (retour d'essai, 21 déc. 2026 : « le pion pourrait voyager sur la carte »)
  const pn = o.pion && c.releves[o.pion.a];
  const pd = o.pion && o.pion.de != null ? c.releves[o.pion.de] : pn;
  const pion = pn ? (() => {
    const x1 = pn.cx, y1 = pn.cy - 31, x0 = pd.cx, y0 = pd.cy - 31;
    const corps = o.pion.emoji ? `<text class="carte-pion-e" x="0" y="6" text-anchor="middle">${esc(o.pion.emoji)}</text>`
      : '<g fill="var(--primaire)"><circle cx="0" cy="-4" r="4.5"/><path d="M-7,9 Q-7,-1 0,-1 Q7,-1 7,9 Z"/></g>';
    return `<g class="carte-pion${pd === pn ? ' carte-pion--fixe' : ''}" aria-hidden="true" pointer-events="none"
      style="--x0:${x0}px;--y0:${y0}px;--x1:${x1}px;--y1:${y1}px;--xm:${(x0 + x1) / 2}px;--ym:${Math.min(y0, y1) - 40}px">
      <circle r="13" class="carte-pion-f"/>${corps}</g>`;
  })() : '';

  // Une image en lecture seule ; un groupe dès qu'elle contient des secteurs ou des relevés à toucher
  // (une « image » ne peut pas contenir de boutons : les lecteurs d'écran ne les verraient pas).
  const role = cliquable || (avecReleves && !o.inertes) || reperer ? 'group' : 'img';
  // la carte du monde : la carte de Forillon (pas une enquête créée, qui dessine sa propre carte), pas la mini-carte
  const monde = !mini && !c.carte;
  // le moment de la journée (o.moment : matin, jour, fin, soir), sur la carte du monde seulement
  const moment = monde && ASTRE[o.moment] ? o.moment : null;
  const journee = !moment ? '' : `<g class="journee" aria-hidden="true" pointer-events="none">
      <rect class="voile" x="0" y="0" width="460" height="380"/>
      <g class="etoiles">${ETOILES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3"/>`).join('')}</g>
      <g class="lumieres">${c.secteurs.filter((s) => s.habite && place(s) && etatVillage(c, e, s, neutre) !== 'vide')
        .map((s) => `<rect x="${place(s)[0] - 2}" y="${place(s)[1] + 2}" width="4" height="4" rx=".6"/>`).join('')}</g></g>`;
  const etiquette = o.titre || (neutre ? c.textes?.carteTitre || 'Carte schématique de la presqu\'île de Forillon en 1970 : sept secteurs, six villages habités'
    : `Carte schématique de votre ligne : ${r.dans} secteur${r.dans > 1 ? 's' : ''} sur ${r.total} dans le parc, ${r.vides.length} village${r.vides.length > 1 ? 's' : ''} vidé${r.vides.length > 1 ? 's' : ''}, corridor ${corridor}`);
  const svg = `<svg class="carte${mini ? ' carte--mini' : ''}${moment ? ` carte--${moment}` : ''}" viewBox="0 0 460 380" role="${role}" aria-label="${esc(etiquette)}">
    ${MOTIFS}${monde ? MONDE : ''}
    <rect x="0" y="0" width="460" height="380" fill="var(--mer)"/>
    ${monde ? '<rect class="vagues" x="0" y="0" width="460" height="380" fill="url(#m-vagues)" pointer-events="none"/>' : ''}
    <path d="${G.terre || 'M0,96 L40,108 L40,332 L0,344 Z'}" fill="var(--terre)" pointer-events="none" ${monde ? 'filter="url(#f-crayon)"' : ''}/>
    ${monde ? `<path class="haut-fond" d="${COTE}" pointer-events="none" filter="url(#f-crayon)"/>` : ''}
    ${mini ? '' : G.etiquettes ? G.etiquettes.map((x) => `<text x="${x.x}" y="${x.y}" class="mono" font-size="10" fill="var(--roche)">${esc(x.t)}</text>`).join('')
    : `<text x="22" y="150" class="mono" font-size="9" fill="var(--roche)" text-anchor="middle"
      transform="rotate(-90 22 150)" pointer-events="none">GASPÉSIE</text>
    <text x="230" y="36" class="mono" font-size="10" fill="var(--roche)">GOLFE DU SAINT-LAURENT</text>
    <text x="300" y="366" class="mono" font-size="10" fill="var(--roche)">BAIE DE GASPÉ</text>`}
    ${zones}${monde ? `<path class="cote" d="${COTE}" pointer-events="none" filter="url(#f-crayon)"/>` : ''}${monde && neutre
      ? `<path class="carte-arbres" d="${ARBRES}" pointer-events="none" aria-hidden="true"/>` : ''}${touches}${contour}${trait}${maisons}${brume}${journee}${enveloppe}${noms}${chemin}${pins}${pion}
    ${mini ? '' : monde ? ROSE + CARTOUCHE + (moment ? `<g aria-hidden="true">${ASTRE[moment]}</g>` : '') : `<g transform="translate(414,36)" aria-hidden="true"><path d="M0,-16 L5,4 L0,0 L-5,4 Z" fill="var(--encre)"/>
      <text x="0" y="18" text-anchor="middle" class="mono" font-size="9" fill="var(--doux)">N</text></g>`}
  </svg>`;

  // o.suffixe : des id propres à cette carte (motifs, filtres). Une page qui montre plusieurs cartes (l'épilogue) en
  // garde une, masquée à l'impression, dont Chrome ne résoudrait plus les motifs : chaque copie a les siens.
  if (o.suffixe) {
    const sfx = String(o.suffixe).replace(/[^\w-]/g, '');
    const propre = svg.replace(/\bid="([^"]+)"/g, `id="$1-${sfx}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${sfx})`);
    return o.sansLegende || mini ? propre : propre + (o.entre || '') + legende(c, e, { neutre, bascule: cliquable || avecReleves, court: o.legendeCourte });
  }
  if (o.sansLegende || mini) return svg;
  // o.entre : ce qui se lit juste sous la carte, avant la légende (au tracé : la conséquence du dernier geste)
  return svg + (o.entre || '') + legende(c, e, { neutre, bascule: cliquable || avecReleves, court: o.legendeCourte });
}

/**
 * La légende complète, à côté des deux cartes de l'étape 6 (retour d'essai, 21 déc. 2026 : « c'était quoi ces
 * lignes, déjà ? ») : les zones (couleur ET motif), puis les villages et le corridor.
 */
export function legendeComplete(c, e) {
  const zones = [...c.ordreZones, 'hors'].map((z) => {
    const motif = z === 'hors' ? 'var(--sable)' : c.zones[z].motif;
    return `<span><svg width="18" height="18" aria-hidden="true"><rect x="1" y="1" width="16" height="16" rx="3" fill="${motif}"
      stroke="${z === 'hors' ? 'var(--fort)' : 'var(--z-trait)'}" stroke-width="1.5" ${z === 'hors' ? 'stroke-dasharray="3 2"' : ''}/></svg>
      ${esc(z === 'hors' ? 'Hors de la ligne' : c.zones[z].nom)}</span>`;
  }).join('');
  return `<div class="legende legende--zones" role="group" aria-label="Légende des zones">${zones}</div>${legende(c, e, { neutre: false, bascule: false, court: true })}`;
}

/** Sous la carte : ce que veulent dire les maisons et le trait ; Gespe'gewa'gi à afficher ou masquer. */
function legende(c, e, { neutre, bascule, court = false }) {
  const G = c.carte || {};
  const env = G.enveloppe === undefined ? { nom: 'Gespe\'gewa\'gi' } : G.enveloppe;
  const nomEnv = env ? env.titre || env.nom : '';
  return `<div class="legende">
      <span><svg width="18" height="16" viewBox="-9 -8 18 18" aria-hidden="true">${maison(0, 0, 'habite')}</svg> village habité</span>
      ${neutre ? '' : `<span><svg width="18" height="16" viewBox="-9 -8 18 18" aria-hidden="true">${maison(0, 0, 'vide')}</svg> village vidé</span>
      <span><i class="leg-decider" aria-hidden="true"></i> à décider</span>`}
      <span><i style="border-top:3px solid var(--env)" aria-hidden="true"></i> corridor continu</span>
      ${neutre ? '' : `<span><i style="border-top:3px dashed var(--eco)" aria-hidden="true"></i> affaibli</span>
      <span><i style="border-top:3px dashed var(--action)" aria-hidden="true"></i> rompu</span>`}
      ${bascule && env ? `<button class="bascule" data-gespeg="1" aria-pressed="${e.gespeg}">
        <i style="border-top:3px dashed var(--gespeg);width:16px" aria-hidden="true"></i>
        ${esc(nomEnv)} : ${e.gespeg ? 'affiché' : 'masqué'}</button>` : ''}
    </div>
    ${G.note ? `<p class="avert${court ? ' avert--court' : ''}">${esc(G.note)}</p>`
    : court ? '<p class="avert avert--court">Carte schématique : positions justes, pas les formes ni les tailles.</p>'
    : `<p class="avert">Carte schématique : les positions sont justes, pas les formes ni les tailles. ${neutre
      // avant la décision de 1970, rien ne dit encore le départ des familles (le choc reste pour l'étape 5)
      ? 'Les six villages sont les principaux du territoire en 1970, selon Parcs Canada.'
      : 'Les six villages sont les principaux secteurs expropriés en 1970, selon Parcs Canada.'}</p>`}`;
}

/**
 * Le panneau à côté de la carte, au tracé et aux autres points de vue : le secteur choisi, puis ses cinq choix
 * (les quatre zones et « hors de la ligne »), chacun avec sa règle et, pour un village, ce qu'il devient.
 * Sans secteur choisi : la liste des secteurs, pour choisir sans viser la carte (et au clavier).
 */
export function panneauSecteur(c, e, id) {
  const s = id && c.secteurs.find((x) => x.id === id);
  const liste = `<div class="choix-liste" role="group" aria-label="Les ${c.secteurs.length} secteurs">${c.secteurs.map((x) => {
    const d = decide(e, x.id);
    return `<button type="button" class="choix-sect${d ? '' : ' choix-sect--decider'}" data-sect="${x.id}" aria-pressed="${x.id === id}">
      <b>${esc(x.nom)}</b><small>${d ? esc(nomZone(c, e.zones[x.id])) : 'à décider'}</small></button>`;
  }).join('')}</div>`;
  if (!s) {
    const reste = aDecider(c, e).length;
    return `<div class="panneau-s">
      <p class="choix-sur">Votre choix</p>
      <p class="choix-vide">Touchez un secteur sur la carte${reste ? ` (encore ${reste} à décider)` : ''}.</p>
      ${liste}</div>`;
  }
  const zActuelle = decide(e, s.id) ? (e.zones[s.id] || 'hors') : null;
  const choix = [...c.ordreZones, 'hors'].map((z) => {
    const nom = z === 'hors' ? 'Hors de la ligne' : c.zones[z].nom;
    const motif = z === 'hors' ? 'var(--sable)' : c.zones[z].motif;
    const suite = !s.habite ? '' : (z === 'hors' || c.zones[z].habite) ? 'le village reste' : 'le village est vidé';
    // un exemple concret pour chaque zone (retour d'essai, 22 déc. 2026 : « c'est quoi, du plein air ? »)
    const ex = z === 'hors' ? c.position?.horsEx : c.zones[z].ex;
    return `<button type="button" class="choix-z${z === zActuelle ? ' choix-z--on' : ''}" data-zone="${z}" aria-pressed="${z === zActuelle}">
      <svg width="22" height="22" aria-hidden="true"><rect x="1" y="1" width="20" height="20" rx="4" fill="${motif}"
        stroke="${z === 'hors' ? 'var(--fort)' : 'var(--z-trait)'}" stroke-width="1.5" ${z === 'hors' ? 'stroke-dasharray="3 2"' : ''}/></svg>
      <span><b>${esc(nom)}</b><small>${esc(REGLES[z])}</small>${ex ? `<small class="choix-ex">${esc(ex)}</small>` : ''}</span>
      ${suite ? `<em class="choix-suite${suite.includes('vidé') ? ' choix-suite--vide' : ''}">${suite}</em>` : ''}</button>`;
  }).join('');
  return `<div class="panneau-s">
    <p class="choix-sur">Secteur choisi</p>
    <h3 class="choix-t">${esc(s.nom)}</h3>
    <p class="choix-h">${s.habite ? c.textes?.habitesEn || 'Un village habité en 1970.' : c.textes?.sansVillage || 'La forêt, sans village.'} ${zActuelle ? `Votre choix : <b>${esc(nomZone(c, e.zones[s.id]))}</b>.` : 'Pas encore décidé.'}</p>
    <div class="choix-g" role="group" aria-label="La zone de ${esc(s.nom)}">${choix}</div>
    ${c.position?.exSource ? `<p class="ref-src choix-src">Exemples : ${esc(c.position.exSource)}</p>` : ''}
    <p class="choix-fait">${esc(s.fait)}</p>
    <details class="choix-autres"><summary>Choisir un autre secteur</summary>${liste}</details>
  </div>`;
}

/** Le relevé, en clair : ce que la ligne protège, qui part, qui reste. */
export function blocReleve(c, e, court = false) {
  const r = releve(c, e);
  const nv = nbVillages(c);
  const barre = c.ordreZones.filter((z) => r.par[z] > 0).map((z) =>
    `<span class="bz" style="flex:${r.par[z]};background:${c.zones[z].css}"
      title="${esc(c.zones[z].nom)} : ${r.par[z]} secteur${r.par[z] > 1 ? 's' : ''}"></span>`).join('');
  const cls = r.corridor === 'continu' ? 'v--ok' : r.corridor === 'rompu' ? 'v--alerte' : r.corridor === 'affaibli' ? 'v--moyen' : '';
  return `<div class="lect">
    ${r.aDecider.length ? `<div class="l"><span class="k">Secteurs à décider</span><span class="v">${r.aDecider.length} / ${r.total}</span></div>` : ''}
    <div class="l"><span class="k">Secteurs dans le parc</span><span class="v">${r.dans} / ${r.total}</span></div>
    ${court ? '' : `<div class="barre-z" aria-hidden="true">${barre || '<span class="bz" style="flex:1;background:var(--fond-2)"></span>'}</div>`}
    <div class="l"><span class="k">Villages vidés</span>
      <span class="v ${r.vides.length ? 'v--alerte' : 'v--ok'}">${r.vides.length} / ${nv}</span></div>
    ${r.vides.length && !court ? `<p class="noms">${r.vides.map(esc).join(' · ')}</p>` : ''}
    <div class="l"><span class="k">Villages gardés dans le parc</span>
      <span class="v ${r.gardes.length ? 'v--ok' : ''}">${r.gardes.length}</span></div>
    <div class="l"><span class="k">Corridor écologique</span><span class="v ${cls}">${esc(r.corridor)}</span></div>
    ${court ? '' : `<div class="l"><span class="k">Visiteurs</span><span class="v" style="font-size:13.5px">${r.visiteurs}</span></div>
    ${c.textes && !c.textes.territoireAncestral ? '' : `<div class="l"><span class="k">${esc(c.textes?.territoireAncestral || 'Territoire ancestral Mi\'gmaq')}</span>
      <span class="v" style="font-size:14px;color:var(--gespeg)">non découpé</span></div>`}`}
  </div>
  ${court || (c.textes && !c.textes.ancestralNote) ? '' : `<p class="avert" style="margin-top:11px">La dernière ligne ne bouge jamais :
    ${esc(c.textes?.ancestralNote || 'Gespe\'gewa\'gi couvre les sept secteurs, dedans comme dehors.')}</p>`}`;
}

/**
 * La conséquence du dernier geste, en clair et tout de suite, avec un fait réel. `relance` : la seule relance du
 * tracé, dite la première fois que le corridor casse (retour d'essai, 21 déc. 2026).
 */
export function effetRecent(c, effet, relance = '') {
  if (!effet) return `<p class="avert">Chaque secteur que vous décidez affiche ici ce que ça change.</p>`;
  const bouts = [];
  const signe = (n) => (n > 0 ? '+' : '−') + Math.abs(n);
  if (effet.dans) bouts.push(`<span class="ch ${effet.dans > 0 ? 'ch--p' : 'ch--m'}">${signe(effet.dans)} secteur dans le parc</span>`);
  if (effet.vides) bouts.push(`<span class="ch ${effet.vides > 0 ? 'ch--m' : 'ch--p'}">${effet.vides > 0 ? `${signe(effet.vides)} village vidé` : `${signe(-effet.vides)} village sauvé`}</span>`);
  if (effet.gardes) bouts.push(`<span class="ch ${effet.gardes > 0 ? 'ch--p' : 'ch--m'}">${signe(effet.gardes)} village gardé</span>`);
  if (effet.dehors > 0) bouts.push('<span class="ch ch--o">village laissé hors du parc</span>');
  if (effet.corridorChange && effet.corridor !== 'à décider') bouts.push(`<span class="ch ${effet.corridor === 'continu' ? 'ch--p'
    : effet.corridor === 'rompu' ? 'ch--m' : 'ch--o'}">corridor ${effet.corridor}</span>`);
  const quoi = effet.premier ? `<b>${esc(effet.secteur)}</b> : <b>${esc(nomZone(c, effet.a))}</b>`
    : `<b>${esc(effet.secteur)}</b> : ${esc(nomZone(c, effet.de))} → <b>${esc(nomZone(c, effet.a))}</b>`;
  return `<div class="effet" aria-live="polite">
    <p class="sur">Ce que ça vient de changer</p>
    <p class="effet-t">${quoi}</p>
    <div class="effet-c">${bouts.join('') || '<span class="ch">rien d\'autre ne bouge</span>'}</div>
    <p class="effet-f">${esc(effet.fait)}</p>
    ${effet.relance && relance ? `<p class="relance" role="note">${esc(relance)}</p>` : ''}
  </div>`;
}

/**
 * Les jauges de compromis (Playtest 5), sous la conséquence du dernier geste : nature, familles, visiteurs et région.
 * Chaque barre porte la couleur ET le motif d'une zone de la carte (préservation, village, plein air) ; le niveau se
 * lit aussi en mots. `avant` : les jauges juste avant le dernier geste (ce qui monte ou baisse se dit une fois).
 */
export function blocJauges(c, e, avant = null) {
  const j = jauges(c, e);
  const env = c.carte?.enveloppe === undefined ? { nom: 'Gespe\'gewa\'gi' } : c.carte.enveloppe;
  const nomEnv = env ? env.titre || env.nom : '';
  const fond = (z) => c.zones[z]?.css || 'var(--primaire)';
  const l = [['nature', 'Nature', fond('preservation')], ['familles', 'Familles', fond('village')], ['visiteurs', 'Visiteurs', fond('plein')]];
  const sens = (k) => (!avant || avant[k] === j[k] ? '' : j[k] > avant[k] ? '<span aria-hidden="true">▲</span> monte' : '<span aria-hidden="true">▼</span> baisse');
  return `<div class="jauges" role="group" aria-label="Jauges de compromis">${l.map(([k, t, f]) => `<div class="jauge">
      <p class="jauge-t"><b>${t}</b><span class="jauge-n">${niveauJauge(j[k])}</span></p>
      <div class="jauge-b" role="meter" aria-label="${t}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${j[k]}"
        aria-valuetext="${niveauJauge(j[k])}${sens(k) ? `, ${sens(k).replace(/<[^>]+>[^<]*<\/span> /, '')}` : ''}"><i style="width:${j[k]}%;background:${f}"></i></div>
      <p class="jauge-d">${sens(k)}</p></div>`).join('')}</div>
    <p class="avert jauges-n">Nature : protection et corridor (${esc(j.corridor)}) · Familles : villages où elles restent · Visiteurs et région :
      plein air, villages, sentiers. Aucune ligne ne remplit les trois.${j.aDecider ? ' Les secteurs à décider ne comptent pas encore.' : ''}${
      nomEnv ? ` ${esc(nomEnv)} n'y est pas : il ne se mesure pas.` : ''}</p>`;
}
