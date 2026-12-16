// Tir forain — cœur du jeu (logique pure, sans affichage, testable sous Node : node jeux/tir-forain/test-coeur.mjs).
// Spec : jeux/tir-forain/fiche.md (§3 Règles, §5 Niveaux, §10 Paramètres). Rendu : dessin.js ; assemblage : jeu.js.
import { hasard, entier, melanger, pioche } from '../../app/commun/hasard.js';   // brique commune (REGLES.md §9)

export { hasard };
export const arrondi = x => Math.floor(x + 0.5);   // identique sous Node et dans la fiche

// ---------- Paramètres (fiche §5 et §10), niveaux 1 à 20 ----------
// trous (fentes), int (intervalle moyen entre deux sorties, s), pn (% de cibles à épargner), dbl (% de sorties doubles), cons (consigne),
// animaux (2, 3, puis 4 avec l'ours au palier 13 de Carton plein). Niveaux 1 à 10 calibrés ; paliers 11 à 20 : pas constant
// jusqu'aux limites humaines (0,45 s entre deux sorties, 0,4 s visible ; 35 % de doubles).
const T = [9, 9, 9, 12, 12, 12, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16];
const INT = [1.5, 1.42, 1.34, 1.26, 1.19, 1.12, 1.06, 1, 0.94, 0.89, 0.85, 0.8, 0.76, 0.71, 0.67, 0.63, 0.58, 0.54, 0.49, 0.45];
const PN = [15, 20, 22, 22, 25, 25, 27, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const DBL = [0, 0, 10, 10, 15, 15, 20, 20, 25, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35];
const consigneDe = L => (L <= 3 ? 'fixe' : L <= 7 ? 'annoncee' : L === 8 ? 'hasard' : 'hasard2');

// Constantes (fiche §3)
export const DOS = 0.2;            // s : toute cible se montre d'abord de dos, puis pivote
export const VISIBLE = 0.9;        // temps visible = 0,9 × intervalle
export const ECART = 0.15;         // sortie double : l'une reste visible 15 % de moins, l'autre 15 % de plus
export const TOUS = 16;            // cibles entre deux changements annoncés (niveaux 4 à 7)
export const ANNONCE = 1.1;        // s : pause après un changement annoncé
export const PAUSE_H = 0.5;        // s : pause après un changement au hasard
export const HASARD = [2, 5, 8, 11, 15, 19, 24, 30];   // s : écarts entre changements au hasard (pioche)
export const PART_SPAM = 0.2;      // Niveaux : part du maximum laissée à qui touche tout (25 % au plus, fiche §3)
export const NIVEAU_MAX = 20;
export const DUREE_VISEE = 115;    // s de sorties visées en Niveaux (≈ 2 min avec les pauses et la fin)
export const ANIMAUX = ['canard', 'lapin', 'loup'], ANIMAUX4 = [...ANIMAUX, 'ours'];
export const OURS_DES = 13;        // Carton plein : l'ours arrive au palier 13, annoncé par une affiche
export const ANNONCE_OURS = 3.2;   // s : durée de l'annonce (fentes vides, rien ne sort)
export const animauxDe = L => (L <= 2 ? ['canard', 'lapin'] : L < OURS_DES ? ANIMAUX : ANIMAUX4);   // le loup arrive au niveau 3
// L'ours sort d'abord moins souvent que les autres animaux (poids 0,4 au palier 13, + 0,2 par palier, 1 au palier 16) : pas de saut de difficulté.
export const poidsOurs = L => (L < OURS_DES ? 0 : Math.min(1, 0.4 + 0.2 * (L - OURS_DES)));
// Carton plein, lampions (fiche §3) : la jauge mesure le joueur sur les FENETRE dernières secondes (part des cibles visées touchées,
// un intrus pesant sa pénalité de Niveaux). Un palier dure de PALIER_MIN à PALIER_MAX secondes (REGLES.md §3, 30 s à 1 min) :
// franchi dès que, après PALIER_MIN, la jauge est au-dessus du seuil ; pas franchi à PALIER_MAX : un ticket, et le palier repart.
// Un intrus touché pèse comme sa pénalité de Niveaux, en cibles : (1 − PART_SPAM) × visées ÷ à épargner (4,5 au niveau 1, 1,9 dès le niveau 9).
export const poidsIntrus = L => (1 - PART_SPAM) * (100 - PN[Math.min(20, L) - 1]) / PN[Math.min(20, L) - 1];
export const SAUT_MAX = 8;          // Carton plein : un palier sans lampion perdu fait sauter le suivant, jusqu'au palier 8
export const FENETRE = 30, PALIER_MIN = 30, PALIER_MAX = 60;   // s
export const SEUIL = L => 0.7 + 0.1 * (Math.min(20, L) - 1) / 19;   // part de la jauge à tenir : 70 % au palier 1, 80 % au palier 20
// Cibles visées qu'un joueur parfait touche en FENETRE secondes (pauses de changement comprises) : la montée de Survie (REGLES.md §5) ;
// chacune vaut 1 000 ÷ montée, jusqu'à 1 000 par palier (le reste est versé en bonus quand le palier est franchi).
export function visees30(L) {
  const p = parametres(L), parCible = p.int / (1 + p.dbl / 100);
  const eff = p.cons === 'fixe' ? 1 : p.cons === 'annoncee' ? TOUS * parCible / (TOUS * parCible + ANNONCE + 0.6)
    : (HASARD.reduce((s, x) => s + x, 0) / HASARD.length) / (HASARD.reduce((s, x) => s + x, 0) / HASARD.length + PAUSE_H + 0.6);
  return Math.round(FENETRE * eff / parCible * (1 - p.pn / 100));
}
const simDe = L => (L <= 2 ? 1 : 4);   // plafond de sécurité des cibles dressées

// Charge d'un niveau (fiche §5) : nombre de sorties (événements), de cibles, de visées et à épargner, changements.
export function charge(L) {
  const i = L - 1, cons = consigneDe(L);
  const pause = n => cons === 'annoncee' ? Math.floor((n - 1) / TOUS) * (ANNONCE + 0.6) : cons === 'fixe' ? 0 : HASARD.length * (PAUSE_H + 0.6);
  let evts = arrondi(DUREE_VISEE / INT[i]); evts = arrondi((DUREE_VISEE - pause(evts * (1 + DBL[i] / 100))) / INT[i]);
  const cibles = evts + arrondi(evts * DBL[i] / 100), aEpargner = arrondi(cibles * PN[i] / 100);
  const changements = cons === 'annoncee' ? Math.floor((cibles - 1) / TOUS) : cons === 'fixe' ? 0 : HASARD.length;
  return { evts, cibles, visees: cibles - aEpargner, aEpargner, changements };
}

export const PARAMS = Array.from({ length: NIVEAU_MAX }, (_, i) => {
  const L = i + 1, k = L <= 10 ? charge(L) : null;
  return { niveau: L, trous: T[i], int: INT[i], vis: Math.round(INT[i] * VISIBLE * 100) / 100, pn: PN[i], dbl: DBL[i], cons: consigneDe(L), animaux: animauxDe(L).length,
    sim: simDe(L), ...(k ? { cibles: k.cibles, seuil: k.visees } : { seuil: 100 }) };
});
export const NIVEAUX = PARAMS.slice(0, 10);
export const parametres = L => PARAMS[Math.min(NIVEAU_MAX, Math.max(1, L)) - 1];
// Durée estimée d'une partie de Niveaux (s), pour le temps affiché.
export const dureeNiveau = L => { const p = parametres(L), k = charge(L);
  return k.evts * p.int + k.changements * ((p.cons === 'annoncee' ? ANNONCE : PAUSE_H) + 0.6) + DOS + p.vis * (1 + ECART) };

// ---------- Une partie ----------
// mode : 'niveaux' ou 'survie' ; niveau : 1 à 10 (Niveaux) ; rnd : hasard reproductible (tests).
// Le jeu appelle avancer(dt) à chaque image, taper(fente) au toucher ; les deux renvoient des événements à signaler.
export class Partie {
  constructor(mode, niveau = 1, rnd = Math.random) {
    this.mode = mode; this.survie = mode === 'survie'; this.rnd = rnd;
    this.niveau = this.survie ? 1 : Math.min(10, Math.max(1, niveau));
    this.t = 0; this.n = 0; this.e = 0; this.prochaine = 0.8; this.dernier = -1;
    this.actives = []; this.vise = ['canard']; this.attente = null; this.annonce = null; this.pauseDur = 0;
    this.score = 0; this.brut = 0; this.serie = 0; this.ok = 0; this.erreurs = 0; this.epargnes = 0; this.fautes = 0; this.reactions = [];
    this.pal = { t0: 0, paye: 0, faute: false }; this.fenetre = []; this.ours = null;   // Carton plein : palier en cours, tirs jugés des 30 dernières s ; annonce de l'ours
    this.journal = []; this.changements = []; this.finie = false; this.arret = false;
    this.reserve = melanger([0.5, 0.75, 1, 1.25, 1.5, 0.6, 0.9, 1.1, 1.4, 1], rnd);   // double compte-gouttes (REGLES.md §4)
    this.preparerNiveau(true);
  }
  get p() { return parametres(this.niveau) }
  get valeur() { return 1000 * this.niveau / this.p.seuil }   // Niveaux : valeur d'une cible visée
  // Pénalité d'un intrus (fiche §3) : tout toucher laisse 20 % du maximum (PART_SPAM) ; la somme brute est gardée
  // pour que les pénalités prises à 0 comptent quand même ; le score affiché reste entre 0 et le maximum.
  get penalite() { const c = this.k; return this.valeur * (1 - PART_SPAM) * c.visees / c.aEpargner }
  compter(d) { this.brut += d; this.score = Math.min(1000 * this.niveau, Math.max(0, this.brut)) }

  // Pioches du niveau en cours. Niveaux : charge exacte ; Carton plein : proportions tenues par des pioches sans remise.
  preparerNiveau(debut = false) {
    const p = this.p, rnd = this.rnd;
    if (!this.survie) {
      const k = charge(this.niveau);
      this.k = k;
      this.roles = melanger([...Array(k.aEpargner).fill('i'), ...Array(k.visees).fill('p')], rnd);
      this.evts = melanger([...Array(k.cibles - k.evts).fill(2), ...Array(2 * k.evts - k.cibles).fill(1)], rnd);
    } else {
      this.k = { cibles: Infinity };
      // rôles : par bloc de 100 cibles, pn à épargner réparties à intervalles réguliers (une par tranche de 100 ÷ pn, place tirée dans la tranche) :
      // toute fenêtre de 30 s en compte à peu près la même part, tout toucher n'y trouve jamais un creux d'intrus
      let bloc = [], k = 0;
      this.tirerRole = () => {
        if (k >= bloc.length) { bloc = Array(100).fill('p'); k = 0;
          for (let n = 0; n < p.pn; n++) bloc[Math.min(99, Math.floor((n + rnd()) * 100 / p.pn))] = 'i' }
        return bloc[k++];
      };
      this.tirerEvt = pioche([...Array(p.dbl).fill(2), ...Array(100 - p.dbl).fill(1)], { rnd, eviterRepetition: false });
    }
    // consigne : changements annoncés comptés en cibles ; au hasard, écarts et nature (1 ou 2 animaux) en pioche
    this.changement = p.cons === 'annoncee' ? this.n + TOUS : Infinity;
    if (p.cons === 'hasard' || p.cons === 'hasard2') {
      if (!this.hasard || debut) {
        this.hasard = melanger(HASARD.slice(), rnd); this.h = 0; this.chgt = this.t + this.hasard[0];
        // nature des changements : par bloc de 8, exactement la moitié à deux animaux (palier H2)
        this.doubles = [];
        for (let b = 0; b < 4; b++) this.doubles.push(...melanger(HASARD.map((_, k) => p.cons === 'hasard2' && k < HASARD.length / 2), rnd));
      } else if (p.cons === 'hasard2' && !this.doubles.some(Boolean)) this.doubles = this.doubles.map((_, k) => k % 2 === 1);
    } else { this.hasard = null; this.chgt = Infinity }
  }

  // Nouvelle consigne : jamais la même deux fois de suite ; un animal, ou deux si demandé (et si 3 animaux sont en jeu).
  nouvelleVise(deux = false) {
    const an = animauxDe(this.niveau); deux = deux && an.length > 2;
    const opts = deux ? an.flatMap((a, x) => an.slice(x + 1).map(b => [a, b])) : an.map(a => [a]);
    const cle = v => v.slice().sort().join(), act = cle(this.vise);
    const ok = opts.filter(v => cle(v) !== act);
    return ok[entier(ok.length, this.rnd)];
  }

  // Avance de dt secondes ; renvoie la liste des événements : { type: 'sortie' | 'rate' | 'epargne' | 'consigne' | 'fin', ... }
  avancer(dt) {
    const ev = [];
    if (this.finie) return ev;
    this.t += dt;
    const p = this.p, enJeu = () => this.actives.some(a => !a.res), reste = this.n < this.k.cibles && !this.arret;
    // Changement de consigne : vider, changer, relancer (fiche §3)
    // Annonce de l'ours (Carton plein, palier 13) : vider, annoncer, puis l'ours est la cible visée
    if (this.ours === 'attente' && !enJeu()) {
      const avant = this.vise; this.vise = ['ours']; this.ours = this.t;
      ev.push({ type: 'annonce', animal: 'ours', vise: this.vise, avant });
    }
    if (typeof this.ours === 'number' && this.t - this.ours >= ANNONCE_OURS) {
      this.ours = null; this.prochaine = this.t; if (this.hasard) this.chgt = this.t + this.hasard[this.h % this.hasard.length];
    }
    if (this.ours != null) { /* annonce : rien ne sort, aucun changement de consigne */ }
    else if (!this.attente && this.annonce == null && reste) {
      if (this.hasard && this.t >= this.chgt) this.attente = 'hasard';
      else if (this.n >= this.changement) this.attente = 'annoncee';
    }
    if (this.attente && !enJeu()) {
      const avant = this.vise;
      if (this.attente === 'hasard') { this.vise = this.nouvelleVise(this.doubles[this.h % this.doubles.length]); this.h++; this.pauseDur = PAUSE_H }
      else { this.vise = this.nouvelleVise(); this.changement = this.n + TOUS; this.pauseDur = ANNONCE }
      this.attente = null; this.annonce = this.t;
      this.changements.push(+this.t.toFixed(2));
      ev.push({ type: 'consigne', vise: this.vise, avant });
    }
    if (this.attente || this.ours != null) { /* plus rien ne se dresse : on attend que les fentes se vident */ }
    else if (this.annonce != null) {
      if (this.t - this.annonce >= this.pauseDur) { this.annonce = null; this.prochaine = this.t; if (this.hasard) this.chgt = this.t + this.hasard[this.h % this.hasard.length] }
    } else if (reste && this.t >= this.prochaine) this.sortir(ev);
    // cibles qui redescendent d'elles-mêmes
    for (const a of this.actives) if (!a.res && this.t >= a.t0 + a.deh) {
      a.tf = this.t;
      if (this.vise.includes(a.animal)) { a.res = 'rate'; this.serie = 0; this.erreurs++; this.juger('rate'); ev.push({ type: 'rate', cible: a }) }
      else { a.res = 'epargne'; this.epargnes++; ev.push({ type: 'epargne', cible: a }) }
      this.noter(a);
    }
    this.actives = this.actives.filter(a => !a.res || this.t - a.tf < 0.6);
    if (this.survie) this.palier(ev);
    if ((this.n >= this.k.cibles || this.arret) && !enJeu() && !this.finie) { this.finie = true; ev.push({ type: 'fin' }) }
    return ev;
  }

  sortir(ev) {
    const p = this.p, i = this.niveau - 1;
    let nb = this.survie ? this.tirerEvt() : (this.evts[this.e] || 1);
    nb = Math.min(nb, this.k.cibles - this.n, this.changement - this.n);
    const occupes = new Set(this.actives.map(a => a.i)), dehors = this.actives.filter(a => !a.res).length;
    const libres = [...Array(p.trous).keys()].filter(j => !occupes.has(j) && j !== this.dernier);
    if (dehors + nb > p.sim || libres.length < nb) { this.prochaine = this.t + 0.05; return }   // pas de place : on attend
    const pris = melanger(libres, this.rnd).slice(0, nb), autres = animauxDe(this.niveau).filter(x => !this.vise.includes(x));
    const tirer = liste => { const w = liste.map(x => x === 'ours' ? poidsOurs(this.niveau) : 1); let r = this.rnd() * w.reduce((s, x) => s + x, 0);
      for (let k = 0; k < liste.length; k++) { r -= w[k]; if (r < 0) return liste[k] } return liste[liste.length - 1] };   // l'ours pèse poidsOurs
    pris.forEach((j, q) => {
      const role = this.survie ? this.tirerRole() : this.roles[this.n];
      this.n++;
      const animal = tirer(role === 'p' || !autres.length ? this.vise : autres);
      const vis = p.vis * (nb > 1 ? (q ? 1 + ECART : 1 - ECART) : 1);
      const a = { i: j, animal, ev: this.e, t0: this.t, dos: DOS, deh: DOS + vis, vise: [...this.vise], dehors: dehors + q, coups: [], res: null, tf: null };
      this.actives.push(a); ev.push({ type: 'sortie', cible: a });
    });
    this.dernier = pris[0]; this.e++;
    this.prochaine = this.t + p.int * (0.6 + 0.4 * this.reserve[this.e % this.reserve.length]);
    void i;
  }

  // ---------- Carton plein : palier et jauge ----------
  juger(type) { if (this.survie && !this.victoire) { this.fenetre.push({ t: this.t, type }); if (type !== 'ok') this.pal.faute = true } }
  get duree() { return this.ours != null ? 0 : Math.max(0, this.t - this.pal.t0) }   // temps joué dans le palier (l'annonce n'en fait pas partie)
  // Jauge sur la fenêtre, rapportée à ce qu'un joueur parfait touche en 30 s (visees30) : elle part de 0 à chaque palier et se
  // remplit en 30 s ; part = (touchées − poids × intrus) ÷ visees30 ; perdus = (ratées + poids × intrus) ÷ visees30. Lampions sur 20.
  get jauge() {
    let ok = 0, rate = 0, intrus = 0;
    for (const e of this.fenetre) if (e.type === 'ok') ok++; else if (e.type === 'rate') rate++; else intrus++;
    const N = visees30(Math.min(this.niveau, NIVEAU_MAX)), w = poidsIntrus(this.niveau);
    return { N, ok, rate, intrus, part: Math.min(1, Math.max(0, ok - w * intrus) / N), lit: Math.min(1, ok / N), lost: Math.min(1, (rate + w * intrus) / N) };
  }
  // Chaque image : fenêtre glissante ; palier franchi (bonus, montée, saut sans faute) ou ticket perdu (à PALIER_MAX, le palier repart).
  palier(ev) {
    if (this.victoire || this.ours != null) { this.pal.t0 = this.t; return }
    while (this.fenetre.length && this.t - this.fenetre[0].t > FENETRE) this.fenetre.shift();
    const d = this.t - this.pal.t0, J = this.jauge, L = this.niveau;
    if (d >= PALIER_MIN && J.part >= SEUIL(L) - 1e-9) {
      const saut = !this.pal.faute && L < SAUT_MAX - 1, bonus = Math.max(0, visees30(L) - this.pal.paye);
      this.monter(saut ? 2 : 1);
      ev.push({ type: 'palier', depuis: L, bonus, saut, niveau: this.niveau });
    } else if (d >= PALIER_MAX) { this.pal = { t0: this.t, paye: this.pal.paye, faute: true }; ev.push({ type: 'ticket' }) }
  }
  monter(pas = 1) {
    this.pal = { t0: this.t, paye: 0, faute: false }; this.fenetre = [];
    if (this.niveau >= NIVEAU_MAX) { this.niveau = NIVEAU_MAX + 1; this.victoire = true; this.arret = true; return }   // niveau 20 franchi : victoire
    this.niveau += pas; this.preparerNiveau();
    if (this.niveau === OURS_DES) this.ours = 'attente';
  }
  // Lampions à afficher, sur 20 : Niveaux, la partie (colonne pleine = partie parfaite) ; Carton plein, la jauge des 30 dernières secondes.
  get lampions() {
    if (!this.survie) {   // un intrus éteint sa pénalité en cibles : à la fin, les lampions allumés restants = score ÷ maximum
      const u = 20 / this.k.visees; return { n: 20, lit: this.ok * u, lost: (this.erreurs - this.fautes + this.fautes * this.penalite / this.valeur) * u, seuil: null } }
    const J = this.jauge, S = SEUIL(Math.min(this.niveau, NIVEAU_MAX));
    return { n: 20, lit: 20 * J.lit, lost: 20 * J.lost, seuil: 20 * S, alerte: this.duree >= (PALIER_MIN + PALIER_MAX) / 2 && J.part < S };
  }

  // Toucher la fente j ; renvoie null (fente vide) ou { type: 'ok' | 'intrus', cible, points, compte?, gagne?, ticket?, monte? }.
  taper(j) {
    if (this.finie || this.victoire) return null;
    const a = this.actives.find(b => b.i === j && !b.res && this.t - b.t0 > 0.03);
    if (!a) return null;
    a.coups.push(+this.t.toFixed(2)); a.tf = this.t;
    if (this.vise.includes(a.animal)) {
      a.res = 'ok'; a.tr = +(this.t - a.t0 - a.dos).toFixed(3);
      this.serie++; this.ok++; this.reactions.push(this.t - a.t0 - a.dos);
      const r = { type: 'ok', cible: a, niveau: this.niveau, points: this.survie ? undefined : this.valeur };
      if (!this.survie) this.compter(this.valeur);
      else { this.juger('ok'); r.compte = this.pal.paye < visees30(this.niveau) - 1; if (r.compte) this.pal.paye++ }   // jamais plus de 1 000 par palier
      this.noter(a); return r;
    }
    a.res = 'intrus'; this.serie = 0; this.erreurs++; this.fautes++;
    const pen = this.survie ? 0 : this.penalite;
    if (pen) this.compter(-pen);
    this.juger('intrus');
    this.noter(a); return { type: 'intrus', cible: a, penalite: pen };
  }

  // Fin demandée (temps écoulé, plus de vies) : plus rien ne sort, les cibles levées finissent.
  terminer() { this.arret = true }

  // Journal (fiche §7) : une entrée par cible, les 400 dernières.
  noter(a) {
    const code = { canard: 'c', lapin: 'l', loup: 'w', ours: 'o' };
    this.journal.push({ t: +a.t0.toFixed(2), lvl: this.niveau, fente: a.i, animal: code[a.animal], vise: a.vise.map(x => code[x]).join(''),
      vis: +(a.deh - a.dos).toFixed(2), dehors: a.dehors, coups: a.coups, res: a.res, ...(a.tr != null ? { tr: a.tr } : {}) });
    if (this.journal.length > 400) this.journal.shift();
  }
  get precision() { return this.ok + this.erreurs ? this.ok / (this.ok + this.erreurs) : 0 }
  get reactionMoyenne() { return this.reactions.length ? Math.round(this.reactions.reduce((s, x) => s + x, 0) / this.reactions.length * 1000) : 0 }
}
