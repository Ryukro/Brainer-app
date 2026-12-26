// Passe-passe — cœur du jeu : niveaux, tirage d'un tour, positions au fil du mélange (logique pure, testée par test-coeur.mjs).
// Source : fiche.md §3, §5 et §10.
import { hasard, melanger, entier } from '../../app/commun/hasard.js';
export { hasard };

// Niveaux 1 à 20 : bal balles ; gob gobelets ; pas mouvements par tour (feintes et sauts compris) ; dur durée d'un mouvement (s) ;
// sim échanges à la fois ; fei feintes par tour ; sau sauts de balle par tour ; coul tours en couleurs, sur 4 (Niveaux seulement)
export const NIVEAUX = [
  [1, 3, 6, 0.7, 1, 0, 0, 0], [1, 3, 8, 0.55, 1, 0, 0, 0], [1, 4, 9, 0.46, 1, 1, 0, 0], [1, 4, 10, 0.42, 1, 1, 0, 0], [2, 5, 10, 0.42, 2, 1, 0, 0],
  [2, 5, 11, 0.38, 2, 2, 0, 0], [2, 6, 11, 0.34, 2, 2, 1, 1], [2, 6, 12, 0.32, 2, 2, 1, 1], [3, 7, 12, 0.32, 2, 2, 1, 2], [3, 7, 13, 0.31, 2, 2, 1, 3],
  [3, 8, 13, 0.3, 2, 2, 2, 3], [3, 8, 13, 0.29, 2, 3, 2, 3], [3, 8, 14, 0.28, 2, 3, 2, 3], [3, 9, 14, 0.28, 3, 3, 2, 3], [4, 9, 14, 0.28, 3, 3, 2, 3],
  [4, 9, 14, 0.27, 3, 3, 2, 3], [4, 9, 15, 0.26, 3, 3, 3, 3], [4, 9, 15, 0.25, 3, 3, 3, 3], [4, 9, 16, 0.22, 3, 4, 3, 3], [4, 9, 16, 0.2, 3, 4, 3, 3]   // 18 : limite humaine ; 19 et 20 : au-delà (fiche §9)
].map(([bal, gob, pas, dur, sim, fei, sau, coul]) => ({ bal, gob, pas, dur, sim, fei, sau, coul }));
export const TOURS = 10;                 // tours d'une partie de Niveaux : charge fixe
export const NIVEAU_MAX = 20;
export const SEUILS = NIVEAUX.slice(0, 10).map(p => p.bal * TOURS);   // balles d'une partie parfaite
export const valeur = L => 1000 * L / SEUILS[Math.min(L, 10) - 1];
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= 8 ? L + 2 : L + 1;        // montée rapide (REGLES.md §3)

// Paramètres d'un niveau, bornés (l'outil de difficulté peut écrire n'importe quoi)
export function parametres(L, table = NIVEAUX) {
  const p = { ...NIVEAUX[L - 1], ...table[L - 1] }, b = (v, a, z) => Math.min(z, Math.max(a, Math.round(v)));
  const gob = b(p.gob, 3, 9), bal = b(p.bal, 1, Math.min(4, gob - 1)), pas = b(p.pas, 1, 30), fei = b(p.fei, 0, pas), sau = b(p.sau, 0, pas - fei);
  return { bal, gob, pas, dur: Math.max(0.2, +p.dur), sim: b(p.sim, 1, Math.min(3, gob >> 1)), fei, sau, coul: b(p.coul, 0, 4) };
}

// Gala (Survie) : chaque niveau passe par trois épreuves, dans cet ordre. Un tour raté coûte une vie et refait la même épreuve.
// Balles blanches : jamais plus que de gobelets vides, sinon il suffit de suivre les vides ; à 4 balles, Foule ajoute des mouvements.
export const EPREUVES = ['Vitesse', 'Foule', 'Couleurs'];
export const MONTEE = EPREUVES.length;   // tours réussis pour franchir un niveau
export const LENT = 1.2, SURPLUS = 3;    // Foule et Couleurs : mouvements 20 % plus longs ; mouvements de plus quand Foule ne peut plus ajouter de balle
export function epreuve(L, k, table = NIVEAUX) {
  const p = parametres(L, table); if (k === 0) return p;
  const bal = k === 1 ? Math.min(4, p.bal + 1) : Math.max(2, p.bal), gob = Math.max(p.gob, 2 * bal);
  return { ...p, bal, gob, dur: p.dur * LENT, pas: p.pas + (k === 1 && bal === p.bal ? SURPLUS : 0) };
}
export const tourSurvie = (L, k, rnd = Math.random, table = NIVEAUX) => tour(epreuve(L, k, table), k === 2, rnd);

// Places sur la table : { x, y } en largeurs de gobelet, centrées sur 0. Rangées en quinconce.
export const RANG = 1.15;
const RANGEES = { 3: [3], 4: [4], 5: [3, 2], 6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };
export const rangees = gob => RANGEES[gob];
export function places(gob) {
  const R = RANGEES[gob];
  return R.flatMap((n, r) => Array.from({ length: n }, (_, i) => ({ x: i - (n - 1) / 2, y: (r - (R.length - 1) / 2) * RANG })));
}

// Trajet de A vers B, à l'avancement p : demi-ellipse, l'autre gobelet passe de l'autre côté
export const doux = p => { p = p < 0 ? 0 : p > 1 ? 1 : p; return p * p * (3 - 2 * p) };
export function trajet(A, B, p, sens) {
  const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, e = (d > 1.6 ? 0.68 : 0.42) * Math.sin(Math.PI * p) * sens;
  return { x: A.x + dx * p - dy / d * e, y: A.y + dy * p + dx / d * e };
}
const FEINTE = 0.42;   // une feinte va jusqu'à 42 % du trajet, puis revient
const avance = (k, u) => k.feinte ? FEINTE * Math.sin(Math.PI * doux(u)) : doux(u);

const ECART = 0.5;     // distance minimale entre deux gobelets qui ne s'échangent pas (largeurs)
function libre(paires, pl, slots) {   // vrai si aucun gobelet n'en traverse un autre
  for (let i = 1; i < 12; i++) {
    const u = i / 12, pos = slots.map(s => pl[s]), groupe = slots.map((_, g) => -1 - g);
    paires.forEach((k, n) => { const A = pl[slots[k.a]], B = pl[slots[k.b]], p = avance(k, u);
      pos[k.a] = trajet(A, B, p, k.sens); pos[k.b] = trajet(B, A, p, k.sens); groupe[k.a] = groupe[k.b] = n });
    for (let a = 0; a < pos.length; a++) for (let b = a + 1; b < pos.length; b++)
      if (groupe[a] !== groupe[b] && Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y) < ECART) return false;
  }
  return true;
}

export const REPOS = 0.07;                                   // entre deux mouvements (s)
export const dureeSaut = dur => Math.max(0.75, dur * 1.5);   // la balle qui saute doit se voir

// Un tour : p paramètres, couleurs (chaque balle est demandée à son tour), rnd.
// balles[i] : gobelet de la balle i au départ ; etapes : mouvements, avec l'état d'avant (slots : place de chaque gobelet ; balles) ;
// fin : { slots, balles } ; ordre : ordre des questions en couleurs ; duree : durée du mélange (s).
export function tour(p, couleurs = false, rnd = Math.random) {
  const pl = places(p.gob), tous = Array.from({ length: p.gob }, (_, i) => i);
  let slots = [...tous], balles = melanger([...tous], rnd).slice(0, p.bal), t = 0, der = '';
  const types = melanger(Array.from({ length: p.pas }, (_, i) => i < p.fei ? 'feinte' : i < p.fei + p.sau ? 'saut' : 'echange'), rnd);
  const depart = [...balles], etapes = types.map(type => {
    const e = { type, debut: t, slots: [...slots], balles: [...balles], paires: [] };
    if (type === 'saut') {
      e.dur = dureeSaut(p.dur); e.balle = entier(p.bal, rnd); e.de = balles[e.balle];
      const vides = tous.filter(g => !balles.includes(g)); e.vers = vides[entier(vides.length, rnd)];
      balles[e.balle] = e.vers; der = '';
    } else {
      e.dur = p.dur;
      const plein = rnd() < 0.7;   // 7 mouvements sur 10 au moins déplacent une balle
      for (let essai = 0, n = p.sim; ; essai++) {
        if (essai === 6000) { essai = 0; n = Math.max(1, n - 1); der = '' }
        const m = melanger([...tous], rnd), k = Array.from({ length: n }, (_, i) => ({ a: m[2 * i], b: m[2 * i + 1], sens: rnd() < 0.5 ? 1 : -1, feinte: type === 'feinte' && i === 0 }));
        if (k.some(({ a, b }) => Math.hypot(pl[slots[a]].x - pl[slots[b]].x, pl[slots[a]].y - pl[slots[b]].y) > 2.1)) continue;
        const cle = k.map(({ a, b }) => Math.min(a, b) + '-' + Math.max(a, b)).sort().join();
        if (cle === der || (plein && !balles.includes(k[0].a) && !balles.includes(k[0].b)) || !libre(k, pl, slots)) continue;
        e.paires = k; der = cle; break;
      }
      for (const { a, b, feinte } of e.paires) if (!feinte) [slots[a], slots[b]] = [slots[b], slots[a]];
    }
    t += e.dur + REPOS; return e;
  });
  return { gob: p.gob, couleurs, places: pl, balles: depart, etapes, duree: t, fin: { slots, balles }, ordre: melanger(balles.map((_, i) => i), rnd) };
}

// Instant t du mélange : pos (place de chaque gobelet), balles (gobelet de chaque balle), saut ({ balle, de, vers, p } ou null)
export function etat(m, t) {
  const e = m.etapes.find(x => t < x.debut + x.dur + REPOS);
  if (!e) return { pos: m.fin.slots.map(s => m.places[s]), balles: m.fin.balles, saut: null };
  const u = Math.min(1, Math.max(0, (t - e.debut) / e.dur)), pos = e.slots.map(s => m.places[s]);
  for (const k of e.paires) { const A = pos[k.a], B = pos[k.b], p = avance(k, u); pos[k.a] = trajet(A, B, p, k.sens); pos[k.b] = trajet(B, A, p, k.sens) }
  return { pos, balles: e.balles, saut: e.type === 'saut' ? { balle: e.balle, de: e.de, vers: e.vers, p: u } : null };
}

// Suite de tours d'un niveau : sur 4 tours, exactement `coul` sont en couleurs, dans le désordre
export function tirage(L, rnd = Math.random, table = NIVEAUX) {
  const p = parametres(L, table); let sac = [];
  return () => { if (!sac.length) sac = melanger([0, 1, 2, 3].map(i => i < p.coul), rnd); return tour(p, sac.pop(), rnd) };
}

// Durées fixes d'un tour hors mélange et réponse (s)
export const ENTREE = 0.4, COUVRE = 0.35, BILAN = 1.1;
export const montre = m => 0.9 + m.balles.length * (m.couleurs ? 0.45 : 0.25);   // balles visibles
export const dureeTour = m => ENTREE + montre(m) + COUVRE + m.duree + BILAN;     // réponse non comptée
