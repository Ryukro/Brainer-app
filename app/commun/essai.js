// Brique commune : niveaux d'essai (REGLES.md §9, « Outil de difficulté »). Interface figée : ne change que par ajout.
// Utilisée par : alveole.
//
// Dans l'artefact privé « Brainer · <jeu> », l'outil de difficulté écrit des niveaux modifiés que le jeu lit à la place
// des siens, pour essayer d'autres paramètres que ceux de la fiche sans toucher au dépôt. EN_ESSAI n'est vrai que dans
// cette copie privée (écrit par scripts/vitrine.py, BRAINER_EN_ESSAI=1) : jamais sur la vitrine ni dans « Brainer · dev ».

export const EN_ESSAI = false;

// Clé de stockage partagée par l'outil et le jeu (même artefact, même origine).
export const cleEssai = jeu => `brainer.${jeu}.niveaux-essai`;

// Niveaux d'essai du jeu : tableau de 20 objets { clé: valeur } (clés de la §10 = noms des paramètres de coeur.js),
// ou null hors copie privée, sans essai enregistré, ou si le stockage est illisible.
// options : { actif = EN_ESSAI, stockage = localStorage }
export function niveauxEssai(jeu, { actif = EN_ESSAI, stockage = globalThis.localStorage } = {}) {
  if (!actif || !stockage) return null;
  try {
    const v = JSON.parse(stockage.getItem(cleEssai(jeu)) || 'null');
    return Array.isArray(v) && v.length && v.every(o => o && typeof o === 'object') ? v : null;
  } catch (e) { return null }
}
