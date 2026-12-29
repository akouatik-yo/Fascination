/* Cherche et trouve · assembleur.
   node construire.mjs            : ct-donnees.js (tiré de tableaux/*.json), les vignettes, index.html et cherche-autonome.html (un seul fichier, ouvrable en file://) ;
   node construire.mjs --essais   : ajoute les tableaux de essais/ pour les identifiants absents de tableaux/ (banc d'essai, à ne pas livrer).
   Les images des tableaux sont celles de la brique attente (../attente/images/at-*.webp, jamais copiées) ; les grands (gt-*.webp) sont dans images/.
   Vignettes : ../attente/images/petit/at-*.webp ; à défaut (les grands), images/vig-<id>.webp (836 px). Timbres du sommaire : images/mini-<id>.webp (256 px).
   Refaits seulement si l'image a changé (python3 + PIL ; sans eux, l'image entière sert de vignette).
   Refus : forme ou texte invalide, image absente, script invalide, référence réseau, nom interdit. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Script } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const ESSAIS = process.argv.includes('--essais');
const GESTES = ['saute', 'tourne', 'tremble', 'cligne', 'souffle'];
const ORDRE = ['boutique', 'fourmiliere', 'abysses', 'refuge', 'ruche', 'iles', 'nimbus', 'asteria', 'cristal', 'microcosmes', 'arachnofolies', 'mycelium', 'auberge', 'resonance', 'aquareve', 'kaleidoscope',
  'maladroits', 'herbier', 'graveur', 'sirop', 'sable', 'lave', 'artifice', 'laboratoire',
  'feu', 'eau', 'ferrofluide', 'cymatique', 'lois', 'chaos', 'cultures', 'fracas', 'lutherie', 'cherche', 'essai-boutique', 'essai-abysses', 'essai-fourmiliere'];
const fautes = [], avis = [];

/* largeur et hauteur d'un WebP, lues dans son en-tête */
export function dimensions(b) {
  const bloc = b.toString('latin1', 12, 16);
  if (bloc === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (bloc === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (bloc === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  throw new Error('WebP illisible');
}
/* la même clé pour le même texte : la mémoire du joueur survit à un reclassement des devinettes */
const cle = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const trouverImage = (nom) => { for (const d of ['../attente/images', 'images']) { const f = d + '/' + nom; if (fs.existsSync(chemin(f))) return f; } return null; };

function lireTableaux() {
  const lus = new Map();
  for (const dossier of ESSAIS ? ['tableaux', 'essais'] : ['tableaux']) {
    if (!fs.existsSync(chemin(dossier))) continue;
    for (const f of fs.readdirSync(chemin(dossier)).filter((x) => x.endsWith('.json')).sort()) {
      let j; try { j = JSON.parse(lire(dossier + '/' + f)); } catch (e) { fautes.push(dossier + '/' + f + ' : JSON illisible (' + e.message + ')'); continue; }
      const id = String(j.id || f.replace(/\.json$/, ''));
      if (lus.has(id)) { if (dossier === 'tableaux') avis.push('identifiant en double : ' + id); continue; }
      const nomImage = path.basename(String(j.image || 'at-' + id + '.webp')).replace(/(\.webp)?$/, '.webp');
      const img = trouverImage(nomImage);
      if (!img) { avis.push(dossier + '/' + f + ' : image ' + nomImage + ' pas encore là, tableau laissé de côté'); continue; }
      const devinettes = [];
      for (const [k, d] of (Array.isArray(j.devinettes) ? j.devinettes : []).entries()) {
        const ou = id + ' n° ' + (k + 1);
        if (!d || typeof d.texte !== 'string' || !d.texte.trim()) { fautes.push(ou + ' : texte absent'); continue; }
        if (!Array.isArray(d.forme) || d.forme.length < 3 || d.forme.some((p) => !Array.isArray(p) || p.length !== 2 || p.some((v) => typeof v !== 'number' || !(v >= -0.001 && v <= 1.001)))) { fautes.push(ou + ' : forme invalide (au moins trois points entre 0 et 1)'); continue; }
        if (d.geste && !GESTES.includes(d.geste)) avis.push(ou + ' : geste inconnu « ' + d.geste + ' », remplacé par « saute »');
        const c = cle(d.texte.trim());
        if (devinettes.some((x) => x.cle === c)) { fautes.push(ou + ' : devinette répétée'); continue; }
        devinettes.push({ cle: c, texte: d.texte.trim(), indice: String(d.indice || '').trim(), forme: d.forme.map(([x, y]) => [+Math.min(1, Math.max(0, x)).toFixed(4), +Math.min(1, Math.max(0, y)).toFixed(4)]), geste: GESTES.includes(d.geste) ? d.geste : 'saute' });
      }
      if (!devinettes.length) { avis.push(dossier + '/' + f + ' : aucune devinette, tableau laissé de côté'); continue; }
      const [l, h] = dimensions(fs.readFileSync(chemin(img)));
      lus.set(id, { id, nom: String(j.nom || id), img, l, h, o: l > 2500 ? Math.round(l / 2) : l, // au-delà de 2500 px, l'image a été agrandie deux fois
 grand: !!j.grand || /^gt-/.test(id) || /^gt-/.test(nomImage), devinettes });
    }
  }
  const rang = (t) => { const i = ORDRE.indexOf(t.id.replace(/^at-/, '')); return i < 0 ? ORDRE.length : i; };
  return [...lus.values()].sort((a, b) => a.grand - b.grand || rang(a) - rang(b) || a.id.localeCompare(b.id));
}

/* redimensionne en lot (python3 + PIL) ; rien si la copie est plus récente que sa source */
function reduire(paires, cote, qualite) {
  const aFaire = paires.filter(([a, b]) => !fs.existsSync(chemin(b)) || fs.statSync(chemin(b)).mtimeMs < fs.statSync(chemin(a)).mtimeMs).map(([a, b]) => [chemin(a), chemin(b)]);
  if (!aFaire.length) return;
  try {
    execFileSync('python3', ['-I', '-c', 'import sys,json\nfrom PIL import Image\nfor a,b in json.load(sys.stdin):\n    im=Image.open(a).convert("RGB"); im.thumbnail((int(sys.argv[1]),)*2,Image.LANCZOS); im.save(b,"WEBP",quality=int(sys.argv[2]),method=5)\n', String(cote), String(qualite)], { input: JSON.stringify(aFaire) });
  } catch (e) { avis.push('vignettes non fabriquées (python3 + PIL) : les images entières serviront'); }
}
function vignettes(tableaux) {
  fs.mkdirSync(chemin('images'), { recursive: true });
  const grandes = [];
  for (const t of tableaux) {
    const petit = t.img.replace('../attente/images/', '../attente/images/petit/');
    if (petit !== t.img && fs.existsSync(chemin(petit))) t.vig = petit;
    else { t.vig = 'images/vig-' + t.id + '.webp'; grandes.push([t.img, t.vig]); }
    t.mini = 'images/mini-' + t.id + '.webp';
  }
  reduire(grandes, 836, 74);
  /* les timbres du sommaire : seize par page, ils doivent apparaître sans attendre */
  reduire(tableaux.filter((t) => !t.grand).map((t) => [t.img, t.mini]), 256, 72);
  for (const t of tableaux) { if (!fs.existsSync(chemin(t.vig))) t.vig = t.img; if (!fs.existsSync(chemin(t.mini))) delete t.mini; }
}

function assembler() {
  const tableaux = lireTableaux();
  vignettes(tableaux);
  /* seulement les vignettes des tableaux du jour */
  if (!ESSAIS) for (const f of fs.readdirSync(chemin('images'))) if (/^(vig|mini)-.*\.webp$/.test(f) && !tableaux.some((t) => t.vig === 'images/' + f || t.mini === 'images/' + f)) fs.rmSync(chemin('images/' + f));
  const donnees = '/* Fabriqué par construire.mjs d\'après tableaux/*.json : ne pas modifier à la main. */\nwindow.CT_DONNEES = ' + JSON.stringify({ tableaux }) + ';\n';
  fs.writeFileSync(chemin('ct-donnees.js'), donnees);

  const scripts = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/cherche.js', '../manette/manette.js', 'ct-noyau.js', 'ct-camera.js', 'ct-donnees.js', '../son/moteur-son.js', 'ct-son.js', 'ct-tableau.js', 'ct-livre.js', 'ct-demarrage.js'];
  const feuilles = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'ct.css'];
  const apres = ['ct-menu.js']; /* les menus communs viennent après la mise en route */
  const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
  const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(\s*["']http|\bimport\s*\(|navigator\.sendBeacon/;
  for (const f of [...scripts, ...apres, ...feuilles]) {
    const s = lire(f);
    if (f.endsWith('.js')) { try { new Script(s, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
    const m = s.match(INTERDITS); if (m) fautes.push(f + ' : mot interdit « ' + m[0] + ' »');
    const r = s.match(RESEAU); if (r) fautes.push(f + ' : référence réseau « ' + r[0] + ' »');
  }
  for (const f of ['NOTES.md', 'LICENCES.txt']) if (fs.existsSync(chemin(f))) { const m = lire(f).match(INTERDITS); if (m) fautes.push(f + ' : mot interdit « ' + m[0] + ' »'); }
  for (const a of avis) console.warn('  ! ' + a);
  if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

  const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#160d08">\n<title>Cherche et trouve</title>\n';
  const corps = '<main id="livre" hidden></main>\n<section id="tableau" hidden></section>\n<div class="couche-portrait">Couche l’écran : le livre ne s’ouvre qu’à l’italienne.</div>\n';
  const lancer = '<script>\'use strict\'; CT.demarrer();</script>\n', clore = '</body>\n</html>\n';
  fs.writeFileSync(chemin('index.html'), tete + feuilles.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n</head>\n<body>\n' + corps + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + lancer + apres.map((f) => `<script src="${f}"></script>\n`).join('') + clore);

  /* le fichier unique : polices et vignettes incorporées, chaque grande image rangée dans un bloc de texte lu seulement à l'ouverture de son tableau */
  const b64 = (f) => fs.readFileSync(chemin(f)).toString('base64');
  let reduites = 0;
  const alleger = (f) => { // dans le fichier unique, les images agrandies sont ramenées à 1672 px (sinon il dépasse 60 Mo)
    if (dimensions(fs.readFileSync(chemin(f)))[0] <= 1920) return b64(f);
    const tmp = path.join(os.tmpdir(), 'ct-allege-' + path.basename(f));
    try { execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB"); im.thumbnail((1672,1672),Image.LANCZOS); im.save(sys.argv[2],"WEBP",quality=70,method=4)\n', chemin(f), tmp]); const r = fs.readFileSync(tmp).toString('base64'); fs.rmSync(tmp); reduites++; return r; } catch (e) { return b64(f); }
  };
  const blocs = tableaux.map((t, i) => `<script type="text/plain" id="ct-img-${i}">${alleger(t.img)}</script>`).join('\n');
  const autonomes = tableaux.map((t, i) => Object.assign({}, t, { img: 'bloc:ct-img-' + i, vig: 'data:image/webp;base64,' + b64(t.vig) }, t.mini ? { mini: 'data:image/webp;base64,' + b64(t.mini) } : {}));
  const css = feuilles.map((f) => lire(f).replace(/url\(\s*["']?(?!data:)([^"')]+)["']?\s*\)/g, (tout, u) => { const c = path.join(ICI, path.dirname(f), u); return fs.existsSync(c) ? 'url(data:font/woff2;base64,' + fs.readFileSync(c).toString('base64') + ')' : tout; })).join('\n');
  const js = scripts.map((f) => '<script>\n' + (f === 'ct-donnees.js' ? 'window.CT_DONNEES = ' + JSON.stringify({ tableaux: autonomes }) + ';' : lire(f)).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
  fs.writeFileSync(chemin('cherche-autonome.html'), tete + '<style>\n' + css + '\n</style>\n</head>\n<body>\n' + corps + blocs + '\n' + js + '\n' + lancer + apres.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>\n').join('') + clore);

  const poids = (f) => fs.statSync(chemin(f)).size;
  const d = tableaux.reduce((n, t) => n + t.devinettes.length, 0);
  console.log(`${tableaux.filter((t) => !t.grand).length} tableaux, ${tableaux.filter((t) => t.grand).length} grands, ${d} devinettes`);
  console.log(`index.html : ${scripts.length} scripts, ct-donnees.js ${(poids('ct-donnees.js') / 1024).toFixed(0)} Ko (${(gzipSync(donnees).length / 1024).toFixed(0)} compressés), vignettes ${(tableaux.reduce((n, t) => n + poids(t.vig), 0) / 1024).toFixed(0)} Ko, timbres ${(tableaux.reduce((n, t) => n + (t.mini ? poids(t.mini) : 0), 0) / 1024).toFixed(0)} Ko`);
  console.log(`cherche-autonome.html : ${(poids('cherche-autonome.html') / 1048576).toFixed(1)} Mo${reduites ? ' (' + reduites + ' images ramenées à 1672 px)' : ''}`);
  /* le même écran d'attente que les autres fichiers autonomes (brique attente), s'il est là */
  if (fs.existsSync(chemin('../attente/autonomes.mjs'))) {
    try { process.stdout.write(execFileSync('node', [chemin('../attente/autonomes.mjs'), 'cherche'])); } catch (e) { console.warn('  ! écran d\'attente non posé sur le fichier unique : ' + String(e.message).split('\n')[0]); }
  }
}
assembler();
