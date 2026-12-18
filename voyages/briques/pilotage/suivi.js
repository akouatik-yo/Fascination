/* La caméra de suivi — brique générique (indépendante de tout module).
   Deux parties, utilisables séparément :

   1. SUIVI.gestes(element, rappels) : les gestes du doigt sur une vue (toucher, appui long, glissé, pincement, molette),
      avec filtre « 1 € » (Casiez, Roussel et Vogel, 2012) sur le glissé pour que la caméra ne tremble pas.
        toucher(x, y)            un toucher bref qui n'a pas bougé (moins de 450 ms)
        appui(x, y)              un appui long (480 ms) sans mouvement
        glisser(dx, dy, p)       le doigt bouge ; dx, dy filtrés (pixels) ; p = { x, y, premier }
        pincer(rapport, p)       deux doigts : rapport = distance de départ / distance actuelle (> 1 : les doigts se rapprochent) ;
                                 p = { debut: true } au premier appel ; à tout moment, p.depart est ce que l'hôte a mémorisé via debutPincer()
        debutPincer()            l'hôte rend l'état à mémoriser au début d'un pincement (ex. { dist: camera.distCible })
        molette(rapport)         molette : rapport = exp(deltaY × 0,0012)
        fin()                    plus aucun doigt posé
      Rend { annuler(), detruire() }.

   2. SUIVI.camera(o) : le modèle de caméra qui suit une cible, à brancher sur ces gestes.
        toucher une cible → la suivre ; la retoucher → s'en approcher (puis s'en éloigner) ; glisser → tourner autour ;
        pincer / molette → la distance ; toucher le vide → la relâcher.
        const cam = SUIVI.camera({ distMin: 1, distMax: 12, distAller: 4, raideur: 1.28 });
        cam.suivre(cible, positionCaméra)   cam.relacher()   cam.tourner(dx, dy, sensibilite)   cam.distance(rapport)
        cam.basculerApproche()              cam.maj(dt, cible.position) → { position: [x,y,z], regard: [x,y,z] unitaire }
        cam.cible  cam.lacet  cam.tangage  cam.dist  cam.distCible
      L'état est un objet simple, sérialisable : un autre module peut le rejouer.

   SUIVI.OneEuro(freqMin, beta) → filtre avec .f(valeur, tempsEnSecondes) et .reset()                         */
(function (racine) {
  'use strict';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ── Filtre 1 € (réécrit ici pour le toucher)
  class OneEuro {
    constructor(fmin = 1.2, beta = 0.012, dcut = 1) { this.fmin = fmin; this.beta = beta; this.dcut = dcut; this.reset(); }
    reset() { this.x = this.dx = this.t = null; }
    alpha(fc, dt) { const tau = 1 / (2 * Math.PI * fc); return 1 / (1 + tau / dt); }
    f(v, t) {
      if (this.t === null) { this.x = v; this.dx = 0; this.t = t; return v; }
      const dt = Math.max(1e-3, t - this.t); this.t = t;
      const d = (v - this.x) / dt;
      this.dx += this.alpha(this.dcut, dt) * (d - this.dx);
      const fc = this.fmin + this.beta * Math.abs(this.dx);
      this.x += this.alpha(fc, dt) * (v - this.x);
      return this.x;
    }
  }

  // ── Les gestes
  function gestes(el, r) {
    r = r || {};
    const ptr = new Map(), fx = new OneEuro(1.2, 0.012), fy = new OneEuro(1.2, 0.012);
    let pinch = null, lp = 0;
    const SEUIL = 9, LONG = 480, BREF = 450;
    const bas = (e) => {
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false, long: false });
      if (ptr.size === 1) {
        fx.reset(); fy.reset(); const id = e.pointerId; clearTimeout(lp);
        lp = setTimeout(() => {
          const p = ptr.get(id); if (!p || p.moved || ptr.size !== 1) return;
          p.long = true; if (r.appui) r.appui(p.x, p.y);
        }, LONG);
      } else if (ptr.size === 2) {
        const a = [...ptr.values()]; a.forEach((p) => { p.moved = true; p.fx = undefined; });
        pinch = { d0: Math.max(20, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)), depart: r.debutPincer ? r.debutPincer() : null, debut: true };
      }
    };
    const bouge = (e) => {
      const p = ptr.get(e.pointerId); if (!p) return;
      if (ptr.size === 1) {
        const now = performance.now() / 1000, nx = fx.f(e.clientX, now), ny = fy.f(e.clientY, now);
        if (!p.moved && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > SEUIL) p.moved = true;
        if (p.moved) {
          const premier = p.fx === undefined;
          if (premier) { p.fx = nx; p.fy = ny; }
          const dx = nx - p.fx, dy = ny - p.fy; p.fx = nx; p.fy = ny;
          if (r.glisser) r.glisser(dx, dy, { x: nx, y: ny, premier });
        }
      }
      p.x = e.clientX; p.y = e.clientY;
      if (ptr.size === 2 && pinch) {
        const a = [...ptr.values()], rap = pinch.d0 / Math.max(20, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
        if (r.pincer) r.pincer(rap, pinch);
        pinch.debut = false;
      }
    };
    const haut = (e) => {
      const p = ptr.get(e.pointerId); if (!p) return;
      ptr.delete(e.pointerId); clearTimeout(lp);
      if (ptr.size < 2) pinch = null;
      for (const q of ptr.values()) { q.moved = true; q.fx = undefined; }
      fx.reset(); fy.reset();
      if (e.type === 'pointerup' && !p.moved && !p.long && performance.now() - p.t0 < BREF && r.toucher) r.toucher(p.x, p.y);
      if (!ptr.size && r.fin) r.fin();
    };
    const roue = (e) => { e.preventDefault(); if (r.molette) r.molette(Math.exp(e.deltaY * 0.0012)); };
    const menu = (e) => e.preventDefault();
    el.addEventListener('pointerdown', bas); el.addEventListener('pointermove', bouge);
    el.addEventListener('pointerup', haut); el.addEventListener('pointercancel', haut);
    el.addEventListener('wheel', roue, { passive: false }); el.addEventListener('contextmenu', menu);
    return {
      annuler() { ptr.clear(); pinch = null; clearTimeout(lp); fx.reset(); fy.reset(); },
      detruire() {
        this.annuler();
        el.removeEventListener('pointerdown', bas); el.removeEventListener('pointermove', bouge);
        el.removeEventListener('pointerup', haut); el.removeEventListener('pointercancel', haut);
        el.removeEventListener('wheel', roue); el.removeEventListener('contextmenu', menu);
      },
      get doigts() { return ptr.size; }
    };
  }

  // ── Le modèle de caméra qui suit une cible
  function camera(o) {
    o = o || {};
    const c = {
      cible: null, lacet: 0, tangage: 0, dist: 4, distCible: 4,
      distMin: o.distMin == null ? 1 : o.distMin, distMax: o.distMax == null ? 12 : o.distMax,
      distAller: o.distAller == null ? 4 : o.distAller, distProche: o.distProche == null ? 1.6 : o.distProche,
      raideur: o.raideur == null ? 1.28 : o.raideur, amorti: o.amorti == null ? 0.86 : o.amorti,
      position: [0, 0, 0], regard: [0, 0, -1],
      suivre(cible, depuis) {
        c.cible = cible;
        const p = cible.position || cible, d = [p[0] - depuis[0], p[1] - depuis[1], p[2] - depuis[2]], n = Math.hypot(d[0], d[1], d[2]) || 1;
        c.dist = n; c.distCible = borne(c.distAller, c.distMin, c.distMax);
        c.lacet = Math.atan2(d[0], -d[2]); c.tangage = Math.asin(borne(d[1] / n, -0.99, 0.99));
        c.position = depuis.slice();
      },
      relacher() { c.cible = null; },
      tourner(dx, dy, k) { k = k == null ? 0.0063 : k; c.lacet -= dx * k; c.tangage = borne(c.tangage + dy * k, -1.3, 1.3); },
      distance(rapport) { c.distCible = borne(c.distCible * rapport, c.distMin, c.distMax); },
      // Retoucher la cible : on s'en approche ; encore, on revient à la distance de départ.
      basculerApproche() { c.distCible = c.distCible > c.distProche * 1.35 ? c.distProche : c.distAller; },
      maj(dt, pos) {
        if (!c.cible) return { position: c.position, regard: c.regard };
        const p = pos || c.cible.position || c.cible;
        c.dist += (c.distCible - c.dist) * (1 - Math.exp(-c.amorti * dt));
        const h = [Math.sin(c.lacet) * Math.cos(c.tangage), Math.sin(c.tangage), -Math.cos(c.lacet) * Math.cos(c.tangage)];
        const vise = [p[0] - h[0] * c.dist, p[1] - h[1] * c.dist, p[2] - h[2] * c.dist];
        const d = [vise[0] - c.position[0], vise[1] - c.position[1], vise[2] - c.position[2]], n = Math.hypot(d[0], d[1], d[2]);
        const k = Math.min(1 - Math.exp(-c.raideur * dt), (dt * 2) / (n + 0.001));
        for (let i = 0; i < 3; i++) c.position[i] += d[i] * k;
        const v = [p[0] - c.position[0], p[1] - c.position[1], p[2] - c.position[2]], l = Math.hypot(v[0], v[1], v[2]) || 1;
        c.regard = [v[0] / l, v[1] / l, v[2] / l];
        return { position: c.position, regard: c.regard };
      }
    };
    return c;
  }

  racine.SUIVI = { gestes, camera, OneEuro };
})(typeof window !== 'undefined' ? window : globalThis);
