// tour.mjs — une partie entière en captures d'écran, pour relire l'interface (ce n'est pas un test).
//   node outils/tour.mjs [dossier] [largeur] [hauteur]     par défaut : outils/captures/tour, 1366 × 768 (un Chromebook)
// Joue une équipe de bout en bout (à jour au Playtest 7 : Jeanne et ses questions, la brume, le tri, le tracé, les
// points de vue piochés, le cadenas, l'épilogue et le carnet), puis deux autres, vite, pour la carte de la classe ;
// puis l'espace enseignant·e : la carte de la classe, le suivi en direct, la démonstration, « Avancer ensemble ».
// Des figures pour le mémoire : 1366 × 768 par défaut, comme un Chromebook.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ICI = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ICI, '..', 'public');
const OUT = process.argv[2] || join(ICI, 'captures', 'tour');
const L = Number(process.argv[3] || 1366), H = Number(process.argv[4] || 768);
await mkdir(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const sansFb = (t) => t.replace(/export const firebase = \{[\s\S]*?\};/, 'export const firebase = {};');
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    let corps = p === '/js/config.js' ? sansFb(await readFile(join(PUBLIC, p), 'utf8')) : await readFile(join(PUBLIC, p));
    if (p === '/js/config.js' && process.env.TOUR_IMAGES) corps = corps.replace('export const images = false;', 'export const images = true;');
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(corps);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, r));
const BASE = `http://localhost:${srv.address().port}`;
const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: L, height: H }, locale: 'fr-CA', serviceWorkers: 'block' });
await ctx.addInitScript((theme) => { try { localStorage.setItem('forillon:aide', '{"vus":[],"off":true}'); if (theme) localStorage.setItem('forillon:theme', theme); } catch {} }, process.env.TOUR_THEME || '');
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
// des figures propres : sans la bande « Version de démonstration » du mode local (TOUR_BANDE=1 la garde)
if (!process.env.TOUR_BANDE) await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style'); st.textContent = '.mode-local{display:none !important}'; document.head.append(st);
}));
const erreurs = [];
const ouvrir = async (chemin) => { const p = await ctx.newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); await p.goto(BASE + chemin); return p; };
let n = 0;
const cap = async (p, nom, full = false) => { n++; await p.waitForTimeout(250); await p.screenshot({ path: join(OUT, `${String(n).padStart(2, '0')}-${nom}.png`), fullPage: full }); };

const prof = await ouvrir('/enseignant.html');
await prof.waitForSelector('#creer');
await prof.click('#creer');
await prof.waitForSelector('#code-seance');
const code = (await prof.textContent('#code-seance')).trim();
// Une équipe joue la partie entière (Playtest 7). `o.cap` : captures pour celle-ci (la première) ; les autres jouent
// vite, avec d'autres zones et d'autres réactions, pour que la carte de la classe ait trois lignes.
const LIEUX = ['gespeg', 'grave', 'morris', 'rosiers', 'foret', 'foret'];
async function jouer(nom, o) {
  const el = await ouvrir(`/eleve.html?code=${code}`);
  const C = o.cap ? (n, full = false) => cap(el, n, full) : async () => {};
  const S = async (t = 1600) => { await el.click('#suivant'); await el.waitForTimeout(o.cap ? t : 500); };
  const fill = async (id, t) => { const l = el.locator(`[data-rep="${id}"]`); if (await l.count()) await l.fill(t); };
  const choix = async (v) => { if (await el.locator(`[data-choix="${v}"]`).count()) { await el.click(`[data-choix="${v}"]`); await el.waitForTimeout(o.cap ? 1500 : 150); } };
  await el.waitForSelector('#f-rejoindre');
  await el.check(`input[name=nom][value="${nom}"]`);
  await el.click('button[type=submit]');
  const A = (sel) => el.waitForSelector(sel, { timeout: 15000 });   // l'écran attendu (les cartes de chapitre passent avant)
  // avant l'arrivée : « Où sommes-nous ? » (la carte du Québec), la question du jeu, les deux questions du début
  for (const nomEcran of ['contexte', 'question', 'avant']) {
    await A('#suivant:not([disabled]), [data-rep="AV1"]'); await el.waitForTimeout(o.cap ? 2200 : 300);
    if (await el.locator('[data-rep="F1.2"]').count()) break;
    await C(nomEcran);
    if (await el.locator('[data-rep="AV1"]').count()) {
      await el.fill('[data-rep="AV1"]', 'Les animaux et les touristes.'); await el.fill('[data-rep="AV2"]', 'Non, il faut choisir.');
    }
    await S(300);
  }
  await A('[data-rep="F1.2"]');
  await el.waitForTimeout(o.cap ? 2500 : 300);
  await C('arrivee'); await C('arrivee-pleine', true);
  await fill('F1.2', 'Non, des familles y vivaient.');
  await S(); await A('#carnet [data-releve="0"]'); await el.waitForTimeout(o.cap ? 2500 : 200);
  // quête II : Jeanne demande par où commencer ; la brume se lève à chaque lieu trouvé
  await C('marche-choix');
  await choix(`marche:${o.marche}`); await C('marche-reponse');
  for (let i = 0; i < 6; i++) {
    await el.click(`#carnet [data-releve="${i}"]`); await el.waitForTimeout(o.cap ? 900 : 60);
    if (i === 1) await C('marche-releve');
    await el.click(`svg.carte [data-reperer="${LIEUX[i]}"]`); await el.waitForTimeout(o.cap ? 900 : 60);
    if (i === 1) await C('marche-trouve');
  }
  await fill('F2.1', "Gespe'gewa'gi."); await fill('F2.4', 'Des maisons.');
  await C('marche-fin'); await C('marche-pleine', true);
  await S(); await A('[data-doc]'); await el.waitForTimeout(o.cap ? 2500 : 200);
  // quête III : quoi lire d'abord, le tri, le verdict
  await C('dossier-choix');
  await choix(`dossier:${o.dossier}`); await C('dossier'); await C('dossier-plein', true);
  for (const d of ['d2', 'd3', 'd5']) await el.click(`[data-doc="${d}"]`);
  await fill('F3.4', 'Le tableau compte les maisons, le témoignage dit ce que les familles ont perdu.');
  await S(); await A('.verdicts');
  await C('verdicts'); await C('verdicts-plein', true);
  await fill('F3.2', 'Les deux : elles ne parlent pas des mêmes personnes.');
  await S(); await A('.trace-carte'); await el.waitForTimeout(o.cap ? 2500 : 200);
  // quête IV : quoi regarder d'abord, le tracé, le sceau, les points de vue piochés
  await C('trace-choix');
  await choix(`trace:${o.trace}`); await C('trace-secteur-ouvert');
  for (const [sct, z] of o.zones) {
    await el.click(`.trace-carte [data-sect="${sct}"]`); await el.waitForTimeout(80); await el.click(`[data-zone="${z}"]`); await el.waitForTimeout(80);
  }
  await fill('F4.3', 'On garde des villages, et le corridor tient.');
  await C('trace-geste'); await C('trace-plein', true);
  await S(1200); await A('[data-pov-suivant]'); await C('sceau');
  for (let i = 0; i < 4; i++) {
    await A('[data-pov-suivant]:not([disabled])');
    await el.click('[data-pov-suivant]'); await el.waitForTimeout(o.cap ? 900 : 120);
    await C(`pdv-${i + 1}`);
    const [r, raison] = o.reactions[i];
    await el.click(`[data-reaction="${r}"]`); await el.waitForTimeout(60); await el.click(`[data-raison="${raison}"]`); await el.waitForTimeout(80);
  }
  await fill('F5.1', 'Moins bien : la route coupe les passages des animaux.'); await fill('F5.4', "Les Mi'gmaq, depuis des temps immémoriaux.");
  await C('pdv-reagis'); await C('pdv-plein', true);
  await S();
  // le cadenas des archives, puis la décision de 1970
  await A('.cad'); await el.waitForTimeout(o.cap ? 2500 : 200);
  await C('cadenas');
  for (const [g, v] of [[0, '225'], [1, '18'], [2, '1973']]) for (let d = 0; d < v.length; d++) await el.fill(`[data-chiffre="${g}:${d}"]`, v[d]);
  await el.click('[data-cad-essayer]');
  await el.waitForSelector('.deux-cartes', { timeout: 8000 }); await el.waitForTimeout(o.cap ? 3500 : 300);
  await C('bilan'); await C('bilan-plein', true);
  await fill('F6.1', 'Tout le territoire ; nous, on garde un village.');
  await S(); await A('.ailleurs'); await el.waitForTimeout(o.cap ? 2500 : 200);
  await C('agir'); await C('agir-plein', true);
  await fill('F8.1', "Uluru : un conseil où les Mi'gmaq seraient plus nombreux.");
  await fill('F8.2', 'Le parc du quartier ferme le soir. On pourrait écrire à la ville.');
  await S(); await A('[data-rep="AP1"]'); await el.waitForTimeout(o.cap ? 2500 : 200);
  await fill('AP1', "Les familles, les pêcheurs, les Mi'gmaq, le gouvernement et les animaux."); await fill('AP2', 'Oui, si on garde des villages.');
  await el.waitForTimeout(200);
  if (o.cap) { await el.click('[data-carnet-onglet="faits"]').catch(() => {}); await el.waitForTimeout(300); }
  await C('debrief'); await C('debrief-plein', true);
  await S(2500);
  await el.waitForSelector('.merci-t');
  await C('fin');
  if (o.cap) {
    await el.evaluate(() => document.querySelector('.epilogue')?.scrollIntoView()); await C('epilogue');
    await el.evaluate(() => document.querySelector('.carnet-imp-z')?.scrollIntoView()); await C('carnet');
    await C('fin-pleine', true);
  }
  return el;
}
await jouer('Orignal', { cap: true, marche: 'cote', dossier: 'voix', trace: 'familles',
  zones: [['grave', 'village'], ['rosiers', 'village'], ['anse', 'preservation'], ['morris', 'sauvage'], ['penouille', 'plein'], ['ship', 'hors'], ['foret', 'preservation']],
  reactions: [['garde', 'corridor'], ['change', 'familles'], ['garde', 'region'], ['change', 'gespeg']] });
await jouer('Castor', { marche: 'foret', dossier: 'chiffres', trace: 'nature',
  zones: [['foret', 'preservation'], ['anse', 'village'], ['rosiers', 'hors'], ['morris', 'sauvage'], ['penouille', 'plein'], ['grave', 'village'], ['ship', 'sauvage']],
  reactions: [['change', 'corridor'], ['garde', 'familles'], ['change', 'familles'], ['garde', 'gespeg']] });
await jouer('Lynx', { marche: 'cote', dossier: 'chiffres', trace: 'familles',
  zones: [['grave', 'village'], ['rosiers', 'village'], ['anse', 'village'], ['morris', 'preservation'], ['penouille', 'sauvage'], ['ship', 'preservation'], ['foret', 'preservation']],
  reactions: [['change', 'corridor'], ['change', 'region'], ['change', 'familles'], ['garde', 'autre']] });
// l'enseignant·e : la carte de la classe et « Changé ou gardé ? », à projeter au retour (Playtest 7)
await prof.bringToFront();
await prof.click('[data-onglet="debrief"]'); await prof.waitForTimeout(800);
if (await prof.locator('.cl').count()) { await prof.locator('.cl').scrollIntoViewIfNeeded(); await (await prof.$('.cl')).screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-prof-carte-classe.png`) }); }
if (await prof.locator('.cg').count()) { await (await prof.$('.cg')).screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-prof-change-garde.png`) }); }
await prof.click('[data-onglet="direct"]'); await prof.waitForTimeout(500);
// l'enseignant·e
await prof.bringToFront();
await prof.waitForTimeout(800);
await cap(prof, 'prof-direct', true);
const eq = prof.locator('[data-equipe="orignal"]');
if (await eq.count()) {
  await eq.click(); await prof.waitForTimeout(500);
  await prof.check('#detail [data-obs="participe"]'); await prof.click('#detail .obs-m summary'); await prof.waitForTimeout(300);
  await cap(prof, 'prof-detail', true);
}
// la démonstration : quatre équipes à des étapes différentes ; le détail d'une équipe bloquée
await prof.click('[data-retour="1"]');
await prof.waitForSelector('[data-demo]');
await prof.click('[data-demo]');
await prof.waitForFunction(() => document.querySelectorAll('[data-equipe]').length >= 4, null, { timeout: 8000 });
await prof.click('input[data-rythme]'); await prof.waitForTimeout(500);
await prof.locator('.rythme').scrollIntoViewIfNeeded(); await cap(prof, 'prof-rythme');
if (await prof.locator('[data-bascule-groupe][aria-expanded="false"]').count()) await prof.click('[data-bascule-groupe]');
await prof.click('[data-onglet="mesures"]', { timeout: 3000 }).catch(() => {});
await prof.waitForTimeout(400); await cap(prof, 'prof-mesures', true);
await prof.click('[data-onglet="direct"]', { timeout: 3000 }).catch(() => {});
await prof.waitForTimeout(300);
for (const id of ['orignal', 'phoque-gris']) {
  await prof.click(`[data-equipe="${id}"]`); await prof.waitForSelector('#detail');
  await prof.evaluate(() => document.querySelector('#detail')?.scrollIntoView({ block: 'start' }));   // le suivi se redessine toutes les 5 s
  await cap(prof, `prof-detail-${id}`);
}
console.log(erreurs.length ? 'ERREURS\n' + erreurs.join('\n') : 'ok', n, 'captures dans', OUT);
await nav.close(); srv.close();
