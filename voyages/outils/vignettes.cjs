/* Les vignettes du plan (briques/menu) : de vraies captures, une par scène, en 384×240 webp.
     node voyages/outils/vignettes.cjs [--refaire] <module>[:id,id…] …      (sans argument : tous les modules)
   Le module est ouvert, la scène appelée par le même mécanisme que le plan (aller), les menus et les informations cachés (« œil »),
   puis la page est capturée et réduite. Reprenable : une vignette déjà là est gardée (sauf --refaire) ; BUDGET=<secondes> arrête
   proprement avant la limite. Réglages par module ou par scène (attente, gestes, code) : vignettes-reglages.cjs.
   Il faut playwright et son Chromium. */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const V = path.resolve(__dirname, '..'), PLANS = path.join(V, 'briques', 'menu', 'plan'), OUT = path.join(V, 'briques', 'menu', 'vignettes');
const REG = require('./vignettes-reglages.cjs');
const args = process.argv.slice(2), refaire = args.includes('--refaire');
const plans = {};
global.MENU = { plan: (m, d) => { plans[m] = d; } };
for (const f of fs.readdirSync(PLANS)) require(path.join(PLANS, f));
let demandes = args.filter((a) => !a.startsWith('--'));
if (!demandes.length) demandes = Object.keys(plans);
const T0 = Date.now(), BUDGET = (+process.env.BUDGET || 3600) * 1000;
const LARGE = 960, HAUT = 600, W = 384, H = 240, QUALITE = 0.78;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const atelier = await (await b.newContext()).newPage();
  const reduire = (png, cadre) => atelier.evaluate(async ([src, cadre, W, H, q]) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + src)).blob());
    /* cadre : [x, y, l] en fractions de la page, toujours en 16:10 */
    const c = cadre || [0, 0, 1], sx = c[0] * im.width, sy = c[1] * im.height, sl = c[2] * im.width, sh = sl * H / W;
    let t = new OffscreenCanvas(im.width, im.height); t.getContext('2d').drawImage(im, 0, 0);
    let l = sl, h = sh, x = sx, y = sy;
    while (l > W * 2) { const n = new OffscreenCanvas(Math.round(l / 2), Math.round(h / 2)), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, x, y, l, h, 0, 0, n.width, n.height); t = n; l = n.width; h = n.height; x = y = 0; }
    const f = document.createElement('canvas'); f.width = W; f.height = H; const g = f.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, x, y, l, h, 0, 0, W, H);
    return f.toDataURL('image/webp', q).split(',')[1];
  }, [png.toString('base64'), cadre || null, W, H, QUALITE]);

  let tir = null;
  for (const demande of demandes) {
    const [mod, liste] = demande.split(':'), def = plans[mod];
    if (!def) { console.log('? module inconnu : ' + mod); continue; }
    const voulues = liste ? liste.split(',') : def.scenes.map((s) => s.id);
    const faire = voulues.filter((id) => refaire || !fs.existsSync(path.join(OUT, mod, id + '.webp')));
    if (!faire.length) continue;
    if (Date.now() - T0 > BUDGET) break;
    let ctx = null, p = null, erreurs = [];
    const pret = async () => { for (let i = 0; i < 150; i++) { if (await p.evaluate(() => !!(window.MENU && window.MENU.courant && window.MENU.courant.cfg.aller) && document.readyState === 'complete').catch(() => false)) break; await p.waitForTimeout(300); } };
    const ouvrir = async (reg) => {
      if (ctx) await ctx.close();
      ctx = await b.newContext({ viewport: { width: LARGE, height: HAUT }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
      if (reg.avantPage) await ctx.addInitScript(reg.avantPage);
      p = await ctx.newPage(); erreurs = [];
      p.on('pageerror', (e) => erreurs.push(e.message.slice(0, 120)));
      await p.goto('file://' + path.join(V, 'briques', mod, 'index.html'), { waitUntil: 'commit' });
      await pret();
      await p.waitForTimeout(reg.entree || 2500);
    };
    for (const id of faire) {
      if (Date.now() - T0 > BUDGET) break;
      const reg = Object.assign({ attente: 6000 }, REG[mod], REG[mod + '/' + id]);
      try {
        if (!p || reg.neuf) await ouvrir(reg);
        await p.evaluate(() => { document.getElementById('vg-nu') && document.getElementById('vg-nu').remove(); const o = window.MENU.courant.cfg.vue; if (o && typeof o.oeil === 'function') o.oeil(false); });
        if (reg.aller !== false) await p.evaluate((id) => window.MENU.courant.cfg.aller(id), reg.aller || id);
        /* certaines scènes rechargent la page : on attend qu'elle revienne */
        if (reg.recharge) { await p.waitForTimeout(reg.recharge); await pret(); await p.waitForTimeout(1500); }
        let la = null;
        for (let i = 0; i < 20; i++) { la = await p.evaluate(() => { try { return window.MENU.courant.cfg.scene(); } catch (e) { return null; } }); if (la === id) break; await p.waitForTimeout(300); }
        await p.waitForTimeout(400);
        if (reg.js) await p.evaluate(reg.js);
        for (const g of reg.gestes || []) await geste(ctx, p, g);
        await p.evaluate((oeil) => { const o = window.MENU.courant.cfg.vue; if (oeil && o && typeof o.oeil === 'function') o.oeil(true); const s = document.createElement('style'); s.id = 'vg-nu'; s.textContent = '.mn,.mn-message{display:none!important}'; document.head.appendChild(s); }, reg.oeil !== false);
        if (reg.css) await p.addStyleTag({ content: reg.css });
        await p.waitForTimeout(reg.attente);
        for (const g of reg.pendant || []) await geste(ctx, p, g);
        /* rafale : des touchers continuent pendant la capture (un éclair ne dure qu'un instant) */
        let k = 0; const page = p; clearInterval(tir);
        if (reg.rafale) { tir = setInterval(() => { const [x, y] = reg.rafale[k++ % reg.rafale.length]; page.touchscreen.tap(x * LARGE, y * HAUT).catch(() => {}); }, 180); await p.waitForTimeout(700); }
        const png = await p.screenshot({ type: 'png', timeout: 120000 });
        clearInterval(tir);
        const webp = Buffer.from(await reduire(png, reg.cadre), 'base64');
        fs.mkdirSync(path.join(OUT, mod), { recursive: true }); fs.writeFileSync(path.join(OUT, mod, id + '.webp'), webp);
        console.log(mod + '/' + id + ' ' + webp.length + (la === id ? '' : ' (scene=' + la + ')') + (erreurs.length ? ' ERR ' + erreurs[0] : ''));
        erreurs = [];
      } catch (e) { clearInterval(tir); console.log('ÉCHEC ' + mod + '/' + id + ' ' + e.message.split('\n')[0].slice(0, 160)); p = null; }
    }
    if (ctx) await ctx.close(); ctx = p = null;
  }
  await b.close();
})().catch((e) => { console.log('ÉCHEC', e.message); process.exit(1); });

/* gestes : ['tap', x, y] · ['glisse', x1, y1, x2, y2] · ['attendre', ms] · ['js', code] ; x, y en fractions de la page */
async function geste(ctx, p, g) {
  if (g[0] === 'attendre') return p.waitForTimeout(g[1]);
  if (g[0] === 'js') return p.evaluate(g[1]);
  if (g[0] === 'tap') { await p.touchscreen.tap(g[1] * LARGE, g[2] * HAUT); return p.waitForTimeout(300); }
  const cdp = await ctx.newCDPSession(p), ev = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x: x * LARGE, y: y * HAUT }] });
  await ev('touchStart', g[1], g[2]);
  for (let i = 1; i <= 14; i++) { await ev('touchMove', g[1] + (g[3] - g[1]) * i / 14, g[2] + (g[4] - g[2]) * i / 14); await p.waitForTimeout(30); }
  await ev('touchEnd'); await cdp.detach(); await p.waitForTimeout(300);
}
