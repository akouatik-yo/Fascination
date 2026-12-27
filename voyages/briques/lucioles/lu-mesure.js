/* Les lucioles — le petit bouton « Mesurer » : huit situations l'une après l'autre (80 s), un tableau, une seule capture. */
(function () {
  'use strict';
  const trame = () => new Promise(requestAnimationFrame);
  const style = document.createElement('style');
  style.textContent = `#mesurer{position:fixed;right:14px;top:12px;height:30px;min-height:0;padding:0 11px;font-size:11px;opacity:.4;z-index:4}
   .debut #mesurer,.pose #mesurer{display:none}
   #tableau{position:fixed;inset:6% 8%;overflow:auto;padding:14px;background:#0c131cf2;color:#e8eedc;border-radius:14px;font:13px/1.5 system-ui;z-index:20;text-align:left}
   #tableau td,#tableau th{padding:1px 14px 1px 0;text-align:left}`;
  document.head.append(style);
  const b = document.createElement('button'), z = document.createElement('div');
  b.id = 'mesurer'; b.textContent = 'Mesurer'; z.id = 'tableau'; z.hidden = true;
  document.body.append(b, z);
  let encours = false;
  const ESSAIS = [
    ['la vallée', (B) => { B.aller('vallee'); B.passer(); B.avance(20); }],
    ['la haie ouverte', (B) => { B.V.doigt('bas', 815, 540, 99, B.t); B.V.doigt('haut', 815, 540, 99, B.t); B.avance(1.5); }],
    ['le village éteint', (B) => { B.V.fermer(); for (const l of LU.village.L) LU.village.toucher(l.x, l.y, 5); B.avance(20); }],
    ['l’arbre, le désordre', (B) => B.aller('arbre')],
    ['l’arbre, le chœur', (B) => B.avance(20)],
    ['le chemin, tout près', (B) => { B.aller('chemin'); B.avance(8); }],
    ['le chemin, au loin', (B) => B.avance(60)],
    ['longue pose dans l’arbre', (B) => { B.aller('arbre'); B.avance(18); B.commencerPose(30); }],
  ];
  async function mesurer(total = 80) {
    const B = LU.banc;
    if (encours || !B) return null;
    encours = true;
    const res = [], part = (total * 1000) / ESSAIS.length, villes = LU.village.L.map((l) => l.on);
    for (const [nom, poser] of ESSAIS) {
      z.hidden = false; z.textContent = 'mesure : ' + nom + '…';
      try {
        poser(B);
        let t = performance.now();
        const t0 = t, d = []; let js = 0;
        /* les premières images (textures, nuanceurs) sont laissées de côté */
        while (t - t0 < part || d.length < 5) {
          z.hidden = true;
          await trame();
          const n = performance.now();
          if (n - t0 > part * 0.3) { d.push(n - t); js += B.mesures.js; }
          t = n;
        }
        const n = d.length; d.sort((x, y) => x - y);
        const med = d[n >> 1];
        res.push([nom, med.toFixed(1), d[Math.floor(n * 0.95)].toFixed(1), Math.round(1000 / med), (js / n).toFixed(1)]);
      } catch (e) { res.push([nom, 'raté', String(e.message || e), '', '']); }
    }
    LU.village.L.forEach((l, i) => { if (l.on !== villes[i]) LU.village.toucher(l.x, l.y, 5); });
    B.aller('vallee');
    const c = document.getElementById('scene');
    const tete = c.width + ' × ' + c.height + ' · écran ' + innerWidth + ' × ' + innerHeight;
    z.innerHTML = '<table><tr><th>situation</th><th>image (ms)</th><th>95 %</th><th>images/s</th><th>calcul (ms)</th></tr>' + res.map((l) => '<tr>' + l.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>' + tete + ' · touche pour fermer';
    z.hidden = false;
    try { localStorage.setItem('lucioles-mesures', JSON.stringify({ quand: new Date().toISOString(), tete, res })); } catch (e) { /* stockage fermé */ }
    encours = false;
    return res;
  }
  b.onclick = () => mesurer();
  z.onclick = () => { if (!encours) z.hidden = true; };
  window.LUMesure = { mesurer };
})();
