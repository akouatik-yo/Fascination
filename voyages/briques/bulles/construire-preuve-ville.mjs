/* La peau du ciel · fabrique la page de preuve de la ville en UN fichier hors ligne.
   node construire-preuve-ville.mjs [sortie.html]   — le fond : images/f2-lumiere.jpg|png s'il existe, sinon le jardin flouté. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url));
const sortie = process.argv[2] || join(ici, 'preuve-ville-autonome.html');
const fonds = [['images/f2-lumiere.jpg', true, 'jpeg'], ['images/f2-lumiere.webp', true, 'webp'], ['images/f2-lumiere.png', true, 'png'], ['images/t1-jardin.jpg', false, 'jpeg'], ['images/t1-jardin.png', false, 'png']];
const fond = fonds.find(([f]) => existsSync(join(ici, f)));
if (!fond) throw new Error('aucun fond dans images/');
const [fichier, flou, genre] = fond;
const scripts = ['bu-base.js', 'bu-film.js', 'bu-mousse.js', 'bu-mousse-rendu.js', 'bu-estampe.js', 'bu-vitrail.js', 'preuve-ville.js'];
const bloc = (code) => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const image = `window.BU_FOND='data:image/${genre};base64,${readFileSync(join(ici, fichier)).toString('base64')}';window.BU_FOND_FLOU=${flou};`;
const corps = [bloc(image), ...scripts.map((f) => bloc(readFileSync(join(ici, f), 'utf8')))].join('\n');
writeFileSync(sortie, readFileSync(join(ici, 'preuve-ville.html'), 'utf8').replace('<!--SCRIPTS-->', () => corps));
console.log(sortie, (readFileSync(sortie).length / 1e6).toFixed(2) + ' Mo', 'fond :', fichier);
