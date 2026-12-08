// Stats (REGLES.md §6 ; gabarits validés le 08/12/2026 dans docs/maquettes/maquette.html, onglet Stats).
//   #stats            onglet Stats du hub, vue Catégories : score global, radar, une ligne par catégorie
//   #stats/jeux       vue Jeux : une section par catégorie, ses tuiles de jeux (record)
//   #stats/cat/<k>    une catégorie : score, courbe, ses jeux (principaux, puis en tag) et leur part
//   #jeu/<id>/stats   la page Stats d'un jeu (son bouton Stats) : résumé, puis une ligne par mode
//   #jeu/<id>/stats/niveaux|chrono|survie   le détail d'un mode
// Le hub navigue parmi toutes les stats ; chaque jeu n'a qu'une page Stats, la même depuis son accueil ou depuis le hub.
//
// Score (REGLES.md §5, 08/12/2026), sur 100 000 (l'hexagone extérieur) :
//   jeu = 50 000 × part Niveaux (Σ taux du niveau L × L ÷ 55 ; sans mode Niveaux : depuis la Survie)
//       + 50 000 × autres modes (Survie ÷ 20 000, Chrono ÷ 1 000 × charge, plafonnés ; 25 % chacun, 50 % s'il n'y en a qu'un) ;
//   catégorie = moyenne de ses 3 meilleurs jeux (un jeu jamais joué compte 0) ; global = moyenne des catégories qui ont un jeu.
//   Record : sur tous les records. Forme : sur le tiers des dernières parties de chaque jeu (de 5 à 30), jamais au-dessus du record.
//   Dans les deux, un niveau réussi valide les niveaux en dessous au même taux.
import { CATEGORIES, modesDu, nomDuMode, NOM_COMMUN } from '../registre.js';
import { icone } from '../icones.js';
import { stats as statsDe, reglages, profil, amis, retirerAmi, journal } from '../stockage.js';
import { maximum } from '../score.js';
import { resumeJeu } from '../partage.js';
import { nombre, lancerDecor, toast, copier, confirmer } from '../ui.js';

const MAX = 100000, MEILLEURS = 3, SURVIE_MAX = 20000;
const echap = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const couleur = jeu => jeu.couleur[reglages().apparence] || jeu.couleur.nuit;
const chev = '<svg viewBox="0 0 24 24" class="st-chev" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const pc = x => `${Math.round(x * 100)} %`;
const arrondi = x => Math.round(x / 100) * 100;   // le score global, à la centaine
const onglets = () => `<nav class="onglets" aria-label="Menu du hub">${[['jeux', 'jeux', 'Jeux'], ['stats', 'stats', 'Stats'], ['reglages', 'reglages', 'Réglages']]
  .map(([h, i, n]) => `<a href="#${h}" class="${h === 'stats' ? 'on' : ''}" ${h === 'stats' ? 'aria-current="page"' : ''}>${icone(i)}${n}</a>`).join('')}</nav>`;

// D'où l'on est venu dans la page Stats d'un jeu : du hub (adresse et nom du retour), sinon de l'accueil du jeu.
let origine = null;
export const oublierOrigine = () => { origine = null };

// ---------- Calculs ----------
const recordsMode = (s, m) => Object.entries(s.records).filter(([k]) => k === m || k.startsWith(m + '-'));
// Les meilleurs résultats d'un jeu : taux de chaque niveau (0..1), record de Survie et de Chrono (points).
function meilleurs(jeu, s, forme) {
  const b = { taux: Array(10).fill(0), survie: 0, chrono: 0 };
  if (!forme) {
    for (let L = 1; L <= 10; L++) { const r = s.records[`niveaux-${L}`]; if (r) b.taux[L - 1] = Math.min(1, (r.score || 0) / (1000 * L)) }
    b.survie = s.records.survie?.score || 0; b.chrono = s.records.chrono?.score || 0;
  } else {   // forme : le tiers des dernières parties, de 5 à 30 (toutes s'il y en a moins de 5)
    const n = s.parties.length, w = n < 5 ? n : Math.max(5, Math.min(30, Math.round(n / 3)));
    for (const p of s.parties.slice(n - w)) {
      if (p.mode === 'niveaux' && p.niveau >= 1 && p.niveau <= 10) b.taux[p.niveau - 1] = Math.max(b.taux[p.niveau - 1], Math.min(1, (p.score || 0) / (1000 * p.niveau)));
      else if (p.mode === 'survie') b.survie = Math.max(b.survie, p.score || 0);
      else if (p.mode === 'chrono') b.chrono = Math.max(b.chrono, p.score || 0);
    }
  }
  for (let L = 9; L >= 1; L--) b.taux[L - 1] = Math.max(b.taux[L - 1], b.taux[L]);   // un niveau réussi valide ceux d'en dessous (record et forme)
  return b;
}
// Score d'un jeu sur 100 000 ; forme : sur ses dernières parties.
export function scoreJeu(jeu, forme = false) {
  const s = statsDe(jeu.id); if (!s.parties.length && !Object.keys(s.records).length) return 0;
  if (forme) return Math.min(scoreJeu(jeu), calcul(jeu, meilleurs(jeu, s, true)));   // la forme ne dépasse jamais le record
  return calcul(jeu, meilleurs(jeu, s, false));
}
function calcul(jeu, b) {
  const m = jeu.modes;
  let niv;
  if (m.niveaux) niv = b.taux.reduce((a, t, i) => a + t * (i + 1), 0) / 55;
  else { const N = Math.min(20, Math.floor(b.survie / 1000)); niv = Math.min(1, (N * (N + 1)) / 2 / 55) }
  const autres = [m.survie ? Math.min(1, b.survie / SURVIE_MAX) : null, m.chrono ? Math.min(1, b.chrono / (1000 * (m.chrono.charge || 10))) : null].filter(x => x != null);
  const part = autres.length ? 0.5 * niv + 0.5 * (autres.reduce((a, x) => a + x, 0) / autres.length) : niv;
  return Math.round(MAX * part);
}
const jeuxDe = (k, jeux) => jeux.filter(j => j.categorie === k).map(j => ({ jeu: j, tag: false }));
// Score d'une catégorie : moyenne de ses 3 meilleurs jeux (null si aucun n'a été joué) ; « compte » : jeux retenus.
function scoreCat(k, jeux, forme = false) {
  const js = jeuxDe(k, jeux).map(x => ({ ...x, s: scoreJeu(x.jeu, forme) })).sort((a, b) => b.s - a.s);
  const retenus = js.slice(0, MEILLEURS), score = js.some(x => x.s > 0) ? retenus.reduce((a, x) => a + x.s, 0) / retenus.length : null;
  return { score, jeux: js.map((x, i) => ({ ...x, compte: i < MEILLEURS })) };
}
function scoreGlobal(jeux, forme = false) {
  const cats = CATEGORIES.filter(c => jeuxDe(c.id, jeux).length);
  return cats.length ? cats.reduce((a, c) => a + (scoreCat(c.id, jeux, forme).score || 0), 0) / cats.length : 0;
}
// Record de la catégorie dans le temps : recalculé après chaque partie, avec les records atteints jusque-là.
function courbeCat(k, jeux) {
  const js = jeuxDe(k, jeux).map(x => x.jeu), toutes = {};
  js.forEach(j => { toutes[j.id] = statsDe(j.id).parties });
  const dates = js.flatMap(j => toutes[j.id].map(p => p.date)).sort().slice(-40);
  return dates.map(d => {
    const sc = js.map(j => { const ps = toutes[j.id].filter(p => p.date <= d), rec = {};
      for (const p of ps) { const c = p.mode === 'niveaux' ? `niveaux-${p.niveau}` : p.mode; rec[c] = { score: Math.max(rec[c]?.score || 0, p.score || 0) } }
      return scoreAvec(j, rec) }).sort((a, b) => b - a).slice(0, MEILLEURS);
    return sc.reduce((a, x) => a + x, 0) / Math.max(1, sc.length);
  });
}
const scoreAvec = (jeu, records) => calcul(jeu, meilleurs(jeu, { records, parties: [] }, false));   // le score d'un jeu sur des records donnés (courbe)
const quand = d => {
  const t = new Date(d), auj = new Date(), hier = new Date(Date.now() - 864e5), meme = (a, b) => a.toDateString() === b.toDateString();
  const h = `${t.getHours()} h ${String(t.getMinutes()).padStart(2, '0')}`;
  return meme(t, auj) ? `Aujourd’hui ${h}` : meme(t, hier) ? `Hier ${h}` : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

// ---------- Dessins ----------
// Courbe de valeurs (en % de haut) ; options : aire, points, ligne du record.
function courbe(vals, h, o = {}) {
  if (!vals.length) return '<p class="vide">Joue une partie pour voir ta courbe.</p>';
  const w = 310, n = vals.length, X = i => (n > 1 ? 8 + (i * (w - 16)) / (n - 1) : w / 2), Y = v => h - 6 - (Math.max(0, Math.min(100, v)) / 100) * (h - 16);
  const pts = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`), mx = Math.max(...vals), im = vals.lastIndexOf(mx);
  return `<svg class="st-svg" viewBox="0 0 ${w} ${h}" style="height:${h}px" role="img" aria-label="Courbe de progression">
    ${o.aire && n > 1 ? `<polygon points="${X(0)},${h - 6} ${pts.join(' ')} ${X(n - 1)},${h - 6}" fill="color-mix(in srgb,var(--jeu,var(--text)) 22%,transparent)"/>` : ''}
    ${o.rec ? `<line x1="8" x2="${w - 8}" y1="${Y(mx)}" y2="${Y(mx)}" stroke="var(--gold)" stroke-dasharray="4 4" stroke-width="1.5"/><text x="${w - 8}" y="${Y(mx) - 5}" fill="var(--gold)" font-size="11" text-anchor="end">${o.rec}</text>` : ''}
    ${n > 1 ? `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--jeu,var(--text))" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    ${o.pts || n === 1 ? vals.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === im ? 5 : 3.2}" fill="${i === im ? 'var(--gold)' : 'var(--jeu,var(--text))'}"/>`).join('') : ''}</svg>`;
}
// Hexagone des catégories : forme (pleine, un point coloré par catégorie) sur le record (pointillés) ; anneau de 50 % = niveaux parfaits.
// Noms hors de l'hexagone, alignés vers l'extérieur. valeurs : [{ id, nom, forme, record }] (0..1), dans l'ordre des catégories.
function radar(valeurs) {
  const cx = 150, cy = 100, R = 72, n = valeurs.length, ang = i => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const P = (i, f) => [cx + Math.cos(ang(i)) * R * f, cy + Math.sin(ang(i)) * R * f];
  const anneau = f => valeurs.map((_, i) => P(i, f).map(x => x.toFixed(1)).join(',')).join(' ');
  const forme = k => valeurs.map((x, i) => P(i, Math.max(x[k], 0.03)).map(v => v.toFixed(1)).join(',')).join(' ');
  return `<svg class="st-radar" viewBox="0 0 300 200" role="img" aria-label="Profil par catégorie : forme et record">${[0.25, 0.75, 1].map(f => `<polygon points="${anneau(f)}" fill="none" stroke="var(--line)"/>`).join('')}
    <polygon points="${anneau(0.5)}" fill="none" stroke="var(--muted)" stroke-dasharray="3 3" opacity=".7"/>
    <polygon points="${forme('record')}" fill="color-mix(in srgb,var(--text) 5%,transparent)" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="5 3"/>
    <polygon points="${forme('forme')}" fill="color-mix(in srgb,var(--text) 14%,transparent)" stroke="var(--text)" stroke-width="2"/>
    ${valeurs.map((x, i) => { const [px, py] = P(i, Math.max(x.forme, 0.03)), [vx, vy] = P(i, 1), c = Math.cos(ang(i)), sn = Math.sin(ang(i));
      const ta = Math.abs(c) < 0.1 ? 'middle' : c > 0 ? 'start' : 'end', tx = vx + c * 9, ty = vy + sn * 9 + (sn > 0.5 ? 9 : sn < -0.5 ? -2 : 4);
      return `${x.forme > 0 ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="var(--c-${x.id})"/>` : ''}<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="var(--c-${x.id})" font-size="12" font-weight="600" text-anchor="${ta}">${x.nom}</text>` }).join('')}</svg>
    <div class="st-leg"><span><i></i>Forme</span><span><i class="r"></i>Record</span><span><i class="m"></i>Niveaux parfaits</span></div>`;
}
const kpi3 = l => `<div class="st-kpi3">${l.map(([v, n]) => `<div><b>${v}</b><small>${n}</small></div>`).join('')}</div>`;
const fil = l => `<p class="st-fil">${l.map((x, i) => (i < l.length - 1 ? `<span>${x}</span>` : `<b>${x}</b>`)).join(' › ')}</p>`;
const ligne = ({ href, ico = '', titre, sous = '', val, extra = '', vide = false, style = '' }) =>
  `<a class="st-row${vide ? ' st-nul' : ''}${ico ? '' : ' sans-ico'}" href="${href}" style="${style}">${ico}<span>${titre}${sous ? `<small>${sous}</small>` : ''}</span>${extra}<b>${val}</b>${chev}</a>`;
const mention = '<p class="mention">Stats enregistrées sur cet appareil, dans ce navigateur.</p>';

// ---------- Onglet Stats du hub ----------
export function hub(ctx) {
  const { app, jeux, sous = '' } = ctx;
  const [vue, k] = sous.split('/');
  if (vue === 'cat' && CATEGORIES.some(c => c.id === k)) return categorie(ctx, k);
  const enJeux = vue === 'jeux';
  const moi = profil(), glob = scoreGlobal(jeux), globF = scoreGlobal(jeux, true);
  const sel = `<div class="segments plein st-sel" role="tablist" aria-label="Vue">${[['', 'Catégories'], ['jeux', 'Jeux']].map(([h, n]) => `<a role="tab" href="#stats${h ? '/' + h : ''}" aria-selected="${(h === 'jeux') === enJeux}" aria-pressed="${(h === 'jeux') === enJeux}">${n}</a>`).join('')}</div>`;
  let corps;
  if (!enJeux) {
    const cats = CATEGORIES.map(c => ({ c, f: scoreCat(c.id, jeux, true).score, r: scoreCat(c.id, jeux).score }));
    const barres = (f, r) => `<i class="st-2"><s class="r" style="width:${((r || 0) / MAX) * 100}%"></s><s style="width:${((f || 0) / MAX) * 100}%"></s></i>`;
    corps = `<div class="carte st-carte"><p class="aide">${echap(moi.pseudo)} · Score global</p>
      <div class="st-duo"><div class="score">${nombre(arrondi(globF))}</div><span class="aide">record ${nombre(arrondi(glob))}</span></div>
      ${radar(cats.map(x => ({ id: x.c.id, nom: x.c.nom, forme: (x.f || 0) / MAX, record: (x.r || 0) / MAX })))}
      <div class="st-list st-dense">${cats.map(x => ligne({ href: `#stats/cat/${x.c.id}`, ico: icone(x.c.id), titre: `${x.c.nom}${barres(x.f, x.r)}`, val: x.r ? `${nombre(x.f || 0)}<small> / ${nombre(x.r)}</small>` : '—', vide: !x.r, style: `--cat:var(--c-${x.c.id})` })).join('')}</div></div>
      <p class="aide st-note">Sur 100 000 : forme sur tes dernières parties, record sur tous tes records.</p>
      <a class="btn" href="#partage/stats">Partager mes stats</a>
      ${Object.values(amis()).map(a => `<div class="rubrique">Comparer</div>${comparer(jeux, a)}`).join('')}`;
  } else {
    corps = `<div class="st-glob"><span>${echap(moi.pseudo)} · Score global · record ${nombre(arrondi(glob))}</span><b>${nombre(arrondi(globF))}</b></div>
      ${CATEGORIES.map(c => {
        const sc = scoreCat(c.id, jeux, true), tuiles = sc.jeux.map(x => `<a class="tuile${x.tag ? ' st-tag' : ''}" href="#jeu/${x.jeu.id}/stats" data-depuis="#stats/jeux" style="--jeu:${couleur(x.jeu)}">
          <div class="vignette"><canvas data-jeu="${x.jeu.id}" aria-hidden="true"></canvas>${x.tag ? '<em>tag</em>' : ''}</div><b>${x.jeu.nom}</b><small>${x.s ? nombre(x.s) : statsDe(x.jeu.id).parties.length ? '0' : 'Jamais joué'}</small></a>`);
        return `<section class="categorie${sc.score ? '' : ' st-vide'}" style="--cat:var(--c-${c.id})"><a class="st-cat" href="#stats/cat/${c.id}"><h3>${icone(c.id)}${c.nom}<span class="st-sc">${sc.score ? nombre(sc.score) : '—'}</span>${chev}</h3></a><p>${c.mesure}</p>
          <div class="tuiles">${tuiles.join('')}${'<div class="tuile bientot">Bientôt</div>'.repeat(Math.max(0, 3 - tuiles.length))}</div></section>`;
      }).join('')}`;
  }
  app.innerHTML = `<section class="ecran hub"><h1 class="titre-onglet">Stats</h1>${sel}<div class="defile">${corps}${mention}<div style="height:12px"></div></div>${onglets()}</section>`;
  const arrets = [...app.querySelectorAll('canvas[data-jeu]')].map(c => lancerDecor(jeux.find(j => j.id === c.dataset.jeu), c));
  app.querySelector('.defile').addEventListener('click', async e => {
    const d = e.target.closest('[data-depuis]'); if (d) origine = { href: d.dataset.depuis, nom: 'Stats' };
    const id = e.target.closest('[data-retirer]')?.dataset.retirer;
    if (id && await confirmer({ titre: 'Retirer cet ami ?', texte: 'Ses stats importées seront effacées de cet appareil.', oui: 'Retirer' })) { retirerAmi(id); ctx.rafraichir() }
  });
  return () => arrets.forEach(a => a());
}

// Comparaison avec un ami : par jeu, Niveaux (plus haut niveau), Chrono et Survie.
function comparer(jeux, a) {
  const fmt = (x, k) => (!x || !x[k] ? '—' : k === 0 ? `niv. ${x[0]}` : nombre(x[k]));
  const lignes = jeux.map(g => {
    const moi = resumeJeu(g.id), lui = a.j[g.id];
    const parts = [['niveaux', 0], ['chrono', 2], ['survie', 3]].filter(([m, k]) => g.modes[m] && (moi[k] || lui?.[k]))
      .map(([m, k]) => `${nomDuMode(g, m)} : toi ${fmt(moi, k)} · ${echap(a.p)} ${fmt(lui, k)}`);
    return parts.length ? `<div style="--jeu:${couleur(g)}"><span class="ligne-jeu"><i></i><span>${g.nom}<small>${parts.join('<br>')}</small></span></span></div>` : '';
  }).join('');
  return `<div class="liste"><div><span><b>${echap(a.p)}</b><small>${a.i}${a.d ? ` · stats du ${new Date(a.d).toLocaleDateString('fr-FR')}` : ''}</small></span>
    <button class="lien-discret" data-retirer="${a.i}">Retirer</button></div>${lignes || '<p class="vide">Aucun jeu en commun.</p>'}</div>`;
}

// Une catégorie.
function categorie({ app, jeux }, k) {
  const c = CATEGORIES.find(x => x.id === k), sc = scoreCat(k, jeux, true), rec = scoreCat(k, jeux).score;
  const rang = CATEGORIES.map(x => scoreCat(x.id, jeux, true).score || 0).sort((a, b) => b - a).indexOf(sc.score || 0) + 1;
  const vals = courbeCat(k, jeux);
  const lj = x => { const n = statsDe(x.jeu.id).parties.length, r = scoreJeu(x.jeu);
    return ligne({ href: `#jeu/${x.jeu.id}/stats`, titre: x.jeu.nom, sous: `${n} partie${n > 1 ? 's' : ''}${x.compte ? '' : ' · hors des 3 meilleurs'}`, val: r ? `${nombre(x.s)}<small> / ${nombre(r)}</small>` : '—', vide: !r, style: `--jeu:${couleur(x.jeu)}` }) };
  app.innerHTML = `<section class="ecran hub" style="--cat:var(--c-${k})"><a class="retour-hub st-retour" href="#stats">Stats</a><div class="defile st-haut">
    ${fil(['Stats', c.nom])}
    <div class="carte st-carte"><div class="st-titre">${icone(k)}<h2>${c.nom}</h2></div><p class="aide">${c.mesure}</p>
      <div class="st-duo"><div class="score">${sc.score ? nombre(sc.score) : '—'}</div>${rec ? `<span class="aide">record ${nombre(rec)}</span>` : ''}</div>
      <p class="aide">${sc.score ? `${rang}<sup>${rang === 1 ? 're' : 'e'}</sup> catégorie sur ${CATEGORIES.length}` : 'Pas encore jouée'}</p>
      ${vals.length > 1 ? `<div class="st-cat-courbe">${courbe(vals.map(v => (v / MAX) * 100), 64, { aire: true })}</div><p class="aide st-note">Record de la catégorie au fil des parties.</p>` : ''}</div>
    <div class="carte st-list st-carte">${sc.jeux.length ? `<div class="rubrique">Jeux · forme / record</div>${sc.jeux.map(lj).join('')}` : '<p class="vide">Aucun jeu branché pour l’instant.</p>'}</div>
    <p class="aide st-note">La catégorie est la moyenne de ses 3 meilleurs jeux ; un jeu jamais joué compte 0.</p>${mention}</div>${onglets()}</section>`;
  app.querySelector('.defile').addEventListener('click', e => { if (e.target.closest('a[href^="#jeu/"]')) origine = { href: `#stats/cat/${k}`, nom: c.nom } });
}

// ---------- Page Stats d'un jeu ----------
export function statsJeu(ctx) {
  const { app, jeu, detail = '' } = ctx;
  if (detail && modesDu(jeu).includes(detail)) return statsMode(ctx, detail);
  const s = statsDe(jeu.id), c = CATEGORIES.find(x => x.id === jeu.categorie);
  const prec = s.parties.length ? s.parties.reduce((a, p) => a + (p.precision || 0), 0) / s.parties.length : null;
  const serie = Math.max(0, ...Object.values(s.records).map(r => r.serie || 0));
  const dev = reglages().dev, retour = origine || { href: `#jeu/${jeu.id}`, nom: jeu.nom };
  const lignesModes = modesDu(jeu).map(m => {
    const recs = recordsMode(s, m), parties = s.parties.filter(p => p.mode === m).length, best = recs.length ? Math.max(...recs.map(([, r]) => r.score || 0)) : 0;
    const titre = m === 'niveaux' ? 'Niveaux' : `${nomDuMode(jeu, m)}${jeu.modes[m].nom ? ` <small class="st-inline">· ${NOM_COMMUN[m]}</small>` : ''}`;
    const p = `${parties} partie${parties > 1 ? 's' : ''}`;
    const sous = m === 'niveaux' ? `${recs.length} niveau${recs.length > 1 ? 'x' : ''} joué${recs.length > 1 ? 's' : ''} sur 10 · ${p}` : m === 'survie' && s.records.survie?.niveau ? `${(jeu.modes.survie.etape || 'niveau').toLowerCase()} ${s.records.survie.niveau} atteint · ${p}` : p;
    return ligne({ href: `#jeu/${jeu.id}/stats/${m}`, titre, sous, val: best ? nombre(best) : '—', vide: !parties });
  }).join('');
  app.innerHTML = `<div class="voile"></div><section class="ecran"><a class="retour-hub" href="${retour.href}" data-retour>${echap(retour.nom)}</a><div class="defile st-haut">
    ${fil([...(origine ? ['Stats'] : []), c ? c.nom : '', jeu.nom].filter(Boolean))}
    <div class="carte st-carte"><h2 class="st-nom">${jeu.nom}</h2><p class="aide">${icone(jeu.categorie)} ${c ? c.nom : ''} · version ${jeu.version}</p>
      ${s.parties.length ? `<div class="st-duo"><div class="score st-score-jeu">${nombre(scoreJeu(jeu, true))}</div><span class="aide">record ${nombre(scoreJeu(jeu))}</span></div><p class="aide">Score sur 100 000 : forme / record</p>` : ''}
      ${kpi3([[s.parties.length, 'Parties'], [prec == null ? '—' : pc(prec), 'Précision'], [serie || '—', 'Meilleure série']])}</div>
    <div class="carte st-list st-carte"><div class="rubrique">Modes</div>${lignesModes}</div>
    <button class="btn principal" data-a="jouer">Jouer à ${jeu.nom}</button>
    ${dev ? `<div class="rubrique">Mode développeur</div><button class="btn" data-a="copier">Copier mes données</button><a class="btn" data-a="envoyer" href="#">Envoyer en test</a>` : ''}
    ${mention}</div></section>`;
  // « Envoyer en test » : formulaire d'issue prérempli (REGLES.md §6), adresse limitée à ≈ 6 000 caractères.
  const lien = app.querySelector('[data-a="envoyer"]');
  if (lien) {
    const j = journal(jeu.id);
    let n = j.length, url = '';
    do {
      const donnees = JSON.stringify(j.slice(j.length - n));
      url = `https://github.com/Ryukro/Brainer/issues/new?template=2-retour-de-test.yml&jeu=${encodeURIComponent(`${jeu.nom} ${jeu.version}`)}`
        + `&appareil=${encodeURIComponent(navigator.userAgent.slice(0, 120))}&donnees=${encodeURIComponent((n < j.length ? `(${n} parties les plus récentes sur ${j.length}) ` : '') + donnees)}`;
    } while (url.length > 6000 && --n > 0);
    lien.href = url; lien.target = '_blank'; lien.rel = 'noopener';
  }
  app.querySelector('.ecran').addEventListener('click', async e => {
    if (e.target.closest('[data-retour]')) { origine = null; return }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'jouer') { origine = null; const ms = modesDu(jeu); return ms.length > 1 ? ctx.aller(`#jeu/${jeu.id}/modes`) : ms[0] === 'niveaux' ? ctx.aller(`#jeu/${jeu.id}/niveaux`) : ctx.jouer(ms[0], 1) }
    if (a === 'copier') toast(await copier(JSON.stringify({ jeu: jeu.id, version: jeu.version, journal: journal(jeu.id), stats: s })) ? 'Données copiées' : 'Copie impossible');
  });
}

// Détail d'un mode : Niveaux (grille des 10 niveaux), Chrono, Survie.
function statsMode(ctx, m) {
  const { app, jeu } = ctx, s = statsDe(jeu.id), c = CATEGORIES.find(x => x.id === jeu.categorie);
  const parties = s.parties.filter(p => p.mode === m);
  const prec = parties.length ? pc(parties.reduce((a, p) => a + (p.precision || 0), 0) / parties.length) : '—';
  const nom = m === 'niveaux' ? 'Niveaux' : nomDuMode(jeu, m);
  const tete = (sous, kp) => `<div class="voile"></div><section class="ecran"><a class="retour-hub" href="#jeu/${jeu.id}/stats">${jeu.nom}</a><div class="defile st-haut">
    ${fil([c ? c.nom : '', jeu.nom, nom].filter(Boolean))}<div class="carte st-carte"><h2 class="st-mode">${nom} <small>· ${sous}</small></h2>${kp}`;
  const dernieres = (l, cols) => l.length ? `<div class="carte st-carte"><div class="rubrique">Dernières parties${cols.titre || ''}</div><table>${l.slice(-5).reverse().map(p => {
    const rec = p.score > 0 && p.score === cols.record; return `<tr><td>${quand(p.date)}</td><td>${cols.milieu(p)}</td><td class="${rec ? 'st-rec' : ''}">${rec ? '★ ' : ''}${nombre(p.score)}</td></tr>` }).join('')}</table></div>` : '';
  let html, rejouer;
  if (m === 'niveaux') {
    const joues = Array.from({ length: 10 }, (_, i) => s.records[`niveaux-${i + 1}`] || null);
    const hautJoue = joues.reduce((a, r, i) => (r ? i + 1 : a), 0), suivant = Math.min(10, hautJoue + 1);
    let choisi = parties.length ? parties[parties.length - 1].niveau : 1;
    const dessiner = () => {
      const r = joues[choisi - 1], ps = parties.filter(p => p.niveau === choisi), max = 1000 * choisi;
      const serie = Math.max(0, ...joues.map(x => x?.serie || 0));
      html = `${tete('10 niveaux · 2 min', kpi3([[parties.length, 'Parties'], [serie || '—', 'Meilleure série'], [prec, 'Précision']]))}
        <div class="rubrique">Record par niveau</div><div class="st-grid">${joues.map((x, i) => { const n = i + 1, p = x ? x.score / (1000 * n) : 0;
          return `<button class="${x ? '' : 'no'}${n === choisi ? ' on' : ''}${!x && n === suivant ? ' next' : ''}" data-niv="${n}" aria-pressed="${n === choisi}"><b>${n}</b><small>${x ? pc(p) : n === suivant ? 'à jouer' : '—'}</small><i><s style="width:${Math.min(100, p * 100)}%"></s></i></button>` }).join('')}</div>
        <p class="st-det">Niveau ${choisi} · ${r ? `<b>${nombre(r.score)}</b> / ${nombre(max)} · ${r.parties} partie${r.parties > 1 ? 's' : ''}` : 'pas encore joué'}</p>
        ${ps.length ? courbe(ps.map(p => (p.score / max) * 100), 54, { pts: true, rec: `record ${pc(r.score / max)}` }) : ''}</div>
        ${dernieres(ps, { titre: ` · niveau ${choisi}`, record: r?.score, milieu: p => (p.precision != null ? pc(p.precision) : '') })}
        <button class="btn principal" data-a="rejouer">${r ? 'Rejouer' : 'Jouer'} le niveau ${choisi}</button>${mention}</div></section>`;
      app.innerHTML = html;
      app.querySelector('.st-grid').addEventListener('click', e => { const b = e.target.closest('[data-niv]'); if (b) { choisi = +b.dataset.niv; dessiner() } });
      app.querySelector('[data-a="rejouer"]').addEventListener('click', () => { origine = null; ctx.jouer('niveaux', choisi) });
    };
    return dessiner();
  }
  const r = s.records[m], max = maximum(jeu, m);
  if (m === 'chrono') {
    html = `${tete(`Chrono · 1 min`, kpi3([[r ? nombre(r.score) : '—', `Record${max ? ` / ${nombre(max)}` : ''}`], [parties.length, 'Parties'], [prec, 'Précision']]))}
      <div class="rubrique">Score par partie</div>${courbe(parties.slice(-20).map(p => (p.score / (max || Math.max(...parties.map(q => q.score), 1))) * 100), 74, { pts: true, rec: r ? `record ${nombre(r.score)}` : '' })}</div>
      ${dernieres(parties, { record: r?.score, milieu: p => (p.precision != null ? pc(p.precision) : '') })}`;
  } else {
    const etape = (jeu.modes.survie.etape || 'Niveau').toLowerCase(), L = parties.slice(-8).map(p => p.niveauAtteint || 0), hautL = Math.max(10, ...L);
    html = `${tete('Survie · 3 vies', kpi3([[r ? nombre(r.score) : '—', 'Record'], [r?.niveau || '—', `Meilleur ${etape}`], [parties.length, 'Parties']]))}
      <div class="rubrique">${etape[0].toUpperCase() + etape.slice(1)} atteint par partie</div>
      ${L.length ? `<div class="st-barres">${L.map(n => `<i class="${n === r?.niveau ? 'max' : ''}" style="height:${Math.max(6, (n / hautL) * 100)}%"><span>${n}</span></i>`).join('')}</div>` : '<p class="vide">Joue une partie pour voir ta progression.</p>'}</div>
      ${dernieres(parties, { record: r?.score, milieu: p => (p.niveauAtteint ? `${etape.slice(0, 3)}. ${p.niveauAtteint}` : '') })}`;
  }
  rejouer = () => { origine = null; ctx.jouer(m, m === 'chrono' ? (jeu.modes.chrono.charge || 10) : 1) };
  app.innerHTML = `${html}<button class="btn principal" data-a="rejouer">${r ? 'Rejouer' : 'Jouer'} ${nom}</button>${mention}</div></section>`;
  app.querySelector('[data-a="rejouer"]').addEventListener('click', rejouer);
}
