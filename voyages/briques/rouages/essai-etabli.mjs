// L'établi et les douze pannes, sans navigateur : node essai-etabli.mjs
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
require('./ro-moteur.js'); require('./ro-etabli.js'); const RO = require('./ro-reparer.js');
const C = RO.etabli.calcul, R = RO.reparer, T = 2 * Math.PI;
let fautes = 0, essais = 0; const dit = (bon, quoi) => { essais++; if (!bon) { fautes++; console.log('  FAUTE ' + quoi); } };
const pres = (a, b, e) => Math.abs(a - b) <= (e || 1e-3) * Math.max(1, Math.abs(b));
const copie = (o) => JSON.parse(JSON.stringify(o));
const vitesse = (et, id, s) => C.mesurer(et, [id], s || 8)[id];

/* ---- l'établi ---- */
{ const et = C.montage((n) => { n('roue', { x: 0, y: 0, n: 16 }); n('manivelle', { x: 0, y: 0, c: 1, v: 1.6 }); n('roue', { x: 128, y: 0, n: 48 }); });
  dit(pres(vitesse(et, 3).w, -1.6 / 3), 'rapport 16/48, sens inverse');
  et.p[2].x = 140; dit(vitesse(et, 3).w === 0, 'trop loin : la roue ne tourne pas');
  et.p[2].x = 110; dit(vitesse(et, 3).bloque, 'trop près : coincé'); }
{ const et = C.montage((n) => { n('roue', { x: 0, y: 0, n: 24 }); n('manivelle', { x: 0, y: 0, c: 1 }); n('roue', { x: 96, y: 0, n: 24 }); n('roue', { x: 48, y: 96 * Math.sin(Math.PI / 3), n: 24 }); });
  const s = C.creer(et); for (let i = 0; i < 60; i++) s.pas(1 / 60); dit(s.comps[0].bloque && s.coupables().size >= 3, 'boucle de trois : coincée, trois coupables'); dit(Math.abs(s.comps[0].th) < 1e-9, 'coincée : rien n’avance'); }
{ const et = C.montage((n) => { n('roue', { x: 0, y: 0, n: 40 }); n('manivelle', { x: 0, y: 0, c: 1 }); n('roue', { x: 112, y: 0, n: 16 }); });
  const s = C.creer(et); let pire = 0; for (let i = 0; i < 6000; i++) { s.pas(1 / 60); const a = s.angle(1), b = s.angle(3); const x = a * 40 + b * 16; if (i === 0) s.x0 = x; const d = ((x - s.x0) / T) % 1; pire = Math.max(pire, Math.min(Math.abs(d), 1 - Math.abs(d))); }
  dit(pire < 1e-6, 'cent secondes sans glissement d’une dent (' + pire.toExponential(1) + ')');
  const a = s.angle(1), b = s.angle(3), ua = (-Math.PI / 2 - a) * 40 / T, ub = (Math.PI / 2 - b) * 16 / T; dit(pres(((ua + ub) % 1 + 1) % 1, 0.5, 1e-6), 'une dent tombe dans un creux'); }
{ for (const [L, w] of [[248, T / 30], [388, T / 30 / Math.sqrt(388 / 248)]]) { const et = C.montage((n) => { n('ech', { x: 0, y: 0 }); n('ressort', { x: 0, y: 0, c: 1, s: 1 }); n('balancier', { x: 0, y: 84, L }); });
    dit(pres(vitesse(et, 1, 60).w, w, 0.02), 'balancier de ' + L + ' mm : ' + w.toFixed(4) + ' rad/s'); } }
{ const et = C.montage((n) => { const a = n('roue', { x: 0, y: 0, n: 20 }); n('manivelle', { x: 0, y: 0, c: 1, v: 1 }); const b = n('roue', { x: 250, y: 0, n: 20 }); n('courroie', { a: a.i, b: b.i, ra: 48, rb: 24 }); });
  dit(pres(vitesse(et, 3).w, 2), 'courroie 48/24'); et.p[3].cr = 1; dit(pres(vitesse(et, 3).w, -2), 'courroie croisée'); }
{ const et = C.montage((n) => { n('ressort', { x: 0, y: 0, ch: 1 }); }); const s = C.creer(et); for (let i = 0; i < 1800; i++) s.pas(1 / 60); dit(et.p[0].ch === 0 && s.comps[0].w === 0, 'le ressort se vide puis s’arrête'); }
{ const et = C.montage((n) => { const p = n('roue', { n: 24, x: 0, y: 0 }); const q = n('roue', { n: 24 }); C.poser(et0(), q, 0, 0); }); function et0() { return { p: [], q: 0 }; } }
{ const et = C.montage((n) => { n('roue', { x: 0, y: 0, n: 24 }); }); const q = C.neuve(et, 'roue', { n: 40 }); const a = C.poser(et, q, 135, 4, 14); dit(a.clic && pres(Math.hypot(q.x, q.y), 128, 1e-9), 'aimant : à la bonne distance');
  const r = C.neuve(et, 'roue', { n: 24 }); C.poser(et, r, 40, 100, 14); const d = (u, v) => Math.hypot(u.x - v.x, u.y - v.y); dit(pres(d(r, et.p[0]), 96, 1e-6) && pres(d(r, q), 128, 1e-6), 'aimant : deux voisines à la fois'); }
for (const x of C.EXEMPLES) { const et = x.f(), s = C.creer(et); let coups = 0; for (let i = 0; i < 1500; i++) { s.pas(1 / 60); coups += s.evts.splice(0).filter((e) => e.g === 'coup').length; }
  dit(!s.comps.some((c) => c.bloque || c.cale || c.raison) && s.comps.some((c) => c.marche), x.nom + ' : en marche');
  for (const p of et.p) if (p.t === 'levier') { const L = s.levier(p.i); dit(!!(L.came || L.bielle), x.nom + ' : levier mené'); }
  console.log(x.nom + ' : ' + et.p.length + ' pièces, ' + s.arbres.length + ' arbres, ' + coups + ' coups en 25 s'); }

/* ---- les douze pannes ---- */
const piece = (et, f) => et.p.find(f), roue = (et, n, x) => et.p.find((p) => p.t === 'roue' && p.n === n && (x === undefined || Math.abs(p.x - x) < 1));
const oter = (et, p) => { et.p.splice(et.p.indexOf(p), 1); };
const mettre = (et, t, o, x, y) => { const p = C.neuve(et, t, o); if (x !== undefined) C.poser(et, p, x, y, 14); return p; };
const SOL = [
  [(e) => mettre(e, 'roue', { n: 24 }, -90, -30), (e) => mettre(e, 'roue', { n: 40 }, -95, 53)],
  [(e) => { piece(e, (p) => p.t === 'ressort').ch = 14; }, (e) => mettre(e, 'poids', { ch: 16 }, 24, -20)],
  [(e) => { piece(e, (p) => p.t === 'cliquet').s = -1; }, (e) => { piece(e, (p) => p.t === 'courroie').cr = 1; }],
  [(e) => { oter(e, roue(e, 32, -130)); mettre(e, 'roue', { n: 32 }, -130, -30); }, (e) => { oter(e, roue(e, 32, -130)); roue(e, 32, -2).n = 40; mettre(e, 'roue', { n: 24 }, -130, -30); }],
  [(e) => { piece(e, (p) => p.t === 'bielle').l = 180; }, (e) => { piece(e, (p) => p.t === 'bielle').rp = 20; }],
  [(e) => { roue(e, 24, -170).n = 16; roue(e, 24, -74).n = 32; }, (e) => { roue(e, 24, -170).n = 12; const b = roue(e, 24, -74); for (const p of e.p) if (p.x === -74) p.x = -170 + 72; }],
  [(e) => { roue(e, 48).n = 16; roue(e, 24).n = 48; roue(e, 16).n = 24; roue(e, 48).n = 48; }, (e) => { const a = roue(e, 48); a.x += 0; a.n = 48; const b = roue(e, 24); oter(e, a); const a2 = mettre(e, 'roue', { n: 20 }); a2.x = -150; a2.y = -50; a2.c = 3; e.p.push(); const l = C.neuve(e, 'courroie', { ra: 24, rb: 48 }); l.a = a2.i; l.b = b.i; }],
  [(e) => { oter(e, piece(e, (p) => p.t === 'roue' && !p.fixe)); const a = piece(e, (p) => p.t === 'roue'), b = e.p.filter((p) => p.t === 'roue')[1]; const l = C.neuve(e, 'courroie', { cr: 1 }); l.a = a.i; l.b = b.i; },
    (e) => { oter(e, piece(e, (p) => p.t === 'roue' && !p.fixe)); const g = Math.acos((192 - 64) / 2 / 80); mettre(e, 'roue', { n: 16 }, -140 + 80 * Math.cos(g), -20 + 80 * Math.sin(g)); mettre(e, 'roue', { n: 16 }, 52 - 80 * Math.cos(g), -20 + 80 * Math.sin(g)); }],
  [(e) => { for (const p of e.p) if (p.x === -72) { p.x = -120; p.y = -90; } }, (e) => { for (const p of e.p) if (p.x === 72) { p.x = 120; p.y = -90; } }],
  [(e) => { piece(e, (p) => p.t === 'came' && p.x < -50).ph += Math.PI; }, (e) => { piece(e, (p) => p.t === 'came' && p.x > -50).ph += Math.PI; }],
  [(e) => { piece(e, (p) => p.t === 'balancier').L = 248; }, (e) => { roue(e, 48).n = 60; const b = roue(e, 12); for (const p of e.p) if (p.x === 10) p.x = -110 + 144; }],
  [(e) => { mettre(e, 'ech', {}, -130, -60); mettre(e, 'balancier', {}, -130, 24); }, (e) => { const g = mettre(e, 'roue', { n: 48 }, 30, -60); const p = mettre(e, 'roue', { n: 12 }, 150, -60); mettre(e, 'ailettes', {}, p.x, p.y); }]
];
/* la came : de quel angle faut-il caler ? on essaie les vingt-quatre crans de la barre */
const crans = (k, cote) => { for (let j = 0; j < 24; j++) { const e = R.neuf(k); piece(e, (p) => p.t === 'came' && (cote < 0 ? p.x < -50 : p.x > -50)).ph += j * Math.PI / 12; if (R.juger(k, e)) return j; } return -1; };
{ const a = crans(9, -1), b = crans(9, 1); console.log('came décalée : cran ' + a + ' (oiseau) ou ' + b + ' (marteau) sur 24');
  SOL[9] = [(e) => { piece(e, (p) => p.t === 'came' && p.x < -50).ph += a * Math.PI / 12; }, (e) => { piece(e, (p) => p.t === 'came' && p.x > -50).ph += b * Math.PI / 12; }]; }
let graine = 7; const hasard = () => { graine = (graine * 48271) % 2147483647; return graine / 2147483647; };
let total = 0; const t0 = Date.now();
R.PANNES.forEach((P, k) => {
  const e0 = R.neuf(k); dit(!R.juger(k, e0), (k + 1) + ' : en panne au départ');
  const ok = SOL[k].map((f) => { const e = R.neuf(k); f(e); return R.juger(k, e); });
  dit(ok.filter(Boolean).length >= 2, (k + 1) + ' : deux solutions (' + ok + ')');
  /* 200 poses au hasard : une pièce libre du montage ou du tiroir, lâchée n'importe où, avec l'aimant */
  let reussies = 0;
  for (let i = 0; i < 200; i++) { const e = R.neuf(k), res = R.reserve(k).filter((q) => q.t !== 'courroie' && q.t !== 'bielle'), libres = e.p.filter((p) => !p.fixe && p.t !== 'courroie' && p.t !== 'bielle');
    if (!res.length && !libres.length) break;
    const j = Math.floor(hasard() * (res.length + libres.length)); let p;
    if (j < libres.length) p = libres[j]; else { const o = copie(res[j - libres.length]); const t = o.t; delete o.t; delete o.qte; delete o.cle; p = C.neuve(e, t, o); }
    p.x = 9999; p.y = 9999; C.poser(e, p, (hasard() * 2 - 1) * C.LIM.x, (hasard() * 2 - 1) * C.LIM.y, 14); if (R.juger(k, e)) reussies++; }
  total += reussies; dit(reussies <= 12, (k + 1) + ' : le hasard répare ' + reussies + ' fois sur 200');
  console.log(String(k + 1).padStart(2) + '. ' + P.nom.padEnd(26) + ' panne oui, solutions ' + ok.filter(Boolean).length + '/' + ok.length + ', hasard ' + reussies + '/200');
});
console.log('hasard en tout : ' + total + '/2400 ; ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
/* ---- la pièce touchée dans le tiroir : elle va d'elle-même là où il se passe quelque chose ---- */
{ const zone = [-456, -240, 456, 240];
  for (const x of C.EXEMPLES) for (const n of [12, 24, 48]) { const et = x.f(), p = C.neuve(et, 'roue', { n }), a = C.accrocher({ p: et.p.filter((q) => q !== p), q: et.q }, p, zone);
    if (!a) { dit(x.nom === 'Le grand détour' || n > 24, x.nom + ' : roue ' + n + ' sans place'); continue; } p.x = a.x; p.y = a.y; p.c = a.c; const M = vitesse(et, p.i, 6); dit(!M.bloque && Math.abs(M.w) > 0.01, x.nom + ' : roue ' + n + ' touchée, elle tourne aussitôt'); }
  { const et = C.montage(() => {}), p = C.neuve(et, 'roue', { n: 24 }); dit(C.accrocher(et, p, zone) === null, 'table vide : pas de place imposée'); }
  { const et = C.montage((n) => { n('roue', { x: 0, y: 0, n: 24 }); }), p = C.neuve(et, 'manivelle'); const a = C.accrocher(et, p, zone); dit(a && a.x === 0 && a.y === 0 && a.c === 1, 'la manivelle touchée se pose sur la roue'); Object.assign(p, a); dit(Math.abs(vitesse(et, 1).w) > 0.5, 'et la roue tourne'); const d = C.neuve(et, 'danseuse'); const b = C.accrocher(et, d, zone); dit(b && b.x === 0 && b.c === 2, 'la danseuse touchée se pose sur l’arbre qui tourne'); }
  { const et = R.neuf(0), p = C.neuve(et, 'roue', { n: 24, res: 'r0' }), a = C.accrocher(et, p, zone, true); dit(a && a.trace, 'panne 1 : la roue touchée va sur la trace'); Object.assign(p, { x: a.x, y: a.y, c: a.c }); dit(R.juger(0, et), 'panne 1 : toucher la roue de 24 la répare');
    p.n = 40; dit(!R.juger(0, et), 'panne 1 : la roue de 40 ne la répare pas'); } }

console.log(fautes ? fautes + ' fautes sur ' + essais + ' vérifications' : essais + ' vérifications, aucune faute');
process.exitCode = fautes ? 1 : 0;
