// Trampolines — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/trampolines/fiche.md. Logique pure dans coeur.js ; ici : décor, rendu, saisie, horloge.
// Le cadre tient le bandeau, les vies, la pause, la fin et les stats. Référence de gameplay : trampolines-v3.2.html.
import * as C from './coeur.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const GAP = 0.45;          // entre la disparition des trampolines et l'apparition de la balle (s)
const VITESSE = 7;         // trajet de correction (cases/s)
const TENUE_OK = 0.8, TENUE_ERR = 1.4, MONTEE = 0.8;   // pauses après la correction (s), horloge gelée
const HAUT = 64;           // bande de consigne au-dessus de la piste (px)
const BALLE = ['#fbd0ff', '#c450d8'];   // balle fuchsia (couleur signature, fiche §2) ; le décor ne change pas avec l'apparence
const OR = '#ffd98a', TRAJET = 'rgba(95,196,255,.8)', OK = '#5fe0a0', ERR = '#ff7a6b';

// ---------- Dessins communs ----------
function rond(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function balle(c, x, y, r, ecrase = 1) {
  if (r <= 0) return;
  c.save(); c.translate(x, y); c.scale(1 / ecrase, ecrase);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, BALLE[0]); g.addColorStop(1, BALLE[1]);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
  c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(-r, -r * 0.18, 2 * r, r * 0.36); c.restore();
  c.restore();
}
function trampoline(c, x, y, cs, m, eclat = false) {
  const a = cs * 0.3, s = m === '/' ? -1 : 1;
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = cs * 0.2;
  c.beginPath(); c.moveTo(x - a, y - s * a + 2); c.lineTo(x + a, y + s * a + 2); c.stroke();
  c.strokeStyle = eclat ? '#ffffff' : OR; c.lineWidth = cs * 0.13;
  c.beginPath(); c.moveTo(x - a, y - s * a); c.lineTo(x + a, y + s * a); c.stroke();
  c.fillStyle = '#0f1d33'; c.lineWidth = Math.max(1.5, cs * 0.04);
  for (const k of [-1, 1]) { c.beginPath(); c.arc(x + k * a, y + k * s * a, cs * 0.075, 0, 7); c.fill(); c.stroke(); }
}
function marque(c, x, y, cs, ok) {   // ✓ ou ✕ cerclés : jamais la couleur seule (REGLES.md §7)
  c.strokeStyle = ok ? OK : ERR; c.lineWidth = Math.max(2.5, cs * 0.08); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(x, y, cs * 0.36, 0, 7); c.stroke();
  const k = cs * 0.14; c.beginPath();
  if (ok) { c.moveTo(x - k, y + 0.05 * cs); c.lineTo(x - 0.03 * cs, y + k); c.lineTo(x + k * 1.2, y - k); }
  else { c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); c.moveTo(x + k, y - k); c.lineTo(x - k, y + k); }
  c.stroke();
}

// ---------- Décor : cirque de nuit ----------
function preparerCirque(rnd = Math.random) {
  return { poussiere: Array.from({ length: 40 }, () => ({ x: rnd(), y: rnd(), r: rnd() * 1.1 + 0.3, v: rnd() * 0.02 + 0.005, a: rnd() * 0.4 + 0.1 })) };
}
function peindreCirque(c, l, h, t, dt, ci, menu) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#070e1c'); g.addColorStop(1, '#1a2a45');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  for (const [bx, dir] of [[0.08, 0.6], [0.92, -0.6]]) {   // projecteurs
    const ang = (menu ? Math.sin(t * 0.45 + bx * 5) * 0.32 : 0.12 * Math.sign(-dir)) - dir * 0.35 - Math.PI / 2;
    const x0 = bx * l, y0 = h + 10, lg = h * 1.15, w = 0.13;
    const gr = c.createLinearGradient(x0, y0, x0 + Math.cos(ang) * lg, y0 + Math.sin(ang) * lg);
    gr.addColorStop(0, `rgba(255,236,190,${menu ? 0.16 : 0.06})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(x0, y0);
    c.lineTo(x0 + Math.cos(ang - w) * lg, y0 + Math.sin(ang - w) * lg); c.lineTo(x0 + Math.cos(ang + w) * lg, y0 + Math.sin(ang + w) * lg); c.closePath(); c.fill();
  }
  for (const d of ci.poussiere) {
    d.y -= d.v * dt; if (d.y < 0) d.y = 1;
    c.globalAlpha = d.a; c.fillStyle = '#ffe9c2'; c.beginPath(); c.arc(d.x * l, d.y * h, d.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  if (menu) {   // chapiteau rayé
    const base = h * 0.86, sommet = h * 0.66, cx = l / 2, demi = Math.min(l * 0.62, 330), n = 10;
    for (let s = 0; s < n; s++) {
      const x1 = cx - demi + (2 * demi) * s / n, x2 = cx - demi + (2 * demi) * (s + 1) / n;
      c.fillStyle = s % 2 ? 'rgba(120,36,48,.55)' : 'rgba(58,40,66,.55)';
      c.beginPath(); c.moveTo(cx, sommet); c.lineTo(x1, base); c.lineTo(x2, base); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(16,24,40,.85)'; c.fillRect(cx - demi, base, 2 * demi, h - base);
    c.fillStyle = 'rgba(255,217,138,.8)'; c.beginPath(); c.moveTo(cx, sommet - 22); c.lineTo(cx + 16, sommet - 15); c.lineTo(cx, sommet - 9); c.fill();
    c.strokeStyle = 'rgba(255,217,138,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, sommet); c.lineTo(cx, sommet - 22); c.stroke();
  }
  const nb = Math.max(10, Math.round(l / 26)), creux = menu ? 34 : 18;   // guirlande
  c.strokeStyle = 'rgba(142,163,191,.35)'; c.lineWidth = 1; c.beginPath();
  for (let i = 0; i < nb; i++) { const u = i / (nb - 1), x = u * l, y = 8 + Math.sin(u * Math.PI) * creux; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  for (let i = 0; i < nb; i++) {
    const u = i / (nb - 1), x = u * l, y = 8 + Math.sin(u * Math.PI) * creux, on = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 0.9);
    c.fillStyle = `rgba(255,217,138,${(menu ? 0.9 : 0.45) * on})`;
    c.beginPath(); c.arc(x, y + 3, 2.6, 0, 7); c.fill();
  }
  if (menu) {   // une balle rebondit sur un trampoline devant le chapiteau
    const tx = l / 2, ty = h * 0.86 + h * 0.14 * 0.55, ph = (t * 0.9) % 1, ht = 4 * ph * (1 - ph), ec = ht < 0.08 ? 1 - (0.08 - ht) * 3 : 1;
    c.strokeStyle = OR; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(tx - 34, ty); c.quadraticCurveTo(tx, ty + (ht < 0.08 ? 10 : 2), tx + 34, ty); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,217,138,.6)';
    c.beginPath(); c.moveTo(tx - 30, ty + 2); c.lineTo(tx - 36, ty + 14); c.moveTo(tx + 30, ty + 2); c.lineTo(tx + 36, ty + 14); c.stroke();
    balle(c, tx, ty - 13 - ht * Math.min(h * 0.12, 110), 11, ec);
  }
}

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
const VIGNETTE = { n: 3, miroirs: { '2,0': '\\', '2,2': '/' }, entree: { cote: 'T', i: 0 } };
function vignette(canvas) {
  const ci = preparerCirque(), tr = C.trajet(VIGNETTE.n, VIGNETTE.miroirs, VIGNETTE.entree), pts = tr.pts;
  const seg = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1])), total = seg.reduce((a, b) => a + b, 0);
  let derniere = -1;
  return boucle(canvas, (c, l, h, t, dt) => {
    if (t - derniere < 1 / 30 && derniere >= 0) return; derniere = t;   // 30 images par seconde suffisent
    peindreCirque(c, l, h, t, dt, ci, false);
    const N = VIGNETTE.n + 1, cs = Math.min(l, h) * 0.96 / N, ox = (l - cs * N) / 2, oy = (h - cs * N) / 2;   // une demi-case de bord : piste en grand
    const X = col => ox + (col + 1) * cs, Y = r => oy + (r + 1) * cs;
    c.fillStyle = 'rgba(15,29,51,.92)'; rond(c, ox + cs * 0.5, oy + cs * 0.5, VIGNETTE.n * cs, VIGNETTE.n * cs, cs * 0.25); c.fill();
    const u = t % 3, d = Math.min(1, u / 2) * total;   // 2 s de trajet, 1 s de pause
    let reste = d, x = X(pts[0][1]), y = Y(pts[0][0]), touche = -1;
    c.strokeStyle = TRAJET; c.lineWidth = Math.max(2, cs * 0.12); c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = u < 2 ? 1 : 1 - (u - 2); c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < seg.length && reste > 0; i++) {
      const k = Math.min(1, reste / seg[i]), [r0, c0] = pts[i], [r1, c1] = pts[i + 1];
      x = X(c0 + (c1 - c0) * k); y = Y(r0 + (r1 - r0) * k); c.lineTo(x, y); reste -= seg[i];
      if (k === 1 && i + 1 < pts.length - 1) touche = i + 1;
    }
    c.stroke(); c.globalAlpha = 1;
    for (const key in VIGNETTE.miroirs) { const [r, col] = key.split(',').map(Number); trampoline(c, X(col), Y(r), cs, VIGNETTE.miroirs[key], touche >= 0 && pts[touche][0] === r && pts[touche][1] === col && u < 2) }
    if (u < 2) balle(c, x, y, cs * 0.24);
    else marque(c, X(pts[pts.length - 1][1]), Y(pts[pts.length - 1][0]) + cs * 0.45, cs, true);   // ✓ à la sortie, dans la tuile
  });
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
  canvas.style.touchAction = 'manipulation';

  let raf = 0, avant = performance.now(), t = 0;      // t : temps d'animation (s), arrêté en pause
  let enPause = false, finie = false, arret = false, tempsFini = false;
  let horloge = 0, dernierTemps = -1;                 // temps de jeu (s), gelé pendant la correction
  let phase = 'pret', phaseT = 0.4, reponseA = 0, g = null, rev = null, eclats = {}, gain = null, bandeau = null, consigne2 = '';
  const rounds = []; let tour = null, niveauAnnonce = 0;

  let Lg = {};
  const mettreEnPage = () => {
    const l = canvas.clientWidth, h = canvas.clientHeight;
    const N = (g ? g.n : 4) + 2, taille = Math.max(120, Math.min(l - 16, h - HAUT - 12)), cs = taille / N;
    Lg = { l, h, N, cs, ox: (l - taille) / 2, oy: HAUT + (h - HAUT - taille) / 2 };
  };
  mettreEnPage();
  const cx = col => Lg.ox + (col + 0.5) * Lg.cs, cy = r => Lg.oy + (r + 0.5) * Lg.cs;
  const caseBord = e => e.cote === 'L' ? [e.i + 1, 0] : e.cote === 'R' ? [e.i + 1, g.n + 1] : e.cote === 'T' ? [0, e.i + 1] : [g.n + 1, e.i + 1];

  const nouvelleGrille = () => {
    if (arret || P.finieNiveaux || tempsFini) return finir();
    g = P.grille(); mettreEnPage();
    if (survie && P.niveau !== niveauAnnonce) { niveauAnnonce = P.niveau; signaler('niveau', { niveau: P.niveau }); }
    tour = { t: +horloge.toFixed(2), lvl: P.niveau, n: g.n, k: g.k, hm: P.p.h, mem: P.p.mem, h: g.h, in: C.nomCase(g.entree), out: C.nomCase(g.sortie), ans: null, rt: null, res: null };
    rounds.push(tour);
    eclats = {}; gain = null; rev = null;
    phase = 'memo'; phaseT = P.p.mem;
  };

  const toucher = e => {
    if (enPause || finie || phase !== 'answer') return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const col = Math.floor((x - Lg.ox) / Lg.cs), r = Math.floor((y - Lg.oy) / Lg.cs), N = Lg.N;
    if (r < 0 || col < 0 || r >= N || col >= N) return;
    if ((r === 0 || r === N - 1) && (col === 0 || col === N - 1)) return;      // coins
    if (r > 0 && r < N - 1 && col > 0 && col < N - 1) return;                  // piste
    const ev = col === 0 ? { cote: 'L', i: r - 1 } : col === N - 1 ? { cote: 'R', i: r - 1 } : r === 0 ? { cote: 'T', i: col - 1 } : { cote: 'B', i: col - 1 };
    if (ev.cote === g.entree.cote && ev.i === g.entree.i) return;
    const rt = t - reponseA, res = P.repondre(ev.cote, ev.i, rt);
    Object.assign(tour, { ans: C.nomCase(ev), rt: +rt.toFixed(2), res: res.ok ? 'ok' : 'err', end: +horloge.toFixed(2) });
    const dureeTrajet = C.longueur(g.pts) / VITESSE;
    rev = { ...ev, ok: res.ok, points: res.points, monte: res.monte, debut: t, trajet: dureeTrajet };
    phase = 'reveal'; phaseT = dureeTrajet + (res.ok ? TENUE_OK : TENUE_ERR) + (res.monte ? MONTEE : 0);
    if (res.ok) {
      signaler('reussite', { niveau: res.niveauGrille, points: res.points.total });
      gain = { texte: `+${res.points.total}`, debut: t + dureeTrajet };
      consigne2 = mode === 'chrono' ? `${res.points.total} · ${tour.rt.toFixed(1).replace('.', ',')} s`
        : `${res.points.base} + ${res.points.vitesse} de rapidité · ${tour.rt.toFixed(1).replace('.', ',')} s`;
      if (res.monte) { bandeau = { texte: `Niveau ${P.niveau} · ${C.parametres(P.niveau).n}×${C.parametres(P.niveau).n}`, debut: t + dureeTrajet + 0.2 }; signaler('niveau', { niveau: P.niveau }); niveauAnnonce = P.niveau; }
      if (vibrations) try { navigator.vibrate?.(25); } catch (er) {}
    } else {
      signaler('erreur');
      if (survie) { if (vibrations) try { navigator.vibrate?.([80, 50, 80]); } catch (er) {} signaler('vie'); }
      consigne2 = `La balle sortait par la case verte · ${g.h} rebond${g.h > 1 ? 's' : ''}`;
    }
  };
  canvas.addEventListener('pointerdown', toucher);

  const avancer = dt => {
    // Niveaux : horloge gelée pendant la correction. Parade (Chrono) : 1 minute pile, correction comprise.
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
    phaseT -= dt;
    if (phaseT > 0 || phase === 'answer') return;
    if (phase === 'pret') nouvelleGrille();
    else if (phase === 'memo') { phase = 'gap'; phaseT = GAP; }
    else if (phase === 'gap') { phase = 'answer'; reponseA = t; consigne2 = ''; }
    else if (phase === 'reveal') nouvelleGrille();
  };

  const texte = (s, y, taille, couleur, poids = 600) => {
    c.fillStyle = couleur; c.font = `${poids} ${taille}px Fredoka, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s, Lg.l / 2, y);
  };

  const dessiner = ms => {
    const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) { t += dt; avancer(dt); }
    if (finie) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    peindreCirque(c, Lg.l, Lg.h, t, enPause ? 0 : dt, ci, false);
    if (!g) { raf = requestAnimationFrame(dessiner); return; }
    const { N, cs, ox, oy } = Lg, n = g.n;

    // consigne
    if (phase === 'memo') { texte('Retiens les trampolines', 22, 18, '#e8f1fb'); }
    else if (phase === 'answer') { texte('Par où sort la balle ?', 22, 18, '#e8f1fb'); texte('Touche la case de sortie autour de la piste', 42, 13, '#93a7c2', 500); }
    else if (phase === 'reveal' && rev) {
      texte(rev.ok ? (mode === 'niveaux' || survie ? `Bien vu ! +${rev.points.total}` : 'Bien vu !') : 'Raté', 22, 18, rev.ok ? OK : ERR);
      texte(consigne2, 42, 13, '#93a7c2', 500);
    }
    if (mode === 'niveaux' && phase !== 'answer' && phase !== 'reveal') texte(`Grille ${P.jouees + 1} / ${C.GRILLES}`, 42, 13, '#93a7c2', 500);

    // piste
    c.fillStyle = 'rgba(15,29,51,.92)'; rond(c, ox + cs, oy + cs, n * cs, n * cs, Math.min(14, cs * 0.25)); c.fill();
    c.strokeStyle = '#2a3f60'; c.lineWidth = 1; c.beginPath();
    for (let q = 1; q < n; q++) { c.moveTo(ox + (q + 1) * cs, oy + cs); c.lineTo(ox + (q + 1) * cs, oy + (n + 1) * cs); c.moveTo(ox + cs, oy + (q + 1) * cs); c.lineTo(ox + (n + 1) * cs, oy + (q + 1) * cs); }
    c.stroke();
    c.strokeStyle = '#33496a'; rond(c, ox + cs, oy + cs, n * cs, n * cs, Math.min(14, cs * 0.25)); c.stroke();

    // cases de sortie
    const balleVisible = phase === 'answer' || phase === 'reveal';
    c.setLineDash([3, 3]); c.lineWidth = 1.5;
    for (let r = 0; r < N; r++) for (let col = 0; col < N; col++) {
      if ((r === 0 || r === N - 1) && (col === 0 || col === N - 1)) continue;
      if (r > 0 && r < N - 1 && col > 0 && col < N - 1) continue;
      const [er, ec] = caseBord(g.entree);
      if (balleVisible && r === er && col === ec) continue;
      c.strokeStyle = phase === 'answer' ? '#4a6488' : '#2a3f60';
      c.beginPath(); c.arc(cx(col), cy(r), cs * 0.26, 0, 7); c.stroke();
    }
    c.setLineDash([]);

    // trampolines : visibles pendant la mémorisation et la correction
    if (phase === 'memo' || phase === 'reveal') {
      c.globalAlpha = phase === 'memo' && phaseT < 0.15 ? Math.max(0, phaseT / 0.15) : 1;
      for (const k in g.miroirs) { const [r, col] = k.split(',').map(Number); trampoline(c, cx(col + 1), cy(r + 1), cs, g.miroirs[k], eclats[k] > t); }
      c.globalAlpha = 1;
    }
    // barre de mémorisation, au-dessus des cases de sortie du haut
    if (phase === 'memo') {
      const f = Math.max(0, phaseT / P.p.mem), by = Math.max(50, oy - 14);
      c.fillStyle = 'rgba(232,241,251,.12)'; rond(c, ox + cs, by, n * cs, 6, 3); c.fill();
      c.fillStyle = '#5fc4ff'; rond(c, ox + cs, by, n * cs * f, 6, 3); c.fill();
    }

    if (balleVisible) {
      const pts = g.pts.map(([r, col]) => [r + 1, col + 1]);
      const [er, ec] = caseBord(g.entree);
      let bx = cx(ec), by = cy(er), fini = false;
      if (phase === 'reveal') {
        const d = (t - rev.debut) * VITESSE, trace = [pts[0]]; let acc = 0; fini = true;
        for (let s = 1; s < pts.length; s++) {
          const lg = Math.abs(pts[s][0] - pts[s - 1][0]) + Math.abs(pts[s][1] - pts[s - 1][1]);
          if (acc + lg <= d) { trace.push(pts[s]); acc += lg; if (s < pts.length - 1) { const k = C.cle(g.pts[s][0], g.pts[s][1]); if (eclats[k] === undefined) eclats[k] = t + 0.22; } continue; }
          const f = (d - acc) / lg; trace.push([pts[s - 1][0] + (pts[s][0] - pts[s - 1][0]) * f, pts[s - 1][1] + (pts[s][1] - pts[s - 1][1]) * f]); fini = false; break;
        }
        const der = trace[trace.length - 1]; bx = cx(der[1]); by = cy(der[0]);
        c.strokeStyle = TRAJET; c.lineWidth = Math.max(2, cs * 0.07); c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); trace.forEach(([r, col], i) => i ? c.lineTo(cx(col), cy(r)) : c.moveTo(cx(col), cy(r))); c.stroke();
        const [ar, ac] = caseBord(rev);
        if (fini) {
          const [sr, sc] = caseBord(g.sortie); marque(c, cx(sc), cy(sr), cs, true);
          if (!rev.ok) { const sec = t - rev.debut - rev.trajet < 0.35 ? Math.sin((t - rev.debut) * 60) * 4 : 0; marque(c, cx(ac) + sec, cy(ar), cs, false); }
        } else { c.fillStyle = 'rgba(232,241,251,.18)'; c.beginPath(); c.arc(cx(ac), cy(ar), cs * 0.3, 0, 7); c.fill(); }
      } else {
        const dx = g.entree.cote === 'L' ? 1 : g.entree.cote === 'R' ? -1 : 0, dy = g.entree.cote === 'T' ? 1 : g.entree.cote === 'B' ? -1 : 0;
        const ax = bx + dx * cs * 0.42, ay = by + dy * cs * 0.42, w = cs * 0.1;
        c.fillStyle = '#5fc4ff'; c.beginPath(); c.moveTo(ax + dx * w, ay + dy * w); c.lineTo(ax - dx * w - dy * w, ay - dy * w - dx * w); c.lineTo(ax - dx * w + dy * w, ay - dy * w + dx * w); c.closePath(); c.fill();
      }
      const apparition = phase === 'answer' ? Math.min(1, (t - reponseA) / 0.2 + 0.2) : 1;
      balle(c, bx, by, cs * 0.21 * apparition);
    }
    // points gagnés et passage de niveau
    if (gain && t >= gain.debut && t - gain.debut < 1.2) {
      const [sr, sc] = caseBord(g.sortie), a = 1 - (t - gain.debut) / 1.2;
      c.globalAlpha = Math.max(0, a); c.fillStyle = OK; c.font = '700 22px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(gain.texte, Math.max(40, Math.min(Lg.l - 40, cx(sc))), Math.max(HAUT, cy(sr) - cs * 0.6 - (1 - a) * 26)); c.globalAlpha = 1;
    }
    if (bandeau && t >= bandeau.debut && t - bandeau.debut < 1.6) {
      const v = t - bandeau.debut, a = Math.max(0, Math.min(1, Math.min(v, 1.6 - v) * 3));
      c.globalAlpha = a; c.font = '700 20px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(bandeau.texte).width + 36;
      c.fillStyle = 'rgba(31,111,176,.94)'; rond(c, Lg.l / 2 - w / 2, Lg.h / 2 - 22, w, 44, 22); c.fill();
      c.fillStyle = '#fff'; c.fillText(bandeau.texte, Lg.l / 2, Lg.h / 2 + 1); c.globalAlpha = 1;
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

  canvas._trampolines = () => ({ phase, g, Lg, rev });   // lecture seule, pour les tests automatiques
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true; },
    reprendre() { enPause = false; avant = performance.now(); },
    // Fin demandée par le cadre (plus de vie) : la correction en cours se termine, puis fin.
    terminer() { arret = true; if (phase !== 'reveal') finir(); },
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
  version: '0.1.3',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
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
