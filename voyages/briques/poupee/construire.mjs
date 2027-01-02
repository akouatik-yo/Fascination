// La page autonome de la maison de poupée : scripts et images en clair (aucune requête réseau).
// Usage : node construire.mjs <sortie.html> [--images dossier] [--hall dossier de la scène du hall] [--seuil image] [--avatar '{"tete":"t-renard"}']
//   --images : les rendus finis (po_droste.py, po_pieces.py, po_finir.py) et plan.json ; par défaut ./images
//   --seuil  : l'image de la salle vue de l'entrée (provisoire, tant que la pièce n'a pas son panorama) ; sans elle, on est directement devant la maison.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const seuil = opt('--seuil'), dossier = resolve(opt('--images') || join(ICI, 'images')), avatar = opt('--avatar');
const sortie = resolve(args[0] || join(ICI, 'poupee-autonome.html'));
const uri = (f, m) => `data:${m || (/\.png$/.test(f) ? 'image/png' : /\.webp$/.test(f) ? 'image/webp' : 'image/jpeg')};base64,${readFileSync(f).toString('base64')}`;
const trois = (n) => { const f = join(dossier, n + '.webp'); if (!existsSync(f)) return null; const o = { img: uri(f) }; for (const [k, s] of [['parts', '-parts.webp'], ['loin', '-loin.png']]) if (existsSync(join(dossier, n + s))) o[k] = uri(join(dossier, n + s)); return o; };
const plan = JSON.parse(readFileSync(join(dossier, 'plan.json'), 'utf8')), images = { plan, calques: {}, pieces: {} };
for (const n of ['a0', 'a1', 'a2', 'maison', 'n-hall']) { const o = trois(n); if (o) images.calques[n] = o; else console.log('calque absent :', n); }
for (const n of ['cuisine', 'bains', 'chambre', 'horloge', 'observatoire', 'galerie', 'dos']) { const o = trois(n), j = join(dossier, n + '.json'); if (o && existsSync(j)) images.pieces[n] = Object.assign(o, JSON.parse(readFileSync(j, 'utf8'))); else console.log('petite pièce absente :', n); }
const VUES = { salon: ['salon', 'tapis'], bibliotheque: ['bibliotheque', 'entree'], cathedrale: ['cathedrale', 'nef'], verriere: ['verriere', 'verrerie'] }, vues = {};
for (const [id, [scene, vue]] of Object.entries(VUES)) {
  const d = join(ICI, '../manoir/scenes', scene), f = join(d, vue + '.webp');
  if (!existsSync(f) || !existsSync(join(d, vue + '-loin.webp'))) { console.log(`${id} : pas de rendu (${vue})`); continue; }
  const v = JSON.parse(readFileSync(join(d, 'lieux.json'), 'utf8')).vues.find((x) => x.id === vue);
  vues[id] = { champ: v.champ || 47, pano: uri(f), loin: uri(join(d, vue + '-loin.webp')) };
}
const js = (f) => `<script>\n${readFileSync(join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`;
const fond = seuil && existsSync(seuil) ? uri(seuil) : '';
const page = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>La maison de poupée</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#05040c}#hote,#seuil{position:fixed;inset:0;user-select:none;-webkit-user-select:none;touch-action:none}
#seuil{background:#05040c center/cover no-repeat;transform-origin:50% 44%;transition:transform 1.3s cubic-bezier(.5,0,.3,1),opacity .6s .8s;z-index:5}#seuil.pres{transform:scale(2.5);opacity:0;pointer-events:none}
#seuil button{position:absolute;left:36%;top:26%;width:32%;height:40%;background:none;border:0;cursor:pointer;border-radius:40%;animation:appel 3s ease-in-out infinite}
@keyframes appel{50%{box-shadow:0 0 60px 8px rgba(255,200,100,.28)}}</style></head><body>
<div id="hote"></div>${fond ? `<div id="seuil" style="background-image:url(${fond})"><button type="button" aria-label="Regarder dans la maison de poupée"></button></div>` : ''}
${['../refuge/vendor/three.min.js', '../jouer/jx-jouer.js', '../jouer/jx-son.js', '../inclinaison/inclinaison.js', 'po-noyau.js', 'po-modele.js', 'po-jeu.js'].map(js).join('\n')}
<script>
PO.hote.images = ${JSON.stringify(images)};
PO.hote.vues = ${JSON.stringify(vues)};
PO.hote.avatar = ${avatar || 'null'};
(() => {
  const h = document.getElementById('hote'), s = document.getElementById('seuil');
  const entrer = () => JX.ouvrir('poupee', h).then(() => PO.essai.g().pret).then(() => { window.PRET = true; });
  PO.hote.surSortie = () => { JX.fermer(); window.PRET = false; if (s) s.classList.remove('pres'); else entrer(); };
  if (s) s.querySelector('button').addEventListener('click', () => { JX.son.eveiller(); s.classList.add('pres'); entrer(); });
  else entrer();
})();
</script></body></html>
`;
writeFileSync(sortie, page);
console.log(`${sortie} : ${(page.length / 1048576).toFixed(1)} Mo ; pièces rendues : ${Object.keys(images.pieces).join(', ')} ; vraies : ${Object.keys(vues).join(', ')}`);
