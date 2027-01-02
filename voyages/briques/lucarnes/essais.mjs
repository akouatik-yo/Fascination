/* Lucarnes · essais sans écran : cent parties simulées de chaque jeu.   node essais.mjs */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname);
const monde = { console }; monde.window = monde; monde.globalThis = monde; vm.createContext(monde);
for (const f of ['lu-noyau.js', 'lu-regles.js', '../lois/lo-noyau.js', '../lois/lo-automate.js', '../lois/lo-rle.js', '../lois/lo-motifs.js'])
  vm.runInContext(fs.readFileSync(path.join(ICI, f), 'utf8'), monde, { filename: f });
const LU = monde.LU, S = LU.sol, H = LU.coeurs, D = LU.mines;
let fautes = 0;
const exiger = (v, m) => { if (!v) { fautes++; if (fautes < 12) console.error('FAUTE : ' + m); } };
const rang = (n) => (n % 13) + 1, rouge = (n) => ((n / 13) | 0) % 2 === 1;

/* solitaire */
let gagnees = 0;
for (let g = 1; g <= 100; g++) {
  const s = S.donner(g * 977, g % 2 ? 1 : 3), vus = new Set();
  for (let k = 0; k < 1500 && !S.gagne(s); k++) {
    const L = S.coups(s);
    const cle = JSON.stringify([s.t, s.f, s.defausse, s.pioche]);
    vus.add(cle);
    let fait = false;
    for (const c of L) {
      if (!S.jouer(s, c)) continue;
      if (!c.pioche && vus.has(JSON.stringify([s.t, s.f, s.defausse, s.pioche]))) { S.annuler(s); continue; }
      fait = true; break;
    }
    if (!fait) break;
    const tout = [...s.pioche, ...s.defausse, ...s.f.flat(), ...s.t.flatMap((t) => t.c)];
    exiger(tout.length === 52 && new Set(tout).size === 52, 'solitaire : 52 cartes');
    for (const t of s.t) {
      exiger(t.v <= t.c.length && (t.v > 0 || !t.c.length), 'solitaire : cartes visibles');
      const v = t.c.slice(t.c.length - t.v);
      for (let i = 1; i < v.length; i++) exiger(rang(v[i - 1]) === rang(v[i]) + 1 && rouge(v[i - 1]) !== rouge(v[i]), 'solitaire : suite alternée');
    }
    s.f.forEach((p, e) => p.forEach((c, i) => exiger(c === e * 13 + i, 'solitaire : fondation')));
  }
  if (S.gagne(s)) gagnees++;
  const n = s.hist.length; for (let i = 0; i < n; i++) S.annuler(s);
  exiger(!s.hist.length, 'solitaire : annuler');
}
exiger(gagnees > 5, 'solitaire : des parties se gagnent');
console.log('solitaire : 100 parties, ' + gagnees + ' gagnées par le joueur naïf');

/* dame de pique */
const natures = ['blaireau', 'blaireau', 'mousse', 'loutre'], scores = [0, 0, 0, 0];
let manches = 0, lunes = 0;
for (let g = 1; g <= 100; g++) {
  const p = H.nouvelle(g * 31), r = LU.alea(g);
  while (p.phase !== 'fin' && p.manche < 60) {
    H.donner(p);
    if (p.phase === 'passe') exiger(H.passer(p, p.mains.map((m, i) => H.choisirPasse(m, natures[i], r))), 'cœurs : passe');
    let premier = true;
    while (p.phase === 'jeu') {
      if (p.pli.length === 4) { H.ramasser(p); continue; }
      const c = H.choisir(p, p.tour, natures[p.tour], r);
      if (premier) { exiger(c === 27, 'cœurs : le deux de trèfle ouvre'); premier = false; }
      if (!p.pli.length && ((c / 13) | 0) === 1 && !p.brise) exiger(p.mains[p.tour].every((x) => ((x / 13) | 0) === 1), 'cœurs : cœurs non brisés');
      exiger(H.jouer(p, c), 'cœurs : carte légale');
      if (fautes > 20) process.exit(1);
    }
    manches++; if (p.lune >= 0) lunes++;
    const t = p.marques.reduce((a, b) => a + b, 0);
    exiger(t === (p.lune >= 0 ? 78 : 26), 'cœurs : 26 points par manche');
  }
  exiger(p.phase === 'fin', 'cœurs : la partie finit');
  const min = Math.min(...p.totaux); p.totaux.forEach((t, i) => { if (t === min) scores[i]++; });
}
console.log('dame de pique : 100 parties, ' + manches + ' manches, ' + lunes + ' grands chelems, victoires (blaireau, blaireau, mousse, loutre) ' + scores.join(' '));

/* démineur : un joueur qui raisonne gagne toute grille garantie */
for (const taille of Object.keys(D.tailles)) {
  let sures = 0, t0 = Date.now(), pire = 0;
  const n = 100;
  for (let g = 1; g <= n; g++) {
    const p = D.nouvelle(taille), i0 = (g * 37) % (p.l * p.h), d = Date.now();
    D.toucher(p, i0, g * 101);
    pire = Math.max(pire, Date.now() - d);
    exiger(p.etat !== 'perdu', 'mines : premier toucher sûr');
    exiger(p.mines.reduce((a, b) => a + b, 0) === p.m, 'mines : compte');
    if (p.sur) { sures++; exiger(D.resoluble(p, i0), 'mines : résoluble'); }
    for (let i = 0; i < p.l * p.h; i++) if (!p.mines[i]) D.toucher(p, i);
    exiger(p.etat === 'gagne', 'mines : victoire');
    const q = D.nouvelle(taille); D.toucher(q, i0, g);
    const m = q.mines.indexOf(1);
    if (q.etat === 'jeu') { D.marquer(q, m); exiger(D.toucher(q, m) === 'jeu', 'mines : le drapeau protège'); D.marquer(q, m); exiger(D.toucher(q, m) === 'perdu', 'mines : défaite'); }
  }
  console.log('démineur ' + taille + ' : ' + n + ' grilles, ' + sures + ' sans hasard, ' + Math.round((Date.now() - t0) / n) + ' ms en moyenne, pire ' + pire + ' ms');
}

/* jeu de la vie : le moteur et les données de « lois » */
const LO = monde.LO;
let n = 0;
for (const m of LO.motifs.liste.filter((x) => x.regle === 'B3/S23' && x.periode && x.periode <= 30 && x.type !== 'canon').slice(0, 100)) {
  const f = LO.motifs.forme(m.id), R = LO.automate.reference({ l: 96, h: 96, regle: m.regle });
  for (const [x, y] of f.cellules) R.ecrire(40 + x, 40 + y, 1, 1, [1]);
  const a = R.lire(); R.pas(m.periode); const b = R.lire(), v = m.vitesse || [0, 0];
  if (m.type === 'oscillateur' || m.type === 'stable' || m.type === 'vaisseau') {
    let ok = true;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (a[y * 96 + x] !== b[(((y + v[1] + 96) % 96) * 96) + ((x + v[0] + 96) % 96)]) ok = false;
    if (m.type !== 'vaisseau' || m.id === 'planeur') exiger(ok, 'vie : ' + m.id);
    n++;
  }
}
console.log('jeu de la vie : ' + n + ' figures rejouées sur leur période');
console.log(fautes ? fautes + ' FAUTES' : 'tout est juste');
process.exit(fautes ? 1 : 0);
