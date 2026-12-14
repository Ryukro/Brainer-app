// Dédale — succès : définitions, stockage, miniatures et écran du catalogue.
// Les dessins viennent de la maquette validée (« Brainer · visuel · dedale »).
import * as C from './coeur.js';
import * as D from './dessin.js';
const { vue, lumiere, murs, grille, marcheur, couloir, scarabee, mort, TEINTES, totem } = D;
const CLE_SUCCES = 'brainer.dedale.succes';
// ---------- Succès ----------
export const SURVIE = { eau: 'Nage en apnée', sable: 'Traversée du désert', pieux: 'Pas une égratignure', scarabees: 'Le festin attendra', brume: 'Un dernier souffle', feu: 'Dur à cuire' };
export const TREPAS = { eau: 'Englouti', sable: 'Enseveli vivant', pieux: 'Empalé', scarabees: 'Dévoré', brume: 'Étouffé', feu: 'Réduit en cendres' };
// descriptions des succès de survie et de mort (« Survivre à la noyade », « Mort par noyade »)
const SURVIVRE = { eau: 'à la noyade', sable: 'à l’ensevelissement', pieux: 'à l’empalement', scarabees: 'à la dévoration', brume: 'à l’asphyxie', feu: 'aux flammes' };
const MOURIR = { eau: 'par noyade', sable: 'par ensevelissement', pieux: 'par empalement', scarabees: 'par dévoration', brume: 'par asphyxie', feu: 'dans les flammes' };
// un totem par niveau parfait (mode Niveaux), puis des totems spéciaux aux paliers d'Évasion après le niveau 10
const MATIERES = C.MATIERES;
export const NOM_MATIERE = { bois: 'bois', argile: 'argile', pierre: 'pierre', bronze: 'bronze', fer: 'fer', argent: 'argent', jade: 'jade', or: 'or', lapis: 'lapis-lazuli', obsidienne: 'obsidienne', cristal: 'cristal', ambre: 'ambre', os: 'os', meteorite: 'météorite', soleil: 'soleil' };
const SPECIAUX = C.RELIQUES;
export const deMat = m => (/^[aeiouéèêho]/.test(NOM_MATIERE[m]) ? 'd’' : 'de ') + NOM_MATIERE[m];
export const SUCCES = [
  ...MATIERES.map((x, i) => ({ id: 'totem-niv-' + (i + 1), nom: `Totem ${deMat(x)}`, cond: `Niveau ${i + 1} parfait`, groupe: 'Totems de niveau', mini: { totem: x, forme: i } })),
  ...SPECIAUX.map(([L, x, nom], i) => ({ id: 'totem-evasion-' + L, nom, cond: `Trouver la relique du niveau ${L} en Évasion`, groupe: 'Reliques d’Évasion', mini: { totem: x, forme: i, special: true } })),
  ...C.MORTS.map(M => ({ id: 'survie-' + M.id, nom: SURVIE[M.id], cond: `Survivre ${SURVIVRE[M.id]}`, groupe: 'Survie', mini: { mort: M.id, survie: true } })),
  { id: 'extreme', nom: 'Survivant de l’extrême', cond: 'Survivre à tous les dangers', groupe: 'Survie', mini: { toutes: true, survie: true } },
  ...C.MORTS.map(M => ({ id: 'mort-' + M.id, nom: TREPAS[M.id], cond: `Mort ${MOURIR[M.id]}`, groupe: 'Morts', mini: { mort: M.id } })),
  { id: 'impitoyable', nom: 'Tombeau impitoyable', cond: 'Être une victime… encore', groupe: 'Morts', mini: { toutes: true } },
  { id: 'maitre', nom: 'Maître du tombeau', cond: 'Entre vie et trépas, j’aurais tout vécu', groupe: 'Couronnement', mini: { couronne: 'maitre' } },
];
let acquis = new Set(); try { acquis = new Set(JSON.parse(localStorage.getItem(CLE_SUCCES) || '[]')) } catch (er) {}
const ecouteurs = [];
export const quandObtenu = f => { ecouteurs.push(f); return () => { const i = ecouteurs.indexOf(f); if (i >= 0) ecouteurs.splice(i, 1) } };
export const aObtenu = id => acquis.has(id);
// Obtenir un succès (une seule fois) ; enchaîne Survivant de l'extrême, Tombeau impitoyable et Maître du tombeau.
export function obtenir(id) {
  if (acquis.has(id) || !SUCCES.some(x => x.id === id)) return;
  acquis.add(id); try { localStorage.setItem(CLE_SUCCES, JSON.stringify([...acquis])) } catch (er) {}
  const x = SUCCES.find(y => y.id === id); for (const f of ecouteurs) try { f(x) } catch (er) {}
  if (id.startsWith('survie-') && C.MORTS.every(M => acquis.has('survie-' + M.id))) obtenir('extreme');
  if (id.startsWith('mort-') && C.MORTS.every(M => acquis.has('mort-' + M.id))) obtenir('impitoyable');
  if (C.MORTS.every(M => acquis.has('survie-' + M.id) && acquis.has('mort-' + M.id)) && MATIERES.every((m, i) => acquis.has('totem-niv-' + (i + 1))) && SPECIAUX.filter(([L]) => acquis.has('totem-evasion-' + L)).length >= 2) obtenir('maitre');
}

// ---------- Miniatures : une salle fixe pour toutes les cartes ----------
export const MW = 300;
let HORS = null;
let styleMini = 'illustre';
export function miniSucces(cv, x) {   // la miniature d'un succès, dans le style validé
  if (!HORS) { HORS = document.createElement('canvas'); HORS.width = HORS.height = MW }
  const c = cv.getContext('2d'), o = HORS.getContext('2d'), mi = x.mini, t = 1.6;
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, MW, MW); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
  if (mi.totem) { const R = RELIQUES[mi.totem]; R && mi.special ? R(o) : totemMini(o, mi.totem, mi.forme, mi.special) }
  else if (mi.couronne === 'maitre') maitreTombeau(o, t);
  else if (x.id === 'extreme') salleTrophees(o, t);
  else if (x.id === 'mort-pieux') empale(o, t);
  else if (x.id === 'survie-feu') refait(o, 6, t);
  else { const v = VALIDES.get(x.id) || 0; v ? sceneVersion(o, x.id, v, t) : scene(o, mi.toutes ? null : mi.mort, !!mi.survie, t) }
  styliser(c, HORS, styleMini);
}
function styliser(c, src, st) {   // quatre versions artistiques d'une même miniature
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.filter = 'none'; c.clearRect(0, 0, MW, MW);
  if (st === 'illustre') { c.drawImage(src, 0, 0); return }
  if (st === 'gravure') {   // gravure sépia sur papier, hachures
    c.fillStyle = '#efe2c4'; c.fillRect(0, 0, MW, MW); c.filter = 'grayscale(1) contrast(1.5) brightness(1.05)'; c.globalCompositeOperation = 'multiply'; c.drawImage(src, 0, 0); c.filter = 'none';
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(70,45,20,.16)'; c.lineWidth = 1; for (let k = -MW; k < MW; k += 4) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + MW, MW); c.stroke() }
    c.globalCompositeOperation = 'color'; c.fillStyle = 'rgba(120,80,30,.55)'; c.fillRect(0, 0, MW, MW); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#5a3e20'; c.lineWidth = 3; c.strokeRect(8, 8, MW - 16, MW - 16); c.lineWidth = 1; c.strokeRect(14, 14, MW - 28, MW - 28);
    vignette(c, 0.35); return;
  }
  if (st === 'fresque') {   // fresque murale : couleurs ocre adoucies, enduit craquelé, cadre peint
    c.fillStyle = '#d8b98a'; c.fillRect(0, 0, MW, MW); c.filter = 'saturate(.7) contrast(1.15) brightness(1.15)'; c.globalCompositeOperation = 'multiply'; c.drawImage(src, 0, 0); c.filter = 'none';
    c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${hash(k) > 0.5 ? '255,240,210' : '60,35,15'},.12)`; c.fillRect(hash(k * 3.1) * MW, hash(k * 7.3) * MW, 2, 2) }
    c.strokeStyle = 'rgba(50,30,15,.35)'; c.lineWidth = 1; for (let k = 0; k < 7; k++) { let x = hash(k * 11) * MW, y = hash(k * 13) * MW; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (hash(k * 17 + j) - 0.5) * 60; y += (hash(k * 19 + j) - 0.5) * 60; c.lineTo(x, y) } c.stroke() }
    c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, MW, 10); c.fillRect(0, MW - 10, MW, 10); c.fillStyle = '#1f5a6a'; c.fillRect(0, 10, MW, 4); c.fillRect(0, MW - 14, MW, 4);
    return;
  }
  // nocturne : bichromie bleu nuit et or, contre-jour
  c.filter = 'grayscale(1) contrast(1.7) brightness(.95)'; c.drawImage(src, 0, 0); c.filter = 'none';
  c.globalCompositeOperation = 'multiply'; c.fillStyle = '#2f6f94'; c.fillRect(0, 0, MW, MW);
  c.globalCompositeOperation = 'screen'; const g = c.createRadialGradient(MW * 0.7, MW * 0.35, 0, MW * 0.7, MW * 0.35, MW * 0.6); g.addColorStop(0, 'rgba(255,200,110,.55)'); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(0, 0, MW, MW);
  c.globalCompositeOperation = 'source-over'; vignette(c, 0.6);
}
// ---------- Reliques d'Évasion : chacune une forme à elle, pour les distinguer des totems de niveau ----------
function fondRelique(c, c1, c2) {
  const fond = c.createRadialGradient(MW / 2, 140, 10, MW / 2, 140, MW * 0.75); fond.addColorStop(0, c1); fond.addColorStop(1, '#0a0806'); c.fillStyle = fond; c.fillRect(0, 0, MW, MW);
  c.save(); c.translate(MW / 2, 140); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.fillStyle = c2; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -170); c.lineTo(10, -170); c.fill() } c.restore();
  c.fillStyle = '#4e3822'; c.fillRect(MW / 2 - 60, 246, 120, 22); c.fillStyle = '#d6a76c'; c.fillRect(MW / 2 - 68, 236, 136, 14); c.fillStyle = '#f0cf98'; c.fillRect(MW / 2 - 68, 236, 136, 3);
}
function eclats(c, col, y = 140) { c.fillStyle = col; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 92 + 20 * (i % 3); c.globalAlpha = 0.5 + 0.5 * hash(i * 3.7); c.fillRect(MW / 2 + Math.cos(a) * r - 3, y + Math.sin(a) * r * 0.7 - 0.6, 6, 1.2); c.fillRect(MW / 2 + Math.cos(a) * r - 0.6, y + Math.sin(a) * r * 0.7 - 3, 1.2, 6) } c.globalAlpha = 1 }
// présentoir de musée : fond sombre, projecteur, socle de pierre texturé
function vitrine(c, teinte, lumiere) {
  const fond = c.createRadialGradient(MW / 2, 60, 10, MW / 2, 150, MW * 0.8); fond.addColorStop(0, teinte); fond.addColorStop(1, '#060504'); c.fillStyle = fond; c.fillRect(0, 0, MW, MW);
  c.globalCompositeOperation = 'lighter'; const p = c.createLinearGradient(0, 0, 0, 250); p.addColorStop(0, lumiere + '40'); p.addColorStop(1, lumiere + '00'); c.fillStyle = p; c.beginPath(); c.moveTo(120, 0); c.lineTo(180, 0); c.lineTo(260, 250); c.lineTo(40, 250); c.fill(); c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,240,220,${0.05 + hash(i) * 0.2})`; c.fillRect(80 + hash(i * 3) * 140, hash(i * 7) * 240, 1.5, 1.5) }
  const s = c.createLinearGradient(0, 238, 0, 300); s.addColorStop(0, '#6a6258'); s.addColorStop(1, '#2a2622'); c.fillStyle = s; c.fillRect(64, 240, 172, 60); c.fillStyle = '#8a8070'; c.fillRect(56, 232, 188, 12); c.fillStyle = '#a89c8a'; c.fillRect(56, 232, 188, 2);
  for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.05 + hash(i * 2) * 0.08})`; c.fillRect(58 + hash(i * 3) * 184, 234 + hash(i * 5) * 64, 1.5, 1.5) }
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(90, 250); c.lineTo(110, 270); c.lineTo(104, 296); c.stroke();
}
function grain(c, n, a = 0.12, x0 = 0, y0 = 0, w = MW, h = MW) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${hash(i * 1.3) > 0.5 ? '255,255,255' : '0,0,0'},${a * hash(i * 2.9)})`; c.fillRect(x0 + hash(i * 3.7) * w, y0 + hash(i * 5.1) * h, 1.5, 1.5) } }
function ombreSocle(c, x, w) { const g = c.createRadialGradient(x, 234, 2, x, 234, w); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, 234, w, 8, 0, 0, 7); c.fill() }
const RELIQUES = {
  ambre(c) {   // scarabée d'ambre serti d'or, un insecte prisonnier, des bulles
    vitrine(c, '#3a2008', '#ffc060'); const x = MW / 2, y = 158; ombreSocle(c, x, 80);
    c.globalCompositeOperation = 'lighter'; const ca = c.createRadialGradient(x + 10, 238, 0, x + 10, 238, 70); ca.addColorStop(0, 'rgba(255,170,60,.5)'); ca.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = ca; c.fillRect(x - 70, 220, 140, 30); c.globalCompositeOperation = 'source-over';
    c.lineCap = 'round'; for (const s of [-1, 1]) for (const [a, b, d, e, g2, h2] of [[32, -28, 56, -44, 72, -36], [38, 0, 66, 4, 84, 18], [32, 30, 54, 52, 62, 76]]) { c.strokeStyle = '#7a5410'; c.lineWidth = 6; c.beginPath(); c.moveTo(x + s * a, y + b); c.lineTo(x + s * d, y + e); c.lineTo(x + s * g2, y + h2); c.stroke(); c.strokeStyle = '#f0c850'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#f0c850'; c.beginPath(); c.arc(x + s * d, y + e, 3, 0, 7); c.fill() }
    c.fillStyle = '#8a6418'; c.beginPath(); c.ellipse(x, y + 10, 46, 58, 0, 0, 7); c.fill(); c.strokeStyle = '#f0c850'; c.lineWidth = 3; c.stroke(); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(x + Math.cos(a) * 46, y + 10 + Math.sin(a) * 58, 1.8, 0, 7); c.fill() }   // la monture perlée
    const g = c.createRadialGradient(x - 14, y - 16, 4, x, y + 10, 62); g.addColorStop(0, '#ffe7a8'); g.addColorStop(0.35, '#f2a42a'); g.addColorStop(0.75, '#b8600a'); g.addColorStop(1, '#5a2a04'); c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y + 12, 40, 52, 0, 0, 7); c.fill(); c.save(); c.clip();
    c.globalCompositeOperation = 'lighter'; const lu = c.createRadialGradient(x + 8, y + 30, 0, x + 8, y + 30, 40); lu.addColorStop(0, 'rgba(255,200,90,.5)'); lu.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = lu; c.fillRect(x - 40, y - 40, 80, 110); c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(x + 4, y + 18); c.rotate(0.6); c.fillStyle = 'rgba(40,18,4,.7)'; c.beginPath(); c.ellipse(0, 0, 5, 9, 0, 0, 7); c.ellipse(0, -11, 3.5, 3.5, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(40,18,4,.6)'; c.lineWidth = 0.8; for (const s of [-1, 1]) { for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(0, k * 4); c.lineTo(s * 8, k * 5); c.lineTo(s * 11, k * 7 + 3); c.stroke() } c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(s * 6, -20, s * 9, -24); c.stroke() } c.fillStyle = 'rgba(255,230,180,.25)'; c.beginPath(); c.ellipse(4, -2, 7, 3, 0.4, 0, 7); c.fill(); c.restore();
    for (let i = 0; i < 14; i++) { const bx = x - 30 + hash(i * 3) * 60, by = y - 30 + hash(i * 7) * 90, r = 0.8 + hash(i) * 2.5; c.strokeStyle = 'rgba(255,240,200,.6)'; c.lineWidth = 0.8; c.beginPath(); c.arc(bx, by, r, 0, 7); c.stroke() }
    c.strokeStyle = 'rgba(90,40,0,.35)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x, y + 12, 36 - k * 6, 48 - k * 8, 0.1 * k, 0.2, 2.6); c.stroke() }
    c.restore();
    c.fillStyle = '#c47a14'; c.beginPath(); c.ellipse(x, y - 50, 26, 16, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,230,160,.6)'; c.beginPath(); c.ellipse(x - 8, y - 54, 9, 5, -0.3, 0, 7); c.fill(); c.strokeStyle = '#f0c850'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 50, 26, 16, 0, 0, 7); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 10, y - 64); c.lineTo(x + s * 18, y - 78); c.stroke() }
    c.strokeStyle = 'rgba(80,36,0,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 36); c.lineTo(x, y + 62); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - 18, y - 12, 6, 18, -0.35, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x + 20, y + 34, 3, 8, 0.4, 0, 7); c.fill();
  },
  os(c) {   // le prêtre momifié, assis en méditation, robe et haute coiffe d'or
    vitrine(c, '#3a120c', '#ffb070'); const x = MW / 2; ombreSocle(c, x, 96);
    for (const bx of [58, 242]) { c.fillStyle = '#e8dcc0'; c.fillRect(bx - 4, 196, 8, 36); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(bx, 186, 0, bx, 186, 40); g.addColorStop(0, 'rgba(255,180,90,.7)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.fillRect(bx - 40, 146, 80, 80); c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(bx, 188, 3, 7, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over' }
    c.fillStyle = '#5a1a10'; c.beginPath(); c.ellipse(x, 230, 92, 12, 0, 0, 7); c.fill();   // coussin
    // la robe : ample, orange et rouge, plis
    const r = c.createLinearGradient(x - 90, 0, x + 90, 0); r.addColorStop(0, '#7a1a08'); r.addColorStop(0.4, '#d84a14'); r.addColorStop(0.6, '#e86a20'); r.addColorStop(1, '#6a1406'); c.fillStyle = r;
    c.beginPath(); c.moveTo(x - 34, 118); c.quadraticCurveTo(x - 70, 140, x - 88, 228); c.lineTo(x + 88, 228); c.quadraticCurveTo(x + 70, 140, x + 34, 118); c.quadraticCurveTo(x, 108, x - 34, 118); c.fill();
    c.strokeStyle = 'rgba(60,8,2,.45)'; c.lineWidth = 2; for (const [a, b, d] of [[-60, 150, -74], [-36, 140, -50], [40, 140, 56], [62, 150, 76], [-10, 170, -20], [14, 172, 22]]) { c.beginPath(); c.moveTo(x + a, b); c.quadraticCurveTo(x + (a + d) / 2 + 6, (b + 226) / 2, x + d, 226); c.stroke() }
    c.strokeStyle = '#e8b020'; c.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const ox = x - 60 + hash(i * 3) * 120, oy = 150 + hash(i * 7) * 66; c.beginPath(); c.arc(ox, oy, 5, 0, 7); c.stroke(); c.beginPath(); c.arc(ox, oy, 2, 0, 7); c.stroke() }   // motifs brodés
    c.fillStyle = '#c89018'; c.beginPath(); c.moveTo(x - 30, 120); c.quadraticCurveTo(x, 142, x + 30, 120); c.lineTo(x + 22, 116); c.quadraticCurveTo(x, 132, x - 22, 116); c.fill();   // col d'or
    // les mains sombres dans le giron, un chapelet
    c.fillStyle = '#4a2c1a'; c.beginPath(); c.ellipse(x - 10, 190, 16, 7, 0.2, 0, 7); c.ellipse(x + 10, 190, 16, 7, -0.2, 0, 7); c.fill(); c.strokeStyle = '#3a2010'; c.lineWidth = 2.5; c.lineCap = 'round'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x - 20 + k * 3, 188); c.lineTo(x - 30 + k * 4, 196 + k); c.stroke(); c.beginPath(); c.moveTo(x + 20 - k * 3, 188); c.lineTo(x + 30 - k * 4, 196 + k); c.stroke() }
    for (let k = 0; k < 14; k++) { const a = k / 14 * 3.14 + 0.1; c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(x + Math.cos(a) * 18, 196 + Math.sin(a) * 12, 2.2, 0, 7); c.fill() }
    // le visage desséché
    const v = c.createRadialGradient(x - 4, 92, 2, x, 98, 26); v.addColorStop(0, '#7a5034'); v.addColorStop(1, '#3a2214'); c.fillStyle = v; c.beginPath(); c.ellipse(x, 98, 19, 24, 0, 0, 7); c.fill();
    c.fillStyle = '#120804'; c.beginPath(); c.ellipse(x - 7, 92, 5, 4, 0.2, 0, 7); c.ellipse(x + 7, 92, 5, 4, -0.2, 0, 7); c.fill(); c.beginPath(); c.moveTo(x, 96); c.lineTo(x - 3, 106); c.lineTo(x + 3, 106); c.fill();
    c.fillStyle = '#d8c8a0'; for (let k = -3; k <= 3; k++) c.fillRect(x + k * 2.6 - 1, 111, 2, 4); c.strokeStyle = 'rgba(20,10,4,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 12, 100); c.quadraticCurveTo(x - 16, 108, x - 10, 116); c.moveTo(x + 12, 100); c.quadraticCurveTo(x + 16, 108, x + 10, 116); c.stroke();
    // la haute coiffe d'or plissée
    const h = c.createLinearGradient(x - 26, 0, x + 26, 0); h.addColorStop(0, '#8a5a08'); h.addColorStop(0.45, '#ffd860'); h.addColorStop(1, '#7a4a04'); c.fillStyle = h;
    c.beginPath(); c.moveTo(x - 30, 84); c.lineTo(x - 22, 70); c.lineTo(x, 8); c.lineTo(x + 22, 70); c.lineTo(x + 30, 84); c.quadraticCurveTo(x, 76, x - 30, 84); c.fill();
    c.strokeStyle = 'rgba(90,50,0,.6)'; c.lineWidth = 1.2; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x + k * 1.5, 12); c.lineTo(x + k * 8, 80); c.stroke() } c.fillStyle = '#c0392b'; c.beginPath(); c.arc(x, 60, 3.5, 0, 7); c.fill();
    c.fillStyle = '#b8780c'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 26, 80); c.lineTo(x + s * 36, 126); c.lineTo(x + s * 22, 124); c.fill() }   // rabats
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(220,200,180,.18)'; c.lineWidth = 3; c.beginPath(); c.moveTo(250, 182); c.bezierCurveTo(230, 140, 270, 110, 244, 60); c.stroke(); c.globalCompositeOperation = 'source-over';
    grain(c, 400, 0.1, 60, 10, 180, 220);
  },
  meteorite(c) {   // un fer météoritique : creusé de cupules, reflets métalliques, une face polie
    vitrine(c, '#202020', '#e0e8ff'); const x = MW / 2, y = 168; ombreSocle(c, x, 100);
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, r = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5 + 2) + 0.05 * (hash(i) - 0.5); pts.push([x + Math.cos(a) * 92 * r, y + Math.sin(a) * 62 * r - (Math.sin(a) > 0 ? 0 : 8)]) }
    c.save(); c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.clip();
    const g = c.createRadialGradient(x - 30, y - 30, 10, x, y, 110); g.addColorStop(0, '#6a5a50'); g.addColorStop(0.5, '#3a2c26'); g.addColorStop(1, '#140e0c'); c.fillStyle = g; c.fillRect(0, 0, MW, MW);
    for (let i = 0; i < 70; i++) {   // cupules (regmaglyptes)
      const px = x - 90 + hash(i * 3.1) * 180, py = y - 66 + hash(i * 5.7) * 124, rx = 6 + hash(i * 7.3) * 12, ry = rx * (0.6 + hash(i * 2.2) * 0.4), a = hash(i * 9.1) * 3;
      const d = c.createRadialGradient(px + rx * 0.3, py + ry * 0.3, 1, px, py, rx * 1.1); d.addColorStop(0, 'rgba(10,6,4,.75)'); d.addColorStop(0.7, 'rgba(30,20,16,.4)'); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.beginPath(); c.ellipse(px, py, rx, ry, a, 0, 7); c.fill();
      c.strokeStyle = 'rgba(200,190,180,.28)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(px, py, rx, ry, a, Math.PI * 0.95, Math.PI * 1.65); c.stroke();
    }
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const px = x - 70 + hash(i * 13) * 110, py = y - 60 + hash(i * 17) * 70; c.fillStyle = `rgba(230,235,255,${0.12 + hash(i) * 0.25})`; c.beginPath(); c.ellipse(px, py, 4 + hash(i * 3) * 8, 1.2, -0.5, 0, 7); c.fill() } c.globalCompositeOperation = 'source-over';
    grain(c, 900, 0.18, x - 100, y - 80, 200, 150); c.restore();
    c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.stroke();
    c.fillStyle = 'rgba(240,240,255,.06)'; c.fillRect(0, 0, MW, MW);
  },
  soleil(c) {   // masque de jade : une mosaïque de tesselles vertes, yeux de nacre et d'obsidienne, disques d'oreilles
    vitrine(c, '#14241a', '#d8ffe8'); const x = MW / 2, y = 126; ombreSocle(c, x, 64);
    c.fillStyle = '#2a2a2a'; c.fillRect(x - 5, 200, 10, 34); c.fillStyle = '#3a3a3a'; c.fillRect(x - 26, 228, 52, 6);
    const face = () => { c.beginPath(); c.moveTo(x, y - 86); c.bezierCurveTo(x + 52, y - 86, x + 60, y - 20, x + 52, y + 26); c.bezierCurveTo(x + 46, y + 66, x + 22, y + 92, x, y + 94); c.bezierCurveTo(x - 22, y + 92, x - 46, y + 66, x - 52, y + 26); c.bezierCurveTo(x - 60, y - 20, x - 52, y - 86, x, y - 86); c.closePath() };
    // disques d'oreilles
    for (const s of [-1, 1]) { const ex = x + s * 64, ey = y + 6; c.fillStyle = '#1e4a32'; c.beginPath(); c.arc(ex, ey, 17, 0, 7); c.fill(); const g = c.createRadialGradient(ex - 5, ey - 5, 2, ex, ey, 17); g.addColorStop(0, '#9ee8b8'); g.addColorStop(1, '#2a7a50'); c.fillStyle = g; c.beginPath(); c.arc(ex, ey, 15, 0, 7); c.fill(); c.fillStyle = '#123a24'; c.beginPath(); c.arc(ex, ey, 6, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.beginPath(); c.arc(ex, ey, 11, 3.6, 4.8); c.stroke(); c.fillStyle = '#d8e8d0'; c.beginPath(); c.arc(ex, ey + 24, 4, 0, 7); c.fill() }
    c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 16; c.shadowOffsetX = 6; c.shadowOffsetY = 8; face(); c.fillStyle = '#1a3a28'; c.fill(); c.restore();
    c.save(); face(); c.clip();
    // la mosaïque : une grille déformée, chaque tesselle d'un vert différent
    const P = 9, pt = (i, j) => [x - 70 + i * P + (hash(i * 7.1 + j * 3.3) - 0.5) * 5, y - 96 + j * P + (hash(i * 2.7 + j * 9.1) - 0.5) * 5];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 22; j++) {
      const a = pt(i, j), b = pt(i + 1, j), d = pt(i + 1, j + 1), e2 = pt(i, j + 1), h = hash(i * 13.7 + j * 5.9), v = 0.55 + h * 0.45;
      c.fillStyle = `rgb(${30 + h * 50 | 0},${110 * v + 40 | 0},${70 * v + 30 | 0})`; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.lineTo(...e2); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(8,20,12,.85)'; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = 'rgba(220,255,230,.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
    }
    // relief du visage : lumière à gauche, ombre à droite, creux des orbites
    const r = c.createLinearGradient(x - 60, 0, x + 60, 0); r.addColorStop(0, 'rgba(255,255,255,.18)'); r.addColorStop(0.5, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = r; c.fillRect(0, 0, MW, MW);
    for (const s of [-1, 1]) { const o = c.createRadialGradient(x + s * 20, y - 14, 2, x + s * 20, y - 14, 22); o.addColorStop(0, 'rgba(0,10,4,.55)'); o.addColorStop(1, 'rgba(0,10,4,0)'); c.fillStyle = o; c.beginPath(); c.ellipse(x + s * 20, y - 14, 24, 14, 0, 0, 7); c.fill() }
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.moveTo(x + 3, y - 10); c.lineTo(x + 13, y + 24); c.lineTo(x + 2, y + 28); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x - 3, y - 10); c.lineTo(x - 9, y + 22); c.lineTo(x - 1, y + 27); c.fill();
    // bandeau de grandes plaques sur le front
    for (let k = -3; k <= 3; k++) { const bx = x + k * 14 - 6, by = y - 66 + Math.abs(k) * 3; const g = c.createLinearGradient(bx, by, bx + 12, by + 14); g.addColorStop(0, '#8adcaa'); g.addColorStop(1, '#2a6a44'); c.fillStyle = g; c.fillRect(bx, by, 12, 14); c.strokeStyle = '#0a1e12'; c.lineWidth = 1.2; c.strokeRect(bx, by, 12, 14) }
    c.restore();
    // yeux de nacre, pupilles d'obsidienne
    for (const s of [-1, 1]) { const ex = x + s * 20, ey = y - 14; c.fillStyle = '#efe8dc'; c.beginPath(); c.moveTo(ex - 15, ey + 1); c.quadraticCurveTo(ex, ey - 9, ex + 15, ey + 1); c.quadraticCurveTo(ex, ey + 8, ex - 15, ey + 1); c.fill(); c.strokeStyle = '#0a1e12'; c.lineWidth = 1.5; c.stroke();
      const n = c.createLinearGradient(ex - 12, 0, ex + 12, 0); n.addColorStop(0, 'rgba(255,240,250,.6)'); n.addColorStop(0.5, 'rgba(200,230,255,.2)'); n.addColorStop(1, 'rgba(255,220,240,.5)'); c.fillStyle = n; c.fill();
      c.fillStyle = '#0a0a0c'; c.beginPath(); c.arc(ex + s * 1, ey, 4.6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(ex + s * 1 - 1.5, ey - 1.6, 1.3, 0, 7); c.fill() }
    // bouche entrouverte, lèvres de coquillage rouge
    c.fillStyle = '#b8483a'; c.beginPath(); c.moveTo(x - 16, y + 50); c.quadraticCurveTo(x, y + 42, x + 16, y + 50); c.quadraticCurveTo(x, y + 60, x - 16, y + 50); c.fill(); c.fillStyle = '#1a0a06'; c.beginPath(); c.moveTo(x - 11, y + 50); c.quadraticCurveTo(x, y + 47, x + 11, y + 50); c.quadraticCurveTo(x, y + 54, x - 11, y + 50); c.fill();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(x - 6, y + 46, 5, 1.5, 0, 0, 7); c.fill();
    // tesselles manquantes et reflets
    for (const [a, b] of [[30, 40], [-36, 30], [24, -46]]) { c.fillStyle = '#0c1a10'; c.fillRect(x + a, y + b, 8, 7) }
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(210,255,225,${0.1 + hash(i) * 0.3})`; c.fillRect(x - 46 + hash(i * 3) * 50, y - 70 + hash(i * 5) * 140, 3, 1.5) } c.globalCompositeOperation = 'source-over';
  },
  crane(c) { craneCristal(c) },
  astrolabe(c) { DESSINS18.astrolabe(c) },
};

// ---------- Versions des scènes non validées (A = la scène actuelle) ----------
export const VALIDES = new Map([['mort-scarabees', 0], ['mort-sable', 0], ['survie-scarabees', 0], ['survie-sable', 0], ['survie-eau', 2], ['mort-eau', 1], ['mort-brume', 0], ['mort-feu', 2], ['impitoyable', 4], ['survie-brume', 4], ['survie-pieux', 4], ['mort-pieux', 0], ['extreme', 0], ['survie-feu', 0], ['maitre', 0]]);
function pendule(c, x, a, L) { c.save(); c.translate(x, 0); c.rotate(a); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, L); c.stroke(); c.fillStyle = '#d8dde3'; c.beginPath(); c.arc(0, L, 26, 0.15 * Math.PI, 0.85 * Math.PI); c.quadraticCurveTo(0, L + 12, 0.15 * 0 + 25 * Math.cos(0.15 * Math.PI), L + 26 * Math.sin(0.15 * Math.PI)); c.fill(); c.fillStyle = '#8a929c'; c.fillRect(-4, L - 6, 8, 10); c.restore() }
function dehors(c, soir) { ciel(c, 240, soir ? '#3a2050' : '#8ec5e8', soir ? '#f0a050' : '#f6e8c8'); c.fillStyle = soir ? '#c07a40' : '#e8c88a'; c.beginPath(); c.moveTo(0, 210); c.quadraticCurveTo(90, 180, 170, 205); c.quadraticCurveTo(240, 225, MW, 200); c.lineTo(MW, MW); c.lineTo(0, MW); c.fill(); c.fillStyle = soir ? '#a0602e' : '#d8b070'; c.beginPath(); c.moveTo(0, 250); c.quadraticCurveTo(150, 225, MW, 255); c.lineTo(MW, MW); c.lineTo(0, MW); c.fill() }
function facade(c, x, y, w, h) { c.fillStyle = '#8a6a48'; c.fillRect(x, y, w, h); c.fillStyle = '#6a4e34'; for (let k = 0; k < h; k += 14) c.fillRect(x, y + k, w, 2); c.fillStyle = '#1a120c'; c.fillRect(x + w * 0.3, y + h * 0.35, w * 0.4, h * 0.65); c.fillStyle = '#b8905c'; c.fillRect(x - 6, y - 8, w + 12, 10) }
function sceneVersion(c, k, v, t) {
  c.save();
  if (v >= 3) { versionsSuite(c, k, v, t); vignette(c, 0.5); c.restore(); return }
  if (k === 'survie-eau' && v === 1) {   // le puits : il nage vers une échelle qui mène au jour
    decor(c, false, { sansTorches: true }); c.fillStyle = '#120c08'; c.fillRect(214, 0, 60, 30); c.globalCompositeOperation = 'lighter'; const j = c.createLinearGradient(0, 0, 0, 160); j.addColorStop(0, 'rgba(255,245,210,.7)'); j.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = j; c.beginPath(); c.moveTo(214, 0); c.lineTo(274, 0); c.lineTo(300, 170); c.lineTo(170, 170); c.fill(); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#8a6440'; c.lineWidth = 4; c.beginPath(); c.moveTo(232, 0); c.lineTo(232, 230); c.moveTo(258, 0); c.lineTo(258, 230); c.stroke(); for (let y = 14; y < 230; y += 22) { c.beginPath(); c.moveTo(232, y); c.lineTo(258, y); c.stroke() }
    explorateur(c, 196, 222, 1, 'bras'); eau(c, 86, t); c.fillStyle = 'rgba(230,245,255,.85)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(170 + hash(i) * 50, 150 + hash(i * 3) * 4, 2 + hash(i * 7) * 3, 0, 7); c.fill() }
  } else if (k === 'survie-eau') {   // la trappe : il se hisse dehors, l'eau monte dessous
    decor(c, false); eau(c, 120, t); c.fillStyle = 'rgba(230,245,255,.8)'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(hash(i) * MW, 116 + hash(i * 3) * 8, 2 + hash(i * 7) * 4, 0, 7); c.fill() }
    c.fillStyle = '#120c08'; c.fillRect(110, 0, 80, 22); c.fillStyle = '#fffbe8'; c.fillRect(116, 0, 68, 18); c.fillStyle = '#7a5a34'; c.save(); c.translate(190, 18); c.rotate(-1.1); c.fillRect(0, -4, 70, 8); c.restore();
    explorateur(c, 150, 104, 1, 'grimpe');
  } else if (k === 'survie-pieux' && v === 1) {   // les pendules : il passe sous les lames qui balancent
    decor(c, true); pendule(c, 60, Math.sin(t * 2) * 0.5, 150); pendule(c, 120, -0.4, 150); pendule(c, 175, 0.5, 160); explorateur(c, 214, SOL, 1.05, 'court');
  } else if (k === 'survie-pieux') {   // la poutre au-dessus de la fosse
    decor(c, true); c.fillStyle = '#0e0905'; c.fillRect(0, 200, 226, 40); pieux(c, 0, 226, 34); c.fillStyle = '#7a5434'; c.fillRect(0, 196, 230, 8); c.fillStyle = '#a07448'; c.fillRect(0, 196, 230, 2);
    explorateur(c, 170, 196, 1, 'court');
  } else if (k === 'survie-brume' && v === 1) {   // à l'air libre : il sort du tombeau, le gaz reste derrière
    dehors(c, false); facade(c, 20, 90, 120, 120); for (let i = 0; i < 8; i++) nuageToxique(c, 70 + hash(i) * 40, 150 + hash(i * 3) * 50, 26 + hash(i * 5) * 20, 0.85);
    explorateur(c, 220, 236, 1.1, 'bras'); poussiere(c, 20, '255,255,230');
  } else if (k === 'survie-brume') {   // ramper sous le nuage
    decor(c, true); for (let i = 0; i < 20; i++) nuageToxique(c, hash(i * 2.1) * 230, 50 + hash(i * 5.3) * 130, 30 + hash(i) * 26, 0.8);
    explorateur(c, 140, SOL - 4, 1.05, 'couche');
  } else if (k === 'survie-feu' && v === 1) {   // le plongeon : il plonge par la porte, une boule de feu derrière
    decor(c, true); flammes(c, 0, 200, 100, t); explosion(c, 90, 140, 70, 4); c.save(); c.translate(214, SOL - 50); c.rotate(-0.6); explorateur(c, 0, 0, 1.05, 'saute'); c.restore();
  } else if (k === 'survie-feu') {   // pluie de braises
    decor(c, true); flammes(c, 0, 90, 80, t);
    for (let i = 0; i < 10; i++) { const x = 20 + hash(i * 3) * 200, y = 20 + hash(i * 7) * 170; c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(x, y - 30, x, y); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(1, 'rgba(255,170,60,.8)'); c.fillStyle = g; c.fillRect(x - 3, y - 30, 6, 30); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#3a2a20'; c.beginPath(); c.arc(x, y, 5 + hash(i) * 4, 0, 7); c.fill() }
    explorateur(c, 200, SOL, 1.05, 'court');
  } else if (k === 'extreme' && v === 1) {   // au crépuscule : le tombeau s'effondre derrière lui
    dehors(c, true); c.fillStyle = 'rgba(255,200,120,.6)'; c.beginPath(); c.arc(220, 150, 34, 0, 7); c.fill();
    c.fillStyle = '#4a3020'; c.beginPath(); c.moveTo(10, 210); c.lineTo(80, 100); c.lineTo(150, 210); c.fill(); c.fillStyle = 'rgba(200,170,130,.5)'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(50 + hash(i) * 70, 120 + hash(i * 3) * 80, 12 + hash(i * 5) * 12, 0, 7); c.fill() }
    explorateur(c, 222, 222, 1.15, 'bras');
  } else if (k === 'extreme') {   // la constellation des six morts au-dessus de lui
    ciel(c, MW, '#0a1020', '#202848'); poussiere(c, 70, '255,255,255');
    const P = [[60, 60], [120, 40], [190, 55], [240, 95], [200, 140], [110, 120]]; c.strokeStyle = 'rgba(255,214,107,.6)'; c.lineWidth = 1.5; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke();
    C.MORTS.forEach((M, i) => { const [x, y] = P[i]; c.save(); c.beginPath(); c.arc(x, y, 14, 0, 7); c.clip(); embleme(c, M.id, x, y, t); c.restore(); c.strokeStyle = '#ffd66b'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.stroke() });
    c.fillStyle = '#2a2018'; c.fillRect(0, 230, MW, 70); for (let k2 = 0; k2 < 4; k2++) { c.fillStyle = '#3a2c20'; c.fillRect(100 + k2 * 10, 230 - k2 * 10, 100 - k2 * 20, 10) } explorateur(c, 150, 200, 1, 'bras');
  } else if (k === 'mort-eau' && v === 1) {   // seul le chapeau flotte ; la lanterne brille au fond
    decor(c, false); c.fillStyle = 'rgba(15,70,130,.92)'; c.fillRect(0, 70, MW, MW); eau(c, SOL - 70, t); chapeau(c, 150, 68, 1.4, 0.15);
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(130, 250, 0, 130, 250, 60); g.addColorStop(0, 'rgba(255,210,120,.6)'); g.addColorStop(1, 'rgba(255,210,120,0)'); c.fillStyle = g; c.fillRect(70, 190, 120, 110); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#ffd27a'; c.fillRect(126, 244, 8, 10);
  } else if (k === 'mort-eau') {   // une main tendue vers la surface
    decor(c, false); c.fillStyle = 'rgba(15,70,130,.92)'; c.fillRect(0, 60, MW, MW); eau(c, SOL - 60, t);
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(140,200,255,.1)'; c.beginPath(); c.moveTo(80 + i * 50, 60); c.lineTo(100 + i * 50, 60); c.lineTo(60 + i * 60, MW); c.lineTo(30 + i * 60, MW); c.fill() } c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(150, 300); c.rotate(0.1); c.strokeStyle = '#4fd6e3'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -150); c.stroke(); c.strokeStyle = '#e0b48a'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, -150); c.lineTo(0, -175); c.stroke(); c.lineWidth = 4; for (const d of [-7, -2.5, 2.5, 7]) { c.beginPath(); c.moveTo(d * 0.6, -175); c.lineTo(d, -192); c.stroke() } c.restore();
    c.strokeStyle = 'rgba(220,240,255,.8)'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(160 + Math.sin(i) * 6, 100 - i * 6, 2 + i * 0.6, 0, 7); c.stroke() }
  } else if (k === 'mort-pieux' && v === 1) {   // la fosse vue d'en haut
    c.fillStyle = '#5a4230'; c.fillRect(0, 0, MW, MW); c.fillStyle = '#1a120a'; c.fillRect(40, 40, 220, 220); c.strokeStyle = '#8a6a48'; c.lineWidth = 8; c.strokeRect(36, 36, 228, 228);
    for (let y = 60; y < 250; y += 24) for (let x = 60; x < 250; x += 24) { const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 10); g.addColorStop(0, '#f2f4f6'); g.addColorStop(1, '#5a626c'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill() }
    c.fillStyle = '#c9a46a'; c.beginPath(); c.arc(150, 150, 36, 0, 7); c.fill(); c.fillStyle = '#b8925a'; c.beginPath(); c.arc(150, 150, 20, 0, 7); c.fill(); c.fillStyle = '#7a5a34'; c.lineWidth = 4; c.strokeStyle = '#7a5a34'; c.beginPath(); c.arc(150, 150, 21, 0, 7); c.stroke();
    c.fillStyle = '#1a0f08'; for (const [a, b] of [[-10, -8], [12, 4], [-4, 14], [20, -16]]) { c.beginPath(); c.arc(150 + a, 150 + b, 3, 0, 7); c.fill() } c.fillStyle = '#e8ecf0'; c.beginPath(); c.arc(156, 146, 5, 0, 7); c.fill();
  } else if (k === 'mort-pieux') {   // deux murs de lames qui se referment ; le chapeau cloué au centre
    decor(c, false); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, MW, MW);
    for (let y = 40; y < 240; y += 26) { lance(c, -10, y, 130 - hash(y) * 20, y + 2, 1); lance(c, 310, y + 12, 170 + hash(y + 1) * 20, y + 10, 3) }
    lance(c, 150, -10, 150, 150, 0); chapeauTroue(c, 150, 158, 1.6);
  } else if (k === 'mort-brume' && v === 1) {   // la dernière lueur : il ne reste que la lanterne
    decor(c, false); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, MW, MW); c.globalAlpha = 0.35; explorateur(c, 140, SOL - 4, 1.05, 'couche'); c.globalAlpha = 1;
    for (let i = 0; i < 30; i++) nuageToxique(c, hash(i * 2.1) * MW, 30 + hash(i * 5.3) * 220, 34 + hash(i) * 34, 0.7);
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(200, SOL - 10, 0, 200, SOL - 10, 50); g.addColorStop(0, 'rgba(255,210,120,.55)'); g.addColorStop(1, 'rgba(255,210,120,0)'); c.fillStyle = g; c.fillRect(150, SOL - 60, 100, 100); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#ffd27a'; c.fillRect(196, SOL - 14, 8, 10);
  } else if (k === 'mort-brume') {   // assis contre le mur, un squelette coiffé du chapeau
    decor(c, false); c.fillStyle = '#ece4cf'; os(c, 150, SOL - 10, 50, 0.1); os(c, 176, SOL - 6, 44, -0.2); c.strokeStyle = '#ece4cf'; c.lineWidth = 4; c.beginPath(); c.moveTo(140, SOL - 20); c.lineTo(136, 170); c.stroke(); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(138, 180 + i * 10, 16 - i * 2, 5, 0, Math.PI * 0.1, Math.PI * 0.9); c.stroke() }
    crane(c, 134, 150, 1.1, -0.3); chapeau(c, 132, 136, 1, -0.3); c.fillStyle = '#c0392b'; c.fillRect(122, 162, 20, 4);
    for (let i = 0; i < 24; i++) nuageToxique(c, hash(i * 2.1) * MW, 30 + hash(i * 5.3) * 200, 30 + hash(i) * 30, 0.6);
  } else if (k === 'mort-feu' && v === 1) {   // l'ombre gravée sur le mur
    decor(c, false); c.fillStyle = 'rgba(30,15,8,.5)'; c.fillRect(0, 0, MW, MW); const g = c.createRadialGradient(150, 160, 20, 150, 160, 120); g.addColorStop(0, 'rgba(255,170,80,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, MW, MW);
    c.save(); c.filter = 'brightness(0)'; c.globalAlpha = 0.8; explorateur(c, 150, SOL - 8, 1.25, 'bras'); c.restore(); chapeau(c, 196, SOL - 3, 1.1, 0.4); c.fillStyle = 'rgba(20,10,5,.5)'; c.beginPath(); c.ellipse(196, SOL - 6, 18, 6, 0, 0, 7); c.fill();
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 20; i++) { c.fillStyle = `rgba(255,${120 + hash(i) * 100 | 0},40,.8)`; c.fillRect(hash(i * 3) * MW, 120 + hash(i * 5) * 120, 2, 2) } c.globalCompositeOperation = 'source-over';
  } else if (k === 'mort-feu') {   // la lanterne fondue dans les braises
    c.fillStyle = '#120806'; c.fillRect(0, 0, MW, MW); c.fillStyle = '#2a1a12'; c.fillRect(0, 200, MW, 100);
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const x = 40 + hash(i) * 220, y = 210 + hash(i * 3) * 70; c.fillStyle = `rgba(255,${80 + hash(i * 7) * 120 | 0},20,${0.4 + hash(i * 9) * 0.6})`; c.beginPath(); c.arc(x, y, 2 + hash(i * 5) * 4, 0, 7); c.fill() } for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,170,60,.7)'; c.fillRect(100 + hash(i * 11) * 100, 30 + hash(i * 13) * 170, 2, 2) } c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#5a4a3a'; c.beginPath(); c.moveTo(130, 230); c.quadraticCurveTo(150, 150, 170, 230); c.fill(); c.fillStyle = '#3a2e24'; c.beginPath(); c.ellipse(150, 232, 34, 8, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,200,100,.6)'; c.beginPath(); c.ellipse(150, 205, 9, 14, 0, 0, 7); c.fill();
    chapeau(c, 205, 238, 1.1, 0.3); c.fillStyle = 'rgba(20,10,5,.6)'; c.beginPath(); c.ellipse(205, 234, 16, 6, 0, 0, 7); c.fill();
  } else if (k === 'impitoyable' && v === 1) {   // la porte scellée, un crâne gravé, les six morts autour
    c.fillStyle = '#1a120c'; c.fillRect(0, 0, MW, MW); c.fillStyle = '#5a4a3c'; c.fillRect(40, 20, 220, 260); c.fillStyle = '#4a3c30'; c.fillRect(148, 20, 4, 260);
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(40 + hash(i) * 220, 20); c.lineTo(40 + hash(i * 3) * 220, 140); c.lineTo(40 + hash(i * 5) * 220, 280); c.stroke() }
    crane(c, 150, 140, 3.2); C.MORTS.forEach((M, i) => { const a = -Math.PI / 2 + i * Math.PI / 3, x = 150 + Math.cos(a) * 92, y = 140 + Math.sin(a) * 92; c.save(); c.beginPath(); c.arc(x, y, 18, 0, 7); c.clip(); embleme(c, M.id, x, y, t); c.restore(); c.strokeStyle = '#ffd66b'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 18, 0, 7); c.stroke() });
    c.fillStyle = '#2a1d14'; c.fillRect(0, 280, MW, 20); chapeauTroue(c, 150, 282, 1.2);
  } else if (k === 'impitoyable') {   // les tombes coiffées de chapeaux
    ciel(c, MW, '#0e0a14', '#2a1e2a'); c.fillStyle = 'rgba(220,220,255,.15)'; c.beginPath(); c.arc(230, 60, 26, 0, 7); c.fill(); c.fillStyle = '#2a2018'; c.fillRect(0, 230, MW, 70);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = 30 + i * 60 + (r % 2) * 30, y = 150 + r * 50, s = 0.7 + r * 0.25; c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#6a625a'; c.beginPath(); c.moveTo(-14, 24); c.lineTo(-14, -6); c.arc(0, -6, 14, Math.PI, 0); c.lineTo(14, 24); c.fill(); c.restore(); chapeau(c, x, y - 18 * s - 4, s, (hash(r * 5 + i) - 0.5) * 0.4) }
  }
  vignette(c, 0.5); c.restore();
}

function tombes(c, y0, n, seed, s0, col) {   // une rangée de pierres tombales de formes variées
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * MW / n + (hash(i * 3 + seed) - 0.5) * 18, s = s0 * (0.85 + hash(i + seed) * 0.3), y = y0 + (hash(i * 7 + seed) - 0.5) * 8, f = Math.floor(hash(i * 11 + seed) * 4), a = (hash(i * 13 + seed) - 0.5) * 0.25;
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = col; c.beginPath();
    if (f === 0) { c.moveTo(-12, 0); c.lineTo(-12, -22); c.arc(0, -22, 12, Math.PI, 0); c.lineTo(12, 0) } else if (f === 1) { c.rect(-11, -34, 22, 34) } else if (f === 2) { c.moveTo(-7, 0); c.lineTo(-5, -40); c.lineTo(0, -48); c.lineTo(5, -40); c.lineTo(7, 0) } else { c.rect(-3, -40, 6, 40); c.rect(-12, -32, 24, 6) }
    c.fill(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(-10, -30, 3, 28); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-5, -22, 10, 2); c.fillRect(-4, -16, 8, 2); c.restore() }
}
function autelSacrificiel(c, x, y, s, t, rouge) {   // l'autel : marches, dalle, rigole, chaînes, bougies, les six morts gravées
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#3a2e26'; c.fillRect(-90, -10, 180, 14); c.fillStyle = '#4a3c32'; c.fillRect(-74, -24, 148, 14); c.fillStyle = '#5a4a3e'; c.fillRect(-58, -38, 116, 14);
  c.fillStyle = '#6a584a'; c.fillRect(-52, -78, 104, 40); c.fillStyle = '#7e6a5a'; c.fillRect(-60, -88, 120, 12); c.fillStyle = '#9a8470'; c.fillRect(-60, -88, 120, 3);
  c.fillStyle = 'rgba(120,10,8,.85)'; c.beginPath(); c.moveTo(-30, -88); c.quadraticCurveTo(0, -94, 30, -88); c.lineTo(24, -84); c.lineTo(8, -84); c.lineTo(4, -60); c.lineTo(0, -84); c.lineTo(-24, -84); c.fill();
  C.MORTS.forEach((M, k) => { const mx = -40 + k * 16, my = -58; c.save(); c.beginPath(); c.arc(mx, my, 6.5, 0, 7); c.clip(); embleme(c, M.id, mx, my, t); c.restore(); c.strokeStyle = '#ffd66b'; c.lineWidth = 1; c.beginPath(); c.arc(mx, my, 6.5, 0, 7); c.stroke() });
  c.strokeStyle = '#3a3a3e'; c.lineWidth = 2.5; for (const sx of [-1, 1]) { c.beginPath(); for (let k = 0; k < 7; k++) { c.ellipse(sx * (56 + k * 3), -80 + k * 9, 3, 4.5, 0.3 * sx, 0, 7) } c.stroke() }
  for (const [bx, h] of [[-48, 16], [-38, 10], [40, 14], [50, 9]]) { c.fillStyle = '#e8dcc0'; c.fillRect(bx - 2.5, -88 - h, 5, h); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(bx, -94 - h, 0, bx, -94 - h, 22); g.addColorStop(0, 'rgba(255,190,90,.8)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.fillRect(bx - 22, -116 - h, 44, 44); c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(bx, -93 - h, 2.2, 4.5, 0, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over' }
  chapeauTroue(c, 0, -92, 0.9);
  c.restore();
}
function versionsSuite(c, k, v, t) {
  if (k === 'survie-pieux' && v === 3) {   // le mur à pointes qui avance derrière lui
    decor(c, true); c.fillStyle = '#3a3e44'; c.fillRect(0, 50, 120, SOL - 50); for (let y = 60; y < SOL; y += 22) for (let x = 10; x < 120; x += 28) { c.fillStyle = '#6a7078'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill() }
    for (let y = 58; y < SOL - 4; y += 18) { c.fillStyle = '#cfd5dc'; c.beginPath(); c.moveTo(120, y - 6); c.lineTo(152, y); c.lineTo(120, y + 6); c.fill(); c.fillStyle = '#8a929c'; c.beginPath(); c.moveTo(120, y); c.lineTo(152, y); c.lineTo(120, y + 6); c.fill() }
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; for (let y = 80; y < 220; y += 34) { c.beginPath(); c.moveTo(160, y); c.lineTo(190, y); c.stroke() } explorateur(c, 214, SOL, 1.05, 'court');
  } else if (k === 'survie-pieux') {   // la dalle cède sur une fosse à pieux
    decor(c, true); c.fillStyle = '#0c0805'; c.fillRect(0, SOL - 2, 200, MW); pieux(c, 0, 200, 30); c.save(); c.translate(0, 64); pieux(c, 0, 200, 40); c.restore();
    for (const [x, y, a] of [[40, 250, 0.5], [110, 262, -0.4], [160, 244, 0.25]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#6b4c30'; c.fillRect(-24, -6, 48, 12); c.fillStyle = '#8a6844'; c.fillRect(-24, -6, 48, 3); c.restore() }
    for (let i = 0; i < 9; i++) flechePlantee(c, 20 + hash(i * 3.3) * 190, 70 + hash(i * 5.1) * 110, Math.PI + (hash(i * 7.7) - 0.5) * 0.6, 36);
    explorateur(c, 216, SOL - 30, 1.05, 'saute');
  } else if (k === 'survie-brume' && v === 3) {   // le foulard sur la bouche, tout près de nous
    decor(c, true); for (let i = 0; i < 16; i++) nuageToxique(c, hash(i * 2.1) * 170, 60 + hash(i * 5.3) * 170, 30 + hash(i) * 30, 0.85);
    explorateur(c, 190, SOL + 40, 1.7, 'court'); c.fillStyle = '#c0392b'; c.fillRect(186, SOL + 40 - 140, 26, 12); c.fillStyle = '#9a2a20'; c.fillRect(186, SOL + 40 - 132, 26, 3);
  } else if (k === 'survie-brume') {   // il se hisse par un soupirail
    decor(c, false); c.fillStyle = '#120c08'; c.fillRect(196, 70, 70, 46); c.fillStyle = '#fffbe8'; c.fillRect(202, 76, 58, 34); c.strokeStyle = '#4a3a2a'; c.lineWidth = 3; for (let x = 214; x < 260; x += 14) { c.beginPath(); c.moveTo(x, 76); c.lineTo(x, 110); c.stroke() }
    for (let i = 0; i < 24; i++) nuageToxique(c, hash(i * 2.1) * MW, 120 + hash(i * 5.3) * 120, 30 + hash(i) * 30, 0.8);
    explorateur(c, 226, 196, 1, 'grimpe');
  } else if (k === 'survie-feu' && v === 3) {   // le pont de corde au-dessus d'un gouffre en feu
    c.fillStyle = '#140806'; c.fillRect(0, 0, MW, MW); const g = c.createLinearGradient(0, 300, 0, 120); g.addColorStop(0, 'rgba(255,120,30,.9)'); g.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = g; c.fillRect(0, 120, MW, 180); flammes(c, 0, MW, 80, t); c.save(); c.translate(0, 64); flammes(c, 0, MW, 60, t + 1); c.restore();
    c.fillStyle = '#3a2618'; c.fillRect(0, 150, 40, 150); c.fillRect(260, 150, 40, 150); c.fillStyle = '#fffbe8'; c.fillRect(266, 70, 30, 80);
    c.strokeStyle = '#a07a48'; c.lineWidth = 3; for (const dy of [0, -26]) { c.beginPath(); c.moveTo(40, 150 + dy); c.quadraticCurveTo(150, 190 + dy, 260, 150 + dy); c.stroke() }
    for (let x = 50; x < 255; x += 14) { const y = 150 + 40 * (1 - ((x - 150) / 110) ** 2) * 0.5; c.fillStyle = x < 110 ? '#3a2010' : '#7a5434'; c.fillRect(x, y + 14, 10, 4) }
    flammes(c, 40, 110, 50, t); explorateur(c, 212, 166, 1, 'court');
  } else if (k === 'survie-feu') {   // la glissade : il dévale la dune, le tombeau explose derrière
    dehors(c, true); facade(c, 20, 70, 110, 110); explosion(c, 75, 110, 60, 7); explosion(c, 40, 70, 30, 8);
    c.save(); c.translate(210, 220); c.rotate(0.35); explorateur(c, 0, 0, 1.05, 'saute'); c.restore(); c.fillStyle = 'rgba(232,200,138,.7)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(170 + hash(i) * 30, 228 + hash(i * 3) * 20, 3 + hash(i * 5) * 4, 0, 7); c.fill() }
  } else if (k === 'extreme' && v === 3) {   // le trophée brandi dans la lumière
    decor(c, true); explorateur(c, 150, SOL, 1.15, 'bras');
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(150, 112, 0, 150, 112, 70); g.addColorStop(0, 'rgba(200,240,255,.9)'); g.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = g; c.fillRect(80, 40, 140, 140); c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(220,245,255,.95)'; c.beginPath(); c.arc(150, 112, 13, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(160, 124); c.lineTo(140, 124); c.closePath(); c.fill(); c.fillStyle = 'rgba(20,60,90,.8)'; c.beginPath(); c.arc(145, 113, 3, 0, 7); c.arc(155, 113, 3, 0, 7); c.fill(); poussiere(c, 40);
  } else if (k === 'extreme') {   // le carnet d'expédition, six tampons
    c.fillStyle = '#5a3a22'; c.fillRect(0, 0, MW, MW); for (let y = 0; y < MW; y += 6) { c.fillStyle = `rgba(0,0,0,${0.05 + hash(y) * 0.08})`; c.fillRect(0, y, MW, 3) }
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(36, 46, 236, 200); c.fillStyle = '#efe2c4'; c.fillRect(30, 40, 116, 200); c.fillRect(154, 40, 116, 200); c.fillStyle = '#d8c8a4'; c.fillRect(146, 40, 8, 200);
    c.strokeStyle = 'rgba(80,60,40,.25)'; c.lineWidth = 1; for (let y = 60; y < 230; y += 12) { c.beginPath(); c.moveTo(38, y); c.lineTo(138, y); c.moveTo(162, y); c.lineTo(262, y); c.stroke() }
    C.MORTS.forEach((M, i) => { const x = (i < 3 ? 60 : 184) + (i % 3) * 32 - (i < 3 ? 0 : 0), y = 90 + (i % 3) * 52 - (i % 3) * 20 + (i % 2) * 6; c.save(); c.translate(x + 10, y + 20); c.rotate((hash(i) - 0.5) * 0.5); c.beginPath(); c.arc(0, 0, 14, 0, 7); c.clip(); embleme(c, M.id, 0, 0, t); c.restore(); c.strokeStyle = 'rgba(140,30,20,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(x + 10, y + 20, 15, 0, 7); c.stroke() });
    chapeau(c, 236, 252, 1.6, 0.2); c.fillStyle = '#c9a46a'; c.beginPath(); c.arc(66, 262, 18, 0, 7); c.fill(); c.fillStyle = '#efe2c4'; c.beginPath(); c.arc(66, 262, 14, 0, 7); c.fill(); c.strokeStyle = '#c0392b'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(66, 262); c.lineTo(74, 252); c.stroke();
  } else if (k === 'mort-pieux' && v === 3) {   // la herse tombée ; derrière, le chapeau
    decor(c, false); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, MW, MW); chapeauTroue(c, 150, SOL - 6, 1.4);
    for (let x = 40; x <= 260; x += 22) { c.fillStyle = '#3a3e44'; c.fillRect(x - 4, 0, 8, SOL - 10); c.fillStyle = '#cfd5dc'; c.beginPath(); c.moveTo(x - 6, SOL - 12); c.lineTo(x, SOL + 4); c.lineTo(x + 6, SOL - 12); c.fill() } for (const y of [40, 110, 180]) { c.fillStyle = '#4a4e54'; c.fillRect(30, y, 240, 8) }
    c.fillStyle = 'rgba(200,180,150,.35)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(30 + hash(i) * 240, SOL - 4, 6 + hash(i * 3) * 10, 0, 7); c.fill() }
  } else if (k === 'mort-pieux') {   // le plafond hérissé est descendu ; seul le bord du chapeau dépasse
    decor(c, false); c.fillStyle = '#2a2420'; c.fillRect(0, 0, MW, 170); for (let x = 0; x < MW; x += 16) { c.fillStyle = '#cfd5dc'; c.beginPath(); c.moveTo(x, 170); c.lineTo(x + 8, 222); c.lineTo(x + 16, 170); c.fill(); c.fillStyle = '#8a929c'; c.beginPath(); c.moveTo(x + 8, 170); c.lineTo(x + 8, 222); c.lineTo(x + 16, 170); c.fill() }
    c.fillStyle = '#c9a46a'; c.beginPath(); c.ellipse(170, SOL - 3, 22, 4, 0, 0, 7); c.fill(); c.fillStyle = '#1a0f08'; c.beginPath(); c.arc(162, SOL - 3, 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 172); c.lineTo(MW, 172); c.stroke();
  } else if (k === 'impitoyable' && v === 3) {   // un cimetière dense, l'autel au centre
    ciel(c, MW, '#141018', '#2e2228'); tombes(c, 96, 11, 1, 0.75, '#3e3a3a'); tombes(c, 130, 9, 2, 0.95, '#4e4846'); tombes(c, 176, 8, 3, 1.15, '#5e5652'); tombes(c, 236, 6, 4, 1.4, '#6e6460'); tombes(c, 300, 5, 5, 1.7, '#7a706a');
    c.fillStyle = 'rgba(170,160,170,.18)'; for (const y of [110, 150, 200]) { c.beginPath(); c.ellipse(150, y, 190, 12, 0, 0, 7); c.fill() }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(150, 210, 110, 40, 0, 0, 7); c.fill(); autelSacrificiel(c, 150, 214, 1.25, t);
  } else if (k === 'impitoyable') {   // sous la lune rouge, corbeaux sur les tombes
    ciel(c, MW, '#1a0606', '#3a1210'); c.fillStyle = 'rgba(200,40,30,.85)'; c.beginPath(); c.arc(150, 70, 36, 0, 7); c.fill(); c.fillStyle = 'rgba(255,120,90,.25)'; c.beginPath(); c.arc(150, 70, 52, 0, 7); c.fill();
    tombes(c, 120, 10, 6, 0.8, '#2a1c1c'); tombes(c, 160, 9, 7, 1, '#3a2626'); tombes(c, 214, 7, 8, 1.25, '#4a3030'); tombes(c, 290, 5, 9, 1.6, '#5a3a38');
    for (const [x, y] of [[40, 108], [246, 146], [96, 150]]) { c.fillStyle = '#0a0606'; c.beginPath(); c.ellipse(x, y - 8, 6, 4, 0, 0, 7); c.arc(x + 5, y - 12, 3, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 7, y - 12); c.lineTo(x + 12, y - 11); c.lineTo(x + 7, y - 10); c.fill() }
    autelSacrificiel(c, 150, 220, 1.2, t);
  }
}

// ---------- Flèches plantées, Survivant de l'extrême, Empalé, Dur à cuire ----------
function flechePlantee(c, x, y, a, L = 46) {   // une flèche fichée dans le décor, empennage visible
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(2, 2, L, 2.5);
  c.fillStyle = '#8a6440'; c.fillRect(0, -1.2, L, 2.4); c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(L - 12, 0); c.lineTo(L + 2, -6); c.lineTo(L - 2, 0); c.lineTo(L + 2, 6); c.fill(); c.fillStyle = '#efe2c4'; c.beginPath(); c.moveTo(L - 4, 0); c.lineTo(L + 6, -5); c.lineTo(L + 4, 0); c.lineTo(L + 6, 5); c.fill();
  c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(0, 0, 2.5, 0, 7); c.fill(); c.restore();
}
function salleTrophees(c, t) {   // la salle des trophées : reliques sur les étagères, au centre une statue d'explorateur
  decor(c, false, { sansTorches: true }); c.fillStyle = 'rgba(30,18,8,.35)'; c.fillRect(0, 0, MW, MW);
  for (const x of [40, 260]) { c.fillStyle = '#7a1a10'; c.fillRect(x - 16, 70, 32, 110); c.fillStyle = '#e0b040'; c.fillRect(x - 16, 70, 32, 4); c.beginPath(); c.moveTo(x - 16, 180); c.lineTo(x, 194); c.lineTo(x + 16, 180); c.fill(); c.fillStyle = '#7a1a10'; c.beginPath(); c.moveTo(x - 14, 178); c.lineTo(x, 190); c.lineTo(x + 14, 178); c.fill(); c.save(); c.beginPath(); c.arc(x, 120, 11, 0, 7); c.clip(); embleme(c, C.MORTS[x < 150 ? 0 : 5].id, x, 120, t); c.restore() }
  for (const y of [96, 170]) { c.fillStyle = '#5a3a22'; c.fillRect(66, y, 168, 6); c.fillStyle = '#7a5434'; c.fillRect(66, y, 168, 2); }
  // petites reliques sur les étagères
  const mini = (x, y, fn) => { c.save(); c.translate(x, y); fn(); c.restore() };
  mini(84, 96, () => { c.fillStyle = '#e8951c'; c.beginPath(); c.ellipse(0, -10, 7, 9, 0, 0, 7); c.fill() });
  mini(112, 96, () => { crane(c, 0, -10, 0.6) });
  mini(188, 96, () => { c.fillStyle = '#2a7a50'; c.beginPath(); c.ellipse(0, -11, 7, 10, 0, 0, 7); c.fill(); c.fillStyle = '#efe8dc'; c.fillRect(-4, -13, 3, 2); c.fillRect(1, -13, 3, 2) });
  mini(216, 96, () => { c.fillStyle = '#3a2c26'; c.beginPath(); c.ellipse(0, -7, 11, 7, 0, 0, 7); c.fill() });
  for (let k = 0; k < 5; k++) mini(84 + k * 34, 170, () => { const m = MATIERES[k * 2]; c.fillStyle = TEINTES[m][0]; c.fillRect(-4, -22, 8, 22); c.fillStyle = TEINTES[m][1]; c.fillRect(-4, -22, 8, 2); c.fillRect(-6, -24, 12, 3) });
  for (const x of [84, 216]) for (const y of [70, 146]) { c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, 30); g.addColorStop(0, 'rgba(255,210,140,.25)'); g.addColorStop(1, 'rgba(255,210,140,0)'); c.fillStyle = g; c.fillRect(x - 30, y - 30, 60, 60); c.globalCompositeOperation = 'source-over' }
  // la statue : un explorateur de bronze sur son socle, sous un projecteur
  c.globalCompositeOperation = 'lighter'; const p = c.createLinearGradient(0, 0, 0, 260); p.addColorStop(0, 'rgba(255,230,180,.35)'); p.addColorStop(1, 'rgba(255,230,180,0)'); c.fillStyle = p; c.beginPath(); c.moveTo(130, 0); c.lineTo(170, 0); c.lineTo(214, 262); c.lineTo(86, 262); c.fill(); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#4a3a2c'; c.fillRect(112, 228, 76, 40); c.fillStyle = '#6a5440'; c.fillRect(106, 222, 88, 10); c.fillStyle = '#c9a046'; c.fillRect(132, 240, 36, 12); c.fillStyle = '#5a3a10'; c.fillRect(136, 244, 28, 2); c.fillRect(140, 248, 20, 2);
  c.save(); c.filter = 'grayscale(1) sepia(1) saturate(1.6) brightness(.85) contrast(1.2)'; explorateur(c, 150, 222, 1.25, 'bras'); c.restore();
  c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,230,160,.25)'; c.fillRect(138, 120, 4, 90); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#7a1a10'; c.fillRect(60, 268, 180, 32); c.fillStyle = '#c9a046'; c.fillRect(60, 268, 180, 3);   // tapis
  poussiere(c, 40);
}
function empale(c, t) {   // ruines intérieures : flèches, lames et lances plantées partout ; le chapeau au centre
  decor(c, false); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, MW, MW);
  c.fillStyle = '#1a120c'; c.beginPath(); c.moveTo(160, 0); c.lineTo(230, 0); c.lineTo(214, 30); c.lineTo(190, 22); c.lineTo(176, 40); c.fill();   // voûte crevée
  colonne(c, 40, SOL, 24, 120, true); c.save(); c.translate(236, SOL - 8); c.rotate(-0.25); c.fillStyle = '#8a7258'; c.fillRect(-46, -10, 92, 20); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-46, 4, 92, 6); c.restore();
  for (let k = 0; k < 16; k++) { c.fillStyle = hash(k) > 0.5 ? '#7a6048' : '#5a4430'; const x = hash(k * 3) * MW, y = SOL - 6 + hash(k * 5) * 50, w = 8 + hash(k * 7) * 22; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - 5); c.lineTo(x + w * 0.8, y + 7); c.lineTo(x - 3, y + 6); c.fill() }   // gravats
  // flèches fichées dans les murs et le plafond
  for (let k = 0; k < 16; k++) { const x = 10 + hash(k * 2.7) * 280, y = 20 + hash(k * 4.1) * 190, a = (hash(k * 6.3) - 0.5) * 2.4 + (x > 150 ? Math.PI : 0); flechePlantee(c, x, y, a, 34 + hash(k) * 16) }
  // armes plantées dans le sol dans tous les sens
  const armes = [[30, 262, -0.6, 70, 1], [70, 280, 0.5, 80, 0], [104, 246, -0.25, 60, 3], [196, 250, 0.4, 70, 2], [232, 282, -0.5, 80, 1], [270, 256, 0.65, 60, 3], [12, 240, 0.2, 50, 0], [286, 290, -0.3, 60, 2], [130, 292, 0.8, 60, 1], [176, 296, -0.75, 60, 0]];
  for (const [x, y, a, L, k] of armes) { lance(c, x - Math.sin(a) * L, y - Math.cos(a) * L, x, y, k); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y, 7, 2.5, 0, 0, 7); c.fill() }
  lance(c, -20, 120, 60, 150, 1); lance(c, 320, 80, 250, 120, 3); lance(c, 260, -20, 220, 60, 0);   // lames fichées dans les murs
  // le chapeau, transpercé et planté au centre
  lance(c, 152, 90, 150, 270, 0); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(150, 270, 9, 3, 0, 0, 7); c.fill(); chapeauTroue(c, 151, 176, 2);
  flechePlantee(c, 118, 168, -0.2, 30); flechePlantee(c, 186, 172, Math.PI + 0.25, 30);
  poussiere(c, 40, '255,210,160');
}
function dureACuire(c, v, t) {
  c.save();
  if (v === 0) {   // le couloir en feu, en perspective : il court vers nous
    c.fillStyle = '#1a0e08'; c.fillRect(0, 0, MW, MW); const vx = 150, vy = 120;
    c.fillStyle = '#3a2618'; c.beginPath(); c.moveTo(0, 0); c.lineTo(vx - 30, vy - 24); c.lineTo(vx - 30, vy + 24); c.lineTo(0, MW); c.fill(); c.beginPath(); c.moveTo(MW, 0); c.lineTo(vx + 30, vy - 24); c.lineTo(vx + 30, vy + 24); c.lineTo(MW, MW); c.fill();
    c.fillStyle = '#5a4028'; c.beginPath(); c.moveTo(0, MW); c.lineTo(vx - 30, vy + 24); c.lineTo(vx + 30, vy + 24); c.lineTo(MW, MW); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; for (let k = 1; k < 6; k++) { const f2 = k / 6; c.strokeRect(vx - 30 - (150 - 30) * f2 * f2, vy - 24 - (vy - 24) * f2 * f2, 60 + 240 * f2 * f2, 48 + (MW - 48) * f2 * f2) }
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(vx, vy, 0, vx, vy, 170); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.25, 'rgba(255,170,50,.9)'); g.addColorStop(0.6, 'rgba(255,80,20,.5)'); g.addColorStop(1, 'rgba(255,40,10,0)'); c.fillStyle = g; c.fillRect(0, 0, MW, MW);
    for (let k = 0; k < 18; k++) { const a = hash(k * 3) * 6.283, d = 40 + hash(k * 7) * 110, x = vx + Math.cos(a) * d, y = vy + Math.sin(a) * d * 0.7; c.fillStyle = `rgba(255,${150 + hash(k) * 90 | 0},60,.5)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 20); c.lineTo(x + Math.cos(a + 0.3) * 14, y + Math.sin(a + 0.3) * 10); c.fill() } c.globalCompositeOperation = 'source-over';
    explorateurFace(c, 150, 290, 1.6, 0.6);
  } else if (v === 1) {   // soufflé dehors : la boule de feu le projette hors du tombeau
    dehors(c, false); facade(c, 10, 80, 150, 140); explosion(c, 85, 170, 66, 9); explosion(c, 120, 130, 40, 10);
    c.save(); c.translate(218, 170); c.rotate(-0.5); explorateur(c, 0, 0, 1.05, 'saute'); c.restore(); chapeau(c, 262, 112, 1, 0.8); c.strokeStyle = 'rgba(120,110,100,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(262, 104); c.quadraticCurveTo(250, 80, 266, 60); c.stroke();
  } else if (v === 2) {   // le saut du brasier
    decor(c, true); c.fillStyle = '#100604'; c.fillRect(60, SOL - 2, 140, MW); flammes(c, 60, 200, 120, t); c.save(); c.translate(0, 40); flammes(c, 60, 200, 90, t + 1); c.restore();
    c.save(); c.filter = 'brightness(.35)'; explorateur(c, 140, 150, 1.1, 'saute'); c.restore();   // à contre-jour au-dessus des flammes
  } else if (v === 3) {   // la statue en feu bascule derrière lui
    decor(c, true); c.save(); c.translate(70, SOL); c.rotate(0.38); c.fillStyle = '#7a6a58'; c.fillRect(-18, -150, 36, 150); c.beginPath(); c.arc(0, -162, 18, 0, 7); c.fill(); c.fillRect(-34, -128, 68, 14); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(6, -150, 12, 150); c.restore();
    flammes(c, 20, 170, 110, t); explosion(c, 120, 90, 26, 11); c.fillStyle = '#5a4a3a'; for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(150 + hash(k) * 50, 140 + hash(k * 3) * 80, 3 + hash(k * 5) * 4, 0, 7); c.fill() }
    explorateur(c, 212, SOL, 1.05, 'court');
  } else {   // sorti de la fumée, le chapeau qui fume
    dehors(c, true); facade(c, 0, 90, 120, 130); for (let k = 0; k < 16; k++) { c.fillStyle = `rgba(${20 + hash(k) * 30 | 0},${18 + hash(k) * 20 | 0},16,${0.6 + hash(k * 3) * 0.3})`; c.beginPath(); c.arc(40 + hash(k * 5) * 140, 60 + hash(k * 7) * 150, 22 + hash(k * 9) * 26, 0, 7); c.fill() }
    explorateur(c, 214, 232, 1.15, 'court'); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(210, 160, 8, 0, 7); c.fill();
    c.strokeStyle = 'rgba(90,80,70,.6)'; c.lineWidth = 3; for (const dx of [-6, 4]) { c.beginPath(); c.moveTo(214 + dx, 128); c.bezierCurveTo(204 + dx, 110, 224 + dx, 96, 210 + dx, 76); c.stroke() }
  }
  vignette(c, 0.5); c.restore();
}

// ---------- Couronnement : Vie et Trépas, Maître du tombeau ----------
function tasDOr(c, x, y, w, h, s) {   // un tas de pièces d'or
  const g = c.createRadialGradient(x - w * 0.2, y - h * 0.6, 2, x, y - h * 0.3, w); g.addColorStop(0, '#fff0a0'); g.addColorStop(0.5, '#e0a820'); g.addColorStop(1, '#8a5a08'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.5, y - h * 1.2, x, y - h); c.quadraticCurveTo(x + w * 0.5, y - h * 1.2, x + w, y); c.closePath(); c.fill();
  for (let k = 0; k < w * 1.2; k++) { const px = x - w * 0.9 + hash(k * 3.1 + s) * w * 1.8, py = y - hash(k * 5.3 + s) * h * 0.9; if (Math.abs(px - x) / w + (y - py) / h > 1.1) continue; c.fillStyle = hash(k + s) > 0.5 ? '#ffe68a' : '#b8820e'; c.beginPath(); c.ellipse(px, py, 3, 1.6, 0, 0, 7); c.fill() }
}
function coffre(c, x, y, s) {   // un coffre ouvert qui déborde de bijoux
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#5a3418'; c.fillRect(-26, -20, 52, 22); c.fillStyle = '#c9a046'; c.fillRect(-26, -20, 52, 3); c.fillRect(-26, -1, 52, 3); c.fillRect(-3, -20, 6, 22);
  c.fillStyle = '#4a2a12'; c.beginPath(); c.moveTo(-26, -20); c.lineTo(-22, -44); c.lineTo(22, -44); c.lineTo(26, -20); c.fill(); c.fillStyle = '#c9a046'; c.fillRect(-22, -44, 44, 3);
  tasDOr(c, 0, -18, 24, 12, 7); for (const [px, py, col] of [[-12, -24, '#c0392b'], [8, -26, '#1f6fbf'], [16, -20, '#2a9a60'], [-4, -30, '#efe8dc']]) { c.fillStyle = col; c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(px - 1, py - 2, 1.5, 1.5) }
  c.strokeStyle = '#efe8dc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-24, -18); c.quadraticCurveTo(-30, 0, -20, 6); c.stroke(); for (let k = 0; k < 6; k++) { c.fillStyle = '#efe8dc'; c.beginPath(); c.arc(-24 - Math.sin(k) * 3, -14 + k * 3.5, 1.5, 0, 7); c.fill() }   // un collier de perles qui pend
  c.restore();
}
function explorateurTrone(c, x, y, s) {   // assis de face, couronné ; son chapeau accroché au trône
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
  c.fillStyle = '#4a3020'; c.fillRect(-16, 18, 11, 26); c.fillRect(5, 18, 11, 26); c.fillStyle = '#2a1a10'; c.fillRect(-18, 40, 14, 6); c.fillRect(4, 40, 14, 6);   // tibias et bottes
  c.fillStyle = '#b8925a'; c.fillRect(-17, 6, 13, 16); c.fillRect(4, 6, 13, 16); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(-17, 18, 34, 4);   // cuisses vues de face
  c.fillStyle = '#4fd6e3'; c.beginPath(); c.moveTo(-15, 8); c.lineTo(15, 8); c.lineTo(13, -26); c.lineTo(-13, -26); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(-15, 2, 30, 6);
  c.strokeStyle = '#4fd6e3'; c.lineWidth = 7; c.beginPath(); c.moveTo(-13, -22); c.lineTo(-24, -6); c.lineTo(-28, 2); c.moveTo(13, -22); c.lineTo(24, -6); c.lineTo(28, 2); c.stroke();
  c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(-28, 3, 4, 0, 7); c.arc(28, 3, 4, 0, 7); c.fill();
  c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(-9, -28); c.lineTo(9, -28); c.lineTo(0, -18); c.fill();
  c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(0, -38, 11, 0, 7); c.fill(); c.fillStyle = '#2a1a10'; c.fillRect(-5, -40, 3, 3); c.fillRect(2, -40, 3, 3); c.strokeStyle = '#2a1a10'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-4, -32); c.quadraticCurveTo(0, -29, 4, -32); c.stroke();
  const g = c.createLinearGradient(-13, 0, 13, 0); g.addColorStop(0, '#a07010'); g.addColorStop(0.45, '#ffe68a'); g.addColorStop(1, '#8a5a08'); c.fillStyle = g;   // la couronne
  c.beginPath(); c.moveTo(-13, -46); c.lineTo(-13, -56); c.lineTo(-8, -50); c.lineTo(-4, -60); c.lineTo(0, -51); c.lineTo(4, -60); c.lineTo(8, -50); c.lineTo(13, -56); c.lineTo(13, -46); c.closePath(); c.fill();
  c.fillStyle = '#c0392b'; c.beginPath(); c.arc(0, -49, 2.2, 0, 7); c.fill(); c.fillStyle = '#1f6fbf'; c.beginPath(); c.arc(-8, -48.5, 1.6, 0, 7); c.arc(8, -48.5, 1.6, 0, 7); c.fill();
  c.restore();
}
function maitreTombeau(c, t) {   // la salle du trésor : le trône royal, l'explorateur couronné assis dessus, les dix totems alignés derrière, des trésors partout
  decor(c, false, { sansTorches: true }); c.fillStyle = 'rgba(30,14,4,.3)'; c.fillRect(0, 0, MW, MW);
  for (const x of [20, 280]) torche(c, x, 70);
  // l'étagère des totems, le long du mur du fond
  c.fillStyle = '#3a2416'; c.fillRect(30, 112, 240, 8); c.fillStyle = '#5a3a22'; c.fillRect(30, 112, 240, 2);
  MATIERES.forEach((m, i) => { const x = 44 + i * 23.5, [c1, c2] = TEINTES[m]; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, 90, 0, x, 90, 18); g.addColorStop(0, 'rgba(255,220,150,.25)'); g.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = g; c.fillRect(x - 18, 70, 36, 40); c.globalCompositeOperation = 'source-over';
    const fu = c.createLinearGradient(x - 5, 0, x + 5, 0); fu.addColorStop(0, c2); fu.addColorStop(0.4, c1); fu.addColorStop(1, c1); c.fillStyle = fu; c.fillRect(x - 5, 76, 10, 36); c.fillStyle = c2; c.fillRect(x - 7, 72, 14, 4); c.fillRect(x - 3, 84, 2, 2); c.fillRect(x + 1, 84, 2, 2); c.fillRect(x - 5, 96, 10, 2) });
  // le trône royal sur son estrade
  c.fillStyle = '#4a3a2c'; c.fillRect(70, 244, 160, 12); c.fillStyle = '#5e4a3a'; c.fillRect(84, 232, 132, 14); c.fillStyle = '#7a6250'; c.fillRect(84, 232, 132, 2);
  const or = c.createLinearGradient(90, 0, 210, 0); or.addColorStop(0, '#7a5008'); or.addColorStop(0.35, '#ffe08a'); or.addColorStop(0.65, '#d8a020'); or.addColorStop(1, '#6a4406'); c.fillStyle = or;
  c.beginPath(); c.moveTo(108, 232); c.lineTo(108, 110); c.quadraticCurveTo(108, 92, 122, 90); c.lineTo(132, 74); c.lineTo(150, 60); c.lineTo(168, 74); c.lineTo(178, 90); c.quadraticCurveTo(192, 92, 192, 110); c.lineTo(192, 232); c.closePath(); c.fill();   // le dossier
  c.fillStyle = '#8a1a14'; c.beginPath(); c.moveTo(118, 196); c.lineTo(118, 112); c.quadraticCurveTo(150, 98, 182, 112); c.lineTo(182, 196); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(124, 112, 8, 84);   // velours
  c.fillStyle = '#c0392b'; c.beginPath(); c.arc(150, 76, 5, 0, 7); c.fill(); c.fillStyle = '#1f6fbf'; c.beginPath(); c.arc(124, 96, 4, 0, 7); c.arc(176, 96, 4, 0, 7); c.fill();
  c.fillStyle = or; c.fillRect(92, 176, 26, 14); c.fillRect(182, 176, 26, 14); c.fillRect(96, 190, 8, 44); c.fillRect(196, 190, 8, 44); c.beginPath(); c.arc(98, 182, 9, 0, 7); c.arc(202, 182, 9, 0, 7); c.fill();   // accoudoirs et pieds
  c.fillStyle = '#8a1a14'; c.fillRect(112, 196, 76, 14); c.fillStyle = or; c.fillRect(112, 208, 76, 24);
  chapeau(c, 206, 172, 0.9, 0.5);   // son vieux chapeau, accroché à l'accoudoir
  explorateurTrone(c, 150, 190, 1.2);
  // les trésors partout
  tasDOr(c, 40, 296, 44, 36, 1); tasDOr(c, 262, 296, 46, 40, 2); tasDOr(c, 150, 300, 40, 22, 3); tasDOr(c, 86, 262, 20, 14, 4); tasDOr(c, 218, 262, 22, 16, 5);
  coffre(c, 46, 256, 1.1); coffre(c, 254, 256, 1.1);
  for (const [x, y] of [[20, 238], [282, 232]]) { c.fillStyle = '#d8a020'; c.beginPath(); c.moveTo(x - 8, y - 22); c.quadraticCurveTo(x, y - 6, x + 8, y - 22); c.fill(); c.fillRect(x - 1.5, y - 10, 3, 8); c.fillRect(x - 6, y - 3, 12, 3) }   // coupes
  for (let k = 0; k < 18; k++) { const x = hash(k * 4.1) * MW, y = 270 + hash(k * 6.7) * 28, col = ['#c0392b', '#1f6fbf', '#2a9a60', '#b08aff'][k % 4]; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 3, y); c.lineTo(x, y + 3); c.lineTo(x - 3, y); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x - 1, y - 2, 1.2, 1.2) }   // pierres précieuses
  c.globalCompositeOperation = 'lighter'; const lu = c.createRadialGradient(150, 200, 10, 150, 200, 190); lu.addColorStop(0, 'rgba(255,210,110,.28)'); lu.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = lu; c.fillRect(0, 0, MW, MW);
  for (let i = 0; i < 26; i++) { const x = hash(i * 7.3) * MW, y = 160 + hash(i * 3.9) * 140, r = 2 + hash(i) * 3; c.fillStyle = 'rgba(255,245,200,.8)'; c.fillRect(x - r, y - 0.5, r * 2, 1); c.fillRect(x - 0.5, y - r, 1, r * 2) } c.globalCompositeOperation = 'source-over';
  vignette(c, 0.5);
}
// ---------- Scènes de succès : un explorateur, vu de côté, qui échappe au danger ou y périt ----------
const SOL = 236;
const hash = q => { const v = Math.sin(q) * 43758.5453; return v - Math.floor(v) };
function decor(c, porte, opts = {}) {   // couloir de tombeau : blocs biseautés, frise gravée, torches, dalles en perspective, porte du jour
  const g = c.createLinearGradient(0, 0, 0, SOL); g.addColorStop(0, '#24180f'); g.addColorStop(1, '#4a3320'); c.fillStyle = g; c.fillRect(0, 0, MW, MW);
  for (let y = 0, r = 0; y < SOL; y += 24, r++) for (let x = (r % 2) * -24; x < MW; x += 48) {
    const v = hash(x * 3.1 + y * 7.7) * 0.12; c.fillStyle = `rgba(${150 + v * 300 | 0},${105 + v * 200 | 0},${65 + v * 100 | 0},.16)`; c.fillRect(x + 1, y + 1, 46, 22);
    c.fillStyle = 'rgba(255,220,170,.07)'; c.fillRect(x + 1, y + 1, 46, 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 1, y + 21, 46, 2);
    if (hash(x + y * 13) > 0.86) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 10, y + 3); c.lineTo(x + 18, y + 12); c.lineTo(x + 14, y + 20); c.stroke() }
  }
  // frise gravée (motifs inventés : cercles, zigzags, triangles)
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 40, MW, 26); c.strokeStyle = 'rgba(230,190,120,.35)'; c.lineWidth = 1.5;
  for (let x = 8, k = 0; x < MW; x += 26, k++) { c.beginPath(); if (k % 3 === 0) c.arc(x + 8, 53, 6, 0, 7); else if (k % 3 === 1) { c.moveTo(x, 60); c.lineTo(x + 5, 46); c.lineTo(x + 10, 60); c.lineTo(x + 15, 46) } else { c.moveTo(x + 2, 60); c.lineTo(x + 8, 46); c.lineTo(x + 14, 60); c.closePath() } c.stroke() }
  // dalles du sol en perspective
  const s = c.createLinearGradient(0, SOL, 0, MW); s.addColorStop(0, '#6b4c30'); s.addColorStop(1, '#2e1f14'); c.fillStyle = s; c.fillRect(0, SOL, MW, MW - SOL);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(MW / 2 + k * 26, SOL); c.lineTo(MW / 2 + k * 70, MW); c.stroke() } for (const y of [SOL + 18, SOL + 42]) { c.beginPath(); c.moveTo(0, y); c.lineTo(MW, y); c.stroke() }
  c.fillStyle = '#8a6844'; c.fillRect(0, SOL, MW, 3);
  if (!opts.sansTorches) { torche(c, 34, 110); if (!porte) torche(c, 266, 110) }
  if (porte) {
    c.fillStyle = '#120c08'; c.fillRect(220, 92, 72, SOL - 92);
    const j = c.createLinearGradient(228, 0, 292, 0); j.addColorStop(0, 'rgba(255,246,215,.75)'); j.addColorStop(1, '#fffdf2'); c.fillStyle = j; c.fillRect(228, 100, 64, SOL - 100);
    c.fillStyle = 'rgba(180,200,150,.5)'; c.beginPath(); c.moveTo(228, SOL); c.quadraticCurveTo(260, SOL - 22, 292, SOL - 8); c.lineTo(292, SOL); c.fill();   // dehors : la lumière et un peu de verdure
    c.globalCompositeOperation = 'lighter'; const r = c.createRadialGradient(262, 170, 0, 262, 170, 160); r.addColorStop(0, 'rgba(255,245,210,.5)'); r.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = r; c.fillRect(80, 20, 220, 280);
    c.fillStyle = 'rgba(255,250,230,.12)'; c.beginPath(); c.moveTo(228, 100); c.lineTo(120, SOL + 64); c.lineTo(228 + 70, SOL + 64); c.lineTo(292, SOL); c.fill(); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#b8905c'; c.fillRect(214, 84, 84, 10); c.fillRect(214, 84, 8, SOL - 84); c.fillStyle = '#e0bc86'; c.fillRect(214, 84, 84, 2);
  }
}
function torche(c, x, y) { c.fillStyle = '#3a2a1a'; c.fillRect(x - 3, y, 6, 22); c.fillStyle = '#6a4a2a'; c.fillRect(x - 6, y - 4, 12, 6);
  c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y - 10, 0, x, y - 10, 60); g.addColorStop(0, 'rgba(255,180,80,.55)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.fillRect(x - 60, y - 70, 120, 120);
  c.fillStyle = 'rgba(255,200,90,.95)'; c.beginPath(); c.moveTo(x, y - 24); c.quadraticCurveTo(x + 9, y - 8, x, y - 3); c.quadraticCurveTo(x - 9, y - 8, x, y - 24); c.fill(); c.globalCompositeOperation = 'source-over' }
function vignette(c, k = 0.65) { const g = c.createRadialGradient(MW / 2, MW / 2, MW * 0.3, MW / 2, MW / 2, MW * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, MW, MW) }
function poussiere(c, n, col = '255,230,180') { for (let k = 0; k < n; k++) { c.fillStyle = `rgba(${col},${0.2 + hash(k * 9.1) * 0.5})`; c.fillRect(hash(k * 3.3) * MW, hash(k * 5.7) * SOL, 2, 2) } }
function ombre(c, x, y, w) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + 2, w, 5, 0, 0, 7); c.fill() }
// l'explorateur : chapeau de brousse, chemise turquoise (la couleur du marcheur), sac et lanterne
function explorateur(c, x, y, s, pose) {
  if (pose !== 'couche' && pose !== 'grimpe') ombre(c, x, y, 18 * s);
  c.save(); c.translate(x, y); c.scale(s, s); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 0; c.shadowOffsetX = 1.5; c.shadowOffsetY = 1.5; c.lineCap = 'round'; c.lineJoin = 'round';
  const peau = '#e0b48a', chem = '#4fd6e3', short = '#b8925a', botte = '#4a3020', ch = '#c9a46a';
  if (pose === 'couche') { c.rotate(-Math.PI / 2); c.translate(-8, 4) }
  const jambes = pose === 'grimpe' ? [[-10, -8, -4, -34], [8, -20, 4, -34]] : pose === 'court' ? [[-14, 0, -6, -34], [12, -6, 2, -34]] : pose === 'saute' ? [[-16, -10, -4, -34], [14, -14, 4, -34]] : [[-8, 0, -4, -34], [8, 0, 4, -34]];
  c.strokeStyle = botte; c.lineWidth = 7; for (const [a, b, d, e] of jambes) { c.beginPath(); c.moveTo(d, e); c.lineTo(a, b); c.stroke() }
  c.strokeStyle = short; c.lineWidth = 9; for (const [a, b, d, e] of jambes) { c.beginPath(); c.moveTo(d, e); c.lineTo(d + (a - d) * 0.45, e + (b - e) * 0.45); c.stroke() }
  c.fillStyle = '#7a5a34'; c.fillRect(-16, -66, 10, 24);   // sac
  c.fillStyle = chem; c.beginPath(); c.moveTo(-10, -36); c.lineTo(10, -36); c.lineTo(9, -66); c.lineTo(-9, -66); c.closePath(); c.fill();
  c.strokeStyle = chem; c.lineWidth = 6;
  const bras = pose === 'grimpe' ? [[-6, -62, -2, -100], [6, -62, 2, -86]] : pose === 'bras' ? [[-6, -62, -16, -96], [6, -62, 16, -98]] : pose === 'court' || pose === 'saute' ? [[-6, -62, -20, -48], [6, -62, 22, -70]] : [[-6, -62, -14, -44], [6, -62, 14, -44]];
  for (const [a, b, d, e] of bras) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke() }
  c.fillStyle = peau; for (const [, , d, e] of bras) { c.beginPath(); c.arc(d, e, 3.5, 0, 7); c.fill() }
  if (pose !== 'bras' && pose !== 'grimpe') { const [, , d, e] = bras[1]; c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(d, e); c.lineTo(d, e + 6); c.stroke(); c.fillStyle = '#ffd27a'; c.fillRect(d - 4, e + 6, 8, 10); c.globalCompositeOperation = 'lighter'; const l = c.createRadialGradient(d, e + 11, 0, d, e + 11, 26); l.addColorStop(0, 'rgba(255,200,100,.5)'); l.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = l; c.fillRect(d - 26, e - 15, 52, 52); c.globalCompositeOperation = 'source-over' }
  c.fillStyle = peau; c.beginPath(); c.arc(0, -76, 10, 0, 7); c.fill();
  c.fillStyle = '#c0392b'; c.fillRect(-7, -67, 14, 3);   // foulard
  if (pose !== 'sanschapeau') chapeau(c, 0, -84, 1);
  c.restore();
}
function chapeau(c, x, y, s, a = 0) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = '#c9a46a'; c.beginPath(); c.ellipse(0, 0, 17, 4, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, -5, 10, 8, 0, Math.PI, 0); c.fill(); c.fillStyle = '#7a5a34'; c.fillRect(-10, -3, 20, 3); c.restore() }
function eau(c, haut, t) { const y0 = SOL - haut; c.fillStyle = 'rgba(30,100,170,.82)'; c.beginPath(); c.moveTo(0, MW); c.lineTo(0, y0); for (let x = 0; x <= MW; x += 10) c.lineTo(x, y0 + Math.sin(x / 18 + t * 3) * 4); c.lineTo(MW, MW); c.fill(); c.strokeStyle = 'rgba(200,235,255,.7)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= MW; x += 10) { const y = y0 + Math.sin(x / 18 + t * 3) * 4; x ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke() }
function vague(c, x1, haut, t) { c.save(); c.beginPath(); c.rect(0, 0, x1, MW); c.clip(); eau(c, haut, t); c.restore(); c.fillStyle = 'rgba(220,240,255,.85)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x1 - 4 + Math.sin(k) * 6, SOL - haut + k * 12, 5 - k * 0.5, 0, 7); c.fill() } }
function dune(c, pts, t, chute) { c.fillStyle = '#e8c88a'; c.beginPath(); c.moveTo(0, SOL); for (const [x, y] of pts) c.lineTo(x, y); c.lineTo(MW, SOL); c.lineTo(MW, MW); c.lineTo(0, MW); c.fill(); c.strokeStyle = 'rgba(150,110,60,.35)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1] + 10 + k * 14); for (const [x, y] of pts) c.lineTo(x, y + 10 + k * 14); c.stroke() }
  if (chute) for (const x of chute) { c.fillStyle = 'rgba(240,210,150,.9)'; c.fillRect(x - 3, 0, 6, 160); } }
function pieux(c, x0, x1, h) { for (let x = x0; x < x1; x += 16) { c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.moveTo(x + 2, SOL + 2); c.lineTo(x + 10, SOL - h + 2); c.lineTo(x + 16, SOL + 2); c.fill(); c.fillStyle = '#cfd5dc'; c.beginPath(); c.moveTo(x, SOL); c.lineTo(x + 8, SOL - h); c.lineTo(x + 16, SOL); c.fill(); c.fillStyle = '#8a929c'; c.beginPath(); c.moveTo(x + 8, SOL - h); c.lineTo(x + 16, SOL); c.lineTo(x + 8, SOL); c.fill() } }
function essaim(c, cxx, cy, rx, ry, n, t, seed = 1) { const m = c.createRadialGradient(cxx, cy, 0, cxx, cy, Math.max(rx, ry)); m.addColorStop(0, 'rgba(14,10,6,.9)'); m.addColorStop(0.8, 'rgba(14,10,6,.6)'); m.addColorStop(1, 'rgba(14,10,6,0)'); c.fillStyle = m; c.beginPath(); c.ellipse(cxx, Math.min(cy, SOL), rx * 1.05, ry * 1.05, 0, 0, 7); c.fill(); for (let k = 0; k < n; k++) { const h = q => { const v = Math.sin(q) * 43758.5453; return v - Math.floor(v) }, a = h(k * 12.99 + seed * 7.1) * 6.283, r = Math.sqrt(h(k * 78.23 + seed * 3.7)), x = cxx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; if (y > SOL + 4) continue; scarabee(c, x, y, a + Math.sin(t + k) * 0.4, 13, t) } }
function gaz(c, x1, y0, t) { c.save(); c.beginPath(); c.rect(0, 0, x1, MW); c.clip(); for (let k = 0; k < 26; k++) { const x = (k * 37) % (x1 + 40) - 10, y = y0 + ((k * 53) % (SOL - y0)), r = 26 + (k % 4) * 9; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(190,210,60,.75)'); g.addColorStop(1, 'rgba(120,140,30,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2) } c.fillStyle = 'rgba(120,140,30,.35)'; c.fillRect(0, y0, x1, SOL - y0); c.strokeStyle = 'rgba(230,250,120,.8)'; c.lineWidth = 1.5; for (let k = 0; k < 8; k++) { c.beginPath(); c.arc((k * 41) % x1, y0 + 20 + (k * 29) % (SOL - y0 - 20), 3 + k % 3, 0, 7); c.stroke() } c.restore() }
function flammes(c, x0, x1, h, t) { c.globalCompositeOperation = 'lighter'; for (let x = x0; x < x1; x += 14) { const hh = h * (0.6 + 0.4 * Math.sin(x * 0.7 + t * 4) ** 2), g = c.createLinearGradient(0, SOL, 0, SOL - hh); g.addColorStop(0, 'rgba(255,200,80,.95)'); g.addColorStop(0.5, 'rgba(255,110,20,.8)'); g.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 4, SOL); c.quadraticCurveTo(x - 10, SOL - hh * 0.5, x + 7, SOL - hh); c.quadraticCurveTo(x + 22, SOL - hh * 0.5, x + 18, SOL); c.fill() } c.globalCompositeOperation = 'source-over' }
function explorateurFace(c, x, y, s, t) {   // il court vers nous
  ombre(c, x, y, 20 * s); c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
  const pas = Math.sin(t * 9);
  c.strokeStyle = '#4a3020'; c.lineWidth = 8; c.beginPath(); c.moveTo(-6, -36); c.lineTo(-9, -4 + pas * 4); c.moveTo(6, -36); c.lineTo(9, -4 - pas * 4); c.stroke();
  c.strokeStyle = '#b8925a'; c.lineWidth = 10; c.beginPath(); c.moveTo(-6, -38); c.lineTo(-7, -22); c.moveTo(6, -38); c.lineTo(7, -22); c.stroke();
  c.fillStyle = '#4fd6e3'; c.beginPath(); c.moveTo(-14, -40); c.lineTo(14, -40); c.lineTo(12, -70); c.lineTo(-12, -70); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(-14, -46, 28, 6);
  c.strokeStyle = '#4fd6e3'; c.lineWidth = 7; c.beginPath(); c.moveTo(-12, -66); c.lineTo(-24, -50 - pas * 8); c.moveTo(12, -66); c.lineTo(24, -50 + pas * 8); c.stroke();
  c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(-24, -50 - pas * 8, 4, 0, 7); c.arc(24, -50 + pas * 8, 4, 0, 7); c.fill();
  c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(-9, -72); c.lineTo(9, -72); c.lineTo(0, -62); c.fill();
  c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(0, -82, 11, 0, 7); c.fill(); c.fillStyle = '#2a1a10'; c.fillRect(-5, -84, 3, 3); c.fillRect(2, -84, 3, 3); c.beginPath(); c.ellipse(0, -76, 3, 2.5, 0, 0, 7); c.fill();
  c.fillStyle = '#c9a46a'; c.beginPath(); c.ellipse(0, -92, 22, 5, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, -96, 12, 9, 0, Math.PI, 0); c.fill(); c.fillStyle = '#7a5a34'; c.fillRect(-12, -95, 24, 3);
  c.restore();
}
function explosion(c, x, y, r, k = 1) {   // boule de feu, rayons, fumée et éclats
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.3, 'rgba(255,200,80,.95)'); g.addColorStop(0.7, 'rgba(255,90,20,.7)'); g.addColorStop(1, 'rgba(200,40,10,0)'); c.fillStyle = g; c.beginPath();
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr = r * (i % 2 ? 0.62 : 1.05 + hash(i * k) * 0.25); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) } c.fill();
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(40,30,25,.55)'; for (let i = 0; i < 7; i++) { const a = hash(i * 7 + k) * 6.283; c.beginPath(); c.arc(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 0.9 - r * 0.3, r * 0.3, 0, 7); c.fill() }
  c.fillStyle = '#2a1a10'; for (let i = 0; i < 9; i++) { const a = hash(i * 3 + k * 5) * 6.283, d = r * (1.2 + hash(i + k) * 0.6); c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 4, 3) }
  c.restore();
}
function lance(c, x0, y0, x1, y1, sorte = 0) {   // une hampe et un fer ; sorte : 0 lance, 1 épée, 2 hallebarde, 3 cimeterre
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  c.save(); c.translate(x0, y0); c.rotate(a);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(2, 3, L - 18, 4);
  if (sorte === 1) { c.fillStyle = '#5a4030'; c.fillRect(0, -3, 18, 6); c.fillStyle = '#b8905c'; c.fillRect(16, -9, 5, 18); c.fillStyle = '#d8dde3'; c.beginPath(); c.moveTo(21, -4); c.lineTo(L - 10, -3); c.lineTo(L, 0); c.lineTo(L - 10, 3); c.lineTo(21, 4); c.fill(); c.fillStyle = '#9aa2ac'; c.fillRect(21, 0, L - 26, 2) }
  else if (sorte === 3) { c.fillStyle = '#5a4030'; c.fillRect(0, -3, 20, 6); c.fillStyle = '#d8dde3'; c.beginPath(); c.moveTo(20, -4); c.quadraticCurveTo(L * 0.7, -12, L, 4); c.quadraticCurveTo(L * 0.7, 0, 20, 4); c.fill() }
  else {
    c.fillStyle = '#7a5434'; c.fillRect(0, -2.5, L - 18, 5); c.fillStyle = '#a07448'; c.fillRect(0, -2.5, L - 18, 1.5);
    c.fillStyle = '#d8dde3'; c.beginPath(); c.moveTo(L - 20, -6); c.lineTo(L, 0); c.lineTo(L - 20, 6); c.closePath(); c.fill(); c.fillStyle = '#8a929c'; c.beginPath(); c.moveTo(L - 20, 0); c.lineTo(L, 0); c.lineTo(L - 20, 6); c.fill();
    if (sorte === 2) { c.fillStyle = '#c9cfd6'; c.beginPath(); c.moveTo(L - 30, -3); c.quadraticCurveTo(L - 24, -22, L - 14, -18); c.lineTo(L - 20, -3); c.fill() }
  }
  c.restore();
}
function os(c, x, y, L, a) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#e8dfc8'; c.strokeStyle = 'rgba(80,60,40,.6)'; c.lineWidth = 1; c.fillRect(-L / 2, -3, L, 6); for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * L / 2, -4, 5, 0, 7); c.arc(sx * L / 2, 4, 5, 0, 7); c.fill() } c.restore() }
function crane(c, x, y, s, a = 0) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = '#ece4cf'; c.beginPath(); c.arc(0, 0, 14, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(10, 12); c.lineTo(-10, 12); c.closePath(); c.fill(); c.fillStyle = '#1a120c'; c.beginPath(); c.ellipse(-5, 1, 4, 4.5, 0, 0, 7); c.ellipse(5, 1, 4, 4.5, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(0, 5); c.lineTo(-2, 9); c.lineTo(2, 9); c.fill(); c.fillRect(-6, 11, 12, 1.5); c.restore() }
function vagueScarabees(c, y0, amp, ph, n, teinte, t, seed) {   // une vague de scarabées : un bord ondulé, des carapaces serrées
  c.save(); c.beginPath(); c.moveTo(0, MW); c.lineTo(0, y0); for (let x = 0; x <= MW; x += 8) c.lineTo(x, y0 + Math.sin(x / 34 + ph) * amp); c.lineTo(MW, MW); c.closePath();
  c.fillStyle = teinte; c.fill(); c.clip();
  for (let k = 0; k < n; k++) { const x = hash(k * 12.9 + seed) * MW, yy = y0 - amp + hash(k * 78.2 + seed) * (MW - y0 + amp); scarabee(c, x, yy, hash(k * 4.4 + seed) * 6.28, 12, t) }
  c.restore();
  for (let k = 0; k < n / 5; k++) { const x = hash(k * 31 + seed) * MW, yy = y0 + Math.sin(x / 34 + ph) * amp - 4; scarabee(c, x, yy, -0.4 + hash(k + seed) * 0.8, 13, t) }   // ceux qui débordent de la crête
}
function chapeauTroue(c, x, y, s) { chapeau(c, x, y, s, -0.12); c.fillStyle = '#1a0f08'; for (const [a, b, r] of [[-6, -6, 2.6], [5, -9, 2], [10, -2, 1.8], [-12, -1, 1.6]]) { c.beginPath(); c.arc(x + a * s, y + b * s, r * s, 0, 7); c.fill() } }
function nuageToxique(c, x, y, r, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(200,220,70,${a})`); g.addColorStop(0.6, `rgba(150,170,40,${a * 0.7})`); g.addColorStop(1, 'rgba(110,130,20,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2) }
function scene(c, id, survie, t) {
  c.save();
  if (!id) {   // les six morts réunies
    decor(c, survie);
    if (survie) { explorateur(c, 256, SOL, 1.1, 'bras'); poussiere(c, 30) }
    else { autel(c, t); vignette(c, 0.7); c.restore(); return }
    C.MORTS.forEach((M, k) => { const a = -Math.PI * 0.95 + k * Math.PI * 0.18, x = (survie ? 112 : 150) + Math.cos(a) * 96, y = 132 + Math.sin(a) * 86; c.save(); c.beginPath(); c.arc(x, y, 20, 0, 7); c.fillStyle = '#1d1611'; c.fill(); c.strokeStyle = '#ffd66b'; c.lineWidth = 2.5; c.stroke(); c.clip(); embleme(c, M.id, x, y, t); c.restore() });
    vignette(c); c.restore(); return;
  }
  if (survie) {
    if (id === 'feu') {   // il court vers nous, flammes et explosions derrière
      decor(c, false, { sansTorches: true }); c.fillStyle = 'rgba(80,20,0,.35)'; c.fillRect(0, 0, MW, MW);
      flammes(c, 0, MW, 130, t); explosion(c, 70, 120, 58, 1); explosion(c, 230, 100, 48, 2); explosion(c, 150, 70, 34, 3);
      c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(150, 140, 0, 150, 140, 200); g.addColorStop(0, 'rgba(255,140,40,.35)'); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.fillRect(0, 0, MW, MW); c.globalCompositeOperation = 'source-over';
      explorateurFace(c, 150, 270, 1.35, 0.3); poussiere(c, 40, '255,180,90'); vignette(c, 0.5); c.restore(); return;
    }
    decor(c, true);
    if (id === 'eau') {   // une vague qui déferle derrière lui
      c.fillStyle = 'rgba(25,90,160,.9)'; c.beginPath(); c.moveTo(0, MW); c.lineTo(0, 90); c.bezierCurveTo(70, 60, 150, 70, 168, 120); c.bezierCurveTo(178, 150, 150, 160, 140, 140); c.bezierCurveTo(150, 175, 170, 210, 180, SOL); c.lineTo(180, MW); c.fill();
      c.strokeStyle = 'rgba(220,240,255,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 92); c.bezierCurveTo(70, 62, 150, 72, 168, 120); c.bezierCurveTo(178, 150, 150, 160, 140, 140); c.stroke();
      c.fillStyle = 'rgba(230,245,255,.9)'; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc(150 + hash(k) * 50, 110 + hash(k * 3) * 120, 2 + hash(k * 7) * 4, 0, 7); c.fill() }
      c.strokeStyle = 'rgba(180,220,255,.5)'; c.lineWidth = 1.5; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(10 + k * 25, 150 + k * 12); c.quadraticCurveTo(40 + k * 25, 140 + k * 12, 70 + k * 25, 150 + k * 12); c.stroke() }
      explorateur(c, 212, SOL, 1.05, 'court');
    } else if (id === 'sable') {   // le sable coule des fissures du plafond et la dune le poursuit
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; for (const x of [40, 95, 150]) { c.beginPath(); c.moveTo(x - 10, 0); c.lineTo(x, 8); c.lineTo(x - 6, 16); c.stroke() }
      for (const x of [40, 95, 150]) { const g = c.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, 'rgba(232,200,138,0)'); g.addColorStop(0.5, 'rgba(240,212,150,.95)'); g.addColorStop(1, 'rgba(232,200,138,0)'); c.fillStyle = g; c.fillRect(x - 8, 14, 16, 200) }
      dune(c, [[0, 110], [50, 120], [110, 150], [160, 200], [190, SOL]], t); poussiere(c, 50, '240,210,150');
      explorateur(c, 214, SOL, 1.05, 'court');
    } else if (id === 'pieux') {   // il saute par-dessus les pieux, des lances jaillissent des murs
      pieux(c, 10, 200, 40); lance(c, -10, 150, 120, 150, 0); lance(c, -10, 190, 90, 186, 2); lance(c, 60, -10, 70, 90, 1);
      explorateur(c, 212, SOL - 34, 1.05, 'saute');
    } else if (id === 'scarabees') {   // il grimpe à une corde au-dessus d'une mer de scarabées affamés
      c.restore(); c.save(); festin(c, t); vignette(c, 0.55); c.restore(); return;
    } else if (id === 'brume') {   // le souffle toxique roule derrière lui ; il se couvre la bouche
      for (let k = 0; k < 18; k++) nuageToxique(c, hash(k * 2.1) * 170, 60 + hash(k * 5.3) * 170, 30 + hash(k) * 30, 0.8);
      c.strokeStyle = 'rgba(230,250,120,.8)'; c.lineWidth = 1.5; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(hash(k * 9) * 160, 90 + hash(k * 4) * 140, 2 + hash(k) * 4, 0, 7); c.stroke() }
      explorateur(c, 214, SOL, 1.05, 'court');
    }
    vignette(c, 0.45); c.restore(); return;
  }
  // il y périt
  if (id === 'eau') {   // sous l'eau : il coule, son chapeau flotte, des rayons percent la surface
    decor(c, false); c.fillStyle = 'rgba(15,70,130,.88)'; c.fillRect(0, 40, MW, MW); eau(c, SOL - 40, t);
    c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(140,200,255,.08)'; c.beginPath(); c.moveTo(40 + k * 55, 40); c.lineTo(70 + k * 55, 40); c.lineTo(10 + k * 70, MW); c.lineTo(-20 + k * 70, MW); c.fill() } c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.75; explorateur(c, 150, 200, 1, 'bras'); c.globalAlpha = 1; c.fillStyle = 'rgba(15,70,130,.35)'; c.fillRect(0, 40, MW, MW);
    chapeau(c, 200, 38, 1.1, 0.25); c.strokeStyle = 'rgba(220,240,255,.85)'; c.lineWidth = 1.5; for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(150 + Math.sin(k) * 8, 98 - k * 7, 2 + k * 0.5, 0, 7); c.stroke() }
  } else if (id === 'sable') {   // seules les mains dépassent de la dune
    decor(c, false); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, MW, MW);
    for (const x of [70, 150, 230]) { const g = c.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, 'rgba(232,200,138,0)'); g.addColorStop(0.5, 'rgba(240,212,150,.95)'); g.addColorStop(1, 'rgba(232,200,138,0)'); c.fillStyle = g; c.fillRect(x - 8, 0, 16, 150) }
    dune(c, [[0, 168], [90, 156], [150, 150], [210, 156], [300, 168]], t); for (const [x, a] of [[138, -0.25], [164, 0.2]]) { c.save(); c.translate(x, 156); c.rotate(a); c.lineCap = 'round'; c.strokeStyle = '#4fd6e3'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -22); c.stroke(); c.strokeStyle = '#e0b48a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -22); c.lineTo(0, -34); c.stroke(); c.lineWidth = 2.5; for (const k of [-4, -1.5, 1.5, 4]) { c.beginPath(); c.moveTo(k * 0.6, -34); c.lineTo(k, -42); c.stroke() } c.restore() } chapeau(c, 92, 158, 1.1, -0.25); poussiere(c, 60, '240,210,150');
  } else if (id === 'pieux') {   // un champ de ruines hérissé d'armes plantées dans tous les sens ; le chapeau pend à une lance
    ruines(c, t);
    } else if (id === 'scarabees') {   // plusieurs vagues qui se mêlent, des ossements qui dépassent
    decor(c, false); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, MW, MW);
    vagueScarabees(c, 120, 16, 0, 90, '#100a05', t, 1);
    os(c, 60, 128, 44, -0.6); crane(c, 210, 118, 1.3, 0.3); os(c, 250, 140, 36, 0.8);
    vagueScarabees(c, 160, 14, 2, 80, '#1b2412', t, 2);
    os(c, 120, 168, 40, 0.4); crane(c, 90, 170, 1, -0.4); chapeau(c, 190, 166, 1.1, 0.5);
    vagueScarabees(c, 200, 12, 4, 70, '#2a1a0a', t, 3);
    os(c, 230, 205, 34, -0.3);
  } else if (id === 'brume') {   // étendu dans le souffle toxique, la lanterne tombée qui s'éteint
    decor(c, false); explorateur(c, 140, SOL - 4, 1.05, 'couche');
    c.fillStyle = '#ffd27a'; c.fillRect(200, SOL - 14, 9, 12); c.globalCompositeOperation = 'lighter'; const l = c.createRadialGradient(204, SOL - 8, 0, 204, SOL - 8, 30); l.addColorStop(0, 'rgba(255,200,100,.35)'); l.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = l; c.fillRect(170, SOL - 40, 70, 60); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 26; k++) nuageToxique(c, hash(k * 2.1) * MW, 40 + hash(k * 5.3) * 210, 34 + hash(k) * 34, 0.75);
    c.strokeStyle = 'rgba(230,250,120,.85)'; c.lineWidth = 1.5; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc(hash(k * 9) * MW, 60 + hash(k * 4) * 170, 2 + hash(k) * 5, 0, 7); c.stroke() }
  } else {   // réduit en cendres : un tas de cendres fumant, braises, chapeau roussi, murs noircis
    decor(c, false); c.fillStyle = 'rgba(20,10,5,.55)'; c.fillRect(0, 0, MW, MW);
    c.fillStyle = 'rgba(0,0,0,.4)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(hash(k) * MW, 90 + hash(k * 3) * 100, 30, 50, 0, 0, 7); c.fill() }
    c.fillStyle = '#3a3532'; c.beginPath(); c.ellipse(150, SOL, 58, 20, 0, Math.PI, 0); c.fill(); c.fillStyle = '#56504b'; for (let k = 0; k < 30; k++) c.fillRect(100 + hash(k) * 100, SOL - 4 - hash(k * 3) * 14, 3, 2);
    c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 16; k++) { c.fillStyle = `rgba(255,${120 + hash(k) * 100 | 0},40,${0.5 + hash(k * 2) * 0.5})`; c.fillRect(105 + hash(k * 7) * 90, SOL - 3 - hash(k * 5) * 12, 2.5, 2.5) } c.globalCompositeOperation = 'source-over';
    chapeau(c, 150, SOL - 20, 1.2, -0.1); c.fillStyle = 'rgba(20,10,5,.55)'; c.beginPath(); c.ellipse(150, SOL - 24, 20, 7, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(170,160,150,.45)'; c.lineWidth = 5; c.beginPath(); c.moveTo(150, SOL - 30); c.bezierCurveTo(130, 170, 175, 130, 150, 60); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(160, SOL - 26); c.bezierCurveTo(185, 180, 150, 140, 175, 90); c.stroke();
    flammes(c, 0, 70, 60, t); flammes(c, 235, MW, 60, t);
  }
  vignette(c); c.restore();
}

function ciel(c, h, a, b) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, MW, h) }
function colonne(c, x, y, w, h, casse) { c.fillStyle = '#8a7258'; c.fillRect(x, y - h, w, h); c.fillStyle = 'rgba(255,230,190,.18)'; c.fillRect(x, y - h, w * 0.3, h); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + w * 0.75, y - h, w * 0.25, h);
  for (let k = 1; k < 4; k++) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + w * k / 4 - 1, y - h, 2, h) }
  if (casse) { c.fillStyle = '#2a1d14'; c.beginPath(); c.moveTo(x - 1, y - h - 1); c.lineTo(x + w * 0.3, y - h + 12); c.lineTo(x + w * 0.6, y - h + 4); c.lineTo(x + w + 1, y - h + 16); c.lineTo(x + w + 1, y - h - 1); c.fill() } else { c.fillStyle = '#9a8266'; c.fillRect(x - 6, y - h - 10, w + 12, 10) } }
function ruines(c, t) {   // Empalé
  ciel(c, 200, '#2a1410', '#7a3a1c');
  c.fillStyle = 'rgba(255,170,90,.35)'; c.beginPath(); c.arc(220, 150, 40, 0, 7); c.fill();
  c.fillStyle = '#3a2618'; c.beginPath(); c.moveTo(0, 175); for (let x = 0; x <= MW; x += 20) c.lineTo(x, 165 - hash(x) * 25); c.lineTo(MW, MW); c.lineTo(0, MW); c.fill();   // murs effondrés au loin
  colonne(c, 30, 200, 22, 110, true); colonne(c, 250, 200, 22, 80, true); colonne(c, 196, 200, 16, 40, true);
  c.fillStyle = '#5a4230'; c.fillRect(0, 200, MW, MW); for (let k = 0; k < 18; k++) { c.fillStyle = hash(k) > 0.5 ? '#7a6048' : '#4a3424'; const x = hash(k * 3) * MW, y = 205 + hash(k * 5) * 80, w = 10 + hash(k * 7) * 26; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - 4); c.lineTo(x + w * 0.8, y + 8); c.lineTo(x - 3, y + 7); c.fill() }   // gravats
  c.fillStyle = '#8a7258'; c.save(); c.translate(70, 252); c.rotate(-0.15); c.fillRect(-40, -10, 80, 20); c.restore();   // colonne couchée
  // armes plantées en tous sens
  const armes = [[40, 240, -0.5, 70, 0], [85, 275, 0.35, 80, 1], [120, 230, -0.2, 60, 3], [175, 285, 0.6, 90, 2], [210, 238, -0.45, 70, 1], [250, 270, 0.25, 80, 0], [280, 228, -0.7, 60, 3], [15, 290, 0.5, 60, 2], [140, 300, -0.6, 70, 0], [230, 305, 0.1, 50, 1], [100, 222, 0.7, 50, 1], [60, 215, 0.1, 45, 3]];
  for (const [x, y, a, L, k] of armes) lance(c, x - Math.sin(a) * L, y - Math.cos(a) * L - 0, x, y, k), c.fillStyle = 'rgba(0,0,0,.3)', c.beginPath(), c.ellipse(x, y, 7, 2.5, 0, 0, 7), c.fill();
  // la lance haute où pend le chapeau troué
  lance(c, 150, 70, 156, 262, 0); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(156, 262, 8, 3, 0, 0, 7); c.fill();
  c.strokeStyle = '#7a5a34'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(151, 92); c.lineTo(160, 112); c.stroke();
  chapeauTroue(c, 162, 120, 1.7);
  c.strokeStyle = 'rgba(200,190,170,.25)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, 120 + k * 18); c.quadraticCurveTo(150, 110 + k * 18, MW, 125 + k * 18); c.stroke() }   // poussière qui flotte
  poussiere(c, 40, '255,200,150');
}
function autel(c, t) {   // Tombeau impitoyable : l'autel sacrificiel au sommet d'une montagne d'ossements et de pierres tombales
  ciel(c, MW, '#120a10', '#3a1a1a');
  c.fillStyle = 'rgba(200,40,30,.18)'; c.beginPath(); c.arc(150, 70, 90, 0, 7); c.fill();
  // la montagne
  c.fillStyle = '#2a2420'; c.beginPath(); c.moveTo(-10, MW); c.lineTo(40, 210); c.lineTo(110, 128); c.lineTo(190, 128); c.lineTo(260, 210); c.lineTo(310, MW); c.fill();
  for (let k = 0; k < 14; k++) { const x = 30 + hash(k * 2.3) * 240, y = 150 + hash(k * 4.1) * 130; if (Math.abs(x - 150) > (y - 110) * 1.1) continue; const a = (hash(k * 6) - 0.5) * 0.6; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#6a625a'; c.beginPath(); c.moveTo(-10, 12); c.lineTo(-10, -6); c.arc(0, -6, 10, Math.PI, 0); c.lineTo(10, 12); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-4, -4); c.lineTo(4, -4); c.moveTo(0, -9); c.lineTo(0, 4); c.stroke(); c.restore() }   // pierres tombales
  for (let k = 0; k < 40; k++) { const x = 20 + hash(k * 1.7) * 260, y = 140 + hash(k * 3.9) * 160; if (Math.abs(x - 150) > (y - 120) * 1.15) continue; hash(k * 5) > 0.7 ? crane(c, x, y, 0.7 + hash(k) * 0.4, (hash(k * 9) - 0.5)) : os(c, x, y, 18 + hash(k * 2) * 16, hash(k * 8) * 3) }   // ossements
  // l'autel
  c.fillStyle = '#4a3a30'; c.fillRect(104, 112, 92, 18); c.fillStyle = '#5e4a3c'; c.fillRect(96, 100, 108, 14); c.fillStyle = '#7a6250'; c.fillRect(96, 100, 108, 3);
  c.fillStyle = '#3a2c24'; c.fillRect(110, 84, 80, 18); c.fillStyle = 'rgba(140,20,15,.7)'; c.beginPath(); c.moveTo(130, 84); c.quadraticCurveTo(150, 78, 170, 84); c.lineTo(165, 100); c.quadraticCurveTo(160, 92, 155, 112); c.lineTo(148, 96); c.lineTo(135, 100); c.fill();   // la dalle et ce qui y a coulé
  // médaillons des six morts gravés sur l'autel
  C.MORTS.forEach((M, k) => { const x = 112 + k * 15.2, y = 121; c.save(); c.beginPath(); c.arc(x, y, 6, 0, 7); c.clip(); embleme(c, M.id, x, y, t); c.restore(); c.strokeStyle = '#ffd66b'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke() });
  // deux braseros
  for (const x of [92, 208]) { c.fillStyle = '#2a1a10'; c.fillRect(x - 3, 70, 6, 30); c.fillStyle = '#5a3a20'; c.fillRect(x - 8, 66, 16, 6); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, 56, 0, x, 56, 40); g.addColorStop(0, 'rgba(255,140,50,.8)'); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.fillRect(x - 40, 16, 80, 80); c.fillStyle = 'rgba(255,210,100,.95)'; c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x + 9, 58, x, 66); c.quadraticCurveTo(x - 9, 58, x, 40); c.fill(); c.globalCompositeOperation = 'source-over' }
  chapeauTroue(c, 150, 82, 1.1);
}
function festin(c, t) {   // Le festin attendra : il grimpe à une corde au-dessus d'une mer de scarabées
  decor(c, false, { sansTorches: true }); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, MW, MW);
  c.fillStyle = '#120c08'; c.beginPath(); c.ellipse(150, 0, 50, 22, 0, 0, Math.PI); c.fill();   // l'ouverture dans la voûte
  c.globalCompositeOperation = 'lighter'; const j = c.createLinearGradient(0, 0, 0, 200); j.addColorStop(0, 'rgba(255,245,210,.55)'); j.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = j; c.beginPath(); c.moveTo(110, 0); c.lineTo(190, 0); c.lineTo(230, 220); c.lineTo(70, 220); c.fill(); c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#a07a48'; c.lineWidth = 5; c.beginPath(); c.moveTo(150, 0); c.quadraticCurveTo(153, 120, 148, 220); c.stroke(); c.strokeStyle = 'rgba(60,40,20,.6)'; c.lineWidth = 1.5; for (let y = 6; y < 220; y += 8) { c.beginPath(); c.moveTo(147, y); c.lineTo(153, y + 5); c.stroke() }
  explorateur(c, 150, 150, 1.05, 'grimpe');
  vagueScarabees(c, 200, 14, 1, 80, '#100a05', t, 1); vagueScarabees(c, 228, 10, 3, 60, '#1c2414', t, 2);
  for (let k = 0; k < 6; k++) { const x = 118 + k * 13, y = 186 - (k % 3) * 10; scarabee(c, x, y, -Math.PI / 2 + (hash(k) - 0.5) * 0.8, 14, t) }   // ceux qui grimpent les uns sur les autres
  for (const [x, y] of [[148, 196], [151, 180]]) scarabee(c, x, y, -Math.PI / 2, 13, t);   // ceux qui montent à la corde
}
function embleme(c, id, x, y, t) {   // petit dessin de chaque mort, pour les succès qui les réunissent
  c.fillStyle = { eau: '#2468a0', sable: '#e8c88a', pieux: '#2a2420', scarabees: '#2a2018', brume: '#8a9a2a', feu: '#c0400a' }[id]; c.fillRect(x - 20, y - 20, 40, 40);
  if (id === 'pieux') { c.fillStyle = '#cfd5dc'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 15 + k * 10, y + 10); c.lineTo(x - 10 + k * 10, y - 10); c.lineTo(x - 5 + k * 10, y + 10); c.fill() } }
  if (id === 'scarabees') scarabee(c, x, y, 0.4, 14, t);
  if (id === 'feu') { c.fillStyle = '#ffd27a'; c.beginPath(); c.moveTo(x, y - 12); c.quadraticCurveTo(x + 10, y + 2, x, y + 10); c.quadraticCurveTo(x - 10, y + 2, x, y - 12); c.fill() }
  if (id === 'eau') { c.strokeStyle = '#cfe8ff'; c.lineWidth = 2; c.beginPath(); for (let k = -18; k <= 18; k += 3) c.lineTo(x + k, y + Math.sin(k / 4) * 3); c.stroke() }
  if (id === 'brume') { c.strokeStyle = '#e6fa78'; c.lineWidth = 1.5; for (const [a, b, r] of [[-6, 4, 5], [6, -4, 4], [2, 8, 3]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, 7); c.stroke() } }
  if (id === 'sable') { c.fillStyle = '#c9a060'; c.beginPath(); c.moveTo(x - 20, y + 20); c.quadraticCurveTo(x, y - 6, x + 20, y + 20); c.fill() }
}
function totemMini(c, mat, forme, special) {   // un totem sculpté sur son socle ; une tête différente par niveau
  const [c1, c2] = TEINTES[mat], x = MW / 2, y = MW * 0.82;
  c.setTransform(1, 0, 0, 1, 0, 0); const fond = c.createRadialGradient(x, MW * 0.45, 10, x, MW * 0.45, MW * 0.7); fond.addColorStop(0, c2 + '55'); fond.addColorStop(1, '#0d0906'); c.fillStyle = fond; c.fillRect(0, 0, MW, MW);
  if (special) { c.save(); c.translate(x, MW * 0.42); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = c2 + '2a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-12, -170); c.lineTo(12, -170); c.fill() } c.restore() }
  c.fillStyle = '#4e3822'; c.fillRect(x - 60, y, 120, 22); c.fillStyle = '#d6a76c'; c.fillRect(x - 68, y - 10, 136, 14); c.fillStyle = '#f0cf98'; c.fillRect(x - 68, y - 10, 136, 3);
  c.save(); c.translate(x, y - 10);
  const fut = c.createLinearGradient(-28, 0, 28, 0); fut.addColorStop(0, c2); fut.addColorStop(0.35, c1); fut.addColorStop(1, c1); c.fillStyle = fut; c.fillRect(-28, -150, 56, 150);   // le fût
  c.fillStyle = c2; for (const yy of [-30, -58]) c.fillRect(-28, yy, 56, 5);
  c.fillRect(-18, -46, 10, 10); c.fillRect(8, -46, 10, 10);   // visage du bas
  c.fillStyle = c1;
  const tete = forme % 5;
  if (tete === 0) { c.beginPath(); c.moveTo(-60, -110); c.lineTo(0, -100); c.lineTo(60, -110); c.lineTo(28, -90); c.lineTo(-28, -90); c.fill(); c.fillStyle = c2; c.beginPath(); c.moveTo(-8, -120); c.lineTo(8, -120); c.lineTo(0, -98); c.fill() }   // oiseau, ailes et bec
  else if (tete === 1) { c.fillStyle = c2; c.beginPath(); c.arc(-13, -120, 11, 0, 7); c.arc(13, -120, 11, 0, 7); c.fill(); c.fillStyle = c1; c.beginPath(); c.arc(-13, -120, 4, 0, 7); c.arc(13, -120, 4, 0, 7); c.fill() }   // hibou
  else if (tete === 2) { c.beginPath(); c.moveTo(-28, -150); c.quadraticCurveTo(-52, -170, -46, -196); c.quadraticCurveTo(-34, -168, -14, -150); c.fill(); c.beginPath(); c.moveTo(28, -150); c.quadraticCurveTo(52, -170, 46, -196); c.quadraticCurveTo(34, -168, 14, -150); c.fill() }   // cornes
  else if (tete === 3) { c.beginPath(); c.moveTo(-30, -150); for (let k = 0; k <= 4; k++) { c.lineTo(-30 + k * 15, k % 2 ? -150 : -178) } c.lineTo(30, -150); c.fill() }   // couronne
  else { c.fillStyle = c2; for (let k = 0; k < 8; k++) { c.save(); c.translate(0, -125); c.rotate(k * Math.PI / 4); c.fillRect(-3, -48, 6, 16); c.restore() } }   // soleil
  c.fillStyle = c2; c.fillRect(-28, -150, 56, 5);
  if (tete !== 1) { c.fillRect(-16, -126, 9, 9); c.fillRect(7, -126, 9, 9) } c.fillRect(-10, -102, 20, 4);
  c.globalAlpha = 0.22; c.fillStyle = '#fff'; c.fillRect(-28, -150, 10, 150); c.restore();
  if (special) { c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 70 + 30 * (i % 3); c.globalAlpha = 0.5 + 0.5 * ((i * 37) % 10) / 10; c.fillRect(x + Math.cos(a) * r - 3, MW * 0.42 + Math.sin(a) * r * 0.7 - 0.6, 6, 1.2); c.fillRect(x + Math.cos(a) * r - 0.6, MW * 0.42 + Math.sin(a) * r * 0.7 - 3, 1.2, 6) } c.globalAlpha = 1 }
}
function craneCristal(c) { craneCristal0(c); craneDetails(c) }
function craneDetails(c) {   // mâchoire, dents, pommettes, caustiques sur le socle
  const x = MW / 2; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(150,230,255,${0.15 + hash(i) * 0.25})`; c.beginPath(); c.ellipse(x - 50 + hash(i * 3) * 100, 240, 10 + hash(i * 5) * 16, 2.5, 0, 0, 7); c.fill() } c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 46, 168); c.quadraticCurveTo(x - 38, 186, x - 30, 188); c.moveTo(x + 46, 168); c.quadraticCurveTo(x + 38, 186, x + 30, 188); c.stroke();
  c.fillStyle = 'rgba(230,250,255,.85)'; for (let k = -3; k <= 3; k++) { c.beginPath(); c.roundRect ? c.roundRect(x + k * 8 - 3.2, 192, 6.4, 9, 2) : c.rect(x + k * 8 - 3.2, 192, 6.4, 9); c.fill() } c.strokeStyle = 'rgba(30,80,110,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 30, 202); c.lineTo(x + 30, 202); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x + 34, 160, 8, 4, 0.6, 0, 7); c.fill(); c.beginPath(); c.ellipse(x - 34, 160, 8, 4, -0.6, 0, 7); c.fill();
  c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, 130, 0, x, 130, 40); g.addColorStop(0, 'rgba(180,240,255,.35)'); g.addColorStop(1, 'rgba(180,240,255,0)'); c.fillStyle = g; c.fillRect(x - 40, 90, 80, 80); c.globalCompositeOperation = 'source-over';
}
function craneCristal0(c) {   // le crâne de cristal : translucide, à facettes, sur un socle, avec un halo
  const x = MW / 2, y = 150, fond = c.createRadialGradient(x, y, 10, x, y, MW * 0.7); fond.addColorStop(0, '#2b5a78'); fond.addColorStop(1, '#0a0d14'); c.fillStyle = fond; c.fillRect(0, 0, MW, MW);
  c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.fillStyle = 'rgba(160,230,255,.12)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -170); c.lineTo(10, -170); c.fill() } c.restore();
  c.fillStyle = '#4e3822'; c.fillRect(x - 60, 246, 120, 22); c.fillStyle = '#d6a76c'; c.fillRect(x - 68, 236, 136, 14); c.fillStyle = '#f0cf98'; c.fillRect(x - 68, 236, 136, 3);
  const g = c.createLinearGradient(x - 60, 70, x + 60, 230); g.addColorStop(0, 'rgba(230,250,255,.95)'); g.addColorStop(0.5, 'rgba(120,200,235,.75)'); g.addColorStop(1, 'rgba(60,140,190,.85)');
  c.fillStyle = g; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 58, 140); c.bezierCurveTo(x - 64, 70, x + 64, 70, x + 58, 140); c.lineTo(x + 50, 176); c.lineTo(x + 32, 188); c.lineTo(x + 30, 222); c.lineTo(x - 30, 222); c.lineTo(x - 32, 188); c.lineTo(x - 50, 176); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(10,40,70,.75)'; c.beginPath(); c.ellipse(x - 24, 150, 16, 13, 0.15, 0, 7); c.ellipse(x + 24, 150, 16, 13, -0.15, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x, 166); c.lineTo(x - 8, 184); c.lineTo(x + 8, 184); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(10,40,70,.6)'; c.lineWidth = 2; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x + k * 8, 200); c.lineTo(x + k * 8, 220); c.stroke() } c.beginPath(); c.moveTo(x - 30, 208); c.lineTo(x + 30, 208); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; for (const [a, b, d, e] of [[-40, 95, -10, 130], [10, 85, 40, 120], [-50, 130, -30, 170], [45, 130, 30, 172], [-5, 100, 5, 140]]) { c.beginPath(); c.moveTo(x + a, b); c.lineTo(x + d, e); c.stroke() }
  c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - 30, 100, 10, 5, -0.5, 0, 7); c.fill();
  c.fillStyle = '#e8fbff'; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 90 + 20 * (i % 3); c.globalAlpha = 0.5 + 0.5 * ((i * 37) % 10) / 10; c.fillRect(x + Math.cos(a) * r - 3, y + Math.sin(a) * r * 0.7 - 0.6, 6, 1.2); c.fillRect(x + Math.cos(a) * r - 0.6, y + Math.sin(a) * r * 0.7 - 3, 1.2, 6) } c.globalAlpha = 1;
}


const DESSINS18 = {
  sablier(c) { vitrine(c, '#201a14', '#ffe0b0'); const x = MW / 2; ombreSocle(c, x, 60);
    for (const y of [56, 222]) { const g = c.createLinearGradient(x - 50, 0, x + 50, 0); g.addColorStop(0, '#7a5010'); g.addColorStop(0.4, '#ffd860'); g.addColorStop(1, '#6a4008'); c.fillStyle = g; c.fillRect(x - 50, y - 6, 100, 12) }
    c.strokeStyle = '#8a5a14'; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 42, 62); c.lineTo(x + s * 42, 216); c.stroke() }
    const verre = () => { c.beginPath(); c.moveTo(x - 32, 62); c.bezierCurveTo(x - 34, 110, x - 6, 126, x - 4, 139); c.bezierCurveTo(x - 6, 152, x - 34, 168, x - 32, 216); c.lineTo(x + 32, 216); c.bezierCurveTo(x + 34, 168, x + 6, 152, x + 4, 139); c.bezierCurveTo(x + 6, 126, x + 34, 110, x + 32, 62); c.closePath() };
    c.save(); verre(); c.clip(); c.fillStyle = 'rgba(200,220,230,.12)'; c.fillRect(0, 0, MW, MW); c.fillStyle = '#141018'; c.beginPath(); c.moveTo(x - 28, 98); c.quadraticCurveTo(x, 104, x + 28, 98); c.lineTo(x + 6, 136); c.lineTo(x - 6, 136); c.fill(); c.fillRect(x - 1, 136, 2, 60); c.beginPath(); c.moveTo(x - 32, 216); c.lineTo(x - 30, 196); c.quadraticCurveTo(x, 176, x + 30, 196); c.lineTo(x + 32, 216); c.fill();
    c.fillStyle = 'rgba(180,160,255,.35)'; for (let i = 0; i < 20; i++) c.fillRect(x - 26 + hash(i) * 52, 186 + hash(i * 3) * 26, 1.5, 1.5); c.restore();
    verre(); c.strokeStyle = 'rgba(230,245,255,.7)'; c.lineWidth = 2; c.stroke(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - 18, 84, 3, 16, 0.2, 0, 7); c.ellipse(x - 18, 192, 3, 14, -0.2, 0, 7); c.fill() },
  astrolabe(c) { vitrine(c, '#1a1a22', '#e0e8ff'); const x = MW / 2, y = 136; ombreSocle(c, x, 70);
    c.fillStyle = '#6a4a18'; c.fillRect(x - 5, 200, 10, 34); c.fillStyle = '#b8862a'; c.beginPath(); c.arc(x, y - 82, 8, 0, 7); c.fill(); c.fillStyle = '#1a1a22'; c.beginPath(); c.arc(x, y - 82, 4, 0, 7); c.fill();
    const g = c.createRadialGradient(x - 20, y - 20, 5, x, y, 76); g.addColorStop(0, '#ffe08a'); g.addColorStop(0.6, '#c08a28'); g.addColorStop(1, '#6a4208'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 74, 0, 7); c.fill();
    c.fillStyle = '#2a1e0e'; c.beginPath(); c.arc(x, y, 60, 0, 7); c.fill(); c.strokeStyle = '#d8a840'; c.lineWidth = 1; for (let k = 0; k < 72; k++) { const a = k / 72 * 6.283, r1 = k % 6 ? 66 : 62; c.beginPath(); c.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(a) * 72, y + Math.sin(a) * 72); c.stroke() }
    c.strokeStyle = '#e0b048'; c.lineWidth = 2; for (const r of [24, 42]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke() } c.beginPath(); c.ellipse(x, y + 10, 52, 30, 0, 0, 7); c.stroke();
    c.fillStyle = '#e0b048'; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; c.save(); c.translate(x + Math.cos(a) * 50, y + Math.sin(a) * 50); c.rotate(a + Math.PI / 2); c.beginPath(); c.moveTo(0, -7); c.lineTo(3, 3); c.lineTo(-3, 3); c.fill(); c.restore() }
    c.save(); c.translate(x, y); c.rotate(-0.6); c.fillStyle = '#4fd6e3'; c.strokeStyle = '#082a31'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -46); c.lineTo(8, 0); c.lineTo(-8, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#b8862a'; c.beginPath(); c.moveTo(0, 46); c.lineTo(8, 0); c.lineTo(-8, 0); c.closePath(); c.fill(); c.restore(); c.fillStyle = '#ffd860'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(x - 40, y - 40, 14, 5, -0.8, 0, 7); c.fill(); grain(c, 500, 0.12, x - 75, y - 75, 150, 150) },
  calice(c) { vitrine(c, '#2a1408', '#ffd8a0'); const x = MW / 2; ombreSocle(c, x, 56);
    const or = (x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#6a4008'); g.addColorStop(0.35, '#ffe08a'); g.addColorStop(0.6, '#d8a020'); g.addColorStop(1, '#5a3604'); return g };
    c.fillStyle = or(x - 46, x + 46); c.beginPath(); c.ellipse(x, 226, 46, 9, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 40, 224); c.quadraticCurveTo(x - 8, 210, x - 7, 160); c.lineTo(x + 7, 160); c.quadraticCurveTo(x + 8, 210, x + 40, 224); c.fill();
    c.beginPath(); c.ellipse(x, 168, 14, 7, 0, 0, 7); c.fill(); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(x, 186, 5, 0, 7); c.fill();
    c.fillStyle = or(x - 58, x + 58); c.beginPath(); c.moveTo(x - 58, 66); c.quadraticCurveTo(x - 56, 150, x, 158); c.quadraticCurveTo(x + 56, 150, x + 58, 66); c.fill();
    c.fillStyle = '#4a0a08'; c.beginPath(); c.ellipse(x, 66, 58, 12, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,120,100,.25)'; c.beginPath(); c.ellipse(x - 12, 64, 26, 4, 0, 0, 7); c.fill(); c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, 66, 58, 12, 0, 0, 7); c.stroke();
    for (const [dx, dy, col] of [[-30, 104, '#1f6fbf'], [0, 110, '#c0392b'], [30, 104, '#2a9a60'], [-16, 132, '#c0392b'], [16, 132, '#1f6fbf']]) { c.fillStyle = '#8a5a10'; c.beginPath(); c.arc(x + dx, dy, 8, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x + dx, dy, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x + dx - 2, dy - 2, 1.8, 0, 7); c.fill() }
    c.strokeStyle = 'rgba(90,50,0,.4)'; c.lineWidth = 1; for (let k = 0; k < 30; k++) { const px = x - 50 + hash(k) * 100, py = 76 + hash(k * 3) * 70; c.beginPath(); c.arc(px, py, 3, 0, 3); c.stroke() } },
  canope(c) { vitrine(c, '#241c14', '#fff0d8'); const x = MW / 2; ombreSocle(c, x, 54);
    const g = c.createLinearGradient(x - 46, 0, x + 46, 0); g.addColorStop(0, '#b8a888'); g.addColorStop(0.4, '#f2ead8'); g.addColorStop(1, '#8a7a60'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x - 30, 230); c.quadraticCurveTo(x - 52, 170, x - 40, 120); c.lineTo(x + 40, 120); c.quadraticCurveTo(x + 52, 170, x + 30, 230); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 1; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x - 40, 130 + k * 18); c.bezierCurveTo(x - 10, 124 + k * 18, x + 10, 140 + k * 18, x + 40, 132 + k * 18); c.stroke() }   // veines de l'albâtre
    c.fillStyle = '#3a2a1a'; for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const sx = x - 18 + k * 12, sy = 150 + r * 16; if (hash(r * 4 + k) > 0.5) c.fillRect(sx, sy, 6, 8); else { c.beginPath(); c.arc(sx + 3, sy + 4, 3, 0, 7); c.fill() } }   // colonne de signes inventés
    c.fillStyle = '#1f2a3a'; c.beginPath(); c.ellipse(x, 120, 42, 9, 0, 0, 7); c.fill();
    const t2 = c.createLinearGradient(x - 30, 0, x + 30, 0); t2.addColorStop(0, '#2a2a30'); t2.addColorStop(0.5, '#5a5a66'); t2.addColorStop(1, '#1a1a20'); c.fillStyle = t2;   // tête de chacal
    c.beginPath(); c.moveTo(x - 26, 118); c.lineTo(x - 22, 82); c.lineTo(x - 30, 40); c.lineTo(x - 12, 66); c.lineTo(x + 12, 66); c.lineTo(x + 30, 40); c.lineTo(x + 22, 82); c.lineTo(x + 40, 100); c.lineTo(x + 26, 118); c.closePath(); c.fill();
    c.fillStyle = '#ffd860'; c.beginPath(); c.ellipse(x - 8, 84, 4, 2.5, 0.2, 0, 7); c.ellipse(x + 10, 84, 4, 2.5, -0.2, 0, 7); c.fill(); c.strokeStyle = '#d8a020'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 26, 112); c.lineTo(x + 26, 112); c.stroke(); grain(c, 500, 0.1, x - 50, 40, 100, 190) },
  couronne(c) { vitrine(c, '#20101e', '#ffe8c0'); const x = MW / 2; ombreSocle(c, x, 80);
    c.fillStyle = '#4a1a4a'; c.beginPath(); c.moveTo(x - 80, 226); c.quadraticCurveTo(x - 90, 186, x - 60, 180); c.lineTo(x + 60, 180); c.quadraticCurveTo(x + 90, 186, x + 80, 226); c.closePath(); c.fill(); c.fillStyle = '#6a2a6a'; c.beginPath(); c.ellipse(x, 184, 64, 10, 0, 0, 7); c.fill(); c.fillStyle = '#e0b040'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 80, 222, 5, 0, 7); c.fill() }
    const g = c.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, '#6a4a10'); g.addColorStop(0.4, '#d8b048'); g.addColorStop(0.7, '#a07820'); g.addColorStop(1, '#4a3008'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x - 54, 176); c.lineTo(x - 56, 140); for (let k = 0; k <= 6; k++) { const px = x - 56 + k * 18.6; c.lineTo(px - 6, 140); c.lineTo(px, k % 2 ? 98 : 112); c.lineTo(px + 6, 140) } c.lineTo(x + 56, 140); c.lineTo(x + 54, 176); c.closePath(); c.fill();
    c.fillStyle = 'rgba(60,40,10,.35)'; c.fillRect(x - 56, 150, 112, 3); for (let k = 0; k < 7; k++) { const px = x - 56 + k * 18.6; c.fillStyle = '#e8c060'; c.beginPath(); c.arc(px, k % 2 ? 98 : 112, 4, 0, 7); c.fill() }
    for (const [dx, col] of [[-36, '#c0392b'], [-12, null], [12, '#1f6fbf'], [36, null]]) { c.fillStyle = '#4a3008'; c.beginPath(); c.ellipse(x + dx, 162, 7, 8, 0, 0, 7); c.fill(); if (col) { c.fillStyle = col; c.beginPath(); c.ellipse(x + dx, 162, 5.5, 6.5, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x + dx - 2, 160, 1.5, 0, 7); c.fill() } }   // pierres, dont deux manquantes
    c.fillStyle = 'rgba(40,60,30,.35)'; for (let k = 0; k < 20; k++) c.fillRect(x - 54 + hash(k) * 108, 130 + hash(k * 3) * 44, 3, 2);   // ternissure
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x - 30, 146, 12, 3, -0.1, 0, 7); c.fill() },
  codex(c) { vitrine(c, '#1e160c', '#ffe8c0'); const x = MW / 2; ombreSocle(c, x, 96);
    c.fillStyle = '#4a2a14'; c.beginPath(); c.moveTo(x - 110, 230); c.lineTo(x - 100, 150); c.lineTo(x, 160); c.lineTo(x + 100, 150); c.lineTo(x + 110, 230); c.lineTo(x, 222); c.closePath(); c.fill();
    for (const s of [-1, 1]) { const g = c.createLinearGradient(x, 0, x + s * 100, 0); g.addColorStop(0, '#c8b080'); g.addColorStop(0.2, '#ead8a8'); g.addColorStop(1, '#d8c090'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 164); c.quadraticCurveTo(x + s * 50, 140, x + s * 98, 154); c.lineTo(x + s * 104, 222); c.quadraticCurveTo(x + s * 50, 210, x, 218); c.closePath(); c.fill() }
    c.strokeStyle = 'rgba(120,90,50,.4)'; c.lineWidth = 0.8; for (let k = 0; k < 10; k++) { c.beginPath(); c.moveTo(x - 96, 160 + k * 6); c.lineTo(x - 4, 166 + k * 5.4); c.stroke() }
    c.fillStyle = '#3a2412'; for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) { const px = x + 12 + k * 16, py = 166 + r * 12 + (k * 0.6); const f2 = Math.floor(hash(r * 5 + k) * 4); if (f2 === 0) c.fillRect(px, py, 7, 8); else if (f2 === 1) { c.beginPath(); c.arc(px + 4, py + 4, 4, 0, 7); c.fill() } else if (f2 === 2) { c.beginPath(); c.moveTo(px, py + 8); c.lineTo(px + 4, py); c.lineTo(px + 8, py + 8); c.fill() } else { c.fillRect(px + 3, py, 2, 8); c.fillRect(px, py + 3, 8, 2) } }
    c.save(); c.translate(x - 52, 186); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(0, -14, 6, 0, 7); c.fill(); c.fillStyle = '#1f6fbf'; c.fillRect(-6, -8, 12, 18); c.fillStyle = '#3a2412'; c.fillRect(-14, -4, 8, 3); c.fillRect(6, -4, 10, 3); c.fillRect(-5, 10, 3, 10); c.fillRect(2, 10, 3, 10); c.restore();   // une figure peinte
    c.fillStyle = '#c0392b'; c.fillRect(x - 2, 150, 4, 80); c.beginPath(); c.moveTo(x - 4, 228); c.lineTo(x + 4, 228); c.lineTo(x, 244); c.fill();   // le signet
    grain(c, 600, 0.12, x - 104, 140, 208, 90) },
};

// ---------- Feu réaliste : langues en couches, lueur portée, fumée, braises ; boule de feu en volutes ----------
const bruit = (x, s) => 0.5 + 0.25 * Math.sin(x * 0.11 + s) + 0.15 * Math.sin(x * 0.27 + s * 2.3) + 0.1 * Math.sin(x * 0.61 + s * 4.1);
function brasier(c, x0, x1, base, h, t, s = 0) {
  c.save();
  // lueur portée sur les murs et le sol
  c.globalCompositeOperation = 'lighter'; const mx = (x0 + x1) / 2, R2 = Math.max(x1 - x0, h) * 0.95, g = c.createRadialGradient(mx, base - h * 0.3, 0, mx, base - h * 0.3, R2); g.addColorStop(0, 'rgba(255,130,40,.42)'); g.addColorStop(0.5, 'rgba(200,70,20,.18)'); g.addColorStop(1, 'rgba(120,30,10,0)'); c.fillStyle = g; c.fillRect(mx - R2, base - h - R2 * 0.6, R2 * 2, R2 * 1.6);
  // fumée qui roule au-dessus
  c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 16; i++) { const px = x0 + hash(i * 3.3 + s) * (x1 - x0), py = base - h * (0.9 + hash(i * 5.1 + s) * 0.7), r = 18 + hash(i * 7.7 + s) * 26; const f2 = c.createRadialGradient(px, py, 0, px, py, r); f2.addColorStop(0, 'rgba(28,22,20,.55)'); f2.addColorStop(1, 'rgba(28,22,20,0)'); c.fillStyle = f2; c.fillRect(px - r, py - r, r * 2, r * 2) }
  // langues de feu, de la plus haute et sombre à la plus basse et claire
  c.globalCompositeOperation = 'lighter';
  for (const [rr, gg, bb, a, hk, w] of [[170, 30, 8, 0.5, 1, 30], [240, 90, 18, 0.62, 0.78, 22], [255, 170, 50, 0.75, 0.52, 15], [255, 236, 180, 0.55, 0.26, 10]]) {
    for (let x = x0; x <= x1; x += w * 0.55) {
      const hh = h * hk * (0.45 + 0.75 * bruit(x, s + hk * 9)) * (0.85 + 0.15 * Math.sin(t * 7 + x)), sw = (hash(x * 1.7 + s) - 0.5) * w * 1.6;
      const lg = c.createLinearGradient(0, base, 0, base - hh); lg.addColorStop(0, `rgba(${rr},${gg},${bb},${a})`); lg.addColorStop(0.6, `rgba(${rr},${gg * 0.8 | 0},${bb},${a * 0.6})`); lg.addColorStop(1, `rgba(${rr},${gg * 0.6 | 0},${bb},0)`); c.fillStyle = lg;
      c.beginPath(); c.moveTo(x - w / 2, base); c.bezierCurveTo(x - w * 0.6, base - hh * 0.4, x + sw - w * 0.3, base - hh * 0.7, x + sw, base - hh); c.bezierCurveTo(x + sw + w * 0.2, base - hh * 0.65, x + w * 0.6, base - hh * 0.35, x + w / 2, base); c.fill();
    }
  }
  // braises qui montent
  for (let i = 0; i < 34; i++) { const px = x0 + hash(i * 2.9 + s) * (x1 - x0), py = base - hash(i * 6.1 + s) * h * 1.6; c.fillStyle = `rgba(255,${150 + hash(i) * 100 | 0},60,${0.5 + hash(i * 4) * 0.5})`; c.fillRect(px, py, 1.6, 1.6); c.fillStyle = 'rgba(255,140,40,.25)'; c.fillRect(px + 0.3, py + 1.6, 1, 4) }
  c.restore();
}
function bouleFeu(c, x, y, r, s = 0) {
  c.save();
  for (let i = 0; i < 22; i++) { const a = hash(i * 3.1 + s) * 6.283, d = r * (0.75 + hash(i * 5.3 + s) * 0.45), rr = r * (0.28 + hash(i * 7.9 + s) * 0.25), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85 - r * 0.15; const g = c.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, 'rgba(40,30,26,.85)'); g.addColorStop(0.7, 'rgba(30,22,20,.5)'); g.addColorStop(1, 'rgba(20,16,14,0)'); c.fillStyle = g; c.fillRect(px - rr, py - rr, rr * 2, rr * 2) }   // volutes de fumée sur le pourtour
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) { const a = hash(i * 2.3 + s) * 6.283, d = r * Math.sqrt(hash(i * 4.7 + s)) * 0.8, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85, rr = r * (0.22 + hash(i * 6.1 + s) * 0.22), k = 1 - d / r;
    const g = c.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgba(255,${160 + 90 * k | 0},${60 + 140 * k * k | 0},${0.35 + 0.45 * k})`); g.addColorStop(0.6, `rgba(230,${70 + 60 * k | 0},20,${0.25 + 0.2 * k})`); g.addColorStop(1, 'rgba(160,30,10,0)'); c.fillStyle = g; c.fillRect(px - rr, py - rr, rr * 2, rr * 2) }
  const coeur = c.createRadialGradient(x, y, 0, x, y, r * 0.45); coeur.addColorStop(0, 'rgba(255,255,235,.9)'); coeur.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = coeur; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = 'source-over'; c.fillStyle = '#1a120c'; for (let i = 0; i < 12; i++) { const a = hash(i * 9.7 + s) * 6.283, d = r * (1.1 + hash(i * 3.9 + s) * 0.6); c.save(); c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); c.rotate(a); c.fillRect(-4, -1.5, 8, 3); c.restore() }
  c.restore();
}
function pluieBraises(c, t, n = 60, s = 0) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i * 3.7 + s) * MW, y = hash(i * 5.9 + s) * 240, L = 8 + hash(i * 2.1 + s) * 18, g = c.createLinearGradient(x, y - L, x + 2, y); g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(1, `rgba(255,${170 + hash(i) * 80 | 0},90,.95)`); c.strokeStyle = g; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 2, y - L); c.lineTo(x, y); c.stroke() } c.restore() }
function poutreReelle(c, x, y, a, L, t, s) { c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, '#3a2414'); g.addColorStop(0.5, '#1e120a'); g.addColorStop(1, '#0c0604'); c.fillStyle = g; c.fillRect(-L / 2, -8, L, 16);
  c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 10; k++) { const px = -L / 2 + hash(k * 3 + s) * L; c.fillStyle = `rgba(255,${90 + hash(k + s) * 90 | 0},20,.8)`; c.fillRect(px, -2 + (hash(k * 5) - 0.5) * 10, 6, 2) } c.restore(); c.save(); c.translate(x, y); c.rotate(a); brasier(c, -L / 2, L / 2, -6, 34, t, s); c.restore() }
// l'explorateur éclairé par le feu : un liseré chaud du côté des flammes, l'autre côté dans l'ombre
function explorateurEclaire(c, x, y, s, pose, lx, face = false, a = 0) {
  const o = document.createElement('canvas'); o.width = o.height = MW; const k = o.getContext('2d');
  k.translate(x, y); k.rotate(a); if (face) explorateurFace(k, 0, 0, s, 0.4); else explorateur(k, 0, 0, s, pose); k.setTransform(1, 0, 0, 1, 0, 0);
  k.globalCompositeOperation = 'source-atop'; const g = k.createLinearGradient(lx, 0, x + (x - lx) * 0.6, 0); g.addColorStop(0, 'rgba(255,150,50,.55)'); g.addColorStop(0.5, 'rgba(255,120,40,.1)'); g.addColorStop(1, 'rgba(10,6,4,.45)'); k.fillStyle = g; k.fillRect(0, 0, MW, MW);
  c.drawImage(o, 0, 0);
}
function jourPorte(c, l) {   // la lumière du jour garde tout son éclat malgré l'ambiance du feu
  const [x, y, w, h] = l === 6 ? [254, 40, 40, 90] : [228, 100, 64, SOL - 100]; c.save(); const j = c.createLinearGradient(x, 0, x + w, 0); j.addColorStop(0, 'rgba(255,246,215,.85)'); j.addColorStop(1, '#fffdf2'); c.fillStyle = j; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'lighter'; const r = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, 120); r.addColorStop(0, 'rgba(255,245,210,.35)'); r.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = r; c.fillRect(x - 120, y - 120, w + 240, h + 240); c.restore() }
function ambianceFeu(c, fx) { c.save(); c.globalCompositeOperation = 'multiply'; const g = c.createLinearGradient(fx, 0, MW - fx, 0); g.addColorStop(0, 'rgba(255,190,140,1)'); g.addColorStop(1, 'rgba(90,70,70,1)'); c.fillStyle = g; c.fillRect(0, 0, MW, MW); c.restore() }
const REFAITS = ['Le couloir et la boule de feu', 'Le couloir et le mur de flammes', 'La salle à colonnes et la boule de feu', 'L’escalier et la boule de feu', 'La pluie de braises', 'Les poutres en feu', 'Le couloir en feu, braises et poutres'];
function refait(c, n, t) {
  c.save();
  if (n === 0) { fondLieu(c, 0, t); ambianceFeu(c, 0); jourPorte(c, 0); brasier(c, 0, 150, SOL, 70, t, 2); bouleFeu(c, 70, 160, 78, 3); explorateurEclaire(c, 214, SOL, 1.05, 'court', 60) }
  else if (n === 1) { fondLieu(c, 0, t); ambianceFeu(c, 0); jourPorte(c, 0); brasier(c, 0, 180, SOL, 170, t, 5); explorateurEclaire(c, 216, SOL, 1.05, 'court', 120) }
  else if (n === 2) { fondLieu(c, 5, t); ambianceFeu(c, 0); jourPorte(c, 5); brasier(c, 0, 160, SOL, 60, t, 8); bouleFeu(c, 80, 140, 84, 7); explorateurEclaire(c, 208, SOL - 32, 1.05, 'saute', 90) }
  else if (n === 3) { fondLieu(c, 6, t); ambianceFeu(c, 0); jourPorte(c, 6); brasier(c, 0, 140, SOL, 60, t, 12); bouleFeu(c, 60, 190, 80, 11); explorateurEclaire(c, 220, SOL - 90, 1.05, 'saute', 70, false, -0.6) }
  else if (n === 4) { fondLieu(c, 5, t); ambianceFeu(c, 150); jourPorte(c, 5); c.fillStyle = 'rgba(20,10,6,.35)'; c.fillRect(0, 0, MW, MW); brasier(c, 0, MW, SOL, 110, t, 14); pluieBraises(c, t, 80, 3); explorateurEclaire(c, 150, 292, 1.5, null, 150, true) }
  else if (n === 6) { fondLieu(c, 0, t); ambianceFeu(c, 0); jourPorte(c, 0); poutreReelle(c, 150, 44, 0.12, 150, t, 21); brasier(c, 0, 180, SOL, 170, t, 5); poutreReelle(c, 62, 120, 0.7, 120, t, 22); pluieBraises(c, t, 90, 7); explorateurEclaire(c, 216, SOL, 1.05, 'court', 120) }
  else { fondLieu(c, 5, t); ambianceFeu(c, 150); jourPorte(c, 5); c.fillStyle = 'rgba(20,10,6,.3)'; c.fillRect(0, 0, MW, MW); brasier(c, 0, MW, SOL, 90, t, 16); poutreReelle(c, 70, 90, 0.55, 130, t, 4); poutreReelle(c, 228, 64, -0.4, 120, t, 9); poutreReelle(c, 150, 30, 0.1, 140, t, 13); explorateurEclaire(c, 150, 292, 1.5, null, 150, true) }
  vignette(c, 0.55); c.restore();
}

function fondLieu(c, l, t) {
  if (l === 0) decor(c, true);
  else if (l === 1 || l === 2) { dehors(c, l === 2); facade(c, 0, 80, 120, 140) }
  else if (l === 3) { c.fillStyle = '#140806'; c.fillRect(0, 0, MW, MW); const g = c.createLinearGradient(0, MW, 0, 140); g.addColorStop(0, 'rgba(255,110,30,.8)'); g.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = g; c.fillRect(0, 140, MW, 160); c.fillStyle = '#3a2618'; c.fillRect(0, SOL, 70, MW); c.fillRect(190, SOL, 110, MW); c.fillStyle = '#5a3a22'; c.fillRect(0, SOL, 70, 4); c.fillRect(190, SOL, 110, 4); c.fillStyle = '#fffbe8'; c.fillRect(262, 150, 30, 86) }
  else if (l === 4) { c.fillStyle = '#1a120c'; c.fillRect(0, 0, MW, MW); c.fillStyle = '#2e2218'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= MW; x += 20) c.lineTo(x, 20 + hash(x) * 50); c.lineTo(MW, 0); c.fill(); c.fillStyle = '#3a2a1c'; c.beginPath(); c.moveTo(0, MW); c.lineTo(0, SOL); for (let x = 0; x <= MW; x += 25) c.lineTo(x, SOL + (hash(x * 3) - 0.5) * 10); c.lineTo(MW, MW); c.fill(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(270, 170, 0, 270, 170, 80); g.addColorStop(0, 'rgba(255,250,220,.7)'); g.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = g; c.fillRect(190, 90, 110, 160); c.globalCompositeOperation = 'source-over' }
  else if (l === 5) { decor(c, true); colonne(c, 30, SOL, 22, 150, false); colonne(c, 150, SOL, 22, 150, false) }
  else if (l === 6) { decor(c, false); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#6a4c30' : '#5a3e26'; c.fillRect(140 + k * 26, SOL - k * 18, 160, 18) } c.fillStyle = '#fffbe8'; c.fillRect(254, 40, 40, 90) }
  else { c.fillStyle = '#140806'; c.fillRect(0, 0, MW, MW); flammes(c, 0, MW, 60, t); c.save(); c.translate(0, 50); flammes(c, 0, MW, 50, t + 1); c.restore(); c.fillStyle = '#6a5a4a'; c.fillRect(0, SOL, MW, 12); c.fillStyle = '#8a7a6a'; c.fillRect(0, SOL, MW, 3); for (let x = 20; x < MW; x += 60) { c.fillStyle = '#4a3a2a'; c.fillRect(x, SOL + 12, 16, 60) } c.fillStyle = '#fffbe8'; c.fillRect(270, 150, 26, 86) }
}

function poutre(c, x, y, a, L) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#4a2a14'; c.fillRect(-L / 2, -7, L, 14); c.fillStyle = '#6a4020'; c.fillRect(-L / 2, -7, L, 4); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,140,40,.8)'; for (let k = 0; k < 4; k++) { const px = -L / 2 + hash(k * 3 + L) * L; c.beginPath(); c.moveTo(px - 5, -6); c.quadraticCurveTo(px, -24, px + 5, -6); c.fill() } c.globalCompositeOperation = 'source-over'; c.restore() }
function silhouette(c, x, y, s, pose) { c.save(); c.filter = 'brightness(0)'; explorateur(c, x, y, s, pose); c.restore() }

function cache(cv) {   // carte d'un succès pas encore obtenu : un point d'interrogation, rien du dessin
  const c = cv.getContext('2d'), s = cv.width;
  c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, 0, s, s);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.font = `700 ${Math.round(s * 0.4)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', s / 2, s / 2 + s * 0.02);
}

// ---------- Écran du catalogue ----------
export function afficher(conteneur) {
  conteneur.innerHTML = '';
  const st = document.createElement('style');
  st.textContent = `.ddl-cat{padding:12px 12px 32px;color:var(--text,#eee);font-size:14px}
.ddl-cat h2{font-size:17px;margin:18px 4px 8px}.ddl-cat .compte{opacity:.75;margin:0 4px 6px}
.ddl-cat .grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
.ddl-cat .carte{background:rgba(255,255,255,.05);border-radius:12px;padding:8px;text-align:center}
.ddl-cat canvas{width:100%;aspect-ratio:1;border-radius:8px;display:block}
.ddl-cat .carte.non canvas{background:rgba(0,0,0,.35)}
.ddl-cat .nom{font-weight:600;margin-top:6px}.ddl-cat .cond{font-size:12px;opacity:.7;margin-top:2px}`;
  conteneur.append(st);
  const div = document.createElement('div'); div.className = 'ddl-cat'; conteneur.append(div);
  const n = SUCCES.filter(x => acquis.has(x.id)).length;
  div.insertAdjacentHTML('beforeend', `<p class="compte">${n} / ${SUCCES.length} succès obtenus</p>`);
  const groupes = [...new Set(SUCCES.map(x => x.groupe))];
  const aDessiner = [];
  for (const g of groupes) {
    const h = document.createElement('h2'); h.textContent = g; div.append(h);
    const gr = document.createElement('div'); gr.className = 'grille'; div.append(gr);
    for (const x of SUCCES.filter(y => y.groupe === g)) {
      const ok = acquis.has(x.id), carte = document.createElement('div');
      carte.className = 'carte' + (ok ? '' : ' non');
      const cv = document.createElement('canvas'); cv.width = cv.height = MW;
      const nom = document.createElement('div'); nom.className = 'nom'; nom.textContent = ok ? x.nom : '???';
      const cond = document.createElement('div'); cond.className = 'cond'; cond.textContent = ok ? x.cond : 'Succès caché';
      carte.append(cv, nom, cond); gr.append(carte);
      if (ok) aDessiner.push([cv, x]); else cache(cv);   // avant d'être obtenu : ni nom, ni condition, ni miniature
    }
  }
  // dessin progressif, pour ne pas bloquer l'écran
  let i = 0, fini = false;
  const pas = () => { if (fini) return; const t0 = performance.now(); while (i < aDessiner.length && performance.now() - t0 < 12) { try { miniSucces(...aDessiner[i]) } catch (er) {} i++ } if (i < aDessiner.length) requestAnimationFrame(pas) };
  requestAnimationFrame(pas);
  return () => { fini = true };
}
