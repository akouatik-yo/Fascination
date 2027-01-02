/* Voyages — une mise à jour légère : seulement les fichiers changés depuis la version précédente (format : MiseAJour.java).
   node faire-maj.mjs liste <www> <version> <sortie.txt.gz>        garde les empreintes d'une version (outils/app/versions/, dans le dépôt)
   VOYAGES_KEYSTORE=… VOYAGES_KEYSTORE_PASS_FILE=… node faire-maj.mjs maj <ancienne.txt.gz> <www neuf> <version> <sortie.zip>
   Le dossier web neuf doit porter le même numéro (version.txt, écrit ici). La clé reste hors du dépôt, comme pour l'APK. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { gzipSync, gunzipSync } from 'node:zlib';
const [quoi, a, b, c, d] = process.argv.slice(2);
const marcher = (r, p = '') => fs.readdirSync(path.join(r, p), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? marcher(r, p + e.name + '/') : [p + e.name])).sort();
const fiches = (www) => marcher(www).map((f) => { const o = fs.readFileSync(path.join(www, f)); return `f ${createHash('sha256').update(o).digest('hex')} ${o.length} ${f}`; });
if (quoi === 'liste') {
  fs.writeFileSync(path.join(a, 'version.txt'), b + '\n'); const l = fiches(a);
  fs.mkdirSync(path.dirname(c), { recursive: true }); fs.writeFileSync(c, gzipSync(`vers ${b}\n${l.join('\n')}\n`, { level: 9 })); console.log(`version ${b} : ${l.length} fichiers`);
} else if (quoi === 'maj') {
  const vieux = gunzipSync(fs.readFileSync(a)).toString().trim().split('\n'), de = +vieux[0].split(' ')[1], vers = +c; if (!(vers > de)) throw new Error('numéro de version');
  fs.writeFileSync(path.join(b, 'version.txt'), vers + '\n');
  const neuf = fiches(b), avant = new Set(vieux), change = neuf.filter((l) => !avant.has(l)).map((l) => l.split(' ').slice(3).join(' '));
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'maj-')); fs.writeFileSync(path.join(T, 'maj.txt'), `voyages-maj 1\nde ${de}\nvers ${vers}\n${neuf.join('\n')}\n`);
  const cle = process.env.VOYAGES_KEYSTORE, mdp = process.env.VOYAGES_KEYSTORE_PASS_FILE; if (!cle || !mdp) throw new Error('clé de signature non donnée');
  fs.writeFileSync(path.join(T, 'Sceau.java'), `import java.io.*;import java.nio.file.*;import java.security.*;public class Sceau{public static void main(String[] a)throws Exception{char[] p=new String(Files.readAllBytes(Paths.get(a[1])),"UTF-8").trim().toCharArray();KeyStore k=KeyStore.getInstance("PKCS12");try(InputStream i=new FileInputStream(a[0])){k.load(i,p);}PrivateKey c=(PrivateKey)k.getKey(a[2],p);Signature s=Signature.getInstance("EC".equals(c.getAlgorithm())?"SHA256withECDSA":"SHA256withRSA");s.initSign(c);s.update(Files.readAllBytes(Paths.get(a[3])));Files.write(Paths.get(a[4]),s.sign());}}`);
  execFileSync('java', [path.join(T, 'Sceau.java'), cle, mdp, process.env.VOYAGES_KEY_ALIAS || 'voyages', path.join(T, 'maj.txt'), path.join(T, 'maj.sig')], { stdio: 'inherit' });
  fs.symlinkSync(path.resolve(b), path.join(T, 'www'), 'dir'); fs.rmSync(d, { force: true });
  execFileSync('zip', ['-q', '-X', '-@', path.resolve(d)], { cwd: T, input: ['maj.txt', 'maj.sig', ...change.map((f) => 'www/' + f)].join('\n') + '\n' });
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`mise à jour ${de} → ${vers} : ${change.length} fichiers, ${vieux.length - 1 - neuf.filter((l) => avant.has(l)).length} retirés ou remplacés, ${(fs.statSync(d).size / 1048576).toFixed(1)} Mo`);
} else throw new Error('liste | maj');
