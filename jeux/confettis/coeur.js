// Confettis — logique pure (fiche §3 à §5), sans affichage. Tests : node jeux/confettis/test-coeur.mjs
import { entier } from '../../app/commun/hasard.js';

export const FEUILLES = 8;    // Niveaux : feuilles par partie (seuil de référence)
export const MONTEE = 3;      // Fiesta : feuilles justes pour monter d'un niveau
export const SAUT_MAX = 8;    // Fiesta : montée rapide, jusqu'à ce niveau d'arrivée

// Plis, dans l'ordre : c milieu, e décentré, d droit, x diagonale, l libre ; eff : étapes effacées (fiche §5)
export const PARAMS = [
  { g: 4, plis: 'c', coups: 1, trous: [2, 2] },
  { g: 4, plis: 'c', coups: 2, trous: [4, 4] },
  { g: 4, plis: 'cc', coups: 1, trous: [4, 4] },
  { g: 6, plis: 'cc', coups: 1, trous: [4, 4] },
  { g: 6, plis: 'e', coups: 2, trous: [3, 3] },
  { g: 6, plis: 'ed', coups: 2, trous: [5, 6] },
  { g: 6, plis: 'x', coups: 2, trous: [3, 4] },
  { g: 6, plis: 'xd', coups: 2, trous: [5, 6] },
  { g: 6, plis: 'ddd', coups: 1, trous: [6, 8] },
  { g: 6, plis: 'dxd', coups: 1, trous: [5, 6] },
  { g: 6, plis: 'ddd', coups: 2, trous: [6, 8] },
  { g: 6, plis: 'dxd', coups: 2, trous: [6, 8] },
  { g: 6, plis: 'dxd', coups: 2, trous: [8, 10] },
  { g: 7, plis: 'dxd', coups: 2, trous: [8, 10] },
  { g: 7, plis: 'ddxd', coups: 2, trous: [8, 10] },
  { g: 6, plis: 'dx', coups: 1, trous: [3, 4], eff: true },
  { g: 6, plis: 'dx', coups: 2, trous: [5, 6], eff: true },
  { g: 6, plis: 'dxd', coups: 1, trous: [5, 6], eff: true },
  { g: 6, plis: 'dxd', coups: 2, trous: [6, 8], eff: true },
  { g: 7, plis: 'dxd', coups: 2, trous: [8, 10], eff: true }
].map((p, i) => ({ niveau: i + 1, seuil: FEUILLES, eff: false, ...p }));
export const NIVEAUX = PARAMS.slice(0, 10);
export const parametres = L => PARAMS[Math.min(20, Math.max(1, L)) - 1];

// ---------- Tirage ----------
// Un pli : { n: [nx, ny], d }, le rabat est le côté où n·p > d (même repère que dessin.js).
const RT = Math.SQRT1_2, TYPES = { c: 'c', e: 'e', d: 'ce', x: 'x', l: 'cex' };
export const cle = (r, q) => r + ',' + q;
export const lire = k => k.split(',').map(Number);
const refl = ({ n: [a, b], d }, r, q) => { const x = q + 0.5, y = r + 0.5, h = 2 * (a * x + b * y - d); return [Math.round(y - h * b - 0.5), Math.round(x - h * a - 0.5)] };
const cote = ({ n: [a, b], d }, r, q) => a * (q + 0.5) + b * (r + 0.5) - d;
function plisPossibles(cou, g, types) {
  const occ = [...cou.keys()].map(lire), cand = [];
  for (const sens of [1, -1]) {
    for (let k = 1; k < g; k++) cand.push({ n: [sens, 0], d: sens * k }, { n: [0, sens], d: sens * k });
    for (let k = 2 - g; k < g - 1; k++) cand.push({ n: [sens * RT, -sens * RT], d: sens * k * RT });
    for (let k = 2; k < 2 * g - 1; k++) cand.push({ n: [sens * RT, sens * RT], d: sens * k * RT });
  }
  return cand.filter(p => {
    const mv = occ.filter(([r, q]) => cote(p, r, q) > 1e-6), reste = new Set(occ.filter(([r, q]) => cote(p, r, q) <= 1e-6).map(([r, q]) => cle(r, q)));
    if (mv.length < 3 || !reste.size || !mv.every(([r, q]) => reste.has(cle(...refl(p, r, q))))) return false;
    return types.includes(p.n[0] && p.n[1] ? 'x' : 2 * mv.length >= occ.length ? 'c' : 'e');
  });
}
// Une feuille du niveau L : { g, plis, coups [[l, c]], parCoup (trous dépliés de chaque coup), trous (Set « l,c ») }.
// vus : trous déjà sortis dans la partie ; jamais deux fois les mêmes, sauf si tout est épuisé.
export function tirer(L, rnd = Math.random, vus = new Set()) {
  const { g, plis: seq, coups: nb, trous: [mn, mx] } = parametres(L);
  for (let essai = 0; essai < 5000; essai++) {
    if (essai === 2000) vus.clear();
    let cou = new Map(); const plis = [], coupees = new Set();
    for (let r = 0; r < g; r++) for (let q = 0; q < g; q++) cou.set(cle(r, q), [cle(r, q)]);
    for (const t of seq) {
      const ps = plisPossibles(cou, g, TYPES[t]); if (!ps.length) break;
      const p = ps[entier(ps.length, rnd)], n = new Map(); plis.push(p);
      for (const [k, l] of cou) { const [r, q] = lire(k), h = cote(p, r, q); if (Math.abs(h) < 1e-6) l.forEach(o => coupees.add(o));
        const v = h > 1e-6 ? cle(...refl(p, r, q)) : k; n.set(v, [...(n.get(v) || []), ...l]) }
      cou = n;
    }
    if (plis.length < seq.length) continue;
    const cand = [...cou.keys()].filter(k => !cou.get(k).some(o => coupees.has(o))), coups = [];
    while (coups.length < nb && cand.length) coups.push(cand.splice(entier(cand.length, rnd), 1)[0]);
    if (coups.length < nb || !coups.some(k => cou.get(k).length > 1)) continue;
    const parCoup = coups.map(k => cou.get(k)), trous = parCoup.flat(), sig = [...trous].sort().join(' ');
    if (trous.length < mn || trous.length > mx || vus.has(sig)) continue;
    vus.add(sig);
    return { g, plis, coups: coups.map(lire), parCoup: parCoup.map(l => l.map(lire)), trous: new Set(trous) };
  }
  throw Error('tirage impossible au niveau ' + L);
}

// ---------- Correction ----------
export function corriger(F, coches) {
  const justes = [...coches].filter(k => F.trous.has(k)), faux = [...coches].filter(k => !F.trous.has(k)), oublies = [...F.trous].filter(k => !coches.has(k));
  return { ok: !faux.length && !oublies.length, justes, faux, oublies };
}

// ---------- Partie ----------
export class Partie {
  constructor(mode, niveau, rnd = Math.random) {
    this.survie = mode === 'survie'; this.niveau = this.survie ? 1 : niveau; this.rnd = rnd;
    this.vus = new Set(); this.coches = new Set(); this.F = null;
    this.jouees = 0; this.reussies = 0; this.trouves = 0;
    this.palier = 0; this.propre = true;   // Fiesta : feuilles justes au niveau en cours, sans erreur jusqu'ici
  }
  get p() { return parametres(this.niveau) }
  get finieNiveaux() { return !this.survie && this.jouees >= FEUILLES }
  suivante() { this.coches.clear(); return (this.F = tirer(this.niveau, this.rnd, this.vus)) }
  cocher(r, q) {
    if (r < 0 || q < 0 || r >= this.F.g || q >= this.F.g) return false;
    const k = cle(r, q); this.coches.has(k) ? this.coches.delete(k) : this.coches.add(k); return true;
  }
  // Renvoie la correction, avec niveau (celui de la feuille) et monte (nouveau niveau, 21 : victoire ; ou 0).
  valider() {
    const res = { ...corriger(this.F, this.coches), niveau: this.niveau, monte: 0 };
    this.jouees++; this.trouves += res.justes.length;
    if (res.ok) this.reussies++;
    if (!this.survie) return res;
    if (!res.ok) this.propre = false;
    else if (++this.palier >= MONTEE) {
      this.niveau += this.propre && this.niveau + 2 <= SAUT_MAX ? 2 : 1;
      this.palier = 0; this.propre = true; this.vus.clear(); res.monte = this.niveau;
    }
    return res;
  }
}
