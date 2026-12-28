// enseignant/accueil.js — l'accueil « Vos séances » : créer une séance, rouvrir ou
// effacer les anciennes, imprimer le dossier d'avance, sa version du jeu, son compte.

import * as donnees from '../donnees.js';
import { mesure, googleEnseignant } from '../config.js';
import { $, esc, typo, messageErreur, icone } from '../outils.js';
import * as Rg from '../reglages.js';
import { dossierHTML } from '../dossierdoc.js';
import { creerSeanceDemo } from '../demo.js';
import { creerSeance, effacerSeance, mesSeances, lireMaVersion, effacerMaVersion, JOURS_CONSERVATION, ouvrirApercu, oublierObservations } from '../seance.js';
import { base, etat, ui, page, seanceGardee } from './etat.js';
import { resumeReglages, ouvrirEditeur, rendreEditeur } from './editeur.js';
import { imprimer } from './rapport.js';
import { vueDeroulement } from './preparer.js';

const JOUR = 86400000;
// La première visite (retours d'essai, 21 et 22 déc. 2026 : « tiens-moi par la main ») : quatre étapes numérotées,
// ouvertes tant que l'enseignant·e n'a ni séance ni découverte faite ; repliées ensuite.
const CLE_DECOUVERTE = 'forillon:decouverte';
const decouverte = { vue: () => { try { return localStorage.getItem(CLE_DECOUVERTE) === '1'; } catch { return false; } },
  noter: () => { try { localStorage.setItem(CLE_DECOUVERTE, '1'); } catch { /* vide */ } } };
/** Une vignette à cliquer : une icône, un titre, une ligne (experte UI/UX : des « petits paquets » plutôt que des phrases). */
const vignette = (attrs, ic, titre, ligne) => `<button class="vignette" type="button" ${attrs}>${icone(ic)}<b>${esc(titre)}</b>
  <span class="hint">${esc(ligne)}</span></button>`;
const dateCourte = (t) => new Date(t).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Dessine l'accueil : une nouvelle séance, l'historique, de quoi préparer la séance (les dossiers, en vignettes).
 * « Less is more » : ce qui sert moins souvent (trousse d'essai, fiche pour l'école, version du jeu) attend sous
 * « Plus d'outils ».
 */
export async function afficherAccueil(erreur = '') {
  const { MOI } = etat;
  // « Découvrir le jeu » : le déroulement et le lien avec le programme, avant toute séance (format Standard)
  if (ui.decouvrir) {
    $('#prof').innerHTML = typo(`<div class="p-actions decouvrir-h"><button class="btn btn--f" type="button" data-decouvrir="">← Vos séances</button>
        <button class="btn" type="button" data-apercu="choix">${icone('oeil')} Voir le jeu comme une équipe</button></div>
      ${vueDeroulement()}
      <div class="p-actions" style="margin-top:18px"><button class="btn btn--f" type="button" data-decouvrir="">← Vos séances</button></div>`);
    return;
  }
  let liste = [];
  try {
    liste = MOI ? await mesSeances(MOI.uid) : [];
    if (MOI) oublierObservations(liste.map((s) => s.code || s.id));   // effacées (à la main ou à 30 jours) : leur grille aussi
  } catch (e) { console.warn('Liste des séances indisponible', e); }
  ui.maVersion = MOI ? await lireMaVersion(MOI.uid) : null;
  const v = ui.maVersion ? Rg.completer(base, ui.maVersion) : null;
  const fmt = v?.format || 'standard';
  const google = MOI && !MOI.anonyme;
  const compte = donnees.mode === 'local'
    ? '<p class="hint">Version de démonstration : pas de compte. Vos séances restent dans ce navigateur.</p>'
    : !googleEnseignant ? '<p class="hint">Sans compte : vos séances restent liées à ce navigateur.</p>'
    : google ? `<p>Connecté·e avec Google : <b>${esc(MOI.nom || '')}</b> ${MOI.courriel ? `· ${esc(MOI.courriel)}` : ''}</p>
        <p class="hint">Vous retrouvez vos séances sur n'importe quel ordinateur. Ni votre nom ni votre courriel ne sont écrits dans la base.</p>
        <div class="p-actions"><button class="btn btn--f" data-deconnexion="1">Se déconnecter</button></div>`
    : `<p>Sans compte, vos séances restent liées à <b>ce navigateur</b>. Avec Google, vous les retrouvez sur n'importe quel ordinateur.</p>
        <p class="hint">Les élèves, eux, n'ont jamais de compte. Ni votre nom ni votre courriel ne sont écrits dans la base.</p>
        <div class="p-actions"><button class="btn" data-google="1">Se connecter avec Google</button></div>`;
  // la démonstration, juste sous « Créer la séance » : c'est là qu'on la cherche quand on découvre l'espace
  const demo = donnees.mode === 'local' ? `<div class="demo" id="demo"><p class="hint">Découvrir l'espace sans élèves : une séance
      déjà en cours, avec quatre équipes.</p>
      <div class="p-actions"><button class="btn btn--f" data-demo="1">Explorer une séance de démonstration →</button></div></div>` : '';
  // première visite : rien dans l'historique, découverte pas encore faite
  const premiere = !liste.length && !decouverte.vue();
  $('#prof').innerHTML = typo(`<div class="p-tete p-tete--accueil">
      <h2>Vos séances</h2>
      <button class="btn btn--f" type="button" id="demarrage-rapide" title="Une séance Standard (50 min) en un clic ; le code s'affiche pour les élèves">${icone('jouer')} Démarrage rapide</button>
    </div>
    ${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}
    <details class="p-sect decouverte" data-k="accueil-decouverte" ${premiere || ui.ouverts.has('accueil-decouverte') ? 'open' : ''}>
      <summary><span class="plus-t">${premiere ? 'Première visite ? Le jeu en quatre étapes' : 'Revoir les quatre étapes de découverte'}</span>
        <span class="hint">Une quinzaine de minutes, avant votre première séance</span></summary>
      <ol class="decouverte-l">
        <li><span class="etape-n">1</span><div><b>Comprendre le jeu</b>
          <p class="hint">Les étapes, minute par minute, et le lien avec le programme. Idéal en fin de séquence sur le territoire
            protégé, comme étude de cas.</p>
          <button class="btn btn--f btn--s" type="button" data-decouvrir="1">${icone('oeil')} Voir le déroulement</button></div></li>
        <li><span class="etape-n">2</span><div><b>Jouer comme une équipe</b>
          <p class="hint">Le jeu tel que vos élèves le verront, sans créer de séance.</p>
          <button class="btn btn--s" type="button" data-apercu="choix">${icone('oeil')} Voir le jeu comme une équipe</button></div></li>
        <li><span class="etape-n">3</span><div><b>Lire les dossiers</b>
          <p class="hint">Le dossier élève (sans les surprises), puis le dossier complet, pour vous.</p>
          <span class="p-actions"><button class="btn btn--f btn--s" type="button" data-dossier-avance="devoir">${icone('imprimer')} Dossier élève</button>
            <button class="btn btn--f btn--s" type="button" data-dossier-avance="complet">${icone('imprimer')} Dossier complet</button></span></div></li>
        <li><span class="etape-n">4</span><div><b>Créer la séance, en classe</b>
          <p class="hint">Choisissez la durée ci-dessous : un code s'affiche, que les équipes entrent sur leur Chromebook.</p></div></li>
      </ol>
    </details>
    <div class="accueil-g">
    <div class="accueil-m">
    <section class="p-sect creer" id="nouvelle"><div class="p-sect-h"><h3>Nouvelle séance</h3></div>
      <fieldset class="formats" id="formats"><legend>${icone('horloge')} La durée</legend>
        ${Object.entries(Rg.FORMATS).filter(([k]) => k === 'standard' || k === 'mesure' || k === fmt).map(([k, f]) => `<label class="case-l"><input type="radio" name="format" value="${k}" ${k === fmt ? 'checked' : ''}>
          <span>${esc(f.nom)}${k === 'mesure' ? ` <input type="number" id="duree-mesure" class="duree-mesure" min="15" max="240" step="1"
            value="${v?.format === 'mesure' ? v.miseEnRoute + Object.entries(v.minutes).filter(([id]) => id !== 'avis').reduce((s, [, m]) => s + m, 0) : 60}"
            aria-label="Durée totale, en minutes"> min` : ''}<br><span class="hint">${esc(f.resume)}</span></span></label>`).join('')}
      </fieldset>
      ${v ? '<p class="hint formats-n">Votre version du jeu sert de départ.</p>' : ''}
      ${mesure ? `<label class="bascule"><input type="checkbox" role="switch" id="opt-avis" checked><span class="bascule-p" aria-hidden="true"></span>
        <span>Questionnaire « Ton avis » en fin de partie<br><span class="hint">Proposé à toutes les équipes, facultatif :
          chaque élève peut passer.</span></span></label>` : ''}
      <div class="p-actions p-actions--d"><button class="${premiere ? 'btn' : 'lien'}" type="button" data-apercu="choix">${icone('oeil')} Voir le jeu comme une équipe</button>
        <button class="btn${premiere ? ' btn--f' : ''}" id="creer">Créer la séance →</button></div>
      <p class="hint">« Créer la séance » donne le code à afficher au tableau. Avant, rien n'est enregistré.</p>
      ${demo}
    </section>
    ${liste.length ? `<section class="p-sect" id="mes-seances-s"><div class="p-sect-h"><h3>Historique (${liste.length})</h3></div>
      <p class="hint">${donnees.mode === 'local' ? 'Pour garder le rapport d’une séance, imprimez-le avant de l’effacer.'
        : `Chaque séance s'efface seule ${JOURS_CONSERVATION} jours après sa création : imprimez son rapport avant, pour le garder.`}</p>
      <div class="tab-w"><table class="tab" id="mes-seances"><thead><tr><th>Créée le</th><th>Code</th><th>État</th><th></th></tr></thead>
        <tbody>${liste.map((x) => `<tr><td>${esc(dateCourte(x.creeLe))}${Date.now() - x.creeLe > 30 * JOUR
          ? ' <span class="badge badge--reprise">plus de 30 jours</span>' : ''}</td>
          <td class="mono">${esc(x.id)}${x.demo ? ' <span class="badge">démonstration</span>' : ''}</td><td>${x.etat === 'ouverte' ? 'ouverte' : 'fermée'}</td>
          <td><div class="signaux"><button class="btn btn--f btn--s" data-ouvrir="${esc(x.id)}">Ouvrir</button>${ui.effacerListe === x.id
              ? `<button class="btn btn--danger btn--s" data-effacer-liste="${esc(x.id)}" data-confirme="1">Oui, effacer</button>
                 <button class="btn btn--f btn--s" data-effacer-liste="">Annuler</button>`
              : `<button class="btn btn--f btn--s danger" data-effacer-liste="${esc(x.id)}">Effacer</button>`}</div></td></tr>`).join('')}</tbody></table></div>
    </section>` : ''}
    </div>
    <aside class="accueil-a">
    <section class="p-sect" id="avant"><div class="p-sect-h"><h3>Avant la classe : les dossiers</h3></div>
      <div class="vignettes">
        ${vignette('data-dossier-avance="devoir"', 'imprimer', 'Dossier élève', 'À distribuer d’avance, sans les surprises')}
        ${vignette('data-dossier-avance="complet"', 'imprimer', 'Dossier complet', 'Pour vous : avec les surprises')}
        <a class="vignette vignette--lien" href="dossier.html" target="_blank" rel="noopener">${icone('lien')}<b>Dossier élève en ligne</b>
          <span class="hint">À ouvrir, pas à imprimer</span></a>
      </div>
    </section>
    <details class="p-sect plus-outils" data-k="accueil-plus" ${ui.ouverts.has('accueil-plus') ? 'open' : ''}>
      <summary title="Facultatif : à explorer après une première partie"><span class="plus-t">Plus d'outils</span>
        <span class="hint">Facultatif, après une première partie : trousse d'essai, fiche pour l'école, votre version du jeu</span></summary>
      <div class="vignettes">
        ${vignette('data-trousse="demarrer"', 'imprimer', 'Démarrer en 5 minutes', 'Une page pour un essai du jeu')}
        ${vignette('data-trousse="observation"', 'imprimer', 'Grille d’observation', 'Pour la personne qui observe')}
        ${vignette('data-trousse="retroaction"', 'imprimer', 'Animer la rétroaction', 'Cinq temps, et les pièges à éviter')}
        <a class="vignette" href="ecoles.html" target="_blank" rel="noopener">${icone('lien')}<b>Fiche pour l'école</b>
          <span class="hint">Ce que le site fait des données, pour la direction</span></a>
        <a class="vignette" href="enquete.html">${icone('plus')}<b>Créer ma propre enquête</b>
          <span class="hint">Le même jeu, sur un autre territoire : un modèle à remplir (première version)</span></a>
      </div>
      <h3>Votre version du jeu</h3>
      <p class="p-txt">${v ? esc(resumeReglages(v)) : 'Aucune pour l’instant : chaque séance part de la version d’origine.'}</p>
      <p class="hint">Reprise à chaque nouvelle séance ; les séances déjà créées ne changent pas.</p>
      <div class="p-actions"><button class="btn btn--f" data-ma-version="1">${v ? 'Modifier votre version' : 'Créer votre version'}</button>${
        !v ? '' : ui.effacerVersion
          ? `<button class="btn btn--danger" data-effacer-version="1" data-confirme="1">Oui, supprimer</button>
             <button class="btn btn--f" data-effacer-version="">Annuler</button>`
          : '<button class="btn btn--f danger" data-effacer-version="1">Supprimer votre version</button>'}</div>
    </details>
    ${donnees.mode === 'local' ? '' : `<section class="p-sect"><div class="p-sect-h"><h3>Votre compte</h3></div>${compte}</section>`}
    </aside>
    </div>`);
}

/** Les réglages de la durée choisie (format, durée sur mesure), à partir de la version du jeu de l'enseignant·e. */
function reglagesChoisis() {
  const fmt = document.querySelector('input[name=format]:checked')?.value || 'standard';
  const v = ui.maVersion ? Rg.completer(base, ui.maVersion) : null;
  // la version de l'enseignant·e garde aussi ses deux interrupteurs (temps des équipes, avant / après)
  const garder = { ajouts: v?.ajouts, corrections: v?.corrections, options: v?.options, tempsEquipes: v?.tempsEquipes, avantApres: v?.avantApres };
  if (fmt !== 'mesure') return v && v.format === fmt ? v : Rg.reglagesDuFormat(base, fmt, garder);
  // sur mesure : la durée totale tapée ; les questions de sa version sur mesure, si elle est de la même tranche de durée
  const reglages = Rg.reglagesSurMesure(base, Number($('#duree-mesure')?.value), garder);
  if (v?.format === 'mesure' && Rg.formatProche(Rg.totalReglages(v)) === Rg.formatProche(Rg.totalReglages(reglages)))
    reglages.questions = { ...reglages.questions, ...v.questions };
  return reglages;
}

/** Crée la séance choisie (format, durée sur mesure, questionnaire) à partir de la version du jeu. */
async function creer() {
  const reglages = reglagesChoisis(), fmt = reglages.format;
  const cd = await creerSeance({ questionnaire: !!$('#opt-avis')?.checked, reglages });
  etat.MOI = await donnees.attendreUtilisateur();
  page.ouvrir(cd);
  // sur mesure : on ouvre tout de suite les réglages, pour choisir les questions avant l'arrivée des équipes
  if (fmt === 'mesure') {
    etat.onglet = 'reglages'; page.rendre(true);
    if (ui.ed) { ui.ed.msg = 'Séance sur mesure : choisissez vos questions (et ajustez les minutes), puis « Appliquer à la séance ».'; page.rendre(true); }
  }
}

/** Démarrage rapide : une séance Standard en un clic (avec les questions et corrections de sa version), le code en grand. */
async function demarrageRapide() {
  const v = ui.maVersion ? Rg.completer(base, ui.maVersion) : null;
  const reglages = v?.format === 'standard' ? v
    : Rg.reglagesDuFormat(base, 'standard', { ajouts: v?.ajouts, corrections: v?.corrections, options: v?.options,
      tempsEquipes: v?.tempsEquipes, avantApres: v?.avantApres });
  const cd = await creerSeance({ questionnaire: !!$('#opt-avis')?.checked, reglages });
  etat.MOI = await donnees.attendreUtilisateur();
  page.ouvrir(cd);
  etat.onglet = 'direct'; ui.qrGrand = false; page.rendre(true); window.scrollTo({ top: 0 });
}

// refermer les quatre étapes de découverte, c'est dire « vu » : elles restent repliées ensuite
document.addEventListener('toggle', (ev) => {
  if (ev.target.matches?.('.decouverte') && !ev.target.open) decouverte.noter();
}, true);

// taper une durée « sur mesure » choisit ce format
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'duree-mesure') { const r = document.querySelector('input[name=format][value="mesure"]'); if (r) r.checked = true; }
});

document.addEventListener('click', async (ev) => {
  // l'aperçu élève, avec la durée choisie ci-dessus, sans créer de séance
  if (ev.target.closest('[data-apercu="choix"]')) { decouverte.noter(); return ouvrirApercu(reglagesChoisis()); }
  const dc = ev.target.closest('[data-decouvrir]');
  if (dc && !etat.code) {
    ui.decouvrir = dc.dataset.decouvrir === '1';
    if (ui.decouvrir) decouverte.noter();
    window.scrollTo({ top: 0 });
    return page.accueil();
  }
  if (ev.target.closest('#demarrage-rapide')) {
    ev.target.closest('#demarrage-rapide').disabled = true;
    try { return await demarrageRapide(); }
    catch (e) { return page.accueil(messageErreur(e, 'Impossible de créer la séance pour le moment. Réessayez.')); }
  }
  if (ev.target.closest('#creer')) {
    ev.target.closest('#creer').disabled = true;
    try { return await creer(); }
    catch (e) { return page.accueil(messageErreur(e, 'Impossible de créer la séance pour le moment. Réessayez.')); }
  }
  if (ev.target.closest('[data-demo]')) {
    ev.target.closest('[data-demo]').disabled = true;
    try {
      const reglages = Rg.reglagesDuFormat(base, 'standard');
      const cd = await creerSeanceDemo(Rg.appliquer(base, reglages), reglages);
      etat.MOI = await donnees.attendreUtilisateur();
      return page.ouvrir(cd);
    } catch (e) { return page.accueil(messageErreur(e, 'Impossible de créer la démonstration.')); }
  }
  const efv = ev.target.closest('[data-effacer-version]');
  if (efv) {
    ui.effacerVersion = !!efv.dataset.effacerVersion && !efv.dataset.confirme;
    if (efv.dataset.confirme && etat.MOI) {
      efv.disabled = true;
      try { await effacerMaVersion(etat.MOI.uid); ui.maVersion = null; }
      catch (e) { console.warn('Version non supprimée', e); return page.accueil('Impossible de supprimer votre version pour le moment. Réessayez.'); }
    }
    return page.accueil();
  }
  if (ev.target.closest('[data-ma-version]')) {
    etat.MOI = etat.MOI || await donnees.identite();
    ui.maVersion = await lireMaVersion(etat.MOI.uid);
    ouvrirEditeur('version', ui.maVersion);
    window.scrollTo({ top: 0 });
    return rendreEditeur();
  }
  if (ev.target.closest('[data-google]')) {
    try { etat.MOI = await donnees.connexionGoogle(); }
    catch (e) { return page.accueil(messageErreur(e, 'Connexion Google impossible pour le moment.')); }
    return page.accueil();
  }
  if (ev.target.closest('[data-deconnexion]')) {
    await donnees.deconnexion(); etat.MOI = null;
    seanceGardee.oublier();
    return page.accueil();
  }
  const ouv = ev.target.closest('[data-ouvrir]');
  if (ouv) return page.ouvrir(ouv.dataset.ouvrir);
  const efl = ev.target.closest('[data-effacer-liste]');
  if (efl) {
    const cd = efl.dataset.effacerListe;
    if (!cd) { ui.effacerListe = null; return page.accueil(); }
    if (!efl.dataset.confirme) { ui.effacerListe = cd; return page.accueil(); }
    efl.disabled = true;
    await effacerSeance(cd);
    ui.effacerListe = null;
    return page.accueil();
  }
  // sans séance ouverte : le dossier selon la version du jeu de l'enseignant·e
  const dda = ev.target.closest('[data-dossier-avance]');
  if (dda) {
    const version = dda.dataset.dossierAvance;
    return imprimer(dossierHTML(Rg.appliquer(base, ui.maVersion), { version, pastilles: version === 'complet', enseignant: version === 'complet' }));
  }
});
