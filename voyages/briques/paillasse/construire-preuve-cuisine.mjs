/* node construire-preuve-cuisine.mjs [sortie.html] : refait la liste des scripts de preuve-cuisine.html, puis fabrique la page autonome (un seul fichier, ouvrable en file://). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'), b64 = (f, t) => 'data:' + t + ';base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64');
const L = ['../refuge/vendor/three.min.js', '../grenier/gr-forme.js', 'pc-base.js', 'pc-plan.js', 'pc-piece.js', 'pc-decor-bois.js', 'pc-decor-objets.js', 'pc-verres.js', 'pc-traces.js', '../grenier/gr-rendu.js', 'pc-prise.js', 'pc-rendu.js', 'pc-decor-cuisine.js', 'pc-cuisine.js'];
const page = lire('preuve-cuisine.html'), avec = (c) => page.replace(/<!-- scripts : debut -->[\s\S]*<!-- scripts : fin -->/, () => '<!-- scripts : debut -->\n' + c + '\n<!-- scripts : fin -->');
fs.writeFileSync(path.join(ICI, 'preuve-cuisine.html'), avec(L.map((f) => `<script src="${f}"></script>`).join('\n')));
const images = `<script>window.PC=window.PC||{};PC.IMAGES={'mur-cuisine':'${b64('images/mur-cuisine.webp', 'image/webp')}'};</script>`;
const but = process.argv[2] || path.join(ICI, 'preuve-cuisine-autonome.html'), seul = avec(images + '\n' + L.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n')); fs.writeFileSync(but, seul); console.log(but, (seul.length / 1048576).toFixed(2), 'Mo,', L.length, 'scripts');
