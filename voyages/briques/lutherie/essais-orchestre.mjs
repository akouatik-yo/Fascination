/* La Lutherie impossible · essais de l'orchestre sur une horloge fabriquée. node essais-orchestre.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const memoire = new Map();
const stock = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v) };
const ctx = { console, performance }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['./lu-orchestre.js', './lu-partition.js']) vm.runInContext(readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
const LU = ctx.LU;
let t = 100, rates = 0;
const journal = [], poses = [];
let doigts = true; const places = [], TOUS = ['arche', 'verres', 'galets', 'grognon', 'boite', 'ombres', 'orage', 'carillon', 'rouleuse', 'manege', 'grimace'];
const neuf = () => LU.creerOrchestre({ joueur: () => doigts, place: (id, prise) => places.push([id, prise]), horloge: () => t, stock, jouer: (id, e) => { journal.push({ ...e, inst: id, t }); return true; }, etat: (id) => ({ niveau: id.length }), poser: (id, e) => poses.push([id, e.niveau]), instruments: () => TOUS });
const juge = (nom, ok, d) => { if (!ok) rates++; console.log((ok ? 'ok   ' : 'RATÉ ') + nom + (d ? ' : ' + d : '')); };
/* avance l'horloge par pas irréguliers, comme une minuterie chargée */
let g = 3; const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
const avancer = (o, s, pasMax = 0.014) => { const fin = t + s; while (t < fin) { t = Math.min(fin, t + 0.006 + hasard() * pasMax); o.pas(); } };

let o = neuf();
juge('chaise sans instrument', o.toucher(1, null) === 'sans-instrument');
juge('chaise armée', o.toucher(1, 'arche') === 'arme');
avancer(o, 2.5); /* on réfléchit avant de jouer : ce silence ne doit pas entrer dans la boucle */
const t0 = t;
o.noter('arche', { type: 'pincer', id: 1, f: 1 }); avancer(o, 0.75); o.noter('arche', { type: 'pincer', id: 2, f: 2 });
o.noter('verres', { type: 'frotter', id: 9 }); avancer(o, 1.25);
const duree = t - t0;
juge('retouche : elle joue', o.toucher(1, 'arche') === 'joue');
juge('silence d’avant écarté, autre instrument ignoré', Math.abs(o.chaises[0].duree - duree) < 1e-6 && o.chaises[0].evts.length === 3, `boucle de ${o.chaises[0].duree.toFixed(3)} s, ${o.chaises[0].evts.length} événements`);
juge('l’instrument retrouve son état de départ', poses.length === 1 && poses[0][0] === 'arche');
journal.length = 0;
const debut = o.chaises[0].debut, D = o.chaises[0].duree;
avancer(o, 400 * D);
const n1 = journal.filter((e) => e.inst === 'arche' && e.type === 'pincer' && e.f === 1);
let derive = 0, retard = 0;
n1.forEach((e, k) => { derive = Math.max(derive, Math.abs(e.quand - (debut + k * D))); retard = Math.max(retard, Math.abs(e.t - e.quand)); });
juge('400 tours sans dérive', n1.length >= 400 && derive < 1e-6, `${n1.length} tours, écart à la grille ${derive.toExponential(1)} s, remise au plus à ${(retard * 1000).toFixed(0)} ms de l’heure prévue (l’heure exacte voyage dans quand)`);
juge('chaque tour lâche ses notes', journal.filter((e) => e.type === 'relacher' && e.chaise === 1).length >= 399);
juge('événements marqués de la chaise', journal.every((e) => e.chaise === 1));
o.toucher(1, null); juge('retouche : elle se tait', o.chaises[0].etat === 'tue' && journal.at(-1).type === 'relacher');
journal.length = 0; avancer(o, 3.3 * D); juge('muette : rien', journal.length === 0);
o.toucher(1, null); avancer(o, 2 * D);
const reprise = journal.filter((e) => e.type === 'pincer' && e.f === 1);
juge('reprise en phase, sans rafale', reprise.length === 2 && Math.abs(((reprise[0].quand - debut) / D) % 1) < 1e-6 && journal.length <= 7, `${journal.length} événements en deux tours`);
/* absence longue : pas de rattrapage */
journal.length = 0; t += 500; o.pas(); avancer(o, 0.1);
juge('après une veille, pas de rattrapage en rafale', journal.length <= 3, `${journal.length} événement(s)`);
/* deux chaises de longueurs différentes */
o.toucher(2, 'verres'); o.noter('verres', { type: 'frotter', id: 1 }); avancer(o, 3.0); o.toucher(2, 'verres');
journal.length = 0; avancer(o, 30);
const c1 = journal.filter((e) => e.chaise === 1 && e.type === 'pincer' && e.f === 1).length, c2 = journal.filter((e) => e.chaise === 2 && e.type === 'frotter').length;
juge('deux longueurs ensemble', Math.abs(c1 - 30 / D) <= 1 && Math.abs(c2 - 10) <= 1, `${c1} et ${c2} tours en 30 s`);
/* sauvegarde et rechargement */
o.toutTaire();
o = neuf();
juge('rechargée : deux chaises retrouvées, muettes', o.chaises[0].etat === 'tue' && o.chaises[1].etat === 'tue' && o.chaises[0].evts.length === 3);
journal.length = 0; o.rejouer(1); avancer(o, D * 1.5);
juge('elle rejoue depuis le début', journal[0].type === 'pincer' && journal[0].f === 1);
o.vider(1); juge('vider', o.chaises[0].etat === 'vide'); juge('puis annuler', o.annulerVider() && o.chaises[0].evts.length === 3);
/* le contexte audio recréé : l'horloge repart de zéro */
t = 1000; o.vider(2); o.rejouer(1); avancer(o, D); journal.length = 0; t = 0.01; avancer(o, D * 3);
juge('horloge audio repartie de zéro : la boucle continue', journal.filter((e) => e.type === 'pincer' && e.f === 1).length >= 2 && journal.length <= 14, `${journal.length} événements en trois tours`);
/* le petit concert : des musiciens à part, tes chaises restent à toi */
journal.length = 0; o.rejouer(1);
const avant = JSON.stringify(o.chaises.map((c) => c.id)), P = LU.partition('bal', TOUS);
juge('concert lancé, tes chaises se taisent', o.jouerConcert(P) && !!o.concert && o.chaises.every((c) => c.etat !== 'joue'), P.titre + ', ' + P.duree.toFixed(0) + ' s, ' + P.musiciens.length + ' musiciens');
journal.length = 0; avancer(o, P.duree + 2);
juge('concert joué une fois, en entier, puis fini', !o.concert && journal.length === P.musiciens.reduce((s, m) => s + m.evts.length, 0) && journal.every((e) => e.chaise === 5), `${journal.length} gestes`);
juge('tes chaises sont intactes', JSON.stringify(o.chaises.map((c) => c.id)) === avant);
o.vider(4); o.jouerConcert(P); avancer(o, 12);
juge('pendant le concert on enregistre sur une chaise', o.toucher(4, 'verres') === 'arme' && !!o.concert);
doigts = false; o.noter('arche', { type: 'pincer', f: 6 }); juge('un son sans doigt ne prend la place de personne', places.length === 0);
doigts = true; o.noter('arche', { type: 'pincer', f: 7 }); journal.length = 0; avancer(o, 5);
juge('jouer de l’arche : son musicien te laisse la place', places.length === 1 && places[0][1] && !journal.some((e) => e.inst === 'arche' && e.type === 'note'));
avancer(o, 12); juge('tu t’arrêtes : il reprend, sans rafale', places.length === 2 && !places[1][1] && journal.some((e) => e.inst === 'arche' && e.type === 'note') && journal.every((e) => Math.abs(e.t - e.quand) < 0.1));
o.noter('verres', { type: 'frotter', f: 7 }); avancer(o, 2); o.toucher(4, 'verres'); avancer(o, P.duree);
juge('après le concert ta partie reste et continue', !o.concert && o.chaises[3].etat === 'joue' && o.chaises[3].evts.some((e) => e.e.f === 7), o.chaises.map((c) => c.etat).join(' '));
o.jouerConcert(P); avancer(o, 20); journal.length = 0; o.arreterConcert(); juge('arrêté : tout le monde lâche', !o.concert && journal.filter((e) => e.type === 'relacher' && e.chaise === 5).length === P.musiciens.length);
juge('trop peu de musiciens : pas de concert', LU.partition('bal', ['grognon']) === null);
for (const q of LU.partitions) { const w = LU.partition(q.cle); juge('partition « ' + q.titre + ' » saine', w.musiciens.every((m) => m.evts.every((e, i) => e.t >= 0 && e.t < w.duree && (!i || e.t >= m.evts[i - 1].t))) && w.vues.every((v, i) => !i || v.t > w.vues[i - 1].t), w.vues.length + ' plans, ' + w.duree.toFixed(0) + ' s'); }
/* noter pendant qu'on rejoue : jamais de rejeu enregistré */
o.toucher(3, 'arche'); o.noter('arche', { type: 'pincer', chaise: 1 }); o.noter('arche', { type: 'note', degre: 1 });
juge('une relecture ne s’enregistre pas', o.chaises[2].etat === 'arme');
o.quitte('arche'); juge('quitter une chaise armée la libère', o.chaises[2].etat === 'vide');
o.toucher(3, 'arche'); o.noter('arche', { type: 'pincer' }); avancer(o, 1.5); o.quitte('arche');
juge('quitter pendant qu’elle retient : la boucle se referme et joue', o.chaises[2].etat === 'joue' && Math.abs(o.chaises[2].duree - 1.5) < 0.02);
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout passe');
process.exit(rates ? 1 : 0);
