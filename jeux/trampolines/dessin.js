// Trampolines — rendu du jeu (Canvas 2D, pixels CSS), partagé par la maquette et, à la version 0.2.0, par jeu.js.
// Décor : cirque de nuit (fiche §2). Animations du 26/12/2026 : trajet révélé pas à pas, passage de niveau et perte de vie en Survie.
import { trajet, cle, longueur } from './coeur.js';

export const OR = '#ffd98a', TRAJET = 'rgba(95,196,255,.8)', OK = '#5fe0a0', ERR = '#ff7a6b';
export const BALLE = ['#fbd0ff', '#c450d8'];   // balle fuchsia (couleur signature) ; le décor ne change pas avec l'apparence
export const HAUT = 64;                        // bande de consigne au-dessus de la piste (px)
export const VITESSE = 7, REVELATION = 2;   // révélation : 7 cases/s, et au moins 2 s pour les trajets courts (26/12/2026) ; hors temps de jeu, sauf en Parade

export const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lisse = x => { x = cl(x); return x * x * (3 - 2 * x) };
const ressort = x => { x = cl(x); const s = 1.7; return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2 };   // dépasse un peu, puis revient

// ---------- Formes ----------
export function rond(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
// La balle : rayée de blanc. ecrase < 1 : aplatie (impact) ; dx, dy : direction de l'écrasement (0, 1 par défaut).
export function balle(c, x, y, r, ecrase = 1, alpha = 1, dir = [0, 1]) {
  if (r <= 0 || alpha <= 0) return;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(Math.atan2(dir[1], dir[0]) - Math.PI / 2); c.scale(1 / ecrase, ecrase);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, BALLE[0]); g.addColorStop(1, BALLE[1]);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
  c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(-r, -r * 0.18, 2 * r, r * 0.36); c.restore();
  c.restore();
}
// Un trampoline. o.echelle : 0 → 1 (apparition) ; o.pli : 0 → 1 (la barre plie au rebond) ; o.eclat : blanc ; o.alpha.
export function trampoline(c, x, y, cs, m, o = {}) {
  const e = o.echelle ?? 1, a = cs * 0.3 * e, s = m === '/' ? -1 : 1, pli = (o.pli || 0) * cs * 0.12;
  if (e <= 0) return;
  c.save(); c.globalAlpha *= o.alpha ?? 1; c.lineCap = 'round';
  // milieu de la barre, poussé à angle droit par le rebond
  const nx = s * 0.7071, ny = -0.7071, mx = x + nx * pli, my = y + ny * pli;
  const trace = (ox, oy) => { c.beginPath(); c.moveTo(x - a + ox, y - s * a + oy); c.quadraticCurveTo(mx + ox, my + oy, x + a + ox, y + s * a + oy); c.stroke() };
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = cs * 0.2 * e; trace(0, 2);
  c.strokeStyle = o.eclat ? '#ffffff' : OR; c.lineWidth = cs * 0.13 * e; trace(0, 0);
  c.fillStyle = '#0f1d33'; c.lineWidth = Math.max(1.5, cs * 0.04 * e);
  for (const k of [-1, 1]) { c.beginPath(); c.arc(x + k * a, y + k * s * a, cs * 0.075 * e, 0, 7); c.fill(); c.stroke() }
  c.restore();
}
// ✓ ou ✕ cerclés : jamais la couleur seule (REGLES.md §7). tremble : décalage horizontal (px).
export function marque(c, x, y, cs, ok, tremble = 0, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; x += tremble;
  c.strokeStyle = ok ? OK : ERR; c.lineWidth = Math.max(2.5, cs * 0.08); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(x, y, cs * 0.36, 0, 7); c.stroke();
  const k = cs * 0.14; c.beginPath();
  if (ok) { c.moveTo(x - k, y + 0.05 * cs); c.lineTo(x - 0.03 * cs, y + k); c.lineTo(x + k * 1.2, y - k) }
  else { c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); c.moveTo(x + k, y - k); c.lineTo(x - k, y + k) }
  c.stroke(); c.restore();
}
// Petit cercle qui s'élargit au point d'impact (k : 0 → 1).
export function onde(c, x, y, cs, k) {
  if (k <= 0 || k >= 1) return;
  c.save(); c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = OR; c.lineWidth = Math.max(1.5, cs * 0.05);
  c.beginPath(); c.arc(x, y, cs * (0.2 + 0.45 * k), 0, 7); c.stroke(); c.restore();
}
// Une vie (la balle), pleine ou perdue (contour gris), dessinée dans le canvas pour les animations de Survie.
export function vie(c, x, y, r, plein = true, ecrase = 1) {
  if (plein) return balle(c, x, y, r, ecrase);
  c.save(); c.translate(x, y); c.scale(1 / ecrase, ecrase); c.strokeStyle = '#93a7c2'; c.lineWidth = Math.max(1.5, r * 0.14);
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); c.strokeRect(-r * 0.92, -r * 0.15, r * 1.84, r * 0.3); c.restore();
}

// ---------- Décor : cirque de nuit ----------
export function preparerCirque(rnd = Math.random) {
  return { poussiere: Array.from({ length: 40 }, () => ({ x: rnd(), y: rnd(), r: rnd() * 1.1 + 0.3, v: rnd() * 0.02 + 0.005, a: rnd() * 0.4 + 0.1 })) };
}
// menu : accueil (projecteurs qui balaient, chapiteau, balle). croise : 0 → 1, les projecteurs se croisent sur la piste (passage de niveau).
export function peindreCirque(c, l, h, t, dt, ci, menu, croise = 0) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#070e1c'); g.addColorStop(1, '#1a2a45');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  for (const [bx, dir] of [[0.08, 0.6], [0.92, -0.6]]) {   // projecteurs
    const repos = (menu ? Math.sin(t * 0.45 + bx * 5) * 0.32 : 0.12 * Math.sign(-dir)) - dir * 0.35;
    const vise = Math.atan2(h * 0.55 - (h + 10), l / 2 - bx * l) + Math.PI / 2;   // vers le centre de la piste
    const ang = repos + (vise - repos) * croise - Math.PI / 2;
    const x0 = bx * l, y0 = h + 10, lg = h * 1.15, w = 0.13, fort = menu ? 0.16 : 0.06 + 0.16 * croise;
    const gr = c.createLinearGradient(x0, y0, x0 + Math.cos(ang) * lg, y0 + Math.sin(ang) * lg);
    gr.addColorStop(0, `rgba(255,236,190,${fort})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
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
  }
  const nb = Math.max(10, Math.round(l / 26)), creux = menu ? 34 : 18;   // guirlande
  c.strokeStyle = 'rgba(142,163,191,.35)'; c.lineWidth = 1; c.beginPath();
  for (let i = 0; i < nb; i++) { const u = i / (nb - 1), x = u * l, y = 8 + Math.sin(u * Math.PI) * creux; i ? c.lineTo(x, y) : c.moveTo(x, y) }
  c.stroke();
  for (let i = 0; i < nb; i++) {
    const u = i / (nb - 1), x = u * l, y = 8 + Math.sin(u * Math.PI) * creux, on = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 0.9);
    c.fillStyle = `rgba(255,217,138,${(menu ? 0.9 : 0.45 + 0.45 * croise) * on})`;
    c.beginPath(); c.arc(x, y + 3, 2.6, 0, 7); c.fill();
  }
}

// ---------- Piste ----------
// Géométrie de la zone de jeu : piste n × n et sa rangée de cases de sortie, sous la bande de consigne.
export function geometrie(l, h, n, haut = HAUT) {
  const N = n + 2, taille = Math.max(120, Math.min(l - 16, h - haut - 12)), cs = taille / N;
  return { l, h, n, N, cs, ox: (l - taille) / 2, oy: haut + (h - haut - taille) / 2, taille };
}
export const caseBord = (e, n) => e.cote === 'L' ? [e.i + 1, 0] : e.cote === 'R' ? [e.i + 1, n + 1] : e.cote === 'T' ? [0, e.i + 1] : [n + 1, e.i + 1];
export const cx = (G, col) => G.ox + (col + 0.5) * G.cs;
export const cy = (G, r) => G.oy + (r + 0.5) * G.cs;
// La case de sortie sous le doigt, ou null (coins, piste, hors zone).
export function caseSous(G, x, y) {
  const col = Math.floor((x - G.ox) / G.cs), r = Math.floor((y - G.oy) / G.cs), N = G.N;
  if (r < 0 || col < 0 || r >= N || col >= N) return null;
  if ((r === 0 || r === N - 1) && (col === 0 || col === N - 1)) return null;
  if (r > 0 && r < N - 1 && col > 0 && col < N - 1) return null;
  return col === 0 ? { cote: 'L', i: r - 1 } : col === N - 1 ? { cote: 'R', i: r - 1 } : r === 0 ? { cote: 'T', i: col - 1 } : { cote: 'B', i: col - 1 };
}
// La piste et ses cases de sortie. o.cacher : case de bord à ne pas dessiner (entrée) ; o.actif : cases plus visibles (réponse) ;
// o.echelle : rebond de la piste (passage de niveau) autour de son centre ; o.alpha.
export function piste(c, G, o = {}) {
  const { N, cs, ox, oy, n } = G, e = o.echelle ?? 1;
  c.save(); c.globalAlpha *= o.alpha ?? 1;
  if (e !== 1) { const mx = ox + N * cs / 2, my = oy + N * cs / 2; c.translate(mx, my); c.scale(e, 2 - e); c.translate(-mx, -my) }
  c.fillStyle = 'rgba(15,29,51,.92)'; rond(c, ox + cs, oy + cs, n * cs, n * cs, Math.min(14, cs * 0.25)); c.fill();
  c.strokeStyle = '#2a3f60'; c.lineWidth = 1; c.beginPath();
  for (let q = 1; q < n; q++) { c.moveTo(ox + (q + 1) * cs, oy + cs); c.lineTo(ox + (q + 1) * cs, oy + (n + 1) * cs); c.moveTo(ox + cs, oy + (q + 1) * cs); c.lineTo(ox + (n + 1) * cs, oy + (q + 1) * cs) }
  c.stroke();
  c.strokeStyle = '#33496a'; rond(c, ox + cs, oy + cs, n * cs, n * cs, Math.min(14, cs * 0.25)); c.stroke();
  c.setLineDash([3, 3]); c.lineWidth = 1.5; c.strokeStyle = o.actif ? '#4a6488' : '#2a3f60';
  for (let r = 0; r < N; r++) for (let col = 0; col < N; col++) {
    if ((r === 0 || r === N - 1) && (col === 0 || col === N - 1)) continue;
    if (r > 0 && r < N - 1 && col > 0 && col < N - 1) continue;
    if (o.cacher && o.cacher[0] === r && o.cacher[1] === col) continue;
    c.beginPath(); c.arc(cx(G, col), cy(G, r), cs * 0.26, 0, 7); c.stroke();
  }
  c.setLineDash([]); c.restore();
}
// Tous les trampolines (mémorisation), avec fondu de sortie.
export function trampolines(c, G, g, alpha = 1) {
  for (const k in g.miroirs) { const [r, col] = k.split(',').map(Number); trampoline(c, cx(G, col + 1), cy(G, r + 1), G.cs, g.miroirs[k], { alpha }) }
}
// La balle à l'entrée, avec sa flèche vers l'intérieur (réponse). apparition : 0 → 1.
export function depart(c, G, g, apparition = 1) {
  const [er, ec] = caseBord(g.entree, g.n), bx = cx(G, ec), by = cy(G, er), cs = G.cs;
  const dx = g.entree.cote === 'L' ? 1 : g.entree.cote === 'R' ? -1 : 0, dy = g.entree.cote === 'T' ? 1 : g.entree.cote === 'B' ? -1 : 0;
  const ax = bx + dx * cs * 0.42, ay = by + dy * cs * 0.42, w = cs * 0.1;
  c.fillStyle = '#5fc4ff'; c.beginPath(); c.moveTo(ax + dx * w, ay + dy * w); c.lineTo(ax - dx * w - dy * w, ay - dy * w - dx * w); c.lineTo(ax - dx * w + dy * w, ay - dy * w + dx * w); c.closePath(); c.fill();
  balle(c, bx, by, cs * 0.21 * (0.2 + 0.8 * cl(apparition)));
}

// ---------- Révélation pas à pas (26/12/2026) ----------
// Calendrier d'un tour après la réponse : élan, trajet case par case, sortie, puis les leurres.
// Élan 0,12 s + trajet + sortie 0,25 s + leurres 0,4 s, au moins 2 s : un trajet court ralentit la balle sous 7 cases/s, un long garde 7 cases/s.
export const ELAN = 0.12, AVANCE = 0.15, PLI = 0.22, ONDE = 0.35, SORTIE = 0.25, LEURRES = 0.4, FONDU = 0.2;
export function calendrier(g, mini = REVELATION, vmax = VITESSE) {
  const pts = g.pts, seg = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1]));
  const lg = seg.reduce((a, b) => a + b, 0), vitesse = Math.min(vmax, lg / (mini - ELAN - SORTIE - LEURRES)), duree = ELAN + lg / vitesse + SORTIE + LEURRES, arrivees = [];   // instant où la balle touche chaque point du trajet (1 … n-2 : les trampolines)
  let s = 0; arrivees.push(ELAN);
  for (const l of seg) { s += l; arrivees.push(ELAN + s / vitesse) }
  const fin = arrivees[arrivees.length - 1], leurres = Object.keys(g.miroirs).filter(k => !g.touches.includes(k));
  const pas = leurres.length > 1 ? (LEURRES - FONDU) / (leurres.length - 1) : 0;   // les leurres un par un, tous visibles à 2 s
  return { pts, seg, arrivees, fin, sortie: fin + SORTIE, leurres, pas, debutLeurres: fin + SORTIE, total: duree, vitesse };
}
// Les rebonds déjà passés à l'instant u (pour la vibration : une par rebond, au moment où le compte augmente).
export function rebondsPasses(cal, u) { let n = 0; for (let i = 1; i < cal.pts.length - 1; i++) if (u >= cal.arrivees[i]) n++; return n }
// Dessine la révélation à l'instant u (s depuis la réponse). rev : { cote, i, ok } (la case touchée) ; reduit : animations réduites.
export function revelation(c, G, g, cal, u, rev, reduit = false) {
  const cs = G.cs, P = cal.pts.map(([r, col]) => [r + 1, col + 1]), X = p => cx(G, p[1]), Y = p => cy(G, p[0]);
  if (reduit) u = Math.max(u, cal.fin + SORTIE);   // animations réduites : le trajet tout de suite
  // position de la balle
  let bx = X(P[0]), by = Y(P[0]), dir = [P[1][1] - P[0][1], P[1][0] - P[0][0]], ecrase = 1, seg = 0;
  if (u < ELAN) { ecrase = 1 - 0.28 * Math.sin(Math.PI * u / ELAN); const k = Math.sin(Math.PI * u / ELAN) * cs * 0.08; bx -= dir[0] * k; by -= dir[1] * k }   // élan
  else {
    for (seg = 0; seg < cal.seg.length && u >= cal.arrivees[seg + 1]; seg++);
    if (seg < cal.seg.length) {
      const f = (u - cal.arrivees[seg]) / (cal.arrivees[seg + 1] - cal.arrivees[seg]), a = P[seg], b = P[seg + 1];
      bx = X(a) + (X(b) - X(a)) * f; by = Y(a) + (Y(b) - Y(a)) * f; dir = [Math.sign(b[1] - a[1]), Math.sign(b[0] - a[0])];
      const depuis = u - cal.arrivees[seg];   // écrasée juste après un rebond
      if (seg > 0 && depuis < 0.12) ecrase = 1 - 0.3 * (1 - depuis / 0.12);
    } else { const a = P[P.length - 2], b = P[P.length - 1]; dir = [Math.sign(b[1] - a[1]), Math.sign(b[0] - a[0])]; bx = X(b) + dir[0] * cs * 0.5 * cl((u - cal.fin) / SORTIE); by = Y(b) + dir[1] * cs * 0.5 * cl((u - cal.fin) / SORTIE) }
  }
  // traînée : le trajet déjà parcouru, plus vif près de la balle
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = TRAJET; c.lineWidth = Math.max(2, cs * 0.07); c.beginPath(); c.moveTo(X(P[0]), Y(P[0]));
  for (let i = 1; i <= Math.min(seg, P.length - 1); i++) c.lineTo(X(P[i]), Y(P[i]));
  if (u >= ELAN && seg < cal.seg.length) c.lineTo(bx, by);
  c.stroke(); c.restore();
  // trampolines du trajet : apparaissent juste avant d'être touchés, plient au rebond
  for (let i = 1; i < P.length - 1; i++) {
    const ta = cal.arrivees[i], k = cle(cal.pts[i][0], cal.pts[i][1]), m = g.miroirs[k];
    if (u < ta - AVANCE) continue;
    const ech = reduit ? 1 : ressort((u - (ta - AVANCE)) / AVANCE), apres = u - ta;
    const pli = apres >= 0 && apres < PLI ? Math.sin(Math.PI * apres / PLI) : 0;
    trampoline(c, X(P[i]), Y(P[i]), cs, m, { echelle: ech, pli: reduit ? 0 : pli, eclat: apres >= 0 && apres < PLI });
    if (!reduit) onde(c, X(P[i]), Y(P[i]), cs, apres / ONDE);
  }
  // les leurres, à la fin, un par un, atténués
  cal.leurres.forEach((k, j) => {
    const a = reduit ? 1 : cl((u - cal.debutLeurres - j * cal.pas) / FONDU); if (a <= 0) return;
    const [r, col] = k.split(',').map(Number); trampoline(c, cx(G, col + 1), cy(G, r + 1), cs, g.miroirs[k], { alpha: 0.5 * a, echelle: reduit ? 1 : 0.85 + 0.15 * a });
  });
  // la case touchée, puis ✓ et ✕ quand la balle est sortie
  const fini = u >= cal.fin;
  if (rev) {
    const [ar, ac] = caseBord(rev, g.n), [sr, sc] = caseBord(g.sortie, g.n);
    if (!fini) { c.fillStyle = 'rgba(232,241,251,.18)'; c.beginPath(); c.arc(cx(G, ac), cy(G, ar), cs * 0.3, 0, 7); c.fill() }
    else {
      marque(c, cx(G, sc), cy(G, sr), cs, true, 0, cl((u - cal.fin) / 0.15));
      if (!rev.ok) { const v = u - cal.fin; marque(c, cx(G, ac), cy(G, ar), cs, false, v < 0.35 && !reduit ? Math.sin(v * 60) * 4 : 0) }
    }
  }
  // la balle (s'efface en sortant)
  balle(c, bx, by, cs * 0.21, ecrase, u < cal.fin ? 1 : 1 - cl((u - cal.fin) / SORTIE), dir);
  return { fini, leurresFinis: u >= cal.total };
}

// ---------- Survie : passage de niveau (26/12/2026) ----------
// Durée totale ; k : temps (s) depuis le début. Rend { echelle, croise, bandeau (0 → 1 → 0), croissance (0 → 1) }.
export const MONTEE = { rebond: 0.5, bandeau: 1.6, croissance: 0.5 };
export function montee(k, changeTaille) {
  const e = k < MONTEE.rebond ? 1 + 0.07 * Math.sin(Math.PI * 2 * k / MONTEE.rebond) * (1 - k / MONTEE.rebond) : 1;
  const croise = k < 0.3 ? lisse(k / 0.3) : k < 1.4 ? 1 : 1 - lisse((k - 1.4) / 0.4);
  const b = k < 0.25 ? lisse(k / 0.25) : k < MONTEE.bandeau - 0.25 ? 1 : 1 - lisse((k - MONTEE.bandeau + 0.25) / 0.25);
  const croissance = changeTaille ? lisse((k - 0.6) / MONTEE.croissance) : 1;
  return { echelle: e, croise, bandeau: Math.max(0, b), croissance, fini: k >= MONTEE.bandeau + 0.2 };
}
export function bandeauNiveau(c, l, titre, sous, b, police = 'Fredoka') {
  if (b <= 0) return;
  c.save(); c.globalAlpha = b; const y = 70 + (1 - b) * -40;
  c.font = `700 22px ${police}, system-ui, sans-serif`; const w = Math.max(c.measureText(titre).width, 160) + 48;
  c.fillStyle = 'rgba(31,111,176,.95)'; rond(c, l / 2 - w / 2, y, w, 62, 20); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(titre, l / 2, y + 22);
  c.font = `500 14px ${police}, system-ui, sans-serif`; c.fillStyle = '#d6e8ff'; c.fillText(sous, l / 2, y + 44);
  c.restore();
}
// Progression vers le niveau suivant : ●●○ (petites balles sous la consigne).
export function progression(c, x, y, faites, total = 3, r = 5) {
  for (let i = 0; i < total; i++) vie(c, x + (i - (total - 1) / 2) * (r * 2.8), y, r, i < faites);
}

// ---------- Survie : perte de vie (26/12/2026) ----------
// Le trampoline cède (retenu par Ryukro, 26/12/2026) : voile, bord rouge et secousse (perte grave, REGLES.md §8) ;
// la balle arrive sur un trampoline qui casse en deux, passe à travers et tombe ; puis les 3 vies grandissent au centre et la perdue s'éteint.
// Tout se passe dans la zone de jeu : le bandeau du cadre ne change pas. Écartés : chute et dégonflage, ballon qui se vide, filet du cirque.
export const PERTE = 2.6, CASSE = 1.1;   // s : durée totale ; fin de la casse du trampoline
export function perte(c, l, h, k, viesAvant, total = 3, reduit = false) {
  if (k >= PERTE) return;
  const v = Math.min(lisse(k / 0.25), 1 - lisse((k - (PERTE - 0.3)) / 0.3));
  c.save(); c.fillStyle = `rgba(6,10,20,${0.55 * v})`; c.fillRect(0, 0, l, h);
  const bord = c.createRadialGradient(l / 2, h / 2, Math.min(l, h) * 0.35, l / 2, h / 2, Math.max(l, h) * 0.75);
  bord.addColorStop(0, 'rgba(255,90,80,0)'); bord.addColorStop(1, `rgba(255,90,80,${0.45 * v * (k < 0.6 ? 1 : 0.5)})`);
  c.fillStyle = bord; c.fillRect(0, 0, l, h); c.restore();
  if (k < CASSE && !reduit) return trampolineCede(c, l, h, k);
  const r = Math.min(30, l * 0.07), y0 = h * 0.42, ecart = r * 3, perdue = viesAvant - 1, u = k - CASSE - 0.3;
  for (let i = 0; i < total; i++) {
    const x = l / 2 + (i - (total - 1) / 2) * ecart, rr = r * (0.4 + 0.6 * v);
    if (i !== perdue) { vie(c, x, y0, rr, i < perdue); continue }   // encore là, ou déjà perdue
    const f = reduit ? 1 : cl(u / 0.35);                              // la vie s'éteint : petit gonflement, puis contour vide
    vie(c, x, y0, rr * (1 + 0.25 * Math.sin(Math.PI * f)), f < 0.5);
  }
}
// La casse (0 → 1,1 s) : la balle arrive, la barre plie, casse en deux moitiés qui tombent en tournant, la balle passe à travers et tombe.
function trampolineCede(c, l, h, k) {
  const cs = Math.min(l, h) * 0.3, x = l / 2, y = h * 0.45, a = cs * 0.3, choc = 0.35;
  if (k < choc) { trampoline(c, x, y, cs, '\\', { pli: k > choc - 0.1 ? (k - choc + 0.1) * 10 : 0 }); balle(c, x - cs * 1.4 * (1 - k / choc), y, cs * 0.21); return }
  const f = k - choc, g = h * 2.2;
  c.save(); c.lineCap = 'round'; c.strokeStyle = OR; c.lineWidth = cs * 0.13;
  for (const s of [-1, 1]) {
    const px = x + s * a * 0.5 + s * f * cs * 0.4, py = y + s * a * 0.5 + 0.3 * g * f * f;
    c.save(); c.translate(px, py); c.rotate(s * f * 5); c.globalAlpha = 1 - cl((f - 0.5) / 0.25);
    c.beginPath(); c.moveTo(-a * 0.5, -a * 0.5); c.lineTo(a * 0.5, a * 0.5); c.stroke(); c.restore();
  }
  c.restore();
  onde(c, x, y, cs, f / 0.35);
  balle(c, x, y + 0.5 * g * f * f, cs * 0.21, f < 0.08 ? 0.75 : 1, 1 - cl((f - 0.55) / 0.2));
}
// Secousse de la zone de jeu au début de la perte (px, à appliquer en translation).
export const secousse = (k, reduit = false) => reduit || k > 0.35 ? 0 : Math.sin(k * 70) * 6 * (1 - k / 0.35);

// ---------- Survie : niveau 20 franchi ----------
export function confettis(c, l, h, k, graine = 7) {
  let a = graine; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const couleurs = ['#f08cff', OR, '#5fc4ff', '#ff7a8a', '#5fe0a0'];
  for (let i = 0; i < 90; i++) {
    const x0 = rnd() * l, v = 120 + rnd() * 160, tour = rnd() * 6, y = -20 + v * k + 60 * k * k, x = x0 + Math.sin(k * 3 + tour) * 18;
    if (y > h + 20) continue;
    c.save(); c.translate(x, y); c.rotate(k * 5 + tour); c.fillStyle = couleurs[i % 5]; c.fillRect(-4, -2, 8, 4); c.restore();
  }
}

// ---------- Vignette de la tuile du hub (REGLES.md §1) : piste 3 × 3, la balle entre, rebondit sur deux trampolines et sort ----------
export const VIGNETTE = { n: 3, miroirs: { '2,0': '\\', '2,2': '/' }, entree: { cote: 'T', i: 0 } };
export function vignette(c, l, h, t, cache) {
  cache.ci ??= preparerCirque(); cache.tr ??= trajet(VIGNETTE.n, VIGNETTE.miroirs, VIGNETTE.entree);
  const pts = cache.tr.pts, seg = pts.slice(1).map((p, i) => Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1])), total = seg.reduce((a, b) => a + b, 0);
  peindreCirque(c, l, h, t, 1 / 30, cache.ci, false);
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
  for (const key in VIGNETTE.miroirs) { const [r, col] = key.split(',').map(Number); trampoline(c, X(col), Y(r), cs, VIGNETTE.miroirs[key], { eclat: touche >= 0 && pts[touche][0] === r && pts[touche][1] === col && u < 2 }) }
  if (u < 2) balle(c, x, y, cs * 0.24);
  else marque(c, X(pts[pts.length - 1][1]), Y(pts[pts.length - 1][0]) + cs * 0.45, cs, true);
}

export { trajet, cle, longueur };
