/* node construire-preuve-bulle.mjs [sortie] : la page de preuve en un seul fichier, ouvrable hors ligne. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Script } from 'node:vm';
const ICI = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8'), data = (f) => 'data:image/' + path.extname(f).slice(1) + ';base64,' + fs.readFileSync(path.join(ICI, 'images', f)).toString('base64');
let page = lire('preuve-bulle.html'); const noms = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const images = 'window.BU_IMAGES=' + JSON.stringify({ panorama: data('panorama.webp'), fenetre: data('fenetre.webp') }) + ';';
const corps = [images, ...noms.map((f) => { const s = lire(f); new Script(s, { filename: f }); return s; })].map((s) => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>').join('\n');
page = page.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => corps); if (/https?:\/\//.test(page.replace(/base64,[A-Za-z0-9+/=]+/g, ''))) throw new Error('adresse réseau dans la page');
const s = process.argv[2] || path.join(ICI, 'preuve-bulle-autonome.html'); fs.writeFileSync(s, page); console.log(s, (page.length / 1048576).toFixed(2) + ' Mo');
