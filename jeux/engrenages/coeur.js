// Engrenages — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/engrenages/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).
// Partagé par la maquette, le dessin et la partie : niveaux, disposition des roues, places des nombres, toucher, déroulé.
import { hasard, melanger } from '../../app/commun/hasard.js';   // briques communes (REGLES.md §9)
import { niveauxEssai } from '../../app/commun/essai.js';
export { hasard };

// ---------- Les 20 niveaux (fiche §5 et §10) ----------
// nombres : par suite ; roues ; reste : 1 = les nombres touchés restent allumés ; vit : px/s aux dents ; sens : demi-tours par suite.
const TABLE = [
  [16, 1, 0, 0, 0], [19, 2, 0, 0, 0], [22, 2, 1, 0, 0], [24, 3, 1, 10, 0], [25, 3, 1, 10, 0],
  [26, 4, 1, 10, 1], [27, 4, 1, 18, 1], [28, 5, 1, 18, 2], [29, 5, 1, 18, 3], [30, 5, 1, 28, 4],
  [32, 6, 1, 28, 4], [34, 6, 1, 28, 4], [36, 6, 1, 28, 5], [38, 6, 1, 28, 5], [40, 6, 1, 28, 6],
  [42, 6, 1, 28, 6], [44, 6, 1, 28, 7], [46, 6, 1, 28, 7], [48, 6, 1, 28, 8], [50, 6, 1, 28, 8]
];
export const SUITES = 3;          // suites d'une partie de Niveaux
export const DUREE = 120;         // Niveaux : 2 minutes au plus
export const MINUTE = 60;         // Remontoir : 1 minute par suite
export const VIES = 3;
export const NIVEAU_MAX = 20;
export const SAUT_MAX = 8;        // montée rapide : jamais au-delà du niveau 8 (REGLES.md §3)
export const DOUBLE = 0.3;        // second appui sur le même nombre ignoré (s)

// Niveaux d'essai (copie privée « Brainer · engrenages » seulement) : bornés à ce que le jeu sait dessiner.
const borne = (v, d, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== '' && v != null ? Math.min(max, Math.max(min, n)) : d };
export function table(essai = null) {
  return TABLE.map(([nombres, roues, reste, vit, sens], i) => {
    const e = essai?.[i] || {}, n = borne(e.nombres, nombres, 2, 60);
    return { niveau: i + 1, nombres: n, roues: borne(e.roues, roues, 1, 6), reste: borne(e.reste, reste, 0, 1), vit: borne(e.vit, vit, 0, 80), sens: borne(e.sens, sens, 0, 20), seuil: SUITES * n };
  });
}
export const PARAMS = table(niveauxEssai('engrenages'));
export const NIVEAUX = PARAMS.slice(0, 10);
export const parametres = L => PARAMS[Math.min(NIVEAU_MAX, Math.max(1, L)) - 1];

// ---------- Disposition ----------
// Roues posées sur un plan de 360 de large, mis à l'échelle de la zone : [x, y, R, de] ; R : rayon primitif (là où les
// dents s'engrènent) ; de : la roue qui l'entraîne. Les voisines qui ne s'engrènent pas gardent un jour entre elles
// (sauf à 6 roues : grille de roues égales, où toutes les dents tombent juste).
export const PLAN = { l: 360, h: 544, haut: 60 };   // haut : bandeau du compteur, en px
const PLANS = [
  [[180, 272, 176]],
  [[159, 159, 155], [241, 416, 115, 0]],
  [[124, 124, 120], [270, 269, 86, 0], [124, 414, 120, 1]],
  [[104, 104, 100], [261, 220, 95, 0], [99, 319, 95, 1], [256, 435, 100, 2]],
  [[110, 92, 92], [261, 182, 84, 0], [129, 272, 76, 1], [261, 362, 84, 2], [110, 452, 92, 3]],
  [[92, 96, 88], [268, 96, 88, 0], [268, 272, 88, 1], [92, 272, 88, 0], [92, 448, 88, 3], [268, 448, 88, 2]]
];
export const nbDents = R => Math.max(12, Math.round(R / 4));
const ecart = (r, k) => k < 2 ? 2 * r : 2 * r * Math.sin(Math.PI / k);   // distance entre deux nombres voisins d'une couronne

// Un mécanisme : les nombres 1 à N au hasard sur les roues. Chaque pastille va là où il reste le plus de place, donc
// la taille des cibles ne dépend que du niveau, jamais du tirage (équité, REGLES.md §4). cible : diamètre, unités du plan.
export function mecanisme(nombres, roues, rnd = Math.random) {
  const rs = PLANS[roues - 1].map(([x, y, R, de]) => ({ x, y, R, de, dents: nbDents(R), r: R - 22, nums: [] }));
  const k = rs.map(() => 0);
  for (let i = 0; i < nombres; i++) {
    let b = 0;
    rs.forEach((w, j) => { if (ecart(w.r, k[j] + 1) > ecart(rs[b].r, k[b] + 1)) b = j });
    k[b]++;
  }
  const sac = melanger(Array.from({ length: nombres }, (_, i) => i + 1), rnd);
  rs.forEach((w, j) => { w.nums = sac.splice(0, k[j]) });
  return { nombres, roues: rs, cible: Math.min(...rs.map(w => ecart(w.r, w.nums.length))) };
}
export function echelle(l, h) {
  const s = Math.min(l / PLAN.l, (h - PLAN.haut) / PLAN.h);
  return { s, ox: (l - PLAN.l * s) / 2, oy: PLAN.haut + (h - PLAN.haut - PLAN.h * s) / 2 };
}
// Angles des roues pour un avancement a (chemin parcouru par les dents, unités du plan) : dent contre creux, sens opposés.
export function angles(m, a) {
  const th = [];
  m.roues.forEach((w, i) => {
    if (w.de == null) { th[i] = a / w.R; return }
    const p = m.roues[w.de], phi = Math.atan2(w.y - p.y, w.x - p.x);
    th[i] = phi + Math.PI - (Math.PI - p.dents * (phi - th[w.de])) / w.dents;
  });
  return th;
}
// Place de chaque nombre dans la zone (px) : [{ n, x, y, r }], r = rayon de la pastille.
export function places(m, a, l, h) {
  const { s, ox, oy } = echelle(l, h), th = angles(m, a), out = [], r = Math.min(30, m.cible / 2) * s;
  m.roues.forEach((w, i) => w.nums.forEach((n, j) => {
    const t = th[i] + j / w.nums.length * 2 * Math.PI - Math.PI / 2;
    out.push({ n, x: ox + (w.x + Math.cos(t) * w.r) * s, y: oy + (w.y + Math.sin(t) * w.r) * s, r });
  }));
  return out;
}
// Nombre touché en (x, y) : le plus proche, si le doigt est à 22 px de son centre au plus (ou dans la pastille) ; sinon null.
export function touche(m, a, l, h, x, y) {
  let b = null, d0 = Infinity;
  for (const p of places(m, a, l, h)) { const d = Math.hypot(p.x - x, p.y - y); if (d <= Math.max(22, p.r) && d < d0) { b = p; d0 = d } }
  return b && b.n;
}

// ---------- Déroulé d'une partie (sans affichage) ----------
// L'affichage appelle toucher(n, t) à chaque nombre touché, suivante() quand une suite est finie, minute() quand la
// minute de Remontoir est écoulée. t : horloge d'animation (s), pour ignorer les doubles appuis.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.survie = mode === 'survie';
    this.rnd = rnd;
    this.niveau = niveau;
    this.justes = 0; this.erreurs = 0; this.serie = 0;
    this.net = 0;               // Niveaux : justes moins erreurs, jamais sous 0
    this.finies = 0;            // suites finies
    this.vies = VIES; this.intact = true;   // intact : aucune vie perdue à ce niveau
    this.finie = false; this.victoire = false;
    this.suivante();
  }
  // Nouvelle suite au niveau en cours.
  suivante() {
    this.p = parametres(this.niveau);
    this.m = mecanisme(this.p.nombres, this.p.roues, this.rnd);
    this.prochain = 1; this.sens = 1; this.trouves = new Set(); this.appuis = new Map(); this.suiteFinie = false;
  }
  // Niveaux : 3 suites sans faute = 1 000 × niveau exactement ; une erreur retire la valeur d'un nombre.
  get score() { return 1000 * this.niveau * this.net / (SUITES * this.p.nombres) }

  // Renvoie null si l'appui est sans effet, sinon { juste, attendu, niveau, suite (finie), demiTour, monte }.
  // monte : Remontoir, le nouveau niveau (21 : victoire).
  toucher(n, t = 0) {
    if (this.finie || this.suiteFinie || !(n >= 1 && n <= this.p.nombres)) return null;
    const attendu = this.prochain, niveau = this.niveau, juste = n === attendu;
    if (!juste) {
      if (!this.p.reste && this.trouves.has(n)) return null;            // nombre éteint
      if (t - (this.appuis.get(n) ?? -9) < DOUBLE) return null;         // double appui
    }
    this.appuis.set(n, t);
    if (!juste) {
      this.erreurs++; this.serie = 0; this.net = Math.max(0, this.net - 1);
      this.perdre();
      return { juste, attendu, niveau };
    }
    this.trouves.add(n); this.prochain++; this.justes++; this.serie++; this.net++;
    const N = this.p.nombres, palier = k => Math.floor(k * (this.p.sens + 1) / N);   // demi-tours répartis sur la suite
    const demiTour = n < N && palier(n) > palier(n - 1);
    if (demiTour) this.sens = -this.sens;
    if (n < N) return { juste, attendu, niveau, demiTour };
    this.suiteFinie = true; this.finies++;
    let monte = 0;
    if (!this.survie) this.finie = this.finies >= SUITES;
    else {
      const saut = this.intact && niveau + 2 <= SAUT_MAX;               // montée rapide (REGLES.md §3)
      monte = niveau + (saut ? 2 : 1);
      if (monte > NIVEAU_MAX) this.finie = this.victoire = true; else this.niveau = monte;
      this.intact = true;
    }
    return { juste, attendu, niveau, suite: true, monte };
  }
  perdre() { if (this.survie) { this.intact = false; if (--this.vies <= 0) this.finie = true } }
  // Remontoir : la minute est écoulée ; une vie perdue, la même suite continue avec une nouvelle minute.
  minute() { if (!this.finie && !this.suiteFinie) this.perdre() }
}
