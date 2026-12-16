// Décodeur — module du hub (contrat : REGLES.md §1). Rendu Canvas 2D, saisie tactile et clavier.
// Spec : jeux/decodeur/fiche.md ; logique pure : coeur.js ; maquette validée : jeux/decodeur/maquette.html.
import * as C from './coeur.js';

const VERSION = '0.4.1';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const PRET = 0.7;          // « Prêt ? » au début, horloge arrêtée (s)
const LED = 0.08;          // les témoins s'allument un à un (s)
const SUITE_OK = 1.4;      // code cassé : le code reste révélé avant le suivant (s)
const SUITE_KO = 1.8;      // code perdu : idem, un peu plus long pour le lire (s)
const ALARME = 1.6;        // Infiltration : alarme quand la minute du code est écoulée (s)
const PROCHE = 10;         // Infiltration : temps du code en rouge les 10 dernières secondes
const FONTE = 'Fredoka, system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
// Décor (ne change pas avec l'apparence) : terminal sombre, vert phosphore des témoins, 8 voyants sans vert.
const FOND = '#06110b', FOND2 = '#0c2216', GRILLE = '#1f4a2b', TEXTE = '#8fd79b', TEXTE2 = '#5f9a6b', PHOSPHORE = '#72f57e', BLANC = '#f3f7f4';
const OK = '#5fe0a0', ERR = '#ff7a6b';
const VOYANTS = ['#ff5b5b', '#ff9d3c', '#ffe04a', '#49dcff', '#5b86ff', '#b46dff', '#ff70cf', '#eef2f5'];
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

// ---------- Dessins partagés ----------
function peindreFond(c, l, h, t = 0) {
  const g = c.createRadialGradient(l / 2, 0, 0, l / 2, 0, Math.max(l, h) * 0.9);
  g.addColorStop(0, FOND2); g.addColorStop(1, FOND); c.fillStyle = g; c.fillRect(0, 0, l, h);
  c.fillStyle = 'rgba(114,245,126,.035)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, l, 1);   // lignes d'écran cathodique
  const y = ((t * 0.18) % 1.3 - 0.15) * h, b = c.createLinearGradient(0, y - 60, 0, y + 60);   // balayage lent
  b.addColorStop(0, 'rgba(114,245,126,0)'); b.addColorStop(0.5, 'rgba(114,245,126,.07)'); b.addColorStop(1, 'rgba(114,245,126,0)');
  c.fillStyle = b; c.fillRect(0, y - 60, l, 120);
}

// Un voyant de couleur k (ou une case vide si k < 0), de rayon r.
function voyant(c, k, x, y, r, formes, a = 1) {
  c.save(); c.globalAlpha = a;
  if (k < 0) {
    c.strokeStyle = GRILLE; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.arc(x, y, r - 1, 0, 7); c.stroke(); c.setLineDash([]);
  } else {
    c.shadowColor = VOYANTS[k]; c.shadowBlur = r * 0.6;
    c.fillStyle = VOYANTS[k]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x, y + r * 0.18, r, 0.15 * Math.PI, 0.85 * Math.PI); c.fill();   // ombre du bas
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, 7); c.fill();       // reflet
    if (formes) { c.save(); c.translate(x - r * 0.62, y - r * 0.62); c.scale(r * 1.24 / 24, r * 1.24 / 24); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); FORMES[k](c); c.fill(); c.restore() }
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

// Illustration d'une carte du tutoriel (2 : saisie, 3 : témoins).
function carteTuto(quoi) {
  return canvas => {
    const c = canvas.getContext('2d');
    const dessiner = () => {
      const dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); peindreFond(c, l, h);
      const r = Math.min(h * 0.11, l * 0.06);
      if (quoi === 'geste') {
        [0, 2, -1, -1].forEach((k, i) => voyant(c, k, l * 0.3 + i * r * 2.6, h * 0.3, r, false));
        [0, 1, 2, 3].forEach(k => voyant(c, k, l * 0.3 + k * r * 2.6, h * 0.72, r, false));
        c.strokeStyle = BLANC; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(l * 0.3 + 3 * r * 2.6, h * 0.72, r + 6, 0, 7); c.stroke(); c.setLineDash([]);
      } else {
        const lignes = [[[0, 1, 2], 1, 1], [[0, 2, 3], 3, 0]];
        lignes.forEach(([e, b, m], j) => {
          const y = h * (0.32 + j * 0.36);
          e.forEach((k, i) => voyant(c, k, l * 0.25 + i * r * 2.6, y, r, false));
          temoins(c, l * 0.25 + 3 * r * 2.6, y, 3, b, m, r * 0.6);
        });
      }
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
    const t = ms / 1000, dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    const t = ms / 1000, u = t % 4, dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); peindreFond(c, l, h, t);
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
  const P = new C.Partie(mode, niveau);
  const survie = P.survie, formes = !!daltonisme, entr = !!entrainement && !survie;   // Entraînement : codes sans fin, sans chrono
  canvas.style.touchAction = 'manipulation';
  const css = n => getComputedStyle(canvas).getPropertyValue(n).trim();
  const coul = () => ({ jeu: css('--jeu') || PHOSPHORE, key: css('--key') || '#1d2e4a', panel: css('--panel') || '#13223b', line: css('--line') || '#2a3f60', text: css('--text') || '#e8f1fb', muted: css('--muted') || '#93a7c2', onacc: css('--onacc') || '#0a1322' });
  let K = coul();

  let raf = 0, avant = performance.now(), t = 0;
  let enPause = false, arret = false, finie = false;
  let horloge = 0, dernierTemps = -1;
  let phase = 'pret', fin = PRET;        // pret | jeu | revele
  let code = null, ligne = [], dernier = null;   // code en cours (paramètres) ; essai en cours ; dernier essai noté (t)
  let revele = null, effets = [], secoue = 0;
  let tc = C.CODE_T, alarme = -9;       // Infiltration : temps du code (s) ; début de l'alarme (t)
  const codes = [];                      // journal : un tour par code

  // ---- mise en page ----
  let L = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight, pad = 12;
    const dp = Math.min(54, (l - 2 * pad - 3 * 12) / 4);                 // voyants de la palette
    const bas = 2 * dp + 10 + 12 + 52 + 18;                              // palette (2 rangs) + Effacer / Valider
    L = { l, h, pad, dp, bas, haut: 46, yBas: h - bas };
    // palette : 2 rangs de 4, centrés ; boutons dessous
    const yP = h - bas + 8, pasP = (l - 2 * pad) / 4;
    L.palette = Array.from({ length: 8 }, (_, k) => ({ x: pad + pasP * (k % 4 + 0.5), y: yP + dp / 2 + Math.floor(k / 4) * (dp + 10), r: dp / 2 }));
    const yb = yP + 2 * dp + 10 + 12;
    L.effacer = { x: pad, y: yb, w: (l - 2 * pad - 10) * 0.38, h: 52 };
    L.valider = { x: pad + L.effacer.w + 10, y: yb, w: l - 2 * pad - 10 - L.effacer.w, h: 52 };
    calculer();
  };
  const calculer = () => {   // rangées du code et des essais : selon le nombre de cases et d'essais du code en cours
    if (!code) return;
    const { l, h, pad, bas, haut } = L, n = code.n, e = code.emax;
    const zone = h - bas - haut - 8;
    const rangee = Math.max(22, Math.min(42, (zone - 8) / (e + 1.3)));   // la rangée du code caché + les essais
    const ledW = Math.ceil(n / 2) * 11 + 6;
    const r = Math.max(8, Math.min(rangee / 2 - 3, (l - 2 * pad - 26 - ledW - 10) / n / 2 - 3));
    L.rangee = rangee; L.r = r; L.pas = 2 * r + 6; L.x0 = pad + 26 + r; L.ledX = L.x0 + (n - 1) * L.pas + r + 14;
    L.ySecret = haut + rangee * 0.65; L.y0 = haut + rangee * 1.45 + 6;
  };
  const ligneY = i => L.y0 + i * L.rangee + L.rangee / 2;
  mettreEnPage();

  const nouveauCode = () => {
    if (arret || (!entr && P.fini)) return finir();
    code = P.nouveauCode(); ligne = Array(code.n).fill(-1); dernier = null; revele = null;
    calculer(); phase = 'jeu'; tc = C.CODE_T;
    codes.push({ t: +horloge.toFixed(1), lvl: code.niveau, n: code.n, k: code.k, dbl: code.dbl, essais: [], res: null });
  };

  const valider = () => {
    if (enPause || finie || phase !== 'jeu' || ligne.includes(-1)) return;
    const tour = codes[codes.length - 1], r = P.proposer(ligne);
    tour.essais.push({ t: +horloge.toFixed(1), coh: r.coherent ? 1 : 0, b: r.b, m: r.m });
    dernier = { i: P.historique.length - 1, t };
    if (r.res === 'suite') { ligne = Array(code.n).fill(-1); return }
    tour.res = r.res; tour.e = r.essais;
    revele = { t, ok: r.res === 'casse' }; phase = 'revele'; fin = t + (r.res === 'casse' ? SUITE_OK : SUITE_KO) + code.n * LED;
    if (r.res === 'casse') {
      effets.push({ t: t + code.n * LED, txt: entr ? `${r.essais} essai${r.essais > 1 ? 's' : ''}${r.essais <= code.par ? ' ✓' : ''}` : `+${survie ? Math.round(1000 * C.part(code, r.essais)) : r.points}`, col: OK });
      signaler('reussite', { niveau: r.niveau, points: r.points, serie: P.serie });
      if (r.niveauMonte) signaler('niveau', { niveau: P.niveau });
      if (vibrations) try { navigator.vibrate?.(30) } catch (e) {}
    } else {
      secoue = t; effets.push({ t: t + code.n * LED, txt: '✕', col: ERR });
      signaler('erreur', { serie: 0 });
      if (survie) { if (vibrations) try { navigator.vibrate?.(140) } catch (e) {} signaler('vie') }
    }
  };
  const expirer = () => {   // Infiltration : la minute du code est écoulée, l'alarme se déclenche
    const tour = codes[codes.length - 1], r = P.expirer();
    tour.res = r.res; tour.e = r.essais;
    revele = { t, ok: false }; phase = 'revele'; fin = t + ALARME + 0.4; alarme = t; secoue = t;
    effets.push({ t, txt: '✕', col: ERR });
    signaler('erreur', { serie: 0 });
    if (vibrations) try { navigator.vibrate?.([120, 80, 120, 80, 120]) } catch (e) {}
    signaler('vie');
  };
  const ajouter = k => { if (enPause || finie || phase !== 'jeu' || k >= code.k) return; const i = ligne.indexOf(-1); if (i >= 0) ligne[i] = k };
  const vider = i => { if (phase === 'jeu' && i >= 0 && i < ligne.length) ligne[i] = -1 };
  const effacer = () => { if (phase === 'jeu') ligne = ligne.map(() => -1) };

  const dans = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const toucher = e => {
    if (enPause || finie || phase !== 'jeu') return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (dans(L.valider, x, y)) return valider();
    if (dans(L.effacer, x, y)) return effacer();
    for (let k = 0; k < 8; k++) { const p = L.palette[k]; if (Math.hypot(p.x - x, p.y - y) <= p.r + 6) return ajouter(k) }
    const yl = ligneY(P.historique.length);
    if (Math.abs(y - yl) <= L.rangee / 2) for (let i = 0; i < ligne.length; i++) if (Math.abs(x - (L.x0 + i * L.pas)) <= L.r + 3) return vider(i);
  };
  const touche = e => {
    if (enPause || finie || phase !== 'jeu') return;
    const k = '12345678'.indexOf(e.key);
    if (k >= 0) { e.preventDefault(); ajouter(k) }
    else if (e.key === 'Backspace') { e.preventDefault(); const i = ligne.map(v => v >= 0).lastIndexOf(true); vider(i) }
    else if (e.key === 'Enter') { e.preventDefault(); valider() }
  };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', touche);

  const avancer = dt => {
    if (phase === 'pret') { if (t >= fin) nouveauCode(); return }
    if (entr) horloge += dt;
    else if (!survie) {
      horloge += dt;
      if (horloge >= C.DUREE) {   // fin du temps : le code en cours n'est pas compté
        horloge = C.DUREE; arret = true;
        if (phase === 'jeu') { const tour = codes[codes.length - 1]; if (tour && !tour.res) tour.res = 'temps'; return finir() }
      }
    } else {
      horloge += dt;
      if (phase === 'jeu') { tc -= dt; if (tc <= 0) { tc = 0; expirer() } }
    }
    if (phase === 'revele' && t >= fin) nouveauCode();
  };

  // ---- rendu ----
  const peindreEntete = () => {
    c.font = `600 13px ${MONO}`; c.textBaseline = 'middle'; c.fillStyle = TEXTE;
    if (survie && code) {   // niveau, puis le temps du code (rouge les 10 dernières secondes)
      const txt = `NIVEAU ${code.niveau} · `, s = Math.ceil(tc), reste = `0:${String(s).padStart(2, '0')}`;
      c.textAlign = 'left'; c.fillText(txt, L.pad, 20); const w = c.measureText(txt).width;
      c.fillStyle = tc <= PROCHE && phase === 'jeu' ? (Math.floor(t * 2) % 2 ? ERR : '#ffb3a8') : TEXTE; c.fillText(reste, L.pad + w, 20); c.fillStyle = TEXTE;
    } else c.textAlign = 'left', c.fillText(survie ? `NIVEAU ${P.niveau}` : entr ? `ENTRAÎNEMENT · CODE ${P.joues + (phase === 'revele' ? 0 : 1)}` : `CODE ${Math.min(C.CODES, P.joues + (phase === 'revele' ? 0 : 1))}/${C.CODES}`, L.pad, 20);
    if (code) { c.textAlign = 'right'; c.fillText(`ESSAI ${Math.min(code.emax, P.historique.length + (phase === 'jeu' ? 1 : 0))}/${code.emax} · PAR ${code.par}`, L.l - L.pad, 20) }
  };
  const peindreCode = () => {
    const n = code.n, w = (n - 1) * L.pas + 2 * L.r + 20, x = L.x0 - L.r - 10, y = L.ySecret - L.rangee * 0.45;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.strokeStyle = revele ? (revele.ok ? PHOSPHORE : ERR) : '#1f4a2b'; c.lineWidth = revele ? 2 : 1;
    c.beginPath(); c.roundRect(x, y, w, L.rangee * 0.9, 10); c.fill(); c.stroke();
    const vu = revele && t - revele.t >= code.n * LED;
    P.code.forEach((k, i) => vu ? voyant(c, k, L.x0 + i * L.pas, L.ySecret, L.r, formes) : cache(c, L.x0 + i * L.pas, L.ySecret, L.r));
  };
  const peindreEssais = () => {
    const n = code.n;
    P.historique.forEach((h, i) => {
      const y = ligneY(i);
      let dx = 0; if (revele && !revele.ok && i === P.historique.length - 1 && t - secoue < 0.4) dx = Math.sin((t - secoue) * 60) * 5;
      c.fillStyle = TEXTE2; c.font = `500 12px ${MONO}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(i + 1), L.pad + 18, y);
      h.essai.forEach((k, j) => voyant(c, k, L.x0 + j * L.pas + dx, y, L.r, formes));
      const allumes = dernier && dernier.i === i ? Math.floor((t - dernier.t) / LED) : n;
      temoins(c, L.ledX, y, n, h.b, h.m, 9, allumes);
    });
    if (phase === 'jeu') {
      const i = P.historique.length, y = ligneY(i);
      c.fillStyle = 'rgba(114,245,126,.08)'; c.strokeStyle = 'rgba(114,245,126,.35)'; c.lineWidth = 1;
      c.beginPath(); c.roundRect(L.pad, y - L.rangee / 2 + 1, L.l - 2 * L.pad, L.rangee - 2, 8); c.fill(); c.stroke();
      c.fillStyle = TEXTE; c.font = `600 12px ${MONO}`; c.textAlign = 'right'; c.fillText(String(i + 1), L.pad + 18, y);
      ligne.forEach((k, j) => voyant(c, k, L.x0 + j * L.pas, y, L.r, formes));
    }
  };
  const bouton = (b, txt, plein, actif) => {
    c.globalAlpha = actif ? 1 : 0.45;
    c.fillStyle = plein ? K.jeu : K.key; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 14); c.fill();
    c.fillStyle = plein ? K.onacc : K.text; c.font = `600 19px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, b.x + b.w / 2, b.y + b.h / 2 + 1);
    c.globalAlpha = 1;
  };
  const peindreCommandes = () => {
    c.fillStyle = K.panel; c.fillRect(0, L.yBas, L.l, L.h - L.yBas);
    c.fillStyle = K.line; c.fillRect(0, L.yBas, L.l, 1);
    const k = code ? code.k : 8;
    L.palette.forEach((p, i) => voyant(c, i, p.x, p.y, p.r, formes, i < k ? 1 : 0.14));
    bouton(L.effacer, 'Effacer', false, phase === 'jeu' && ligne.some(v => v >= 0));
    bouton(L.valider, 'Valider', true, phase === 'jeu' && !ligne.includes(-1));
  };
  const peindreAlarme = () => {   // terminal qui clignote en rouge, deux gyrophares, « ALARME »
    const d = t - alarme; if (d < 0 || d > ALARME) return;
    const l = L.l, h = L.yBas;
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
      c.fillText(e.txt, L.l - L.pad - 40, L.ySecret - d * 24); c.globalAlpha = 1;
    }
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt; avancer(dt);
      if (!finie && !entr && (!survie || code)) {   // Niveaux : les 2 minutes ; Infiltration : la minute du code (barre épaisse du bandeau)
        const restant = Math.round((survie ? tc : C.DUREE - horloge) * 1000);
        if (Math.abs(restant - dernierTemps) >= 100 || (restant === 0 && dernierTemps !== 0) || restant > dernierTemps) { dernierTemps = restant; signaler('temps', { restant, total: (survie ? C.CODE_T : C.DUREE) * 1000 }) }
      }
    }
    if (finie) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreFond(c, L.l, L.yBas, t);
    peindreEntete();
    if (phase === 'pret' || !code) {
      c.fillStyle = TEXTE; c.font = `600 24px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Prêt ?', L.l / 2, L.yBas / 2);
    } else { peindreCode(); peindreEssais(); peindreEffets(); if (survie) peindreAlarme() }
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
    signaler('fin', { stats, journal: { v: VERSION, variante: formes ? 'formes' : 'couleurs', wh: [Math.round(L.l), Math.round(L.h)], reached: P.niveau, codes: codes.slice(-60) } });
  }

  const apparence = new MutationObserver(() => { K = coul() });   // l'apparence peut changer pendant une pause
  apparence.observe(document.documentElement, { attributes: true });
  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vie) : le code révélé reste affiché, puis fin.
    terminer() { arret = true; if (phase !== 'revele') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); apparence.disconnect(); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', touche) },
    redimensionner() { mettreEnPage() }
  };
}

export default {
  id: 'decodeur',
  nom: 'Décodeur',
  categorie: 'rai',
  version: '0.4.1',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Casse le code du coffre ennemi grâce aux témoins.',
  couleur: { nuit: '#72f57e', jour: '#1d7a2a', contraste: '#7dff6e' },
  vie: '<path fill-rule="evenodd" d="M7.5 6.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 0 1 0-11zm0 3.2a2.3 2.3 0 1 0 0 4.6a2.3 2.3 0 0 0 0-4.6z"/><path d="M12.6 10.7h9.4v2.6h-1.5v3.4h-2.5v-3.4h-1.2v2.3h-2.5v-2.3h-1.7z"/>',
  tutoriel: [
    { titre: 'Le but', texte: 'Un coffre ennemi est fermé par une combinaison de voyants colorés. Trouve-la avant d’avoir épuisé tes essais.' },
    { titre: 'Le geste', texte: 'Touche une couleur pour remplir la case suivante, touche une case pour la vider. Valide quand la ligne est pleine.', dessin: carteTuto('geste') },
    { titre: 'Les témoins', texte: '● une couleur bien placée, ○ une bonne couleur mal placée. Moins tu fais d’essais, plus le code rapporte.', dessin: carteTuto('temoins') }
  ],
  modes: {
    niveaux: { objectif: 'Casse les 2 codes du niveau en 2 minutes.', entrainement: true },
    survie: { nom: 'Infiltration', objectif: 'Un niveau par code cassé, 1 min par code. Un code raté ou une alarme coûte une clé.', etape: 'Niveau', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  descNiveau: n => { const p = C.parametres(n); return `${p.n} cases · ${p.k} couleurs${p.dbl ? ' · <em>doublons</em>' : ''}` },
  decor,
  vignette,
  partie
};
