// Tir forain (ex-Chasseur, ex-Taupes) — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, plus tard, par jeu.js.
// Décor : le stand de tir forain, le soir (fiche §2). Cibles en bois peintes : canard ou lapin, qui sortent de dos et pivotent.

import { hasard } from '../../app/commun/hasard.js';

export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };
export const MONTEE = 0.12, DESCENTE = 0.12, PIVOT = 0.1;   // s : montée, descente, demi-tour d'une cible

// Grille des fentes selon leur nombre (fiche §3) : colonnes × rangées.
export const GRILLES = { 9: [3, 3], 12: [3, 4], 16: [4, 4] };
const BOIS = '#8a5a36', BOIS_F = '#5a3a22', CREME = '#f6e7c8', ROUGE = '#d23b3b', TRAIT = '#2a160c', OURS = '#6b3b22';   // ours chocolat, plus sombre que le bois du dos

// ---------- Géométrie : rangées de rails sous l'enseigne ----------
// cote : place réservée de chaque côté du plateau (Carton plein : les deux jauges verticales)
export function geometrie(l, h, trous, cote = 0) {
  const [col, lig] = GRILLES[trous] || GRILLES[9], marge = 12, haut = Math.min(Math.max(190, h * 0.25), h * 0.4);
  const cel = Math.max(4, Math.min((l - 2 * (marge + cote)) / col, (h - haut - marge * 2) / lig));
  const W = cel * col, H = cel * lig, ox = (l - W) / 2, oy = haut + Math.max(0, (h - haut - marge - H) * 0.6);
  const centres = [];
  for (let r = 0; r < lig; r++) for (let q = 0; q < col; q++) centres.push([ox + (q + 0.5) * cel, oy + (r + 0.86) * cel]);
  return { l, h, col, lig, cel, ox, oy, W, H, haut, centres, R: cel * 0.33, rx: cel * 0.3, ry: cel * 0.1 };
}

// La fente la plus proche du doigt (aucune zone morte), ou -1 hors du plateau.
export function trouSous(G, x, y) {
  if (x < G.ox - G.cel * 0.2 || x > G.ox + G.W + G.cel * 0.2 || y < G.oy - G.cel * 0.2 || y > G.oy + G.H + G.cel * 0.2) return -1;
  let best = -1, d = 1e9;
  G.centres.forEach(([cx, cy], i) => { const e = (x - cx) ** 2 + ((y - (cy - G.R * 1.6)) * 1.1) ** 2; if (e < d) { d = e; best = i } });
  return best;
}

// ---------- Fond fixe : mur de velours, auvent rayé, rails (peint une fois par taille) ----------
export function peindreStand(G, dpr) {
  const f = document.createElement('canvas'); f.width = Math.ceil(G.l * dpr); f.height = Math.ceil(G.h * dpr);
  const c = f.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { l, h } = G;
  // mur de velours à plis
  c.fillStyle = '#3a1430'; c.fillRect(0, 0, l, h);
  for (let x = 0; x < l; x += 26) {
    const g = c.createLinearGradient(x, 0, x + 26, 0);
    g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.5, 'rgba(255,120,170,.07)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = g; c.fillRect(x, 0, 26, h);
  }
  // auvent rayé à festons
  const ha = 30, n = Math.ceil(l / 28);
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? CREME : ROUGE; c.fillRect(i * 28, 0, 28, ha);
    c.beginPath(); c.arc(i * 28 + 14, ha, 14, 0, Math.PI); c.fill();
  }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, ha + 14, l, 4);
  // rails : une planche par rangée, fente sombre au-dessus
  for (let r = 0; r < G.lig; r++) {
    const y = G.oy + (r + 0.86) * G.cel;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(G.ox - 8, y - 3, G.W + 16, 6);
  }
  // comptoir en bas
  const yc = h - 16; c.fillStyle = BOIS_F; c.fillRect(0, yc - 4, l, 4); c.fillStyle = BOIS; c.fillRect(0, yc, l, 16);
  return f;
}

// Planche avant d'une rangée : cache le pied des cibles.
export function rail(c, G, r) {
  const y = G.oy + (r + 0.86) * G.cel, e = G.cel * 0.16;
  c.fillStyle = BOIS; c.fillRect(G.ox - 8, y, G.W + 16, e);
  c.fillStyle = BOIS_F; c.fillRect(G.ox - 8, y + e - 3, G.W + 16, 3);
  c.fillStyle = 'rgba(255,220,180,.18)'; c.fillRect(G.ox - 8, y, G.W + 16, 2);
  c.fillStyle = '#c9a25a';
  for (let q = 0; q < G.col; q++) { c.beginPath(); c.arc(G.ox + (q + 0.5) * G.cel, y + e / 2, 2.2, 0, 7); c.fill() }
}

// Guirlande d'ampoules sous l'auvent ; elles clignotent doucement. nuit : 0 à 1 (Survie : la fête s'allume).
export function guirlande(c, l, t, nuit = 0) {
  const y0 = 50, n = Math.max(6, Math.round(l / 34));
  c.strokeStyle = '#1a0c10'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i <= n; i++) { const x = i / n * l, y = y0 + Math.sin(i / n * Math.PI * 3) * 4; i ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke();
  for (let i = 0; i <= n; i++) {
    const x = i / n * l, y = y0 + Math.sin(i / n * Math.PI * 3) * 4 + 5, a = 0.65 + 0.35 * Math.sin(t * 3 + i * 1.7);
    const g = c.createRadialGradient(x, y, 0, x, y, 12 + nuit * 6); g.addColorStop(0, `rgba(255,214,120,${(0.35 * a + nuit * 0.2).toFixed(2)})`); g.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = g; c.fillRect(x - 18, y - 18, 36, 36);
    c.fillStyle = `rgba(255,${200 + Math.round(30 * a)},120,1)`; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill();
  }
}

// Voile du soir qui tombe (Survie) : 0 = début de soirée, 1 = tard.
export function voileNuit(c, l, h, nuit) {
  if (nuit <= 0) return;
  c.fillStyle = `rgba(10,4,20,${(nuit * 0.35).toFixed(3)})`; c.fillRect(0, 0, l, h);
}

// ---------- Les cibles ----------
// b : { face: 'dos' | 'canard' | 'lapin' | 'loup' | 'ours', vers (face d'arrivée pendant un demi-tour), tour (0 à 1), sortie (0 à 1),
//       tombe (0 à 1 : renversée en arrière), sursaut (0 à 1) }
export function cible(c, x, y, G, b) {
  const R = G.R, pied = R * 0.75, tot = R * 2 + pied + R * 0.9;
  const cy = y - pied - R + (1 - lisse(b.sortie)) * tot;
  c.save();
  c.beginPath(); c.rect(x - G.cel / 2, y - G.cel * 2, G.cel, G.cel * 2); c.clip();   // rien sous le rail
  const dx = b.sursaut ? Math.sin(b.sursaut * 40) * R * 0.18 * (1 - b.sursaut) : 0;
  c.translate(x + dx, 0);
  // renversée : la plaque bascule en arrière autour du pied
  const tb = b.tombe || 0;
  c.fillStyle = BOIS_F; c.fillRect(-R * 0.09, cy + R * 0.8, R * 0.18, pied + R * 0.3);   // pied
  c.translate(0, cy + R); c.scale(1, 1 - tb * 0.85); c.translate(0, -R);
  let face = b.face, sx = 1;
  if (b.vers && b.tour > 0) { sx = Math.abs(Math.cos(b.tour * Math.PI)); if (b.tour >= 0.5) face = b.vers }
  c.scale(Math.max(0.04, sx), 1);
  plaque(c, R, face);
  c.restore();
}

// Une plaque : de dos (bois nu, la même pour toutes) ou peinte.
export function plaque(c, R, face) {
  if (face === 'dos') {
    c.fillStyle = '#a0703f'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(70,40,20,.45)'; c.lineWidth = 1.2;
    for (const k of [0.35, 0.6, 0.82]) { c.beginPath(); c.ellipse(R * 0.08, R * 0.05, R * k, R * k * 0.86, 0.3, 0, 7); c.stroke() }
    c.strokeStyle = TRAIT; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
    c.fillStyle = '#c9a25a'; c.beginPath(); c.arc(0, 0, R * 0.1, 0, 7); c.fill();
    return;
  }
  if (face === 'lapin') {   // les oreilles dépassent de la plaque : silhouette reconnaissable
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * R * 0.34, -R * 1.05); c.rotate(s * 0.12);
      c.fillStyle = CREME; c.strokeStyle = TRAIT; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 0, R * 0.2, R * 0.62, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#f0a6bd'; c.beginPath(); c.ellipse(0, R * 0.06, R * 0.09, R * 0.42, 0, 0, 7); c.fill();
      c.restore();
    }
  }
  if (face === 'loup') {   // oreilles pointues qui dépassent : silhouette distincte du lapin
    for (const s of [-1, 1]) {
      c.fillStyle = '#6f7482'; c.strokeStyle = TRAIT; c.lineWidth = 2;
      c.beginPath(); c.moveTo(s * R * 0.22, -R * 0.82); c.lineTo(s * R * 0.62, -R * 1.32); c.lineTo(s * R * 0.74, -R * 0.6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#c9a0a8'; c.beginPath(); c.moveTo(s * R * 0.36, -R * 0.82); c.lineTo(s * R * 0.6, -R * 1.12); c.lineTo(s * R * 0.64, -R * 0.74); c.closePath(); c.fill();
    }
  }
  if (face === 'ours') {   // oreilles rondes qui dépassent : ni longues (lapin) ni pointues (loup)
    for (const s of [-1, 1]) {
      c.fillStyle = OURS; c.strokeStyle = TRAIT; c.lineWidth = 2;
      c.beginPath(); c.arc(s * R * 0.6, -R * 0.82, R * 0.3, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#d9a77a'; c.beginPath(); c.arc(s * R * 0.6, -R * 0.82, R * 0.15, 0, 7); c.fill();
    }
  }
  c.fillStyle = CREME; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  c.strokeStyle = ROUGE; c.lineWidth = R * 0.13; c.beginPath(); c.arc(0, 0, R * 0.9, 0, 7); c.stroke();
  c.strokeStyle = TRAIT; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  if (face === 'canard') {
    c.fillStyle = '#f2c230'; c.strokeStyle = TRAIT; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(-R * 0.08, R * 0.22, R * 0.5, R * 0.3, 0, 0, 7); c.fill(); c.stroke();   // corps
    c.beginPath(); c.moveTo(-R * 0.55, R * 0.12); c.lineTo(-R * 0.72, -R * 0.02); c.lineTo(-R * 0.5, R * 0.3); c.fill(); c.stroke();   // queue
    c.beginPath(); c.arc(R * 0.28, -R * 0.22, R * 0.25, 0, 7); c.fill(); c.stroke();   // tête
    c.fillStyle = '#e8743a'; c.beginPath(); c.moveTo(R * 0.48, -R * 0.26); c.lineTo(R * 0.74, -R * 0.18); c.lineTo(R * 0.48, -R * 0.1); c.fill(); c.stroke();
    c.fillStyle = TRAIT; c.beginPath(); c.arc(R * 0.32, -R * 0.28, R * 0.05, 0, 7); c.fill();
    c.strokeStyle = '#b8901c'; c.lineWidth = 1.4; c.beginPath(); c.arc(-R * 0.1, R * 0.2, R * 0.2, 0.2, Math.PI - 0.4); c.stroke();   // aile
  } else if (face === 'loup') {
    c.strokeStyle = TRAIT; c.lineWidth = 1.6;
    c.fillStyle = '#7d8290'; c.beginPath();   // tête, joues en pointe
    c.moveTo(-R * 0.55, -R * 0.35); c.lineTo(-R * 0.62, R * 0.15); c.lineTo(-R * 0.3, R * 0.5); c.lineTo(R * 0.3, R * 0.5); c.lineTo(R * 0.62, R * 0.15); c.lineTo(R * 0.55, -R * 0.35);
    c.quadraticCurveTo(0, -R * 0.62, -R * 0.55, -R * 0.35); c.fill(); c.stroke();
    c.fillStyle = '#d9d6de'; c.beginPath(); c.ellipse(0, R * 0.28, R * 0.24, R * 0.2, 0, 0, 7); c.fill();   // museau
    c.fillStyle = TRAIT; c.beginPath(); c.ellipse(0, R * 0.17, R * 0.09, R * 0.06, 0, 0, 7); c.fill();   // truffe
    for (const s of [-1, 1]) {   // yeux jaunes, sourcils froncés
      c.fillStyle = '#ffd34a'; c.beginPath(); c.ellipse(s * R * 0.22, -R * 0.08, R * 0.09, R * 0.06, 0, 0, 7); c.fill();
      c.fillStyle = TRAIT; c.beginPath(); c.arc(s * R * 0.22, -R * 0.08, R * 0.035, 0, 7); c.fill();
      c.strokeStyle = TRAIT; c.lineWidth = 2; c.beginPath(); c.moveTo(s * R * 0.36, -R * 0.24); c.lineTo(s * R * 0.1, -R * 0.14); c.stroke();
    }
    c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * R * 0.12, R * 0.38); c.lineTo(s * R * 0.06, R * 0.5); c.lineTo(s * R * 0.02, R * 0.38); c.fill() }   // crocs
  } else if (face === 'ours') {
    c.strokeStyle = TRAIT; c.lineWidth = 1.6;
    c.fillStyle = OURS; c.beginPath(); c.ellipse(0, R * 0.04, R * 0.62, R * 0.56, 0, 0, 7); c.fill(); c.stroke();   // grosse tête ronde, brune
    c.fillStyle = '#e0bb8c'; c.beginPath(); c.ellipse(0, R * 0.27, R * 0.3, R * 0.22, 0, 0, 7); c.fill(); c.stroke();   // museau clair
    c.fillStyle = TRAIT; c.beginPath(); c.ellipse(0, R * 0.17, R * 0.12, R * 0.08, 0, 0, 7); c.fill();   // truffe
    c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, R * 0.24); c.lineTo(0, R * 0.34); c.moveTo(-R * 0.1, R * 0.38); c.quadraticCurveTo(0, R * 0.44, R * 0.1, R * 0.38); c.stroke();
    for (const s of [-1, 1]) { c.fillStyle = TRAIT; c.beginPath(); c.arc(s * R * 0.24, -R * 0.08, R * 0.065, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s * R * 0.24 + R * 0.02, -R * 0.1, R * 0.022, 0, 7); c.fill() }   // petits yeux ronds
  } else if (face === 'lapin') {
    c.fillStyle = '#ece8f0'; c.strokeStyle = TRAIT; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, R * 0.05, R * 0.5, 0, 7); c.fill(); c.stroke();
    c.fillStyle = TRAIT; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * R * 0.19, -R * 0.05, R * 0.07, 0, 7); c.fill() }
    c.fillStyle = '#e77f9c'; c.beginPath(); c.moveTo(-R * 0.07, R * 0.12); c.lineTo(R * 0.07, R * 0.12); c.lineTo(0, R * 0.2); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-R * 0.06, R * 0.26, R * 0.12, R * 0.12); c.strokeStyle = '#8a8296'; c.lineWidth = 1; c.strokeRect(-R * 0.06, R * 0.26, R * 0.12, R * 0.12);
  }
}

// ---------- Effets (retours, REGLES.md §8) ----------
// Étoiles qui jaillissent d'une cible touchée ; k de 0 à 1.
export function etoiles(c, x, y, R, k) {
  if (k >= 1) return;
  c.save(); c.globalAlpha = 1 - k;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.45, d = R * (0.8 + k * 1.6);
    etoile(c, x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.2 * (1 - k * 0.5), '#ffd36b');
  }
  c.restore();
}
function etoile(c, x, y, r, coul) {
  c.fillStyle = coul; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) }
  c.fill();
}

// Éclats de bois qui retombent ; k de 0 à 1.
export function eclats(c, x, y, R, k) {
  if (k >= 1) return;
  const r = hasard(5);
  c.save(); c.globalAlpha = 1 - k;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (1.1 + r() * 0.8), v = R * (1 + r()), px = x + Math.cos(a) * v * k * 1.3, py = y + Math.sin(a) * v * k + k * k * R * 2.2;
    c.fillStyle = i % 2 ? '#c9925a' : '#a0703f'; c.save(); c.translate(px, py); c.rotate(k * 6 + i); c.fillRect(-R * 0.09, -R * 0.03, R * 0.18, R * 0.06); c.restore();
  }
  c.restore();
}

// Croix d'erreur (✕) dans un rond ; k de 0 à 1.
export function croix(c, x, y, s, coul, k) {
  if (k >= 1) return;
  const a = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4), z = s * (0.7 + 0.3 * lisse(k / 0.15));
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(10,8,20,.6)'; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill();
  c.strokeStyle = coul; c.lineWidth = Math.max(2.5, z * 0.22); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - z * 0.45, y - z * 0.45); c.lineTo(x + z * 0.45, y + z * 0.45); c.moveTo(x + z * 0.45, y - z * 0.45); c.lineTo(x - z * 0.45, y + z * 0.45); c.stroke();
  c.restore();
}

// Points qui montent (« +54 ») ; k de 0 à 1.
export function points(c, x, y, texte, coul, k, taille = 18, police = 'Fredoka') {
  if (k >= 1) return;
  c.save(); c.globalAlpha = 1 - k * k; c.fillStyle = coul; c.font = `700 ${taille}px ${police}, system-ui, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = 'rgba(20,10,30,.7)';
  c.strokeText(texte, x, y - k * 30); c.fillText(texte, x, y - k * 30); c.restore();
}

// ---------- Posters « Wanted » : un par animal, à place fixe (canard, lapin, loup ; puis l'ours, à droite, quand il arrive) ----------
// Un poster est affiché tant que son animal est visé ; sinon il est arraché et il ne reste que le clou.
export const ANIMAUX = ['canard', 'lapin', 'loup'];
export const ANIMAUX4 = [...ANIMAUX, 'ours'];   // Carton plein, à partir du palier où l'ours arrive
const NOMS = { canard: 'Canard', lapin: 'Lapin', loup: 'Loup', ours: 'Ours' };
export function zonePosters(l, n = 3) { const w = Math.min(92, (l - 16 - 8 * n) / n); return { w, h: w * 1.28, y: 62, gap: (l - n * w) / (n + 1) } }
export const placePoster = (l, a, liste = ANIMAUX) => { const Z = zonePosters(l, liste.length), n = liste.indexOf(a); return { x: Z.gap + n * (Z.w + Z.gap) + Z.w / 2, y: Z.y + 4, w: Z.w, h: Z.h } };
// etats : { canard: { on, k }, ... } ; k de 0 à 1 depuis le dernier changement (pose ou arrachage).
export function posters(c, l, etats, police = 'Fredoka', liste = ANIMAUX) {
  const Z = zonePosters(l, liste.length);
  liste.forEach((a, n) => {
    const x = Z.gap + n * (Z.w + Z.gap), cx = x + Z.w / 2, e = etats[a] || { on: false, k: 1 };
    c.fillStyle = '#c9a25a'; c.beginPath(); c.arc(cx, Z.y + 4, 3, 0, 7); c.fill();   // le clou, toujours là
    if (e.on) {
      const d = 1 - lisse(e.k / 0.6), sw = Math.sin(e.k * 18) * (1 - D1(e.k)) * 0.08;
      c.save(); c.translate(cx, Z.y + 4 - d * (Z.h + 70)); c.rotate(sw); poster(c, Z.w, Z.h, a, police); c.restore();
    } else {
      // bout de papier déchiré resté sous le clou
      c.fillStyle = '#e8d3a2'; c.beginPath(); c.moveTo(cx - 9, Z.y); c.lineTo(cx + 8, Z.y); c.lineTo(cx + 4, Z.y + 9); c.lineTo(cx - 1, Z.y + 6); c.lineTo(cx - 6, Z.y + 11); c.fill();
      c.fillStyle = '#c9a25a'; c.beginPath(); c.arc(cx, Z.y + 4, 3, 0, 7); c.fill();
      if (e.k < 1) {   // le poster arraché tombe en tournant
        c.save(); c.globalAlpha = 1 - e.k; c.translate(cx + e.k * 20, Z.y + 4 + e.k * e.k * Z.h * 1.6); c.rotate(e.k * 0.9); poster(c, Z.w, Z.h, a, police); c.restore();
      }
    }
  });
}
const D1 = k => cl(k / 0.9);
export function poster(c, w, h, a, police) {
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-w / 2 + 3, 3, w, h);
  c.fillStyle = '#f1ddb0'; c.fillRect(-w / 2, 0, w, h);
  c.strokeStyle = '#b08850'; c.lineWidth = 2; c.strokeRect(-w / 2 + 3, 3, w - 6, h - 6);
  c.fillStyle = '#4a2a14'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `700 ${Math.round(w * 0.2)}px ${police}, system-ui, sans-serif`; c.fillText('WANTED', 0, h * 0.13);
  c.save(); c.translate(0, h * 0.5 + (a === 'canard' ? 0 : h * 0.04)); plaque(c, w * 0.27, a); c.restore();
  c.font = `600 ${Math.round(w * 0.17)}px ${police}, system-ui, sans-serif`; c.fillText(NOMS[a], 0, h * 0.86);
  c.fillStyle = '#c9a25a'; c.beginPath(); c.arc(0, 4, 3, 0, 7); c.fill();
}

// ---------- Annonce d'un nouvel animal (l'ours, premier palier qui l'utilise) ----------
// Une affiche « Nouvelle cible » arrive en volant, se plaque au premier plan (secousse, poussière), reste lisible,
// puis s'envole jusqu'à sa place parmi les posters. k de 0 à 1 sur ANNONCE_OURS secondes ; dest = placePoster(...).
export const ANNONCE_OURS = 3.2;
export function annonceAnimal(c, l, h, k, a, dest, police = 'Fredoka') {
  if (k >= 1) return;
  const W = Math.min(l * 0.62, 260, h * 0.6 / 1.28), H = W * 1.28, cx = l / 2, cy = h * 0.46;
  const k1 = 0.16, k2 = 0.22, k3 = 0.72;   // arrivée, plaquage, lecture, envol
  const voile = k < k1 ? k / k1 : k < k3 ? 1 : 1 - (k - k3) / (1 - k3);
  c.save(); c.fillStyle = `rgba(8,4,16,${(0.55 * voile).toFixed(3)})`; c.fillRect(0, 0, l, h); c.restore();
  let x, y, z, r;
  if (k < k1) { const q = lisse(k / k1); x = -W * 0.6 + (cx + W * 0.6) * q; y = h + H * 0.6 - (h + H * 0.6 - cy) * q - Math.sin(q * Math.PI) * h * 0.12; z = 0.55 + 0.6 * q; r = -0.9 * (1 - q) + 0.06 }
  else if (k < k2) { const q = (k - k1) / (k2 - k1); x = cx; y = cy; z = 1.15 - 0.15 * lisse(q) + Math.sin(q * Math.PI * 3) * 0.03 * (1 - q); r = 0.06 * (1 - q) - 0.03 }   // plaqué : il s'écrase un peu
  else if (k < k3) { const q = (k - k2) / (k3 - k2); x = cx; y = cy; z = 1; r = -0.03 + Math.sin(q * Math.PI * 2) * 0.012 }
  else { const q = lisse((k - k3) / (1 - k3)), dz = dest.w / W; x = cx + (dest.x - cx) * q; y = cy - H / 2 + (dest.y - cy + H / 2) * q - Math.sin(q * Math.PI) * h * 0.16; z = 1 + (dz - 1) * q; r = -0.03 + Math.sin(q * Math.PI) * 0.5 }
  const sx = k >= k1 && k < k2 ? 1 + 0.06 * (1 - (k - k1) / (k2 - k1)) : 1;   // écrasement au contact
  if (k >= k1 && k < k2 + 0.12) {   // poussière aux quatre coins du plaquage
    const q = (k - k1) / (k2 + 0.12 - k1), rr = hasard(11);
    c.save(); c.globalAlpha = 1 - q; c.fillStyle = '#e8d3a2';
    for (let i = 0; i < 14; i++) { const a = rr() * 7, d = W * (0.5 + q * 0.5) * (0.8 + rr() * 0.4); c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 1.2, 3 + rr() * 4, 0, 7); c.fill() }
    c.restore();
  }
  c.save(); c.translate(x, k < k3 ? y - H / 2 : y); c.rotate(r); c.scale(z * sx, z / sx);
  poster(c, W, H, a, police);
  if (k < k3 + 0.08) {   // bandeau « Nouvelle cible », qui part avant l'envol
    c.globalAlpha = k < k3 ? 1 : 1 - (k - k3) / 0.08;
    c.save(); c.translate(0, H * 0.36); c.rotate(-0.22);
    c.fillStyle = ROUGE; c.fillRect(-W * 0.62, -W * 0.08, W * 1.24, W * 0.16);
    c.fillStyle = '#fff4dc'; c.font = `700 ${Math.round(W * 0.1)}px ${police}, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('NOUVELLE CIBLE !', 0, W * 0.005); c.restore();
  }
  c.restore();
}

// ---------- Jauges de lampions : deux colonnes verticales, une de chaque côté du stand (tous les niveaux) ----------
// Un lampion par part de cibles visées. En bas, les lampions allumés (cibles touchées) ; en haut, les lampions perdus
// (cibles ratées ou intrus touchés), gris et barrés : une colonne pleine à la fin = partie parfaite.
// st : { n lampions, lit (allumés, réel), lost (perdus, réel), seuil (Carton plein : lampions à allumer pour franchir le palier, sinon null),
//        alerte (une erreur de plus et le palier est perdu), t (s), plein (0..1 : fête du palier franchi ou de la partie parfaite, sinon null),
//        fx : [{ type: 'ok' | 'perdu' | 'vide', k: 0..1, i: lampion }] }. zone : { y0, y1 } facultatif.
// Couleurs : ambre ; vert dès que le seuil est atteint (palier gagné) ; rouge clignotant en alerte.
const LAMPE = '#ffd27a', VERT = '#7ee08a', ALERTE = '#ff6b5b';
export function jauges(c, G, st, zone) {
  const w = Math.max(10, Math.min(24, G.ox - 10)), y0 = zone?.y0 ?? G.oy - G.cel * 0.35, y1 = zone?.y1 ?? G.oy + G.H - G.cel * 0.1;
  for (const x of [G.ox / 2, G.l - G.ox / 2]) { c.save(); lampions(c, x, y0, y1, w, st); c.restore() }
}
function lampions(c, x, y0, y1, w, st) {
  const top = y0 + w * 0.9, step = (y1 - top) / st.n, r = Math.min(w * 0.42, step * 0.4);
  const lost = Math.min(st.n, st.lost), lit = Math.min(st.lit, st.n - lost), vert = st.seuil != null && lit >= st.seuil - 1e-6;
  const rouge = st.alerte && st.plein == null && Math.sin(st.t * 12) > -0.2, col = rouge ? ALERTE : vert ? VERT : LAMPE;
  c.strokeStyle = 'rgba(20,6,14,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, top - w * 0.2); c.lineTo(x, y1); c.stroke();
  for (let i = 0; i < st.n; i++) {
    const y = y1 - step * (i + 0.5), perdu = cl(lost - (st.n - 1 - i));
    let f = cl(lit - i);
    if (st.plein != null) f = (i + Math.floor(st.t * 12)) % 3 === 0 ? 1 : 0.6;
    c.fillStyle = '#2a1a10'; c.fillRect(x - r * 0.35, y - r * 1.25, r * 0.7, r * 0.45);   // douille
    c.fillStyle = 'rgba(255,255,255,.07)'; c.strokeStyle = '#6a3a58'; c.lineWidth = 1;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
    if (perdu > 0 && st.plein == null) {   // lampion perdu : verre gris, barré
      c.globalAlpha = perdu; c.fillStyle = '#4a4550'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = '#8a8494'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - r * 0.55, y - r * 0.55); c.lineTo(x + r * 0.55, y + r * 0.55); c.stroke(); c.globalAlpha = 1;
    } else if (f > 0) {
      const g = c.createRadialGradient(x, y, 0, x, y, r * 2.2);
      c.globalAlpha = f; g.addColorStop(0, col); g.addColorStop(0.45, col + '88'); g.addColorStop(1, col + '00');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.2, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, 7); c.fill(); c.globalAlpha = 1;
    }
  }
  if (st.seuil != null) {   // repère du seuil : deux crochets entre le dernier lampion à allumer et le suivant
    const y = y1 - step * st.seuil, e = w * 0.62;
    c.strokeStyle = vert ? VERT : '#f6e7c8'; c.lineWidth = 2;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * e, y - 4); c.lineTo(x + s * e, y); c.lineTo(x + s * (e - 5), y); c.stroke() }
  }
  for (const f of (st.fx || [])) {
    const y = y1 - step * (f.i + 0.5);
    c.globalAlpha = 1 - f.k;
    if (f.type === 'ok') { c.strokeStyle = '#fff6d8'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * (1.2 + 1.8 * f.k), 0, 7); c.stroke() }
    else if (f.type === 'perdu') { c.fillStyle = '#c9c2d2'; for (let q = 0; q < 4; q++) { c.beginPath(); c.arc(x + (q - 1.5) * r * 0.6, y + f.k * step * 2.5 + q * 3, 1.6, 0, 7); c.fill() } }
    else if (f.type === 'vide') { c.globalAlpha = 0.6 * (1 - f.k); c.fillStyle = ALERTE; c.beginPath(); c.roundRect(x - w * 0.7, y0, w * 1.4, y1 - y0, w * 0.5); c.fill() }
    c.globalAlpha = 1;
  }
  clocheJauge(c, x, y0 + w * 0.35, w * 0.32, st);
}
// Carte 3 du tutoriel : deux colonnes de 10 lampions de part et d'autre de la cible (repère à 7). u : temps dans le cycle de 3,2 s
// de la carte (canard touché à 1 s : un lampion s'allume ; loup touché sans poster à 2,5 s : deux lampions se perdent en haut).
export function lampionsCarte(c, cx, y0, y1, ecart, w, u, t) {
  const fx = [];
  if (u >= 1 && u < 1.6) fx.push({ type: 'ok', k: (u - 1) / 0.6, i: 5 });
  if (u >= 2.5 && u < 3.1) fx.push({ type: 'perdu', k: (u - 2.5) / 0.6, i: 8 });
  const st = { n: 10, lit: u >= 1 ? 6 : 5, lost: u >= 2.5 ? 2 : 0, seuil: 7, t, plein: null, fx };
  for (const x of [cx - ecart, cx + ecart]) { c.save(); lampions(c, x, y0, y1, w, st); c.restore() }
}
function clocheJauge(c, x, y, r, st) {   // petite cloche dorée en haut : elle sonne quand le palier est franchi (ou la partie parfaite)
  const a = st.plein != null ? Math.sin(st.t * 30) * 0.35 * (1 - st.plein) : 0;
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = '#e8b64a'; c.strokeStyle = TRAIT; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(-r, r * 0.8); c.quadraticCurveTo(-r * 0.9, -r, 0, -r); c.quadraticCurveTo(r * 0.9, -r, r, r * 0.8); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.arc(0, r * 0.95, r * 0.25, 0, 7); c.fill(); c.stroke();
  c.restore();
  if (st.plein != null) { c.save(); c.globalAlpha = 1 - st.plein; c.strokeStyle = LAMPE; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.5, d = r * (1.4 + st.plein * 2); c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); c.stroke() }
    c.restore() }
}

// ---------- Objet des vies : plusieurs motifs à choisir (carré de 24 × 24) ----------
// regle : 'evenodd' pour les motifs percés (bouchon, ticket), 'nonzero' sinon ; rot : inclinaison en degrés.
export const VIES = {
  plomb: { nom: 'Plomb', regle: 'nonzero', rot: 0, d: 'M12 2.5c3 0 5 2 5 5v1.6l-2.3 2.4 3.3 10H6l3.3-10L7 9.1V7.5c0-3 2-5 5-5z' },
  bouchon: { nom: 'Bouchon de liège', regle: 'evenodd', rot: -20, d: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.6l-1 15A1.5 1.5 0 0 1 15 21H9a1.5 1.5 0 0 1-1.5-1.4l-1-15A1.5 1.5 0 0 1 8 3z M11 7.2a1 1 0 1 0 0.01 0z M14 10.2a0.9 0.9 0 1 0 0.01 0z M10.4 13a0.9 0.9 0 1 0 0.01 0z M13.4 16.2a0.9 0.9 0 1 0 0.01 0z' },
  ticket: { nom: 'Ticket de manège', regle: 'evenodd', rot: -15, d: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M8.4 7.6h1.2v1.8H8.4z M8.4 11.1h1.2v1.8H8.4z M8.4 14.6h1.2v1.8H8.4z' },
  etoile: { nom: 'Étoile de shérif', regle: 'nonzero', rot: 0, d: 'M12.00 2.00 L14.60 7.50 L20.66 7.00 L17.20 12.00 L20.66 17.00 L14.60 16.50 L12.00 22.00 L9.40 16.50 L3.34 17.00 L6.80 12.00 L3.34 7.00 L9.40 7.50Z M13.70 2.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z M22.36 7.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z M22.36 17.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z M13.70 22.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z M5.04 17.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z M5.04 7.00a1.7 1.7 0 1 0 -3.4 0a1.7 1.7 0 1 0 3.4 0z' }
};
export const VIE = VIES.ticket;   // motif retenu : ticket de manège (15/12/2026)
export function vie(c, x, y, taille, coul, plein = true, contour = '#93a7c2', motif = 'ticket') {
  const m = VIES[motif] || VIES.plomb, p = new Path2D(m.d);
  c.save(); c.translate(x, y); c.scale(taille / 24, taille / 24);
  if (m.rot) { c.translate(12, 12); c.rotate(m.rot * Math.PI / 180); c.translate(-12, -12) }
  if (plein) { c.fillStyle = coul; c.fill(p, m.regle) } else { c.strokeStyle = contour; c.lineWidth = 1.6; c.stroke(p) }
  c.restore();
}
export const plomb = (c, x, y, taille, coul, plein, contour) => vie(c, x, y, taille, coul, plein, contour, 'plomb');

// ---------- Décor d'accueil (menus) : le stand, une cible sort de temps en temps et pivote ----------
// Vignette de la tuile du hub (REGLES.md §1) : dessinée dans une scène de 204 × 168 mise à l'échelle de la tuile.
// Une cible se dresse de dos, pivote sur le canard du poster, est touchée (bascule, éclats) puis redescend ; boucle de 2,4 s.
export function vignette(c, l, h, t, cache = {}) {
  const L = 204, H = 168, z = Math.min(l / L, h / H);
  c.save(); c.translate((l - L * z) / 2, (h - H * z) / 2); c.scale(z, z);
  if (!cache.G) { const cel = 84, cx = 132, yr = 156;
    cache.G = { l: L, h: H, cel, R: cel * 0.33, col: 1, lig: 1, ox: cx - cel / 2, oy: yr - 0.86 * cel, W: cel, H: cel, centres: [[cx, yr]] };
    cache.fond = peindreStand(cache.G, (c.getTransform().a || 1)) }
  const G = cache.G, [cx, cy] = G.centres[0], R = G.R;
  c.drawImage(cache.fond, 0, 0, L, H);
  const u = t % 2.4, monte = q => cl(q / MONTEE);
  let b = null;
  if (u < 0.45) b = { face: 'dos', vers: 'canard', tour: cl((u - 0.3) / PIVOT), sortie: monte(u) };
  else if (u < 1.15) b = { face: 'canard', sortie: 1 };
  else { const q = (u - 1.15) / 0.5; b = { face: 'canard', tombe: cl(q / 0.4), sortie: q < 0.5 ? 1 : 1 - lisse(cl((q - 0.5) / 0.5)) } }
  cible(c, cx, cy, G, b); rail(c, G, 0);
  if (u >= 1.15 && u < 1.85) { const e = (u - 1.15) / 0.7; eclats(c, cx, cy - R * 1.75, R, e); etoiles(c, cx, cy - R * 1.75, R, e) }
  guirlande(c, L, t);
  c.save(); c.translate(42, 50); poster(c, 54, 70, 'canard', 'Fredoka'); c.restore();   // le poster de la cible
  c.restore();
}

export function decor(c, l, h, t, cache = {}) {
  if (!cache.G || cache.G.l !== l || cache.G.h !== h) { cache.G = geometrie(l, h, 9); cache.fond = peindreStand(cache.G, c.getTransform().a || 1) }
  const G = cache.G; c.drawImage(cache.fond, 0, 0, l, h);
  const cycle = 2.4, n = Math.floor(t / cycle), k = (t % cycle) / cycle, r = hasard(n + 1), i = Math.floor(r() * 9), face = r() < 0.5 ? 'lapin' : 'canard';
  for (let row = 0; row < G.lig; row++) {
    for (let q = 0; q < G.col; q++) { const j = row * G.col + q, [x, y] = G.centres[j];
      if (j === i) cible(c, x, y, G, { face: 'dos', vers: face, tour: cl((k - 0.12) / 0.08), sortie: k < 0.08 ? k / 0.08 : k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1 }) }
    rail(c, G, row);
  }
  guirlande(c, l, t);
}
