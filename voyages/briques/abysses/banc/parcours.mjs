// Parcours complet en temps réel (rendu logiciel, donc cadence indicative) : accueil (la descente), chaque escale de la
// Traversée, chaque site de l'Exploration, l'atlas (toutes les fiches), les panneaux, le son ; puis un rapport.
// Mesures : cadence (images par seconde comptées dans la page), définition de rendu, erreurs et avertissements de console
// (les messages du pilote graphique « GL Driver » sont écartés), requêtes réseau (aucune attendue), temps de démarrage.
// Usage : node banc/parcours.mjs <auto|new|url> <m|t> <dossier de sortie> [--court] [--sans-atlas] [--attente=3500]
//   m = 390×844 (portrait), t = 1280×800 ; « auto » = abysses-autonome.html, « new » = index.html.
// Écrit <dossier>/<m|t>/NN-nom.jpg, rapport.json et rapport.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, URLS, VPS } from './lib.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [version = 'auto', vpn = 'm', dossier = 'parcours'] = args;
const url = URLS[version] || version;
const ATTENTE = +(opt.attente || 3500);
const sortie = `${dossier}/${vpn}`;
mkdirSync(sortie, { recursive: true });

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: VPS[vpn], deviceScaleFactor: 1, hasTouch: vpn === 'm' });
const page = await ctx.newPage();
const journal = [], reseau = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver')) journal.push(`${m.type()} : ${m.text().slice(0, 240)}`); });
page.on('pageerror', (e) => journal.push('erreur de page : ' + e.message.slice(0, 240)));
page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reseau.push(r.url()); });
await page.addInitScript(() => { window.__images = 0; (function c() { window.__images++; requestAnimationFrame(c); })(); });

const t0 = Date.now();
await page.goto(url);
await page.waitForFunction(() => document.getElementById('c') && document.getElementById('c').width > 64 && typeof install === 'function', null, { timeout: 90000 });
const demarrage = Date.now() - t0;
const contexteGL = await page.evaluate(() => ({ webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext, GL2: typeof GL2 !== 'undefined' ? !!GL2 : null, lux: typeof LUX !== 'undefined' ? !!LUX : null, rendu: gl.getParameter(gl.VERSION) }));
const lignes = [];
let n = 0;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// une étape : action, attente, mesure de cadence sur l'attente, capture
async function etape(nom, action, attente = ATTENTE, capture = true) {
  const avant = journal.length;
  try { if (action) await page.evaluate(action); } catch (e) { journal.push(`étape ${nom} : ${e.message.slice(0, 200)}`); }
  const f0 = await page.evaluate(() => window.__images), t1 = Date.now();
  await dormir(attente);
  const f1 = await page.evaluate(() => window.__images), dt = (Date.now() - t1) / 1000;
  const info = await page.evaluate(() => ({ rs: typeof rs === 'number' ? +rs.toFixed(2) : null, w: document.getElementById('c').width, h: document.getElementById('c').height, site: document.getElementById('siteName')?.textContent || '', eyebrow: document.getElementById('eyebrow')?.textContent || '', profondeur: document.getElementById('depth')?.textContent || '' }));
  const nn = String(++n).padStart(2, '0');
  const fichier = `${nn}-${nom.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.jpg`;
  if (capture) await page.screenshot({ path: `${sortie}/${fichier}`, type: 'jpeg', quality: 82 });
  lignes.push({ n, nom, fichier: capture ? fichier : null, fps: +((f1 - f0) / dt).toFixed(1), ...info, erreurs: journal.length - avant });
  return lignes[lignes.length - 1];
}

// ── 1. l'accueil : la descente (la page s'ouvre sur la Traversée) ──
const accueil = await page.evaluate(() => ({ rail, leg, titre: document.title, eyebrow: document.getElementById('eyebrow')?.textContent || '' }));
for (const [s, attente] of [[2, 2000], [8, 6000], [16, 8000], [30, 14000]]) await etape(`accueil-${s}s`, null, attente);
// ── 2. la Traversée : chaque escale, départ à 30 s dans l'escale (les rencontres sont déjà là) ──
const escales = await page.evaluate(() => (typeof route !== 'undefined' ? route.length : 22));
const pasEscale = opt.court ? Math.max(1, Math.floor(escales / 6)) : 1;
for (let i = 0; i < escales; i += pasEscale) await etape(`escale-${String(i + 1).padStart(2, '0')}`, `board(${i}); routeTime = ${i} * (typeof ESCALE !== 'undefined' ? ESCALE : 64) + 30; elapsed = 30;`, ATTENTE);
// ── 3. l'Exploration : chaque site ──
const lieux = await page.evaluate(() => Math.min(sites.length, 10));
for (let i = 0; i < lieux; i += opt.court ? 3 : 1) await etape(`site-${String(i + 1).padStart(2, '0')}`, `queueSite(${i})`, ATTENTE);
// ── 4. l'atlas : toutes les fiches (vue 3D de chacune) ──
if (!opt['sans-atlas']) {
  await etape('atlas-ouvert', 'atlas()', 1500);
  await etape('atlas-ferme', 'closePanel()', 300, false);
  const ids = await page.evaluate(() => catalog.map((s) => s.id));
  for (let i = 0; i < ids.length; i += opt.court ? 8 : 1) await etape(`fiche-${ids[i]}`, `queueSite(pickSite(${JSON.stringify(ids[i])}),0,${JSON.stringify(ids[i])})`, Math.min(ATTENTE, 2600));
}
// ── 5. panneaux et réglages ──
for (const [nom, f] of [['carte', 'map()'], ['guide', 'guide()'], ['reglages', 'options()']]) {
  await etape(`panneau-${nom}`, `if (typeof ${f.replace('()', '')} === 'function') ${f}`, 1200);
  await etape(`panneau-${nom}-ferme`, 'closePanel()', 300, false);
}
// ── 6. le son : activation, évènements de chaque lieu nouveau, aucune exception ──
const son = await page.evaluate(async () => {
  const r = { dispo: typeof SON !== 'undefined', erreurs: [] };
  try {
    queueSite(0); if (!sndOn) toggleSound();
    await new Promise((s) => setTimeout(s, 800));
    r.actif = sndOn; r.contexte = AC && AC.state;
    if (typeof SON !== 'undefined') for (const nom of SON.noms) { try { r[nom] = SON.evenement(nom, 0.2); } catch (e) { r.erreurs.push(nom + ' : ' + e.message); } await new Promise((s) => setTimeout(s, 150)); }
    r.etat = typeof SON !== 'undefined' ? SON.etat() : null;
    for (let i = 0; i < 40; i++) { music(); await new Promise((s) => setTimeout(s, 50)); }
  } catch (e) { r.erreurs.push(String(e.message || e)); }
  return r;
});
await etape('son-actif', null, 1500);
await page.evaluate(() => { if (sndOn) toggleSound(); });

await b.close();

// ── rapport ──
const fps = lignes.map((l) => l.fps).sort((a, c) => a - c);
const med = fps[Math.floor(fps.length / 2)];
const rapport = { version, taille: vpn, viewport: VPS[vpn], demarrage_ms: demarrage, contexteGL, accueil, etapes: lignes.length, fps_mediane: med, fps_min: fps[0], fps_max: fps[fps.length - 1], erreurs_console: journal, requetes_reseau: reseau, son, lignes };
writeFileSync(`${sortie}/rapport.json`, JSON.stringify(rapport, null, 1));
const md = [`# Parcours ${version} ${vpn} (${VPS[vpn].width}×${VPS[vpn].height})`, '', `Démarrage ${demarrage} ms · ${lignes.length} étapes · cadence médiane ${med} i/s (min ${fps[0]}, max ${fps[fps.length - 1]}) · erreurs ou avertissements de console : ${journal.length} · requêtes réseau : ${reseau.length}`, '', '| # | étape | i/s | définition | rs | erreurs | lieu |', '|---|---|---|---|---|---|---|', ...lignes.map((l) => `| ${l.n} | ${l.nom} | ${l.fps} | ${l.w}×${l.h} | ${l.rs} | ${l.erreurs} | ${l.eyebrow} ${l.site} ${l.profondeur} |`), '', `Contexte : ${JSON.stringify(contexteGL)}`, '', '## Console', ...(journal.length ? journal.map((j) => '- ' + j) : ['aucun message']), '', '## Réseau', ...(reseau.length ? reseau.map((r) => '- ' + r) : ['aucune requête']), '', '## Son', '```', JSON.stringify(son), '```'].join('\n');
writeFileSync(`${sortie}/rapport.md`, md);
console.log(md.split('\n').slice(0, 5).join('\n'));
console.log('console :', journal.length ? journal : 'rien', '| réseau :', reseau.length ? reseau : 'rien');
console.log('son :', JSON.stringify(son).slice(0, 600));
