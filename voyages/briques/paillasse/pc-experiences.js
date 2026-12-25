/* Paillasse & Compagnie · pc-experiences.js : les expériences de l'îlot qui se font à la main.
 *
 *  E = await PC.experiences.pluieOr(V, { ballon: { x, z }, flacon: { x, z } })     exp:pluie_or : un flacon clair, un petit ballon clair ; on prend, on incline, on verse
 *     E.poser → [poses de verres au repos à ajouter à l'îlot] (aucune : tout ce qui bouge est à part)
 *     E.vise(px, py) → 'flacon' | 'ballon' | null · E.prendre(px, py) · E.mener(px, py) · E.lacher() · E.toucher(quoi) : le geste entier tout seul, ou fait reneiger
 *     E.avancer(dt) · E.dessiner(dt) · E.occupe : on verse ou l'or tombe
 *  Près du col, le flacon s'incline tout seul et coule tant qu'on tient ; on relâche, il se redresse et retourne à sa place.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, PI = Math.PI, T = R.THREE, Y = 92;
/* le filet : un ruban face à l'œil, clair au milieu, bordé d'un trait */
const VR = 'attribute float aS; varying float vS; void main(){ vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const FR = 'precision highp float; varying float vS; uniform vec3 uEncre; uniform float uVoir; void main(){ float a = abs(vS), w = fwidth(vS); float t = smoothstep(1. - 1.6 * w - .06, 1. - w * .5 - .06, a); float e = 1. - smoothstep(.16, .16 + w, abs(vS + .35)); vec4 s = vec4(vec3(.86, .95, .97) * .5, .5); s = vec4(vec3(1.) * e * .9, e * .9) + s * (1. - e * .9); s = vec4(uEncre * t * .8, t * .8) + s * (1. - t * .8); gl_FragColor = s * uVoir; }';
PC.experiences = PC.experiences || {};
PC.experiences.pluieOr = async (V, o) => {
  const B = { x: o.ballon.x, y: Y, z: o.ballon.z }, F0 = { x: o.flacon.x, y: Y, z: o.flacon.z }, M = PC.verres['ballon-petit'], MF = PC.verres.flacon, NIV = 6.6, SENS = Math.sign(B.x - F0.x) || 1, col = [B.x, Y + M.h, B.z];
  const K = PC.reactions.ballon(V, { genre: 'or', pose: { modele: 'ballon-petit', x: B.x, y: Y, z: B.z }, niveau: NIV, grille: 96, fin: 160 });
  const clair = [.79, .90, .91], pose = (k) => ({ modele: 'flacon', x: k.x, y: k.y, z: k.z, rz: k.rz, liquide: { t: clair, y: 0 } }), S = { x: F0.x, y: Y, z: F0.z, rz: 0 }, lot = PC.verre.lot([pose(S)], 28);
  const NS = 18, gR = new T.BufferGeometry(), aP = new T.BufferAttribute(new Float32Array(NS * 6), 3), aS = new Float32Array(NS * 2), I = []; for (let i = 0; i < NS; i++) { aS[i * 2] = -1; aS[i * 2 + 1] = 1; if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2); } gR.setAttribute('position', aP); gR.setAttribute('aS', new T.BufferAttribute(aS, 1)); gR.setIndex(I); PC.verre.matiere(); const uR = { uEncre: PC.verre.U.uEncre, uVoir: { value: 0 } }, ruban = new T.Mesh(gR, new T.ShaderMaterial(PC.verre.melange({ uniforms: uR, vertexShader: VR, fragmentShader: FR, side: T.DoubleSide }))); ruban.frustumCulled = false; const sR = new T.Scene(); sR.add(ruban);
  /* la pose « je verse » : le bas du bec au-dessus du col, quelle que soit l'inclinaison */
  const bec = (rz) => { const c = Math.cos(rz), s = Math.sin(rz), x = SENS * 1.6, y = MF.h; return [c * x - s * y, s * x + c * y]; }, verse = (rz) => { const b = bec(rz); return { x: col[0] - SENS * .35 - b[0], y: col[1] + 2.4 - b[1], z: col[2] }; };
  let doigt = null, tenu = false, auto = 0, g = 0, sale = true, q = 0, reste = 1, coule = 0; const ray = new T.Raycaster(), plan = new T.Plane(new T.Vector3(0, 0, 1), -B.z), p2 = new T.Vector2(), pv = new T.Vector3();
  const monde = (px, py) => { p2.set(px / PC.rendu.l * 2 - 1, 1 - py / PC.rendu.h * 2); ray.setFromCamera(p2, V.persp); return ray.ray.intersectPlane(plan, pv) ? pv : null; }, ecran = (x, y, z) => { const p = pv.set(x, y, z).project(V.persp); return [(p.x * .5 + .5) * PC.rendu.l, (.5 - p.y * .5) * PC.rendu.h]; };
  const E = { K, B, S, occupe: false, VUE: { x: B.x - SENS * 3, y: 104.5, z: B.z - 4, dist: 37, az: .04, el: .12, champ: 50 },
    vise(px, py) { const pres = (x, y, z, r) => { const a = ecran(x, y, z), b = ecran(x, y + r, z); return Math.hypot(a[0] - px, a[1] - py) < Math.max(30, Math.hypot(a[0] - b[0], a[1] - b[1])); }; return pres(S.x, S.y + 5, S.z, 6.5) ? 'flacon' : pres(B.x, Y + 6, B.z, 7) ? 'ballon' : null; },
    prendre(px, py) { doigt = [px, py]; tenu = true; auto = 0; PC.bus.dire('pris', { id: 'flacon' }); }, mener(px, py) { doigt = [px, py]; }, lacher() { if (tenu) PC.bus.dire('pose', { id: 'flacon' }); tenu = false; doigt = null; },
    toucher(quoi) { if (tenu || auto > 0) return true; if (K.total > .3 && quoi === 'ballon') { if (K.secouer()) return true; } if (K.total > .3) { if (K.neige > .12) return true; K.clair(); reste = 1; sale = true; return true; } auto = 3.6; PC.bus.dire('vu', { id: 'exp:pluie_or' }); return true; },
    avancer(dt) { let but = { x: F0.x, y: Y, z: F0.z, rz: 0 }, vg = 0; if (auto > 0) { auto -= dt; vg = auto > .5 ? 1 : 0; } else if (tenu && doigt) { const m = monde(doigt[0], doigt[1]); if (m) { but.x = m.x; but.y = Math.max(Y, m.y + 1.5); but.z = B.z; const dx = m.x - col[0] + SENS * 5, dy = m.y - col[1]; vg = Math.abs(dx) < (g > .3 ? 13 : 9) && dy > -5 && dy < 24 ? 1 : 0; /* au-dessus du col : il s'incline tout seul, et ne se redresse que si on s'en va franchement */ } }
      g += (vg - g) * (1 - Math.exp(-dt * (vg ? 4.2 : 5))); if (g < .002 && !vg) g = 0; const rz = -SENS * (1.98 * PC.doux((g - .25) / .75)), w = verse(rz), k = PC.doux(g / .55), haut = Math.sin(Math.min(1, g / .5) * PI) * 1.5; but = { x: PC.mel(but.x, w.x, k), y: PC.mel(but.y, w.y, k) + haut, z: PC.mel(but.z, w.z, k), rz };
      const l = 1 - Math.exp(-dt * 16); let bouge = 0; for (const c of ['x', 'y', 'z', 'rz']) { const e = but[c] - S[c]; if (Math.abs(e) > .002) { S[c] += e * l; bouge = 1; } else S[c] = but[c]; }
      /* le liquide du flacon reste de niveau ; il coule dès que le bec passe dessous */
      const b = PC.verre.pt(PC.verre.mat(S), SENS * 1.45, MF.h - .2, 0), plein = MF.h * (.18 + .44 * reste), c = Math.cos(S.rz), niv = S.y + Math.max(plein * Math.max(c, 0) + (1 - Math.max(c, 0)) * (-1.0 + 2.6 * reste), -9), passe = niv > b[1] - .1 && Math.abs(S.rz) > 1.1 && reste > .004; const debit = passe && K.total < 1 ? 1 : 0; const ny = passe ? b[1] + .22 : niv; if (debit && !coule) PC.bus.dire('verse', { de: 'flacon', vers: 'ballon', reactif: 'ki' }); coule += ((debit ? 1 : 0) - coule) * (1 - Math.exp(-dt * 14)); if (K.t >= 0) reste = 1 - K.total; K.verser(debit ? 1 : 0);
      if (bouge || debit || sale) { sale = false; const P = pose(S); P.liquide.y = ny; lot.reposer(0, P); } E.occupe = tenu || auto > 0 || (K.t >= 0 && K.neige > .05); E.g = g; E.bec = b; K.avancer(dt); },
    dessiner(dt) { K.dessiner(V, dt); lot.dessiner(V, 'tout'); if (coule > .03) { const b = E.bec, o2 = V.camera.oeil, A = aP.array, bas = Y + NIV, vx = SENS * 9, L = b[1] - bas; for (let i = 0; i < NS; i++) { const t = i / (NS - 1), h = L * t, ti = Math.sqrt(2 * h / 981), x0 = b[0] + vx * ti * (1 - .55 * PC.doux(t * 2)), x = PC.mel(x0, col[0], PC.doux((t - .1) * 2.2) * .8), y = b[1] - h, r = (.30 * Math.pow(1 + h * .9, -.25) + .02 * Math.sin(t * 22 - K.t * 30)) * Math.min(1, coule * 1.1), a = o2.z - B.z, c = o2.x - x, n = Math.hypot(a, c); A[i * 6] = x - a / n * r; A[i * 6 + 1] = y; A[i * 6 + 2] = B.z + c / n * r; A[i * 6 + 3] = x + a / n * r; A[i * 6 + 4] = y; A[i * 6 + 5] = B.z - c / n * r; } aP.needsUpdate = true; uR.uVoir.value = Math.min(1, coule * 1.3); V.gl.render(sR, V.persp); } },
    async preparer() { await K.preparer(); if (V.gl.compileAsync) { await V.gl.compileAsync(sR, V.persp); await V.gl.compileAsync(lot.scene, V.persp); } } };
  return E; };
})(typeof window !== 'undefined' ? window : globalThis);
