// eleve/decors.js — les décors dessinés des lieux de l'étape 2 (lot 3 : « Jeanne plus vivante, un décor par lieu »).
//
// Six petits dessins originaux, faits pour le jeu (aucune image reprise) : un par relevé, en tête de sa fiche. Des
// formes simples, dans les couleurs neutres de la charte (mer, terre, sable, roche) : le rouge, le vert et l'ocre
// gardent leur sens. Toutes les couleurs sont des variables : les décors suivent l'affichage clair, sombre ou
// contrasté. Décoratifs : le texte du relevé dit tout (aria-hidden, dans ecrans.js).

const W = 320, H = 110;
const svg = (corps) => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" focusable="false">${corps}</svg>`;

// des morceaux qui reviennent
const ciel = (y = H) => `<rect width="${W}" height="${y}" fill="var(--fond-2)"/>`;
const mer = (y) => `<rect y="${y}" width="${W}" height="${H - y}" fill="var(--mer)"/>
  <path d="M0,${y + 9} q10,-3 20,0 t20,0 t20,0 M140,${y + 16} q10,-3 20,0 t20,0 M250,${y + 7} q10,-3 20,0 t20,0"
    fill="none" stroke="var(--surface)" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>`;
const epinette = (x, y, h, f = 'var(--roche)') => `<path d="M${x},${y - h} L${x + h * 0.32},${y - h * 0.45} L${x + h * 0.18},${y - h * 0.45}
  L${x + h * 0.4},${y} L${x - h * 0.4},${y} L${x - h * 0.18},${y - h * 0.45} L${x - h * 0.32},${y - h * 0.45} Z" fill="${f}"/>`;
const maison = (x, y, w, h, toit = 'var(--roche)') => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="var(--surface)" stroke="var(--doux)" stroke-width="1.2"/>
  <path d="M${x - 3},${y - h} L${x + w / 2},${y - h - w * 0.45} L${x + w + 3},${y - h} Z" fill="${toit}"/>
  <rect x="${x + w * 0.38}" y="${y - h * 0.55}" width="${w * 0.24}" height="${h * 0.55}" fill="var(--fort)"/>`;
const oiseau = (x, y, s = 1) => `<path d="M${x - 6 * s},${y} q${3 * s},${-4 * s} ${6 * s},0 q${3 * s},${-4 * s} ${6 * s},0" fill="none" stroke="var(--doux)" stroke-width="1.4" stroke-linecap="round"/>`;
const soleil = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--sable)" stroke="var(--fort)" stroke-width="1.5"/>`;

export const DECORS = [
  // 1. Gespe'gewa'gi : « là où la terre prend fin » — la pointe de la presqu'île devant la mer
  svg(`${ciel()}${soleil(250, 46, 18)}${mer(70)}
    <path d="M0,70 L0,38 Q40,30 80,36 Q130,28 170,44 L205,56 L214,70 Z" fill="var(--terre)" stroke="var(--fort)" stroke-width="1.2"/>
    <path d="M0,70 L0,52 Q50,46 100,52 Q150,50 196,62 L205,70 Z" fill="var(--fort)" opacity=".55"/>
    ${epinette(30, 40, 16)}${epinette(44, 39, 12)}${epinette(96, 36, 15)}${epinette(112, 37, 11)}
    ${oiseau(270, 24)}${oiseau(288, 32, 0.8)}`),
  // 2. Grande-Grave : les maisons des pêcheurs face à la baie, et les vigneaux où sèche la morue
  svg(`${ciel()}${mer(74)}
    <path d="M0,74 L0,58 Q80,52 170,58 L230,66 L240,74 Z" fill="var(--terre)"/>
    ${maison(22, 62, 26, 18)}${maison(60, 60, 22, 16)}${maison(96, 62, 30, 20)}${maison(140, 63, 24, 15)}
    <g stroke="var(--doux)" stroke-width="1.4">${[176, 194, 212].map((x) => `<path d="M${x},70 L${x},60 M${x + 14},70 L${x + 14},60"/>`).join('')}
      <path d="M172,60 L230,60" stroke-width="2.6"/></g>
    <path d="M250,86 L282,86 L276,94 L256,94 Z" fill="var(--roche)"/><path d="M266,86 L266,72" stroke="var(--roche)" stroke-width="1.5"/>
    <path d="M266,73 L279,84 L266,84 Z" fill="var(--surface)" stroke="var(--doux)"/>
    ${oiseau(300, 30)}`),
  // 3. Le passage vers l'intérieur : la forêt, un sentier, des pistes d'animaux qui le traversent
  svg(`${ciel()}<rect y="72" width="${W}" height="38" fill="var(--terre)"/>
    ${[12, 34, 58, 86, 110, 222, 246, 270, 296, 316].map((x, i) => epinette(x, 76 + (i % 2) * 3, 34 + (i % 3) * 8)).join('')}
    ${[22, 48, 72, 98, 234, 258, 284, 308].map((x, i) => epinette(x, 98 + (i % 2) * 3, 26 + (i % 3) * 6)).join('')}
    <path d="M130,110 Q150,86 160,72 Q170,86 196,110 Z" fill="var(--sable)"/>
    <g fill="var(--doux)">${[[140, 100], [150, 92], [158, 84], [170, 90], [180, 98]].map(([x, y]) =>
      `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.6"/><ellipse cx="${x + 4}" cy="${y - 1}" rx="1.6" ry="2.2"/>`).join('')}</g>`),
  // 4. Les maisons du territoire : une rue de village, son église et son école
  svg(`${ciel()}<rect y="80" width="${W}" height="30" fill="var(--terre)"/><rect y="88" width="${W}" height="8" fill="var(--sable)"/>
    ${maison(14, 82, 28, 20)}${maison(54, 82, 24, 17)}
    <rect x="96" y="48" width="34" height="34" fill="var(--surface)" stroke="var(--doux)" stroke-width="1.2"/>
    <path d="M92,48 L113,32 L134,48 Z" fill="var(--roche)"/><rect x="108" y="14" width="10" height="20" fill="var(--surface)" stroke="var(--doux)"/>
    <path d="M106,14 L113,2 L120,14 Z" fill="var(--roche)"/><path d="M113,0 L113,-6" stroke="var(--doux)"/>
    <rect x="108" y="64" width="10" height="18" fill="var(--fort)"/>
    <rect x="150" y="58" width="52" height="24" fill="var(--surface)" stroke="var(--doux)" stroke-width="1.2"/>
    <path d="M146,58 L176,46 L206,58 Z" fill="var(--roche)"/>
    ${[156, 170, 186].map((x) => `<rect x="${x}" y="64" width="9" height="8" fill="var(--mer)" stroke="var(--doux)" stroke-width=".8"/>`).join('')}
    ${maison(222, 82, 26, 19)}${maison(262, 82, 30, 21)}${epinette(306, 82, 26)}`),
  // 5. Les terres à bois : la forêt découpée en lots, une clôture, une corde de bois
  svg(`${ciel()}<rect y="66" width="${W}" height="44" fill="var(--terre)"/>
    ${[10, 28, 46, 64, 150, 168, 186, 204, 222, 240, 258, 276, 294, 312].map((x, i) => epinette(x, 70 + (i % 3) * 2, 30 + (i % 4) * 7)).join('')}
    <g stroke="var(--doux)" stroke-width="1.5">${[86, 104, 122, 140].map((x) => `<path d="M${x},98 L${x},76"/>`).join('')}
      <path d="M84,82 L142,82 M84,92 L142,92"/></g>
    <g fill="var(--sable)" stroke="var(--doux)" stroke-width="1">${[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((k) =>
      `<circle cx="${178 + k * 9 + (r % 2) * 4}" cy="${100 - r * 8}" r="4.4"/>`).join('')).join('')}</g>
    <path d="M70,104 L80,104 L78,98 L72,98 Z" fill="var(--fort)"/>`),
  // 6. Le Cap-Bon-Ami : le lever du soleil sur la mer, au pied des falaises
  svg(`${ciel()}<circle cx="196" cy="74" r="26" fill="var(--sable)" stroke="var(--fort)" stroke-width="1.5"/>
    <g stroke="var(--fort)" stroke-width="1.6" stroke-linecap="round">${[-60, -35, -12, 12, 35, 60].map((a) => {
      const r = Math.PI * (a - 90) / 180;
      return `<path d="M${(196 + 34 * Math.cos(r)).toFixed(1)},${(74 + 34 * Math.sin(r)).toFixed(1)} L${(196 + 44 * Math.cos(r)).toFixed(1)},${(74 + 44 * Math.sin(r)).toFixed(1)}"/>`;
    }).join('')}</g>
    ${mer(74)}
    <path d="M0,110 L0,30 Q20,26 34,34 L52,40 L62,58 L70,74 L86,110 Z" fill="var(--terre)" stroke="var(--fort)" stroke-width="1.2"/>
    <path d="M10,110 L14,40 M30,110 L34,36 M48,110 L50,44" stroke="var(--fort)" stroke-width="1" opacity=".6"/>
    ${epinette(18, 32, 12)}${epinette(34, 34, 10)}
    ${oiseau(246, 30)}${oiseau(262, 40, 0.8)}${oiseau(120, 36, 0.9)}`)
];
