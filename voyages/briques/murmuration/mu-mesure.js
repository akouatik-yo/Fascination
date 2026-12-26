/* La murmuration : le petit bouton « Mesurer ». Neuf situations l'une après l'autre (80 s), un tableau, une seule capture. */
(function () {
  'use strict';
  const MU = window.MU;
  if (!MU) return;
  const trame = () => new Promise(requestAnimationFrame);
  const style = document.createElement('style');
  style.textContent = `#mesurer{position:fixed;left:8px;bottom:8px;height:30px;padding:0 11px;font-size:11px;opacity:.55;z-index:7}
   body.vol #mesurer,body.spectacle #mesurer,body.finj #mesurer,body.review #mesurer{display:none}
   #tableau{position:fixed;inset:6% 8%;overflow:auto;padding:14px;background:#14101af2;color:#fff4df;border-radius:14px;font:13px/1.5 system-ui;z-index:20;text-align:left}
   #tableau td,#tableau th{padding:1px 10px 1px 0;text-align:left}`;
  document.head.append(style);
  const b = document.createElement('button'), z = document.createElement('div');
  b.id = 'mesurer'; b.textContent = 'Mesurer'; z.id = 'tableau'; z.hidden = true;
  document.body.append(b, z);
  let encours = false;
  const verger = () => MU.lieux.verger, pre = () => MU.lieux.pre;
  function dessous() {
    const c = MU.nuee().center;
    MU.vue([c[0] * 0.6, 2, c[2] + 62], [c[0], c[1] * 0.75, c[2]], 0.85);
  }
  const ESSAIS = [
    ['marais, à l’ouverture', () => MU.aller('marais')],
    ['dessous la nuée', () => 0, dessous],
    ['vol avec eux', () => { MU.vue(); window.MUVol && MUVol.entrer({ montre: true }); }],
    ['plage', () => { window.MUVol && MUVol.sortir(); MU.aller('plage'); }],
    ['verger', async () => { MU.aller('verger'); await verger().charger(); verger().cadrer('verger', true); }],
    ['branche', () => verger().cadrer('branche', true)],
    ['envol au verger', () => { verger().cadrer('verger', true); verger().clap(); }],
    ['pré d’automne', async () => { MU.aller('pre'); await pre().charger(); }],
    ['vague du pré', () => pre().envol(0, -45, false)],
  ];
  async function mesurer(total = 80) {
    if (encours) return null;
    encours = true;
    const res = [], part = (total * 1000) / ESSAIS.length;
    window.MUVol && MUVol.finSurvol();
    for (const [nom, poser, chaque] of ESSAIS) {
      z.hidden = false; z.textContent = 'mesure : ' + nom + '…';
      try {
        await poser();
        let t = performance.now();
        const t0 = t, d = [];
        /* les premières images (décodage, nuanceurs) sont laissées de côté */
        while (t - t0 < part || d.length < 5) {
          if (chaque) chaque();
          z.hidden = true;
          await trame();
          const n = performance.now();
          if (n - t0 > part * 0.3) d.push(n - t);
          t = n;
        }
        d.sort((x, y) => x - y);
        const med = d[d.length >> 1];
        res.push([nom, med.toFixed(1), d[Math.floor(d.length * 0.95)].toFixed(1), Math.round(1000 / med)]);
      } catch (e) { res.push([nom, 'raté', String(e.message || e), '']); }
      if (chaque) MU.vue();
    }
    window.MUVol && MUVol.sortir();
    MU.aller('marais');
    const c = document.getElementById('scene'), N = MU.nuee();
    const tete = c.width + ' × ' + c.height + ' · écran ' + innerWidth + ' × ' + innerHeight + ' · ' + N.n + ' oiseaux';
    z.innerHTML = '<table><tr><th>situation</th><th>image (ms)</th><th>95 %</th><th>images/s</th></tr>' + res.map((l) => '<tr>' + l.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>' + tete + ' · touche pour fermer';
    z.hidden = false;
    try { localStorage.setItem('murmuration-mesures', JSON.stringify({ quand: new Date().toISOString(), tete, res })); } catch (e) { /* stockage fermé */ }
    encours = false;
    return res;
  }
  b.onclick = () => mesurer();
  z.onclick = () => { if (!encours) z.hidden = true; };
  window.MUMesure = { mesurer };
})();
