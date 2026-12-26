// Douane — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, plus tard, par jeu.js.
// Une caisse : { couleur: 'rouge'|'bleu', forme: 'caisse'|'tonneau', taille: 'grande'|'petite', scelle, suspect, diplo }.
// Un tri : { critere: 'couleur'|'forme'|'taille', inverse }. Directions : 0 fouille (haut), 1 quai droit, 3 quai gauche.
const TAU = Math.PI * 2, POLICE = 'Fredoka, system-ui, sans-serif';
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };
export const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const TAILLES = { grande: 146, petite: 88 };
export const VIE = 'M9 2h6a2 2 0 0 1 2 2c0 2.4-2 3.2-2 6v3h4a2 2 0 0 1 2 2v3H3v-3a2 2 0 0 1 2-2h4v-3c0-2.8-2-3.6-2-6a2 2 0 0 1 2-2zM4 20h16v2H4z';   // tampon de douanier, carré de 24
const TEINTES = {
  rouge: { clair: '#ff8a70', base: '#e2482f', fonce: '#a82a18', bord: '#5c1208' },
  bleu: { clair: '#86bdff', base: '#3478e0', fonce: '#1c4fa6', bord: '#0a2558' },
  gris: { clair: '#d9cbb0', base: '#b09b78', fonce: '#82704f', bord: '#443923' }
};
const ENCRE = '#26221a', PAPIER = '#f6edd6', JAUNE = '#f7e85a', ROUGE = '#c02a1c';
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) };
const texte = (c, s, x, y, px, col, align = 'left', gras = 600) => { c.font = `${gras} ${px}px ${POLICE}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y) };

// ---------- Étiquettes : une forme chacune, lisibles sans la couleur ----------
export function sceau(c, x, y, r) {   // scellé : cachet de cire dentelé et cadenas
  c.save(); c.translate(x, y); c.beginPath();
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, q = r * (i % 2 ? 0.88 : 1.04); c.lineTo(Math.cos(a) * q, Math.sin(a) * q) }
  c.closePath(); c.fillStyle = '#fff4d8'; c.fill(); c.strokeStyle = ENCRE; c.lineWidth = r * 0.12; c.stroke();
  c.lineWidth = r * 0.17; c.beginPath(); c.arc(0, -r * 0.1, r * 0.27, Math.PI, 0); c.stroke();
  c.fillStyle = ENCRE; rr(c, -r * 0.43, -r * 0.1, r * 0.86, r * 0.62, r * 0.1); c.fill(); c.restore();
}
export function danger(c, x, y, r) {   // suspect : triangle et point d'exclamation
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -r * 0.95); c.lineTo(r * 1.02, r * 0.8); c.lineTo(-r * 1.02, r * 0.8); c.closePath();
  c.strokeStyle = ENCRE; c.lineWidth = r * 0.34; c.stroke(); c.fillStyle = JAUNE; c.fill();
  c.strokeStyle = ENCRE; c.lineWidth = r * 0.24; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -r * 0.28); c.lineTo(0, r * 0.22); c.stroke();
  c.fillStyle = ENCRE; c.beginPath(); c.arc(0, r * 0.56, r * 0.14, 0, TAU); c.fill(); c.restore();
}
export function fanion(c, x, y, r) {   // diplomatique : fanion à queue d'aronde et étoile
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-r, -r * 0.72); c.lineTo(r * 1.1, -r * 0.72); c.lineTo(r * 0.68, 0); c.lineTo(r * 1.1, r * 0.72); c.lineTo(-r, r * 0.72); c.closePath();
  c.fillStyle = '#1f7a4d'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = r * 0.16; c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = r * (i % 2 ? 0.22 : 0.52); c.lineTo(-r * 0.12 + Math.cos(a) * q, Math.sin(a) * q) } c.closePath(); c.fill(); c.restore();
}

// ---------- Une marchandise, centrée en (x, y), de côté T ----------
function corps(c, forme, T, P, rayures) {
  const m = T / 2, e = T * 0.03, fondu = c.globalAlpha; c.lineJoin = 'round';
  const g = c.createLinearGradient(-m, -m, m, m); g.addColorStop(0, P.clair); g.addColorStop(0.35, P.base); g.addColorStop(1, P.fonce);
  const contour = () => { if (forme === 'caisse') rr(c, -m, -m, T, T, T * 0.06); else { c.beginPath(); c.moveTo(-m * 0.66, -m); c.lineTo(m * 0.66, -m); c.bezierCurveTo(m * 1.06, -m * 0.45, m * 1.06, m * 0.45, m * 0.66, m); c.lineTo(-m * 0.66, m); c.bezierCurveTo(-m * 1.06, m * 0.45, -m * 1.06, -m * 0.45, -m * 0.66, -m); c.closePath() } };
  contour(); c.fillStyle = g; c.fill(); c.save(); c.clip();
  if (rayures) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = T * 0.055; for (let i = -6; i < 7; i++) { c.beginPath(); c.moveTo(i * T * 0.18 - m, m); c.lineTo(i * T * 0.18 + m, -m); c.stroke() } }
  c.strokeStyle = P.bord; c.globalAlpha = fondu * 0.5; c.lineWidth = Math.max(1, e * 0.6);
  if (forme === 'caisse') {
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(-m, -m + i * T / 5); c.lineTo(m, -m + i * T / 5); c.stroke() }
    c.globalAlpha = fondu; const b = T * 0.13;
    for (const s of [-1, 1]) { c.fillStyle = P.base; c.fillRect(s < 0 ? -m : m - b, -m, b, T); c.fillStyle = P.clair; c.fillRect(-m, s < 0 ? -m : m - b, T, b * 0.94);
      c.strokeStyle = P.bord; c.lineWidth = e * 0.5; c.strokeRect(s < 0 ? -m : m - b, -m, b, T); c.strokeRect(-m, s < 0 ? -m : m - b, T, b) }
    c.fillStyle = P.bord; for (const a of [-1, 1]) for (const b2 of [-1, 1]) { c.beginPath(); c.arc(a * (m - b / 2), b2 * (m - b / 2), T * 0.02, 0, TAU); c.fill() }
  } else {
    for (const k of [-0.55, -0.2, 0.2, 0.55]) { c.beginPath(); c.moveTo(k * m * 0.75, -m); c.quadraticCurveTo(k * m * 1.35, 0, k * m * 0.75, m); c.stroke() }
    c.globalAlpha = fondu; for (const y of [-0.8, -0.42, 0.42, 0.8]) { c.fillStyle = '#3b3f46'; c.fillRect(-m, y * m - T * 0.035, T, T * 0.07); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-m, y * m - T * 0.035, T, T * 0.016) }
  }
  c.restore(); contour(); c.strokeStyle = P.bord; c.lineWidth = e; c.stroke();
}
export function caisse(c, x, y, k, { echelle = 1, angle = 0, alpha = 1, rayures = false, ombre = true } = {}) {
  if (alpha <= 0) return;
  const T = TAILLES[k.taille] * echelle, m = T / 2, r = Math.max(9 * echelle, T * 0.135 + 5 * echelle);
  c.save(); c.globalAlpha *= alpha; c.translate(x, y);
  if (ombre) { c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(0, m + 2, m * 0.98, T * 0.08, 0, 0, TAU); c.fill() }
  c.rotate(angle); corps(c, k.forme, T, TEINTES[k.couleur] || TEINTES.gris, rayures && k.couleur === 'bleu');
  if (k.scelle) {   // sangles sur toute la marchandise, cachet au milieu
    c.save(); c.strokeStyle = '#fff4d8'; c.lineWidth = T * 0.055; const q = k.forme === 'caisse' ? m : m * 0.84;
    c.beginPath(); c.moveTo(-q, 0); c.lineTo(q, 0); c.moveTo(0, -m); c.lineTo(0, m); c.stroke(); c.restore(); sceau(c, 0, 0, r * 1.12);
  }
  if (k.suspect) danger(c, m * 0.62, -m * 0.6, r);
  if (k.diplo) fanion(c, -m * 0.6, -m * 0.62, r);
  c.restore();
}

// ---------- Décor : port au petit matin ----------
// Géométrie de la zone : le tableau garde la même place à tous les niveaux, rien ne bouge quand un ordre s'ajoute.
export function geometrie(l, h) { const porte = 190, bas = 62; return { porte, bas, cx: l / 2, cy: porte + bas + (h - porte - bas) * 0.46 } }
function grue(c, x, y, s, sens) {
  c.save(); c.translate(x, y); c.scale(s * sens, s); c.lineWidth = 4; c.beginPath();
  c.moveTo(-14, 0); c.lineTo(-8, -92); c.moveTo(14, 0); c.lineTo(8, -92); c.moveTo(-12, -30); c.lineTo(11, -52); c.moveTo(12, -30); c.lineTo(-11, -52);
  c.moveTo(-34, -92); c.lineTo(76, -92); c.moveTo(0, -122); c.lineTo(76, -92); c.moveTo(0, -122); c.lineTo(-34, -92); c.moveTo(0, -122); c.lineTo(0, -92); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.moveTo(56, -92); c.lineTo(56, -58); c.stroke(); c.fillRect(46, -58, 20, 12); c.restore();
}
function ciel(c, l, h, hor, t) {
  const g = c.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, '#182544'); g.addColorStop(0.6, '#4b4a72'); g.addColorStop(1, '#e79a6b'); c.fillStyle = g; c.fillRect(0, 0, l, hor);
  c.fillStyle = c.strokeStyle = '#1b2036'; const s = Math.max(0.35, hor / 260);
  grue(c, l * 0.16, hor, s, 1); grue(c, l * 0.84, hor, s * 0.9, -1);
  const e = c.createLinearGradient(0, hor, 0, h); e.addColorStop(0, '#5d5a78'); e.addColorStop(1, '#17243c'); c.fillStyle = e; c.fillRect(0, hor, l, h - hor);
  c.strokeStyle = 'rgba(255,205,160,.28)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < 14; i++) { const y = hor + 5 + (h - hor) * 0.5 * i / 14, x = (i * 83 % l) + Math.sin(t * 0.7 + i) * 7; c.moveTo(x, y); c.lineTo(x + 16 + i * 2, y) } c.stroke();
}
function tapis(c, cx, y0, h, w, t) {   // tapis roulant vertical, du bas vers le poste de tri
  c.fillStyle = '#4b515c'; c.fillRect(cx - w / 2 - 9, y0, w + 18, h - y0); c.fillStyle = '#262a32'; c.fillRect(cx - w / 2, y0, w, h - y0);
  c.save(); c.beginPath(); c.rect(cx - w / 2, y0, w, h - y0); c.clip(); c.strokeStyle = '#3a404b'; c.lineWidth = 3; c.beginPath();
  for (let y = h + 24 - (t * 60) % 24; y > y0 - 24; y -= 24) { c.moveTo(cx - w / 2, y + 8); c.lineTo(cx, y); c.lineTo(cx + w / 2, y + 8) } c.stroke(); c.restore();
}
function fleche(c, x, y, d, s, col) { c.save(); c.translate(x, y); c.rotate(d * Math.PI / 2); c.fillStyle = col; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.9, s * 0.1); c.lineTo(s * 0.36, s * 0.1); c.lineTo(s * 0.36, s * 0.9); c.lineTo(-s * 0.36, s * 0.9); c.lineTo(-s * 0.36, s * 0.1); c.lineTo(-s * 0.9, s * 0.1); c.closePath(); c.fill(); c.restore() }
export { fleche };
function quai(c, l, y, H, cote, allume) {   // bord de cargo et panneau du quai
  const s = cote === 3 ? 1 : -1; c.save(); if (s < 0) { c.translate(l, 0); c.scale(-1, 1) }
  c.fillStyle = '#20304d'; c.beginPath(); c.moveTo(0, y - H * 0.5); c.lineTo(46, y - H * 0.42); c.lineTo(30, y + H * 0.5); c.lineTo(0, y + H * 0.5); c.closePath(); c.fill();
  c.fillStyle = '#8a3b32'; c.beginPath(); c.moveTo(0, y + H * 0.3); c.lineTo(34, y + H * 0.3); c.lineTo(30, y + H * 0.5); c.lineTo(0, y + H * 0.5); c.closePath(); c.fill();
  c.restore(); const x = s > 0 ? 24 : l - 24; c.fillStyle = allume ? JAUNE : 'rgba(12,18,32,.82)'; rr(c, x - 19, y - 27, 38, 54, 10); c.fill(); c.strokeStyle = JAUNE; c.lineWidth = 2; c.stroke();
  fleche(c, x, y, cote, 12, allume ? ENCRE : JAUNE);
}
// Fond de la partie. ouvert : la fouille sert (3 ordres et plus) ; allume : direction éclairée (0, 1, 3) ou null
export function fond(c, l, h, t, { ouvert = true, allume = null } = {}) {
  const G = geometrie(l, h), hor = G.porte + G.bas * 0.55; ciel(c, l, h, hor, t);
  const sol = c.createLinearGradient(0, hor, 0, h); sol.addColorStop(0, '#5b6270'); sol.addColorStop(1, '#343a47'); c.fillStyle = sol; c.beginPath(); c.moveTo(l * 0.2, hor); c.lineTo(l * 0.8, hor); c.lineTo(l * 0.93, h); c.lineTo(l * 0.07, h); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(247,232,90,.55)'; c.lineWidth = 4; c.setLineDash([16, 12]); c.beginPath(); c.moveTo(l * 0.215, hor); c.lineTo(l * 0.09, h); c.moveTo(l * 0.785, hor); c.lineTo(l * 0.91, h); c.stroke(); c.setLineDash([]);
  tapis(c, G.cx, G.cy + 50, h, 158, t);
  c.fillStyle = '#1e222b'; rr(c, G.cx - 90, G.cy - 82, 180, 172, 16); c.fill(); c.strokeStyle = '#6a7180'; c.lineWidth = 3; c.stroke();
  // poste de fouille : auvent rayé, porte ouverte ou rideau baissé
  const w = Math.min(190, l * 0.5), x = G.cx - w / 2, y = G.porte; c.fillStyle = '#2a3044'; rr(c, x, y, w, G.bas, 6); c.fill();
  c.fillStyle = !ouvert ? '#59606f' : allume === 0 ? JAUNE : '#0d1322'; c.fillRect(x + 12, y + 20, w - 24, G.bas - 20);
  if (!ouvert) { c.strokeStyle = '#444b59'; c.lineWidth = 2; c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(x + 12, y + 20 + i * 7); c.lineTo(x + w - 12, y + 20 + i * 7) } c.stroke() }
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f3ead2' : '#c9b92e'; c.beginPath(); c.roundRect(x - 4 + i * (w + 8) / 8, y - 2, (w + 8) / 8, 20, [0, 0, 7, 7]); c.fill() }
  if (ouvert) { const col = allume === 0 ? ENCRE : JAUNE; fleche(c, x + 32, y + 41, 0, 11, col); texte(c, 'FOUILLE', G.cx + 12, y + 42, 17, col, 'center', 700) } else texte(c, 'FERMÉ', G.cx, y + 42, 14, '#e6e9ef', 'center');
  quai(c, l, G.cy, Math.min(300, h * 0.42), 3, allume === 3); quai(c, l, G.cy, Math.min(300, h * 0.42), 1, allume === 1);
}
export function decor(c, l, h, t) {   // menus : le port, les caisses qui défilent
  const hor = h * 0.52; ciel(c, l, h, hor, t); const y = h * 0.8; c.fillStyle = '#3d4452'; c.fillRect(0, y, l, h - y); c.fillStyle = '#262a32'; c.fillRect(0, y, l, 16);
  for (let i = 0; i < DEFILE.length; i++) { const L = 130 * DEFILE.length, x = ((i * 130 + t * 26) % L) - 90; if (x < l + 90) caisse(c, x, y - TAILLES[DEFILE[i].taille] * 0.3, DEFILE[i], { echelle: 0.6 }) }
}
const K = (couleur, forme, taille, e = '') => ({ couleur, forme, taille, scelle: e.includes('s'), suspect: e.includes('!'), diplo: e.includes('d') });
export { K as marchandise };
const DEFILE = [K('rouge', 'caisse', 'grande'), K('bleu', 'tonneau', 'grande', 's'), K('bleu', 'caisse', 'petite'), K('rouge', 'tonneau', 'grande', '!'), K('bleu', 'caisse', 'grande', 'sd'), K('rouge', 'tonneau', 'petite')];

// ---------- Tableau des ordres du jour ----------
// En haut, une large bande : l'ordre de tri, seul à changer. Dessous, trois colonnes fixes : scellé, suspect, diplomatique ; vides tant que l'ordre n'existe pas.
const PAIRES = { couleur: [K('rouge', 'caisse', 'petite'), K('bleu', 'caisse', 'petite'), 'Rouge', 'Bleu'], forme: [K('gris', 'caisse', 'petite'), K('gris', 'tonneau', 'petite'), 'Caisse', 'Tonneau'], taille: [K('gris', 'caisse', 'grande'), K('gris', 'caisse', 'petite'), 'Grande', 'Petite'] };
const BANDE = 62, COLONNE = 92, POSE = 0.8, ORANGE = '#ffd21f';
export const H_TABLEAU = BANDE + COLONNE + 18;
const paire = tri => { const [a, b, na, nb] = PAIRES[tri.critere]; return tri.inverse ? [b, a, nb, na] : [a, b, na, nb] };
const titreTri = tri => `TRI PAR ${tri.critere.toUpperCase()}`;
function bandeTri(c, x, y, w, tri, rayures) {   // gauche | droite : flèche, dessin, mot
  const [a, b, na, nb] = paire(tri), o = { echelle: tri.critere === 'taille' ? 0.24 : 0.37, ombre: false, rayures }, m = y + 40, px = w < 300 ? 14 : 18;   // plus petit dans le tutoriel
  texte(c, titreTri(tri), x + w / 2, y + 12, 12, '#6b5c3c', 'center', 700);
  fleche(c, x + 17, m, 3, 11, ENCRE); caisse(c, x + 49, m, a, o); texte(c, na, x + 72, m + 1, px, ENCRE, 'left', 700);
  fleche(c, x + w - 17, m, 1, 11, ENCRE); caisse(c, x + w - 49, m, b, o); texte(c, nb, x + w - 72, m + 1, px, ENCRE, 'right', 700);
  c.fillStyle = 'rgba(38,34,26,.3)'; c.fillRect(x + w / 2 - 0.75, y + 24, 1.5, BANDE - 30);
}
function opposes(c, x, y, s) { fleche(c, x - s * 0.1, y - s * 0.55, 1, s * 0.72, ENCRE); fleche(c, x + s * 0.1, y + s * 0.55, 3, s * 0.72, ENCRE) }
const SPECIAUX = [
  ['Scellé', 'quai opposé', (c, x, y) => sceau(c, x, y, 17), (c, x, y) => opposes(c, x, y, 16)],
  ['Suspect', 'à la fouille', (c, x, y) => danger(c, x, y, 15), (c, x, y) => fleche(c, x, y, 0, 15, ENCRE)],
  ['Diplomatique', 'ignore le scellé', (c, x, y) => fanion(c, x, y, 15), (c, x, y) => { sceau(c, x, y, 14); c.strokeStyle = ROUGE; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 15, y + 15); c.lineTo(x + 15, y - 15); c.stroke(); c.lineCap = 'butt' }]
];
// ordres : 1 à 4 ; change : { avant, p } pendant un nouvel ordre ; bandeSeule : tutoriel. Renvoie la hauteur.
export function tableau(c, x, y, w, { tri, ordres, change = null, rayures = false, bandeSeule = false }) {
  const H = bandeSeule ? BANDE + 12 : H_TABLEAU, p = change ? change.p : 1, X = x + 6, W = w - 12, Y = y + 6;
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 12; c.shadowOffsetY = 4; c.fillStyle = '#5a4028'; rr(c, x, y, w, H, 12); c.fill(); c.restore();
  c.fillStyle = PAPIER; rr(c, X, Y, W, BANDE, 7); c.fill();
  c.save(); rr(c, X, Y, W, BANDE, 7); c.clip();
  if (!change) bandeTri(c, X, Y, W, tri, rayures);
  else {   // l'ancien tri s'efface sur fond jaune ; le nouveau apparaît quand l'affiche arrive
    c.fillStyle = ORANGE; c.globalAlpha = p < POSE ? lisse(p / 0.12) : 1 - lisse((p - POSE - 0.08) / 0.12); c.fillRect(X, Y, W, BANDE);
    c.globalAlpha = p < POSE ? 1 - lisse(p / 0.14) : 1; bandeTri(c, X, Y, W, p < POSE ? change.avant : tri, rayures); c.globalAlpha = 1;
  }
  c.restore();
  if (!bandeSeule) { const g = 5, L = (W - 2 * g) / 3, y1 = Y + BANDE + 6;
    SPECIAUX.forEach(([nom, effet, icone, action], i) => { const x1 = X + i * (L + g), cx = x1 + L / 2;
      if (i + 2 > ordres) { c.strokeStyle = 'rgba(246,237,214,.28)'; c.lineWidth = 1.5; c.setLineDash([5, 5]); rr(c, x1 + 1, y1 + 1, L - 2, COLONNE - 2, 7); c.stroke(); c.setLineDash([]); return }
      c.fillStyle = PAPIER; rr(c, x1, y1, L, COLONNE, 7); c.fill();
      icone(c, cx - 23, y1 + 27); action(c, cx + 23, y1 + 27);
      texte(c, nom, cx, y1 + 59, 15, ENCRE, 'center', 700); texte(c, effet, cx, y1 + 77, 13, '#4d4430', 'center', 500) }) }
  return H;
}

// ---------- Nouvel ordre de tri : une grande affiche au centre, qui file se ranger dans le tableau (choix de Ryukro, 26/12/2026) ----------
// À dessiner après le tableau. p de 0 à 1 ; haut : début de l'assombrissement, cy : centre de l'affiche, echelle : pour les petites scènes.
export function changement(c, l, h, { avant, tri, p, rayures = false, haut = geometrie(l, h).porte - 6, cy = geometrie(l, h).cy, echelle = 1 }) {
  const w = Math.min(l / echelle - 56, 306), H = 186, yb = 14 + BANDE / 2, vol = lisse((p - 0.62) / 0.2), entree = lisse(p / 0.12), z = echelle * ((1.35 - 0.35 * entree) * (1 - vol) + vol * 0.42);
  c.fillStyle = `rgba(6,10,20,${0.55 * entree * (1 - vol)})`; c.fillRect(0, haut, l, h);
  if (p >= 0.84) return;
  c.save(); c.globalAlpha *= entree * (1 - lisse((p - 0.78) / 0.06)); c.translate(l / 2, cy + (yb - cy) * vol); c.rotate(-0.03 * (1 - vol)); c.scale(z, z); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24;
  c.fillStyle = PAPIER; rr(c, -w / 2, -H / 2, w, H, 14); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = ORANGE; c.beginPath(); c.roundRect(-w / 2, -H / 2, w, 46, [14, 14, 0, 0]); c.fill();
  texte(c, avant.critere === tri.critere ? 'CÔTÉS INVERSÉS' : 'NOUVEL ORDRE', 0, -H / 2 + 24, 22, ENCRE, 'center', 700); texte(c, titreTri(tri), 0, -H / 2 + 62, 14, '#6b5c3c', 'center', 700); grandePaire(c, w, 16, tri, { rayures, ombre: false }); c.restore();
}
function grandePaire(c, w, y, tri, o) {
  const [a, b, na, nb] = paire(tri), e = tri.critere === 'taille' ? 0.42 : 0.64;
  for (const [s, k, n] of [[-1, a, na], [1, b, nb]]) { caisse(c, s * w * 0.2, y, k, { ...o, echelle: e }); fleche(c, s * (w / 2 - 22), y, s < 0 ? 3 : 1, 16, ENCRE); texte(c, n, s * w * 0.2, y + 50, 20, ENCRE, 'center', 700) }
  c.fillStyle = 'rgba(38,34,26,.3)'; c.fillRect(-0.75, y - 30, 1.5, 88);
}
// ---------- Contrebande : niveau franchi et vie perdue (choix de Ryukro, 26/12/2026) ----------
// À dessiner par-dessus la scène, p de 0 à 1. Le tableau reste visible au-dessus.
const VERTV = '#127443';
const NEUFS = { 2: ['Scellé : quai opposé', sceau], 3: ['Suspect : à la fouille', danger], 4: ['Diplomatique : ignore le scellé', fanion] };
function voile(c, l, h, G, a, col = '6,10,20') { c.fillStyle = `rgba(${col},${a})`; c.fillRect(0, G.porte - 6, l, h) }
export function vieIcone(c, x, y, s, plein = true, col = JAUNE) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.translate(-12, -12); const q = new Path2D(VIE); if (plein) { c.fillStyle = col; c.fill(q) } c.strokeStyle = plein ? '#2b1307' : 'rgba(120,130,150,.9)'; c.lineWidth = 1; c.stroke(q); c.restore() }
// Sous l'annonce de niveau : l'ordre spécial qui s'ajoute, ou le niveau sauté
function precision(c, l, y, { ord, saute }, a) {
  if (a <= 0 || !(ord || saute)) return; const w = Math.min(l - 40, 312); c.save(); c.globalAlpha *= a; c.fillStyle = PAPIER; rr(c, (l - w) / 2, y, w, 56, 12); c.fill();
  if (ord) { const [mot, f] = NEUFS[ord]; texte(c, 'NOUVEL ORDRE SPÉCIAL', l / 2 + 18, y + 16, 12, '#6b5c3c', 'center', 700); f(c, (l - w) / 2 + 28, y + 29, 16); texte(c, mot, l / 2 + 18, y + 37, 16, ENCRE, 'center', 700) }
  else { texte(c, 'DU PREMIER COUP', l / 2, y + 17, 12, VERTV, 'center', 700); texte(c, `Niveau ${saute} sauté`, l / 2, y + 37, 18, ENCRE, 'center', 700) } c.restore();
}
function visa(c, x, y, r, n, col, angle, p = 1) {   // tampon rond « NIVEAU n »
  if (p <= 0) return; const e = 1 + (1 - lisse(p)) * 1.4; c.save(); c.globalAlpha *= cl(p * 3); c.translate(x, y); c.rotate(angle); c.scale(e, e); c.strokeStyle = col; c.lineWidth = r * 0.09; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.lineWidth = r * 0.04; c.beginPath(); c.arc(0, 0, r * 0.84, 0, TAU); c.stroke();
  if (r > 34) { texte(c, 'NIVEAU', 0, -r * 0.42, r * 0.25, col, 'center', 700); texte(c, String(n), 0, r * 0.18, r * 0.86, col, 'center', 700) } else texte(c, String(n), 0, r * 0.06, r * 0.9, col, 'center', 700); c.restore();
}
export const D_PASSAGE = 1.9, D_VIE = 1.5;
export function passageNiveau(c, l, h, { vers, but, ord = 0, saute = 0, p }) {   // le passeport s'ouvre, le visa du niveau s'écrase dessus, avec son quota
  const G = geometrie(l, h), a = lisse(p / 0.12) * (1 - lisse((p - 0.88) / 0.12)), info = lisse((p - 0.4) / 0.12) * (1 - lisse((p - 0.88) / 0.12)), cy = G.cy - 20;
  voile(c, l, h, G, 0.6 * a); const W = 146, H = 188, ouv = lisse(p / 0.2), choc = p > 0.32 ? Math.sin((p - 0.32) * 70) * 5 * (1 - cl((p - 0.32) / 0.12)) : 0;
    c.save(); c.globalAlpha *= a; c.translate(l / 2, cy + choc + (1 - lisse(p / 0.15)) * 60);
    c.fillStyle = '#7a1f2b'; rr(c, -5, -H / 2 - 6, W + 11, H + 12, 10); c.fill(); c.fillStyle = PAPIER; rr(c, 0, -H / 2, W, H, 6); c.fill();
    c.save(); c.scale(-Math.max(0.03, ouv), 1); c.fillStyle = '#7a1f2b'; rr(c, -5, -H / 2 - 6, W + 11, H + 12, 10); c.fill(); c.fillStyle = '#efe4c8'; rr(c, 0, -H / 2, W, H, 6); c.fill(); c.restore();
    if (ouv > 0.9) { texte(c, 'VISAS', -W / 2, -H / 2 + 18, 13, '#8a7a58', 'center', 700);
      for (let i = 0; i < Math.min(6, vers - 1); i++) { const n = vers - 1 - i, s = saute === n; visa(c, -W + 38 + (i % 2) * 68, -H / 2 + 52 + Math.floor(i / 2) * 48, 20, n, s ? '#b8860b' : '#6d7f9c', i % 2 ? 0.2 : -0.15) } }
    visa(c, W / 2, -12, 56, vers, VERTV, -0.16, (p - 0.24) / 0.09); c.globalAlpha *= info; texte(c, `Quota : ${but}`, W / 2, H / 2 - 20, 16, ENCRE, 'center', 700); c.restore();
  precision(c, l, cy + 110, { ord, saute }, info);
}

// Le tampon, l'objet des vies, se fend et tombe. n sur but : le quota manqué ; reste : vies restantes (0 à 2)
export function viePerdue(c, l, h, { n, but, reste, p }) {
  const G = geometrie(l, h), a = lisse(p / 0.1) * (1 - lisse((p - 0.88) / 0.12)), cy = G.cy, q = cl((p - 0.24) / 0.5), tr = p < 0.24 ? Math.sin(p * 120) * 5 : 0;
  voile(c, l, h, G, 0.6 * a, '40,6,6'); c.save(); c.globalAlpha *= a * (1 - lisse((q - 0.7) / 0.3));
  for (const s of [-1, 1]) { c.save(); c.translate(l / 2 + tr + s * q * 46, cy - 44 + q * q * 60); c.rotate(s * q * 0.7); c.beginPath(); c.moveTo(0, -90); c.lineTo(10, -40); c.lineTo(-9, -12); c.lineTo(9, 18); c.lineTo(-5, 48); c.lineTo(0, 90); c.lineTo(s * 110, 90); c.lineTo(s * 110, -90); c.closePath(); c.clip(); vieIcone(c, 0, 0, 142, true, '#e0a92c'); c.restore() }
  c.restore(); c.save(); c.globalAlpha *= a; annonce(c, l / 2, cy + 82, `Quota manqué : ${n} / ${but}`, '#ffffff', 1, 25);
  annonce(c, l / 2, cy + 116, reste > 1 ? `Il reste ${reste} vies` : reste ? 'Dernière vie' : 'Plus de vie', '#ffb0a2', 1, 19); c.restore();
}
// Quota en cours, en bas de la zone : barre des validées, et repère du rythme qui avance avec la minute. Devant le repère : vert ; derrière : orange, puis rouge dans les 10 dernières secondes.
export function rythme(c, l, h, { n, but, reste, minute = 60 }) {
  const w = Math.min(l - 48, 300), x = (l - w) / 2, y = h - 52, vise = but * (1 - reste / minute), devant = n >= Math.floor(vise), X = x + w * cl(1 - reste / minute);
  c.fillStyle = 'rgba(8,13,24,.9)'; rr(c, x, y, w, 26, 13); c.fill();
  if (n > 0) { c.save(); rr(c, x, y, w, 26, 13); c.clip(); c.fillStyle = devant ? '#1f7a4d' : reste < 10 ? '#c02a1c' : '#b86400'; c.fillRect(x, y, w * cl(n / but), 26); c.restore() }
  c.strokeStyle = devant ? 'rgba(247,232,90,.8)' : reste < 10 ? '#ff7a66' : '#ffae4a'; c.lineWidth = devant ? 1.5 : 2.5; rr(c, x, y, w, 26, 13); c.stroke();
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0a1322'; c.lineWidth = 2; c.beginPath(); c.moveTo(X, y + 1); c.lineTo(X - 8, y - 12); c.lineTo(X + 8, y - 12); c.closePath(); c.stroke(); c.fill(); c.fillRect(X - 1.5, y, 3, 26);
  annonce(c, l / 2, y + 14, `${n} / ${but}`, '#ffffff', 1, 16);
  annonce(c, Math.min(x + w - 16, Math.max(x + 16, X)), y - 22, `${Math.ceil(reste)} s`, reste < 10 ? '#ffb0a2' : '#ffffff', 1, 14);
}

// ---------- Retours ----------
export function cachet(c, x, y, mot, col, p, px = 30) {   // empreinte : arrive grande, s'écrase, reste
  const e = 1 + (1 - lisse(p / 0.25)) * 0.9; c.save(); c.translate(x, y); c.rotate(-0.2); c.scale(e, e); c.globalAlpha *= cl(p / 0.15); c.font = `700 ${px}px ${POLICE}`; const w = c.measureText(mot).width + px * 0.8;
  c.fillStyle = 'rgba(255,250,235,.93)'; rr(c, -w / 2, -px * 0.78, w, px * 1.56, 8); c.fill(); c.strokeStyle = col; c.lineWidth = px * 0.11; c.stroke(); texte(c, mot, 0, px * 0.06, px, col, 'center', 700); c.restore();
}
export function marque(c, x, y, ok, mot, px, alpha = 1) {
  if (alpha <= 0) return; c.save(); c.globalAlpha *= alpha; c.font = `700 ${px}px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#0a1322'; c.lineWidth = px * 0.24; c.strokeText(mot, x, y); c.fillStyle = ok ? '#5fe0a0' : '#ff8f80'; c.fillText(mot, x, y); c.restore();
}
export function annonce(c, x, y, mot, col, alpha = 1, px = 30, police = POLICE) {
  if (alpha <= 0) return; c.save(); c.globalAlpha *= alpha; c.font = `700 ${px}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#0a1322'; c.lineWidth = px * 0.26; c.strokeText(mot, x, y); c.fillStyle = col; c.fillText(mot, x, y); c.restore();
}
export function compteur(c, l, h, n, but) {   // Niveaux : marchandises validées, en bas de la zone
  const w = Math.min(l - 48, 300), x = (l - w) / 2, y = h - 52; c.fillStyle = 'rgba(8,13,24,.88)'; rr(c, x, y, w, 26, 13); c.fill();
  if (n > 0) { c.save(); rr(c, x, y, w, 26, 13); c.clip(); c.fillStyle = '#1f7a4d'; c.fillRect(x, y, w * n / but, 26); c.restore() }
  c.strokeStyle = 'rgba(247,232,90,.8)'; c.lineWidth = 1.5; rr(c, x, y, w, 26, 13); c.stroke(); texte(c, `${n} / ${but}`, l / 2, y + 14, 16, '#ffffff', 'center', 700);
}
// Sortie d'une marchandise : effet 'tamponne' (juste) et 'refuse' (erreur), retenus par Ryukro le 24/12/2026 ; 'emporte' (tutoriel, vignette) et 'chute' (écarté). p de 0 à 1, D distance
export const DUREE_SORTIE = 0.5;
export function sortie(c, x, y, k, effet, p, sens, D, o = {}) {
  const [vx, vy] = VEC[sens], e = o.echelle || 1;
  if (effet === 'emporte') { const q = p * p * (2 - p) * 1; caisse(c, x + vx * D * q, y + vy * D * q, k, { ...o, echelle: e * (1 - 0.45 * q), alpha: 1 - lisse((p - 0.7) / 0.3) }) }
  else if (effet === 'tamponne') { const q = Math.pow(cl((p - 0.36) / 0.64), 1.6), a = 1 - lisse((p - 0.85) / 0.15); caisse(c, x + vx * D * q, y + vy * D * q, k, { ...o, alpha: a }); c.save(); c.globalAlpha *= a; cachet(c, x + vx * D * q, y + vy * D * q, '✓ BON', '#127443', p / 0.6, 26 * e); c.restore() }
  else if (effet === 'refuse') { const q = Math.sin(cl(p / 0.35) * Math.PI) * 26 * e, a = 1 - lisse((p - 0.8) / 0.2); caisse(c, x + vx * q, y + vy * q, k, { ...o, alpha: a }); if (p > 0.2) { c.save(); c.globalAlpha *= a; cachet(c, x, y, '✕ REFUSÉ', ROUGE, (p - 0.2) / 0.8, 26 * e); c.restore() } }
  else { const q = p * p; caisse(c, x + vx * 30 * e * p + Math.sin(p * 40) * 5 * (1 - p), y + q * D, k, { ...o, angle: p * 0.7 * (vx || 1), alpha: 1 - lisse((p - 0.6) / 0.4), ombre: false }) }
}

// ---------- Tutoriel et vignette ----------
function scenePort(c, l, h, t, sens, fouille) { ciel(c, l, h, h * 0.42, t); c.fillStyle = '#474e5c'; c.fillRect(0, h * 0.56, l, h); c.fillStyle = '#262a32'; rr(c, l / 2 - 52, h * 0.56 + 12, 104, h, 8); c.fill();
  for (const d of fouille ? [3, 1, 0] : [3, 1]) { const [x, y] = d ? [d === 3 ? 26 : l - 26, h * 0.7] : [l / 2 + 74, h * 0.47]; c.fillStyle = sens === d ? JAUNE : 'rgba(12,18,32,.85)'; rr(c, x - 17, y - 21, 34, 42, 9); c.fill(); c.strokeStyle = JAUNE; c.lineWidth = 2; c.stroke(); fleche(c, x, y, d, 11, sens === d ? ENCRE : JAUNE) } }
function passage(c, l, h, u, k, sens) { const x = l / 2, y = h * 0.73, o = { echelle: Math.min(0.62, h / 330) }; if (u < 0.3) caisse(c, x, y + (1 - lisse(u / 0.3)) * h * 0.5, k, o); else if (u < 1.15) caisse(c, x, y, k, o); else sortie(c, x, y, k, 'emporte', cl((u - 1.15) / 0.45), sens, sens ? l * 0.45 : h * 0.4, o) }
const TUTO = [
  [[K('rouge', 'caisse', 'grande'), 3], [K('bleu', 'tonneau', 'grande'), 1]],
  [[K('rouge', 'caisse', 'grande', 's'), 1], [K('bleu', 'caisse', 'grande', '!'), 0], [K('rouge', 'tonneau', 'grande', 'sd'), 3]],
];
export function sceneTuto(c, l, h, i, t) {
  if (i < 2) { const s = TUTO[i], u = t % (1.8 * s.length), n = Math.floor(u / 1.8), v = u % 1.8, [k, sens] = s[n]; scenePort(c, l, h, t, v > 0.8 ? sens : null, i > 0); passage(c, l, h, v, k, sens); 
    if (i === 0) tableauMini(c, l, { tri: { critere: 'couleur' }, ordres: 1 }); else etiquette(c, l, k); return }
  const u = t % 4.7, A = { critere: 'couleur' }, B = { critere: 'forme', inverse: true }, k = K('rouge', 'caisse', 'grande'), v = u < 1.6 ? u : u - 2.9, sens = u < 1.6 ? 3 : 1, tri = u < 1.6 ? A : B, change = u >= 1.6 && u < 2.9 ? { avant: A, p: (u - 1.6) / 1.3 } : null;
  scenePort(c, l, h, t, v > 0.8 ? sens : null, false); if (v >= 0) passage(c, l, h, v, k, sens);
  tableauMini(c, l, { tri, ordres: 1, change }); if (change) changement(c, l, h, { ...change, tri, haut: 84, cy: h * 0.67, echelle: Math.min(0.72, h / 310) });
}
function tableauMini(c, l, o) { const w = Math.min(l - 20, 300); tableau(c, (l - w) / 2, 6, w, { ...o, bandeSeule: true }) }
function etiquette(c, l, k) { const [f, mot] = k.suspect ? [danger, 'Suspect : à la fouille'] : k.diplo ? [fanion, 'Diplomatique : ignore le scellé'] : [sceau, 'Scellé : quai opposé']; const w = Math.min(l - 16, 276); c.fillStyle = PAPIER; rr(c, (l - w) / 2, 10, w, 38, 10); c.fill(); f(c, (l - w) / 2 + 21, 29, 12); texte(c, mot, (l - w) / 2 + 42, 30, 15, ENCRE) }
export function vignette(c, l, h, t) {   // boucle de 3 s : une caisse part à gauche, une scellée à droite
  const u = t % 3, n = u < 1.5 ? 0 : 1, v = u % 1.5, k = n ? K('rouge', 'caisse', 'grande', 's') : K('rouge', 'caisse', 'grande'), sens = n ? 1 : 3, x = l / 2, y = h * 0.56, o = { echelle: 0.33 };
  ciel(c, l, h, h * 0.5, t); c.fillStyle = '#474e5c'; c.fillRect(0, h * 0.72, l, h);
  for (const d of [3, 1]) fleche(c, d === 3 ? 11 : l - 11, y, d, 7, v > 0.6 && d === sens ? JAUNE : 'rgba(255,255,255,.55)');
  if (v < 0.3) caisse(c, x, y + (1 - lisse(v / 0.3)) * h * 0.7, k, o); else if (v < 0.9) caisse(c, x, y, k, o); else sortie(c, x, y, k, 'emporte', cl((v - 0.9) / 0.5), sens, l * 0.5, o);
}
