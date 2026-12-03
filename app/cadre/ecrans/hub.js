// Onglets du hub : Jeux, Stats, Réglages (REGLES.md §7, maquette, planche Hub).
import { CATEGORIES, modesDu, nomDuMode } from '../registre.js';
import { icone } from '../icones.js';
import { stats as statsDe, reglages as lireReglages, changerReglage, toutesLesDonnees, effacerTout, profil, changerPseudo, amis, ajouterAmi, retirerAmi, envois, envoiAutomatique } from '../stockage.js';
import { aEnvoyer, envoyer } from '../envoi.js';
import { VITRINE, codeStats, lienStats, lireCode, mesParties, resumeJeu } from '../partage.js';
import { svgQR } from '../qr.js';
import { nombre, lancerDecor, toast, confirmer, copier } from '../ui.js';
import { VERSION_HUB } from '../version.js';
import { rechercherMaj, versionPubliee } from '../maj.js';

const APPARENCES = [['nuit', 'Nuit'], ['jour', 'Jour'], ['contraste', 'Contraste']];
const echap = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let depuis = 'reglages';   // onglet d'où l'on a ouvert le Partage (bouton retour)
const couleur = jeu => jeu.couleur[lireReglages().apparence] || jeu.couleur.nuit;

const onglets = actif => `<nav class="onglets" aria-label="Menu du hub">${[['jeux', 'jeux', 'Jeux'], ['stats', 'stats', 'Stats'], ['reglages', 'reglages', 'Réglages']]
  .map(([h, i, n]) => `<a href="#${h}" class="${h === actif ? 'on' : ''}" ${h === actif ? 'aria-current="page"' : ''}>${icone(i)}${n}</a>`).join('')}</nav>`;

// Meilleur record à afficher sur la tuile d'un jeu.
function resume(jeu) {
  const r = statsDe(jeu.id).records;
  const meilleurs = Object.values(r).map(x => x.score);
  return meilleurs.length ? `Record ${nombre(Math.max(...meilleurs))}` : 'Jamais joué';
}

export function jeux({ app, jeux }) {
  const pastille = jeux.length ? `background:conic-gradient(${jeux.map((j, i) => `${couleur(j)} 0 ${((i + 1) * 360) / jeux.length}deg`).join(',')})` : 'background:var(--muted)';
  app.innerHTML = `<section class="ecran hub">
    <div class="hub-tete"><h1 class="marque">Brainer<span style="${pastille}"></span></h1></div>
    <div class="defile">${CATEGORIES.map(c => {
      const ici = jeux.filter(j => j.categorie === c.id);
      return `<section class="categorie"><h3>${icone(c.id)}${c.nom}</h3><p>${c.mesure}</p><div class="tuiles">
        ${ici.map(j => `<a class="tuile" href="#jeu/${j.id}" style="--jeu:${couleur(j)}"><div class="vignette"><canvas data-jeu="${j.id}" aria-hidden="true"></canvas></div><b>${j.nom}</b><small>${resume(j)}</small></a>`).join('')}
        ${'<div class="tuile bientot">Bientôt</div>'.repeat(Math.max(0, 3 - ici.length))}</div></section>`;
    }).join('')}<div style="height:16px"></div></div>
    ${onglets('jeux')}</section>`;
  const arrets = [...app.querySelectorAll('canvas[data-jeu]')].map(c => lancerDecor(jeux.find(j => j.id === c.dataset.jeu), c));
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

export function stats({ app, jeux, rafraichir }) {
  depuis = 'stats';
  const lignes = jeux.map(j => {
    const s = statsDe(j.id);
    const recs = modesDu(j).map(m => {
      const vals = Object.entries(s.records).filter(([k]) => k === m || k.startsWith(m + '-')).map(([, r]) => r.score);
      return vals.length ? `${nomDuMode(j, m)} ${nombre(Math.max(...vals))}` : null;
    }).filter(Boolean);
    return `<a class="ligne-jeu" href="#jeu/${j.id}/stats" style="--jeu:${couleur(j)};color:inherit;text-decoration:none"><span class="ligne-jeu"><i></i><span>${j.nom}<small>${recs.join(' · ') || 'Aucune partie'}</small></span></span><span class="discret-txt">${s.parties.length} partie${s.parties.length > 1 ? 's' : ''}</span></a>`;
  }).join('');
  app.innerHTML = `<section class="ecran hub"><h1 class="titre-onglet">Stats</h1><div class="defile">
    <div class="carte" style="margin-bottom:12px"><p class="aide">${echap(profil().pseudo)} · Score global</p><p class="accroche" style="margin:6px 0 0">Il réunira tes jeux par catégorie quand sa formule sera fixée (REGLES.md §11).</p></div>
    <div class="liste">${lignes || '<p class="vide">Aucun jeu branché.</p>'}</div>
    <a class="btn" href="#partage/stats" style="margin:0 0 12px">Partager mes stats</a>
    ${Object.values(amis()).map(a => `<div class="rubrique">Comparer</div>${comparer(jeux, a)}`).join('')}
    <p class="mention">Stats enregistrées sur cet appareil, dans ce navigateur.</p></div>
    ${onglets('stats')}</section>`;
  app.querySelector('.defile').addEventListener('click', async e => {
    const id = e.target.closest('[data-retirer]')?.dataset.retirer;
    if (id && await confirmer({ titre: 'Retirer cet ami ?', texte: 'Ses stats importées seront effacées de cet appareil.', oui: 'Retirer' })) { retirerAmi(id); rafraichir() }
  });
}
export function reglages({ app, jeux, rafraichir, appliquerApparence }) {
  depuis = 'reglages';
  const r = lireReglages(), moi = profil();
  const inter = (cle, nom, aide) => `<div><span>${nom}${aide ? `<small>${aide}</small>` : ''}</span><button class="interrupteur" role="switch" aria-checked="${!!r[cle]}" aria-label="${nom}" data-cle="${cle}"></button></div>`;
  app.innerHTML = `<section class="ecran hub"><h1 class="titre-onglet">Réglages</h1><div class="defile">
    <div class="liste"><div data-pseudo><span>Pseudo<small>Visible par tes amis</small></span><button class="lien-discret" data-action="pseudo" aria-label="Modifier le pseudo">${echap(moi.pseudo)} ✎</button></div>
      <div><span>Identifiant<small>Unique, créé sur cet appareil</small></span><span class="identifiant">${moi.id}</span></div>
      <a href="#partage/vitrine">Partager Brainer<span class="discret-txt">›</span></a></div>
    <div class="liste">${inter('son', 'Son', 'Les jeux n’ont pas encore de son')}${inter('vibrations', 'Vibrations', 'À chaque erreur, sur téléphone')}</div>
    <div class="liste"><div><span>Apparence<small>Pour tout Brainer</small></span><span class="segments" role="group" aria-label="Apparence">
      ${APPARENCES.map(([k, n]) => `<button data-apparence="${k}" aria-pressed="${r.apparence === k}">${n}</button>`).join('')}</span></div>
      ${inter('daltonisme', 'Aide daltonisme', 'Formes en plus des couleurs')}</div>
    <div class="liste"><button data-action="exporter">Exporter mes données<span class="discret-txt">Copier</span></button>
      ${r.dev ? inter('dev', 'Mode développeur', 'Partage des parties ; s’active par un appui long sur le titre d’un jeu') : ''}
      <button data-action="effacer"><span class="danger">Effacer toutes mes données</span></button></div>
    <div class="liste"><div><span>Version<small data-version>Brainer ${VERSION_HUB}</small></span></div>
      <button data-action="maj">Rechercher une mise à jour<span class="discret-txt">›</span></button></div>
    <p class="mention">Brainer · fonctionne hors ligne après la première visite</p></div>
    ${onglets('reglages')}</section>`;
  versionPubliee().then(v => {
    const el = app.querySelector('[data-version]');
    if (v && v.date && el) el.textContent += ` · publiée le ${new Date(v.date).toLocaleDateString('fr-FR')}`;
  });
  const ligne = app.querySelector('[data-pseudo]');
  const editer = () => {
    ligne.innerHTML = `<input class="saisie" maxlength="16" aria-label="Pseudo" autocomplete="nickname"><button class="lien-discret" data-action="valider">OK</button>`;
    const champ = ligne.querySelector('input'); champ.value = moi.pseudo; champ.focus(); champ.select();
    const fin = () => { changerPseudo(champ.value); rafraichir() };
    champ.addEventListener('keydown', e => { if (e.key === 'Enter') fin(); if (e.key === 'Escape') rafraichir() });
    ligne.querySelector('[data-action="valider"]').addEventListener('pointerdown', e => { e.preventDefault(); fin() });
  };
  app.querySelector('.defile').addEventListener('click', async e => {
    const i = e.target.closest('.interrupteur');
    if (i) { const v = i.getAttribute('aria-checked') !== 'true'; changerReglage(i.dataset.cle, v); i.setAttribute('aria-checked', v); if (i.dataset.cle === 'dev' && !v) rafraichir(); return }
    const a = e.target.closest('button[data-apparence]');
    if (a) { changerReglage('apparence', a.dataset.apparence); appliquerApparence(a.dataset.apparence); rafraichir(); return }
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (act === 'pseudo') return editer();
    if (act === 'maj') {
      const r = await rechercherMaj();
      toast(r === 'disponible' ? 'Nouvelle version prête' : r === 'a-jour' ? 'Brainer est à jour' : 'Mises à jour indisponibles ici');
      return;
    }
    if (act === 'exporter') toast(await copier(JSON.stringify(toutesLesDonnees())) ? 'Données copiées' : 'Copie impossible');
    if (act === 'effacer' && await confirmer({ titre: 'Tout effacer ?', texte: 'Records, parties, réglages, profil et amis seront supprimés de cet appareil. Un nouvel identifiant sera créé.', oui: 'Effacer', danger: true })) {
      effacerTout(); appliquerApparence('nuit'); toast('Données effacées'); rafraichir();
    }
  });
}

// Boîte de saisie (coller un code d'ami).
function saisir({ titre, texte, oui }) {
  return new Promise(resoudre => {
    const d = document.createElement('div');
    d.className = 'dialogue';
    d.innerHTML = `<div class="carte" role="dialog" aria-modal="true"><h2></h2><p class="aide" style="font-size:15px"></p>
      <textarea class="saisie" rows="3" style="width:100%;margin-top:12px;resize:none" aria-label="Code"></textarea>
      <button class="btn principal" data-r="1"></button><button class="btn discret" data-r="0">Annuler</button></div>`;
    d.querySelector('h2').textContent = titre;
    d.querySelector('p').textContent = texte;
    d.querySelector('[data-r="1"]').textContent = oui;
    const zone = d.querySelector('textarea');
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (b || e.target === d) { d.remove(); resoudre(b?.dataset.r === '1' ? zone.value : null) }
    });
    document.body.append(d);
    zone.focus();
  });
}

// Import d'un ami, après confirmation ; renvoie true si importé.
async function importer(a) {
  if (!a) { toast('Code illisible'); return false }
  if (a.i === profil().id) { toast('C’est ton propre code'); return false }
  const deja = amis()[a.i];
  if (!await confirmer({ titre: `Comparer avec ${a.p} ?`, texte: deja ? 'Ses stats remplaceront celles importées avant.' : 'Ses stats seront gardées sur cet appareil, dans l’onglet Stats.', oui: 'Importer' })) return false;
  ajouterAmi(a); toast(`Stats de ${a.p} importées`); return true;
}

// Partage : Vitrine (QR + lien), Mes stats (code), Mes parties (mode développeur).
export function partage({ app, jeux, sous, aller, rafraichir }) {
  const dev = lireReglages().dev;
  const onglet = ['vitrine', 'stats', 'parties'].includes(sous) ? sous : 'vitrine';
  if (onglet !== sous) return aller(`#partage/${onglet}`);
  const moi = profil();
  const noms = [['vitrine', 'Vitrine'], ['stats', 'Mes stats'], ['parties', 'Mes parties']];
  const lien = onglet === 'stats' ? lienStats(codeStats(jeux)) : VITRINE;
  const p = onglet === 'parties' ? mesParties(jeux) : null;
  // Mes parties (docs/retours-joueurs.md) : envoi au formulaire de l'équipe, automatique (désactivé par défaut) ou immédiat.
  const e = envois(), reste = onglet === 'parties' ? aEnvoyer(jeux) : [];
  const nReste = reste.reduce((n, x) => n + x.parties.length, 0);
  const quand = d => { const t = new Date(d); return `${t.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} ${t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` };
  const corps = {
    vitrine: `<p class="aide">Fais découvrir Brainer : ton ami scanne le code ou ouvre le lien.</p>${svgQR(VITRINE, { titre: 'QR code de la vitrine' })}
      <p class="lien-texte">${VITRINE.replace('https://', '').replace(/\/$/, '')}</p>
      <button class="btn principal" data-a="copier">Copier le lien</button>${navigator.share ? '<button class="btn discret" data-a="envoyer">Partager…</button>' : ''}`,
    stats: `<p class="aide">Ton ami scanne ce code ou colle le lien dans Brainer pour comparer vos stats.</p>${svgQR(lien, { e: 'L', titre: 'QR code de mes stats' })}
      <p class="lien-texte">${echap(moi.pseudo)} · ${moi.id}</p>
      <button class="btn principal" data-a="copier">Copier mon code</button><button class="btn discret" data-a="importer">Importer le code d’un ami</button>`,
    parties: `<p class="aide">Envoie tes parties pour régler la difficulté des jeux : scores, niveaux, dates, type d’appareil et ton identifiant. Ton pseudo n’est pas envoyé.</p>
      <div class="liste" style="margin:12px 0 0;text-align:left">
        <div><span>Envoi automatique<small>Une fois par jour, quand Brainer est ouvert</small></span><button class="interrupteur" role="switch" aria-checked="${e.auto}" aria-label="Envoi automatique" data-a="auto"></button></div>
        <div><span>À envoyer<small>${nReste ? reste.map(x => jeux.find(g => g.id === x.jeu)?.nom || x.jeu).join(', ') : 'Tout est envoyé'}</small></span><span class="identifiant">${nReste ? `${nReste} partie${nReste > 1 ? 's' : ''}` : '0'}</span></div>
        <div><span>Dernier envoi<small>Identifiant ${moi.id}</small></span><span class="identifiant">${e.dernier ? quand(e.dernier) : 'jamais'}</span></div></div>
      <button class="btn principal" data-a="envoyer-parties" ${nReste ? '' : 'disabled'}>Envoyer maintenant</button>
      ${dev ? `<button class="btn discret" data-a="copier" ${p.n ? '' : 'disabled'}>Copier mes parties</button>` : ''}
      <p class="aide" style="font-size:12.5px;margin-top:10px">Stocké dans Google Forms, lu seulement par l’équipe Brainer, effacé une fois le jeu calibré (12 mois au plus). Pour faire effacer tes parties, donne ton identifiant.</p>`
  };
  app.innerHTML = `<section class="ecran"><a class="retour-hub" href="#${depuis}">${depuis === 'stats' ? 'Stats' : 'Réglages'}</a>
    <div class="carte milieu partage"><h2>Partager</h2>
    <div class="segments plein" role="tablist" aria-label="Que partager">${noms.map(([k, n]) => `<button role="tab" data-onglet="${k}" aria-pressed="${k === onglet}" aria-selected="${k === onglet}">${n}</button>`).join('')}</div>
    ${corps[onglet]}</div></section>`;
  app.querySelector('.carte').addEventListener('click', async e => {
    const o = e.target.closest('[data-onglet]')?.dataset.onglet;
    if (o) return aller(`#partage/${o}`);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'auto') { envoiAutomatique(!envois().auto); return rafraichir() }
    if (a === 'envoyer-parties') {
      const b = e.target.closest('button'); b.disabled = true; b.textContent = 'Envoi…';
      const r = await envoyer(jeux);
      toast(r.ok ? `${r.n} partie${r.n > 1 ? 's' : ''} envoyée${r.n > 1 ? 's' : ''}` : r.raison === 'hors ligne' ? 'Hors ligne : réessaie plus tard' : 'Envoi interrompu : réessaie plus tard');
      return rafraichir();
    }
    if (a === 'copier') toast(await copier(onglet === 'parties' ? p.texte : lien) ? (onglet === 'parties' ? 'Parties copiées' : 'Lien copié') : 'Copie impossible');
    if (a === 'envoyer') { try { await navigator.share({ title: 'Brainer', text: 'Des mini-jeux pour entraîner ton cerveau', url: VITRINE }) } catch (er) {} }
    if (a === 'importer') { const t = await saisir({ titre: 'Code d’un ami', texte: 'Colle le code ou le lien reçu.', oui: 'Importer' }); if (t != null && await importer(lireCode(t))) aller('#stats') }
    if (a === 'fichier') {
      const nom = `brainer-parties-${new Date().toISOString().slice(0, 10)}.json`;
      const f = new File([p.texte], nom, { type: 'application/json' });
      try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f], title: 'Mes parties Brainer' }) } catch (er) { if (er.name === 'AbortError') return }
      const u = URL.createObjectURL(f), l = document.createElement('a');
      l.href = u; l.download = nom; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
  });
}

// Lien d'un ami (#ami/<code>) : propose l'import puis ouvre l'onglet Stats.
export function ami(ctx) {
  const a = lireCode(ctx.sous);
  stats(ctx);
  importer(a).then(() => location.replace('#stats'));
}
