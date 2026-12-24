/* Les Îles de la casserole · l'archipel en relief, avec le rendu du paysage (il-rendu*.js) employé comme sur une maquette :
   toutes les longueurs sont divisées par ECHELLE, les hauteurs exagérées. Le calcul reste celui de la plaque ;
   le grain fin ajouté ici (ravines, côtes) suit la plaque et ne sert qu'au dessin. */
(function (IL) {
  'use strict';
  const N = IL.noyau, ECHELLE = 40, EXAG = 4;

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
      let c = null, reel = null, zone = null, version = -1, quand = -1e9, cadre = true, brut = false, HEURE = 17.4;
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
          const cote = Math.max(0.6, Math.max(zone.x1 - zone.x0, zone.z1 - zone.z0) / 760);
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
        c.lave.fill(0); active = m.actif && m.q > 0 && m.actif.sx != null ? [(m.actif.sx + dx) * 1000 * s, (m.actif.sz + dz) * 1000 * s] : null; couler();
        c.an = 1e5; c.version++;
      }
      /* la bouche active : quelques filets de lave descendent du sommet, chacun par la plus grande pente */
      let active = null;
      function couler() {
        if (!active || !IL.terrain) return; const { l } = c, aval = IL.terrain.drainer(c).aval, A = N.alea(11), h = (k) => c.fond[k] + c.roche[k] + c.sable[k]; let ci = Math.round((active[0] - c.x0) / c.cote), cj = Math.round((active[1] - c.z0) / c.cote);
        for (let t = 0; t < 40; t++) { let m = 0, a = 0, b = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = h((cj + j) * l + ci + i) - h(cj * l + ci); if (d > m) { m = d; a = i; b = j; } } if (!m) break; ci += a; cj += b; }
        const mettre = (k, q) => { if (h(k) < c.mer) return; c.lave[k] = Math.max(c.lave[k], q); c.chaleur[k] = 1120; };
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mettre((cj + j) * l + ci + i, 1.4);
        for (let f = 0; f < 7; f++) { const a = f / 7 * 6.283 + A() * 0.7; const i = ci + Math.round(Math.cos(a) * 3), j = cj + Math.round(Math.sin(a) * 3), long = 40 + A() * 70;
          /* l'aval vient du drainage (creux remplis) : le filet ne s'arrête pas au premier trou */
          for (let t = 0, k = j * l + i; t < long && k >= 0; t++) { if (h(k) < c.mer) break; mettre(k, 1.5 - 0.7 * t / long); k = aval[k]; } }
      }
      /* le regard : bas et proche derrière la plus jeune île, les autres en enfilade vers l'horizon */
      function viser(e) {
        const a = e.iles[0], b = e.iles[e.iles.length - 1], u = 1000 / ECHELLE;
        let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d < 30) { dx = -0.45; dz = -0.9; d = 1; } else { dx /= d; dz /= d; }
        const couche = L > H, long = Math.hypot(b.x - a.x, b.z - a.z) * u;
        cam.fov = couche ? 0.62 : 0.86; cam.elev = couche ? 0.13 : 0.17;
        const fil = Math.atan2(-dx, -dz);
        if (couche) {
          /* de trois quarts : la chaîne traverse l'écran ; du côté où le Soleil bas passe derrière elle, un peu sur le côté */
          const S = IL.rendu.heure(HEURE).astre, ecart = (az) => Math.abs(Math.atan2(Math.sin(Math.atan2(-S[0], -S[2]) - az), Math.cos(Math.atan2(-S[0], -S[2]) - az))), g = [fil + 0.78, fil - 0.78].sort((p, q) => Math.abs(ecart(p) - 0.75) - Math.abs(ecart(q) - 0.75));
          cam.azimut = g[0]; const avance = Math.min(long * 0.24, 2300);
          cam.cible = [a.x * u + dx * avance, 0, a.z * u + dz * avance]; cam.dist = Math.max(4300, Math.min(8200, long * 0.66));
        } else {
          cam.azimut = fil + 0.16; const avance = long > 1500 ? 2300 : 0;
          cam.cible = [a.x * u + dx * avance, 0, a.z * u + dz * avance]; cam.dist = long > 1500 ? 6900 : 5600;
        }
        cam.decale = couche ? 0.10 : 0.12;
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
          HEURE = s.heure;
          if (!c || m.version !== version && (s.t - quand > 0.8 || s.t < quand)) { m.sommets(); charger(m); version = m.version; quand = s.t; brut = true; }
          /* la plaque s'est posée : les rivières finissent le relief (vallées, arêtes) ; pendant la marche on garde le relief brut */
          else if (brut && s.t - quand > 1.1 && IL.terrain && IL.terrain.raviner) { brut = false; IL.terrain.raviner(c, { K: 0.030, tours: 3, exag: EXAG, age: (k) => 0.12 + 0.88 * N.doux(1e5 - 4e3, 1e5 - 6e4, c.ne[k]) }); c.lave.fill(0); couler(); c.version++; }
          const panaches = [], foyers = [], v = m.actif;
          /* les nuages accrochés aux sommets : la montagne force l'air humide à monter */
          for (const w of m.volcans.slice().reverse()) {
            if (panaches.length >= 4) break;
            if (w === v || w.sx == null || w.sommet < 700) continue;
            panaches.push({ x: (w.sx + m.dx) * 1000 / ECHELLE + 40, y: w.sommet * EXAG / ECHELLE * 0.72, z: (w.sz + m.dz) * 1000 / ECHELLE + 30, q: 0.36, r: 150, h: 190, rouge: 0, noir: 0 });
          }
          if (v && m.q > 0 && v.sx != null) {
            const x = (v.sx + m.dx) * 1000 / ECHELLE, z = (v.sz + m.dz) * 1000 / ECHELLE, y = Math.max(0, v.sommet) * EXAG / ECHELLE;
            panaches.push({ x, y: y * 0.96, z, q: 0.7, r: 55, h: 900, rouge: 0.8, noir: 0.18 });
            foyers.push({ x, z, r: 130, q: 0.3 });
          }
          rendu.dessiner({ champ: c, cam, heure: s.heure, tuiles: 1, t: s.t, dt: s.dt, exag: EXAG, couv: 0.34, voile: 0.8, graine: 0.23, vent: [-5, -3], panaches, foyers, houle: 0.62, brume: 0.42, feu: 1, expo: IL.rendu.heure(s.heure).nuit > 0.5 ? 1.9 : 1.12, rythme: 0.05 });
        },
        /* l'horizon est fondu par le rendu lui-même ; gardé pour l'appelant */
        brumer() {},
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
