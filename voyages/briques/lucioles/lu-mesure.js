/* Les lucioles — « Mesurer » (page autonome seulement, jamais dans l'application) : les scènes, puis les réglages coupés un à un,
   environ une minute et quart, et un seul tableau lisible d'une capture. */
(function () {
  'use strict';
  const trame = () => new Promise(requestAnimationFrame);
  const style = document.createElement('style');
  style.textContent = `#mesurer{position:fixed;right:14px;top:12px;height:30px;min-height:0;padding:0 11px;font-size:11px;opacity:.4;z-index:4}
   .debut #mesurer,.pose #mesurer{display:none}
   #tableau{position:fixed;inset:2% 6%;overflow:auto;padding:8px 16px;background:#0c131cf6;color:#e8eedc;border-radius:14px;font:12px/1.42 system-ui;z-index:20;text-align:left}
   #tableau table{border-collapse:collapse;width:100%}#tableau td,#tableau th{padding:0 12px 0 0;text-align:left;border-bottom:1px solid #ffffff14}#tableau td:nth-child(n+3){font-variant-numeric:tabular-nums}`;
  document.head.append(style);
  const b = document.createElement('button'), z = document.createElement('div');
  b.id = 'mesurer'; b.textContent = 'Mesurer'; z.id = 'tableau'; z.hidden = true;
  document.body.append(b, z);
  let encours = false;
  const vallee = (B) => { B.aller('vallee'); B.passer(); B.V.fermer(); };
  /* scène, réglage, mise en place, définition (0 : le palier automatique), ce qu'on coupe */
  const ESSAIS = [
    ['la feuille', 'tel quel', (B) => { B.aller('vallee'); B.placer(2.0); }, 0, {}],
    ['la feuille s’efface', 'tel quel', (B) => B.placer(7.0), 0, {}],
    ['la vallée', 'palier automatique', (B) => { vallee(B); B.avance(14); }, 0, {}],
    ['la vallée', 'pleine définition', vallee, 1, {}],
    ['la vallée', 'définition 0,87', vallee, 0.87, {}],
    ['la vallée', 'définition 0,74', vallee, 0.74, {}],
    ['la vallée', 'définition 0,62', vallee, 0.62, {}],
    ['la vallée', 'pleine, sans le tri des cachés', vallee, 1, { tri: 1 }],
    ['la vallée', 'pleine, sans haie ni herbes', vallee, 1, { plantes: 1 }],
    ['la vallée', 'pleine, sans premier plan', vallee, 1, { devant: 1 }],
    ['la vallée', 'pleine, sans lueurs au sol', vallee, 1, { taches: 1 }],
    ['la vallée', 'pleine, sans insectes posés', vallee, 1, { betes: 1 }],
    ['la haie ouverte', 'pleine définition', (B) => { vallee(B); B.V.doigt('bas', 815, 540, 99, B.t); B.V.doigt('haut', 815, 540, 99, B.t); B.avance(1.5); }, 1, {}],
    ['la haie ouverte', 'définition 0,74', () => {}, 0.74, {}],
    ['l’arbre', 'palier automatique', (B) => { B.aller('arbre'); B.avance(14); }, 0, {}],
    ['l’arbre', 'pleine définition', () => {}, 1, {}],
    ['l’arbre', 'définition 0,74', () => {}, 0.74, {}],
    ['le chemin, de près', 'tel quel', (B) => { B.aller('chemin'); B.avance(18); }, 0, {}],
    ['le chemin, de près', 'sans insectes', () => {}, 0, { betes: 1 }],
    ['le chemin, au loin', 'tel quel', (B) => B.avance(45), 0, {}],
    ['longue pose, vallée', 'tel quel', (B) => { vallee(B); B.commencerPose(30); }, 0, {}],
    ['longue pose, arbre', 'tel quel', (B) => { B.aller('arbre'); B.avance(14); B.commencerPose(30); }, 0, {}],
  ];
  async function mesurer(parEssai = 2600) {
    const B = LU.banc;
    if (encours || !B) return null;
    encours = true;
    const gl = B.N.gl, X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), res = [];
    /* le temps de la carte : une question par image, lue quand la réponse arrive */
    let file = [], carte = [], ouverte = null;
    LU.sonde = !X ? null : (debut) => { if (debut) { if (file.length < 8) { ouverte = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, ouverte); } } else if (ouverte) { gl.endQuery(X.TIME_ELAPSED_EXT); file.push(ouverte); ouverte = null; }
      while (file.length && gl.getQueryParameter(file[0], gl.QUERY_RESULT_AVAILABLE)) { const q = file.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) carte.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
    for (const [nom, reglage, poser, q, sans] of ESSAIS) {
      z.hidden = false; z.textContent = 'mesure ' + (res.length + 1) + ' / ' + ESSAIS.length + ' : ' + nom + ', ' + reglage + '…'; await trame(); await trame();
      try {
        B.forcer(q); B.N.sans = sans; poser(B); z.hidden = true;
        let t = performance.now(), js = 0; const t0 = t, d = [];
        while (t - t0 < parEssai || d.length < 5) {
          await trame(); const n = performance.now();
          if (n - t0 > parEssai * 0.3) { if (!d.length) carte = []; d.push(n - t); js += B.mesures.js; }
          t = n; if (t - t0 > 12000) break;
        }
        const n = d.length; d.sort((x, y) => x - y); carte.sort((x, y) => x - y);
        res.push([nom, reglage, B.N.echelle.toFixed(2), d[n >> 1].toFixed(1), d[Math.floor(n * 0.95)].toFixed(1), Math.round(1000 / d[n >> 1]), carte.length ? carte[carte.length >> 1].toFixed(1) : '–', (js / n).toFixed(1)]);
      } catch (e) { res.push([nom, reglage, 'raté', String(e.message || e), '', '', '', '']); }
    }
    LU.sonde = null; B.N.sans = {}; B.forcer(0); B.aller('vallee');
    const c = document.getElementById('scene'), tete = c.width + ' × ' + c.height + ' · écran ' + innerWidth + ' × ' + innerHeight + (X ? '' : ' · temps de carte non disponible');
    z.innerHTML = '<table><tr><th>scène</th><th>réglage</th><th>déf.</th><th>image (ms)</th><th>95 %</th><th>images/s</th><th>carte (ms)</th><th>calcul (ms)</th></tr>' + res.map((l) => '<tr>' + l.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>' + tete + ' · touche pour fermer';
    z.hidden = false;
    try { localStorage.setItem('lucioles-mesures', JSON.stringify({ quand: new Date().toISOString(), tete, res })); } catch (e) { /* stockage fermé */ }
    encours = false;
    return res;
  }
  b.onclick = () => mesurer();
  z.onclick = () => { if (!encours) z.hidden = true; };
  window.LUMesure = { mesurer };
})();
