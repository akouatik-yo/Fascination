/* La murmuration : « Une journée », spectacle d'environ quatre minutes et demie. Pré du matin, envol, convergence au
   marais, grand ballet, faucon, vol avec eux, dortoir, silence, une étoile. Fondus par un voile de couleur, jamais noir.
   Un toucher rend la main là où l'on est. */
(function () {
  'use strict';
  const MU = window.MU;
  if (!MU || !window.MUVol) return;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
  const doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };

  const style = document.createElement('style');
  style.textContent = `#voile,#etoile{position:fixed;pointer-events:none;opacity:0;z-index:4}
   #voile{inset:0;transition:opacity 1.3s ease-in-out;background:linear-gradient(#8d7490,#f0a25f 70%,#4a2c22)}
   #etoile{left:31%;top:17%;width:5px;height:5px;margin:-2px;border-radius:50%;background:#fff8e6;box-shadow:0 0 6px 2px #ffe9bcb0,0 0 22px 7px #ffdca044;transition:opacity 4s}
   body.spectacle #ui{visibility:hidden}
   #finj{position:fixed;left:0;right:0;bottom:calc(var(--mn-bas,0px) + max(16px,env(safe-area-inset-bottom)));display:none;justify-content:center;gap:10px;z-index:6}
   body.finj #finj{display:flex} body.finj #ui{visibility:hidden}
   #finj button{color:#fff4df;background:#211d21d0;border:1px solid #fff3;border-radius:26px;height:46px;padding:0 18px;font:500 14px system-ui}`;
  document.head.append(style);
  const el = (id, parent) => { const d = document.createElement('div'); d.id = id; (parent || document.body).append(d); return d; };
  const voile = el('voile'), etoile = el('etoile'), fin = el('finj');
  const bouton = (id, texte, ou, f) => { const b = document.createElement('button'); b.id = id; b.textContent = texte; b.onclick = f; ou.append(b); return b; };
  bouton('rejouer', 'Rejouer', fin, () => lancer());
  bouton('fin-rive', 'Rive', fin, () => revenir());
  const bJ = bouton('journee', 'Une journée', MU.$('#live'), () => lancer());

  let J = null, nuit = false;
  /* la caméra depuis la rive : [t, x, y, z, hauteur visée (part de celle de la nuée), zoom] */
  const PLANS = [
    [46, 0, 3, 168, 0.55, 0.9], [78, 0, 3, 160, 0.75, 1], [100, 14, 2, 128, 0.8, 1], [122, -22, 2, 92, 0.95, 0.9],
    [138, 4, 2, 150, 0.8, 1], [163, 16, 2, 134, 0.8, 1.05], [186, 0, 3, 155, 0.7, 1], [208, -10, 3, 132, 0.45, 1.05],
    [232, -18, 2.4, 92, 0.12, 1.2], [262, -20, 2.2, 80, 0.16, 1.25],
  ];
  const vis = { x: 0, y: 30, z: 0 }, P = [0, 0, 0], R = [0, 0, 0];
  function rive(t, dt) {
    let i = 0;
    while (i < PLANS.length - 2 && t > PLANS[i + 1][0]) i++;
    const a = PLANS[i], b = PLANS[i + 1], k = doux((t - a[0]) / (b[0] - a[0]));
    const N = MU.nuee(), c = N.center, q = 1 - Math.exp(-dt / 2.5);
    if (N.air > 300) { vis.x += (c[0] * 0.7 - vis.x) * q; vis.y += (c[1] - vis.y) * q; vis.z += (c[2] * 0.6 - vis.z) * q; }
    for (let j = 0; j < 3; j++) P[j] = lerp(a[1 + j], b[1 + j], k);
    const part = lerp(a[4], b[4], k);
    R[0] = vis.x; R[2] = vis.z; R[1] = 2 + Math.max(4, vis.y * part);
    const z = lerp(a[5], b[5], k);
    MU.vue(P, R, window.MUFaucon ? MUFaucon.cadrer(R, z) : z);
  }

  /* des troupes qui arrivent de tous les côtés */
  const ARRIVEES = [[47, -105, 30, 20], [50, 110, 40, -10], [53, -90, 52, -45], [56, 95, 26, 45], [59, -115, 46, 10], [63, 80, 55, -60], [67, -80, 36, 50], [72, 120, 48, 15]];
  const arriver = (x, y, z) => MU.nuee().add(600, { x, y, z });

  function voiler(oui) { voile.style.opacity = oui ? '1' : '0'; }
  function marais() {
    MU.aller('marais');
    MU.soiree({ nouvelle: true, heure: 0.16, figer: true, faucon: 0 });
    const N = MU.nuee();
    N.n = Math.min(N.n, 900); N.auto = false;
    vis.x = 0; vis.y = 34; vis.z = 0;
  }
  /* le faucon vise le plus épais de la nuée, un peu en avant : le trou s'y voit */
  function attaquer() {
    const N = MU.nuee(), cases = new Map();
    let mieux = null;
    for (let i = 0; i < N.n; i += 3) {
      if (N.rest[i]) continue;
      const k = Math.floor(N.x[i] / 10) + ',' + Math.floor(N.y[i] / 10) + ',' + Math.floor(N.z[i] / 10);
      const c = cases.get(k) || cases.set(k, [0, 0, 0, 0]).get(k);
      c[0]++; c[1] += N.x[i] + 1.6 * N.u[i]; c[2] += N.y[i]; c[3] += N.z[i] + 1.6 * N.w[i];
      if (!mieux || c[0] > mieux[0]) mieux = c;
    }
    mieux && MU.soiree({ faucon: [mieux[1] / mieux[0], mieux[2] / mieux[0], mieux[3] / mieux[0]] });
  }
  const ETAPES = [
    [0, () => { MU.aller('pre'); }],
    [30, () => MU.lieux.pre.envol && MU.lieux.pre.envol(-8, -40, false)],
    [40, () => MU.lieux.pre.envol && MU.lieux.pre.envol(0, -45, true)],
    [44.4, () => voiler(true)],
    [45.9, () => { marais(); J.pose = true; }],
    [46.3, () => voiler(false)],
    ...ARRIVEES.map(([t, x, y, z]) => [t, () => arriver(x, y, z)]),
    [134, () => MU.soiree({ faucon: 0, figer: true })],
    [135, () => attaquer()],
    [147, () => attaquer()],
    [162, () => MUVol.entrer({ montre: true })],
    [184, () => MUVol.sortir()],
    [196, () => MU.soiree({ dortoir: true })],
    [238, () => { etoile.style.opacity = '1'; }],
  ];
  const FIN = 250;

  function lancer() {
    if (J || document.body.classList.contains('review')) return;
    MUVol.sortir(); MUVol.finSurvol(); MU.suivre(-1);
    nuit = false; etoile.style.opacity = '0';
    document.body.classList.remove('finj');
    document.body.classList.add('spectacle');
    voiler(true);
    J = { t: -1.4, i: 0, pose: false };
  }
  /* arrêter sans rien casser : on reste où l'on est */
  function arreter(silencieux) {
    if (!J) return;
    const pose = J.pose;
    J = null;
    voiler(false);
    document.body.classList.remove('spectacle');
    if (silencieux) return;
    MUVol.sortir();
    if (MU.lieu === 'marais' && pose) {
      MU.vue();
      const N = MU.nuee();
      if (N.dusk < 0) { N.hold = false; N.auto = true; }
      /* interrompu pendant l'arrivée des troupes : les autres rejoignent */
      for (let i = 0; N.dusk < 0 && N.n < 5600 && i < 8; i++) arriver(i % 2 ? 110 : -110, 30 + 3 * i, 50 - 14 * i);
    }
    MU.outils(true);
  }
  function terminer() {
    J = null; nuit = true;
    document.body.classList.remove('spectacle');
    document.body.classList.add('finj');
  }
  /* revenir à la rive, au soir qui commence */
  function revenir() {
    nuit = false; etoile.style.opacity = '0';
    document.body.classList.remove('finj');
    voiler(true);
    setTimeout(() => { MU.vue(); MU.soiree({ nouvelle: true, heure: 0.3, figer: false }); voiler(false); }, 1400);
  }

  MU.apresPas((dt) => {
    dt = Math.min(0.05, dt);
    if (MU.etat().pause) return;
    if (nuit) { if (MU.lieu === 'marais') MU.vue(P, R, 1.25); else { nuit = false; etoile.style.opacity = '0'; document.body.classList.remove('finj'); } return; }
    if (!J) return;
    J.t += dt;
    const t = J.t;
    while (J.i < ETAPES.length && t >= ETAPES[J.i][0]) ETAPES[J.i++][1]();
    if (t > 0.2 && t < 1) voiler(false);
    if (!J.pose) return;
    /* le lieu a été quitté par un autre chemin : le spectacle s'arrête */
    if (MU.lieu !== 'marais') return arreter(true);
    const N = MU.nuee();
    /* l'heure : claire à l'arrivée, puis le soleil descend */
    N.hour = t < 100 ? lerp(0.16, 0.32, (t - 46) / 54) : t < 190 ? lerp(0.32, 0.66, (t - 100) / 90) : lerp(0.66, 1, doux((t - 190) / 40));
    if (!MUVol.actif) rive(t, dt);
    if (t > FIN) terminer();
  });
  /* un toucher rend la main */
  addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.mn')) return; if (J && J.t > 0) { e.stopPropagation(); e.preventDefault(); arreter(false); } }, true);

  window.MUJournee = { lancer, arreter, revenir, get actif() { return !!J; }, get t() { return J ? J.t : null; }, aller(s) { while (J && J.t < s) return false; return true; } };
})();
