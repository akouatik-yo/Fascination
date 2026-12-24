/* Voyages — construit voyages/app/dist/voyages.apk (application « Voyages », identifiant app.voyages.boutique) sans SDK Android.
   Même méthode que la chaîne de Fascinations (outils de Maven Central, chacun épinglé par son SHA-256), pour une application
   distincte : les deux s'installent côte à côte.
     aapt2 et la table de ressources du système : dans apktool (org.apktool:apktool-cli) ;
     dx (com.jakewharton.android.repackaged:dalvik-dx) pour le code Dalvik ;
     android.jar de l'API 16 (com.google.android:android), pour compiler seulement : les API plus récentes passent par la
       réflexion ou par des classes « stubs » de compilation (android/stubs), sans entrer dans l'APK ;
     apksig (com.android.tools.build:apksig) pour signer (schéma v2) et vérifier.
   Il faut Java (javac), node, python3, unzip et zip.
   Usage :
     node voyages/outils/app/construire-apk.mjs --non-signe     (aucune clé : produit voyages-non-signe.apk)
     VOYAGES_KEYSTORE=/chemin/hors/du/depot/cle.p12 VOYAGES_KEYSTORE_PASS_FILE=/chemin/mot-de-passe.txt node voyages/outils/app/construire-apk.mjs
     VOYAGES_KEY_ALIAS (facultatif) : alias de la clé, « voyages » par défaut.
   VOYAGES_JOURNAL=1 : version d'essai. Le pont des essais automatiques (android/essais/PontEssais.java) est compilé et les lignes « //ESSAIS »
     de MainActivity.java sont activées. Sans cette variable, ni classe ni interface.
   Le dossier d'application voyages/app/www/ doit exister (node voyages/outils/app/assembler-app.mjs) ; s'il manque, il est assemblé.
   La clé de signature n'est jamais dans le dépôt : le script refuse de signer si elle manque ou si elle se trouve sous la racine du
   dépôt. Le mot de passe est lu dans un fichier (jamais dans la ligne de commande ni dans l'environnement). */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(ICI, '..', '..', '..');
const AND = path.join(ICI, 'android');
/* Variante « un seul module » (facultatif) : VOYAGES_WWW (dossier web), VOYAGES_APK_OUT (fichier produit),
   VOYAGES_APP_ID (identifiant distinct, pour s'installer à côté de Voyages), VOYAGES_APP_NOM (nom sous l'icône),
   VOYAGES_RES (dossier de ressources produit par icone-module.py, pour une icône propre au module). */
const WWW = process.env.VOYAGES_WWW ? path.resolve(process.env.VOYAGES_WWW) : path.join(ROOT, 'voyages', 'app', 'www');
const OUT = process.env.VOYAGES_APK_OUT ? path.resolve(process.env.VOYAGES_APK_OUT) : path.join(ROOT, 'voyages', 'app', 'dist', 'voyages.apk');
const APP_ID = process.env.VOYAGES_APP_ID || '', APP_NOM = process.env.VOYAGES_APP_NOM || '';
const RES = process.env.VOYAGES_RES ? path.resolve(process.env.VOYAGES_RES) : '';
const CACHE = path.join(os.homedir(), '.cache', 'voyages-apk');
const W = path.join(os.tmpdir(), 'voyages-apk-build');
const M = 'https://repo1.maven.org/maven2';
const MIN_SDK = 26, TARGET_SDK = 35;
/* les jars s'exécutent pendant que la clé est présente : chacun est épinglé par son SHA-256 (mêmes fichiers que la chaîne de Fascinations) */
const TOOLS = {
  apktool: [`${M}/org/apktool/apktool-cli/3.0.3/apktool-cli-3.0.3.jar`, '29fc610eed9dd349e75d40fd5af02538e0118b08d56a61ef6f53f8256adadc9a'],
  dx: [`${M}/com/jakewharton/android/repackaged/dalvik-dx/16.0.1/dalvik-dx-16.0.1.jar`, '1e4b645628e3bdb097b5331d669e177ef235a551582a8c646dbe36865e541907'],
  android: [`${M}/com/google/android/android/4.1.1.4/android-4.1.1.4.jar`, '84072541cbb711eff89f7277100ff854929a446dba7ceb1b195c340e0b4fd3cb'],
  apksig: [`${M}/com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar`, '9637078c0016244e4be0941836295365a7e2e5b164c59cb7885783c40460bfee'],
};
const stop = (msg) => { console.error('✗ ' + msg); process.exit(1); };
const log = (s) => console.log('· ' + s);
const run = (cmd, args, opt = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28, ...opt }).toString();

/* 0. la clé de signature, vérifiée avant tout le reste pour ne rien construire en vain */
const NON_SIGNE = process.argv.includes('--non-signe'); // construit seulement l'APK aligné, sans clé : voyages/app/dist/voyages-non-signe.apk
const KEY = { file: process.env.VOYAGES_KEYSTORE || '', passFile: process.env.VOYAGES_KEYSTORE_PASS_FILE || '', alias: process.env.VOYAGES_KEY_ALIAS || 'voyages' };
if (!NON_SIGNE) {
if (!KEY.file) stop('VOYAGES_KEYSTORE manque : donnez le chemin de la clé de signature (hors du dépôt).');
if (!KEY.passFile) stop('VOYAGES_KEYSTORE_PASS_FILE manque : donnez le chemin d’un fichier qui contient le mot de passe de la clé.');
if (!fs.existsSync(KEY.file)) stop(`clé introuvable : ${KEY.file} (le script ne crée jamais de clé).`);
if (!fs.existsSync(KEY.passFile)) stop(`fichier du mot de passe introuvable : ${KEY.passFile}.`);
{
  const racine = fs.realpathSync(ROOT);
  for (const f of [KEY.file, KEY.passFile]) {
    const rel = path.relative(racine, fs.realpathSync(path.resolve(f)));
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) stop(`${path.basename(f)} est dans le dépôt (${rel}) : déplacez-le hors de ${racine}.`);
  }
}
}

/* 1. les outils */
fs.mkdirSync(CACHE, { recursive: true });
const jar = {};
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for (const [k, [url, attendu]] of Object.entries(TOOLS)) {
  const f = path.join(CACHE, path.basename(url));
  if (!fs.existsSync(f)) { log('téléchargement ' + path.basename(url)); telecharger(url, f); }
  const vu = sha256(f); // vérifié à chaque construction, cache compris
  if (vu !== attendu) { fs.rmSync(f, { force: true }); stop(`${path.basename(url)} : SHA-256 inattendu (${vu}) ; fichier supprimé, rien n'est signé.`); }
  jar[k] = f;
}
// aapt2 et la table du système sont réextraits à chaque fois du jar vérifié
const AAPT2 = path.join(CACHE, 'prebuilt/linux/aapt2'), FRAMEWORK = path.join(CACHE, 'prebuilt/android-framework.jar');
run('unzip', ['-o', '-q', jar.apktool, 'prebuilt/linux/aapt2', 'prebuilt/android-framework.jar', '-d', CACHE]); fs.chmodSync(AAPT2, 0o755);

/* 2. l'application web : voyages/app/www/ */
if (!fs.existsSync(path.join(WWW, 'index.html'))) { log('assemblage de l’application (assembler-app.mjs)'); run('node', [path.join(ICI, 'assembler-app.mjs')], { stdio: ['ignore', 'inherit', 'inherit'] }); }
fs.rmSync(W, { recursive: true, force: true });
const ASSETS = path.join(W, 'assets');
fs.mkdirSync(ASSETS, { recursive: true });
fs.symlinkSync(WWW, path.join(ASSETS, 'www'), 'dir');

/* 3. ressources et manifeste */
log('ressources (aapt2)');
const FLAT = path.join(W, 'res.zip');
run(AAPT2, ['compile', '--dir', RES || path.join(AND, 'res'), '-o', FLAT]);
const UNSIGNED = path.join(W, 'base.apk');
const nb = commits();
let MANIF = path.join(AND, 'AndroidManifest.xml');
if (APP_NOM) { const t = path.join(W, 'AndroidManifest.xml'); fs.writeFileSync(t, fs.readFileSync(MANIF, 'utf8').replace('android:label="Voyages"', 'android:label="' + APP_NOM.replace(/[<>&"]/g, '') + '"')); MANIF = t; }
run(AAPT2, ['link', '-o', UNSIGNED, '-I', FRAMEWORK, '--manifest', MANIF, '-A', ASSETS, ...(APP_ID ? ['--rename-manifest-package', APP_ID] : []),
  '--min-sdk-version', String(MIN_SDK), '--target-sdk-version', String(TARGET_SDK), '--version-code', String(nb), '--version-name', '0.1.' + nb,
  // les images, sons et bibliothèques déjà compressés restent tels quels : la WebView les lit directement
  '-0', 'webp', '-0', 'png', '-0', 'jpg', '-0', 'woff2', '-0', 'mp3', '-0', 'ogg', FLAT]);

/* 4. le code : javac → dx */
log('compilation Java et dx');
const CLS = path.join(W, 'classes'); fs.mkdirSync(CLS);
const STUB = path.join(W, 'stub'); fs.mkdirSync(STUB);
run('javac', ['-nowarn', '--release', '8', '-d', STUB, '-cp', jar.android, ...listJava(path.join(AND, 'stubs'))]);
const ESSAIS = process.env.VOYAGES_JOURNAL === '1', SRC = path.join(W, 'src'), aJournal = fs.existsSync(path.join(WWW, 'modules', 'journal', 'essais.js'));
if (ESSAIS !== aJournal) console.warn(ESSAIS ? '  ! VOYAGES_JOURNAL=1, mais le dossier web a été assemblé sans le journal' : '  ! le dossier web contient le journal, mais VOYAGES_JOURNAL n’est pas à 1 : les essais tourneront sans le pont natif');
fs.cpSync(path.join(AND, 'src'), SRC, { recursive: true });
if (ESSAIS) { fs.cpSync(path.join(AND, 'essais'), SRC, { recursive: true }); for (const f of listJava(SRC)) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\/\/ESSAIS /g, '')); log('pont des essais automatiques inclus'); }
// les stubs d'abord : WebChromeClient y porte le choix de fichier, absent de l'android.jar de l'API 16
run('javac', ['-nowarn', '--release', '8', '-cp', STUB + ':' + jar.android, '-d', CLS, ...listJava(SRC)]);
const DEX = path.join(W, 'dex'); fs.mkdirSync(DEX);
run('java', ['-cp', jar.dx, 'com.android.dx.command.Main', '--dex', '--min-sdk-version=' + MIN_SDK, '--output=' + path.join(DEX, 'classes.dex'), CLS]);
run('zip', ['-q', '-j', UNSIGNED, path.join(DEX, 'classes.dex')]);

/* 5. alignement sur 4 octets des fichiers non compressés puis signature (schéma v2, suffisant dès Android 7) */
const ALIGNED = path.join(W, 'aligned.apk');
run('python3', ['-I', path.join(ICI, 'alignement.py'), UNSIGNED, ALIGNED]);
if (NON_SIGNE) { const sortie = path.join(path.dirname(OUT), 'voyages-non-signe.apk'); fs.mkdirSync(path.dirname(sortie), { recursive: true }); fs.copyFileSync(ALIGNED, sortie); log(`${path.relative(ROOT, sortie)} : ${(fs.statSync(sortie).size / 1048576).toFixed(2)} Mo (aligné, NON signé : à signer avec apksigner ou en relançant sans --non-signe)`); fs.rmSync(W, { recursive: true, force: true }); process.exit(0); }
log('signature (apksig, schéma v2)');
const SIGNER = path.join(W, 'sign'); fs.mkdirSync(SIGNER);
fs.writeFileSync(path.join(SIGNER, 'Sign.java'), `
import com.android.apksig.*;
import java.io.*; import java.nio.file.*; import java.security.*; import java.security.cert.X509Certificate; import java.util.*;
public class Sign { public static void main(String[] a) throws Exception {
  char[] pw = new String(Files.readAllBytes(Paths.get(a[4])), "UTF-8").trim().toCharArray();
  KeyStore ks = KeyStore.getInstance("PKCS12"); try (InputStream in = new FileInputStream(a[2])) { ks.load(in, pw); }
  PrivateKey k = (PrivateKey) ks.getKey(a[3], pw); X509Certificate c = (X509Certificate) ks.getCertificate(a[3]);
  if (k == null || c == null) { System.out.println("alias introuvable : " + a[3]); System.exit(1); }
  ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("VOYAGES", k, Collections.singletonList(c)).build();
  new ApkSigner.Builder(Collections.singletonList(sc)).setInputApk(new File(a[0])).setOutputApk(new File(a[1])).setMinSdkVersion(${MIN_SDK}).setV1SigningEnabled(false).setV2SigningEnabled(true).build().sign();
  ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).setMinCheckedPlatformVersion(${MIN_SDK}).build().verify();
  System.out.println("vérification : " + (r.isVerified() ? "valide" : "INVALIDE") + " · v1 " + r.isVerifiedUsingV1Scheme() + " · v2 " + r.isVerifiedUsingV2Scheme());
  for (ApkVerifier.IssueWithParams e : r.getErrors()) System.out.println("  erreur : " + e);
  if (!r.isVerified()) System.exit(1);
} }`);
run('javac', ['-nowarn', '-cp', jar.apksig, '-d', SIGNER, path.join(SIGNER, 'Sign.java')]);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
process.stdout.write(run('java', ['-Dstdout.encoding=UTF-8', '--add-exports=java.base/sun.security.x509=ALL-UNNAMED', '--add-exports=java.base/sun.security.pkcs=ALL-UNNAMED', '--add-exports=java.base/sun.security.util=ALL-UNNAMED',
  '-cp', `${jar.apksig}:${SIGNER}`, 'Sign', ALIGNED, OUT, KEY.file, KEY.alias, KEY.passFile]));
run('python3', ['-I', path.join(ICI, 'alignement.py'), '--check', OUT]);
log(`${path.relative(ROOT, OUT)} : ${(fs.statSync(OUT).size / 1048576).toFixed(2)} Mo`);
process.stdout.write(run(AAPT2, ['dump', 'badging', OUT]).split('\n').filter((l) => /^(package|minSdkVersion|sdkVersion|targetSdkVersion|application-label|launchable|uses-permission|uses-feature)/.test(l)).join('\n') + '\n');
fs.rmSync(W, { recursive: true, force: true });

// Maven Central répond parfois 429 (trop de requêtes) : quelques essais espacés
function telecharger(url, f) {
  for (let essai = 1; ; essai++) {
    try { run('curl', ['-sSfL', '-o', f + '.part', url]); fs.renameSync(f + '.part', f); return; }
    catch (e) { fs.rmSync(f + '.part', { force: true }); if (essai >= 6) throw e; execFileSync('sleep', [String(15 * essai)]); }
  }
}
function listJava(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listJava(path.join(d, e.name)) : e.name.endsWith('.java') ? [path.join(d, e.name)] : [])); }
// version : nombre de commits (croît à chaque construction depuis git), nom : 0.1.<n>
function commits() { try { return parseInt(run('git', ['-C', ROOT, 'rev-list', '--count', 'HEAD']).trim(), 10) || 1; } catch (e) { return 1; } }
