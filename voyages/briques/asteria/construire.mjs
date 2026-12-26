// Assemble asteria-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau).
// Usage : node construire.mjs                          asteria-autonome.html (sans la Terre : son bouton reste caché)
//         node construire.mjs --avec-terre=<page.html> --sortie=<fichier.html>
//                                                       une seule page contenant Astéria et la page « La Terre sous cloche »
//                                                       (briques/terre/dist/index.html), compressée, ouverte par un blob
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
export const SCRIPTS = [
  '../socle/retour.js',
  '../socle/exporter.js',
  '../son/sortie.js',
  '../voyage/media.js',
  'three.min.js',
  'astronomy.min.js',
  'asteria-images-coeur.js',
  'asteria-images-cosmos.js',
  'asteria-images-galaxies.js',
  'asteria-images-nebuleuses.js',
  'asteria-images-gravite.js',
  'asteria-images-mondes.js',
  'asteria-images-soleil.js',
  'asteria-images-cadre.js',
  'asteria-images-vignettes.js',
  'asteria-coeur.js',
  'asteria-scenes-photos.js',
  'asteria-scenes-cosmos.js',
  'asteria-scenes-galaxies.js',
  'asteria-scenes-nebuleuses.js',
  'asteria-scenes-gravite.js',
  'asteria-soleil-nuanceurs.js',
  'asteria-soleil-donnees.js',
  'asteria-scenes-soleil.js',
  'asteria-scenes-mondes.js',
  'asteria-son.js',
  'asteria-terre.js',
  'asteria-moteur.js',
  'asteria-interface.js',
];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let page = lire('index.html');
  page = page.replace(/<link rel="stylesheet" href="\.\.\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[^]*?\*\//g, '') + '\n</style>');
  page = page.replace(/<link rel="stylesheet" href="asteria.css" \/>/, () => '<style>\n' + lire('asteria.css') + '\n</style>');
  const enLigne = SCRIPTS.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n');
  const option = (nom) => process.argv.find((a) => a.startsWith(nom + '='))?.slice(nom.length + 1);
  const terre = option('--avec-terre');
  if (process.argv.includes('--avec-terre')) { console.error('✗ --avec-terre=<page.html> : le fichier de la page Terre manque'); process.exit(1); }
  let bloc = '';
  if (terre) {
    const t = readFileSync(resolve(terre));
    if (!/<html/i.test(t.subarray(0, 2000).toString('utf8'))) { console.error(`✗ ${terre} n'est pas une page HTML`); process.exit(1); }
    bloc = `<script type="text/plain" id="terre-page">${gzipSync(t, { level: 9 }).toString('base64')}</script>\n`;
  }
  page = page.replace(/ *<script src="[^"]+"><\/script>\n?/g, '').replace('</body>', () => bloc + enLigne + '\n</body>');
  // la page double pèse deux fois plus : on dit où l'écrire, hors du dépôt
  if (terre && !option('--sortie')) { console.error('✗ --avec-terre demande aussi --sortie=<fichier.html>, hors du dépôt'); process.exit(1); }
  const sortie = resolve(option('--sortie') || join(ICI, 'asteria-autonome.html'));
  writeFileSync(sortie, page);
  console.log(sortie, page.length, 'octets');
}
