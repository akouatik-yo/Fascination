/* Le Graveur à deux mains — la caméra (GV.camera) : des vues nommées entre lesquelles on glisse, la main qui tourne autour,
   et la promenade lente entre les pendules et la feuille. Une pose : { c: [x, y, z] visé, az, el, d (mm), f (champ vertical, rad) }. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), melange = (a, b, k) => a + (b - a) * k, doux = (k) => k * k * k * (k * (6 * k - 15) + 10);
  function creer(vues, o) {
    o = Object.assign({ marges: { haut: 0, bas: 0, gauche: 0, droite: 0 } }, o);
    const K = { vue: null, promenade: false, pose: null, l: 1, h: 1, oeil: [0, 0, 0], VP: null, marges: o.marges };
    let de = null, k = 1, duree = 1, az = 0, el = 0, zoom = 1, vaz = 0, vel = 0, px = 0, py = 0, etape = 0, tp = 0, cible = { az: 0, el: 0, zoom: 1, px: 0, py: 0 };
    // une vue peut dépendre de la forme de l'écran : vues[id](rapport largeur/hauteur utile) → pose
    const M = Object.assign({ haut: 0, bas: 0, gauche: 0, droite: 0 }, o.marges);                  // les marges suivent en douceur (un tiroir qui s'ouvre)
    const utile = () => { const m = M, l = Math.max(80, K.l - m.gauche - m.droite), h = Math.max(80, K.h - m.haut - m.bas); return { l, h, r: l / h, kh: K.h / h }; };
    const calculer = (id) => { const u = utile(), p = vues[id](u.r, K); return { c: p.c.slice(), az: p.az, el: p.el, d: p.d, f: p.f || .5 }; };
    const copie = (p) => ({ c: p.c.slice(), az: p.az, el: p.el, d: p.d, f: p.f });
    const entre = (a, b, t) => { const s = doux(t), r = { c: [0, 1, 2].map((i) => melange(a.c[i], b.c[i], s)), az: melange(a.az, b.az, s), el: melange(a.el, b.el, s), f: melange(a.f, b.f, s), d: Math.exp(melange(Math.log(a.d), Math.log(b.d), s)) }; return r; };
    // une pose saisie au vol (la main arrête la promenade) reste entière si la place se réduit ensuite
    K.figer = () => { const c = copie(K.courante), r0 = utile().r; vues.libre = (r) => Object.assign(copie(c), { d: c.d * Math.max(1, r0 / r) }); K.aller('libre', 0); };
    K.taille = (l, h) => { K.l = l; K.h = h; };
    K.aller = (id, s, opt) => { if (!vues[id]) return; de = K.pose ? fondre() : null; K.vue = id; k = de ? 0 : 1; duree = s === undefined ? 1.6 : s; if (!duree) k = 1; if (!(opt && opt.promenade)) K.promenade = false; az = el = px = py = 0; zoom = 1; cible = { az: 0, el: 0, zoom: 1, px: 0, py: 0 }; };
    const fondre = () => { const p = copie(K.pose); p.az += az; p.el += el; p.d /= zoom; const q = deplacer(p); return q; };
    const deplacer = (p) => { const c = Math.cos(p.az), s = Math.sin(p.az), e = Math.sin(p.el); p.c = [p.c[0] + px * c - py * e * s * -1 * -1, p.c[1] + px * s + py * e * c, p.c[2] + py * Math.cos(p.el)]; return p; };
    K.tourner = (dx, dy) => { cible.az -= dx; cible.el += dy; K.promenade = false; };
    K.zoomer = (r) => { cible.zoom = borne(cible.zoom * r, .55, 9); K.promenade = false; };
    K.glisser = (dx, dy) => { const p = K.pose, e = 2 * p.d / cible.zoom * Math.tan(p.f / 2) / K.h; cible.px = borne(cible.px - dx * e, -420, 420); cible.py = borne(cible.py + dy * e, -420, 420); K.promenade = false; };
    K.recentrer = () => { cible = { az: 0, el: 0, zoom: 1, px: 0, py: 0 }; };
    K.flaner = (liste) => { K.promenade = true; K.trajet = liste; etape = 0; tp = 0; };
    K.avancer = (dt) => {
      if (K.promenade && K.trajet) { tp += dt; const e = K.trajet[etape]; if (tp > e.reste) { tp = 0; etape = (etape + 1) % K.trajet.length; const n = K.trajet[etape]; K.aller(n.vue, n.duree, { promenade: true }); } }
      { const e = dt ? 1 - Math.exp(-dt * 7) : 1; for (const c in M) { const v = (K.marges && K.marges[c]) || 0; M[c] = Math.abs(v - M[c]) < .4 ? v : M[c] + (v - M[c]) * e; } }
      if (k < 1) k = Math.min(1, k + dt / duree);
      const b = calculer(K.vue); K.pose = k < 1 && de ? entre(de, b, k) : b;
      const a = 1 - Math.exp(-dt * 9); az += (cible.az - az) * a; zoom *= Math.pow(cible.zoom / zoom, a); px += (cible.px - px) * a; py += (cible.py - py) * a;
      if (Math.abs(cible.az - az) < 2e-4) az = cible.az; if (Math.abs(cible.zoom / zoom - 1) < 3e-4) zoom = cible.zoom; if (Math.abs(cible.px - px) < .02) px = cible.px; if (Math.abs(cible.py - py) < .02) py = cible.py;   // posée pour de bon : la couche immobile peut servir
      const p = K.pose, min = K.vue === 'dessous' ? -.42 : .02 ; cible.el = borne(cible.el, min - p.el, 1.553 - p.el); el += (cible.el - el) * a; if (Math.abs(cible.el - el) < 2e-4) el = cible.el;
      const q = deplacer(Object.assign(copie(p), { az: p.az + az, el: p.el + el, d: p.d / zoom })); K.courante = q;
      const ce = Math.cos(q.el), o3 = [q.c[0] + q.d * ce * Math.sin(q.az), q.c[1] - q.d * ce * Math.cos(q.az), q.c[2] + q.d * Math.sin(q.el)];
      o3[2] = Math.max(-905, o3[2]); o3[1] = Math.min(1650, o3[1]); K.oeil = o3;
      const X = GV.machines.X, haut = [-Math.sin(q.az) * Math.sin(q.el), Math.cos(q.az) * Math.sin(q.el), Math.cos(q.el)], V = X.vue(o3, q.c, haut), m = M, u = utile();
      const fy = 2 * Math.atan(Math.tan(q.f / 2) * u.kh), dec = [(m.gauche - m.droite) / K.l, (m.bas - m.haut) / K.h];
      K.P = X.perspective(fy, K.l / K.h, Math.max(6, q.d * .03), q.d + 5200, -dec[0], -dec[1]); K.VP = X.mul(K.P, V);
      // rayons du regard, pour la poussière et pour saisir
      const s = [V[0], V[4], V[8]], h = [V[1], V[5], V[9]], f = [-V[2], -V[6], -V[10]], ty = Math.tan(fy / 2), tx = ty * K.l / K.h;
      K.dx = s.map((x) => 2 * x * tx); K.dy = h.map((x) => 2 * x * ty); K.coin = [0, 1, 2].map((i) => f[i] + s[i] * tx * (-1 - dec[0]) + h[i] * ty * (-1 - dec[1])); K.avant = f; K.droite = s; K.enhaut = h;
      return K;
    };
    // point du monde → pixels CSS, et l'inverse sous forme de rayon
    K.ecran = (p) => { const q = GV.machines.X.point(K.VP, p); return [(q[0] * .5 + .5) * K.l, (.5 - q[1] * .5) * K.h, q[2], q[3]]; };
    K.rayon = (x, y) => { const u = x / K.l, v = 1 - y / K.h; return { o: K.oeil, d: GV.machines.n3([0, 1, 2].map((i) => K.coin[i] + K.dx[i] * u + K.dy[i] * v)) }; };
    K.surPlan = (x, y, z) => { const r = K.rayon(x, y), t = (z - r.o[2]) / r.d[2]; return t > 0 ? [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t] : null; };
    return K;
  }
  // distance pour qu'une largeur l et une hauteur h (mm, face à la caméra) tiennent dans l'écran utile de rapport r
  const cadrer = (l, h, r, f) => Math.max(h, l / r) / 2 / Math.tan((f || .5) / 2);
  GV.camera = { creer, cadrer };
})();
