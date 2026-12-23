/* La Lutherie impossible · essais de l'orchestre sur une horloge fabriquée. node essais-orchestre.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const memoire = new Map();
const stock = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v) };
const ctx = { console, performance }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./lu-orchestre.js', import.meta.url), 'utf8'), ctx);
const LU = ctx.LU;
let t = 100, rates = 0;
const journal = [], poses = [];
const neuf = () => LU.creerOrchestre({ horloge: () => t, stock, jouer: (id, e) => { journal.push({ ...e, inst: id, t }); return true; }, etat: (id) => ({ niveau: id.length }), poser: (id, e) => poses.push([id, e.niveau]), instruments: () => ['arche', 'verres'] });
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
/* concert */
journal.length = 0;
const avant = JSON.stringify(o.chaises.map((c) => c.id));
juge('concert lancé', o.jouerConcert() && o.concert && o.chaises.filter((c) => c.etat === 'joue').length === 3 && o.chaises[3].etat === 'vide', o.concert && o.concert.duree.toFixed(1) + ' s');
const dc = o.concert.duree; o.noter('arche', { type: 'x' });
avancer(o, dc + 3);
const notes = journal.filter((e) => e.type === 'note');
juge('concert joué une fois puis fini', !o.concert && notes.length === LU.concertEcrit(['arche', 'verres']).parties.reduce((s, p) => s + p.evts.length, 0), `${notes.length} notes`);
juge('tes chaises sont revenues', JSON.stringify(o.chaises.map((c) => c.id)) === avant && o.chaises.every((c) => c.etat !== 'joue'));
o.vider(4); o.jouerConcert(); avancer(o, 5);
juge('pendant le concert on prend la quatrième chaise', o.toucher(4, 'arche') === 'arme' && !!o.concert && o.chaises.filter((c) => c.etat === 'joue').length === 3);
o.noter('arche', { type: 'pincer', f: 7 }); avancer(o, 2); o.toucher(4, 'arche'); o.toucher(2, null); avancer(o, 3);
juge('faire taire un interprète sans arrêter les autres', !!o.concert && o.chaises[1].etat === 'tue' && o.chaises[0].etat === 'joue' && o.chaises[3].etat === 'joue');
avancer(o, dc);
juge('après le concert ta partie reste et continue', !o.concert && o.chaises.some((c) => c.etat === 'joue' && c.evts.some((e) => e.e.f === 7)), o.chaises.map((c) => c.etat).join(' '));
juge('concert sans instrument écrit', LU.concertEcrit(['grognon']) === null);
/* noter pendant qu'on rejoue : jamais de rejeu enregistré */
o.toucher(3, 'arche'); o.noter('arche', { type: 'pincer', chaise: 1 }); o.noter('arche', { type: 'note', degre: 1 });
juge('une relecture ne s’enregistre pas', o.chaises[2].etat === 'arme');
o.quitte('arche'); juge('quitter une chaise armée la libère', o.chaises[2].etat === 'vide');
o.toucher(3, 'arche'); o.noter('arche', { type: 'pincer' }); avancer(o, 1.5); o.quitte('arche');
juge('quitter pendant qu’elle retient : la boucle se referme et joue', o.chaises[2].etat === 'joue' && Math.abs(o.chaises[2].duree - 1.5) < 0.02);
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout passe');
process.exit(rates ? 1 : 0);
