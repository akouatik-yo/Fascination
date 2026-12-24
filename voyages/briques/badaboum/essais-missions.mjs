/* Badaboum & Fils · les missions jouées dans le moteur, sans navigateur.
   node essais-missions.mjs [id…]      : la solution « demo » doit gagner, l'essai évident doit rater (et les « pistes » sont jouées pour information).
   node essais-missions.mjs --libre    : toutes les bâtisses du constructeur montent sans erreur. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
globalThis.BF = {};
const plus = fs.readdirSync(ICI).filter((f) => /^bf-(regles|structures-|moteur-|charges-).*\.js$|^bf-regles\.js$/.test(f)).sort();
const fichiers = ['bf-moteur.js', 'bf-charges.js', 'bf-structures.js', ...plus, 'bf-travail.js', 'bf-constructeur.js', 'bf-bureau.js'];
for (const f of fichiers) vm.runInThisContext(fs.readFileSync(path.join(ICI, f), 'utf8'), { filename: f });
const BF = globalThis.BF;

const T = (l) => l.split(',').map((q) => { const [accroche, type, t, sens] = q.trim().split(/\s+/); return { accroche, type, t: +t, sens }; });
/* ce qu'un joueur essaie d'abord (MISSIONS.md, « D'abord ») */
export const NAIF = {
  mimosas: 'A3 timide 0,B3 timide 0,C3 timide 0,D3 timide 0',
  pluvier: 'C0 timide 0,B0 timide 0',
  hotel: 'A0 timide 0,B0 timide 0,C0 timide 0,D0 timide 0,E0 timide 0',
  acacias: 'A0 timide 0,B0 timide 0,C0 timide 0,D0 timide 0,E0 timide 0,F0 timide 0,G0 timide 0,H0 timide 0',
  noix: 'h0d costaude 0 droite',
};

function batisse(m) {
  const S = BF.structures[m.structure].batir(m.params || {});
  if (m.trous && m.trous.length) { const hors = new Set(), acc = new Set(m.trous); for (const a of S.accroches) if (acc.has(a.id)) for (const e of a.elements) hors.add(e); S.elements = S.elements.filter((e) => !hors.has(e.id)); S.noeuds = S.noeuds.filter((n) => !hors.has(n.a) && !hors.has(n.b)); S.accroches = S.accroches.filter((a) => !acc.has(a.id)); }
  return S;
}
export function jouer(m, charges, graine) {
  const S = batisse(m), b = S.boite;
  const voisins = (m.voisins || []).map((v) => ({ id: v.id, x: v.x != null ? v.x : v.cote > 0 ? b.x1 + v.d + (v.l || 7) / 2 : b.x0 - v.d - (v.l || 7) / 2, z: v.z || 0, l: v.l || 7, h: v.h || 6, p: v.p || 7, fragile: v.fragile == null ? 0.6 : v.fragile }));
  const zone = m.zoneAbs ? m.zoneAbs : m.zone ? { x0: b.x0 + m.zone[0] * (b.x1 - b.x0), x1: b.x1 + m.zone[1] } : null;
  const inconnues = charges.filter((c) => !BF.accroche(S, c.accroche)).map((c) => c.accroche);
  if (inconnues.length) return { inconnues, accroches: S.accroches.map((a) => a.id) };
  /* MAXV=450 : le calcul allégé des appareils modestes (BF.allege) */
  if (process.env.MAXV && BF.allege) BF.allege(S, +process.env.MAXV);
  const t0 = Date.now(), film = BF.simuler({ structure: S, charges: BF.tirs(charges, S), voisins, zone, graine: graine || 3, duree: m.duree, maxVivants: S.maxVivants });
  return { bilan: film.bilan, jugement: BF.juger(m, film.bilan, charges), secondes: (Date.now() - t0) / 1000 };
}
function dire(m, charges, nom, attendu) {
  const r = jouer(m, charges);
  if (r.inconnues) { console.log('  ?', m.id, nom, 'accroches inconnues :', r.inconnues.join(' '), '\n      connues :', r.accroches.join(' ').slice(0, 400)); return attendu == null; }
  const b = r.bilan, j = r.jugement, ok = attendu == null || j.reussi === attendu;
  console.log(ok ? (attendu == null ? '  ·' : '  ok') : '  RATÉ', m.id, nom, j.reussi ? 'gagne' : 'perd', 'étoiles ' + j.etoiles.map(Number).join(''), `tas ${b.hauteurTas} bruit ${b.bruit} poussière ${b.poussiere}${m.zone ? ' trou ' + b.dansZone : ''}`, b.voisins.map((v) => v.id + ':' + v.coup).join(' '), r.secondes.toFixed(1) + ' s');
  return ok;
}

const args = process.argv.slice(2);
if (args.includes('--libre')) {
  let n = 0, ko = 0;
  const base = { genre: 'immeuble', nom: 'x', style: 'logements', enseigne: true, hauteur: 30, odette: 8, boulangerie: 0, trous: [] };
  for (const tz of [1, 2]) for (let tx = 1; tx <= (tz > 1 ? 7 : 12); tx++) for (const etages of [1, 2, 6, 14]) for (const noyau of [null, 0, tx - 1]) {
    if (etages * tx * tz > 96) continue; n++;
    try { BF.tournage({ structure: batisse(BF.constructeur.mission(Object.assign({}, base, { etages, tx, tz, noyau }))), charges: [] }); } catch (e) { ko++; if (ko < 6) console.log(tz, tx, etages, noyau, e.message); }
  }
  console.log(n, 'bâtisses,', ko, 'refusées'); process.exit(ko ? 1 : 0);
}
let fautes = 0;
for (const m of BF.missions) {
  if (m.bientot || (args.length && !args.includes(m.id))) continue;
  try { if (m.demo) { if (!dire(m, m.demo, 'demo', true)) fautes++; } else if (m.piste) dire(m, m.piste, 'piste', null); } catch (e) { console.log('  RATÉ', m.id, e.message); fautes++; }
  const naif = NAIF[m.id] ? T(NAIF[m.id]) : m.naif; if (naif && !dire(m, naif, 'essai évident', false)) fautes++;
}
console.log(fautes ? fautes + ' attente(s) non tenue(s)' : 'tout est conforme'); process.exit(fautes ? 1 : 0);
