/* Le billard retourné · le pays des billes, en volumes : sable qui scintille, lumière rasante cuite dans les sommets,
   oasis, palmiers de velours, arche de grès, pont, canal de verre, tour, souterrain, tremplin, la fausse dune. */
(function (r) {
  'use strict';
  const BI = r.BI;
  let T, g = 91; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const std = (o) => new T.MeshStandardMaterial(o), phy = (o) => new T.MeshPhysicalMaterial(o);
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  BI.pays3d = (t) => {
    T = r.THREE; g = 91;
    const { faceB: f, m } = t, { laiton, vieux, sombre, nacre } = t.mats, D = BI.decor, h = BI.hauteur, sol = BI.terrain;
    const V = (p) => new T.Vector3(...p), tube = (pts, ray, mat, seg = 40, rad = 7, ou = f) => m(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)), seg, ray, rad), mat, 0, 0, 0, ou);

    /* ---- le sol : tout l'éclairage est cuit dans les sommets ---- */
    const L = new T.Vector3(-.78, .46, .34).normalize();
    const ombres = [{ x: D.tour.x, z: D.tour.z, r: .11, h: .42 }, ...[-1, 1].map((s) => ({ x: D.arche.x + s * D.arche.e * Math.cos(D.arche.a), z: D.arche.z + s * D.arche.e * Math.sin(D.arche.a), r: .04, h: .22 })), ...[-.6, -.2, .2, .6].map((s) => ({ x: D.arche.x + s * D.arche.e * Math.cos(D.arche.a), z: D.arche.z + s * D.arche.e * Math.sin(D.arche.a), r: .035, h: .26, bas: .18 }))];
    const couronnes = D.palmiers.map(([x, z, H, a]) => [x + Math.cos(a) * H * .22, H, z + Math.sin(a) * H * .22]);
    const ombre = (x, y, z) => {
      let s = 1;
      for (let d = .016; d < .55; d += .016 + d * .06) {
        const px = x + L.x * d, py = y + L.y * d, pz = z + L.z * d; if (py > .45 || Math.abs(px) > 1.42 || Math.abs(pz) > .72) break;
        s = Math.min(s, Math.max(0, 1 - (h(px, pz) - py) / (.004 + d * .06)));
        for (const o of ombres) if (py < o.h && py > (o.bas || -1) && Math.abs(px - o.x) < o.r && Math.abs(pz - o.z) < (o.long || o.r)) s = Math.min(s, .15);
        for (const [cx, cy, cz] of couronnes) if (Math.hypot(px - cx, (py - cy) * 2, pz - cz) < .075) s = Math.min(s, .35);
        if (s <= 0) break;
      }
      return s;
    };
    const NX = 232, NZ = 116, ge = new T.PlaneGeometry(2.95, 1.55, NX, NZ); ge.rotateX(-Math.PI / 2);
    const p = ge.attributes.position, col = new Float32Array(p.count * 3), mat = new Float32Array(p.count * 3), c = new T.Color(), tmp = new T.Color(), n = new T.Vector3();
    const C = (x) => new T.Color(x), sable = C(0xe4a948), pale = C(0xf6d27c), terre = C(0xd07a66), terreClair = C(0xeaa48a), herbeClair = C(0x93ac3e), herbeSombre = C(0x33622c), neige = C(0xe6eaf6), glace = C(0x9cc4ea), sentier = C(0xf0d6a0), rive = C(0xb89a62), rose = C(0xb9684a), ocre = C(0x8e4a34), creme = C(0xe2b884), herbe = C(0x56893a), fondEau = C(0x2a6a68), dalle = C(0xa9805a), soleil = C(0xffd7a0), ciel = C(0x6a6eb0);
    const O = D.oasis;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = sol(x, z); p.setY(i, y * lisse(.775, .69, Math.abs(z)) * lisse(1.475, 1.39, Math.abs(x)));
      const e = .011, gx = (sol(x + e, z) - sol(x - e, z)) / (2 * e), gz = (sol(x, z + e) - sol(x, z - e)) / (2 * e), pente = Math.hypot(gx, gz);
      n.set(-gx, 1, -gz).normalize();
      const [ks, kr, kh, kn] = BI.contree(x, z), vague = Math.sin(x * 4.3 + z * 2.1) * Math.sin(z * 5.7 - x), tache = Math.sin(x * 23 + Math.sin(z * 19)) * Math.sin(z * 29 + Math.sin(x * 17));
      c.copy(sable).lerp(pale, lisse(.02, .15, y) * .8 + .2 * Math.max(0, vague));
      if (kr > 0) c.lerp(tmp.copy(terre).lerp(terreClair, lisse(0, .1, y) + .3 * Math.max(0, tache)), kr);
      if (kh > 0) c.lerp(tmp.copy(herbe).lerp(herbeClair, .45 + .55 * vague + .25 * tache + y * 3).lerp(herbeSombre, Math.max(0, -tache) * .45), kh);
      if (kn > 0) c.lerp(tmp.copy(neige).lerp(glace, Math.max(0, vague) * .9 + Math.max(0, -tache) * .25), kn);
      const chemin = lisse(.032, .012, BI.versChemin(x, z)); if (chemin > 0) c.lerp(tmp.copy(sentier).multiplyScalar(.93 + .14 * alea()), chemin * (kn > .5 ? .35 : .92));
      const F = D.falaise, mesa = z < F.z + .03 && x > F.rampe && x < F.x1 + .02;
      if (mesa && y > .012) c.copy(dalle).lerp(creme, lisse(F.h - .03, F.h, y) * .6).lerp(herbe, lisse(F.h - .012, F.h, y) * lisse(.3, .7, Math.sin(x * 31) * Math.sin(z * 37) * .5 + .5));
      if (pente > .85 || (mesa && pente > .6)) { const couche = (y + Math.sin(x * 23 + z * 17) * .004) * 55; c.copy(Math.floor(couche) % 3 === 0 ? creme : Math.floor(couche) % 2 ? rose : ocre); }
      const q = Math.hypot((x - O.x) / O.rx, (z - O.z) / O.rz), dr = BI.versRiviere(x, z);
      if (q < 1.75) { c.lerp(herbe, lisse(1.75, 1.3, q) * lisse(.95, 1.12, q) * (.6 + .4 * alea())); if (q < 1.04) c.copy(sable).lerp(fondEau, lisse(1.04, .7, q)); }
      if (dr < .1) { c.lerp(rive, lisse(.1, .066, dr) * .8 * (1 - kn)); if (dr < .056) c.lerp(fondEau, lisse(.056, .03, dr)); }
      mat.set([Math.min(1, ks + kr * .35 + chemin * .4) * (1 - kn), kh * (1 - chemin) * lisse(.05, .09, dr), kn], i * 3);
      /* creux : occlusion douce ; lumière rasante et ombres portées */
      let voisin = 0; for (let k = 0; k < 8; k++) voisin += h(x + Math.cos(k * .785) * .05, z + Math.sin(k * .785) * .05); const ao = Math.max(.5, Math.min(1.08, 1 - (voisin / 8 - h(x, z)) * 9));
      const s = ombre(x, h(x, z) + .004, z), lam = Math.max(0, n.dot(L));
      tmp.copy(ciel).multiplyScalar(.42 + .16 * n.y); tmp.r += soleil.r * lam * s * 1.24; tmp.g += soleil.g * lam * s * 1.24; tmp.b += soleil.b * lam * s * 1.24;
      c.multiply(tmp).multiplyScalar(ao * (.96 + alea() * .08));
      col.set([c.r, c.g, c.b], i * 3);
    }
    ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.setAttribute('aSol', new T.BufferAttribute(mat, 3));
    /* le sillage : une petite image que les billes creusent */
    const trace = document.createElement('canvas'); trace.width = 590; trace.height = 310; const tx = trace.getContext('2d'); tx.fillStyle = '#000'; tx.fillRect(0, 0, 590, 310);
    const traceT = new T.CanvasTexture(trace); traceT.generateMipmaps = false; traceT.minFilter = T.LinearFilter;
    const sm = new T.MeshBasicMaterial({ vertexColors: true });
    sm.onBeforeCompile = (s) => {
      s.uniforms.uTrace = { value: traceT };
      s.vertexShader = 'varying vec3 vSol,vMat;varying vec2 vTr;attribute vec3 aSol;\n' + s.vertexShader.replace('#include <project_vertex>', 'vSol=position;vTr=uv;vMat=aSol;\n#include <project_vertex>');
      s.fragmentShader = `varying vec3 vSol,vMat;varying vec2 vTr;uniform sampler2D uTrace;
float jh(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float jb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(jh(i),jh(i+vec2(1,0)),f.x),mix(jh(i+vec2(0,1)),jh(i+1.),f.x),f.y);}
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{vec2 q=vSol.xz;float plat=smoothstep(.06,.0,fwidth(vSol.y)*3.);
float onde=sin((q.x*.55+q.y)*150.+jb(q*6.)*9.+jb(q*17.)*3.);diffuseColor.rgb*=1.+.14*onde*plat*vMat.x*smoothstep(.3,.7,jb(q*3.5+4.));
/* l'herbe : des coups de pinceau */
vec2 h1=vec2(q.x*190.+jb(q*40.)*5.,q.y*55.+jb(q*23.)*3.);diffuseColor.rgb*=1.+vMat.y*((jb(h1)-.5)*.55+(jb(q*31.)-.5)*.35);
float gr=jh(floor(q*420.));diffuseColor.rgb*=1.+(-.14+.24*gr+.1*(jb(q*90.)-.5))*(1.-vMat.z*.6);
vec3 tr=texture2D(uTrace,vTr).rgb;diffuseColor.rgb*=1.-.42*tr.r;diffuseColor.rgb+=vec3(.16,.11,.06)*tr.g;
vec2 cel=floor(q*260.);float e=jh(cel+7.);if(e>.986-.03*vMat.z&&vMat.y<.5){vec2 d=fract(q*260.)-.5;float k=pow(max(0.,sin(e*900.+dot(cameraPosition.xz,vec2(23.,17.))+cel.x)),3.);diffuseColor.rgb+=vec3(1.,.9,.65)*k*smoothstep(.45,.05,length(d))*1.7;}}`);
    };
    const terrain = m(ge, sm, 0, 0, 0, f); terrain.userData.vif = true;

    /* ---- les matières des ouvrages ---- */
    const bois = phy({ color: 0x6a2a14, roughness: .35, clearcoat: .8 }), email = phy({ color: 0x14307a, roughness: .15, clearcoat: 1 }), gres = std({ vertexColors: true, roughness: .9 }), noir = std({ color: 0x0a0508, roughness: 1 }), lueur = new T.MeshBasicMaterial({ color: 0xffc468 });
    const greser = (geo, amp = .006) => { const q = geo.attributes.position, cc = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = (y + Math.sin(x * 40 + z * 31) * .006) * 48, b = Math.sin(x * 190 + y * 131) * Math.sin(z * 171 + y * 97); c.copy(Math.floor(k) % 3 === 0 ? creme : Math.floor(k) % 2 ? rose : ocre).multiplyScalar(.95 + b * .14); cc.set([c.r, c.g, c.b], i * 3); q.setXYZ(i, x + b * amp, y, z + Math.sin(x * 143 + z * 89 + y * 61) * amp); } geo.setAttribute('color', new T.BufferAttribute(cc, 3)); geo.computeVertexNormals(); return geo; };
    const roc = (ray, sy = 1) => { const q = new T.IcosahedronGeometry(ray, 1), a = q.attributes.position, v = new T.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 1 + .34 * Math.sin(v.x * 211 + v.y * 157) * Math.sin(v.z * 183 + v.x * 99); v.multiplyScalar(k); a.setXYZ(i, v.x, v.y * sy, v.z); } return greser(q, 0); };
    /* l'arche de grès, qu'on traverse */
    { const A = D.arche, e = A.e, s = new T.Shape(); s.moveTo(-e - .035, -.02); s.bezierCurveTo(-e - .045, .15, -e * .65, .245, 0, .24); s.bezierCurveTo(e * .7, .25, e + .055, .14, e + .035, -.02); s.lineTo(e - .032, -.02); s.bezierCurveTo(e - .022, .12, e * .55, .2, 0, .197); s.bezierCurveTo(-e * .6, .207, -e + .02, .12, -e + .032, -.02); const q = new T.ExtrudeGeometry(s, { depth: .032, bevelEnabled: true, bevelSize: .009, bevelThickness: .012, bevelSegments: 2, curveSegments: 16 }); q.translate(0, 0, -.016); q.rotateY(-A.a); m(greser(q.index ? q.toNonIndexed() : q, .007), gres, A.x, sol(A.x, A.z), A.z, f);
      for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const d = k * (A.e + .03 + alea() * .05), x = A.x + Math.cos(A.a) * d + (alea() - .5) * .05, z = A.z + Math.sin(A.a) * d + (alea() - .5) * .04; m(roc(.012 + alea() * .02, .7), gres, x, h(x, z) + .008, z, f); } }
    /* rochers semés au bord */
    for (const [x, z, s] of [[-1.33, -.63, 1.7], [-1.25, -.65, 1], [.66, -.64, 1.3], [.72, -.6, .8], [1.34, .62, 1.5], [1.27, .64, .8], [-.02, -.63, 1.1], [-1.34, .06, 1.1], [1.35, -.14, 1], [-.88, .64, .9], [.28, .63, 1.2], [.36, .65, .7], [-.28, .64, .8], [.6, -.28, .65]]) for (let i = 0; i < 3; i++) { const a = x + (alea() - .5) * .07 * s, b = z + (alea() - .5) * .04 * s, ray = .016 * s * (1 - i * .24); m(roc(ray, .8 + alea() * .8), gres, a, h(a, b) + ray * .45, b, f).rotation.y = alea() * 6; }
    /* ---- l'oasis ---- */
    const eauM = phy({ color: 0x2fb6c4, roughness: .04, metalness: .15, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .8, envMapIntensity: 2.2, emissive: 0x0a4a5c });
    const temps = { value: 0 };
    eauM.onBeforeCompile = (s) => { s.uniforms.uT = temps; s.vertexShader = 'varying vec3 vEau;\n' + s.vertexShader.replace('#include <project_vertex>', 'vEau=position;\n#include <project_vertex>'); s.fragmentShader = 'varying vec3 vEau;uniform float uT;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 q=vEau.xz*95.;normal=normalize(normal+vec3(sin(q.x+uT*2.3)+sin(q.y*1.7-q.x*.6-uT*1.9),0.,sin(q.y*1.3+uT*2.)+sin((q.x+q.y)*.8-uT*2.6))*.075);}').replace('#include <opaque_fragment>', '{vec2 q=vEau.xz;float k=pow(max(0.,sin(q.x*310.+uT*3.+sin(q.y*190.)*2.)*sin(q.y*270.-uT*2.2+sin(q.x*140.)*3.)),22.);outgoingLight+=vec3(1.,.95,.8)*k*1.6;}\n#include <opaque_fragment>'); };
    const disque = new T.CircleGeometry(1, 56).rotateX(-Math.PI / 2);
    const eau = m(disque, eauM, O.x, O.y, O.z, f); eau.scale.set(O.rx * 1.06, 1, O.rz * 1.06); eau.userData.vif = true;
    const ecume = m(new T.TorusGeometry(1, .012, 5, 64).rotateX(Math.PI / 2), std({ color: 0xdff4ee, roughness: .4, transparent: true, opacity: .55 }), O.x, O.y - .002, O.z, f); ecume.scale.set(O.rx * 1.02, .4, O.rz * 1.02);
    /* la rivière : un ruban d'eau qui serpente */
    { const L = D.coursEau, v = [], idx = []; for (let i = 0; i < L.length; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d * .05, nz = (b[0] - a[0]) / d * .05, x = Math.max(-1.43, Math.min(1.43, L[i][0])), z = L[i][1]; v.push(x - nx, -.0085, z - nz, x + nx, -.0085, z + nz); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.setIndex(idx); q.computeVertexNormals(); if (q.attributes.normal.getY(0) < 0) { q.setIndex(idx.reverse()); q.computeVertexNormals(); }
      m(q, eauM, 0, 0, 0, f).userData.vif = true;
      for (let i = 2; i < L.length - 2; i += 3) { const [x, z] = L[i], [a, b] = L[i + 1], d = Math.hypot(a - x, b - z), k = (i % 2 ? 1 : -1) * (.052 + alea() * .012); if (Math.hypot((x - O.x) / O.rx, (z - O.z) / O.rz) < 1.2 || Math.abs(x - .43) < .2 && Math.abs(z - .2) < .12) continue; const cx = x - (b - z) / d * k, cz = z + (a - x) / d * k; m(roc(.009 + alea() * .008, .6), gres, cx, h(cx, cz) + .004, cz, f); } }
    /* les fleurs de la prairie, les baies de la terre rose et de la neige, les sapins givrés */
    { const libre = (x, z, e) => BI.versRiviere(x, z) > .085 + e && BI.versChemin(x, z) > .03 && Math.hypot((x - D.oasis.x) / D.oasis.rx, (z - D.oasis.z) / D.oasis.rz) > 1.4 && !(x > .02 && x < .86 && Math.abs(z - .2) < .14) && !(x > -1.14 && x < -.78 && Math.abs(z - .49) < .13) && Math.hypot(x - D.tour.x, z - D.tour.z) > .24 && D.trous.every(([a, b]) => Math.hypot(x - a, z - b) > .1) && Math.hypot(x + .57, z - .05) > .3;
      const semer = (n, quoi, faire) => { let i = 0, essais = 0; while (i < n && essais++ < n * 30) { const x = (alea() - .5) * 2.74, z = (alea() - .5) * 1.34; if (BI.contree(x, z)[quoi] < .8 || !libre(x, z, 0)) continue; faire(x, h(x, z), z, i++); } return i; };
      const tige = new T.CylinderGeometry(.0018, .0024, .03, 4).translate(0, .015, 0), corolle = new T.CircleGeometry(.0125, 10).rotateX(-Math.PI / 2), coeur = new T.SphereGeometry(.0042, 6, 5), vertT = std({ color: 0x4a7a32, roughness: .8 }), jaune = std({ color: 0xf4b418, roughness: .5 });
      { const p = corolle.attributes.position; for (let k = 1; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), r = k % 2 ? 1.15 : .55; p.setX(k, p.getX(k) * r); p.setZ(k, p.getZ(k) * r); } }
      const F = [0xfff6e8, 0xffd23c, 0xf2849c, 0x7c9cf0].map((cc2) => std({ color: cc2, roughness: .6, emissive: cc2, emissiveIntensity: .12 }));
      semer(46, 2, (x, y, z, i) => { const mat2 = F[(i / 3 | 0) % 4]; for (let k = 0; k < 3; k++) { const a = x + Math.cos(k * 2.1 + i) * .022 * (k ? 1 : 0), b = z + Math.sin(k * 2.1 + i) * .022 * (k ? 1 : 0), H = .7 + alea() * .6, yy = h(a, b); m(tige, vertT, a, yy, b, f).scale.y = H; m(corolle, mat2, a, yy + .031 * H, b, f).rotation.set((alea() - .5) * .5, alea() * 6, (alea() - .5) * .5); m(coeur, jaune, a, yy + .033 * H, b, f); } });
      const baie = std({ color: 0xc8243a, roughness: .35 }), feuil = std({ color: 0x7a8a3a, roughness: .8 }), brin2 = new T.ConeGeometry(.005, .05, 4).translate(0, .025, 0), grain = new T.SphereGeometry(.0068, 8, 6);
      const bouquet = (x, y, z, fm) => { for (let k = 0; k < 5; k++) { const o = m(brin2, fm, x, y - .004, z, f); o.rotation.set((alea() - .5) * 1.1, 0, (alea() - .5) * 1.1); } for (let k = 0; k < 3; k++) { const a = x + (alea() - .5) * .04, b = z + (alea() - .5) * .03; m(tige, fm, a, y, b, f).scale.y = 1.4; m(grain, baie, a, y + .045, b, f); } };
      semer(14, 1, (x, y, z) => bouquet(x, y, z, feuil)); semer(9, 0, (x, y, z) => bouquet(x, y, z, std.paille || (std.paille = std({ color: 0xb89a34, roughness: .8 }))));
      const sapin = std({ color: 0x2a5a54, roughness: .8 }), givre = std({ color: 0xeef4ff, roughness: .35, emissive: 0x203050 }), c1 = new T.ConeGeometry(.035, .05, 9).translate(0, .025, 0), c2 = new T.ConeGeometry(.018, .022, 9).translate(0, .011, 0);
      semer(9, 3, (x, y, z, i) => { if (i % 3 === 2) { bouquet(x, y, z, givre); return; } const k = .7 + alea() * .6; for (let j = 0; j < 3; j++) { const o = m(c1, sapin, x, y + j * .024 * k, z, f); o.scale.setScalar(k * (1 - j * .22)); const g2 = m(c2, givre, x, y + j * .024 * k + .031 * k * (1 - j * .22), z, f); g2.scale.setScalar(k * (1 - j * .18)); } }); }
    /* nénuphars */
    const nenu = std({ color: 0x2f7a48, roughness: .6 }), lotus = phy({ color: 0xf090b0, roughness: .4, sheen: 1, sheenColor: new T.Color(0xffd0e0) }), feuilleR = new T.CircleGeometry(.024, 14, .35, 5.6).rotateX(-Math.PI / 2), petale = new T.SphereGeometry(.009, 8, 6);
    for (const [a, b, fl] of [[-.08, -.22, 1], [-.26, -.3, 0], [-.21, -.18, 0]]) { m(feuilleR, nenu, a, O.y + .003, b, f).rotation.y = alea() * 6; if (fl) { for (let k = 0; k < 6; k++) { const q = m(petale, lotus, a + Math.cos(k * 1.047) * .009, O.y + .012, b + Math.sin(k * 1.047) * .009, f); q.scale.set(1.3, .8, .65); q.rotation.set(0, -k * 1.047, .6); } m(petale, laiton, a, O.y + .018, b, f).scale.setScalar(.7); } }
    /* touffes d'herbe */
    const brin = new T.ConeGeometry(.0042, .05, 4).translate(0, .025, 0), herbes = new T.InstancedMesh(brin, std({ color: 0x5c8c48, roughness: .8 }), 260), X = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), E = new T.Euler();
    for (let i = 0; i < 260; i++) { const a = (i / 13 | 0) * 2.399 + alea() * .18, d = 1.14 + alea() * .24 + ((i / 13 | 0) % 3) * .1, x = O.x + Math.cos(a) * O.rx * d, z = O.z + Math.sin(a) * O.rz * d; Q.setFromEuler(E.set((alea() - .5) * .9, alea() * 6, (alea() - .5) * .9)); X.compose(P.set(x, h(x, z) - .004, z), Q, S.setScalar(.5 + alea() * .8)); herbes.setMatrixAt(i, X); } f.add(herbes);
    /* palmiers de velours, cocos d'or */
    const velours = phy({ color: 0x1d6a3c, roughness: .75, sheen: 1, sheenRoughness: .35, sheenColor: new T.Color(0x9ee8a0), side: T.DoubleSide }), tronc = phy({ color: 0x8a4a28, roughness: .7, sheen: .8, sheenColor: new T.Color(0xffc890) });
    const palme = (long) => { const N = 14, v = [], idx = []; for (let i = 0; i <= N; i++) { const u = i / N, x = u * long, y = Math.sin(u * 2.4) * long * .34 - u * u * long * .3, larg = long * .17 * Math.sin(Math.PI * Math.min(1, u * .92 + .06)) * (i % 2 ? 1 : .62); v.push(x, y - larg * .35, -larg, x, y, 0, x, y - larg * .35, larg); if (i < N) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.setIndex(idx); q.computeVertexNormals(); return q.toNonIndexed(); };
    const palmiers = D.palmiers.map(([x, z, H, a], i) => {
      const y0 = h(x, z), gx = Math.cos(a) * H * .22, gz = Math.sin(a) * H * .22, pts = [[x, y0 - .01, z], [x + gx * .15, y0 + H * .4, z + gz * .15], [x + gx * .55, y0 + H * .75, z + gz * .55], [x + gx, y0 + H, z + gz]];
      const courbe = new T.CatmullRomCurve3(pts.map(V)); for (let k = 0; k < 9; k++) { const u = k / 9, q = courbe.getPoint(u), q2 = courbe.getPoint(u + .11), s = new T.CylinderGeometry(.0105 - u * .004, .0135 - u * .005, q.distanceTo(q2) * 1.08, 9), o = m(s, tronc, 0, 0, 0, f); o.position.copy(q).add(q2).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q2.clone().sub(q).normalize()); }
      const tete = new T.Group(); tete.position.set(x + gx, y0 + H, z + gz); f.add(tete);
      const g1 = palme(.11 + H * .1), g2 = palme(.075 + H * .08);
      for (let k = 0; k < 7; k++) { const o = m(k < 7 ? g1 : g2, velours, 0, 0, 0, tete); o.rotation.y = k * .898 + i; o.rotation.z = (k % 2) * .16; }
      for (let k = 0; k < 4; k++) m(g2, velours, 0, .012, 0, tete).rotation.set(0, k * 1.6 + .4, .6);
      for (let k = 0; k < 3; k++) m(new T.SphereGeometry(.0125, 10, 8), laiton, Math.cos(k * 2.1) * .014, -.008, Math.sin(k * 2.1) * .014, tete);
      tete.userData.vif = true; BI.fondre(tete); return { tete, secousse: 0 };
    });
    /* ---- le pont : tablier d'acajou sur une arche, garde-corps de laiton ---- */
    { const o = D.pont, s = new T.Shape(), N = 40, y = (x) => h(x, o.z); s.moveTo(o.x0, -.015); for (let i = 0; i <= N; i++) { const x = o.x0 + (o.x1 - o.x0) * i / N; s.lineTo(x, y(x) + .002); } s.lineTo(o.x1, -.015); const mx = (o.x0 + o.x1) / 2; s.lineTo(mx + .17, -.015); s.absellipse(mx, -.015, .17, .078, 0, Math.PI, false); s.lineTo(o.x0, -.015);
      const q = new T.ExtrudeGeometry(s, { depth: o.l * 2 - .012, bevelEnabled: true, bevelSize: .005, bevelThickness: .006, bevelSegments: 1, curveSegments: 20 }); q.translate(0, -.004, -o.l + .006); m(q, bois, 0, 0, o.z, f);
      for (let i = 1; i < 26; i++) { const x = o.x0 + (o.x1 - o.x0) * i / 26, pl = m(new T.BoxGeometry(.004, .003, o.l * 2 - .02), vieux, x, y(x) + .002, o.z, f); pl.rotation.z = Math.atan2(y(x + .01) - y(x - .01), .02); }
      for (const k of [-1, 1]) { const z = o.z + k * o.l, A = []; for (let i = 0; i <= 12; i++) { const x = o.x0 + .11 + (o.x1 - o.x0 - .22) * i / 12; A.push([x, h(x, o.z) + .046, z]); m(new T.CylinderGeometry(.0045, .0055, .046, 7), laiton, x, h(x, o.z) + .023, z, f); m(new T.SphereGeometry(.0075, 8, 6), laiton, x, h(x, o.z) + .048, z, f); } tube(A, .0055, laiton, 30);
        const arc = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([mx - Math.cos(a) * .17, -.02 + Math.sin(a) * .08, z + k * .001]); } tube(arc, .007, laiton, 24); } }
    /* ---- le tremplin précieux : émail bleu, chevrons d'or ---- */
    { const o = D.tremplin, s = new T.Shape(), N = 16; s.moveTo(o.x0, -.01); for (let i = 0; i <= N; i++) { const u = i / N; s.lineTo(o.x0 + (o.x1 - o.x0) * u, o.h * u * u + .002); } s.lineTo(o.x1, -.01); const q = new T.ExtrudeGeometry(s, { depth: o.l * 2 - .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 2 }); q.translate(0, -.003, -o.l + .006); m(q, email, 0, 0, o.z, f);
      for (const u of [.3, .55, .8]) for (const k of [-1, 1]) { const x = o.x0 + (o.x1 - o.x0) * u, b = m(new T.BoxGeometry(.012, .004, o.l * 1.05), laiton, x - .012, o.h * u * u + .004, o.z + k * o.l * .42, f); b.rotation.set(0, -k * .5, Math.atan(2 * o.h * u / (o.x1 - o.x0))); }
      for (const k of [-1, 1]) { const A = []; for (let i = 0; i <= 8; i++) { const u = i / 8; A.push([o.x0 + (o.x1 - o.x0) * u, o.h * u * u + .012, o.z + k * o.l]); } tube(A, .008, laiton, 16); m(new T.SphereGeometry(.016, 12, 8), nacre, o.x1, o.h + .016, o.z + k * o.l, f); } }
    /* ---- la tour ---- */
    const Tr = D.tour, brique = (() => { const map = BI.toile(512, 256, (x, w, hh) => { x.fillStyle = '#6a3226'; x.fillRect(0, 0, w, hh); for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { const u = (i + (j % 2) * .5) * w / 20, v = j * hh / 14, k = alea(); x.fillStyle = `rgb(${168 + k * 50},${84 + k * 34},${60 + k * 24})`; x.beginPath(); x.roundRect(u + 1.5, v + 1.5, w / 20 - 3, hh / 14 - 3, 3); x.fill(); } }); map.wrapS = T.RepeatWrapping; return map; })(), muraille = std({ map: brique, roughness: .82 });
    { const x = Tr.x, z = Tr.z, y0 = sol(x, z);
      m(new T.CylinderGeometry(Tr.r * .6, Tr.r * .74, Tr.h, 28, 1, true), muraille, x, y0 + Tr.h / 2 - .01, z, f);
      m(new T.CylinderGeometry(Tr.r * .82, Tr.r * .9, .03, 28), vieux, x, y0 + .006, z, f);
      for (const [yy, ray] of [[.04, .75], [Tr.h * .52, .68], [Tr.h - .02, .63]]) m(new T.TorusGeometry(Tr.r * ray, .008, 6, 40).rotateX(Math.PI / 2), laiton, x, y0 + yy, z, f);
      m(new T.CylinderGeometry(Tr.r * .8, Tr.r * .62, .026, 28), bois, x, y0 + Tr.h + .006, z, f);
      for (let k = 0; k < 14; k++) { const a = k * .449; m(new T.CylinderGeometry(.003, .004, .036, 6), laiton, x + Math.cos(a) * Tr.r * .76, y0 + Tr.h + .036, z + Math.sin(a) * Tr.r * .76, f); }
      m(new T.TorusGeometry(Tr.r * .76, .005, 6, 40).rotateX(Math.PI / 2), laiton, x, y0 + Tr.h + .054, z, f);
      m(new T.CylinderGeometry(Tr.r * .45, Tr.r * .45, .06, 20), muraille, x, y0 + Tr.h + .048, z, f);
      const toit = new T.LatheGeometry([[Tr.r * .64, 0], [Tr.r * .5, .02], [Tr.r * .34, .06], [Tr.r * .16, .13], [.006, .19]].map((q) => new T.Vector2(...q)), 28); m(toit, email, x, y0 + Tr.h + .072, z, f);
      for (let k = 0; k < 8; k++) { const a = k * .785, A = [[.64, 0], [.5, .02], [.34, .06], [.16, .13], [.03, .19]].map(([ray, yy]) => [x + Math.cos(a) * Tr.r * ray, y0 + Tr.h + .072 + yy, z + Math.sin(a) * Tr.r * ray]); tube(A, .0035, laiton, 16, 5); }
      m(new T.TorusGeometry(Tr.r * .645, .006, 6, 32).rotateX(Math.PI / 2), laiton, x, y0 + Tr.h + .073, z, f);
      m(new T.SphereGeometry(.016, 12, 8), laiton, x, y0 + Tr.h + .27, z, f); m(new T.CylinderGeometry(.0025, .0025, .07, 5), laiton, x, y0 + Tr.h + .31, z, f);
      const fa = new T.Shape(); fa.moveTo(0, 0); fa.quadraticCurveTo(.035, .002, .07, -.012); fa.quadraticCurveTo(.035, -.014, 0, -.028); m(new T.ShapeGeometry(fa), std({ color: 0xc02038, side: T.DoubleSide, roughness: .6 }), x, y0 + Tr.h + .345, z, f);
      /* fenêtres allumées et porte */
      const arc = (l, hh) => { const s = new T.Shape(); s.moveTo(-l, 0); s.lineTo(-l, hh - l); s.absarc(0, hh - l, l, Math.PI, 0, true); s.lineTo(l, 0); return s; };
      const surTour = (a, yy, geo, mat, plus = .002) => { const ray = Tr.r * (.74 - .14 * yy / Tr.h) + plus, o = m(geo, mat, x + Math.cos(a) * ray, y0 + yy, z + Math.sin(a) * ray, f); o.rotation.y = Math.PI / 2 - a; return o; };
      const fen = new T.ShapeGeometry(arc(.013, .044)), tour2 = new T.TorusGeometry(.0145, .0032, 5, 10, Math.PI).translate(0, .031, 0);
      for (const [a, yy] of [[1.6, .06], [2.5, .15], [1.05, .19], [.2, .09], [2.9, .245], [1.9, .25], [.65, .275], [-.5, .2], [-2.2, .22]]) { surTour(a, yy, fen, lueur); surTour(a, yy, tour2, laiton, .004); surTour(a, yy, new T.BoxGeometry(.002, .044, .002).translate(0, .022, 0), vieux, .004); surTour(a, yy - .004, new T.BoxGeometry(.036, .006, .012), vieux, .004); }
      for (const a of [.4, 2.2, 4.4]) surTour(a, Tr.h + .03, fen, lueur, -Tr.r * .14);
      surTour(Math.PI, 0, new T.ShapeGeometry(arc(.045, .1)), noir, .004); surTour(Math.PI, 0, new T.TorusGeometry(.05, .009, 6, 16, Math.PI).translate(0, .055, 0), laiton, .006); for (const k of [-1, 1]) surTour(Math.PI, 0, new T.CylinderGeometry(.009, .009, .055, 8).translate(k * .05, .028, 0), laiton, .006);
      /* la spirale : deux rails et des barreaux */
      const pts = BI.voies.tour.pts, i0 = 4, spire = pts.slice(i0, i0 + 71);
      tube(spire.map(([a, b, cc]) => [a, b - .018, cc]), .006, laiton, 220, 6);
      tube(spire.map(([a, b, cc]) => { const dx = a - x, dz = cc - z, d = Math.hypot(dx, dz); return [x + dx / d * (d + .036), b + .006, z + dz / d * (d + .036)]; }), .0045, laiton, 220, 5);
      const barre = new T.CylinderGeometry(.0028, .0028, 1, 5), N = 44, ii = new T.InstancedMesh(barre, vieux, N); for (let k = 0; k < N; k++) { const [a, b, cc] = spire[Math.round(k / (N - 1) * 70)], dx = a - x, dz = cc - z, d = Math.hypot(dx, dz), v = new T.Vector3(dx / d, 0, dz / d), debut = d - Tr.r * .64; Q.setFromUnitVectors(new T.Vector3(0, 1, 0), v); X.compose(P.set(a - v.x * debut / 2 + v.x * .015, b - .019, cc - v.z * debut / 2 + v.z * .015), Q, S.set(1, debut + .04, 1)); ii.setMatrixAt(k, X); } f.add(ii);
      tube(pts.slice(i0 + 70), .007, laiton, 30, 6); }
    /* ---- le canal de verre, sur ses échasses ---- */
    { const pts = BI.voies.canal.pts, courbe = new T.CatmullRomCurve3(pts.map(V));
      const verreM = phy({ color: 0xbfeeff, roughness: .04, transparent: true, opacity: .17, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2.8, emissive: 0x16506a, clearcoat: 1 });
      const tb = m(new T.TubeGeometry(courbe, 130, .045, 12), verreM, 0, 0, 0, f); tb.renderOrder = 4; tb.userData.vif = true;
      const haut = new T.Vector3(0, 1, 0), rail = (dx, dy) => { const A = []; for (let i = 0; i <= 90; i++) { const u = i / 90, q = courbe.getPointAt(u), tg = courbe.getTangentAt(u), cote = new T.Vector3().crossVectors(tg, haut).normalize(); A.push([q.x + cote.x * dx, q.y + dy, q.z + cote.z * dx]); } tube(A, .0048, laiton, 150, 6); };
      rail(-.03, -.035); rail(.03, -.035);
      const anneau = new T.TorusGeometry(.047, .0032, 6, 22); for (let i = 0; i <= 7; i++) { const u = i / 7, q = courbe.getPointAt(u), tg = courbe.getTangentAt(u), a = m(anneau, laiton, q.x, q.y, q.z, f); a.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), tg); const y0 = h(q.x, q.z); if (q.y - .048 > y0 + .02) { const H = q.y - .046 - y0; m(new T.CylinderGeometry(.005, .008, H, 7), vieux, q.x, y0 + H / 2, q.z, f); m(new T.SphereGeometry(.012, 8, 6), laiton, q.x, y0 + .006, q.z, f); } }
      m(new T.LatheGeometry([[.05, 0], [.056, .012], [.07, .03], [.08, .044], [.074, .046], [.06, .03], [.048, .008]].map((q) => new T.Vector2(...q)), 28), laiton, .46, BI.decor.falaise.h - .004, -.57, f);
      m(new T.CircleGeometry(.05, 24).rotateX(-Math.PI / 2), noir, .46, BI.decor.falaise.h + .004, -.57, f); }
    /* ---- le souterrain : deux bouches de grès ---- */
    const bouche = (x, z, a) => { const gr = new T.Group(), y0 = sol(x, z); gr.position.set(x, y0, z); gr.rotation.y = a; f.add(gr);
      for (let k = 0; k <= 8; k++) { const q = Math.PI * k / 8; m(roc(.028 - (k % 2) * .006, 1), gres, Math.cos(q) * .072, Math.sin(q) * .078, -.01, gr).rotation.z = q; m(roc(.026, 1), gres, Math.cos(q) * .07, Math.sin(q) * .07, -.04, gr); }
      const s = new T.Shape(); s.moveTo(-.06, 0); s.absarc(0, 0, .06, Math.PI, 0, true); m(new T.ShapeGeometry(s), noir, 0, .002, -.022, gr); m(new T.CircleGeometry(.05, 20).rotateX(-Math.PI / 2), noir, 0, .004, .02, gr);
      for (const k of [-1, 1]) { m(new T.CylinderGeometry(.003, .003, .03, 5), vieux, k * .095, .015, .01, gr); m(new T.SphereGeometry(.011, 10, 8), lueur, k * .095, .038, .01, gr); m(new T.ConeGeometry(.016, .014, 8), laiton, k * .095, .052, .01, gr); } };
    bouche(-.8, -.385, 0); bouche(1.13, .575, -Math.PI / 2);
    /* les trous, ourlés de laiton */
    const rond = new T.CircleGeometry(.046, 24).rotateX(-Math.PI / 2), anneau = new T.TorusGeometry(.05, .0085, 8, 28).rotateX(Math.PI / 2);
    for (const [x, z, nom] of D.trous) { const y = h(x, z) + .004; m(rond, noir, x, y, z, f); m(anneau, laiton, x, y, z, f); if (nom === 'arrivee') for (let k = 0; k < 10; k++) m(new T.OctahedronGeometry(.009), nacre, x + Math.cos(k * .628) * .078, h(x + Math.cos(k * .628) * .078, z + Math.sin(k * .628) * .078) + .004, z + Math.sin(k * .628) * .078, f); }
    /* bordure de laiton de cette face */
    for (const [a, b] of [[[-1.42, -.72], [1.42, -.72]], [[-1.42, .72], [1.42, .72]], [[-1.42, -.72], [-1.42, .72]], [[1.42, -.72], [1.42, .72]]]) { const q = new T.CylinderGeometry(.011, .011, Math.hypot(b[0] - a[0], b[1] - a[1]), 8).rotateZ(Math.PI / 2), o = m(q, laiton, (a[0] + b[0]) / 2, .034, (a[1] + b[1]) / 2, f); if (a[0] === b[0]) o.rotation.y = Math.PI / 2; for (let k = 0; k <= 1; k += .125) m(new T.CylinderGeometry(.006, .008, .045, 6), vieux, a[0] + (b[0] - a[0]) * k, .016, a[1] + (b[1] - a[1]) * k, f); }
    /* les fanions de velours */
    const drapeaux = D.drapeaux.map(([x, z]) => { const y = h(x, z), gr = new T.Group(); gr.position.set(x, y, z - (x > 1.1 ? .075 : .1)); gr.userData.vif = true; f.add(gr); m(new T.CylinderGeometry(.0042, .0052, .2, 7), laiton, 0, .1, 0, gr); m(new T.SphereGeometry(.009, 8, 6), laiton, 0, .205, 0, gr); const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.05, -.004, .1, -.03); s.quadraticCurveTo(.05, -.034, 0, -.064); return m(new T.ShapeGeometry(s, 8), std({ color: 0xb01c28, side: T.DoubleSide, roughness: .75 }), 0, .195, 0, gr); });
    /* le triangle, cordon d'or posé sur le sable */
    const triangle = new T.Group(); triangle.userData.vif = true; f.add(triangle); const tri = D.triangle;
    for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3], A = []; for (let k = 0; k <= 12; k++) { const x = a[0] + (b[0] - a[0]) * k / 12, z = a[1] + (b[1] - a[1]) * k / 12; A.push([x, h(x, z) + .004, z]); } tube(A, .0055, laiton, 24, 6, triangle); m(new T.SphereGeometry(.012, 10, 8), nacre, a[0], h(...a) + .008, a[1], triangle); }
    /* ---- la petite dune qui n'en est pas une ---- */
    const tortue = (() => {
      const o = D.tortue, gr = new T.Group(); gr.position.set(o.x, h(o.x, o.z), o.z); gr.userData.vif = true; f.add(gr);
      const carapace = new T.SphereGeometry(o.r, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), cm = phy({ color: 0xb0685a, roughness: .95, sheen: .35, sheenColor: new T.Color(0xffd090), envMapIntensity: .3 }), cc = m(carapace, cm, 0, -.006, 0, gr); cc.scale.y = .52;
      const ecailles = new T.Group(); gr.add(ecailles); for (let k = 0; k < 7; k++) { const a = k * 1.047, d = k ? o.r * .58 : 0; m(new T.TorusGeometry(o.r * .22, .003, 5, 6).rotateX(Math.PI / 2), laiton, Math.cos(a) * d, k ? o.r * .41 : o.r * .52, Math.sin(a) * d, ecailles).rotation.set(k ? Math.sin(a) * .55 : 0, 0, k ? -Math.cos(a) * .55 : 0); }
      const peau = phy({ color: 0x5a9a62, roughness: .7, sheen: 1, sheenColor: new T.Color(0xc0f0b0) }), tete = new T.Group(); gr.add(tete); m(new T.SphereGeometry(.03, 16, 12), peau, 0, 0, 0, tete).scale.set(1.15, .95, 1); m(new T.CylinderGeometry(.016, .02, .04, 10).rotateZ(Math.PI / 2), peau, -.028, -.008, 0, tete);
      const yeux = [-1, 1].map((k) => { const y = new T.Group(); y.position.set(.022, .016, k * .016); tete.add(y); m(new T.SphereGeometry(.0085, 10, 8), std({ color: 0xffffff, roughness: .2 }), 0, 0, 0, y); m(new T.SphereGeometry(.0045, 8, 6), noir, .006, 0, 0, y); return y; });
      const bouchette = m(new T.SphereGeometry(.007, 8, 6), noir, .033, -.012, 0, tete);
      const pattes = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => { const q = m(new T.SphereGeometry(.018, 10, 8), peau, a * o.r * .6, .004, b * o.r * .72, gr); q.scale.set(1.2, .7, 1); return q; });
      const sable0 = new T.Color(0xb0685a), vert = new T.Color(0x22603e);
      const etat = { k: 0, t: 9, eveillee: false };
      etat.poser = (k, baille = 0) => { cm.color.copy(sable0).lerp(vert, k); cc.position.y = -.006 + k * .024; cc.scale.y = .52 + k * .3; ecailles.visible = true; ecailles.position.y = cc.position.y + k * .018 - .003; ecailles.scale.set(1, .62 + k * .38, 1); tete.visible = k > .05; tete.position.set(o.r * (.5 + k * .68), .02 + k * .022 + baille * .012, 0); tete.rotation.z = baille * .55; bouchette.scale.setScalar(.01 + baille * 1.6); for (const y of yeux) y.scale.y = baille > .3 ? .15 : k; pattes.forEach((q) => { q.visible = k > .3; q.position.y = .002 + k * .006; }); };
      etat.poser(0); return etat;
    })();
    BI.fondre(f);

    /* le sillage */
    let sale = false;
    const creuser = (x0, z0, x1, z1, ray) => { const U = (x) => (x / 2.95 + .5) * 590, W = (z) => (z / 1.55 + .5) * 310; tx.lineCap = 'round'; tx.globalCompositeOperation = 'lighter'; tx.strokeStyle = 'rgb(78,0,0)'; tx.lineWidth = ray * 210; tx.beginPath(); tx.moveTo(U(x0), W(z0)); tx.lineTo(U(x1), W(z1)); tx.stroke(); tx.strokeStyle = 'rgb(0,80,0)'; tx.lineWidth = 1.4; tx.beginPath(); tx.moveTo(U(x0), W(z0) + ray * 125); tx.lineTo(U(x1), W(z1) + ray * 125); tx.stroke(); tx.globalCompositeOperation = 'source-over'; sale = true; };
    const lisser = () => { tx.fillStyle = '#000'; tx.fillRect(0, 0, 590, 310); sale = true; };
    const envoyer = () => { if (sale) { traceT.needsUpdate = true; sale = false; } };
    const chemins = {}; for (const [nom, v] of Object.entries(BI.voies)) chemins[nom] = new T.CatmullRomCurve3(v.pts.map(V), false, 'centripetal');
    return { drapeaux, triangle, tri, chemins, tortue, palmiers, eau, temps, creuser, lisser, envoyer };
  };
})(typeof window !== 'undefined' ? window : globalThis);
