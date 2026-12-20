// Katana — module du jeu pour le hub de Brainer (contrat : REGLES.md §1).
// Spec : jeux/katana/fiche.md ; référence visuelle et animations : jeux/katana/maquette.html.
// Logique pure dans coeur.js (niveaux, volées, trajectoires, coupe, score) ; rendu dans dessin.js ; ici : décor, tutoriel, partie.
// Le cadre tient le bandeau, le minuteur (Niveaux), les vies et le score de Mille coupes, la pause, la fin et les stats.
import * as C from './coeur.js';
import * as D from './dessin.js';
import { preparer, pointeur, charte } from '../../app/commun/canvas.js';   // briques communes (REGLES.md §9)

const VERSION = '0.2.0';   // aussi écrite en clair dans l'objet exporté (vitrine.py)
const COULEUR = { nuit: '#b8ee5c', jour: '#457510', contraste: '#c4f55a' };
const tirerDecor = () => D.DECORS[Math.floor(Math.random() * D.DECORS.length)];   // fiche §2 : au hasard à chaque partie

// ---------- Décor d'accueil : le décor tiré, des feuilles qui tombent, un fruit tranché de temps en temps ----------
function decor(canvas) {
  const c = canvas.getContext('2d'), nom = tirerDecor();
  let raf = 0;
  const dessiner = ms => {
    const { l, h, dpr } = preparer(canvas, c), t = ms / 1000;
    c.drawImage(D.decor(nom, l, h, dpr), 0, 0, l, h);
    if (nom === 'bambous') for (let i = 0; i < 5; i++) { const ft = (t * 0.07 + i * 0.21) % 1; D.feuilleTombante(c, l * (0.1 + i * 0.2) + Math.sin(t * 1.4 + i) * 20, -30 + ft * (h + 60), t * 0.9 + i, 20) }
    const cycle = t % 6;   // toutes les 6 s, une coupe au milieu de l'écran
    if (cycle < 2.4) D.sceneCoupe(c, l, h, cycle, dpr, D.FRUITS[Math.floor(t / 6) % D.FRUITS.length]);
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Vignette du hub : une pastèque tranchée au sommet de son arc (2,6 s) ----------
function vignette(canvas) {
  const c = canvas.getContext('2d');
  let raf = 0, avant = 0;
  const dessiner = ms => {
    if (ms - avant >= 33) { avant = ms; const { l, h, dpr } = preparer(canvas, c); D.vignette(c, l, h, ms / 1000, dpr) }   // 30 images/s suffisent
    raf = requestAnimationFrame(dessiner);
  };
  raf = requestAnimationFrame(dessiner);
  return { arreter: () => cancelAnimationFrame(raf) };
}

// ---------- Tutoriel : 3 cartes animées (fiche §6) ----------
const TUTO = [
  { titre: 'Tranche', texte: 'Glisse ton doigt sur les fruits pour les trancher avant qu’ils retombent.', decor: 'bambous', scene: (c, l, h, t, dpr) => D.sceneCoupe(c, l, h, t, dpr, 'pasteque') },
  { titre: 'Évite les bombes', texte: 'Ne touche jamais une bombe : sa mèche est allumée.', decor: 'planches', scene: D.sceneBombe },
  { titre: 'Marque des points', texte: 'Chaque fruit tranché rapporte. Un fruit qui tombe ou une bombe touchée est une erreur.', decor: 'bambous',
    scene: (c, l, h, t, dpr, K) => D.sceneErreur(c, l, h, t, dpr, K.jeu, K.err) }
];
function carteTuto(k) {
  return canvas => {
    const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit });
    let raf = 0;
    const dessiner = ms => {
      const { l, h, dpr } = preparer(canvas, c);
      c.drawImage(D.decor(TUTO[k].decor, Math.max(l, 300), Math.max(h, 300), dpr), 0, 0, l, h);
      TUTO[k].scene(c, l, h, ms / 1000, dpr, K);
      raf = requestAnimationFrame(dessiner);
    };
    raf = requestAnimationFrame(dessiner);
    return { arreter: () => cancelAnimationFrame(raf) };
  };
}

// ---------- Partie ----------
function partie({ canvas, mode, niveau, signaler, vibrations }) {
  const c = canvas.getContext('2d'), K = charte(canvas, { jeu: COULEUR.nuit });
  const survie = mode === 'survie', rnd = C.hasard(Math.floor(Math.random() * 2 ** 31)), nomDecor = tirerDecor();
  canvas.style.touchAction = 'none';
  let L = survie ? 1 : Math.min(10, Math.max(1, niveau));
  const score = survie ? null : new C.Score(L);
  let t = 0, raf = 0, avant = performance.now(), enPause = false, arret = false, finie = false;
  let cal = C.calendrier(L, rnd), iCal = 0;
  let faitNiv = 0, perteNiv = false, vies = 3;          // Mille coupes : fruits tranchés dans le palier, vie perdue dans le palier
  let tranches = 0, comboMax = 0, secousse = 0;
  const objets = [], moities = [], gouttes = [], effets = [], feuilles = [], traits = new Map();
  let geo = preparer(canvas, c), couche = null, cc = null;
  const journal = [];                                    // fiche §7 : une entrée par volée
  const vib = ms => { if (vibrations) try { navigator.vibrate?.(ms) } catch (e) {} };

  // couche persistante : taches de jus, entailles fraîches (effacées lentement)
  const nouvelleCouche = () => {
    couche = document.createElement('canvas'); couche.width = canvas.width; couche.height = canvas.height;
    cc = couche.getContext('2d'); cc.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
  };
  nouvelleCouche();

  const signal = (type, d = {}) => signaler(type, survie ? d : { ...d, score: score.score });

  function lancerVolee(vo) {
    const sommet = geo.h * (0.2 + rnd() * 0.15), entree = { t: +t.toFixed(2), lvl: L, obj: vo.objs.join(''), res: [], combo: 0 };
    journal.push(entree);
    vo.objs.forEach((k, i) => {
      const sorte = k === 'b' ? 'bombe' : C.SORTES[Math.floor(rnd() * C.SORTES.length)];
      const o = C.lancer(sorte, L, geo.l, geo.h, rnd, vo.piege ? { k: i, n: vo.objs.length, sommet } : null);
      o.retard = vo.piege ? 0 : i * 0.12; o.entree = entree; o.i = i; objets.push(o);
    });
  }

  function palier() {   // Mille coupes : palier franchi
    if (L >= C.NIVEAU_MAX) { signaler('niveau', { niveau: C.NIVEAU_MAX + 1 }); return }   // le cadre déclare la victoire
    const avantL = L; L = C.suivant(L, !perteNiv); faitNiv = 0; perteNiv = false;
    cal = C.calendrier(L, rnd, t + 1.2); iCal = 0;
    signaler('niveau', { niveau: L });
    effets.push({ k: 'banniere', txt: `Palier ${L}` + (L - avantL > 1 ? '  ×2' : ''), t: 0, d: 1.6 });
  }

  function erreur(x, y, bombe) {
    effets.push({ k: 'croix', x, y, t: 0, d: 1 });
    vib(bombe ? 120 : 30);
    if (survie) { perteNiv = true; vies--; if (bombe && vies > 0) secousse = 0.3; signal('erreur'); signal('vie') }
    else { if (bombe) score.bombe(); signal('erreur') }
  }

  function couper(o, ax, ay, bx, by, trait) {
    o.coupe = true;
    const ang = Math.atan2(by - ay, bx - ax);
    if (o.sorte === 'bombe') { o.entree.res[o.i] = 'bombe'; effets.push({ k: 'boum', x: o.x, y: o.y, r: o.r, t: 0, d: 0.8, g: Math.floor(rnd() * 1e6) }); return erreur(o.x, o.y, true) }
    o.entree.res[o.i] = 'ok@' + t.toFixed(2);
    tranches++; trait.n++; comboMax = Math.max(comboMax, trait.n); o.entree.combo = Math.max(o.entree.combo, trait.n);
    vib(8);
    if (survie) { signaler('reussite', { niveau: L }); faitNiv++ }
    else { score.fruit(); signal('reussite', { niveau: L, points: 0 }) }
    const pts = survie ? 1000 / C.MONTEE(L) : score.v;
    effets.push({ k: 'txt', txt: '+' + Math.round(pts), x: o.x, y: o.y - o.r, t: 0, d: 0.9 });
    if (trait.n >= 3) { const e = effets.find(e => e.trait === trait); if (e) { e.txt = `Combo ×${trait.n}`; e.t = 0.1 } else effets.push({ k: 'combo', trait, txt: `Combo ×${trait.n}`, x: bx, y: by - 40, t: 0, d: 1.1 }) }
    const nx = -Math.sin(ang), ny = Math.cos(ang), ec = 70 + rnd() * 40;
    for (const [cote, s] of [['haut', -1], ['bas', 1]]) moities.push({ sorte: o.sorte, r: o.r, x: o.x + nx * s * 2, y: o.y + ny * s * 2, vx: o.vx * 0.7 + nx * s * ec, vy: Math.min(o.vy, 0) * 0.4 + ny * s * ec - 60, g: Math.max(900, o.g), ang, va: s * (2 + rnd() * 2), cote });
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, sp = 120 + rnd() * 320, a = ang + s * Math.PI / 2 + (rnd() - 0.5) * 1.6;
      gouttes.push({ x: o.x, y: o.y, vx: Math.cos(a) * sp + o.vx * 0.3, vy: Math.sin(a) * sp - 80, r: 1.5 + rnd() * 2.8, t: 0, d: 0.5 + rnd() * 0.4, col: D.JUS[o.sorte] }) }
    D.tache(cc, o.x, o.y, o.r * (0.6 + rnd() * 0.3), D.JUS[o.sorte] + '80', rnd, nomDecor === 'planches');
    if (nomDecor === 'bambous') for (let i = 0; i < 2; i++) feuilles.push(feuilleNeuve(o.x + (rnd() - 0.5) * 40, o.y - 10, true));
    if (survie && faitNiv >= C.MONTEE(L)) palier();
  }
  const feuilleNeuve = (x, y, souffle) => ({ x, y, vx: souffle ? (rnd() - 0.5) * 160 : 10 + rnd() * 20, vy: souffle ? -60 - rnd() * 60 : 25 + rnd() * 20, a: rnd() * 6.28, va: (rnd() - 0.5) * 3, ph: rnd() * 6.28, L: 16 + rnd() * 10 });

  // ---------- Saisie : une lame par doigt (fiche §3) ----------
  const bas = e => {
    if (enPause || finie) return;
    const { x, y } = pointeur(canvas, e);
    try { canvas.setPointerCapture(e.pointerId) } catch (er) {}
    traits.set(e.pointerId, { pts: [{ x, y, t }], n: 0, x0: x, y0: y });
  };
  const bouge = e => {
    const tr = traits.get(e.pointerId); if (!tr || enPause || finie) return;
    const { x, y } = pointeur(canvas, e), q = tr.pts[tr.pts.length - 1];
    if (Math.hypot(x - q.x, y - q.y) < 3) return;
    tr.pts.push({ x, y, t }); if (tr.pts.length > 40) tr.pts.shift();
    for (const o of objets) if (!(o.retard > 0) && C.touche(o, q.x, q.y, x, y)) couper(o, q.x, q.y, x, y, tr);
  };
  const haut = e => {
    const tr = traits.get(e.pointerId); if (!tr) return;
    if (tr.n > 0 && nomDecor === 'planches') {   // entaille fraîche le long d'un geste qui a tranché
      const q = tr.pts[tr.pts.length - 1], dx = q.x - tr.x0, dy = q.y - tr.y0, Lg = Math.hypot(dx, dy);
      if (Lg > 30) { const k = Math.min(1, 240 / Lg); D.entaille(cc, q.x - dx * k, q.y - dy * k, q.x, q.y, 6 + rnd() * 3, rnd, 1) }
    }
    traits.delete(e.pointerId);
  };
  canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', bouge);
  canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut);

  // ---------- Boucle ----------
  function etape(dt) {
    t += dt;
    if (!arret) while (iCal < cal.length && cal[iCal].t <= t) lancerVolee(cal[iCal++]);
    for (const o of objets) {
      if (o.retard > 0) { o.retard -= dt; continue }
      C.avancer(o, dt);
      if (C.sorti(o, geo.h)) { o.sorti = true; if (o.sorte !== 'bombe') { o.entree.res[o.i] = 'rate'; erreur(Math.min(geo.l - 24, Math.max(24, o.x)), geo.h - 26, false) } }
    }
    for (let i = objets.length - 1; i >= 0; i--) if (objets[i].coupe || objets[i].sorti) objets.splice(i, 1);
    for (const m of moities) { m.vy += m.g * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.ang += m.va * dt }
    for (let i = moities.length - 1; i >= 0; i--) if (moities[i].y > geo.h + moities[i].r * 2) moities.splice(i, 1);
    for (const g of gouttes) { g.t += dt; g.vy += 900 * dt; g.x += g.vx * dt; g.y += g.vy * dt }
    for (let i = gouttes.length - 1; i >= 0; i--) if (gouttes[i].t >= gouttes[i].d) gouttes.splice(i, 1);
    for (const e of effets) e.t += dt / e.d;
    for (let i = effets.length - 1; i >= 0; i--) if (effets[i].t >= 1) effets.splice(i, 1);
    if (nomDecor === 'bambous' && rnd() < dt * 0.6) feuilles.push(feuilleNeuve(rnd() * geo.l, -20, false));
    for (const f of feuilles) { f.vx *= 1 - dt * 1.5; f.vy += (40 - f.vy) * dt * 1.2; f.x += (f.vx + Math.sin(t * 2 + f.ph) * 30) * dt; f.y += f.vy * dt; f.a += (f.va + Math.sin(t * 2 + f.ph)) * dt }
    for (let i = feuilles.length - 1; i >= 0; i--) if (feuilles[i].y > geo.h + 30) feuilles.splice(i, 1);
    if (secousse > 0) secousse -= dt;
    if (Math.floor(t) !== Math.floor(t - dt)) { cc.save(); cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalCompositeOperation = 'destination-out'; cc.fillStyle = 'rgba(0,0,0,.025)'; cc.fillRect(0, 0, couche.width, couche.height); cc.restore() }
    if (survie && !arret && iCal >= cal.length && !objets.length) { cal = C.calendrier(L, rnd, t + 0.5); iCal = 0 }   // palier plus long que 2 min : la charge reprend
    if (arret && !objets.some(o => o.sorte !== 'bombe')) finir();   // les objets déjà lancés finissent leur vol
  }

  function dessiner(ms) {
    const dt = Math.min(0.05, (ms - avant) / 1000); avant = ms;
    if (!enPause && !finie) etape(dt);
    if (finie) return;
    geo = preparer(canvas, c);
    if (couche.width !== canvas.width || couche.height !== canvas.height) nouvelleCouche();
    const { l, h, dpr } = geo, sx = secousse > 0 ? (Math.random() - 0.5) * 12 * secousse / 0.3 : 0, sy = secousse > 0 ? (Math.random() - 0.5) * 12 * secousse / 0.3 : 0;
    c.save(); c.translate(sx, sy);
    c.drawImage(D.decor(nomDecor, l, h, dpr), 0, 0, l, h);
    c.drawImage(couche, 0, 0, l, h);
    for (const f of feuilles) D.feuilleTombante(c, f.x, f.y, f.a, f.L);
    const pointes = [...traits.values()].map(tr => tr.pts[tr.pts.length - 1]);
    for (const o of objets) {
      if (o.retard > 0) continue;
      if (o.sorte === 'bombe') D.bombe(c, o.x, o.y, o.r, o.ang * 0.3, t, dpr, Math.max(0, ...pointes.map(q => 1 - Math.hypot(q.x - o.x, q.y - o.y) / 70)));
      else D.fruit(c, o.sorte, o.x, o.y, o.r, o.ang, dpr);
    }
    for (const m of moities) D.moitie(c, m.sorte, m.x, m.y, m.r, m.ang, m.cote, dpr);
    for (const g of gouttes) D.goutte(c, g.x, g.y, g.vx, g.vy, g.r, g.col, 1 - g.t / g.d);
    for (const e of effets) {
      if (e.k === 'boum') D.explosion(c, e.x, e.y, e.r, e.t, C.hasard(e.g));
      else if (e.k === 'croix') D.croix(c, e.x, e.y, e.t, K.err);
    }
    for (const tr of traits.values()) D.lame(c, tr.pts, t);
    for (const e of effets) {
      if (e.k === 'txt') D.texte(c, e.txt, e.x, e.y, e.t, { couleur: K.jeu, police: K.police });
      else if (e.k === 'combo') D.texte(c, e.txt, e.x, e.y, e.t, { couleur: '#ffd66b', taille: 24, pop: true, monte: 20, police: K.police });
      else if (e.k === 'banniere') D.banniere(c, l, h, e.txt, e.t, K.jeu);
    }
    c.restore();
    raf = requestAnimationFrame(dessiner);
  }

  function finir() {
    if (finie) return;
    finie = true; cancelAnimationFrame(raf);
    const stats = [{ nom: 'Fruits tranchés', valeur: String(tranches) }, { nom: 'Plus grand combo', valeur: comboMax >= 3 ? '×' + comboMax : '—' }];
    signaler('fin', { stats, journal: { v: VERSION, decor: nomDecor, volees: journal.slice(-400) }, ...(survie ? {} : { score: score.score }) });
  }

  if (survie) signaler('niveau', { niveau: L });
  raf = requestAnimationFrame(dessiner);

  return {
    pause() { enPause = true; traits.clear() },
    reprendre() { enPause = false; avant = performance.now() },
    // Fin demandée par le cadre (2 minutes écoulées, plus de vie, victoire) : plus aucun lancer, les fruits en vol finissent, puis fin.
    terminer() { arret = true; if (survie) finir() },
    arreter() {
      finie = true; cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', bas); canvas.removeEventListener('pointermove', bouge);
      canvas.removeEventListener('pointerup', haut); canvas.removeEventListener('pointercancel', haut);
    },
    redimensionner() { geo = preparer(canvas, c) }
  };
}

export default {
  id: 'katana',
  nom: 'Katana',
  categorie: 'att',
  version: '0.2.0',   // lu par scripts/vitrine.py : garder la valeur écrite en clair
  accroche: 'Tranche les fruits, jamais les bombes.',
  couleur: COULEUR,
  vie: D.VIE_SVG,
  tutoriel: TUTO.map((x, k) => ({ titre: x.titre, texte: x.texte, dessin: carteTuto(k) })),
  modes: {
    niveaux: { objectif: 'Maîtrises-tu ce niveau ? Tranche tout, évite les bombes, 2 min.' },
    survie: { nom: 'Mille coupes', objectif: 'Jusqu’où tiendras-tu ? Les fruits pleuvent de plus en plus vite. 3 vies.', etape: 'Palier', montee: C.MONTEE }
  },
  niveaux: C.NIVEAUX,
  seuilAu: L => C.parametres(L).seuil,
  decor,
  vignette,
  partie
};
