/* La vie du grenier, essayée sans navigateur : 60 habitants, 10 trains, une heure simulée, en tranches d'une minute. node essais-vie.mjs [minutes] */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url)) + '/';
const charger = (f) => vm.runInThisContext(fs.readFileSync(D + f, 'utf8'), { filename: D + f });
for (const f of ['../fracas/vendor/rapier3d', 'gr-forme', 'gr-piece', 'gr-catalogue', 'gr-textes', 'gr-materiel', 'gr-decor-lieux', 'gr-decor-nature', 'gr-decor-pieces', 'gr-monde', 'gr-relief', 'gr-voies', 'gr-pieces-voie', 'gr-trains', 'gr-crash', 'gr-peuple', 'gr-chat']) if (fs.existsSync(D + f + '.js')) charger(f + '.js');
const GR = globalThis.GR; if (GR.crashPret) await GR.crashPret;
const M = GR.monde(); if (GR.relief) M._relief = GR.relief(M);
const O = GR.catalogue.ouverture, ids = {}, coup = (c) => M._relief.coup({ support: 'table', genre: c.genre, trait: c.trait, rayon: c.rayon, force: c.force });
(O.reliefAvant || []).forEach(coup);
for (const v of O.voies) { const t = GR.voies.tracer(M, v.pts.map((p) => ({ x: p[0], y: 76, z: p[1], support: 'table' })), { ferme: true }); if (t.ok) ids[v.id] = M.faire({ op: 'voie+', trace: t }).id; }
O.relief.forEach(coup);
for (const q of O.objets) M.faire({ op: 'objet+', objet: { modele: q[0], support: 'table', x: q[1], y: GR.hauteurSol(M, 'table', q[1], q[2]), z: q[2], ry: q[3] || 0 } });
/* dix trains : les deux de l'ouverture, puis des voies droites sur le plancher et le tapis */
const train = (voie, s, w) => M.faire({ op: 'train+', train: { nom: 'essai', vehicules: [{ modele: 'pipelette' }, ...w.map((m) => ({ modele: m }))], voie, s, sens: 1, consigne: .55, conduite: 'auto' } });
for (const [id, n] of [['grand-tour', 3], ['tortillard', 1]]) if (ids[id]) { const L = GR.voies.courbe(M, ids[id]).longueur; for (let i = 0; i < n; i++) train(ids[id], 40 + i * L / n, ['voyageurs', 'voyageurs']); }
for (let k = 0; Object.keys(M.trains).length < 10 && k < 20; k++) { const z = -100 + k * 26, t = GR.voies.tracer(M, [[-90, z], [0, z], [90, z]].map(([x, z]) => ({ x, y: 0, z, support: 'sol' })), {}); if (!t.ok) continue; const id = M.faire({ op: 'voie+', trace: t }).id; train(id, 50, ['voyageurs']); }
const R = GR.marche(M, { graine: 3 });
const P = GR.peuple(M, R, null, { graine: 11, depart: 60, max: 60 }), C = GR.chat(M, R, null, { graine: 5, premiere: 20, gestes: ['viaduc', 'yeux', 'boire', 'carton', 'patte', 'tasse', 'etirer'] });
P.chat = C;
const minutes = +process.argv[2] || 60, veh = [];
let sous = 0, sousChat = 0, bloques = 0, tPeuple = 0, tChat = 0, n = 0, horsSol = 0; const parGeste = {}, depuis = new Map(), pire = { immobile: 0, qui: '' }, gestes = new Set();
for (let min_ = 0; min_ < minutes; min_++) { for (let i = 0; i < 60 * 30; i++) { R.pas(1 / 30); let a = performance.now(); P.pas(1 / 30); let b = performance.now(); C.pas(1 / 30); tChat += performance.now() - b; tPeuple += b - a; n++; if (C.ou !== 'panier') gestes.add(C.geste);
      GR.vie.vehicules(M, R, veh);
      for (const q of P.gens) { if (!['repos', 'marche', 'quai', 'scene', 'rate', 'bravo'].includes(q.etat)) continue; for (const v of veh) { const dx = q.x - v.x, dz = q.z - v.z; if (Math.abs(q.y - v.y) < 6 && Math.abs(dx * v.ux + dz * v.uz) < v.d - .5 && Math.abs(-dx * v.uz + dz * v.ux) < 1.8) sous++; } if (!Number.isFinite(q.x + q.y + q.z)) horsSol++; }
      if (C.ou === 'table' && C.etat().pose.h[1] < 9) for (const v of veh) if (Math.abs(v.y - C.position.y) < 8 && Math.hypot(v.x - C.position.x, v.z - C.position.z) < 7) { sousChat++; parGeste[C.geste] = (parGeste[C.geste] || 0) + 1; }
      if (i % 30 === 0) for (const q of P.gens) { const d = depuis.get(q.k); const cle = q.etat + '|' + Math.round(q.x / 3) + '|' + Math.round(q.z / 3); if (!d || d.cle !== cle || q.etat === 'dedans' || q.etat === 'repos') depuis.set(q.k, { cle, t: P.t }); else if (P.t - d.t > pire.immobile) { pire.immobile = P.t - d.t; pire.qui = q.qui + ' ' + q.etat; } } }
    if (min_ % 10 === 9 || minutes < 10) console.log('minute', min_ + 1, 'sous-train', sous, 'chat', C.ou, C.geste, C.stats.visites, 'comblees', P.comblees, 'montees', P.stats.montees, P.stats.descentes); }
const etats = {}; for (const q of P.gens) etats[q.etat] = (etats[q.etat] || 0) + 1;
console.log({ habitants: P.gens.length, trains: Object.keys(R.trains).length, stade: P.stade, etats, stats: P.stats, chat: C.stats, gestes: [...gestes].join(' ') });
console.log({ habitantsTraverses: sous, trainsDansChatCouche: sousChat, imagesParGeste: JSON.stringify(parGeste), coordonneesFolles: horsSol, immobilePire_s: pire.immobile.toFixed(0) + ' ' + pire.qui, msPeupleParImage: (tPeuple / n).toFixed(3), msChatParImage: (tChat / n).toFixed(3) });
console.log('trains ' + Object.values(R.trains).map(t=>t.v.toFixed(0)+' '+t.arret).join(' | '))
