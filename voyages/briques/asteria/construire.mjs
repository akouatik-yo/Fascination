// Assemble asteria-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau).
// Usage : node construire.mjs [--sortie=<fichier.html>] [--essai]
//   Les données lourdes (asteria-*-donnees*.js, chargées par chargerDonnees après l'ouverture) sont mises compressées dans des blocs
//   inertes. --essai ajoute le bouton « Mesurer » (essai-mesurer.js) ; il demande --sortie, hors du dépôt.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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
  'asteria-images-ciel.js',
  'asteria-images-soleil.js',
  'asteria-images-cadre.js',
  'asteria-images-vignettes.js',
  'asteria-coeur.js',
  'asteria-echelle.js',
  'asteria-accroche.js',
  'asteria-scenes-photos.js',
  'asteria-scenes-cosmos.js',
  'asteria-scenes-galaxies.js',
  'asteria-scenes-nebuleuses.js',
  'asteria-scenes-gravite.js',
  'asteria-soleil-nuanceurs.js',
  'asteria-soleil-donnees.js',
  'asteria-scenes-soleil.js',
  'asteria-scenes-mondes.js',
  'asteria-globe.js',
  'asteria-roches.js',
  'asteria-geantes.js',
  'asteria-fabrique.js',
  'asteria-confins.js',
  'asteria-missions.js',
  'asteria-scene-systeme.js',
  'asteria-scene-fabrique.js',
  'asteria-son.js',
  'asteria-moteur.js',
  '../menu/mn-icones.js',
  '../menu/menu.js',
  '../menu/mn-plan.js',
  '../menu/plan/asteria.js',
  '../manette/manette.js',
  'asteria-interface.js',
  'asteria-menu.js',
];
// chargées après l'ouverture, une par une (l'assembleur de l'application les copie aussi)
export const DONNEES = readdirSync(ICI).filter((f) => /^asteria-(globe|roches|geantes|fabrique|confins|missions)-donnees.*\.js$/.test(f));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let page = lire('index.html');
  page = page.replace(/<link rel="stylesheet" href="\.\.\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[^]*?\*\//g, '') + '\n</style>');
  page = page.replace(/<link rel="stylesheet" href="asteria.css" \/>/, () => '<style>\n' + lire('asteria.css') + '\n</style>');
  page = page.replace(/<link rel="stylesheet" href="(\.\.\/(?:menu|manette)\/[\w-]+\.css)" \/>/g, (_, f) => '<style>\n' + lire(f) + '\n</style>');
  const option = (nom) => process.argv.find((a) => a.startsWith(nom + '='))?.slice(nom.length + 1);
  const essai = process.argv.includes('--essai');
  if (essai && !option('--sortie')) { console.error('✗ --essai demande aussi --sortie=<fichier.html>, hors du dépôt'); process.exit(1); }
  const absents = SCRIPTS.filter((f) => !existsSync(join(ICI, f)));
  if (absents.length) console.warn('! absents, la scène s’en passe : ' + absents.join(', '));
  const liste = [...SCRIPTS.filter((f) => !absents.includes(f)), ...(essai ? ['essai-mesurer.js'] : [])];
  const enLigne = liste.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n');
  const blocs = DONNEES.map((f) => `<script type="text/plain" data-fichier="${f}">${gzipSync(readFileSync(join(ICI, f)), { level: 9 }).toString('base64')}</script>\n`).join('');
  page = page.replace(/ *<script src="[^"]+"><\/script>\n?/g, '').replace('</body>', () => blocs + enLigne + '\n</body>');
  const sortie = resolve(option('--sortie') || join(ICI, 'asteria-autonome.html'));
  writeFileSync(sortie, page);
  console.log(sortie, (page.length / 1e6).toFixed(1), 'Mo');
}
