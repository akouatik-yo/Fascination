/* La Cathédrale de poche · noyau : état, bus, montages, palettes, contexte GL, boucle. Contrat : CONTRAT.md. */
(function () {
  'use strict';
  const KC = (window.KC = window.KC || {});
  const d = document;

  // ---------- état ----------
  KC.etat = {
    espace: 'tube', recul: 0, angle: 0, main: false, zoom: 1,
    montage: 'd30', charge: 'eclats', palette: 'vitrail', nombre: 46,
    fond: 'noir', perte: 0.06, promenade: true, plein: false, ouvert: false,
    heure: 12, graine: 88, vivant: false
  };
  const ecouteurs = new Map();
  KC.bus = {
    on(nom, fn) { if (!ecouteurs.has(nom)) ecouteurs.set(nom, new Set()); ecouteurs.get(nom).add(fn); return () => ecouteurs.get(nom).delete(fn); },
    emettre(nom, detail) { const s = ecouteurs.get(nom); if (s) for (const fn of s) { try { fn(detail); } catch (e) { console.error(e); } } }
  };
  KC.regler = function (o) {
    const cles = [];
    for (const k in o) if (KC.etat[k] !== o[k]) { KC.etat[k] = o[k]; cles.push(k); }
    if (cles.length) KC.bus.emettre('etat', { cles });
  };

  KC.MONTAGES = [
    { id: 'd60', nom: 'Deux miroirs à 60°', court: 'Six poires', famille: 'rosaces', type: 'rosace', n: 3, secteurs: 6 },
    { id: 'd45', nom: 'Deux miroirs à 45°', court: 'Huit poires', famille: 'rosaces', type: 'rosace', n: 4, secteurs: 8 },
    { id: 'd30', nom: 'Deux miroirs à 30°', court: 'Douze poires', famille: 'rosaces', type: 'rosace', n: 6, secteurs: 12 },
    { id: 'd22', nom: 'Deux miroirs à 22,5°', court: 'Seize poires', famille: 'rosaces', type: 'rosace', n: 8, secteurs: 16 },
    { id: 't60', nom: 'Trois miroirs 60·60·60', court: 'Ruche', famille: 'pavages', type: 'triangle', angles: [60, 60, 60] },
    { id: 't45', nom: 'Trois miroirs 90·45·45', court: 'Carreaux', famille: 'pavages', type: 'triangle', angles: [90, 45, 45] },
    { id: 't30', nom: 'Trois miroirs 90·60·30', court: 'Étoiles', famille: 'pavages', type: 'triangle', angles: [90, 60, 30] },
    { id: 'carre', nom: 'Quatre miroirs en carré', court: 'Tapisserie', famille: 'raretes', type: 'carre' },
    { id: 'cone', nom: 'Bout conique', court: 'Boule à facettes', famille: 'raretes', type: 'cone', n: 6, secteurs: 12 }
  ];
  KC.FAMILLES = [
    { id: 'rosaces', nom: 'Rosaces', aide: 'deux miroirs' },
    { id: 'pavages', nom: 'Pavages', aide: 'trois miroirs' },
    { id: 'raretes', nom: 'Raretés', aide: 'quatre miroirs, cône' }
  ];
  KC.montage = () => KC.MONTAGES.find((m) => m.id === KC.etat.montage) || KC.MONTAGES[2];
  KC.CHARGES = ['eclats', 'perles', 'huile', 'doreur', 'phosphore'];
  KC.PALETTES = {
    vitrail: { nom: 'Vitrail', hex: ['#1d52e0', '#d61b34', '#0ca864', '#f4a214', '#822cc9', '#f2f6ff'] },
    ocean: { nom: 'Océan', hex: ['#0e43bd', '#00a6b4', '#2ad8c2', '#0b5b75', '#dffbf7', '#ff6d58'] },
    automne: { nom: 'Automne', hex: ['#be3416', '#ee6d17', '#efa724', '#7f8f2c', '#7e1938', '#965224'] },
    bonbons: { nom: 'Bonbons', hex: ['#ff5692', '#4ee8b6', '#ffe646', '#5882ff', '#ff8f30', '#b65cff'] },
    aube: { nom: 'Aube', hex: ['#fff8e6', '#f7e7b4', '#e8c46a', '#fffdf5', '#d9b25a', '#fff1c9'] }
  };

  KC.alea = function (graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  KC.inclinaison = [0, 0]; // ajout au vecteur gravité (capteurs, plus tard)
  KC.gravite = () => { const a = KC.etat.angle; return [-Math.sin(a) + KC.inclinaison[0], -Math.cos(a) + KC.inclinaison[1]]; };

  // ---------- images ----------
  const cacheImg = new Map();
  KC.image = function (nom) {
    if (!cacheImg.has(nom)) {
      const url = KC.images && KC.images[nom];
      cacheImg.set(nom, !url ? Promise.resolve(null) : new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; }));
    }
    return cacheImg.get(nom);
  };

  // ---------- toile, qualité, vue ----------
  KC.vue = { w: 1, h: 1, css: { w: 1, h: 1 }, dpr: 1, portrait: true };
  KC.niveau = 'normal';
  // Bords adoucis dans la passe de tonalité (d'après FXAA, T. Lottes 2009) au lieu des échantillons multiples en 16 bits plein écran (10 à 13 ms),
  // gardés au seul palier « beau ». Le calcul se fait sur des valeurs comprimées (c / (1 + lumière)) : une vitre très claire ne bave pas.
  KC.LISSE_GLSL = `
uniform float uLisse;
vec3 comprime(vec2 uv, float ex){ vec3 c = max(texture(uHdr, uv).rgb * ex, 0.0); return c / (1.0 + dot(c, vec3(0.299, 0.587, 0.114))); }
vec3 lisse(vec2 uv, vec3 brut, float ex){
  if (uLisse < 0.5) return brut;
  vec2 px = 1.0 / vec2(textureSize(uHdr, 0));
  const vec3 L = vec3(0.299, 0.587, 0.114);
  vec3 m = comprime(uv, ex);
  float lm = dot(m, L), a = dot(comprime(uv + vec2(-0.5, -0.5) * px, ex), L), b = dot(comprime(uv + vec2(0.5, -0.5) * px, ex), L),
        c = dot(comprime(uv + vec2(-0.5, 0.5) * px, ex), L), d = dot(comprime(uv + vec2(0.5, 0.5) * px, ex), L);
  float mn = min(lm, min(min(a, b), min(c, d))), mx = max(lm, max(max(a, b), max(c, d)));
  if (mx - mn < max(0.02, mx * 0.1)) return brut;
  vec2 dir = vec2((c + d) - (a + b), (a + c) - (b + d));
  float r = max((a + b + c + d) * 0.03125, 0.0078);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8.0, 8.0) * px;
  vec3 un = 0.5 * (comprime(uv - dir / 6.0, ex) + comprime(uv + dir / 6.0, ex));
  vec3 deux = un * 0.5 + 0.25 * (comprime(uv - dir * 0.5, ex) + comprime(uv + dir * 0.5, ex));
  float l2 = dot(deux, L);
  vec3 v = l2 < mn || l2 > mx ? un : deux;
  return v / max(1.0 - dot(v, L), 1e-3) / max(ex, 1e-3);
}`;
  let echelle = 1, Q = null;
  function mesurer() {
    const c = KC.canvas, w = window.innerWidth || 1, h = window.innerHeight || 1;
    let dpr = Math.min(2, window.devicePixelRatio || 1) * echelle;
    dpr = Math.min(dpr, 2560 / Math.max(w, h));
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    KC.vue.css.w = w; KC.vue.css.h = h; KC.vue.w = W; KC.vue.h = H; KC.vue.dpr = W / w; KC.vue.portrait = h >= w;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  }
  /* rayon de la lunette et hauteur de son centre (px CSS) : en portrait le dock occupe le bas, en paysage le côté compte moins */
  KC.rayonLunette = () => { const { w, h } = KC.vue.css; return Math.max(60, Math.min(w * 0.465, h * 0.5 - (w > h && h <= 560 ? 62 : 88))); };
  KC.vueTube = function () {
    const v = KC.vue, plein = KC.etat.plein;
    const base = plein ? Math.hypot(v.w, v.h) * 0.5 : KC.rayonLunette() * v.dpr;
    return { cx: v.w / 2, cy: v.h / 2, R: base * KC.etat.zoom, rot: KC.etat.angle, rd: plein ? 0 : base };
  };
  KC.vueOuverte = () => ({ cx: KC.vue.w / 2, cy: KC.vue.h / 2, R: Math.min(KC.vue.w, KC.vue.h) * 0.4, rot: KC.etat.angle, rd: 0 });

  // ---------- recul (tube ↔ nef) ----------
  let cible = 0, tenu = false;
  KC.recul = {
    DUREE: 9,
    viser(v) { cible = Math.max(0, Math.min(1, v)); tenu = false; },
    tenir(v) { if (!tenu) { tenu = true; cible = KC.etat.recul; } KC.regler({ recul: Math.max(0, Math.min(1, v)) }); },
    lacher() { if (!tenu) return; tenu = false; const r = KC.etat.recul; cible = r > (cible > 0.5 ? 0.75 : 0.18) ? 1 : 0; },
    get cible() { return cible; }
  };
  function avancerRecul(dt) {
    if (tenu) return;
    const r = KC.etat.recul;
    if (r === cible) return;
    // le retour est deux fois plus vif que l'aller
    const pas = dt / (cible > r ? KC.recul.DUREE : KC.recul.DUREE * 0.5);
    KC.regler({ recul: Math.abs(cible - r) <= pas ? cible : r + Math.sign(cible - r) * pas });
  }

  // ---------- modules et boucle ----------
  const ORDRE = ['pieces', 'physique', 'cellule', 'miroirs', 'vitrail', 'nef', 'lumiere', 'neon', 'ecorche', 'bain', 'orgue', 'nuit', 'son', 'sauvegarde', 'interface'];
  KC.erreurs = [];
  const vues = new Set();
  function sur(nom, fn) {
    try { fn(); } catch (e) {
      const cle = nom + ':' + (e && e.message);
      if (!vues.has(cle)) { vues.add(cle); KC.erreurs.push(cle); console.error('[' + nom + ']', e); }
    }
  }
  /* ---------- programmes compilés d'avance (brique gl) : chaque module déclare sources(), l'ancienne scène reste à l'écran pendant ce temps ---------- */
  const travaux = {};
  let socle = null;
  KC.programme = function (gl, vs, fs, nom) {
    if (!socle || socle.gl !== gl) socle = window.VGL.creer(gl.canvas, { nom: 'kc' });
    const P = socle.programme(vs, fs, nom);
    if (!P) throw new Error('[' + nom + '] programme refusé');
    return P.p;
  };
  const GROUPES = { base: ['cellule', 'miroirs'], nef: ['vitrail', 'lumiere', 'nef'], neon: ['neon'], bain: ['bain'], nuit: ['vitrail', 'lumiere', 'nef', 'nuit'], ecorche: ['ecorche'] };
  function preparation(g, urgent) {
    let w = travaux[g];
    if (!w) {
      const liste = [];
      for (const n of GROUPES[g]) { const m = KC[n]; if (m && m.sources) sur(n, () => liste.push(...m.sources())); }
      w = travaux[g] = window.VGL.preparer(KC.gl, liste, { urgent, calme: () => !KC.etat.main, lot: 9000 });
    } else if (urgent && !w.fini) w.presser();
    return w;
  }
  KC.prete = (g) => preparation(g, true).fini;
  function auRepos() { for (const g of ['nef', 'neon', 'bain', 'ecorche', 'nuit']) preparation(g, false); }
  /* le groupe que demande la scène voulue */
  function groupe() {
    const e = KC.etat;
    if (KC.nuit && KC.nuit.actif) return 'nuit';
    if (e.espace === 'bain' || e.espace === 'neon') return e.espace;
    if (e.ouvert) return e.ouvert === 'ecorche' ? 'ecorche' : null;
    return e.recul > 0 || e.espace === 'lanterne' || (KC.recul.cible || 0) > 0 ? 'nef' : null;
  }

  const chacun = (methode, arg) => { for (const n of ORDRE) { const m = KC[n]; if (m && m[methode]) sur(n, () => m[methode](arg)); } };
  const captures = [];
  KC.capturer = (cb) => captures.push(cb); // cb(toile) juste après le dessin, avant que le navigateur ne la vide

  function effacer() {
    const gl = KC.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function dessiner(dt) {
    const e = KC.etat, g = groupe();
    if (g && !KC.prete(g)) { effacer(); return sur('miroirs', () => KC.miroirs.dessiner(null, KC.vueTube())); }   // en attendant : le tube, vivant
    if (KC.nuit && KC.nuit.actif && KC.nuit.dessiner) return sur('nuit', () => KC.nuit.dessiner(dt));
    if (e.espace === 'bain' && KC.bain) return sur('bain', () => KC.bain.dessiner(dt, KC.vueTube()));
    if (e.espace === 'neon' && KC.neon) return sur('neon', () => KC.neon.dessiner(dt, KC.vueTube()));
    if (e.ouvert) {
      effacer();
      if (e.ouvert === 'ecorche' && KC.ecorche) return sur('ecorche', () => KC.ecorche.dessiner(dt, KC.vueOuverte()));
      return sur('cellule', () => KC.cellule.dessiner(null, KC.vueOuverte()));
    }
    if ((e.recul > 0 || e.espace === 'lanterne') && KC.nef) return sur('nef', () => KC.nef.dessiner(dt));
    effacer();
    sur('miroirs', () => KC.miroirs.dessiner(null, KC.vueTube()));
  }

  /* avance la simulation sans dessiner (sert aussi aux essais : __kc.pas(1/60) en boucle) */
  KC.pas = function (dt) {
    const e = KC.etat;
    const attend = travaux.base && groupe() && !KC.prete(groupe());
    if (KC.nuit && KC.nuit.pas && !attend) sur('nuit', () => KC.nuit.pas(dt));
    if (KC.orgue && KC.orgue.pas) sur('orgue', () => KC.orgue.pas(dt));
    if (!attend) avancerRecul(dt);
    KC.gel = e.espace === 'neon' || e.espace === 'bain' || ((e.recul > 0 || e.espace !== 'tube') && !e.vivant && !(KC.nuit && KC.nuit.actif));
    if (KC.interface && KC.interface.pas) sur('interface', () => KC.interface.pas(dt));
    if (!KC.gel && KC.physique) sur('physique', () => KC.physique.pas(dt));
    if (KC.cellule && KC.cellule.rendre) sur('cellule', () => KC.cellule.rendre());
  };

  let dernier = 0, perdu = false, idBoucle = 0;
  function image(t) {
    idBoucle = requestAnimationFrame(image);
    const dt = dernier ? Math.min(0.5, Math.max(0, (t - dernier) / 1000)) : 1 / 60;
    dernier = t;
    if (perdu) return;
    if (Q && !window.VGL.enTravail()) Q.image();
    KC.pas(dt);
    dessiner(dt);
    if (captures.length) for (const cb of captures.splice(0)) sur('capture', () => cb(KC.canvas));
  }

  KC.demarrer = function () {
    const c = (KC.canvas = d.getElementById('kc-toile'));
    const gl = (KC.gl = c.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' }));
    if (!gl) { d.getElementById('kc-sans-gl').hidden = false; return; }
    const redim = () => chacun('redim');
    if (window.QUALITE) {
      // première visite sur tablette ou téléphone : partir à 0,85 de la définition au lieu de la pleine, que l'appareil quitte aussitôt
      try {
        const k = 'voyages-kaleidoscope:qualite2:' + window.QUALITE.signatureAppareil();
        if (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820 && !localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ niveau: 'normal', echelle: 0.85 }));
      } catch (e) { /* stockage refusé */ }
      Q = KC.juge = window.QUALITE.creer({
        niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-kaleidoscope', depart: 'auto', echelleMin: 0.72,   // sous 0,7 le tube est flou
        surChange(niveau, info) { KC.niveau = niveau; echelle = info.echelle; mesurer(); redim(); KC.bus.emettre('qualite', { niveau }); }
      });
      KC.niveau = Q.niveau; echelle = Q.echelle;
    }
    mesurer();
    window.addEventListener('resize', () => { mesurer(); redim(); });
    if (window.SOCLE && SOCLE.gardeGL) SOCLE.gardeGL(c, { perdu() { perdu = true; }, restaure() { perdu = false; chacun('init', gl); redim(); } });
    if (/[?&]nue\b/.test(location.search)) KC.etat.promenade = false;
    window.__kc = KC;
    return preparation('base', true).promesse.then(() => {
      if (KC.pieces) sur('pieces', () => KC.pieces.peupler({ charge: KC.etat.charge, palette: KC.etat.palette, nombre: KC.etat.nombre, graine: KC.etat.graine, sansChute: !!KC.reprise }));
      chacun('init', gl);
      KC.bus.emettre('pret');
      idBoucle = requestAnimationFrame(image);
      if (window.SOCLE && SOCLE.pause) SOCLE.pause(() => { cancelAnimationFrame(idBoucle); KC.bus.emettre('cache'); }, () => { dernier = 0; idBoucle = requestAnimationFrame(image); KC.bus.emettre('visible'); });
      setTimeout(auRepos, 1200);
    });
  };
})();
