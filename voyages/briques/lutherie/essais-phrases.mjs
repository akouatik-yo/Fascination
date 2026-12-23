/* La Lutherie — essais-phrases.mjs : une phrase courte par instrument, jouée par le vrai moteur (node essais-son.mjs --wav dossier). */
import { createRequire } from 'node:module'; const req = createRequire(import.meta.url); req('./lu-processeur.js'); req('./lu-son.js'); const G = globalThis.LU.gamme, d = (n) => G.degre(n);
/** petite portée : p.voix(modele, réglages) → {attaque, regler, lacher} datés */
export function portee() { const l = []; let id = 0; return { l, voix(modele, r) { const i = ++id; l.push({ c: 'voix', id: i, modele, r: { ...r } }); const o = { attaque: (t, r) => (l.push({ c: 'attaque', id: i, t, r }), o), regler: (t, r) => (l.push({ c: 'regler', id: i, t, r }), o), lacher: (t, d) => (l.push({ c: 'lacher', id: i, t, d }), o), courbe(t0, t1, f, pas = 0.016) { for (let t = t0; t <= t1; t += pas) l.push({ c: 'regler', id: i, t, r: f((t - t0) / (t1 - t0), t) }); return o; } }; return o; } }; }
const sin = Math.sin, PI = Math.PI;
export const PHRASES = {
  arche: { d: 17, piece: 'atelier', f(p) {
    const S = {}; for (let n = -5; n <= 9; n++) S[n] = p.voix('corde', { f: d(n), timbre: n < -2 ? 'grave' : 'boyau', pan: n / 14 });
    const mel = [[0, 0, .5], [.42, 2, .4], [.84, 4, .55], [1.26, 7, .7], [2.1, 5, .45], [2.52, 4, .4], [2.94, 2, .5], [3.36, 0, .35]]; for (const [t, n, f] of mel) S[n].attaque(.1 + t, { force: f, position: .22 + .1 * sin(t * 3), ongle: .2 });
    S[-5].attaque(.1, { force: .55, position: .3 }); S[-3].attaque(1.78, { force: .5, position: .3 }); S[-5].attaque(3.4, { force: .45 }); for (let k = 0; k < 6; k++) S[[-5, -2, 0, 2, 4, 7][k]].attaque(4.3 + k * .045, { force: .35 + k * .05, position: .4 });
    // l'archet traverse la corde grave puis chante
    S[-3].courbe(6, 9.2, (u) => ({ archet: .75 * sin(PI * u) * (1 + .1 * sin(u * 9)), position: .15 + .2 * u, pression: .35 + .4 * u })); S[-3].regler(9.22, { archet: 0 }); S[4].courbe(7.4, 10.4, (u) => ({ archet: -.6 * Math.pow(sin(PI * u), .7), position: .2, pression: .5, f: d(4) * (1 + .003 * sin(u * 95) * Math.min(1, u * 3)) })); S[4].regler(10.42, { archet: 0, f: d(4) });
    // harmoniques aux nœuds, puis le vent
    [[10.6, 0, 1 / 2], [11.0, 2, 1 / 3], [11.4, 0, 1 / 4], [11.8, 4, 1 / 2]].forEach(([t, n, pos]) => { S[n].regler(t - .01, { touche: { position: pos, force: .5 } }).attaque(t, { force: .7, position: pos * .47 }).regler(t + .14, { touche: null }); });
    for (const n of [-5, -2, 0, 2]) S[n].courbe(12.3, 15.2, (u) => ({ vent: Math.pow(sin(PI * u), 1.2) * (.5 + .12 * n / 5) }), .05).regler(15.22, { vent: 0 });
  } },
  verres: { d: 15, piece: 'salle', f(p) {
    const V = {}; for (const n of [3, 5, 7, 8, 9, 10, 12]) V[n] = p.voix('verre', { f: d(n), taille: .7 - n / 30, pan: (n - 7) / 8 }); V[7].attaque(.1, { force: .5 }); V[10].attaque(.35, { force: .4 }); V[12].attaque(.6, { force: .35 });
    const jeu = (n, a, b, f) => V[n].courbe(a, b, (u) => ({ frotte: f * Math.pow(sin(PI * Math.min(1, u * .98 + .02)), .5), pression: .45 + .2 * sin(u * 4) }), .03).regler(b + .02, { frotte: 0 });
    jeu(5, 1.2, 3.4, .6); jeu(7, 2.4, 4.6, .55); jeu(8, 3.7, 5.6, .7); jeu(10, 4.9, 7.4, .6); jeu(3, 5.0, 9.0, .6); jeu(7, 6.4, 9.2, .5); jeu(9, 7.6, 9.8, .65);
    const e = p.voix('eau', { pan: .2 }); e.courbe(9.6, 11.6, (u) => ({ debit: .8 * sin(PI * u), hauteur: .2 + .7 * u }), .05).regler(11.62, { debit: 0 }); V[8].courbe(9.8, 12.4, (u) => ({ frotte: .65 * sin(PI * u), f: d(8) * Math.pow(d(7) / d(8), Math.max(0, Math.min(1, u * 1.3 - .1))), eau: u }), .02).regler(12.42, { frotte: 0 }); e.attaque(12.6, { force: .5 }); e.attaque(13.0, { force: .35, f: 1400 });
  } },
  cailloux: { d: 13, piece: 'atelier', f(p) {
    const K = [1, 2, 3, 4, 5].map((k) => p.voix('formants', { voix: 'galet' + k, pan: (k - 3) / 3 })), ch = p.voix('formants', { voix: 'alto', pan: 0 });
    const mel = [[0, 5], [.45, 7], [.9, 8], [1.35, 7], [1.8, 5]]; for (const [t, n] of mel) ch.attaque(.1 + t, { f: d(n), force: .5, voyelle: 'm', duree: .36 });
    K[0].attaque(2.4, { respire: .5 }); K[0].attaque(3.0, { f: d(-5), force: .7, consonne: 'm', voyelle: 'ô', duree: 1.3 }); const syl = [['p', 'a'], ['m', 'o'], ['l', 'é'], ['b', 'ou'], ['d', 'a']];
    mel.forEach(([t, n], i) => { K[1].attaque(4.7 + t * .9, { f: d(n - 5) * (1 + .012 * sin(i * 5)), force: .6, consonne: syl[i][0], voyelle: syl[i][1], duree: .34 }); K[2].attaque(4.75 + t * .9 + .03 * i, { f: d(n - 3), force: .5, consonne: ['r', 'l', 'n', 'v', 'm'][i], voyelle: ['é', 'a', 'i', 'o', 'a'][i], duree: .4 }); });
    K[4].attaque(5.0, { f: d(-7), force: .8, consonne: 'g', voyelle: 'o', duree: .5 }); K[4].attaque(5.9, { f: d(-5), force: .8, consonne: 'b', voyelle: 'eu', duree: .7 }); for (let i = 0; i < 6; i++) K[3].attaque(7.2 + i * .16, { f: d([5, 7, 8, 10, 8, 12][i]), force: .55, consonne: 'tktktd'[i], voyelle: 'ia'[i & 1], duree: .11 });
    [[-5, 'ô'], [-1, 'a'], [2, 'è'], [5, 'ou'], [-8, 'o']].forEach(([n, v], i) => K[i].attaque(8.7 + i * .06, { f: d(n), force: .7, consonne: 'mpvlb'[i], voyelle: v, duree: 2.2 + .15 * i })); const g = p.voix('galet', { f: 620 }); g.attaque(11.6, { force: .7 }); g.attaque(11.8, { force: .4 });
  } },
  ombres: { d: 13, piece: 'nef', f(p) {
    const a = G.accord(5, 0), V = a.map((f, i) => p.voix('formants', { voix: i ? (i > 3 ? 'soprano' : 'choral') : 'basse', f, pan: [0, -.5, .5, -.25, .3][i] })); V.forEach((v, i) => v.courbe(.2 + i * .8, 8.5 - i * .3, (u) => ({ chant: .75 * Math.pow(sin(PI * u), .45), voyelle: .12 + .55 * (.5 - .5 * Math.cos(2 * PI * u * (1 + i * .13))), effort: .3 + .3 * sin(PI * u) }), .05).lacher(8.6 - i * .3, .5));
    const b = [-1, 1, 3, 6, 8].map(d); V.forEach((v, i) => v.attaque(9.2 + i * .05, { f: b[i], force: .55, consonne: i % 2 ? 'l' : 'm', voyelle: 'a', duree: 2.2 }));
  } },
  carillon: { d: 15, piece: 'salle', f(p) {
    const por = [10, 12, 14, 15, 17].map((n, i) => p.voix('porcelaine', { f: d(n), pan: (i - 2) / 4 })), boi = [0, 1, 2, 3, 4, 5].map((n) => p.voix('lame', { f: d(n), pan: -.5 })), cui = [-5, -3, 0, 2, 4, 5].map((n) => p.voix('tube', { f: d(n), pan: .4 })), coq = [12, 14, 16].map((n) => p.voix('coquillage', { f: d(n), pan: .1 })), clo = p.voix('cloche', { f: d(0) });
    [0, 2, 1, 4, 3, 2].forEach((k, i) => por[k].attaque(.1 + i * .28, { force: .35 + .1 * (i % 3), durete: .6 })); [0, 2, 4, 5, 4, 3, 1, 0].forEach((k, i) => boi[k].attaque(2.0 + i * .24, { force: .7 - .04 * i })); [0, 2, 3, 5, 4].forEach((k, i) => cui[k].attaque(4.1 + i * .42, { force: .5 })); [0, 1, 2, 1].forEach((k, i) => coq[k].attaque(6.2 + i * .3, { force: .4 + .1 * i })); clo.attaque(7.5, { force: .6 });
    for (let k = 0; k < 6; k++) { const T = 5.2 / (7 + k); for (let i = 0; i * T < 5.3; i++) { (i & 1 ? cui : boi)[k].attaque(8.0 + i * T, { force: .42 }); } }      // vague de pendules
  } },
  grognon: { d: 12, piece: 'atelier', f(p) {
    const c = p.voix('cuivre', {}), s = p.voix('souffle', { type: 'soufflet' }); s.attaque(.05, { force: .5 }); c.attaque(.5, { f: d(-5), force: .35, duree: .5, levres: -.35 }); c.attaque(1.3, { f: d(-5), force: .5, duree: .35, levres: .5 }).regler(1.45, { levres: 0 });
    [[2.1, 0, .28], [2.45, 2, .28], [2.8, 4, .5], [3.45, 2, .25], [3.8, 0, .7]].forEach(([t, n, l]) => c.attaque(t, { f: d(n), force: .6, duree: l, levres: 0 })); c.courbe(4.9, 6.6, (u) => ({ souffle: .5 + .5 * u, f: d(0), levres: u < .7 ? 0 : (u - .7) * 3, sourdine: .5 + .5 * sin(u * 22), grogne: u > .5 ? .5 : 0 }), .02).regler(6.62, { souffle: 0, levres: 0, sourdine: 0, grogne: 0 });
    s.attaque(7.0, { force: .6 }); [[7.6, 0], [7.9, 2], [8.2, 4], [8.5, 7]].forEach(([t, n], i) => c.attaque(t, { f: d(n), force: .55 + .13 * i, duree: i < 3 ? .24 : 1.3, levres: 0 })); c.regler(9.6, { grogne: .8 }).regler(9.95, { grogne: 0 });
  } },
  manege: { d: 20, piece: 'atelier', f(p) {
    const s = p.voix('shepard', {}); for (let i = 0; i < 14; i++) s.attaque(.1 + i * .3, { hauteur: 2 + i * 2, force: .6, duree: 1.2 }); s.regler(4.5, { marche: .6, hauteur: 30, vitesse: 3 }).regler(7.2, { vitesse: -3 }).regler(8.8, { marche: 0 }); s.attaque(9.3, { hauteur: 2, force: .7 }); s.attaque(9.9, { hauteur: 8, force: .7 });
    const r = p.voix('risset', { f: d(5) }); r.regler(10.6, { marche: .8, vitesse: .22, pouls: 2 }).regler(15.4, { marche: 0 }); const f = p.voix('fantome', { f: d(2) }); f.regler(15.6, { jeu: .7 }); for (let k = 0; k < 4; k++) f.regler(16.3 + k * .5, { tirettes: Array.from({ length: 10 }, (_, i) => (i > k ? 1 : 0)) }); f.regler(18.2, { tirettes: Array(10).fill(1) }).regler(18.9, { jeu: 0 });
  } },
  billes: { d: 13, piece: 'atelier', f(p) {
    const L = [0, 2, 4, 5, 7, 9].map((n, i) => p.voix('lame', { matiere: i % 2 ? 'metal' : 'bois', f: d(n + 2), pan: (i - 3) / 4 })), C = [10, 12].map((n) => p.voix('cloche', { matiere: 'argent', f: d(n) })), K = [-3, 0, 2].map((n) => p.voix('corde', { f: d(n), timbre: 'metal' })), a = p.voix('bille', { surface: 'bois', gain: .7 });
    for (let b = 0; b < 3; b++) { const t0 = .1 + b * 3.4; a.courbe(t0, t0 + .7, (u) => ({ roule: .15 + .7 * u }), .03).regler(t0 + .72, { roule: 0 }); let t = t0 + .75, h = 1; for (let i = 0; i < 6; i++) { L[(i + b) % 6].attaque(t, { force: .75 * h, durete: .8 }); a.attaque(t, { force: .6 * h }); t += .30 + .04 * ((i * 7 + b) % 5); h *= .93; } C[b % 2].attaque(t, { force: .6, durete: .9 }); let v = .62, dt = .34; t += dt; for (let i = 0; i < 9; i++) { K[b].attaque(t, { force: v, position: .1 + .04 * i, ongle: 1 }); dt *= .74; v *= .76; t += dt; } }
  } },
  orage: { d: 15, piece: 'nef', f(p) {
    const M = [0, 2, 4, 7, 9].map((n, i) => p.voix('meduse', { f: d(n), pan: (i - 2) / 2.5 })), v = p.voix('souffle', { type: 'vent' }); v.courbe(0, 14, (u) => ({ souffle: .25 * sin(PI * u), hauteur: .3 + .3 * sin(u * 7) }), .1).regler(14.1, { souffle: 0 });
    M.forEach((m, i) => m.courbe(.5 + i * .9, 11 - i * .4, (u, t) => ({ chant: .6 * Math.pow(sin(PI * u), .7) * (.6 + .4 * sin(t * 1.7 + i)), lueur: .3 + .5 * sin(PI * u) }), .05).regler(11.1 - i * .4, { chant: 0 })); for (let i = 0; i < 7; i++) M[(i * 2) % 5].attaque(6 + i * .55, { force: .7 }); M[2].courbe(9, 11, (u) => ({ f: d(4) * Math.pow(d(5) / d(4), .5 - .5 * Math.cos(PI * u)) }), .03);
  } },
  boite: { d: 13, piece: 'atelier', f(p) {
    const P = {}; const v = (n) => P[n] || (P[n] = p.voix('peigne', { f: d(n), pan: (n - 12) / 14 })); const A = [10, 12, 14, 15, 14, 12, 14, 10, 9, 10, 12, 17, 15, 14, 12, 10], B = [0, 5, 2, 7, 3, 8, 0, 5]; let t = .1; for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const h = .27 * (1 + .10 * sin((i + r * 16) / 5)) * (r && i > 11 ? 1 + (i - 11) * .22 : 1); v(A[i]).attaque(t, { force: .62 - .08 * (i % 2) }); if (i % 2 === 0) v(B[i / 2]).attaque(t + .006, { force: .5 }); if (r && i % 4 === 3) v(A[i] + 5).attaque(t + h / 2, { force: .35 }); t += h; }
  } },
};
export function concert(p) {   // quatre chaises à la fois : la densité
  let k = 0; for (const n of ['arche', 'verres', 'ombres', 'boite']) { const q = portee(); PHRASES[n].f(q); for (const m of q.l) p.l.push({ ...m, id: m.id == null ? m.id : m.id + 1000 * k }); k++; }
}
