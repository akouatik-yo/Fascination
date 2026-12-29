/* Les maladroits — ml-figurines.js : du plan (JSON) à la créature en relief.
 *  ML.figurines.atelier(THREE, sc) → A : matières, textures, formes (partagées entre toutes les figurines d'une scène)
 *    A.preparer(plan) → promesse (images décodées, reliefs gonflés) · A.figurine(plan, { rang, vedette, teinte, graine }) → figurine (immédiate, se complète seule)
 *    A.gonfler(contour|masque, prof, options) → { geometrie, surface(x, y) → {z, nx, ny, nz} } : toute silhouette fermée devient un volume rembourré (dessins libres compris)
 *  figurine : { groupe, plan, poses(prec, act, alpha), humeur(o), choc(piece, impulsion), pas(t, dt, ctx), etat… }
 *
 *  Trois façons de fabriquer une pièce :
 *    relief   silhouette + photo de l'objet, gonflées en volume (galet, brosse, noix, dé, bouton…)
 *    chaîne   des pièces souples qui se suivent (ressort, fil gainé, feutre cousu, tricot, soufflet, tortillon) forment UN seul objet continu
 *             qui passe par les vraies articulations : le genou plie, il ne se casse pas en deux bâtons
 *    tournée  formes simples faites ici (allumette, perle, petit bouton, chausson)
 *  Aucune pose n'est inventée : tout vient de x, y, a. Seuls les paupières, le tremblement d'un ressort et l'écrasement d'une matière molle au choc s'ajoutent. */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
  const alea = (graine) => { let a = (graine >>> 0) || 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // paupières et laines : des feutres teints à la main (couleurs linéaires, sourdes)
  const TEINTES = {
    brique: [0.40, 0.066, 0.035], moutarde: [0.50, 0.265, 0.030], mousse: [0.115, 0.165, 0.035], nuit: [0.030, 0.060, 0.150],
    creme: [0.62, 0.50, 0.34], prune: [0.185, 0.045, 0.085], canard: [0.030, 0.145, 0.150], rose: [0.50, 0.20, 0.17],
  };
  const ORDRE = ['brique', 'moutarde', 'canard', 'prune', 'mousse', 'rose', 'nuit', 'creme'];

  // d'où vient l'image de chaque objet : photo, rotation (quarts de tour), miroir, part de volume (1 : boule, plus grand : galette aux bords ronds)
  const PHOTOS = {
    'galet-ocre': { p: 'galet-ocre', v: 1 }, chaussette: { p: 'chaussette', v: 1.3 }, cuillere: { p: 'cuillere', v: 1.2, mir: 1 }, 'pomme-de-pin': { p: 'pomme-de-pin', v: 1, q: -1, bosse: 0.35 },
    brosse: { p: 'brosse', v: 3 }, bobine: { p: 'bobine', v: 1.1 }, 'de-a-coudre': { p: 'de', v: 1, metal: 0.75, rug: 0.42 }, bouton: { p: 'bouton', v: 5, rug: 0.3 }, bouchon: { p: 'bouchon', v: 1.05 },
    noix: { p: 'noix', v: 1, bosse: 0.25 }, pince: { p: 'pince', v: 4 }, gomme: { p: 'gomme', v: 4, plat: 0.19 }, cle: { p: 'cle', v: 2, metal: 0.8, rug: 0.38 }, pinceau: { p: 'pinceau', v: 1.6 },
    escargot: { p: 'escargot', v: 1.2, rug: 0.4 }, theiere: { p: 'theiere', v: 1, metal: 0.8, rug: 0.35 }, pelote: { p: 'pelote', v: 1, bosse: 0.2 }, grelot: { p: 'grelot', v: 1, metal: 0.85, rug: 0.3 },
    gland: { p: 'gland', v: 1, rug: 0.4 }, roue: { p: 'roue', v: 1.2, net: 1 }, pot: { p: 'pot', v: 1 }, moufle: { p: 'moufle', v: 1.5, bosse: 0.2 }, 'tire-bouchon': { p: 'tire-bouchon', v: 1.4 },
  };
  const CHAINES = { ressort: 'ressort', 'fil-de-fer': 'fil', 'patte-feutre': 'feutre', tortillon: 'tortillon', chaussette: 'laine', talon: 'laine', accordeon: 'soufflet' };
  const MAT_PAR = { pierre: 'mat-galet-bleu', bois: 'mat-hetre', laine: 'mat-tricot-gris', feutre: 'mat-feutre-creme', metal: 'mat-laiton', nacre: 'mat-nacre', poil: 'mat-tapis', ecaille: 'mat-ecaille', carton: 'mat-carton', liege: 'mat-liege', gomme: 'mat-gomme', tapis: 'mat-tapis' };
  const NL = 26;                          // points de la ligne d'une chaîne

  function atelier(T, sc) {
    const A = { TEINTES, ORDRE }, jeter = [], mats = new Map(), geos = new Map();
    const garde = (o) => { jeter.push(o); return o; };
    const tex = {};
    const texture = (nom) => { if (!tex[nom]) { const e = { t: null, p: null }; e.p = sc.textures(nom, true).then((t) => { t.wrapS = t.wrapT = nom.startsWith('mat-') ? T.MirroredRepeatWrapping : T.ClampToEdgeWrapping; e.t = t; e.attend && e.attend.forEach((f) => f(t)); return t; }, () => null); tex[nom] = e; } return tex[nom]; };
    A.texture = texture;

    /* ——— la matière commune : relief physique (cm), occlusion près de la table, duvet, ombre des yeux collés ——— */
    function matiere(cle, o) {
      if (mats.has(cle)) return mats.get(cle);
      o = o || {};
      const m = garde(new T.MeshStandardMaterial({ color: o.couleur || 0xffffff, roughness: o.rug == null ? 0.85 : o.rug, metalness: o.metal || 0, envMapIntensity: o.env == null ? 0.8 : o.env, alphaTest: 0, side: o.deux ? T.DoubleSide : T.FrontSide, vertexColors: !!o.couleurs }));
      const U = { uMlRel: { value: o.relief == null ? 0.02 : o.relief }, uMlDuvet: { value: o.duvet || 0 }, uMlOeil: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0)) }, uMlDet: { value: null }, uMlDetK: { value: o.detail ? 1 : 0 }, uMlHaut: { value: o.haut || 2.4 }, uMlVeine: { value: new T.Vector4(0, 0, 0, 0) }, uMlNeutre: { value: o.neutre || 0 } };
      m.userData.U = U; m.userData.chaine = !!o.chaine; m.userData.carte = o.map || null;
      if (o.map) { const e = texture(o.map); const met = (t) => { if (t) { m.map = t; m.needsUpdate = true; } }; if (e.t) met(e.t); else { (e.attend = e.attend || []).push(met); } }
      if (o.detail) { const e = texture(o.detail); e.p.then((t) => { U.uMlDet.value = t; }); }
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, m.userData.U);
        if (o.chaine) { Object.assign(s.uniforms, m.userData.UL || {}); s.vertexShader = chaineSommet(s.vertexShader, true, o.tour); }
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMlW,vMlL; varying vec2 vMlUv;').replace('#include <fog_vertex>', `#include <fog_vertex>\nvMlW=(modelMatrix*vec4(transformed,1.)).xyz; vMlL=${o.chaine ? 'transformed' : 'position'};\n#ifdef USE_MAP\nvMlUv=vMapUv;\n#else\nvMlUv=${o.chaine ? 'vec2(uv.x*uLon.x,uv.y)' : 'uv'};\n#endif`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMlW,vMlL; varying vec2 vMlUv; uniform float uMlRel,uMlDuvet,uMlDetK,uMlHaut,uMlNeutre; uniform vec4 uMlOeil[4]; uniform vec4 uMlVeine; uniform sampler2D uMlDet; float mlOc,mlLum;' + ML.GLSL_BRUIT)
          .replace('#include <map_fragment>', `
            mlLum=.5; float mlHx=0., mlHy=0.;
            #ifdef USE_MAP
              vec4 mlM=texture2D(map,vMlUv); mlLum=dot(mlM.rgb,vec3(.3,.55,.15));
              mlHx=dot(texture2D(map,vMlUv+dFdx(vMlUv)).rgb,vec3(.3,.55,.15))-mlLum; mlHy=dot(texture2D(map,vMlUv+dFdy(vMlUv)).rgb,vec3(.3,.55,.15))-mlLum;
              ${o.photo ? 'vec3 mlB0=texture2D(map,clamp(vMlUv,.12,.88),5.5).rgb; mlM.rgb*=clamp(mix(1.,' + (o.plat || 0.40).toFixed(2) + '/max(dot(mlB0,vec3(.3,.55,.15)),.05),.62),.55,2.2);' : ''}
              diffuseColor.rgb*=mix(mlM.rgb,vec3(mlLum)*2.1,uMlNeutre);
            #endif
            ${o.detail ? `{ vec2 q=vMlL.xy*.23+vec2(vMlL.z*.11,-vMlL.z*.17); vec3 d=texture2D(uMlDet,q).rgb; float l=dot(d,vec3(.33)), l0=dot(texture2D(uMlDet,q,5.).rgb,vec3(.33));
                float gr=mlB(vMlL.xy*17.+vMlL.z*9.)*.5+mlB(vMlL.xy*41.-vMlL.z*23.)*.5;
                float pr=clamp(.62/max(length(fwidth(vMlL.xy))*60.,.62),0.,1.), fin=0.;
                if(pr>.3) fin=((mlB(vMlL.xy*95.+vMlL.z*61.)-.5)*.42+smoothstep(.80,.95,mlB(vMlL.xy*150.-vMlL.z*83.))*.5-smoothstep(.82,.95,mlB(vMlL.yx*70.+5.))*.4)*pr;
                diffuseColor.rgb*=clamp(1.+(l-l0)*1.5+(gr-.5)*.22+fin,.45,1.6); vec2 qx=q+dFdx(vMlL.xy)*.23, qy=q+dFdy(vMlL.xy)*.23; mlHx=mlHx*.35+(dot(texture2D(uMlDet,qx).rgb,vec3(.33))-l)*.55; mlHy=mlHy*.35+(dot(texture2D(uMlDet,qy).rgb,vec3(.33))-l)*.55;
                // la veine blanche : un vieux filet de quartz qui fait le tour, propre à chacun
                if(uMlVeine.w>0.){ float w=dot(vMlL.xy,uMlVeine.xy)-uMlVeine.z+(mlB(vMlL.xy*.9+uMlVeine.z*5.)-.5)*.9+(mlB(vMlL.xy*4.+vMlL.z*2.)-.5)*.16+vMlL.z*.10;
                  float e=.045+.07*mlB(vMlL.xy*.7+3.); float v=1.-smoothstep(e*.4,e+.05,abs(w)); float v2=(1.-smoothstep(.01,.05,abs(w-.42-.3*(mlB(vMlL.xy*1.3)-.5))))*smoothstep(.45,.7,mlB(vMlL.yx*.8+9.));
                  v=max(v,v2*.7)*uMlVeine.w; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.62,.55)*(.82+.3*gr),v*.86); } }` : ''}`)
          .replace('#include <normal_fragment_maps>', `
            { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec3 r1=cross(py,normal), r2=cross(normal,px); float d=dot(px,r1);
              float k=min(1.,.02/max(length(px),1e-5)); vec3 G=sign(d)*(mlHx*r1+mlHy*r2)*uMlRel; float lim=abs(d)*1.6; float gl=length(G); if(gl>lim) G*=lim/gl; normal=normalize(abs(d)*normal-G+normal*1e-9); }`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            { vec3 nW=inverseTransformDirection(normal,viewMatrix); float bas=clamp(-nW.y*.6+.55,0.,1.);
              mlOc=mix(1.,.30+.70*smoothstep(-.05,uMlHaut,vMlW.y),bas);
              ${o.photo || o.map ? 'mlOc*=mix(.72,1.,smoothstep(.05,.42,mlLum));' : ''}
              float oe=1.; for(int i=0;i<4;i++){ vec4 q=uMlOeil[i]; if(q.w>0.){ float dd=max(length(vMlL-q.xyz)-q.w*.92,0.)/q.w; oe*=1.-.62*exp(-dd*5.5); } }
              reflectedLight.indirectDiffuse*=mlOc*oe; reflectedLight.indirectSpecular*=mlOc*oe; reflectedLight.directDiffuse*=mix(1.,oe,.55); }`)
          .replace('#include <opaque_fragment>', `
            if(uMlDuvet>0.){ float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); float f=pow(1.-nv,2.6); vec3 sW=inverseTransformDirection(normal,viewMatrix);
              outgoingLight+=(diffuseColor.rgb*.7+.035)*f*uMlDuvet*(vec3(1.5,.95,.52)*(.35+.65*clamp(sW.y*.6-sW.x*.7+.3,0.,1.))+.12)*(.6+.8*mlLum); }
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'ml' + (o.chaine ? 'C' : '') + (o.photo ? 'P' : '') + (o.map ? 'M' : '') + (o.detail ? 'D' : '') + (o.plat || '') + (o.tour ? 't' + o.tour : '') + (o.couleurs ? 'v' : '');
      mats.set(cle, m); return m;
    }
    A.matiere = matiere;
    // une copie qui garde le même programme mais ses propres réglages (yeux collés, veine, teinte)
    function propre(m, o) {
      const ud = m.userData; m.userData = {}; const c = m.clone(); m.userData = ud;
      const u = ud.U, n = {}; for (const k in u) n[k] = { value: k === 'uMlOeil' ? u[k].value.map((v) => v.clone()) : k === 'uMlVeine' ? u[k].value.clone() : u[k].value };
      if (!u.uMlDet.value) n.uMlDet = u.uMlDet;
      c.userData = { U: n, chaine: ud.chaine, carte: ud.carte }; if (o && o.UL) c.userData.UL = o.UL;
      const src = m.onBeforeCompile; c.onBeforeCompile = (s) => { const sv = m.userData; m.userData = c.userData; try { src(s); } finally { m.userData = sv; } }; c.customProgramCacheKey = m.customProgramCacheKey;
      if (ud.carte && !c.map) texture(ud.carte).p.then((t) => { if (t) { c.map = t; c.needsUpdate = true; } });
      return c;
    }

    /* ——— gonfler une silhouette ——— */
    const lisser = (c, n) => { // courbe fermée de Catmull-Rom, n points
      const r = [], N = c.length; for (let i = 0; i < n; i++) { const u = i / n * N, k = Math.floor(u), f = u - k, P = (j) => c[(k + j + N) % N], a = P(-1), b = P(0), d = P(1), e = P(2); const q = (j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * f * f + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * f * f * f); r.push([q(0), q(1)]); } return r;
    };
    A.lisser = lisser;
    // champ : { l, h (cm), W, H, d:Float32Array (0..1, dedans > 0,5) } → volume
    function masqueDe(contour, marge) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of contour) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const m = (marge || 0.04) * Math.max(x1 - x0, y1 - y0); x0 -= m; x1 += m; y0 -= m; y1 += m;
      const k = 220 / Math.max(x1 - x0, y1 - y0), W = Math.ceil((x1 - x0) * k), H = Math.ceil((y1 - y0) * k), c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.beginPath(); contour.forEach(([a, b], i) => { const p = (a - x0) * k, q = (y1 - b) * k; i ? x.lineTo(p, q) : x.moveTo(p, q); }); x.fill();
      const im = x.getImageData(0, 0, W, H).data, d = new Float32Array(W * H); for (let i = 0; i < W * H; i++) d[i] = im[i * 4 + 3] / 255;
      return { x0, x1, y0, y1, W, H, d };
    }
    function gonfler(src, prof, o) {
      o = o || {};
      const M = Array.isArray(src) ? masqueDe(src) : src, lx = M.x1 - M.x0, ly = M.y1 - M.y0, pas = Math.max(lx, ly) / (o.finesse || 52), nx = Math.max(6, Math.round(lx / pas)), ny = Math.max(6, Math.round(ly / pas)), dx = lx / nx, dy = ly / ny, S = nx + 1, N = S * (ny + 1);
      const lit = (u, v) => { const a = borne(u * (M.W - 1), 0, M.W - 1.001), b = borne(v * (M.H - 1), 0, M.H - 1.001), i = a | 0, j = b | 0, f = a - i, g2 = b - j, k = j * M.W + i; return (M.d[k] * (1 - f) + M.d[k + 1] * f) * (1 - g2) + (M.d[k + M.W] * (1 - f) + M.d[k + M.W + 1] * f) * g2; };
      // champ un peu flouté : bord net sous la maille
      const F = new Float32Array(N); const q = 0.75; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += lit(borne((i + a * q) / nx, 0, 1), borne(1 - (j + b * q) / ny, 0, 1)) * (a ? 1 : 2) * (b ? 1 : 2); F[j * S + i] = (i === 0 || j === 0 || i === nx || j === ny) ? 0 : s / 16; }
      if (Array.isArray(src)) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { // contour connu : distance exacte au bord, silhouette sans facettes
        const x = M.x0 + i * dx, y = M.y0 + j * dy; let m = 1e9, d2 = false; for (let a = 0, b = src.length - 1; a < src.length; b = a++) { const [ax, ay] = src[a], [bx, by] = src[b], ex = bx - ax, ey = by - ay, t = borne(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1), q2 = (ax + ex * t - x) ** 2 + (ay + ey * t - y) ** 2; if (q2 < m) m = q2; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) d2 = !d2; }
        F[j * S + i] = 0.5 + borne(Math.sqrt(m) * (d2 ? 1 : -1) / (4 * Math.max(dx, dy)), -0.5, 0.5); }
      const ded = new Uint8Array(N); for (let i = 0; i < N; i++) ded[i] = F[i] > 0.5 ? 1 : 0;
      // membrane tendue (équation de Poisson), bord placé à sa vraie distance
      const u = new Float32Array(N), voisin = [1, -1, S, -S], ds = [dx, dx, dy, dy], bras = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) if (ded[i]) for (let k = 0; k < 4; k++) { const j = i + voisin[k]; bras[i * 4 + k] = ded[j] ? 1 : borne((F[i] - 0.5) / (F[i] - F[j] + 1e-6), 0.12, 1); }
      const it = o.iterations || 150, om = 1.86;
      for (let n = 0; n < it; n++) for (let i = 0; i < N; i++) if (ded[i]) {
        const b = i * 4, ha = bras[b] * dx, hb = bras[b + 1] * dx, hc = bras[b + 2] * dy, hd = bras[b + 3] * dy;
        const ka = 2 / (ha * (ha + hb)), kb = 2 / (hb * (ha + hb)), kc = 2 / (hc * (hc + hd)), kd = 2 / (hd * (hc + hd));
        const v = (ka * (ded[i + 1] ? u[i + 1] : 0) + kb * (ded[i - 1] ? u[i - 1] : 0) + kc * (ded[i + S] ? u[i + S] : 0) + kd * (ded[i - S] ? u[i - S] : 0) + 1) / (ka + kb + kc + kd);
        u[i] += (v - u[i]) * (n < 3 ? 1 : om);
      }
      let mx = 1e-9; for (let i = 0; i < N; i++) if (u[i] > mx) mx = u[i];
      const v = o.volume || 1, Z = (t) => prof / 2 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - borne(t, 0, 1), v * (v > 1 ? 1.35 : 1))));
      const z = new Float32Array(N); for (let i = 0; i < N; i++) z[i] = ded[i] ? Z(u[i] / mx) : 0;
      // relief de la photo (écailles, sillons) : quelques fractions de millimètre à quelques millimètres
      if (o.lum && o.bosse) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const k = j * S + i; if (ded[k]) z[k] += (o.lum(i / nx, 1 - j / ny) - 0.4) * o.bosse * Math.min(1, z[k] / (prof * 0.2)); }
      const pos = [], nor = [], uvs = [], idx = [], id = new Int32Array(N).fill(-1), id2 = new Int32Array(N).fill(-1), bo = new Map();
      const gu = (i) => { const a = ded[i + 1] ? u[i + 1] : 0, b = ded[i - 1] ? u[i - 1] : 0, c = ded[i + S] ? u[i + S] : 0, d = ded[i - S] ? u[i - S] : 0; return [(a - b) / (2 * dx), (c - d) / (2 * dy)]; };
      const uv = o.uv || ((x, y, zz, nnx, nny) => [(x + nnx * zz * 0.5) * (o.ech || 0.25), (y + nny * zz * 0.5) * (o.ech || 0.25)]);
      const pousse = (x, y, zz, a, b, c) => { const l = Math.hypot(a, b, c) || 1, h2 = Math.hypot(a, b) || 1; pos.push(x, y, zz); nor.push(a / l, b / l, c / l); const w = uv(x, y, Math.abs(zz), a / h2, b / h2); uvs.push(w[0], w[1]); return pos.length / 3 - 1; };
      const X = (i) => M.x0 + (i % S) * dx, Y = (i) => M.y0 + ((i / S) | 0) * dy;
      for (let i = 0; i < N; i++) if (ded[i]) {
        const [gx, gy] = gu(i); let a, b, c = 1;
        if (o.bosse || v > 1) { const zz = z[i], e = (k, h2) => (ded[k] ? z[k] : 0); a = -(e(i + 1) - e(i - 1)) / (2 * dx); b = -(e(i + S) - e(i - S)) / (2 * dy); } else { const s = prof * prof / 4 / mx; a = -s * gx; b = -s * gy; c = 2 * Math.max(z[i], 1e-3); }
        id[i] = pousse(X(i), Y(i), z[i], a, b, c); id2[i] = pousse(X(i), Y(i), -z[i], a, b, -c);
      }
      const arete = (i, j) => { const k = i < j ? i * N + j : j * N + i; let r = bo.get(k); if (r != null) return r; const t = borne((F[i] - 0.5) / (F[i] - F[j] + 1e-9), 0.02, 0.98), x = mix(X(i), X(j), t), y = mix(Y(i), Y(j), t); const a = ded[i] ? i : j; let [gx, gy] = gu(a); const b = gxy(F, a); gx = b[0]; gy = b[1]; r = pousse(x, y, 0, -gx, -gy, 0); bo.set(k, r); return r; };
      function gxy(f, i) { return [(f[i + 1] - f[i - 1]) / dx + (f[i + 1 + S] - f[i - 1 + S] + f[i + 1 - S] - f[i - 1 - S]) / (2 * dx), (f[i + S] - f[i - S]) / dy + (f[i + S + 1] - f[i - S + 1] + f[i + S - 1] - f[i - S - 1]) / (2 * dy)]; }
      const tri = (p) => { for (let k = 1; k < p.length - 1; k++) { idx.push(p[0][0], p[k][0], p[k + 1][0]); idx.push(p[0][1], p[k + 1][1], p[k][1]); } };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = [j * S + i, j * S + i + 1, (j + 1) * S + i + 1, (j + 1) * S + i], n = ded[c[0]] + ded[c[1]] + ded[c[2]] + ded[c[3]]; if (!n) continue;
        const p = []; for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; if (ded[a]) p.push([id[a], id2[a]]); if (ded[a] !== ded[b]) { const e = arete(a, b); p.push([e, e]); } }
        if (n === 2 && ded[c[0]] === ded[c[2]]) { /* cas diagonal : on ferme quand même */ }
        if (p.length > 2) tri(p);
      }
      const G = garde(new T.BufferGeometry()); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); G.setIndex(idx); G.computeBoundingSphere(); G.computeBoundingBox();
      const surface = (x, y) => {
        // point le plus proche à l'intérieur si on sort de la silhouette
        const a = borne((x - M.x0) / dx, 1, nx - 1.001), b = borne((y - M.y0) / dy, 1, ny - 1.001), i = a | 0, j = b | 0, f = a - i, e = b - j, k = j * S + i, L = (t) => (t[k] * (1 - f) + t[k + 1] * f) * (1 - e) + (t[k + S] * (1 - f) + t[k + S + 1] * f) * e;
        const zz = L(z), h2 = 0.02 + dx * 0.6; const U2 = (p, q2) => { const a2 = borne((p - M.x0) / dx, 0, nx - 0.001), b2 = borne((q2 - M.y0) / dy, 0, ny - 0.001), i2 = a2 | 0, j2 = b2 | 0, f2 = a2 - i2, e2 = b2 - j2, k2 = j2 * S + i2; return (z[k2] * (1 - f2) + z[k2 + 1] * f2) * (1 - e2) + (z[k2 + S] * (1 - f2) + z[k2 + S + 1] * f2) * e2; };
        const gx = (U2(x + h2, y) - U2(x - h2, y)) / (2 * h2), gy = (U2(x, y + h2) - U2(x, y - h2)) / (2 * h2), l = Math.hypot(gx, gy, 1); return { z: zz, nx: -gx / l, ny: -gy / l, nz: 1 / l };
      };
      return { geometrie: G, surface, masque: M };
    }
    A.gonfler = gonfler;
    function marger(M) {
      const { W, H, d } = M; let touche = false;
      for (let i = 0; i < W && !touche; i++) touche = d[i] > 0.5 || d[(H - 1) * W + i] > 0.5;
      for (let j = 0; j < H && !touche; j++) touche = d[j * W] > 0.5 || d[j * W + W - 1] > 0.5;
      if (!touche) return M;
      const m = Math.ceil(Math.max(W, H) * 0.035), W2 = W + 2 * m, H2 = H + 2 * m, d2 = new Float32Array(W2 * H2), px = (M.x1 - M.x0) / W, py = (M.y1 - M.y0) / H;
      for (let j = 0; j < H; j++) d2.set(d.subarray(j * W, (j + 1) * W), (j + m) * W2 + m);
      return { x0: M.x0 - m * px, x1: M.x1 + m * px, y0: M.y0 - m * py, y1: M.y1 + m * py, W: W2, H: H2, d: d2 };
    }

    /* ——— une photo d'objet devient un masque et une luminance ——— */
    const photos = new Map();
    function photo(nom) {
      if (photos.has(nom)) return photos.get(nom);
      const p = sc.image('obj-' + nom).then((im) => {
        const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, W, H), d = new Float32Array(W * H), l = new Float32Array(W * H);
        for (let i = 0; i < W * H; i++) { d[i] = D.data[i * 4 + 3] / 255; l[i] = (D.data[i * 4] * 0.3 + D.data[i * 4 + 1] * 0.55 + D.data[i * 4 + 2] * 0.15) / 255; D.data[i * 4 + 3] = 255; }
        // la couleur du bord déborde dans le vide (sinon un liseré noir au dos des volumes)
        const q = D.data, plein = (k) => d[k] > 0.92, col = (a, b) => { q[a * 4] = q[b * 4]; q[a * 4 + 1] = q[b * 4 + 1]; q[a * 4 + 2] = q[b * 4 + 2]; };
        let haut = -1; for (let j = 0; j < H; j++) { let a = -1, b = -1; for (let i = 0; i < W; i++) if (plein(j * W + i)) { if (a < 0) a = i; b = i; } if (a < 0) continue; let av = -1; for (let i = 0; i < W; i++) { const k = j * W + i; if (plein(k)) av = k; else col(k, i < a ? j * W + Math.min(b, a + Math.min(3, a - i)) : i > b ? j * W + Math.max(a, b - Math.min(3, i - b)) : av); } if (haut < 0) haut = j; else for (let m = haut + 1; m < j; m++) for (let i = 0; i < W; i++) col(m * W + i, haut * W + i); if (haut === j) for (let m = 0; m < j; m++) for (let i = 0; i < W; i++) col(m * W + i, j * W + i); haut = j; }
        if (haut >= 0) for (let m = haut + 1; m < H; m++) for (let i = 0; i < W; i++) col(m * W + i, haut * W + i);
        x.putImageData(D, 0, 0); const t = garde(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return { W, H, d, l, t };
      });
      photos.set(nom, p); return p;
    }

    /* ——— les chaînes : une géométrie droite, courbée dans le nuanceur le long d'une ligne de NL points ——— */
    function chaineSommet(src, normales, tour) {
      return src.replace('#include <common>', `#include <common>
        attribute float aS; attribute vec3 aO, aN; uniform vec4 uLigne[${NL}]; uniform vec4 uLon; uniform vec2 uVib;
        vec3 mlP,mlNn;
        void mlChaine(){
          float u=clamp(aS,0.,1.)*${(NL - 1).toFixed(1)}; int i=int(min(floor(u),${(NL - 2).toFixed(1)})); float f=u-float(i);
          vec4 a=uLigne[i], b=uLigne[i+1]; vec4 z=uLigne[max(i-1,0)], c=uLigne[min(i+2,${NL - 1})];
          vec3 t0=normalize(b.xyz-z.xyz+1e-6), t1=normalize(c.xyz-a.xyz+1e-6); vec3 t=normalize(mix(t0,t1,f)); vec4 p=mix(a,b,f);
          vec3 n=normalize(cross(vec3(0.,0.,1.),t)+1e-6), q=cross(t,n);
          float r=p.w, dr=(b.w-a.w)/max(length(b.xyz-a.xyz),1e-4);
          vec3 o=aO; mlP=p.xyz+t*o.x*uLon.z+n*o.y*r+q*o.z*r*uLon.y; mlP.y+=uVib.x*sin(aS*9.42)*sin(3.14159*aS); mlP.x+=uVib.y*sin(3.14159*aS)*sin(aS*12.);
          mlNn=normalize(t*(aN.x-dr*length(aN.yz)*uLon.w)+n*aN.y+q*aN.z/uLon.y);
        }`).replace('#include <uv_vertex>', '#include <uv_vertex>\nmlChaine();\n#ifdef USE_MAP\nvMapUv=' + (tour ? 'vec2(uv.y*' + tour.toFixed(1) + ',uv.x*uLon.x)' : 'vec2(uv.x*uLon.x,uv.y)') + ';\n#endif')
        .replace('#include <beginnormal_vertex>', normales ? 'vec3 objectNormal=mlNn;' : '#include <beginnormal_vertex>').replace('#include <begin_vertex>', 'vec3 transformed=mlP;');
    }
    const profondeur = (UL) => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, UL); s.vertexShader = chaineSommet(s.vertexShader, false); }; m.customProgramCacheKey = () => 'mlProf'; return m; };
    const geoDe = (S, O, N, UV, I) => { const G = garde(new T.BufferGeometry()); G.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(S.length * 3), 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N.slice(), 3)); G.setAttribute('aS', new T.Float32BufferAttribute(S, 1)); G.setAttribute('aO', new T.Float32BufferAttribute(O, 3)); G.setAttribute('aN', new T.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); G.setIndex(I); G.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); return G; };
    const forme = (cle, f) => { if (!geos.has(cle)) geos.set(cle, f()); return geos.get(cle); };
    function geoTube(n, m, plis, plage, rk) { // peau : n anneaux, m côtés ; plis : soufflet (nombre de plis)
      const S = [], O = [], N = [], UV = [], I = [], C = [];
      for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) {
        const s = j / n, a = i / m * 2 * Math.PI; let k = 1, dk = 0; if (plis) { const w = s * plis, f = w - Math.floor(w), t = f < 0.5 ? f * 2 : 2 - f * 2; k = 0.80 + 0.24 * Math.pow(t, 0.8); dk = (f < 0.5 ? 1 : -1) * 0.9; }
        const c = Math.cos(a), sn = Math.sin(a), e = plis ? 0.62 : 1, q = plis ? 1 / Math.pow(Math.pow(Math.abs(c), 2 / e) + Math.pow(Math.abs(sn), 2 / e), e / 2) : 1;
        S.push(plage ? mix(plage[0], plage[1], s) : s); O.push(0, c * k * q * (rk || 1), sn * k * q * (rk || 1)); N.push(-dk, c, sn); UV.push(s, i / m); if (plis) { const t = borne((k - 0.96) / 0.05, 0, 1); C.push(mix(0.62, 0.36, t), mix(0.50, 0.05, t), mix(0.34, 0.03, t)); } }
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
      const G = geoDe(S, O, N, UV, I); if (plis) G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return G;
    }
    function geoHelice(tours, rf, seg, cot, fin) { // fil rond enroulé : tours, rayon du fil (en rayons du ressort)
      const S = [], O = [], N = [], UV = [], I = [], n = Math.round(tours * seg);
      for (let j = 0; j <= n; j++) { const s = j / n, a = s * tours * 2 * Math.PI, bout = Math.min(1, Math.min(s, 1 - s) * tours * 1.2), R = mix(0.55, 1, bout) * (fin ? 1 - 0.75 * s * s : 1) - rf, er = [Math.cos(a), Math.sin(a)];
        for (let i = 0; i <= cot; i++) { const b = i / cot * 2 * Math.PI, c = Math.cos(b), t = Math.sin(b); S.push(s); O.push(t * rf, er[0] * (R + rf * c), er[1] * (R + rf * c)); N.push(t, er[0] * c, er[1] * c); UV.push(s * tours * 0.8, i / cot); } }
      for (let j = 0; j < n; j++) for (let i = 0; i < cot; i++) { const a = j * (cot + 1) + i, b = a + cot + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
      return geoDe(S, O, N, UV, I);
    }
    function geoBrins(nb, long, graine) { // poils follets le long d'une chaîne
      const h = alea(graine), S = [], O = [], N = [], UV = [], I = [];
      for (let q = 0; q < nb; q++) { const s = 0.01 + 0.98 * h(), a = h() * 6.283, L = long * (0.4 + h()), da = (h() - 0.5) * 0.5, c = Math.cos(a), sn = Math.sin(a), w = 0.012, ds = (h() - 0.5) * 0.02, n = S.length, k = 1 + L;
        S.push(s, s + 0.004, s + ds); O.push(0, c * 0.97, sn * 0.97, 0, c * 0.97, sn * 0.97, 0, Math.cos(a + da) * k, Math.sin(a + da) * k); for (let i = 0; i < 3; i++) { N.push(0, c, sn); UV.push(s, a / 6.283); } I.push(n, n + 1, n + 2); }
      return geoDe(S, O, N, UV, I);
    }
    function geoCouture(n) { // points de fil le long du ventre d'une patte cousue
      const S = [], O = [], N = [], UV = [], I = [];
      for (let q = 0; q < n; q++) { const s0 = 0.12 + 0.74 * (q + 0.2) / n, s1 = 0.12 + 0.74 * (q + 0.68) / n, a = 1.15; for (let j = 0; j <= 4; j++) { const f = j / 4, s = mix(s0, s1, f), h2 = 1.0 + 0.09 * Math.sin(f * Math.PI), a2 = a + 0.10 * (f - 0.5); for (let i = 0; i <= 5; i++) { const b = i / 5 * 6.283, c = Math.cos(b) * 0.055, t = Math.sin(b) * 0.055; S.push(s); O.push(0, Math.cos(a2) * (h2 + c) - Math.sin(a2) * t, Math.sin(a2) * (h2 + c) + Math.cos(a2) * t); N.push(0, Math.cos(a2 + b), Math.sin(a2 + b)); UV.push(s, i / 5); } }
        const b0 = q * 30; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const a3 = b0 + j * 6 + i, b3 = a3 + 6; I.push(a3, a3 + 1, b3, b3, a3 + 1, b3 + 1); } }
      return geoDe(S, O, N, UV, I);
    }

    /* ——— les pièces tournées ——— */
    const tour = (pr, n) => { const g2 = garde(new T.LatheGeometry(pr.map(([r, y]) => new T.Vector2(Math.max(r, 1e-4), y)), n || 28)); g2.computeVertexNormals(); return g2; };
    const fusion = (L) => { const P = [], N = [], U = [], I = []; for (const [G, m] of L) { const b = P.length / 3, p = G.attributes.position, n = G.attributes.normal, u = G.attributes.uv, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m || new T.Matrix4()); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u.getX(i), u.getY(i)); } const ix = G.index; if (ix) for (let i = 0; i < ix.count; i++) I.push(b + ix.getX(i)); else for (let i = 0; i < p.count; i++) I.push(b + i); } const G = garde(new T.BufferGeometry()); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(I); return G; };
    const mtx = (x, y, z, rx, ry, rz, s) => new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(s || 1, s || 1, s || 1));
    A.outils = { tour, fusion, mtx, garde, forme };

    /* ——— fabrique d'une pièce rigide : ajoute ses maillages à `gr`, renvoie sa surface (pour coller les yeux) ——— */
    function pieceRigide(gr, p, F) {
      const ob = p.objet, met = (G, m) => { const q = new T.Mesh(G, m); q.castShadow = q.receiveShadow = true; q.userData.piece = p.id; gr.add(q); return q; };
      const ellipse = (x, y) => { const a = p.l / 2, b = p.h / 2, c = p.prof / 2, k = Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2), z = c * Math.sqrt(k), n = [x / (a * a), y / (b * b), Math.max(z, 0.05 * c) / (c * c)], l = Math.hypot(...n); return { z, nx: n[0] / l, ny: n[1] / l, nz: n[2] / l }; };
      const cont = ML.plan && ML.plan.contour ? ML.plan.contour(p) : (p.forme || [[-p.l / 2, -p.h / 2], [p.l / 2, -p.h / 2], [p.l / 2, p.h / 2], [-p.l / 2, p.h / 2]]);
      const cle = ob + '|' + [p.l, p.h, p.prof].map((v) => (+v).toFixed(2)).join('|') + (p.miroir ? 'm' : '') + (p.role === 'pied' ? 'p' : '') + (p.forme ? '|' + ML_empreinte(p.forme) : '');
      // ——— dessin libre ou forme de feutre : une pièce rembourrée, cousue tout autour
      if (p.forme && p.forme.length > 2 || ob === 'feutrine' || ob === 'chausson') {
        const v = forme('g' + cle, () => gonfler(lisser(cont, Math.max(48, cont.length)), p.prof, { ech: 0.30, volume: ob === 'chausson' ? 1 : 1.25, finesse: ob === 'chausson' ? 30 : 54 }));
        const m = propre(matiere('feutre' + F.teinteCorps, { map: 'mat-feutre-creme', couleur: new T.Color(...TEINTES[ob === 'chausson' ? F.teinte : F.teinteCorps]).multiplyScalar(1.5), neutre: 1, rug: 0.95, relief: 0.05, duvet: 1, env: 0.35 }));
        const q = met(v.geometrie, m); F.mats.push([m, p.id]);
        const c2 = forme('c' + cle, () => couture(lisser(cont, 220), v)); const mc = matiere('fil-couture', { couleur: 0xe8d8b8, rug: 0.8, relief: 0 }); const cm = met(c2, mc); cm.castShadow = false;
        const b2 = forme('b' + cle, () => brinsSurface(v.geometrie, ob === 'chausson' ? 260 : 1300, 0.11, 5)); const br = met(b2, m); br.castShadow = false; void q;
        return v.surface;
      }
      if (ob === 'galet') {
        const v = forme('g' + cle, () => { const c = lisser(cont, 90).map(([x, y]) => { const t = Math.atan2(y / p.h, x / p.l); const k = 1 + 0.012 * Math.sin(3 * t + 1) + 0.008 * Math.sin(5 * t + 2); return [x * k, y * k]; }); return gonfler(c, p.prof, { finesse: 46, volume: 1, uv: (x, y, z, nx, ny) => { const k = (p.prof / 2 - z) * 0.5; return [0.5 + (x + nx * k) / (p.l + p.prof * 0.62), 0.5 + (y + ny * k) / (p.h + p.prof * 0.62)]; } }); });
        const h = alea(F.graine * 13 + 5), m = propre(matiere('galet', { photo: true, plat: 0.27, detail: 'mat-galet-bleu', rug: 0.55, relief: 0.022, env: 0.75, haut: 2.8 }));
        photo('galet').then((f) => { m.map = f.t; m.needsUpdate = true; });
        const a = 0.9 + h() * 1.3; m.userData.U.uMlVeine.value.set(Math.cos(a), Math.sin(a), -1.6 + h() * 2.2 - (F.index ? 0 : 0.3), F.index % 3 === 2 ? 0.45 : 1);
        const tn = [[0.80, 0.90, 1.06], [1.06, 0.90, 0.66], [0.55, 0.62, 0.74], [1.22, 1.14, 1.02], [0.98, 0.76, 0.66], [0.66, 0.78, 0.66], [0.80, 0.74, 0.82], [0.60, 0.56, 0.52]][F.index % 8]; m.color.setRGB(...tn);
        met(v.geometrie, m); F.mats.push([m, p.id]);
        return v.surface;
      }
      if (ob === 'allumette') {
        const G = forme('all' + cle, () => { const b = new T.BoxGeometry(p.l * 0.96, p.h * 0.86, p.prof * 0.86, 6, 1, 1), h = alea(9), q = b.attributes.position; for (let i = 0; i < q.count; i++) { q.setY(i, q.getY(i) + (h() - 0.5) * 0.02); } b.computeVertexNormals(); const u = b.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 0.12, u.getX(i) * 0.9); return garde(b); });
        met(G, matiere('hetre', { map: 'mat-hetre', rug: 0.75, relief: 0.012 }));
        const te = forme('tete' + cle, () => { const s = new T.SphereGeometry(1, 16, 12); s.scale(p.h * 0.95, p.h * 0.72, p.h * 0.72); s.translate(-p.l * 0.5 + p.h * 0.55, 0, 0); return garde(s); }); met(te, matiere('phosphore', { couleur: new T.Color(0.30, 0.035, 0.02), rug: 0.78, relief: 0 }));
        return ellipse;
      }
      if (ob === 'perle') { const G = forme('perle' + cle, () => { const s = new T.SphereGeometry(1, 30, 22), u = s.attributes.uv; s.scale(p.l / 2, p.h / 2, p.prof / 2); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.6, u.getY(i) * 0.8); return garde(s); }); met(G, matiere('perle' + F.teinte, { map: 'mat-hetre', couleur: new T.Color(...TEINTES[F.teinte]).multiplyScalar(2.1), rug: 0.42, relief: 0.01, env: 1 })); return ellipse; }
      if (ob === 'petit-bouton') { // un bouton posé à plat : la semelle la plus sage du monde
        const G = forme('pb' + cle, () => { const r = p.l / 2, h = p.h / 2, b = tour([[0, -h], [r * 0.7, -h], [r * 0.95, -h * 0.55], [r, -h * 0.05], [r * 0.97, h * 0.35], [r * 0.88, h * 0.72], [r * 0.80, h * 0.62], [r * 0.70, h * 0.10], [r * 0.3, h * 0.02], [0, h * 0.02]], 40), u = b.attributes.uv, q = b.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) * 0.4 + q.getY(i) * 0.3, q.getZ(i) * 0.4); b.scale(1, 1, p.prof / p.l); return b; });
        met(G, matiere('nacre', { map: 'mat-nacre', rug: 0.25, relief: 0.004, env: 1.3, metal: 0.1 }));
        const t = forme('trous' + cle, () => { const c = new T.CylinderGeometry(0.11, 0.11, 0.03, 12); return fusion([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c, mtx(a * 0.22, p.h * 0.03, b * 0.22)])); }); const q = met(t, matiere('trou', { couleur: 0x120a06, rug: 1, relief: 0 })); q.castShadow = false; return ellipse;
      }
      // ——— le reste : silhouette et photo de l'objet
      const ph = PHOTOS[ob] || (sc.aImage('obj-' + ob) ? { p: ob, v: 1.2 } : null);
      if (ph) {
        const res = { s: ellipse }; const m = propre(matiere('photo' + ob, { photo: !ph.net, map: null, rug: ph.rug == null ? 0.72 : ph.rug, metal: ph.metal || 0, relief: 0.03, plat: ph.plat || 0.30, env: ph.metal ? 1.1 : 0.7, duvet: ob === 'moufle' || ob === 'pelote' ? 0.6 : 0 }));
        F.mats.push([m, p.id]);
        F.attente.push(photo(ph.p).then((f) => {
          const v = forme('r' + cle, () => {
            const q = ph.q || 0, mir = (ph.mir ? -1 : 1) * (p.miroir ? -1 : 1), t2 = q % 2 !== 0, W = t2 ? f.H : f.W, H = t2 ? f.W : f.H, d = new Float32Array(W * H), l = new Float32Array(W * H);
            // demi-coquille : la noix du catalogue n'a que sa moitié basse
            const bas = ob === 'noix';
            const src = (i, j) => { let x = mir < 0 ? W - 1 - i : i, y = bas ? Math.min(H - 1, Math.floor(H * 0.42 + j * 0.58)) : j; return t2 ? (q < 0 ? (f.H - 1 - x) * f.W + (y) : x * f.W + (f.W - 1 - y)) : y * f.W + x; };
            for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = src(i, j); d[j * W + i] = f.d[k]; l[j * W + i] = f.l[k]; }
            const uv = (x, y) => { let a = (x + p.l / 2) / p.l, b = (y + p.h / 2) / p.h; a = borne(a, 0.012, 0.988); b = borne(b, 0.012, 0.988); if (mir < 0) a = 1 - a; if (bas) b *= 0.58; return t2 ? (q < 0 ? [1 - b, a] : [b, 1 - a]) : [a, b]; };
            const mg = 0.03, M = { x0: -p.l / 2, x1: p.l / 2, y0: -p.h / 2, y1: p.h / 2, W, H, d }; void mg;
            const L = (a, b) => l[Math.round(b * (H - 1)) * W + Math.round(a * (W - 1))];
            return gonfler(marger(M), p.prof, { volume: ph.v, uv, bosse: ph.bosse, lum: L, finesse: p.role === 'pied' ? 24 : ph.bosse ? 68 : 46 });
          });
          if (!f.map) { f.map = f.t; } m.map = f.t; m.needsUpdate = true; met(v.geometrie, m); res.s = v.surface; return v;
        }).catch(() => { secours(); }));
        const secours = () => { const v = forme('s' + cle, () => gonfler(lisser(cont, 80), p.prof, { ech: 0.25 })); met(v.geometrie, matiere('sec' + p.matiere, { map: MAT_PAR[p.matiere] || 'mat-hetre' })); res.s = v.surface; };
        return (x, y) => res.s(x, y);
      }
      const v = forme('s' + cle, () => gonfler(lisser(cont, 80), p.prof, { ech: 0.25 })); met(v.geometrie, matiere('sec' + p.matiere, { map: MAT_PAR[p.matiere] || 'mat-hetre', couleur: p.matiere === 'bois' ? 0xe2b98c : 0xffffff, rug: p.matiere === 'metal' ? 0.4 : p.matiere === 'bois' ? 0.5 : 0.8, metal: p.matiere === 'metal' ? 0.8 : 0 }));
      return v.surface;
    }
    const ML_empreinte = (f) => { let h = 7; for (const [x, y] of f) h = (h * 31 + Math.round(x * 50) * 7 + Math.round(y * 50)) | 0; return h; };

    const aireDe = (c) => { let s = 0; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    // points de couture, un peu en retrait du bord
    function couture(c, v) {
      const L = [], n = c.length; let s = 0; const cum = [0]; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(s); }
      const nb = Math.round(s / 0.55), ret = Math.min(0.34, Math.sqrt(Math.abs(aireDe(c))) * 0.13), cy = new T.CapsuleGeometry(0.035, 0.24, 3, 6);
      const at = (d) => { d = ((d % s) + s) % s; let i = 0; while (i < n - 1 && cum[i + 1] < d) i++; const f = (d - cum[i]) / (cum[i + 1] - cum[i] + 1e-6), a = c[i], b = c[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [mix(a[0], b[0], f), mix(a[1], b[1], f), tx / l, ty / l]; };
      let sens = 0; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; sens += a[0] * b[1] - b[0] * a[1]; } sens = sens > 0 ? 1 : -1;
      for (let k = 0; k < nb; k++) { const [x, y, tx, ty] = at(k / nb * s), nx = -ty * sens, ny = tx * sens, X = x + nx * ret, Y = y + ny * ret, q = v.surface(X, Y), an = Math.atan2(ty, tx) + Math.PI / 2 + 0.16; const m = mtx(X, Y, q.z + 0.02, 0, 0, an); const inc = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(q.nx, q.ny, q.nz).normalize())); const tr = new T.Matrix4().makeTranslation(X, Y, q.z + 0.015).multiply(inc).multiply(new T.Matrix4().makeRotationZ(an)); void m; L.push([cy, tr]); }
      return fusion(L);
    }
    function brinsSurface(G, nb, long, graine) {
      const h = alea(graine), p = G.attributes.position, n = G.attributes.normal, u = G.attributes.uv, ix = G.index, P = [], N = [], U = [], I = [], nt = ix.count / 3;
      for (let q = 0; q < nb; q++) { const t = Math.floor(h() * nt) * 3, a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); let r = h(), s = h(); if (r + s > 1) { r = 1 - r; s = 1 - s; } const w = 1 - r - s, f = (at, k) => at.array[a * at.itemSize + k] * w + at.array[b * at.itemSize + k] * r + at.array[c * at.itemSize + k] * s; const x = f(p, 0), y = f(p, 1), z = f(p, 2), nx = f(n, 0), ny = f(n, 1), nz = f(n, 2), L = long * (0.4 + h()), dx = (h() - 0.5) * L, dy = (h() - 0.5) * L, i0 = P.length / 3, an = h() * 6.28, cw = Math.cos(an) * 0.008, sw = Math.sin(an) * 0.008;
        P.push(x - cw, y - sw, z, x + cw, y + sw, z, x + nx * L + dx, y + ny * L + dy, z + nz * L); for (let k = 0; k < 3; k++) { N.push(nx, ny, nz); U.push(f(u, 0), f(u, 1)); } I.push(i0, i0 + 1, i0 + 2); }
      const g2 = garde(new T.BufferGeometry()); g2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g2.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g2.setIndex(I); return g2;
    }

    /* ——— la mécanique interne : des morceaux qui bougent (couvercle, roues, lames), une peau souple, ou un soufflet continu ——— */
    function creerMeca(gr, p, i, it, F, z) {
      const g3 = new T.Group(); gr.add(g3);
      const K = { p, i, it, gr: g3, z, parts: [], souples: [] };
      const mir = p.miroir ? -1 : 1;
      K.rest = it.morceaux.map((m) => [m.x * p.l * mir, m.y * p.h]);
      K.surf = (x, y) => { const a = p.l / 2, b = p.h / 2, c = p.prof / 2, t = Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2); return { z: c * Math.sqrt(t), nx: x / a * 0.4, ny: y / b * 0.4, nz: 1 }; };
      const poser = (q, G, m) => { const w = new T.Mesh(G, m); w.castShadow = w.receiveShadow = true; w.userData.piece = p.id; w.frustumCulled = false; q.add(w); return w; };
      const matPhoto = (nom, cle) => { const ph = PHOTOS[nom] || {}; const m = propre(matiere('m-' + cle + nom, { photo: !ph.net, map: null, rug: ph.rug == null ? 0.6 : ph.rug, metal: ph.metal || (ML.objets[p.objet].matiere === 'metal' ? 0.5 : 0), relief: 0.025, plat: ph.plat || 0.3, env: 1 })); F.mats.push([m, p.id]); return m; };
      // relief d'une région [x0..x1]×[y0..y1] (cm) d'une photo étendue sur la boîte B
      const relief = (f, contour, B, prof, miroir) => {
        const uv = (x, y) => { let a = borne((x - B[0]) / (B[2] - B[0]), 0.012, 0.988); const b = borne((y - B[1]) / (B[3] - B[1]), 0.012, 0.988); if (miroir) a = 1 - a; return [a, b]; };
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of contour) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const W = 96, H = Math.max(8, Math.round(96 * (y1 - y0) / (x1 - x0))), d = new Float32Array(W * H);
        const dans = (x, y) => { let r = false; for (let a = 0, b = contour.length - 1; a < contour.length; b = a++) { const [ax, ay] = contour[a], [bx, by] = contour[b]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) r = !r; } return r; };
        for (let j = 1; j < H - 1; j++) for (let k = 1; k < W - 1; k++) { const x = x0 + (x1 - x0) * k / (W - 1), y = y1 - (y1 - y0) * j / (H - 1); if (!dans(x, y)) continue; const [a, b] = uv(x, y); d[j * W + k] = f.d[Math.round((1 - b) * (f.H - 1)) * f.W + Math.round(a * (f.W - 1))]; }
        return gonfler({ x0, x1, y0, y1, W, H, d }, prof, { volume: 1.2, uv, finesse: 44 });
      };
      const pleine = [-p.l / 2, -p.h / 2, p.l / 2, p.h / 2];
      const nomPhoto = (PHOTOS[p.objet] && PHOTOS[p.objet].p) || p.objet;
      if (it.soufflet) { soufflet(K, F, poser, matPhoto, relief); return K; }
      if (it.peau) {
        const g4 = new T.Group(); g3.add(g4); K.peau = g4;
        const m = matPhoto(nomPhoto, 'peau');
        F.attente.push(photo(nomPhoto).then((f) => {
          const v = relief(f, lisser(ML.plan.contour(p), 70), pleine, p.prof, mir < 0), G = v.geometrie.clone(); garde(G);
          const pos = G.attributes.position, base = Float32Array.from(pos.array), n = pos.count, poids = new Float32Array(n * K.rest.length);
          for (let k = 0; k < n; k++) { let s = 0; K.rest.forEach(([x, y], j) => { const d2 = (base[k * 3] - x) ** 2 + (base[k * 3 + 1] - y) ** 2 + 0.25, w = 1 / (d2 * d2); poids[k * K.rest.length + j] = w; s += w; }); for (let j = 0; j < K.rest.length; j++) poids[k * K.rest.length + j] /= s; }
          m.map = f.t; m.needsUpdate = true; poser(g4, G, m); K.souples.push({ G, base, poids }); K.surf = v.surface;
          if (it.plat) { // les tiges fines, que le gonflage mangerait
            const P2 = garde(new T.PlaneGeometry(p.l, p.h, 24, 24)), b2 = Float32Array.from(P2.attributes.position.array), n2 = b2.length / 3, w2 = new Float32Array(n2 * K.rest.length);
            for (let k = 0; k < n2; k++) { let s = 0; K.rest.forEach(([x, y], j) => { const d2 = (b2[k * 3] - x) ** 2 + (b2[k * 3 + 1] - y) ** 2 + 0.25, w = 1 / (d2 * d2); w2[k * K.rest.length + j] = w; s += w; }); for (let j = 0; j < K.rest.length; j++) w2[k * K.rest.length + j] /= s; }
            const mp = matPhoto(nomPhoto, 'plat'); decoupe(mp, f); const q = poser(g4, P2, mp); q.castShadow = false; K.souples.push({ G: P2, base: b2, poids: w2 });
          }
        }));
        return K;
      }
      it.morceaux.forEach((mo, j) => {
        const q = new T.Group(); g3.add(q); K.parts.push(q);
        const [cx, cy] = K.rest[j], cont = mo.contour.map(([x, y]) => [x * p.l * mir - cx, y * p.h - cy]);
        const prof = mo.rond ? Math.min(0.5, p.prof * 0.2) : mo.img ? Math.max(0.25, p.prof * 0.45) : p.prof;
        if (mo.devant) q.userData.dz = p.prof * 0.5; if (mo.derriere) q.userData.dz = -p.prof * 0.6;
        if (mo.bille) { const G = forme('bille' + p.l, () => garde(new T.SphereGeometry(p.l * 0.1, 14, 10))); poser(q, G, matiere('bille', { couleur: 0x6a4a1c, metal: 0.9, rug: 0.25 })); q.userData.dz = p.prof * 0.43; return; }
        const nom = mo.img || nomPhoto, m = matPhoto(nom, mo.id);
        if (mo.fin) { // du fil de métal : la photo découpée, à plat, aux arêtes nettes (un gonflage la mangerait)
          F.attente.push(photo(nom).then((f) => {
            decoupe(m, f);
            let x0 = 1e9, x1 = -1e9; for (const [x] of cont) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
            const w = x1 - x0, h = mo.img ? w * f.H / f.W : p.h;
            const w2 = poser(q, garde(new T.PlaneGeometry(mo.img ? w : p.l, h)), m); w2.castShadow = false; if (!mo.img) w2.position.set(-cx, -cy, 0); w2.rotation.z = (mo.ang || 0) * mir;
          }));
          return;
        }
        F.attente.push(photo(nom).then((f) => {
          let v;
          if (mo.img) { // la photo propre au morceau, à ses proportions, tournée de `ang`
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of cont) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            const w = x1 - x0, h = mo.rond ? y1 - y0 : w * f.H / f.W, B = [-w / 2, -h / 2, w / 2, h / 2];
            v = relief(f, [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]], B, prof, mir < 0);
          } else v = relief(f, lisser(mo.contour.length > 4 ? cont : cont, Math.max(24, cont.length)), [pleine[0] - cx, pleine[1] - cy, pleine[2] - cx, pleine[3] - cy], p.prof * (j ? 0.7 : 1), mir < 0);
          m.map = f.t; m.needsUpdate = true; const w2 = poser(q, v.geometrie, m); w2.rotation.z = (mo.ang || 0) * mir;
        }));
      });
      return K;
    }
    function decoupe(m, f) {
      const k = document.createElement('canvas'); k.width = f.W; k.height = f.H; const x = k.getContext('2d'), D = x.createImageData(f.W, f.H);
      for (let n = 0; n < f.W * f.H; n++) { D.data[n * 4] = D.data[n * 4 + 1] = D.data[n * 4 + 2] = f.d[n] * 255; D.data[n * 4 + 3] = 255; }
      x.putImageData(D, 0, 0); const al = garde(new T.CanvasTexture(k)); al.generateMipmaps = false; al.minFilter = T.LinearFilter;
      m.map = f.t; m.alphaMap = al; m.alphaTest = 0.3; m.side = T.DoubleSide; m.needsUpdate = true;
    }
    /* ——— un long soufflet fait de plusieurs pièces du plan : une seule peau d'une flasque à l'autre, au ventre en courbe ——— */
    function creerLong(gr, P, F, zDe) {
      const segs = P.map((p, i) => [p, i]).filter(([p]) => p.souf === 'flasque' || p.souf === 'pli').sort((a, b) => a[0].x - b[0].x);
      const p0 = segs[0][0], g3 = new T.Group(); gr.add(g3);
      const K = { p: { id: p0.id, l: 9, h: 4.8, prof: 4.4 }, i: segs[0][1], gr: g3, segs, z: zDe(p0), ordre: [] };
      const poser = (q, G, m) => { const w = new T.Mesh(G, m); w.castShadow = w.receiveShadow = true; w.userData.piece = p0.id; w.frustumCulled = false; q.add(w); return w; };
      const matPhoto = (nom, cle) => { const m = propre(matiere('long-' + cle + nom, { photo: true, map: null, rug: 0.55, metal: 0.15, relief: 0.025, plat: 0.3, env: 1 })); F.mats.push([m, p0.id]); return m; };
      const reliefPlein = (f, contour, B, prof, miroir) => { const uv = (x, y) => { let a = borne((x - B[0]) / (B[2] - B[0]), 0.012, 0.988); if (miroir) a = 1 - a; return [a, borne((y - B[1]) / (B[3] - B[1]), 0.012, 0.988)]; };
        const W = 80, H = Math.round(80 * (B[3] - B[1]) / (B[2] - B[0])), d = new Float32Array(W * H);
        for (let j = 1; j < H - 1; j++) for (let k = 1; k < W - 1; k++) { const [a, b] = uv(B[0] + (B[2] - B[0]) * k / (W - 1), B[3] - (B[3] - B[1]) * j / (H - 1)); d[j * W + k] = f.d[Math.round((1 - b) * (f.H - 1)) * f.W + Math.round(a * (f.W - 1))]; }
        return gonfler({ x0: B[0], x1: B[2], y0: B[1], y1: B[3], W, H, d }, prof, { volume: 2.5, uv, finesse: 36 }); };
      soufflet(K, F, poser, matPhoto, reliefPlein, { PL: 27, haut: (u) => 2.05 + 0.38 * Math.sin(Math.PI * u), fond: (u) => 1.85 + 0.3 * Math.sin(Math.PI * u), creux: (pas) => borne(0.2 - (pas - 0.175) * 3.6, 0.05, 0.3), fl: [1.25, 2.3, 4.3], suite: [false, false] });
      return K;
    }
    function majLong(K, etat, X0, Z0) {
      const pts = [];
      for (const [p, i] of K.segs) {
        const x = etat[i * 3], y = etat[i * 3 + 1], a = etat[i * 3 + 2];
        if (p.souf === 'flasque') pts.push([x, y, a]); else for (const s of [-0.3, 0.3]) pts.push([x + Math.cos(a) * s * p.l, y + Math.sin(a) * s * p.l, a]);
      }
      // une courbe qui passe par tous les points : ni marche ni pli cassé
      const fin = [], n = pts.length, P2 = (k) => pts[borne(k, 0, n - 1)];
      for (let k = 0; k < n - 1; k++) for (let j = 0; j < 6; j++) {
        const t = j / 6, A = P2(k - 1), B = P2(k), C = P2(k + 1), D = P2(k + 2), c = (q) => 0.5 * (2 * B[q] + (C[q] - A[q]) * t + (2 * A[q] - 5 * B[q] + 4 * C[q] - D[q]) * t * t + (3 * B[q] - A[q] - 3 * C[q] + D[q]) * t * t * t);
        fin.push([c(0), c(1), 0]);
      }
      fin.push([pts[n - 1][0], pts[n - 1][1], 0]);
      for (let k = 0; k < fin.length; k++) { const A = fin[Math.max(0, k - 2)], B = fin[Math.min(fin.length - 1, k + 2)]; fin[k][2] = Math.atan2(B[1] - A[1], B[0] - A[0]); }
      K.gr.position.set(X0, 0, K.z + Z0); K.forme(fin);
      const bouts = [pts[0], pts[n - 1]]; K.bouts.forEach((b, k) => { b.q.position.set(bouts[k][0], bouts[k][1], 0); b.q.rotation.z = bouts[k][2]; });
    }
    function soufflet(K, F, poser, matPhoto, relief, o) {
      o = o || {};
      const p = K.p, ordre = K.it ? K.it.morceaux.map((m, j) => [m.x, j]).sort((a, b) => a[0] - b[0]).map((q) => q[1]) : [0, 0]; K.ordre = ordre;
      const PL = o.PL || 12, NR = PL * 2 + 1, COTES = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      const G = garde(new T.BufferGeometry()), pos = new Float32Array(NR * 8 * 3), uv = new Float32Array(NR * 8 * 2), idx = [];
      for (let r = 0; r < NR; r++) for (let c = 0; c < 4; c++) for (let e = 0; e < 2; e++) { const k = r * 8 + c * 2 + e; uv[k * 2] = r % 2 ? 0.88 : 0.12; uv[k * 2 + 1] = e ? 0.97 : 0.03; }
      for (let r = 0; r < NR - 1; r++) for (let c = 0; c < 4; c++) { const a = r * 8 + c * 2, b = a + 1, d = a + 8, f = d + 1; idx.push(a, d, b, d, f, b); }
      G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setIndex(idx);
      const m = garde(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: T.DoubleSide, flatShading: true }));
      F.attente.push(photo('pli').then((f) => { m.map = f.t; m.needsUpdate = true; }));
      const w = poser(K.gr, G, m); void w;
      // les coins de laiton, sur les arêtes qui sortent
      const laiton = matiere('coin', { couleur: 0xd6a648, metal: 0.95, rug: 0.3 }), Gc = forme('coin', () => garde(new T.SphereGeometry(0.11, 8, 6))); K.coins = [];
      for (let r = 2; r < NR - 2; r += 2) for (const s of [-1, 1]) { const c = poser(K.gr, Gc, laiton); K.coins.push({ c, r, s }); }
      const H0 = p.h * 0.45, D0 = p.prof * 0.46;
      K.forme = (pts) => {
        // là où un autre soufflet suit, les plis vont jusqu'à la jointure
        const e = p.l * 0.2; pts = pts.map((q) => q.slice());
        if (K.suite && K.suite[0]) { const q = pts[0]; pts.unshift([q[0] - Math.cos(q[2]) * e, q[1] - Math.sin(q[2]) * e, q[2]]); }
        if (K.suite && K.suite[1]) { const q = pts[pts.length - 1]; pts.push([q[0] + Math.cos(q[2]) * e, q[1] + Math.sin(q[2]) * e, q[2]]); }
        const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
        const L = cum[cum.length - 1] || 1, pas = L / (NR - 1), cretes = [];
        for (let r = 0; r < NR; r++) {
          const s = L * r / (NR - 1); let k = 0; while (k < pts.length - 2 && cum[k + 1] < s) k++;
          const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1), A = pts[k], B = pts[k + 1], x = mix(A[0], B[0], t), y = mix(A[1], B[1], t), a = A[2] + Math.atan2(Math.sin(B[2] - A[2]), Math.cos(B[2] - A[2])) * t, ux = -Math.sin(a), uy = Math.cos(a);
          // serré, le pli sort ; étiré, il s'aplatit
          const creux = o.creux ? o.creux(pas) : borne(0.34 - pas / p.l * 4.2, 0.05, 0.24), k2 = r % 2 ? 1 - creux : 1;
          const H = o.haut ? o.haut(r / (NR - 1)) : H0, D = o.fond ? o.fond(r / (NR - 1)) : D0;
          COTES.forEach((_, c) => { for (let e = 0; e < 2; e++) { const q = COTES[(c + e) % 4], o3 = (r * 8 + c * 2 + e) * 3; pos[o3] = x + ux * q[0] * H * k2; pos[o3 + 1] = y + uy * q[0] * H * k2; pos[o3 + 2] = q[1] * D * k2; } });
          cretes.push([x, y, ux, uy, k2, H, D]);
        }
        G.attributes.position.needsUpdate = true; G.computeVertexNormals();
        for (const q of K.coins) { const [x, y, ux, uy, k2, H, D] = cretes[q.r]; q.c.position.set(x + ux * q.s * H * k2, y + uy * q.s * H * k2, D * k2); }
      };
      // les yeux se collent sur la face, devant les flasques
      K.surf = (x, y) => ({ z: p.prof * 0.54, nx: 0, ny: (y / p.h) * 0.3, nz: 1 });
      // entre deux soufflets qui se suivent, pas de flasque : un seul long instrument
      const suite = (n) => (F.plan.liens || []).some((l) => { const o = l.a === p.id ? l.b : l.b === p.id ? l.a : null, q = o && F.plan.pieces.find((z) => z.id === o); if (!q || q.objet !== 'accordeon') return false; const u = (l.x - p.x) * Math.cos(p.a || 0) + (l.y - p.y) * Math.sin(p.a || 0); return n ? u > 0 : u < 0; });
      K.suite = o.suite || [suite(0), suite(1)];
      K.bouts = [ordre[0], ordre[ordre.length - 1]].map((j, n) => [j, n]).filter(([, n]) => !K.suite[n]).map(([j, n]) => {
        const q = new T.Group(); K.gr.add(q); const mm = matPhoto('flasque', 'fl' + n);
        F.attente.push(photo('flasque').then((f) => { const w2 = o.fl ? o.fl[0] : p.l * 0.34, h2 = o.fl ? o.fl[1] : p.h * 0.54, B = [-w2 / 2, -h2, w2 / 2, h2]; const v = relief(f, [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]], B, o.fl ? o.fl[2] : p.prof, n === 0); mm.map = f.t; mm.needsUpdate = true; poser(q, v.geometrie, mm); }));
        return { q, j };
      });
    }
    // chaque image : la pose de chaque morceau (celle de la physique s'il y en a une, sinon le repos)
    function majMeca(K, etat, X0, Z0, F) {
      const p = K.p, i = K.i, x = etat[i * 3], y = etat[i * 3 + 1], a = etat[i * 3 + 2], c = Math.cos(a), s = Math.sin(a);
      const V = F.vivant, t = V && V.a.internes && V.a.internes[p.id], u = V && V.a.internesPrec && V.a.internesPrec[p.id];
      const pose = K.rest.map(([rx, ry], j) => {
        if (t && t.length >= (j + 1) * 3) { const al = V.al, o3 = j * 3; let da = t[o3 + 2] - u[o3 + 2]; da -= Math.round(da / 6.283185307) * 6.283185307; return [mix(u[o3], t[o3], al), mix(u[o3 + 1], t[o3 + 1], al), u[o3 + 2] + da * al]; }
        return [x + c * rx - s * ry, y + s * rx + c * ry, a];
      });
      const z = K.z + Z0; K.gr.position.set(X0, 0, z);
      K.parts.forEach((q, j) => { q.position.set(pose[j][0], pose[j][1], q.userData.dz || 0); q.rotation.z = pose[j][2]; });
      if (K.peau) {
        // la peau est dans le repère de la pièce ; chaque morceau la tire à lui
        K.peau.position.set(x, y, 0); K.peau.rotation.z = a;
        const rel = pose.map(([px, py, pa], j) => { const dx = px - x, dy = py - y, d = pa - a; return [c * dx + s * dy, -s * dx + c * dy, Math.cos(d), Math.sin(d), K.rest[j][0], K.rest[j][1]]; });
        for (const S of K.souples) {
          const pos = S.G.attributes.position.array, n = rel.length;
          for (let k = 0; k < pos.length / 3; k++) { let X = 0, Y = 0; const bx = S.base[k * 3], by = S.base[k * 3 + 1]; for (let j = 0; j < n; j++) { const w = S.poids[k * n + j], r = rel[j], dx = bx - r[4], dy = by - r[5]; X += w * (r[0] + r[2] * dx - r[3] * dy); Y += w * (r[1] + r[3] * dx + r[2] * dy); } pos[k * 3] = X; pos[k * 3 + 1] = Y; }
          S.G.attributes.position.needsUpdate = true;
        }
      }
      if (K.forme) { K.forme(K.ordre.map((j) => pose[j])); for (const b of K.bouts) { b.q.position.set(pose[b.j][0], pose[b.j][1], 0); b.q.rotation.z = pose[b.j][2]; } }
    }

    /* ——— une chaîne ——— */
    function creerChaine(gr, pieces, F) {
      const type = CHAINES[pieces[0].objet], UL = { uLigne: { value: Array.from({ length: NL }, () => new T.Vector4()) }, uLon: { value: new T.Vector4(1, 1, 1, 1) }, uVib: { value: new T.Vector2() } };
      const h0 = pieces[0].h / 2, lon = pieces.reduce((s, p) => s + p.l, 0), pf = pieces[0].prof / pieces[0].h;
      const C = { type, pieces, UL, r: pieces.map((p) => p.h / 2), maillages: [], prof: pf, vib: 0, vibV: 0, brut: [] };
      const met = (G, m, ombre) => { const q = new T.Mesh(G, m); q.castShadow = ombre !== false; q.receiveShadow = true; q.frustumCulled = false; if (ombre !== false) q.customDepthMaterial = C.pd || (C.pd = profondeur(UL)); q.userData.chaine = C; gr.add(q); C.maillages.push(q); return q; };
      const teinte = new T.Color(...TEINTES[F.teinte]);
      UL.uLon.value.set(1, pf, 1, 1);
      if (type === 'ressort' || type === 'tortillon') {
        const to = type === 'ressort' ? Math.max(4, Math.round(lon / 0.42)) : Math.max(3, Math.round(lon / 1.15)), rf = type === 'ressort' ? borne(0.085 / h0, 0.12, 0.3) : 0.2;
        met(forme('hel' + type + to + '|' + rf.toFixed(2), () => geoHelice(to, rf, 16, 6, false)), propre(matiere('acier' + type, { couleur: type === 'ressort' ? 0xf4ece0 : 0xd8d2ca, rug: 0.30, metal: 0.92, relief: 0, env: 2.6, chaine: true }), { UL })); UL.uLon.value.z = h0; C.lon = 0.3;
      } else if (type === 'fil') {
        met(forme('tubeF', () => geoTube(64, 9)), propre(matiere('fil' + F.teinte, { map: 'mat-lin', neutre: 1, couleur: teinte.clone().multiplyScalar(1.6), rug: 0.85, relief: 0.03, duvet: 0.4, chaine: true }), { UL })); C.lon = 0.55;
        met(forme('brF', () => geoBrins(90, 0.5, 3)), C.maillages[0].material, false);
      } else if (type === 'feutre') {
        const m = propre(matiere('pfeutre' + F.teinte, { map: 'mat-feutre-creme', neutre: 1, couleur: teinte.clone().multiplyScalar(1.5), rug: 0.95, relief: 0.05, duvet: 1, env: 0.35, chaine: true }), { UL });
        met(forme('tubeP', () => geoTube(44, 16)), m); met(forme('brP', () => geoBrins(420, 0.16, 5)), m, false); met(forme('coP' + Math.round(lon / 0.5), () => geoCouture(Math.round(lon / 0.5))), propre(matiere('fil-couture-c', { couleur: 0xe8d8b8, rug: 0.8, relief: 0, chaine: true }), { UL }), false); C.lon = 0.3; C.bouts = true; C.pris = true;
      } else if (type === 'laine') {
        const m = propre(matiere('tricot', { map: 'mat-tricot-raye', rug: 0.95, relief: 0.10, duvet: 0.7, env: 0.35, chaine: true, tour: 2 }), { UL });
        met(forme('tubeL', () => geoTube(78, 28)), m); C.lon = 0.215; C.bouts = true; C.col = true;   // le col reste ouvert, le bout du pied est rond
        const m2 = propre(matiere('cotes', { map: 'mat-tricot-gris', couleur: new T.Color(2.6, 2.1, 1.55), rug: 0.95, relief: 0.10, duvet: 0.7, env: 0.35, chaine: true, tour: 5, deux: true }), { UL });
        C.cotes = met(forme('cotL', () => geoTube(16, 40, 0, [0.85, 0.957], 1.06)), m2);
      } else {
        const pl = Math.max(4, Math.round(lon / 0.95)), m = propre(matiere('soufflet', { map: 'mat-papier', couleurs: true, neutre: 0.5, couleur: 0xffffff, rug: 0.9, relief: 0.03, duvet: 0.25, env: 0.4, chaine: true }), { UL });
        met(forme('souf' + pl, () => geoTube(pl * 8, 32, pl)), m); C.lon = 0.3; C.bouts = false; C.soufflet = pl;
        // deux planchettes de hêtre ferment le soufflet
        const p0 = pieces[0], p1 = pieces[pieces.length - 1]; C.planches = [p0, p1].map((p) => { const G = forme('pl' + p.h + '|' + p.prof, () => { const v = gonfler(lisser([[-0.5, -0.34], [-0.36, -0.5], [0.36, -0.5], [0.5, -0.34], [0.5, 0.34], [0.36, 0.5], [-0.36, 0.5], [-0.5, 0.34]].map(([x, y]) => [x * p.prof * 1.03, y * p.h * 1.03]), 60), 0.42, { volume: 9, ech: 0.22, finesse: 26 }); v.geometrie.rotateY(Math.PI / 2); return v.geometrie; }); const q = new T.Mesh(G, matiere('hetre-cire', { map: 'mat-hetre', couleur: 0xd0a070, rug: 0.42, relief: 0.01, env: 0.9 })); q.castShadow = q.receiveShadow = true; gr.add(q); return q; });
      }
      return C;
    }

    // images et reliefs d'avance (sinon ils se préparent au premier ajout)
    A.preparer = (plan) => { const f = A.figurine(plan, {}); return f.promesse.then(() => f.detruire()); };

    /* ——— la figurine ——— */
    let compteur = 0;
    A.figurine = function (plan, o) {
      o = o || {};
      const index = o.index == null ? (o.rang || 0) : o.index, graine = o.graine || (plan.graine || 1) + index * 97;
      const F = { id: ++compteur, plan, options: o, rang: o.rang || 0, index, graine, mats: [], attente: [], groupe: new T.Group(), chaines: [], corps: new Map(), yeux: [], pret: false, visible: true };
      F.teinte = o.teinte || ORDRE[index % 8]; F.teinteCorps = o.teinteCorps || ORDRE[(index + 3) % 8];
      F.couleur = new T.Color(...TEINTES[F.teinte]);
      const P = plan.pieces, ix = new Map(P.map((p, i) => [p.id, i])), liens = plan.liens || [];
      const loc = (p, X, Y) => { const c = Math.cos(p.a || 0), s = Math.sin(p.a || 0), dx = X - p.x, dy = Y - p.y; return [c * dx + s * dy, -s * dx + c * dy]; };
      const racine = P.find((p) => p.role === 'corps') || P[0];
      F.profCorps = racine.prof;
      const zDe = (p) => { let q = p, l, n = 0; while (n++ < 12 && (l = liens.find((k) => k.b === q.id)) && (q = P[ix.get(l.a)]) && q.role !== 'corps'); return (p.cote || 0) * (q && CHAINES[q.objet] === 'soufflet' ? q.prof * 0.5 : Math.min(1.5, (q ? q.prof : F.profCorps) * 0.27)); };
      const etat = new Float32Array(P.length * 3); P.forEach((p, i) => { etat[i * 3] = p.x; etat[i * 3 + 1] = p.y; etat[i * 3 + 2] = p.a || 0; }); F.etat = etat;

      // regrouper les pièces souples qui se suivent
      const interne = (p) => { const o2 = ML.objets && ML.objets[p.objet]; return o2 && o2.interne && !p.forme && !p.rigide ? o2.interne : null; };
      const souple = (p) => !p.forme && !p.souf && !interne(p) && CHAINES[p.objet], pris = new Set();
      const P2 = (id) => P[ix.get(id)], pere = (p) => liens.find((l) => l.b === p.id);
      const voisins = (p) => liens.filter((l) => l.a === p.id || l.b === p.id).map((l) => [l, P2(l.a === p.id ? l.b : l.a)]).filter(([, q]) => q && souple(q) === souple(p) && q.role !== 'pied');
      const chaine1 = (p) => { // suit la file à partir d'un bout
        const L = [p], J = []; pris.add(p.id); let q = p, s; while ((s = voisins(q).find(([, r]) => !pris.has(r.id)))) { J.push(s[0]); q = s[1]; L.push(q); pris.add(q.id); }
        const par = pere(p), pp = par && P2(par.a), entree = pp && souple(pp) !== souple(p) ? par : null;
        const c = creerChaine(F.groupe, L, F); c.idx = L.map((x) => ix.get(x.id)); c.z = zDe(p);
        // points de passage : [pièce, x, y, rayon] dans le repère d'une pièce
        const pts = [], ventru = c.type === 'laine' || c.type === 'soufflet', bout = (x, j, r) => { const v = j ? loc(x, j.x, j.y)[0] : 1; return [ix.get(x.id), (v > 0 ? -1 : 1) * x.l / 2, 0, r]; };
        if (entree) { const a = loc(p, entree.x, entree.y); pts.push([c.idx[0], a[0], a[1], c.r[0]]); c.hanche = [ix.get(pp.id), ...loc(pp, entree.x, entree.y)]; c.dehors = CHAINES[pp.objet] === 'soufflet'; } else pts.push(bout(p, J[0], c.r[0]));
        L.forEach((x, i) => { if (ventru) pts.push([c.idx[i], 0, 0, c.r[i]]); if (J[i]) { const a = loc(x, J[i].x, J[i].y), g2 = J[i].coulisse != null; pts.push([c.idx[i], a[0], a[1], (c.r[i] + c.r[i + 1]) / 2 * (c.type === 'laine' ? 0.98 : 1), g2 ? c.idx[i + 1] : -1, g2 ? loc(L[i + 1], J[i].x, J[i].y) : null]); } });
        const d = L[L.length - 1], sort = liens.find((l) => l.a === d.id && P2(l.b) && !L.includes(P2(l.b)) && P2(l.b).role === 'pied');
        if (sort && !ventru) { const a = loc(d, sort.x, sort.y); pts.push([c.idx[L.length - 1], a[0], a[1], c.r[L.length - 1]]); } else if (L.length > 1) pts.push(bout(d, J[J.length - 1], c.r[L.length - 1])); else pts.push([c.idx[0], (pts[0][1] > 0 ? -1 : 1) * p.l / 2, 0, c.r[0]]);
        return [c, pts];
      };
      const debuts = P.filter((p) => souple(p)).sort((p, q) => { const n = (x) => { const pr = pere(x), y = pr && P2(pr.a); return (y && souple(y) !== souple(x) ? 0 : 10) + voisins(x).length; }; return n(p) - n(q); });
      for (const p of debuts) { if (pris.has(p.id)) continue; const [c, pts] = chaine1(p);
        c.pts = pts; F.chaines.push(c);
      }
      // pièces rigides
      F.meca = [];
      F.long = P.some((p) => p.souf) ? creerLong(F.groupe, P, F, zDe) : null;
      P.forEach((p, i) => { if (!pris.has(p.id) && !p.souf && interne(p)) F.meca.push(creerMeca(F.groupe, p, i, interne(p), F, zDe(p))); });
      P.forEach((p, i) => { if (pris.has(p.id) || p.souf || interne(p)) return; const gr = new T.Group(); gr.userData.piece = p.id; F.groupe.add(gr); const surf = pieceRigide(gr, p, F); const s = ML.matieres && ML.matieres[p.matiere] ? ML.matieres[p.matiere].souple || 0 : 0; F.corps.set(i, { gr, p, surf, z: zDe(p), souple: s, e: 0, ev: 0 }); });
      // surface des chaînes ventrues (chaussette, soufflet) pour y coller des yeux
      const surfChaine = (p) => (x, y) => { const b = p.h / 2, c = p.prof / 2, t = borne(y / b, -0.96, 0.96), z = c * Math.sqrt(1 - t * t) * (CHAINES[p.objet] === 'soufflet' ? 1.02 : 1), k = [0, t, Math.sqrt(1 - t * t) * b / c], l = Math.hypot(...k); return { z, nx: k[0] / l, ny: k[1] / l, nz: k[2] / l }; };

      // ——— les yeux
      const h = alea(graine * 5 + 11), nY = (plan.yeux || []).length;
      F.regard = ML.yeux.regard(nY, graine);
      // de gauche à droite : le sourcil a besoin de savoir de quel côté il est
      const ordre = (plan.yeux || []).map((y, k) => [k, P[ix.get(y.piece)] ? (P[ix.get(y.piece)].x + y.x) : 0]).sort((a, b) => a[1] - b[1]);
      ordre.forEach(([k], rangOeil) => { const y = plan.yeux[k], i = ix.get(y.piece); if (i == null) return; const pa = ML.yeux.pastille({ r: y.r, graine: graine + k * 31 + 1 }); pa.graine = h(); F.yeux.push({ y, i, pa, k: rangOeil, tourne: (h() - 0.5) * 0.5, tx: (h() - 0.5) * 0.10, ty: (h() - 0.5) * 0.12, usure: h(), z: null, q: new T.Quaternion(), m: new T.Matrix4() }); });
      F.placerYeux = () => {
        for (const o2 of F.yeux) {
          const p = P[o2.i], c = F.corps.get(o2.i), k = !c && F.meca.find((q) => q.i === o2.i), s = (c ? c.surf : k ? k.surf : p.souf ? () => ({ z: p.prof * 0.5 + 0.2, nx: 0, ny: 0.1, nz: 1 }) : surfChaine(p))(o2.y.x, o2.y.y); const dos = o2.y.cote === -1 ? -1 : 1;
          const n = new T.Vector3(s.nx, s.ny, s.nz * dos); n.x *= 0.62; n.y *= 0.62; n.z += 0.42 * dos; n.normalize();
          // un œil plat collé sur une bosse : son bord touche, son centre dépasse un peu
          const creux = Math.min(0.16, o2.y.r * o2.y.r / (2 * Math.max(1.2, p.prof))) * 0.9;
          o2.pos = new T.Vector3(o2.y.x + n.x * 0.02, o2.y.y + n.y * 0.02, (c ? c.z : 0) + s.z * dos - n.z * creux * 0.4);
          o2.q.setFromUnitVectors(new T.Vector3(0, 0, 1), n).multiply(new T.Quaternion().setFromEuler(new T.Euler(o2.tx, o2.ty, 0))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), o2.tourne * 0.25 - (p.a || 0))); o2.tr = o2.tourne * 0.25 - (p.a || 0); o2.colle = o2.tourne * 0.25;
          for (const [m, id] of F.mats) if (id === p.id) { const v = m.userData.U.uMlOeil.value[o2.k]; if (v) v.set(o2.pos.x, o2.pos.y, o2.pos.z - (c ? c.z : 0), o2.y.r); }
        }
      };
      F.placerYeux();
      // invisible tant que ses images ne sont pas là : jamais de créature blanche
      F.promesse = Promise.race([Promise.all(F.attente).then(() => Promise.all(Object.values(tex).map((e) => e.p))), new Promise((r) => setTimeout(r, 9000))]).then(() => { F.placerYeux(); F.pret = true; return F; });

      /* poses : prec, act → interpolation ; angles par le plus court chemin */
      F.poses = (pr, ac, al) => { al = al == null ? 1 : al; F.vivant = ac.acteur ? { a: ac.acteur, al } : null; for (let i = 0; i < P.length * 3; i++) { if (i % 3 === 2) { let d = ac[i] - pr[i]; d -= Math.round(d / 6.283185307) * 6.283185307; etat[i] = pr[i] + d * al; } else etat[i] = pr[i] + (ac[i] - pr[i]) * al; } };
      F.humeur = (o2) => { F.hum = o2; F.regard.humeur(o2); };
      F.choc = (piece, imp) => {
        const i = typeof piece === 'number' ? piece : ix.get(piece), c = F.corps.get(i), f = borne((imp || 0) * (o.sensible || 8), 0, 1); if (c) { c.ev -= f * (2 + 9 * c.souple); }
        for (const k of F.chaines) if (k.idx.includes(i) || k.hanche && k.hanche[0] === i) k.vibV += f * 5 * (k.type === 'ressort' ? 1 : k.type === 'tortillon' ? 0.5 : 0);
        F.dernierChoc = { i, f };
      };

      const pt = [];
      F.pas = (t, dt, ctx) => {
        const X0 = ctx.dx(F), Z0 = ctx.dz(F); F.x0 = X0; F.z0 = Z0; F.groupe.visible = F.visible && F.pret;
        for (const [i, c] of F.corps) {
          const x = etat[i * 3], y = etat[i * 3 + 1], a = etat[i * 3 + 2];
          c.gr.position.set(x + X0, y, c.z + Z0); c.gr.rotation.z = a;
          // écrasement des matières molles : un ressort amorti, volume conservé
          let re = Math.min(dt, 0.05); while (re > 0) { const q = Math.min(re, 0.006); c.ev += (-c.e * 520 - c.ev * 17) * q; c.e += c.ev * q; re -= q; }
          const e = borne(c.e, -0.16, 0.12) * (0.04 + c.souple), s2 = Math.sin(a) ** 2; c.gr.scale.set(1 + e * s2 - e * 0.5 * (1 - s2), 1 + e * (1 - s2) - e * 0.5 * s2, 1 - e * 0.5);
        }
        for (const c of F.chaines) {
          // points de passage dans le monde
          pt.length = 0;
          for (const q of c.pts) { const f = (i, x, y) => { const a = etat[i * 3 + 2], co = Math.cos(a), si = Math.sin(a); return [etat[i * 3] + co * x - si * y, etat[i * 3 + 1] + si * x + co * y]; }; let m = f(q[0], q[1], q[2]); if (q[4] >= 0 && q[5]) { const m2 = f(q[4], q[5][0], q[5][1]); m = [(m[0] + m2[0]) / 2, (m[1] + m2[1]) / 2]; } pt.push([m[0], m[1], q[3]]); }
          ligne(c, pt, X0, Z0);
          let re = Math.min(dt, 0.05); while (re > 0) { const q = Math.min(re, 0.005); c.vibV += (-c.vib * 3200 - c.vibV * 11) * q; c.vib += c.vibV * q; re -= q; } c.vib = borne(c.vib, -0.12, 0.12); c.UL.uVib.value.set(c.vib, c.vib * 0.7);
        }
        for (const k of F.meca) majMeca(k, etat, X0, Z0, F);
        if (F.long) majLong(F.long, etat, X0, Z0);
        F.regard.pas(dt);
        for (const o2 of F.yeux) {
          const i = o2.i, x = etat[i * 3], y = etat[i * 3 + 1], a = etat[i * 3 + 2], co = Math.cos(a), si = Math.sin(a);
          const wx = x + co * o2.pos.x - si * o2.pos.y, wy = y + si * o2.pos.x + co * o2.pos.y;
          o2.pa.bouge(wx, wy, a + o2.tr, dt);
          const c = F.corps.get(i), ga = (c ? c.gr.scale.y : 1); void ga;
          o2.wx = wx + X0; o2.wy = wy; o2.m.compose(V.set(wx + X0, wy, Z0 + o2.pos.z), Q.setFromAxisAngle(AZ, a).multiply(o2.q), W.setScalar(o2.y.r));
        }
      };
      const V = new T.Vector3(), W = new T.Vector3(), Q = new T.Quaternion(), AZ = new T.Vector3(0, 0, 1);

      // taches d'ombre au contact : sous chaque pièce, d'après son vrai point bas
      const bas = P.map((p) => { const c = ML.plan && ML.plan.contour ? ML.plan.contour(p) : null; return c; });
      F.ombres = (D) => {
        P.forEach((p, i) => {
          const x = etat[i * 3], y = etat[i * 3 + 1], a = etat[i * 3 + 2], c = Math.cos(a), s = Math.sin(a), k = bas[i]; let mn = 1e9, mx = 0; if (!k) return;
          let xa = 1e9, xb = -1e9; for (const [u, v] of k) { const yy = s * u + c * v; if (yy < mn) { mn = yy; mx = c * u - s * v; } } for (const [u, v] of k) { const yy = s * u + c * v; if (yy < mn + 0.9) { const xx = c * u - s * v; xa = Math.min(xa, xx); xb = Math.max(xb, xx); } } void mx;
          const cor = F.corps.get(i), z = (cor ? cor.z : (F.chaines.find((q) => q.idx.includes(i)) || { z: 0 }).z) + F.z0;
          D.tache(x + (xa + xb) / 2 + F.x0, z, (xb - xa) / 2, p.prof * 0.42, Math.max(0, y + mn), p.role === 'patte' ? 0.4 : 0.9);
        });
      };
      F.boite = () => { let x0 = 1e9, x1 = -1e9, y1 = -1e9; P.forEach((p, i) => { const r = Math.max(p.l, p.h) / 2; x0 = Math.min(x0, etat[i * 3] - r); x1 = Math.max(x1, etat[i * 3] + r); y1 = Math.max(y1, etat[i * 3 + 1] + r); }); return { x0, x1, y1 }; };
      F.detruire = () => { for (const [m] of F.mats) m.dispose(); for (const c of F.chaines) { for (const q of c.maillages) q.material.dispose(); if (c.pd) c.pd.dispose(); } F.groupe.removeFromParent(); };
      return F;
    };

    // ligne d'une chaîne : la polyligne des articulations, coudes arrondis, NL points à pas égal
    const tmp = [], cum = [];
    function ligne(c, pt, X0, Z0) {
      tmp.length = 0; const n = pt.length, U = c.UL.uLigne.value;
      for (let i = 0; i < n; i++) {
        const p = pt[i]; if (i === 0 || i === n - 1) { tmp.push(p); continue; }
        const a = pt[i - 1], b = pt[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = c.type === 'laine' || c.type === 'soufflet' ? 0.5 : c.type === 'fil' ? 0.2 : 0.42, fa = k, fb = k; void la; void lb;
        const A2 = [mix(p[0], a[0], fa), mix(p[1], a[1], fa), mix(p[2], a[2], fa)], B2 = [mix(p[0], b[0], fb), mix(p[1], b[1], fb), mix(p[2], b[2], fb)];
        for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; tmp.push([u * u * A2[0] + 2 * u * t * p[0] + t * t * B2[0], u * u * A2[1] + 2 * u * t * p[1] + t * t * B2[1], u * u * A2[2] + 2 * u * t * p[2] + t * t * B2[2]]); }
      }
      cum.length = 0; let s = 0; cum.push(0); for (let i = 1; i < tmp.length; i++) { s += Math.hypot(tmp[i][0] - tmp[i - 1][0], tmp[i][1] - tmp[i - 1][1]); cum.push(s); }
      let j = 0; for (let i = 0; i < NL; i++) {
        const u = i / (NL - 1), v = c.bouts ? (0.5 - 0.5 * Math.cos(u * Math.PI)) * 0.35 + u * 0.65 : u, d = v * s; while (j < tmp.length - 2 && cum[j + 1] < d) j++;
        const f = borne((d - cum[j]) / (cum[j + 1] - cum[j] + 1e-6), 0, 1), a = tmp[j], b = tmp[j + 1]; let r = mix(a[2], b[2], f);
        if (c.type === 'fil' && n > 2) for (let q = 1; q < n - 1; q++) { const w = Math.hypot(mix(a[0], b[0], f) - pt[q][0], mix(a[1], b[1], f) - pt[q][1]); r *= 1 + 0.75 * Math.exp(-w * w * 9); }
        if (c.col && u > 0.5) { if (i === NL - 1) { const w = U[i - 3], q = U[i - 1]; U[i].set(w.x, w.y, w.z, q.w * 0.3); continue; } } else if (c.pris && c.hanche && u < 0.5 && !c.dehors) { /* cousue dans le corps */ } else if (c.bouts) { const e = Math.min(d, s - d), R = r * 0.95; if (e < R) r *= Math.sqrt(Math.max(0.0001, 1 - (1 - e / R) ** 2)); }
        U[i].set(mix(a[0], b[0], f) + X0, mix(a[1], b[1], f), c.z + Z0, r);
      }
      if (c.planches) for (let q = 0; q < 2; q++) { const i = q ? NL - 1 : 0, A2 = U[i], B2 = U[q ? NL - 3 : 2], m = c.planches[q]; m.position.set(A2.x, A2.y, c.z + Z0); m.rotation.z = q ? Math.atan2(A2.y - B2.y, A2.x - B2.x) : Math.atan2(B2.y - A2.y, B2.x - A2.x); }
      c.longueur = s; c.UL.uLon.value.x = c.lon * s;
    }

    A.detruire = () => { jeter.forEach((o) => o.dispose()); };
    return A;
  }
  ML.figurines = { atelier, TEINTES, ORDRE, PHOTOS, CHAINES };
  if (ML.monde && !ML.monde.lie) { // les poses portent leur acteur : la figurine y lit les morceaux internes, sans que les vues aient à le faire
    const base = ML.monde;
    const lier = (M) => { if (M && M.poser && !M.lie) { M.lie = 1; const poser = M.poser; M.poser = function () { const A = poser.apply(this, arguments); if (A && A.poses) A.poses.acteur = A; return A; }; } return M; };
    const monde = function () { return lier(base.apply(this, arguments)); };
    Object.assign(monde, base); monde.lie = 1;
    ML.monde = monde;
  }
})(typeof window !== 'undefined' ? window : globalThis);
