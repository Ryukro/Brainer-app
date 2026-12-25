// Confettis — module du jeu pour le hub de Brainer (contrat : REGLES.md §1). Spec : jeux/confettis/fiche.md.
// Logique pure dans coeur.js, dessin dans dessin.js (commun avec la maquette) ; ici : décor, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score (125 × niveau par feuille), la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { horloge } from '../../app/commun/horloge.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';
import { dessinerBouton, surBouton } from '../../app/commun/bouton.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const DUREE = 120;         // Niveaux : 2 minutes, comptées pendant la réponse seulement
const ABSENT = 15;         // temps écoulé : la feuille en cours n'est pas attendue plus de 15 s sans toucher
const APRES = 1.1;         // feuille juste (ou dernière) : temps d'affichage après le dépliage
const DEBUT = 0.3;         // feuille à plat avant le premier pli

// Anime une toile (décor, vignette, tutoriel) ; ips : images par seconde
function animer(canvas, dessiner, ips = 60) {
  const c = canvas.getContext('2d'), t0 = performance.now(); let raf = 0, der = -1e9;
  const pas = ms => { raf = requestAnimationFrame(pas); if (ms - der < 1000 / ips - 4) return; der = ms;
    const { l, h } = preparer(canvas, c); if (l && h) dessiner(c, l, h, Math.max(0, ms - t0) / 1000) };
  raf = requestAnimationFrame(pas);
  return { arreter: () => cancelAnimationFrame(raf) };
}

const TUTO = [
  ['La feuille se plie', 'Regarde bien les plis, puis où tombe la pince : elle traverse toutes les épaisseurs de papier.'],
  ['Déplie-la dans ta tête', 'Touche tous les endroits où il y aura un trou une fois la feuille dépliée, puis valide.'],
  ['Gare aux épaisseurs', 'Là où rien n’est rabattu, un coup ne fait qu’un trou. Un trou faux ou oublié, et la feuille est ratée !']
];

function partie({ canvas, mode, niveau, signaler }) {
  const c = canvas.getContext('2d'), P = new C.Partie(mode, niveau), survie = P.survie, K = charte(canvas, { jeu: '#ff85dc' });
  const H = horloge({ duree: DUREE, signaler: survie ? null : signaler });
  canvas.style.touchAction = 'manipulation';
  let raf = 0, avant = performance.now(), t = 0, t0 = 0, touche = 0;   // t : horloge d'animation (s), arrêtée en pause
  let phase = 'montre', enPause = false, arret = false, finie = false, res = null, tour = null, efface = false, repere = '';
  const feuilles = [];

  const nouvelle = () => {
    if (arret || P.finieNiveaux) return finir();
    const F = P.suivante(); phase = 'montre'; t0 = t + DEBUT; res = null; efface = P.p.eff;
    repere = survie ? `Feuille ${P.palier + 1} / ${C.MONTEE}` : `Feuille ${P.jouees + 1} / ${C.FEUILLES}`;
    tour = { L: P.niveau, plis: F.plis.map(p => [...p.n.map(v => Math.sign(v)), Math.round(p.d * 100) / 100]), coups: F.coups, n: F.trous.size, res: 'fin' };
    feuilles.push(tour);
  };
  const valider = () => {
    if (enPause || finie) return;
    if (phase === 'corrige') { if (t - t0 > D.dureeDepli(P.F)) nouvelle(); return }
    if (phase !== 'jeu' || !P.coches.size) return;
    res = P.valider();
    Object.assign(tour, { res: res.ok ? 'ok' : 'err', ok: res.justes.length, faux: res.faux.length, oublies: res.oublies.length, t: Math.round((t - t0) * 10) / 10 });
    phase = 'corrige'; t0 = t;
    if (res.ok) { signaler('reussite', { niveau: res.niveau }); if (res.monte) signaler('niveau', { niveau: res.monte }) }   // niveau 21 : victoire
    else { signaler('erreur'); if (survie) signaler('vie') }
  };
  const toucher = e => {
    if (enPause || finie || phase === 'montre') return;
    const { x, y } = pointeur(canvas, e), M = D.miseEnPage(canvas.clientWidth, canvas.clientHeight, P.F.g);
    touche = t;
    if (surBouton(M.bouton, x, y)) return valider();
    if (phase === 'jeu') P.cocher(Math.floor((y - M.y) / M.s), Math.floor((x - M.x) / M.s));
  };
  const clavier = e => { if (e.key === 'Enter' && !e.repeat) valider() };
  canvas.addEventListener('pointerdown', toucher); addEventListener('keydown', clavier);

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    signaler('fin', { stats: [{ nom: 'Feuilles justes', valeur: survie ? String(P.reussies) : `${P.reussies} / ${C.FEUILLES}` }, { nom: 'Trous trouvés', valeur: String(P.trouves) }], journal: { v: VERSION, mode, feuilles } });
  }
  const boucle = ms => {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      if (phase === 'montre' && t - t0 > D.dureeMontre(P.F)) { phase = 'jeu'; t0 = touche = t }
      if (!survie && H.avancer(dt, phase === 'jeu')) arret = true;
      if (arret && phase === 'jeu' && t - touche > ABSENT) return finir();
      // feuille juste : la suivante vient seule ; ratée : le joueur regarde la réponse et touche « Feuille suivante »
      if (phase === 'corrige' && (res.ok || arret || P.finieNiveaux) && t - t0 > D.dureeDepli(P.F) + (res.ok ? APRES : 2 * APRES)) nouvelle();
    }
    if (finie) return;
    const { l, h } = preparer(canvas, c);
    D.scene(c, l, h, { F: P.F, phase, u: t - t0, t, coches: P.coches, juste: res?.ok, efface, police: K.police, repere });
    if (phase === 'jeu' || phase === 'corrige' && !res.ok && !arret && !P.finieNiveaux)
      dessinerBouton(c, { ...D.miseEnPage(l, h, P.F.g).bouton, texte: phase === 'jeu' ? 'Valider' : 'Feuille suivante' }, { actif: phase === 'corrige' || P.coches.size > 0, couleurs: K });
    raf = requestAnimationFrame(boucle);
  };

  if (survie) signaler('niveau', { niveau: P.niveau });
  nouvelle(); raf = requestAnimationFrame(boucle);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now(); if (phase === 'montre') t0 = t + DEBUT },   // feuille remontrée depuis le début (fiche §3)
    // Fin demandée par le cadre (plus de vie, victoire, temps) : la correction en cours se termine, puis fin.
    terminer() { arret = true; if (phase === 'montre') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', clavier) },
    redimensionner() {}
  };
}

export default {
  id: 'confettis',
  nom: 'Confettis',
  categorie: 'vis',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Déplie la feuille dans ta tête.',
  couleur: { nuit: '#ff85dc', jour: '#a81d86', contraste: '#ff8ae2' },
  vie: `<path d="${D.VIE}"/>`,
  tutoriel: TUTO.map(([titre, texte], k) => ({ titre, texte, dessin: cv => animer(cv, (c, l, h, t) => { D.fond(c, l, h); D.tutoriel(c, l, h, k, t) }) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 8 feuilles, 2 min.' },
    survie: { nom: 'Fiesta', objectif: 'Jusqu’où tiendras-tu ? Une feuille ratée coûte une vie. 3 vies.', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  seuilAu: () => C.FEUILLES,
  decor: cv => animer(cv, (c, l, h, t) => D.fond(c, l, h, t, false)),
  vignette: cv => animer(cv, D.vignette, 30),
  partie
};
