// Douane — cœur du jeu : règles, niveaux et tirage (logique pure, testée par test-coeur.mjs). Source : fiche.md §3, §5 et §10.
import { hasard, melanger, pioche } from '../../app/commun/hasard.js';
export { hasard };

// Niveaux 1 à 20 : ord ordres affichés ; eti % de marchandises étiquetées ; chg marchandises entre deux ordres de tri ; del délai en Survie (s)
export const NIVEAUX = [[1, 0, 20, 6], [2, 20, 20, 5.8], [2, 30, 16, 5.6], [2, 40, 14, 5.3], [3, 40, 14, 5.1], [3, 45, 12, 4.9], [3, 50, 10, 4.7], [3, 55, 9, 4.4], [4, 55, 9, 4.2], [4, 60, 8, 4],
  [4, 60, 8, 3.7], [4, 60, 7, 3.4], [4, 60, 7, 3.1], [4, 65, 6, 2.9], [4, 65, 6, 2.7], [4, 65, 6, 2.5], [4, 65, 5, 2.3], [4, 70, 5, 2.1], [4, 70, 4, 1.9], [4, 70, 4, 1.8]].map(([ord, eti, chg, del]) => ({ ord, eti, chg, del }));
export const A_VALIDER = 100;                      // Niveaux : marchandises à valider en 2 minutes, à tous les niveaux ; une erreur en retire une
export const valeur = L => 1000 * L / A_VALIDER;   // points d'une marchandise validée : 10 × le niveau
export const valider = (n, juste) => Math.min(A_VALIDER, Math.max(0, n + (juste ? 1 : -1)));
export const TROP_TOT = 0.2;                       // geste plus rapide qu'une vraie réponse : ignoré (s)
export const ENCHAINEMENT = 0.2, APRES_ERREUR = 0.55;   // avant la marchandise suivante (s)
export const ANNONCE = 1.3;                        // nouvel ordre de tri, tapis et horloge arrêtés (s)

// Contrebande (Survie) : réussites par niveau, et niveau suivant. Montée rapide (REGLES.md §3) : un niveau sans vie perdue fait sauter le suivant, jusqu'au niveau 8.
export const MONTEE = 25, NIVEAU_MAX = 20;
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= 8 ? L + 2 : L + 1;

// La règle du jeu. tri : { critere, inverse } ; k : { couleur, forme, taille, scelle, suspect, diplo }.
// Renvoie 0 fouille (haut), 1 quai droit, 3 quai gauche. Priorité : suspect, diplomatique, scellé, tri.
const GAUCHE = { couleur: 'rouge', forme: 'caisse', taille: 'grande' }, DROITE = { couleur: 'bleu', forme: 'tonneau', taille: 'petite' };
export function reponse(k, tri) {
  if (k.suspect) return 0;
  const base = (k[tri.critere] === GAUCHE[tri.critere]) !== !!tri.inverse ? 3 : 1;
  return k.scelle && !k.diplo ? 4 - base : base;
}

// Étiquettes possibles selon le nombre d'ordres : s scellé, ! suspect, d diplomatique
const ETIQ = { 1: [''], 2: ['s'], 3: ['s', 's', 's', '!', '!', 's!'], 4: ['s', 's', 's', '!', '!', 'sd', 'sd', 'sd', 'd', '!d', 's!'] };

// Tirage d'un niveau. Par paquets de 20 : part exacte de marchandises étiquetées ; les deux côtés du tri aussi fréquents.
// table : niveaux d'essai de l'outil de difficulté ; depart : ordre de tri en cours (Contrebande, au changement de niveau).
// Renvoie suivante() → { k, tri, avant } ; avant : l'ancien tri quand un nouvel ordre vient de tomber, sinon null.
export function tirage(L, rnd = Math.random, table = NIVEAUX, depart = null) {
  const p = { ...NIVEAUX[L - 1], ...table[L - 1] }, ord = Math.min(4, Math.max(1, Math.round(p.ord))), chg = Math.max(1, Math.round(p.chg));
  const etiq = pioche(ETIQ[ord], { rnd, eviterRepetition: false }), cote = pioche([true, true, false, false], { rnd, eviterRepetition: false });
  const crit = pioche(['couleur', 'forme', 'taille'], { rnd }), pile = () => rnd() < 0.5;
  let sac = [], n = 0, tri = depart || { critere: crit(), inverse: false }, der = '';
  return () => {
    let avant = null;
    if (n && n % chg === 0) {   // autre critère 2 fois sur 3, côtés inversés 1 fois sur 3
      avant = tri;
      if (rnd() < 1 / 3) tri = { critere: tri.critere, inverse: !tri.inverse };
      else { let c; do c = crit(); while (c === tri.critere); tri = { critere: c, inverse: pile() } }
    }
    n++;
    if (!sac.length) sac = melanger(Array.from({ length: 20 }, (_, i) => i < Math.round(p.eti / 5)), rnd);
    const e = sac.pop() ? etiq() : '', g = cote(); let k, cle;
    do {   // jamais deux marchandises identiques de suite
      k = { couleur: pile() ? 'rouge' : 'bleu', forme: pile() ? 'caisse' : 'tonneau', taille: pile() ? 'grande' : 'petite', scelle: e.includes('s'), suspect: e.includes('!'), diplo: e.includes('d') };
      k[tri.critere] = (g ? GAUCHE : DROITE)[tri.critere]; cle = k.couleur + k.forme + k.taille + e;
    } while (cle === der);
    der = cle; return { k, tri, avant };
  };
}
