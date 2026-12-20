// Assemble asteria-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau).
// Usage : node construire.mjs   (depuis ce dossier)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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
  'asteria-moteur.js',
  'asteria-interface.js',
];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let page = lire('index.html');
  page = page.replace(/<link rel="stylesheet" href="\.\.\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[^]*?\*\//g, '') + '\n</style>');
  page = page.replace(/<link rel="stylesheet" href="asteria.css" \/>/, () => '<style>\n' + lire('asteria.css') + '\n</style>');
  const enLigne = SCRIPTS.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n');
  page = page.replace(/ *<script src="[^"]+"><\/script>\n?/g, '').replace('</body>', () => enLigne + '\n</body>');
  writeFileSync(join(ICI, 'asteria-autonome.html'), page);
  console.log('asteria-autonome.html', page.length, 'octets');
}
