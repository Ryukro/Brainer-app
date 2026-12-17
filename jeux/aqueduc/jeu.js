// Aqueduc — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/aqueduc/fiche.md ; référence visuelle : jeux/aqueduc/maquette.html.
// Logique pure dans coeur.js (niveaux, génération, écoulement, déroulé) ; rendu dans dessin.js (validé par la maquette) ;
// ici : décor, vignette, tutoriel, partie et signaux au cadre. Le cadre tient le bandeau, le minuteur de 2 minutes (Niveaux),
// les vies, la série, le score, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { entier } from '../../app/commun/hasard.js';

const VERSION = '0.1.2';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const RELIE = 1.0;         // l'eau court jusqu'aux bassins avant le réseau suivant (s)
const DEBORDE = 2.8;       // débordement : l'eau suit les canaux reliés (1,6 s), noie la grille, se retire
const HAUT = 40;           // bandeau de consigne au-dessus de la grille (px)
const DUREE = 120;         // Niveaux : 2 minutes (le minuteur du bandeau est tenu par le cadre)
const PRESSION = 30;       // Niveaux : la pression monte dans la noria pendant les 30 dernières secondes

// Boucle d'animation commune (décor, vignette, tutoriel) : dessin(c, l, h, t) à chaque image, pas plus de `ips` images par seconde.
function anime(canvas, dessin, ips = 60) {
  const c = canvas.getContext('2d'); let raf = 0, der = -1;
  const image = ms => {
    raf = requestAnimationFrame(image);
    if (ms - der < 1000 / ips - 2) return; der = ms;
    const { l, h } = preparer(canvas, c); if (l > 0 && h > 0) dessin(c, l, h, ms / 1000);
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf), redimensionner: () => { der = -1 } };
}

// ---------- Décor : un grand réseau relié, l'eau part de la noria et court jusqu'aux bassins, puis un autre (8 s) ----------
function decor(canvas) {
  let g = null, ecoul = null, debut = -99;
  return anime(canvas, (c, l, h, t) => {
    if (t - debut > 8) {
      debut = t; g = C.generer(9, entier(2 ** 31)); g.masques = g.solution; ecoul = C.couler(g);
    }
    D.fond(c, l, h);
    c.globalAlpha = 0.85; D.partie(c, l, h, { grille: g, ...D.debord(ecoul, Math.min(0.55, (t - debut) / 6)), fini: t - debut > 3.3, t }); c.globalAlpha = 1;
  }, 30);
}

// ---------- Vignette : la tuile du hub (≈ 100 × 84), boucle de 4 s ----------
const vignette = canvas => anime(canvas, (c, l, h, t) => { const k = Math.min(l / 102, h / 84); c.save(); c.translate((l - 102 * k) / 2, (h - 84 * k) / 2); c.scale(k, k); D.vignette(c, 102, 84, t); c.restore() }, 30);

// ---------- Tutoriel (fiche §6) : 3 cartes illustrées par le rendu du jeu ----------
const TUTO = [
  { titre: 'Le but', texte: 'Amenez l’eau de la noria à tous les bassins.' },
  { titre: 'Le geste', texte: 'Touchez une dalle pour la tourner ; celles à équerres de fer ne bougent pas.' },
  { titre: 'Aucune fuite', texte: 'Chaque canal mouillé doit mener à un autre canal ou à un bassin.' }
];
const carteTuto = k => canvas => anime(canvas, (c, l, h, t) => { D.fond(c, l, h); D.variante(c, l, h, 200 + k, t) }, 30);

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau, entier(2 ** 31)), survie = P.survie;
  const K = charte(canvas, { jeu: '#5ee0e6' });
  canvas.style.touchAction = 'manipulation';

  let raf = 0, avant = performance.now(), t = 0;   // t : temps d'animation (s), arrêté en pause ; en Niveaux, suit le minuteur du cadre
  let enPause = false, arret = false, finie = false;
  let phase = 'jeu', t0 = 0, ecoule = 0, ecoul = null, dernierTemps = -1;   // jeu | relie | deborde ; ecoule : temps de crue (s)
  const anim = new Map(), rounds = []; let tour = null, curseur = -1, geo = null;

  const nouveauReseau = () => {
    if (arret || P.finieNiveaux || P.niveau > C.NIVEAU_MAX) return finir();
    P.reseauSuivant(); anim.clear(); phase = 'jeu'; ecoule = 0;
    const p = P.p, g = P.g;
    tour = { niv: P.niveau, c: g.c, r: g.r, b: g.bassins.length, d: p.d, min: g.min, q0: P.quarts, t, res: null };
    rounds.push(tour);
    if (curseur >= g.c * g.r) curseur = -1;
  };

  // Journal (fiche §7) : par réseau, niveau, grille, bassins, dalles, quarts de tour minimaux et faits, temps, issue.
  const clore = res => { Object.assign(tour, { res, quarts: P.quarts - tour.q0, ms: Math.round((t - tour.t) * 1000) }); delete tour.q0 };
  const relier = () => {
    const r = P.valider();
    clore('ok');
    signaler('reussite', { niveau: r.niveau });
    if (r.monte) signaler('niveau', { niveau: P.niveau });   // niveau 21 : le cadre déclare la victoire ; saut : montée rapide
    if (r.saut) tour.saut = true;
    phase = 'relie'; t0 = t;
  };

  // Débordement : en Crue, la crue d'un réseau a débordé (une erreur, une vie) ; en Niveaux, les 2 minutes sont écoulées
  // (pas de vie en jeu : le réseau en cours déborde, puis la partie se termine).
  const deborder = (crue = true) => {
    ecoul = P.deborder(); phase = 'deborde'; t0 = t;
    clore(crue ? 'crue' : 'fin');
    if (crue) { signaler('erreur'); signaler('vie') }
    if (vibrations) try { navigator.vibrate?.(200) } catch {}
  };

  const tournerCase = i => {
    if (enPause || finie || phase !== 'jeu' || i < 0) return;
    if (!P.tourner(i)) return;
    anim.set(i, t);
    if (P.relie) relier();
  };
  const caseSous = (x, y) => {
    if (!geo) return -1;
    const q = Math.floor((x - geo.ox) / geo.s), r = Math.floor((y - HAUT - geo.oy) / geo.s);
    return q < 0 || r < 0 || q >= geo.c || r >= geo.r ? -1 : r * geo.c + q;
  };
  const toucher = e => { const { x, y } = pointeur(canvas, e); curseur = -1; tournerCase(caseSous(x, y)) };
  // Clavier : flèches pour choisir la dalle, Espace ou Entrée pour la tourner (Échap : pause, tenue par le cadre)
  const clavier = e => {
    if (enPause || finie || !P.g) return;
    const { c: C2, r: R } = P.g, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); if (curseur < 0) curseur = 0; const q = Math.min(C2 - 1, Math.max(0, curseur % C2 + d[0])), r = Math.min(R - 1, Math.max(0, Math.floor(curseur / C2) + d[1])); curseur = r * C2 + q }
    else if ((e.key === ' ' || e.key === 'Enter') && curseur >= 0) { e.preventDefault(); tournerCase(curseur) }
  };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', clavier);

  const consigne = () => phase === 'relie' ? 'Relié !' : phase === 'deborde' ? (survie ? 'Crue : une vie perdue' : 'Temps écoulé : ça déborde !')
    : survie ? `Niveau ${P.niveau} · ${P.justesNiveau} / ${C.MONTEE}` + (!P.fautePalier && P.niveau + 2 <= C.SAUT_MAX ? ' · sans crue : saut' : '')
    : `Réseau ${Math.min(P.relies + 1, C.RESEAUX)} / ${C.RESEAUX}`;

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      if (phase === 'jeu' && survie) {
        ecoule += dt;
        const crue = P.p.crue;
        if (t - dernierTemps > 0.1) { dernierTemps = t; signaler('temps', { restant: Math.max(0, crue - ecoule) * 1000, total: crue * 1000 }) }
        if (ecoule >= crue) deborder();
      }
      if (phase === 'relie' && t - t0 > RELIE) nouveauReseau();
      if (phase === 'deborde' && t - t0 > DEBORDE) nouveauReseau();
    }
    if (finie) return;
    const { l, h } = preparer(canvas, c);
    D.fond(c, l, h);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4ead8'; c.font = `600 17px ${K.police}`;
    c.fillText(consigne(), l / 2, HAUT / 2);

    c.save(); c.translate(0, HAUT);
    const g = P.g, q = phase === 'deborde' ? Math.min(1, (t - t0) / 1.6) : -1;
    const eau = q >= 0 ? D.debord(ecoul, q) : P.eau;
    geo = D.partie(c, l, h - HAUT, { grille: g, ...eau, fini: phase === 'relie', anim, t,
      crueP: phase !== 'jeu' ? null : survie ? Math.min(1, ecoule / P.p.crue) : t > DUREE - PRESSION ? Math.min(1, (t - DUREE + PRESSION) / PRESSION) : null,
      secousse: q >= 0.55 && t - t0 < 2.2 ? Math.sin(t * 60) * 4 : 0 });
    if (curseur >= 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(geo.ox + (curseur % geo.c) * geo.s + 2, geo.oy + Math.floor(curseur / geo.c) * geo.s + 2, geo.s - 4, geo.s - 4) }
    c.restore();
    if (phase === 'deborde') D.inonde(c, l, h, q >= 0.55 ? Math.min(1.1, (q - 0.55) / 0.45 * 1.1) - Math.max(0, (t - t0 - 2) / 0.8) * 1.1 : 0, t);
    raf = requestAnimationFrame(dessiner);
  };

  // Après une partie perdue sur un réseau (temps écoulé ou dernière crue) : la dernière image montre la solution, avec un halo sur
  // les dalles du réseau que le joueur n'avait pas bien tournées. Le cadre la laisse voir quand on touche hors de la carte de fin.
  let manquees = null;
  const dessinerSolution = () => {
    const g = P.g, { l, h } = preparer(canvas, c), sol = { ...g, masques: g.solution };
    D.fond(c, l, h);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4ead8'; c.font = `600 17px ${K.police}`;
    c.fillText(manquees.length ? `La solution · ${manquees.length} dalle${manquees.length > 1 ? 's' : ''} à tourner` : 'La solution', l / 2, HAUT / 2);
    c.save(); c.translate(0, HAUT);
    const G = D.partie(c, l, h - HAUT, { grille: sol, ...C.couler(sol), fini: true, t });
    for (const i of manquees) {   // halo : contour blanc épais et lueur d'eau, lisible sans la couleur
      const x = G.ox + (i % G.c) * G.s, y = G.oy + Math.floor(i / G.c) * G.s;
      c.save(); c.shadowColor = '#5ee0e6'; c.shadowBlur = G.s * 0.4; c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(3, G.s * 0.08);
      c.beginPath(); c.roundRect(x + 3, y + 3, G.s - 6, G.s - 6, G.s * 0.14); c.stroke(); c.restore();
    }
    c.restore();
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    if (P.g && tour && tour.res !== 'ok') {   // réseau perdu : la solution reste dessinée sous l'écran de fin
      const g = P.g, mouille = C.couler({ ...g, masques: g.solution }).eau;
      manquees = g.masques.map((m, i) => mouille[i] && !g.fixe[i] && !g.pont[i] && g.solution[i] !== C.PONT && m !== g.solution[i] ? i : -1).filter(i => i >= 0);
      dessinerSolution();
    }
    if (tour && !tour.res) clore('fin');
    const faits = rounds.filter(x => x.res === 'ok'), moy = faits.length ? faits.reduce((s, x) => s + x.ms, 0) / faits.length / 1000 : 0;
    const stats = [{ nom: 'Réseaux reliés', valeur: String(P.relies) }, { nom: 'Temps par réseau', valeur: faits.length ? `${moy.toFixed(1).replace('.', ',')} s` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, rounds } });
  }

  if (survie) signaler('niveau', { niveau: P.niveau });
  nouveauReseau();
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (temps écoulé, plus de vie, victoire) : l'animation en cours se termine, puis fin.
    // Niveaux, temps écoulé : le réseau en cours déborde d'abord (même animation qu'en Crue), puis fin.
    terminer() { arret = true; if (phase === 'jeu') { if (!survie && P.g) deborder(false); else finir() } },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', clavier) },
    redimensionner() { if (finie && manquees) dessinerSolution() }
  };
}

export default {
  id: 'aqueduc',
  nom: 'Aqueduc',
  categorie: 'rai',
  version: '0.1.2',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Fais couler l’eau jusqu’à chaque bassin, sans fuite.',
  couleur: { nuit: '#5ee0e6', jour: '#0b6e78', contraste: '#4fe3f0' },
  vie: `<path fill-rule="evenodd" d="${D.VIE}"/>`,
  tutoriel: TUTO.map((x, k) => ({ ...x, dessin: carteTuto(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 5 réseaux, 2 min.' },
    survie: { nom: 'Crue', objectif: 'Jusqu’où tiendras-tu ? Chaque réseau doit être relié avant que la noria déborde. 3 réseaux font monter d’un niveau, sans crue on saute le suivant. 3 vies.', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX.slice(0, 10),
  seuilAu: () => C.RESEAUX,
  decor,
  vignette,
  partie
};
