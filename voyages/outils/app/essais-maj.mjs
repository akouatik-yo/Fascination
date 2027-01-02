/* Essais des mises à jour légères, sans tablette : node essais-maj.mjs. Clé d'essai jetable, petits dossiers, coupures simulées. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const ICI = path.dirname(new URL(import.meta.url).pathname), T = fs.mkdtempSync(path.join(os.tmpdir(), 'essais-maj-')), p = (...x) => path.join(T, ...x);
const poser = (d, o) => { for (const [f, t] of Object.entries(o)) { fs.mkdirSync(path.dirname(p(d, f)), { recursive: true }); fs.writeFileSync(p(d, f), t); } };
fs.writeFileSync(p('mdp'), 'essai-jetable');
for (const n of ['bonne', 'autre']) execFileSync('keytool', ['-genkeypair', '-keystore', p(n + '.p12'), '-storetype', 'PKCS12', '-storepass', 'essai-jetable', '-alias', 'voyages', '-keyalg', 'RSA', '-keysize', '2048', '-dname', 'CN=essai', '-validity', '30'], { stdio: 'ignore' });
const gros = 'x'.repeat(300000), A = { 'index.html': 'un', 'modules/a/a.js': 'A1', 'modules/été ç.webp': gros, 'vieux/retire.js': 'V', 'x': 'fichier' };
poser('15', A); const B = { ...A, 'index.html': 'deux', 'modules/neuf/n.js': 'N' }; delete B['vieux/retire.js']; poser('16', B);
const C = { ...B, 'modules/a/a.js': 'A3' }; delete C.x; C['x/dedans.js'] = 'devenu dossier'; poser('17', C);
const maj = (av, d, v, s, cle = 'bonne') => execFileSync('node', [path.join(ICI, 'faire-maj.mjs'), 'maj', p(av), p(d), v, p(s)], { env: { ...process.env, VOYAGES_KEYSTORE: p(cle + '.p12'), VOYAGES_KEYSTORE_PASS_FILE: p('mdp') } });
const liste = (d, v, s) => execFileSync('node', [path.join(ICI, 'faire-maj.mjs'), 'liste', p(d), v, p(s)]);
liste('15', '15', '15.gz'); maj('15.gz', '16', '16', 'm16.zip'); maj('15.gz', '16', '16', 'faux.zip', 'autre'); liste('16', '16', '16.gz'); maj('16.gz', '17', '17', 'm17.zip');
fs.mkdirSync(p('abime/www'), { recursive: true }); fs.copyFileSync(p('m16.zip'), p('abime.zip')); fs.writeFileSync(p('abime/www/index.html'), 'PIRATE'); execFileSync('zip', ['-q', p('abime.zip'), 'www/index.html'], { cwd: p('abime') });
fs.writeFileSync(p('tronque.zip'), fs.readFileSync(p('m16.zip')).subarray(0, 900));
fs.mkdirSync(p('j/app/voyages/boutique'), { recursive: true }); fs.copyFileSync(path.join(ICI, 'android/src/app/voyages/boutique/MiseAJour.java'), p('j/app/voyages/boutique/MiseAJour.java'));
fs.writeFileSync(p('j/app/voyages/boutique/Essais.java'), `package app.voyages.boutique;
import java.io.*;import java.nio.file.*;import java.security.*;import java.util.*;
class Essais { static String R; static int bons = 0, rates = 0;
 static void dire(String n, boolean b) { if (b) bons++; else rates++; System.out.println((b ? "  ok  " : " RATÉ ") + n); }
 static MiseAJour m(String d, final String apk, int v) { return new MiseAJour(new File(R, d), new MiseAJour.Source() { public InputStream ouvrir(String c) throws IOException { return new FileInputStream(new File(R, apk + "/" + c)); } }, v); }
 static PublicKey cle() throws Exception { KeyStore k = KeyStore.getInstance("PKCS12"); k.load(new FileInputStream(R + "/bonne.p12"), "essai-jetable".toCharArray()); return k.getCertificate("voyages").getPublicKey(); }
 static String refus(MiseAJour x, String zip, long place) throws Exception { try { x.installer(new File(R, zip), cle(), place, null); return null; } catch (MiseAJour.Refus e) { return e.getMessage(); } }
 static Map<String, String> arbre(File r) throws Exception { final Map<String, String> a = new TreeMap<String, String>(); final Path b = r.toPath(); if (r.exists()) for (Object o : Files.walk(b).toArray()) { Path q = (Path) o; if (Files.isRegularFile(q)) a.put(b.relativize(q).toString(), new String(Files.readAllBytes(q), "UTF-8")); } return a; }
 static boolean egal(String d, String v) throws Exception { return arbre(new File(R, d + "/www")).equals(arbre(new File(R, v))); }
 static void copie(File de, File vers) throws Exception { vers.mkdirs(); for (File f : de.listFiles()) { File t = new File(vers, f.getName()); if (f.isDirectory()) copie(f, t); else Files.copy(f.toPath(), t.toPath(), StandardCopyOption.REPLACE_EXISTING); } }
 public static void main(String[] z) throws Exception { R = z[0];
  MiseAJour a = m("t1", "15", 15); dire("sans mise à jour : l'APK", a.preparer() == null && a.version() == 15);
  dire("mauvaise clé refusée", refus(a, "faux.zip", -1) != null && a.version() == 15); dire("fichier modifié refusé", refus(a, "abime.zip", -1) != null && a.preparer() == null); dire("fichier tronqué refusé", refus(a, "tronque.zip", -1) != null);
  dire("marche sautée : dit laquelle manque", String.valueOf(refus(a, "m17.zip", -1)).contains("mise à jour 16")); dire("place insuffisante dite", String.valueOf(refus(a, "m16.zip", 1000)).contains("Mo libres"));
  dire("15 vers 16", refus(a, "m16.zip", -1) == null && a.version() == 16 && egal("t1", "16")); dire("16 s'ouvre depuis la copie", m("t1", "15", 15).preparer() != null);
  dire("16 deux fois : refus", String.valueOf(refus(a, "m16.zip", -1)).contains("déjà")); dire("16 vers 17 (retrait, fichier devenu dossier)", refus(a, "m17.zip", -1) == null && a.version() == 17 && egal("t1", "17"));
  dire("rien ne traîne", new File(R, "t1").list().length == 2); MiseAJour n = m("t1", "17", 18); dire("un APK plus neuf prend la main", n.preparer() == null && n.version() == 18 && !new File(R, "t1/www").exists());
  /* coupures : on rejoue la pose de la 17 arrêtée après k déplacements */
  MiseAJour b = m("t2", "15", 15); refus(b, "m16.zip", -1); int tous = 0;
  for (int k = 0; k < 6; k++) { File d = new File(R, "c" + k); copie(new File(R, "t2"), d); File neuf = new File(d, "www-neuf"); for (String c : new String[] { "modules/a/a.js", "x/dedans.js", "version.txt" }) { File t = new File(neuf, c); t.getParentFile().mkdirs(); Files.copy(new File(R, "17/" + c).toPath(), t.toPath()); }
   String l = new String(MiseAJour.tout(new java.util.zip.ZipFile(new File(R, "m17.zip")).getInputStream(new java.util.zip.ZipEntry("maj.txt")), 1 << 20), "UTF-8"); Files.write(new File(d, "attente.txt").toPath(), ("vers 17\\n" + l).getBytes("UTF-8"));
   if (k > 0) new File(neuf, "version.txt").renameTo(new File(d, "www/version.txt")); if (k > 1) new File(neuf, "modules/a/a.js").renameTo(new File(d, "www/modules/a/a.js")); if (k > 2) { new File(d, "www/x").delete(); new File(d, "www/x").mkdir(); new File(neuf, "x/dedans.js").renameTo(new File(d, "www/x/dedans.js")); } if (k > 3) MiseAJour.effacer(neuf);
   if (k == 5) new File(d, "attente.txt").delete(); // coupure AVANT la pose : la 16 reste
   MiseAJour r = m("c" + k, "15", 15); File o = r.preparer(); if (k < 5 ? (o != null && r.version() == 17 && egal("c" + k, "17")) : (o != null && r.version() == 16)) tous++; }
  dire("six coupures reprises (" + tous + "/6)", tous == 6);
  MiseAJour q = m("t2", "15", 15); new File(R, "t2/www/index.html").delete(); dire("copie abîmée : retour à l'APK", q.preparer() == null && q.version() == 15 && !new File(R, "t2/www").exists());
  dire("adresses interdites", !MiseAJour.sain("../x") && !MiseAJour.sain("/x") && !MiseAJour.sain("a//b") && !MiseAJour.sain("a/../b") && MiseAJour.sain("modules/été ç.webp"));
  System.out.println(bons + " réussis, " + rates + " ratés"); if (rates > 0) System.exit(1); } }`);
execFileSync('javac', ['-nowarn', '-encoding', 'UTF-8', '-d', p('c'), p('j/app/voyages/boutique/MiseAJour.java'), p('j/app/voyages/boutique/Essais.java')], { stdio: 'inherit' });
try { execFileSync('java', ['-Dfile.encoding=UTF-8', '-Dsun.jnu.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', p('c'), 'app.voyages.boutique.Essais', T], { stdio: 'inherit', env: { ...process.env, LC_ALL: 'C.UTF-8' } }); } catch (e) { process.exitCode = 1; } finally { fs.rmSync(T, { recursive: true, force: true }); }
