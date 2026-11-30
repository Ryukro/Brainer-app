// Constellation — cœur du jeu (REGLES.md §1) : paramètres, placement des figures, partie, score. Sans affichage ni stockage :
// le paquet de figures (tirage sans remise par nombre d'étoiles) est fourni par l'appelant avec sa fonction d'enregistrement.
// Repris de archives/constellation-v3.3.html (objet Core).
import { FIG } from './figures.js';

export function creerCoeur(deck = {}, sauver = () => {}) {
  // Paramètres de difficulté (fiche §10, v3) : n étoiles, tpe temps par étoile (s), zone étendue (0 serrée → 100 zone
  // de référence), trace part des étapes où l'étoile suivante n'est PAS la plus proche (%), num plage des numéros ÷ n (1 = sans trou).
  // Affichage = 0,4 s + tpe × n. 1 à 10 : niveaux ; 11 à 20 : paliers d'Éclipse ; au-delà, ceux du palier 20.
  const LV = [
    [4, 0.6, 0, 10, 1], [4, 0.5, 10, 20, 1], [5, 0.42, 20, 35, 1], [5, 0.35, 30, 45, 1], [6, 0.29, 40, 55, 1],
    [6, 0.22, 50, 65, 1], [7, 0.18, 60, 70, 1.15], [7, 0.16, 70, 75, 1.3], [7, 0.14, 85, 80, 1.45], [8, 0.12, 100, 85, 1.5],
    [8, 0.11, 100, 85, 1.7], [8, 0.1, 100, 90, 1.8], [8, 0.09, 100, 90, 2], [9, 0.1, 100, 90, 2], [9, 0.09, 100, 95, 2],
    [9, 0.08, 100, 95, 2.2], [10, 0.085, 100, 95, 2.2], [10, 0.075, 100, 100, 2.5], [10, 0.065, 100, 100, 2.5], [10, 0.055, 100, 100, 2.5]];
  const BASE_SHOW = 0.4;
  const DURATION = 120;           // Niveaux et Chrono : 2 min de jeu actif
  const ROUNDS = 10;              // Niveaux : constellations par partie
  const S_BONUS = 3;              // bonus de série dès 3 constellations réussies d'affilée
  const WINS_PER_LEVEL = 5;       // Éclipse : constellations réussies pour monter d'un niveau
  const LIVES = 3;                // Éclipse
  const SKIP_MAX = 8;             // Éclipse : un niveau sans faute fait sauter le suivant, jusqu'au niveau 8
  const REVEAL = 1.0;             // solution affichée après une erreur (s)
  const BETWEEN = 1.0, BETWEEN_CHRONO = 0.45, BETWEEN_UP = 1.6, BETWEEN_SHOWER = 2.2;   // v3.3 : 1 s d'animation de fin (traits, redressement)
  const params = L => { const [n, tpe, zone, trace, num] = LV[Math.min(Math.max(L, 1), LV.length) - 1];
    return { n, tpe, show: +(BASE_SHOW + tpe * n).toFixed(3), zone, trace, num }; };
  // Météores : montée commune sur les 30 premières secondes (niv. 6, 7, 8, 9 par tranches de 7,5 s), puis niv. 10
  const RAMP = 30;
  const chronoLevel = clock => clock >= RAMP ? 10 : 6 + Math.floor(clock / (RAMP / 4));
  // b et B entiers : 10 b + 7 B = 1 000 × niveau (3 constellations à b, puis 7 à b + B)
  const base = L => 65 * L, bonus = L => 50 * L;
  const maxScore = L => 1000 * L;
  const pointsFor = (L, serieBefore) => base(L) + (serieBefore >= S_BONUS ? bonus(L) : 0);

  // Placement v3 : zone d'apparition = ellipse centrée, aux proportions de la zone de jeu, bornée à la zone de
  // référence (téléphone 390 × 640 px). Étendue 0 % : surface tout juste suffisante (étoiles occupant 45 % de l'ellipse) ;
  // 100 % : zone de référence. Étoiles posées au hasard dans l'ellipse, sans chevauchement ; puis l'ordre : à chaque
  // étape, l'étoile suivante est la plus proche des restantes, sauf avec la probabilité « trace » où c'est une autre au hasard.
  const D = 64, GAP = 20, REF_W = 390, REF_H = 640, DENS = 0.45;
  const cross = (p, q, r, s) => {   // segments [p q] et [r s] se coupent (hors extrémités communes)
    const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
  };
  function zoneOf(n, w, h, zone) {
    const r = D / 2, cell = Math.PI * Math.pow((D + GAP) / 2, 2);
    const A = Math.max(1, (w - D) / 2), B = Math.max(1, (h - D) / 2);   // demi-axes maximaux (centres des étoiles)
    const kOf = T => {   // facteur k tel que l'ellipse (kA + r, kB + r) ait la surface T
      const a = Math.PI * A * B, b = Math.PI * r * (A + B), c = Math.PI * r * r - T;
      return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
    };
    const area = k => Math.PI * (k * A + r) * (k * B + r);
    const kMax = Math.min(1, kOf(Math.PI * REF_W / 2 * REF_H / 2));
    const kMin = Math.min(kMax, kOf(n * cell / DENS));
    const k = Math.min(kMax, kOf(area(kMin) + zone / 100 * (area(kMax) - area(kMin))));
    return { cx: w / 2, cy: h / 2, a: k * A, b: k * B };
  }
  function layoutRandom(n, w, h, p, rng = Math.random) {
    const minD = D + GAP, z = zoneOf(n, w, h, p.zone);
    let pts = null;
    for (let attempt = 0; attempt < 300 && !pts; attempt++) {
      const q = [];
      for (let i = 0; i < n; i++) {
        let ok = false;
        for (let k = 0; k < 200 && !ok; k++) {
          const t = rng() * 2 * Math.PI, u = Math.sqrt(rng()), x = z.cx + u * z.a * Math.cos(t), y = z.cy + u * z.b * Math.sin(t);
          if (q.every(o => Math.hypot(o.x - x, o.y - y) >= minD)) { q.push({ x, y }); ok = true; }
        }
        if (!ok) break;
      }
      if (q.length === n) pts = q;
    }
    if (!pts) return null;   // ne devrait pas arriver : vérifié par le test de placement
    // Ordre du tracé
    const rest = pts.slice(), path = [rest.splice(Math.floor(rng() * rest.length), 1)[0]];
    let proche = 0;
    while (rest.length) {
      const cur = path[path.length - 1];
      let ni = 0;
      rest.forEach((o, i) => { if (Math.hypot(o.x - cur.x, o.y - cur.y) < Math.hypot(rest[ni].x - cur.x, rest[ni].y - cur.y)) ni = i; });
      let i = ni;
      if (rest.length > 1 && rng() * 100 < p.trace) { i = Math.floor(rng() * (rest.length - 1)); if (i >= ni) i++; }
      if (i === ni && rest.length > 1) proche++;   // la dernière étape, forcée, ne compte pas
      path.push(rest.splice(i, 1)[0]);
    }
    let len = 0, crosses = 0;
    for (let i = 1; i < n; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    for (let i = 2; i < n; i++) for (let j = 1; j < i - 1; j++) if (cross(path[j - 1], path[j], path[i - 1], path[i])) crosses++;
    return { r: D / 2, w, h, zone: z, step: n > 1 ? len / (n - 1) / D : 0, proche: n > 2 ? Math.round(100 * proche / (n - 2)) : 100, crosses,
      pts: path.map(o => ({ x: o.x / w, y: o.y / h })) };
  }
  // Figures v3.1 (fiche §10, catalogue « Brainer · visuel · constellation ») : un modèle du bon nombre d'étoiles, tourné,
  // retourné, légèrement déformé, agrandi au plus dans l'ellipse du niveau ; zone plancher (agrandie par pas de 10 si les
  // étoiles ne tiennent pas à 84 px) et écartement borné (15 % de la taille). Ordre : à chaque étape, suivre un trait avec
  // la probabilité 100 − trace, sinon sauter vers une étoile non reliée.
  function placeFig(f, w, h, zone, rng, angle) {
    const minD = D + GAP, z = zoneOf(f.n, w, h, zone);
    const cx0 = f.p.reduce((a, q) => a + q[0], 0) / f.n, cy0 = f.p.reduce((a, q) => a + q[1], 0) / f.n;
    const size = Math.max(...f.p.flatMap((a, i) => f.p.slice(i + 1).map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))));
    const t = angle ?? rng() * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), fl = angle === undefined ? (rng() < 0.5 ? -1 : 1) : 1;
    let q = f.p.map(([x, y]) => { x = (x - cx0) * fl + (rng() - 0.5) * 0.08 * size; y = y - cy0 + (rng() - 0.5) * 0.08 * size; return [x * c - y * s, x * s + y * c]; });
    // zone 100 : tout le rectangle de jeu (borné à la zone de référence), sinon l'ellipse du niveau
    const RA = (Math.min(w, REF_W) - D) / 2, RB = (Math.min(h, REF_H) - D) / 2;
    const m = (zone >= 100 ? Math.max(...q.map(([x, y]) => Math.max(Math.abs(x) / RA, Math.abs(y) / RB)))
                           : Math.max(...q.map(([x, y]) => Math.hypot(x / z.a, y / z.b)))) || 1;
    q = q.map(([x, y]) => [x / m, y / m]);
    const q0 = q.map(v => v.slice()), lim = 0.15 * size / m;
    for (let it = 0; it < 120; it++) {   // écartement borné
      let moved = false;
      for (let i = 0; i < f.n; i++) for (let j = i + 1; j < f.n; j++) {
        const dx = q[j][0] - q[i][0], dy = q[j][1] - q[i][1], d = Math.hypot(dx, dy) || 1e-6;
        if (d < minD) { const k = (minD - d) / 2 / d * 0.5; q[i][0] -= dx * k; q[i][1] -= dy * k; q[j][0] += dx * k; q[j][1] += dy * k; moved = true; }
      }
      q.forEach((v, i) => { const dx = v[0] - q0[i][0], dy = v[1] - q0[i][1], d = Math.hypot(dx, dy); if (d > lim) { v[0] = q0[i][0] + dx / d * lim; v[1] = q0[i][1] + dy / d * lim; } });
      if (!moved) break;
    }
    const pts = q.map(([x, y]) => ({ x: z.cx + x, y: z.cy + y }));
    const inside = pts.every(o => o.x >= D / 2 && o.x <= w - D / 2 && o.y >= D / 2 && o.y <= h - D / 2);
    const okD = pts.every((a, i) => pts.slice(i + 1).every(b => Math.hypot(a.x - b.x, a.y - b.y) >= minD - 0.5));
    return inside && okD ? { pts, z } : null;
  }
  // Tirage sans remise par nombre d'étoiles : jamais deux fois la même figure dans un niveau, ni dans les niveaux et
  // paliers qui ont le même nombre d'étoiles, tant que les modèles de cette taille (50 au moins) ne sont pas tous passés.
  // Le paquet est gardé d'une partie à l'autre ; en le rebattant, les 10 dernières figures passent en fin de paquet.
  function drawFig(n, rng) {
    const ids = FIG.filter(f => f.n === n).map(f => f.i);
    if (!ids.length) return null;
    let d = (deck[n] || []).filter(i => ids.includes(i));
    if (!d.length) {
      const recent = (deck['r' + n] || []).filter(i => ids.includes(i));
      const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      d = [...mix(ids.filter(i => !recent.includes(i))), ...mix(recent.slice())];
    }
    const id = d.shift();
    deck[n] = d; deck['r' + n] = [...(deck['r' + n] || []).filter(i => i !== id), id].slice(-10);
    sauver(deck);
    return FIG.find(f => f.i === id);
  }
  const mirror = f => ({ ...f, p: f.p.map(([x, y]) => [-x, y]) });
  function fitGap(f, w, h, zone, fl, t) {   // écart minimal (px) une fois la figure tournée et agrandie au plus, sans déformation
    const z = zoneOf(f.n, w, h, zone), c = Math.cos(t), s = Math.sin(t);
    const cx = f.p.reduce((a, q) => a + q[0], 0) / f.n, cy = f.p.reduce((a, q) => a + q[1], 0) / f.n;
    const q = f.p.map(([x, y]) => { x = (x - cx) * fl; y -= cy; return [x * c - y * s, x * s + y * c]; });
    const RA = (Math.min(w, REF_W) - D) / 2, RB = (Math.min(h, REF_H) - D) / 2;
    const m = (zone >= 100 ? Math.max(...q.map(([x, y]) => Math.max(Math.abs(x) / RA, Math.abs(y) / RB)))
                           : Math.max(...q.map(([x, y]) => Math.hypot(x / z.a, y / z.b)))) || 1;
    let g = Infinity;
    for (let i = 0; i < f.n; i++) for (let j = i + 1; j < f.n; j++) g = Math.min(g, Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) / m);
    return g;
  }
  function layout(n, w, h, p, rng = Math.random) {
    for (let a = 0; a < 12; a++) {
      const f = drawFig(n, rng);
      if (!f) break;
      let pl = null, zone = p.zone;
      while (true) {   // plusieurs orientations avant d'agrandir la zone (zone plancher)
        // orientations qui laissent 84 px entre étoiles (figure tournée tous les 6°, éventuellement retournée), tirées au hasard
        const ok = [];
        for (const fl of [1, -1]) for (let a = 0; a < 360; a += 6) ok.push([fl, a * Math.PI / 180]);
        const g = ok.filter(([fl, a]) => fitGap(f, w, h, zone, fl, a) >= D + GAP);
        for (let t = 0; t < 10 && !pl; t++) {
          if (g.length) { const [fl, a] = g[Math.floor(rng() * g.length)]; pl = placeFig(fl < 0 ? mirror(f) : f, w, h, zone, rng, a); }
          else pl = placeFig(f, w, h, zone, rng);
        }
        if (pl || zone >= 100) break;
        zone = Math.min(100, zone + 10);
      }
      if (!pl) { (deck[n] = deck[n] || []).push(f.i); continue; }   // ne tient pas sur cet écran : remise en fin de paquet
      {
        // ordre de toucher
        const nb = Array.from({ length: n }, () => []);
        f.e.forEach(([i, j]) => { nb[i].push(j); nb[j].push(i); });
        const path = [Math.floor(rng() * n)], vis = new Set(path);
        let suivi = 0;
        while (path.length < n) {
          let cand2 = [];
          for (let k = path.length - 1; k >= 0 && !cand2.length; k--) cand2 = nb[path[k]].filter(u => !vis.has(u));
          const free = [...Array(n).keys()].filter(u => !vis.has(u));
          const far = free.filter(u => !cand2.includes(u));
          let nx;
          if (cand2.length && (rng() * 100 >= p.trace || !far.length)) { nx = cand2[Math.floor(rng() * cand2.length)]; suivi++; }
          else {   // saut : une étoile non reliée, et pas la plus proche si on a le choix
            const pool = far.length ? far : free, cur = pl.pts[path[path.length - 1]];
            const near = pool.reduce((a, u) => Math.hypot(pl.pts[u].x - cur.x, pl.pts[u].y - cur.y) < Math.hypot(pl.pts[a].x - cur.x, pl.pts[a].y - cur.y) ? u : a, pool[0]);
            const pick = pool.length > 1 ? pool.filter(u => u !== near) : pool;
            nx = pick[Math.floor(rng() * pick.length)];
          }
          path.push(nx); vis.add(nx);
        }
        const P = path.map(i => pl.pts[i]), pos = new Map(path.map((v, k) => [v, k]));
        let proche = 0, len = 0, crosses = 0;
        for (let i = 0; i < n - 2; i++) {
          const cur = P[i]; let best = i + 1;
          for (let j = i + 1; j < n; j++) if (Math.hypot(P[j].x - cur.x, P[j].y - cur.y) < Math.hypot(P[best].x - cur.x, P[best].y - cur.y)) best = j;
          if (best === i + 1) proche++;
        }
        for (let i = 1; i < n; i++) len += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
        for (let i = 2; i < n; i++) for (let j = 1; j < i - 1; j++) if (cross(P[j - 1], P[j], P[i - 1], P[i])) crosses++;
        return { r: D / 2, w, h, zone: pl.z, zoneJ: zone, fig: f.i, figName: f.m, path, edges: f.e.map(([i, j]) => [pos.get(i), pos.get(j)]),
          step: len / (n - 1) / D, proche: n > 2 ? Math.round(100 * proche / (n - 2)) : 100, suivi: Math.round(100 * suivi / (n - 1)), crosses,
          pts: P.map(o => ({ x: o.x / w, y: o.y / h })) };
      }
    }
    return layoutRandom(n, w, h, p, rng);   // repli : placement au hasard (v3.0b)
  }
  // Numéros : n numéros distincts tirés entre 1 et round(num × n), dans l'ordre croissant (1 à n si num = 1)
  function labels(n, num, rng = Math.random) {
    const M = Math.max(n, Math.round(num * n)), all = Array.from({ length: M }, (_, i) => i + 1);
    for (let i = M - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all.slice(0, n).sort((a, b) => a - b);
  }

  // mode : 'niveaux' | 'chrono' | 'survie' (Éclipse)
  function init(mode, level) {
    const L = mode === 'chrono' ? 6 : mode === 'survie' ? 1 : level;
    return { mode, startLevel: L, level: L, clock: 0, phase: 'ready', phaseT: 0, ended: false, timeUp: false,
      stars: [], next: 1, round: null, rounds: [], played: 0, results: [],
      score: 0, serie: 0, bestSerie: 0, taps: 0, correct: 0, lives: LIVES, levelWins: 0, levelPts: 0, levelErrors: 0,
      events: [] };   // événements à consommer par le rendu (effets)
  }
  function startRound(S, layoutFn) {
    if (S.mode === 'chrono') S.level = chronoLevel(S.clock);
    const p = params(S.level);
    const lay = layoutFn(p.n, p), lab = labels(p.n, p.num);
    S.stars = lay.pts.map((pt, i) => ({ num: i + 1, lab: lab[i], x: pt.x, y: pt.y, done: false, wrong: false }));
    S.params = p; S.edges = lay.edges || null; S.figId = lay.fig || null; S.figPath = lay.path || null;
    S.radius = lay.r;
    S.next = 1; S.phase = 'show'; S.phaseT = p.show;
    S.round = { t: +S.clock.toFixed(2), lvl: S.level, n: p.n, show: p.show, tpe: p.tpe, zone: p.zone, trace: p.trace, num: p.num,
      lab, fig: lay.fig || null, figNom: lay.figName || null, zoneJ: lay.zoneJ ?? p.zone, suivi: lay.suivi ?? null, pas: +lay.step.toFixed(2), proche: lay.proche, crois: lay.crosses, ell: [Math.round(lay.zone.a), Math.round(lay.zone.b)],
      d: Math.round(lay.r * 2), wh: [Math.round(lay.w), Math.round(lay.h)],
      pos: S.stars.map(s => [+s.x.toFixed(3), +s.y.toFixed(3)]), mask: null, taps: [], res: null };
    S.events.push({ type: 'round' });
  }
  function mask(S, how) {
    S.phase = 'hidden';
    S.round.mask = [how, +S.clock.toFixed(2)];
  }
  function closeRound(S, res) {
    S.round.res = res; S.round.end = +S.clock.toFixed(2);
    S.rounds.push(S.round); S.results.push(res); S.played++;
  }
  function finish(S) { S.phase = 'over'; S.ended = true; S.events.push({ type: 'end' }); }

  function next(S, layoutFn) {
    if (S.mode === 'niveaux' && (S.played >= ROUNDS || S.timeUp)) return finish(S);
    if (S.mode === 'survie' && S.lives <= 0) return finish(S);
    startRound(S, layoutFn);
  }

  function update(S, dt, layoutFn) {
    if (S.ended) return;
    if (S.phase === 'ready') return startRound(S, layoutFn);
    const active = S.phase === 'show' || S.phase === 'hidden';
    if (active) S.clock += dt;   // horloge de jeu : gelée pendant la solution et entre deux constellations
    if (S.mode !== 'survie' && S.clock >= DURATION) {
      S.clock = DURATION;
      if (S.mode === 'chrono') {   // Chrono : 2 min pile
        if (active) closeRound(S, 'fin');
        return finish(S);
      }
      S.timeUp = true;   // Niveaux : la constellation en cours peut se terminer
    }
    if (S.phase === 'show') { S.phaseT -= dt; if (S.phaseT <= 0) mask(S, 'temps'); }
    else if (S.phase === 'reveal' || S.phase === 'between') { S.phaseT -= dt; if (S.phaseT <= 0) next(S, layoutFn); }
  }

  function tap(S, i) {
    if (S.phase !== 'show' && S.phase !== 'hidden') return;
    const st = S.stars[i];
    if (!st || st.done) return;
    S.taps++;
    const ok = st.num === S.next;
    S.round.taps.push([+S.clock.toFixed(2), st.lab, ok ? 1 : 0]);
    if (ok) {
      S.correct++;
      if (S.phase === 'show') mask(S, 'toucher');
      st.done = true;
      if (S.mode === 'chrono') { S.score++; S.events.push({ type: 'pts', i, text: '+1' }); }
      S.events.push({ type: 'good', i });
      S.next++;
      if (S.next > S.stars.length) win(S, i);
    } else {
      lose(S, i);
    }
  }
  function win(S, i) {
    const before = S.serie;
    S.serie++; S.bestSerie = Math.max(S.bestSerie, S.serie);
    let up = false;
    if (S.mode === 'niveaux') {
      const pts = pointsFor(S.level, before);
      S.score += pts; S.events.push({ type: 'pts', i, text: '+' + pts, big: true });
    } else if (S.mode === 'survie') {
      S.levelWins++; S.levelPts++;
      S.events.push({ type: 'pts', i, text: '+1', big: true });
      if (S.levelWins >= WINS_PER_LEVEL) {
        const jump = S.levelErrors === 0 && S.level + 2 <= SKIP_MAX ? 2 : 1;
        S.level += jump; S.levelWins = 0; S.levelPts = 0; S.levelErrors = 0; up = jump;
      }
    }
    closeRound(S, 'ok');
    const perfect = S.mode === 'niveaux' && S.results.length === ROUNDS && S.results.every(r => r === 'ok');
    S.phase = 'between'; S.phaseT = up === 2 || perfect ? BETWEEN_SHOWER : up ? BETWEEN_UP : S.mode === 'chrono' ? BETWEEN_CHRONO : BETWEEN;
    S.events.push({ type: 'win', up, perfect, fig: S.figId });
  }
  function lose(S, i) {
    S.stars[i].wrong = true;
    S.serie = 0;
    if (S.mode === 'survie') { S.lives--; S.levelErrors++; }
    closeRound(S, 'err');
    S.phase = 'reveal'; S.phaseT = REVEAL;
    S.events.push({ type: 'bad', i });
  }

  // Résultat de la partie (score final selon le mode)
  function result(S) {
    const prec = S.taps ? S.correct / S.taps : null;
    const base = { mode: S.mode, level: S.startLevel, reached: S.level, bestSerie: S.bestSerie, prec,
      wins: S.results.filter(r => r === 'ok').length, played: S.played };
    if (S.mode === 'niveaux') return { ...base, score: S.score, max: maxScore(S.startLevel) };
    if (S.mode === 'chrono') return { ...base, score: S.score, max: null };
    return { ...base, score: S.levelPts, max: null };   // Éclipse : niveau atteint, puis points dans ce niveau
  }
  // Comparaison de records : > 0 si a est meilleur que b
  const better = (mode, a, b) => !b ? 1 : mode === 'survie' ? (a.reached - b.reached) || (a.score - b.score) : a.score - b.score;

  return { params, layout, labels, zoneOf, placeFig, fitGap, mirror, FIG, init, update, tap, result, better, maxScore, pointsFor, DURATION, ROUNDS, LIVES };
}
