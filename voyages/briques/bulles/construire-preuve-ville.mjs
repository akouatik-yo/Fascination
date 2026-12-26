/* La peau du ciel · fabrique la page de preuve de la ville en UN fichier hors ligne.
   node construire-preuve-ville.mjs [sortie.html]   — images/f2-lumiere (vitrail) et images/t2-ombre (ville). */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url));
const sortie = process.argv[2] || join(ici, 'preuve-ville-autonome.html');
/* deux images : le jour clair (vitrail) et le jardin (ville) */
const data = (f) => `data:image/${f.endsWith('.jpg') ? 'jpeg' : f.split('.').pop()};base64,${readFileSync(join(ici, f)).toString('base64')}`;
const trouver = (nom) => { const f = ['jpg', 'webp', 'png'].map((x) => `images/${nom}.${x}`).find((x) => existsSync(join(ici, x))); if (!f) throw new Error('image absente : ' + nom); return f; };
const fond = trouver('f2-lumiere'), jardin = trouver('t2-ombre');
const scripts = ['bu-base.js', 'bu-film.js', 'bu-mousse.js', 'bu-mousse-rendu.js', 'bu-estampe.js', 'bu-vitrail.js', 'preuve-ville.js'];
const bloc = (code) => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const image = `window.BU_FOND='${data(fond)}';window.BU_JARDIN='${data(jardin)}';`;
const corps = [bloc(image), ...scripts.map((f) => bloc(readFileSync(join(ici, f), 'utf8')))].join('\n');
writeFileSync(sortie, readFileSync(join(ici, 'preuve-ville.html'), 'utf8').replace('<!--SCRIPTS-->', () => corps));
console.log(sortie, (readFileSync(sortie).length / 1e6).toFixed(2) + ' Mo', 'fonds :', fond, jardin);
