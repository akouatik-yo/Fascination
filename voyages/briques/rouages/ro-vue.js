/* Le Temps des rouages — la vue d'essai : tourner autour, s'approcher, éclater. Remplacée plus tard par ro-coquille.js et ro-voyage.js. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
{
const V = RO.vues.machine = { cam: { oeil: [0, 0, 1000], vise: [0, 0, 0], fov: 0.5 }, az: -0.35, el: 0.14, d: 0, eclate: 0, eclateVers: 0, flou: 1 };
V.montrer = (meca, m) => { V.m = m; const s = RO.metal.poser(meca, m); const o = meca.boite, b = o ? [o.x0, o.y0, o.z0, o.x1, o.y1, o.z1] : s.boite, t = 2 * Math.tan(V.cam.fov / 2) * 0.93; V.vise = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; V.d = V.d0 = Math.max((b[4] - b[1]) / t, (b[3] - b[0]) / t / (RO.l / RO.h || 1.6)) + (b[5] - b[2]) / 2; /* 92 % de la hauteur */ };
V.entrer = () => { if (V.m || (typeof window !== 'undefined' && window.RO_CAPTURE)) return; let me = null; try { me = RO.horloge.grande(); } catch (e) { me = RO.horloge.simple(); } if (!me) return; const m = RO.moteur.creer(me); if (m.regler) m.regler(new Date()); V.montrer(me, m); };
V.pas = (dt) => { if (V.m) V.m.pas(dt); V.eclate += (V.eclateVers - V.eclate) * Math.min(1, dt * 2.5); };
V.rendre = () => { if (!V.m) return; const c = V.cam, k = Math.cos(V.el); c.vise = V.vise; c.oeil[0] = V.vise[0] + Math.sin(V.az) * k * V.d; c.oeil[1] = V.vise[1] + Math.sin(V.el) * V.d; c.oeil[2] = V.vise[2] + Math.cos(V.az) * k * V.d; RO.metal.rendre(c, { eclate: V.eclate, flou: V.flou }); };
let ax = 0, ay = 0, e0 = 0; V.doigt = (t, x, y) => { const D = [...RO.doigts.values()]; if (t === 'glisse' && D.length === 1) { V.az -= (x - ax) * 0.005; V.el = RO.borne(V.el + (y - ay) * 0.004, -1.2, 1.2); } if (D.length === 2) { const e = Math.hypot(D[0].x - D[1].x, D[0].y - D[1].y); if (e0 && t === 'glisse') V.d = RO.borne(V.d * e0 / e, V.d0 * 0.08, V.d0 * 1.6); e0 = e; } else e0 = 0; ax = x; ay = y; };
}
