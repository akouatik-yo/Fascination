/* Fabrique polices-inline.css (polices en data URI) à partir de polices.css, pour les pages autonomes (file://, une seule page).
   node voyages/briques/socle/fabriquer-inline.mjs   — ou, depuis un construire.mjs : import { cssInline } from '../socle/fabriquer-inline.mjs'. */
import fs from 'node:fs';
import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname);
export function cssInline() {
  const css = fs.readFileSync(path.join(ICI, 'polices.css'), 'utf8');
  return css.replace(/url\((polices\/[^)]+\.woff2)\)/g, (_, f) => 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64') + ')');
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  fs.writeFileSync(path.join(ICI, 'polices-inline.css'), cssInline());
  console.log('polices-inline.css : ' + (fs.statSync(path.join(ICI, 'polices-inline.css')).size / 1024).toFixed(0) + ' Ko');
}
/* Les quatre scripts du socle en un seul texte, pour les pages autonomes (un seul <script>). */
export function jsInline() {
  return ['garde-gl', 'veille', 'retour', 'exporter'].map((n) => fs.readFileSync(path.join(ICI, n + '.js'), 'utf8').replace(/<\/script/gi, '<\\/script')).join('\n');
}
