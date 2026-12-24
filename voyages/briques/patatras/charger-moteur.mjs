/* La Maison Patatras · charge Fracas puis nos fichiers dans Node. import { MP, FC } from './charger-moteur.mjs' */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FC } from '../fracas/charger-moteur.mjs';
const ICI = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
for (const f of ['mp-moteur.js', 'mp-pieces.js', 'mp-pieces-suite.js']) require(path.join(ICI, f));
for (const f of fs.readdirSync(path.join(ICI, 'machines')).filter((f) => f.endsWith('.js')).sort()) require(path.join(ICI, 'machines', f));
export { FC };
export const MP = globalThis.MP;
