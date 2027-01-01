/* Les vignettes du plan dans les pages d'un seul fichier : chaque page reçoit celles de son module (quelques centaines de Ko).
   À lancer APRÈS le construire.mjs du module (qui réécrit la page) ; relançable sans doublon.
     node voyages/outils/vignettes-pages.mjs <page.html>…
   L'application, elle, emporte les fichiers (outils/app/assembler-app.mjs). */
import fs from 'node:fs';
import path from 'node:path';

const V = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
for (const page of process.argv.slice(2)) {
  const module = path.basename(path.dirname(path.resolve(page))), dossier = path.join(V, 'briques', 'menu', 'vignettes', module);
  if (!fs.existsSync(dossier)) { console.log(`- ${module} : pas de vignettes`); continue; }
  const table = {};
  for (const f of fs.readdirSync(dossier).filter((f) => f.endsWith('.webp')).sort()) table[module + '/' + f.slice(0, -5)] = 'data:image/webp;base64,' + fs.readFileSync(path.join(dossier, f)).toString('base64');
  const bloc = `<script id="mn-vignettes">(window.MENU = window.MENU || {}).vignettes = ${JSON.stringify(table)};</script>\n`;
  let h = fs.readFileSync(page, 'utf8').replace(/<script id="mn-vignettes">[\s\S]*?<\/script>\n/g, '');
  const i = h.indexOf('</head>'), j = i >= 0 ? i : h.indexOf('<script');
  if (j < 0) { console.log(`! ${page} : ni </head> ni script`); continue; }
  h = h.slice(0, j) + bloc + h.slice(j);
  fs.writeFileSync(page, h);
  console.log(`${module} : ${Object.keys(table).length} vignettes, ${Math.round(bloc.length / 1024)} Ko`);
}
