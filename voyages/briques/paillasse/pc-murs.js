/* Paillasse & Compagnie · pc-murs.js (D1) : les murs peints et le paysage sont branchés par pc-piece.js ; ici, seulement un dehors plus clair et plus frais et la lumière froide de la verrière.
 *  Charger APRÈS pc-piece.js et AVANT PC.rendu.ouvrir. Tout passe par PC.piece.peintures(V), complétée ici (ou PC.murs.monter(V)).
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {};
const LUMIERE_VERRIERE = { x: -240, y: 190, z: 20, r: 270, c: [.5, .7, .92], f: .3, toujours: 1 };
const MURS = PC.murs = { LUMIERE_VERRIERE,
  monter(V) { if (V.lampes.length < 4 && !V.lampes.includes(LUMIERE_VERRIERE)) V.lampes.push(LUMIERE_VERRIERE); V.perdreTout(); return true; } };
if (PC.piece) { const avant = PC.piece.peintures, G = PC.piece.GLSL;
  PC.piece.peintures = async (V) => { const ok = await avant.call(PC.piece, V); MURS.monter(V); return ok; };
  /* le dehors, éclairci et rafraîchi : ce côté-là donne le jour */
  if (G && G.dehors.includes('return texture(uPaysage')) G.dehors = G.dehors.replace(/return (texture\(uPaysage[^;]*)\.rgb;/, 'vec3 t = $1.rgb; return mix(t, vec3(.90, .96, 1.), .24);'); }
})(typeof window !== 'undefined' ? window : globalThis);
