// dossierdoc.js — le dossier documentaire, tel qu'il se lit et s'imprime.
//
// Le dossier vit DANS le site : chaque relevé, document ou point de vue garde
// la phrase exacte de sa source, la date à laquelle elle a été vérifiée et le
// lien. Si un lien meurt, l'information reste.
//
// Deux versions :
//   · « devoir » : ce qu'on peut lire avant la séance — le portrait et le
//     dossier. Les documents marqués « surprise » (ceux qui servent à contredire
//     ce que l'équipe croyait) n'y sont pas : lus d'avance, ils ne contrediraient plus rien ;
//   · « complet » : tout, pour l'enseignant·e, avec les surprises signalées.
//
// Les pastilles disent à quelle question du jeu sert un document, dans la
// couleur de sa famille. L'identifiant est toujours écrit : la couleur aide,
// elle ne porte jamais seule l'information (papier en noir et blanc, daltonisme).
// Attention : avec les pastilles, un élève voit quels documents servent ; le tri
// de l'étape « Se questionner » devient un rappel. D'où le choix laissé à l'enseignant·e.

import { esc } from './outils.js';
import { numeroQuestion } from './reglages.js';

// « Q2.1 » : le numéro affiché suit l'ordre des étapes (F8.1, à la septième, s'affiche Q7.1)
const qn = (c, id) => { const n = numeroQuestion(c, id); return n ? `Q${n}` : id.replace(/^F/, 'Q'); };

const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
/** Seulement un vrai lien web (https ou http) : jamais « javascript: », « data: »… */
const lienWeb = (u) => { try { return ['https:', 'http:'].includes(new URL(u).protocol) ? u : ''; } catch { return ''; } };
// noreferrer : le site d'une source ne voit pas de quelle page (ni de quelle séance) on arrive
const A = (u, classe = '') => `<a${classe ? ` class="${classe}"` : ''} href="${esc(u)}" target="_blank" rel="noopener noreferrer">`;

/**
 * Les questions de la séance (réglages appliqués), par identifiant. En version
 * devoir, seulement celles posées avant la ligne : une question des étapes
 * suivantes (« La route 132 traverse le parc… ») trahirait une surprise.
 */
const AVANT_LA_LIGNE = ['arrivee', 'marche', 'dossier', 'trace'];
function questionsActives(c, complet) {
  // « Prendre position » réunit le tracé et les points de vue (étapes 4 et 5 fusionnées) : les questions des points
  // de vue restent hors du dossier élève
  const dePdv = (q) => (c.complications || []).some((x) => (x.sert || []).includes(q.id)) || /^F5\./.test(q.id);
  const l = [...(c.q?.ecrites || []), ...(complet ? (c.q?.orales || []) : [])]
    .filter((q) => complet || (AVANT_LA_LIGNE.includes(q.etape) && !dePdv(q)));
  return new Map(l.map((q) => [q.id, q]));
}

function pastilles(c, item, actives) {
  const fam = c.dossier?.questions || {};
  const ids = (item.sert || []).filter((id) => actives.has(id));
  if (!ids.length) return '';
  return `<span class="dd-pastilles">${ids.map((id) => `<span class="pastille fam-${fam[id] || 'aucune'}"
    title="${esc(actives.get(id).eleve || '')}">${esc(qn(c, id))}</span>`).join('')}</span>`;
}

function copie(item) {
  const l = item.copie || [];
  if (!l.length) {
    const u = lienWeb(item.url);
    return u ? `<div class="dd-src"><p class="dd-sur">La source</p>
      <p class="dd-lien">${A(u)}${esc(domaine(u))}</a></p></div>` : '';
  }
  return `<div class="dd-src"><p class="dd-sur">Ce que dit la source</p>${l.map((q) => {
    const u = lienWeb(q.url);
    return `<blockquote>
      <p class="dd-q"${q.trad ? ' lang="en"' : ''}>« ${esc(q.q)} »</p>
      ${q.trad ? `<p class="dd-trad">Traduction libre : « ${esc(q.trad)} »</p>` : ''}
      <p class="dd-cite">Source : ${esc(q.src)}${u ? ` · ${A(u)}${esc(domaine(u))}</a>` : ''}</p>
    </blockquote>`;
  }).join('')}</div>`;
}

function article(c, item, o) {
  const { k, t, x, brut, cle } = o;
  return `<article class="dd-item${item.surprise ? ' dd-item--surprise' : ''}">
    <header class="dd-h"><span class="dd-k">${esc(k)}</span>${o.pastilles ? pastilles(c, item, o.actives) : ''}</header>
    <h3>${esc(t)}</h3>
    <p class="dd-x">${brut ? x : esc(x)}</p>
    ${item.s ? `<p class="dd-s">${esc(item.s)}</p>` : ''}
    ${o.complet && item.chrono ? `<ol class="dd-chrono">${item.chrono.map((x) => `<li><b>${esc(x.d)}</b> ${esc(x.t)}</li>`).join('')}</ol>` : ''}
    ${copie(item)}
    ${o.complet && item.chrono ? copie({ copie: item.chrono.map((x) => x.copie).filter(Boolean) }) : ''}
    ${o.complet && typeof item.utile === 'boolean' && item.v ? `<p class="dd-verdict"><b>${item.utile ? '✓ Verdict : utile' : '✗ Verdict : ne sert pas à cette question'}</b>
      ${esc(item.v)}</p>` : ''}
    ${item.surprise && o.enseignant ? '<p class="dd-surprise">Surprise : absent du dossier élève.</p>' : ''}
    ${o.corriger && cle ? `<p class="dd-corriger"><button class="btn btn--f btn--s" type="button" data-aller-reglage="c:${esc(cle)}">Mettre à jour ce texte</button></p>` : ''}
  </article>`;
}

/**
 * Le dossier en HTML.
 * @param c          contenu, réglages de la séance appliqués (corrections comprises)
 * @param version    'devoir' ou 'complet'
 * @param pastilles  montrer à quelles questions sert chaque document
 * @param enseignant signaler les surprises (dossier complet)
 * @param corriger   un lien « Corriger ce texte » sous chaque élément (l'onglet Dossier, à l'écran seulement)
 */
export function dossierHTML(c, { version = 'devoir', pastilles: avec = true, enseignant = false, corriger = false } = {}) {
  const complet = version === 'complet';
  const garde = (x) => complet || !x.surprise;
  const actives = questionsActives(c, complet);
  // la version complète ajoute ce que le dossier élève ne dit pas : le verdict de chaque document, de 1970 à 1975
  const o = { pastilles: avec, actives, enseignant, corriger, complet };
  const etape = (id) => c.etapes.find((e) => e.id === id)?.t || id;
  const fam = c.dossier?.questions || {};
  const familles = c.dossier?.familles || [];

  // les questions qu'au moins un document sert, pour la légende
  const servies = new Set();
  const tous = [...c.releves, ...c.documents, ...(complet ? [...c.complications, ...c.bilan, ...(c.ailleurs || [])] : [])].filter(garde);
  tous.forEach((x) => (x.sert || []).forEach((id) => actives.has(id) && servies.add(id)));

  const legende = avec && servies.size ? `<section class="dd-leg"><h2>Les questions du jeu</h2>
    <p class="dd-aide">Chaque pastille renvoie à une de ces questions. Sa couleur dit de quelle famille elle est.</p>
    ${familles.map((f) => {
      const ordre = [...actives.keys()];
      const qs = [...servies].filter((id) => fam[id] === f.id).sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b));
      return qs.length ? `<div class="dd-fam"><p class="dd-fam-t"><span class="pastille fam-${f.id}">${esc(f.t)}</span></p>
        <ul>${qs.map((id) => `<li><span class="pastille fam-${f.id}">${esc(qn(c, id))}</span> ${esc(actives.get(id).eleve)}</li>`).join('')}</ul></div>` : '';
    }).join('')}</section>` : '';

  // cle : l'élément dans « Corriger un texte ou un chiffre » (reglages.js, corrigeables)
  const releves = c.releves.filter(garde).map((r) => article(c, r, { ...o, k: `Document de terrain · relevé ${c.releves.indexOf(r) + 1}`,
    t: r.t, x: r.x, cle: `releves|${c.releves.indexOf(r)}` }));
  const docs = c.documents.filter(garde).map((d) => article(c, d, { ...o, k: d.genre, t: d.t, x: d.x, cle: `documents|${d.id}` }));
  const vues = complet ? c.complications.map((v, i) => article(c, v, { ...o, k: `Point de vue ${i + 1} sur ${c.complications.length} · ${v.qui || ''}`,
    t: v.t, x: v.x, brut: true, cle: `complications|${v.id}` })) : [];
  const bilan = complet ? c.bilan.map((b, i) => article(c, { ...b, s: b.src }, { ...o, k: etape('bilan'), t: b.t, x: b.texte, cle: `bilan|${i}` })) : [];
  // « Agir aujourd'hui » : ce qui a été réparé, puis deux parcs d'ailleurs (Inde, Australie)
  const rep = c.agir?.repare;
  const agir = complet ? [...(rep ? [article(c, { ...rep, s: rep.src }, { ...o, k: etape('agir'), t: rep.t, x: rep.texte })] : []),
    ...(c.ailleurs || []).map((a) => article(c, a, { ...o, k: `${etape('agir')} · ${a.pays}`, t: a.t, x: a.x, cle: `ailleurs|${a.id}` }))] : [];

  return `<div class="dossier">
    <header class="dd-tete">
      <p class="dd-sur">${complet ? 'Dossier complet · pour l\'enseignant·e' : 'Dossier élève · à lire avant la séance'}</p>
      <h1>Où passe la ligne&nbsp;? · dossier documentaire</h1>
      <p class="dd-question"><span>La question de départ</span> ${esc(c.question)}</p>
      <p class="dd-aide">${complet
        ? 'Tout ce que le jeu montre, dans l\'ordre des étapes, avec ce que le dossier élève ne dit pas : le verdict de chaque document, les points de vue, et la décision de 1970 avec ses suites, jusqu\'en 1975. Les documents marqués « surprise » ne sont pas dans le dossier élève : ils servent à contredire ce que l\'équipe croyait.'
        : 'Le territoire tel qu\'on pouvait le connaître, et des documents à trier. Certains sont vrais mais ne servent pas à la question : à vous de voir lesquels. Sous chaque document, la phrase exacte de sa source et le lien pour la lire.'}
        ${esc(c.dossier?.releve || '')}</p>
      <p class="dd-aide">Deux sortes de documents : les <b>documents de terrain</b> (les relevés), que l'équipe découvre en
        marchant avec la garde-parc, et les <b>documents du dossier</b>, qu'elle trie ensuite au bureau.</p>
    </header>
    ${legende}
    <section class="dd-sect"><h2>${esc(etape('marche'))} · les documents de terrain (relevés)</h2><div class="dd-g">${releves.join('')}</div></section>
    <section class="dd-sect"><h2>${esc(etape('dossier'))} · les documents du dossier</h2><div class="dd-g">${docs.join('')}</div></section>
    ${complet ? `<section class="dd-sect"><h2>${esc(etape('trace'))} · les autres points de vue</h2><div class="dd-g">${vues.join('')}</div></section>
      <section class="dd-sect"><h2>${esc(etape('bilan'))}, et depuis</h2><div class="dd-g">${bilan.join('')}</div></section>
      ${agir.length ? `<section class="dd-sect"><h2>${esc(etape('agir'))}</h2><div class="dd-g">${agir.join('')}</div></section>` : ''}` : ''}
    <p class="dd-pied">Jeanne Element, la garde-parc, est un personnage fictif ; tout le reste vient des sources citées.</p>
  </div>`;
}

/** Le premier lien d'un relevé, d'un document ou d'un point de vue, pour le jeu. */
export function lienSource(item) {
  const u = lienWeb(item?.copie?.[0]?.url || item?.url);
  return u ? `${A(u, 'src-l')}Voir la source · ${esc(domaine(u))}</a>` : '';
}
