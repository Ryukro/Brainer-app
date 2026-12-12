// Brique commune : canvas et charte (REGLES.md §9, « Briques communes »). Interface figée : ne change que par ajout.
// Utilisée par : alveole.

// Prépare le contexte pour dessiner en pixels CSS (les canvas du cadre sont à la densité de l'écran, REGLES.md §1).
// Renvoie { l, h, dpr } : largeur et hauteur affichées, densité.
export function preparer(canvas, c = canvas.getContext('2d')) {
  const dpr = canvas.width / Math.max(1, canvas.clientWidth);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { l: canvas.clientWidth, h: canvas.clientHeight, dpr };
}

// Position d'un événement de pointeur dans le canvas, en pixels CSS.
export function pointeur(canvas, e) {
  const b = canvas.getBoundingClientRect();
  return { x: e.clientX - b.left, y: e.clientY - b.top };
}

// Couleurs et police de la charte (REGLES.md §7) lues sur l'élément, avec des valeurs de repli (apparence Nuit).
// options : { jeu } — couleur signature de repli si --jeu n'est pas posé.
export function charte(el, { jeu = '#e8f1fb' } = {}) {
  const s = getComputedStyle(el), v = (n, d) => s.getPropertyValue(n).trim() || d;
  return {
    jeu: v('--jeu', jeu), onacc: v('--onacc', '#0a1322'), panel: v('--panel', '#13223b'), key: v('--key', '#1d2e4a'),
    line: v('--line', '#2a3f60'), text: v('--text', '#e8f1fb'), muted: v('--muted', '#93a7c2'),
    ok: v('--ok', '#5fe0a0'), err: v('--err', '#ff7a6b'), police: s.fontFamily || 'Fredoka, system-ui, sans-serif'
  };
}
