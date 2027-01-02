// eleve.js — la page des équipes : rejoindre une séance, puis jouer.
//
// L'élève ne voit que le jeu : aucune note de conception, aucune mesure, aucun
// lien au programme. Tout ce qui sert l'enseignant·e vit dans enseignant.html.
//
// Un seul Chromebook par équipe. L'état de l'équipe est enregistré à chaque
// geste (avec un court délai), ce qui permet deux choses : l'enseignant·e suit
// la classe en direct, et une équipe qui rafraîchit la page reprend où elle était.
//
// Ce fichier fait entrer l'équipe, dessine l'étape en cours et répond aux gestes.
// Le reste est rangé dans eleve/ :
//   etat.js       l'état partagé (la séance, la fiche de l'équipe, le contenu réglé)
//   ecrans.js     une fonction par étape, le gabarit de la page, l'écran de fin
//   questions.js  les questions écrites, « À rattraper », ce qui manque encore
//   annonces.js   gestes reconnus, « bravos », message de l'enseignant·e, lecteur d'écran
//   envoi.js      l'enregistrement de la fiche, et le voyant « Enregistré »

import * as donnees from './donnees.js';
import { $, esc, typo, messageErreur, validationEnFrancais, icone } from './outils.js';
import * as J from './jeu.js';
import * as Rg from './reglages.js';
import { NOMS_EQUIPES, EMOJIS_EQUIPES, texteRetour, retourDe, rejoindre, cheminSeance, cheminEquipe, normaliserCode, codeValide, expiration, CLE_APERCU } from './seance.js';
import { etat, ui, page, appliquerReglages, idx, avisActif, etapesVisibles, remettreUi, enEnquete } from './eleve/etat.js';
import { ECRANS, gabarit, rendreFin, objectifsQuete, VISAGES, carteChemin } from './eleve/ecrans.js';
import { MAX_REPONSE, rattrapage, questionsBravo, reponseManquante, quetesSecondaires } from './eleve/questions.js';
import { signalLu, relireAnnonces, dire, direEffet, sansBalises, fermerBravo, annoncer, bravosRecus, rendreSignal } from './eleve/annonces.js';
import { sauver, sauverTout, remettreEnvoi } from './eleve/envoi.js';
import { carteEntree, carteEtape, sautiller, calme } from './eleve/anime.js';
import { son, sceau, monterReglagesEffets, objetObtenu } from './eleve/effets.js';
import { sentier, miniCarte, collecte, comptes, romain, objetsSac } from './eleve/sentier.js';

validationEnFrancais();
monterReglagesEffets();   // « Sons et curseur », en haut de la page (sons coupés par défaut)

const CLE = 'forillon:equipe';

/* ------------------------------------------------------------ l'arrivée */

const params = new URLSearchParams(location.search);
const codeUrl = normaliserCode(params.get('code'));

async function demarrer() {
  if (params.get('apercu') === '1') return entrerApercu();
  if (donnees.mode === 'local') $('#mode-local').hidden = false;
  // L'équipe en cours est rangée sous l'identifiant de l'appareil : en mode
  // local, deux onglets (deux équipes) ne se marchent donc pas dessus.
  const moi = await donnees.attendreUtilisateur();
  let garde = null;
  try { if (moi) garde = JSON.parse(localStorage.getItem(`${CLE}:${moi.uid}`) || 'null'); } catch { /* vide */ }
  if (garde && (!codeUrl || codeUrl === garde.code)) {
    try {
      // une séance fermée ou effacée ne se reprend pas : l'appareil peut rejoindre la suivante
      const s = await donnees.lire(cheminSeance(garde.code));
      const fiche = s?.etat === 'ouverte' ? await donnees.lire(cheminEquipe(garde.code, garde.id)) : null;
      if (fiche && fiche.appareil === moi.uid) return entrer(garde.code, garde.id, fiche);
    } catch { /* on repasse par l'accueil */ }
  }
  accueil(codeUrl);
}

function accueil(prerempli = '', erreur = '', nomChoisi = '') {   // le nom choisi reste coché après une erreur
  document.body.dataset.ecran = 'accueil';
  $('#retour-accueil').hidden = false;   // une erreur de porte ? on revient à l'accueil du site
  $('#quitter').hidden = true;
  // l'écran titre (look RPG, Playtest 6) : le nom du jeu, la question ; puis « Nouvelle partie »
  const nQuetes = etat.c.etapes.filter((x) => x.id !== 'avis').length;
  $('#app').innerHTML = typo(`<section class="rejoindre scene">
    <div class="titre-jeu">
      <svg class="titre-jeu-d" viewBox="0 0 600 120" aria-hidden="true" focusable="false" preserveAspectRatio="none">
        <path d="M0,120 L0,62 Q80,50 160,58 Q260,44 340,64 Q430,78 520,96 L600,110 L600,120 Z"/>
        <path d="M40,64 l7,-16 l7,16 Z M70,60 l6,-14 l6,14 Z M120,58 l7,-16 l7,16 Z M210,54 l6,-14 l6,14 Z M300,60 l7,-16 l7,16 Z" class="titre-jeu-a"/></svg>
      <p class="titre-jeu-s">${etat.c.enquete ? '' : 'Forillon, 1970 · '}une enquête en ${nQuetes} quêtes</p>
      <p class="titre-jeu-t">Où passe la ligne ?</p>
      <p class="titre-jeu-q">${esc(etat.c.question)}</p>
    </div>
    <div class="scene-c">
      <h2>Nouvelle partie · rejoindre la séance</h2>
      <p class="hint" style="margin-top:6px">Un seul ordinateur par équipe. Pas de prénom, ni ici ni dans vos réponses :
        votre équipe porte le nom d'un animal de Forillon.</p>
      <form id="f-rejoindre" autocomplete="off" novalidate>
        <label class="champ champ-code"><span>Code de la séance (au tableau)</span>
          <input id="code" name="code" inputmode="text" maxlength="5" required
            value="${esc(prerempli)}" placeholder="K7P2M" aria-describedby="code-aide"></label>
        <p id="code-aide" class="avert">Les cinq caractères écrits au tableau.</p>
        <fieldset class="noms-equipe"><legend>Le nom de votre équipe</legend>
          <div class="noms-g">${NOMS_EQUIPES.map((n, i) => `<label class="nom-c">
            <input type="radio" name="nom" value="${esc(n)}" ${i === 0 ? 'required' : ''} ${n === nomChoisi ? 'checked' : ''}>
            <span><span class="nom-e" aria-hidden="true">${EMOJIS_EQUIPES[n] || ''}</span>${esc(n)}</span></label>`).join('')}</div>
        </fieldset>
        ${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}
        <div class="p-actions"><button class="btn" type="submit">Commencer →</button></div>
      </form>
    </div></section>`);
  $('#f-rejoindre').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const cd = normaliserCode(f.get('code'));
    const nom = f.get('nom');
    // les messages sont les nôtres, en français (novalidate : pas les bulles du navigateur)
    if (!codeValide(cd)) return accueil(cd, 'Ce code ne ressemble pas à celui du tableau : cinq caractères, sans O ni I.', nom);
    if (!nom) return accueil(cd, 'Choisissez le nom de votre équipe.');
    ev.target.querySelector('button').disabled = true;
    try {
      const r = await rejoindre(etat.c, cd, nom);
      const moi = await donnees.identite();
      try { localStorage.setItem(`${CLE}:${moi.uid}`, JSON.stringify({ code: cd, id: r.id })); } catch { /* vide */ }
      entrer(cd, r.id, r.etat);
      carteEntree(EMOJIS_EQUIPES[nom], nom);
    } catch (e) {
      accueil(cd, messageErreur(e, 'Impossible de rejoindre la séance pour le moment. Réessayez.'), nom);
    }
  });
  $('#code')?.addEventListener('input', (ev) => { ev.target.value = normaliserCode(ev.target.value); });
}

let arretSeance = () => {};
function entrer(cd, id, fiche) {
  Object.assign(etat, { code: cd, idEq: id, E: fiche });
  const { E } = etat;
  J.completerCompteurs(E, etat.c);   // une fiche d'avant n'a pas les nouveaux compteurs
  relireAnnonces();
  $('#etat-envoi').hidden = false;
  $('#retour-accueil').hidden = true;    // en jeu, pas de sortie par erreur : « Quitter la séance » demande confirmation
  $('#quitter').hidden = false;
  document.body.dataset.ecran = 'jeu';
  $('#app').innerHTML = gabarit();
  $('#equipe').textContent = `Équipe ${E.nom} · séance ${cd}`;
  arretSeance();
  arretSeance = donnees.ecouter(cheminSeance(cd), (s) => {
    etat.S = s;
    const bravos = JSON.stringify(s?.bravos?.[id] || {}), changes = bravos !== ui.bravos;
    ui.bravos = bravos;
    const rythme = JSON.stringify(s?.rythme || null), rythmeChange = rythme !== ui.rythme;
    ui.rythme = rythme;
    if (appliquerReglages(s?.config) || changes) rendre(); else { majMinutes(); if (rythmeChange) majPied(); }
    rendreSignal();
    bravosRecus();
  });
  rendre();
}

/**
 * Quitter la séance sur cet appareil (une autre séance commence, une séance terminée) : l'équipe reste dans la séance,
 * ses réponses aussi ; le même code et le même nom la retrouvent (rejoindre, seance.js).
 */
async function quitter() {
  if (etat.S?.etat === 'ouverte') sauverTout();   // une séance fermée ou effacée ne reçoit plus rien
  arretSeance(); arretSeance = () => {};
  try { const moi = await donnees.attendreUtilisateur(); if (moi) localStorage.removeItem(`${CLE}:${moi.uid}`); } catch { /* vide */ }
  Object.assign(etat, { code: null, idEq: null, E: null, S: null });
  remettreUi(); remettreEnvoi();
  history.replaceState(null, '', location.pathname);   // ?code= de l'ancienne séance : le rechargement ne doit plus y mener
  $('#etat-envoi').hidden = true; $('#equipe').textContent = ''; $('#prog').innerHTML = '';
  const z = $('#signal'); z.hidden = true; z.innerHTML = ''; document.body.classList.remove('avec-signal');
  fermerBravo();
  accueil();
  $('#code')?.focus();
}
document.addEventListener('click', (ev) => {
  if (ev.target.closest('#quitter')) { const d = $('#d-quitter'); d.returnValue = ''; return d.showModal(); }
  if (ev.target.closest('[data-quitter]')) return quitter();
});
$('#d-quitter').addEventListener('close', (ev) => { if (ev.target.returnValue === 'oui') quitter(); });

/**
 * L'aperçu de l'enseignant·e (eleve.html?apercu=1, ouvert depuis l'espace enseignant) : le jeu tel qu'une équipe le
 * voit, avec les réglages laissés dans le stockage du navigateur (ouvrirApercu, seance.js). Ni séance ni équipe :
 * rien n'est enregistré (envoi.js), et toutes les étapes s'ouvrent d'un clic dans la barre du haut.
 */
function entrerApercu() {
  let lu = null;
  try { lu = JSON.parse(localStorage.getItem(CLE_APERCU) || 'null'); } catch { /* vide : le jeu d'origine */ }
  etat.apercu = true;
  appliquerReglages(enEnquete ? null : lu?.config || null);   // une enquête créée : ses questions, sans les réglages de Forillon
  const E = J.nouvelEtat(etat.c, 'Aperçu', 'apercu');
  E.atteinte = etat.c.etapes.length - 1;
  const etape = Number(params.get('etape'));   // depuis le détail d'une équipe : l'étape où elle se trouve
  if (Number.isInteger(etape) && etape > 0 && etape < etat.c.etapes.length) E.etape = etape;
  Object.assign(etat, { code: null, idEq: 'apercu', E, S: { etat: 'ouverte', config: lu?.config || null, chrono: null } });
  $('#retour-accueil').hidden = true;
  document.body.dataset.ecran = 'jeu';
  $('#app').innerHTML = `<div class="apercu-bande" role="status"><p>${enEnquete
      ? `<b>Aperçu de votre enquête</b> : « ${esc(etat.c.enquete?.titre || '')} », le brouillon gardé dans ce navigateur. Rien n'est enregistré.`
      : '<b>Aperçu enseignant·e</b> : le jeu tel que les équipes le voient, avec vos réglages. Rien n\'est enregistré.'} Toutes les étapes sont ouvertes : touchez une case du sentier, en haut, pour y aller.</p>
      <button class="btn btn--f btn--s" type="button" data-fermer-apercu>${icone('croix')} Fermer l'aperçu</button></div>` + gabarit();
  $('#equipe').textContent = 'Aperçu enseignant·e';
  rendre();
}

/* ------------------------------------------------------------ le rendu */

/** Le bas du carnet : le journal de quête (objectifs de la quête en cours) et le sac (look RPG, Playtest 6). */
const optsCarnet = () => ({ defi: !etat.apercu, objectifs: objectifsQuete(etat.c, etat.E), quete: etat.c.etapes[etat.E.etape], onglet: ui.carnetOnglet,
  secondaires: quetesSecondaires(etat.c.etapes[etat.E.etape]?.id), faits: hautsFaits() });
/** Les hauts faits (Playtest 7) : les bravos de l'enseignant·e, puis les gestes reconnus ; seulement ceux obtenus. */
function hautsFaits() {
  const { c, E, S, idEq } = etat;
  return [...questionsBravo().map((q) => ({ nom: texteRetour(retourDe(S, idEq, q.id).k), court: `« ${q.eleve} »`, ens: true })),
    ...E.mentions.filter((id) => c.mentions[id]).map((id) => ({ nom: c.mentions[id].nom, court: c.mentions[id].court, neuf: ui.nouvelles.includes(id) }))];
}

/**
 * Jeanne parle comme dans un RPG (Playtest 6) : sa réplique s'écrit mot à mot. Un clic dans la boîte, ou « Tout
 * afficher », la montre d'un coup. Le lecteur d'écran a tout le texte tout de suite (les mots cachés ne sont qu'à
 * opacité nulle) ; rien ne s'écrit si l'appareil demande moins d'animations, ni à l'étape 5 (le ton y reste sobre).
 */
let guideMinuterie = null;
function finirGuide() {
  clearTimeout(guideMinuterie); clearInterval(guideMinuterie);
  const el = $('#guide-txt');
  el?.classList.remove('guide-ecrit');
  el?.querySelectorAll('.mot').forEach((m) => m.classList.add('vu'));
  const b = $('#guide-tout'); if (b) b.hidden = true;
}
function ecrireGuide(el, delai = 0) {
  finirGuide();
  const mots = [];
  const marcher = (n) => {
    for (const x of [...n.childNodes]) {
      if (x.nodeType === 3) {
        const f = document.createDocumentFragment();
        x.textContent.split(/(\s+)/).forEach((m) => {
          if (!m) return;
          if (/^\s+$/.test(m)) { f.append(m); return; }
          const sp = document.createElement('span'); sp.className = 'mot'; sp.textContent = m; mots.push(sp); f.append(sp);
        });
        x.replaceWith(f);
      } else if (x.nodeType === 1) marcher(x);
    }
  };
  marcher(el);
  if (!mots.length) return;
  el.classList.add('guide-ecrit');
  const b = $('#guide-tout'); if (b) b.hidden = false;
  let i = 0;
  guideMinuterie = setTimeout(() => {
    guideMinuterie = setInterval(() => { if (i < mots.length) mots[i++].classList.add('vu'); else finirGuide(); }, 45);
  }, delai);
}

/** L'épilogue (Playtest 7) : le chemin de l'équipe se redessine, un relevé à la fois ; d'un coup si l'appareil demande moins d'animations. */
let minuterieChemin = null;
function rejouerChemin() {
  const { c, E } = etat;
  const z = $('#chemin-rejoue'), t = $('#chemin-t');
  if (!z || !E) return;
  clearInterval(minuterieChemin);
  const n = E.releves.length;
  const montrer = (k) => {
    z.innerHTML = carteChemin(c, E, k);
    const r = c.releves[E.releves[k - 1]];
    if (t) t.textContent = k >= n ? `${n} relevé${n > 1 ? 's' : ''}, dans l'ordre où vous les avez trouvés.` : `Relevé ${E.releves[k - 1] + 1} : ${r?.t || ''}.`;
  };
  if (calme()) { montrer(n); return; }
  let k = 1;
  montrer(k);
  minuterieChemin = setInterval(() => { k += 1; montrer(k); if (k >= n) clearInterval(minuterieChemin); }, 900);
}

/** Le pion de l'équipe : son animal (dans l'aperçu de l'enseignant·e, un pion dessiné). */
const pion = () => (etat.apercu ? '' : EMOJIS_EQUIPES[etat.E.nom] || '');

/** Le sentier des étapes (l'allure d'un jeu de plateau : des cases, le pion sur la case en cours) et le libellé. */
function rendreProg() {
  const { c, E } = etat;
  const vis = etapesVisibles(), e = c.etapes[E.etape];
  $('#prog').innerHTML = `${sentier(c, vis, idx, E, pion())}
    <div class="prog-l"><span>Quête ${e.n} sur ${vis.length} · <b>${esc(e.t)}</b></span>
      <span>${E.etape < vis.length - 1 ? `Ensuite : ${esc(vis[E.etape + 1].t)}` : 'Dernière étape'}</span></div>`;
}

/**
 * Une question vient d'être répondue (ou vidée) : sa carte reçoit (ou perd) son tampon, son jeton sur le sentier
 * et sa case dans « Ce que vous avez rassemblé » suivent, sans redessiner l'écran (le curseur reste dans la case).
 */
function majQuestion(id) {
  const { c, E } = etat;
  const fait = J.repondu(E, id);
  document.querySelectorAll(`.qe:has([data-rep="${CSS.escape(id)}"])`).forEach((q) => {
    q.classList.toggle('qe--faite', fait); q.classList.toggle('qe--tamponne', fait);   // le tampon se pose une fois, à l'instant
  });
  rendreProg();
  const z = document.querySelector('#carnet .collecte');
  if (z) z.outerHTML = typo(collecte(c, E, ui.collecte, optsCarnet()));
  ui.collecte = comptes(c, E);
}

function rendre() {
  const { c, E } = etat;
  if (!E) return;
  if (E.fini && ((!ui.avisEnvoye && c.etapes[E.etape].id !== 'avis') || ui.voirFin)) { clearInterval(minuterieChemin); return rendreFin(); }
  const vis = etapesVisibles();
  const e = c.etapes[E.etape];
  // Nouvelle étape : en haut de la page, et le focus sur son titre (le clavier et le lecteur d'écran
  // repartent du début de l'étape, pas du bouton « Continuer » resté en bas).
  let focusTitre = false;
  const venue = ui.rendue;   // l'étape d'où vient le pion (la carte de la nouvelle étape le fait sauter de là)
  if (ui.rendue !== E.etape) {
    if (ui.rendue !== -1) { window.scrollTo({ top: 0 }); focusTitre = true; }
    ui.rendue = E.etape; ui.secteur = null; ui.povVoir = null;   // une nouvelle étape repart sans secteur choisi
    ui.secteurTouche = false; ui.secteurDecide = false; ui.choixOuvert = false;
  }
  ui.compNeuf = E.comps > ui.compVu; ui.compVu = E.comps;   // un point de vue qui vient d'arriver se signale, une fois
  const v = ECRANS[e.id]();
  ui.ecran = v.ecran || null;   // « La question du jeu » ou « Avant de commencer » : un écran à part, dans l'arrivée

  const emoji = pion();
  rendreProg();

  // garder le curseur dans la réponse en cours si l'écran est redessiné (réglages changés en direct)
  const actif = document.activeElement?.dataset?.rep
    ? { id: document.activeElement.dataset.rep, a: document.activeElement.selectionStart, b: document.activeElement.selectionEnd } : null;

  // « Prendre position » a deux moments (tracer, puis entendre les autres points de vue) : le second titre les nomme
  $('#titre').innerHTML = `<span class="quete-n" aria-hidden="true">Quête ${romain(e.n)}</span><span class="cache-visuel">Quête ${esc(e.n)} : </span>`
    + esc(v.titre || e.t) + (v.sousTitre ? ` <small class="titre-s">· ${esc(v.sousTitre)}</small>` : '');
  $('#bandeau-q').hidden = !!v.sansBandeau;   // l'écran « La question du jeu » la montre déjà, en grand
  majMinutes();
  // la réplique de Jeanne : elle ne se réécrit que si elle change (un geste qui ne change rien ne la relance pas)
  const replique = typo(v.guide), gt = $('#guide-txt');
  if (gt.dataset.brut !== replique) {
    gt.innerHTML = replique; gt.dataset.brut = replique;
    if (!calme() && e.id !== 'bilan') ecrireGuide(gt, focusTitre ? 1700 : 0); else finirGuide();
  }
  // son visage (Playtest 7) : il suit la réplique ; sérieux à l'étape 5
  const visage = VISAGES[v.visage] ? v.visage : e.id === 'bilan' ? 'serieuse' : 'calme';
  const portrait = $('#garde-portrait');
  if (portrait && portrait.dataset.v !== visage) { portrait.src = VISAGES[visage]; portrait.dataset.v = visage; }
  // répondre à Jeanne (Playtest 7) : ses deux réponses, sous sa réplique ; aucune n'est mauvaise
  const gc = $('#guide-choix');
  if (gc) {
    gc.hidden = !v.choix;
    gc.innerHTML = v.choix ? v.choix.options.map((o) => `<button type="button" class="guide-choix-b" data-choix="${esc(v.choix.etape)}:${esc(o.id)}">
      <span aria-hidden="true">▶</span> <span>${esc(o.t)}</span></button>`).join('') : '';
  }
  $('#scene').innerHTML = typo((e.id === 'avis' ? '' : rattrapage()) + v.h);
  // la carte d'une nouvelle étape rappelle la question du jeu (Playtest 2 : la répéter tout au long du parcours)
  if (focusTitre) {
    $('#titre').focus({ preventScroll: true });
    // le pion saute de la case d'où vient l'équipe à la nouvelle, sur la presqu'île
    const pos = (i) => vis.findIndex((x) => idx(x.id) === i);
    const de = pos(venue);
    carteEtape(e.n, e.t, ['debrief', 'avis'].includes(e.id) ? '' : c.question,
      miniCarte(c, vis.length, de >= 0 ? de : null, pos(E.etape), emoji),
      e.id === 'bilan' ? `Ce qui est arrivé en ${c.textes?.annee || '1970'}. Prenez votre temps.` : '');
  }
  else if (actif) {
    const t = document.querySelector(`[data-rep="${CSS.escape(actif.id)}"]`);
    if (t) { t.focus(); try { t.setSelectionRange(actif.a, actif.b); } catch { /* vide */ } }
  }
  // Les gestes reconnus : le « Bravo » les annonce en jouant ; la liste entière attend le retour sur la démarche.
  // Les bravos de l'enseignant·e y figurent aussi, avec la question qu'ils saluent.
  const bravos = e.id === 'debrief' ? questionsBravo() : [];
  const mentions = e.id !== 'debrief' ? '' : `<div class="bloc"><h3>Ce que vous avez fait de bien</h3>
    ${E.mentions.length || bravos.length ? `<div class="mentions">${bravos.map((q) => `<div class="mention mention--ens">
      <span class="mention-i" aria-hidden="true">✦</span><span><b>${esc(texteRetour(retourDe(etat.S, etat.idEq, q.id).k))}</b><span>« ${esc(q.eleve)} »</span></span></div>`).join('')}${
      E.mentions.map((id) => `<div class="mention${ui.nouvelles.includes(id) ? ' mention--neuve' : ''}"
      title="${esc(c.mentions[id].q)}"><span class="mention-i" aria-hidden="true">✦</span>
      <span><b>${esc(c.mentions[id].nom)}</b><span>${esc(c.mentions[id].court)}</span></span></div>`).join('')}</div>`
      : '<p class="hint">Aucun cette fois-ci : ils viennent en faisant, pas en réussissant.</p>'}</div>`;
  // ce que l'équipe a rassemblé (des cases qui se remplissent), au bas du carnet, des relevés au retour sur la démarche
  const blocs = [...(v.carnet || []).map((b) => b.brut ?? `<div class="bloc"><h3>${esc(b.t)}</h3>${b.h}</div>`), mentions];
  if (blocs.some((b) => b.trim()) && ['marche', 'dossier', 'trace', 'debrief'].includes(e.id)) {
    blocs.push(collecte(c, E, ui.collecte, optsCarnet()));
  }
  // « Objet obtenu » (look RPG, Playtest 6) : ce qui vient d'entrer dans le sac, dit une fois. Jamais à l'étape 5 (le
  // ton y reste sobre), ni pour le sceau (il a déjà son moment), ni à l'arrivée dans une étape.
  if (ui.collecte && e.id !== 'bilan' && !focusTitre) {
    const neufs = objetsSac(c, E, ui.collecte).filter((o) => o.neuf && o.k !== 'sceau');
    if (neufs.length) objetObtenu(neufs[neufs.length - 1].nom);
  }
  ui.collecte = comptes(c, E);
  ui.jetonNeuf = null;   // le jeton du relevé qu'on vient d'ouvrir s'est retourné une fois
  ui.pose = null;        // la zone posée à l'instant a balayé son secteur une fois
  ui.jaugesAvant = null; // les jauges ont dit une fois ce qui monte ou baisse
  ui.tamponNeuf = null;  // le tampon de la réaction s'est posé une fois
  $('#carnet').innerHTML = typo(blocs.join(''));
  $('#carnet').hidden = !$('#carnet').innerHTML.trim();
  $('#corps').classList.toggle('seul', $('#carnet').hidden);
  majPied(v);
  $('#retour').hidden = E.etape === 0;
  annoncer(ui.nouvelles);
  ui.nouvelles = [];
}

/**
 * Avancer ensemble : le prochain « Continuer » changerait d'étape, au-delà de celle que l'enseignant·e a ouverte.
 * Ce qui se fait dans l'étape (juger les documents, lire le point de vue suivant) reste possible.
 */
function retenue() {
  const { c, E, S } = etat;
  const r = S?.rythme;
  if (!r || etat.apercu || !E || E.fini || S.etat === 'fermee') return false;
  const e = c.etapes[E.etape];
  // ce qui se fait dans l'étape reste possible : juger les documents, arrêter la ligne (puis entendre les points de vue)
  if (e.id === 'avis' || (e.id === 'dossier' && !E.juge) || (e.id === 'trace' && !J.ligneArretee(E))) return false;
  if (e.id === 'arrivee' && ECRANS.arrivee().ecran) return false;   // « La question du jeu » et l'avant font partie de l'arrivée
  return E.etape >= r.etape;
}

/**
 * Le temps qui reste à l'étape : discret, jamais bloquant ; ocre une fois le temps prévu dépassé. Caché par défaut
 * (un compte à rebours stresse les élèves : retours des enseignant·es) ; « En pause » se montre toujours.
 */
function majMinutes() {
  const { c, E, S } = etat;
  const z = $('#minutes');
  if (!z || !E || E.fini) return;
  const e = c.etapes[E.etape];
  const pause = !!S?.chrono?.pause;
  const b = $('#temps-i');
  // le temps se montre quand l'enseignant·e l'impose : réglage « Montrer le temps », ou « Avancer ensemble » coché
  // (retour d'essai, 22 déc. 2026 : si le temps est imposé, les équipes doivent le voir)
  const montrer = c.tempsEquipes || !!S?.rythme;
  if (e.id === 'avis' || (!montrer && !pause)) { z.textContent = ''; if (b) b.parentElement.hidden = true; return; }
  if (b) b.parentElement.hidden = !montrer;
  const reste = Rg.resteEtape(c, E, S?.chrono);
  z.textContent = pause ? 'En pause'
    : reste <= 0 ? 'Temps prévu dépassé'
      : reste < 60000 ? 'Moins d\'une minute'
        : `Il reste environ ${Math.ceil(reste / 60000)} min`;
  z.toggleAttribute('data-depasse', !pause && reste <= 0);
  z.title = `Temps prévu pour cette étape : ${e.min} min`;
  // la barre du temps qui reste, qui se vide (comme le compte à rebours d'un Kahoot, sans pression de score)
  if (b && montrer) {
    const part = Math.max(0, Math.min(1, reste / (e.min * 60000 || 1)));
    b.style.width = `${Math.round(part * 100)}%`;
    b.parentElement.dataset.niveau = reste <= 0 ? 'fini' : part < 0.2 ? 'bas' : '';
  }
}
setInterval(majMinutes, 10000);

function majPied(v) {
  const bt = $('#suivant');
  if (!bt || !etat.E) return;          // écran de fin : il n'y a plus de pied
  v ||= ECRANS[etat.c.etapes[etat.E.etape].id]();
  bt.textContent = v.btn + (v.fleche === false ? '' : ' →');
  const bloque = bt.disabled, attend = v.peut && retenue();
  bt.disabled = !v.peut || attend;
  if (bloque && !bt.disabled) sautiller(bt);   // la réponse est là, ou l'étape s'ouvre : « Continuer » le signale
  if (attend !== ui.attend) {                    // l'attente, et sa fin, dites au lecteur d'écran (une fois)
    if (attend) dire('En attente de votre enseignant·e.'); else if (ui.attend) dire('L\'étape suivante est ouverte.');
    ui.attend = attend;
    attendre(!!attend);                            // le journal retire ce temps du « temps sans geste »
  }
  // Une réponse requise manque : la phrase sous le bouton devient un lien qui y mène.
  const manque = !v.peut && v.hint && v.lien !== false && reponseManquante();
  $('.pied')?.classList.toggle('pied--attend', !!attend);
  $('#hint').innerHTML = attend ? '<span class="attend">En attente de votre enseignant·e : c\'est fait, elle ou il ouvrira l\'étape suivante.</span>'
    : v.versPov && v.hint ? `<button type="button" class="lien lien-manque" data-vers-pov>${esc(v.hint)}</button>`
    : manque ? `<button type="button" class="lien lien-manque" data-aller="${esc(manque.id)}">${esc(v.hint)}</button>`
      : esc(v.hint || '');
}

Object.assign(page, { rendre, majPied });

/* ------------------------------------------------------------ les gestes */

function apres(nouvelles = []) { ui.nouvelles.push(...nouvelles); sauver(); rendre(); }

/* ------------------------------------------------------------ le journal (des nombres, pour l'enseignant·e) */
// Rien ne s'affiche chez l'équipe ; rien n'est compté dans l'aperçu de l'enseignant·e. Voir nouveauxCompteurs (jeu.js).

const etapeIci = () => etat.c.etapes[etat.E.etape].id;
// ni l'aperçu, ni après la fin de partie, ni « Ton avis » (individuel, hors du jeu)
const journal = () => (etat.E && !etat.apercu && !etat.E.fini && etapeIci() !== 'avis' ? etat.E.compteurs : null);
// la case du journal : l'étape, ou « avant » pour la question du jeu et les deux questions du début (leur temps est
// compté à part : l'arrivée garde son temps prévu)
const caseIci = () => (ui.ecran ? 'avant' : etapeIci());

/** Le premier geste dans une étape (un relevé, un secteur, une case, un document…) : combien de temps après y être entré. */
function premierGeste() {
  const k = journal();
  if (!k) return;
  const id = caseIci();
  if (k.premiere[id] == null) { k.premiere[id] = Math.max(0, Date.now() - (etat.E.entree || Date.now())); sauver(); }
}

/** Quitter une étape : ses réponses écrites sont « envoyées » ; les réécrire ensuite compte comme une révision. */
function marquerEnvoyees() {
  const k = journal();
  if (!k) return;
  const { c, E } = etat;
  const ids = [...Rg.questionsVisibles(c, E, etapeIci()).map((q) => q.id),
    ...(etapeIci() === 'arrivee' ? J.questionsAvantApres(c).map((q, i) => J.idAvant(i)) : [])];
  const neuves = ids.filter((id) => J.repondu(E, id) && !k.envoyees.includes(id));
  if (neuves.length) k.envoyees = [...k.envoyees, ...neuves];
}

// Le temps sans aucun geste : un écart de plus de 2 min entre deux gestes s'ajoute à l'étape (une discussion orale
// y ressemble aussi : c'est un repère, pas un jugement). La pause de l'enseignant·e et l'attente de son signal sont
// retirées de l'écart (seulement elles : le reste compte).
const INACTIF = 120000;
let dernierGeste = Date.now();
const attente = { depuis: null, cumul: 0 };   // l'attente du signal (Avancer ensemble) depuis le dernier geste
function attendre(oui, t = Date.now()) {
  if (oui && attente.depuis == null) attente.depuis = t;
  if (!oui && attente.depuis != null) { attente.cumul += Math.max(0, t - Math.max(attente.depuis, dernierGeste)); attente.depuis = null; }
}
function geste() {
  const k = journal(), t = Date.now();
  const enAttente = attente.cumul + (attente.depuis != null ? Math.max(0, t - Math.max(attente.depuis, dernierGeste)) : 0);
  const ecart = t - dernierGeste - Rg.enPause(etat.S?.chrono, dernierGeste, t) - enAttente;
  if (k && ecart >= INACTIF) {
    const id = caseIci();
    k.inactif = { ...k.inactif, [id]: (k.inactif[id] || 0) + ecart };
    k.inactifN += 1;
    sauver();
  }
  dernierGeste = t; attente.cumul = 0;
}
for (const t of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) document.addEventListener(t, geste, { capture: true, passive: true });

// « Suivant » touché alors que l'étape n'est pas finie (un bouton désactivé ne reçoit pas de clic, mais reçoit le
// pointeur) ; l'attente du signal de l'enseignant·e ne compte pas.
document.addEventListener('pointerdown', (ev) => {
  const bt = ev.target.closest?.('#suivant'), k = journal();
  if (!bt || !bt.disabled || !k || ui.attend) return;
  const id = caseIci();
  k.blocages = { ...k.blocages, [id]: (k.blocages[id] || 0) + 1 };
  sauver();
}, true);

// les bulles d'aide (aide.js) : vues, « ? » touché, « Arrêter l'aide »
document.addEventListener('forillon:aide', (ev) => {
  const k = journal(), t = ev.detail?.type;
  if (!k || !['vues', 'guide', 'arret'].includes(t)) return;
  k.bulles = { ...k.bulles, [t]: (k.bulles[t] || 0) + 1 };
  sauver();
});

// une réponse réécrite après avoir quitté son étape (« change » : à la sortie de la case, si le texte a changé)
document.addEventListener('change', (ev) => {
  const t = ev.target.closest?.('[data-rep]'), k = journal();
  if (!t || !k || !k.envoyees.includes(t.dataset.rep)) return;
  k.revisions = { ...k.revisions, [t.dataset.rep]: (k.revisions[t.dataset.rep] || 0) + 1 };
  sauver();
});

document.addEventListener('input', (ev) => {
  // le cadenas des archives (Playtest 5) : un chiffre tapé dans une roue ; on passe à la suivante
  const ch = ev.target.closest('[data-chiffre]');
  if (ch && ui.cadenas) {
    const [g, d] = ch.dataset.chiffre.split(':').map(Number);
    const v = (ch.value.match(/\d/g) || []).pop() ?? ui.cadenas[g][d];
    ch.value = v;
    ui.cadenas[g] = ui.cadenas[g].slice(0, d) + v + ui.cadenas[g].slice(d + 1);
    if (ui.cadenasOk) ui.cadenasOk[g] = false;
    const roues = [...document.querySelectorAll('[data-chiffre]')];
    roues[roues.indexOf(ch) + 1]?.focus();
    return;
  }
  const t = ev.target.closest('[data-rep]');
  if (t && etat.E) {
    premierGeste();
    const apresAvant = J.apresFait(etat.c, etat.E), avant = J.repondu(etat.E, t.dataset.rep);
    etat.E.reponses[t.dataset.rep] = t.value.slice(0, MAX_REPONSE);
    if (J.repondu(etat.E, t.dataset.rep) !== avant) majQuestion(t.dataset.rep);   // le tampon, le jeton, la case
    // les deux questions de la fin, tout juste répondues : « Ce que vous pensiez au début » s'ouvre à la relecture
    if (/^AP\d$/.test(t.dataset.rep) && J.apresFait(etat.c, etat.E) !== apresAvant) { sauver(); return rendre(); }
    const k = document.querySelector(`[data-compte="${CSS.escape(t.dataset.rep)}"]`);
    if (k) k.textContent = `${t.value.length} / ${MAX_REPONSE}`;
    sauver(); majPied(); return;
  }
  const a = ev.target.closest('[data-avis-t]');
  if (a) ui.avis[a.dataset.avisT] = a.value;
});

document.addEventListener('click', async (ev) => {
  const { c, E, S, code } = etat;
  if (!E) return;
  // le journal : un geste dans l'étape (la scène ou le carnet ; pas la barre du bas), l'aide « Où chercher »
  if (ev.target.closest('#scene :is(button, textarea, summary, [data-sect], [data-releve], [data-reperer]), #carnet :is(button, textarea, summary)')) premierGeste();
  if (ev.target.closest('.lien-ou') && journal()) E.compteurs.aideOu += 1;
  if (ev.target.closest('[data-fermer-bravo]')) return fermerBravo();
  // fermer l'onglet de l'aperçu ; si le navigateur refuse, revenir à l'espace enseignant
  if (ev.target.closest('[data-fermer-apercu]')) { window.close(); setTimeout(() => { location.href = enEnquete ? 'enquete.html' : 'enseignant.html'; }, 300); return; }
  if (ev.target.closest('[data-imprimer-fin]')) return window.print();
  // le questionnaire allumé : après les avis, l'épilogue de l'équipe reste à voir (Playtest 7)
  if (ev.target.closest('[data-voir-fin]')) { ui.voirFin = true; window.scrollTo({ top: 0 }); return rendre(); }
  // l'épilogue (Playtest 7) : le carnet seul, sur une page ; le chemin de l'équipe, rejoué relevé par relevé
  if (ev.target.closest('[data-imprimer-carnet]')) {
    document.body.classList.add('imp-carnet');
    window.addEventListener('afterprint', () => document.body.classList.remove('imp-carnet'), { once: true });
    window.print();
    setTimeout(() => document.body.classList.remove('imp-carnet'), 1500);   // sans « afterprint » (certains navigateurs)
    return;
  }
  if (ev.target.closest('[data-rejouer]')) return rejouerChemin();
  if (ev.target.closest('[data-quitter-demander]')) { const d = $('#d-quitter'); d.returnValue = ''; return d.showModal(); }
  const al = ev.target.closest('[data-aller]');
  if (al) {
    if (journal()) { E.compteurs.aideManque += 1; sauver(); }
    const t = document.querySelector(`[data-rep="${CSS.escape(al.dataset.aller)}"]`);
    if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.focus({ preventScroll: true }); }
    return;
  }
  // un encadré du tracé ouvert ou replié à la main le reste quand l'écran se redessine (le clic précède le basculement)
  const enc = ev.target.closest('details[data-encadre] > summary')?.parentElement;
  if (enc) ui.encadres[enc.dataset.encadre] = !enc.open;
  // la phrase sous le bouton, aux points de vue : elle mène au bouton du point de vue suivant
  if (ev.target.closest('[data-vers-pov]')) {
    // une réaction attendue d'abord (Playtest 5) : la phrase mène à ses boutons
    const b = document.querySelector('.reaction [data-reaction][aria-pressed="false"], .reaction [data-raison]') || document.querySelector('[data-pov-suivant]');
    if (b) { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.focus({ preventScroll: true }); }
    return;
  }
  const fs = ev.target.closest('[data-fermer-signal]');
  if (fs) { signalLu(Number(fs.dataset.fermerSignal)); return rendreSignal(); }
  if (ev.target.closest('[data-vers-debrief]')) {
    signalLu(S?.signal?.t || Date.now());
    marquerEnvoyees();
    J.allerA(c, E, idx('debrief'));
    rendreSignal(); sauverTout(); return rendre();
  }
  const av = ev.target.closest('[data-avis]');
  if (av && !ui.avisEnvoye) { ui.avis[av.dataset.avis] = av.dataset.val; return rendre(); }
  // « Ton avis » est facultatif : chaque élève peut passer sans rien envoyer (retour d'essai, 22 déc. 2026)
  if (ev.target.closest('[data-avis-passer]') && !ui.avisEnvoye) {
    ui.avis = {}; ui.avisEnvoye = true; ui.avisPasse = true;
    if (!E.fini) { E.fini = true; J.allerA(c, E, E.etape); sauverTout(); }
    return rendre();
  }

  const et = ev.target.closest('[data-etape]');
  if (et && !et.disabled) {
    const i = Number(et.dataset.etape);
    if (i !== E.etape && i <= E.atteinte) { E.compteurs.sauts += 1; marquerEnvoyees(); J.allerA(c, E, i); sauverTout(); }
    return rendre();
  }
  // Répondre à Jeanne (Playtest 7) : le choix est gardé (un code) ; il range les relevés ou le dossier, ou ouvre un
  // secteur. Le focus va à sa réplique : les boutons disparaissent.
  const chx = ev.target.closest('[data-choix]');
  if (chx) {
    const [et, id] = chx.dataset.choix.split(':');
    if (!J.choisir(c, E, et, id)) return;
    const opt = J.optionChoisie(c, E, et);
    if (opt.secteur) { ui.secteur = opt.secteur; ui.choixOuvert = true; }
    premierGeste();   // répondre à Jeanne est le premier geste de l'étape (plan de mesure, 3 janv. 2027)
    apres();
    $('#guide-txt')?.focus({ preventScroll: true });   // le focus lit sa réplique (une seule fois)
    return;
  }
  // Étape 2 : un relevé choisi dans la liste (ou son jeton sur la carte) s'ouvre à droite ; il compte comme fait quand
  // l'équipe a repéré son lieu sur la carte (retours d'essai, 21 et 22 déc. 2026 : une tâche par relevé)
  const rl = ev.target.closest('[data-releve]');
  if (rl) {
    const i = Number(rl.dataset.releve);
    const r = c.releves[i];
    ui.releveVu = i; ui.rate = null;   // le carnet montre CE relevé, même déjà repéré
    if (!r.lieu && !E.releves.includes(i)) { ui.jetonNeuf = i; return apres(J.ouvrirReleve(c, E, i)); }   // sans lieu à repérer
    dire(`Relevé ${i + 1}, ${r.t} : ${r.x}${!E.releves.includes(i) && r.lieu ? ` Votre tâche : ${r.lieu.consigne}` : ''}`);
    rendre();
    if (ev.detail === 0) document.querySelector('#carnet .releve-c')?.focus?.();
    return;
  }
  const rp = ev.target.closest('[data-reperer]');
  if (rp) {
    const i = ui.releveVu, r = c.releves[i];
    if (etapeIci() !== 'marche' || i == null || !r?.lieu || E.releves.includes(i)) return;
    if (r.lieu.cibles.includes(rp.dataset.reperer)) {
      ui.jetonNeuf = i; ui.rate = null;   // trouvé : le jeton se pose et se retourne, le pion y saute, la brume se lève
      const nouvelles = J.ouvrirReleve(c, E, i);
      son('trouve');
      const reste = c.releves.length - E.releves.length;
      dire(`Trouvé ! ${reste ? 'La brume se lève sur ce lieu.' : 'La brume se lève sur tout le territoire.'} Le relevé ${i + 1} est posé sur la carte. ${reste ? `Encore ${reste}.` : 'Les six sont faits.'}`);
      return apres(nouvelles);
    }
    ui.essais[i] = (ui.essais[i] || 0) + 1; ui.rate = i;
    if (journal()) { E.compteurs.reperesRates = (E.compteurs.reperesRates || 0) + 1; sauver(); }   // le journal : un essai raté
    dire(`Pas là. ${ui.essais[i] >= 2 ? `Indice : ${r.lieu.indice}` : 'Relisez la tâche, et regardez la flèche du nord.'}`);
    return rendre();
  }
  const doc = ev.target.closest('[data-doc]');
  if (doc) { J.basculerDoc(E, doc.dataset.doc); return apres(); }
  if (ev.target.closest('[data-gespeg]')) return apres(J.basculerGespeg(E));
  // la carte : on touche un secteur, puis on choisit sa zone (Playtest 2 : le secteur d'abord, plus de rangée d'outils)
  const sect = ev.target.closest('[data-sect]');
  if (sect) {
    // au tracé, un secteur touché par l'équipe puis laissé sans zone pour un autre : une hésitation (le journal)
    if (etapeIci() === 'trace' && !J.ligneArretee(E) && ui.secteur && ui.secteurTouche && !ui.secteurDecide && !J.decide(E, ui.secteur)
      && ui.secteur !== sect.dataset.sect && journal()) {
      E.compteurs.sansZone += 1; sauver();
    }
    ui.secteur = sect.dataset.sect; ui.secteurTouche = true; ui.secteurDecide = false;
    const s = c.secteurs.find((x) => x.id === ui.secteur);
    dire(`${s.nom} choisi. ${J.decide(E, s.id) ? `Zone actuelle : ${J.nomZone(c, E.zones[s.id])}.` : 'Pas encore décidé.'} Choisissez sa zone.`);
    rendre();
    // la carte, le panneau et la question (à droite) d'un seul regard : si la carte dépasse le bas de l'écran,
    // on la remonte sous la barre du haut (Playtest 2 : l'équipe ne doit pas défiler sans cesse)
    const g = document.querySelector('.trace-g'), pied = document.querySelector('.pied');
    if (g && pied && g.getBoundingClientRect().bottom > pied.getBoundingClientRect().top) g.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // au clavier, le focus passe aux choix de zone
    if (ev.detail === 0) document.querySelector('.choix-z[aria-pressed="true"], .choix-z')?.focus({ preventScroll: true });
    return;
  }
  const zone = ev.target.closest('[data-zone]');
  if (zone && ui.secteur) {
    const premier = !J.decide(E, ui.secteur);
    const avantZone = { id: ui.secteur, avant: E.zones[ui.secteur], etaitDecide: !premier };
    const jaugesAvant = J.jauges(c, E);
    const r = J.peindre(c, E, ui.secteur, zone.dataset.zone);
    // la zone balaie son secteur ; les jauges disent ce qui monte ou baisse
    if (r) { ui.effet = r.effet; ui.pose = avantZone; ui.jaugesAvant = jaugesAvant; son('zone'); direEffet(r.effet); }
    // au tracé, un secteur tout juste décidé : on passe au suivant à décider (et on le dit)
    const suivant = r && premier && c.etapes[E.etape].id === 'trace' ? J.aDecider(c, E)[0] : null;
    ui.secteurDecide = true;
    if (suivant) { ui.secteur = suivant.id; ui.secteurTouche = false; }   // proposé par le jeu, pas touché par l'équipe
    apres(r ? r.nouvelles : []);
    if (suivant) setTimeout(() => dire(`Secteur suivant à décider : ${suivant.nom}.`), 900);
    (document.querySelector('.choix-z[aria-pressed="true"]') || document.querySelector('.choix-z'))?.focus({ preventScroll: true });
    return;
  }
  // « Entendre le point de vue suivant » : son propre bouton, à côté du point de vue (retours d'essai, 21 et 22 déc. 2026 :
  // le bouton du bas, qui sert aussi à changer d'étape, mêlait les deux)
  // Jeanne : un clic dans sa boîte (ou « Tout afficher ») montre toute sa réplique (look RPG, Playtest 6)
  if (ev.target.closest('.guide')) finirGuide();
  // le bas du carnet : le journal de quête ou le sac (seul ce bloc se redessine ; le focus reste sur l'onglet)
  const og = ev.target.closest('[data-carnet-onglet]');
  if (og) {
    ui.carnetOnglet = og.dataset.carnetOnglet;
    const z = document.querySelector('#carnet .collecte');
    if (z) z.outerHTML = typo(collecte(c, E, ui.collecte, optsCarnet()));
    document.querySelector(`[data-carnet-onglet="${ui.carnetOnglet}"]`)?.focus({ preventScroll: true });
    return;
  }
  // Le cadenas des archives (Playtest 5), avant l'étape 5 : des roues, « Essayer d'ouvrir », « Ouvrir sans le code »
  const roue = ev.target.closest('[data-roue]');
  if (roue && ui.cadenas) {
    const [g, d] = roue.dataset.roue.split(':').map(Number);
    const v = (Number(ui.cadenas[g][d]) + Number(roue.dataset.sens) + 10) % 10;
    ui.cadenas[g] = ui.cadenas[g].slice(0, d) + v + ui.cadenas[g].slice(d + 1);
    if (ui.cadenasOk) ui.cadenasOk[g] = false;
    const ip = document.querySelector(`[data-chiffre="${g}:${d}"]`);
    if (ip) ip.value = String(v);
    document.querySelector(`[data-chiffre="${g}:${d}"]`)?.closest('.cad-g')?.classList.remove('cad-g--ok');
    return;
  }
  if (ev.target.closest('[data-cad-essayer], [data-cad-sans]') && etapeIci() === 'bilan' && c.cadenas && !E.compteurs.cadenasOuvert) {
    premierGeste();
    const G = c.cadenas.groupes;
    const sansCode = !!ev.target.closest('[data-cad-sans]');
    if (!sansCode) {
      ui.cadenasOk = G.map((x, i) => ui.cadenas?.[i] === String(x.code));
      ui.cadenasEssais = (ui.cadenasEssais || 0) + 1;
    }
    if (sansCode || ui.cadenasOk.every(Boolean)) {
      E.compteurs.cadenasOuvert = sansCode ? 'sans' : 'code';
      ui.cadenasOuvre = true;
      son('trouve');
      dire(sansCode ? 'Les archives s\'ouvrent. Voici ce qui est arrivé en 1970.' : 'Le code est juste ! Les archives s\'ouvrent. Voici ce qui est arrivé en 1970.');
      sauver(); rendre();
      // la boîte s'ouvre, puis l'étape 5 apparaît (tout de suite si l'appareil demande moins d'animations)
      setTimeout(() => { ui.cadenasOuvre = false; rendre(); window.scrollTo({ top: 0 }); $('#titre').focus({ preventScroll: true }); }, calme() ? 0 : 1500);
      return;
    }
    if (journal()) E.compteurs.cadenasRates = (E.compteurs.cadenasRates || 0) + 1;   // le journal : un essai raté
    const justes = ui.cadenasOk.filter(Boolean).length;
    dire(`Pas encore : ${justes} code${justes > 1 ? 's' : ''} sur ${G.length} juste${justes > 1 ? 's' : ''}. Regardez « Où chercher » sous chaque code.`);
    ui.cadenasSecoue = true;
    sauver(); rendre();
    ui.cadenasSecoue = false;
    return;
  }

  // Points de vue piochés (Playtest 5) : on change notre tracé, ou on garde notre ligne, et pourquoi (un mot)
  const rc = ev.target.closest('[data-reaction], [data-raison]');
  if (rc && etapeIci() === 'trace' && E.comps > 0) {
    const i = E.comps - 1;
    const avant = J.reagi(E, i);
    const x = { ...(E.compteurs.reactions[i] || {}) };
    if (rc.dataset.reaction) x.r = rc.dataset.reaction; else x.p = rc.dataset.raison;
    E.compteurs.reactions = { ...E.compteurs.reactions, [i]: x };
    if (!avant && J.reagi(E, i)) {
      ui.tamponNeuf = i;   // le tampon se pose sur la carte jouée, une fois
      son('zone');
      dire(`Réaction notée : ${x.r === 'change' ? 'on change notre tracé' : 'on garde notre ligne'}. ${E.comps < c.complications.length ? 'Piochez la carte suivante.' : 'Les quatre cartes sont jouées.'}`);
    }
    sauver();
    rendre();
    document.querySelector(`.reaction [data-${rc.dataset.reaction ? 'reaction' : 'raison'}="${rc.dataset.reaction || rc.dataset.raison}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (ev.target.closest('[data-pov-suivant]')) {
    if (etapeIci() !== 'trace' || !J.ligneArretee(E) || E.comps >= c.complications.length) return;
    if (E.comps > 0 && !J.reagi(E, E.comps - 1)) return;   // la réaction d'abord
    premierGeste();   // entendre un point de vue est un geste de l'étape
    E.comps += 1; ui.povVoir = null; ui.effet = null; ui.secteur = null;
    son('carte');   // la carte du point de vue se retourne (le son, si l'équipe l'a allumé)
    const x = c.complications[E.comps - 1];
    dire(`Point de vue ${E.comps} sur ${c.complications.length}, ${x.t} : ${sansBalises(x.x)} ${sansBalises(x.quoi)}`);
    apres();
    // le point de vue arrive à droite, en haut du carnet : on le montre
    document.querySelector('#carnet .comp')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  const pov = ev.target.closest('[data-pov]');
  if (pov) {
    const affiche = Math.min(ui.povVoir ?? E.comps - 1, E.comps - 1);
    ui.povVoir = Number(pov.dataset.pov); ui.compNeuf = false;
    if (journal() && ui.povVoir !== affiche) { E.compteurs.povRelus += 1; sauver(); }   // un autre point de vue, relu
    rendre();
    const x = c.complications[ui.povVoir];
    if (x) dire(`Point de vue ${ui.povVoir + 1} : ${x.t}. ${sansBalises(x.x)}`);
    document.querySelector(`.pov-b[data-pov="${ui.povVoir}"]`)?.focus({ preventScroll: true });
    return;
  }
  // un clic dans le vide sur une carte, pendant la partie seulement (pas à l'épilogue, pas dans l'aperçu)
  if (ev.target.closest('.carte')) { const k = journal(); if (k) { k.clicsVides += 1; sauver(); } return; }

  if (ev.target.closest('#retour')) {
    if (E.etape > 0) { E.compteurs.retours += 1; marquerEnvoyees(); J.allerA(c, E, E.etape - 1); sauverTout(); }
    return rendre();
  }

  if (ev.target.closest('#suivant')) {
    const e = c.etapes[E.etape];
    // « La question du jeu » lue, puis les deux questions du début : l'écran suivant, comme une nouvelle étape
    const ecran = e.id === 'arrivee' ? ECRANS.arrivee() : null;
    if (ecran?.ecran) {
      if (!ecran.peut) return;
      premierGeste();
      if (ecran.ecran === 'contexte') ui.contexteVu = true;
      if (ecran.ecran === 'question') ui.questionLue = true;
      if (ecran.ecran === 'avant') { ui.avantPasse = true; marquerEnvoyees(); }
      // le temps de ces écrans compte à part (« avant ») : l'arrivée repart de zéro, avec son temps prévu
      if (!etat.apercu) {
        const t = Date.now();
        E.temps.avant = (E.temps.avant || 0) + Math.max(0, t - (E.entree || t));
        E.entree = t;
        sauver();
      }
      rendre();
      window.scrollTo({ top: 0 }); $('#titre').focus({ preventScroll: true });
      return;
    }
    if (!ECRANS[e.id]().peut || retenue()) return;
    if (e.id === 'dossier' && !E.juge) return apres(J.juger(c, E));
    // « Arrêter cette ligne » : la ligne arrêtée est gardée (la mesure « ligne avant / après les points de vue »), et
    // « Prendre position » passe aux autres points de vue, dans la même étape (étapes 4 et 5 fusionnées)
    if (e.id === 'trace' && !J.ligneArretee(E)) {
      premierGeste();
      if (J.releve(c, E).corridor === 'continu') ui.nouvelles.push(...J.mentionner(E, 'corridor'));
      E.compteurs.ligneTrace = { ...E.zones };
      ui.effet = null; ui.secteur = null;
      marquerEnvoyees();   // la question du tracé réécrite après les points de vue : une révision (le journal)
      dire(`Ligne arrêtée. ${c.complications.length} autres points de vue vont arriver, un à la fois.`);
      apres();
      sceau('Ligne arrêtée');   // le geste qui compte a son moment : un sceau, puis les points de vue
      window.scrollTo({ top: 0 }); $('#titre').focus({ preventScroll: true });
      return;
    }
    // la ligne d'après les quatre points de vue (la première fois) : ce que les points de vue changent
    if (e.id === 'trace' && journal() && !E.compteurs.lignePdv) E.compteurs.lignePdv = { ...E.zones };
    marquerEnvoyees();
    if (e.id === 'debrief') {
      if (avisActif()) { J.allerA(c, E, idx('avis')); }
      else { J.allerA(c, E, E.etape); E.fini = true; }
      sauverTout(); return rendre();
    }
    if (e.id === 'avis') {
      if (!ui.avisEnvoye) {
        ui.avisEnvoye = true;
        const rep = Object.fromEntries(c.avis.map((q) => [q.id, String(ui.avis[q.id] ?? '').slice(0, 300)]));
        try { await donnees.ecrire(`${cheminSeance(code)}/avis/${crypto.randomUUID().slice(0, 12)}`, { ...rep, t: Date.now(), expireLe: expiration(S) }); }
        catch (err) { console.warn('Avis non envoyé', err); }
        if (!E.fini) { E.fini = true; J.allerA(c, E, E.etape); sauverTout(); }
        return rendre();
      }
      ui.avis = {}; ui.avisEnvoye = false; ui.avisPasse = false; window.scrollTo({ top: 0 });
      return rendre();
    }
    J.allerA(c, E, Math.min(E.etape + 1, c.etapes.length - 1));
    sauverTout();
    return rendre();
  }
});

document.addEventListener('toggle', (ev) => {
  // un document ouvert avec « Lire » le reste quand l'écran se redessine (un autre document coché)
  const lu = ev.target.dataset?.lire;
  const k = journal();
  if (lu) {
    if (ev.target.open) ui.lus.add(lu); else ui.lus.delete(lu);
    // un document ouvert avec « Lire », avant le choix (le journal)
    if (ev.target.open && k && !etat.E.juge && !k.docsLus.includes(lu)) { k.docsLus = [...k.docsLus, lu]; sauver(); }
    return;
  }
  if (ev.target.classList?.contains('d-tous') && ev.target.open && k) { k.relireDocs += 1; sauver(); }

  const { E } = etat;
  if (ev.target.id === 'd-sources' && ev.target.open && E && !E.mentions.includes('origine')) apres(J.mentionner(E, 'origine'));
}, true);

// la carte au clavier : secteurs et pastilles sont des boutons
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const cible = ev.target.closest && ev.target.closest('[data-sect],[data-releve],[data-reperer]');
  if (!cible || !etat.E) return;
  ev.preventDefault();
  cible.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});

// avant de quitter la page, on envoie ce qui attend
window.addEventListener('pagehide', () => sauver.maintenant());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sauver.maintenant(); });

demarrer();
