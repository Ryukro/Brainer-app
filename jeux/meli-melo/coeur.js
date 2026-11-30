// Méli-Mélo — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/meli-melo/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).

// ---------- Les 10 niveaux (fiche §5 et §10) ----------
// n : couleurs ; inc : part de pièges (mots incongruents) ; mel : mélanges des pastilles pour 10 réponses (0 = fixes,
// 10 = à chaque mot ; après chaque réponse, mélange avec la probabilité mel ÷ 10) ;
// mot : part des mots sur papier (consigne « donne le mot ») ; del : délai pour répondre (s) ;
// seuil : mots justes en 2 min (mode Niveaux) qui valent 1 000 × niveau (jeu de débit).
export const NIVEAUX = [
  { niveau: 1, n: 3, inc: 0.1, mel: 0, mot: 0.2, del: 3, seuil: 194 },
  { niveau: 2, n: 3, inc: 0.25, mel: 0, mot: 0.2, del: 3, seuil: 188 },
  { niveau: 3, n: 4, inc: 0.3, mel: 0, mot: 0.3, del: 3, seuil: 176 },
  { niveau: 4, n: 4, inc: 0.4, mel: 0, mot: 0.3, del: 3, seuil: 171 },
  { niveau: 5, n: 5, inc: 0.5, mel: 1, mot: 0.4, del: 3, seuil: 162 },
  { niveau: 6, n: 5, inc: 0.6, mel: 2, mot: 0.4, del: 3, seuil: 158 },
  { niveau: 7, n: 6, inc: 0.7, mel: 4, mot: 0.5, del: 3, seuil: 150 },
  { niveau: 8, n: 6, inc: 0.8, mel: 6, mot: 0.5, del: 3, seuil: 145 },
  { niveau: 9, n: 6, inc: 0.9, mel: 8, mot: 0.5, del: 3, seuil: 141 },
  { niveau: 10, n: 6, inc: 1, mel: 10, mot: 0.5, del: 3, seuil: 136 }
];

export const DUREE = 120;          // Niveaux : 2 min de jeu (s)
export const DUREE_CHRONO = 60;    // Croquis : 1 min à la charge du niveau 10, sans montée (REGLES.md §3)
export const PAQUET = 20;          // pioche sans remise par paquets de 20 mots
export const PAR_NIVEAU = 10;      // Fresque : un niveau de plus toutes les 10 réussites
export const ENCHAINEMENT = 0.15;  // nouveau mot après une réponse ou un effacement (s)
export const TROP_TOT = 0.2;       // touche ignorée avant 0,2 s : plus rapide qu'une vraie réponse (fiche §3)

// Couleurs (ordre d'apparition des niveaux : les 3 premières dès le niveau 1) et formes de la variante Pochoirs.
export const COULEURS = ['rouge', 'bleu', 'jaune', 'vert', 'violet', 'orange'];
export const FORMES = ['rond', 'carré', 'triangle', 'étoile', 'cœur', 'losange'];

// Paramètres au niveau L, y compris au-delà de 10 (Fresque : le délai baisse de 0,2 s par niveau, au moins 0,8 s).
export function parametres(L) {
  if (L <= 10) return NIVEAUX[Math.max(1, L) - 1];
  const p = NIVEAUX[9];
  return { ...p, niveau: L, del: Math.max(0.8, +(p.del - 0.2 * (L - 10)).toFixed(2)), seuil: seuilAu(L) };
}

// Valeur d'un mot juste au niveau L (arrondie, fiche §5) ; au-delà de 10 : 74 + 8 × (L − 10).
export const valeur = L => (L <= 10 ? Math.round((1000 * L) / NIVEAUX[Math.max(1, L) - 1].seuil) : 74 + 8 * (L - 10));
// Croquis dure 1 min : le seuil du niveau 10 y compte pour moitié, un mot vaut donc deux fois plus.
export const valeurChrono = () => Math.round((1000 * 10) / (NIVEAUX[9].seuil / 2));
export const seuilAu = L => (1000 * L) / valeur(L);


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

// ---------- Tirage (fiche §3) ----------
// Un paquet de 20 essais { mot, encre } (indices 0..n−1) : arrondi(inc × 20) pièges, le reste congruent ;
// chaque encre aussi souvent que possible ; mot du piège tiré parmi les autres couleurs, en équilibrant.
export function paquet(n, inc, rnd = Math.random) {
  const nbPieges = Math.round(inc * PAQUET);
  const encres = melanger(Array.from({ length: PAQUET }, (_, i) => i % n), rnd);
  const cong = melanger(Array.from({ length: PAQUET }, (_, i) => i >= nbPieges), rnd);
  const comptes = Array(n).fill(0);
  return encres.map((e, i) => {
    if (cong[i]) return { mot: e, encre: e };
    const autres = [...Array(n).keys()].filter(k => k !== e);
    const min = Math.min(...autres.map(k => comptes[k]));
    const choix = autres.filter(k => comptes[k] === min);
    const mot = choix[Math.floor(rnd() * choix.length)];
    comptes[mot]++;
    return { mot, encre: e };
  });
}

// Ordre des pastilles : une permutation de 0..n−1, différente de la précédente si possible.
export function ordre(n, avant, rnd = Math.random) {
  for (let k = 0; k < 20; k++) {
    const o = melanger([...Array(n).keys()], rnd);
    if (!avant || avant.length !== n || o.some((v, i) => v !== avant[i])) return o;
  }
  return [...Array(n).keys()];
}

// ---------- Déroulé d'une partie ----------
// mode : 'niveaux' | 'chrono' | 'survie'. Le jeu appelle motSuivant(horloge), puis repondre(i) ou manque().
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.rnd = rnd;
    this.survie = mode === 'survie';
    this.niveau = mode === 'niveaux' ? niveau : mode === 'chrono' ? 10 : 1;
    this.duree = mode === 'chrono' ? DUREE_CHRONO : DUREE;
    this.score = 0; this.serie = 0; this.meilleure = 0;
    this.justes = 0; this.erreurs = 0; this.manques = 0;
    this.reussitesNiveau = 0;   // Fresque : réussites au niveau en cours
    this.pioche = []; this.piocheCle = '';
    this.ordre = null; this.aRepondu = false; this.vientDeMelanger = false;
    this.mot = null; this.precedent = null;
  }

  get p() { return parametres(this.niveau) }

  // Tire le mot suivant.
  motSuivant() {
    const { n, inc, mel, mot: pMot } = this.p;
    // pastilles : nouvel ordre au premier mot, quand le nombre de couleurs change, ou après une réponse avec la probabilité mel ÷ 10
    this.vientDeMelanger = false;
    if (!this.ordre || this.ordre.length !== n) this.ordre = mel ? ordre(n, null, this.rnd) : [...Array(n).keys()];
    else if (mel && this.aRepondu && (mel >= 10 || this.rnd() < mel / 10)) { this.ordre = ordre(n, this.ordre, this.rnd); this.vientDeMelanger = true }
    this.aRepondu = false;
    // pioche du niveau (refaite si le niveau change de paramètres)
    const cle = `${n}|${inc}`;
    if (cle !== this.piocheCle) { this.pioche = []; this.piocheCle = cle }
    if (!this.pioche.length) this.pioche = paquet(n, inc, this.rnd);
    // ni l'encre ni le mot ne reprennent ceux du mot précédent (si un autre essai du paquet le permet)
    const pr = this.precedent;
    let k = pr ? this.pioche.findIndex(e => e.encre !== pr.encre && e.mot !== pr.mot) : 0;
    if (k < 0) k = 0;
    const [m] = this.pioche.splice(k, 1);
    // consigne : papier (donner le mot) ou toile (donner la peinture), tirée pour chaque mot dès le niveau 1
    const cons = pMot && this.rnd() < pMot ? 'mot' : 'peinture';
    this.mot = { ...m, cong: m.mot === m.encre, cons, cible: cons === 'mot' ? m.mot : m.encre,
      niveau: this.niveau, del: this.p.del, ordre: [...this.ordre], mel: this.vientDeMelanger,
      change: !!this.precedent && this.precedent.cons !== cons };
    return this.mot;
  }

  // Réponse : i = couleur de la pastille touchée (pas sa place).
  repondre(i) {
    const m = this.mot; this.mot = null; this.precedent = m;
    this.aRepondu = true;
    const v = this.mode === 'chrono' ? valeurChrono() : valeur(m.niveau);
    if (i === m.cible) {
      this.justes++; this.serie++; this.meilleure = Math.max(this.meilleure, this.serie);
      this.score += v;
      const avant = this.niveau;
      if (this.survie && ++this.reussitesNiveau >= PAR_NIVEAU) { this.niveau++; this.reussitesNiveau = 0 }
      return { res: 'ok', points: v, niveauMonte: this.niveau !== avant };
    }
    this.erreurs++; this.serie = 0;
    if (!this.survie) this.score = Math.max(0, this.score - v);   // retrait en Niveaux et Croquis seulement
    return { res: 'err', points: v, autre: i === (m.cons === 'mot' ? m.encre : m.mot) };   // autre : l'autre dimension (lecture ou peinture)
  }

  // Mot laissé sans réponse : du temps perdu (Fresque : une vie, gérée par le jeu).
  manque() {
    const m = this.mot; this.mot = null; this.precedent = m;
    this.manques++; this.serie = 0;
    return { res: 'miss' };
  }
}
