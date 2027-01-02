/* cabine · la fumée de près : de la ouate de coton effilochée, à la place des bouffées peintes du grenier (qui reviennent vues de la salle). */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, T = R.THREE, MAX = 90;
  const F = CB.fumee = {}; let m = null, g, A, B, L = [], suite = 0, actif = false, peintes = null; const horloge = new Map();
  function batir(V) {
    g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    A = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); B = new T.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('lieu', A); g.setAttribute('etat', B); g.instanceCount = 0;
    m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: {},
      vertexShader: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in vec4 lieu; in vec2 etat; out vec2 q; out vec2 e; void main(){ q = position.xy; e = etat; vec4 c = viewMatrix * vec4(lieu.xyz, 1.); c.xy += position.xy * lieu.w; gl_Position = projectionMatrix * c; }',
      fragmentShader: `precision highp float; in vec2 q; in vec2 e; out vec4 s;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main(){ float r = length(q), an = atan(q.y, q.x); vec2 p = q * 2.6 + e.x * 17.;
  float n = br(p) * .55 + br(p * 2.3) * .3 + br(p * 5.1) * .15;
  float fils = br(vec2(an * 5. + e.x * 9., r * 2.2)) * .6 + br(vec2(an * 13., r * 5. + e.x)) * .4;
  float d = r + (n - .5) * .75 + (fils - .5) * .42 * smoothstep(.35, .9, r);
  float a = (1. - smoothstep(.34, .92, d)) * e.y * (1. - smoothstep(.86, 1., r)); if (a < .01) discard;
  vec3 c = mix(vec3(.62, .55, .62), vec3(1., .93, .82), clamp(.55 + q.y * .45 + (n - .5) * .9, 0., 1.)); s = vec4(c, a * .88); }` }));
    m.frustumCulled = false; m.renderOrder = 22; V.scene.add(m);
    peintes = V.scene.children.filter((o) => o.material && (o.material.fragmentShader || '').includes('encre'));
  }
  F.montrer = (oui) => { actif = oui; if (m) { m.visible = oui; if (!oui) { L.length = 0; g.instanceCount = 0; } } if (peintes) for (const o of peintes) o.layers.set(oui ? 5 : 0); };
  F.image = (V, Rm, dt, oui) => {
    if (!m) batir(V); if (oui !== actif) F.montrer(oui); if (!oui) return;
    for (const [id, E] of V.trains) {
      const t = Rm.trains[id], W = E.vehicules[0], a = W && W.d.ancrages && W.d.ancrages.cheminee, v = t && t.vehicules[0]; if (!a || !v || v.etat === 'range' || W.d.sansVapeur) continue;
      const h = (horloge.get(id) || 0) - dt; horloge.set(id, h); if (h > 0) continue; horloge.set(id, Math.abs(t.v || 0) < 1 ? .55 : .16);
      const q = v.q || [0, 0, 0, 1], p = new T.Vector3(a[0], a[1] + .4, a[2] || 0).applyQuaternion(new T.Quaternion(q[0], q[1], q[2], q[3]));
      L[suite = (suite + 1) % MAX] = { x: v.x + p.x, y: v.y + p.y, z: v.z + p.z, t: 0, d: 2 + Math.random() * .8, g: Math.random(), vx: (Math.random() - .5) * 1.4, vz: (Math.random() - .5) * 1.4 };
    }
    const o = V.camera.oeil; let n = 0;
    for (const b of L) {
      if (!b || b.t >= b.d) continue; b.t += dt; const u = b.t / b.d; b.x += b.vx * dt; b.z += b.vz * dt; b.y += (5.2 - u * 3.4) * dt;
      const d = Math.hypot(b.x - o.x, b.y - o.y, b.z - o.z), al = Math.min(1, u * 7) * (1 - u) * Math.min(1, Math.max(0, (d - 2.5) / 5));
      A.array.set([b.x, b.y, b.z, .8 + u * 2.6], n * 4); B.array.set([b.g, al], n * 2); n++;
    }
    g.instanceCount = n; A.needsUpdate = B.needsUpdate = true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
