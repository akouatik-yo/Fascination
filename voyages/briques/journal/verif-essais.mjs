/* Vérifie les essais automatiques dans une application assemblée AVEC le journal (VOYAGES_JOURNAL=1, VOYAGES_ASSEMBLER_OUT=/dossier).
     VOYAGES_WWW=/dossier node verif-essais.mjs blanc 1 2 …      chaque étape est ouverte, sans attendre ni jouer les gestes : tous les boutons existent-ils ?
     VOYAGES_WWW=/dossier node verif-essais.mjs jouer 3 [allure]  un parcours entier (allure 0.5 : temps de mesure divisés par deux) ; SORTIE=/dossier garde l'export
     VOYAGES_WWW=/dossier node verif-essais.mjs pannes            gel, page morte, rechargement, pause, arrêt
   ECRAN=390x844 : autre écran ; DENSITE=1 : densité de pixels (0.5 par défaut, 0.3 à blanc) ; QUESTIONS=1 : les cartes sont posées et reçoivent une réponse. Rendu logiciel : les cadences ne valent rien ici. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const WWW = process.env.VOYAGES_WWW, SORTIE = process.env.SORTIE || '', [L, H] = (process.env.ECRAN || '1334x800').split('x').map(Number), QUESTIONS = process.env.QUESTIONS === '1';
if (!WWW || !fs.existsSync(path.join(WWW, 'modules/journal/essais.js'))) { console.error('VOYAGES_WWW : une application assemblée avec VOYAGES_JOURNAL=1'); process.exit(1); }
const [quoi = 'blanc', ...reste] = process.argv.slice(2), attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pw.chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
const URL0 = 'file://' + path.join(WWW, 'index.html');
async function ouvrir() { const c = await b.newContext({ viewport: { width: L, height: H }, screen: { width: L, height: H }, deviceScaleFactor: Number(process.env.DENSITE || (quoi === 'blanc' ? 0.3 : 0.5)), hasTouch: true, acceptDownloads: true }), p = await c.newPage(); p.on('pageerror', (e) => { if (/essais|journal/.test(String(e.stack))) console.log('  ! erreur du robot', String(e.stack).slice(0, 300)); }); await p.goto(URL0); await p.waitForFunction(() => window.__VJ && window.BT && document.body.classList.contains('pret'), null, { timeout: 60000 }); return p; }
const lancer = async (p, n, o) => { await p.evaluate(() => { for (const s of document.querySelectorAll('nothing')) s.remove(); return new Promise((ok) => { const f = document.createElement('script'); f.src = 'modules/journal/essais-parcours.js'; f.onload = () => { const g = document.createElement('script'); g.src = 'modules/journal/essais-questions.js'; g.onload = () => { const h = document.createElement('script'); h.src = 'modules/journal/essais.js'; h.onload = ok; document.head.appendChild(h); }; document.head.appendChild(g); }; document.head.appendChild(f); }); }); p.evaluate(([n, o]) => window.__VJ.essais.lancer(n, o), [n, o]).catch(() => {}); await attendre(1500); };
const etat = (p) => p.evaluate(() => (window.__VJ && window.__VJ.essais ? window.__VJ.essais.etat() : null)).catch(() => null);
/* une personne de synthèse : elle répond aux cartes, au doigt */
async function repondre(p) { const h = p.locator('#ve-hote .c button'); try { const n = await h.count(); if (!n) return; const t = await h.allTextContents(); let k = t.findIndex((x) => /★|Reprendre|Continuer|C’est fait/.test(x)); if (k < 0 && t.includes('Valider') && (await p.locator('#ve-hote .c button.on').count())) k = t.indexOf('Valider'); await h.nth(/★/.test(t[k]) ? Math.floor(Math.random() * 5) : Math.max(0, k)).tap({ timeout: 1500 }); } catch (e) { /* la carte s'est refermée */ } }
async function suivre(p, max, chaque) { const f = Date.now() + max; let vu = '', nul = 0; while (Date.now() < f) { await attendre(700); const s = await etat(p); if (!s) { if (++nul > 100) return null; continue; } nul = 0; if (s.fini) return s; if (s.i !== vu) { vu = s.i; if (process.env.BAVARD) console.log('  ', 'p' + s.n, s.i + '/' + s.sur, s.etape, Math.round(s.actif / 1000) + ' s'); } if (QUESTIONS && s.carte) await repondre(p); if (chaque && (await chaque(s)) === false) return s; } return etat(p); }
const resume = (l) => { const t = {}; for (const r of l) t[r.etat || r.genre] = (t[r.etat || r.genre] || 0) + 1; return JSON.stringify(t); };
async function garder(p, n) { const h = await p.evaluate((n) => window.__VJ.essais.rapport(n), n); if (SORTIE) { fs.mkdirSync(SORTIE, { recursive: true }); const f = path.join(SORTIE, `parcours-${String(n).padStart(2, '0')}-${quoi}.html`); fs.writeFileSync(f, h); console.log('  export', f, (h.length / 1048576).toFixed(2) + ' Mo'); } return h; }

if (quoi === 'blanc' || quoi === 'jouer') {
  const numeros = quoi === 'blanc' ? reste.map(Number) : [Number(reste[0])], allure = quoi === 'blanc' ? 0.06 : Number(reste[1] || 1);
  await Promise.all(numeros.map(async (n) => {
    const p = await ouvrir(); await lancer(p, n, { questions: QUESTIONS, allure, mots: ['essai de contrôle'] }); const t = Date.now(), s = await suivre(p, 860000), l = await p.evaluate((n) => window.__VJ.essais.resultats(n), n);
    console.log(`parcours ${n} : ${s && s.fini ? 'fini' : 'PAS FINI'} en ${Math.round((Date.now() - t) / 1000)} s · ${resume(l)}`);
    for (const r of l) if (/introuvable|bloquée|plantage|erreur/.test(r.etat) || r.constats && r.constats.some((c) => !/image-|noir|sans-|floue/.test(c.type))) console.log('   ', r.m + (r.hash ? '#' + r.hash : ''), '›', r.nom, ':', r.etat, r.texte || '', (r.constats || []).map((c) => c.type + ' ' + c.texte).join(' | ').slice(0, 260));
    await garder(p, n);
  }));
} else if (quoi === 'pannes') {
  const p = await ouvrir(), n = Number(reste[0] || 6), dit = (ok, t) => console.log((ok ? 'VU    ' : 'RATÉ  ') + t), faits = {};
  await lancer(p, n, { questions: false, allure: 0.4 });
  const cadre = () => p.frames().find((f) => /modules\/(?!journal)[a-z]+\/index/.test(f.url()));
  await suivre(p, 600000, async (s) => {
    if (s.i >= 2 && !faits.gel && cadre()) { faits.gel = s.i; await cadre().evaluate(() => { setTimeout(() => { const f = performance.now() + 4000; while (performance.now() < f) { /* gel */ } }, 30); }).catch(() => {}); }
    else if (s.i >= 4 && !faits.pause && cadre()) { faits.pause = s.i; await p.touchscreen.tap(L * 0.5, H * 0.3); await attendre(700); const q = await etat(p); dit(q && q.pause === 'toucher', 'un toucher de la personne met en pause'); await repondre(p); await attendre(800); const z = await etat(p); dit(z && !z.pause, 'la reprise'); }
    else if (s.i >= 6 && !faits.recharge) { faits.recharge = s.i; await p.reload().catch(() => {}); await attendre(3000); }
    else if (s.i >= 8 && !faits.morte && cadre()) { faits.morte = s.i; await cadre().evaluate(() => { window.stop && 0; window.addEventListener('message', (e) => e.stopImmediatePropagation(), true); Object.defineProperty(window, 'parent', { value: { postMessage() {} } }); }).catch(() => {}); await cadre().evaluate(() => { document.open(); document.write('page morte'); document.close(); }).catch(() => {}); }
    else if (s.i >= 10 && !faits.arret) { faits.arret = s.i; await p.locator('#ve-hote .b button', { hasText: 'Arrêter' }).tap({ timeout: 5000 }).catch((e) => console.log(String(e).slice(0, 120))); }
  });
  const l = await p.evaluate((n) => window.__VJ.essais.resultats(n), n), s = await etat(p);
  dit(l.some((r) => (r.phases || []).some((q) => q.m && q.m.pire > 3500)), 'le gel de 4 s : ' + l.filter((r) => (r.phases || []).some((q) => q.m && q.m.pire > 3500)).map((r) => r.nom).join(', '));
  dit(l.some((r) => r.etat === 'plantage'), 'le rechargement : ' + l.filter((r) => r.etat === 'plantage').map((r) => r.nom + ', ' + r.texte).join(' ; '));
  dit(l.some((r) => r.etat === 'bloquée'), 'la page morte : ' + l.filter((r) => r.etat === 'bloquée').map((r) => r.nom + ', ' + r.texte).join(' ; '));
  dit(!!(s && s.fini), 'l’arrêt demandé, étape ' + (s && s.i)); await garder(p, n);
}
await b.close();
