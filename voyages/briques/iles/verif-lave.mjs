/* Vérification de la lave et de l'érosion, sans navigateur : node verif-lave.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['il-noyau.js', 'il-terrain.js', 'il-lave.js']) (0, eval)(fs.readFileSync(path.join(ici, f), 'utf8'));
const IL = globalThis.IL, N = IL.noyau; let ko = 0;
const dire = (nom, ok, d) => { console.log((ok ? 'ok  ' : 'KO  ') + nom + (d ? ' : ' + d : '')); if (!ok) ko++; };
const plan = (pente, l = 96) => { const c = N.champ({ l, h: l, cote: 10, fond: 0 }); for (let j = 0; j < l; j++) for (let i = 0; i < l; i++) c.fond[j * l + i] = 200 + (l - j) * 10 * pente; return c; };

{ /* bilan de matière */
  const c = plan(0.2), v0 = IL.terrain.volume(c), e = IL.lave.creer(c, { p: { froid: 60 } });
  e.sources = [{ x: 0, z: -300, debit: 60, rayon: 15 }];
  for (let q = 0; q < 1500; q++) e.pas(1);
  e.sources[0].debit = 0; for (let q = 0; q < 1500; q++) e.pas(1);
  const v = IL.terrain.volume(c) - v0, inj = e.bilan.injecte;
  dire('matière conservée (injecté = mobile + figé)', Math.abs(v - inj) / inj < 1e-4, `écart ${(100 * (v - inj) / inj).toExponential(1)} %, figé ${(100 * e.bilan.fige / inj).toFixed(0)} %`);
}
{ /* la lave descend, et ne remonte pas */
  const c = plan(0.2), e = IL.lave.creer(c); e.sources = [{ x: 0, z: 0, debit: 60, rayon: 15 }];
  for (let q = 0; q < 300; q++) e.pas(1); let haut = 0, bas = 0; for (let k = 0; k < c.lave.length; k++) (((k / c.l) | 0) < 44 ? (haut += c.lave[k]) : (bas += c.lave[k]));
  dire('descend la pente', haut < bas * 0.02, `amont ${(100 * haut / bas).toFixed(1)} %`);
}
{ /* fluide loin, visqueuse courte et épaisse */
  const portee = (fl) => { const c = plan(0.12), e = IL.lave.creer(c, { p: { fluidite: fl, froid: 0 } }); e.sources = [{ x: 0, z: -350, debit: 40, rayon: 15 }]; for (let q = 0; q < 300; q++) e.pas(1); let j1 = 0, mx = 0; for (let k = 0; k < c.lave.length; k++) if (c.lave[k] > 0.05) { j1 = Math.max(j1, (k / c.l) | 0); mx = Math.max(mx, c.lave[k]); } return [(j1 * 10 - 130), mx]; };
  const a = portee(3), b = portee(0.03);
  dire('fluide : plus loin et plus mince', a[0] > b[0] * 1.3 && a[1] < b[1], `fluide ${a[0]} m / ${a[1].toFixed(1)} m ; visqueuse ${b[0]} m / ${b[1].toFixed(1)} m`);
}
{ /* seuil : une couche trop mince sur une pente faible reste en place */
  const c = plan(0.05), e = IL.lave.creer(c); const k = 48 * 96 + 48; c.lave[k] = 0.05; const e2 = IL.lave.creer(c, { p: { froid: 0 } }); e2.T[k] = 950; for (let q = 0; q < 60; q++) e2.pas(1);
  dire('seuil de Bingham : trop mince, elle reste', c.lave[k] > 0.049, c.lave[k].toFixed(4) + ' m');
}
{ /* une coulée figée détourne la suivante */
  const c = plan(0.15), e = IL.lave.creer(c, { p: { froid: 60 } }); e.sources = [{ x: 0, z: -300, debit: 50, rayon: 15 }]; for (let q = 0; q < 700; q++) e.pas(1); e.sources[0].debit = 0; for (let q = 0; q < 900; q++) e.pas(1);
  let axe = 0; for (let k = 0; k < c.roche.length; k++) axe = Math.max(axe, c.roche[k]); dire('figée : elle devient relief', axe > 0.3, axe.toFixed(1) + ' m d’épaisseur');
}
{ /* rivières : la matière arrachée est comptée */
  const c = IL.terrain.batir(IL.terrain.neuve(7)); const v0 = IL.terrain.volume(c), b0 = { ...c.plus.bilan }; const f0 = c.fond.slice();
  IL.terrain.pas(c, 25000, { corail: 0, houle: 0, enfonce: 0 }); let creuse = 0; for (let k = 0; k < f0.length; k++) creuse += f0[k] - c.fond[k];
  const perte = v0 - IL.terrain.volume(c) + creuse * c.cote ** 2, dite = c.plus.bilan.mer - b0.mer;
  dire('érosion : relief perdu = sédiments partis au large', Math.abs(perte - dite) / dite < 0.01, `${(perte / 1e6).toFixed(1)} contre ${(dite / 1e6).toFixed(1)} millions de m³`);
}
{ /* états */
  const c = plan(0.2), e = IL.lave.creer(c); e.sources = [{ x: 0, z: -200, debit: 60, rayon: 15 }]; for (let q = 0; q < 200; q++) e.pas(1);
  const c2 = N.champDe(JSON.parse(JSON.stringify(N.champEtat(c)))), e2 = IL.lave.creer(c2); e2.restaurer(JSON.parse(JSON.stringify(e.etat())));
  for (let q = 0; q < 100; q++) { e.pas(1); e2.pas(1); } let d = 0; for (let k = 0; k < c.lave.length; k++) d = Math.max(d, Math.abs(c.lave[k] - c2.lave[k]));
  dire('sauvegarde puis suite', d < 0.35, 'écart max ' + d.toFixed(4) + ' m');
}
console.log(ko ? ko + ' échec(s)' : 'tout est bon'); process.exit(ko ? 1 : 0);
