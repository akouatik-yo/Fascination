/* Le Temps des rouages : tout le module en UNE page hors ligne. node construire.mjs [sortie.html] [script en plus…]
   Les ro-*.js du dossier sont tous pris ; un script à la syntaxe fautive est laissé de côté et signalé. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Script } from 'node:vm';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const sortie = path.resolve(process.argv[2] || path.join(ICI, 'rouages-autonome.html'));
const PREMIERS = ['ro-base.js', 'ro-moteur.js', 'ro-horloge.js', 'ro-formes.js', 'ro-pieces.js', 'ro-temps.js', 'ro-vif.js', 'ro-metal.js'];
const tous = fs.readdirSync(ICI).filter((f) => /^ro-.*\.js$/.test(f) && !f.includes('preuve'));
const FIN = ['ro-coquille.js', 'ro-menu.js'];
/* les menus communs et la manette, avant tout ce qui fait du son */
const MENUS = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../manette/manette.js', '../manette/virtuelle.js', '../menu/plan/rouages.js'];
const noms = [...MENUS, '../son/moteur-son.js', ...PREMIERS.filter((f) => tous.includes(f)), ...tous.filter((f) => !PREMIERS.includes(f) && !FIN.includes(f)).sort(), ...FIN.filter((f) => fs.existsSync(path.join(ICI, f)))];
const ecartes = [], scripts = [];
const GARDE = "/* une machine qui ne se prépare pas ne doit pas éteindre les autres */\n{ const p = RO.preparer; RO.preparer = (f) => p(async (g) => { try { await f(g); } catch (e) { console.error('préparation', e); } }); }";
for (const f of noms) { const s = lire(f); try { new Script(s, { filename: f }); scripts.push('/* ' + f + ' */\n' + s); if (f === 'ro-base.js') scripts.push(GARDE); } catch (e) { ecartes.push(f + ' : ' + e.message); } }
for (const f of process.argv.slice(3)) scripts.push(fs.readFileSync(path.resolve(f), 'utf8'));
/* TOUTES les images du dossier partent dans la page : elle doit démarrer seule, hors du dossier */
const donnees = {}, IMAGES = fs.readdirSync(path.join(ICI, 'images')).filter((f) => /\.(webp|jpe?g|png)$/i.test(f));
for (const f of IMAGES) { const x = path.extname(f).slice(1); if (/^(webp|jpg|jpeg|png)$/.test(x)) donnees['images/' + f] = 'data:image/' + (x === 'jpg' ? 'jpeg' : x) + ';base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64'); }
const bloc = (s) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
let page = lire('index.html');
page = page.replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + ['rouages.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'].map(lire).join('\n') + '</style>\n</head>');
page = page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => ['window.RO_DONNEES=' + JSON.stringify(donnees) + ';', ...scripts].map(bloc).join('\n'));
fs.writeFileSync(sortie, page);
console.log(sortie, (page.length / 1048576).toFixed(2) + ' Mo', scripts.length + ' scripts', Object.keys(donnees).length + ' images');
for (const e of ecartes) console.error('ÉCARTÉ ' + e);
if (ecartes.length) process.exitCode = 2;
