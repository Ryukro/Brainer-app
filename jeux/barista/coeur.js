// Barista — cœur du jeu : règles, niveaux et tirage (logique pure, testée par test-coeur.mjs). Source : fiche.md §3, §5 et §10.
import { hasard, melanger, pioche } from '../../app/commun/hasard.js';
export { hasard };

// Niveaux 1 à 20 : cote 0 machines au centre, sous les commandes, 1 une de chaque côté ; empl verres par machine ; cmd commandes affichées ;
// ing ingrédients différents au plus ; mel % de mélanges ; prep1, prep2 préparation d'une boisson à 1 ou 2 doses (s) ; marge avant débordement (s) ; voy verres prêts sur les flèches
export const NIVEAUX = [[0, 1, 6, 1, 0, 3.5, 5.5, 8, 1], [0, 2, 6, 1, 0, 5.5, 8.5, 7.8, 1], [0, 2, 6, 1, 0, 5.5, 8.5, 7.6, 1], [1, 2, 6, 1, 0, 5.5, 8.5, 7.5, 1], [1, 3, 6, 2, 50, 7.5, 11, 7.3, 1],
  [1, 3, 6, 2, 50, 7.5, 11, 7.1, 1], [1, 3, 6, 2, 50, 7.5, 11, 6.9, 1], [1, 4, 9, 2, 50, 9, 13, 6.7, 0], [1, 4, 9, 2, 50, 9, 13, 6.5, 0], [1, 4, 9, 2, 50, 9, 13, 6.3, 0],
  [1, 6, 12, 2, 50, 9, 13, 6.1, 0], [1, 6, 12, 2, 50, 11.5, 16, 5.9, 0], [1, 6, 12, 2, 50, 11.5, 16, 5.7, 0], [1, 6, 12, 2, 50, 11.5, 16, 5.5, 0], [1, 6, 12, 2, 50, 11.5, 16, 5.3, 0],
  [1, 6, 12, 2, 50, 13.5, 19.5, 5.1, 0], [1, 6, 12, 2, 50, 13.5, 19.5, 4.9, 0], [1, 6, 12, 2, 50, 13.5, 19.5, 4.7, 0], [1, 6, 12, 2, 50, 13.5, 19.5, 4.5, 0], [1, 6, 12, 2, 50, 13.5, 19.5, 4.3, 0]]
  .map(([cote, empl, cmd, ing, mel, prep1, prep2, marge, voy]) => ({ cote, empl, cmd, ing, mel, prep1, prep2, marge, voy }));
export const SEUILS = [30, 34, 37, 40, 43, 46, 48, 50, 53, 55];   // Niveaux : commandes de la partie, à servir en 2 min ; la dernière servie termine le niveau
export const valeur = L => 1000 * L / SEUILS[Math.min(L, 10) - 1];   // points d'un verre servi en Niveaux
export const DUREE = 120;

// Heure de pointe (Survie) : verres servis par niveau, et niveau suivant. Montée rapide (REGLES.md §3) : un niveau sans débordement fait sauter le suivant, jusqu'au niveau 8.
export const SURVIE = { cote: 1, empl: 6 }, RAIL_SURVIE = 12;   // même disposition du niveau 1 au niveau 20 : machines sur les côtés, 6 places chacune, rail à 12 emplacements (remplis selon cmd)
export const MONTEE = 15, NIVEAU_MAX = 20;
export const suivant = (L, sansPerte) => sansPerte && L + 2 <= 8 ? L + 2 : L + 1;

export const RETOUR_COMMANDE = 3;
export const IDS = ['cafe', 'lait', 'chocolat', 'caramel', 'vanille', 'chantilly'];
export const MAX_DOSES = 2;   // par commande et par verre : un simple, un double ou deux simples (décision de Ryukro, 26/12/2026)
export const dosesDe = m => Object.values(m).reduce((s, n) => s + n, 0);

// Un mélange : { cafe: 1, lait: 2 } (1 simple, 2 double). cle : la même pour deux mélanges identiques.
export const cle = m => Object.keys(m).sort().map(k => k + m[k]).join('+');
const vide = () => ({ mix: {}, etat: 'vide', t: 0, p: 0, duree: 0, faux: false, deborde: false, d: undefined, commande: null });   // commande : celle qu'il a prise au rail

// Le service : commandes au rail et verres des deux machines.
// p : paramètres du niveau ; rnd : hasard ; total : commandes de la partie (au bout, le rail se vide : null à la place d'une commande). Verre : { mix, etat: 'vide' | 'compose' | 'prep' | 'pret' | 'rate', p, deborde, d } (voir dessin.js).
export function service(p, { rnd = Math.random, total = Infinity } = {}) {
  const commandes = [], machines = { '-1': [], 1: [] }, perdues = [];   // perdues : commandes de verres jetés ou débordés, qui reviendront
  let sac = [], ingr, doses, tailles, parues = 0;   // parues : commandes déjà accrochées, sans compter celles qui reviennent

  function reglage() {   // sacs du niveau : part exacte de mélanges par paquets de 20, ingrédients et doses équilibrés
    sac = []; ingr = pioche(IDS, { rnd }); doses = pioche([1, 1, 2, 2], { rnd, eviterRepetition: false });
    const max = Math.min(MAX_DOSES, Math.max(1, Math.round(p.ing)));
    tailles = pioche(max > 2 ? [2, 2, 3] : [max], { rnd, eviterRepetition: false });   // ingrédients différents d'un mélange
  }
  // Une commande perdue revient au rail après RETOUR_COMMANDE autres : l'objectif, lui, n'a pas changé.
  function rendre(v) { if (!v.commande) return;
    perdues.push({ mix: v.commande, dans: RETOUR_COMMANDE }); v.commande = null;
    if (parues >= total) { const i = commandes.indexOf(null); if (i >= 0) commandes[i] = commande() }   // plus de nouvelle commande : elle revient tout de suite
  }
  const affichee = (m, i) => !!commandes[i] && cle(commandes[i]) === cle(m);
  function commande(remplacee = '') {   // jamais deux commandes identiques affichées, sauf une perdue qui revient en fin de partie
    for (const q of perdues) q.dans--;
    const r = perdues.findIndex(q => q.dans < 0 && cle(q.mix) !== remplacee && !commandes.some((_, i) => affichee(q.mix, i)));
    if (r >= 0) return perdues.splice(r, 1)[0].mix;
    if (parues >= total) return perdues.length ? perdues.shift().mix : null;
    parues++;
    if (!sac.length) sac = melanger(Array.from({ length: 20 }, (_, i) => i < Math.round(p.mel / 5)), rnd);
    const n = sac.pop() ? tailles() : 1, vues = new Set(commandes.filter(Boolean).map(cle)); vues.add(remplacee);
    for (let essai = 0; ; essai++) {
      const ids = new Set(); while (ids.size < n) ids.add(essai < 8 ? ingr() : IDS[Math.floor(rnd() * IDS.length)]);
      const m = Object.fromEntries([...ids].map(id => [id, 1]));   // puis un double, si la limite de doses le permet
      if (n < MAX_DOSES && (essai < 8 ? doses() : 1 + Math.floor(rnd() * 2)) === 2) m[[...ids][Math.floor(rnd() * n)]] = 2;
      if (essai > 400) vues.delete(remplacee);   // toutes les autres sont déjà au rail
      if (!vues.has(cle(m)) || essai > 2000) return m;
    }
  }
  function completer() {
    const n = Math.max(1, Math.round(p.empl));
    for (const k of [-1, 1]) { const M = machines[k];
      while (M.length < n) M.push(vide());
      for (let i = M.length - 1; i >= 0 && M.length > n; i--) if (M[i].etat === 'vide') M.splice(i, 1) }
    while (commandes.length < Math.round(p.cmd)) commandes.push(commande());
  }
  function prendre(v) {   // la commande affichée qui correspond au verre quitte le rail, une autre la remplace
    const i = commandes.findIndex((_, i) => affichee(v.mix, i));
    if (i < 0) return false;
    v.commande = commandes[i]; commandes[i] = commande(cle(commandes[i])); return true;
  }
  const phase = (v, etat, duree) => { v.etat = etat; v.t = 0; v.duree = duree; v.p = etat === 'pret' ? 1 : 0 };
  const gater = (v, deborde) => { rendre(v); v.etat = 'rate'; v.deborde = deborde; v.d = 0 };
  reglage(); completer();

  return {
    commandes, machines,
    get centre() { return !p.cote },
    get p() { return p },
    verres: vue => (p.cote ? machines[vue] || [] : [...machines[-1], ...machines[1]]),   // au centre, les deux machines sur un écran
    machineDe: v => (machines[-1].includes(v) ? -1 : 1),
    modifiable: v => !!v && (v.etat === 'vide' || v.etat === 'compose'),
    // Ingrédient touché : simple, double, retiré ; MAX_DOSES en tout (au bout, un simple se retire sans passer par le double). Renvoie true si le verre a changé.
    doser(v, id) {
      if (!this.modifiable(v)) return false;
      const a = v.mix[id] || 0, plein = dosesDe(v.mix) >= MAX_DOSES;
      if (plein && !a) return false;
      const n = plein ? 0 : (a + 1) % 3;
      if (n) v.mix[id] = n; else delete v.mix[id];
      v.etat = Object.keys(v.mix).length ? 'compose' : 'vide'; return true;
    },
    // Bouton du verre : 'lance', 'servi', 'jete' ou null. Un mélange sans commande se prépare quand même ; il est jugé de nouveau une fois plein.
    agir(v) {
      if (v.etat === 'compose') { v.faux = !prendre(v); phase(v, 'prep', dosesDe(v.mix) > 1 ? p.prep2 : p.prep1); return 'lance' }
      if (v.etat !== 'pret' && v.etat !== 'rate') return null;
      const r = v.etat === 'pret' ? 'servi' : 'jete'; Object.assign(v, vide()); return r;
    },
    // Jeter un verre en route, ou vider un mélange pas encore lancé ; sa commande reviendra.
    jeter(v) { if (v.etat !== 'prep' && v.etat !== 'compose') return false; rendre(v); Object.assign(v, vide()); return true },
    // Avance de dt s ; renvoie ce qui arrive : [{ quoi: 'pret' | 'faux' | 'deborde', v }]
    avancer(dt) {
      const faits = [];
      for (const v of [...machines[-1], ...machines[1]]) {
        if (v.etat === 'rate') { v.d += dt; continue }
        if (v.etat !== 'prep' && v.etat !== 'pret') continue;
        v.t += dt; const q = v.t / v.duree;
        if (v.etat === 'prep') { v.p = Math.min(1, q); if (q >= 1) { if (v.faux && !prendre(v)) { gater(v, false); faits.push({ quoi: 'faux', v }) } else { phase(v, 'pret', p.marge); faits.push({ quoi: 'pret', v }) } } }
        else { v.p = Math.max(0, 1 - q); if (q >= 1) { gater(v, true); faits.push({ quoi: 'deborde', v }) } }
      }
      return faits;
    },
    passer(q) { p = q; reglage(); completer() }   // niveau suivant : verres et commandes en cours gardés
  };
}
