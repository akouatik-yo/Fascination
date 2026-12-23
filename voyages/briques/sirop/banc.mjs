/* La Lettre dans le sirop · parcours de la coquille et de la presse, avec captures.
   node voyages/briques/sirop/banc.mjs <dossier> [--taille 390x844] [--autonome] [--sans-passages]
   Les fichiers sont servis sous une adresse fictive (les images d'un fichier local ne peuvent pas aller dans WebGL). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2), D = args[0] && !args[0].startsWith('--') ? args[0] : '/tmp/sirop-banc';
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [L, H] = opt('--taille', '390x844').split('x').map(Number);
fs.mkdirSync(D, { recursive: true });

const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: L, height: H } });
const erreurs = [];
p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver/.test(m.text()))) erreurs.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => erreurs.push('PAGE ' + e.message));
await p.route('http://atelier/**', (r) => r.fulfill({ path: path.join(ICI, '..', new URL(r.request().url()).pathname) }));
await p.goto('http://atelier/sirop/' + (args.includes('--autonome') ? 'sirop-autonome.html' : 'index.html'));
const t0 = Date.now(), pause = (ms) => p.waitForTimeout(ms);
let n = 0;
const vue = async (nom) => { await p.screenshot({ path: path.join(D, `${L}x${H}-${String(++n).padStart(2, '0')}-${nom}.png`) }); console.log(nom, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); };
const reveil = () => p.evaluate(() => window.__si.app.E.reveiller());
const onglet = async (i) => { await reveil(); await p.locator('.e-onglet').nth(i).click({ timeout: 180000 }); };
const phase = () => p.evaluate(() => window.__si.instance.phase && window.__si.instance.phase());
const attendre = async (ph) => { for (let i = 0; i < 400; i++) { if ((await phase()) === ph) return; await pause(200); } console.log('jamais arrivé à', ph); };

await pause(3500); await reveil(); await vue('ouverture');
await reveil(); await p.getByRole('button', { name: 'Plus de commandes' }).click({ timeout: 120000 }); await pause(600); await vue('plus');
await p.evaluate(() => window.__si.app.E.fermerFeuille()); await pause(400);
await onglet(1); await pause(1800); await vue('deux-lettres');
await onglet(2); await pause(900); await vue('choix-cuves');
await p.locator('.si-cuve').first().click({ timeout: 180000 }); await pause(5000); await reveil(); await vue('sillage');
await p.evaluate(() => window.__si.app.tirer());      // (par le code : en rendu lent l'interface se rendort avant le clic)
 await pause(3000); await vue('presse-cuve');
await p.evaluate(() => window.__si.instance.poserFeuille()); await attendre('posee'); await pause(600);
await p.evaluate(() => window.__si.instance.plier(0.45)); await pause(900); await vue('presse-levee');
await p.evaluate(() => window.__si.instance.lever()); await attendre('feuille'); await pause(900); await vue('presse-planche');
await p.evaluate(() => window.__si.instance.garder()); await pause(400);
await onglet(4); await pause(1500); await vue('livre');
await p.evaluate(() => window.SI.livre.fermer());
await onglet(0); await pause(1200); await reveil(); await vue('retour-lettre');
console.log(erreurs.length ? 'ERREURS\n' + [...new Set(erreurs)].slice(0, 10).join('\n') : 'aucune erreur');
await b.close();
