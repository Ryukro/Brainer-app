// Tirelire — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, plus tard, par jeu.js.
// Décor : une étagère de chambre, une tirelire cochon rose **vue de face** (fiche §2).
// Coup d'œil : le groin bascule vers le bas (charnière sous le groin) et découvre une lucarne où s'affiche le total.
// Casse : 7 variantes sur la maquette (CASSES) ; le jeu utilise la casse 0, « Fracture » (fiche §2).

import { hasard } from '../../app/commun/hasard.js';

export const ROSE = '#ff8fb8', ROSE_F = '#d9628f', ROSE_C = '#ffc2d8', TRAIT = '#5a1f38';
const OR = '#ffd66b', OR_F = '#b8860b', BOIS = '#8a5a36', BOIS_F = '#5a3a22', MUR = '#1a2540', GRIS = '#6b7488';

export const FENTE = -0.8;   // hauteur de la fente (× r, depuis le centre)
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };
const seg = (f, a, b) => cl((f - a) / (b - a));   // avancement de f entre a et b
const ent = (n, k) => ((Math.sin(n * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;   // hasard fixe (maquette)

// ---------- Fond : mur de chambre et étagère ----------
export function fond(c, l, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, MUR); g.addColorStop(1, '#0d1426');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  c.fillStyle = 'rgba(255,255,255,.035)';
  for (let x = 0; x < l; x += 28) c.fillRect(x, 0, 12, h);   // papier peint à rayures
}
export function etagere(c, l, y) {
  c.fillStyle = BOIS; c.fillRect(0, y, l, 12); c.fillStyle = BOIS_F; c.fillRect(0, y + 12, l, 5);
}

// ---------- La tirelire, vue de face ----------
// (x, y) : centre du corps ; r : rayon. o : { nez: 0..1 (bascule du groin), total, fele: 0..3, sx, sy (déformation) }
export function tirelire(c, x, y, r, o = {}) {
  const { nez = 0, total = null, avant = null, roule = null, fele = 0, sx = 1, sy = 1 } = o;
  c.save(); c.translate(x, y + r * 0.92); c.scale(sx, sy); c.translate(0, -r * 0.92);
  c.lineWidth = Math.max(2, r * 0.045); c.strokeStyle = TRAIT; c.lineJoin = 'round';
  // pattes
  c.fillStyle = ROSE_F;
  for (const dx of [-0.45, 0.45]) { c.beginPath(); c.roundRect(dx * r - r * 0.16, r * 0.68, r * 0.32, r * 0.3, r * 0.08); c.fill(); c.stroke() }
  // oreilles
  for (const s of [-1, 1]) {
    c.fillStyle = ROSE_F; c.beginPath(); c.moveTo(s * 0.78 * r, -0.5 * r); c.lineTo(s * 0.9 * r, -1.08 * r); c.lineTo(s * 0.32 * r, -0.86 * r); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = ROSE_C; c.beginPath(); c.moveTo(s * 0.72 * r, -0.62 * r); c.lineTo(s * 0.8 * r, -0.95 * r); c.lineTo(s * 0.46 * r, -0.84 * r); c.closePath(); c.fill();
  }
  // corps
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, ROSE_C); g.addColorStop(0.55, ROSE); g.addColorStop(1, ROSE_F);
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * 0.92, 0, 0, 7); c.fill(); c.stroke();
  // fente (sur le dessus de la tête)
  c.fillStyle = TRAIT; c.beginPath(); c.ellipse(0, FENTE * r, r * 0.32, r * 0.05, 0, 0, 7); c.fill();
  // yeux, joues
  for (const s of [-1, 1]) {
    c.fillStyle = TRAIT; c.beginPath(); c.arc(s * 0.32 * r, -0.28 * r, r * 0.075, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 0.32 * r + r * 0.025, -0.3 * r, r * 0.025, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,90,140,.35)'; c.beginPath(); c.ellipse(s * 0.7 * r, 0.08 * r, r * 0.12, r * 0.075, 0, 0, 7); c.fill();
  }
  if (fele > 0) fissures(c, r, fele);
  groin(c, r, nez, total, avant, roule);
  c.restore();
}

// Groin : ovale à charnière basse. nez = 0 fermé, 1 ouvert (rabattu sous la lucarne), avec un léger rebond.
// La lucarne est un compteur à rouleaux : chaque chiffre défile de l'ancien total (avant) au nouveau.
function groin(c, r, nez, total, avant, roule) {   // roule : avancée des rouleaux (par défaut, suit l'ouverture)
  const cy = r * 0.2, rx = r * 0.47, ry = r * 0.3, base = cy + ry;
  const ouv = nez < 0.7 ? lisse(nez / 0.7) * 1.06 : 1.06 - 0.06 * lisse((nez - 0.7) / 0.3), a = Math.min(ouv, 1.06) * Math.PI * 0.94, s = Math.cos(a);
  if (nez > 0) {
    c.fillStyle = '#1a0a12'; c.beginPath(); c.ellipse(0, cy, rx, ry, 0, 0, 7); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.ellipse(0, cy, rx * 0.93, ry * 0.9, 0, 0, 7); c.clip();
    if (total != null) rouleaux(c, total, avant ?? 0, roule ?? seg(nez, 0.35, 0.95), rx, ry, cy);
    const reflet = c.createLinearGradient(0, cy - ry, 0, cy + ry); reflet.addColorStop(0, 'rgba(255,255,255,.28)'); reflet.addColorStop(0.45, 'rgba(255,255,255,0)'); reflet.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = reflet; c.fillRect(-rx, cy - ry, rx * 2, ry * 2);   // verre de la lucarne
    c.restore();
  }
  c.save(); c.translate(0, base); c.scale(1, Math.abs(s) < 0.01 ? 0.01 : s);
  c.fillStyle = s >= 0 ? ROSE_C : ROSE_F; c.beginPath(); c.ellipse(0, -ry, rx, ry, 0, 0, 7); c.fill(); c.stroke();
  if (s > 0) { c.fillStyle = TRAIT; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * rx * 0.3, -ry, rx * 0.11, ry * 0.3, 0, 0, 7); c.fill() } }
  else { c.strokeStyle = 'rgba(90,31,56,.5)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -ry, rx * 0.7, ry * 0.6, 0, 0, 7); c.stroke() }   // dos du rabat
  c.restore();
}
function rouleaux(c, total, avant, p, rx, ry, cy) {
  const fin = String(total), n = Math.max(fin.length, String(avant).length), A = String(avant).padStart(n, '0'), B = fin.padStart(n, '0');
  const lw = rx * 1.55, colw = lw / n, taille = Math.min(ry * 1.25, colw * 1.5), x0 = -lw / 2;
  c.font = `700 ${Math.round(taille)}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = +A[i], b = +B[i], pas = (b - a + 10) % 10 + 10 * (n - 1 - i) * (a !== b || i < n - 1 ? 1 : 0), q = lisse(cl((p - i * 0.08) / (1 - (n - 1) * 0.08)));
    const pos = a + pas * q, base = Math.floor(pos), fr = pos - base, xc = x0 + (i + 0.5) * colw, cache = i < n - fin.length && q >= 1;
    c.save(); c.beginPath(); c.rect(xc - colw / 2 + 1, cy - ry, colw - 2, ry * 2); c.clip();
    c.fillStyle = '#2b1420'; c.fillRect(xc - colw / 2 + 1, cy - ry, colw - 2, ry * 2);
    c.fillStyle = cache ? 'rgba(255,255,255,.25)' : '#fff';
    for (const k of [0, 1]) c.fillText((base + k) % 10, xc, cy - (fr - k) * taille * 1.1);
    c.restore();
  }
}

function fissures(c, r, n) {
  const traits = [[[-0.35, -0.78], [-0.22, -0.55], [-0.34, -0.38], [-0.18, -0.15]], [[0.55, 0.55], [0.4, 0.35], [0.55, 0.2], [0.42, 0.02]], [[-0.85, 0.1], [-0.65, 0.18], [-0.7, 0.4], [-0.52, 0.55]]];
  c.save(); c.lineWidth = Math.max(1.5, r * 0.03);
  for (const p of traits.slice(0, n)) { c.beginPath(); p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a * r, b * r)); c.stroke() }
  c.restore();
}

// ---------- Une pièce, avec son opération gravée ----------
export function piece(c, x, y, r, texte) {
  if (r < 0.5) return;
  c.save();
  c.fillStyle = OR_F; c.beginPath(); c.arc(x, y + r * 0.12, r, 0, 7); c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(1, OR);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = OR_F; c.lineWidth = Math.max(1, r * 0.08); c.beginPath(); c.arc(x, y, r * 0.82, 0, 7); c.stroke();
  if (texte) {
    c.fillStyle = '#3a2600'; c.font = `700 ${Math.round(r * (texte.length > 3 ? 0.62 : 0.75))}px Fredoka, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texte, x, y + r * 0.04);
  }
  c.restore();
}

// Tas de pièces posé au sol (y = sol)
function tas(c, x, y, r, n = 9) {
  const rr = r * 0.16;
  for (let i = 0; i < n; i++) { const rang = i < 4 ? 0 : i < 7 ? 1 : 2, q = i < 4 ? i - 1.5 : i < 7 ? i - 5 : 0;
    piece(c, x + q * rr * 1.9, y - rr - rang * rr * 1.2, rr, null) }
}
// Morceau de tirelire : la tirelire entière, découpée par un chemin (clip), déplacée et tournée
function morceau(c, x, y, r, clip, dx, dy, rot, px = x, py = y) {
  c.save(); c.translate(dx + px, dy + py); c.rotate(rot); c.translate(-px, -py);
  c.beginPath(); clip(); c.clip(); tirelire(c, x, y, r); c.restore();
}

// ---------- Moteur de casse : fracture radiale, éclats physiques, pièces, poussière ----------
// Fracture : des rayons partent du point d'impact, coupés par des anneaux irréguliers (motif d'une céramique qui casse).
// Chaque cellule est un éclat : la tirelire dessinée à travers ce polygone, avec sa tranche de céramique claire.
function fracture(x, y, r, ix, iy, graine, nr = 11) {
  const R = hasard(graine), anneaux = [0.15, 0.4, 0.72, 1.15, 2.3];
  const ang = Array.from({ length: nr }, (_, i) => (i + 0.25 + 0.5 * R()) * 2 * Math.PI / nr);
  const P = anneaux.map((d, j) => ang.map(a => { const e = d * r * (j && j < anneaux.length - 1 ? 0.8 + 0.4 * R() : 1); return [ix + Math.cos(a) * e, iy + Math.sin(a) * e] }));
  const borne = ([a, b]) => [Math.max(x - r * 1.02, Math.min(x + r * 1.02, a)), Math.max(y - r * 1.1, Math.min(y + r * 0.98, b))];
  const cellule = pts => { const q = pts.map(borne), cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length;
    return { pts, cx, cy, bas: Math.max(...q.map(p => p[1])) - cy, taille: Math.max(...q.map(p => Math.hypot(p[0] - cx, p[1] - cy))) } };
  const cellules = [cellule(P[0])];
  for (let j = 0; j < anneaux.length - 1; j++) for (let i = 0; i < nr; i++) cellules.push(cellule([P[j][i], P[j][(i + 1) % nr], P[j + 1][(i + 1) % nr], P[j + 1][i]]));
  return { cellules, P, ix, iy };
}
// Fissures qui courent du point d'impact (av : 0 → 1), dessinées dans la silhouette
function fissuresRadiales(c, x, y, r, F, av, { couleur = TRAIT, lueur = 0 } = {}) {
  c.save(); c.beginPath(); c.ellipse(x, y, r, r * 0.92, 0, 0, 7); c.clip();
  c.strokeStyle = couleur; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, r * (0.022 + 0.03 * lueur));
  if (lueur) { c.shadowColor = OR; c.shadowBlur = r * 0.35 * lueur }
  const n = F.P[0].length, L = F.P.length;
  for (let i = 0; i < n; i++) { const u = av * (L - 1) * (0.75 + 0.25 * ((i * 7) % 5) / 4); c.beginPath(); c.moveTo(F.ix, F.iy);
    for (let j = 0; j < L && j <= u; j++) { const [a, b] = F.P[j][i], [pa, pb] = j ? F.P[j - 1][i] : [F.ix, F.iy], v = Math.min(1, u - j + 1); c.lineTo(pa + (a - pa) * v, pb + (b - pb) * v) } c.stroke() }
  for (let j = 0; j < 3; j++) { const v = cl(av * 2.2 - 0.4 - j * 0.35); if (!v) continue; c.beginPath();
    for (let i = 0; i < n * v; i++) { const [a, b] = F.P[j][i]; c[i ? 'lineTo' : 'moveTo'](a, b) } c.stroke() }
  c.restore();
}
function trace(c, pts) { c.beginPath(); pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b)); c.closePath() }
// Un éclat : déplacé de (dx, dy), tourné de rot autour de son centre, mis à l'échelle s (profondeur)
function eclat(c, x, y, r, e, dx, dy, rot, { alpha = 1, s = 1, ombre = true } = {}) {
  if (alpha <= 0) return;
  c.save(); c.globalAlpha = alpha; c.translate(e.cx + dx, e.cy + dy); c.rotate(rot); c.scale(s, s); c.translate(-e.cx, -e.cy);
  trace(c, e.pts); c.clip(); tirelire(c, x, y, r);
  if (ombre) { c.fillStyle = `rgba(30,0,15,${0.35 * Math.abs(Math.sin(rot))})`; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4) }
  c.beginPath(); c.ellipse(x, y, r, r * 0.92, 0, 0, 7); c.clip();
  c.strokeStyle = 'rgba(255,236,242,.9)'; c.lineWidth = Math.max(1.2, r * 0.03); trace(c, e.pts); c.stroke();   // tranche de céramique
  c.restore();
}
// Trajectoires précalculées (60 images/s, 4 s) : gravité, rebonds amortis sur le sol, frottement
const CACHE = new Map();
function trajets(cle, corps, sol, g) {
  if (CACHE.has(cle)) return CACHE.get(cle);
  const dt = 1 / 60, res = corps.map(o => { let { x, y, vx, vy, w, rot = 0, ext = 0, rebond = 0.3, depart = 0 } = o; const im = [];
    for (let k = 0; k < 240; k++) { const t = k * dt;
      if (t >= depart) { vy += g * dt; x += vx * dt; y += vy * dt; rot += w * dt;
        if (y + ext > sol) { y = sol - ext; vy = Math.abs(vy) > g * 0.02 ? -vy * rebond : 0; vx *= 0.55; w *= 0.45 } }
      im.push([x, y, rot]) }
    return im });
  CACHE.set(cle, res); return res;
}
const a60 = (im, t) => im[Math.max(0, Math.min(im.length - 1, Math.round(t * 60)))];
// Pièces projetées par la casse, depuis (ox, oy)
function piecesVolantes(cle, x, y, r, ox, oy, sol, { n = 14, force = 1, graine = 7 } = {}) {
  const R = hasard(graine);
  return trajets(cle, Array.from({ length: n }, () => { const a = -Math.PI * (0.15 + 0.7 * R());
    return { x: ox + (R() - 0.5) * r * 0.4, y: oy, vx: Math.cos(a) * r * (1 + 2 * R()) * force, vy: Math.sin(a) * r * (2 + 2 * R()) * force, w: 0, ext: r * 0.13, rebond: 0.45 } }), sol, r * 9);
}
function dessinePieces(c, im, t, r) { for (const p of im) { const [px, py] = a60(p, t); piece(c, px, py, r * 0.13, null) } }
// Poussière : bouffées grises qui s'étalent et s'effacent (t en s depuis le choc)
function poussiere(c, x, sol, r, t, n = 10, graine = 3) {
  if (t <= 0 || t > 1.6) return; const R = hasard(graine); c.save();
  for (let i = 0; i < n; i++) { const s = R() < 0.5 ? -1 : 1, v = r * (0.4 + R()), d = v * (1 - Math.exp(-t * 2.5)), rr = r * (0.12 + 0.18 * R()) * (1 + t * 1.5);
    c.globalAlpha = 0.22 * (1 - t / 1.6); c.fillStyle = '#c9b8c0'; c.beginPath(); c.arc(x + s * (r * 0.3 + d), sol - rr * 0.6 - t * r * 0.25 * R(), rr, 0, 7); c.fill() }
  c.restore();
}
// Le total, en grand : ombre douce, léger mouvement d'apparition (a : 0 → 1)
function afficheTotal(c, x, y, r, total, a, { lueur = 0 } = {}) {
  if (a <= 0 || total == null) return; const k = lisse(a);
  c.save(); c.globalAlpha = k; c.translate(x, y + (1 - k) * r * 0.15); c.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k);
  c.font = `700 ${Math.round(r * 0.66)}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = lueur ? OR : 'rgba(0,0,0,.55)'; c.shadowBlur = r * (lueur ? 0.5 : 0.18); c.shadowOffsetY = lueur ? 0 : r * 0.04;
  c.fillStyle = '#fff'; c.fillText(total, 0, 0); c.restore();
}
function tasDore(c, x, sol, r, a) { if (a > 0) { c.save(); c.globalAlpha = lisse(a); tas(c, x, sol, r, 11); c.restore() } }

// ---------- Casse : 7 variantes (f : 0 → 1 sur ≈ 3,2 s) ----------
export const CASSES = [
  { nom: 'Fracture (retenue)', texte: 'Un choc sec sur le haut du crâne : les fissures courent en étoile, puis la céramique se disloque. Les éclats tombent, tournent, rebondissent et montrent leur tranche claire ; les pièces roulent, un peu de poussière, le total.' },
  { nom: 'Arrêt sur image', texte: 'La tirelire éclate, puis tout se fige au ralenti, éclats et pièces suspendus dans un éclair blanc : le total apparaît au milieu du vol. Puis tout retombe.' },
  { nom: 'Fissures de lumière', texte: 'Des fissures dorées s’ouvrent une à une, la lumière des pièces filtre par les failles et s’intensifie, puis la coque se dissipe dans un halo : le total brille.' },
  { nom: 'Effondrement', texte: 'La base cède : la tirelire s’affaisse sur elle-même, les éclats tombent du bas vers le haut comme une démolition, un nuage de poussière se lève et dévoile le tas.' },
  { nom: 'Coupe nette', texte: 'Un trait de lumière traverse la tirelire en biais ; la moitié du haut glisse sur la coupe et bascule, les pièces se déversent par la tranche.' },
  { nom: 'Vers l’écran', texte: 'Les éclats partent vers le joueur, grossissent et s’effacent en passant devant lui ; derrière, le tas de pièces et le total.' },
  { nom: 'Ballon', texte: 'La tirelire gonfle et tremble, puis éclate : les pièces jaillissent en gerbe et retombent.' }
];
export function casse(c, x, y, r, k, f, total = 47) {
  const sol = y + r * 0.98, t = f * 3.2, cle = `${k}|${x}|${y}|${r}`, g = r * 9;
  if (k === 0) {   // Fracture
    const F = fracture(x, y, r, x + r * 0.12, y - r * 0.62, 11), choc = 0.4, u = t - choc;
    if (u < 0) { const tr = t > choc - 0.12 ? Math.sin(t * 90) * r * 0.012 : 0; c.save(); c.translate(tr, 0); tirelire(c, x, y, r); fissuresRadiales(c, x, y, r, F, lisse(t / choc)); c.restore(); return }
    const E = trajets(cle + 'e', F.cellules.map((e, i) => { const dx = e.cx - F.ix, dy = e.cy - F.iy, d = Math.hypot(dx, dy) || 1, R = hasard(i + 1);
      return { x: e.cx, y: e.cy, vx: dx / d * r * (0.6 + 1.2 * R()), vy: dy / d * r * (0.4 + 0.8 * R()) - r * 1.2, w: (R() - 0.5) * 6, ext: e.bas, rebond: 0.25 } }), sol, g);
    tasDore(c, x, sol, r, seg(u, 0.5, 1.1));
    F.cellules.forEach((e, i) => { const [px, py, rot] = a60(E[i], u); eclat(c, x, y, r, e, px - e.cx, py - e.cy, rot) });
    dessinePieces(c, piecesVolantes(cle + 'p', x, y, r, x, y - r * 0.2, sol), u, r);
    poussiere(c, x, sol, r, u - 0.35);
    afficheTotal(c, x, y - r * 0.55, r, total, seg(u, 1.2, 1.7));
  } else if (k === 1) {   // Arrêt sur image
    const F = fracture(x, y, r, x, y - r * 0.15, 23, 10), choc = 0.25, gel = [0.42, 1.7];
    const s = t < gel[0] ? t : t < gel[1] ? gel[0] + (t - gel[0]) * 0.035 : gel[0] + (gel[1] - gel[0]) * 0.035 + (t - gel[1]), u = s - choc;
    if (u < 0) { tirelire(c, x, y, r); fissuresRadiales(c, x, y, r, F, lisse(t / choc)); return }
    const E = trajets(cle + 'e', F.cellules.map((e, i) => { const dx = e.cx - F.ix, dy = e.cy - F.iy, d = Math.hypot(dx, dy) || 1, R = hasard(i + 5);
      return { x: e.cx, y: e.cy, vx: dx / d * r * (1.5 + 1.5 * R()), vy: dy / d * r * (1.2 + R()) - r * 1.6, w: (R() - 0.5) * 8, ext: e.bas, rebond: 0.25 } }), sol, g);
    const fige = t >= gel[0] && t < gel[1];
    if (fige) { c.save(); c.globalAlpha = 0.45 * Math.min(1, (t - gel[0]) / 0.15); c.fillStyle = '#05080f'; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); c.restore() }
    tasDore(c, x, sol, r, seg(t, gel[1] + 0.2, gel[1] + 0.7));
    F.cellules.forEach((e, i) => { const [px, py, rot] = a60(E[i], u); eclat(c, x, y, r, e, px - e.cx, py - e.cy, rot) });
    dessinePieces(c, piecesVolantes(cle + 'p', x, y, r, x, y - r * 0.1, sol, { force: 1.2, graine: 9 }), u, r);
    if (t >= gel[0] && t < gel[0] + 0.18) { c.save(); c.globalAlpha = 0.85 * (1 - (t - gel[0]) / 0.18); c.fillStyle = '#fff'; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); c.restore() }
    afficheTotal(c, x, y - r * 0.1, r * 1.25, total, seg(t, gel[0] + 0.25, gel[0] + 0.6));
  } else if (k === 2) {   // Fissures de lumière
    const F = fracture(x, y, r, x - r * 0.05, y - r * 0.05, 31, 9), ouv = 1.15, u = t - ouv, lum = lisse(t / ouv);
    if (u < 0) { const halo = c.createRadialGradient(x, y, r * 0.2, x, y, r * (1.2 + lum)); halo.addColorStop(0, `rgba(255,214,107,${0.35 * lum})`); halo.addColorStop(1, 'rgba(255,214,107,0)');
      c.fillStyle = halo; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      tirelire(c, x, y, r); fissuresRadiales(c, x, y, r, F, lum, { couleur: '#fff3c4', lueur: lum }); return }
    const fl = Math.exp(-u * 2.2), halo = c.createRadialGradient(x, y, 0, x, y, r * (1.5 + u * 2)); halo.addColorStop(0, `rgba(255,240,190,${0.9 * fl})`); halo.addColorStop(1, 'rgba(255,214,107,0)');
    c.fillStyle = halo; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    c.save(); c.shadowColor = OR; c.shadowBlur = r * 0.4 * (0.4 + fl); tasDore(c, x, sol, r, seg(u, 0.1, 0.6)); c.restore();
    F.cellules.forEach((e, i) => { const dx = e.cx - F.ix, dy = e.cy - F.iy, d = Math.hypot(dx, dy) || 1, v = r * 2.2 * (1 - Math.exp(-u * 3)), R = hasard(i + 40)();
      eclat(c, x, y, r, e, dx / d * v, dy / d * v, (R - 0.5) * u * 3, { alpha: 1 - seg(u, 0, 0.7), ombre: false }) });
    afficheTotal(c, x, y - r * 0.5, r, total, seg(u, 0.35, 0.85), { lueur: 1 });
  } else if (k === 3) {   // Effondrement
    const F = fracture(x, y, r, x, y + r * 0.55, 47, 10), cede = 0.35, u = t - cede;
    if (u < 0) { tirelire(c, x, y, r, { sy: 1 - 0.04 * lisse(t / cede), sx: 1 + 0.02 * lisse(t / cede) }); fissuresRadiales(c, x, y, r, F, lisse(t / cede) * 0.6); return }
    const E = trajets(cle + 'e', F.cellules.map((e, i) => { const R = hasard(i + 60);
      return { x: e.cx, y: e.cy, vx: (e.cx - x) * 0.35 * R(), vy: 0, w: (R() - 0.5) * 1.6, ext: e.bas * 0.6, rebond: 0.15, depart: cl((sol - e.cy) / (r * 2.2)) * 0.45 } }), sol, g);
    poussiere(c, x, sol, r * 1.3, u - 0.1, 16, 5);
    tasDore(c, x, sol, r, seg(u, 0.4, 1.0));
    F.cellules.forEach((e, i) => { const [px, py, rot] = a60(E[i], u); eclat(c, x, y, r, e, px - e.cx, py - e.cy, rot * cl((py - e.cy) / (r * 0.3))) });
    poussiere(c, x, sol, r, u - 0.25, 8, 6);
    afficheTotal(c, x, y - r * 0.6, r, total, seg(u, 1.1, 1.6));
  } else if (k === 4) {   // Coupe nette
    const th = -0.32, cx0 = x, cy0 = y - r * 0.12, dxl = Math.cos(th), dyl = Math.sin(th), L = r * 3;
    const haut = () => { c.moveTo(cx0 - dxl * L, cy0 - dyl * L); c.lineTo(cx0 + dxl * L, cy0 + dyl * L); c.lineTo(cx0 + dxl * L, cy0 - r * 3); c.lineTo(cx0 - dxl * L, cy0 - r * 3); c.closePath() };
    const bas = () => { c.moveTo(cx0 - dxl * L, cy0 - dyl * L); c.lineTo(cx0 + dxl * L, cy0 + dyl * L); c.lineTo(cx0 + dxl * L, cy0 + r * 3); c.lineTo(cx0 - dxl * L, cy0 + r * 3); c.closePath() };
    const lame = seg(t, 0.1, 0.4), u = t - 0.55, gl = u > 0 ? r * 1.6 * u * u : 0, chute = Math.max(0, gl - r * 0.7);
    const sx = -dxl * gl, sy = -dyl * gl + chute * chute / r * 1.2, rot = -cl(chute / r) * 1.1;
    const P = (dx, dy, rr, clip) => { c.save(); c.translate(cx0 + dx, cy0 + dy); c.rotate(rr); c.translate(-cx0, -cy0); c.beginPath(); clip(); c.clip(); tirelire(c, x, y, r);
      c.beginPath(); c.ellipse(x, y, r, r * 0.92, 0, 0, 7); c.clip(); c.strokeStyle = 'rgba(255,236,242,.95)'; c.lineWidth = r * 0.035; c.beginPath(); c.moveTo(cx0 - dxl * L, cy0 - dyl * L); c.lineTo(cx0 + dxl * L, cy0 + dyl * L); c.stroke(); c.restore() };
    if (u > 0) dessinePieces(c, piecesVolantes(cle + 'p', x, y, r, x - r * 0.5, y - r * 0.1, sol, { n: 12, force: 0.6, graine: 13 }), Math.max(0, u - 0.25), r);
    P(0, 0, 0, bas);
    P(u > 0 ? sx : 0, u > 0 ? Math.min(sy, r * 1.6) : 0, u > 0 ? rot : 0, haut);
    if (lame > 0 && lame < 1) { const p0 = -L + 2 * L * lame; c.save(); c.strokeStyle = '#fff'; c.shadowColor = '#bfe6ff'; c.shadowBlur = r * 0.3; c.lineWidth = r * 0.025;
      c.beginPath(); c.moveTo(cx0 + dxl * (p0 - r * 0.9), cy0 + dyl * (p0 - r * 0.9)); c.lineTo(cx0 + dxl * p0, cy0 + dyl * p0); c.stroke(); c.restore() }
    tasDore(c, x + r * 0.1, sol, r * 0.9, seg(u, 0.6, 1.1));
    afficheTotal(c, x + r * 0.3, y - r * 0.9, r, total, seg(u, 1.2, 1.7));
  } else if (k === 5) {   // Vers l'écran
    const F = fracture(x, y, r, x, y - r * 0.1, 53, 9), choc = 0.35, u = t - choc;
    if (u < 0) { tirelire(c, x, y, r); fissuresRadiales(c, x, y, r, F, lisse(t / choc)); return }
    tasDore(c, x, sol, r * 0.9, seg(u, 0.2, 0.8)); afficheTotal(c, x, y - r * 0.3, r, total, seg(u, 0.6, 1.1));
    F.cellules.map((e, i) => { const R = hasard(i + 80), z = 0.93 * lisse(cl((u - R() * 0.25) / 1.1)), s = 1 / (1 - z); return { e, z, s, rot: (R() - 0.5) * 2.5 * z } })
      .sort((a, b) => a.z - b.z).forEach(({ e, z, s, rot }) => eclat(c, x, y, r, e, (e.cx - x) * (s - 1) * 1.4, (e.cy - y) * (s - 1) * 1.4, rot, { s, alpha: 1 - seg(z, 0.55, 0.9) }));
  } else {   // Ballon (gardé)
    const gon = seg(f, 0, 0.4), pop = seg(f, 0.4, 0.9);
    if (pop === 0) { const s = 1 + 0.25 * lisse(gon), tr = gon > 0.6 ? Math.sin(f * 120) * r * 0.03 : 0; tirelire(c, x + tr, y, r, { sx: s, sy: s }) }
    else { if (pop < 0.25) { c.save(); c.globalAlpha = 1 - pop / 0.25; c.fillStyle = '#fff'; c.beginPath();
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = r * (i % 2 ? 0.6 : 1.3) * (1 + pop); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) } c.fill(); c.restore() }
      for (let i = 0; i < 14; i++) { const a = -Math.PI * (0.1 + 0.8 * ent(i, 1)), v = r * (2 + 1.5 * ent(i, 2)), t = pop * 1.2;
        const px = x + Math.cos(a) * v * t, py = Math.min(sol - r * 0.16, y + Math.sin(a) * v * t + r * 4 * t * t); piece(c, px, py, r * 0.15, null) }
      for (let i = 0; i < 6; i++) { const a = i * 1.05, d = r * 1.6 * lisse(pop); c.save(); c.globalAlpha = 1 - pop; c.fillStyle = ROSE;
        c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.18, r * 0.08, a, 0, 7); c.fill(); c.restore() } }
    afficheTotal(c, x, y - r * 0.2, r, total, seg(f, 0.75, 0.9));
  }
}

// ---------- Pavé numérique (dessiné ; dans le jeu, ce seront des boutons de la charte) ----------
export function pave(c, l, y, h, saisie = '') {
  const m = 12, col = 3, lig = 4, kl = (l - m * 2 - 8 * (col - 1)) / col, kh = (h - 52 - 8 * lig) / lig;
  c.save(); c.fillStyle = '#13223b'; c.beginPath(); c.roundRect(m, y, l - 2 * m, 44, 12); c.fill();
  c.fillStyle = '#e8f1fb'; c.font = '600 26px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(saisie || '…', l / 2, y + 23);
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].forEach((t, i) => {
    const q = i % col, r = Math.floor(i / col), x = m + q * (kl + 8), yy = y + 52 + r * (kh + 8);
    c.fillStyle = t === '✓' ? ROSE : '#1d2e4a'; c.beginPath(); c.roundRect(x, yy, kl, kh, 10); c.fill();
    c.fillStyle = t === '✓' ? '#0a1322' : '#e8f1fb'; c.font = '600 22px Fredoka, sans-serif'; c.fillText(t, x + kl / 2, yy + kh / 2 + 1);
  });
  c.restore();
  return { kl, kh };
}

// Chute d'une pièce dans la fente (f : 0 → 1 sur la cadence)
// La pièce tombe à plat, face au joueur (opération lisible), jusqu'au-dessus de la fente, marque un temps,
// puis s'enfonce : tout ce qui passe sous le bord de la fente est caché (elle entre dans la tête, sans rapetisser).
export function chute(c, x, y, r, f, texte, haut) {
  const rr = r * 0.27, yf = y + FENTE * r, arret = yf - rr * 1.05, fin = yf + rr * 1.1;
  const cy = f < 0.55 ? haut + (arret - haut) * lisse(f / 0.55) : f < 0.7 ? arret : arret + (fin - arret) * lisse((f - 0.7) / 0.25);
  if (cy - rr >= yf) return;
  const prox = cl(1 - (yf - cy) / (r * 0.9));
  if (prox > 0) { c.save(); c.globalAlpha = 0.25 * prox; c.fillStyle = TRAIT; c.beginPath(); c.ellipse(x, yf + r * 0.02, rr * (0.6 + 0.4 * prox), r * 0.04, 0, 0, 7); c.fill(); c.restore() }
  c.save(); c.beginPath(); c.rect(x - rr * 2, cy - rr * 2, rr * 4, yf - (cy - rr * 2)); c.clip();
  const sx = 0.88 + 0.12 * Math.cos(f * 9); c.translate(x, cy); c.scale(sx, 1); c.translate(-x, -cy);
  piece(c, x, cy, rr, texte);
  c.beginPath(); c.arc(x, cy, rr, 0, 7); c.clip(); const bx = x - rr * 1.6 + rr * 3.2 * ((f * 1.6) % 1);
  const g = c.createLinearGradient(bx - rr * 0.4, 0, bx + rr * 0.4, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x - rr, cy - rr, rr * 2, rr * 2); c.restore();
  c.fillStyle = TRAIT; c.beginPath(); c.ellipse(x, yf, r * 0.32, r * 0.05, 0, 0, Math.PI); c.fill();   // lèvre avant de la fente, par-dessus la pièce
}

// ---------- Scène de partie (maquette) ----------
// etat : { t (s), chaine: ['+3', '×2'…], cadence (s) } : les pièces tombent dans la fente, en boucle.
export function partie(c, l, h, etat) {
  const { t = 0, chaine = ['+3', '+5', '×2'], cadence = 2 } = etat;
  const hp = Math.min(300, h * 0.42), zone = h - hp, r = Math.min(l * 0.3, zone * 0.26), x = l / 2, y = zone * 0.6;
  etagere(c, l, y + r * 0.98);
  const k = Math.floor(t / cadence) % (chaine.length + 1), f = (t % cadence) / cadence;
  tirelire(c, x, y, r);
  if (k < chaine.length) chute(c, x, y, r, f, chaine[k], zone * 0.06);
  c.fillStyle = '#93a7c2'; c.font = '500 14px Atkinson Hyperlegible, sans-serif'; c.textAlign = 'center';
  c.fillText(k < chaine.length ? `Pièce ${k + 1} / ${chaine.length}` : 'Combien dans la tirelire ?', l / 2, zone - 8);
  pave(c, l, zone + 6, hp - 12);
  return null;   // pas de grille à cocher : le gabarit ignore alors les touches sur le plateau
}

// ---------- Vignette du hub : une pièce tombe dans la tirelire (boucle de 2 s, sujet centré) ----------
export function vignette(c, l, h, t) {
  fond(c, l, h);
  const r = h * 0.3, x = l / 2, y = h * 0.6, f = (t % 2) / 2;
  tirelire(c, x, y, r);
  if (f < 0.75) chute(c, x, y, r, f, '+2', h * 0.02);
}
