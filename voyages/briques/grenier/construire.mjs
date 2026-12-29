/* La Compagnie du Grenier · assembleur.
   node construire.mjs : refait la liste des scripts de index.html (scripts à part) et fabrique grenier-autonome.html (un seul fichier, ouvrable en file://).
   Tout gr-*.js présent est pris. Les autres modules sont lus, jamais modifiés. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f), lire = (f) => fs.readFileSync(chemin(f), 'utf8'), existe = (f) => fs.existsSync(chemin(f));

const ORDRE = ['gr-forme', 'gr-piece', 'gr-catalogue', 'gr-textes', 'gr-materiel', 'gr-decor-*', 'gr-monde', 'gr-relief', 'gr-voies', 'gr-pieces-voie', 'gr-trains', 'gr-crash', 'gr-terrain', 'gr-voies-rendu', 'gr-rendu', 'gr-images', 'gr-cartons', '*', 'gr-effets', 'gr-sons', 'gr-coquille', 'gr-atelier', 'gr-menu'];
const la = fs.readdirSync(ICI).filter((f) => /^gr-.*\.js$/.test(f)).sort();
const nommes = new Set(ORDRE.map((n) => n + '.js'));
const miens = ORDRE.flatMap((n) => n === '*' ? la.filter((f) => !nommes.has(f) && !f.startsWith('gr-decor-')) : n === 'gr-decor-*' ? la.filter((f) => f.startsWith('gr-decor-')) : la.includes(n + '.js') ? [n + '.js'] : []);
/* ce que nos fichiers réclament ailleurs dans l'application */
const EXTERNES = ['../songe/songe.js', '../refuge/vendor/three.min.js', '../qualite/qualite.js', '../socle/veille.js', '../socle/retour.js', '../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../manette/manette.js', '../manette/virtuelle.js', '../menu/plan/grenier.js'];
if (miens.some((f) => /\bRAPIER\b/.test(lire(f)))) EXTERNES.push('../fracas/vendor/rapier3d.js');
if (miens.includes('gr-sons.js')) EXTERNES.push('../son/moteur-son.js');
const scripts = [...EXTERNES, ...miens];

const fautes = [];
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
for (const f of scripts) {
  if (!existe(f)) { fautes.push('fichier absent : ' + f); continue; }
  const source = lire(f);
  try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); }
  if (!f.startsWith('..')) { const m = source.replace(/[A-Za-z0-9+\/=]{80,}/g, '').match(INTERDITS); if (m) fautes.push(f + ' : mot interdit « ' + m[0] + ' »'); }
}
for (const f of ['gr-rendu.js', 'gr-trains.js', 'gr-materiel.js']) if (!existe(f)) console.warn('pas encore là : ' + f);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

const BALISES = /<!-- scripts : debut -->[\s\S]*<!-- scripts : fin -->/;
const page = lire('index.html');
const avec = (contenu) => page.replace(BALISES, () => '<!-- scripts : debut -->\n' + contenu + '\n<!-- scripts : fin -->');
fs.writeFileSync(chemin('index.html'), avec(scripts.map((f) => `<script src="${f}"></script>`).join('\n')));
const styles = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'].map(lire).join('\n');
const seul = avec(scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n'));
fs.writeFileSync(chemin('grenier-autonome.html'), seul.replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + styles + '</style>\n</head>'));
try { execFileSync('node', [chemin('../attente/autonomes.mjs'), 'grenier'], { stdio: 'inherit' }); } catch (e) { console.warn('écran d’attente non posé : ' + e.message); }
console.log('index.html : ' + scripts.length + ' scripts');
console.log('grenier-autonome.html : ' + (seul.length / 1024 / 1024).toFixed(2) + ' Mo (' + (gzipSync(seul).length / 1024 / 1024).toFixed(2) + ' Mo compressés)');
