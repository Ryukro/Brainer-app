// Barista — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/barista/fiche.md ; la maquette (jeux/barista/maquette.html) joue cette même partie.
// Logique pure dans coeur.js ; rendu dans dessin.js ; ici : décor, vignette, tutoriel, partie (saisie, écrans, signaux au cadre).
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)
import { horloge } from '../../app/commun/horloge.js';
import { niveauxEssai } from '../../app/commun/essai.js';

const VERSION = '0.1.4';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#ff8080', jour: '#b3262a', contraste: '#ff7f7f' };
const PRET = 1.2, PASSAGE = 1.5, PERTE = 1.9, RETOUR = 0.9, ALERTE = 3, CONFIRMER = 1.5, VALIDE = 1.6;   // s : « Prêt ? » ; niveau franchi, dans la jauge ; vie perdue (jeu figé) ; texte d'un retour ; « Débordé » sur l'onglet ; attente du second toucher pour jeter ; « Niveau validé ! »

// Dessin animé dans une toile du cadre : peindre(c, l, h, t), au plus une image toutes les `pas` ms
function animer(canvas, peindre, pas = 0) {
  const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit }); let raf = 0, avant = -1e9;
  const image = ms => {
    raf = requestAnimationFrame(image);
    if (ms - avant < pas) return;
    avant = ms; const { l, h } = preparer(canvas, c);
    if (l > 0 && h > 0) { teintes(K); peindre(c, l, h, ms / 1000) }
  };
  raf = requestAnimationFrame(image);
  return { arreter: () => cancelAnimationFrame(raf) };
}
const teintes = K => { D.COULEURS.jeu = K.jeu; D.COULEURS.onacc = K.onacc; D.COULEURS.police = K.police };

// Niveaux à charge fixe depuis la 0.1.3 : un record au-dessus de 1 000 × niveau, venu d'avant, est ramené au maximum (niveau réussi).
try {
  const cle = 'brainer.barista.stats.v2', st = JSON.parse(localStorage.getItem(cle) || 'null'); let change = false;
  for (let n = 1; st && n <= 10; n++) { const r = st.records?.[`niveaux-${n}`]; if (r?.score > 1000 * n) { r.score = 1000 * n; change = true } }
  if (change) localStorage.setItem(cle, JSON.stringify(st));
} catch (e) {}

function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d'), survie = mode === 'survie';
  let K = charte(canvas, { jeu: COULEUR.nuit });
  const table = niveauxEssai('barista') || C.NIVEAUX, param = n => ({ ...C.NIVEAUX[n - 1], ...table[n - 1], ...(survie ? C.SURVIE : {}) });
  let L = survie ? 1 : niveau;
  const total = mode === 'niveaux' && C.SEUILS[L - 1] || Infinity;   // Niveaux : charge fixe, la dernière commande servie termine la partie
  const s = C.service(param(L), { total }), v = C.valeur(L);
  const temps = horloge({ duree: survie ? 1e9 : C.DUREE, signaler: survie ? null : signaler });
  canvas.style.touchAction = 'none';
  let raf = 0, avant = performance.now(), t = 0, enPause = false, finie = false, fermeture = null, attente = PRET;
  let vue = 0, geo = null, banniere = null, faits = 0, perte = false, servis = 0, debordes = 0;
  let vies = 3, vie = null, passage = null, rempli = 0;   // Survie : vies restantes, vie qu'on vient de perdre { reste, ou, t }, niveau qu'on vient de franchir { mot, t }, jauge affichée
  const choisi = { '-1': null, 0: null, 1: null };   // le verre choisi sur chaque écran
  const alertes = { '-1': 0, 1: 0 }, retours = [], journal = [], suivi = new Map();   // suivi : verre → son entrée au journal
  const actif = () => !enPause && !finie && !fermeture && !vie && attente <= 0;

  // Le retour s'affiche sur le verre, ou au-dessus de la flèche vers sa machine quand on regarde ailleurs
  function dire(verre, ok, mot) {
    const i = s.verres(vue).indexOf(verre), b = i >= 0 ? geo?.verres[i] : geo?.onglets.find(o => o.v === s.machineDe(verre)) || geo?.onglets[0];
    if (!b) return;
    const l = canvas.clientWidth; retours.push({ x: Math.min(l - 62, Math.max(62, b.x + b.l / 2)), y: i >= 0 ? b.y + b.h * 0.42 : b.y - 26, ok, mot, t: 0 });
  }
  function agir(verre) {
    const jAv = suivi.get(verre), attenteService = verre.t, r = s.agir(verre);
    if (r === 'lance') { const j = { t: temps.instant, lvl: L, m: s.centre ? 0 : s.machineDe(verre), mix: C.cle(verre.mix), faux: verre.faux || undefined, res: 'fin' }; journal.push(j); suivi.set(verre, j) }
    if (r === 'servi') {
      if (jAv) { jAv.res = 'ok'; jAv.att = +attenteService.toFixed(2) }
      servis++; dire(verre, true, `✓ +${Math.round(survie ? 1000 / C.MONTEE : v)}`);
      signaler('reussite', survie ? { niveau: L } : { niveau: L, points: v });
      if (survie && ++faits >= C.MONTEE) monter();
      if (servis >= total) { fermeture = { t: VALIDE, vu: true }; banniere = { titre: 'Niveau validé !', sous: `${total} commandes en ${duree()}`, t: 0, duree: VALIDE + 1 } }
    }
  }
  function monter() {
    const vers = L >= C.NIVEAU_MAX ? C.NIVEAU_MAX + 1 : C.suivant(L, !perte), saut = vers - L > 1;
    faits = 0; perte = false;
    signaler('niveau', { niveau: vers });   // au-delà de 20 : le cadre déclare la victoire et appelle terminer()
    if (vers > C.NIVEAU_MAX) return;
    L = vers; s.passer(param(L));
    passage = { mot: saut ? `★ Niveau ${L} · un niveau sauté` : `Niveau ${L}`, t: 0 }; rempli = 0;
  }
  function arrive({ quoi, v: verre }) {
    const j = suivi.get(verre), m = s.machineDe(verre);
    if (quoi === 'pret') { if (j) { j.vue = vue; if (j.faux) j.sauve = true } return }
    if (quoi === 'faux') { if (j) j.res = 'faux'; return }
    if (j) j.res = 'deb';
    debordes++; perte = true; alertes[m] = ALERTE; dire(verre, false, '✕ Débordé');
    signaler('erreur');
    if (survie) {
      vies--; vie = { reste: Math.max(0, vies), ou: m < 0 ? ' à gauche' : ' à droite', t: 0 };
      signaler('vie');   // la troisième : le cadre appelle terminer()
      if (vibrations) try { navigator.vibrate?.(vies > 0 ? [120, 60, 180] : [180, 80, 320]) } catch (e) {}   // après le signal : remplace la vibration courte du cadre
    }
    if (fermeture && !fermeture.vu) { fermeture.vu = true; if (!s.centre) { vue = m; retours.length = 0 } }   // montrer le verre qui a coûté la partie
  }

  // ---------- Saisie : deux zones par place ; clavier sur ordinateur ----------
  // Le cadran fait avancer ; le verre corrige, sans jamais jeter une bonne boisson d'un seul toucher
  let aJeter = null;   // { verre, t } : un second toucher le jette
  function jeter(verre) { const j = suivi.get(verre), enRoute = verre.etat === 'prep'; if (s.jeter(verre) && enRoute && j) j.res = 'jete'; aJeter = null }
  function toucherCadran(verre) { if (verre.etat === 'vide') choisi[vue] = verre; else agir(verre) }
  function corriger(verre) {
    const e = verre.etat;
    if (e === 'pret' || e === 'rate') return agir(verre);
    if (e === 'prep') { if (aJeter?.verre === verre) jeter(verre); else aJeter = { verre, t: CONFIRMER }; return }
    if (e === 'compose' && choisi[vue] === verre) return jeter(verre);
    choisi[vue] = verre;
  }
  const bas = ev => {
    if (!actif() || !geo) return;
    const { x, y } = pointeur(canvas, ev), sur = b => D.dans(b, x, y);
    const o = geo.onglets.find(sur); if (o) { vue = o.v; return }
    const V = s.verres(vue), a = geo.zones.findIndex(z => sur(z.cadran)), b = geo.zones.findIndex(z => sur(z.verre)); if (a >= 0) return toucherCadran(V[a]); if (b >= 0) return corriger(V[b]);
    const k = geo.ingredients.findIndex(sur); if (k >= 0 && choisi[vue]) s.doser(choisi[vue], D.INGREDIENTS[k].id);
  };
  const touche = ev => {
    if (!actif() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const V = s.verres(vue), chiffre = /^(?:Digit|Numpad)([1-6])$/.exec(ev.code);
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { if (!s.centre) vue = Math.max(-1, Math.min(1, vue + (ev.key === 'ArrowLeft' ? -1 : 1))) }
    else if (chiffre) { if (choisi[vue] && !ev.repeat) s.doser(choisi[vue], D.INGREDIENTS[chiffre[1] - 1].id) }
    else if (ev.key === 'Tab') { if (V.length) choisi[vue] = V[(V.indexOf(choisi[vue]) + (ev.shiftKey ? V.length - 1 : 1) + (ev.shiftKey && !choisi[vue] ? 1 : 0)) % V.length] }
    else if (ev.key === ' ' || ev.key === 'Enter') { if (choisi[vue] && !ev.repeat) agir(choisi[vue]) }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (choisi[vue] && !ev.repeat) corriger(choisi[vue]) }
    else return;
    ev.preventDefault();
  };
  canvas.addEventListener('pointerdown', bas); addEventListener('keydown', touche);

  // ---------- Boucle ----------
  function etape(dt) {
    t += dt;
    for (const r of retours) r.t += dt; while (retours.length && retours[0].t >= RETOUR) retours.shift();
    if (banniere && (banniere.t += dt) >= banniere.duree) banniere = null;
    if (passage && (passage.t += dt) >= PASSAGE) passage = null;
    rempli = Math.min(faits, rempli + dt * 5);
    if (vie && (vie.t += dt) >= PERTE && !fermeture) vie = null;
    if (vie && !fermeture) return;   // jeu figé : on voit quelle machine a débordé, et rien d'autre ne déborde pendant ce temps
    for (const m of [-1, 1]) alertes[m] = Math.max(0, alertes[m] - dt);
    if (fermeture) { for (const v of [...s.machines[-1], ...s.machines[1]]) if (v.etat === 'rate') v.d += dt; if ((fermeture.t -= dt) <= 0) finir(); return }   // le dernier verre finit de déborder
    if (attente > 0) { attente -= dt; return }
    if (aJeter && ((aJeter.t -= dt) <= 0 || aJeter.verre.etat !== 'prep')) aJeter = null;
    for (const f of s.avancer(dt)) if (!fermeture || !fermeture.vu) arrive(f);
    if (temps.avancer(dt)) finir();
  }
  // À tous les niveaux : un verre qui va déborder, ou vient de déborder, sur la machine qu'on ne voit pas
  const deborde = m => s.machines[m].some(x => x.etat === 'rate' && x.deborde);
  const alerte = m => (alertes[m] > 0 ? 'deborde' : s.machines[m].some(x => x.etat === 'pret' && x.p < D.URGENCE) ? 'vite' : null);
  function dessiner(ms) {
    const dt = Math.min(0.1, Math.max(0, (ms - avant) / 1000)); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    raf = requestAnimationFrame(dessiner);
    const { l, h } = preparer(canvas, c);
    if (l < 40 || h < 40) return;
    teintes(K); D.fond(c, l, h);
    if (enPause) return;   // commandes et verres cachés : pas de réflexion pendant la pause
    const V = s.verres(vue), voir = !s.centre && param(L).voy > 0, prets = m => (voir ? s.machines[m].filter(x => x.etat === 'pret').length : 0), i = V.indexOf(choisi[vue]);
    geo = D.partie(c, l, h, { vue, centre: s.centre, places: survie ? C.RAIL_SURVIE : 0, commandes: s.commandes, machines: { [vue]: V }, choisi: i < 0 ? null : i, aJeter: aJeter ? V.indexOf(aJeter.verre) : null, voyants: { '-1': prets(-1), 1: prets(1) }, alertes: { '-1': alerte(-1), 1: alerte(1) }, rates: { '-1': deborde(-1), 1: deborde(1) }, t });
    for (const r of retours) D.retour(c, r.x, r.y, r.ok, r.mot, r.t / RETOUR);
    if (survie) D.jauge(c, l, rempli, C.MONTEE, passage && { q: passage.t / PASSAGE, mot: passage.mot });
    if (vie) D.viePerdue(c, l, h, { q: Math.min(vie.reste ? 1 : 0.6, vie.t / PERTE), reste: vie.reste, ou: vie.ou, y: vie.reste ? undefined : h });   // la dernière reste, en bas, sous le verre qui l'a coûtée
    if (banniere) D.annonce(c, l, h, banniere.titre, banniere.sous, Math.min(1, banniere.t / 0.15, (banniere.duree - banniere.t) / 0.25));
    else if (attente > 0) D.annonce(c, l, h, 'Prêt ?');
  }
  const duree = () => { const n = Math.floor(temps.ecoule); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` };
  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    signaler('fin', { stats: [{ nom: 'Verres servis', valeur: mode === 'niveaux' ? `${servis} / ${total}` : String(servis) }, servis >= total ? { nom: 'Terminé en', valeur: duree() } : { nom: 'Débordés', valeur: String(debordes) }], journal: { v: VERSION, wh: [canvas.clientWidth, canvas.clientHeight], essai: table !== C.NIVEAUX, verres: journal.slice(-400) } });
  }

  if (survie) signaler('niveau', { niveau: 1 });
  raf = requestAnimationFrame(dessiner);
  return {
    pause() { enPause = true },
    reprendre() { enPause = false; avant = performance.now(); K = charte(canvas, { jeu: COULEUR.nuit }) },
    terminer() { fermeture = fermeture || { t: D.DUREE_DEBORDEMENT + 0.3, vu: false } },   // plus de vie, ou niveau 20 franchi
    arreter() { finie = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', bas); removeEventListener('keydown', touche) },
    essai: { s, choisi, etape, get vue() { return vue }, get geo() { return geo }, get niveau() { return L }, get vie() { return vie }, get passage() { return passage }, get faits() { return faits }, get attente() { return attente } }   // tests et maquette seulement
  };
}

const carte = k => canvas => animer(canvas, (c, l, h, t) => { D.fond(c, l, h); D.variante(c, l, h, 200 + k, t) });

export default {
  id: 'barista',
  nom: 'Barista',
  categorie: 'att',
  version: '0.1.4',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Deux machines, deux mains, trop de commandes.',
  couleur: COULEUR,
  vie: `<path d="${D.VIE}"/>`,
  essai: true,   // lit les niveaux d'essai de l'outil de difficulté, dans la copie privée seulement
  tutoriel: [
    { titre: 'Lis les commandes', texte: 'Elles pendent aux rails. Une icône : simple. Deux fois la même : double. Retiens-en une.', dessin: carte(0) },
    { titre: 'Prépare sur une machine', texte: 'Touche un verre libre, puis les ingrédients : une fois simple, deux fois double, trois fois retiré. ▶ lance. Une erreur ? Touche deux fois le verre.', dessin: carte(1) },
    { titre: 'Sers à temps', texte: 'Vert : c’est prêt, touche ✓. Orange : vite, il va déborder ! Trop tard, il déborde : en Survie, une vie perdue. La corbeille libère la place.', dessin: carte(2) }
  ],
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? 2 min pour servir toutes les commandes.' },
    survie: { nom: 'Heure de pointe', objectif: `Jusqu’où tiendras-tu ? Un niveau tous les ${C.MONTEE} verres. 3 vies, une par débordement.`, montee: C.MONTEE }
  },
  niveaux: C.SEUILS.map((seuil, i) => ({ niveau: i + 1, seuil, ...C.NIVEAUX[i] })),
  decor: canvas => animer(canvas, D.decor),
  vignette: canvas => animer(canvas, D.vignette, 33),
  partie
};
