// Dédale — module du jeu pour le hub de Brainer (contrat : REGLES.md §1). Version « boussole ».
// Spec : jeux/dedale/fiche.md. Logique pure dans coeur.js ; dessins partagés dans dessin.js ; succès dans succes.js.
// Ici : mise en page, rosace, avancée du marcheur, front de fin de temps, orages, trésor, signaux au cadre.
// Maquette : jeux/dedale/maquette.html (artefact « Brainer · dedale »).
import * as C from './coeur.js';
import * as D from './dessin.js';
import * as Su from './succes.js';

const VERSION = '0.3.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const { DX, DY, OUVERTURE, GLISSE, TRESOR, TOTEM, MORT, lisse } = D;
const GRONDE = 1.8, ORAGE = 1.5, TOAST = 2.6, CHARGE = 5 - ORAGE;   // orage : charge et message 3,5 s, éclair et rotation 1,5 s (5 s au plus, coeur.ORAGE_ANIM)
const hash = q => { const v = Math.sin(q) * 43758.5453; return v - Math.floor(v) };

// ---------- Dessins propres au jeu ----------
function aiguille(cx, x, y, a, sc, al, c) {   // le marcheur : un triangle qui pointe où il regarde (même dessin au centre de la rosace)
  if (al <= 0) return;
  cx.save(); cx.globalAlpha = al; cx.translate(x, y);
  cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(0, 0, 0, 0, 0, c * 0.9); g.addColorStop(0, 'rgba(200,245,255,.35)'); g.addColorStop(1, 'rgba(200,245,255,0)'); cx.fillStyle = g; cx.fillRect(-c, -c, c * 2, c * 2); cx.globalCompositeOperation = 'source-over';
  cx.rotate(a); cx.scale(sc, sc);
  const L = c * 0.36, l = c * 0.27;
  const tri = (ox, oy) => { cx.beginPath(); cx.moveTo(ox, -L + oy); cx.lineTo(l + ox, L * 0.75 + oy); cx.lineTo(-l + ox, L * 0.75 + oy); cx.closePath() };
  cx.fillStyle = 'rgba(0,0,0,.35)'; tri(2, 3); cx.fill();
  cx.fillStyle = '#4fd6e3'; cx.strokeStyle = '#082a31'; cx.lineWidth = 2; cx.lineJoin = 'round'; tri(0, 0); cx.fill(); cx.stroke();
  cx.restore();
}
function eclair(cx, x0, y0, x1, y1, s, w) {   // un éclair en zigzag, halo puis cœur blanc
  const pts = [[x0, y0]], n = 9; for (let i = 1; i < n; i++) { const u = i / n, d = Math.hypot(x1 - x0, y1 - y0) * 0.12; pts.push([x0 + (x1 - x0) * u + (hash(i * 7.1 + s) - 0.5) * d, y0 + (y1 - y0) * u + (hash(i * 3.7 + s) - 0.5) * d]) } pts.push([x1, y1]);
  for (const [col, lw] of [['rgba(120,190,255,.35)', w * 4], ['rgba(170,220,255,.8)', w * 1.8], ['#ffffff', w * 0.7]]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.lineJoin = 'round'; cx.beginPath(); pts.forEach(([a, b], i) => i ? cx.lineTo(a, b) : cx.moveTo(a, b)); cx.stroke() }
}
function sortieEffet(cx, V, r, t) {   // la lumière du jour entre par la porte de sortie, avec des poussières qui dansent ; limitée à la case de la sortie, sous les murs
  const { G } = V, P = V.s.portes[0], d = P.s, P0 = G.portes[0], len = G.c - G.w, c = G.c, n = V.s.t;
  cx.save(); cx.globalAlpha = r;
  const X = G.ox + (P.c % n) * c, Y = G.oy + Math.floor(P.c / n) * c, o = 30;   // la case de la sortie, prolongée vers l'extérieur
  cx.beginPath(); cx.rect(X + Math.min(0, DX[d]) * o, Y + Math.min(0, DY[d]) * o, c + Math.abs(DX[d]) * o, c + Math.abs(DY[d]) * o); cx.clip();
  const ex = P0.gx + DX[d] * 26, ey = P0.gy + DY[d] * 26, ix = P0.gx - DX[d] * c, iy = P0.gy - DY[d] * c, px = -DY[d], py = DX[d];
  const g = cx.createLinearGradient(ex, ey, ix, iy), f = 26 / (26 + c);   // f : la porte ; la moitié de la case devant elle reste presque blanche
  g.addColorStop(0, 'rgba(240,248,255,.95)'); g.addColorStop(f, 'rgba(240,248,255,.95)'); g.addColorStop(f + (1 - f) * 0.5, 'rgba(240,248,255,.8)'); g.addColorStop(f + (1 - f) * 0.75, 'rgba(240,248,255,.25)'); g.addColorStop(1, 'rgba(240,248,255,0)');
  cx.globalCompositeOperation = 'lighter'; cx.fillStyle = g; cx.beginPath();
  cx.moveTo(ex + px * len * 0.4, ey + py * len * 0.4); cx.lineTo(ex - px * len * 0.4, ey - py * len * 0.4); cx.lineTo(ix - px * len * 0.48, iy - py * len * 0.48); cx.lineTo(ix + px * len * 0.48, iy + py * len * 0.48); cx.fill();
  for (let i = 0; i < 5; i++) { const u = (t * 0.15 + i / 5) % 1, w = Math.sin(t * 1.3 + i * 2) * 0.35; const x = ex + (ix - ex) * u + px * len * w * 0.45, y = ey + (iy - ey) * u + py * len * w * 0.45; cx.fillStyle = `rgba(255,255,255,${0.7 * Math.sin(u * Math.PI)})`; cx.fillRect(x - 1, y - 1, 2, 2) }
  cx.restore();
}
function actifs(cx, V, m, t) {   // pièges activés : dalles à pointes, visibles à deux cases du marcheur, à une case dans le noir
  const { G } = V, w = G.c * 0.62;
  for (const a of V.s.actifs) {
    const dx = Math.abs(a.c % V.s.t - m.c % V.s.t), dy = Math.abs(Math.floor(a.c / V.s.t) - Math.floor(m.c / V.s.t));
    a.vu = Math.max(0, Math.min(1, (a.vu || 0) + (Math.max(dx, dy) <= (V.L[a.c] < 0.5 ? 1 : 2) ? 0.12 : -0.08)));
    if (a.vu <= 0) continue;
    cx.globalAlpha = a.vu;
    const [x, y] = G.cen(a.c), st = C.etatActif(a, t), tr = st === 'tremble' ? Math.sin(t * 60) * 1.2 : 0;
    cx.fillStyle = '#3a2416'; cx.fillRect(x - w / 2, y - w / 2, w, w); cx.strokeStyle = '#7b5233'; cx.lineWidth = 1.5; cx.strokeRect(x - w / 2 + 1, y - w / 2 + 1, w - 2, w - 2);
    const g = w / 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const px = x - w / 2 + g * (i + 0.5) + tr, py = y - w / 2 + g * (j + 0.5);
      if (st === 'haut') { const r = g * 0.36; cx.fillStyle = 'rgba(0,0,0,.5)'; cx.beginPath(); cx.moveTo(px + 1.5, py - r + 1.5); cx.lineTo(px + r + 1.5, py + r + 1.5); cx.lineTo(px - r + 1.5, py + r + 1.5); cx.fill(); cx.fillStyle = '#eae4d8'; cx.beginPath(); cx.moveTo(px, py - r); cx.lineTo(px + r, py + r); cx.lineTo(px - r, py + r); cx.fill() }
      else { cx.fillStyle = st === 'tremble' ? '#c9a37a' : '#1a0f08'; cx.beginPath(); cx.arc(px, py, g * 0.14, 0, 7); cx.fill() }
    }
    cx.globalAlpha = 1;
  }
}

// ---------- Le front : la mort de fin de temps avance dans les couloirs depuis l'entrée ----------
const PAS = 0.18 / 0.85;
function fabriquerFront(V, M, t0) {
  const s = V.s, t = s.t, N = t * t, src = M.id === 'scarabees' ? (t >> 1) * t + (t >> 1) : s.cc;   // les scarabées sortent d'une trappe au centre
  const dist = new Int16Array(N).fill(-1), par = new Int16Array(N).fill(-1), q = [src]; dist[src] = 0;
  while (q.length) { const c = q.shift(); for (let k = 0; k < 4; k++) if (s.op[c] >> k & 1) { const n = C.voisin(t, c, k); if (dist[n] < 0) { dist[n] = dist[c] + 1; par[n] = c; q.push(n) } } }
  let mx = 1; for (const x of dist) mx = Math.max(mx, x);
  const dessin = M.id === 'brume' ? 'brume-toxique' : M.id;   // la brume : le souffle toxique (validé)
  const Dm = D.preparerMort(V, { ...M, id: dessin, source: 'x' });
  Dm.src = [src]; Dm.par = par; Dm.ordre = Float32Array.from(dist, x => Math.max(0, x) * PAS); Dm.chemins = [];
  return { dist, par, mx, D: Dm, M, dessin, src, D0: dist[s.portes[0].c], t0, graines: Array.from({ length: 400 }, () => [Math.random(), Math.random(), Math.random()]) };
}
function frontSur(cx, V, F, N, t, toute) {
  const G = V.G, c = G.c;
  D.mort(cx, V, F.D, Math.max(0, N) * 0.18 * 2.8, t);
  const le = (i, x) => { const p = F.par[i], [bx, by] = G.cen(i); if (p < 0) return [bx, by, 0]; const [ax, ay] = G.cen(p), u = x - F.dist[i] + 1; return [ax + (bx - ax) * u, ay + (by - ay) * u, Math.atan2(bx - ax, -(by - ay))] };
  if (F.dessin !== 'scarabees') return;
  const [tx, ty] = G.cen(F.src), o = lisse((t - F.t0) / 0.6 + (toute ? 1 : 0)), w = c * 0.5;   // la trappe au centre, ouverte
  cx.fillStyle = '#050302'; cx.fillRect(tx - w / 2, ty - w / 2, w, w); cx.strokeStyle = '#6b4a2c'; cx.lineWidth = 2; cx.strokeRect(tx - w / 2, ty - w / 2, w, w);
  cx.fillStyle = '#7b5233'; cx.fillRect(tx - w / 2, ty - w / 2 - w * o * 0.55, w, w * (1 - o) + w * o * 0.25);
  for (let i = 0; i < F.dist.length; i++) {   // la horde : serrée sur le front, lente
    const d = F.dist[i]; if (d < 0 || d > N + 1 || (!toute && d < N - 2.2)) continue;
    for (let k = 0; k < (toute && d < N - 2.2 ? 4 : 7); k++) {
      const g = F.graines[(i * 7 + k) % 400], x = Math.min(N, d) - g[0] * g[0] * (toute && d < N - 2.2 ? 1 : 1.6); if (x < d - 1 || x > N) continue;
      const [px, py, a] = le(i, x), lat = (g[1] - 0.5) * c * 0.42;
      D.scarabee(cx, px + Math.cos(a) * lat + Math.sin(t * 1.2 + g[2] * 9) * 1.2, py + Math.sin(a) * lat, a + Math.sin(t * 2 + g[2] * 7) * 0.25, c * 0.26, t * 0.35);
    }
  }
}
const IMG_RELIQUE = new Map();
function imageRelique(L) {   // la miniature du succès de la relique, dessinée une fois
  if (!IMG_RELIQUE.has(L)) { const cv = document.createElement('canvas'); cv.width = cv.height = Su.MW; const x = Su.SUCCES.find(y => y.id === 'totem-evasion-' + L); if (x) try { Su.miniSucces(cv, x) } catch (er) {} IMG_RELIQUE.set(L, cv) }
  return IMG_RELIQUE.get(L);
}
function relique(cx, V, x, y, s, t) {   // la relique posée au sol : un halo doré qui pulse, la miniature par-dessus
  D.halo(cx, x, y, s * 0.9, t);
  cx.drawImage(imageRelique(V.s.reliqueL), x - s / 2, y - s / 2, s, s);
}
function suivanteMort() {   // rotation : chaque partie, la mort suivante
  let i = 0; try { i = +(localStorage.getItem('brainer.dedale.mort') || 0) || 0 } catch (er) {}
  try { localStorage.setItem('brainer.dedale.mort', String((i + 1) % C.MORTS.length)) } catch (er) {}
  return C.MORTS[i % C.MORTS.length];
}

// ---------- Décor d'accueil : une salle vue du dessus, lanternes allumées, le marcheur qui rejoint la sortie ----------
function decor(canvas) {
  const cx = canvas.getContext('2d');
  let V = null, raf = 0, w = null, depart = 0;
  const preparer = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, dpr = canvas.width / Math.max(1, l);
    const s = C.salle(5);
    V = D.vue(s, l, h, dpr, 0, 0, -Math.min(l, h) * 0.06);
    V.lampes.forEach(lp => { lp.on = 1 });
    const P0 = V.G.portes[0], d = s.portes[0].s;
    w = D.parcours([...D.points(V.G, s.route), [P0.gx + DX[d] * 30, P0.gy + DY[d] * 30]]); depart = performance.now();
  };
  preparer();
  const dessiner = ms => {
    const t = ms / 1000, dpr = canvas.width / Math.max(1, canvas.clientWidth);
    if (Math.abs(V.G.l - canvas.clientWidth) > 1 || Math.abs(V.G.h - canvas.clientHeight) > 1) preparer();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = ((ms - depart) / 1000 * V.G.c * 1.6) % (w.len + V.G.c * 6), [x, y, a] = D.position(w, Math.min(e, w.len));
    D.lumiere(V, { x, y, a: 1 }, 0);
    cx.drawImage(V.sol, 0, 0, V.G.l, V.G.h); D.pieges(cx, V); D.lueurs(cx, V, t); sortieEffet(cx, V, 1, t); D.murs(cx, V, 1); D.portes(cx, V, 1, 1); D.supports(cx, V, t);
    aiguille(cx, x, y, a, 1, e > w.len ? Math.max(0, 1 - (e - w.len) / (V.G.c * 2)) : 1, V.G.c);
    cx.fillStyle = 'rgba(10,19,34,.35)'; cx.fillRect(0, 0, V.G.l, V.G.h);
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf), redimensionner: preparer };
}

// ---------- Tutoriel, carte 2 : la rosace et l'orage (illustration animée, en boucle) ----------
// Même code que l'onglet Tutoriel de la maquette « Brainer · visuel · dedale ».
function tutoBoussole(canvas) {
  const cx = canvas.getContext('2d');
  const css = n => getComputedStyle(canvas).getPropertyValue(n).trim();
  const coul = { jeu: css('--jeu') || '#e9a868', panel: css('--panel') || '#13223b', key: css('--key') || '#1d2e4a', line: css('--line') || '#2a3f60', text: css('--text') || '#e8f1fb', muted: css('--muted') || '#93a7c2', onacc: css('--onacc') || '#0a1322', ok: css('--ok') || '#5fe0a0', police: getComputedStyle(canvas).fontFamily || 'Fredoka, system-ui, sans-serif' };
  const lis = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) };
  const h1 = q => { const v = Math.sin(q) * 43758.5453; return v - Math.floor(v) };
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  // Le scénario (s) : devant → il avance ; sa droite → il tourne et avance ; l'orage tourne la rosace ; devant → il avance encore.
  const BOUCLE = 12.5, APPUIS = [[1.2, 0], [3.4, 1], [9.0, 0]], ORAGE0 = 5.6, ORAGE = 1.5;
  const LEGENDES = [[0, 'Le pétale ocre : devant lui'], [1.2, 'Devant : il avance'], [3.4, 'Sa droite : ici, vers le bas'], [ORAGE0 - 1.2, 'L’orage se charge…'], [ORAGE0, 'La rosace tourne !'], [ORAGE0 + ORAGE + 0.3, 'L’ocre reste devant lui'], [9.0, 'Devant : il avance'], [11.2, '']];
  function etat(t) {   // position du marcheur et de la rosace à l'instant t
    let c = [0, 0], cap = 1, from = null, k = 1, ros = 0, appui = null;
    for (const [ta, p] of APPUIS) {
      if (t < ta) break;
      const d = (cap + p) % 4, n = [c[0] + DX[d], c[1] + DY[d]], f = lis((t - ta - 0.15) / 0.35);
      appui = { p, t: t - ta }; cap = d; from = c; c = n; k = f;
    }
    if (t >= ORAGE0) ros = lis((t - ORAGE0 - 0.3) / 0.9) * (Math.PI * 2 + Math.PI / 2);
    return { c, from, k, cap, ros: t >= ORAGE0 + ORAGE ? Math.PI / 2 : ros, appui };
  }
  function eclair(x0, y0, x1, y1, s, w) {
    const P = [[x0, y0]]; for (let i = 1; i < 7; i++) { const u = i / 7, d = Math.hypot(x1 - x0, y1 - y0) * 0.14; P.push([x0 + (x1 - x0) * u + (h1(i * 7.1 + s) - 0.5) * d, y0 + (y1 - y0) * u + (h1(i * 3.7 + s) - 0.5) * d]) } P.push([x1, y1]);
    for (const [col, lw] of [['rgba(120,190,255,.35)', w * 4], ['rgba(170,220,255,.8)', w * 1.8], ['#fff', w * 0.7]]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.beginPath(); P.forEach(([a, b], i) => i ? cx.lineTo(a, b) : cx.moveTo(a, b)); cx.stroke() }
  }
  function triangle(x, y, a, c, al = 1) {
    cx.save(); cx.globalAlpha = al; cx.translate(x, y); cx.rotate(a);
    const L = c * 0.36, l = c * 0.27; cx.beginPath(); cx.moveTo(0, -L); cx.lineTo(l, L * 0.75); cx.lineTo(-l, L * 0.75); cx.closePath();
    cx.fillStyle = '#4fd6e3'; cx.strokeStyle = '#082a31'; cx.lineWidth = 2; cx.lineJoin = 'round'; cx.fill(); cx.stroke(); cx.restore();
  }
  function fleche(x, y, s, col) { cx.save(); cx.translate(x, y); cx.scale(s / 24, s / 24); cx.strokeStyle = col; cx.lineWidth = 2.6; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(0, 8); cx.lineTo(0, -7); cx.moveTo(-6, -1); cx.lineTo(0, -7); cx.lineTo(6, -1); cx.stroke(); cx.restore() }
  let raf = 0; const t0 = performance.now();
  const image = ms => {
    const l = canvas.clientWidth, h = canvas.clientHeight, dpr = canvas.width / Math.max(1, l), t = ((ms - t0) / 1000) % BOUCLE;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, l, h);
    const g = cx.createRadialGradient(l / 2, h / 2, 20, l / 2, h / 2, Math.max(l, h) * 0.8); g.addColorStop(0, '#4a3523'); g.addColorStop(1, '#1f1610'); cx.fillStyle = g; cx.fillRect(0, 0, l, h);
    const fs = Math.max(10, Math.round(h * 0.062)); cx.font = `600 ${fs}px ${coul.police}`; const lw = cx.measureText('sa gauche').width;
    const haut = 28, r = Math.min((h - haut) * 0.3, l * 0.15), rx = l - r - lw - 8, ry = haut + (h - haut) / 2;
    const zone = rx - r - lw - 10, c = Math.min((zone - 12) / 3, (h - haut - 12) / 3), ox = Math.max(10, (zone - 3 * c) / 2), oy = ry - 1.5 * c;
    const E = etat(t);
    // la salle : 3 × 3 dalles dans une enceinte
    cx.fillStyle = '#6f5236'; cx.fillRect(ox, oy, 3 * c, 3 * c);
    for (let i = 0; i < 9; i++) { cx.fillStyle = ['#8c6b47', '#86663f', '#93714c', '#7f6040'][(i * 7) % 4]; cx.fillRect(ox + (i % 3) * c + 1.5, oy + Math.floor(i / 3) * c + 1.5, c - 3, c - 3) }
    cx.strokeStyle = '#d6a76c'; cx.lineWidth = Math.max(3, c * 0.14); cx.strokeRect(ox, oy, 3 * c, 3 * c);
    // le chemin parcouru
    const cen = ([x, y]) => [ox + (x + 0.5) * c, oy + (y + 0.5) * c];
    const [ax, ay] = E.from ? cen(E.from) : cen(E.c), [bx, by] = cen(E.c), mx = ax + (bx - ax) * E.k, my = ay + (by - ay) * E.k;
    triangle(mx, my, E.cap * Math.PI / 2, c * 1.05, t > BOUCLE - 0.6 ? (BOUCLE - t) / 0.6 : Math.min(1, t / 0.4));
    // la charge de l'orage, puis l'explosion
    cx.save(); cx.globalCompositeOperation = 'lighter';
    const u = (t - (ORAGE0 - 2)) / 2;
    if (u > 0 && t < ORAGE0) { const I = lis(u), sd = Math.floor(t * 18);
      const ha = cx.createRadialGradient(rx, ry, r * 0.8, rx, ry, r * (1.3 + 0.5 * I)); ha.addColorStop(0, `rgba(120,190,255,${0.45 * I})`); ha.addColorStop(1, 'rgba(120,190,255,0)'); cx.fillStyle = ha; cx.fillRect(rx - r * 2, ry - r * 2, r * 4, r * 4);
      for (let i = 0; i < 4 + 18 * I; i++) { const a = t * (1.5 + h1(i) * 2) * (i % 2 ? 1 : -1) + h1(i * 3.3) * 6.283, d = r * (1.08 + 0.18 * h1(i * 5.1)); cx.fillStyle = `rgba(200,235,255,${0.4 + 0.6 * I})`; cx.fillRect(rx + Math.cos(a) * d - 1.2, ry + Math.sin(a) * d - 1.2, 2.4, 2.4) }
      if (I > 0.6) for (let i = 0; i < 2; i++) { const a = h1(sd + i * 9) * 6.283; eclair(rx + Math.cos(a) * r * 1.35, ry + Math.sin(a) * r * 1.35, rx + Math.cos(a + 0.3) * r * 0.98, ry + Math.sin(a + 0.3) * r * 0.98, sd + i, 1) } }
    const k = t - ORAGE0;
    if (k >= 0 && k < ORAGE) {
      if (k < 0.3) { const f = 1 - k / 0.3; cx.fillStyle = `rgba(200,230,255,${0.5 * f})`; cx.fillRect(0, 0, l, h); cx.strokeStyle = `rgba(170,220,255,${0.8 * f})`; cx.lineWidth = 5 * f + 1; cx.beginPath(); cx.arc(rx, ry, r * (1 + 3 * k / 0.3), 0, 7); cx.stroke()
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, L = r * (1.5 + 1.6 * k / 0.3); eclair(rx + Math.cos(a) * r * 0.9, ry + Math.sin(a) * r * 0.9, rx + Math.cos(a) * L, ry + Math.sin(a) * L, i * 13 + Math.floor(t * 30), 1.6) } }
      const ha = cx.createRadialGradient(rx, ry, r * 0.5, rx, ry, r * 1.7); ha.addColorStop(0, 'rgba(140,200,255,.35)'); ha.addColorStop(1, 'rgba(140,200,255,0)'); cx.fillStyle = ha; cx.fillRect(rx - r * 2, ry - r * 2, r * 4, r * 4);
    }
    cx.restore();
    // la rosace : le pétale ocre (devant), puis sa droite, derrière, sa gauche
    cx.save(); cx.translate(rx, ry); cx.rotate(E.ros);
    cx.fillStyle = coul.panel; cx.strokeStyle = coul.line; cx.lineWidth = 1; cx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 4 === 0 ? r * 1.02 : i % 2 === 0 ? r * 0.66 : r * 0.46; i ? cx.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr) : cx.moveTo(Math.sin(a) * rr, -Math.cos(a) * rr) } cx.closePath(); cx.fill(); cx.stroke();
    for (let p = 0; p < 4; p++) {
      const fl = E.appui && E.appui.p === p && E.appui.t < 0.35;
      cx.save(); cx.rotate(p * Math.PI / 2); cx.fillStyle = fl ? coul.ok : p === 0 ? coul.jeu : coul.key; cx.strokeStyle = coul.line;
      cx.beginPath(); cx.moveTo(0, -r * 0.98); cx.lineTo(r * 0.24, -r * 0.42); cx.quadraticCurveTo(0, -r * 0.28, -r * 0.24, -r * 0.42); cx.closePath(); cx.fill(); cx.stroke();
      fleche(0, -r * 0.62, r * 0.3, fl || p === 0 ? coul.onacc : coul.text); cx.restore();
    }
    cx.restore();
    triangle(rx, ry, E.ros, r * 0.62);
    // le doigt qui touche le pétale
    if (E.appui && E.appui.t < 0.6) { const a = E.ros + E.appui.p * Math.PI / 2, d = r * 0.7, al = 1 - E.appui.t / 0.6; cx.fillStyle = `rgba(255,255,255,${0.55 * al})`; cx.beginPath(); cx.arc(rx + Math.sin(a) * d, ry - Math.cos(a) * d, 9 + 8 * E.appui.t, 0, 7); cx.fill() }
    // noms des pétales, qui tournent avec eux
    cx.font = `600 ${fs}px ${coul.police}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    ['devant', 'sa droite', 'derrière', 'sa gauche'].forEach((n, p) => { const a = E.ros + p * Math.PI / 2, sx = Math.sin(a), sy = -Math.cos(a), w = cx.measureText(n).width, d = r * 1.02 + 4 + Math.abs(sx) * w / 2 + Math.abs(sy) * fs * 0.6;
      const fl = E.appui && E.appui.p === p && E.appui.t < 1.2; cx.fillStyle = p === 0 ? coul.jeu : fl ? coul.ok : coul.muted; cx.fillText(n, rx + sx * d, ry + sy * d) });
    // la légende du moment
    let txt = ''; for (const [ta, s] of LEGENDES) if (t >= ta) txt = s;
    cx.textAlign = 'center'; cx.fillStyle = coul.text; cx.font = `600 14px ${coul.police}`; cx.fillText(txt, l / 2, 15);
    raf = requestAnimationFrame(image);
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Partie ----------
// Le joueur commande le marcheur avec la rosace, relative à son cap : devant (pétale ocre), sa droite, derrière, sa gauche.
// Chaque appui le tourne puis l'avance d'une case. Clavier : la flèche désigne le pétale placé dans cette direction à l'écran.
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const cx = canvas.getContext('2d'), survie = mode === 'survie';
  const css = n => getComputedStyle(canvas).getPropertyValue(n).trim();
  let coul = {};
  const couleurs = () => { coul = { jeu: css('--jeu') || '#e9a868', panel: css('--panel') || '#13223b', key: css('--key') || '#1d2e4a', line: css('--line') || '#2a3f60', text: css('--text') || '#e8f1fb', muted: css('--muted') || '#93a7c2', onacc: css('--onacc') || '#0a1322', ok: css('--ok') || '#5fe0a0', err: css('--err') || '#ff7a6b', police: getComputedStyle(canvas).fontFamily || 'Fredoka, system-ui, sans-serif' } };
  couleurs();
  canvas.style.touchAction = 'none';
  const vibrer = p => { if (vibrations === false) return; try { navigator.vibrate?.(p) } catch (er) {} };
  const fx = D.particules();

  // état
  let L = niveau || 1, P = C.parametres(L);
  const dureeSalle = () => survie ? C.DUREE_SALLE_EVASION(L) : P.dur, debutFront = () => survie ? C.FRONT_EVASION : C.FRONT;
  const S = { phase: 'glisse', t: 0, t0: 0, V: null, suiv: null, salle: 0, horloge: survie ? C.DUREE_SALLE_EVASION(L) : P.dur, appuis: 0, butees: 0, chutes: 0, repousse: 0, mort: null,
    rosOff: 0, rosVis: 0, rosT: 0, rosAnim: null, debut: 0, buteesSalle: 0, chutesSalle: 0, tNiv: 0, relSalle: -1, mortPiege: false };
  let m = { c: 0, cap: 0, ang: 0, x: 0, y: 0, a: 1, sc: 1 }, mv = null, choc = null, file = null, bute = null, touche = null, chute = null, pieces = [], sens = [0, -1], variante = 'bon', lampesT = 0;
  let raf = 0, avant = performance.now(), enPause = false, finie = false, arret = false, dernierTemps = -1;
  let mortPartie = null, exact = 0, donne = 0;
  const salles = [], toasts = [];
  // Évasion : la salle de la relique de ce niveau (une des 3, au hasard), si elle n'est pas encore obtenue
  const tirerRelique = () => { S.relSalle = survie && C.RELIQUES.some(([n]) => n === L) && !Su.aObtenu('totem-evasion-' + L) ? Math.floor(Math.random() * C.SALLES) : -1 };
  const dpr = () => canvas.width / Math.max(1, canvas.clientWidth);
  const ecoute = Su.quandObtenu(x => toasts.push({ nom: x.nom, t: null }));

  // mise en page : en-tête (messages), labyrinthe, rosace en bas
  let Lp = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, r = Math.max(52, Math.min(86, Math.min(l * 0.22, h * 0.13)));
    Lp = { l, h, r, haut: 52, bas: 2 * r + 46 };
  };
  mettreEnPage();
  const ROSE = { x: 0, y: 0, r: 0 };
  const placerRose = () => { ROSE.r = Lp.r; ROSE.x = Lp.l / 2; ROSE.y = S.V && S.V.G ? Math.min(S.V.G.oy + S.V.G.S + 22 + Lp.r, Lp.h - Lp.r - 26) : Lp.h - Lp.r - 26 };
  const vueSalle = s => D.vue(s, Lp.l, Lp.h, dpr(), Lp.haut, Lp.bas, 14);
  const nouvelle = () => {
    const rel = S.relSalle >= 0 && S.salle % C.SALLES === S.relSalle, s = C.salle(L, Math.random, { relique: rel });
    if (s.relique >= 0) s.reliqueL = L;
    S.suiv = vueSalle(s);
  };
  const angleRose = () => S.rosVis;   // la rosace est fixe (pétale ocre en haut) ; seul l'orage la fait tourner

  function entrer() {
    S.V = S.suiv; S.suiv = null; S.phase = 'ouverture'; S.t0 = S.t; lampesT = 0; S.debut = S.appuis; S.buteesSalle = 0; S.chutesSalle = 0;
    if (survie) { S.horloge = dureeSalle(); S.repousse = 0 }
    const s = S.V.s, [x, y] = S.V.G.cen(s.cc);
    m = { c: s.cc, cap: s.depart, ang: s.depart * Math.PI / 2, x, y, a: 0, sc: 1 }; chute = null; mv = null; file = null; S.V.front = null;
    placerRose();
    salles.push({ L, t: s.t, court: s.court, pieges: s.pieges.length, actifs: s.actifs.length, cle: s.cle >= 0, noir: s.noirCases || 0, appuis: 0, butees: 0, chutes: 0, repousse: 0, res: null });
  }
  const salleEnCours = () => salles[salles.length - 1];

  // ---------- commandes ----------
  function commander(p) {
    if (S.phase !== 'jeu' || S.rosAnim || finie || enPause) return;
    if (mv || chute) { file = p; return }
    const V = S.V, s = V.s, t = s.t, d = (m.cap + p) % 4;
    S.appuis++; salleEnCours().appuis++; touche = { p, t: S.t, ok: true };
    const sortie = s.portes[0];
    if (m.c === sortie.c && d === sortie.s) {   // franchir la porte
      if (sortie.fermee && !V.cle) { erreur(d, 'La sortie est fermée : il faut la clé'); return }
      m.cap = d; const P0 = V.G.portes[0]; mv = { de: [m.x, m.y], a: [P0.gx + DX[d] * 30, P0.gy + DY[d] * 30], t: S.t, dur: 0.45, sortie: true }; return;
    }
    if (!(s.op[m.c] >> d & 1)) { erreur(d); return }
    const n = C.voisin(t, m.c, d), [x, y] = V.G.cen(n);
    if (noye(n)) { m.cap = d; repousser(m.c, d); return }   // il marche vers le front : repoussé sur place
    m.cap = d; mv = { de: [m.x, m.y], a: [x, y], t: S.t, dur: 0.16, n, avant: m.c };
  }
  function erreur(d, msg) { S.butees++; S.buteesSalle++; salleEnCours().butees++; touche.ok = false; bute = { d, t: S.t, msg }; vibrer(40); signaler('erreur', { serie: 0 }) }
  function horsPiege(c) {   // la case sûre la plus proche (ni piège visible, ni piège activé, ni front), en partant de c
    const s = S.V.s, pg = new Set([...s.pieges, ...s.actifs.map(a => a.c)]), ok = x => !pg.has(x) && !noye(x);
    if (ok(c)) return c;
    const vu = new Set([c]), q = [c];
    while (q.length) { const x = q.shift(); for (let d = 0; d < 4; d++) if (s.op[x] >> d & 1) { const n = C.voisin(s.t, x, d); if (n < 0 || vu.has(n)) continue; if (ok(n)) return n; vu.add(n); q.push(n) } }
    return s.cc;
  }
  function tomber(c, retour) {
    retour = horsPiege(retour);
    S.chutes++; S.chutesSalle++; salleEnCours().chutes++; const [x, y] = S.V.G.cen(c); chute = { x, y, fissures: [0, 1, 2, 3, 4].map(() => Math.random() * 7), retour, t: S.t }; S.phase = 'chute';
    for (let i = 0; i < 14; i++) fx.emettre(x + (Math.random() - 0.5) * S.V.G.c * 0.8, y + (Math.random() - 0.5) * S.V.G.c * 0.8, 1, 'gravat');
    vibrer(150); signaler('erreur', { serie: 0 }); if (survie) signaler('vie');
  }

  // ---------- front ----------
  const choisirMort = () => mortPartie ||= suivanteMort();
  const lancerFront = V => { V.front = { ...fabriquerFront(V, choisirMort(), S.t), h0: S.horloge } };
  const niveauFront = F => S.phase === 'mort' ? S.mort.N0 + (S.t - S.t0) * (F.mx + 2) / 2.4 : -1 + (F.D0 + 1.2) * (1 - S.horloge / F.h0);
  const noye = c => { const F = S.V && S.V.front; return !!F && F.dist[c] >= 0 && F.dist[c] < niveauFront(F) };
  const refuge = c => { const s = S.V.s, F = S.V.front; let best = -1; for (let d = 0; d < 4; d++) { if (!(s.op[c] >> d & 1)) continue; const n = C.voisin(s.t, c, d); if (n < 0 || noye(n) || s.pieges.includes(n)) continue; if (best < 0 || F.dist[n] > F.dist[best]) best = n } return best };
  const NOMS_FRONT = { eau: 'les eaux', sable: 'le sable', pieux: 'les pieux', scarabees: 'les scarabées', brume: 'la brume', feu: 'les flammes' };
  function repousser(c, d, vers) {   // contact avec le front : une vie cachée de moins, le marcheur recule
    if (S.repousse >= C.VIES_CACHEES) { mourir(); return }
    S.repousse++; salleEnCours().repousse++; const V = S.V, [x, y] = V.G.cen(c), F = V.front, part = { eau: 'goutte', brume: 'etincelle', feu: 'etincelle' }[F.M.id] || 'gravat';
    for (let i = 0; i < 12; i++) fx.emettre(x + (Math.random() - 0.5) * V.G.c * 0.6, y + (Math.random() - 0.5) * V.G.c * 0.6, 1, part);
    choc = { t: S.t }; vibrer(120);
    if (d != null) { bute = { d, t: S.t, msg: 'Repoussé par ' + NOMS_FRONT[F.M.id] }; if (touche) touche.ok = false }
    else { const [nx, ny] = V.G.cen(vers); for (let k = 0; k < 4; k++) if (C.voisin(V.s.t, c, k) === vers) m.cap = k; mv = { de: [m.x, m.y], a: [nx, ny], t: S.t, dur: 0.22, n: vers, avant: c }; bute = { d: (m.cap + 2) % 4, t: S.t - 0.15, msg: 'Le tombeau se remplit !' } }
  }
  function mourir() {
    const V = S.V; if (!V.front) lancerFront(V);
    const F = V.front, N0 = niveauFront(F), M = S.mortPiege ? C.MORTS.find(x => x.id === 'pieux') : F.M;   // la dernière vie perdue sur un piège : empalé
    Su.obtenir('mort-' + M.id); S.phase = 'mort'; S.t0 = S.t; S.mort = { M, N0, c: m.c }; mv = null; file = null;
    salleEnCours().res = 'mort'; vibrer([200, 100, 300]);
  }
  function gronder() { S.phase = 'gronde'; S.t0 = S.t; file = null; vibrer([80, 60, 120, 60, 200]) }
  function orage() {   // un quart, une moitié ou trois quarts de tour, jamais la même position ; hors chrono
    const q = 1 + Math.floor(Math.random() * 3); S.rosAnim = { t0: S.t, de: S.rosVis, q }; S.rosOff = (S.rosOff + q) % 4; S.rosT = 0; file = null; vibrer([120, 40, 30, 40, 80]);
  }
  function allerTresor() {
    variante = C.parfait(S.salle, S.chutes, S.butees) ? 'bon' : S.chutes >= 3 || S.salle === 0 ? 'nul' : 'moyen';
    if (variante === 'bon') Su.obtenir('totem-niv-' + L);
    S.suiv = 'tresor'; S.phase = 'glisse'; S.t0 = S.t;
  }
  function sortir() {   // la salle est franchie
    const V = S.V, s = V.s, sc = salleEnCours();
    if (V.front) Su.obtenir('survie-' + V.front.M.id);
    if (V.relique) Su.obtenir('totem-evasion-' + s.reliqueL);   // relique ramassée et salle franchie
    sc.res = 'sortie';
    exact += C.pointsSalle(L, s.court, sc.appuis, true); const points = Math.round(exact) - donne; donne += points;   // arrondi sur le cumul : 3 salles parfaites = 1000 × L
    S.salle++; signaler('reussite', { niveau: L, points });
    sens = [DX[s.portes[0].s], DY[s.portes[0].s]]; fx.emettre(V.G.portes[0].gx, V.G.portes[0].gy, 18, 'etincelle');
    if (!survie) { if (S.salle >= C.SALLES) allerTresor(); else { nouvelle(); S.phase = 'glisse'; S.t0 = S.t } return }
    if (S.salle % C.SALLES === 0) {   // Évasion : le niveau monte toutes les 3 salles, de deux s'il a pris moins de 2 min de jeu
      L += S.tNiv < C.MONTEE_RAPIDE ? 2 : 1; P = C.parametres(L); S.tNiv = 0; signaler('niveau', { niveau: L }); tirerRelique();
    }
    nouvelle(); S.phase = 'glisse'; S.t0 = S.t;
  }

  // ---------- obscurité : le noir arrive peu à peu, puis des salves rallument les lanternes mortes ----------
  function obscurite(V) {
    const s = V.s, E = s.eteintes, n = E.length, H = C.demiTemps(L, survie), T = lampesT;
    let v = 0;
    if (V.salve) { const u = T - V.salve.t0; v = C.salve(u, V.salve.k); if (u > C.dureeSalve(V.salve.k)) { V.prochaine = T + P.flash; V.salve = null; v = 0 } }   // la suivante : `flash` s après la fin de celle-ci
    else if (V.prochaine != null && T >= V.prochaine) { V.salve = { t0: T, k: V.nSalves = (V.nSalves || 0) + 1 }; v = C.salve(0, V.salve.k) }
    E.forEach((li, j) => {
      const Tj = H * (j + 1) / n, lp = V.lampes[li];
      if (T >= Tj) { lp.on = v; lp.off = 1 - v; if (V.prochaine == null) V.prochaine = Tj + P.flash }   // dès la première éteinte
      else if (T > Tj - C.GRESILLE) { const f = C.horreur(T - Tj + C.GRESILLE, 50 + j); lp.on = f > 0 ? 1 : 0.35; lp.off = 1 - lp.on }   // le dernier grésillement
      else { lp.on = 1; lp.off = 0 }
    });
  }

  // ---------- avancée ----------
  function avancer(dt) {
    const e = S.t - S.t0, V = S.V;
    if (S.phase === 'glisse') { if (e > GLISSE) { if (S.suiv === 'tresor') { S.phase = 'tresor'; S.t0 = S.t; pieces = [] } else { if (!S.suiv) nouvelle(); entrer() } } return }
    if (S.phase === 'ouverture') { V.lampes.forEach((lp, i) => { lp.on = lisse((e - 0.45 - i * 0.015) / 0.4) }); m.a = lisse((e - 0.2) / 0.4); if (e > OUVERTURE) { S.phase = 'jeu'; m.a = 1; if (arret) mourir() } return }
    if (S.phase === 'tresor') {
      const X = Lp.l / 2, Y = Lp.h / 2;
      if (e > 2 && e - dt <= 2) { const n = D.FIN[variante].pieces; for (let i = 0; i < n; i++) pieces.push({ x: X + (Math.random() - 0.5) * 40, y: Y - 34, vx: (Math.random() - 0.5) * 240, vy: -180 - Math.random() * 170, sol: Y + 14 + Math.random() * 40, r: 3 + Math.random() * 2 }) }
      for (const p of pieces) if (p.y < p.sol || p.vy < 0) { p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt } else p.y = p.sol;
      if (e > TRESOR + (variante === 'bon' ? 2.4 : 0)) finir();
      return;
    }
    if (S.phase === 'mort') { if (e > MORT) finir(); return }
    if (S.phase === 'gronde') { if (e > GRONDE) { canvas.style.transform = ''; S.phase = 'jeu'; lancerFront(V) } else { const k = 1 - e / GRONDE * 0.6; canvas.style.transform = `translate(${(Math.random() - 0.5) * 9 * k}px,${(Math.random() - 0.5) * 7 * k}px) rotate(${(Math.random() - 0.5) * 0.6 * k}deg)`; if (Math.random() < 0.5) fx.emettre(V.G.ox + Math.random() * V.G.S, V.G.oy + Math.random() * V.G.S, 1, 'gravat') } return }
    const s = V.s;
    if (S.rosAnim) { if (S.t - S.rosAnim.t0 > ORAGE) { S.rosVis = S.rosOff * Math.PI / 2; S.rosAnim = null } return }   // la rosace frappée par l'orage : le temps ne compte pas
    if (S.phase === 'jeu' && P.rot && !mv && !chute) { S.rosT += dt; if (S.rosT >= P.rot) { orage(); return } }
    if (V.libere != null && s.portes[0].fermee) {   // la clé libère la sortie (le jeu continue pendant ce temps)
      const k = S.t - V.libere;
      if (k >= C.LIBERE && !V.boum) { V.boum = true; const P0 = V.G.portes[0]; fx.emettre(P0.gx, P0.gy, 26, 'etincelle'); vibrer(60) }
      if (k >= C.LIBERE) V.portesOuv[0] = Math.max(V.portesOuv[0], Math.min(1, (k - C.LIBERE) / C.GRILLE));
    }
    if (S.phase === 'jeu' || S.phase === 'chute') {
      lampesT += dt; S.tNiv += dt; S.horloge = Math.max(0, S.horloge - dt);
      if (s.eteintes.length) obscurite(V);
      if (S.horloge <= debutFront() && !V.front && S.phase === 'jeu' && !mv) { gronder(); return }
      if (S.horloge <= 0 && !(mv && mv.sortie)) { mourir(); return }
    }
    m.ang += (((m.cap * Math.PI / 2 - m.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 16);
    if (S.phase === 'chute') {
      const k = S.t - chute.t; m.sc = 1 - lisse((k - 0.3) / 0.4); m.a = m.sc;
      if (k > 1.1) { m.c = chute.retour; [m.x, m.y] = V.G.cen(m.c); m.sc = 1; m.a = 1; chute = null; S.phase = 'jeu'; if (arret) mourir() }
      return;
    }
    if (S.phase !== 'jeu') return;
    if (mv) {
      const f = Math.min(1, (S.t - mv.t) / mv.dur); m.x = mv.de[0] + (mv.a[0] - mv.de[0]) * f; m.y = mv.de[1] + (mv.a[1] - mv.de[1]) * f;
      if (mv.sortie) { if (s.portes[0].fermee && V.cle) V.portesOuv[0] = Math.min(1, V.portesOuv[0] + dt * 5); if (f > 0.4) m.a = 1 - lisse((f - 0.6) / 0.4) }
      if (f < 1) return;
      const fini = mv; mv = null; if (!fini.sortie) m.prev = fini.avant;
      if (fini.sortie) { sortir(); return }
      m.c = fini.n;
      if (m.c === s.cle && !V.cle) { V.cle = true; V.libere = S.t; fx.emettre(m.x, m.y, 16, 'etincelle'); vibrer(40) }
      if (m.c === s.relique && !V.relique) { V.relique = true; fx.emettre(m.x, m.y, 22, 'etincelle'); vibrer(60) }
      if (s.pieges.includes(m.c)) { tomber(m.c, fini.avant); return }
      if (file != null) { const p = file; file = null; commander(p) }
    }
    if (!mv && noye(m.c)) { const q = refuge(m.c); if (q < 0) { mourir(); return } repousser(m.c, null, q); return }   // le front le rattrape : poussé en avant
    const actif = s.actifs.find(a => a.c === m.c);
    if (actif && !mv && C.etatActif(actif, S.t) === 'haut') tomber(m.c, m.prev ?? s.cc);
  }

  // ---------- rendu ----------
  function rosace() {   // la boussole : 4 pétales (devant, droite, derrière, gauche) sur une rose des vents
    const { x, y, r } = ROSE;
    let secoue = 0;
    if (P.rot && !S.rosAnim && (S.phase === 'jeu' || S.phase === 'chute')) {   // la charge s'accumule autour de la rosace
      const u = 1 - (P.rot - S.rosT) / CHARGE, I = Math.pow(Math.max(0, u), 1.6), sd = Math.floor(S.t * 18);   // la charge : les 3,5 s avant l'éclair
      if (I > 0) {
        cx.save(); cx.globalCompositeOperation = 'lighter';
        const halo = cx.createRadialGradient(x, y, r * 0.8, x, y, r * (1.3 + 0.5 * I)); halo.addColorStop(0, `rgba(120,190,255,${0.45 * I})`); halo.addColorStop(1, 'rgba(120,190,255,0)'); cx.fillStyle = halo; cx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
        for (let i = 0; i < 4 + 22 * I; i++) { const a = S.t * (1.5 + hash(i) * 2) * (i % 2 ? 1 : -1) + hash(i * 3.3) * 6.283, d = r * (1.08 + 0.18 * hash(i * 5.1)); cx.fillStyle = `rgba(200,235,255,${0.4 + 0.6 * I})`; cx.fillRect(x + Math.cos(a) * d - 1.2, y + Math.sin(a) * d - 1.2, 2.4, 2.4) }
        const n = Math.floor(1 + 7 * I); for (let i = 0; i < n; i++) { if (hash(sd * 1.3 + i * 7) > 0.35 + 0.5 * I) continue; const a0 = hash(sd + i * 2.7) * 6.283, a1 = a0 + 0.3 + hash(sd + i * 4.1) * 0.6, rr = r * (1.05 + 0.15 * hash(sd + i)); const Q = []; for (let j = 0; j <= 6; j++) { const a = a0 + (a1 - a0) * j / 6, q = rr + (hash(sd * 3 + i * 11 + j) - 0.5) * r * 0.16; Q.push([x + Math.cos(a) * q, y + Math.sin(a) * q]) }
          for (const [col, lw] of [['rgba(120,190,255,.4)', 5], ['rgba(190,230,255,.9)', 2], ['#fff', 0.8]]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.beginPath(); Q.forEach(([a, b], j) => j ? cx.lineTo(a, b) : cx.moveTo(a, b)); cx.stroke() } }
        if (u > 0.85) { for (let i = 0; i < 2; i++) { const p = Math.floor(hash(sd + i * 9) * 4), a = angleRose() + p * Math.PI / 2 - Math.PI / 2, a2 = a + (hash(sd + i) - 0.5) * 1.2; eclair(cx, x + Math.cos(a2) * r * 1.35, y + Math.sin(a2) * r * 1.35, x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98, sd + i, 1.1) } secoue = (hash(sd) - 0.5) * 3 * (u - 0.85) / 0.15 }
        cx.restore();
      }
    }
    if (S.rosAnim) {   // l'explosion : éclair, onde de choc, rayons ; puis la rosace tourne sur elle-même et se refixe
      const k = S.t - S.rosAnim.t0, tour = Math.PI * 2 + S.rosAnim.q * Math.PI / 2, e2 = Math.min(1, Math.max(0, (k - 0.3) / 0.9)), ease = e2 < 1 ? 1 - Math.pow(1 - e2, 3) : 1;
      S.rosVis = S.rosAnim.de + tour * ease; if (k > 1.2 && k < 1.5) secoue = Math.sin(k * 80) * 3 * (1.5 - k) / 0.3;
      cx.save(); cx.globalCompositeOperation = 'lighter';
      if (k < 0.3) { const f2 = 1 - k / 0.3; cx.fillStyle = `rgba(200,230,255,${0.55 * f2})`; cx.fillRect(0, 0, Lp.l, Lp.h);
        for (const [rk, al] of [[1, 1], [0.7, 0.6]]) { const R2 = r * (1 + 5 * (k / 0.3) * rk); cx.strokeStyle = `rgba(170,220,255,${0.8 * f2 * al})`; cx.lineWidth = 6 * f2 + 1; cx.beginPath(); cx.arc(x, y, R2, 0, 7); cx.stroke() }
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + hash(i) * 0.4, Lr = r * (1.6 + 2.2 * (k / 0.3)); eclair(cx, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, x + Math.cos(a) * Lr, y + Math.sin(a) * Lr, i * 13 + Math.floor(S.t * 30), 2) } }
      const halo = cx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.8); halo.addColorStop(0, `rgba(140,200,255,${0.4 * (k < 1.2 ? 1 : Math.max(0, (1.5 - k) / 0.3))})`); halo.addColorStop(1, 'rgba(140,200,255,0)'); cx.fillStyle = halo; cx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
      if (k > 0.3 && k < 1.2) { const sd = Math.floor(S.t * 22); for (let i = 0; i < 3; i++) { const a = hash(sd + i * 5.3) * 6.283; eclair(cx, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, x + Math.cos(a + 0.4) * r * 0.95, y + Math.sin(a + 0.4) * r * 0.95, sd + i, 1.2) } }
      cx.restore();
      if (k < 0.05 && !S.rosAnim.boum) { S.rosAnim.boum = true; for (let i = 0; i < 4; i++) fx.emettre(x + Math.cos(i * 1.57) * r, y + Math.sin(i * 1.57) * r, 12, 'etincelle') }
      if (k > 1.18 && !S.rosAnim.fixe) { S.rosAnim.fixe = true; fx.emettre(x, y - r, 10, 'etincelle'); fx.emettre(x + r, y, 10, 'etincelle'); fx.emettre(x - r, y, 10, 'etincelle') }
    }
    const actif = S.phase === 'jeu' && !S.rosAnim;
    cx.save(); cx.translate(x + secoue, y); cx.rotate(angleRose());
    cx.fillStyle = coul.panel; cx.strokeStyle = coul.line; cx.lineWidth = 1;
    cx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 4 === 0 ? r * 1.02 : i % 2 === 0 ? r * 0.66 : r * 0.46; const px = Math.sin(a) * rr, py = -Math.cos(a) * rr; i ? cx.lineTo(px, py) : cx.moveTo(px, py) } cx.closePath(); cx.fill(); cx.stroke();
    cx.beginPath(); cx.arc(0, 0, r * 0.56, 0, 7); cx.stroke();
    cx.globalAlpha = actif ? 1 : 0.75;
    for (let p = 0; p < 4; p++) {
      const fl = touche && touche.p === p && S.t - touche.t < 0.25 ? (touche.ok ? coul.ok : coul.err) : null;
      cx.save(); cx.rotate(p * Math.PI / 2);
      cx.fillStyle = fl || (p === 0 ? coul.jeu : coul.key); cx.strokeStyle = coul.line; cx.lineWidth = 1;
      cx.beginPath(); cx.moveTo(0, -r * 0.98); cx.lineTo(r * 0.24, -r * 0.42); cx.quadraticCurveTo(0, -r * 0.28, -r * 0.24, -r * 0.42); cx.closePath(); cx.fill(); cx.stroke();
      cx.strokeStyle = fl || p === 0 ? coul.onacc : coul.text; D.fleche(cx, '↑', 0, -r * 0.62, r * 0.3);
      cx.restore();
    }
    cx.restore(); cx.globalAlpha = 1;
    aiguille(cx, x + secoue, y, angleRose(), 1, 1, r * 0.62);
  }
  function salleDessin(V, dx, dy, vivante, r, o) {
    cx.save(); cx.translate(dx, dy);
    if (vivante) D.lumiere(V, m, 0); else if (V.s.eteintes.length) D.lumiere(V, null, 0); else V.L.fill(1);
    cx.drawImage(V.sol, 0, 0, Lp.l, Lp.h); D.pieges(cx, V); if (vivante) actifs(cx, V, m, S.t);
    D.lueurs(cx, V, S.t);
    if (vivante || V.s.eteintes.length) D.noir(cx, V);
    if (V.s.relique >= 0 && !V.relique) relique(cx, V, ...V.G.cen(V.s.relique), V.G.c * 0.8, S.t);   // la relique brille, même dans le noir
    if (V.s.cle >= 0 && !(vivante && V.cle)) D.cleBrille(cx, ...V.G.cen(V.s.cle), V.G.c * 0.5, S.t);   // la clé aussi
    if (vivante && V.front) frontSur(cx, V, V.front, niveauFront(V.front), S.t, S.phase === 'mort');
    if (r > 0) sortieEffet(cx, V, r, S.t);
    D.murs(cx, V, r); D.portes(cx, V, o, r); D.supports(cx, V, S.t);
    if (vivante) {
      if (chute) D.trou(cx, V.G, chute, S.t - chute.t);
      let bx = 0, by = 0; if (bute && S.t - bute.t < 0.3) { const f = Math.sin((S.t - bute.t) / 0.3 * Math.PI) * V.G.c * 0.14; bx = DX[bute.d] * f; by = DY[bute.d] * f }
      if (choc && S.t - choc.t < 0.35) { const k = 1 - (S.t - choc.t) / 0.35; bx += Math.sin(S.t * 90) * V.G.c * 0.08 * k; cx.save(); cx.globalAlpha = k * 0.6; cx.strokeStyle = coul.err; cx.lineWidth = 3; cx.beginPath(); cx.arc(m.x, m.y, V.G.c * (0.35 + 0.3 * (1 - k)), 0, 7); cx.stroke(); cx.restore() }
      const ma = S.phase === 'mort' ? m.a * (1 - lisse((S.t - S.t0 - 0.3) / 0.6)) : m.a;
      aiguille(cx, m.x + bx, m.y + by, m.ang, m.sc, ma, V.G.c);
      if (V.libere != null && S.t - V.libere < C.LIBERE) { const P0 = V.G.portes[0]; D.cleVole(cx, ...V.G.cen(V.s.cle), P0.gx, P0.gy, (S.t - V.libere) / C.LIBERE, V.G.c, S.t) }
      if (V.libere != null) { const k = S.t - V.libere - C.LIBERE; if (k > 0 && k < C.GRILLE + 0.4) { const P0 = V.G.portes[0]; D.jour(cx, P0.gx, P0.gy, V.G.c, Math.sin(Math.min(1, k / (C.GRILLE + 0.4)) * Math.PI)) } }
      if (V.relique) cx.drawImage(imageRelique(V.s.reliqueL), m.x - V.G.c * 0.62, m.y + V.G.c * 0.08, V.G.c * 0.42, V.G.c * 0.42);
      if (bute && S.t - bute.t < 0.6) { const a = 1 - (S.t - bute.t) / 0.6, mx = m.x + V.G.c * 0.42, my = m.y - V.G.c * 0.42; cx.globalAlpha = a; cx.fillStyle = coul.err; cx.beginPath(); cx.arc(mx, my, 9, 0, 7); cx.fill(); cx.strokeStyle = coul.onacc; cx.lineWidth = 2.2; cx.beginPath(); cx.moveTo(mx - 3.5, my - 3.5); cx.lineTo(mx + 3.5, my + 3.5); cx.moveTo(mx + 3.5, my - 3.5); cx.lineTo(mx - 3.5, my + 3.5); cx.stroke(); cx.globalAlpha = 1 }
    }
    cx.restore();
  }
  function entete(V) {   // au-dessus du labyrinthe : salle (et temps de la salle en Évasion), puis le message du moment
    const y1 = survie ? 22 : 14, y2 = Math.max(34, Math.min(44, V.G.oy - 30));   // Évasion : sous la barre de temps épaisse du bandeau
    cx.textBaseline = 'middle'; cx.font = `500 12px ${coul.police}`; cx.fillStyle = coul.muted;
    cx.textAlign = 'left'; cx.fillText(survie ? `Salle ${S.salle + 1}` : `Salle ${Math.min(C.SALLES, S.salle + 1)} / ${C.SALLES}`, 12, y1);
    if (survie) { const s = Math.ceil(S.horloge); cx.textAlign = 'right'; cx.fillStyle = S.horloge <= debutFront() ? coul.err : coul.muted; cx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, Lp.l - 12, y1) }
    const msg = S.rosAnim ? 'La boussole s’affole !' : S.phase === 'mort' ? S.mort.M.titre : S.phase === 'chute' ? 'Piège !' : S.phase === 'gronde' ? 'Le tombeau gronde…'
      : S.phase === 'jeu' && P.rot && S.rosT > P.rot - CHARGE ? 'La boussole perd le nord !!'
      : bute && bute.msg && S.t - bute.t < 1.6 ? bute.msg : V.front ? 'Le tombeau se remplit !' : V.libere != null && S.t - V.libere < C.LIBERE + C.GRILLE ? 'La sortie s’ouvre !' : V.s.relique >= 0 && !V.relique ? 'Une relique est cachée ici !' : V.s.cle >= 0 && !V.cle ? 'Prends la clé, puis la sortie' : 'Rejoins la sortie';
    cx.textAlign = 'center'; cx.fillStyle = coul.text; cx.font = `600 15px ${coul.police}`; cx.fillText(msg, Lp.l / 2, y2);
  }
  function toast() {   // un succès obtenu : une bannière en haut de la zone, l'un après l'autre
    const x = toasts[0]; if (!x) return;
    if (x.t == null) x.t = S.t;
    const e = S.t - x.t; if (e > TOAST) { toasts.shift(); return }
    const a = lisse(e / 0.3) * (1 - lisse((e - TOAST + 0.4) / 0.4)), w = Math.min(Lp.l - 32, 300), h = 46, X = (Lp.l - w) / 2, Y = 8 + (1 - a) * -20;
    cx.save(); cx.globalAlpha = a; cx.fillStyle = coul.panel; cx.strokeStyle = coul.jeu; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(X, Y, w, h, 12); cx.fill(); cx.stroke();
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = coul.jeu; cx.font = `700 11px ${coul.police}`; cx.fillText('SUCCÈS', Lp.l / 2, Y + 14);
    cx.fillStyle = coul.text; cx.font = `600 15px ${coul.police}`; cx.fillText(x.nom, Lp.l / 2, Y + 31); cx.restore();
  }
  function rendre() {
    const d = dpr(); cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, Lp.l, Lp.h);
    const e = S.t - S.t0;
    if (S.phase === 'glisse') {
      const f = lisse(e / GLISSE), ox = -sens[0] * Lp.l * f, oy = -sens[1] * Lp.h * f;
      if (S.V) salleDessin(S.V, ox, oy, false, 1, 1);
      if (S.suiv === 'tresor') { cx.save(); cx.translate(ox + sens[0] * Lp.l, oy + sens[1] * Lp.h); D.tresor(cx, Lp.l, Lp.h, 0, S.t, variante, []); cx.restore() }
      else if (S.suiv) salleDessin(S.suiv, ox + sens[0] * Lp.l, oy + sens[1] * Lp.h, false, 0, 0);
      toast(); return;
    }
    if (S.phase === 'tresor') {
      D.tresor(cx, Lp.l, Lp.h, e, S.t, variante, pieces); fx.dessiner(cx);
      if (variante === 'bon' && e > TRESOR - 0.6) { const mat = C.MATIERES[L - 1]; D.totem(cx, Lp.l, Lp.h, Math.min(e - TRESOR + 0.6, TOTEM - 0.45), S.t, mat, coul, `Totem ${Su.deMat(mat)}`) }   // niveau parfait : le coffre livre le totem du niveau
      toast(); return;
    }
    const V = S.V;
    salleDessin(V, 0, 0, true, S.phase === 'ouverture' ? lisse(e / 0.9) : 1, S.phase === 'ouverture' ? lisse((e - 0.95) / 0.7) : 1);
    fx.dessiner(cx);
    entete(V); rosace();
    if (S.phase === 'mort') { const k = lisse((e - MORT + 0.8) / 0.8); if (k > 0) { cx.fillStyle = `rgba(0,0,0,${0.7 * k})`; cx.fillRect(0, 0, Lp.l, Lp.h) } }
    toast();
  }
  const image = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      S.t += dt; avancer(dt); fx.avancer(dt);
      if (!finie) { const restant = Math.round(S.horloge * 1000); if (Math.abs(restant - dernierTemps) >= 100 || (restant === 0 && dernierTemps !== 0)) { dernierTemps = restant; signaler('temps', { restant, total: dureeSalle() * 1000 }) } }   // Évasion : le temps de la salle, barre du bandeau
    }
    if (finie) return;
    rendre();
    raf = requestAnimationFrame(image);
  };

  // ---------- saisie ----------
  const pointeur = ev => {
    const b = canvas.getBoundingClientRect(), x = (ev.clientX - b.left) * Lp.l / b.width - ROSE.x, y = (ev.clientY - b.top) * Lp.h / b.height - ROSE.y, d = Math.hypot(x, y);
    if (d < ROSE.r * 0.2 || d > ROSE.r * 1.12) return;
    ev.preventDefault();
    const a = ((Math.atan2(x, -y) - angleRose()) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2); commander(Math.round(a / (Math.PI / 2)) % 4);
  };
  const clavier = ev => {   // la flèche désigne le pétale situé dans cette direction à l'écran
    const k = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[ev.key]; if (k == null) return; ev.preventDefault();
    commander(((Math.round((k * Math.PI / 2 - angleRose()) / (Math.PI / 2)) % 4) + 4) % 4);
  };
  canvas.addEventListener('pointerdown', pointeur); addEventListener('keydown', clavier);

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf); canvas.style.transform = ''; ecoute();
    const sc = salleEnCours(); if (sc && !sc.res) sc.res = 'fin';
    const court = salles.filter(x => x.res === 'sortie').reduce((a, x) => a + x.court, 0), appuis = salles.filter(x => x.res === 'sortie').reduce((a, x) => a + x.appuis, 0);
    const stats = survie
      ? [{ nom: 'Salles franchies', valeur: String(S.salle) }, { nom: 'Fin', valeur: S.mort ? S.mort.M.titre : '—' }]
      : [{ nom: 'Salles franchies', valeur: `${S.salle} / ${C.SALLES}` }, { nom: 'Appuis (plus court)', valeur: S.salle ? `${appuis} (${court})` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, mode, niveau: survie ? L : niveau, salles, mort: S.mort ? S.mort.M.id : null, butees: S.butees, chutes: S.chutes, restant: survie ? undefined : +S.horloge.toFixed(1) } });
  }

  tirerRelique(); nouvelle(); S.t0 = S.t - GLISSE;   // la première salle s'ouvre tout de suite
  raf = requestAnimationFrame(image);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vie en Évasion) : le front emporte le marcheur, ou le trésor s'ouvre (Niveaux).
    terminer() {
      if (finie || arret) return; arret = true; S.mortPiege = survie && S.phase === 'chute';
      if (S.phase === 'jeu' || S.phase === 'gronde') { if (S.phase === 'gronde') { canvas.style.transform = ''; S.phase = 'jeu' } survie ? mourir() : allerTresor() }
      else if (S.phase === 'glisse' && !survie && S.suiv !== 'tresor') allerTresor();
      else if (S.phase === 'glisse' && survie) { if (!S.suiv) nouvelle(); entrer() }
    },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.style.transform = ''; ecoute(); canvas.removeEventListener('pointerdown', pointeur); removeEventListener('keydown', clavier) },
    redimensionner() {
      couleurs(); mettreEnPage();
      const refaire = V => { const n = vueSalle(V.s); Object.assign(n, { lampes: V.lampes, portesOuv: V.portesOuv, marques: V.marques, grille: V.grille, cle: V.cle, relique: V.relique, libere: V.libere, boum: V.boum, salve: V.salve, prochaine: V.prochaine, nSalves: V.nSalves }); if (V.front) n.front = { ...fabriquerFront(n, V.front.M, V.front.t0), h0: V.front.h0 }; return n };
      if (S.V) { S.V = refaire(S.V); [m.x, m.y] = S.V.G.cen(m.c); mv = null; if (chute) { [chute.x, chute.y] = S.V.G.cen(m.c) } }
      if (S.suiv && typeof S.suiv === 'object') S.suiv = vueSalle(S.suiv.s);
      placerRose();
    }
  };
}

export default {
  id: 'dedale',
  nom: 'Dédale',
  categorie: 'vis',
  version: '0.3.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Guide le marcheur, trouve la sortie.',
  couleur: { nuit: '#e9a868', jour: '#94501f', contraste: '#f0a35c' },
  vie: '<path d="M9 2.6a3 3 0 0 1 6 0V4h-1.6V2.7a1.4 1.4 0 0 0-2.8 0V4H9z"/><path d="M7 5h10l-1.5 2.4h-7z"/><path fill-rule="evenodd" d="M8.5 8h7v10h-7zM12 10c1.4 1.6 1.7 2.9 1.2 3.9a1.4 1.4 0 0 1-2.4 0c-.5-1-.2-2.3 1.2-3.9z"/><path d="M7 18.6h10L16 21H8z"/>',
  // Retours à la ligne choisis pour 3 lignes sur un téléphone de 390 px (4 pour la carte 2).
  tutoriel: [
    { titre: 'Trouve la sortie', texte: 'Guide le marcheur, le triangle turquoise,<br>jusqu’à la porte où entre la lumière.<br>Trois salles franchies, et le trésor est à toi.' },
    { titre: 'La rosace est sa boussole', texte: 'Le pétale ocre fait avancer droit devant.<br>Touches-en un autre : il s’y tourne<br>et avance d’une case.<br>La rosace peut perdre le nord, adapte-toi !', dessin: tutoBoussole },
    { titre: 'Gare au tombeau', texte: 'Le tombeau n’aime pas les pilleurs.<br>De nombreux pièges existent. Échappe-toi<br>avant que la mort ne te rattrape !' }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? Une expédition de 3 salles.' },
    survie: { nom: 'Évasion', objectif: 'T’échapperas-tu du tombeau ? Chaque piège coûte une vie, le tombeau ne pardonne pas.', montee: 3 }
  },
  niveaux: C.NIVEAUX,
  seuilAu: L => C.parametres(L).seuil,
  ecrans: { succes: { nom: 'Succès', afficher: Su.afficher } },
  decor,
  partie
};
