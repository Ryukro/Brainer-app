// Dérive — cœur du jeu : niveaux et tirage des essais (logique pure, testée par test-coeur.mjs). Source : fiche.md §5 et §10.
import { hasard, entier, melanger, pioche } from '../../app/commun/hasard.js';

export const DIRS = ['haut', 'droite', 'bas', 'gauche'];   // 0 à 3, sens horaire
export const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// pie : % de pièges (pointe et dérive différentes) ; chg : % de changements de type ; obj : bonnes réponses à atteindre en 1 minute, en Rapides (Survie)
const PIE = [20, 30, 40, 45, 50, 60, 65, 70, 75, 80], CHG = [10, 15, 20, 25, 30, 35, 40, 45, 50, 50];
const OBJ = [30, 33, 37, 40, 43, 47, 50, 53, 57, 60, 63, 66, 68, 71, 74, 76, 79, 82, 84, 87];
export const SEUILS = [60, 67, 73, 80, 87, 93, 100, 107, 113, 120];   // Niveaux : bonnes réponses à atteindre (une erreur en annule une)
export const NIVEAUX = Array.from({ length: 20 }, (_, i) => ({ pie: PIE[Math.min(i, 9)], chg: CHG[Math.min(i, 9)], obj: OBJ[i] }));
export const valeur = L => 1000 * L / SEUILS[Math.min(L, 10) - 1];   // points d'une réussite en Niveaux (affichés arrondis, cumulés exacts)
export const objectif = L => 1000 * L;   // Niveaux : la partie s'arrête dès ce score
export const atteint = (score, L) => score >= objectif(L) - 1e-6;
export const TROP_TOT = 0.2;       // geste plus rapide qu'une vraie réponse : ignoré (s)
export const ENCHAINEMENT = 0.15;  // avant le groupe suivant (s)
export const AIDE_MAX = 5;         // sélecteur Orientation / Déplacement affiché jusqu'à ce niveau compris
export const VIBRE = { erreur: [90, 50, 90], vie: [160, 60, 160] };   // ms : vibre, silence, vibre
export const RAPPEL = 0.55;        // après une erreur, tant que le sélecteur est affiché : il pulse, puis groupe suivant (s)

// Rapides (Survie) : l'objectif du niveau en 1 minute, sinon une vie perdue et le même niveau recommence.
// Montée rapide (REGLES.md §3) : un niveau réussi sans vie perdue fait sauter le suivant, jusqu'au niveau 8.
export const MINUTE = 60, NIVEAU_MAX = 20;
export const objRapides = (L, table = NIVEAUX) => { const i = Math.min(20, Math.max(1, L)) - 1; return Math.max(1, Math.round(table[i]?.obj ?? NIVEAUX[i].obj)) };
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= 8 ? L + 2 : L + 1;

// La règle du jeu : 'verte' (laurier) → sens de la pointe ; 'orange' (érable) → sens de la dérive.
export const reponse = e => e.type === 'verte' ? e.pointe : e.derive;

// Tirage des essais d'un niveau. Par paquets de 20 : parts exactes de pièges et de changements, ordre au hasard.
// Renvoie suivant() → { type, pointe, derive, piege, change }.
export function essais(L, rnd = Math.random, table = NIVEAUX) {   // table : niveaux d'essai de l'outil de difficulté
  const { pie, chg } = { ...NIVEAUX[L - 1], ...table[L - 1] };
  const paquet = part => pioche(Array.from({ length: 20 }, (_, i) => i < part / 5), { rnd, eviterRepetition: false });
  const piege = paquet(pie), change = paquet(chg);
  const dir = pioche([0, 1, 2, 3, 0, 1, 2, 3], { rnd, eviterRepetition: false });   // bonne réponse : chaque direction autant de fois
  const ecart = pioche([1, 2, 3], { rnd, eviterRepetition: false });                // piège : opposé ou perpendiculaire, 1/3 chacun
  let avant = null;
  return () => {
    const ch = change(), type = !avant ? (rnd() < 0.5 ? 'verte' : 'orange') : ch ? (avant.type === 'verte' ? 'orange' : 'verte') : avant.type;
    const p = piege(), d = p ? ecart() : 0;
    const faire = r => { const autre = (r + d) % 4; return { type, pointe: type === 'verte' ? r : autre, derive: type === 'verte' ? autre : r, piege: p, change: !!avant && ch } };
    let e = faire(dir());
    if (avant && e.type === avant.type && e.pointe === avant.pointe && e.derive === avant.derive) e = faire((reponse(e) + 1 + entier(3, rnd)) % 4);   // jamais deux groupes identiques de suite
    return (avant = e);
  };
}

export { hasard, melanger };
