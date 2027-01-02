/* La maquette du domaine en une seule page, sans réseau ni fichier à côté (pour l'ouvrir telle quelle sur une tablette) :
     node voyages/briques/domaine/construire.mjs <sortie.html>
   Dedans : three.js, les lieux, les vignettes des modules en données, l'accueil, le plan, le carnet. Ni scène finie, ni module. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

const ICI = path.dirname(new URL(import.meta.url).pathname), VOY = path.resolve(ICI, '..', '..');
const sortie = process.argv[2];
if (!sortie) { console.error('usage : node construire.mjs <sortie.html>'); process.exit(1); }
const lire = (f) => fs.readFileSync(path.resolve(ICI, f), 'utf8');
const code = (t) => `<script>\n${t.replace(/<\/script/gi, '<\\/script')}\n</script>`;

/* les vignettes de toutes les scènes (on peut en poser une n'importe où), réduites si Python et sa bibliothèque d'images sont là */
const SC = {}; vm.runInNewContext(lire('dm-scenes.js'), { window: SC });
const voulues = Object.entries(SC.DM.SCENES).flatMap(([id, l]) => l.map(([sc]) => id + '/' + sc)).filter((k) => fs.existsSync(path.join(VOY, 'briques', 'menu', 'vignettes', k + '.webp')));
const reduit = spawnSync('python3', ['-I', '-c', `import sys,io,json,base64
from PIL import Image
r={}
for k in sys.argv[2:]:
    b=io.BytesIO(); Image.open(sys.argv[1]+'/'+k+'.webp').convert('RGB').resize((288,180),Image.LANCZOS).save(b,'WEBP',quality=62,method=6); r[k]=base64.b64encode(b.getvalue()).decode()
print(json.dumps(r))`, path.join(VOY, 'briques', 'menu', 'vignettes'), ...voulues], { encoding: 'utf8', maxBuffer: 1 << 28 });
const petites = reduit.status === 0 ? JSON.parse(reduit.stdout) : null;
if (!petites) console.warn('  ! vignettes non réduites (Python ou PIL absent)');
const vignettes = {};
for (const k of voulues) vignettes[k] = 'data:image/webp;base64,' + (petites ? petites[k] : fs.readFileSync(path.join(VOY, 'briques', 'menu', 'vignettes', k + '.webp')).toString('base64'));

const page = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Maquette du manoir</title>
<link rel="icon" href="data:,">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#8e9bc0}
${lire('domaine.css')}
${lire('../remarques/remarques.css')}
</style>
</head>
<body>
<div id="domaine"></div>
<noscript>Cette maquette a besoin de JavaScript.</noscript>
${code(lire('../refuge/vendor/three.min.js'))}
${code(lire('dm-volumes.js'))}
${code(lire('dm-scenes.js'))}
${code(lire('dm-entrees.js'))}
${code(lire('dm-ile.js'))}
${code(lire('dm-pieces.js'))}
${code(lire('../../manoir/plans.js'))}
${code('window.DM_SCENES = [];\nwindow.DM.vignettes = ' + JSON.stringify(vignettes) + ';')}
${code(lire('dm-noyau.js'))}
${code(lire('dm-plan.js'))}
${code(lire('dm-portes.js'))}
${code(lire('dm-architecte.js'))}
${code(lire('dm-accueil.js'))}
${code(lire('../remarques/remarques.js'))}
${code(lire('dm-remarques.js'))}
${code(`(function () {
  const accueil = () => DM.accueil.montrer({ surListe: () => DM.annoncer('Dans l’application, la liste des modules s’ouvrira ici.') });
  window.voyagesRetour = () => { if (window.REMARQUES.retour() || DM.retour()) return true; if (!DM.accueil.visible()) { accueil(); return true; } return false; };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') window.voyagesRetour(); });
  DM.sansMemoire = true;
  DM.remarques.installer(${JSON.stringify('maquette du ' + new Date().toISOString().slice(0, 16).replace('T', ' '))});
  try {
    DM.ouvrir(document.getElementById('domaine'), { lieu: 'jetee', surMenu: accueil, surModule: (id, scene, m) => DM.annoncer('Dans l’application : « ' + DM.titre(m) + ' », ici même.') }).then(accueil).then(() => { window.DM_PRET = true; });
  } catch (e) { document.getElementById('domaine').textContent = 'Cet appareil ne sait pas dessiner la maquette.'; console.error(e); }
})();`)}
</body>
</html>
`;
fs.writeFileSync(sortie, page);
console.log(`· ${sortie} : ${(page.length / 1048576).toFixed(2)} Mo, ${Object.keys(vignettes).length} vignettes`);
