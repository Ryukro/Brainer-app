// Douane — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/douane/fiche.md ; référence visuelle : jeux/douane/maquette.html.
// Logique pure dans coeur.js ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score de Contrebande, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.2.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#f7e85a', jour: '#6e6500', contraste: '#f5e63d' };
const PRET = 1.6, TEXTE = 0.64, GESTE = 30;   // « Prêt ? », le temps de lire le tableau (s) ; texte du retour (s) ; longueur du geste (px)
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

// Échelle de Niveaux changée en 0.2.0 (100 marchandises à valider) : un record venu d'une partie 0.1.x ne se compare
// plus, il est remis à zéro (REGLES.md §6). Le nombre de parties et la meilleure série restent.
try {
  const cle = 'brainer.douane.stats.v2', st = JSON.parse(localStorage.getItem(cle) || 'null'); let change = false;
  for (let n = 1; st && n <= 10; n++) {
    const r = st.records?.[`niveaux-${n}`], P = (st.parties || []).filter(p => p.mode === 'niveaux' && p.niveau === n), ancienne = p => /^0\.1\./.test(p.version);
    if (r?.score > 0 && P.some(p => ancienne(p) && p.score === r.score) && !P.some(p => !ancienne(p) && p.score === r.score)) { r.score = Math.max(0, ...P.filter(p => !ancienne(p)).map(p => p.score)); change = true }
  }
  if (change) localStorage.setItem(cle, JSON.stringify(st));
} catch (e) {}

function partie({ canvas, mode, niveau, signaler, daltonisme, vibrations }) {
  const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit }), survie = mode === 'survie', o = { rayures: !!daltonisme };
  const table = niveauxEssai('douane') || C.NIVEAUX, param = n => ({ ...C.NIVEAUX[n - 1], ...table[n - 1] });
  canvas.style.touchAction = 'none';
  let L = survie ? 1 : Math.min(10, Math.max(1, niveau)), tirer = C.tirage(L, Math.random, table);
  const temps = horloge({ duree: survie ? 1e9 : 120, signaler: survie ? null : signaler }), v = C.valeur(L);
  let raf = 0, avant = performance.now(), t = 0, enPause = false, arret = false, finie = false;
  let e = tirer(), tri = e.tri, ancien = null, rang = 0;   // marchandise, ordre de tri affiché, tri précédent, rang depuis le dernier ordre
  let visible = false, age = 0, attente = PRET, pret = true, annonce = 0;
  let sortie = null, scene = null;                         // marchandise qui part et son texte ; visa ou vie perdue, tapis arrêté
  let vies = 3, reste = C.MINUTE; const paliers = [];      // Contrebande : temps restant du quota (s) ; tentatives, pour le journal
  let valides = 0, serie = 0, justes = 0, sommeRt = 0, perte = false;
  const journal = [];

  const montrer = () => {
    const k = e.k; visible = true; age = 0; pret = false; rang++;
    journal.push({ t: temps.instant, lvl: L, tri: tri.critere + (tri.inverse ? '-' : '+'), k: [k.couleur, k.forme, k.taille].map(x => x[0]).join('') + (k.scelle ? 's' : '') + (k.suspect ? '!' : '') + (k.diplo ? 'd' : ''), rang, ans: -1, rt: null, res: 'fin' });
  };
  const suivante = () => {   // la marchandise suivante, précédée de l'annonce si l'ordre de tri change
    e = e || tirer(); tri = e.tri;
    if (e.avant) { ancien = e.avant; rang = 0; annonce = C.ANNONCE } else montrer();
  };
  const partir = (ok, sens, texte) => { sortie = { k: e.k, t: 0, ok, sens, texte }; e = null; visible = false; attente = ok ? C.ENCHAINEMENT : C.APRES_ERREUR };
  const but = () => (survie ? C.quota(L, table) : C.A_VALIDER);

  function repondre(d) {
    if (enPause || finie || arret || scene || !visible || age < C.TROP_TOT || d === 2) return;
    const j = journal[journal.length - 1], ok = d === C.reponse(e.k, tri);
    j.ans = d; j.rt = +age.toFixed(3); j.res = ok ? 'ok' : 'err';
    if (ok) {
      serie++; justes++; sommeRt += age;
      if (survie) {
        valides = C.valider(valides, true, but()); partir(true, d, `✓ +${Math.round(1000 / but())}`); signaler('reussite', { niveau: L });
        if (valides >= but()) monter();
      } else {
        valides = C.valider(valides, true); partir(true, d, `✓ +${v}`); signaler('reussite', { niveau: L, points: 0, score: valides * v, serie });
        if (valides >= C.A_VALIDER) arret = true;   // objectif atteint : la dernière marchandise finit de partir, puis fin
      }
    } else {
      if (ancien && d === C.reponse(e.k, ancien)) j.ancien = true;   // a suivi l'ordre de tri précédent
      const avait = valides; serie = 0; valides = C.valider(valides, false);
      partir(false, d, `✕ −${survie ? Math.round(1000 / but()) : v}`);
      signaler('erreur', survie ? {} : { score: valides * v, serie: 0 });
      if (survie && avait) signaler('bonus', { points: -C.valeur(L) });   // la marchandise retirée est reprise au score
    }
  }
  function manquer() {   // Contrebande : la minute est écoulée sans le quota
    paliers.push({ lvl: L, n: valides, quo: but(), s: C.MINUTE, ok: false }); perte = true; vies--; serie = 0;
    if (vibrations) try { navigator.vibrate?.([160, 60, 160]) } catch (er) {}
    scene = { vie: true, t: 0, duree: D.D_VIE, n: valides, but: but(), reste: vies };
    signaler('etat', { serie: 0 }); signaler('vie');   // dernière vie : le cadre appelle terminer()
    if (vies && valides) signaler('bonus', { points: -valides * C.valeur(L) });   // le niveau recommence à zéro ; à la dernière vie, le niveau entamé reste compté
    if (vies) { valides = 0; reste = C.MINUTE }
    visible = false; e = null; sortie = null; attente = 0.2;
  }
  function monter() {
    paliers.push({ lvl: L, n: valides, quo: but(), s: +(C.MINUTE - reste).toFixed(1), ok: true });
    const de = L, ordAvant = param(L).ord, vers = L >= C.NIVEAU_MAX ? C.NIVEAU_MAX + 1 : C.suivant(L, !perte); perte = false;
    signaler('niveau', { niveau: vers });   // au-delà de 20 : le cadre déclare la victoire et appelle terminer()
    if (vers > C.NIVEAU_MAX) { arret = true; return }
    L = vers; tirer = C.tirage(L, Math.random, table, tri); valides = 0; reste = C.MINUTE;
    const ord = param(L).ord;
    scene = { t: -0.4, duree: D.D_PASSAGE, vers: L, but: but(), ord: ord > ordAvant ? ord : 0, saute: L - de > 1 ? L - 1 : 0 };   // après le départ de la marchandise
    attente = 0.1;
  }

  // ---------- Saisie : un geste de 30 px n'importe où ; flèches du clavier ----------
  let doigt = null;
  const bas = ev => { if (!ev.isPrimary) return; doigt = pointeur(canvas, ev); try { canvas.setPointerCapture(ev.pointerId) } catch (er) {} };
  const bouge = ev => {
    if (!doigt || !ev.isPrimary) return;
    const p = pointeur(canvas, ev), dx = p.x - doigt.x, dy = p.y - doigt.y;
    if (Math.hypot(dx, dy) < GESTE) return;
    doigt = null; repondre(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  };
  const haut = () => { doigt = null };
  const touche = ev => { const d = TOUCHES.indexOf(ev.key); if (d < 0 || enPause || finie) return; ev.preventDefault(); if (!ev.repeat) repondre(d) };
  canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', bouge);
  canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut);
  addEventListener('keydown', touche);

  // ---------- Boucle ----------
  function etape(dt) {
    t += dt;
    if (sortie && (sortie.t += dt) >= TEXTE) sortie = null;
    if (scene && (scene.t += dt) >= scene.duree) scene = null;
    if (scene) return;
    if (arret) { if (!sortie || sortie.t >= D.DUREE_SORTIE) finir(); return }   // la dernière marchandise finit de partir
    if (temps.avancer(dt, !pret && !annonce)) return finir();
    if (survie && !pret && !annonce && (reste -= dt) <= 0) { reste = 0; return manquer() }
    if (annonce) { if ((annonce -= dt) <= 0) { annonce = 0; montrer() } }
    else if (visible) age += dt;
    else if ((attente -= dt) <= 0) suivante();
  }
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    const { l, h } = preparer(canvas, c), G = D.geometrie(l, h), ord = param(L).ord, s = sortie;
    D.fond(c, l, h, t, { ouvert: ord > 2, allume: s && s.ok && s.t < D.DUREE_SORTIE ? s.sens : null });
    if (!enPause) {   // la marchandise est cachée : pas de réflexion pendant la pause
      if (s && s.t < D.DUREE_SORTIE) D.sortie(c, G.cx, G.cy, s.k, s.ok ? 'tamponne' : 'refuse', s.t / D.DUREE_SORTIE, s.sens, s.sens ? l * 0.62 : G.cy - G.porte - 40, o);
      if (visible) { D.caisse(c, G.cx, G.cy + (1 - D.lisse(age / 0.16)) * (h - G.cy) * 0.6, e.k, o) }
    }
    const change = annonce ? { avant: ancien, p: 1 - annonce / C.ANNONCE } : null;
    D.tableau(c, 12, 8, l - 24, { tri, ordres: ord, rayures: o.rayures, change });
    if (survie) D.rythme(c, l, h, { n: valides, but: but(), reste, minute: C.MINUTE }); else D.compteur(c, l, h, valides, C.A_VALIDER);
    if (enPause) return;
    if (change) D.changement(c, l, h, { ...change, tri, rayures: o.rayures });
    if (s) { const p = s.t / TEXTE; D.marque(c, G.cx, G.cy - 108 - p * 12, s.ok, s.texte, 26, 1 - D.lisse((p - 0.6) / 0.4)) }
    if (pret) { D.annonce(c, G.cx, G.cy - 12, 'Prêt ?', '#e8f1fb', 1, 34, K.police); D.annonce(c, G.cx, G.cy + 28, survie ? `Quota : ${but()} en 1 min` : `${but()} à valider en 2 min`, COULEUR.nuit, 1, 19, K.police) }
    if (scene && scene.t >= 0) (scene.vie ? D.viePerdue : D.passageNiveau)(c, l, h, { ...scene, p: scene.t / scene.duree });
  }
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const moyen = { nom: 'Temps moyen', valeur: justes ? `${(sommeRt / justes).toFixed(2).replace('.', ',')} s` : '—' }, s = Math.ceil(temps.ecoule);
    const stats = survie ? [{ nom: 'Bien triées', valeur: String(justes) }, moyen]
      : [{ nom: 'Validées', valeur: `${valides} / ${C.A_VALIDER}` }, ...(valides >= C.A_VALIDER ? [{ nom: 'Terminé en', valeur: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }] : []), moyen];
    signaler('fin', { stats, journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, ...(survie ? { paliers } : {}), marchandises: journal.slice(-400) }, ...(survie ? {} : { score: valides * v }) });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true; doigt = null },
    reprendre() { enPause = false; avant = performance.now() },
    terminer() { arret = true },   // plus de vie ou niveau 20 franchi : la dernière marchandise finit de partir, puis fin
    arreter() {
      finie = true; cancelAnimationFrame(raf); removeEventListener('keydown', touche);
      canvas.removeEventListener('pointerdown', bas); canvas.removeEventListener('pointermove', bouge);
      canvas.removeEventListener('pointerup', haut); canvas.removeEventListener('pointercancel', haut);
    }
  };
}

const carte = k => canvas => animer(canvas, (c, l, h, t) => D.sceneTuto(c, l, h, k, t));

export default {
  id: 'douane',
  nom: 'Douane',
  categorie: 'ctl',
  version: '0.2.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Tous les ordres comptent, en même temps.',
  couleur: COULEUR,
  vie: `<path d="${D.VIE}"/>`,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Trie la marchandise', texte: 'Glisse chaque marchandise vers le quai indiqué par les ordres du jour.', dessin: carte(0) },
    { titre: 'Les ordres s’ajoutent', texte: 'Scellé : quai opposé. Suspect : toujours à la fouille, en haut. Diplomatique : ignore le scellé.', dessin: carte(1) },
    { titre: 'L’ordre de tri change', texte: 'Une affiche annonce le nouveau tri : oublie l’ancien. Une erreur retire une marchandise validée.', dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: `Maîtrises-tu ce niveau ? ${C.A_VALIDER} marchandises à valider en 2 min.` },
    survie: { nom: 'Contrebande', objectif: 'Jusqu’où tiendras-tu ? Valide le quota en 1 min, sinon tu perds une vie. 3 vies.', montee: L => C.quota(L, niveauxEssai('douane') || C.NIVEAUX) }
  },
  niveaux: C.NIVEAUX.slice(0, 10).map((p, i) => ({ niveau: i + 1, seuil: C.A_VALIDER, ...p })),
  decor: canvas => animer(canvas, D.decor),
  vignette: canvas => animer(canvas, D.vignette, 33),
  partie
};
