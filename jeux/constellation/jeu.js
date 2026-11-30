// Constellation — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Porté de archives/constellation-v3.3.html : logique (coeur.js), figures (figures.js), ciel, effets et fin de constellation
// repris tels quels ; menus, bandeau, vies, pause, fin, stats et stockage des parties sont fournis par le cadre du hub.
// Le jeu garde deux clés propres : le paquet de figures (sans répétition d'une partie à l'autre) et l'Atlas.
import { creerCoeur } from './coeur.js';
import { FIG } from './figures.js';

const VERSION = '0.1.0';
const DECK_KEY = 'brainer.constellation.figures.v1', ATLAS_KEY = 'brainer.constellation.atlas.v1';
const lire = (k, d) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : d; } catch (e) { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };
const Core = creerCoeur(lire(DECK_KEY, {}), d => ecrire(DECK_KEY, d));
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = 'Fredoka, system-ui, sans-serif';

// ---------- Ciel : fond de la zone de jeu et décor (accueil, tuile du hub) ----------
function ciel(cv) {
  const ctx = cv.getContext('2d');
  let W = 1, H = 1, stars = [], meteors = [], meteorT = 2;
  const figure = [[.14, .2], [.26, .11], [.4, .17], [.48, .27], [.64, .23], [.82, .1], [.48, .27], [.44, .33], [.58, .36]].map(([x, y]) => [x, y * 0.7]);
  function resize() {
    W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight);
    const k = cv.width / W || 1;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    stars = Array.from({ length: Math.max(12, Math.round(W * H / 2600)) }, () => ({ x: Math.random(), y: Math.random(),
      r: Math.random() * 1.2 + 0.2, a: Math.random() * 0.55 + 0.2, sp: Math.random() * 1.6 + 0.4, ph: Math.random() * 6.28 }));
  }
  function draw(t, dt, menu) {
    const rm = reduceMotion();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#070e1c'); g.addColorStop(1, '#1a2a45');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = s.a * (rm ? 1 : 0.6 + 0.4 * Math.sin(t * s.sp + s.ph)); ctx.fillStyle = '#e8f1fb';
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (menu) {   // une constellation imaginaire en filigrane (au centre et plus grande dans la tuile du hub)
      const a = rm ? 0.35 : 0.25 + 0.12 * Math.sin(t * 0.6), petit = W < 300;
      const fig = petit ? figure.map(([x, y]) => [x, 0.1 + y * 2]) : figure;
      ctx.strokeStyle = `rgba(156,188,255,${a})`; ctx.lineWidth = 1.2; ctx.beginPath();
      fig.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke();
      ctx.fillStyle = `rgba(255,217,138,${a + 0.4})`;
      fig.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * W, y * H, 2.6, 0, 6.283); ctx.fill(); });
    }
    if (!rm) {   // météores de temps en temps
      meteorT -= dt;
      if (meteorT <= 0) { meteorT = 3 + Math.random() * 5; meteors.push({ x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.4, life: 1 }); }
      for (const m of meteors) {
        m.x -= 520 * dt; m.y += 260 * dt; m.life -= dt * 1.3;
        const gr = ctx.createLinearGradient(m.x, m.y, m.x + 90, m.y - 45);
        gr.addColorStop(0, `rgba(255,255,255,${Math.max(0, m.life) * 0.8})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = gr; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + 90, m.y - 45); ctx.stroke();
      }
      meteors = meteors.filter(m => m.life > 0);
    }
  }
  resize();
  return { ctx, resize, draw, get W() { return W; }, get H() { return H; } };
}

function decor(cv) {
  const sky = ciel(cv);
  let raf = 0, last = performance.now();
  const frame = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; sky.draw(now / 1000, dt, true); raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame);
  return { arreter() { cancelAnimationFrame(raf); }, redimensionner() { sky.resize(); } };
}

// ---------- Partie ----------
function partie(cv, opts) {
  const sky = ciel(cv), ctx = sky.ctx;
  const mode = opts.mode, dalto = !!opts.daltonisme;
  const PAD = 10, PADT = mode === 'niveaux' ? 20 : 10;   // en Niveaux, la progression (10 traits) occupe le haut de la zone
  let W = sky.W, H = sky.H;
  const layoutFn = (n, p) => Core.layout(n, W - 2 * PAD, H - PADT - PAD, p);
  const sx = s => PAD + s.x * (W - 2 * PAD), sy = s => PADT + s.y * (H - PADT - PAD);
  const S = Core.init(mode, opts.niveau);
  let paused = false, fini = false, fx = { floaters: [], shake: null, banner: null, sparks: [], fin: null, comets: [] };
  let atlas = lire(ATLAS_KEY, []);
  const easeIO = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  // Numéros à trous : annoncés sur un ciel vide, avant la première constellation (l'horloge ne tourne pas)
  let attente = 0;
  if (Core.params(mode === 'chrono' ? 10 : S.level).num > 1 && mode !== 'survie') {
    attente = 1.8; fx.banner = { text: 'Numéros à trous : ordre croissant', life: 1.8, total: 1.8 };
  }

  // ----- signaux vers le cadre -----
  const signaler = (t, d) => { try { opts.signaler?.(t, d); } catch (e) { console.error(e); } };
  let lastSec = -1;
  function temps() {   // Niveaux et Chrono : horloge de jeu active (gelée pendant la solution et l'animation de fin)
    if (mode === 'survie') return;
    const rest = Math.max(0, Core.DURATION - S.clock), sec = Math.ceil(rest);
    if (sec !== lastSec) { lastSec = sec; signaler('temps', { restant: rest * 1000, total: Core.DURATION * 1000 }); }
  }
  function finir() {
    if (fini) return;
    fini = true;
    const r = Core.result(S);
    const reussies = `${r.wins}${mode === 'niveaux' ? ' / ' + Core.ROUNDS : ''}`;
    signaler('fin', {
      stats: [{ nom: 'Constellations réussies', valeur: reussies }, { nom: 'Étoiles justes', valeur: String(S.correct) }],
      journal: { v: VERSION, mode, niveau: r.level, atteint: r.reached, rounds: S.rounds }
    });
  }

  // ----- fin de constellation : traits qui s'allument, figure redressée (fiche §10, v3.3) -----
  function startFinale() {
    const n = S.stars.length, G = S.stars.map(st => [sx(st), sy(st)]);
    const order = [], seen = new Set([0]), nb = Array.from({ length: n }, () => []), q = [0];
    (S.edges || []).forEach(([a, b], k) => { nb[a].push([b, k]); nb[b].push([a, k]); });
    const used = new Set();
    while (q.length) {
      const v = q.shift();
      nb[v].forEach(([u, k]) => { if (!used.has(k)) { used.add(k); order.push([v, u]); } if (!seen.has(u)) { seen.add(u); q.push(u); } });
      if (!q.length) { const r = [...Array(n).keys()].find(i => !seen.has(i) && nb[i].length); if (r !== undefined) { seen.add(r); q.push(r); } }
    }
    const f = S.figId ? FIG.find(x => x.i === S.figId) : null;
    let tr = null;
    if (f && S.figPath && mode !== 'chrono') {
      const A0 = S.figPath.map(i => f.p[i]), ca = A0.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
      const A = A0.map(([x, y]) => [x - ca[0], y - ca[1]]), cg = G.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
      const Gc = G.map(([x, y]) => [x - cg[0], y - cg[1]]);
      const fitT = fl => {
        let c = 0, d = 0, aa = 0;
        A.forEach(([x, y], i) => { x *= fl; c += x * Gc[i][0] + y * Gc[i][1]; d += x * Gc[i][1] - y * Gc[i][0]; aa += x * x + y * y; });
        const th = Math.atan2(d, c), sc = Math.hypot(c, d) / (aa || 1);
        const err = A.reduce((e, [x, y], i) => { x *= fl; const X = sc * (x * Math.cos(th) - y * Math.sin(th)), Y = sc * (x * Math.sin(th) + y * Math.cos(th)); return e + (X - Gc[i][0]) ** 2 + (Y - Gc[i][1]) ** 2; }, 0);
        return { fl, th, sc, err };
      };
      const best = [fitT(1), fitT(-1)].sort((a, b) => a.err - b.err)[0];
      const mx = Math.max(...A.map(p => Math.abs(p[0]))) || 1, my = Math.max(...A.map(p => Math.abs(p[1]))) || 1;
      const scA = Math.min((W - 2 * PAD - 70) / 2 / mx, (H - PADT - PAD) * 0.36 / my);
      const T0 = A.map(([x, y]) => { x *= best.fl; return [cg[0] + best.sc * (x * Math.cos(best.th) - y * Math.sin(best.th)), cg[1] + best.sc * (x * Math.sin(best.th) + y * Math.cos(best.th))]; });
      tr = { A, G, best, scA, cg, ct: [W / 2, H * 0.46], res: G.map((g, i) => [g[0] - T0[i][0], g[1] - T0[i][1]]) };
    }
    fx.fin = { t: 0, order, tr, G };
  }
  function finalePos() {
    const F = fx.fin, tr = F.tr;
    if (!tr) return F.G;
    const e = reduceMotion() ? 1 : easeIO((F.t - 0.4) / 0.6), b = tr.best;
    let th = Math.atan2(Math.sin(b.th), Math.cos(b.th)) * (1 - e);
    const fl = b.fl + (1 - b.fl) * e, sc = b.sc + (tr.scA - b.sc) * e;
    const C = [tr.cg[0] + (tr.ct[0] - tr.cg[0]) * e, tr.cg[1] + (tr.ct[1] - tr.cg[1]) * e];
    return tr.A.map(([x, y], i) => { x *= fl; return [C[0] + sc * (x * Math.cos(th) - y * Math.sin(th)) + tr.res[i][0] * (1 - e), C[1] + sc * (x * Math.sin(th) + y * Math.cos(th)) + tr.res[i][1] * (1 - e)]; });
  }
  function comet(delay, big) {
    const dir = Math.random() < 0.5 ? 1 : -1, y0 = H * (0.05 + Math.random() * 0.35);
    fx.comets.push({ x: dir > 0 ? -60 : W + 60, y: y0, vx: dir * (W + 120) / (big ? 1.0 : 0.8), vy: H * (0.25 + Math.random() * 0.2) / (big ? 1.0 : 0.8), t: -delay, life: big ? 1.0 : 0.8, dir });
  }
  function sparks(i, bad) {
    const s = S.stars[i], x = sx(s), y = sy(s);
    for (let k = 0; k < (bad ? 10 : 12); k++) {
      const a = Math.random() * 6.283, v = 60 + Math.random() * 160;
      fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 2.5, life: 0.4 + Math.random() * 0.3, bad });
    }
  }

  // ----- événements du cœur → effets et signaux -----
  function consume() {
    for (const e of S.events) {
      if (e.type === 'good') sparks(e.i, false);
      else if (e.type === 'pts') { const s = S.stars[e.i]; fx.floaters.push({ x: sx(s), y: sy(s), text: e.text, big: e.big, life: 1 }); }
      else if (e.type === 'bad') { fx.shake = { i: e.i, t: 0.35 }; sparks(e.i, true); }
      else if (e.type === 'round') { fx.floaters = []; fx.sparks = []; fx.fin = null; }
      else if (e.type === 'win') {
        if (e.fig && !atlas.includes(e.fig)) { atlas = lire(ATLAS_KEY, []); if (!atlas.includes(e.fig)) atlas.push(e.fig); ecrire(ATLAS_KEY, atlas); }
        startFinale();
        if (!reduceMotion() && (e.up === 2 || e.perfect)) for (let k = 0; k < 9; k++) comet(0.3 + k * 0.17 + Math.random() * 0.1, false);
        else if (!reduceMotion() && e.up) comet(0.35, true);
        if (e.up) {
          const p = Core.params(S.level), trous = p.num > 1 && Core.params(S.level - e.up).num === 1;
          fx.banner = { text: (e.up === 2 ? 'Sans faute ! ' : '') + (trous ? `Niveau ${S.level} · numéros à trous` : `Niveau ${S.level} · ${p.n} étoiles`), life: trous ? 2.2 : 1.6, total: trous ? 2.2 : 1.6 };
        }
      }
      else if (e.type === 'end') finir();
    }
    S.events = [];
  }

  // ----- saisie -----
  function tapAt(clientX, clientY) {
    if (paused || S.ended) return;
    if (S.phase === 'between') { S.phaseT = Math.min(S.phaseT, 0.001); return; }   // un toucher passe l'animation de fin
    const r = cv.getBoundingClientRect(), x = clientX - r.left, y = clientY - r.top;
    let best = -1, bd = Infinity;
    S.stars.forEach((s, i) => { const d = Math.hypot(sx(s) - x, sy(s) - y); if (d < bd) { bd = d; best = i; } });
    if (best < 0 || bd > S.radius + 8) return;
    const avant = { score: S.score, ok: S.results.filter(r => r === 'ok').length, err: S.results.length, level: S.level, lives: S.lives };
    Core.tap(S, best);
    const gagne = S.results.filter(r => r === 'ok').length > avant.ok;
    if (gagne) {   // Niveaux : points du jeu (série dès 3, 1 000 × niveau au plus) ; Chrono et Survie : valeur commune du cadre (§5)
      signaler('reussite', mode === 'niveaux' ? { niveau: avant.level, points: S.score - avant.score } : { niveau: avant.level });
      if (mode === 'survie' && S.level > avant.level) signaler('niveau', { niveau: S.level });
    } else if (S.results.length > avant.err) {
      signaler('erreur');
      if (mode === 'survie') signaler('vie');
    }
    consume();
  }
  const surToucher = e => { e.preventDefault(); tapAt(e.clientX, e.clientY); };
  cv.addEventListener('pointerdown', surToucher);
  cv.style.touchAction = 'none';

  // ----- rendu -----
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawBoard() {
    if (mode === 'niveaux') {   // progression : une constellation par trait
      const gap = 4, w = (W - 2 * 14 - gap * (Core.ROUNDS - 1)) / Core.ROUNDS;
      for (let i = 0; i < Core.ROUNDS; i++) {
        const r = S.results[i];
        ctx.fillStyle = r === 'ok' ? '#ffd98a' : r ? '#ff7a59' : i === S.played && !S.ended ? 'rgba(232,241,251,.45)' : 'rgba(232,241,251,.12)';
        roundRect(14 + i * (w + gap), 6, w, 4, 2); ctx.fill();
      }
    }
    if (!S.stars.length) return;
    const R = S.radius, showNums = S.phase === 'show', reveal = S.phase === 'reveal', rm = reduceMotion();
    const FP = fx.fin ? finalePos() : null, X = i => FP ? FP[i][0] : sx(S.stars[i]), Y = i => FP ? FP[i][1] : sy(S.stars[i]);
    const shrink = fx.fin && fx.fin.tr ? (rm ? 1 : easeIO((fx.fin.t - 0.4) / 0.6)) : 0;
    ctx.strokeStyle = '#9cbcff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
    ctx.beginPath();
    if (S.edges) S.edges.forEach(([i, j]) => { if (S.stars[i].done && S.stars[j].done) { ctx.moveTo(X(i), Y(i)); ctx.lineTo(X(j), Y(j)); } });
    else S.stars.filter(s => s.done).sort((a, b) => a.num - b.num).forEach((s, i) => i ? ctx.lineTo(sx(s), sy(s)) : ctx.moveTo(sx(s), sy(s)));
    ctx.stroke();
    if (fx.fin) {   // mèche : chaque trait s'allume à son tour depuis l'étoile 1
      const ig = rm ? 1 : Math.min(1, fx.fin.t / 0.5), L = fx.fin.order.length;
      ctx.globalAlpha = 1; ctx.shadowColor = 'rgba(255,217,138,.85)'; ctx.shadowBlur = 12; ctx.strokeStyle = '#ffe3a3'; ctx.lineWidth = 2.6;
      fx.fin.order.forEach(([a, b], k) => {
        const u = Math.max(0, Math.min(1, ig * L - k)); if (!u) return;
        ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(a) + (X(b) - X(a)) * u, Y(a) + (Y(b) - Y(a)) * u); ctx.stroke();
      });
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(R * 0.8)}px ${FONT}`;
    for (let i = 0; i < S.stars.length; i++) {
      const s = S.stars[i];
      let x = X(i); const y = Y(i);
      if (fx.shake && fx.shake.i === i) x += Math.sin(fx.shake.t * 60) * 6 * fx.shake.t / 0.35;
      ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283);
      if (s.wrong) {
        ctx.fillStyle = dalto ? '#d55e00' : '#ff7a59'; ctx.fill();
        if (dalto) {   // daltonisme : l'étoile ratée est aussi barrée
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath();
          ctx.moveTo(x - R * 0.72, y - R * 0.72); ctx.lineTo(x + R * 0.72, y + R * 0.72); ctx.stroke();
        }
        ctx.fillStyle = '#0b1a2e'; ctx.fillText(s.lab, x, y + R * 0.06);
      } else if (s.done) {
        if (shrink) { ctx.beginPath(); ctx.arc(x, y, R + (9 - R) * shrink, 0, 6.283); }   // l'étoile devient un point de carte du ciel
        ctx.shadowColor = 'rgba(255,217,138,.7)'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffd98a'; ctx.fill(); ctx.shadowBlur = 0;
        if (shrink < 0.3) { ctx.globalAlpha = 1 - shrink / 0.3; ctx.fillStyle = '#0b1a2e'; ctx.fillText(s.lab, x, y + R * 0.06); ctx.globalAlpha = 1; }
      } else if (showNums || reveal) {
        ctx.fillStyle = 'rgba(15,29,51,.85)'; ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = reveal ? '#ff9d7f' : '#e8f1fb'; ctx.stroke();
        ctx.fillStyle = reveal ? '#ff9d7f' : '#e8f1fb'; ctx.fillText(s.lab, x, y + R * 0.06);
      } else {   // étoile masquée : disque lumineux
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, '#ffffff'); g.addColorStop(0.22, '#e6ecfa'); g.addColorStop(1, '#c9d4ee');
        ctx.shadowColor = 'rgba(232,241,251,.5)'; ctx.shadowBlur = 16;
        ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
      }
    }
    for (const c of fx.comets) {   // comètes : passage de niveau (une), sans faute (une pluie)
      if (c.t <= 0) continue;
      const tail = 110, tx = c.x - c.dir * tail, ty = c.y - tail * c.vy / Math.abs(c.vx), a = Math.min(1, (c.life - c.t) * 4);
      const g = ctx.createLinearGradient(tx, ty, c.x, c.y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,243,196,${a})`);
      ctx.strokeStyle = g; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(c.x, c.y); ctx.stroke();
      ctx.globalAlpha = a; ctx.fillStyle = '#fff8dc'; ctx.shadowColor = 'rgba(255,217,138,.9)'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(c.x, c.y, 3.2, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    for (const p of fx.sparks) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6); ctx.fillStyle = p.bad ? '#ff9d7f' : '#ffd98a';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of fx.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
      ctx.font = `700 ${f.big ? 22 : 16}px ${FONT}`; ctx.fillStyle = f.big ? '#6be3a4' : '#ffd98a';
      ctx.fillText(f.text, f.x, f.y - R - 6 - (1 - f.life) * 34);
    }
    ctx.globalAlpha = 1;
  }
  function drawBanner() {
    if (!fx.banner) return;
    const b = fx.banner, a = Math.max(0, Math.min(1, b.life * 3, (b.total - b.life) * 4));
    ctx.globalAlpha = a; ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.min(W - 20, ctx.measureText(b.text).width + 36);
    roundRect(W / 2 - tw / 2, H * 0.42 - 22, tw, 44, 22); ctx.fillStyle = 'rgba(31,111,176,.92)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(b.text, W / 2, H * 0.42 + 1);
    ctx.globalAlpha = 1;
  }

  // ----- boucle -----
  let raf = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    sky.draw(now / 1000, paused ? 0 : dt, false);
    if (!paused) {
      if (attente > 0) attente -= dt;
      else if (!S.ended) { Core.update(S, dt, layoutFn); consume(); if (!fini) temps(); }
      if (fx.shake) { fx.shake.t -= dt; if (fx.shake.t <= 0) fx.shake = null; }
      fx.floaters.forEach(f => f.life -= dt * 1.2); fx.floaters = fx.floaters.filter(f => f.life > 0);
      fx.sparks.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; p.life -= dt; }); fx.sparks = fx.sparks.filter(p => p.life > 0);
      if (fx.banner) { fx.banner.life -= dt; if (fx.banner.life <= 0) fx.banner = null; }
      if (fx.fin) fx.fin.t += dt;
      fx.comets.forEach(c => { c.t += dt; if (c.t > 0) { c.x += c.vx * dt; c.y += c.vy * dt; } }); fx.comets = fx.comets.filter(c => c.t < c.life);
    }
    drawBoard(); drawBanner();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  temps();
  cv.__constellation = { S, sx, sy };   // accès pour les tests (partie complète dans un téléphone émulé)

  return {
    pause() { paused = true; },
    reprendre() { paused = false; last = performance.now(); },
    // Fin demandée par le cadre : en Survie, la dernière vie perdue montre d'abord la solution (1 s), puis le cœur finit.
    terminer() { if (!(mode === 'survie' && S.lives <= 0 && !S.ended)) { S.ended = true; finir(); } },
    arreter() { cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', surToucher); cv.style.touchAction = ''; },
    redimensionner() { sky.resize(); W = sky.W; H = sky.H; }
  };
}

// ---------- Atlas : les figures découvertes, par nombre d'étoiles (écran propre au jeu, fiche §9) ----------
const STYLE = `
.cs-tete{position:sticky;top:0;z-index:1;background:var(--panel);padding-bottom:2px}
.cs-nav{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px;margin:6px 0 12px}
.cs-nav button{height:48px;border:0;border-radius:var(--r,14px);background:var(--key);color:var(--text);font:600 20px var(--font);cursor:pointer}
.cs-nav button:disabled{opacity:.3;cursor:default}
.cs-nav div{text-align:center;line-height:1.2}.cs-nav b{display:block;font-size:20px}.cs-nav small{color:var(--muted);font-size:13px}
.cs-grille{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:6px}
.cs-cell{background:var(--key);border-radius:12px;padding:6px 4px;text-align:center}
.cs-cell svg{width:100%;aspect-ratio:1;display:block;background:#0a1322;border-radius:8px}
.cs-cell span{display:block;font-size:11.5px;line-height:1.2;color:var(--text);min-height:2.4em;margin-top:4px}
.cs-cell.inconnue span{color:var(--muted)}`;
function poserStyle() {
  if (document.getElementById('constellation-style')) return;
  const s = document.createElement('style'); s.id = 'constellation-style'; s.textContent = STYLE; document.head.append(s);
}
const TAILLES = [...new Set(FIG.map(f => f.n))].sort((a, b) => a - b);
let atlasN = TAILLES[0];
function atlasSvg(f, known) {
  const xs = f.p.map(q => q[0]), ys = f.p.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const k = 80 / Math.max(w, h, 1), ox = (100 - w * k) / 2 - Math.min(...xs) * k, oy = (100 - h * k) / 2 - Math.min(...ys) * k;
  const P = f.p.map(([x, y]) => [ox + x * k, oy + y * k]);
  const lines = known ? f.e.map(([a, b]) => `<line x1="${P[a][0].toFixed(1)}" y1="${P[a][1].toFixed(1)}" x2="${P[b][0].toFixed(1)}" y2="${P[b][1].toFixed(1)}"/>`).join('') : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#ffe3a3" stroke-width="1.8" stroke-linecap="round" opacity=".85">${lines}</g>` +
    P.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${known ? 3.6 : 2.6}" fill="${known ? '#ffd98a' : 'rgba(142,163,191,.45)'}"/>`).join('') + '</svg>';
}
function atlas(el) {
  poserStyle();
  const known = new Set(lire(ATLAS_KEY, []));
  const rendre = () => {
    const L = FIG.filter(f => f.n === atlasN), c = L.filter(f => known.has(f.i)).length, k = TAILLES.indexOf(atlasN);
    el.innerHTML = `<div class="cs-tete"><p class="aide">${FIG.filter(f => known.has(f.i)).length} / ${FIG.length} constellations découvertes. Chaque constellation réussie y entre ; les autres restent en silhouette.</p>
      <div class="cs-nav"><button data-d="-1" aria-label="Moins d’étoiles" ${k ? '' : 'disabled'}>◀</button>
        <div aria-live="polite"><b>${atlasN} étoiles</b><small>${c} / ${L.length} découvertes</small></div>
        <button data-d="1" aria-label="Plus d’étoiles" ${k < TAILLES.length - 1 ? '' : 'disabled'}>▶</button></div></div>
      <div class="cs-grille">${L.map(f => { const kn = known.has(f.i);
        return `<div class="cs-cell${kn ? '' : ' inconnue'}">${atlasSvg(f, kn)}<span>${kn ? f.m.replace(/[&<>]/g, '') : '?'}</span></div>`; }).join('')}</div>`;
  };
  const surClic = e => {
    const d = +e.target.closest('[data-d]')?.dataset.d; if (!d) return;
    const k = TAILLES.indexOf(atlasN) + d;
    if (k >= 0 && k < TAILLES.length) { atlasN = TAILLES[k]; rendre(); el.scrollTop = 0; el.querySelector(`[data-d="${d}"]`)?.focus(); }
  };
  el.addEventListener('click', surClic);
  rendre();
  return () => el.removeEventListener('click', surClic);
}

// ---------- Tutoriel : les 3 cartes illustrées du prototype ----------
function tutoSvg(k) {
  const star = (x, y, n, kind) => {
    const fill = kind === 'done' ? '#ffd98a' : kind === 'mask' ? '#dfe6f7' : '#0f1d33';
    const stroke = kind === 'num' ? '#e8f1fb' : 'none', tc = kind === 'num' ? '#e8f1fb' : '#0b1a2e';
    return `<circle cx="${x}" cy="${y}" r="22" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` +
      (kind === 'mask' ? `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>` : `<text x="${x}" y="${y + 7}" text-anchor="middle" font-weight="600" font-size="20" fill="${tc}">${n}</text>`);
  };
  const P = [[60, 45], [150, 30], [240, 60], [95, 125], [205, 135]];
  let c;
  if (k === 0) c = P.map(([x, y], i) => star(x, y, [3, 1, 5, 2, 4][i], 'num')).join('');
  else if (k === 1) c = `<line x1="150" y1="30" x2="95" y2="125" stroke="#9cbcff" stroke-width="2.5"/>` +
    star(60, 45, 3, 'mask') + star(150, 30, 1, 'done') + star(240, 60, 5, 'mask') + star(95, 125, 2, 'done') + star(205, 135, 4, 'mask') +
    `<circle cx="60" cy="45" r="30" fill="none" stroke="#ffd98a" stroke-width="2" stroke-dasharray="4 4"/>` +
    `<text x="60" y="100" text-anchor="middle" font-weight="600" font-size="13" fill="#ffd98a">le 3 ?</text>`;
  else c = `<polyline points="150,30 95,125 60,45 205,135 240,60" fill="none" stroke="#ffe3a3" stroke-width="2.5"/>` +
    star(60, 45, 3, 'done') + star(150, 30, 1, 'done') + star(240, 60, 5, 'done') + star(95, 125, 2, 'done') + star(205, 135, 4, 'done') +
    `<text x="240" y="22" text-anchor="middle" font-weight="700" font-size="20" fill="#6be3a4">+115</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 170" font-family="Fredoka, system-ui, sans-serif">${c}</svg>`;
}
function illustration(k) {
  return cv => {
    const c = cv.getContext('2d'), img = new Image();
    img.onload = () => {
      const s = Math.min(cv.width / 300, cv.height / 170), w = 300 * s, h = 170 * s;
      c.clearRect(0, 0, cv.width, cv.height);
      c.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(tutoSvg(k));
    return { arreter() {} };
  };
}
const TUTO = [
  { titre: 'Mémorise', texte: 'Des étoiles numérotées apparaissent. Retiens où se trouve chaque numéro : ils s’effacent vite.' },
  { titre: 'Touche dans l’ordre', texte: 'Touche les étoiles de 1 jusqu’à la dernière, même effacées. Toucher le 1 les masque aussitôt. Dès le niveau 7, les numéros ont des trous (2, 3, 5…) : touche-les dans l’ordre croissant.' },
  { titre: 'Révèle la constellation', texte: 'Une constellation entière et juste rapporte des points, et sa figure entre dans l’Atlas. Dès 3 d’affilée, chacune vaut plus. Une erreur montre la solution et remet la série à 0.' }
];

// ---------- Reprise des stats du prototype (clé v1) au format du hub ----------
function importer() {
  const s = lire('brainer.constellation.stats.v1', null);
  if (!s || !Array.isArray(s.games) || !s.games.length) return null;
  const records = {}, parties = [];
  for (const g of s.games) {
    const sur = g.mode === 'mort' || g.mode === 'survie';
    if (g.mode === 'chrono') continue;   // Météores : étoiles comptées, ancienne échelle non reprise
    const cle = sur ? 'survie' : `niveaux-${g.level}`, r = records[cle] || (records[cle] = { parties: 0, score: 0, serie: 0, niveau: 0 });
    r.parties++; r.serie = Math.max(r.serie, g.bestSerie || 0);
    if (sur) r.niveau = Math.max(r.niveau, g.reached || 0); else r.score = Math.max(r.score, g.score || 0);
    parties.push({ date: new Date(g.d).toISOString(), version: 'v3', mode: sur ? 'survie' : 'niveaux', niveau: sur ? 1 : g.level,
      score: sur ? 0 : g.score, max: sur ? null : g.max, precision: g.prec == null ? 0 : Math.round(g.prec * 1000) / 1000,
      serie: g.bestSerie || 0, niveauAtteint: sur ? g.reached : null });
  }
  return { parties, records };
}

const seuil = L => { const p = Core.params(L); return Math.round(Core.DURATION / (p.show + 0.45 * p.n)); };

export default {
  id: 'constellation',
  nom: 'Constellation',
  categorie: 'mem',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair (= VERSION)
  accroche: 'Des étoiles numérotées s’éteignent. Rallume-les dans l’ordre et révèle la constellation.',
  couleur: { nuit: '#b8a6ff', jour: '#5b3fd1', contraste: '#cc79a7' },
  vie: '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/>',
  tutoriel: TUTO.map((c, k) => ({ ...c, dessin: illustration(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 10 constellations, 2 min.' },
    chrono: { nom: 'Météores', objectif: 'Combien de constellations en 2 min ? 30 s de montée, puis pleine intensité.', charge: 10 },
    survie: { nom: 'Éclipse', etape: 'Niveau', objectif: 'Jusqu’où tiendras-tu ? Un niveau de plus toutes les 5 constellations, deux si sans faute. 3 vies.' }
  },
  // Seuil de référence (§5) : constellations réussies en 2 min de jeu actif par un joueur de référence, estimées à
  // affichage + 0,45 s par étoile (à calibrer). Sert à Météores et Éclipse ; en Niveaux, le jeu donne ses points (1 000 × niveau au plus).
  niveaux: Array.from({ length: 10 }, (_, i) => ({ niveau: i + 1, seuil: seuil(i + 1), ...Core.params(i + 1) })),
  seuilAu: seuil,
  // Écran propre au jeu (écart à REGLES.md §2, fiche §9) : un bouton de plus à l'accueil.
  ecrans: { atlas: { nom: 'Atlas', afficher: atlas } },
  importer,
  decor(canvas) { return decor(canvas); },
  partie({ canvas, mode, niveau, signaler, daltonisme, vibrations }) { return partie(canvas, { mode, niveau, signaler, daltonisme, vibrations }); }
};
