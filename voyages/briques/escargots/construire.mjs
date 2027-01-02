/* Escargots et cache-cache · assembleur.   node construire.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
const ICI = path.dirname(new URL(import.meta.url).pathname);
const SCRIPTS = ['../refuge/vendor/three.min.js', '../jouer/jx-jouer.js', '../jouer/jx-son.js', 'es-course.js', 'cc-cache.js', 'es-betes.js', 'es-jeu.js', 'cc-jeu.js'];
for (const f of SCRIPTS) new Script(fs.readFileSync(path.join(ICI, f), 'utf8'), { filename: f });
const tete = (t) => `<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>${t}</title>\n<style>html,body{margin:0;height:100%;overflow:hidden;background:#120e24;user-select:none;-webkit-user-select:none}#hote{position:fixed;inset:0}</style>\n<body>\n<div id="hote"></div>\n`;
for (const [nom, titre, go] of [['escargots', 'La course d’escargots', 'ES.ouvrir(document.getElementById("hote"),{seul:true})'], ['cachecache', 'Cache-cache', 'CC.ouvrir(document.getElementById("hote"),{seul:true,vueId:"demo"})']]) {
  const page = tete(titre) + SCRIPTS.map((f) => '<script>\n' + fs.readFileSync(path.join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n') + `\n<script>${go};</script>\n`;
  fs.writeFileSync(path.join(ICI, nom + '-autonome.html'), page);
  console.log(nom + '-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko');
}
