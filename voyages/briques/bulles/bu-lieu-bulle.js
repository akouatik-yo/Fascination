/* La peau du ciel · le lieu « bulle » : l'ouverture. Une bulle immense sur son anneau ; glisser tourne autour, pincer approche (au bout : l'établi),
   toucher la crève, doigt maintenu dans le vide gonfle, geste vif lance une rafale.
   Pour les autres fichiers :
     BU.lieux.bulle.extensions.push({ simuler(dt), dessiner(C, dt, tVrai), pince(k,x,y) → true si prise, doigt(phase,d) → true si pris, sortir(), outil:{id,icone,action,actif} })
     BU.lieux.bulle.contexte : { cam, C (vue du moment), rayon(x,y), eclater(b,n) } */
(function (racine) {
  'use strict';
  const BU = racine.BU, B = () => BU.bulles, E = () => BU.eclat, R = () => BU.rendu, P = () => BU.peau, T = BU.temps;
  const CAM0 = { lacet: 0, tangage: 0.105, dist: 41 };
  let cam = null, C = null, ralenti = false, tempsRalenti = 0, tenu = null, recul = 0, garde = null, maTex = null, tVrai = 0, souffleDit = 0;
  const doigts = new Set();

  /* le décor peint derrière la bulle : une texture à nous, refaite quand le vitrail change (bu-lumiere-vitrail la compose) */
  const poserDecor = () => {
    const I = BU.images.bulleFond, im = BU.vitrailLumiere ? BU.vitrailLumiere.fond(I) : I;
    const gl = BU.gl, avant = BU.images.texture; let prise = null;
    BU.images.texture = (a, o) => (prise = avant.call(BU.images, a, o));
    try { R().decor(im); } finally { BU.images.texture = avant; }
    if (maTex) gl.deleteTexture(maTex); maTex = prise;
  };
  const vue = () => { const l = BU.canevas.width, h = BU.canevas.height; R().tailler(l, h); C = R().vue(cam, l, h); };
  const rayon = (x, y) => R().rayon(C, x / BU.ecran.l, y / BU.ecran.h);
  const auPlan = (x, y, z) => { const d = rayon(x, y), k = (z - C.o[0] * C.f[0] - C.o[1] * C.f[1] - C.o[2] * C.f[2]) / (d[0] * C.f[0] + d[1] * C.f[1] + d[2] * C.f[2]); return C.o.map((v, i) => v + d[i] * k); };
  const profondeur = () => cam.cible[0] * C.f[0] + cam.cible[1] * C.f[1] + cam.cible[2] * C.f[2];
  const cote = (x, y, z) => { const v = [x - C.o[0], y - C.o[1], z - C.o[2]], p = v[0] * C.f[0] + v[1] * C.f[1] + v[2] * C.f[2]; return BU.borne((v[0] * C.d[0] + v[1] * C.d[1] + v[2] * C.d[2]) / Math.max(1, p * C.tx), -1, 1); };
  const noter = (t) => {
    const b = B();
    for (const ev of b.evenements) {
      if (ev.genre === 'eclat') { E().ajouter(ev, t); if (C) BU.dire('eclat', { r: ev.bulle.r, x: cote(ev.bulle.x, ev.bulle.y, ev.bulle.z), grande: !!ev.bulle.grande }); }
      else if (ev.genre === 'depart') BU.dire('detache', { r: ev.bulle.r });
      else if (ev.genre === 'accolade') BU.dire('accole', { r: ev.paire.b.r });
    }
    b.evenements.length = 0;
  };
  const eclater = (b, n) => {
    const M = B(); M.eclater(b, n); noter(T.t + T.reste);
    if (ralenti) { tempsRalenti = 1; T.facteur = 1 / 45; }
    if (b.grande) for (let i = M.liste.length; i < (BU.qualite.niveau ? 50 : 34); i++) M.file.push(M.t + 0.35 + (i - M.liste.length) * 0.05);
  };
  const accoler = (r1, r2) => { const M = B(), z = 9, a = M.creer(-11 - r1, 8, z, r1, { vie: 90, a: 20, b: 0.9 }), b = M.creer(-11 + r2, 8, z, r2, { vie: 90, a: 0, b: 0.95 }); a.vx = 5; b.vx = -3; const l = M.accoler(a, b); if (l) l.t = 0; };
  const grande = () => { P().naitre(1 + (Math.random() * 999 | 0)); B().poserGrande(9.2); Object.assign(cam.but, CAM0); BU.dire('trempe', {}); };
  const crever = () => { for (const b of B().liste.slice()) if (!b.fixe) setTimeout(() => { if (B().liste.includes(b)) B().eclater(b, [Math.random() - 0.5, Math.random() - 0.5, 1]); }, Math.random() * 420); };
  const ext = () => L.extensions;
  const pris = (f, ...a) => ext().some((x) => x[f] && x[f](...a) === true);

  const L = BU.lieux.bulle = {
    images: { bulleFond: 'images/fenetre.webp' }, kMax: 1.25, lMax: 1600, extensions: [],
    contexte: { get cam() { return cam; }, get C() { return C; }, rayon, eclater },
    programmes() { P().programmes(); R().programmes(); },
    async preparer() {
      await BU.ciel();
      cam = BU.camera({ ...CAM0, cible: [0, 5.7, 0], champ: 0.55, min: 17, max: 78, haut: 0.62, bas: -0.22 });
      P().ouvrir(); R().ouvrir();
      const M = B(); M.graine(5); M.poserGrande(9.2);
      for (let i = 0; i < 44; i++) E().perler(-9, i * 2.39996 + 0.1 * Math.sin(i * 7), 0.07 + 0.2 * Math.pow((i * 0.618) % 1, 2));
    },
    entrer() {
      const M = B();
      if (garde) { M.vider(); M.liste.push(...garde.liste); M.paires.push(...garde.paires); M.grande = garde.grande; E().vider(); E().perles.length = 0; E().perles.push(...garde.perles); garde = null; }
      if (!M.liste.length && !M.file.length) { M.poserGrande(9.2); Object.assign(cam.but, CAM0); Object.assign(cam, CAM0); }
      cam.but.dist = Math.min(cam.but.dist, 60); recul = 0; poserDecor(); vue();
    },
    sortir() {
      const M = B(); if (M.poche.souffle) M.souffler(false);
      for (const x of ext()) if (x.sortir) x.sortir();
      garde = { liste: M.liste.slice(), paires: M.paires.slice(), grande: M.grande, perles: E().perles.slice() };
      M.vider(); M.evenements.length = 0; E().vider(); doigts.clear(); tenu = null; tempsRalenti = 0; T.facteur = 1;
    },
    decor() { if (maTex) poserDecor(); },
    doigt(phase, d) {
      if (!C || pris('doigt', phase, d)) return;
      const M = B();
      if (phase === 'pose') {
        const v = M.viser(C.o, rayon(d.x, d.y)); Object.assign(d, { v, genre: null, n: v && v.n, l0: cam.but.lacet, g0: cam.but.tangage, tenu: 0, trace: [], tn: d.t }); doigts.add(d); return;
      }
      if (phase === 'bouge') {
        const dt = Math.max(1, d.t - d.tn); d.tn = d.t;
        if (!d.genre && Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.genre = d.v && d.v.b.grande ? 'sillage' : 'tourne';
        if (d.genre === 'sillage') {
          const b = d.v.b, v = M.viser(C.o, rayon(d.x, d.y));
          if (v && v.b === b && d.n && M.liste.includes(b)) { const s = Math.max(0.012, dt / 1000), f = [0, 1, 2].map((i) => (v.n[i] - d.n[i]) / s), l = Math.hypot(...f), k = Math.min(1, 2.6 / Math.max(l, 1e-3)); d.trace.push({ n: v.n, f: f.map((q) => q * k), p: Math.min(1.2, 0.25 + l) }); }
          d.n = v && v.b === b ? v.n : null;
        } else if (d.genre === 'tourne') { cam.but.lacet -= d.dx * 0.0062; cam.but.tangage += d.dy * 0.0042; }
        else if (d.genre === 'souffle' && M.poche.temps < 0.3 && Math.hypot(d.x - d.x0, d.y - d.y0) > 18) { M.poche.V = 0; M.souffler(false); d.genre = 'tourne'; }
        return;
      }
      doigts.delete(d);
      /* la durée vient de l'heure des évènements : une image lente ne transforme pas un toucher en souffle */
      if (d.genre === 'souffle') { if (phase === 'leve' && d.duree < 260) { M.poche.V = 0; M.souffler(false); d.genre = null; } else return M.souffler(false); }
      if (phase === 'annule') return;
      const vite = Math.hypot(d.vx, d.vy);
      if (!d.genre && d.duree < 320) {
        if (d.v && M.liste.includes(d.v.b)) eclater(d.v.b, d.v.n);
        else { const p = auPlan(d.x, d.y, profondeur()), b = M.creer(p[0], p[1], p[2], 0.7 + Math.random() * 1.1); M.secouer(b, 0.3); BU.dire('detache', { r: b.r }); }
      } else if (d.genre === 'tourne' && d.duree < 400 && vite > BU.ecran.l * 0.00065) {   /* geste vif : une rafale, et la vue revient où elle était */
        cam.but.lacet = d.l0; cam.but.tangage = d.g0;
        const a = auPlan(d.x0, d.y0, profondeur()), k = [0, 1, 2].map((i) => C.d[i] * d.vx - C.h[i] * d.vy - C.f[i] * 0.15);
        M.rafale(a, k, 11); M.brise(a, k.map((v) => v * 14)); BU.dire('souffle', { force: Math.min(1, vite / 3) });
      }
    },
    pince(k, x, y, dx, dy) {
      if (!C || pris('pince', k, x, y, dx, dy)) return;
      /* reculer au-delà du plus loin : on est de retour à l'établi */
      if (k < 1 && cam.but.dist >= cam.max - 0.5) { recul += 1 - k; if (recul > 0.22) { recul = 0; return 'etabli'; } } else if (k > 1) recul = 0;
      cam.but.dist = BU.borne(cam.but.dist / k, cam.min, cam.max); cam.but.lacet -= dx * 0.0025; cam.but.tangage += dy * 0.002;
    },
    simuler(dt) { B().pas(dt); noter(T.t + dt); for (const x of ext()) if (x.simuler) x.simuler(dt); },
    dessiner(dt, tv) {
      tVrai += dt; const M = B(), p = P();
      for (const d of doigts) {
        if (!d.genre && !d.v && (d.tenu += Math.min(dt, 0.05)) > 0.24 && doigts.size === 1) { d.genre = 'souffle'; M.souffler(true); souffleDit = 0; }
        if (d.genre === 'souffle' && (souffleDit -= dt) <= 0) { souffleDit = 0.25; BU.dire('souffle', { force: 0.4 }); }
        const s = d.trace; if (s && s.length) { const m = s.length, a = s[m - 1]; p.pousser(a.n, a.f, 0.005, a.p); if (m > 2) p.pousser(s[m >> 1].n, s[m >> 1].f, 0.005, s[m >> 1].p); d.trace = []; }
      }
      if (tempsRalenti > 0) { tempsRalenti += dt; T.facteur = tempsRalenti < 4.2 ? 1 / 45 : BU.melange(1 / 45, 1, BU.lisse(4.2, 6.6, tempsRalenti) ** 2); if (tempsRalenti > 6.6) { tempsRalenti = 0; T.facteur = 1; } }
      const g = M.grande, but = cam.but.cible; if (g && !g.fixe) { but[0] = g.x * 0.75; but[1] = g.y * 0.8; but[2] = g.z * 0.5; } else { but[0] = 0; but[1] = 5.7; but[2] = 0; }
      cam.avancer(Math.min(dt, 0.1)); vue(); p.avancer(dt * Math.min(1, T.facteur + 0.02)); E().menage(T.t);
      R().dessiner(C, T.reste / T.pas, T.t + T.reste, tVrai);
      for (const x of ext()) if (x.dessiner) x.dessiner(C, dt, tv);
    },
    get outils() {
      const o = [
        { id: 'grande', nom: 'Une grande bulle', icone: '<circle cx="12" cy="10" r="8"/><path d="M5 20h14M12 18v4"/>', action: grande },
        { id: 'ralenti', nom: 'Au ralenti', icone: '<path d="M6 3h12M6 21h12M7 3c0 5 3 7 5 9 2-2 5-4 5-9M7 21c0-5 3-7 5-9 2 2 5 4 5 9"/>', action: () => { ralenti = !ralenti; if (!ralenti) { T.facteur = 1; tempsRalenti = 0; } }, actif: () => ralenti },
        { id: 'souffle', nom: 'Souffler pour de vrai', icone: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>', action: () => BU.souffle.basculer(), actif: () => !!(BU.souffle && (typeof BU.souffle.actif === 'function' ? BU.souffle.actif() : BU.souffle.actif)), visible: () => !!(BU.souffle && BU.souffle.basculer) }
      ];
      for (const x of this.extensions) if (x.outil) o.push(x.outil);
      if (BU.vitrailLumiere) o.push(BU.vitrailLumiere.outil);
      return o;
    },
    mesures: [
      { nom: 'une seule, immense', faire() { const M = B(); M.vider(); M.poserGrande(9.2); Object.assign(cam.but, CAM0); } },
      { nom: 'gros plan', faire() { cam.but.dist = 21; } },
      { nom: 'immense et cinquante', faire() { Object.assign(cam.but, CAM0); B().arrivee(50); } },
      { nom: 'six accolées', faire() { for (let i = 0; i < 6; i++) accoler(1.5 + i * 0.3, 2 + i * 0.4); } },
      { nom: 'tout éclate', faire() { crever(); } }
    ],
    essai: { eclater, grande, accoler }
  };
})(window);
