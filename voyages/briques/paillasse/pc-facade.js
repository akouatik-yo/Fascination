/* Paillasse & Compagnie · pc-facade.js : ce que les appareils de Microcosmes croient trouver (MC, MCP, MCSON). Aucune page, aucun bouton : chaque commande bâtie par mc-droit.js devient une Commande (contrat § 4.4)
 * que la machine 3D fait tourner. À charger AVANT mc-optique.js et mc-droit.js.
 *  PC.facade.monter(idAppareil, poste) → { inst, commandes: [dans l'ordre de création], par: { id: commande } }
 *  Une commande : { id, app, genre:'molette'|'levier'|'revolver'|'touches', min, max, parTour, cran, options, valeur(), regler(v, muet), bouger(d), suivante() }
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
/* l'ordre de création des commandes de chaque appareil */
const NOMS = { droit: ['revolver', 'macro', 'micro', 'platineX', 'platineY', 'lampe', 'filtreJour', 'tourelle', 'ouverture', 'champ', 'condenseur', 'huile', 'polariseur', 'analyseur', 'reticule'],
  stereo: ['zoom', 'foyer', 'eclairage', 'bras', 'intensite', 'tete', 'incliner'], inverse: ['revolver', 'foyer', 'fin', 'manche', 'lampe', 'contraste', 'anneau', 'cubes', 'obturateur', 'intensite', 'chauffe', 'film', 'camera'],
  meb: ['pompe', 'tension', 'kv', 'detecteur', 'couleurs', 'balayage', 'grandissement', 'foyer', 'foyerFin', 'stigX', 'stigY', 'lumiere', 'contraste', 'inclinaison', 'rotation', 'manche'], met: ['pompe', 'tension', 'kv', 'grandissement', 'faisceau', 'foyer', 'contraste', 'diaphragme', 'hublot', 'boule'] };
let liste = null, app = null;
const el = () => { const d = R.document ? R.document.createElement('div') : { style: {}, append() {}, remove() {}, classList: { toggle() {}, add() {}, remove() {} } }; d.closest = () => d; return d; }; /* ces fichiers cachent leur « bloc » : ici le bloc, c'est lui-même */
const dire = (c, v) => { if (PC.bus) PC.bus.dire('commande', { app: c.app, id: c.id, valeur: v }); };
const inscrire = (genre, o, corps) => { const i = liste ? liste.length : 0, id = (NOMS[app] || [])[i] || genre + i, c = Object.assign({ id, app, genre, el: el(), detruire() {} }, corps); if (genre === 'molette' || genre === 'levier') { c.min = o.min == null ? (genre === 'levier' ? 0 : -Infinity) : o.min; c.max = o.max == null ? (genre === 'levier' ? 1 : Infinity) : o.max; } if (liste) liste.push(c); if (PC.commande) PC.commande(c); return c; };
const marche = {}, son = (nom, force) => { if (PC.bus) PC.bus.dire('son', { nom, force: force || .3 }); };
R.MCSON = R.MCSON || new Proxy({}, { get: (t, k) => (k === 'cran' || k === 'clic' || k === 'crac' || k === 'bip' ? (f) => son(k, f) : k === 'pompe' || k === 'bourdon' ? (oui) => { if (!!oui !== !!marche[k]) { marche[k] = !!oui; if (oui) son(k, .5); } } : () => {}) });
R.MCP = {
  h: () => el(),
  molette(o) { let v = o.valeur != null ? o.valeur : o.min || 0, k0 = null; const mn = o.min != null ? o.min : -Infinity, mx = o.max != null ? o.max : Infinity;
    const c = inscrire('molette', o, { parTour: o.parTour || 1, cran: o.cran || 0, boucle: !!o.boucle, valeur: () => v, regler(n, muet) { n = o.boucle ? n : borne(n, mn, mx); if (n === v) return; if (o.cran && !muet) { const k = Math.floor(n / o.cran); if (k0 != null && k !== k0) son('cran', .25); k0 = k; } v = n; if (!muet && o.surChange) o.surChange(v); dire(c, v); }, bouger(d) { c.regler(v + d); } }); return c; },
  levier(o) { let v = o.valeur != null ? o.valeur : .5; const c = inscrire('levier', o, { valeur: () => v, regler(n, muet) { n = borne(n, 0, 1); if (n === v) return; v = n; if (!muet && o.surChange) o.surChange(v); dire(c, v); }, bouger(d) { c.regler(v + d); } }); return c; },
  touches(o) { let v = o.valeur; const ids = o.options.map((x) => x.id), c = inscrire('touches', o, { options: ids, multiple: !!o.multiple, valeur: () => v, regler(n, muet) { v = n; if (!muet && o.surChange) o.surChange(v); dire(c, v); }, suivante(pas) { if (o.multiple) { const k = ids[0]; c.regler(Object.assign({}, v, { [k]: !(v || {})[k] })); } else { const i = ids.indexOf(v); c.regler(ids[((i < 0 ? 0 : i + (pas || 1)) % ids.length + ids.length) % ids.length]); } son('clic', .5); }, allumee: () => (o.multiple ? !!(v || {})[ids[0]] : true) }); return c; },
  /* le revolver : l'objectif quitte l'axe (noir), la tourelle tourne, le suivant s'enclenche. `tour` (en crans, continu) est ce que montre la machine */
  revolver(o) { const n = o.objectifs.length; let i = o.valeur || 0, but = i, tour = i, transit = false; const fin = () => { transit = false; if (o.surTransit) o.surTransit(false); }, c = inscrire('revolver', o, { n, objectifs: o.objectifs, valeur: () => i, get enTransit() { return transit; }, tour: () => tour,
      regler(k, muet) { k = ((k % n) + n) % n; if (muet) { i = but = tour = k; if (transit) fin(); return; } c.aller(k); },
      aller(k) { let d = ((k - but) % n + n) % n; if (d > n / 2) d -= n; if (!d && !transit) return; but += d; if (!transit) { transit = true; if (o.surTransit) o.surTransit(true); } son('cran', .4); dire(c, k); },
      tirer(d) { if (!transit) { transit = true; if (o.surTransit) o.surTransit(true); } tour += d; but = tour; c.tenu = true; }, lacher() { c.tenu = false; but = Math.round(tour); },
      pas(dt) { if (!transit || c.tenu) return; const e = but - tour; tour += e * (1 - Math.exp(-dt * 11)); if (Math.abs(but - tour) < .012) { but = ((but % n) + n) % n; tour = but; i = but; fin(); son('clic', .7); if (o.surChange) o.surChange(i); } } }); return c; },
  interrupteur(o) { let v = !!o.valeur; const c = inscrire('interrupteur', o, { valeur: () => v, regler(n, muet) { v = !!n; if (!muet && o.surChange) o.surChange(v); dire(c, v); }, suivante() { c.regler(!v); } }); return c; },
  /* manche ou boule : [x, y] entre −1 et 1, revient à zéro quand on lâche */ joystick(o) { let v = [0, 0]; const c = inscrire('joystick', o, { valeur: () => v, regler(n, muet) { v = n; if (!muet && o.surMove) o.surMove(v[0], v[1]); dire(c, v); } }); return c; },
  cadran: () => ({ el: el(), regler() {}, valeur: () => 0 }), voyant: () => ({ el: el(), regler() {} }), ecran: () => ({ el: el(), canvas: null, texte() {} }),
};
const MC = R.MC = R.MC || {}; MC.appareils = MC.appareils || {}; MC.enregistrer = (id, d) => { d.id = id; MC.appareils[id] = d; };
PC.facade = { NOMS, monter(id, poste) { const L = []; liste = L; app = id; let inst; const b = () => el(); Object.setPrototypeOf(poste, { hote: el(), pieces: R.MCP, son: R.MCSON, bloc: b, rangee: b, aide: b, sale() {}, note() {}, deplacer() {}, centrer() {}, taille: () => 600 }); try { inst = MC.appareils[id].monter(poste); } finally { liste = null; } const par = {}; for (const c of L) par[c.id] = c; return { inst, commandes: L, par }; } };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
