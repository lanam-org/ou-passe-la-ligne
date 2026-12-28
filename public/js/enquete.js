// enquete.js — « Créer ma propre enquête » (lot 3 des retours d'essai, 22 déc. 2026) : la page où l'enseignant·e
// remplit le modèle vide d'une enquête, étape par étape, la voit dessinée sur la carte, puis l'essaie comme une équipe.
//
// Première version : le brouillon reste dans ce navigateur (localStorage) et s'exporte en fichier ; l'essai se fait
// dans l'aperçu des équipes (eleve.html?apercu=1&enquete=1). Rien ne part sur Internet. Les séances en classe avec
// une enquête créée viendront plus tard.

import { $, esc, typo, icone, chargerContenu, validationEnFrancais } from './outils.js';
import * as M from './enquete/modele.js';
import { carte } from './carte.js';
import { nouvelEtat } from './jeu.js';

validationEnFrancais();
const base = await chargerContenu();

/* ------------------------------------------------------------ le brouillon */

function lire() {
  try { return M.completerModele(JSON.parse(localStorage.getItem(M.CLE_ENQUETE) || 'null')); } catch { return null; }
}
let m = lire() || M.modeleVide();
let minuterie = null;
const etat = { msg: '', vider: false };
function garder() {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    try { localStorage.setItem(M.CLE_ENQUETE, JSON.stringify(m)); etat.msg = 'Brouillon gardé dans ce navigateur.'; }
    catch { etat.msg = 'Ce navigateur refuse de garder le brouillon : exportez le fichier pour ne rien perdre.'; }
    const z = $('#enq-msg'); if (z) z.textContent = etat.msg;
  }, 400);
}

/* ------------------------------------------------------------ lire et écrire un champ (« secteurs.2.nom ») */

const chemin = (p) => p.split('.').map((k) => (/^\d+$/.test(k) ? Number(k) : k));
function valeur(p) { return chemin(p).reduce((o, k) => (o == null ? o : o[k]), m); }
function poser(p, v) {
  const ks = chemin(p), dernier = ks.pop();
  const o = ks.reduce((x, k) => x[k], m);
  o[dernier] = v;
}

/* ------------------------------------------------------------ les morceaux de la page */

const SECTIONS = [
  ['territoire', 'Le territoire et sa question', 'Le territoire'], ['secteurs', 'Les secteurs et la carte', 'Les secteurs'],
  ['releves', 'Les relevés (étape 2)', 'Les relevés'], ['dossier', 'Le dossier à trier (étape 3)', 'Le dossier'],
  ['pdv', 'Les points de vue (étape 4)', 'Les points de vue'], ['decision', 'La vraie décision (étape 5)', 'La vraie décision'],
  ['questions', 'Les questions', 'La question']
];
const ancre = (ou) => (SECTIONS.find((x) => x[2] === ou || ou.startsWith(x[2])) || SECTIONS[0])[0];
const NOMS_ZONES = { preservation: 'Préservation', sauvage: 'Milieu sauvage', plein: 'Plein air', village: 'Village', hors: 'Hors du parc' };

/** Un champ texte (une ligne ou plusieurs), avec un exemple tiré de Forillon. */
function champ(p, label, { long = false, ex = '', aide = '', max = long ? 1200 : 160 } = {}) {
  const v = valeur(p) ?? '';
  const idc = `f-${p.replace(/\./g, '-')}`;
  return `<label class="champ enq-champ" for="${idc}"><span>${esc(label)}</span>
    ${long ? `<textarea id="${idc}" data-f="${esc(p)}" rows="3" maxlength="${max}" placeholder="${esc(ex)}">${esc(v)}</textarea>`
      : `<input id="${idc}" data-f="${esc(p)}" maxlength="${max}" value="${esc(v)}" placeholder="${esc(ex)}">`}
    ${aide ? `<small class="hint">${esc(aide)}</small>` : ''}</label>`;
}
const choixSecteur = (p, { ancestral = false } = {}) => {
  const v = valeur(p) || '';
  return `<label class="champ enq-champ"><span>Le lieu, à repérer sur la carte</span><select data-f="${esc(p)}">
    <option value="">— choisir —</option>
    ${m.secteurs.map((s, i) => `<option value="${s.id}" ${v === s.id ? 'selected' : ''}>${esc(s.nom || `Secteur ${i + 1}`)}</option>`).join('')}
    ${ancestral ? `<option value="${M.ANCESTRAL}" ${v === M.ANCESTRAL ? 'selected' : ''}>Le territoire ancestral${m.ancestral.nom ? ` (${esc(m.ancestral.nom)})` : ''}</option>` : ''}
  </select></label>`;
};
const casesSecteurs = (p, legende) => {
  const l = valeur(p) || [];
  return `<fieldset class="enq-cases"><legend>${esc(legende)}</legend>${m.secteurs.map((s, i) => `<label class="case-l">
    <input type="checkbox" data-liste="${esc(p)}" value="${s.id}" ${l.includes(s.id) ? 'checked' : ''}><span>${esc(s.nom || `Secteur ${i + 1}`)}</span></label>`).join('')}</fieldset>`;
};
const outilsListe = (cle, i, n, [min, max]) => `<div class="enq-outils">
  ${n > min ? `<button type="button" class="btn btn--f btn--s danger" data-retirer="${cle}.${i}">Retirer</button>` : ''}</div>`;
const ajouter = (cle, n, [, max], quoi) => (n < max ? `<button type="button" class="btn btn--f" data-ajouter="${cle}">${icone('plus')} Ajouter ${quoi}</button>`
  : `<p class="hint">${max} au plus.</p>`);

function sectionTerritoire() {
  return `${champ('titre', 'Le nom de l\'enquête', { ex: 'Ex. : Où passe la ligne ? Le parc du Mont-Tremblant' })}
    <div class="enq-2">${champ('lieu', 'Le territoire protégé', { ex: 'Ex. : le parc national Forillon' })}
      ${champ('region', 'La région', { ex: 'Ex. : en Gaspésie' })}</div>
    <div class="enq-2">${champ('annee', 'L\'année de la décision', { ex: 'Ex. : 1970', max: 20 })}
      ${champ('decideur', 'Qui a décidé', { ex: 'Ex. : le gouvernement', aide: 'Il revient dans les questions : « Qu\'a décidé … ? »' })}</div>
    ${champ('question', 'La question du jeu', { long: true, max: 300, ex: 'Ex. : Qui a réellement le droit d\'habiter sur un territoire protégé, et qui doit partir ?',
      aide: 'Elle reste en haut de l\'écran, à chaque étape.' })}
    <fieldset class="enq-groupe"><legend>« Où sommes-nous ? » : deux à quatre phrases pour situer le territoire</legend>
      ${m.contexte.map((x, i) => champ(`contexte.${i}`, `Phrase ${i + 1}`, { long: true, max: 400,
        ex: ['Ex. : Le parc est au bout de la péninsule, dans l\'est du Québec.', 'Ex. : Un parc national est un territoire protégé par la loi.', 'Ex. : Il a été créé en 1970.', ''][i] || '' })).join('')}
      ${m.contexte.length < 4 ? '<button type="button" class="btn btn--f btn--s" data-ajouter="contexte">Ajouter une phrase</button>' : ''}</fieldset>
    <fieldset class="enq-groupe"><legend>Le territoire autochtone où se trouve le parc</legend>
      <p class="hint">Son nom entoure toute la carte, dedans comme dehors de la ligne. À écrire avec la Nation : consultez-la dès le début.</p>
      <div class="enq-2">${champ('ancestral.nom', 'Son nom', { ex: 'Ex. : Gespe\'gewa\'gi' })}${champ('ancestral.peuple', 'Le peuple, la Nation', { ex: 'Ex. : Mi\'gmaq' })}</div>
    </fieldset>`;
}

function apercuCarte() {
  const c = M.versContenu(m, base);
  const e = nouvelEtat(c, 'Aperçu', 'apercu');
  return carte(c, e, { neutre: true, legendeCourte: true, titre: `Aperçu de la carte : ${m.secteurs.length} secteurs` });
}

function sectionSecteurs() {
  return `<div class="enq-carte-g"><div>
      <p class="hint">De 3 à 8 secteurs : chacun deviendra une case de la carte, à zoner par les équipes. Un secteur habité a sa maison :
        la ligne de l'équipe peut le garder, ou le vider.</p>
      ${m.secteurs.map((s, i) => `<fieldset class="enq-item"><legend>Secteur ${i + 1}</legend>
        <div class="enq-2">${champ(`secteurs.${i}.nom`, 'Son nom', { ex: 'Ex. : Grande-Grave', max: 60 })}
          <label class="case-l enq-case"><input type="checkbox" data-f="secteurs.${i}.habite" ${s.habite ? 'checked' : ''}><span>Habité (un village)</span></label></div>
        ${champ(`secteurs.${i}.fait`, 'Un fait réel, montré quand l\'équipe le zone', { long: true, max: 400, ex: 'Ex. : Village de pêche : près de 400 personnes y vivent à son âge d\'or.' })}
        ${champ(`secteurs.${i}.source`, 'Sa source', { ex: 'Ex. : Parcs Canada, « Grande-Grave »', max: 300 })}
        ${outilsListe('secteurs', i, m.secteurs.length, M.LIMITES.secteurs)}</fieldset>`).join('')}
      ${ajouter('secteurs', m.secteurs.length, M.LIMITES.secteurs, 'un secteur')}
      ${casesSecteurs('corridor', 'Le corridor écologique passe par (facultatif ; de l\'ouest vers l\'est, dans l\'ordre des secteurs)')}
    </div>
    <figure class="enq-carte"><figcaption class="hint">La carte, dessinée d'office (des cases ; positions approximatives)</figcaption>
      <div id="enq-carte">${apercuCarte()}</div></figure></div>`;
}

function sectionReleves() {
  return `<p class="hint">De 3 à 6 relevés : ce que l'équipe découvre sur le terrain, avant de décider. Chacun a un lieu à repérer sur la carte.
      Gardez le choc pour l'étape 5 : ici, ce qui était là, pas encore ce qui est arrivé.</p>
    ${m.releves.map((r, i) => `<fieldset class="enq-item"><legend>Relevé ${i + 1}</legend>
      ${champ(`releves.${i}.titre`, 'Son titre', { ex: 'Ex. : Grande-Grave, le village de pêche', max: 120 })}
      ${champ(`releves.${i}.texte`, 'Son texte (trois ou quatre phrases)', { long: true, ex: 'Ex. : En 1798, la compagnie jersiaise Janvrin s\'installe à Grande-Grave…' })}
      <div class="enq-2">${champ(`releves.${i}.source`, 'Sa source', { ex: 'Ex. : Parcs Canada, 2022', max: 300 })}${choixSecteur(`releves.${i}.lieu`, { ancestral: true })}</div>
      ${champ(`releves.${i}.consigne`, 'La tâche pour repérer le lieu (facultatif)', { long: true, max: 300, ex: 'Ex. : Grande-Grave est au sud, au bord de la baie. Touchez ce village.' })}
      ${champ(`releves.${i}.question`, 'Une question sur ce relevé (facultatif, facultative pour les équipes)', { long: true, max: 300 })}
      ${outilsListe('releves', i, m.releves.length, M.LIMITES.releves)}</fieldset>`).join('')}
    ${ajouter('releves', m.releves.length, M.LIMITES.releves, 'un relevé')}`;
}

function sectionDossier() {
  const utiles = m.documents.filter((d) => d.utile).length;
  return `<p class="hint">De 6 à 12 documents. L'équipe en choisit trois, dit pourquoi, puis lit le verdict de chacun. Au moins trois utiles,
      et au moins un vrai qui ne sert pas à la question (un piège honnête). Ici : ${utiles} utile${utiles > 1 ? 's' : ''} sur ${m.documents.length}.</p>
    ${m.documents.map((d, i) => `<fieldset class="enq-item"><legend>Document ${i + 1}</legend>
      <div class="enq-2">${champ(`documents.${i}.genre`, 'Sa nature', { ex: 'Ex. : Statistique, Témoignage, Document officiel', max: 60 })}
        <label class="champ enq-champ"><span>Utile pour la question ?</span><select data-f="documents.${i}.utile">
          <option value="oui" ${d.utile ? 'selected' : ''}>Oui, il aide à répondre</option><option value="non" ${d.utile ? '' : 'selected'}>Non, vrai mais hors sujet</option></select></label></div>
      ${champ(`documents.${i}.titre`, 'Son titre', { ex: 'Ex. : 214 résidences, 78 chalets, 15 commerces', max: 160 })}
      ${champ(`documents.${i}.texte`, 'Son texte', { long: true, ex: 'Ex. : Ce qui se trouvait à l\'intérieur du périmètre au moment de la décision.' })}
      ${champ(`documents.${i}.source`, 'Sa source', { ex: 'Ex. : Journal Le Soir, 2020', max: 300 })}
      ${champ(`documents.${i}.verdict`, 'Le verdict, montré après le tri', { long: true, max: 400, ex: 'Ex. : Utile : il dit qui vivait là.' })}
      ${outilsListe('documents', i, m.documents.length, M.LIMITES.documents)}</fieldset>`).join('')}
    ${ajouter('documents', m.documents.length, M.LIMITES.documents, 'un document')}`;
}

function sectionPdv() {
  return `<p class="hint">De 2 à 4 points de vue, entendus une fois la ligne arrêtée. Le jeu les porte : jamais un élève. Le dernier peut changer
      la question elle-même.</p>
    ${m.pointsDeVue.map((p, i) => `<fieldset class="enq-item"><legend>Point de vue ${i + 1}</legend>
      <div class="enq-2">${champ(`pointsDeVue.${i}.qui`, 'Qui parle', { ex: 'Ex. : les familles', max: 80 })}${champ(`pointsDeVue.${i}.titre`, 'Son titre', { ex: 'Ex. : 225 familles vivent dans ces villages', max: 160 })}</div>
      ${champ(`pointsDeVue.${i}.texte`, 'Son texte', { long: true })}
      ${champ(`pointsDeVue.${i}.source`, 'Sa source', { max: 300 })}
      ${champ(`pointsDeVue.${i}.consigne`, 'Ce que l\'équipe doit regarder sur sa carte', { long: true, max: 400, ex: 'Ex. : Regardez votre carte : chaque maison barrée est un village que votre ligne vide.' })}
      ${casesSecteurs(`pointsDeVue.${i}.secteurs`, 'Les secteurs qu\'il touche (« Changez-vous votre tracé ? »)')}
      ${champ(`pointsDeVue.${i}.question`, 'Une question (facultatif ; celle du dernier point de vue est requise)', { long: true, max: 300 })}
      ${outilsListe('pointsDeVue', i, m.pointsDeVue.length, M.LIMITES.pdv)}</fieldset>`).join('')}
    ${ajouter('pointsDeVue', m.pointsDeVue.length, M.LIMITES.pdv, 'un point de vue')}`;
}

function sectionDecision() {
  return `${champ('decision.texte', 'Ce qui a été décidé, et ce que ça a fait', { long: true, ex: 'Ex. : Les sept secteurs entrent dans le parc. 225 familles ont dix-huit mois pour partir.' })}
    ${champ('decision.source', 'Sa source', { max: 300 })}
    <fieldset class="enq-groupe"><legend>La vraie ligne, secteur par secteur (dessinée à côté de celle de l'équipe)</legend>
      <div class="enq-zones">${m.secteurs.map((s, i) => `<label class="champ enq-champ"><span>${esc(s.nom || `Secteur ${i + 1}`)}</span>
        <select data-f="decision.zones.${s.id}"><option value="">— choisir —</option>${M.ZONES.map((z) =>
          `<option value="${z}" ${m.decision.zones[s.id] === z ? 'selected' : ''}>${NOMS_ZONES[z]}</option>`).join('')}</select></label>`).join('')}</div></fieldset>
    <fieldset class="enq-groupe"><legend>La chronologie (facultatif)</legend>
      ${m.decision.chrono.map((x, i) => `<div class="enq-chrono">${champ(`decision.chrono.${i}.date`, 'Date', { ex: 'Ex. : 8 juin 1970', max: 40 })}
        ${champ(`decision.chrono.${i}.texte`, 'Ce qui arrive', { max: 300 })}</div>`).join('')}
      ${m.decision.chrono.length < 8 ? '<button type="button" class="btn btn--f btn--s" data-ajouter="chrono">Ajouter une date</button>' : ''}</fieldset>
    <fieldset class="enq-groupe"><legend>Et depuis ? (facultatif)</legend>
      ${champ('depuis.titre', 'Son titre', { ex: 'Ex. : Et ce qui se passe maintenant', max: 120 })}
      ${champ('depuis.texte', 'Son texte', { long: true })}${champ('depuis.source', 'Sa source', { max: 300 })}</fieldset>`;
}

function sectionQuestions() {
  return `<p class="hint">Le jeu pose déjà ses questions (l'hypothèse, pourquoi ces trois documents, la ligne, la décision, et trois questions
      orales au retour). Vous pouvez en réécrire trois.</p>
    ${champ('questions.hypothese', 'L\'hypothèse, au début', { long: true, max: 300, ex: `Avant ${m.annee || '…'}, des gens vivaient-ils sur ce territoire ? Écrivez votre hypothèse.` })}
    ${champ('questions.documents', 'Une question sur les documents, après le verdict (facultatif)', { long: true, max: 300, ex: 'Ex. : Un document dit 983 personnes. Un autre dit 1 800. Pourquoi ?' })}
    ${champ('questions.decision', 'La question sur la vraie décision', { long: true, max: 300, ex: `Qu'a décidé ${m.decideur || 'le gouvernement'} en ${m.annee || '…'} ? Nommez une différence avec votre ligne.` })}`;
}

function panneauManque() {
  const v = M.verifier(m);
  return `<div class="enq-etat${v.pret ? ' enq-etat--pret' : ''}" id="enq-etat" aria-live="polite">
    <p class="enq-etat-t">${v.pret ? '<span aria-hidden="true">✓</span> Prête à essayer.' : `Pour jouer, il manque ${v.manque.length} chose${v.manque.length > 1 ? 's' : ''}.`}</p>
    ${v.manque.length ? `<details ${v.manque.length <= 6 ? 'open' : ''}><summary>Ce qui manque</summary><ul>${v.manque.slice(0, 40).map((x) =>
      `<li><a href="#enq-${ancre(x.ou)}">${esc(x.ou)}</a> : ${esc(x.quoi)}</li>`).join('')}${v.manque.length > 40 ? '<li>…</li>' : ''}</ul></details>` : ''}
    ${v.conseils.length ? `<ul class="enq-conseils">${v.conseils.map((x) => `<li>${esc(x.quoi)}</li>`).join('')}</ul>` : ''}
  </div>`;
}

function rendre() {
  const y = window.scrollY;
  const v = M.verifier(m);
  const corps = { territoire: sectionTerritoire, secteurs: sectionSecteurs, releves: sectionReleves, dossier: sectionDossier,
    pdv: sectionPdv, decision: sectionDecision, questions: sectionQuestions };
  $('#enquete').innerHTML = typo(`<div class="p-tete"><h2>Créer ma propre enquête</h2>
      <p>Le même jeu, sur un autre territoire protégé. Remplissez ce modèle, étape par étape : le jeu garde ses règles (les quatre zones,
        le corridor, les villages qu'une ligne vide), seul le contenu change. Chaque information porte sa source.</p>
      <p class="hint">Première version : l'enquête s'essaie ici, comme une équipe, et s'exporte en fichier. Elle reste dans ce navigateur :
        rien ne part sur Internet. Les séances en classe avec votre enquête viendront plus tard.</p>
      <div class="p-actions">
        <button class="btn" type="button" data-essayer ${v.pret ? '' : 'disabled aria-describedby="enq-etat"'}>${icone('oeil')} Essayer comme une équipe</button>
        <button class="btn btn--f" type="button" data-exporter>${icone('telecharger')} Exporter le fichier</button>
        <label class="btn btn--f enq-import">${icone('importer')} Importer un fichier<input type="file" accept=".json,application/json" data-importer hidden></label>
        ${etat.vider ? '<button class="btn btn--danger" type="button" data-vider="oui">Oui, tout effacer</button><button class="btn btn--f" type="button" data-vider="non">Annuler</button>'
          : '<button class="btn btn--f danger" type="button" data-vider="demander">Recommencer à vide</button>'}
      </div>
      <p class="hint enq-msg" id="enq-msg" role="status">${esc(etat.msg)}</p>
      ${panneauManque()}</div>
    <nav class="enq-nav" aria-label="Les parties de l'enquête">${SECTIONS.map(([k, t]) => `<a href="#enq-${k}">${esc(t)}</a>`).join('')}</nav>
    ${SECTIONS.map(([k, t]) => `<section class="p-sect enq-sect" id="enq-${k}"><div class="p-sect-h"><h3>${esc(t)}</h3></div>${corps[k]()}</section>`).join('')}`);
  window.scrollTo({ top: y });
}

/* ------------------------------------------------------------ les gestes */

const VIDES = {
  secteurs: () => M.nouveauSecteur(m),
  releves: () => ({ titre: '', texte: '', source: '', lieu: '', consigne: '', question: '' }),
  documents: () => ({ genre: '', titre: '', texte: '', source: '', utile: true, verdict: '' }),
  pointsDeVue: () => ({ qui: '', titre: '', texte: '', source: '', consigne: '', secteurs: [], question: '' })
};

let carteMinuterie = null;
document.addEventListener('input', (ev) => {
  const t = ev.target.closest('[data-f]');
  if (t) {
    const p = t.dataset.f;
    const v = t.type === 'checkbox' ? t.checked : t.tagName === 'SELECT' && /\.utile$/.test(p) ? t.value === 'oui' : t.value;
    poser(p, v);
    garder();
    $('#enq-etat').outerHTML = typo(panneauManque());
    const b = document.querySelector('[data-essayer]'); if (b) b.disabled = !M.verifier(m).pret;
    // la carte suit les secteurs (nom, village) ; les listes de secteurs (lieux, corridor, décision) suivent leur nom
    if (/^secteurs\./.test(p)) { clearTimeout(carteMinuterie); carteMinuterie = setTimeout(() => { const z = $('#enq-carte'); if (z) z.innerHTML = apercuCarte(); }, 250); }
    if (/^(secteurs\.\d+\.nom|ancestral\.nom|annee|decideur)$/.test(p)) { clearTimeout(minuterieRendu); minuterieRendu = setTimeout(rendreGarderFocus, 900); }
    return;
  }
  const l = ev.target.closest('[data-liste]');
  if (l) {
    const p = l.dataset.liste;
    const ordre = m.secteurs.map((s) => s.id);
    const avant = new Set(valeur(p) || []);
    if (l.checked) avant.add(l.value); else avant.delete(l.value);
    poser(p, ordre.filter((x) => avant.has(x)));   // dans l'ordre des secteurs
    garder();
    $('#enq-etat').outerHTML = typo(panneauManque());
    if (p === 'corridor') { const z = $('#enq-carte'); if (z) z.innerHTML = apercuCarte(); }
  }
});
let minuterieRendu = null;
function rendreGarderFocus() {
  const a = document.activeElement?.dataset?.f;
  const sel = a ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  rendre();
  if (a) { const t = document.querySelector(`[data-f="${CSS.escape(a)}"]`); if (t) { t.focus({ preventScroll: true }); try { t.setSelectionRange(...sel); } catch { /* vide */ } } }
}
// une case à cocher ou une liste déroulante ne passe pas toujours par « input »
document.addEventListener('change', (ev) => { if (ev.target.matches('select[data-f], input[type=checkbox]')) ev.target.dispatchEvent(new Event('input', { bubbles: true })); });

document.addEventListener('click', (ev) => {
  const aj = ev.target.closest('[data-ajouter]');
  if (aj) {
    const k = aj.dataset.ajouter;
    if (k === 'contexte') m.contexte.push('');
    else if (k === 'chrono') m.decision.chrono.push({ date: '', texte: '' });
    else m[k].push(VIDES[k]());
    garder(); rendre();
    return;
  }
  const rt = ev.target.closest('[data-retirer]');
  if (rt) {
    const [k, i] = rt.dataset.retirer.split('.');
    if (k === 'secteurs') M.retirerSecteur(m, m.secteurs[Number(i)].id); else m[k].splice(Number(i), 1);
    garder(); rendre();
    return;
  }
  if (ev.target.closest('[data-essayer]')) {
    try { localStorage.setItem(M.CLE_ENQUETE, JSON.stringify(m)); } catch { /* l'aperçu lira le dernier brouillon gardé */ }
    window.open('eleve.html?apercu=1&enquete=1', '_blank', 'noopener');
    return;
  }
  if (ev.target.closest('[data-exporter]')) {
    const nom = (m.titre || 'enquete').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'enquete';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(m, null, 1)], { type: 'application/json' }));
    a.download = `${nom}.enquete.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  const vd = ev.target.closest('[data-vider]');
  if (vd) {
    if (vd.dataset.vider === 'demander') etat.vider = true;
    else if (vd.dataset.vider === 'oui') { m = M.modeleVide(); etat.vider = false; etat.msg = 'Le modèle est vide.'; garder(); }
    else etat.vider = false;
    rendre();
  }
});

document.addEventListener('change', async (ev) => {
  const f = ev.target.closest('[data-importer]');
  if (!f || !f.files?.[0]) return;
  try {
    const lu = M.completerModele(JSON.parse(await f.files[0].text()));
    if (!lu) throw new Error('format');
    m = lu; etat.msg = 'Fichier importé : il remplace le brouillon.'; garder();
  } catch { etat.msg = 'Ce fichier n\'est pas une enquête « Où passe la ligne ? » (.json exporté depuis cette page).'; }
  rendre();
});

rendre();
