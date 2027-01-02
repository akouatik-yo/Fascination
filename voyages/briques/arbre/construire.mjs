/* La page autonome de l'Arbre-Monde, sans réseau ni fichier à côté :
     node voyages/briques/arbre/construire.mjs <dossier des logis cuits> <sortie.html>
   Le dossier contient blaireau/ et cloison/ : {image,loin,parts}.webp, volume.bin, logis.json et les habitants (blaireau.bin ; loutre.bin, mousse.bin) (faits par blender/). */
import fs from 'node:fs'; import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname), [src, sortie] = process.argv.slice(2); if (!sortie) { console.error('usage : node construire.mjs <dossier> <sortie.html>'); process.exit(1); }
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'); let h = lire('index.html');
h = h.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${lire(f)}\n</style>`); const F = {}; const L = Object.entries({ blaireau: ['blaireau'], cloison: ['loutre', 'mousse'], nouks: ['corail', 'turquoise', 'miel', 'gros'] }).filter(([l]) => fs.existsSync(path.join(src, l, 'image.webp'))); for (const [l, c] of L) for (const f of ['image.webp', 'loin.webp', 'parts.webp', 'volume.bin', 'logis.json', ...c.map((n) => n + '.bin')]) F[`logis/${l}/${f}`] = fs.readFileSync(path.join(src, l, f)).toString('base64');
for (const f of ['loin.webp', 'loin.json', 'pres.webp', 'pres.json', 'coupe.webp', 'coupe.json']) { const q = path.join(src, 'arbre', f); if (fs.existsSync(q)) F[`logis/arbre/${f}`] = fs.readFileSync(q).toString('base64'); }
let n = 0; h = h.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => (n++ === 0 ? `<script>window.AM_FICHIERS=${JSON.stringify(F)};</script>\n` : '') + `<script>\n${lire(f).replace(/<\/script/gi, '<\\/script')}\n</script>\n`);
if (/src="(?!data:)|href="(?!data:)[a-z.\/]/.test(h.replace(/<script>[\s\S]*?<\/script>/g, ''))) throw new Error('reste une ressource externe'); fs.writeFileSync(sortie, h); console.log(sortie, (h.length / 1048576).toFixed(2), 'Mo');
