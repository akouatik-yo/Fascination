/* Fracas · met les décors peints et les planches (images/*.webp) dans fc-images.js, en base64 : une image ouverte en file:// ne peut pas devenir une texture. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), D = path.join(ICI, 'images'); const o = {};
for (const f of fs.readdirSync(D).filter((f) => f.endsWith('.webp')).sort()) o[f.replace('.webp', '')] = 'data:image/webp;base64,' + fs.readFileSync(path.join(D, f)).toString('base64');
fs.writeFileSync(path.join(ICI, 'fc-images.js'), '/* Fabriqué par images-en-js.mjs : ne pas modifier. */\n(function (R) { const FC = R.FC = R.FC || {}; FC.images = ' + JSON.stringify(o) + '; })(typeof window !== "undefined" ? window : globalThis);\n');
console.log(Object.keys(o).join(' '), Math.round(fs.statSync(path.join(ICI, 'fc-images.js')).size / 1024) + ' Ko');
