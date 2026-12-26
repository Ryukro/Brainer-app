// Filon : logique pure, sans affichage (REGLES.md §1). Spec : jeux/filon/fiche.md. Tests : node jeux/filon/test-coeur.mjs.
// Une gemme passe sous la lampe, attend bâchée, et revient n coups plus tard : le joueur la nomme parmi 8.
import { hasard, melanger } from '../../app/commun/hasard.js';

export const REPONSES = 30, GEMMES = 8, PIERRES = 8, DUREE = 120, MONTEE = 15, NIVEAU_MAX = 20, SAUT_MAX = 8, N_MAX = 10, FLAMME = 3;   // FLAMME : lampes allumées, donc erreurs avant de perdre une vie (Abîme)

// Niveaux 1 à 20 : n, nombre de coups avant le retour (n − 1 gemmes en attente) ; gemmes tirées d'une même pierre (1 : toutes différentes).
const N = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10];
const PARPIERRE = [1, 2, 1, 2, 4, 1, 2, 4, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1];
export const NIVEAUX = N.map((n, i) => ({ n, parpierre: PARPIERRE[i] }));
// Paramètres du niveau L, ramenés aux valeurs jouables (la table peut venir de l'outil de difficulté).
export function niveau(L, table = NIVEAUX) {
  const x = table[Math.min(L, table.length) - 1] || {}, n = Math.round(x.n) || 1, q = +x.parpierre || 1;
  return { n: Math.min(N_MAX, Math.max(1, n)), parpierre: q >= 3 ? 4 : q >= 1.5 ? 2 : 1 };
}
// Abîme : niveau suivant ; sans vie perdue, on en saute un tant que l'arrivée ne dépasse pas 8 (montée rapide, REGLES.md §3).
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= SAUT_MAX ? L + 2 : L + 1;
// Confusion d'ordre : de combien de rangs la gemme touchée est décalée dans la file (0 : absente de la file).
export function ecartDeRang(rangs, cur, n, k) {
  for (let d = 1; d <= n; d++) for (const i of [cur - n + d, cur - n - d]) if (i >= 0 && i <= cur && rangs[i] === k) return i - (cur - n);
  return 0;
}

// Une suite : lot de 8 gemmes (f : pierre, v : taille), puis n + 30 gemmes tirées de ce lot, jamais deux fois de suite la même.
export function suite({ n, parpierre }, graine) {
  const rnd = hasard(graine);
  const lot = melanger([...Array(PIERRES).keys()], rnd).slice(0, GEMMES / parpierre)
    .flatMap(f => melanger([0, 1, 2, 3], rnd).slice(0, parpierre).map(v => ({ f, v }))).sort((a, b) => a.f - b.f || a.v - b.v);
  const rangs = [];
  while (rangs.length < n + REPONSES) { const k = Math.floor(rnd() * GEMMES); if (k !== rangs[rangs.length - 1]) rangs.push(k) }
  return { lot, rangs, gemmes: rangs.map(k => lot[k]) };
}
