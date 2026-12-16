// Tirelire — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/tirelire/fiche.md ; référence visuelle : jeux/tirelire/maquette.html (même dessin.js).
// Logique pure dans coeur.js (niveaux, chaînes, règles) ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score (200 × niveau par tirelire juste), la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { horloge } from '../../app/commun/horloge.js';                 // briques communes (REGLES.md §9)
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';
import { dessinerBouton, surBouton } from '../../app/commun/bouton.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.3.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#ff8fb8', jour: '#b0306a', contraste: '#ff9ec4' };
const DUREE = 120;         // Niveaux : 2 minutes de jeu, comptées pendant la chute et la réponse (fiche §3)
const PRET = 0.7;          // une nouvelle tirelire se pose, horloge gelée
const CASSE = 3.0;         // casse « Fracture » et résultat, horloge gelée (fiche §3)
const ANIM_CASSE = 2.3;    // durée réelle de l'animation de casse (dessinée sur 3,2 s de temps d'animation)
const OEIL = 2.6;          // coup d'œil (Gros magot) : le groin s'ouvre, les rouleaux défilent, il se referme
const ABSENT = 10;         // temps écoulé et joueur absent : la réponse n'est pas attendue plus longtemps (s)
const TXT = '#f3e9f0', SOUS = '#c9b3c2';   // textes sur le décor (fixe, REGLES.md §7)

// ---------- Mise en page commune : tirelire sur son étagère dans une zone (l, h) ----------
const scene = (l, haut, bas) => { const hz = bas - haut, r = Math.max(30, Math.min(l * 0.27, hz * 0.3)); return { x: l / 2, y: bas - r * 0.98 - 22, r, haut } };

// ---------- Décor : la tirelire sur son étagère ; des pièces tombent, parfois le groin s'ouvre ----------
function decor(canvas) {
  const c = canvas.getContext('2d'), rnd = Math.random, ops = ['+3', '+10', '×2', '−4', '+7', '÷2', '+5'];
  let raf = 0, k = 0;
  const dessiner = ms => {
    const t = ms / 1000, { l, h } = preparer(canvas, c), S = scene(l, h * 0.12, h * 0.78), cyc = 1.8, n = Math.floor(t / cyc), f = (t % cyc) / cyc;
    D.fond(c, l, h); D.etagere(c, l, S.y + S.r * 0.98);
    const oeil = n % 5 === 4;
    D.tirelire(c, S.x, S.y, S.r, oeil ? { nez: Math.sin(Math.PI * f), total: 100 + (n * 37) % 800, avant: (n * 53) % 900, roule: D.cl(f / 0.5) } : {});
    if (!oeil) D.chute(c, S.x, S.y, S.r, f, ops[n % ops.length], S.haut);
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Vignette du hub : une pièce tombe dans la tirelire (boucle de 2 s, sujet centré) ----------
function vignette(canvas) {
  const c = canvas.getContext('2d');
  let raf = 0, avant = 0;
  const dessiner = ms => {
    if (ms - avant > 30) { avant = ms; const { l, h } = preparer(canvas, c); D.vignette(c, l, h, ms / 1000) }   // 30 images par seconde suffisent
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Tutoriel : 3 cartes animées (fiche §6) ----------
const TUTO = [
  { titre: 'Remplis la tirelire', texte: 'Chaque pièce change ce qu’il y a dedans : +10, −4, ×2…' },
  { titre: 'Compte de tête', texte: 'La tirelire est opaque : garde le total en mémoire, pièce après pièce.' },
  { titre: 'Casse-la', texte: 'Tape ton total, puis OK : la tirelire se casse et montre le vrai total. Au Gros magot, on regarde par le groin et on repart du vrai total.' }
];
function carteTuto(k) {
  return canvas => {
    const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit });
    let raf = 0;
    const dessiner = ms => {
      const t = ms / 1000, { l, h } = preparer(canvas, c), S = scene(l, h * 0.1, h * 0.92);
      D.fond(c, l, h); D.etagere(c, l, S.y + S.r * 0.98);
      if (k === 0) { D.tirelire(c, S.x, S.y, S.r); D.chute(c, S.x, S.y, S.r, (t % 2) / 2, ['+10', '−4', '×2'][Math.floor(t / 2) % 3], S.haut) }
      if (k === 1) {
        const ch = ['+3', '+5', '×2'], cumul = ['3', '3 + 5 = 8', '8 × 2 = 16'], i = Math.floor(t / 1.6) % 4, f = (t % 1.6) / 1.6;
        D.tirelire(c, S.x, S.y, S.r); if (i < 3) D.chute(c, S.x, S.y, S.r, f, ch[i], S.haut);
        c.fillStyle = TXT; c.font = `600 ${Math.round(Math.max(15, h * 0.07))}px ${K.police}`; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText(i < 3 ? `Dans ta tête : ${cumul[i]}` : 'Combien ? 16', 10, 8);
      }
      if (k === 2) { const f = Math.min(1, (t % 3.6) / 2.6); D.casse(c, S.x, S.y, S.r, 0, f, 16) }
      raf = requestAnimationFrame(dessiner);
    };
    raf = requestAnimationFrame(dessiner);
    return { arreter: () => cancelAnimationFrame(raf) };
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau, { essai: niveauxEssai('tirelire') });
  const survie = P.survie;
  canvas.style.touchAction = 'manipulation';
  const K = charte(canvas, { jeu: COULEUR.nuit });
  const H = survie ? null : horloge({ duree: DUREE, signaler });

  let raf = 0, avant = performance.now(), t = 0;   // t : temps d'animation (s), arrêté en pause
  let enPause = false, arret = false, finie = false;
  let phase = 'pret', t0 = 0, fini = PRET, i = 0;   // pret | chute | saisie | casse | oeil
  let saisie = '', res = null, attente = 0, tour = null, refus = -9;
  const rounds = [], reponses = [];

  // Mise en page : consigne en haut, tirelire au milieu, réponse et pavé en bas.
  let M = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, g = 8, m = 12;
    const kh = Math.max(44, Math.min(58, (h * 0.42 - 70) / 4)), kl = (l - 2 * m - 2 * g) / 3;
    const yRep = h - 14 - 4 * kh - 3 * g - g - 46, touches = [];
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].forEach((k, j) =>
      touches.push({ k, x: m + (j % 3) * (kl + g), y: yRep + 46 + g + Math.floor(j / 3) * (kh + g), l: kl, h: kh, texte: k === 'del' ? '⌫' : k === 'ok' ? 'OK' : k }));
    M = { l, h, rep: { x: m, y: yRep, l: l - 2 * m, h: 46 }, touches, S: scene(l, 58, yRep - 6) };
  };
  mettreEnPage();

  const nouvelleChaine = () => {
    if (arret || P.finieNiveaux) return finir();
    P.chaineSuivante(); i = 0; saisie = '';
    tour = { t: H ? H.instant : +t.toFixed(2), lvl: P.niveau, dep: P.depart, ops: P.chaine.map(C.texte), juste: P.attendu };
    rounds.push(tour);
    phase = 'chute'; t0 = t; fini = t + C.duree(P.p, P.chaine[0]);
  };

  const valider = () => {
    if (enPause || finie || phase !== 'saisie' || !saisie) return;
    const r = P.repondre(+saisie);
    const ms = Math.round((t - attente) * 1000); reponses.push(ms);
    Object.assign(tour, { rep: r.annonce, ms, res: r.ok ? 'ok' : 'err', ...(r.saut ? { saut: true } : {}) });
    res = r; t0 = t;
    if (survie) { phase = 'oeil'; fini = t + OEIL } else { phase = 'casse'; fini = t + CASSE }
    if (r.ok) {
      signaler('reussite', { niveau: r.niveau });
      if (r.monte) signaler('niveau', { niveau: P.niveau });   // niveau 21 : le cadre déclare la victoire
    } else {
      signaler('erreur');
      if (survie) signaler('vie');
    }
  };

  const appuyer = k => {
    if (enPause || finie) return;
    if (k === 'ok') return valider();
    if (phase !== 'saisie') { refus = t; return }   // touches ignorées pendant la chute (fiche §3)
    if (k === 'del') saisie = saisie.slice(0, -1);
    else if (saisie.length < 4) saisie = saisie === '0' ? k : saisie + k;
  };
  const toucher = e => {
    const { x, y } = pointeur(canvas, e), b = M.touches.find(b => surBouton(b, x, y));
    if (b) { e.preventDefault(); b.appui = t; appuyer(b.k) }
  };
  const clavier = e => {
    if (/^[0-9]$/.test(e.key)) appuyer(e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete') appuyer('del');
    else if (e.key === 'Enter') appuyer('ok');
    else return;
    e.preventDefault();
  };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', clavier);

  const avancer = () => {
    if (t < fini) return;
    if (phase === 'pret') return nouvelleChaine();
    if (phase === 'chute') {
      if (vibrations) try { navigator.vibrate?.(8) } catch (e) {}
      if (++i < P.chaine.length) { t0 = t; fini = t + C.duree(P.p, P.chaine[i]); return }
      phase = 'saisie'; attente = t; fini = Infinity; return;
    }
    if (phase === 'casse' || phase === 'oeil') {
      res = null;
      if (arret || P.finieNiveaux) return finir();
      phase = 'pret'; t0 = t; fini = t + (survie ? 0.4 : PRET);
    }
  };

  // Textes de la consigne et du repère
  const consigne = () => phase === 'chute' ? 'Compte…' : phase === 'saisie' ? 'Combien dans la tirelire ?'
    : res ? (res.ok ? (res.saut ? 'Palier parfait : saut !' : 'Juste !') : survie ? 'Raté : la tirelire se fêle' : `Raté : il y avait ${res.juste}`) : survie ? 'Gros magot' : 'Nouvelle tirelire';
  const repere = () => survie ? `Magot : ${P.justesNiveau} / ${C.MONTEE} avant le palier suivant` + (!P.fautePalier && P.niveau + 2 <= C.SAUT_MAX ? ' · sans fêlure : saut' : '')
    : `Tirelire ${Math.min(P.jouees + (phase === 'chute' || phase === 'saisie' ? 1 : 0), C.TIRELIRES) || 1} / ${C.TIRELIRES}` + (phase === 'chute' ? ` · pièce ${i + 1} / ${P.chaine.length}` : '');

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      if (H && H.avancer(dt, phase === 'chute' || phase === 'saisie')) arret = true;   // la tirelire en cours se termine (fiche §3)
      avancer();
      if (arret && phase === 'saisie' && t - attente > ABSENT) { tour.res = 'fin'; return finir() }
    }
    if (finie) return;
    preparer(canvas, c);
    const { l, h, S } = M;
    D.fond(c, l, h);
    D.etagere(c, l, S.y + S.r * 0.98);

    // tirelire selon la phase
    const u = t - t0;
    if (phase === 'casse' && res) D.casse(c, S.x, S.y, S.r, 0, Math.min(1, u / ANIM_CASSE), res.juste);
    else if (phase === 'oeil' && res) {
      const nez = u < 0.5 ? u / 0.5 : u < OEIL - 0.45 ? 1 : Math.max(0, (OEIL - u) / 0.45), tremble = !res.ok && u > OEIL - 0.45 ? Math.sin(u * 80) * S.r * 0.02 : 0;
      D.tirelire(c, S.x + tremble, S.y, S.r, { nez, total: res.juste, avant: res.annonce, roule: D.cl((u - 0.45) / 0.9), fele: Math.min(2, P.feles - (!res.ok && u < OEIL - 0.45 ? 1 : 0)) });
    } else {
      const apparait = phase === 'pret' && !survie ? D.lisse(u / PRET) : 1;
      c.save(); c.globalAlpha = apparait; c.translate(0, (1 - apparait) * -S.r * 0.4);
      D.tirelire(c, S.x, S.y, S.r, { fele: survie ? Math.min(2, P.feles) : 0 }); c.restore();
      if (phase === 'chute') D.chute(c, S.x, S.y, S.r, Math.min(1, u / C.duree(P.p, P.chaine[i])), C.texte(P.chaine[i]), S.haut);
    }
    if (phase === 'casse' && res && !res.ok && u > 1.4) {   // le total annoncé, barré (lisible sans la couleur)
      c.save(); c.globalAlpha = D.cl((u - 1.4) / 0.3); c.font = `600 18px ${K.police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = SOUS;
      const s = `Tu as dit ${res.annonce}`, w = c.measureText(s).width, y = S.y + S.r * 0.98 + 12; c.fillText(s, S.x, y);
      c.strokeStyle = SOUS; c.lineWidth = 2; c.beginPath(); c.moveTo(S.x + w / 2 - c.measureText(String(res.annonce)).width - 2, y); c.lineTo(S.x + w / 2 + 2, y); c.stroke(); c.restore();
    }

    // consigne et repère
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = TXT; c.font = `600 20px ${K.police}`; c.fillText(consigne(), l / 2, 22);
    c.fillStyle = SOUS; c.font = `500 13px ${K.police}`; c.fillText(repere(), l / 2, 44);

    // réponse et pavé (couleurs de la charte)
    const R = M.rep, sx = t - refus < 0.3 ? Math.sin((t - refus) * 60) * 5 : 0;
    c.fillStyle = K.panel; c.strokeStyle = res ? (res.ok ? K.ok : K.err) : K.line; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(R.x, R.y, R.l, R.h, 12); c.fill(); c.stroke();
    c.font = saisie ? `700 26px ${K.police}` : `500 17px ${K.police}`; c.fillStyle = saisie ? K.text : K.muted;
    c.fillText(saisie || (phase === 'saisie' ? 'Ton total' : '…'), l / 2 + sx, R.y + R.h / 2 + 1);
    for (const b of M.touches) {
      const actif = phase === 'saisie' && (b.k !== 'ok' || !!saisie);
      dessinerBouton(c, { ...b, y: b.y + (t - (b.appui ?? -9) < 0.1 ? 1.5 : 0) }, { style: b.k === 'ok' ? 'principal' : 'neutre', actif, couleurs: K, rayon: 12, taille: b.k === 'ok' ? 20 : 24 });
    }
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    if (tour && !tour.res) tour.res = 'fin';
    const moy = reponses.length ? reponses.reduce((a, b) => a + b, 0) / reponses.length / 1000 : null;
    const stats = survie
      ? [{ nom: 'Coups d’œil justes', valeur: String(P.reussies) }, { nom: 'Plus gros magot', valeur: String(P.plusGros) }]
      : [{ nom: 'Tirelires justes', valeur: `${P.reussies} / ${P.jouees}` }, { nom: 'Réponse moyenne', valeur: moy == null ? '–' : `${moy.toFixed(1).replace('.', ',')} s` }];
    signaler('fin', { stats, journal: { v: VERSION, rounds } });
  }

  if (survie) signaler('niveau', { niveau: P.niveau });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    // Reprise : la pièce en cours retombe depuis le haut (elle a pu être manquée).
    reprendre() { enPause = false; avant = performance.now(); if (phase === 'chute') { t0 = t; fini = t + C.duree(P.p, P.chaine[i]) } },
    // Fin demandée par le cadre (plus de vie, victoire) : l'animation en cours se termine, puis fin.
    terminer() { arret = true; if (phase === 'pret') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', clavier) },
    redimensionner() { mettreEnPage() }
  };
}

export default {
  id: 'tirelire',
  nom: 'Tirelire',
  categorie: 'num',
  version: '0.3.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Garde le compte de la tirelire, puis casse-la.',
  couleur: COULEUR,
  vie: '<path d="M12 5.2c4.6 0 8.3 3.1 8.3 7.1 0 2.2-1.1 4.1-2.9 5.4l.4 2.4h-2.6l-.4-1.4a10 10 0 0 1-5.6 0l-.4 1.4H6.2l.4-2.4c-1.8-1.3-2.9-3.2-2.9-5.4 0-1.2.3-2.3.9-3.3L3.2 5.6l3.3 1.3A9.4 9.4 0 0 1 12 5.2z"/>',
  tutoriel: TUTO.map((x, k) => ({ titre: x.titre, texte: x.texte, dessin: carteTuto(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 5 tirelires, 2 min.' },
    survie: { nom: 'Gros magot', objectif: 'Une seule tirelire qui grossit : regarde par le groin toutes les quelques pièces. Un palier sans fêlure fait sauter le suivant. 3 fêlures et elle casse.', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  seuilAu: () => C.TIRELIRES,
  essai: true,
  decor,
  vignette,
  partie
};
