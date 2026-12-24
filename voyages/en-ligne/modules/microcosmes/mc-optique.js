/* Microcosmes — mc-optique.js : l'optique commune des appareils. Charge une `scene` (voir briques/echantillon) dans le nuanceur unique
   (mc-glsl.js, produit depuis mc-optique.glsl par construire.mjs) et le rend avec les réglages `R` d'un appareil.
   MCOPT.creer(canvas) → { ok, scene(sc), rendre(R), taille(l,h), vider(), pixel() } ; MCOPT.physique : formules d'optique partagées. */
(function () {
  'use strict';
  const LAMBDA = 0.55;            // µm, lumière verte (le maximum de sensibilité de l'œil)
  // ---- formules partagées (utilisées par les appareils pour afficher des valeurs justes) ----
  const physique = {
    resolution: (ON) => 0.61 * LAMBDA / ON,                       // µm : limite de résolution (critère de Rayleigh)
    profondeurChamp: (ON, n) => LAMBDA * (n || 1) / (ON * ON),    // µm : épaisseur nette
    champ_um: (grossissementObjectif, indice) => (indice || 20) * 1000 / grossissementObjectif,
    grossissementUtile: (ON) => [500 * ON, 1000 * ON],            // au-delà : « grossissement vide »
    nomLongueur(um) {
      if (um >= 1000) return [um / 1000, 'mm'];
      if (um >= 1) return [um, 'µm'];
      if (um >= 0.001) return [um * 1000, 'nm'];
      return [um * 10000, 'Å'];
    },
    // longueur « ronde » (1, 2, 5 × 10^n) la plus proche d'une cible en µm
    ronde(cible) {
      const e = Math.pow(10, Math.floor(Math.log10(cible))), m = cible / e;
      const k = m >= 5 ? 5 : m >= 2 ? 2 : 1; return k * e;
    },
    texteLongueur(um) {
      const [v, u] = physique.nomLongueur(um);
      return (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(+v.toPrecision(2)).replace('.', ',')) + ' ' + u;
    },
  };

  const U = {   // nom → type de setter
    uNiv: 4, uSz: 2, uHas: 4, uRes: 2, uC: 2, uTeinte: 3, uFond: 3, uFluo: 4, uStig: 2, uK0: 4, uK1: 4, uK2: 4, uGrid: 2, uView: 2,
    uChamp: 1, uRot: 1, uZ: 1, uZ0: 1, uRelief: 1, uHdir: 1, uNA: 1, uN: 1, uOuv: 1, uCh: 1, uCondH: 1, uPolRot: 1, uLamp: 1, uOilBad: 1, uPhaseOK: 1,
    uPolAng: 1, uAnalyseur: 1, uBire: 1, uT: 1, uRond: 1, uDust: 1, uKV: 1, uTilt: 1, uBright: 1, uContr: 1, uFocusErr: 1, uNoise: 1, uCharge: 1, uScan: 1,
    uVieK: 4, uVieL: 2, uFausse: 1, uBeam: 1, uAp: 1, uDef: 1, uDamage: 1, uPhos: 1, uEcl: 1, uLAng: 1,
    uType: 'i', uMode: 'i', uDet: 'i',
  };
  const PAR_DEFAUT = {
    champ: 500, cx: 0, cy: 0, rot: 0, z: 0, z0: 0, relief: 20, hdir: -1, ON: .25, n: 1, ouv: .8, ch: 1, condH: .5, polRot: 0, lampe: 1, huileManque: 0, phaseOK: 1,
    polAng: 0, analyseur: 0, bire: .15, t: 0, rond: 1, poussiere: .5, teinte: [1, 1, 1], fond: [.94, .93, .88], fluo: [0, 1, 1, 0], kv: 10, inclinaison: 0, lum: 0, contr: 1.1,
    erreurFoyer: 0, bruit: .1, charge: 0, scan: 2, fausse: 0, stig: [0, 0], k: [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]], faisceau: 1, ap: .6, defoc: 0, degats: 0, phos: 1,
    grille: [0, 0], vue: [0, 0], ecl: 1, angLum: .8, type: 0, mode: 0, det: 0,
  };

  function creer(canvas, options) {
    const o = { ok: false, sc: null, tex: [], vide: null };
    options = options || {};
    let gl = null, prog = null, loc = {};
    try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }); } catch (e) { gl = null; }
    // Un programme par famille d'appareil : le type (et la vie des cultures, propre à l'inversé) y sont des constantes. Le même nuanceur
    // compilé d'un bloc prenait bien plus longtemps à s'ouvrir ; ici, chaque appareil n'attend que sa part.
    let programmes = {};
    function programme(type) {
      const p0 = programmes[type]; if (p0) { if (prog !== p0.p) { prog = p0.p; loc = p0.loc; gl.useProgram(prog); } return; }
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      let src = window.MC_GLSL.replace('uniform int uType, uMode, uDet;', 'uniform int uMode, uDet; const int uType = ' + type + ';');
      if (type !== 1) src = src.replace(/uniform vec4 uVieK;/, 'const vec4 uVieK = vec4(0.);').replace(/uniform vec2 uVieL;/, 'const vec2 uVieL = vec2(1., 0.);');
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, src)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      gl.useProgram(p); const l = {}; for (const k of Object.keys(U)) l[k] = gl.getUniformLocation(p, k);
      ['uA0', 'uH0', 'uF0', 'uA1', 'uH1', 'uF1', 'uVie'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, n), i));
      programmes[type] = { p, loc: l }; prog = p; loc = l;
    }
    function initGL() {
      if (!(gl && window.MC_GLSL)) return;
      o.tex = [];
      try {
        programmes = {}; prog = null;                       // chaque programme se compile au premier regard dans son appareil
        const px = new Uint8Array([200, 200, 200, 255]);
        o.vide = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.vide); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < 6; i++) o.tex.push(gl.createTexture());
        o.texVie = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, o.texVie); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([0, 0, 1, 1])); gl.activeTexture(gl.TEXTURE0);
        o.ok = true;
      } catch (e) { console.warn('MCOPT : repli 2D', e); gl = null; o.ok = false; }
    }
    initGL();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); o.ok = false; });
    // Android peut reprendre le contexte : on recrée programme et textures, puis on remonte la lame courante.
    if (window.SOCLE && SOCLE.gardeGL) SOCLE.gardeGL(canvas, { perdu() { o.ok = false; }, restaure() { initGL(); if (o.ok && o.sc) o.scene(o.sc); if (window.MC && MC.redessiner) MC.redessiner(); } });
    const ctx2 = o.ok ? null : canvas.getContext('2d');

    function charger(i, source, repete) {
      gl.activeTexture(gl.TEXTURE0 + i);
      if (!source) { gl.bindTexture(gl.TEXTURE_2D, o.vide); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return false; }
      gl.bindTexture(gl.TEXTURE_2D, o.tex[i]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); } catch (e) { console.warn('MCOPT : image illisible (file:// ?)', e.message); gl.bindTexture(gl.TEXTURE_2D, o.vide); return false; }   // image « tainted » en file:// : on retombe sur un gris
      gl.generateMipmap(gl.TEXTURE_2D);
      const w = repete ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return true;
    }
    // Charge une scène : jusqu'à deux niveaux (large puis fin)
    o.scene = function (sc) {
      o.sc = sc; o.src = sc && sc.niveaux && sc.niveaux[0] ? sc.niveaux[0].albedo : null;
      if (!o.ok || !sc || !sc.niveaux || !sc.niveaux.length) return;
      const n0 = sc.niveaux[0], n1 = sc.niveaux[1] || null;
      const rep = !!sc.repete;
      o.has = [0, 0, 0, 0];
      o.a0 = charger(0, n0.albedo, rep);
      o.has[0] = charger(1, n0.hauteur, rep) ? 1 : 0;
      o.has[1] = charger(2, n0.fluo, rep) ? 1 : 0;
      if (n1) { o.a1 = charger(3, n1.albedo, rep); o.has[2] = charger(4, n1.hauteur, rep) ? 1 : 0; o.has[3] = charger(5, n1.fluo, rep) ? 1 : 0; } else { charger(3, null); charger(4, null); charger(5, null); }
      const dim = (im) => im ? (im.naturalWidth || im.width || 1024) : 1;
      o.vieV = -1; o.toileV = 0; if (sc.vie) o.vie(sc.vie);
      o.niv = [n1 ? 2 : 1, n0.w_um, n1 ? n1.w_um : n0.w_um, rep ? 1 : 0];
      o.sz = [dim(n0.albedo), n1 ? dim(n1.albedo) : dim(n0.albedo)];
      o.vider();
    };
    // culture vivante : le champ de vie (et, pour les fibroblastes, le tapis recomposé) n'est renvoyé que s'il a changé
    o.vie = function (V) {
      if (!o.ok || !V) return;
      if (V.toileVersion && V.toileVersion !== o.toileV) { o.toileV = V.toileVersion; o.a0 = charger(0, V.albedo, true); if (V.fluoToile) o.has[1] = charger(2, V.canaux ? V.canaux() : V.fluoToile, true) ? 1 : 0; }
      if (V.version === o.vieV) return; o.vieV = V.version; gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, o.texVie); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, V.N, V.N, 0, gl.RGBA, gl.FLOAT, V.champ);
    };
    o.taille = function (l, h) { if (canvas.width !== l || canvas.height !== h) { canvas.width = l; canvas.height = h; o.vider(); } };
    o.vider = function () { if (o.ok) { gl.clearColor(.02, .03, .03, 1); gl.clear(gl.COLOR_BUFFER_BIT); } else if (ctx2) { ctx2.clearRect(0, 0, canvas.width, canvas.height); } };
    o.perdu = () => !o.ok || (gl && gl.isContextLost());

    o.rendre = function (R) {
      R = Object.assign({}, PAR_DEFAUT, R);
      if (!o.sc || !o.sc.niveaux) return;
      if (!o.ok) return repli(R);
      try { programme(R.type | 0); } catch (e) { console.warn('MCOPT', e.message); o.ok = false; return repli(R); }
      gl.viewport(0, 0, canvas.width, canvas.height);
      const set = (k, v) => {
        const t = U[k], l = loc[k]; if (l == null) return;
        if (t === 'i') gl.uniform1i(l, v | 0);
        else if (t === 1) gl.uniform1f(l, +v);
        else gl['uniform' + t + 'fv'](l, v);
      };
      const h = o.has || [0, 0, 0, 0];
      const nv = o.sc.niveaux;
      const lie = (i, present) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, present ? o.tex[i] : o.vide); };
      lie(0, o.a0); lie(1, h[0]); lie(2, h[1]); lie(3, nv.length > 1 && o.a1); lie(4, h[2]); lie(5, h[3]); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, o.texVie); const vi = o.sc.vie; set('uVieK', vi ? [1, 1, vi.fond, vi.gain || 1] : [0, 0, 0, 0]); set('uVieL', vi ? [vi.fluoEchelle || 1, vi.source ? 0 : 1] : [1, 0]);
      set('uNiv', o.niv); set('uSz', o.sz); set('uHas', h); set('uRes', [canvas.width, canvas.height]); set('uC', [R.cx, R.cy]);
      set('uChamp', R.champ); set('uRot', R.rot); set('uZ', R.z); set('uZ0', R.z0); set('uRelief', R.relief); set('uHdir', R.hdir);
      set('uNA', R.ON); set('uN', R.n); set('uOuv', R.ouv); set('uCh', R.ch); set('uCondH', R.condH); set('uPolRot', R.polRot); set('uLamp', R.lampe);
      set('uOilBad', R.huileManque); set('uPhaseOK', R.phaseOK); set('uPolAng', R.polAng); set('uAnalyseur', R.analyseur); set('uBire', R.bire);
      set('uT', R.t); set('uRond', R.rond); set('uDust', R.poussiere); set('uTeinte', R.teinte); set('uFond', R.fond); set('uFluo', R.fluo);
      set('uKV', R.kv); set('uTilt', R.inclinaison); set('uBright', R.lum); set('uContr', R.contr); set('uFocusErr', R.erreurFoyer); set('uNoise', R.bruit);
      set('uCharge', R.charge); set('uScan', R.scan); set('uFausse', R.fausse); set('uStig', R.stig);
      set('uK0', R.k[0]); set('uK1', R.k[1]); set('uK2', R.k[2]);
      set('uBeam', R.faisceau); set('uAp', R.ap); set('uDef', R.defoc); set('uDamage', R.degats); set('uPhos', R.phos); set('uGrid', R.grille);
      set('uView', R.vue); set('uEcl', R.ecl); set('uLAng', R.angLum);
      set('uType', R.type); set('uMode', R.mode); set('uDet', R.det);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Repli sans WebGL : l'image de la lame, recadrée et floutée (pas de contrastes)
    function repli(R) {
      const c = ctx2; if (!c || !o.src) return;
      const w = canvas.width, h = canvas.height, n0 = o.sc.niveaux[0];
      c.save(); c.fillStyle = '#101010'; c.fillRect(0, 0, w, h);
      const px = Math.min(w, h) / R.champ, W = n0.w_um * px;
      const dz = Math.abs(R.z - R.z0), flou = Math.min(14, dz * R.ON * 0.8 * px * 0.5);
      c.filter = flou > .4 ? 'blur(' + flou.toFixed(1) + 'px)' : 'none';
      c.drawImage(o.src, w / 2 - (R.cx * px) - W / 2, h / 2 - (R.cy * px) - W / 2, W, W);
      c.restore();
    }
    return o;
  }
  window.MCOPT = { creer, physique, PAR_DEFAUT, LAMBDA };
})();
