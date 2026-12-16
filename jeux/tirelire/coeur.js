// Tirelire — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/tirelire/fiche.md (§3 règles, §4 modes, §5 niveaux, §9 paramètres).
// Niveaux, génération des chaînes d'opérations, déroulé d'une partie (Niveaux : 5 tirelires ; Gros magot : coups d'œil).
import { hasard, entier, melanger, pioche } from '../../app/commun/hasard.js';   // briques communes (REGLES.md §9)
export { hasard };

// ---------- Les 20 niveaux (fiche §5 et §9) ----------
// n : pièces par tirelire (ou entre deux coups d'œil) ; t : cadence d'une pièce + ou − (s) ; ops : opérations permises ;
// max : plus grand opérande ; tot : total max ; dur : pièces × ou ÷ par chaîne (même charge pour tous, REGLES.md §4) ;
// min : plus petit opérande ; diz : dizaines rondes en plus des unités (niveau 4).
const OPS = {
  a: ['+'], b: ['+', '-'], c: ['+', '-', 'x2'], d: ['+', '-', 'x2', '/2'], e: ['+', '-', 'x2', 'x3', '/2'],
  f: ['+', '-', 'x2', 'x3', '/2', '/3'], g: ['+', '-', 'x2', 'x3', 'x4', '/2', '/3', '/4'], h: ['+', '-', 'x2', 'x3', 'x4', 'x5', '/2', '/3', '/4', '/5']
};
//            n   t     ops  max  tot  dur
const TABLE = [
  [3, 2.5, 'a', 5, 15, 0], [4, 2.5, 'a', 9, 25, 0], [4, 2.5, 'b', 9, 25, 0], [5, 2.5, 'b', 9, 40, 0], [5, 2.2, 'b', 15, 50, 0],
  [6, 2.2, 'c', 15, 60, 1], [6, 2.0, 'c', 20, 80, 1], [7, 2.0, 'd', 20, 100, 2], [8, 2.0, 'e', 20, 100, 2], [8, 1.8, 'f', 20, 150, 3],
  [9, 1.7, 'f', 20, 200, 3], [10, 1.6, 'f', 30, 200, 3], [10, 1.5, 'f', 30, 300, 4], [10, 1.4, 'g', 50, 300, 4], [11, 1.3, 'g', 50, 400, 4],
  [11, 1.2, 'h', 50, 500, 5], [12, 1.1, 'h', 99, 600, 5], [12, 1.0, 'h', 99, 750, 5], [12, 0.95, 'h', 99, 999, 6], [12, 0.9, 'h', 99, 999, 6]
];
export const TIRELIRES = 5;      // Niveaux : 5 tirelires par partie (seuil de référence)
export const MONTEE = 3;         // Gros magot : 3 coups d'œil justes font monter d'un niveau
export const SAUT_MAX = 8;       // montée rapide (REGLES.md §3) : un palier sans fêlure fait sauter le suivant, jusqu'au niveau 8
export const NIVEAU_MAX = 20;
export const LENT = 1.5;         // une pièce × ou ÷ reste 1,5 × t (fiche §3)

export const PARAMS = TABLE.map(([n, t, o, max, tot, dur], i) =>
  ({ niveau: i + 1, n, t, ops: OPS[o], max, tot, dur, min: i < 4 ? 1 : 2, diz: i === 3, seuil: TIRELIRES }));
export const NIVEAUX = PARAMS.slice(0, 10);

// Paramètres du niveau L, avec les niveaux d'essai de l'outil de difficulté s'il y en a (brique essai.js, REGLES.md §9).
export function parametres(L, essai = null) {
  const p = PARAMS[Math.min(NIVEAU_MAX, Math.max(1, L)) - 1], e = essai?.[p.niveau - 1];
  if (!e) return p;
  const q = { ...p };
  for (const k of ['n', 't', 'max', 'tot', 'dur', 'min']) if (Number.isFinite(+e[k])) q[k] = +e[k];
  if (typeof e.ops === 'string' && OPS[e.ops]) q.ops = OPS[e.ops];
  return q;
}

export const estLente = op => op[0] === 'x' || op[0] === '/';
export const duree = (p, piece) => p.t * (estLente(piece.op) ? LENT : 1);
// Texte gravé sur la pièce : +7, −4, ×2, ÷3
export const texte = piece => piece.op === '+' ? `+${piece.v}` : piece.op === '-' ? `−${piece.v}` : `${piece.op[0] === 'x' ? '×' : '÷'}${piece.op.slice(1)}`;
export function appliquer(total, piece) {
  const k = +piece.op.slice(1);
  return piece.op === '+' ? total + piece.v : piece.op === '-' ? total - piece.v : piece.op[0] === 'x' ? total * k : total / k;
}

// ---------- Génération d'une chaîne ----------
// n pièces depuis le total de départ : total jamais négatif, jamais au-dessus de tot, divisions justes, × sur un total ≥ 2 ;
// exactement dur pièces × ou ÷ (jamais en premier depuis 0), placées au hasard. La pièce qui précède une × ou ÷ est
// choisie pour la rendre possible (total pair pour ÷2, assez petit pour ×3…).
const lentesPossibles = (p, total) => p.ops.filter(op => estLente(op) && (op[0] === 'x' ? total >= 2 && total * +op.slice(1) <= p.tot : total >= +op.slice(1) && total % +op.slice(1) === 0));
function operandes(p) {
  const v = []; for (let x = p.min; x <= p.max; x++) v.push(x);
  if (p.diz) for (let x = 10; x <= Math.min(p.tot, 30); x += 10) if (!v.includes(x)) v.push(x);
  return v;
}

export function genererChaine(p, depart = 0, rnd = Math.random) {
  if (depart > p.tot) p = { ...p, tot: depart };   // niveaux d'essai : un magot plus gros que le total max
  const vals = operandes(p), douces = p.ops.filter(op => !estLente(op));
  const nLentes = Math.min(p.dur, p.ops.some(estLente) ? p.n - 1 : 0);
  for (let essai = 0; essai < 200; essai++) {
    const places = melanger([...Array(p.n).keys()].filter(i => i > 0 || depart >= 2), rnd).slice(0, nLentes);
    const lente = new Set(places), choixOps = pioche(douces, { rnd });
    const chaine = []; let total = depart, ok = true;
    for (let i = 0; i < p.n && ok; i++) {
      if (lente.has(i)) {
        const poss = lentesPossibles(p, total);
        if (!poss.length) { ok = false; break }
        const op = poss[entier(poss.length, rnd)];
        chaine.push({ op, v: +op.slice(1) }); total = appliquer(total, chaine.at(-1)); continue;
      }
      // pièce + ou − ; si la suivante est × ou ÷, viser un total qui la rend possible
      const avant = lente.has(i + 1), ordre = [choixOps(), ...douces];
      let pose = null;
      for (const op of ordre) {
        const cands = vals.filter(v => { const r = op === '+' ? total + v : total - v; return r >= 0 && r <= p.tot && (op === '+' || r >= 1 || i === p.n - 1) && (!avant || lentesPossibles(p, r).length) });
        if (cands.length) { pose = { op, v: cands[entier(cands.length, rnd)] }; break }
      }
      if (!pose) { ok = false; break }
      chaine.push(pose); total = appliquer(total, pose);
    }
    if (ok && Number.isInteger(total)) return { chaine, total };
  }
  // Gros magot aux premiers niveaux (+ seul) : un magot proche du total max ne peut plus monter ; − est alors permis (fiche §3).
  if (!p.ops.includes('-')) return genererChaine({ ...p, ops: [...p.ops, '-'] }, depart, rnd);
  throw new Error(`chaîne impossible au niveau ${p.niveau} depuis ${depart}`);
}

// ---------- Déroulé d'une partie (sans affichage) ----------
// L'affichage appelle chaineSuivante(), montre les pièces une à une (duree(p, piece)), puis repondre(nombre).
export class Partie {
  constructor(mode, niveau = 1, { rnd = Math.random, essai = null } = {}) {
    this.mode = mode;
    this.survie = mode === 'survie';
    this.rnd = rnd; this.essai = essai;
    this.niveau = this.survie ? 1 : niveau;
    this.atteint = this.niveau;
    this.p = parametres(this.niveau, essai);
    this.total = 0;             // contenu réel de la tirelire (Gros magot : il continue d'un coup d'œil à l'autre)
    this.chaine = null; this.attendu = null;
    this.jouees = 0; this.reussies = 0;
    this.justesNiveau = 0;      // Gros magot : coups d'œil justes au niveau en cours
    this.fautePalier = false;   // Gros magot : une fêlure dans le palier en cours (pas de montée rapide)
    this.feles = 0;             // Gros magot : fêlures (vies perdues)
    this.plusGros = 0;          // plus gros total juste annoncé
  }

  get finieNiveaux() { return !this.survie && this.jouees >= TIRELIRES }

  chaineSuivante() {
    this.p = parametres(this.niveau, this.essai);
    const depart = this.survie ? this.total : 0;
    const { chaine, total } = genererChaine(this.p, depart, this.rnd);
    this.depart = depart; this.chaine = chaine; this.attendu = total;
    return chaine;
  }

  // Le joueur annonce un total. Renvoie { ok, juste, annonce, avant, niveau, monte, saut } ;
  // saut : montée rapide, le palier suivant est sauté (le cadre le crédite de 1 000 points, REGLES.md §5) ;
  // avant : contenu de la tirelire avant la chaîne ; on repart toujours du vrai total (fiche §3).
  repondre(annonce) {
    if (this.chaine == null) throw new Error('réponse sans chaîne');
    const juste = this.attendu, ok = annonce === juste, niveau = this.niveau;
    this.jouees++; let monte = false, saut = false;
    if (ok) {
      this.reussies++; this.plusGros = Math.max(this.plusGros, juste);
      if (this.survie && ++this.justesNiveau >= MONTEE) {
        saut = !this.fautePalier && this.niveau + 2 <= SAUT_MAX;
        this.justesNiveau = 0; this.fautePalier = false; monte = true; this.niveau += saut ? 2 : 1;
        this.atteint = Math.max(this.atteint, Math.min(this.niveau, NIVEAU_MAX));
      }
    } else if (this.survie) { this.feles++; this.fautePalier = true }
    this.total = this.survie ? juste : 0;
    this.chaine = null;
    return { ok, juste, annonce, avant: this.depart, niveau, monte, saut };
  }
}
