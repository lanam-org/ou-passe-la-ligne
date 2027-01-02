// enseignant/debrief.js — l'onglet « Rétroaction » : la page à projeter en classe
// entière, avec les questions orales et ce que les équipes ont écrit.

import { esc, icone } from '../outils.js';
import { carte, MOTIFS } from '../carte.js';
import * as J from '../jeu.js';
import { aUnBravo, retourDe, RETOURS } from '../seance.js';
import { etat, ui, qid } from './etat.js';

const attendu = (q) => String(q?.reponse || '').replace(/^Éléments attendus\s*:\s*/, '');
// La question écrite en équipe qui prépare chaque question orale
const APPUIS = { 'F7.1': 'F5.4', 'F7.2': 'F6.1', 'F7.3': 'F5.4', 'F7.4': 'F6.3', 'F7.5': 'F5.1', 'F7.7': 'F6.4' };

/**
 * Comparer les lignes : l'enseignant·e choisit deux ou trois équipes (leurs noms ne s'affichent pas en projection), leurs
 * lignes s'affichent côte à côte sous « Ligne A, B, C », puis la ligne de 1970, montrée quand la discussion est prête.
 */
function vueComparer(c, eq) {
  const choisies = ui.comparer.map((id) => eq.find((e) => e.id === id)).filter(Boolean);
  // 1970 : tout le territoire dans le parc, aucun village gardé. Le zonage de l'époque n'est pas dans nos sources :
  // pas de carte (elle inventerait des zones), les faits du bilan ; le résumé compte les secteurs et les villages.
  const ligne1970 = { zones: Object.fromEntries(c.secteurs.map((s) => [s.id, 'sauvage'])), releves: [], gespeg: false };
  const faits1970 = `<div class="cmp-1970">${(c.bilan[0]?.paires || []).slice(0, 2).map(([v, k]) =>
    `<p class="paire"><span class="v">${esc(v)}</span><span class="k">${esc(k)}</span></p>`).join('')}</div>`;
  const resume = (r) => `<ul class="cmp-r"><li><b>${r.dans} / ${r.total}</b> secteurs dans le parc</li>
    <li><b>${r.vides.length}</b> village${r.vides.length > 1 ? 's' : ''} vidé${r.vides.length > 1 ? 's' : ''}</li><li><b>${r.gardes.length}</b> gardé${r.gardes.length > 1 ? 's' : ''}</li>
    <li>corridor <b>${esc(r.corridor)}</b></li></ul>`;
  const fiche = (titre, e, cls = '', vue = carte(c, e, { cliquable: false, mini: true })) =>
    `<article class="cmp-c${cls}"><h4>${titre}</h4>${vue}${resume(J.releve(c, e))}</article>`;
  return `<section class="p-sect cmp"><div class="p-sect-h"><h3>Comparer les lignes</h3></div>
    ${eq.length ? `<div class="cmp-choix" role="group" aria-label="Lignes à comparer, trois au plus">${eq.map((e) => {
      const oui = ui.comparer.includes(e.id);
      return `<button class="btn btn--f btn--s" type="button" data-cmp="${esc(e.id)}" aria-pressed="${oui}" ${!oui && choisies.length >= 3 ? 'disabled' : ''}>${esc(e.nom)}</button>`;
    }).join('')}</div>` : '<p class="hint">Aucune ligne tracée pour l\'instant.</p>'}
    ${choisies.length || ui.voir1970 ? `<div class="cmp-g">${choisies.map((e, i) => fiche(`Ligne ${'ABC'[i]}`, e)).join('')}
      ${ui.voir1970 ? fiche('La ligne de 1970', ligne1970, ' cmp-c--1970', faits1970) : ''}</div>` : ''}
    <div class="p-actions"><button class="btn" type="button" data-voir1970 aria-pressed="${ui.voir1970}">${ui.voir1970 ? 'Cacher' : 'Montrer'} la ligne de 1970</button></div>
  </section>`;
}

/* ------------------------------------------------------------ la carte de la classe (Playtest 7) */

// Pas de carte de la classe sous trois lignes : avec deux, chaque équipe reconnaîtrait celle de l'autre.
export const MIN_CLASSE = 3;
// Le contour du territoire de Forillon (la ligne de 1970 : tout) ; une enquête créée dessine sa propre carte.
const CONTOUR = 'M40,108 L140,112 L262,136 L360,176 L428,236 L380,262 L292,292 L150,318 L40,332 Z';

/** « a, b et c » */
const et = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0] || '');

/** Le nom d'une raison de réagir à un point de vue (le territoire ancestral : son nom dans l'enquête). */
function nomRaison(c, id) {
  if (id !== 'gespeg') return J.RAISONS_POV.find(([k]) => k === id)?.[1] || '';
  const env = c.carte?.enveloppe === undefined ? { nom: 'Gespe\'gewa\'gi' } : c.carte.enveloppe;
  return env ? env.titre || env.nom : 'le territoire ancestral';
}

/**
 * La carte de la classe (Playtest 7, à projeter au retour) : toutes les lignes arrêtées, superposées. Dans chaque
 * secteur, la zone la plus choisie, ou combien d'équipes l'ont laissé hors de leur ligne ; la ligne de 1970
 * par-dessus, sur demande. Aucun nom d'équipe ; rien sous trois lignes. Des données qui existent déjà.
 */
export function vueClasse(c, EQ) {
  const eq = EQ.filter((e) => J.ligneArretee(e));
  const n = eq.length;
  const tete = `<div class="p-sect-h"><h3>La carte de la classe</h3><span class="hint">${n} ligne${n > 1 ? 's' : ''} arrêtée${n > 1 ? 's' : ''} · aucun nom d'équipe</span></div>`;
  if (n < MIN_CLASSE) return `<section class="p-sect cl">${tete}<p class="cl-attente">La carte de la classe attend au moins ${MIN_CLASSE} lignes arrêtées :
    avec moins, chaque équipe reconnaîtrait la ligne d'une autre.</p></section>`;
  const ordre = [...c.ordreZones, 'hors'];
  const couleur = (z) => (z === 'hors' ? 'var(--surface)' : c.zones[z].fill);
  // chaque zone a sa couleur ET son motif (comme sur la carte des équipes) : la carte se lit sans les couleurs
  const motif = (z) => (z === 'hors' ? 'var(--surface)' : c.zones[z].motif || c.zones[z].fill);
  const nomZ = (z) => (z === 'hors' ? 'hors de la ligne' : c.zones[z].nom.toLowerCase());
  const secteurs = c.secteurs.map((s) => {
    const k = Object.fromEntries(ordre.map((z) => [z, 0]));
    eq.forEach((e) => { k[e.zones[s.id] || 'hors'] += 1; });
    const max = Math.max(...ordre.map((z) => k[z]));
    const maj = ordre.filter((z) => k[z] === max);
    return { s, k, maj };
  });
  const vue = ui.classeVue === 'hors' ? 'hors' : 'zone';
  const sel = secteurs.find((x) => x.s.id === ui.classeSect) || null;
  const motifs = secteurs.filter((x) => vue === 'zone' && x.maj.length > 1).map((x) => `<pattern id="cl-egal-${esc(x.s.id)}" width="12" height="12"
      patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="${couleur(x.maj[0])}"/><rect width="6" height="12" fill="${couleur(x.maj[1])}"/></pattern>`).join('');
  const formes = secteurs.map((x) => {
    const choisi = sel && sel.s.id === x.s.id;
    const fond = vue === 'zone' ? (x.maj.length > 1 ? `url(#cl-egal-${esc(x.s.id)})` : motif(x.maj[0])) : 'var(--surface)';
    const voile = vue === 'hors' && x.k.hors ? `<path d="${x.s.d}" fill="var(--primaire)" opacity="${(0.15 + 0.75 * (x.k.hors / n)).toFixed(2)}" pointer-events="none"/>` : '';
    return `<path class="cl-s" d="${x.s.d}" fill="${fond}" stroke="${choisi ? 'var(--encre)' : 'var(--fort)'}" stroke-width="${choisi ? 4 : 1.4}"
      stroke-linejoin="round"/>${voile}`;
  }).join('');
  const chiffre = (x) => (vue === 'zone' ? (x.maj.length > 1 ? 'égalité' : `${x.k[x.maj[0]]} / ${n}`) : `${x.k.hors} / ${n}`);
  const noms = secteurs.map((x) => `<text x="${x.s.tx}" y="${x.s.ty - 2}">${esc(x.s.nom)}</text><text class="cl-n" x="${x.s.tx}" y="${x.s.ty + 12}">${chiffre(x)}</text>`).join('');
  const dans1970 = c.secteurs.filter((s) => (c.decision?.zones?.[s.id] || 'sauvage') !== 'hors');
  const ligne1970 = !ui.classe1970 ? '' : !c.carte && dans1970.length === c.secteurs.length
    ? `<path class="cl-1970" d="${CONTOUR}"/><text class="cl-1970-t" x="300" y="130">${esc(c.textes?.annee || '1970')} : tout</text>`
    : dans1970.map((s) => `<path class="cl-1970" d="${s.d}"/>`).join('');
  const resume = (x) => ordre.filter((z) => x.k[z]).map((z) => `${nomZ(z)} ${x.k[z]}`).join(', ');
  const titre = vue === 'zone' ? 'Carte de la classe : la zone la plus choisie dans chaque secteur'
    : 'Carte de la classe : combien d\'équipes ont laissé chaque secteur hors de leur ligne';
  const vb = c.carte ? '0 0 460 380' : '30 96 410 236';
  return `<section class="p-sect cl">${tete}
    <div class="cl-boutons" role="group" aria-label="Ce que la carte montre">
      <button class="btn btn--f btn--s" type="button" data-classe-vue="zone" aria-pressed="${vue === 'zone'}">La zone la plus choisie</button>
      <button class="btn btn--f btn--s" type="button" data-classe-vue="hors" aria-pressed="${vue === 'hors'}">Hors de la ligne</button>
      <button class="btn btn--f btn--s" type="button" data-classe1970="1" aria-pressed="${!!ui.classe1970}">La ligne de ${esc(c.textes?.annee || '1970')}</button>
    </div>
    <div class="cl-g">
      <div class="cl-carte"><svg viewBox="${vb}" role="img" aria-label="${esc(titre)}">${MOTIFS}<defs>${motifs}</defs>
        <rect x="0" y="0" width="460" height="380" fill="var(--mer)"/>${formes}${ligne1970}<g class="cl-noms" aria-hidden="true">${noms}</g></svg>
        <div class="cl-leg" aria-hidden="true">${vue === 'zone' ? c.ordreZones.map((z) => `<span><svg width="14" height="14"><rect width="14" height="14" rx="3" fill="${motif(z)}"/></svg>${esc(c.zones[z].nom)}</span>`).join('')
          + '<span><i class="cl-leg-vide"></i>Hors de la ligne</span><span><i class="cl-leg-egal"></i>Égalité</span>' : '<span><i style="background:var(--surface)"></i>Aucune équipe</span><span><i class="cl-leg-hors"></i>Beaucoup d\'équipes</span>'}</div></div>
      <ul class="cl-l">${secteurs.map((x) => `<li><button type="button" class="cl-b" data-classe-sect="${esc(x.s.id)}" aria-pressed="${!!sel && sel.s.id === x.s.id}">
        <span class="cl-b-t"><b>${esc(x.s.nom)}</b><span>${vue === 'zone' ? (x.maj.length > 1 ? `égalité · ${et(x.maj.map(nomZ))}`
          : `${nomZ(x.maj[0])} · ${x.k[x.maj[0]]} sur ${n}`) : `hors de la ligne · ${x.k.hors} sur ${n}`}</span></span>
        <span class="cl-barre" aria-hidden="true">${ordre.filter((z) => x.k[z]).map((z) => `<i style="width:${(100 * x.k[z]) / n}%;background:${z === 'hors' ? 'var(--doux)' : couleur(z)}"></i>`).join('')}</span>
        <span class="cache-visuel">${esc(resume(x))}</span></button></li>`).join('')}</ul>
    </div>
    <p class="cl-detail" role="status">${sel ? `${esc(sel.s.nom)} : ${esc(resume(sel))}.` : 'Touchez un secteur de la liste pour le détail.'}</p>
  </section>`;
}

/**
 * Changé ou gardé ? (Playtest 7, à projeter) : devant chaque point de vue, combien d'équipes ont changé leur ligne,
 * combien l'ont gardée, et la raison la plus donnée. Aucun nom ; rien sous trois lignes.
 */
export function vueChangeGarde(c, EQ) {
  const eq = EQ.filter((e) => J.ligneArretee(e));
  const n = eq.length;
  if (n < MIN_CLASSE || !c.complications.length) return '';
  const lignes = c.complications.map((x, i) => {
    const rs = eq.map((e) => J.reactionPov(e, i)).filter((r) => r?.r);
    const ch = rs.filter((r) => r.r === 'change').length, ga = rs.filter((r) => r.r === 'garde').length;
    const k = {};
    rs.forEach((r) => { if (r.p) k[r.p] = (k[r.p] || 0) + 1; });
    const max = Math.max(0, ...Object.values(k));
    const tops = Object.keys(k).filter((p) => k[p] === max).map((p) => (p === 'autre' ? 'autre chose' : nomRaison(c, p)));
    const raison = !rs.length ? 'Aucune réaction pour l\'instant.' : tops.length > 1 ? `Raisons partagées : ${et(tops)}` : `Raison la plus donnée : ${tops[0]}`;
    return `<li><p class="cg-t">${i + 1} · ${esc(x.t)}</p>
      <div class="cg-barre" role="img" aria-label="${esc(`${x.t} : ${ch} équipe${ch > 1 ? 's ont' : ' a'} changé, ${ga} ${ga > 1 ? 'ont' : 'a'} gardé`)}">
        ${ch ? `<span class="cg-c" style="width:${(100 * ch) / n}%">changé ${ch}</span>` : ''}${ga ? `<span class="cg-g" style="width:${(100 * ga) / n}%">gardé ${ga}</span>` : ''}</div>
      <p class="cg-r">${esc(raison)}</p></li>`;
  }).join('');
  return `<section class="p-sect cg"><div class="p-sect-h"><h3>Changé ou gardé ?</h3><span class="hint">devant chaque point de vue, sur ${n} lignes</span></div>
    <ul class="cg-l">${lignes}</ul>
    <p class="cg-q">À débattre : quel point de vue a fait changer le plus de lignes ? Pourquoi celui-là ?</p></section>`;
}

export function vueDebrief() {
  const { c, S, EQ, ecrites } = etat;
  const eq = EQ.filter((e) => e.atteinte >= 3);
  const rs = eq.map((e) => J.releve(c, e));
  const n = eq.length;
  const tous = rs.filter((r) => r.vides.length === J.nbVillages(c)).length;
  const garde = rs.filter((r) => r.gardes.length > 0).length;
  const continu = rs.filter((r) => r.corridor === 'continu').length;
  const rezone = EQ.filter((e) => (e.compteurs?.apresComp || []).some((x) => x > 0)).length;
  const posees = new Map(ecrites.map((q) => [q.id, q]));
  // les réponses qui ont reçu un « bravo » d'abord, marquées ✦ : prêtes à être projetées et discutées
  const reponses = (id) => EQ.filter((e) => J.repondu(e, id))
    .sort((a, b) => aUnBravo(S, b.id, id) - aUnBravo(S, a.id, id))
    .map((e) => `<div${aUnBravo(S, e.id, id) ? ' class="db-bravo"' : ''}><small>${esc(e.nom)}${aUnBravo(S, e.id, id)
      ? ` · ✦ ${esc(RETOURS[retourDe(S, e.id, id).k].long.toLowerCase())}` : ''}</small>${esc(e.reponses[id])}</div>`).join('')
    || '<p class="hint">Aucune réponse pour l\'instant.</p>';
  const orales = c.q.orales;
  const bloc = (q) => {
    const ap = posees.get(APPUIS[q.id]);
    return `<section class="p-sect">
      <p class="db-q"><span class="qid">${esc(qid(q))}</span> ${esc(q.eleve)}</p>
      ${q.reponse ? `<p class="db-a">Attendu : ${esc(attendu(q))}</p>` : ''}
      ${ap ? `<p class="sur" style="margin-top:14px">Ce que les équipes ont écrit : ${esc(ap.eleve)} (${esc(qid(ap))})</p><div class="db-r">${reponses(ap.id)}</div>` : ''}</section>`;
  };
  const ecritesDebrief = ecrites.filter((q) => q.etape === 'debrief');
  const f32 = posees.get('F3.2');
  return `<div class="${ui.projection ? 'projection' : ''} ${ui.cacheAttendu ? 'cache-att' : ''}">
    <div class="p-tete"><h2>La rétroaction, en classe entière</h2>
      <p>${c.etapes.find((x) => x.id === 'debrief').min} minutes, ${orales.length} question${orales.length > 1 ? 's' : ''} à l'oral.
        Cette page se projette : les noms d'équipes sont des animaux, aucun prénom.</p>
      <div class="p-actions">
        <button class="btn btn--f" data-attendu="1">${ui.cacheAttendu ? 'Montrer' : 'Cacher'} les réponses attendues</button>
        <button class="btn btn--f" data-trousse="retroaction">${icone('imprimer')} Animer la rétroaction</button>
        <button class="btn btn--f" data-plein="1" aria-pressed="${ui.projection}">${ui.projection ? 'Quitter le plein écran' : 'Plein écran'}</button>
      </div></div>
    <section class="p-sect"><div class="p-sect-h"><h3>Vos lignes</h3><span class="hint">${n} équipe${n > 1 ? 's ont' : ' a'} tracé une ligne</span></div>
      <div class="paires lignes">
        <div class="paire"><span class="v">${tous}</span><span class="k">vident les six villages, comme en 1970</span></div>
        <div class="paire"><span class="v">${garde}</span><span class="k">gardent au moins un village dans le parc</span></div>
        <div class="paire"><span class="v">${continu}</span><span class="k">gardent le corridor continu</span></div>
        <div class="paire"><span class="v">${rezone}</span><span class="k">ont rezoné après un autre point de vue</span></div>
      </div></section>
    ${vueClasse(c, EQ)}
    ${vueChangeGarde(c, EQ)}
    ${vueComparer(c, eq)}
    ${orales.map(bloc).join('')}
    ${ecritesDebrief.map((q) => `<section class="p-sect"><p class="db-q"><span class="qid">${esc(qid(q))}</span> ${esc(q.eleve)}</p>
      ${q.reponse ? `<p class="db-a">Attendu : ${esc(attendu(q))}</p>` : ''}<div class="db-r">${reponses(q.id)}</div></section>`).join('')}
    ${f32 ? `<section class="p-sect"><p class="db-q"><span class="qid">Q3.2</span> À reprendre si le temps le permet : ${esc(f32.eleve)}</p>
      ${f32.reponse ? `<p class="db-a">Attendu : ${esc(attendu(f32))}</p>` : ''}<div class="db-r">${reponses('F3.2')}</div></section>` : ''}
  </div>`;
}
