/* echecs · les modèles : douze pièces, deux nouks, le plateau et son tiroir. Tout en code, couleurs par sommet,
   une seule matière pour toutes les pièces (rugosité, métal, lueur par sommet). Repère : y = pied de la pièce, +X = devant. */
(function (r) {
  'use strict';
  const EC = r.EC = r.EC || {};
  EC.modeles = (T, JX) => {
    const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z);
    let graine = 7; const al = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    /* matières : [couleur, rugosité, métal, lueur, velours] */
    const mat = (c, ru = .5, me = 0, em = 0, ve = 0) => ({ c: new T.Color(c), ru, me, em, ve });
    const Or = mat('#d9a441', .28, .95), Laiton = mat('#c79a4a', .34, .9), Email = mat('#f3ecde', .07), Creme = mat('#ecdcbc', .22), Noir = mat('#1c1620', .4),
      Nuit = mat('#182456', .95, 0, 0, 1), Nuit2 = mat('#27367a', .93, 0, 0, 1), Bordeaux = mat('#6a1a2c', .93, 0, 0, 1), Laine = mat('#f1e4cc', .95, 0, 0, .7),
      Bois = mat('#351a11', .22), Bois2 = mat('#4a2515', .24), Rouge = mat('#c4282c', .45), Jaune = mat('#ffa400', .22, 0, .3), Pain = mat('#e8ae52', .8, 0, .1), Croute = mat('#8c4a1c', .75),
      Page = mat('#f3e6c3', .8), Lampe = mat('#ffbe55', .7, 0, .62), Peau = mat('#3a2a2a', .85, 0, 0, .5);
    function moule() {
      const P = [], N = [], C = [], M = []; const v = V(), n = V(), nm = new T.Matrix3();
      const o = {
        /* ajouter une géométrie three avec une matière, placée (pos, rot, ech) ; teinte : variation de couleur par sommet */
        add(g, m, pos = [0, 0, 0], rot = [0, 0, 0], ech = [1, 1, 1], teinte = 0) {
          const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, nn = q.attributes.normal;
          const X = new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...(typeof ech === 'number' ? [ech, ech, ech] : ech))); nm.getNormalMatrix(X);
          const k = 1 + (al() - .5) * teinte;
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(X); n.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(m.c.r * k, m.c.g * k, m.c.b * k); M.push(m.ru, m.me, m.em, m.ve); }
          return o;
        },
        tri(a, b, c, m, k = 1) { n.subVectors(b, a).cross(v.subVectors(c, a)).normalize(); for (const p of [a, b, c]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(m.c.r * k, m.c.g * k, m.c.b * k); M.push(m.ru, m.me, m.em, m.ve); } return o; },
        n: () => P.length / 3,
        point(p, q, c, m) { P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); C.push(c.r, c.g, c.b); M.push(m.ru, m.me, m.em, m.ve); return o; },
        /* repeindre ce qui vient d'être ajouté : f(x, y, z) rend un facteur de couleur, ou [facteur, lueur] */
        peindre(de, f) { for (let i = de * 3, j = de; i < P.length; i += 3, j++) { let k = f(P[i], P[i + 1], P[i + 2]); if (k.length) { M[j * 4 + 2] = k[1]; k = k[0]; } C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; } return o; },
        geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(M, 4)); g.computeBoundingSphere(); return g; }
      };
      return o;
    }
    const sph = (r, a = 14, b = 10, t0 = 0, tl = Math.PI) => new T.SphereGeometry(r, a, b, 0, TAU, t0, tl);
    const cyl = (a, b, h, s = 20, ouvert = false) => new T.CylinderGeometry(a, b, h, s, 1, ouvert);
    const cone = (r, h, s = 12) => new T.ConeGeometry(r, h, s);
    const tore = (r, t, a = 24, b = 6, arc = TAU) => new T.TorusGeometry(r, t, b, a, arc);
    const tour = (pts, s = 24) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), s);
    const tube = (pts, r, s = 14, k = 5) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), s, r, k, false);
    /* boîte aux arêtes douces (superellipsoïde) */
    const douce = (w, h, d, e = .25, a = 24, b = 16) => { const g = sph(1, a, b), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (q) => Math.sign(q) * Math.pow(Math.abs(q), e); p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); } g.computeVertexNormals(); return g; };
    const pompon = (m, pos, o, long = .016) => { o.add(sph(.0036, 8, 6), Or, pos); o.add(cone(.0055, long, 10), m, [pos[0], pos[1] - long / 2 - .002, pos[2]]); };
    const couronne = (o, y, ray, pos = [0, 0]) => { const [x, z] = pos; o.add(cyl(ray, ray * .92, .008, 16), Or, [x, y, z]); o.add(sph(ray * .85, 14, 8, 0, Math.PI / 2), Bordeaux, [x, y + .003, z]); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; o.add(tube([[x + Math.cos(a) * ray, y + .003, z + Math.sin(a) * ray], [x + Math.cos(a) * ray * .8, y + .017, z + Math.sin(a) * ray * .8], [x, y + .018, z]], .0016, 8, 4), Or); o.add(sph(.0026, 6, 5), Or, [x + Math.cos(a) * ray, y + .009, z + Math.sin(a) * ray]); } o.add(sph(.0042, 8, 6), Or, [x, y + .022, z]); o.add(tore(ray, .0016, 28, 6), Or, [x, y - .004, z], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = (i + .5) * TAU / 6; o.add(cone(.0032, .012, 8), Or, [x + Math.cos(a) * ray, y + .009, z + Math.sin(a) * ray]).add(sph(.0018, 6, 5), Email, [x + Math.cos(a) * ray, y + .016, z + Math.sin(a) * ray]); } };
    const soucoupe = (o) => o.add(tour([[0, 0], [.027, 0], [.029, .003], [.027, .006], [.012, .008], [0, .008]], 24), Bois).add(tore(.0275, .0012, 24, 4), Or, [0, .0035, 0], [Math.PI / 2, 0, 0]);

    /* une plume : une mèche fuselée et un peu aplatie le long d'une courbe, avec sa nervure */
    const plume = (o, pts, large, m, k = 1, nervure) => { const N = 14, R6 = 7, c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), g = new T.TubeGeometry(c, N, large, R6, false), q = g.attributes.position, v = V(0, 0, 0);
      for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPointAt(u), w = Math.pow(Math.sin(Math.PI * (u * .84 + .08)), .8) * (1 - .35 * u) + .06;
        for (let j = 0; j <= R6; j++) { const t = i * (R6 + 1) + j; v.fromBufferAttribute(q, t).sub(p); v.z *= .6; v.multiplyScalar(w * (1 + .1 * Math.cos(j / R6 * TAU * 5))); v.add(p); q.setXYZ(t, v.x, v.y, v.z); } }
      g.computeVertexNormals(); o.add(g, m, [0, 0, 0], [0, 0, 0], [1, 1, 1], (1 - k) * 2);
      if (nervure) o.add(tube(pts.slice(0, -1).map((p) => [p[0], p[1] + large * .55, p[2]]), .00045, 16, 4), nervure);
    };
    /* un rameau doré peint autour d'une porcelaine : la tige ondule, les feuilles la suivent deux à deux, de petits boutons */
    const rameau = (o, y, ray, n, x = 0, z = 0) => { const pas = n * 8, ou = (i) => { const a = i * TAU / pas; return [x + Math.cos(a) * ray, y + Math.sin(a * n) * .0022, z + Math.sin(a) * ray, a]; };
      const tige = []; for (let i = 0; i <= pas; i += 2) tige.push(ou(i).slice(0, 3)); o.add(tube(tige, .00048, pas, 4), Or);
      for (let i = 0; i < pas; i += 2) { const [px, py, pz, a] = ou(i + 1), pente = Math.cos(a * n) * .45, s = i % 4 ? 1 : -1; o.add(sph(.0017, 6, 5), Or, [px, py + s * .0019, pz], [0, Math.PI / 2 - a, 0], [1.5, .62, .3]); if (i % 8 === 2) o.add(sph(.0011, 6, 4), Or, [px, py - s * .0022, pz]); void pente; } };
    /* de la laine bouclée : une forme bosselée de mille petites boucles, les creux plus sombres, quelques brins */
    const grains = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - y * y), t = i * 2.39996; return V(Math.cos(t) * s, y, Math.sin(t) * s); });
    const frise = (o, m, centre, rayons, n, amp, rot = 0) => { const G = grains(n), g = n < 100 ? sph(1, 20, 14) : sph(1, 40, 28), q = g.attributes.position, d = V(0, 0, 0), rel = [], seuil = 9 / n, axe = V(0, 0, 1);
      for (let i = 0; i < q.count; i++) { d.fromBufferAttribute(q, i).normalize(); let pres = 9; for (const u of G) { const e = d.distanceToSquared(u); if (e < pres) pres = e; } const b = Math.sqrt(Math.max(0, 1 - pres / seuil)); rel.push(b);
        const p = V(d.x * (rayons[0] + amp * b), d.y * (rayons[1] + amp * b), d.z * (rayons[2] + amp * b)).applyAxisAngle(axe, rot); q.setXYZ(i, p.x + centre[0], p.y + centre[1], p.z + centre[2]); }
      g.computeVertexNormals(); const idx = g.index.array, nn = g.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0), c = new T.Color();
      for (let i = 0; i < idx.length; i++) { const t = idx[i]; v.fromBufferAttribute(q, t); w.fromBufferAttribute(nn, t); o.point(v, w, c.copy(m.c).multiplyScalar(.4 + .68 * rel[t] * rel[t]), m); }
      { const Z = V(0, 0, 1), Qb = new T.Quaternion(), Qt = new T.Quaternion(), E = new T.Euler(); for (const u of grains(Math.round(n * 1.15))) { const p = V(u.x * (rayons[0] + amp * .75), u.y * (rayons[1] + amp * .75), u.z * (rayons[2] + amp * .75)).applyAxisAngle(axe, rot).add(V(...centre)); const dir = V(u.x / rayons[0], u.y / rayons[1], u.z / rayons[2]).normalize().applyAxisAngle(axe, rot); Qb.setFromUnitVectors(Z, dir).multiply(Qt.setFromAxisAngle(Z, al() * TAU)); E.setFromQuaternion(Qb); const ray = Math.min(rayons[1] * .2, .0027) * (.8 + al() * .45); o.add(new T.TorusGeometry(ray * 1.06, ray * .5, 4, 7, Math.PI * 1.6), m, [p.x, p.y, p.z], [E.x, E.y, E.z], 1, .22); } }
      for (let i = 0; i < 40; i++) { const t = al() * q.count | 0; v.fromBufferAttribute(q, t); w.fromBufferAttribute(nn, t); const u = V(-w.z, 0, w.x).normalize().multiplyScalar(.0006), bout = v.clone().addScaledVector(w, .0006 + al() * .0007).add(V((al() - .5) * .0018, (al() - .5) * .0018, (al() - .5) * .0018)); o.tri(v.clone().add(u), v.clone().sub(u), bout, m, 1.05); } };
    const F = {};
    /* les nouks sont dans ec-nouks.js ; ici leur seule parure, quand l'un est sur les épaules de l'autre */
    F.W = () => ({ corps: moule(), h: .072, regard: 1 });
    F.S = () => ({ corps: moule(), h: .058, regard: 1 });
    const parures = () => {
      const c = moule(), d = moule();
      c.add(tore(.0105, .0009, 36, 5), Or, [0, 0, 0], [Math.PI / 2, 0, 0]).add(tore(.0105, .0007, 36, 4), Or, [0, .0035, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7, x = Math.cos(a) * .0105, z = Math.sin(a) * .0105; c.add(tube([[x, .0035, z], [x * 1.12, .0095, z * 1.12], [x * 1.18, .0135, z * 1.18]], .0007, 5, 4), Or).add(sph(.0017, 7, 5), Or, [x * 1.18, .0142, z * 1.18]); }
      const Petale = mat('#fff3e6', .5, 0, .18), Coeur = mat('#ffc23c', .35, .5, .25), Feuille = mat('#5d8a46', .6);
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7; d.add(sph(.0062, 10, 8), Petale, [Math.cos(a) * .0078, .001, Math.sin(a) * .0078], [0, -a, .28], [1.15, .24, .68]); }
      d.add(sph(.0042, 12, 8), Coeur, [0, .0032, 0], [0, 0, 0], [1, .7, 1]);
      for (const a of [.7, 3.6]) d.add(sph(.006, 10, 6), Feuille, [Math.cos(a) * .012, -.0015, Math.sin(a) * .012], [0, -a, -.15], [1.4, .18, .65]);
      return { couronne: c.geo(), fleur: d.geo() };
    };
    /* la matière commune */
    const matiere = (() => {
      const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide });
      m.onBeforeCompile = (s) => {
        s.vertexShader = 'attribute vec4 aM;varying vec4 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;');
        s.fragmentShader = 'varying vec4 vM;\n' + s.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vM.z;{float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);totalEmissiveRadiance+=(diffuseColor.rgb*1.6+vec3(.028,.022,.045))*fr*vM.w*.75;diffuseColor.rgb*=1.-.22*vM.w*(1.-fr);}');
      };
      m.userData.jx = 1; return JX.cachable(m);
    })();

    const cache = {};
    const octets = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
    const maillage = ([p, n, u, i]) => { const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(octets(p)), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(octets(n)), 3, true));
      g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(octets(u)), 2, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(octets(i)), 1)); g.computeBoundingSphere(); return g; };
    const modele = (t) => { if (!cache[t]) { const P = EC.PIECES[t];
      if (P) cache[t] = { corps: maillage(P.corps), part: P.part ? maillage(P.part) : null, h: P.h, regard: P.regard, mat: cuite() };
      else { graine = 11 + t.charCodeAt(0); const f = F[t](); cache[t] = { corps: f.corps.geo(), part: null, h: f.h, regard: f.regard, mat: matiere }; } } return cache[t]; };
    /* la matière cuite : couleur (avec ses ombres), relief, rugosité et métal ; le canal rouge dit le velours ou la lueur */
    let matCuite = null, attente = [];
    const cuite = () => { if (matCuite) return matCuite;
      const carte = (url, srgb) => { const t = new T.Texture(), im = new Image(); attente.push(new Promise((ok) => { im.onload = () => { t.image = im; t.needsUpdate = true; ok(); }; im.onerror = ok; })); im.src = url; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
      const orm = carte(EC.CARTES.orm), m = new T.MeshStandardMaterial({ map: carte(EC.CARTES.couleur, true), normalMap: carte(EC.CARTES.normale), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 });
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float k=texture2D(roughnessMap,vRoughnessMapUv).r;
if(k>.5){totalEmissiveRadiance+=diffuseColor.rgb*(k-.55)*.95;}
else{float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.4);totalEmissiveRadiance+=(diffuseColor.rgb*2.2+vec3(.02,.016,.04))*fr*k*1.5;}}`); };
      m.customProgramCacheKey = () => 'cuite'; m.userData.jx = 1; return (matCuite = JX.cachable(m)); };
    const pret = () => Promise.all(attente);

    /* ── le plateau en marqueterie et sa boîte à tiroir ── */
    const bois = (x, y, w, h, base, sens, c) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = base; c.fillRect(x, y, w, h);
      for (let i = 0; i < 46; i++) { c.strokeStyle = al() < .5 ? `rgba(35,14,6,${.05 + al() * .12})` : `rgba(240,215,175,${.02 + al() * .06})`; c.lineWidth = .6 + al() * 2.6; const k = al(), a = al() * 5; c.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, v = k + Math.sin(u * 5 + a) * .035; const px = sens ? x + v * w : x + u * w, py = sens ? y + u * h : y + v * h; j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); } c.restore(); };
    const texture = () => { graine = 99; const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'), B = 48, K = (n - 2 * B) / 8;
      bois(0, 0, n, n, '#2c1610', 0, c);
      for (let f = 0; f < 8; f++) for (let g = 0; g < 8; g++) { /* colonne g = rang (X), ligne f = colonne (Z) */ const x = B + g * K, y = B + f * K; bois(x, y, K + .5, K + .5, (f + g) % 2 ? '#c9a172' : '#3d2018', (f + g) % 2, c); c.strokeStyle = 'rgba(40,10,0,.35)'; c.lineWidth = 1.5; c.strokeRect(x, y, K, K); }
      c.strokeStyle = '#e8bb62'; c.lineWidth = 7; c.strokeRect(B - 9, B - 9, n - 2 * B + 18, n - 2 * B + 18); c.lineWidth = 2.5; c.strokeRect(16, 16, n - 32, n - 32);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(n / 2, n / 2); c.rotate(i * Math.PI / 2); c.fillStyle = '#e8bb62'; for (let k = -3; k <= 3; k++) { c.beginPath(); c.arc(k * 110, n / 2 - 28, k ? 3.5 : 7, 0, TAU); c.fill(); } c.restore(); }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const COTE = .7, EP = .045;
    const plateau = (avecTable) => {
      const g = new T.Group(), dessusG = new T.Group(), faire = (m) => { const q = new T.Mesh(m.geo(), matiere); g.add(q); return q; };
      const dessus = new T.Mesh(new T.PlaneGeometry(COTE, COTE), new T.MeshStandardMaterial({ map: texture(), roughness: .2, metalness: .03 })); dessus.rotation.x = -Math.PI / 2; dessusG.add(dessus);
      const o = moule(), c = COTE / 2;
      for (const s of [-1, 1]) { o.add(douce(.016, EP, COTE + .016, .15), Bois, [s * c, -EP / 2 - .001, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [s * (c + .002), -.002, 0], [Math.PI / 2, 0, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [0, -.002, s * (c + .002)], [0, 0, Math.PI / 2]); for (const t of [-1, 1]) o.add(sph(.014, 12, 8), Or, [s * c, -.006, t * c], [0, 0, 0], [1, .75, 1]); }
      o.add(douce(COTE, EP, .016, .15), Bois, [0, -EP / 2 - .001, -c]);
      for (const s of [-1, 1]) o.add(douce(.13, EP, .016, .15), Bois, [s * (c - .065), -EP / 2 - .001, c]);
      faire(o);
      if (avecTable) { const t = moule(); t.add(tore(.545, .0022, 96, 5), Or, [0, -EP - .001, 0], [Math.PI / 2, 0, 0]); t.add(tour([[0, -EP - .002], [.6, -EP - .002], [.62, -EP - .008], [.61, -EP - .02], [.58, -EP - .026], [.58, -EP - .07], [.53, -EP - .09], [0, -EP - .09]], 72), mat('#241009', .18)).add(tore(.612, .004, 96, 6), Laiton, [0, -EP - .018, 0], [Math.PI / 2, 0, 0]).add(cyl(.06, .1, .5, 24), Bois, [0, -EP - .34, 0]); faire(t);
        const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'); graine = 31; bois(0, 0, n, n, '#3c1e12', 0, c);
        const gr = c.createRadialGradient(n / 2, n / 2, n * .18, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(220,160,100,.1)'); gr.addColorStop(.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = gr; c.fillRect(0, 0, n, n);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const dessusT = new T.Mesh(new T.CircleGeometry(.6, 72), new T.MeshStandardMaterial({ map: tx, roughness: .22, metalness: .05 })); dessusT.rotation.x = -Math.PI / 2; dessusT.position.y = -EP - .0015; g.add(dessusT);
        const b = moule(), y0 = -EP, Cire = mat('#ffe9bd', .5, 0, .22), Feu = mat('#ffb347', .6, 0, 1.6), Coeur = mat('#fff3c0', .6, 0, 2), Vert = mat('#4f6b3a', .7), Fleur = mat('#fff4dc', .7, 0, .15), Dentelle = mat('#f0e2c6', .9);
        const bx = -.545, bz = -.21;
        b.add(tour([[0, 0], [.055, 0], [.062, .006], [.058, .012], [.05, .008], [.034, .008], [0, .01]], 32), Laiton, [bx, y0, bz]).add(tour([[0, .008], [.03, .008], [.029, .1], [.026, .108], [.012, .1], [0, .101]], 28), Cire, [bx, y0, bz]);
        for (const [a, l] of [[.4, .035], [2.3, .02], [4.4, .048]]) b.add(sph(.005, 8, 6), Cire, [bx + Math.cos(a) * .029, y0 + .102 - l / 2, bz + Math.sin(a) * .029], [0, 0, 0], [1, l / .009, 1]);
        b.add(cyl(.0012, .0012, .012, 6), Noir, [bx, y0 + .106, bz]).add(tour([[0, 0], [.008, .007], [.0085, .014], [.005, .026], [0, .04]], 14), Feu, [bx, y0 + .11, bz]).add(tour([[0, 0], [.004, .006], [.003, .013], [0, .022]], 10), Coeur, [bx, y0 + .114, bz + .0062]);
        const vx = .552, vz = -.22;
        for (let i = 0; i < 40; i++) { const a = i * TAU / 40; b.add(tore(.011, .0016, 14, 4), Dentelle, [vx + Math.cos(a) * .06, y0 + .001, vz + Math.sin(a) * .06], [Math.PI / 2, 0, 0]); }
        for (const rr of [.051, .038]) b.add(tore(rr, .0022, 40, 4), Dentelle, [vx, y0 + .001, vz], [Math.PI / 2, 0, 0]);
        b.add(tour([[0, 0], [.03, 0], [.032, .006], [.022, .014], [.044, .04], [.046, .058], [.028, .082], [.022, .092], [.03, .104], [.026, .104], [.02, .094]], 32), Laiton, [vx, y0, vz]);
        graine = 5; for (let i = 0; i < 15; i++) { const a = i * 2.39996, d = .012 + .05 * Math.sqrt(i / 15), x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d, y = y0 + .19 - d * .8 + al() * .02;
          b.add(tube([[vx, y0 + .09, vz], [(vx + x) / 2, y - .03, (vz + z) / 2], [x, y, z]], .0012, 10, 4), Vert);
          for (let k = 0; k < 7; k++) { const q = k * TAU / 6, e = k === 6 ? 0 : .007; b.add(sph(k === 6 ? .003 : .0046, 7, 5), k === 6 ? Or : Fleur, [x + Math.cos(q) * e, y + (k === 6 ? .003 : 0), z + Math.sin(q) * e], [0, 0, 0], [1, .6, 1]); }
          if (i % 2) plume(b, [[vx, y0 + .1, vz], [(vx + x) / 2 + .012, y - .045, (vz + z) / 2], [x * 1.01 - vx * .01, y - .03, z]], .006, Vert); }
        faire(b); }
      /* le tiroir : façade, bouton, caisse */
      const d = moule(), L = .43;
      d.add(douce(L, EP - .006, .016, .15), Bois2, [0, -EP / 2 - .001, c]).add(sph(.0095, 12, 10), Or, [0, -EP / 2, c + .012]).add(tore(.015, .0018, 20, 5), Or, [0, -EP / 2, c + .009]);
      for (const s of [-1, 1]) d.add(douce(.008, EP - .014, .14, .2), Bois2, [s * (L / 2 - .006), -EP / 2 - .003, c - .07]);
      d.add(douce(L - .01, .004, .14, .2), Bordeaux, [0, -EP + .007, c - .07]);
      const tiroir = faire(d);
      g.add(dessusG);
      /* les quatre petites bougies des coins : celles du camp qui joue s'allument, avec un filet de lumière sur son bord */
      const lueur = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(.25, 'rgba(255,180,80,.55)'); gr.addColorStop(1, 'rgba(255,150,50,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
      const feux = {}, flammes = { 1: [], '-1': [] };
      for (const camp of [1, -1]) { const x = -camp * .3365, allume = new T.Group(), b = moule();
        for (const z of [-.3365, .3365]) {
          b.add(tour([[0, 0], [.013, 0], [.0138, .004], [.008, .006], [0, .006]], 20), Laiton, [x, .001, z]).add(cyl(.0062, .0066, .026, 14), mat('#f4e2bc', .45), [x, .019, z]).add(cyl(.0007, .0007, .006, 5), Noir, [x, .034, z]);
          const fl = moule(); fl.add(tour([[0, 0], [.0044, .004], [.0046, .008], [.0026, .016], [0, .025]], 12), mat('#ffb040', .6, 0, 2.2), [0, 0, 0]); const grp = new T.Group(); grp.position.set(x, .035, z); grp.add(new T.Mesh(fl.geo(), matiere)); allume.add(grp); flammes[camp].push(grp);
          for (const [e, h] of [[.045, .047], [.1, .004]]) { const s = new T.Sprite(new T.SpriteMaterial({ map: lueur, blending: T.AdditiveBlending, depthWrite: false, opacity: h > .01 ? .75 : .25 })); s.material.userData.jx = 1; s.position.set(0, h - .035, 0); s.scale.set(e, e, 1); grp.add(s); }
        }
        const filet = new T.Mesh(new T.PlaneGeometry(.05, .72), new T.MeshBasicMaterial({ map: lueur, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .6 })); filet.material.userData.jx = 1; filet.rotation.x = -Math.PI / 2; filet.position.set(x, .0025, 0); allume.add(filet);
        dessusG.add(new T.Mesh(b.geo(), matiere), allume); feux[camp] = allume; }
      return { groupe: g, dessus: dessusG, feux, flammes, tiroir, COTE, EP };
    };
    return { modele, matiere, plateau, moule, parures, pret, mats: { Or, Email, Bordeaux } };
  };
})(typeof self !== 'undefined' ? self : globalThis);
