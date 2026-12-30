// eleve/effets.js — les petits effets de jeu (Playtest 5, retours d'essai du 21 et 22 déc. 2026 : « on dirait très
// peu un jeu ») : le jeu répond au geste, sans score, sans course, sans minuterie.
//
//   - un sceau « Ligne arrêtée », quand l'équipe arrête sa ligne ;
//   - des sons courts, COUPÉS par défaut (vingt Chromebooks qui sonnent en classe, c'est trop) : l'équipe les
//     allume dans « Sons et curseur », en haut de la page ;
//   - le curseur forestier, sur la carte seulement (une flèche d'écorce ; une épinette sur ce qui se touche). Jamais
//     dans les cases de réponse, coupé en contraste élevé, et l'équipe peut l'enlever.
//
// Les sons sont fabriqués par le navigateur (Web Audio) : aucun fichier, aucune licence. Les choix restent dans ce
// navigateur (localStorage), comme l'affichage : rien n'est envoyé, rien n'est lié à l'équipe.
// Tout est décoratif (aria-hidden) ; rien ne bouge si l'appareil demande moins d'animations.

import { calme } from './anime.js';

const CLE_SONS = 'forillon:sons';
const CLE_CURSEUR = 'forillon:curseur';
const memoire = {};   // si le navigateur bloque le stockage, le choix tient le temps de la page

function lire(cle, defaut) {
  if (cle in memoire) return memoire[cle];
  try { const v = localStorage.getItem(cle); if (v === '1' || v === '0') return v === '1'; } catch { /* stockage bloqué */ }
  return defaut;
}
function ecrire(cle, oui) {
  memoire[cle] = oui;
  try { localStorage.setItem(cle, oui ? '1' : '0'); } catch { /* le choix vaut pour cette page seulement */ }
}

export const sonsAllumes = () => lire(CLE_SONS, false);          // coupés par défaut
export const curseurForestier = () => lire(CLE_CURSEUR, true);   // sur la carte, par défaut

/** Le curseur forestier : un attribut sur <html>, que la feuille de style lit (seulement sur la carte). */
function appliquerCurseur() {
  document.documentElement.toggleAttribute('data-curseur-foret', curseurForestier());
}

/* ------------------------------------------------------------ les sons */

let ac = null;
/**
 * Un son court : 'sceau' (la ligne arrêtée), 'zone' (une zone posée sur un secteur), 'carte' (un point de vue qui
 * arrive), 'trouve' (le lieu d'un relevé repéré). Jamais de son pour une erreur : on ne punit pas.
 */
export function son(type) {
  if (!sonsAllumes()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime;
    const note = (f, debut, duree, vol, forme = 'sine') => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = forme; o.frequency.setValueAtTime(f, t + debut);
      g.gain.setValueAtTime(0.0001, t + debut);
      g.gain.exponentialRampToValueAtTime(vol, t + debut + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + debut + duree);
      o.connect(g); g.connect(ac.destination);
      o.start(t + debut); o.stop(t + debut + duree + 0.05);
    };
    if (type === 'sceau') { note(110, 0, 0.25, 0.3, 'triangle'); note(82, 0.03, 0.32, 0.22); }
    else if (type === 'zone') { note(523, 0, 0.16, 0.1); note(784, 0.07, 0.24, 0.08); }
    else if (type === 'carte') { note(330, 0, 0.12, 0.07, 'triangle'); note(440, 0.06, 0.14, 0.06, 'triangle'); }
    else if (type === 'trouve') { note(659, 0, 0.18, 0.09); note(880, 0.09, 0.2, 0.08); note(1047, 0.18, 0.32, 0.07); }
  } catch { /* pas de son : rien de grave */ }
}

/* ------------------------------------------------------------ le sceau */

/** « Ligne arrêtée » : un sceau qui se pose au milieu de l'écran, un instant (décoratif ; le lecteur d'écran l'entend déjà). */
export function sceau(texte = 'Ligne arrêtée') {
  son('sceau');
  if (calme()) return;
  document.querySelectorAll('.sceau-z').forEach((x) => x.remove());
  const z = document.createElement('div');
  z.className = 'sceau-z';
  z.setAttribute('aria-hidden', 'true');
  const p = document.createElement('p');
  p.className = 'sceau';
  p.textContent = texte;
  z.appendChild(p);
  document.body.appendChild(z);
  setTimeout(() => z.remove(), 1900);
}

/* ------------------------------------------------------------ « Objet obtenu » (look RPG, Playtest 6) */

/**
 * Ce qui vient d'entrer dans le sac de terrain : une petite plaque en haut à droite, un instant. Décorative (le
 * lecteur d'écran entend déjà le geste) ; sans mouvement si l'appareil le demande.
 */
export function objetObtenu(nom) {
  document.querySelectorAll('.objet-z').forEach((x) => x.remove());
  const z = document.createElement('div');
  z.className = 'objet-z';
  z.setAttribute('aria-hidden', 'true');
  const d = document.createElement('div');
  d.className = 'objet';
  const t = document.createElement('p'); t.className = 'objet-t'; t.textContent = 'Objet obtenu';
  const n = document.createElement('p'); n.className = 'objet-n'; n.textContent = nom;
  d.append(t, n); z.appendChild(d);
  document.body.appendChild(z);
  setTimeout(() => z.remove(), 2900);
}

/* ------------------------------------------------------------ « Sons et curseur », en haut de la page */

// un haut-parleur : avec ses ondes si les sons sont allumés, barré d'une croix s'ils sont coupés
const ICONE = '<svg class="effets-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/>'
  + '<path class="effets-ondes" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/><path class="effets-muet" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

/** Monte le petit menu là où la page le demande ([data-effets-ici]), à côté de l'affichage. */
export function monterReglagesEffets() {
  appliquerCurseur();
  document.querySelectorAll('[data-effets-ici]').forEach((z) => {
    z.innerHTML = `<details class="effets-c">
        <summary title="Sons et curseur" aria-label="Sons et curseur">${ICONE}</summary>
        <div class="effets-m">
          <label><input type="checkbox" data-effet="sons"${sonsAllumes() ? ' checked' : ''}> Sons du jeu</label>
          <label><input type="checkbox" data-effet="curseur"${curseurForestier() ? ' checked' : ''}> Curseur forestier sur la carte</label>
          <p class="hint">Ces choix restent dans ce navigateur.</p>
        </div>
      </details>`;
  });
  majIcone();
}
function majIcone() {
  document.querySelectorAll('.effets-c').forEach((d) => d.classList.toggle('effets-c--sons', sonsAllumes()));
}

document.addEventListener('change', (ev) => {
  const x = ev.target.closest?.('[data-effet]');
  if (!x) return;
  if (x.dataset.effet === 'sons') { ecrire(CLE_SONS, x.checked); majIcone(); if (x.checked) son('trouve'); }
  if (x.dataset.effet === 'curseur') { ecrire(CLE_CURSEUR, x.checked); appliquerCurseur(); }
});
// le menu se referme quand on clique ailleurs, ou avec Échap
document.addEventListener('click', (ev) => {
  document.querySelectorAll('.effets-c[open]').forEach((d) => { if (!d.contains(ev.target)) d.open = false; });
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  document.querySelectorAll('.effets-c[open]').forEach((d) => { d.open = false; d.querySelector('summary')?.focus(); });
});
