// Assemble le fichier autonome du Hérisson liquide : les images de images/ sont intégrées en data: URI.
// Usage : node construire.mjs  →  ferrofluide-autonome.html (hors ligne, aucune requête réseau)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { cssInline, jsInline } from '../socle/fabriquer-inline.mjs';
const ICI = path.dirname(fileURLToPath(import.meta.url));
let h = fs.readFileSync(path.join(ICI, 'index.html'), 'utf8');
let n = 0;
let premier = true;
h = h.replace(/<script src="\.\.\/socle\/[\w-]+\.js"><\/script>\n?/g, () => { if (!premier) return ''; premier = false; return '<script>/* socle */\n' + jsInline() + '\n</script>\n'; });
h = h.replace(/<script src="\.\.\/son\/sortie\.js"><\/script>/, () => '<script>/* sortie commune */\n' + fs.readFileSync(path.join(ICI, '../son/sortie.js'), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
h = h.replace('<link rel="stylesheet" href="../socle/polices.css">', () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
// les menus communs, la manette et le reste : mis en ligne aussi
h = h.replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (_, f) => '<style>\n' + fs.readFileSync(path.join(ICI, f), 'utf8') + '\n</style>');
h = h.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>\n' + fs.readFileSync(path.join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
h = h.replace(/"images\/([\w.-]+\.webp)"/g, (m, f) => { n++; return '"data:image/webp;base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64') + '"'; });
const interdits = [/https?:\/\//i, /cdn-cgi/i];
for (const r of interdits) { const m = h.match(r); if (m && !/xmlns|w3\.org/.test(h.slice(m.index - 40, m.index + 40))) console.warn('  ! à vérifier :', h.slice(m.index - 30, m.index + 50)); }
fs.writeFileSync(path.join(ICI, 'ferrofluide-autonome.html'), h);
console.log(`ferrofluide-autonome.html : ${n} images intégrées, ${(h.length / 1048576).toFixed(2)} Mo`);
