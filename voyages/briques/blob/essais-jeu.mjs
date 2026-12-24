/* Le Blob · Saint-Flocon : essais de la partie dans Node, vrai bourg (sans dessin) et monstre simplifié.
   node essais-jeu.mjs [nombre de graines = 100] [--journal] [--profil=moyen,rien] [--debut=51] : les graines sont indépendantes, on peut lancer les morceaux en parallèle */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => vm.runInThisContext(fs.readFileSync(path.join(ICI, f), 'utf8'), { filename: f });
/* un faux pinceau : le bourg se peint, personne ne regarde */
const rien = new Proxy(function () {}, { get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'then') return undefined; return rien; }, apply: () => rien, set: () => true });
const pinceau = (c) => new Proxy({ canvas: c }, { get(t, k) { if (k in t) return t[k]; if (k === 'measureText') return () => ({ width: 40, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 }); if (k === 'getImageData' || k === 'createImageData') return (a, b, w, h) => ({ width: w || a, height: h || b, data: new Uint8ClampedArray((w || a) * (h || b) * 4) }); return () => rien; }, set(t, k, v) { t[k] = v; return true; } });
globalThis.window = globalThis.self = globalThis;
globalThis.document = { createElement() { const c = { width: 300, height: 150, style: {} }, x = pinceau(c); c.getContext = () => x; return c; }, createElementNS() { return this.createElement(); } };
globalThis.BL = {};
['../refuge/vendor/three.min.js', 'bl-bourg-outils.js', 'bl-bourg-peint.js', 'bl-bourg-bati.js', 'bl-bourg-plan.js', 'bl-bourg-objets.js', 'bl-bourg.js', 'bl-jeu-textes.js', 'bl-jeu.js', 'bl-jeu-faux.js'].forEach(lire);
const BL = globalThis.BL, N = +(process.argv[2] || 100), JOURNAL = process.argv.includes('--journal');
const option = (nom) => (process.argv.find((a) => a.startsWith('--' + nom + '=')) || '').split('=')[1];
const DEBUT = +(option('debut') || 1), PROFILS = (option('profil') || 'moyen,rien,secours,gelée').split(',');
let fautes = 0; const faute = (t) => { fautes++; console.log('FAUTE : ' + t); };

/* les textes tiennent-ils dans leurs cases ? */
for (const [k, t] of Object.entries(BL.jeuTextes.objectifs)) if (t.length > 28) faute('objectif trop long (' + t.length + ') : ' + k);
for (const [k, [, t]] of Object.entries(BL.jeuTextes.gags)) { const mots = t.split(/[\s]+/).filter((m) => /[A-Za-zÀ-ÿ0-9]/.test(m)).length; if (mots > 5) faute('bulle de ' + mots + ' mots : ' + k); }

/* « strict » : la partie voit le monstre comme celui de la gelée (ni téléportation ni drapeau faux ; il avale seul, digère, photographie en différé) */
function interface_(profil, m, b) {
  if (profil !== 'gelée') return m;
  const touche = (x, z, r) => (m.morceaux.some((q) => Math.hypot(q.x - x, q.z - z) < r + BL.jeuRayon(q.volume) * .85) ? .2 : 0);
  const pris = new Set(); let ev = () => {};
  m.gourmand = () => { for (const o of b.objets) if (!o.intouchable && !pris.has(o.id) && o.groupe.visible && m.volume >= o.seuil && touche(o.x, o.z, .3)) { pris.add(o.id); m.avaler(o); } };
  m.surEvenement((e) => { if (e.type === 'avale') ev({ type: 'avale', id: e.id }); });
  return { get volume() { return m.volume; }, get morceaux() { return m.morceaux.map((q) => ({ id: q.id, x: q.x, z: q.z, volume: q.volume, points: [[q.x, 1, q.z]].concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const r = BL.jeuRayon(q.volume) * .85; return [q.x + Math.cos(i * .785) * r, 1, q.z + Math.sin(i * .785) * r]; })) })); },
    get centre() { return m.centre; }, grossir: (v) => m.grossir(v), avaler: (o) => { pris.add(o.id); m.avaler(o); }, recracher: (id) => { pris.delete(id); m.recracher(id); }, contient: (id) => m.contient(id), digerer: () => {}, touche,
    attirer: (...a) => m.attirer(...a), repousser: (...a) => m.repousser(...a), froid: (...a) => m.froid(...a), surEvenement: (f) => { ev = f; }, extrait: () => Promise.resolve({ octets: 1 }), vue() {} };
}
function partie(graine, profil) {
  const b = BL.bourg({ qualite: 'basse' }), m = BL.monstreFaux({ bourg: b, graine }), j = BL.jeu({ monde: b, monstre: interface_(profil, m, b), graine });
  let h = graine * 2654435761 >>> 0; const al = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296;
  const buts = [], bulles = [], types = {}; let ici = '', debut = 0, reflechit = 4, agit = 0, cible = null, bruit = [0, 0], vMin = 1e9, immobile = 0, pireImmobile = 0, dernier = null;
  j.ecouter((e) => { if (e.genre === 'bulle') bulles.push([j.t, e.qui, e.texte]); if (e.genre === 'evenement') types[e.e.type] = (types[e.e.type] || 0) + 1; });
  const dt = 1 / 20;
  while (!j.fini && j.t < 1500) {
    const but = j.but();
    if (but.id !== ici) { if (ici) buts.push([ici, +(j.t - debut).toFixed(0), Math.round(m.volume)]); ici = but.id; debut = j.t; reflechit = 5 + al() * 9; }
    if (profil === 'moyen' || profil === 'gelée') {
      /* un joueur ordinaire : il lit, il regarde les gags, il tire par à-coups, il se trompe une fois sur quatre */
      if (reflechit > 0) reflechit -= dt;
      else if (agit <= 0) { agit = 2 + al() * 4; bruit = [(al() - .5) * 4, (al() - .5) * 4]; if (al() < .25) bruit = [(al() - .5) * 40, (al() - .5) * 26]; }
      else { agit -= dt; j.toucher(); j.conduire(but.cibles.map((c) => ({ x: c.x + bruit[0], y: c.y, z: c.z + bruit[1] })), .9); if (agit <= 0) reflechit = 1.5 + al() * 6; }
    }
    if (profil === 'secours') { if (j.t > 40 && j.t % 60 < 20) { j.secours(true); if (al() < .01) j.projecteur({ x: j.etat.centre.x + 4, z: j.etat.centre.z }); if (al() < .003) j.sel([[j.etat.centre.x + 8, j.etat.centre.z - 8], [j.etat.centre.x + 8, j.etat.centre.z + 8]]); if (al() < .003) j.volet(['gare', 'biscuiterie', 'palace'][al() * 3 | 0]); if (al() < .001) j.leurre(j.etat.centre.x - 10, j.etat.centre.z + 6); } else j.secours(false); }
    j.pas(dt); m.pas(dt); if (m.gourmand) m.gourmand();
    vMin = Math.min(vMin, m.volume);
  }
  if (ici) buts.push([ici, +(j.t - debut).toFixed(0), Math.round(m.volume)]);
  return { fini: j.fini, t: j.t, buts, bulles, types, vMin, V: m.volume, rates: j.stats['ratés'] || [], aides: j.stats.aides, evts: j.evenements.length, extraits: Object.keys(j.extraits), bilan: j.bilan() };
}

for (const profil of PROFILS) {
  const n = profil === 'moyen' ? N : Math.max(5, N / 5 | 0), R = [], t0 = Date.now();
  for (let g = DEBUT; g < DEBUT + n; g++) { const r = partie(g, profil); R.push(r); if (!r.fini) faute(profil + ' graine ' + g + ' : pas fini à ' + r.t.toFixed(0) + ' s, but ' + r.buts.at(-1)); if (r.vMin < 29.9) faute(profil + ' graine ' + g + ' : sous 30 cm³'); }
  const T = R.map((r) => r.t).sort((a, b) => a - b), med = T[T.length >> 1];
  console.log(`\n== robot « ${profil} » : ${n} graines, ${R.filter((r) => r.fini).length} finies ; durée min ${(T[0] / 60).toFixed(1)} / médiane ${(med / 60).toFixed(1)} / max ${(T.at(-1) / 60).toFixed(1)} min ; calcul ${((Date.now() - t0) / n).toFixed(0)} ms par partie`);
  const par = {}; for (const r of R) for (const [id, d] of r.buts) (par[id] = par[id] || []).push(d);
  console.log('   secondes par but (médiane/max) : ' + Object.entries(par).map(([k, v]) => { v.sort((a, b) => a - b); return `${k} ${v[v.length >> 1]}/${v.at(-1)}`; }).join(' · '));
  const rates = {}; for (const r of R) for (const k of r.rates) rates[k] = (rates[k] || 0) + 1;
  console.log('   buts finis d’office (jamais bloqué) : ' + (JSON.stringify(rates)) + ' ; coups de pouce par partie : ' + (R.reduce((s, r) => s + r.aides, 0) / n).toFixed(2));
  const ty = {}; for (const r of R) for (const k in r.types) ty[k] = (ty[k] || 0) + 1;
  console.log('   événements (part des parties) : ' + Object.entries(ty).map(([k, v]) => `${k} ${Math.round(v / n * 100)}%`).join(' · '));
  console.log('   bulles par partie : ' + (R.reduce((s, r) => s + r.bulles.length, 0) / n).toFixed(0) + ' ; volume final médian ' + Math.round(R.map((r) => r.V).sort((a, b) => a - b)[n >> 1]));
  if (JOURNAL) { console.log(R[0].buts); for (const [t, q, x] of R[0].bulles) console.log('  ' + t.toFixed(0).padStart(4) + ' ' + (q || '—') + ' : ' + x); }
}
console.log(fautes ? '\n' + fautes + ' FAUTES' : '\ntout passe'); process.exit(fautes ? 1 : 0);
