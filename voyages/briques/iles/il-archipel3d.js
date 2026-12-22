/* Les Îles de la casserole · l'archipel en relief, avec le rendu du paysage (il-rendu*.js) employé comme sur une maquette :
   toutes les longueurs sont divisées par ECHELLE, les hauteurs exagérées. Le calcul reste celui de la plaque ;
   le grain fin ajouté ici (ravines, côtes) suit la plaque et ne sert qu'au dessin. */
(function (IL) {
  'use strict';
  const N = IL.noyau, ECHELLE = 40, EXAG = 2.2;

  IL.archipel3d = {
    ECHELLE, EXAG,
    possible: () => !!(IL.rendu && IL.rendu.creer && window.VGL && window.TIRAGE),
    creer(hote, ctx) {
      const toile = N.toile(hote, { budget: 1.3e6, dprMax: 1.5 });
      const gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
      let rendu = IL.rendu.creer(gl, { qualite: ctx.qualite }), L = 390, H = 800, W = 390, HH = 800;
      const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { rendu = null; }, restaure() { rendu = IL.rendu.creer(gl, { qualite: ctx.qualite }); rendu.taille(W, HH); c = null; } }) : null;
      const cam = { cible: [0, 0, 0], dist: 9000, azimut: 0.5, elev: 0.42, fov: 0.72, decale: 0.07, sol: false };
      const grain = N.bruit(31);
      let c = null, reel = null, zone = null, version = -1, quand = -1e9, cadre = true, images = 0;
      const orb = N.orbite(hote, cam, { elev: [0.07, 1.45], dist: [1500, 30000], touche() { cadre = false; }, tap: (px, py) => api.tap && api.tap(px, py) });

      /* les édifices du monde (km), le plus jeune d'abord, et le rectangle qui les contient avec la source */
      function etendue(m) {
        let x0 = -40, x1 = 40, z0 = -40, z1 = 40; const iles = [];
        for (const v of m.volcans.slice().reverse()) {
          if (v.V < 6000 || v.sx == null) continue;
          const x = v.sx + m.dx, z = v.sz + m.dz; if (Math.hypot(x, z) > 620) continue;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
          iles.push({ x, z, h: v.sommet });
        }
        if (!iles.length) iles.push({ x: 0, z: 0, h: 0 });
        const marge = 110;
        return { x0: x0 - marge, x1: x1 + marge, z0: z0 - marge, z1: z1 + marge, iles };
      }
      function charger(m) {
        const e = etendue(m);
        if (!zone || e.x0 < zone.x0 - 0.1 || e.x1 > zone.x1 + 0.1 || e.z0 < zone.z0 - 0.1 || e.z1 > zone.z1 + 0.1 || cadre && (zone.x1 - zone.x0) > (e.x1 - e.x0) * 1.5) {
          zone = { x0: e.x0 - 30, x1: e.x1 + 30, z0: e.z0 - 30, z1: e.z1 + 30 };
          const cote = Math.max(0.75, Math.max(zone.x1 - zone.x0, zone.z1 - zone.z0) / 560);
          const l = Math.ceil((zone.x1 - zone.x0) / cote), h = Math.ceil((zone.z1 - zone.z0) / cote);
          reel = N.champ({ l, h, cote: cote * 1000, x0: zone.x0 * 1000, z0: zone.z0 * 1000 });
          c = N.champ({ l, h, cote: cote * 1000 / ECHELLE, x0: zone.x0 * 1000 / ECHELLE, z0: zone.z0 * 1000 / ECHELLE, eau: 20 });
          if (cadre) viser(e);
        }
        m.champ(reel);
        const s = 1 / ECHELLE, an = reel.an, dx = m.dx, dz = m.dz;
        for (let j = 0; j < c.h; j++) {
          const pz = (reel.z0 + j * reel.cote) / 1000 - dz;
          for (let i = 0; i < c.l; i++) {
            const k = j * c.l + i, px = (reel.x0 + i * reel.cote) / 1000 - dx;
            let roche = reel.roche[k];
            const z = reel.fond[k] + roche + reel.sable[k] + reel.recif[k];
            if (z > -400 && roche > 1) {
              /* ravines et arêtes fines, d'autant plus creusées que la roche est vieille */
              const vieux = N.doux(1e5, 1.8e6, an - reel.ne[k]);
              const a = 1 - Math.abs(2 * grain(px / 4.2 + 3 * grain(px / 11, pz / 11), pz / 4.2) - 1);
              roche += (grain(px / 2.7, pz / 2.7 + 5) - 0.5) * 80 - Math.min(Math.max(z, 0), 1200) * 0.09 * a * a * a * (0.25 + 0.75 * vieux);
              if (z > 0) roche = Math.max(roche, reel.roche[k] - z + 3);
            }
            c.fond[k] = reel.fond[k] * s; c.roche[k] = roche * s; c.sable[k] = reel.sable[k] * s; c.recif[k] = reel.recif[k] * s;
            c.foret[k] = reel.foret[k]; c.chaleur[k] = reel.chaleur[k] > 30 ? reel.chaleur[k] : 20;
            /* pour le rendu, « roche fraîche » veut dire quelques milliers d'années : on contracte les âges */
            c.ne[k] = 1e5 - Math.max(0, an - reel.ne[k]) / 22;
          }
        }
        /* la bouche active rougeoie */
        const v = m.actif;
        if (v && m.q > 0 && v.sx != null) {
          const x = (v.sx + dx) * 1000, z = (v.sz + dz) * 1000, ci = Math.round((x - reel.x0) / reel.cote), cj = Math.round((z - reel.z0) / reel.cote), r = Math.ceil(9000 / reel.cote);
          for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
            const ii = ci + i, jj = cj + j; if (ii < 0 || jj < 0 || ii >= c.l || jj >= c.h) continue;
            const d = Math.hypot(i, j) / r, a = Math.atan2(j, i), filet = 1 - Math.abs(2 * grain(a * 2.6 + 40, d * 3) - 1);
            const q = d < 0.16 ? 1 : d < 1 ? N.doux(0.84, 0.97, filet) * (1 - d) : 0;
            if (q > 0) c.chaleur[jj * c.l + ii] = 20 + 1130 * q;
          }
        }
        c.an = 1e5; c.version++;
      }
      /* le regard : bas et proche derrière la plus jeune île, les autres en enfilade vers l'horizon */
      function viser(e) {
        const a = e.iles[0], b = e.iles[e.iles.length - 1], u = 1000 / ECHELLE;
        let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d < 30) { dx = -0.45; dz = -0.9; d = 1; } else { dx /= d; dz /= d; }
        const couche = L > H, long = Math.hypot(b.x - a.x, b.z - a.z) * u;
        cam.fov = couche ? 0.66 : 0.9;
        /* l'horizon à la hauteur voulue de l'image */
        cam.elev = Math.atan((couche ? 0.54 : 0.56) * Math.tan(cam.fov / 2));
        if (couche) {
          /* de trois quarts : la chaîne traverse l'écran */
          cam.azimut = Math.atan2(-dx, -dz) + 0.95;
          const avance = Math.min(long * 0.30, 3200);
          cam.cible = [a.x * u + dx * avance, 0, a.z * u + dz * avance];
          cam.dist = Math.max(6000, Math.min(12000, long * 0.92));
        } else {
          cam.azimut = Math.atan2(-dx, -dz) + 0.07;
          const avance = long > 1500 ? 3300 : 0;
          cam.cible = [a.x * u + dx * avance, 0, a.z * u + dz * avance];
          cam.dist = long > 1500 ? 8600 : 7000;
        }
        cam.decale = couche ? 0.08 : 0.23;
      }
      const api = {
        cam, canvas: toile.canvas, tap: null, get champ() { return c; },
        cadrer() { cadre = true; zone = null; version = -1; },
        taille(l, h, dpr) { L = l; H = h; const q = toile.tailler(l, h, dpr, ctx.qualite.echelle); W = q.w; HH = q.h; if (rendu) rendu.taille(W, HH); },
        montrer(oui) { toile.canvas.style.display = oui ? '' : 'none'; },
        /* s = { m, t, dt, heure } */
        dessiner(s) {
          if (!rendu || (garde && garde.estPerdu && garde.estPerdu())) return;
          const m = s.m;
          if (!c || m.version !== version && (s.t - quand > 0.8 || s.t < quand)) { m.sommets(); charger(m); version = m.version; quand = s.t; }
          const panaches = [], foyers = [], v = m.actif;
          /* les nuages accrochés aux sommets : la montagne force l'air humide à monter */
          for (const w of m.volcans.slice().reverse()) {
            if (panaches.length >= 6) break;
            if (w === v || w.sx == null || w.sommet < 700) continue;
            panaches.push({ x: (w.sx + m.dx) * 1000 / ECHELLE + 40, y: w.sommet * EXAG / ECHELLE * 0.72, z: (w.sz + m.dz) * 1000 / ECHELLE + 30, q: 0.42, r: 190, h: 150, rouge: 0, noir: 0 });
          }
          if (v && m.q > 0 && v.sx != null) {
            const x = (v.sx + m.dx) * 1000 / ECHELLE, z = (v.sz + m.dz) * 1000 / ECHELLE, y = Math.max(0, v.sommet) * EXAG / ECHELLE;
            panaches.push({ x, y: y * 0.9, z, q: 0.55, r: 60, h: 520, rouge: 0.7, noir: 0.14 });
            foyers.push({ x, z, r: 130, q: 0.3 });
          }
          if (++images === 3) rendu.oublier();   // le premier ciel est cuit avant que tout soit prêt : on le recuit une fois
          rendu.dessiner({ champ: c, cam, heure: s.heure, tuiles: 4, t: s.t, dt: s.dt, exag: EXAG, couv: 0.42, voile: 0.6, graine: 0.62, vent: [-5, -3], panaches, foyers, houle: 0.45, brume: 0.55, feu: 1, expo: 1.8, rythme: 0.05 });
        },
        /* la brume d'horizon, peinte par-dessus (toile 2D en px CSS) : elle fond la mer dans le ciel */
        brumer(g, heure) {
          const y = H / 2 * (1 - (Math.tan(cam.elev) / Math.tan(cam.fov / 2) + cam.decale));
          if (y < -40 || y > H) return;
          const chaud = N.doux(9, 6.5, heure) + N.doux(15, 17.8, heure), nuit = N.doux(5.8, 4.5, heure) + N.doux(18.8, 20, heure);
          const c = [202 + 38 * chaud, 214 - 24 * chaud, 220 - 62 * chaud].map((v) => Math.round(v * (1 - 0.85 * nuit))).join(',');
          const d = g.createLinearGradient(0, y - H * 0.07, 0, y + H * 0.17);
          const k = 0.07 / 0.24;
          d.addColorStop(0, 'rgba(' + c + ',0)'); d.addColorStop(k * 0.86, 'rgba(' + c + ',.62)'); d.addColorStop(k, 'rgba(' + c + ',.9)'); d.addColorStop(k + 0.1, 'rgba(' + c + ',.52)'); d.addColorStop(0.62, 'rgba(' + c + ',.2)'); d.addColorStop(1, 'rgba(' + c + ',0)');
          g.fillStyle = d; g.fillRect(0, y - H * 0.07, L, H * 0.24);
        },
        /* un point du monde (km, mètres réels) vers l'écran */
        ecran(wx, wz, hm) {
          const k = N.camera(cam, L / H), X = wx * 1000 / ECHELLE, Y = Math.max(0, hm) * EXAG / ECHELLE, Z = wz * 1000 / ECHELLE, v = k.vp;
          const w = v[3] * X + v[7] * Y + v[11] * Z + v[15]; if (w <= 0) return null;
          return [(v[0] * X + v[4] * Y + v[8] * Z + v[12]) / w * L / 2 + L / 2, H / 2 - (v[1] * X + v[5] * Y + v[9] * Z + v[13]) / w * H / 2];
        },
        detruire() { orb.retirer(); if (garde && garde.detruire) garde.detruire(); if (rendu) rendu.detruire(); toile.canvas.remove(); }
      };
      return api;
    }
  };
})(window.IL);
