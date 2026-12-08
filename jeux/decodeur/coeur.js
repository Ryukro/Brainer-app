// Décodeur — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/decodeur/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).

// ---------- Les 10 niveaux (fiche §5 et §10) ----------
// n : cases du code ; k : couleurs ; dbl : doublons permis ; emax : essais par code ; par : essais pour le score plein ;
// seuil : codes cassés en par ou moins qui valent 1 000 × niveau (2 codes en 2 min, partie parfaite).
export const NIVEAUX = [
  { niveau: 1, n: 3, k: 4, dbl: false, emax: 8, par: 4, seuil: 2 },
  { niveau: 2, n: 3, k: 5, dbl: false, emax: 8, par: 4, seuil: 2 },
  { niveau: 3, n: 4, k: 5, dbl: false, emax: 8, par: 5, seuil: 2 },
  { niveau: 4, n: 4, k: 6, dbl: false, emax: 8, par: 5, seuil: 2 },
  { niveau: 5, n: 4, k: 6, dbl: true, emax: 8, par: 6, seuil: 2 },
  { niveau: 6, n: 4, k: 7, dbl: true, emax: 8, par: 6, seuil: 2 },
  { niveau: 7, n: 5, k: 6, dbl: false, emax: 8, par: 6, seuil: 2 },
  { niveau: 8, n: 5, k: 7, dbl: true, emax: 9, par: 7, seuil: 2 },
  { niveau: 9, n: 5, k: 8, dbl: true, emax: 9, par: 7, seuil: 2 },
  { niveau: 10, n: 6, k: 8, dbl: true, emax: 10, par: 8, seuil: 2 }
];

export const DUREE = 120;     // Niveaux : 2 min (s)
export const CODES = 2;       // Niveaux : 2 codes par partie
export const MONTEE = 1;      // Infiltration : un niveau par code cassé
export const CODE_T = 60;    // Infiltration : 1 min au plus par code, sinon alarme (code perdu, une clé)
export const SAUT = 6;        // Infiltration : un code cassé en par ou moins avant ce niveau fait sauter un niveau
export const NMAX = 8;        // cases au plus (largeur d'un téléphone)
export const COULEURS = ['rouge', 'orange', 'jaune', 'cyan', 'bleu', 'violet', 'rose', 'blanc'];
export const FORMES = ['rond', 'triangle', 'carré', 'losange', 'étoile', 'croix', 'cœur', 'hexagone'];

// Paramètres au niveau L. Au-delà de 10 (Infiltration) : un essai de moins par niveau jusqu'à par + 1,
// puis une case de plus (par + 1, essais remis à par + 3), jusqu'à 8 cases.
export function parametres(L) {
  if (L <= 10) return NIVEAUX[Math.max(1, L) - 1];
  let { n, k, dbl, emax, par } = NIVEAUX[9];
  for (let i = 11; i <= L; i++) {
    if (emax > par + 1) emax--;
    else if (n < NMAX) { n++; par++; emax = par + 3 }
  }
  return { niveau: L, n, k, dbl, emax, par, seuil: 2 };
}

// Part du score d'un code cassé en e essais : pleine en par ou moins, puis une part égale de moins par essai, jusqu'au dernier.
export const part = (p, e) => Math.min(1, (p.emax - e + 1) / (p.emax - p.par + 1));
// Points d'un code cassé au niveau L (le cadre les rapporte à l'échelle de Survie : × seuil ÷ (L × montée) = 1 000 × part).
export const points = (L, e) => Math.round((1000 * L / CODES) * part(parametres(L), e));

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

// ---------- Code et témoins (fiche §3) ----------
// Un code de n cases parmi k couleurs (indices 0..k−1), avec ou sans doublons.
export function tirer(n, k, dbl, rnd = Math.random) {
  if (dbl) return Array.from({ length: n }, () => Math.floor(rnd() * k));
  const pool = [...Array(k).keys()], out = [];
  for (let i = 0; i < n; i++) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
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

// ---------- Déroulé d'une partie ----------
// mode : 'niveaux' | 'survie'. Le jeu appelle nouveauCode(), puis proposer(essai) jusqu'à ce que le code soit cassé ou perdu.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.rnd = rnd;
    this.survie = mode === 'survie';
    this.niveau = this.survie ? 1 : niveau;
    this.score = 0; this.serie = 0; this.meilleure = 0;
    this.casses = 0; this.perdus = 0; this.essaisCasses = 0; this.joues = 0;
    this.code = null; this.historique = [];
  }

  get p() { return parametres(this.niveau) }
  // Niveaux : la partie est finie quand les 2 codes ont été joués.
  get fini() { return !this.survie && this.joues >= CODES }

  nouveauCode() {
    const p = this.p;
    this.code = tirer(p.n, p.k, p.dbl, this.rnd); this.historique = [];
    return { niveau: this.niveau, ...p };
  }

  // essai : tableau de n couleurs. Renvoie les témoins et, si le code est fini, le résultat.
  proposer(essai) {
    const p = this.p, L = this.niveau;
    const coh = coherent(essai, this.historique);
    const { b, m } = noter(this.code, essai);
    this.historique.push({ essai: [...essai], b, m, coherent: coh });
    const e = this.historique.length;
    if (b === p.n) {
      const pts = points(L, e);
      this.casses++; this.joues++; this.essaisCasses += e; this.serie++; this.meilleure = Math.max(this.meilleure, this.serie);
      this.score += pts;
      let saut = false;
      if (this.survie) { saut = e <= p.par && L < SAUT; this.niveau += saut ? 2 : 1 }
      return { b, m, res: 'casse', essais: e, points: pts, niveau: L, saut, niveauMonte: this.niveau !== L, coherent: coh };
    }
    if (e >= p.emax) {
      this.perdus++; this.joues++; this.serie = 0;
      return { b, m, res: 'perdu', essais: e, code: [...this.code], niveau: L, coherent: coh };
    }
    return { b, m, res: 'suite', essais: e, coherent: coh };
  }

  // Infiltration : 1 min écoulée sans casser le code (alarme) ; perdu comme un code raté.
  expirer() {
    this.perdus++; this.joues++; this.serie = 0;
    return { res: 'temps', essais: this.historique.length, code: [...this.code], niveau: this.niveau };
  }
}
