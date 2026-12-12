// Brique commune : bouton dessiné dans un canvas (REGLES.md §9, « Briques communes »). Interface figée : ne change que par ajout.
// Utilisée par : alveole.
//
// Bouton de la charte (REGLES.md §7) dans une zone de jeu : principal (plein, couleur signature, texte --onacc),
// neutre (--key) ou discret (contour --line) ; hauteur 54 px par défaut ; estompé quand il est inactif.
// b : { x, y, l, h = 54, texte }
// options : { style = 'principal' | 'neutre' | 'discret', actif = true, couleurs (charte() de canvas.js), rayon = 14, taille = 19 }

export function dessinerBouton(c, b, { style = 'principal', actif = true, couleurs = {}, rayon = 14, taille = 19 } = {}) {
  const K = { jeu: '#e8f1fb', onacc: '#0a1322', key: '#1d2e4a', line: '#2a3f60', text: '#e8f1fb', police: 'Fredoka, system-ui, sans-serif', ...couleurs };
  const h = b.h ?? 54;
  c.save();
  c.globalAlpha = actif ? 1 : 0.4;
  c.beginPath();
  if (c.roundRect) c.roundRect(b.x, b.y, b.l, h, rayon); else c.rect(b.x, b.y, b.l, h);
  if (style === 'discret') { c.strokeStyle = K.line; c.lineWidth = 1.5; c.stroke() }
  else { c.fillStyle = style === 'neutre' ? K.key : K.jeu; c.fill() }
  c.fillStyle = style === 'principal' ? K.onacc : K.text;
  c.font = `600 ${taille}px ${K.police}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(b.texte, b.x + b.l / 2, b.y + h / 2 + 1);
  c.restore();
}

// Le point (x, y) est-il sur le bouton ?
export const surBouton = (b, x, y) => x >= b.x && x <= b.x + b.l && y >= b.y && y <= b.y + (b.h ?? 54);
