/* Fracas · les mécanismes et les niveaux survivent à photo / restaurer, au bit près. node essais-mecanismes.mjs */
import { charger } from './essais-niveaux.mjs';
const FC = await charger(); let faux = 0, n = 0;
for (const N of FC.niveaux) for (const [i, s] of N.solutions.entries()) for (const quand of [1.2, 5]) {
  const m = FC.monde(N, 3); let k = 0; const suite = (nb) => { for (let q = 0; q < nb; q++) { if (k < s.tirs.length && q % 200 === 0) m.tirer(s.tirs[k++]); m.pas(); } return m.empreinte(); };
  suite(quand * 60); const p = m.photo(), k0 = k, e0 = JSON.stringify(m.e.mec), a = suite(600), ea = JSON.stringify(m.e.mec), ga = m.but.gagne; m.restaurer(p); k = k0; const e1 = JSON.stringify(m.e.mec), b = suite(600), eb = JSON.stringify(m.e.mec); n++;
  if (a !== b || e0 !== e1 || ea !== eb || ga !== m.but.gagne) { faux++; console.log('DIFFERENT', N.id, i, quand, a, b); } m.liberer();
}
console.log(`${n - faux}/${n} identiques`); process.exit(faux ? 1 : 0);
