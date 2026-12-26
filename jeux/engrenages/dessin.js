// Engrenages : rendu (Canvas 2D), partagé par la maquette et le jeu (REGLES.md §9, « Créer un jeu »).
import { nbDents, echelle, angles, places, hasard } from './coeur.js';
const DENT = 4;   // demi-hauteur d'une dent

// ---------- Dessin ----------
export const C = { platine: '#0d1728', acier: ['#56708f', '#2b3d57'], laiton: ['#b08d4a', '#5f4720'], email: '#f4ecd6', encre: '#14213a', rubis: '#d2365a', jeu: '#8db4f5', ok: '#5fe0a0', err: '#ff7a6b', clair: '#e8f1fb', gris: '#93a7c2' };
const POLICE = 'Fredoka, system-ui, sans-serif';
const cache = new Map();
function image(cle, l, h, peindre) {
  let k = cache.get(cle);
  if (!k) {
    if (cache.size > 60) cache.clear();
    k = document.createElement('canvas'); k.width = Math.ceil(l); k.height = Math.ceil(h); peindre(k.getContext('2d')); cache.set(cle, k);
  }
  return k;
}
const densite = c => { const m = c.getTransform(); return Math.round(Math.hypot(m.a, m.b) * 1000) / 1000 || 1 };   // juste aussi dans un repère tourné

// Fond : la platine de la montre, perlée.
export function fond(c, l, h) {
  const d = densite(c);
  c.drawImage(image(`f${l}|${h}|${d}`, l * d, h * d, x => {
    x.scale(d, d); x.fillStyle = C.platine; x.fillRect(0, 0, l, h);
    for (let j = 0, y = 0; y < h + 18; y += 15, j++) for (let i = -1; i < l / 17 + 1; i++) {
      const px = i * 17 + (j % 2) * 8.5, g = x.createLinearGradient(px - 9, y - 9, px + 9, y + 9);
      g.addColorStop(0, 'rgba(141,180,245,.10)'); g.addColorStop(1, 'rgba(0,0,0,.16)');
      x.fillStyle = g; x.beginPath(); x.arc(px, y, 9.5, 0, 7); x.fill();
    }
    const v = x.createRadialGradient(l / 2, h * 0.45, 0, l / 2, h * 0.45, Math.hypot(l, h) * 0.6);
    v.addColorStop(0, 'rgba(8,14,26,.15)'); v.addColorStop(1, 'rgba(4,8,16,.75)'); x.fillStyle = v; x.fillRect(0, 0, l, h);
  }), 0, 0, l, h);
}

function contour(x, R, n, cassees) {   // profil denté, une dent centrée sur l'angle 0 ; cassees : dents arrachées
  x.beginPath();
  for (let i = 0; i < n; i++) for (const [f, k] of [[-0.29, -1], [-0.15, 1], [0.15, 1], [0.29, -1]]) {
    const t = (i + f) / n * 2 * Math.PI, r = R + (cassees?.has(i) ? -1 : k) * DENT; x.lineTo(Math.cos(t) * r, Math.sin(t) * r);
  }
  x.closePath();
}
// Dégâts d'une roue (décor seulement : les nombres et leurs places ne changent pas). degat 1 : dents arrachées et fêlures ;
// 2 : davantage, et un bras rompu. Toujours les mêmes pour une même graine.
function abimer(g, R, cr, moyeu, degat, rnd) {
  g.save(); g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round';
  const nb = degat === 1 ? 3 : 7, a0 = rnd() * 7;
  for (let i = 0; i < nb; i++) {
    const pts = []; let a = a0 + (i + rnd() * 0.5) / nb * 2 * Math.PI;
    const bas = R * (degat === 1 ? 0.5 : 0.25);
    for (let k = 0; k <= 6; k++) { pts.push([Math.cos(a) * (R + DENT - (R + DENT - bas) * k / 6), Math.sin(a) * (R + DENT - (R + DENT - bas) * k / 6)]); a += (rnd() - 0.5) * 0.2 }
    for (const [d, coul, ep] of [[1.2, 'rgba(255,255,255,.35)', 1.4], [0, 'rgba(5,8,14,.92)', degat === 1 ? 2.4 : 3.2]]) {
      g.strokeStyle = coul; g.lineWidth = ep; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x + d, y + d)); g.stroke();
    }
  }
  g.restore();
  if (degat > 1 && cr > moyeu + 10) {   // un bras rompu : une brèche en travers
    g.save(); g.globalCompositeOperation = 'destination-out'; g.rotate(Math.floor(rnd() * 5) / 5 * 2 * Math.PI);
    const m = (moyeu + cr) / 2, e = Math.max(4, (cr - moyeu) * 0.16), L = cr * 0.4;
    g.beginPath(); for (const [x, y] of [[m - e, -L], [m + e * 0.4, -L * 0.3], [m - e * 0.6, 0], [m + e * 0.5, L * 0.35], [m - e, L], [m + e, L], [m + e * 2, L * 0.3], [m + e, 0], [m + e * 1.8, -L * 0.35], [m + e, -L]]) g.lineTo(x, y);
    g.fill(); g.restore();
  }
}
// Une roue de rayon R (px), tournée de t : laiton ou acier, couronne pleine, 5 bras, rubis au centre.
export function roue(c, x, y, R, n, t, laiton, degat = 0, graine = 0) {
  const d = densite(c), b = R + DENT + 3, tons = laiton ? C.laiton : C.acier;
  const k = image(`r${R.toFixed(2)}|${n}|${!!laiton}|${d}|${degat}|${degat && graine}`, 2 * b * d, 2 * b * d, g => {
    g.scale(d, d); g.translate(b, b);
    const cr = Math.max(R * 0.16, R - 50), moyeu = Math.min(R * 0.2, 17);
    const rnd = hasard(graine * 97 + 13), cassees = new Set();
    if (degat) { const nb = Math.round(n * (degat === 1 ? 0.14 : 0.34)); while (cassees.size < nb) cassees.add(Math.floor(rnd() * n)) }
    contour(g, R, n, cassees);
    if (cr > moyeu + 10) for (let i = 0; i < 5; i++) {   // jours entre les bras
      const a0 = (i + 0.13) / 5 * 2 * Math.PI, a1 = (i + 0.87) / 5 * 2 * Math.PI;
      g.moveTo(Math.cos(a0) * cr, Math.sin(a0) * cr); g.arc(0, 0, cr, a0, a1); g.arc(0, 0, moyeu + 4, a1 - 0.08, a0 + 0.08, true); g.closePath();
    }
    const m = g.createLinearGradient(-R, -R, R, R); m.addColorStop(0, tons[0]); m.addColorStop(1, tons[1]);
    g.fillStyle = m; g.fill('evenodd'); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(0, 0, R - DENT - 1, 0, 7); g.stroke();
    g.fillStyle = tons[1]; g.beginPath(); g.arc(0, 0, moyeu, 0, 7); g.fill();
    g.fillStyle = C.rubis; g.beginPath(); g.arc(0, 0, moyeu * 0.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(-moyeu * 0.16, -moyeu * 0.18, moyeu * 0.13, 0, 7); g.fill();
    if (degat) abimer(g, R, cr, moyeu, degat, rnd);
  });
  c.save(); c.translate(x, y); c.rotate(t); c.drawImage(k, -b, -b, 2 * b, 2 * b); c.restore();
}
function signe(c, x, y, r, juste) {
  c.lineWidth = Math.max(2.5, r * 0.2); c.lineCap = c.lineJoin = 'round'; c.beginPath();
  if (juste) { c.moveTo(x - r * 0.45, y); c.lineTo(x - r * 0.1, y + r * 0.38); c.lineTo(x + r * 0.5, y - r * 0.38) }
  else { c.moveTo(x - r * 0.4, y - r * 0.4); c.lineTo(x + r * 0.4, y + r * 0.4); c.moveTo(x + r * 0.4, y - r * 0.4); c.lineTo(x - r * 0.4, y + r * 0.4) }
  c.stroke();
}
// Pastille d'un nombre, toujours droite. etat : 'libre' | 'eteint' | 'juste' (✓) | 'erreur' (✕) ; f : avancée de l'effet, 0 à 1.
export function pastille(c, x, y, r, n, etat = 'libre', f = 0, police = POLICE) {
  const q = Math.min(r - 1.5, 25);
  if (etat === 'erreur') x += Math.sin(f * 25) * 4 * (1 - f);
  c.beginPath(); c.arc(x, y, q, 0, 7);
  if (etat === 'eteint') { c.fillStyle = 'rgba(8,14,26,.55)'; c.fill(); c.strokeStyle = 'rgba(232,241,251,.18)'; c.lineWidth = 1.5; c.stroke() }
  else { c.fillStyle = etat === 'juste' ? C.ok : etat === 'erreur' ? C.err : C.email; c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.stroke() }
  if (etat === 'juste' || etat === 'erreur') {
    c.strokeStyle = C.encre; signe(c, x, y, q * 0.9, etat === 'juste');
    c.strokeStyle = etat === 'juste' ? C.ok : C.err; const a0 = c.globalAlpha; c.globalAlpha = a0 * (1 - f); c.lineWidth = 3; c.beginPath(); c.arc(x, y, q + 2 + f * 9, 0, 7); c.stroke(); c.globalAlpha = a0;
    return;
  }
  c.fillStyle = etat === 'eteint' ? 'rgba(232,241,251,.3)' : C.encre;
  c.font = `600 ${Math.round(q * 1.08)}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + q * 0.06);
}
export const EFFET = 0.35;   // durée du ✓ et du ✕ (s)
// Tout le mécanisme. etat : { a, t, trouves: Set, reste (les nombres touchés restent allumés), effets: Map n → { t, juste }, masque (pause : nombres cachés),
// casse (0 à 2 : dégâts des roues), debris (s depuis une casse), eclats (s depuis que tout a volé en éclats) }
export function meca(c, l, h, m, etat, police) {
  const { s, ox, oy } = echelle(l, h), th = angles(m, etat.a);
  const liste = m.roues.map((w, i) => ({ x: ox + w.x * s, y: oy + w.y * s, R: w.R * s, n: w.dents, t: th[i], laiton: i % 2 === 0 }));
  if (etat.eclats != null) { eclater(c, liste, places(m, etat.a, l, h), etat.eclats, police); return }
  liste.forEach((w, i) => roue(c, w.x, w.y, w.R, w.n, w.t, w.laiton, etat.casse || 0, i + 1));
  if (etat.debris != null) debris(c, liste, etat.debris, etat.casse || 1);
  if (etat.masque) { for (const p of places(m, etat.a, l, h)) { c.fillStyle = C.email; c.beginPath(); c.arc(p.x, p.y, Math.min(p.r - 1.5, 25), 0, 7); c.fill() } return }
  const devant = [];
  for (const p of places(m, etat.a, l, h)) {
    const e = etat.effets?.get(p.n), f = e ? (etat.t - e.t) / EFFET : 1;
    if (f < 1) { devant.push([p, e, f]); continue }
    pastille(c, p.x, p.y, p.r, p.n, !etat.reste && etat.trouves.has(p.n) ? 'eteint' : 'libre', 0, police);
  }
  for (const [p, e, f] of devant) pastille(c, p.x, p.y, p.r, p.n, e.juste ? 'juste' : 'erreur', Math.max(0, f), police);
}
// Compteur : le prochain nombre et le total ; suites (Niveaux) : { faites, total } .
// Posé 13 px sous le haut de la zone : en Survie, la barre de temps du cadre déborde de 9 px sur la zone.
export function compteur(c, l, { prochain, total, suites }, police = POLICE) {
  const x = l / 2, y = 35;
  c.fillStyle = 'rgba(8,14,26,.82)'; c.beginPath(); c.roundRect(x - 66, 13, 132, 44, 22); c.fill();
  c.strokeStyle = 'rgba(141,180,245,.35)'; c.lineWidth = 1; c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = C.clair; c.font = `700 28px ${police}`; c.fillText(prochain, x - 30, y + 2);
  c.textAlign = 'left'; c.fillStyle = C.gris; c.font = `500 16px ${police}`; c.fillText(`/ ${total}`, x + 4, y + (suites ? -6 : 2));
  if (suites) for (let i = 0; i < suites.total; i++) {
    c.beginPath(); c.arc(x + 9 + i * 14, y + 12, 4, 0, 7); c.strokeStyle = C.jeu; c.lineWidth = 1.5; c.stroke(); if (i < suites.faites) { c.fillStyle = C.jeu; c.fill() }
  }
}
// ---------- Survie : changement de niveau et vies perdues (fiche §2) ----------
const lisse = f => f < 0 ? 0 : f > 1 ? 1 : f * f * (3 - 2 * f);
// Changement de niveau, « remontage », temps gelé : les roues s'emballent, sortent par la gauche, les suivantes arrivent en
// ralentissant sous la plaque « Niveau N ». À l'instant u (s) : dx (décalage, en largeurs), nouveau (le mécanisme suivant est là),
// course (px ajoutés aux dents), plaque (0 à 1, ou null). calme : téléphone réglé sur « réduire les animations », sans emballement.
export const PASSAGE = 2;
export function passage(u, calme = false) {
  const sort = 0.7, haut = sort + 0.3, s = (u - sort) / 0.3, w = Math.max(0, Math.min(1, (u - haut) / 0.7));
  return { dx: s <= 0 ? 0 : s < 1 ? -s * s : s < 2 ? (2 - s) ** 2 : 0, nouveau: s >= 1,
    course: calme ? 0 : 320 * (Math.min(u, haut) ** 2 + 1.4 * haut * (w - w * w / 2)),
    plaque: u < 0.55 ? null : Math.min(1, (u - 0.55) / (PASSAGE - 0.55)) };
}
export function plaque(c, l, h, niveau, saute, f, police = POLICE) {
  const e = lisse(Math.min(f / 0.2, (1 - f) / 0.2)), L = Math.min(l * 0.72, 250), H = L * (saute ? 0.44 : 0.34), z = L / 250;
  c.save(); c.translate(l / 2, h / 2); c.scale(0.85 + 0.15 * e, 0.85 + 0.15 * e); c.globalAlpha *= e;
  c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 22; c.fillStyle = '#13223b'; c.beginPath(); c.roundRect(-L / 2, -H / 2, L, H, 16 * z); c.fill(); c.shadowBlur = 0;
  c.strokeStyle = C.jeu; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = C.laiton[0]; for (const x of [-1, 1]) { c.beginPath(); c.arc(x * (L / 2 - 15 * z), 0, 4 * z, 0, 7); c.fill() }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.clair; c.font = `700 ${Math.round(38 * z)}px ${police}`; c.fillText(`Niveau ${niveau}`, 0, saute ? -13 * z : 2 * z);
  if (saute) { c.fillStyle = C.jeu; c.font = `600 ${Math.round(16 * z)}px ${police}`; c.fillText(`Sans faute : niveau ${saute} sauté`, 0, 24 * z) }
  c.restore();
}
// La roue des vies (même profil que l'icône du bandeau), de rayon R, centrée en 0.
function roueVie(c, R) {
  c.beginPath();
  for (let i = 0; i < 8; i++) for (const [f, r] of [[-0.31, 0.7], [-0.17, 1], [0.17, 1], [0.31, 0.7]]) { const t = (i + f) / 8 * 2 * Math.PI - Math.PI / 2; c.lineTo(Math.cos(t) * r * R, Math.sin(t) * r * R) }
  c.closePath(); c.moveTo(R * 0.3, 0); c.arc(0, 0, R * 0.3, 0, 2 * Math.PI, true); c.fill();
}
// Vie perdue, temps gelé et appuis ignorés : le mécanisme se bloque, tremble et s'abîme, de plus en plus à chaque vie ;
// à la dernière, toutes les roues volent en éclats. n : vies perdues (1 à 3) ; u : temps écoulé (s).
export const VIE = n => n < 3 ? 1 : 2.2;                       // durée (s)
export const VIBRE = n => [[80, 50, 80], [120, 50, 120, 50, 120], [90, 40, 90, 40, 90, 40, 500]][n - 1];   // vibration du téléphone (ms)
const RUPTURE = 0.45;                                          // dernière vie : le mécanisme lutte, puis tout casse
// Secousse de l'image et des dents, et ce que meca doit dessiner.
export function choc(n, u, calme = false) {
  const T = n < 3 ? 0.55 : 1, k = calme ? 0 : [4, 7, 10][n - 1] * (n < 3 ? Math.max(0, 1 - u / T) : u < RUPTURE ? 0.4 + 0.6 * u / RUPTURE : Math.max(0, 1 - (u - RUPTURE) / 0.5));
  return { x: Math.sin(u * 83) * k, y: Math.sin(u * 67 + 1) * k * 0.6, dents: u < T ? Math.sin(u * 97) * k * 0.6 : 0,
    casse: Math.min(2, n), debris: calme || u > 1 ? null : u, eclats: n > 2 && u >= RUPTURE ? (u - RUPTURE) * (calme ? 0.5 : 1) : null };
}
export function viePerdue(c, l, h, n, u, minute, police = POLICE) {
  const f = Math.min(1, u / VIE(n)), a0 = c.globalAlpha;
  c.save();
  const bord = c.createRadialGradient(l / 2, h / 2, Math.min(l, h) * 0.3, l / 2, h / 2, Math.hypot(l, h) * 0.55);
  bord.addColorStop(0, 'rgba(255,122,107,0)'); bord.addColorStop(1, `rgba(255,122,107,${[0.45, 0.6, 0.75][n - 1]})`);
  c.globalAlpha = a0 * Math.min(1, f * 10) * (1 - f); c.fillStyle = bord; c.fillRect(0, 0, l, h);
  if (n < 3) {   // la roue des vies casse en deux, au centre
    const R = Math.min(l, h) * 0.17, k = Math.max(0, (f - 0.3) / 0.7), z = 0.6 + 0.4 * lisse(f / 0.15);
    for (const s of [-1, 1]) {
      c.save(); c.globalAlpha = a0 * Math.min(1, f * 12, (1 - f) * 4); c.translate(l / 2 + s * k * R * 0.9, h / 2 + k * k * R * 2.2); c.rotate(s * k * 0.7); c.scale(z, z);
      c.beginPath(); for (const [x, y] of [[0.05, -1.2], [-0.14, -0.6], [0.12, -0.25], [-0.1, 0.25], [0.13, 0.6], [-0.04, 1.2]]) c.lineTo(x * R, y * R);   // cassure en zigzag
      c.lineTo(s * 1.3 * R, 1.2 * R); c.lineTo(s * 1.3 * R, -1.2 * R); c.closePath(); c.clip();
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 14; c.fillStyle = C.jeu; roueVie(c, R); c.restore();
    }
  }
  c.restore();
  if (minute) {
    const L = Math.min(210, l * 0.66), y = h * 0.2;
    c.save(); c.globalAlpha *= Math.min(1, f * 10, (1 - f) * 6); c.fillStyle = C.err; c.beginPath(); c.roundRect(l / 2 - L / 2, y - 18, L, 36, 18); c.fill();
    c.fillStyle = C.encre; c.font = `600 ${Math.round(L * 0.09)}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Minute écoulée', l / 2, y + 1); c.restore();
  }
}
// Éclats de métal projetés du bord des roues, u s après le choc.
function debris(c, liste, u, degat) {
  if (u >= 1) return;
  liste.forEach((w, i) => { const rnd = hasard(i * 31 + degat * 7 + 5);
    for (let k = 0; k < 4 + degat * 3; k++) {
      const a = rnd() * 7, v = w.R * (0.6 + rnd()), q = 3 + rnd() * 4, r = rnd() * 14 - 7;
      c.save(); c.globalAlpha *= Math.min(1, (1 - u) * 3); c.translate(w.x + Math.cos(a) * (w.R + v * u), w.y + Math.sin(a) * (w.R + v * u) + 420 * u * u); c.rotate(a + r * u);
      c.fillStyle = (w.laiton ? C.laiton : C.acier)[0]; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-q, -q * 0.7); c.lineTo(q, -q * 0.4); c.lineTo(q * 0.5, q); c.lineTo(-q * 0.8, q * 0.6); c.closePath(); c.fill(); c.stroke(); c.restore();
    } });
}
// Fin : chaque roue se sépare en 6 morceaux qui tombent, et les nombres avec.
function eclater(c, liste, pastilles, u, police) {
  liste.forEach((w, i) => { const rnd = hasard(i * 53 + 3), N = 6, coupe = Array.from({ length: N }, (_, k) => (k + rnd() * 0.5) / N * 2 * Math.PI), g = Math.max(700, w.R * 8);
    for (let k = 0; k < N; k++) {
      const a = coupe[k], b = k === N - 1 ? coupe[0] + 2 * Math.PI : coupe[k + 1], m = (a + b) / 2, v = w.R * (0.8 + rnd() * 0.9), r = (rnd() - 0.5) * 5, B = w.R + 9;
      c.save(); c.translate(w.x + Math.cos(m) * v * u, w.y + Math.sin(m) * v * u + g * u * u / 2); c.rotate(r * u);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a + 0.09) * B * 0.55, Math.sin(a + 0.09) * B * 0.55); c.lineTo(Math.cos(a) * B, Math.sin(a) * B); c.arc(0, 0, B, a, b); c.lineTo(Math.cos(b + 0.09) * B * 0.55, Math.sin(b + 0.09) * B * 0.55); c.closePath(); c.clip();
      roue(c, 0, 0, w.R, w.n, w.t, w.laiton, 2, i + 1); c.restore();
    } });
  pastilles.forEach((p, i) => { const rnd = hasard(i * 17 + 9); pastille(c, p.x + (rnd() - 0.5) * 260 * u, p.y - 120 * rnd() * u + (420 + 300 * rnd()) * u * u, p.r, p.n, 'libre', 0, police) });
  debris(c, liste, u * 0.8, 2);
}

// ---------- Scènes (maquette, tutoriel, vignette) ----------
function doigt(c, x, y, appui) {
  c.beginPath(); c.arc(x, y, 13 - appui * 3, 0, 7); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
}
// Deux roues engrenées au centre d'un cadre l × h ; nums : nombres des deux roues ; renvoie leurs places.
function paire(c, l, h, a, nums, R1 = 0.27, R2 = 0.21, etat = {}) {
  const u = Math.min(l, h * 1.25), A = { x: l / 2 - R2 * u, y: h / 2, R: R1 * u }, B = { x: l / 2 + R1 * u, y: h / 2, R: R2 * u };
  const n1 = nbDents(A.R * 1.6), n2 = Math.round(n1 * B.R / A.R), t1 = a / A.R, t2 = Math.PI - (Math.PI + n1 * t1) / n2, out = [];
  const liste = [{ ...A, n: n1, t: t1, laiton: true }, { ...B, n: n2, t: t2, laiton: false }];
  [[A, t1], [B, t2]].forEach(([w, t], i) => nums[i].forEach((n, j) => { const q = t + j / nums[i].length * 2 * Math.PI - Math.PI / 2, r = w.R * 0.66;
    out.push({ n, x: w.x + Math.cos(q) * r, y: w.y + Math.sin(q) * r, r: u * 0.072 }) }));
  if (etat.eclats != null) { eclater(c, liste, out, etat.eclats); return [] }
  liste.forEach((w, i) => roue(c, w.x, w.y, w.R, w.n, w.t, w.laiton, etat.casse || 0, i + 1));
  if (etat.debris != null) debris(c, liste, etat.debris, etat.casse || 1);
  return out;
}
// Le doigt touche les nombres de `ordre` l'un après l'autre ; un nombre faux donne ✕. reste : ils ne s'éteignent pas.
function demo(c, l, h, t, { nums, ordre, reste, vitesse = 0, pas = 1, R }) {
  const T = ordre.length * pas + 1, u = t % T, P = paire(c, l, h, t * vitesse, nums, ...(R || []));
  let attendu = 1; const vus = new Map();
  ordre.forEach((n, i) => { const d = u - (i + 0.7) * pas; if (d < 0) return; const juste = n === attendu; if (juste) attendu++; vus.set(n, { d, juste }) });
  for (const p of P) { const v = vus.get(p.n), f = v ? v.d / EFFET : 1;
    pastille(c, p.x, p.y, p.r, p.n, v && f < 1 ? (v.juste ? 'juste' : 'erreur') : v?.juste && !reste ? 'eteint' : 'libre', f < 1 ? f : 0) }
  const i = Math.min(ordre.length - 1, Math.floor(u / pas)), q = P.find(p => p.n === ordre[i]), z = P.find(p => p.n === ordre[Math.max(0, i - 1)]), f = lisse((u - i * pas) / (0.6 * pas));
  const app = Math.max(0, 1 - Math.abs(u - (i + 0.7) * pas) / 0.15);
  if (u < ordre.length * pas) doigt(c, z.x + (q.x - z.x) * f + 5, z.y + (q.y - z.y) * f + 7, app);
  return { attendu, u };
}
const DEUX = [[3, 1, 6, 4], [5, 2, 7]];
function legende(c, l, h, txt, coul = C.clair) { c.fillStyle = coul; c.font = `600 ${Math.round(l * 0.06)}px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, l / 2, h * 0.9) }
// Les 3 cartes du tutoriel (fiche §6), illustrées par variante(200 + k).
export const TUTORIEL = [
  { titre: 'Suis l’ordre', texte: 'Touche 1, puis 2, puis 3… sur toutes les roues.' },
  { titre: 'Garde le fil', texte: 'Plus loin, les roues tournent et les nombres ne s’éteignent plus. Le compteur donne le prochain.' },
  { titre: 'Marque des points', texte: 'Chaque nombre juste rapporte. Une erreur retire la valeur d’un nombre, ou une vie en Remontoir.' }
];
// Cartes de la maquette : 0 à 6 animations, 100 à 103 états, 200 à 202 tutoriel.
export function variante(c, l, h, k, t) {
  const nus = P => P.forEach(p => pastille(c, p.x, p.y, p.r, p.n));
  if (k === 0) {   // suite finie : le mécanisme sort par la gauche, le suivant arrive
    const f = lisse((t % 3 - 1.2) / 0.6);
    for (const [d, nums] of [[-f * l, DEUX], [(1 - f) * l, [[2, 7, 1, 5], [4, 6, 3]]]]) { c.save(); c.translate(d, 0); nus(paire(c, l, h, t * 8, nums)); c.restore() }
  } else if (k === 1) {   // demi-tour sans annonce, toutes les 2 s
    const p = t % 4; nus(paire(c, l, h, (p < 2 ? p : 4 - p) * l * 0.11, DEUX));
  } else if (k === 2) {   // changement de niveau
    const u = t % 4 - 1, p = passage(Math.max(0, u));
    c.save(); c.translate(p.dx * l, 0); nus(paire(c, l, h, t * 8 + p.course * 0.6, p.nouveau ? [[2, 7, 1, 5], [4, 6, 3]] : DEUX)); c.restore();
    if (p.plaque != null && p.plaque < 1) plaque(c, l, h, 5, 4, p.plaque);
  } else if (k >= 3 && k <= 6) {   // 1re, 2e et 3e vie perdue, puis la minute écoulée
    const n = k === 6 ? 1 : k - 2, T = VIE(n) + 2, u = t % T - 1.2, actif = u >= 0 && u < VIE(n), e = u >= 0 && (actif || n > 2) ? choc(n, u) : null;
    c.save(); if (e) c.translate(e.x * 0.6, e.y * 0.6);
    const P = paire(c, l, h, Math.min(u, 0) * 10 + (e ? e.dents : 0), DEUX, 0.27, 0.21, e || { casse: u < 0 ? n - 1 : n });
    for (const p of P) { const x = k !== 6 && p.n === 6 && u >= 0 && u < EFFET; pastille(c, p.x, p.y, p.r, p.n, x ? 'erreur' : 'libre', x ? u / EFFET : 0) }
    c.restore();
    if (actif) viePerdue(c, l, h, n, u, k === 6);
  } else if (k >= 100 && k < 104) {
    const q = l * 0.13, f = Math.min(1, (t % 1.2) / 0.6), e = ['libre', 'eteint', 'juste', 'erreur'][k - 100];
    roue(c, l / 2, h * 0.82, l * 0.42, 24, t * 0.1, true);
    const c0 = c.globalAlpha; c.save(); c.translate(l / 2, h * 0.5); const z = q / 25; c.scale(z, z); pastille(c, 0, 0, 26.5, 14, e, k > 101 ? f : 0); c.restore(); c.globalAlpha = c0;
  } else if (k === 200) demo(c, l, h, t, { nums: DEUX, ordre: [1, 2, 3, 4] });
  else if (k === 201) { const r = demo(c, l, h * 1.12, t, { nums: DEUX, ordre: [1, 2, 3, 4], reste: true, vitesse: 7 }); c.save(); c.translate(l / 2, 0); c.scale(0.7, 0.7); compteur(c, 0, { prochain: Math.min(7, r.attendu), total: 7 }); c.restore() }
  else if (k === 202) { const r = demo(c, l, h * 0.92, t, { nums: DEUX, ordre: [1, 2, 6, 3], pas: 1.1 }); const faux = r.u > 3 * 1.1 - 0.33 && r.u < 3 * 1.1 + 0.6; if (faux) legende(c, l, h, '✕ c’était 3', C.err) }
}
// Vignette de la tuile du hub (≈ 102 × 84) : deux roues, le doigt touche 1, 2, 3 ; boucle de 3 s.
export function vignette(c, l, h, t, avecFond = true) {
  if (avecFond) fond(c, l, h);
  const u = t % 3, P = paire(c, l, h, Math.sin(t * 2 * Math.PI / 3) * 4, [[1, 3], [2]], 0.25, 0.18);
  for (const p of P) { const d = u - (p.n - 1) * 0.75 - 0.3; pastille(c, p.x, p.y, 11.5, p.n, d < 0 || u > 2.75 ? 'libre' : d < EFFET ? 'juste' : 'eteint', d < 0 ? 0 : Math.min(0.95, d / EFFET)) }
}
// Décor de l'accueil et des menus : le mécanisme tourne lentement, plus large que l'écran.
export function decor(c, l, h, m, t) {
  fond(c, l, h);
  const k = Math.max(1.15, h / 620 * 360 / l);
  c.save(); c.translate(l / 2, h / 2); c.scale(k, k); c.translate(-l / 2, -h / 2 - 20);
  meca(c, l, h, m, { a: t * 9, t, trouves: new Set(), reste: true }); c.restore();
}
