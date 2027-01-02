/* Lucarnes · assembleur : écrit index.html et lucarnes-autonome.html.   node construire.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const MODULE = ['lu-noyau.js', 'lu-regles.js', 'lu-cartes.js', 'lu-systeme.js', 'lu-solitaire.js', 'lu-demineur.js', 'lu-coeurs.js', 'lu-vie.js', 'lu-final.js', 'lu-ecran.js', 'lu-page.js'];
const EMPRUNTS = ['../lois/lo-noyau.js', '../lois/lo-automate.js', '../lois/lo-rle.js', '../lois/lo-motifs.js', '../fracas/fc-munitions.js'];
const scripts = [...EMPRUNTS, ...MODULE].filter((f) => fs.existsSync(path.join(ICI, f)));
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'open' + 'ai', 'gem' + 'ini', 'mid' + 'journey', 'yo' + 'ann', 'ku' + 'rt', 'wind' + 'ows', 'micro' + 'soft'].join('|') + ')\\b', 'i');
const fautes = [];
for (const f of scripts) {
  const s = fs.readFileSync(path.join(ICI, f), 'utf8');
  try { new Script(s, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); }
  if (f.startsWith('lu-')) { const m = s.match(INTERDITS); if (m) fautes.push(f + ' : mot interdit « ' + m[0] + ' »'); if (/\/home\/|https?:\/\//.test(s)) fautes.push(f + ' : chemin ou adresse'); }
}
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>Lucarnes</title>\n<style>html,body{margin:0;height:100%;overflow:hidden;background:#140f24}#hote{position:fixed;inset:0}</style>\n<body>\n<div id="hote"></div>\n';
const fin = '\n<script>LU.ouvrir(document.getElementById("hote"));</script>\n';
fs.writeFileSync(path.join(ICI, 'index.html'), tete + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + fin);
const page = tete + scripts.map((f) => '<script>\n' + fs.readFileSync(path.join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n') + fin;
fs.writeFileSync(path.join(ICI, 'lucarnes-autonome.html'), page);
console.log('lucarnes-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko, ' + scripts.length + ' scripts');
