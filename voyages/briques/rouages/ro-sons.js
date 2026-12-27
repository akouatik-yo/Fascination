/* Le Temps des rouages — les sons, tous fabriqués par le code (briques/son/moteur-son.js : calculés d'avance, voix comptées, limiteur).
   Le tic et le tac calés sur l'échappement et différents ; le cliquetis d'une denture proche, une dent après l'autre ; le frémissement
   des grandes roues ; les timbres de bronze pour les quarts et les heures ; les bruits des serrures (RO.dire('son', …)).
   Muet à l'ouverture. RO.sons : basculer() · actif() · jouer(nom, opt) · recettes (calcul pur, rendu aussi hors navigateur). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const TAU = 2 * Math.PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const normer = (L, c) => { let m = 0; for (const d of L) for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (const d of L) for (let i = 0; i < d.length; i++) d[i] *= c / m; };
const rec = (duree, variantes, calcul) => ({ duree, variantes, taux: 32000, calcul });
/* partiels amortis : [fréquence, amplitude, temps de chute] */
function frappe(d, taux, t0, partiels, att) { const i0 = Math.round(t0 * taux); for (const [f, a, tau] of partiels) { if (f > taux * 0.46) continue; const n = Math.min(d.length - i0, Math.round(tau * 7 * taux)), w = TAU * f / taux; for (let j = 0; j < n; j++) { const t = j / taux; d[i0 + j] += a * Math.sin(w * j) * Math.exp(-t / tau) * Math.min(1, t / (att || 0.0008)); } } }
/* un choc sec : un souffle très bref, filtré */
function choc(d, taux, h, t0, a, tau, k) { const i0 = Math.round(t0 * taux), n = Math.min(d.length - i0, Math.round(tau * 7 * taux)); let x = 0, y = 0; for (let j = 0; j < n; j++) { x += (h.alea() * 2 - 1 - x) * k; y += (x - y) * 0.08; d[i0 + j] += (x - y) * a * Math.exp(-j / taux / tau); } }
/* l'échappement d'une grande horloge : la dent tombe sur la palette, le bâti de bois et de laiton répond */
const battement = (f, corps) => rec(0.34, 4, (L, taux, i, h) => { const d = L[0], g = f * h.ra(0.97, 1.03);
  choc(d, taux, h, 0.001, 1.1, 0.0022, 0.7); frappe(d, taux, 0.001, [[2140 * g, 0.34, 0.010], [3480 * g, 0.2, 0.006], [5230 * g, 0.09, 0.004], [860 * g, 0.3, 0.018], [corps * g, 0.55, 0.045], [corps * 2.31 * g, 0.2, 0.03]], 0.0004);
  choc(d, taux, h, 0.036 + 0.004 * i, 0.3, 0.0016, 0.55); frappe(d, taux, 0.036 + 0.004 * i, [[2760 * g, 0.09, 0.006]]); normer(L, 0.62); });
/* un timbre de bronze : les partiels d'une cloche, les graves plus longs, un léger battement */
const timbre = (f0, duree) => rec(duree, 2, (L, taux, i, h) => { const d = L[0], f = f0 * h.ra(0.999, 1.001), T = duree / 5;
  const P = [[0.5, 0.34, 1.25], [1, 1, 1], [1.0035, 0.5, 1.1], [1.19, 0.5, 0.75], [1.5, 0.22, 0.55], [2, 0.46, 0.5], [2.006, 0.2, 0.55], [2.74, 0.2, 0.3], [3, 0.16, 0.24], [4.07, 0.09, 0.14], [5.43, 0.05, 0.08]];
  frappe(d, taux, 0.002, P.map(([r, a, k]) => [f * r, a, T * k]), 0.002); choc(d, taux, h, 0.002, 0.5, 0.004, 0.35);
  for (let j = 0; j < d.length; j++) d[j] *= 1 - lisse(duree * 0.75, duree, j / taux); normer(L, 0.6); });
const clic = rec(0.09, 5, (L, taux, i, h) => { const d = L[0], f = h.ra(0.8, 1.25); choc(d, taux, h, 0.0005, 0.7, 0.0015, 0.8); frappe(d, taux, 0.0008, [[2900 * f, 0.3, 0.008], [4700 * f, 0.18, 0.005], [1250 * f, 0.22, 0.012]], 0.0003); normer(L, 0.4); });
const fremi = rec(1.8, 3, (L, taux, i, h) => { const d = L[0]; let t = 0.02; while (t < 1.7) { const e = Math.sin(Math.PI * t / 1.75), f = h.ra(0.7, 1.3); choc(d, taux, h, t, 0.25 * e, 0.003, 0.18); frappe(d, taux, t, [[340 * f, 0.10 * e, 0.035], [910 * f, 0.04 * e, 0.018]], 0.002); t += h.ra(0.028, 0.075); } normer(L, 0.3); });
/* serrures */
/* le frottement arrive des dizaines de fois par seconde : une seule voix en boucle, dont le volume suit la vitesse */
const frottement = Object.assign(rec(1.6, 1, (L, taux, i, h) => { const d = L[0]; let a = 0, b = 0, g = 0.6, but = 0.6; for (let j = 0; j < d.length; j++) { if (j % 480 === 0) but = h.ra(0.35, 1); g += (but - g) * 0.01; a += (h.alea() * 2 - 1 - a) * 0.3; b += (a - b) * 0.05; d[j] = (a - b) * g * (h.alea() < 0.004 ? 3 : 1); } normer(L, 0.25); }), { boucle: 0.25 });
const declic = rec(0.14, 3, (L, taux, i, h) => { const d = L[0], f = h.ra(0.94, 1.06); choc(d, taux, h, 0.001, 0.6, 0.0012, 0.85); frappe(d, taux, 0.001, [[3600 * f, 0.4, 0.012], [6100 * f, 0.2, 0.007], [2050 * f, 0.2, 0.016]], 0.0003); normer(L, 0.35); });
const accroche = rec(0.3, 3, (L, taux, i, h) => { const d = L[0], f = h.ra(0.94, 1.06); choc(d, taux, h, 0.001, 0.9, 0.003, 0.6); frappe(d, taux, 0.001, [[1500 * f, 0.5, 0.025], [2630 * f, 0.3, 0.018], [420 * f, 0.4, 0.035]], 0.0004); normer(L, 0.6); });
const retombee = rec(0.4, 3, (L, taux, i, h) => { const d = L[0]; for (let k = 0; k < 4; k++) { const t = 0.004 + k * k * 0.012 + h.ra(0, 0.006), a = 1 - k * 0.2; choc(d, taux, h, t, 0.7 * a, 0.002, 0.6); frappe(d, taux, t, [[h.ra(1100, 1900), 0.3 * a, 0.014], [h.ra(500, 700), 0.3 * a, 0.02]]); } normer(L, 0.55); });
const pene = rec(0.7, 3, (L, taux, i, h) => { const d = L[0], f = h.ra(0.92, 1.08); choc(d, taux, h, 0.002, 1, 0.012, 0.25); frappe(d, taux, 0.002, [[92 * f, 1, 0.09], [185 * f, 0.6, 0.07], [640 * f, 0.25, 0.05], [1480 * f, 0.12, 0.04]], 0.002); choc(d, taux, h, 0.09, 0.35, 0.004, 0.5); normer(L, 0.75); });
const volant = rec(0.5, 3, (L, taux, i, h) => { const d = L[0]; let a = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; a += (h.alea() * 2 - 1 - a) * 0.06; d[j] = a * Math.sin(Math.PI * t / 0.5) * 0.7; } for (let k = 0; k < 5; k++) { const t = 0.04 + k * 0.09; choc(d, taux, h, t, 0.35, 0.002, 0.5); frappe(d, taux, t, [[h.ra(700, 820), 0.14, 0.02]]); } normer(L, 0.4); });
const masse = rec(2.4, 2, (L, taux, i, h) => { const d = L[0]; let a = 0, b = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; a += (h.alea() * 2 - 1 - a) * 0.025; b += (a - b) * 0.004; d[j] = (a - b) * Math.sin(Math.PI * borne(t / 2.3, 0, 1)) * 2.4; } frappe(d, taux, 1.85, [[48, 0.9, 0.16], [96, 0.5, 0.12], [210, 0.15, 0.08]], 0.004); normer(L, 0.7); });

/* pour les autres machines : la plume, le ressort, le pétale, la colle, la goutte, la tasse */
const plume = rec(0.2, 5, (L, taux, i, h) => { const d = L[0]; let a = 0, b = 0, g = 1; for (let j = 0; j < d.length; j++) { const t = j / taux; if (j % 160 === 0) g = h.ra(0.3, 1); a += (h.alea() * 2 - 1 - a) * 0.6; b += (a - b) * 0.22; d[j] = (a - b) * g * Math.sin(Math.PI * t / 0.2); } normer(L, 0.18); });
const ressort = rec(0.16, 4, (L, taux, i, h) => { const d = L[0], f = h.ra(0.9, 1.1); choc(d, taux, h, 0.001, 0.8, 0.002, 0.6); frappe(d, taux, 0.001, [[1180 * f, 0.4, 0.02], [2440 * f, 0.2, 0.012], [320 * f, 0.3, 0.03]], 0.0004); choc(d, taux, h, 0.05, 0.3, 0.0015, 0.6); normer(L, 0.4); });
const petale = rec(0.32, 4, (L, taux, i, h) => { const d = L[0]; let a = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; a += (h.alea() * 2 - 1 - a) * 0.12; d[j] = a * Math.pow(Math.sin(Math.PI * t / 0.32), 2) * (0.5 + 0.5 * h.alea()); } normer(L, 0.2); });
const colle = rec(0.2, 3, (L, taux, i, h) => { const d = L[0]; let p = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; p += TAU * (190 + 900 * Math.exp(-t * 60)) / taux; d[j] = Math.sin(p) * Math.exp(-t / 0.03) * Math.min(1, t / 0.002); } choc(d, taux, h, 0.002, 0.25, 0.006, 0.2); normer(L, 0.4); });
const goutte = rec(0.45, 4, (L, taux, i, h) => { const d = L[0], f = h.ra(0.9, 1.15); let p = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; p += TAU * f * (620 + 1500 * Math.min(1, t / 0.05)) / taux; d[j] = Math.sin(p) * Math.exp(-t / 0.07) * Math.min(1, t / 0.003); } normer(L, 0.35); });
const porcelaine = rec(0.8, 3, (L, taux, i, h) => { const d = L[0], f = h.ra(0.96, 1.04); choc(d, taux, h, 0.001, 0.5, 0.0015, 0.8); frappe(d, taux, 0.001, [[1870 * f, 0.6, 0.12], [3150 * f, 0.3, 0.08], [4720 * f, 0.18, 0.05], [1878 * f, 0.3, 0.14]], 0.0005); normer(L, 0.4); });

const recettes = { timbre: timbre(660, 2.4), bourdon: timbre(147, 6), plume, ressort, petale, colle, goutte, porcelaine, tic: battement(1.0, 236), tac: battement(0.83, 188), clic, fremi, quart: timbre(523.25, 3.2), quartBas: timbre(392, 3.4), heure: timbre(196, 5.5), frottement, declic, accroche, retombee, pene, volant, masse };

const S = RO.sons = { recettes };
let M = null, on = false;
const monter = () => { if (M) return M; M = window.MOTEUR_SON.page({ latence: 0.06, voix: 14, volume: 1, reverb: { niveau: 0.32, duree: 1.5, clarte: 0.3 } }); M.fabriquer(recettes); return M; };
const jouer = S.jouer = (nom, o) => (on && M ? M.jouer(nom, o) : false);
S.actif = () => on;
S.mesures = () => (M ? M.mesures() : null);
S.basculer = () => { if (typeof window === 'undefined' || !window.MOTEUR_SON) return false; const v = !on; if (v) monter(); on = M ? M.allumer(v) : false; if (on) { M.preparer(['tic', 'tac']); if (!S.prets) { S.prets = true; /* le reste ensuite, deux par deux, pour que le premier coup de chaque machine s'entende */ const L = Object.keys(recettes).filter((n) => n !== 'tic' && n !== 'tac'); const suite = () => { if (L.length) Promise.resolve(M.preparer(L.splice(0, 2))).then(() => setTimeout(suite, 120), () => {}); }; setTimeout(suite, 600); } } return on; };

/* à quelle distance écoute-t-on ? 1 = l'oreille sur l'échappement */
const oreille = () => { const Y = RO.voyage; if (!Y || !Y.cam || !Y.meca) return { pres: 0.3, pan: 0 };
  const c = Y.cam, p = Y.meca.pieces.find((q) => q.id === 'roue-echap'), a = p && Y.meca.arbres.find((q) => q.id === p.arbre), E = a ? [a.p[0], a.p[1], p.z] : [0, -530, -148];
  const d = Math.hypot(c.oeil[0] - E[0], c.oeil[1] - E[1], c.oeil[2] - E[2]), r = [c.vise[2] - c.oeil[2], 0, c.oeil[0] - c.vise[0]], n = Math.hypot(r[0], r[2]) || 1;
  return { pres: 1 - lisse(150, 3200, d), pan: borne(((E[0] - c.oeil[0]) * -r[0] + (E[2] - c.oeil[2]) * -r[2]) / n / (d || 1), -0.6, 0.6) }; };
if (RO.ecouter) {
  RO.ecouter('horloge', (x) => { if (!on || RO.vue !== 'horloge') return;
    const o = oreille();
    if (x.nom === 'tic') jouer(x.a ? 'tac' : 'tic', { gain: 0.3 + 0.85 * o.pres * o.pres, pan: o.pan, bus: o.pres > 0.6 ? 'pres' : 'moyen', groupe: 0 });
    else if (x.nom === 'coup') { if (x.a === 'quart') jouer(x.b % 2 ? 'quartBas' : 'quart', { gain: 0.8, pan: 0.25, bus: 'moyen', groupe: 0 }); else jouer('heure', { gain: 1.3, pan: -0.2, bus: 'moyen', groupe: 0 }); }
    else if (x.nom === 'saut') { if (Math.abs((RO.voyage.m && RO.voyage.m.vitesse) || 1) < 2000) jouer('accroche', { gain: 0.14 + 0.2 * o.pres, bus: 'moyen', vitesse: 0.85 }); }
    else if (x.nom === 'remontage') jouer('volant', { gain: 0.5 });
    else if (x.nom === 'blocage') jouer('accroche', { gain: 0.6, vitesse: 0.6 }); });
  let nappe = null, frot = 0, vit = 1, depuis = 1, gain = 0;
  RO.ecouter('pas', (dt) => { depuis += dt; if (!on || !M || !M.boucle) return; const but = depuis < 0.12 ? frot : 0; if (!nappe && !but) return; nappe = nappe || M.boucle('frottement', { gain: 0, bus: 'pres' });
    gain += (but - gain) * Math.min(1, dt * (but > gain ? 25 : 10)); if (gain < 0.001) gain = 0; nappe.regler({ gain, vitesse: vit }, 0.04); });
  RO.ecouter('son', (x) => { if (!on || !recettes[x.genre]) return;
    if (x.genre === 'frottement') { frot = borne(0.12 + 1.1 * (x.force === undefined ? 0.5 : x.force), 0, 1); vit = borne(x.hauteur || 1, 0.5, 2); depuis = 0; return; }
    jouer(x.genre, { gain: borne(0.15 + 0.85 * x.force, 0, 1), vitesse: borne(x.hauteur || 1, 0.5, 2), bus: 'pres', pan: (Math.random() - 0.5) * 0.3 }); });
  /* le cliquetis et le frémissement : la roue la plus proche du regard, une dent après l'autre */
  let roue = null, dent = 0, tRoue = 0, tClic = 0, tFremi = 1;
  RO.ecouter('pas', (dt) => {
    const Y = RO.voyage; if (!on || RO.vue !== 'horloge' || !Y || !Y.m) return;
    const c = Y.cam, d = Math.hypot(c.oeil[0] - c.vise[0], c.oeil[1] - c.vise[1], c.oeil[2] - c.vise[2]), pres = 1 - lisse(200, 2200, d);
    if ((tRoue -= dt) < 0) { tRoue = 0.6; let best = 1e9, q = null; const me = Y.m.mecanisme, A = new Map(me.arbres.map((a) => [a.id, a]));
      for (const p of me.pieces) { if (!p.dents) continue; const a = A.get(p.arbre); if (a.axe) continue; const u = Math.hypot(a.p[0] - c.vise[0], a.p[1] - c.vise[1], p.z - c.vise[2]) - p.module * p.dents / 2, v = Math.abs(Y.m.vitesseDe(p.id)) * p.dents / TAU; if (v > 0.05 && u < best) { best = u; q = p; } }
      roue = q; if (q) dent = Math.floor(Y.m.angle(q.id) * q.dents / TAU); }
    tClic -= dt;
    if (roue) { const k = Math.floor(Y.m.angle(roue.id) * roue.dents / TAU); if (k !== dent) { dent = k; if (tClic < 0 && pres > 0.05) { tClic = 0.11; jouer('clic', { gain: 0.3 * pres * pres, bus: 'pres', vitesse: borne(1.6 - roue.module * 0.12, 0.6, 1.5) }); } } }
    if ((tFremi -= dt) < 0) { tFremi = 1.5 + Math.random() * 2.5; const v = Math.abs(Y.m.vitesse); if (pres > 0.1 || v > 100) jouer('fremi', { gain: v > 100 ? 0.45 : 0.22 * pres, bus: 'moyen', vitesse: v > 100 ? 1.25 : 0.8 + Math.random() * 0.3 }); }
  });
}
}
