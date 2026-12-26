// Dérive — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/derive/fiche.md ; référence visuelle : jeux/derive/maquette.html.
// Logique pure dans coeur.js ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score de Rapides, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.1.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#ff9d5c', jour: '#a8480f', contraste: '#ff9a4d' };
const PASSAGE = { reussi: 3.4, perdu: 3.8 };   // Rapides : vague (niveau réussi) et rivière à sec (vie perdue), en s, horloge arrêtée
const PRET = 0.7, EFFET = 0.4, TEXTE = 0.64, GESTE = 30;   // « Prêt ? » (s), départ des feuilles (s), texte du retour (s), longueur du geste (px)
const TOUCHES = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];

// Dessin animé dans une toile du cadre : peindre(c, l, h, t), au plus une image toutes les `pas` ms
function animer(canvas, peindre, pas = 0) {
  const c = canvas.getContext('2d'); let raf = 0, avant = -1e9;
  const image = ms => {
    raf = requestAnimationFrame(image);
    if (ms - avant < pas) return;
    avant = ms; const { l, h } = preparer(canvas, c);
    if (l > 0 && h > 0) peindre(c, l, h, ms / 1000);
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf) };
}

function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit }), survie = mode === 'survie';
  const table = niveauxEssai('derive') || C.NIVEAUX;
  canvas.style.touchAction = 'none';
  let L = survie ? 1 : Math.min(10, Math.max(1, niveau)), tirer = C.essais(L, Math.random, table);
  const temps = horloge({ duree: survie ? 1e9 : 120, signaler: survie ? null : signaler }), v = C.valeur(L);
  const but = () => survie ? C.objRapides(L, table) : C.SEUILS[L - 1];   // bonnes réponses à atteindre
  let raf = 0, avant = performance.now(), t = 0, enPause = false, arret = false, finie = false;
  let g = null, age = 0, attente = PRET, pret = true;       // groupe affiché, son âge (s), délai avant le suivant
  let sortie = null, banniere = null, passage = null;       // groupe qui part et son texte ; annonce ; vague entre deux niveaux de Rapides
  let vies = 3, reste = C.MINUTE; const paliers = [];                 // Rapides : temps restant du niveau (s) ; tentatives, pour le journal
  let net = 0;                                              // bonnes réponses moins erreurs, jamais négatif
  let score = 0, serie = 0, justes = 0, sommeRt = 0, perte = false;
  let gagne = false;                                        // Niveaux : objectif atteint, la partie se termine
  let regle = null, pos = 0, aide = 0, rappel = 0;          // sélecteur : règle allumée, place, opacité, temps restant du rappel
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const journal = [];

  const nouveau = () => {
    const { l, h } = preparer(canvas, c), e = tirer();
    g = D.groupe(e, l, h); age = 0; pret = false; if (!regle) pos = e.type === 'verte' ? 0 : 1; regle = e.type; rappel = 0;
    journal.push({ t: temps.instant, lvl: L, type: e.type, pointe: e.pointe, derive: e.derive, piege: e.piege, change: e.change, aide: L <= C.AIDE_MAX, ans: -1, rt: null, res: 'fin' });
  };
  const partir = (ok, sens, texte) => { sortie = { g, t0: age, t: 0, ok, sens, texte }; g = null; attente = C.ENCHAINEMENT; if (!ok && L <= C.AIDE_MAX) attente = rappel = C.RAPPEL };
  const vibrer = motif => { if (vibrations) try { navigator.vibrate?.(motif) } catch (e) {} };   // réglage « Vibrations » du hub
  const point = () => C.valeur(L);                          // Rapides : le cadre ramène chaque réussite à 1 000 ÷ objectif (échelle de Survie)

  function repondre(d) {
    if (enPause || finie || arret || !g || age < C.TROP_TOT) return;
    const j = journal[journal.length - 1], ok = d === C.reponse(g);
    j.ans = d; j.rt = +age.toFixed(3); j.res = ok ? 'ok' : 'err';
    if (ok) {
      serie++; justes++; sommeRt += age;
      if (survie) {
        net++; partir(true, d, `✓ +${Math.round(1000 / but())}`); signaler('reussite', { niveau: L });
        if (net >= but()) monter();
      } else { net++; score = net * v; partir(true, d, `✓ +${Math.round(v)}`); if (C.atteint(score, L)) gagner(); signaler('reussite', { niveau: L, points: 0, score, serie }) }
    } else {
      if (d === (g.type === 'verte' ? g.derive : g.pointe)) j.autre = true;   // a suivi la règle de l'autre type
      const avait = net > 0; serie = 0; net = Math.max(0, net - 1); score = net * v;
      partir(false, d, `✕ −${Math.round(survie ? 1000 / but() : v)}`);
      signaler('erreur', survie ? {} : { score, serie: 0 });
      if (survie && avait) signaler('bonus', { points: -point() });   // la bonne réponse annulée est reprise
      vibrer(C.VIBRE.erreur);   // après le signal : remplace la vibration courte (60 ms) du cadre
    }
  }
  function gagner() {   // Niveaux : l'objectif arrête la partie avant les 2 minutes
    gagne = true; score = C.objectif(L); banniere = { texte: 'Niveau réussi !', t: 0 };
  }
  function manquer() {   // Rapides : minute écoulée, l'objectif n'est pas atteint
    paliers.push({ lvl: L, net, but: but(), s: C.MINUTE, ok: false });
    if (g) partir(false, 0, '✕ Temps écoulé'); perte = true; serie = 0;
    vies--; signaler('etat', { serie: 0 }); signaler('vie'); vibrer(C.VIBRE.vie);
    if (net && !arret) signaler('bonus', { points: -net * point() });   // le niveau recommence à zéro ; à la dernière vie, le niveau entamé reste compté
    passer({ perdu: true, vies, niveau: L, duree: PASSAGE.perdu });
  }
  function monter() {
    paliers.push({ lvl: L, net, but: but(), s: +(C.MINUTE - reste).toFixed(1), ok: true });
    const de = L, vers = L >= C.NIVEAU_MAX ? C.NIVEAU_MAX + 1 : C.suivant(L, !perte); perte = false;
    signaler('niveau', { niveau: vers });   // au-delà de 20 : le cadre déclare la victoire et appelle terminer()
    if (vers > C.NIVEAU_MAX) { arret = true; return }
    L = vers; tirer = C.essais(L, Math.random, table);
    passer({ niveau: L, saut: L - de > 1 ? L - 1 : 0, duree: PASSAGE.reussi });
  }
  function passer(q) { passage = { ...q, objectif: but(), t: 0 }; net = 0; reste = C.MINUTE; regle = null; aide = 0; rappel = 0; attente = 0.1 }

  // ---------- Saisie : un geste de 30 px n'importe où ; flèches du clavier ----------
  let doigt = null;
  const bas = e => { if (!e.isPrimary) return; doigt = pointeur(canvas, e); try { canvas.setPointerCapture(e.pointerId) } catch (er) {} };
  const bouge = e => {
    if (!doigt || !e.isPrimary) return;
    const p = pointeur(canvas, e), dx = p.x - doigt.x, dy = p.y - doigt.y;
    if (Math.hypot(dx, dy) < GESTE) return;
    doigt = null; repondre(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  };
  const haut = () => { doigt = null };
  const touche = e => { const d = TOUCHES.indexOf(e.key); if (d < 0 || enPause || finie) return; e.preventDefault(); if (!e.repeat) repondre(d) };
  canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', bouge);
  canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut);
  addEventListener('keydown', touche);

  // ---------- Boucle ----------
  function etape(dt) {
    t += dt;
    rappel = Math.max(0, rappel - dt);
    const cible = regle === 'orange' ? 1 : 0, va = regle && L <= C.AIDE_MAX ? 1 : 0;
    pos += Math.max(-dt * 9, Math.min(dt * 9, cible - pos)); aide += Math.max(-dt * 5, Math.min(dt * 5, va - aide));   // bascule en 0,11 s, apparition en 0,2 s
    if (sortie && (sortie.t += dt) >= TEXTE) sortie = null;
    if (banniere && (banniere.t += dt) >= 1.3) banniere = null;
    if (passage) { if (sortie && sortie.t < 0.22) return; if ((passage.t += dt) >= passage.duree * (arret ? 0.82 : 1)) { if (arret) return finir(); passage = null } return }   // la réponse se voit, puis la vague
    if (arret) { if (!sortie || sortie.t >= EFFET) finir(); return }   // le dernier groupe finit de partir
    if (gagne) { if (!banniere) finir(); return }   // l'horloge est arrêtée ; fin après l'annonce
    if (temps.avancer(dt, !pret)) return finir();
    if (survie && !pret) { reste -= dt; signaler('temps', { restant: Math.max(0, Math.round(reste * 1000)), total: C.MINUTE * 1000 }); if (reste <= 0) return manquer() }
    if (g) age += dt;
    else if ((attente -= dt) <= 0) nouveau();
  }
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    const { l, h } = preparer(canvas, c);
    D.eau(c, l, h, t);
    if (enPause) return;   // les feuilles sont cachées : pas de réflexion pendant la pause
    if (sortie && sortie.t < EFFET) D.dessinerGroupe(c, sortie.g, sortie.t0 + sortie.t, D.STYLE, { effet: sortie.ok ? 'emporte' : 'coule', p: sortie.t / EFFET, sens: sortie.sens });
    if (g) D.dessinerGroupe(c, g, age, D.STYLE);
    if (regle) D.selecteur(c, l, h, regle, { pos, alpha: aide, pulse: rappel > 0 ? 1 - rappel / C.RAPPEL : 0, fixe: calme, police: K.police });
    if (passage && passage.t > 0) return (passage.perdu ? D.asec : D.rapides)(c, l, h, passage.t / passage.duree, { ...passage, fixe: calme, couleur: COULEUR.nuit, police: K.police });
    if (sortie) { const p = sortie.t / TEXTE; D.marque(c, l / 2, h * 0.2 - p * 16, sortie.ok, sortie.texte, 30, 1 - D.lisse((p - 0.6) / 0.4)) }
    if (!passage) D.compteur(c, l, net, but(), { couleur: COULEUR.nuit, police: K.police, reste: survie ? reste : null });
    if (pret) {
      D.annonce(c, l / 2, h * 0.42, 'Prêt ?', '#e8f1fb', 1, 34, K.police);
      D.annonce(c, l / 2, h * 0.42 + 38, survie ? `Objectif : ${but()} en 1 min` : `Objectif : ${but()} bonnes réponses`, COULEUR.nuit, 1, 20, K.police);
    }
    if (banniere) {
      const a = D.lisse(banniere.t / 0.15) * (1 - D.lisse((banniere.t - 0.9) / 0.4));
      D.annonce(c, l / 2, h * 0.42, banniere.texte, COULEUR.nuit, a, 34, K.police);
    }
  }
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const stats = [{ nom: 'Bonnes réponses', valeur: String(justes) }, gagne ? { nom: 'Objectif atteint en', valeur: `${Math.floor(temps.ecoule / 60)}:${String(Math.floor(temps.ecoule % 60)).padStart(2, '0')}` } : { nom: 'Temps moyen', valeur: justes ? `${(sommeRt / justes).toFixed(2).replace('.', ',')} s` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, gagne, duree: temps.instant, paliers, groupes: journal.slice(-400) }, ...(survie ? {} : { score }) });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true; doigt = null },
    reprendre() { enPause = false; avant = performance.now() },
    terminer() { arret = true },   // plus de vie, ou niveau 20 franchi : le dernier groupe finit de partir, puis fin
    arreter() {
      finie = true; cancelAnimationFrame(raf); removeEventListener('keydown', touche);
      canvas.removeEventListener('pointerdown', bas); canvas.removeEventListener('pointermove', bouge);
      canvas.removeEventListener('pointerup', haut); canvas.removeEventListener('pointercancel', haut);
    }
  };
}

const carte = k => canvas => animer(canvas, (c, l, h, t) => D.sceneTuto(c, l, h, k, t));

export default {
  id: 'derive',
  nom: 'Dérive',
  categorie: 'ctl',
  version: '0.1.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'La pointe ou le courant ? La feuille décide.',
  couleur: COULEUR,
  vie: D.VIE_SVG,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Feuille verte : orientation', texte: 'Glisse dans le sens où pointent les feuilles, même si le courant les emmène ailleurs.', dessin: carte(0) },
    { titre: 'Feuille orange : déplacement', texte: 'Glisse dans le sens où le courant les emmène, même si elles pointent ailleurs.', dessin: carte(1) },
    { titre: 'Vite et juste', texte: `Une erreur annule une bonne réponse. Le sélecteur du bas te rappelle la règle jusqu’au niveau ${C.AIDE_MAX}, puis il disparaît.`, dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? Atteins l’objectif en 2 min ; une erreur annule une bonne réponse.' },
    survie: { nom: 'Rapides', objectif: 'Jusqu’où tiendras-tu ? Atteins l’objectif en 1 min, sinon tu perds une vie. 3 vies.', montee: L => C.objRapides(L, niveauxEssai('derive') || C.NIVEAUX) }
  },
  niveaux: C.SEUILS.map((seuil, i) => ({ niveau: i + 1, seuil, ...C.NIVEAUX[i] })),
  decor: canvas => animer(canvas, D.accueil()),
  vignette: canvas => animer(canvas, (c, l, h, t) => D.vignette(c, l, h, t), 33),
  partie
};
