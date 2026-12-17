// Aqueduc — rendu Canvas 2D (maquette, puis jeu.js tel quel). Pixels CSS ; le canvas est déjà mis à l'échelle.
// Une dalle = un masque d'ouvertures (coeur.js) : N = 1, E = 2, S = 4, O = 8 (droite 5, coude 3, T 7, pont 15).
import { N, E, S, O, COUDE, tourner, couler } from './coeur.js';
export { N, E, S, O, DROITE, COUDE, TE, PONT, tourner } from './coeur.js';

export const PIERRE = { fond: '#211d18', joint: '#15120e', dalle: '#c9b996', ombre: '#9b8b6c', canal: '#6c604b', bord: '#4f4535', fixe: '#e3d6b8' };
export const EAU = '#5ee0e6';   // couleur signature Nuit

// Fond : dallage sombre de pierre, joints décalés.
export function fond(c, l, h) {
  c.fillStyle = PIERRE.fond; c.fillRect(0, 0, l, h);
  c.strokeStyle = PIERRE.joint; c.lineWidth = 1;
  for (let y = 0, k = 0; y < h; y += 28, k++) {
    c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(l, y + 0.5); c.stroke();
    for (let x = (k % 2) * 26; x < l; x += 52) { c.beginPath(); c.moveTo(x + 0.5, y); c.lineTo(x + 0.5, y + 28); c.stroke() }
  }
}

function rr(c, x, y, l, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, l, h, r) : c.rect(x, y, l, h) }
const BRAS = [[N, 0, -1], [E, 1, 0], [S, 0, 1], [O, -1, 0]];

// La pierre d'une dalle (repère centré, côté s) ; plus claire pour une dalle fixe.
function socle(c, s, f = PIERRE.dalle) {
  const g = s * 0.06;
  rr(c, -s / 2 + g, -s / 2 + g, s - 2 * g, s - 2 * g, s * 0.12); c.fillStyle = PIERRE.ombre; c.fill();
  rr(c, -s / 2 + g, -s / 2 + g, s - 2 * g, s - 2 * g - s * 0.05, s * 0.12); c.fillStyle = f; c.fill();
}
// Dalles fixes (source, bassins, ponts) — décision du 17/12/2026 : équerres de fer rivetées aux 4 coins. Fer presque noir :
// contraste 6,6 sur la pierre, la dalle fixe se lit par la forme et la luminosité, pas par la couleur (REGLES.md §7).
const FER = '#2f3338', FER_OMBRE = '#15171a';
function socleFixe(c, s) {
  const g = s * 0.06, a = s / 2 - g, y = -s * 0.025;
  socle(c, s);
  c.fillStyle = FER; c.strokeStyle = FER_OMBRE; c.lineWidth = s * 0.015;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x0 = sx * a, y0 = sy * a + y, l = a * 0.55, e = s * 0.08;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 - sx * l, y0); c.lineTo(x0 - sx * l, y0 - sy * e); c.lineTo(x0 - sx * e, y0 - sy * e);
    c.lineTo(x0 - sx * e, y0 - sy * l); c.lineTo(x0, y0 - sy * l); c.closePath(); c.fill(); c.stroke();
    const rx = sx * a * 0.8, ry = sy * a * 0.8 + y, r = s * 0.065;   // le rivet qui tient l'équerre
    c.beginPath(); c.arc(rx, ry, r, 0, 7); c.fillStyle = FER; c.fill(); c.stroke();
    c.beginPath(); c.arc(rx - r * 0.3, ry - r * 0.3, r * 0.35, 0, 7); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.fillStyle = FER;
  }
}
// Les canaux d'un masque m (repère centré) ; eau : vrai si l'eau y coule.
function canaux(c, s, m, eau, centre = true) {
  const w = s * 0.34;
  for (const [couleur, larg] of [[PIERRE.bord, w + s * 0.08], [eau ? EAU : PIERRE.canal, w]]) {
    c.strokeStyle = couleur; c.lineWidth = larg; c.lineCap = 'butt';
    for (const [b, dx, dy] of BRAS) if (m & b) { c.beginPath(); c.moveTo(0, 0); c.lineTo(dx * s / 2, dy * s / 2); c.stroke() }
    if (centre) { c.beginPath(); c.arc(0, 0, larg / 2, 0, 7); c.fillStyle = couleur; c.fill() }
  }
}

// Une dalle tournable de côté s, coin haut-gauche (x, y) ; m : masque ; eau : vrai si l'eau y coule ; ang : rotation en cours.
export function dalle(c, x, y, s, m, eau = false, ang = 0) {
  c.save(); c.translate(x + s / 2, y + s / 2); if (ang) c.rotate(ang);
  socle(c, s); canaux(c, s, m, eau);
  c.restore();
}

// Un pont (fixe) : le canal horizontal passe dessous, le vertical sur une arche par-dessus ; eau : bits 1 vertical, 2 horizontal.
export function pont(c, x, y, s, eau = 0) {
  c.save(); c.translate(x + s / 2, y + s / 2);
  socleFixe(c, s); canaux(c, s, E | O, eau & 2, false);
  c.fillStyle = PIERRE.ombre; c.fillRect(-s * 0.3, -s * 0.24, s * 0.6, s * 0.48);
  canaux(c, s, N | S, eau & 1, false);
  c.restore();
}

// La source (décision du 16/12/2026 : noria, roue à godets qui tourne et remonte l'eau), dalle fixe ;
// m : sa seule ouverture ; t : temps (s).
export function source(c, x, y, s, m, t = 0) {
  c.save(); c.translate(x + s / 2, y + s / 2);
  socleFixe(c, s); canaux(c, s, m, true, false);
  c.scale(s / 48, s / 48);   // repère 48 × 48 centré
  c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fillStyle = EAU; c.fill(); c.lineWidth = 2; c.strokeStyle = PIERRE.bord; c.stroke();
  c.save(); c.rotate(t * 1.2);
  for (let k = 0; k < 8; k++) {
    c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -15); c.lineWidth = 2; c.strokeStyle = '#7a5a38'; c.stroke();
    c.beginPath(); c.rect(-3, -17, 6, 4); c.fillStyle = '#a07a4c'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = PIERRE.bord; c.stroke();
  }
  c.restore();
  c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fillStyle = '#7a5a38'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = PIERRE.bord; c.stroke();
  c.restore();
}

// Un bassin, dalle fixe ; m : sa seule ouverture ; plein : l'eau l'a atteint ; valide : réseau relié sans fuite (✓).
export function bassin(c, x, y, s, m, plein, valide = plein) {
  c.save(); c.translate(x + s / 2, y + s / 2);
  socleFixe(c, s); canaux(c, s, m, plein, false);
  c.scale(s / 48, s / 48);
  c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fillStyle = PIERRE.dalle; c.fill(); c.lineWidth = 3; c.strokeStyle = PIERRE.bord; c.stroke();
  c.beginPath(); c.arc(0, 0, 9.5, 0, 7); c.fillStyle = plein ? EAU : PIERRE.canal; c.fill();
  if (plein && valide) { c.strokeStyle = '#0a1322'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(-4.5, 0); c.lineTo(-1, 4); c.lineTo(5, -4); c.stroke() }
  c.restore();
}

// Une fuite : l'eau gicle hors du canal ouvert dans le vide (case en (x, y), côté s, direction b) ; t : temps (s).
export function fuite(c, x, y, s, b, t = 0) {
  const [, dx, dy] = BRAS.find(([d]) => d === b), cx = x + s / 2 + dx * s / 2, cy = y + s / 2 + dy * s / 2;
  c.save(); c.fillStyle = EAU; c.strokeStyle = '#0a1322'; c.lineWidth = Math.max(1, s * 0.025);
  for (let k = 0; k < 3; k++) {
    const v = (t * 1.6 + k / 3) % 1, ecart = (k - 1) * 0.6, d = s * (0.08 + v * 0.38);
    const px = cx + dx * d + (dy ? ecart * d : 0), py = cy + dy * d + (dx ? ecart * d : 0), r = s * (0.11 - v * 0.04);
    c.globalAlpha = 1 - v * 0.7; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); c.stroke();
  }
  c.restore();
}

// Partie : grille { c, r, masques[], fixe[], pont[] } ; eau[] (bits par case, coeur.couler) ; anim : Map(case → début du
// quart de tour, s) ; t (s) ; fuites et fini (coeur.couler : ✓ sur les bassins seulement si relié) ; crueP : part du temps de
// crue écoulée (Survie) ou null ; secousse : décalage horizontal de la grille (débordement). Renvoie la géométrie { ox, oy, s, c, r } pour la saisie.
export function partie(cx, l, h, { grille, eau = [], fuites = [], fini = false, anim = new Map(), t = 0, crueP = null, secousse = 0 }) {
  const { c: C, r: R } = grille;
  const s = Math.min((l - 16) / C, (h - 24) / R), ox = (l - s * C) / 2 + secousse, oy = (h - s * R) / 2;
  for (let i = 0; i < C * R; i++) {
    const x = ox + (i % C) * s, y = oy + Math.floor(i / C) * s, m = grille.masques[i];
    if (grille.fixe[i] === 'source') { const [vx, vy] = crueP != null ? vibre(crueP, t, s) : [0, 0]; source(cx, x + vx, y + vy, s, m, t) }
    else if (grille.fixe[i] === 'bassin') bassin(cx, x, y, s, m, eau[i] > 0, fini);
    else if (grille.pont[i]) pont(cx, x, y, s, eau[i]);
    else { const t0 = anim.get(i), p = t0 == null ? 1 : Math.min(1, (t - t0) / 0.12);
      dalle(cx, x, y, s, m, p >= 1 && eau[i] > 0, p < 1 ? -(1 - p) * Math.PI / 2 : 0) }
  }
  for (const [i, b] of fuites) if (!anim.has(i) || t - anim.get(i) > 0.12) fuite(cx, ox + (i % C) * s, oy + Math.floor(i / C) * s, s, b, t);
  if (crueP != null) {   // la crue : jets aux joints de la noria, flaque, alerte
    const i = grille.source, x = ox + (i % C) * s, y = oy + Math.floor(i / C) * s, [vx, vy] = vibre(crueP, t, s);
    if (crueP > 0.05) jets(cx, x + vx, y + vy, s, grille.masques[i], crueP, t);
    crue(cx, crueP, t, { x: ox, y: oy, l: C * s, h: R * s }, { x, y, s });
  }
  return { ox, oy, s, c: C, r: R };
}

// Objet des vies (décision du 17/12/2026 : roue de noria, comme la source), tracé SVG 24 × 24 rempli en evenodd
// (REGLES.md §1, champ `vie`).
export const VIE = 'M12 1.5a10.5 10.5 0 1 1 0 21a10.5 10.5 0 1 1 0-21z M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15z M11 4.5h2v15h-2z M4.5 11h15v2h-15z M12 9.2a2.8 2.8 0 1 1 0 5.6a2.8 2.8 0 1 1 0-5.6z';
export function vie(c, x, y, taille, couleur, perdue = false, contour = '#93a7c2') {
  c.save(); c.translate(x, y); c.scale(taille / 24, taille / 24);
  const p = new Path2D(VIE);
  if (perdue) { c.lineWidth = 1.4; c.strokeStyle = contour; c.stroke(p) } else { c.fillStyle = couleur; c.fill(p, 'evenodd') }
  c.restore();
}

// La crue (Survie, décision du 17/12/2026) : un problème de tuyauterie. Pendant le temps de la crue (p de 0 à 1), la noria
// vibre et fuit par ses joints, une flaque grossit autour d'elle ; rien ne révèle le réseau (l'eau reste cachée). Aux 30 derniers %,
// tout s'accélère et un liseré bat autour de la grille. Au débordement, l'eau se rue dans les canaux réellement reliés à la noria,
// gicle à chaque fuite, puis noie la grille (`debord`, `inonde`).
// Vibration de la noria : décalage en pixels, de plus en plus fort, saccadé.
export const vibre = (p, t, s) => [Math.sin(t * 47) * s * 0.05 * p ** 1.5, Math.cos(t * 39) * s * 0.04 * p ** 1.5];
// Jets d'eau qui fusent des joints de la noria : de plus en plus nombreux, aux 4 coins et aux côtés fermés.
export function jets(c, x, y, s, m, p, t) {
  const pts = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], ...BRAS.filter(([b]) => !(m & b)).map(([, dx, dy]) => [0.5 + dx * 0.45, 0.5 + dy * 0.45])];
  const n = Math.max(1, Math.round(p * pts.length)); c.save(); c.fillStyle = EAU; c.strokeStyle = '#0a1322'; c.lineWidth = 1;
  for (let k = 0; k < n; k++) { const [u, v] = pts[k], ox = x + u * s, oy = y + v * s, dx = u - 0.5, dy = v - 0.5;
    for (let j = 0; j < 3; j++) { const w = (t * (1.5 + 2 * p) + j / 3 + k * 0.29) % 1, d = s * (0.05 + w * (0.25 + 0.35 * p));
      c.globalAlpha = 1 - w; c.beginPath(); c.arc(ox + dx * 2 * d, oy + dy * 2 * d, s * (0.035 + 0.025 * p), 0, 7); c.fill(); c.stroke() } }
  c.restore();
}
// Flaque autour de la noria et liseré d'alerte ; g = { x, y, l, h } la grille, src = { x, y, s } la case de la noria.
export function crue(c, p, t, g, src) {
  const alerte = p > 0.7 ? Math.min(1, (p - 0.7) / 0.3) : 0, cx = src.x + src.s / 2, cy = src.y + src.s / 2, r = src.s * (0.45 + 0.8 * p), amp = src.s * (0.03 + 0.06 * alerte);
  c.save(); c.beginPath(); c.rect(g.x - 8, g.y - 8, g.l + 16, g.h + 16); c.clip();
  c.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * 6.283, rr = r + Math.sin(a * 6 + t * (2 + 5 * alerte)) * amp; c[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) }
  c.closePath(); c.fillStyle = `rgba(94,224,230,${0.25 + 0.2 * alerte})`; c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.stroke();
  c.restore();
  if (alerte > 0) {   // liseré qui bat : épaisseur et opacité, lisible sans la couleur
    const b = 0.5 + 0.5 * Math.sin(t * (6 + alerte * 6));
    c.save(); c.strokeStyle = `rgba(255,255,255,${0.3 + 0.6 * b * alerte})`; c.lineWidth = 2 + 4 * b * alerte; c.strokeRect(g.x - 4, g.y - 4, g.l + 8, g.h + 8); c.restore();
  }
}
// Débordement, q de 0 à 1 (environ 1,6 s) : de 0 à 0,55 l'eau parcourt les canaux reliés (ecoul = coeur.couler sans eau cachée)
// dans l'ordre d'arrivée et gicle aux fuites atteintes ; ensuite `inonde` noie la grille. Renvoie { eau, fuites } à dessiner.
export function debord(ecoul, q) {
  const max = Math.max(1, ...ecoul.dist), front = Math.min(1, q / 0.55) * max;
  return { eau: ecoul.eau.map((e, i) => ecoul.dist[i] >= 0 && ecoul.dist[i] <= front ? e : 0), fuites: ecoul.fuites.filter(([i]) => ecoul.dist[i] <= front) };
}
export function inonde(c, l, h, f, t) {   // f de 0 (sec) à 1 (tout noyé)
  if (f <= 0) return;
  const y0 = h * (1 - f); c.save(); c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= l; x += 6) c.lineTo(x, y0 + Math.sin(x / 18 + t * 6) * 9);
  c.lineTo(l, h); c.closePath(); c.fillStyle = 'rgba(94,224,230,.6)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke(); c.restore();
}

// Petite grille de démonstration : cases [q, r, genre (s source, b bassin, p pont, d dalle), masque, rang d'arrivée de l'eau].
function demo(c, l, h, s, cases, flot, t) {
  const C = Math.max(...cases.map(x => x[0])) + 1, R = Math.max(...cases.map(x => x[1])) + 1, x0 = (l - C * s) / 2, y0 = (h - R * s) / 2;
  for (const [q, r, genre, m, k] of cases) {
    const x = x0 + q * s, y = y0 + r * s, mouille = k >= 0 && flot > k;
    if (genre === 's') source(c, x, y, s, m, t); else if (genre === 'b') bassin(c, x, y, s, m, mouille);
    else if (genre === 'p') pont(c, x, y, s, mouille ? 2 : 0); else dalle(c, x, y, s, m, mouille);
  }
}

// Cartes de la maquette : k de 0 à 99 animations, 100 la vie, 101 toutes les dalles, de 200 tutoriel.
export function variante(c, l, h, k, t) {
  const TOUTES = 101;   // 100 : la vie ; 101 : toutes les dalles
  if (k === 100) {   // vie : pleine, perdue, puis 3 vies à la taille du bandeau (20 px)
    const tl = Math.min(l / 3.4, h * 0.5), y = h * 0.42 - tl / 2;
    vie(c, l / 2 - tl * 1.1, y, tl, EAU);
    vie(c, l / 2 + tl * 0.1, y, tl, EAU, true);
    [0, 1, 2].forEach(j => vie(c, l / 2 - 36 + j * 26, h * 0.8 - 10, 20, EAU, j === 2));
    return;
  }
  if (k === TOUTES) {   // toutes les dalles : tournables (droite, coude, T, croix) ; fixes (source, bassin vide, bassin plein, pont)
    const u = Math.min(l / 4.6, h / 2.5), x0 = (l - 4 * u) / 2 - u * 0.15, y0 = (h - 2 * u) / 2 - u * 0.1, p = u * 1.05;
    [N | S, N | E, N | E | O, 15].forEach((m, i) => dalle(c, x0 + i * p, y0, u, m));
    source(c, x0, y0 + p, u, S, t); bassin(c, x0 + p, y0 + p, u, N, false); bassin(c, x0 + 2 * p, y0 + p, u, N, true); pont(c, x0 + 3 * p, y0 + p, u, 2);
    return;
  }
  const s = Math.min(l / 4.4, h / 3.4), flot = (t % 3) / 0.35;
    if (k === 0 || k === 201) {   // une dalle qui tourne d'un quart de tour toutes les secondes
    const n = Math.floor(t), p = Math.min(1, (t - n) / 0.12);
    dalle(c, (l - s * 1.4) / 2, (h - s * 1.4) / 2, s * 1.4, tourner(COUDE, n), false, p < 1 ? -(1 - p) * Math.PI / 2 : 0);
    return;
  }
  // 202 : la règle, aucune fuite — d'abord le T fuit vers le bas, puis il tourne et remplit les deux bassins (boucle de 4 s)
  if (k === 2) {   // la crue, boucle de 9 s : 0 à 6 s compte à rebours (alerte dès 4,2 s), 6 s débordement et vie perdue, 7,6 s retrait
    const u = t % 9, p = Math.min(1, u / 6), q = u >= 6 ? Math.min(1, (u - 6) / 1.6) : -1, apres = u >= 7.6;
    const M = [E | S, S, O, N | S, N | E, S | O | E, E, N | O | S, N], F = [null, 'source', null, null, null, null, 'bassin', null, 'bassin'];
    const g = { c: 3, r: 3, masques: M, fixe: F, pont: M.map(() => false), source: 1, bassins: [6, 8] };   // réseau pas encore relié
    const v = q >= 0 ? debord(couler(g), q) : {}, sec = q >= 0.55 && !apres ? Math.sin(u * 60) * 3 : 0;
    if (!apres) partie(c, l, h, { grille: g, ...v, t, crueP: q < 0 ? p : null, secousse: sec });
    inonde(c, l, h, apres ? Math.max(0, 1 - (u - 7.6) / 1.2) : q >= 0.55 ? (q - 0.55) / 0.45 * 1.1 : 0, t);
    [0, 1, 2].forEach(j => vie(c, l - 72 + j * 22, 8, 18, EAU, j === 2 && u >= 6));
    if (q >= 0 && !apres) { c.fillStyle = 'rgba(10,19,34,.75)'; c.fillRect(l / 2 - 70, h - 34, 140, 24); c.fillStyle = '#ffffff'; c.font = '600 13px Inter, system-ui'; c.textAlign = 'center'; c.fillText('Crue ! Une vie perdue', l / 2, h - 17) }
    return;
  }
  if (k === 202) {
    const u = t % 4, bon = u >= 2, p = Math.min(1, Math.max(0, (u - 2) / 0.12)), C = 3, x0 = (l - C * s) / 2, y0 = (h - 2 * s) / 2;
    source(c, x0 + s, y0, s, S, t); bassin(c, x0, y0 + s, s, E, bon && u > 2.4); bassin(c, x0 + 2 * s, y0 + s, s, O, bon && u > 2.4);
    dalle(c, x0 + s, y0 + s, s, bon ? N | E | O : N | E | S, true, p > 0 && p < 1 ? -(1 - p) * Math.PI / 2 : 0);
    if (!bon) fuite(c, x0 + s, y0 + s, s, S, t);
    return;
  }
  // 1, 200 : l'eau qui court de la source au bassin, sous un pont
  demo(c, l, h, s, [[0, 0, 's', E, 0], [1, 0, 'p', 15, 1], [2, 0, 'd', O | S, 2], [2, 1, 'b', N, 3]], flot, t);
}

// Vignette de la tuile du hub (102 × 84) : le T du milieu tourne à 1 s, puis l'eau court de la source aux 2 bassins ; boucle de 4 s.
export function vignette(c, l, h, t) {
  fond(c, l, h);
  const u = t % 4, p = Math.min(1, Math.max(0, (u - 1) / 0.12)), flot = u > 1.2 ? (u - 1.2) / 0.3 : -1, s = 24;
  const x0 = (l - 3 * s) / 2, y0 = (h - 3 * s) / 2;
  source(c, x0 + s, y0, s, S, t);
  bassin(c, x0, y0 + s, s, E, flot > 2); bassin(c, x0 + 2 * s, y0 + s, s, O, flot > 2);
  dalle(c, x0 + s, y0 + s, s, u >= 1 ? N | E | O : N | S | O, flot > 1, p > 0 && p < 1 ? -(1 - p) * Math.PI / 2 : 0);
  dalle(c, x0, y0 + 2 * s, s, COUDE); dalle(c, x0 + s, y0 + 2 * s, s, N | S); dalle(c, x0 + 2 * s, y0 + 2 * s, s, N | E | S);
  dalle(c, x0, y0, s, E | S); dalle(c, x0 + 2 * s, y0, s, O | S);
}
