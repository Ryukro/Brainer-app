// Alvéole — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/alveole/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).
// Partagé par le décor, le tutoriel et la partie (jeu.js) : niveaux, géométrie du cadre, toucher, motifs, règles.
import { hasard, melanger } from '../../app/commun/hasard.js';   // briques communes (REGLES.md §9)
export { hasard };

// ---------- Les 20 niveaux (fiche §5 et §10) ----------
// col × lig : cadre ; forme : 'c' carré, 'h' hexagone ; dens : densité (%) ; t : affichage (s).
// n = arrondi(dens × col × lig). Un seul paramètre change d'un niveau au suivant ; la densité ne baisse jamais.
// 1 à 10 : Niveaux ; 11 à 20 : Essaim (Survie). seuil : 10 grilles justes (le cadre en tire 100 × L par grille).
const TABLE = [
  [4, 4, 'c', 19, 2.0], [4, 4, 'c', 25, 2.0], [4, 4, 'c', 25, 1.8], [5, 5, 'c', 25, 1.8], [5, 5, 'c', 25, 1.7],
  [5, 5, 'h', 25, 1.7], [6, 6, 'h', 25, 1.7], [6, 6, 'h', 25, 1.6], [7, 7, 'h', 25, 1.6], [7, 7, 'h', 25, 1.5],
  [7, 8, 'h', 25, 1.5], [7, 8, 'h', 25, 1.4], [8, 8, 'h', 25, 1.4], [8, 8, 'h', 25, 1.3], [8, 9, 'h', 25, 1.3],
  [8, 9, 'h', 25, 1.2], [8, 9, 'h', 26, 1.2], [8, 9, 'h', 26, 1.1], [8, 9, 'h', 28, 1.1], [8, 9, 'h', 28, 1.0]
];
export const arrondi = x => Math.floor(x + 0.5);   // comme Math.round, identique sous Node et dans la fiche
export const PARAMS = TABLE.map(([col, lig, forme, dens, t], i) =>
  ({ niveau: i + 1, col, lig, forme, dens, t, n: arrondi((dens / 100) * col * lig), seuil: 10 }));
export const NIVEAUX = PARAMS.slice(0, 10);
export const parametres = L => PARAMS[Math.min(20, Math.max(1, L)) - 1];

export const GRILLES = 10;        // grilles par partie en Niveaux
export const MONTEE = 2;          // Essaim : 2 grilles justes font monter d'un niveau
export const NIVEAU_MAX = 20;

// ---------- Géométrie du cadre ----------
// Cadre de col × lig alvéoles dans une largeur W. Carré : rangées alignées ; hexagone (pointe en haut) : quinconce,
// une rangée sur deux décalée d'une demi-alvéole, le cadre fait col + ½ alvéoles de large.
// Renvoie { cases: [{ x, y, r }], l, h, pas } : centres, rayon (carré : demi-côté ; hexagone : rayon du cercle
// circonscrit), taille du cadre et largeur d'une alvéole.
export function geometrie(col, lig, forme, W) {
  const cases = [];
  if (forme === 'c') {
    const s = W / col;
    for (let r = 0; r < lig; r++) for (let q = 0; q < col; q++) cases.push({ x: s * (q + 0.5), y: s * (r + 0.5), r: s / 2 });
    return { cases, l: W, h: s * lig, pas: s };
  }
  const w = W / (col + 0.5), R = w / Math.sqrt(3);
  for (let r = 0; r < lig; r++) for (let q = 0; q < col; q++) cases.push({ x: w * (q + 0.5) + (r % 2 ? w / 2 : 0), y: R + r * 1.5 * R, r: R });
  return { cases, l: W, h: 2 * R + (lig - 1) * 1.5 * R, pas: w };
}

// Hauteur d'un cadre pour une largeur donnée (sans construire les cases) : sert à le faire tenir dans la zone.
export const rapportHauteur = (col, lig, forme) => forme === 'c' ? lig / col : (2 + (lig - 1) * 1.5) / (Math.sqrt(3) * (col + 0.5));
export const largeurPour = (col, lig, forme, lmax, hmax) => Math.min(lmax, hmax / rapportHauteur(col, lig, forme));

// Alvéoles jointives : le toucher va à l'alvéole dont le centre est le plus proche (fiche §3), sans zone morte ;
// au-delà de 1,2 rayon du centre le plus proche, le toucher est hors du cadre (−1).
export function plusProche(cases, x, y) {
  let k = -1, d = Infinity;
  cases.forEach((c, i) => { const e = (c.x - x) ** 2 + (c.y - y) ** 2; if (e < d) { d = e; k = i } });
  return k >= 0 && Math.sqrt(d) <= cases[k].r * 1.2 ? k : -1;
}

// ---------- Motifs ----------
// n alvéoles parmi places, triées ; jamais un motif déjà vu dans la partie (pioche sans remise, REGLES.md §4).
export function tirerMotif(places, n, rnd = Math.random, vus = new Set()) {
  if (n > places) throw new Error(`${n} alvéoles sur ${places} places`);
  for (let essai = 0; essai < 50; essai++) {
    const m = melanger([...Array(places).keys()], rnd).slice(0, n).sort((a, b) => a - b);
    const cle = m.join(',');
    if (!vus.has(cle)) { vus.add(cle); return m }
  }
  throw new Error('plus de motif nouveau');
}

// ---------- Déroulé d'une partie (sans affichage) ----------
// L'affichage appelle grilleSuivante(), puis cocher(i) à chaque toucher, puis valider() quand peutValider.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode;
    this.survie = mode === 'survie';
    this.rnd = rnd;
    this.niveau = this.survie ? 1 : niveau;
    this.atteint = this.niveau;
    this.p = parametres(this.niveau);
    this.vus = new Set();
    this.motif = null;
    this.coches = new Set();
    this.jouees = 0;            // grilles validées
    this.reussies = 0;
    this.justesNiveau = 0;      // Essaim : grilles justes au niveau en cours
    this.serie = 0;
    this.meilleureSerie = 0;
    this.alveolesJustes = 0;    // cochées justes, toutes grilles confondues
    this.alveolesCochees = 0;
    this.plusGrandMotif = 0;    // n le plus haut d'une grille juste
  }

  get finieNiveaux() { return !this.survie && this.jouees >= GRILLES }
  get peutValider() { return !!this.motif && this.coches.size === this.p.n }

  grilleSuivante() {
    this.p = parametres(this.niveau);
    this.motif = tirerMotif(this.p.col * this.p.lig, this.p.n, this.rnd, this.vus);
    this.coches = new Set();
    return this.motif;
  }

  // Coche ou décoche l'alvéole i. Une coche de trop est refusée (fiche §3) : renvoie 'coche' | 'decoche' | 'refus'.
  cocher(i) {
    if (this.coches.has(i)) { this.coches.delete(i); return 'decoche' }
    if (this.coches.size >= this.p.n) return 'refus';
    this.coches.add(i); return 'coche';
  }

  // Valide la grille. Renvoie { ok, justes, fausses, oubliees, niveau, monte } ;
  // niveau : celui de la grille ; monte : Essaim, la grille fait passer au niveau suivant.
  valider() {
    if (!this.peutValider) throw new Error('validation avant la fin de la saisie');
    const dans = new Set(this.motif);
    const justes = [...this.coches].filter(i => dans.has(i)).sort((a, b) => a - b);
    const fausses = [...this.coches].filter(i => !dans.has(i)).sort((a, b) => a - b);
    const oubliees = this.motif.filter(i => !this.coches.has(i));
    const ok = fausses.length === 0, niveau = this.niveau;
    this.jouees++;
    this.alveolesJustes += justes.length; this.alveolesCochees += this.coches.size;
    let monte = false;
    if (ok) {
      this.reussies++; this.serie++; this.meilleureSerie = Math.max(this.meilleureSerie, this.serie);
      this.plusGrandMotif = Math.max(this.plusGrandMotif, this.p.n);
      if (this.survie && ++this.justesNiveau >= MONTEE) {
        this.justesNiveau = 0; monte = true;
        this.niveau++; this.atteint = Math.max(this.atteint, Math.min(this.niveau, NIVEAU_MAX));
      }
    } else this.serie = 0;
    this.motif = null;
    return { ok, justes, fausses, oubliees, niveau, monte };
  }
}
