/* cabine · assembleur : la page du grenier, plus la cabine. node construire.mjs → cabine-autonome.html (un seul fichier). */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const page = lire('../grenier/index.html');
const liste = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => path.join('../grenier', m[1]));
/* le panorama de la salle : celui de la pièce quand il existe, sinon le provisoire tiré de l'image cible */
const ENV = ['../manoir/scenes/salle-de-jeu/env-table.webp', '../manoir/scenes/salle-de-jeu/env.webp', 'ciel-salle.webp'].find((f) => fs.existsSync(path.join(ICI, f)));
const env = 'data:image/webp;base64,' + fs.readFileSync(path.join(ICI, ENV)).toString('base64');
const miens = ['../jouer/jx-son.js', 'cb-vues.js', 'cb-convoi.js', 'cb-fumee.js', 'cb-main.js', 'cb-monde.js', 'cb-cabine.js', 'cb-page.js'];
const scripts = [...liste, ...miens];
for (const f of miens) new Script(lire(f), { filename: f });
const balise = (code) => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const styles = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'].map(lire).join('\n');
const tout = scripts.map((f) => balise(lire(f))).join('\n') + '\n' + balise('CB.ENV = "' + env + '";');
const seul = page.replace(/<!-- scripts : debut -->[\s\S]*<!-- scripts : fin -->/, () => tout)
  .replace('<script>GR.page.ouvrir();</script>', () => '<script>CB.ouvrir();</script>')
  .replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + styles + '</style>\n</head>')
  .replace('<title>La Compagnie du Grenier</title>', '<title>Le petit monde</title>').replace('<h1>La Compagnie du Grenier</h1>', '<h1>Le petit monde</h1>').replace('On monte au grenier…', 'On entre dans la salle de jeu…');
fs.writeFileSync(path.join(ICI, 'cabine-autonome.html'), seul);
console.log('cabine-autonome.html : ' + (seul.length / 1048576).toFixed(2) + ' Mo, ' + scripts.length + ' scripts');
/* la même page pour l'application (fichiers voisins, pas d'autonome) : c'est elle que la salle de jeu montre quand on traverse */
const voisins = page.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script src="${path.posix.join('../grenier', f)}"></script>`)
  .replace(/<!-- scripts : debut -->[\s\S]*<!-- scripts : fin -->/, () => scripts.map((f) => `<script src="${f.split(path.sep).join('/').replace(/^(?!\.\.)/, './')}"></script>`).join('\n') + '\n' + balise('CB.ENV = "' + env + '";'))
  .replace('<script>GR.page.ouvrir();</script>', () => '<script>CB.ouvrir();</script>')
  .replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'].map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n</head>')
  .replace('<title>La Compagnie du Grenier</title>', '<title>Le petit monde</title>').replace('<h1>La Compagnie du Grenier</h1>', '<h1>Le petit monde</h1>').replace('On monte au grenier…', 'On entre dans la salle de jeu…');
fs.writeFileSync(path.join(ICI, 'index.html'), voisins);
