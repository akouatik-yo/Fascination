// insomnie — page autonome, sans réseau : node construire.mjs [sortie.html] [composition]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), b = join(ici, '..');
const sortie = resolve(process.argv[2] || join(ici, 'insomnie.html'));
const js = [join(b, 'refuge/vendor/three.min.js'), join(b, 'jouer/jx-jouer.js'), join(b, 'jouer/jx-son.js'), ...['in-physique.js', 'in-decor.js', 'in-jeu.js'].map((f) => join(ici, f))]
  .map((f) => `<script>\n${readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n');
writeFileSync(sortie, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Insomnie</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b0a1c}#scene{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 30%,#1d2250,#0b0a1c 70%);touch-action:none;user-select:none}</style>
<div id="scene"></div>
${js}
<script>
const q = new URLSearchParams(location.search);
JX.ouvrir('insomnie', document.getElementById('scene'), { pose: { pos: [0, 0.9, 0], cap: 0 }, composition: q.get('c') || undefined, decor: { fond: 'data:image/webp;base64,${readFileSync(join(ici, 'fond.webp')).toString('base64')}' } }).then(() => { window.PRET = true; });
</script></html>
`);
console.log(sortie);
