// node verif-son.cjs <dossier assemblé> chaos eau … : ouvre chaque page, touche l'image puis le bouton du son ; relève erreurs, fichiers manquants, état des contextes audio
const { chromium } = require('playwright'); const W = require('path').resolve(process.argv[2]) + '/'; const M = process.argv.slice(3);
(async () => { const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const m of M) { const c = await b.newContext({ viewport: { width: 800, height: 1200 }, hasTouch: true }), p = await c.newPage(), e = [];
    p.on('console', (x) => { if (x.type() === 'error') e.push(x.text().slice(0, 140)); }); p.on('pageerror', (x) => e.push('PE ' + x.message.slice(0, 140)));
    p.on('requestfailed', (r) => e.push('MANQUE ' + r.url().replace(/.*www\w*\//, ''))); p.on('request', (r) => { if (/^https?:/.test(r.url())) e.push('RESEAU ' + r.url()); });
    await p.addInitScript(()=>{try{localStorage.setItem('voyages-attente','non')}catch(e){}});
await p.addInitScript(() => { const A = window.AudioContext; window.__ctx = []; if (A) window.AudioContext = window.webkitAudioContext = class extends A { constructor(o) { super(o); window.__ctx.push(this); } }; });
    try { await p.goto('file://' + W + (m === 'boutique' ? 'index.html' : 'modules/' + m + '/index.html')); await p.waitForTimeout(4000); await p.touchscreen.tap(400, 500); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const L = [...document.querySelectorAll('button,[role=button],input[type=checkbox],label')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 8 && q.height > 8 && q.top >= 0 && q.bottom <= innerHeight && getComputedStyle(x).visibility !== 'hidden' && /(^|\W)(son|sons|muet|écouter|musique|ambiance)(\W|$)/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.title || '') + ' ' + x.textContent.slice(0, 40)); }); if (!L.length) return null; const q = L[0].getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, t: (L[0].getAttribute('aria-label') || L[0].textContent).trim().slice(0, 30) }; });
      if (r) { await p.touchscreen.tap(r.x, r.y); await p.waitForTimeout(3500); }
      console.log(m, '| bouton', r ? r.t : 'AUCUN', '| audio', await p.evaluate(() => window.__ctx.map((x) => x.state + ' ' + Math.round(x.baseLatency * 1000) + 'ms').join(', ') || 'aucun'), '|', JSON.stringify([...new Set(e)].slice(0, 4)));
    } catch (x) { console.log(m, 'ECHEC', x.message.slice(0, 120)); } await c.close(); } await b.close(); })();
