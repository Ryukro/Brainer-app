// Brique commune : hasard (REGLES.md §9, « Briques communes »). Interface figée : ne change que par ajout.
// Utilisée par : alveole.

// Générateur à graine (mulberry32) : même graine, même suite (tests, parties rejouées). Sans graine : Math.random.
export function hasard(graine) {
  if (graine == null) return Math.random;
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Entier de 0 à n − 1.
export const entier = (n, rnd = Math.random) => Math.floor(rnd() * n);

// Mélange le tableau sur place (Fisher-Yates) et le renvoie.
export function melanger(tab, rnd = Math.random) {
  for (let i = tab.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tab[i], tab[j]] = [tab[j], tab[i]] }
  return tab;
}

// Pioche sans remise (REGLES.md §4) : chaque élément sort une fois avant qu'un élément ne revienne.
// options : { rnd = Math.random, eviterRepetition = true } — au remélange, le premier tiré n'est jamais le dernier sorti.
// Renvoie une fonction tirer() → élément.
export function pioche(elements, { rnd = Math.random, eviterRepetition = true } = {}) {
  let sac = [], dernier;
  return () => {
    if (!sac.length) {
      sac = melanger([...elements], rnd);
      if (eviterRepetition && sac.length > 1 && sac[sac.length - 1] === dernier) [sac[0], sac[sac.length - 1]] = [sac[sac.length - 1], sac[0]];
    }
    return (dernier = sac.pop());
  };
}
