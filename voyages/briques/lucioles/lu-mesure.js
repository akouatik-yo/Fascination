/* Les lucioles — « Mesurer » (page autonome seulement, jamais dans l'application) : les scènes, puis les réglages coupés un à un,
   environ une minute et demie, et un seul tableau lisible d'une capture.
   Pendant la mesure un bandeau dit où l'on en est et les doigts ne touchent plus la scène ; le tableau reste jusqu'à « Fermer ». */
(function () {
  'use strict';
  const trame = () => new Promise(requestAnimationFrame);
  const style = document.createElement('style');
  style.textContent = `#mesurer{position:fixed;right:14px;top:12px;height:36px;min-height:0;padding:0 14px;font-size:13px;opacity:.82;z-index:4}
   .debut #mesurer,.pose #mesurer{display:none}
   #garde{position:fixed;inset:0;z-index:19;touch-action:none}
   #bandeau{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:21;max-width:92vw;box-sizing:border-box;padding:9px 18px;border-radius:12px;background:#0c131c;color:#e8eedc;font:14px/1.45 system-ui;text-align:center;border:1px solid #ffffff55}
   #bandeau progress{display:block;width:100%;height:6px;margin-top:6px}
   #tableau{position:fixed;inset:2% 6%;overflow:auto;padding:8px 16px;background:#0c131cf6;color:#e8eedc;border-radius:14px;font:12px/1.42 system-ui;z-index:20;text-align:left}
   #tableau table{border-collapse:collapse;width:100%}#tableau td,#tableau th{padding:0 12px 0 0;text-align:left;border-bottom:1px solid #ffffff14}#tableau td:nth-child(n+3){font-variant-numeric:tabular-nums}
   #tableau button{position:sticky;bottom:0;float:right;min-height:0;height:30px;padding:0 16px;font-size:13px}
   @media (max-height:520px){#tableau{inset:1% 3%;padding:2px 10px;font-size:9.5px;line-height:1.3}}
   #garde[hidden],#bandeau[hidden],#tableau[hidden]{display:none}`;
  document.head.append(style);
  const b = document.createElement('button'), z = document.createElement('div'), garde = document.createElement('div'), bandeau = document.createElement('div');
  b.id = 'mesurer'; b.textContent = 'Mesurer'; z.id = 'tableau'; z.hidden = true; garde.id = 'garde'; garde.hidden = true; bandeau.id = 'bandeau'; bandeau.hidden = true;
  document.body.append(b, garde, z, bandeau);
  const CLE = 'lucioles-mesures';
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
    encours = true; b.hidden = true; z.hidden = true; garde.hidden = false; bandeau.hidden = false;
    bandeau.textContent = 'La mesure commence…';
    let veille = null; try { veille = await navigator.wakeLock.request('screen'); } catch (e) { /* pas permis depuis un fichier */ }
    const gl = B.N.gl, X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), res = [];
    /* le temps de la carte : une question par image, lue quand la réponse arrive */
    let file = [], carte = [], ouverte = null;
    LU.sonde = !X ? null : (debut) => { if (debut) { if (file.length < 8) { ouverte = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, ouverte); } } else if (ouverte) { gl.endQuery(X.TIME_ELAPSED_EXT); file.push(ouverte); ouverte = null; }
      while (file.length && gl.getQueryParameter(file[0], gl.QUERY_RESULT_AVAILABLE)) { const q = file.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) carte.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
    const toile = document.getElementById('scene');
    let perdue = false;
    const perte = (e) => { e.preventDefault(); perdue = true; };
    toile.addEventListener('webglcontextlost', perte);
    const tete = () => toile.width + ' × ' + toile.height + ' · écran ' + innerWidth + ' × ' + innerHeight + (X ? '' : ' · temps de carte non disponible');
    /* le tableau : entier, partiel ou avec la raison de l'arrêt ; on le garde aussi dans la page */
    const montrer = (note) => {
      z.innerHTML = '<table><tr><th>scène</th><th>réglage</th><th>déf.</th><th>image (ms)</th><th>95 %</th><th>images/s</th><th>carte (ms)</th><th>calcul (ms)</th></tr>' + res.map((l) => '<tr>' + l.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>' + tete() + (note ? ' · ' + note : '') + '<button>Fermer</button>';
      z.querySelector('button').onclick = () => { z.hidden = true; };
      z.hidden = false;
    };
    let arret = '';
    try {
    for (const [nom, reglage, poser, q, sans] of ESSAIS) {
      if (perdue) { arret = 'la carte graphique a lâché à l’essai « ' + res[res.length - 1].slice(0, 2).join(', ') + ' »'; break; }
      bandeau.innerHTML = 'Mesure ' + (res.length + 1) + ' sur ' + ESSAIS.length + ' : ' + nom + ', ' + reglage + '<br>Ne touche à rien : le tableau s’affiche à la fin (une minute et demie environ).<progress max="' + ESSAIS.length + '" value="' + res.length + '"></progress>';
      await trame(); await trame();
      try {
        B.forcer(q); B.N.sans = sans; poser(B);
        let t = performance.now(), js = 0; const t0 = t, d = [];
        while (t - t0 < parEssai || d.length < 5) {
          await trame(); const n = performance.now();
          if (n - t0 > parEssai * 0.3) { if (!d.length) carte = []; d.push(n - t); js += B.mesures.js; }
          t = n; if (t - t0 > 12000) break;
        }
        const n = d.length; d.sort((x, y) => x - y); carte.sort((x, y) => x - y);
        res.push([nom, reglage, B.N.echelle.toFixed(2), d[n >> 1].toFixed(1), d[Math.floor(n * 0.95)].toFixed(1), Math.round(1000 / d[n >> 1]), carte.length ? carte[carte.length >> 1].toFixed(1) : '–', (js / n).toFixed(1)]);
      } catch (e) { res.push([nom, reglage, 'raté', String(e.message || e), '', '', '', '']); }
      try { localStorage.setItem(CLE, JSON.stringify({ quand: new Date().toISOString(), tete: tete(), res })); } catch (e) { /* stockage fermé */ }
    }
    } catch (e) { arret = 'arrêt : ' + String(e.message || e); }
    finally {
      LU.sonde = null; B.N.sans = {}; B.forcer(0);
      try { B.aller('vallee'); } catch (e) { arret = arret || 'arrêt : ' + String(e.message || e); }
      toile.removeEventListener('webglcontextlost', perte);
      if (veille) veille.release().catch(() => {});
      garde.hidden = true; bandeau.hidden = true; b.hidden = false; encours = false;
    }
    montrer(arret);
    return res;
  }
  b.onclick = () => mesurer().catch((e) => { encours = false; garde.hidden = true; bandeau.hidden = true; b.hidden = false; z.textContent = 'La mesure a échoué : ' + String(e.message || e); z.hidden = false; z.onclick = () => { z.hidden = true; }; });
  window.LUMesure = { mesurer };
})();
