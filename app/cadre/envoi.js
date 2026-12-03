// Envoi des parties de test au formulaire Google de l'équipe (docs/retours-joueurs.md, solution C).
// Sans serveur : une requête POST par paquet vers formResponse ; Google range les réponses dans une feuille privée.
// L'application n'attend rien en retour (mode no-cors) : seule une erreur réseau fait échouer l'envoi.
import { journal, envois, noterEnvoi, profil } from './stockage.js';
import { VERSION_HUB } from './version.js';

const FORMULAIRE = 'https://docs.google.com/forms/d/e/1FAIpQLSf4nc_IvWjLNO8HvERW2GzmRQSIx4-J6Ke6Z9h4HxMHTSr6Rg/formResponse';
const CHAMPS = { jeu: 'entry.2052243481', version: 'entry.892896839', joueur: 'entry.1892409223', appareil: 'entry.1836523683', donnees: 'entry.1218294648' };
const TAILLE = 40000;            // une cellule de feuille Google tient 50 000 caractères
const JOUR = 24 * 3600 * 1000;
const SEUIL = 8;                 // le journal garde 10 parties par jeu : envoyer avant d'en perdre

// Parties du journal pas encore envoyées, par jeu : [{ jeu, version, parties }].
export function aEnvoyer(jeux) {
  const faits = envois().jeux;
  return jeux.map(g => ({ jeu: g.id, version: g.version, parties: journal(g.id).filter(p => !faits[g.id] || p.date > faits[g.id]) }))
    .filter(x => x.parties.length);
}
export const nombreAEnvoyer = jeux => aEnvoyer(jeux).reduce((n, x) => n + x.parties.length, 0);

function appareil() {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'autre';
  const installee = matchMedia?.('(display-mode: standalone)').matches ? ' · installée' : '';
  return `${os} · ${screen.width}×${screen.height}${installee} · hub ${VERSION_HUB}`;
}

// Découpe en paquets qui tiennent dans une cellule ; une partie trop grosse perd ses événements.
function paquets(parties) {
  const out = []; let cur = [];
  for (let p of parties) {
    if (JSON.stringify(p).length > TAILLE) p = { ...p, evenements: undefined, jeu: undefined, tronque: true };
    if (cur.length && JSON.stringify([...cur, p]).length > TAILLE) { out.push(cur); cur = [] }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}

// Envoie tout ce qui reste ; renvoie { ok, n } (n : parties envoyées).
export async function envoyer(jeux) {
  if (navigator.onLine === false) return { ok: false, n: 0, raison: 'hors ligne' };
  const joueur = profil().id, app = appareil();
  let n = 0;
  for (const g of aEnvoyer(jeux)) {
    for (const lot of paquets(g.parties)) {
      const corps = new URLSearchParams({ [CHAMPS.jeu]: g.jeu, [CHAMPS.version]: g.version, [CHAMPS.joueur]: joueur,
        [CHAMPS.appareil]: app, [CHAMPS.donnees]: JSON.stringify(lot) });
      try { await fetch(FORMULAIRE, { method: 'POST', mode: 'no-cors', body: corps }) }
      catch (e) { return { ok: false, n, raison: 'réseau' } }
      noterEnvoi(g.jeu, lot[lot.length - 1].date);
      n += lot.length;
    }
  }
  return { ok: true, n };
}

// Envoi automatique (si activé) : une fois par jour, ou plus tôt si un journal est presque plein.
let enCours = false;
export async function envoiAuto(jeux) {
  const e = envois();
  if (!e.auto || enCours || navigator.onLine === false) return;
  const reste = aEnvoyer(jeux);
  if (!reste.length) return;
  const du = !e.dernier || Date.now() - Date.parse(e.dernier) >= JOUR;
  if (!du && !reste.some(x => x.parties.length >= SEUIL)) return;
  enCours = true;
  try { await envoyer(jeux) } finally { enCours = false }
}
