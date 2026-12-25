// Confettis : dessin (Canvas 2D, pixels CSS). Sert à la maquette, puis tel quel dans jeu.js. Aucune règle du jeu ici.
// Repère d'une feuille : g × g cases de côté 1, x vers la droite, y vers le bas ; une case est [ligne, colonne].
// Un pli : { n: [nx, ny] (unitaire), d } ; le rabat est le côté où n·p > d, il se replie par-dessus le reste.

export const VIE = 'M3 3h18v2h-1.500v13l-3 3-3-3-1.500 1.500L10.500 18l-3 3-3-3V5H3z';   // fanion de papier découpé (carré de 24)
export const COUL = { face: '#ff5fb4', dos: '#ffc2e4', bord: '#a31566', trou: '#1b1030', ok: '#5fe0a0', err: '#ff7a6b', clair: '#fff4fb' };
const TONS = ['#ff5fb4', '#ffc93c', '#3fd0c9', '#ff8a3c', '#9b7bff', '#8ddc5a'];
const RT = Math.SQRT1_2;

// ---------- Géométrie du pliage ----------
const appl = (M, [x, y]) => [M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]];
const comp = (A, B) => [A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2],
  A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5]];
// rabat à l'avancement t (0 à plat, 0,5 debout, 1 replié) : écrasement le long de la normale, puis reflet
function rabattre({ n: [a, b], d }, t) { const k = Math.cos(Math.PI * t) - 1; return [1 + k * a * a, k * a * b, -k * d * a, k * a * b, 1 + k * b * b, -k * d * b] }
function couper(o, M, { n, d }, signe) {
  const r = [], h = o.map(p => { const [x, y] = appl(M, p); return signe * (n[0] * x + n[1] * y - d) });
  o.forEach((p, i) => { const j = (i + 1) % o.length, q = o[j];
    if (h[i] >= -1e-9) r.push(p);
    if ((h[i] > 1e-9 && h[j] < -1e-9) || (h[i] < -1e-9 && h[j] > 1e-9)) { const u = h[i] / (h[i] - h[j]); r.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]) } });
  return r;
}
const aire = o => Math.abs(o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) / 2;
function plier(L, pli, t) {
  const reste = [], rabat = [], R = rabattre(pli, t);
  for (const { o, M, dos } of L) {
    const a = couper(o, M, pli, -1), b = couper(o, M, pli, 1);
    if (aire(a) > 1e-6) reste.push({ o: a, M, dos });
    if (aire(b) > 1e-6) rabat.push({ o: b, M: comp(R, M), dos: t > 0.5 ? !dos : dos, leve: true });
  }
  return [...reste, ...(t > 0.5 ? rabat.reverse() : rabat)];
}
// Couches de papier, de bas en haut, après k plis (k peut être fractionnaire : pli en cours)
export function couches(g, plis, k) {
  let L = [{ o: [[0, 0], [g, 0], [g, g], [0, g]], M: [1, 0, 0, 0, 1, 0], dos: false }];
  for (let i = 0; i < plis.length && k > i; i++) L = plier(L, plis[i], Math.min(1, k - i));
  return L;
}
function dedans([x, y], o) { let r = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > y) !== (o[j][1] > y) && x < (o[j][0] - o[i][0]) * (y - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) r = !r;
  return r }

// ---------- Feuille ----------
// f : { x, y, s (côté d'une case), g, plis, k (plis faits), trous [[ligne, colonne]] (sur la feuille dépliée), soie (papier translucide) }
export function feuille(c, { x, y, s, g, plis = [], k = 0, trous = [], soie = false }) {
  c.save(); c.translate(x, y); c.lineJoin = 'round';
  for (const { o, M, dos, leve } of couches(g, plis, k)) {
    c.beginPath();
    const tracer = pts => { pts.forEach((p, i) => { const [a, b] = appl(M, p); i ? c.lineTo(a * s, b * s) : c.moveTo(a * s, b * s) }); c.closePath() };
    tracer(o);
    for (const [r, q] of trous) if (dedans([q + 0.5, r + 0.5], o)) tracer(Array.from({ length: 22 }, (_, i) => [q + 0.5 + 0.27 * Math.cos(i * Math.PI / 11), r + 0.5 + 0.27 * Math.sin(i * Math.PI / 11)]));
    c.save();
    if (soie) c.globalAlpha = 0.62;
    c.shadowColor = 'rgba(10,2,25,.45)'; c.shadowBlur = leve ? s * 0.22 : s * 0.3; c.shadowOffsetY = s * 0.06;
    c.fillStyle = dos ? COUL.dos : COUL.face; c.fill('evenodd');
    c.restore();
    c.strokeStyle = COUL.bord; c.lineWidth = Math.max(0.8, s * 0.025); c.stroke();
  }
  c.restore();
}
// Contour de la feuille d'origine, en pointillés (repère pendant le pliage)
export function contour(c, x, y, cote) { c.save(); c.setLineDash([5, 5]); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; c.strokeRect(x, y, cote, cote); c.restore() }

const rond = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7) };
// État d'une case de la feuille réponse : 'vide', 'coche', 'juste', 'faux', 'oublie' ; tous distincts par la forme
export function etatCase(c, etat, x, y, s, t = 0) {
  c.save(); c.lineCap = 'round';
  const r = s * 0.27;
  if (etat === 'vide') { rond(c, x, y, Math.max(2, s * 0.055)); c.fillStyle = 'rgba(90,10,60,.55)'; c.fill() }
  else if (etat === 'coche') { rond(c, x, y, r); c.fillStyle = COUL.trou; c.fill(); c.strokeStyle = COUL.clair; c.lineWidth = s * 0.055; c.stroke() }
  else if (etat === 'juste') { rond(c, x, y, r); c.fillStyle = COUL.trou; c.fill(); c.strokeStyle = COUL.ok; c.lineWidth = s * 0.07; c.stroke();
    c.beginPath(); c.moveTo(x - r * 0.45, y); c.lineTo(x - r * 0.1, y + r * 0.38); c.lineTo(x + r * 0.5, y - r * 0.35); c.stroke() }
  else if (etat === 'faux') { const q = r * 0.75; c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q);
    c.strokeStyle = COUL.clair; c.lineWidth = s * 0.17; c.stroke(); c.strokeStyle = '#b3201a'; c.lineWidth = s * 0.09; c.stroke() }
  else if (etat === 'oublie') { rond(c, x, y, r); c.fillStyle = COUL.trou; c.fill(); c.setLineDash([s * 0.12, s * 0.1]); c.lineCap = 'butt';
    rond(c, x, y, r * (1.25 + 0.12 * Math.sin(t * 9))); c.strokeStyle = COUL.clair; c.lineWidth = s * 0.075; c.stroke() }
  c.restore();
}
// Feuille réponse dépliée ; etats : Map « ligne,colonne » → état
export function reponse(c, { x, y, s, g }, etats, t = 0) {
  feuille(c, { x, y, s, g });
  for (let r = 0; r < g; r++) for (let q = 0; q < g; q++) etatCase(c, etats.get(r + ',' + q) || 'vide', x + (q + 0.5) * s, y + (r + 0.5) * s, s, t);
}

// ---------- Pince et confettis ----------
// Emporte-pièce, u de 0 à 1 : descend, perce à 0,5, remonte
export function pince(c, x, y, s, u) {
  const h = Math.abs(u - 0.5) * 2 * s * 1.1;
  c.save(); c.translate(x, y - h); c.globalAlpha = Math.min(1, 6 * Math.min(u, 1 - u));
  c.fillStyle = '#c9d2e4'; c.fillRect(-s * 0.2, -s * 0.75, s * 0.4, s * 0.75);
  c.fillStyle = '#7f8ba6'; c.fillRect(-s * 0.27, -s * 0.1, s * 0.54, s * 0.1);
  c.fillStyle = '#2b3350'; c.beginPath(); c.roundRect(-s * 0.36, -s * 1.25, s * 0.72, s * 0.52, s * 0.14); c.fill();
  c.restore();
}
// Bouffée de confettis, t en secondes depuis le coup (environ 1 s)
export function confettis(c, x, y, s, t, n = 12) {
  if (t < 0 || t > 1.1) return;
  c.save(); c.globalAlpha = Math.min(1, (1.1 - t) * 2.5);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, v = s * (1.3 + (i * 7 % 5) * 0.35), px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t - s * 1.2 * t + s * 3 * t * t;
    c.fillStyle = TONS[i % 6]; c.beginPath(); c.ellipse(px, py, s * 0.1, Math.max(0.5, s * 0.1 * Math.abs(Math.cos(t * 9 + i))), a, 0, 7); c.fill();
  }
  c.restore();
}

// ---------- Décor ----------
function fanion(c, x, y, w, ton, k) {   // papel picado : bord en pointes, découpes
  const h = w * 0.95; c.save(); c.translate(x, y); c.fillStyle = ton; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.82);
  for (let i = 4; i > 0; i--) { c.lineTo((i - 0.5) * w / 4, h); c.lineTo((i - 1) * w / 4, h * 0.82) }
  c.closePath();
  const trou = (a, b, r) => { c.moveTo(a + r, b); c.arc(a, b, r, 0, 7, true) }, m = w / 2, v = h * 0.42;
  trou(m, v, w * 0.08);
  for (let i = 0; i < 6; i++) trou(m + Math.cos(i * Math.PI / 3 + k) * w * 0.21, v + Math.sin(i * Math.PI / 3 + k) * w * 0.21, w * 0.055);
  for (const i of [0.13, 0.87]) for (const j of [0.14, 0.7]) trou(w * i, h * j, w * 0.045);
  c.fill('evenodd'); c.restore();
}
export function guirlande(c, l, y, w, t = 0, dec = 0) {
  const n = Math.ceil(l / (w * 1.12)) + 1, fil = x => y + Math.sin(Math.PI * Math.min(1, Math.max(0, x / l))) * w * 0.35;
  c.strokeStyle = 'rgba(255,240,220,.6)'; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= l; x += 8) c.lineTo(x, fil(x)); c.stroke();
  for (let i = 0; i < n; i++) { const x = i * w * 1.12 - w * 0.4; c.save(); c.translate(x, fil(x + w / 2)); c.transform(1, 0, Math.sin(t * 1.3 + i * 0.8) * 0.07, 1, 0, 0); fanion(c, 0, 0, w, TONS[(i + dec) % 6], i); c.restore() }
}
// Rue en fête, au crépuscule. sobre : zone de jeu (une seule guirlande, estompée)
export function fond(c, l, h, t = 0, sobre = true) {
  const g = c.createLinearGradient(0, 0, 0, h);
  (sobre ? ['#1c1238', '#2a1845', '#351c44'] : ['#241650', '#7a2b68', '#e2734f']).forEach((k, i) => g.addColorStop(i / 2, k));
  c.fillStyle = g; c.fillRect(0, 0, l, h);
  if (sobre) return;
  // façades et lampions
  for (let i = 0; i < 6; i++) { const w = l / 5, x = i * w - w * 0.4, H = h * (0.3 + (i * 37 % 10) / 55); c.fillStyle = i % 2 ? '#3a1a4a' : '#2d1540'; c.fillRect(x, h - H, w + 1, H);
    for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 3 ? '#ffcf6b' : '#5a2f5c'; c.fillRect(x + w * 0.3, h - H + w * (0.3 + j * 0.62), w * 0.36, w * 0.36) } }
  const w = Math.min(64, l / 5);
  guirlande(c, l, h * 0.05, w, t); guirlande(c, l, h * 0.05 + w * 1.55, w, t + 2, 3);
  for (let i = 0; i < 22; i++) { const v = 14 + i % 5 * 5, y = (i * 97 + t * v) % (h + 20) - 10, x = (i * 61.7 + Math.sin(t + i) * 14) % l; c.fillStyle = TONS[i % 6]; c.beginPath(); c.ellipse(x, y, 3.4, Math.max(0.6, 3.4 * Math.abs(Math.cos(t * 2 + i))), i, 0, 7); c.fill() }
}

// ---------- Scènes (tutoriel, vignette) ----------
export const V = (d, sens = 1) => ({ n: [sens, 0], d: sens * d }), H = (d, sens = 1) => ({ n: [0, sens], d: sens * d }), X = (d, sens = 1) => ({ n: [sens * RT, sens * RT], d: sens * d * RT });
const adoucir = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u) };
// Vignette du hub (102 × 84) : pli, coup de pince, dépliage ; boucle de 3,6 s
export function vignette(c, l, h, t) {
  const u = t % 3.6, s = h * 0.72 / 4, x = (l - 4 * s) / 2, y = (h - 4 * s) / 2 + 2, perce = u > 1.35;
  fond(c, l, h);
  feuille(c, { x, y, s, g: 4, plis: [V(2)], k: adoucir((u - 0.2) / 0.6) - adoucir((u - 1.9) / 0.6), trous: perce ? [[1, 1], [1, 2]] : [] });
  if (u > 1 && u < 1.7) pince(c, x + 1.5 * s, y + 1.5 * s, s, (u - 1) / 0.7);
  confettis(c, x + 1.5 * s, y + 1.5 * s, s, u - 1.35);
}
// Illustration k (0 à 2) du tutoriel, boucle de 5 s
export function tutoriel(c, l, h, k, t) {
  const u = t % 5, s = Math.min(l, h) * 0.74 / 4, x = (l - 4 * s) / 2, y = (h - 4 * s) / 2, f = { x, y, s, g: 4 };
  if (k === 0) {
    contour(c, x, y, 4 * s);
    feuille(c, { ...f, plis: [V(2)], k: adoucir((u - 0.4) / 0.9), trous: u > 2.05 ? [[1, 0], [1, 3]] : [] });
    if (u > 1.6 && u < 2.5) pince(c, x + 0.5 * s, y + 1.5 * s, s, (u - 1.6) / 0.9);
    confettis(c, x + 0.5 * s, y + 1.5 * s, s, u - 2.05);
  } else if (k === 1) {
    const e = new Map(); if (u > 1) e.set('1,0', 'coche'); if (u > 2.2) e.set('1,3', 'coche');
    reponse(c, f, e);
    for (const [d, q] of [[1, 0], [2.2, 3]]) if (u > d - 0.3 && u < d + 0.4) { rond(c, x + (q + 0.5) * s, y + 1.5 * s, s * (0.35 + 0.3 * Math.max(0, u - d))); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke() }
  } else {
    // pli décentré : un coup dans la partie simple ne fait qu'un trou
    feuille(c, { ...f, plis: [V(3)], k: 1 - adoucir((u - 1.4) / 0.9), trous: [[1, 2], [1, 3], [2, 0]] });
  }
}

// ---------- Scène de partie (maquette et jeu) ----------
export const PLI = 0.8, PAUSE = 0.2, COUP = 0.7, DEPLI = 0.55;   // s
export const dureeMontre = F => F.plis.length * (PLI + PAUSE) + F.coups.length * COUP + 0.6;
export const dureeDepli = F => F.plis.length * DEPLI;
export function miseEnPage(l, h, g) {
  const cote = Math.min(l - 24, 340, h - 200), L = Math.min(340, l - 24);
  return { x: (l - cote) / 2, y: 112 + Math.max(0, (h - 200 - cote) / 2), cote, s: cote / g, bouton: { x: (l - L) / 2, y: h - 66, l: L, h: 54, texte: 'Valider' } };
}
// E : { F, phase 'montre' | 'jeu' | 'corrige', u (s depuis le début de la phase), t (horloge), coches, juste, efface, soie, police, repere }
export function scene(c, l, h, E) {
  const { F, phase, u, t, soie, police = 'Fredoka, system-ui, sans-serif' } = E, { x, y, s, cote } = miseEnPage(l, h, F.g);
  const np = F.plis.length, pas = PLI + PAUSE, tp = np * pas, fin = dureeMontre(F), tous = F.parCoup.flat();
  fond(c, l, h);
  const texte = (m, yy, taille = 17, coul = '#fff4fb') => { c.fillStyle = coul; c.font = `600 ${taille}px ${police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m, l / 2, yy) };
  // bande des étapes
  if (phase === 'corrige') texte(E.juste ? '✓ Juste !' : '✕ Raté', 48, 26, E.juste ? COUL.ok : '#ff9a8d');
  else if (E.efface && phase === 'jeu') texte('Les plis se sont effacés…', 48);
  else {
    const n = np + 1, w = Math.min(62, (l - 24 - (n - 1) * 12) / n), x0 = (l - n * w - (n - 1) * 12) / 2;
    for (let i = 0; i < n; i++) {
      const perce = i === np; if (phase !== 'jeu' && u <= (perce ? fin - 0.5 : (i + 1) * pas - 0.1)) continue;
      const X = x0 + i * (w + 12); contour(c, X, 14, w); feuille(c, { x: X, y: 14, s: w / F.g, g: F.g, plis: F.plis, k: perce ? np : i + 1, trous: perce ? tous : [], soie });
    }
  }
  if (E.repere) texte(E.repere, 95, 13, '#d9c3e6');
  const f = { x, y, s, g: F.g };
  if (phase === 'montre') {
    const i = Math.min(np - 1, Math.max(0, Math.floor(u / pas))), k = u < 0 ? 0 : i + adoucir((u - i * pas) / PLI), perces = F.coups.filter((_, j) => u > tp + (j + 0.5) * COUP).length;
    contour(c, x, y, cote); feuille(c, { ...f, plis: F.plis, k, trous: F.parCoup.slice(0, perces).flat(), soie });
    F.coups.forEach(([r, q], j) => { const v = (u - tp) / COUP - j, X = x + (q + 0.5) * s, Y = y + (r + 0.5) * s; confettis(c, X, Y, s, (v - 0.5) * COUP); if (v > 0 && v < 1) pince(c, X, Y, s, v) });
    texte('Regarde…', y + cote + 22, 16);
  } else if (phase === 'jeu') { reponse(c, f, new Map([...E.coches].map(k => [k, 'coche']))); texte('Où seront les trous ?', y + cote + 22, 16) }
  else {
    const v = u / DEPLI, k = v >= np ? 0 : np - Math.floor(v) - adoucir(v % 1);
    if (k > 0) feuille(c, { ...f, plis: F.plis, k, trous: tous, soie });
    else {
      const e = new Map(); F.trous.forEach(q => e.set(q, E.coches.has(q) ? 'juste' : 'oublie')); E.coches.forEach(q => F.trous.has(q) || e.set(q, 'faux')); reponse(c, f, e, t);
      if (E.juste) tous.forEach(([r, q]) => confettis(c, x + (q + 0.5) * s, y + (r + 0.5) * s, s, u - dureeDepli(F)));
    }
  }
}
