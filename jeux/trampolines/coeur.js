// Trampolines — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/trampolines/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).

// ---------- Les 20 points (fiche §5 et §10) ----------
// n : côté de la piste ; k : trampolines ; h : rebonds MOYENS du niveau ; mem : mémorisation (s).
// 1 à 10 : niveaux ; 11 à 20 : paliers de Voltige (Survie).
const GRID   = [4, 4, 5, 5, 5, 6, 6, 7, 7, 8,   8, 8, 8, 8, 8, 9, 9, 9, 9, 8];
const TRAMPS = [4, 4, 5, 6, 7, 8, 9, 9, 10, 10,  11, 12, 12, 12, 12, 12, 12, 12, 12, 12];
const HITS   = [2, 3, 3, 4, 4, 5, 5, 5, 6, 6,   6, 7, 7, 8, 8, 9, 9, 10, 10, 11];
export const MEMO = 3;

export const GRILLES = 10;          // grilles par partie en Niveaux ; seuil de référence de chaque niveau
export const DUREE = { niveaux: 120, chrono: 60 };   // temps de jeu (s), REGLES.md §3
export const CHARGE_CHRONO = 10;    // Parade : charge fixe du niveau 10, sans montée
export const JUSTES_PAR_NIVEAU = 3; // Voltige : un niveau de plus toutes les 3 grilles justes
export const FAST = 2, SLOW = 10;   // bonus de rapidité : entier jusqu'à 2 s, nul à 10 s

// Écarts de rebonds autour de la moyenne : réserve fixe de moyenne 0, tirée sans remise, rebattue tous les 10 tirages.
export const ECARTS = [-1, -1, -1, 0, 0, 0, 0, 1, 1, 1];

export const NIVEAUX = Array.from({ length: 10 }, (_, i) =>
  ({ niveau: i + 1, n: GRID[i], k: TRAMPS[i], h: HITS[i], mem: MEMO, seuil: GRILLES }));

// Paramètres au niveau L. Au-delà du palier 20 (Voltige) : piste 8, 12 trampolines, rebonds moyens 12,
// puis mémorisation −0,25 s par palier jusqu'à 1 s. Sans plafond.
export function parametres(L) {
  L = Math.max(1, L);
  if (L <= 20) return { niveau: L, n: GRID[L - 1], k: TRAMPS[L - 1], h: HITS[L - 1], mem: MEMO };
  const x = L - 20;
  return { niveau: L, n: 8, k: 12, h: Math.min(12, 11 + x), mem: Math.max(1, MEMO - 0.25 * Math.max(0, x - 1)) };
}

// Valeur d'une grille juste au niveau L (Niveaux et Voltige) : 80 × L de base + jusqu'à 20 × L de rapidité.
// Parfait = 10 × 100 × L = 1 000 × L (REGLES.md §5). En Parade (Chrono, 1 min) : le double.
export function points(L, rt, chrono = false) {
  const f = Math.max(0, Math.min(1, (SLOW - rt) / (SLOW - FAST)));
  const base = 80 * L, vitesse = Math.round(20 * L * f), m = chrono ? 2 : 1;
  return { base: base * m, vitesse: vitesse * m, total: (base + vitesse) * m };
}

// ---------- Hasard (graine pour les tests) ----------
export function hasard(graine) {
  if (graine == null) return Math.random;
  let a = graine >>> 0;
  return () => {   // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Piste ----------
export const cle = (r, c) => r + ',' + c;

// Trajet de la balle : points (coordonnées de la piste ; entrée et sortie hors piste), trampolines touchés, sortie.
export function trajet(n, miroirs, entree) {
  let r, c, dr, dc; const i = entree.cote === 'L' || entree.cote === 'R' ? entree.i : entree.i;
  if (entree.cote === 'L') { r = i; c = -1; dr = 0; dc = 1; }
  else if (entree.cote === 'R') { r = i; c = n; dr = 0; dc = -1; }
  else if (entree.cote === 'T') { r = -1; c = i; dr = 1; dc = 0; }
  else { r = n; c = i; dr = -1; dc = 0; }
  const pts = [[r, c]], touches = [];
  for (let g = 0; g < 1000; g++) {
    r += dr; c += dc;
    if (r < 0 || c < 0 || r >= n || c >= n) { pts.push([r, c]); break; }
    const m = miroirs[cle(r, c)];
    if (m) { pts.push([r, c]); touches.push(cle(r, c)); let t; if (m === '/') { t = dr; dr = -dc; dc = -t; } else { t = dr; dr = dc; dc = t; } }
  }
  const sortie = c < 0 ? { cote: 'L', i: r } : c >= n ? { cote: 'R', i: r } : r < 0 ? { cote: 'T', i: c } : { cote: 'B', i: c };
  return { pts, touches, sortie };
}

// Grille construite : le trajet d'abord (h rebonds, sans repasser sur un trampoline), puis les leurres hors du trajet.
// Sert quand presque tous les trampolines doivent être sur le trajet (paliers hauts de Voltige).
function construire(p, h, rnd) {
  const n = p.n, entree = { cote: 'LRTB'[(rnd() * 4) | 0], i: (rnd() * n) | 0 };
  let r, c, dr, dc;
  if (entree.cote === 'L') { r = entree.i; c = -1; dr = 0; dc = 1; }
  else if (entree.cote === 'R') { r = entree.i; c = n; dr = 0; dc = -1; }
  else if (entree.cote === 'T') { r = -1; c = entree.i; dr = 1; dc = 0; }
  else { r = n; c = entree.i; dr = -1; dc = 0; }
  const miroirs = {}, vus = new Set();
  const dedans = (a, b) => a >= 0 && b >= 0 && a < n && b < n;
  for (let j = 0; j < h; j++) {
    // cases atteignables en ligne droite sans croiser un trampoline
    const choix = [];
    for (let s = 1; dedans(r + dr * s, c + dc * s); s++) {
      const k = cle(r + dr * s, c + dc * s);
      if (miroirs[k]) break;
      if (!vus.has(k)) choix.push(s);
    }
    if (!choix.length) return null;
    const s = choix[(rnd() * choix.length) | 0];
    for (let u = 1; u < s; u++) vus.add(cle(r + dr * u, c + dc * u));
    r += dr * s; c += dc * s;
    const gauche = rnd() < 0.5;   // tourner à gauche ou à droite de 90°
    const [nr, nc] = gauche ? [-dc, dr] : [dc, -dr];
    miroirs[cle(r, c)] = (nr === -dc && nc === -dr) ? '/' : '\\';
    vus.add(cle(r, c)); dr = nr; dc = nc;
  }
  // sortie en ligne droite sans croiser un trampoline
  for (let s = 1; dedans(r + dr * s, c + dc * s); s++) { const k = cle(r + dr * s, c + dc * s); if (miroirs[k]) return null; vus.add(k); }
  const libres = [];
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (!vus.has(cle(a, b))) libres.push(cle(a, b));
  if (libres.length < p.k - h) return null;
  for (let q = 0; q < p.k - h; q++) { const x = q + ((rnd() * (libres.length - q)) | 0); [libres[q], libres[x]] = [libres[x], libres[q]]; miroirs[libres[q]] = rnd() < 0.5 ? '/' : '\\'; }
  const t = trajet(n, miroirs, entree);
  if (t.touches.length !== h || (t.sortie.cote === entree.cote && t.sortie.i === entree.i)) return null;
  return { n, k: p.k, h, miroirs, entree, ...t };
}

// Une grille avec exactement h rebonds : trampolines au hasard, entrée au hasard ; les autres trampolines sont des leurres.
// Si le tirage au hasard n'y arrive pas vite (presque tous les trampolines sur le trajet), on construit la grille.
export function generer(p, h, rnd = Math.random) {
  let meilleure = null;
  for (let essai = 0; essai < 60000; essai++) {
    if (essai === 4000) { for (let e = 0; e < 20000; e++) { const g = construire(p, h, rnd); if (g) return g; } }
    const miroirs = {}; let poses = 0;
    while (poses < p.k) { const r = (rnd() * p.n) | 0, c = (rnd() * p.n) | 0; if (!miroirs[cle(r, c)]) { miroirs[cle(r, c)] = rnd() < 0.5 ? '/' : '\\'; poses++; } }
    const entree = { cote: 'LRTB'[(rnd() * 4) | 0], i: (rnd() * p.n) | 0 };
    const t = trajet(p.n, miroirs, entree);
    const g = { n: p.n, k: p.k, h: t.touches.length, miroirs, entree, ...t };
    if (t.touches.length === h) return g;
    if (!meilleure || Math.abs(t.touches.length - h) < Math.abs(meilleure.h - h)) meilleure = g;
  }
  return meilleure;   // très grands paliers seulement : rebonds au plus près
}

export const longueur = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]); return s; };
export const nomCase = e => e.cote + (e.i + 1);

// ---------- Partie ----------
// mode : 'niveaux' | 'chrono' | 'survie'. Le rendu appelle grille(), puis repondre(cote, i, rt).
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.rnd = rnd;
    this.chrono = mode === 'chrono'; this.survie = mode === 'survie';
    this.niveau = this.chrono ? CHARGE_CHRONO : this.survie ? 1 : niveau;
    this.reserve = []; this.jouees = 0; this.justes = 0; this.justesNiveau = 0;
    this.rtTotal = 0; this.reponses = 0; this.g = null;
  }
  get finieNiveaux() { return this.mode === 'niveaux' && this.jouees >= GRILLES; }
  ecart() {
    if (!this.reserve.length) {
      this.reserve = ECARTS.slice();
      for (let i = this.reserve.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.reserve[i], this.reserve[j]] = [this.reserve[j], this.reserve[i]]; }
    }
    return this.reserve.pop();
  }
  grille() {
    const p = parametres(this.niveau);
    const h = Math.max(1, Math.min(p.k, p.h + this.ecart()));
    this.p = p;
    this.g = generer(p, h, this.rnd);
    return this.g;
  }
  // Renvoie { ok, points?, monte } ; la grille est alors jouée.
  repondre(cote, i, rt) {
    const g = this.g;
    const ok = cote === g.sortie.cote && i === g.sortie.i;
    this.jouees++; this.reponses++; this.rtTotal += rt;
    if (!ok) return { ok: false, monte: false };
    this.justes++;
    const pts = points(this.niveau, rt, this.chrono);
    let monte = false;
    if (this.survie && ++this.justesNiveau >= JUSTES_PAR_NIVEAU) { this.niveau++; this.justesNiveau = 0; monte = true; }
    return { ok: true, points: pts, niveauGrille: monte ? this.niveau - 1 : this.niveau, monte };
  }
}
