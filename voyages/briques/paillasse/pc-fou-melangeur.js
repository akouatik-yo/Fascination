/* Paillasse & Compagnie · pc-fou-melangeur.js : le mélangeur libre (exp:melangeur, PAPIER § 7). LOGIQUE PURE : marche dans Node, aucun dessin.
 * Seize ingrédients imaginaires (rien de réel : ça n'apprend aucune recette). Il se passe toujours quelque chose.
 *   r = PC.fou.melange.preparer(['larme-de-lune', 'jus-de-nuit'], cadran 0…1)
 *       → { cle, id (accord écrit ou 'libre' | 'dort'), matiere, humeur, couleur:[r,v,b 0…1], ampleur 1…8, piece: null | consequence, ailleurs, signe (s), culmine (s), fin (s), boules, etincelles, ordres:[{ t, quoi, … }] }
 *   PC.fou.melange.appels(r, { x, y, l, h, cible }) → [{ t, type, p }]   les appels à LBFX.effet(type, p) de la nappe (pc-nappe.js), à faire à l'heure t
 *   PC.fou.melange.carnet()  → { noter(r, image?) → page | null (déjà vu), pages, rejouer(i) }
 * Même mélange, même résultat ; l'ORDRE compte. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};
/* [id, matière, humeur, couleur] : chaque matière et chaque humeur existent */
const T = [
  ['larme-de-lune', 'liquide', 'dort', [.75, .83, 1]], ['poudre-de-tonnerre', 'etincelle', 'monte', [1, .82, .2]], ['jus-de-nuit', 'liquide', 'etale', [.16, .13, .46]], ['ecailles-de-dragon', 'mousse', 'monte', [.2, .8, .55]],
  ['rire-en-flacon', 'son', 'monte', [1, .55, .75]], ['sable-chatouille', 'cristal', 'poursuit', [.95, .75, .42]], ['gelee-d-echo', 'son', 'imite', [.45, .9, .85]], ['moustache-de-comete', 'etincelle', 'tourne', [1, .5, .15]],
  ['sirop-de-lundi', 'liquide', 'dort', [.55, .34, .2]], ['poivre-d-orage', 'fumee', 'tourne', [.42, .42, .58]], ['bulle-ancienne', 'mousse', 'dort', [.7, .95, 1]], ['encre-peureuse', 'fumee', 'poursuit', [.12, .06, .18]],
  ['confiture-de-volcan', 'mousse', 'etale', [.95, .2, .1]], ['plume-de-fantome', 'fumee', 'imite', [.94, .96, 1]], ['vis-sans-fin', 'cristal', 'tourne', [.62, .68, .76]], ['chaussette-gauche', 'cristal', 'dort', [.85, .25, .4]],
];
const ING = {}; T.forEach(([id, matiere, humeur, couleur], i) => { ING[id] = { id, i, matiere, humeur, couleur }; });
/* douze accords écrits à la main ; `quand` reçoit la liste des ids */
const a2 = (x, y) => (l) => l.includes(x) && l.includes(y);
const ACCORDS = [
  ['desastre-du-siecle', (l) => l.length === 4 && l.every((i) => ING[i].humeur === 'dort'), 'tout', 9, [[0, 'ronfle'], [1.6, 'silence', { duree: .8 }], [2.5, 'geyser', { force: 1 }], [2.7, 'mousse', { volume: 2400, duree: 6 }], [3, 'fumee', { force: 1 }], [3.4, 'secoue', { force: 1 }], [3.8, 'tasses']]],
  ['lundi-lundi', (l) => l.filter((i) => i === 'sirop-de-lundi').length >= 2, 'lent', 6, [[0, 'ralenti', { facteur: .25, duree: 8 }], [.3, 'goutte-lente'], [2, 'baille']]],
  ['ciel-etoile', a2('larme-de-lune', 'jus-de-nuit'), null, 3, [[0, 'nuit', { duree: 9 }], [.4, 'etoiles', { n: 60, soufflables: true }]]],
  ['orage-de-poche', a2('poudre-de-tonnerre', 'poivre-d-orage'), null, 3.5, [[0, 'nuage'], [1, 'eclair'], [1.6, 'pluie', { sens: 'haut' }], [3.4, 'eclair']]],
  ['rejoue-les-gestes', a2('gelee-d-echo', 'rire-en-flacon'), null, 3, [[0, 'ondes'], [.5, 'rejoue', { de_travers: true }]]],
  ['bulle-au-canard', a2('ecailles-de-dragon', 'bulle-ancienne'), null, 3.5, [[0, 'bulle-geante'], [1.2, 'canard']]],
  ['geyser-au-ralenti', a2('confiture-de-volcan', 'sirop-de-lundi'), null, 3.9, [[0, 'fremit'], [.6, 'geyser', { lent: true }]]],
  ['encre-qui-fuit', a2('encre-peureuse', 'plume-de-fantome'), null, 2.5, [[0, 'volutes', { fuit: 'doigt' }]]],
  ['toupie-d-etincelles', a2('moustache-de-comete', 'vis-sans-fin'), null, 2.5, [[0, 'boule-d-etincelles', { lancable: true }]]],
  ['ca-gratte', a2('sable-chatouille', 'rire-en-flacon'), null, 2.5, [[0, 'poudre'], [.8, 'tout-se-gratte', { duree: 6 }]]],
  ['chut-boum', a2('bulle-ancienne', 'poudre-de-tonnerre'), null, 3.2, [[0, 'bulle-geante'], [.6, 'silence', { duree: 2 }], [2.7, 'boum'], [2.75, 'secoue', { force: .8 }]]],
  ['chaussette', (l) => l.includes('chaussette-gauche'), null, 2, [[0, 'remue'], [.9, 'chaussette']]],
];
const PIECE = ['apesanteur', 'neige', 'rayures', 'buee', 'tailles', 'son-a-l-envers'];
const hacher = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
const MOUVEMENT = { monte: { vy: 1, tour: 0 }, tourne: { vy: .3, tour: 1 }, etale: { vy: -.2, tour: 0 }, poursuit: { vy: .2, tour: .2 }, imite: { vy: .4, tour: -.4 }, dort: { vy: 0, tour: 0 } };
const PREMIER = { mousse: 'mousse', fumee: 'fumee', liquide: 'bouillonne', cristal: 'cristaux', etincelle: 'etincelles', son: 'ondes' };

function preparer(liste, cadran) {
  if (!Array.isArray(liste) || liste.length < 2 || liste.length > 4) throw new Error('de deux à quatre ingrédients');
  for (const i of liste) if (!ING[i]) throw new Error('ingrédient inconnu : ' + i);
  cadran = Math.max(0, Math.min(1, cadran || 0));
  const cle = liste.join('+'), h = hacher(cle), premier = ING[liste[0]], matiere = premier.matiere, humeur = ING[liste[1]].humeur;
  const autres = liste.slice(1), couleur = [0, 1, 2].map((c) => autres.reduce((t, i) => t + ING[i].couleur[c], 0) / autres.length);
  const ampleur = 1 + cadran * 7;
  const accord = ACCORDS.find(([, quand]) => quand(liste));
  let id = 'libre', culmine, ordres, piece = null;
  if (accord) { id = accord[0]; culmine = Math.min(3.9, accord[3] > 4 ? 3.8 : accord[3]); ordres = accord[4].map(([t, quoi, o]) => Object.assign({ t, quoi }, o)); }
  else if (humeur === 'dort') { id = 'dort'; culmine = 2.6; ordres = [{ t: .1, quoi: 'ronfle' }, { t: .9, quoi: 'ronfle' }, { t: 2.2, quoi: 'sursaute' }, { t: 2.3, quoi: PREMIER[matiere], force: .5 }]; }
  else { culmine = 1.4 + (h % 24) / 10; ordres = [{ t: .15, quoi: 'fremit' }, { t: .35, quoi: PREMIER[matiere], force: .5 }, { t: culmine, quoi: PREMIER[matiere], force: 1 }, { t: culmine + .2, quoi: humeur }]; }
  /* dans le rouge : une conséquence sur la pièce */
  if (cadran > .75) { piece = PIECE[(h >>> 8) % PIECE.length]; ordres.push({ t: culmine + .4, quoi: 'piece', effet: piece, duree: 8 }); }
  const ailleurs = id !== 'desastre-du-siecle' && (h >>> 16) % 12 === 0;
  if (ailleurs) ordres.push({ t: culmine + .6, quoi: 'ailleurs', lieu: 'cuisine' });
  const nom = accord && accord[2];
  const fin = Math.min(24, culmine + 6 + ampleur * 1.2 + (nom ? 3 : 0));
  ordres.sort((a, b) => a.t - b.t);
  return { cle, id, ingredients: liste.slice(), matiere, humeur, mouvement: MOUVEMENT[humeur], couleur, ampleur, cadran, piece, ailleurs, signe: ordres[0].t, culmine, fin,
    boules: Math.min(1400, matiere === 'mousse' ? Math.round(180 * ampleur) : 0), etincelles: Math.min(9000, matiere === 'etincelle' || id === 'toupie-d-etincelles' ? Math.round(1100 * ampleur) : 0), ordres };
}

/* les images : noms et réglages du moteur LBFX (bulles, mousse, fumee, etincelles, eclair, cristallisation, transition, chaleur, explosion, luminescence).
 * `o` = { cible: id du récipient posé dans la nappe, x, y (bouche du chaudron), l, h (rectangle de la nappe, ses coordonnées) }.
 * Les ordres sans image (ronfle, canard, chaussette, silence…) sont à jouer par la scène et le son. */
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
function appels(r, o) {
  const c = hex(r.couleur), k = r.ampleur, x = o.x, y = o.y, cible = o.cible, l = [];
  let eclats = -1;
  const met = (t, type, p) => l.push({ t, type, p: Object.assign({ cible, x, y }, p) });
  for (const q of r.ordres) {
    const f = q.force == null ? 1 : q.force, t = q.t;
    if (q.quoi === 'bouillonne' || q.quoi === 'fremit' || q.quoi === 'goutte-lente') { met(t, 'bulles', { debit: 20 * f * k, duree: 2.5, couleur: c }); if (q.quoi === 'bouillonne') met(t, 'transition', { couleur: c, duree: 1.2 }); }
    else if (q.quoi === 'mousse' || q.quoi === 'geyser') met(t, 'mousse', { volume: Math.min(2400, q.volume || 260 * f * k), duree: q.lent ? 7 : q.duree || 3, couleur: c, tenue: Math.max(6, r.fin - t - 4) });
    else if (q.quoi === 'fumee' || q.quoi === 'volutes' || q.quoi === 'nuage' || q.quoi === 'poudre') met(t, 'fumee', { couleur: c, debit: f * k / 4, duree: 4 });
    else if (q.quoi === 'etincelles' || q.quoi === 'boule-d-etincelles' || q.quoi === 'etoiles') met(t, 'etincelles', { n: Math.round(Math.min(9000, (q.n || 250) * f * k) / 2), couleur: c, duree: 2 });
    else if (q.quoi === 'cristaux') met(t, 'cristallisation', { couleur: c, duree: 3.5 });
    else if (q.quoi === 'eclair') { if (t - eclats >= .5) { eclats = t; met(t, 'eclair', { duree: .35 }); } } /* deux par seconde au plus */
    else if (q.quoi === 'boum') met(t, 'explosion', { force: .5, couleur: c });
    else if (q.quoi === 'nuit') met(t, 'luminescence', { couleur: c, duree: q.duree });
  }
  return l.sort((a, b) => a.t - b.t);
}

/* le carnet des désastres : à chaque nouveauté, la page se colle toute seule ; toucher une page rejoue */
function carnet(garde) {
  const pages = (garde || []).slice();
  return { pages,
    noter(r, image) { if (pages.some((p) => p.cle === r.cle && p.rouge === (r.cadran > .75))) return null; const p = { cle: r.cle, ingredients: r.ingredients.slice(), cadran: r.cadran, rouge: r.cadran > .75, couleur: hex(r.couleur), image: image || null }; pages.push(p); return p; },
    rejouer(i) { const p = pages[i]; return p ? preparer(p.ingredients, p.cadran) : null; } };
}
F.melange = { ingredients: T.map((q) => q[0]), ING, accords: ACCORDS.map((a) => a[0]), preparer, appels, carnet };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
