// Dédale — cœur du jeu (logique pure, sans affichage, testable sous Node). Version « boussole » (0.2.0).
// Spec : jeux/dedale/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).
// Le marcheur avance case par case ; le joueur le commande avec une rosace relative à son cap (devant, sa droite,
// derrière, sa gauche). Une salle : un labyrinthe à boucles, des pièges, parfois une clé ; il existe toujours un chemin
// sans aucun piège du départ à la clé, puis de la clé à la sortie.

// ---------- Niveaux (fiche §5) ----------
// Version 0.3.0 (14/12/2026). t : côté ; boucles : part des culs-de-sac rouverts (0 : un seul chemin) ; chemins : nombre
// de chemins sans piège, sans couloir commun, du départ à la sortie ; pv : pièges visibles (au moins) ; dens : pièges
// visibles pour cinq cases du chemin ; pa : pièges activés ; noir : quarts des cases dans le noir dès l'entrée ;
// flash : le noir s'éclaire 1 s toutes les flash secondes ; nord : le marcheur part tourné vers le nord ;
// rot : un orage fait tourner la rosace toutes les rot secondes ; cle : sortie fermée, clé à aller chercher ;
// dur : temps de l'expédition (s, mode Niveaux). La rosace est fixe à tous les niveaux (pétale ocre en haut : devant).
const BASE = [
  { t: 5, boucles: 0.3, chemins: 2, pv: 0, dens: 0, pa: 0, nord: 1, dur: 120 },
  { t: 5, boucles: 0.3, chemins: 2, pv: 2, dens: 1, pa: 0, nord: 1, dur: 120 },
  { t: 7, boucles: 0.35, chemins: 2, pv: 4, dens: 2, pa: 0, nord: 1, dur: 120 },
  { t: 7, boucles: 0.45, chemins: 2, pv: 6, dens: 2, pa: 0, nord: 1, dur: 120 },
  { t: 7, boucles: 0, chemins: 1, pv: 6, dens: 2, pa: 0, noir: 1, flash: 5, dur: 120 },
  { t: 7, boucles: 0, chemins: 1, pv: 6, dens: 2, pa: 0, noir: 1, flash: 5, dur: 120 },
  { t: 9, boucles: 0.45, chemins: 1, pv: 6, dens: 2, pa: 2, noir: 2, flash: 10, rot: 30, dur: 120 },
  { t: 9, boucles: 0.45, chemins: 1, pv: 6, dens: 2, pa: 2, noir: 2, flash: 10, rot: 30, dur: 120 },
  { t: 9, boucles: 0.5, chemins: 1, pv: 8, dens: 2, pa: 2, noir: 3, flash: 20, rot: 20, cle: 1, dur: 120 },
  { t: 9, boucles: 0.5, chemins: 1, pv: 8, dens: 2, pa: 3, noir: 3, flash: 20, rot: 20, cle: 1, dur: 120 }
];
export const SALLES = 3;   // une expédition (Niveaux) ; en Évasion, le niveau monte toutes les 3 salles franchies
// Seuil de référence (REGLES §5, jeu à charge fixe) : l'expédition parfaite, 3 salles franchies au plus près du plus
// court chemin, sans chute ni plus de 2 butées. Chaque salle vaut au plus 1000 × L / 3.
export const NIVEAUX = BASE.map((p, i) => ({ niveau: i + 1, ...p, seuil: SALLES }));
export function parametres(L) {   // au-delà de 10 (Évasion) : niveau 10, orage 2 s plus tôt par niveau (10 s au plus vite)
  if (L <= 10) return NIVEAUX[L - 1];
  return { ...NIVEAUX[9], niveau: L, rot: Math.max(10, 20 - (L - 10) * 2), seuil: SALLES };
}
export const MONTEE_RAPIDE = 120;   // Évasion : un niveau (3 salles) franchi en moins de 120 s de jeu fait sauter le suivant
// Obscurité (0.3.0, 14/12/2026) : les lanternes à éteindre meurent une à une (de l'extérieur vers le centre), après
// un dernier grésillement d'1 s, jusqu'au noir visé à la moitié du temps disponible (Niveaux : 60 s après l'entrée
// dans la salle ; Évasion : moitié du temps de la salle). Dès la première éteinte, une salve rallume les lanternes
// mortes `flash` s après la fin de la salve précédente : clignotement « film d'horreur » (environ 2 Hz, 1 à 2 s),
// puis 2 s allumées, puis extinction en 0,2 s.
export const NOIR_NIVEAUX = 60;
export const demiTemps = (L, survie) => survie ? DUREE_SALLE_EVASION(L) / 2 : NOIR_NIVEAUX;
export const GRESILLE = 1, ALLUME = 2, ETEINT = 0.2;
const hh = q => { const v = Math.sin(q * 12.9898) * 43758.5453; return v - Math.floor(v) };
export const dureeClignote = k => 1 + hh(k * 7.1);   // 1 à 2 s
export const dureeSalve = k => dureeClignote(k) + ALLUME + ETEINT;
export function horreur(u, k) {   // éclats brefs et inégaux, environ 2 Hz ; u : temps dans la salve ; renvoie 0 ou une intensité
  const dur = dureeClignote(k), cyc = Math.floor(u / 0.5); if (u < 0 || u > dur) return 0;
  const v = u - cyc * 0.5, deb = 0.05 + 0.2 * hh(k * 3 + cyc), len = 0.07 + 0.15 * hh(k * 5 + cyc * 2.3), I = 0.45 + 0.55 * hh(k * 11 + cyc);
  const double = hh(k * 13 + cyc) > 0.6 && v > deb + len + 0.04 && v < deb + len + 0.09;
  return (v > deb && v < deb + len) || double ? I : 0;
}
export function salve(u, k) {   // intensité des lanternes mortes pendant une salve
  const d = dureeClignote(k); if (u < 0) return 0;
  if (u < d) return horreur(u, k);
  if (u < d + ALLUME) return 1;
  return Math.max(0, 1 - (u - d - ALLUME) / ETEINT);
}
export const LIBERE = 1.1, GRILLE = 0.8;   // s : la clé file vers la porte, puis la grille remonte
export const ORAGE_ANIM = 5;        // s : l'animation d'un orage (charge, message, éclair) dure 5 s au plus, avant la rotation
export const DUREE_SALLE_EVASION = L => L <= 2 ? 40 : L <= 6 ? 50 : 70;   // s par salle en Évasion
export const FRONT = 30, FRONT_EVASION = 15;   // le front part à 30 s de la fin (Niveaux), 15 s de la fin de la salle (Évasion)
export const VIES_CACHEES = 3;                  // contacts avec le front tolérés ; le suivant tue
export const PERIODE = 2.4;                     // pièges activés : cycle (s) ; pointes sorties de 0,6 à 1, tremblement de 0,45 à 0,6
export const etatActif = (a, t) => { const u = ((t + a.ph) % PERIODE) / PERIODE; return u >= 0.6 ? 'haut' : u >= 0.45 ? 'tremble' : 'bas' };
// Points d'une salle franchie : 1000 × L / 3, au complet jusqu'à 25 % d'appuis de plus que le plus court chemin.
export const pointsSalle = (L, court, appuis, brut = false) => { const v = 1000 * L / SALLES * Math.min(1, (court * 1.25) / Math.max(1, appuis)); return brut ? v : Math.round(v) };
// Niveau parfait : les 3 salles, aucune chute, 2 butées au plus ; le coffre livre alors le totem du niveau.
export const parfait = (salles, chutes, butees) => salles >= SALLES && chutes === 0 && butees <= 2;

// ---------- Hasard (graine pour les tests) ----------
export function hasard(graine) {
  if (graine == null) return Math.random;
  let a = graine >>> 0;
  return () => {   // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const melanger = (tab, rnd) => { for (let i = tab.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tab[i], tab[j]] = [tab[j], tab[i]] } return tab };
const piocher = (tab, rnd) => tab[Math.floor(rnd() * tab.length)];

// ---------- Grille ----------
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const voisin = (t, c, d) => { const x = c % t + DX[d], y = Math.floor(c / t) + DY[d]; return x >= 0 && y >= 0 && x < t && y < t ? y * t + x : -1 };
export const centre = t => { const m = Math.floor((t - 1) / 2); return m * t + m };   // côté pair : la case juste au-dessus à gauche du milieu
export const ouvertures = (op, c) => (op[c] & 1) + (op[c] >> 1 & 1) + (op[c] >> 2 & 1) + (op[c] >> 3 & 1);

// Labyrinthe parfait (arbre), croissance mixte (moitié la plus récente, moitié au hasard) : couloirs et carrefours.
export function labyrinthe(t, rnd) {
  const op = new Uint8Array(t * t), vu = new Uint8Array(t * t), cc = centre(t), pile = [cc];
  vu[cc] = 1;
  while (pile.length) {
    const i = rnd() < 0.5 ? pile.length - 1 : Math.floor(rnd() * pile.length), c = pile[i];
    const ds = [0, 1, 2, 3].filter(d => { const n = voisin(t, c, d); return n >= 0 && !vu[n] });
    if (!ds.length) { pile.splice(i, 1); continue }
    const d = piocher(ds, rnd), n = voisin(t, c, d);
    op[c] |= 1 << d; op[n] |= 1 << ((d + 2) % 4); vu[n] = 1; pile.push(n);
  }
  return op;
}

// ---------- Chemins ----------
export function bfs(s, src, bloque = []) {
  const { t, op } = s, d = new Int16Array(t * t).fill(-1), par = new Int16Array(t * t).fill(-1), q = [src]; d[src] = 0;
  while (q.length) { const c = q.shift(); for (let k = 0; k < 4; k++) if (op[c] >> k & 1) { const n = voisin(t, c, k); if (d[n] < 0 && !bloque.includes(n)) { d[n] = d[c] + 1; par[n] = c; q.push(n) } } }
  return { d, par };
}
export const chemin = (s, a, b, bloque) => { const r = bfs(s, a, bloque); if (r.d[b] < 0) return null; const p = []; for (let c = b; c >= 0; c = r.par[c]) p.unshift(c); return p };
export const dirVers = (t, a, b) => [0, 1, 2, 3].find(d => voisin(t, a, d) === b);
// Nombre de chemins de a à b sans couloir commun (flot unitaire, arrêté à `max`), en évitant les cases bloquées.
export function cheminsDisjoints(s, a, b, bloque = [], max = 2) {
  const { t, op } = s, N = t * t, pris = new Map(), cle = (u, v) => u * N + v, bl = new Set(bloque);
  let n = 0;
  while (n < max) {
    const par = new Int32Array(N).fill(-2), q = [a]; par[a] = -1;
    while (q.length && par[b] === -2) {
      const c = q.shift();
      for (let k = 0; k < 4; k++) {
        if (!(op[c] >> k & 1)) continue; const v = voisin(t, c, k);
        if (v < 0 || par[v] !== -2 || (bl.has(v) && v !== b)) continue;
        const flux = (pris.get(cle(c, v)) || 0) - (pris.get(cle(v, c)) || 0); if (flux >= 1) continue;   // couloir déjà pris dans ce sens
        par[v] = c; q.push(v);
      }
    }
    if (par[b] === -2) break;
    for (let v = b; par[v] >= 0; v = par[v]) { const u = par[v]; if (pris.get(cle(v, u))) pris.set(cle(v, u), pris.get(cle(v, u)) - 1); else pris.set(cle(u, v), (pris.get(cle(u, v)) || 0) + 1) }
    n++;
  }
  return n;
}

// ---------- Génération d'une salle ----------
// Labyrinthe à boucles ; sortie au bord, loin du centre ; clé au bout d'un cul-de-sac à mi-distance de la sortie ;
// pièges visibles à côté de la route, du côté où mène une inversion gauche/droite ; pièges activés sur le plus court
// chemin, seulement là où un détour sans piège existe. Garantie : un chemin sans aucun piège, départ → clé → sortie ;
// `chemins: 2` : deux tels chemins sans couloir commun (sans clé). Option `relique` : une case au fond d'un détour.
export function salle(L, rnd = Math.random, { relique = false } = {}) {
  const P = parametres(L), t = P.t, cc = centre(t), pick = a => a[Math.floor(rnd() * a.length)];
  for (let essai = 0; essai < 300; essai++) {
    const op = labyrinthe(t, rnd);
    for (let c = 0; c < t * t; c++) if (ouvertures(op, c) === 1 && rnd() < P.boucles) {
      const ds = [0, 1, 2, 3].filter(d => !(op[c] >> d & 1) && voisin(t, c, d) >= 0);
      if (ds.length) { const d = pick(ds), n = voisin(t, c, d); op[c] |= 1 << d; op[n] |= 1 << ((d + 2) % 4) }
    }
    const s = { t, cc, op, grille: null, depart: P.nord ? 0 : Math.floor(rnd() * 4), pieges: [], actifs: [], cle: -1 };
    const D = bfs(s, cc).d, bord = [...Array(t * t).keys()].filter(c => [0, 1, 2, 3].some(d => voisin(t, c, d) < 0));
    bord.sort((a, b) => D[b] - D[a]);
    const sortie = pick(bord.slice(0, Math.max(2, Math.ceil(bord.length / 4))));
    const cote = pick([0, 1, 2, 3].filter(d => voisin(t, sortie, d) < 0));
    if (P.cle) {
      const Ds = bfs(s, sortie).d, proche = c => c !== cc && c !== sortie && D[c] >= 2 && Ds[c] >= Math.ceil(t / 2) && Ds[c] <= t + 1, cand = [...Array(t * t).keys()].filter(proche);
      if (!cand.length) continue;
      const cds = cand.filter(c => ouvertures(op, c) === 1); s.cle = pick(cds.length ? cds : cand);
    }
    s.portes = [{ c: sortie, s: cote, ok: true, fermee: !!P.cle, n: 1 }];
    const libre0 = bloque => { const a = s.cle >= 0 ? chemin(s, cc, s.cle, bloque) : [cc], b = chemin(s, s.cle >= 0 ? s.cle : cc, sortie, bloque); return a && b ? [...a, ...b.slice(1)] : null };
    const libre = bloque => (P.chemins || 1) > 1 && cheminsDisjoints(s, cc, sortie, bloque, P.chemins) < P.chemins ? null : libre0(bloque);
    const route = libre([]); if (!route) continue;
    const surRoute = new Set(route), interdit = c => c === cc || c === sortie || c === s.cle || s.pieges.includes(c) || s.actifs.some(a => a.c === c);
    const cand = [];
    for (let i = 1; i < route.length - 1; i++) {
      const c = route[i], vin = dirVers(t, route[i - 1], c), vout = dirVers(t, c, route[i + 1]);
      for (let d = 0; d < 4; d++) {
        if (!(op[c] >> d & 1) || d === vout || d === (vin + 2) % 4) continue;
        const n = voisin(t, c, d); if (surRoute.has(n) || interdit(n) || cand.some(x => x.n === n)) continue;
        const miroir = vout !== vin && d === (2 * vin - vout + 8) % 4;   // tourner du mauvais côté mène ici
        cand.push({ n, note: (miroir ? 2 : 1) + rnd() });
      }
    }
    cand.sort((a, b) => b.note - a.note);
    const tous = () => [...s.pieges, ...s.actifs.map(a => a.c)];
    const pv = P.pv ? Math.max(P.pv, Math.round(route.length * (P.dens || 1) / 5)) : 0;
    for (const x of cand) { if (s.pieges.length >= pv) break; if (libre([...tous(), x.n])) s.pieges.push(x.n) }
    if (s.pieges.length < pv) for (const n of melanger([...Array(t * t).keys()].filter(c => !surRoute.has(c) && !interdit(c)), rnd)) { if (s.pieges.length >= pv) break; if (libre([...tous(), n])) s.pieges.push(n) }   // à côté du chemin d'abord, puis ailleurs
    if (s.pieges.length < P.pv) continue;
    const surCourt = route.slice(2, -1).filter(c => !interdit(c));
    for (const c of [...surCourt].sort(() => rnd() - 0.5)) {
      if (s.actifs.length >= P.pa) break;
      if (s.actifs.some(a => Math.abs(route.indexOf(a.c) - route.indexOf(c)) < 2)) continue;
      if (libre([...tous(), c])) s.actifs.push({ c, ph: rnd() * PERIODE });
    }
    if (s.actifs.length < P.pa) continue;
    const sur = libre(tous());
    if (!sur) continue;
    s.route = sur; s.court = sur.length; s.routeCourte = route;
    s.relique = -1;
    if (relique) {   // au fond d'un détour : hors du chemin, ni piège ni clé, le plus loin possible du chemin
      const pris = new Set([...sur, ...tous(), s.cle]), loin = bfs(s, cc, tous()).d, dc = new Int16Array(t * t).fill(-1), q = [...sur];
      for (const c of sur) dc[c] = 0;
      while (q.length) { const c = q.shift(); for (let k = 0; k < 4; k++) if (op[c] >> k & 1) { const n = voisin(t, c, k); if (dc[n] < 0 && !tous().includes(n)) { dc[n] = dc[c] + 1; q.push(n) } } }
      const cds = [...Array(t * t).keys()].filter(c => !pris.has(c) && loin[c] > 0 && dc[c] >= 2);
      if (!cds.length) continue;
      const mx = Math.max(...cds.map(c => dc[c])); s.relique = pick(cds.filter(c => dc[c] >= Math.min(mx, 3)));
    }
    lanternes(s, P.noir ? { quarts: P.noir } : null, rnd);
    if (P.noir && !s.ok) continue;
    return s;
  }
  throw new Error('salle impossible');
}

// ---------- Lanternes et obscurité (fiche §3) ----------
// Une lanterne toujours au centre ; une lanterne éclaire sa case et chaque couloir en ligne droite jusqu'au premier muret.
// Le moins de lanternes possible pour tout éclairer ; puis le plus petit groupe à éteindre, de l'extérieur vers le centre,
// qui cache ce que demande le niveau (noir). Une case est sombre quand aucune lanterne allumée ne la voit.
export function rayons(s, c) {
  const { t, op } = s, m = new Map([[c, 1]]);
  for (let d = 0; d < 4; d++) { let x = c, n = 0; while (op[x] >> d & 1) { x = voisin(t, x, d); n++; m.set(x, Math.max(m.get(x) || 0, Math.max(0.45, 1 - 0.11 * n))) } }
  return m;
}
export function lanternes(s, noir, rnd) {
  const { t, op } = s, N = t * t, m = (t - 1) / 2;
  const cov = [...Array(N).keys()].map(c => rayons(s, c));
  const dist = c => Math.hypot(c % t - m, Math.floor(c / t) - m);
  const cible = noir && noir.quarts ? Math.round(N * noir.quarts / 4) : 0;
  const couvrir = () => {
    const n = new Uint8Array(N), cs = [];
    const ajouter = c => { cs.push(c); for (const x of cov[c].keys()) n[x]++ };
    ajouter(s.cc);
    while (n.includes(0)) {
      let b = -1, bs = -1;
      for (let c = 0; c < N; c++) {
        let neuf = 0; for (const x of cov[c].keys()) if (!n[x]) neuf++;
        if (!neuf) continue;
        const sc = neuf + ouvertures(op, c) * 0.2 + rnd() * 0.9;   // un croisement éclaire plus qu'un coin, un coin plus qu'un couloir
        if (sc > bs) { bs = sc; b = c }
      }
      ajouter(b);
    }
    for (const c of melanger(cs.slice(1), rnd)) if ([...cov[c].keys()].every(x => n[x] > 1)) { cs.splice(cs.indexOf(c), 1); for (const x of cov[c].keys()) n[x]-- }
    return cs;
  };
  const portes = s.portes.map(o => o.c);
  const cds = [...Array(N).keys()].filter(c => ouvertures(op, c) === 1 && !portes.includes(c) && c !== s.cc);
  const eteindre = cs => {
    let best = { d: 1e9, E: [], noirs: 0, cache: { cds: 0, pieges: 0, sorties: 0 } };
    if (!noir) return best;
    const base = new Uint16Array(N); for (const l of cs) for (const x of cov[l].keys()) base[x]++;
    for (let it = 0; it < 140; it++) {
      const ordre = cs.slice(1).map(c => [c, dist(c) + rnd() * (it ? 2.5 : 0)]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
      const off = new Set(), n = base.slice();   // n[x] : lanternes allumées qui voient x
      let noirs = 0;
      for (const c of ordre) {
        off.add(c);
        for (const x of cov[c].keys()) if (--n[x] === 0) noirs++;
        const on = i => n[i] > 0;
        const cache = { cds: cds.filter(x => !on(x)).length, pieges: s.pieges.filter(x => !on(x)).length, sorties: portes.filter(x => !on(x)).length };
        const manque = Math.max(0, (noir.cds || 0) - cache.cds) + Math.max(0, (noir.pieges || 0) - cache.pieges) + Math.max(0, (noir.sorties || 0) - cache.sorties)
          + (noir.piegesMax != null ? Math.max(0, cache.pieges - noir.piegesMax) : 0) + (noir.sortiesMax != null ? Math.max(0, cache.sorties - noir.sortiesMax) : 0);
        const d = manque * 1000 + (cible ? Math.abs(noirs - cible) * 100 : 0) + off.size;
        if (d < best.d) best = { d, E: [...off], noirs, cache };
        if (cible ? noirs >= cible : manque === 0) break;
      }
      if (best.d < 100 && it > 40) break;
    }
    return best;
  };
  let sol = null;
  for (let r = 0; r < 30; r++) {
    const cs = couvrir(), b = eteindre(cs), note = b.d * 10 + cs.length;
    if (!sol || note < sol.note) sol = { note, cs, b };
    if (r >= 8 && sol.b.d < 100) break;   // objectif tenu : inutile de chercher plus loin
  }
  s.lanternes = sol.cs.map(c => ({ c, dist: dist(c), genre: ouvertures(op, c) > 2 ? 'croisement' : ouvertures(op, c) === 2 && op[c] !== 5 && op[c] !== 10 ? 'coin' : 'couloir' }));
  s.eteintes = sol.b.E.map(c => sol.cs.indexOf(c)).sort((a, b) => s.lanternes[b].dist - s.lanternes[a].dist);   // de l'extérieur vers le centre
  s.noirCases = sol.b.noirs;
  s.cache = sol.b.cache;
  s.ok = !noir || sol.b.d < 100;
}


// ---------- Morts de fin de temps, en rotation d'une partie à l'autre ----------
export const MORTS = [
  { id: 'eau', titre: 'Englouti par les eaux', source: 'portes' },
  { id: 'sable', titre: 'Enseveli vivant', source: 'hasard' },
  { id: 'pieux', titre: 'Empalé', source: 'portes' },
  { id: 'scarabees', titre: 'Dévoré par les scarabées', source: 'cds' },
  { id: 'brume', titre: 'Étouffé par la brume', source: 'portes' },
  { id: 'feu', titre: 'Réduit en cendres', source: 'lanternes' }
];
// Totems de niveau (un par niveau parfait) et reliques d'Évasion (paliers 12 à 20).
export const MATIERES = ['bois', 'argile', 'pierre', 'bronze', 'fer', 'argent', 'jade', 'or', 'lapis', 'obsidienne'];
export const RELIQUES = [[12, 'ambre', 'Scarabée d’ambre'], [14, 'os', 'Le prêtre momifié'], [16, 'meteorite', 'Cœur de météorite'], [18, 'astrolabe', 'Astrolabe de l’explorateur'], [20, 'crane', 'Crâne de cristal']];
