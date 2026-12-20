// Simulation sans tête de Ruche : trois profils de joueur (actif, mixte, qui laisse tourner) sur le vrai moteur et le vrai récit.
// Usage : node ru-simu.mjs [--profil actif|mixte|passif] [--voie partir|rester] [--garde|--expulse] [--bouchon] [--max 14400] [--md]
// Écrit le tableau des temps par jalon (minutes de jeu réelles). Même graine pour tous : résultats reproductibles.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const ICI = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PROFILS = {
  actif: { clicsParS: 3, part: 0.3, achatS: 6 },
  mixte: { clicsParS: 1.5, part: 0.12, achatS: 25 },
  passif: { clicsParS: 0, part: 0, achatS: 150 },
};
function monde(bouchon) {
  const ctx = { console, Math, Date, JSON, Object, Array, String, Number, isFinite, parseInt, parseFloat, Set, Map, Promise, setTimeout, clearInterval, setInterval };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  const f = (n) => vm.runInContext(readFileSync(join(ICI, n), 'utf8'), ctx, { filename: n });
  if (!bouchon && existsSync(join(ICI, 'ru-recit.js'))) f('ru-recit.js');
  f('ru-recit-bouchon.js'); f('ru-moteur.js');
  return ctx;
}
export function simuler(nom, o = {}) {
  const P = PROFILS[nom], ctx = monde(!!o.bouchon), RU = ctx.RU, R = ctx.RU_RECIT;
  RU._graine(o.graine || 7); RU.prepare(); const E = RU.etat; const msgs = []; RU.on('message', () => msgs.push(E.temps));
  const voie = o.voie || 'partir', garde = o.garde !== false, geste = o.geste || 'epargner';
  const pas = 0.25, max = o.max || 14400; let t = 0, ac = 0, prochainAchat = 2, rafale = 0;
  const ligne = [], vus = new Set(); let lastLog = 0;
  const choisirOpt = (c) => {
    if (c.id === 'plan-social') return garde ? 'garder' : 'expulser'; if (c.id === 'depart') return voie; if (c.id === 'danse') return 'suivre'; if (c.id === 'sirop') return 'refuser'; if (c.id === 'pilleuses') return 'accueillir'; if (c.id === 'reine-nuee') return 'reine'; if (c.id === 'lentes') return 'attendre'; if (c.id === 'mesange') return 'ignorer';
    return c.options[0].id;
  };
  while (t < max && !E.fin) {
    // décisions
    const ce = E.choixEnCours;
    if (ce) {
      const c = R.choix.find((x) => x.id === ce.id);
      if (ce.mode === 'attente') { if (geste === 'cueillir') RU.cliquer(); /* sinon on ne clique pas */ }
      else { const id = [...(c.options.map((x) => x.id))].find((x) => x === choisirOpt(c)) || c.options[0].id; if (t - (ce.depuis || 0) > 4) RU.choisir(id); }
    } else {
      if (P.clicsParS || t < 300) { const phase = t < 300 || (t % 60) / 60 < P.part; if (phase) { ac += (P.clicsParS || 3) * pas; while (ac >= 1) { RU.cliquer(); ac -= 1; } } }
      prochainAchat -= pas;
      if (prochainAchat <= 0) { prochainAchat = t < 300 ? Math.min(P.achatS, 8) : P.achatS; for (let k = 0; k < 60; k++) {
          const vis = RU.liste().filter((a) => !/plan-2050|reclam|sortie$/.test(a.id)); const unique = vis.filter((a) => !a.raison), rep = vis.filter((a) => a.raison);
          const non = unique.filter((a) => !RU.peutAcheter(a.id)).sort((a, b) => cout(RU, a) - cout(RU, b))[0], seuil = non ? 0.3 * cout(RU, non) : Infinity;
          const u = unique.filter((a) => RU.peutAcheter(a.id)).sort((a, b) => cout(RU, a) - cout(RU, b))[0] || rep.filter((a) => RU.peutAcheter(a.id) && cout(RU, a) <= seuil).sort((a, b) => cout(RU, a) - cout(RU, b))[0];
          if (!u) break; RU.acheter(u.id); } }
    }
    RU.pas(pas); t += pas;
    for (const id of Object.keys(E.vus)) if (!vus.has(id) && R.jalons.find((j) => j.id === id)) { vus.add(id); ligne.push({ id, min: +(E.temps / 60).toFixed(1), jour: Math.floor(E.jour), pop: Math.round(E.pop), miel: Math.round(E.miel), froid: Math.round(E.froid), fb: Math.round(E.fb) }); }
    if (o.suivi && t - lastLog >= o.suivi) { lastLog = t; console.log((t / 60).toFixed(1) + ' min', 'j' + Math.floor(E.jour), 'acte' + E.acte, 'pop', Math.round(E.pop), 'miel', Math.round(E.miel), 'nectar', Math.round(E.nectar), 'cire', Math.round(E.cire), 'froid', Math.round(E.froid), 'fl', E.flore.toFixed(2), E.saison); }
  }
  const tranches = []; for (const m of msgs) { const k = Math.floor(m / 600); tranches[k] = (tranches[k] || 0) + 1; } for (let k = 0; k < Math.ceil(E.temps / 600); k++) tranches[k] = tranches[k] || 0;
  const silences = []; let pre = 0; for (const m of msgs.concat([E.temps])) { if (m - pre > 120) silences.push([+(pre / 60).toFixed(1), +(m / 60).toFixed(1)]); pre = m; }
  return { tranches, silences, nom, fin: E.fin && E.fin.id, minutes: +(E.temps / 60).toFixed(1), jalons: ligne, achats: E.achats, effondrements: E.effondrements, pop: Math.round(E.pop), clics: E.clics };
}
const cout = (RU, a) => { const c = RU.cout(a.id); return (c.miel || 0) + (c.cire || 0) * 8; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const noms = opt('profil') ? [opt('profil')] : Object.keys(PROFILS);
  for (const n of noms) {
    const r = simuler(n, { voie: opt('voie'), garde: !args.includes('--expulse'), max: +(opt('max', 14400)), bouchon: args.includes('--bouchon'), suivi: opt('suivi') ? +opt('suivi') : 0, geste: opt('geste') });
    console.log('\n== ' + n + ' : fin ' + r.fin + ' en ' + r.minutes + ' min (effondrements ' + r.effondrements + ', clics ' + r.clics + ')');
    console.log('  messages par 10 min :', r.tranches.join(' ')); console.log('  silences > 2 min :', r.silences.length ? r.silences.map((x) => x[0] + '→' + x[1]).join(', ') : 'aucun');
    for (const j of r.jalons) console.log('  ' + String(j.min).padStart(6) + ' min  jour ' + String(j.jour).padStart(3) + '  pop ' + String(j.pop).padStart(6) + '  miel ' + String(j.miel).padStart(8) + '  froid ' + String(j.froid).padStart(4) + '  ' + j.id);
  }
}
