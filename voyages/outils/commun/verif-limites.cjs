/* Les limites des appareils réels (Mali-G57 et G76) : textures et tampons de 4096 au plus par côté, pas de KHR_parallel_shader_compile.
   Cette machine accepte bien plus grand : une image trop grande passe ici et reste noire sur l'appareil.

     node voyages/outils/commun/verif-limites.cjs <www assemblé, ou voyages/briques> [modules…]        (sans module : tous, et la boutique d'un www)

   Chaque module est ouvert en 944×423 à la densité du téléphone, limites simulées : getParameter rend 4096, toute allocation plus grande est refusée
   comme sur l'appareil (rien n'est alloué) et notée, avec les erreurs que getError rend après les autres allocations. Puis les scènes de
   essais-parcours.js sont ouvertes l'une après l'autre (par leur bouton). Les travailleurs (OffscreenCanvas) sont instrumentés après leur démarrage :
   une allocation faite dès leur première instruction peut échapper. TABLETTE=1 : 1334×800, densité 2. Sortie 1 si quelque chose dépasse. */
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
let pw; try { pw = require('playwright'); } catch { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

const TABLETTE = process.env.TABLETTE === '1';
const [dossier, ...voulus] = process.argv.slice(2);
if (!dossier || !fs.existsSync(dossier)) { console.error('usage : node verif-limites.cjs <www ou dossier de modules> [modules…]'); process.exit(2); }
const racine = path.resolve(dossier), www = fs.existsSync(path.join(racine, 'modules')), modules = www ? path.join(racine, 'modules') : racine;
const liste = voulus.length ? voulus : [...(www ? ['boutique'] : []), ...fs.readdirSync(modules).filter((m) => !m.startsWith('_') && m !== 'journal' && fs.existsSync(path.join(modules, m, 'index.html'))).sort()];

/* les scènes de chaque module, prises aux parcours des essais */
const scenes = {};
try {
  const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../../briques/journal/essais-parcours.js'), 'utf8'))(w);
  for (const p of w.VOYAGES_PARCOURS) for (const M of p.modules) { if (M.m === 'boutique') continue; const l = (scenes[M.m] = scenes[M.m] || []); for (const s of M.scenes || []) { const c = s.spectacle || s.cible || (s.t ? { t: s.t, s: s.dans || s.s } : s.s ? { s: s.s, i: s.i } : null); if (c && !c.xy) l.push({ nom: s.nom || s.t || s.s, avant: s.avant, c }); } }
} catch (e) { console.log('  (sans les scènes des parcours : ' + e.message + ')'); }

/* posé dans chaque page et chaque travailleur, avant ses scripts */
function instrumenter() {
  if (self.__limites) return; self.__limites = true; const MAX = 4096;
  const dire = (t) => console.log('LIMITE ' + t);
  const dims = (s) => (s ? [s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0, s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0] : [0, 0]);
  for (const C of [self.WebGLRenderingContext, self.WebGL2RenderingContext]) {
    if (!C) continue; const P = C.prototype;
    const gp = P.getParameter; P.getParameter = function (k) { if (k === 0x0D33 || k === 0x84E8 || k === 0x851C) return Math.min(MAX, gp.call(this, k)); if (k === 0x0D3A) { const v = gp.call(this, k); return new Int32Array([Math.min(MAX, v[0]), Math.min(MAX, v[1])]); } return gp.call(this, k); };
    const ge = P.getExtension; P.getExtension = function (n) { return /KHR_parallel_shader_compile/i.test(n) ? null : ge.call(this, n); };
    const gs = P.getSupportedExtensions; P.getSupportedExtensions = function () { const l = gs.call(this); return l && l.filter((n) => n !== 'KHR_parallel_shader_compile'); };
    const err = P.getError; P.getError = function () { const e = this.__err; if (e) { this.__err = 0; return e; } return err.call(this); };
    const garder = (nom, taille) => {
      const f = P[nom]; if (!f) return;
      P[nom] = function (...a) {
        const [w, h] = taille(a);
        if (w > MAX || h > MAX) { this.__err = 0x0501; dire(nom + ' ' + w + '×' + h + ' refusé'); return undefined; }
        const r = f.apply(this, a), e = err.call(this); if (e) { this.__err = e; dire(nom + ' ' + w + '×' + h + ' : getError 0x' + e.toString(16)); } return r;
      };
    };
    garder('texImage2D', (a) => (a.length >= 8 ? [a[3], a[4]] : dims(a[5])));
    garder('texImage3D', (a) => [a[3], a[4]]);
    garder('compressedTexImage2D', (a) => [a[3], a[4]]);
    garder('copyTexImage2D', (a) => [a[5], a[6]]);
    garder('texStorage2D', (a) => [a[3], a[4]]);
    garder('texStorage3D', (a) => [a[3], a[4]]);
    garder('renderbufferStorage', (a) => [a[2], a[3]]);
    garder('renderbufferStorageMultisample', (a) => [a[3], a[4]]);
  }
  for (const C of [self.HTMLCanvasElement, self.OffscreenCanvas]) if (C) { const g = C.prototype.getContext; C.prototype.getContext = function (t, o) { const c = g.call(this, t, o); if (c && /webgl/.test(t) && (this.width > MAX || this.height > MAX)) dire('canevas WebGL ' + this.width + '×' + this.height); return c; }; }
}
/* le bouton d'une scène : par texte ou sélecteur, comme le pilote en plus simple */
async function toucher(page, c) {
  return page.evaluate((c) => {
    const net = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
    let l = c.rang ? [] : [...document.querySelectorAll(c.s || 'button,[role=button],[role=tab],[role=menuitem],a,label,[data-scene],[data-v],[data-mode],[data-id]')];
    if (c.t) { const t = net(c.t), n = l.filter((e) => net(e.getAttribute('aria-label')).includes(t) || net(e.textContent).includes(t)); l = [...n.filter((e) => net(e.textContent).startsWith(t)), ...n]; }
    const e = l[c.i || 0]; if (!e) return false; e.click(); return true;
  }, c).catch(() => false);
}

(async () => {
  const nav = await pw.chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let total = 0; const file = liste.slice();
  const un = async (m) => {
    const ctx = await nav.newContext({ viewport: TABLETTE ? { width: 1334, height: 800 } : { width: 944, height: 423 }, deviceScaleFactor: TABLETTE ? 2 : 2.55, hasTouch: true, isMobile: true });
    await ctx.addInitScript(instrumenter); await ctx.addInitScript(()=>{try{localStorage.setItem('voyages-attente','non')}catch(e){}}); // ce qu'on mesure est le module, pas son écran d'attente
    const page = await ctx.newPage(), vus = new Map(), erreurs = []; let ou = 'ouverture', ouvertes = 0, absentes = [];
    const noter = (x) => { const t = x.text(); if (t.startsWith('LIMITE ') && !vus.has(t.slice(7))) vus.set(t.slice(7), ou); };
    page.on('console', noter); page.on('pageerror', (e) => erreurs.push(String(e.message).slice(0, 120)));
    page.on('worker', (w) => { w.on('console', noter); w.evaluate(instrumenter).catch(() => {}); });
    try {
      await page.goto('file://' + (m === 'boutique' ? path.join(racine, 'index.html') : path.join(modules, m, 'index.html')), { timeout: 60000 });
      await page.waitForTimeout(8000);
      for (const s of scenes[m] || []) { ou = s.nom; for (const a of s.avant || []) { await toucher(page, a); await page.waitForTimeout(600); } if (await toucher(page, s.c)) { ouvertes++; await page.waitForTimeout(3500); } else absentes.push(s.nom); }
    } catch (e) { erreurs.push(String(e.message).split('\n')[0].slice(0, 160)); }
    total += vus.size;
    console.log((vus.size ? 'DÉPASSE ' : 'ok      ') + m + ' · ' + ouvertes + ' scène(s)' + (absentes.length ? ' · non ouvertes : ' + absentes.join(', ') : '') + (erreurs.length ? ' · erreurs de page : ' + [...new Set(erreurs)].slice(0, 2).join(' | ') : ''));
    for (const [t, q] of vus) console.log('          ' + t + '   (' + q + ')');
    await ctx.close().catch(() => {});
  };
  await Promise.all([0, 1].map(async () => { while (file.length) await un(file.shift()); }));
  await nav.close(); console.log(total ? total + ' dépassement(s) ou erreur(s) d’allocation.' : 'Rien ne dépasse 4096.'); process.exit(total ? 1 : 0);
})();
