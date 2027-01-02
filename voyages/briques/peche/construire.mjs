/* La pêche · assembleur : écrit index.html et peche-autonome.html.   node construire.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
const ICI = path.dirname(new URL(import.meta.url).pathname);
const SCRIPTS = ['../refuge/vendor/three.min.js', '../jouer/jx-jouer.js', '../jouer/jx-son.js', 'pe-regles.js', 'pe-motifs.js', 'pe-tapis.js', 'pe-prises.js', 'pe-jeu.js'];
for (const f of SCRIPTS) new Script(fs.readFileSync(path.join(ICI, f), 'utf8'), { filename: f });
const image = 'data:image/webp;base64,' + fs.readFileSync(path.join(ICI, 'images/tapis.webp')).toString('base64');
const carpes = 'data:image/webp;base64,' + fs.readFileSync(path.join(ICI, 'images/carpes.webp')).toString('base64');
const p2 = path.join(ICI, 'images/prises.webp'), prises = fs.existsSync(p2) ? 'data:image/webp;base64,' + fs.readFileSync(p2).toString('base64') : null;
const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>La pêche dans le tapis</title>\n<style>html,body{margin:0;height:100%;overflow:hidden;background:#120e24;user-select:none;-webkit-user-select:none}#hote{position:fixed;inset:0}</style>\n<body>\n<div id="hote"></div>\n';
const ouvrir = (img, c, p) => `\n<script>PE.IMAGE_TAPIS=${img};PE.IMAGE_CARPES=${c};PE.IMAGE_PRISES=${p};const h=/heure=(\\d+)/.exec(location.search);PE.ouvrir(document.getElementById("hote"),{seul:true,heure:h?+h[1]:undefined,geant:/geant/.test(location.search)});</script>\n`;
fs.writeFileSync(path.join(ICI, 'index.html'), tete + SCRIPTS.map((f) => `<script src="${f}"></script>`).join('\n') + ouvrir('"images/tapis.webp"', '"images/carpes.webp"', prises ? '"images/prises.webp"' : 'null'));
const page = tete + SCRIPTS.map((f) => '<script>\n' + fs.readFileSync(path.join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n') + ouvrir(JSON.stringify(image), JSON.stringify(carpes), JSON.stringify(prises));
fs.writeFileSync(path.join(ICI, 'peche-autonome.html'), page);
console.log('peche-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko');
