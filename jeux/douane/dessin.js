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
  const m = T / 2, e = T * 0.03; c.lineJoin = 'round';
  const g = c.createLinearGradient(-m, -m, m, m); g.addColorStop(0, P.clair); g.addColorStop(0.35, P.base); g.addColorStop(1, P.fonce);
  const contour = () => { if (forme === 'caisse') rr(c, -m, -m, T, T, T * 0.06); else { c.beginPath(); c.moveTo(-m * 0.66, -m); c.lineTo(m * 0.66, -m); c.bezierCurveTo(m * 1.06, -m * 0.45, m * 1.06, m * 0.45, m * 0.66, m); c.lineTo(-m * 0.66, m); c.bezierCurveTo(-m * 1.06, m * 0.45, -m * 1.06, -m * 0.45, -m * 0.66, -m); c.closePath() } };
  contour(); c.fillStyle = g; c.fill(); c.save(); c.clip();
  if (rayures) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = T * 0.055; for (let i = -6; i < 7; i++) { c.beginPath(); c.moveTo(i * T * 0.18 - m, m); c.lineTo(i * T * 0.18 + m, -m); c.stroke() } }
  c.strokeStyle = P.bord; c.globalAlpha = 0.5; c.lineWidth = Math.max(1, e * 0.6);
  if (forme === 'caisse') {
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(-m, -m + i * T / 5); c.lineTo(m, -m + i * T / 5); c.stroke() }
    c.globalAlpha = 1; const b = T * 0.13;
    for (const s of [-1, 1]) { c.fillStyle = P.base; c.fillRect(s < 0 ? -m : m - b, -m, b, T); c.fillStyle = P.clair; c.fillRect(-m, s < 0 ? -m : m - b, T, b * 0.94);
      c.strokeStyle = P.bord; c.lineWidth = e * 0.5; c.strokeRect(s < 0 ? -m : m - b, -m, b, T); c.strokeRect(-m, s < 0 ? -m : m - b, T, b) }
    c.fillStyle = P.bord; for (const a of [-1, 1]) for (const b2 of [-1, 1]) { c.beginPath(); c.arc(a * (m - b / 2), b2 * (m - b / 2), T * 0.02, 0, TAU); c.fill() }
  } else {
    for (const k of [-0.55, -0.2, 0.2, 0.55]) { c.beginPath(); c.moveTo(k * m * 0.75, -m); c.quadraticCurveTo(k * m * 1.35, 0, k * m * 0.75, m); c.stroke() }
    c.globalAlpha = 1; for (const y of [-0.8, -0.42, 0.42, 0.8]) { c.fillStyle = '#3b3f46'; c.fillRect(-m, y * m - T * 0.035, T, T * 0.07); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-m, y * m - T * 0.035, T, T * 0.016) }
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
const PAIRES = { couleur: [K('rouge', 'caisse', 'petite'), K('bleu', 'caisse', 'petite'), 'Rouge', 'Bleu'], forme: [K('gris', 'caisse', 'petite'), K('gris', 'tonneau', 'petite'), 'Caisse', 'Tonneau'], taille: [K('gris', 'caisse', 'grande'), K('gris', 'caisse', 'petite'), 'Grande', 'Petite'] };
export const LIGNE = 34;
function ligneTri(c, x, y, w, tri, rayures) {
  let [a, b, na, nb] = PAIRES[tri.critere]; if (tri.inverse) [a, b, na, nb] = [b, a, nb, na];
  const e = tri.critere === 'taille' ? 0.175 : 0.27, o = { echelle: e, ombre: false, rayures }, m = y + LIGNE / 2;
  fleche(c, x + 14, m, 3, 8, ENCRE); caisse(c, x + 42, m, a, o); texte(c, na, x + 62, m + 1, 15, ENCRE);
  fleche(c, x + w - 14, m, 1, 8, ENCRE); caisse(c, x + w - 42, m, b, o); texte(c, nb, x + w - 62, m + 1, 15, ENCRE, 'right');
  c.fillStyle = 'rgba(38,34,26,.3)'; c.fillRect(x + w / 2 - 0.75, y + 7, 1.5, LIGNE - 14);
}
// ordres : 1 à 4 ; change : { avant, p } pendant un nouvel ordre de tri ; variante : 'tampon' ou 'feuille'
export function tableau(c, x, y, w, { tri, ordres, change = null, variante = 'tampon', rayures = false }) {
  const H = 24 + ordres * LIGNE + 6; c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 12; c.shadowOffsetY = 4; c.fillStyle = '#5a4028'; rr(c, x, y, w, H, 10); c.fill(); c.restore();
  c.fillStyle = PAPIER; rr(c, x + 5, y + 5, w - 10, H - 10, 5); c.fill(); texte(c, 'ORDRES DU JOUR', x + w / 2, y + 16, 12, '#6b5c3c', 'center');
  const X = x + 8, W = w - 16, y0 = y + 25;
  for (let i = 0; i < ordres; i++) { if (i) { c.fillStyle = 'rgba(38,34,26,.18)'; c.fillRect(X, y0 + i * LIGNE, W, 1) }
    const m = y0 + i * LIGNE + LIGNE / 2;
    if (i === 1) { sceau(c, X + 17, m, 12); texte(c, 'Scellé : quai opposé', X + 38, m + 1, 15, ENCRE) }
    if (i === 2) { danger(c, X + 17, m, 11); texte(c, 'Suspect : toujours à la fouille', X + 38, m + 1, 15, ENCRE); fleche(c, X + W - 14, m, 0, 8, ENCRE) }
    if (i === 3) { fanion(c, X + 17, m, 11); texte(c, 'Diplomatique : ignore le scellé', X + 38, m + 1, 15, ENCRE) } }
  c.save(); c.beginPath(); c.rect(X, y0, W, LIGNE); c.clip();
  if (!change) ligneTri(c, X, y0, W, tri, rayures);
  else { const p = change.p; c.fillStyle = '#fff3a6'; c.globalAlpha = 1 - lisse((p - 0.75) / 0.25); c.fillRect(X, y0, W, LIGNE); c.globalAlpha = 1;
    if (variante === 'feuille') { const q = lisse(p / 0.5); ligneTri(c, X, y0 - q * LIGNE, W, change.avant, rayures); ligneTri(c, X, y0 + (1 - q) * LIGNE, W, tri, rayures) }
    else ligneTri(c, X, y0, W, p < 0.32 ? change.avant : tri, rayures) }
  c.restore();
  if (change && variante === 'tampon') { const p = change.p, d = p < 0.32 ? lisse(p / 0.32) : 1 - lisse((p - 0.4) / 0.3); if (p < 0.7) outil(c, x + w / 2, y0 + LIGNE / 2 - (1 - d) * 70, 1.5, cl(d * 3)) }
  return H;
}
function outil(c, x, y, s, alpha) {   // le tampon, posé sur sa base en (x, y)
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.scale(s * 1.6, s * 1.6); c.translate(-12, -22); const p = new Path2D(VIE); c.fillStyle = '#7a3f1c'; c.fill(p); c.strokeStyle = '#2b1307'; c.lineWidth = 0.7; c.stroke(p); c.restore();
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
export function delai(c, G, q) {   // Contrebande : temps restant, sous la marchandise
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(G.cx - 75, G.cy + 98, 150, 8); c.fillStyle = q < 0.3 ? '#ff8f80' : JAUNE; c.fillRect(G.cx - 75, G.cy + 98, 150 * cl(q), 8);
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
function passage(c, l, h, u, k, sens) { const x = l / 2, y = h * 0.7, o = { echelle: Math.min(0.62, h / 330) }; if (u < 0.3) caisse(c, x, y + (1 - lisse(u / 0.3)) * h * 0.5, k, o); else if (u < 1.15) caisse(c, x, y, k, o); else sortie(c, x, y, k, 'emporte', cl((u - 1.15) / 0.45), sens, sens ? l * 0.45 : h * 0.4, o) }
const TUTO = [
  [[K('rouge', 'caisse', 'grande'), 3], [K('bleu', 'tonneau', 'grande'), 1]],
  [[K('rouge', 'caisse', 'grande', 's'), 1], [K('bleu', 'caisse', 'grande', '!'), 0], [K('rouge', 'tonneau', 'grande', 'sd'), 3]],
];
export function sceneTuto(c, l, h, i, t) {
  if (i < 2) { const s = TUTO[i], u = t % (1.8 * s.length), n = Math.floor(u / 1.8), v = u % 1.8, [k, sens] = s[n]; scenePort(c, l, h, t, v > 0.8 ? sens : null, i > 0); passage(c, l, h, v, k, sens); 
    if (i === 0) tableauMini(c, l, { tri: { critere: 'couleur' }, ordres: 1 }); else etiquette(c, l, k); return }
  const u = t % 4, A = { critere: 'couleur' }, B = { critere: 'forme', inverse: true }, k = K('rouge', 'caisse', 'grande'), v = u < 1.8 ? u : u - 2.2, sens = u < 1.8 ? 3 : 1;
  scenePort(c, l, h, t, v > 0.8 ? sens : null, false); if (v >= 0) passage(c, l, h, v, k, sens);
  tableauMini(c, l, { tri: u < 1.4 ? A : B, ordres: 1, change: u > 1.4 && u < 2.3 ? { avant: A, p: (u - 1.4) / 0.9 } : null });
}
function tableauMini(c, l, o) { const w = Math.min(l - 20, 300); tableau(c, (l - w) / 2, 8, w, o) }
function etiquette(c, l, k) { const [f, mot] = k.suspect ? [danger, 'Suspect : à la fouille'] : k.diplo ? [fanion, 'Diplomatique : ignore le scellé'] : [sceau, 'Scellé : quai opposé']; const w = Math.min(l - 16, 276); c.fillStyle = PAPIER; rr(c, (l - w) / 2, 10, w, 38, 10); c.fill(); f(c, (l - w) / 2 + 21, 29, 12); texte(c, mot, (l - w) / 2 + 42, 30, 15, ENCRE) }
export function vignette(c, l, h, t) {   // boucle de 3 s : une caisse part à gauche, une scellée à droite
  const u = t % 3, n = u < 1.5 ? 0 : 1, v = u % 1.5, k = n ? K('rouge', 'caisse', 'grande', 's') : K('rouge', 'caisse', 'grande'), sens = n ? 1 : 3, x = l / 2, y = h * 0.56, o = { echelle: 0.33 };
  ciel(c, l, h, h * 0.5, t); c.fillStyle = '#474e5c'; c.fillRect(0, h * 0.72, l, h);
  for (const d of [3, 1]) fleche(c, d === 3 ? 11 : l - 11, y, d, 7, v > 0.6 && d === sens ? JAUNE : 'rgba(255,255,255,.55)');
  if (v < 0.3) caisse(c, x, y + (1 - lisse(v / 0.3)) * h * 0.7, k, o); else if (v < 0.9) caisse(c, x, y, k, o); else sortie(c, x, y, k, 'emporte', cl((v - 0.9) / 0.5), sens, l * 0.5, o);
}
