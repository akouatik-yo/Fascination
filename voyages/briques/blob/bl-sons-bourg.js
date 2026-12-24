/* Le Blob · les bruits de Saint-Flocon et la musique de série Z de la bande-annonce. Tout est calculé d'avance (moteur commun),
   muet tant que le son n'est pas allumé. Branché sur les événements de la partie ; joue par BL.coquille.hote.son. */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {}, TAU = Math.PI * 2;
/* une recette : f(d, taux, alea) remplit, puis on met la crête à sa place et on adoucit les deux bouts */
const rec = (duree, crete, taux, f) => ({ duree, variantes: 1, taux, calcul(T, tx, i, o) { const d = T[0]; f(d, tx, o.alea); let m = 0; for (let n = 0; n < d.length; n++) m = Math.max(m, Math.abs(d[n])); const k = m > 0 ? crete / m : 0, a = Math.round(tx * .003), z = Math.round(tx * .03); for (let n = 0; n < d.length; n++) d[n] *= k * Math.min(1, n / a, (d.length - 1 - n) / z); } });
/* ajoute un son de t0 à t0+dur : fréquence f(u), enveloppe env(u en s), harmoniques h */
const voix = (d, tx, t0, dur, f, env, h = [1], vib = 0, vitVib = 6) => { let p = 0; const n0 = Math.round(t0 * tx), n1 = Math.min(d.length, Math.round((t0 + dur) * tx)); for (let n = n0; n < n1; n++) { const u = (n - n0) / tx; p += TAU * f(u) * (1 + vib * Math.sin(TAU * vitVib * u)) / tx; let s = 0; for (let k = 0; k < h.length; k++) if (h[k]) s += h[k] * Math.sin(p * (k + 1)); d[n] += s * env(u) * Math.min(1, (dur - u) * 30); } };
const chute = (a, tau, att = .004) => (u) => a * Math.min(1, u / att) * Math.exp(-u / tau);
/* bruit filtré : gr (grave) et ai (aigu) entre 0 et 1 */
const souffle = (d, tx, al, t0, dur, gr, ai, env) => { let a = 0, b = 0; const n0 = Math.round(t0 * tx), n1 = Math.min(d.length, Math.round((t0 + dur) * tx)); for (let n = n0; n < n1; n++) { const u = (n - n0) / tx, w = al() * 2 - 1; a += ai * (w - a); b += gr * (a - b); d[n] += (a - b) * env(u) * Math.min(1, (dur - u) * 30); } };

/* les instruments de série Z */
const scie = (d, tx, t, dur, f0, f1, a) => voix(d, tx, t, dur, (u) => f0 + (f1 - f0) * Math.min(1, u / (dur * .45)), (u) => a * Math.min(1, u / .18, (dur - u) / .25), [1, .18, .07], .018, 5.6);
const basse = (d, tx, t, f, a = .5) => voix(d, tx, t, .55, () => f, chute(a, .22, .006), [1, .55, .28, .12]);
const cuivres = (d, tx, t, dur, notes, a) => { for (const f of notes) for (const k of [.997, 1.004]) voix(d, tx, t, dur, (u) => f * k * (1 - .03 * Math.exp(-u * 30)), (u) => a * Math.min(1, u / .04) * (.65 + .35 * Math.exp(-u * 3)) * Math.min(1, (dur - u) / .2), [1, .6, .42, .3, .2, .12]); };
const cymbale = (d, tx, al, t, dur, a) => souffle(d, tx, al, t, dur, .45, .95, chute(a, dur * .3, .002));
const timbale = (d, tx, t, a) => voix(d, tx, t, .6, (u) => 62 + 40 * Math.exp(-u * 18), chute(a, .18), [1, .3]);
const tinte = (d, tx, t, f, a) => { for (const [k, g, tau] of [[1, 1, .28], [1.52, .6, .2], [2.31, .35, .12]]) voix(d, tx, t, .8, () => f * k, chute(a * g, tau, .001)); };

const R4 = 73.4, LA = 110, SIb = 116.5, SOL = 98, FA = 87.3;
BL.sons = Object.assign(BL.sons || {}, {
  /* la gélatine */
  'bl-bg-succion': rec(.8, .6, 32000, (d, tx, al) => { voix(d, tx, 0, .6, (u) => 70 + 420 * u * u * u * 4, (u) => Math.min(1, u * 8) * (1 - u / .62), [1, .3], .12, 17); souffle(d, tx, al, 0, .62, .03, .18, (u) => .9 * u); voix(d, tx, .6, .18, (u) => 320 - 900 * u, chute(1, .05)); }),
  'bl-bg-tremble': rec(1.6, .55, 24000, (d, tx) => voix(d, tx, 0, 1.6, (u) => 82 + 22 * Math.sin(TAU * 7.5 * u) * Math.exp(-u * 1.6), (u) => (1 + .6 * Math.sin(TAU * 7.5 * u)) * Math.exp(-u * 2.2) * Math.min(1, u * 60), [1, .5, .2])),
  'bl-bg-claque': rec(.35, .7, 32000, (d, tx, al) => { souffle(d, tx, al, 0, .09, .04, .6, chute(1.4, .018, .001)); voix(d, tx, .004, .3, (u) => 190 * Math.exp(-u * 9) + 55, chute(1, .07), [1, .4]); souffle(d, tx, al, .03, .3, .02, .12, chute(.5, .08)); }),
  /* le bourg */
  'bl-bg-klaxon': rec(.8, .45, 24000, (d, tx) => { for (const [t, dur] of [[0, .22], [.3, .42]]) for (const f of [311, 392]) voix(d, tx, t, dur, () => f, (u) => Math.min(1, u * 120, (dur - u) * 40), [1, .7, .45, .3, .2]); }),
  'bl-bg-cloche': rec(3.2, .55, 16000, (d, tx) => { for (const t of [0, 1.05]) for (const [k, g, tau] of [[1, 1, 1], [2.02, .35, .45], [2.76, .18, .25], [.5, .5, 1.2]]) voix(d, tx, t, 2.1, (u) => 262 * k * (1 + .004 * Math.sin(u * 19)), chute(g, tau, .02)); let a = 0; for (let n = 0; n < d.length; n++) d[n] = a += .22 * (d[n] - a); /* dans le ventre : étouffée */ }),
  'bl-bg-cuillere': rec(.9, .4, 32000, (d, tx) => { tinte(d, tx, 0, 2480, 1); tinte(d, tx, .13, 2950, .45); }),
  'bl-bg-ampoules': rec(1, .35, 32000, (d, tx, al) => { for (let k = 0; k < 9; k++) { const t = k * .085 + al() * .03; tinte(d, tx, Math.min(t, .8), 3200 + al() * 2400, .25 + al() * .3); souffle(d, tx, al, t, .02, .4, .9, chute(.5, .004, .001)); } voix(d, tx, 0, 1, () => 100, (u) => .12 * Math.min(1, u * 9, (1 - u) * 4), [1, .6, .5]); }),
  'bl-bg-volets': rec(.7, .6, 32000, (d, tx, al) => { for (const t of [0, .14, .21]) { souffle(d, tx, al, t, .08, .05, .35, chute(1, .014, .001)); voix(d, tx, t, .12, () => 172, chute(.8, .025), [1, .5, .4]); } }),
  'bl-bg-foule': rec(1.8, .4, 24000, (d, tx, al) => { for (let k = 0; k < 26; k++) { const t = al() * 1.25, f = 260 + al() * 420, dur = .14 + al() * .3, mont = al() < .5 ? .5 : -.25; voix(d, tx, t, dur, (u) => f * (1 + mont * u / dur), (u) => Math.sin(Math.PI * Math.min(1, u / dur)) * (.3 + al() * .02), [1, .7, .55, .2], .03, 9); souffle(d, tx, al, al() * 1.6, .03, .1, .4, chute(.6, .006, .001)); } }),
  /* la bande-annonce, un morceau par coupe : on peut ainsi la passer sans laisser de musique courir */
  'bl-bg-film-caisse': rec(3, .6, 22050, (d, tx, al) => { scie(d, tx, 0, 2.95, 293, 440, .5); basse(d, tx, .2, R4); basse(d, tx, 1.3, R4); basse(d, tx, 2.2, LA / 2 * 1.06, .4); cymbale(d, tx, al, 2.2, .8, .12); }),
  'bl-bg-film-annonce': rec(2, .72, 22050, (d, tx, al) => { timbale(d, tx, 0, .9); cuivres(d, tx, 0, .42, [146.8, 174.6, 220], .14); cuivres(d, tx, .5, 1.4, [138.6, 174.6, 207.7, 277.2], .13); cymbale(d, tx, al, .5, 1.4, .4); timbale(d, tx, .5, .9); }),
  'bl-bg-film-plan1': rec(3.5, .66, 22050, (d, tx, al) => { [R4, LA, R4 * 2, LA, SIb, LA, SOL, FA].forEach((f, i) => basse(d, tx, i * .437, f)); scie(d, tx, 0, 1.75, 440, 587, .33); scie(d, tx, 1.75, 1.7, 587, 554, .33); cymbale(d, tx, al, 0, .9, .25); }),
  'bl-bg-film-plan2': rec(3.5, .68, 22050, (d, tx, al) => { [SOL, SIb, R4 * 2, SIb, SOL, SIb, LA, SOL].forEach((f, i) => basse(d, tx, i * .437, f)); scie(d, tx, 0, 1.75, 392, 466, .33); scie(d, tx, 1.75, 1.7, 466, 659, .36); cuivres(d, tx, 2.62, .3, [196, 233, 294], .09); cymbale(d, tx, al, 0, .7, .2); }),
  'bl-bg-film-plan3': rec(3.5, .72, 22050, (d, tx, al) => { [R4, R4 * 2, R4, R4 * 2, SIb, SIb, SIb, SIb].forEach((f, i) => basse(d, tx, i * .437, f)); for (let i = 0; i < 4; i++) timbale(d, tx, i * .874, .5); cuivres(d, tx, 0, .5, [146.8, 220, 293.7], .11); cuivres(d, tx, 1.75, .5, [155.6, 233, 311], .11); scie(d, tx, .5, 2.9, 698, 880, .3); cymbale(d, tx, al, 0, 1, .28); }),
  'bl-bg-film-plan4': rec(3.5, .76, 22050, (d, tx, al) => { for (let i = 0; i < 16; i++) basse(d, tx, i * .218, i < 8 ? LA : LA * 1.06, .35); for (let i = 0; i < 20; i++) timbale(d, tx, 2.2 + i * .06, .1 + i * .025); scie(d, tx, 0, 3.4, 554, 1108, .36); cuivres(d, tx, 1.75, 1.6, [220, 277.2, 329.6], .08); cymbale(d, tx, al, 2.3, 1.2, .3); }),
  'bl-bg-film-gag': rec(2.3, .42, 22050, (d, tx) => { basse(d, tx, 0, LA, .4); basse(d, tx, .5, R4, .4); tinte(d, tx, 1.25, 2350, .25); scie(d, tx, 1.3, .95, 880, 587, .2); }),
  'bl-bg-film-titre': rec(2.6, .78, 22050, (d, tx, al) => { timbale(d, tx, 0, 1); cymbale(d, tx, al, 0, 2.4, .5); cuivres(d, tx, 0, 2.4, [146.8, 185, 220, 293.7, 370], .1); basse(d, tx, 0, R4, .7); scie(d, tx, .1, 2.4, 587, 740, .3); }),
});

/* ── branché sur la partie ── */
const BRUITS = { cran: [['bg-tremble', .7]], habitant_avale: [['bg-succion', .55], ['bg-foule', .45]], habitant_ressort: [['bg-claque', .5]], train_avale: [['bg-succion', .8], ['bg-klaxon', .4]], silo: [['bg-succion', .6], ['bg-tremble', .4]], horloge_sonne: [['bg-cloche', .6]], cuillere_1: [['bg-cuillere', .4]], cuillere_2: [['bg-cuillere', .5]], volets: [['bg-volets', .5]], projecteur: [['bg-ampoules', .3]], sel: [['bg-tremble', .5]], froid: [['bg-tremble', .45]], division: [['bg-succion', .45]], fusion: [['bg-claque', .55]], sur_toit: [['bg-tremble', .6], ['bg-foule', .5]], enseigne_cassee: [['bg-claque', .6], ['bg-ampoules', .6]], enseigne_entiere: [['bg-ampoules', .5]], maire: [['bg-foule', .5]], egout: [['bg-succion', .4]] };
BL.sonsBourg = (nom, p) => { const h = BL.coquille && BL.coquille.hote; if (h) h.son(nom, Object.assign({ vitesse: 1 }, p)); };
const jeu0 = BL.jeu;
if (jeu0) BL.jeu = function (o) { const j = jeu0.apply(this, arguments); j.ecouter((e) => { if (e.genre === 'evenement') for (const [n, gain] of BRUITS[e.e.type] || []) BL.sonsBourg(n, { gain, vitesse: .94 + Math.random() * .12 }); else if (e.genre === 'salle') BL.sonsBourg('bg-ampoules', { gain: .5 }); }); return j; };
})(typeof window !== 'undefined' ? window : globalThis);
