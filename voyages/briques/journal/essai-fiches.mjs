/* Voyages · essais · le lecteur : plan/experiences.json (la liste des expériences) → les fiches compactes que jouent l'atelier et l'application.
   `node essai-fiches.mjs [fichier.js]` écrit window.VOYAGES_FICHES (l'assembleur l'appelle). Aucune liste d'étapes n'est écrite à la main.
   Une fiche : [clé, nom, type, juge, lourd, quoi?] ; id = module/clé ; clé = sc/<scène> · menu/<bouton> · commun/<bouton> · niv/<niveau> · salle/<salle> · x/<geste>.
   « quoi » (x seulement) : « où|geste|preuve », la consigne dite à la personne. Ajouts faits à la construction : plan/ajouts.json (même forme que experiences.json). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
/* l'ancienne boutique n'existe plus (02/01/2027) */
const RETIREES = new Set(['boutique-lieux', 'entrees-objets', 'modules-endormis', 'carnet-boutique'].map((x) => 'application/x/' + x));
export function lire() {
  const l = JSON.parse(fs.readFileSync(path.join(ICI, 'plan', 'experiences.json'), 'utf8'));
  const plus = path.join(ICI, 'plan', 'ajouts.json'); if (fs.existsSync(plus)) l.push(...JSON.parse(fs.readFileSync(plus, 'utf8')));
  return l.filter((e) => !RETIREES.has(e.id));
}
/* l'ordre d'un module : les scènes d'abord (elles disent où sont les boutons), les « jamais essayées » avant les autres */
const RANG = { sc: 0, menu: 1, commun: 2, salle: 3, niv: 4, x: 5 };
const ordre = (a, b) => (a.module === b.module ? RANG[a.id.split('/')[1]] - RANG[b.id.split('/')[1]] || (a.testee === 'jamais' ? 0 : 1) - (b.testee === 'jamais' ? 0 : 1) : 0);
export function fiches(l = lire()) {
  const m = {}, mods = [...new Set(l.map((e) => e.module))];
  for (const e of [...l].sort((a, b) => mods.indexOf(a.module) - mods.indexOf(b.module) || ordre(a, b))) {
    const cle = e.id.slice(e.module.length + 1), f = [cle, e.nom, e.type, e.juge === 'robot' ? 'r' : e.juge === 'oeil' ? 'o' : 'm', e.lourd ? 1 : 0];
    if (cle.startsWith('x/') || cle.startsWith('salle/')) f.push([e.ouvrir, e.geste, (e.preuve && (e.preuve.description || e.preuve.variable)) || ''].map((s) => String(s || '').replace(/\|/g, '/')).join('|'));
    (m[e.module] = m[e.module] || []).push(f);
  }
  return m;
}
export const ecrire = (f) => fs.writeFileSync(f, '/* fabriqué par essai-fiches.mjs : ne pas retoucher */\nwindow.VOYAGES_FICHES=' + JSON.stringify(fiches()) + ';\n');
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2]) { ecrire(process.argv[2]); console.log(process.argv[2], fs.statSync(process.argv[2]).size, 'octets'); }
