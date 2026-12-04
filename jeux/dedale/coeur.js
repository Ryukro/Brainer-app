// Dédale — cœur du jeu (logique pure, sans affichage, testable sous Node).
// Spec : jeux/dedale/fiche.md (§3 règles, §4 modes, §5 niveaux, §10 paramètres).
// Directions : 0 nord, 1 est, 2 sud, 3 ouest (nord = haut de l'écran). Une case c = y × t + x ; op[c] : bits des côtés ouverts.
// Le joueur commande le marcheur avec une croix dans le sens de l'écran ; la carte donne, à chaque carrefour,
// une flèche du point de vue du marcheur. Seul l'angle entre le marcheur et l'écran fait la difficulté.

// ---------- Les 10 niveaux (fiche §5) ----------
// t : côté du labyrinthe ; angles : carrefours abordés [face au nord (0°), de côté (90°), face au sud (180°)] ;
// depart : orientation au départ ; dt : raisons des demi-tours (p piège, k clé de la sortie, g clé d'une grille) ;
// noir : ce que l'obscurité cache à la fin de l'extinction ; tb : secondes restantes pour le bonus de temps plein.
const BASE = [
  { t: 5, angles: [2, 0, 0], depart: 0, dt: '' },
  { t: 5, angles: [2, 1, 0], depart: 0, dt: '' },
  { t: 7, angles: [3, 1, 0], depart: 0, dt: '' },
  { t: 7, angles: [2, 3, 0], depart: 0, dt: '' },
  { t: 7, angles: [2, 3, 1], depart: 0, dt: '' },
  { t: 7, angles: [1, 3, 2], depart: 0, dt: 'p', noir: { cds: 2, piegesMax: 0 } },
  { t: 9, angles: [1, 2, 3], depart: 0, dt: 'k', noir: { quarts: 1 } },
  { t: 9, angles: [0, 3, 4], depart: 1, dt: 'p', noir: { quarts: 2, pieges: 1 } },
  { t: 9, angles: [0, 3, 4], depart: 2, dt: 'pk', noir: { quarts: 2 } },
  { t: 9, angles: [0, 3, 5], depart: 2, dt: 'pk', noir: { quarts: 3, pieges: 1 }, tb: 75 }
];
export const NIVEAUX = BASE.map((p, i) => { const k = p.angles[0] + p.angles[1] + p.angles[2]; return { niveau: i + 1, ...p, k, tb: p.tb || 60, seuil: 4 * k } });

export const SALLES = 3;            // salles d'une expédition (Niveaux) ; montée d'Évasion toutes les 3 salles franchies
export const DUREE_NIVEAUX = 120;   // s, partagées entre les 3 salles (horloge arrêtée pendant que le marcheur marche)
export const DUREE_SALLE = 60;      // s, Évasion : au plus 1 minute par salle

// Paramètres au niveau L, y compris au-delà de 10 (Évasion : +1 carrefour par niveau, de côté et face au sud en alternance,
// jusqu'à 16 carrefours ; labyrinthe de 11 au-delà de 12 carrefours ; départ et clé variés).
export function parametres(L) {
  if (L <= 10) return NIVEAUX[Math.max(1, L) - 1];
  const p = NIVEAUX[9], d = Math.min(8, L - 10), angles = [0, 3 + Math.floor(d / 2), 5 + Math.ceil(d / 2)], k = angles[1] + angles[2];
  return { ...p, niveau: L, t: k > 12 ? 11 : 9, angles, k, depart: [2, 1, 3][(L - 10) % 3], dt: (L - 10) % 2 ? 'pg' : 'pk', seuil: 4 * k };
}

// Durée de l'extinction des lanternes (s) : 40 en Niveaux (2 min ÷ 3 salles), 60 en Évasion, puis −5 par niveau au-delà de 10 (≥ 30).
export const dureeExtinction = (mode, L) => mode === 'survie' ? Math.max(30, 60 - 5 * Math.max(0, L - 10)) : 40;

// ---------- Score (fiche §4) ----------
// Un carrefour juste au premier appui vaut b ; une expédition sans faute gagne en plus le bonus de temps, jusqu'à B.
// Parfait = 3 salles × k carrefours × b + B = 1 000 × L.
export const pointsCarrefour = L => Math.floor(750 * L / (SALLES * parametres(L).k));
export const bonusMax = L => 1000 * L - SALLES * parametres(L).k * pointsCarrefour(L);
export const bonusTemps = (L, restant) => Math.round(bonusMax(L) * Math.min(1, Math.max(0, restant) / parametres(L).tb));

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
export const centre = t => (t - 1) / 2 * (t + 1);
export const ouvertures = (op, c) => (op[c] & 1) + (op[c] >> 1 & 1) + (op[c] >> 2 & 1) + (op[c] >> 3 & 1);
const bords = (t, c) => [0, 1, 2, 3].filter(d => voisin(t, c, d) < 0);
export const tourner = (cap, f) => f === '↑' ? cap : f === '←' ? (cap + 3) % 4 : (cap + 1) % 4;
const relative = (cap, d) => d === cap ? '↑' : d === (cap + 3) % 4 ? '←' : '→';
export const angle = cap => cap === 0 ? 0 : cap === 2 ? 2 : 1;   // 0 : 0°, 1 : 90°, 2 : 180°

// Labyrinthe parfait (arbre), croissance mixte (moitié la plus récente, moitié au hasard) : couloirs et carrefours.
function labyrinthe(t, rnd) {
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
const ouvert = (op, grille, cle, c) => {
  let o = op[c];
  if (grille && cle) { if (c === grille.a) o |= 1 << grille.d; if (c === grille.b) o |= 1 << ((grille.d + 2) % 4) }
  return o;
};

// ---------- Parcours d'une salle : les étapes que le joueur traverse ----------
// Le marcheur suit seul les couloirs. Il s'arrête : à chaque carrefour (le joueur commande la direction de la flèche),
// devant un piège (le joueur commande le demi-tour), à la sortie. Au fond du cul-de-sac de la clé, il la ramasse et fait
// demi-tour seul ; avec la clé, la grille et la sortie fermée s'ouvrent.
// Renvoie [{ type: 'carrefour' | 'piege' | 'cle' | 'sortie', c, cap, attendu?, fleche?, angle?, piege?, chemin }] ou null ;
// chemin : cases parcourues depuis l'étape précédente (−1 − n : approche d'un piège en n, jusqu'à mi-chemin).
export function etapes(s, fleches = s.fleches, pieges = s.pieges) {
  const { t, op, grille, cle, fermee } = s, out = [];
  let c = s.cc, cap = s.depart, i = 0, aCle = false, chemin = [c];
  for (let g = 0; g < 900; g++) {
    const o = ouvert(op, grille, aCle, c), os = [0, 1, 2, 3].filter(d => d !== (cap + 2) % 4 && (o >> d & 1));
    let d;
    if (c === s.cc && g === 0) { if (!(o >> cap & 1)) return null; d = cap }   // départ : tout droit
    else if (!os.length) {
      if (c === cle && !aCle) { aCle = true; out.push({ type: 'cle', c, cap, chemin }); chemin = [c]; cap = (cap + 2) % 4; continue }
      if (i === fleches.length && bords(t, c).length && (c !== fermee || aCle)) { out.push({ type: 'sortie', c, cap, chemin }); return out }
      return null;
    } else if (os.length === 1) d = os[0];
    else {
      if (i >= fleches.length) return null;
      const f = fleches[i++]; d = tourner(cap, f);
      if (!os.includes(d)) return null;
      out.push({ type: 'carrefour', c, cap, fleche: f, attendu: d, angle: angle(cap), chemin }); chemin = [c];
    }
    const n = voisin(t, c, d);
    if (pieges.includes(n)) { chemin.push(-1 - n); out.push({ type: 'piege', c, cap: d, attendu: (d + 2) % 4, angle: angle(d), piege: n, chemin }); chemin = [c]; cap = (d + 2) % 4; continue }
    c = n; cap = d; chemin.push(c);
  }
  return null;
}
export const suivre = (s, fleches, pieges) => { const e = etapes(s, fleches, pieges); return e ? e[e.length - 1].c : -1 };

// ---------- Génération d'une salle (fiche §3) ----------
// Renvoie { t, cc, depart, op, portes: [sortie], fleches, etapes, pieges, piegesChemin, cle, grille, fermee, lanternes, eteintes, noirCases, cache, ok }.
export function genererSalle(L, rnd = Math.random, essai = 0) {
  const P = parametres(L), { t, k } = P, cc = centre(t), D0 = P.depart, depart = voisin(t, cc, D0);
  const nP = (P.dt.match(/p/g) || []).length, CLE = P.dt.includes('k') ? 'sortie' : P.dt.includes('g') ? 'grille' : null;
  const cible = P.angles;

  // Cartes de k flèches dont les carrefours sont abordés exactement selon la composition du niveau.
  function cartes(op, grille) {
    const res = [], tr = [], n3 = [0, 0, 0]; let budget = 20000, cle = -1, aCle = false, parGrille = 0;
    const rec = (c, cap, ai, fl, ro) => {
      if (--budget < 0 || res.length > 20) return;
      const o = ouvert(op, grille, aCle, c), os = [0, 1, 2, 3].filter(d => d !== (cap + 2) % 4 && (o >> d & 1));
      if (!os.length) {
        if (ai === k && bords(t, c).length && c !== cle && tr.length === nP && (!CLE || aCle) && (CLE !== 'grille' || parGrille > 0)
          && !ro.some(x => x >= 0 && tr.includes(x))) res.push({ fleches: [...fl], route: [...ro], sortie: c, pieges: [...tr], cle });
        if (CLE && !aCle && c !== depart && c !== cc) { cle = c; aCle = true; rec(c, (cap + 2) % 4, ai, fl, ro); cle = -1; aCle = false }
        return;
      }
      const pas = (d, ai2) => {
        const n = voisin(t, c, d), g = grille && aCle && ((c === grille.a && d === grille.d) || (c === grille.b && d === (grille.d + 2) % 4));
        if (g) parGrille++;
        ro.push(n); rec(n, d, ai2, fl, ro); ro.pop();
        if (g) parGrille--;
      };
      if (os.length === 1) { const d = os[0]; if (tr.includes(voisin(t, c, d))) return; pas(d, ai); return }
      if (ai === k) return;
      const a = angle(cap); if (n3[a] >= cible[a]) return;   // composition dépassée
      n3[a]++;
      const choix = [];
      for (const d of os) {
        const n = voisin(t, c, d);
        if (tr.includes(n)) continue;
        choix.push([d, 0]);
        if (tr.length < nP && n !== cc && n !== depart && ouvertures(op, n) > 1) choix.push([d, 1]);
      }
      for (const [d, piege] of melanger(choix, rnd)) {
        const n = voisin(t, c, d);
        fl.push(relative(cap, d));
        if (piege) { tr.push(n); ro.push(-1 - n, c); rec(c, (d + 2) % 4, ai + 1, fl, ro); ro.pop(); ro.pop(); tr.pop() }
        else pas(d, ai + 1);
        fl.pop();
      }
      n3[a]--;
    };
    rec(depart, D0, 0, [], [cc, depart]);
    return res;
  }

  let r = null, op, grille;
  for (let a = 0; a < 3000 && !r; a++) {
    op = labyrinthe(t, rnd);
    if (!(op[cc] >> D0 & 1)) continue;
    grille = null;
    if (CLE === 'grille') {
      const murs = [];
      for (let c = 0; c < t * t; c++) for (const d of [1, 2]) {
        const n = voisin(t, c, d);
        if (n >= 0 && !(op[c] >> d & 1) && ![c, n].some(x => x === cc || x === depart)) murs.push({ a: c, b: n, d });
      }
      grille = piocher(murs, rnd);
    }
    const res = cartes(op, grille);
    if (!res.length) continue;
    const cand = piocher(res, rnd);
    if (grille && (cand.sortie === grille.a || cand.sortie === grille.b)) continue;   // jamais la sortie contre la grille
    const s = { t, cc, depart: D0, op, grille, cle: cand.cle, fermee: CLE === 'sortie' ? cand.sortie : -1, pieges: cand.pieges };
    const surChemin = new Set(cand.route.filter(x => x >= 0)), leurres = [...cand.pieges];
    if (nP) for (const c of melanger([...Array(t * t).keys()], rnd)) {   // leurres : hors du chemin et loin de ses carrefours
      if (leurres.length >= cand.pieges.length + nP + 1) break;
      if (!surChemin.has(c) && c !== cc && c !== depart && c !== cand.cle && ouvertures(op, c) > 1 && !leurres.includes(c)
        && ![0, 1, 2, 3].some(d => { const n = voisin(t, c, d); return n >= 0 && surChemin.has(n) && (op[c] >> d & 1) })) leurres.push(c);
    }
    s.pieges = leurres;
    const e = etapes(s, cand.fleches);
    if (!e || e[e.length - 1].c !== cand.sortie) continue;
    r = { ...cand, s, e };
  }
  if (!r) throw new Error(`Dédale : aucune salle au niveau ${L}`);
  const cote = c => { const b = bords(t, c); let od = 0; for (let d = 0; d < 4; d++) if (op[c] >> d & 1) od = d; return b.includes((od + 2) % 4) ? (od + 2) % 4 : b[0] };
  const salle = { ...r.s, niveau: L, portes: [{ c: r.sortie, s: cote(r.sortie), ok: true, fermee: CLE === 'sortie', n: 1 }],
    fleches: r.fleches, etapes: r.e, piegesChemin: r.pieges, raisons: P.dt };
  lanternes(salle, P.noir, rnd);
  if (P.noir && !salle.ok && essai < 10) return genererSalle(L, rnd, essai + 1);
  return salle;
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
function lanternes(s, noir, rnd) {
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

// ---------- Déroulé d'une partie (sans affichage) ----------
// mode : 'niveaux' (une expédition de 3 salles) | 'survie' (Évasion : le niveau monte toutes les 3 salles franchies,
// de 2 si les 3 sont sans faute). L'affichage parcourt salle.etapes et appelle appuyer() à chaque arrêt.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.rnd = rnd; this.survie = mode === 'survie';
    this.niveau = this.survie ? 1 : niveau; this.atteint = this.niveau;
    this.salle = null; this.salles = 0; this.franchies = 0; this.franchiesNiveau = 0; this.sansFauteNiveau = 0; this.fautesSalle = 0;
    this.serie = 0; this.meilleureSerie = 0; this.score = 0; this.justes = 0; this.erreurs = 0; this.chutes = 0; this.totems = [];
  }
  get finieNiveaux() { return !this.survie && this.salles >= SALLES }
  nouvelleSalle() { this.salle = genererSalle(this.niveau, this.rnd); this.fautesSalle = 0; this.salle.etapes.forEach(e => { e.essais = 0 }); return this.salle }
  // Appui sur la croix à un arrêt (carrefour ou piège). Renvoie { ok, points, chute }.
  // Juste : le marcheur repart (points seulement au premier appui d'un carrefour). Faux : erreur, il reste sur place ;
  // devant un piège, avancer vers le piège = chute (une vie en Évasion).
  appuyer(e, dir) {
    e.essais++;
    if (dir === e.attendu) {
      let points = 0;
      if (e.essais === 1) { this.serie++; this.meilleureSerie = Math.max(this.meilleureSerie, this.serie); if (e.type === 'carrefour') { points = pointsCarrefour(this.niveau); this.justes++ } }
      this.score += points;
      return { ok: true, points, chute: false };
    }
    const chute = e.type === 'piege' && dir === e.cap;
    this.serie = 0; this.erreurs++; this.fautesSalle++; if (chute) this.chutes++;
    return { ok: false, points: 0, chute };
  }
  // Sortie atteinte. En Évasion, renvoie { monte } si le niveau monte (totem gagné).
  sortir() {
    this.salles++; this.franchies++;
    if (!this.survie) return {};
    this.franchiesNiveau++; if (!this.fautesSalle) this.sansFauteNiveau++;
    if (this.franchiesNiveau < SALLES) return {};
    const saut = this.sansFauteNiveau === SALLES ? 2 : 1;
    this.niveau += saut; this.atteint = this.niveau; this.franchiesNiveau = 0; this.sansFauteNiveau = 0;
    this.totems.push(totem(this.niveau - 1));
    return { monte: this.niveau };
  }
  // Salle non finie à temps (Niveaux : 2 min écoulées ; Évasion : minute de la salle écoulée).
  rater() { this.salles++; this.serie = 0 }
  // Niveaux : bonus de temps si l'expédition est entière et sans faute.
  bonus(restant) { const b = this.franchies === SALLES && !this.erreurs ? bonusTemps(this.niveau, restant) : 0; this.score += b; return b }
}

// Totem d'un niveau franchi en Évasion, de plus en plus rare.
export const TOTEMS = ['pierre', 'bronze', 'jade', 'or', 'obsidienne'];
export const totem = L => TOTEMS[Math.min(TOTEMS.length - 1, Math.floor((L - 1) / 2))];

// Morts d'Évasion, en rotation d'une partie à l'autre (fiche §2).
export const MORTS = [
  { id: 'eau', titre: 'Englouti par les eaux', source: 'portes' },
  { id: 'sable', titre: 'Enseveli vivant', source: 'hasard' },
  { id: 'murs', titre: 'Emmuré', source: 'portes' },
  { id: 'scarabees', titre: 'Dévoré par les scarabées', source: 'cds' },
  { id: 'brume', titre: 'Étouffé par la brume', source: 'portes' },
  { id: 'feu', titre: 'Pris par les flammes', source: 'lanternes' }
];
