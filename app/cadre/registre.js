// Registre des jeux branchés dans le hub et des catégories (CATALOGUE.md).
// Pour brancher un jeu porté : ajouter le chemin de son module à SOURCES (chemin relatif à ce fichier).

export const CATEGORIES = [
  { id: 'mem', nom: 'Mémoire', mesure: 'Retenir, restituer, mettre à jour' },
  { id: 'att', nom: 'Attention', mesure: 'Sélectionner, rester concentré' },
  { id: 'ctl', nom: 'Flexibilité', mesure: 'Freiner un réflexe, changer de règle' },
  { id: 'rai', nom: 'Logique', mesure: 'Déduire, planifier' },
  { id: 'vis', nom: 'Visuo-spatial', mesure: 'Formes, rotation, trajectoires' },
  { id: 'num', nom: 'Numérique', mesure: 'Calcul et estimation' }
];

const SOURCES = [
  '../../jeux/aiguillages/jeu.js',
  '../../jeux/alveole/jeu.js',
  '../../jeux/aqueduc/jeu.js',
  '../../jeux/averse/jeu.js',
  '../../jeux/barista/jeu.js',
  '../../jeux/confettis/jeu.js',
  '../../jeux/constellation/jeu.js',
  '../../jeux/decodeur/jeu.js',
  '../../jeux/dedale/jeu.js',
  '../../jeux/derive/jeu.js',
  '../../jeux/douane/jeu.js',
  '../../jeux/engrenages/jeu.js',
  '../../jeux/filon/jeu.js',
  '../../jeux/grelons/jeu.js',
  '../../jeux/katana/jeu.js',
  '../../jeux/maree/jeu.js',
  '../../jeux/meli-melo/jeu.js',
  '../../jeux/passe-passe/jeu.js',
  '../../jeux/tir-forain/jeu.js',
  '../../jeux/tirelire/jeu.js',
  '../../jeux/trampolines/jeu.js',
];

// Jeux en test (REGLES.md §9, « Essais ») : écrits par scripts/vitrine.py dans les copies de travail (BRAINER_EN_TEST),
// jamais sur la vitrine. Ils portent un cadre épais distinctif (tuile et écrans).
export const EN_TEST = [];
export const enTest = jeu => !!jeu && EN_TEST.includes(jeu.id);
// Outils de l'équipe (outil de difficulté, REGLES.md §9) publiés à côté du hub : seulement dans « Brainer · dev » et « Brainer · <jeu> » (BRAINER_OUTILS).
export const OUTILS = false;

// Le jeu factice sert à tester le cadre : présent tant qu'aucun jeu n'est branché, ou avec ?factice dans l'adresse.
const FACTICE = '../test/jeu-factice.js';

const CHAMPS = ['id', 'nom', 'categorie', 'version', 'couleur', 'vie', 'tutoriel', 'modes', 'niveaux', 'decor', 'partie'];

export async function chargerJeux() {
  const urls = [...SOURCES];
  if (!urls.length || new URLSearchParams(location.search).has('factice')) urls.push(FACTICE);
  const jeux = await Promise.all(urls.map(async u => {
    try {
      const j = (await import(u)).default;
      const manque = CHAMPS.filter(c => j[c] == null);
      if (manque.length) throw new Error(`champs manquants : ${manque.join(', ')}`);
      return j;
    } catch (e) { console.error(`Jeu non chargé (${u}) :`, e); return null }
  }));
  return jeux.filter(Boolean);
}

// Ordre d'affichage des modes et nom affiché (formule mixte, REGLES.md §3).
export const ORDRE_MODES = ['niveaux', 'chrono', 'survie'];
export const NOM_COMMUN = { niveaux: 'Niveaux', chrono: 'Chrono', survie: 'Survie' };
export const modesDu = jeu => ORDRE_MODES.filter(m => jeu.modes[m]);
export const nomDuMode = (jeu, m) => jeu.modes[m]?.nom || NOM_COMMUN[m];
