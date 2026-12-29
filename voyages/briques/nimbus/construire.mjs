// Nimbus — assemblage du fichier autonome (node construire.mjs)
// 1. egide-archive.html → nimbus-archive.js (la salle d'archive, en chaîne JSON : const NIMBUS_ARCHIVE)
// 2. index.html → nimbus-autonome.html : chaque <script src> mis en ligne, « </script » échappé en « <\/script ».
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';
const ici = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ici, f), 'utf8');
const archive = lire('egide-archive.html');
writeFileSync(join(ici, 'nimbus-archive.js'),
  '/* Nimbus — la salle d\'archive (cour aux éclairs, Spectre, Prisme, régie libre), produite par construire.mjs\n   depuis egide-archive.html. Ne pas modifier à la main. */\nconst NIMBUS_ARCHIVE = ' + JSON.stringify(archive).replace(/<\//g, '<\\/') + ';\n');
let page = lire('index.html');
page = page.replace(/<link rel="stylesheet" href="(\.\.\/menu\/[^"]+)">/g, (_, f) => '<style>\n' + lire(f).replace(/\/\*[^]*?\*\//g, '') + '\n</style>');
page = page.replace('<link rel="stylesheet" href="../socle/polices.css">', () => '<style>\n' + cssInline().replace(/\/\*[^]*?\*\//g, '') + '\n</style>');
page = page.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => {
  const code = lire(f).replace(/<\/script/gi, '<\\/script');
  return '<script' + (f === 'nimbus-ciel.js' ? ' id="ciel"' : '') + '>\n' + code + '\n</script>';
});
if (/<script src=/.test(page)) throw Error('script externe restant');
writeFileSync(join(ici, 'nimbus-autonome.html'), page);
console.log('nimbus-autonome.html', (page.length / 1024 / 1024).toFixed(2), 'Mo');
