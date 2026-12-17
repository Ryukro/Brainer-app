// Aqueduc — cœur du jeu (logique pure, sans affichage, testable sous Node) : niveaux, génération d'un réseau, écoulement
// de l'eau, déroulé d'une partie. Spec : jeux/aqueduc/fiche.md.
// Dalle = masque d'ouvertures : N = 1, E = 2, S = 4, O = 8 (droite 5, coude 3, T 7). Un pont (deux canaux qui se croisent
// sans se mêler) a le masque 15 et ne tourne pas ; la source et les bassins sont des dalles fixes à une seule ouverture.
import { hasard, entier, melanger } from '../../app/commun/hasard.js';

export const N = 1, E = 2, S = 4, O = 8, DROITE = 5, COUDE = 3, TE = 7, PONT = 15;
export const tourner = (m, q = 1) => { for (let i = 0; i < (q & 3); i++) m = ((m << 1) | (m >> 3)) & 15; return m };

// Les 20 niveaux (fiche §5, provisoires) :
// c × r grille ; b bassins (un seul réseau ramifié depuis la source) ; d dalles du réseau (sans source, bassins ni ponts) ;
// libre : source et bassins n'importe où (sinon sur le bord) ; l part de T parmi les leurres (%) ;
// piege part des leurres orientés pour prolonger un canal voisin (%) ; ponts : croisements du réseau avec lui-même ;
// cachee : l'eau ne se montre qu'une fois tous les bassins remplis ; croix : leurres ouverts sur 4 côtés (nombre) ;
// pl : ponts leurres, hors du réseau (nombre) ; cx : croix nécessaire dans le réseau (0 ou 1) ;
// fausse : une fausse solution avec fuite existe (raccourci par un T leurre), pour apprendre la règle (niveaux 1 à 5) ; k réseaux d'une partie Niveaux ; crue (s, Survie).
// Toutes les dalles du réseau partent déréglées : TOURS × d quarts de tour au total, exacts (équité, REGLES.md §4).
export const TOURS = 1.7;
const T = (c, r, b, d, libre, l, piege, ponts, cachee, crue, croix = 0, pl = 0, cx = 0) => ({ c, r, b, d, libre, l, piege, ponts, cachee, k: 5, seuil: 5, crue, croix, pl, cx, fausse: false });
// Dalles des niveaux 1 à 10 calées (17/12/2026) sur une partie parfaite d'un bon joueur de 50 s au niveau 1 à 120 s au niveau 10,
// plus dure en bas, plus douce de 8 à 10 (modèle de temps estimé : gestes à 2,5 touchers/s + lecture ; à vérifier en vraies parties).
// Crue (Survie) : 2 fois le temps estimé d'un bon joueur jusqu'au 10 (30 s au moins) ; du 11 au 20, de 1,8 fois à 1,05 fois
// ce temps (limite humaine au 20), 60 s au plus.
// Rythme (décision du 17/12/2026) : la grille change aux niveaux impairs (3, 5, 7…), les bassins, le placement et les ponts
// aux niveaux pairs ; leurres et crue montent à chaque niveau. Eau visible jusqu'au niveau 4. Grille au plus 7 × 9 dès le 13 :
// au 17, une croix nécessaire dans le réseau ; du 18 au 20, un leurre spécial de plus par niveau (croix, pont leurre, croix).
export const NIVEAUX = [
  T(5, 5, 1, 8, false, 0, 0, 0, false, 30),   T(5, 5, 1, 9, false, 20, 20, 0, false, 30),   // 2 : —
  T(5, 6, 1, 11, false, 30, 30, 0, false, 30), T(5, 6, 2, 12, false, 30, 40, 0, false, 32), // 3 : grille ; 4 : 2 bassins
  T(6, 6, 2, 10, false, 35, 50, 0, true, 36), T(6, 6, 2, 11, true, 40, 60, 0, true, 39),    // 5 : grille, eau cachée ; 6 : placement libre
  T(6, 7, 2, 12, true, 40, 60, 0, true, 42),  T(6, 7, 2, 11, true, 45, 70, 1, true, 44),    // 7 : grille ; 8 : 1 pont
  T(7, 7, 2, 11, true, 45, 80, 1, true, 46),  T(7, 7, 3, 11, true, 50, 80, 1, true, 48),    // 9 : grille ; 10 : 3 bassins
  T(7, 8, 3, 12, true, 50, 80, 1, true, 47),  T(7, 8, 3, 13, true, 55, 85, 2, true, 53),    // 11 : grille ; 12 : 2 ponts
  T(7, 9, 3, 14, true, 55, 85, 2, true, 54),  T(7, 9, 4, 15, true, 55, 90, 2, true, 58),    // 13 : grille 7 × 9 ; 14 : 4 bassins
  T(7, 9, 4, 16, true, 60, 90, 2, true, 57),  T(7, 9, 4, 17, true, 60, 90, 3, true, 60),    // 15 : — ; 16 : 3 ponts
  T(7, 9, 4, 18, true, 60, 95, 3, true, 60, 0, 0, 1), T(7, 9, 4, 19, true, 65, 95, 3, true, 59, 1, 0, 1),   // 17 : croix nécessaire ; 18 : +1 croix leurre
  T(7, 9, 4, 20, true, 65, 100, 3, true, 57, 1, 1, 1), T(7, 9, 4, 21, true, 65, 100, 3, true, 55, 2, 1, 1)  // 19 : +1 pont leurre ; 20 : +1 croix leurre
];
for (let L = 0; L < 5; L++) NIVEAUX[L].fausse = true;   // décision du 17/12/2026

// Temps estimé d'un bon joueur pour un réseau (s) : gestes à 2,5 touchers/s + lecture 0,6 s par dalle (× 1,6 eau cachée,
// + 15 % par bassin en plus) + 3 s par pont. Modèle de calage, à remplacer par de vrais temps mesurés.
export const tempsEstime = n => Math.round(TOURS * n.d) / 2.5 + 0.6 * n.d * (n.cachee ? 1.6 : 1) * (1 + 0.15 * (n.b - 1)) + 3 * n.ponts;

const DIRS = [[N, 0, -1], [E, 1, 0], [S, 0, 1], [O, -1, 0]], OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };
const VERTICAL = N | S, HORIZONTAL = E | O;

// Un réseau du niveau L : { c, r, masques[], solution[], fixe[] (null, 'source', 'bassin'), pont[] (bool), source, bassins[], min,
// fausse (masques de la fausse solution avec fuite, ou null) }.
// min : quarts de tour pour relier en suivant la solution. Même graine, même réseau.
export function generer(L, graine, niveaux = NIVEAUX) {
  const n = niveaux[L - 1], rnd = hasard(graine), nb = n.c * n.r;
  const xy = i => [i % n.c, Math.floor(i / n.c)];
  const bord = i => { const [x, y] = xy(i); return x === 0 || y === 0 || x === n.c - 1 || y === n.r - 1 };
  const voisin = (i, dx, dy) => { const [x, y] = xy(i), q = x + dx, r = y + dy; return q >= 0 && r >= 0 && q < n.c && r < n.r ? r * n.c + q : -1 };
  const placeOk = i => n.libre || bord(i);
  // longueur de chaque segment : le tronc (source → 1er bassin) prend la moitié des dalles, les branches se partagent le reste
  const reste = Math.floor(n.d / 2);
  const parts = n.b === 1 ? [n.d] : [n.d - reste, ...Array.from({ length: n.b - 1 }, (_, k) => Math.floor(reste / (n.b - 1)) + (k < reste % (n.b - 1) ? 1 : 0))];

  for (let essai = 0; essai < 600; essai++) {
    const base = new Array(nb).fill(0), fixe = new Array(nb).fill(null), pont = new Array(nb).fill(false), bassins = [];
    let ponts = n.ponts;
    const source = melanger(Array.from({ length: nb }, (_, i) => i).filter(placeOk), rnd)[0];
    fixe[source] = 'source';
    const occupe = i => base[i] || fixe[i] || pont[i];
    // Un segment depuis « depart » (déjà dans le réseau) : `len` dalles sur des cases libres, puis un bassin.
    // Il peut enjamber une droite du réseau à angle droit (pont) tant qu'il en reste. Renvoie la direction de sortie de depart.
    const segment = (depart, len) => {
      const chemin = []; let pas = 0;   // un pont transforme une droite du réseau : le segment rallonge d'autant (d reste exact)
      const dfs = i => {
        if (++pas > 6000) return 0;
        if (chemin.length === len) {
          for (const [b, dx, dy] of melanger([...DIRS], rnd)) { const j = voisin(i, dx, dy);
            if (j >= 0 && !occupe(j) && placeOk(j)) { fixe[j] = 'bassin'; base[j] = OPP[b]; bassins.push(j); return b } }
          return 0;
        }
        // les ponts d'abord, tant qu'il en reste : enjamber une droite du réseau à angle droit et ressortir en face
        const pas1 = melanger([...DIRS], rnd), essais = [...pas1.map(d => [d, true]), ...pas1.map(d => [d, false])];
        for (const [[b, dx, dy], parPont] of essais) {
          const j = voisin(i, dx, dy); if (j < 0) continue;
          if (!parPont && !occupe(j)) {
            chemin.push(j); base[j] = OPP[b];
            const sortie = dfs(j);
            if (sortie) { base[j] |= sortie; return b }
            chemin.pop(); base[j] = 0;
          } else if (parPont && ponts > 0 && !fixe[j] && !pont[j] && base[j] === (b & VERTICAL ? HORIZONTAL : VERTICAL)) {
            const k = voisin(j, dx, dy);
            if (k < 0 || occupe(k)) continue;
            pont[j] = true; ponts--; len++; chemin.push(k); base[k] = OPP[b];
            const sortie = dfs(k);
            if (sortie) { base[k] |= sortie; return b }
            chemin.pop(); base[k] = 0; pont[j] = false; ponts++; len--;
          }
        }
        return 0;
      };
      return dfs(depart);
    };
    let ok = true;
    for (let s = 0; s < parts.length && ok; s++) {
      if (s === 0) { const b = segment(source, parts[0]); if (b) base[source] = b; else ok = false; continue }
      // une branche part d'une dalle du réseau à 2 ouvertures, qui devient un T ; pour la croix nécessaire (dernière branche,
      // si n.cx), elle part d'un T, qui devient une croix : elle ne tourne plus, la branche prend une dalle de plus (d exact)
      const enCroix = n.cx && s === parts.length - 1;
      const points = melanger(base.map((m, i) => !fixe[i] && !pont[i] && (enCroix ? [7, 11, 13, 14] : [3, 5, 6, 9, 10, 12]).includes(m) ? i : -1).filter(i => i >= 0), rnd);
      ok = false;
      for (const p of points.slice(0, 20)) {
        const avant = base[p], b = segment(p, parts[s] + (enCroix ? 1 : 0));
        if (b) { base[p] = avant | b; ok = true; break }
      }
    }
    if (!ok || bassins.length !== n.b || ponts !== 0) continue;
    pont.forEach((p, i) => { if (p) base[i] = PONT });

    // Leurres : T, droite ou coude ; une part orientée pour prolonger le plus de canaux voisins (faux embranchements).
    const solution = base.map(m => m || (rnd() * 100 < n.l ? TE : rnd() < 0.5 ? DROITE : COUDE));
    // Leurres spéciaux, en nombre exact : croix (ouvertes sur 4 côtés) et ponts leurres (hors du réseau, ne tournent pas)
    const speciaux = melanger(base.map((m, i) => m ? -1 : i).filter(i => i >= 0), rnd).slice(0, n.croix + n.pl);
    if (speciaux.length < n.croix + n.pl) continue;
    speciaux.forEach((i, j) => { base[i] = j < n.croix ? -1 : -2; solution[i] = PONT; if (j >= n.croix) pont[i] = true });
    for (const i of melanger(base.map((m, i) => m ? -1 : i).filter(i => i >= 0), rnd)) {
      if (rnd() * 100 >= n.piege) { solution[i] = tourner(solution[i], entier(4, rnd)); continue }
      let mieux = [], score = -1;
      for (let q = 0; q < 4; q++) {
        const m = tourner(solution[i], q); let lien = 0;
        for (const [b, dx, dy] of DIRS) { const j = voisin(i, dx, dy); if ((m & b) && j >= 0 && (solution[j] & OPP[b])) lien++ }
        if (lien > score) { score = lien; mieux = [q] } else if (lien === score) mieux.push(q);
      }
      solution[i] = tourner(solution[i], mieux[entier(mieux.length, rnd)]);
    }
    // Fausse solution (niveaux 1 à 5) : deux coudes P1 et P2 du tronc tournent de l'autre côté, et un détour par des leurres
    // (formes choisies ici) les relie ; une dalle du détour est un T. L'eau atteint alors tous les bassins, mais la 3e branche
    // du T fuit : le réseau n'est pas relié. Le joueur apprend qu'une fuite ne compte pas.
    let fausse = null;
    if (n.fausse) {
      const parent = new Map([[source, -1]]), file = [source];   // tronc : chemin de la source au 1er bassin
      while (file.length) { const i = file.shift(); for (const [b, dx, dy] of DIRS) { const j = voisin(i, dx, dy);
        if (j >= 0 && (solution[i] & b) && (solution[j] & OPP[b]) && !parent.has(j) && !pont[j]) { parent.set(j, i); file.push(j) } } }
      const degre = m => [1, 2, 4, 8].reduce((t, b) => t + (m & b ? 1 : 0), 0);
      for (const cible of melanger([...bassins], rnd)) {   // chemin de la source à un bassin ; le détour ne saute aucune branche
      const tronc = []; for (let i = cible; i >= 0; i = parent.get(i)) tronc.unshift(i);
      const dir = (a, b) => DIRS.find(([, dx, dy]) => voisin(a, dx, dy) === b)[0], pas = (i, d) => { const [, dx, dy] = DIRS.find(([b]) => b === d); return voisin(i, dx, dy) };
      const coude = m => [3, 6, 12, 9].includes(m), libre = i => i >= 0 && !base[i];
      const ks = melanger(tronc.map((i, k) => k).filter(k => k > 0 && k < tronc.length - 1 && coude(solution[tronc[k]]) && !fixe[tronc[k]]), rnd);
      for (const k1 of ks) { for (const k2 of ks) {
        if (k2 <= k1 || fausse || tronc.slice(k1 + 1, k2).some(i => degre(solution[i]) !== 2 || pont[i])) continue;
        const p1 = tronc[k1], p2 = tronc[k2], dp = dir(p1, tronc[k1 - 1]), da = OPP[dir(p1, tronc[k1 + 1])];
        const dq = dir(p2, tronc[k2 - 1]), dm = dir(p2, tronc[k2 + 1]), db = OPP[dq];
        const A = pas(p1, da), B = pas(p2, db);
        if (!libre(A) || !libre(B)) continue;
        const prec = new Map([[A, -1]]), f = [A];   // plus court détour de A à B par des leurres
        while (f.length && !prec.has(B)) { const i = f.shift(); for (const [, dx, dy] of DIRS) { const j = voisin(i, dx, dy); if (libre(j) && !prec.has(j)) { prec.set(j, i); f.push(j) } } }
        if (!prec.has(B)) continue;
        const det = []; for (let i = B; i >= 0; i = prec.get(i)) det.unshift(i);
        const alt = solution.slice(); alt[p1] = dp | da; alt[p2] = db | dm;
        det.forEach((i, j) => { alt[i] = dir(i, j ? det[j - 1] : p1) | dir(i, j < det.length - 1 ? det[j + 1] : p2) });
        // un T : la dalle du détour qui a un côté libre de plus (vers un leurre ou le bord) l'ouvre et fuit
        for (const t of melanger([...det], rnd)) {
          const ferme = DIRS.map(([b]) => b).filter(b => !(alt[t] & b) && (pas(t, b) < 0 || !det.includes(pas(t, b))));
          if (alt[t] === DROITE || alt[t] === 10 || coude(alt[t])) for (const b of ferme) {
            const essai = alt.slice(); essai[t] = alt[t] | b;
            const e = couler({ c: n.c, r: n.r, masques: essai, fixe, pont, source, bassins });
            if (e.pleins.every(Boolean) && e.fuites.length) { fausse = essai; break }
          }
          if (fausse) break;
        }
        if (fausse) det.forEach(i => { solution[i] = tourner(fausse[i], entier(4, rnd)) });   // les leurres du détour, de travers
      } if (fausse) break }
      if (fausse) break }
      if (!fausse) continue;
    }
    // Dérèglement : chaque dalle du réseau part fausse (une droite : 1 quart de tour ; un coude ou un T : 1 à 3),
    // TOURS × d quarts de tour au total, exacts.
    const reseau = melanger(base.map((m, i) => m > 0 && !fixe[i] && !pont[i] ? i : -1).filter(i => i >= 0), rnd);
    const droite = i => base[i] === DROITE || base[i] === 10, ecart = new Map(reseau.map(i => [i, 1]));
    const min = Math.round(TOURS * n.d), place = reseau.filter(i => !droite(i)).length * 2;
    if (reseau.length + place < min) continue;
    for (let t = reseau.length; t < min;) { const i = reseau[entier(reseau.length, rnd)]; if (!droite(i) && ecart.get(i) < 3) { ecart.set(i, ecart.get(i) + 1); t++ } }
    const masques = solution.map((m, i) => ecart.has(i) ? tourner(m, 4 - ecart.get(i)) : m);
    const g = { c: n.c, r: n.r, masques, solution, fixe, pont, source, bassins, min, fausse };
    if (!couler({ ...g, masques: solution }).fini || couler(g).fini) continue;
    return g;
  }
  throw new Error(`aqueduc : réseau impossible au niveau ${L}`);
}

// L'eau depuis la source : eau[i] = 1 (canal, ou canal vertical d'un pont) | 2 (canal horizontal d'un pont).
// fuites : [case, direction] des canaux mouillés ouverts dans le vide (bord de la grille ou voisin fermé) ; dist : rang d'arrivée de l'eau.
// fini (relié) : tous les bassins pleins ET aucune fuite (décision du 17/12/2026). cachee : rien ne se montre avant.
export function couler(g, { cachee = false } = {}) {
  const nb = g.c * g.r, eau = new Array(nb).fill(0), dist = new Array(nb).fill(-1), vu = new Set([g.source * 4]), file = [[g.source, 0]], fuites = [];
  eau[g.source] = 1; dist[g.source] = 0;
  while (file.length) {
    const [i, axe] = file.shift(), x = i % g.c, y = Math.floor(i / g.c);
    const ouvert = g.pont[i] ? (axe === 2 ? HORIZONTAL : VERTICAL) : g.masques[i];
    for (const [b, dx, dy] of DIRS) {
      if (!(ouvert & b)) continue;
      const q = x + dx, r = y + dy;
      if (q < 0 || r < 0 || q >= g.c || r >= g.r) { fuites.push([i, b]); continue }
      const j = r * g.c + q;
      if (!(g.masques[j] & OPP[b])) { fuites.push([i, b]); continue }
      const a = g.pont[j] ? (b & VERTICAL ? 1 : 2) : 0;
      if (vu.has(j * 4 + a)) continue;
      vu.add(j * 4 + a); eau[j] |= a || 1; if (dist[j] < 0) dist[j] = dist[i] + 1; file.push([j, a]);
    }
  }
  const pleins = g.bassins.map(i => eau[i] > 0), fini = pleins.every(Boolean) && fuites.length === 0;
  return cachee && !fini ? { eau: eau.fill(0), dist: dist.fill(-1), pleins: pleins.map(() => false), fuites: [], fini } : { eau, dist, pleins, fuites, fini };
}

// ---------- Déroulé d'une partie (REGLES.md §3, §5) ----------
export const RESEAUX = 5;     // Niveaux : 5 réseaux en 2 minutes (le cadre tient le minuteur) ; seuil de référence = 5
export const MONTEE = 3;      // Survie : 3 réseaux reliés font monter d'un niveau
export const SAUT_MAX = 8;    // montée rapide : un niveau franchi sans crue fait sauter le suivant, arrivée au plus au niveau 8
export const NIVEAU_MAX = 20;

export class Partie {
  constructor(mode, niveau, graine) {
    this.survie = mode === 'survie'; this.niveau = niveau; this.rnd = hasard(graine);
    this.relies = 0; this.crues = 0; this.justesNiveau = 0; this.fautePalier = false; this.quarts = 0; this.quartsMin = 0;
    this.g = null; this.eau = null;
  }
  get p() { return NIVEAUX[Math.min(NIVEAU_MAX, this.niveau) - 1] }
  get finieNiveaux() { return !this.survie && this.relies >= RESEAUX }
  // Tire le réseau suivant du niveau en cours.
  reseauSuivant() {
    this.g = generer(Math.min(NIVEAU_MAX, this.niveau), entier(2 ** 31, this.rnd)); this.quartsMin += this.g.min;
    this.eau = couler(this.g, this.p); return this.g;
  }
  // Une dalle de la case i tourne d'un quart de tour (rien pour une dalle fixe, un pont ou une croix). Renvoie vrai si elle a tourné.
  tourner(i) {
    const g = this.g; if (!g || g.fixe[i] || g.pont[i] || g.masques[i] === PONT) return false;
    g.masques[i] = tourner(g.masques[i]); this.quarts++; this.eau = couler(g, this.p); return true;
  }
  get relie() { return !!this.eau?.fini }
  // Le réseau est relié. Renvoie { niveau, monte, saut } ; saut : montée rapide, le niveau suivant est sauté.
  valider() {
    const niveau = this.niveau; let monte = false, saut = false;
    this.relies++;
    if (this.survie && ++this.justesNiveau >= MONTEE) {
      saut = !this.fautePalier && niveau + 2 <= SAUT_MAX;
      this.justesNiveau = 0; this.fautePalier = false; monte = true; this.niveau += saut ? 2 : 1;
    }
    return { niveau, monte, saut };
  }
  // Survie : la crue a débordé (une vie). Le réseau en cours est perdu ; pas de montée rapide pour ce niveau.
  deborder() { this.crues++; this.fautePalier = true; return couler(this.g) }
}
