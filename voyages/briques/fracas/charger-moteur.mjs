/* Fracas · charge le moteur dans Node (essais). import { FC } from './charger-moteur.mjs' */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
for (const f of ['vendor/rapier3d.js', 'fc-matieres.js', 'fc-munitions.js', 'fc-regles.js', 'fc-moteur-outils.js', 'fc-moteur-physique.js', 'fc-moteur-reactions.js', 'fc-moteur-buts.js', 'fc-moteur.js', 'fc-mecanismes.js']) if (fs.existsSync(path.join(ICI, f)) && !(f === 'fc-mecanismes.js' && process.env.FRACAS_NU)) require(path.join(ICI, f));
export const FC = globalThis.FC;
await FC.pret;
export function chargerNiveaux(filtre) {
  const d = path.join(ICI, 'niveaux'); if (!fs.existsSync(d)) return [];
  for (const f of fs.readdirSync(d).filter((f) => /^[_\d].*\.js$/.test(f)).sort((a, b) => (a[0] === '_' ? -1 : 0) - (b[0] === '_' ? -1 : 0) || a.localeCompare(b))) if (f[0] === '_' || !filtre || f.includes(filtre)) { const n = FC.niveaux.length; require(path.join(d, f)); for (let i = n; i < FC.niveaux.length; i++) FC.niveaux[i].fichier = f; }
  return FC.niveaux;
}
