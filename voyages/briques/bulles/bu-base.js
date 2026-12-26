/* La peau du ciel · socle : contexte WebGL 2 unique, programmes compilés sans figer, images, hasard reproductible, temps à pas fixe, caméra douce.
   Se charge aussi dans Node (sans contexte) : seuls BU.hasard et BU.camera y servent. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const melange = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  BU.borne = borne; BU.melange = melange; BU.lisse = lisse;

  /* hasard reproductible (mulberry32) */
  BU.hasard = (graine) => {
    let s = graine >>> 0;
    const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.entre = (a, b) => a + (b - a) * f();
    f.gauss = () => { const u = Math.max(1e-9, f()); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * f()); };
    return f;
  };

  /* annonce de la préparation : vraies étapes */
  const prepare = (scene, fait, total) => { racine.VOYAGES_PREPARE = scene ? { scene, fait, total } : null; };
  BU.prepare = prepare;

  /* ---- WebGL ---- */
  BU.gl = null; BU.sait = {};
  BU.ouvrir = (canevas) => {
    const gl = canevas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    BU.gl = gl; BU.canevas = canevas;
    const cf = gl.getExtension('EXT_color_buffer_float'), chf = gl.getExtension('EXT_color_buffer_half_float');
    BU.sait = { flottant: !!cf, demi: !!(cf || chf), parallele: gl.getExtension('KHR_parallel_shader_compile') };
    /* format des images en grande dynamique : 11-11-10 si possible, sinon demi-flottants, sinon 8 bits (repli) */
    BU.sait.hdr = cf ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : chf ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    BU.sait.sim = BU.sait.demi ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : null;
    canevas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); BU.perdu = true; });
    BU.vide = gl.createVertexArray();
    return gl;
  };

  const ENTETE = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;\n';
  BU.ENTETE = ENTETE;
  BU.VS_PLEIN = 'out vec2 vUv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const programmes = BU.programmes = [];
  /* BU.programme(nom, vs, fs) : compilation lancée tout de suite, lue plus tard ; u('nom') donne l'emplacement */
  BU.programme = (nom, vs, fs) => {
    const gl = BU.gl, P = { nom, p: gl.createProgram(), lieux: Object.create(null), pretes: false };
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, ENTETE + src); gl.compileShader(s); gl.attachShader(P.p, s); return s; };
    P.vs = mk(gl.VERTEX_SHADER, vs || BU.VS_PLEIN); P.fs = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(P.p);
    P.fini = () => P.pretes || !BU.sait.parallele || gl.getProgramParameter(P.p, BU.sait.parallele.COMPLETION_STATUS_KHR);
    P.verifier = () => {
      if (P.pretes) return P;
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('Nuanceur « ' + nom + ' » : ' + (gl.getShaderInfoLog(P.vs) || '') + (gl.getShaderInfoLog(P.fs) || '') + (gl.getProgramInfoLog(P.p) || ''));
      gl.deleteShader(P.vs); gl.deleteShader(P.fs); P.pretes = true; return P;
    };
    P.u = (n) => (n in P.lieux ? P.lieux[n] : (P.lieux[n] = gl.getUniformLocation(P.p, n)));
    P.utiliser = () => { P.verifier(); gl.useProgram(P.p); return P; };
    P.f = (n, ...v) => { const l = P.u(n); if (l !== null) gl['uniform' + v.length + 'f'](l, ...v); return P; };
    P.i = (n, v) => { gl.uniform1i(P.u(n), v); return P; };
    P.tex = (n, unite, t, cible) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(cible || gl.TEXTURE_2D, t); gl.uniform1i(P.u(n), unite); return P; };
    programmes.push(P); return P;
  };
  BU.plein = () => { const gl = BU.gl; gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  /* attend tous les programmes sans bloquer (10 s au plus, puis on lit quand même) ; un nuanceur raté est retiré : il ne bloque pas les lieux suivants */
  BU.programmesPrets = () => new Promise((ok, non) => {
    const t0 = Date.now();
    const voir = () => {
      const faits = programmes.filter((P) => P.fini()).length; prepare('nuanceurs', faits, programmes.length);
      if (faits < programmes.length && Date.now() - t0 < 10000) return setTimeout(voir, 16);
      let rate = null; for (let i = programmes.length; i--;) { try { programmes[i].verifier(); } catch (e) { rate = e; programmes.splice(i, 1); } }
      if (rate) non(rate); else ok();
    };
    voir();
  });

  /* texture + tampon de rendu ; f = [interne, format, type] */
  BU.cible = (l, h, f, options) => {
    const gl = BU.gl, o = options || {}, t = gl.createTexture(), fb = gl.createFramebuffer(), fl = o.filtre || gl.LINEAR;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], l, h, 0, f[1], f[2], null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const bon = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, fb, l, h, bon, viser() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, l, h); }, jeter() { gl.deleteTexture(t); gl.deleteFramebuffer(fb); } };
  };
  BU.double = (l, h, f, o) => { const D = { a: BU.cible(l, h, f, o), b: BU.cible(l, h, f, o), l, h, echanger() { const x = D.a; D.a = D.b; D.b = x; } }; return D; };

  /* ---- images : BU.images.charger({nom: url|data}) → promesse ; BU.images.nom est un ImageBitmap ou une Image ---- */
  BU.images = {
    async charger(liste) {
      const noms = Object.keys(liste); let fait = 0; prepare('images', 0, noms.length);
      await Promise.all(noms.map(async (n) => {
        const im = new Image(); im.decoding = 'async'; im.src = liste[n];
        await Promise.race([im.decode(), new Promise((_, non) => setTimeout(() => non(new Error('image ' + n + ' trop longue')), 15000))]);
        BU.images[n] = im; prepare('images', ++fait, noms.length);
      }));
      return BU.images;
    },
    texture(im, o) {
      const gl = BU.gl, t = gl.createTexture(); o = o || {};
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.renverser);
      gl.texImage2D(gl.TEXTURE_2D, 0, o.brut ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.tour ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
  };

  /* ---- boucle : simulation à pas fixe rattrapée (bornée par un budget de calcul), dessin une fois par image ---- */
  BU.temps = { facteur: 1, pas: 1 / 60, t: 0, reste: 0, budget: 9, calcul: 0 };
  BU.boucle = (simuler, dessiner) => {
    const T = BU.temps; let avant = 0, vivante = true, manuel = false;
    const avancer = (dt) => {
      T.reste += Math.min(dt, 0.35) * T.facteur;
      const t0 = performance.now(); let n = 0;
      while (T.reste >= T.pas) { simuler(T.pas); T.t += T.pas; T.reste -= T.pas; if (++n >= 21 || performance.now() - t0 > T.budget) { T.reste = Math.min(T.reste, T.pas); break; } }
    };
    const image = (t) => {
      if (!vivante) return; requestAnimationFrame(image); if (manuel || BU.perdu) return;
      const dt = avant ? Math.max(0, (t - avant) / 1000) : 1 / 60; avant = t;
      const c0 = performance.now(); avancer(dt); dessiner(dt); T.calcul = melange(T.calcul, performance.now() - c0, 0.1);
    };
    requestAnimationFrame(image);
    return { arreter() { vivante = false; }, manuel(oui) { manuel = oui; avant = 0; }, pas(dt, n) { for (let i = 0; i < (n || 1); i++) { const b = T.budget; T.budget = 1e9; avancer(dt); T.budget = b; } dessiner(dt); } };
  };

  /* ---- caméra en orbite, amortie ; angles en radians, distance en cm ---- */
  BU.camera = (o) => {
    const C = Object.assign({ lacet: 0, tangage: 0, dist: 60, vx: 0, vy: 0, vd: 0, cible: [0, 0, 0], champ: 0.5, min: 20, max: 90, haut: 0.75, bas: -0.5 }, o);
    C.but = { lacet: C.lacet, tangage: C.tangage, dist: C.dist, cible: C.cible.slice() };
    C.avancer = (dt) => {
      C.but.tangage = borne(C.but.tangage, C.bas, C.haut); C.but.dist = borne(C.but.dist, C.min, C.max);
      const k = 1 - Math.exp(-9 * dt), kc = 1 - Math.exp(-3 * dt);
      C.lacet += (C.but.lacet - C.lacet) * k; C.tangage += (C.but.tangage - C.tangage) * k; C.dist += (C.but.dist - C.dist) * k;
      for (let i = 0; i < 3; i++) C.cible[i] += (C.but.cible[i] - C.cible[i]) * kc;
    };
    /* base : d (droite), h (haut), f (vers l'avant), o (œil) */
    C.base = () => {
      const cl = Math.cos(C.lacet), sl = Math.sin(C.lacet), ct = Math.cos(C.tangage), st = Math.sin(C.tangage);
      const f = [-sl * ct, -st, -cl * ct], d = [cl, 0, -sl], h = [-sl * st, ct, -cl * st];
      return { d, h, f, o: [C.cible[0] - f[0] * C.dist, C.cible[1] - f[1] * C.dist, C.cible[2] - f[2] * C.dist] };
    };
    return C;
  };
  /* ---- commun aux lieux (posé pour la coquille) ----
     BU.dire(nom, donnees) / BU.ecouter(nom, f) : évènements (sons, lieux entre eux).
     BU.ecran : l, h en pixels CSS ; k = pixels du canevas par pixel CSS (canevas = l*k × h*k).
     BU.lieux.<id> : les lieux ; BU.aller(id) est posé par bu-coquille.js. */
  const oreilles = Object.create(null);
  BU.ecouter = (nom, f) => { (oreilles[nom] || (oreilles[nom] = [])).push(f); };
  BU.dire = (nom, donnees) => { const l = oreilles[nom]; if (l) for (const f of l) { try { f(donnees || {}); } catch (e) { console.error(e); } } };
  BU.ecran = { l: racine.innerWidth || 1280, h: racine.innerHeight || 800, k: 1 };
  BU.qualite = { niveau: 2, echelle: 1 };
  BU.lieux = BU.lieux || {};
  /* source d'une image du module : la page construite les porte en clair (BU_DONNEES), index.html les lit par leur chemin */
  BU.src = (chemin) => (racine.BU_DONNEES && racine.BU_DONNEES[chemin]) || chemin;
  /* le ciel de l'atelier (panorama relevé), une seule fois pour tous les lieux : await BU.ciel() ; ensuite BU.film.lier(prog, unite) */
  let leCiel = null;
  BU.ciel = () => leCiel || (leCiel = (async () => {
    await BU.images.charger({ panorama: BU.src('images/panorama.webp') });
    BU.film.programmesCiel(); await BU.programmesPrets(); await BU.film.preparerCiel(BU.images.panorama);
  })().catch((e) => { leCiel = null; throw e; }));
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
