// Filon : rendu Canvas 2D (mine, gemmes, wagonnets bâchés, lampe de mineur). Sert à la maquette puis au jeu.
export const ROSE = '#ff8fa8';
const TAU = Math.PI * 2, borne = x => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t, doux = x => x * x * (3 - 2 * x);

// Roche : relief calculé une fois par taille, éclairé d'en haut à droite (la lampe).
const roches = new Map();
function roche(l, h) {
  const cle = Math.round(l) + 'x' + Math.round(h); if (roches.has(cle)) return roches.get(cle);
  const L = Math.ceil(l / 2), H = Math.ceil(h / 2), k = document.createElement('canvas'); k.width = L; k.height = H;
  const c = k.getContext('2d'), im = c.createImageData(L, H), z = new Float32Array((L + 1) * (H + 1));
  const al = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
  const bruit = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = doux(x - i), v = doux(y - j); return mix(mix(al(i, j), al(i + 1, j), u), mix(al(i, j + 1), al(i + 1, j + 1), u), v) };
  for (let y = 0; y <= H; y++) for (let x = 0; x <= L; x++) {
    let s = 0, a = 1, f = 1 / 46;
    for (let o = 0; o < 5; o++) { s += a * Math.abs(bruit(x * f + y * f * 0.35 + o * 9, y * f * 1.5 + o * 5) - 0.5); a *= 0.52; f *= 2.1 }
    z[y * (L + 1) + x] = s;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const i = y * (L + 1) + x, e = borne(0.42 + (z[i + 1] - z[i]) * 3.4 - (z[i + L + 1] - z[i]) * 4 + (z[i] - 0.45) * 0.35), j = (y * L + x) * 4;
    im.data[j] = 18 + 98 * e; im.data[j + 1] = 16 + 84 * e; im.data[j + 2] = 16 + 72 * e; im.data[j + 3] = 255;
  }
  c.putImageData(im, 0, 0); if (roches.size > 12) roches.clear(); roches.set(cle, k); return k;
}
export function fond(c, l, h) {
  c.imageSmoothingEnabled = true; c.drawImage(roche(l, h), 0, 0, l, h);
  const g = c.createRadialGradient(l * 0.6, h * 0.45, h * 0.1, l * 0.5, h * 0.5, Math.max(l, h) * 0.75);
  g.addColorStop(0, 'rgba(6,5,7,.25)'); g.addColorStop(1, 'rgba(6,5,7,.72)'); c.fillStyle = g; c.fillRect(0, 0, l, h);
}

// 8 formes de pierres, chacune avec sa teinte (paires forme / teinte choisies pour rester distinctes sans la couleur, fiche §2) ; 4 tailles : 0 brillant, 1 à degrés, 2 cabochon, 3 damier.
const tour = (n, f) => Array.from({ length: n }, (_, i) => f(i * TAU / n));
const bords = (pts, m, galbe = 0) => pts.flatMap(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return Array.from({ length: m }, (_, k) => { const t = k / m, b = 1 + galbe * 4 * t * (1 - t); return [mix(x, u, t) * b, mix(y, v, t) * b] }) });
const FORMES = [
  { nom: 'Rubis rond', t: [350, 78], p: tour(16, a => [Math.sin(a) * 0.94, -Math.cos(a) * 0.94]) },
  { nom: 'Saphir carré', t: [220, 76], p: bords([[-0.84, -0.84], [0.84, -0.84], [0.84, 0.84], [-0.84, 0.84]], 4, 0.05) },
  { nom: 'Émeraude rectangle', t: [152, 66], p: bords([[-0.42, -1], [0.42, -1], [0.7, -0.72], [0.7, 0.72], [0.42, 1], [-0.42, 1], [-0.7, 0.72], [-0.7, -0.72]], 2) },
  { nom: 'Améthyste poire', t: [276, 58], p: tour(16, a => [Math.sin(a) * Math.sin(a / 2) * 0.98, -Math.cos(a)]) },
  { nom: 'Topaze ovale', t: [38, 88], p: tour(16, a => [Math.sin(a) * 0.72, -Math.cos(a)]) },
  { nom: 'Diamant hexagone', t: [205, 14], p: bords(tour(6, a => [Math.cos(a), Math.sin(a)]), 2) },
  { nom: 'Aigue-marine navette', t: [184, 62], p: tour(16, a => [Math.sign(Math.sin(a)) * Math.sin(a) ** 2 * 0.56, -Math.cos(a)]) },
  { nom: 'Tourmaline triangle', t: [322, 66], p: bords([[0, -1], [0.94, 0.68], [-0.94, 0.68]], 4, 0.16) }
];
export const NOMS = FORMES.map(f => f.nom), TAILLES = ['brillant', 'à degrés', 'cabochon', 'damier'];

export function gemme(c, x, y, r, { f, v }, a = 1) {
  if (a <= 0) return;
  const { t: [te, sa], p } = FORMES[f], n = p.length, clair = sa < 20 ? 16 : 0;
  const ton = q => `hsl(${te} ${sa}% ${Math.round(mix(12, 80, borne(q)) + clair * q)}%)`;
  const k = r / 1, face = (pts, q) => { c.beginPath(); pts.forEach(([u, w], i) => c[i ? 'lineTo' : 'moveTo'](u * k, w * k)); c.closePath(); c.fillStyle = c.strokeStyle = ton(q); c.lineWidth = 0.4; c.fill(); c.stroke() };
  const ech = (i, s) => [p[(i + n) % n][0] * s, p[(i + n) % n][1] * s];
  const lum = (pts, s) => { let u = 0, w = 0; for (const q of pts) { u += q[0]; w += q[1] } const m = Math.hypot(u, w) || 1; return 0.42 + s * (u / m * 0.45 - w / m * 0.75) };
  c.save(); c.globalAlpha *= a; c.translate(x, y); c.lineJoin = 'round';
  if (v === 0) {
    for (let i = 0; i < n; i += 2) {
      const b1 = [ech(i, 1), ech(i + 1, 1), ech(i + 1, 0.76)], b2 = [ech(i + 1, 1), ech(i + 2, 1), ech(i + 1, 0.76)];
      const c1 = [ech(i, 1), ech(i + 1, 0.76), ech(i, 0.5), ech(i - 1, 0.76)], e1 = [ech(i, 0.5), ech(i + 1, 0.76), ech(i + 2, 0.5)];
      face(b1, lum(b1, 0.36) - 0.08); face(b2, lum(b2, 0.36) + 0.1); face(c1, lum(c1, 0.48)); face(e1, lum(e1, 0.3) + 0.2);
    }
    const t = []; for (let i = 0; i < n; i += 2) t.push(ech(i, 0.5)); face(t, 0.52);
    for (let i = 0; i < n; i += 4) face([[0, 0], ech(i, 0.5), ech(i + 2, 0.5)], 0.42 + 0.2 * ((i / 4) % 2));
  } else if (v === 1) {
    [[1, 0.78, 0.4], [0.78, 0.56, 0.3], [0.56, 0.34, 0.45]].forEach(([s1, s2, w], q) => { for (let i = 0; i < n; i++) { const t = [ech(i, s1), ech(i + 1, s1), ech(i + 1, s2), ech(i, s2)]; face(t, lum(t, w) + (q === 1 ? 0.12 : -0.04)) } });
    face(p.map(([u, w]) => [u * 0.34, w * 0.34]), 0.72);
  } else {
    c.beginPath(); for (let i = 0; i <= n; i++) { const [u, w] = ech(i, 1); c[i ? 'lineTo' : 'moveTo'](u * k, w * k) } c.closePath(); c.save(); c.clip();
    if (v === 2) {
      const g = c.createRadialGradient(r * 0.25, -r * 0.35, r * 0.05, 0, 0, r * 1.05); g.addColorStop(0, ton(0.8)); g.addColorStop(0.45, ton(0.45)); g.addColorStop(0.85, ton(0.16)); g.addColorStop(1, ton(0.4));
      c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(r * 0.17, -r * 0.45, r * 0.17, r * 0.09, 0.5, 0, TAU); c.fill();
    } else {
      const s = r * 0.42; c.rotate(Math.PI / 4);
      for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) { c.fillStyle = ton((i + j) % 2 ? 0.2 : 0.66 - j * 0.06); c.fillRect(i * s, j * s, s + 0.4, s + 0.4) }
    }
    c.restore();
  }
  c.beginPath(); p.forEach(([u, w], i) => c[i ? 'lineTo' : 'moveTo'](u * k, w * k)); c.closePath(); c.strokeStyle = ton(0.92); c.globalAlpha *= 0.8; c.lineWidth = Math.max(0.8, r * 0.035); c.stroke();
  c.restore();
}

// Wagonnet plat ; y : dessus des rails, r : rayon de la gemme qu'il porte. bache : 0 (découvert) à 1.
function wagon(c, x, y, r, bache, eclaire) {
  const w = r * 1.35, e = mix(0.35, 1, eclaire), g = (a, b) => `rgb(${a.map((q, i) => Math.round(mix(q, b[i], e))).join()})`;
  const roue = r * 0.2, haut = y - roue * 2 - r * 0.24;
  c.fillStyle = '#0b0a0b'; c.strokeStyle = g([44, 40, 40], [128, 116, 106]); c.lineWidth = Math.max(1, r * 0.06);
  for (const s of [-0.62, 0.62]) { c.beginPath(); c.arc(x + s * w, y - roue, roue, 0, TAU); c.fill(); c.stroke() }
  const m = c.createLinearGradient(0, haut, 0, haut + r * 0.3); m.addColorStop(0, g([62, 54, 50], [158, 138, 118])); m.addColorStop(1, g([26, 23, 23], [66, 56, 50]));
  c.fillStyle = m; c.fillRect(x - w, haut, w * 2, r * 0.3);
  if (bache > 0) {
    const h = r * 1.75 * bache; c.save(); c.globalAlpha *= Math.min(1, bache * 1.6);
    const t = c.createLinearGradient(x - w, 0, x + w, 0); t.addColorStop(0, g([22, 20, 21], [52, 45, 41])); t.addColorStop(0.65, g([58, 52, 49], [122, 106, 91])); t.addColorStop(1, g([30, 27, 27], [72, 62, 54]));
    c.fillStyle = t; c.beginPath(); c.moveTo(x - w * 0.96, haut + 1); c.bezierCurveTo(x - w * 0.86, haut - h * 0.7, x - w * 0.5, haut - h, x - w * 0.05, haut - h * 0.97); c.bezierCurveTo(x + w * 0.5, haut - h * 1.03, x + w * 0.84, haut - h * 0.66, x + w * 0.96, haut + 1); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(0.8, r * 0.05);
    for (const s of [-0.5, 0.1, 0.58]) { c.beginPath(); c.moveTo(x + s * w * 0.55, haut - h * 0.86); c.quadraticCurveTo(x + s * w * 1.05, haut - h * 0.5, x + s * w * 1.15, haut); c.stroke() }
    c.restore();
  }
  return haut;
}

// Lampe de mineur pendue au plafond ; k : force de la flamme (0 à 1).
export function lampe(c, x, y, s, k, t = 0) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.1) * 0.035); c.scale(s, s); c.lineJoin = 'round';
  c.strokeStyle = '#6d6258'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 0.45); c.stroke();
  c.beginPath(); c.arc(0, 0.72, 0.3, Math.PI, 0); c.stroke();
  const m = c.createLinearGradient(-0.5, 0, 0.5, 0); m.addColorStop(0, '#3f2d17'); m.addColorStop(0.4, '#c79a54'); m.addColorStop(0.6, '#8a6531'); m.addColorStop(1, '#2f2111');
  c.fillStyle = k > 0.03 ? `rgba(255,${Math.round(150 + 70 * k)},${Math.round(70 + 90 * k)},${0.12 + 0.5 * k})` : 'rgba(60,62,70,.45)'; c.fillRect(-0.34, 1.02, 0.68, 0.72);
  if (k > 0.03) { const f = 0.24 + 0.24 * k + 0.02 * Math.sin(t * 17); c.fillStyle = k > 0.6 ? '#fff6d8' : '#ffc56b'; c.beginPath(); c.moveTo(0, 1.7 - f * 1.3); c.quadraticCurveTo(0.17, 1.62, 0, 1.72); c.quadraticCurveTo(-0.17, 1.62, 0, 1.7 - f * 1.3); c.fill() }
  c.strokeStyle = '#4a3820'; c.lineWidth = 0.05; for (const q of [-0.36, 0.36]) { c.beginPath(); c.moveTo(q, 1); c.lineTo(q, 1.76); c.stroke() }
  c.fillStyle = m; c.beginPath(); c.moveTo(-0.24, 0.72); c.lineTo(0.24, 0.72); c.lineTo(0.44, 1.03); c.lineTo(-0.44, 1.03); c.closePath(); c.fill();
  c.fillRect(-0.44, 1.74, 0.88, 0.34); c.restore();
}

// Fumée d'une lampe qui vient de s'éteindre (q : 0 à 1).
function fumee(c, x, y, q) {
  if (q <= 0 || q >= 1) return;
  for (let i = 0; i < 7; i++) { const v = q * 1.5 - i * 0.07; if (v <= 0) continue; c.fillStyle = `rgba(200,192,186,${0.3 * (1 - q) * borne(v * 5)})`; c.beginPath(); c.arc(x + Math.sin(v * 6 + i) * 6 * v, y - v * 34, 3 + v * 8, 0, TAU); c.fill() }
}

function rails(c, x, l, y) {
  c.fillStyle = '#2b221c'; for (let u = x + 8; u < x + l; u += 26) c.fillRect(u, y + 3, 15, 5);
  c.fillStyle = '#665d57'; c.fillRect(x, y, l, 2.5);
}

// Circuit à sens unique : lampe (haut droite) → ascenseur de droite, qui descend → ligne du bas, vers la gauche → ascenseur de gauche, qui monte → réponse (haut gauche) → sortie.
// Les n − 1 gemmes en attente gardent la même taille ; au-delà de 3, chaque ascenseur gagne un étage toutes les 2 gemmes (3 étages pour n = 10).
const etages = n => Math.max(0, Math.ceil((n - 4) / 2)), HAUT = 164;
export const hauteur = n => HAUT + 96 + 52 * etages(n) + 14;

// o : { x, l, y (haut), gemmes, cur, n, av (0 à 1, défilement), depuis (s depuis l'arrivée), montre (s avant la bâche, Infinity : jamais),
//       revele (0 à 1 : bâche de la réponse levée), referme (nouvelle gemme encore découverte au départ), fantomes (true | 'reponse'), marque ('ok' | 'non'), muet (sans libellés), flamme (Abîme : lampes encore allumées sur 3, éteintes de gauche à droite), souffle (0 à 1 : la dernière perdue s'éteint), t, police }
export function galerie(c, o) {
  const { x, l, y, gemmes, cur, n, av = 1, t = 0, depuis = 9, montre = 1.2, police = 'Fredoka,system-ui,sans-serif' } = o;
  const bloc = Math.min(136, (l - 46) / 2), xg = x + bloc / 2, xv = x + l - bloc / 2, xm = x + l / 2, G = 31, rf = 19;
  const f = etages(n), m = n - 1, jeu = cur >= n, s1 = y + HAUT, s2 = s1 + 96 + 52 * f, H = hauteur(n);
  const sols = Array.from({ length: f }, (_, i) => s1 + (s2 - s1) * (i + 1) / (f + 1));
  const A = [[xv, s1], ...sols.map(s => [xv, s]), [xv, s2], [xm, s2], [xg, s2], ...sols.map(s => [xg, s]).reverse(), [xg, s1]], bas = f + 2, fin = A.length - 1;
  const file = []; for (let k = m >> 1; k >= 1; k--) file.push(bas - k); if (m % 2) file.push(bas); for (let k = 1; k <= m >> 1; k++) file.push(bas + k);
  c.save(); c.beginPath(); c.rect(x - 12, y - 4, l + 24, H + 8); c.clip();
  c.beginPath(); c.rect(x - 12, y + 24, l + 24, HAUT - 14); c.rect(x - 12, s2 - 62, l + 24, 74);
  if (s2 - 62 > s1 + 10) for (const u of [xg, xv]) c.rect(u - 37, s1 + 10, 74, s2 - s1 - 72);
  const g = c.createLinearGradient(0, y + 24, 0, y + H); g.addColorStop(0, 'rgba(3,3,4,.9)'); g.addColorStop(0.2, 'rgba(6,5,6,.68)'); g.addColorStop(0.6, 'rgba(4,4,5,.82)'); g.addColorStop(1, 'rgba(5,4,5,.72)'); c.fillStyle = g; c.fill();
  c.strokeStyle = '#4d453f'; c.lineWidth = 1.5; for (const u of [xg, xv]) for (const d of [-34, 34]) { c.beginPath(); c.moveTo(u + d, s1 + 3); c.lineTo(u + d, s2); c.stroke() }
  c.fillStyle = '#665d57'; for (const s of sols) for (const u of [xg, xv]) c.fillRect(u - 34, s, 68, 2.5);
  rails(c, x - 12, l + 24, s1); rails(c, x - 12, l + 24, s2);
  // la lampe s'avive à l'arrivée d'une gemme, puis baisse quand la bâche tombe ; jamais éteinte, sauf en Abîme
  const cache = borne((depuis - montre) / 0.3), k = (cur < gemmes.length ? mix(0.35, mix(1, 0.4, cache), borne(depuis / 0.2)) : 0.35) * (0.97 + 0.03 * Math.sin(t * 13));
  const lueur = (u, w, ray, a) => { const q = c.createRadialGradient(u, w, 2, u, w, ray); q.addColorStop(0, `rgba(255,196,120,${a})`); q.addColorStop(0.45, `rgba(214,132,62,${a * 0.38})`); q.addColorStop(1, 'rgba(120,60,20,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = q; c.fillRect(u - ray, w - ray, ray * 2, ray * 2); c.globalCompositeOperation = 'source-over' };
  // lampes : une seule (Niveaux), ou trois en Abîme ; celle de droite éclaire la gemme à retenir et s'éteint la dernière
  const abime = o.flamme != null, souffle = o.souffle ?? 1;
  const force = i => !abime ? (i === 2 ? k : 0) : i >= 3 - o.flamme ? (i === 2 ? k : 0.78 + 0.03 * Math.sin(t * 11 + i * 2)) : i === 2 - o.flamme ? 0.78 * (1 - souffle) : 0;
  const LAMPES = [xg, xm, xv].map((u, i) => ({ u, i, k: force(i) }));
  if (abime) { c.fillStyle = `rgba(2,2,4,${0.16 * (3 - o.flamme - (o.flamme < 3 ? 1 - souffle : 0))})`; c.fillRect(x - 12, y + 24, l + 24, H) }
  for (const a of LAMPES) if (a.k > 0) lueur(a.u, y + 74, a.i === 2 ? 125 : 105, (a.i === 2 ? 0.62 : 0.4) * a.k);
  if (o.revele) lueur(xg, s1 - 52, 84, 0.45 * o.revele);
  // un cran du circuit, en passant par les arrêts intermédiaires
  const suivre = (pts, q) => { const d = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1])); let u = q * d.reduce((a, b) => a + b, 0), i = 0; while (i < d.length - 1 && u > d[i]) u -= d[i++]; const z = d[i] ? Math.min(1, u / d[i]) : 1; return [mix(pts[i][0], pts[i + 1][0], z), mix(pts[i][1], pts[i + 1][1], z)] };
  const phase = (a, b) => doux(borne((av - a) / (b - a))), pasPhase = Math.min(0.06, 0.3 / Math.max(1, m)), rang = i => phase(0.12 + pasPhase * i, 0.64 + pasPhase * i);
  const place = r => {
    let q, a, R = [G, G];
    if (r === 0) { q = phase(0.55, 1); a = [[x + l + 70, s1], [xv, s1]] }
    else if (r === -n - 1) { q = phase(0, 0.35); a = [[xg, s1], [x - 80, s1]] }
    else if (n === 1) { q = phase(0.1, 0.8); a = [[xv, s1], [xg, s1]] }
    else if (r === -1) { q = rang(m); a = A.slice(0, file[0] + 1); R = [G, rf] }
    else if (r === -n) { q = phase(0.08, 0.62); a = A.slice(file[m - 1], fin + 1); R = [rf, G] }
    else { q = rang(m + 1 + r); a = A.slice(file[-r - 2], file[-r - 1] + 1); R = [rf, rf] }
    const [u, w] = suivre(a, q); return { x: u, s: w, r: mix(R[0], R[1], q) };
  };
  for (let i = Math.max(0, cur - n - 1); i <= Math.min(gemmes.length - 1, cur); i++) {
    const r = i - cur, q = place(r), rep = r === -n && jeu;
    const vu = r === 0 ? 1 - cache : rep ? +o.revele || 0 : r === -n - 1 ? borne(1 - av * 5) : r === -1 && o.referme ? borne(1 - av * 5) : 0;
    if (q.s > s1 + 1 && q.s < s2 - 1) { c.fillStyle = '#8b7d70'; c.fillRect((q.x > xm ? xv : xg) - 33, q.s, 66, 4) }   // plateau de l'ascenseur
    const haut = wagon(c, q.x, q.s, q.r, 1 - vu, Math.max(vu * (r === 0 ? k : 1), r === 0 || rep ? 0.5 : 0.3));
    if (vu > 0) gemme(c, q.x, haut - q.r * 0.96, q.r * 0.94, gemmes[i], vu);
    else if (o.fantomes && (o.fantomes !== 'reponse' || rep)) gemme(c, q.x, haut - q.r * 0.8, q.r * 0.7, gemmes[i], 0.8);
    else if (rep && av >= 1) { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 32px ${police}`; c.fillText('?', q.x, haut - q.r * 0.8) }
  }
  for (const a of LAMPES) if (abime || a.i === 2) { lampe(c, a.u, y + 24, 23, a.k, t + a.i * 0.8); if (abime && a.i === 2 - o.flamme) fumee(c, a.u, y + 42, souffle) }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 16px ${police}`; c.fillStyle = '#ffe1e8';
  if (!o.muet) c.fillText('À retenir', xv, y + 11); c.globalAlpha = jeu ? 1 : 0.45; if (!o.muet) c.fillText(n === 1 ? 'Juste avant' : `Il y a ${n} coups`, xg, y + 11);
  c.strokeStyle = o.marque === 'ok' ? '#5fe0a0' : o.marque ? '#ff7a6b' : ROSE; c.lineWidth = 2; c.beginPath(); c.roundRect(xg - 58, s1 - 87, 116, 84, 12); c.stroke(); c.globalAlpha = 1;
  if (m && !o.muet) {
    c.font = `500 14px ${police}`; c.fillStyle = '#d8c6bd'; const yt = f ? s1 + 34 : s1 + 22; c.fillText('En attente', xm, yt);
    if (f) { c.fillStyle = '#a08e84'; for (const [d, a] of [[-26, 0], [0, -Math.PI / 2], [26, Math.PI]]) { c.save(); c.translate(xm + d, yt + 24); c.rotate(a); c.beginPath(); c.moveTo(0, -6); c.lineTo(6, 5); c.lineTo(-6, 5); c.closePath(); c.fill(); c.restore() } }
  }
  if (o.marque) { const ok = o.marque === 'ok'; c.fillStyle = ok ? '#5fe0a0' : '#ff7a6b'; c.beginPath(); c.arc(xm, s1 - 54, 18, 0, TAU); c.fill(); c.fillStyle = '#1a0d12'; c.font = `700 21px ${police}`; c.fillText(ok ? '✓' : '✕', xm, s1 - 53) }
  c.restore();
}

// ---- Animations d'Abîme (Survie). q : avancement de 0 à 1. ----
const lisse = (q, a, b) => doux(borne((q - a) / (b - a)));
const titre = (c, l, y, txt, a, police, taille = 34) => { c.save(); c.globalAlpha *= a; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${taille}px ${police}`; c.shadowColor = '#000'; c.shadowBlur = 14; c.fillStyle = '#ffe1e8'; c.fillText(txt, l / 2, y); c.restore() };

// Vies : casques de mineur (24 × 24), l'icône du bandeau ; une vie perdue reste en contour. Pas une lampe : dans la galerie, les lampes comptent les erreurs.
const CASQUE = 'M4 15.500a8 8.700 0 0 1 16 0H21a1.500 1.500 0 0 1 1.500 1.500v1.200a1.500 1.500 0 0 1-1.500 1.500H3a1.500 1.500 0 0 1-1.500-1.500V17A1.500 1.500 0 0 1 3 15.500ZM12 8.200a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 1.600a1.400 1.400 0 1 1 0 2.800 1.400 1.400 0 0 1 0-2.800Z';
export function vies(c, x, y, restantes, couleur = ROSE) {
  for (let i = 0; i < 3; i++) { c.save(); c.translate(x + i * 24, y); const d = new Path2D(CASQUE); if (i < restantes) { c.fillStyle = couleur; c.fill(d, 'evenodd') } else { c.strokeStyle = '#93a7c2'; c.lineWidth = 1.4; c.stroke(d) } c.restore() }
}

  // La cage descend dans le puits jusqu'à la galerie du niveau suivant (ou deux plus bas si un niveau est sauté).
export function descente(c, l, h, q, { de, a, t = 0, police }) {
    const n = a - de, P = h * 0.92, e = lisse(q, 0.06, 0.8), off = e * n * P, vit = Math.sin(Math.PI * borne((q - 0.06) / 0.74)), sol = h * 0.8, w = 64;
    const r = roche(l, h);
    for (let i = Math.floor(off / h); i * h - off < h; i++) { c.save(); c.translate(0, i * h - off); if (i % 2) { c.translate(0, h); c.scale(1, -1) } c.drawImage(r, 0, 0, l, h); c.restore() }
    c.fillStyle = 'rgba(6,5,7,.45)'; c.fillRect(0, 0, l, h);
    c.fillStyle = 'rgba(3,3,4,.86)'; c.fillRect(l / 2 - w, 0, 2 * w, h);
    c.fillStyle = '#4d453f'; for (const s of [-1, 1]) c.fillRect(l / 2 + s * (w - 7) - 1.5, 0, 3, h);
    for (let i = 0; i <= n; i++) {   // une galerie par niveau
      const y = sol + i * P - off; if (y < -40 || y > h + 130) continue;
      c.fillStyle = 'rgba(4,4,5,.88)'; c.fillRect(0, y - 92, l / 2 - w, 92); c.fillRect(l / 2 + w, y - 92, l / 2 - w, 92); rails(c, 0, l / 2 - w, y); rails(c, l / 2 + w, l / 2 - w, y);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = i === n ? '#ffe1e8' : '#a08e84'; c.font = `700 34px ${police}`; c.fillText(de + i, (l / 2 - w) / 2, y - 44); c.fillText(de + i, l - (l / 2 - w) / 2, y - 44);
    }
    const y = sol + Math.sin(t * 40) * 1.2 * vit, g = c.createRadialGradient(l / 2, y - 80, 4, l / 2, y - 80, 150); g.addColorStop(0, 'rgba(255,196,120,.6)'); g.addColorStop(0.5, 'rgba(214,132,62,.2)'); g.addColorStop(1, 'rgba(120,60,20,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, l, h); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#7b6e63'; c.lineWidth = 2; c.beginPath(); c.moveTo(l / 2, 0); c.lineTo(l / 2, y - 128); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#8b7d70'; c.strokeRect(l / 2 - 48, y - 126, 96, 126); c.fillStyle = '#8b7d70'; c.fillRect(l / 2 - 52, y - 2, 104, 6);
    lampe(c, l / 2, y - 125, 21, 1, t * (1 + vit)); wagon(c, l / 2, y - 3, 24, 1, 0.8);
    titre(c, l, h * 0.13, `Niveau ${a}`, lisse(q, 0.72, 0.9), police);
}

// Vie perdue. scene(c, options) dessine la galerie en cours ; geo : { xg, xv, s1, haut } en px.
  // La lampe vacille, s'éteint, fume, puis se rallume (reste éteinte à la dernière vie).
export function extinction(c, l, h, q, { scene, geo, derniere, t = 0 }) {
    scene(c, {}); const vac = q < 0.26 ? 0.4 * Math.sin(q / 0.26 * Math.PI) ** 2 : 0, noir = Math.max(vac, lisse(q, 0.24, 0.32) * (derniere ? 1 : 1 - lisse(q, 0.72, 0.95)));
    c.fillStyle = `rgba(3,3,5,${noir * 0.95})`; c.fillRect(0, 0, l, h);
    if (q > 0.27) {
      const u = q - 0.27, x = geo.xv, y = geo.haut + 24; c.lineCap = 'round';
      if (u < 0.12) { c.fillStyle = `rgba(255,120,50,${1 - u / 0.12})`; c.beginPath(); c.arc(x, y + 38, 3, 0, TAU); c.fill() }
      for (let i = 0; i < 16; i++) { const v = u * 2.2 - i * 0.045; if (v <= 0) continue; c.fillStyle = `rgba(190,184,180,${0.2 * borne(1.2 - v) * borne(v * 6)})`; c.beginPath(); c.arc(x + Math.sin(v * 7 + i * 0.5) * 9 * v, y + 14 - v * 74, 4 + v * 13, 0, TAU); c.fill() }
    }
}

// ---- Commandes, menus, tutoriel ----
export const VIE_SVG = `<path fill-rule="evenodd" d="${CASQUE}"/>`;

// Les gemmes proposées, en rangées de `col` : cases (zones de toucher) puis dessin.
export function cases(nb, x, y, l, h, col = 4, ecart = 7) {
  const lig = Math.ceil(nb / col), lc = (l - ecart * (col - 1)) / col, hc = (h - ecart * (lig - 1)) / lig;
  return Array.from({ length: nb }, (_, k) => ({ x: x + (k % col) * (lc + ecart), y: y + Math.floor(k / col) * (hc + ecart), l: lc, h: hc }));
}
export function choix(c, lot, zones, { bon = -1, faux = -1, couleurs: K, actif = true }) {
  lot.forEach((g, k) => {
    const z = zones[k], e = k === bon ? K.ok : k === faux ? K.err : null;
    c.save(); c.globalAlpha *= actif || e ? 1 : 0.75; c.beginPath(); c.roundRect(z.x, z.y, z.l, z.h, 12); c.fillStyle = K.key; c.fill(); c.lineWidth = e ? 3 : 1; c.strokeStyle = e || K.line; c.stroke();
    gemme(c, z.x + z.l / 2, z.y + z.h / 2, Math.min(z.l, z.h) * 0.38, g);
    if (e) { c.fillStyle = e; c.font = '700 15px system-ui, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(k === bon ? '✓' : '✕', z.x + z.l - 6, z.y + 5) }
    c.restore();
  });
}

// Accueil et menus : une galerie, la lampe qui se balance, des wagonnets qui passent.
export function accueil(c, l, h, t) {
  fond(c, l, h);
  const y = h - 205, sol = y + 150;   // sous le menu
  c.fillStyle = 'rgba(4,4,5,.8)'; c.fillRect(0, y, l, 162); rails(c, 0, l, sol);
  const k = 0.82 + 0.1 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 13), g = c.createRadialGradient(l / 2, y + 66, 3, l / 2, y + 66, 190); g.addColorStop(0, `rgba(255,196,120,${0.55 * k})`); g.addColorStop(0.45, `rgba(214,132,62,${0.2 * k})`); g.addColorStop(1, 'rgba(120,60,20,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, y - 130, l, 400); c.globalCompositeOperation = 'source-over';
  const pas = 170, tour = Math.ceil((l + 2 * pas) / pas);
  for (let i = 0; i < tour; i++) { const x = l + pas - ((t * 26 + i * pas) % (tour * pas)), pres = borne(1 - Math.abs(x - l / 2) / (l * 0.42)), haut = wagon(c, x, sol, 27, 1 - lisse(pres, 0.25, 0.6), 0.3 + 0.7 * pres); gemme(c, x, haut - 26, 25, { f: (i * 3) % 8, v: i % 3 }, lisse(pres, 0.25, 0.6)) }
  lampe(c, l / 2, y, 25, k, t);
}

// Vignette de la tuile (≈ 100 × 84) : une gemme sous la lampe, bâchée, puis dévoilée. Boucle de 3 s par gemme.
export function vignette(c, l, h, t) {
  const k = Math.min(l / 100, h / 84), i = Math.floor(t / 3) % 3, u = (t % 3) / 3;
  fond(c, l, h); c.save(); c.translate(l / 2, h / 2); c.scale(k, k);
  const bache = lisse(u, 0.24, 0.32) * (1 - lisse(u, 0.62, 0.7)), arr = lisse(u, 0, 0.1), part = lisse(u, 0.9, 1), x = 90 * (1 - arr) - 90 * part, f = 0.5 + 0.5 * (1 - bache);
  c.fillStyle = 'rgba(4,4,5,.72)'; c.fillRect(-l / k, -35, 2 * l / k, 72); rails(c, -l / k, 2 * l / k, 31);
  const g = c.createRadialGradient(0, -8, 2, 0, -8, 56); g.addColorStop(0, `rgba(255,196,120,${0.6 * f})`); g.addColorStop(1, 'rgba(120,60,20,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(-60, -64, 120, 120); c.globalCompositeOperation = 'source-over';
  const haut = wagon(c, x, 31, 19, bache, 0.9); gemme(c, x, haut - 18, 18, { f: [0, 2, 1][i], v: 0 }, 1 - bache);
  if (bache > 0.95) { c.fillStyle = '#fff'; c.font = '700 20px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, haut - 15) }
  lampe(c, 0, -36, 9.5, f, t); c.restore();
}

// Tutoriel : 3 cartes animées, exemple à n = 2. Étapes { cur, d (s), btn (gemme touchée), ok, bulle }
const SUITE = [0, 1, 4, 2, 0, 1, 2].map(f => ({ f, v: 0 })), PROPOSEES = [0, 1, 2, 4].map(f => ({ f, v: 0 }));
const ETAPES = [
  [{ cur: 0, d: 2.6, bulle: 'Retiens le rubis' }, { cur: 1, d: 3, bulle: 'Puis le saphir' }, { cur: 2, d: 3.4, bulle: 'Le rubis remonte à gauche' }],
  [{ cur: 2, d: 2.6, bulle: 'Il y a 2 coups ?' }, { cur: 2, d: 2.2, btn: 0, ok: true, bulle: 'Le rubis : juste !' }, { cur: 3, d: 2.6, bulle: 'Et maintenant ?' }, { cur: 3, d: 2.2, btn: 1, ok: true, bulle: 'Le saphir : juste !' }],
  [{ cur: 4, d: 2.8, bulle: 'Retiens la nouvelle, à droite' }, { cur: 4, d: 2.6, btn: 1, bulle: 'Non, c’était la topaze' }, { cur: 5, d: 2.8, bulle: 'Tout a avancé d’un cran' }, { cur: 5, d: 2.2, btn: 2, ok: true, bulle: 'L’émeraude : juste !' }]
];
export function tutoriel(c, l, h, k, t, couleurs) {
  const E = ETAPES[k], total = E.reduce((s, e) => s + e.d, 0); let u = t % total, i = 0; while (u > E[i].d) u -= E[i++].d;
  const e = E[i], neuf = i === 0 ? k === 0 : E[i - 1].cur !== e.cur, dc = u + (neuf || i === 0 ? 0 : E[i - 1].d), etat = { x: 8, l: 314, y: 0, gemmes: SUITE, cur: e.cur, n: 2, av: neuf || dc !== u ? borne(dc / 0.8) : 1, depuis: dc - 0.6, revele: e.btn != null ? borne(u / 0.18) : 0, marque: e.btn == null ? '' : e.ok ? 'ok' : 'non', t, police: couleurs.police };
  fond(c, l, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 16px ${couleurs.police}`; c.fillStyle = '#fff'; c.fillText(e.bulle, l / 2, 15);
  const b = 28, H = k ? HAUT + 10 : hauteur(2), cote = k ? Math.max(100, l * 0.28) : 0, z = Math.min((l - cote) / 330, (h - b) / H);   // cartes 2 et 3 : les 2 places du haut, et les gemmes proposées à droite
  c.save(); c.beginPath(); c.rect(0, b, l - cote, H * z); c.clip(); c.translate((l - cote - 330 * z) / 2, b); c.scale(z, z); galerie(c, { ...etat, muet: !k }); c.restore();
  if (k) { const vrai = SUITE[e.cur - 2].f, z4 = Math.min(cote - 12, h - b - 8); choix(c, PROPOSEES, cases(4, l - cote + (cote - z4) / 2, b + (h - b - z4) / 2, z4, z4, 2, 6), { couleurs, bon: e.btn != null ? PROPOSEES.findIndex(g => g.f === vrai) : -1, faux: e.btn != null && !e.ok ? PROPOSEES.findIndex(g => g.f === e.btn) : -1 }) }
}
