// Cuit le sous-poil (38 000 traits sur un canevas 512², 0,4 s de gel sur un téléphone) en une image sans perte : rf-duvet.js.
// Usage : node cuire-duvet.mjs   (Playwright ; le dessin est celui de rf-fourrure.js, à graine fixe)
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ICI = dirname(fileURLToPath(import.meta.url)), lire = (f) => readFileSync(join(ICI, f), 'utf8');
const nav = await chromium.launch(), p = await nav.newPage();
await p.addScriptTag({ content: lire('vendor/three.min.js') });
await p.addScriptTag({ content: lire('rf-fourrure.js') });
const b64 = await p.evaluate(() => { const cv = RF.fourrure.creer(THREE).duvet.image, c = cv.getContext('2d'), im = c.getImageData(0, 0, 512, 512), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i] !== d[i + 1] || d[i] !== d[i + 2] || d[i + 3] !== 255) throw new Error('le sous-poil n\u2019est pas gris'); return cv.toDataURL('image/png').split(',')[1]; });
await nav.close();
const r = spawnSync('python3', ['-I', '-c', 'import sys,io;from PIL import Image;im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB");o=io.BytesIO();im.save(o,"WEBP",lossless=True,quality=100,method=6);assert Image.open(io.BytesIO(o.getvalue())).convert("RGB").tobytes()==im.tobytes();sys.stdout.buffer.write(o.getvalue())'], { input: Buffer.from(b64, 'base64'), maxBuffer: 1e8 });
if (r.status) throw new Error(String(r.stderr));
writeFileSync(join(ICI, 'rf-duvet.js'), '/* Le refuge vivant — rf-duvet.js : le sous-poil cuit (512², gris, sans perte). PRODUIT par cuire-duvet.mjs. */\n(window.RF = window.RF || {}).DUVET = \'' + r.stdout.toString('base64') + '\';\n');
console.log('rf-duvet.js : ' + (r.stdout.length / 1024 | 0) + ' Ko');
