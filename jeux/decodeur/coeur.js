// Décodeur — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/decodeur/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres) ; maquette : jeux/decodeur/maquette.html.
import { hasard, entier } from '../../app/commun/hasard.js';   // briques communes (REGLES.md §9)
export { hasard };

// ---------- Les 20 niveaux (fiche §5 et §10) ----------
// n : cases du code ; k : couleurs ; dbl : doublons permis ; emax : essais par code ; par : essais pour le score plein ;
// seuil : codes cassés dans le par qui valent 1 000 × niveau (3 codes en 2 min, partie parfaite) ;
// aide (niveaux 1 à 5, de moins en moins) : rev, couleur bien placée révélée dans le code ; res, résumé du dernier essai ;
// cpt, codes encore possibles ; al, alerte de contradiction (2 : avec la comparaison, 1 : seule).
const AIDES = [
  { rev: 1, res: 1, cpt: 1, al: 2 }, { rev: 0, res: 1, cpt: 1, al: 2 }, { rev: 0, res: 1, cpt: 1, al: 2 },
  { rev: 0, res: 0, cpt: 1, al: 2 }, { rev: 0, res: 0, cpt: 1, al: 1 }
];
const SANS_AIDE = { rev: 0, res: 0, cpt: 0, al: 0 };
// [n, k, dbl, par] ; niveaux 11 à 20 (Infiltration) : 6 cases, par 9, le temps par code baisse.
const TABLE = [
  [3, 4, 0, 3], [3, 5, 0, 4], [3, 6, 0, 5], [4, 5, 0, 5], [4, 6, 0, 6], [4, 7, 0, 6], [4, 6, 1, 7], [4, 7, 1, 7], [5, 7, 0, 7], [5, 8, 1, 8],
  ...Array(10).fill([6, 8, 1, 9])
];
export const NIVEAU_MAX = 20;
export const EMAX = 10;       // essais par code, à tous les niveaux
export const DUREE = 120;     // Niveaux : 2 min (s)
export const CODES = 3;       // Niveaux : 3 codes par partie
export const MONTEE = 1;      // Infiltration : un niveau par code cassé
export const SAUT_MAX = 8;    // Infiltration : un code cassé dans le par fait sauter un niveau, tant que l'arrivée ne dépasse pas 8
const TEMPS = [120, 110, 105, 100, 90, 85, 80, 70, 65, 60];   // Infiltration, niveaux 11 à 20 : temps par code (s)
export const tempsCode = L => L <= 10 ? 120 : TEMPS[Math.min(L, NIVEAU_MAX) - 11];

export const PARAMS = TABLE.map(([n, k, dbl, par], i) =>
  ({ niveau: i + 1, n, k, dbl: !!dbl, emax: EMAX, par, seuil: CODES, aide: AIDES[i] || SANS_AIDE }));
export const NIVEAUX = PARAMS.slice(0, 10);
export const COULEURS = ['rouge', 'orange', 'jaune', 'cyan', 'bleu', 'violet', 'rose', 'blanc'];
export const FORMES = ['rond', 'triangle', 'carré', 'losange', 'étoile', 'croix', 'cœur', 'hexagone'];

// Paramètres du niveau L, avec les niveaux d'essai de l'outil de difficulté s'il y en a (brique essai.js, REGLES.md §9).
export function parametres(L, essai = null) {
  const p = PARAMS[Math.min(NIVEAU_MAX, Math.max(1, L)) - 1], e = essai?.[p.niveau - 1];
  if (!e) return p;
  const q = { ...p };
  for (const c of ['n', 'k', 'emax', 'par']) if (Number.isFinite(+e[c])) q[c] = +e[c];
  if (e.dbl != null) q.dbl = e.dbl === true || e.dbl === 'oui' || e.dbl === 1 || e.dbl === '1';
  return q;
}

// Part du score d'un code cassé en e essais : pleine dans le par, puis une part égale de moins par essai, jusqu'au dernier.
export const part = (p, e) => Math.min(1, (p.emax - e + 1) / (p.emax - p.par + 1));
// Points d'un code cassé (échelle des Niveaux ; le cadre les rapporte à l'échelle de Survie : × seuil ÷ L = 1 000 × part).
export const points = (L, e, p = parametres(L)) => Math.round((1000 * L / CODES) * part(p, e));

// ---------- Code et témoins (fiche §3) ----------
// Un code de n cases parmi k couleurs (indices 0..k−1), avec ou sans doublons.
export function tirer(n, k, dbl, rnd = Math.random) {
  if (dbl) return Array.from({ length: n }, () => entier(k, rnd));
  const reste = [...Array(k).keys()];
  return Array.from({ length: n }, () => reste.splice(entier(reste.length, rnd), 1)[0]);
}

// Témoins d'un essai : b bien placés (●), m bonnes couleurs mal placées (○).
export function noter(secret, essai) {
  let b = 0; const cs = {}, ce = {};
  secret.forEach((c, i) => { if (essai[i] === c) b++; else { cs[c] = (cs[c] || 0) + 1; ce[essai[i]] = (ce[essai[i]] || 0) + 1 } });
  let m = 0; for (const c in ce) m += Math.min(ce[c], cs[c] || 0);
  return { b, m };
}

// Un essai est cohérent s'il pourrait être le code au vu des témoins déjà reçus (journal : essais incohérents).
export const coherent = (essai, historique) => historique.every(h => { const r = noter(essai, h.essai); return r.b === h.b && r.m === h.m });

// Aide : le premier essai joué que l'essai contredit, avec les témoins qu'il aurait reçus si l'essai était le code
// (« Essai 1 : il aurait reçu ○○, pas ○ ») ; deja : l'essai a déjà été joué. null si l'essai est cohérent.
export function contradiction(essai, historique) {
  const deja = historique.findIndex(h => h.essai.join() === essai.join());
  if (deja >= 0) return { i: deja, deja: true };
  for (let i = 0; i < historique.length; i++) {
    const h = historique[i], r = noter(essai, h.essai);
    if (r.b !== h.b || r.m !== h.m) return { i, deja: false, recu: r, vrai: { b: h.b, m: h.m } };
  }
  return null;
}

// Nombre de codes possibles d'un niveau (k^n avec doublons, k! / (k − n)! sans).
export const total = p => { let t = 1; for (let i = 0; i < p.n; i++) t *= p.dbl ? p.k : p.k - i; return t };
// Aide : nombre de codes encore compatibles avec les témoins reçus (énumération ; niveaux à aide, au plus quelques milliers).
export function possibles(p, historique) {
  if (!historique.length) return total(p);
  const code = Array(p.n).fill(0); let nb = 0;
  (function rec(i, pris) {
    if (i === p.n) { if (coherent(code, historique)) nb++; return }
    for (let c = 0; c < p.k; c++) { if (!p.dbl && pris & (1 << c)) continue; code[i] = c; rec(i + 1, pris | (1 << c)) }
  })(0, 0);
  return nb;
}
// Aide (niveau 1) : cases dont la couleur a été bien placée dans au moins un essai, révélées dans le code.
export const revelees = (secret, historique) => secret.map((c, i) => historique.some(h => h.essai[i] === c));

// ---------- Déroulé d'une partie ----------
// mode : 'niveaux' | 'survie'. Le jeu appelle nouveauCode(), puis proposer(essai) jusqu'à ce que le code soit cassé ou perdu.
export class Partie {
  constructor(mode, niveau = 1, { rnd = Math.random, essai = null } = {}) {
    this.mode = mode; this.rnd = rnd; this.essai = essai;
    this.survie = mode === 'survie';
    this.niveau = this.survie ? 1 : niveau;
    this.score = 0; this.serie = 0; this.meilleure = 0;
    this.casses = 0; this.perdus = 0; this.essaisCasses = 0; this.joues = 0;
    this.code = null; this.historique = [];
  }

  get p() { return parametres(this.niveau, this.essai) }
  // Niveaux : la partie est finie quand les 3 codes ont été joués ; Infiltration : quand le niveau 20 est franchi.
  get fini() { return this.survie ? this.niveau > NIVEAU_MAX : this.joues >= CODES }

  nouveauCode() {
    const p = this.p;
    this.code = tirer(p.n, p.k, p.dbl, this.rnd); this.historique = [];
    return { ...p, niveau: this.niveau };
  }

  // essai : tableau de n couleurs. Renvoie les témoins et, si le code est fini, le résultat.
  proposer(essai) {
    const p = this.p, L = this.niveau;
    const coh = coherent(essai, this.historique);
    const { b, m } = noter(this.code, essai);
    this.historique.push({ essai: [...essai], b, m, coherent: coh });
    const e = this.historique.length;
    if (b === p.n) {
      const pts = points(L, e, p);
      this.casses++; this.joues++; this.essaisCasses += e; this.serie++; this.meilleure = Math.max(this.meilleure, this.serie);
      this.score += pts;
      let saut = false;
      if (this.survie) { saut = e <= p.par && L + 2 <= SAUT_MAX; this.niveau += saut ? 2 : 1 }
      return { b, m, res: 'casse', essais: e, points: pts, niveau: L, saut, niveauMonte: this.niveau !== L, coherent: coh };
    }
    if (e >= p.emax) {
      this.perdus++; this.joues++; this.serie = 0;
      return { b, m, res: 'perdu', essais: e, code: [...this.code], niveau: L, coherent: coh };
    }
    return { b, m, res: 'suite', essais: e, coherent: coh };
  }

  // Infiltration : le temps du code est écoulé (alarme) ; perdu comme un code raté.
  expirer() {
    this.perdus++; this.joues++; this.serie = 0;
    return { res: 'temps', essais: this.historique.length, code: [...this.code], niveau: this.niveau };
  }
}
