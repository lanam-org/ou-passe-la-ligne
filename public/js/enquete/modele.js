// enquete/modele.js — « Créer ma propre enquête » (lot 3, retour d'essai du 22 déc. 2026) : le modèle vide d'une
// enquête, ce qu'il faut pour la jouer, et sa traduction en contenu de jeu (la même forme que contenu/forillon.json).
//
// L'enseignant·e remplit un modèle qui suit les étapes du jeu : un territoire et sa question, des secteurs, des
// relevés, des documents à trier, des points de vue, la vraie décision. Le jeu garde ses règles (les quatre zones de
// Parcs Canada, le corridor, les villages qu'une ligne vide) ; seul le contenu change. La carte est dessinée d'office :
// un schéma en cases, positions approximatives, que l'écran annonce comme tel.
//
// Rien ne part du navigateur : le brouillon reste dans ce navigateur, et s'exporte en fichier (.json).
// Fonctions pures, sans affichage.

export const FORMAT = 'olp-enquete';
export const CLE_ENQUETE = 'forillon:enquete';   // le brouillon, dans ce navigateur seulement
export const LIMITES = { secteurs: [3, 8], releves: [3, 6], documents: [6, 12], pdv: [2, 4] };
export const ZONES = ['preservation', 'sauvage', 'plein', 'village', 'hors'];
export const ANCESTRAL = 'ancestral';   // le lieu d'un relevé : le territoire ancestral (son nom sur la carte)

const id = (p, i) => `${p}${i + 1}`;
const vide = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/** Une enquête vide : ce que l'enseignant·e remplit. Les identifiants des secteurs ne changent jamais. */
export function modeleVide() {
  return {
    format: FORMAT, version: 1,
    titre: '', lieu: '', region: '', annee: '', decideur: '',
    question: '',
    contexte: ['', '', ''],
    ancestral: { nom: '', peuple: '' },
    secteurs: vide(4, (i) => ({ id: id('s', i), nom: '', habite: i < 2, fait: '', source: '' })),
    corridor: [],
    releves: vide(3, () => ({ titre: '', texte: '', source: '', lieu: '', consigne: '', question: '' })),
    documents: vide(6, (i) => ({ genre: '', titre: '', texte: '', source: '', utile: i < 4, verdict: '' })),
    pointsDeVue: vide(2, () => ({ qui: '', titre: '', texte: '', source: '', consigne: '', secteurs: [], question: '' })),
    decision: { texte: '', source: '', zones: {}, chrono: [{ date: '', texte: '' }] },
    depuis: { titre: '', texte: '', source: '' },
    questions: { hypothese: '', documents: '', decision: '' }
  };
}

/** Un nouveau secteur, avec le premier identifiant libre. */
export function nouveauSecteur(m) {
  let k = m.secteurs.length;
  while (m.secteurs.some((s) => s.id === id('s', k))) k += 1;
  return { id: id('s', k), nom: '', habite: false, fait: '', source: '' };
}

/** Retire un secteur, et tout ce qui le visait (lieu d'un relevé, corridor, points de vue, décision). */
export function retirerSecteur(m, sid) {
  m.secteurs = m.secteurs.filter((s) => s.id !== sid);
  m.corridor = m.corridor.filter((x) => x !== sid);
  m.releves.forEach((r) => { if (r.lieu === sid) r.lieu = ''; });
  m.pointsDeVue.forEach((p) => { p.secteurs = (p.secteurs || []).filter((x) => x !== sid); });
  delete m.decision.zones[sid];
  return m;
}

/** Complète un modèle lu (un fichier importé, un brouillon ancien) : les champs manquants reprennent le modèle vide. */
export function completerModele(o) {
  const v = modeleVide();
  if (!o || typeof o !== 'object' || o.format !== FORMAT) return null;
  const txt = (x, max = 1200) => (typeof x === 'string' ? x.slice(0, max) : '');
  const liste = (l, max, f) => (Array.isArray(l) ? l.slice(0, max).map(f) : []);
  const secteurs = liste(o.secteurs, LIMITES.secteurs[1], (s, i) => ({ id: /^s\d{1,2}$/.test(s?.id) ? s.id : id('s', i),
    nom: txt(s?.nom, 60), habite: !!s?.habite, fait: txt(s?.fait, 400), source: txt(s?.source, 300) }));
  const ids = new Set(secteurs.map((s) => s.id));
  const lieu = (x) => (x === ANCESTRAL || ids.has(x) ? x : '');
  return {
    ...v,
    titre: txt(o.titre, 120), lieu: txt(o.lieu, 120), region: txt(o.region, 120), annee: txt(o.annee, 20), decideur: txt(o.decideur, 120),
    question: txt(o.question, 300),
    contexte: liste(o.contexte, 4, (x) => txt(x, 400)),
    ancestral: { nom: txt(o.ancestral?.nom, 80), peuple: txt(o.ancestral?.peuple, 120) },
    secteurs: secteurs.length ? secteurs : v.secteurs,
    corridor: liste(o.corridor, LIMITES.secteurs[1], (x) => x).filter((x) => ids.has(x)),
    releves: liste(o.releves, LIMITES.releves[1], (r) => ({ titre: txt(r?.titre, 120), texte: txt(r?.texte), source: txt(r?.source, 300),
      lieu: lieu(r?.lieu), consigne: txt(r?.consigne, 300), question: txt(r?.question, 300) })),
    documents: liste(o.documents, LIMITES.documents[1], (d) => ({ genre: txt(d?.genre, 60), titre: txt(d?.titre, 160), texte: txt(d?.texte),
      source: txt(d?.source, 300), utile: d?.utile !== false, verdict: txt(d?.verdict, 400) })),
    pointsDeVue: liste(o.pointsDeVue, LIMITES.pdv[1], (p) => ({ qui: txt(p?.qui, 80), titre: txt(p?.titre, 160), texte: txt(p?.texte),
      source: txt(p?.source, 300), consigne: txt(p?.consigne, 400), secteurs: liste(p?.secteurs, 8, (x) => x).filter((x) => ids.has(x)),
      question: txt(p?.question, 300) })),
    decision: { texte: txt(o.decision?.texte), source: txt(o.decision?.source, 300),
      zones: Object.fromEntries(Object.entries(o.decision?.zones || {}).filter(([k, z]) => ids.has(k) && ZONES.includes(z))),
      chrono: liste(o.decision?.chrono, 8, (x) => ({ date: txt(x?.date, 40), texte: txt(x?.texte, 300) })) },
    depuis: { titre: txt(o.depuis?.titre, 120), texte: txt(o.depuis?.texte), source: txt(o.depuis?.source, 300) },
    questions: { hypothese: txt(o.questions?.hypothese, 300), documents: txt(o.questions?.documents, 300), decision: txt(o.questions?.decision, 300) }
  };
}

/* ------------------------------------------------------------ ce qu'il faut pour jouer */

const rempli = (x) => String(x || '').trim().length >= 2;

/**
 * Ce qui manque pour jouer l'enquête : une liste de { ou, quoi }, vide quand tout y est. `conseils` : ce qui
 * n'empêche pas de jouer, mais qu'on recommande (une source, la Nation dont c'est le territoire…).
 */
export function verifier(m) {
  const manque = [], conseils = [];
  const exige = (ok, ou, quoi) => { if (!ok) manque.push({ ou, quoi }); };
  const [smin, smax] = LIMITES.secteurs, [rmin, rmax] = LIMITES.releves, [dmin, dmax] = LIMITES.documents, [pmin, pmax] = LIMITES.pdv;
  exige(rempli(m.titre), 'Le territoire', 'le nom de l\'enquête');
  exige(rempli(m.lieu), 'Le territoire', 'le nom du territoire protégé');
  exige(rempli(m.annee), 'Le territoire', 'l\'année de la décision');
  exige(rempli(m.question), 'La question', 'la question du jeu');
  exige(m.contexte.filter(rempli).length >= 2, 'Où sommes-nous ?', 'au moins deux phrases pour situer le territoire');
  exige(m.secteurs.length >= smin && m.secteurs.length <= smax, 'Les secteurs', `de ${smin} à ${smax} secteurs`);
  m.secteurs.forEach((s, i) => {
    exige(rempli(s.nom), 'Les secteurs', `le nom du secteur ${i + 1}`);
    exige(rempli(s.fait), 'Les secteurs', `un fait réel sur le secteur ${i + 1}${rempli(s.nom) ? ` (${s.nom})` : ''}`);
    exige(rempli(s.source), 'Les secteurs', `la source du fait du secteur ${i + 1}`);
  });
  exige(m.secteurs.some((s) => s.habite), 'Les secteurs', 'au moins un secteur habité (la question porte sur qui peut y vivre)');
  exige(m.releves.length >= rmin && m.releves.length <= rmax, 'Les relevés', `de ${rmin} à ${rmax} relevés`);
  m.releves.forEach((r, i) => {
    exige(rempli(r.titre) && rempli(r.texte), 'Les relevés', `le titre et le texte du relevé ${i + 1}`);
    exige(rempli(r.source), 'Les relevés', `la source du relevé ${i + 1}`);
    exige(!!r.lieu, 'Les relevés', `le lieu du relevé ${i + 1}, à repérer sur la carte`);
    if (r.lieu === ANCESTRAL && !rempli(m.ancestral.nom)) manque.push({ ou: 'Les relevés', quoi: `le relevé ${i + 1} vise le territoire ancestral : donnez-lui son nom` });
  });
  exige(m.documents.length >= dmin && m.documents.length <= dmax, 'Le dossier', `de ${dmin} à ${dmax} documents`);
  m.documents.forEach((d, i) => {
    exige(rempli(d.titre) && rempli(d.texte), 'Le dossier', `le titre et le texte du document ${i + 1}`);
    exige(rempli(d.source), 'Le dossier', `la source du document ${i + 1}`);
    exige(rempli(d.verdict), 'Le dossier', `le verdict du document ${i + 1} (ce qu'on dit après le tri)`);
  });
  exige(m.documents.filter((d) => d.utile).length >= 3, 'Le dossier', 'au moins trois documents utiles');
  exige(m.documents.some((d) => !d.utile), 'Le dossier', 'au moins un document vrai, mais qui ne sert pas à la question');
  exige(m.pointsDeVue.length >= pmin && m.pointsDeVue.length <= pmax, 'Les points de vue', `de ${pmin} à ${pmax} points de vue`);
  m.pointsDeVue.forEach((p, i) => {
    exige(rempli(p.qui) && rempli(p.titre) && rempli(p.texte), 'Les points de vue', `qui parle, le titre et le texte du point de vue ${i + 1}`);
    exige(rempli(p.source), 'Les points de vue', `la source du point de vue ${i + 1}`);
    exige(rempli(p.consigne), 'Les points de vue', `ce que l'équipe doit regarder après le point de vue ${i + 1}`);
  });
  exige(rempli(m.decision.texte) && rempli(m.decision.source), 'La vraie décision', 'ce qui a été décidé, et sa source');
  exige(m.secteurs.every((s) => ZONES.includes(m.decision.zones[s.id])), 'La vraie décision', 'la zone de chaque secteur dans la vraie décision');
  if (!rempli(m.ancestral.nom)) conseils.push({ ou: 'Le territoire', quoi: 'Sur quel territoire autochtone se trouve ce parc ? Nommez-le, avec la Nation, et consultez-la.' });
  if (!m.corridor.length) conseils.push({ ou: 'Les secteurs', quoi: 'Aucun corridor écologique : le jeu n\'en dessinera pas.' });
  if (!m.decision.chrono.some((x) => rempli(x.date) && rempli(x.texte))) conseils.push({ ou: 'La vraie décision', quoi: 'Une chronologie (deux ou trois dates) aide à raconter la décision.' });
  return { manque, conseils, pret: !manque.length };
}

/* ------------------------------------------------------------ la carte, dessinée d'office */

/**
 * La carte schématique d'une enquête : le territoire en cases (deux rangées), dans le même cadre que la carte de
 * Forillon (460 × 380). Pour chaque secteur : son tracé, la place de son nom et de sa maison ; puis le corridor
 * (de la terre, à l'ouest, aux secteurs choisis, dans l'ordre), et le territoire ancestral autour de tout.
 */
export function geometrie(secteurs, corridor = []) {
  const n = secteurs.length;
  const rangs = n <= 3 ? 1 : 2;
  const haut = Math.ceil(n / rangs), bas = n - haut;
  const X0 = 48, X1 = 408, Y0 = 118, Y1 = 322;
  const hRang = (Y1 - Y0) / rangs;
  const cases = [];
  [haut, bas].slice(0, rangs).forEach((k, r) => {
    const w = (X1 - X0) / k;
    for (let j = 0; j < k; j++) {
      // une côte un peu irrégulière : le bord du haut (rang 0) et du bas (dernier rang) ondule
      const x0 = X0 + j * w, x1 = x0 + w, y0 = Y0 + r * hRang, y1 = y0 + hRang;
      const dy = (j % 2 ? 6 : -4);
      const haut0 = r === 0 ? y0 + dy : y0, bas0 = r === rangs - 1 ? y1 - dy : y1;
      cases.push({ d: `M${x0.toFixed(0)},${haut0.toFixed(0)} L${x1.toFixed(0)},${(r === 0 ? y0 - dy / 2 : y0).toFixed(0)} L${x1.toFixed(0)},${(r === rangs - 1 ? y1 + dy / 2 : y1).toFixed(0)} L${x0.toFixed(0)},${bas0.toFixed(0)} Z`,
        cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
    }
  });
  const geo = secteurs.map((s, i) => ({ id: s.id, d: cases[i].d, tx: Math.round(cases[i].cx), ty: Math.round(cases[i].cy + 14),
    maison: [Math.round(cases[i].cx), Math.round(cases[i].cy - 10)], c: [Math.round(cases[i].cx), Math.round(cases[i].cy)] }));
  const par = Object.fromEntries(geo.map((g) => [g.id, g]));
  // le corridor : de la terre (à l'ouest) au premier secteur, puis de secteur en secteur, un peu sous les noms
  const pts = corridor.map((sid) => par[sid]).filter(Boolean).map((g) => [g.c[0], g.c[1] + 26]);
  const liens = pts.length ? [[[6, pts[0][1]], pts[0], corridor[0]], ...pts.slice(1).map((p, i) => [pts[i], p, corridor[i + 1]])] : [];
  return {
    secteurs: geo,
    liens,
    corrTexte: pts.length ? [Math.round((pts[0][0] + 6) / 2 + 10), pts[0][1] + 13] : null,
    terre: `M0,${Y0 - 12} L${X0},${Y0} L${X0},${Y1} L0,${Y1 + 12} Z`,
    enveloppe: `M2,${Y0 - 30} L${X1 + 22},${Y0 - 30} Q${X1 + 44},${Y0 - 30} ${X1 + 44},${Y0 - 8} L${X1 + 44},${Y1 + 8} Q${X1 + 44},${Y1 + 30} ${X1 + 22},${Y1 + 30} L2,${Y1 + 30}`
  };
}

/* ------------------------------------------------------------ le contenu du jeu */

const nettoie = (t) => String(t || '').trim();

/**
 * Le contenu de jeu d'une enquête : la même forme que contenu/forillon.json, à partir du contenu d'origine (`base`)
 * pour ce qui ne change pas (les zones, les étapes, les gestes reconnus, le questionnaire). Les questions gardent les
 * identifiants de la banque (F1.2, F3.4, F4.3…) : les réglages (formats, minutes) s'appliquent tels quels.
 */
export function versContenu(m, base) {
  const annee = nettoie(m.annee) || '…';
  const qui = nettoie(m.decideur) || 'le gouvernement';
  const anc = nettoie(m.ancestral.nom);
  const geo = geometrie(m.secteurs, m.corridor);
  const g = Object.fromEntries(geo.secteurs.map((x) => [x.id, x]));
  const nom = (sid) => m.secteurs.find((s) => s.id === sid)?.nom || '';
  const habites = m.secteurs.filter((s) => s.habite);
  // les étapes : celles du jeu, sans « Agir aujourd'hui » (rien à y montrer), renumérotées
  const etapes = base.etapes.filter((x) => x.id !== 'agir').map((x, i) => ({ ...x, n: String(i + 1),
    t: x.id === 'bilan' ? `Découvrir la décision de ${annee}` : x.t }));
  // les questions : identifiants de la banque, pour que les formats et les réglages s'appliquent
  const Q = (idq, etape, eleve, o = {}) => ({ id: idq, forme: 'Ouverte', etape, ecrit: !o.orale, sort: 'posee', q: eleve, eleve, sources: [], ...o });
  const banque = [
    Q('F1.2', 'arrivee', nettoie(m.questions.hypothese) || `Avant ${annee}, des gens vivaient-ils sur ce territoire ? Écrivez votre hypothèse.`,
      { attendu: 'Répondez par oui ou par non. Donnez une raison. Vous vérifierez ensuite.', defaut: 'requise' }),
    ...m.releves.map((r, i) => (nettoie(r.question) ? Q(`F2.${i + 1}`, 'marche', nettoie(r.question), { defaut: 'facultative' }) : null)).filter(Boolean),
    { ...Q('F3.1', 'dossier', 'Quelles sont les trois informations les plus utiles pour répondre à la question du jeu ?'), ecrit: false },
    Q('F3.4', 'dossier', 'Pourquoi ces trois documents ? Pour chacun, dites en quoi il aide à répondre à la question du jeu.',
      { attendu: 'Une raison par document, avant de voir le verdict.', defaut: 'requise' }),
    ...(nettoie(m.questions.documents) ? [Q('F3.2', 'dossier', nettoie(m.questions.documents), { defaut: 'requise' })] : []),
    Q('F4.3', 'trace', `Quels villages votre ligne vide-t-elle ?${m.corridor.length ? ' Le corridor tient-il ?' : ''} Pourquoi gardez-vous cette ligne ?`,
      { attendu: `Nommez les villages vidés, ou dites qu'aucun ne l'est.${m.corridor.length ? ' Dites si le corridor est continu.' : ''} Donnez une raison.`, defaut: 'requise' }),
    ...m.pointsDeVue.map((p, i) => (nettoie(p.question) ? Q(`F5.${i + 1}`, 'trace', nettoie(p.question), { defaut: i === m.pointsDeVue.length - 1 ? 'requise' : 'facultative' }) : null)).filter(Boolean),
    Q('F6.1', 'bilan', nettoie(m.questions.decision) || `Qu'a décidé ${qui} en ${annee} ? Nommez une différence avec votre ligne.`,
      { attendu: `Une phrase sur la décision de ${annee}. Une phrase sur votre ligne.`, defaut: 'requise' }),
    Q('F7.1', 'debrief', `Qui a décidé en ${annee} ? Qui n'a pas pu décider ? Pourquoi ?`, { orale: true, defaut: 'on' }),
    Q('F7.5', 'debrief', 'Votre ligne serait-elle la même si vous aviez entendu les points de vue dès le début ?', { orale: true, defaut: 'on' }),
    Q('F7.8', 'debrief', 'Qui décide ce qu\'est un parc, et selon quelles règles ? Qui n\'était pas autour de la table ?', { orale: true, defaut: 'on' })
  ];
  const sources = [...new Set([...m.secteurs.map((s) => s.source), ...m.releves.map((r) => r.source), ...m.documents.map((d) => d.source),
    ...m.pointsDeVue.map((p) => p.source), m.decision.source, m.depuis.source].map(nettoie).filter(Boolean))];
  return {
    version: `Enquête : ${nettoie(m.titre)}`,
    enquete: { titre: nettoie(m.titre), lieu: nettoie(m.lieu), region: nettoie(m.region), annee, ancestral: anc, peuple: nettoie(m.ancestral.peuple) },
    question: nettoie(m.question),
    miseEnRoute: { min: base.miseEnRoute.min, etapes: ['Projeter la question du jeu, et situer le territoire.',
      'Former les équipes de 2 ou 3 élèves : un seul Chromebook par équipe.', 'Afficher le code de la séance ; chaque équipe l\'entre et choisit son nom.',
      'Dire la règle : une seule équipe, un seul camp. Personne ne joue contre personne.'] },
    etapes,
    secteurs: m.secteurs.map((s) => ({ id: s.id, nom: nettoie(s.nom), habite: !!s.habite, fait: nettoie(s.fait), src: nettoie(s.source),
      d: g[s.id].d, tx: g[s.id].tx, ty: g[s.id].ty, maison: g[s.id].maison })),
    zones: Object.fromEntries(Object.entries(base.zones).map(([k, z]) => [k, { ...z, ex: undefined }])),
    ordreZones: base.ordreZones,
    corridor: [...m.corridor],
    releves: m.releves.map((r, i) => {
      const lieuG = r.lieu === ANCESTRAL ? { c: [126, 70] } : g[r.lieu] || { c: [230, 220] };
      const qid = nettoie(r.question) ? [`F2.${i + 1}`] : [];
      return { cx: lieuG.c[0] + (r.lieu === ANCESTRAL ? 0 : 22), cy: lieuG.c[1] + (r.lieu === ANCESTRAL ? 0 : 12), t: nettoie(r.titre), x: nettoie(r.texte),
        s: nettoie(r.source), copie: [], sert: qid, surprise: false,
        lieu: { cibles: [r.lieu === ANCESTRAL ? 'gespeg' : r.lieu],
          consigne: nettoie(r.consigne) || (r.lieu === ANCESTRAL ? `Touchez le nom ${anc} sur la carte.` : `Touchez le secteur ${nom(r.lieu)} sur la carte.`),
          indice: r.lieu === ANCESTRAL ? 'Cherchez en haut de la carte : le nom en lettres capitales.' : `Cherchez le nom « ${nom(r.lieu)} » sur la carte.` } };
    }),
    documents: m.documents.map((d, i) => ({ id: `e${i + 1}`, genre: nettoie(d.genre) || 'Document', utile: !!d.utile, t: nettoie(d.titre), x: nettoie(d.texte),
      s: nettoie(d.source), v: nettoie(d.verdict), copie: [], sert: [], surprise: false })),
    complications: m.pointsDeVue.map((p, i) => ({ id: `p${i + 1}`, sur: `D'autres points de vue · ${i + 1} sur ${m.pointsDeVue.length} · ${nettoie(p.qui)}`,
      qui: nettoie(p.qui), t: nettoie(p.titre), x: escTexte(p.texte), s: nettoie(p.source), quoi: escTexte(p.consigne), copie: [],
      sert: nettoie(p.question) ? [`F5.${i + 1}`] : [], surprise: true,
      touche: { secteurs: [...(p.secteurs || [])], pourquoi: (p.secteurs || []).length ? `Ce point de vue touche : ${p.secteurs.map(nom).join(', ')}.` : 'Ce point de vue ne vise pas un secteur en particulier.' } })),
    mentions: Object.fromEntries(Object.entries(base.mentions).filter(([k]) => (anc || k !== 'couches') && (m.corridor.length || !['repare', 'corridor'].includes(k)))
      .map(([k, v]) => [k, k === 'releves' ? { ...v, q: 'Tous les relevés faits avant d\'ouvrir le dossier. Vous avez lu le terrain avant de décider.' } : v])),
    banque,
    programme: base.programme, notes: base.notes, observer: base.observer, visees: base.visees, echelle: base.echelle,
    avantApres: base.avantApres, avis: base.avis, plan: base.plan,
    bilan: [{ t: `Ce qui est arrivé, en ${annee}`, texte: nettoie(m.decision.texte), src: nettoie(m.decision.source), copie: [], sert: ['F6.1'],
      surprise: true, paires: [], chronoTitre: `La décision de ${annee}`,
      chrono: m.decision.chrono.filter((x) => rempli(x.date) && rempli(x.texte)).map((x) => ({ d: nettoie(x.date), t: nettoie(x.texte) })) },
    ...(rempli(m.depuis.texte) ? [{ t: nettoie(m.depuis.titre) || 'Et depuis ?', texte: nettoie(m.depuis.texte), src: nettoie(m.depuis.source), copie: [], sert: [], surprise: true, paires: [] }] : [])],
    sources: sources.map((x) => ({ t: x, x: '' })),
    dossier: { releve: '', familles: base.dossier.familles, questions: {} },
    agir: null, ailleurs: [],
    position: {
      encadres: m.corridor.length ? [{ id: 'corridor', t: 'Le corridor écologique',
        x: `Un passage de nature qui relie deux milieux : les animaux et les plantes peuvent aller de l'un à l'autre. Sur la carte, c'est le trait « corridor » : il tient tant que ${m.corridor.map(nom).join(' et ')} ${m.corridor.length > 1 ? 'restent' : 'reste'} en préservation ou en milieu sauvage.`, s: '' }] : [],
      relance: base.position?.relance || ''
    },
    contexte: { t: 'Où sommes-nous ?', jeanne: 'Bonjour ! Je suis Jeanne, garde-parc. Avant de partir sur le terrain, regardons où nous sommes.',
      lignes: [...m.contexte.map(nettoie).filter(Boolean), 'Tout est réel : le territoire, les chiffres, les documents. Seule Jeanne, la garde-parc, est un personnage inventé.'],
      legende: '', s: '', bouton: 'Nous savons où nous sommes', sansCarte: true },
    // la décision réelle, secteur par secteur (l'étape 5 la dessine à côté de la ligne de l'équipe)
    decision: { zones: { ...m.decision.zones } },
    carte: {
      liens: geo.liens, corrTexte: geo.corrTexte, terre: geo.terre,
      enveloppe: anc ? { d: geo.enveloppe, nom: anc.toUpperCase(), titre: anc, sous: nettoie(m.ancestral.peuple) ? `territoire ${nettoie(m.ancestral.peuple)}` : '' } : null,
      etiquettes: [{ x: 230, y: 36, t: nettoie(m.region).toUpperCase() }].filter((x) => x.t),
      note: 'Carte schématique, dessinée d\'office : les secteurs sont des cases, leurs positions sont approximatives.',
      sansDecor: true
    },
    textes: {
      annee, habitesEn: `Un secteur habité en ${annee}.`, sansVillage: 'Sans village.',
      arriveeGuide: `Bienvenue ! <b>Ici, tout est réel</b> : le territoire, les chiffres, les documents. Il n'y a que moi d'inventée. Votre équipe va tracer la limite d'un parc. <b>D'abord, écrivez une hypothèse.</b>`,
      arriveeLead: `En ${annee}, ${qui} a tracé une ligne sur ce territoire : ${nettoie(m.lieu)}. À l'intérieur : un territoire protégé. À l'extérieur : la vie continue.`,
      arriveeAvert: `Le lieu est réel : ${nettoie(m.lieu)}${nettoie(m.region) ? `, ${nettoie(m.region)}` : ''}${anc ? `, sur ${anc}` : ''}. La limite que vous tracerez est la vôtre.`,
      carteTitre: `Carte schématique de ${nettoie(m.lieu)} en ${annee} : ${m.secteurs.length} secteurs, ${habites.length} habités`,
      territoireAncestral: anc ? `Territoire ancestral${nettoie(m.ancestral.peuple) ? ` ${nettoie(m.ancestral.peuple)}` : ''}` : '',
      ancestralNote: anc ? `${anc} couvre tous les secteurs, dedans comme dehors.` : ''
    }
  };
}

/** Le texte d'un point de vue est affiché tel quel (comme ceux de Forillon) : on l'échappe d'abord. */
function escTexte(t) {
  return String(t || '').trim().replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
}
