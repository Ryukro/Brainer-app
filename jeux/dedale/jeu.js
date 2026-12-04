// Dédale — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/dedale/fiche.md. Logique pure dans coeur.js ; ici : décor, rendu, animations, saisie, horloge.
// Le cadre tient le bandeau, les vies, la pause, la fin et les stats. Maquette : jeux/dedale/maquette.html.
import * as C from './coeur.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const OUVERTURE = 1.75, PIEGE = 1.1, GLISSE = 1.05, TRESOR = 3.2, TOTEM = 2.3, MORT = 3.7;
const MARGE = 16, HAUT = 30, BAS = 60;   // marges par défaut de la zone (le décor les remplace)
const { DX, DY } = C;
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };

// ---------- Géométrie d'une salle dans un rectangle ----------
function geometrie(s, l, h, haut, bas, marge = MARGE) {
  const t = s.t, S = Math.max(60, Math.min(l - 2 * marge, h - haut - bas - 2 * marge)), c = S / t;
  const ox = (l - S) / 2, oy = haut + marge + Math.max(0, (h - haut - bas - 2 * marge - S) / 2), w = Math.max(4, c * 0.26);
  const G = { l, h, S, c, ox, oy, w, t };
  G.cen = i => [ox + (i % t + 0.5) * c, oy + (Math.floor(i / t) + 0.5) * c];
  const porte = (i, d) => s.portes.some(o => o.c === i && o.s === d), gr = s.grille;
  G.rects = [];
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
    const i = y * t + x, X = ox + x * c, Y = oy + y * c;
    if (!(s.op[i] & 1) && !porte(i, 0) && !(gr && i === gr.b && gr.d === 2)) G.rects.push([X - w / 2, Y - w / 2, c + w, w, i, y > 0 ? i - t : -1]);
    if (!(s.op[i] >> 3 & 1) && !porte(i, 3) && !(gr && i === gr.b && gr.d === 1)) G.rects.push([X - w / 2, Y - w / 2, w, c + w, i, x > 0 ? i - 1 : -1]);
    if (y === t - 1 && !porte(i, 2)) G.rects.push([X - w / 2, Y + c - w / 2, c + w, w, i, -1]);
    if (x === t - 1 && !porte(i, 1)) G.rects.push([X + c - w / 2, Y - w / 2, w, c + w, i, -1]);
  }
  G.portes = s.portes.map(o => {
    const [x, y] = G.cen(o.c), gx = x + DX[o.s] * c / 2, gy = y + DY[o.s] * c / 2;
    return { gx, gy };
  });
  if (gr) { const bx = gr.b % t, by = Math.floor(gr.b / t); G.grille = { x: ox + (bx + (gr.d === 1 ? 0 : 0.5)) * c, y: oy + (by + (gr.d === 2 ? 0 : 0.5)) * c } }
  G.lanternes = s.lanternes.map(lt => {   // accrochée au premier muret de sa case
    const [x, y] = G.cen(lt.c), k = c / 2 - w / 2 - 3, d = [0, 1, 2, 3].find(d => !(s.op[lt.c] >> d & 1) && !s.portes.some(o => o.c === lt.c && o.s === d));
    return d == null ? [x + k, y - k] : [x + DX[d] * k, y + DY[d] * k];
  });
  return G;
}

// ---------- Décor fixe d'une salle (sol, gravats), peint une fois ----------
function peindreSol(G, dpr, rnd = Math.random) {
  const f = document.createElement('canvas'); f.width = Math.ceil(G.l * dpr); f.height = Math.ceil(G.h * dpr);
  const x = f.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { l, h, ox, oy, S, c, t } = G;
  const g = x.createRadialGradient(l / 2, h / 2, 40, l / 2, h / 2, Math.max(l, h) * 0.8);
  g.addColorStop(0, '#4a3523'); g.addColorStop(1, '#1f1610'); x.fillStyle = g; x.fillRect(0, 0, l, h);
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${120 + rnd() * 30 | 0},${86 + rnd() * 20 | 0},52,.18)`; x.beginPath(); x.ellipse(rnd() * l, rnd() * h, 60 + rnd() * 90, 14 + rnd() * 20, rnd() - 0.5, 0, 7); x.fill() }
  for (let i = 0; i < 26; i++) {
    const px = rnd() * l, py = rnd() * h; if (px > ox - 14 && px < ox + S + 14 && py > oy - 14 && py < oy + S + 14) continue;
    x.save(); x.translate(px, py); x.rotate(rnd() * 3); const s = 4 + rnd() * 9;
    x.fillStyle = '#3b281a'; x.fillRect(-s / 2 + 2, -s / 2 + 2, s, s * 0.7); x.fillStyle = rnd() < 0.5 ? '#a8804f' : '#8f6a40'; x.fillRect(-s / 2, -s / 2, s, s * 0.7); x.restore();
  }
  x.fillStyle = '#6f5236'; x.fillRect(ox, oy, S, S);
  const dalles = ['#8c6b47', '#86663f', '#93714c', '#7f6040'];
  for (let i = 0; i < t * t; i++) {
    const X = ox + (i % t) * c, Y = oy + Math.floor(i / t) * c;
    x.fillStyle = dalles[Math.floor(rnd() * 4)]; x.fillRect(X + 1.5, Y + 1.5, c - 3, c - 3);
    x.strokeStyle = 'rgba(60,40,22,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X + c * 0.5, Y + 1.5); x.lineTo(X + c * 0.5, Y + c - 1.5); x.stroke();
  }
  for (let i = 0; i < 500; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,230,190,.08)' : 'rgba(40,25,12,.12)'; x.fillRect(ox + rnd() * S, oy + rnd() * S, 1.4, 1.4) }
  return f;
}

// ---------- Dessin ----------
// Vue d'une salle : la salle (coeur), sa géométrie, son sol, l'état des lanternes et de la lumière.
function vue(s, l, h, dpr, haut = HAUT, bas = BAS, marge = MARGE) {
  const G = geometrie(s, l, h, haut, bas, marge);
  return { s, G, sol: peindreSol(G, dpr), lampes: s.lanternes.map(() => ({ on: 0, off: 0, ph: Math.random() * 6 })), L: new Float32Array(s.t * s.t).fill(1),
    grille: 0, portesOuv: s.portes.map(() => 0), marques: s.portes.map(() => ''), cle: false };
}

function lumiere(V, m, revele) {   // m : marcheur { x, y, a } ou null
  const { s, G } = V, L = V.L, t = s.t; L.fill(0);
  V.lampes.forEach((lp, i) => { const v = 1 - lp.off; if (v > 0) for (const x of C.rayons(s, s.lanternes[i].c).keys()) if (v > L[x]) L[x] = v });
  if (m && m.a > 0) {
    const ci = Math.floor((m.x - G.ox) / G.c), cj = Math.floor((m.y - G.oy) / G.c);
    for (let y = cj - 2; y <= cj + 2; y++) for (let x = ci - 2; x <= ci + 2; x++) {
      if (x < 0 || y < 0 || x >= t || y >= t) continue;
      const d = Math.hypot(G.ox + (x + 0.5) * G.c - m.x, G.oy + (y + 0.5) * G.c - m.y) / G.c, v = cl((1.9 - d) / 0.9) * m.a, i = y * t + x;
      if (v > L[i]) L[i] = v;
    }
  }
  if (revele) for (let i = 0; i < L.length; i++) L[i] = Math.max(L[i], revele);
}

function murs(cx, V, r) {
  const { G } = V, h = G.w * 0.75 * r, L = V.L, al = q => q[5] < 0 ? 1 : Math.max(L[q[4]], L[q[5]]);
  for (const q of G.rects) { const a = al(q); if (a < 0.01) continue; cx.globalAlpha = a; cx.fillStyle = `rgba(15,8,3,${0.3 * r})`; cx.fillRect(q[0] + h * 0.6, q[1] + h * 0.25, q[2], q[3]); cx.fillStyle = '#5a3b22'; cx.fillRect(q[0], q[1] + q[3] - h, q[2], h) }
  for (const q of G.rects) { const a = al(q); if (a < 0.01) continue; cx.globalAlpha = a * (0.3 + 0.7 * r); cx.fillStyle = '#cf9f66'; cx.fillRect(q[0], q[1] - h, q[2], q[3]); cx.fillStyle = '#ecc990'; cx.fillRect(q[0], q[1] - h, q[2], Math.max(1.2, q[3] * 0.2)) }
  cx.globalAlpha = 1;
}

function grille(cx, x, y, len, ep, hor, ouv, al) {
  if (al <= 0.01) return;
  cx.save(); cx.globalAlpha = al; const n = 5, sh = 1 - ouv;
  cx.fillStyle = '#2a2e35';
  if (hor) { cx.fillRect(x - len / 2, y - ep * 0.2, len, ep * 0.4); for (let i = 0; i < n; i++) { const bx = x - len / 2 + len * (i + 0.5) / n; cx.fillStyle = '#9aa3b0'; cx.fillRect(bx - 1.2, y - ep * 0.6 * sh, 2.4, ep * 1.2 * sh) } }
  else { cx.fillRect(x - ep * 0.2, y - len / 2, ep * 0.4, len); for (let i = 0; i < n; i++) { const by = y - len / 2 + len * (i + 0.5) / n; cx.fillStyle = '#9aa3b0'; cx.fillRect(x - ep * 0.6 * sh, by - 1.2, ep * 1.2 * sh, 2.4) } }
  if (ouv < 0.5) cadenas(cx, x, y, Math.max(10, ep * 1.5));
  cx.restore();
}
function cadenas(cx, x, y, s) {
  cx.strokeStyle = '#ffd66b'; cx.lineWidth = s * 0.16; cx.beginPath(); cx.arc(x, y - s * 0.2, s * 0.22, Math.PI, 0); cx.stroke();
  cx.fillStyle = '#e0a83a'; cx.fillRect(x - s * 0.32, y - s * 0.2, s * 0.64, s * 0.5); cx.fillStyle = '#3a2208'; cx.fillRect(x - s * 0.04, y - s * 0.08, s * 0.08, s * 0.2);
}
function cle(cx, x, y, s) {
  cx.save(); cx.translate(x, y); cx.rotate(-0.6);
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(-s * 0.1 + 1.5, -s * 0.05 + 1.5, s * 0.95, s * 0.22);
  cx.strokeStyle = '#ffd66b'; cx.lineWidth = s * 0.16; cx.beginPath(); cx.arc(-s * 0.3, 0, s * 0.2, 0, 7); cx.stroke();
  cx.fillStyle = '#ffd66b'; cx.fillRect(-s * 0.12, -s * 0.07, s * 0.72, s * 0.14); cx.fillRect(s * 0.38, 0, s * 0.1, s * 0.2); cx.fillRect(s * 0.2, 0, s * 0.1, s * 0.16);
  cx.restore();
}

function portes(cx, V, o, r) {
  const { s, G } = V, h = G.w * 0.75 * r;
  s.portes.forEach((d, k) => {
    const P = G.portes[k], hor = d.s % 2 === 0, len = G.c - G.w, x0 = hor ? P.gx - len / 2 : P.gx - G.w / 2, y0 = hor ? P.gy - G.w / 2 : P.gy - len / 2;
    cx.fillStyle = '#d9b583'; cx.fillRect(x0, y0, hor ? len : G.w, hor ? G.w : len);
    if (d.fermee) grille(cx, P.gx, P.gy, len, G.w * 1.6, hor, V.portesOuv[k], r > 0 ? 1 : 0);
    const demi = d.fermee ? 0 : len / 2 * (1 - o);
    if (demi > 0.5) for (const c of [0, 1]) {
      const a = hor ? (c ? x0 + len - demi : x0) : x0, b = hor ? y0 : (c ? y0 + len - demi : y0), ww = hor ? demi : G.w, hh = hor ? G.w : demi;
      cx.fillStyle = '#3f2614'; cx.fillRect(a, b + hh - h, ww, h); cx.fillStyle = '#8a5a32'; cx.fillRect(a, b - h, ww, hh); cx.fillStyle = 'rgba(255,210,150,.35)'; cx.fillRect(a, b - h, ww, 1.5);
    }
    const ps = G.w * 1.35;
    for (const c of [-1, 1]) {
      const px = hor ? P.gx + c * (len / 2 + G.w / 2) : P.gx, py = hor ? P.gy : P.gy + c * (len / 2 + G.w / 2);
      cx.fillStyle = '#4e331d'; cx.fillRect(px - ps / 2, py - ps / 2 + ps - h * 1.3, ps, h * 1.3); cx.fillStyle = '#e2b67d'; cx.fillRect(px - ps / 2, py - ps / 2 - h * 1.3, ps, ps);
    }
  });
}

function lueurs(cx, V, t) {
  const { s, G } = V; cx.globalCompositeOperation = 'lighter';
  V.lampes.forEach((lp, i) => {
    const f = lp.on * (0.85 + 0.15 * Math.sin(t * 7.7 + lp.ph)); if (f <= 0) return;
    for (const [c, I] of C.rayons(s, s.lanternes[i].c)) { cx.fillStyle = `rgba(255,160,70,${0.2 * f * I})`; cx.fillRect(G.ox + (c % s.t) * G.c, G.oy + Math.floor(c / s.t) * G.c, G.c, G.c) }
    const [x, y] = G.lanternes[i], g = cx.createRadialGradient(x, y, 0, x, y, G.c * 0.8);
    g.addColorStop(0, `rgba(255,190,100,${0.45 * f})`); g.addColorStop(1, 'rgba(255,170,80,0)'); cx.fillStyle = g; cx.fillRect(x - G.c, y - G.c, G.c * 2, G.c * 2);
  });
  cx.globalCompositeOperation = 'source-over';
}
function supports(cx, V, t) {
  const { s, G } = V;
  V.lampes.forEach((lp, i) => {
    const a = Math.max(V.L[s.lanternes[i].c], lp.on); if (a < 0.02) return;
    const [x, y] = G.lanternes[i], f = lp.on * (0.85 + 0.15 * Math.sin(t * 7.7 + lp.ph));
    cx.globalAlpha = a; cx.fillStyle = '#2b1c10'; cx.fillRect(x - 3.5, y - 3.5, 7, 7);
    cx.fillStyle = f > 0 ? `rgba(255,${200 + 40 * f | 0},120,${0.35 + 0.65 * f})` : '#3d3026'; cx.beginPath(); cx.arc(x, y - 0.5, 2.6, 0, 7); cx.fill(); cx.globalAlpha = 1;
  });
}
function noir(cx, V) {
  const { s, G } = V, L = V.L;
  for (let i = 0; i < s.t * s.t; i++) { const a = 1 - L[i]; if (a <= 0) continue; cx.fillStyle = `rgba(8,5,6,${0.97 * a})`; cx.fillRect(G.ox + (i % s.t) * G.c - 0.3, G.oy + Math.floor(i / s.t) * G.c - 0.3, G.c + 0.6, G.c + 0.6) }
}
function pieges(cx, V) {
  const { s, G } = V, w = G.c * 0.62;
  for (const i of s.pieges) {
    const [x, y] = G.cen(i);
    cx.fillStyle = '#2e1c10'; cx.fillRect(x - w / 2, y - w / 2, w, w); cx.strokeStyle = '#a5683a'; cx.lineWidth = 1.5; cx.strokeRect(x - w / 2 + 1, y - w / 2 + 1, w - 2, w - 2);
    const g = w / 3;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const px = x - w / 2 + g * (a + 0.5), py = y - w / 2 + g * (b + 0.5), r = g * 0.32;
      cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.moveTo(px + 1.5, py - r + 1.5); cx.lineTo(px + r + 1.5, py + r + 1.5); cx.lineTo(px - r + 1.5, py + r + 1.5); cx.fill();
      cx.fillStyle = '#d9d2c4'; cx.beginPath(); cx.moveTo(px, py - r); cx.lineTo(px + r, py + r); cx.lineTo(px - r, py + r); cx.fill();
    }
  }
}
function marcheur(cx, x, y, a, sc, al, c, aCle) {
  if (al <= 0) return;
  cx.save(); cx.globalAlpha = al; cx.translate(x, y);
  cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(0, 0, 0, 0, 0, c * 0.9);
  g.addColorStop(0, 'rgba(200,245,255,.4)'); g.addColorStop(1, 'rgba(200,245,255,0)'); cx.fillStyle = g; cx.fillRect(-c, -c, c * 2, c * 2); cx.globalCompositeOperation = 'source-over';
  cx.rotate(a); cx.scale(sc, sc); const r = Math.max(6, c * 0.22);
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(2, 3, r, r * 0.9, 0, 0, 7); cx.fill();
  cx.fillStyle = '#ffffff'; cx.strokeStyle = '#082a31'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(0, -r * 1.75); cx.lineTo(r * 0.62, -r * 0.55); cx.lineTo(-r * 0.62, -r * 0.55); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#4fd6e3'; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.stroke();
  cx.fillStyle = '#f4fdff'; cx.beginPath(); cx.arc(0, -r * 0.25, r * 0.3, 0, 7); cx.fill(); cx.restore();
  if (aCle) cle(cx, x + r * 1.3, y + r * 1.1, r * 1.5);
}
function trou(cx, G, p, e) {
  const { x, y } = p, c = G.c; cx.save(); cx.strokeStyle = 'rgba(30,15,6,.8)'; cx.lineWidth = 1.5;
  for (const k of p.fissures) { cx.beginPath(); cx.moveTo(x, y); let px = x, py = y; for (let j = 0; j < 3; j++) { const l = c * 0.17 * cl(e * 2.4 - j * 0.25); px += Math.cos(k + j * 0.4) * l; py += Math.sin(k + j * 0.4) * l; cx.lineTo(px, py) } cx.stroke() }
  const o = lisse((e - 0.4) / 0.35);
  if (o > 0) { const s = c * 0.78 * o; cx.fillStyle = '#120a05'; cx.fillRect(x - s / 2, y - s / 2, s, s); const g = cx.createLinearGradient(x, y - s / 2, x, y + s / 2); g.addColorStop(0, 'rgba(90,55,25,.9)'); g.addColorStop(0.35, 'rgba(18,10,5,0)'); cx.fillStyle = g; cx.fillRect(x - s / 2, y - s / 2, s, s) }
  cx.restore();
}
function trace(cx, pts, prog, c, coul) {
  if (prog <= 0) return;
  let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l }
  let reste = tot * prog; cx.save(); cx.strokeStyle = coul; cx.lineWidth = Math.max(3, c * 0.13); cx.lineCap = cx.lineJoin = 'round'; cx.shadowColor = coul; cx.shadowBlur = 10;
  cx.beginPath(); cx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length && reste > 0; i++) { const f = Math.min(1, reste / seg[i - 1]); cx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); reste -= seg[i - 1] }
  cx.stroke(); cx.restore();
}

// Forme des couloirs d'une case : la case et les demi-passages ouverts (les morts restent sous les murets).
function couloir(cx, V, i) {
  const { s, G } = V, t = s.t, c = G.c, h = G.w / 2, X = G.ox + (i % t) * c, Y = G.oy + Math.floor(i / t) * c;
  cx.rect(X + h, Y + h, c - 2 * h, c - 2 * h);
  for (let d = 0; d < 4; d++) if (s.op[i] >> d & 1 || s.portes.some(o => o.c === i && o.s === d)) {
    if (d === 0) cx.rect(X + h, Y, c - 2 * h, h); if (d === 2) cx.rect(X + h, Y + c - h, c - 2 * h, h);
    if (d === 3) cx.rect(X, Y + h, h, c - 2 * h); if (d === 1) cx.rect(X + c - h, Y + h, h, c - 2 * h);
  }
}

// ---------- Morts d'Évasion : dans les couloirs, de leur source vers le marcheur ----------
function preparerMort(V, M, rnd = Math.random) {
  const { s } = V, t = s.t, N = t * t;
  const src = M.source === 'portes' ? s.portes.map(p => p.c) : M.source === 'cds' ? [...Array(N).keys()].filter(c => C.ouvertures(s.op, c) === 1 && c !== s.cc)
    : M.source === 'lanternes' ? s.lanternes.slice(1).map(l => l.c) : [...Array(N).keys()].sort(() => rnd() - 0.5).slice(0, 3);
  const larg = (sources) => { const d = new Int16Array(N).fill(-1), par = new Int16Array(N).fill(-1), q = [...sources]; sources.forEach(x => d[x] = 0);
    while (q.length) { const c = q.shift(); for (let k = 0; k < 4; k++) if (s.op[c] >> k & 1) { const n = C.voisin(t, c, k); if (d[n] < 0) { d[n] = d[c] + 1; par[n] = c; q.push(n) } } } return { d, par } };
  const b = larg(src); let mx = 0; for (const x of b.d) mx = Math.max(mx, x);
  const ordre = Float32Array.from(b.d, x => mx ? Math.max(0, x) / mx : 0);
  const graines = Array.from({ length: 60 }, () => [rnd(), rnd(), rnd()]);
  let chemins = null;
  if (M.id === 'scarabees') { const v = larg([s.cc]); chemins = src.flatMap(x => { const p = []; for (let c = x; c >= 0; c = v.par[c]) p.push(V.G.cen(c)); return [p, p, p] }) }
  return { M, src, ordre, par: b.par, graines, chemins };
}
const avancee = (D, i, e) => lisse((e / 2.8 - D.ordre[i] * 0.85) / 0.18);
function scarabee(cx, x, y, a, s, t) {
  cx.save(); cx.translate(x, y); cx.rotate(a); cx.strokeStyle = '#1a1410'; cx.lineWidth = 1;
  for (const k of [-1, 1]) for (let j = -1; j <= 1; j++) { cx.beginPath(); cx.moveTo(0, j * s * 0.35); cx.lineTo(k * s * 0.75, j * s * 0.45 + Math.sin(t * 25 + j) * 1.2); cx.stroke() }
  cx.fillStyle = '#2a2018'; cx.beginPath(); cx.ellipse(0, 0, s * 0.4, s * 0.6, 0, 0, 7); cx.fill(); cx.fillStyle = 'rgba(120,200,160,.45)'; cx.fillRect(-0.5, -s * 0.5, 1, s); cx.restore();
}
function mort(cx, V, D, e, t) {
  const { s, G } = V, n = s.t * s.t, id = D.M.id, c = G.c;
  for (let i = 0; i < n; i++) {
    const p = avancee(D, i, e); if (p <= 0) continue;
    const X = G.ox + (i % s.t) * c, Y = G.oy + Math.floor(i / s.t) * c, g0 = D.graines[i % 60];
    cx.save(); cx.beginPath(); couloir(cx, V, i); cx.clip();
    if (id === 'eau') {
      cx.fillStyle = `rgba(36,104,160,${0.85 * p})`; cx.fillRect(X, Y, c, c); cx.strokeStyle = `rgba(180,225,255,${0.4 * p})`; cx.lineWidth = 1.2;
      for (const f of [0.35, 0.7]) { cx.beginPath(); for (let k = 0; k <= 8; k++) { const xx = X + c * k / 8, yy = Y + c * f + Math.sin(t * 3.3 + k + i) * 2; k ? cx.lineTo(xx, yy) : cx.moveTo(xx, yy) } cx.stroke() }
    } else if (id === 'sable') {
      cx.fillStyle = `rgba(244,214,158,${0.97 * p})`; cx.fillRect(X, Y, c, c);
      if (p > 0.5) { cx.strokeStyle = 'rgba(150,110,60,.35)'; cx.lineWidth = 1; for (let k = 1; k < 3; k++) { cx.beginPath(); cx.arc(X + c / 2, Y + c * 1.3, c * (0.5 + k * 0.22), Math.PI * 1.25, Math.PI * 1.75); cx.stroke() } }
    } else if (id === 'murs') {
      const q = D.par[i]; let ox = 0, oy = 0;
      if (q >= 0) { const [qx, qy] = G.cen(q), [x, y] = G.cen(i); ox = (qx - x) * (1 - p); oy = (qy - y) * (1 - p) }
      cx.translate(ox, oy); cx.fillStyle = '#a67a49'; cx.fillRect(X, Y, c, c); cx.strokeStyle = 'rgba(60,38,20,.55)'; cx.lineWidth = 1; const bh = c / 3;
      for (let r = 0; r < 3; r++) { cx.beginPath(); cx.moveTo(X, Y + r * bh); cx.lineTo(X + c, Y + r * bh); cx.stroke(); for (let j = (r % 2) * c / 4; j < c; j += c / 2) { cx.beginPath(); cx.moveTo(X + j, Y + r * bh); cx.lineTo(X + j, Y + (r + 1) * bh); cx.stroke() } }
      cx.fillStyle = 'rgba(255,230,180,.18)'; cx.fillRect(X, Y, c, bh * 0.25);
    } else if (id === 'scarabees') { cx.fillStyle = `rgba(8,6,4,${0.6 * p})`; cx.fillRect(X, Y, c, c) }
    else if (id === 'brume') {
      cx.fillStyle = `rgba(120,160,95,${0.45 * p})`; cx.fillRect(X, Y, c, c);
      for (let k = 0; k < 2; k++) {
        const bx = X + c * (0.3 + 0.4 * k) + Math.sin(t * 1.1 + g0[k] * 6) * c * 0.25, by = Y + c * 0.5 + Math.cos(t * 0.9 + g0[k + 1] * 6) * c * 0.25;
        const g = cx.createRadialGradient(bx, by, 0, bx, by, c * 0.6); g.addColorStop(0, `rgba(190,225,150,${0.55 * p})`); g.addColorStop(1, 'rgba(190,225,150,0)'); cx.fillStyle = g; cx.fillRect(X, Y, c, c);
      }
    } else if (id === 'feu') {
      const brule = lisse((e - D.ordre[i] * 2.4 - 1.2) / 0.8), fl = 0.75 + 0.25 * Math.sin(t * 14 + i * 1.7);
      cx.fillStyle = `rgba(30,18,12,${0.85 * brule})`; cx.fillRect(X, Y, c, c);
      const g = cx.createRadialGradient(X + c / 2, Y + c * 0.6, 0, X + c / 2, Y + c * 0.6, c * 0.7); g.addColorStop(0, `rgba(255,170,60,${0.85 * p * fl * (1 - brule * 0.6)})`); g.addColorStop(1, 'rgba(255,80,20,0)'); cx.fillStyle = g; cx.fillRect(X, Y, c, c);
      for (let k = 0; k < 3; k++) { const u = (t / 0.7 + g0[k]) % 1; cx.fillStyle = `rgba(255,${200 - 80 * u | 0},90,${(1 - u) * p})`; cx.fillRect(X + c * (0.25 + 0.25 * k) + Math.sin(t * 5 + k) * 2, Y + c * (0.85 - 0.7 * u), 2, 2) }
    }
    cx.restore();
  }
  if (id === 'sable' && e < 2.6) for (const x0 of D.src) {
    const [x, y] = G.cen(x0); cx.save(); cx.beginPath(); couloir(cx, V, x0); cx.clip();
    for (let k = 0; k < 6; k++) { const yy = y - c * 0.45 + ((t * 250 + k * 30) % (c * 0.9)); cx.fillStyle = 'rgba(240,210,150,.9)'; cx.fillRect(x - 1.5 + Math.sin(k) * 2, yy, 3, 4) }
    cx.restore();
  }
  if (id === 'scarabees') D.chemins.forEach((p, k) => {
    const g0 = D.graines[k % 60], v = c * (2.2 + g0[0] * 1.2), dd = Math.max(0, e - g0[1] * 0.8) * v, L = p.length - 1; if (L < 1) return;
    let f = dd / c, j = Math.min(L, Math.floor(f)), u = Math.min(1, f - j); if (j >= L) { j = L - 1; u = 1 }
    const a = p[j], b = p[j + 1], lat = (g0[2] - 0.5) * c * 0.25, dx = b[0] - a[0], dy = b[1] - a[1], nn = Math.hypot(dx, dy) || 1;
    scarabee(cx, a[0] + dx * u - dy / nn * lat, a[1] + dy * u + dx / nn * lat, Math.atan2(dx, -dy), c * 0.3, t);
  });
}

// ---------- Chambre du trésor (fin de Niveaux) et totem (niveau franchi en Évasion) ----------
const FIN = { bon: { rayons: 0.13, lueur: 0.9, tas: 7, feux: 1, eclats: 7, pieces: 46 }, moyen: { rayons: 0.05, lueur: 0.4, tas: 3, feux: 0.75, eclats: 3, pieces: 10 }, nul: { rayons: 0, lueur: 0, tas: 0, feux: 0.3, eclats: 0, pieces: 0 } };
function tresor(cx, l, h, e, t, variante, pieces) {
  const F = FIN[variante], X = l / 2, Y = h / 2 - 14, R = Math.min(l, h) * 0.38;
  const g = cx.createRadialGradient(X, Y, 20, X, Y, Math.max(l, h) * 0.7); g.addColorStop(0, '#7a5a3a'); g.addColorStop(0.55, '#4a3422'); g.addColorStop(1, '#1b130d'); cx.fillStyle = g; cx.fillRect(0, 0, l, h);
  cx.strokeStyle = 'rgba(30,18,8,.35)'; cx.lineWidth = 1.2; for (let r = 40; r < R; r += 22) { cx.beginPath(); cx.arc(X, Y + 20, r, 0, 7); cx.stroke() }
  if (variante === 'nul') { cx.fillStyle = 'rgba(6,4,6,.45)'; cx.fillRect(0, 0, l, h) }
  const op = lisse((e - 2) / 0.7);
  if (op > 0 && F.rayons) { cx.save(); cx.globalCompositeOperation = 'lighter'; cx.translate(X, Y); cx.rotate(t / 2.6); for (let i = 0; i < 14; i++) { cx.rotate(Math.PI / 7); cx.fillStyle = `rgba(255,200,90,${F.rayons * op})`; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-16, -260); cx.lineTo(16, -260); cx.fill() } cx.restore() }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.31, x = X + Math.cos(a) * R, y = Y + 20 + Math.sin(a) * R, f = lisse((e - 0.2 - i * 0.05) / 0.4) * F.feux * (variante === 'nul' ? 0.7 + 0.3 * Math.sin(t * 11 + i * 3) : 1);
    cx.fillStyle = 'rgba(10,5,2,.35)'; cx.fillRect(x - 8, y - 6, 22, 20); cx.fillStyle = '#5a3b22'; cx.fillRect(x - 11, y + 4, 22, 8); cx.fillStyle = '#d6a76c'; cx.fillRect(x - 11, y - 14, 22, 20); cx.fillStyle = '#f0cf98'; cx.fillRect(x - 11, y - 14, 22, 4);
    cx.globalCompositeOperation = 'lighter'; const gg = cx.createRadialGradient(x, y - 16, 0, x, y - 16, 40); gg.addColorStop(0, `rgba(255,170,80,${0.4 * f})`); gg.addColorStop(1, 'rgba(255,170,80,0)'); cx.fillStyle = gg; cx.fillRect(x - 40, y - 56, 80, 80); cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = `rgba(255,220,140,${f})`; cx.beginPath(); cx.arc(x, y - 17, 3, 0, 7); cx.fill();
  }
  const sk = e > 1.4 && e < 2 ? Math.sin(e * 60) * 2 : 0;
  cx.save(); cx.translate(X + sk, Y);
  cx.fillStyle = 'rgba(0,0,0,.4)'; cx.beginPath(); cx.ellipse(0, 40, 56, 12, 0, 0, 7); cx.fill();
  if (op > 0) {
    cx.fillStyle = '#2e1a0b'; cx.fillRect(-40, -26 - 26 * op, 80, 26 * op + 4); cx.fillStyle = '#f2c14e'; cx.fillRect(-40, -26 - 26 * op, 80, 3);
    cx.globalCompositeOperation = 'lighter'; const gl = cx.createRadialGradient(0, -14, 0, 0, -14, 70); gl.addColorStop(0, `rgba(255,215,110,${F.lueur * op})`); gl.addColorStop(1, 'rgba(255,215,110,0)'); cx.fillStyle = gl; cx.fillRect(-80, -90, 160, 140); cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = '#ffd66b'; const hh = (F.tas - 1) / 2; for (let i = -hh; i <= hh; i++) { cx.beginPath(); cx.arc(i * 9, -18 + Math.abs(i) * 2 - (F.tas > 3 ? 6 : 0), 6, 0, 7); cx.fill() }
    if (variante === 'nul') { cx.strokeStyle = 'rgba(220,220,230,.5)'; cx.lineWidth = 0.8; cx.beginPath(); for (let r = 4; r <= 16; r += 6) { cx.moveTo(-38 + r, -6); cx.quadraticCurveTo(-38 + r * 0.7, -6 - r * 0.7, -38, -6 - r) } cx.moveTo(-38, -6); cx.lineTo(-22, -22); cx.stroke() }
  }
  cx.fillStyle = '#6e4220'; cx.fillRect(-38, -6, 76, 42); cx.fillStyle = '#57331a'; cx.fillRect(-38, 26, 76, 10);
  cx.fillStyle = '#f2c14e'; cx.fillRect(-26, -6, 7, 42); cx.fillRect(19, -6, 7, 42); cx.fillRect(-38, -6, 76, 4);
  const lh = 22 * (1 - op); if (lh > 0.5) { cx.fillStyle = '#84512a'; cx.fillRect(-40, -6 - lh, 80, lh); cx.fillStyle = '#f2c14e'; cx.fillRect(-40, -6 - lh, 80, 3); cx.fillRect(-27, -6 - lh, 7, lh); cx.fillRect(20, -6 - lh, 7, lh) }
  cx.fillStyle = '#ffe39a'; cx.fillRect(-6, -4, 12, 12); cx.fillStyle = '#3a2208'; cx.fillRect(-1.5, 0, 3, 5); cx.restore();
  for (const p of pieces) { cx.fillStyle = '#b8860b'; cx.beginPath(); cx.ellipse(p.x, p.y + 1, p.r, p.r * 0.8, 0, 0, 7); cx.fill(); cx.fillStyle = '#ffd66b'; cx.beginPath(); cx.ellipse(p.x, p.y, p.r, p.r * 0.8, 0, 0, 7); cx.fill() }
  const we = lisse(e / 1.2), secoue = variante === 'nul' && e > 3 ? Math.sin((e - 3) * 9) * 0.45 * Math.max(0, 1 - (e - 3) / 1.6) : 0;
  marcheur(cx, X, h + 24 - (h + 24 - (Y + 86)) * we, secoue, 1, 1, 40, false);
  if (op > 0) for (let i = 0; i < F.eclats; i++) {
    const a = t * 1.4 + i * 0.9, r = 50 + 18 * Math.sin(t * 2.5 + i), tw = 0.5 + 0.5 * Math.sin(t * 5.5 + i * 2);
    cx.fillStyle = `rgba(255,240,180,${tw * op})`; const x = X + Math.cos(a) * r, y = Y - 10 + Math.sin(a) * r * 0.6; cx.fillRect(x - 4, y - 0.6, 8, 1.2); cx.fillRect(x - 0.6, y - 4, 1.2, 8);
  }
}
const TEINTES = { pierre: ['#9a8f80', '#c9bfae'], bronze: ['#b06a2e', '#e0a060'], jade: ['#2f9a72', '#7fe0b6'], or: ['#d9a21e', '#ffe08a'], obsidienne: ['#2a2238', '#b79cff'] };
function totem(cx, l, h, e, t, sorte, coul) {
  const [c1, c2] = TEINTES[sorte], x = l / 2, y = h / 2 + 30, monte = lisse(e / 1.3), fond = lisse(e / 0.4) * (1 - lisse((e - TOTEM + 0.4) / 0.4));
  cx.fillStyle = `rgba(6,4,6,${0.7 * fond})`; cx.fillRect(0, 0, l, h);
  cx.save(); cx.globalAlpha = fond; cx.globalCompositeOperation = 'lighter'; cx.translate(x, y - 60); cx.rotate(t / 3);
  for (let i = 0; i < 12; i++) { cx.rotate(Math.PI / 6); cx.fillStyle = c2 + '22'; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-14, -220); cx.lineTo(14, -220); cx.fill() } cx.restore();
  cx.save(); cx.globalAlpha = fond;
  cx.fillStyle = '#4e3822'; cx.fillRect(x - 46, y, 92, 18); cx.fillStyle = '#d6a76c'; cx.fillRect(x - 52, y - 8, 104, 12); cx.fillStyle = '#f0cf98'; cx.fillRect(x - 52, y - 8, 104, 3);
  cx.translate(x, y - 8); cx.beginPath(); cx.rect(-60, -130, 120, 130); cx.clip(); cx.translate(0, 110 * (1 - monte));
  cx.fillStyle = c1; cx.fillRect(-20, -104, 40, 104); cx.beginPath(); cx.moveTo(-34, -110); cx.lineTo(34, -110); cx.lineTo(24, -96); cx.lineTo(-24, -96); cx.fill();
  cx.fillRect(-36, -70, 12, 30); cx.fillRect(24, -70, 12, 30); cx.fillStyle = c2; cx.fillRect(-20, -104, 40, 4); cx.fillRect(-12, -88, 8, 8); cx.fillRect(4, -88, 8, 8); cx.fillRect(-10, -66, 20, 4); cx.fillRect(-14, -40, 28, 3); cx.fillRect(-14, -22, 28, 3);
  cx.globalAlpha = 0.25 * fond; cx.fillStyle = '#fff'; cx.fillRect(-20, -104, 8, 104); cx.restore();
  cx.globalAlpha = fond; cx.fillStyle = coul.jeu; cx.font = `700 26px ${coul.police}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(`Totem ${sorte === 'or' || sorte === 'obsidienne' ? 'd’' : 'de '}${sorte}`, x, y + 48); cx.globalAlpha = 1;
}

// ---------- Particules (poussière, étincelles, pièces, gravats) ----------
function particules() {
  let ps = [];
  return {
    emettre(x, y, n, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = k === 'etincelle' ? 40 + Math.random() * 90 : 8 + Math.random() * 26; ps.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, m: k === 'etincelle' ? 0.6 : 0.9 + Math.random() * 0.6, r: k === 'gravat' ? 1.5 + Math.random() * 2.5 : 1 + Math.random() * 2, cx: x, cy: y }) } },
    avancer(dt) { for (const p of ps) { p.l += dt; if (p.k === 'gravat') { p.x += (p.cx - p.x) * dt * 3; p.y += (p.cy - p.y) * dt * 3; p.r *= 0.985 } else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96 } } ps = ps.filter(p => p.l < p.m) },
    dessiner(cx) { for (const p of ps) { const a = 1 - p.l / p.m; cx.fillStyle = p.k === 'etincelle' ? `rgba(255,226,150,${a})` : p.k === 'gravat' ? `rgba(70,45,25,${a})` : `rgba(226,196,150,${a * 0.7})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill() } },
    vider() { ps = [] }
  };
}

// Points d'un chemin (une entrée −1 − n : approche d'un piège en n, puis demi-tour).
function points(G, cases) { const p = []; for (const i of cases) { if (i < 0) { const [tx, ty] = G.cen(-1 - i), [px, py] = p[p.length - 1]; p.push([px + (tx - px) * 0.5, py + (ty - py) * 0.5]) } else p.push(G.cen(i)) } return p }
function parcours(pts) { const seg = []; let len = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l } return { pts, seg, len, d: 0 } }
function position(w, d) { let i = 0; while (i < w.seg.length - 1 && d > w.seg[i]) { d -= w.seg[i]; i++ } const f = w.seg[i] ? Math.min(1, d / w.seg[i]) : 1, a = w.pts[i], b = w.pts[i + 1] || a; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], -(b[1] - a[1]))] }

// Flèches de la carte.
const FLECHES = { '↑': [[0, 8, 0, -7], [-6, -1, 0, -7, 6, -1]], '↓': [[0, -8, 0, 7], [-6, 1, 0, 7, 6, 1]], '←': [[8, 0, -7, 0], [-1, -6, -7, 0, -1, 6]], '→': [[-8, 0, 7, 0], [1, -6, 7, 0, 1, 6]],
  '↩': [[5, 8, 5, -2, 4, -5, 2, -7, -1, -7, -3, -5, -4, -2, -4, 4], [-8, 1, -4, 6, 0, 1]] };
function fleche(cx, f, x, y, s) {
  cx.save(); cx.translate(x, y); cx.scale(s / 24, s / 24); cx.lineWidth = 2.6; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath();
  for (const tr of FLECHES[f]) { cx.moveTo(tr[0], tr[1]); for (let k = 2; k < tr.length; k += 2) cx.lineTo(tr[k], tr[k + 1]) } cx.stroke(); cx.restore();
}

// ---------- Décor d'accueil : des ruines vues du dessus, lanternes allumées, un marcheur qui suit sa carte ----------
function decor(canvas) {
  const cx = canvas.getContext('2d');
  let V = null, raf = 0, w = null, depart = 0;
  const preparer = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, dpr = canvas.width / Math.max(1, l), s = C.genererSalle(8);
    V = vue(s, l, h, dpr, 0, 0, -Math.min(l, h) * 0.06);   // le labyrinthe déborde un peu du cadre
    V.lampes.forEach(lp => { lp.on = 1 });
    w = parcours(points(V.G, s.etapes.flatMap((e, i) => i ? e.chemin.slice(1) : e.chemin))); depart = performance.now();
  };
  preparer();
  const dessiner = ms => {
    const t = ms / 1000, dpr = canvas.width / Math.max(1, canvas.clientWidth);
    if (Math.abs(V.G.l - canvas.clientWidth) > 1 || Math.abs(V.G.h - canvas.clientHeight) > 1) preparer();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = ((ms - depart) / 1000 * V.G.c * 1.4) % (w.len + V.G.c * 6), [x, y, a] = position(w, Math.min(e, w.len));
    lumiere(V, { x, y, a: 1 }, 0);
    cx.drawImage(V.sol, 0, 0, V.G.l, V.G.h); pieges(cx, V); lueurs(cx, V, t); murs(cx, V, 1); portes(cx, V, 1, 1); supports(cx, V, t);
    marcheur(cx, x, y, a, 1, e > w.len ? Math.max(0, 1 - (e - w.len) / (V.G.c * 2)) : 1, V.G.c, false);
    cx.fillStyle = 'rgba(10,19,34,.35)'; cx.fillRect(0, 0, V.G.l, V.G.h);
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf), redimensionner: preparer };
}

// ---------- Partie ----------
// Le marcheur suit seul les couloirs et s'arrête aux carrefours et devant les pièges ; le joueur commande la direction
// avec la croix (sens de l'écran), un glissement du doigt ou les flèches du clavier.
const SENS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, z: 0, q: 3 };
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const cx = canvas.getContext('2d'), P = new C.Partie(mode, niveau), survie = P.survie;
  const css = n => getComputedStyle(canvas).getPropertyValue(n).trim();
  let coul = {};
  const couleurs = () => { coul = { jeu: css('--jeu') || '#e9a868', panel: css('--panel') || '#13223b', key: css('--key') || '#1d2e4a', line: css('--line') || '#2a3f60', text: css('--text') || '#e8f1fb', muted: css('--muted') || '#93a7c2', onacc: css('--onacc') || '#0a1322', ok: css('--ok') || '#5fe0a0', err: css('--err') || '#ff7a6b', police: getComputedStyle(canvas).fontFamily || 'Fredoka, system-ui, sans-serif' } };
  couleurs();
  canvas.style.touchAction = 'none';
  const fx = particules();

  let raf = 0, avant = performance.now(), t = 0, enPause = false, finie = false, arret = false;
  let horloge = C.DUREE_NIVEAUX, dernierTemps = -1, minute = C.DUREE_SALLE, attente = 0;   // attente : temps passé aux arrêts dans la salle
  let phase = 'glisse', t0 = 0, V = null, suivante = null, sens = [0, -1], tour = null, rotation = 0;
  let m = { x: 0, y: 0, a: 0, cap: 0, sc: 1 }, marche = null, k = 0, chute = null, revele = 0, mortEnCours = null, sorteTotem = null, variante = 'bon', pieces = [], bonus = 0;
  let touche = null, bute = null, debutArret = 0, glisseDoigt = null;   // retours de la croix
  const tours = [];
  const dpr = () => canvas.width / Math.max(1, canvas.clientWidth);
  let L = {};   // mise en page : labyrinthe, carte, croix
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, cle0 = Math.max(40, Math.min(54, h * 0.07)), pad = 3 * cle0 + 12;
    L = { l, h, cle: cle0, pad, carte: 58, haut: 30, bas: 58 + pad + 18 };
    L.px = l / 2; L.py = h - pad / 2 - 8;
  };
  mettreEnPage();
  const nouvelleVue = s => vue(s, L.l, L.h, dpr(), L.haut, L.bas, 16);
  const touchesCroix = () => [0, 1, 2, 3].map(d => ({ d, x: L.px + DX[d] * (L.cle + 6), y: L.py + DY[d] * (L.cle + 6) }));

  const etape = () => V.s.etapes[k];
  const lancerMarche = depart => {   // vers le prochain arrêt
    const e = etape(); marche = parcours([...(depart ? [depart] : []), ...points(V.G, e.chemin)]);
    if (e.type === 'sortie') { const P0 = V.G.portes[0], d = V.s.portes[0]; marche = parcours([...marche.pts, [P0.gx, P0.gy], [P0.gx + DX[d.s] * 30, P0.gy + DY[d.s] * 30]]) }
    marche.v = V.G.c * 6.5; phase = 'marche'; t0 = t;
  };
  const entrer = () => {
    V = suivante; suivante = null; phase = 'ouverture'; t0 = t; attente = 0; minute = C.DUREE_SALLE; revele = 0; chute = null; k = 0;
    const [x, y] = V.G.cen(V.s.cc); m = { x, y, a: 0, cap: V.s.depart * Math.PI / 2, sc: 1 };
    const s = V.s;
    tour = { t: +(C.DUREE_NIVEAUX - horloge).toFixed(2), lvl: P.niveau, size: s.t, dep: s.depart, map: s.fleches.join(''), dt: s.raisons, lamps: s.lanternes.length, off: s.eteintes.length, dark: s.noirCases, steps: [] };
    tours.push(tour);
  };
  const preparerSuivante = () => { suivante = nouvelleVue(P.nouvelleSalle()) };

  // ---------- commande ----------
  const commander = dir => {
    if (phase !== 'arret' || enPause || finie) return;
    const e = etape(), r = P.appuyer(e, dir), rt = +(attente - debutArret).toFixed(2);
    touche = { d: dir, ok: r.ok, t };
    if (e.essais === 1) tour.steps.push({ ty: e.type === 'piege' ? 'p' : 'c', a: e.angle, f: e.fleche || '↩', want: e.attendu, tap: dir, rt, ok: r.ok ? 1 : 0 });
    if (r.ok) {
      if (r.points) signaler('reussite', { niveau: tour.lvl, points: r.points, score: P.score, serie: P.serie });
      else signaler('etat', { score: P.score, serie: P.serie });
      k++; lancerMarche([m.x, m.y]); return;
    }
    signaler('erreur', { serie: 0 });
    if (r.chute) {
      const [x, y] = V.G.cen(e.piege); chute = { x, y, fissures: [0, 1, 2, 3, 4].map(() => Math.random() * 7), retour: [m.x, m.y] };
      marche = parcours([[m.x, m.y], [x, y]]); marche.v = V.G.c * 4; phase = 'chute'; t0 = t;
      if (vibrations) try { navigator.vibrate?.(140) } catch (er) {}
      if (survie) signaler('vie');
      return;
    }
    bute = { d: dir, t };
  };
  const pointeur = e => {
    if (enPause || finie) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const sur = touchesCroix().find(p => Math.abs(x - p.x) < L.cle / 2 + 3 && Math.abs(y - p.y) < L.cle / 2 + 3);
    if (sur) { commander(sur.d); return }
    glisseDoigt = { x, y };
  };
  const relache = e => {
    if (!glisseDoigt) return;
    const b = canvas.getBoundingClientRect(), dx = e.clientX - b.left - glisseDoigt.x, dy = e.clientY - b.top - glisseDoigt.y; glisseDoigt = null;
    if (Math.hypot(dx, dy) < 24) return;
    commander(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  };
  const clavier = e => { const d = SENS[e.key]; if (d != null) { e.preventDefault(); commander(d) } };
  canvas.addEventListener('pointerdown', pointeur);
  canvas.addEventListener('pointerup', relache);
  addEventListener('keydown', clavier);

  // ---------- fin d'une salle ----------
  const apresSalle = () => {
    if (survie && arret) return lancerMort();
    if (!survie && (P.finieNiveaux || arret)) return lancerTresor();
    if (sorteTotem) { phase = 'totem'; t0 = t; return }
    glisser();
  };
  const glisser = () => { if (!suivante) preparerSuivante(); phase = 'glisse'; t0 = t };
  const lancerTresor = () => {
    if (tour && !tour.res) tour.res = 'fin';
    while (P.salles < C.SALLES) P.rater();
    variante = P.franchies === C.SALLES && !P.erreurs ? 'bon' : P.franchies === 0 || P.erreurs > P.justes ? 'nul' : 'moyen';
    bonus = P.bonus(horloge); suivante = 'tresor'; phase = 'glisse'; t0 = t; pieces = [];
  };
  const lancerMort = () => { mortEnCours = preparerMort(V, C.MORTS[rotation % C.MORTS.length]); revele = 1; m.a = 1; m.sc = 1; phase = 'mort'; t0 = t };

  // ---------- avancée du temps ----------
  const avancer = dt => {
    const e = t - t0, s = V?.s;
    if (phase === 'glisse') {
      if (e < GLISSE) return;
      if (suivante === 'tresor') { phase = 'tresor'; t0 = t; return }
      if (!suivante) preparerSuivante();
      entrer(); if (survie) signaler('niveau', { niveau: P.niveau });
      return;
    }
    if (phase === 'ouverture') {
      V.lampes.forEach((lp, i) => { lp.on = lisse((e - 0.45 - i * 0.015) / 0.4) });
      if (e > 1.0 && e - dt <= 1.0) for (const p of V.G.portes) for (let j = 0; j < 6; j++) fx.emettre(p.gx + (Math.random() - 0.5) * V.G.c * 0.6, p.gy, 1, 'poussiere');
      if (e > OUVERTURE) { m.a = 1; m.sc = 1; lancerMarche(null) }
      return;
    }
    // extinction des lanternes : au fil du temps passé aux arrêts
    const ex = s.eteintes, dz = C.dureeExtinction(mode, P.niveau);
    ex.forEach((li, j) => {
      const lp = V.lampes[li], T = dz * (j + 1) / ex.length, b = attente > T - 3 && attente < T - 0.4;
      lp.off = lisse((attente - T + 0.4) / 0.4); lp.on = (1 - lp.off) * (b ? 0.62 + 0.38 * Math.cos(attente * Math.PI * 2) : 1);
    });
    if (phase === 'arret') {
      attente += dt;
      if (survie) minute = Math.max(0, minute - dt); else horloge = Math.max(0, horloge - dt);
      if (!survie && horloge <= 0) { tour.res = 'temps'; arret = true; return lancerTresor() }
      if (survie && minute <= 0) { tour.res = 'temps'; P.rater(); signaler('erreur', { serie: 0 }); signaler('vie'); if (!finie && !arret) glisser(); else if (arret) lancerMort(); return }
      return;
    }
    if (phase === 'marche') {
      const w = marche; w.d = Math.min(w.len, w.d + w.v * dt);
      const [x, y, a] = position(w, w.d); m.x = x; m.y = y;
      if (w.d < w.len || w.seg.length) m.cap += (((a - m.cap + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 14);
      if (s.cle >= 0 && !V.cle) { const [kx, ky] = V.G.cen(s.cle); if (Math.hypot(x - kx, y - ky) < 4) { V.cle = true; fx.emettre(kx, ky, 16, 'etincelle') } }
      if (V.cle && V.G.grille && Math.hypot(x - V.G.grille.x, y - V.G.grille.y) < V.G.c * 0.95) V.grille = Math.min(1, V.grille + dt * 4);
      const P0 = V.G.portes[0];
      if (V.cle && s.portes[0].fermee && Math.hypot(x - P0.gx, y - P0.gy) < V.G.c * 0.95) V.portesOuv[0] = Math.min(1, V.portesOuv[0] + dt * 4);
      if (w.d < w.len) return;
      const et = etape();
      if (et.type === 'carrefour' || et.type === 'piege') { phase = 'arret'; t0 = t; debutArret = attente; m.cap = Math.round(m.cap / (Math.PI / 2)) * Math.PI / 2; return }
      if (et.type === 'cle') { k++; lancerMarche([m.x, m.y]); return }
      // sortie
      V.marques[0] = 'ok'; fx.emettre(P0.gx, P0.gy, 18, 'etincelle'); m.a = 0;
      tour.res = 'ok'; const r = P.sortir();
      signaler('etat', { score: P.score, serie: P.serie });
      if (r.monte) { sorteTotem = P.totems[P.totems.length - 1]; signaler('niveau', { niveau: r.monte }) }
      sens = [DX[s.portes[0].s], DY[s.portes[0].s]]; apresSalle();
      return;
    }
    if (phase === 'chute') {
      const w = marche; w.d = Math.min(w.len * 0.5, w.d + w.v * dt); const [x, y] = position(w, w.d); m.x = x; m.y = y;
      if (e > 0.42 && e - dt <= 0.42) { for (let i = 0; i < 16; i++) fx.emettre(chute.x + (Math.random() - 0.5) * V.G.c * 0.8, chute.y + (Math.random() - 0.5) * V.G.c * 0.8, 1, 'gravat'); fx.emettre(chute.x, chute.y, 14, 'poussiere') }
      m.sc = 1 - lisse((e - 0.45) / 0.4); m.a = m.sc;
      if (e > PIEGE) {
        if (survie && arret) return lancerMort();
        // le marcheur est ramené devant le piège ; le joueur doit encore commander le demi-tour
        [m.x, m.y] = chute.retour; m.sc = 1; m.a = 1; chute.fige = true; phase = 'arret'; t0 = t; debutArret = attente;
      }
      return;
    }
    if (phase === 'totem') { if (e > TOTEM) { sorteTotem = null; glisser() } return }
    if (phase === 'tresor') {
      if (e > 2 && e - dt <= 2) { const n = FIN[variante].pieces, X = L.l / 2, Y = L.h / 2 - 14; for (let i = 0; i < n; i++) pieces.push({ x: X + (Math.random() - 0.5) * 40, y: Y - 20, vx: (Math.random() - 0.5) * 240, vy: -180 - Math.random() * 170, sol: Y + 28 + Math.random() * 40, r: 3 + Math.random() * 2 }); fx.emettre(X, Y - 20, n > 20 ? 30 : n ? 10 : 0, 'etincelle'); if (!n) fx.emettre(X, Y - 24, 22, 'poussiere') }
      for (const p of pieces) if (p.y < p.sol || p.vy < 0) { p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt } else p.y = p.sol;
      if (e > TRESOR) finir();
      return;
    }
    if (phase === 'mort') {
      m.a = 1 - lisse((e - 2.7) / 0.6); m.sc = mortEnCours.M.id === 'eau' ? 1 - 0.3 * lisse((e - 2.4) / 0.8) : mortEnCours.M.id === 'murs' ? 1 - 0.25 * lisse((e - 2.6) / 0.6) : 1;
      if (e > MORT) finir();
    }
  };

  // ---------- dessin ----------
  const salle = (W, dx, dy, live, r, o) => {
    cx.save(); cx.translate(dx, dy);
    if (live) lumiere(W, m, revele); else W.L.fill(1);
    cx.drawImage(W.sol, 0, 0, W.G.l, W.G.h); pieges(cx, W);
    if (W.s.cle >= 0 && !(live && W.cle)) cle(cx, ...W.G.cen(W.s.cle), W.G.c * 0.5);
    lueurs(cx, W, t);
    if (live) noir(cx, W);
    if (live && phase === 'mort') mort(cx, W, mortEnCours, t - t0, t);
    murs(cx, W, r);
    if (W.G.grille) grille(cx, W.G.grille.x, W.G.grille.y, W.G.c - W.G.w, W.G.w * 1.6, W.s.grille.d === 2, W.grille, Math.max(W.L[W.s.grille.a], W.L[W.s.grille.b]));
    portes(cx, W, o, r); supports(cx, W, t);
    // la sortie : une lueur dans la couleur du jeu, au-delà de la porte
    const P0 = W.G.portes[0], d0 = W.s.portes[0].s, sx = P0.gx + DX[d0] * 12, sy = P0.gy + DY[d0] * 12;
    if (r > 0) { const g = cx.createRadialGradient(sx, sy, 0, sx, sy, 18); g.addColorStop(0, coul.jeu); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3); cx.fillStyle = g; cx.fillRect(sx - 18, sy - 18, 36, 36); cx.globalAlpha = 1 }
    if (live) {
      if (chute && (phase === 'chute' || chute.fige)) trou(cx, W.G, chute, phase === 'chute' ? t - t0 : 2);
      let bx = 0, by = 0;
      if (bute && t - bute.t < 0.35) { const f = Math.sin((t - bute.t) / 0.35 * Math.PI) * W.G.c * 0.12; bx = DX[bute.d] * f; by = DY[bute.d] * f }
      const ap = phase === 'ouverture' ? lisse((t - t0 - 0.2) / 0.4) : m.a;
      marcheur(cx, m.x + bx, m.y + by, m.cap, phase === 'ouverture' ? 1 + 0.5 * (1 - lisse((t - t0 - 0.2) / 0.45)) : m.sc, ap, W.G.c, W.cle);
      if (bute && t - bute.t < 0.6) { const a = 1 - (t - bute.t) / 0.6, s = 7, mx = m.x + W.G.c * 0.45, my = m.y - W.G.c * 0.45; cx.globalAlpha = a; cx.fillStyle = coul.err; cx.beginPath(); cx.arc(mx, my, s + 3, 0, 7); cx.fill(); cx.strokeStyle = coul.onacc; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(mx - s * 0.5, my - s * 0.5); cx.lineTo(mx + s * 0.5, my + s * 0.5); cx.moveTo(mx + s * 0.5, my - s * 0.5); cx.lineTo(mx - s * 0.5, my + s * 0.5); cx.stroke(); cx.globalAlpha = 1 }
      if (phase === 'arret') {   // bulle : la consigne de l'arrêt, telle que sur la carte (jamais tournée)
        const e = etape(), r0 = 15, ux = m.x, uy = m.y - W.G.c * 0.62 - r0;
        cx.fillStyle = coul.panel; cx.strokeStyle = coul.jeu; cx.lineWidth = 2; cx.beginPath(); cx.arc(ux, uy, r0, 0, 7); cx.fill(); cx.stroke();
        cx.beginPath(); cx.moveTo(ux - 5, uy + r0 - 1); cx.lineTo(ux, uy + r0 + 6); cx.lineTo(ux + 5, uy + r0 - 1); cx.fillStyle = coul.jeu; cx.fill();
        cx.strokeStyle = coul.text; fleche(cx, e.type === 'piege' ? '↩' : e.fleche, ux, uy, 20);
      }
    }
    cx.restore();
  };

  const bandeau = () => {   // consigne, carte, croix
    const l = L.l, s = V.s, G = V.G, e = phase === 'arret' ? etape() : null;
    const yc = Math.max(14, G.oy - 24);
    cx.fillStyle = coul.text; cx.font = `600 16px ${coul.police}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const txt = phase === 'chute' ? 'Piège !' : e ? (e.type === 'piege' ? 'Un piège : fais demi-tour' : 'Carrefour : où va-t-il ?') : phase === 'marche' ? '' : '';
    cx.fillText(txt, l / 2, yc);
    cx.font = `500 12px ${coul.police}`; cx.fillStyle = coul.muted; cx.textAlign = 'left';
    cx.fillText(survie ? `Salle ${P.salles + 1}` : `Salle ${Math.min(C.SALLES, tours.length)} / ${C.SALLES}`, 10, yc);
    if (survie) { const f = minute / C.DUREE_SALLE; cx.fillStyle = coul.line; cx.fillRect(10, yc + 12, l - 20, 3); cx.fillStyle = f < 0.2 ? coul.err : coul.jeu; cx.fillRect(10, yc + 12, (l - 20) * f, 3) }
    // carte : flèches faites (✓ estompées), flèche en cours mise en avant
    const fait = s.etapes.slice(0, k).filter(x => x.type === 'carrefour').length;   // carrefours passés
    const enCours = e && e.type === 'carrefour' ? fait : -1;
    const n = s.fleches.length, taille = Math.min(36, (l - 24) / n - 6), y = G.oy + G.S + 22 + taille / 2, x0 = (l - (n * taille + (n - 1) * 6)) / 2;
    s.fleches.forEach((f, i) => {
      const x = x0 + i * (taille + 6) + taille / 2, cur = i === enCours, passe = i < fait;
      cx.globalAlpha = passe ? 0.4 : 1;
      cx.fillStyle = cur ? coul.jeu : coul.panel; cx.strokeStyle = cur ? coul.jeu : coul.line; cx.lineWidth = cur ? 2 : 1;
      cx.beginPath(); cx.roundRect(x - taille / 2, y - taille / 2, taille, taille, 9); cx.fill(); cx.stroke();
      cx.strokeStyle = cur ? coul.onacc : coul.text; fleche(cx, f, x, y, taille * 0.62); cx.globalAlpha = 1;
    });
    // croix : directions de l'écran
    for (const p of touchesCroix()) {
      const fl = touche && touche.d === p.d && t - touche.t < 0.3 ? (touche.ok ? coul.ok : coul.err) : null, actif = phase === 'arret';
      cx.globalAlpha = actif ? 1 : 0.55;
      cx.fillStyle = fl || coul.key; cx.strokeStyle = coul.line; cx.lineWidth = 1;
      cx.beginPath(); cx.roundRect(p.x - L.cle / 2, p.y - L.cle / 2, L.cle, L.cle, 14); cx.fill(); cx.stroke();
      cx.strokeStyle = fl ? coul.onacc : coul.text; fleche(cx, ['↑', '→', '↓', '←'][p.d], p.x, p.y, L.cle * 0.55); cx.globalAlpha = 1;
    }
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt; avancer(dt); fx.avancer(dt);
      if (!survie) { const restant = Math.round(horloge * 1000); if (Math.abs(restant - dernierTemps) >= 100 || (restant === 0 && dernierTemps !== 0)) { dernierTemps = restant; signaler('temps', { restant, total: C.DUREE_NIVEAUX * 1000 }) } }
    }
    if (finie) return;
    const d = dpr(); cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, L.l, L.h);
    const e = t - t0;
    if (phase === 'glisse') {
      const f = lisse(e / GLISSE), ox = -sens[0] * L.l * f, oy = -sens[1] * L.h * f;
      if (V) { salle(V, ox, oy, false, 1, 1); cx.save(); cx.translate(ox, oy); fx.dessiner(cx); cx.restore() }
      if (suivante === 'tresor') { cx.save(); cx.translate(ox + sens[0] * L.l, oy + sens[1] * L.h); tresor(cx, L.l, L.h, 0, t, variante, []); cx.restore() }
      else if (suivante) salle(suivante, ox + sens[0] * L.l, oy + sens[1] * L.h, false, 0, 0);
    } else if (phase === 'tresor') { tresor(cx, L.l, L.h, e, t, variante, pieces); fx.dessiner(cx) }
    else if (V) {
      salle(V, 0, 0, true, phase === 'ouverture' ? lisse(e / 0.9) : 1, phase === 'ouverture' ? lisse((e - 0.95) / 0.7) : 1);
      fx.dessiner(cx);
      if (phase === 'totem') totem(cx, L.l, L.h, e, t, sorteTotem, coul);
      if (phase !== 'mort') bandeau();
      else if (e > 0.3) { cx.globalAlpha = lisse((e - 0.3) / 0.5); cx.fillStyle = coul.text; cx.font = `700 22px ${coul.police}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(mortEnCours.M.titre, L.l / 2, Math.max(18, V.G.oy - 24)); cx.globalAlpha = 1 }
    }
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    if (tour && !tour.res) tour.res = 'fin';
    if (bonus) signaler('bonus', { points: bonus, score: P.score });
    const totemFinal = P.totems.length ? P.totems[P.totems.length - 1] : null;
    const pas = tours.flatMap(x => x.steps || []).filter(x => x.ty === 'c'), rt = pas.filter(x => x.ok).map(x => x.rt);
    const moy = rt.length ? (rt.reduce((a, b) => a + b, 0) / rt.length).toFixed(1).replace('.', ',') + ' s' : '—';
    const stats = survie
      ? [{ nom: 'Salles franchies', valeur: String(P.franchies) }, { nom: 'Plus beau totem', valeur: totemFinal ? totemFinal[0].toUpperCase() + totemFinal.slice(1) : '—' }]
      : [{ nom: 'Carrefours justes', valeur: `${P.justes} / ${C.SALLES * C.parametres(P.niveau).k}` }, { nom: 'Temps par carrefour', valeur: moy }];
    try { localStorage.setItem('brainer.dedale.mort', String((rotation + 1) % C.MORTS.length)) } catch (er) {}
    signaler('fin', { stats, journal: { v: VERSION, mode, rounds: tours, mort: survie ? mortEnCours?.M.id : undefined, totems: P.totems, bonus, restant: survie ? undefined : +horloge.toFixed(1) } });
  }

  try { rotation = +(localStorage.getItem('brainer.dedale.mort') || 0) || 0 } catch (er) {}
  preparerSuivante(); t0 = t - GLISSE;   // la première salle s'ouvre tout de suite
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vie) : l'animation en cours se termine, puis la mort (Évasion) ou le trésor (Niveaux).
    terminer() {
      arret = true;
      if (phase === 'arret' || phase === 'ouverture' || phase === 'totem' || phase === 'glisse' || phase === 'marche') { if (survie) { if (V) lancerMort(); else finir() } else lancerTresor() }
    },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', pointeur); canvas.removeEventListener('pointerup', relache); removeEventListener('keydown', clavier) },
    redimensionner() {
      couleurs(); mettreEnPage();
      if (V && typeof V === 'object') { const n = nouvelleVue(V.s); Object.assign(n, { lampes: V.lampes, marques: V.marques, portesOuv: V.portesOuv, grille: V.grille, cle: V.cle }); V = n; if (phase === 'arret' && k > 0) { const pts = points(V.G, etape().chemin); [m.x, m.y] = pts[pts.length - 1] } }
      if (suivante && typeof suivante === 'object') suivante = nouvelleVue(suivante.s);
    }
  };
}

export default {
  id: 'dedale',
  nom: 'Dédale',
  categorie: 'vis',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Suis la carte, trouve la sortie.',
  couleur: { nuit: '#e9a868', jour: '#94501f', contraste: '#f0a35c' },
  vie: '<path d="M9 2.6a3 3 0 0 1 6 0V4h-1.6V2.7a1.4 1.4 0 0 0-2.8 0V4H9z"/><path d="M7 5h10l-1.5 2.4h-7z"/><path fill-rule="evenodd" d="M8.5 8h7v10h-7zM12 10c1.4 1.6 1.7 2.9 1.2 3.9a1.4 1.4 0 0 1-2.4 0c-.5-1-.2-2.3 1.2-3.9z"/><path d="M7 18.6h10L16 21H8z"/>',
  tutoriel: [
    { titre: 'Suis la carte', texte: 'Le marcheur suit seul les couloirs et s’arrête à chaque carrefour. La flèche en cours dit où il va : à sa gauche, à sa droite, tout droit.' },
    { titre: 'Pense comme lui', texte: 'Commande avec la croix, dans le sens de l’écran. Quand il descend, sa gauche est à ta droite. Devant un piège, fais-lui faire demi-tour.' },
    { titre: 'Marque des points', texte: 'Chaque carrefour juste du premier coup rapporte. Une expédition sans faute gagne le temps restant en bonus.' }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? Une expédition de 3 salles, 2 min.' },
    survie: { nom: 'Évasion', objectif: 'T’échapperas-tu du tombeau ? Les pièges coûtent une vie. 1 min par salle.' }
  },
  niveaux: C.NIVEAUX,
  seuilAu: L => C.parametres(L).seuil,
  decor,
  partie
};
