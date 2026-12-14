// Tests des briques communes : node app/commun/test.mjs
import assert from 'node:assert/strict';
import { hasard, entier, melanger, pioche } from './hasard.js';
import { horloge } from './horloge.js';
import { surBouton } from './bouton.js';
import { EN_ESSAI, cleEssai, niveauxEssai } from './essai.js';

// hasard : même graine, même suite ; valeurs dans [0, 1)
{
  const a = hasard(3), b = hasard(3), c = hasard(4);
  const sa = Array.from({ length: 50 }, a), sb = Array.from({ length: 50 }, b), sc = Array.from({ length: 50 }, c);
  assert.deepEqual(sa, sb); assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(x => x >= 0 && x < 1));
  assert.equal(hasard(), Math.random);
}
// entier et mélange
{
  const r = hasard(1);
  for (let k = 0; k < 500; k++) { const n = entier(6, r); assert.ok(Number.isInteger(n) && n >= 0 && n < 6) }
  const t = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.equal(melanger(t, r), t);
  assert.deepEqual([...t].sort((x, y) => x - y), [1, 2, 3, 4, 5, 6, 7, 8]);
}
// pioche sans remise : chaque élément une fois par tour, jamais deux fois de suite au remélange
{
  const tirer = pioche(['a', 'b', 'c', 'd'], { rnd: hasard(9) });
  let avant;
  for (let tour = 0; tour < 50; tour++) {
    const vus = [];
    for (let k = 0; k < 4; k++) { const x = tirer(); assert.notEqual(x, avant); avant = x; vus.push(x) }
    assert.deepEqual(vus.sort(), ['a', 'b', 'c', 'd']);
  }
}
// horloge : gelée quand compte est faux, signale « temps » au cadre, finit à la durée
{
  const sig = [];
  const H = horloge({ duree: 2, signaler: (type, d) => sig.push([type, d]) });
  assert.equal(H.avancer(0.5), false);
  assert.equal(H.avancer(1, false), false);
  assert.equal(H.ecoule, 0.5); assert.equal(H.instant, 0.5);
  assert.equal(H.avancer(2), true); assert.ok(H.finie); assert.equal(H.restant, 0);
  assert.ok(sig.every(([t]) => t === 'temps'));
  assert.deepEqual(sig.at(-1)[1], { restant: 0, total: 2000 });
  assert.equal(horloge().avancer(0.1), false);   // sans signaler
}
// bouton : zone de toucher
{
  const b = { x: 10, y: 20, l: 100, texte: 'Valider' };
  assert.ok(surBouton(b, 10, 20) && surBouton(b, 110, 74));
  assert.ok(!surBouton(b, 9, 30) && !surBouton(b, 50, 75));
}
// niveaux d'essai : jamais hors copie privée ; lus seulement s'ils sont valides
{
  const m = new Map(), st = { getItem: k => m.get(k) ?? null };
  assert.equal(EN_ESSAI, false);
  assert.equal(cleEssai('alveole'), 'brainer.alveole.niveaux-essai');
  m.set('brainer.alveole.niveaux-essai', JSON.stringify([{ t: 1.5 }, { t: 1.4 }]));
  assert.equal(niveauxEssai('alveole', { stockage: st }), null);                       // EN_ESSAI faux
  assert.deepEqual(niveauxEssai('alveole', { actif: true, stockage: st }), [{ t: 1.5 }, { t: 1.4 }]);
  m.set('brainer.alveole.niveaux-essai', '{abîmé');
  assert.equal(niveauxEssai('alveole', { actif: true, stockage: st }), null);
  assert.equal(niveauxEssai('autre', { actif: true, stockage: st }), null);
}
console.log('briques communes : tous les tests passent');
