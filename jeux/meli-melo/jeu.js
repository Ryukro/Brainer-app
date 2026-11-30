// Méli-Mélo — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/meli-melo/fiche.md. Logique pure dans coeur.js ; ici : décor, rendu, saisie, horloge.
// Le cadre tient le bandeau, les vies, la pause, la fin et les stats.
import * as C from './coeur.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const PRET = 0.7;          // « Prêt ? » au début, horloge arrêtée (s)
const RETOUR_ERR = 0.4;    // bonne pastille cerclée après une erreur (s)
const GLISSE = 0.2;        // glissement des pastilles quand elles sont rebattues (s)
const FONTE = 'Fredoka, system-ui, sans-serif';
const MACHINE = 'ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';   // mot tapé à la machine (consigne « mot »)
const FONDU = 0.1;         // passage toile ↔ papier (s)

// Peintures (fiche §2), lisibles sur la toile sombre ; même ordre que C.COULEURS.
const PEINTURES = ['#ff4040', '#4f8dff', '#ffe03a', '#3fd06a', '#b874ff', '#ff9a1f'];
const NOMS = C.COULEURS.map(s => s.toUpperCase());
const NOMS_FORMES = C.FORMES.map(s => s.toUpperCase());
const TOILE = '#2b2a30', CREME = '#efe6d2', PAPIER = '#f1e9d6', SOMBRE = '#1d1c22', OK = '#5fe0a0', ERR = '#ff7a6b';

// ---------- Formes (variante Pochoirs) ----------
function forme(c, k, x, y, r) {
  c.beginPath();
  if (k === 0) c.arc(x, y, r, 0, Math.PI * 2);
  else if (k === 1) c.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else if (k === 2) { c.moveTo(x, y - r); c.lineTo(x + r * 1.05, y + r * 0.8); c.lineTo(x - r * 1.05, y + r * 0.8); c.closePath() }
  else if (k === 3) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r * 1.05; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)) } c.closePath() }
  else if (k === 4) { const s = r * 1.05; c.moveTo(x, y + s * 0.85); c.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.6, y - s * 1.05, x, y - s * 0.42); c.bezierCurveTo(x + s * 0.6, y - s * 1.05, x + s * 1.25, y - s * 0.05, x, y + s * 0.85); c.closePath() }
  else { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * 0.85, y); c.lineTo(x, y + r * 1.1); c.lineTo(x - r * 0.85, y); c.closePath() }
}

// ---------- Zone du mot : nuit (toile, donner la peinture) et jour (papier, donner le mot) ----------
// z = { tx, ty, tw, th } ; lum = 0 toile sombre, 1 papier clair (entre les deux pendant le fondu)
function peindreFond(c, z, lum) {
  const { tx, ty, tw, th } = z;
  c.fillStyle = '#5a4030'; c.fillRect(tx - 6, ty - 6, tw + 12, th + 12);
  c.fillStyle = TOILE; c.fillRect(tx, ty, tw, th);
  c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 1;
  for (let y = ty + 4; y < ty + th; y += 4) { c.beginPath(); c.moveTo(tx, y); c.lineTo(tx + tw, y); c.stroke() }
  if (lum <= 0) return;
  c.save(); c.globalAlpha = Math.min(1, lum);
  c.fillStyle = '#b9a77f'; c.fillRect(tx - 6, ty - 6, tw + 12, th + 12);
  c.fillStyle = PAPIER; c.fillRect(tx, ty, tw, th);
  c.strokeStyle = 'rgba(29,28,34,.16)';
  for (let y = ty + 30; y < ty + th - 10; y += 30) { c.beginPath(); c.moveTo(tx + 14, y); c.lineTo(tx + tw - 14, y); c.stroke() }
  c.restore();
}

// Mot au centre de la zone (origine déjà translatée au centre). essai = { mot, encre, cons } ; g : graine des coulures.
function peindreMotZone(c, z, essai, formes, g = 0) {
  const { tw, th } = z;
  const texte = formes ? NOMS_FORMES[essai.mot] : NOMS[essai.mot];
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (essai.cons === 'mot') {   // papier : mot tapé à la machine, contour sombre (le jaune reste lisible)
    if (formes) {
      const r = Math.min(tw, th) * 0.3; c.fillStyle = '#5d5866'; forme(c, essai.encre, 0, 0, r); c.fill();
      let fs = Math.min(r * 0.42, 36); c.font = `700 ${fs}px ${MACHINE}`;
      while (c.measureText(texte).width > tw * 0.8 && fs > 12) { fs -= 1; c.font = `700 ${fs}px ${MACHINE}` }
      c.lineWidth = 6; c.strokeStyle = PAPIER; c.strokeText(texte, 0, 0); c.fillStyle = SOMBRE; c.fillText(texte, 0, 0);
    } else {
      let fs = Math.min(th * 0.24, 66); c.font = `700 ${fs}px ${MACHINE}`;
      while (c.measureText(texte).width > tw * 0.84 && fs > 14) { fs -= 1; c.font = `700 ${fs}px ${MACHINE}` }
      c.lineWidth = Math.max(4, fs * 0.13); c.strokeStyle = SOMBRE; c.strokeText(texte, 0, 0);
      c.fillStyle = PEINTURES[essai.encre]; c.fillText(texte, 0, 0);
    }
  } else if (formes) {   // toile, pochoir : la forme peinte en crème, le nom d'une autre forme dessus
    const r = Math.min(tw, th) * 0.36;
    c.fillStyle = CREME; forme(c, essai.encre, 0, 0, r); c.fill();
    let fs = Math.min(r * 0.42, 40); c.font = `700 ${fs}px ${FONTE}`;
    while (c.measureText(texte).width > r * 1.5 && fs > 12) { fs -= 1; c.font = `700 ${fs}px ${FONTE}` }
    c.fillStyle = TOILE; c.fillText(texte, 0, essai.encre === 2 ? r * 0.25 : 0);
  } else {   // toile : mot peint au pinceau, avec coulures
    let fs = Math.min(th * 0.3, 74); c.font = `700 ${fs}px ${FONTE}`;
    while (c.measureText(texte).width > tw * 0.86 && fs > 16) { fs -= 1; c.font = `700 ${fs}px ${FONTE}` }
    c.fillStyle = PEINTURES[essai.encre]; c.fillText(texte, 0, 0);
    const w = c.measureText(texte).width;
    for (let i = 0; i < 3; i++) {
      const u = ((g * 13 + i * 29) % 100) / 100, x = -w / 2 + u * w, hh = fs * (0.12 + ((i * 17 + g) % 5) * 0.05);
      c.fillRect(x, fs * 0.28, Math.max(3, fs * 0.06), hh); c.beginPath(); c.arc(x + Math.max(3, fs * 0.06) / 2, fs * 0.28 + hh, Math.max(2.5, fs * 0.045), 0, 7); c.fill();
    }
  }
}

// Godet de palette (pastille) ; formes : pastille sombre et forme crème.
function peindreGodet(c, k, x, y, r, formes) {
  c.fillStyle = '#d9cdb6'; c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.fill();
  if (formes) {
    c.fillStyle = '#3a3640'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = CREME; forme(c, k, x, y, r * 0.55); c.fill();
  } else {
    c.fillStyle = PEINTURES[k]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.18, -0.5, 0, 7); c.fill();
  }
}

// Illustration d'une carte du tutoriel : la zone (toile ou papier), un piège, 3 godets, la bonne réponse cerclée.
function carteTuto(essai) {
  return canvas => {
    const c = canvas.getContext('2d');
    const dessiner = () => {
      const dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      peindreMur(c, l, h);
      const z = { tx: l * 0.08, ty: h * 0.08, tw: l * 0.5, th: h * 0.84 };
      peindreFond(c, z, essai.cons === 'mot' ? 1 : 0);
      c.save(); c.translate(z.tx + z.tw / 2, z.ty + z.th / 2); peindreMotZone(c, z, essai, false, 3); c.restore();
      const r = Math.min(h * 0.12, l * 0.06), x = l * 0.8;
      [0, 1, 2].forEach((k, i) => {
        const y = h * (0.22 + i * 0.28); peindreGodet(c, k, x, y, r, false);
        if (k === (essai.cons === 'mot' ? essai.mot : essai.encre)) { c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath(); c.arc(x, y, r + 9, 0, 7); c.stroke(); c.setLineDash([]) }
      });
    };
    dessiner();
    return { redimensionner: dessiner };
  };
}

// ---------- Décor : atelier de peintre ----------
function preparerAtelier(rnd = Math.random) {
  return {
    taches: Array.from({ length: 26 }, () => ({ x: rnd(), y: 0.08 + rnd() * 0.6, r: 0.008 + rnd() * rnd() * 0.04, c: Math.floor(rnd() * 6), p: rnd() * 40, g: Array.from({ length: 5 }, () => [rnd() - 0.5, rnd() - 0.5, 0.2 + rnd() * 0.4]) })),
    toile: Array.from({ length: 9 }, () => ({ x: rnd(), y: rnd(), w: 0.15 + rnd() * 0.4, h: 0.04 + rnd() * 0.1, c: Math.floor(rnd() * 6), a: (rnd() - 0.5) * 0.6 }))
  };
}

function peindreMur(c, l, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3a3138'); g.addColorStop(0.7, '#2a2329'); g.addColorStop(0.7, '#3b2a20'); g.addColorStop(1, '#22170f');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
  for (let i = 1; i < 6; i++) { const y = h * (0.7 + i * 0.06); c.beginPath(); c.moveTo(0, y); c.lineTo(l, y); c.stroke() }
}

function peindreTache(c, l, h, s, a) {
  c.globalAlpha = a * 0.85; c.fillStyle = PEINTURES[s.c];
  const x = s.x * l, y = s.y * h, r = s.r * Math.min(l, h) * 2.2;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  for (const [dx, dy, q] of s.g) { c.beginPath(); c.arc(x + dx * r * 4, y + dy * r * 4, r * q, 0, 7); c.fill() }
  c.globalAlpha = 1;
}

function decor(canvas) {
  const c = canvas.getContext('2d');
  const A = preparerAtelier();
  let raf = 0;
  const dessiner = ms => {
    const t = ms / 1000, dpr = canvas.width / Math.max(1, canvas.clientWidth), l = canvas.clientWidth, h = canvas.clientHeight;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreMur(c, l, h);
    // éclaboussures qui apparaissent lentement, puis s'effacent (cycle de 40 s)
    for (const s of A.taches) { const k = ((t + s.p) % 40) / 40; peindreTache(c, l, h, s, Math.min(1, k * 4) * Math.min(1, (1 - k) * 6)) }
    // chevalet et toile abstraite
    const W = Math.min(l * 0.62, h * 0.42), H = W * 0.78, x0 = (l - W) / 2, y0 = h * 0.62 - H;
    c.strokeStyle = '#6b4a2e'; c.lineWidth = Math.max(4, W * 0.03); c.lineCap = 'round';
    c.beginPath(); c.moveTo(l / 2, y0 - H * 0.15); c.lineTo(x0 + W * 0.1, h * 0.93); c.moveTo(l / 2, y0 - H * 0.15); c.lineTo(x0 + W * 0.9, h * 0.93); c.moveTo(l / 2, y0); c.lineTo(l / 2, h * 0.9); c.stroke();
    c.fillStyle = TOILE; c.fillRect(x0, y0, W, H);
    c.save(); c.beginPath(); c.rect(x0, y0, W, H); c.clip();
    for (const b of A.toile) {
      c.save(); c.translate(x0 + b.x * W, y0 + b.y * H); c.rotate(b.a + 0.05 * Math.sin(t * 0.3 + b.x * 7));
      c.fillStyle = PEINTURES[b.c]; c.globalAlpha = 0.8; c.fillRect(-b.w * W / 2, -b.h * H / 2, b.w * W, b.h * H); c.restore();
    }
    c.restore(); c.globalAlpha = 1;
    c.strokeStyle = '#8a6440'; c.lineWidth = Math.max(3, W * 0.025); c.strokeRect(x0, y0, W, H);
    c.fillStyle = '#6b4a2e'; c.fillRect(x0 - W * 0.05, y0 + H, W * 1.1, Math.max(5, W * 0.04));
    // pinceau qui passe de temps en temps
    const k = (t % 14) / 14;
    if (k < 0.35) {
      const px = -0.2 * l + (k / 0.35) * 1.4 * l, py = h * 0.2 + Math.sin(k * 18) * h * 0.03;
      c.save(); c.translate(px, py); c.rotate(-0.5);
      c.fillStyle = '#c99a5b'; c.fillRect(-W * 0.35, -W * 0.018, W * 0.3, W * 0.036);
      c.fillStyle = '#b9b9c0'; c.fillRect(-W * 0.05, -W * 0.024, W * 0.07, W * 0.048);
      c.fillStyle = PEINTURES[Math.floor(t / 14) % 6]; c.beginPath(); c.ellipse(W * 0.06, 0, W * 0.06, W * 0.026, 0, 0, 7); c.fill();
      c.restore();
    }
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, daltonisme, vibrations }) {
  const c = canvas.getContext('2d');
  const P = new C.Partie(mode, niveau);
  const survie = P.survie;
  const formes = !!daltonisme;          // aide daltonisme : variante Pochoirs (fiche §3)
  canvas.style.touchAction = 'manipulation';

  let raf = 0, avant = performance.now(), t = 0;   // t : temps d'animation (s), arrêté en pause
  let enPause = false, arret = false, finie = false;
  let horloge = 0, dernierTemps = -1;              // temps de jeu (s), arrêté pendant « Prêt ? »
  let phase = 'pret', fin = PRET, t0 = 0;          // phase : pret | mot | retour
  let mot = null, apparu = 0;                      // mot affiché ; horloge à son apparition
  let effets = [];                                 // ✓, ✕, gains, éclaboussures
  let cercle = -1, secoue = 0, recouvre = 0, coule = 0;
  let lum = 0;                                     // 0 toile (peinture), 1 papier (mot) ; fondu de 0,1 s
  const duree = P.duree;                           // Niveaux 2 min, Croquis 1 min
  let places = [], anciennes = null, glisseDepuis = -1;
  const mots = [];

  // ---- mise en page : toile en haut, pastilles dans la bande du pouce ----
  let L = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight;
    const bande = Math.max(150, h * 0.34);
    const m = Math.max(12, l * 0.05);
    L = { l, h, bande, tx: m, ty: m, tw: l - 2 * m, th: Math.max(120, h - bande - 2 * m) };
    calculerPlaces();
  };
  const calculerPlaces = () => {
    const n = P.p.n, rangs = n <= 4 ? 1 : 2, parRang = Math.ceil(n / rangs);
    const r = Math.max(28, Math.min(46, (L.l - 24) / parRang / 2 - 8, (L.bande - 30) / rangs / 2 - 8));
    const yb = L.h - L.bande + 10;
    places = Array.from({ length: n }, (_, s) => {
      const rg = rangs === 1 ? 0 : Math.floor(s / parRang), dans = rangs === 1 ? n : (rg === 0 ? parRang : n - parRang), j = rangs === 1 ? s : s - rg * parRang;
      const pas = Math.min(r * 2 + 18, (L.l - 24) / dans);
      return { x: L.l / 2 + (j - (dans - 1) / 2) * pas, y: yb + (L.bande - 10) * (rangs === 1 ? 0.5 : (rg + 0.5) / 2), r };
    });
  };
  mettreEnPage();

  // place à l'écran de la couleur k (selon l'ordre des pastilles, avec glissement après un mélange)
  const ordreCourant = () => mot?.ordre || P.ordre || [...Array(P.p.n).keys()];
  const placeDe = k => {
    const o = ordreCourant(), s = o.indexOf(k), p = places[s] || places[0];
    if (anciennes && glisseDepuis >= 0 && t - glisseDepuis < GLISSE && anciennes.length === o.length) {
      const q = places[anciennes.indexOf(k)], a = (t - glisseDepuis) / GLISSE, e = a * a * (3 - 2 * a);
      return { x: q.x + (p.x - q.x) * e, y: q.y + (p.y - q.y) * e, r: p.r };
    }
    return p;
  };

  const nouveauMot = () => {
    if (arret) return finir();
    const avantN = places.length, avantOrdre = mot?.ordre || P.ordre;
    mot = P.motSuivant();
    if (mot.ordre.length !== avantN) calculerPlaces();
    if (mot.mel && avantOrdre) { anciennes = avantOrdre; glisseDepuis = t } else anciennes = null;
    apparu = horloge; phase = 'mot'; t0 = t; secoue = 0; recouvre = 0; coule = 0; cercle = -1;
    mots.push({ t: +horloge.toFixed(2), lvl: mot.niveau, n: mot.ordre.length, mot: mot.mot, encre: mot.encre, cong: mot.cong, cons: mot.cons, change: mot.change, ordre: mot.ordre, mel: mot.mel, rep: null, rt: null, res: null });
  };

  const retour = duree => { phase = 'retour'; t0 = t; fin = t + duree };

  const repondre = k => {
    if (enPause || finie || phase !== 'mot' || !mot) return;
    const m = mot, rt = +(horloge - apparu).toFixed(3), tour = mots[mots.length - 1];
    if (rt < C.TROP_TOT) { tour.trop_tot = (tour.trop_tot || 0) + 1; return }   // plus rapide qu'une vraie réponse : ignorée
    const r = P.repondre(k);
    tour.rep = k; tour.rt = rt; tour.res = r.res; if (r.autre) tour.autre = true;
    const p = placeDe(k);
    if (r.res === 'ok') {
      effets.push({ type: 'ok', x: p.x, y: p.y, r: p.r, t, c: k });
      effets.push({ type: 'gain', x: L.l / 2, y: L.ty + L.th * 0.22, t, txt: `+${r.points}`, col: OK });
      recouvre = t;
      signaler('reussite', { niveau: m.niveau, points: r.points, score: P.score, serie: P.serie });
      if (r.niveauMonte) signaler('niveau', { niveau: P.niveau });
      mot = { ...m, fini: true };
      retour(C.ENCHAINEMENT);
    } else {
      effets.push({ type: 'err', x: p.x, y: p.y, r: p.r, t });
      effets.push({ type: 'gain', x: L.l / 2, y: L.ty + L.th * 0.22, t, txt: survie ? '✕' : `−${r.points}`, col: ERR });
      cercle = m.cible; secoue = t;
      mot = { ...m, fini: true };
      retour(RETOUR_ERR + C.ENCHAINEMENT);
      signaler('erreur', { score: P.score, serie: 0 });
      if (survie) { if (vibrations) try { navigator.vibrate?.(140) } catch (e) {} signaler('vie') }
    }
  };

  const toucher = e => {
    if (enPause || finie || phase !== 'mot' || !mot) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let best = -1, dmin = Infinity;
    for (let k = 0; k < mot.ordre.length; k++) { const p = placeDe(k), d = Math.hypot(p.x - x, p.y - y); if (d < dmin) { dmin = d; best = k } }
    if (best >= 0 && dmin <= placeDe(best).r + 10) repondre(best);
  };
  const touche = e => {
    if (!mot || phase !== 'mot') return;
    const s = '123456'.indexOf(e.key);
    if (s >= 0 && s < mot.ordre.length) { e.preventDefault(); repondre(mot.ordre[s]) }
  };
  canvas.addEventListener('pointerdown', toucher);
  addEventListener('keydown', touche);

  const avancer = dt => {
    if (phase === 'pret') { if (t >= fin) nouveauMot(); return }
    if (!survie) {
      horloge += dt;
      if (horloge >= duree) { horloge = duree; arret = true; if (phase === 'mot' && mots.length) { mots[mots.length - 1].res = 'fin' } return finir() }
    } else horloge += dt;
    if (phase === 'mot' && horloge - apparu >= mot.del) {   // sans réponse : le mot coule et s'efface
      const tour = mots[mots.length - 1];
      P.manque(); tour.res = 'miss';
      coule = t; mot = { ...mot, fini: true };
      retour(C.ENCHAINEMENT + 0.2);
      signaler('etat', { score: P.score, serie: 0 });   // série cassée, sans compter dans la précision (fiche §3)
      if (survie) { if (vibrations) try { navigator.vibrate?.(140) } catch (e) {} signaler('vie') }
      return;
    }
    if (phase === 'retour' && t >= fin) nouveauMot();
  };

  // ---- rendu ----
  const peindreMot = () => {
    if (!mot || enPause) return;
    const { tx, ty, tw, th } = L, cx = tx + tw / 2, cy = ty + th / 2;
    let a = 1, dy = 0, dx = 0;
    if (coule && mot.fini) { const d = (t - coule) / 0.35; a = Math.max(0, 1 - d); dy = d * th * 0.08 }
    if (secoue) { const d = t - secoue; if (d < RETOUR_ERR) dx = Math.sin(d * 60) * 6 * (1 - d / RETOUR_ERR) }
    c.save(); c.globalAlpha = a; c.translate(cx + dx, cy + dy);
    if (mot.cons !== 'mot') c.rotate(((mots.length * 37) % 7 - 3) * 0.012);   // le pinceau penche un peu, la machine non
    peindreMotZone(c, L, mot, formes, mots.length);
    c.restore();
    // coup de pinceau (ou de gomme) qui recouvre le mot juste
    if (recouvre) {
      const d = Math.min(1, (t - recouvre) / 0.14);
      c.fillStyle = lum > 0.5 ? PAPIER : TOILE; c.fillRect(tx, cy - th * 0.22, tw * d, th * 0.44);
    }
  };

  const peindrePastilles = () => {
    const n = mot?.ordre.length || P.p.n;
    for (let k = 0; k < n; k++) {
      const p = placeDe(k);
      peindreGodet(c, k, p.x, p.y, p.r, formes);
      if (k === cercle && phase === 'retour') {
        c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([7, 5]);
        c.beginPath(); c.arc(p.x, p.y, p.r + 10, 0, 7); c.stroke(); c.setLineDash([]);
      }
    }
  };

  const peindreEffets = () => {
    effets = effets.filter(e => t - e.t < (e.type === 'gain' ? 0.8 : 0.5));
    for (const e of effets) {
      const d = t - e.t;
      if (e.type === 'ok') {   // éclaboussure + ✓
        c.fillStyle = formes ? CREME : PEINTURES[e.c]; c.globalAlpha = Math.max(0, 1 - d / 0.5);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, q = e.r * (1.1 + d * 3); c.beginPath(); c.arc(e.x + Math.cos(a) * q, e.y + Math.sin(a) * q, e.r * 0.14 * (1 - d), 0, 7); c.fill() }
        c.globalAlpha = 1;
      }
      if (e.type === 'ok' || e.type === 'err') {
        const s = e.r * 0.3, cx = e.x + e.r * 0.8, cy = e.y - e.r * 0.8;
        c.globalAlpha = Math.max(0, 1 - d / 0.5);
        c.fillStyle = 'rgba(10,19,34,.85)'; c.beginPath(); c.arc(cx, cy, s * 1.5, 0, 7); c.fill();
        c.strokeStyle = e.type === 'ok' ? OK : ERR; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath();
        if (e.type === 'ok') { c.moveTo(cx - s * 0.7, cy); c.lineTo(cx - s * 0.15, cy + s * 0.55); c.lineTo(cx + s * 0.75, cy - s * 0.55) }
        else { c.moveTo(cx - s * 0.6, cy - s * 0.6); c.lineTo(cx + s * 0.6, cy + s * 0.6); c.moveTo(cx + s * 0.6, cy - s * 0.6); c.lineTo(cx - s * 0.6, cy + s * 0.6) }
        c.stroke(); c.globalAlpha = 1;
      }
      if (e.type === 'gain') {
        c.globalAlpha = Math.max(0, 1 - d / 0.8); c.fillStyle = lum > 0.5 ? (e.col === OK ? '#127443' : '#c8371f') : e.col;   // couleurs sombres sur le papier c.font = `700 22px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(e.txt, e.x, e.y - d * 30); c.globalAlpha = 1;
      }
    }
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) {
      t += dt;
      avancer(dt);
      if (!survie && !finie) {
        const restant = Math.round((duree - horloge) * 1000);
        if (Math.abs(restant - dernierTemps) >= 100 || (restant === 0 && dernierTemps !== 0)) { dernierTemps = restant; signaler('temps', { restant, total: duree * 1000 }) }
      }
    }
    if (finie) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreMur(c, L.l, L.h);
    const cible = phase !== 'pret' && mot?.cons === 'mot' ? 1 : 0;   // fondu toile ↔ papier
    if (!enPause) lum = cible > lum ? Math.min(cible, lum + dt / FONDU) : Math.max(cible, lum - dt / FONDU);
    peindreFond(c, L, lum);
    if (phase === 'pret') {
      c.fillStyle = CREME; c.font = `600 26px ${FONTE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Prêt ?', L.tx + L.tw / 2, L.ty + L.th / 2);
    } else peindreMot();
    peindrePastilles();
    peindreEffets();
    raf = requestAnimationFrame(dessiner);
  };

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const justes = mots.filter(m => m.res === 'ok'), moy = justes.length ? justes.reduce((s, m) => s + m.rt, 0) / justes.length : 0;
    const stats = [{ nom: 'Mots justes', valeur: String(P.justes) }, { nom: 'Temps moyen', valeur: justes.length ? `${moy.toFixed(2).replace('.', ',')} s` : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, variante: formes ? 'formes' : 'couleurs', wh: [Math.round(L.l), Math.round(L.h)], reached: P.niveau, mots: mots.slice(-400) } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (plus de vie) : le retour en cours se termine, puis fin.
    terminer() { arret = true; if (phase !== 'retour') finir() },
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', toucher); removeEventListener('keydown', touche) },
    redimensionner() { mettreEnPage() }
  };
}

export default {
  id: 'meli-melo',
  nom: 'Méli-Mélo',
  categorie: 'ctl',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'La peinture ou le mot ? Suis la consigne.',
  couleur: { nuit: '#4ff0e6', jour: '#0b6b66', contraste: '#3ee8e0' },
  vie: '<rect x="3.5" y="5" width="17" height="3.2" rx="1.2"/><path d="M5.2 9.2h13.6l-1.3 11.2a1.6 1.6 0 0 1-1.6 1.4H8.1a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M8.5 4.2C8.5 2.6 10 1.6 12 1.6s3.5 1 3.5 2.6h-1.6c0-.7-.8-1.1-1.9-1.1s-1.9.4-1.9 1.1z"/>',
  tutoriel: [
    { titre: 'Sur la toile', texte: 'Sur la toile, donne la couleur de la peinture.', dessin: carteTuto({ mot: 1, encre: 0, cons: 'peinture' }) },
    { titre: 'Sur le papier', texte: 'Sur le papier,<br>donne le mot écrit.', dessin: carteTuto({ mot: 1, encre: 0, cons: 'mot' }) },
    { titre: 'Vite et juste', texte: 'Réponds le plus vite possible : la consigne peut changer à chaque mot.' }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 2 min au niveau choisi.' },
    chrono: { nom: 'Croquis', objectif: 'Combien de mots en 1 min ? Une erreur en retire un.', charge: 10 },
    survie: { nom: 'Fresque', objectif: 'Jusqu’où tiendras-tu ? Un niveau de plus toutes les 10 réussites. 3 vies.' }
  },
  niveaux: C.NIVEAUX,
  seuilAu: C.seuilAu,
  decor,
  partie
};
