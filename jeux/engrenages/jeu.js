// Engrenages — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/engrenages/fiche.md ; référence visuelle : jeux/engrenages/maquette.html.
// Logique pure dans coeur.js, dessins dans dessin.js ; ici : décor, vignette, tutoriel, partie.
// Niveaux : le jeu tient son score (une erreur retire la valeur d'un nombre) et son temps ; Remontoir : le cadre tient le
// score (échelle de Survie) et montre la minute de chaque suite dans sa barre de temps (signal « temps »).
import * as C from './coeur.js';
import * as D from './dessin.js';
import { horloge } from '../../app/commun/horloge.js';                 // briques communes (REGLES.md §9)
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';

const VERSION = '0.1.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const GLISSE = 0.6;        // passage d'une suite à la suivante (s) : sortie, puis entrée
const FIN = 0.6;           // dernier ✓ ou ✕ laissé à l'écran avant la fin

// Boucle d'animation d'une toile, à ips images par seconde au plus.
function animer(canvas, peindre, ips = 60) {
  const c = canvas.getContext('2d'); let raf = 0, dernier = -1e9;
  const image = ms => { raf = requestAnimationFrame(image); if (ms - dernier < 1000 / ips - 4) return; dernier = ms;
    const { l, h } = preparer(canvas, c); if (l > 0 && h > 0) peindre(c, l, h, ms / 1000) };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf) };
}
const decor = canvas => { const m = C.mecanisme(30, 5); return animer(canvas, (c, l, h, t) => D.decor(c, l, h, m, t), 30) };
const vignette = canvas => animer(canvas, (c, l, h, t) => { const k = Math.min(l / 102, h / 84); D.fond(c, l, h); c.translate((l - 102 * k) / 2, (h - 84 * k) / 2); c.scale(k, k); D.vignette(c, 102, 84, t, false) }, 30);
const carte = k => canvas => { let t0 = null; return animer(canvas, (c, l, h, t) => { t0 ??= t; D.fond(c, l, h); D.variante(c, l, h, 200 + k, t - t0) }) };

function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d'), survie = mode === 'survie';
  const P = new C.Partie(mode, survie ? 1 : niveau);
  const police = charte(canvas).police;
  canvas.style.touchAction = 'none';
  let raf = 0, avant = performance.now(), t = 0, enPause = false, arrete = false;
  let a = 0, v = 0, effets = new Map();                  // avancement et vitesse des dents, ✓ et ✕ en cours
  let glisse = GLISSE / 2, fin = 0;                      // la partie commence par l'arrivée du premier mécanisme
  let pass = null, vie = null;                           // Remontoir : passage au niveau suivant, vie perdue (temps gelé, appuis ignorés)
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let H = horloge({ duree: survie ? C.MINUTE : C.DUREE, signaler }), joue = 0;   // joue : temps de jeu total (s)
  const suites = []; let S = null;
  const noter = () => { S = { lvl: P.niveau, t: [], err: [], min: 0 }; suites.push(S) };
  noter();
  const instant = () => +joue.toFixed(2);

  const suite = () => { P.suivante(); effets = new Map(); noter(); if (survie) H = horloge({ duree: C.MINUTE, signaler }) };
  const conclure = () => { if (!fin) fin = t + (vie && P.vies <= 0 ? D.VIE(C.VIES) : FIN) };
  // Une vie perdue : la casse suit le nombre de vies perdues ; le cadre appelle terminer() à la dernière.
  const perdue = minute => {
    vie = { t, n: C.VIES - P.vies, minute }; v = 0; signaler('vie');
    if (vibrations) try { navigator.vibrate?.(D.VIBRE(vie.n)) } catch {}
  };

  const toucher = e => {
    if (enPause || arrete || fin || glisse > 0 || pass || vie) return;
    const { x, y } = pointeur(canvas, e), n = C.touche(P.m, a, canvas.clientWidth, canvas.clientHeight, x, y);
    const r = n && P.toucher(n, t);
    if (!r) return;
    effets.set(n, { t, juste: r.juste });
    if (r.juste) {
      S.t.push(instant());
      signaler('reussite', survie ? { niveau: r.niveau } : { score: P.score });
      if (r.suite) { if (P.finie) conclure(); else if (survie) pass = { t: 0, course: 0, vers: r.monte, saute: r.monte - r.niveau > 1 ? r.niveau + 1 : 0, fait: false }; else glisse = GLISSE }
      if (r.monte) signaler('niveau', { niveau: r.monte });   // niveau 21 : le cadre déclare la victoire
    } else {
      S.err.push([n, r.attendu, instant()]);
      signaler('erreur', survie ? {} : { score: P.score });
      if (survie) perdue(false);
    }
    if (P.finie) conclure();
  };
  canvas.addEventListener('pointerdown', toucher);

  const dessiner = ms => {
    if (arrete) return;
    raf = requestAnimationFrame(dessiner);
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause) {
      t += dt;
      if (vie && P.vies > 0 && t - vie.t >= D.VIE(vie.n)) vie = null;
      if (!vie) { v += (P.p.vit * P.sens - v) * Math.min(1, dt * 6); a += v * dt }
      if (pass) {
        pass.t += dt; const e = D.passage(pass.t, calme); a += e.course - pass.course; pass.course = e.course;
        if (e.nouveau && !pass.fait) { pass.fait = true; suite() }
        if (pass.t >= D.PASSAGE) pass = null;
      }
      if (glisse > 0) { const g = glisse; glisse -= dt; if (P.suiteFinie && g > GLISSE / 2 && glisse <= GLISSE / 2) suite() }
      // Le temps : gelé avant le premier mécanisme ; en Remontoir, chaque minute commence quand la suite est en place.
      const compte = !fin && !pass && !vie && !(glisse > 0 && (survie || suites.length === 1));
      if (compte) joue += dt;
      if (!fin && H.avancer(dt, compte)) {
        if (survie) { S.min++; P.minute(); perdue(true); if (P.finie) conclure(); else H = horloge({ duree: C.MINUTE, signaler }) }
        else conclure();
      }
      if (fin && t >= fin) return finir();
    }
    const { l, h } = preparer(canvas, c), g = Math.max(0, glisse) / (GLISSE / 2), e = pass && D.passage(pass.t, calme);
    const dx = e ? e.dx : g > 1 ? g - 2 : g, x = vie && D.choc(vie.n, t - vie.t, calme);   // sort à gauche, entre par la droite
    D.fond(c, l, h);
    c.save(); c.translate(dx * l + (x ? x.x : 0), x ? x.y : 0);
    D.meca(c, l, h, P.m, { casse: survie ? Math.min(2, C.VIES - P.vies) : 0, ...x, a: a + (x ? x.dents : 0), t, trouves: P.trouves, reste: P.p.reste, effets, masque: enPause }, police); c.restore();
    D.compteur(c, l, { prochain: Math.min(P.prochain, P.p.nombres), total: P.p.nombres, suites: survie ? null : { faites: P.finies, total: C.SUITES } }, police);
    if (e && e.plaque != null && e.plaque < 1) D.plaque(c, l, h, pass.vers, pass.saute, e.plaque, police);
    if (vie) D.viePerdue(c, l, h, vie.n, t - vie.t, vie.minute, police);
  };
  function finir() {
    if (arrete) return;
    arrete = true; cancelAnimationFrame(raf);
    signaler('fin', { stats: [{ nom: 'Temps par nombre', valeur: P.justes ? `${(joue / P.justes).toFixed(2).replace('.', ',')} s` : '–' }, { nom: 'Mécanismes finis', valeur: String(P.finies) }],
      journal: { v: VERSION, suites } });
  }
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    terminer() { conclure() },   // plus de vie, victoire
    arreter() { arrete = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher) }
  };
}

export default {
  id: 'engrenages',
  nom: 'Engrenages',
  categorie: 'att',
  version: '0.1.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Touche les nombres dans l’ordre, de roue en roue.',
  couleur: { nuit: '#8db4f5', jour: '#2f5fa8', contraste: '#86b2ff' },
  vie: '<path d="M10.2 4.6L10.6 1.3L13.4 1.3L13.8 4.6L15.9 5.5L18.6 3.4L20.6 5.4L18.5 8.1L19.4 10.2L22.7 10.6L22.7 13.4L19.4 13.8L18.5 15.9L20.6 18.6L18.6 20.6L15.9 18.5L13.8 19.4L13.4 22.7L10.6 22.7L10.2 19.4L8.1 18.5L5.4 20.6L3.4 18.6L5.5 15.9L4.6 13.8L1.3 13.4L1.3 10.6L4.6 10.2L5.5 8.1L3.4 5.4L5.4 3.4L8.1 5.5z M12 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z"/>',
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté dans la copie privée (REGLES.md §9)
  tutoriel: D.TUTORIEL.map((x, k) => ({ ...x, dessin: carte(k) })),
  modes: {
    niveaux: { objectif: 'Finis les 3 mécanismes en 2 minutes.' },
    survie: { nom: 'Remontoir', objectif: 'Une minute par mécanisme, toujours plus grand. 3 vies.', montee: L => C.parametres(L).nombres }
  },
  niveaux: C.NIVEAUX,
  seuilAu: L => C.parametres(L).seuil,
  decor,
  vignette,
  partie
};
