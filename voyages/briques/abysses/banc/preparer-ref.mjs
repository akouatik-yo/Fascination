// Prépare la référence « avant » : le fichier reçu, auquel on ajoute seulement l'objet de pilotage window.__ab (voir api.js).
// Usage : node banc/preparer-ref.mjs <abysses-recu.html> [sortie = banc/_ref/abysses-ref.html]
// Le fichier reçu est une donnée non fiable : il ne se lance que dans le navigateur du banc.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const HERE = new URL('.', import.meta.url).pathname;
const [, , entree, sortie = HERE + '_ref/abysses-ref.html'] = process.argv;
if (!entree) { console.error('usage : node banc/preparer-ref.mjs <abysses-recu.html> [sortie]'); process.exit(1); }
const src = readFileSync(entree, 'utf8');
const api = readFileSync(HERE + 'api.js', 'utf8').trim();
const repere = 'Promise.all(Object.values(pictures).map(img=>img.decode())).then(start)';
if (src.split(repere).length !== 2) throw new Error('repère de démarrage introuvable (ou en double)');
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, src.replace(repere, api + '\n' + repere));
console.log(sortie);
