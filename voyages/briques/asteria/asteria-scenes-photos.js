/* Astéria — les photographies mises en volume (galaxies et nébuleuses réelles : Andromède, Tourbillon,
   Sombrero, Hercule, NGC 3603, Orion au télescope, Piliers, Lagune, Papillon, Bulle, Tarentule).
   Chaque photo est découpée en 3 à 5 plans tirés de sa luminance, plus des étoiles échantillonnées dans la photo.
   Images : asteria-images-galaxies.js et asteria-images-nebuleuses.js (crédits NASA / ESA dans l'interface). */
class ScenePhotoVolume {
  constructor(t) {
    this.id = t;
  }
  id;
  static has = (t) => PHOTOS_EN_VOLUME.includes(t);
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(43, 1, 0.05, 110);
  root = new THREE.Group();
  tilt = 0;
  yaw = 0;
  distance = 1;
  zoom = 1;
  angle = 0;
  spin = 0;
  dprMultiplier = 1;
  time = { value: 0 };
  res = { value: 800 };
  image;
  size = 1;
  init(t, A, n) {
    const p = this.id,
      l = PHOTOS_EN_VOLUME.indexOf(p),
      u = l < 3,
      o = l === 3;
    (this.resize(A, n), this.scene.add(this.root));
    const i = hasardGraine(l + 993),
      g = creerBruitSimplex3D(i),
      d = [1.343, 1.441, 1.785, 1, 1, 0.795, 0.858, 1, 1, 1, 0.992][l];
    this.size = [1.14, 0.91, 0.95, 0.97, 1.04, 1.3, 1.01, 1.03, 1.47, 1.38, 1.4][l];
    const O = (this.image = chargerTextureCiel(p)),
      I = new THREE.Group();
    this.root.add(I);
    const b = 88,
      H = 70;
    let B = new Float32Array((b + 1) * (H + 1));
    for (let C = 0; C < B.length; C++) {
      const y = (C % (b + 1)) / b - 0.5,
        K = Math.floor(C / (b + 1)) / H - 0.5;
      B[C] = g(4 * y, 4 * K, 1) * 0.52 + g(12 * y, 12 * K, 2) * 0.16 + g(24 * y, 24 * K, 3) * 0.035;
    }
    const j = u ? 3 : 5;
    for (let C = 0; C < j; C++) {
      const y = C - (j - 1) / 2,
        K = new THREE.PlaneGeometry(10 * d, 10, b, H),
        P = K.attributes.position;
      for (let z = 0; z < P.count; z++) {
        let R = P.getX(z),
          Z = P.getY(z),
          D = Math.hypot(R, Z),
          Q = B[z],
          nt = y * 0.72 + Q * (0.48 + 0.14 * y);
        (l === 0 && (nt = (Z * 0.89 - R * 0.46) * 1.32 + Q * 0.095 + y * 0.32),
          l === 1 &&
            (nt = -Z * 0.28 + Q * 0.18 + y * 0.34 + 0.58 * Math.exp(-((R - 4) ** 2 + (Z - 1.6) ** 2))),
          l === 2 && (nt = -(Z + 0.085 * R) * 0.68 + Q * 0.07 + y * (0.52 + 1.25 * Math.exp(-D * D * 0.14))),
          l === 3 && (nt = y * 0.75 * Math.sqrt(Math.max(0, 1 - (D * D) / 26)) + 0.2 * Q),
          l === 6 && (nt = (Z + R) * 0.44 + y * 0.49 + Q * 0.23),
          l === 7 && (nt = y * 0.72 * Math.sqrt(Math.max(0.02, 1 - (D * D) / 14)) + Q * 0.3));
        const et = 1 - nt / 12.65;
        P.setXYZ(z, R * et, Z * et, nt);
      }
      const M = new THREE.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        blending: THREE.AdditiveBlending,
        uniforms: { mapTex: { value: O }, phase: this.time, layer: { value: y }, kind: { value: l } },
        vertexShader: `
 uniform float phase,layer,kind;varying vec2 coord;
 void main(){
 coord=uv;vec3 p=position;
 if(kind>3.5)p.z+=.035*sin(p.x*1.35+phase*.14+layer)*cos(p.y*1.9+phase*.13);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
        fragmentShader: `
 uniform sampler2D mapTex;uniform float phase,layer,kind;varying vec2 coord;
 void main(){
 vec2 d=coord-.5;float r=length(d);float l=abs(layer);
 vec3 photo=texture2D(mapTex,coord,l*.86).rgb;
 float lum=dot(photo,vec3(.27,.58,.15));
 float edge=1.-smoothstep(.326,.497,mix(max(abs(d.x),abs(d.y)),r,.60));
 float weight=0.;
 if(kind<2.5){
 weight=l<.5?.71:(layer>0.? .055+.39*lum:.235-.16*lum);
 if(kind<.5){
 float band=abs(d.y-.69*d.x);
 edge*=1.-smoothstep(.20,.34,band);
 photo*=vec3(1.,1.16,1.30)*1.34;
 }else if(kind<1.5){
 photo=pow(photo,vec3(1.13,1.04,.96))*vec3(1.07,1.14,1.38);
 }else photo=pow(photo,vec3(1.31,1.29,1.2))*vec3(1.1,1.,1.03);
 }else{
 float q=texture2D(mapTex,coord,3.8).r;
 float glow=smoothstep(.22,.88,lum);
 float depth=clamp(2.5*(q-.43)+.55*(photo.b-photo.r),-1.,1.);
 weight=.39*exp(-1.65*(layer-depth)*(layer-depth))+(l<.5?.46:0.);
 edge=1.-smoothstep(.335,.50,r*.68+max(abs(d.x),abs(d.y))*.32);
 if(kind==3.)edge=1.-smoothstep(.27,.45,r);
 photo=pow(photo,vec3(1.16))*1.18;
 if(kind==6.)photo*=1.24;
 }
 gl_FragColor=vec4(photo*weight*edge*(kind<2.5?.71:kind==3.?1.0:.82),1.);
 }`,
      });
      let E = new THREE.Mesh(K, M);
      ((E.renderOrder = C), I.add(E));
    }
    const T = u ? 53500 : o ? 61e3 : 18e3,
      W = new Float32Array(T * 3),
      m = new Float32Array(T * 3);
    for (let C = 0; C < T; C++) {
      let y = (i() - 0.5) * 10 * d,
        K = (i() - 0.5) * 10,
        P = (i() - 0.5) * 6.5,
        M = Math.hypot(y, K);
      if (u) {
        const z = l === 0 ? 0.89 * K - 0.46 * y : K + 0.085 * y;
        P = (l === 0 ? z * 1.33 : l === 1 ? -0.28 * K : -0.68 * z) + (i() + i() - 1) * (l === 2 ? 3.7 : 1.04);
      }
      o && (P *= Math.sqrt(Math.max(0.001, 1 - (M * M) / 26)));
      let E = 1 - P / 12.65;
      (W.set([y * E, K * E, P], 3 * C), m.set([y / (10 * d) + 0.5, 0.5 + K / 10, i()], 3 * C));
    }
    const U = new THREE.BufferGeometry();
    (U.setAttribute("position", new THREE.BufferAttribute(W, 3)),
      U.setAttribute("seed", new THREE.BufferAttribute(m, 3)));
    const V = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { mapTex: { value: O }, phase: this.time, res: this.res, kind: { value: l } },
        vertexShader: `
 attribute vec3 seed;uniform float phase,res,kind;uniform sampler2D mapTex;varying vec3 col;varying float flare;
 void main(){
 vec3 rgb=textureLod(mapTex,seed.xy,1.).rgb;
 vec2 d=seed.xy-.5;float r=length(d);float energy=max(rgb.r,max(rgb.g,rgb.b));
 float edge=1.-smoothstep(.32,.49,max(abs(d.x),abs(d.y)));
 if(kind==3.)edge=1.-smoothstep(.25,.45,r);
 vec3 p=position;
 if(kind<3.5){float a=phase*(.002+.003/(.25+length(position.xy)));p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;}
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
 float mag=pow(seed.z,7.);
 flare=smoothstep(.993,1.,seed.z)*smoothstep(.16,.76,energy);
 float size=(1.34+mag*2.7+flare*22.)*res/680.*12.65/max(.1,-mv.z);
 gl_PointSize=clamp(size,1.1,54.);
 vec3 tint=mix(vec3(.48,.74,1.),vec3(1.,.68,.37),smoothstep(.39,.65,fract(seed.z*433.)));
 col=mix(rgb,tint*energy,.54)*edge*(.19+mag*.77+flare)*(.83+.17*sin(phase*(.48+mag)+seed.z*130.))*min(1.,size)*smoothstep(.1,2.,-mv.z);
 if(kind>3.5)col*=.45;else if(kind<2.5)col*=.64;
 }`,
        fragmentShader:
          "varying vec3 col;varying float flare;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);float a=exp(-d*6.)+.36*exp(-d*24.)+flare*(.2*exp(-d*2.)+.54*exp(-min(abs(q.x),abs(q.y))*45.-d*3.));gl_FragColor=vec4(col*a,1.);}",
      }),
      J = new THREE.Points(U, V);
    ((J.renderOrder = 8), I.add(J), (this.field = I));
  }
  onDrag(t, A) {
    ((this.yaw = borne(this.yaw + t * 0.003, -0.83, 0.83)),
      (this.tilt = borne(this.tilt + A * 0.003, -0.7, 0.7)));
  }
  onHoldChange(t) {
    this.hold = t;
  }
  onPinch(t) {
    this.zoom = borne(this.zoom * Math.exp(-t), 0.25, 1.72);
  }
  setOption(t, A) {
    (t === "zoom" && (this.zoom = A), t === "reset" && ((this.yaw = this.tilt = 0), (this.zoom = 1)));
  }
  getTelemetry() {
    return { atlas: { zoom: this.zoom } };
  }
  resize(t, A) {
    ((this.cam.aspect = t / A), this.cam.updateProjectionMatrix());
  }
  update(t, A, n) {
    ((this.time.value = A),
      (this.res.value = n.domElement.height),
      (this.distance = amortir(this.distance, this.zoom, 4, t)),
      (this.angle = amortir(this.angle, this.yaw, 5, t)),
      (this.spin = amortir(this.spin, this.tilt, 5, t)));
    const p = PHOTOS_EN_VOLUME.indexOf(this.id),
      l = p < 3 ? 0.16 : 0.09;
    ((this.cam.position.z =
      (12.65 * this.distance) / this.size / Math.min(1, this.cam.aspect * (p < 3 ? 0.93 : 1.18))),
      (this.root.rotation.y = this.angle + l * Math.sin(0.096 * A)),
      (this.root.rotation.x = this.spin + l * 0.51 * Math.sin(0.13 * A)),
      (this.field.rotation.z =
        (p === 6 ? -0.78 : p === 2 ? -0.12 : 0) + Math.sin(A * 0.037) * (p < 3 ? 0.14 : 0.042)),
      (this.root.position.x = (1 - this.distance) * Math.sin(A * 0.12) * 1.1),
      n.render(this.scene, this.cam));
  }
  dispose() {
    (this.image.dispose(),
      this.scene.traverse((t) => {
        (t.geometry?.dispose(), t.material?.dispose());
      }));
  }
}
