// Katana — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/katana/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).
// Niveaux, volées et calendrier des lancers, trajectoires, coupe d'un geste, score de Niveaux, montée de Mille coupes.
import { hasard, melanger, pioche } from '../../app/commun/hasard.js';   // briques communes (REGLES.md §9)
export { hasard };

// ---------- Les 20 niveaux (fiche §5 et §10) ----------
// fruits, bombes : lancés en 2 min ; volee : objets par volée au plus ; vol : temps de vol (s) ; inter : % de volées à bombes intercalées (dès le niveau 7).
// 1 à 10 : Niveaux ; 11 à 20 : paliers de Mille coupes. Recalibré le 20/12/2026 (0.2.0, parties de Ryukro : 99 % jusqu'au niveau 12) :
// la charge de l'ancien niveau 12 arrive au niveau 8 ; limite humaine au palier 18, paliers 19 et 20 hors de portée.
export const FRUITS = [30, 40, 50, 60, 75, 90, 110, 130, 145, 160, 168, 175, 182, 190, 197, 205, 212, 220, 300, 400];
export const BOMBES = [0, 2, 4, 6, 10, 14, 20, 26, 30, 34, 36, 38, 40, 42, 44, 46, 48, 50, 80, 110];
export const VOLEE = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 8, 8];
export const VOL = [3, 2.8, 2.6, 2.45, 2.3, 2.15, 2, 1.9, 1.8, 1.7, 1.66, 1.62, 1.58, 1.55, 1.52, 1.5, 1.47, 1.45, 1, 0.8];
export const INTER = [0, 0, 0, 0, 0, 0, 10, 20, 30, 40, 45, 50, 55, 60, 65, 70, 75, 80, 100, 100];
export const arrondi = x => Math.floor(x + 0.5);
export const PARAMS = FRUITS.map((fruits, i) => ({ niveau: i + 1, fruits, bombes: BOMBES[i], volee: VOLEE[i], vol: VOL[i], inter: INTER[i], seuil: fruits }));
export const NIVEAUX = PARAMS.slice(0, 10);   // seuil de référence : tous les fruits du niveau (partie parfaite)
export const parametres = L => PARAMS[Math.min(20, Math.max(1, L)) - 1];
export const DUREE = 120, NIVEAU_MAX = 20, SAUT_MAX = 8;
// Mille coupes : fruits tranchés pour franchir le palier L (≈ 40 s)
export const MONTEE = L => arrondi(parametres(L).fruits / 3);
// Montée rapide (REGLES.md §3) : un palier franchi sans vie perdue fait sauter le suivant, tant que l'arrivée ne dépasse pas 8
export const suivant = (L, sansErreur) => L + (sansErreur && L + 2 <= SAUT_MAX ? 2 : 1);

// ---------- Volées et calendrier (fiche §3) ----------
// Nombre exact de fruits ('f') et de bombes ('b') du niveau ; tailles de volée tirées à la pioche de 1 à volee ;
// au moins un fruit par volée ; une part inter des volées (≥ 1 bombe et ≥ 2 fruits) lancées en ligne, bombes intercalées.
export function volees(L, rnd = Math.random) {
  const p = parametres(L), tirer = pioche(Array.from({ length: p.volee }, (_, i) => i + 1), { rnd });
  const objets = melanger([...Array(p.fruits).fill('f'), ...Array(p.bombes).fill('b')], rnd), V = [];
  for (let k = 0; k < objets.length;) { const t = Math.min(objets.length - k, tirer()); V.push(objets.slice(k, k + t)); k += t }
  for (const vo of V) if (!vo.includes('f')) {   // volée sans fruit : échange une bombe contre un fruit d'une volée qui en a au moins deux
    const autre = V.find(w => w.filter(x => x === 'f').length >= 2); if (!autre) continue;
    autre[autre.indexOf('f')] = 'b'; vo[0] = 'f';
  }
  return V.map(objs => {
    const piege = objs.includes('b') && objs.filter(x => x === 'f').length >= 2 && rnd() * 100 < p.inter;
    return { objs: piege ? intercaler(objs) : objs, piege };
  });
}
// fruit, bombe, fruit… de gauche à droite (les bombes en trop à la fin)
export function intercaler(objs) {
  const f = objs.filter(x => x === 'f'), b = objs.filter(x => x === 'b'), r = [];
  while (f.length) { r.push(f.pop()); if (b.length && f.length) r.push(b.pop()) }
  return r.concat(b);
}
// Volées réparties de debut à (debut + 2 min − temps de vol), écart régulier ± 15 % ; une volée part toujours après le sommet de la précédente
export function calendrier(L, rnd = Math.random, debut = 1) {
  const p = parametres(L), V = volees(L, rnd), fin = DUREE - p.vol - 0.3, pas = Math.max(p.vol / 2, (fin - 1) / Math.max(1, V.length - 1));
  return V.map((v, i) => ({ t: debut + Math.min(fin - 1, i * pas + (i ? (rnd() - 0.5) * 0.3 * pas : 0)), ...v }));
}

// ---------- Trajectoires (fiche §3) ----------
export const SORTES = ['pasteque', 'orange', 'pomme', 'citron', 'banane'];
export const TAILLE = { pasteque: 1.3, orange: 1, pomme: 1, citron: 0.88, banane: 0.95, bombe: 0.95 };
export const rayonBase = l => Math.max(24, Math.min(34, l * 0.075));
// Objet lancé du bas (sous l'écran) en arc, de durée T : il ressort sous l'écran au bout de T. ligne : { k, n, sommet } pour une volée intercalée.
export function lancer(sorte, L, l, h, rnd = Math.random, ligne = null) {
  const r = rayonBase(l) * TAILLE[sorte], T = parametres(L).vol;
  const xa = ligne ? l * (0.1 + 0.8 * (ligne.k + 0.5) / ligne.n) : null;
  const x0 = ligne ? xa + (rnd() - 0.5) * l * 0.08 : l * (0.14 + rnd() * 0.72);
  const xs = ligne ? xa : Math.min(l * 0.9, Math.max(l * 0.1, x0 + (rnd() - 0.5) * l * 0.35)), x1 = 2 * xs - x0;
  const sommet = ligne ? ligne.sommet : h * (0.16 + rnd() * 0.2), H = h + r - sommet, g = 8 * H / (T * T);
  return { sorte, r, x: x0, y: h + r, vx: (x1 - x0) / T, vy: -4 * H / T, g, ang: rnd() * 6.28, va: (rnd() - 0.5) * 5, coupe: false, sorti: false };
}
// Intégration exacte sous gravité constante : la trajectoire ne dépend pas de la cadence d'images
export function avancer(o, dt) { o.x += o.vx * dt; o.y += o.vy * dt + 0.5 * o.g * dt * dt; o.vy += o.g * dt; o.ang += o.va * dt }
// Sorti par le bas sans avoir été coupé (il redescend)
export const sorti = (o, h) => !o.coupe && o.vy > 0 && o.y > h + o.r;

// ---------- Coupe ----------
export function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
// Le segment du geste (a → b) touche-t-il l'objet ? (95 % du rayon : fiche §3)
export const touche = (o, ax, ay, bx, by) => !o.coupe && distSeg(o.x, o.y, ax, ay, bx, by) < o.r * 0.95;

// ---------- Score de Niveaux (fiche §4) ----------
// Chaque fruit vaut 1 000 × L ÷ fruits ; une bombe tranchée retire la valeur d'un fruit ; score entre 0 et 1 000 × L.
export class Score {
  constructor(L) { this.L = L; this.v = 1000 * L / parametres(L).fruits; this.brut = 0 }
  fruit() { this.brut += this.v; return this.score }
  bombe() { this.brut -= this.v; return this.score }
  get score() { return Math.max(0, Math.min(1000 * this.L, arrondi(this.brut))) }
}
