// Grêlons — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/grelons/fiche.md. Logique pure dans coeur.js ; ici : décor, rendu, pavé, horloge.
// Le cadre tient le bandeau, le minuteur, les vies, la pause, la fin et les stats.
import * as C from './coeur.js';

const VERSION = '0.2.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const PRET = 0.8;          // « Prêt ? » avant la première grêle (s)
const { CHUTE, FONTE, CASSE, ECLAT } = C;   // chute d'un glaçon, fonte finale, casse et éclats d'un glaçon fêlé (s)
const RETOUR = 1.9;        // glaçons revenus avec le nombre exact (s)
const POLICE = 'Fredoka, system-ui, sans-serif';

// Décor (fiche §2) : nuit de grêle, terrasse d'ardoise, glaçons menthe translucides. Ne change pas avec l'apparence.
const CIEL = ['#0c1626', '#16263b'];
const DALLE = ['#2c3d53', '#26364b'], BORD = '#1a2638', JOINT = 'rgba(150,180,215,.16)';
const GLACE = { dessus: '#e4fff6', gauche: '#93e6cb', droite: '#55b39a', arete: 'rgba(255,255,255,.55)' };

const STYLE = `
.gr-saisie{position:absolute;left:0;right:0;bottom:0;padding:8px 12px max(10px,env(safe-area-inset-bottom));background:var(--bg);border-top:1px solid var(--line)}
.gr-saisie[hidden]{display:none}
.gr-lect{display:flex;justify-content:space-between;align-items:center;height:46px;padding:0 14px;margin-bottom:8px;border-radius:var(--r);background:var(--panel);border:1.5px solid var(--line)}
.gr-lect small{color:var(--muted);font:500 16px var(--font)}
.gr-lect b{font:700 26px var(--font);font-variant-numeric:tabular-nums;color:var(--text)}
.gr-pave{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.gr-pave button{height:50px;border:0;border-radius:var(--r);background:var(--key);color:var(--text);font:600 24px var(--font);touch-action:manipulation;cursor:pointer}
.gr-pave button[data-k=ok]{background:var(--jeu);color:var(--onacc);font-size:20px}
.gr-pave button:disabled{opacity:.45}
.gr-pave button.appui{filter:brightness(1.3)}
@media (min-height:900px){.gr-pave button{height:56px}}`;
function poserStyle() {
  if (document.getElementById('grelons-style')) return;
  const s = document.createElement('style'); s.id = 'grelons-style'; s.textContent = STYLE; document.head.append(s);
}

// ---------- Géométrie isométrique : glaçon = cube unité, arête verticale = w/2 (comme le modèle de visibilité du cœur) ----------
// G = { w, cx, oy } : w largeur d'une dalle ; (cx, oy) : coin arrière de la terrasse à l'écran.
const proj = (G, x, y, z) => [G.cx + (x - y) * G.w / 2, G.oy + (x + y) * G.w / 4 - z * G.w / 2];
function cadrer(l, haut, bas, g, h) {   // terrasse g×g, piles de h au plus, entre les ordonnées haut et bas
  const dispo = bas - haut;
  const w = Math.max(8, Math.min((l * 0.92) / g, dispo / (g / 2 + h / 2 + 0.35)));
  const hauteur = w * (g / 2 + h / 2 + 0.25);
  return { w, cx: l / 2, oy: haut + (dispo - hauteur) / 2 + w * (h / 2), g };
}
function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath() }

function peindreCiel(c, l, h) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, CIEL[0]); g.addColorStop(1, CIEL[1]);
  c.fillStyle = g; c.fillRect(0, 0, l, h);
}
function peindreTerrasse(c, G) {
  const g = G.g, e = G.w * 0.18;   // épaisseur de la dalle
  const A = proj(G, 0, g, 0), B = proj(G, g, g, 0), D = proj(G, g, 0, 0);
  c.fillStyle = BORD; poly(c, [A, B, [B[0], B[1] + e], [A[0], A[1] + e]]); c.fill();
  c.fillStyle = '#141e2d'; poly(c, [B, D, [D[0], D[1] + e], [B[0], B[1] + e]]); c.fill();
  for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
    poly(c, [proj(G, i, j, 0), proj(G, i + 1, j, 0), proj(G, i + 1, j + 1, 0), proj(G, i, j + 1, 0)]);
    c.fillStyle = DALLE[(i + j) % 2]; c.fill(); c.strokeStyle = JOINT; c.lineWidth = 1; c.stroke();
  }
}
// Un glaçon en (i, j, k), décalé de dz vers le haut (chute), opacité a, hauteur réduite par s (fonte).
function peindreGlacon(c, G, { i, j, k }, dz = 0, a = 1, s = 1) {
  const z0 = k + dz, z1 = k + dz + s;
  const P = (x, y, z) => proj(G, x, y, z);
  c.globalAlpha = a;
  c.fillStyle = GLACE.gauche; poly(c, [P(i, j + 1, z0), P(i + 1, j + 1, z0), P(i + 1, j + 1, z1), P(i, j + 1, z1)]); c.fill();
  c.fillStyle = GLACE.droite; poly(c, [P(i + 1, j, z0), P(i + 1, j + 1, z0), P(i + 1, j + 1, z1), P(i + 1, j, z1)]); c.fill();
  c.fillStyle = GLACE.dessus; poly(c, [P(i, j, z1), P(i + 1, j, z1), P(i + 1, j + 1, z1), P(i, j + 1, z1)]); c.fill();
  c.strokeStyle = GLACE.arete; c.lineWidth = Math.max(1, G.w / 40); c.beginPath();
  const m = P(i + 1, j + 1, z1); c.moveTo(...P(i, j + 1, z1)); c.lineTo(...m); c.lineTo(...P(i + 1, j, z1)); c.moveTo(...m); c.lineTo(...P(i + 1, j + 1, z0)); c.stroke();
  // reflet sur le dessus
  const r0 = P(i + 0.25, j + 0.35, z1), r1 = P(i + 0.6, j + 0.3, z1);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(1.2, G.w / 18); c.lineCap = 'round';
  c.beginPath(); c.moveTo(...r0); c.lineTo(...r1); c.stroke();
  c.globalAlpha = 1;
}
// Fêlures d'un glaçon fêlé (fiche §2) : lignes brisées sur les 3 faces ; q de 0,25 à 1 : elles s'allongent avant la casse.
const FELURES = [
  { f: 0, pts: [[0.1, 0.35], [0.38, 0.48], [0.33, 0.66], [0.62, 0.78], [0.9, 0.7]] },
  { f: 1, pts: [[0.2, 0.95], [0.35, 0.6], [0.55, 0.55], [0.7, 0.15]] },
  { f: 2, pts: [[0.3, 0.9], [0.45, 0.5], [0.7, 0.35], [0.85, 0.1]] },
  { f: 0, pts: [[0.5, 0.1], [0.55, 0.3], [0.38, 0.48]] }
];
function peindreFelures(c, G, { i, j, k }, dz, q, a = 1) {
  const P = (f, u, v) => f === 0 ? proj(G, i + u, j + v, k + dz + 1) : f === 1 ? proj(G, i + 1, j + u, k + dz + v) : proj(G, i + u, j + 1, k + dz + v);
  c.globalAlpha = a; c.lineJoin = 'round'; c.lineCap = 'round';
  FELURES.forEach((F, n) => {
    const lim = n === 3 ? Math.max(0, (q - 0.6) / 0.4) : q, L = F.pts.length - 1, fin = lim * L;
    if (fin <= 0) return;
    const trace = () => {
      c.beginPath();
      for (let s = 0; s <= Math.ceil(fin); s++) {
        const t = Math.min(s, fin), a0 = F.pts[Math.floor(t)], a1 = F.pts[Math.min(L, Math.floor(t) + 1)], r = t - Math.floor(t);
        const p = P(F.f, a0[0] + (a1[0] - a0[0]) * r, a0[1] + (a1[1] - a0[1]) * r);
        s ? c.lineTo(...p) : c.moveTo(...p);
      }
      c.stroke();
    };
    c.lineWidth = Math.max(1.2, G.w / 22) * (1 + q * 0.6); c.strokeStyle = 'rgba(255,255,255,.95)'; trace();
    c.lineWidth = Math.max(1, G.w / 50); c.strokeStyle = 'rgba(20,60,50,.45)'; trace();
  });
  c.globalAlpha = 1;
}
// Éclats d'un glaçon fêlé : chaque face coupée en 4 triangles, projetés vers l'extérieur avec la gravité ; d de 0 à ECLAT.
function peindreEclats(c, G, { i, j, k }, d) {
  const P = (x, y, z) => proj(G, i + x, j + y, k + z), w = G.w;
  const faces = [[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], GLACE.dessus], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1], GLACE.droite], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1], GLACE.gauche]];
  const [cx, cy] = P(0.5, 0.5, 0.5), p = d / ECLAT;
  c.globalAlpha = Math.max(0, 1 - p);
  for (const [A, B, Cc, D, col] of faces) {
    const M = [(A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2, (A[2] + Cc[2]) / 2], coins = [A, B, Cc, D];
    for (let n = 0; n < 4; n++) {
      const tri = [M, coins[n], coins[(n + 1) % 4]].map(v => P(...v));
      const gx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, gy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const vx = (gx - cx) * 2.2, vy = (gy - cy) * 2.2 - w * 1.1, sc = 1 - p * 0.7;
      c.save(); c.translate(gx + vx * d, gy + vy * d + w * 3.5 * d * d); c.rotate((n % 2 ? 1 : -1) * d * 5); c.scale(sc, sc);
      poly(c, tri.map(([a, b]) => [a - gx, b - gy])); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.stroke(); c.restore();
    }
  }
  const [bx, by] = P(0.5, 0.5, 0);   // poussière de glace au sol
  c.fillStyle = '#d8fff2';
  for (let n = 0; n < 9; n++) { const a = n * 0.7, r = w * (0.15 + 0.5 * p) * (0.6 + (n % 3) * 0.2); c.beginPath(); c.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.5, Math.max(1, w / 30), 0, 7); c.fill() }
  c.globalAlpha = 1;
}
function peindreOmbre(c, G, { i, j, k }, p) {   // ombre de la chute, qui grossit à l'approche
  const [x, y] = proj(G, i + 0.5, j + 0.5, k);
  c.globalAlpha = 0.3 * p; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, G.w * 0.32 * p, G.w * 0.16 * p, 0, 0, 7); c.fill(); c.globalAlpha = 1;
}
const ordre = (a, b) => (a.i + a.j + a.k) - (b.i + b.j + b.k) || a.k - b.k;

// Glaçons à l'instant u (s depuis le début de la chute) : posés, en chute, ou pas encore là.
// tous : montrer aussi les glaçons fêlés déjà cassés (retour avec le nombre exact).
function peindreGrele(c, G, cubes, u, a = 1, tous = false) {
  for (const q of [...cubes].sort(ordre)) {
    if (u < q.t) continue;
    const p = Math.min(1, (u - q.t) / CHUTE);
    if (p < 1) {
      peindreOmbre(c, G, q, p); peindreGlacon(c, G, q, (1 - p * p) * 9, a * (0.4 + 0.6 * p));
      if (q.fele) peindreFelures(c, G, q, (1 - p * p) * 9, 0.25, a * (0.4 + 0.6 * p));
      continue;
    }
    const v = u - q.t - CHUTE;   // temps posé
    if (q.fele && !tous) {   // fêlé : au sol, il éclate à l'impact ; sur une pile, ses fêlures s'allongent, il tremble, puis éclate 0,5 s après
      if (q.sol) { if (v < ECLAT) peindreEclats(c, G, q, v); continue }
      if (v < CASSE) {
        const tr = v > CASSE * 0.6 ? Math.sin(v * 90) * G.w * 0.03 : 0, G2 = { ...G, cx: G.cx + tr };
        peindreGlacon(c, G2, q, 0, a); peindreFelures(c, G2, q, 0, 0.25 + 0.75 * (v / CASSE), a);
      } else if (v < CASSE + ECLAT) peindreEclats(c, G, q, v - CASSE);
      continue;
    }
    const rebond = v < 0.1 ? Math.sin((v / 0.1) * Math.PI) * 0.08 : 0;
    peindreGlacon(c, G, q, rebond, a);
    if (q.fele) peindreFelures(c, G, q, rebond, 0.25, a);
  }
}
// ---------- Fonte finale (fiche §2) : 1 s, la pyramide qui s'affaisse ----------
// Tout ce qui permet de compter disparaît : arêtes, étages des piles, contraste des faces ; chaque pile devient une pyramide,
// s'écrase en flaque, les flaques se rejoignent puis l'eau glisse vers les bords avant et tombe par-dessus la terrasse.
const RGB = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
const NAPPE = [170, 236, 214], EAU = [175, 240, 222];
const teinte = (a, b, f) => `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(',')})`;
const lisse = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), entre = (f, a, b) => lisse((f - a) / (b - a));
// une pile vue comme un tronc de pyramide : base de côté b, hauteur H, dessus de côté s ; c : contraste des faces (1 = glace)
function peindreTronc(c, G, i, j, b, H, s, ctr, aretes) {
  const F = (u, v, z) => proj(G, i + 0.5 + u, j + 0.5 + v, z), B = b / 2, T = s / 2;
  const coul = k => teinte(NAPPE, RGB(GLACE[k]), ctr);
  const pts = [F(-B, -B, 0), F(B, -B, 0), F(B, B, 0), F(-B, B, 0), F(-T, -T, H), F(T, -T, H), F(T, T, H), F(-T, T, H)].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, q) => (a[0] - o[0]) * (q[1] - o[1]) - (a[1] - o[1]) * (q[0] - o[0]), bas = [], haut = [];
  for (const p of pts) { while (bas.length > 1 && cr(bas[bas.length - 2], bas[bas.length - 1], p) <= 0) bas.pop(); bas.push(p) }
  for (const p of [...pts].reverse()) { while (haut.length > 1 && cr(haut[haut.length - 2], haut[haut.length - 1], p) <= 0) haut.pop(); haut.push(p) }
  c.fillStyle = coul('dessus'); poly(c, [...bas.slice(0, -1), ...haut.slice(0, -1)]); c.fill();   // silhouette
  c.fillStyle = coul('gauche'); poly(c, [F(-B, B, 0), F(B, B, 0), F(T, T, H), F(-T, T, H)]); c.fill();
  c.fillStyle = coul('droite'); poly(c, [F(B, -B, 0), F(B, B, 0), F(T, T, H), F(T, -T, H)]); c.fill();
  if (T > 0.005) { c.fillStyle = coul('dessus'); poly(c, [F(-T, -T, H), F(T, -T, H), F(T, T, H), F(-T, T, H)]); c.fill() }
  if (aretes > 0.01) {
    c.globalAlpha = aretes; c.strokeStyle = GLACE.arete; c.lineWidth = Math.max(1, G.w / 40); c.beginPath();
    c.moveTo(...F(-T, T, H)); c.lineTo(...F(T, T, H)); c.lineTo(...F(T, -T, H)); c.moveTo(...F(T, T, H)); c.lineTo(...F(B, B, 0)); c.stroke(); c.globalAlpha = 1;
  }
}
function peindreFonte(c, G, cubes, f, hauteurEcran) {   // f de 0 à 1 (1 s)
  const g = G.g, w = G.w, piles = new Map();
  for (const q of cubes) if (!q.fele) { const k = q.i * g + q.j; piles.set(k, Math.max(piles.get(k) || 0, q.k + 1)) }
  const liste = [...piles].map(([k, h]) => ({ i: Math.floor(k / g), j: k % g, h })).sort((a, b) => a.i + a.j - (b.i + b.j));
  const ar = 1 - entre(f, 0, 0.18), ctr = 1 - entre(f, 0, 0.3), pointe = entre(f, 0.07, 0.39), ecrase = entre(f, 0.36, 0.57);
  const nap = entre(f, 0.46, 0.68), coule = entre(f, 0.57, 0.9), seche = entre(f, 0.8, 1), fus = entre(f, 0, 0.2);
  const sortie = q => (g - 1 - q.i < g - 1 - q.j ? 'i' : 'j');   // vers le bord avant le plus proche
  const coin = [proj(G, 0, 0, 0), proj(G, g, 0, 0), proj(G, g, g, 0), proj(G, 0, g, 0)];
  const mouille = Math.min(1, nap * 1.5) * (1 - seche);
  if (mouille > 0.01) { c.globalAlpha = 0.22 * mouille; c.fillStyle = '#9fe9d3'; poly(c, coin); c.fill(); c.globalAlpha = 1 }
  if (nap > 0) {   // flaques puis nappe, qui glissent vers les bords ; l'eau reste sur la terrasse
    c.save(); poly(c, coin); c.clip(); c.fillStyle = teinte(NAPPE, [120, 200, 180], 0.25);
    for (const q of liste) {
      const d = sortie(q), av = (d === 'i' ? g - 0.5 - q.i : g - 0.5 - q.j) * coule;
      const [x, y] = proj(G, q.i + 0.5 + (d === 'i' ? av : 0), q.j + 0.5 + (d === 'j' ? av : 0), 0);
      const r = (0.45 + 0.45 * nap) * (1 - 0.7 * coule) * (1 + 0.12 * q.h);
      c.globalAlpha = nap * (1 - entre(f, 0.85, 1)); c.beginPath(); c.ellipse(x, y, w * r, w * r * 0.5, 0, 0, 7); c.fill();
    }
    c.restore(); c.globalAlpha = 1;
  }
  if (ecrase < 1) for (const q of liste) {   // les piles : une seule masse, en pointe, puis écrasée
    c.globalAlpha = 1 - entre(f, 0.5, 0.57);
    peindreTronc(c, G, q.i, q.j, 1 + 0.45 * ecrase, q.h * (1 - 0.35 * pointe) * (1 - ecrase) + 0.03, Math.max(0, 1 - pointe), ctr, ar);
    if (fus < 1) for (let k = 1; k < q.h; k++) {   // les étages s'effacent
      c.globalAlpha = 1 - fus; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath();
      c.moveTo(...proj(G, q.i, q.j + 1, k)); c.lineTo(...proj(G, q.i + 1, q.j + 1, k)); c.lineTo(...proj(G, q.i + 1, q.j, k)); c.stroke();
    }
    c.globalAlpha = 1;
  }
  if (coule > 0 && f < 1) {   // l'eau tombe par les bords avant : filets sur la tranche, gouttes
    const e = w * 0.18, debit = Math.sin(Math.min(1, coule * 1.25) * Math.PI);
    if (debit > 0.02) liste.forEach((q, n) => {
      const [bx, by] = sortie(q) === 'i' ? proj(G, g, q.j + 0.5, 0) : proj(G, q.i + 0.5, g, 0);
      c.globalAlpha = 0.8 * debit; c.fillStyle = teinte(EAU, [255, 255, 255], 0.2); c.fillRect(bx - w * 0.06, by, w * 0.12, e + w * 0.15 * debit);
      for (let k = 0; k < 3; k++) {
        const tt = (f * 4 + k / 3 + n * 0.13) % 1, yy = by + e + tt * tt * (hauteurEcran - by - e);
        c.globalAlpha = 0.85 * debit * (1 - tt); c.beginPath(); c.ellipse(bx + Math.sin(n + k) * w * 0.03, yy, w * 0.05, w * 0.09, 0, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    });
  }
}

// ---------- Décor : grêle douce sur la terrasse ----------
function decor(canvas) {
  const c = canvas.getContext('2d');
  let raf = 0, debut = performance.now(), cubes = [], prochain = 0;
  const g = 6;
  const dessiner = ms => {
    const t = (ms - debut) / 1000, dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreCiel(c, l, h);
    const G = cadrer(l, h * 0.3, h * 0.7, g, 2);   // centrée verticalement : la vignette du hub montre le milieu du décor
    peindreTerrasse(c, G);
    if (t >= prochain) {   // un grêlon, parfois une petite grappe
      prochain = t + 0.35 + Math.random() * 0.5;
      const n = Math.random() < 0.25 ? 2 : 1, ci = Math.floor(Math.random() * g), cj = Math.floor(Math.random() * g);
      for (let q = 0; q < n; q++) {
        const i = Math.min(g - 1, ci + q), j = cj, k = cubes.filter(x => x.i === i && x.j === j && !x.fond).length;
        if (k < 2) cubes.push({ i, j, k, t, fond: 0 });
      }
    }
    for (const q of cubes) if (!q.fond && t > q.t + 3.2) q.fond = t;
    cubes = cubes.filter(q => !q.fond || t - q.fond < 1);
    for (const q of [...cubes].sort(ordre)) {
      const p = Math.min(1, (t - q.t) / CHUTE);
      if (p < 1) { peindreOmbre(c, G, q, p); peindreGlacon(c, G, q, (1 - p * p) * 8, 0.4 + 0.6 * p) }
      else if (q.fond) { const f = Math.min(1, t - q.fond); peindreGlacon(c, G, { ...q, k: q.k * (1 - f) }, 0, 1 - f, Math.max(0.05, 1 - f)) }
      else peindreGlacon(c, G, q);
    }
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Tutoriel : 3 illustrations fixes ----------
function carteTuto(etape) {
  return canvas => {
    const c = canvas.getContext('2d');
    const scene = [{ i: 0, j: 1, k: 0, t: 0 }, { i: 1, j: 1, k: 0, t: 0 }, { i: 2, j: 0, k: 0, t: 0 }, { i: 1, j: 2, k: 0, t: 0 }, { i: 3, j: 2, k: 0, t: 0 }, { i: 3, j: 3, k: 0, t: 0 }];
    const dessiner = () => {
      const dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      peindreCiel(c, l, h);
      const G = cadrer(l, h * 0.06, h * (etape === 0 ? 0.96 : 0.74), 4, 1);
      peindreTerrasse(c, G);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (etape === 0) {   // une grappe en chute
        peindreGrele(c, G, scene.slice(0, 4), 9);
        const chute = [{ i: 2, j: 2, k: 0, t: 0 }, { i: 3, j: 2, k: 0, t: 0 }];
        for (const q of chute) { peindreOmbre(c, G, q, 0.6); peindreGlacon(c, G, q, 2.2, 0.85); if (q.fele) peindreFelures(c, G, q, 2.2, 0.4, 0.85) }
      } else if (etape === 1) {   // 4 glaçons posés, un fêlé, les éclats d'un fêlé déjà cassé : 6 au total, réponse tapée
        peindreEclats(c, G, { i: 0, j: 3, k: 0 }, ECLAT * 0.22);
        peindreGrele(c, G, scene.slice(0, 4), 9);
        const fele = { i: 3, j: 3, k: 0, t: 0 };
        peindreGlacon(c, G, fele); peindreFelures(c, G, fele, 0, 1);
        c.fillStyle = '#e8f1fb'; c.font = `700 ${Math.round(h * 0.14)}px ${POLICE}`; c.fillText('6 ?', l / 2, h * 0.87);
      } else {   // glaçons revenus, résultat
        peindreGrele(c, G, scene, 9);
        c.font = `700 ${Math.round(h * 0.1)}px ${POLICE}`; c.fillStyle = '#5fe0a0'; c.fillText('✓ 6 · exact !', l / 2, h * 0.84);
        c.font = `600 ${Math.round(h * 0.08)}px ${POLICE}`; c.fillStyle = '#7cf0c8'; c.fillText('+100', l / 2, h * 0.94);
      }
    };
    dessiner();
    return { redimensionner: dessiner };
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  poserStyle();
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau);
  const survie = P.survie;
  const css = n => getComputedStyle(canvas).getPropertyValue(n).trim();

  // pavé numérique, posé dans la zone et caché pendant la chute et l'observation (fiche §3)
  const saisie = document.createElement('div');
  saisie.className = 'gr-saisie'; saisie.hidden = true;
  saisie.innerHTML = `<div class="gr-lect" aria-live="polite"><small>Combien de glaçons ?</small><b>–</b></div><div class="gr-pave">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok']
    .map(k => `<button data-k="${k}" aria-label="${k === 'del' ? 'Effacer' : k === 'ok' ? 'Valider' : k}">${k === 'del' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('')}</div>`;
  canvas.parentElement.append(saisie);
  const lect = saisie.querySelector('.gr-lect b'), valider = saisie.querySelector('[data-k=ok]');

  let raf = 0, avant = performance.now(), t = 0, enPause = false, finie = false, arret = false;
  let phase = 'pret', t0 = 0, a = null, rep = '', resultat = null, debutSaisie = 0;
  const greles = [];

  const majLect = () => { lect.textContent = rep || '–'; valider.disabled = !rep };
  const taper = k => {
    if (enPause || finie || phase !== 'saisie') return;
    if (k === 'ok') return repondre();
    if (k === 'del') rep = rep.slice(0, -1);
    else if (rep.length < 3) rep = (rep + k).replace(/^0+(?=\d)/, '');
    majLect();
  };
  saisie.querySelectorAll('.gr-pave button').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); b.classList.add('appui'); setTimeout(() => b.classList.remove('appui'), 90); taper(b.dataset.k);
  }));
  const touche = e => {
    if (phase !== 'saisie' || enPause) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); taper(e.key) }
    else if (e.key === 'Backspace') { e.preventDefault(); taper('del') }
    else if (e.key === 'Enter') { e.preventDefault(); taper('ok') }
  };
  addEventListener('keydown', touche);

  const nouvelle = () => {
    if (arret || P.finie) return finir();
    a = P.suivante(); rep = ''; resultat = null; majLect();
    phase = 'chute'; t0 = t;
  };

  function repondre() {
    if (!rep) return;
    const r = P.repondre(+rep), rt = +(t - debutSaisie).toFixed(2);
    resultat = r;
    greles.push({ lvl: r.niveau, n: r.n, grappes: a.grappes.length, h: a.hauteur, feles: a.feles, felesPile: a.felesPile, empiles: a.empiles, caches: a.caches, ...(a.ecart ? { reduit: a.ecart } : {}), rep: +rep, d: r.d, pts: r.points, rt });
    if (r.ok) signaler('reussite', { niveau: r.niveau, points: r.points });
    else {
      if (r.points) signaler('bonus', { points: r.points });
      signaler('erreur');
      if (vibrations) try { navigator.vibrate?.(80) } catch (e) {}
      if (survie && r.perdue) signaler('vie');
    }
    if (r.monte) signaler('niveau', { niveau: P.niveau });
    saisie.hidden = true; phase = 'retour'; t0 = t;
  }

  const avancer = () => {
    const u = t - t0;
    if (phase === 'pret' && u >= PRET) nouvelle();
    else if (phase === 'chute' && u >= a.fin + 0.1) { phase = 'obs'; t0 = t }
    else if (phase === 'obs' && u >= C.OBSERVATION) { phase = 'fonte'; t0 = t }
    else if (phase === 'fonte' && u >= FONTE) { phase = 'saisie'; t0 = t; debutSaisie = t; saisie.hidden = false; majLect() }
    else if (phase === 'retour' && u >= RETOUR) nouvelle();
  };

  // ---- rendu ----
  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) { t += dt; avancer() }
    if (finie) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreCiel(c, l, h);
    const p = a ? C.parametres(a.niveau) : P.p;
    const bas = phase === 'saisie' ? h - saisie.offsetHeight - 8 : h - 12;
    const G = cadrer(l, 34, bas, p.g, p.h);
    peindreTerrasse(c, G);
    const u = t - t0;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (enPause) { /* rien à montrer en pause */ }
    else if (phase === 'pret') { c.fillStyle = '#e8f1fb'; c.font = `600 26px ${POLICE}`; c.fillText('Prêt ?', l / 2, h * 0.45) }
    else if (phase === 'chute') peindreGrele(c, G, a.cubes, u)
    else if (phase === 'obs') {
      peindreGrele(c, G, a.cubes, a.fin + 0.1 + u);
    }
    else if (phase === 'fonte') peindreFonte(c, G, a.cubes, Math.min(1, u / FONTE), h);
    else if (phase === 'retour' && resultat) {
      peindreGrele(c, G, a.cubes, 99, 1, true);
      const r = resultat, signe = +rep > r.n ? '+' : +rep < r.n ? '−' : '±';
      const fond = 'rgba(10,19,34,.78)';
      c.fillStyle = fond; c.beginPath(); c.roundRect?.(l * 0.08, 8, l * 0.84, 64, 14); c.fill();
      c.font = `700 24px ${POLICE}`; c.fillStyle = r.ok ? '#5fe0a0' : '#ff7a6b';
      c.fillText(r.d ? `${r.ok ? '✓' : '✕'} ${r.n} · tu as dit ${rep} (${signe}${r.d})` : `✓ ${r.n} · exact !`, l / 2, 30, l * 0.8);
      c.font = `600 18px ${POLICE}`; c.fillStyle = '#7cf0c8'; c.fillText(`+${r.points}`, l / 2, 56);
    }
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf); saisie.hidden = true;
    const stats = [
      { nom: 'Écart moyen', valeur: P.faites ? `${P.ecartMoyen.toFixed(1).replace('.', ',')} glaçon${P.ecartMoyen >= 2 ? 's' : ''}` : '—' },
      { nom: 'Grêles exactes', valeur: `${P.exactes} / ${P.faites}` }
    ];
    signaler('fin', { stats, journal: { v: VERSION, wh: [Math.round(canvas.clientWidth), Math.round(canvas.clientHeight)], reached: P.niveau, greles: greles.slice(-200) } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (temps écoulé, plus de vie) : le retour en cours se termine, sinon fin immédiate.
    terminer() { arret = true; if (phase !== 'retour') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); saisie.remove(); removeEventListener('keydown', touche) },
    redimensionner() {}
  };
}

export default {
  id: 'grelons',
  nom: 'Grêlons',
  categorie: 'att',
  version: '0.2.3',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'La grêle tombe, puis fond. Combien de glaçons ?',
  couleur: { nuit: '#7cf0c8', jour: '#0b6e52', contraste: '#5ee8b8' },
  vie: '<path d="M12 2.6 20.2 7 12 11.4 3.8 7z"/><path d="M3.4 8.1l7.9 4.3v9L3.4 17.1z"/><path d="M20.6 8.1l-7.9 4.3v9l7.9-4.3z"/>',
  tutoriel: [
    { titre: 'Regarde la grêle', texte: 'Des glaçons tombent sur la terrasse.<br>Seuls, en grappes ou empilés.<br>Compte-les tous avant qu’ils fondent.', dessin: carteTuto(0) },
    { titre: 'Estime', texte: 'Tape combien il en est tombé, puis valide.<br>Certains, fêlés, cassent : compte-les aussi !', dessin: carteTuto(1) },
    { titre: 'Marque des points', texte: 'Le nombre exact rapporte tous les points ; plus tu t’en écartes, moins tu marques.<br>Plus le niveau monte, plus il faut être précis.', dessin: carteTuto(2) }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 10 grêles au niveau choisi.' },
    survie: { nom: 'Blizzard', objectif: 'Jusqu’où tiendras-tu ? Un niveau de plus toutes les 3 grêles. 3 vies.', montee: 3 }
  },
  niveaux: C.NIVEAUX,
  seuilAu: C.seuilAu,
  decor,
  partie
};
