/* pi-rendu.js : le velours et la laine (coques de poils courtes, un seul appel par peluche), la machine, la pince. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  const N = 8, COUCHES = 6;

  /* ── coudre les formes en une seule peau ── */
  function coudre(T, def, O, couches) {
    const pos = [], nor = [], col = [], att = [], cli = [], poi = [], idx = [], ras = [], base = [], C = new T.Color();
    const c1 = new T.Vector3(), c3 = new T.Vector3(), traits = [];
    for (const a of def.parts) if (a.tete && a.poil === 0) { if (a.f === 'e') traits.push([new T.Vector3(...a.p), Math.max(a.s[0], a.s[1])]); else if (a.f === 'c' && !a.nu) traits.push([new T.Vector3(...a.a).add(new T.Vector3(...a.b)).multiplyScalar(.5), Math.max(.008, a.ra * 2)]); else if (a.f === 'tor') traits.push([new T.Vector3(...a.p), a.R]); }
    const seg = (r) => r > .04 ? [16, 12] : r > .016 ? [10, 7] : [7, 5];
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
        const gr = Math.max(...a.s), s = typeof a.c === 'function' ? [28, 20] : seg(gr);
        M.compose(V(a.p), Q.setFromEuler(new T.Euler(a.rx || 0, a.ry || 0, a.rz || 0)), V(a.s)); ajouter(new T.SphereGeometry(1, s[0], s[1]), M, a);
      } else if (a.f === 'c') {
        const A = V(a.a), B = V(a.b), D = B.clone().sub(A), l = D.length(), s = a.nu ? [4, 3] : seg(Math.max(a.ra, a.rb)), ns = typeof a.c === 'function' ? 6 : 1;
        Q.setFromUnitVectors(Y, D.normalize());
        M.compose(A.clone().add(B).multiplyScalar(.5), Q, un); ajouter(new T.CylinderGeometry(a.rb, a.ra, l, s[0], ns, true), M, a);
        if (!a.nu) for (const [P, ray] of [[A, a.ra], [B, a.rb]]) { M.compose(P, Q, V([ray, ray, ray])); ajouter(new T.SphereGeometry(1, s[0], s[1] - (s[1] % 2)), M, a); }
      } else { M.compose(V(a.p), Q.setFromEuler(new T.Euler(a.rx || 0, a.ry || 0, 0)), un); ajouter(new T.TorusGeometry(a.R, a.r, 7, 20), M, a); }
    }
    const g = new T.InstancedBufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(col, 3)); g.setAttribute('aAtt', f(att, 4)); g.setAttribute('aCli', f(cli, 2));
    g.setAttribute('aOs', f(base, 3)); g.setAttribute('aPoids', f(poi, 3)); g.setIndex(idx); g.instanceCount = couches;
    g.boundingSphere = new T.Sphere(new T.Vector3(), .35);
    const lisse = new T.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) lisse.setAttribute(n, a); lisse.setIndex(ras); lisse.boundingSphere = g.boundingSphere;
    g.userData.lisse = lisse; return g;
  }

  function velours(T, u, couches) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = `attribute vec4 aAtt; attribute vec2 aCli; attribute vec3 aOs, aPoids;
uniform vec3 uD[${N}], uCou; uniform mat3 uTete; uniform float uCli;
varying vec3 vRepos; varying vec3 vAtt; varying float vCouche;
` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
if(aAtt.w>.5) objectNormal=uTete*objectNormal;`).replace('#include <begin_vertex>', `vec3 transformed=position;
vRepos=position; vAtt=aAtt.xyz;
vCouche=float(gl_InstanceID)/${couches - 1}.;
if(aCli.y>.5) transformed.y=mix(transformed.y,aCli.x,uCli*.88);
transformed+=normal*aAtt.x*vCouche;
transformed.y-=aAtt.x*vCouche*vCouche*.45;
if(aAtt.w>.5) transformed=uCou+uTete*(transformed-uCou);
transformed+=uD[int(aOs.x)]*aPoids.x+uD[int(aOs.y)]*aPoids.y+uD[int(aOs.z)]*aPoids.z;`);
      s.fragmentShader = `varying vec3 vRepos; varying vec3 vAtt; varying float vCouche;
float piH(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float grain=piH(floor(vRepos*${couches > 9 ? '460.' : '340.'}));
if(vCouche>0.){ if(vAtt.x<.0005) discard; if(grain<vCouche*.84) discard; }
if(vAtt.x>.0005) diffuseColor.rgb*=.72+.46*vCouche+(piH(floor(vRepos*110.))-.5)*.16+(grain-.5)*.1;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness,.1,vAtt.y);`)
        .replace('#include <opaque_fragment>', `float bord=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.5);
outgoingLight+=(diffuseColor.rgb*vec3(1.,.86,.7)*.75+vec3(.05,.04,.06))*bord*(1.-vAtt.y);
outgoingLight+=diffuseColor.rgb*(vAtt.z+.07);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'pi-velours' + couches;
    return m;
  }

  /* ── une peluche cousue, prête à suivre sa physique ── */
  PI.peluche = function (T, def, couches = COUCHES) {
    let mt = 0; const O = [0, 0, 0]; for (const p of def.pts) { const m = p[3] ** 3; mt += m; for (let i = 0; i < 3; i++) O[i] += p[i] * m / mt - O[i] * m / mt; }
    const u = { uD: { value: Array.from({ length: N }, () => new T.Vector3()) }, uTete: { value: new T.Matrix3() }, uCou: { value: new T.Vector3(def.cou[0] - O[0], def.cou[1] - O[1], def.cou[2] - O[2]) }, uCli: { value: 0 } };
    const m = new T.Mesh(coudre(T, def, O, couches), velours(T, u, couches)); m.frustumCulled = false; m.userData.O = O;
    const nu = new T.Mesh(m.geometry.userData.lisse, m.material); nu.frustumCulled = false; m.add(nu);      /* yeux, fils : dessinés une seule fois */
    const E = new T.Euler(), M4 = new T.Matrix4();
    m.userData.suivre = (P) => {
      u.uCli.value = P.cli; u.uTete.value.setFromMatrix4(M4.makeRotationFromEuler(E.set(-P.tete[1], P.tete[0], 0, 'YXZ')));
      m.position.set(...P.c); m.quaternion.set(...P.q);
      const inv = [-P.q[0], -P.q[1], -P.q[2], P.q[3]];
      P.pts.forEach((p, i) => { const g = PI.qr(P.q, ...p.rest); u.uD.value[i].set(...PI.qr(inv, p.x - P.c[0] - g[0], p.y - P.c[1] - g[1], p.z - P.c[2] - g[2])); });
    };
    m.userData.poser = (tx = 0, ty = 0, cli = 0) => { u.uCli.value = cli; u.uTete.value.setFromMatrix4(M4.makeRotationFromEuler(E.set(-ty, tx, 0, 'YXZ'))); for (const v of u.uD.value) v.set(0, 0, 0); };
    return m;
  };

  const toile = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); return c; };

  /* ── la machine de fête foraine ── */
  PI.machine = function (J, T, meuble = true) {
    const F = PI.FOSSE, G = J.objet, V = (a) => new T.Vector3(...a);
    const cacher = (m) => { m.userData.jx = 1; return JX.cachable(m); };
    const std = (o) => cacher(new T.MeshStandardMaterial(o));
    const rouge = std({ color: 0x9c1420, roughness: .22, metalness: .15, envMapIntensity: 1.3 }), or = std({ color: 0xe5b352, roughness: .28, metalness: .95, emissive: 0x3a2204 }), creme = std({ color: 0xf4e4c4, roughness: .4 });
    const mettre = (geo, mat, p, parent = G) => { const m = new T.Mesh(geo, mat); m.position.set(...p); parent.add(m); return m; };
    const boite = (l, h, d, mat, p, par) => mettre(new T.BoxGeometry(l, h, d), mat, p, par);
    const tex = (c, rx = 1, ry = 1) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
    const etoiles = (fond, n, k) => toile(512, 512, (x) => { x.fillStyle = fond; x.fillRect(0, 0, 512, 512); let s = 3; const h = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${h() < .5 ? '255,255,255' : '0,0,0'},.035)`; x.fillRect(h() * 512, h() * 512, 2, 2); }
      x.fillStyle = '#e8bd62'; for (let i = 0; i < n; i++) { const a = h() * 512, b = h() * 512, R = 3 + h() * k; x.globalAlpha = .45 + h() * .55; x.beginPath(); for (let j = 0; j < 8; j++) { const q = j * Math.PI / 4, d = j % 2 ? R * .28 : R; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.fill(); } });
    /* le fond de la fosse, avec son trou */
    const sol = std({ map: tex(etoiles('#17265c', 34, 13)), roughness: .95, emissive: 0x060a1c });
    const dalle = (x0, x1, z0, z1) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + (x0 + x1) / 2, p.getZ(i) + (z0 + z1) / 2); mettre(g, sol, [(x0 + x1) / 2, F.sol, (z0 + z1) / 2]); };
    const t = F.trou; dalle(-F.x - .02, F.x + .02, -F.z - .02, t.z); dalle(-F.x - .02, t.x, t.z, F.z + .02);
    const noir = std({ color: 0x07050c, roughness: 1 }); boite(F.x - t.x, .01, F.z - t.z, noir, [(t.x + F.x) / 2, F.sol - .18, (t.z + F.z) / 2]);
    /* la margelle */
    const verre = cacher(new T.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: .16, roughness: .05, depthWrite: false }));
    const lw = F.x - t.x, ld = F.z - t.z;
    boite(.008, t.mur, ld, verre, [t.x, F.sol + t.mur / 2, t.z + ld / 2]); boite(lw, t.mur, .008, verre, [t.x + lw / 2, F.sol + t.mur / 2, t.z]);
    const barre = (a, b, ray, mat, par = G) => { const A = V(a), D = V(b).sub(A), m = new T.Mesh(new T.CylinderGeometry(ray, ray, D.length(), 10), mat); m.position.copy(A).addScaledVector(D, .5); m.quaternion.setFromUnitVectors(V([0, 1, 0]), D.normalize()); par.add(m); return m; };
    barre([t.x, F.sol + t.mur, t.z], [t.x, F.sol + t.mur, F.z], .012, or); barre([t.x, F.sol + t.mur, t.z], [F.x, F.sol + t.mur, t.z], .012, or);
    const H = F.haut + .04, X = F.x + .035, Z = F.z + .035, R2 = {};
    const ampoules = [];
    if (meuble) {
      /* le fond peint : velours de nuit et rosace de rayons */
      const ciel = toile(512, 512, (x) => { x.drawImage(etoiles('#121a44', 60, 8), 0, 0); const g = x.createRadialGradient(256, 300, 10, 256, 300, 330); g.addColorStop(0, 'rgba(255,170,90,.55)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
        x.strokeStyle = 'rgba(232,189,98,.22)'; x.lineWidth = 9; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; x.beginPath(); x.moveTo(256 + Math.cos(a) * 60, 330 + Math.sin(a) * 60); x.lineTo(256 + Math.cos(a) * 420, 330 + Math.sin(a) * 420); x.stroke(); } });
      mettre(new T.PlaneGeometry(2 * X, H - F.sol), std({ map: tex(ciel), roughness: .8, emissive: 0x0c0a18 }), [0, (H + F.sol) / 2, -Z]);
      /* le coffre laqué */
      const yb = F.sol - .8, hb = F.sol - yb;
      boite(2 * X + .05, hb, .04, rouge, [0, yb + hb / 2 - .005, Z + .01]); boite(.04, hb, 2 * Z, rouge, [-X, yb + hb / 2, 0]); boite(.04, hb, 2 * Z, rouge, [X, yb + hb / 2, 0]);
      boite(2 * X + .09, .032, .06, or, [0, F.sol - .012, Z + .02]); boite(2 * X + .09, .05, 2 * Z + .09, or, [0, yb, 0]);
      for (const sx of [-1, 1]) { boite(.06, .04, 2 * Z, or, [sx * X, F.sol - .012, 0]); barre([sx * X, F.sol - .02, Z], [sx * X, H, Z], .022, or); barre([sx * X, F.sol - .02, -Z], [sx * X, H, -Z], .022, or);
        for (const y of [F.sol, H]) mettre(new T.SphereGeometry(.034, 14, 10), or, [sx * X, y, Z]); }
      /* la porte du bac, la fente à boutons */
      const porte = [.36, F.sol - .2];
      boite(.28, .24, .012, noir, [porte[0], porte[1], Z + .032]); for (const [l, h, dx, dy] of [[.32, .022, 0, .13], [.32, .022, 0, -.13], [.022, .27, -.15, 0], [.022, .27, .15, 0]]) boite(l, h, .03, or, [porte[0] + dx, porte[1] + dy, Z + .04]);
      mettre(new T.CylinderGeometry(.075, .075, .025, 28).rotateX(Math.PI / 2), or, [-.36, F.sol - .19, Z + .04]); boite(.012, .07, .01, noir, [-.36, F.sol - .19, Z + .056]);
      for (const x of [-.08, .1]) { mettre(new T.TorusGeometry(.055, .006, 8, 30), or, [x, F.sol - .2, Z + .033]); mettre(new T.CircleGeometry(.05, 24), creme, [x, F.sol - .2, Z + .034]); for (let i = 0; i < 4; i++) mettre(new T.SphereGeometry(.008, 8, 6), noir, [x + (i % 2 ? .014 : -.014), F.sol - .2 + (i < 2 ? .014 : -.014), Z + .036]); }
      /* le chapiteau rayé et ses festons */
      boite(2 * X + .1, .1, 2 * Z + .1, rouge, [0, H + .05, 0]); boite(2 * X + .14, .025, 2 * Z + .14, or, [0, H + .005, 0]); boite(2 * X + .14, .025, 2 * Z + .14, or, [0, H + .11, 0]);
      const raies = toile(256, 8, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f3dfb6' : '#a81824'; x.fillRect(i * 16, 0, 16, 8); } });
      const dome = mettre(new T.CylinderGeometry(.16, 1, .2, 32, 1, true), std({ map: tex(raies), roughness: .35, side: T.DoubleSide }), [0, H + .22, 0]); dome.scale.set(X + .02, 1, Z + .02);
      mettre(new T.SphereGeometry(.06, 16, 12), or, [0, H + .36, 0]); mettre(new T.ConeGeometry(.022, .09, 10), or, [0, H + .45, 0]);
      for (let i = 0; i < 13; i++) { const f = mettre(new T.CircleGeometry(.05, 14, Math.PI, Math.PI), i % 2 ? creme : rouge, [-X + i * (2 * X / 12), H, Z + .072]); f.material.side = T.DoubleSide; }
      for (let i = 0; i <= 14; i++) ampoules.push([-X + i * (2 * X / 14), H + .058, Z + .065]);
      for (const sx of [-1, 1]) for (let i = 1; i < 10; i++) ampoules.push([sx * (X + .038), F.sol + i * (H - F.sol) / 10, Z + .005]);
      R2.porte = [porte[0], porte[1] - .04, Z - .015];
    }
    if (!meuble) R2.porte = [.36, -.99, .53];      /* la trappe peinte */
    /* ampoules qui se répondent */
    const amp = new T.InstancedMesh(new T.SphereGeometry(.017, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), Math.max(1, ampoules.length));
    const halo = toile(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,150,.8)'); g.addColorStop(.25, 'rgba(255,170,70,.25)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(ampoules.flatMap((a) => [a[0], a[1], a[2] + .012]), 3));
    const halos = new T.Points(hg, new T.PointsMaterial({ map: tex(halo), size: .14, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); G.add(amp, halos);
    const M4 = new T.Matrix4(); ampoules.forEach((a, i) => amp.setMatrixAt(i, M4.makeTranslation(...a))); amp.count = ampoules.length;
    const chaud = new T.Color(0xfff2c0), doux = new T.Color(0xd8862a);
    R2.clignoter = (k, fete) => { ampoules.forEach((a, i) => amp.setColorAt(i, (fete ? (i + k) % 2 : (i + k) % 5) ? chaud : doux)); if (amp.instanceColor) amp.instanceColor.needsUpdate = true; };
    R2.clignoter(0);
    /* la vitre : deux reflets en biais, à peine */
    const refl = toile(256, 256, (x) => { for (const [a, l, o] of [[30, 34, .13], [82, 9, .1], [190, 20, .06]]) { x.fillStyle = `rgba(210,230,255,${o})`; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + l, 0); x.lineTo(a + l - 90, 256); x.lineTo(a - 90, 256); x.fill(); } });
    const vitre = mettre(new T.PlaneGeometry(2 * F.x, H - F.sol - .02), new T.MeshBasicMaterial({ map: tex(refl), transparent: true, depthWrite: false }), [0, (H + F.sol) / 2, Z + .004]); vitre.renderOrder = 5;
    /* le rail, le chariot, le câble, les trois doigts */
    for (const z of [-F.z * .6, F.z * .6]) barre([-X, H - .025, z], [X, H - .025, z], .01, or);
    const chariot = new T.Group(); G.add(chariot); boite(.14, .045, .14, or, [0, 0, 0], chariot); barre([0, .02, -F.z * .6], [0, .02, F.z * .6], .008, or, chariot);
    const cable = mettre(new T.CylinderGeometry(.0045, .0045, 1, 6), std({ color: 0xd8c8a0, roughness: .4, metalness: .6 }), [0, 0, 0]);
    const pince = new T.Group(); G.add(pince);
    mettre(new T.SphereGeometry(.036, 18, 12), or, [0, -.012, 0], pince); mettre(new T.CylinderGeometry(.018, .03, .05, 14), rouge, [0, .022, 0], pince); mettre(new T.TorusGeometry(.038, .007, 8, 22).rotateX(Math.PI / 2), creme, [0, -.012, 0], pince);
    const doigts = [0, 1, 2].map((i) => { const d = new T.Group(), s = new T.Group(); d.rotation.y = i * Math.PI * 2 / 3 + .5; s.position.set(0, -.025, .026); d.add(s); pince.add(d);
      const c = new T.CatmullRomCurve3([V([0, 0, 0]), V([0, -.035, .044]), V([0, -.095, .04]), V([0, -.13, -.004])]); mettre(new T.TubeGeometry(c, 16, .0085, 8), or, [0, 0, 0], s); mettre(new T.SphereGeometry(.014, 10, 8), creme, [0, -.13, -.004], s); return s; });
    /* l'anneau qui dit où l'on va tomber */
    const vise = mettre(new T.RingGeometry(.048, .064, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd880, transparent: true, opacity: .75, depthWrite: false, depthTest: false }), [0, F.sol, 0]); vise.renderOrder = 4;
    const piece = mettre(new T.CylinderGeometry(.035, .035, .01, 20).rotateX(Math.PI / 2), std({ color: 0xf6ecf4, roughness: .15, metalness: .5, emissive: 0x403848 }), [-.36, -.6, Z + .08]); piece.visible = false;
    R2.suivre = (M) => {
      const C = M.pince; chariot.position.set(C.X, H - .045, C.Z);
      const a = V([C.X, H - .06, C.Z]), b = V([C.x, C.y + .04, C.z]), d = b.clone().sub(a); cable.position.copy(a).addScaledVector(d, .5); cable.scale.y = d.length(); cable.quaternion.setFromUnitVectors(V([0, 1, 0]), d.normalize().negate());
      pince.position.set(C.x, C.y, C.z); pince.rotation.set((C.z - C.Z) * -1.2, 0, (C.x - C.X) * 1.2);
      for (const s of doigts) s.rotation.x = -.1 - C.ouvert * .55 + (C.pris.length ? -.02 : .22 * (1 - C.ouvert));
      vise.visible = C.etat === 'libre' || C.etat === 'descend';
      if (vise.visible) { let y = F.sol; for (const P of M.P) for (const p of P.pts) if (Math.hypot(p.x - C.x, p.z - C.z) < p.r * .9) y = Math.max(y, p.y + p.r); vise.position.set(C.x, y + .012, C.z); }
    };
    const lampe = new T.PointLight(0xffd8a0, 1.4, 2.2, 2); lampe.position.set(0, F.haut - .03, .22); G.add(lampe);
    R2.piece = piece;
    return R2;
  };
})(typeof window !== 'undefined' ? window : globalThis);
