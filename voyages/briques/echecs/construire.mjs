// echecs · assemble echecs.js (ce que la pièce charge après three, jx-son et jx-jouer) et la page autonome.
import { readFileSync as lire, writeFileSync as ecrire } from 'node:fs';
const ici = new URL('./', import.meta.url), f = (p) => lire(new URL(p, ici), 'utf8');
const chess = `(function(g){var exports={};\n${f('vendor/chess.cjs.js').replace(/\/\/# sourceMappingURL=.*$/m, '')}\ng.ECChess=exports;})(typeof window!=='undefined'?window:globalThis);`;
const dames = f('ec-dames.js');
const ouvrier = f('vendor/garbochess.js') + '\n;\n' + dames + '\n;\n' + f('ec-ia.js');
const avis = '/* chess.js (BSD-2, © 2025 Jeff Hlywa) ; Garbochess-JS (BSD-3, © 2011 Gary Linscott) : voir LICENCES.txt et vendor/. */\n';
const garbo = '/* ' + f('vendor/LICENCE-garbochess.txt') + '\n\n' + f('vendor/LICENCE-chess-js.txt') + ' */\n';
const paquet = avis + garbo + [chess, dames, `self.EC.sourceWorker=${JSON.stringify(ouvrier)};`, f('ec-cartes.js'), f('ec-modeles.js'), f('ec-nouks.js'), f('ec-jeu.js')].join('\n;\n');
ecrire(new URL('echecs.js', ici), paquet);
const sur = (s) => s.replace(/<\/script/gi, '<\\/script');
// la guirlande de la nuit : de petites lueurs en feston, dans les coins
const guirlande = Array.from({ length: 34 }, (_, i) => { const g = i < 17, u = (i % 17) / 16, x = g ? u * 30 : 70 + u * 30, y = 7 + Math.sin(((u * 2.5) % 1) * Math.PI) * 9 + (g ? u * -3 : (1 - u) * -3); return `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%,#fff3cf 0 1.6px,rgba(255,190,90,.45) 3px,rgba(255,170,60,0) 11px)`; }).join();
const page = `<!doctype html>
<html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Le Réveil contre le Sommeil</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 55%,#3a2030 0,#181a3a 55%,#0b0d22 100%);-webkit-user-select:none;user-select:none}#scene{position:fixed;inset:0}#guirlande{position:fixed;inset:0;pointer-events:none;background:${guirlande}}</style>
<div id="guirlande"></div><div id="scene"></div>
${[f('../refuge/vendor/three.min.js'), f('../jouer/jx-son.js'), f('../jouer/jx-jouer.js'), paquet].map((s) => `<script>${sur(s)}</script>`).join('\n')}
<script>JX.ouvrir('echecs',document.getElementById('scene'),{table:true,pose:{pos:[0,.79,0],cap:0}});</script>
`;
ecrire(new URL('echecs-autonome.html', ici), page);
console.log('echecs.js', paquet.length, '· autonome', page.length);
