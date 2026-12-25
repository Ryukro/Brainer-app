# Briques communes

> Règles : `REGLES.md` §9, « Briques communes ». Fichiers communs : sur `hub`, par l'Admin. Tests : `node app/commun/test.mjs`.
> Une brique entre ici dès qu'un deuxième jeu en a besoin ; générique (options avec valeurs par défaut, rien de propre à un jeu, pas d'état global) ; son interface **ne change que par ajout** ; une rupture donne une nouvelle brique, l'ancienne reste jusqu'à la migration du dernier jeu.
> Un jeu l'importe par `../../app/commun/<brique>.js`. Mettre à jour la colonne « Jeux » à chaque jeu qui l'adopte.

| Brique | Rôle | Fonctions et options | Jeux |
|---|---|---|---|
| `hasard.js` | Hasard reproductible et tirages | `hasard(graine?)` ; `entier(n, rnd?)` ; `melanger(tab, rnd?)` ; `pioche(elements, { rnd, eviterRepetition = true })` → `tirer()` (pioche sans remise, `REGLES.md` §4) | alveole, aqueduc, decodeur, derive, katana, maree, tir-forain, tirelire |
| `horloge.js` | Temps de jeu gelable, signal `temps` au cadre | `horloge({ duree = 120, signaler, pas = 0.1 })` → `avancer(dt, compte = true)`, `ecoule`, `restant`, `finie`, `instant` | alveole, decodeur, derive, maree, tir-forain, tirelire |
| `canvas.js` | Dessin en pixels CSS, pointeur, couleurs de la charte | `preparer(canvas, c?)` → `{ l, h, dpr }` ; `pointeur(canvas, e)` → `{ x, y }` ; `charte(el, { jeu })` → couleurs `--jeu`, `--onacc`… et police | alveole, aqueduc, decodeur, derive, katana, maree, tir-forain, tirelire |
| `essai.js` | Niveaux d'essai écrits par l'outil de difficulté, lus seulement dans la copie privée « Brainer · <jeu> » | `EN_ESSAI` ; `cleEssai(jeu)` ; `niveauxEssai(jeu, { actif = EN_ESSAI, stockage })` → 20 objets `{ clé: valeur }` ou `null` | decodeur, derive, maree, tirelire |
| `bouton.js` | Bouton de la charte dessiné dans le canvas | `dessinerBouton(c, { x, y, l, h = 54, texte }, { style = 'principal' \| 'neutre' \| 'discret', actif, couleurs, rayon = 14, taille = 19 })` ; `surBouton(b, x, y)` | alveole, decodeur, tirelire |

**À migrer quand on retravaille un jeu** (même code recopié, relevé le 12/12/2026) : hasard à graine dans decodeur, dedale, grelons, lucioles, meli-melo, trampolines ; mélange dans dedale, grelons, lucioles, meli-melo ; horloge de jeu dans decodeur, dedale, lucioles, meli-melo, trampolines ; bouton dessiné dans constellation, decodeur, dedale, grelons.
