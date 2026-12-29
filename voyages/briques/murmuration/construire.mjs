/* La murmuration : tout le module en UNE page hors ligne. node construire.mjs [sortie.html]
   Les mu-*.js du dossier sont tous pris (la soie, le moteur, puis les lieux) ; un script à la syntaxe fautive est laissé de côté et signalé. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Script } from 'node:vm';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const sortie = path.resolve(process.argv[2] || path.join(ICI, 'murmuration-autonome.html'));
/* les menus communs d'abord (le volume général et le juge de qualité s'installent avant tout son et tout juge) */
const MENUS = ['../qualite/qualite.js', '../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../manette/manette.js', '../manette/virtuelle.js', '../menu/plan/murmuration.js'];
const PREMIERS = [...MENUS, 'mu-soie.js', 'mu-moteur.js', 'mu-etourneau.js'];
const tous = fs.readdirSync(ICI).filter((f) => /^mu-.*\.js$/.test(f) && !f.includes('preuve'));
const FIN = ['../son/moteur-son.js', 'mu-sons.js', 'mu-vol.js', 'mu-journee.js', 'mu-faucon.js', 'mu-mesure.js', 'mu-menu.js'];
const noms = [...PREMIERS.filter((f) => tous.includes(f) || f.startsWith('../')), ...tous.filter((f) => !PREMIERS.includes(f) && !FIN.includes(f)).sort(), ...FIN.filter((f) => fs.existsSync(path.join(ICI, f)))];
const ecartes = [], scripts = [];
for (const f of noms) { const s = lire(f); try { new Script(s, { filename: f }); scripts.push('/* ' + f + ' */\n' + s); } catch (e) { ecartes.push(f + ' : ' + e.message); } }
const donnees = {};
for (const f of fs.readdirSync(path.join(ICI, 'images'))) { const x = path.extname(f).slice(1); if (/^(webp|jpg|jpeg|png)$/.test(x)) donnees['images/' + f] = 'data:image/' + (x === 'jpg' ? 'jpeg' : x) + ';base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64'); }
const bloc = (s) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
let page = lire('index.html');
page = page.replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + ['murmuration.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'].map(lire).join('\n') + '</style>\n</head>');
page = page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => ['window.MU_DONNEES=' + JSON.stringify(donnees) + ';', ...scripts].map(bloc).join('\n'));
fs.writeFileSync(sortie, page);
console.log(sortie, (page.length / 1048576).toFixed(2) + ' Mo', scripts.length + ' scripts', Object.keys(donnees).length + ' images');
for (const e of ecartes) console.error('ÉCARTÉ ' + e);
if (ecartes.length) process.exitCode = 2;
