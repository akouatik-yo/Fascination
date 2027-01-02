/* Voyages — assemble le dossier d'application voyages/app/www/ (ignoré par git) : la boutique et les modules qu'elle ouvre,
   sans rien qui ne serve pas et sans doublon.
     node voyages/outils/app/assembler-app.mjs            assemble et rapporte les tailles avant/après
     node voyages/outils/app/assembler-app.mjs --exclus   liste en plus tout ce qui n'est pas retenu, par module
     VOYAGES_JOURNAL=1 node …                             ajoute le journal d'essai et les essais automatiques (briques/journal) à la boutique et aux modules ;
                                                          sans cette variable, rien n'est ajouté
     VOYAGES_SANS_ATTENTE=1 node …                        sans l'écran d'attente (briques/attente), pour comparer
     VOYAGES_ASSEMBLER_OUT=/dossier node …                assemble ailleurs que dans voyages/app/www (essais ; le dossier est vidé)
     VOYAGES_SCENES_MANOIR=/dossier node …                scènes finies du manoir (un sous-dossier par scène : hall/, hall-reve/, salon/…) ;
                                                          sans elle : briques/manoir/scenes s'il existe. Sans scène, le domaine montre ses volumes
   Méthode (par accessibilité, pas par liste noire) : on part de boutique/index.html et, pour chaque module vivant du catalogue
   (scenes/modules.json), de briques/<module>/index.html. Un fichier n'est copié que si une page le charge (script, feuille de style,
   image, police, y compris dans une feuille de style) ou si la liste GARDER ci-dessous le demande (chargement à la demande depuis un script).
   Les pages autonomes, bancs d'essai, captures de référence, notes, scripts de construction et images sources ne sont donc jamais copiés.
   Les fichiers identiques d'un module à l'autre (bibliothèques partagées : three.min.js, Astronomy Engine, carte de la Lune…)
   sont stockés une seule fois dans modules/_communs/ et les pages sont réécrites pour les y chercher. Les briques communes
   (son/, regie/, pilotage/, trouee/, inclinaison/) sont déjà partagées : copiées une fois, seulement les fichiers utilisés.
   Les licences des bibliothèques sont regroupées dans licences/ (une seule copie de chaque texte identique). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(ICI, '..', '..', '..');
const VOY = path.join(ROOT, 'voyages');
const BOUT = path.join(VOY, 'boutique'), BRIQ = path.join(VOY, 'briques'), OUT = process.env.VOYAGES_ASSEMBLER_OUT ? path.resolve(process.env.VOYAGES_ASSEMBLER_OUT) : path.join(VOY, 'app', 'www');
const LISTER = process.argv.includes('--exclus');
/* chargements à la demande que l'analyse des pages ne voit pas (script qui crée un <script src> ou un fetch) : aucun pour l'instant.
   Format : 'module/fichier'. Aquarêve charge aq-sources.js (sa propre page assemblée, 2,3 Mo) seulement pour « enregistrer une copie
   autonome de l'atelier » : volontairement NON gardé, c'est un doublon de tout le module (sans effet ailleurs, la fonction rend null). */
const GARDER = [];
const imagesDemandees = [];

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const octets = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' Mo' : (n / 1024).toFixed(0) + ' Ko');
const dossierTaille = (d) => { let n = 0; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); n += e.isDirectory() ? dossierTaille(p) : fs.statSync(p).size; } return n; };
const liste = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? liste(path.join(d, e.name), path.join(rel, e.name)) : [path.join(rel, e.name)]));
/* décors des écrans d'attente, relus à la demande par « Cherche et trouve » : en grand, seulement ceux de ses tableaux (les portes ont remplacé les autres) */
{ const c = path.join(BRIQ, 'cherche'), citees = new Set(fs.existsSync(c) ? liste(c).filter((f) => f.endsWith('.js')).flatMap((f) => fs.readFileSync(path.join(c, f), 'utf8').match(/\bat-[\w-]+/g) || []) : []); const d = path.join(BRIQ, 'attente', 'images'); if (fs.existsSync(d)) for (const f of liste(d)) if (/^petit[\/\\]at-[\w-]+\.webp$/.test(f) || (/^at-[\w-]+\.webp$/.test(f) && citees.has(f.slice(0, -5)))) GARDER.push(path.join('attente', 'images', f)); }
const ext = (url) => !/^(https?:|data:|blob:|about:|mailto:|#|javascript:)/i.test(url) && url.trim() !== '';
const sansRequete = (u) => decodeURIComponent(u.split('#')[0].split('?')[0]);

/* références d'une page : attributs src/href et url() des feuilles de style (récursif) */
function references(fichier) {
  const t = fs.readFileSync(fichier, 'utf8'), refs = [];
  if (/\.html?$/i.test(fichier)) {
    const sans = t.replace(/<!--[\s\S]*?-->/g, ''); // les commentaires et les licences citées ne chargent rien
    for (const m of sans.matchAll(/<(?:script|img|source|video|audio)\b[^>]*?\ssrc\s*=\s*(["'])(.*?)\1/gi)) refs.push(m[2]);
    for (const m of sans.matchAll(/<link\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gi)) if (!/rel\s*=\s*["'](?:alternate|canonical)/i.test(m[0])) refs.push(m[2]);
  } else if (/\.css$/i.test(fichier)) {
    for (const m of t.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)) refs.push(m[2]);
    for (const m of t.matchAll(/@import\s+(["'])(.*?)\1/g)) refs.push(m[2]);
  }
  return refs.filter(ext);
}
// ferme l'ensemble par les feuilles de style (polices, images de fond)
function fermer(depart) {
  const vus = new Map(), pile = [depart];
  while (pile.length) {
    const f = pile.pop(); if (vus.has(f)) continue;
    const refs = (fs.existsSync(f) && /\.(html?|css)$/i.test(f)) ? references(f) : [];
    vus.set(f, refs.map((r) => ({ valeur: r, cible: path.resolve(path.dirname(f), sansRequete(r)) })));
    for (const r of vus.get(f)) { if (fs.existsSync(r.cible) && fs.statSync(r.cible).isFile()) pile.push(r.cible); else console.warn(`  ! ${path.relative(VOY, f)} cite ${r.valeur}, introuvable`); }
  }
  return vus;
}

console.log('· scènes empaquetées');
execFileSync('node', [path.join(BOUT, 'empaqueter.mjs')], { stdio: 'inherit' });
const modules = JSON.parse(fs.readFileSync(path.join(BOUT, 'scenes', 'modules.json'), 'utf8'));
const vivants = [...new Set(modules.filter((m) => !m.futur).map((m) => m.chemin))];
// un module endormi réveillé par les données (scenes/notes.json, champ `ouvre`) fait partie de l'application
try { const N = JSON.parse(fs.readFileSync(path.join(BOUT, 'scenes', 'notes.json'), 'utf8')); for (const n of Object.values(N)) if (n && n.ouvre) { const d = String(n.ouvre).split('#')[0]; if (fs.existsSync(path.join(BRIQ, d, 'index.html'))) { if (!vivants.includes(d)) vivants.push(d); } else console.warn(`  ! notes.json : ${n.ouvre} n'existe pas dans briques/ (le module restera endormi dans l'application)`); } } catch (e) { /* pas de notes */ }
for (const m of vivants) if (!fs.existsSync(path.join(BRIQ, m, 'index.html'))) { console.error('✗ module sans index.html : ' + m); process.exit(1); }
/* modules qui chargent leurs images WebP à la demande depuis un script : tout le dossier images/ en .webp. Seulement pour les modules de
   l'application ; le labo (paillasse) prend aussi celles de Microcosmes et de Cultures, dont il charge les moteurs */
const IMAGES_ENTIERES = { microcosmes: ['microcosmes'], cultures: ['cultures', 'microcosmes'], laboratoire: ['laboratoire'], sirop: ['sirop'], paillasse: ['paillasse', 'microcosmes', 'cultures'] };
for (const m of new Set(vivants.flatMap((v) => IMAGES_ENTIERES[v] || []))) {
  const d = path.join(BRIQ, m, 'images');
  if (fs.existsSync(d)) for (const f of liste(d)) if (/\.webp$/i.test(f)) GARDER.push(path.join(m, 'images', f));
}

// ce que les expériences des pièces finies lisent à la demande (briques/domaine/dm-raccord.js), et les images de Microcosmes pour le microscope
for (const f of ['salon-atre.png', 'microscope-vue.json', 'rosace-verre.webp', 'rosace-masque.png']) GARDER.push(path.join('raccord', f));
for (const f of ['lames/fond-eau', 'lames/la-oignon', 'lames/la-neurones', 'vivants/vi-paramecie', 'vivants/vi-volvox', 'vivants/vi-tardigrade', 'vivants/vi-rotifere']) GARDER.push(path.join('microcosmes', 'images', f + '.webp'));

// la salle de jeu (briques/salle) : les images que ses jeux lisent à la demande (celles de la course ne sont pas au dépôt : voir
// escargots/NOTES.md pour les refaire), et la page du petit monde (cabine/index.html, écrite par cabine/construire.mjs)
for (const d of ['escargots/images', 'peche/images', 'poupee/images']) { const s = path.join(BRIQ, d); if (!fs.existsSync(s)) console.warn('  ! salle de jeu : ' + d + ' absent (à refaire avant d’assembler)'); else for (const f of liste(s)) if (/\.(webp|png|json)$/i.test(f)) GARDER.push(path.join(d, f)); }
const CABINE = fs.existsSync(path.join(BRIQ, 'cabine', 'index.html'));

// la vitrine (briques/vitrine) : tout ce qu'elle lit au premier toucher (scripts, style, catalogues, zones, objets, images), pas son banc ni ses programmes
{ const d = path.join(BRIQ, 'vitrine'); if (fs.existsSync(d)) for (const f of liste(d)) if (/\.(js|css|json|glb|webp|jpg|png)$/i.test(f) && !/^blender[\\/]/.test(f)) GARDER.push(path.join('vitrine', f)); }

// les pages à part ouvertes depuis l'île (bt-domaine.js, ouvrirPage) : la page, ce qu'elle charge, et ses données (logis/) si elles sont là
const PAGES = ['arbre'].filter((d) => fs.existsSync(path.join(BRIQ, d, 'index.html')) && fs.existsSync(path.join(BRIQ, d, 'logis')));   // (sans ses données, la page resterait vide : le domaine dit « bientôt »)
for (const d of PAGES) { const don = path.join(BRIQ, d, 'logis'); if (fs.existsSync(don)) for (const f of liste(don)) if (!/\.(glb|blend|exr|png)$/i.test(f)) GARDER.push(path.join(d, 'logis', f)); }

// les images des profils (pièces du portrait, cadres) sont demandées par script
{ const d = path.join(BRIQ, 'profils', 'images'); if (fs.existsSync(d)) for (const f of liste(d)) if (/\.(webp|png|jpe?g|svg|json)$/i.test(f)) GARDER.push(path.join('profils', 'images', f)); }
// les vignettes du plan des menus communs sont demandées par script (briques/menu/mn-plan.js) : celles de tous les modules vivants
for (const m of [...vivants, ...PAGES]) { const d = path.join(BRIQ, 'menu', 'vignettes', m); if (fs.existsSync(d)) for (const f of liste(d)) if (/\.webp$/i.test(f)) GARDER.push(path.join('menu', 'vignettes', m, f)); }
// Astéria charge ses données lourdes (reliefs, cartes fines) après l'ouverture, depuis un script (chargerDonnees)
if (vivants.includes('asteria')) for (const f of fs.readdirSync(path.join(BRIQ, 'asteria'))) if (/^asteria-(globe|roches|geantes|fabrique|confins|missions)-donnees.*\.js$/.test(f)) GARDER.push(path.join('asteria', f));

/* ---- 1. la liste des fichiers retenus ---- */
const retenus = new Map(); // chemin source absolu → chemin dans www
const aSauter = new Set(); // références de pages vers des fichiers déjà redirigés
const refsPages = []; // { html (chemin dans www), source, valeur, cible (source absolue) }
// boutique : ses pages
const boutiquePages = fermer(path.join(BOUT, 'index.html'));
for (const f of boutiquePages.keys()) if (f.startsWith(BOUT + path.sep)) retenus.set(f, path.relative(BOUT, f));
// les images d'interface de la page hôte : registre, notes, sceau (l'ancienne boutique et ses lieux peints ne sont plus emportés)
{ const d = path.join(BOUT, 'images', 'ui'); for (const f of ['tx-noyer', 'tx-papier', 'ui-cadre', 'ui-carnet', 'ui-sceau']) { const s = path.join(d, f + '.webp'); if (fs.existsSync(s)) retenus.set(s, 'images/ui/' + f + '.webp'); else { console.error('✗ image d’interface absente : ' + f); process.exit(1); } } }
// modules
for (const m of vivants) {
  const pages = fermer(path.join(BRIQ, m, 'index.html'));
  for (const f of pages.keys()) {
    if (!f.startsWith(BRIQ + path.sep)) { console.error(`✗ ${m} charge un fichier hors des briques : ${f}`); process.exit(1); }
    retenus.set(f, path.join('modules', path.relative(BRIQ, f)));
  }
  for (const [f, refs] of pages) if (/\.html?$/i.test(f)) for (const r of refs) refsPages.push({ html: path.join('modules', path.relative(BRIQ, f)), valeur: r.valeur, cible: r.cible });
}
for (const d of PAGES) for (const f of fermer(path.join(BRIQ, d, 'index.html')).keys()) retenus.set(f, path.join('modules', path.relative(BRIQ, f)));
if (CABINE) for (const f of fermer(path.join(BRIQ, 'cabine', 'index.html')).keys()) retenus.set(f, path.join('modules', path.relative(BRIQ, f)));
for (const g of GARDER) { const f = path.join(BRIQ, g); if (fs.existsSync(f)) retenus.set(f, path.join('modules', g)); }
/* images chargées à la demande par un script : nom cité en entier hors commentaire, ou nom sans extension quand le script compose
   lui-même un chemin « images/… ». Les images déjà incorporées (data:) ne citent que leur clé : elles ne sont pas reprises. */
{
  const parDossier = new Map();
  for (const f of retenus.keys()) if (f.startsWith(BRIQ + path.sep) && /\.(js|html?)$/i.test(f)) { const d = path.relative(BRIQ, f).split(path.sep)[0]; if (!parDossier.has(d)) parDossier.set(d, []); parDossier.get(d).push(f); }
  const nus = (t) => t.replace(/data:[^"'`)\s]{200,}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  for (const [d, fichiers] of parDossier) {
    const im = path.join(BRIQ, d, 'images'); if (!fs.existsSync(im)) continue;
    const texte = fichiers.map((f) => nus(fs.readFileSync(f, 'utf8'))).join('\n'), compose = /images\/(['"`]\s*\+|\$\{)/.test(texte), ajoutes = [];
    for (const f of liste(im)) {
      const src = path.join(im, f); if (retenus.has(src) || !/\.(webp|png|jpe?g|json)$/i.test(f)) continue;
      const nom = path.basename(f), tige = nom.replace(/\.[^.]+$/, '');
      if (texte.includes(nom) || (compose && new RegExp('[\'"`]' + tige.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"`]').test(texte))) { retenus.set(src, path.join('modules', d, 'images', f)); ajoutes.push(nom); imagesDemandees.push(path.join(d, 'images', f)); }
    }
    if (ajoutes.length) console.log(`  + ${d} : ${ajoutes.length} image(s) chargée(s) à la demande`);
  }
}
// la boutique charge aussi des briques communes (../briques/son/sortie.js)
for (const [f, refs] of boutiquePages) for (const r of refs) if (r.cible.startsWith(BRIQ + path.sep)) {
  retenus.set(r.cible, path.join('modules', path.relative(BRIQ, r.cible)));
  // (sa page sera réécrite plus bas vers modules/ : un fichier mis en commun doit y être suivi)
  if (/\.html?$/i.test(f)) refsPages.push({ html: path.relative(BOUT, f), valeur: r.valeur.split('../briques/').join('modules/'), cible: r.cible });
}
// le domaine dessine son plan d'après les tracés du dossier du manoir, hors des briques
const PLANS_MANOIR = path.join(VOY, 'manoir', 'plans.js');
if ([...boutiquePages.values()].some((refs) => refs.some((r) => r.cible === PLANS_MANOIR))) retenus.set(PLANS_MANOIR, path.join('modules', 'domaine', 'plans.js'));

/* ---- 2. avant : ce que pèsent les sources de ces modules (dossiers entiers, tels qu'ils sont dans briques/) ---- */
const dossiersSources = new Set(vivants);
for (const f of retenus.keys()) if (f.startsWith(BRIQ + path.sep)) dossiersSources.add(path.relative(BRIQ, f).split(path.sep)[0]);
let avant = 0; for (const d of dossiersSources) avant += dossierTaille(path.join(BRIQ, d));
avant += dossierTaille(BOUT) - (fs.existsSync(path.join(BOUT, 'scenes')) ? dossierTaille(path.join(BOUT, 'scenes')) : 0);

/* ---- 3. la copie ---- */
fs.rmSync(OUT, { recursive: true, force: true });
let copies = 0, tailleCopiee = 0;
for (const [src, rel] of retenus) {
  const dst = path.join(OUT, rel); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); copies++; tailleCopiee += fs.statSync(src).size;
}
// la page d'accueil : les modules sont à modules/ dans l'application
{
  const f = path.join(OUT, 'index.html'); let h = fs.readFileSync(f, 'utf8');
  h = h.replace('<meta name="bt-modules" content="../briques/">', '<meta name="bt-modules" content="modules/">').split('../briques/').join('modules/');
  h = h.split('"../manoir/plans.js"').join('"modules/domaine/plans.js"');
  fs.writeFileSync(f, h);
}

let lieuxEssais = ''; // posé en tête de l'accueil avec le journal (le script d'accueil, lui, peut partir tard)
/* ---- les scènes finies du manoir (montrées par le domaine à la place des volumes) : lues par script, jamais mises en commun ---- */
{
  const de = process.env.VOYAGES_SCENES_MANOIR ? path.resolve(process.env.VOYAGES_SCENES_MANOIR) : path.join(BRIQ, 'manoir', 'scenes'), emportees = [];
  let poids = 0;
  const accueil = path.join(OUT, 'index.html'), h = fs.readFileSync(accueil, 'utf8'), balise = '<script src="modules/domaine/dm-noyau.js"></script>';
  if (h.includes(balise)) {
    for (const nom of ['hall', 'salon', 'bibliotheque', 'verriere', 'cathedrale', 'salle-de-jeu'].flatMap((n) => [n, n + '-reve'])) {
      const d = path.join(de, nom); if (!fs.existsSync(path.join(d, 'lieux.json'))) continue;
      /* une vue dont les images manquent (rendu en cours) n'est pas annoncée : sinon toute la scène retomberait sur les volumes */
      const L = JSON.parse(fs.readFileSync(path.join(d, 'lieux.json'), 'utf8')), entiere = (v) => ['', '-parts', '-loin', '-devant'].every((x) => fs.existsSync(path.join(d, v.id + x + '.webp')));
      const vues = L.vues.filter(entiere), manque = L.vues.filter((v) => !entiere(v)).map((v) => v.id);
      if (manque.length) console.warn(`  ! scène ${nom} : vues incomplètes, écartées : ${manque.join(', ')}`);
      if (!vues.length) continue;
      for (const f of liste(d)) { if (/\.glb$/i.test(f)) continue; const vers = path.join(OUT, 'modules', 'manoir', 'scenes', nom, f); fs.mkdirSync(path.dirname(vers), { recursive: true }); if (f === 'lieux.json') fs.writeFileSync(vers, JSON.stringify({ ...L, vues })); else fs.copyFileSync(path.join(d, f), vers); poids += fs.statSync(vers).size; }   // (.glb : sert à construire, pas à montrer)
      emportees.push(nom);
    }
    /* essais : les lieux du manoir et les vues des scènes emportées, pour les deux parcours du manoir */
    if (process.env.VOYAGES_JOURNAL === '1') {
      const L = JSON.parse(fs.readFileSync(path.join(BRIQ, '..', 'manoir', 'lieux.json'), 'utf8')), vues = {};
      for (const nom of emportees) vues[nom] = JSON.parse(fs.readFileSync(path.join(OUT, 'modules', 'manoir', 'scenes', nom, 'lieux.json'), 'utf8')).vues.map((v) => v.id);
      lieuxEssais = `window.VOYAGES_LIEUX=${JSON.stringify({ lieux: L.lieux.map((l) => ({ id: l.id, nom: l.nom, niveau: l.niveau })), vues })};`;
    }
    fs.writeFileSync(accueil, h.replace(balise, `<script>window.DM_SCENES=${JSON.stringify(emportees)}</script>` + balise));
    console.log(`· domaine : ${emportees.length ? 'scènes finies ' + emportees.join(', ') + ' (' + octets(poids) + ')' : 'aucune scène finie (volumes simples partout)'}`);
  }
}

/* ---- 4. licences : un seul exemplaire de chaque texte identique ---- */
const licences = new Map(); // hash → { nom, modules:Set }
let licencesBrutes = 0;
for (const d of dossiersSources) for (const f of fs.readdirSync(path.join(BRIQ, d), { withFileTypes: true })) {
  if (f.isFile() && /^LICENCES?[-.]/i.test(f.name)) {
    const b = fs.readFileSync(path.join(BRIQ, d, f.name)), h = sha(b); licencesBrutes += b.length;
    if (!licences.has(h)) { let nom = f.name; if ([...licences.values()].some((l) => l.nom === nom)) nom = `${d}-${nom}`; licences.set(h, { nom, b, modules: new Set() }); }
    licences.get(h).modules.add(d);
  }
}
// la licence de la police manuscrite de la boutique
for (const f of fs.existsSync(path.join(BOUT, 'polices')) ? fs.readdirSync(path.join(BOUT, 'polices')) : []) if (/^LICENCE/i.test(f)) { const b = fs.readFileSync(path.join(BOUT, 'polices', f)), h = sha(b); if (!licences.has(h)) licences.set(h, { nom: f, b, modules: new Set() }); licences.get(h).modules.add('boutique'); }
// les licences des polices libres du socle (une seule fois, si le socle est dans l'application)
if (fs.existsSync(path.join(OUT, 'modules', 'socle'))) for (const f of fs.readdirSync(path.join(BRIQ, 'socle', 'polices'))) if (/^LICENCE/i.test(f)) { const b = fs.readFileSync(path.join(BRIQ, 'socle', 'polices', f)), h = sha(b); if (!licences.has(h)) licences.set(h, { nom: f, b, modules: new Set() }); licences.get(h).modules.add('socle'); }
fs.mkdirSync(path.join(OUT, 'licences'), { recursive: true });
let index = 'Licences des bibliothèques et ressources embarquées (un exemplaire de chaque texte).\n\n';
for (const l of licences.values()) { fs.writeFileSync(path.join(OUT, 'licences', l.nom), l.b); index += `${l.nom} — ${[...l.modules].sort().join(', ')}\n`; }
fs.writeFileSync(path.join(OUT, 'licences', 'INDEX.txt'), index);

/* ---- 5. doublons entre modules ---- */
const aLaDemande = new Set([...GARDER, ...imagesDemandees]);
const parHash = new Map();
for (const rel of liste(path.join(OUT, 'modules'))) {
  const f = path.join(OUT, 'modules', rel), st = fs.statSync(f); if (st.size < 1024) continue;
  if (aLaDemande.has(rel) || rel.startsWith(path.join('manoir', 'scenes') + path.sep)) continue;                       // son adresse est dans un script, qu'on ne réécrit pas
  const h = sha(fs.readFileSync(f)); if (!parHash.has(h)) parHash.set(h, []); parHash.get(h).push(rel);
}
let gainDoublons = 0; const deplaces = [];
const communs = path.join(OUT, 'modules', '_communs'); const nomsPris = new Map();
for (const [h, fichiers] of parHash) {
  if (fichiers.length < 2) continue;
  let nom = path.basename(fichiers[0]); if (nomsPris.has(nom) && nomsPris.get(nom) !== h) nom = nom.replace(/(\.[^.]+)$/, `.${h.slice(0, 8)}$1`);
  nomsPris.set(nom, h); fs.mkdirSync(communs, { recursive: true });
  const taille = fs.statSync(path.join(OUT, 'modules', fichiers[0])).size;
  fs.copyFileSync(path.join(OUT, 'modules', fichiers[0]), path.join(communs, nom));
  for (const rel of fichiers) { fs.rmSync(path.join(OUT, 'modules', rel)); gainDoublons += taille; }
  gainDoublons -= taille; deplaces.push({ nom, taille, de: fichiers });
  // les pages qui citaient l'un de ces fichiers pointent vers _communs/
  for (const r of refsPages) {
    const relCible = path.relative(BRIQ, r.cible);
    if (!fichiers.includes(relCible)) continue;
    const pageAbs = path.join(OUT, r.html), vers = path.relative(path.dirname(pageAbs), path.join(communs, nom)).split(path.sep).join('/');
    let t = fs.readFileSync(pageAbs, 'utf8'); const avantT = t;
    t = t.split(`"${r.valeur}"`).join(`"${vers}"`).split(`'${r.valeur}'`).join(`'${vers}'`);
    if (t === avantT && !t.includes(vers)) console.warn(`  ! ${r.html} : référence ${r.valeur} non réécrite`);
    fs.writeFileSync(pageAbs, t);
  }
}
// dossiers devenus vides
(function vider(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) { vider(path.join(d, e.name)); if (!fs.readdirSync(path.join(d, e.name)).length) fs.rmdirSync(path.join(d, e.name)); } })(OUT);

/* ---- profils (briques/profils), toujours : la garde en tête de chaque page (plus bas, après tout le reste), le suivi et sa liste en
   fin de chaque module, et toutes les listes en un fichier pour la boutique. Avant l'écran d'attente, pour que suivi et liste passent
   après les scripts du module. ---- */
const PROF = path.join(BRIQ, 'profils'), PROF_OUT = path.join(OUT, 'modules', 'profils');
const poserFichier = (de, vers) => { fs.mkdirSync(path.dirname(vers), { recursive: true }); fs.copyFileSync(de, vers); };
{
  for (const f of ['pf-garde.js', 'pf-suivi.js']) poserFichier(path.join(PROF, f), path.join(PROF_OUT, f));
  const listes = [], dListes = path.join(PROF, 'modules');
  for (const f of fs.existsSync(dListes) ? fs.readdirSync(dListes).filter((f) => f.endsWith('.js')).sort() : []) {
    const code = fs.readFileSync(path.join(dListes, f), 'utf8'), m = f.slice(0, -3);
    try { new Function(code); } catch (e) { console.warn(`  ! profils/modules/${f} illisible, écarté : ${e.message}`); continue; }
    listes.push(`/* ${m} */\n;(function () {\n${code}\n})();\n`);
    if (!vivants.includes(m)) continue;
    poserFichier(path.join(dListes, f), path.join(PROF_OUT, 'modules', f));
    const page = path.join(OUT, 'modules', m, 'index.html'), h = fs.readFileSync(page, 'utf8');
    const balises = `<script src="../profils/pf-suivi.js"></script><script src="../profils/modules/${f}"></script>`;
    let i = h.lastIndexOf('</body>'); if (i < 0 || i < h.lastIndexOf('</script>')) i = h.length;
    fs.writeFileSync(page, h.slice(0, i) + balises + h.slice(i));
  }
  fs.mkdirSync(PROF_OUT, { recursive: true });
  fs.writeFileSync(path.join(PROF_OUT, 'listes.js'), listes.join(''));
  const accueil = path.join(OUT, 'index.html'); let h = fs.readFileSync(accueil, 'utf8');
  h = h.replace('<script src="modules/profils/pf-noyau.js"></script>', '<script>window.PF_LISTES_GROUPEES=1</script><script src="modules/profils/pf-noyau.js"></script>');
  fs.writeFileSync(accueil, h);
  const sansListe = vivants.filter((m) => !fs.existsSync(path.join(dListes, m + '.js')));
  console.log(`· profils : ${listes.length} listes (${octets(fs.statSync(path.join(PROF_OUT, 'listes.js')).size)})${sansListe.length ? ' ; sans liste : ' + sansListe.join(', ') : ''}`);
}

/* ---- le plan des menus communs (briques/menu) : toutes les listes de scènes en un seul fichier, chargé par chaque page qui a le plan
   (une page seule n'a que les siennes ; dans l'application on voit et l'on atteint tous les modules). ---- */
{
  const dPlans = path.join(BRIQ, 'menu', 'plan'), plans = [];
  for (const f of fs.existsSync(dPlans) ? fs.readdirSync(dPlans).filter((f) => f.endsWith('.js')).sort() : []) {
    const code = fs.readFileSync(path.join(dPlans, f), 'utf8');
    try { new Function(code); } catch (e) { console.warn(`  ! menu/plan/${f} illisible, écarté : ${e.message}`); continue; }
    plans.push(`;(function () {\n${code}\n})();\n`);
  }
  const avecPlan = vivants.filter((m) => /<script\b[^>]*src=["']\.\.\/menu\/mn-plan\.js["']/.test(fs.readFileSync(path.join(OUT, 'modules', m, 'index.html'), 'utf8')));
  if (avecPlan.length) {
    fs.writeFileSync(path.join(OUT, 'modules', 'menu', 'plans.js'), plans.join(''));
    for (const m of avecPlan) {
      const page = path.join(OUT, 'modules', m, 'index.html');
      let h = fs.readFileSync(page, 'utf8').replace(/<script\b[^>]*src=["']\.\.\/menu\/plan\/[\w-]+\.js["'][^>]*>\s*<\/script>\s*/g, '');
      h = h.replace(/<script\b[^>]*src=["']\.\.\/menu\/mn-plan\.js["'][^>]*>\s*<\/script>/, (b) => b + '<script src="../menu/plans.js"></script>');
      fs.writeFileSync(page, h);
    }
    // la boutique a le même menu : tout le plan, elle aussi
    const accueil = path.join(OUT, 'index.html');
    fs.writeFileSync(accueil, fs.readFileSync(accueil, 'utf8').replace(/<script src="modules\/menu\/mn-plan\.js"><\/script>/, (b) => b + '<script src="modules/menu/plans.js"></script>'));
    fs.rmSync(path.join(OUT, 'modules', 'menu', 'plan'), { recursive: true, force: true });
    console.log(`· plan des menus : ${plans.length} listes (${octets(fs.statSync(path.join(OUT, 'modules', 'menu', 'plans.js')).size)}) pour ${avecPlan.length} modules : ${avecPlan.join(', ')}`);
  }
}

/* ---- écran d'attente (briques/attente) : en tête de la boutique et de chaque module ; leurs scripts partent après la première image ---- */
if (process.env.VOYAGES_SANS_ATTENTE !== '1') {   // (sans : pour comparer les temps d'ouverture)
  const { fiche, inserer, choix } = await import('../../briques/attente/inserer.mjs');
  const copier = (rel) => { const d = path.join(OUT, 'modules', 'attente', rel); if (!fs.existsSync(d)) { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(BRIQ, 'attente', rel), d); } };
  const sans = [];
  for (const [rel, module] of [['index.html', 'boutique'], ...vivants.map((m) => [path.join('modules', m, 'index.html'), m])]) {
    const page = path.join(OUT, rel);
    if (!choix(module)) { sans.push(module); continue; }
    const vers = path.relative(path.dirname(page), path.join(OUT, 'modules', 'attente')).split(path.sep).join('/');
    const f = fiche(module, (r) => { copier(r); return vers + '/' + r; });
    copier('attente.js');
    const poids = (src) => { try { return fs.statSync(path.join(path.dirname(page), sansRequete(src))).size; } catch (e) { return 0; } };
    fs.writeFileSync(page, inserer(fs.readFileSync(page, 'utf8'), f, { src: vers + '/attente.js', poids }));
  }
  console.log(`· écran d'attente posé sur ${vivants.length + 1 - sans.length} pages${sans.length ? ' ; sans écran : ' + sans.join(', ') : ''}`);
}

/* ---- journal d'essai (facultatif) : en tête de la boutique et de chaque module, avant tout autre script ---- */
if (process.env.VOYAGES_JOURNAL === '1') {
  for (const f of ['journal/journal.js', 'journal/essai-profil.js', 'journal/essais.js', 'journal/essais-parcours.js', 'journal/essai-pilote.js', 'socle/exporter.js', 'remarques/remarques.js', 'remarques/remarques.css']) { const d = path.join(OUT, 'modules', f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(BRIQ, f), d); }
  (await import('../../briques/journal/essai-fiches.mjs')).ecrire(path.join(OUT, 'modules', 'journal', 'essai-fiches.js')); // la liste des expériences, compacte
  let rev = ''; try { rev = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch (e) { /* sans git */ }
  const version = new Date().toISOString().slice(0, 16) + 'Z' + (rev ? ' ' + rev : '');
  fs.appendFileSync(path.join(OUT, 'modules', 'journal', 'essai-profil.js'), `\nwindow.VOYAGES_VERSION_ESSAI = ${JSON.stringify(version)};\n`); // à un seul endroit : une mise à jour légère n'emporte pas toutes les pages
  const poser = (rel, src, module) => {
    const f = path.join(OUT, rel), h = fs.readFileSync(f, 'utf8'), m = /<head[^>]*>/i.exec(h) || /<html[^>]*>/i.exec(h) || /<!doctype[^>]*>/i.exec(h);
    const i = m ? m.index + m[0].length : 0;
    const profil = src.replace(/journal\.js$/, 'essai-profil.js');
    fs.writeFileSync(f, h.slice(0, i) + (module === 'boutique' && lieuxEssais ? `<script>${lieuxEssais}</script>` : '') + `<script src="${profil}"></script><script src="${src}" data-module="${module}"></script>` + h.slice(i));
  };
  poser('index.html', 'modules/journal/journal.js', 'boutique');
  for (const m of vivants) poser(path.join('modules', m, 'index.html'), path.relative(path.join('modules', m), path.join('modules', 'journal', 'journal.js')).split(path.sep).join('/'), m);
  console.log(`· journal d'essai ajouté à la boutique et à ${vivants.length} modules (${version})`);
}

/* ---- la garde des profils : la toute première ligne de chaque page (avant le journal) ---- */
for (const rel of ['index.html', ...liste(path.join(OUT, 'modules')).filter((r) => /\.html$/i.test(r)).map((r) => path.join('modules', r))]) {
  const f = path.join(OUT, rel), h = fs.readFileSync(f, 'utf8'), m = /<head[^>]*>/i.exec(h) || /<html[^>]*>/i.exec(h) || /<!doctype[^>]*>/i.exec(h);
  const i = m ? m.index + m[0].length : 0, src = path.relative(path.dirname(f), path.join(PROF_OUT, 'pf-garde.js')).split(path.sep).join('/');
  fs.writeFileSync(f, h.slice(0, i) + `<script src="${src}"></script>` + h.slice(i));
}

/* ---- contrôle : chaque script, feuille ou image cité par une page doit exister (une page hors catalogue, comme le petit monde, retrouve ici
   les fichiers mis en commun) ; sinon on s'arrête avant de construire une application trouée ---- */
{
  const manque = [];
  for (const rel of liste(OUT).filter((f) => f.endsWith('.html'))) {
    const f = path.join(OUT, rel), dir = path.dirname(f); let t = fs.readFileSync(f, 'utf8'), change = false;
    for (const [, u] of t.replace(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, '').matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) {
      if (!ext(u) || fs.existsSync(path.join(dir, sansRequete(u)))) continue;
      const vers = /menu\/plan\/[\w-]+\.js$/.test(u) ? path.join(OUT, 'modules', 'menu', 'plans.js') : path.join(OUT, 'modules', '_communs', path.basename(sansRequete(u)));
      if (fs.existsSync(vers)) { t = t.split(`"${u}"`).join(`"${path.relative(dir, vers).split(path.sep).join('/')}"`); change = true; } else manque.push(rel + ' → ' + u);
    }
    if (change) { fs.writeFileSync(f, t); console.log('· ' + rel + ' : fichiers communs retrouvés'); }
  }
  if (manque.length) { console.error('✗ fichiers cités mais absents :\n  ' + manque.slice(0, 20).join('\n  ')); process.exit(1); }
}

/* ---- 6. rapport ---- */
const apres = dossierTaille(OUT);
console.log(`· ${copies} fichiers retenus (${octets(tailleCopiee)}) ; modules vivants : ${vivants.join(', ')}`);
console.log(`· doublons entre modules : ${deplaces.length} fichiers stockés une fois dans modules/_communs/ (−${octets(gainDoublons)})`);
for (const d of deplaces) console.log(`    ${d.nom} ${octets(d.taille)} ×${d.de.length}  (${d.de.map((x) => x.split(path.sep)[0]).join(', ')})`);
console.log(`· licences : ${licences.size} textes distincts pour ${licencesBrutes ? (licencesBrutes / 1024).toFixed(0) : 0} Ko de fichiers sources`);
console.log(`· taille avant (dossiers sources des modules, boutique comprise) : ${octets(avant)}`);
console.log(`· taille après (voyages/app/www) : ${octets(apres)}   soit ${(100 * apres / avant).toFixed(0)} %`);
if (LISTER) {
  console.log('\nNon retenus :');
  for (const d of [...dossiersSources].sort()) { const tous = liste(path.join(BRIQ, d)).filter((r) => !retenus.has(path.join(BRIQ, d, r)) && !/^LICENCES?[-.]/i.test(path.basename(r))); const t = tous.reduce((n, r) => n + fs.statSync(path.join(BRIQ, d, r)).size, 0); console.log(`  ${d} : ${tous.length} fichiers, ${octets(t)}`); for (const r of tous.sort()) console.log(`     ${r}`); }
}
