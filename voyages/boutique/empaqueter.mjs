/* Voyages · boutique — empaquette les scènes JSON en un seul script classique (donnees.js), lisible en file:// et dans la WebView
   (fetch et XHR ne marchent pas sur des fichiers locaux). Usage : node voyages/boutique/empaqueter.mjs
   Lit scenes/monde.json (départ), scenes/modules.json (catalogue) et tous les scenes/lieu-*.json. */
import fs from 'node:fs';
import path from 'node:path';
const ici = path.dirname(new URL(import.meta.url).pathname), dir = path.join(ici, 'scenes');
const lire = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const monde = lire('monde.json'), modules = lire('modules.json');
const lieux = fs.readdirSync(dir).filter((f) => /^lieu-.*\.json$/.test(f)).sort().map(lire);
// vérifications : chaque lien mène quelque part, chaque objet de module existe au catalogue
const ids = new Set(lieux.map((l) => l.id)), mods = new Set(modules.map((m) => m.id)), erreurs = [];
if (!ids.has(monde.depart)) erreurs.push('départ inconnu : ' + monde.depart);
for (const l of lieux) {
  const calques = new Set((l.calques || []).map((c) => c.id).filter(Boolean)), recoins = new Set((l.recoins || []).map((r) => r.id));
  for (const p of l.points || []) {
    const a = p.action || {};
    if (a.type === 'lieu' && !ids.has(a.vers)) erreurs.push(`${l.id}/${p.id} : lieu inconnu ${a.vers}`);
    if (a.type === 'module' && !mods.has(a.module)) erreurs.push(`${l.id}/${p.id} : module inconnu ${a.module}`);
    if (a.type === 'recoin' && !recoins.has(a.vers)) erreurs.push(`${l.id}/${p.id} : recoin inconnu ${a.vers}`);
    if (p.dans && p.dans !== '*' && !recoins.has(p.dans)) erreurs.push(`${l.id}/${p.id} : « dans » inconnu ${p.dans}`);
    const r = p.reaction || {};
    for (const c of [].concat(r.joue || [], r.montre || [], r.cache || [], r.bascule || [])) if (!calques.has(c)) erreurs.push(`${l.id}/${p.id} : calque inconnu ${c}`);
  }
}
if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
// la conception (SCENES.json, format boutique-scenes/1) est lue telle quelle par le moteur ; les scènes provisoires restent atteignables par ?provisoire
let conception = '';
const fScenes = path.join(dir, 'SCENES.json');
if (fs.existsSync(fScenes)) {
  const S = JSON.parse(fs.readFileSync(fScenes, 'utf8')), lids = new Set(S.lieux.map((l) => l.id)), err2 = [];
  if (!lids.has(S.depart)) err2.push('SCENES : départ inconnu ' + S.depart);
  const cats = new Set(Object.keys(S.modules || {}));
  for (const l of S.lieux) { const rec = new Set((l.recoins || []).map((r) => r.id)); const tous = [...(l.points || []), ...(l.recoins || []).flatMap((r) => r.points || [])];
    for (const p of tous) { if ((p.type === 'lien' || p.type === 'secret') && !lids.has(p.cible)) err2.push(`${l.id}/${p.id} : lieu inconnu ${p.cible}`); if (p.type === 'recoin' && !rec.has(p.cible)) err2.push(`${l.id}/${p.id} : recoin inconnu ${p.cible}`); if (['module', 'porte', 'futur'].includes(p.type) && !cats.has(p.module)) err2.push(`${l.id}/${p.id} : module inconnu ${p.module}`); } }
  if (err2.length) { console.error(err2.join('\n')); process.exit(1); }
  conception = 'window.BT_SCENES = ' + JSON.stringify(S) + ';\n';
  console.log(`SCENES.json : ${S.lieux.length} lieux, ${S.lieux.reduce((n, l) => n + (l.recoins || []).length, 0)} recoins, ${Object.keys(S.modules).length} modules`);
}
// l'inventaire des images (dimensions, alpha, cadrage) : le moteur en tire le mode de fusion, les proportions et la mémoire décodée
// les notes manuscrites (une par module ; une entrée `ouvre` réveille un module endormi par les seules données)
let notes = '';
const fNotes = path.join(dir, 'notes.json');
if (fs.existsSync(fNotes)) {
  const N = JSON.parse(fs.readFileSync(fNotes, 'utf8')); delete N.doc;
  const ids = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'SCENES.json'), 'utf8')).modules));
  for (const k of Object.keys(N)) if (!ids.has(k)) { console.error('notes.json : clé inconnue ' + k); process.exit(1); }
  for (const k of ids) if (!N[k] || !N[k].texte) console.warn('  ! pas de note pour ' + k);
  notes = 'window.BT_NOTES = ' + JSON.stringify(N) + ';\n';
}
let inventaire = '';
const fInv = path.join(ici, 'images', 'INVENTAIRE.json');
if (fs.existsSync(fInv)) {
  const I = JSON.parse(fs.readFileSync(fInv, 'utf8')), compact = {};
  for (const [k, v] of Object.entries(I)) compact[k] = [v.largeur, v.hauteur, v.alpha ? 1 : 0, v.cadrage];
  inventaire = 'window.BT_INVENTAIRE = ' + JSON.stringify(compact) + ';\n';
}
const texte = '/* Produit par empaqueter.mjs depuis scenes/*.json — ne pas modifier à la main. */\n' + conception + notes + inventaire + 'window.BT_DONNEES = ' + JSON.stringify({ depart: monde.depart, lieux, modules }) + ';\n';
fs.writeFileSync(path.join(ici, 'donnees.js'), texte);
console.log(`donnees.js : ${lieux.length} lieux, ${lieux.reduce((n, l) => n + (l.points || []).length, 0)} objets, ${modules.length} modules au catalogue (${modules.filter((m) => m.futur).length} endormis), ${(texte.length / 1024).toFixed(1)} Ko`);
