/* Le Temps des rouages — la vue éclatée : le bâti reste, les cadrans et les aiguilles avancent, les mobiles s'étalent en six couches
   (deux pièces qui s'engrènent restent dans la même), le planétaire se desserre vers le haut, et de fins axes de lumière relient ce qui
   tourne ensemble. Rien ne s'arrête : on ne change que la PLACE des pièces, jamais leurs angles.
   RO.eclate.preparer(scene, meca) après chaque RO.metal.poser ; .avant(v, m) puis RO.metal.rendre(cam, RO.eclate.options(v)) ; .axes(cam, v). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const E = RO.eclate = { ECART: 170, lignes: [], vert: [] };
const K = 1.15, H0 = 380; // le planétaire : hauteur d'appui et desserrement

/* de combien (mm, vers le spectateur) avance une couche de roues */
const couche = (z) => (z >= -10 ? 690 : z >= -55 ? 440 : z >= -100 ? 190 : z >= -140 ? -60 : z >= -270 ? -320 : -600);
E.avance = (e) => {
  if (e.cad) return 1020;
  const p = e.p;
  if (p) {
    if (p.type === 'aiguille') return 1190 + (p.z - 60) * 3.4;
    if (p.type === 'disque' && p.forme && (p.forme.genre === 'lune' || p.forme.genre === 'mois')) return 1020;
    if (p.type === 'balancier') return couche(-148);
    return couche(p.z);
  }
  return 0;
};

E.preparer = (scene) => {
  E.lignes = []; E.vert = []; if (!scene) return;
  const parArbre = {}, avant = {};
  for (const e of scene.liste) {
    if (e.arbre) continue;
    if (e.deb) { E.vert.push(e); e.cy0 = e.cy; continue; }
    let a = E.avance(e);
    if (e.fixe) a = /^bati-pont|^pont/.test(e.id) || e.pont ? couche(e.z - 12) + 36 : 0;
    e.etage = -a / E.ECART;
    if (e.p && e.p.type === 'aiguille') avant[e.p.arbre] = Math.max(avant[e.p.arbre] || 0, a);
    if (e.p && e.p.type !== 'aiguille' && !(e.p.forme && (e.p.forme.genre === 'lune' || e.p.forme.genre === 'mois'))) { const k = e.p.arbre, q = parArbre[k] || (parArbre[k] = [1e9, -1e9, 1e9, -1e9]); q[0] = Math.min(q[0], a); q[1] = Math.max(q[1], a); q[2] = Math.min(q[2], e.p.z); q[3] = Math.max(q[3], e.p.z); }
  }
  for (const e of scene.liste) {
    if (!e.arbre) continue;
    if (e.deb) { E.vert.push(e); e.cy0 = e.cy; continue; }
    const q = parArbre[e.id];
    if (!q) { e.e0 = e.e1 = avant[e.id] ? -avant[e.id] / E.ECART : 0; if (avant[e.id]) { e.e1 = 0; } continue; }
    const h = avant[e.id];
    e.e0 = -Math.max(q[1], h === undefined ? q[1] : h) / E.ECART; e.e1 = -q[0] / E.ECART; // etage mini = le plus avancé
    if (q[1] - q[0] > 60) E.lignes.push({ x: e.x, y: e.y, z0: q[2] + q[0], z1: q[3] + q[1], a: q[0], b: q[1], za: q[2], zb: q[3] });
  }
  for (const l of E.lignes) { l.z0 = l.za; l.z1 = l.zb; }
};

/* à appeler avant chaque rendu : le planétaire (axes verticaux) se desserre vers le haut */
E.avant = (v, m) => {
  for (const e of E.vert) {
    if (v < 1e-4) { if (e.matrice) { e.matrice = null; e.cy = e.cy0; } continue; }
    const a = (e.suit && m && m.angle(e.suit)) || 0, c = Math.cos(a), s = Math.sin(a), M = e.matrice || (e.matrice = new Float32Array(12)), k = K * v;
    const sy = e.arbre ? 1 + k : 1, oy = e.arbre ? -H0 * k : e.z + (e.z - H0) * k;
    M[0] = c; M[1] = -s; M[2] = 0; M[3] = e.x; M[4] = 0; M[5] = 0; M[6] = sy; M[7] = oy; M[8] = -s; M[9] = -c; M[10] = 0; M[11] = e.prof;
    e.cy = e.cy0 + (e.cy0 - H0) * k;
  }
};
E.options = (v, o) => Object.assign(o || {}, { eclate: v, ecart: E.ECART });

/* les axes de lumière, sur une toile 2D posée par-dessus */
const VP = () => RO.m4.neuf();
let pp = null, vv = null, vp = null, toile = null, ctx = null, sale = false;
const creer = () => { if (toile || typeof document === 'undefined') return; toile = document.createElement('canvas'); toile.id = 'ro-axes'; document.body.insertBefore(toile, RO.toile.nextSibling); ctx = toile.getContext('2d'); pp = VP(); vv = VP(); vp = VP(); };
const q = new Float32Array(3);
const projeter = (x, y, z) => { const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < 1) return null; q[0] = (((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w) * 0.5 + 0.5) * toile.width; q[1] = (0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) * 0.5) * toile.height; q[2] = w; return q; };
E.effacer = () => { if (sale) { ctx.clearRect(0, 0, toile.width, toile.height); sale = false; } };
E.axes = (cam, v) => {
  if (v < 0.04) { if (toile) E.effacer(); return; }
  creer(); if (!ctx) return;
  if (toile.width !== RO.l || toile.height !== RO.h) { toile.width = RO.l; toile.height = RO.h; }
  ctx.clearRect(0, 0, toile.width, toile.height); sale = true;
  const d = Math.hypot(cam.oeil[0] - cam.vise[0], cam.oeil[1] - cam.vise[1], cam.oeil[2] - cam.vise[2]);
  RO.m4.perspective(pp, cam.fov || 0.6, RO.l / RO.h, Math.max(1, d * 0.02), d * 5); RO.m4.regarder(vv, cam.oeil[0], cam.oeil[1], cam.oeil[2], cam.vise[0], cam.vise[1], cam.vise[2], 0, 1, 0); RO.m4.mul(vp, pp, vv);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const trait = (ax, ay, az, bx, by, bz) => {
    const a = projeter(ax, ay, az); if (!a) return; const x0 = a[0], y0 = a[1]; const b = projeter(bx, by, bz); if (!b) return;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = 'rgba(255,190,100,' + (0.055 * v).toFixed(3) + ')'; ctx.lineWidth = 5 * RO.dpr; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,170,' + (0.24 * v).toFixed(3) + ')'; ctx.lineWidth = 1 * RO.dpr; ctx.stroke();
    ctx.fillStyle = 'rgba(255,232,190,' + (0.4 * v).toFixed(3) + ')';
    for (const [x, y] of [[x0, y0], [b[0], b[1]]]) { ctx.beginPath(); ctx.arc(x, y, 1.6 * RO.dpr, 0, 6.2832); ctx.fill(); }
  };
  for (const l of E.lignes) trait(l.x, l.y, l.za + l.a * v, l.x, l.y, l.zb + l.b * v);
  /* l'axe du planétaire, jusqu'au soleil */
  trait(0, 420, -120, 0, 695 + (695 - H0) * K * v, -120);
  /* les cadrans sont devant : les axes passent derrière eux */
  const sc = RO.metal.scene; if (!sc) return; ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
  for (const e of sc.liste) { if (!e.cad) continue; const R = e.cad.r * 1.04, z = e.z + (e.dz || 0); let n = 0; ctx.beginPath();
    for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832, p = projeter(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, z); if (!p) continue; n++ ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.fill(); }
};
}
