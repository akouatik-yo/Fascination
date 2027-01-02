/* Le billard · assembleur : node construire.mjs → billard-autonome.html (un seul fichier, ouvrable en file://). */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const scripts = ['../refuge/vendor/three.min.js', '../jouer/jx-son.js', '../jouer/jx-jouer.js', 'bi-physique.js', 'bi-pays.js', 'bi-boules.js', 'bi-table.js', 'bi-monde.js', 'bi-jeu.js'];
for (const f of scripts) new Script(lire(f), { filename: f });
/* décor provisoire, en attendant la salle de jeu : une vue haute du salon */
const SC = '../manoir/scenes/salon', vue = 'tribune', lieux = JSON.parse(lire(SC + '/lieux.json')), V = lieux.vues.find((v) => v.id === vue);
const url = (f) => 'data:image/webp;base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64');
const az = V.az * Math.PI / 180, dist = 3.2, el = -38;
const P = [V.pos[0] + Math.sin(az) * Math.cos(el * Math.PI / 180) * dist, V.pos[1] + Math.sin(el * Math.PI / 180) * dist, V.pos[2] - Math.cos(az) * Math.cos(el * Math.PI / 180) * dist];
const opts = { pose: { pos: P.map((x) => +x.toFixed(3)), cap: V.az }, vue: { pos: V.pos, az: V.az, el, champ: 33 }, decor: { panoVue: { pos: V.pos, az: V.az, el: V.el }, pano: url(SC + '/' + vue + '.webp'), env: url(SC + '/env.webp'), loin: url(SC + '/' + vue + '-loin.webp'), flammes: lieux.flammes } };
const page = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Le billard qui se retourne</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0a0818}#hote{position:fixed;inset:0}
${lire('billard.css')}</style></head><body><div id="hote"></div>
${scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n')}
<script>JX.ouvrir('billard', document.getElementById('hote'), ${JSON.stringify(opts)}).then(() => { window.PRET = true; });</script>
</body></html>
`;
fs.writeFileSync(path.join(ICI, 'billard-autonome.html'), page);
console.log('billard-autonome.html', (page.length / 1e6).toFixed(2), 'Mo');
