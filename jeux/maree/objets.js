// Marée : les 72 objets échoués, en niveaux de gris (la teinte vient du filtre de la plage, dessin.js).
// 6 catégories. Chacune est une matrice : 4 lignes × 3 colonnes. Deux objets d'une même ligne ou d'une même colonne partagent un trait ;
// il faut donc retenir le croisement des deux. Poissons et crustacés font exception : chaque ligne (famille) y a son propre paramètre, sans colonnes communes.
// Chaque objet est « sculpté » une fois : des pièces superposées, chacune avec un volume, un relief et un ton, éclairées en haut à gauche ;
// l'image obtenue est gardée, puis recopiée à la taille voulue.

export const CATEGORIES = [
  { id: 'coquillages', nom: 'Coquillages', lignes: ['À plat', 'Cône bas', 'Cône moyen', 'Haute tour'], colonnes: ['Croissance lente', 'Croissance moyenne', 'Croissance rapide'],
    noms: ['Planorbe', 'Spirule', 'Nautile', 'Cadran', 'Natice', 'Ormeau', 'Troque', 'Bigorneau', 'Tonne', 'Turritelle', 'Scalaire', 'Buccin'] },
  { id: 'poissons', nom: 'Poissons', lignes: ['Raie', 'Poisson-globe', 'Anguille', 'Requin'],
    noms: ['Claire', 'Sombre', 'Grande, rayée', 'Dégonflé', 'Gonflé', 'À piquants', 'Étirée', 'En S', 'Enroulée', 'Classique', 'Marteau', 'Longue queue'] },
  { id: 'bouteilles', nom: 'Bouteilles', lignes: ['Élancée', 'Ronde', 'Carrée', 'Conique'], colonnes: ['Vide', 'Avec un message', 'À demi pleine de sable'] },
  { id: 'humains', nom: 'Objets humains', lignes: ['Clé', 'Tong', 'Lunettes', 'Montre'], colonnes: ['Rond', 'Carré', 'Pointu'] },
  { id: 'algues', nom: 'Algues', lignes: ['Ruban', 'Plume', 'Ramifiée', 'Perlée'], colonnes: ['Un brin', 'Deux brins', 'Trois brins'] },
  { id: 'crustaces', nom: 'Crustacés', lignes: ['Crabe', 'Bernard-l’ermite', 'Grands marcheurs', 'Araignée de mer'],
    noms: ['Pinces égales', 'Pince géante', 'Pinces fines', 'Coquille pointue', 'Coquille ronde', 'Coquille plate', 'Homard', 'Langouste', 'Cigale de mer', 'Lisse', 'À épines', 'Couverte d’algues'] }
];
export const PAR_CATEGORIE = 12;
// L'objet i : catégorie = i / 12, ligne = (i % 12) / 3, colonne = i % 3 (divisions entières).
export const OBJETS = CATEGORIES.flatMap((k, n) => k.lignes.flatMap((ligne, l) => [0, 1, 2].map(c => ({ i: n * 12 + l * 3 + c, categorie: k.id, ligne, colonne: k.colonnes?.[c], nom: k.noms?.[l * 3 + c] }))));

// ---------- Le sculpteur ----------
const N = 224, U = N / 2.5, NN = N * N;   // image maîtresse ; une unité = U pixels ; dessin de −1,2 à 1,2
let atelier = null;
function toile() { const k = document.createElement('canvas'); k.width = k.height = N; return k.getContext('2d', { willReadFrequently: true }) }
function grain() {   // bruit fixe, fin et large
  const b = new Float32Array(NN), v = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
  const lisse = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, c = y - j, p = a * a * (3 - 2 * a), q = c * c * (3 - 2 * c); return (v(i, j) * (1 - p) + v(i + 1, j) * p) * (1 - q) + (v(i, j + 1) * (1 - p) + v(i + 1, j + 1) * p) * q };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = (lisse(x / 2.2, y / 2.2) - 0.5) * 0.5 + (lisse(x / 9, y / 9) - 0.5) * 0.9 + (lisse(x / 28, y / 28) - 0.5) * 0.8;
  return b;
}
function flou(a, r, tmp) {   // flou en boîte, deux passes
  for (let k = 0; k < 2; k++) {
    for (let y = 0; y < N; y++) { let s = 0; const o = y * N; for (let x = -r; x <= r; x++) s += a[o + Math.max(0, x)]; for (let x = 0; x < N; x++) { tmp[o + x] = s / (2 * r + 1); s += a[o + Math.min(N - 1, x + r + 1)] - a[o + Math.max(0, x - r)] } }
    for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.max(0, y) * N + x]; for (let y = 0; y < N; y++) { a[y * N + x] = s / (2 * r + 1); s += tmp[Math.min(N - 1, y + r + 1) * N + x] - tmp[Math.max(0, y - r) * N + x] } }
  }
  return a;
}
function distance(a, d) {   // distance au bord, en pixels (chanfrein)
  for (let i = 0; i < NN; i++) d[i] = a[i] > 0.5 ? 1e4 : 0;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - N] + 1, d[i - N - 1] + 1.414, d[i - N + 1] + 1.414) }
  for (let y = N - 2; y > 0; y--) for (let x = N - 2; x > 0; x--) { const i = y * N + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + N] + 1, d[i + N + 1] + 1.414, d[i + N - 1] + 1.414) }
  return d;
}
function lire(c, peindre, fond, ech, canal) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, N, N);
  if (fond) { c.fillStyle = fond; c.fillRect(0, 0, N, N) }
  c.setTransform(U * ech, 0, 0, U * ech, N / 2, N / 2); c.lineCap = c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = '#fff'; c.save(); peindre(c); c.restore();
  return c.getImageData(0, 0, N, N).data;
}
// p.surf : une surface 3D déjà calculée (voir raup). Sinon, une pièce : m(c) le contour (blanc) ; r rayon de l'arrondi ; z hauteur (négative : creux) ; t ton de 0 à 1 ;
// g(c) relief peint en gris (#808080 = neutre) et k sa force ; a(c) ton peint sur blanc ; n rugosité ; b brillance ; verre : transparence.
function sculpter(pieces, ech = 1) {
  atelier ||= { c: toile(), bruit: grain() };
  const { c, bruit } = atelier, ton = new Float32Array(NN), alpha = new Float32Array(NN), a = new Float32Array(NN), d = new Float32Array(NN), h = new Float32Array(NN), rel = new Float32Array(NN), alb = new Float32Array(NN), tmp = new Float32Array(NN), ao = new Float32Array(NN);
  for (const p of pieces) {
    const { r = 0.3, z = 0.5, t = 0.6, k = 0.05, n = 0.02, b = 0.15, verre = 0, s = 18 } = p, R = r * U * ech;
    const surf = p.surf?.(); let px;
    if (surf) a.set(surf.a); else { px = lire(c, p.m, null, ech); for (let i = 0; i < NN; i++) a[i] = px[i * 4 + 3] / 255 }
    distance(a, d);
    for (let i = 0; i < NN; i++) { const q = 1 - Math.min(1, d[i] / R); h[i] = Math.sqrt(1 - q * q) * z * R }
    flou(h, 2, tmp);
    if (p.g) { px = lire(c, p.g, '#808080', ech); for (let i = 0; i < NN; i++) rel[i] = (px[i * 4] - 128) / 128; flou(rel, 1, tmp); for (let i = 0; i < NN; i++) h[i] += rel[i] * k * U * ech }
    if (p.a) { px = lire(c, p.a, '#fff', ech); for (let i = 0; i < NN; i++) alb[i] = px[i * 4] / 255 } else alb.fill(1);
    for (let i = 0; i < NN; i++) h[i] += bruit[i] * n * 0.3 * U;
    ao.set(a); flou(ao, 3, tmp);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      if (alpha[i] > 0 && y > 4 && x > 3) ton[i] *= 1 - 0.55 * ao[i - 4 * N - 3] * (1 - verre);   // ombre portée sur les pièces du dessous
      if (a[i] < 0.004) continue;
      const dx = h[i + 1] - h[i - 1], dy = h[i + N] - h[i - N], l = Math.sqrt(dx * dx + dy * dy + 4), nx = surf ? surf.nx[i] : -dx / l, ny = surf ? surf.ny[i] : -dy / l, nz = surf ? surf.nz[i] : 2 / l;
      const dif = Math.max(0, nx * -0.46 + ny * -0.6 + nz * 0.655), sp = Math.pow(Math.max(0, nx * -0.253 + ny * -0.33 + nz * 0.91), s) * b;
      const val = (surf ? surf.t[i] : t * alb[i]) * (0.32 + 0.98 * dif) * (0.66 + 0.34 * Math.min(1, d[i] / (0.05 * U))) * (1 + bruit[i] * 0.12) + sp;
      const o = a[i] * (verre ? Math.min(1, 1 - verre + (1 - nz) * 1.5 + sp * 1.2) : 1);
      ton[i] = val * o + ton[i] * (1 - o); alpha[i] = o + alpha[i] * (1 - o);
    }
  }
  const k = document.createElement('canvas'); k.width = k.height = N; const x = k.getContext('2d'), im = x.createImageData(N, N), q = im.data;
  ao.set(alpha); flou(ao, 4, tmp);
  for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
    const i = y * N + xx, al = alpha[i], om = y > 7 && xx > 5 ? ao[i - 7 * N - 5] * 0.62 * (1 - al) : 0, A = al + om, g = A ? Math.min(255, ton[i] / A * 255) : 0;   // ombre sur le sable, incluse dans l'image
    q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = g; q[i * 4 + 3] = A * 255;
  }
  x.putImageData(im, 0, 0); return k;
}

// ---------- Petits outils de tracé ----------
const T = Math.PI * 2, S = Math.sin, C = Math.cos, seq = (n, g) => Array.from({ length: n }, (_, i) => g(i));
const al = i => { const v = S(i * 91.7 + 3.1) * 4375.85; return v - Math.floor(v) };   // hasard fixe, de 0 à 1
const gris = v => { v = Math.round(v * 255); return `rgb(${v},${v},${v})` };
const P = s => new Path2D(s), plein = s => { const p = P(s); return c => c.fill(p) };
const poly = (c, q, ferme = true) => { c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (ferme) c.closePath() };
const lig = (c, s, w, v) => { c.strokeStyle = typeof v === 'number' ? gris(v) : '#fff'; c.lineWidth = w; c.stroke(P(s)) };
const rond = (c, x, y, r, v = 1, ry = r, a = 0) => { c.fillStyle = gris(v); c.beginPath(); c.ellipse(x, y, r, ry, a, 0, T); c.fill() };
const trou = (c, g) => { c.globalCompositeOperation = 'destination-out'; g(c); c.globalCompositeOperation = 'source-over' };
const tourne = (a, g, x = 0, y = 0) => c => { c.save(); c.translate(x, y); c.rotate(a); g(c); c.restore() };
const effile = (c, q, w0, w1) => { for (let i = 1; i < q.length; i++) { c.lineWidth = w0 + (w1 - w0) * (i - 1) / Math.max(1, q.length - 2); c.beginPath(); c.moveTo(...q[i - 1]); c.lineTo(...q[i]); c.stroke() } };
const courbe = (n, g) => seq(n + 1, i => g(i / n));
const miroir = g => c => { c.save(); g(c); c.restore(); c.save(); c.scale(-1, 1); g(c); c.restore() };
const oeil = (x, y, r) => [{ m: c => rond(c, x, y, r), r, z: 0.7, t: 0.75, b: 0.2 }, { m: c => rond(c, x, y, r * 0.62), r: r * 0.6, z: 0.7, t: 0.08, b: 0.9, s: 10 }];

// ---------- Coquillages : l'espace 3D de Raup (1966) ----------
// Un cercle tourne autour d'un axe en grandissant. Trois nombres suffisent :
// W, croissance à chaque tour (colonnes) ; T, descente le long de l'axe (lignes) ; D, écart du tube à l'axe (propre à l'espèce).
// Valeurs réglées à l'œil pour ressembler à 12 espèces réelles. S : hauteur de l'ouverture par rapport à sa largeur.
// ton(th, ph) : décor de l'espèce, de 0 à 1 ; th l'angle d'enroulement (0 à l'ouverture), ph la position autour du tube.
function raup({ W, D, T: Tr, S: asp = 1, vue, tour, ton = () => 0.86, bosse = () => 0, taille = 1, cx = 0, cy = 0 }) {
  const a = new Float32Array(NN), nx = new Float32Array(NN), ny = new Float32Array(NN), nz = new Float32Array(NN), t = new Float32Array(NN), z = new Float32Array(NN).fill(-1e9);
  const K = (1 + D) / (1 - D), tours = Math.min(12, Math.log(45) / Math.log(W)), cv = C(vue), sv = S(vue), ct = C(tour), st = S(tour);
  const voir = (u, v, w) => { u = -u; const y = v * cv + w * sv; return [u * ct - y * st, u * st + y * ct, w * cv - v * sv] };
  const point = (th, ph) => { const r = Math.pow(W, th / T), q = K * r, g = r * (1 + bosse(th, ph)), e = q + g * C(ph), o = th + Math.PI; return voir(e * C(o), e * S(o), Tr * q + g * asp * S(ph)) };
  let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9;
  for (let i = 0; i <= 600; i++) for (let j = 0; j < 16; j++) { const p = point(-tours * T * i / 600, j * T / 16); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  const e = 2.04 * U * taille / Math.max(x1 - x0, y1 - y0), mx = (x0 + x1) / 2 - cx * U / e, my = (y0 + y1) / 2 - cy * U / e;
  const poser = (p, n, v) => { const X = Math.floor(N / 2 + (p[0] - mx) * e), Y = Math.floor(N / 2 + (p[1] - my) * e); for (let q = 0; q < 2; q++) for (let r = 0; r < 2; r++) { const i = (Y + q) * N + X + r; if (p[2] > z[i]) { z[i] = p[2]; a[i] = 1; nx[i] = n[0]; ny[i] = n[1]; nz[i] = Math.max(0.05, n[2]); t[i] = v } } };
  for (let th = -tours * T; th <= 0;) {
    const r = Math.pow(W, th / T), R = r * e * Math.max(1, asp), o = th + Math.PI, np = Math.max(10, Math.ceil(R * T / 1.3));
    for (let j = 0; j < np; j++) { const ph = j * T / np, k = 1 / Math.hypot(C(ph), S(ph) / asp); poser(point(th, ph), voir(C(ph) * k * C(o), C(ph) * k * S(o), S(ph) / asp * k), ton(th, ph)) }
    th += Math.min(0.12, 1.2 / Math.max(1, (K + 1) * R));
  }
  // l'ouverture : un disque sombre, bordé d'une lèvre claire
  const n = voir(0, -1, 0); for (let k = 0; k <= e * Math.max(1, asp); k += 0.8) { const np = Math.max(1, Math.ceil(k * T / 0.9)); for (let j = 0; j < np; j++) { const ph = j * T / np, f = k / (e * Math.max(1, asp)), p = voir(-(K + f * C(ph)), 0, Tr * K + f * asp * S(ph)); p[2] += 0.03; poser(p, [n[0] - 0.5 * f * C(ph), n[1] + 0.4 * f * S(ph), n[2]], f > 0.86 ? 0.86 : 0.2 + 0.12 * f) } }
  const o = voir(-K, 0, Tr * K);
  return { a, nx, ny, nz, t, ouverture: [(o[0] - mx) * e / U, (o[1] - my) * e / U, e / U] };   // centre et rayon de l'ouverture, en unités
}
const cote = (n, p = 8) => th => Math.pow(Math.max(0, C(th * n)), p);   // n côtes par tour
const ESPECES = [
  { W: 1.42, D: 0.42, T: 0, vue: 0.35, tour: -0.5, ton: th => 0.86 - 0.12 * cote(9)(th) },                                                    // planorbe
  { W: 2.7, D: 0.46, T: 0, vue: 0.5, tour: -0.5, ton: th => 0.95 - 0.5 * cote(9, 14)(th), bosse: th => -0.07 * cote(9, 6)(th) },               // spirule : tours disjoints, cloisons marquées
  { W: 3.1, D: 0.03, T: 0, S: 1.1, vue: 0.45, tour: -0.5, ton: th => th < -0.95 ? 0.95 - 0.68 * Math.pow(Math.max(0, C(th * 6.5)), 1.2) : 0.95 },  // nautile : flammes sombres, loge claire
  { W: 1.4, D: 0.3, T: 0.8, vue: 2.25, tour: -0.12, ton: (th, ph) => S(ph) < 0 && C(ph) > 0.1 && C(ph) < 0.72 ? 0.36 : 0.94 },                            // cadran : bande sombre en spirale
  { W: 2.6, D: 0.02, T: 1.15, vue: 1.85, tour: -0.25, ton: () => 0.92 },                                                                          // natice : lisse
  { W: 9, D: 0.02, T: 0.35, S: 0.6, vue: -0.55, tour: 0.5, ton: (th, ph) => Math.abs(ph - 0.62) < 0.2 && C(th * 13) > 0.1 && th > -2.3 ? 0.08 : 0.72 - 0.12 * cote(14, 4)(th) },   // ormeau : rangée de trous
  { W: 1.3, D: 0.03, T: 2.5, vue: 1.62, tour: -0.12, ton: th => 0.9 - 0.5 * (C(th * 7) > 0.35) },                                              // troque : flammes
  { W: 1.95, D: 0.02, T: 2.4, vue: 1.6, tour: -0.2, ton: (th, ph) => 0.5 + 0.12 * C(ph * 9) },                                               // bigorneau : sombre, stries fines
  { W: 3.1, D: 0.02, T: 1.9, S: 1.3, vue: 1.6, tour: -0.3, ton: (th, ph) => C(ph * 13) > 0 ? 0.95 : 0.6 },                                   // tonne : larges cordons
  { W: 1.2, D: 0.02, T: 6.2, vue: 1.46, tour: -0.25, ton: (th, ph) => 0.84 + 0.1 * C(ph * 7) },                                                // turritelle
  { W: 1.62, D: 0.1, T: 3.9, vue: 1.42, tour: -0.22, ton: th => 0.72 + 0.28 * cote(8, 4)(th), bosse: th => 0.17 * cote(8, 10)(th) },           // scalaire : tours écartés, côtes saillantes
  { W: 1.95, D: 0.02, T: 3.6, S: 1.5, vue: 1.5, tour: -0.25, ton: (th, ph) => 0.8 + 0.08 * C(ph * 11), bosse: th => 0.05 * cote(11, 2)(th) }  // buccin : ondulé
];
const coquillage = (l, c) => [[{ surf: () => raup(ESPECES[l * 3 + c]), r: 0.3, b: 0.28, s: 22 }], 1];

// ---------- Poissons : 4 familles, chacune son paramètre (robe, gonflement, posture, silhouette) ----------
function poisson(l, c) {
  if (l === 0) {   // raie : la robe
    const t = [0.95, 0.3, 0.95][c], n = c === 1 ? 0.36 : 0.74, Q = g => q => { q.translate(-0.06, -0.2); q.rotate(0.2); g(q) }, queue = u => [S(u * 3.6) * 0.16 * u, 0.5 + u * 0.92];
    const disque = 'M0 -.84C.07 -.8 .13 -.7 .24 -.63C.46 -.55 .78 -.4 1.0 -.1C1.08 .02 1.06 .1 .96 .09C.78 .07 .62 .16 .5 .3C.4 .43 .28 .55 .12 .56H-.12C-.28 .55 -.4 .43 -.5 .3C-.62 .16 -.78 .07 -.96 .09C-1.06 .1 -1.08 .02 -1 -.1C-.78 -.4 -.46 -.55 -.24 -.63C-.13 -.7 -.07 -.8 0 -.84Z';
    return [[
      { m: Q(q => { effile(q, courbe(18, queue), 0.12, 0.025); }), r: 0.06, z: 1, t: n },
      { m: Q(miroir(plein('M.06 .44C.22 .44 .34 .52 .33 .66C.3 .76 .2 .74 .14 .66C.1 .6 .06 .56 .04 .54Z'))), r: 0.08, z: 0.6, t: n },
      { m: Q(plein(disque)), r: 0.34, z: 0.3, t, k: 0.022, b: 0.3, g: Q(miroir(q => seq(11, k => { const d = 0.5 + k * 0.17; lig(q, `M${S(d) * 0.34} ${-0.1 - C(d) * 0.3}L${S(d) * 1.1} ${-0.1 - C(d) * 0.75}`, 0.03, 0.2) }))),
        a: Q(q => { if (c === 2) [-0.3, -0.07, 0.16, 0.38].forEach((y, k) => lig(q, `M-1.2 ${y + 0.34}C-.6 ${y + 0.02} -.3 ${y - 0.1} 0 ${y - 0.06}S.6 ${y + 0.02} 1.2 ${y + 0.34}`, 0.095, 0.2)); else seq(16, k => rond(q, (al(k + 2) - 0.5) * 1.2, -0.4 + al(k + 40) * 0.75, 0.03 + 0.03 * al(k), 0.86)) }) },
      { m: Q(plein('M0 -.62C.16 -.6 .21 -.44 .19 -.2C.17 .1 .1 .4 .05 .6H-.05C-.1 .4 -.17 .1 -.19 -.2C-.21 -.44 -.16 -.6 0 -.62Z')), r: 0.2, z: 0.38, t: t * (c === 2 ? 0.9 : 1), b: 0.25, ...(c === 2 ? { a: Q(q => [-0.3, -0.07, 0.16, 0.38].forEach(y => lig(q, `M-.4 ${y - 0.05}Q0 ${y - 0.09} .4 ${y - 0.05}`, 0.095, 0.24))) } : {}) },
      { m: Q(miroir(q => rond(q, 0.145, -0.42, 0.065, 1, 0.08))), r: 0.06, z: 1, t: c === 1 ? 0.6 : 0.62 }, { m: Q(miroir(q => rond(q, 0.15, -0.43, 0.038))), r: 0.03, z: 0.8, t: 0.04, b: 0.9 }], c === 2 ? 1 : 0.86] }
  if (l === 1) {   // poisson-globe, de face : le gonflement
    const rx = [0.5, 0.78, 0.7][c], ry = [0.43, 0.76, 0.68][c], y0 = 0.06, ex = rx * (c ? 0.56 : 0.74), ey = y0 - ry * (c ? 0.34 : 0.3), my = y0 + ry * (c ? 0.02 : 0.16), er = c ? 0.17 : 0.155;
    const corps = c ? q => rond(q, 0, y0, rx, 1, ry) : plein(`M0 ${y0 - ry}C.3 ${y0 - ry} .5 ${y0 - ry * 0.7} .5 ${y0 - 0.06}C.5 ${y0 + ry * 0.6} .3 ${y0 + ry} 0 ${y0 + ry}C-.3 ${y0 + ry} -.5 ${y0 + ry * 0.6} -.5 ${y0 - 0.06}C-.5 ${y0 - ry * 0.7} -.3 ${y0 - ry} 0 ${y0 - ry}Z`);
    const nag = miroir(q => { q.translate(rx * 0.9, y0 + ry * 0.1); q.fill(P(c ? 'M-.06 -.1C.1 -.22 .3 -.2 .32 -.04C.34 .1 .2 .2 -.06 .12Z' : 'M-.08 -.12C.14 -.34 .46 -.32 .5 -.1C.52 .1 .3 .24 -.08 .12Z')) });
    return [[
      { m: q => q.fill(P(`M-.17 ${y0 - ry + 0.1}C-.16 ${y0 - ry - 0.14} -.06 ${y0 - ry - 0.24} .02 ${y0 - ry - 0.24}C.1 ${y0 - ry - 0.2} .16 ${y0 - ry - 0.1} .17 ${y0 - ry + 0.1}Z`)), r: 0.06, z: 0.5, t: 0.5 },
      { m: nag, r: 0.07, z: 0.5, t: 0.66, k: 0.04, g: miroir(q => { q.translate(rx * 0.9, y0 + ry * 0.1); seq(5, k => lig(q, `M-.06 0L.5 ${-0.28 + k * 0.13}`, 0.025, 0.1)) }) },
      ...(c === 2 ? [{ m: q => seq(22, k => { const d = (k + 0.5) * T / 22; poly(q, [[C(d - 0.085) * rx * 0.95, y0 + S(d - 0.085) * ry * 0.95], [C(d) * (rx + 0.29), y0 + S(d) * (ry + 0.29)], [C(d + 0.085) * rx * 0.95, y0 + S(d + 0.085) * ry * 0.95]]); q.fill() }), r: 0.05, z: 0.9, t: 0.92 }] : []),
      { m: corps, r: ry, z: 0.62, t: 0.97, b: 0.3, a: q => { const g = q.createLinearGradient(0, y0 - ry, 0, y0 + ry); g.addColorStop(0, gris(0.36)); g.addColorStop(0.36, gris(0.46)); g.addColorStop(0.56, '#fff'); q.fillStyle = g; q.fillRect(-1.3, -1.3, 2.6, 2.6); [[-0.05, -0.84, 0.1], [0.3, -0.74, 0.085], [-0.36, -0.7, 0.09], [0.1, -0.56, 0.075], [-0.16, -0.46, 0.065]].forEach(([x, y, r]) => rond(q, x * rx, y0 + y * ry, r, 0.2, r * 0.85)) } },
      ...(c === 2 ? [{ m: q => [[-0.42, 0.34], [0.42, 0.34], [-0.16, 0.5], [0.2, 0.52], [0, 0.78], [-0.66, 0.1], [0.68, 0.1], [0, -0.68], [-0.4, 0.68], [0.42, 0.68]].forEach(([x, y]) => { const X = x * rx, Y = y0 + y * ry; poly(q, [[X - 0.045, Y - y * 0.02], [X + x * 0.17, Y + y * 0.17 + 0.02], [X + 0.045, Y + 0.01], [X, Y - 0.05]]); q.fill() }), r: 0.04, z: 1.1, t: 1 }] : []),
      { m: q => rond(q, 0, my, 0.15, 1, 0.105), r: 0.09, z: 0.9, t: 0.8, b: 0.3 }, { m: q => rond(q, 0, my + 0.005, 0.09, 1, 0.05), r: 0.04, z: -0.9, t: 0.14 }, { m: q => { q.fillRect(-0.06, my - 0.035, 0.055, 0.045); q.fillRect(0.005, my - 0.035, 0.055, 0.045) }, r: 0.02, z: 0.6, t: 1 },
      ...oeil(-ex, ey, er), ...oeil(ex, ey, er)], [0.92, 0.98, 1][c]] }
  if (l === 2) {   // anguille : la posture
    const inc = -0.32, axe = [q => { const x = -1.02 + q * 2.04, y = S(q * 5) * 0.07; return [x * C(inc) - y * S(inc), x * S(inc) + y * C(inc)] }, q => { const y = -0.84 + q * 1.72; return [S(q * T * 0.98 + 0.35) * -0.56, y] }, q => { const d = -0.5 + q * 2.1 * T, R = 0.84 - 0.72 * q; return [C(d) * R, S(d) * R] }][c], ep = [0.15, 0.17, 0.135][c], W = q => ep * Math.pow(Math.max(0, 1 - Math.pow(q, 3)), 0.6) * (q < 0.06 ? 0.8 + q * 3.3 : 1) + 0.02, tete = axe(0), v = axe(0.02), d = Math.atan2(v[1] - tete[1], v[0] - tete[0]), oe = axe([0.03, 0.02, 0.012][c]);
    return [[{ m: q => { for (let i = 0; i <= 260; i++) rond(q, ...axe(i / 260), W(i / 260)) }, r: ep, z: 0.85, t: 0.74, b: 0.45, s: 18, k: 0.03, g: q => { q.strokeStyle = gris(0.9); q.lineWidth = 0.04; poly(q, courbe(120, u => axe(0.12 + u * 0.86)), false); q.stroke() }, a: q => { q.strokeStyle = gris(0.62); q.lineWidth = 0.1; poly(q, courbe(120, u => axe(0.12 + u * 0.86)), false); q.stroke() } },
      { m: q => rond(q, axe(0.1)[0], axe(0.1)[1], 0.1, 1, 0.05, d), r: 0.05, z: 0.7, t: 0.5 }, ...oeil(oe[0] + S(d) * 0.05, oe[1] - C(d) * 0.05, 0.06)], 0.98] }
  // requin, vu de dessus : la silhouette. Le renard a un corps réduit et une queue en faux, plus longue que lui.
  const a = [-0.62, -0.62, -0.72][c], R = g => tourne(a, q => { if (c === 2) q.scale(0.74, 0.74); g(q) }, c === 2 ? -0.44 : 0, c === 2 ? -0.38 : 0);
  // Renard : la queue prolonge l'axe du corps. Sa largeur part de celle du corps, s'affine, s'élargit à peine en lame, puis finit en pointe.
  const faux = u => { const v = 1 - u; return [3 * v * u * u * 0.02 + u * u * u * 1.2, v * v * v * 0.3 + 3 * v * v * u * 1.05 + 3 * v * u * u * 2.1 + u * u * u * 2.02] };
  const large = u => 0.118 * Math.pow(1 - Math.min(1, u / 0.36), 1.25) + 0.062 * Math.pow(S(Math.PI * Math.pow(u, 1.05)), 1.6) + 0.036 * Math.pow(1 - u, 0.7);
  const queue = q => { if (c < 2) q.fill(P('M-.05 .74C-.1 .9 -.24 1.02 -.4 1.08C-.2 1.08 -.06 1.02 0 .94C.06 1.02 .2 1.08 .4 1.08C.24 1.02 .1 .9 .05 .74Z')) };
  const lame = q => { for (let k = 0; k <= 220; k++) rond(q, ...faux(k / 220), Math.max(0.008, large(k / 220))); q.fill(P('M-.05 .86C-.07 1.02 -.17 1.2 -.36 1.3C-.16 1.31 0 1.24 .08 1.1Z')) };
  const corps = c === 1 ? 'M0 -.86C.14 -.8 .19 -.5 .19 -.24C.19 .16 .09 .5 .05 .82H-.05C-.09 .5 -.19 .16 -.19 -.24C-.19 -.5 -.14 -.8 0 -.86Z' : c === 2 ? 'M0 -1.06C.12 -.94 .21 -.62 .21 -.28C.21 -.04 .18 .14 .15 .32H-.15C-.18 .14 -.21 -.04 -.21 -.28C-.21 -.62 -.12 -.94 0 -1.06Z' : 'M0 -1.06C.12 -.94 .21 -.62 .21 -.28C.21 .16 .1 .5 .05 .82H-.05C-.1 .5 -.21 .16 -.21 -.28C-.21 -.62 -.12 -.94 0 -1.06Z';
  return [[
    { m: R(q => { miroir(k => { k.fill(P('M.12 -.34C.36 -.24 .6 -.04 .72 .2C.5 .1 .3 .08 .14 .08Z')); k.fill(P('M.06 .36C.18 .4 .26 .48 .3 .58C.2 .54 .12 .54 .05 .54Z')) })(q); queue(q) }), r: 0.09, z: 0.45, t: 0.6 },
    { m: R(q => { q.fill(P(corps)); if (c === 2) lame(q); if (c === 1) q.fill(P('M0 -1.02C.24 -1.06 .46 -1 .58 -.9L.56 -.7C.4 -.78 .24 -.74 .12 -.6H-.12C-.24 -.74 -.4 -.78 -.56 -.7L-.58 -.9C-.46 -1 -.24 -1.06 0 -1.02Z')) }), r: 0.2, z: 0.75, t: 0.78, b: 0.35, s: 18, k: 0.03, g: R(q => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lig(q, `M${s * 0.13} ${-0.46 + i * 0.07}L${s * 0.21} ${-0.44 + i * 0.07}`, 0.03, 0) }) },
    { m: R(plein('M0 -.2C.05 0 .05 .16 .015 .24H-.015C-.05 .16 -.05 0 0 -.2Z')), r: 0.05, z: 1.2, t: 0.52 },
    { m: R(miroir(q => c === 1 ? rond(q, 0.55, -0.8, 0.05) : rond(q, 0.115, -0.76, c === 2 ? 0.05 : 0.04))), r: 0.04, z: 0.8, t: 0.05, b: 0.9, s: 8 }], 1];
}

// ---------- Bouteilles : 4 silhouettes × vide, message, sable ----------
function bouteille(l, c) {
  const a = 0.34, d = [
    'M-.13 -.94H.13V-.4C.13 -.22 .31 -.26 .31 -.06V.92Q.31 1.04 .2 1.04H-.2Q-.31 1.04 -.31 .92V-.06C-.31 -.26 -.13 -.22 -.13 -.4Z',
    'M-.13 -.94H.13V-.24C.46 -.16 .68 .08 .68 .4C.68 .8 .4 1.04 0 1.04C-.4 1.04 -.68 .8 -.68 .4C-.68 .08 -.46 -.16 -.13 -.24Z',
    'M-.13 -.94H.13V-.22H.46Q.58 -.22 .58 -.1V.92Q.58 1.04 .46 1.04H-.46Q-.58 1.04 -.58 .92V-.1Q-.58 -.22 -.46 -.22H-.13Z',
    'M-.13 -.94H.13V-.4L.7 .84Q.76 1.04 .56 1.04H-.56Q-.76 1.04 -.7 .84L-.13 -.4Z'][l], y = [0.46, 0.42, 0.42, 0.6][l], w = [0.2, 0.3, 0.32, 0.3][l];
  return [[
    { m: tourne(a, plein(d)), r: 0.3, z: 0.1, t: 0.3, n: 0 },
    ...(c === 1 ? [{ m: tourne(a, q => { q.translate(0, y); q.rotate(0.1); q.fillRect(-w, -0.34, w * 2, 0.68) }), r: 0.12, z: 0.5, t: 1.1, b: 0, n: 0, a: tourne(a, q => { for (const e of [-0.16, 0, 0.16]) lig(q, `M${-w * 0.6} ${y + e}H${w * 0.6}`, 0.05, 0.4) }) }] : []),
    ...(c === 2 ? [{ m: tourne(a, q => { q.clip(P(d)); q.rotate(-a); q.fillRect(-2, 0.3, 4, 3) }), r: 0.1, z: 0.3, t: 1.05, b: 0, n: 0.12 }] : []),
    { m: tourne(a, plein(d)), r: 0.3, z: 0.6, t: 0.6, b: 0.8, s: 30, verre: 0.92, n: 0 },
    { m: tourne(a, plein('M-.175 -.97H.175V-.84H-.175Z')), r: 0.05, z: 0.8, t: 0.7, b: 0.5, n: 0 }, { m: tourne(a, plein('M-.1 -1.13H.1V-.96H-.1Z')), r: 0.07, z: 0.8, t: 0.85, b: 0 }], 0.96];
}

// ---------- Objets humains : 4 objets × rond, carré, pointu ----------
function humain(l, c) {
  const forme = (x, y, r, bas) => { const p = new Path2D(); if (c === 0) p.arc(x, y, r, 0, T); else if (c === 1) p.roundRect(x - r * 0.92, y - r * 0.92, r * 1.84, r * 1.84, r * 0.12); else { const s = bas ? -1 : 1; p.moveTo(x, y - s * r * 1.25); p.lineTo(x + r * 1.18, y + s * r * 0.8); p.lineTo(x - r * 1.18, y + s * r * 0.8) } p.closePath(); return p };
  if (l === 0) { const a = 0.7; return [[
    { m: tourne(a, q => { q.fillRect(-0.085, -0.3, 0.17, 1.34); q.fillRect(0, 0.54, 0.4, 0.17); q.fillRect(0, 0.84, 0.4, 0.17) }), r: 0.08, z: 0.9, t: 0.78, b: 0.5, s: 14 },
    { m: tourne(a, q => { q.lineWidth = 0.17; q.stroke(forme(0, -0.64, 0.33)) }), r: 0.09, z: 0.9, t: 0.8, b: 0.5, s: 14 }], 1] }
  if (l === 1) { const a = 0.28, d = ['M-.04 -1.04C.4 -1.06 .56 -.66 .48 -.26C.42 .06 .46 .34 .42 .66C.36 1.06 -.34 1.08 -.4 .66C-.44 .3 -.36 .06 -.44 -.24C-.54 -.7 -.42 -1.02 -.04 -1.04Z', 'M-.46 -1H.48Q.54 -1 .54 -.92L.44 .92Q.44 1 .36 1H-.34Q-.42 1 -.42 .92L-.52 -.92Q-.52 -1 -.46 -1Z', 'M0 -1.12C.3 -.86 .56 -.5 .5 -.2C.42 .1 .42 .4 .32 .66Q.16 .96 0 1.1Q-.16 .96 -.32 .66C-.42 .4 -.42 .1 -.5 -.2C-.56 -.5 -.3 -.86 0 -1.12Z'][c]; return [[
    { m: tourne(a, plein(d)), r: 0.09, z: 0.9, t: 0.38 }, { m: tourne(a, q => { q.scale(0.88, 0.93); q.fill(P(d)) }), r: 0.1, z: 0.4, t: 0.84, b: 0.05 },
    { m: tourne(a, q => lig(q, 'M-.4 .2C-.34 -.2 -.14 -.36 .01 -.6C.18 -.36 .38 -.2 .42 .18', 0.17)), r: 0.09, z: 0.9, t: 0.3, b: 0.4 }], 0.98] }
  if (l === 2) return [[{ m: miroir(q => lig(q, 'M.92 .02C.96 -.42 .7 -.64 .1 -.62', 0.07)), r: 0.04, z: 0.9, t: 0.55, b: 0.4 },
    { m: q => [-0.54, 0.54].forEach(x => q.fill(forme(x, 0.16, 0.36, true))), r: 0.36, z: 0.25, t: 0.32, b: 0.8, s: 12, verre: 0.3, n: 0 },
    { m: q => { q.lineWidth = 0.12; for (const x of [-0.54, 0.54]) q.stroke(forme(x, 0.16, 0.36, true)); lig(q, 'M-.18 .02Q0 -.1 .18 .02', 0.1) }, r: 0.06, z: 1, t: 0.8, b: 0.6, s: 14 }], 1];
  const a = -0.3; return [[{ m: tourne(a, plein('M-.22 -.3L-.18 -1.08H.18L.22 -.3V.3L.18 1.08H-.18L-.22 .3Z')), r: 0.08, z: 0.6, t: 0.4, b: 0.08 }, { m: tourne(a, q => { const p = forme(0, c === 2 ? 0.06 : 0, 0.5); q.fill(p); q.lineWidth = 0.06; q.stroke(p) }), r: 0.12, z: 0.8, t: 0.75, b: 0.6, s: 14 },
    { m: tourne(a, q => q.fill(forme(0, c === 2 ? 0.06 : 0, 0.37))), r: 0.05, z: -0.5, t: 1, b: 0.1, n: 0, a: tourne(a, q => { lig(q, 'M0 .08V-.2', 0.07, 0.05); lig(q, 'M0 .08L.17 .16', 0.07, 0.05) }) }], 0.98];
}

// ---------- Algues : 4 feuillages × 1, 2 ou 3 brins ----------
function algue(l, c) {
  const angles = [[0.06], [-0.34, 0.34], [-0.58, 0.02, 0.6]][c], gros = [1.35, 1.05, 0.9][c], pcs = [];
  angles.forEach((e, i) => {
    const L = c === 2 && i !== 1 ? 1.72 : 1.92, ph = i * 1.9, axe = q => [S(e) * q * L + S(q * 3.6 + ph) * 0.09 * q, 0.94 - C(e) * q * L], ton = 0.72 + 0.08 * (i % 2);
    if (l === 0) { const w = q => 0.19 * gros * Math.pow(S(Math.min(1, q * 0.95 + 0.05) * Math.PI * 0.95), 0.6); pcs.push({ m: q => { poly(q, [...courbe(40, u => { const p = axe(u); return [p[0] - C(e) * w(u) * (1 + 0.14 * S(u * 16 + ph)), p[1] - S(e) * w(u)] }), ...courbe(40, u => { const p = axe(1 - u); return [p[0] + C(e) * w(1 - u) * (1 + 0.14 * S((1 - u) * 16 + ph + 2)), p[1] + S(e) * w(1 - u)] })]); q.fill() }, r: 0.16, z: 0.5, t: ton, k: 0.03, b: 0.4, s: 12, g: q => { q.lineWidth = 0.06; q.strokeStyle = gris(0.1); poly(q, courbe(24, axe), false); q.stroke() } }) }
    if (l === 1) pcs.push({ m: q => { const n = 10; for (let k = 1; k < n; k++) { const u = 0.12 + k / n * 0.84, p = axe(u), w = 0.42 * gros * Math.pow(S(Math.PI * Math.min(1, 0.2 + u * 0.76)), 0.8); for (const s of [-1, 1]) effile(q, courbe(4, v => [p[0] + S(e + s * (1.05 - v * 0.35)) * w * v, p[1] - C(e + s * (1.05 - v * 0.35)) * w * v]), 0.12, 0.065) } }, r: 0.055, z: 0.9, t: ton, b: 0.3 }, { m: q => effile(q, courbe(20, axe), 0.1, 0.05), r: 0.05, z: 1, t: 0.5 });
    if (l === 2) { const br = [], va = (x, y, d, len, w, n) => { const X = x + S(d) * len, Y = y - C(d) * len; br.push([x, y, X, Y, w]); if (n) { va(X, Y, d - 0.46, len * 0.72, w * 0.86, n - 1); va(X, Y, d + 0.46, len * 0.72, w * 0.86, n - 1) } }; va(0, 0.94, e, [0.88, 0.72, 0.68][c], [0.18, 0.16, 0.13][c], 2); pcs.push({ m: q => br.forEach(b => { q.lineWidth = b[4]; q.beginPath(); q.moveTo(b[0], b[1]); q.lineTo(b[2], b[3]); q.stroke() }), r: 0.08, z: 0.8, t: ton, b: 0.35 }) }
    if (l === 3) pcs.push({ m: q => effile(q, courbe(20, axe), 0.06, 0.05), r: 0.03, z: 1, t: 0.45 }, { m: q => seq(7, k => { const u = 0.13 + k * 0.143, p = axe(u); rond(q, ...p, 0.128 * (0.75 + 0.4 * S(u * 2.6)) * (c ? 1 : 1.15)) }), r: 0.13, z: 1, t: ton + 0.06, b: 0.5, s: 14 });
  });
  pcs.push({ m: q => { lig(q, 'M-.2 1.08Q-.06 1 0 .92Q.06 1 .2 1.08', 0.09) }, r: 0.05, z: 1, t: 0.5 });
  return [pcs, 0.98];
}

// ---------- Crustacés : 4 familles, chacune son paramètre (pinces, coquille habitée, avant du corps, carapace) ----------
const PINCE = 'M-.12 .1C-.26 -.1 -.24 -.36 -.06 -.54L.0 -.24L.1 -.2L.2 -.5C.32 -.3 .3 0 .14 .12Z';
const yeux = (x, y, r = 0.065) => ({ m: miroir(q => rond(q, x, y, r)), r: 0.05, z: 0.9, t: 0.06, b: 0.9, s: 8 });
// Hôtes du bernard-l'ermite : pointue, ronde, plate.
const LOGIS = [{ W: 1.3, D: 0.02, T: 4.6, vue: 1.46, tour: -0.75 }, { W: 2.1, D: 0.02, T: 1.7, vue: 1.6, tour: -0.3 }, { W: 1.5, D: 0.42, T: 0, vue: 0.4, tour: 0.35, ton: th => 0.9 - 0.3 * cote(9)(th) }];
function crustace(l, c) {
  const t = 0.8;
  if (l === 0) {   // crabe : les pinces. Contours irréguliers, côtés légèrement différents
    const inc = 0.09, V = g => tourne(inc, g, c === 1 ? -0.14 : 0, c === 1 ? 0.24 : 0.04), h = (s, i) => al(i * 3 + (s > 0 ? 11 : 47)) - 0.5;
    const membre = (q, pts, w) => { for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i - 1], [X, Y] = pts[i], d = Math.atan2(Y - y, X - x) + Math.PI / 2, a0 = w[i - 1] / 2, a1 = w[i] / 2, m = Math.max(a0, a1) * 1.22, mx = x + (X - x) * 0.4, my = y + (Y - y) * 0.4; q.beginPath(); q.moveTo(x + C(d) * a0, y + S(d) * a0); q.quadraticCurveTo(mx + C(d) * m, my + S(d) * m, X + C(d) * a1, Y + S(d) * a1); q.lineTo(X - C(d) * a1, Y - S(d) * a1); q.quadraticCurveTo(mx - C(d) * m * 0.8, my - S(d) * m * 0.8, x - C(d) * a0, y - S(d) * a0); q.closePath(); q.fill(); rond(q, X, Y, a1 * 0.95) } };
    const patte = (s, i) => { const e = h(s, i) * 0.16, y = 0.02 + i * 0.1, b = -0.5 + i * 0.42 + e, x0 = s * (0.46 - i * 0.05), p1 = [x0 + s * C(b) * 0.36, y + S(b) * 0.34 - 0.06], p2 = [p1[0] + s * C(b + 0.55) * 0.24, p1[1] + S(b + 0.55) * 0.24], p3 = [p2[0] + s * C(b + 1.0 + e) * 0.25, p2[1] + S(b + 1.0 + e) * 0.27]; return { m: V(q => membre(q, [[x0, y], p1, p2, p3], [0.13, 0.12, 0.09, 0.012])), r: 0.07, z: 0.9, t: 0.66, n: 0.05, b: 0.2 } };
    const pince = (s, g, fine) => {
      const e = s > 0 ? 0 : 0.03, geante = g > 1.3, coude = fine ? [0.88, -0.22 + e] : geante ? [0.98, -0.16] : [0.8, -0.14 + e], poing = fine ? [0.7, -0.5 + e] : geante ? [0.98, -0.5] : [0.72, -0.38 + e], rot = fine ? -0.42 : geante ? -0.98 : -0.42 - e * 3, K = f => V(q => { q.scale(s, 1); q.translate(...poing); q.rotate(rot); q.scale(fine ? 0.62 : geante ? g * 0.86 : g, fine ? 1.0 : geante ? g * 1.1 : g); f(q) }), bout = K(q => { const d = q.createLinearGradient(0, -0.3, 0, -0.66); d.addColorStop(0, '#fff'); d.addColorStop(1, gris(0.3)); q.fillStyle = d; q.fillRect(-1, -1, 2, 2) });
      return [{ m: V(q => { q.scale(s, 1); membre(q, [[0.42, -0.06], coude, poing], fine ? [0.12, 0.11, 0.1] : [0.17, 0.17, 0.14]) }), r: 0.09, z: 0.8, t: 0.7, n: 0.05 },
        { m: K(plein('M.12 -.16C.27 -.24 .33 -.48 .19 -.71C.19 -.54 .12 -.42 .03 -.3C.04 -.22 .07 -.17 .12 -.16Z')), r: 0.09, z: 0.8, t: geante ? 0.84 : 0.8, b: 0.35, a: bout },
        { m: K(plein('M-.1 .13C-.24 .06 -.29 -.14 -.22 -.31C-.16 -.46 -.06 -.58 .07 -.69C.07 -.57 0 -.45 .01 -.33C.1 -.3 .18 -.2 .18 -.08C.18 .06 .06 .17 -.1 .13Z')), r: geante ? 0.42 : 0.17, z: geante ? 0.6 : 0.75, t: geante ? 0.88 : 0.84, b: geante ? 0.22 : 0.35, n: geante ? 0.02 : 0.05, a: bout }];
    };
    const moitie = 'C.07 -.36 .13 -.31 .17 -.34C.2 -.28 .27 -.29 .31 -.35C.37 -.36 .41 -.33 .44 -.29L.5 -.32L.52 -.23L.6 -.24L.6 -.15L.68 -.13L.65 -.04C.68 .08 .56 .26 .42 .38C.34 .46 .24 .44 .16 .49C.1 .52 .05 .5 0 .5';
    const contour = q => { for (const s of [1, -1]) { q.save(); q.scale(s, s > 0 ? 1 : 0.985); q.fill(P('M0 -.32' + moitie + 'Z')); q.restore() } q.fillRect(-0.02, -0.31, 0.04, 0.8) };
    const bosses = q => [[0, -0.02, 0.2, 0.14], [0, 0.27, 0.15, 0.12], [-0.38, 0.06, 0.2, 0.17], [0.37, 0.08, 0.2, 0.17], [-0.24, -0.18, 0.1, 0.07], [0.25, -0.17, 0.1, 0.07]].forEach(([x, y, a, b]) => { q.save(); q.translate(x, y); q.scale(a, b); const d = q.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = d; q.fillRect(-1, -1, 2, 2); q.restore() });
    return [[...[3, 2, 1, 0].flatMap(i => [patte(-1, i), patte(1, i)]), { m: V(miroir(q => lig(q, 'M.21 -.26L.23 -.38', 0.055))), r: 0.03, z: 1, t: 0.6 },
      ...pince(-1, [1, 0.62, 1][c], c === 2), ...(c === 1 ? [] : pince(1, [1.08, 0, 1][c], c === 2)),
      { m: V(contour), r: 0.3, z: 0.5, t: c === 1 ? 0.7 : 0.82, b: 0.28, n: 0.03, k: 0.075, g: V(bosses), a: V(q => { seq(46, i => rond(q, (al(i + 5) - 0.5) * 1.3, -0.3 + al(i + 70) * 0.8, 0.015 + 0.03 * al(i + 9), 0.72)); lig(q, 'M-.12 .1C-.2 .16 -.17 .26 -.26 .32M.12 .1C.19 .17 .18 .25 .25 .33M-.12 .1Q0 .15 .12 .1', 0.03, 0.6) }) },
      { m: V(miroir(q => rond(q, 0.235, -0.4, 0.06))), r: 0.05, z: 0.9, t: 0.05, b: 0.9, s: 8 }, ...(c === 1 ? pince(1, 1.5, false) : [])], [0.98, 0.88, 0.98][c]];   // la pince géante passe devant, dégagée de la carapace
  }
  if (l === 1) {   // bernard-l'ermite : la coquille habitée
    const R = raup({ ...LOGIS[c], taille: [0.86, 0.72, 0.74][c], cx: [-0.12, -0.26, -0.2][c], cy: [-0.2, -0.24, -0.26][c] }), [x, y] = R.ouverture, K = g => q => { q.translate(x, y); g(q) };
    return [[{ surf: () => R, r: 0.3, b: 0.28, s: 22 },
      { m: K(q => { for (let i = 0; i < 3; i++) effile(q, [[-0.02 - i * 0.05, 0.08], [0.24 - i * 0.24, 0.32 + i * 0.05], [0.4 - i * 0.36, 0.72 - i * 0.02]], 0.13, 0.05) }), r: 0.06, z: 1, t: 0.6 },
      { m: K(q => rond(q, 0.04, 0.02, 0.23, 1, 0.2, 0.4)), r: 0.18, z: 0.8, t: 0.74, b: 0.3 },
      { m: K(q => { effile(q, courbe(10, u => [0.16 + u * 0.4, -0.12 - S(u * 2.2) * 0.42]), 0.045, 0.025); effile(q, courbe(10, u => [0.12 + u * 0.18, -0.12 - u * 0.52]), 0.045, 0.025) }), r: 0.02, z: 1, t: 0.6 },
      { m: K(q => { lig(q, 'M.08 -.1L.1 -.28M.2 -.06L.26 -.22', 0.055) }), r: 0.03, z: 1, t: 0.8 }, { m: K(q => { rond(q, 0.1, -0.3, 0.06); rond(q, 0.27, -0.24, 0.06) }), r: 0.05, z: 0.9, t: 0.05, b: 0.9, s: 8 },
      { m: K(q => { q.save(); q.translate(0.06, 0.24); q.rotate(2.75); q.scale(0.6, 0.6); q.fill(P(PINCE)); q.restore(); q.translate(0.28, 0.16); q.rotate(1.9); q.scale(0.86, 0.86); q.fill(P(PINCE)) }), r: 0.12, z: 0.8, t: 0.88, b: 0.3 }], 1];
  }
  if (l === 2) {   // grands marcheurs : l'avant du corps
    const tr = g => tourne(0.5, g), y0 = 0.12, L = [1, 1.02, 1.3][c];   // L : largeur du corps
    const pince = s => [{ m: tr(q => { q.scale(s, 1); effile(q, [[0.12, -0.12], [0.36, -0.22], [0.36, -0.46]], 0.11, 0.13) }), r: 0.06, z: 1, t: 0.66 }, { m: tr(q => { q.scale(s, 1); q.translate(0.4, -0.44); q.rotate(-0.06); q.scale(1.2, 1.12); q.fill(P('M-.12 .08C-.26 -.14 -.2 -.42 -.03 -.62L.03 -.28L.1 -.26L.2 -.52C.3 -.3 .24 -.04 .1 .1Z')) }), r: 0.16, z: 0.8, t, b: 0.3 }];
    return [[
      ...(c === 0 ? [{ m: tr(miroir(q => effile(q, courbe(12, u => [0.07 + 0.2 * u, -0.38 - u * 0.55]), 0.045, 0.025))), r: 0.03, z: 1, t: 0.6 }] : []),
      ...(c === 1 ? [{ m: tr(miroir(q => effile(q, courbe(24, u => [0.1 + 0.72 * S(u * 2.1), -0.4 - 0.62 * S(u * 2.5) + u * u * 1.35]), 0.12, 0.035))), r: 0.05, z: 1, t: 0.7 }] : []),
      { m: tr(miroir(q => { for (let i = 0; i < 4; i++) effile(q, [[0.14, -0.1 + i * 0.09], [0.38 * (c === 2 ? 1.05 : 1), -0.12 + i * 0.14], [0.52, 0.06 + i * 0.16]], c === 1 ? 0.075 : 0.065, 0.04) })), r: 0.035, z: 1, t: 0.62 },
      ...(c === 0 ? [...pince(1), ...pince(-1)] : []),
      ...(c === 2 ? [{ m: tr(miroir(q => { rond(q, 0.2, -0.62, 0.21, 1, 0.24, 0.35); rond(q, 0.36, -0.42, 0.13, 1, 0.12) })), r: 0.1, z: 0.5, t: 0.9, k: 0.05, g: tr(miroir(q => seq(5, i => lig(q, `M.14 -.42L${0.04 + i * 0.09} -.86`, 0.03, 0.1)))) }] : []),
      { m: tr(q => { for (let i = -2; i <= 2; i++) { q.save(); q.translate(0, y0 + 0.82); q.rotate(-i * 0.5); rond(q, 0, 0.13, 0.09 * L, 1, 0.16); q.restore() } }), r: 0.06, z: 0.6, t: 0.66 },
      ...seq(5, i => ({ m: tr(q => rond(q, 0, y0 + 0.74 - i * 0.13, (0.13 + i * 0.018) * L, 1, 0.11)), r: 0.12, z: 0.8, t: 0.76, b: 0.25 })),
      { m: tr(q => { q.scale(L, 1); q.fill(P(c === 2 ? `M-.2 -.42Q0 -.5 .2 -.42L.22 ${y0 + 0.16}Q0 ${y0 + 0.28} -.22 ${y0 + 0.16}Z` : `M0 -.52C.1 -.4 .2 -.3 .21 -.08V${y0 + 0.18}Q0 ${y0 + 0.28} -.21 ${y0 + 0.18}V-.08C-.2 -.3 -.1 -.4 0 -.52Z`)) }), r: 0.2, z: 0.8, t, b: 0.3, k: 0.05, g: tr(q => lig(q, 'M-.24 -.04Q0 .08 .24 -.04', 0.04, 0.05)) },
      { m: tr(miroir(q => rond(q, c === 2 ? 0.2 : 0.09, -0.34, 0.05))), r: 0.04, z: 0.9, t: 0.05, b: 0.9, s: 8 }], [0.98, 0.94, 1.02][c]];
  }
  // araignée de mer : la carapace
  const pattes = miroir(q => { for (let i = 0; i < 4; i++) { const a = -0.75 + i * 0.5; effile(q, [[0.26, 0.02 + i * 0.09], [0.26 + C(a) * 0.52, 0.02 + i * 0.09 + S(a) * 0.52 - 0.1], [0.42 + C(a + 0.3) * 0.7, 0.1 + i * 0.09 + S(a + 0.3) * 0.8]], 0.09, 0.05) } });
  const algue = (q, x, y, d, len) => effile(q, courbe(8, u => [x + S(d) * len * u + C(d) * S(u * 5 + x * 9) * 0.06, y - C(d) * len * u + S(d) * S(u * 5 + x * 9) * 0.06]), 0.095, 0.05);
  return [[{ m: pattes, r: 0.05, z: 1, t: 0.64 }, { m: miroir(q => { effile(q, [[0.2, -0.2], [0.42, -0.5], [0.26, -0.82]], 0.1, 0.12); q.fill(P('M.2 -.76L.1 -1.1L.24 -.94L.36 -1.08L.34 -.76Z')) }), r: 0.06, z: 0.9, t: 0.7 },
    ...(c === 1 ? [{ m: q => seq(10, i => { const d = -2.5 + i * 5 / 9, x = S(d) * 0.3, y = 0.1 - C(d) * 0.4; if (Math.abs(d) < 0.3) return; poly(q, [[x + C(d) * 0.12, y + S(d) * 0.12], [x + S(d) * 0.42, y - C(d) * 0.42], [x - C(d) * 0.12, y - S(d) * 0.12]]); q.fill() }), r: 0.05, z: 0.9, t: 0.95 }] : []),
    yeux(0.1, -0.46), { m: plein('M0 -.5C.12 -.42 .2 -.3 .3 -.12C.46 .14 .42 .5 0 .54C-.42 .5 -.46 .14 -.3 -.12C-.2 -.3 -.12 -.42 0 -.5Z'), r: 0.38, z: 0.55, t, b: 0.3 },
    ...(c === 1 ? [{ m: q => [[0, -0.05], [-0.14, 0.2], [0.14, 0.2]].forEach(([x, y]) => rond(q, x, y, 0.09)), r: 0.05, z: 0.9, t: 0.95 }] : []),
    ...(c === 2 ? [{ m: q => seq(13, i => { const d = -2.7 + i * 5.4 / 12; algue(q, S(d) * 0.22, 0.1 - C(d) * 0.26, d, 0.42 + 0.12 * al(i)) }), r: 0.045, z: 0.9, t: 0.3, b: 0.2 }, { m: q => seq(7, i => algue(q, -0.2 + 0.4 * al(i + 3), 0.02 + 0.3 * al(i + 20), -1.2 + i * 0.4, 0.26)), r: 0.04, z: 0.9, t: 0.42, b: 0.2 }] : [])], 0.98];
}
const FAIRE = [coquillage, poisson, bouteille, humain, algue, crustace];

const maitres = new Map();
// Image de l'objet i (sculptée au premier appel, quelques dizaines de ms).
export function image(i) { if (!maitres.has(i)) maitres.set(i, sculpter(...FAIRE[Math.floor(i / 12)](Math.floor(i % 12 / 3), i % 3))); return maitres.get(i) }
// La même image, teintée d'une couleur (multiplication) ; les plus anciennes sont oubliées au-delà de 200.
const teintes = new Map();
export function imageTeintee(i, teinte) {
  if (!teinte) return image(i);
  const cle = teinte + i; let k = teintes.get(cle);
  if (!k) {
    k = document.createElement('canvas'); k.width = k.height = N; const x = k.getContext('2d'), im = image(i);
    x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, N, N), q = d.data, v = parseInt(teinte.slice(1), 16), R = (v >> 16) / 255, V = (v >> 8 & 255) / 255, B = (v & 255) / 255;
    for (let j = 0; j < q.length; j += 4) { q[j] *= R; q[j + 1] *= V; q[j + 2] *= B } x.putImageData(d, 0, 0);   // pixel par pixel : l'ombre reste noire
    if (teintes.size >= 200) teintes.delete(teintes.keys().next().value); teintes.set(cle, k);
  }
  return k;
}
// Prépare les images à l'avance, sans bloquer l'affichage. Appeler avec les objets de la plage.
export function preparer(ids, teinte) { const r = ids.slice(); (function suite() { const t = performance.now(); while (r.length && performance.now() - t < 8) imageTeintee(r.shift(), teinte); if (r.length) setTimeout(suite, 16) })() }
export const DEMI = 1.25;   // l'image couvre de −1,25 à 1,25 unités ; l'objet tient dans −1,1 à 1,1
