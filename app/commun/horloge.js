// Brique commune : horloge de jeu (REGLES.md §9, « Briques communes »). Interface figée : ne change que par ajout.
// Utilisée par : alveole.
//
// Le temps de jeu que le cadre affiche quand il ne compte pas tout (affichage, saisie…) mais se gèle ailleurs
// (animation, correction, transition) : le jeu appelle avancer(dt, compte) à chaque image, l'horloge signale
// « temps » au cadre (REGLES.md §1, contrat d'un jeu) et dit quand la durée est écoulée.
//
// options : { duree = 120 (s), signaler = null (le signaler du cadre), pas = 0.1 (s entre deux signaux) }

export function horloge({ duree = 120, signaler = null, pas = 0.1 } = {}) {
  let ecoule = 0, dernier = -1;
  const signal = () => {
    if (!signaler) return;
    const restant = Math.max(0, duree - ecoule);
    if (dernier < 0 || Math.abs(restant - dernier) >= pas || (restant === 0 && dernier !== 0)) {
      dernier = restant;
      signaler('temps', { restant: Math.round(restant * 1000), total: duree * 1000 });
    }
  };
  return {
    // Avance de dt secondes si compte est vrai (sinon l'horloge est gelée) ; renvoie true quand la durée est écoulée.
    avancer(dt, compte = true) {
      if (compte) ecoule = Math.min(duree, ecoule + Math.max(0, dt));
      signal();
      return ecoule >= duree;
    },
    get ecoule() { return ecoule },
    get restant() { return Math.max(0, duree - ecoule) },
    get finie() { return ecoule >= duree },
    // Instant de jeu arrondi au centième, pour le journal.
    get instant() { return +ecoule.toFixed(2) }
  };
}
