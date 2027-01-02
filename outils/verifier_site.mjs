// verifier_site.mjs — joue une séance entière dans un vrai navigateur.
//
//   node outils/verifier_site.mjs            mode local (un navigateur, plusieurs onglets)
//   node outils/verifier_site.mjs firebase   double de Firestore : deux navigateurs séparés,
//                                            comme le poste de l'enseignant·e et un Chromebook
//   node outils/verifier_site.mjs firebase mesure   idem, collecte allumée (questionnaire, export)
//
// Prérequis : Node.js, puis `npm install playwright` dans ce dossier (une fois).
// Le test crée une séance, fait jouer une équipe de bout en bout, vérifie que
// l'enseignant·e la suit en direct, envoie un message, puis efface la séance.
// Il enregistre des captures dans outils/captures/.

import { createServer } from 'node:http';
import { readFile, mkdir, readdir } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { creerFauxFirebase, MODULES } from './faux-firebase/serveur.mjs';

let chromium;
try { ({ chromium } = await import('playwright')); }
catch { console.error('Playwright manque : lance « npm install » puis « npx playwright install chromium » dans ce dossier.'); process.exit(1); }

const ICI = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ICI, '..', 'public');
const CAPTURES = join(ICI, 'captures');
const MODE = process.argv[2] === 'firebase' ? 'firebase' : 'local';
const MESURE = process.argv.includes('mesure');
// « images » : l'ancien mode des images à venir (retirées le 2 janv. 2027) ; il rejoue la séance locale, comme le mode
// par défaut. Gardé pour le parcours de GitHub.
const IMAGES = process.argv.includes('images');
await mkdir(CAPTURES, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };
const fauxFb = creerFauxFirebase();
// Les tests ne touchent jamais la vraie base : config.js est servi sans sa configuration Firebase (le mode local se
// joue en démonstration ; le mode « firebase » le remplace par le double de Firestore, plus bas).
const sansFirebase = (t) => t.replace(/export const firebase = \{[\s\S]*?\};/, 'export const firebase = {};');
const servir = async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (await fauxFb.router(req, res, url)) return;
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const corps = p === '/js/config.js' ? sansFirebase(await readFile(join(PUBLIC, p), 'utf8')) : await readFile(join(PUBLIC, p));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(corps);
  } catch { res.writeHead(404); res.end('introuvable'); }
};
const serveur = createServer(servir);
await new Promise((r) => serveur.listen(0, r));
const BASE = `http://localhost:${serveur.address().port}`;

let echecs = 0;
const dit = (ok, quoi) => { console.log(`${ok ? '  ✓' : '  ✗'} ${quoi}`); if (!ok) echecs++; };

const navigateur = await chromium.launch();
const CONFIG_FB = `export const firebase = { apiKey:"faux", authDomain:"faux", projectId:"faux", appId:"faux" };
export const versionFirebase = '12.19.0'; export const mesure = ${MESURE}; export const estLocal = false;
export const googleEnseignant = true; export const images = ${IMAGES};`;

const SANS_AIDE = () => { try { localStorage.setItem('forillon:aide', '{"vus":[],"off":true}'); } catch { /* vide */ } };
async function contexte(largeur = 1366, hauteur = 768) {
  // sans service worker : le test « hors ligne » plus bas a son propre contexte
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, locale: 'fr-CA', serviceWorkers: 'block' });
  // les bulles d'aide ont leur propre test, plus bas : ici, elles ne gênent pas les clics
  await ctx.addInitScript(SANS_AIDE);
  // les polices Google ne sont pas nécessaires au test
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  if (MODE === 'local' && IMAGES) {
    const local = sansFirebase(await readFile(join(PUBLIC, 'js', 'config.js'), 'utf8')).replace('export const images = false;', 'export const images = true;');
    await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: local }));
  }
  if (MODE === 'firebase') {
    await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: CONFIG_FB }));
    await ctx.route('**/www.gstatic.com/firebasejs/**', (r) => {
      const corps = MODULES[r.request().url().split('/').pop()];
      return corps ? r.fulfill({ contentType: 'text/javascript', body: corps }) : r.fulfill({ status: 404, body: '' });
    });
  }
  return ctx;
}
const erreurs = [];
const guideDemandePar = new Set();   // les pages qui ont téléchargé le guide (les réponses attendues)
async function page(ctx, chemin, nom) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
  p.on('request', (r) => { if (r.url().endsWith('/contenu/guide.json')) guideDemandePar.add(new URL(p.url()).pathname); });
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts/.test(m.text())) erreurs.push(`${nom} : ${m.text()}`); });
  await p.goto(BASE + chemin);
  return p;
}
const capture = (p, nom) => p.screenshot({ path: join(CAPTURES, `${MODE}-${nom}.png`), fullPage: false });

// L'accessibilité, écran par écran : axe-core, critères WCAG 2.2 de niveaux A et AA. En mode local seulement
// (les écrans sont les mêmes avec le double de Firestore). Un écart = une règle enfreinte sur un écran.
let AxeBuilder = null;
try { ({ default: AxeBuilder } = await import('@axe-core/playwright')); } catch { /* signalé à la fin */ }
const ecartsAxe = [];
let ecransAudites = 0;
async function auditer(p, ecran) {
  if (!AxeBuilder || MODE !== 'local') return;
  // une apparition en fondu (un bravo, un geste reconnu) se lit une fois finie, pas à mi-transparence
  await p.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {}))));
  const analyser = () => new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  let r = await analyser();
  // un écart saisi en pleine transition (survol, couleur qui change) : on regarde une seconde fois, un instant
  // plus tard, et on ne garde que ce qui persiste
  if (r.violations.length) {
    await p.waitForTimeout(500);
    const r2 = await analyser();
    r = { violations: r2.violations.filter((v) => r.violations.some((w) => w.id === v.id)) };
  }
  ecransAudites++;
  for (const v of r.violations) ecartsAxe.push(`${ecran} : ${v.id} — ${v.help} (${v.nodes.length}× ; ex. ${v.nodes[0]?.target.join(' ')})`);
}

console.log(`\nMode ${MODE}${MESURE ? ' + mesure' : ''}${IMAGES ? ' + images' : ''} — ${BASE}`);
const ctxProf = await contexte();
const ctxEleve = MODE === 'local' ? ctxProf : await contexte();

// ---------------------------------------------------------------- l'enseignant·e crée la séance
const prof = await page(ctxProf, '/enseignant.html', 'enseignant');
await prof.waitForSelector('#creer');
if (MESURE) await prof.check('#opt-avis');
dit(MESURE ? !(await prof.isDisabled('#opt-avis')) : !(await prof.locator('#opt-avis').count()),
  MESURE ? 'collecte allumée : le questionnaire peut être activé' : 'collecte éteinte : pas de case « questionnaire » à l’accueil');
await prof.click('#creer');
await prof.waitForSelector('#code-seance');
const code = (await prof.textContent('#code-seance')).trim();
dit(/^[A-HJ-KM-NP-Z2-9]{5}$/.test(code), `séance créée, code ${code}`);
await capture(prof, '01-enseignant-vide');
await auditer(prof, 'enseignant · en direct, sans équipe');

// le code QR : dessiné dans la page, il se lit (jsQR, comme une caméra) et mène au lien direct
const { default: jsQR } = await import('jsqr');
const lireQR = () => prof.evaluate(async () => {
  const n = 400;
  const svg = document.querySelector('.qr').cloneNode(true);
  svg.setAttribute('width', n); svg.setAttribute('height', n);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  const cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, n, n);
  return { n, rgba: Array.from(ctx.getImageData(0, 0, n, n).data) };
});
const pixels = await lireQR();
const qrLu = jsQR(Uint8ClampedArray.from(pixels.rgba), pixels.n, pixels.n);
dit(qrLu?.data === `${BASE}/eleve.html?code=${code}`, `le code QR se lit et mène au lien direct de la séance (lu : ${qrLu?.data ?? 'rien'})`);
await prof.click('[data-qr]');
dit(await prof.locator('.tete-code--qr').count() === 1 && await prof.getAttribute('[data-qr]', 'aria-pressed') === 'true'
  && await prof.evaluate(() => document.activeElement?.matches('[data-qr]')), '« Agrandir le code QR » le montre en grand, et le focus reste sur le bouton');
await capture(prof, '01b-code-qr-grand');
await prof.click('[data-qr]');

// la version du site, en bas de page (js/version.js) : « locale » sur l'ordinateur de travail, sans bande « en développement »
dit((await prof.textContent('.pied-site [data-version]')) === 'Version locale' && !(await prof.locator('.bande-dev').count()),
  'le pied de page dit la version du site (ici : locale)');

// ---------------------------------------------------------------- une équipe rejoint
const suivant = async (p) => { await p.click('#suivant'); await p.waitForTimeout(120); };
const ecrire = async (p, id, texte) => { await p.fill(`[data-rep="${id}"]`, texte); await p.waitForTimeout(60); };
const eleve = await page(ctxEleve, `/eleve.html?code=${code}`, 'équipe');
await eleve.waitForSelector('#f-rejoindre');
dit(await eleve.inputValue('#code') === code, 'le code est prérempli depuis le lien');
await capture(eleve, '02-rejoindre');
await auditer(eleve, 'équipe · rejoindre');
await eleve.check('input[name=nom][value="Orignal"]');
await eleve.click('button[type=submit]');
await eleve.waitForSelector('#titre');
// « Où sommes-nous ? » : la carte du Québec, avant tout (retour d'essai, 21 déc. 2026)
dit((await eleve.textContent('#titre')).includes('Où sommes-nous') && await eleve.locator('svg.carte-qc').count() === 1
  && (await eleve.textContent('.contexte')).includes('péninsule gaspésienne') && await eleve.isHidden('#bandeau-q'),
  "l'équipe Orignal entre sur « Où sommes-nous ? » : Forillon sur la carte du Québec, en quatre phrases");
await capture(eleve, '02a-contexte');
await auditer(eleve, 'équipe · où sommes-nous');
await eleve.click('#suivant');
await eleve.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('La question du jeu'));
dit((await eleve.textContent('#titre')).includes('La question du jeu') && (await eleve.textContent('.grande-q')).includes('droit d') && await eleve.isHidden('#bandeau-q'),
  "l'équipe Orignal entre sur la question du jeu, en grand, avant l'arrivée (Playtest 2)");
await capture(eleve, '02b-question');
await auditer(eleve, 'équipe · la question du jeu');
await eleve.click('#suivant');
await eleve.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('Avant de commencer'));
dit(await eleve.locator('[data-rep="AV1"]').count() === 1 && await eleve.locator('[data-rep="AV2"]').count() === 1 && await eleve.isDisabled('#suivant'),
  'puis les deux questions du début (avant / après) : on ne commence pas sans y répondre');
// « Suivant » touché trop tôt : un bouton désactivé reçoit quand même le pointeur, et le journal le compte
const bSuiv = await eleve.locator('#suivant').boundingBox();
await eleve.mouse.click(bSuiv.x + bSuiv.width / 2, bSuiv.y + bSuiv.height / 2);
await capture(eleve, '02c-avant');
await auditer(eleve, 'équipe · les deux questions du début');
await ecrire(eleve, 'AV1', 'Les animaux et les touristes.');
await ecrire(eleve, 'AV2', 'Non, il faut choisir.');
await eleve.click('#suivant');
await eleve.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('Arriver'));
dit(await eleve.isVisible('#bandeau-q'), "« Commencer » ouvre l'arrivée ; la question reste rappelée en haut");
dit((await eleve.textContent('#minutes')) === '' && await eleve.isHidden('.temps-barre'), 'par défaut, aucun compte à rebours chez les équipes (stressant)');
dit((await eleve.locator('.guide img#garde-portrait').count()) === 1 && (await eleve.getAttribute('#garde-portrait', 'src')).includes('jeanne-contente')
  && !(await eleve.locator('.guide svg').count()),
  'la mission de l’étape, dite par Jeanne ; son visage suit sa réplique (contente à l’arrivée, Playtest 7)');
dit(!(await eleve.locator('img[src*="temporaire"]').count()) && !(await eleve.textContent('.guide .nom')).includes('fictif'),
  'l’arrivée sans image temporaire ; « personnage fictif » n’est plus répété sur chaque écran (dit une fois, au début)');

await prof.waitForSelector('[data-equipe="orignal"]', { timeout: 5000 });
dit(true, "l'enseignant·e voit l'équipe apparaître en direct");

// ---------------------------------------------------------------- un deuxième Chromebook prend le même nom
const ctxAutre = MODE === 'local' ? ctxProf : await contexte();
const autre = await page(ctxAutre, `/eleve.html?code=${code}`, 'autre équipe');
await autre.waitForSelector('#f-rejoindre');
await autre.check('input[name=nom][value="Orignal"]');
await autre.click('button[type=submit]');
await autre.waitForSelector('.erreur');
dit(/déjà pris/.test(await autre.textContent('.erreur')), 'un même nom ne peut pas être pris deux fois');
await auditer(autre, 'équipe · rejoindre, avec une erreur');
await autre.check('input[name=nom][value="Phoque gris"]');
await autre.click('button[type=submit]');
await autre.waitForSelector('#titre');
await autre.click('#suivant');   // où sommes-nous
await autre.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('La question du jeu'));
await autre.click('#suivant');   // la question du jeu, lue
await autre.waitForSelector('[data-rep="AV2"]');
await ecrire(autre, 'AV1', 'La nature.');
await ecrire(autre, 'AV2', 'Oui.');
await autre.click('#suivant');   // les deux questions du début
await autre.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('Arriver'));
dit(true, 'la deuxième équipe entre sous un autre nom');

// ---------------------------------------------------------------- étape 1
// L'action toujours visible : en haut de la page, sans défiler, au-dessus de la barre « Continuer ».
const sansDefiler = (p, sel) => p.evaluate((s) => {
  window.scrollTo(0, 0);
  const e = document.querySelector(s);
  if (!e) return false;
  const haut = e.getBoundingClientRect().top, pied = document.querySelector('.pied')?.getBoundingClientRect().top ?? innerHeight;
  return haut >= 0 && haut + 32 <= pied;
}, sel);
dit(await eleve.isDisabled('#suivant'), "étape 1 : on ne passe pas sans l'hypothèse");
dit(await sansDefiler(eleve, '[data-rep="F1.2"]'), "étape 1 : la case de l'hypothèse se voit sans défiler");
dit(await eleve.locator('#hint [data-aller="F1.2"]').count() === 1, 'étape 1 : la phrase sous « Continuer » mène à la réponse qui manque');
dit((await eleve.textContent('.qe-att')).includes('Donnez une raison'), 'étape 1 : sous la question, « Ce qu’on attend »');
await ecrire(eleve, 'F1.2', 'Non, des familles y vivaient sûrement.');
dit(!(await eleve.isDisabled('#suivant')), "étape 1 : l'hypothèse écrite débloque la suite");
await capture(eleve, '03-arrivee');
await auditer(eleve, 'équipe · étape 1');
await suivant(eleve);

// ---------------------------------------------------------------- étape 2
// les relevés dans une liste, en haut à droite ; chacun se lit, puis son lieu se repère sur la carte (retours d'essai,
// 21 et 22 déc. 2026) ; le jeton s'y pose, le pion y saute ; les questions restent sous la carte
const LIEUX = ['gespeg', 'grave', 'morris', 'rosiers', 'foret', 'foret'];
dit(await eleve.locator('#carnet [data-releve]').count() === 6 && !(await eleve.locator('svg.carte .jeton').count()),
  'étape 2 : six relevés dans la liste, à droite ; aucun jeton sur la carte avant d’en repérer le lieu');
// Playtest 5 : la carte dans la brume ; un lieu trouvé la dissipe sur son secteur (les noms restent lisibles)
dit(await eleve.locator('svg.carte .brume .brume-s').count() === 8 && (await eleve.textContent('.brume-t')).includes('7 secteurs sur 7')
  && await eleve.locator('svg.carte .sect-nom--brume').count() === 7,
  'étape 2 : la carte dans la brume (sept secteurs et Gespe’gewa’gi), les noms restent lisibles (Playtest 5)');
dit(await eleve.locator('svg.carte.carte--matin .journee .voile').count() === 1 && await eleve.locator('svg.carte .astre--soleil').count() === 1,
  'étape 2 : la journée commence ; le matin, un voile doré sur la carte et le soleil près du cartouche (Playtest 7)');
// répondre à Jeanne (Playtest 7) : par où commencer la tournée ; la réponse range les relevés
dit(await eleve.locator('#guide-choix [data-choix]').count() === 2 && (await eleve.textContent('#guide-txt')).includes('par où')
  && (await eleve.getAttribute('#garde-portrait', 'src')).includes('jeanne-curieuse'),
  'étape 2 : Jeanne demande par où commencer la tournée ; deux réponses, son visage curieux (Playtest 7)');
await eleve.click('[data-choix="marche:foret"]'); await eleve.waitForTimeout(80);
const ordre2 = await eleve.$$eval('#carnet [data-releve]', (l) => l.map((b) => b.dataset.releve).join(''));
dit(ordre2 === '024513' && await eleve.isHidden('#guide-choix') && (await eleve.textContent('#guide-txt')).includes('Rivière-Morris'),
  'étape 2 : la réponse range les relevés (la forêt d’abord) et Jeanne y répond ; chaque relevé garde son numéro');
await eleve.click('#carnet [data-releve="0"]'); await eleve.waitForTimeout(60);
dit(await eleve.isVisible('#carnet .reperer') && !(await eleve.locator('[data-rep="F2.1"]').count())
  && (await eleve.textContent('#carnet .trouve')).includes('Gespe'),
  'étape 2 : un relevé ouvert se lit à droite, avec sa tâche : repérer son lieu (sa question attend)');
dit((await eleve.getAttribute('#garde-portrait', 'src')).includes('jeanne-curieuse'), 'étape 2 : une tâche à faire, Jeanne est curieuse');
dit(await eleve.locator('#carnet .decor svg').count() === 1, 'étape 2 : un décor dessiné en tête du relevé (lot 3)');
// « Sons et curseur » : les sons coupés par défaut ; le curseur forestier sur la carte seulement, jamais dans les réponses
const curseurs = await eleve.evaluate(() => [getComputedStyle(document.querySelector('svg.carte')).cursor,
  getComputedStyle(document.querySelector('svg.carte [data-reperer="grave"]')).cursor, getComputedStyle(document.querySelector('#carnet .trouve p, #app p')).cursor]);
dit(await eleve.locator('.effets-c [data-effet="sons"]:not(:checked)').count() === 1 && await eleve.locator('.effets-c [data-effet="curseur"]:checked').count() === 1
  && curseurs[0].includes('curseur-fleche') && curseurs[1].includes('curseur-main') && !curseurs[2].includes('curseur'),
  'équipe : « Sons et curseur » en haut ; sons coupés par défaut ; le curseur forestier sur la carte, pas dans les réponses');
// le mode léger (Playtest 7) : à la main, dans le même menu ; la carte perd ses filtres (crayon, flou), son voile, ses vagues
await eleve.click('.effets-c summary'); await eleve.check('[data-effet="leger"]');
const leger = await eleve.evaluate(() => [document.documentElement.hasAttribute('data-leger'),
  getComputedStyle(document.querySelector('svg.carte .cote')).filter, getComputedStyle(document.querySelector('svg.carte .vagues')).display]);
await eleve.uncheck('[data-effet="leger"]'); await eleve.keyboard.press('Escape');
dit(leger[0] && leger[1] === 'none' && leger[2] === 'none' && !(await eleve.evaluate(() => document.documentElement.hasAttribute('data-leger'))),
  'équipe : le mode léger (pour un appareil lent) enlève les filtres et les vagues de la carte ; il s’éteint aussi (Playtest 7)');
await eleve.click('svg.carte [data-reperer="grave"]'); await eleve.waitForTimeout(40);
await eleve.click('svg.carte [data-reperer="ship"]'); await eleve.waitForTimeout(40);
dit((await eleve.textContent('#carnet .reperer-rate')).includes('Indice'), 'étape 2 : après deux essais ratés, un indice précis');
await eleve.click('svg.carte [data-reperer="gespeg"]'); await eleve.waitForTimeout(80);
dit(await eleve.locator('svg.carte .jeton').count() === 1 && await eleve.locator('svg.carte .carte-pion').count() === 1
  && await eleve.locator('.q-sous [data-rep="F2.1"]').count() === 1,
  'étape 2 : le lieu trouvé, le jeton se pose, le pion de l’équipe y saute, et la question arrive sous la carte');
dit(await eleve.locator('svg.carte .brume-s--leve').count() === 1 && await eleve.locator('svg.carte .brume-s:not(.brume-s--leve)').count() === 7
  && (await eleve.textContent('#guide-txt')).includes('La brume se lève') && (await eleve.getAttribute('#garde-portrait', 'src')).includes('jeanne-contente'),
  'étape 2 : le lieu trouvé, la brume s’y lève (Jeanne est contente) ; elle reste sur les secteurs pas encore trouvés');
for (let i = 1; i < 6; i++) {
  await eleve.click(`#carnet [data-releve="${i}"]`); await eleve.waitForTimeout(40);
  await eleve.click(`svg.carte [data-reperer="${LIEUX[i]}"]`); await eleve.waitForTimeout(40);
}
dit(!(await eleve.locator('svg.carte .brume-s:not(.brume-s--leve)').count()) && (await eleve.textContent('.brume-t')).includes('tout le territoire'),
  'étape 2 : les six lieux trouvés, la brume se lève sur tout le territoire');
// le look RPG (Playtest 6) : la quête, Jeanne dans sa boîte de dialogue, le journal de quête et le sac de terrain
dit((await eleve.textContent('#titre .quete-n')).includes('Quête II') && await eleve.locator('.guide #guide-tout').count() === 1
  && /Quête 2 sur \d/.test(await eleve.textContent('#prog')),
  'look RPG : la quête II, et Jeanne dans sa boîte de dialogue (« Tout afficher »)');
dit((await eleve.textContent('#carnet .collecte .objectifs')).includes('6 sur 6'), 'look RPG : le journal de quête coche « Trouver les lieux des relevés » (6 sur 6)');
await eleve.click('[data-carnet-onglet="sac"]');
dit(await eleve.locator('#carnet .collecte .sac .sac-o:not(.sac-o--vide)').count() === 6
  && (await eleve.getAttribute('[data-carnet-onglet="sac"]', 'aria-selected')) === 'true',
  'look RPG : le sac de terrain contient les six relevés trouvés');
await eleve.click('[data-carnet-onglet="journal"]');
dit(!(await eleve.locator('#app a[href^="http"]').count()) && /^Source\s:/.test(await eleve.textContent('#carnet .trouve .ref-src')),
  'étape 2 : la source nommée sous le relevé (retour d’expert, 4 déc.), mais aucun lien externe chez les équipes (ils restent dans le dossier)');
// la carte est dessinée pour le jeu (pas une image à faire autoriser) : toujours là, qui change avec la ligne
dit(await eleve.locator('svg.carte').count() === 1 && await eleve.locator('svg.carte .maison').count() === 6
  && await eleve.locator('svg.carte .jeton').count() === 6,
  'étape 2 : la carte schématique, ses six villages habités, et les six jetons posés');
const txtMarche = await eleve.textContent('#app');
dit(!/expropri|brûl|laissez-passer|kiosque/i.test(txtMarche), 'étape 2 : les familles sont là, leur départ reste caché (le choc est pour l’étape 5)');
dit(await sansDefiler(eleve, '#carnet [data-releve="0"]'), 'étape 2 : la liste des relevés, en haut à droite, sans défiler');
await eleve.click('#carnet [data-releve="1"]');
dit((await eleve.textContent('#carnet .trouve h3')).includes('Grande-Grave') && (await eleve.textContent('#carnet .trouve .sur')).includes('6 sur 6'),
  'étape 2 : rouvrir un relevé déjà repéré le remontre, sans le défaire');
dit(!(await eleve.isDisabled('#suivant')) && await eleve.locator('.plus-loin [data-rep="F2.1"]').count() === 1
  && await eleve.locator('.plus-loin [data-rep="F2.4"]').count() === 1,
  'étape 2 : en 50 min, les deux questions sont facultatives, à part : les six relevés suffisent');
dit((await eleve.textContent('.plus-loin summary')).includes('Quêtes secondaires') && (await eleve.textContent('.plus-loin')).includes('Le nom du territoire')
  && await eleve.locator('#carnet .collecte .objectifs--sq li').count() === 2,
  'étape 2 : les questions facultatives deviennent des quêtes secondaires, avec un titre court, aussi dans le journal (Playtest 7)');
await ecrire(eleve, 'F2.1', "Gespe'gewa'gi, le territoire des Mi'gmaq.");
await ecrire(eleve, 'F2.4', 'Des maisons, des chalets, des commerces, des églises et des écoles.');
dit(!(await eleve.isDisabled('#suivant')), 'étape 2 : relevés et réponses débloquent le dossier');
await capture(eleve, '04-exploration');
await auditer(eleve, 'équipe · étape 2, carte et relevé');
await suivant(eleve);

// ---------------------------------------------------------------- étape 3
dit(await eleve.locator('#guide-choix [data-choix]').count() === 2,
  'étape 3 : Jeanne demande ce que l’équipe lit en premier (Playtest 7)');
await eleve.click('[data-choix="dossier:voix"]'); await eleve.waitForTimeout(80);
dit((await eleve.getAttribute('.docs .doc >> nth=0', 'data-doc')) === 'd3' && (await eleve.textContent('#guide-txt')).includes('trois documents'),
  'étape 3 : les voix d’abord : le témoignage passe en tête du dossier ; Jeanne redit la tâche');
for (const d of ['d2', 'd3', 'd5']) await eleve.click(`[data-doc="${d}"]`);
dit(await eleve.isDisabled('#suivant') && await eleve.locator('#carnet [data-rep="F3.4"]').count() === 1 && !(await eleve.locator('[data-doc="d6"]').count()),
  'étape 3 : avant le verdict, l’équipe dit pourquoi ces trois documents (le laissez-passer, lui, attend l’étape 5)');
await ecrire(eleve, 'F3.4', 'Le tableau compte les maisons, le témoignage dit ce que les familles ont perdu, et les deux sources donnent les nombres.');
await suivant(eleve);
dit(await eleve.locator('.verdicts:not(.verdicts--tous) .verdict').count() === 3 && !(await eleve.locator('.doc').count())
  && (await eleve.textContent('.justif-avant')).includes('Le tableau compte'), 'étape 3 : les trois verdicts, sous la justification écrite avant, puis les onze à relire');
dit((await eleve.textContent('.verdicts')).includes('Bon choix') && await eleve.locator('.manques').count() === 1,
  'étape 3 : chaque verdict dit « bon choix » ou « pas utile », et les bons documents manqués sont nommés');
dit(await eleve.locator('.bravo').count() === 1 && (await eleve.textContent('.bravo .bravo-sur')).includes('Haut fait'),
  'étape 3 : un « haut fait » nomme le geste, sans score (Playtest 7)');
await ecrire(eleve, 'F3.2', 'Les deux : elles ne parlent pas des mêmes personnes.');
await capture(eleve, '05-dossier');
await auditer(eleve, 'équipe · étape 3, verdicts');
await suivant(eleve);

// ---------------------------------------------------------------- étape 4
// le secteur d'abord, puis sa zone (Playtest 2) ; la ligne ne s'arrête pas avant le minimum
const zoner = async (s, z) => { await eleve.click(`.trace-carte [data-sect="${s}"]`); await eleve.waitForTimeout(60); await eleve.click(`[data-zone="${z}"]`); await eleve.waitForTimeout(60); };
dit(await eleve.locator('svg.carte .sect[data-sect]').count() === 7 && (await eleve.textContent('.panneau-s')).includes('7 à décider'),
  'étape 4 : sept secteurs à décider, rien n’est zoné d’avance');
dit(await eleve.locator('svg.carte.carte--jour').count() === 1 && await eleve.locator('#guide-choix [data-choix]').count() === 2,
  'étape 4 : plein jour sur la carte (aucun voile) ; Jeanne demande ce que l’équipe veut regarder en premier (Playtest 7)');
await eleve.click('[data-choix="trace:familles"]'); await eleve.waitForTimeout(80);
dit((await eleve.textContent('.panneau-s')).includes('Grande-Grave') && (await eleve.textContent('#guide-txt')).includes('Grande-Grave'),
  'étape 4 : « les familles » ouvre Grande-Grave ; la zone reste à choisir');
await eleve.click('[data-carnet-onglet="faits"]');
dit(await eleve.locator('#carnet .faits .fait-l').count() >= 1 && !/sur \d+/.test(await eleve.textContent('#carnet .faits'))
  && (await eleve.getAttribute('[data-carnet-onglet="faits"]', 'aria-selected')) === 'true',
  'étape 4 : l’onglet « Hauts faits » montre ceux obtenus, sans total ni liste d’avance (Playtest 7)');
await eleve.click('[data-carnet-onglet="journal"]');
dit((await eleve.textContent('.encadre--corridor')).includes('corridor') && (await eleve.textContent('.encadre--regle')).includes('Ce n\'est pas une règle du jeu')
  && (await eleve.textContent('#titre')).includes('Tracer votre ligne'),
  'étape 4 : « Prendre position » commence par le corridor défini et la règle de 1970, en information');
await eleve.click('.trace-carte [data-sect="rosiers"]');
dit((await eleve.textContent('.panneau-s')).includes('Cap-des-Rosiers') && await eleve.locator('[data-zone]').count() === 5
  && await eleve.locator('.choix-z .choix-ex').count() === 5,
  'étape 4 : toucher un secteur ouvre ses cinq choix, chacun avec un exemple concret, à côté de la carte');
await eleve.click('[data-zone="village"]');
dit(await eleve.locator('.effet').count() === 1, 'étape 4 : le geste affiche aussitôt sa conséquence');
dit(await eleve.locator('svg.carte .sect--balaye[data-sect="rosiers"]').count() === 1, 'étape 4 : la zone posée balaie son secteur (Playtest 5)');
dit(await eleve.locator('.jauges [role="meter"]').count() === 3 && /monte/.test(await eleve.textContent('.jauges'))
  && (await eleve.textContent('.jauges-n')).includes('ne se mesure pas'),
  'étape 4 : trois jauges de compromis (nature, familles, visiteurs) disent ce qui monte ; Gespe’gewa’gi ne se mesure pas (Playtest 5)');
dit((await eleve.textContent('.panneau-s')).includes('L\'Anse-au-Griffon'), 'étape 4 : un secteur décidé, le suivant à décider se présente');
await zoner('foret', 'sauvage');
await zoner('morris', 'hors');
dit(await eleve.locator('.trace-effet .relance').count() === 1, 'étape 4 : le corridor casse : la seule relance du tracé');
await ecrire(eleve, 'F4.3', 'On garde Cap-des-Rosiers en zone village, le corridor reste continu.');
dit(await eleve.isDisabled('#suivant') && (await eleve.textContent('#hint')).includes('secteurs à décider'),
  'étape 4 : pas de ligne arrêtée tant que des secteurs restent à décider');
for (const [s, z] of [['anse', 'sauvage'], ['morris', 'sauvage'], ['penouille', 'plein'], ['grave', 'village'], ['ship', 'hors']]) await zoner(s, z);
dit(await eleve.isDisabled('#suivant') && (await eleve.textContent('#hint')).includes('préservation'),
  'étape 4 : ni la phrase ni les sept zones ne suffisent sans un secteur en préservation');
await zoner('anse', 'preservation');
dit(!(await eleve.isDisabled('#suivant')), 'étape 4 : sept secteurs décidés, un en préservation, la phrase écrite : la ligne peut s’arrêter');
dit(await eleve.locator('svg.carte .maison--vide').count() === 3, 'étape 4 : la carte barre les villages vidés (ici trois)');
// après un geste, sans toucher au défilement : la carte, ses choix, la conséquence et la question, d'un seul regard
const enVue = (p, sel) => p.evaluate((x) => {
  const b = document.querySelector(x)?.getBoundingClientRect(), pied = document.querySelector('.pied')?.getBoundingClientRect().top ?? innerHeight;
  return !!b && b.top >= 0 && b.top + 32 <= pied;
}, sel);
const vus4 = [await enVue(eleve, '.trace-effet .effet'), await enVue(eleve, '#carnet [data-rep="F4.3"]'), await enVue(eleve, '.trace-carte svg.carte'),
  await enVue(eleve, '[data-zone="preservation"]')];
if (!vus4.every(Boolean)) console.log('  · en vue (effet, question, carte, choix) :', vus4.join(' '), await eleve.evaluate(() => scrollY));
dit(vus4.every(Boolean), 'étape 4 : la carte, ses choix, la conséquence et la question se voient ensemble, sans défiler');
await capture(eleve, '06-trace');
await auditer(eleve, 'équipe · étape 4, tracé et conséquence');
await suivant(eleve);   // « Arrêter cette ligne »
dit((await eleve.textContent('.sceau-z .sceau').catch(() => '')).includes('Ligne arrêtée'), 'étape 4 : la ligne arrêtée, un sceau se pose (Playtest 5)');

// ---------------------------------------------------------------- étape 4, suite : les points de vue (étapes 4 et 5 fusionnées)
dit((await eleve.textContent('#titre')).includes('Entendre d\'autres points de vue') && await eleve.isDisabled('#suivant')
  && await eleve.isVisible('[data-pov-suivant]') && await eleve.locator('#hint [data-vers-pov]').count() === 1,
  'étape 4 : la ligne arrêtée, la même étape passe aux points de vue, avec leur propre bouton (pas celui du bas)');
await eleve.click('[data-pov-suivant]'); await eleve.waitForTimeout(120);
// points de vue piochés (Playtest 5) : la carte suivante se pioche après la réaction (on change ou on garde, et pourquoi)
const reagir = async (r, p) => { await eleve.click(`[data-reaction="${r}"]`); await eleve.waitForTimeout(40); await eleve.click(`[data-raison="${p}"]`); await eleve.waitForTimeout(60); };
dit(await eleve.isDisabled('[data-pov-suivant]') && await eleve.locator('.reaction [data-reaction]').count() === 2
  && await eleve.locator('.reaction [data-raison]').count() === 5 && (await eleve.textContent('#hint')).includes('Réagissez'),
  'étape 4 : la carte suivante attend la réaction de l’équipe (on change ou on garde, et pourquoi)');
await reagir('garde', 'corridor');
dit(!(await eleve.isDisabled('[data-pov-suivant]')) && (await eleve.textContent('.pov-carte .pov-tampon')).includes('Gardé'),
  'étape 4 : la réaction donnée, un tampon se pose sur la carte jouée, et la suivante se pioche');
dit(!(await eleve.textContent('#app')).toLowerCase().includes('complication')
  && (await eleve.textContent('.comp .sur')).includes('Point de vue 1 sur 4'), 'étape 4 : « D\'autres points de vue », le mot « complication » n\'apparaît plus');
dit(await sansDefiler(eleve, '#carnet .comp') && await sansDefiler(eleve, '[data-sect]'),
  'étape 4 : le point de vue arrive à droite, la carte à retoucher reste visible sans défiler');
dit((await eleve.textContent('#carnet .changez')).includes('Changez-vous votre tracé') && await eleve.locator('#carnet .changez-s [data-sect]').count() === 2
  && await eleve.locator('svg.carte .sect-touche').count() >= 1,
  'étape 4 : « Changez-vous votre tracé ? », avec les secteurs que ce point de vue touche, marqués sur la carte');
dit(await eleve.locator('.plus-loin [data-rep="F5.1"]').count() === 1 && await eleve.locator('.q-sous .qe--bientot').count() === 1,
  'étape 4 : la question de la route, facultative, est à part ; la question requise à venir garde sa place sous la carte');
await ecrire(eleve, 'F5.1', 'Moins bien : la route coupe les passages des animaux.');
for (const [r, p] of [['change', 'familles'], ['garde', 'region'], ['change', 'gespeg']]) {   // points de vue 2 à 4
  await eleve.click('[data-pov-suivant]'); await eleve.waitForTimeout(80); await reagir(r, p);
}
dit(await eleve.locator('.pov-carte .pov-tampon').count() === 4, 'étape 4 : les quatre cartes jouées portent leur tampon');
await eleve.click('[data-pov="0"]');
dit((await eleve.textContent('#carnet .comp h3')).includes('route 132'), 'étape 4 : un point de vue déjà lu se relit (1, 2, 3, 4)');
await eleve.click('[data-pov="3"]');
await eleve.click('.trace-carte [data-sect="penouille"]');
await eleve.click('[data-zone="sauvage"]');
dit(await eleve.locator('.trace-effet .effet').count() === 1, 'étape 4 : un geste après le point de vue affiche ce qu’il change');
dit(await eleve.isDisabled('#suivant'), 'étape 4 : la question requise du dernier point de vue retient l’équipe');
await ecrire(eleve, 'F5.4', "Les Mi'gmaq, depuis des temps immémoriaux.");
await capture(eleve, '07-complications');
await auditer(eleve, 'équipe · étape 4, points de vue');
await suivant(eleve);

// ---------------------------------------------------------------- avant l'étape 5 : le cadenas des archives (Playtest 5)
await eleve.waitForSelector('.cad');
dit((await eleve.textContent('#titre')).includes('archives') && await eleve.isDisabled('#suivant') && await eleve.locator('.cad [data-chiffre]').count() === 9,
  'avant l’étape 5 : les archives de 1970 sont sous clé (trois codes, neuf chiffres)');
await eleve.click('[data-cad-essayer]'); await eleve.waitForTimeout(150);
dit(await eleve.locator('.cad-ou').count() === 3 && await eleve.locator('.cad-relire').count() === 3 && !(await eleve.locator('[data-cad-sans]').count()),
  'cadenas : après un essai raté, « Où chercher » et le point de vue à relire, sous chaque code ; pas encore d’ouverture sans code');
for (const [g, v] of [[0, '225'], [1, '18']]) for (let d = 0; d < v.length; d++) await eleve.fill(`[data-chiffre="${g}:${d}"]`, v[d]);
for (let k = 0; k < 3; k++) await eleve.click('[data-roue="2:2"][data-sens="-1"]');   // 1900 → 1970 (0, 9, 8, 7)
for (let k = 0; k < 3; k++) await eleve.click('[data-roue="2:3"][data-sens="1"]');    // 1970 → 1973
dit(await eleve.inputValue('[data-chiffre="2:2"]') === '7' && await eleve.inputValue('[data-chiffre="2:3"]') === '3', 'cadenas : les roues tournent (▲ ▼), et on peut aussi taper');
await capture(eleve, '07b-cadenas');
await auditer(eleve, 'équipe · cadenas des archives');
await eleve.click('[data-cad-essayer]');
await eleve.waitForSelector('.deux-cartes', { timeout: 6000 });
dit((await eleve.textContent('#titre')).includes('Découvrir la décision de 1970'), 'cadenas : le bon code ouvre les archives, et l’étape 5 apparaît');

// ---------------------------------------------------------------- l'enseignant·e suit, et envoie un message
await prof.click('[data-equipe="orignal"]');
await prof.waitForSelector('#detail');
const detail = await prof.textContent('#detail');
dit(detail.includes('la route coupe les passages'), "l'enseignant·e lit les réponses de l'équipe en direct");
await capture(prof, '08-enseignant-direct');
await auditer(prof, 'enseignant · en direct, détail d’une équipe');
// la grille d'observation (gardée dans ce navigateur) et les mesures de l'équipe, en direct
await prof.check('#detail [data-obs="participe"][data-pour="orignal"]');
await prof.waitForTimeout(150);
dit(await prof.isChecked('#detail [data-obs="participe"]') && await prof.evaluate(() => document.activeElement?.matches('[data-obs="participe"]')),
  'la grille d’observation se coche dans le détail de l’équipe, et la case garde le focus');
await prof.click('#detail .obs-m summary');
const mesDetail = await prof.textContent('#detail .obs-m');
dit(mesDetail.includes('Tout le monde participe') && /Points de vue relus\s*[1-9]/.test(mesDetail) && mesDetail.includes('Avant / après'),
  'le détail montre ses mesures, en direct : la grille, les points de vue relus, l’avant / après');
// le « bravo » : l'enseignant·e salue une réponse, l'équipe le voit tout de suite, sans score
await prof.click('#detail [data-bravo="F5.4"]');
await eleve.waitForSelector('.bravo--ens', { timeout: 5000 });
dit((await eleve.textContent('.bravo--ens')).includes('Ce territoire a déjà un nom'), 'un « bravo » de l’enseignant·e arrive chez l’équipe, avec sa question');
await prof.waitForSelector('#detail [data-bravo="F5.4"][aria-pressed="true"]');
await capture(eleve, '08c-bravo-equipe');
await auditer(eleve, 'équipe · bravo de l’enseignant·e');
await prof.click('#detail [data-bravo="F1.2"][data-k="preciser"]');
await eleve.waitForFunction(() => document.querySelector('.bravo--ens')?.textContent.includes('À préciser'), null, { timeout: 5000 });
await prof.waitForSelector('#detail [data-bravo="F1.2"][data-k="preciser"][aria-pressed="true"]');
dit(true, 'un retour précis (« À préciser ») arrive chez l’équipe, avec sa question');
await prof.click('[data-signal="temps"]');
await eleve.waitForSelector('#signal:not([hidden])', { timeout: 5000 });
dit((await eleve.textContent('#signal')).includes('5 minutes'), 'le message de l’enseignant·e arrive chez l’équipe');
await capture(eleve, '09-signal');
await auditer(eleve, 'équipe · message à la classe');
await eleve.click('[data-fermer-signal]');
// un message écrit par l'enseignant·e : il arrive tel quel, et le HTML ne s'exécute pas
dit(!(await prof.isVisible('#f-signal [name=texte]')), '« less is more » : le message écrit attend, replié, sous les messages prêts');
await prof.click('details.msg-perso > summary');
await prof.fill('#f-signal [name=texte]', 'Relisez la consigne <b>maintenant</b>');
await prof.click('#f-signal button[type=submit]');
await eleve.waitForFunction(() => document.querySelector('#signal')?.textContent.includes('Relisez la consigne'), null, { timeout: 5000 });
dit(!(await eleve.locator('#signal b').count()), 'un message écrit par l’enseignant·e arrive chez l’équipe, sans HTML actif');
await eleve.click('[data-fermer-signal]');

// ---------------------------------------------------------------- les réglages, en pleine partie
// Orignal est au bilan (étape 5), Phoque gris encore à l'arrivée (étape 1).
await prof.click('[data-onglet="reglages"]');
await prof.waitForSelector('.rg-barre');
dit(await prof.inputValue('[data-min="dossier"]') === '8', 'réglages : la séance part du format standard, 50 min (8 min au dossier)');
dit(!(await prof.isVisible('[data-etatq="F1.2"]')) && await prof.isVisible('[data-format="standard"]'),
  'réglages : d’abord la durée ; le reste attend, replié, sous « Réglages avancés »');
await prof.click('details.rg-avance > summary');
dit(!(await prof.isVisible('[data-etatq="F4.5"]')), 'documents en option : leurs questions restent cachées tant que l’option n’est pas choisie');
await prof.check('[data-option="nature-sauvage"]');
await prof.waitForSelector('[data-etatq="F4.5"][value="facultative"]:checked');
dit(true, 'documents en option : l’interrupteur ajoute leurs questions, facultatives');
await prof.uncheck('[data-option="nature-sauvage"]');
await prof.waitForSelector('[data-etatq="F4.5"]', { state: 'detached' });
await prof.check('[data-etatq="F1.2"][value="facultative"]');
await prof.selectOption('#f-ajout select[name=etape]', 'arrivee');
await prof.fill('#f-ajout textarea[name=q]', 'Quel animal de Forillon choisiriez-vous comme emblème ?');
await prof.fill('#f-ajout textarea[name=reponse]', 'Toute réponse justifiée.');
await prof.click('#f-ajout button[type=submit]');
await prof.waitForSelector('.rg-q--ajout');
await prof.fill('[data-min="arrivee"]', '2');
await prof.click('details.rg-groupe[data-k="rg|Documents de terrain (les relevés, étape 2)"] > summary');
await prof.click('details.rg-item[data-k="rg|releves|0"] > summary');
await prof.fill('[data-corr="releves|0|t"]', 'Relevé corrigé pour le test');
await prof.fill('[data-raison="releves|0|t"]', 'Essai de correction');
await prof.click('details.rg-groupe[data-k="rg|Questions et réponses attendues"] > summary');
await prof.click('details.rg-item[data-k="rg|banque|F2.1"] > summary');
await prof.fill('[data-corr="banque|F2.1|reponse"]', 'Réponse attendue corrigée pour le test');
await prof.check('[data-temps-equipes]');
dit((await prof.textContent('#ed-etat')).includes('pas encore appliqués'), 'réglages : rien ne part avant « Appliquer »');
await capture(prof, '08b-reglages');
await auditer(prof, 'enseignant · réglages, sections ouvertes');
await prof.click('[data-ed="appliquer"]');
await prof.waitForFunction(() => document.querySelector('#ed-etat')?.textContent.includes('Appliqué'));
dit(true, 'réglages appliqués à la séance');
// l'aperçu élève : le jeu tel que les équipes le voient, avec ces réglages, sans séance ni équipe
{
  const [ap] = await Promise.all([ctxProf.waitForEvent('page'), prof.click('[data-apercu="brouillon"]')]);
  ap.on('pageerror', (e) => erreurs.push(`aperçu : ${e.message}`));
  await ap.waitForSelector('#titre');
  // l'aperçu montre d'abord « Où sommes-nous ? », puis les deux questions du début, sans rien exiger, puis l'arrivée
  dit((await ap.textContent('#titre')).includes('Où sommes-nous'), 'aperçu élève : « Où sommes-nous ? » d’abord');
  await ap.click('#suivant');
  await ap.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('Avant de commencer'));
  dit(!(await ap.isDisabled('#suivant')), 'aperçu élève : les deux questions du début, sans rien exiger');
  await ap.click('#suivant');
  await ap.waitForFunction(() => document.querySelector('#titre')?.textContent.includes('Arriver'));
  const equipesDeLaSeance = () => prof.evaluate(async (cd) => (await (await import('./js/donnees.js')).lireCollection(`seances/${cd}/equipes`)).length, code);
  const nEquipes = await equipesDeLaSeance();
  dit((await ap.textContent('.apercu-bande')).includes('Rien n') && (await ap.textContent('#scene')).includes('Quel animal de Forillon')
    && await ap.isHidden('#etat-envoi'), 'aperçu élève : la question ajoutée est là ; « rien n’est enregistré »');
  await ap.click('[data-etape="3"]');
  await ap.waitForTimeout(150);
  dit((await ap.textContent('#titre')).includes('Prendre position') && await ap.locator('[data-sect]').count() > 0,
    'aperçu élève : toutes les étapes s’ouvrent d’un clic (ici, « Prendre position »)');
  dit(!(await ap.locator('.rattrapage').count()) && !(await ap.textContent('#scene')).includes('À rattraper'),
    'aperçu élève : pas de « À rattraper » (les questions des étapes d’avant ne se mêlent pas à l’étape montrée)');
  await ap.waitForTimeout(400);
  dit(nEquipes === 2 && await equipesDeLaSeance() === nEquipes, 'aperçu élève : aucune équipe n’est créée dans la séance');
  await ap.close();
}
// la séance telle qu'une équipe la lit : la question ajoutée, mais aucune réponse attendue
const vueEquipe = await autre.evaluate(async (cd) => JSON.stringify(await (await import('./js/donnees.js')).lire(`seances/${cd}`)), code);
dit(vueEquipe.includes('Quel animal de Forillon') && !vueEquipe.includes('Toute réponse justifiée')
  && !vueEquipe.includes('Réponse attendue corrigée pour le test') && !vueEquipe.includes('"reponse"'),
  'les réponses attendues (question ajoutée, réponse corrigée) ne sont pas dans la séance que lisent les équipes');
if (MODE === 'firebase') {
  const prive = JSON.stringify(fauxFb.lire(`seances/${code}/prive/reponses`));
  dit(prive.includes('Toute réponse justifiée') && prive.includes('Réponse attendue corrigée pour le test'),
    'elles sont à part, dans le document que seul·e l’enseignant·e lit');
}

await autre.waitForSelector('text=Quel animal de Forillon', { timeout: 5000 });
dit(true, 'la question ajoutée arrive en direct chez l’équipe à l’arrivée');
dit((await autre.textContent('#scene')).includes('facultative'), 'la question rendue facultative est marquée comme telle');
dit(await autre.isDisabled('#suivant'), 'la question ajoutée, requise, retient l’équipe');
dit(/Il reste environ|Moins d.une minute|Temps prévu dépassé/.test(await autre.textContent('#minutes'))
  && (await autre.getAttribute('#minutes', 'title')).includes('2 min'), '« Montrer le temps aux équipes » allumé : l’équipe voit le temps qui reste, selon les nouvelles minutes');
await autre.fill('[data-rep^="A"]', 'Le fou de Bassan, il est partout sur les falaises.');
await autre.waitForTimeout(80);
dit(!(await autre.isDisabled('#suivant')), 'répondre à la question ajoutée suffit (F1.2 est facultative)');
await suivant(autre);
await autre.click('[data-releve="0"]');
await autre.waitForTimeout(100);
dit((await autre.textContent('.trouve h3')).includes('Relevé corrigé pour le test'), 'la correction du contenu s’affiche chez l’équipe');
await capture(autre, '09b-reglages-eleve');

await eleve.waitForSelector('.rattrapage', { timeout: 5000 });
dit((await eleve.textContent('.rattrapage')).includes('Quel animal'), 'l’équipe déjà plus loin la retrouve dans « À rattraper »');
await capture(eleve, '09c-rattrapage');
await auditer(eleve, 'équipe · à rattraper');
await eleve.fill('.rattrapage [data-rep^="A"]', "L'orignal.");

await prof.click('[data-ed="garder"]');
await prof.waitForFunction(() => document.querySelector('#ed-etat')?.textContent.includes('votre version'));
dit(true, 'les réglages s’enregistrent aussi comme version de l’enseignant·e');
const [dlR] = await Promise.all([prof.waitForEvent('download'), prof.click('[data-ed="exporter"]')]);
const exporte = JSON.parse(await (await import('node:fs/promises')).readFile(await dlR.path(), 'utf8'));
dit(exporte.ajouts.length === 1 && exporte.corrections[0]?.original && exporte.corrections[0].raison === 'Essai de correction'
  && !/Orignal|Phoque|fou de Bassan/.test(JSON.stringify(exporte)), 'l’export garde ajouts et corrections (avec l’original), sans réponse d’équipe');

// le chrono de la classe
await prof.click('[data-onglet="direct"]');
await prof.waitForSelector('[data-chrono="pause"]', { timeout: 8000 });
dit(true, 'le chrono de la classe a démarré avec la première équipe');
await prof.click('[data-chrono="pause"]');
await autre.waitForFunction(() => document.querySelector('#minutes')?.textContent.includes('En pause'), null, { timeout: 5000 });
dit(true, 'pause : les équipes voient « En pause »');
await prof.waitForSelector('[data-chrono="reprendre"]');
await prof.click('[data-chrono="reprendre"]');
await autre.waitForFunction(() => !document.querySelector('#minutes')?.textContent.includes('En pause'), null, { timeout: 5000 });
dit(true, 'reprise : le compte à rebours repart');
await prof.waitForSelector('[data-minutes="marche"][data-delta="5"]');
await prof.click('[data-minutes="marche"][data-delta="5"]');
await autre.waitForFunction(() => document.querySelector('#minutes')?.title.includes('12 min'), null, { timeout: 5000 });
dit(true, '« +5 min » allonge l’étape de la classe, chez les équipes aussi');

// avancer ensemble (le rythme de l'enseignant·e) : l'équipe en avance attend l'ouverture de l'étape suivante
await prof.click('input[data-rythme]');
await eleve.waitForFunction(() => document.querySelector('#hint')?.textContent.includes('En attente'), null, { timeout: 5000 });
dit(await eleve.isDisabled('#suivant'), 'avancer ensemble : une équipe en avance attend que l’enseignant·e ouvre l’étape suivante');
await prof.waitForSelector('[data-rythme-suivante]');
const rythmeAvant = await prof.textContent('.rythme');
await prof.click('[data-rythme-suivante]');
await prof.waitForFunction((a) => document.querySelector('.rythme')?.textContent !== a, rythmeAvant, { timeout: 5000 });
dit(true, 'avancer ensemble : « Ouvrir l’étape suivante » ouvre l’étape d’après');
await prof.click('[data-rythme-precedente]');
await prof.waitForFunction((a) => document.querySelector('.rythme')?.textContent === a, rythmeAvant, { timeout: 5000 });
dit(true, 'avancer ensemble : une étape ouverte par erreur se referme (« ← »)');
await prof.click('input[data-rythme]');
await eleve.waitForFunction(() => !document.querySelector('#suivant')?.disabled, null, { timeout: 5000 });
dit(true, 'avancer ensemble, coupé : chaque équipe reprend à son rythme');

// la progression, à projeter
await prof.click('[data-proj-prog]');
await prof.waitForSelector('.piste');
dit(await prof.locator('.piste > li').count() === 8 && (await prof.textContent('.piste')).includes('Orignal'),
  'la progression à projeter : une colonne par étape, et chaque équipe dessus');
const defi = await prof.textContent('.defi');
dit(await prof.locator('.defi [role="meter"]').count() === 3 && /Lieux trouvés\s*\d+ sur 12/.test(defi) && await prof.locator('.defi-f > li').count() === 6
  && !/Orignal|Phoque/.test(defi),
  'la progression projetée : le défi de la classe (trois barres communes, la fresque de six dessins), sans nom d’équipe (Playtest 5)');
await capture(prof, '09e-progression');
await auditer(prof, 'enseignant · progression projetée');
await prof.click('[data-proj-prog]');
await prof.waitForSelector('[data-chrono]');

// les réponses, en tableur
const [dlRep] = await Promise.all([prof.waitForEvent('download'), prof.click('[data-export-reponses]')]);
const csvRep = await (await import('node:fs/promises')).readFile(await dlRep.path(), 'utf8');
dit(csvRep.includes('"Équipe"') && csvRep.includes('"Orignal"') && csvRep.includes('Q1.2'),
  'l’enseignant·e exporte les réponses en tableur : une ligne par équipe, une colonne par question');
dit(csvRep.includes('AV1 · Au début') && csvRep.includes('Les animaux et les touristes.'), 'avec les réponses du début (avant / après)');
await capture(prof, '09d-chrono');

// ---------------------------------------------------------------- le dossier documentaire
await prof.click('[data-onglet="dossier"]');
await prof.waitForSelector('.dossier');
const nDossier = await prof.locator('.dossier .dd-item').count();
dit(nDossier === 29 && await prof.locator('.dossier .dd-item--surprise').count() === 10,
  `dossier complet : ${nDossier} éléments, les surprises signalées`);
await auditer(prof, 'enseignant · dossier documentaire');
dit(await prof.locator('.dossier .dd-cite a[href^="https://"]').count() >= 30 && (await prof.textContent('.dossier')).includes('Traduction libre'),
  'chaque source a sa copie, son lien, et sa traduction si elle est en anglais');
dit((await prof.textContent('.dossier')).includes('Relevé corrigé pour le test'), 'les corrections de la séance s’appliquent au dossier');
await prof.evaluate(() => { window.__printAvant = window.print; window.print = () => { window.__dossierImprime = (window.__dossierImprime || 0) + 1; }; });
await prof.click('[data-dossier-imprimer="devoir"]');
const papierDevoir = await prof.textContent('#papier');
dit(await prof.evaluate(() => window.__dossierImprime) === 1 && papierDevoir.includes('Dossier élève')
  && !papierDevoir.includes('La route 132 traverse le parc') && papierDevoir.includes('Le passage vers'),
  'dossier élève imprimé : le portrait et le dossier, sans les points de vue');
await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
await prof.click('[data-dossier-imprimer="complet"]');
dit((await prof.textContent('#papier')).includes('La route 132 traverse le parc'), 'dossier complet imprimé, points de vue compris');
await prof.emulateMedia({ media: 'print' });
await prof.pdf({ path: join(CAPTURES, `${MODE}-dossier-complet.pdf`), format: 'Letter', printBackground: true });
await prof.emulateMedia({ media: 'screen' });
await prof.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.print = window.__printAvant; });
const lienDossier = await prof.getAttribute('#lien-dossier', 'href');
dit(lienDossier.endsWith(`dossier.html?code=${code}`), 'le lien du dossier élève porte le code de la séance');
const dd = await page(ctxEleve, `/dossier.html?code=${code}`, 'dossier devoir');
await dd.waitForSelector('.dossier');
const ddTexte = await dd.textContent('.dossier');
dit(ddTexte.includes('Dossier élève') && !ddTexte.includes('La route 132 traverse le parc') && ddTexte.includes('Relevé corrigé pour le test')
  && !(await dd.locator('.dd-leg').count()), 'la page devoir : sans surprises, corrigée, sans pastilles par défaut');
await dd.check('#pastilles');
dit(await dd.locator('.dd-leg .pastille').count() > 4 && await dd.locator('.dd-item .pastille').count() > 4, 'pastilles : chaque document dit à quelle question il sert');
await capture(dd, '09e-dossier-devoir');
await auditer(dd, 'dossier.html · dossier élève, pastilles');
dit(!(await dd.locator('.dd-corriger').count()), 'la page devoir n’a pas de lien « Corriger » (réservé à l’enseignant·e)');
await dd.close();

// ---------------------------------------------------------------- retours d'essai : trouver où corriger, et où retirer une question
// depuis le Dossier : « Corriger ce texte » ouvre Réglages sur le bon champ
const actif = () => prof.evaluate(() => document.activeElement?.getAttribute('data-corr') || document.activeElement?.getAttribute('data-etatq')
  || document.activeElement?.getAttribute('name') || '');
await prof.click('.dossier [data-aller-reglage="c:documents|d3"]');
await prof.waitForSelector('.rg-barre');
dit(await actif() === 'documents|d3|t' && await prof.locator('details.rg-item[data-k="rg|documents|d3"][open]').count() === 1,
  'Dossier : « Corriger ce texte » ouvre Réglages sur le texte de ce document, le curseur dedans');
// la recherche : « 983 » trouve les textes qui le contiennent, et seulement eux
await prof.fill('#rg-cherche', '983');
const visibles = await prof.evaluate(() => [...document.querySelectorAll('.rg-item:not([hidden])')].map((d) => d.dataset.cherche));
dit(visibles.length > 0 && visibles.every((x) => x.includes('983')) && (await prof.textContent('#rg-trouves')).includes('983'),
  `Réglages : chercher « 983 » montre les ${visibles.length} texte(s) qui le contiennent, et seulement eux`);
await prof.fill('#rg-cherche', '');
dit(await prof.locator('.rg-item[hidden]').count() === 0, 'la recherche vidée, tout revient');
// depuis les Questions : le lien sous une question mène à son état, dans Réglages
await prof.click('[data-onglet="questions"]');
await prof.waitForSelector('.bq-l [data-aller-reglage="q:F2.4"]');
dit((await prof.textContent('.bq-l [data-aller-reglage="q:F2.4"]')).includes('retirer')
  && await prof.locator('.bq-h button.badge-b[data-aller-reglage="q:F2.4"]').count() === 1,
  'Questions : sous chaque question, « Rendre … ou retirer » ; son étiquette d’état mène au même endroit');
await prof.click('.bq-h button.badge-b[data-aller-reglage="q:F2.4"]');   // l'étiquette, là où l'on clique d'instinct
await prof.waitForSelector('.rg-barre');
dit(await actif() === 'F2.4' && await prof.evaluate(() => document.activeElement?.type === 'radio'),
  'Questions : le lien mène à « Requise / Facultative / Retirée » de cette question, dans Réglages');
await capture(prof, '09f-reglages-question');
await prof.click('[data-onglet="direct"]');
dit(await prof.locator('#onglets [data-retour]').count() === 1 && (await prof.textContent('#onglets')).includes('Vos séances'),
  'la barre d’onglets commence par « ← Vos séances »');

// ---------------------------------------------------------------- l'affichage : clair, sombre, contraste élevé
const theme = (p) => p.evaluate(() => document.documentElement.dataset.theme);
dit(await theme(autre) === 'light' && await autre.inputValue('[data-theme-select]') === 'auto', 'par défaut, l’affichage suit l’ordinateur (ici en clair)');
await autre.emulateMedia({ colorScheme: 'dark' });
await autre.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
dit(true, '« Comme l’ordinateur » : l’ordinateur passe en sombre, la page aussi');
await autre.emulateMedia({ colorScheme: 'light', contrast: 'more' });
await autre.waitForFunction(() => document.documentElement.dataset.theme === 'contrast');
dit(true, 'en automatique, l’ordinateur demande plus de contraste : contraste élevé');
await autre.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' });
for (const [t, nomT] of [['light', 'clair'], ['dark', 'sombre'], ['contrast', 'contraste']]) {
  await autre.selectOption('[data-theme-select]', t);
  await prof.selectOption('[data-theme-select]', t);
  dit(await theme(autre) === t && await theme(prof) === t, `affichage ${nomT} choisi, chez l’équipe et chez l’enseignant·e`);
  const fond = await autre.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await capture(autre, `16-${nomT}-eleve`); await capture(prof, `16-${nomT}-prof`);
  if (t !== 'light') { await auditer(autre, `équipe · affichage ${nomT}`); await auditer(prof, `enseignant · affichage ${nomT}`); }
  if (t === 'contrast') dit(fond === 'rgb(255, 255, 255)', 'contraste élevé : fond blanc, texte noir');
}
await autre.emulateMedia({ colorScheme: 'dark' });
await autre.waitForTimeout(100);
dit(await theme(autre) === 'contrast', 'un choix fait à la main ne bouge plus avec l’ordinateur');
await autre.reload();
await autre.waitForSelector('#titre');
dit(await theme(autre) === 'contrast', 'le choix d’affichage tient après un rafraîchissement');
await prof.evaluate(() => { window.__printTheme = null; window.__printAvant = window.print;
  window.print = () => { window.__printTheme = document.documentElement.dataset.theme; }; });
await prof.click('[data-rapport]');
await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
dit(await prof.evaluate(() => window.__printTheme) === 'light' && await theme(prof) === 'contrast',
  'le rapport s’imprime en clair, puis l’écran revient au contraste élevé');
await prof.evaluate(() => { window.print = window.__printAvant; });
for (const p of [autre, prof]) await p.selectOption('[data-theme-select]', 'light');
await autre.emulateMedia({ colorScheme: 'light' });

// ---------------------------------------------------------------- étape 5, puis rafraîchissement : la partie reprend
await ecrire(eleve, 'F6.1', "Tout le territoire ; nous, on garde un village.");
await eleve.waitForTimeout(1600); // laisse partir l'envoi différé
await eleve.reload();
await eleve.waitForSelector('#titre');
dit((await eleve.textContent('#titre')).includes('Découvrir la décision de 1970'), 'après un rafraîchissement, l’équipe reprend à « La décision de 1970 »');
dit((await eleve.inputValue('[data-rep="F6.1"]')).includes('Tout le territoire'), 'et retrouve sa réponse');
const txtBilan = await eleve.textContent('#app');
dit(txtBilan.includes('Et les familles, après') && txtBilan.includes('laissez-passer') && txtBilan.includes('brûle'),
  'étape 5 : le choc est ici : les maisons brûlées, quarante ans comme visiteurs, le laissez-passer');
dit((await eleve.getAttribute('#garde-portrait', 'src')).includes('jeanne-serieuse') && await eleve.locator('.deux-cartes svg.carte.carte--fin').count() === 2
  && !(await eleve.locator('#guide-choix [data-choix]').count()),
  'étape 5 : Jeanne est sérieuse, aucune question à choix ; la fin de journée sur les deux cartes (Playtest 7)');
await capture(eleve, '10-bilan');
await auditer(eleve, 'équipe · étape 5, bilan');
await suivant(eleve);

// ---------------------------------------------------------------- étape 6 : agir aujourd'hui (retour d'expert, 4 déc. 2026)
await eleve.waitForSelector('.ailleurs');
const txtAgir = await eleve.textContent('#app');
dit((await eleve.textContent('#titre')).includes('Agir aujourd') && await eleve.locator('.ailleurs-c').count() === 2
  && txtAgir.includes('Kanha') && txtAgir.includes('Uluru') && txtAgir.includes('réparé'),
  'étape 6 : « Agir aujourd’hui » : ce qui a été réparé depuis 1970, puis deux parcs d’ailleurs (Inde, Australie)');
dit(await eleve.locator('.ailleurs-c .ref-src').count() === 2, 'étape 6 : chaque parc d’ailleurs nomme sa source');
dit(JSON.stringify((await eleve.locator('.qe-num').allTextContents()).sort()) === '["6.1","6.2"]',
  'étape 6 : ses questions portent le numéro de l’étape (6.1, 6.2), même si leurs identifiants restent F8.1 et F8.2');
dit(await eleve.isDisabled('#suivant'), 'étape 6 : on ne passe pas sans dire ce qu’on pourrait faire près de chez soi');
await ecrire(eleve, 'F8.2', 'Le parc du quartier ferme le soir. On pourrait écrire à la ville.');
await eleve.waitForTimeout(150);
dit(!(await eleve.isDisabled('#suivant')), 'étape 6 : la réponse sur un parc près de chez soi suffit (la comparaison est facultative en 50 min)');
await capture(eleve, '10b-agir');
await auditer(eleve, 'équipe · étape 6, agir aujourd’hui');
await suivant(eleve);

// ---------------------------------------------------------------- étape 7
await eleve.click('#d-sources summary');
await eleve.waitForTimeout(150);
await capture(eleve, '11-debrief');
await auditer(eleve, 'équipe · étape 7, retour sur la démarche');
dit(await eleve.locator('.aa-fin [data-rep="AP1"]').count() === 1 && await eleve.isDisabled('#suivant')
  && (await eleve.textContent('#hint')).includes('hypothèses du début'),
  'au retour sur la démarche, les deux questions du début reviennent : on ne termine pas sans y répondre');
await ecrire(eleve, 'AP1', "Les familles, les pêcheurs, les Mi'gmaq, le gouvernement et les animaux.");
await ecrire(eleve, 'AP2', 'Oui, si on garde des villages et la forêt.');
await eleve.waitForTimeout(150);
await suivant(eleve);
if (MESURE) {
  await eleve.waitForSelector('[data-avis="q1"]');
  dit(true, 'collecte allumée : l’étape « Ton avis » suit le débrief');
  for (const q of ['q1', 'q2', 'q4', 'q5']) await eleve.click(`[data-avis="${q}"][data-val="4"]`);
  await eleve.click('[data-avis="q3"][data-val="1"]');
  await eleve.fill('[data-avis-t="q7"]', 'La route 132.');
  await suivant(eleve);
  await eleve.waitForSelector('.merci-t');
  dit(true, 'un avis est envoyé, sans nom');
  await eleve.click('[data-voir-fin]');
  await eleve.waitForSelector('.epilogue');
  dit(true, 'après les avis, l’épilogue de l’équipe reste à voir (Playtest 7)');
} else {
  await eleve.waitForSelector('.merci-t');
  dit(await eleve.locator('.recap .vos-rep dt').count() >= 5 && await eleve.locator('[data-imprimer-fin]').count() === 1,
    'la partie se termine sur un écran de fin, avec toutes les réponses à relire ou imprimer');
  await auditer(eleve, 'équipe · fin de partie');
}
// l'épilogue (Playtest 7) : Jeanne, le chemin rejoué, le carnet de l'équipe à imprimer (une page, aucun score)
dit(await eleve.locator('.epilogue .guide img[src*="jeanne-contente"]').count() === 1 && await eleve.locator('#chemin-rejoue svg.carte.carte--soir .chemin-eq').count() === 1
  && await eleve.locator('.carnet-imp .ci-pdv tr').count() === 4 && (await eleve.textContent('.carnet-imp')).includes('Aucun score'),
  'épilogue : Jeanne, le chemin de l’équipe (le soir), et le carnet : sa ligne, 1970, ses réactions aux quatre points de vue (Playtest 7)');
await eleve.evaluate(() => { window.print = () => { window.__carnet = document.body.classList.contains('imp-carnet'); }; });
await eleve.click('[data-imprimer-carnet]');
// le vrai rendu imprimé (revue des PR #13 à #17) : l'en-tête du carnet reste, le reste de la page part, et chaque carte
// a ses propres id (sinon les motifs des zones d'une carte masquée ne se résolvent plus à l'impression)
await eleve.evaluate(() => document.body.classList.add('imp-carnet'));
await eleve.emulateMedia({ media: 'print' });
const impression = await eleve.evaluate(() => {
  const vu = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  return { tete: vu('.carnet-imp .ci-h'), carte: vu('.carnet-imp svg.carte'), epilogue: vu('.epilogue'), recap: vu('.recap'), doublons: ids.length - new Set(ids).size };
});
await eleve.emulateMedia({ media: 'screen' });
await eleve.evaluate(() => document.body.classList.remove('imp-carnet'));
dit(await eleve.evaluate(() => window.__carnet === true) && impression.tete && impression.carte && !impression.epilogue && !impression.recap && impression.doublons === 0,
  'épilogue : « Imprimer le carnet » n’imprime que le carnet, avec son en-tête et sa carte ; aucun id en double sur la page');
await eleve.evaluate(() => document.querySelector('.epilogue')?.scrollIntoView());
await capture(eleve, '11c-epilogue');
await eleve.evaluate(() => document.querySelector('.carnet-imp-z')?.scrollIntoView());
await capture(eleve, '11d-carnet');
await auditer(eleve, 'équipe · épilogue et carnet');
await eleve.click('[data-rejouer]'); await eleve.waitForTimeout(350);
dit((await eleve.textContent('#chemin-t')).includes('Relevé') && await eleve.locator('#chemin-rejoue .jeton').count() === 1,
  'épilogue : « Revoir notre chemin » le redessine, un relevé à la fois');

// ---------------------------------------------------------------- l'espace enseignant·e
if (MODE === 'firebase') console.log(`  · une partie complète a écrit ${fauxFb.etat().ecritures} fois dans la base`);
await prof.click('[data-onglet="debrief"]');
await prof.waitForTimeout(300);
const db = await prof.textContent('#prof');
dit(db.includes("Les Mi'gmaq, depuis des temps immémoriaux"), 'le débrief rassemble les réponses des équipes');
dit(db.includes('✦ bravo'), 'au débrief, la réponse saluée d’un « bravo » passe en premier, marquée ✦');
dit((await prof.textContent('.cl')).includes('attend au moins 3') && !(await prof.locator('.cg').count()),
  'au débrief, la carte de la classe attend trois lignes arrêtées : avec moins, chaque équipe reconnaîtrait une autre ligne (Playtest 7)');
// la carte de la classe et « Changé ou gardé ? » avec trois lignes (les fonctions de la page, sur des lignes faites ici)
const cl = await prof.evaluate(async () => {
  const { vueClasse, vueChangeGarde } = await import('/js/enseignant/debrief.js');
  const { etat } = await import('/js/enseignant/etat.js');
  const J = await import('/js/jeu.js');
  const c = etat.c;
  const eq = [0, 1, 2].map((i) => {
    const e = J.nouvelEtat(c, 'X', `t${i}`);
    c.secteurs.forEach((s) => { e.zones[s.id] = i === 2 && s.id === 'grave' ? null : s.habite ? 'village' : 'preservation'; e.historique[s.id] = [e.zones[s.id] || 'hors']; });
    e.compteurs.ligneTrace = 1; e.compteurs.reactions = { 0: { r: i ? 'change' : 'garde', p: 'familles' } };
    return e;
  });
  const d = document.createElement('div'); d.innerHTML = vueClasse(c, eq) + vueChangeGarde(c, eq);
  return { n: d.querySelectorAll('.cl-b').length, grave: d.querySelector('[data-classe-sect="grave"]').textContent.replace(/\s+/g, ' '),
    cg: d.querySelector('.cg-barre')?.getAttribute('aria-label') || '', noms: /Orignal|Phoque|X/.test(d.textContent), deux: vueClasse(c, eq.slice(0, 2)).includes('attend au moins') };
});
dit(cl.n === 7 && cl.grave.includes('village · 2 sur 3') && cl.cg.includes('2 équipes ont changé, 1 a gardé') && !cl.noms && cl.deux,
  'la carte de la classe : la zone la plus choisie dans chaque secteur ; « Changé ou gardé ? » par point de vue ; aucun nom (Playtest 7)');
await prof.click('[data-cmp]');
await prof.waitForSelector('.cmp-c');
await prof.click('[data-voir1970]');
await prof.waitForSelector('.cmp-c--1970');
dit((await prof.textContent('.cmp-g')).includes('Ligne A') && !(await prof.textContent('.cmp-g')).includes('Orignal'),
  'rétroaction : les lignes se comparent sans nom d’équipe, puis la ligne de 1970');
dit((await prof.textContent('.cmp-c--1970')).includes('100 %') && !(await prof.locator('.cmp-c--1970 .carte').count()),
  'la ligne de 1970 : les faits du bilan, sans carte qui inventerait un zonage');
await capture(prof, '12-enseignant-debrief');
await auditer(prof, 'enseignant · débrief');
dit(!(await prof.locator('[data-onglet="mesures"]').count()) && await prof.getAttribute('[data-bascule-groupe]', 'aria-expanded') === 'false',
  'les onglets de la recherche attendent, repliés derrière leur titre');
await prof.click('[data-bascule-groupe]');
for (const o of ['questions', 'deroulement', 'mesures', 'questionnaire']) {
  await prof.click(`[data-onglet="${o}"]`); await prof.waitForTimeout(150);
  await auditer(prof, `enseignant · onglet ${o}`);
}
await prof.click('[data-onglet="questions"]');
dit(await prof.locator('.bq').count() === 34, 'les 33 questions de la banque et la question ajoutée sont dans l’onglet Questions');
const ongletQuestions = await prof.textContent('#prof');
dit(ongletQuestions.includes('Toute réponse justifiée') && ongletQuestions.includes('Réponse attendue corrigée pour le test')
  && ongletQuestions.includes('À la pointe de la péninsule gaspésienne'),
  'l’enseignant·e y retrouve toutes les réponses attendues : du guide, de sa question ajoutée, de sa correction');
await capture(prof, '13-enseignant-questions');
await prof.click('[data-onglet="mesures"]');
dit(await prof.locator('.tab').first().locator('th').count() === 3, 'les mesures montrent une colonne par équipe');
const mesures = await prof.textContent('.tab');
const okMesures = [mesures.includes('2 → 5'), /touché trop tôt\s*●?\s*(repère (non )?atteint\s*:)?\s*[1-9]/.test(mesures), mesures.includes('Documents lus avant le choix'),
  mesures.includes('Tout le monde participe'), mesures.includes('Détail de l\'équipe ouvert')];
if (!okMesures.every(Boolean)) console.log('  · mesures :', okMesures.join(' '), mesures.replace(/\s+/g, ' ').replace(/^.*?(« Suivant » touché.{0,160}).*$/, '$1'));
dit(okMesures.every(Boolean),
  'les nouvelles mesures : avant / après (acteurs 2 → 5), « Suivant » trop tôt, lecture, grille et relances');
dit(MESURE ? !(await prof.isDisabled('[data-export]')) : await prof.isDisabled('[data-export]'),
  MESURE ? 'export CSV disponible' : 'export CSV verrouillé tant que la collecte est éteinte');
if (MESURE) {
  const [dl] = await Promise.all([prof.waitForEvent('download'), prof.click('[data-export]')]);
  const csv = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
  dit(csv.split('\n').length === 3 && !/Orignal|Phoque/.test(csv), 'le CSV a une ligne par équipe et aucun nom');
  dit(['av1_acteurs', 'ap1_acteurs', 'secteurs_changes_pdv', 'cadre_spontane', 'inactif_s', 'blocages_arrivee', 'premier_s_marche', 'obs_participe', 'messages_classe',
    'reperes_rates', 'reactions_pdv', 'reactions_change', 'cadenas_rates', 'cadenas_ouvert', 'choix_quetes']
    .every((k) => csv.includes(`"${k}"`) || csv.split('\n')[0].includes(k)), 'le CSV porte les nouvelles mesures, en nombres');
  dit(csv.includes('marche:foret|dossier:voix|trace:familles'), 'le CSV dit les réponses à Jeanne, en codes (Playtest 7)');
  await prof.click('[data-onglet="questionnaire"]');
  await prof.waitForTimeout(300);
  dit((await prof.textContent('#prof')).includes('4,0 / 4 (1)'), 'l’enseignant·e voit le résultat du questionnaire');
}

// ---------------------------------------------------------------- le rapport de séance
await prof.evaluate(() => { window.print = () => { window.__imprime = (window.__imprime || 0) + 1; }; });
await prof.click('[data-onglet="direct"]');
await prof.click('[data-rapport]');
dit(await prof.evaluate(() => window.__imprime) === 1, 'le rapport de séance part à l’impression');
const rapport = await prof.textContent('#papier');
dit(rapport.includes('Équipe Orignal') && rapport.includes("Les Mi'gmaq, depuis des temps immémoriaux")
  && rapport.includes('Le temps, étape par étape'), 'le rapport contient la classe, le temps et les réponses de chaque équipe');
dit(rapport.includes('Réglages de la séance') && rapport.includes('Essai de correction') && rapport.includes('Quel animal'),
  'le rapport dit dans quels réglages on a joué (questions ajoutées, corrections)');
await prof.emulateMedia({ media: 'print' });
await prof.pdf({ path: join(CAPTURES, `${MODE}-rapport.pdf`), format: 'Letter', printBackground: true });
await prof.emulateMedia({ media: 'screen' });
await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
dit(!(await prof.evaluate(() => document.body.classList.contains('imprime'))), 'après l’impression, l’écran revient');

// ---------------------------------------------------------------- « Créer ma propre enquête » (lot 3, première version)
if (MODE === 'local') {
  const enq = await page(ctxProf, '/enquete.html', 'enquête');
  await enq.waitForSelector('#enq-etat');
  dit((await enq.textContent('#enq-etat')).includes('il manque') && await enq.isDisabled('[data-essayer]')
    && await enq.locator('.enq-sect').count() === 7 && await enq.locator('#enq-carte svg.carte').count() === 1,
    'créer ma propre enquête : le modèle vide, en sept parties, avec sa carte dessinée d’office ; « Essayer » attend qu’il soit rempli');
  await auditer(enq, 'enseignant · créer ma propre enquête');
  await enq.fill('[data-f="secteurs.0.nom"]', 'Hameau d’essai');
  await enq.waitForTimeout(500);
  dit((await enq.textContent('#enq-carte')).includes('Hameau d’essai'), 'le nom d’un secteur s’écrit aussitôt sur la carte');
  await enq.setInputFiles('[data-importer]', join(ICI, 'enquete-essai.json'));
  await enq.waitForFunction(() => document.querySelector('#enq-etat')?.textContent.includes('Prête'));
  dit(!(await enq.isDisabled('[data-essayer]')) && (await enq.inputValue('[data-f="titre"]')).includes('Enquête d’essai'.replace('’', "'")),
    'un fichier d’enquête s’importe ; complète, elle est prête à essayer');
  const [jeu] = await Promise.all([ctxProf.waitForEvent('page'), enq.click('[data-essayer]')]);
  jeu.on('pageerror', (e) => erreurs.push(`aperçu d’enquête : ${e.message}`));
  await jeu.waitForSelector('#titre');
  dit((await jeu.textContent('.apercu-bande')).includes('Aperçu de votre enquête') && (await jeu.textContent('#titre')).includes('Où sommes-nous')
    && !(await jeu.locator('svg.carte-qc').count()), 'l’enquête s’essaie comme une équipe, dans l’aperçu (sans la carte du Québec)');
  await jeu.click('[data-etape="3"]'); await jeu.waitForTimeout(150);
  const txtJeu = await jeu.textContent('#app');
  dit(await jeu.locator('svg.carte .sect[data-sect]').count() === 5 && txtJeu.includes('Qui peut rester sur un territoire protégé')
    && !/Forillon|Gespe'gewa'gi|Mi'gmaq/.test(txtJeu), 'son territoire, ses cinq secteurs et sa question remplacent Forillon');
  await jeu.click('[data-etape="4"]'); await jeu.waitForTimeout(150);
  dit((await jeu.textContent('#titre')).includes('Découvrir la décision de 1981') && (await jeu.textContent('#app')).includes('La ligne de 1981'),
    'sa vraie décision se dessine à côté de la ligne de l’équipe');
  await capture(jeu, '15-enquete-apercu');
  await auditer(jeu, 'aperçu d’une enquête créée');
  await jeu.close();
  const [dlE] = await Promise.all([enq.waitForEvent('download'), enq.click('[data-exporter]')]);
  const exE = JSON.parse(await readFile(await dlE.path(), 'utf8'));
  dit(exE.format === 'olp-enquete' && exE.secteurs.length === 5, 'l’enquête s’exporte en fichier, pour la garder ou la partager');
  await enq.click('[data-vider="demander"]'); await enq.click('[data-vider="oui"]');
  await enq.waitForFunction(() => document.querySelector('#enq-etat')?.textContent.includes('il manque'));
  dit(true, '« Recommencer à vide » (confirmé) remet le modèle vide');
  await enq.close();
}

// ---------------------------------------------------------------- petit écran
const ctxPetit = await contexte(400, 820);
if (MODE === 'local') {
  // en local, la séance vit dans le stockage du premier contexte : on vérifie seulement la mise en page
}
const petit = await page(ctxPetit, '/eleve.html', 'petit écran');
await petit.waitForSelector('#f-rejoindre');
const deborde = await petit.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
dit(!deborde, 'à 400 px de large, la page ne déborde pas');
await capture(petit, '14-petit-ecran');
await auditer(petit, 'équipe · rejoindre, 400 px de large');

// ---------------------------------------------------------------- effacer la séance
await prof.click('[data-onglet="direct"]');
await prof.click('[data-effacer="demander"]');
await prof.click('[data-effacer="oui"]');
await prof.waitForSelector('#creer', { timeout: 8000 });
dit(true, 'la séance est effacée ; l’espace propose d’en créer une nouvelle');
await auditer(prof, 'enseignant · accueil « Vos séances »');

// la trousse d'essai, imprimée depuis l'accueil : « Démarrer en 5 minutes », puis la grille d'observation
{
  const sansInsecables = (s) => s.replace(/ /g, ' ');   // typo() pose des espaces insécables avant « ? » et « : »
  await prof.evaluate(() => { window.__trousse = 0; window.print = () => { window.__trousse += 1; }; });
  dit(!(await prof.isVisible('[data-trousse="demarrer"]')) && await prof.isVisible('.accueil-a [data-dossier-avance="devoir"]'),
    'accueil : le dossier élève en vue ; dossier complet, version du jeu, trousse et fiche sous « Plus d’outils »');
  await prof.click('details.plus-outils > summary');
  await prof.click('[data-trousse="demarrer"]');
  const fiche = sansInsecables(await prof.textContent('#papier'));
  dit(await prof.evaluate(() => window.__trousse) === 1 && fiche.includes('démarrer en 5 minutes')
    && ['Créer la séance', 'Agrandir le code QR', 'Je suis élève', 'Message à toute la classe', 'Rétroaction',
      'Imprimer le rapport de séance', 'Effacer la séance et ses données'].every((m) => fiche.includes(m)),
    '« Démarrer en 5 minutes » : une page, de la création de la séance à l’effacement');
  await prof.emulateMedia({ media: 'print' });
  await prof.pdf({ path: join(CAPTURES, `${MODE}-trousse-demarrer.pdf`), format: 'Letter', printBackground: true });
  await prof.emulateMedia({ media: 'screen' });
  await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await prof.click('[data-trousse="observation"]');
  const grille = sansInsecables(await prof.textContent('#papier'));
  const contenuT = JSON.parse(await readFile(join(PUBLIC, 'contenu', 'forillon.json'), 'utf8'));
  const aObserver = Object.entries(contenuT.observer).filter(([id]) => id !== 'avis' || MESURE).flatMap(([, l]) => l);
  dit(aObserver.every((x) => grille.includes(x)) && contenuT.plan.every((p) => grille.includes(p.test))
    && grille.includes('Aucun prénom') && ['Choisir la durée de la séance', 'Mettre à jour un chiffre ou un texte du jeu',
      'Explorer une séance de démonstration', 'Féliciter une équipe pour une bonne réponse', 'Retrouver une ancienne séance',
      'Faire avancer les équipes ensemble', 'Projeter la progression de la classe', 'Exporter les réponses en tableur'].every((f) => grille.includes(f))
    && grille.includes('autre territoire')
    && (grille.match(/☐/g) || []).length >= 22 * 3,
    `la grille d’observation : les ${aObserver.length} « À observer », les 22 fonctions à trouver seul·e, les ${contenuT.plan.length} critères du plan de mesure, sans prénom`);
  await prof.emulateMedia({ media: 'print' });
  await prof.pdf({ path: join(CAPTURES, `${MODE}-trousse-observation.pdf`), format: 'Letter', printBackground: true });
  await prof.emulateMedia({ media: 'screen' });
  await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  dit(!(await prof.evaluate(() => document.body.classList.contains('imprime'))), 'après la trousse, l’écran revient');
  await prof.click('[data-trousse="retroaction"]');
  const guide = sansInsecables(await prof.textContent('#papier'));
  dit(guide.includes('animer la rétroaction') && guide.includes('Pièges à éviter') && guide.includes('En deux périodes'),
    'le guide pour animer la rétroaction : cinq temps, les pièges, deux périodes');
  await prof.evaluate(() => window.dispatchEvent(new Event('afterprint')));
}
await autre.waitForSelector('#signal:not([hidden])', { timeout: 5000 });
dit((await autre.textContent('#signal')).includes('terminée'), 'les équipes encore en jeu voient « séance terminée »');
await autre.click('[data-quitter]');
await autre.waitForSelector('#f-rejoindre');
dit(true, 'séance terminée : « Rejoindre une autre séance » ramène au formulaire');
if (MODE === 'firebase') dit(fauxFb.etat().documents === fauxFb.lireCollection('enseignants').length,
  'plus aucune donnée de séance dans la base (reste la version du jeu de l’enseignant·e)');
await prof.waitForSelector('#creer');

// ---------------------------------------------------------------- la version de l'enseignant·e sert à la séance suivante
dit((await prof.textContent('#prof')).includes('1 question ajoutée'), 'l’accueil résume la version du jeu de l’enseignant·e');
// deux durées au choix (experte UI/UX) : « Standard » ou « Sur mesure », ici 35 min
await prof.check('input[name=format][value="mesure"]');
await prof.fill('#duree-mesure', '35');
await prof.click('#creer');
await prof.waitForSelector('.rg-barre');   // sur mesure : la séance s'ouvre sur ses réglages
await prof.click('[data-onglet="direct"]');
await prof.waitForSelector('#code-seance');
const code2 = (await prof.textContent('#code-seance')).trim();
await prof.click('[data-onglet="reglages"]');
await prof.waitForSelector('.rg-barre');
dit(await prof.inputValue('[data-min="marche"]') === '5' && (await prof.textContent('#prof')).includes('Quel animal')
  && (await prof.textContent('#prof')).includes('1 corrigé'), 'nouvelle séance sur mesure (35 min) : minutes réparties, questions ajoutées et corrections reprises');
await capture(prof, '14b-nouvelle-seance-courte');
// rétablir l'original : la correction doit disparaître pour de bon (pas une fusion qui la garderait)
await prof.evaluate(() => document.querySelectorAll('details.rg-avance, details.rg-groupe, details.rg-item').forEach((d) => { d.open = true; }));
await prof.click('[data-retablir="releves|0|t"]');
await prof.click('[data-retablir="banque|F2.1|reponse"]');
await prof.click('[data-ed="appliquer"]');
await prof.waitForFunction(() => document.querySelector('#ed-etat')?.textContent.includes('Appliqué'));
await prof.click('[data-ed="garder"]');
await prof.waitForFunction(() => document.querySelector('#ed-etat')?.textContent.includes('votre version'));
if (MODE === 'firebase') dit(Object.keys(fauxFb.lire(`seances/${code2}`).config.corrections).length === 0
  && Object.keys(fauxFb.lire(`seances/${code2}/prive/reponses`).corrections).length === 0
  && Object.keys(fauxFb.lireCollection('enseignants')[0].reglages.corrections).length === 0,
  'une correction retirée disparaît vraiment de la séance, de ses réponses attendues et de la version');
await prof.click('[data-onglet="direct"]');
await prof.click('[data-effacer="demander"]');
await prof.click('[data-effacer="oui"]');
await prof.waitForSelector('#creer', { timeout: 8000 });
dit(!(await prof.locator(`[data-ouvrir="${code2}"]`).count()), 'et elle s’efface comme les autres');
dit((await prof.textContent('#prof')).includes('0 correction'), 'l’accueil voit la correction retirée de la version');
await prof.click('[data-ma-version]');
await prof.waitForSelector('[data-ed="enregistrer"]');
await prof.evaluate(() => document.querySelectorAll('details.rg-avance').forEach((d) => { d.open = true; }));
const minDebrief = Number(await prof.inputValue('[data-min="debrief"]'));
await prof.fill('[data-min="debrief"]', String(minDebrief + 15));
await capture(prof, '14c-ma-version');
await auditer(prof, 'enseignant · votre version du jeu');
await prof.click('[data-ed="enregistrer"]');
await prof.waitForFunction(() => document.querySelector('#ed-etat')?.textContent.includes('Enregistré'));
await prof.click('[data-retour]');
await prof.waitForSelector('#creer');
dit((await prof.textContent('#prof')).includes('50 min en tout'), '« Votre version » se modifie depuis l’accueil (35 min sur mesure, puis 15 de plus à la rétroaction)');

// ---------------------------------------------------------------- la séance de démonstration (mode local)
if (MODE === 'local') {
  // démarrage rapide : une séance Standard en un clic, son code en grand ; le code QR petit, à agrandir (retour d'essai)
  await prof.click('#demarrage-rapide');
  await prof.waitForSelector('#code-seance');
  dit(await prof.locator('[data-qr][aria-pressed="false"]').count() === 1, 'démarrage rapide : le code QR est petit au départ (« Agrandir le code QR »)');
  await prof.click('[data-onglet="reglages"]');
  await prof.waitForSelector('.rg-barre');
  dit(await prof.inputValue('[data-min="dossier"]') === '8', 'démarrage rapide : une séance Standard en un clic, son code en grand');
  await prof.click('[data-onglet="direct"]');
  await prof.click('[data-effacer="demander"]');
  await prof.click('[data-effacer="oui"]');
  await prof.waitForSelector('#creer', { timeout: 8000 });
  dit(new URL(prof.url()).pathname === '/enseignant/', 'à l’accueil, l’adresse est …/enseignant/');
  await prof.click('[data-demo]');
  await prof.waitForSelector('#code-seance');
  // une adresse par onglet : rouvrir …/enseignant/preparer/deroulement/ ramène la séance, sur cet onglet
  await prof.goto(`${BASE}/enseignant/preparer/deroulement/`);
  await prof.waitForSelector('[data-onglet="deroulement"][aria-current="page"]');
  dit(new URL(prof.url()).pathname === '/enseignant/preparer/deroulement/'
    && await prof.evaluate(() => new URL('contenu/forillon.json', document.baseURI).pathname === '/contenu/forillon.json'),
    'une adresse par onglet : …/enseignant/preparer/deroulement/ rouvre la séance sur le Déroulement');
  await prof.focus('.evitement');
  await prof.keyboard.press('Enter');
  dit(new URL(prof.url()).pathname === '/enseignant/preparer/deroulement/', '« Aller au contenu » reste sur la page malgré la base fixe');
  await prof.click('[data-onglet="direct"]');
  await prof.waitForSelector('#code-seance');
  dit(new URL(prof.url()).pathname === '/enseignant/animer/en-direct/'
    && (await prof.getAttribute('a[href*="eleve.html?code="]', 'href') || '').startsWith(`${BASE}/eleve.html`),
    'l’adresse suit l’onglet ; le lien des équipes reste à la racine du site');
  await prof.waitForFunction(() => document.querySelectorAll('[data-equipe]').length === 4, null, { timeout: 8000 });
  const codeDemo = (await prof.textContent('#code-seance')).trim();
  const ligne = (id) => prof.textContent(`[data-equipe="${id}"]`);
  dit((await ligne('fou-de-bassan')).includes('Revenir sur sa démarche') && (await ligne('castor')).includes('Faire le portrait'),
    'démonstration : quatre équipes, à des étapes différentes');
  dit(await prof.locator('[data-equipe="orignal"] .t--alerte').count() === 1, 'démonstration : une équipe au-delà du temps prévu, signalée');
  dit(/^(39|40|41):\d\d/.test((await prof.textContent('#chrono')).trim()), 'démonstration : le chrono de la classe tourne depuis 40 min, à la seconde près');
  await capture(prof, '16-demonstration');
  await prof.click('[data-onglet="debrief"]');
  dit((await prof.textContent('#prof')).includes('Personne leur a demandé leur avis'), 'démonstration : le débrief montre les réponses des équipes');
  await capture(prof, '16b-demonstration-debrief');
  const ve = await page(ctxEleve, `/eleve.html?code=${codeDemo}`, 'équipe de démonstration');
  await ve.waitForSelector('#f-rejoindre');
  await ve.check('input[name=nom][value="Lynx"]');
  await ve.click('button[type=submit]');
  await ve.waitForSelector('#titre');
  await prof.click('[data-onglet="direct"]');
  await prof.waitForSelector('[data-equipe="lynx"]', { timeout: 5000 });
  dit(true, 'démonstration : une vraie équipe peut la rejoindre');
  await ve.close();
  await prof.click('[data-effacer="demander"]');
  await prof.click('[data-effacer="oui"]');
  await prof.waitForSelector('#creer', { timeout: 8000 });
} else {
  dit(!(await prof.locator('[data-demo]').count()), 'en ligne, pas de séance de démonstration (les règles l’interdiraient)');
}

// ---------------------------------------------------------------- l'enseignant·e et son compte Google
if (MODE === 'local') {
  dit(!(await prof.locator('[data-google]').count()) && !(await prof.textContent('#prof')).includes('Ton compte'), 'en local, pas de connexion Google proposée');
} else {
  const ctxA = await contexte(), ctxB = await contexte(), ctxC = await contexte();
  const pa = await page(ctxA, '/enseignant.html', 'ordinateur 1');
  await pa.click('[data-google]');
  await pa.waitForSelector('[data-deconnexion]');
  dit((await pa.textContent('#prof')).includes('Connecté·e avec Google'), 'l’enseignant·e se connecte avec Google');
  await pa.click('#creer');
  await pa.waitForSelector('#code-seance');
  const code1 = (await pa.textContent('#code-seance')).trim();
  await pa.click('[data-retour]');
  await pa.waitForSelector('#mes-seances');
  dit((await pa.textContent('#mes-seances')).includes(code1), 'la séance apparaît dans « Vos séances »');
  await capture(pa, '15-tes-seances');

  const pb = await page(ctxB, '/enseignant.html', 'ordinateur 2');
  await pb.waitForSelector('[data-google]');
  dit(!(await pb.locator('#mes-seances').count()), 'sur un autre ordinateur, sans compte : aucune séance');
  await pb.click('[data-google]');
  await pb.waitForSelector('#mes-seances');
  dit((await pb.textContent('#mes-seances')).includes(code1), 'avec le même compte Google : la séance est retrouvée');
  await pb.click(`[data-ouvrir="${code1}"]`);
  await pb.waitForSelector('#code-seance');
  dit((await pb.textContent('#code-seance')).trim() === code1, 'et elle s’ouvre, avec le suivi en direct');

  const pc = await page(ctxC, '/enseignant.html', 'ordinateur 3');
  await pc.click('#creer');
  await pc.waitForSelector('#code-seance');
  const code3 = (await pc.textContent('#code-seance')).trim();
  await pc.click('[data-retour]');
  await pc.click('[data-google]');
  await pc.waitForSelector('#mes-seances');
  dit((await pc.textContent('#mes-seances')).includes(code3), 'une séance créée avant la connexion reste à l’enseignant·e (compte relié)');

  const base = JSON.stringify(fauxFb.lireCollection('seances'));
  dit(!/enseignante@exemple|Enseignante Test/.test(base), 'ni le nom ni le courriel de l’enseignant·e ne sont dans la base');

  for (const [p, cd] of [[pb, code1], [pc, code3]]) {
    if (p === pb) await p.click('[data-retour]');
    await p.waitForSelector(`[data-effacer-liste="${cd}"]`);
    await p.click(`[data-effacer-liste="${cd}"]`);
    await p.click(`[data-effacer-liste="${cd}"][data-confirme]`);
    await p.waitForFunction((x) => !document.querySelector(`[data-ouvrir="${x}"]`), cd);
  }
  dit(fauxFb.lireCollection('seances').length === 0, 'les séances s’effacent depuis la liste');
  await pc.click('[data-deconnexion]');
  await pc.waitForSelector('[data-google]');
  dit(true, 'la déconnexion ramène au bouton Google');
}

// ---------------------------------------------------------------- les bulles d'aide, la première fois
if (MODE === 'local') {
  const ctxA = await navigateur.newContext({ viewport: { width: 1366, height: 768 }, locale: 'fr-CA', serviceWorkers: 'block' });
  await ctxA.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  const pa = await page(ctxA, '/index.html', 'aide');
  await pa.waitForTimeout(1500);
  dit(!(await pa.locator('.aide-bulle:not([hidden]), [data-aide]').count()), 'aide : l’accueil s’explique seul, ni bulle ni bouton « ? »');
  await pa.goto(BASE + '/enseignant.html');
  const bulle = (id) => pa.waitForSelector(`.aide-bulle[data-bulle="${id}"]:not([hidden])`, { timeout: 5000 });
  await bulle('en-creer');       // la première bulle : le bouton principal, visible dès l'arrivée
  const [b, cr] = await Promise.all([pa.locator('.aide-bulle').boundingBox(), pa.locator('#creer').boundingBox()]);
  const chevauche = !(b.y >= cr.y + cr.height || b.y + b.height <= cr.y || b.x >= cr.x + cr.width || b.x + b.width <= cr.x);
  dit(!chevauche && (await pa.textContent('.aide-t')).split(/\s+/).length <= 8,
    'aide : une bulle courte, collée au bouton qu’elle explique, sans le cacher');
  await capture(pa, '18-aide-premiere-fois');
  await auditer(pa, 'enseignant · bulle d’aide ouverte');
  await pa.click('#creer');     // la bulle ne bloque rien : on agit, elle s’efface
  await pa.waitForSelector('#code-seance');
  dit(!(await pa.locator('.aide-bulle[data-bulle="en-creer"]:not([hidden])').count()), 'aide : agir ferme la bulle');
  await bulle('en-code');
  dit(true, 'aide : la bulle suivante vient seule, sur le nouvel écran');
  await capture(pa, '18b-aide-seance');
  await pa.click('.aide-ok');
  await bulle('en-signal');
  await pa.keyboard.press('Escape');
  await bulle('en-reglages');
  await pa.click('.aide-stop');
  await pa.waitForTimeout(1600);
  dit(!(await pa.locator('.aide-bulle:not([hidden])').count()), 'aide : « Arrêter l’aide » les coupe toutes');
  await pa.reload();
  await pa.waitForSelector('#code-seance');
  await pa.waitForTimeout(1600);
  dit(!(await pa.locator('.aide-bulle:not([hidden])').count()), 'aide : coupée, elle le reste après un rechargement');
  await pa.click('[data-aide]');
  await bulle('en-code');
  dit(true, 'aide : le bouton « ? » ramène les bulles de la page');
  const codeA = (await pa.textContent('#code-seance')).trim();
  const ea = await page(ctxA, `/eleve.html?code=${codeA}`, 'aide équipe');
  await ea.waitForSelector('#f-rejoindre');
  await ea.check('input[name=nom][value="Lynx"]');
  await ea.click('button[type=submit]');
  await ea.waitForSelector('.aide-bulle[data-bulle="el-prog"]:not([hidden])', { timeout: 5000 });
  const [bp, sv] = await Promise.all([ea.locator('.aide-bulle').boundingBox(), ea.locator('#suivant').boundingBox()]);
  dit(bp.y + bp.height <= sv.y || bp.y >= sv.y + sv.height, 'aide : côté équipe, la première bulle ne cache pas « Continuer »');
  await capture(ea, '18c-aide-equipe');
  await ctxA.close();
}

// ---------------------------------------------------------------- hors ligne : le Wi-Fi décroche
{
  const sw = await readFile(join(PUBLIC, 'sw.js'), 'utf8');
  const coquille = new Set(JSON.parse(sw.match(/const COQUILLE = (\[[^\]]*\])/)[1].replace(/'/g, '"')));
  const fichiers = (await readdir(PUBLIC, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile()).map((f) => join(f.parentPath ?? f.path, f.name).slice(PUBLIC.length + 1).replace(/\\/g, '/'))
    // guide.json : les réponses attendues, jamais gardées d'avance sur un Chromebook d'élève
    .filter((f) => !['sw.js', 'robots.txt', '.nojekyll', 'contenu/guide.json'].includes(f));
  const oublis = fichiers.filter((f) => !coquille.has(f));
  dit(!oublis.length && fichiers.length + 1 === coquille.size,
    `chaque fichier du site est gardé pour le hors-ligne (sw.js)${oublis.length ? ' — manquent : ' + oublis.join(', ') : ''}`);
  dit(!coquille.has('contenu/guide.json'), 'le guide de l’enseignant·e (réponses attendues) n’est pas gardé d’avance sur les Chromebooks');

  // Ce qui se publie dans une école : rien vers Google Fonts, une CSP, le lien vers la confidentialité.
  const pages = fichiers.filter((f) => f.endsWith('.html'));
  const lues = await Promise.all(pages.map(async (f) => [f, await readFile(join(PUBLIC, f), 'utf8')]));
  const sansCsp = lues.filter(([, t]) => !/http-equiv="Content-Security-Policy"/.test(t)).map(([f]) => f);
  dit(!sansCsp.length, `chaque page a sa politique de sécurité du contenu (CSP)${sansCsp.length ? ' — manque : ' + sansCsp.join(', ') : ''}`);
  const google = lues.filter(([, t]) => /fonts\.(googleapis|gstatic)\.com/.test(t)).map(([f]) => f);
  const cssGoogle = /fonts\.(googleapis|gstatic)\.com/.test(await readFile(join(PUBLIC, 'css', 'site.css'), 'utf8'));
  dit(!google.length && !cssGoogle, `aucune page ne charge Google Fonts : les polices sont sur le site${google.length ? ' — ' + google.join(', ') : ''}`);
  const sansLien = lues.filter(([f, t]) => f !== 'confidentialite.html' && !/confidentialite\.html/.test(t)).map(([f]) => f);
  dit(!sansLien.length, `chaque page mène à « Confidentialité et à propos »${sansLien.length ? ' — manque : ' + sansLien.join(', ') : ''}`);
}

// ---------------------------------------------------------------- corrections : seulement les champs prévus
{
  const contenu = JSON.parse(await readFile(join(PUBLIC, 'contenu', 'forillon.json'), 'utf8'));
  const { appliquer } = await import('../public/js/reglages.js');
  const c = appliquer(contenu, { format: '__proto__', corrections: {
    'releves|0|t': { valeur: 'Titre corrigé' },
    'releves|0|url': { valeur: 'javascript:alert(1)' },
    'secteurs|foret|d': { valeur: '"><img src=x onerror=alert(1)>' },
    'complications|route|x': { valeur: '<img src=x onerror=alert(2)>' } } });
  const foret = (x) => x.secteurs.find((s) => s.id === 'foret').d;
  const { reglagesDuFormat, reglagesSurMesure } = await import('../public/js/reglages.js');
  const total = (rg) => rg.miseEnRoute + Object.entries(rg.minutes).filter(([k]) => k !== 'avis').reduce((s, [, m]) => s + m, 0);
  dit(total(reglagesDuFormat(contenu, 'courte')) === 35 && total(reglagesDuFormat(contenu, 'standard')) === 50
    && total(reglagesDuFormat(contenu, 'deux')) === 100 && total(reglagesSurMesure(contenu, 62)) === 62,
    'formats : 35, 50 (le standard) et 100 min, ou sur mesure à la minute près');
  const { appliquer: appl } = await import('../public/js/reglages.js');
  dit(appl(contenu, reglagesSurMesure(contenu, 100)).coupure === 'dossier' && !appl(contenu, reglagesSurMesure(contenu, 60)).coupure
    && JSON.stringify(reglagesSurMesure(contenu, 35).questions) === JSON.stringify(reglagesDuFormat(contenu, 'courte').questions),
    'sur mesure : dès 90 min, deux périodes (coupure après le dossier) ; sous 40 min, les questions de la version courte');
  const { choisirOption } = await import('../public/js/reglages.js');
  const sans = appl(contenu, reglagesDuFormat(contenu, 'standard'));
  const avec = appl(contenu, choisirOption(contenu, reglagesDuFormat(contenu, 'standard'), 'nature-sauvage', true));
  dit(sans.documents.length === 11 && !sans.banque.some((q) => q.option) && avec.documents.length === 13
    && ['F4.5', 'F6.4'].every((id) => avec.q.ecrites.some((q) => q.id === id && !q.requise)) && avec.q.orales.some((q) => q.id === 'F7.7')
    && appl(contenu, reglagesSurMesure(contenu, 100, { options: ['nature-sauvage'] })).q.ecrites.some((q) => q.id === 'F6.4'),
    'documents en option : absents par défaut ; choisis, deux documents de plus et leurs trois questions, même sur mesure');
  const { completer: compl } = await import('../public/js/reglages.js');
  const { docParId } = await import('../public/js/jeu.js');
  dit(docParId(sans, 'd14')?.utile === true && !sans.documents.some((d) => d.id === 'd14')
    && compl(contenu, { format: 'standard', options: ['nature-sauvage'] }).questions['F4.5'] === 'facultative',
    'option éteinte en pleine séance : un document déjà retenu reste lisible ; l’option seule amène ses questions');
  dit(c.releves[0].t === 'Titre corrigé' && !('url' in c.releves[0]) && foret(c) === foret(contenu)
    && !c.complications[0].x.includes('<img'),
    'une correction ne touche que les champs prévus : ni lien, ni tracé de la carte, ni HTML actif');

  // les réponses attendues : dans le guide de l'enseignant·e, jamais dans ce que lisent les équipes
  const guide = JSON.parse(await readFile(join(PUBLIC, 'contenu', 'guide.json'), 'utf8'));
  const ids = new Set(contenu.banque.map((q) => q.id));
  dit(!contenu.banque.some((q) => 'reponse' in q || 'note' in q) && contenu.banque.every((q) => guide.banque[q.id]?.reponse)
    && Object.keys(guide.banque).every((id) => ids.has(id)),
    'chaque question de la banque a sa réponse attendue dans contenu/guide.json, et aucune n’est dans le contenu des équipes');
  const { separerReponses, joindreReponses } = await import('../public/js/reglages.js');
  const { isDeepStrictEqual } = await import('node:util');
  const rg = { ajouts: [{ id: 'Aessai', q: 'Une question ?', reponse: 'Réponse secrète' }],
    corrections: { 'banque|F2.1|reponse': { valeur: 'Réponse corrigée' }, 'releves|0|t': { valeur: 'Titre' } } };
  const { publics, reponses } = separerReponses(rg);
  dit(!/secrète|Réponse corrigée/.test(JSON.stringify(publics)) && publics.corrections['releves|0|t'] && publics.ajouts[0].q
    && isDeepStrictEqual(joindreReponses(publics, reponses), rg),
    'les réponses attendues se séparent des réglages de la séance, puis s’y rejoignent sans perte');
}
if (MODE === 'local') {
  // un serveur à part, qu'on éteint : la preuve que la page vient bien de la copie gardée
  const s2 = createServer(servir);
  await new Promise((r) => s2.listen(0, r));
  const B2 = `http://localhost:${s2.address().port}`;
  const ctxHL = await navigateur.newContext({ viewport: { width: 1366, height: 768 }, locale: 'fr-CA', serviceWorkers: 'allow' });
  await ctxHL.addInitScript(SANS_AIDE);
  await ctxHL.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  const hl = await ctxHL.newPage();
  hl.on('pageerror', (e) => erreurs.push(`hors ligne : ${e.message}`));
  await hl.goto(B2 + '/eleve.html');
  await hl.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await hl.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  // la copie de cette version du site : « olp-<dossier>-<version> » (sw.js)
  const gardes = await hl.evaluate(async () => {
    const nom = (await caches.keys()).find((k) => k.startsWith('olp-/') && k.endsWith('-dev'));
    return nom ? (await (await caches.open(nom)).keys()).length : 0;
  });
  dit(gardes >= 24, `la première visite garde une copie du site (${gardes} fichiers)`);
  s2.closeAllConnections(); s2.close();
  await ctxHL.setOffline(true);
  await hl.reload();
  await hl.waitForSelector('#f-rejoindre', { timeout: 8000 });
  dit(await hl.isVisible('.horsligne'), 'sans réseau ni serveur, la page des équipes se recharge, avec le bandeau « Hors ligne »');
  await capture(hl, '17-hors-ligne');
  await hl.goto(B2 + '/enseignant.html');
  await hl.click('#creer');
  await hl.waitForSelector('#code-seance', { timeout: 8000 });
  const codeHL = (await hl.textContent('#code-seance')).trim();
  await hl.goto(`${B2}/eleve.html?code=${codeHL}`);
  await hl.check('input[name=nom][value="Castor"]');
  await hl.click('button[type=submit]');
  await hl.waitForSelector('#titre', { timeout: 8000 });
  dit(/Où sommes-nous|La question du jeu|Arriver/.test(await hl.textContent('#titre')), 'hors ligne, une séance se crée et une équipe la rejoint (démonstration)');
  const [pied, bande] = await Promise.all(['.pied', '.horsligne'].map((x) => hl.locator(x).boundingBox()));
  dit(pied && bande && pied.y + pied.height <= bande.y + 1, 'le bandeau ne cache pas la barre « Suivant »');
  await capture(hl, '17b-hors-ligne-jeu');
  // quitter la séance, côté équipe : une confirmation ; l'appareil ne reprend plus la séance ; même code, même nom = retour
  await hl.click('#quitter');
  await hl.click('#d-quitter button[value="oui"]');
  await hl.waitForSelector('#f-rejoindre');
  dit(!new URL(hl.url()).search, 'en quittant, l’adresse oublie le code de l’ancienne séance');
  await hl.goto(`${B2}/eleve.html`);
  await hl.waitForSelector('#f-rejoindre');
  dit(true, 'côté équipe, « Quitter la séance » (confirmé) libère l’appareil : il ne reprend plus la séance');
  await hl.fill('#code', codeHL);
  await hl.check('input[name=nom][value="Castor"]');
  await hl.click('button[type=submit]');
  await hl.waitForSelector('#titre', { timeout: 8000 });
  dit(/Où sommes-nous|La question du jeu|Arriver/.test(await hl.textContent('#titre')), 'même code, même nom : l’équipe retrouve sa partie');
  await hl.goto(`${B2}/enseignant/preparer/deroulement/`);
  await hl.waitForSelector('[data-onglet="deroulement"][aria-current="page"]', { timeout: 8000 });
  dit(true, 'hors ligne, une adresse d’onglet se recharge : la séance revient sur cet onglet');
  await ctxHL.setOffline(false);
  await hl.waitForFunction(() => document.querySelector('.horsligne')?.hidden === true);
  dit(true, 'le réseau revient : le bandeau disparaît');
  await ctxHL.close();
}

// les pages d'information, en clair et en sombre, puis le bilan de l'accessibilité
if (MODE === 'local') {
  const ctxI = await contexte();
  const pi = await page(ctxI, '/index.html', 'pages d’information');
  for (const [chemin, nom] of [['/index.html', 'accueil du site'], ['/confidentialite.html', 'confidentialité'],
    ['/ecoles.html', 'fiche pour l’école'], ['/404.html', 'page introuvable']]) {
    for (const schema of ['light', 'dark']) {
      await pi.emulateMedia({ colorScheme: schema });
      await pi.goto(BASE + chemin);
      await auditer(pi, `${nom} (${schema === 'dark' ? 'sombre' : 'clair'})`);
    }
  }
  await ctxI.close();
  dit(AxeBuilder && ecransAudites > 30 && !ecartsAxe.length, !AxeBuilder ? 'accessibilité : axe-core manque (lance « npm install »)'
    : `accessibilité (axe-core, WCAG 2.2 A et AA) : ${ecransAudites} écrans audités, ${ecartsAxe.length
      ? `${ecartsAxe.length} écart(s) :\n    ${ecartsAxe.join('\n    ')}` : 'aucun écart'}`);
}
dit(guideDemandePar.has('/enseignant.html') && [...guideDemandePar].every((p) => p === '/enseignant.html'),
  `le guide (réponses attendues) n’est téléchargé que par l’espace enseignant·e (demandé par : ${[...guideDemandePar].join(', ')})`);
dit(erreurs.length === 0, `aucune erreur dans la console${erreurs.length ? ' :\n    ' + erreurs.join('\n    ') : ''}`);
await navigateur.close();
serveur.close(); fauxFb.fermer();
console.log(echecs ? `\n${echecs} vérification(s) en échec.` : '\nTout passe.');
process.exit(echecs ? 1 : 0);
