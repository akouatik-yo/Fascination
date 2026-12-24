/* Le Blob · le décor gardé. Ce qui ne bouge pas est dessiné une fois, lissé quatre fois, puis relu ; chaque image ne redessine que ce qui bouge.
 * d = BL.decor(R, { hdr }) ; d.rendre({ scene, camera, l, h, sale, mobiles, zone, direct, ombres, fond }) → d.couleur, d.profondeur (textures WebGL), d.lissage, d.version.
 * Calque 0 : les choses fixes ; calque 1 : celles qui bougent (BL.mobile(objet, oui)). `direct` : la caméra bouge, tout est redessiné d'un trait, lissé à la composition. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  BL.mobile = (o, oui = true) => { if (o.userData.blMobile === oui) return false; o.userData.blMobile = oui; o.traverse((q) => { if (!q.isLight) q.layers.set(oui ? 1 : 0); }); return true; };
  BL.decor = function (R, opt = {}) {
    const T = racine.THREE, gl = R.getContext(), hdr = opt.hdr !== false, d = { lissage: 0, version: 0, stats: { fixe: 0, vif: 0, direct: 0 } }; let W = 0, H = 0, fixe = null, vif = null, valide = false, copiee = -1, zAvant = null;
    const petit = gl.getExtension('EXT_color_buffer_float') && T.UnsignedInt101111Type;
    const faire = (n) => { const t = new T.WebGLRenderTarget(W, H, Object.assign({ minFilter: T.LinearFilter, magFilter: T.LinearFilter, samples: n }, !hdr ? { type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace } : petit && !opt.large ? { format: T.RGBFormat, type: T.UnsignedInt101111Type } : { type: T.HalfFloatType })); t.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); return t; };
    const copie = new T.ShaderMaterial({ depthFunc: T.AlwaysDepth, depthTest: true, depthWrite: true, toneMapped: false, uniforms: { c: { value: null }, p: { value: null } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D c;uniform highp sampler2D p;void main(){ivec2 q=ivec2(gl_FragCoord.xy);gl_FragColor=vec4(texelFetch(c,q,0).rgb,0.);gl_FragDepth=texelFetch(p,q,0).r;}' });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), copie); q.frustumCulled = false; const SC = new T.Scene(), CC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); SC.add(q); const point = new T.WebGLRenderTarget(1, 1), noir = new T.Color(0, 0, 0);
    d.perdre = () => { valide = false; };
    d.rendre = (o) => {
      if (o.l !== W || o.h !== H) { W = o.l; H = o.h; if (fixe) fixe.dispose(); if (vif) vif.dispose(); fixe = vif = null; valide = false; copiee = -1; }
      const cam = o.camera, S = o.scene, auto = R.autoClear, ombre = R.shadowMap.autoUpdate, pr = R.properties, c0 = R.getClearColor(new T.Color()), a0 = R.getClearAlpha(); R.setClearColor(o.fond || noir, 1); R.shadowMap.autoUpdate = false; let r;
      const eclairer = () => { /* les ombres de tout le monde, sans dessiner l'image */ if (!R.shadowMap.enabled) return; cam.layers.enable(0); cam.layers.enable(1); R.shadowMap.needsUpdate = true; R.setRenderTarget(point); R.render(S, cam); };
      if (o.direct) { if (!vif) vif = faire(0); cam.layers.enable(0); cam.layers.enable(1); if (o.ombres !== false) R.shadowMap.needsUpdate = true; R.autoClear = true; vif.scissorTest = false; copiee = -1; R.setRenderTarget(vif); R.render(S, cam); r = vif; valide = false; d.lissage = 1; d.version++; d.stats.direct++; }
      else { if (!fixe) { fixe = faire(opt.lisse === undefined ? 4 : opt.lisse); valide = false; }
        d.refait = o.sale || !valide; if (d.refait) { if (o.ombres !== false) eclairer(); cam.layers.set(0); R.autoClear = true; R.setRenderTarget(fixe); R.render(S, cam); valide = true; d.version++; d.stats.fixe++; }
        r = fixe; d.lissage = 0;
        if (o.mobiles) { if (!vif) vif = faire(0); copie.uniforms.c.value = fixe.texture; copie.uniforms.p.value = fixe.depthTexture; R.autoClear = false;
          /* on ne recopie que là où quelque chose a bougé (o.zone, en points : la leur ; et celle d'avant) */
          const z = o.zone, u = z && zAvant && copiee === d.version ? [Math.max(0, Math.floor(Math.min(z[0], zAvant[0]))), Math.max(0, Math.floor(Math.min(z[1], zAvant[1]))), Math.min(W, Math.ceil(Math.max(z[2], zAvant[2]))), Math.min(H, Math.ceil(Math.max(z[3], zAvant[3])))] : null; zAvant = z || null; copiee = d.version; d.part = u ? Math.max(0, (u[2] - u[0]) * (u[3] - u[1])) / (W * H) : 1;
          vif.scissorTest = !!u; if (u) vif.scissor.set(u[0], u[1], Math.max(1, u[2] - u[0]), Math.max(1, u[3] - u[1])); else vif.scissor.set(0, 0, W, H); R.setRenderTarget(vif); if (!u) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); R.render(SC, CC); cam.layers.set(1); R.render(S, cam); r = vif; d.lissage = hdr ? 0 : 2; d.stats.vif++; } }
      cam.layers.enable(0); cam.layers.enable(1); R.setRenderTarget(null); R.autoClear = auto; R.shadowMap.autoUpdate = ombre; R.setClearColor(c0, a0); /* octets estimés, écrits et relus, pour cette image */ { const n = W * H, c = !hdr || (petit && !opt.large) ? 4 : 8, m = opt.lisse === undefined ? 4 : opt.lisse; d.octets = o.direct ? n * (c + 4 + 8) : (d.refait ? n * ((c + 4) * (m > 1 ? 2 * m + 1 : 1) + 8) : 0) + (o.mobiles ? n * d.part * (2 * c + 8) : 0); d.points = o.direct ? n : (d.refait ? n * (m > 1 ? 2 : 1) : 0) + (o.mobiles ? n * d.part : 0); }
      d.mobiles = !!o.mobiles || !!o.direct;
      d.couleur = pr.get(r.texture).__webglTexture; d.profondeur = pr.get(r.depthTexture).__webglTexture; d.cible = r; return d; };
    d.detruire = () => { for (const t of [fixe, vif, point]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } fixe = vif = null; copie.dispose(); q.geometry.dispose(); };
    return d;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
