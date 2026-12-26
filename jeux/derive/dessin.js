// Dérive — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, plus tard, par jeu.js.
// Les feuilles pointent vers le haut à l'angle 0. Chaque feuille est peinte une fois hors écran (forme, rendu, taille), puis recopiée.
import { hasard } from '../../app/commun/hasard.js';
import { VEC, reponse } from './coeur.js';

export const graine = hasard;   // hasard reproductible (scènes de la maquette et du tutoriel)

const TAU = Math.PI * 2;
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };

// ---------- Style retenu par Ryukro le 24/12/2026 (relief, laurier, érable) ; ce que l'onglet « Feuilles » de la maquette fait varier ----------
export const FORMES = { verte: ['laurier', 'saule'], orange: ['erable', 'bouleau'] };   // formes possibles de chaque type
export const RENDUS = ['relief', 'aplat', 'papier'];
export const STYLE = { verte: 'laurier', orange: 'erable', rendu: 'relief', taille: 84, nombre: 6, desordre: 7, ombre: true, courant: true, vitesse: 70, contour: true };   // 84 px, 6 feuilles et liseré : 26/12/2026
const TEINTES = {
  verte: { clair: '#eaff9e', base: '#a6e64a', fonce: '#57a526', bord: '#2a5a10', nerv: '#f6ffd2' },
  orange: { clair: '#ffcf6e', base: '#ff8a34', fonce: '#c9471a', bord: '#6d1f08', nerv: '#ffe3a6' }
};
const SEC = { clair: '#c9a06a', base: '#9a6b3c', fonce: '#5f3d20', bord: '#38220f', nerv: '#dcbd8c' };   // feuille morte (rivière à sec)
const typeDe = forme => FORMES.verte.includes(forme) ? 'verte' : 'orange';

// ---------- Formes (longueur 1, pointe en haut) ----------
const lance = w => { const p = new Path2D(); p.moveTo(0, -0.5); p.bezierCurveTo(w * 0.75, -0.26, w * 1.25, 0.08, 0, 0.36); p.bezierCurveTo(-w * 1.25, 0.08, -w * 0.75, -0.26, 0, -0.5); p.closePath(); return p };
// Laurier : ventre large, pointe effilée (elle donne la réponse)
const LAURIER = (() => { const p = new Path2D(); p.moveTo(0, -0.54); p.bezierCurveTo(0.03, -0.36, 0.265, -0.27, 0.285, 0.02); p.bezierCurveTo(0.295, 0.22, 0.12, 0.31, 0, 0.36); p.bezierCurveTo(-0.12, 0.31, -0.295, 0.22, -0.285, 0.02); p.bezierCurveTo(-0.265, -0.27, -0.03, -0.36, 0, -0.54); p.closePath(); return p })();
const ligne = demi => { const p = new Path2D(), tout = [...demi, ...demi.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; tout.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p };
const BOULEAU = (() => { const d = [[0, -0.5]]; for (let i = 1; i <= 9; i++) { const t = i / 10, w = 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.95), y = -0.5 + t * 0.84; d.push([w + 0.025, y + 0.012], [w - 0.02, y + 0.03]) } return [...d, [0, 0.34]] })();
const ERABLE = [[0, -0.5], [0.055, -0.36], [0.125, -0.385], [0.095, -0.22], [0.105, -0.09], [0.19, -0.19], [0.215, -0.265], [0.275, -0.215], [0.42, -0.245], [0.365, -0.12], [0.405, -0.05], [0.29, 0.03], [0.2, 0.09], [0.265, 0.125], [0.25, 0.185], [0.13, 0.215], [0.04, 0.27], [0, 0.26]];
const DEF = {
  saule: { chemin: lance(0.155), base: 0.36, cotes: [[0.09, 5]] },
  laurier: { chemin: LAURIER, base: 0.36, cotes: [[0.225, 5]], bombe: true },
  bouleau: { chemin: ligne(BOULEAU), base: 0.34, cotes: [[0.2, 6]] },
  erable: { chemin: ligne(ERABLE), base: 0.26, rayons: [[0.36, -0.2], [0.21, 0.14]] }
};
function nervures(c, d, L) {   // L : épaisseur
  c.lineCap = 'round'; c.lineWidth = L; c.beginPath(); c.moveTo(0, d.base); c.lineTo(0, -0.43); c.stroke();
  c.lineWidth = L * 0.55; c.beginPath();
  for (const s of [-1, 1]) {
    if (d.rayons) for (const [x, y] of d.rayons) { c.moveTo(0, d.base - 0.03); c.lineTo(s * x, y) }
    else for (const [w, n] of d.cotes) for (let i = 0; i < n; i++) { const y = d.base - 0.1 - i * 0.62 / n, k = Math.sin(Math.PI * (0.2 + 0.68 * (i + 0.5) / n)); c.moveTo(0, y); c.quadraticCurveTo(s * w * k * 0.6, y - 0.03, s * w * k, y - 0.11) }
  }
  c.stroke();
}

// ---------- Une feuille, peinte hors écran ----------
const cache = new Map();
function image(forme, rendu, px, contour = false) {
  const k = `${forme}|${rendu}|${px}|${contour}`; if (cache.has(k)) return cache.get(k);
  if (cache.size > 160) cache.clear();
  const f = document.createElement('canvas'), n = f.width = f.height = Math.ceil(px * 1.5), c = f.getContext('2d'), d = DEF[forme], T = rendu === 'sec' ? SEC : TEINTES[typeDe(forme)];
  c.translate(n / 2, n / 2);
  if (rendu === 'ombre') {   // silhouette floue : le tracé est hors champ, seule son ombre portée est visible
    c.shadowColor = '#000'; c.shadowBlur = px * 0.09; c.shadowOffsetX = n * 2; c.translate(-n * 2, 0); c.scale(px, px); c.fill(d.chemin); cache.set(k, f); return f;
  }
  c.scale(px, px); c.lineJoin = 'round';
  const tige = (col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, d.base - 0.02); c.quadraticCurveTo(0.012, d.base + 0.08, 0.035, d.base + 0.17); c.stroke() };
  if (contour) { tige(T.nerv, 0.1); c.strokeStyle = T.nerv; c.lineWidth = 0.068; c.stroke(d.chemin) }   // liseré clair sous la feuille
  if (rendu === 'aplat') {
    tige(T.bord, 0.05); c.fillStyle = T.base; c.fill(d.chemin); c.strokeStyle = T.bord; c.lineWidth = 0.032; c.stroke(d.chemin);
    c.strokeStyle = T.bord; nervures(c, d, 0.03);
  } else if (rendu === 'papier') {   // deux pans pliés le long de la nervure
    tige(T.fonce, 0.045); c.fillStyle = T.clair; c.fill(d.chemin);
    c.save(); c.clip(d.chemin); c.fillStyle = T.base; c.fillRect(0, -0.6, 0.6, 1.2); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.014; c.stroke(d.chemin);
  } else {   // relief : lumière en haut à gauche, limbe bombé, nervures claires, taches
    tige(T.fonce, 0.042);
    let g = c.createLinearGradient(-0.3, -0.4, 0.3, 0.35); g.addColorStop(0, T.clair); g.addColorStop(0.45, T.base); g.addColorStop(1, T.fonce); c.fillStyle = g; c.fill(d.chemin);
    c.save(); c.clip(d.chemin);
    g = c.createLinearGradient(0, 0, 0.16, 0); g.addColorStop(0, 'rgba(0,0,0,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, -0.6, 0.6, 1.2);
    const rnd = hasard(forme.length * 7 + 3);
    for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? 'rgba(80,30,0,.13)' : 'rgba(255,255,220,.16)'; c.beginPath(); c.arc((rnd() - 0.5) * 0.8, (rnd() - 0.55) * 0.9, 0.008 + rnd() * 0.022, 0, TAU); c.fill() }
    if (d.bombe) {   // volume : bord creusé d'ombre, reflet sur le flanc éclairé
      g = c.createRadialGradient(-0.06, -0.06, 0.12, 0, 0, 0.46); g.addColorStop(0, 'rgba(20,60,0,0)'); g.addColorStop(0.6, 'rgba(20,60,0,.05)'); g.addColorStop(1, 'rgba(20,60,0,.42)'); c.fillStyle = g; c.fillRect(-0.6, -0.6, 1.2, 1.2);
      c.save(); c.translate(-0.15, -0.06); c.rotate(0.22); c.scale(0.42, 1); g = c.createRadialGradient(0, 0, 0, 0, 0, 0.22); g.addColorStop(0, 'rgba(255,255,235,.75)'); g.addColorStop(1, 'rgba(255,255,235,0)'); c.fillStyle = g; c.fillRect(-0.3, -0.3, 0.6, 0.6); c.restore();
    }
    c.strokeStyle = T.nerv; c.globalAlpha = 0.85; nervures(c, d, 0.022); c.globalAlpha = 1;
    c.strokeStyle = T.bord; c.globalAlpha = 0.55; c.lineWidth = 0.045; c.stroke(d.chemin); c.restore();
  }
  cache.set(k, f); return f;
}
// Feuille de la forme donnée, centrée en (x, y), pointe à l'angle a (radians, 0 = haut).
export function feuille(c, forme, x, y, a, taille, { rendu = 'relief', ombre = true, contour = false, alpha = 1, echelle = 1 } = {}) {
  if (alpha <= 0 || echelle <= 0) return;
  const m = c.getTransform(), px = Math.max(8, Math.round(taille * Math.hypot(m.a, m.b) / 4) * 4), n = taille * 1.5 * echelle;
  const pose = (img, dx, dy, al) => { c.save(); c.globalAlpha *= al; c.translate(x + dx, y + dy); c.rotate(a); c.drawImage(img, -n / 2, -n / 2, n, n); c.restore() };
  if (ombre) pose(image(forme, 'ombre', px), taille * 0.05, taille * 0.11, alpha * 0.5);
  pose(image(forme, rendu, px, contour), 0, 0, alpha);
}

// ---------- La rivière : fond peint une fois, reflets animés ----------
const fonds = new Map();
export function eau(c, l, h, t = 0) {
  const m = c.getTransform().a, k = `${Math.round(l)}|${Math.round(h)}|${m.toFixed(2)}`;
  if (!fonds.has(k)) {
    if (fonds.size > 24) fonds.clear();
    const f = document.createElement('canvas'); f.width = Math.max(1, Math.ceil(l * m)); f.height = Math.max(1, Math.ceil(h * m));
    const x = f.getContext('2d'), rnd = hasard(5), e = Math.max(0.35, Math.min(1, l / 340)); x.scale(m, m);
    let g = x.createLinearGradient(0, 0, l * 0.4, h); g.addColorStop(0, '#1c4a55'); g.addColorStop(0.5, '#133943'); g.addColorStop(1, '#0c2832'); x.fillStyle = g; x.fillRect(0, 0, l, h);
    for (let i = 0; i < Math.min(130, l * h / (2100 * e * e)); i++) {   // galets du lit, sous l'eau
      const r = (7 + rnd() * 19) * e, px = rnd() * l, py = rnd() * h; x.save(); x.translate(px, py); x.rotate(rnd() * TAU);
      g = x.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r); g.addColorStop(0, ['#4d7f80', '#5c7f74', '#3f6e78'][i % 3]); g.addColorStop(1, '#14373f'); x.globalAlpha = 0.16 + rnd() * 0.16; x.fillStyle = g;
      x.beginPath(); x.ellipse(0, 0, r, r * (0.6 + rnd() * 0.25), 0, 0, TAU); x.fill(); x.restore();
    }
    g = x.createRadialGradient(l / 2, h * 0.45, Math.min(l, h) * 0.25, l / 2, h / 2, Math.hypot(l, h) * 0.6); g.addColorStop(0, 'rgba(4,16,22,0)'); g.addColorStop(1, 'rgba(4,16,22,.55)'); x.fillStyle = g; x.fillRect(0, 0, l, h);
    fonds.set(k, f);
  }
  c.drawImage(fonds.get(k), 0, 0, l, h);
  c.save(); c.lineCap = 'round'; c.strokeStyle = '#bfeef0'; const rnd = hasard(21), e = Math.max(0.35, Math.min(1, l / 340));   // reflets sur place : ils n'indiquent aucun sens
  for (let i = 0; i < 16; i++) { const x = rnd() * l, y = rnd() * h, r = (10 + rnd() * 20) * e, a = rnd() * TAU, s = Math.sin(t * (0.6 + rnd()) + rnd() * TAU);
    c.globalAlpha = 0.05 + 0.07 * (s + 1) / 2; c.lineWidth = 1.6 * e; c.beginPath(); c.arc(x, y, r * (1 + 0.08 * s), a, a + 1.1); c.stroke() }
  c.restore();
}

// ---------- Un groupe de feuilles : même type, même pointe, même dérive ----------
// Places tirées une fois, écartées les unes des autres ; le groupe boucle d'un bord à l'autre.
export function groupe(e, l, h, style = STYLE, rnd = Math.random) {
  const m = style.taille * 0.75, W = l + 2 * m, H = h + 2 * m, pts = [];
  const loin = (a, b) => { let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy); return Math.hypot(dx, dy) };
  for (let i = 0; i < style.nombre; i++) {
    let mieux = null, best = -1;
    for (let k = 0; k < 24; k++) { const p = { x: rnd() * W, y: rnd() * H }, d = pts.length ? Math.min(...pts.map(q => loin(p, q))) : 1; if (d > best) { best = d; mieux = p } }
    pts.push({ ...mieux, a: (rnd() * 2 - 1), s: 0.9 + rnd() * 0.2, ph: rnd() * TAU });
  }
  return { ...e, pts, W, H, m };
}
// t : âge du groupe (s) ; effet : null | 'emporte' | 'tourbillon' | 'coule' | 'tremble' ; p : avancement de l'effet (0 à 1) ; sens : direction du geste
export function dessinerGroupe(c, g, t, style = STYLE, { effet = null, p = 0, sens = 0, alpha = 1 } = {}) {
  const [vx, vy] = VEC[g.derive], [gx, gy] = VEC[sens], forme = style[g.type], v = style.vitesse, mod = (x, n) => ((x % n) + n) % n;
  const cx = g.W / 2 - g.m, cy = g.H / 2 - g.m, ent = lisse(t / 0.18);
  for (const q of g.pts) {
    let x = mod(q.x + vx * v * t, g.W) - g.m, y = mod(q.y + vy * v * t, g.H) - g.m, al = alpha * ent, ech = q.s * (0.86 + 0.14 * ent);
    let a = g.pointe * Math.PI / 2 + (q.a * style.desordre + Math.sin(t * 1.7 + q.ph) * style.desordre * 0.35) * Math.PI / 180;
    if (style.courant) {   // filets d'eau derrière la feuille : ils suivent la dérive
      const T = style.taille; c.save(); c.strokeStyle = '#d8f6f5'; c.lineCap = 'round'; c.lineWidth = Math.max(0.8, T * 0.028);
      for (const s of [-1, 1]) { const o = T * 0.2 * s, d1 = T * 0.62, d2 = T * (1 + 0.1 * Math.sin(t * 4 + q.ph + s)); c.globalAlpha = 0.3 * al * (1 - p);
        c.beginPath(); c.moveTo(x - vx * d1 - vy * o, y - vy * d1 + vx * o); c.lineTo(x - vx * d2 - vy * o * 1.25, y - vy * d2 + vx * o * 1.25); c.stroke() }
      c.restore();
    }
    if (effet === 'emporte') { const k = p * p * style.taille * 5; x += gx * k; y += gy * k; al *= 1 - lisse(p) }
    if (effet === 'tourbillon') { const k = lisse(p), dx = x - cx, dy = y - cy, r = k * 2.4; x = cx + (dx * Math.cos(r) - dy * Math.sin(r)) * (1 - k); y = cy + (dx * Math.sin(r) + dy * Math.cos(r)) * (1 - k); a += r; ech *= 1 - 0.7 * k; al *= 1 - k * k }
    if (effet === 'coule') { ech *= 1 - 0.45 * p; al *= 1 - lisse(p); y += p * style.taille * 0.12 }
    if (effet === 'tremble') { x += Math.sin(p * 30) * style.taille * 0.09 * (1 - p); al *= 1 - lisse((p - 0.45) / 0.55) }
    feuille(c, forme, x, y, a, style.taille, { rendu: style.rendu, ombre: style.ombre, contour: style.contour, alpha: al, echelle: ech });
  }
}

// ---------- Repères : flèche de réponse, doigt, marque ----------
export function fleche(c, x, y, dir, L, couleur = '#fff') {
  c.save(); c.translate(x, y); c.rotate(dir * Math.PI / 2); c.lineCap = c.lineJoin = 'round';
  for (const [w, col] of [[L * 0.2, 'rgba(4,16,22,.65)'], [L * 0.1, couleur]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, L / 2); c.lineTo(0, -L / 2); c.moveTo(-L * 0.26, -L * 0.22); c.lineTo(0, -L / 2); c.lineTo(L * 0.26, -L * 0.22); c.stroke() }
  c.restore();
}
export function doigt(c, x, y, r, alpha = 1) { c.save(); c.globalAlpha = alpha; c.fillStyle = 'rgba(255,255,255,.28)'; c.strokeStyle = '#fff'; c.lineWidth = r * 0.16; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.restore() }
export function marque(c, x, y, ok, texte, taille = 26, alpha = 1) {
  c.save(); c.globalAlpha = alpha; c.font = `700 ${taille}px Fredoka, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(4,16,22,.85)'; c.lineWidth = taille * 0.24; c.strokeText(texte, x, y); c.fillStyle = ok ? '#5fe0a0' : '#ff7a6b'; c.fillText(texte, x, y); c.restore();
}

// ---------- Annonces : « Prêt ? », niveau de Rapides ----------
export function annonce(c, x, y, texte, couleur, alpha = 1, taille = 34, police = 'Fredoka, system-ui, sans-serif') {
  c.save(); c.globalAlpha = alpha; c.font = `700 ${taille}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(4,16,22,.85)'; c.lineWidth = taille * 0.24; c.strokeText(texte, x, y); c.fillStyle = couleur; c.fillText(texte, x, y); c.restore();
}

// ---------- Sélecteur du bas : Orientation | Déplacement, la règle du groupe est allumée (choix de Ryukro, 26/12/2026) ----------
const ICONE_O = new Path2D('M22 12C17 5.5 9.5 4.5 7 12c2.5 7.5 10 6.5 15 0zM2 12h13'), ICONE_D = new Path2D('M9 12h12M15.5 6.5 21 12l-5.5 5.5M2 7.5h6M2 16.5h6');
const barre = (c, x, y, w, h) => { const r = h / 2; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() };
// pos : place de la partie allumée (0 = Orientation, 1 = Déplacement) ; pulse : 0 à 1 après une erreur ; fixe : sans mouvement (réglage du système)
export function selecteur(c, l, h, type, { pos = type === 'verte' ? 0 : 1, alpha = 1, pulse = 0, fixe = false, ech = 1, police = 'Fredoka, system-ui, sans-serif' } = {}) {
  if (alpha <= 0) return;
  const w = Math.min(l - 20 * ech, 400 * ech), H = 52 * ech, x = (l - w) / 2, y = h - 14 * ech - H, m = 4 * ech, demi = (w - 2 * m) / 2, vert = type === 'verte';
  c.save(); c.globalAlpha *= alpha; c.lineJoin = c.lineCap = 'round';
  barre(c, x, y, w, H); c.fillStyle = 'rgba(8,26,34,.86)'; c.fill(); c.strokeStyle = '#2f5561'; c.lineWidth = 2 * ech; c.stroke();
  c.save(); const px = x + m + pos * demi, k = pulse > 0 && !fixe ? 1 + 0.09 * Math.abs(Math.sin(pulse * TAU)) : 1;
  c.translate(px + demi / 2, y + H / 2); c.scale(k, k); barre(c, -demi / 2, -H / 2 + m, demi, H - 2 * m);
  c.fillStyle = vert ? '#a6e64a' : '#ff9a4d'; c.fill(); c.strokeStyle = pulse > 0 && fixe ? '#fff' : vert ? '#eaff9e' : '#ffe3a6'; c.lineWidth = (pulse > 0 && fixe ? 4 : 2) * ech; c.stroke(); c.restore();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  [['Orientation', ICONE_O, vert, '#10240a'], ['Déplacement', ICONE_D, !vert, '#2a0d02']].forEach(([mot, icone, actif, encre], i) => {
    const ic = 22 * ech, ecart = 7 * ech; let t = 17 * ech; c.font = `600 ${t}px ${police}`;
    let lt = c.measureText(mot).width; const place = demi - 16 * ech - ic - ecart; if (lt > place) { t *= place / lt; c.font = `600 ${t}px ${police}`; lt = place }   // jamais coupé ni replié
    const x0 = x + m + i * demi + (demi - ic - ecart - lt) / 2; c.fillStyle = c.strokeStyle = actif ? encre : '#a9c2c8';
    c.fillText(mot, x0 + ic + ecart, y + H / 2 + ech);
    c.save(); c.translate(x0, y + H / 2 - ic / 2); c.scale(ic / 24, ic / 24); c.lineWidth = 2.2; c.stroke(icone); c.restore();
  });
  c.restore();
}

// ---------- Compteur de l'objectif (Niveaux) : « 42 / 60 », en haut de la zone de jeu ----------
export function compteur(c, l, n, but, { couleur = '#ff9d5c', police = 'Fredoka, system-ui, sans-serif', reste = null } = {}) {   // reste : secondes restantes (Rapides)
  const w = reste == null ? 148 : 214, h = 38, x = (l - w) / 2, y = 12, k = cl(n / but);
  c.save(); barre(c, x, y, w, h); c.fillStyle = 'rgba(8,26,34,.86)'; c.fill(); c.strokeStyle = '#2f5561'; c.lineWidth = 2; c.stroke();
  c.textBaseline = 'middle'; c.font = `600 20px ${police}`; const a = String(n), b = ` / ${but}`, la = c.measureText(a).width; c.font = `600 15px ${police}`; const lb = c.measureText(b).width, x0 = reste == null ? l / 2 - (la + lb) / 2 : x + 22;
  c.textAlign = 'left'; c.fillStyle = '#a9c2c8'; c.fillText(b, x0 + la, y + 16.5); c.font = `600 20px ${police}`; c.fillStyle = '#e8f1fb'; c.fillText(a, x0, y + 16);
  if (reste != null) { const s = Math.ceil(Math.max(0, reste)); c.textAlign = 'right'; c.fillStyle = s <= 10 ? '#ff8f80' : '#e8f1fb'; c.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, x + w - 22, y + 16) }
  c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = '#2f5561'; c.beginPath(); c.moveTo(x + 22, y + h - 8); c.lineTo(x + w - 22, y + h - 8); c.stroke();
  if (k > 0) { c.strokeStyle = couleur; c.beginPath(); c.moveTo(x + 22, y + h - 8); c.lineTo(x + 22 + (w - 44) * k, y + h - 8); c.stroke() }
  c.restore();
}

// ---------- Rapides : passage d'un niveau à l'autre. Une vague d'eau vive traverse l'écran ----------
// p : 0 à 1 ; plus forte à chaque niveau ; fixe : simple fondu. (Vie perdue : asec, plus bas.)
let mousse = null;
const ecume = () => { if (mousse) return mousse; mousse = document.createElement('canvas'); mousse.width = mousse.height = 64; const x = mousse.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(236,252,252,.7)'); g.addColorStop(1, 'rgba(220,246,248,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return mousse };
export function rapides(c, l, h, p, { niveau = 2, objectif = 33, saut = 0, fixe = false, couleur = '#ff9d5c', police = 'Fredoka, system-ui, sans-serif' } = {}) {
  const force = 0.4 + 0.6 * cl((niveau - 1) / 19), rnd = hasard(31), m = 90, H = h + 2 * m, mod = (y, n) => ((y % n) + n) % n;
  const d = fixe ? 0 : h * (1.7 + 1.7 * force) * lisse(p), elan = fixe ? 0.35 : Math.sin(Math.PI * cl(p));   // le courant s'emballe, puis retombe
  const bas = fixe ? h + m : -70 + (h + 140) * lisse(p / 0.2), haut = fixe ? -m : -70 + (h + 140) * lisse((p - 0.84) / 0.16);   // front et queue de la vague
  const onde = (x, k) => 9 * Math.sin(x * 0.045 + k) + 5 * Math.sin(x * 0.11 - k * 2), E = ecume(), bulle = (x, y, r, al) => { c.globalAlpha = al * voile; c.drawImage(E, x - r, y - r, 2 * r, 2 * r) };
  const voile = fixe ? lisse(p / 0.15) * (1 - lisse((p - 0.85) / 0.15)) : 1;
  c.save(); c.save(); c.beginPath(); c.moveTo(0, haut + onde(0, 1)); for (let x = 0; x <= l + 12; x += 12) c.lineTo(x, haut + onde(x, 1)); for (let x = l + 12; x >= -12; x -= 12) c.lineTo(x, bas + onde(x, 4)); c.closePath(); c.clip();
  c.globalAlpha = voile; const g = c.createLinearGradient(0, 0, l, h); for (const [k, q] of ['#14606d', '#2b8d99', '#124f5c'].entries()) g.addColorStop(k / 2, q); c.fillStyle = g; c.fillRect(0, 0, l, h);
  if (!fixe) c.translate(Math.sin(p * 70) * 3 * force * elan, 0);
  const R = [[0.16, 0.1, 40], [0.86, 0.36, 46], [0.3, 0.62, 34], [0.74, 0.86, 38]].map(([x, y, r]) => ({ x: x * l, y: mod(y * H + d, H) - m, r }));
  const devie = (x, y) => { let q = 0; for (const o of R) { const u = (x - o.x) / (o.r * 1.4), w = (y - o.y) / (o.r * 1.7); q += Math.tanh((x - o.x) / (o.r * 0.45)) * o.r * 1.05 * Math.exp(-u * u - w * w) } return x + q };   // l'eau contourne les rochers
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#effdfd';
  for (let i = 0; i < 46 + 44 * force; i++) { const x = rnd() * l, y = mod(rnd() * H + d * (0.85 + rnd() * 0.5), H) - m, L = 22 + (50 + 130 * force) * elan * (0.5 + rnd() * 0.7);   // filets d'eau vive
    c.globalAlpha = voile * (0.16 + rnd() * 0.42); c.lineWidth = 1.2 + rnd() * 3.2; c.beginPath(); for (let k = 0; k <= 6; k++) { const yy = y - L * k / 6, xx = devie(x + 5 * Math.sin(yy * 0.03 + i), yy); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy) } c.stroke() }
  for (let i = 0; i < 14 + 60 * force * force; i++) { const y = mod(rnd() * H + d * (0.9 + rnd() * 0.25), H) - m, x = devie(rnd() * l, y), r = 9 + rnd() * 22; bulle(x, y, r, 0.35 + rnd() * 0.3); bulle(x + r * 0.8, y - r * 0.5, r * 0.6, 0.4) }
  for (const o of R) { for (let k = 0; k < 9; k++) { const a = Math.PI * (1.02 + 0.96 * k / 8); bulle(o.x + Math.cos(a) * o.r * 1.05, o.y + Math.sin(a) * o.r * 0.82, o.r * (0.34 + 0.12 * Math.sin(k * 2.3 + d * 0.05)), 0.9) }
    c.globalAlpha = voile; const q = c.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.35, 2, o.x, o.y, o.r); q.addColorStop(0, '#6d7f83'); q.addColorStop(0.6, '#3c4c52'); q.addColorStop(1, '#1f2c32'); c.fillStyle = q; c.beginPath(); c.ellipse(o.x, o.y, o.r, o.r * 0.78, 0.2, 0, TAU); c.fill();
    for (let k = 1; k <= 4; k++) bulle(o.x + Math.sin(k * 2 + d * 0.03) * 7, o.y + o.r * (0.75 + k * 0.42), o.r * (0.5 - k * 0.08), 0.5 - k * 0.09) }   // sillage
  c.globalAlpha = 1; for (let i = 0; i < 6; i++) { const y = mod(rnd() * H + d * 1.15, H) - m, x = devie((i + 0.5) / 6 * l + Math.sin(d * 0.012 + i) * 16, y); feuille(c, STYLE[i % 2 ? 'orange' : 'verte'], x, y, rnd() * TAU + d * 0.009 * (i % 2 ? 1 : -1), 56, { contour: true, alpha: voile }) }   // feuilles ballottées
  c.restore();
  if (!fixe) for (const [y, k] of [[bas, 4], [haut, 1]]) if (y > -60 && y < h + 60) for (let x = -8; x < l + 20; x += 15) { const q = 0.5 + 0.5 * Math.sin(x * 1.7 + k + d * 0.03); bulle(x, y + onde(x, k), 16 + 13 * q, 0.95); bulle(x + 6, y + onde(x, k) + (k === 4 ? -20 : 20), 11 + 10 * (1 - q), 0.6) }   // crêtes d'écume
  c.restore();
  const al = lisse((p - 0.13) / 0.07) * (1 - lisse((p - 0.86) / 0.06)), lignes = [[`Niveau ${niveau}`, 56, couleur], [`Objectif : ${objectif} en 1 min`, 23, '#e8f1fb']];
  if (saut) lignes.unshift([`★ Niveau ${saut} sauté : +1 000`, 21, '#ffd64a']);
  panneau(c, l, h, lignes, al, { bord: saut ? '#ffd64a' : '#7fd8de', police });
}
// Panneau de texte d'un passage : fond sombre opaque, lignes [texte, taille, couleur], centré un peu au-dessus du milieu ; vies : { reste, total } en feuilles
function panneau(c, l, h, lignes, al, { bord, police, vies = null }) {
  if (al <= 0) return;
  const w = Math.min(l - 36, 330), H = 34 + lignes.reduce((n, [, t]) => n + t * 1.42, 0) + (vies ? 62 : 0), x = (l - w) / 2, y0 = h * 0.43 - H / 2, r = 24;
  c.save(); c.globalAlpha = al; c.beginPath(); c.moveTo(x + r, y0); c.arcTo(x + w, y0, x + w, y0 + H, r); c.arcTo(x + w, y0 + H, x, y0 + H, r); c.arcTo(x, y0 + H, x, y0, r); c.arcTo(x, y0, x + w, y0, r); c.closePath();
  c.fillStyle = 'rgba(6,20,28,.9)'; c.fill(); c.strokeStyle = bord; c.lineWidth = 3; c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle';
  let y = y0 + 17; for (const [mot, t, col] of lignes) { let k = t; c.font = `700 ${k}px ${police}`; const lt = c.measureText(mot).width; if (lt > w - 28) { k *= (w - 28) / lt; c.font = `700 ${k}px ${police}` } c.fillStyle = col; c.fillText(mot, l / 2, y + t * 0.74); y += t * 1.42 }
  if (vies) for (let i = 0; i < vies.total; i++) feuille(c, STYLE.orange, l / 2 + (i - (vies.total - 1) / 2) * 56, y + 30, 0, 46, { rendu: i < vies.reste ? 'relief' : 'sec', contour: i < vies.reste, ombre: false, alpha: i < vies.reste ? 1 : 0.55 });
  c.restore();
}

// ---------- Rivière à sec : une vie perdue (idée de Ryukro, 26/12/2026). L'eau se retire, la vase craquelle, puis l'eau revient ----------
let vase = null;
export function asec(c, l, h, p, { niveau = 1, vies = 2, total = 3, fixe = false, police = 'Fredoka, system-ui, sans-serif' } = {}) {
  const voile = fixe ? lisse(p / 0.12) * (1 - lisse((p - 0.88) / 0.12)) : 1, eauP = fixe ? 0 : 1 - lisse(p / 0.26) + lisse((p - 0.84) / 0.16), sec = lisse((p - 0.08) / 0.3) * (1 - lisse((p - 0.84) / 0.12)), pas = 50;
  const cle = `${Math.round(l)}|${Math.round(h)}`;
  if (vase?.cle !== cle) { const rnd = hasard(77), nx = Math.ceil(l / pas) + 2, ny = Math.ceil(h / pas) + 2, V = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [(i - 0.7 + (j % 2) * 0.45 + (rnd() - 0.5) * 0.62) * pas, (j - 0.7 + (rnd() - 0.5) * 0.62) * pas]));
    vase = { cle, plaques: [], galets: [], feuilles: [] };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]], T = rnd() < 0.5 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [q]; for (const t of T) vase.plaques.push({ t, x: t.reduce((n, v) => n + v[0], 0) / t.length, y: t.reduce((n, v) => n + v[1], 0) / t.length, k: rnd() }) }
    for (let i = 0; i < 15; i++) vase.galets.push([rnd() * l, rnd() * h, 7 + rnd() * 15, rnd() * TAU]);
    for (let i = 0; i < 8; i++) vase.feuilles.push([(i % 2 ? 0.62 + rnd() * 0.34 : 0.04 + rnd() * 0.34) * l, (i + 0.2 + rnd() * 0.6) / 8 * h, rnd() * TAU, i % 2 ? 'orange' : 'verte']) }
  c.save(); c.globalAlpha = voile; c.fillStyle = '#3a2413'; c.fillRect(0, 0, l, h);
  for (const q of vase.plaques) { const o = 1 - 0.035 - 0.1 * sec * (0.6 + 0.6 * q.k); c.fillStyle = ['#b98d5a', '#c39964', '#ad7f4d', '#b58755'][Math.floor(q.k * 4)]; c.beginPath(); q.t.forEach(([x, y], i) => { const X = q.x + (x - q.x) * o, Y = q.y + (y - q.y) * o; i ? c.lineTo(X, Y) : c.moveTo(X, Y) }); c.closePath(); c.fill() }   // plaques de vase, qui s'écartent en séchant
  for (const [x, y, r, a] of vase.galets) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(40,22,8,.35)'; c.beginPath(); c.ellipse(2, 4, r, r * 0.72, 0, 0, TAU); c.fill(); const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r); g.addColorStop(0, '#d9cbb4'); g.addColorStop(1, '#8b7a63'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * 0.72, 0, 0, TAU); c.fill(); c.restore() }
  c.globalAlpha = voile * 0.62 * (1 - sec); c.fillStyle = '#23190f'; c.fillRect(0, 0, l, h); c.globalAlpha = voile;   // vase encore mouillée, sombre
  for (const [x, y, a, type] of vase.feuilles) { feuille(c, STYLE[type], x, y, a, 58, { contour: false, alpha: 1 - sec }); feuille(c, STYLE[type], x, y, a, 58 * (1 - 0.12 * sec), { rendu: 'sec', alpha: sec }) }
  if (eauP > 0.01) {   // il ne reste qu'un filet d'eau, puis plus rien
    const bord = (y, s) => l * 0.5 + 26 * Math.sin(y * 0.011 + 1) * (1 - eauP) + s * (eauP * l * 0.66 + (7 * Math.sin(y * 0.05 + s) + 4 * Math.sin(y * 0.13)) * Math.min(1, eauP * 5));
    c.save(); c.beginPath(); for (let y = -10; y <= h + 10; y += 10) y < 0 ? c.moveTo(bord(y, -1), y) : c.lineTo(bord(y, -1), y); for (let y = h + 10; y >= -10; y -= 10) c.lineTo(bord(y, 1), y); c.closePath(); c.save(); c.clip(); eau(c, l, h, p * 3); c.restore();
    c.strokeStyle = 'rgba(232,250,250,.6)'; c.lineWidth = 3; c.stroke(); c.restore();
  }
  c.restore();
  const der = vies <= 0;
  panneau(c, l, h, [['À sec !', 52, '#ffc98a'], ['Temps écoulé : une vie perdue', 20, '#f3e6d3'], [der ? 'C’était la dernière' : `On reprend le niveau ${niveau}`, 20, '#f3e6d3']], lisse((p - 0.13) / 0.07) * (1 - lisse((p - 0.86) / 0.06)), { bord: '#d9a066', police, vies: { reste: vies, total } });
}

// ---------- Cartes du tutoriel (k = 0, 1, 2), partagées par la maquette et le jeu : un groupe, le doigt, les feuilles emportées ----------
const scenes = new Map();
const TUTO = [[['verte', 1, 2]], [['orange', 0, 3]], [['verte', 0, 1], ['orange', 2, 1], ['orange', 3, 0]]];
export function sceneTuto(c, l, h, k, t, style = STYLE) {
  const bar = l > 200, hf = bar ? h - 46 : h;   // les feuilles restent au-dessus du sélecteur
  const st = { ...style, taille: Math.min(style.taille, l / 4.2, hf * 0.42), nombre: 6, vitesse: style.vitesse * 0.6 }, u = t % 3, n = Math.floor(t / 3) % TUTO[k].length;
  const [type, pointe, derive] = TUTO[k][n], e = { type, pointe, derive }, cle = `${k}|${n}|${Math.round(l)}|${Math.round(h)}|${st.taille}`;
  if (!scenes.has(cle)) { if (scenes.size > 40) scenes.clear(); scenes.set(cle, groupe(e, l, hf, st, hasard(k * 7 + n + 9))) }
  const r = reponse(e), v = VEC[r], L = Math.min(l, hf) * 0.28, q = lisse((u - 1.4) / 0.8), al = lisse((u - 1.1) / 0.3) * (1 - lisse((u - 2.3) / 0.3));
  eau(c, l, h, t); dessinerGroupe(c, scenes.get(cle), u, st, { effet: u > 2.2 ? 'emporte' : null, p: cl((u - 2.2) / 0.6), sens: r });
  if (bar) selecteur(c, l, h, type, { ech: 0.72, alpha: lisse(u / 0.2) });
  doigt(c, l / 2 + v[0] * L * (2 * q - 1), hf / 2 + v[1] * L * (2 * q - 1), 15, al);
}

// ---------- Accueil : la rivière emporte des feuilles des deux types, qui tournent lentement ----------
export function accueil(rnd = Math.random) {
  const F = Array.from({ length: 13 }, (_, i) => ({ type: i % 2 ? 'orange' : 'verte', x: ((i * 5) % 13 + 0.2 + rnd() * 0.6) / 13, y: (i + rnd() * 0.6) / 13, v: 24 + rnd() * 8, a: rnd() * TAU, va: (rnd() - 0.5) * 0.3, s: 0.8 + rnd() * 0.5, ph: rnd() * TAU }));
  return (c, l, h, t) => {
    eau(c, l, h, t); const m = 64, H = h + 2 * m;
    for (const f of F) feuille(c, STYLE[f.type], f.x * l + Math.sin(t * 0.35 + f.ph) * 16, (f.y * H + f.v * t) % H - m, f.a + f.va * t, m * f.s, { contour: STYLE.contour });
  };
}

// Objet des vies : une feuille d'érable, dans un carré de 24 × 24
const VIE = [...ERABLE, ...ERABLE.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => `${(12 + x * 25).toFixed(1)} ${(13.6 + y * 25).toFixed(1)}`).join('L');
export const VIE_SVG = `<path d="M${VIE}z"/><path d="M11.2 19.4h1.6l.5 3.6h-1.6z"/>`;

// ---------- Vignette du hub (≈ 102 × 84) : boucle de 4 s, une feuille de chaque type à tour de rôle ----------
export function vignette(c, l, h, t, style = STYLE) {
  eau(c, l, h, t);
  const k = Math.floor(t / 2) % 2, u = (t % 2) / 2, type = k ? 'orange' : 'verte', al = lisse(u / 0.12) * lisse((1 - u) / 0.12), x = l / 2 + (u - 0.5) * l * 0.42;
  c.save(); c.globalAlpha = 0.45 * al; c.strokeStyle = '#d8f6f5'; c.lineCap = 'round'; c.lineWidth = 1.6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x - 24, h / 2 + s * 9); c.lineTo(x - 36, h / 2 + s * 11); c.stroke() } c.restore();
  feuille(c, style[type], x, h / 2, k ? 0 : Math.PI / 2, 52, { rendu: style.rendu, ombre: style.ombre, contour: style.contour, alpha: al });
}
