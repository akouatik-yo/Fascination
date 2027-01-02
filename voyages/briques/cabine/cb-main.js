/* cabine · « fait à la main » : à taille de miette, on découvre que le petit monde est un travail d'atelier.
   Le grain (sable collé, coups de pinceau, peinture écaillée, empreinte de pouce), les touffes de feutrine, les brindilles, les socles de carton
   ondulé, la colle sèche, les allumettes, l'aiguille oubliée ; les bonshommes de bois ; les bêtes ; les fenêtres vues de l'intérieur.
   Tout est fait par programme ; le grain n'agit que quand uMain > 0. */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, GR = R.GR, T = R.THREE, PI = Math.PI;
  const H = CB.main = { doigt: null };

  /* ── le grain, ajouté à toutes les matières du moteur (GR.optRendu.peau) ── */
  CB.PEAU = `uniform sampler2D uGrain; uniform float uMain; uniform vec3 uDoigt;
vec3 peau(vec3 c, vec3 p, inout vec3 n){
  if (uMain < .01) return c;
  vec3 a = abs(n); vec2 u = a.y > .55 ? p.xz : (a.x > a.z ? p.zy : p.xy);
  float fin = texture(uGrain, u * .21).r, trace = texture(uGrain, vec2(u.x * .052 + u.y * .013, u.y * .36)).g, nappe = texture(uGrain, u * .021 + .31).b;
  c *= 1. + uMain * ((fin - .5) * .3 + (trace - .5) * .25 + (nappe - .5) * .22);
  if (n.y > .5 && p.y < 150.) { float s = texture(uGrain, u * .47 + .13).a; c = mix(c, c * 1.28 + .07, smoothstep(.7, .8, s) * uMain * .75); c *= 1. - smoothstep(.31, .2, s) * uMain * .3; }
  float e = texture(uGrain, u * .083 + .57).b + (fin - .5) * .16;
  float ecaille = smoothstep(.795, .81, e), bord = smoothstep(.765, .795, e) * (1. - ecaille);
  c = mix(c, vec3(.8, .66, .47) * (.82 + trace * .36), ecaille * uMain * .68); c *= 1. - bord * uMain * .3;
  vec2 d = vec2(texture(uGrain, u * .075 + vec2(.006, 0.)).b - texture(uGrain, u * .075 - vec2(.006, 0.)).b, texture(uGrain, u * .075 + vec2(0., .006)).b - texture(uGrain, u * .075 - vec2(0., .006)).b);
  n = normalize(n + (a.y > .55 ? vec3(d.x, 0., d.y) : a.x > a.z ? vec3(0., d.y, d.x) : vec3(d.x, d.y, 0.)) * uMain * 3.2);
  if (n.y > .6) { vec2 q = p.xz - uDoigt.xy; q = vec2(q.x * .82 - q.y * .57, q.x * .57 + q.y * .82) * vec2(1., .7); float r = length(q); if (r < uDoigt.z) { float s = sin(r * 7.4 + 1.6 * sin(atan(q.y, q.x) * 2. + r) + fin * 2.4); float f = smoothstep(uDoigt.z, uDoigt.z * .6, r) * uMain; c *= 1. - .26 * smoothstep(.1, .75, s) * f; c += .06 * smoothstep(-.2, -.8, s) * f; } }
  return c;
}
`;
  GR.optRendu = Object.assign({}, GR.optRendu, { peau: CB.PEAU });
  /* un soleil plus bas : des ombres longues (posé avant que le moteur ne se construise) */
  if (GR.PIECE) { const s = GR.PIECE.soleil, v = [-.86, .42, .3], l = Math.hypot(...v); for (let i = 0; i < 3; i++) s[i] = v[i] / l; }

  /* R grain fin · G coups de pinceau · B grandes nappes · A sable */
  function grain() {
    const N = 512, D = new Uint8Array(N * N * 4), h = GR.hasard(19);
    const grille = (n) => { const g = Float32Array.from({ length: n * n }, h); return (x, y) => { const u = x * n / N, v = y * n / N, i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j, s = f * f * (3 - 2 * f), t = k * k * (3 - 2 * k), at = (a, b) => g[((b % n + n) % n) * n + ((a % n + n) % n)]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; };
    const a = grille(170), b = grille(256), c = grille(96), d = grille(12), e = grille(29), f = grille(64), s = grille(200), s2 = grille(120);
    const poils = Float32Array.from({ length: N }, h), ondes = grille(6);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, trait = poils[(y + Math.round(ondes(x, y) * 40)) % N] * .55 + poils[(Math.floor(y / 5) * 5) % N] * .45;
      D[k] = 255 * (a(x, y) * .65 + b(x, y) * .35);
      D[k + 1] = 255 * (trait * .8 + c(x, y) * .2);
      D[k + 2] = 255 * (d(x, y) * .58 + e(x, y) * .3 + f(x, y) * .12);
      D[k + 3] = 255 * (s(x, y) * .6 + s2(x, y) * .4);
    }
    const t = new T.DataTexture(D, N, N, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  (GR.etapesRendu = GR.etapesRendu || []).push({ nom: 'Le travail à la main', rang: 1, fn: (V) => { V.U.uGrain = { value: grain() }; V.U.uMain = { value: .4 }; V.U.uDoigt = { value: new T.Vector3(0, 0, 9) }; } });

  /* ═════════ les petites choses ═════════ */
  const solide = (fn) => { const f = GR.forme(); fn(f); return f.fin(); };
  const FEUTRE = ['#4c8a46', '#68a04a', '#3d7444', '#86ad52', '#a3a24c'], MOUSSE = ['#6f8f3e', '#8aa04c', '#57793a'], LICHEN = ['#a9bd8a', '#c3c99a', '#8faa7c', '#d6c27a'];

  /* une touffe de feutrine : des brins plats, courbés, plantés dans un pâté de colle */
  function touffe(f, h, x, y, z, ht, n, larg = .3) {
    for (let i = 0; i < n; i++) {
      const a = h() * PI * 2, r = h() * ht * .16, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, l = ht * (.5 + h() * .6), p = a + (h() - .5), m = [px + Math.cos(p) * l * .14, y + l * .62, pz + Math.sin(p) * l * .14], c = FEUTRE[Math.floor(h() * FEUTRE.length)];
      f.barre([px, y - .1, pz], m, larg * (.5 + h() * .5), { r2: larg * .38, cotes: 3, couleur: c, trait: false });
      f.barre(m, [px + Math.cos(p) * l * .45, y + l * (.86 + h() * .14), pz + Math.sin(p) * l * .45], larg * .38, { r2: .01, cotes: 3, couleur: GR.ton(c, .18), trait: false });
    }
  }
  const mousse = (f, h, x, y, z, r) => { for (let i = 0; i < 4; i++) { const a = h() * 6.3; f.sphere(r * (.4 + h() * .6), { x: x + Math.cos(a) * r * i * .3, y: y + r * .1, z: z + Math.sin(a) * r * i * .3, ey: .6, bosses: .9, cotes: 9, etages: 5, couleur: MOUSSE[i % 3], trait: false }); } };
  const caillou = (f, h, x, y, z, r) => f.sphere(r, { x, y: y + r * .25, z, ex: 1 + h() * .5, ey: .55 + h() * .3, bosses: .55, cotes: 7, etages: 5, ry: h() * 6, couleur: ['#b9ab9c', '#a89a92', '#c7b8a4'][Math.floor(h() * 3)], trait: false });
  /* un arbre de brindille et de lichen */
  function brindille(f, h, x, y, z, ht) {
    const branche = (a, b, r, prof) => {
      f.barre(a, b, r, { r2: r * .55, cotes: 5, couleur: '#6e4a34', trait: false });
      if (prof <= 0) { for (let i = 0; i < 4; i++) f.sphere(r * 3.4 * (.6 + h() * .7), { x: b[0] + (h() - .5) * r * 8, y: b[1] + (h() - .5) * r * 5, z: b[2] + (h() - .5) * r * 8, bosses: 1, cotes: 8, etages: 5, couleur: LICHEN[Math.floor(h() * 4)], trait: false, souple: .12 }); return; }
      for (let i = 0; i < 3; i++) { const u = .45 + i * .25, o = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], an = h() * 6.3, l = ht * .18 * prof; branche(o, [o[0] + Math.cos(an) * l, o[1] + l * (.5 + h() * .6), o[2] + Math.sin(an) * l], r * .55, prof - 1); }
    };
    f.sphere(ht * .09, { x, y, z, ey: .35, couleur: '#d9c49a', brille: .7, trait: false }); /* la colle */
    branche([x, y - .2, z], [x + (h() - .5) * ht * .15, y + ht * .72, z + (h() - .5) * ht * .15], ht * .04, 2);
  }
  /* la tranche ondulée d'un socle de carton */
  function socle(f, q) {
    const b = q.boite, x0 = b.min[0] - .9, x1 = b.max[0] + .9, z0 = b.min[2] - .9, z1 = b.max[2] + .9, y = q.y, KR = '#b98d58', KR2 = '#d4ac74';
    f.boite(x1 - x0, .14, z1 - z0, { x: (x0 + x1) / 2, y: y + .02, z: (z0 + z1) / 2, couleur: KR, trait: false });
    f.boite(x1 - x0, .14, z1 - z0, { x: (x0 + x1) / 2, y: y + .62, z: (z0 + z1) / 2, couleur: KR2, trait: false });
    const onde = (a, c) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.round(l / .45)); let av = null; for (let i = 0; i <= n; i++) { const p = [a[0] + (c[0] - a[0]) * i / n, y + (i % 2 ? .6 : .18), a[1] + (c[1] - a[1]) * i / n]; if (av) f.barre(av, p, .075, { cotes: 3, couleur: '#9a6f42', trait: false }); av = p; } };
    onde([x0, z1], [x1, z1]); onde([x0, z0], [x1, z0]); onde([x0, z0], [x0, z1]); onde([x1, z0], [x1, z1]);
  }
  const colle = (f, h, x, y, z, r) => { f.sphere(r, { x, y, z, ey: .3, ex: 1.3, bosses: .3, cotes: 10, etages: 5, couleur: '#e6d2a6', brille: .95, trait: false }); f.sphere(r * .4, { x: x + r, y, z: z + r * .3, ey: .35, couleur: '#eedcb4', brille: 1, trait: false }); };
  /* les oublis de l'atelier */
  const OUBLIS = {
    aiguille(f, x, y, z, a) { const p = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + .3, z + Math.sin(a) * u + Math.cos(a) * v]; f.barre(p(-9, 0), p(7, 0), .24, { cotes: 8, couleur: '#d8dde6', brille: 1 }); f.barre(p(7, 0), p(9.6, 0), .24, { r2: .01, cotes: 8, couleur: '#d8dde6', brille: 1 }); f.tore(.55, .16, { x: p(-9.5, 0)[0], y: y + .3, z: p(-9.5, 0)[2], cotes: 12, couleur: '#d8dde6', brille: 1 });
      const fil = []; for (let i = 0; i <= 20; i++) { const u = -9.5 + Math.sin(i * .5) * 3 - i * .15, v = i * .45 * (i % 3 ? 1 : 1.1); fil.push(p(u, v)); } f.tube(fil, .11, { cotes: 5, couleur: '#c8364a' }); },
    poil(f, x, y, z, a) { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([x + Math.cos(a) * (u - .5) * 13, y + .12 + Math.sin(u * PI) * 1.3, z + Math.sin(a) * (u - .5) * 13 + Math.sin(u * 5) * .6]); } f.tube(pts, .09, { cotes: 5, couleur: '#2a1a14' }); },
    allumette(f, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); f.barre([x - c * 3.4, y + .3, z - s * 3.4], [x + c * 2.8, y + .3, z + s * 2.8], .34, { cotes: 4, couleur: '#e4c38d' }); f.sphere(.55, { x: x + c * 3.1, y: y + .36, z: z + s * 3.1, ex: 1.3, ry: -a, couleur: '#c1372c' }); },
    de(f, x, y, z) { f.tour([[1.9, 0], [2.05, .3], [1.75, .5], [1.6, 2.6], [1.2, 3.3], [0, 3.55]], { x, y, z, cotes: 16, couleur: '#cfd5df', brille: 1 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, u = .9 + (i % 5) * .42, r = 1.78 - u * .09; f.sphere(.17, { x: x + Math.cos(a) * r, y: y + u, z: z + Math.sin(a) * r, couleur: '#8d95a5', cotes: 5, etages: 3, trait: false }); } },
    copeau(f, x, y, z, a) { const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30, t = u * 11; pts.push([x + Math.cos(a) * (u * 5 - 2.5) + Math.sin(t) * .3, y + 1 + Math.sin(t) * (1 - u * .4), z + Math.sin(a) * (u * 5 - 2.5) + Math.cos(t) * (1 - u * .4)]); } f.tube(pts, .22, { cotes: 4, couleur: '#e0b27a' }); f.tube(pts.map((p) => [p[0], p[1] + .24, p[2]]), .07, { cotes: 3, couleur: '#c8463c' }); },
    poussiere(f, x, y, z) { const h = GR.hasard(3); for (let i = 0; i < 60; i++) { const v = [h() - .5, h() - .5, h() - .5], l = Math.hypot(...v) || 1, r = 1 + h(); f.barre([x, y + 1, z], [x + v[0] / l * r, y + 1 + v[1] / l * r, z + v[2] / l * r], .035, { cotes: 3, couleur: '#e9dcc4', trait: false }); } f.sphere(.5, { x, y: y + 1, z, bosses: 1, couleur: '#cbbba0' }); },
    epingle(f, x, y, z, c) { f.barre([x, y - .3, z], [x + .2, y + 3.6, z], .13, { cotes: 6, couleur: '#d8dde6', brille: 1 }); f.sphere(.62, { x: x + .2, y: y + 3.9, z, couleur: c, brille: .9 }); }
  };

  /* ── tout ce qu'on sème autour des vues (un seul lot, fixe) ── */
  H.semer = (V, D, vues, libre) => {
    const t = D.table, h = GR.hasard(97), sol = D.sol;
    /* un brin haut ne doit boucher la vue de personne : ni près d'un autre œil, ni dans l'axe de son regard */
    const gene = (x, z, moi) => vues.some((v) => { if (v === moi) return false; const dx = x - v.oeil[0], dz = z - v.oeil[2], l = Math.hypot(dx, dz); if (l < 9) return true; const a = Math.atan2(v.regard[0] - v.oeil[0], v.regard[2] - v.oeil[2]), da = Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a)); return l < 24 && Math.abs(da) < .6; });
    const ok = (x, z, r = .7) => x > t.x0 + 1 && x < t.x1 - 1 && z > t.z0 + 1 && z < t.z1 - 1 && libre(D, x, z, r, r);
    const jungles = vues.filter((v) => v.id === 'herbe');
    const lots = { a: solide((f) => {
      /* partout, clairsemé : touffes, mousses, cailloux de papier mâché */
      for (let i = 0; i < 210; i++) { const x = t.x0 + 2 + h() * (t.x1 - t.x0 - 4), z = t.z0 + 2 + h() * (t.z1 - t.z0 - 4); if (!ok(x, z, 1)) continue; const y = sol(x, z), k = h(); if (k < .55) touffe(f, h, x, y, z, 1 + h() * 1.6, 5, .24); else if (k < .75) mousse(f, h, x, y, z, .6 + h() * .9); else caillou(f, h, x, y, z, .35 + h() * .8); }
      /* les maisons : socle de carton ondulé et pâté de colle */
      for (const q of D.objets) { if (!/maison|boulangerie|chalet|gare|clocher|immeuble|ecole|auberge|mairie/.test(q.modele) || Math.abs(q.y - sol(q.x, q.z)) > 1.5) continue; socle(f, q); colle(f, h, q.boite.max[0] + .9, q.y + .1, q.boite.max[2] + .6, .8 + h() * .5); if (h() < .6) colle(f, h, q.boite.min[0] - .9, q.y + .1, q.boite.max[2] + .2, .5 + h() * .4); }
      /* les arbres de brindilles */
      for (let i = 0, n = 0; i < 300 && n < 16; i++) { const x = t.x0 + 5 + h() * (t.x1 - t.x0 - 10), z = t.z0 + 5 + h() * (t.z1 - t.z0 - 10); if (!ok(x, z, 3.5) || vues.some((v) => Math.hypot(v.oeil[0] - x, v.oeil[2] - z) < 14)) continue; brindille(f, h, x, sol(x, z), z, 8 + h() * 9); n++; }
    }), b: solide((f) => {
      /* autour de chaque vue : une herbe dense sur les côtés, jamais devant le nez, et un oubli de l'atelier */
      const noms = ['aiguille', 'allumette', 'de', 'copeau', 'poil', 'poussiere', 'allumette', 'aiguille']; let n = 0;
      for (const v of vues) {
        if (v.id.startsWith('fenetre') || v.id === 'toit' || v.id === 'vide') continue;
        const a = Math.atan2(v.regard[0] - v.oeil[0], v.regard[2] - v.oeil[2]), en = (da, r) => [v.oeil[0] + Math.sin(a + da) * r, v.oeil[2] + Math.cos(a + da) * r];
        if (v.id !== 'herbe') for (let i = 0; i < 28; i++) {
          const da = (h() < .5 ? -1 : 1) * (.52 + h() * 1.0), r = 5.5 + h() * 12, [x, z] = en(da, r); if (!ok(x, z) || gene(x, z, v)) continue; const y = sol(x, z);
          if (i % 6 === 0) mousse(f, h, x, y, z, .5 + h() * .6); else if (i % 7 === 0) caillou(f, h, x, y, z, .3 + h() * .5); else touffe(f, h, x, y, z, .8 + h() * 2.2, 6, .22);
        }
        for (const [da, r] of [[-.32, 9], [.34, 11], [.14, 14], [-.15, 17]]) { const [x, z] = en(da, r); if (ok(x, z, 2.4)) { OUBLIS[noms[n++ % noms.length]](f, x, sol(x, z), z, a + 1.9); break; } }
      }
      for (let i = 0, k = 0; i < 80 && k < 9; i++) { const x = t.x0 + 4 + h() * (t.x1 - t.x0 - 8), z = t.z1 - 3 - h() * 12; if (ok(x, z, 1.5)) { OUBLIS.epingle(f, x, sol(x, z), z, ['#c1372c', '#e8b030', '#2f7f70', '#3d5a9a'][k % 4]); k++; } }
      /* au bord, une clôture d'épingles et de fil, pour qui a le vertige */
      const vide = vues.find((v) => v.id === 'vide');
      if (vide) { const pts = []; for (let i = -4; i <= 6; i++) { const x = vide.oeil[0] + i * 4.2 + 3, z = t.z1 - 1.2; if (x < t.x0 + 2 || x > t.x1 - 2) continue; const y = sol(x, z); OUBLIS.epingle(f, x, y, z, i % 2 ? '#c1372c' : '#e8d7b0'); pts.push([x + .15, y + 2.9, z]); pts.push([x + 2.2, y + 2.3, z]); } if (pts.length > 2) f.tube(pts, .09, { cotes: 4, couleur: '#c8364a' }); }
    }), d: solide((f) => {
      /* la jungle : elle n'existe que pour qui s'y tient (ailleurs, elle boucherait les autres vues) */
      for (const v of jungles) {
        const a = Math.atan2(v.regard[0] - v.oeil[0], v.regard[2] - v.oeil[2]);
        for (let i = 0; i < 90; i++) {
          const milieu = i % 5 === 0, da = (h() < .5 ? -1 : 1) * (milieu ? h() * .42 : .46 + h() * 1.2), r = 6 + h() * 13, x = v.oeil[0] + Math.sin(a + da) * r, z = v.oeil[2] + Math.cos(a + da) * r; if (!ok(x, z)) continue; const y = sol(x, z);
          touffe(f, h, x, y, z, milieu ? .8 + h() * .9 : Math.abs(da) < .68 ? 2 + h() * 2 : 3.5 + h() * 6, 6, milieu ? .25 : .36); if (i % 11 === 0) mousse(f, h, x + 1, y, z, 1.2);
        }
      }
      if (!jungles.length) touffe(f, h, t.x0 + 3, sol(t.x0 + 3, 0), 0, 1, 3);
    }), c: solide((f) => {
      /* des allumettes sous les rails, près des yeux ; quelques-unes ont gardé leur bout rouge */
      let n = 0;
      for (const voie of D.voies) for (let i = 0; i < voie.pts.length - 1 && n < 420; i++) {
        const p = voie.pts[i], q = voie.pts[i + 1]; if (!vues.some((v) => Math.hypot(v.oeil[0] - p[0], v.oeil[2] - p[2]) < 30)) continue;
        const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, d = 2.9 + h() * .9, e = (h() - .5) * .7, y = p[1] - .72, u = (h() - .5) * .25;
        const a = [p[0] - nx * (d - e) + dx * u, y, p[2] - nz * (d - e) + dz * u], b = [p[0] + nx * (d + e) - dx * u, y, p[2] + nz * (d + e) - dz * u];
        f.barre(a, b, .27, { cotes: 4, couleur: i % 3 ? '#e2c08a' : '#d4ac76', trait: false }); if (i % 5 === 0) f.sphere(.42, { x: b[0], y: b[1] + .04, z: b[2], couleur: '#b8342a', trait: false }); n++;
      }
    }) };
    for (const k in lots) { const l = V.lot('cb:main' + k, { ombre: k === 'a' || k === 'b' }); l.mettre('s', { solide: lots[k] }); if (k === 'd') l.o = Object.assign({}, l.o, { visible: () => H.courante === 'herbe' }); }
    /* l'empreinte du pouce : devant la gare, ou au milieu */
    const vg = vues.find((v) => v.id === 'gare') || vues[0];
    if (vg) V.U.uDoigt.value.set(vg.oeil[0] * .55 + vg.regard[0] * .45 + 3, vg.oeil[2] * .55 + vg.regard[2] * .45, 7.5);
    V.ombresSales = true;
  };

  /* ═════════ les bonshommes de bois peint, à la place des cartons ═════════ */
  const ROBES = ['#b23a48', '#2f6f8f', '#3f7a4a', '#c98a2e', '#6a4a8a', '#8a5236', '#2f4060', '#b0566e'];
  const corps = {}, bras = {};
  function modele(k) {
    if (corps[k]) return corps[k];
    const c = ROBES[k % 8], fantome = k === 8;
    return (corps[k] = solide((f) => {
      if (fantome) { f.tour([[1.15, 0], [.85, .6], [.75, 1.8], [.95, 2.7], [.8, 3.4], [0, 3.8]], { cotes: 10, couleur: '#f4efe4' }); for (const s of [-1, 1]) f.sphere(.13, { x: s * .27, y: 3, z: .84, couleur: '#1d1420', trait: false }); return; }
      f.cylindre(1.05, .95, .22, { cotes: 9, couleur: '#c9a064' });
      f.tour([[.82, .2], [.9, .45], [.55, 1.6], [.48, 2.05], [.34, 2.3], [0, 2.3]], { cotes: 9, couleur: c, brille: .35 });
      f.tore(.56, .09, { y: 1.52, cotes: 9, tube: 4, couleur: k % 2 ? '#e8c46a' : '#3a2a22' });
      for (let i = 0; i < 3; i++) f.sphere(.09, { y: 1.75 + i * .2, z: .55 - i * .055, cotes: 5, etages: 3, couleur: '#f6e3b4', trait: false });
      f.sphere(.68, { y: 2.88, cotes: 10, etages: 7, couleur: ['#f3cfa6', '#e8b88a', '#c98d62', '#f6dcc0'][k % 4], brille: .3 });
      for (const s of [-1, 1]) { f.sphere(.085, { x: s * .22, y: 2.94, z: .64, cotes: 5, etages: 3, couleur: '#2a1a14', trait: false }); f.sphere(.13, { x: s * .4, y: 2.72, z: .54, ez: .4, cotes: 6, etages: 3, couleur: '#e89080', trait: false }); }
      f.sphere(.11, { y: 2.8, z: .69, cotes: 5, etages: 3, couleur: '#e0a080', trait: false });
      const chap = ROBES[(k + 3) % 8];
      if (k % 4 === 0) { f.cylindre(.86, .86, .1, { y: 3.32, cotes: 10, couleur: '#d9b25a' }); f.sphere(.55, { y: 3.4, cotes: 9, etages: 5, demi: true, couleur: '#d9b25a' }); f.tore(.54, .08, { y: 3.46, cotes: 9, tube: 4, couleur: chap }); }
      else if (k % 4 === 1) { f.cylindre(.5, .55, .55, { y: 3.35, cotes: 14, couleur: chap }); f.cylindre(.72, .72, .08, { y: 3.35, cotes: 14, couleur: chap }); }
      else if (k % 4 === 2) { f.sphere(.72, { y: 3.06, cotes: 10, etages: 6, demi: true, ey: .85, couleur: chap }); f.sphere(.2, { y: 3.72, cotes: 6, etages: 4, bosses: 1, couleur: '#f6e3b4' }); }
      else { f.sphere(.73, { y: 2.96, z: -.1, cotes: 10, etages: 6, demi: true, couleur: '#6e4526', bosses: .5 }); f.sphere(.36, { y: 3.35, z: -.55, cotes: 8, etages: 5, couleur: '#6e4526', bosses: .5 }); }
    }));
  }
  const bra = (k) => bras[k] || (bras[k] = solide((f) => { f.barre([0, 0, 0], [0, -1.05, 0], .17, { r2: .13, cotes: 5, couleur: k === 8 ? '#f4efe4' : ROBES[k % 8] }); f.sphere(.19, { y: -1.12, cotes: 6, etages: 4, couleur: k === 8 ? '#f4efe4' : '#f3cfa6' }); }));
  const poupees = new Map(); let volume = false;
  const genre = (nom) => { if (/fantome/.test(nom || '')) return 8; let n = 0; for (const c of String(nom)) n = (n * 31 + c.charCodeAt(0)) % 997; return n % 8; };
  H.poupees = (V, voisins, oui) => {
    volume = oui; const Mo = V.mobile;
    if (!oui) { for (const [k, p] of poupees) { Mo.oter('cbp' + k); Mo.oter('cbg' + k); Mo.oter('cbd' + k); for (const o of p.os) Mo.rendre(o); const q = voisins.get(k); if (q) V.cartons.bouger(k, { h: q.h }); } poupees.clear(); }
  };
  function habiter(V, voisins, t, oeil) {
    const Mo = V.mobile;
    for (const [k, q] of voisins) {
      let p = poupees.get(k);
      if (!p) { if (poupees.size >= 60) continue; const g = genre(q.nom); p = { os: [Mo.os(), Mo.os(), Mo.os()], ph: Math.random() * 6 }; Mo.mettre('cbp' + k, { solide: modele(g), os: p.os[0] }); Mo.mettre('cbg' + k, { solide: bra(g), os: p.os[1] }); Mo.mettre('cbd' + k, { solide: bra(g), os: p.os[2] }); poupees.set(k, p); V.cartons.bouger(k, { h: .001 }); }
      const ech = (q.h || 4) / 4, saut = q.s ? Math.abs(Math.sin(t * 7 + p.ph)) * q.s * .9 : 0, proche = Math.hypot(oeil.x - q.x, oeil.z - q.z);
      const ry = proche < 45 ? Math.atan2(oeil.x - q.x, oeil.z - q.z) + Math.sin(t * .5 + p.ph) * .25 : p.ph + Math.sin(t * .31 + p.ph) * .6;
      const m = GR.matrice({ x: q.x, y: q.y + saut, z: q.z, ry, rz: Math.sin(t * 1.4 + p.ph) * .035, ech });
      /* quelqu'un juste sous le nez boucherait la vue */
      if (proche < 7 && oeil.y - q.y < 12) { for (const o of p.os) Mo.cacher(o); continue; }
      Mo.poser(p.os[0], m);
      const salue = q.s > 0, fant = genre(q.nom) === 8;
      for (const s of [-1, 1]) Mo.poser(p.os[s < 0 ? 1 : 2], GR.composer(m, GR.matrice({ x: s * (fant ? .8 : .62), y: fant ? 2.3 : 2.15, z: 0, rz: s > 0 && salue ? 2.5 + Math.sin(t * 9 + p.ph) * .45 : s * (.28 + Math.sin(t * 1.4 + p.ph) * .06) })));
    }
    for (const [k, p] of poupees) if (!voisins.has(k)) { Mo.oter('cbp' + k); Mo.oter('cbg' + k); Mo.oter('cbd' + k); for (const o of p.os) Mo.rendre(o); poupees.delete(k); }
  }

  /* ═════════ les bêtes de la jungle ═════════ */
  let betes = null;
  function batir(V) {
    const Mo = V.mobile, mk = (cle, s) => { const os = Mo.os(); Mo.mettre(cle, { solide: s, os }); Mo.cacher(os); return os; };
    const NOIR = '#241820';
    const coccinelle = solide((f) => { f.sphere(2.1, { y: .9, ex: 1.15, demi: true, ey: .8, cotes: 20, etages: 10, couleur: '#d0342c', brille: .9 }); f.sphere(1.05, { x: 2.3, y: 1.1, couleur: NOIR, brille: .7 }); f.barre([-2.3, 1.9, 0], [2, 2.5, 0], .09, { couleur: NOIR });
      for (const [x, z] of [[-1.1, -1], [.5, -1.3], [-.4, .2], [-1.2, 1.1], [.7, 1.1]]) f.sphere(.42, { x, y: 2.25 - Math.abs(z) * .3, z, ey: .35, couleur: NOIR, trait: false });
      for (const s of [-1, 1]) { f.sphere(.34, { x: 3.1, y: 1.5, z: s * .45, couleur: '#fff4e0' }); f.sphere(.17, { x: 3.4, y: 1.5, z: s * .45, couleur: NOIR, trait: false }); f.barre([2.8, 2, s * .35], [3.9, 3.5, s * 1], .07, { couleur: NOIR }); f.sphere(.24, { x: 3.9, y: 3.5, z: s, couleur: '#ffd27a', lueur: 1 }); } });
    const patte = solide((f) => { f.barre([0, 0, 0], [0, -.35, .9], .16, { cotes: 5, couleur: NOIR }); f.barre([0, -.35, .9], [0, -1.15, 1.25], .14, { cotes: 5, couleur: NOIR }); });
    const anneau = (k) => solide((f) => { f.sphere(1.15, { y: 1.15, bosses: .25, cotes: 14, etages: 9, couleur: k % 2 ? '#8fbf4a' : '#a8d058', brille: .25 }); for (const s of [-1, 1]) f.sphere(.32, { y: .25, z: s * .6, couleur: '#5a3a28', trait: false }); if (!k) { for (const s of [-1, 1]) { f.sphere(.33, { x: .9, y: 1.5, z: s * .45, couleur: '#fff4e0' }); f.sphere(.17, { x: 1.18, y: 1.5, z: s * .45, couleur: NOIR, trait: false }); f.barre([.3, 2.1, s * .4], [.8, 3.2, s * .75], .07, { couleur: NOIR }); f.sphere(.22, { x: .8, y: 3.2, z: s * .75, couleur: '#e85a6a' }); } } });
    betes = { cocc: mk('cb-cocc', coccinelle), pattes: [0, 1, 2, 3, 4, 5].map((i) => mk('cb-patte' + i, patte)), chenille: [0, 1, 2, 3, 4, 5].map((i) => mk('cb-chen' + i, anneau(i))), dehors: false };
  }
  function animerBetes(V, D, vue, t) {
    if (!vue || (vue.id !== 'herbe' && vue.id !== 'ciel')) { if (betes && betes.dehors) { for (const o of [betes.cocc, ...betes.pattes, ...betes.chenille]) V.mobile.cacher(o); betes.dehors = false; } return; }
    if (!betes) batir(V); betes.dehors = true;
    const Mo = V.mobile, a = Math.atan2(vue.regard[0] - vue.oeil[0], vue.regard[2] - vue.oeil[2]);
    const en = (da, r) => { const x = vue.oeil[0] + Math.sin(a + da) * r, z = vue.oeil[2] + Math.cos(a + da) * r; return [x, x > D.table.x0 && x < D.table.x1 && z > D.table.z0 && z < D.table.z1 ? D.sol(x, z) : D.table.y, z]; };
    /* la coccinelle traverse devant nous, s'arrête, nous regarde, repart */
    const c = (t * .055) % 2, u = c < 1 ? c : 2 - c, arret = Math.min(1, Math.max(0, (u - .4) / .2)), v = u < .4 ? u : u < .6 ? .4 + arret * .02 : u - .18;
    const p = en(-.62 + v * 1.5, 9), q = en(-.62 + (v + .02) * 1.5, 9);
    let cap = Math.atan2(-(q[2] - p[2]), q[0] - p[0]) + (c < 1 ? 0 : PI);
    if (u >= .4 && u < .6) cap = Math.atan2(-(vue.oeil[2] - p[2]), vue.oeil[0] - p[0]);
    const m = GR.matrice({ x: p[0], y: p[1] + Math.abs(Math.sin(t * 8)) * .12, z: p[2], ry: cap, ech: .78 });
    Mo.poser(betes.cocc, m);
    betes.pattes.forEach((o, i) => { const s = i < 3 ? 1 : -1; Mo.poser(o, GR.composer(m, GR.matrice({ x: -1.4 + (i % 3) * 1.4, y: 1.15, z: s * 1.2, ry: (s < 0 ? PI : 0) + Math.sin(t * 8 + i * 2) * .25 }))); });
    betes.chenille.forEach((o, i) => { const w = (t * .02) % 1, d = .75 - w * 1.5 + i * .12, r = en(d, 13.5), s = en(d - .03, 13.5), on = Math.max(0, Math.sin(t * 3 - i * .9)); Mo.poser(o, GR.matrice({ x: r[0], y: r[1] + on * .7, z: r[2], ry: Math.atan2(-(s[2] - r[2]), s[0] - r[0]), ech: .9 - i * .04 })); });
  }

  H.image = (V, D, voisins, vue, t, oeil) => { if (volume) habiter(V, voisins, t, oeil); animerBetes(V, D, volume ? vue : null, t); };

  /* ═════════ à la fenêtre, vue de l'intérieur ═════════ */
  H.fenetre = (V, vue, aspect) => {
    const dx = vue.regard[0] - vue.oeil[0], dy = vue.regard[1] - vue.oeil[1], dz = vue.regard[2] - vue.oeil[2], ry = Math.atan2(-dx, -dz), rx = Math.atan2(dy, Math.hypot(dx, dz));
    const d = 5, hh = d * Math.tan(vue.champ * PI / 360), w = hh * aspect, ox = w * .8, oh = hh * .74;
    const s = solide((f) => {
      const MUR = '#7c4a38', BOIS = '#9a5e32', CLAIR = '#c08a4e', Z = -d;
      for (const [x, y, l, h] of [[0, hh * 2.4, w * 7, hh * 3], [0, -hh * 2.4, w * 7, hh * 3], [-(ox + w * 1.6), 0, w * 3.2, hh * 2], [ox + w * 1.6, 0, w * 3.2, hh * 2]]) f.boite(l, h, .2, { x, y, z: Z - .15, couleur: MUR, motif: 'papier', centre: true, trait: false });
      for (const y of [oh + .14, -oh - .14]) f.boite(ox * 2 + .6, .28, .34, { y, z: Z, couleur: BOIS, motif: 'boisx', centre: true, biseau: .05 });
      for (const x of [-ox - .14, ox + .14]) f.boite(.28, oh * 2 + .3, .34, { x, z: Z, couleur: BOIS, motif: 'boisy', centre: true, biseau: .05 });
      f.boite(ox * 2 + 1.1, .2, 1.1, { y: -oh - .36, z: Z + .35, couleur: CLAIR, motif: 'boisx', biseau: .05 });
      f.barre([-ox - .7, oh + .32, Z + .35], [ox + .7, oh + .32, Z + .35], .07, { cotes: 8, couleur: '#d9a94a', brille: .9 }); for (const x of [-1, 1]) f.sphere(.14, { x: x * (ox + .7), y: oh + .32, z: Z + .35, couleur: '#d9a94a', brille: 1 });
      for (const c of [-1, 1]) for (let i = 0; i < 7; i++) {
        const u = i / 6, haut = [c * (ox - .05 - u * ox * .3), oh + .3, Z + .34 + (i % 2) * .14], nœud = [c * (ox + .02 - u * .22), -oh * .25, Z + .42 + (i % 2) * .1], bas = [c * (ox + .12 - u * ox * .16), -oh + .05, Z + .34 + (i % 2) * .14], col = i % 2 ? '#b03a50' : '#c9566a';
        f.barre(haut, nœud, .17, { r2: .09, cotes: 7, couleur: col, trait: false }); f.barre(nœud, bas, .09, { r2: .18, cotes: 7, couleur: col, trait: false });
      }
      for (const c of [-1, 1]) f.tore(.2, .07, { x: c * (ox - .08), y: -oh * .25, z: Z + .46, axe: 'z', couleur: '#e8c46a', brille: .8 });
      /* sur l'appui : un pot de fleurs, une tasse qui fume */
      const yb = -oh - .16;
      f.tour([[.17, 0], [.25, .42], [.28, .42], [.28, .5], [0, .5]], { x: ox * .74, y: yb, z: Z + .5, cotes: 14, couleur: '#b8643c' }); for (let i = 0; i < 5; i++) { const a = -.9 + i * .45, l = .55 + (i % 2) * .3; f.barre([ox * .74, yb + .5, Z + .5], [ox * .74 + Math.sin(a) * l, yb + .5 + Math.cos(a) * l, Z + .5], .025, { couleur: '#4f8f4a' }); f.sphere(.12, { x: ox * .74 + Math.sin(a) * l, y: yb + .5 + Math.cos(a) * l, z: Z + .52, couleur: ['#f4c04a', '#fff0da', '#d8506a'][i % 3] }); }
      f.tour([[.14, 0], [.2, .34], [0, .34]], { x: -ox * .66, y: yb, z: Z + .55, cotes: 14, couleur: '#3d7a8a', brille: .6 }); f.tore(.1, .03, { x: -ox * .66 + .24, y: yb + .18, z: Z + .55, axe: 'z', couleur: '#3d7a8a' });
      /* dedans : le dossier d'une chaise, une lampe pendue */
      const cx = -ox * .93, cz = Z + 1.7, cy = -hh * .68;
      for (const k of [-1, 1]) f.cylindre(.09, .11, hh * 1.2, { x: cx + k * .55, y: cy - hh * .75, z: cz, cotes: 8, couleur: '#6e3c1e', motif: 'boisy' }); for (let i = 0; i < 3; i++) f.boite(1.25, .2, .1, { x: cx, y: cy - .1 + i * .28, z: cz, couleur: '#8a4e28', biseau: .04 }); for (const k of [-1, 1]) f.sphere(.14, { x: cx + k * .55, y: cy + hh * .47, z: cz, couleur: '#6e3c1e' });
      f.barre([ox * .5, hh * 1.3, Z + 1.1], [ox * .5, oh + .15, Z + 1.1], .025, { couleur: '#2a1a14' }); f.cylindre(.5, .14, .36, { x: ox * .5, y: oh - .2, z: Z + 1.1, cotes: 14, couleur: '#2f6b5c' }); f.sphere(.15, { x: ox * .5, y: oh - .24, z: Z + 1.1, couleur: '#ffd27a', lueur: 1 });
    });
    const o = vue.oeil, lot = V.lot('cb:fen-' + vue.id, { ombre: false });
    lot.mettre('f', { solide: s, m: GR.matrice({ x: o[0], y: o[1], z: o[2], rx, ry }) });
    lot.o = Object.assign({}, lot.o, { visible: () => H.courante === vue.id });
    return lot;
  };
})(typeof window !== 'undefined' ? window : globalThis);
