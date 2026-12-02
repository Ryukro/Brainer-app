// Partage sans serveur (CATALOGUE.md §4, niveau 1) : lien de la vitrine, code de stats, journal des parties.
// Code de stats = « B1 » + JSON en base64url : { i: identifiant, p: pseudo, d: date, j: { <jeu>: [n, s, c, v] } }
//   n : plus haut niveau joué en mode Niveaux, s : record à ce niveau, c : record Chrono, v : record Survie (0 = jamais).
// Il voyage dans un lien de l'appli (#ami/<code>) : scanné, il ouvre Brainer et propose l'import.
import { stats, profil, journal, nettoyerPseudo } from './stockage.js';
import { VERSION_HUB } from './version.js';

export const VITRINE = 'https://ryukro.github.io/Brainer-app/';
const APPLI = `${VITRINE}app/`;
const PREFIXE = 'B1';

const b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

// Résumé comparable d'un jeu, tiré de ses records : [n, s, c, v].
export function resumeJeu(id) {
  const r = stats(id).records;
  let n = 0;
  for (let k = 10; k >= 1 && !n; k--) if (r[`niveaux-${k}`]) n = k;
  const sc = x => Math.round(x?.score || 0);
  return [n, n ? sc(r[`niveaux-${n}`]) : 0, sc(r.chrono), sc(r.survie)];
}

export function codeStats(jeux) {
  const { id, pseudo } = profil(), j = {};
  jeux.forEach(g => { const x = resumeJeu(g.id); if (x.some(Boolean)) j[g.id] = x });
  return PREFIXE + b64(JSON.stringify({ i: id, p: pseudo, d: new Date().toISOString().slice(0, 10), j }));
}
export const lienStats = code => `${APPLI}#ami/${code}`;

// Lit un code collé (seul ou dans un lien) ; renvoie l'ami ou null.
export function lireCode(texte) {
  const brut = String(texte || '').trim().split('#ami/').pop().trim();
  if (!brut.startsWith(PREFIXE)) return null;
  try {
    const o = JSON.parse(deb64(brut.slice(PREFIXE.length)));
    if (typeof o.i !== 'string' || !/^[0-9A-F]{4}-[0-9A-F]{4}$/.test(o.i) || typeof o.j !== 'object' || !o.j) return null;
    const j = {};
    Object.entries(o.j).forEach(([k, v]) => {
      if (/^[a-z0-9-]{1,30}$/.test(k) && Array.isArray(v) && v.length === 4) j[k] = v.map(x => Math.max(0, Math.round(+x || 0)));
    });
    return { i: o.i, p: nettoyerPseudo(o.p) || 'Ami', d: /^\d{4}-\d{2}-\d{2}$/.test(o.d) ? o.d : '', j };
  } catch (e) { return null }
}

// Journal de toutes les parties (mode développeur), pour le calibrage.
export function mesParties(jeux) {
  const parJeu = {};
  let n = 0;
  jeux.forEach(g => { const j = journal(g.id); if (j.length) { parJeu[g.id] = { version: g.version, journal: j }; n += j.length } });
  const texte = JSON.stringify({ hub: VERSION_HUB, date: new Date().toISOString(), appareil: navigator.userAgent.slice(0, 120), joueur: profil().id, jeux: parJeu });
  return { n, jeux: Object.keys(parJeu), texte };
}
