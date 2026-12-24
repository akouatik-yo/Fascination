/* Voyages · attente : pose l'écran d'attente dans les fichiers autonomes (à relancer après un construire.mjs ; sans effet double).
     node voyages/briques/attente/autonomes.mjs [module …]     sans nom : tous les modules qui ont un fichier autonome
     node voyages/briques/attente/autonomes.mjs --retirer [module …]
   Les images sont incorporées : l'ébauche 836 px et un décor 1672 px recalculé ici (python3 + Pillow), pas le x2. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ICI, fiche, inserer, retirer, choix } from './inserer.mjs';

const BRIQ = path.dirname(ICI), args = process.argv.slice(2), oter = args.includes('--retirer');
const scenes = path.join(BRIQ, '..', 'boutique', 'scenes'), json = (f) => { try { return JSON.parse(fs.readFileSync(path.join(scenes, f), 'utf8')); } catch (e) { return null; } };
/* sans nom : les modules que la boutique ouvre (ceux qui sont encore en chantier gardent leur fichier tel quel) */
const vivants = [...new Set([...(json('modules.json') || []).filter((m) => !m.futur).map((m) => m.chemin), ...Object.values(json('notes.json') || {}).filter((n) => n && n.ouvre).map((n) => String(n.ouvre).split('#')[0])])];
const noms = args.filter((a) => !a.startsWith('--'));
const PY = 'import sys,io\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB").resize((1672,941),Image.LANCZOS)\nb=io.BytesIO();im.save(b,"WEBP",quality=68,method=5);sys.stdout.buffer.write(b.getvalue())';
/* un module dont le fichier autonome porte un autre nom que <nom>-autonome.html */
const AUTREMENT = { lutherie: 'orchestre-impossible.html' };
const cache = new Map();
const uri = (rel) => {
  if (!cache.has(rel)) {
    const f = path.join(ICI, rel);
    const b = /^images\/at-/.test(rel) ? execFileSync('python3', ['-I', '-c', PY, f], { maxBuffer: 1 << 26 }) : fs.readFileSync(f);
    cache.set(rel, 'data:image/webp;base64,' + b.toString('base64'));
  }
  return cache.get(rel);
};
const code = fs.readFileSync(path.join(ICI, 'attente.js'), 'utf8');
for (const m of noms.length ? noms : vivants) {
  const d = path.join(BRIQ, m); if (!fs.existsSync(d)) continue;
  for (const n of fs.readdirSync(d).filter((x) => x === AUTREMENT[m] || (/-autonome\.html$/.test(x) && !/banc|demo|essai/.test(x)))) {
    const f = path.join(d, n), avant = fs.readFileSync(f, 'utf8');
    if (!oter && !choix(m)) continue;
    const apres = oter ? retirer(avant) : inserer(avant, fiche(m, uri), { code });
    if (apres !== avant) fs.writeFileSync(f, apres);
    console.log(`${m}/${n} : ${(avant.length / 1024).toFixed(0)} → ${(apres.length / 1024).toFixed(0)} Ko`);
  }
}
