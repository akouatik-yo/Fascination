/* Les images légères des peluches assises (face, et retournée vers nous) → images/ et pi-images.js ; planche de contrôle. */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const ici = dirname(fileURLToPath(import.meta.url));
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await nav.newPage({ viewport: { width: 400, height: 400 } }); const err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.setContent('<body></body>');
for (const f of ['../refuge/vendor/three.min.js', 'pi-peluches.js', 'pi-monde.js', 'pi-rendu.js']) await p.addScriptTag({ path: join(ici, f) });
const im = await p.evaluate(() => {
  const T = window.THREE, PI = window.PI, R = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); R.setSize(320, 320); R.toneMapping = T.ACESFilmicToneMapping;
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffe6c4, 0x2a2c58, 1.9)); const d = new T.DirectionalLight(0xffe2b8, 2.2); d.position.set(-1, 2, 2); sc.add(d); const d2 = new T.DirectionalLight(0x6a80ff, 1.2); d2.position.set(2, 1, -1); sc.add(d2);
  const cam = new T.PerspectiveCamera(22.5, 1, .1, 5); cam.position.set(0, .22, 1.29); cam.lookAt(0, .016, 0);
  const res = {};
  for (const def of PI.PELUCHES) {
    const m = PI.peluche(T, def, 14); sc.add(m); res[def.id] = {};
    for (const [nom, ry, tx, ty] of [['face', -.5, 0, 0], ['tourne', -.12, .25, .18]]) { m.rotation.y = ry; m.userData.poser(tx, ty, 0); R.render(sc, cam); res[def.id][nom] = R.domElement.toDataURL('image/webp', .86); }
    sc.remove(m);
  }
  return res;
});
for (const [id, v] of Object.entries(im)) for (const [n, u] of Object.entries(v)) writeFileSync(join(ici, 'images', `assise-${id}-${n}.webp`), Buffer.from(u.split(',')[1], 'base64'));
writeFileSync(join(ici, 'pi-images.js'), '/* produit par vignettes.mjs */\n(window.PI = window.PI || {}).IMAGES = ' + JSON.stringify(im) + ';\n');
await p.setViewportSize({ width: 1600, height: 1280 });
await p.setContent('<body style="margin:0;background:#241a3a;display:grid;grid-template-columns:repeat(5,320px)">' + Object.values(im).map((v) => `<img src="${v.face}" width="320">`).join('') + Object.values(im).slice(0, 0).join(''));
await p.screenshot({ path: process.argv[2] || join(ici, 'images', 'planche-peluches.png') });
await nav.close(); console.log(err.join('\n') || 'sans erreur');
