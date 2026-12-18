// Décodeur — module du hub (contrat : REGLES.md §1). Rendu Canvas 2D, saisie tactile et clavier.
// Spec : jeux/decodeur/fiche.md ; logique pure : coeur.js ; maquette validée : jeux/decodeur/maquette.html.
import * as C from './coeur.js';
import { horloge } from '../../app/commun/horloge.js';                 // briques communes (REGLES.md §9)
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';
import { dessinerBouton, surBouton } from '../../app/commun/bouton.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.5.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const PRET = 0.7;          // « Prêt ? » au début, horloge arrêtée (s)
const LED = 0.08;          // les témoins s'allument un à un (s)
const SUITE_OK = 1.4;      // code cassé : le code reste révélé avant le suivant (s)
const SUITE_KO = 1.8;      // code perdu : idem, un peu plus long pour le lire (s)
const ALARME = 1.6;        // Infiltration : alarme quand le temps du code est écoulé (s)
const PROCHE = 10;         // Infiltration : temps du code en rouge les 10 dernières secondes
const FONTE = 'Fredoka, system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
// Décor (ne change pas avec l'apparence) : terminal sombre, vert phosphore des témoins, 8 voyants sans vert.
const FOND = '#06110b', FOND2 = '#0c2216', GRILLE = '#1f4a2b', TEXTE = '#8fd79b', TEXTE2 = '#5f9a6b', PHOSPHORE = '#72f57e', BLANC = '#f3f7f4';
const AIDE_TXT = '#b9f0c3', ORANGE = '#ffcf7a', OK = '#5fe0a0', ERR = '#ff7a6b';
const VOYANTS = ['#ff5b5b', '#ff9d3c', '#ffe04a', '#49dcff', '#5b86ff', '#b46dff', '#ff70cf', '#eef2f5'];
// Astuces de méthode (zone d'aide) : comment choisir le prochain essai, jamais la réponse (fiche §3).
const ASTUCES = ['● + ○ = vos couleurs présentes dans le code', '● + ○ = vos couleurs présentes dans le code', 'Changez toutes les couleurs d’un essai à l’autre',
  'Changez une couleur à la fois et comparez ● + ○', 'Changez une couleur à la fois et comparez ● + ○', 'Trouvez d’abord les couleurs, puis leur ordre',
  'Une seule couleur par essai compte ses doublons', 'Une seule couleur par essai compte ses doublons', 'Barrez un voyant pour tester une hypothèse', 'Une couleur à la fois, puis l’ordre'];
const astuce = L => ASTUCES[Math.min(L, 10) - 1];
// Aide daltonisme : une forme par couleur (rond, triangle, carré, losange, étoile, croix, cœur, hexagone), dans un carré de 24.
const FORMES = [
  c => { c.arc(12, 12, 7, 0, 7) },
  c => { c.moveTo(12, 4); c.lineTo(20, 19); c.lineTo(4, 19); c.closePath() },
  c => { c.rect(5, 5, 14, 14) },
  c => { c.moveTo(12, 3); c.lineTo(20, 12); c.lineTo(12, 21); c.lineTo(4, 12); c.closePath() },
  c => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.6 : 8.6; c.lineTo(12 + Math.cos(a) * r, 12.5 + Math.sin(a) * r) } c.closePath() },
  c => { c.moveTo(9, 3); c.lineTo(15, 3); c.lineTo(15, 9); c.lineTo(21, 9); c.lineTo(21, 15); c.lineTo(15, 15); c.lineTo(15, 21); c.lineTo(9, 21); c.lineTo(9, 15); c.lineTo(3, 15); c.lineTo(3, 9); c.lineTo(9, 9); c.closePath() },
  c => { c.moveTo(12, 20.5); c.bezierCurveTo(4, 14, 3, 11, 3, 8.5); c.bezierCurveTo(3, 3.5, 10, 3, 12, 7.5); c.bezierCurveTo(14, 3, 21, 3.5, 21, 8.5); c.bezierCurveTo(21, 11, 20, 14, 12, 20.5); c.closePath() },
  c => { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; c.lineTo(12 + Math.cos(a) * 9, 12 + Math.sin(a) * 9) } c.closePath() }
];
const temoinsTxt = r => r.b + r.m ? '●'.repeat(r.b) + '○'.repeat(r.m) : 'rien';
const pl = n => n > 1 ? 's' : '';

// ---------- Dessins partagés ----------
function peindreFond(c, l, h, t = 0) {
  const g = c.createRadialGradient(l / 2, 0, 0, l / 2, 0, Math.max(l, h) * 0.9);
  g.addColorStop(0, FOND2); g.addColorStop(1, FOND); c.fillStyle = g; c.fillRect(0, 0, l, h);
  c.fillStyle = 'rgba(114,245,126,.035)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, l, 1);   // lignes d'écran cathodique
  const y = ((t * 0.18) % 1.3 - 0.15) * h, b = c.createLinearGradient(0, y - 60, 0, y + 60);   // balayage lent
  b.addColorStop(0, 'rgba(114,245,126,0)'); b.addColorStop(0.5, 'rgba(114,245,126,.07)'); b.addColorStop(1, 'rgba(114,245,126,0)');
  c.fillStyle = b; c.fillRect(0, y - 60, l, 120);
}

// Un voyant de couleur k (ou une case vide si k < 0), de rayon r ; barre : croix d'hypothèse du joueur.
function voyant(c, k, x, y, r, formes, a = 1, barre = false) {
  c.save(); c.globalAlpha = a;
  if (k < 0) {
    c.strokeStyle = GRILLE; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.arc(x, y, Math.max(1, r - 1), 0, 7); c.stroke(); c.setLineDash([]);
  } else {
    if (barre) c.globalAlpha = a * 0.35;
    c.shadowColor = VOYANTS[k]; c.shadowBlur = r * 0.6;
    c.fillStyle = VOYANTS[k]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x, y + r * 0.18, r, 0.15 * Math.PI, 0.85 * Math.PI); c.fill();   // ombre du bas
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); c.fill();       // reflet
    if (formes) { c.save(); c.translate(x - r * 0.62, y - r * 0.62); c.scale(r * 1.24 / 24, r * 1.24 / 24); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); FORMES[k](c); c.fill(); c.restore() }
    if (barre) { c.globalAlpha = a; c.strokeStyle = '#04140a'; c.lineWidth = Math.max(2, r * 0.22); c.lineCap = 'round'; const d = r * 0.62;
      c.beginPath(); c.moveTo(x - d, y - d); c.lineTo(x + d, y + d); c.moveTo(x + d, y - d); c.lineTo(x - d, y + d); c.stroke() }
  }
  c.restore();
}

// Une case cachée du code (« ? »).
function cache(c, x, y, r) {
  c.fillStyle = '#0c1a12'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = '#24452e'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#4f8a5c'; c.font = `700 ${Math.round(r)}px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + 1);
}

// Témoins d'un essai : ● bien placé (phosphore), ○ mal placé (anneau blanc), · rien ; sur 2 rangs. allumes : combien sont visibles.
function temoins(c, x, y, n, b, m, s, allumes = n) {
  const cols = Math.ceil(n / 2), pas = s * 1.35;
  for (let i = 0; i < n; i++) {
    const cx = x + (i % cols) * pas + s / 2, cy = y + (Math.floor(i / cols) - 0.5) * pas;
    const v = i < allumes ? (i < b ? 'b' : i < b + m ? 'm' : '') : '';
    c.beginPath(); c.arc(cx, cy, s / 2, 0, 7);
    if (v === 'b') { c.fillStyle = PHOSPHORE; c.shadowColor = PHOSPHORE; c.shadowBlur = 6; c.fill(); c.shadowBlur = 0 }
    else if (v === 'm') { c.strokeStyle = BLANC; c.lineWidth = 1.8; c.stroke() }
    else { c.strokeStyle = GRILLE; c.lineWidth = 1.5; c.stroke() }
  }
  return cols * pas;
}

// Illustrations du tutoriel (maquette, onglet Tutoriel) : un cas d'usage par carte, code de 3 cases.
// lignes : [essai (couleurs ; k + 10 = voyant barré ; -1 = case vide), b, m, en cours ?]
const TUTO = {
  but: { code: true, lignes: [] },
  geste: { lignes: [[[0, 11, 12], 0, 1], [[3, 4, 5], 1, 1], [[4, 0, -1], 0, 0, true]] },
  temoins: { lignes: [[[0, 1, 2], 0, 2], [[2, 0, 4], 2, 0], [[2, 0, 3], 3, 0]] }
};
function carteTuto(quoi) {
  return canvas => {
    const c = canvas.getContext('2d'), T = TUTO[quoi];
    const dessiner = () => {
      const { l, h } = preparer(canvas, c); peindreFond(c, l, h);
      const r = Math.min(h * 0.09, l * 0.055), pas = r * 2.6, x0 = l / 2 - pas - r, n = Math.max(1, T.lignes.length);
      if (T.code) {
        const w = 3 * pas + r; c.strokeStyle = GRILLE; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(l / 2 - w / 2, h / 2 - r * 1.5, w, r * 3, 10); c.fill(); c.stroke();
        for (let i = 0; i < 3; i++) cache(c, l / 2 + (i - 1) * pas, h / 2, r);
        return;
      }
      T.lignes.forEach(([e, b, m, cur], j) => {
        const y = h * (j + 0.5) / n;
        if (cur) { c.fillStyle = 'rgba(114,245,126,.08)'; c.strokeStyle = 'rgba(114,245,126,.35)'; c.beginPath(); c.roundRect(x0 - r * 1.6, y - r * 1.4, 3 * pas + r * 3.6, r * 2.8, 8); c.fill(); c.stroke() }
        e.forEach((k, i) => voyant(c, k >= 10 ? k - 10 : k, x0 + i * pas, y, r, false, 1, k >= 10));
        if (!cur) temoins(c, x0 + 3 * pas - r * 0.4, y, 3, b, m, r * 0.55);
      });
    };
    dessiner();
    return { redimensionner: dessiner };
  };
}

// ---------- Décor : poste d'écoute, voyants qui clignotent ----------
function decor(canvas) {
  const c = canvas.getContext('2d');
  const graines = Array.from({ length: 64 }, (_, i) => [(i * 5 + Math.floor(i / 8) * 3) % 8, Math.random() * 3.2]);
  let raf = 0;
  const dessiner = ms => {
    const t = ms / 1000, { l, h } = preparer(canvas, c);
    peindreFond(c, l, h, t);
    const cols = 8, pas = Math.min(l * 0.86 / cols, 44), r = pas * 0.3, x0 = (l - pas * (cols - 1)) / 2, y0 = h * 0.14;
    graines.forEach(([k, d], i) => {
      const a = 0.12 + 0.83 * Math.max(0, Math.sin(((t + d) / 3.2) * Math.PI * 2)) ** 2;
      voyant(c, k, x0 + (i % cols) * pas, y0 + Math.floor(i / cols) * pas, r, false, a);
    });
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Vignette de la tuile du hub (REGLES.md §1) : un essai se compose, les témoins s'allument, puis le code est cassé ----------
// Boucle de 4 s : 1er essai (4 voyants un à un, témoins 2 bien placés, 1 mal placé), 2e essai, 4 témoins phosphore et éclair.
function vignette(canvas) {
  const c = canvas.getContext('2d'), essais = [[[0, 4, 2, 5], 2, 1], [[0, 2, 4, 5], 4, 0]];
  let raf = 0, dernier = -1;
  const dessiner = ms => {
    raf = requestAnimationFrame(dessiner); if (ms - dernier < 30) return; dernier = ms;
    const t = ms / 1000, u = t % 4, { l, h } = preparer(canvas, c);
    if (l < 8 || h < 8) return;   // tuile cachée : rien à dessiner
    peindreFond(c, l, h, t);
    const r = Math.min(h * 0.13, l * 0.075), pas = r * 2.5, s = r * 0.62, lt = (4 / 2) * s * 1.35;
    const x0 = (l - (3 * pas + r * 1.6 + lt)) / 2 + r;
    essais.forEach(([e, b, m], j) => {
      const debut = j * 1.6, y = h * (0.33 + j * 0.36);
      e.forEach((k, i) => { const a = Math.min(1, Math.max(0, (u - debut - i * 0.18) / 0.12)); voyant(c, a > 0 ? k : -1, x0 + i * pas, y, r, false, a > 0 ? a : 1) });
      const allumes = Math.max(0, Math.min(4, Math.floor((u - debut - 0.8) / 0.12) + 1));
      temoins(c, x0 + 3 * pas + r * 1.6, y, 4, b, m, s, allumes);
    });
    if (u > 2.9) { c.globalAlpha = Math.max(0, 0.35 - (u - 2.9) * 0.3); c.fillStyle = PHOSPHORE; c.fillRect(0, 0, l, h); c.globalAlpha = 1 }   // code cassé
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, entrainement, signaler, daltonisme, vibrations }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau, { essai: niveauxEssai('decodeur') });
  const survie = P.survie, formes = !!daltonisme, entr = !!entrainement && !survie;   // Entraînement : codes sans fin, sans chrono
  canvas.style.touchAction = 'manipulation';
  let K = charte(canvas, { jeu: PHOSPHORE });

  let raf = 0, avant = performance.now(), t = 0;
  let enPause = false, arret = false, finie = false;
  let phase = 'pret', fin = PRET;        // pret | jeu | revele
  let code = null, ligne = [], dernier = null;   // code en cours (paramètres) ; essai en cours ; dernier essai noté (t)
  let revele = null, effets = [], secoue = 0, alarme = -9;
  let barres = new Set(), contra = null, possibles = 0, total = 0;   // voyants barrés « i:j » ; essai contredit ; codes possibles
  // Temps : Niveaux, 2 min pour la partie ; Infiltration, une horloge par code (2 min, puis moins au-delà du niveau 10) ; Entraînement, sans fin.
  const H = horloge({ duree: entr ? 1e9 : C.DUREE, signaler: survie || entr ? null : signaler });
  let Hc = null;
  const codes = [];                      // journal : un tour par code
  const instant = () => +(survie ? codes.reduce((s, x) => s + (x.d || 0), 0) + (Hc ? Hc.ecoule : 0) : H.ecoule).toFixed(1);

  // ---- mise en page ----
  let M = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, pad = 12;
    const dp = Math.min(50, (l - 2 * pad - 3 * 12) / 4);                 // voyants de la palette
    const bas = 2 * dp + 10 + 12 + 50 + 16;                              // palette (2 rangs) + Effacer / Valider
    M = { l, h, pad, dp, bas, haut: 28, yBas: h - bas };
    const yP = h - bas + 8, pasP = (l - 2 * pad) / 4;
    M.palette = Array.from({ length: 8 }, (_, k) => ({ x: pad + pasP * (k % 4 + 0.5), y: yP + dp / 2 + Math.floor(k / 4) * (dp + 10), r: dp / 2 }));
    const yb = yP + 2 * dp + 10 + 12, le = (l - 2 * pad - 10) * 0.38;
    M.effacer = { x: pad, y: yb, l: le, h: 50, texte: 'Effacer' };
    M.valider = { x: pad + le + 10, y: yb, l: l - 2 * pad - 10 - le, h: 50, texte: 'Valider' };
    calculer();
  };
  const calculer = () => {   // code caché, zone d'aide, puis les rangées d'essais : selon les cases et les essais du code en cours
    if (!code) return;
    const { l, pad, yBas, haut } = M, n = code.n, e = code.emax;
    M.rCode = Math.min(15, (l - 2 * pad - 120) / n / 2 - 4); M.ySecret = haut + M.rCode + 8;
    M.yAide = M.ySecret + M.rCode + 10; M.hAide = 40;
    const y0 = M.yAide + M.hAide + 6, zone = yBas - y0 - 4;
    const rangee = Math.max(24, Math.min(42, zone / e)), ledW = Math.ceil(n / 2) * 11 + 6;
    const r = Math.max(8, Math.min(rangee / 2 - 2, (l - 2 * pad - 26 - ledW - 10) / n / 2 - 3));
    Object.assign(M, { rangee, r, pas: 2 * r + 6, x0: pad + 26 + r, y0 });
    M.ledX = M.x0 + (n - 1) * M.pas + r + 14;
    M.pasCode = 2 * M.rCode + 8; M.xCode = pad + 12 + M.rCode;
  };
  const ligneY = i => M.y0 + i * M.rangee + M.rangee / 2;
  mettreEnPage();

  const aide = () => code.aide;
  const majAide = () => {   // codes possibles (niveaux à aide) et essai contredit, après chaque changement
    possibles = aide().cpt ? C.possibles(code, P.historique) : 0;
    majContra();
  };
  const majContra = () => { contra = aide().al && phase === 'jeu' && !ligne.includes(-1) ? C.contradiction(ligne, P.historique) : null };

  const nouveauCode = () => {
    if (arret || (!entr && P.fini)) return finir();
    code = P.nouveauCode(); ligne = Array(code.n).fill(-1); dernier = null; revele = null; barres = new Set();
    total = C.total(code); calculer(); phase = 'jeu';
    if (survie) Hc = horloge({ duree: C.tempsCode(code.niveau), signaler });
    majAide();
    codes.push({ t: instant(), lvl: code.niveau, n: code.n, k: code.k, dbl: code.dbl, essais: [], res: null, bar: 0 });
  };

  const valider = () => {
    if (enPause || finie || phase !== 'jeu' || ligne.includes(-1)) return;
    const tour = codes[codes.length - 1], r = P.proposer(ligne);
    tour.essais.push({ t: instant(), coh: r.coherent ? 1 : 0, b: r.b, m: r.m });
    dernier = { i: P.historique.length - 1, t };
    if (r.res === 'suite') { ligne = Array(code.n).fill(-1); majAide(); return }
    tour.res = r.res; tour.e = r.essais; if (Hc) tour.d = +Hc.ecoule.toFixed(1);
    revele = { t, ok: r.res === 'casse' }; phase = 'revele'; contra = null; fin = t + (r.res === 'casse' ? SUITE_OK : SUITE_KO) + code.n * LED;
    if (r.res === 'casse') {
      effets.push({ t: t + code.n * LED, txt: entr ? `${r.essais} essai${pl(r.essais)}${r.essais <= code.par ? ' ✓' : ''}` : `+${survie ? Math.round(1000 * C.part(code, r.essais)) : r.points}`, col: OK });
      signaler('reussite', { niveau: r.niveau, points: r.points, serie: P.serie });
      if (r.niveauMonte) signaler('niveau', { niveau: P.niveau });   // niveau 21 : le cadre déclare la victoire
      if (vibrations) try { navigator.vibrate?.(30) } catch (e) {}
    } else {
      secoue = t; effets.push({ t: t + code.n * LED, txt: '✕', col: ERR });
      signaler('erreur', { serie: 0 });
      if (survie) { if (vibrations) try { navigator.vibrate?.(140) } catch (e) {} signaler('vie') }
    }
  };
  const expirer = () => {   // Infiltration : le temps du code est écoulé, l'alarme se déclenche
    const tour = codes[codes.length - 1], r = P.expirer();
    tour.res = r.res; tour.e = r.essais; tour.d = +Hc.ecoule.toFixed(1);
    revele = { t, ok: false }; phase = 'revele'; contra = null; fin = t + ALARME + 0.4; alarme = t; secoue = t;
    effets.push({ t, txt: '✕', col: ERR });
    signaler('erreur', { serie: 0 });
    if (vibrations) try { navigator.vibrate?.([120, 80, 120, 80, 120]) } catch (e) {}
    signaler('vie');
  };
  const jouable = () => !enPause && !finie && phase === 'jeu';
  const ajouter = k => { if (!jouable() || k >= code.k) return; const i = ligne.indexOf(-1); if (i >= 0) { ligne[i] = k; majContra() } };
  const vider = i => { if (jouable() && i >= 0 && i < ligne.length) { ligne[i] = -1; contra = null } };
  const effacer = () => { if (jouable()) { ligne = ligne.map(() => -1); contra = null } };
  const barrer = (i, j) => { const k = `${i}:${j}`; if (barres.delete(k)) return; barres.add(k); codes[codes.length - 1].bar++ };

  const toucher = e => {
    if (!jouable()) return;
    const { x, y } = pointeur(canvas, e);
    if (surBouton(M.valider, x, y)) return valider();
    if (surBouton(M.effacer, x, y)) return effacer();
    for (let k = 0; k < 8; k++) { const p = M.palette[k]; if (Math.hypot(p.x - x, p.y - y) <= p.r + 6) return ajouter(k) }
    const i = Math.floor((y - M.y0) / M.rangee), j = Math.round((x - M.x0) / M.pas);
    if (i < 0 || i > P.historique.length || j < 0 || j >= code.n || Math.abs(x - (M.x0 + j * M.pas)) > M.pas / 2) return;
    if (i === P.historique.length) vider(j);   // ligne en cours : vider la case
    else barrer(i, j);                         // essai joué : barrer le voyant, pour raisonner
  };
  const touche = e => {
    if (!jouable()) return;
    const k = '12345678'.indexOf(e.key);
    if (k >= 0) { e.preventDefault(); ajouter(k) }
    else if (e.key === 'Backspace') { e.preventDefault(); vider(ligne.map(v => v >= 0).lastIndexOf(true)) }
    else if (e.key === 'Enter') { e.preventDefault(); valider() }
  };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', touche);

  const avancer = dt => {
    if (phase === 'pret') { if (t >= fin) nouveauCode(); return }
    if (survie) {
      if (phase === 'jeu' && Hc.avancer(dt)) expirer();
    } else if (H.avancer(dt) && !entr) {   // fin des 2 minutes : le code en cours n'est pas compté
      arret = true;
      if (phase === 'jeu') { const tour = codes[codes.length - 1]; if (tour && !tour.res) tour.res = 'temps'; return finir() }
    }
    if (phase === 'revele' && t >= fin) nouveauCode();
  };

  // ---- rendu ----
  const peindreEntete = () => {
    c.font = `600 13px ${MONO}`; c.textBaseline = 'middle'; c.fillStyle = TEXTE; c.textAlign = 'left';
    if (survie && code) {   // niveau, puis le temps du code (rouge les 10 dernières secondes)
      const txt = `NIVEAU ${code.niveau} · `, s = Math.ceil(Hc.restant), reste = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      c.fillText(txt, M.pad, 15); const w = c.measureText(txt).width;
      c.fillStyle = Hc.restant <= PROCHE && phase === 'jeu' ? (Math.floor(t * 2) % 2 ? ERR : '#ffb3a8') : TEXTE; c.fillText(reste, M.pad + w, 15); c.fillStyle = TEXTE;
    } else c.fillText(survie ? `NIVEAU ${P.niveau}` : entr ? `ENTRAÎNEMENT · CODE ${P.joues + (phase === 'revele' ? 0 : 1)}` : `CODE ${Math.min(C.CODES, P.joues + (phase === 'revele' ? 0 : 1))}/${C.CODES}`, M.pad, 15);
    if (code) { c.textAlign = 'right'; c.fillText(`ESSAI ${Math.min(code.emax, P.historique.length + (phase === 'jeu' ? 1 : 0))}/${code.emax} · PAR ${code.par}`, M.l - M.pad, 15) }
  };
  const peindreCode = () => {   // code caché ; niveau 1 : couleurs bien placées révélées ; niveaux 1 à 5 : codes possibles en haut à droite
    const n = code.n, x = M.pad, y = M.ySecret - M.rCode - 7, w = M.l - 2 * M.pad, hh = 2 * M.rCode + 14;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.strokeStyle = revele ? (revele.ok ? PHOSPHORE : ERR) : GRILLE; c.lineWidth = revele ? 2 : 1;
    c.beginPath(); c.roundRect(x, y, w, hh, 10); c.fill(); c.stroke();
    const vu = revele && t - revele.t >= n * LED, connues = aide().rev ? C.revelees(P.code, P.historique) : [];
    P.code.forEach((k, i) => {
      const cx = M.xCode + i * M.pasCode;
      if (vu || connues[i]) { voyant(c, k, cx, M.ySecret, M.rCode, formes);
        if (!vu) { c.strokeStyle = PHOSPHORE; c.lineWidth = 2; c.beginPath(); c.arc(cx, M.ySecret, M.rCode + 3, 0, 7); c.stroke() } }
      else cache(c, cx, M.ySecret, M.rCode);
    });
    if (aide().cpt && !revele) {
      c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillStyle = '#c9f5d2'; c.font = `700 17px ${MONO}`;
      c.fillText(`${possibles.toLocaleString('fr-FR')}/${total.toLocaleString('fr-FR')}`, M.l - M.pad - 10, M.ySecret + 1);
      c.fillStyle = '#7fa58a'; c.font = `500 10px ${FONTE}`; c.fillText(possibles > 1 ? 'codes possibles' : 'code possible', M.l - M.pad - 10, M.ySecret + 12);
    }
  };
  const peindreAide = () => {   // zone d'aide, toujours là : titre et doublons, puis alerte, résumé du dernier essai ou astuce du niveau
    const x = M.pad, y = M.yAide, w = M.l - 2 * M.pad, a = aide(), nh = P.historique.length, res = a.res && nh && !revele;
    let titre = 'Astuce', msg = astuce(code.niveau), col = AIDE_TXT;
    if (contra) { titre = 'Alerte'; col = ORANGE;
      msg = contra.deja ? `⚠ Déjà joué (essai ${contra.i + 1})` : a.al > 1 ? `⚠ Essai ${contra.i + 1} : il aurait reçu ${temoinsTxt(contra.recu)}, pas ${temoinsTxt(contra.vrai)}` : `⚠ Contredit l’essai ${contra.i + 1}` }
    else if (res) { const h = P.historique[nh - 1], ab = code.n - h.b - h.m; titre = `Essai ${nh}`;
      msg = `● ${h.b} bien placée${pl(h.b)} · ○ ${h.m} mal placée${pl(h.m)} · × ${ab} absente${pl(ab)}` }
    c.fillStyle = contra ? 'rgba(255,207,122,.1)' : 'rgba(114,245,126,.08)'; c.strokeStyle = contra ? 'rgba(255,207,122,.55)' : 'rgba(114,245,126,.35)';
    c.lineWidth = 1; c.setLineDash([4, 3]); c.beginPath(); c.roundRect(x, y, w, M.hAide, 9); c.fill(); c.stroke(); c.setLineDash([]);
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `600 12px ${FONTE}`; c.fillStyle = contra ? ORANGE : PHOSPHORE; c.fillText(titre, x + 9, y + 12);
    const tw = c.measureText(titre).width; c.font = `500 12px ${FONTE}`; c.fillStyle = col;
    c.fillText(` · ${code.dbl ? 'avec doublons' : 'sans doublon'}`, x + 9 + tw, y + 12);
    c.fillText(msg, x + 9, y + 28, w - 18);
  };
  const peindreEssais = () => {
    const n = code.n;
    P.historique.forEach((h, i) => {
      const y = ligneY(i);
      if (contra && contra.i === i) { c.fillStyle = 'rgba(255,207,122,.1)'; c.strokeStyle = 'rgba(255,207,122,.55)'; c.lineWidth = 1; c.beginPath(); c.roundRect(M.pad, y - M.rangee / 2 + 1, M.l - 2 * M.pad, M.rangee - 2, 8); c.fill(); c.stroke() }
      let dx = 0; if (revele && !revele.ok && i === P.historique.length - 1 && t - secoue < 0.4) dx = Math.sin((t - secoue) * 60) * 5;
      c.fillStyle = TEXTE2; c.font = `500 12px ${MONO}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(i + 1), M.pad + 18, y);
      h.essai.forEach((k, j) => voyant(c, k, M.x0 + j * M.pas + dx, y, M.r, formes, 1, barres.has(`${i}:${j}`)));
      const allumes = dernier && dernier.i === i ? Math.floor((t - dernier.t) / LED) : n;
      temoins(c, M.ledX, y, n, h.b, h.m, 9, allumes);
    });
    if (phase === 'jeu') {
      const i = P.historique.length, y = ligneY(i);
      c.fillStyle = 'rgba(114,245,126,.08)'; c.strokeStyle = 'rgba(114,245,126,.35)'; c.lineWidth = 1;
      c.beginPath(); c.roundRect(M.pad, y - M.rangee / 2 + 1, M.l - 2 * M.pad, M.rangee - 2, 8); c.fill(); c.stroke();
      c.fillStyle = TEXTE; c.font = `600 12px ${MONO}`; c.textAlign = 'right'; c.fillText(String(i + 1), M.pad + 18, y);
      ligne.forEach((k, j) => voyant(c, k, M.x0 + j * M.pas, y, M.r, formes));
    }
  };
  const peindreCommandes = () => {
    c.fillStyle = K.panel; c.fillRect(0, M.yBas, M.l, M.h - M.yBas);
    c.fillStyle = K.line; c.fillRect(0, M.yBas, M.l, 1);
    const k = code ? code.k : 8;
    M.palette.forEach((p, i) => voyant(c, i, p.x, p.y, p.r, formes, i < k ? 1 : 0.14));
    dessinerBouton(c, M.effacer, { style: 'neutre', actif: phase === 'jeu' && ligne.some(v => v >= 0), couleurs: K });
    dessinerBouton(c, M.valider, { actif: phase === 'jeu' && !ligne.includes(-1), couleurs: K });
  };
  const peindreAlarme = () => {   // terminal qui clignote en rouge, deux gyrophares, « ALARME »
    const d = t - alarme; if (d < 0 || d > ALARME) return;
    const l = M.l, h = M.yBas;
    c.fillStyle = Math.floor(d / 0.175) % 2 ? 'rgba(255,40,40,.08)' : 'rgba(255,40,40,.3)'; c.fillRect(0, 0, l, h);
    for (const x of [24, l - 24]) {
      const a = d * 10 * (x < l / 2 ? 1 : -1);
      c.save(); c.translate(x, 22); c.rotate(a);
      const g = c.createLinearGradient(0, 0, 130, 0); g.addColorStop(0, 'rgba(255,80,80,.7)'); g.addColorStop(1, 'rgba(255,80,80,0)');
      c.fillStyle = g; c.fillRect(0, -7, 130, 14); c.restore();
      c.shadowColor = '#ff3b3b'; c.shadowBlur = 18; c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(x, 22, 13, 0, 7); c.fill(); c.shadowBlur = 0;
    }
    c.font = `700 30px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText('ALARME').width + 28;
    c.fillStyle = 'rgba(40,0,0,.6)'; c.beginPath(); c.roundRect(l / 2 - tw / 2, h * 0.55 - 24, tw, 48, 10); c.fill();
    c.shadowColor = '#ff3b3b'; c.shadowBlur = 12; c.fillStyle = '#ffd0d0'; c.fillText('ALARME', l / 2, h * 0.55 + 1); c.shadowBlur = 0;
  };
  const peindreEffets = () => {
    effets = effets.filter(e => t - e.t < 1);
    for (const e of effets) {
      const d = t - e.t; if (d < 0) continue;
      c.globalAlpha = Math.max(0, 1 - d); c.fillStyle = e.col; c.font = `700 24px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(e.txt, M.l - M.pad - 44, M.ySecret - d * 24); c.globalAlpha = 1;
    }
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) { t += dt; avancer(dt) }
    if (finie) return;
    preparer(canvas, c);
    peindreFond(c, M.l, M.yBas, t);
    peindreEntete();
    if (phase === 'pret' || !code) {
      c.fillStyle = TEXTE; c.font = `600 24px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Prêt ?', M.l / 2, M.yBas / 2);
    } else { peindreCode(); peindreAide(); peindreEssais(); peindreEffets(); if (survie) peindreAlarme() }
    peindreCommandes();
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const moy = P.casses ? (P.essaisCasses / P.casses).toFixed(1).replace('.', ',') : '—';
    const stats = [{ nom: 'Codes cassés', valeur: String(P.casses) }, { nom: 'Essais par code', valeur: moy }];
    if (entr) { const p = C.parametres(niveau); stats.push({ nom: 'Codes perdus', valeur: String(P.perdus) });
      return signaler('fin', { stats, entete: `Niveau ${niveau} · ${p.n} cases · ${p.k} couleurs · ${p.dbl ? 'doublons possibles' : 'sans doublon'}` }) }
    signaler('fin', { stats, journal: { v: VERSION, variante: formes ? 'formes' : 'couleurs', wh: [Math.round(M.l), Math.round(M.h)], reached: Math.min(P.niveau, C.NIVEAU_MAX), codes: codes.slice(-60) } });
  }

  const apparence = new MutationObserver(() => { K = charte(canvas, { jeu: PHOSPHORE }) });   // l'apparence peut changer pendant une pause
  apparence.observe(document.documentElement, { attributes: true });
  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vie, victoire) : le code révélé reste affiché, puis fin.
    terminer() { arret = true; if (phase !== 'revele') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); apparence.disconnect(); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', touche) },
    redimensionner() { mettreEnPage() }
  };
}

export default {
  id: 'decodeur',
  nom: 'Décodeur',
  categorie: 'rai',
  version: '0.5.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Casse le code du coffre ennemi grâce aux témoins.',
  couleur: { nuit: '#72f57e', jour: '#1d7a2a', contraste: '#7dff6e' },
  vie: '<path fill-rule="evenodd" d="M7.5 6.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 0 1 0-11zm0 3.2a2.3 2.3 0 1 0 0 4.6a2.3 2.3 0 0 0 0-4.6z"/><path d="M12.6 10.7h9.4v2.6h-1.5v3.4h-2.5v-3.4h-1.2v2.3h-2.5v-2.3h-1.7z"/>',
  tutoriel: [
    { titre: 'Le but', texte: 'Trouve la combinaison du coffre :<br>des voyants colorés, cachés en haut.', dessin: carteTuto('but') },
    { titre: 'Le geste', texte: 'Touche les couleurs, puis Valide.<br>Barre un voyant d’un ancien essai<br>en le touchant pour raisonner.', dessin: carteTuto('geste') },
    { titre: 'Les témoins', texte: '● bonne couleur bien placée,<br>○ bonne couleur mal placée.<br>Moins d’essais, plus de points.', dessin: carteTuto('temoins') }
  ],
  modes: {
    niveaux: { objectif: 'Casse les 3 codes du niveau en 2 minutes.', entrainement: true },
    survie: { nom: 'Infiltration', objectif: 'Un niveau par code cassé, 2 min par code. Un code raté ou une alarme coûte une clé.', etape: 'Niveau', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  essai: true,   // niveaux d'essai de l'outil de difficulté, dans « Brainer · decodeur » seulement (REGLES.md §9)
  descNiveau: n => { const p = C.parametres(n); return `${p.n} cases · ${p.k} couleurs${p.dbl ? ' · <em>doublons</em>' : ''}` },
  decor,
  vignette,
  partie
};
