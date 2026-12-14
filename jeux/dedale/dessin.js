// Dédale — dessins partagés par le jeu et l'écran des succès (salle, murs, portes, lanternes, pièges, morts, trésor, totem).
import * as C from './coeur.js';
export const OUVERTURE = 1.75, PIEGE = 1.1, GLISSE = 1.05, TRESOR = 3.2, TOTEM = 2.3, MORT = 3.7;
export const MARGE = 16, HAUT = 30, BAS = 60;   // marges par défaut de la zone (le décor les remplace)
export const { DX, DY } = C;
export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };

// ---------- Géométrie d'une salle dans un rectangle ----------
export function geometrie(s, l, h, haut, bas, marge = MARGE) {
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
export function peindreSol(G, dpr, rnd = Math.random) {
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
export function vue(s, l, h, dpr, haut = HAUT, bas = BAS, marge = MARGE) {
  const G = geometrie(s, l, h, haut, bas, marge);
  return { s, G, sol: peindreSol(G, dpr), lampes: s.lanternes.map(() => ({ on: 0, off: 0, ph: Math.random() * 6 })), L: new Float32Array(s.t * s.t).fill(1),
    grille: 0, portesOuv: s.portes.map(() => 0), marques: s.portes.map(() => ''), cle: false };
}

export function lumiere(V, m, revele) {   // m : marcheur { x, y, a } ou null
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

export function murs(cx, V, r) {
  const { G } = V, h = G.w * 0.75 * r, L = V.L, al = q => q[5] < 0 ? 1 : Math.max(L[q[4]], L[q[5]]);
  for (const q of G.rects) { const a = al(q); if (a < 0.01) continue; cx.globalAlpha = a; cx.fillStyle = `rgba(15,8,3,${0.3 * r})`; cx.fillRect(q[0] + h * 0.6, q[1] + h * 0.25, q[2], q[3]); cx.fillStyle = '#5a3b22'; cx.fillRect(q[0], q[1] + q[3] - h, q[2], h) }
  for (const q of G.rects) { const a = al(q); if (a < 0.01) continue; cx.globalAlpha = a * (0.3 + 0.7 * r); cx.fillStyle = '#cf9f66'; cx.fillRect(q[0], q[1] - h, q[2], q[3]); cx.fillStyle = '#ecc990'; cx.fillRect(q[0], q[1] - h, q[2], Math.max(1.2, q[3] * 0.2)) }
  cx.globalAlpha = 1;
}

export function grille(cx, x, y, len, ep, hor, ouv, al) {
  if (al <= 0.01) return;
  cx.save(); cx.globalAlpha = al; const n = 5, sh = 1 - ouv;
  cx.fillStyle = '#2a2e35';
  if (hor) { cx.fillRect(x - len / 2, y - ep * 0.2, len, ep * 0.4); for (let i = 0; i < n; i++) { const bx = x - len / 2 + len * (i + 0.5) / n; cx.fillStyle = '#9aa3b0'; cx.fillRect(bx - 1.2, y - ep * 0.6 * sh, 2.4, ep * 1.2 * sh) } }
  else { cx.fillRect(x - ep * 0.2, y - len / 2, ep * 0.4, len); for (let i = 0; i < n; i++) { const by = y - len / 2 + len * (i + 0.5) / n; cx.fillStyle = '#9aa3b0'; cx.fillRect(x - ep * 0.6 * sh, by - 1.2, ep * 1.2 * sh, 2.4) } }
  if (ouv < 0.5) cadenas(cx, x, y, Math.max(10, ep * 1.5));
  cx.restore();
}
export function cadenas(cx, x, y, s) {
  cx.strokeStyle = '#ffd66b'; cx.lineWidth = s * 0.16; cx.beginPath(); cx.arc(x, y - s * 0.2, s * 0.22, Math.PI, 0); cx.stroke();
  cx.fillStyle = '#e0a83a'; cx.fillRect(x - s * 0.32, y - s * 0.2, s * 0.64, s * 0.5); cx.fillStyle = '#3a2208'; cx.fillRect(x - s * 0.04, y - s * 0.08, s * 0.08, s * 0.2);
}
export function cle(cx, x, y, s) {
  cx.save(); cx.translate(x, y); cx.rotate(-0.6);
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(-s * 0.1 + 1.5, -s * 0.05 + 1.5, s * 0.95, s * 0.22);
  cx.strokeStyle = '#ffd66b'; cx.lineWidth = s * 0.16; cx.beginPath(); cx.arc(-s * 0.3, 0, s * 0.2, 0, 7); cx.stroke();
  cx.fillStyle = '#ffd66b'; cx.fillRect(-s * 0.12, -s * 0.07, s * 0.72, s * 0.14); cx.fillRect(s * 0.38, 0, s * 0.1, s * 0.2); cx.fillRect(s * 0.2, 0, s * 0.1, s * 0.16);
  cx.restore();
}

const hh = q => { const v = Math.sin(q * 12.9898) * 43758.5453; return v - Math.floor(v) };
export function halo(cx, x, y, s, t) {   // halo doré qui pulse (clé, reliques), visible même dans le noir
  cx.save(); cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(255,214,120,${0.45 + 0.2 * Math.sin(t * 4)})`); g.addColorStop(1, 'rgba(255,214,120,0)'); cx.fillStyle = g; cx.fillRect(x - s, y - s, s * 2, s * 2); cx.restore();
}
export function etincelles(cx, x, y, s, t, n = 5) {   // petites étoiles à quatre branches qui s'allument autour d'un objet
  cx.save(); cx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const per = 1.1 + hh(i) * 0.9, q = Math.floor((t + hh(i * 3) * per) / per), u = ((t + hh(i * 3) * per) % per) / per, a = Math.sin(u * Math.PI); if (a <= 0.02) continue;
    const ang = hh(i * 5 + q) * 6.283, d = s * (0.35 + 0.5 * hh(i * 7 + q)), px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d, r = s * 0.16 * a;
    cx.fillStyle = `rgba(255,236,170,${0.9 * a})`; cx.beginPath(); cx.moveTo(px, py - r); cx.lineTo(px + r * 0.22, py - r * 0.22); cx.lineTo(px + r, py); cx.lineTo(px + r * 0.22, py + r * 0.22); cx.lineTo(px, py + r); cx.lineTo(px - r * 0.22, py + r * 0.22); cx.lineTo(px - r, py); cx.lineTo(px - r * 0.22, py - r * 0.22); cx.closePath(); cx.fill();
  }
  cx.restore();
}
export function cleBrille(cx, x, y, s, t) { halo(cx, x, y, s * 1.6, t); cle(cx, x, y, s); etincelles(cx, x, y, s * 1.6, t) }   // la clé, visible et scintillante dans le noir
// La clé file vers la porte en traînée d'or (v : 0 → 1) ; renvoie sa position
export function cleVole(cx, kx, ky, px, py, v, c, t) {
  const e = b => b < 0.5 ? 2 * b * b : 1 - (-2 * b + 2) ** 2 / 2, pos = b => [kx + (px - kx) * e(b), ky + (py - ky) * e(b) - Math.sin(b * Math.PI) * c * 1.2];
  cx.save(); cx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) { const [x, y] = pos(Math.max(0, v - i * 0.025)); cx.fillStyle = `rgba(255,214,120,${0.5 * (1 - i / 10)})`; cx.beginPath(); cx.arc(x, y, c * 0.12 * (1 - i / 12), 0, 7); cx.fill() }
  cx.restore();
  const [x, y] = pos(v); halo(cx, x, y, c * 0.7, t); cle(cx, x, y, c * 0.5); return [x, y];
}
export function jour(cx, x, y, c, a) {   // le flash de lumière du jour quand la grille remonte
  if (a <= 0) return; cx.save(); cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(x, y, 0, x, y, c * 1.4); g.addColorStop(0, `rgba(240,248,255,${0.6 * a})`); g.addColorStop(1, 'rgba(240,248,255,0)'); cx.fillStyle = g; cx.fillRect(x - c * 1.5, y - c * 1.5, c * 3, c * 3); cx.restore();
}

export function portes(cx, V, o, r) {
  const { s, G } = V, h = G.w * 0.75 * r;
  s.portes.forEach((d, k) => {
    const P = G.portes[k], hor = d.s % 2 === 0, len = G.c - G.w, x0 = hor ? P.gx - len / 2 : P.gx - G.w / 2, y0 = hor ? P.gy - G.w / 2 : P.gy - len / 2;
    if (d.fermee) { cx.fillStyle = '#d9b583'; cx.fillRect(x0, y0, hor ? len : G.w, hor ? G.w : len) }   // seuil seulement sous une grille : une porte ouverte laisse voir le sol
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

export function lueurs(cx, V, t) {
  const { s, G } = V; cx.globalCompositeOperation = 'lighter';
  V.lampes.forEach((lp, i) => {
    const f = lp.on * (0.85 + 0.15 * Math.sin(t * 7.7 + lp.ph)); if (f <= 0) return;
    for (const [c, I] of C.rayons(s, s.lanternes[i].c)) { cx.fillStyle = `rgba(255,160,70,${0.2 * f * I})`; cx.fillRect(G.ox + (c % s.t) * G.c, G.oy + Math.floor(c / s.t) * G.c, G.c, G.c) }
    const [x, y] = G.lanternes[i], g = cx.createRadialGradient(x, y, 0, x, y, G.c * 0.8);
    g.addColorStop(0, `rgba(255,190,100,${0.45 * f})`); g.addColorStop(1, 'rgba(255,170,80,0)'); cx.fillStyle = g; cx.fillRect(x - G.c, y - G.c, G.c * 2, G.c * 2);
  });
  cx.globalCompositeOperation = 'source-over';
}
export function supports(cx, V, t) {
  const { s, G } = V;
  V.lampes.forEach((lp, i) => {
    const a = Math.max(V.L[s.lanternes[i].c], lp.on); if (a < 0.02) return;
    const [x, y] = G.lanternes[i], f = lp.on * (0.85 + 0.15 * Math.sin(t * 7.7 + lp.ph));
    cx.globalAlpha = a; cx.fillStyle = '#2b1c10'; cx.fillRect(x - 3.5, y - 3.5, 7, 7);
    cx.fillStyle = f > 0 ? `rgba(255,${200 + 40 * f | 0},120,${0.35 + 0.65 * f})` : '#3d3026'; cx.beginPath(); cx.arc(x, y - 0.5, 2.6, 0, 7); cx.fill(); cx.globalAlpha = 1;
  });
}
export function noir(cx, V) {
  const { s, G } = V, L = V.L;
  for (let i = 0; i < s.t * s.t; i++) { const a = 1 - L[i]; if (a <= 0) continue; cx.fillStyle = `rgba(8,5,6,${0.97 * a})`; cx.fillRect(G.ox + (i % s.t) * G.c - 0.3, G.oy + Math.floor(i / s.t) * G.c - 0.3, G.c + 0.6, G.c + 0.6) }
}
export function pieges(cx, V) {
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
export function marcheur(cx, x, y, a, sc, al, c, aCle) {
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
export function trou(cx, G, p, e) {
  const { x, y } = p, c = G.c; cx.save(); cx.strokeStyle = 'rgba(30,15,6,.8)'; cx.lineWidth = 1.5;
  for (const k of p.fissures) { cx.beginPath(); cx.moveTo(x, y); let px = x, py = y; for (let j = 0; j < 3; j++) { const l = c * 0.17 * cl(e * 2.4 - j * 0.25); px += Math.cos(k + j * 0.4) * l; py += Math.sin(k + j * 0.4) * l; cx.lineTo(px, py) } cx.stroke() }
  const o = lisse((e - 0.4) / 0.35);
  if (o > 0) { const s = c * 0.78 * o; cx.fillStyle = '#120a05'; cx.fillRect(x - s / 2, y - s / 2, s, s); const g = cx.createLinearGradient(x, y - s / 2, x, y + s / 2); g.addColorStop(0, 'rgba(90,55,25,.9)'); g.addColorStop(0.35, 'rgba(18,10,5,0)'); cx.fillStyle = g; cx.fillRect(x - s / 2, y - s / 2, s, s) }
  cx.restore();
}
export function trace(cx, pts, prog, c, coul) {
  if (prog <= 0) return;
  let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l }
  let reste = tot * prog; cx.save(); cx.strokeStyle = coul; cx.lineWidth = Math.max(3, c * 0.13); cx.lineCap = cx.lineJoin = 'round'; cx.shadowColor = coul; cx.shadowBlur = 10;
  cx.beginPath(); cx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length && reste > 0; i++) { const f = Math.min(1, reste / seg[i - 1]); cx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); reste -= seg[i - 1] }
  cx.stroke(); cx.restore();
}

// Forme des couloirs d'une case : la case et les demi-passages ouverts (les morts restent sous les murets).
export function couloir(cx, V, i) {
  const { s, G } = V, t = s.t, c = G.c, h = G.w / 2, X = G.ox + (i % t) * c, Y = G.oy + Math.floor(i / t) * c;
  cx.rect(X + h, Y + h, c - 2 * h, c - 2 * h);
  for (let d = 0; d < 4; d++) if (s.op[i] >> d & 1 || s.portes.some(o => o.c === i && o.s === d)) {
    if (d === 0) cx.rect(X + h, Y, c - 2 * h, h); if (d === 2) cx.rect(X + h, Y + c - h, c - 2 * h, h);
    if (d === 3) cx.rect(X, Y + h, h, c - 2 * h); if (d === 1) cx.rect(X + c - h, Y + h, h, c - 2 * h);
  }
}

// ---------- Morts d'Évasion : dans les couloirs, de leur source vers le marcheur ----------
export function preparerMort(V, M, rnd = Math.random) {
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
export const avancee = (D, i, e) => lisse((e / 2.8 - D.ordre[i] * 0.85) / 0.18);
export function scarabee(cx, x, y, a, s, t) {
  cx.save(); cx.translate(x, y); cx.rotate(a); cx.strokeStyle = '#1a1410'; cx.lineWidth = 1;
  for (const k of [-1, 1]) for (let j = -1; j <= 1; j++) { cx.beginPath(); cx.moveTo(0, j * s * 0.35); cx.lineTo(k * s * 0.75, j * s * 0.45 + Math.sin(t * 25 + j) * 1.2); cx.stroke() }
  cx.fillStyle = '#2a2018'; cx.beginPath(); cx.ellipse(0, 0, s * 0.4, s * 0.6, 0, 0, 7); cx.fill(); cx.fillStyle = 'rgba(120,200,160,.45)'; cx.fillRect(-0.5, -s * 0.5, 1, s); cx.restore();
}
export function mort(cx, V, D, e, t) {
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
    } else if (id === 'pieux') {   // des pieux de fer jaillissent du sol, case après case
      cx.fillStyle = `rgba(30,22,18,${0.85 * p})`; cx.fillRect(X, Y, c, c);
      const g = c / 4, hh = lisse((p - 0.2) / 0.8);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const px = X + g * (a + 0.5) + (b % 2) * g * 0.25, py = Y + g * (b + 0.5), r = g * 0.42 * hh; if (r <= 0.3) continue;
        cx.fillStyle = 'rgba(0,0,0,.55)'; cx.beginPath(); cx.moveTo(px + 2, py - r * 1.3 + 2); cx.lineTo(px + r + 2, py + r * 0.7 + 2); cx.lineTo(px - r + 2, py + r * 0.7 + 2); cx.fill();
        cx.fillStyle = '#d8dde3'; cx.beginPath(); cx.moveTo(px, py - r * 1.3); cx.lineTo(px + r, py + r * 0.7); cx.lineTo(px - r, py + r * 0.7); cx.fill(); cx.fillStyle = '#8a929c'; cx.beginPath(); cx.moveTo(px, py - r * 1.3); cx.lineTo(px + r, py + r * 0.7); cx.lineTo(px, py + r * 0.7); cx.fill() }
    } else if (id === 'scarabees') { cx.fillStyle = `rgba(14,10,6,${0.78 * p})`; cx.fillRect(X, Y, c, c) }
    else if (id === 'brume-mains' || id === 'brume-fantomes' || id === 'brume-visages') {   // la brume fait baisser la lumière (pas du noir) : on devine encore le sol
      cx.fillStyle = `rgba(8,12,20,${0.55 * p})`; cx.fillRect(X, Y, c, c);
      const g = cx.createRadialGradient(X + c / 2 + Math.sin(t * 0.8 + i) * c * 0.2, Y + c / 2, 0, X + c / 2, Y + c / 2, c * 0.75); g.addColorStop(0, `rgba(170,190,185,${0.3 * p})`); g.addColorStop(1, `rgba(170,190,185,${0.12 * p})`); cx.fillStyle = g; cx.fillRect(X, Y, c, c);
    } else if (id === 'brume-toxique') {   // vapeur jaune-vert qui bouillonne
      cx.fillStyle = `rgba(120,140,30,${0.72 * p})`; cx.fillRect(X, Y, c, c);
      for (let k = 0; k < 3; k++) { const u = (t * 0.6 + g0[k]) % 1, bx = X + c * (0.2 + 0.3 * k), by = Y + c * (0.8 - 0.5 * u), r = c * 0.08 * (0.5 + u) * p;
        cx.strokeStyle = `rgba(230,250,120,${(1 - u) * 0.8 * p})`; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(bx, by, r, 0, 7); cx.stroke() }
      cx.fillStyle = `rgba(60,80,10,${0.5 * p})`; cx.beginPath(); cx.arc(X + c * g0[0], Y + c * g0[1], c * 0.08, 0, 7); cx.fill();
    }
    else if (id === 'brume') {   // brume épaisse, verdâtre, qui tourbillonne : on ne voit plus le sol
      cx.fillStyle = `rgba(70,96,58,${0.82 * p})`; cx.fillRect(X, Y, c, c);
      for (let k = 0; k < 3; k++) {
        const bx = X + c * (0.2 + 0.3 * k) + Math.sin(t * 1.4 + g0[k] * 6) * c * 0.3, by = Y + c * 0.5 + Math.cos(t * 1.1 + g0[(k + 1) % 3] * 6) * c * 0.3;
        const g = cx.createRadialGradient(bx, by, 0, bx, by, c * 0.55); g.addColorStop(0, `rgba(200,235,160,${0.75 * p})`); g.addColorStop(1, 'rgba(200,235,160,0)'); cx.fillStyle = g; cx.fillRect(X, Y, c, c);
      }
      cx.strokeStyle = `rgba(20,30,15,${0.4 * p})`; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(X + c / 2 + Math.sin(t + i) * 3, Y + c / 2, c * 0.22, t * 2 + i, t * 2 + i + 3.5); cx.stroke();
    } else if (id === 'feu') {   // un brasier : braises rouges au sol, flammes vives qui dansent
      const fl = 0.75 + 0.25 * Math.sin(t * 14 + i * 1.7);
      cx.fillStyle = `rgba(120,22,8,${0.9 * p})`; cx.fillRect(X, Y, c, c);
      cx.globalCompositeOperation = 'lighter';
      const g = cx.createRadialGradient(X + c / 2, Y + c * 0.55, 0, X + c / 2, Y + c * 0.55, c * 0.75); g.addColorStop(0, `rgba(255,210,90,${0.95 * p * fl})`); g.addColorStop(0.5, `rgba(255,110,20,${0.7 * p})`); g.addColorStop(1, 'rgba(255,60,10,0)'); cx.fillStyle = g; cx.fillRect(X, Y, c, c);
      for (let k = 0; k < 4; k++) { const u = (t / 0.55 + g0[k % 3] + k * 0.25) % 1, fx = X + c * (0.2 + 0.2 * k) + Math.sin(t * 6 + k + i) * 2, fy = Y + c * (0.9 - 0.75 * u), r = c * 0.12 * (1 - u) * p;
        cx.fillStyle = `rgba(255,${220 - 120 * u | 0},60,${(1 - u) * p})`; cx.beginPath(); cx.moveTo(fx, fy - r * 2.2); cx.quadraticCurveTo(fx + r, fy, fx, fy + r); cx.quadraticCurveTo(fx - r, fy, fx, fy - r * 2.2); cx.fill() }
      cx.globalCompositeOperation = 'source-over';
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
export const FIN = { bon: { rayons: 0.13, lueur: 0.9, tas: 7, feux: 1, eclats: 7, pieces: 46 }, moyen: { rayons: 0.05, lueur: 0.4, tas: 3, feux: 0.75, eclats: 3, pieces: 10 }, nul: { rayons: 0, lueur: 0, tas: 0, feux: 0.3, eclats: 0, pieces: 0 } };
export function tresor(cx, l, h, e, t, variante, pieces) {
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
export const TEINTES = { bois: ['#7a4a26', '#c08a52'], argile: ['#a0522d', '#e09a6a'], pierre: ['#9a8f80', '#c9bfae'], bronze: ['#b06a2e', '#e0a060'], fer: ['#5d6670', '#aeb8c2'], argent: ['#9aa3ad', '#f2f5f8'], jade: ['#2f9a72', '#7fe0b6'], or: ['#d9a21e', '#ffe08a'], lapis: ['#1f3f8f', '#7fa6ff'], obsidienne: ['#2a2238', '#b79cff'],
  cristal: ['#5fb8cc', '#e6fbff'], ambre: ['#c47a12', '#ffd27a'], os: ['#cdbf9e', '#fff6e0'], meteorite: ['#3a3430', '#ff8a4a'], soleil: ['#e0a000', '#fff3a0'] };
export function totem(cx, l, h, e, t, sorte, coul, nom) {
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
  cx.fillText(nom || `Totem ${sorte === 'or' || sorte === 'obsidienne' ? 'd’' : 'de '}${sorte}`, x, y + 48); cx.globalAlpha = 1;
}

// ---------- Particules (poussière, étincelles, pièces, gravats) ----------
export function particules() {
  let ps = [];
  return {
    emettre(x, y, n, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = k === 'etincelle' ? 40 + Math.random() * 90 : 8 + Math.random() * 26; ps.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, m: k === 'etincelle' ? 0.6 : 0.9 + Math.random() * 0.6, r: k === 'gravat' ? 1.5 + Math.random() * 2.5 : 1 + Math.random() * 2, cx: x, cy: y }) } },
    avancer(dt) { for (const p of ps) { p.l += dt; if (p.k === 'gravat') { p.x += (p.cx - p.x) * dt * 3; p.y += (p.cy - p.y) * dt * 3; p.r *= 0.985 } else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96 } } ps = ps.filter(p => p.l < p.m) },
    dessiner(cx) { for (const p of ps) { const a = 1 - p.l / p.m; cx.fillStyle = p.k === 'etincelle' ? `rgba(255,226,150,${a})` : p.k === 'gravat' ? `rgba(70,45,25,${a})` : `rgba(226,196,150,${a * 0.7})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill() } },
    vider() { ps = [] }
  };
}

// Points d'un chemin (une entrée −1 − n : approche d'un piège en n, puis demi-tour).
export function points(G, cases) { const p = []; for (const i of cases) { if (i < 0) { const [tx, ty] = G.cen(-1 - i), [px, py] = p[p.length - 1]; p.push([px + (tx - px) * 0.5, py + (ty - py) * 0.5]) } else p.push(G.cen(i)) } return p }
export function parcours(pts) { const seg = []; let len = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l } return { pts, seg, len, d: 0 } }
export function position(w, d) { let i = 0; while (i < w.seg.length - 1 && d > w.seg[i]) { d -= w.seg[i]; i++ } const f = w.seg[i] ? Math.min(1, d / w.seg[i]) : 1, a = w.pts[i], b = w.pts[i + 1] || a; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], -(b[1] - a[1]))] }

// Flèches de la carte.
export const FLECHES = { '↑': [[0, 8, 0, -7], [-6, -1, 0, -7, 6, -1]], '↓': [[0, -8, 0, 7], [-6, 1, 0, 7, 6, 1]], '←': [[8, 0, -7, 0], [-1, -6, -7, 0, -1, 6]], '→': [[-8, 0, 7, 0], [1, -6, 7, 0, 1, 6]],
  '↩': [[5, 8, 5, -2, 4, -5, 2, -7, -1, -7, -3, -5, -4, -2, -4, 4], [-8, 1, -4, 6, 0, 1]] };
export function fleche(cx, f, x, y, s) {
  cx.save(); cx.translate(x, y); cx.scale(s / 24, s / 24); cx.lineWidth = 2.6; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath();
  for (const tr of FLECHES[f]) { cx.moveTo(tr[0], tr[1]); for (let k = 2; k < tr.length; k += 2) cx.lineTo(tr[k], tr[k + 1]) } cx.stroke(); cx.restore();
}
