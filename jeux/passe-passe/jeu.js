// Passe-passe — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/passe-passe/fiche.md ; référence visuelle : jeux/passe-passe/maquette.html, qui joue avec ce même module.
// Logique pure dans coeur.js ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.1.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#c4a1ff', jour: '#6b3fc4', contraste: '#cba8ff' };
const EFFET = 1, REPRISE = 0.9, ANNONCE = 1.5;   // durée d'un retour ; « Prêt ? » après une pause ; annonce d'un niveau (s)

// Dessin animé dans une toile du cadre : peindre(c, l, h, t), au plus une image toutes les `pas` ms
function animer(canvas, peindre, pas = 0) {
  const c = canvas.getContext('2d'); let raf = 0, avant = -1e9;
  const image = ms => {
    raf = requestAnimationFrame(image);
    if (ms - avant < pas) return;
    avant = ms; const { l, h } = preparer(canvas, c);
    if (l > 0 && h > 0) peindre(c, l, h, ms / 1000);
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// depart, rayonX : options de la maquette (niveau de départ en Survie ; montrer les balles pendant le mélange)
function partie({ canvas, mode, niveau, signaler, vibrations, depart = 1, rayonX = () => false }) {
  const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit }), survie = mode === 'survie';
  const table = niveauxEssai('passe-passe') || C.NIVEAUX;
  canvas.style.touchAction = 'none';
  let L = survie ? depart : Math.min(10, Math.max(1, niveau)), tirer = C.tirage(L, Math.random, table);
  // Niveaux : les 8 tours sont tirés d'avance ; le temps affiché est leur durée exacte, gelé pendant la réponse.
  const tours = survie ? null : Array.from({ length: C.TOURS }, tirer);
  const temps = survie ? null : horloge({ duree: tours.reduce((s, m) => s + C.dureeTour(m), 0), signaler });
  let raf = 0, avant = performance.now(), enPause = false, reprise = 0, finie = false, dernier = false;
  let n = 0, faits = 0, perte = false, justes = 0, parfaits = 0, serie = 0, joues = 0, banniere = null;
  let m, phase, t, leve, cible, penche, jetons, rang, essais, effets, ouverts, debutRep, entree;
  const journal = [];

  function nouveau() {
    m = survie ? tirer() : tours[n]; n++; phase = 'entree'; t = 0; entree = banniere ? ANNONCE : C.ENTREE;
    leve = Array(m.gob).fill(0); cible = Array(m.gob).fill(0); penche = Array(m.gob).fill(0);
    jetons = Array(m.balles.length).fill(null); effets = []; ouverts = new Set(); rang = 0; essais = 0;
    journal.push({ lvl: L, coul: m.couleurs ? 1 : 0, bal: m.balles.length, rep: [] });
  }
  const passer = p => { phase = p; t = 0 };
  const slotDe = g => m.fin.slots[g];

  function choisir(g) {
    if (phase !== 'reponse' || enPause || reprise > 0 || t < 0.12 || ouverts.has(g)) return;
    const b = m.fin.balles.indexOf(g), voulue = m.couleurs ? m.ordre[rang] : b, ok = b >= 0 && b === voulue;
    journal[journal.length - 1].rep.push([ok ? 1 : b >= 0 ? 2 : 0, +(t - debutRep).toFixed(2)]); debutRep = t;   // 1 juste, 0 gobelet vide, 2 autre couleur
    jetons[essais++] = ok ? 'ok' : 'err';
    if (ok) {
      justes++; ouverts.add(g); cible[g] = 1; serie++;
      const compte = !survie || faits < C.montee(L, table); faits++;   // Survie : au-delà de la montée, une balle ne rapporte plus (1 000 points par niveau)
      effets.push({ type: 'ok', g, t: 0, mot: compte ? `✓ +${Math.round(survie ? 1000 / C.montee(L, table) : C.valeur(L))}` : '✓' });
      signaler('reussite', compte ? { niveau: L } : { niveau: L, points: 0 });
    } else {
      serie = 0; perte = true; effets.push({ type: 'err', g, t: 0, vide: !m.couleurs });
      if (m.couleurs) { const g2 = m.fin.balles[voulue]; ouverts.add(g2); cible[g2] = 1; effets.push({ type: 'oubli', g: g2, t: 0 }) }   // la bonne balle se montre ; le gobelet touché reste fermé
      else { ouverts.add(g); cible[g] = 1 }
      signaler('erreur');
      if (survie) { if (vibrations) try { navigator.vibrate?.(140) } catch (e) {} signaler('vie') }
    }
    rang++;
    if (essais >= m.balles.length || dernier) bilan();
  }
  function bilan() {
    if (jetons.every(j => j === 'ok')) parfaits++;
    joues++;
    m.fin.balles.forEach(g => { if (!ouverts.has(g)) { ouverts.add(g); cible[g] = 1; effets.push({ type: 'oubli', g, t: 0 }) } });
    passer('bilan');
  }
  function apresTour() {
    if (dernier) return finir();
    if (!survie) return n >= C.TOURS ? finir() : nouveau();
    if (faits >= C.montee(L, table)) {
      const vers = L >= C.NIVEAU_MAX ? C.NIVEAU_MAX + 1 : C.suivant(L, !perte), saute = vers - L > 1;
      faits = 0; perte = false; signaler('niveau', { niveau: vers });   // au-delà de 20 : le cadre déclare la victoire
      if (vers > C.NIVEAU_MAX) return finir();
      L = vers; tirer = C.tirage(L, Math.random, table);
      banniere = { texte: `Niveau ${L}`, sous: saute ? 'Sans faute : un niveau sauté' : '', t: 0 };
    }
    nouveau();
  }

  // ---------- Saisie : toucher un gobelet ; chiffres 1 à 9 au clavier (places de gauche à droite, de haut en bas) ----------
  const bas = ev => {
    if (!ev.isPrimary || phase !== 'reponse') return;
    const p = pointeur(canvas, ev), G = D.geometrie(canvas.clientWidth, canvas.clientHeight, m.gob); let g = -1, d = G.u * 0.62;
    m.fin.slots.forEach((s, i) => { const q = G.place(m.places[s]), e = Math.hypot(p.x - q.x, (p.y - q.y + G.u * 0.4) * 0.9); if (e < d) { d = e; g = i } });
    if (g >= 0) choisir(g);
  };
  const touche = ev => { const s = +ev.key - 1; if (!(s >= 0) || ev.repeat || finie) return; const g = m.fin.slots.indexOf(s); if (g >= 0) choisir(g) };
  canvas.addEventListener('pointerdown', bas); addEventListener('keydown', touche);

  // ---------- Boucle ----------
  function etape(dt) {
    if (reprise > 0) { reprise -= dt; return }
    t += dt; temps?.avancer(dt, phase !== 'reponse');
    if (banniere && (banniere.t += dt) >= ANNONCE) banniere = null;
    for (const e of effets) e.t += dt;
    for (let i = 0; i < m.gob; i++) { const d = cible[i] - leve[i]; leve[i] += Math.sign(d) * Math.min(Math.abs(d), dt / 0.22) }
    if (phase === 'entree' && t >= entree) { passer('montre'); m.balles.forEach(g => { cible[g] = 1 }) }
    else if (phase === 'montre' && t >= C.montre(m)) { passer('couvre'); cible.fill(0) }
    else if (phase === 'couvre' && t >= C.COUVRE) { leve.fill(0); passer('melange') }
    else if (phase === 'melange' && t >= m.duree) { passer('reponse'); debutRep = 0; if (dernier) finir() }
    else if (phase === 'bilan') { if (t >= C.BILAN - 0.25) cible.fill(0); if (t >= C.BILAN) apresTour() }
  }
  function consigne() {
    const N = m.balles.length;
    if (phase === 'reponse') return m.couleurs ? { texte: `Où est la ${D.BALLES[m.ordre[rang]].nom} ?`, k: m.ordre[rang], jetons } : { texte: N > 1 ? `Où sont les ${N} balles ?` : 'Où est la balle ?', jetons };
    if (phase === 'bilan') return { texte: jetons.every(j => j === 'ok') ? 'Bien vu !' : 'Passe-passe !', jetons };
    const sous = survie ? `Niveau ${L} · ${Math.min(faits, C.montee(L, table))} / ${C.montee(L, table)} balles` : `Tour ${n} / ${C.TOURS}`;
    return { texte: phase === 'melange' ? (N > 1 ? 'Suis-les des yeux' : 'Suis-la des yeux') : m.couleurs ? 'Retiens les couleurs' : N > 1 ? `Regarde les ${N} balles` : 'Regarde la balle', sous };
  }
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    const { l, h } = preparer(canvas, c); if (l < 40 || h < 160) return;   // zone masquée ou pas encore mise en page
    const G = D.geometrie(l, h, m.gob), cachees = enPause || reprise > 0;
    const e = phase === 'melange' ? C.etat(m, t) : phase === 'reponse' || phase === 'bilan' ? C.etat(m, 1e9) : { pos: m.places, balles: m.balles, saut: null };
    const P = g => G.place(e.pos[g]), halo = [];
    penche.fill(0);
    for (const x of effets) if (x.type === 'err' && !x.vide && x.t < EFFET) { penche[x.g] = Math.sin(x.t * 32) * 0.12 * (1 - x.t / EFFET); halo[x.g] = K.err }
    D.fond(c, l, h);
    D.table(c, { G, ...e, saut: cachees ? null : e.saut, couleurs: m.couleurs, leve: cachees && phase !== 'reponse' && phase !== 'bilan' ? null : leve, penche, halo, alpha: phase === 'entree' ? D.cl((t - entree + C.ENTREE) / 0.25) : 1 });
    if (rayonX() && (phase === 'melange' || phase === 'reponse')) e.balles.forEach((g, b) => { if (!(e.saut && e.saut.balle === b)) { const q = P(g); D.balle(c, q.x, q.y - G.u * 0.2, G.u * 0.13, m.couleurs ? b : null) } });
    for (const x of effets) { const q = P(x.g);
      if (x.type === 'oubli' && leve[x.g] > 0.5) D.oubliee(c, q.x, q.y, G.u);
      if (x.type === 'ok' && x.t < EFFET) D.trouvee(c, q.x, q.y, G.u, x.t / EFFET, x.mot);
      if (x.type === 'err' && x.t < EFFET) D.ratee(c, q.x, q.y, G.u, x.t / EFFET, x.vide) }
    D.ecriteau(c, l, { ...consigne(), police: K.police });
    if (banniere) { const b = banniere, a = D.cl(b.t / 0.2) * (1 - D.cl((b.t - ANNONCE + 0.3) / 0.3)); D.annonce(c, l / 2, h * 0.46, b.texte, COULEUR.nuit, a, 38, K.police); if (b.sous) D.annonce(c, l / 2, h * 0.46 + 38, b.sous, '#fff', a, 18, K.police) }
    if (reprise > 0) D.annonce(c, l / 2, h * 0.5, 'Prêt ?', '#fff', 1, 36, K.police);
  }
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    signaler('fin', { stats: [{ nom: 'Balles trouvées', valeur: String(justes) }, { nom: 'Tours sans faute', valeur: `${parfaits} / ${joues}` }],
      journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, tours: journal.slice(-200) } });
  }

  if (survie) signaler('niveau', { niveau: L });
  nouveau(); raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; reprise = REPRISE; avant = performance.now() },
    terminer() { dernier = true },   // plus de vie : la dernière réponse se montre, puis fin
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', bas); removeEventListener('keydown', touche) }
  };
}

const carte = k => canvas => animer(canvas, (c, l, h, t) => D.sceneTuto(c, l, h, k, t));

export default {
  id: 'passe-passe',
  nom: 'Passe-passe',
  categorie: 'att',
  version: '0.1.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Ne quitte pas la balle des yeux.',
  couleur: COULEUR,
  vie: `<path d="${D.VIE}"/>`,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Suis la balle', texte: 'La balle se cache sous un gobelet, puis les gobelets se mélangent. Ne la quitte pas des yeux.', dessin: carte(0) },
    { titre: 'Touche le bon gobelet', texte: 'Quand tout s’arrête, touche le gobelet qui cache la balle. Prends ton temps pour répondre.', dessin: carte(1) },
    { titre: 'Attention aux ruses', texte: 'Plusieurs balles, feintes, balle qui saute, couleurs à retrouver. Un mauvais gobelet coûte une balle, ou une vie en Survie.', dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: `Maîtrises-tu ce niveau ? ${C.TOURS} tours, toutes les balles à retrouver.` },
    survie: { nom: 'Gala', objectif: 'Jusqu’où tiendras-tu ? Chaque mauvais gobelet coûte une vie. 3 vies.', montee: L => C.montee(L, niveauxEssai('passe-passe') || C.NIVEAUX) }
  },
  niveaux: C.SEUILS.map((seuil, i) => ({ niveau: i + 1, seuil, ...C.NIVEAUX[i] })),
  decor: canvas => animer(canvas, D.decor),
  vignette: canvas => animer(canvas, D.vignette, 33),
  partie
};
