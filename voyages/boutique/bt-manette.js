/* La vraie manette dans la boutique (../briques/manette) : le doigt lumineux, la croix d'objet en objet, la transmission au module ouvert. */
(function () {
'use strict';
const MT = window.MANETTE, BT = window.BT;
if (!MT || !BT || !BT.modules) return;
let pret = null;   // le cadre qui sait écouter la manette
window.addEventListener('message', (e) => { if (e.data && e.data.voyages === 'manette-pret') pret = e.source; });
const module = () => { const c = BT.modules.courant; return c && !c.ferme && c.iframe ? c : null; };
MT.relais = () => { const c = module(); return c && !c.dessus && pret === c.iframe.contentWindow ? pret : null; };
/* les objets qu'on peut toucher à l'écran : on sonde la vue, un point par objet */
MT.points = () => {
  const V = BT.vue, vus = new Map();
  if (!V || !V.trouver || module() || V.occupe || document.querySelector('#plan.visible,#carnet.visible,#carte.visible,.pf-salle,.pf-cahier')) return [];
  for (let y = 24; y < innerHeight; y += 28) for (let x = 24; x < innerWidth; x += 28) {
    const pt = V.trouver(x, y); if (!pt) continue;
    const s = vus.get(pt) || [0, 0, 0]; s[0] += x; s[1] += y; s[2]++; vus.set(pt, s);
  }
  return Array.from(vus.values(), (s) => [s[0] / s[2], s[1] / s[2]]);
};
MT.ecran = () => {
  /* un module sans manette.js : au moins, B le referme */
  if (module() && !module().dessus) return { B: { nom: 'Revenir', faire: () => BT.modules.retourModule() } };
  return {
    stickD: { nom: 'Regarder', bouger: (x, y, dt) => { const V = BT.vue; if ((!x && !y) || !V || V.occupe || V.recoin || V.fige || !V.cam) return; V.cam.x += x * 700 * dt / V.cam.s; V.cam.y += y * 700 * dt / V.cam.s; V.dernierGeste = performance.now(); V.sale = true; } }
  };
};
})();
