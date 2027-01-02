/* La pêche · ce qu'on sort : le motif plat prend un vrai corps. Chaque forme a son épaisseur propre
   (ronde, bombée, plate et épaisse, creuse) et un envers : la toile et les fils arrêtés. */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {}, N = 96, formes = {};
  const METAL = { cle: 1, cuillere: 1, de: 1, lunettes: 1 };
  /* cu, cv, ru, rv, h : des ventres (h > 0) et des creux (h < 0), en parts de la boîte du motif, tête à droite */
  const B = (cu, cv, ru, rv, h) => ({ cu, cv, ru, rv, h });
  const CARPE = { plat: .012, dos: 1, corps: [B(.66, .52, .34, .22, .22), B(.43, .52, .22, .12, .09), B(.85, .52, .15, .18, .15)] };
  const FORMES = {
    chaussette: { plat: .05, dos: .9, corps: [B(.5, .5, .55, .52, .09), B(.84, .5, .2, .5, .06), B(.06, .5, .07, .3, -.05)] },
    bouton: { plat: .075, dos: 1, bord: 2.2, corps: [B(.5, .5, .3, .3, -.035)] },
    lettre: { plat: .022, dos: .8, corps: [B(.5, .58, .2, .22, .02)] },
    cle: { plat: .042, dos: 1, bord: 3, corps: [] }, lunettes: { plat: .03, dos: 1, bord: 2.5, corps: [] },
    cuillere: { plat: .025, dos: 1.6, corps: [B(.8, .5, .2, .45, -.05)] },
    pantoufle: { plat: .06, dos: .45, corps: [B(.66, .5, .36, .55, .17), B(.25, .5, .22, .36, -.075)] },
    geant: { plat: .022, dos: .7, corps: [B(.5, .5, .5, .5, .07), B(.3, .5, .25, .3, -.03)] },
    tortue: { plat: .03, dos: .4, corps: [B(.46, .5, .33, .36, .26), B(.88, .5, .13, .17, .09)] },
    grenouille: { plat: .03, dos: .5, corps: [B(.48, .5, .3, .28, .14), B(.72, .28, .11, .12, .12), B(.72, .72, .11, .12, .12)] },
    oiseau: { plat: .018, dos: .9, corps: [B(.52, .5, .3, .17, .14), B(.76, .5, .15, .16, .12)] },
    nenuphar: { plat: .02, dos: .5, corps: [B(.5, .5, .5, .5, .05), B(.5, .5, .16, .16, .09)] },
    de: { plat: .05, dos: 1, corps: [B(.52, .5, .6, .52, .22)] },
    bobine: { plat: .05, dos: 1, corps: [B(.5, .4, .36, .34, .18), B(.15, .4, .14, .44, .16), B(.85, .4, .14, .44, .16)] },
    moufle: { plat: .05, dos: .8, corps: [B(.62, .45, .38, .45, .12), B(.04, .45, .1, .4, -.04)] },
    etoile: { plat: .03, dos: .7, corps: [B(.5, .5, .42, .42, .15)] },
    canard: { plat: .04, dos: .7, corps: [B(.38, .5, .4, .42, .22), B(.76, .5, .2, .3, .17)] },
    pieuvre: { plat: .035, dos: .7, corps: [B(.66, .5, .26, .3, .24)] },
    tasse: { plat: .12, dos: 1.1, bord: 2, corps: [B(.46, .5, .3, .36, -.09)] }
  };
  /* les mêmes, d'après la planche peinte (objets vus de face ou de côté) */
  const PEINTES = {
    chaussette: { plat: .14, dos: .9, bord: 13, corps: [] },
    bouton: { plat: .09, dos: 1, bord: 2.5, corps: [B(.5, .5, .28, .28, -.022)] },
    lettre: { plat: .035, dos: .8, bord: 2.5, corps: [B(.5, .5, .15, .22, .035)] },
    cle: { plat: .045, dos: 1, bord: 3, corps: [] }, lunettes: { plat: .035, dos: 1, bord: 3, corps: [] },
    cuillere: { plat: .04, dos: 1.5, bord: 3, corps: [B(.82, .5, .2, .55, .06)] },
    pantoufle: { plat: .06, dos: .7, corps: [B(.48, .68, .52, .36, .15), B(.8, .28, .18, .3, .18), B(.27, .3, .22, .16, -.08)] },
    boite: { plat: .3, dos: .8, bord: 3, corps: [] },
    geant: { plat: .025, dos: .7, corps: [B(.5, .5, .5, .55, .07)] },
    tortue: { plat: .035, dos: .35, corps: [B(.43, .5, .33, .4, .27), B(.86, .43, .14, .18, .1)] },
    grenouille: { plat: .06, dos: .8, corps: [B(.43, .64, .42, .36, .19), B(.68, .34, .28, .26, .15)] },
    oiseau: { plat: .018, dos: .9, corps: [B(.55, .62, .34, .19, .15), B(.78, .46, .15, .16, .12)] },
    nenuphar: { plat: .03, dos: .5, corps: [B(.5, .42, .36, .42, .16), B(.5, .72, .5, .28, .06)] },
    de: { plat: .03, dos: 1, corps: [B(.5, .5, .52, .85, .3)] },
    bobine: { plat: .025, dos: 1, corps: [B(.28, .5, .25, .8, .19), B(.28, .1, .3, .13, .23), B(.28, .89, .31, .13, .23)] },
    moufle: { plat: .06, dos: .85, corps: [B(.52, .46, .48, .52, .15)] },
    etoile: { plat: .045, dos: .7, corps: [B(.5, .55, .38, .38, .15)] },
    canard: { plat: .05, dos: .9, corps: [B(.52, .72, .47, .3, .2), B(.42, .28, .27, .27, .19)] },
    pieuvre: { plat: .04, dos: .8, corps: [B(.5, .28, .27, .3, .23)] },
    tasse: { plat: .13, dos: 1.1, bord: 2.5, corps: [B(.43, .5, .27, .33, -.1)] }
  };
  const forme_ = (id) => PE.planche2 && PEINTES[id === 'jumelle' ? 'chaussette' : id] ? PEINTES[id === 'jumelle' ? 'chaussette' : id] : (PE.POISSONS.has(id) ? CARPE : FORMES[id === 'jumelle' ? 'chaussette' : id] || { plat: .06, dos: .8, corps: [] });

  const envs = {};
  PE.oublier = () => { for (const k in envs) { envs[k].dispose(); delete envs[k]; } };
  /* l'envers : les couleurs passées, les fils qui traversent, la toile et une petite pièce recousue */
  function revers(id) {
    const a = PE.motif(id), n = a.width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
    const s = a.getContext('2d').getImageData(0, 0, n, n).data;
    x.fillStyle = '#c9ab7c'; x.fillRect(0, 0, n, n); x.globalAlpha = .38; x.filter = 'blur(3px) saturate(1.2)'; x.drawImage(a, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
    for (let i = 0; i < n; i += 4) { x.fillStyle = 'rgba(90,60,30,.22)'; x.fillRect(i, 0, 1.4, n); x.fillRect(0, i, n, 1.4); x.fillStyle = 'rgba(255,240,210,.18)'; x.fillRect(i + 2, 0, 1, n); }
    x.lineCap = 'round';
    for (let k = 0, f = 0; k < 900 && f < 170; k++) {
      const u = Math.random() * n | 0, v = Math.random() * n | 0, o = (v * n + u) * 4; if (s[o + 3] < 200) continue; f++;
      const t = Math.random() * 6.28, L = 12 + Math.random() * 34; x.strokeStyle = `rgb(${s[o]},${s[o + 1]},${s[o + 2]})`; x.lineWidth = 2.4; x.beginPath(); x.moveTo(u, v); x.quadraticCurveTo(u + Math.cos(t) * L * .5 + 6, v + Math.sin(t) * L * .5 - 6, u + Math.cos(t) * L, v + Math.sin(t) * L); x.stroke();
      x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(u, v, 2.8, 0, 6.3); x.fill();
    }
    x.save(); x.translate(n * .55, n * .5); x.rotate(-.2); x.fillStyle = '#8a3048'; x.fillRect(-n * .07, -n * .055, n * .14, n * .11); x.setLineDash([7, 6]); x.strokeStyle = '#ffe6a8'; x.lineWidth = 3; x.strokeRect(-n * .058, -n * .043, n * .116, n * .086); x.restore();
    x.globalCompositeOperation = 'destination-in'; x.drawImage(a, 0, 0);
    const t = new r.THREE.CanvasTexture(c); t.colorSpace = r.THREE.SRGBColorSpace; return t;
  }

  function forme(T, id, N) {
    const cle = id + '.' + N; if (formes[cle]) return formes[cle];
    const M = N + 1, ech = N / 96, c = document.createElement('canvas'); c.width = c.height = M; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(PE.motif(id), 0, 0, M, M); const px = x.getImageData(0, 0, M, M).data, F = forme_(id);
    const d = new Float32Array(M * M); let x0 = M, x1 = 0, y0 = M, y1 = 0;
    for (let i = 0; i < M * M; i++) if (px[i * 4 + 3] > 110) { d[i] = 99; const a = i % M, b = i / M | 0; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const voir = (i, a, b, p) => { d[i] = a >= 0 && b >= 0 && a < M && b < M ? Math.min(d[i], d[b * M + a] + p) : Math.min(d[i], p); };
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { const i = b * M + a; if (d[i]) { voir(i, a - 1, b, 1); voir(i, a, b - 1, 1); voir(i, a - 1, b - 1, 1.41); voir(i, a + 1, b - 1, 1.41); } }
    for (let b = M - 1; b >= 0; b--) for (let a = M - 1; a >= 0; a--) { const i = b * M + a; if (d[i]) { voir(i, a + 1, b, 1); voir(i, a, b + 1, 1); voir(i, a + 1, b + 1, 1.41); voir(i, a - 1, b + 1, 1.41); } }
    const av = new Float32Array(M * M), ar = new Float32Array(M * M), larg = (F.bord || 5) * ech;
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) {
      const i = b * M + a; if (!d[i]) continue;
      const q = Math.min(1, Math.max(0, d[i] - .6 * ech) / larg), tour = Math.sqrt(q * (2 - q)), u = (a - x0) / Math.max(1, x1 - x0), v = (b - y0) / Math.max(1, y1 - y0);
      let ventre = 0, creux = 0;
      for (const e of F.corps) { const k = 1 - ((u - e.cu) / e.ru) ** 2 - ((v - e.cv) / e.rv) ** 2; if (k <= 0) continue; if (e.h > 0) ventre = Math.max(ventre, e.h * Math.sqrt(k)); else creux = Math.min(creux, e.h * Math.min(1, k * 2.2)); }
      const bas = F.plat * .5 * tour, plein = ventre * Math.min(1, q * 1.15);
      av[i] = Math.max(.004, bas + plein + creux); ar[i] = (bas + plein) * F.dos;
    }
    for (const h of [av, ar]) for (let n = 0; n < 5; n++) { const p = Float32Array.from(h); for (let i = M + 1; i < M * M - M - 1; i++) if (d[i] > 1.5) h[i] = (p[i] * 4 + p[i - 1] + p[i + 1] + p[i - M] + p[i + M]) / 8; }
    const faire = (h, s) => {
      const pos = [], uv = [], ix = [];
      for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { pos.push(a / N - .5, .5 - b / N, s * h[b * M + a]); uv.push(a / N, 1 - b / N); }
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const i = b * M + a; if (!(d[i] || d[i + 1] || d[i + M] || d[i + M + 1])) continue; const B2 = i + 1, C = i + M, D = C + 1; if (s > 0) ix.push(i, C, B2, B2, C, D); else ix.push(i, B2, C, B2, D, C); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
    };
    /* les petits poils de laine au bord, et les points d'où pendront les fils */
    const p = [], cp = [], col = new T.Color(), bords = [];
    for (let b = 1; b < N; b++) for (let a = 1; a < N; a++) {
      const i = b * M + a; if (!d[i] || d[i] > 1.5) continue;
      const nx = d[i - 1] - d[i + 1], ny = d[i + M] - d[i - M], n = Math.hypot(nx, ny) || 1;
      col.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, T.SRGBColorSpace);
      if (b > N * .5) bords.push([a / N - .5, .5 - b / N, col.getHex()]);
      for (let k = 0; k < 2; k++) { const u = a / N - .5 + (Math.random() - .5) / N, v = .5 - b / N + (Math.random() - .5) / N, L = (.005 + Math.random() * .014) * (PE.POISSONS.has(id) ? .55 : 1), w = (Math.random() - .5) * .03; p.push(u, v, 0, u + nx / n * L, v + ny / n * L, w * .6); cp.push(col.r, col.g, col.b, col.r * 1.5, col.g * 1.5, col.b * 1.5); }
    }
    const poils = new T.BufferGeometry(); poils.setAttribute('position', new T.Float32BufferAttribute(p, 3)); poils.setAttribute('color', new T.Float32BufferAttribute(cp, 3));
    return (formes[cle] = { faces: [faire(av, 1), faire(ar, -1)], poils, bords });
  }

  PE.volume = (T, id, tapis, petit) => {
    const f = forme(T, id, petit ? 44 : 96), t = tapis.texture(id), o = new T.Group(), taille = PE.PRISE[id].taille, corps = new T.Group(); o.add(corps);
    const doux = (map, k) => new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 5, alphaTest: .45, side: T.DoubleSide, roughness: METAL[id] ? .32 : .76, metalness: METAL[id] ? .55 : 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: k });
    const mat = doux(t, .13), envers = doux(envs[id] || (envs[id] = revers(id)), .1);
    const geos = f.faces.map((g) => g.clone()), faces = [new T.Mesh(geos[0], mat), new T.Mesh(geos[1], envers)]; corps.add(...faces);
    const poils = new T.LineSegments(f.poils, new T.LineBasicMaterial({ vertexColors: true })); corps.add(poils);
    const laiton = new T.MeshStandardMaterial({ color: 0xd8a84a, metalness: .85, roughness: .28 });
    if (id === 'boite' && !PE.planche2) {   // une vraie boîte, qu'on ne sait pas ouvrir
      faces[0].visible = faces[1].visible = poils.visible = false;
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8a2d4a'; x.fillRect(0, 0, 256, 256); const a = PE.motif(id), n = a.width; x.drawImage(a, n * .2, n * .2, n * .6, n * .6, 0, 0, 256, 256);
      const tb = new T.CanvasTexture(c); tb.colorSpace = T.SRGBColorSpace;
      corps.add(new T.Mesh(new T.BoxGeometry(.64, .6, .42), new T.MeshStandardMaterial({ map: tb, bumpMap: tb, bumpScale: 5, roughness: .7, emissive: 0xffffff, emissiveMap: tb, emissiveIntensity: .13 })));
      for (const [w, h, p] of [[.09, .62, .44], [.66, .09, .44]]) corps.add(new T.Mesh(new T.BoxGeometry(w, h, p), new T.MeshStandardMaterial({ color: 0xd8a83c, roughness: .4, metalness: .4 })));
      for (const s of [-1, 1]) { const n2 = new T.Mesh(new T.TorusGeometry(.085, .025, 8, 18), laiton); n2.position.set(s * .07, .34, 0); n2.rotation.z = s * .5; corps.add(n2); }
    }
    if (id === 'hamecons') for (const [x, y, s] of [[.42, -.04, 1], [.37, -.09, .8], [.44, .04, .9]]) {
      const h = new T.Group(), tige = new T.Mesh(new T.CylinderGeometry(.006, .006, .09, 6), laiton), croc = new T.Mesh(new T.TorusGeometry(.028, .006, 6, 16, 4), laiton); tige.position.y = -.04; croc.position.set(.028, -.085, 0); croc.rotation.z = Math.PI; h.add(tige, croc); h.position.set(x, y, .06); h.scale.setScalar(s); h.rotation.z = (x - .4) * 3; corps.add(h);
    }
    if (id === 'bouton' && !PE.planche2) for (const s of [-1, 1]) { const a = new T.Mesh(new T.TorusGeometry(.355, .038, 12, 56), new T.MeshStandardMaterial({ color: 0xc9873a, roughness: .38 })); a.position.z = s * .04; corps.add(a); }
    corps.scale.setScalar(taille);
    o.userData = { corps, mat, geos, bases: geos.map((g) => Float32Array.from(g.attributes.position.array)), bords: f.bords, poisson: PE.POISSONS.has(id), souple: PE.POISSONS.has(id) || id === 'pieuvre', id };
    o.userData.liberer = () => { geos.forEach((g) => g.dispose()); envers.dispose(); mat.dispose(); };
    return o;
  };
  /* la queue qui ondule, les nageoires qui battent */
  PE.fretiller = (o, t, force) => {
    const u = o.userData; if (!u.souple) return;
    u.geos.forEach((g, k) => {
      const p = g.attributes.position.array, b = u.bases[k];
      for (let i = 0; i < p.length; i += 3) {
        const q = Math.max(0, .62 - b[i]), n = Math.max(0, Math.abs(b[i + 1]) - .09);
        p[i + 2] = b[i + 2] + Math.sin(t * 7 - q * 5.5) * .17 * q * q * force + Math.sin(t * 8 + b[i] * 11) * n * n * 1.6 * force;
        p[i + 1] = b[i + 1] + Math.sin(t * 5 + b[i] * 9) * q * q * .03 * force;
      }
      g.attributes.position.needsUpdate = true;
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
