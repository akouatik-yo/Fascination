/* L'Arbre-Monde en une seule page, sans réseau ni fichier à côté :
     node voyages/briques/arbre/construire.mjs [dossier des logis] [sortie.html]      (par défaut : ./logis → ./arbre-autonome.html)
   Le dossier contient blaireau/, cloison/, nouks/ : {image,loin,parts}.webp, volume.bin, logis.json et les habitants (.bin) ;
   arbre/ : loin, pres et coupe (.webp et .json). Ce qui manque est laissé de côté. Faits par blender/, hors du dépôt. */
import fs from 'node:fs'; import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname), [src = path.join(ICI, 'logis'), sortie = path.join(ICI, 'arbre-autonome.html')] = process.argv.slice(2);
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'); let h = lire('index.html');
h = h.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${lire(f)}\n</style>`); const F = {}; const L = Object.entries({ blaireau: ['blaireau'], cloison: ['loutre', 'mousse'], nouks: ['corail', 'turquoise', 'miel', 'gros'] }).filter(([l]) => fs.existsSync(path.join(src, l, 'image.webp'))); for (const [l, c] of L) for (const f of ['image.webp', 'loin.webp', 'parts.webp', 'volume.bin', 'logis.json', ...c.map((n) => n + '.bin')]) F[`logis/${l}/${f}`] = fs.readFileSync(path.join(src, l, f)).toString('base64');
for (const f of ['loin.webp', 'loin.json', 'pres.webp', 'pres.json', 'coupe.webp', 'coupe.json']) { const q = path.join(src, 'arbre', f); if (fs.existsSync(q)) F[`logis/arbre/${f}`] = fs.readFileSync(q).toString('base64'); }
let n = 0; h = h.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => (n++ === 0 ? `<script>window.AM_FICHIERS=${JSON.stringify(F)};</script>\n` : '') + `<script>\n${lire(f).replace(/<\/script/gi, '<\\/script')}\n</script>\n`);
if (/src="(?!data:)|href="(?!data:)[a-z.\/]/.test(h.replace(/<script>[\s\S]*?<\/script>/g, ''))) throw new Error('reste une ressource externe'); fs.writeFileSync(sortie, h); console.log(sortie, (h.length / 1048576).toFixed(2), 'Mo');
