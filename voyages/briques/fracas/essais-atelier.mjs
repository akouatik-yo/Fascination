/* Fracas · essais de l'atelier, d'Armageddon et de leurs engins, dans Node, sans navigateur.   node essais-atelier.mjs */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import url from 'node:url';
const ICI = path.dirname(url.fileURLToPath(import.meta.url));
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const salles = fs.readdirSync(path.join(ICI, 'niveaux-armageddon')).sort((a, b) => (b[0] === '_') - (a[0] === '_') || a.localeCompare(b)).map((f) => 'niveaux-armageddon/' + f);
for (const f of ['vendor/rapier3d.js', 'fc-matieres.js', 'fc-munitions.js', 'fc-regles.js', 'fc-moteur-outils.js', 'fc-moteur-physique.js', 'fc-moteur-reactions.js', 'fc-moteur-buts.js', 'fc-moteur.js', 'fc-mecanismes.js', 'niveaux/_types.js', ...salles, 'fc-armageddon.js', 'fc-atelier.js']) vm.runInThisContext(lire(f), { filename: f });
const FC = globalThis.FC; await FC.pret;

let ok = 0, ko = 0;
const vrai = (cond, quoi) => { if (cond) ok++; else { ko++; console.log('  ÉCHEC : ' + quoi); } };
const avancer = (m, s) => { for (let i = 0; i < s * 60; i++) m.pas(); };
const spectacle = vm.runInThisContext('(' + lire('fc-cinema.js').match(/FC\.spectacle = (\{[\s\S]*?\n  \});/)[1] + ')');

console.log('Armageddon');
vrai(FC.armageddon.length === 8, 'huit salles');
for (const n of FC.armageddon) {
  let m = FC.monde(n, 1); const r = FC.facture.releve(m);
  vrai(n.objets.length <= 56, n.id + ' : ' + n.objets.length + ' objets');
  vrai(Object.keys(n.munitions).every((k) => FC.munitions[k]), n.id + ' : boules connues');
  vrai(Object.values(n.munitions).reduce((a, b) => a + b, 0) >= 14, n.id + ' : munitions généreuses');
  avancer(m, 12);
  const f0 = FC.facture.calculer(m, r);
  vrai(f0.total === 0, n.id + ' : au repos, facture nulle (' + f0.total + ' : ' + f0.lignes.map((l) => l.texte).join(', ') + ')');
  m.liberer();
  m = FC.monde(n, 1); m.strict = true; const rel = FC.facture.releve(m); let t0 = performance.now(), pas = 0, max = 0;
  const marche = (s) => { for (let i = 0; i < s * 60; i++) { m.pas(); pas++; max = Math.max(max, m.objets.length); } };
  for (const t of spectacle[n.id]) { marche(t.attendre); vrai(!!m.tirer(t), n.id + ' : le tir filmé part (' + t.munition + ')'); }
  marche(9);
  const f = FC.facture.calculer(m, rel, { explosions: 2, feux: 1 }), ms = (performance.now() - t0) / pas;
  vrai(f.part > .6, n.id + ' : les tirs filmés démolissent (' + Math.round(f.part * 100) + ' %)');
  vrai(ms < 5, n.id + ' : ' + ms.toFixed(2) + ' ms par pas');
  vrai(max <= 90, n.id + ' : ' + max + ' corps au plus');
  console.log('  ' + n.id.padEnd(16) + Math.round(f.part * 100) + ' %  ' + f.total + ' écus  ' + ms.toFixed(2) + ' ms/pas  ' + max + ' corps au plus');
  m.liberer();
}
// les engins se défont et se refont à l'identique (« retour d'un tir »)
for (const engin of ['rafale', 'scie', 'vortex']) {
  const m = FC.monde(FC.armageddon[1], 1); avancer(m, 1);
  m.tirer({ munition: engin, plateau: -10, inclinaison: 8, puissance: .65 }); avancer(m, .3);
  const p = m.photo(); avancer(m, 3); const a = m.empreinte(); m.restaurer(p); avancer(m, 3);
  vrai(m.empreinte() === a, engin + ' : photo / restaurer identique');
  vrai(FC.fusion(engin, 'boule') === null && /creuset/.test(FC.fusionRatee(engin, 'boule')), engin + ' : refuse le creuset');
  m.liberer();
}
vrai(FC.facture.etoiles(.4, 3, { boule: 10 }) === 0 && FC.facture.etoiles(.86, 9, { boule: 10 }) === 2 && FC.facture.etoiles(.95, 4, { boule: 10 }) === 3 && FC.facture.etoiles(.95, 5, { boule: 10 }) === 2, 'étoiles');

console.log('Atelier');
const A = FC.atelier;
const montage = {
  format: 'fracas-atelier', v: 1, nom: 'Essai', decor: 'labo', but: 'cible-casser', munitions: { boule: 3, bombe: 1, rafale: 1 },
  objets: [
    { id: 'o1', type: 'caisse', x: -2, y: 0, z: -1.2 }, { id: 'o2', type: 'caisse', x: -2, y: .8, z: -1.2 },
    { id: 'o3', type: 'crochet', x: 2, y: 4.4, z: -1.2 }, { id: 'o4', type: 'enclume', x: 2, y: 2.4, z: -1.2 },
    { id: 'o5', type: 'vase', x: 3.8, y: 0, z: -1.2, cible: 1 }, { id: 'o6', type: 'bocal', x: 0, y: 0, z: -1.5, epargne: 1 },
    { id: 'o7', type: 'planche', x: -4.5, y: 0, z: -1, matiere: 'metal', mouille: 1 }, { id: 'o8', type: 'carton', x: 5, y: 0, z: -1, feu: 1 },
  ],
  liens: [{ id: 'l1', type: 'corde', a: 'o4', b: 'o3' }, { id: 'l2', type: 'fil', a: 'o1', b: 'o2' }, { id: 'l3', type: 'charniere', a: 'o7' }],
};
const d = A.relire(montage);
vrai(d && d.objets.length === 8 && d.liens.length === 3 && d.but === 'cible-casser', 'un montage se relit');
vrai(JSON.stringify(A.relire(JSON.parse(JSON.stringify(d)))) === JSON.stringify(d), 'export puis import : identique');
for (const but of ['libre', 'casser', 'cible-casser', 'cible-toucher', 'cible-allumer']) {
  const n = A.niveau(Object.assign({}, d, { but }), 'test');
  vrai(but === 'libre' ? n.libre && !n.buts.length : n.buts.length >= 1, 'but ' + but);
  const m = FC.monde(n, 1); avancer(m, 3);
  vrai(!m.but.rate && (but === 'libre' || !m.but.gagne), 'but ' + but + ' : rien n’est joué avant de tirer (' + (m.but.raison || m.but.fait) + ')');
  m.liberer();
}
{
  const m = FC.monde(A.niveau(d, 'test'), 1); avancer(m, 2);
  const e = m.parId.get('o4');
  vrai(e.y > 2 && m.liens.length >= 3, 'l’enclume pend à sa corde (y ' + e.y.toFixed(2) + ')');
  vrai(m.parId.get('o2').y > 1, 'la caisse posée sur l’autre y reste');
  m.liberer();
  const plan = FC.monde(A.niveau(d, 'plan'), 1);
  vrai(plan.objets.length === 8 && Math.abs(plan.parId.get('o4').y - 2.4 - plan.parId.get('o4').ey) < 1e-6, 'le plan montre chaque objet à sa place, sans rien faire tomber');
  plan.liberer();
}
// les fichiers douteux
vrai(A.relire(null) === null && A.relire({ format: 'autre', objets: [] }) === null && A.relire({ format: 'fracas-atelier' }) === null, 'un fichier étranger est refusé');
{
  const x = A.relire({ format: 'fracas-atelier', nom: 'x'.repeat(500), decor: 'constructor', but: 'n’importe', munitions: { boule: 1e9, inconnue: 3, __proto__: 2 }, objets: [{ id: 'a"<b>', type: 'caisse', x: 1e12, y: 'abc', z: null, matiere: 'toString' }, { id: 'a', type: '__proto__' }, { id: 'b', type: '_boule' }, { id: 'c', type: 'inexistant' }, null].concat(Array.from({ length: 200 }, (_, i) => ({ id: 'q' + i, type: 'quille', x: 0, y: 0, z: 0 }))), liens: [{ type: 'explose', a: 'q1' }, { type: 'corde', a: 'absent', b: 'q1' }, { type: 'corde', a: 'q1' }, { type: 'corde', a: 'q1', b: 'q2' }] });
  vrai(x.objets.length <= 48 && x.objets[0].x === 6.3 && x.objets[0].y === 0 && !x.objets[0].matiere && /^[a-z0-9_-]+$/i.test(x.objets[0].id), 'les valeurs folles sont bornées');
  vrai(x.objets.every((o) => o.type === 'caisse' || o.type === 'quille') && x.liens.length === 1 && x.munitions.boule === 20 && !x.munitions.inconnue && x.but === 'libre' && x.nom.length === 40, 'les types, liens et boules inconnus sont écartés');
  const m = FC.monde(A.niveau(x, 'test'), 1); avancer(m, 1); m.liberer(); vrai(true, 'et le montage nettoyé tourne');
}
// chaque objet de la palette se pose
{
  const types = A.FAMILLES.flatMap((f) => f[1]).filter((t) => FC.types[t]);
  const rates = [];
  for (const t of types) { try { const m = FC.monde(A.niveau(Object.assign(A.neuf(), { objets: [{ id: 'o1', type: t, x: 0, y: 0, z: -1 }] }), 'test'), 1); avancer(m, .5); m.liberer(); } catch (e) { rates.push(t + ' (' + e.message + ')'); } }
  vrai(!rates.length, 'objets de la palette : ' + rates.join(', '));
  console.log('  ' + types.length + ' objets dans la palette');
}
console.log('\n' + ok + ' essais sur ' + (ok + ko) + (ko ? ' : ' + ko + ' échec(s)' : ''));
process.exit(ko ? 1 : 0);
