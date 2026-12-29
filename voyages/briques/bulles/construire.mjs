/* La peau du ciel : tout le module en UNE page hors ligne. node construire.mjs [sortie.html]
   Les bu-*.js du dossier sont tous pris (ordre ci-dessous) ; un script à la syntaxe fautive est laissé de côté et signalé :
   un lieu en chantier ne casse pas la page. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Script } from 'node:vm';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'), y = (f) => fs.existsSync(path.join(ICI, f));
const sortie = path.resolve(process.argv[2] || path.join(ICI, 'bulles-autonome.html'));
const SOCLE = ['bu-base.js', 'bu-film.js', 'bu-peau.js', 'bu-bulles.js', 'bu-eclat.js', 'bu-bulles-rendu.js', 'bu-mousse.js', 'bu-mousse-rendu.js', 'bu-estampe.js', 'bu-vitrail.js',
  '../qualite/qualite.js', '../son/moteur-son.js', '../capteurs/capteurs.js', '../autorisations/autorisations.js'];
const MENUS = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/bulles.js', '../manette/manette.js'];
SOCLE.push(...MENUS);
const tous = fs.readdirSync(ICI).filter((f) => /^bu-.*\.js$/.test(f) && f !== 'bu-preuve-bulle.js' && f !== 'bu-menu.js' && !SOCLE.includes(f)).sort();
const PREMIERS = ['bu-coquille.js', 'bu-lumiere-vitrail.js', 'bu-etabli.js', 'bu-lieu-bulle.js', 'bu-lieu-ville.js'];
const lieux = tous.filter((f) => f.startsWith('bu-lieu-') && !PREMIERS.includes(f)), outils = tous.filter((f) => !f.startsWith('bu-lieu-') && !PREMIERS.includes(f));
const noms = [...SOCLE, ...PREMIERS, ...outils, ...lieux, 'bu-menu.js'].filter(y);
const ecartes = [], scripts = [];
for (const f of noms) { const s = lire(f); try { new Script(s, { filename: f }); scripts.push('/* ' + f + ' */\n' + s); } catch (e) { ecartes.push(f + ' : ' + e.message); } }
const donnees = {};
for (const f of fs.readdirSync(path.join(ICI, 'images'))) { const x = path.extname(f).slice(1); if (/^(webp|jpg|jpeg|png)$/.test(x)) donnees['images/' + f] = 'data:image/' + (x === 'jpg' ? 'jpeg' : x) + ';base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64'); }
const bloc = (s) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
let page = lire('index.html');
const css = ['../autorisations/autorisations.css', 'bulles.css', ...['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css']].filter(y).map(lire).join('\n');
page = page.replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + css + '</style>\n</head>');
page = page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => ['window.BU_DONNEES=' + JSON.stringify(donnees) + ';', ...scripts].map(bloc).join('\n'));
fs.writeFileSync(sortie, page);
console.log(sortie, (page.length / 1048576).toFixed(2) + ' Mo', scripts.length + ' scripts', Object.keys(donnees).length + ' images');
for (const e of ecartes) console.error('ÉCARTÉ ' + e);
if (ecartes.length) process.exitCode = 2;
