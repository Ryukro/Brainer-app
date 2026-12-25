// Marée — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/maree/fiche.md ; référence visuelle : jeux/maree/maquette.html.
// Logique pure dans coeur.js ; rendu dans dessin.js et objets.js ; ici : décor, vignette, tutoriel, partie.
// Le cadre tient le bandeau, les vies, le score, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#4fd8e8', jour: '#0a6c7c', contraste: '#45dcf0' };
const SAUT = 0.35, CORRECTION = 2.6, PASSER = 0.9, FIN = 1.2;   // prise juste ; correction montrée ; délai avant de pouvoir la passer ; plage complète (s)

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
  const c = canvas.getContext('2d'), survie = mode === 'survie', table = niveauxEssai('maree') || C.NIVEAUX;
  canvas.style.touchAction = 'none';
  const temps = horloge({ duree: survie ? 1e9 : C.DUREE, signaler: survie ? null : signaler });
  let L = survie ? 1 : Math.min(10, Math.max(1, niveau)), perte = false, deja = 0;   // deja : prises déjà payées à ce niveau (Déferlante, plage rejouée)
  let raf = 0, avant = performance.now(), t = 0, enPause = false, arret = false, finie = false;
  let longue = 0, sommeRt = 0, nbRt = 0;
  const journal = [];

  // phase : 'vague' (la mer cache puis révèle) → 'pose' (choix, l'horloge tourne) → 'juste' → 'vague'… ; 'erreur', 'complete', 'temps' : fin de plage
  let phase = 'vague', p = 0, choix = -1, B = null, vue = null, prochaine = null, depuis = 1e9, banniere = null;
  const angles = ids => ids.map(i => ({ i, a: (Math.random() - 0.5) * 0.3 }));
  const montrer = () => ({ cases: angles(B.places), filtre: B.filtre, pris: B.pris, T: B.T });   // ce qui se voit d'une plage
  const aller = ph => { phase = ph; p = 0 };

  function nouvellePlage() {
    const n = C.reglage(L, table);
    B = Object.assign(C.plage(n), { filtre: C.autreFiltre(D.FILTRES.length, B?.filtre), j: { lvl: L, prises: n.prises, cats: n.cats, deja, ids: [], filtre: 0, essais: [], fin: 'arret' } });
    B.j.ids = B.ids; B.j.filtre = B.filtre; journal.push(B.j);
    D.preparer(B.ids, D.FILTRES[B.filtre].objets);
    prochaine = montrer();
  }

  function prendre(i, k) {
    choix = i; sommeRt += p; nbRt++;
    const r = B.prendre(i), e = [temps.instant, i, k, +p.toFixed(2), r.ok ? 1 : 0]; if (!r.ok) e.push(r.ecart, r.voisins); B.j.essais.push(e);
    if (r.ok) {
      longue = Math.max(longue, B.compte);
      signaler('reussite', { niveau: L, points: C.points(L, B.compte, B.T, deja) });
      aller(r.complet ? 'complete' : 'juste'); if (r.complet) B.j.fin = 'complete';
    } else {
      B.j.fin = 'erreur'; aller('erreur');
      signaler('erreur');
      if (survie) { perte = true; deja = Math.max(deja, B.compte); if (vibrations) try { navigator.vibrate?.(140) } catch (er) {} signaler('vie') }
    }
  }
  function monter() {
    const de = L, vers = C.suivant(L, !perte);
    perte = false; deja = 0;
    signaler('niveau', { niveau: vers });   // au-delà de 20 : le cadre déclare la victoire et appelle terminer()
    if (vers > C.NIVEAU_MAX) { arret = true; return }
    L = vers; banniere = { texte: `Niveau ${L}`, sous: L - de > 1 ? 'Sans erreur : un niveau sauté' : '', t: 0 };
  }

  // ---------- Saisie : toucher la case d'un objet ----------
  function toucher(e) {
    if (!e.isPrimary || enPause || finie) return;
    if (phase === 'erreur' && p > PASSER) { p = CORRECTION; return }   // passer la correction
    if (phase !== 'pose' || arret) return;
    const { x, y } = pointeur(canvas, e), g = D.grille(vue.cases.length, canvas.clientWidth, canvas.clientHeight);
    const k = g.cases.findIndex(q => Math.abs(x - q.x) <= g.lc / 2 && Math.abs(y - q.y) <= g.hc / 2);
    if (k >= 0) prendre(vue.cases[k].i, k);
  }
  canvas.addEventListener('pointerdown', toucher);

  // ---------- Déroulement ----------
  function etape(dt) {
    t += dt; p += dt; depuis += dt;
    if (banniere && (banniere.t += dt) > 1.9) banniere = null;
    if (temps.avancer(dt, phase === 'pose') && phase === 'pose') { B.j.fin = 'temps'; return aller('temps') }
    if (phase === 'juste' && p >= SAUT) { B.maree(); prochaine = montrer(); aller('vague') }
    else if (phase === 'vague' && p >= D.DUREE_VAGUE) { vue = prochaine; prochaine = null; depuis = 0; choix = -1; aller('pose') }
    else if (phase === 'complete' && p >= FIN) { if (survie && !arret) monter(); if (!survie || arret) return finir(); nouvellePlage(); aller('vague') }
    else if ((phase === 'erreur' && p >= CORRECTION) || (phase === 'temps' && p >= CORRECTION)) { if (!survie || arret) return finir(); nouvellePlage(); aller('vague'); banniere = { texte: `Niveau ${L}`, sous: 'Nouvelle plage', t: 0 } }
  }
  function peindrePlage(x, apres, v, l, h) {
    if (!v || (enPause && phase === 'pose')) return;   // en pause, la plage est vide : pas de réflexion gratuite
    const g = D.grille(v.cases.length, l, h), fini = v === vue && (['erreur', 'temps'].includes(phase) || v.corrigee);
    v.cases.forEach((o, k) => {
      let e = 'pose';
      if (v === vue && o.i === choix && (phase === 'juste' || phase === 'complete')) e = 'juste';
      else if (v === vue && o.i === choix && (phase === 'erreur' || v.corrigee)) e = 'erreur';
      else if (fini && (p > 0.6 || v.corrigee)) e = v.pris.has(o.i) ? 'pris' : 'libre';
      D.objetEtat(x, o.i, g.cases[k].x, g.cases[k].y, g.taille, e, phase === 'juste' || phase === 'complete' ? p / SAUT : v.corrigee && phase === 'vague' ? 1 : p, { a: o.a, apres });
    });
  }
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    if (phase === 'erreur' || phase === 'temps') vue.corrigee = true;   // la correction reste visible jusqu'à ce que la mer la couvre
    const { l, h } = preparer(canvas, c), v = phase === 'vague' ? p / D.DUREE_VAGUE : null, m = v != null && v >= 0.5 ? prochaine : vue || prochaine;
    D.scene(c, l, h, t, { filtre: D.FILTRES[m.filtre], vague: v, humide: D.sechage(depuis), objets: (x, a) => peindrePlage(x, a, vue, l, h), suivants: (x, a) => peindrePlage(x, a, prochaine, l, h) });
    const k = B.compte, txt = phase === 'erreur' ? `Déjà pris ! ${k} / ${B.T}` : phase === 'temps' ? `Temps écoulé · ${k} / ${B.T}` : phase === 'complete' ? 'Plage complète !' : `${k} / ${B.T}${deja && k < deja ? ' · déjà gagné' : ''}`;
    D.texteMer(c, txt, l / 2, 18, { taille: 19 });
    if (banniere) {
      c.save(); c.globalAlpha = Math.min(1, banniere.t / 0.2, Math.max(0, (1.9 - banniere.t) / 0.4));
      D.texteMer(c, banniere.texte, l / 2, h * 0.42, { taille: 36 }); if (banniere.sous) D.texteMer(c, banniere.sous, l / 2, h * 0.42 + 36, { taille: 19 }); c.restore();
    }
  }
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const stats = [{ nom: 'Plus longue plage', valeur: String(longue) }, { nom: 'Temps par prise', valeur: nbRt ? `${(sommeRt / nbRt).toFixed(1).replace('.', ',')} s` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, plages: journal } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  nouvellePlage(); p = D.DUREE_VAGUE / 2;   // la partie s'ouvre sur la mer qui se retire
  if (survie) banniere = { texte: 'Niveau 1', sous: '', t: 0 };
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    terminer() { arret = true; if (phase === 'pose' || phase === 'vague' || phase === 'juste') finir() },   // plus de vie, ou niveau 20 franchi : la correction ou la plage complète finit de s'afficher, puis fin
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher) }
  };
}

const carte = k => canvas => animer(canvas, (c, l, h, t) => D.tutoriel(c, l, h, k, t));

export default {
  id: 'maree',
  nom: 'Marée',
  categorie: 'mem',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Ramasse chaque trésor une seule fois.',
  couleur: COULEUR,
  vie: D.VIE_SVG,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Ramasse', texte: 'Touche un objet que tu n’as encore jamais pris.', dessin: carte(0) },
    { titre: 'La marée mélange', texte: 'La vague change toutes les places et apporte un nouvel objet. Retiens les objets, pas les places.', dessin: carte(1) },
    { titre: 'Jamais deux fois', texte: 'Chaque nouvel objet rapporte des points. Reprendre le même arrête la plage, et coûte une vie en Survie.', dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: 'Une plage, 2 min. Jusqu’où iras-tu sans reprendre le même objet ?' },
    survie: { nom: 'Déferlante', objectif: 'Des plages de plus en plus remplies. 3 vies.', montee: L => C.prises(Math.min(L, C.NIVEAU_MAX)) }
  },
  niveaux: C.NIVEAUX.slice(0, 10).map((n, i) => ({ niveau: i + 1, seuil: C.prises(i + 1), ...n })),
  seuilAu: L => C.prises(Math.min(L, C.NIVEAU_MAX)),
  decor: canvas => animer(canvas, D.accueil, 33),
  vignette: canvas => animer(canvas, D.vignette, 33),
  partie
};
