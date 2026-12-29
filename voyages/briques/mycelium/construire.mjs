// Assemble le fichier autonome du Mycélium : scripts locaux, images en data: URI. Hors ligne, aucune requête réseau.
// Usage : node construire.mjs            → mycelium-autonome.html
//         node construire.mjs --brancher → réécrit aussi, dans index.html, le bloc MOTEUR pour pointer vers moteur/ (si présent)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { cssInline } from '../socle/fabriquer-inline.mjs';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const MOTEUR = ['myc-glsl.js', 'myc-sim.js', 'myc-rendu.js'];
const moteurPret = MOTEUR.every((f) => fs.existsSync(path.join(ICI, 'moteur', f)));
const bloc = moteurPret ? MOTEUR.map((f) => `<script src="moteur/${f}"></script>`).join('\n') : '<script src="myc-bouchon.js"></script>';
let h = fs.readFileSync(path.join(ICI, 'index.html'), 'utf8');
const reB = /<!--MOTEUR-->[\s\S]*?<!--\/MOTEUR-->/;
if (process.argv.includes('--brancher')) { h = h.replace(reB, `<!--MOTEUR-->\n${bloc}\n<!--/MOTEUR-->`); fs.writeFileSync(path.join(ICI, 'index.html'), h); }
else h = h.replace(reB, bloc);
let nj = 0, ni = 0;
h = h.replace('<link rel="stylesheet" href="../socle/polices.css">', () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
h = h.replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (m, f) => '<style>\n' + fs.readFileSync(path.join(ICI, f), 'utf8') + '\n</style>');
h = h.replace(/<script src="([\w./-]+\.js)"><\/script>/g, (m, f) => { nj++; const src = fs.readFileSync(path.join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script'); return '<script>\n' + src + '\n</script>'; });
h = h.replace(/"images\/([\w.-]+\.webp)"/g, (m, f) => { ni++; return '"data:image/webp;base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64') + '"'; });
for (const r of [/https?:\/\//i, /cdn-cgi/i]) { const m = h.match(r); if (m && !/xmlns|w3\.org|legeekdesbois/.test(h.slice(m.index - 40, m.index + 60))) console.warn('  ! à vérifier :', h.slice(m.index - 30, m.index + 50)); }
fs.writeFileSync(path.join(ICI, 'mycelium-autonome.html'), h);
console.log(`mycelium-autonome.html : ${nj} scripts, ${ni} images, moteur ${moteurPret ? 'réel' : 'bouchon'}, ${(h.length / 1048576).toFixed(2)} Mo`);
