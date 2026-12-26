/** Le ciel noir étoilé, quand la cloche est levée : semis décoratif (pas un catalogue), qui tourne avec l'heure sidérale. */
import * as THREE from "three";

const COUNT = 3400;

export class Stars {
  points: THREE.Points;
  private u = { uTurn: { value: 0 }, uGlow: { value: 0 }, uSize: { value: 1 } };

  constructor() {
    let s = 20261226;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const dir = new Float32Array(COUNT * 3);
    const lum = new Float32Array(COUNT * 4);
    // plan de la Voie lactée : un tiers des étoiles s'y resserre
    const pole = new THREE.Vector3(-0.19, 0.456, -0.868).normalize();
    const v = new THREE.Vector3();
    for (let i = 0; i < COUNT; i++) {
      const y = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const c = Math.sqrt(1 - y * y);
      v.set(c * Math.sin(a), y, c * Math.cos(a));
      if (r() < 0.34) v.addScaledVector(pole, -v.dot(pole) * (0.8 + 0.2 * r())).normalize();
      v.toArray(dir, i * 3);
      const b = Math.min(1, 0.075 / Math.pow(r() + 0.004, 0.62)); // beaucoup de faibles, quelques brillantes
      const t = r();
      const col = t < 0.2 ? [1, 0.82, 0.64] : t < 0.55 ? [1, 0.95, 0.88] : [0.8, 0.89, 1];
      lum.set([col[0], col[1], col[2], b], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aLum", new THREE.BufferAttribute(lum, 4));
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        // à l'infini : seule l'orientation de la caméra compte
        vertexShader: `attribute vec4 aLum; uniform float uTurn; uniform float uSize; uniform float uGlow; varying vec3 vC;
          void main(){
            float c = cos(uTurn), s = sin(uTurn);
            vec3 d = vec3(position.x*c + position.z*s, position.y, position.z*c - position.x*s);
            vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*d, 1.0);
            gl_Position = vec4(p.xy, p.w*0.9999995, p.w);
            gl_PointSize = (2.6 + 3.2*aLum.a)*uSize;
            vC = aLum.rgb*aLum.a*uGlow;
          }`,
        fragmentShader: `varying vec3 vC;
          void main(){ vec2 q = gl_PointCoord*2.0 - 1.0; float f = max(1.0 - dot(q,q), 0.0); gl_FragColor = vec4(vC*f*f*f, 0.0); }`,
      }),
    );
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  /** glow : 0 (caché) à 1 ; days : jours depuis le 1er janvier 2000 à midi ; height : hauteur du décor, en points. */
  update(glow: number, days: number, height: number) {
    this.points.visible = glow > 0.003;
    this.u.uGlow.value = glow;
    this.u.uSize.value = Math.max(1, height / 560);
    this.u.uTurn.value = -((((280.4606 + 360.9856473 * days) % 360) * Math.PI) / 180);
  }
}
