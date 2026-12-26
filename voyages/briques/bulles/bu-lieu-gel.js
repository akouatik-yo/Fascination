/* La peau du ciel · le lieu « gel » : une bulle se pose sur l'assiette givrée et prend en glace.
   Doigt : glisser la fait tourner sur l'assiette (ou, sur le liquide, y laisse un sillage) ; doigt maintenu = souffler dessus, elle prend plus vite ;
   toucher bref = la briser (glace prise), la froisser (à demi prise) ou l'éclater (encore liquide). Une autre vient ensuite se poser. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {}, G = BU.gel, T = BU.temps; BU.lieux = BU.lieux || {};
  /* la peinture : centre de l'assiette et largeur de la bulle, en parts de l'image */
  const F = { x: 0.499, y: 0.775, large: 0.40, forme: 1000 / 1600, tangage: 0.17 }, RB = 8, DIST = 46;
  let gl, pFond, tFond = null, C = null, tVrai = 0, chaleur = 0, souffle = 0, dit = 0, graine = 1 + (Date.now() % 9973), repos = 0; const doigts = new Set();
  let recul = 0;
  const Q = new Float64Array(6), V = new Float64Array(6);
  const b = { x: 0, y: 0, z: 0, r: RB, rot: 0, vrot: 0.05, sol: 0.02, etat: 'arrive', t: 0, M: new Float32Array(9), Mi: new Float32Array(9), h: 0, vh: 0 };
  const PIED = 0.915;                                         /* hauteur du centre, en rayons : l'assiette la coupe un peu */
  const cam = { champ: 0.4, base: null };
  const vue = () => {
    const l = BU.canevas.width, h = BU.canevas.height, as = l / h, R = BU.rendu; R.tailler(l, h);
    /* l'image couvre l'écran ; W, H : sa taille en écrans */
    const ai = 1 / F.forme, W = as > ai ? 1 : ai / as, H = as > ai ? as / ai : 1; let oy = (1 - H) * 0.5; oy = BU.borne(0.80 - F.y * H, 1 - H, 0);
    const ox = 0.5 - F.x * W, large = Math.min(F.large * W, 0.80 / as), ty = RB / (DIST * large) / as * 1.02; cam.champ = 2 * Math.atan(ty);
    const ct = Math.cos(F.tangage), st = Math.sin(F.tangage), cy = PIED * RB; cam.base = () => ({ d: [1, 0, 0], h: [0, ct, -st], f: [0, -st, -ct], o: [0, cy + st * DIST, ct * DIST] });
    C = R.vue(cam, l, h);
    /* décalage : le point de contact tombe au centre peint de l'assiette */
    const px = F.x * W + ox, py = F.y * H + oy, bas = [0, 0, 0], q = [bas[0] - C.o[0], bas[1] - C.o[1], bas[2] - C.o[2]], z = q[1] * C.f[1] + q[2] * C.f[2], yy = (q[1] * C.h[1] + q[2] * C.h[2]) / (z * C.ty);
    C.sx = px * 2 - 1; C.sy = (1 - py * 2) - yy; for (let c = 0; c < 4; c++) { C.vp[c * 4] += C.sx * C.vp[c * 4 + 3]; C.vp[c * 4 + 1] += C.sy * C.vp[c * 4 + 3]; }
    C.img = [1 / W, 1 / H, -ox / W, -oy / H];
  };
  const rayon = (x, y) => BU.rendu.rayon(C, x / BU.ecran.l - C.sx / 2, y / BU.ecran.h + C.sy / 2);
  /* point matériel touché (repère de la bulle), ou null */
  const viser = (x, y) => {
    if (b.etat !== 'gele') return null; const d = rayon(x, y), o = [C.o[0] - b.x, C.o[1] - b.y, C.o[2] - b.z], k = G.pt(o, d), q = k * k - (G.pt(o, o) - b.r * b.r); if (q < 0) return null;
    const t = -k - Math.sqrt(q), n = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t].map((v) => v / b.r); if (b.y + n[1] * b.r < 0) return null; const c = Math.cos(b.rot), s = Math.sin(b.rot);
    return { n, m: [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s] };
  };
  const nouvelle = () => { graine = (graine * 16807 + 11) % 2147483647; G.solMin = -PIED + 0.004; G.graine(graine); BU.peau.naitre(graine); Object.assign(b, { etat: 'arrive', t: 0, h: 3.4, vh: 0, rot: Math.random() * 6.28, vrot: 0.05 }); Q.fill(0); V.fill(0); BU.dire('detache', { r: RB }); };
  const forme = () => {
    const bb = { fixe: false, Q, Qa: Q, Qc: ZERO, Qca: ZERO }, I = BU.rendu.inverser(bb, 1), r = b.r;
    b.M.set([I[0], I[3], I[4], I[3], I[1], I[5], I[4], I[5], I[2]]); b.Mi.set([1 + Q[0], Q[3], Q[4], Q[3], 1 + Q[1], Q[5], Q[4], Q[5], 1 + Q[2]].map((v) => v * r));
  }; const ZERO = new Float64Array(6);

  const toucher = (v, d) => {
    const x = d.x / BU.ecran.l * 2 - 1; b.etat = 'finie'; b.t = 0; repos = 5.2;
    if (G.part > 0.78) { G.casse.briser(b, v.m); BU.dire('brise', { r: RB, x }); }
    else if (G.part > 0.24) { G.casse.froisser(b, v.m); BU.dire('papier', { quoi: 'froisse', x }); repos = 6; }
    else { const e = { x: b.x, y: b.y, z: b.z, r: RB, vx: 0, vy: 0, vz: 0, Q: Q.slice(), Qa: Q.slice(), Qc: ZERO, Qca: ZERO, a: 0, b: 1, rot: b.rot, fixe: false }, ev = BU.eclat.ajouter({ bulle: e, dir: v.n, paire: null }, T.t + T.reste); ev.plan = [0, 1, 0, b.sol]; BU.dire('eclat', { r: RB, x, grande: true }); repos = 1.4; }
  };

  const L = BU.lieux.gel = {
    images: { gelFond: 'images/givre.webp' }, kMax: 1.25, lMax: 1600,
    programmes() {
      BU.peau.programmes(); BU.rendu.programmes(); G.programmes();
      pFond = BU.programme('fond du givre', null, `in vec2 vUv;out vec4 o;uniform sampler2D uImg;uniform vec4 uI;uniform vec3 uB;uniform float uL,uT,uS;
        void main(){vec2 p=vec2(vUv.x,1.-vUv.y)*uI.xy+uI.zw;vec3 c=textureLod(uImg,p,0.).rgb;vec2 q=(p-uB.xy)/vec2(uB.z*.36,uB.z*.10);
          c*=1.-.45*exp(-dot(q,q)*1.6)*uS;vec2 r=(p-uB.xy+vec2(0.,uB.z*.68))/vec2(uB.z*.62,uB.z*.95);c*=1.-.32*exp(-pow(dot(r,r),2.));o=vec4(c*uL,1.);}`);
    },
    async preparer() { gl = BU.gl; await BU.ciel(); BU.peau.ouvrir(); BU.rendu.ouvrir(); G.ouvrir(); tFond = BU.images.texture(BU.images.gelFond); },
    entrer() { chaleur = 0; nouvelle(); b.h = 5; vue(); },
    sortir() { doigts.clear(); chaleur = 0; souffle = 0; G.casse.genre = null; BU.eclat.vider(); },
    simuler(dt) {
      b.t += dt; const pris = BU.lisse(0.12, 0.5, G.part);
      if (b.etat === 'arrive') { b.vh += (-14 - b.vh * 2.2) * dt; b.h += b.vh * dt; if (b.h <= 0) { b.h = 0; V[1] -= 1.6; V[0] += 0.8; V[2] += 0.8; b.etat = 'gele'; BU.dire('rebond', { r: RB, v: 6 }); } }
      /* tremblement, de plus en plus raide */
      const w = 17, am = 2.2 + 10 * pris; for (let i = 0; i < 6; i++) { V[i] += (-w * w * Q[i] - am * V[i]) * dt; Q[i] += V[i] * dt; }
      if (b.etat === 'gele') { if (pris < 0.6) { V[0] += Math.sin(b.t * 2.3) * dt * 0.6 * (1 - pris); V[2] -= Math.sin(b.t * 2.3) * dt * 0.6 * (1 - pris); }
        const avant = G.part; G.avancer(dt * (1 + 2.6 * chaleur)); if ((dit += G.part - avant) > 0.02) { dit = 0; BU.dire('givre', { avance: G.part }); } }
      chaleur += ((souffle ? 1 : 0) - chaleur) * Math.min(1, dt * 3); b.vrot += (0.05 * (1 - pris * 0.6) - b.vrot) * Math.min(1, dt * 0.8); b.rot += b.vrot * dt; b.y = PIED * RB * (1 + 0.5 * Q[1]) + b.h;
      G.casse.simuler(dt); if (b.etat === 'finie' && b.t > repos) nouvelle();
    },
    dessiner(dt, tv) {
      tVrai += dt; const R = BU.rendu, P = BU.peau; vue(); forme();
      for (const d of doigts) { if (!d.genre && (d.tenu += Math.min(dt, 0.05)) > 0.24 && doigts.size === 1) { d.genre = 'souffle'; souffle++; } if (d.genre === 'souffle' && (d.dit = (d.dit || 0) - dt) <= 0) { d.dit = 0.25; BU.dire('souffle', { force: 0.35 }); } }
      if (b.etat === 'gele' || b.etat === 'arrive') { P.avancer(dt * (1 - 0.8 * BU.lisse(0.5, 0.95, G.part))); G.graver(dt * (1 + 2.6 * chaleur)); }
      R.scene().viser(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      const pose = b.etat === 'gele' ? 1 : b.etat === 'arrive' ? BU.lisse(3, 0, b.h) : 0; pFond.utiliser().tex('uImg', 0, tFond).f('uI', ...C.img).f('uB', F.x, F.y, F.large * 1.0).f('uL', L.lumiere).f('uS', pose); BU.plein();
      if (b.etat === 'gele' || b.etat === 'arrive') G.dessiner(b, C); G.casse.dessiner(C); BU.rendu.rupture(C, T.t + T.reste, tVrai); BU.eclat.menage(T.t);
      R.finir(C);
    },
    lumiere: 1.25,
    pince(k) { recul = k < 1 ? recul + (1 - k) : 0; if (recul > 0.22) { recul = 0; return 'etabli'; } },
    doigt(phase, d) {
      if (phase === 'pose') { Object.assign(d, { v: viser(d.x, d.y), genre: null, tenu: 0, tn: d.t }); d.n = d.v && d.v.m; doigts.add(d); return; }
      if (phase === 'bouge') {
        const dt = Math.max(1, d.t - d.tn); d.tn = d.t; if (!d.genre && Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.genre = 'tourne';
        if (d.genre === 'tourne') { const k = d.dx / (BU.ecran.l * 0.15); b.rot += k * 0.75; b.vrot = BU.borne(k / dt * 1000, -5, 5) * 0.75;
          const v = viser(d.x, d.y); if (v && d.n && G.part < 0.9) { const s = Math.max(0.012, dt / 1000), f = [0, 1, 2].map((i) => (v.m[i] - d.n[i]) / s), l = Math.hypot(...f), q = Math.min(1, 2 / Math.max(l, 1e-3)); BU.peau.pousser(v.m, f.map((x) => x * q), 0.005, 0.5); } d.n = v && v.m; }
        return;
      }
      doigts.delete(d); if (d.genre === 'souffle') { souffle = Math.max(0, souffle - 1); if (d.duree > 450) return; d.genre = null; } if (phase === 'annule') return;
      if (!d.genre && d.duree < 450) { const v = viser(d.x, d.y); if (v) toucher(v, d); else if (b.etat === 'finie' && b.t > 1.2) nouvelle(); }
    },
    mesures: [{ nom: 'liquide', faire() { nouvelle(); b.h = 0.1; } }, { nom: 'à demi prise', faire() { while (G.T < 9) G.avancer(1 / 30); G.graver(1, true); } }, { nom: 'prise', faire() { while (G.T < 26) G.avancer(1 / 30); G.graver(1, true); } }],
    essai: { b, toucher, G, nouvelle, F, get C() { return C; }, viser, vider: () => { souffle = 0; } }
  };
})(window);
