// Trampolines — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/trampolines/fiche.md. Logique pure dans coeur.js ; ici : décor, rendu, saisie, horloge.
// Le cadre tient le bandeau, les vies, la pause, la fin et les stats. Référence de gameplay : trampolines-v3.2.html.
import * as C from './coeur.js';
import * as D from './dessin.js';

const VERSION = '0.1.4';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const GAP = 0.45;          // entre la disparition des trampolines et l'apparition de la balle (s)
const TENUE_OK = 0.8, TENUE_ERR = 1.4;   // pauses après la révélation (s), horloge gelée (sauf en Parade)
const { HAUT, OK, ERR, OR, TRAJET, rond, balle, marque, preparerCirque, peindreCirque } = D;   // rendu commun à la maquette : dessin.js
const trampoline = (c, x, y, cs, m, eclat = false) => D.trampoline(c, x, y, cs, m, { eclat });

// ---------- Décor : cirque de nuit (dessin.js) ----------
function boucle(canvas, peindre) {
  const c = canvas.getContext('2d');
  let raf = 0, avant = performance.now(), t = 0, actif = true;
  const reduit = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const image = ms => {
    if (!actif) return;
    const dt = Math.min(0.05, (ms - avant) / 1000); avant = ms; if (!reduit) t += dt;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindre(c, canvas.clientWidth, canvas.clientHeight, t, reduit ? 0 : dt);
    raf = requestAnimationFrame(image);
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => { actif = false; cancelAnimationFrame(raf); } };
}

function decor(canvas) {
  const ci = preparerCirque();
  return boucle(canvas, (c, l, h, t, dt) => peindreCirque(c, l, h, t, dt, ci, true));
}

// ---------- Vignette de la tuile du hub (REGLES.md §1) : piste 3 × 3, la balle entre, rebondit sur deux trampolines et sort ----------
function vignette(canvas) {
  const cache = {}; let derniere = -1;
  return boucle(canvas, (c, l, h, t) => { if (t - derniere < 1 / 30 && derniere >= 0) return; derniere = t; D.vignette(c, l, h, t, cache); });   // 30 images par seconde suffisent
}

// ---------- Tutoriel : 3 illustrations (piste 4 × 4 de l'exemple de la fiche) ----------
const EXEMPLE = { n: 4, miroirs: { '1,0': '\\', '1,3': '\\', '3,1': '/' }, entree: { cote: 'T', i: 0 } };
function illustration(k) {
  return canvas => {
    const ci = preparerCirque();
    const t = C.trajet(EXEMPLE.n, EXEMPLE.miroirs, EXEMPLE.entree);
    return boucle(canvas, (c, l, h, tt, dt) => {
      peindreCirque(c, l, h, tt, dt, ci, false);
      const N = 6, cs = Math.min(l, h) * 0.8 / N, ox = (l - cs * N) / 2, oy = (h - cs * N) / 2;
      const X = col => ox + (col + 0.5) * cs, Y = r => oy + (r + 0.5) * cs;
      c.fillStyle = 'rgba(15,29,51,.92)'; rond(c, ox + cs, oy + cs, 4 * cs, 4 * cs, cs * 0.25); c.fill();
      c.strokeStyle = '#2a3f60'; c.lineWidth = 1; c.beginPath();
      for (let q = 1; q < 4; q++) { c.moveTo(ox + (q + 1) * cs, oy + cs); c.lineTo(ox + (q + 1) * cs, oy + 5 * cs); c.moveTo(ox + cs, oy + (q + 1) * cs); c.lineTo(ox + 5 * cs, oy + (q + 1) * cs); }
      c.stroke();
      c.setLineDash([3, 3]); c.strokeStyle = '#2a3f60';
      for (let q = 1; q <= 4; q++) for (const [r, col] of [[0, q], [5, q], [q, 0], [q, 5]]) {
        if (k > 0 && r === 0 && col === 1) continue;
        c.beginPath(); c.arc(X(col), Y(r), cs * 0.26, 0, 7); c.stroke();
      }
      c.setLineDash([]);
      if (k !== 1) for (const key in EXEMPLE.miroirs) { const [r, col] = key.split(',').map(Number); trampoline(c, X(col + 1), Y(r + 1), cs, EXEMPLE.miroirs[key]); }
      if (k === 0) {   // 3 s
        c.fillStyle = '#5fc4ff'; rond(c, ox + cs, oy + cs * 0.42, 4 * cs * (1 - (tt % 3) / 3), 6, 3); c.fill();
      }
      if (k >= 1) balle(c, X(1), Y(0), cs * 0.21);
      if (k === 1) {
        c.strokeStyle = OR; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.arc(X(4), Y(5), cs * 0.4, 0, 7); c.stroke(); c.setLineDash([]);
        c.fillStyle = OR; c.font = `600 ${Math.round(cs * 0.4)}px Fredoka, system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText('ici ?', X(4) + cs * 0.55, Y(5));
      }
      if (k === 2) {
        c.strokeStyle = TRAJET; c.lineWidth = Math.max(2, cs * 0.07); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
        t.pts.forEach(([r, col], i) => i ? c.lineTo(X(col + 1), Y(r + 1)) : c.moveTo(X(col + 1), Y(r + 1))); c.stroke();
        marque(c, X(4), Y(5), cs, true);
        c.fillStyle = OK; c.font = `700 ${Math.round(cs * 0.6)}px Fredoka, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('+92', X(4), Y(5) - cs * 0.85);
      }
    });
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau);
  const survie = P.survie, duree = C.DUREE[mode] || 0;
  const ci = preparerCirque();
  const reduit = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vibrer = motif => { if (vibrations) try { navigator.vibrate?.(motif); } catch (er) {} };
  canvas.style.touchAction = 'manipulation';

  let raf = 0, avant = performance.now(), t = 0;      // t : temps d'animation (s), arrêté en pause
  let enPause = false, finie = false, arret = false, tempsFini = false;
  let horloge = 0, dernierTemps = -1;                 // temps de jeu (s), gelé pendant la correction (sauf en Parade)
  let phase = 'pret', phaseT = 0.4, phaseDebut = 0, reponseA = 0, g = null, rev = null, cal = null, rebonds = 0, gain = null, consigne2 = '';
  let ancienN = 0, vies = 3;                          // Voltige : taille de la piste avant la montée ; vies (pour l'animation, le cadre tient les siennes)
  const rounds = []; let tour = null, niveauAnnonce = 0;

  let G = null;
  const mettreEnPage = () => { G = D.geometrie(canvas.clientWidth, canvas.clientHeight, g ? g.n : 4, HAUT); };
  mettreEnPage();
  const aller = (ph, d) => { phase = ph; phaseT = d; phaseDebut = t; };

  const nouvelleGrille = () => {
    if (arret || P.finieNiveaux || tempsFini) return finir();
    ancienN = g ? g.n : 0;
    g = P.grille(); mettreEnPage();
    if (survie && P.niveau !== niveauAnnonce) { niveauAnnonce = P.niveau; signaler('niveau', { niveau: P.niveau }); }
    tour = { t: +horloge.toFixed(2), lvl: P.niveau, n: g.n, k: g.k, hm: P.p.h, mem: P.p.mem, h: g.h, in: C.nomCase(g.entree), out: C.nomCase(g.sortie), ans: null, rt: null, res: null };
    rounds.push(tour);
    gain = null; rev = null; cal = null; rebonds = 0;
    aller('memo', P.p.mem);
  };
  // Après la révélation : Voltige, perte de vie (le trampoline cède) ou passage de niveau ; sinon grille suivante.
  const apresCorrection = () => {
    if (survie && !rev.ok) { vies = Math.max(0, vies - 1); signaler('vie'); vibrer([80, 50, 80]); return aller('perte', D.PERTE); }
    if (survie && rev.monte && P.niveau > 20) return aller('victoire', 2.6);   // niveau 20 franchi : le cadre conclut par une victoire
    const monte = survie && rev.monte;
    nouvelleGrille();
    if (monte && phase === 'memo') aller('montee', D.MONTEE.bandeau + 0.2);   // la grille du nouveau niveau attend la fin du bandeau
  };

  const toucher = e => {
    if (enPause || finie || phase !== 'answer') return;
    const b = canvas.getBoundingClientRect(), ev = D.caseSous(G, e.clientX - b.left, e.clientY - b.top);
    if (!ev || (ev.cote === g.entree.cote && ev.i === g.entree.i)) return;   // hors des cases de sortie, ou case d'entrée
    const rt = t - reponseA, res = P.repondre(ev.cote, ev.i, rt);
    Object.assign(tour, { ans: C.nomCase(ev), rt: +rt.toFixed(2), res: res.ok ? 'ok' : 'err', end: +horloge.toFixed(2) });
    cal = D.calendrier(g);
    rev = { ...ev, ok: res.ok, points: res.points, monte: res.monte, debut: t };
    aller('reveal', cal.total + (res.ok ? TENUE_OK : TENUE_ERR));
    if (res.ok) {
      signaler('reussite', { niveau: res.niveauGrille, points: res.points.total });
      gain = { texte: `+${res.points.total}`, debut: t + cal.fin };
      consigne2 = mode === 'chrono' ? `${res.points.total} · ${tour.rt.toFixed(1).replace('.', ',')} s`
        : `${res.points.base} + ${res.points.vitesse} de rapidité · ${tour.rt.toFixed(1).replace('.', ',')} s`;
      if (res.monte) { signaler('niveau', { niveau: P.niveau }); niveauAnnonce = P.niveau; }
    } else {
      signaler('erreur');
      consigne2 = `La balle sortait par la case verte · ${g.h} rebond${g.h > 1 ? 's' : ''}`;
    }
  };
  canvas.addEventListener('pointerdown', toucher);

  const avancer = dt => {
    // Niveaux : horloge gelée pendant la correction et les animations. Parade (Chrono) : 1 minute pile, correction comprise.
    const actif = phase === 'memo' || phase === 'gap' || phase === 'answer' || (mode === 'chrono' && phase === 'reveal');
    if (actif && duree) {
      horloge += dt;
      if (horloge >= duree) {
        horloge = duree;
        if (mode === 'chrono') { if (tour && !tour.res) { tour.res = 'fin'; tour.end = duree; } return finir(); }   // 1 min pile
        tempsFini = true;   // Niveaux : la grille en cours peut se terminer
      }
    }
    if (duree) {
      const restant = Math.round((duree - horloge) * 1000);
      if (Math.abs(restant - dernierTemps) >= 100 || (restant === 0 && dernierTemps !== 0)) { dernierTemps = restant; signaler('temps', { restant, total: duree * 1000 }); }
    }
    // temps écoulé et joueur absent : la grille en cours n'est pas attendue plus de 8 s
    if (tempsFini && phase === 'answer' && t - reponseA > 8) { tour.res = 'fin'; tour.end = +horloge.toFixed(2); return finir(); }
    // une vibration courte à chaque rebond de la révélation
    if (phase === 'reveal' && cal) { const n = D.rebondsPasses(cal, t - rev.debut); if (n > rebonds) { rebonds = n; if (!reduit) vibrer(15); } }
    phaseT -= dt;
    if (phaseT > 0 || phase === 'answer') return;
    if (phase === 'pret') nouvelleGrille();
    else if (phase === 'memo') aller('gap', GAP);
    else if (phase === 'gap') { aller('answer', 0); reponseA = t; consigne2 = ''; }
    else if (phase === 'reveal') apresCorrection();
    else if (phase === 'montee') aller('memo', P.p.mem);
    else if (phase === 'perte') nouvelleGrille();
    else if (phase === 'victoire') finir();
  };

  const texte = (s, y, taille, couleur, poids = 600) => {
    c.fillStyle = couleur; c.font = `${poids} ${taille}px Fredoka, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s, G.l / 2, y);
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) { t += dt; avancer(dt); }
    if (finie) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const u = t - phaseDebut, M = phase === 'montee' || phase === 'victoire' ? D.montee(u, phase === 'montee' && ancienN !== g.n) : null;
    peindreCirque(c, G.l, G.h, t, enPause ? 0 : dt, ci, false, M && !reduit ? M.croise : 0);
    if (!g) { raf = requestAnimationFrame(dessiner); return; }
    const { cs, ox, oy, n } = G;
    c.save(); if (phase === 'perte') c.translate(D.secousse(u, reduit), 0);   // secousse courte : perte grave (REGLES.md §8)

    // consigne
    if (phase === 'memo') texte('Retiens les trampolines', 22, 18, '#e8f1fb');
    else if (phase === 'answer') { texte('Par où sort la balle ?', 22, 18, '#e8f1fb'); texte('Touche la case de sortie autour de la piste', 42, 13, '#93a7c2', 500); }
    else if (phase === 'reveal' && rev) {
      texte(rev.ok ? (mode === 'niveaux' || survie ? `Bien vu ! +${rev.points.total}` : 'Bien vu !') : 'Raté', 22, 18, rev.ok ? OK : ERR);
      texte(consigne2, 42, 13, '#93a7c2', 500);
    }
    if (mode === 'niveaux' && (phase === 'memo' || phase === 'gap')) texte(`Grille ${P.jouees + 1} / ${C.GRILLES}`, 42, 13, '#93a7c2', 500);
    // Voltige : ●●○, les grilles justes vers le niveau suivant
    if (survie && (phase === 'memo' || phase === 'gap' || phase === 'answer' || phase === 'reveal'))
      D.progression(c, G.l / 2, 57, phase === 'reveal' && rev.ok && rev.monte ? C.JUSTES_PAR_NIVEAU : P.justesNiveau, C.JUSTES_PAR_NIVEAU, 4);

    if (phase === 'memo' || phase === 'gap') {
      D.piste(c, G);
      if (phase === 'memo') {
        D.trampolines(c, G, g, phaseT < 0.15 ? Math.max(0, phaseT / 0.15) : 1);
        const f = Math.max(0, phaseT / P.p.mem), by = Math.max(50, oy - 14);   // barre de mémorisation, au-dessus des cases de sortie du haut
        c.fillStyle = 'rgba(232,241,251,.12)'; rond(c, ox + cs, by, n * cs, 6, 3); c.fill();
        c.fillStyle = '#5fc4ff'; rond(c, ox + cs, by, n * cs * f, 6, 3); c.fill();
      }
    } else if (phase === 'answer') {
      D.piste(c, G, { cacher: D.caseBord(g.entree, n), actif: true });
      D.depart(c, G, g, reduit ? 1 : (t - reponseA) / 0.2 + 0.2);
    } else if (phase === 'reveal') {
      D.piste(c, G, { cacher: D.caseBord(g.entree, n) });
      D.revelation(c, G, g, cal, t - rev.debut, rev, reduit);
    } else if (M) {   // passage de niveau ou victoire : la piste rebondit (et grandit si sa taille change), les projecteurs se croisent
      const e = reduit ? 1 : M.echelle;
      if (phase === 'montee' && ancienN !== n && M.croissance < 1) { D.piste(c, D.geometrie(G.l, G.h, ancienN, HAUT), { echelle: e, alpha: 1 - M.croissance }); D.piste(c, G, { echelle: e * (0.88 + 0.12 * M.croissance), alpha: M.croissance }); }
      else D.piste(c, G, { echelle: e });
      if (phase === 'victoire') { if (!reduit) D.confettis(c, G.l, G.h, u); D.bandeauNiveau(c, G.l, 'Voltige réussie !', 'Niveau 20 franchi', u < 0.25 ? M.bandeau : 1); }
      else { D.bandeauNiveau(c, G.l, `Niveau ${P.niveau}`, `${n}×${n} · ${g.k} trampolines`, reduit ? 1 : M.bandeau); D.progression(c, G.l / 2, 57, 0, C.JUSTES_PAR_NIVEAU, 4); }
    } else if (phase === 'perte') {
      D.piste(c, G, { alpha: 0.5 });
      D.perte(c, G.l, G.h, u, vies + 1, 3, reduit);
    }
    c.restore();
    // points gagnés
    if (gain && t >= gain.debut && t - gain.debut < 1.2) {
      const [sr, sc] = D.caseBord(g.sortie, n), a = 1 - (t - gain.debut) / 1.2;
      c.globalAlpha = Math.max(0, a); c.fillStyle = OK; c.font = '700 22px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(gain.texte, Math.max(40, Math.min(G.l - 40, D.cx(G, sc))), Math.max(HAUT, D.cy(G, sr) - cs * 0.6 - (1 - a) * 26)); c.globalAlpha = 1;
    }
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    if (tour && !tour.res) { tour.res = 'fin'; tour.end = +horloge.toFixed(2); }
    const rt = P.reponses ? (P.rtTotal / P.reponses).toFixed(1).replace('.', ',') + ' s' : '–';
    const stats = mode === 'niveaux'
      ? [{ nom: 'Grilles justes', valeur: `${P.justes} / ${C.GRILLES}` }, { nom: 'Temps de réponse moyen', valeur: rt }]
      : [{ nom: 'Grilles justes', valeur: String(P.justes) }, { nom: 'Temps de réponse moyen', valeur: rt }];
    signaler('fin', { stats, journal: { v: VERSION, rounds } });
  }

  canvas._trampolines = () => ({ phase, g, G, rev });   // lecture seule, pour les tests automatiques
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true; },
    reprendre() { enPause = false; avant = performance.now(); },
    // Fin demandée par le cadre (plus de vie, niveau 20 franchi) : la correction et son animation se terminent, puis fin.
    terminer() { arret = true; if (phase !== 'reveal' && phase !== 'perte' && phase !== 'victoire') finir(); },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); },
    redimensionner() { mettreEnPage(); }
  };
}
const TUTO = [
  { titre: 'Retiens', texte: 'Des trampolines s’affichent 3 secondes sur la piste. Retiens leur place et leur sens : ils vont disparaître.' },
  { titre: 'Devine la sortie', texte: 'La balle apparaît sur un bord.<br>Elle file tout droit et tourne à angle droit sur chaque trampoline.<br>Touche la case par où elle sortira.' },
  { titre: 'Marque des points', texte: 'Une grille juste rapporte des points, et plus encore si tu réponds vite.<br>Le trajet se révèle ensuite.' }
];

export default {
  id: 'trampolines',
  nom: 'Trampolines',
  categorie: 'mem',
  version: '0.1.4',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Retiens les trampolines, devine où sort la balle.',
  couleur: { nuit: '#f08cff', jour: '#9c1fb0', contraste: '#e7a0ff' },
  vie: '<path fill-rule="evenodd" d="M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17zM3.4 10.7h17.2v2.6H3.4z"/>',
  tutoriel: TUTO.map((c, k) => ({ ...c, dessin: illustration(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 10 grilles, 2 min.' },
    chrono: { nom: 'Parade', objectif: 'Combien de grilles justes en 1 min, à pleine charge ?', charge: C.CHARGE_CHRONO },
    survie: { nom: 'Voltige', objectif: 'Jusqu’où tiendras-tu ? Un niveau de plus toutes les 3 grilles justes. 3 vies.', montee: 3 }
  },
  niveaux: C.NIVEAUX,
  seuilAu: () => C.GRILLES,
  decor,
  vignette,
  partie
};
