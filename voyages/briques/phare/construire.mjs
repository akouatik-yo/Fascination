/* Le phare : tout le module en UNE page hors ligne. node construire.mjs [sortie.html]
   Les ph-*.js du dossier sont tous pris ; un script à la syntaxe fautive est laissé de côté et signalé. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Script } from 'node:vm';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
/* node construire.mjs --oeuvre : dépose la sculpture toute calculée dans ph-oeuvre.js (à refaire si ph-volume.js change sa forme) */
if (process.argv.includes('--oeuvre')) {
  const m = { exports: {} }; new Function('module', 'Buffer', lire('ph-volume.js'))(m, Buffer);
  const o = globalThis.PH.volume.deposer(); fs.writeFileSync(path.join(ICI, 'ph-oeuvre.js'), "/* Le phare — la sculpture d'origine toute calculée (écrit par `node construire.mjs --oeuvre`, ne pas retoucher à la main). */\nvar PH = typeof PH !== 'undefined' ? PH : {};\nPH.OEUVRE = " + JSON.stringify(o) + ';\n'); console.log('ph-oeuvre.js écrit'); process.exit(0);
}
const sortie = path.resolve(process.argv[2] || path.join(ICI, 'phare-autonome.html'));
const PREMIERS = ['ph-base.js', 'ph-oeuvre.js', 'ph-volume.js', 'ph-lumiere.js', 'ph-ile.js', 'ph-mer.js', 'ph-bateau.js', 'ph-lanterne.js', 'ph-silhouettes.js', 'ph-sculptures.js'];
const tous = fs.readdirSync(ICI).filter((f) => /^ph-.*\.js$/.test(f) && !f.includes('preuve'));
const MENUS = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/phare.js', '../manette/manette.js'];
const FIN = ['ph-coquille.js', 'ph-banc.js', 'ph-menu.js']; // le banc n'est que dans cette page, jamais dans index.html (donc jamais dans l'application)
const noms = ['../son/moteur-son.js', '../qualite/qualite.js', ...MENUS.filter((f) => fs.existsSync(path.join(ICI, f))), ...PREMIERS.filter((f) => tous.includes(f)), ...tous.filter((f) => !PREMIERS.includes(f) && !FIN.includes(f)).sort(), ...FIN.filter((f) => fs.existsSync(path.join(ICI, f)))];
const ecartes = [], scripts = [];
for (const f of noms) { const s = lire(f); try { new Script(s, { filename: f }); scripts.push('/* ' + f + ' */\n' + s); } catch (e) { ecartes.push(f + ' : ' + e.message); } }
const donnees = {};
for (const f of fs.readdirSync(path.join(ICI, 'images'))) { const x = path.extname(f).slice(1); if (/^(webp|jpg|jpeg|png)$/.test(x)) donnees['images/' + f] = 'data:image/' + (x === 'jpg' ? 'jpeg' : x) + ';base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64'); }
const bloc = (s) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>';
let page = lire('index.html');
page = page.replace(/<link rel="stylesheet"[^>]*>\n?/g, '').replace('</head>', () => '<style>' + ['phare.css', ...['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css']].filter((f) => fs.existsSync(path.join(ICI, f))).map(lire).join('\n') + '</style>\n</head>');
page = page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => ['window.PH_DONNEES=' + JSON.stringify(donnees) + ';', ...scripts].map(bloc).join('\n'));
fs.writeFileSync(sortie, page);
console.log(sortie, (page.length / 1048576).toFixed(2) + ' Mo', scripts.length + ' scripts', Object.keys(donnees).length + ' images');
for (const e of ecartes) console.error('ÉCARTÉ ' + e);
if (ecartes.length) process.exitCode = 2;
