// feu — assemblage du fichier autonome (node construire.mjs)
// index.html → feu-autonome.html : la feuille de polices du socle devient un <style> (polices en data URI), chaque <script src> est mis en ligne
// (« </script » échappé), aucune référence externe ne doit rester. Équivalent de outils/assembler.js, plus la feuille de polices.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';
const ici = dirname(fileURLToPath(import.meta.url));
const nom = 'feu-autonome.html';
// les images découpées (images/*.webp) en data URI (feu-images2.js, table FEU_IMAGES2) : ouvert en file://, une image « à côté » est refusée par WebGL
const images = Object.fromEntries(readdirSync(join(ici, 'images')).filter((f) => f.endsWith('.webp')).map((f) => [f.replace('.webp', ''), 'data:image/webp;base64,' + readFileSync(join(ici, 'images', f)).toString('base64')]));
writeFileSync(join(ici, 'feu-images2.js'), '/* écrit par construire.mjs à partir de images/*.webp : ne pas modifier à la main */\nwindow.FEU_IMAGES2 = ' + JSON.stringify(images) + ';\n');
let page = readFileSync(join(ici, 'index.html'), 'utf8');
page = page.replace(/<link rel="stylesheet" href="\.\.\/socle\/polices\.css">/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
page = page.replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (_, f) => '<style>\n' + readFileSync(join(ici, f), 'utf8') + '\n</style>');
if (/<link rel="stylesheet"/.test(page)) throw new Error('feuille externe restante');
page = page.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>/* ' + f + ' */\n' + readFileSync(join(ici, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
writeFileSync(join(ici, nom), page);
console.log(nom, (Buffer.byteLength(page) / 1024 / 1024).toFixed(2), 'Mo');
