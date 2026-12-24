/* Badaboum & Fils · essais du moteur (Node). node essais-moteur.mjs [motif] [--long]
   Les cinq lois de MISSIONS.md, les missions 3 et 5 (premier essai évident et solutions), stabilité, déterminisme, hasard, durée. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const f of ['bf-moteur', 'bf-charges', 'bf-structures', 'bf-travail', 'bf-regles']) require(`./${f}.js`);
const BF = globalThis.BF, motif = (process.argv[2] || '').startsWith('--') ? '' : process.argv[2] || '', long = process.argv.includes('--long');
export const plan = (s) => s.split(';').flatMap((p) => { const m = p.trim().match(/^(.*?)\s+([A-Z][a-zé]+)(?:\s*\((gauche|droite)\))?\s+([\d.,]+|choc)$/); return m[1].split(/\s+/).map((accroche) => ({ accroche, type: m[2].toLowerCase(), sens: m[3], t: m[4] === 'choc' ? 'choc' : Math.round(parseFloat(m[4].replace(',', '.')) * 1000) })); });
const V = {
  hotel: [{ id: 'boulangerie', x: -17.93, l: 7, h: 6, p: 8, fragile: .5 }, { id: 'odette', x: 16.93, l: 7, h: 6, p: 7, fragile: .6 }],
  pluvier: [{ id: 'odette', x: -13.93, l: 7, h: 6, p: 7 }],
  noix: [{ id: 'noix', x: 20.35, l: 3, h: 3, p: 3 }, { id: 'odette', x: 32.35, l: 7, h: 6, p: 7 }, { id: 'voie', x: -9.6, l: 3, h: .4, p: 20 }] };
const Z = { pluvier: { x0: 8.43, x1: 33.43 } };
const jouer = (st, sol, o = {}) => { const t = performance.now(), f = BF.simuler({ structure: { id: st, params: o.params }, charges: typeof sol === 'string' ? plan(sol) : sol, voisins: V[st], zone: Z[st], graine: o.graine || 1, duree: o.duree }); f.ms = performance.now() - t; return f; };
const H = { mimosas: 12, hotel: 27, pluvier: 24, noix: 40 };
let ok = 0, non = 0; const note = (nom, bon, detail) => { bon ? ok++ : non++; console.log(`${bon ? 'ok ' : 'NON'} ${nom}  ${detail || ''}`); };
const veut = (nom) => nom.includes(motif);
const dire = (f) => { const b = f.bilan; return `${b.sens} ${b.angle}° tas ${b.hauteurTas} m, débord ${b.debord.gauche}/${b.debord.droite}, bruit ${b.bruit}, ${b.voisins.map((v) => v.id + ' ' + v.etat + ' ' + v.coup).join(', ')} (${(f.ms / 1000).toFixed(1)} s de calcul pour ${b.duree} s)`; };
/* combien de réussites sur n tirages décalés de ±0,15 s */
const DEC = [0, .15, -.12, .08, -.15, .1, -.05, .12, -.1, .05];
const fois = (st, sol, test, n = long ? 10 : 3) => { let r = 0, d = ''; for (let g = 0; g < n; g++) { const c = plan(sol).map((q, i) => ({ ...q, t: q.t === 'choc' ? q.t : Math.max(0, q.t + 200 + 1000 * DEC[(g * 3 + i * 7) % 10] * (g ? 1 : 0)) })), f = jouer(st, c, { graine: g + 1 }); if (test(f.bilan, f)) r++; else d += ' [' + dire(f) + ']'; if (!g) d = dire(f) + d; } return { r, n, d }; };
const essai = (nom, st, sol, test, mini = .75) => { if (!veut(nom)) return; const q = fois(st, sol, test); note(`${nom} : ${q.r}/${q.n}`, q.r / q.n >= mini - .1, q.d); };
const pris = (b, id) => b.voisins.find((v) => v.id === id).coup;
const debout = (st) => (b) => b.hauteurTas > .9 * H[st] && Math.abs(b.angle) < 2.5;
const bas = (b) => !['debout', 'penche'].includes(b.sens);

essai('loi 1 : une file ôtée, ça tient (Mimosas B)', 'mimosas', 'B0 Timide 0', debout('mimosas'));
essai('loi 1 : une file ôtée, ça tient (tour C)', 'pluvier', 'C0 Timide 0', debout('pluvier'));
essai("loi 1 : une file ôtée, ça tient (hôtel C)", 'hotel', 'C0 Timide 0', debout('hotel'));
essai('loi 1 : deux files voisines, ça part (Mimosas B C)', 'mimosas', 'B0 C0 Timide 0', bas);
essai('loi 1 : deux files voisines, ça part (Mimosas A B)', 'mimosas', 'A0 B0 Timide 0', bas);
essai('loi 2 : un étage tombe sur un étage, arrêté', 'mimosas', 'A3 B3 C3 D3 Timide 0', (b) => b.hauteurTas > 8);
essai('loi 2 : trois étages écrasent tout', 'mimosas', 'A0 B0 C0 D0 Timide 0', (b) => b.hauteurTas < 6.6);
essai('loi 3 : entaille d’un niveau, rassise, penchée 12 à 20° (la honte)', 'pluvier', 'C0 B0 Timide 0', (b) => b.sens === 'penche' && b.angle > 11 && b.angle < 21);
essai('loi 3 : entaille de deux niveaux, par terre à droite', 'pluvier', 'C0 C1 Timide 0;B0 Timide 0.4', (b) => b.sens === 'droite' && pris(b, 'odette') < .2);
essai('loi 3 : la Diva soulève le bord, la tour bascule', 'pluvier', 'C0 Timide 0;A0 Diva 1.2', (b) => b.sens === 'droite');
essai('loi 4 : le milieu d’abord, les murs rentrent', 'hotel', 'C0 D0 Timide 0;N0 Costaude 0.3;B0 Timide 0.6;A0 E0 Timide 1.1', (b) => Math.max(b.debord.gauche, b.debord.droite) < 3.05);
essai('mission 3, premier essai évident : tout au rez, il rate', 'hotel', 'A0 B0 C0 D0 E0 Timide 0', (b) => Math.max(pris(b, 'odette'), pris(b, 'boulangerie')) > .2);
const sauf = (b) => bas(b) && pris(b, 'odette') < .2 && pris(b, 'boulangerie') < .2;
essai('mission 3, du cœur vers les bords', 'hotel', 'C0 D0 Timide 0;N0 Costaude 0.3;B0 Timide 0.6;A0 E0 Timide 1.1', sauf);
essai('mission 3, le réveil', 'hotel', 'C0 D0 Timide 0;N0 B0 Retardataire 0.5', sauf);
essai('mission 3, la descente', 'hotel', 'C0 D0 Timide 0;BC1 Costaude (gauche) 0.3;N0 Retardataire 0.5', sauf);
essai('mission 5, premier essai évident : l’arbre écrase la noix et Odette', 'noix', 'h0d Costaude 0', (b) => pris(b, 'noix') > .2 && pris(b, 'odette') > .2);
const noix = (b) => b.tombe && pris(b, 'noix') > .2 && pris(b, 'odette') < .2 && pris(b, 'voie') < .2;
essai('mission 5, en deux bouchées', 'noix', 'h20d Costaude (droite) 0;h0d Retardataire 5', noix);
essai('mission 5, le pliage', 'noix', 'h20 Glaciale 0;h0d Costaude (droite) 2', noix);
essai('mission 5, la patience', 'noix', 'h20d Retardataire 0;h0d Costaude (droite) 9', noix);

if (veut('caractères')) {
  const f = jouer('hotel', 'N0 Costaude 0;D0 Timide 0.3'); note('caractères : la Timide se cache après la Costaude', f.bilan.refus.some((r) => r.type === 'timide' && r.raison === 'cache'));
  const g = jouer('hotel', 'N0 Timide 0'); note('caractères : la Timide refuse le noyau', g.bilan.refus.some((r) => r.raison === 'trop-gros') && g.bilan.sens === 'debout');
  const d = jouer('pluvier', 'C0 Timide 0;A0 Diva 0.6'); note('caractères : la Diva boude avant une seconde', d.evenements.some((e) => e.type === 'dit' && e.quoi === 'boude'), dire(d));
  const r = jouer('hotel', 'C0 D0 Timide 0;N0 B0 Retardataire 0.5'); const q = r.charges.filter((c) => c.type === 'retardataire'); note('caractères : la Retardataire part en retard ou au choc', q.every((c) => c.t >= .9), q.map((c) => c.t).join(' '));
  const c = jouer('hotel', 'BC1 Costaude (gauche) 0'); note('caractères : la Costaude passe au travers du plancher', c.charges[0].accroche === 'B0', c.charges[0].accroche);
}
if (veut('stable')) for (const st of ['hotel', 'mimosas', 'pluvier', 'noix']) { /* 20 s de poids sans rien couper : on réveille la structure par une charge sans effet */
  const T = BF.tournage({ structure: { id: st }, charges: [{ accroche: 'sol+60', type: 'glaciale', t: 0 }, { accroche: 'sol+60', type: 'timide', t: 19900 }], duree: 20 }), w = T.monde; const y0 = w.P.slice(0, w.n * 3); while (w.t < 19.8 && T.avancer(50)); let d = 0; for (let i = 0; i < w.n * 3; i++) d = Math.max(d, Math.abs(w.P[i] - y0[i])); note(`stable : ${st} intact, ${w.t.toFixed(0)} s, 0 rupture`, w.rompus === 0 && d < .03, `déplacement maximal ${(d * 1000).toFixed(1)} mm`); }
if (veut('déterminisme')) { const a = jouer('hotel', 'C0 D0 Timide 0;N0 B0 Retardataire 0.5', { graine: 5, duree: 5 }), T = BF.tournage({ structure: { id: 'hotel' }, charges: plan('C0 D0 Timide 0;N0 B0 Retardataire 0.5'), voisins: V.hotel, graine: 5, duree: 5 }); while (T.avancer(7)) T.tranche(); let e = 0; const A = a.images.at(-1), B = T.film.images.at(-1); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) e++; note('déterminisme : même graine, même film, par tranches ou d’un coup', e === 0 && A.length === B.length); }
if (veut('hasard')) { const h = BF.hasard(1003), n = long ? 40 : 20; let g = 0; const F = [...'ABCDE'].flatMap((c) => [0, 1, 2, 3, 4, 5, 6, 7].map((e) => c + e)).concat([0, 1, 2, 3, 4, 5, 6, 7].map((e) => 'N' + e)); const stock = ['timide', 'timide', 'timide', 'timide', 'timide', 'costaude', 'retardataire', 'retardataire'];
  for (let k = 0; k < n; k++) { const L = F.slice(); const c = stock.map((type) => ({ type, accroche: L.splice(Math.floor(h() * L.length), 1)[0], t: Math.round(h() * 2000) })); const b = jouer('hotel', c, { graine: k + 1 }).bilan; if (sauf(b)) g++; } note(`hasard : ${g} réussites sur ${n} poses au hasard (mission 3)`, g / n <= .15); }
if (veut('durée')) { const f = jouer('hotel', 'C0 D0 Timide 0;N0 Costaude 0.3;B0 Timide 0.6;A0 E0 Timide 1.1'), T = BF.tournage({ structure: { id: 'hotel' }, charges: plan('C0 D0 Timide 0;N0 Costaude 0.3;B0 Timide 0.6;A0 E0 Timide 1.1'), voisins: V.hotel }); let pire = 0, viv = 0, retard = 0, retard5 = 0; const t0 = performance.now(); for (let v = true; v;) { const a = performance.now(); v = T.avancer(12); pire = Math.max(pire, performance.now() - a); viv = Math.max(viv, T.monde.vivants); { const e = (performance.now() - t0) / 1000; retard = Math.max(retard, e - T.film.duree); retard5 = Math.max(retard5, 5 * e - T.film.duree); } } note('durée : moins de 5 s de calcul, 600 corps au plus', f.ms < 5000 && viv <= 600, `${(f.ms / 1000).toFixed(2)} s pour ${f.bilan.duree} s de film, tranche la plus longue ${pire.toFixed(0)} ms, ${viv} corps ; avance à prendre pour ne jamais rattraper : ${retard.toFixed(2)} s ici, ${retard5.toFixed(1)} s sur une machine cinq fois plus lente`); }
console.log(`\n${ok} bons, ${non} mauvais`); process.exitCode = non ? 1 : 0;
