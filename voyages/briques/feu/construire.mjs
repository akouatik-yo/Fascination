// feu — assemblage du fichier autonome (node construire.mjs)
// index.html → feu-autonome.html : la feuille de polices du socle devient un <style> (polices en data URI), chaque <script src> est mis en ligne
// (« </script » échappé), aucune référence externe ne doit rester. Équivalent de outils/assembler.js, plus la feuille de polices.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';
const ici = dirname(fileURLToPath(import.meta.url));
const nom = 'feu-autonome.html';
let page = readFileSync(join(ici, 'index.html'), 'utf8');
page = page.replace(/<link rel="stylesheet" href="\.\.\/socle\/polices\.css">/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
page = page.replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (_, f) => '<style>\n' + readFileSync(join(ici, f), 'utf8') + '\n</style>');
if (/<link rel="stylesheet"/.test(page)) throw new Error('feuille externe restante');
page = page.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>/* ' + f + ' */\n' + readFileSync(join(ici, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
// les images découpées (images/*.webp) : une table FEU_IMAGES2 de data URI posée avant le premier script (index.html les lit telles quelles)
const images = Object.fromEntries(readdirSync(join(ici, 'images')).filter((f) => f.endsWith('.webp')).map((f) => [f.replace('.webp', ''), 'data:image/webp;base64,' + readFileSync(join(ici, 'images', f)).toString('base64')]));
page = page.replace('<script>', () => '<script>window.FEU_IMAGES2=' + JSON.stringify(images) + '</script>\n<script>');
writeFileSync(join(ici, nom), page);
console.log(nom, (Buffer.byteLength(page) / 1024 / 1024).toFixed(2), 'Mo');
