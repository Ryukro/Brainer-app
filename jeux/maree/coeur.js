// Marée — cœur du jeu : niveaux, tirage et déroulement d'une plage (logique pure, testée par test-coeur.mjs). Source : fiche.md §3 à §5 et §10.
import { melanger } from '../../app/commun/hasard.js';

export const NB_CATEGORIES = 6, PAR_CATEGORIE = 12;   // les 72 objets de objets.js ; objet i : catégorie i / 12, ligne (i % 12) / 3, colonne i % 3
export const DEPART = 3;                               // objets jamais pris, toujours présents
export const OBJETS_MAX = 60, NIVEAU_MAX = 20, DUREE = 120;

// objets : objets sur la plage à la dernière prise, de 5 en 5 ; cats : catégories présentes (moins il y en a, plus les objets se ressemblent).
// Les niveaux vont par deux : même nombre d'objets, le second avec moins de catégories. 1 à 10 : Niveaux ; 11 à 20 : Déferlante.
const OBJETS = [10, 10, 15, 15, 20, 20, 25, 25, 30, 30, 35, 40, 40, 45, 45, 50, 50, 55, 55, 60];
const CATS = [6, 5, 6, 5, 6, 5, 6, 5, 6, 5, 5, 6, 5, 6, 5, 6, 5, 6, 5, 5];
export const NIVEAUX = OBJETS.map((objets, i) => ({ objets, cats: CATS[i] }));
const borne = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
// Paramètres d'un niveau, bornés. table : niveaux d'essai de l'outil de difficulté. prises : prises à réussir (3 objets jamais pris restent à chaque choix).
export function reglage(L, table = NIVEAUX) {
  const n = { ...NIVEAUX[L - 1], ...table[L - 1] }, objets = borne(n.objets, DEPART + 1, OBJETS_MAX);
  const cats = table[L - 1]?.parcat > 0 ? objets / table[L - 1].parcat : n.cats;   // l'outil règle les objets par catégorie (fiche §10)
  return { objets, cats: borne(cats, Math.ceil(objets / PAR_CATEGORIE), NB_CATEGORIES), prises: objets - DEPART + 1 };
}
export const prises = L => reglage(L).prises;

// Montée rapide (REGLES.md §3 ; écart fiche §9) : une plage sans vie perdue fait sauter le niveau suivant, jusqu'au niveau 20.
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= NIVEAU_MAX ? L + 2 : L + 1;

// Points de la k-ième prise d'une plage du niveau L. deja : meilleur compte déjà payé à ce niveau (Déferlante, plage rejouée) : ces prises-là ne rapportent plus rien.
export const points = (L, k, T, deja = 0) => k > deja ? 1000 * L / T : 0;

// Deux objets se ressemblent : même ligne, ou même colonne dans une matrice (poissons et crustacés : pas de colonnes communes).
const SANS_COLONNE = [1, 5];
export function ressemble(a, b) {
  const g = Math.floor(a / PAR_CATEGORIE); if (a === b || g !== Math.floor(b / PAR_CATEGORIE)) return false;
  return Math.floor(a % 12 / 3) === Math.floor(b % 12 / 3) || (a % 3 === b % 3 && !SANS_COLONNE.includes(g));
}

// Les objets d'une plage, dans l'ordre d'arrivée : `cats` catégories au hasard, autant d'objets dans chacune (à un près), jamais deux fois le même.
export function tirage({ objets: O, cats: K }, rnd = Math.random) {
  const suite = n => Array.from({ length: n }, (_, i) => i), ids = [];
  melanger(suite(NB_CATEGORIES), rnd).slice(0, K).forEach((g, i) => {
    const n = Math.floor(O / K) + (i < O % K ? 1 : 0);
    ids.push(...melanger(suite(PAR_CATEGORIE), rnd).slice(0, n).map(v => g * PAR_CATEGORIE + v));
  });
  return melanger(ids, rnd);
}

// Une plage. places : les objets visibles, dans l'ordre des cases.
//   prendre(i) → { ok, complet } ou { ok: false, ecart, voisins } (prises faites depuis la première prise de i ; objets déjà pris qui lui ressemblent)
//   maree()    → nouvelles places au hasard, avec un objet de plus
export function plage(regl, rnd = Math.random) {   // regl : reglage(L)
  const T = regl.prises, ids = tirage(regl, rnd), pris = new Map();
  let n = DEPART, places = melanger(ids.slice(0, n), rnd);
  return {
    T, ids, pris,
    get places() { return places },
    get compte() { return pris.size },
    libres: () => places.filter(i => !pris.has(i)),
    prendre(i) {
      if (pris.has(i)) return { ok: false, ecart: pris.size - pris.get(i), voisins: [...pris.keys()].filter(j => ressemble(i, j)).length };
      pris.set(i, pris.size);
      return { ok: true, complet: pris.size >= T };
    },
    maree() { n = Math.min(ids.length, n + 1); return (places = melanger(ids.slice(0, n), rnd)) }
  };
}

// Filtre de couleur de la plage suivante : au hasard, jamais deux fois de suite le même.
export function autreFiltre(nb, avant = -1, rnd = Math.random) { const f = Math.floor(rnd() * (avant < 0 ? nb : nb - 1)); return avant >= 0 && f >= avant ? f + 1 : f }
