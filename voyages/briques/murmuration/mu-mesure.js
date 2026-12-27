/* La murmuration : « Mesurer » (page autonome seulement ; index.html ne le charge pas, l'application ne l'a donc pas).
   Trois situations, chacune avec les réglages coupés un à un, 1,5 s chacun : un seul tableau, une seule capture, moins de deux minutes.
   Colonnes : durée d'une image (médiane, ms), temps de la carte (ms, si le navigateur sait le chronométrer), temps de calcul (ms). */
(function () {
  'use strict';
  const MU = window.MU;
  if (!MU) return;
  const trame = () => new Promise(requestAnimationFrame), dodo = (ms) => new Promise((f) => setTimeout(f, ms));
  const style = document.createElement('style');
  style.textContent = `#mesurer{position:fixed;left:8px;bottom:8px;height:30px;padding:0 11px;font-size:11px;opacity:.55;z-index:7}
   body.vol #mesurer,body.spectacle #mesurer,body.finj #mesurer,body.review #mesurer{display:none}
   #tableau{position:fixed;inset:2% 6%;overflow:auto;padding:10px 14px;background:#14101af2;color:#fff4df;border-radius:14px;font:12px/1.28 system-ui;z-index:20;text-align:left}
   #tableau table{display:inline-table;vertical-align:top;margin-right:22px;border-collapse:collapse}
   #tableau td,#tableau th{padding:0 8px 0 0;text-align:left;white-space:nowrap}
   #mesure-suivi{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:21;background:#000a;color:#fff;font:12px system-ui;padding:3px 10px;border-radius:8px}`;
  document.head.append(style);
  const b = document.createElement('button'), z = document.createElement('div'), suivi = document.createElement('div');
  b.id = 'mesurer'; b.textContent = 'Mesurer'; z.id = 'tableau'; z.hidden = true; suivi.id = 'mesure-suivi'; suivi.hidden = true;
  document.body.append(b, z, suivi);
  let encours = false;
  const pre = () => MU.lieux.pre;
  /* un maillage caché par sa matière : le module remet lui-même `visible` à chaque image */
  const cacher = (liste) => { liste.forEach((m) => (m.material.visible = false)); return () => liste.forEach((m) => (m.material.visible = true)); };
  const P = () => pre().etat().M;
  const nuee = () => {
    const tous = MU.scene.children.filter((o) => o.material);
    return { fond: tous.filter((o) => o.material.uniforms?.photo), grain: tous.filter((o) => o.material.uniforms?.suite), oiseaux: tous.filter((o) => !o.material.uniforms?.photo && !o.material.uniforms?.suite) };
  };
  const definitions = [['définition 0,85', 0.85], ['définition 0,7', 0.7], ['définition 0,5', 0.5]].map(([n, f]) => [n, () => (MU.definition(f), () => MU.definition(0))]);
  const tout = (liste) => () => { const r = liste.map((f) => f()); return () => r.reverse().forEach((f) => f()); };
  const SCENES = [
    ['pré d’automne', async () => { MU.aller('pre'); await pre().charger(); }, [
      ['comme aujourd’hui'],
      ['sans oiseaux', () => cacher(P().troupe.maillages)],
      ['sans mouchetures', () => { const u = P().troupe.uniforms.mouche; u.value = 0; return () => (u.value = 1); }],
      ['sans herbe', () => cacher([P().maillages.herbe])],
      ['sans ombres', () => cacher([P().maillages.ombres])],
      ['sans le fond peint', () => cacher([P().maillages.fond])],
      ...definitions,
      ['sans mouchetures ni ombres, 0,7', tout([() => { const u = P().troupe.uniforms.mouche; u.value = 0; return () => (u.value = 1); }, () => cacher([P().maillages.ombres]), () => (MU.definition(0.7), () => MU.definition(0))])],
    ]],
    ['marais', () => MU.aller('marais'), [
      ['comme aujourd’hui'],
      ['sans oiseaux en volume', () => cacher(nuee().oiseaux)],
      ['sans le grain lointain', () => cacher(nuee().grain)],
      ['sans le paysage', () => cacher(nuee().fond)],
      ...definitions,
    ]],
    ['voler avec eux', () => { MU.aller('marais'); window.MUVol && MUVol.entrer({ montre: true }); }, [
      ['comme aujourd’hui'],
      ['sans oiseaux en volume', () => cacher(nuee().oiseaux)],
      ['définition 0,7', definitions[1][1]],
    ]],
  ];
  /* calcul : la durée des fonctions d'image ; carte : le chronomètre du navigateur autour de chaque dessin */
  const gl = () => MU.rendu.getContext();
  async function chrono(duree) {
    const g = gl(), ext = g.getExtension('EXT_disjoint_timer_query_webgl2'), file = [], cartes = [], calculs = [], images = [];
    const raf = window.requestAnimationFrame, dessiner = MU.rendu.render;
    let calcul = 0;
    window.requestAnimationFrame = (f) => raf.call(window, (t) => { const d = performance.now(); f(t); calcul += performance.now() - d; });
    if (ext) MU.rendu.render = function (s, c) {
      const q = g.createQuery();
      g.beginQuery(ext.TIME_ELAPSED_EXT, q); dessiner.call(this, s, c); g.endQuery(ext.TIME_ELAPSED_EXT); file.push(q);
    };
    const t0 = performance.now();
    let t = await new Promise((f) => raf.call(window, f));
    try {
      while (performance.now() - t0 < duree || images.length < 4) {
        calcul = 0;
        const n = await new Promise((f) => raf.call(window, f));
        images.push(n - t); calculs.push(calcul); t = n;
        while (file.length && g.getQueryParameter(file[0], g.QUERY_RESULT_AVAILABLE)) {
          const q = file.shift();
          if (!g.getParameter(ext.GPU_DISJOINT_EXT)) cartes.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6);
          g.deleteQuery(q);
        }
      }
    } finally {
      window.requestAnimationFrame = raf; MU.rendu.render = dessiner; file.forEach((q) => g.deleteQuery(q));
    }
    const med = (a) => (a.length ? a.sort((x, y) => x - y)[a.length >> 1] : NaN);
    return [med(images), med(cartes), med(calculs)];
  }
  async function mesurer(parReglage = 1500) {
    if (encours) return null;
    encours = true;
    b.hidden = true; z.hidden = true; suivi.hidden = false;
    const res = [], n1 = (x) => (Number.isFinite(x) ? x.toFixed(x < 100 ? 1 : 0) : '–');
    window.MUVol && MUVol.finSurvol();
    MU.definition(1);
    for (const [scene, poser, reglages] of SCENES) {
      const lignes = [];
      res.push([scene, lignes]);
      try {
        window.MUVol && MUVol.sortir(); MU.definition(1);
        await poser();
        await dodo(scene === 'voler avec eux' ? 4500 : 1200);
        for (const [nom, mettre] of reglages) {
          suivi.textContent = 'mesure : ' + scene + ', ' + nom;
          let remettre = null;
          try {
            remettre = mettre ? mettre() : null;
            await dodo(350);
            lignes.push([nom, ...(await chrono(parReglage)).map(n1)]);
          } catch (e) { lignes.push([nom, 'raté', String(e.message || e).slice(0, 40), '']); }
          if (remettre) remettre();
          MU.definition(1);
        }
      } catch (e) { lignes.push(['raté', String(e.message || e).slice(0, 60), '', '']); }
    }
    window.MUVol && MUVol.sortir();
    MU.definition(0);
    MU.aller('marais');
    const c = document.getElementById('scene');
    const carte = gl().getExtension('EXT_disjoint_timer_query_webgl2') ? '' : ' · carte non chronométrée par ce navigateur';
    const tete = 'La Murmuration · toile ' + c.width + ' × ' + c.height + ' · écran ' + innerWidth + ' × ' + innerHeight + ' × ' + (+devicePixelRatio.toFixed(2)) + carte;
    z.innerHTML = '<p>' + tete + ' · ms par image (33 = 30 images/s), « définition 1 » = comme aujourd’hui au départ</p>' +
      res.map(([s, l]) => '<table><tr><th>' + s + '</th><th>image</th><th>carte</th><th>calcul</th></tr>' + l.map((x) => '<tr>' + x.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</table>').join('') + '<p>Fais une capture, puis touche pour fermer.</p>';
    z.hidden = false; suivi.hidden = true; b.hidden = false;
    try { localStorage.setItem('murmuration-mesures', JSON.stringify({ quand: new Date().toISOString(), tete, res })); } catch (e) { /* stockage fermé */ }
    encours = false;
    return res;
  }
  b.onclick = () => mesurer();
  z.onclick = () => { if (!encours) z.hidden = true; };
  window.MUMesure = { mesurer };
})();
