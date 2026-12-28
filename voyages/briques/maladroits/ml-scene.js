/* Les maladroits — ml-scene.js : le petit théâtre (three.js).
 *  ML.scene(canvas, { decor:'table', qualite:2, dpr }) → scene
 *    taille(l, h, dpr) · ajouter(plan, { rang, vedette, index, teinte, graine }) → figurine · retirer(f) · figurines
 *    camera({ mode:'vedette'|'fratrie'|'libre', x, y, z, large, haut (degrés), cote (degrés), vite }) : tout est facultatif, tout glisse en douceur ;
 *           sans x, la caméra suit d'elle-même (la vedette, ou toute la fratrie) ; `coupe:1` saute sans glisser
 *    decor(id) · image(t, dt) (secondes) · toucher(px, py) → { figurine, piece, x, y } | null · versEcran(x, y, rang) → { x, y } (pixels CSS)
 *    qualite(n) : 0 sobre … 3 fine · ruban(bool) · mesures() → { appels, triangles, cpu (ms) } · pret → promesse · detruire()
 *    trace(figurine, x, force), bouffee(figurine, x, y, force) : pour les chocs (figurine.choc le fait déjà si on lui donne x et y)
 *  Le rang 0 est devant. Chaque rang est une piste parallèle, plus loin dans la profondeur, décalée pour que tous se voient (`options.placement(rang, nombre, aspect) → [dx, dz]` pour en changer).
 *  ML.vignette(plan, taille, { teinte, index, fond }) → canvas (se remplit dès que les images sont prêtes ; canvas.pret est une promesse) */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), RAD = Math.PI / 180;

  // ——— images : data URI si ml-images.js est là, sinon le fichier
  const cache = new Map();
  const image = (nom) => {
    if (cache.has(nom)) return cache.get(nom);
    const p = new Promise((ok, non) => { const im = new Image(); let t = setTimeout(() => non(new Error('image ' + nom)), 12000); im.onload = () => { clearTimeout(t); (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => ok(im)); }; im.onerror = () => { clearTimeout(t); non(new Error('image ' + nom)); }; im.src = (ML.images && ML.images[nom]) || (ML.dossierImages || 'images/') + 'ml-' + nom + '.webp'; });
    p.catch(() => {}); cache.set(nom, p); return p;
  };
  ML.image = image;
  const source = (T) => { const tx = new Map(); return { image, aImage: (n) => !!(ML.images && ML.images[n]), textures: (nom) => { if (!tx.has(nom)) tx.set(nom, image(nom).then((im) => { const t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; })); return tx.get(nom); }, jeter: () => { for (const p of tx.values()) p.then((t) => t.dispose(), () => {}); tx.clear(); } }; };

  function regler(T, r) { r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.80; r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; }

  ML.scene = function (canvas, options) {
    const T = g.THREE, o = options || {};
    const rendu = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.garder }); regler(T, rendu); rendu.setClearColor(0x140a05, 1); rendu.info.autoReset = false;
    const sc = source(T), monde = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 260);
    let l = 1, h = 1, dpr = 1, niveau = o.qualite == null ? 2 : o.qualite, perdu = false, taille = null;
    sc.hauteurPx = () => h * dpr;
    const env = ML.environnement(T, rendu); monde.environment = env.texture; monde.environmentIntensity = 0.55;
    const A = ML.figurines.atelier(T, sc);
    let D = null; let idDecor = 'table'; const poserDecor = (id) => { idDecor = ML.decors[id] ? id : 'table'; if (D) { monde.remove(D.groupe); D.detruire(); } D = (ML.decors[id] || ML.decors.table)(T, sc); monde.add(D.groupe); return D.charger(); };
    let pret = poserDecor(o.decor || 'table');
    const yeux = ML.yeux.rendu(T, D.lumiere, 48, { brins: 620 }); monde.add(yeux.groupe); sc.textures('mat-feutre-creme').then((t) => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; yeux.feutre(t); });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; }); canvas.addEventListener('webglcontextrestored', () => { perdu = false; });

    const F = [], rangs = Object.assign({ ecart: 9.2 }, o.rangs), placeDorigine = o.placement;
    // la photo de famille : quatre devant et quatre derrière en paysage, deux par deux en portrait ; chacun garde sa piste et son trait de craie
    const place = (r) => { if (o.placement) return o.placement(r, F.length, l / h); const e = rangs.ecart, n = F.reduce((m, f) => Math.max(m, f.rang), 0) + 1; if (n <= 1) return [0, 0];
      if (l / h < 0.9) return [(r % 2) * e, -(r % 2) * 5 - Math.floor(r / 2) * 12.5];
      const k = n <= 5 ? n : Math.ceil(n / 2), a = r % k, b = Math.floor(r / k); return [a * e + b * e * 0.5, -a * 2.2 - b * 15]; };
    const dz = (f) => (f.zLibre != null ? f.zLibre : place(f.rang)[1]), dx = (f) => (f.xLibre != null ? f.xLibre : place(f.rang)[0]);
    const ctx = { dx, dz };

    // ——— caméra : ce qu'on vise, et ce qu'on montre
    const vue = { mode: 'vedette', x: null, y: 4.1, z: 0, large: 19.5, haut: 7, cote: -7 }, but = Object.assign({}, vue), act = Object.assign({}, vue, { x: 0 }); let raide = 3.2, premiere = true, fixe = null;
    function camera(c) { if (!c) return Object.assign({}, but); if (c.mode && c.mode !== but.mode) { fixe = null; but.mode = c.mode; Object.assign(but, { x: null }, c.mode === 'fratrie' ? { y: null, z: null, large: null, haut: null, cote: null } : { y: 4.1, z: 0, large: 19.5, haut: 7, cote: -7 }); } for (const k of ['bas', 'dessus']) if (c[k] != null) but[k] = +c[k]; if (c.departs) but.departs = c.departs.slice(); for (const k of ['x', 'z', 'large']) if (c[k] === null) but[k] = null; for (const k of ['x', 'y', 'z', 'large', 'haut', 'cote']) if (c[k] != null) but[k] = +c[k]; if (c.vite != null) raide = c.vite; if (c.coupe) premiere = true; return Object.assign({}, but); }
    function placer(dt) {
      const asp = l / h, por = asp < 0.9, n = F.reduce((m, f) => Math.max(m, f.rang), 0), w = Object.assign({}, but);
      let zA = 0, zB = 0;
      // sans consigne de place, la caméra suit la vedette, ou garde toute la fratrie dans le cadre
      if (but.x == null && w.mode !== 'fratrie') { const f = F.find((q) => q.vedette) || F[0]; if (f) { const b = f.boite(); w.x = (b.x0 + b.x1) / 2 + dx(f); } else w.x = act.x; }
      let fov = por ? 30 : 23;
      if (w.mode === 'fratrie' && !por) {
        // PAYSAGE : on ajuste sur la projection réelle, pour que tout tienne entre la ligne du haut et les boutons, sur toute la largeur
        const th = but.haut == null ? 31 : but.haut, ph = but.cote == null ? 8 : but.cote, pts = []; let z0 = 0, z1 = 0;
        for (const f of F) { const b = f.boite(), c2 = (b.x0 + b.x1) / 2 + dx(f), q = dz(f), y1 = Math.min(b.y1, 7.6); z0 = Math.min(z0, q); z1 = Math.max(z1, q); pts.push([c2 - 4.4, 0, q + 2], [c2 + 8.5, 0, q + 2], [c2 - 3.6, y1, q], [c2 + 3.6, y1, q]); }
        for (const xs of but.departs || [0]) pts.push([xs - 6, 0, z1], [xs + 12, 0, 0], [xs - 3, 0, z0]);
        fov = 17; const ty = 2.5; let large = but.large == null ? Math.max(30, act.large || 60) : but.large, tx = but.x, tz = but.z;
        if (but.large == null || but.x == null || but.z == null) {
          const sth = Math.sin(th * RAD), cth = Math.cos(th * RAD), sph = Math.sin(ph * RAD), cph = Math.cos(ph * RAD), haut2 = (but.dessus || 0), bas2 = h - (but.bas || 0), rw = l - 36, rh = Math.max(80, bas2 - haut2);
          let X = 0, Z = 0; for (const q of pts) { X += q[0]; Z += q[2]; } X /= pts.length || 1; Z /= pts.length || 1; large = 70;
          camF.fov = fov; camF.aspect = asp; camF.near = 1; camF.far = 2000; camF.updateProjectionMatrix();
          for (let it = 0; it < 7; it++) {
            const d = large / 2 / Math.tan(fov * RAD / 2) / asp; camF.position.set(X + sph * cth * d, ty + sth * d, Z + cph * cth * d); camF.lookAt(X, ty, Z); camF.updateMatrixWorld();
            let a = 1e9, b2 = -1e9, c = 1e9, e = -1e9; for (const q of pts) { V.set(q[0], q[1], q[2]).project(camF); const px = (V.x + 1) / 2 * l, py = (1 - V.y) / 2 * h; a = Math.min(a, px); b2 = Math.max(b2, px); c = Math.min(c, py); e = Math.max(e, py); }
            const pc = l / large, ex = (a + b2) / 2 - l / 2, ey = (c + e) / 2 - (haut2 + bas2) / 2;
            X += cph * ex / pc + sph * ey / pc / sth; Z += -sph * ex / pc + cph * ey / pc / sth; large *= borne(Math.max((b2 - a) / rw, (e - c) / rh), 0.6, 1.7);
          }
          if (but.large == null) w.large = large; if (but.x == null) w.x = X; if (but.z == null) w.z = Z;
        }
        w.y = ty; w.haut = th; w.cote = ph; zA = z1; zB = z0;
      } else if (w.mode === 'fratrie') {
        // toutes les pistes dans le cadre, vues de trois quarts en hauteur. On cadre ce que l'écran montre vraiment :
        // u = horizontale de l'écran, v = verticale de l'écran (cm), pour chaque coureur et pour la ligne de départ
        const th = but.haut == null ? (por ? 46 : 37) : but.haut, ph = but.cote == null ? (por ? 9 : 29) : but.cote, sth = Math.sin(th * RAD), cth = Math.cos(th * RAD), sph = Math.sin(ph * RAD), cph = Math.cos(ph * RAD);
        let z0 = 0, z1 = 0, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, tete = -1e9, premierZ = true;
        const voir = (x, y, z) => { const u = x * cph - z * sph, v = y * cth - (x * sph + z * cph) * sth; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); };
        for (const f of F) { const b = f.boite(), c2 = (b.x0 + b.x1) / 2 + dx(f), q = dz(f); if (premierZ) { z0 = z1 = q; premierZ = false; } z0 = Math.min(z0, q); z1 = Math.max(z1, q); tete = Math.max(tete, c2 * cph - q * sph);
          voir(c2 - 4.6, 0, q + 1.5); voir(c2 + 4.6, 0, q + 1.5); voir(c2 - 3.6, Math.min(b.y1, 8.5), q); voir(c2 + 3.6, Math.min(b.y1, 8.5), q); }
        if (premierZ) voir(0, 0, 0);
        voir(por ? -5 : -7, 0, z1 + 1); voir(por ? 9 : 10, 0, z0);
        const prof = z1 - z0, utile = Math.max(0.5, (h - (but.bas || 0) - (but.dessus || 0)) / h);
        const lV = (v1 - v0) * asp / utile * (por ? 1.02 : 0.98), lU = u1 - u0 + 1;
        const lMax = Math.max(lV, por ? 42 : 96);
        if (but.large == null) w.large = Math.max(lV, Math.min(lMax, lU));
        let uc = (u0 + u1) / 2, vc = (v0 + v1) / 2; if (lU > w.large) uc = Math.min(u1 - w.large / 2 + 0.5, Math.max(uc, tete + 6 - w.large / 2));
        const ty = but.y == null ? 2.0 : but.y, bb = (ty * cth - vc) / sth + prof * 0.03;
        if (but.x == null) w.x = uc * cph + bb * sph;
        if (but.z == null) w.z = -uc * sph + bb * cph;
        w.y = ty; w.haut = th; w.cote = ph; zA = z1; zB = z0; fov = por ? 22 : 17;
      }
      else if (por && c_defaut(but)) { w.large = 16.4; w.y = 3.6; w.haut = 10; }
      if (w.cote == null) w.cote = -7; if (w.z == null) w.z = 0; if (w.large == null) w.large = 19.5; if (w.y == null) w.y = 4.1; if (w.haut == null) w.haut = 7;
      const k = premiere ? 1 : 1 - Math.exp(-dt * raide); for (const q of ['x', 'y', 'z', 'large', 'haut', 'cote']) act[q] += (w[q] - act[q]) * k; premiere = false;
      cam.fov = fov; cam.aspect = asp; const d = act.large / 2 / Math.tan(cam.fov * RAD / 2) / asp;
      const ch = Math.cos(act.haut * RAD), t = o.immobile ? 0 : temps, rx = Math.sin(t * 0.23) * 0.35, ry = Math.sin(t * 0.17 + 1) * 0.22;   // la main qui tient la caméra respire
      V.set(act.x, act.y, act.z); cam.position.set(act.x + Math.sin((act.cote + rx) * RAD) * ch * d, act.y + Math.sin((act.haut + ry) * RAD) * d, act.z + Math.cos(act.cote * RAD) * ch * d); cam.position.y = Math.max(0.8, cam.position.y);
      cam.near = Math.max(0.5, d * 0.2); cam.far = d + 230; cam.lookAt(V); const dec = w.mode === 'fratrie' && !por ? 0 : ((but.bas || 0) - (but.dessus || 0)) / 2; decal += (dec - decal) * k; if (Math.abs(decal) > 0.5) cam.setViewOffset(l, h, 0, decal, l, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      if (D.soleilHaut) D.soleilHaut(w.mode === 'fratrie' ? 1 - Math.exp(-dt * 2) : 0, w.mode === 'fratrie' ? 1 : 0);
      D.cadre(act.x, Math.min(act.large * 0.56 + 2, 44), zA + 4, zB - 5); if (D.profondeur) D.profondeur(zB); if (D.flou) D.flou(act.z, w.mode === 'fratrie' ? 14 + (zA - zB) * 0.7 : 6);
    }
    const c_defaut = (b) => b.mode === 'vedette' && b.large === 19.5;
    const camF = new T.PerspectiveCamera(17, 1, 1, 2000), V = new T.Vector3(); let decal = 0, temps = 0, cpu = 0, der = { appels: 0, triangles: 0 };

    const S = {
      THREE: T, rendu, monde, cam, atelier: A, figurines: F, rangs, vue: act, get decorActif() { return D; }, get decorId() { return idDecor; },
      placement(fn) { o.placement = fn || placeDorigine; },
      sansDessin(t, dt) { temps = t; placer(dt); for (const f of F) f.pas(t, dt, ctx); }, get pret() { return pret; },
      taille(L, H, d) { taille = [Math.max(1, L), Math.max(1, H), d || g.devicePixelRatio || 1]; if (l === 1 && h === 1) appliquer(); },
      ajouter(plan, q) { q = q || {}; const f = A.figurine(plan, q); f.vedette = !!q.vedette; F.push(f); monde.add(f.groupe); const c0 = f.choc; f.choc = (piece, imp, x, y, glisse) => { c0(piece, imp); const k = f.dernierChoc.f; if (x != null && k > 0.10) { const X = x + dx(f), Z = dz(f) + ((plan.pieces[f.dernierChoc.i] || {}).cote || 0) * 0.9; if (k > 0.22) D.bouffee(X, y || 0, Z, k); if (D.trace) D.trace(X, Z, 0.5 + k * 0.9 + borne(Math.abs(glisse || 0), 0, 1.5), 0.45 + k * 0.4, 0.25 + k * 0.6); } }; return f; },
      retirer(f) { const i = F.indexOf(f); if (i >= 0) { F.splice(i, 1); f.detruire(); } },
      camera, decor(id) { pret = poserDecor(id); for (const m of [yeux.capsules.material, yeux.paupieres.material]) for (const k in D.lumiere) if (m.uniforms[k]) m.uniforms[k] = D.lumiere[k]; return pret; },
      ruban(v, z, x1) { D.ruban && D.ruban(v, z == null ? 3.4 : z, x1); },
      trace(f, x, force) { D.trace && D.trace(x + dx(f), dz(f), 0.8, 0.5, force); }, bouffee(f, x, y, force) { D.bouffee && D.bouffee(x + dx(f), y, dz(f), force); },
      qualite(n) { if (n == null) return niveau; niveau = borne(n | 0, 0, 3); D.soleil.shadow.mapSize.setScalar([768, 1024, 1536, 2048][niveau]); if (D.soleil.shadow.map) { D.soleil.shadow.map.dispose(); D.soleil.shadow.map = null; } if (taille === null) taille = [l, h, dprVoulu]; return niveau; },
      image(t, dt) {
        const t0 = performance.now(); if (perdu) return; if (taille) appliquer(); temps = t; dt = borne(dt || 0, 0, 0.3);
        placer(dt); D.debut && D.debut(); let n = 0;
        for (const f of F) { f.pas(t, dt, ctx); if (!f.visible || !f.pret) continue; if (D.tache) f.ombres(D); if (D.craie && F.length > 1 && S.craies !== false) D.craie(f.x0, f.z0); for (const y of f.yeux) if (n < yeux.max) yeux.poser(n++, y.m, y.pa, f.regard, y.k, f.couleur, y.colle, 1, y.usure); }
        yeux.nombre(n); D.pas(t, dt, cam, act); rendu.info.reset(); cpu = performance.now() - t0; if (chauffe >= 0 && !chauffer()) return; rendu.render(monde, cam); der = { appels: rendu.info.render.calls, triangles: rendu.info.render.triangles };
      },
      mesures: () => ({ appels: der.appels, triangles: der.triangles, cpu, dpr, l, h, textures: rendu.info.memory.textures, geometries: rendu.info.memory.geometries }),
      versEcran(x, y, rang) { const q = place(rang || 0); V.set(x + q[0], y, q[1]).project(cam); return { x: (V.x + 1) / 2 * l, y: (1 - V.y) / 2 * h }; },
      ecran(f, x, y) { V.set(x + dx(f), y, dz(f)).project(cam); return { x: (V.x + 1) / 2 * l, y: (1 - V.y) / 2 * h }; },
      // le doigt reporté dans le plan vertical d'une figurine
      plan(f, px, py) { const P = new T.Vector3(px / l * 2 - 1, 1 - py / h * 2, 0.5).unproject(cam).sub(cam.position).normalize(), k = (dz(f) + 0.6 - cam.position.z) / P.z; return { x: cam.position.x + P.x * k - dx(f), y: cam.position.y + P.y * k }; },
      pistes(n, ecart, z0, x0, x1) { D.pistes && D.pistes(n, ecart, z0, x0, x1); },
      // le cadre à l'écran (pixels) de ce qu'occupe une figurine
      cadreEcran(f) { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; const P = f.plan.pieces; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.length; i++) { const p = P[i], q = f.etat[i * 3 + 2], u = Math.abs(Math.cos(q)) * p.l / 2 + Math.abs(Math.sin(q)) * p.h / 2, v = Math.abs(Math.sin(q)) * p.l / 2 + Math.abs(Math.cos(q)) * p.h / 2; x0 = Math.min(x0, f.etat[i * 3] - u); x1 = Math.max(x1, f.etat[i * 3] + u); y0 = Math.min(y0, f.etat[i * 3 + 1] - v); y1 = Math.max(y1, f.etat[i * 3 + 1] + v); }
        for (const x of [x0, x1]) for (const y of [y0, y1]) { V.set(x + dx(f), y, dz(f) + 1).project(cam); const px = (V.x + 1) / 2 * l, py = (1 - V.y) / 2 * h; a = Math.min(a, px); b = Math.max(b, px); c = Math.min(c, py); e = Math.max(e, py); } return { x0: a, x1: b, y0: c, y1: e }; },
      toucher(px, py) {
        // chaque figurine vit dans son plan vertical : on y projette le doigt, puis on cherche la pièce la plus proche
        const P = new T.Vector3(px / l * 2 - 1, 1 - py / h * 2, 0.5).unproject(cam).sub(cam.position).normalize(); let r = null;
        for (const f of F) { const Z = dz(f) + 1, k = (Z - cam.position.z) / P.z; if (!(k > 0)) continue; const x = cam.position.x + P.x * k - dx(f), y = cam.position.y + P.y * k;
          f.plan.pieces.forEach((p, i) => { const a = f.etat[i * 3 + 2], c = Math.cos(a), s = Math.sin(a), u = x - f.etat[i * 3], v = y - f.etat[i * 3 + 1], X = c * u + s * v, Y = -s * u + c * v, d = Math.hypot(Math.max(0, Math.abs(X) - p.l / 2), Math.max(0, Math.abs(Y) - p.h / 2)); if (d < 0.9 && (!r || d + f.rang * 0.02 < r.d)) r = { figurine: f, piece: p.id, x, y, d: d + f.rang * 0.02 }; }); }
        return r;
      },
      detruire() { while (F.length) S.retirer(F[0]); D.detruire(); yeux.detruire(); A.detruire(); sc.jeter(); env.dispose(); rendu.dispose(); },
    };
    /* à l'ouverture, les pièces entrent en scène l'une après l'autre : un nuanceur à compiler par image au plus, au lieu de tous
       d'un coup (la tablette restait figée près de deux secondes). L'écran d'attente, lui, avance. */
    let chauffe = o.garder ? -1 : 0;
    function chauffer() {
      const pieces = []; monde.traverse((x) => { if (x.isMesh || x.isPoints || x.isLine || x.isSprite) pieces.push(x); });
      const masques = pieces.map((x) => x.layers.mask), n0 = rendu.info.programs.length, t0 = performance.now();
      do { chauffe++; pieces.forEach((x, j) => { x.layers.mask = j < chauffe ? masques[j] : 0; }); rendu.render(monde, cam); } while (chauffe < pieces.length && rendu.info.programs.length === n0 && performance.now() - t0 < 12);
      pieces.forEach((x, j) => { x.layers.mask = masques[j]; });
      if (chauffe < pieces.length) { g.VOYAGES_PREPARE = { scene: 'maladroits', fait: chauffe, total: pieces.length }; return false; }
      chauffe = -1; g.VOYAGES_PREPARE = null; return true;
    }
    let dprVoulu = 1;
    // la taille ne change qu'au début d'une image, jamais après le dessin
    function appliquer() { const [L, H, d] = taille; taille = null; dprVoulu = d; const budget = [0.55e6, 1.0e6, 1.9e6, 3.6e6][niveau]; l = L; h = H; dpr = Math.max(Math.min(d, [1, 1.5, 2, 3][niveau], Math.sqrt(budget / (L * H))), 0.7 * Math.min(window.devicePixelRatio || 1, 2)); /* plancher : 0,7 de la toile (flou en dessous) */ rendu.setPixelRatio(dpr); rendu.setSize(L, H, false); }
    return S;
  };

  // ——— vignettes : un seul petit moteur pour toutes, éteint après usage
  let V0 = null;
  function moteurVignettes() {
    if (V0) return V0; const T = g.THREE, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); regler(T, r); r.shadowMap.enabled = false; r.setClearColor(0, 0);
    const sc = source(T), s = new T.Scene(), cam = new T.PerspectiveCamera(16, 1, 1, 400), L = ML.yeux.lumiereDefaut(T), env = ML.environnement(T, r); s.environment = env.texture; s.environmentIntensity = 0.8;
    const so = new T.DirectionalLight(0xffffff, Math.PI); so.color.copy(L.uSoleilC.value); so.position.copy(L.uSoleil.value).multiplyScalar(40); s.add(so); const ci = new T.HemisphereLight(0xffffff, 0xffffff, 1.6); ci.color.setRGB(0.36, 0.30, 0.26); ci.groundColor.setRGB(0.46, 0.25, 0.11); s.add(ci);
    const Y = ML.yeux.rendu(T, L, 16, { brins: 200 }); s.add(Y.groupe); sc.textures('mat-feutre-creme').then((t) => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; Y.feutre(t); });
    V0 = { T, r, sc, s, cam, Y, A: ML.figurines.atelier(T, sc), file: Promise.resolve(), n: 0, fin: 0 }; return V0;
  }
  ML.vignette = function (plan, taille, o) {
    o = o || {}; const k = Math.min(2, g.devicePixelRatio || 1), c = document.createElement('canvas'), W = Math.round((o.large || taille) * k), H = Math.round(taille * k); c.width = W; c.height = H; c.style.width = (o.large || taille) + 'px'; c.style.height = taille + 'px';
    const M = moteurVignettes(); M.n++; clearTimeout(M.fin);
    c.pret = M.file = M.file.catch(() => {}).then(async () => {
      const f = M.A.figurine(plan, { index: o.index || 0, teinte: o.teinte, teinteCorps: o.teinteCorps, graine: o.graine }); await Promise.race([f.promesse, new Promise((r) => setTimeout(r, 8000))]); await M.sc.textures('mat-feutre-creme').catch(() => {}); await Promise.resolve();
      M.s.add(f.groupe); const Z = { dx: () => 0, dz: () => 0 }; for (let i = 0; i < 20; i++) f.pas(0, 1 / 60, Z); f.yeux.forEach((y, i) => M.Y.poser(i, y.m, y.pa, f.regard, y.k, f.couleur, y.colle, 1, y.usure)); M.Y.nombre(f.yeux.length);
      const b = new M.T.Box3(); f.groupe.updateMatrixWorld(true); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; plan.pieces.forEach((p) => { const q = ML.plan && ML.plan.contour ? ML.plan.contour(p) : [[-p.l / 2, -p.h / 2], [p.l / 2, p.h / 2]], ca = Math.cos(p.a || 0), sa = Math.sin(p.a || 0); for (const [u, v] of q) { const X = p.x + ca * u - sa * v, Y2 = p.y + sa * u + ca * v; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y2); y1 = Math.max(y1, Y2); } }); void b;
      const asp = W / H, hh = Math.max(y1 - y0, (x1 - x0) / asp) * 1.16 + 0.8, d = hh / 2 / Math.tan(8 * RAD), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; M.cam.aspect = asp; M.cam.position.set(cx - d * 0.12, cy + d * 0.12, d); M.cam.near = d * 0.5; M.cam.far = d * 2; M.cam.lookAt(cx, cy, 0); M.cam.updateProjectionMatrix();
      M.r.setPixelRatio(1); M.r.setSize(W, H, false);
      if (!M.chaud) { /* ce petit moteur a ses propres nuanceurs : une pièce par tour, hors de l'écran, pour ne rien figer */
        const P = []; M.s.traverse((x) => { if (x.isMesh || x.isPoints || x.isLine || x.isSprite) P.push(x); }); const m = P.map((x) => x.layers.mask);
        for (let i = 1; i < P.length; i++) { P.forEach((x, j) => { x.layers.mask = j < i ? m[j] : 0; }); M.r.render(M.s, M.cam); P.forEach((x, j) => { x.layers.mask = m[j]; }); await new Promise((r) => setTimeout(r, 16)); }
        M.chaud = true; }
      M.r.render(M.s, M.cam); const x = c.getContext('2d'); if (o.fond) { x.fillStyle = o.fond; x.fillRect(0, 0, W, H); } x.drawImage(M.r.domElement, 0, 0, W, H); f.detruire();
      if (--M.n === 0) M.fin = setTimeout(() => { if (V0 === M && M.n === 0) { M.A.detruire(); M.Y.detruire(); M.sc.jeter(); M.r.dispose(); M.r.forceContextLoss(); V0 = null; } }, 20000);
      return c;
    });
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
