/* pi-rendu.js : le velours et la laine (coques de poils courtes, un seul appel par peluche), la machine, la pince. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  const N = 8, COUCHES = 5;

  /* ── coudre les formes en une seule peau ── */
  function coudre(T, def, O, couches, fin) {
    const pos = [], nor = [], col = [], att = [], cli = [], poi = [], idx = [], ras = [], base = [], C = new T.Color();
    const c1 = new T.Vector3(), c3 = new T.Vector3(), traits = [];
    for (const a of def.parts) if (a.tete && a.poil === 0) { if (a.f === 'e') traits.push([new T.Vector3(...a.p), Math.max(a.s[0], a.s[1])]); else if (a.f === 'c' && !a.nu) traits.push([new T.Vector3(...a.a).add(new T.Vector3(...a.b)).multiplyScalar(.5), Math.max(.008, a.ra * 2)]); else if (a.f === 'tor') traits.push([new T.Vector3(...a.p), a.R]); }
    const seg = (r) => { const s = r > .055 ? [11, 8] : r > .022 ? [7, 5] : [5, 4]; return fin ? [Math.round(s[0] * 1.35), Math.round(s[1] * 1.35)] : s; };   /* de près, les rondeurs sont rondes */
    function ajouter(g, M, part) {
      const uni = typeof part.c === 'function'; if (uni) { const h = g.toNonIndexed(); g.dispose(); g = h; h.setIndex([...Array(h.attributes.position.count).keys()]); }   /* des pièces de tissu aux bords nets */
      const p = g.attributes.position, n = g.attributes.normal, d = pos.length / 3, nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), w = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M); w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        pos.push(v.x - O[0], v.y - O[1], v.z - O[2]); nor.push(w.x, w.y, w.z);
        if (uni) { const a0 = i - i % 3; c3.set(0, 0, 0); for (let k = 0; k < 3; k++) c3.add(c1.fromBufferAttribute(p, a0 + k).applyMatrix4(M)); c3.divideScalar(3); }
        C.setHex(uni ? part.c(c3.x, c3.y, c3.z) : part.c); col.push(C.r, C.g, C.b);
        let poil = part.poil === undefined ? .0085 : part.poil;
        /* le poil est rasé autour des regards et des sourires : ils restent lisibles de près */
        if (poil) for (const [q, R] of traits) { const d = v.distanceTo(q); if (d < R * 2.1) poil *= Math.max(.12, Math.min(1, (d - R) / R)); }
        att.push(poil, part.brille || 0, part.lueur || 0, part.tete ? 1 : 0);
        cli.push(part.oeil !== undefined ? part.oeil - O[1] : 0, part.oeil !== undefined ? 1 : 0);
        /* trois boules les plus proches pour suivre la chair */
        const q = def.pts.map((k, j) => [1 / Math.pow(Math.max(.004, Math.hypot(v.x - k[0], v.y - k[1], v.z - k[2]) - k[3] * .6), 3), j]).sort((a, b) => b[0] - a[0]).slice(0, 3);
        while (q.length < 3) q.push([0, 0]);
        const s = q[0][0] + q[1][0] + q[2][0]; base.push(q[0][1], q[1][1], q[2][1]); poi.push(q[0][0] / s, q[1][0] / s, q[2][0] / s);
      }
      const ix = g.index, ou = part.poil === 0 ? ras : idx; for (let i = 0; i < ix.count; i++) ou.push(d + ix.getX(i));
      g.dispose();
    }
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = (a) => new T.Vector3(...a), Y = new T.Vector3(0, 1, 0), un = V([1, 1, 1]);
    for (const a of def.parts) {
      if (a.f === 'e') {
        const gr = Math.max(...a.s), s = a.fin ? [30, 22] : typeof a.c === 'function' ? [20, 14] : seg(gr);
        M.compose(V(a.p), Q.setFromEuler(new T.Euler(a.rx || 0, a.ry || 0, a.rz || 0)), V(a.s)); ajouter(new T.SphereGeometry(1, s[0], s[1]), M, a);
      } else if (a.f === 'c') {
        const A = V(a.a), B = V(a.b), D = B.clone().sub(A), l = D.length(), s = a.nu ? [4, 3] : seg(Math.max(a.ra, a.rb)), ns = typeof a.c === 'function' ? 6 : 1;
        Q.setFromUnitVectors(Y, D.normalize());
        M.compose(A.clone().add(B).multiplyScalar(.5), Q, un); ajouter(new T.CylinderGeometry(a.rb, a.ra, l, s[0], ns, true), M, a);
        if (!a.nu) for (const [P, ray] of [[A, a.ra], [B, a.rb]]) { M.compose(P, Q, V([ray, ray, ray])); ajouter(new T.SphereGeometry(1, s[0], s[1] - (s[1] % 2)), M, a); }
      } else { M.compose(V(a.p), Q.setFromEuler(new T.Euler(a.rx || 0, a.ry || 0, 0)), un); ajouter(new T.TorusGeometry(a.R, a.r, 4, 12), M, a); }
    }
    const g = new T.InstancedBufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(col, 3)); g.setAttribute('aAtt', f(att, 4)); g.setAttribute('aCli', f(cli, 2));
    g.setAttribute('aOs', f(base, 3)); g.setAttribute('aPoids', f(poi, 3)); g.setIndex(idx); g.instanceCount = couches;
    g.boundingSphere = new T.Sphere(new T.Vector3(), .35);
    const lisse = new T.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) lisse.setAttribute(n, a); lisse.setIndex(ras); lisse.boundingSphere = g.boundingSphere;
    g.userData.lisse = lisse;
    const tout = new T.InstancedBufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) tout.setAttribute(n, a); tout.setIndex(idx.concat(ras)); tout.instanceCount = 2; tout.boundingSphere = g.boundingSphere; g.userData.tout = tout; return g;
  }

  /* de près (la gagnée seule) : des brins en bruit continu, aux bords fondus par la couverture du lissage, qui s'affinent
     vers la pointe ; au loin, le grain au seuil, moins coûteux */
  const DUR = `float grain=piH(floor(vRepos*300.));
if(vCouche>0.){ if(vAtt.x<.0005) discard; if(grain<vCouche*.84) discard; }
if(vAtt.x>.0005) diffuseColor.rgb*=.72+.46*vCouche+(piH(floor(vRepos*110.))-.5)*.16+(grain-.5)*.1;`;
  const FONDU = `float grain=piV(vRepos*340.);
if(vCouche>0.){ if(vAtt.x<.0005) discard;
 float seuil=mix(.2,.74,vCouche), flou=max(fwidth(grain)*.75,.035);
 float a=smoothstep(seuil-flou,seuil+flou,grain)*(1.-.55*vCouche*vCouche);
 if(a<.04) discard; diffuseColor.a=a; }
if(vAtt.x>.0005) diffuseColor.rgb*=.56+.62*vCouche+(piV(vRepos*110.)-.5)*.2+(grain-.5)*.12;`;
  function velours(T, u, fin) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = `attribute vec4 aAtt; attribute vec2 aCli; attribute vec3 aOs, aPoids;
uniform vec3 uD[${N}], uCou, uVn; uniform mat3 uTete; uniform float uCli, uV0, uNc;
varying vec3 vRepos; varying vec3 vAtt; varying float vCouche;
` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
if(aAtt.w>.5) objectNormal=uTete*objectNormal;`).replace('#include <begin_vertex>', `vec3 transformed=position;
vRepos=position; vAtt=aAtt.xyz;
vCouche=float(gl_InstanceID)/uNc;
if(aCli.y>.5) transformed.y=mix(transformed.y,aCli.x,uCli*.88);
transformed+=normal*aAtt.x*vCouche;
transformed.y-=aAtt.x*vCouche*vCouche*.45;
if(aAtt.w>.5) transformed=uCou+uTete*(transformed-uCou);
transformed+=uD[int(aOs.x)]*aPoids.x+uD[int(aOs.y)]*aPoids.y+uD[int(aOs.z)]*aPoids.z;
{ float d=dot(transformed,uVn)-uV0; if(d>0.){ transformed-=uVn*d; } }   /* écrasée contre la vitre */`);
      s.fragmentShader = `varying vec3 vRepos; varying vec3 vAtt; varying float vCouche;
float piH(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float piV(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(piH(i),piH(i+vec3(1,0,0)),f.x),mix(piH(i+vec3(0,1,0)),piH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(piH(i+vec3(0,0,1)),piH(i+vec3(1,0,1)),f.x),mix(piH(i+vec3(0,1,1)),piH(i+vec3(1,1,1)),f.x),f.y),f.z); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
${fin ? FONDU : DUR}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness,.1,vAtt.y);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.82,.62)*max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)*1.25,max(-vAtt.z,0.)*vCouche*vCouche*.52);   /* la pointe plus claire du duvet */`)
        .replace('#include <opaque_fragment>', `float bord=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.5);
outgoingLight+=(diffuseColor.rgb*vec3(1.,.86,.7)*.75+vec3(.05,.04,.06))*bord*(1.-vAtt.y);
outgoingLight+=diffuseColor.rgb*(max(vAtt.z,0.)+.07);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'pi-velours' + (fin ? '-fin' : '');
    /* la couverture : la couleur se pose, la transparence de la toile reste pleine */
    if (fin) Object.assign(m, { alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor });
    return m;
  }

  /* ── une peluche cousue, prête à suivre sa physique ── */
  PI.peluche = function (T, def, couches = COUCHES, fin = false) {
    let mt = 0; const O = [0, 0, 0]; for (const p of def.pts) { const m = p[3] ** 3; mt += m; for (let i = 0; i < 3; i++) O[i] += p[i] * m / mt - O[i] * m / mt; }
    const u = { uD: { value: Array.from({ length: N }, () => new T.Vector3()) }, uTete: { value: new T.Matrix3() }, uCou: { value: new T.Vector3(def.cou[0] - O[0], def.cou[1] - O[1], def.cou[2] - O[2]) }, uCli: { value: 0 }, uNc: { value: couches - 1 }, uVn: { value: new T.Vector3(0, 0, 1) }, uV0: { value: 9 } };
    const g = coudre(T, def, O, couches, fin), m = new T.Mesh(g, velours(T, u, fin)); m.frustumCulled = false; m.userData.O = O;
    const nu = new T.Mesh(g.userData.lisse, m.material); nu.frustumCulled = false; m.add(nu);      /* yeux, fils : dessinés une seule fois */
    /* les paliers : devant, des coques et un seul dessin des perles ; derrière, deux coques et un seul appel */
    m.userData.niveau = (n) => { if (def.couches && n > 2) n += def.couches - 1; const loin = n <= 2; m.geometry = loin ? g.userData.tout : g; nu.visible = !loin; g.instanceCount = n; u.uNc.value = Math.max(1, n - 1); };
    m.userData.liberer = () => { g.userData.tout.dispose(); g.userData.lisse.dispose(); g.dispose(); m.material.dispose(); };
    const E = new T.Euler(), M4 = new T.Matrix4(), Qp = new T.Quaternion();
    m.userData.suivre = (P, vitre) => {
      u.uCli.value = P.cli; u.uTete.value.setFromMatrix4(M4.makeRotationFromEuler(E.set(-P.tete[1], P.tete[0], 0, 'YXZ')));
      m.position.set(...P.c); m.quaternion.set(...P.q);
      if (P.forme) { const a = -(P.penche || 0) / 2, w = 1 / Math.sqrt(P.forme); m.quaternion.premultiply(Qp.set(0, 0, Math.sin(a), Math.cos(a))); m.scale.set(w, P.forme, w); m.position.y += (P.forme - 1) * .085; m.position.x += (P.penche || 0) * .03; }
      const inv = [-P.q[0], -P.q[1], -P.q[2], P.q[3]];
      u.uVn.value.set(...PI.qr(inv, 0, 0, 1)); u.uV0.value = (vitre === undefined ? 9 : vitre) - P.c[2];
      P.pts.forEach((p, i) => { const g = PI.qr(P.q, ...p.rest); u.uD.value[i].set(...PI.qr(inv, p.x - P.c[0] - g[0], p.y - P.c[1] - g[1], p.z - P.c[2] - g[2])); });
    };
    m.userData.poser = (tx = 0, ty = 0, cli = 0, D) => { u.uV0.value = 9; u.uCli.value = cli; u.uTete.value.setFromMatrix4(M4.makeRotationFromEuler(E.set(-ty, tx, 0, 'YXZ'))); u.uD.value.forEach((v, i) => { const d = D && D[i]; if (d) v.set(...d); else v.set(0, 0, 0); }); };
    return m;
  };

  const toile = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); return c; };

  /* ── la machine de fête foraine ── */
  /* les pièces immobiles d'une même matière ne font qu'un seul dessin */
  function fondre(T, groupe) {
    const par = new Map(); groupe.updateMatrixWorld(true); const inv = groupe.matrixWorld.clone().invert();
    const L = []; groupe.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) L.push(m); });
    for (const m of L) { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); if (!par.has(m.material)) par.set(m.material, []); par.get(m.material).push(g); m.parent.remove(m); m.geometry.dispose(); }
    for (const [mat, gs] of par) {
      const G = new T.BufferGeometry();
      for (const [nom, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const t = new Float32Array(gs.reduce((s, g) => s + g.attributes.position.count * n, 0)); let o = 0; for (const g of gs) { if (g.attributes[nom]) t.set(g.attributes[nom].array, o); o += g.attributes.position.count * n; } G.setAttribute(nom, new T.BufferAttribute(t, n)); }
      gs.forEach((g) => g.dispose()); const m = new T.Mesh(G, mat); if (mat.transparent) m.renderOrder = 5; groupe.add(m);
    }
  }
  PI.machine = function (J, T, meuble = true) {
    const F = PI.FOSSE, G = J.objet, V = (a) => new T.Vector3(...a);
    const fixe = new T.Group(); G.add(fixe);
    const cacher = (m) => { m.userData.jx = 1; return JX.cachable(m); };
    const std = (o) => cacher(new T.MeshStandardMaterial(o));
    const tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
    let graine = 3; const h = () => (graine = graine * 16807 % 2147483647) / 2147483647;
    const etoile = (x, a, b, R, n = 8) => { x.beginPath(); for (let j = 0; j < n * 2; j++) { const q = j * Math.PI / n - Math.PI / 2, d = j % 2 ? R * .34 : R; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.fill(); };
    const rosace = (x, a, b, R) => { x.save(); x.translate(a, b); x.fillStyle = '#f0c76a'; for (let i = 0; i < 10; i++) { x.rotate(Math.PI / 5); x.beginPath(); x.ellipse(0, -R * .62, R * .17, R * .4, 0, 0, 7); x.fill(); } x.fillStyle = '#8e1220'; x.beginPath(); x.arc(0, 0, R * .36, 0, 7); x.fill(); x.fillStyle = '#ffe6a8'; etoile(x, 0, 0, R * .3); x.restore(); };
    /* laque rouge à filets d'or : rinceaux, rosaces, étoiles */
    const laque = toile(1024, 512, (x, l, H) => {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b3151f'); g.addColorStop(.5, '#8c0d1a'); g.addColorStop(1, '#5c0712'); x.fillStyle = g; x.fillRect(0, 0, l, H);
      x.strokeStyle = '#f0c76a'; x.lineWidth = 9; x.strokeRect(18, 18, l - 36, H - 36); x.lineWidth = 3; x.strokeRect(36, 36, l - 72, H - 72);
      x.lineWidth = 4; for (let i = 0; i < 9; i++) { const a = 80 + i * 108; x.beginPath(); x.moveTo(a - 54, 74); x.bezierCurveTo(a - 20, 40, a + 20, 108, a + 54, 74); x.stroke(); x.fillStyle = '#f0c76a'; etoile(x, a, 74, 9); }
      for (const a of [86, l - 86]) for (const b of [150, H - 90]) rosace(x, a, b, 42);
      x.fillStyle = '#f0c76a'; for (let i = 0; i < 40; i++) etoile(x, 60 + h() * (l - 120), 110 + h() * (H - 170), 3 + h() * 7, 4); });
    const rouge = std({ map: tex(laque), roughness: .16, metalness: .12, envMapIntensity: 1.5, emissive: 0x16040a });
    const or = std({ color: 0xf0bd58, roughness: .24, metalness: .95, emissive: 0x4a2c05 }), creme = std({ color: 0xf4e4c4, roughness: .35, emissive: 0x2a2010 }), email = std({ color: 0xc01828, roughness: .14, metalness: .2, emissive: 0x2a0408 });
    const velours = std({ color: 0x8a1230, roughness: .95, emissive: 0x2a0610, side: T.DoubleSide }), noir = std({ color: 0x07050c, roughness: 1 });
    const mettre = (geo, mat, p, parent = fixe, e) => { const m = new T.Mesh(geo, mat); m.position.set(...p); if (e) m.rotation.set(...e); parent.add(m); return m; };
    const boite = (l, ha, d, mat, p, par) => mettre(new T.BoxGeometry(l, ha, d), mat, p, par);
    const boule = (r, mat, p, par, a = 12, b = 9) => mettre(new T.SphereGeometry(r, a, b), mat, p, par);
    const barre = (a, b, ray, mat, par = fixe, n = 8) => { const A = V(a), D = V(b).sub(A), m = new T.Mesh(new T.CylinderGeometry(ray, ray, D.length(), n), mat); m.position.copy(A).addScaledVector(D, .5); m.quaternion.setFromUnitVectors(V([0, 1, 0]), D.normalize()); par.add(m); return m; };
    /* le tapis de velours étoilé, ses deux gradins, la trappe */
    const nuit = toile(512, 512, (x) => { x.fillStyle = '#1d2c68'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${h() < .5 ? '255,255,255' : '0,0,0'},.04)`; x.fillRect(h() * 512, h() * 512, 2, 2); } x.fillStyle = '#e8bd62'; for (let i = 0; i < 34; i++) { x.globalAlpha = .45 + h() * .55; etoile(x, h() * 512, h() * 512, 4 + h() * 12, 4); } });
    const sol = std({ map: tex(nuit), roughness: .95, emissive: 0x080d24 });
    const dalle = (x0, x1, z0, z1, y) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + (x0 + x1) / 2, p.getZ(i) + (z0 + z1) / 2); mettre(g, sol, [(x0 + x1) / 2, y, (z0 + z1) / 2]); };
    const t = F.trou; dalle(-F.x - .02, F.x + .02, -F.z - .02, t.z, F.sol); dalle(-F.x - .02, t.x, t.z, F.z + .02, F.sol);
    boite(F.x - t.x, .01, F.z - t.z, noir, [(t.x + F.x) / 2, F.sol - .2, (t.z + F.z) / 2]);
    let avant = -F.z - .02; for (const [zm, hm] of [...F.marches].reverse()) { dalle(-F.x - .02, F.x + .02, avant, zm, F.sol + hm); avant = zm; }
    for (const [i, [zm, hm]] of F.marches.entries()) { const bas = i ? F.marches[i - 1][1] : 0; mettre(new T.PlaneGeometry(2 * F.x, hm - bas), velours, [0, F.sol + (hm + bas) / 2, zm]); barre([-F.x, F.sol + hm, zm], [F.x, F.sol + hm, zm], .009, or); for (let k = 0; k <= 12; k++) mettre(new T.CircleGeometry(.026, 8, Math.PI, Math.PI), or, [-F.x + k * F.x / 6, F.sol + hm - .006, zm + .004]); }
    const verre = cacher(new T.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .18, roughness: .05, depthWrite: false }));
    const lw = F.x - t.x, ld = F.z - t.z;
    boite(.008, t.mur, ld, verre, [t.x, F.sol + t.mur / 2, t.z + ld / 2]); boite(lw, t.mur, .008, verre, [t.x + lw / 2, F.sol + t.mur / 2, t.z]);
    barre([t.x, F.sol + t.mur, t.z], [t.x, F.sol + t.mur, F.z], .012, or); barre([t.x, F.sol + t.mur, t.z], [F.x, F.sol + t.mur, t.z], .012, or); boule(.022, or, [t.x, F.sol + t.mur, t.z]);
    const H = F.haut + .04, X = F.x + .035, Z = F.z + .035, R2 = {};
    const ampoules = [];
    /* le petit théâtre : rideaux retroussés, lambrequin à franges, embrasses */
    const pli = (cote) => { const g = new T.PlaneGeometry(1, 1, 18, 14), p = g.attributes.position, hh = H - F.sol; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, serre = 1 - .7 * Math.exp(-Math.pow((v - .42) / .2, 2)); const large = .2 * serre + .06 * (1 - v); p.setXYZ(i, cote * (F.x - u * large), F.sol + v * hh, -F.z + .045 + Math.sin(u * 22) * .018 * (.4 + serre)); } g.computeVertexNormals(); return g; };
    if (meuble) {
      for (const s of [-1, 1]) { mettre(pli(s), velours, [0, 0, 0]); mettre(new T.TorusGeometry(.04, .009, 6, 16), or, [s * (F.x - .035), F.sol + (H - F.sol) * .42, -F.z + .075]); boule(.018, or, [s * (F.x - .07), F.sol + (H - F.sol) * .4, -F.z + .09]); }
      for (let i = 0; i < 7; i++) { const a = -F.x + (i + .5) * F.x * 2 / 7; const f = mettre(new T.CircleGeometry(.082, 16, Math.PI, Math.PI), velours, [a, H - .045, -F.z + .09]); f.scale.y = 1.15; mettre(new T.TorusGeometry(.082, .006, 5, 16, Math.PI), or, [a, H - .045, -F.z + .092], fixe, [0, 0, Math.PI]).scale.y = 1.15; boule(.012, or, [a, H - .145, -F.z + .095], fixe, 8, 6); }
      /* le soleil peint */
      const ciel = toile(512, 512, (x) => { x.fillStyle = '#141d4c'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#e8bd62'; for (let i = 0; i < 70; i++) { x.globalAlpha = .35 + h() * .6; etoile(x, h() * 512, h() * 512, 2 + h() * 7, 4); } x.globalAlpha = 1;
        const g = x.createRadialGradient(256, 250, 10, 256, 250, 300); g.addColorStop(0, 'rgba(255,190,100,.85)'); g.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
        x.strokeStyle = 'rgba(240,199,106,.4)'; x.lineWidth = 11; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; x.beginPath(); x.moveTo(256 + Math.cos(a) * 70, 250 + Math.sin(a) * 70); x.lineTo(256 + Math.cos(a) * (i % 2 ? 300 : 210), 250 + Math.sin(a) * (i % 2 ? 300 : 210)); x.stroke(); }
        rosace(x, 256, 250, 74);
        x.fillStyle = '#0d1438'; x.beginPath(); x.moveTo(0, 430); for (let i = 0; i <= 8; i++) x.quadraticCurveTo(i * 64 - 32, 360 + (i % 2) * 40, i * 64, 420); x.lineTo(512, 512); x.lineTo(0, 512); x.fill(); });
      mettre(new T.PlaneGeometry(2 * X, H - F.sol), std({ map: tex(ciel), roughness: .8, emissive: 0x2a1c18 }), [0, (H + F.sol) / 2, -Z]);
      /* le coffre laqué */
      const yb = F.sol - .8, hb = F.sol - yb;
      boite(2 * X + .05, hb, .04, rouge, [0, yb + hb / 2 - .005, Z + .01]); boite(.04, hb, 2 * Z, rouge, [-X, yb + hb / 2, 0]); boite(.04, hb, 2 * Z, rouge, [X, yb + hb / 2, 0]);
      boite(2 * X + .11, .034, .075, or, [0, F.sol - .012, Z + .022]); boite(2 * X + .08, .012, .06, creme, [0, F.sol - .035, Z + .02]); boite(2 * X + .09, .05, 2 * Z + .09, or, [0, yb, 0]);
      for (let i = 0; i <= 26; i++) boule(.012, or, [-X + i * X / 13, F.sol - .012, Z + .064], fixe, 7, 5);
      for (const sx of [-1, 1]) { boite(.075, .04, 2 * Z, or, [sx * X, F.sol - .012, 0]);
        /* colonnes torses, chapiteaux, boules */
        for (const sz of [1, -1]) { barre([sx * X, F.sol - .02, sz * Z], [sx * X, H, sz * Z], .021, email); for (const dec of [0, Math.PI]) { const c = new T.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => V([sx * X + Math.cos(i * .8 + dec) * .022, F.sol + i / 32 * (H - F.sol), sz * Z + Math.sin(i * .8 + dec) * .022]))); mettre(new T.TubeGeometry(c, 48, .0065, 4), or, [0, 0, 0]); }
          for (const y of [F.sol + .01, H - .02]) { boule(.036, or, [sx * X, y, sz * Z]); mettre(new T.TorusGeometry(.03, .008, 5, 14), or, [sx * X, y + (y > 0 ? -.035 : .035), sz * Z], fixe, [Math.PI / 2, 0, 0]); } } }
      /* la porte du bac, la fente à boutons */
      const porte = [.36, F.sol - .2];
      boite(.28, .24, .012, noir, [porte[0], porte[1], Z + .032]); for (const [l, ha, dx, dy] of [[.32, .022, 0, .13], [.32, .022, 0, -.13], [.022, .27, -.15, 0], [.022, .27, .15, 0]]) boite(l, ha, .03, or, [porte[0] + dx, porte[1] + dy, Z + .04]);
      mettre(new T.CylinderGeometry(.075, .075, .025, 24), or, [-.36, F.sol - .19, Z + .04], fixe, [Math.PI / 2, 0, 0]); boite(.012, .07, .01, noir, [-.36, F.sol - .19, Z + .056]);
      for (const x of [-.08, .1]) { mettre(new T.TorusGeometry(.055, .007, 6, 24), or, [x, F.sol - .2, Z + .033]); mettre(new T.CircleGeometry(.05, 20), creme, [x, F.sol - .2, Z + .034]); for (let i = 0; i < 4; i++) boule(.008, noir, [x + (i % 2 ? .014 : -.014), F.sol - .2 + (i < 2 ? .014 : -.014), Z + .036], fixe, 6, 4); }
      /* le chapiteau rayé, ses festons, son fronton au soleil */
      boite(2 * X + .1, .1, 2 * Z + .1, rouge, [0, H + .05, 0]); boite(2 * X + .15, .025, 2 * Z + .15, or, [0, H + .005, 0]); boite(2 * X + .15, .025, 2 * Z + .15, or, [0, H + .11, 0]);
      const raies = toile(256, 8, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f3dfb6' : '#a81824'; x.fillRect(i * 16, 0, 16, 8); } });
      const dome = mettre(new T.CylinderGeometry(.16, 1, .2, 32, 1, true), std({ map: tex(raies), roughness: .3, side: T.DoubleSide, emissive: 0x180806 }), [0, H + .22, 0]); dome.scale.set(X + .02, 1, Z + .02);
      boule(.06, or, [0, H + .36, 0]); mettre(new T.ConeGeometry(.022, .09, 10), or, [0, H + .45, 0]);
      for (let i = 0; i < 13; i++) { const a = -X + i * (2 * X / 12); mettre(new T.CircleGeometry(.05, 12, Math.PI, Math.PI), i % 2 ? creme : email, [a, H - .002, Z + .074]); boule(.011, or, [a, H - .058, Z + .074], fixe, 7, 5); }
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; barre([0, H + .07, Z + .07], [Math.cos(a) * (i % 2 ? .075 : .115), H + .07 + Math.sin(a) * (i % 2 ? .075 : .115), Z + .07], .007, or, fixe, 5); } boule(.04, email, [0, H + .07, Z + .075]);
      for (let i = 0; i <= 14; i++) if (i !== 7) ampoules.push([-X + i * (2 * X / 14), H + .058, Z + .068]);
      for (const sx of [-1, 1]) for (let i = 1; i < 10; i++) ampoules.push([sx * (X + .045), F.sol + i * (H - F.sol) / 10, Z + .01]);
      R2.porte = [porte[0], porte[1] - .04, Z - .015];
    }
    if (!meuble) R2.porte = [.36, -.99, .53];      /* la trappe peinte */
    /* le rail de laiton et ses consoles */
    for (const z of [-F.z * .62, F.z * .62]) { barre([-X, H - .03, z], [X, H - .03, z], .016, or, fixe, 10); barre([-X, H - .008, z], [X, H - .008, z], .006, creme); for (const sx of [-1, 1]) { boite(.04, .06, .05, or, [sx * (X - .02), H - .025, z]); boule(.018, email, [sx * (X - .045), H - .055, z]); } for (let i = -4; i <= 4; i++) boule(.009, or, [i * X / 5, H - .047, z], fixe, 6, 4); }
    fondre(T, fixe);
    /* ampoules qui se répondent */
    const amp = new T.InstancedMesh(new T.SphereGeometry(.017, 6, 4), new T.MeshBasicMaterial({ toneMapped: false }), Math.max(1, ampoules.length));
    const halo = toile(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,150,.8)'); g.addColorStop(.25, 'rgba(255,170,70,.25)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(ampoules.flatMap((a) => [a[0], a[1], a[2] + .012]), 3));
    const halos = new T.Points(hg, new T.PointsMaterial({ map: tex(halo), size: .14, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); halos.visible = ampoules.length > 0; G.add(amp, halos);
    const M4 = new T.Matrix4(); ampoules.forEach((a, i) => amp.setMatrixAt(i, M4.makeTranslation(...a))); amp.count = ampoules.length;
    const chaud = new T.Color(0xfff2c0), doux = new T.Color(0xd8862a);
    R2.clignoter = (k, fete) => { ampoules.forEach((a, i) => amp.setColorAt(i, (fete ? (i + k) % 2 : (i + k) % 5) ? chaud : doux)); if (amp.instanceColor) amp.instanceColor.needsUpdate = true; };
    R2.clignoter(0);
    /* la vitre : la pièce s'y reflète (fenêtres en ogive, bougies), deux traits en biais */
    const refl = toile(512, 512, (x) => {
      for (const [a, l, o] of [[60, 60, .1], [150, 16, .08], [390, 40, .05]]) { x.fillStyle = `rgba(210,230,255,${o})`; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + l, 0); x.lineTo(a + l - 180, 512); x.lineTo(a - 180, 512); x.fill(); }
      for (const a of [22, 418]) { x.save(); x.beginPath(); x.moveTo(a, 300); x.lineTo(a, 130); x.quadraticCurveTo(a, 70, a + 36, 40); x.quadraticCurveTo(a + 72, 70, a + 72, 130); x.lineTo(a + 72, 300); x.closePath(); x.fillStyle = 'rgba(110,150,255,.09)'; x.fill(); x.strokeStyle = 'rgba(160,190,255,.14)'; x.lineWidth = 4; x.stroke(); x.beginPath(); x.moveTo(a + 36, 40); x.lineTo(a + 36, 300); x.moveTo(a, 170); x.lineTo(a + 72, 170); x.stroke(); x.restore(); }
      for (const [a, b, R] of [[40, 360, 16], [70, 392, 9], [470, 350, 13], [440, 400, 20], [390, 26, 8], [120, 20, 7]]) { const g = x.createRadialGradient(a, b, 0, a, b, R); g.addColorStop(0, 'rgba(255,205,130,.4)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(a - R, b - R, 2 * R, 2 * R); } });
    const vitre = new T.Mesh(new T.PlaneGeometry(2 * F.x, H - F.sol - .02), new T.MeshBasicMaterial({ map: tex(refl), transparent: true, depthWrite: false })); vitre.position.set(0, (H + F.sol) / 2, Z + .002); vitre.renderOrder = 6; G.add(vitre);
    /* le chariot : émail rouge, roues, et sa lanterne dont la lueur glisse sur les poils */
    const chariot = new T.Group(); G.add(chariot);
    const corps = new T.Group(); chariot.add(corps);
    mettre(new T.CylinderGeometry(.05, .06, .06, 14), email, [0, 0, 0], corps); mettre(new T.SphereGeometry(.05, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), or, [0, .03, 0], corps); boule(.014, or, [0, .084, 0], corps);
    boite(.17, .022, .07, or, [0, -.022, 0], corps); for (const sx of [-1, 1]) for (const sz of [-1, 1]) mettre(new T.CylinderGeometry(.022, .022, .014, 12), creme, [sx * .075, -.012, sz * .045], corps, [Math.PI / 2, 0, 0]);
    barre([0, -.02, -F.z * .62], [0, -.02, F.z * .62], .011, or, corps);
    fondre(T, corps);
    const lanterne = new T.Mesh(new T.SphereGeometry(.022, 10, 8), new T.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false })); lanterne.position.set(0, -.045, .052); chariot.add(lanterne);
    const cable = new T.Mesh(new T.CylinderGeometry(.006, .006, 1, 6), std({ color: 0xd8c8a0, roughness: .4, metalness: .6 })); G.add(cable);
    const pince = new T.Group(); G.add(pince); const moyeu = new T.Group(); pince.add(moyeu); pince.scale.setScalar(1.3);
    mettre(new T.SphereGeometry(.036, 16, 10), or, [0, -.012, 0], moyeu); mettre(new T.CylinderGeometry(.018, .03, .05, 12), email, [0, .022, 0], moyeu); mettre(new T.TorusGeometry(.038, .007, 6, 18), creme, [0, -.012, 0], moyeu, [Math.PI / 2, 0, 0]); fondre(T, moyeu);
    const doigts = [0, 1, 2].map((i) => { const d = new T.Group(), s = new T.Group(); d.rotation.y = i * Math.PI * 2 / 3 + .5; s.position.set(0, -.025, .026); d.add(s); pince.add(d);
      const c = new T.CatmullRomCurve3([V([0, 0, 0]), V([0, -.035, .044]), V([0, -.095, .04]), V([0, -.13, -.004])]); mettre(new T.TubeGeometry(c, 12, .0085, 6), or, [0, 0, 0], s); mettre(new T.SphereGeometry(.014, 8, 6), or, [0, -.13, -.004], s); fondre(T, s); return s; });
    /* l'anneau qui dit où l'on va tomber */
    const vise = new T.Mesh(new T.RingGeometry(.062, .084, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd880, transparent: true, opacity: .8, depthWrite: false, depthTest: false })); vise.renderOrder = 4; G.add(vise);
    const piece = new T.Mesh(new T.CylinderGeometry(.035, .035, .01, 16).rotateX(Math.PI / 2), std({ color: 0xf6ecf4, roughness: .15, metalness: .5, emissive: 0x403848 })); piece.position.set(-.36, -.6, Z + .08); piece.visible = false; G.add(piece);
    const lampe = new T.PointLight(0xffc880, 1.5, 1.7, 2); G.add(lampe);
    const rampe = new T.PointLight(0xff9a60, .9, 1.6, 2); rampe.position.set(-.4, F.sol + .25, Z + .12); G.add(rampe);
    R2.suivre = (M, cache) => {
      const C = M.pince; chariot.position.set(C.X, H - .03, C.Z); corps.children.forEach(() => {});
      const a = V([C.X, H - .06, C.Z]), b = V([C.x, C.y + .055, C.z]), d = b.clone().sub(a); cable.position.copy(a).addScaledVector(d, .5); cable.scale.y = d.length(); cable.quaternion.setFromUnitVectors(V([0, 1, 0]), d.normalize().negate());
      pince.position.set(C.x, C.y, C.z); pince.rotation.set((C.z - C.Z) * -1.2, 0, (C.x - C.X) * 1.2);
      for (const s of doigts) s.rotation.x = -.1 - C.ouvert * .55 + (C.pris.length ? -.02 : .22 * (1 - C.ouvert));
      lampe.position.set(C.x * .8, F.haut - .16, C.z * .5 + .2);
      vise.visible = !cache && (C.etat === 'libre' || C.etat === 'descend');
      if (vise.visible) { let y = F.hauteur(C.z); for (const P of M.P) for (const p of P.pts) if (Math.hypot(p.x - C.x, p.z - C.z) < p.r * .9) y = Math.max(y, p.y + p.r); vise.position.set(C.x, y + .014, C.z); }
    };
    R2.piece = piece;
    return R2;
  };
})(typeof window !== 'undefined' ? window : globalThis);
