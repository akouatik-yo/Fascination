/* La Grimace : fabrique vendor/visage/ (moteur de lecture du visage et modèle, compressés, sans réseau).
   node outils/visage-vendor.mjs <dossier du paquet @mediapipe/tasks-vision> <face_landmarker.task>
   Modifications apportées au paquet (licence Apache-2.0, § 4b) : l'envoi de statistiques d'usage est retiré (l'adresse disparaît,
   la file est jetée, la minuterie n'existe plus), l'adresse de téléchargement par défaut aussi. Le reste est inchangé. */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)), SORTIE = path.join(ICI, '..', 'vendor', 'visage');
const [paquet, modele] = process.argv.slice(2);
let b = fs.readFileSync(path.join(paquet, 'vision_bundle.js'), 'utf8').replace(/\n\/\/# sourceMappingURL.*/g, '');
const rempl = (de, par) => { const n = b.split(de).length - 1; if (n !== 1) throw new Error('motif trouvé ' + n + ' fois : ' + de.slice(0, 60)); b = b.replace(de, () => par); };
rempl('this.h=setInterval(()=>{this.flush()},6e4)', 'this.h=void 0');                                   // plus de minuterie
rempl('if(this.error)e?.("net-send-failed");else if(0===this.j.length)t?.();else{', 'this.j=[];t?.();if(false){');  // la file est jetée
rempl('async send(t,e,r){', 'async send(t,e,r){return;');
rempl('https://odml.pa.googleapis.com/v1/log', '');
rempl('https://www.gstatic.com/mediapipe/tasks-{task}/1.5.0', '');
if (/https?:\/\//.test(b)) throw new Error('il reste une adresse');
const l = fs.readFileSync(path.join(paquet, 'wasm', 'vision_wasm_internal.js'), 'utf8').replace(/^\s*\/\/# sourceMappingURL.*$/gm, '');
const z = (x) => gzipSync(Buffer.from(x), { level: 9 }).toString('base64');
fs.mkdirSync(SORTIE, { recursive: true });
const ecrire = (nom, note, o) => { const t = `/* ${note} */\nwindow.LU=window.LU||{};(LU.differe=LU.differe||{})[${JSON.stringify(nom)}]=${JSON.stringify(o)};\n`; fs.writeFileSync(path.join(SORTIE, nom + '.js'), t); console.log(nom, (t.length / 1048576).toFixed(2) + ' Mo'); };
ecrire('visage-moteur', 'MediaPipe Tasks Vision 1.5.0, Apache-2.0, modifié : aucun envoi réseau. gzip + base64. Voir LICENCE-mediapipe.txt', { paquet: z(b), chargeur: z(l), wasm: z(fs.readFileSync(path.join(paquet, 'wasm', 'vision_wasm_internal.wasm'))) });
ecrire('visage-modele', 'Face Landmarker (float16, 2023), Apache-2.0. gzip + base64. Voir LICENCE-mediapipe.txt', { modele: z(fs.readFileSync(modele)) });
fs.writeFileSync(path.join(SORTIE, 'LICENCE-mediapipe.txt'), fs.readFileSync(path.join(paquet, 'LICENSE')));
