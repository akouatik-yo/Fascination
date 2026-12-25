/* node construire-preuve-repaire.mjs [sortie.html] : le repaire en un seul fichier, hors ligne, avec son bouton « Mesurer ». */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
let page = lire('preuve-repaire.html');
const images = fs.readdirSync(path.join(ICI, 'images')).filter((n) => /^(mur-repaire|etiquettes|creatures|traces|affiches)\.webp$/.test(n)).map((n) => `'${n.slice(0, -5)}':'data:image/webp;base64,${fs.readFileSync(path.join(ICI, 'images', n)).toString('base64')}'`);
let n = 0;
page = page.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => { n++; return '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>'; });
page = page.replace('<script>', () => `<script>window.MESURER=1;window.IMAGES_REPAIRE={${images.join(',')}};</script>\n<script>`);
const but = process.argv[2] || path.join(ICI, 'preuve-repaire-autonome.html');
fs.writeFileSync(but, page); console.log(but, (page.length / 1048576).toFixed(2), 'Mo,', n, 'scripts,', images.length, 'images');
