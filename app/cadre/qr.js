// Générateur de QR code (ISO 18004), sans dépendance : mode octets (UTF-8), correction L ou M, versions 1 à 40.
// Suit l'algorithme de référence de Nayuki (domaine public pour la méthode). Sortie : SVG en chaîne.

const ECC = { L: { bits: 1, mots: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  blocs: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
  M: { bits: 0, mots: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  blocs: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] } };

const modulesBruts = v => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36 }
  return r;
};
const motsDonnees = (v, e) => Math.floor(modulesBruts(v) / 8) - ECC[e].mots[v] * ECC[e].blocs[v];

const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x } return z };
function diviseur(d) {
  const r = new Array(d).fill(0); r[d - 1] = 1; let racine = 1;
  for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], racine); if (j + 1 < d) r[j] ^= r[j + 1] } racine = mul(racine, 2) }
  return r;
}
function reste(donnees, div) {
  const r = new Array(div.length).fill(0);
  for (const b of donnees) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f) }) }
  return r;
}

function alignements(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, pas = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, r = [6];
  for (let p = v * 4 + 10; r.length < n; p -= pas) r.splice(1, 0, p);
  return r;
}

const FAUX = [[0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0]].map(f => f.map(Boolean));
const MASQUES = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];

// Renvoie la matrice (tableau de lignes de booléens, true = noir) du texte, ou lève une erreur s'il est trop long.
export function matriceQR(texte, e = 'M') {
  const octets = [...new TextEncoder().encode(texte)];
  let v = 1;
  for (; v <= 40; v++) if (4 + (v < 10 ? 8 : 16) + octets.length * 8 <= motsDonnees(v, e) * 8) break;
  if (v > 40) throw new Error('texte trop long pour un QR code');
  // Données : mode octets, longueur, octets, terminateur, remplissage.
  const bits = [], ajouter = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1) };
  ajouter(4, 4); ajouter(octets.length, v < 10 ? 8 : 16); octets.forEach(o => ajouter(o, 8));
  const cap = motsDonnees(v, e) * 8;
  ajouter(0, Math.min(4, cap - bits.length)); ajouter(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) ajouter(p, 8);
  const mots = []; for (let i = 0; i < bits.length; i += 8) mots.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // Correction d'erreurs par blocs, puis entrelacement.
  const nb = ECC[e].blocs[v], lc = ECC[e].mots[v], brut = Math.floor(modulesBruts(v) / 8);
  const courts = nb - (brut % nb), lcourt = Math.floor(brut / nb), div = diviseur(lc), blocs = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = mots.slice(k, k + lcourt - lc + (i < courts ? 0 : 1)); k += d.length;
    const c = reste(d, div); if (i < courts) d.push(0); blocs.push(d.concat(c));
  }
  const flux = [];
  for (let i = 0; i < blocs[0].length; i++) blocs.forEach((b, j) => { if (i !== lcourt - lc || j >= courts) flux.push(b[i]) });
  // Motifs fixes.
  const t = v * 4 + 17, m = Array.from({ length: t }, () => new Array(t).fill(false)), fixe = Array.from({ length: t }, () => new Array(t).fill(false));
  const poser = (x, y, n) => { m[y][x] = n; fixe[y][x] = true };
  for (let i = 0; i < t; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0) }
  [[3, 3], [t - 4, 3], [3, t - 4]].forEach(([cx, cy]) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < t && y >= 0 && y < t) poser(x, y, d !== 2 && d !== 4);
    }
  });
  const al = alignements(v), na = al.length;
  al.forEach((ay, i) => al.forEach((ax, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = masque => {
    const d = (ECC[e].bits << 3) | masque; let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(i));
    poser(8, 7, bit(6)); poser(8, 8, bit(7)); poser(7, 8, bit(8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) poser(t - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) poser(8, t - 15 + i, bit(i));
    poser(8, t - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const n = ((b >>> i) & 1) === 1, a = t - 11 + (i % 3), c = Math.floor(i / 3); poser(a, c, n); poser(c, a, n) }
  }
  // Placement en zigzag.
  let i = 0;
  for (let droite = t - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let vert = 0; vert < t; vert++) for (let j = 0; j < 2; j++) {
      const x = droite - j, y = ((droite + 1) & 2) === 0 ? t - 1 - vert : vert;
      if (!fixe[y][x] && i < flux.length * 8) { m[y][x] = ((flux[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++ }
    }
  }
  // Masque : le moins pénalisé (séries, blocs 2×2, équilibre).
  const appliquer = k => { for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (!fixe[y][x] && MASQUES[k](x, y)) m[y][x] = !m[y][x] };
  const penalite = () => {
    let p = 0, noirs = 0;
    for (let a = 0; a < t; a++) for (const ligne of [true, false]) {
      let n = 0, prec = null;
      for (let b = 0; b < t; b++) { const c = ligne ? m[a][b] : m[b][a]; if (c === prec) { n++; if (n === 5) p += 3; else if (n > 5) p++ } else { prec = c; n = 1 } }
      // Faux motifs de repérage (1:1:3:1:1 bordé de 4 clairs) : ils trompent les lecteurs.
      const lu = b => (b < 0 || b >= t ? false : ligne ? m[a][b] : m[b][a]);
      for (let b = -4; b < t; b++) for (const f of FAUX) if (f.every((x, k) => lu(b + k) === x)) p += 40;
    }
    for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
      if (m[y][x]) noirs++;
      if (x < t - 1 && y < t - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    }
    return p + Math.floor(Math.abs(noirs * 20 - t * t * 10) / (t * t)) * 10;
  };
  let meilleur = 0, min = Infinity;
  for (let k = 0; k < 8; k++) { appliquer(k); format(k); const p = penalite(); if (p < min) { min = p; meilleur = k } appliquer(k) }
  appliquer(meilleur); format(meilleur);
  return m;
}

// SVG noir sur blanc, marge de 4 modules (zone de silence).
export function svgQR(texte, { e = 'M', classe = 'qr', titre = '' } = {}) {
  const m = matriceQR(texte, e), t = m.length + 8;
  let d = '';
  m.forEach((ligne, y) => ligne.forEach((n, x) => { if (n) d += `M${x + 4} ${y + 4}h1v1h-1z` }));
  return `<svg class="${classe}" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges" role="img" aria-label="${titre || 'QR code'}"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
