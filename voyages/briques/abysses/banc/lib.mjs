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
export const REF = process.env.ABYSSES_REF || HERE + '_ref/abysses-ref.html';
export const URLS = { ref: 'file://' + REF, new: 'file://' + MODULE + 'index.html', auto: 'file://' + MODULE + 'abysses-autonome.html' };
export const INIT = readFileSync(HERE + 'init.js', 'utf8');
export const API = readFileSync(HERE + 'api.js', 'utf8');
export const VPS = { m: { width: 390, height: 844 }, t: { width: 1280, height: 800 } };

export async function ouvrir(browser, url, vp, { api = true, log = [] } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 500 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message')) log.push(m.type() + ': ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) log.push('REQ ' + u); });
  await page.addInitScript(INIT);
  await page.goto(url);
  for (let i = 0; ; i++) { const n = await page.evaluate(() => (window.__pending ? window.__pending() : -1)); if (n > 0) break; if (i > 900) throw new Error('démarrage non atteint'); await new Promise((r) => setTimeout(r, 100)); }
  if (api) await page.addScriptTag({ content: API });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  return { ctx, page, log };
}

// Capture « normalisée » : le navigateur rastérise le DOM (bords arrondis, texte) de façon asynchrone et selon l'historique des
// couches ; deux pages au contenu identique peuvent différer de quelques pixels d'antialiasing. Un aller-retour de taille de
// fenêtre (sans image tirée entre les deux) refait toute la rastérisation de façon canonique, puis on laisse finir avant la capture.
export async function capturer(page, out, vp) {
  await page.setViewportSize({ width: vp.width + 1, height: vp.height });
  await page.setViewportSize(vp);
  await new Promise((r) => setTimeout(r, 700));
  mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true });
  return page.screenshot({ path: out });
}

export async function cas(browser, url, vp, scenario, { frames = 60, dt = 1000 / 30, seed = 777, out = null } = {}) {
  const log = [];
  const { ctx, page } = await ouvrir(browser, url, vp, { log, api: url !== URLS.ref });
  await page.evaluate(([sc, seed]) => {
    window.__reseed(seed);
    const A = window.__ab;
    if (sc.t === 'escale') { const a = A.legInfo(sc.n); A.install(a.i, a.k, null, sc.n, sc.off || 0); }
    else if (sc.t === 'site') A.queueSite(sc.n);
    else if (sc.t === 'fiche') A.queueSite(A.pickSite(sc.id), 0, sc.id);
    else if (sc.t === 'songe') A.install(sc.n, sc.k || 0);
    else if (sc.t === 'rien') { /* départ tel quel */ }
  }, [scenario, seed]);
  await page.evaluate(([n, dt]) => window.__tick(n, dt), [frames - 1, dt]);
  const empreinte = await page.evaluate(([dt]) => window.__tickHash(1, dt), [dt]);
  const info = await page.evaluate(() => ({ site: __ab.site.name, cast: __ab.cast.map((a) => a.id), rs: __ab.rs, w: __ab.canvas.width, h: __ab.canvas.height, leg: __ab.leg, rt: __ab.routeTime, nrand: window.__nrand() }));
  info.empreinte = empreinte;
  let buf = null;
  if (out) buf = await capturer(page, out, vp);
  await ctx.close();
  return { info, log, buf };
}
