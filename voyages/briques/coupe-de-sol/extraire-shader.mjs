// Régénère src/fo-coupe-shader.js depuis src/fo-coupe.js (copie fidèle de fourmiliere/fo-coupe.js) : copier le fichier, puis `node extraire-shader.mjs`.
import fs from 'fs';
const dir = process.argv[2] || '.'; // dossier de la brique (par défaut : le dossier courant)
const L = fs.readFileSync(dir + '/src/fo-coupe.js', 'utf8').split('\n');
const i = L.findIndex(l => l.startsWith('  const FS_COUPE = `'));
let j = i; while (!L[j].startsWith('}`;')) j++;
const corps = [L[i].replace('  const FS_COUPE = `', ''), ...L.slice(i + 1, j), '}`;'].join('\n');
fs.writeFileSync(dir + '/src/fo-coupe-shader.js',
`/* Généré à partir de src/fo-coupe.js (nuanceur FS_COUPE de la Fourmilière, texte inchangé ; champ de distance flottant R16F lu en bilinéaire) : node extraire-shader.mjs (voir NOTES.md). */
(function (FOU) { 'use strict';
  FOU.coupeShader = (GLU) => \`${corps}
})(window.FOU = window.FOU || {});
`);
