// Stockage local de Brainer (REGLES.md §1 et §6). Toute lecture ou écriture est protégée :
// sans stockage (navigation privée, quota plein), l'app fonctionne, simplement sans mémoire.
//   brainer.reglages              réglages du hub
//   brainer.<jeu>.stats.v2        parties et records (format du hub)
//   brainer.<jeu>.journal         10 dernières parties avec leurs événements (calibrage)
//   brainer.profil                pseudo (modifiable) et identifiant unique (créé une fois, jamais modifié)
//   brainer.amis                  stats importées des amis, par identifiant
//   brainer.envois                envoi des parties de test : automatique ou non, date du dernier envoi, dernière partie envoyée par jeu

import { PUBLIEE } from './version.js';

const lire = (cle, defaut) => {
  try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut } catch (e) { return defaut }
};
const ecrire = (cle, valeur) => {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); return true } catch (e) { return false }
};

const REGLAGES = { son: true, vibrations: true, apparence: 'nuit', daltonisme: false, dev: false };
// Sur la vitrine, le mode développeur n'existe pas, même s'il avait été activé ailleurs (REGLES.md §6).
export const reglages = () => { const r = { ...REGLAGES, ...lire('brainer.reglages', {}) }; if (PUBLIEE) r.dev = false; return r };
export const changerReglage = (cle, valeur) => { const r = reglages(); r[cle] = valeur; ecrire('brainer.reglages', r); return r };

// Profil : l'identifiant suit les stats partagées, le pseudo n'est qu'un nom affiché.
const PSEUDO_MAX = 16;
function nouvelId() {
  const o = new Uint8Array(4);
  try { crypto.getRandomValues(o) } catch (e) { o.forEach((_, i) => { o[i] = Math.floor(Math.random() * 256) }) }
  const h = [...o].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4)}`;
}
export function profil() {
  const p = lire('brainer.profil', null);
  if (p && p.id) return { pseudo: p.pseudo || 'Joueur', id: p.id };
  const n = { pseudo: 'Joueur', id: nouvelId() };
  ecrire('brainer.profil', n);
  return n;
}
export const nettoyerPseudo = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, PSEUDO_MAX);
export function changerPseudo(t) {
  const p = profil(), n = nettoyerPseudo(t);
  if (n) { p.pseudo = n; ecrire('brainer.profil', p) }
  return p;
}

// Favoris de l'onglet Jeux (identifiants, dans l'ordre d'ajout) : appui long sur une tuile pour ajouter ou retirer.
export const favoris = () => { const f = lire('brainer.favoris', []); return Array.isArray(f) ? f : [] };
export function basculerFavori(id) {
  const f = favoris(), i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.push(id);
  ecrire('brainer.favoris', f);
  return i < 0;   // true : ajouté
}

export const amis = () => lire('brainer.amis', {});
export const ajouterAmi = a => { const t = amis(); t[a.i] = { ...a, recu: new Date().toISOString().slice(0, 10) }; ecrire('brainer.amis', t) };
export const retirerAmi = id => { const t = amis(); delete t[id]; ecrire('brainer.amis', t) };

// Identifiant de record : un par niveau en mode Niveaux, un par mode sinon.
// L'ancien identifiant « mort » (Mort subite) est lu comme « survie » (REGLES.md §3).
export const modeCommun = mode => (mode === 'mort' ? 'survie' : mode);
export const cleRecord = (mode, niveau) => (modeCommun(mode) === 'niveaux' ? `niveaux-${niveau}` : modeCommun(mode));

export function stats(id) {
  const lu = lire(`brainer.${id}.stats.v2`, null), s = lu || { parties: [], records: {}, echelleSurvie: 2 };
  s.parties ||= []; s.records ||= {};
  // Échelle de Survie du 08/12/2026 (REGLES.md §5 et §6) : l'ancien record de Survie ne se compare pas, remis à zéro une fois.
  if (lu && !s.echelleSurvie) { if (s.records.survie) s.records.survie.score = 0; s.echelleSurvie = 2; ecrire(`brainer.${id}.stats.v2`, s) }
  return s;
}

export const record = (id, mode, niveau) => stats(id).records[cleRecord(mode, niveau)] || null;

// Enregistre une partie terminée ; renvoie { nouveauRecord }.
export function enregistrer(id, p) {
  const s = stats(id);
  const k = cleRecord(p.mode, p.niveau);
  const r = s.records[k] || { parties: 0, score: 0, serie: 0, niveau: 0 };
  const nouveauRecord = p.score > 0 && p.score > r.score;
  r.parties += 1;
  if (nouveauRecord) r.score = p.score;
  r.serie = Math.max(r.serie, p.serie || 0);
  if (p.niveauAtteint) r.niveau = Math.max(r.niveau || 0, p.niveauAtteint);
  s.records[k] = r;
  s.parties.push({ date: p.date, version: p.version, mode: modeCommun(p.mode), niveau: p.niveau, score: Math.round(p.score),
    max: p.max, precision: p.precision, serie: p.serie, niveauAtteint: p.niveauAtteint || null });
  if (s.parties.length > 500) s.parties.splice(0, s.parties.length - 500);
  ecrire(`brainer.${id}.stats.v2`, s);
  return { nouveauRecord };
}

// Reprise des stats d'un prototype (contrat : jeu.importer() facultatif, appelé une seule fois,
// renvoie { parties, records } au format v2 ou rien).
export function importerSiBesoin(jeu) {
  if (typeof jeu.importer !== 'function' || lire(`brainer.${jeu.id}.stats.v2`, null)) return;
  try {
    const s = jeu.importer();
    ecrire(`brainer.${jeu.id}.stats.v2`, { parties: s?.parties || [], records: s?.records || {} });   // stats d'un prototype : ancienne échelle de Survie, remise à zéro par stats()
  } catch (e) { console.error(`[${jeu.id}] reprise des stats :`, e) }
}

export const journal = id => lire(`brainer.${id}.journal`, []);
export function ajouterAuJournal(id, entree) {
  const j = journal(id);
  j.push(entree);
  ecrire(`brainer.${id}.journal`, j.slice(-10));
}

// Envoi des parties de test (envoi.js) : { auto, dernier, jeux: { <jeu>: date de la dernière partie envoyée } }.
export const envois = () => ({ auto: false, dernier: null, jeux: {}, ...lire('brainer.envois', {}) });
export const envoiAutomatique = auto => { const e = envois(); e.auto = !!auto; ecrire('brainer.envois', e); return e };
export function noterEnvoi(id, date) {
  const e = envois();
  e.jeux[id] = date; e.dernier = new Date().toISOString();
  ecrire('brainer.envois', e);
}

// Toutes les données Brainer de ce navigateur (export) ; effacement complet.
export function toutesLesDonnees() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('brainer.')) out[k] = lire(k, null);
    }
  } catch (e) {}
  return out;
}
export function effacerTout() {
  try { Object.keys(toutesLesDonnees()).forEach(k => localStorage.removeItem(k)); return true } catch (e) { return false }
}
