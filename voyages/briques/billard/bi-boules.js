/* Le billard · les boules et les billes : émail, laiton, verre. Tout est peint par le code. */
(function (r) {
  'use strict';
  const BI = r.BI;
  let T;
  const toile = (w, h, f) => { T = r.THREE; const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  let g = 11; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const GEO = {};
  const sphere = (a = 32, b = 22) => GEO[a] || (GEO[a] = new T.SphereGeometry(1, a, b));
  const emailMat = (map, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ map, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .06 }, o));
  const verre = (map, o = {}) => {
    const m = new T.MeshPhysicalMaterial(Object.assign({ map, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .42, envMapIntensity: 1.5 }, o));
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float jxf=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=vec3(.55,.75,1.)*pow(jxf,3.)*.55+diffuseColor.rgb*pow(1.-jxf,4.)*.18;\n#include <opaque_fragment>'); };
    return m;
  };
  const or = () => new T.MeshStandardMaterial({ color: 0xd9a84e, metalness: 1, roughness: .24 });
  const TEINTES = ['#d99a16', '#1c3f9e', '#a31620', '#5b2380', '#c4570f', '#11684a', '#6d1a24'];
  /* les quinze d'émail : pleines, rayées, la noire à l'étoile */
  const email = (n) => toile(256, 128, (x, w, h) => {
    const c = n === 0 ? '#f2e9d6' : n === 8 ? '#0d0d16' : TEINTES[(n - 1) % 8 % 7];
    x.fillStyle = n > 8 ? '#f0e6d0' : c; x.fillRect(0, 0, w, h);
    if (n > 8) { x.fillStyle = c; x.fillRect(0, h * .24, w, h * .52); x.fillStyle = '#d6a94f'; x.fillRect(0, h * .235, w, 3); x.fillRect(0, h * .74, w, 3); }
    for (const u of [.25, .75]) {
      if (n === 0) { x.fillStyle = '#b3202a'; x.beginPath(); x.arc(w * u, h / 2, 6, 0, 7); x.fill(); continue; }
      x.fillStyle = '#f4ecd9'; x.beginPath(); x.arc(w * u, h / 2, 19, 0, 7); x.fill(); x.strokeStyle = '#c99a3e'; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = '#171522'; x.font = 'bold 24px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n === 8 ? '★' : String(n), w * u, h / 2 + 1);
    }
  });
  const piquer = (x, w, h, n, coul, rmax) => { for (let i = 0; i < n; i++) { x.fillStyle = coul; x.globalAlpha = .3 + alea() * .7; x.beginPath(); x.arc(alea() * w, alea() * h, .5 + alea() * rmax, 0, 7); x.fill(); } x.globalAlpha = 1; };
  /* une boule : groupe de rayon 1, que l'on met à l'échelle. userData.roule : ce qui tourne ; userData.debout : ce qui reste droit */
  BI.mailleBoule = (type, n) => {
    T = r.THREE;
    const gr = new T.Group(), roule = new T.Group(), debout = new T.Group(); gr.add(roule, debout); gr.userData = { roule, debout, type };
    const corps = (m, ou = roule) => { const o = new T.Mesh(sphere(), m); ou.add(o); return o; };
    const piece = (geo, m, x, y, z, ou = debout) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); ou.add(o); return o; };
    const uni = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .35 }, o));
    if (type === 'blanche' || type === 'pleine') corps(emailMat(email(type === 'blanche' ? 0 : n)));
    else if (type === 'bombe') {
      corps(emailMat(toile(128, 64, (x, w, h) => { x.fillStyle = '#121019'; x.fillRect(0, 0, w, h); x.fillStyle = '#c99a3e'; x.fillRect(0, h * .48, w, 3); })));
      const o = or(); piece(new T.CylinderGeometry(.34, .4, .3, 16), o, 0, 1.03, 0);
      piece(new T.TorusGeometry(.32, .07, 8, 16, 2.2), uni(0xcaa878), .3, 1.18, 0);
      const e = piece(sphere(12, 8), new T.MeshBasicMaterial({ color: 0xffd060 }), .5, 1.48, 0); e.scale.setScalar(.14); debout.userData.meche = e;
    } else if (type === 'caillou') {
      const q = new T.IcosahedronGeometry(1, 2), a = q.attributes.position, v = new T.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); v.multiplyScalar(1 + .16 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.sin(v.z * 4.7 + v.x * 2.1)); a.setXYZ(i, v.x, v.y * .86, v.z); } q.computeVertexNormals();
      roule.add(new T.Mesh(q, uni(0x9a7a6a, { roughness: .85, flatShading: true }))); const o = or(); for (const [x, y, z] of [[.2, .4, 0], [1.4, 0, .5]]) { const t = piece(new T.TorusGeometry(.93, .025, 5, 30), o, 0, 0, 0, roule); t.rotation.set(x, y, z); }
    } else if (type === 'aimant') {
      corps(emailMat(toile(128, 64, (x, w, h) => { x.fillStyle = '#b01c28'; x.fillRect(0, 0, w, h); x.fillStyle = '#e6e6ee'; x.fillRect(0, 0, w, h * .2); x.fillRect(0, h * .8, w, h * .2); x.fillStyle = '#ffd9dc'; x.font = '26px serif'; x.textAlign = 'center'; x.fillText('♥', w * .25, h * .62); x.fillText('♥', w * .75, h * .62); })));
      const a = piece(new T.TorusGeometry(1.12, .09, 8, 28), or(), 0, 0, 0, roule); a.rotation.x = Math.PI / 2;
    } else if (type === 'neige') {
      corps(verre(toile(256, 128, (x, w, h) => { x.fillStyle = '#bfe0f4'; x.fillRect(0, 0, w, h); piquer(x, w, h, 260, '#ffffff', 2.6); x.strokeStyle = '#fff'; x.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const a = alea() * w, b = 20 + alea() * 88; for (let k = 0; k < 3; k++) { const q = k * 1.047; x.beginPath(); x.moveTo(a - Math.cos(q) * 9, b - Math.sin(q) * 9); x.lineTo(a + Math.cos(q) * 9, b + Math.sin(q) * 9); x.stroke(); } } }), { roughness: .3 }));
    } else if (type === 'savon') {
      corps(verre(toile(128, 64, (x, w, h) => { const d = x.createLinearGradient(0, 0, w, h); d.addColorStop(0, '#f6b8c8'); d.addColorStop(.5, '#f8d8dd'); d.addColorStop(1, '#b8e0e8'); x.fillStyle = d; x.fillRect(0, 0, w, h); })));
      const bm = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, transparent: true, opacity: .45, clearcoat: 1 });
      for (const [a, b, c, s] of [[.75, .8, .2, .36], [-.55, .95, -.1, .26], [.1, 1.15, .45, .18]]) piece(sphere(12, 8), bm, a, b, c).scale.setScalar(s);
    } else if (type === 'gluante') {
      const m = verre(toile(128, 64, (x, w, h) => { x.fillStyle = '#3f9c3a'; x.fillRect(0, 0, w, h); piquer(x, w, h, 70, '#c8f080', 3); }), { roughness: .12 });
      corps(m); for (const [a, b, s] of [[0, .8, .45], [2.1, .7, .38], [4.2, .85, .34]]) piece(sphere(12, 8), m, Math.cos(a) * b, -.62, Math.sin(a) * b, roule).scale.set(s, s * .6, s);
    } else if (type === 'dormeuse') {
      corps(new T.MeshPhysicalMaterial({ color: 0x27306a, roughness: .8, sheen: 1, sheenColor: 0x8ea0ff, sheenRoughness: .4 }), debout);
      const noir = uni(0x0a0a14); for (const s of [-1, 1]) { const o = piece(new T.TorusGeometry(.17, .04, 6, 12, Math.PI), noir, s * .33, .45, .88); o.rotation.z = Math.PI; o.rotation.x = -.5; }
      const b = piece(new T.ConeGeometry(.62, 1.1, 18), uni(0x8a1830, { roughness: .9 }), .3, 1.15, -.15); b.rotation.z = -.55;
      piece(sphere(12, 8), uni(0xf0e8da, { roughness: 1 }), .68, 1.6, -.15).scale.setScalar(.2);
    } else if (type === 'ressort') {
      const o = or(); corps(o).scale.setScalar(.82);
      for (let i = 0; i < 3; i++) { const t = piece(new T.TorusGeometry(.95, .075, 8, 28), o, 0, 0, 0, roule); t.rotation.set(i === 1 ? Math.PI / 2 : .25, i === 2 ? Math.PI / 2 : 0, 0); }
    } else if (type === 'panique') {
      corps(verre(toile(128, 64, (x, w, h) => { x.fillStyle = '#6fd0c8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#eaffff'; x.lineWidth = 1; for (let i = 0; i < 6; i++) { x.beginPath(); let a = alea() * w, b = alea() * h; x.moveTo(a, b); for (let k = 0; k < 4; k++) x.lineTo(a += alea() * 24 - 12, b += alea() * 18 - 6); x.stroke(); } }), { roughness: .04 }), debout);
      const blanc = uni(0xffffff), noir = uni(0x101018);
      for (const s of [-1, 1]) { piece(sphere(12, 8), blanc, s * .34, .62, .68).scale.setScalar(.3); piece(sphere(12, 8), noir, s * .3, .72, .95).scale.setScalar(.11); }
    } else {   // les billes : torsade, œil-de-chat, galaxie, et le calot
      const s = (n * 7) % 12, famille = n >= 100 ? 2 : s % 3, COUL = [['#d8342c', '#ffd23a'], ['#1766c8', '#7fe8ff'], ['#0f8a54', '#d8f060'], ['#8a2bb0', '#ff9ad0'], ['#e0701a', '#fff0c0'], ['#17308a', '#ff5a6a']];
      const [c1, c2] = n === 100 ? ['#5a4ae0', '#ffe090'] : n === 101 ? ['#d02850', '#ffd0b0'] : COUL[(n * 5 + 1) % 6];
      g = 17 + n * 91;
      const map = toile(256, 128, (x, w, h) => {
        if (famille === 0) { x.fillStyle = '#d5ecf0'; x.fillRect(0, 0, w, h); for (let i = -2; i < 8; i++) for (const [c, d, l] of [[c1, 0, 16], [c2, 17, 7], ['#ffffff', 26, 3]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); const a = i * w / 5 + d; x.moveTo(a, -6); x.bezierCurveTo(a + 70, h * .3, a - 10, h * .7, a + 66, h + 6); x.stroke(); } }
        else if (famille === 1) { const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#0d3a46'); d.addColorStop(.5, '#3aa6b0'); d.addColorStop(1, '#0a2c38'); x.fillStyle = d; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const u = w * (i + .5) / 4; for (const [c, l] of [[c1, 15], [c2, 7], ['#fffbe8', 2]]) { x.fillStyle = c; x.beginPath(); x.moveTo(u, 6); x.quadraticCurveTo(u + l, h / 2, u, h - 6); x.quadraticCurveTo(u - l, h / 2, u, 6); x.fill(); } } }
        else { x.fillStyle = n >= 100 ? (n === 100 ? '#1c2a80' : '#701838') : '#0b0a26'; x.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const u = alea() * w, v = h * (.5 + Math.sin(u / w * 6.283) * .22) + (alea() - .5) * 46, d = x.createRadialGradient(u, v, 0, u, v, 6 + alea() * 18); d.addColorStop(0, (i % 3 ? c1 : c2) + '99'); d.addColorStop(1, c1 + '00'); x.fillStyle = d; x.fillRect(0, 0, w, h); } piquer(x, w, h, 230, '#ffffff', 1.4); piquer(x, w, h, 30, c2, 2.4); }
      });
      corps(verre(map));
    }
    return gr;
  };
  BI.toile = toile;
})(typeof window !== 'undefined' ? window : globalThis);
