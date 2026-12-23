/* Les maladroits · `node images-en-js.mjs` : images/*.webp → ml-images.js (data URI, sinon WebGL les refuse en file://). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), d = path.join(ICI, 'images');
let js = "/* Généré par images-en-js.mjs : les images de images/, en data URI (sinon WebGL les refuse en file://). */\n(function (g) {\n  'use strict';\n  const ML = (g.ML = g.ML || {}); ML.images = ML.images || {};\n";
for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.webp')) js += `  ML.images['${f.slice(3, -5)}'] = 'data:image/webp;base64,${fs.readFileSync(path.join(d, f)).toString('base64')}';\n`;
fs.writeFileSync(path.join(ICI, 'ml-images.js'), js + "})(typeof window !== 'undefined' ? window : globalThis);\n");
