// Tir forain — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/tir-forain/fiche.md ; référence visuelle : jeux/tir-forain/maquette.html (tout est dessiné par dessin.js).
// Logique pure dans coeur.js (niveaux, sorties, consignes, score) ; ici : décor, tutoriel, partie, son, signaux au cadre.
// Le jeu tient son score en Niveaux (pénalité des intrus) et son temps ; le cadre tient le bandeau, les vies, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { horloge } from '../../app/commun/horloge.js';                 // briques communes (REGLES.md §9)
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';

const VERSION = '0.5.3';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#ff8fb8', jour: '#b0285f', contraste: '#ff8cc6' };

// ---------- Son : deux coups de cloche au changement de cible (fiche §2), réglage « Son » du hub ----------
let audio = null;
const sonActif = () => { try { return (JSON.parse(localStorage.getItem('brainer.reglages') || '{}').son ?? true) !== false } catch (e) { return true } };
function debloquerSon() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.() } catch (e) { audio = null } }
function cloche() {
  if (!audio || !sonActif()) return;
  try {
    const t0 = audio.currentTime;
    [[988, 0], [1319, 0.13]].forEach(([f, d]) => {
      const o = audio.createOscillator(), o2 = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.76;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.25, t0 + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.45);
      o.connect(g); o2.connect(g); g.connect(audio.destination); o.start(t0 + d); o2.start(t0 + d); o.stop(t0 + d + 0.5); o2.stop(t0 + d + 0.5);
    });
  } catch (e) {}
}
const vibrer = (on, ms) => { if (on) try { navigator.vibrate?.(ms) } catch (e) {} };

// ---------- Décor : le stand, une cible se dresse et pivote de temps en temps ----------
function decor(canvas) {
  const c = canvas.getContext('2d'), cache = {};
  let raf = 0;
  const dessiner = ms => { const { l, h } = preparer(canvas, c); D.decor(c, l, h, ms / 1000, cache); raf = requestAnimationFrame(dessiner) };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf), redimensionner: () => { cache.G = null } };
}

// ---------- Vignette de la tuile du hub : boucle courte, 30 images par seconde (REGLES.md §1) ----------
function vignette(canvas) {
  const c = canvas.getContext('2d'), cache = {};
  let raf = 0, dernier = -1;
  const dessiner = ms => { raf = requestAnimationFrame(dessiner); if (ms - dernier < 30) return; dernier = ms;
    const { l, h } = preparer(canvas, c); D.vignette(c, l, h, ms / 1000, cache) };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Tutoriel : 3 cartes (fiche §6), illustrations animées ----------
const TUTO = [
  { titre: 'Vise les posters', texte: 'Les posters Wanted montrent tes cibles. Touche-les quand elles se dressent, avant qu’elles ne redescendent.' },
  { titre: 'Regarde avant de tirer', texte: 'Les cibles se dressent de dos, puis se retournent. À la cloche, les posters changent : un ou deux animaux à viser.' },
  { titre: 'Les lampions', texte: 'Cible touchée : un lampion s’allume ; erreur : il s’éteint. En Carton plein, reste au-dessus du repère.' }
];
function carteTuto(k) {
  return canvas => {
    const c = canvas.getContext('2d');
    let raf = 0, S = null;
    const scene = ms => {
      const { l, h, dpr } = preparer(canvas, c), t = ms / 1000;
      if (!S || S.l !== l || S.h !== h) {   // une fente à droite, les posters à gauche
        const cel = Math.min(l * 0.3, h * 0.55), yr = h * 0.93, cx = l * 0.74;
        const G = { l, h, cel, R: cel * 0.3, col: 1, lig: 1, ox: cx - cel / 2, oy: yr - 0.86 * cel, W: cel, H: cel, centres: [[cx, yr]] };
        S = { l, h, G, fond: D.peindreStand(G, dpr) };
      }
      const G = S.G, [cx, cy] = G.centres[0], R = G.R, K = charte(canvas, { jeu: COULEUR.nuit }), up = q => D.cl(q / D.MONTEE);
      c.drawImage(S.fond, 0, 0, l, h);
      const cyc = k === 2 ? 3.2 : 2.6, u = t % cyc;
      let vis = ['canard'], b = null, fx = null, kp = 1, avant = null;
      const tombe = (face, t0, pts) => { const q = (u - t0) / 0.5; if (u < t0) return { face, sortie: up(u - (t0 - 0.7)) };
        fx = () => { const e = (u - t0) / 0.7; D.eclats(c, cx, cy - R * 1.75, R, e); D.etoiles(c, cx, cy - R * 1.75, R, e); D.points(c, cx, cy - R * 3.1, pts, K.jeu, e, 16, K.police) };
        return { face, tombe: D.cl(q / 0.4), sortie: q < 0.5 ? 1 : 1 - D.lisse((q - 0.5) / 0.5) } };
      if (k === 0) b = tombe('canard', 1.0, '+15');
      else if (k === 1) {
        if (u < 1.4) { const m = 0.5; b = { face: u < m ? 'dos' : 'canard', vers: 'canard', tour: u < m ? D.cl((u - (m - D.PIVOT)) / D.PIVOT) : 0, sortie: u < 1.2 ? up(u) : Math.max(0, (1.4 - u) / D.DESCENTE) } }
        else { vis = ['lapin', 'loup']; avant = ['canard']; kp = D.cl((u - 1.5) / 0.7) }
      } else if (u < 1.6) b = tombe('canard', 1.0, '+15');
      else {
        const uu = u - 1.6, q = (uu - 0.9) / 0.45;
        if (uu < 0.9) b = { face: 'loup', sortie: up(uu) };
        else { b = { face: 'loup', sursaut: D.cl(q), sortie: q < 0.4 ? 1 : Math.max(0, 1 - D.lisse((q - 0.4) / 0.6)) };
          fx = () => { const e = (uu - 0.9) / 0.9; D.croix(c, cx + R * 1.1, cy - R * 2.9, R * 0.55, K.err, e); D.points(c, cx - R * 0.5, cy - R * 3.1, '−15', K.err, e, 16, K.police) } }
      }
      if (b) D.cible(c, cx, cy, G, b);
      D.rail(c, G, 0); fx?.();
      if (k === 2) D.lampionsCarte(c, cx, cy - G.cel * 1.15, cy + 4, G.cel * 0.66, 16, u, t);   // les lampions : un allumé, puis deux perdus
      D.guirlande(c, l, t);
      // posters, réduits dans la moitié gauche
      const lp = l * 0.56, z = 0.85;
      c.save(); c.translate(0, 38 - D.zonePosters(lp / z).y * z); c.scale(z, z);
      D.posters(c, lp / z, Object.fromEntries(D.ANIMAUX.map(a => { const on = vis.includes(a), chg = avant && on !== avant.includes(a); return [a, { on, k: chg ? kp : 1 }] })), K.police);
      c.restore();
      raf = requestAnimationFrame(scene);
    };
    raf = requestAnimationFrame(scene);
    return { arreter: () => cancelAnimationFrame(raf), redimensionner: () => { S = null } };
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations = true }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau);
  const survie = P.survie;
  canvas.style.touchAction = 'manipulation';
  const H = survie ? null : horloge({ duree: Math.round(C.dureeNiveau(P.niveau)), signaler });   // temps estimé de la partie (fiche §5)
  let raf = 0, avant = performance.now(), t = 0, enPause = false, finie = false;
  let G = null, fond = null, cle = '';
  const effets = [], posters = Object.fromEntries(D.ANIMAUX4.map(a => [a, { on: a === 'canard', t: -9 }]));
  // Lampions (fiche §3) : valeurs affichées qui rattrapent celles du cœur ; effets ; fête du palier franchi ou de la partie parfaite
  const L = { lit: 0, lost: 0, fx: [], vide: -9, plein: null };
  const lampionFx = (type, i) => L.fx.push({ type, i, t0: t });
  debloquerSon();

  const geom = () => {
    const { l, h, dpr } = preparer(canvas, c), k = `${l}x${h}x${dpr}x${P.p.trous}`;
    if (k !== cle) { cle = k; G = D.geometrie(l, h, P.p.trous, 22); fond = D.peindreStand(G, dpr) }   // 22 px de chaque côté : les lampions
    return { l, h };
  };
  const etat = () => survie ? { serie: P.serie } : { score: Math.round(P.score), serie: P.serie };

  // Carton plein : valeur de référence d'une cible (REGLES.md §5) ; le cadre la multiplie par seuil ÷ (L × montée) = 1 000 ÷ montée
  const valeurRef = n => 1000 * n / (n <= 10 ? C.NIVEAUX[n - 1].seuil : C.parametres(n).seuil);
  let tempsVu = -1;
  let plaque = false;   // annonce de l'ours : cloche au plaquage de l'affiche
  const traiter = evs => {
    for (const e of evs) {
      if (e.type === 'consigne' || e.type === 'annonce') {
        for (const a of D.ANIMAUX4) { const on = e.vise.includes(a); if (on !== posters[a].on) posters[a] = { on, t: e.type === 'annonce' && a === 'ours' ? t - 1 : t } }   // l'ours : son poster est l'affiche de l'annonce
        if (e.type === 'consigne') { cloche(); vibrer(vibrations, [40, 60, 40]) } else plaque = false;
        signaler('evenement', { type: e.type, vise: e.vise, t: +P.t.toFixed(2) });
      } else if (e.type === 'rate') {
        effets.push({ k: 'croixM', i: e.cible.i, t0: t, d: 0.9 });
        lampionFx('perdu', Math.max(0, P.lampions.n - Math.ceil(P.lampions.lost)));
        signaler('erreur', etat()); vibrer(vibrations, 30);
      } else if (e.type === 'palier') {   // palier franchi : le reste des 1 000 points en bonus, puis palier suivant (21 : victoire)
        L.plein = t;
        if (e.bonus) signaler('bonus', { points: e.bonus * valeurRef(e.depuis) });
        signaler('niveau', { niveau: e.niveau });
        vibrer(vibrations, [20, 40, 20, 40, 60]);
      } else if (e.type === 'ticket') {   // pas franchi en 1 minute : un ticket, le palier repart
        L.vide = t; lampionFx('vide', 0); signaler('vie'); vibrer(vibrations, 120);
      } else if (e.type === 'fin') finir();
    }
  };

  const toucher = ev => {
    debloquerSon();
    if (enPause || finie || !G) return;
    const { x, y } = pointeur(canvas, ev), i = D.trouSous(G, x, y);
    if (i < 0) return;
    const r = P.taper(i);
    if (!r) return;   // fente vide : aucun effet
    if (r.type === 'ok') {
      // Carton plein : le cadre compte 1 000 ÷ montée par cible, jamais plus de 1 000 par palier (au-delà, la cible ne rapporte rien)
      const pts = survie ? (r.compte ? Math.round(1000 / C.visees30(r.niveau)) : 0) : Math.round(r.points);
      effets.push({ k: 'tape', i, t0: t, d: 0.7, pts });
      lampionFx('ok', Math.max(0, Math.ceil(P.lampions.lit) - 1));
      signaler('reussite', { niveau: r.niveau, ...(survie ? (r.compte ? {} : { points: 0 }) : { points: r.points }), ...etat() });
      if (!survie && P.ok === P.k.visees && P.erreurs === 0) L.plein = t;   // partie parfaite : la colonne est pleine
      vibrer(vibrations, 12);
    } else {
      effets.push({ k: 'croix', i, t0: t, d: 0.9, pen: Math.round(r.penalite) });
      lampionFx('perdu', Math.max(0, P.lampions.n - Math.ceil(P.lampions.lost)));
      signaler('erreur', etat()); vibrer(vibrations, 50);
    }
  };
  canvas.addEventListener('pointerdown', toucher);

  // État d'une cible à l'instant (fiche §2 : dos puis demi-tour, bascule, sursaut, retour de dos)
  const vue = a => {
    const age = P.t - a.t0, fin = a.res ? a.tf : a.t0 + a.deh;
    let sortie = Math.min(1, age / D.MONTEE);
    const b = { face: a.animal };
    if (!a.res && age < a.dos) Object.assign(b, { face: 'dos', vers: a.animal, tour: D.cl((age - (a.dos - D.PIVOT)) / D.PIVOT) });
    if (a.res === 'ok') { const k = (P.t - a.tf) / 0.5; b.tombe = D.cl(k / 0.4); sortie = k < 0.5 ? 1 : 1 - D.lisse((k - 0.5) / 0.5) }
    else if (a.res === 'intrus') { const k = (P.t - a.tf) / 0.45; b.sursaut = D.cl(k); sortie = k < 0.4 ? 1 : 1 - D.lisse((k - 0.4) / 0.6) }
    else if (a.res === 'rate') { const k = P.t - a.tf; Object.assign(b, { vers: 'dos', tour: D.cl(k / D.PIVOT) }); sortie = 1 - D.cl((k - D.PIVOT) / D.DESCENTE) }
    else if (a.res) sortie = Math.min(sortie, 1 - D.cl((P.t - a.tf) / D.DESCENTE));
    else if (P.t > fin - D.DESCENTE) sortie = Math.min(sortie, (fin - P.t) / D.DESCENTE);
    b.sortie = D.cl(sortie);
    return b;
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      const trousAvant = P.p.trous;
      traiter(P.avancer(dt));
      if (H) H.avancer(dt);
      // Carton plein : barre du palier sous le bandeau (temps avant le ticket, 1 minute)
      if (survie && !P.victoire && Math.floor(t * 4) !== tempsVu) { tempsVu = Math.floor(t * 4); signaler('temps', { restant: Math.round(Math.max(0, C.PALIER_MAX - P.duree) * 1000), total: C.PALIER_MAX * 1000 }) }
      if (P.p.trous !== trousAvant) cle = '';
    }
    if (finie) return;
    const { l, h } = geom(), K = charte(canvas, { jeu: COULEUR.nuit }), R = G.R, nuit = survie ? Math.max(0, (P.niveau - 10) / 10) : 0;
    c.drawImage(fond, 0, 0, l, h);
    for (let r = 0; r < G.lig; r++) {
      for (let q = 0; q < G.col; q++) { const j = r * G.col + q, [x, y] = G.centres[j], a = P.actives.find(b => b.i === j); if (a) D.cible(c, x, y, G, vue(a)) }
      D.rail(c, G, r);
    }
    for (let k = effets.length - 1; k >= 0; k--) {
      const e = effets[k], u = (t - e.t0) / e.d;
      if (u >= 1 || !G.centres[e.i]) { effets.splice(k, 1); continue }
      const [x, y] = G.centres[e.i];
      if (e.k === 'tape') { D.eclats(c, x, y - R * 1.75, R, u); D.etoiles(c, x, y - R * 1.75, R, u); if (e.pts) D.points(c, x, y - R * 3.2, '+' + e.pts, K.jeu, u, 18, K.police) }
      else if (e.k === 'croix') { D.croix(c, x + R * 1.1, y - R * 2.9, R * 0.55, K.err, u); if (e.pen) D.points(c, x - R * 0.4, y - R * 3.2, '−' + e.pen, K.err, u, 16, K.police) }
      else if (e.k === 'croixM') D.croix(c, x + R * 1.1, y - R * 0.6, R * 0.42, K.muted, u);
    }
    D.voileNuit(c, l, h, nuit * 0.8);
    D.guirlande(c, l, t, nuit);
    // lampions : la colonne se vide au ticket perdu, puis repart des valeurs du cœur
    const J = P.lampions, vide = t - L.vide < 0.45;
    for (const [k, v] of [['lit', vide ? 0 : J.lit], ['lost', vide ? 0 : J.lost]]) L[k] += Math.sign(v - L[k]) * Math.min(Math.abs(v - L[k]), dt * (vide ? 40 : 14));
    L.fx = L.fx.filter(f => t - f.t0 < 0.6);
    D.jauges(c, G, { n: J.n, lit: L.lit, lost: L.lost, seuil: J.seuil, alerte: J.alerte, t,
      plein: L.plein != null && t - L.plein < 1.6 ? (t - L.plein) / 1.6 : null, fx: L.fx.map(f => ({ ...f, k: (t - f.t0) / 0.6 })) });
    const liste = P.p.animaux > 3 ? D.ANIMAUX4 : D.ANIMAUX;
    D.posters(c, l, Object.fromEntries(liste.map(a => [a, { on: posters[a].on && !(a === 'ours' && typeof P.ours === 'number'), k: D.cl((t - posters[a].t) / 0.7) }])), K.police, liste);
    if (typeof P.ours === 'number') {   // annonce de l'ours : l'affiche vole, se plaque, puis s'envole jusqu'à son clou
      const k = (P.t - P.ours) / C.ANNONCE_OURS;
      if (k >= 0.16 && !plaque) { plaque = true; cloche(); vibrer(vibrations, [30, 40, 80]) }
      D.annonceAnimal(c, l, h, k, 'ours', D.placePoster(l, 'ours', D.ANIMAUX4), K.police);
    }
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const stats = [
      { nom: 'Cibles épargnées', valeur: `${P.epargnes} / ${P.epargnes + P.fautes}` },
      { nom: 'Réaction moyenne', valeur: P.reactions.length ? `${P.reactionMoyenne} ms` : '—' }
    ];
    signaler('fin', { stats, journal: { v: VERSION, mode, level: survie ? 1 : P.niveau, reached: P.niveau, score: Math.round(P.score), prec: +P.precision.toFixed(3),
      sorties: P.journal, changements: P.changements } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vies, victoire) : plus rien ne se dresse, les cibles levées finissent.
    terminer() { P.terminer(); if (!P.actives.some(a => !a.res)) finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher) },
    redimensionner() { cle = '' }
  };
}

export default {
  id: 'tir-forain',
  nom: 'Tir forain',
  categorie: 'ctl',
  version: '0.5.3',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Touche les cibles des posters Wanted, jamais les autres.',
  couleur: COULEUR,
  vie: `<path d="${D.VIE.d}" fill-rule="${D.VIE.regle}" transform="rotate(${D.VIE.rot} 12 12)"/>`,
  tutoriel: TUTO.map((x, k) => ({ titre: x.titre, texte: x.texte, dessin: carteTuto(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 2 minutes au stand.' },
    survie: { nom: 'Carton plein', objectif: 'Jusqu’où tiendras-tu ? 3 tickets.', etape: 'Palier', montee: C.visees30 }
  },
  niveaux: C.NIVEAUX,
  seuilAu: L => C.parametres(L).seuil,
  decor,
  vignette,
  partie
};
