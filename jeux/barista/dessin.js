// Barista — rendu (Canvas 2D), partagé par la maquette et le jeu. Aucune règle ici.
// Mélange : objet { cafe: 1, lait: 2 } (1 = simple, 2 = double).
// Verre : { mix, etat: 'vide' | 'compose' | 'prep' | 'pret' | 'rate', p, deborde, d } ; p : avancement 0 à 1 de la préparation, ou du temps restant avant débordement ;
//   d : secondes depuis que le verre est raté (absent : animation finie).
// Style : réaliste et sobre (matières, ombres, lumière chaude). Ce qui ne bouge pas (fond, machine, papier, ingrédients) est peint une fois et gardé en image.

// c : teinte du liquide dans le verre ; `rang` : place de la couche, du fond vers le haut.
import { MAX_DOSES, dosesDe } from './coeur.js';
export const INGREDIENTS = [
  { id: 'cafe', nom: 'Café', c: '#3a1c10', rang: 3 }, { id: 'lait', nom: 'Lait', c: '#ead9c2', rang: 2 }, { id: 'chocolat', nom: 'Chocolat', c: '#5e3019', rang: 1 },
  { id: 'caramel', nom: 'Caramel', c: '#c4741c', rang: 0 }, { id: 'vanille', nom: 'Vanille', c: '#efd58e', rang: 4 }, { id: 'chantilly', nom: 'Chantilly', c: '#fbf5ea', rang: 5 }];
const PAR_ID = Object.fromEntries(INGREDIENTS.map(i => [i.id, i]));
const OK = '#5fe0a0', ERR = '#ff6a5a', VITE = '#ffa02e', LANCER = '#ffe3b8', TXT = '#fff4e8', DOUX = '#cdb7a6', ENCRE = '#3a241b';
export const COULEURS = { jeu: '#ff8080', onacc: '#0a1322', police: 'Fredoka,system-ui,sans-serif' };

export const URGENCE = 0.45;   // part du délai où un verre prêt devient pressant : il gonfle, tout passe à l'orange
const urgent = v => v.etat === 'pret' && v.p < URGENCE, battre = t => 0.5 + 0.5 * Math.sin(t * 11);   // moins de 2 battements par seconde
export const DUREE_DEBORDEMENT = 1.8;   // s, animation seule : le verre est raté dès le début
const borne = x => Math.max(0, Math.min(1, x)), doux = x => { x = borne(x); return x * x * (3 - 2 * x) };
const rr = (c, x, y, l, h, r) => { c.beginPath(); c.roundRect(x, y, l, h, r) };
const lin = (c, x0, y0, x1, y1, ...arrets) => { const g = c.createLinearGradient(x0, y0, x1, y1); arrets.forEach(([p, k]) => g.addColorStop(p, k)); return g };
const rad = (c, x, y, r, ...arrets) => { const g = c.createRadialGradient(x, y, 0, x, y, r); arrets.forEach(([p, k]) => g.addColorStop(p, k)); return g };
function texte(c, s, x, y, taille, coul, gras = 600, max) {
  c.fillStyle = coul; c.font = `${gras} ${taille}px ${COULEURS.police}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max);
}
const images = new Map();
function image(cle, l, h, peindre, ech = 3) {   // peinte une fois à `ech` pixels par unité
  let k = images.get(cle);
  if (!k) { if (images.size > 80) images.clear(); k = document.createElement('canvas'); k.width = Math.ceil(l * ech); k.height = Math.ceil(h * ech); const c = k.getContext('2d'); c.scale(ech, ech); peindre(c); images.set(cle, k) }
  return k;
}
const hasardFixe = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) };   // le même décor à chaque fois

// ---------- Ingrédients : une silhouette chacun, lisible sans la couleur ----------
const PEINTRE = {
  cafe(c) { for (const [x, y, a, e] of [[0.3, -0.28, 0.9, 0.72], [-0.18, 0.2, 0.45, 0.9]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(e, e);
      c.beginPath(); c.ellipse(0, 0, 0.56, 0.78, 0, 0, 7); c.fillStyle = rad(c, -0.2, -0.3, 1.1, [0, '#a06a45'], [0.5, '#6b3d24'], [1, '#2e160c']); c.fill();
      c.shadowColor = 'transparent'; c.lineWidth = 0.13; c.strokeStyle = '#241009'; c.beginPath(); c.moveTo(0.02, -0.74); c.bezierCurveTo(0.3, -0.25, -0.28, 0.25, 0, 0.74); c.stroke();
      c.lineWidth = 0.04; c.strokeStyle = 'rgba(225,170,125,.6)'; c.beginPath(); c.moveTo(0.1, -0.68); c.bezierCurveTo(0.38, -0.25, -0.2, 0.25, 0.08, 0.68); c.stroke(); c.restore() } },
  lait(c) { const f = () => { c.beginPath(); c.moveTo(-0.2, -0.78); c.lineTo(0.2, -0.78); c.lineTo(0.2, -0.5); c.bezierCurveTo(0.22, -0.25, 0.48, -0.2, 0.48, 0.1); c.lineTo(0.48, 0.8); c.quadraticCurveTo(0.48, 0.94, 0.34, 0.94); c.lineTo(-0.34, 0.94); c.quadraticCurveTo(-0.48, 0.94, -0.48, 0.8); c.lineTo(-0.48, 0.1); c.bezierCurveTo(-0.48, -0.2, -0.22, -0.25, -0.2, -0.5); c.closePath() };
    f(); c.fillStyle = '#b9c7cf'; c.fill(); c.shadowColor = 'transparent'; c.save(); f(); c.clip(); c.fillStyle = lin(c, -0.5, 0, 0.5, 0, [0, '#c9cbc9'], [0.3, '#ffffff'], [0.7, '#f4f1ea'], [1, '#aeb3b4']); c.fillRect(-1, -0.28, 2, 2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(-0.33, 0, 0.08, 0.75); c.restore();
    f(); c.lineWidth = 0.05; c.strokeStyle = 'rgba(60,75,85,.6)'; c.stroke(); rr(c, -0.26, -0.95, 0.52, 0.2, 0.06); c.fillStyle = lin(c, -0.26, 0, 0.26, 0, [0, '#36566f'], [0.4, '#7fa6c0'], [1, '#2c475c']); c.fill() },
  chocolat(c) { c.rotate(-0.16); c.transform(1, 0, -0.12, 0.92, 0, 0); rr(c, -0.84, -0.84, 1.68, 1.68, 0.1); c.fillStyle = '#371a0f'; c.fill(); c.shadowColor = 'transparent';
    for (const x of [-0.8, 0.03]) for (const y of [-0.8, 0.03]) { rr(c, x, y, 0.77, 0.77, 0.07); c.fillStyle = lin(c, x, y, x + 0.77, y + 0.77, [0, '#96573a'], [0.5, '#5f3120'], [1, '#381a10']); c.fill(); rr(c, x + 0.14, y + 0.14, 0.49, 0.49, 0.05); c.fillStyle = lin(c, x, y, x + 0.7, y + 0.7, [0, '#5d2f1e'], [1, '#7c4630']); c.fill() } },
  caramel(c) { c.beginPath(); c.moveTo(0, -0.98); c.bezierCurveTo(0.12, -0.5, 0.68, -0.05, 0.68, 0.36); c.bezierCurveTo(0.68, 0.75, 0.38, 0.96, 0, 0.96); c.bezierCurveTo(-0.38, 0.96, -0.68, 0.75, -0.68, 0.36); c.bezierCurveTo(-0.68, -0.05, -0.12, -0.5, 0, -0.98);
    c.fillStyle = rad(c, 0.15, 0.55, 1.35, [0, '#ffc45c'], [0.45, '#dd8a1f'], [1, '#8a4607']); c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 0.13; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,246,220,.85)'; c.beginPath(); c.arc(0, 0.34, 0.44, 2.7, 3.7); c.stroke() },
  vanille(c) { c.lineCap = 'round'; for (const [a, b, k] of [[[-0.85, 0.85], [0.8, -0.6], 0.3], [[-0.5, 0.95], [0.92, -0.2], 0.25]]) { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(k, k, ...b); c.lineWidth = 0.15; c.strokeStyle = '#2f1a10'; c.stroke(); c.lineWidth = 0.04; c.strokeStyle = '#8a6045'; c.stroke() }
    c.translate(-0.12, -0.18); for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * 1.2566); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.42, -0.25, -0.26, -0.78, 0, -0.8); c.bezierCurveTo(0.26, -0.78, 0.42, -0.25, 0, 0); c.fillStyle = lin(c, 0, 0, 0, -0.8, [0, '#d9b04a'], [0.35, '#f8e9b4'], [1, '#fffaf0']); c.fill(); c.lineWidth = 0.03; c.strokeStyle = 'rgba(130,95,30,.6)'; c.stroke(); c.restore() }
    c.beginPath(); c.arc(0, 0, 0.17, 0, 7); c.fillStyle = rad(c, -0.05, -0.05, 0.2, [0, '#ffd15a'], [1, '#a9660a']); c.fill() },
  chantilly(c) {   // nuage de crème dans un bol en grès
    const m = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = rad(c, x - r * 0.35, y - r * 0.4, r * 1.6, [0, '#ffffff'], [0.55, '#f7efe4'], [1, '#c3ab97']); c.fill() };
    for (const q of [[-0.5, 0.02, 0.36], [0.52, 0.03, 0.35], [-0.24, -0.26, 0.37], [0.3, -0.27, 0.36], [0.02, -0.5, 0.31], [0, 0, 0.42]]) m(...q);
    c.shadowColor = 'transparent'; c.lineWidth = 0.05; c.lineCap = 'round'; c.strokeStyle = 'rgba(150,120,98,.55)'; for (const [x, y, r] of [[-0.05, -0.1, 0.32], [0.05, -0.42, 0.22]]) { c.beginPath(); c.arc(x, y, r, 0.3, 2.3); c.stroke() }
    c.beginPath(); c.moveTo(-0.94, 0.08); c.bezierCurveTo(-0.88, 0.66, -0.5, 0.92, -0.32, 0.92); c.lineTo(0.32, 0.92); c.bezierCurveTo(0.5, 0.92, 0.88, 0.66, 0.94, 0.08); c.quadraticCurveTo(0, 0.4, -0.94, 0.08);
    c.fillStyle = lin(c, -0.9, 0, 0.9, 0, [0, '#3f5f6d'], [0.3, '#8fb3bf'], [0.6, '#5b7f8d'], [1, '#2c4551']); c.fill(); c.strokeStyle = 'rgba(225,240,245,.6)'; c.beginPath(); c.moveTo(-0.92, 0.1); c.quadraticCurveTo(0, 0.41, 0.92, 0.1); c.stroke() }
};
export function icone(c, id, x, y, r) {   // r : demi-taille
  const k = image('i-' + id, 60, 60, g => { g.translate(30, 29); g.scale(25, 25); g.shadowColor = 'rgba(30,12,5,.45)'; g.shadowBlur = 6; g.shadowOffsetY = 4; PEINTRE[id](g) }, 4);
  c.drawImage(k, x - r * 1.2, y - r * 1.16, r * 2.4, r * 2.4);
}

// Recette sur un ticket : une ligne par ingrédient, l'icône deux fois pour un double.
export function recette(c, mix, x, y, r) {
  const ids = Object.keys(mix), pas = r * 2.35;
  ids.forEach((id, i) => { const yy = y + (i - (ids.length - 1) / 2) * pas;
    if (mix[id] === 2) { icone(c, id, x - r * 1.12, yy, r); icone(c, id, x + r * 1.12, yy, r) } else icone(c, id, x, yy, r) });
}
// La même en une ligne, sous un verre.
function etiquette(c, mix, x, y, lMax, rMax) {
  const s = Object.entries(mix).flatMap(([id, n]) => Array(n).fill(id)); if (!s.length) return;
  const r = Math.min(rMax, lMax / (s.length * 2.1)); s.forEach((id, i) => icone(c, id, x + (i - (s.length - 1) / 2) * r * 2.1, y, r));
}

// ---------- Décor ----------
export function fond(c, l, h) {   // un café le soir : lampes floues, comptoir en bois
  const k = image(`fond-${Math.round(l)}-${Math.round(h)}`, l, h, g => {
    g.fillStyle = lin(g, 0, 0, 0, h, [0, '#33201a'], [0.55, '#21130f'], [1, '#170c09']); g.fillRect(0, 0, l, h);
    for (let i = 0; i < 11; i++) { const x = hasardFixe(i + 1) * l, y = hasardFixe(i + 40) * h * 0.55, r = l * (0.05 + 0.1 * hasardFixe(i + 80)); g.fillStyle = rad(g, x, y, r, [0, 'rgba(255,184,110,.20)'], [0.75, 'rgba(255,170,95,.12)'], [1, 'rgba(255,170,95,0)']); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    const y0 = h * 0.72; g.fillStyle = lin(g, 0, y0, 0, h, [0, '#6a4029'], [0.05, '#4a2a1b'], [1, '#2a160e']); g.fillRect(0, y0, l, h - y0);
    g.lineWidth = 1; for (let i = 0; i < 26; i++) { const y = y0 + 4 + (h - y0) * hasardFixe(i + 7), d = 6 * hasardFixe(i + 21) - 3; g.strokeStyle = i % 3 ? 'rgba(20,8,3,.22)' : 'rgba(255,205,160,.06)'; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(l * 0.3, y + d, l * 0.65, y - d, l, y + d); g.stroke() }
  }, 2);
  c.drawImage(k, 0, 0, l, h);
}

export function ticket(c, b, mix, i = 0) {   // papier de caisse, haut glissé sous le rail, à peine de travers
  const k = image(`papier-${Math.round(b.l)}-${Math.round(b.h)}`, b.l + 24, b.h + 24, g => {
    g.translate(12, 10); g.beginPath(); g.moveTo(0, 0); g.lineTo(b.l, 0); g.lineTo(b.l, b.h - 3); const n = Math.round(b.l / 7); for (let j = 1; j <= n; j++) g.lineTo(b.l * (1 - j / n), b.h - (j % 2 ? 0 : 3)); g.closePath();
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; g.shadowOffsetY = 12; g.fillStyle = lin(g, 0, 0, b.l * 0.3, b.h, [0, '#fbf4e6'], [0.6, '#f3e8d4'], [1, '#e4d4ba']); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = lin(g, 0, 0, 0, 16, [0, 'rgba(60,35,20,.45)'], [1, 'rgba(60,35,20,0)']); g.fillRect(0, 0, b.l, 16) });
  c.save(); c.translate(b.x + b.l / 2, b.y); c.rotate((hasardFixe(i + 3) - 0.5) * 0.03); c.translate(-b.l / 2, 0); c.drawImage(k, -12, -10, b.l + 24, b.h + 24);
  const n = Object.keys(mix).length; recette(c, mix, b.l / 2, b.h / 2 + 5, Math.min(29, b.l / 4.9, (b.h - 26) / (n * 2.35))); c.restore();
}

function rail(c, r) {   // porte-commandes en inox, comme au passe d'une cuisine
  const k = image(`rail-${Math.round(r.l)}`, r.l, 28, g => { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.shadowOffsetY = 9; rr(g, 0, 2, r.l, 16, 4); g.fillStyle = lin(g, 0, 2, 0, 18, [0, '#f3efea'], [0.25, '#b9b3ad'], [0.6, '#8d8781'], [0.85, '#c9c3bd'], [1, '#57524e']); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(30,24,20,.45)'; g.fillRect(4, 14.5, r.l - 8, 1.5); for (const x of [10, r.l - 10]) { g.beginPath(); g.arc(x, 8.5, 2.6, 0, 7); g.fillStyle = '#5c5651'; g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 1.8, 8.1, 3.6, 0.8) } });
  c.drawImage(k, r.x, r.y, r.l, 28);
}

function machine(c, x, l, haut, y1) {   // carrosserie émaillée, bandeau chromé
  const bas = y1 - haut;
  const k = image(`machine-${Math.round(l)}-${Math.round(bas)}`, l, bas + 16, g => {
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12; rr(g, 3, 2, l - 6, bas, 22); g.fillStyle = lin(g, 0, 0, 0, bas, [0, '#a8302f'], [0.06, '#8c2426'], [0.6, '#6a181b'], [1, '#430d10']); g.fill(); g.shadowColor = 'transparent';
    g.save(); g.clip(); g.fillStyle = lin(g, 0, 0, l, 0, [0, 'rgba(255,255,255,.10)'], [0.12, 'rgba(255,255,255,0)'], [0.88, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']); g.fillRect(0, 0, l, bas);
    g.fillStyle = lin(g, 0, bas - 9, 0, bas + 2, [0, '#e4ded8'], [0.4, '#8f8882'], [1, '#3e3936']); g.fillRect(0, bas - 7, l, 9); g.restore();
    rr(g, 4, 3, l - 8, bas - 2, 21); g.strokeStyle = 'rgba(255,190,175,.28)'; g.lineWidth = 1.5; g.stroke() }, 2);
  c.drawImage(k, x, haut, l, bas + 16);
}

// Places dans un emplacement, de haut en bas : le bouton, le bec, le verre sur sa grille, la recette.
function plan(b) {
  const hb = Math.max(42, Math.min(56, b.h * 0.2)), bec = hb + 10, re = Math.min(13, b.h * 0.055), y1 = b.h - 2 * re - 14, H = Math.min(y1 - bec - b.h * 0.12, b.l * 0.86);
  return { bouton: { x: 7, y: 7, l: b.l - 14, h: hb }, bec, y1, H, L: H * 0.74, re, yr: b.h - re - 5 };
}

function loge(c, b, choisi) {   // emplacement en creux, avec son bec et sa grille
  const k = image(`loge-${Math.round(b.l)}-${Math.round(b.h)}-${choisi}`, b.l, b.h, g => {
    const x = b.l / 2, { y1, bec } = plan(b), y = y1 + 3; rr(g, 1.5, 1.5, b.l - 3, b.h - 3, 14); g.fillStyle = choisi ? lin(g, 0, 0, 0, b.h, [0, '#3b2a22'], [0.6, '#7a5638'], [1, '#3a251a']) : lin(g, 0, 0, 0, b.h, [0, '#120b09'], [0.6, '#33231d'], [1, '#1a100d']); g.fill();
    g.save(); g.clip(); g.fillStyle = rad(g, x, y - b.h * 0.2, b.l * 0.62, [0, choisi ? 'rgba(255,215,150,.42)' : 'rgba(255,190,130,.13)'], [1, 'rgba(255,190,130,0)']); g.fillRect(0, 0, b.l, b.h);
    const acier = (x0, x1) => lin(g, x0, 0, x1, 0, [0, '#4b4744'], [0.3, '#f1ece6'], [0.55, '#a29b95'], [1, '#3a3634']);
    g.fillStyle = acier(x - b.l * 0.2, x + b.l * 0.2); rr(g, x - b.l * 0.2, bec, b.l * 0.4, b.h * 0.04, 4); g.fill(); g.fillStyle = acier(x - 7, x + 7); rr(g, x - 6, bec + b.h * 0.035, 12, b.h * 0.045, 3); g.fill();
    g.fillStyle = lin(g, 0, y - 2, 0, y + 9, [0, '#d9d3cd'], [0.35, '#8b847e'], [1, '#2b2624']); rr(g, b.l * 0.1, y - 1, b.l * 0.8, 8, 3); g.fill(); g.fillStyle = 'rgba(20,14,12,.6)'; for (let i = b.l * 0.16; i < b.l * 0.84; i += 7) g.fillRect(i, y + 1.5, 3.5, 3); g.restore();
    rr(g, 1.5, 1.5, b.l - 3, b.h - 3, 14); g.lineWidth = choisi ? 3 : 1.5; g.strokeStyle = choisi ? '#ffe3b8' : 'rgba(225,205,195,.35)'; g.stroke() });
  c.drawImage(k, b.x, b.y, b.l, b.h);
}

function vapeur(c, x, y, l, t, a = 1) {
  const k = image('vapeur', 40, 40, g => { g.fillStyle = rad(g, 20, 20, 20, [0, 'rgba(255,250,242,.5)'], [1, 'rgba(255,250,242,0)']); g.fillRect(0, 0, 40, 40) }, 1);
  for (let i = 0; i < 6; i++) { const q = (t * 0.45 + i / 6) % 1, r = l * (0.13 + 0.22 * q); c.globalAlpha = a * 0.75 * Math.sin(q * Math.PI); c.drawImage(k, x + Math.sin(q * 5 + i * 2) * l * 0.13 + (i % 2 - 0.5) * l * 0.25 - r, y - q * l * 0.75 - r, 2 * r, 2 * r) }
  c.globalAlpha = 1;
}

// Le verre seul, posé sur y1. `niveau` : hauteur du liquide (1 : à ras bord) ; `bombe` : 0 à 1, le liquide gonfle au-dessus du bord ;
// `coule` : 0 à 1, le débordement (bord, coulures, flaque) ; `gris` : 0 à 1, le liquide se gâte ; `jet` : y du bec quand un filet coule.
function gobelet(c, x, y1, L, H, mix, niveau, { bombe = 0, coule = 0, gris = 0, jet = 0 } = {}) {
  const y0 = y1 - H, dl = y => L / 2 * (0.76 + 0.24 * (y1 - y) / H), e = L * 0.075;   // demi-largeur à la hauteur y, aplatissement des bords ronds
  const corps = () => { c.beginPath(); c.moveTo(x - L / 2, y0); c.lineTo(x - dl(y1 - 5), y1 - 5); c.quadraticCurveTo(x - dl(y1) + 2, y1 + e, x, y1 + e); c.quadraticCurveTo(x + dl(y1) - 2, y1 + e, x + dl(y1 - 5), y1 - 5); c.lineTo(x + L / 2, y0); c.closePath() };
  const doses = Object.entries(mix).sort((a, b) => PAR_ID[a[0]].rang - PAR_ID[b[0]].rang), tot = doses.reduce((s, d) => s + d[1], 0), ys = y1 - H * niveau;
  const haut = tot ? doses.at(-1)[0] : 'cafe', dessus = haut === 'cafe' ? '#b98350' : PAR_ID[haut].c, volume = lin(c, x - L / 2, 0, x + L / 2, 0, [0, 'rgba(0,0,0,.38)'], [0.25, 'rgba(255,255,255,.08)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.42)']);
  const teinter = (...k) => { for (const f of k) { c.fillStyle = f; c.fill() } }, sale = `rgba(107,97,87,${gris})`;
  c.fillStyle = rad(c, x, y1 + 2, L * 0.7, [0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']); c.fillRect(x - L * 0.7, y1 - 4, L * 1.4, e + 9);
  const flaque = doux((coule - 0.45) / 0.55);   // elle s'étale quand les coulures touchent la grille
  if (flaque) { c.beginPath(); c.ellipse(x, y1 + e + 1, L * (0.36 + 0.26 * flaque), e * (0.5 + 0.8 * flaque), 0, 0, 7); teinter(dessus, `rgba(107,97,87,${gris * 0.6})`, 'rgba(0,0,0,.22)') }
  if (jet) { c.strokeStyle = 'rgba(70,34,18,.95)'; c.lineWidth = Math.max(2.5, L * 0.045); c.beginPath(); c.moveTo(x, jet); c.lineTo(x, ys); c.stroke() }
  corps(); c.fillStyle = 'rgba(235,240,245,.10)'; c.fill();
  if (tot && niveau > 0) {
    const coul = c.createLinearGradient(0, y1 + e, 0, ys); let a = 0;
    for (const [id, n] of doses) { const z = a + n / tot, m = 0.05; coul.addColorStop(a ? Math.min(1, a + m) : 0, PAR_ID[id].c); coul.addColorStop(z > 0.999 ? 1 : z - m, PAR_ID[id].c); a = z }
    c.save(); corps(); c.clip(); c.beginPath(); c.rect(x - L, ys, 2 * L, y1 + e - ys + 1); teinter(coul, sale, volume); c.restore();
    c.beginPath(); c.ellipse(x, ys, dl(ys) - 1, e, 0, 0, Math.PI); c.ellipse(x, ys, dl(ys) - 1, e * (1 + 1.5 * bombe), 0, Math.PI, 2 * Math.PI); teinter(dessus, sale); c.strokeStyle = 'rgba(255,240,215,.35)'; c.lineWidth = 1; c.stroke();
    if (gris) { c.fillStyle = `rgba(205,195,180,${0.55 * gris})`; c.save(); corps(); c.clip(); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + (hasardFixe(i + 5) - 0.5) * L * 0.6, y1 - H * niveau * (0.15 + 0.62 * hasardFixe(i + 15)), L * 0.07, L * 0.045, 0.4, 0, 7); c.fill() } c.restore() }
  }
  c.strokeStyle = 'rgba(240,245,250,.55)'; c.lineWidth = 1.5; corps(); c.stroke();
  c.beginPath(); c.ellipse(x, y0, L / 2, e, 0, 0, 7); c.strokeStyle = 'rgba(250,252,255,.8)'; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = Math.max(2, L * 0.05); c.lineCap = 'round'; c.beginPath(); c.moveTo(x - L * 0.37, y0 + H * 0.17); c.lineTo(x - L * 0.325, y0 + H * 0.68); c.stroke(); c.lineCap = 'butt';
  if (coule) {   // par-dessus bord, devant le verre : une seule nappe, du bord aux coulures
    const nappe = doux(coule / 0.15); c.beginPath(); c.ellipse(x, y0, (L / 2 + 2) * (0.9 + 0.1 * nappe), e * (1 + 0.45 * nappe), 0, 0, 2 * Math.PI, true);   // même sens que les coulures : pas de trou dans la nappe
    for (const [k, q, w, retard] of [[-0.44, 1.02, 0.12, 0.08], [-0.17, 0.45, 0.09, 0.3], [0.15, 0.72, 0.1, 0.2], [0.42, 1.02, 0.13, 0.14]]) {
      const lg = q * doux((coule - retard) / 0.42); if (!lg) continue;
      const w2 = L * w / 2, xa = x + L * k, bas = y0 + e * 0.6 + (H - e * 0.6) * lg, xb = x + 2 * k * dl(bas);
      const o = Math.abs(k) > 0.4 ? 1 : 2; c.moveTo(xa - w2 * o, y0 + e * 0.3); c.quadraticCurveTo(xa - w2, y0 + e * 1.8, xb - w2, bas - w2); c.arc(xb, bas - w2, w2 * 1.12, Math.PI, 0, true); c.quadraticCurveTo(xa + w2, y0 + e * 1.8, xa + w2 * o, y0 + e * 0.3); c.closePath();
    }
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2; c.fillStyle = dessus; c.fill(); c.restore(); teinter(`rgba(107,97,87,${gris * 0.6})`, volume);
    c.beginPath(); c.ellipse(x - L * 0.08, y0 - e * 0.35, L * 0.27, e * 0.35, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill();
  }
}

function pastille(c, x, y, r, signe, coul) {
  c.beginPath(); c.arc(x, y + 1.5, r + 1, 0, 7); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = coul; c.fill(); texte(c, signe, x, y + 1, r * 1.35, '#0a1322', 700);
}

// Bouton d'un verre, au-dessus de lui : ▶ lancer, contour qui se remplit (préparation), ✓ servir et contour qui se vide, corbeille pour jeter.
function boutonVerre(c, x, y, l, h, v, t) {
  const e = v.etat, actif = e === 'compose' || e === 'pret' || e === 'rate', vite = urgent(v), coul = vite ? VITE : e === 'pret' ? OK : e === 'rate' ? ERR : LANCER, presse = vite ? 1 + 0.03 * Math.sin(t * 11) : 1, r = 13, k = 2.5;
  c.save(); c.translate(x + l / 2, y + h / 2); c.scale(presse, presse);
  const w = l / 2 - k, q = h / 2 - k;   // contour, parcouru depuis le milieu du haut dans le sens des aiguilles
  const tour = () => { c.beginPath(); c.moveTo(0, -q); c.arcTo(w, -q, w, q, r); c.arcTo(w, q, -w, q, r); c.arcTo(-w, q, -w, -q, r); c.arcTo(-w, -q, 0, -q, r); c.closePath() };
  rr(c, -l / 2, -h / 2 + 2, l, h, r + k); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
  c.lineWidth = 5; tour(); c.strokeStyle = '#1c110d'; c.stroke();
  const part = e === 'prep' || e === 'pret' ? v.p : actif ? 1 : 0, long = 4 * (w + q) - 8 * r + 2 * Math.PI * r;
  if (part > 0) { tour(); if (part < 1) c.setLineDash([long * part, long]); c.strokeStyle = e === 'prep' ? '#ffd9a0' : coul; c.stroke(); c.setLineDash([]) }
  rr(c, -l / 2 + 7, -h / 2 + 7, l - 14, h - 14, r - 4); c.fillStyle = actif ? coul : '#3d2a22'; c.fill();
  const signe = actif ? '#0a1322' : DOUX, mot = l >= 98 ? { compose: 'Lancer', pret: vite ? 'Vite !' : 'Servir', rate: 'Jeter' }[e] : '';   // le mot s'ajoute au signe quand il tient
  if (mot) { c.font = `600 16px ${COULEURS.police}`; const m = c.measureText(mot).width; texte(c, mot, 11, 1, 16, signe); c.translate(-m / 2 - 3, 0) }
  c.fillStyle = c.strokeStyle = signe; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 3; c.beginPath();
  if (e === 'vide') { c.moveTo(-7, 0); c.lineTo(7, 0); c.moveTo(0, -7); c.lineTo(0, 7); c.stroke() }
  else if (e === 'compose') { c.moveTo(-4.5, -7); c.lineTo(7.5, 0); c.lineTo(-4.5, 7); c.closePath(); c.fill(); c.lineWidth = 2; c.stroke() }
  else if (e === 'prep') { for (const d of [-8, 0, 8]) { c.moveTo(d + 2.2, 0); c.arc(d, 0, 2.2, 0, 7) } c.fill() }
  else if (e === 'pret') { c.lineWidth = 3.5; c.moveTo(-7, 0.5); c.lineTo(-2, 5.5); c.lineTo(7.5, -5); c.stroke() }
  else { c.lineWidth = 2.2; c.moveTo(-7.5, -5); c.lineTo(7.5, -5); c.moveTo(-2.5, -5); c.lineTo(-2.5, -8); c.lineTo(2.5, -8); c.lineTo(2.5, -5); c.moveTo(-5.8, -5); c.lineTo(-4.8, 8); c.lineTo(4.8, 8); c.lineTo(5.8, -5); c.moveTo(-1.8, -1); c.lineTo(-1.6, 4.5); c.moveTo(1.8, -1); c.lineTo(1.6, 4.5); c.stroke() }
  c.restore();
}

const niveauVerse = mix => Math.min(0.4, 0.07 * Object.values(mix).reduce((s, n) => s + n, 0));

// L'emplacement entier s'allume : vert, prêt ; orange qui bat, bientôt débordé ; rouge, débordé.
function halo(c, b, v, t) {
  const vite = urgent(v), coul = v.etat === 'pret' ? (vite ? VITE : OK) : v.etat === 'rate' && v.deborde ? ERR : null; if (!coul) return;
  const f = vite ? 0.45 + 0.55 * battre(t) : 1; c.save(); rr(c, b.x + 1.5, b.y + 1.5, b.l - 3, b.h - 3, 14);
  c.globalAlpha = (vite ? 0.34 : v.etat === 'pret' ? 0.2 : 0.22) * f; c.fillStyle = coul; c.fill(); c.globalAlpha = v.etat === 'rate' ? 0.8 : f; c.lineWidth = 5; c.strokeStyle = coul; c.stroke(); c.restore();
}

// Verre dans son emplacement b, avec son bouton.
export function verre(c, b, v, t = 0, { choisi = false } = {}) {
  loge(c, b, choisi);
  halo(c, b, v, t);
  const p = plan(b), x = b.x + b.l / 2 + (urgent(v) ? 1.6 * Math.sin(t * 38) * (1 - v.p / URGENCE) : 0), y1 = b.y + p.y1, { H, L } = p, d = v.d ?? 99;
  const B = p.bouton, bouton = () => boutonVerre(c, b.x + B.x, b.y + B.y, B.l, B.h, v, t);   // dessiné en dernier, devant la vapeur
  if (v.etat === 'vide') { c.globalAlpha = 0.45; gobelet(c, x, y1, L, H, {}, 0); c.globalAlpha = 1; bouton(); return }
  const verse = niveauVerse(v.mix);
  if (v.etat === 'compose') gobelet(c, x, y1, L, H, v.mix, verse);
  else if (v.etat === 'prep') gobelet(c, x, y1, L, H, v.mix, verse + (0.86 - verse) * v.p, { jet: b.y + p.bec + b.h * 0.08 });
  else if (v.etat === 'pret') { const u = doux((URGENCE - v.p) / URGENCE); gobelet(c, x, y1, L, H, v.mix, 0.86 + 0.14 * u + (u > 0.6 ? 0.004 * Math.sin(t * 22) : 0), { bombe: u }); vapeur(c, x, y1 - H, L, t) }   // il gonfle jusqu'au bord avant de déborder
  else if (v.deborde) { const q = borne(d / DUREE_DEBORDEMENT); gobelet(c, x, y1, L, H, v.mix, 1, { bombe: 1 - 0.5 * q, coule: Math.max(0.01, q), gris: doux((q - 0.55) / 0.45) }) }
  else gobelet(c, x, y1, L, H, v.mix, 0.86, { gris: doux(d / 0.7) });   // mauvais mélange : il s'est rempli comme les autres, et se gâte une fois plein
  etiquette(c, v.mix, x, b.y + p.yr, b.l - 14, p.re);
  bouton();
}

function touche(c, b, i, n) {   // bouton d'un ingrédient ; n : 0, 1 ou 2 doses
  const { id, nom } = INGREDIENTS[i];
  c.drawImage(image(`touche-${Math.round(b.l)}-${Math.round(b.h)}`, b.l, b.h + 6, g => { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 8; g.shadowOffsetY = 7; rr(g, 1, 1, b.l - 2, b.h - 2, 14); g.fillStyle = lin(g, 0, 0, 0, b.h, [0, '#5d4338'], [0.12, '#4a332a'], [1, '#35231c']); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,225,200,.22)'; g.stroke() }), b.x, b.y, b.l, b.h + 6);
  if (n) { rr(c, b.x + 1, b.y + 1, b.l - 2, b.h - 2, 14); c.fillStyle = 'rgba(255,215,160,.16)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffe3b8'; c.stroke() }
  icone(c, id, b.x + b.l / 2, b.y + b.h * 0.37, b.h * 0.3); texte(c, nom, b.x + b.l / 2, b.y + b.h - 11, 13, TXT, 500);
  if (n) texte(c, '×' + n, b.x + b.l - 18, b.y + 16, 18, TXT, 700);
}

// Boîtes tactiles de l'écran `vue` (-1 machine gauche, 0 commandes, 1 machine droite).
// `centre` : les deux machines sont sous les commandes, sur un seul écran, sans onglets (bas niveaux) ; `nVerres` : verres affichés, pour les deux.
export function geometrie(l, h, { vue, nCommandes, nVerres, centre = false }) {
  const m = 10, g = 8, bas = centre ? h - 10 : h - 74, G = { onglets: [], rails: [], tickets: [], verres: [], ingredients: [], machines: [] };
  if (!centre) G.onglets = [-1, 0, 1].map((v, i) => ({ v, x: m + i * ((l - 2 * m - 2 * g) / 3 + g), y: h - 64, l: (l - 2 * m - 2 * g) / 3, h: 54 }));
  const grille = (n, cols, y, hz, hMax, lMax = 1e9, x = m, larg = l - 2 * m) => {
    const rangs = Math.ceil(n / cols), L = Math.min(lMax, (larg - (cols - 1) * g) / cols), H = Math.min(hMax, L * 2.6, (hz - (rangs - 1) * g) / rangs);
    const x0 = x + (larg - cols * L - (cols - 1) * g) / 2, y0 = y + (hz - rangs * H - (rangs - 1) * g) / 2;
    return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (L + g), y: y0 + Math.floor(i / cols) * (H + g), l: L, h: H }));
  };
  let haut = 4;
  if (centre || vue === 0) {   // tickets sous leurs rails : rangées de 3, basses quand les machines sont dessous
    const cols = 3, rangs = Math.ceil(nCommandes / cols), L = (l - 2 * m - (cols - 1) * g) / cols, pas = centre ? Math.min(100, h * 0.145) : Math.min(200, (bas - 8) / rangs), y0 = centre ? 6 : 8 + Math.max(0, bas - 8 - rangs * pas) / 2;
    for (let r = 0; r < rangs; r++) G.rails.push({ x: 4, y: y0 + r * pas, l: l - 8 });
    G.tickets = Array.from({ length: nCommandes }, (_, i) => ({ x: m + (i % cols) * (L + g), y: y0 + Math.floor(i / cols) * pas + 11, l: L, h: pas - 21 }));
    if (!centre) return G;
    haut = y0 + rangs * pas + 2;
  }
  const hi = Math.min(64, h * 0.1), yi = bas - 2 * hi - g;
  G.ingredients = grille(6, 3, yi, 2 * hi + g, hi);
  const yv = haut + 8, hv = yi - 18 - haut - 8;
  if (centre) { const q = l / 2, n = nVerres / 2; G.machines = [0, 1].map(i => ({ x: i * q, l: q, haut, bas: yi - 10 })); G.verres = [0, 1].flatMap(i => grille(n, Math.min(2, n), yv, hv, 340, 150, i * q + 9, q - 18)) }
  else { G.machines = [{ x: 0, l, haut, bas: yi - 10 }]; G.verres = grille(nVerres, nVerres === 4 ? 2 : Math.min(3, nVerres), yv, hv, 340, 215) }
  return G;
}
export const dans = (b, x, y) => !!b && x >= b.x && x <= b.x + b.l && y >= b.y && y <= b.y + b.h;

// etat : { vue, centre, commandes: [mix], machines: { '-1': [verre], '1': [verre] } ou { 0: [verres des deux machines] } si centre, choisi: index | null, voyants: { '-1': n, '1': n }, alertes: { '-1': 'vite' | 'deborde' | null, '1': … }, rates: { '-1': bool, '1': bool } (verre débordé à jeter), t }
export function partie(c, l, h, e) {
  const verres = e.machines[e.vue] || [], geo = geometrie(l, h, { vue: e.vue, centre: e.centre, nCommandes: e.commandes.length, nVerres: verres.length });
  geo.tickets.forEach((b, i) => ticket(c, b, e.commandes[i], i));
  geo.rails.forEach(r => rail(c, r));
  geo.machines.forEach(m => machine(c, m.x, m.l, m.haut, m.bas));
  geo.verres.forEach((b, i) => verre(c, b, verres[i], e.t, { choisi: e.choisi === i }));
  const cv = verres[e.choisi], modif = cv && (cv.etat === 'vide' || cv.etat === 'compose');
  geo.ingredients.forEach((b, i) => { const n = modif ? cv.mix[INGREDIENTS[i].id] || 0 : 0, plein = modif && !n && dosesDe(cv.mix) >= MAX_DOSES;
    c.globalAlpha = modif && !plein ? 1 : 0.5; touche(c, b, i, n); c.globalAlpha = 1 });
  geo.onglets.forEach(b => {
    const ici = b.v === e.vue, a = b.v && !ici ? e.alertes[b.v] : null, coul = a === 'deborde' ? ERR : a === 'vite' ? VITE : null;   // une machine qu'on ne voit pas appelle
    if (coul) {   // l'onglet entier et le bord de l'écran de ce côté
      const f = a === 'vite' ? 0.45 + 0.55 * battre(e.t) : 1, bord = b.v < 0 ? 0 : l; c.save(); c.globalAlpha = 0.6 * f; c.fillStyle = lin(c, bord, 0, bord ? l - 44 : 44, 0, [0, coul], [1, coul + '00']); c.fillRect(bord ? l - 44 : 0, 0, 44, h); c.restore();
    }
    c.fillStyle = ici ? '#f3e8d4' : '#2c1c16'; rr(c, b.x, b.y, b.l, b.h, 14); c.fill(); if (coul) { c.save(); c.globalAlpha = a === 'vite' ? 0.55 + 0.45 * battre(e.t) : 1; c.fillStyle = coul; c.fill(); c.restore() }
    const n = b.v ? e.voyants[b.v] : 0; c.lineWidth = n && !coul ? 3 : 1; c.strokeStyle = n && !coul ? OK : 'rgba(255,225,200,.2)'; c.stroke();
    const mot = a === 'deborde' ? 'Débordé' : a === 'vite' ? 'Vite !' : b.v ? 'Machine' : 'Commandes'; texte(c, b.v < 0 ? '◀ ' + mot : b.v ? mot + ' ▶' : mot, b.x + b.l / 2, b.y + b.h / 2 + 1, 16, ici ? ENCRE : coul ? '#0a1322' : TXT, coul ? 700 : 600);
    if (n) pastille(c, b.x + (b.v < 0 ? 12 : b.l - 12), b.y + 2, 13, n, OK);
    if (b.v && !ici && e.rates[b.v]) pastille(c, b.x + (b.v < 0 ? b.l - 14 : 14), b.y + 2, 12, '✕', ERR);   // un verre débordé attend d'être jeté
  });
  return geo;
}

const DEMO = { cafe: 2, lait: 1 };
function cycle(t) { const q = t % 5; return q < 3 ? { mix: DEMO, etat: 'prep', p: q / 3 } : { mix: DEMO, etat: 'pret', p: 1 - (q - 3) / 4 } }
function perdu(t) { const q = t % 5.5; return q < 2 ? { mix: DEMO, etat: 'pret', p: 0.5 * (1 - q / 2) } : { mix: DEMO, etat: 'rate', deborde: true, d: q - 2 } }

// Cartes de la maquette : 0+ animations, 100+ états, 200+ tutoriel.
export function variante(c, l, h, k, t) {
  const b = { x: l * 0.2, y: h * 0.06, l: l * 0.6, h: h * 0.88 }, q = t % 4;
  if (k < 3) return verre(c, b, k === 0 ? cycle(t) : k === 1 ? perdu(t) : q < 2 ? { mix: DEMO, etat: 'prep', p: q / 2 } : { mix: DEMO, etat: 'rate', d: q - 2 }, t);
  if (k >= 100 && k < 200) return verre(c, b, [{ mix: {}, etat: 'vide' }, { mix: DEMO, etat: 'compose' }, { mix: DEMO, etat: 'prep', p: 0.6 }, { mix: DEMO, etat: 'pret', p: 0.7 }, { mix: DEMO, etat: 'pret', p: 0.2 }, { mix: DEMO, etat: 'rate', deborde: true }, { mix: DEMO, etat: 'rate' }][k - 100], t);
  if (k === 200) { [{ cafe: 1 }, { lait: 2 }, DEMO].forEach((m, i) => ticket(c, { x: l * (0.05 + i * 0.31), y: h * 0.2, l: l * 0.28, h: h * 0.6 }, m, i)); rail(c, { x: l * 0.02, y: h * 0.2 - 11, l: l * 0.96 }); return }
  const g = { x: l * 0.06, y: h * 0.06, l: l * 0.42, h: h * 0.88 };
  if (k === 201) { verre(c, g, { mix: q < 1 ? {} : q < 2 ? { cafe: 1 } : q < 3 ? { cafe: 2 } : DEMO, etat: q < 1 ? 'vide' : 'compose' }, t, { choisi: true });
    [0, 1].forEach(i => touche(c, { x: l * 0.56, y: h * (0.17 + i * 0.36), l: l * 0.36, h: h * 0.3 }, i, i ? +(q >= 3) : Math.min(2, Math.floor(q)))); return }
  verre(c, g, { mix: DEMO, etat: 'pret', p: 0.8 }, t);
  verre(c, { ...g, x: l * 0.52 }, perdu(t), t);
}

// Tuile du hub (102 × 84) : un verre se remplit, puis fume.
export function vignette(c, l, h, t) {
  fond(c, l, h); const p = Math.min(1, (t % 3.6) / 2.2), H = h * 0.6, y1 = h * 0.86;
  gobelet(c, l / 2, y1, H * 0.78, H, { cafe: 2, lait: 1, caramel: 1 }, 0.08 + 0.84 * p, { jet: p < 1 ? -2 : 0 });
  if (p === 1) { vapeur(c, l / 2, y1 - H, H * 0.78, t); pastille(c, l / 2 + H * 0.5, y1 - H + 3, 9, '✓', OK) }
}

// Retour d'une action : « ✓ +610 », « ✕ Débordé », sur un cartouche qui monte et s'efface ; q : 0 à 1.
export function retour(c, x, y, ok, mot, q) {
  c.save(); c.globalAlpha = 1 - doux((q - 0.6) / 0.4); c.font = `700 19px ${COULEURS.police}`;
  const l = c.measureText(mot).width + 22, yy = y - 26 * doux(q); rr(c, x - l / 2, yy - 17, l, 34, 12); c.fillStyle = 'rgba(16,8,5,.86)'; c.fill();
  texte(c, mot, x, yy + 1, 19, ok ? OK : ERR, 700); c.restore();
}
// Annonce au milieu de l'écran : « Prêt ? », « Niveau 4 » et une ligne dessous.
export function annonce(c, l, h, titre, sous = '', a = 1) {
  const H = sous ? 104 : 72, y = h * 0.42; c.save(); c.globalAlpha = a; rr(c, 22, y - H / 2, l - 44, H, 20); c.fillStyle = 'rgba(16,8,5,.9)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffe3b8'; c.stroke();
  texte(c, titre, l / 2, sous ? y - 18 : y + 1, 32, TXT, 700, l - 70); if (sous) texte(c, sous, l / 2, y + 24, 17, '#ffd9a0', 500, l - 64); c.restore();
}

// Menus : trois verres sur le comptoir, qui se remplissent tour à tour puis fument.
const MENU = [{ cafe: 2, lait: 1 }, { chocolat: 1, lait: 2, chantilly: 1 }, { caramel: 1, cafe: 1, vanille: 1 }];
export function decor(c, l, h, t) {
  fond(c, l, h); const L = Math.min(l * 0.2, h * 0.3), H = L / 0.74, y = h * 0.83;
  MENU.forEach((mix, i) => { const x = l * (0.22 + i * 0.28), q = ((t + 9 - i * 3) % 9) / 9, p = borne(q / 0.35), fin = doux((q - 0.92) / 0.08);
    gobelet(c, x, y, L, H, mix, (0.06 + 0.82 * p) * (1 - fin), { jet: p < 1 ? -4 : 0 }); if (p === 1 && !fin) vapeur(c, x, y - H, L, t + i) });
}

// L'objet des vies : une tasse sur sa soucoupe, dans un carré de 24 × 24.
export const VIE = 'M3 6h13.5v1.6h1.3a3.4 3.4 0 0 1 0 6.8h-1.7A5.6 5.6 0 0 1 11 18H8.5A5.5 5.5 0 0 1 3 12.5zM16.5 9.6v2.8h1.3a1.4 1.4 0 0 0 0-2.8zM2.5 19.5H17v1.7H2.5z';
