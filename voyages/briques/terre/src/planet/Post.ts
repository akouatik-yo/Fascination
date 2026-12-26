/**
 * Chaîne d'images : scène HDR -> volume (nuages + atmosphère) en demi-résolution -> halo ->
 * composition (fond d'atelier, profondeur de champ optionnelle, ton filmique, grain fin).
 */
import * as THREE from "three";
import { COMMON } from "./shaders";

const QUAD_VERT = `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;

const VOLUME_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D tDepth;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCam;
uniform float uC0;
uniform float uC1;
uniform float uCloudOn;
uniform float uNear;
uniform float uStepsF;
uniform float uDriftT;
uniform vec4 uFlashes[6];
in vec2 vUv;
out vec4 o;

vec3 spectralRainbow(float x){
  // x in 0..1 (rouge extérieur -> violet intérieur)
  vec3 c = clamp(abs(mod(x * 5.2 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return c * sin(clamp(x, 0.0, 1.0) * PI);
}

vec2 sphere(vec3 ro, vec3 rd, float r){
  float b = dot(ro,rd);
  float h = b*b - dot(ro,ro) + r*r;
  if(h<0.0) return vec2(1e9,-1e9);
  h = sqrt(h);
  return vec2(-b-h,-b+h);
}
uniform float uPix; // taille angulaire d'un point de cette passe
float gFp = 0.0;    // empreinte d'un point au lieu lu : les bruits plus fins que l'écran s'éteignent au lieu de grésiller
float oct(vec3 q, float f, float dr){
  float w = 1.0 - smoothstep(0.30, 0.95, gFp*f);
  return w < 0.01 ? 0.5 : mix(0.5, textureLod(uNoise, (q*f + dr)/64.0, 0.0).r, w);
}
float nz(vec3 p){ return textureLod(uNoise,p/64.0,0.0).r; }
float density(vec3 p, out float h01, out vec4 cs){
  float r = length(p);
  h01 = (r-uC0)/(uC1-uC0);
  cs = vec4(0.0);
  if(h01<0.0||h01>1.0) return 0.0;
  vec3 d = p/r;
  cs = cloudSample(d);
  float cov = cs.r;
  float anvil = cs.g * smoothstep(0.45, 0.92, h01) * smoothstep(0.25, 0.75, cs.b);
  float tot = max(cov, anvil * 0.9);
  if(tot<0.02) return 0.0;
  // Les cumulonimbus & murs de cyclone montent jusqu'en haut de la couche, les cumulus restent plus bas
  float topCut = mix(0.35 + 0.35*cov, 0.98, clamp(cs.b * 1.15, 0.0, 1.0));
  float prof = smoothstep(0.0, 0.16, h01) * smoothstep(1.0, max(0.25, 1.0 - topCut * 0.78), h01);
  vec3 q = d*1.0 + vec3(0.0, h01*0.004, 0.0);
  float hiW = mix(0.07, 0.16, uNear);
  float wBig = smoothstep(0.30, 0.95, gFp*165.0);
  float n0 = wBig > 0.99 ? 0.0 : oct(q, 165.0, uDriftT);
  if(wBig > 0.01) n0 = mix(n0, nz(q*62.0 + uDriftT*0.4), wBig);
  float n = n0*0.58 + oct(q, 410.0, -uDriftT*1.7)*(0.35 - hiW*0.4) + oct(q, 1050.0, 0.0)*hiW;
  if(uNear>0.3) n += (nz(q*3200.0)-0.5)*0.20*uNear;
  float x = tot*prof*1.36 - (n*1.35 - 0.30);
  return clamp(x*mix(1.15, 1.9, uNear), 0.0, 1.0);
}

void main(){
  float depth = texture(tDepth,vUv).r;
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, depth*2.0-1.0, 1.0);
  v /= v.w;
  float tScene = depth>=0.999999 ? 1e8 : length(v.xyz);
  vec3 rd = normalize(mat3(uCamWorld)*normalize(v.xyz));
  vec3 ro = uCam;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));

  // ---- atmosphère ----
  const float RA = 1.07;
  const float HS = 0.011;
  vec3 beta = vec3(0.80,1.75,3.9);
  vec3 ins = vec3(0.0);
  float od = 0.0;
  vec2 ta = sphere(ro,rd,RA);
  float t0 = max(ta.x,0.0), t1 = min(ta.y,tScene);
  vec2 tg = sphere(ro,rd,1.0);
  if(tg.x>0.0) t1 = min(t1,tg.x);
  float cosV = dot(rd,uSun);
  float phR = 0.75*(1.0+cosV*cosV);
  float haze = mix(0.72, 0.24, uNear);
  if(t1>t0){
    float ds = (t1-t0)/8.0;
    for(int i=0;i<8;i++){
      vec3 p = ro + rd*(t0 + ds*(float(i)+jit));
      float r = length(p);
      float dens = exp(-max(r-1.0,0.0)/HS)*haze;
      od += dens*ds;
      float mu = mix(dot(p/r,uSun), -0.35, uNightMode);
      vec3 sc = sunColor(mu+0.03);
      vec3 amb = vec3(0.010,0.020,0.045)*smoothstep(-0.45,0.05,mu);
      // liseré chaud au terminateur, discret clair de nuit
      vec3 dusk = vec3(0.55,0.20,0.09)*exp(-sq((mu+0.02)/0.09))*0.30*(0.4+pow(max(cosV,0.0),3.0))*(1.0-uNightMode);
      ins += (sc*phR*beta*0.36 + (amb+dusk+vec3(0.0012,0.0022,0.0048))*beta)*dens*ds*exp(-beta*od*0.55);
    }
  }
  float atmT = exp(-1.3*od);

  // ---- nuages volumétriques ----
  vec4 cl = vec4(0.0);
  if(uCloudOn>0.001){
    vec2 to = sphere(ro,rd,uC1);
    vec2 ti = sphere(ro,rd,uC0);
    float a = max(to.x,0.0);
    float b = min(to.y, tScene);
    if(ti.x>0.0) b = min(b, ti.x);
    if(b>a){
      // davantage de pas sur les rayons rasants au bord du globe pour des nuages cotonneux
      float chord = clamp((b-a)/max((uC1-uC0)*4.5, 1e-4), 0.0, 1.0);
      float steps = uStepsF + floor(chord*5.0);
      float ds = min((b-a)/steps, (uC1-uC0)*0.48);
      float phase = 0.55 + 1.6*pow(max(cosV,0.0),8.0);
      for(float i=0.0;i<steps;i++){
        float t = a + ds*(i+jit);
        if(t>b) break;
        vec3 p = ro + rd*t;
        gFp = t*uPix;
        float h01;
        vec4 cs;
        float dn = density(p, h01, cs);
        if(dn<=0.003) continue;
        vec3 n = normalize(p);
        float mu = mix(dot(n,uSun), -0.35, uNightMode);
        float h2; vec4 cs2;
        float toSun = density(p + uSun*(uC1-uC0)*0.45, h2, cs2) + density(p + uSun*(uC1-uC0)*1.3, h2, cs2)*0.7;
        float lit = exp(-toSun*(1.65 + cs.b*0.75));
        vec3 sc = sunColor(mu + 0.045 + h01*0.035)*1.32;
        // Base d'orage ardoise plus sombre, sommets blancs / dorés au couchant
        vec3 stormTint = mix(vec3(1.0), vec3(0.62, 0.66, 0.74), cs.b * (1.0 - h01 * 0.7));
        vec3 dustTint = mix(vec3(1.0), vec3(1.05, 0.84, 0.62), cs.a * 0.45);
        vec3 amb = skyLight(mu)*(0.9 + h01*0.9) + vec3(0.012,0.017,0.030)*max(dot(n,uMoon)+0.3,0.0);
        vec3 c = (sc*(lit*phase*0.9 + 0.06 + h01*0.22)*smoothstep(-0.09,0.12,mu) + amb) * stormTint * dustTint;
        // Éclairs illuminant les masses orageuses DE L'INTÉRIEUR côté nuit !
        float fg = 0.0;
        for(int f=0; f<6; f++){
          if(uFlashes[f].w > 0.01){
            float df = length(n - uFlashes[f].xyz);
            fg += uFlashes[f].w * exp(-sq(df / 0.032));
          }
        }
        c += vec3(0.62, 0.76, 1.0) * fg * (1.4 + dn * 2.2) * smoothstep(0.12, -0.06, mu);
        float horFade = mix(1.0, 1.0 - smoothstep(0.14, 0.42, t), smoothstep(0.85, 1.0, uNear));
        float al = (1.0 - exp(-dn*ds/(uC1-uC0)*3.1)) * horFade;
        cl.rgb += (1.0-cl.a)*al*c;
        cl.a += (1.0-cl.a)*al;
        if(cl.a>0.97) break;
      }
    }
    // voile de cirrus, plus haut
    vec2 th = sphere(ro,rd,uC1+(uC1-uC0)*0.7);
    if(th.x>0.0 && th.x<tScene){
      vec3 p = normalize(ro+rd*th.x);
      float c = cloudCover(p).g;
      float fibW = 1.0 - smoothstep(0.35, 1.3, th.x*uPix*420.0);
      float fib = mix(nz(vec3(p.x*60.0, p.y*190.0, p.z*60.0)), nz(vec3(p.x*260.0, p.y*900.0, p.z*260.0)), fibW);
      float al = c*smoothstep(0.25,0.8,fib)*0.38*mix(1.0,0.35,uNear);
      float mu = mix(dot(p,uSun), -0.35, uNightMode);
      vec3 cc = sunColor(mu+0.08)*(1.4 + 2.5*pow(max(cosV,0.0),10.0)) + skyLight(mu);
      cl.rgb = cc*al + cl.rgb*(1.0-al);
      cl.a = al + cl.a*(1.0-al);
    }
    // Rideaux de pluie sous les nuages d'orage + arc-en-ciel physique quand Soleil et pluie se rencontrent !
    if(uNear > 0.15 && ti.x > 0.0 && ti.x < tScene){
      vec3 pLow = ro + rd * mix(ti.x, min(tScene, ti.x + (uC0 - 1.0) * 1.4), 0.45);
      vec3 nLow = normalize(pLow);
      vec4 csR = cloudSample(nLow);
      if(csR.b > 0.25){
        float muR = mix(dot(nLow, uSun), -0.35, uNightMode);
        // Fines stries verticales de pluie (rideaux)
        float streak = nz(nLow * 2800.0 + vec3(0.0, uDriftT * 18.0, 0.0));
        float curtain = smoothstep(0.25, 0.85, csR.b) * (0.45 + 0.55 * streak) * uNear * 0.34;
        vec3 rainCol = mix(vec3(0.07, 0.10, 0.16), vec3(0.50, 0.58, 0.68), smoothstep(-0.04, 0.25, muR));
        cl.rgb = cl.rgb + (1.0 - cl.a) * rainCol * curtain;
        cl.a = min(0.98, cl.a + (1.0 - cl.a) * curtain * 0.75);

        // Arc-en-ciel : angle ~42° autour du point anti-solaire (-uSun), cos(42°) ≈ 0.743
        float anti = dot(rd, -uSun);
        float bowBand = 1.0 - abs(anti - 0.743) / 0.048;
        if(bowBand > 0.0 && muR > 0.04){
          vec3 bowCol = spectralRainbow((anti - 0.695) / 0.096);
          float bowA = pow(bowBand, 1.4) * smoothstep(0.04, 0.25, muR) * smoothstep(0.25, 0.70, csR.b) * uNear * 0.52;
          cl.rgb += bowCol * bowA;
        }
      }
    }

    // en plongée, les nuages s'écartent doucement du centre (sauf si on est dans un mur de cyclone dense)
    float centre = smoothstep(0.10, 0.62, length((vUv-0.5)*vec2(1.5,1.0)));
    float fade = uCloudOn*mix(1.0, 0.14 + 0.62*centre, uNear);
    cl *= fade;
  }
  vec3 rgb = ins*(1.0-cl.a*0.6) + cl.rgb;
  o = vec4(rgb, 1.0 - atmT*(1.0-cl.a));
}
`;

const BLOOM_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uStep;
uniform float uThresh;
in vec2 vUv;
out vec4 o;
vec3 s(vec2 d){
  vec3 c = texture(tSrc, vUv + d*uStep).rgb;
  if(uThresh>0.0){ float l = max(c.r,max(c.g,c.b)); c *= max(l-uThresh,0.0)/max(l,1e-4); c = min(c, vec3(6.0)); }
  return c;
}
void main(){
  vec3 c = s(vec2(0))*0.25;
  c += (s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*0.125;
  c += (s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*0.0625;
  o = vec4(c,1.0);
}
`;

/** Décor + nuages, avec la profondeur de champ : partagé par la passe intermédiaire et l'image finale. */
const COMPOSE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tVol;
uniform float uDof;
uniform vec2 uPx;
vec4 compose(vec2 uv){
  vec4 sc = texture(tScene,uv);
  vec4 vl = texture(tVol,uv);
  vec3 c = sc.rgb*(1.0-vl.a) + vl.rgb;
  return vec4(c, max(sc.a, vl.a));
}
`;

/** Faible profondeur de champ : la bande centrale (ce que l'on regarde) reste nette. */
const DOF_FRAG = /* glsl */ `
${COMPOSE}
in vec2 vUv;
out vec4 o;
void main(){
  vec4 c = compose(vUv);
  float blur = uDof * smoothstep(0.20, 0.50, abs(vUv.y-0.5));
  if(blur>0.02){
    float ws = 1.0/(1.0 + max(c.r, max(c.g, c.b)));
    vec3 acc = c.rgb*ws;
    float turn = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))); // un point lumineux s'étale en disque, pas en fleur
    for(int i=0;i<12;i++){
      float a = float(i)*2.39996 + turn;
      float r = sqrt((float(i)+0.5)/12.0)*blur*4.8;
      vec3 q = compose(vUv + vec2(cos(a),sin(a))*r*uPx).rgb;
      float w = 1.0/(1.0 + max(q.r, max(q.g, q.b))); // les éclats isolés ne laissent pas d'empreinte
      acc += q*w; ws += w;
    }
    c.rgb = acc/ws;
  }
  o = c;
}
`;

const FINAL_FRAG = /* glsl */ `
${COMPOSE}
uniform sampler2D tDof;
uniform sampler2D tBloom;
uniform sampler2D tBg;
uniform sampler2D tStage;
uniform float uStage;
uniform float uExpo;
uniform float uBgMix;
uniform float uAspect;
in vec2 vUv;
out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec4 c = uDof > 0.0 ? texture(tDof,vUv) : compose(vUv);
  // fond : atelier dans la pénombre (globe) ou nuit profonde (plongée)
  vec2 bu = (vUv-0.5)*vec2(min(uAspect/1.6,1.0), min(1.6/uAspect,1.0))+0.5;
  vec3 room = pow(texture(tBg,bu).rgb, vec3(2.2))*0.55;
  float vg = length((vUv-0.5)*vec2(uAspect,1.0));
  room *= 1.0 - 0.45*smoothstep(0.3,1.0,vg);
  vec3 bg = mix(vec3(0.0022,0.0030,0.0055), room, uBgMix);
  vec3 col = bg*(1.0-clamp(c.a,0.0,1.0)) + c.rgb;
  col += texture(tBloom,vUv).rgb*0.55;
  col = aces(col*0.92*uExpo);
  col = pow(col, vec3(1.0/2.2));
  // socle et cloche (rendus à part, déjà en sRGB prémultiplié)
  if(uStage>0.001){
    vec4 st = texture(tStage,vUv)*uStage;
    col = col*(1.0-st.a) + st.rgb;
  }
  col *= 1.0 - 0.22*smoothstep(0.55,1.15,vg);
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  o = vec4(col + (n-0.5)/255.0, 1.0);
}
`;

export class Post {
  scene: THREE.WebGLRenderTarget;
  private vol: THREE.WebGLRenderTarget;
  private b1: THREE.WebGLRenderTarget;
  private b2: THREE.WebGLRenderTarget;
  stage: THREE.WebGLRenderTarget;
  volume: THREE.ShaderMaterial;
  final: THREE.ShaderMaterial;
  private bloom: THREE.ShaderMaterial;
  private dof: THREE.ShaderMaterial;
  private comp: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(uniforms: Record<string, THREE.IUniform>, bgUrl: string) {
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.vol = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.b1 = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.b2 = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.comp = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.stage = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
    this.stage.texture.colorSpace = THREE.SRGBColorSpace;
    const mk = (frag: string, u: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false });
    this.volume = mk(VOLUME_FRAG, {
      ...uniforms,
      tDepth: { value: this.scene.depthTexture },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCam: { value: new THREE.Vector3() },
      uC0: { value: 1.02 },
      uC1: { value: 1.04 },
      uCloudOn: { value: 1 },
      uPix: { value: 0.001 },
      uStepsF: { value: 11 },
      uDriftT: { value: 0 },
      uFlashes: uniforms.uFlashes,
    });
    this.bloom = mk(BLOOM_FRAG, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uThresh: { value: 0 } });
    const bg = new THREE.TextureLoader().load(bgUrl);
    this.final = mk(FINAL_FRAG, {
      tScene: { value: this.scene.texture },
      tVol: { value: this.vol.texture },
      tBloom: { value: this.b1.texture },
      tDof: { value: this.comp.texture },
      tBg: { value: bg },
      tStage: { value: this.stage.texture },
      uStage: { value: 1 },
      uExpo: { value: 1 },
      uDof: { value: 0 },
      uBgMix: { value: 1 },
      uAspect: { value: 1.6 },
      uPx: { value: new THREE.Vector2() },
    });
    const f = this.final.uniforms;
    this.dof = mk(DOF_FRAG, { tScene: f.tScene, tVol: f.tVol, uDof: f.uDof, uPx: f.uPx });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
  }

  /** Hauteur réelle (en points) de la passe des nuages. */
  get volHeight() {
    return this.vol.height;
  }

  setSize(w: number, h: number, scale: number, volRatio = 0.5) {
    const sw = Math.max(4, Math.round(w * scale));
    const sh = Math.max(4, Math.round(h * scale));
    this.scene.setSize(sw, sh);
    this.vol.setSize(Math.round(sw * volRatio), Math.round(sh * volRatio));
    this.comp.setSize(sw, sh);
    this.b1.setSize(sw >> 2, sh >> 2);
    this.b2.setSize(sw >> 2, sh >> 2);
    this.stage.setSize(w, h);
    this.final.uniforms.uAspect.value = w / h;
    this.final.uniforms.uPx.value.set(1 / sw, 1 / sh);
  }

  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    r.setRenderTarget(t);
    r.render(this.qs, this.qc);
  }

  /** Prépare toutes les passes d'avance : aucune compilation pendant qu'on regarde. */
  warm(r: THREE.WebGLRenderer) {
    for (const m of [this.volume, this.bloom, this.dof, this.final]) {
      this.quad.material = m;
      r.setRenderTarget(m === this.final ? null : this.comp);
      r.compile(this.qs, this.qc);
    }
  }

  render(r: THREE.WebGLRenderer) {
    this.pass(r, this.volume, this.vol);
    const u = this.bloom.uniforms;
    // halo : extraction puis deux flous
    u.tSrc.value = this.scene.texture;
    u.uStep.value.set(2 / this.scene.width, 2 / this.scene.height);
    u.uThresh.value = 1.1;
    this.pass(r, this.bloom, this.b1);
    u.uThresh.value = 0;
    u.tSrc.value = this.b1.texture;
    u.uStep.value.set(2 / this.b1.width, 2 / this.b1.height);
    this.pass(r, this.bloom, this.b2);
    u.tSrc.value = this.b2.texture;
    u.uStep.value.set(3.5 / this.b1.width, 3.5 / this.b1.height);
    this.pass(r, this.bloom, this.b1);
    if (this.final.uniforms.uDof.value > 0) this.pass(r, this.dof, this.comp);
    this.pass(r, this.final, null);
  }
}
