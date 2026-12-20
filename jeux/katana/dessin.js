// Katana — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, plus tard, par jeu.js.
// Deux décors tirés au hasard (fiche §2) : forêt de bambous, mur de planches entaillé. Fruits en volume, bombe à mèche,
// lame, coupe en deux moitiés, jus, taches, explosion. Les dessins lourds (décor, corps des fruits) sont peints une fois
// dans des canvas hors écran (par taille et densité), puis recopiés à chaque image : 60 images/s sur un téléphone d'entrée de gamme.

import { hasard } from '../../app/commun/hasard.js';
import { rayonBase, TAILLE, SORTES as FRUITS } from './coeur.js';   // tailles et sortes : une seule source
export { rayonBase, TAILLE, FRUITS };

export const DECORS = ['bambous', 'planches'];
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };
const TAU = Math.PI * 2;

export const JUS = { pasteque: '#e8233f', orange: '#ff9a22', pomme: '#f4e4b4', citron: '#b6e04a', banane: '#f6e7a2' };

function toile(l, h, dpr) {
  const f = document.createElement('canvas'); f.width = Math.max(1, Math.ceil(l * dpr)); f.height = Math.max(1, Math.ceil(h * dpr));
  const c = f.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return [f, c];
}
function flou(c, px, fn) { const a = c.filter; c.filter = px > 0 ? `blur(${px}px)` : 'none'; fn(); c.filter = a || 'none' }

// =============================== Décors ===============================
const cacheDecor = new Map();
export function decor(nom, l, h, dpr) {
  const k = `${nom}|${Math.round(l)}|${Math.round(h)}|${dpr}`;
  if (!cacheDecor.has(k)) { if (cacheDecor.size > 6) cacheDecor.clear(); const [f, c] = toile(l, h, dpr); (nom === 'planches' ? planches : bambous)(c, l, h); cacheDecor.set(k, f) }
  return cacheDecor.get(k);
}

// ---------- Forêt de bambous : quatre plans de profondeur ----------
const PLANS = {
  loin: { c: ['#93a990', '#b9c9b0', '#d7e0c8', '#8aa088'], noeud: '#7e9478', clair: '#e4ead6' },
  milieu: { c: ['#3f6237', '#6d9654', '#a9c98a', '#33522c'], noeud: '#2c4a26', clair: '#b9d69a' },
  pres: { c: ['#1d3a17', '#4a7f2f', '#9ccc63', '#16300f'], noeud: '#13280e', clair: '#c4e690' },
  devant: { c: ['#0e1f0a', '#2c4d1d', '#5e8a3a', '#0a1607'], noeud: '#050c03', clair: '#6f9a48' }
};
function tige(c, rnd, x, w, pente, plan, h, segs = [110, 170], texture = true) {
  const P = PLANS[plan], haut = -20, bas = h + 20, g = c.createLinearGradient(x, 0, x + w + Math.abs(pente), 0);
  [[0, P.c[0]], [0.22, P.c[1]], [0.38, P.c[2]], [0.6, P.c[1]], [1, P.c[3]]].forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g; c.beginPath(); c.moveTo(x, bas); c.lineTo(x + w, bas); c.lineTo(x + pente + w * 0.92, haut); c.lineTo(x + pente + w * 0.08, haut); c.closePath(); c.fill();
  if (texture) {   // fibres verticales
    c.save(); c.clip(); c.lineWidth = 0.7;
    for (let i = 0; i < w * 0.9; i++) { const fx = x + rnd() * w; c.strokeStyle = rnd() < 0.5 ? 'rgba(10,30,5,.18)' : 'rgba(220,255,180,.10)';
      c.beginPath(); c.moveTo(fx, bas); c.lineTo(fx + pente, haut); c.stroke() }
    c.restore();
  }
  let y = bas - 20 - rnd() * 70;
  while (y > haut + 10) {
    const t = (bas - y) / (bas - haut), cx = x + pente * t, ww = w * (1 - 0.08 * t);
    c.fillStyle = P.noeud; c.globalAlpha = 0.28; rr(c, cx - 1, y - 9, ww + 2, 9, 3); c.fill(); c.globalAlpha = 1;
    rr(c, cx - 1.6, y - 2.2, ww + 3.2, 4.4, 2.2); c.fill();
    c.fillStyle = P.clair; c.globalAlpha = 0.75; rr(c, cx + ww * 0.15, y + 2.4, ww * 0.5, 1.6, 0.8); c.fill(); c.globalAlpha = 1;
    if ((plan === 'pres' || plan === 'milieu') && rnd() < 0.3) {   // gaine sèche
      const s = rnd() < 0.5 ? -1 : 1, bx = cx + (s > 0 ? ww : 0);
      c.fillStyle = 'rgba(168,146,92,.85)'; c.beginPath(); c.moveTo(bx, y - 1); c.quadraticCurveTo(bx + s * 7, y + 3, bx + s * 5, y + 13); c.quadraticCurveTo(bx + s * 2, y + 7, bx, y + 1); c.fill();
    }
    y -= segs[0] + rnd() * (segs[1] - segs[0]);
  }
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h) }
export function feuille(c, L, droop, couleur, nervure) {
  const wd = L * 0.15;
  c.fillStyle = couleur; c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(L * 0.25, -wd, L * 0.65, -wd * 0.9 + droop, L, droop * 1.6);
  c.bezierCurveTo(L * 0.62, wd * 0.7 + droop, L * 0.22, wd * 0.8, 0, 0); c.fill();
  if (nervure) { c.strokeStyle = nervure; c.lineWidth = 0.7; c.beginPath(); c.moveTo(1, 0); c.bezierCurveTo(L * 0.4, droop * 0.2, L * 0.75, droop * 0.8, L * 0.97, droop * 1.55); c.stroke() }
}
function bouquet(c, rnd, x, y, ech, plan, ang, n) {
  const fonce = plan === 'devant', L0 = 40 * ech, a0 = ang * Math.PI / 180;
  const tx = x + Math.cos(a0) * L0, ty = y + Math.sin(a0) * L0;
  c.strokeStyle = '#5a6a2a'; c.lineWidth = 1.4 * ech; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + tx) / 2, (y + ty) / 2 - 8 * ech, tx, ty); c.stroke();
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n, px = x + (tx - x) * t, py = y + (ty - y) * t - 8 * ech * Math.sin(t * Math.PI);
    const a = ang + (rnd() * 90 - 35) + (i % 2 ? 20 : -25), L = (34 + rnd() * 18) * ech, dr = (0.05 + rnd() * 0.17) * L;
    const g = c.createLinearGradient(0, 0, L, 0);
    if (fonce) { g.addColorStop(0, '#16340f'); g.addColorStop(1, '#2f5a20') } else { g.addColorStop(0, '#2f6a22'); g.addColorStop(0.6, '#5a9c38'); g.addColorStop(1, '#8cc25a') }
    c.save(); c.translate(px, py); c.rotate(a * Math.PI / 180); feuille(c, L, dr, g, fonce ? 'rgba(198,229,154,.15)' : 'rgba(198,229,154,.5)'); c.restore();
  }
}
function brume(c, l, y, hh, alpha, rnd) {
  for (let i = 0; i < 14; i++) {
    const x = rnd() * l, yy = y + rnd() * hh, rx = 80 + rnd() * 140, ry = 18 + rnd() * 30;
    const g = c.createRadialGradient(x, yy, 0, x, yy, rx); g.addColorStop(0, `rgba(244,246,228,${alpha})`); g.addColorStop(1, 'rgba(244,246,228,0)');
    c.save(); c.translate(x, yy); c.scale(1, ry / rx); c.translate(-x, -yy); c.fillStyle = g; c.beginPath(); c.arc(x, yy, rx, 0, TAU); c.fill(); c.restore();
  }
}
function bambous(c, l, h) {
  const rnd = hasard(11), sx = l / 390;
  let g = c.createLinearGradient(0, 0, 0, h);
  [[0, '#f3f1d8'], [0.3, '#cfdcbc'], [0.65, '#8eab8a'], [1, '#3a5238']].forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  g = c.createRadialGradient(l * 0.72, h * 0.05, 0, l * 0.72, h * 0.05, h * 0.7);
  g.addColorStop(0, 'rgba(255,251,226,.95)'); g.addColorStop(0.35, 'rgba(255,242,196,.35)'); g.addColorStop(1, 'rgba(255,242,196,0)');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  flou(c, 9, () => { for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(255,251,224,${(0.09 - i * 0.015).toFixed(3)})`; c.beginPath();
    c.moveTo((300 + i * 18) * sx, -20); c.lineTo((340 + i * 22) * sx, -20); c.lineTo((60 + i * 60) * sx, h); c.lineTo((10 + i * 55) * sx, h); c.fill() } });
  flou(c, 3, () => { c.globalAlpha = 0.85; for (const x of [8, 40, 66, 118, 150, 186, 232, 258, 300, 338, 372]) tige(c, rnd, x * sx, (6 + rnd() * 4) * sx, (rnd() * 12 - 6), 'loin', h, [110, 170], false); c.globalAlpha = 1 });
  flou(c, 3, () => { c.globalAlpha = 0.45; for (let i = 0; i < 6; i++) bouquet(c, rnd, rnd() * l, 60 + rnd() * h * 0.6, 0.7 * sx, 'loin', rnd() < 0.5 ? 150 + rnd() * 50 : -20 + rnd() * 50, 5); c.globalAlpha = 1 });
  brume(c, l, h * 0.42, h * 0.25, 0.55, rnd);
  flou(c, 1.1, () => { for (const x of [26, 84, 140, 202, 262, 318, 352]) tige(c, rnd, x * sx, (12 + rnd() * 5) * sx, rnd() * 20 - 10, 'milieu', h) });
  c.globalAlpha = 0.85; for (const [x, y, a] of [[40, 150, -15], [150, 260, 200], [270, 120, -10], [330, 380, 190], [96, 470, 10]]) bouquet(c, rnd, x * sx, y / 844 * h, 0.85 * sx, 'milieu', a, 6); c.globalAlpha = 1;
  brume(c, l, h * 0.62, h * 0.25, 0.4, rnd);
  for (const [x, w, p] of [[-10, 32, 6], [108, 26, -8], [226, 30, 10], [300, 24, -6], [366, 34, 4]]) tige(c, rnd, x * sx, w * sx, p, 'pres', h);
  for (const [x, y, a] of [[20, 210, -12], [134, 120, 205], [254, 300, -20], [324, 520, 195], [20, 600, -8]]) bouquet(c, rnd, x * sx, y / 844 * h, 1.05 * sx, 'pres', a, 7);
  g = c.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, 'rgba(38,56,32,0)'); g.addColorStop(0.35, 'rgba(31,46,24,.85)'); g.addColorStop(1, '#0c1408');
  c.fillStyle = g; c.fillRect(0, h * 0.72, l, h * 0.28);
  for (let i = 0; i < 120; i++) {   // feuilles mortes au sol
    const x = rnd() * l, y = h * 0.88 + rnd() * h * 0.13;
    c.fillStyle = ['#5a4a24', '#7a6430', '#3a3018', '#8c7a3a', '#2a2412', '#4a5a22'][Math.floor(rnd() * 6)]; c.globalAlpha = 0.5 + rnd() * 0.45;
    c.save(); c.translate(x, y); c.rotate((rnd() * 60 - 30) * Math.PI / 180); c.beginPath(); c.ellipse(0, 0, 5 + rnd() * 7, 1.2 + rnd() * 1.4, 0, 0, TAU); c.fill(); c.restore();
  }
  c.globalAlpha = 1;
  flou(c, 5, () => { tige(c, rnd, -28 * sx, 46 * sx, 4, 'devant', h, [150, 220], false); tige(c, rnd, l - 38 * sx, 58 * sx, -10, 'devant', h, [150, 220], false);
    bouquet(c, rnd, l - 10, h * 0.3, 1.6 * sx, 'devant', 170, 5); bouquet(c, rnd, 10, h * 0.83, 1.5 * sx, 'devant', -15, 4) });
  c.fillStyle = '#fffbe0';
  for (let i = 0; i < 40; i++) { c.globalAlpha = 0.3 + rnd() * 0.5; c.beginPath(); c.arc(l * 0.3 + rnd() * l * 0.7, 60 + rnd() * h * 0.55, 0.6 + rnd() * 1.2, 0, TAU); c.fill() }
  c.globalAlpha = 1;
}

// ---------- Mur de planches entaillé ----------
const TONS = ['#6a4126', '#5d3820', '#74482a', '#5a3620', '#6c4228', '#613b22'];
function planches(c, l, h) {
  const rnd = hasard(23), n = 6, pw = l / n;
  c.fillStyle = '#1a0d06'; c.fillRect(0, 0, l, h);
  for (let i = 0; i < n; i++) {
    const x = i * pw, w = pw - 2;
    c.save(); c.beginPath(); c.rect(x, 0, w, h); c.clip();
    c.fillStyle = TONS[i]; c.fillRect(x, 0, w, h);
    // nœuds de la planche : les veines les contournent
    const noeuds = Array.from({ length: [0, 1, 1, 2][Math.floor(rnd() * 4)] }, () => ({ x: x + 14 + rnd() * (w - 28), y: h * 0.15 + rnd() * h * 0.7, f: 6 + rnd() * 6 }));
    // veines : longues lignes ondulées, foncées et claires
    for (let k = 0; k < 46; k++) {
      const x0 = x + rnd() * w, a1 = rnd() * 3, a2 = rnd() * 2 + 1, ph = rnd() * TAU, ph2 = rnd() * TAU, fonce = rnd() < 0.62;
      c.strokeStyle = fonce ? `rgba(30,14,6,${(0.18 + rnd() * 0.3).toFixed(2)})` : `rgba(222,168,112,${(0.08 + rnd() * 0.14).toFixed(2)})`;
      c.lineWidth = 0.5 + rnd() * (fonce ? 1.6 : 1); c.beginPath();
      for (let y = -10; y <= h + 10; y += 8) {
        let xx = x0 + Math.sin(y / 160 + ph) * a1 + Math.sin(y / 47 + ph2) * a2 * 0.5;
        for (const q of noeuds) { const dy = (y - q.y) / (q.f * 3.2), dx = xx - q.x, e = Math.exp(-dy * dy) * q.f * 2.2 / (1 + Math.abs(dx) / 10); xx += Math.sign(dx || 1) * e }
        y === -10 ? c.moveTo(xx, y) : c.lineTo(xx, y);
      }
      c.stroke();
    }
    for (const q of noeuds) {
      for (let r = 4; r >= 0; r--) { c.strokeStyle = `rgba(42,21,8,${(0.55 - r * 0.08).toFixed(2)})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(q.x, q.y, 3 + r * 3.2 * q.f / 9, 6 + r * 9 * q.f / 9, 0, 0, TAU); c.stroke() }
      c.fillStyle = 'rgba(42,21,8,.85)'; c.beginPath(); c.ellipse(q.x, q.y, 4, 6, 0, 0, TAU); c.fill();
    }
    for (let k = 0; k < 260; k++) { c.fillStyle = rnd() < 0.7 ? 'rgba(20,10,4,.25)' : 'rgba(230,180,120,.12)'; c.fillRect(x + rnd() * w, rnd() * h, 0.8, 2 + rnd() * 6) }
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(192,138,88,.35)'); g.addColorStop(0.04, 'rgba(192,138,88,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = g; c.fillRect(x, 0, w, h);
    c.restore();
  }
  // traverses clouées
  for (const by of [h * 0.12, h * 0.84]) {
    const g = c.createLinearGradient(0, by, 0, by + 26); g.addColorStop(0, '#6e4428'); g.addColorStop(0.5, '#4d2e19'); g.addColorStop(1, '#2a170c');
    c.fillStyle = g; c.fillRect(0, by, l, 26);
    for (let k = 0; k < 160; k++) { c.fillStyle = 'rgba(20,10,4,.25)'; c.fillRect(rnd() * l, by + rnd() * 26, 3 + rnd() * 10, 0.8) }
    c.fillStyle = 'rgba(200,145,92,.4)'; c.fillRect(0, by, l, 1.5); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, by + 26, l, 6);
    for (let i = 0; i < n; i++) {
      const nx = i * pw + pw / 2, rh = 18 + rnd() * 22, rg = c.createLinearGradient(0, by + 16, 0, by + 16 + rh);
      rg.addColorStop(0, 'rgba(122,58,20,.55)'); rg.addColorStop(1, 'rgba(122,58,20,0)'); c.fillStyle = rg; c.fillRect(nx - 2, by + 16, 4, rh);
      c.fillStyle = '#2c2a28'; c.beginPath(); c.arc(nx, by + 13, 3.6, 0, TAU); c.fill(); c.fillStyle = '#8d8780'; c.beginPath(); c.arc(nx - 1, by + 12, 1.6, 0, TAU); c.fill();
    }
  }
  // taches de jus séchées
  tache(c, l * 0.67, h * 0.52, 18, 'rgba(122,18,34,.5)', rnd, true); tache(c, l * 0.18, h * 0.46, 15, 'rgba(162,86,14,.5)', rnd, true); tache(c, l * 0.49, h * 0.78, 10, 'rgba(106,138,22,.45)', rnd, false);
  // anciennes entailles de katana
  const E = [[14, 244, 308, 148, 16], [66, 160, 336, 330, 14], [34, 572, 360, 462, 18], [206, 596, 344, 694, 10], [26, 656, 124, 618, 8], [296, 396, 354, 292, 9]];
  E.forEach(([x1, y1, x2, y2, w], i) => entaille(c, x1 * l / 390, y1 / 844 * h, x2 * l / 390, y2 / 844 * h, w, hasard(100 + i), 1));
  // lampe : centre chaud, bords dans l'ombre
  const g = c.createRadialGradient(l / 2, h * 0.3, 0, l / 2, h * 0.3, h * 0.8);
  g.addColorStop(0, 'rgba(255,213,154,.42)'); g.addColorStop(0.45, 'rgba(255,192,112,.1)'); g.addColorStop(0.85, 'rgba(10,5,3,.55)'); g.addColorStop(1, 'rgba(5,2,1,.85)');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
}

// Entaille d'un coup de katana dans le bois : lèvres déchiquetées, bois clair, fibres, échardes, sciure. `a` : avancée de 0 à 1 (animation).
export function entaille(c, x1, y1, x2, y2, wmax, rnd, a = 1) {
  const n = 22, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, haut = [], bas = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * a, prof = Math.pow(Math.sin(Math.PI * i / n), 0.7), wv = wmax * prof * (0.8 + 0.4 * rnd()), cx = x1 + dx * t, cy = y1 + dy * t;
    haut.push([cx + nx * wv * 0.55 + rnd() * 1.6 - 0.8, cy + ny * wv * 0.55 + rnd() * 1.6 - 0.8]);
    bas.push([cx - nx * wv * 0.45 + rnd() * 1.6 - 0.8, cy - ny * wv * 0.45 + rnd() * 1.6 - 0.8]);
  }
  const trace = (pts, ferme) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (ferme) c.closePath() };
  const contour = haut.concat(bas.slice().reverse());
  c.save(); c.translate(1.5, 2.5); c.fillStyle = 'rgba(13,6,3,.6)'; trace(contour, true); c.fill(); c.restore();
  c.fillStyle = '#1a0b04'; trace(contour, true); c.fill();
  const mix = (k) => haut.map(([a1, b1], i) => [a1 * (1 - k) + bas[i][0] * k, b1 * (1 - k) + bas[i][1] * k]);
  const in1 = mix(0.18), in2 = mix(0.85);
  const g = c.createLinearGradient(x1 + nx * wmax * 0.4, y1 + ny * wmax * 0.4, x1 - nx * wmax * 0.4, y1 - ny * wmax * 0.4);
  g.addColorStop(0, '#9a6a3a'); g.addColorStop(0.35, '#e8c592'); g.addColorStop(0.75, '#f3dcb0'); g.addColorStop(1, '#c9975e');
  c.fillStyle = g; trace(in1.concat(in2.slice().reverse()), true); c.fill();
  for (let k = 1; k <= 5; k++) { c.strokeStyle = k % 2 ? 'rgba(184,133,80,.8)' : 'rgba(251,231,196,.8)'; c.lineWidth = 0.7;
    const m = in1.map(([a1, b1], i) => [a1 * (1 - k / 6) + in2[i][0] * k / 6, b1 * (1 - k / 6) + in2[i][1] * k / 6]); trace(m.slice(2, -2)) ; c.stroke() }
  c.strokeStyle = 'rgba(74,40,16,.85)'; c.lineWidth = 2.2; trace(in1.slice(1, -1)); c.stroke();
  c.fillStyle = '#d6ad78';
  for (let k = 0; k < 7; k++) {
    const i = 3 + Math.floor(rnd() * (n - 6)), dessus = rnd() < 0.5, [a1, b1] = (dessus ? haut : bas)[i], s = dessus ? 1 : -1, ll = 4 + rnd() * 7, d = rnd() * 2 - 1;
    c.beginPath(); c.moveTo(a1 - ux * 2, b1 - uy * 2); c.lineTo(a1 + nx * s * ll * 0.5 + ux * ll * d, b1 + ny * s * ll * 0.5 + uy * ll * d); c.lineTo(a1 + ux * 2, b1 + uy * 2); c.fill();
  }
  c.fillStyle = 'rgba(226,189,134,.8)';
  for (let k = 0; k < 6; k++) { const t = (0.2 + rnd() * 0.6) * a; c.beginPath(); c.arc(x1 + dx * t + rnd() * 12 - 6, y1 + dy * t + 4 + rnd() * 12, 0.6 + rnd() * 0.8, 0, TAU); c.fill() }
}

// Tache de jus : une flaque irrégulière, gouttes autour, coulure facultative
export function tache(c, x, y, r, couleur, rnd, coulure) {
  c.fillStyle = couleur; c.beginPath();
  for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, rr2 = r * (0.75 + rnd() * 0.45); i ? c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.85) : c.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.85) }
  c.fill();
  for (let i = 0; i < 7; i++) { const a = rnd() * TAU, d = r * (1.2 + rnd() * 1.1); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.08 + rnd() * 0.14), 0, TAU); c.fill() }
  if (coulure) { c.strokeStyle = couleur; c.lineCap = 'round'; c.lineWidth = r * 0.22; c.beginPath(); c.moveTo(x + r * 0.1, y + r * 0.5); c.quadraticCurveTo(x + r * 0.25, y + r * 2, x, y + r * (2.4 + rnd() * 1.5)); c.stroke() }
}

// =============================== Fruits ===============================
function radial(c, r, arr, cx = -0.36, cy = -0.32, rf = 1.5) {
  const g = c.createRadialGradient(r * cx, r * cy, 0, r * cx * 0.3, r * cy * 0.3, r * rf);
  arr.forEach(([o, col]) => g.addColorStop(o, col)); return g;
}
function points(c, rnd, r, n, couleur, rx = 1, ry = 1) {
  c.fillStyle = couleur;
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.95; c.beginPath(); c.arc(Math.cos(a) * d * rx, Math.sin(a) * d * ry, 0.4 + rnd() * 0.6, 0, TAU); c.fill() }
}
function reflet(c, x, y, rx, ry, a = 0.5) {
  const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.fillStyle = g; c.beginPath(); c.arc(x, y, rx, 0, TAU); c.fill(); c.restore();
}
const contourPomme = (c, r) => { const s = r / 24; c.beginPath(); c.moveTo(0, -17 * s);
  c.bezierCurveTo(10 * s, -26 * s, 28 * s, -22 * s, 29 * s, -2 * s); c.bezierCurveTo(30 * s, 16 * s, 18 * s, 28 * s, 8 * s, 27 * s);
  c.bezierCurveTo(4 * s, 27 * s, 2 * s, 25 * s, 0, 25 * s); c.bezierCurveTo(-2 * s, 25 * s, -4 * s, 27 * s, -8 * s, 27 * s);
  c.bezierCurveTo(-18 * s, 28 * s, -30 * s, 16 * s, -29 * s, -2 * s); c.bezierCurveTo(-28 * s, -22 * s, -10 * s, -26 * s, 0, -17 * s); c.closePath() };
const contourBanane = (c, r) => { const s = r / 30; c.beginPath(); c.moveTo(-34 * s, 4 * s);
  c.bezierCurveTo(-22 * s, 22 * s, 18 * s, 22 * s, 36 * s, -14 * s); c.bezierCurveTo(30 * s, -6 * s, 4 * s, 8 * s, -16 * s, 2 * s);
  c.bezierCurveTo(-24 * s, 0, -30 * s, -2 * s, -34 * s, 4 * s); c.closePath() };
export function contour(c, sorte, r) {
  if (sorte === 'pomme') contourPomme(c, r);
  else if (sorte === 'banane') contourBanane(c, r);
  else { c.beginPath(); c.ellipse(0, 0, r * (sorte === 'pasteque' ? 1.12 : sorte === 'citron' ? 1.08 : 1), r, 0, 0, TAU) }
}
// Corps d'un fruit entier, centré sur (0, 0)
export function corps(c, sorte, r) {
  const rnd = hasard(FRUITS.indexOf(sorte) * 31 + 7);
  c.save();
  if (sorte === 'orange') {
    contour(c, sorte, r); c.fillStyle = radial(c, r, [[0, '#ffd59a'], [0.3, '#f9a23a'], [0.75, '#d4680c'], [1, '#8f3f05']]); c.fill();
    c.save(); contour(c, sorte, r); c.clip(); points(c, rnd, r, 90, 'rgba(120,50,5,.28)'); points(c, rnd, r, 40, 'rgba(255,230,180,.25)'); c.restore();
    reflet(c, -r * 0.35, -r * 0.4, r * 0.35, r * 0.22, 0.55);
    c.fillStyle = '#6b5a1c'; c.beginPath(); c.arc(0, -r + 2, 2.4, 0, TAU); c.fill();
    c.save(); c.translate(1, -r); c.rotate(-0.5); feuille(c, r * 0.95, r * 0.05, '#3f7d23', 'rgba(156,204,106,.8)'); c.restore();
  } else if (sorte === 'citron') {
    contour(c, sorte, r); c.fillStyle = radial(c, r, [[0, '#e6ffb0'], [0.3, '#9fd84c'], [0.75, '#5b9a1e'], [1, '#2f5a0c']]); c.fill();
    c.save(); contour(c, sorte, r); c.clip(); points(c, rnd, r, 80, 'rgba(30,60,5,.25)', 1.08); c.restore();
    c.fillStyle = '#4d7d16'; c.beginPath(); c.ellipse(r * 1.1, -1, 4, 2.6, 0.2, 0, TAU); c.fill();
    reflet(c, -r * 0.35, -r * 0.42, r * 0.38, r * 0.2, 0.5);
  } else if (sorte === 'pomme') {
    contour(c, sorte, r); c.fillStyle = radial(c, r, [[0, '#ff8a7a'], [0.25, '#e5293d'], [0.7, '#a8102a'], [1, '#5c0716']], -0.34, -0.3, 1.6); c.fill();
    c.save(); contour(c, sorte, r); c.clip(); c.strokeStyle = 'rgba(255,211,107,.18)'; c.lineWidth = 1;
    for (let i = 0; i < 9; i++) { const x = (i - 4) * r * 0.2; c.beginPath(); c.moveTo(x * 0.6, -r * 0.5); c.quadraticCurveTo(x * 1.05, 0, x * 0.7, r); c.stroke() }
    c.restore();
    reflet(c, -r * 0.48, -r * 0.3, r * 0.3, r * 0.42, 0.5);
    c.strokeStyle = '#4a2c12'; c.lineWidth = 3 * r / 24; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -r * 0.68); c.quadraticCurveTo(0, -r * 1.1, r * 0.26, -r * 1.33); c.stroke();
    c.save(); c.translate(r * 0.17, -r * 1.17); c.rotate(-0.35); feuille(c, r * 0.95, -r * 0.05, '#4f8f2a', 'rgba(183,224,122,.8)'); c.restore();
  } else if (sorte === 'pasteque') {
    contour(c, sorte, r); c.fillStyle = radial(c, r, [[0, '#7cc46a'], [0.45, '#2f7a32'], [1, '#123d16']]); c.fill();
    c.save(); contour(c, sorte, r); c.clip(); c.strokeStyle = 'rgba(15,58,20,.85)'; c.lineWidth = r * 0.14; c.lineJoin = 'round';
    for (let i = -4; i <= 4; i++) { c.beginPath(); for (let k = 0; k <= 8; k++) { const t = -1 + k / 4, y = t * r, x = i * r * 1.12 / 4.4 * Math.sqrt(Math.max(0, 1 - t * t)) + rnd() * 4.4 - 2.2; k ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke() }
    points(c, rnd, r, 70, 'rgba(200,240,180,.15)', 1.12); c.restore();
    reflet(c, -r * 0.4, -r * 0.45, r * 0.4, r * 0.2, 0.4);
    c.fillStyle = '#6b5a1c'; c.beginPath(); c.arc(r * 0.02, -r + 2, 2.2, 0, TAU); c.fill();
  } else if (sorte === 'banane') {
    contour(c, sorte, r); const g = c.createLinearGradient(0, -r * 0.6, 0, r * 0.7); g.addColorStop(0, '#fff0a0'); g.addColorStop(0.5, '#f4cf36'); g.addColorStop(1, '#b98a10'); c.fillStyle = g; c.fill();
    const s = r / 30; c.strokeStyle = 'rgba(168,122,12,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-30 * s, 4 * s); c.bezierCurveTo(-16 * s, 14 * s, 14 * s, 12 * s, 32 * s, -10 * s); c.stroke();
    c.fillStyle = '#4a3412'; c.beginPath(); c.moveTo(36 * s, -14 * s); c.lineTo(41 * s, -20 * s); c.lineTo(43 * s, -18 * s); c.lineTo(39 * s, -12 * s); c.fill();
    c.fillStyle = '#3a2a10'; c.beginPath(); c.arc(-35 * s, 5 * s, 2.4 * s, 0, TAU); c.fill();
    reflet(c, 2 * s, 10 * s, 14 * s, 2.5 * s, 0.45);
  }
  c.restore();
}
// Face coupée, vue un peu de dessus : une ellipse le long de la coupe (axe x), largeur `lw`
export function face(c, sorte, lw, r, rnd) {
  const ry = r * 0.3;
  const el = (k, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, lw * k, ry * k, 0, 0, TAU); c.fill() };
  if (sorte === 'pasteque') {
    el(1, '#2c6b2e'); el(0.93, '#e3f5c4'); el(0.86, '#f03a52');
    const g = c.createRadialGradient(0, 0, 0, 0, 0, lw * 0.86); g.addColorStop(0, 'rgba(255,140,150,.6)'); g.addColorStop(1, 'rgba(255,140,150,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, lw * 0.86, ry * 0.86, 0, 0, TAU); c.fill();
    c.fillStyle = '#1a0c0c'; for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = 0.35 + rnd() * 0.4; c.beginPath(); c.ellipse(Math.cos(a) * lw * d, Math.sin(a) * ry * d, 2.6, 1.4, a, 0, TAU); c.fill() }
  } else if (sorte === 'orange' || sorte === 'citron') {
    const peau = sorte === 'orange' ? '#f2921f' : '#5b9a1e', chair = sorte === 'orange' ? '#ffb84d' : '#d8f08a';
    el(1, peau); el(0.92, '#fff3d6'); el(0.85, chair);
    c.strokeStyle = '#fff3d6'; c.lineWidth = 1.2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * lw * 0.85, Math.sin(a) * ry * 0.85); c.stroke() }
    el(0.12, '#fff3d6');
  } else if (sorte === 'pomme') {
    el(1, '#b5162c'); el(0.94, '#f6e9c8');
    c.fillStyle = '#e2cf9e'; c.beginPath(); c.ellipse(0, 0, lw * 0.3, ry * 0.4, 0, 0, TAU); c.fill();
    c.fillStyle = '#4a2c12'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * lw * 0.12, 0, 2.6, 1.4, 0, 0, TAU); c.fill() }
  } else { el(1, '#e0b52a'); el(0.85, '#f8eecb'); c.fillStyle = 'rgba(160,130,60,.5)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc((i - 1) * 2.5, 0, 0.9, 0, TAU); c.fill() } }
}

// Sprites (canvas hors écran) : fruit entier, et ses deux moitiés (coupe horizontale dans le repère du sprite)
const sprites = new Map();
export function sprite(sorte, r, dpr, partie = 'entier') {
  const k = `${sorte}|${Math.round(r * 2)}|${dpr}|${partie}`;
  if (sprites.has(k)) return sprites.get(k);
  const T = r * 3.2, [f, c] = toile(T, T, dpr);
  c.translate(T / 2, T / 2);
  if (partie === 'entier') {
    const g = c.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.45); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.45, 0, TAU); c.fill(); corps(c, sorte, r);
  }
  else {
    const haut = partie === 'haut', lw = sorte === 'banane' ? r * 0.42 : r * (sorte === 'pasteque' ? 1.1 : 1);
    c.save(); c.beginPath(); haut ? c.rect(-T, -T, 2 * T, T) : c.rect(-T, 0, 2 * T, T); c.clip(); corps(c, sorte, r); c.restore();
    if (sorte === 'banane') { c.translate(r * 0.1, r * 0.1) }
    face(c, sorte, lw, r, hasard(r * 3 + (haut ? 1 : 2)));
  }
  sprites.set(k, f); return f;
}
// Fruit entier (l'ombre est sous le sprite : un halo sombre peint une fois, sans flou à chaque image)
export function fruit(c, sorte, x, y, r, ang, dpr) {
  const f = sprite(sorte, r, dpr), T = r * 3.2;
  c.save(); c.translate(x, y); c.rotate(ang); c.drawImage(f, -T / 2, -T / 2, T, T); c.restore();
}
// Moitié de fruit : `cote` 'haut' ou 'bas', tournée de `ang` (angle de la coupe + rotation propre)
export function moitie(c, sorte, x, y, r, ang, cote, dpr, alpha = 1) {
  const f = sprite(sorte, r, dpr, cote), T = r * 3.2;
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(ang); c.drawImage(f, -T / 2, -T / 2, T, T); c.restore();
}

// =============================== Bombe ===============================
export function bombe(c, x, y, r, ang, t, dpr, alerte = 0) {
  const k = `bombe|${Math.round(r * 2)}|${dpr}`, T = r * 3.2;
  if (!sprites.has(k)) {
    const [f, b] = toile(T, T, dpr); b.translate(T / 2, T / 2);
    b.beginPath(); b.arc(0, 0, r, 0, TAU); b.fillStyle = radial(b, r, [[0, '#7d8496'], [0.22, '#3a3f4c'], [0.65, '#16181e'], [1, '#050507']], -0.34, -0.3, 1.5); b.fill();
    b.strokeStyle = 'rgba(154,163,181,.18)'; b.lineWidth = 2; b.beginPath(); b.arc(0, 0, r - 2, 0.3, Math.PI - 0.3); b.stroke();
    reflet(b, -r * 0.38, -r * 0.42, r * 0.3, r * 0.16, 0.65); b.fillStyle = 'rgba(255,255,255,.9)'; b.beginPath(); b.arc(-r * 0.42, -r * 0.48, 1.8, 0, TAU); b.fill();
    const g = b.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#3b3e46'); g.addColorStop(0.35, '#b9bcc4'); g.addColorStop(0.6, '#6d7079'); g.addColorStop(1, '#2a2c32');
    b.fillStyle = g; rr(b, -r * 0.32, -r - 6, r * 0.64, 9, 2); b.fill(); b.fillStyle = '#8d9099'; rr(b, -r * 0.36, -r - 7, r * 0.72, 3, 1.5); b.fill();
    b.lineCap = 'round'; b.strokeStyle = '#7a5a32'; b.lineWidth = 3.6; b.beginPath(); b.moveTo(0, -r - 7); b.bezierCurveTo(2, -r - 15, 8, -r - 19, 14, -r - 23); b.stroke();
    b.strokeStyle = '#d9b277'; b.lineWidth = 1.6; b.setLineDash([2.2, 2.2]); b.stroke(); b.setLineDash([]);
    sprites.set(k, f);
  }
  c.save(); c.translate(x, y); c.rotate(ang);
  if (alerte > 0) { c.strokeStyle = `rgba(255,90,60,${0.55 * alerte})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 5 + 3 * Math.sin(t * 18), 0, TAU); c.stroke() }
  c.drawImage(sprites.get(k), -T / 2, -T / 2, T, T);
  // étincelle de la mèche (vivante)
  const ex = 14, ey = -r - 24, fl = 0.75 + 0.25 * Math.sin(t * 40) * Math.sin(t * 23), R = 14 * fl;
  const g = c.createRadialGradient(ex, ey, 0, ex, ey, R); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,242,160,.95)'); g.addColorStop(0.6, 'rgba(255,176,46,.55)'); g.addColorStop(1, 'rgba(255,122,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(ex, ey, R, 0, TAU); c.fill();
  c.strokeStyle = '#ffd36b'; c.lineWidth = 1.3; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = (i * 1.7 + t * 11) % TAU, l1 = 6 + 6 * ((Math.sin(t * 30 + i * 2) + 1) / 2); c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(a) * l1, ey + Math.sin(a) * l1); c.stroke() }
  c.restore();
}

// =============================== Lame ===============================
// pts : [{ x, y, t }] (t en s), du plus ancien au plus récent ; `vie` : durée de la traînée
export function lame(c, pts, maintenant, couleur = '#ffffff', halo = 'rgba(230,255,208,.45)', vie = 0.15) {
  const p = pts.filter(q => maintenant - q.t < vie); if (p.length < 2) return;
  const bord = (larg) => {
    const g = [], d = [];
    p.forEach((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
      const w = larg * (i / (p.length - 1)) * (1 - (maintenant - q.t) / vie * 0.6);
      g.push([q.x - dy / n * w, q.y + dx / n * w]); d.push([q.x + dy / n * w, q.y - dx / n * w]);
    });
    c.beginPath(); g.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); d.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
  };
  c.save(); c.fillStyle = halo; c.shadowColor = halo; c.shadowBlur = 16; bord(9); c.fill(); c.restore();
  c.fillStyle = couleur; bord(3.4); c.fill();
  const q = p[p.length - 1]; c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, 2.2, 0, TAU); c.fill();
}

// =============================== Effets ===============================
// Goutte de jus étirée dans le sens de sa vitesse
export function goutte(c, x, y, vx, vy, r, couleur, alpha = 1) {
  const v = Math.hypot(vx, vy), a = Math.atan2(vy, vx), L = r * (1 + Math.min(2.5, v / 220));
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(a); c.fillStyle = couleur;
  c.beginPath(); c.moveTo(-L, 0); c.bezierCurveTo(-L * 0.4, -r, L * 0.6, -r, r, 0); c.bezierCurveTo(L * 0.6, r, -L * 0.4, r, -L, 0); c.fill(); c.restore();
}
// Explosion de bombe : éclair, anneau de souffle, fumée, éclats. `a` : avancée de 0 à 1 (≈ 0,8 s)
export function explosion(c, x, y, r, a, rnd) {
  const e = lisse(a);
  if (a < 0.25) { const g = c.createRadialGradient(x, y, 0, x, y, r * 5 * (0.4 + a * 3)); g.addColorStop(0, `rgba(255,250,220,${1 - a * 4})`); g.addColorStop(0.4, `rgba(255,170,60,${0.8 - a * 3})`); g.addColorStop(1, 'rgba(255,90,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 5, 0, TAU); c.fill() }
  c.strokeStyle = `rgba(255,220,160,${(1 - e) * 0.8})`; c.lineWidth = 4 * (1 - e) + 1; c.beginPath(); c.arc(x, y, r * (1 + e * 4), 0, TAU); c.stroke();
  for (let i = 0; i < 9; i++) { const ang = i / 9 * TAU + rnd() * 0.4, d = r * (0.5 + e * (1.5 + rnd() * 1.6)), rr2 = r * (0.5 + e * 0.9) * (0.7 + rnd() * 0.5);
    c.fillStyle = `rgba(${60 + rnd() * 30},${56 + rnd() * 20},${54},${(1 - e) * 0.55})`; c.beginPath(); c.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d - e * r, rr2, 0, TAU); c.fill() }
  c.fillStyle = `rgba(30,30,34,${1 - e})`;
  for (let i = 0; i < 12; i++) { const ang = rnd() * TAU, d = r * (1 + e * (3 + rnd() * 3)); c.fillRect(x + Math.cos(ang) * d, y + Math.sin(ang) * d + e * e * r * 2, 3, 3) }
}
// Marque d'erreur ✕ (forme + couleur), au point de sortie d'un fruit manqué ou sur la bombe
export function croix(c, x, y, a, couleur = '#ff7a6b') {
  const s = 1 + 0.25 * (1 - lisse(a * 4)), al = a < 0.7 ? 1 : 1 - (a - 0.7) / 0.3;
  c.save(); c.globalAlpha = cl(al); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(10,19,34,.72)'; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill();
  c.strokeStyle = couleur; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, -7); c.lineTo(7, 7); c.moveTo(7, -7); c.lineTo(-7, 7); c.stroke(); c.restore();
}
// Texte flottant (« +84 », « Combo ×3 »)
export function texte(c, txt, x, y, a, { couleur = '#b8ee5c', taille = 18, police = 'Fredoka, system-ui, sans-serif', fond = 'rgba(10,19,34,.72)', monte = 34, pop = false } = {}) {
  const al = a < 0.75 ? 1 : 1 - (a - 0.75) / 0.25, s = pop ? 0.6 + 0.4 * lisse(a * 5) + 0.12 * Math.sin(Math.min(1, a * 5) * Math.PI) : 1;
  c.save(); c.globalAlpha = cl(al); c.translate(x, y - monte * lisse(a)); c.scale(s, s);
  c.font = `600 ${taille}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(txt).width + taille * 0.9, h = taille * 1.5;
  c.fillStyle = fond; rr(c, -w / 2, -h / 2, w, h, h * 0.35); c.fill(); c.fillStyle = couleur; c.fillText(txt, 0, 1); c.restore();
}
// Bannière de niveau (Survie) : un trait de pinceau traverse l'écran, le texte apparaît derrière la lame
export function banniere(c, l, h, txt, a, couleur = '#b8ee5c') {
  const e = lisse(a * 3), sortie = a > 0.8 ? lisse((a - 0.8) / 0.2) : 0, y = h * 0.4;
  c.save(); c.globalAlpha = 1 - sortie;
  c.fillStyle = 'rgba(10,19,34,.78)'; c.beginPath(); c.moveTo(-10, y - 30); c.lineTo(l * e + 10, y - 36); c.lineTo(l * e + 10, y + 30); c.lineTo(-10, y + 36); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-10, y + 44 - 88 * e); c.lineTo(l * e, y - 44 * e + 10); c.stroke();
  c.save(); c.beginPath(); c.rect(0, y - 40, l * e, 80); c.clip();
  c.font = '700 34px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = couleur; c.fillText(txt, l / 2, y + 1); c.restore();
  c.restore();
}
// Feuille de bambou qui tombe en se balançant (ambiance, ou détachée par la lame)
export function feuilleTombante(c, x, y, ang, L = 22) {
  c.save(); c.translate(x, y); c.rotate(ang); feuille(c, L, L * 0.12, '#6aa63e', 'rgba(198,229,154,.6)'); c.restore();
}

// =============================== Vies (bombe), tuile du hub ===============================
// Icône de vie : la bombe en silhouette, dans un carré de 24 × 24 (contrat §1) ; `pleine` false : contour
export const VIE_SVG = '<circle cx="11" cy="14" r="8"/><rect x="8.5" y="4.6" width="5" height="3" rx="1"/><path d="M10.4 4.8 C 10.8 2.2 13.6 1 16.6 1.5 L 16.4 2.7 C 14.2 2.3 12.1 3.1 11.8 4.9 Z"/><path d="M18.6 0.4 l.7 1.5 1.6.3-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.3z"/>';   // formes pleines : la vie perdue (fill none, trait) reste lisible

// Vignette du hub (102 × 84) : une pastèque lancée en arc, tranchée au sommet, deux moitiés qui tombent ; boucle de 2,6 s
export function vignette(c, l, h, t, dpr) {
  const d = decor('bambous', l * 2, h * 2, dpr); c.drawImage(d, 0, 0, l, h);   // décor peint au double puis réduit : détails à la bonne échelle
  const T = 2.6, u = (t % T) / T, r = h * 0.2, cx = l / 2, coupe = 0.42;
  const y = (k) => h + r - (h * 0.95) * (1 - (2 * k - 1) ** 2);   // arc : bas → sommet (k = 0,5) → bas
  if (u < coupe) fruit(c, 'pasteque', cx + (u - 0.2) * 20, y(u / (coupe * 2) * 0.86 + 0.07), r, u * 3, dpr);
  else {
    const k = (u - coupe) / (1 - coupe), dy = 220 * k * k * 0.25 * h / 84, ec = 6 + 26 * k;
    moitie(c, 'pasteque', cx - ec, y(0.43) + dy, r, -0.4 - k * 1.8, 'haut', dpr);
    moitie(c, 'pasteque', cx + ec, y(0.43) + dy + 4, r, -0.4 + k * 1.6, 'bas', dpr);
    if (k < 0.5) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, dd = 4 + k * 40; goutte(c, cx + Math.cos(a) * dd, y(0.43) + Math.sin(a) * dd + k * 10, Math.cos(a) * 200, Math.sin(a) * 200, 1.8, JUS.pasteque, 1 - k * 2) }
  }
  const s = (u - (coupe - 0.08)) / 0.12;
  if (s > 0 && s < 1.4) { const pts = []; for (let i = 0; i <= 8; i++) { const k = Math.min(s, 1) * i / 8; pts.push({ x: l * 0.08 + k * l * 0.84, y: h * 0.62 - k * h * 0.5, t: (s - 1.4) * 0.12 + i / 8 * 0.1 }) } lame(c, pts, 0.1, '#fff', 'rgba(230,255,208,.45)', 0.3) }
}

// =============================== Scènes rejouées en boucle (tutoriel, accueil) ===============================
// Une coupe : le fruit monte, la lame passe, deux moitiés tombent dans une gerbe de jus. t en s ; boucle de 2,4 s.
export function sceneCoupe(c, l, h, t, dpr, sorte = 'pasteque', points = null) {
  const B = 2.4, u = t % B, R = Math.min(l, h) * 0.13 * TAILLE[sorte], cy = h * 0.46, k = u - 0.9, ang = -0.45, px = l * 0.5;
  if (k < 0) fruit(c, sorte, px, cy + 40 * k * k, R, u * 2, dpr);
  else {
    const e = 90 * k, dy = 240 * k * k;
    moitie(c, sorte, px - e * 0.35, cy + dy - e * 0.5, R, ang - k * 2, 'haut', dpr);
    moitie(c, sorte, px + e * 0.2, cy + dy + e * 0.3, R, ang + k * 2, 'bas', dpr);
    if (k < 0.5) for (let j = 0; j < 12; j++) { const a = ang + (j % 2 ? 1 : -1) * Math.PI / 2 + (j * 0.37 % 1 - 0.5) * 1.4, sp = 160 + (j * 53) % 140;
      goutte(c, px + Math.cos(a) * sp * k, cy + Math.sin(a) * sp * k + 450 * k * k, Math.cos(a) * sp, Math.sin(a) * sp + 900 * k, 2.4, JUS[sorte], 1 - k * 2) }
    if (points) texte(c, points.txt, l * 0.3, cy + R * 0.6, Math.min(1, k / 1.2), { couleur: points.couleur });
  }
  const s = (u - 0.75) / 0.25;
  if (s > 0 && s < 2) { const p = []; for (let i = 0; i <= 10; i++) { const kk = Math.min(1, s) * i / 10; p.push({ x: l * 0.08 + kk * l * 0.84, y: cy + l * 0.22 - kk * l * 0.44, t: (u - 0.75 - 0.25 * Math.min(1, s)) + kk * 0.25 }) }
    lame(c, p, u - 0.75 + (s > 1 ? (s - 1) * 0.25 : 0), '#fff', 'rgba(230,255,208,.45)', 0.2) }
}
// La lame passe sous une bombe, entre deux fruits, sans la toucher
export function sceneBombe(c, l, h, t, dpr) {
  const B = 2.4, u = t % B, R = Math.min(l, h) * 0.11;
  fruit(c, 'orange', l * 0.22, h * 0.5, R, t, dpr); bombe(c, l * 0.5, h * 0.38, R, 0, t, dpr, 0); fruit(c, 'pomme', l * 0.78, h * 0.52, R, -t, dpr);
  const p = []; for (let i = 0; i <= 12; i++) { const uu = Math.max(0, u - (12 - i) * 0.015), k = uu / B; p.push({ x: l * 0.08 + k * l * 0.84, y: h * 0.78 - Math.sin(k * Math.PI) * h * 0.06, t: uu }) }
  lame(c, p, u);
}
// Points d'un fruit tranché, puis un fruit qui tombe : ✕
export function sceneErreur(c, l, h, t, dpr, couleur = '#b8ee5c', err = '#ff7a6b') {
  const u = (t % 2.4) / 2.4;
  texte(c, '+100', l * 0.3, h * 0.45, Math.min(1, u * 1.4), { couleur });
  fruit(c, 'citron', l * 0.7, h * 0.25 + u * h * 0.85, Math.min(l, h) * 0.1, u * 4, dpr);
  if (u > 0.6) croix(c, l * 0.7, h - 24, (u - 0.6) / 0.4, err);
}
