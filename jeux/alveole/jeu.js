// Alvéole — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/alveole/fiche.md ; référence visuelle : jeux/alveole/maquette.html.
// Logique pure dans coeur.js (niveaux, géométrie, toucher, motifs, règles) ; ici : dessins, décor, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score (100 × niveau par grille, 500 en Essaim), la pause, la fin et les stats.
import * as C from './coeur.js';
import { horloge } from '../../app/commun/horloge.js';                 // briques communes (REGLES.md §9)
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';
import { dessinerBouton, surBouton } from '../../app/commun/bouton.js';

const VERSION = '0.1.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const PRE = 0.4;           // cadre vide avant l'affichage (s)
const ECOULE = 1.0;        // le miel s'écoule (fiche §2), horloge gelée
const CORR_OK = 0.7, CORR_ERR = 1.2;   // correction affichée (fiche §3)
const TRANSITION = 0.6;    // entre deux grilles, horloge gelée
const SECOUSSE = 0.3;      // les fausses tremblent au début de la correction
const DUREE = 120;         // Niveaux : 2 minutes de jeu, comptées pendant l'affichage et la saisie

// ---------- Couleurs du décor (fixes : le décor ne change pas avec l'apparence, REGLES.md §7) ----------
const D = { cire: '#e7b55c', creux: '#3b220c', clair: '#ffe9a8', rose: '#ffb39f', sombre: '#140b05',
  couvercle: '#ffd27a', couvercleBord: '#b9852f', couvercleCoeur: '#ffe7ad', couvercleTrait: '#d9ad5c', texte: '#fbefd9', sous: '#e0c79c' };

// ---------- Dessins partagés : alvéole et ses 6 états, abeille, fond ----------
// Forme intérieure d'une alvéole de rayon R (rayon de la case, coeur.geometrie) : hexagone ou carré arrondi.
const interieur = (forme, R) => (forme === 'h' ? R * 0.93 : R * 0.88);
function chemin(c, forme, x, y, r) {
  c.beginPath();
  if (forme === 'h') { for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k - Math.PI / 2; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) } c.closePath(); return }
  const q = r * 0.18;
  c.moveTo(x - r + q, y - r); c.arcTo(x + r, y - r, x + r, y + r, q); c.arcTo(x + r, y + r, x - r, y + r, q);
  c.arcTo(x - r, y + r, x - r, y - r, q); c.arcTo(x - r, y - r, x + r, y - r, q); c.closePath();
}
const perimetre = (forme, r) => (forme === 'h' ? 6 : 8) * r;   // côté de l'hexagone = r ; du carré = 2r

function miel(c, forme, x, y, r, alpha = 1, dy = 0) {
  if (alpha <= 0) return;
  c.save(); chemin(c, forme, x, y, r); c.clip();
  c.globalAlpha = alpha; c.translate(0, dy);
  const g = c.createRadialGradient(x - r * 0.2, y - r * 0.3, 0, x, y, r * 1.5);
  g.addColorStop(0, '#ffe08a'); g.addColorStop(0.55, '#ffb23e'); g.addColorStop(1, '#d9760f');
  c.fillStyle = g; chemin(c, forme, x, y, r); c.fill();
  c.globalAlpha = alpha * 0.45 * (dy ? Math.max(0, 1 - dy / (r * 2)) : 1);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * 0.28, y - r * 0.34, r * 0.3, r * 0.16, 0, 0, 7); c.fill();
  c.restore();
}
function anneau(c, forme, x, y, r, couleur, epaisseur, tirets) {
  c.save(); c.strokeStyle = couleur; c.lineWidth = epaisseur;
  // bord brisé : 2 tirets par côté, centrés sur les coins et le milieu des côtés, le long du contour (sans rotation)
  if (tirets) { const seg = perimetre(forme, r) / (forme === 'h' ? 12 : 8); c.setLineDash([seg * 0.55, seg * 0.45]); c.lineDashOffset = seg * 0.275 }
  chemin(c, forme, x, y, r); c.stroke(); c.restore();
}

// Une alvéole dans l'état e (fiche §2) : vide | pleine | cochee | juste | fausse | oubliee.
// o : { t (horloge d'animation, pour le clignotement), ecoule (0 à 1 : le miel s'en va) }.
function alveole(c, forme, x, y, R, e, o = {}) {
  const r = interieur(forme, R);
  chemin(c, forme, x, y, r); c.fillStyle = D.creux; c.fill();
  if (e === 'pleine' || e === 'juste') miel(c, forme, x, y, r, 1, o.ecoule ? o.ecoule ** 2 * r * 2.1 : 0);
  if (e === 'oubliee') miel(c, forme, x, y, r, 0.15 + 0.65 * (0.5 + 0.5 * Math.sin(((o.t || 0) * 2 * Math.PI) / 1.1)));
  if (e === 'fausse') { chemin(c, forme, x, y, r * 0.9); c.globalAlpha = 0.75; c.fillStyle = D.sombre; c.fill(); c.globalAlpha = 1 }
  chemin(c, forme, x, y, r); c.strokeStyle = D.cire; c.lineWidth = Math.max(1.2, r * 0.11); c.stroke();
  if (e === 'juste') {   // alvéole scellée : opercule doré bombé
    chemin(c, forme, x, y, r * 0.78); c.fillStyle = D.couvercle; c.fill(); c.strokeStyle = D.couvercleBord; c.lineWidth = Math.max(1, r * 0.07); c.stroke();
    chemin(c, forme, x, y, r * 0.5); c.fillStyle = D.couvercleCoeur; c.fill(); c.strokeStyle = D.couvercleTrait; c.lineWidth = Math.max(1, r * 0.05); c.stroke();
    c.globalAlpha = 0.6; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - r * 0.18, y - r * 0.22, r * 0.24, r * 0.12, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  if (e === 'cochee' || e === 'juste') anneau(c, forme, x, y, r * 0.86, D.clair, r * 0.2);   // bord épais : « ton choix »
  if (e === 'cochee') { c.fillStyle = D.clair; c.beginPath(); c.arc(x, y, r * 0.16, 0, 7); c.fill() }
  if (e === 'fausse') anneau(c, forme, x, y, r * 0.86, D.rose, r * 0.2, true);             // bord brisé
}
// Goutte qui tombe sous une alvéole pendant l'écoulement (p : 0 à 1).
function goutte(c, forme, x, y, R, p) {
  const r = interieur(forme, R);
  c.globalAlpha = Math.max(0, p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85);
  c.fillStyle = '#ffb23e'; c.beginPath(); c.ellipse(x, y + r * (0.9 + p * 2.4), r * 0.16, r * 0.24, 0, 0, 7); c.fill();
  c.globalAlpha = 1;
}

// Abeille (vers la droite), taille s (≈ 1 : 34 px de long), battement d'ailes avec t.
function abeille(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const b = 0.35 + 0.65 * Math.abs(Math.sin(t * 35));
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-2, -9 + 8 * (1 - b), 6, 8 * b, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(4, -9 + 7 * (1 - b), 5, 7 * b, 0, 0, 7); c.fill();
  c.fillStyle = '#f4b62c'; c.strokeStyle = '#3a2208'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 11, 7.5, 0, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = '#2a1605'; c.lineWidth = 3; c.beginPath(); c.moveTo(-3, -7); c.lineTo(-3, 7); c.moveTo(3, -7); c.lineTo(3, 7); c.stroke();
  c.fillStyle = '#2a1605'; c.beginPath(); c.arc(11, -1, 4, 0, 7); c.fill();
  c.restore();
}

// Fond de ruche (zone de jeu, décor, tutoriel).
function fond(c, l, h) {
  const g = c.createRadialGradient(l / 2, h * 0.08, 0, l / 2, h * 0.08, Math.max(l, h) * 0.9);
  g.addColorStop(0, '#6b3d0f'); g.addColorStop(0.55, '#2a1607'); g.addColorStop(1, '#140a03');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
}

// ---------- Décor : un grand rayon où des alvéoles se remplissent, des abeilles passent ----------
function decor(canvas) {
  const c = canvas.getContext('2d');
  const pleines = new Set(), vols = Array.from({ length: 4 }, (_, j) => ({ y: 0.18 + j * 0.15, v: 1 / (7 + j * 2.3), p: j * 0.27, a: 8 + j * 6 }));
  const alpha = Array.from({ length: 400 }, () => 0.35 + Math.random() * 0.5);
  for (let k = 0; k < 60; k++) pleines.add(Math.floor(Math.random() * 400));
  let raf = 0, bascule = 0;
  const dessiner = ms => {
    const t = ms / 1000, { l, h } = preparer(canvas, c);
    fond(c, l, h);
    const w = Math.max(30, l / 10.3), R = w / Math.sqrt(3), cols = Math.ceil(l / w) + 1, ligs = Math.ceil(h / (1.5 * R)) + 1;
    if (t - bascule > 0.7) { bascule = t; for (let k = 0; k < 3; k++) { const i = Math.floor(Math.random() * cols * ligs); pleines.has(i) ? pleines.delete(i) : pleines.add(i) } }
    for (let r = 0; r < ligs; r++) for (let q = 0; q < cols; q++) {
      const i = r * cols + q, x = w * q + (r % 2 ? w / 2 : 0), y = R + r * 1.5 * R;
      c.globalAlpha = alpha[i % alpha.length]; chemin(c, 'h', x, y, R * 0.92);
      c.fillStyle = pleines.has(i) ? '#c97a1c' : D.creux; c.fill(); c.strokeStyle = '#a8742e'; c.lineWidth = 1.4; c.stroke();
    }
    c.globalAlpha = 1;
    for (const v of vols) abeille(c, (((t * v.v + v.p) % 1) * 1.3 - 0.15) * l, (v.y + 0.025 * Math.sin(t * 1.3 + v.a)) * h, Math.max(0.8, l / 360), t);
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Tutoriel : 3 cartes sur un cadre carré 4 × 4 (fiche §6) ----------
const TUTO = [
  { titre: 'Regarde', texte: 'Des alvéoles se remplissent de miel un court instant. Retiens lesquelles.', etats: { 1: 'pleine', 6: 'pleine', 11: 'pleine' } },
  { titre: 'Recoche', texte: 'Quand le miel s’est écoulé, touche celles qui étaient pleines, puis Valider. Touche encore pour décocher.', etats: { 1: 'cochee', 6: 'cochee' }, compte: '2 / 3' },
  { titre: 'Marque des points', texte: 'Une grille rapporte si elle est entière et juste. Une erreur montre la solution : bord brisé pour une fausse, miel qui clignote pour une oubliée.', etats: { 1: 'juste', 6: 'juste', 12: 'fausse', 11: 'oubliee' } }
];
function carteTuto(k) {
  return canvas => {
    const c = canvas.getContext('2d');
    const dessiner = () => {
      const { l, h } = preparer(canvas, c);
      fond(c, l, h);
      const W = C.largeurPour(4, 4, 'c', l * 0.9, h * 0.84), g = C.geometrie(4, 4, 'c', W), ox = (l - W) / 2, oy = (h - g.h) / 2;
      g.cases.forEach((a, i) => alveole(c, 'c', ox + a.x, oy + a.y, a.r, TUTO[k].etats[i] || 'vide', { t: 0.27 }));
      if (TUTO[k].compte) { c.fillStyle = D.texte; c.font = `600 ${Math.round(Math.max(14, h * 0.07))}px Fredoka, system-ui, sans-serif`; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(TUTO[k].compte, l - 10, 8) }
    };
    dessiner();
    return { redimensionner: dessiner };
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau);
  const survie = P.survie;
  canvas.style.touchAction = 'manipulation';
  const K = charte(canvas, { jeu: '#ffb44a' });

  let raf = 0, avant = performance.now(), t = 0;     // t : temps d'animation (s), arrêté en pause
  let enPause = false, arret = false, finie = false;
  const H = horloge({ duree: DUREE, signaler: survie ? null : signaler });   // Niveaux : temps de jeu, gelé hors affichage et saisie
  let phase = 'transition', t0 = 0, fini = 0.3, attente = 0;   // montre | ecoule | saisie | corr | transition
  let corr = null, refus = -9;                       // résultat affiché ; dernier refus (compteur qui tremble)
  const rounds = [];
  let tour = null;

  // Mise en page : consigne en haut, cadre au milieu, compteur et Valider en bas.
  let M = {}, G = null;
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, haut = 56, bas = 54 + 16 + 22;
    const p = P.p, W = C.largeurPour(p.col, p.lig, p.forme, l - 24, h - haut - bas - 12);
    G = C.geometrie(p.col, p.lig, p.forme, W);
    M = { l, h, ox: (l - W) / 2, oy: haut + (h - haut - bas - G.h) / 2, forme: p.forme,
      bouton: { x: 16 + 90, y: h - 22 - 54, l: l - 32 - 90, h: 54, texte: 'Valider' }, compteur: { x: 16 + 45, y: h - 22 - 27 } };
  };
  mettreEnPage();
  const centre = i => ({ x: M.ox + G.cases[i].x, y: M.oy + G.cases[i].y, R: G.cases[i].r });

  const nouvelleGrille = () => {
    if (arret || P.finieNiveaux) return finir();
    P.grilleSuivante(); mettreEnPage();
    const p = P.p;
    tour = { t: H.instant, lvl: P.niveau, c: p.col, l: p.lig, f: p.forme, n: p.n, aff: p.t, motif: [...P.motif], taps: [] };
    rounds.push(tour);
    phase = 'montre'; t0 = t; fini = t + PRE + p.t;
  };

  const valider = () => {
    if (enPause || finie || phase !== 'saisie' || !P.peutValider) return;
    const rep = [...P.coches].sort((a, b) => a - b);
    const r = P.valider();
    Object.assign(tour, { val: H.instant, rep, res: r.ok ? 'ok' : 'err', fausses: r.fausses.length, oubliees: r.oubliees.length, end: H.instant });
    corr = r; phase = 'corr'; t0 = t; fini = t + (r.ok ? CORR_OK : CORR_ERR);
    if (r.ok) {
      signaler('reussite', { niveau: r.niveau });
      if (r.monte) signaler('niveau', { niveau: P.niveau });   // niveau 21 : le cadre déclare la victoire
    } else {
      signaler('erreur');
      if (survie) signaler('vie');
    }
  };

  const toucher = e => {
    if (enPause || finie) return;
    const { x, y } = pointeur(canvas, e);
    if (surBouton(M.bouton, x, y)) return valider();
    if (phase !== 'saisie') return;
    const i = C.plusProche(G.cases, x - M.ox, y - M.oy);
    if (i < 0) return;
    const r = P.cocher(i);
    attente = t;
    if (r === 'refus') { refus = t; return }
    tour.taps.push([H.instant, i, r === 'coche' ? 1 : 0]);
  };
  const clavier = e => { if (e.key === 'Enter') valider() };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', clavier);

  const avancer = () => {
    if (t < fini) return;
    if (phase === 'montre') { phase = 'ecoule'; t0 = t; fini = t + ECOULE; return }
    if (phase === 'ecoule') { phase = 'saisie'; attente = t; return }
    if (phase === 'corr') { phase = 'transition'; corr = null; t0 = t; fini = t + TRANSITION; return }
    if (phase === 'transition') nouvelleGrille();
  };

  // État de chaque alvéole selon la phase.
  const etatDe = i => {
    if (phase === 'montre') return t >= t0 + PRE && P.motif.includes(i) ? 'pleine' : 'vide';
    if (phase === 'ecoule') return P.motif.includes(i) ? 'pleine' : 'vide';
    if (phase === 'saisie') return P.coches.has(i) ? 'cochee' : 'vide';
    if (phase === 'corr' && corr) return corr.justes.includes(i) ? 'juste' : corr.fausses.includes(i) ? 'fausse' : corr.oubliees.includes(i) ? 'oubliee' : 'vide';
    return 'vide';
  };
  const consigne = () => phase === 'montre' || phase === 'ecoule' ? 'Regarde…' : phase === 'saisie' ? 'À toi' : phase === 'corr' ? (corr?.ok ? 'Juste !' : 'Raté') : '';

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      if (!survie && H.avancer(dt, phase === 'montre' || phase === 'saisie')) arret = true;
      avancer();
      // temps écoulé et joueur absent : la grille en cours n'est pas attendue plus de 8 s
      if (arret && phase === 'saisie' && t - attente > 8) { tour.res = 'fin'; tour.end = H.instant; return finir() }
    }
    if (finie) return;
    preparer(canvas, c);
    fond(c, M.l, M.h);

    // consigne et repère
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = D.texte; c.font = `600 20px ${K.police}`; c.fillText(consigne(), M.l / 2, 22);
    c.fillStyle = D.sous; c.font = `500 13px ${K.police}`;
    c.fillText(survie ? `${P.p.col} × ${P.p.lig} · ${P.p.n} alvéoles` : `Grille ${Math.min(rounds.length, C.GRILLES)} / ${C.GRILLES}`, M.l / 2, 44);

    // cadre
    const p = phase === 'ecoule' ? (t - t0) / ECOULE : 0, tremble = phase === 'corr' && t - t0 < SECOUSSE;
    G.cases.forEach((_, i) => {
      const { x, y, R } = centre(i), e = etatDe(i);
      const dx = tremble && e === 'fausse' ? Math.sin((t - t0) * 70) * R * 0.08 * (1 - (t - t0) / SECOUSSE) : 0;
      alveole(c, M.forme, x + dx, y, R, e, { t, ecoule: p });
    });
    if (phase === 'ecoule') for (const i of P.motif) { const { x, y, R } = centre(i); goutte(c, M.forme, x, y, R, p) }

    // compteur et Valider
    const k = phase === 'saisie' ? P.coches.size : phase === 'corr' && corr ? corr.justes.length + corr.fausses.length : 0;
    const sx = t - refus < 0.3 ? Math.sin((t - refus) * 60) * 6 : 0;
    c.fillStyle = D.texte; c.font = `600 22px ${K.police}`; c.fillText(`${k} / ${P.p.n}`, M.compteur.x + sx, M.compteur.y);
    dessinerBouton(c, M.bouton, { actif: phase === 'saisie' && P.peutValider, couleurs: K });
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    if (tour && !tour.res) { tour.res = 'fin'; tour.end = H.instant }
    const stats = [{ nom: 'Alvéoles justes', valeur: String(P.alveolesJustes) }, { nom: 'Plus grand motif', valeur: String(P.plusGrandMotif) }];
    signaler('fin', { stats, journal: { v: VERSION, rounds } });
  }

  if (survie) signaler('niveau', { niveau: P.niveau });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now(); if (phase === 'montre') { t0 = t; fini = t + PRE + P.p.t } },   // grille remontrée à la reprise (fiche §3)
    // Fin demandée par le cadre (temps écoulé, plus de vie, victoire) : la correction en cours se termine, puis fin.
    terminer() { arret = true; if (phase === 'transition' || phase === 'montre' || phase === 'ecoule') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', clavier) },
    redimensionner() { mettreEnPage() }
  };
}

export default {
  id: 'alveole',
  nom: 'Alvéole',
  categorie: 'mem',
  version: '0.1.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Retiens les alvéoles pleines de miel.',
  couleur: { nuit: '#ffb44a', jour: '#8c4f00', contraste: '#f5a623' },
  vie: '<path d="M12 2.2 20.5 7.1v9.8L12 21.8 3.5 16.9V7.1z"/>',
  tutoriel: TUTO.map((x, k) => ({ titre: x.titre, texte: x.texte, dessin: carteTuto(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 10 grilles, 2 min.' },
    survie: { nom: 'Essaim', objectif: 'Jusqu’où tiendras-tu ? Le cadre grandit toutes les 2 grilles justes. 3 vies.', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  seuilAu: () => C.GRILLES,
  decor,
  partie
};
