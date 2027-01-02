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
/* la page seule : au fond de la pièce, des guirlandes floues */
{ const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 512, x = c.getContext('2d'); let g = 5; const a = () => (g = g * 16807 % 2147483647) / 2147483647;
  const f = x.createRadialGradient(W / 2, H * .35, 40, W / 2, H / 2, W * .65); f.addColorStop(0, '#242a5e'); f.addColorStop(1, '#0a0918'); x.fillStyle = f; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  const pt = (u, v, r, col) => { const d = x.createRadialGradient(u, v, r * .2, u, v, r); d.addColorStop(0, col); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(u - r, v - r, r * 2, r * 2); };
  for (let k = 0; k < 3; k++) for (let i = 0; i <= 40; i++) pt(i * W / 40, 30 + k * 55 + Math.abs(Math.sin(i / 40 * Math.PI * (3 + k))) * 40, 5 + a() * 7, ['rgba(255,190,90,.55)', 'rgba(255,150,70,.4)', 'rgba(255,225,160,.3)'][k]);
  for (let i = 0; i < 70; i++) { const u = a() < .5 ? a() * W * .24 : W - a() * W * .24; pt(u, H * .5 + a() * H * .5, 8 + a() * 26, ['rgba(255,170,80,.2)', 'rgba(120,140,255,.14)', 'rgba(255,100,130,.12)'][i % 3]); }
  document.getElementById('scene').style.background = 'url(' + c.toDataURL('image/jpeg', .9) + ') center/cover'; }
const q = new URLSearchParams(location.search);
JX.ouvrir('insomnie', document.getElementById('scene'), { pose: { pos: [0, 0.9, 0], cap: 0 }, composition: q.get('c') || undefined }).then(() => { window.PRET = true; });
</script></html>
`);
console.log(sortie);
