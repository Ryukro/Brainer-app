// Grêlons — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/grelons/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).

export const GRELES = 10;        // Niveaux : 10 grêles par partie (charge fixe)
export const OBSERVATION = 1;     // glaçons visibles après la chute (s), à tous les niveaux
// Tolérance (fiche §3) : une grêle est ratée à partir de `tolerance(L)` glaçons d'écart (4 aux niveaux 1-6, 3 aux niveaux 7-12,
// 2 aux niveaux 13-18, 1 à partir du niveau 19 : il faut alors le nombre exact). Points : tout si exact, puis en paliers jusqu'à 0.
export const tolerance = L => (L <= 6 ? 4 : L <= 12 ? 3 : L <= 18 ? 2 : 1);
export const PAR_NIVEAU = 3;      // Blizzard : un niveau de plus toutes les 3 grêles
export const VISIBLE_MIN = 3;     // points de contrôle visibles (sur 27) pour qu'un glaçon compte comme visible (piles de 1 ou 2)
export const CHUTE = 0.45;        // durée de la chute d'un glaçon jusqu'à la terrasse (s)
export const DECALAGE = 0.08;     // écart entre deux glaçons d'une même grappe (s)
export const CASSE = 0.5;         // glaçon fêlé posé sur une pile : il casse 0,5 s après (au sol : dès l'impact)
export const ECLAT = 0.5;         // durée des éclats (s) ; la case est libre ensuite
export const FONTE = 1;           // fonte de tous les glaçons après l'observation (s) : la pyramide qui s'affaisse

// ---------- Les niveaux (fiche §5 et §10) ----------
// Un seul barème pour les 10 niveaux et Blizzard ; au-delà du niveau 20, tout reste au palier.
// n : glaçons (moyenne exacte des 10 grêles) : 5, 5, 6, 6, 7, 7, 8, 8, 9, 9 aux niveaux 1 à 10, puis vers 15 au niveau 20, puis 15 ;
// lo–hi : plage (± 30 %, 20 glaçons au plus) ;
// t : durée maximale de la chute, de 3 s (niveau 1) à 2 s (niveau 15) en progression géométrique, puis 2 s ;
// g : côté de la terrasse (4, puis 5) ; h : hauteur max des piles ; gr : taille max d'une grappe ;
// em : glaçons empilés (posés sur un autre, nombre exact) ; haut : au moins une pile à la hauteur max ;
// fs, fp, fa : fêlés au sol, sur une pile, au hasard (pioche équilibrée sol/pile) ; fx : part minimale de fêlés (50 % au niveau 20) ;
// ca : glaçons entièrement cachés (nombre exact) : 1 aux niveaux 8 à 10, puis 2 au plus ; cache : glaçons partiellement cachés possibles.
export const moyenne = L => (L <= 10 ? 4 + Math.ceil(L / 2) : Math.round(9 + 0.6 * (Math.min(L, 20) - 10)));
export const chute = L => +(3 * (2 / 3) ** ((Math.min(L, 15) - 1) / 14)).toFixed(2);
const plage = n => ({ n, lo: Math.max(1, Math.round(n * 0.7)), hi: Math.min(20, Math.round(n * 1.3)) });   // 20 glaçons au plus
const EMPILES = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 8];
const FELES = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, 1], [1, 1, 0], [1, 1, 1]];
export function parametres(L) {
  L = Math.max(1, L);
  const [fs, fp, fa] = FELES[Math.min(L, 10) - 1] ?? [1, 1, 1];
  const h = L <= 2 ? 1 : L <= 6 ? 2 : L <= 10 ? 3 : 4;
  return {
    niveau: L, ...plage(moyenne(L)), g: L <= 4 ? 4 : 5, h, t: chute(L), gr: [1, 2, 2, 3, 3, 3][L - 1] ?? (L <= 11 ? 4 : 5),
    em: EMPILES[Math.min(L, 15) - 1], haut: L >= 7, fs, fp, fa, fe: fs + fp + fa,
    fx: L < 5 ? 0 : Math.min(0.5, (0.5 * (L - 4)) / 16), ca: L < 8 ? 0 : L <= 10 ? 1 : 2,   // cachés plafonnés à 2 (02/12/2026)
    cache: h >= 2, tol: tolerance(L), seuil: GRELES
  };
}
export const NIVEAUX = Array.from({ length: 10 }, (_, i) => parametres(i + 1));
// Fêlés d'une grêle de n glaçons : au moins fs + fp + fa, et au moins fx × n (arrondi) ; le surplus est tiré au hasard.
export const felesDe = (p, n) => Math.max(p.fs + p.fp + p.fa, Math.round(p.fx * n));

// Valeur d'une grêle exacte au niveau L : 1 000 × L ÷ 10.
export const valeur = L => (1000 * L) / GRELES;
export const seuilAu = () => GRELES;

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

export const melanger = (tab, rnd) => {
  for (let i = tab.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tab[i], tab[j]] = [tab[j], tab[i]] }
  return tab;
};

// ---------- Charge : liste fixe de 10 nombres, de lo à hi, de moyenne exactement n (équité, REGLES.md §4) ----------
export function liste({ n, lo, hi }) {
  const v = Array.from({ length: GRELES }, (_, i) => Math.round(lo + ((hi - lo) * i) / (GRELES - 1)));
  let ecart = GRELES * n - v.reduce((s, x) => s + x, 0);
  for (let i = 0; ecart !== 0; i = (i + 1) % GRELES) {   // ajuste par ±1 en partant du milieu
    const k = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9][i], d = Math.sign(ecart);
    if (v[k] + d >= lo && v[k] + d <= hi) { v[k] += d; ecart -= d }
  }
  return v.sort((a, b) => a - b);
}

// ---------- Score (fiche §3) ----------
export const ecart = (reponse, n) => Math.abs(reponse - n) / n;
export function noter(reponse, n, L) {
  const d = Math.abs(reponse - n), tol = tolerance(L);
  return { d, e: ecart(reponse, n), exacte: d === 0, ok: d < tol, perdue: d >= tol, points: Math.round(valeur(L) * Math.max(0, 1 - d / tol)) };
}

// Glaçons empilés réellement possibles pour une grêle de n glaçons : il faut au moins une base, et chaque base n'accueille
// que h − 1 glaçons, partagés avec les fêlés posés sur une pile (e + fp ≤ (m − e)(h − 1), m glaçons non fêlés).
// Une place de marge quand des fêlés vont sur les piles (ils les bloquent 1 s), sauf pour des piles de 2.
// `fp` : fêlés sur pile de cette grêle (fixes + tirés au hasard). Déterministe pour une taille et un tirage donnés.
export function empilables({ h, fe, fp = 0, em }, n) {
  const m = n - fe, marge = fp && h > 2 ? 1 : 0;
  return Math.max(0, Math.min(em, m - 1, Math.floor((m * (h - 1) - fp - marge) / h)));
}

// Glaçons entièrement cachés d'une grêle : au plus un pour 3 glaçons restants et un pour 2 glaçons au sol ; chacun se pose derrière une base d'un glaçon
// (case en diagonale devant lui) qu'un glaçon empilé vient ensuite couvrir.
export function cachables(p, n, em) {
  const m = n - p.fe;   // glaçons non fêlés ; il faut au moins une base au sol de plus que de cachés
  return p.h < 2 ? 0 : Math.max(0, Math.min(p.ca, Math.floor(m / 3), em, Math.floor((m - em) / 2)));
}

// ---------- Visibilité (glaçon = cube unité [i,i+1]×[j,j+1]×[k,k+1], vue isométrique depuis (+1,+1,+1)) ----------
// Un point d'une face visible est caché si le rayon vers l'œil (direction (1,1,1)) traverse un autre glaçon.
const S = [0.2, 0.5, 0.8];
function points(c) {
  const P = [];
  for (const a of S) for (const b of S) {
    P.push([c.i + a, c.j + b, c.k + 1]);     // dessus
    P.push([c.i + 1, c.j + a, c.k + b]);     // face +i
    P.push([c.i + a, c.j + 1, c.k + b]);     // face +j
  }
  return P;
}
function coupe(p, c) {
  let a = 1e-6, b = Infinity;
  for (const [o, x] of [[c.i, p[0]], [c.j, p[1]], [c.k, p[2]]]) { a = Math.max(a, o - x); b = Math.min(b, o + 1 - x) }
  return a < b - 1e-9;
}
export function visibles(c, cubes) {
  const proches = cubes.filter(d => d !== c && d.i + d.j + d.k >= c.i + c.j + c.k && Math.abs((d.i - d.k) - (c.i - c.k)) <= 1.5 && Math.abs((d.j - d.k) - (c.j - c.k)) <= 1.5);
  return points(c).filter(p => !proches.some(d => coupe(p, d))).length;
}

// ---------- Tirage d'une grêle (fiche §3) ----------
// Grappes de 1 à gr glaçons sur des cases voisines, posées sur les piles (hauteur ≤ h), aucun glaçon (presque) caché.
// Instants des grappes : double compte-gouttes (60 % régulier, 40 % aléatoire, réserve de multiplicateurs de moyenne 1).
const RESERVE = [0.2, 0.6, 1, 1.4, 1.8];
// Priorités quand tout ne tient pas sur la terrasse (fiche §3) : les fêlés d'abord, puis les glaçons empilés, puis les cachés ;
// on retire d'abord un caché, puis un glaçon empilé (rare : `ecart` dans le résultat le signale au journal).
export function grele(p, n, rnd = Math.random) {
  const em0 = empilables(p, n), ca0 = cachables(p, n, em0);
  for (let em = em0; em >= 0; em--) for (let ca = Math.min(ca0, cachables(p, n, em)); ca >= 0; ca--) {
    for (let essai = 0; essai < 60; essai++) {
      const r = tirer(p, n, rnd, em, ca);
      if (r) return em === em0 && ca === ca0 ? r : { ...r, ecart: { em: em0 - em, ca: ca0 - ca } };
    }
  }
  throw new Error(`grêle impossible : niveau ${p.niveau}, ${n} glaçons`);
}

function tirer(p, n, rnd, em, ca) {
  const { g, h, t, gr, fe, fp = 0, cache } = p;
  const tailles = [];
  for (let reste = n; reste > 0;) { const k = Math.min(reste, 1 + Math.floor(rnd() * gr)); tailles.push(k); reste -= k }
  const reserve = melanger(Array.from({ length: Math.ceil(tailles.length / RESERVE.length) * RESERVE.length }, (_, i) => RESERVE[i % RESERVE.length]), rnd);
  const ecarts = tailles.map((_, e) => 0.6 + 0.4 * reserve[e]);
  const total = ecarts.reduce((s, x) => s + x, 0), utile = t - (gr - 1) * DECALAGE;   // la dernière grappe finit avant t
  const piles = Array.from({ length: g * g }, () => []);   // glaçons de chaque case, du bas vers le haut
  // rangs d'arrivée des glaçons fêlés (au sol, sur pile) et des glaçons empilés, tirés de sorte qu'une place libre
  // sur une pile existe toujours à l'arrivée d'un glaçon empilé ou d'un fêlé sur pile
  let feles = null, surPile = null, empiles = null, caches = null;
  for (let essai = 0; essai < 300 && !empiles; essai++) {
    const f = melanger([...Array(n).keys()], rnd).slice(0, fe), fpile = new Set(f.filter(r => r > 0).slice(0, fp));
    if (fpile.size < fp) continue;
    const fs = new Set(f), autres = [...Array(n).keys()].filter(r => !fs.has(r));
    const choix = new Set(melanger(autres.slice(1), rnd).slice(0, em));
    const sols = autres.filter(r => !choix.has(r)), cach = new Set(melanger(sols.slice(1), rnd).slice(0, ca));
    // places sur les piles ; un caché demande un glaçon au sol déjà posé (devant lui en diagonale)
    let places = 0, sol = 0, ok = true;
    for (let r = 0; r < n && ok; r++) {
      if (choix.has(r) || fpile.has(r)) { if (places-- <= 0) ok = false }
      else if (cach.has(r)) { if (!sol) ok = false; places += h - 1 }
      else if (!fs.has(r)) { places += h - 1; sol++ }
    }
    if (ok) { feles = fs; surPile = fpile; empiles = choix; caches = cach }
  }
  if (!empiles) return null;
  const tour = { case: -1, viser: p.haut && em - ca >= h - 1 };   // la première pile montée jusqu'à la hauteur max
  const attente = [];   // glaçons cachés posés, en attente du glaçon empilé qui les couvrira (case devant eux)
  const devant = c => (c.i + 1) * g + c.j + 1;
  // 1. les grappes : instant, case tirée et cases voisines (la case tirée d'abord, puis tout le reste en secours)
  const evts = [];
  let cumul = 0;
  for (let e = 0; e < tailles.length; e++) {
    cumul += ecarts[e];
    const instant = +(utile * (cumul - ecarts[e] / 2) / total).toFixed(3);
    const ci = Math.floor(rnd() * g), cj = Math.floor(rnd() * g);
    const voisines = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < g && j < g) voisines.push([i, j]) }
    melanger(voisines, rnd);
    voisines.sort((a, b) => (a[0] === ci && a[1] === cj ? -1 : 0) - (b[0] === ci && b[1] === cj ? -1 : 0));
    evts.push({ instant, taille: tailles[e], cases: [...voisines, ...melanger(Array.from({ length: g * g }, (_, q) => [Math.floor(q / g), q % g]), rnd)], posees: [] });
  }
  // 2. les glaçons, posés dans l'ordre où ils arrivent (deux grappes proches peuvent se chevaucher)
  const arrivees = evts.flatMap((ev, e) => Array.from({ length: ev.taille }, (_, q) => ({ e, tc: +(ev.instant + q * DECALAGE).toFixed(3) })))
    .sort((a, b) => a.tc - b.tc || a.e - b.e);
  const cubes = [];
  for (const [rang, { e, tc }] of arrivees.entries()) {
    const ev = evts[e], pose = tc + CHUTE, fele = feles.has(rang), enHaut = surPile.has(rang), empile = empiles.has(rang) || enHaut;
    const cible = empiles.has(rang) && attente.length ? devant(attente[0]) : -1;   // couvrir d'abord un caché
    const enTour = empiles.has(rang) && cible < 0 && tour.viser && (tour.case < 0 || piles[tour.case].length < h);
    const cachee = caches.has(rang);
    let place = null;
    for (const [i, j] of ev.cases) {   // cases voisines d'abord, puis toute la terrasse
      if (!empile && ev.posees.some(c => c.i === i && c.j === j)) continue;   // une grappe s'étale, sauf pour empiler
      const pile = piles[i * g + j].filter(c => !(c.fin <= pose));   // glaçons cassés avant l'arrivée : partis
      if (pile.length >= h || pile.some(c => c.fin)) continue;      // pile pleine, ou glaçon fêlé pas encore cassé
      if (empile ? !pile.length || pile[pile.length - 1].t >= tc - 0.05 : pile.length) continue;   // empilé : sur une pile déjà posée ; sinon à même la terrasse
      if (cible >= 0 && i * g + j !== cible) continue;
      if (enTour && tour.case >= 0 && i * g + j !== tour.case) continue;   // monter la tour d'abord
      if (enTour && tour.case < 0 && i > 0 && j > 0) continue;   // la tour au fond de la terrasse : rien derrière elle à cacher
      if (!cachee && cible < 0 && attente.some(a => devant(a) === i * g + j)) continue;   // case réservée pour couvrir un caché
      if (cachee) {   // un caché se pose derrière une pile (case en diagonale devant lui) : haute de 2, elle le cache aussitôt ;
        // d'un seul glaçon, elle recevra un glaçon empilé qui le couvrira
        if (i >= g - 1 || j >= g - 1) continue;
        const av = piles[devant({ i, j })].filter(c => !(c.fin <= pose));
        if (!av.length || av.some(c => c.fin) || av[av.length - 1].t >= tc - 0.05 || attente.some(a => devant(a) === devant({ i, j }))) continue;
        if (av.length === 1 && tour.case === devant({ i, j })) continue;
      }
      if (enHaut && tour.viser && i * g + j === tour.case && piles[tour.case].length < h) continue;   // un fêlé ne bloque pas la tour
      const c = { i, j, k: pile.length, t: tc };
      if (fele) { c.fele = true; c.sol = !enHaut; c.casse = +(pose + (enHaut ? CASSE : 0)).toFixed(3); c.fin = +(c.casse + ECLAT).toFixed(3) }   // au sol : dès l'impact
      cubes.push(c);
      if (cachee) c.cache = true;
      if (!c.fin) {   // parmi les glaçons qui restent : pas plus de cachés que voulu (piles de 1 : tous bien visibles)
        const restent = cubes.filter(d => !d.fin);
        const touches = restent.filter(d => Math.abs((d.i - d.k) - (c.i - c.k)) <= 1.5 && Math.abs((d.j - d.k) - (c.j - c.k)) <= 1.5);
        if (!cache ? !touches.every(d => visibles(d, restent) >= VISIBLE_MIN)
          : restent.filter(d => visibles(d, restent) === 0).length > ca) { cubes.pop(); continue }   // jamais plus de cachés que voulu
      }
      piles[i * g + j] = [...pile, c]; ev.posees.push(c); place = c;
      if (enTour && tour.case < 0) tour.case = i * g + j;
      if (cachee && piles[devant(c)].filter(d => !d.fin).length < 2) attente.push(c);
      for (let q = attente.length - 1; q >= 0; q--) if (piles[devant(attente[q])].filter(d => !d.fin).length >= 2) attente.splice(q, 1);
      break;
    }
    if (!place) return null;
  }
  const grappes = evts.map(ev => ({ t: ev.instant, n: ev.posees.length }));
  const restent = cubes.filter(c => !c.fin);
  if (attente.length || restent.filter(c => visibles(c, restent) === 0).length !== ca) return null;   // cachés : nombre exact
  return { n, cubes, grappes, feles: fe, felesPile: fp, empiles: em, caches: ca, hauteur: Math.max(0, ...restent.map(c => c.k + 1)), fin: Math.max(...cubes.map(c => c.t)) + CHUTE };
}

// ---------- Une partie ----------
// mode 'niveaux' : 10 grêles au niveau choisi ; 'survie' (Blizzard) : départ au niveau 1, +1 toutes les 3 grêles.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.survie = mode === 'survie'; this.rnd = rnd;
    this.niveau = this.survie ? 1 : niveau;
    this.faites = 0; this.score = 0; this.serie = 0; this.exactes = 0; this.ecarts = [];
    this.pioche = []; this.piocheDe = 0;
    this.sortes = [];   // pioche équilibrée des fêlés au hasard : 5 « sol » et 5 « pile » mélangés, renouvelée une fois vide
  }
  sorte() {
    if (!this.sortes.length) this.sortes = melanger(Array.from({ length: 10 }, (_, i) => (i < 5 ? 'sol' : 'pile')), this.rnd);
    return this.sortes.pop();
  }
  get p() { return parametres(this.niveau) }
  get finie() { return !this.survie && this.faites >= GRELES }
  suivante() {
    if (this.piocheDe !== this.niveau || !this.pioche.length) { this.pioche = melanger(liste(this.p), this.rnd); this.piocheDe = this.niveau }
    const n = this.pioche.pop(), p = this.p;
    const fe = felesDe(p, n), tires = Array.from({ length: fe - p.fs - p.fp }, () => this.sorte());
    let fp = p.fp + tires.filter(x => x === 'pile').length;
    for (;;) {   // si les piles ne peuvent pas porter tous les fêlés, un fêlé passe au sol et son jeton « pile » retourne dans la pioche
      try { this.courante = { niveau: this.niveau, ...grele({ ...p, fe, fp }, n, this.rnd) }; break }
      catch (e) { if (fp <= p.fp) throw e; fp--; this.sortes.unshift('pile') }
    }
    return this.courante;
  }
  repondre(reponse) {
    const a = this.courante, r = noter(reponse, a.n, a.niveau);
    this.faites++; this.score += r.points; this.ecarts.push(r.d);   // écarts en glaçons
    if (r.exacte) this.exactes++;
    this.serie = r.ok ? this.serie + 1 : 0;
    let monte = false;
    if (this.survie && this.faites % PAR_NIVEAU === 0) { this.niveau++; monte = true }
    return { ...r, n: a.n, niveau: a.niveau, monte };
  }
  get ecartMoyen() { return this.ecarts.length ? this.ecarts.reduce((s, x) => s + x, 0) / this.ecarts.length : 0 }
}
