/* La Maison Patatras · l'atelier, sans écran : les leçons (leur solution marche, rien ne marche sans elle), chaque « idée » prête à poser, et « Continue ».
   node essais-atelier.mjs */
import { MP, FC } from './charger-moteur.mjs';
import { createRequire } from 'node:module';
MP.jeu = { ecrans: {} }; MP.ui = {}; createRequire(import.meta.url)('./mp-atelier.js');
await FC.pret;
const copie = (o) => JSON.parse(JSON.stringify(o)), fautes = [];
function reussit(doc, but, T) {
  const m = MP.monter(MP.atelierOutils.definition(doc), 1, { photos: false }); m.lancer(); let ok = null;
  for (let i = 0; i < (T || 12) * 60 && ok === null; i++) {
    m.pas(); let v = false;
    if (but === 'cloche') v = m.evenements.some((e) => e.type === 'sonne' && String(e.id).startsWith('fin.'));
    else if (but === 'quilles') v = m.objets.some((o) => String(o.id).startsWith('fin.') && 1 - 2 * (o.qx * o.qx + o.qz * o.qz) < 0.6);
    else { const p = m.parId.get('fin.panier'); v = m.objets.some((o) => (o.type === 'mp-bille' || o.type === 'mp-boule') && Math.abs(o.x - p.x) < 0.33 && o.y < p.y + 0.2 && o.y > 0); }
    if (v) ok = +(i / 60).toFixed(1);
  }
  m.liberer(); return ok;
}
console.log('— leçons');
for (const l of MP.lecons) {
  const doc = { montage: l.montage, depart: l.depart, pieces: copie(l.pieces), ficelles: copie(l.ficelles || []) }, avant = reussit(doc, l.but);
  for (const s of l.solution) { if (s.ficelle) doc.ficelles.push(Object.assign({ id: 'fs', mou: 0.04 }, s.ficelle)); else if (s.regler) doc.pieces.find((p) => p.id === s.regler).seuil = s.seuil; else doc.pieces.push(copie(s)); }
  const apres = reussit(doc, l.but); console.log(l.id.padEnd(10), 'sans :', avant, ' avec :', apres); if (avant !== null || apres === null) fautes.push('leçon ' + l.id);
}
console.log('— idées');
function vider(g) { let r; do r = g.next(); while (!r.done); return r.value; }
let suites = 0, sans = 0;
for (const I of MP.idees) {
  const t = {}; for (const montage of ['mur', 'libre', 'porte']) t[montage] = reussit({ montage, depart: I.depart, pieces: copie(I.pieces), ficelles: copie(I.ficelles || []) }, I.but, 14);
  const h = Date.now(), S = vider(MP.continuer({ montage: 'mur', depart: I.depart, pieces: copie(I.pieces.filter((p) => p.id !== 'fin')), ficelles: copie(I.ficelles || []) }, 4)); /* comme la page : sans le but, qui suivra */
  console.log(I.nom.padEnd(22), 'mur', t.mur, ' libre', t.libre, ' porte', t.porte, ' | continue :', S.map((c) => c.type).join(' ') || '—', '(' + (Date.now() - h) + ' ms)');
  if (t.mur === null || t.libre === null || t.porte === null) fautes.push('idée ' + I.nom); if (S.length) suites += S.length; else sans++;
}
console.log(MP.idees.length + ' idées, ' + suites + ' suites proposées, ' + sans + ' sans suite');
if (fautes.length) { console.error('ÉCHEC : ' + fautes.join(', ')); process.exit(1); }
console.log('tout passe');
