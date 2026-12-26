// Passe-passe — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et par jeu.js.
// Un gobelet est posé à l'envers ; (x, y) est le milieu de sa base sur la table, u la largeur d'une place.
import { places, rangees, tour, etat, doux, hasard, RANG } from './coeur.js';
const TAU = Math.PI * 2, POLICE = 'Fredoka, system-ui, sans-serif';
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const VIE = 'M7.5 3h9l3 16h-15zM3.5 20h17v2h-17z';   // gobelet retourné, carré de 24
// Balles : une couleur et un signe chacune, lisibles sans la couleur. En tour simple, elles sont toutes blanches.
export const BALLES = [
  { nom: 'rouge', clair: '#ff9a8c', base: '#e23b33', fonce: '#8f1414', signe: 'etoile' }, { nom: 'bleue', clair: '#9fd0ff', base: '#2f7fe6', fonce: '#123f8c', signe: 'lune' },
  { nom: 'jaune', clair: '#fff2a8', base: '#f4c21f', fonce: '#9a6a00', signe: 'carre' }, { nom: 'verte', clair: '#a9f2b4', base: '#2ea84f', fonce: '#0f5a26', signe: 'croix' }];
const BLANCHE = { clair: '#ffffff', base: '#f3e9da', fonce: '#a08b74', signe: null };
const OR = '#f2cf7a', OK = '#5fe0a0', ERR = '#ff7a6b';
const texte = (c, s, x, y, px, col, align = 'center', gras = 600, police = POLICE) => { c.font = `${gras} ${px}px ${police}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y) };

// ---------- Mise en page ----------
export function geometrie(l, h, gob, haut = 78) {
  const R = rangees(gob), n = Math.max(...R), r = R.length;
  // deux rangées ou plus : marge pour les gobelets qui se croisent au bord
  const u = Math.min((l - 14) / (r > 1 ? n + 0.5 : n), (h - haut - 30) / ((r - 1) * RANG + 1.7), 112);
  const cy = haut + (h - haut) / 2 + u * 0.42;
  return { u, l, h, cx: l / 2, cy, place: q => ({ x: l / 2 + q.x * u, y: cy + q.y * u }) };
}
export const TAILLE = { large: 0.76, haut: 0.86 };   // gobelet, en places

// ---------- Décor : rideau, table de velours, faisceau (gardé en image) ----------
const cache = new Map();
export function fond(c, l, h, horizon = 0.17) {
  const k = c.getTransform().a || 1, cle = `${l}|${h}|${k.toFixed(3)}|${horizon}`; let im = cache.get(cle);
  if (!im) {
    im = document.createElement('canvas'); im.width = Math.max(1, Math.round(l * k)); im.height = Math.max(1, Math.round(h * k));
    const d = im.getContext('2d'); d.scale(k, k); peindreFond(d, l, h, h * horizon);
    if (cache.size > 12) cache.clear(); cache.set(cle, im);
  }
  c.drawImage(im, 0, 0, l, h);
}
function peindreFond(d, l, h, y0) {
  const n = Math.max(5, Math.round(l / 42)), w = l / n;   // rideau à plis
  for (let i = 0; i < n; i++) { const g = d.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, '#1d0b38'); g.addColorStop(0.45, '#4a2488'); g.addColorStop(1, '#1a0932'); d.fillStyle = g; d.fillRect(i * w - 0.5, 0, w + 1, y0 + 14) }
  let g = d.createLinearGradient(0, 0, 0, y0 + 14); g.addColorStop(0, 'rgba(8,3,20,.55)'); g.addColorStop(1, 'rgba(8,3,20,.1)'); d.fillStyle = g; d.fillRect(0, 0, l, y0 + 14);
  g = d.createLinearGradient(0, y0, 0, h); g.addColorStop(0, '#2c1557'); g.addColorStop(1, '#170a30'); d.fillStyle = g; d.fillRect(0, y0, l, h - y0);   // table
  const f = d.createRadialGradient(l / 2, y0 + (h - y0) * 0.45, 0, l / 2, y0 + (h - y0) * 0.45, Math.max(l, h - y0) * 0.72); f.addColorStop(0, 'rgba(178,132,255,.42)'); f.addColorStop(1, 'rgba(178,132,255,0)'); d.fillStyle = f; d.fillRect(0, y0, l, h - y0);
  d.fillStyle = '#8a6420'; d.fillRect(0, y0, l, 6); d.fillStyle = OR; d.fillRect(0, y0, l, 2.5);   // liseré doré
}

// ---------- Balle ----------
function signe(c, s, r) {
  c.beginPath();
  if (s === 'etoile') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = r * (i % 2 ? 0.27 : 0.62); c.lineTo(Math.cos(a) * q, Math.sin(a) * q) }
  if (s === 'lune') { c.arc(0, 0, r * 0.56, 0.7, TAU - 0.7); c.arc(r * 0.26, 0, r * 0.4, TAU - 1.1, 1.1, true) }
  if (s === 'carre') c.rect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
  if (s === 'croix') { const a = r * 0.17, b = r * 0.56; for (const [x, y] of [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]) c.lineTo(x, y) }
  c.closePath();
}
export function balle(c, x, y, r, k = null, { alpha = 1, ombre = 0 } = {}) {   // k : rang dans BALLES, null = blanche ; ombre : hauteur au-dessus de la table
  const P = k == null ? BLANCHE : BALLES[k]; c.save(); c.globalAlpha *= alpha;
  c.fillStyle = `rgba(6,2,16,${0.45 - 0.3 * cl(ombre / (r * 8))})`; c.beginPath(); c.ellipse(x, y + ombre, r * 1.05, r * 0.38, 0, 0, TAU); c.fill();
  c.translate(x, y - r * 0.85); const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, P.clair); g.addColorStop(0.5, P.base); g.addColorStop(1, P.fonce);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  if (P.signe) { signe(c, P.signe, r); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = 'rgba(10,5,25,.75)'; c.lineWidth = r * 0.09; c.stroke() }
  c.restore();
}

// ---------- Gobelet : leve 0 posé, 1 levé et incliné ; penche : secousse (radians) ----------
export function ombreGobelet(c, x, y, u, leve = 0) { const w = u * TAILLE.large; c.fillStyle = `rgba(6,2,16,${0.5 - 0.25 * leve})`; c.beginPath(); c.ellipse(x + u * 0.05, y + u * 0.02, w * (0.58 - 0.08 * leve), w * 0.2, 0, 0, TAU); c.fill() }
export function gobelet(c, x, y, u, { leve = 0, penche = 0, alpha = 1, halo = null } = {}) {
  const w = u * TAILLE.large, H = u * TAILLE.haut, b = w / 2, s = w * 0.33, e = w * 0.14;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y - leve * u * 0.5); c.rotate(penche + leve * 0.2);
  if (leve > 0.02) { c.fillStyle = '#120722'; c.beginPath(); c.ellipse(0, 0, b, e, 0, 0, TAU); c.fill() }   // l'intérieur, vu par-dessous
  const corps = () => { c.beginPath(); c.moveTo(-b, 0); c.lineTo(-s, -H); c.ellipse(0, -H, s, e * 0.62, 0, Math.PI, TAU); c.lineTo(b, 0); if (leve > 0.02) c.ellipse(0, 0, b, e, 0, TAU, Math.PI, true); else c.ellipse(0, 0, b, e, 0, 0, Math.PI); c.closePath() };
  const g = c.createLinearGradient(-b, 0, b, 0); [[0, '#5b6076'], [0.16, '#c9cfe0'], [0.32, '#ffffff'], [0.5, '#a9afc6'], [0.78, '#6a6f88'], [0.92, '#a4aac2'], [1, '#4b4f64']].forEach(a => g.addColorStop(...a));
  corps(); c.fillStyle = g; c.fill(); c.save(); c.clip();
  const o = c.createLinearGradient(-b, 0, b, 0); [[0, '#8a6420'], [0.3, '#fff0bd'], [0.55, '#e0b04e'], [1, '#7d5714']].forEach(a => o.addColorStop(...a));
  const creux = leve > 0.02 ? -1 : 1;   // les cercles suivent la courbure de la base
  for (const [k, ep] of [[0.05, 0.09], [0.62, 0.05], [0.72, 0.03]]) { const yy = -H * k, q = b + (s - b) * k; c.strokeStyle = o; c.lineWidth = H * ep; c.beginPath(); c.ellipse(0, yy, q, e * (1 - 0.38 * k) * 0.98, 0, 0, Math.PI, creux < 0); c.stroke() }
  c.restore(); corps(); c.strokeStyle = halo || 'rgba(20,10,40,.8)'; c.lineWidth = halo ? 3.5 : Math.max(1, u * 0.014); c.lineJoin = 'round'; c.stroke();
  const t = c.createRadialGradient(-s * 0.3, -H, 0, 0, -H, s); t.addColorStop(0, '#fff'); t.addColorStop(1, '#8d93ab'); c.fillStyle = t; c.beginPath(); c.ellipse(0, -H, s, e * 0.62, 0, 0, TAU); c.fill();
  c.restore();
}

// ---------- La table : tous les gobelets et les balles, du fond vers l'avant ----------
// v : { G, pos (en places), balles (gobelet de chaque balle), couleurs, leve[], penche[], saut, montrer[] (balle visible), alpha, halo[] }
export function table(c, v) {
  const { G, pos, balles, couleurs, saut } = v, u = G.u, r = u * 0.2, n = pos.length, lv = i => v.leve?.[i] || 0;
  const P = pos.map(G.place), ordre = P.map((_, i) => i).sort((a, b) => P[a].y - P[b].y);
  c.save(); c.globalAlpha = v.alpha ?? 1;
  for (const i of ordre) ombreGobelet(c, P[i].x, P[i].y, u, lv(i));
  const poser = (i, dessus) => balles.forEach((g, b) => { if (g === i && lv(i) > 0.02 && (lv(i) > 0.75) === dessus && v.montrer?.[b] !== false && !(saut && saut.balle === b)) balle(c, P[i].x, P[i].y, r, couleurs ? b : null) });
  for (const i of ordre) {
    poser(i, false);
    const tape = saut && (i === saut.de ? 1 - cl(saut.p / 0.3) : i === saut.vers ? cl((saut.p - 0.7) / 0.3) : 0);
    gobelet(c, P[i].x, P[i].y, u, { leve: saut && (i === saut.de || i === saut.vers) ? Math.sin(Math.PI * tape) * 0.3 : lv(i), penche: v.penche?.[i] || 0, halo: v.halo?.[i] });
  }
  for (const i of ordre) poser(i, true);   // balle découverte : jamais masquée par le gobelet levé de la rangée devant
  if (saut) {   // la balle sort par le haut, file en cloche, rentre par le haut
    const A = P[saut.de], B = P[saut.vers], p = cl((saut.p - 0.08) / 0.84), q = doux(p), H = u * TAILLE.haut, haut = u * 0.95;
    const pt = z => ({ x: A.x + (B.x - A.x) * z, y: A.y + (B.y - A.y) * z - H - Math.sin(Math.PI * z) * haut });
    for (let i = 6; i > 0; i--) { const z = q - i * 0.05; if (z > 0) { const w = pt(z); c.fillStyle = `rgba(255,240,190,${0.4 - i * 0.055})`; c.beginPath(); c.arc(w.x, w.y - r * 0.8, r * (1 - i * 0.1), 0, TAU); c.fill() } }
    const w = pt(q), z = 0.35 + 0.65 * cl(Math.sin(Math.PI * p) * 3); if (saut.p > 0.04 && saut.p < 0.96) balle(c, w.x, w.y, r * 1.1 * z, couleurs ? saut.balle : null, { ombre: 1e3 });
  }
  c.restore();
}

// ---------- Retours, là où ils ont lieu ; p de 0 à 1 ----------
export function trouvee(c, x, y, u, p, mot = '✓') {
  c.save(); c.globalAlpha = 1 - cl((p - 0.65) / 0.35); const e = 1 - (1 - p) ** 3;
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, d = u * (0.3 + 0.55 * e), r = u * 0.075 * (1 - p * 0.6) * (i % 2 ? 1 : 0.65); c.fillStyle = i % 2 ? OR : '#fff'; c.save(); c.translate(x + Math.cos(a) * d, y - u * 0.35 + Math.sin(a) * d * 0.8); c.beginPath(); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, q = k % 2 ? r * 0.35 : r * 1.4; c.lineTo(Math.cos(b) * q, Math.sin(b) * q) } c.fill(); c.restore() }
  marque(c, x, y - u * (1.05 + 0.25 * e), mot, OK, Math.max(17, u * 0.22)); c.restore();
}
export function ratee(c, x, y, u, p, fumee = true) {
  c.save(); c.globalAlpha = 1 - cl((p - 0.65) / 0.35); const e = 1 - (1 - p) ** 2;
  if (fumee) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = u * 0.32 * e; c.fillStyle = `rgba(214,205,232,${0.5 * (1 - p)})`; c.beginPath(); c.arc(x + Math.cos(a) * d, y - u * 0.12 - e * u * 0.12 + Math.sin(a) * d * 0.45, u * (0.09 + 0.09 * e), 0, TAU); c.fill() }
  marque(c, x, y - u * 1.1, '✕', ERR, Math.max(22, u * 0.3)); c.restore();
}
export function oubliee(c, x, y, u) { c.save(); c.setLineDash([5, 5]); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - u * 0.17, u * 0.3, 0, TAU); c.stroke(); c.restore() }   // balle non trouvée
function marque(c, x, y, s, col, px) { c.font = `700 ${px}px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = px * 0.28; c.strokeStyle = 'rgba(12,5,28,.9)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y) }

// ---------- Écriteau : consigne, et balles à trouver (jetons) ----------
// o : { texte, k (balle demandée), jetons: ['ok' | 'err' | null], sous, police }
export function ecriteau(c, l, o) {
  const H = 58, y = 10, police = o.police || POLICE; c.save();
  c.font = `600 21px ${police}`; const tw = c.measureText(o.texte).width, pk = o.k != null ? 34 : 0, w = Math.min(l - 20, Math.max(210, tw + pk + 44)), x = (l - w) / 2;
  c.fillStyle = 'rgba(16,7,36,.92)'; c.strokeStyle = OR; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, w, H, 14); c.fill(); c.stroke();
  const jet = o.jetons?.length, ty = y + (jet || o.sous ? 21 : H / 2 + 1); texte(c, o.texte, l / 2 - pk / 2, ty, 21, '#fff', 'center', 600, police);
  if (pk) balle(c, l / 2 + tw / 2 + 6, ty + 10, 12, o.k);
  if (jet) o.jetons.forEach((j, i) => { const jx = l / 2 + (i - (jet - 1) / 2) * 24, jy = y + 43; c.beginPath(); c.arc(jx, jy, 7.5, 0, TAU); c.strokeStyle = j === 'ok' ? OK : j === 'err' ? ERR : '#b7a6d8'; c.lineWidth = 2; if (j === 'ok') { c.fillStyle = OK; c.fill() } c.stroke(); if (j) texte(c, j === 'ok' ? '✓' : '✕', jx, jy + 0.5, 11, j === 'ok' ? '#0a1322' : ERR, 'center', 700) });
  else if (o.sous) texte(c, o.sous, l / 2, y + 43, 14, '#cbbce8', 'center', 500, police);
  c.restore();
}
export function annonce(c, x, y, s, col, a, px, police = POLICE) { if (a <= 0) return; c.save(); c.globalAlpha = a; c.font = `700 ${px}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = px * 0.3; c.strokeStyle = 'rgba(12,5,28,.92)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); c.restore() }

// ---------- Gala : passage au niveau suivant et vie perdue ; t en s, calme : mouvement réduit ----------
export const NIVEAU_S = 2, VIE_S = 1.6;
const rebond = p => p < 0.7 ? (p / 0.7) ** 2 : 1 - 0.09 * Math.sin(Math.PI * (p - 0.7) / 0.3);   // chute, puis petit rebond
function voile(c, l, h, a) { c.fillStyle = `rgba(10,4,24,${a})`; c.fillRect(0, 0, l, h) }
function rideau(c, l, h, f) {   // f : 0 ouvert, 1 fermé ; deux pans à plis
  const w = l / 2 * f; if (w < 1) return;
  for (const cote of [0, 1]) { const n = 5, q = w / n;
    for (let i = 0; i < n; i++) { const x = cote ? l - (i + 1) * q : i * q, g = c.createLinearGradient(x, 0, x + q, 0); g.addColorStop(0, '#2a1150'); g.addColorStop(0.45, '#6a37b8'); g.addColorStop(1, '#230d45'); c.fillStyle = g; c.fillRect(x - 0.5, 0, q + 1, h) }
    c.fillStyle = OR; c.fillRect(cote ? l - w : w - 3, 0, 3, h) }
}
function eclat(c, x, y, r) { c.beginPath(); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, q = k % 2 ? r * 0.35 : r * 1.4; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q) } c.fill() }
// Niveau réussi (2 s) : le rideau se ferme, un gobelet tombe, se lève sur le nouveau numéro, le rideau se rouvre.
// o : { vers, sous, police } ; vers : numéro du niveau suivant, ou texte (victoire)
export function niveauReussi(c, l, h, t, o, calme = false) {
  const police = o.police || POLICE, u = Math.min(l * 0.5, h * 0.42, 190), x = l / 2, y = h / 2 + u * 0.42, ouvre = cl((t - 1.7) / 0.3);
  if (calme) { voile(c, l, h, 0.85 * cl(t / 0.2) * (1 - ouvre)); c.save(); c.globalAlpha = cl((t - 0.2) / 0.2) * (1 - ouvre); numero(c, x, y - u * 0.4, u, o, police); c.restore(); return }
  rideau(c, l, h, doux(cl(t / 0.3)) * (1 - doux(ouvre)));
  c.save(); c.globalAlpha = 1 - cl(ouvre * 2);
  const chute = rebond(cl((t - 0.2) / 0.35)), leve = doux(cl((t - 0.72) / 0.28)), e = cl((t - 0.8) / 0.8);
  if (t > 0.72) {
    const g = c.createRadialGradient(x, y - u * 0.4, 0, x, y - u * 0.4, u * 1.15); g.addColorStop(0, `rgba(255,232,170,${0.6 * leve})`); g.addColorStop(1, 'rgba(255,232,170,0)'); c.fillStyle = g; c.fillRect(0, 0, l, h);
    if (e > 0 && e < 1) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + 0.13 * (i % 3), d = u * (0.35 + (0.65 + 0.3 * (i % 3) / 2) * (1 - (1 - e) ** 3)); c.save(); c.globalAlpha *= 1 - e * e; c.fillStyle = [OR, '#fff', '#c4a1ff'][i % 3]; eclat(c, x + Math.cos(a) * d, y - u * 0.4 + Math.sin(a) * d * 0.9 + u * 0.2 * e * e, u * 0.045 * (1 + i % 2 * 0.6)); c.restore() }
    numero(c, x, y - u * 0.4, u, o, police, 0.6 + 0.4 * doux(cl((t - 0.74) / 0.22)));
  }
  if (t > 0.2 && leve < 1) { c.save(); c.globalAlpha *= 1 - leve ** 3; gobelet(c, x, y - (1 - chute) * (y + u * 0.2) - leve * u * 1.1, u, { leve: leve * 0.9 }); c.restore() }
  c.restore();
}
function numero(c, x, y, u, o, police, z = 1) {
  const r = u * 0.42 * z; c.fillStyle = OR; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#2b1457'; c.beginPath(); c.arc(x, y, r * 0.9, 0, TAU); c.fill();
  texte(c, typeof o.vers === 'number' ? 'Niveau' : 'Gala', x, y - r * 0.48, r * 0.28, OR, 'center', 600, police);
  texte(c, String(o.vers), x, y + r * 0.16, r * (typeof o.vers === 'number' ? 0.95 : 0.42), '#fff', 'center', 700, police);
  if (o.sous) annonce(c, x, y + u * 0.62, o.sous, '#fff', 1, Math.max(12, Math.min(18, u * 0.13)), police);
}
// Vie perdue (1,6 s) : les vies se présentent en gobelets, le dernier bascule et part en fumée.
// o : { reste, total, sous, police } ; reste : vies après la perte
export function viePerdue(c, l, h, t, o, calme = false) {
  const police = o.police || POLICE, fin = 1 - cl((t - VIE_S + 0.2) / 0.2), a = cl(t / 0.15) * fin, u = Math.min(l / 4.2, h * 0.3, 92), y = h / 2 + u * 0.35, n = o.total || 3;
  voile(c, l, h, 0.93 * a); c.save(); c.globalAlpha = a;
  const p = cl((t - 0.3) / 0.5), sec = !calme && t > 0.12 && t < 0.3 ? Math.sin(t * 90) * 0.07 : 0;
  for (let i = 0; i < n; i++) { const x = l / 2 + (i - (n - 1) / 2) * u * 1.12;
    if (i > o.reste || p >= 1 && i === o.reste) { silhouette(c, x, y, u); continue }
    if (i < o.reste) { ombreGobelet(c, x, y, u); gobelet(c, x, y, u); continue }
    silhouette(c, x, y, u); const q = calme ? 0 : p * p; c.save(); c.globalAlpha *= 1 - p ** 3; c.translate(x + q * u * 0.35, y + q * u * 0.75); c.rotate(q * 1.7 + sec); gobelet(c, 0, 0, u, { halo: ERR }); c.restore();
  }
  const f = cl((t - 0.5) / 0.7), x = l / 2 + (o.reste - (n - 1) / 2) * u * 1.12;
  if (!calme && f > 0 && f < 1) for (let i = 0; i < 9; i++) { const b = i / 9 * TAU, d = u * (0.15 + 0.4 * f); c.fillStyle = `rgba(214,205,232,${0.45 * (1 - f)})`; c.beginPath(); c.arc(x + u * 0.2 + Math.cos(b) * d, y + u * 0.15 - f * u * 0.3 + Math.sin(b) * d * 0.6, u * (0.12 + 0.14 * f), 0, TAU); c.fill() }
  const px = Math.max(15, Math.min(28, u * 0.32)); annonce(c, l / 2, y - u * 1.35, o.reste > 1 ? `Encore ${o.reste} vies` : o.reste ? 'Dernière vie' : 'Plus de vie', o.reste ? '#fff' : ERR, 1, px, police);
  if (o.sous) annonce(c, l / 2, y + u * 0.62, o.sous, '#cbbce8', 1, px * 0.62, police);
  c.restore();
}
function silhouette(c, x, y, u) { const b = u * TAILLE.large / 2, s = b * 0.66, H = u * TAILLE.haut; c.save(); c.setLineDash([5, 5]); c.strokeStyle = '#8f7fb4'; c.lineWidth = 2; c.beginPath(); c.moveTo(-b + x, y); c.lineTo(x - s, y - H); c.lineTo(x + s, y - H); c.lineTo(x + b, y); c.closePath(); c.stroke(); c.restore() }

// ---------- Scènes : décor d'accueil, vignette, tutoriel, cartes de la maquette ----------
const uni = (n, v) => Array(n).fill(v);
const boucleTour = (p, coul, graine) => { let m; return () => m || (m = tour({ bal: 1, gob: 3, pas: 4, dur: 0.6, sim: 1, fei: 0, sau: 0, ...p }, coul, hasard(graine))) };
const DECOR = boucleTour({ bal: 2, gob: 6, pas: 12, dur: 1.1, sim: 2, fei: 1, sau: 2 }, true, 4), VIGNETTE = boucleTour({ pas: 3, dur: 0.55 }, false, 3), TUTO = boucleTour({ pas: 4, dur: 0.65 }, false, 7), MULTI = boucleTour({ bal: 2, gob: 5, pas: 4, dur: 0.6, sim: 2 }, true, 9);
// Un tour en boucle : balles montrées, mélange, balles révélées ; t en s
function boucle(c, G, m, t, { a = 0.9, b = 1.2, apres = null } = {}) {
  const T = a + 0.3 + m.duree + 0.3 + b, q = t % T, mel = q - a - 0.3, e = etat(m, Math.max(0, mel)), fini = mel > m.duree;
  const lv = !fini ? 1 - doux((q - a) / 0.3) : doux((mel - m.duree) / 0.3) * (1 - doux((q - T + 0.25) / 0.25));
  const vus = fini ? e.balles : m.balles, leve = uni(m.gob, 0); vus.forEach(g => { leve[g] = lv });
  table(c, { G, ...e, couleurs: m.couleurs, leve }); if (fini && apres) apres(e, mel - m.duree);
}
export function decor(c, l, h, t) { fond(c, l, h); const m = DECOR(); boucle(c, geometrie(l, h, 6, h * 0.2), m, t) }
export function vignette(c, l, h, t) { fond(c, l, h, 0.14); const u = Math.min(l / 3.15, h / 1.75), G = { u, place: q => ({ x: l / 2 + q.x * u, y: h * 0.78 + q.y * u }) }; boucle(c, G, VIGNETTE(), t, { a: 0.7, b: 0.8 }) }
const cadre = (l, h, gob) => { const R = rangees(gob), u = Math.min((l - 10) / Math.max(...R), (h - 12) / ((R.length - 1) * RANG + 1.95)); return { u, place: q => ({ x: l / 2 + q.x * u, y: h / 2 + u * 0.66 + q.y * u }) } };
export function sceneTuto(c, l, h, k, t) {
  fond(c, l, h, 0.12);
  if (k === 0) return boucle(c, cadre(l, h, 3), TUTO(), t);
  if (k === 1) { const m = TUTO(), G = cadre(l, h, 3); return boucle(c, G, m, t, { b: 1.5, apres: (e, u) => { const g = e.balles[0], q = G.place(e.pos[g]); trouvee(c, q.x, q.y, G.u, cl(u / 1.1)); if (u < 0.45) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = 1 - u / 0.45; c.beginPath(); c.arc(q.x, q.y - G.u * 0.4, G.u * (0.15 + u * 0.7), 0, TAU); c.stroke(); c.globalAlpha = 1 } } }) }
  boucle(c, cadre(l, h, 5), MULTI(), t);
}
// Cartes de la maquette : animations 0 à 5, états 100 à 105
const PL3 = places(3), SEUL = [{ x: 0, y: 0 }];
const pas1 = (type, x = {}) => ({ gob: 3, couleurs: false, places: PL3, balles: [0], duree: 0.9, etapes: [{ type, debut: 0, dur: 0.9, slots: [0, 1, 2], balles: [0], paires: [{ a: 0, b: 1, sens: 1, feinte: type === 'feinte' }], balle: 0, de: 0, vers: 2, ...x }], fin: { slots: type === 'echange' ? [1, 0, 2] : [0, 1, 2], balles: [type === 'saut' ? 2 : 0] } });
export function carte(c, l, h, k, t) {
  if (k >= 6 && k < 9) { fond(c, l, h, 0.1); table(c, { G: cadre(l, h, 6), pos: places(6), balles: [], couleurs: false, saut: null });   // 6, 7 : niveau réussi ; 8 : vie perdue, 3 fois de suite
    if (k < 8) { const q = t % 2.8 - 0.4; if (q > 0 && q < NIVEAU_S) niveauReussi(c, l, h, q, k === 6 ? { vers: 7 } : { vers: 8, sous: 'Sans faute : niveau 7 sauté' }) }
    else { const T = VIE_S + 0.6, q = t % T, v = 2 - Math.floor(t / T) % 3; if (q < VIE_S) viePerdue(c, l, h, q, { reste: v, sous: v ? 'On refait : Couleurs' : '' }) }
    return }
  fond(c, l, h, 0.1);
  if (k < 3) { const G = cadre(l, h, 3), m = pas1(['echange', 'feinte', 'saut'][k], k === 2 ? { paires: [] } : {}); return table(c, { G, ...etat(m, t % 1.8), couleurs: false }) }
  const G = { u: Math.min(l * 0.5, 110), place: () => ({ x: l / 2, y: h * 0.72 }) }, q = G.place(), p = cl((t % 2 - 0.4) / 1.1), lv = doux((t % 2 - 0.3) / 0.2) * (1 - doux((t % 2 - 1.8) / 0.2));
  const un = (o, balles = [], couleurs = false) => table(c, { G, pos: SEUL, balles, couleurs, saut: null, ...o });
  if (k === 3) { un({ leve: [lv] }, [0]); if (p > 0 && p < 1) trouvee(c, q.x, q.y, G.u, p, '✓ +100') }
  if (k === 4) { un({ leve: [lv] }); if (p > 0 && p < 1) ratee(c, q.x, q.y, G.u, p) }
  if (k === 5) { un({ penche: [Math.sin(p * 30) * 0.12 * (1 - p)], halo: [p > 0 && p < 1 ? ERR : null] }); if (p > 0 && p < 1) ratee(c, q.x, q.y, G.u, p, false) }
  if (k === 100) un({});
  if (k === 101) un({ leve: [1] }, [0]);
  if (k === 102) un({ leve: [1] });
  if (k === 103) { un({ leve: [1] }, [0]); oubliee(c, q.x, q.y, G.u) }
  if (k === 104) BALLES.forEach((_, i) => balle(c, l / 2 + (i % 2 ? 1 : -1) * l * 0.2, h * (i > 1 ? 0.82 : 0.45), l * 0.12, i));
  if (k === 105) balle(c, l / 2, h * 0.68, l * 0.16);
}
