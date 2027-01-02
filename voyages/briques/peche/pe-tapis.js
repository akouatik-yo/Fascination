/* La pêche · le tapis-étang : la laine qui ondule, le velours, les motifs qui nagent dessous, la frange.
   La hauteur de la laine est la même ici (JS) et dans le nuanceur. */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {}, RAYON = PE.RAYON = 2.2, NR = 8, NB = 12;

  PE.tapis = (T, parent, image) => {
    const U = { uT: { value: 0 }, uR: { value: [] }, uB: { value: [] }, uG: { value: new T.Vector4(0, 0, 1, 0) }, uLaine: { value: null }, uBrosse: { value: null }, uTapis: { value: null } };
    for (let i = 0; i < NR; i++) U.uR.value.push(new T.Vector4(0, 0, -99, 0));
    for (let i = 0; i < NB; i++) U.uB.value.push(new T.Vector4(0, 0, .2, 0));
    const tapisT = new T.Texture(image); tapisT.needsUpdate = true; tapisT.colorSpace = T.SRGBColorSpace; tapisT.anisotropy = 4; U.uTapis.value = tapisT;
    const laine = new T.CanvasTexture(PE.laine()); laine.wrapS = laine.wrapT = T.RepeatWrapping; laine.anisotropy = 4; U.uLaine.value = laine;
    /* le sens du poil, qu'on brosse du doigt */
    const NP = 128, brosse = new Uint8Array(NP * NP * 4), brosseT = new T.DataTexture(brosse, NP, NP); brosseT.magFilter = brosseT.minFilter = T.LinearFilter;
    for (let i = 0; i < brosse.length; i += 4) { brosse[i] = 128; brosse[i + 3] = 255; } brosseT.needsUpdate = true; U.uBrosse.value = brosseT;
    let T0 = 0, irid = 0;

    const HG = `uniform float uT;uniform vec4 uR[${NR}],uB[${NB}],uG;
float hauteur(vec2 p){float h=.004*sin(p.x*3.1+uT*.9)*sin(p.y*2.7-uT*.7)+.0025*sin((p.x+p.y)*7.-uT*1.6);
for(int i=0;i<${NR};i++){float a=uT-uR[i].z;if(a>0.&&a<5.){float d=length(p-uR[i].xy)-a*.5;h+=uR[i].w*exp(-a*.8)*exp(-d*d*40.)*cos(d*28.);}}
for(int i=0;i<${NB};i++){vec2 q=p-uB[i].xy;h+=uB[i].w*exp(-dot(q,q)/(uB[i].z*uB[i].z));}
vec2 g=p-uG.xy;h+=uG.w*exp(-dot(g,g)/(uG.z*uG.z));
return max(h,-.012)*smoothstep(${RAYON.toFixed(2)},${(RAYON - .22).toFixed(2)},length(p));}
`;
    const VELOURS = `
vec2 fp=vW.xz/.125;float f0=texture2D(uLaine,fp).r,fx=texture2D(uLaine,fp+vec2(.02,0.)).r,fz=texture2D(uLaine,fp+vec2(0.,.02)).r,gros=texture2D(uLaine,vW.xz/.9+.37).r;
float poil=(texture2D(uBrosse,vW.xz/${(RAYON * 2).toFixed(1)}+.5).r-.502)*2.;`;
    const laineuse = (m, cle, motif) => {
      m.customProgramCacheKey = () => cle;
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U, motif || {});
        if (motif) s.vertexShader = 'varying vec3 vW;varying float vPente;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vPente=0.;');
        else s.vertexShader = HG + 'varying vec3 vW;varying float vPente;varying vec2 vG;\n' + s.vertexShader
          .replace('#include <beginnormal_vertex>', 'float h0=hauteur(position.xz);vec2 gr=vec2(hauteur(position.xz+vec2(.025,0.))-h0,hauteur(position.xz+vec2(0.,.025))-h0)/.025;\nvec3 objectNormal=normalize(vec3(-gr.x,1.,-gr.y));')
          .replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.x,h0,position.z);vW=transformed;vG=gr;vPente=dot(gr,vec2(.35,.94));');
        s.fragmentShader = 'varying vec3 vW;varying float vPente;uniform sampler2D uLaine,uBrosse,uTapis;\n' + (motif ? 'uniform float uFond,uVif;\n' : 'varying vec2 vG;\n') + s.fragmentShader
          .replace('#include <map_fragment>', (motif ? `#include <map_fragment>
vec3 dessous=texture2D(uTapis,vec2(-vW.x,vW.z)/${(RAYON * 2 * 1.004).toFixed(3)}+.5).rgb;
float eau=smoothstep(.004,.045,dessous.b-dessous.r);
diffuseColor.a*=mix(.06,1.,eau)*uVif;
diffuseColor.rgb=mix(diffuseColor.rgb*.92,dessous*1.6,uFond);` : `vec2 uvT=vec2(-vW.x,vW.z)/${(RAYON * 2 * 1.004).toFixed(3)}+.5+vec2(-vG.x,vG.y)*.014;
diffuseColor.rgb*=texture2D(uTapis,uvT).rgb;`) + VELOURS + `
diffuseColor.rgb*=(.46+1.12*f0)*(.86+.3*gros)*(1.+clamp(vPente*2.4,-.4,.85))*(1.+poil*.75);`)
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4((f0-fx)*1.7,0.,(f0-fz)*1.7,0.)).xyz);')
          .replace('#include <opaque_fragment>', 'float rasant=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.2);\noutgoingLight+=diffuseColor.rgb*rasant*(1.25+poil)+vec3(.05,.07,.16)*rasant*f0;\n#include <opaque_fragment>');
      };
      return m;
    };

    /* le disque */
    const NA = 168, ND = 66, pos = [0, 0, 0], idx = [];
    for (let i = 1; i <= ND; i++) for (let j = 0; j < NA; j++) { const d = RAYON * i / ND, a = j / NA * 6.2832; pos.push(Math.cos(a) * d, 0, Math.sin(a) * d); }
    for (let j = 0; j < NA; j++) idx.push(0, 1 + (j + 1) % NA, 1 + j);
    for (let i = 0; i < ND - 1; i++) for (let j = 0; j < NA; j++) { const a = 1 + i * NA + j, b = 1 + i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const disque = new T.Mesh(g, laineuse(new T.MeshStandardMaterial({ roughness: .96, metalness: 0, envMapIntensity: .55 }), 'pe-tapis')); disque.position.y = .012; disque.frustumCulled = false; parent.add(disque);

    const R = U.uR.value, B = U.uB.value, G = U.uG.value;
    const hauteur = (x, z) => {
      let h = .004 * Math.sin(x * 3.1 + T0 * .9) * Math.sin(z * 2.7 - T0 * .7) + .0025 * Math.sin((x + z) * 7 - T0 * 1.6);
      for (const v of R) { const a = T0 - v.z; if (a > 0 && a < 5) { const d = Math.hypot(x - v.x, z - v.y) - a * .5; h += v.w * Math.exp(-a * .8 - d * d * 40) * Math.cos(d * 28); } }
      for (const v of B) if (v.w) h += v.w * Math.exp(-((x - v.x) ** 2 + (z - v.y) ** 2) / (v.z * v.z));
      if (G.w) h += G.w * Math.exp(-((x - G.x) ** 2 + (z - G.y) ** 2) / (G.z * G.z));
      const k = Math.max(0, Math.min(1, (RAYON - Math.hypot(x, z)) / .22));
      return Math.max(h, -.012) * k * k * (3 - 2 * k) + .012;
    };

    /* les motifs : de petites nappes posées sur la laine, qui ondulent avec elle */
    const textures = {}, texture = (id) => textures[id] || (textures[id] = Object.assign(new T.CanvasTexture(PE.motif(id)), { colorSpace: T.SRGBColorSpace, anisotropy: 4 }));
    const NU = 12, NV = 6;
    function nappe() {
      const p = new Float32Array((NU + 1) * (NV + 1) * 3), uv = [], n = [], ix = [];
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { uv.push(i / NU, j / NV); n.push(0, 1, 0); }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(p, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); ge.setIndex(ix);
      const u = { uFond: { value: .3 }, uVif: { value: 1 } };
      const m = new T.Mesh(ge, laineuse(new T.MeshStandardMaterial({ map: texture('vermillon'), roughness: .9, transparent: true, depthWrite: false, envMapIntensity: .6, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'pe-motif', u));
      m.frustumCulled = false; m.renderOrder = 2; m.visible = false; m.userData.u = u; parent.add(m);
      return m;
    }
    const nappes = []; for (let i = 0; i < 11; i++) nappes.push(nappe());
    function poser(m, o) {
      m.visible = true; const t = texture(o.id); if (m.material.map !== t) m.material.map = t;
      const p = m.geometry.attributes.position.array, c = Math.cos(o.cap), s = Math.sin(o.cap), poisson = PE.POISSONS.has(o.id);
      let k = 0;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU, lx = (u - .5) * o.taille; let lz = (.5 - j / NV) * o.taille;
        lz += Math.sin(o.phase + u * 4.6) * o.taille * (poisson ? .11 * (1 - u) * (1 - u) + .012 : .022);
        const x = o.x + c * lx - s * lz, z = o.z + s * lx + c * lz;
        p[k++] = x; p[k++] = hauteur(x, z) + .007; p[k++] = z;
      }
      m.geometry.attributes.position.needsUpdate = true; m.userData.u.uFond.value = o.fond; m.userData.u.uVif.value = o.vif;
    }

    /* un œil qui s'ouvre sous la laine */
    let yeuxT = null; const oeil = nappe(); oeil.renderOrder = 3;
    function ouvrirOeil(x, z, cap, ouvert, vif) {
      if (vif <= 0) { oeil.visible = false; return; }
      yeuxT = yeuxT || [0, .2, .45, .7, 1].map((o) => Object.assign(new T.CanvasTexture(PE.oeil(o)), { colorSpace: T.SRGBColorSpace }));
      textures.__oeil = yeuxT[Math.round(ouvert * 4)]; poser(oeil, { id: '__oeil', x, z, cap, taille: 1.6, phase: 0, fond: 0, vif });
    }

    /* la frange : des mèches nouées tout autour */
    const NF = 340, fp = new Float32Array(NF * 6 * 3), fc = new Float32Array(NF * 6 * 3), fi = [], graine = [];
    for (let i = 0; i < NF; i++) {
      const or = i % 5 === 0, c = new T.Color(or ? 0xc8973f : i % 5 === 2 ? 0x7c1826 : 0xe8d5ae);
      for (let k = 0; k < 6; k++) { const q = c.clone().multiplyScalar(k < 2 ? .75 : 1); fc.set([q.r, q.g, q.b], (i * 6 + k) * 3); }
      const b = i * 6; fi.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5);
      graine.push([Math.random() * 6.28, .09 + Math.random() * .05, (Math.random() - .5) * .25]);
    }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('color', new T.BufferAttribute(fc, 3)); fg.setIndex(fi);
    fg.setAttribute('normal', new T.Float32BufferAttribute(new Array(NF * 6).fill([0, 1, 0]).flat(), 3));
    const frange = new T.Mesh(fg, new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide })); frange.frustumCulled = false; parent.add(frange);
    function franger() {
      for (let i = 0; i < NF; i++) {
        const a = i / NF * 6.2832, [ph, L, biais] = graine[i], x = Math.cos(a), z = Math.sin(a), onde = hauteur(x * (RAYON - .2), z * (RAYON - .2)) - .012;
        const dev = biais + Math.sin(T0 * 1.7 + ph) * .09 + onde * 12;
        for (let k = 0; k < 3; k++) {
          const u = k / 2, d = RAYON - .015 + L * u, t = a + dev * u * u * .06, w = (k === 2 ? .011 : .006), y = .011 - u * .008 + Math.max(0, Math.sin(T0 * 2.6 + ph + u * 3) * .006 * u) + Math.max(0, onde) * u * 1.5;
          const cx = Math.cos(t) * d, cz = Math.sin(t) * d, o = (i * 6 + k * 2) * 3;
          fp[o] = cx + z * w; fp[o + 1] = y; fp[o + 2] = cz - x * w; fp[o + 3] = cx - z * w; fp[o + 4] = y; fp[o + 5] = cz + x * w;
        }
      }
      fg.attributes.position.needsUpdate = true;
    }

    let brosseVive = 0, dernier = 0;
    return {
      hauteur, poser, nappes, texture, ouvrirOeil,
      ride(x, z, amp = .016) { R[irid = (irid + 1) % NR].set(x, z, T0, amp); },
      brosser(x, z, dx, dz) {
        const k = NP / (RAYON * 2), cx = (x + RAYON) * k, cz = (z + RAYON) * k, v = Math.max(-1, Math.min(1, dz * 30 + dx * 14)) || .4;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = Math.round(cx) + i, b = Math.round(cz) + j; if (a < 0 || b < 0 || a >= NP || b >= NP) continue; const f = Math.max(0, 1 - Math.hypot(i, j) / 4.5), o = (b * NP + a) * 4; brosse[o] = Math.round(brosse[o] + (128 + v * 105 - brosse[o]) * f * .7); }
        brosseT.needsUpdate = true; brosseVive = 40;
      },
      bosses(liste) { for (let i = 0; i < NB; i++) { const b = liste[i]; if (b) B[i].set(b[0], b[1], b[2], b[3]); else B[i].w = 0; } },
      geant(x, z, ray, h) { G.set(x, z, ray, h); },
      avancer(t) {
        T0 = t; U.uT.value = t; franger();
        if (brosseVive > 0 && t - dernier > .25) { dernier = t; brosseVive--; for (let i = 0; i < brosse.length; i += 4) { const d = brosse[i] - 128; if (d) brosse[i] -= Math.sign(d) * Math.ceil(Math.abs(d) * .05); } brosseT.needsUpdate = true; }
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
