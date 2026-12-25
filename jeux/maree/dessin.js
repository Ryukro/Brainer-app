// Marée : le rendu du jeu (Canvas 2D), partagé par la maquette et le jeu (REGLES.md §9, « Créer un jeu »).
// Les objets sont dans objets.js. Aucune règle ici : le hasard et le score iront dans coeur.js.
import { imageTeintee, DEMI } from './objets.js';
export { CATEGORIES, PAR_CATEGORIE, OBJETS, preparer } from './objets.js';

export const HAUT = 44;          // bande de mer au repos, en haut de la zone : le compteur s'y lit
export const DUREE_VAGUE = 2;    // secondes : 1 s de montée, 1 s de descente ; le chrono est gelé
const TAU = Math.PI * 2, borne = x => Math.max(0, Math.min(1, x)), doux = x => { x = borne(x); return x * x * (3 - 2 * x) };
const P = s => new Path2D(s);

// ---------- Matières : tuiles qui se répètent sans raccord, calculées une fois ----------
const V = 256;
let mat = null;
function matieres() {
  if (mat) return mat;
  const h = (x, y, g) => { const s = Math.sin(x * 127.1 + y * 311.7 + g * 74.7) * 43758.5453; return s - Math.floor(s) };
  const bruit = (x, y, p, g) => { const X = x * p / V, Y = y * p / V, i = Math.floor(X), j = Math.floor(Y), a = doux(X - i), b = doux(Y - j), q = (m, n) => h((m + p) % p, (n + p) % p, g); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b };
  const tuile = f => { const k = document.createElement('canvas'); k.width = k.height = V; const x = k.getContext('2d'), im = x.createImageData(V, V); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const [v, a] = f(i, j), o = (j * V + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = a } x.putImageData(im, 0, 0); return x.createPattern(k, 'repeat') };
  // cellules : distance à la paroi entre deux bulles, pour la dentelle d'écume
  const paroi = (x, y, n, g) => { const X = x * n / V, Y = y * n / V, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const m = (i + q + n) % n, o = (j + r + n) % n, d = Math.hypot(i + q + h(m, o, g) - X, j + r + h(m, o, g + 1) - Y); if (d < a) { b = a; a = d } else if (d < b) b = d } return b - a };
  const ht = (x, y) => bruit((x + V) % V, (y + V) % V, 128, 1) + bruit((x + V) % V, (y + V) % V, 64, 2) * 0.8;
  return mat = {
    sable: tuile((x, y) => { const g = (ht(x + 1, y + 1) - ht(x - 1, y - 1)) * 60, e = h(x, y, 5); return e > 0.996 ? [255, 90] : e < 0.004 ? [40, 110] : [g > 0 ? 0 : 255, Math.min(80, Math.abs(g) * 1.1)] }),
    dune: tuile((x, y) => { const v = bruit(x, y, 4, 7) * 0.6 + bruit(x, y, 9, 8) * 0.4 - 0.5; return [v > 0 ? 255 : 0, Math.min(255, Math.abs(v) * 150)] }),
    dentelle: tuile((x, y) => { const X = x + 26 * (bruit(x, y, 8, 11) - 0.5) + 15 * (bruit(x, y, 26, 31) - 0.5), Y = y + 26 * (bruit(x, y, 8, 12) - 0.5) + 15 * (bruit(x, y, 26, 32) - 0.5), W = q => ((q % V) + V) % V, a = paroi(W(X), W(Y), 9, 13), b = paroi(W(X), W(Y), 22, 15), e = 0.35 + 0.95 * bruit(x, y, 6, 17); return [255, 255 * borne(Math.max(1 - a / (0.17 * e), (1 - b / (0.2 * e)) * 0.62))] }),
    mousse: tuile((x, y) => { const a = paroi(x, y, 34, 21), n = bruit(x, y, 20, 23) * 0.6 + bruit(x, y, 60, 24) * 0.4; return [215 + 40 * n, 255 * borne(0.35 + n * 1.1 - a * 0.7)] })
  };
}
const remplir = (c, m, e = 0.5, dx = 0, dy = 0) => { m.setTransform(new DOMMatrix([e, 0, 0, e, dx, dy])); c.fillStyle = m; c.fill() };

// ---------- Les filtres : une teinte pour le sable (haut → bas), une autre pour tous les objets ----------
// Le jeu en tire un au hasard par plage. La mer et les signes ne sont pas teintés.
export const FILTRES = [
  { nom: 'Couchant', haut: '#ffdcb4', bas: '#efae98', objets: '#8fb4f2' }, { nom: 'Lagon', haut: '#c4eee6', bas: '#92cad4', objets: '#ffa98a' }, { nom: 'Sépia', haut: '#f4e0bc', bas: '#d3b488', objets: '#9fcf86' },
  { nom: 'Aube', haut: '#ffdce0', bas: '#d8b6de', objets: '#74cfc4' }, { nom: 'Nuit claire', haut: '#bccdf0', bas: '#8a9ed2', objets: '#ffd676' }
];
export const GRIS = { nom: 'Gris d’origine' };   // sans teinte, pour la maquette
function filtrer(c, l, h, f) {
  if (!f?.haut) return;
  c.save(); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, f.haut); g.addColorStop(1, f.bas);
  c.fillStyle = g; c.globalCompositeOperation = 'multiply'; c.fillRect(0, 0, l, h); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.35; c.fillRect(0, 0, l, h); c.restore();
}

// ---------- Le sable ----------
// humide : de 0 (sec) à 1 (la vague vient de passer) ; le sable fonce et garde des filets d'écume.
function sable(c, l, h, humide, t) {
  const m = matieres(); c.fillStyle = '#d6cfc3'; c.fillRect(0, 0, l, h);
  c.beginPath(); c.rect(0, 0, l, h); remplir(c, m.dune, 1.7); remplir(c, m.sable, 0.5);
  if (humide > 0) { c.fillStyle = `rgba(58,50,44,${0.3 * humide})`; c.fillRect(0, 0, l, h); c.save(); c.globalAlpha = 0.26 * humide * humide; c.beginPath(); c.rect(0, 0, l, h); remplir(c, m.dentelle, 0.9, 20, 8); c.restore() }
  const g = c.createLinearGradient(0, 0, 0, HAUT * 2.2); g.addColorStop(0, 'rgba(52,44,38,.5)'); g.addColorStop(0.55, 'rgba(52,44,38,.32)'); g.addColorStop(1, 'rgba(52,44,38,0)'); c.fillStyle = g; c.fillRect(0, 0, l, HAUT * 2.2);
}

// ---------- La mer : 3 fronts ----------
// Un front : une nappe d'eau du haut de la zone jusqu'à son bord, irrégulier et frangé d'écume.
const FRONTS = [{ eau: [0.16, 0.34], loin: 120, ecume: 0.7 }, { eau: [0.4, 0.72], loin: 100, ecume: 0.85 }, { eau: [0.86, 1], loin: 46, ecume: 1 }];
function bord(x, n, t, amp) { return amp * (15 * Math.sin(x / 74 + n * 2.3 + t * 0.5) + 8 * Math.sin(x / 29 - n * 1.7 + t * 0.8) + 3.5 * Math.sin(x / 12.5 + n * 5 - t) + 1.6 * Math.sin(x / 5.3 + n * 3)) }
function rive(c, l, y, n, t, amp, retrait = 0, debut = true) {   // le tracé du bord, de gauche à droite, éventuellement en retrait vers la mer
  const q = []; for (let x = -6; x <= l + 6; x += 4) q.push([x, y + bord(x, n, t, amp) - retrait * (0.75 + 0.25 * Math.sin(x / 17 + n * 4) + 0.18 * Math.sin(x / 7.1))]);
  q.forEach((p, i) => i || !debut ? c.lineTo(...p) : c.moveTo(...p)); return q;
}
function front(c, l, y, n, t, amp, glisse) {
  const m = matieres(), F = FRONTS[n];
  if (y < -60) return;
  c.lineJoin = 'round'; c.beginPath(); rive(c, l, y + 3, n, t, amp); c.strokeStyle = 'rgba(40,32,28,.3)'; c.lineWidth = 7; c.stroke();   // ombre du bord sur le sable
  const nappe = () => { c.beginPath(); rive(c, l, y, n, t, amp); c.lineTo(l + 6, -40); c.lineTo(-6, -40); c.closePath() };
  const g = c.createLinearGradient(0, y + 24, 0, y - F.loin * 3), teinte = (r, a) => `rgba(${r},${a})`;
  g.addColorStop(0, teinte('168,196,192', F.eau[0])); g.addColorStop(0.16, teinte('74,128,136', (F.eau[0] + F.eau[1]) / 2)); g.addColorStop(0.34, teinte('112,164,166', F.eau[1])); g.addColorStop(0.55, teinte('62,116,128', F.eau[1])); g.addColorStop(1, teinte('36,84,100', F.eau[1]));
  nappe(); c.fillStyle = g; c.fill();
  c.save(); c.globalAlpha = 0.08; remplir(c, m.dentelle, 1.9, 13 * n + t * 6, glisse * 0.8); c.restore();   // reflets de l'eau
  // la dentelle d'écume : bandes emboîtées, de plus en plus denses vers le bord
  for (const [d, a] of [[150, 0.22], [96, 0.3], [56, 0.42], [28, 0.6]]) { const q = d * Math.min(1, amp + 0.15);
    c.beginPath(); rive(c, l, y, n, t, amp); const r = []; for (let x = l + 6; x >= -6; x -= 6) r.push([x, y + bord(x, n, t, amp) - q * (0.8 + 0.3 * Math.sin(x / 23 + n * 2 + d))]); r.forEach(p => c.lineTo(...p)); c.closePath();
    c.save(); c.globalAlpha = a * F.ecume; remplir(c, m.dentelle, 0.62, 40 * n, glisse); c.restore() }
  // le bourrelet de mousse
  const e = 5 + n * 3.5; c.save();
  for (const [w, a, dy] of [[e * 2.4, 0.5, -e * 0.9], [e * 1.5, 0.85, -e * 0.45]]) { c.beginPath(); rive(c, l, y + dy, n, t, amp); m.mousse.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, n * 30, glisse])); c.strokeStyle = m.mousse; c.globalAlpha = a; c.lineWidth = w; c.stroke() }
  c.globalAlpha = 0.95; c.beginPath(); rive(c, l, y, n, t, amp); c.strokeStyle = '#fbfdfc'; c.lineWidth = 1.8; c.stroke(); c.restore();
}
// Position des 3 fronts. k de 0 à 1 : montée jusqu'à 0,5 (le 3e front, opaque, cache tout), puis descente ; null : au repos.
function fronts(h, k, t, haut) {
  const repos = n => haut - 5 - n * 9 + Math.sin(t * 0.9 - n) * 2.5, fin = h + 46;
  if (k == null) return [0, 1, 2].map(repos);
  return [0, 1, 2].map(n => { const s = k * 2, y0 = repos(n), p = s < 1 ? doux((s - n * 0.13) / 0.7) : 1 - doux((s - 1 - (2 - n) * 0.1) / 0.8); return y0 + (fin + (2 - n) * 26 - y0) * p });
}
function mer(c, l, h, k, t, haut) {
  const amp = k == null ? 0.22 : 0.22 + 0.78 * Math.min(1, Math.sin(Math.min(1, k) * Math.PI) * 1.6);
  fronts(h, k, t, haut).forEach((y, n) => front(c, l, y, n, t * 0.7, amp, y * 0.9));
}

// ---------- La scène ----------
let teinte;   // celle des objets de la scène en cours
// objets(c, apres) dessine les objets et ajoute à `apres` ce qui se dessine par-dessus la mer (signes).
// vague : null, ou l'avancement de 0 à 1 ; avant 0,5 on voit la plage d'avant (objets), ensuite la nouvelle (suivants).
export function scene(c, l, h, t, { objets = () => {}, suivants, vague = null, humide = 0, filtre = FILTRES[0], haut = HAUT } = {}) {
  const apres = [], bas = vague != null && vague >= 0.5;
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  sable(c, l, h, bas ? 1 : humide, t);
  filtrer(c, l, h, filtre); teinte = filtre?.objets; (bas ? suivants : objets)(c, apres);
  if (haut > 0) mer(c, l, h, vague, t, haut);
  apres.forEach(f => f(c));
}
// Humidité du sable, s secondes après la fin de la vague.
export const sechage = s => borne(1 - s / 3.5);

// Dessine l'objet i centré en (x, y), dans une case de côté t. options : { a (angle), alpha }
export function objet(c, i, x, y, t, { a = 0, alpha = 1 } = {}) {
  const T = t * DEMI / 1.08; c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(a); c.drawImage(imageTeintee(i, teinte), -T / 2, -T / 2, T, T); c.restore();
}

// ---------- La disposition : n cases dans la plage ----------
export const MAX_CASE = 104;
// Les cases les plus grandes possibles (à égalité, plus de colonnes), dernière rangée centrée. Renvoie { cases: [{x, y}], lc, hc, taille }.
export function grille(n, l, h, { marge = 12, haut = HAUT + 6, bas = 10 } = {}) {
  const L = l - marge * 2, H = h - haut - bas; let best = null;
  for (let col = 1; col <= 6; col++) { const lig = Math.ceil(n / col), lc = Math.min(L / col, MAX_CASE), hc = Math.min(H / lig, MAX_CASE), s = Math.min(lc, hc); if (!best || s > best.s - 0.01) best = { col, lig, lc, hc, s } }
  const { col, lig, lc, hc, s } = best, oy = haut + (H - lig * hc) / 2;
  const cases = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / col), k = r === lig - 1 ? n - r * col : col; return { x: l / 2 + (i % col - (k - 1) / 2) * lc, y: oy + (r + 0.5) * hc } });
  return { cases, lc, hc, taille: Math.min(92, s * 0.98) };
}

// ---------- Signes : juste, erreur, déjà pris, jamais pris ----------
export function signe(c, x, y, r, type) {
  const ok = type !== 'erreur';
  c.save(); c.lineCap = c.lineJoin = 'round'; c.fillStyle = ok ? '#127443' : '#c8371f'; c.strokeStyle = '#fff'; c.lineWidth = r * 0.22;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.lineWidth = r * 0.3;
  c.stroke(ok ? P(`M${x - r * 0.42} ${y + r * 0.02}L${x - r * 0.1} ${y + r * 0.36}L${x + r * 0.45} ${y - r * 0.34}`) : P(`M${x - r * 0.36} ${y - r * 0.36}L${x + r * 0.36} ${y + r * 0.36}M${x + r * 0.36} ${y - r * 0.36}L${x - r * 0.36} ${y + r * 0.36}`)); c.restore();
}
const cercle = (c, x, y, r, col, w, tirets = []) => { c.save(); c.setLineDash(tirets); c.lineWidth = w + 2.5; c.strokeStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.restore() };
// etat : 'pose' | 'juste' (k : avancement) | 'erreur' (k) | 'pris' | 'libre' (jamais pris, montré à la fin) ; apres : liste de scene()
export function objetEtat(c, i, x, y, t, etat = 'pose', k = 0, { apres = [], ...opt } = {}) {
  if (etat === 'juste') { const b = Math.sin(borne(k) * Math.PI); objet(c, i, x, y - b * t * 0.12, t * (1 + b * 0.12), opt); apres.push(q => signe(q, x + t * 0.36, y - t * 0.36, Math.max(8, t * 0.16), 'juste')); return }
  if (etat === 'erreur') { objet(c, i, x + Math.sin(k * 26) * t * 0.07 * Math.max(0, 1 - k), y, t, opt); apres.push(q => { cercle(q, x, y, t * 0.5, '#c8371f', 3.5); signe(q, x + t * 0.36, y - t * 0.36, Math.max(8, t * 0.17), 'erreur') }); return }
  if (etat === 'pris') { objet(c, i, x, y, t, { ...opt, alpha: 0.4 }); apres.push(q => signe(q, x + t * 0.34, y - t * 0.34, Math.max(7, t * 0.13), 'juste')); return }
  if (etat === 'libre') apres.push(q => cercle(q, x, y, t * 0.5, '#0a5a68', 2.5, [6, 5]));
  objet(c, i, x, y, t, opt);
}
// Texte lisible sur la mer (compteur, consignes).
export function texteMer(c, s, x, y, { taille = 17, align = 'center' } = {}) {
  c.font = `600 ${taille}px Fredoka, system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.strokeStyle = '#0c3440'; c.lineWidth = 4.5; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y);
}

// ---------- Vignette du hub (102 × 84, boucle de 3,6 s) ----------
const VIG = [[60, 0, 12], [12, 60, 0]];   // crabe, coquille, dorade : les mêmes, mélangés par la vague
export function vignette(c, l, h, t) {
  const D = 3.6, n = Math.floor(t / D) % 2, s = t % D, met = L => x => L.forEach((i, j) => objet(x, i, [0.2, 0.52, 0.82][j] * l * 2, [0.66, 0.46, 0.68][j] * h * 2, 72, { a: (j - 1) * 0.18 }));
  c.save(); c.scale(0.5, 0.5); scene(c, l * 2, h * 2, t, { objets: met(VIG[n]), suivants: met(VIG[1 - n]), vague: s < 1.6 ? null : (s - 1.6) / DUREE_VAGUE, humide: sechage(s), haut: 26 }); c.restore();
}

// ---------- Tutoriel : 3 illustrations animées ----------
function doigt(c, x, y) { c.save(); c.translate(x, y); c.lineJoin = 'round'; c.strokeStyle = '#26201c'; c.lineWidth = 2.5; c.fillStyle = '#fff'; const p = P('M-5 0Q-5 -6 0 -6Q5 -6 5 0V14L15 17Q20 19 19 25L16 38H-3L-13 24Q-13 18 -5 21Z'); c.fill(p); c.stroke(p); c.restore() }
export function tutoriel(c, l, h, n, t) {
  const s = Math.min(l / 3.7, h / 2.2), X = [0.2, 0.5, 0.8].map(f => f * l), Y = h * 0.6, haut = 28;
  if (n === 0) { const k = (t % 2.6) / 2.6, p = borne((k - 0.4) / 0.35); scene(c, l, h, t, { haut, objets: (x, apres) => { [3, 66, 28].forEach((i, j) => objetEtat(x, i, X[j], Y, s, j === 1 && k > 0.4 ? 'juste' : 'pose', p, { apres })); apres.push(q => doigt(q, X[1] + 4, Y + (k < 0.4 ? 34 - 26 * doux(k / 0.4) : 8 + 40 * doux((k - 0.5) / 0.3)))) } }) }
  if (n === 1) { const D = 3.8, b = Math.floor(t / D) % 2, q = t % D, seq = [[[3, 66, 28], [0.2, 0.5, 0.8]], [[28, 3, 36, 66], [0.14, 0.38, 0.62, 0.86]]], met = e => x => seq[e][0].forEach((i, j) => objet(x, i, seq[e][1][j] * l, Y, s * 0.86));
    scene(c, l, h, t, { haut, objets: met(b), suivants: met(1 - b), vague: q < 1.8 ? null : (q - 1.8) / DUREE_VAGUE, humide: sechage(q) }) }
  if (n === 2) { const k = (t % 3) / 3; scene(c, l, h, t, { haut, objets: (x, apres) => { [60, 62, 3].forEach((i, j) => objetEtat(x, i, X[j], Y, s, k < 0.35 ? 'pose' : j === 0 ? 'erreur' : j === 1 ? 'libre' : 'pris', (k - 0.35) * 3, { apres })); if (k < 0.45) apres.push(q => doigt(q, X[0] + 4, Y + 34 - 26 * doux(k / 0.35))) } }) }
}

// Objet des vies (bandeau du cadre) : une coquille Saint-Jacques dans un carré de 24 × 24.
export const VIE_SVG = '<path fill-rule="evenodd" d="M12 2.6c1.2 0 2 .5 2.6 1.3 1.1-.4 2.2-.1 3 .8.6.7.8 1.5.7 2.3 1.3.3 2.2 1.2 2.4 2.5.1.8-.1 1.6-.6 2.200L14.6 18h1.900l.9 3.400H6.600L7.5 18h1.900L3.9 11.700c-.5-.6-.7-1.4-.6-2.2.2-1.3 1.1-2.2 2.4-2.5-.1-.8.1-1.6.7-2.3.8-.9 1.9-1.2 3-.8C10 3.1 10.8 2.6 12 2.600zM11.5 7v9h1V7zM7.7 8.700l2.5 7.1.9-.3-2.5-7.100zM16.3 8.700l-.9-.3-2.5 7.1.9.300z"/>';

// ---------- Accueil et menus : la marée va et vient (cycle de 7 s), objets et filtre changent à chaque vague ----------
const MONTRES = [[0, 66, 24, 13, 36, 52], [63, 6, 17, 48, 28, 40], [21, 9, 61, 32, 56, 4]];
export function accueil(c, l, h, t) {
  const D = 7, n = Math.floor(t / D), s = t % D, k = s < D - DUREE_VAGUE ? null : (s - D + DUREE_VAGUE) / DUREE_VAGUE, u = k != null && k >= 0.5 ? n + 1 : n;
  const met = m => x => { const ids = MONTRES[m % 3], pos = [[0.2, 0.18], [0.76, 0.24], [0.5, 0.4], [0.17, 0.62], [0.82, 0.68], [0.46, 0.86]], T = Math.min(110, l * 0.26); ids.forEach((i, j) => objet(x, i, pos[(j + m) % 6][0] * l, HAUT + pos[(j + m) % 6][1] * (h - HAUT), T, { a: Math.sin(i + m) * 0.3 })) };
  scene(c, l, h, t, { filtre: FILTRES[u % FILTRES.length], objets: met(n), suivants: met(n + 1), vague: k, humide: n ? sechage(s) : 0 });
}
