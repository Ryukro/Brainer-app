// Écrans communs d'un jeu (REGLES.md §2) : accueil, modes, niveaux, tutoriel, stats.
// Chaque fonction dessine l'écran dans ctx.app et renvoie, si besoin, une fonction de nettoyage.
import { CATEGORIES, modesDu, nomDuMode, NOM_COMMUN } from '../registre.js';
import { icone } from '../icones.js';
import { stats as statsDe, record, reglages, changerReglage, journal } from '../stockage.js';
import { maximum } from '../score.js';
import { nombre, toast, copier, appuiLong, lancerDecor } from '../ui.js';
import { oublierOrigine } from './stats.js';
import { PUBLIEE } from '../version.js';

const categorie = jeu => CATEGORIES.find(c => c.id === jeu.categorie);
let entrainement = false;   // interrupteur Entraînement de la grille des niveaux, gardé pendant la session (REGLES.md §2)
const voile = leger => `<div class="voile${leger ? ' leger' : ''}"></div>`;

// « Jouer » : un seul mode → lancement direct (grille pour Niveaux), sinon choix du mode.
function jouer(ctx) {
  const modes = modesDu(ctx.jeu);
  if (modes.length > 1) return ctx.aller(`#jeu/${ctx.jeu.id}/modes`);
  if (modes[0] === 'niveaux') return ctx.aller(`#jeu/${ctx.jeu.id}/niveaux`);
  ctx.jouer(modes[0], 1);
}

export function accueil(ctx) {
  const { app, jeu } = ctx;
  oublierOrigine();   // la page Stats ouverte d'ici revient à l'accueil du jeu
  const c = categorie(jeu);
  const dev = reglages().dev;
  app.innerHTML = `${voile(true)}<section class="ecran">
    <a class="retour-hub" href="#jeux">Brainer</a>
    <div class="carte milieu">
      <div class="pastille"><span>${icone(jeu.categorie)}${c ? c.nom : ''}</span></div>
      <h1 class="titre-jeu">${jeu.nom}</h1>
      ${jeu.accroche ? `<p class="accroche">${jeu.accroche}</p>` : ''}
      <button class="btn principal" data-a="jouer">Jouer</button>
      <button class="btn" data-a="tutoriel">Tutoriel</button>
      <button class="btn" data-a="stats">Stats</button>
      ${Object.entries(jeu.ecrans || {}).map(([k, e]) => `<button class="btn" data-a="${k}">${e.nom}</button>`).join('')}
      ${dev ? '<p class="mention">Mode développeur actif</p>' : ''}
    </div></section>`;
  if (!PUBLIEE) appuiLong(app.querySelector('.titre-jeu'), () => {   // mode développeur : appui long de 2 s sur le titre, sauf sur la vitrine
    const v = !reglages().dev; changerReglage('dev', v);
    toast(v ? 'Mode développeur activé' : 'Mode développeur désactivé'); ctx.rafraichir();
  });
  app.querySelector('.carte').addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'jouer') jouer(ctx);
    else if (a) ctx.aller(`#jeu/${jeu.id}/${a}`);
  });
}

export function modes(ctx) {
  const { app, jeu } = ctx;
  const ligne = m => {
    const r = m === 'niveaux'
      ? Object.entries(statsDe(jeu.id).records).filter(([k]) => k.startsWith('niveaux-')).map(([, x]) => x.score)
      : [record(jeu.id, m)?.score].filter(Boolean);
    const rec = r.length ? nombre(Math.max(...r)) : '';
    const sous = jeu.modes[m].nom ? `<i>${NOM_COMMUN[m]}</i>` : '';
    return `<button class="mode" data-mode="${m}">${rec ? `<span class="rec">${rec}</span>` : ''}<b>${nomDuMode(jeu, m)}</b>${sous}<p>${jeu.modes[m].objectif || ''}</p></button>`;
  };
  app.innerHTML = `${voile()}<section class="ecran"><div class="carte milieu">
    <h2>Jouer</h2><p class="aide">${jeu.nom}</p>
    ${modesDu(jeu).map(ligne).join('')}
    <button class="btn discret" data-retour>Retour</button></div></section>`;
  app.querySelector('.carte').addEventListener('click', e => {
    if (e.target.closest('[data-retour]')) return ctx.aller(`#jeu/${jeu.id}`);
    const m = e.target.closest('[data-mode]')?.dataset.mode;
    if (m === 'niveaux') ctx.aller(`#jeu/${jeu.id}/niveaux`);
    else if (m) ctx.jouer(m, m === 'chrono' ? (jeu.modes.chrono.charge || 10) : 1);
  });
}

export function niveaux(ctx) {
  const { app, jeu } = ctx;
  if (!jeu.modes.niveaux) return ctx.aller(`#jeu/${jeu.id}`);
  const recs = Array.from({ length: 10 }, (_, i) => record(jeu.id, 'niveaux', i + 1));
  const prochain = recs.findIndex(r => !r) + 1;
  const entr = !!jeu.modes.niveaux.entrainement;   // le jeu propose l'entraînement (REGLES.md §1, §2)
  const desc = n => { try { return jeu.descNiveau?.(n) || '' } catch (e) { return '' } };   // ex. Décodeur : cases, couleurs, doublons
  app.innerHTML = `${voile()}<section class="ecran"><div class="carte milieu">
    <h2>Niveaux</h2><p class="aide">Une partie parfaite vaut 1 000 × le niveau.</p>
    ${entr ? `<button class="entrainement" role="switch" aria-checked="${entrainement}"><span><b>Entraînement</b><small>Sans chrono, sans score : rien n’est enregistré</small></span><i class="interrupteur"></i></button>` : ''}
    <div class="grille${entr && entrainement ? ' entr' : ''}">${recs.map((r, i) => {
      const n = i + 1, max = 1000 * n, d = desc(n);
      return `<button class="niv${n === prochain ? ' prochain' : ''}" data-n="${n}" aria-label="Niveau ${n}"><span class="n">${n}</span>
        ${d ? `<span class="d">${d}</span>` : ''}<span class="s">${r ? nombre(r.score) : '—'} <small>/ ${nombre(max)}</small></span><span class="barre"><i style="width:${r ? Math.min(100, (r.score / max) * 100) : 0}%"></i></span></button>`;
    }).join('')}</div>
    <button class="btn discret" data-retour>Retour</button></div></section>`;
  app.querySelector('.carte').addEventListener('click', e => {
    if (e.target.closest('[data-retour]')) return ctx.aller(modesDu(jeu).length > 1 ? `#jeu/${jeu.id}/modes` : `#jeu/${jeu.id}`);
    const b = e.target.closest('.entrainement');
    if (b) { entrainement = !entrainement; b.setAttribute('aria-checked', entrainement); app.querySelector('.grille').classList.toggle('entr', entrainement); return }
    const n = e.target.closest('[data-n]')?.dataset.n;
    if (n) ctx.jouer('niveaux', +n, entr && entrainement ? { entrainement: true } : undefined);
  });
}

export function tutoriel(ctx) {
  const { app, jeu } = ctx;
  let k = 0, arret = () => {};
  const cartes = jeu.tutoriel;
  const dessiner = () => {
    arret();
    const t = cartes[k], dernier = k === cartes.length - 1;
    app.innerHTML = `${voile()}<section class="ecran"><div class="carte milieu">
      <div class="illu"><canvas aria-hidden="true"></canvas></div>
      <h2>${t.titre}</h2><p class="aide" style="font-size:16px;line-height:1.45">${t.texte}</p>
      <div class="points" aria-label="Carte ${k + 1} sur ${cartes.length}">${cartes.map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</div>
      <div class="rangee"><button class="btn discret" data-a="retour">Retour</button><button class="btn principal" data-a="suite">${dernier ? 'Compris' : 'Suivant'}</button></div>
    </div></section>`;
    // Illustration : le jeu peut dessiner chaque carte (t.dessin), sinon son décor sert d'illustration.
    const c = app.querySelector('.illu canvas');
    arret = typeof t.dessin === 'function'
      ? lancerDecor({ id: jeu.id, decor: (cv, o) => t.dessin(cv, o) }, c)
      : lancerDecor(jeu, c);
    app.querySelector('.carte').addEventListener('click', e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'retour') { if (k) { k--; dessiner() } else ctx.aller(`#jeu/${jeu.id}`) }
      if (a === 'suite') { if (!dernier) { k++; dessiner() } else ctx.aller(`#jeu/${jeu.id}`) }
    });
  };
  dessiner();
  return () => arret();
}

// Stats : la page Stats du jeu (résumé, puis le détail de chaque mode), la même depuis l'accueil ou l'onglet Stats du hub.
export { statsJeu as stats } from './stats.js';

// Écran propre à un jeu (jeu.ecrans, écart justifié dans sa fiche) : cadre commun, contenu dessiné par le jeu.
export function ecranDuJeu(ctx, cle) {
  const { app, jeu } = ctx, e = jeu.ecrans?.[cle];
  if (!e) return ctx.aller(`#jeu/${jeu.id}`);
  app.innerHTML = `${voile()}<section class="ecran"><div class="carte milieu" style="padding:18px 16px;max-height:100%;display:flex;flex-direction:column">
    <h2>${e.nom}</h2><p class="aide">${jeu.nom}</p><div class="defile" data-contenu style="margin:0 -16px;padding:0 16px"></div>
    <button class="btn discret" data-retour>Retour</button></div></section>`;
  app.querySelector('[data-retour]').addEventListener('click', () => ctx.aller(`#jeu/${jeu.id}`));
  let fin = null;
  try { fin = e.afficher(app.querySelector('[data-contenu]')); } catch (er) { console.error(`[${jeu.id}] ${cle} :`, er); }
  return typeof fin === 'function' ? fin : undefined;
}
