/* node construire-preuve-etuve.mjs [sortie.html] : etuve-page.html → preuve-etuve.html, un seul fichier ouvrable en file:// (scripts, images et sources du travailleur embarqués). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'), ya = (f) => fs.existsSync(path.join(ICI, f));
const b64 = (f) => 'data:image/webp;base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64');
const L = ['../refuge/vendor/three.min.js', '../echantillon/echantillon.js', '../grenier/gr-forme.js', 'pc-base.js', 'pc-plan.js', 'pc-piece.js', 'pc-decor-bois.js', 'pc-decor-objets.js', 'pc-mac-paillasse.js', 'pc-mac-optique.js', 'pc-traces.js', 'pc-verres.js', '../grenier/gr-rendu.js', 'pc-prise.js', 'pc-rendu.js',
  '../cultures/cu-moisi-especes.js', '../cultures/cu-glsl.js', '../cultures/cu-rendu.js', 'pc-mac-etuve.js', 'pc-etuve-cuite.js', 'pc-cultures.js', 'pc-etuve.js'].filter(ya);
const travail = ['cu-moisi-especes', 'cu-moisi-sim', 'cu-bacteries-sim', 'cu-bacteries-rendu', 'cu-cellules-sim', 'cu-cellules-rendu'].map((n) => lire('../cultures/' + n + '.js')).join('\n;\n');
const images = {};
const dossier = (d, filtre) => { if (ya(d)) for (const n of fs.readdirSync(path.join(ICI, d))) if (filtre.test(n)) images[n.replace('.webp', '')] = b64(d + '/' + n); };
dossier('../cultures/images/moisi', /^(su|tx)-.*\.webp$/); dossier('../cultures/images/cellules', /^(gel|col)-.*\.webp$/); dossier('images', /^(mur-fond|mur-droit|verriere|traces|affiches|micro-.*)\.webp$/);
const micro = ya('images/micro.json') ? lire('images/micro.json') : '{}';
const script = (t) => '<script>\n' + t.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const tout = script('window.err=[];window.PC={IMAGES:' + JSON.stringify(images) + '};window.PC_MICRO=' + micro + ';PC.SOURCES_CULTURES=' + JSON.stringify(travail) + ';') + '\n' + L.map((f) => script(lire(f))).join('\n');
const but = process.argv[2] || path.join(ICI, 'preuve-etuve.html');
const page = lire('etuve-page.html').replace(/<!-- scripts : debut -->[\s\S]*<!-- scripts : fin -->/, () => '<!-- scripts : debut -->\n' + tout + '\n<!-- scripts : fin -->');
fs.writeFileSync(but, page); console.log(but, (page.length / 1048576).toFixed(2), 'Mo,', L.length, 'scripts');
