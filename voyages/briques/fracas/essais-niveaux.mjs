/* Fracas · essais des niveaux, dans Node, sans navigateur.
   node essais-niveaux.mjs 3            solutions + réglages décalés + bêtes + 150 parties au hasard
   node essais-niveaux.mjs 3 --vite     solutions seulement, avec le journal de ce qui se passe
   node essais-niveaux.mjs tout [--hasard 150] [--ecrire]   (--ecrire : résultats dans niveaux/ESSAIS.md) */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import url from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const ICI = path.dirname(url.fileURLToPath(import.meta.url));
export const FICHIERS = ['vendor/rapier3d.js', 'fc-matieres.js', 'fc-munitions.js', 'fc-regles.js', 'fc-moteur-outils.js', 'fc-moteur-physique.js', 'fc-moteur-reactions.js', 'fc-moteur-buts.js', 'fc-moteur.js', 'fc-mecanismes.js', 'fc-moteur-modes.js', 'niveaux/_types.js'];
export async function charger() {
  for (const f of FICHIERS) if (fs.existsSync(path.join(ICI, f))) vm.runInThisContext(fs.readFileSync(path.join(ICI, f), 'utf8'), { filename: f });
  for (const d of ['niveaux', 'niveaux-agilite']) if (fs.existsSync(path.join(ICI, d))) for (const f of fs.readdirSync(path.join(ICI, d)).filter((n) => (d === 'niveaux' ? /^\d\d-.*\.js$/ : /\.js$/).test(n)).sort((a, b) => (b[0] === '_') - (a[0] === '_') || a.localeCompare(b))) vm.runInThisContext(fs.readFileSync(path.join(ICI, d, f), 'utf8'), { filename: f });
  await globalThis.FC.pret; return globalThis.FC;
}
const DT = 1 / 60;
/* joue une partie : tirs = [{munition, plateau, inclinaison, puissance, attendre}] ; attendre : secondes, 'calme', ou {evenement, id} (défaut : calme) */
export function jouer(FC, niveau, tirs, opt = {}) {
  const m = FC.monde(niveau, opt.graine || 1); m.strict = true; const journal = opt.journal || null; let n = 0, max = 0, tot = 0; const vus = [];
  const pas = () => { const a = performance.now(); m.pas(); const d = performance.now() - a; tot += d; n++; if (d > max) max = d; for (const e of m.evenements) { vus.push(e.type + (e.id ? ':' + e.id : '')); if (journal && !/^(choc|humeur|eclabousse|touche)$/.test(e.type)) journal.push(`${m.temps.toFixed(1)} ${e.type}${e.id ? ' ' + e.id : ''}${e.regle ? ' [' + e.regle + ']' : ''}${e.raison ? ' (' + e.raison + ')' : ''}`); } if (opt.chaquePas) opt.chaquePas(m); };
  const fini = () => m.but.gagne || m.but.rate;
  const T = [...tirs].sort(() => 0);
  for (let i = 0; i < T.length && !fini(); i++) {
    const t = T[i], w = t.attendre; let k = 0;
    if (w && typeof w === 'object') { const cle = w.evenement + (w.id ? ':' + w.id : ''); while (!vus.includes(cle) && k++ < 60 * (w.max || 25) && !fini()) pas(); if (w.puis) for (let q = 0; q < w.puis * 60 && !fini(); q++) pas(); }
    else if (typeof w === 'number') { for (; k < w * 60 && !fini(); k++) pas(); }
    else if (i) { for (let q = 0; q < 20 && !fini(); q++) pas(); while (!m.calme && k++ < 60 * 30 && !fini()) pas(); }
    if (fini()) break; vus.length = 0; m.tirer(t);
  }
  let k = 0; const fin = 60 * (opt.fin || 40 + (niveau.minuteur || 0)); while (!fini() && k++ < fin && !(m.calme && k > 60 && !opt.attendreTout && !(m.minuteur > 0))) pas();
  const r = { gagne: !!m.but.gagne, rate: !!m.but.rate, raison: m.but.raison, objet: m.but.objet, etoiles: m.etoiles, temps: +(m.temps || 0).toFixed(1), fait: m.but.fait, total: m.but.total, msMoyen: +(tot / Math.max(1, n)).toFixed(2), msMax: +max.toFixed(1), corps: m.objets.length };
  if (opt.garder) r.monde = m; else m.liberer(); return r;
}
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h = (a, b, r) => a + (b - a) * r();
export function partie(FC, niveau, d) { // une tâche, dans un travailleur
  const r = rng(d.graine * 977 + 5);
  if (d.genre === 'solution') return jouer(FC, niveau, niveau.solutions[d.s].tirs, { graine: d.graine });
  if (niveau.mode === 'agilite') { /* canon sur rail : joueur régulier = solutions tremblées ; hasard = chariot, angle, hausse et force tirés au sort */
    const R = FC.rail(niveau.rail);
    if (d.genre === 'decale') return jouer(FC, niveau, niveau.solutions[d.s].tirs.map((t) => ({ ...t, x: t.x + h(-.12, .12, r), angle: t.angle + h(-3, 3, r), inclinaison: t.inclinaison + h(-1, 1, r), puissance: t.puissance * h(.98, 1.02, r) })), { graine: d.graine });
    if (d.genre === 'rien') return jouer(FC, niveau, [], { graine: 1, fin: 20 });
    if (d.genre === 'regulier') { const S = niveau.solutions[0].tirs, tirs = []; let i = 0; for (const k in niveau.munitions) for (let j = 0; j < niveau.munitions[k]; j++, i++) { const t = S[i % S.length]; tirs.push({ ...t, x: t.x + h(-.1, .1, r), angle: t.angle + h(-2, 2, r), inclinaison: t.inclinaison + h(-.6, .6, r), puissance: t.puissance * h(.98, 1.02, r) }); } return jouer(FC, niveau, tirs, { graine: d.graine }); }
    if (d.genre !== 'hasard') return { gagne: false, raison: '-' };
    const tirs = []; for (const k in niveau.munitions) for (let i = 0; i < niveau.munitions[k]; i++) tirs.push({ munition: k, x: h(-R.demi, R.demi, r), angle: h(0, 360, r), inclinaison: h(2, 24, r), puissance: h(.5, .95, r) });
    return { ...jouer(FC, niveau, tirs, { graine: 1 }), tirs: tirs.map((t) => `${t.munition} ${t.x.toFixed(1)}/${t.angle.toFixed(0)}/${t.inclinaison.toFixed(0)}/${t.puissance.toFixed(2)}`) };
  }
  if (d.genre === 'decale') return jouer(FC, niveau, niveau.solutions[d.s].tirs.map((t) => ({ ...t, plateau: t.plateau + h(-1.5, 1.5, r), inclinaison: t.inclinaison + h(-1.5, 1.5, r), puissance: t.puissance * h(.97, 1.03, r) })), { graine: d.graine });
  const stock = []; for (const k in niveau.munitions) for (let i = 0; i < niveau.munitions[k]; i++) stock.push(k); for (let i = stock.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [stock[i], stock[j]] = [stock[j], stock[i]]; }
  const nb = niveau.tirs || stock.length; let tirs = stock.slice(0, nb);
  if (d.genre === 'hasard') tirs = tirs.map((munition) => ({ munition, plateau: h(-32, 32, r), inclinaison: h(-8, 72, r), puissance: r() }));
  else if (d.genre === 'vise') { const m = FC.monde(niveau, 1), O = m.objets.filter((o) => o.y > -.5).map((o) => [o.x, o.y, o.z]); tirs = tirs.map((munition) => { let v = null; for (let k = 0; k < 9 && !v; k++) { const o = O[Math.floor(r() * O.length)]; v = m.pointer(o[0], o[1], o[2], h(.25, .9, r), r() < .3, munition); } return { munition, ...(v || { plateau: 0, inclinaison: 20, puissance: .5 }) }; }); m.liberer(); }
  else if (d.genre === 'centre') tirs = tirs.map((munition) => ({ munition, plateau: 0, inclinaison: 12, puissance: .6 }));
  else if (d.genre === 'rien') return jouer(FC, niveau, [], { graine: 1, attendreTout: true, fin: 60 + (niveau.minuteur || 0) });
  else if (d.genre === 'but') { const m = FC.monde(niveau, 1), ids = niveau.evident || niveau.buts.flatMap((b) => b.objets || (b.objet ? [b.objet] : [])); tirs = tirs.map((munition, i) => { const o = m.parId.get(ids[i % ids.length]); const v = o && m.pointer(o.x, o.y, o.z, .7, false, munition); return { munition, ...(v || { plateau: 0, inclinaison: 20, puissance: .6 }) }; }); m.liberer(); }
  return { ...jouer(FC, niveau, tirs, { graine: 1 }), tirs: d.genre === 'hasard' || d.genre === 'vise' ? tirs.map((t) => `${t.munition} ${t.plateau.toFixed(0)}/${t.inclinaison.toFixed(0)}/${t.puissance.toFixed(2)}`) : undefined };
}
if (!isMainThread) { const FC = await charger(); parentPort.on('message', (d) => { let r; try { r = partie(FC, FC.niveaux.find((n) => n.id === d.id), d); } catch (e) { r = { erreur: String(e && e.stack || e).slice(0, 400) }; } parentPort.postMessage({ d, r }); }); parentPort.postMessage({ pret: true }); }
else if (process.argv[1] === url.fileURLToPath(import.meta.url)) {
  const A = process.argv.slice(2), FC = await charger(), qui = A[0] || 'tout', opt = (n, v) => { const i = A.indexOf('--' + n); return i < 0 ? v : A[i + 1] === undefined || A[i + 1].startsWith('--') ? true : +A[i + 1]; };
  const niveaux = FC.niveaux.filter((n) => qui === 'tout' || n.id === qui || +n.numero === +qui);
  if (A.includes('--vite')) for (const n of niveaux) for (const s of n.solutions) { if (opt('s') !== undefined && n.solutions.indexOf(s) !== opt('s')) continue; const j = [], r = jouer(FC, n, s.tirs, { journal: j }); console.log(`\n${n.id} · ${s.nom} : ${r.gagne ? 'GAGNE ' + '*'.repeat(r.etoiles) : r.rate ? 'PERDU ' + r.raison + ' ' + (r.objet || '') : 'pas fini ' + r.fait + '/' + r.total}  t ${r.temps}s  ${r.msMoyen} ms/pas (max ${r.msMax}), ${r.corps} corps`); console.log('  ' + j.join(' | ').slice(0, 2600)); }
  else {
    const H = opt('hasard', 150), V = opt('vise', 60), D = opt('decale', 12), N = opt('fils', 3), taches = [];
    for (const n of niveaux) { n.solutions.forEach((s, i) => { taches.push({ id: n.id, genre: 'solution', s: i, graine: 1 }); for (let k = 0; k < D; k++) taches.push({ id: n.id, genre: 'decale', s: i, graine: k + 2 }); }); for (const g of ['but', 'centre', 'rien']) taches.push({ id: n.id, genre: g, graine: 1 }); for (let k = 0; k < H; k++) taches.push({ id: n.id, genre: 'hasard', graine: k + 100 }); for (let k = 0; k < V; k++) taches.push({ id: n.id, genre: 'vise', graine: k + 500 }); if (n.mode === 'agilite') for (let k = 0; k < 40; k++) taches.push({ id: n.id, genre: 'regulier', graine: k + 900 }); }
    const res = []; let i = 0; const t0 = Date.now();
    await Promise.all(Array.from({ length: Math.min(N, taches.length) }, () => new Promise((ok) => { const w = new Worker(url.fileURLToPath(import.meta.url)); w.on('error', (e) => { console.error(e); ok(); }); w.on('message', (x) => { if (x.d) res.push(x); if (i < taches.length) w.postMessage(taches[i++]); else { w.terminate(); ok(); } }); })));
    const lignes = [];
    for (const n of niveaux) { const R = res.filter((x) => x.d.id === n.id), L = [`## ${n.numero || n.id}. ${n.nom}`]; const er = R.find((x) => x.r.erreur); if (er) L.push('ERREUR : ' + er.r.erreur);
      n.solutions.forEach((s, k) => { const a = R.find((x) => x.d.genre === 'solution' && x.d.s === k), b = R.filter((x) => x.d.genre === 'decale' && x.d.s === k), g = b.filter((x) => x.r.gagne).length; L.push(`- ${s.nom} : ${a && a.r.gagne ? 'réussie, ' + a.r.etoiles + ' étoile(s), ' + a.r.temps + ' s' : 'RATÉE (' + (a && (a.r.raison || a.r.fait + '/' + a.r.total)) + ')'} ; décalée ${g}/${b.length}${g < b.length ? ' (' + [...new Set(b.filter((x) => !x.r.gagne).map((x) => (x.r.raison || 'inachevé') + (x.r.objet ? ' ' + x.r.objet : '')))].join(', ') + ')' : ''}`); });
      for (const [g, nom] of [['but', 'viser le but'], ['centre', 'tout au centre'], ['rien', 'ne rien faire']]) { const a = R.find((x) => x.d.genre === g); if (a) L.push(`- ${nom} : ${a.r.gagne ? 'GAGNE (à corriger)' : 'perd'}${a.r.raison ? ', ' + a.r.raison : ''}`); }
      for (const [g, nom] of [['regulier', 'joueur régulier'], ['hasard', 'au hasard'], ['vise', 'au hasard, en visant des objets']]) { const a = R.filter((x) => x.d.genre === g), w = a.filter((x) => x.r.gagne); if (a.length) { L.push(`- ${nom} : ${w.length}/${a.length} (${(100 * w.length / a.length).toFixed(0)} %)`); if (A.includes('--detail')) for (const x of w) L.push('    ' + x.d.graine + ' ' + x.r.temps + 's ' + x.r.tirs.join(' ; ')); } }
      const ms = R.map((x) => x.r.msMoyen || 0).filter(Boolean); L.push(`- pas moyen ${(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(2)} ms, ${Math.max(...R.map((x) => x.r.corps || 0))} corps`); console.log(L.join('\n') + '\n'); lignes.push([n.numero, L.join('\n')]); }
    console.log(`${taches.length} parties en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (A.includes('--ecrire')) { const f = path.join(ICI, 'niveaux/ESSAIS.md'), vieux = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', B = new Map(); for (const b of vieux.split(/\n(?=## )/)) { const q = /^## (\d+)\./.exec(b); if (q) B.set(+q[1], b.trim()); } for (const [k, l] of lignes) B.set(+k, l); fs.writeFileSync(f, `# Fracas : essais des niveaux\nProduit par \`node essais-niveaux.mjs tout --ecrire\`. « Décalée » : la même solution avec ±1,5° et ±3 % tirés au sort. Au hasard : tout le stock, réglages uniformes. En visant : chaque boule vise un objet pris au hasard.\n\n` + [...B.keys()].sort((a, b) => a - b).map((k) => B.get(k)).join('\n\n') + '\n'); }
  }
}
