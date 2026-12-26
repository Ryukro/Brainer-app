// Filon — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/filon/fiche.md ; référence visuelle : jeux/filon/maquette.html.
// Logique pure dans coeur.js ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';
import { dessinerBouton, surBouton } from '../../app/commun/bouton.js';

const VERSION = '0.1.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#ff8fa8', jour: '#b3264a', contraste: '#ff8f8f' };
// Durées (s) : gemme visible sous la lampe ; défilement ; bâche levée si juste, si erreur, si l'erreur coûte une vie ; animations d'Abîme
const MONTRE = 1.2, DEFILE = 0.8, JUSTE = 0.6, ERREUR = 1.5, ERREUR_VIE = 1.1, LAMPE = 1.6, DESCENTE = 1.8, DESCENTE_SAUT = 2.2;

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
  const c = canvas.getContext('2d'), survie = mode === 'survie', table = niveauxEssai('filon') || C.NIVEAUX, K = charte(canvas, { jeu: COULEUR.nuit });
  canvas.style.touchAction = 'none';
  const temps = horloge({ duree: survie ? 1e9 : C.DUREE, signaler: survie ? null : signaler });
  let L = survie ? 1 : Math.min(10, Math.max(1, niveau)), P, S, cur, av, vu, referme, gagnes = 0, sansPerte = true, flamme = C.FLAMME, vies = 3, rendues = 0;
  // phase : 'pose' (défilement puis choix) → 'montre' (bâche levée) → 'pose'… ; Abîme : 'lampe' (vie perdue), 'descente' (niveau franchi)
  let phase = 'pose', p = 0, bon = -1, touche = -1, vers = 0, signale = false, reflexion = 0;
  let raf = 0, avant = performance.now(), t = 0, enPause = false, arret = false, finie = false, sommeRt = 0, nbRt = 0, nMax = 0, J = null;
  const journal = [];
  const question = () => cur >= P.n, aller = ph => { phase = ph; p = 0 };

  // Abîme : les 3 lampes se rallument à chaque suite (niveau franchi, ou vie perdue : même niveau, gemmes justes gardées)
  function nouvelleSuite() {
    P = C.niveau(L, table); S = C.suite(P); cur = 0; av = 0.45; vu = 0; referme = false; flamme = C.FLAMME; bon = touche = -1; reflexion = 0;
    J = { lvl: L, n: P.n, parpierre: P.parpierre, lot: S.lot.map(g => g.f * 10 + g.v), rep: [] }; if (survie) Object.assign(J, { vies, deja: gagnes, flamme }); journal.push(J);
    aller('pose');
  }
  function avancer() { cur++; av = 0; referme = vu < MONTRE; vu = 0; bon = touche = -1; reflexion = 0; aller('pose') }

  function repondre(k) {
    bon = S.rangs[cur - P.n]; touche = k; rendues++; nMax = Math.max(nMax, P.n);
    const ok = k === bon; sommeRt += reflexion; nbRt++;
    const e = [bon, k, +reflexion.toFixed(2)]; if (!ok) e.push(C.ecartDeRang(S.rangs, cur, P.n, k)); J.rep.push(e);
    aller('montre');
    if (ok) { gagnes++; signaler('reussite', { niveau: L }) }
    else { if (survie) flamme--; signaler('erreur') }
  }

  // Lampes à dessiner (Abîme) : la dernière brille jusqu'à l'animation de la vie perdue ; toutes se rallument dans le noir s'il reste une vie
  const allumees = () => phase === 'lampe' ? (p < LAMPE * 0.28 ? 1 : vies > 0 && p > LAMPE * 0.5 ? C.FLAMME : 0) : Math.max(1, flamme);

  // ---------- Saisie ----------
  function disposition() {
    const l = canvas.clientWidth, h = canvas.clientHeight, hb = Math.max(95, Math.min(131, h * 0.23)), y = h - hb - 10;   // 2 rangées de 44 px au moins
    return { l, h, y, cases: D.cases(C.GEMMES, 12, y, l - 24, hb), suivant: { x: 12, y: y + (hb - 54) / 2, l: l - 24, h: 54, texte: 'Suivant' } };
  }
  const pret = () => !enPause && !finie && !arret && phase === 'pose' && av >= 0.9;
  function toucher(e) {
    if (!e.isPrimary || !pret()) return;
    const { x, y } = pointeur(canvas, e), z = disposition();
    if (!question()) { if (surBouton(z.suivant, x, y)) avancer(); return }
    const k = z.cases.findIndex(q => surBouton(q, x, y)); if (k >= 0) repondre(k);
  }
  function clavier(e) {
    if (e.repeat || !pret()) return;
    if (question()) { if (e.key >= '1' && e.key <= String(C.GEMMES)) repondre(e.key - 1) } else if (e.key === 'ArrowRight') avancer();
  }
  canvas.addEventListener('pointerdown', toucher); addEventListener('keydown', clavier);

  // ---------- Déroulement ----------
  function etape(dt) {
    t += dt; p += dt;
    const enQuestion = phase === 'pose' && question() && av >= 0.9;
    if (phase === 'pose') { if (av < 1) av = Math.min(1, av + dt / DEFILE); else vu += dt; if (enQuestion) reflexion += dt }
    const fini = temps.avancer(dt, enQuestion);
    if (fini && phase === 'pose') return finir();
    if (phase === 'montre' && p >= (touche === bon ? JUSTE : survie && !flamme ? ERREUR_VIE : ERREUR)) {
      if (!survie) return rendues >= C.REPONSES || fini || arret ? finir() : avancer();
      if (!flamme) { signale = false; return aller('lampe') }   // 3e erreur : la dernière lampe s'éteint, noir complet
      if (gagnes < C.MONTEE) return avancer();
      vers = C.suivant(L, sansPerte); signale = false;
      if (vers > C.NIVEAU_MAX) { signaler('niveau', { niveau: vers }); return finir() }   // le cadre déclare la victoire
      return aller('descente');
    }
    if (phase === 'lampe') {
      if (!signale && p >= LAMPE * 0.28) { signale = true; vies--; sansPerte = false; if (vibrations) try { navigator.vibrate?.(140) } catch (er) {} signaler('vie') }   // la vie part quand la flamme meurt
      if (p >= LAMPE) return vies > 0 ? nouvelleSuite() : finir();
    }
    if (phase === 'descente') {
      const d = vers - L > 1 ? DESCENTE_SAUT : DESCENTE;
      if (!signale && p >= d * 0.75) { signale = true; signaler('niveau', { niveau: vers }) }
      if (p >= d) { L = vers; gagnes = 0; sansPerte = true; nouvelleSuite() }
    }
  }
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    preparer(canvas, c);
    const { l, h, y, cases, suivant } = disposition(), zh = y - 8;
    D.fond(c, l, h);
    c.save(); c.beginPath(); c.rect(0, 0, l, zh); c.clip();
    if (phase === 'descente') D.descente(c, l, zh, Math.min(1, p / (vers - L > 1 ? DESCENTE_SAUT : DESCENTE)), { de: L, a: vers, t, police: K.police });
    else {
      const H = D.hauteur(P.n), k = Math.min(1, (zh - 46) / H), y0 = 42 + (zh - 44 - H * k) * 0.35, bloc = Math.min(136, (l - 62) / 2);   // réduit seulement si l'écran est trop court
      const scene = () => {
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `600 19px ${K.police}`;
        c.fillText(question() ? 'Quelle gemme est sous la bâche ?' : 'Retiens les gemmes dans l’ordre', l / 2, 24);
        c.save(); c.translate((l - l * k) / 2, y0); c.scale(k, k);
        D.galerie(c, { x: 8, l: l - 16, y: 0, gemmes: S.gemmes, cur, n: P.n, av, depuis: enPause ? 99 : vu, montre: MONTRE, revele: ['montre', 'lampe'].includes(phase) ? (phase === 'lampe' ? 1 : Math.min(1, p / 0.18)) : 0,
          referme, marque: bon < 0 ? '' : touche === bon ? 'ok' : 'non', flamme: survie ? allumees() : null, souffle: phase === 'montre' && touche !== bon && flamme ? Math.min(1, p / 0.8) : 1, t, police: K.police });
        c.restore();
      };
      if (phase === 'lampe') D.extinction(c, l, zh, Math.min(1, p / LAMPE), { scene, geo: { xv: (l - l * k) / 2 + k * (l - 8 - bloc / 2), haut: y0 }, derniere: vies - (signale ? 0 : 1) <= 0, t });
      else scene();
    }
    c.restore();
    if (question()) D.choix(c, S.lot, cases, { bon, faux: touche === bon ? -1 : touche, couleurs: K, actif: phase === 'pose' });
    else dessinerBouton(c, suivant, { couleurs: K, actif: av >= 0.9 });
  }
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const stats = [{ nom: 'Écart N', valeur: String(nMax || P.n) }, { nom: 'Temps par réponse', valeur: nbRt ? `${(sommeRt / nbRt).toFixed(1).replace('.', ',')} s` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, suites: journal } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  nouvelleSuite();
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    terminer() { arret = true; if (phase === 'pose' || phase === 'descente') finir() },   // plus de vie : la lampe finit de s'éteindre, puis fin
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', clavier) }
  };
}

const carte = k => canvas => { const K = charte(canvas, { jeu: COULEUR.nuit }), t0 = performance.now() / 1000; return animer(canvas, (c, l, h, t) => D.tutoriel(c, l, h, k, Math.max(0, t - t0), K)) };

export default {
  id: 'filon',
  nom: 'Filon',
  categorie: 'mem',
  version: '0.1.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Quelle gemme est sous la bâche ?',
  couleur: COULEUR,
  vie: D.VIE_SVG,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Retiens chaque gemme', texte: 'Une gemme passe sous la lampe, puis une bâche la cache. Elle descend, attend son tour, puis remonte à gauche.', dessin: carte(0) },
    { titre: 'Nomme celle qui remonte', texte: 'Quelle gemme est sous la bâche de gauche ? Touche-la parmi les gemmes proposées : la bâche se lève pour vérifier.', dessin: carte(1) },
    { titre: 'Tout avance à chaque réponse', texte: 'Réponds pour la gemme de gauche, et retiens en même temps la nouvelle à droite. En Survie, chaque erreur éteint une des 3 lampes : dans le noir, tu perds une vie.', dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: '30 gemmes à nommer, 2 min. Maîtrises-tu ce niveau ?' },
    survie: { nom: 'Abîme', objectif: 'Toujours plus profond, toujours plus de gemmes à retenir. 3 vies.', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX.slice(0, 10).map((n, i) => ({ niveau: i + 1, seuil: C.REPONSES, ...n })),
  seuilAu: () => C.REPONSES,
  decor: canvas => animer(canvas, D.accueil, 33),
  vignette: canvas => animer(canvas, D.vignette, 33),
  partie
};
