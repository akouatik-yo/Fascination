import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
// Playwright : installation locale si elle existe, sinon l'installation globale de l'atelier (NODE_PATH ou /opt/node-tools).
const require = createRequire(import.meta.url);
function charger() {
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); } catch (e) { /* suivant */ }
  }
  throw new Error('playwright introuvable (variable PLAYWRIGHT_DIR = dossier node_modules)');
}
export const { chromium } = charger();
export const HERE = new URL('.', import.meta.url).pathname;
export const MODULE = HERE.replace(/banc\/$/, '');
export const REF = process.env.AQUAREVE_REF || HERE + '_ref/aquareve-ref.html';
export const URLS = { ref: 'file://' + REF, new: 'file://' + MODULE + 'index.html', auto: 'file://' + MODULE + 'aquareve-autonome.html' };
export const INIT = readFileSync(HERE + 'init.js', 'utf8');
export const VPS = { m: { width: 390, height: 844 }, t: { width: 1280, height: 800 } };

export async function ouvrir(browser, url, vp, { log = [] } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 500 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message') && !m.text().includes('GPU stall')) log.push(m.type() + ': ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) log.push('REQ ' + u); });
  await page.addInitScript(INIT);
  await page.goto(url);
  for (let i = 0; ; i++) { const n = await page.evaluate(() => (window.__pending ? window.__pending() : -1)); if (n > 0) break; if (i > 900) throw new Error('démarrage non atteint'); await new Promise((r) => setTimeout(r, 100)); }
  await page.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  return { ctx, page, log };
}

// Capture : on laisse la page se poser (rastérisation du DOM, présentation de l'image WebGL) puis on photographie la page entière.
// (Un aller-retour de taille de fenêtre « normaliserait » le DOM mais efface le tampon WebGL derrière les fenêtres modales : écarté.)
export async function capturer(page, out, vp) {
  await new Promise((r) => setTimeout(r, 500));
  mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true });
  return page.screenshot({ path: out });
}
