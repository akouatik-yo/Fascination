/* Contrôle sans navigateur : aucune mesure en double, aucune expérience sans étape, aucun parcours de plus de dix minutes.
   node essai-controle.mjs   (code de sortie 1 au moindre défaut) */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { fiches, lire } from './essai-fiches.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const w = { VOYAGES_FICHES: fiches() }; w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(ICI, 'essais-parcours.js'), 'utf8'), w);
const P = w.VOYAGES_PARCOURS, l = lire(); let rate = 0; const dit = (ok, t) => { if (!ok) rate++; console.log((ok ? 'VU    ' : 'RATÉ  ') + t); };

const vues = new Map();
for (const p of P) for (const b of p.modules) for (const m of Object.values(b.mesures || {}).concat(b.scenes.map((s) => s.mesures || []))) for (const x of m) vues.set(x, (vues.get(x) || []).concat(p.n));
const doubles = [...vues].filter(([, n]) => n.length > 1);
dit(!doubles.length, 'mesures : ' + vues.size + ', en double : ' + doubles.length + (doubles.length ? ' (' + doubles.slice(0, 5).map(([k, n]) => k + ' ' + n.join('/')).join(' ; ') + ')' : ''));
dit(P.every((p) => p.modules.every((b) => b.scenes.every((s) => s.mesures && s.mesures.length))), 'chaque étape a sa mesure');

const manoir = new Set(w.VOYAGES_MANOIR_FICHES), preuves = [...vues.keys()].filter((k) => k.startsWith('preuve:')).map((k) => k.slice(7));
const sans = l.filter((e) => !manoir.has(e.id) && !preuves.includes(e.id));
dit(!sans.length, 'expériences : ' + l.length + ', avec une étape : ' + (l.length - sans.length - manoir.size) + ', réservées au tour du manoir : ' + manoir.size + ', sans étape : ' + sans.length + (sans.length ? ' (' + sans.slice(0, 5).map((e) => e.id).join(', ') + ')' : ''));
dit(!w.VOYAGES_ABSENTES.length, 'expériences nommées dans les règles qui n’existent pas : ' + (w.VOYAGES_ABSENTES.join(', ') || 'aucune'));
const theme = P.filter((p) => p.groupe === 'theme');
dit(theme.length >= 12, 'parcours thématiques : ' + theme.length);

/* la durée : la même formule que le robot, en gros (ouverture, repos, son, fermeture, étapes) */
const duree = (p) => 12 + p.modules.reduce((t, b) => t + (b.m === 'boutique' ? 0 : 9 + (b.repos || 6) + 5) + (b.son ? 9 : 0) + b.scenes.reduce((s, e) => s + (e.est || 4.5 + (e.repos || 6) + 6.1), 0), 0);
const longs = P.filter((p) => duree(p) > (p.minutes || 10) * 60 - 25);
dit(!longs.length, 'durée : aucun parcours de plus de neuf minutes et demie' + (longs.length ? ' (' + longs.map((p) => p.n + ' ' + p.titre + ' ' + Math.round(duree(p) / 60) + ' min').join(', ') + ')' : ''));
const somme = (g) => { const l2 = P.filter((p) => p.groupe === g); return [l2.length, Math.round(l2.reduce((s, p) => s + duree(p), 0) / 60)]; };
for (const g of ['theme', 'sens', 'plus', 'atelier']) console.log('      ' + g + ' : ' + somme(g)[0] + ' séances, ' + somme(g)[1] + ' min');
if (process.argv.includes('liste')) for (const p of P.filter((p) => p.groupe !== 'atelier')) console.log(String(p.n).padStart(3), p.titre, '·', p.qui, '·', (duree(p) / 60).toFixed(1), 'min ·', p.modules.reduce((s, b) => s + b.scenes.length, 0), 'étapes');
process.exit(rate ? 1 : 0);
