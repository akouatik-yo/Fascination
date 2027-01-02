/* La course d'escargots · assembleur.   node construire.mjs   (cache-cache : construire-cc.mjs ; les images : blender/atelier.py et decor.py → images/, hors du dépôt) */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
const ICI = path.dirname(new URL(import.meta.url).pathname), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const SOCLE = ['../refuge/vendor/three.min.js', '../jouer/jx-jouer.js', '../jouer/jx-son.js'];
const ESCARGOTS = ['es-course.js', 'es-formes.js', 'es-chair.js', 'es-decor.js', 'es-acteur.js', 'es-comedie.js', 'es-loin.js', 'es-jeu.js'];
for (const f of [...SOCLE, ...ESCARGOTS]) new Script(lire(f), { filename: f });
const images = () => { const d = path.join(ICI, 'images'); if (!fs.existsSync(d)) throw new Error('images/ manque : voir blender/atelier.py'); return '(window.ES=window.ES||{}).images=' + JSON.stringify(Object.fromEntries(fs.readdirSync(d).filter((f) => f.endsWith('.webp')).sort().map((f) => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(path.join(d, f)).toString('base64')]))) + ';'; };
const tete = (t) => `<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>${t}</title>\n<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b0a14;user-select:none;-webkit-user-select:none}#hote{position:fixed;inset:0}</style>\n<body>\n<div id="hote"></div>\n`;
const balise = (s) => '<script>\n' + s.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const page = tete('La course d’escargots') + [...SOCLE, ...ESCARGOTS].map((f) => balise(lire(f))).join('\n') + '\n' + balise(images()) + '\n<script>ES.ouvrir(document.getElementById("hote"),{seul:true});</script>\n';
fs.writeFileSync(path.join(ICI, 'escargots-autonome.html'), page);
console.log('escargots-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko');
