/* Voyages · boutique — la vie en plus : flèches de navigation (la main de laiton de ui-main, tournée selon `fleche`), regard / clignement / pivot,
   les sept serrures de la porte mystérieuse, le jeu de piste (carte du grenier → clé étoile de la cave) et la mémoire des découvertes. */
(function () {
  'use strict';
  const BT = window.BT, { $, el } = BT;
  const T = (BT.vie = {});
  const IMG = () => (BT.D && BT.D.images) || 'images/';

  /* ---------- flèches : une main de laiton discrète par lien ; plus visible pendant « révéler » ---------- */
  let nid = null;
  T.fleches = (lieu) => {
    const V = BT.vue, monde = $('#monde'); if (nid) nid.remove(); nid = null;
    if (lieu.vue) return;
    nid = el('div', 'fleches', monde);
    for (const p of V.points) {
      const f = p.def.fleche, a = p.def.action; if (!f || !a || a.type !== 'lieu') continue;
      const cond = p.def.condition, f2 = f === 'secret' ? 'porte' : f;
      const d = el('div', 'fleche f-' + f2, nid); d.style.left = p.cx + 'px'; d.style.top = (f2 === 'porte' ? p.cy + p.rect[3] * 0.18 : p.cy) + 'px';
      if (cond && !V.drapeaux.has(cond)) d.classList.add('cache');
      d.dataset.id = p.id; if (cond) d.dataset.cond = cond;
      const im = el('img', '', d); im.alt = ''; im.draggable = false; im.src = IMG() + 'ui/ui-main.webp'; im.addEventListener('error', () => d.remove());
    }
  };
  T.majFleches = () => { if (!nid) return; for (const d of nid.querySelectorAll('.fleche[data-cond]')) d.classList.toggle('cache', !BT.vue.drapeaux.has(d.dataset.cond)); };

  /* ---------- animations de détail propres à la vue : clignement, regard, pivot (rotation 3D d'un calque) ---------- */
  T.anim = (type, k, pt) => {
    const c = k.el.firstChild;
    if (type === 'clignement') { c.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)' }, { transform: 'scaleY(1)' }, { transform: 'scaleY(.08)' }, { transform: 'scaleY(1)' }], { duration: 700, easing: 'ease-in-out' }); return true; }
    if (type === 'regard') { T.regard = { k, jusqua: performance.now() + 3500 }; BT.horloge.demarrer(); return true; }
    if (type === 'pivot') { T.pivoter(k, false); return true; }
    return false;
  };
  const suiviRegard = (dt) => {
    const r = T.regard; if (!r) return; const c = r.k.el.firstChild, V = BT.vue;
    if (performance.now() > r.jusqua) { c.style.transform = ''; T.regard = null; return; }
    if (!V.pointeur) return; const [wx, wy] = V.versMonde(V.pointeur[0], V.pointeur[1]), d = r.k.def, dx = (wx - (d.x + d.l / 2)) / V.W, dy = (wy - (d.y + d.h / 2)) / V.H;
    r.x = (r.x || 0) + (Math.max(-1, Math.min(1, dx * 6)) * d.l * 0.06 - (r.x || 0)) * Math.min(1, dt * 8); r.y = (r.y || 0) + (Math.max(-1, Math.min(1, dy * 6)) * d.h * 0.04 - (r.y || 0)) * Math.min(1, dt * 8);
    c.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) rotate(${(r.x / (d.l || 1) * 20).toFixed(2)}deg)`;
  };
  // une bibliothèque (ou une porte) qui pivote sur son bord gauche et découvre ce qui est derrière
  T.pivoter = (k, instant) => {
    const c = k.el.firstChild; k.el.style.perspective = '1200px'; c.style.transformOrigin = '0% 50%'; c.style.transformStyle = 'preserve-3d';
    const fin = { transform: 'rotateY(-78deg)' };
    if (instant) { c.style.transform = fin.transform; return; }
    c.animate([{ transform: 'rotateY(0)' }, fin], { duration: 1400, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished.then(() => { c.style.transform = fin.transform; }).catch(() => {});
    BT.son.jouer('grincement', { niveau: 0.3, hauteur: 0.7 });
  };
  // à l'arrivée : les calques « pivot » dont le passage a été ouvert restent ouverts
  T.pivots = (lieu) => {
    const V = BT.vue;
    for (const k of V.calques) if (k.def.role === 'pivot') {
      const pt = V.points.find((p) => p.def.condition && V.drapeaux.has(p.def.condition) && recouvre(p.rect, k.def));
      if (pt) T.pivoter(k, true);
    }
  };
  const recouvre = (r, d) => { const ix = Math.max(0, Math.min(d.x + d.l, r[0] + r[2]) - Math.max(d.x, r[0])), iy = Math.max(0, Math.min(d.y + d.h, r[1] + r[3]) - Math.max(d.y, r[1])); return ix * iy > 0.4 * r[2] * r[3]; };

  /* ---------- la porte aux sept serrures : la clé étoile allume la première, les six autres restent scellées ---------- */
  // positions des sept serrures sur l'image du recoin (normalisées), dans l'ordre de porteMysterieuse.serrures : en haut, puis dans le sens des aiguilles.
  // La plaque peinte les montre toutes allumées : le moteur assombrit les scellées et n'allume que celles dont la clé est trouvée.
  // `porteMysterieuse.positions` (7 couples) dans SCENES.json l'emporte s'il existe.
  const SERRURES = [[0.492, 0.118], [0.660, 0.243], [0.707, 0.528], [0.595, 0.775], [0.377, 0.775], [0.276, 0.528], [0.324, 0.243]];
  let sombre = null;
  const ombre = () => { if (sombre) return sombre; sombre = document.createElement('canvas'); sombre.width = sombre.height = 128; const x = sombre.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(8,6,12,.78)'); g.addColorStop(0.62, 'rgba(8,6,12,.7)'); g.addColorStop(1, 'rgba(8,6,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return sombre; };
  BT.effets.serrures = (p) => {
    const pos = p.positions, noms = p.noms;
    return { maj() {}, dessiner(c, t) {
      const A = BT.ambiance, V = BT.vue;
      for (let i = 0; i < pos.length; i++) {
        const allumee = V.drapeaux.has('cle-' + noms[i]) || (BT.D.porte && (BT.D.porte.ouvertes || []).includes(noms[i]));
        const [x, y] = pos[i];
        if (allumee) { // or chaud qui respire
          const k = 0.5 + 0.5 * Math.sin(t * 1.7 + i); c.globalCompositeOperation = 'lighter';
          c.globalAlpha = 0.35 + 0.3 * k; c.drawImage(A.lueur('#ffcf6a'), x - 110, y - 110, 220, 220);
          if (Math.sin(t * 0.9 + i) > 0.96) A.jaillir('etincelles', x, y, { couleur: '#ffe6a0' });
        } else { // scellée : éteinte sous la plaque, avec un tout petit reflet froid de laiton
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(ombre(), x - 108, y - 108, 216, 216);
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.05 + 0.03 * Math.sin(t * 0.8 + i * 2); c.drawImage(A.lueur('#7fa8ff'), x - 40, y - 40, 80, 80);
        }
      }
    } };
  };
  T.serrures = (lieu) => {
    const D = BT.D, porte = D && D.porte; if (!porte || !lieu.vue || lieu.parent !== porte.lieu) return;
    const W = lieu.largeur, H = lieu.hauteur, src = porte.positions && porte.positions.length === 7 ? porte.positions : SERRURES;
    const ef = BT.effets.serrures({ positions: src.map((q) => [q[0] * W, q[1] * H]), noms: porte.serrures }); ef.def = { type: 'serrures' }; ef.plan = 0; BT.ambiance.effets.push(ef);
  };

  /* ---------- le carnet : ce qui a été trouvé ---------- */
  BT.ecouteursLieu.push((lieu) => { T.fleches(lieu); T.pivots(lieu); T.serrures(lieu); });
  BT.surDrapeau = (d) => { T.majFleches(); if (d === 'livre-rouge') for (const k of BT.vue.calques) if (k.def.role === 'pivot') T.pivoter(k, false); if (BT.carnet) BT.carnet.pastille(); };
  BT.horloge.ajouter((dt) => suiviRegard(dt));
})();
