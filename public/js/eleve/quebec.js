// eleve/quebec.js — la carte schématique du sud du Québec, pour situer Forillon avant de jouer (retour d'essai,
// 21 déc. 2026 : « c'est où, Forillon ? »). Données : Natural Earth (domaine public), simplifiées
// (outils de travail, hors du dépôt) ; positions justes, formes simplifiées. Aucune couleur de sens : du neutre.

const W = 560, H = 293;
const QC = 'M194,257 L183,258 L191,253 L197,247 L194,257ZM379,155 L368,157 L361,151 L347,151 L347,154 L339,154 L339,168 L336,172 L320,180 L321,175 L315,173 L294,205 L292,216 L287,224 L286,238 L282,245 L274,253 L275,258 L272,259 L269,265 L266,262 L262,265 L257,264 L252,276 L162,276 L189,260 L194,258 L197,250 L206,234 L217,227 L235,211 L259,203 L279,191 L292,177 L309,152 L322,139 L343,124 L389,104 L419,98 L439,101 L446,104 L456,114 L456,117 L448,115 L455,122 L455,128 L452,133 L444,136 L439,142 L427,150 L421,149 L408,143 L404,146 L393,146 L380,152 L379,155ZM524,182 L518,183 L520,175 L531,166 L535,166 L521,178 L520,181 L524,182ZM551,56 L526,63 L520,57 L498,54 L486,55 L483,57 L466,54 L457,56 L426,54 L413,56 L407,55 L402,59 L392,58 L380,67 L368,94 L342,101 L344,103 L335,106 L331,111 L324,116 L312,134 L303,142 L265,132 L271,135 L280,136 L295,142 L300,147 L294,162 L281,175 L274,187 L259,201 L241,206 L219,222 L211,226 L209,229 L206,232 L197,245 L190,246 L181,255 L173,254 L182,258 L183,262 L172,267 L169,263 L171,252 L166,250 L158,249 L129,259 L123,255 L114,255 L107,249 L103,239 L100,240 L100,243 L97,242 L91,238 L88,232 L79,227 L48,218 L32,192 L26,172 L28,169 L27,29 L32,35 L27,27 L27,2 L30,0 L34,0 L41,6 L45,17 L46,9 L50,4 L47,0 L560,0 L560,57 L551,56ZM489,99 L474,92 L468,84 L450,74 L448,72 L458,69 L488,76 L517,92 L523,97 L527,103 L512,105 L489,99Z';
const VOISINS = 'M162,276 L252,276 L257,264 L266,262 L269,265 L275,258 L274,253 L286,238 L287,224 L292,216 L294,205 L315,173 L321,175 L320,180 L336,172 L339,168 L339,154 L347,154 L347,151 L361,151 L368,157 L394,148 L410,154 L417,164 L434,157 L433,159 L442,162 L436,177 L425,188 L439,190 L437,197 L447,224 L464,227 L467,230 L460,233 L482,245 L498,245 L497,249 L504,250 L519,240 L524,249 L532,247 L536,252 L538,258 L533,261 L545,264 L481,291 L473,289 L474,293 L407,293 L417,290 L420,286 L414,289 L449,265 L449,262 L453,263 L452,270 L458,275 L457,270 L459,267 L480,261 L438,261 L439,256 L453,241 L448,242 L444,237 L445,242 L440,249 L409,267 L403,263 L405,259 L401,262 L402,267 L394,272 L382,273 L375,269 L375,281 L378,283 L373,290 L362,293 L0,293 L0,13 L15,15 L27,29 L26,172 L32,192 L45,214 L57,221 L79,227 L97,242 L103,239 L107,249 L114,255 L129,259 L166,250 L171,252 L169,263 L172,267 L162,276ZM22,20 L24,8 L27,2 L27,27 L22,20ZM560,226 L560,236 L554,237 L553,236 L560,226ZM550,235 L544,247 L553,245 L560,237 L560,250 L538,252 L533,246 L532,237 L535,227 L550,201 L560,192 L560,223 L543,237 L550,235ZM465,213 L486,217 L513,214 L517,217 L503,226 L505,234 L495,235 L489,232 L493,229 L488,225 L491,221 L482,226 L486,226 L484,228 L474,226 L469,218 L459,217 L458,209 L451,205 L462,190 L460,202 L465,209 L465,213Z';
const VILLES = {"Montréal": [194.0, 255.3], "Québec": [260.1, 200.4], "Rimouski": [335.4, 131.8]};
const FORILLON = [452.2, 113.8];

/** La carte : le Québec plus clair que ses voisins, trois villes repères, Forillon marqué d'une étoile. */
export function carteQuebec() {
  const [fx, fy] = FORILLON;
  const etoile = (x, y, r) => Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `<svg class="carte-qc" viewBox="0 0 ${W} ${H}" role="img"
    aria-label="Carte schématique du sud du Québec : Forillon est au bout de la péninsule gaspésienne, à l'est, loin de Montréal et de Québec.">
    <rect width="${W}" height="${H}" fill="var(--mer)"/>
    <path d="${VOISINS}" fill="var(--fond-2)" stroke="var(--trait)" stroke-width="0.8"/>
    <path d="${QC}" fill="var(--surface)" stroke="var(--fort)" stroke-width="1.1" stroke-linejoin="round"/>
    ${Object.entries(VILLES).map(([n, [x, y]]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="var(--encre)"/>
      <text x="${x + 6}" y="${y + 4}" class="carte-qc-v">${n}</text>`).join('')}
    <polygon points="${etoile(fx, fy, 9)}" fill="var(--encre)" stroke="var(--surface)" stroke-width="1.2"/>
    <path d="M${fx - 6},${fy - 8} L${fx - 40},${fy - 48}" stroke="var(--encre)" stroke-width="1"/>
    <text x="${fx - 44}" y="${fy - 52}" text-anchor="end" class="carte-qc-f">Parc national Forillon</text>
    <text x="10" y="${H - 10}" class="carte-qc-s">Données : Natural Earth (domaine public)</text>
  </svg>`;
}
