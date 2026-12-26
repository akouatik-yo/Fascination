/**
 * Chaîne d'images : scène HDR -> volume (nuages + atmosphère) en définition réduite -> halo et flou en petit ->
 * couleurs finales à la définition du décor -> pose à l'écran avec le socle et la cloche.
 * Chaque cible est effacée avant d'être dessinée et n'est lue qu'une fois finie : la carte à tuiles ne relit rien.
 */
import * as THREE from "three";
import { COMMON } from "./shaders";

const QUAD_VERT = `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;

const VOLUME_FRAG = /* glsl */ `
${COMMON}
uniform highp sampler2D tDepth;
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
uniform float uFlashOn;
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
/** Forme commune : couverture, tour d'orage, profil vertical. Rend la matière avant bruit. */
float mass(vec3 p, out float h01, out mediump vec4 cs, out vec3 d){
  float r = length(p);
  h01 = (r-uC0)/(uC1-uC0);
  cs = vec4(0.0);
  d = p/r;
  if(h01<0.0||h01>1.0) return 0.0;
  cs = cloudSample(d);
  mediump float cov = cs.r;
  mediump float anvil = cs.g * smoothstep(0.45, 0.92, h01) * smoothstep(0.25, 0.75, cs.b);
  mediump float tot = max(cov, anvil * 0.9);
  if(tot<0.02) return 0.0;
  // Les cumulonimbus & murs de cyclone montent jusqu'en haut de la couche, les cumulus restent plus bas
  mediump float topCut = mix(0.35 + 0.35*cov, 0.98, clamp(cs.b * 1.15, 0.0, 1.0));
  return tot * smoothstep(0.0, 0.16, h01) * smoothstep(1.0, max(0.25, 1.0 - topCut * 0.78), h01);
}
float density(vec3 p, out float h01, out mediump vec4 cs){
  vec3 q;
  float m = mass(p, h01, cs, q);
  if(m<=0.0) return 0.0;
  q.y += h01*0.004;
  // Chaque bruit ne peut que creuser le nuage : dès qu'il n'en reste rien, on s'arrête sans lire les suivants
  float x = m*1.36 + 0.30;
  float hiW = mix(0.07, 0.16, uNear);
  float wBig = smoothstep(0.30, 0.95, gFp*165.0);
  mediump float n0 = wBig > 0.99 ? 0.0 : oct(q, 165.0, uDriftT);
  if(wBig > 0.01) n0 = mix(n0, nz(q*62.0 + uDriftT*0.4), wBig);
  x -= n0*0.783;
  if(x <= 0.0) return 0.0;
  x -= oct(q, 410.0, -uDriftT*1.7)*(0.35 - hiW*0.4)*1.35;
  if(x <= 0.0) return 0.0;
  x -= oct(q, 1050.0, 0.0)*hiW*1.35;
  if(uNear>0.3) x -= (nz(q*3200.0)-0.5)*0.27*uNear;
  return clamp(x*mix(1.15, 1.9, uNear), 0.0, 1.0);
}
/** Même matière sans ses deux bruits les plus fins : l'ombre portée dans le nuage n'en a pas besoin. */
float densityShade(vec3 p){
  float h01; mediump vec4 cs; vec3 q;
  float m = mass(p, h01, cs, q);
  if(m<=0.0) return 0.0;
  q.y += h01*0.004;
  float hiW = mix(0.07, 0.16, uNear);
  mediump float n0 = gFp*165.0 > 0.62 ? nz(q*62.0 + uDriftT*0.4) : nz(q*165.0 + uDriftT);
  float n = n0*0.58 + oct(q, 410.0, -uDriftT*1.7)*(0.35 - hiW*0.4) + 0.5*hiW;
  return clamp((m*1.36 - (n*1.35 - 0.30))*mix(1.15, 1.9, uNear), 0.0, 1.0);
}
float sunMu(vec3 n){ return mix(dot(n,uSun), -0.35, uNightMode); }

void main(){
  float depth = texture(tDepth,vUv).r;
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, depth*2.0-1.0, 1.0);
  v /= v.w;
  float tScene = depth>=0.999999 ? 1e8 : length(v.xyz);
  vec3 rd = normalize(mat3(uCamWorld)*normalize(v.xyz));
  vec3 ro = uCam;

  // ---- atmosphère ----
  const float RA = 1.07;
  const float HS = 0.011;
  vec2 ta = sphere(ro,rd,max(RA, uC1+(uC1-uC0)*0.7));
  if(ta.y <= max(ta.x,0.0) || ta.x > tScene){ o = vec4(0.0); return; } // le rayon ne touche ni l'air ni les nuages
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
  vec3 beta = vec3(0.80,1.75,3.9);
  vec3 ins = vec3(0.0);
  float od = 0.0;
  ta = sphere(ro,rd,RA);
  float t0 = max(ta.x,0.0), t1 = min(ta.y,tScene);
  vec2 tg = sphere(ro,rd,1.0);
  if(tg.x>0.0) t1 = min(t1,tg.x);
  float cosV = dot(rd,uSun);
  float phR = 0.75*(1.0+cosV*cosV);
  float haze = mix(0.72, 0.24, uNear);
  if(t1>t0){
    float ds = (t1-t0)/8.0;
    // La lumière change peu sur un trajet court : lue aux deux bouts ; pas à pas seulement sur les rayons rasants
    bool court = t1-t0 < 0.16;
    vec3 pA = ro + rd*t0, pB = ro + rd*t1;
    float muA = sunMu(normalize(pA)), muB = sunMu(normalize(pB));
    vec3 scA = sunColor(muA+0.03), scB = sunColor(muB+0.03);
    float duskK = 0.30*(0.4+pow(max(cosV,0.0),3.0))*(1.0-uNightMode);
    for(int i=0;i<8;i++){
      float k = (float(i)+jit)*0.125;
      vec3 p = pA + rd*(ds*(float(i)+jit));
      float r = length(p);
      float dens = exp(-max(r-1.0,0.0)/HS)*haze;
      od += dens*ds;
      float mu = court ? mix(muA, muB, k) : sunMu(p/r);
      vec3 sc = court ? mix(scA, scB, k) : sunColor(mu+0.03);
      vec3 amb = vec3(0.010,0.020,0.045)*smoothstep(-0.45,0.05,mu);
      // liseré chaud au terminateur, discret clair de nuit
      vec3 dusk = vec3(0.55,0.20,0.09)*exp(-sq((mu+0.02)/0.09))*duskK;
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
    // Grand coin de ciel clair (lu dans une version très réduite de la carte) : rien à traverser
    vec2 rough = vec2(0.0);
    if(b>a) for(int i=0;i<3;i++) rough = max(rough, textureLod(uCloudMap, ro + rd*mix(a, b, float(i)*0.5), 3.0).rg);
    if(b>a && (max(rough.r, rough.g) > 0.012 || b-a > 0.10)){
      float thick = uC1-uC0;
      // davantage de pas sur les rayons rasants au bord du globe pour des nuages cotonneux
      float chord = clamp((b-a)/max(thick*4.5, 1e-4), 0.0, 1.0);
      float steps = uStepsF + floor(chord*5.0);
      float ds = min((b-a)/steps, thick*0.48);
      float phase = 0.55 + 1.6*pow(max(cosV,0.0),8.0);
      bool court = b-a < 0.10;
      float span = 1.0/(b-a);
      float muA = sunMu(normalize(ro+rd*a)), muB = sunMu(normalize(ro+rd*b));
      vec3 scA = sunColor(muA+0.0625), scB = sunColor(muB+0.0625);
      vec3 skA = skyLight(muA), skB = skyLight(muB);
      for(float i=0.0;i<steps;i++){
        float t = a + ds*(i+jit);
        if(t>b) break;
        vec3 p = ro + rd*t;
        gFp = t*uPix;
        float h01;
        mediump vec4 cs;
        mediump float dn = density(p, h01, cs);
        if(dn<=0.003) continue;
        vec3 n = normalize(p);
        float k = (t-a)*span;
        float mu = court ? mix(muA, muB, k) : sunMu(n);
        float toSun = densityShade(p + uSun*thick*0.45) + densityShade(p + uSun*thick*1.3)*0.7;
        mediump float lit = exp(-toSun*(1.65 + cs.b*0.75));
        mediump vec3 sc = (court ? mix(scA, scB, k) : sunColor(mu + 0.045 + h01*0.035))*1.32;
        mediump vec3 sky = court ? mix(skA, skB, k) : skyLight(mu);
        // Base d'orage ardoise plus sombre, sommets blancs / dorés au couchant
        mediump vec3 stormTint = mix(vec3(1.0), vec3(0.62, 0.66, 0.74), cs.b * (1.0 - h01 * 0.7));
        mediump vec3 dustTint = mix(vec3(1.0), vec3(1.05, 0.84, 0.62), cs.a * 0.45);
        mediump vec3 amb = sky*(0.9 + h01*0.9) + vec3(0.012,0.017,0.030)*max(dot(n,uMoon)+0.3,0.0);
        mediump vec3 c = (sc*(lit*phase*0.9 + 0.06 + h01*0.22)*smoothstep(-0.09,0.12,mu) + amb) * stormTint * dustTint;
        // Éclairs illuminant les masses orageuses DE L'INTÉRIEUR côté nuit !
        if(uFlashOn > 0.5){
          float fg = 0.0;
          for(int f=0; f<6; f++){
            if(uFlashes[f].w > 0.01){
              float df = length(n - uFlashes[f].xyz);
              fg += uFlashes[f].w * exp(-sq(df / 0.032));
            }
          }
          c += vec3(0.62, 0.76, 1.0) * fg * (1.4 + dn * 2.2) * smoothstep(0.12, -0.06, mu);
        }
        mediump float horFade = mix(1.0, 1.0 - smoothstep(0.14, 0.42, t), smoothstep(0.85, 1.0, uNear));
        float al = (1.0 - exp(-dn*ds/thick*3.1)) * horFade;
        cl.rgb += (1.0-cl.a)*al*c;
        cl.a += (1.0-cl.a)*al;
        if(cl.a>0.96) break;
      }
    }
    // voile de cirrus, plus haut
    vec2 th = sphere(ro,rd,uC1+(uC1-uC0)*0.7);
    if(th.x>0.0 && th.x<tScene){
      vec3 p = normalize(ro+rd*th.x);
      float c = cloudCover(p).g;
      if(c>0.004){
        mediump float fibW = 1.0 - smoothstep(0.35, 1.3, th.x*uPix*420.0);
        mediump float fib = nz(vec3(p.x*60.0, p.y*190.0, p.z*60.0));
        if(fibW>0.0) fib = mix(fib, nz(vec3(p.x*260.0, p.y*900.0, p.z*260.0)), fibW);
        float al = c*smoothstep(0.25,0.8,fib)*0.38*mix(1.0,0.35,uNear);
        float mu = sunMu(p);
        vec3 cc = sunColor(mu+0.08)*(1.4 + 2.5*pow(max(cosV,0.0),10.0)) + skyLight(mu);
        cl.rgb = cc*al + cl.rgb*(1.0-al);
        cl.a = al + cl.a*(1.0-al);
      }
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

/** Décor + nuages. */
const COMPOSE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tVol;
vec4 compose(vec2 uv){
  vec4 sc = texture(tScene,uv);
  vec4 vl = texture(tVol,uv);
  return vec4(sc.rgb*(1.0-vl.a) + vl.rgb, max(sc.a, vl.a));
}
`;

/** Faible profondeur de champ, calculée en demi-définition : la bande centrale (ce que l'on regarde) n'est pas touchée. */
const DOF_FRAG = /* glsl */ `
${COMPOSE}
uniform float uDof;
uniform vec2 uPx;
in vec2 vUv;
out vec4 o;
void main(){
  float r1 = uDof * smoothstep(0.20, 0.50, abs(vUv.y-0.5)) * 4.8;
  if(r1 < 0.08){ o = vec4(0.0); return; }
  vec3 c = compose(vUv).rgb;
  float ws = 1.0/(1.0 + max(c.r, max(c.g, c.b)));
  vec3 acc = c*ws;
  for(int i=0;i<12;i++){
    float a = float(i)*2.39996;
    float r = sqrt((float(i)+0.5)/12.0)*r1;
    vec3 q = compose(vUv + vec2(cos(a),sin(a))*r*uPx).rgb;
    float w = 1.0/(1.0 + max(q.r, max(q.g, q.b))); // les éclats isolés ne laissent pas d'empreinte
    acc += q*w; ws += w;
  }
  o = vec4(acc/ws, 1.0);
}
`;

/** Couleurs finales, à la définition du décor : fond, halo, ton filmique, coins adoucis. */
const GRADE_FRAG = /* glsl */ `
${COMPOSE}
uniform sampler2D tDof;
uniform sampler2D tBloom;
uniform sampler2D tBg;
uniform float uDof;
uniform float uHalo;
uniform float uExpo;
uniform float uBgMix;
uniform float uAspect;
in vec2 vUv;
out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec4 c = compose(vUv);
  if(uDof > 0.0){
    float r = uDof * smoothstep(0.20, 0.50, abs(vUv.y-0.5)) * 4.8;
    if(r > 0.1) c.rgb = mix(c.rgb, texture(tDof,vUv).rgb, smoothstep(0.1, 1.5, r));
  }
  if(c.a < 0.999){
    // fond : atelier dans la pénombre (globe sous cloche) ou nuit profonde (plongée, ciel étoilé)
    vec3 bg = vec3(0.0022,0.0030,0.0055);
    if(uBgMix > 0.0){
      vec2 bu = (vUv-0.5)*vec2(min(uAspect/1.6,1.0), min(1.6/uAspect,1.0))+0.5;
      vec3 room = pow(texture(tBg,bu).rgb, vec3(2.2))*0.55;
      room *= 1.0 - 0.45*smoothstep(0.3,1.0,length((vUv-0.5)*vec2(uAspect,1.0)));
      bg = mix(bg, room, uBgMix);
    }
    c.rgb += bg*(1.0-clamp(c.a,0.0,1.0));
  }
  if(uHalo > 0.0) c.rgb += texture(tBloom,vUv).rgb*0.55;
  vec3 col = pow(aces(c.rgb*0.92*uExpo), vec3(1.0/2.2));
  col *= 1.0 - 0.22*smoothstep(0.55,1.15,length((vUv-0.5)*vec2(uAspect,1.0)));   // coins adoucis
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
  o = vec4(col + (n-0.5)/255.0, 1.0);
}
`;

/** Pose à l'écran : agrandissement, puis socle et cloche, toujours en pleine définition. */
const FINAL_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D tImage;
uniform sampler2D tStage;
uniform float uStage;
uniform float uAspect;
in highp vec2 vUv;
out vec4 o;
void main(){
  vec3 col = texture(tImage,vUv).rgb;
  // socle et cloche (rendus à part, déjà en sRGB prémultiplié)
  if(uStage>0.001){
    vec4 st = texture(tStage,vUv)*uStage;
    col = col*(1.0-st.a) + st.rgb*(1.0 - 0.22*smoothstep(0.55,1.15,length((vUv-0.5)*vec2(uAspect,1.0))));
  }
  o = vec4(col, 1.0);
}
`;

export class Post {
  scene: THREE.WebGLRenderTarget;
  private vol: THREE.WebGLRenderTarget;
  private b1: THREE.WebGLRenderTarget;
  private b2: THREE.WebGLRenderTarget;
  stage: THREE.WebGLRenderTarget;
  volume: THREE.ShaderMaterial;
  grade: THREE.ShaderMaterial;
  final: THREE.ShaderMaterial;
  private bloom: THREE.ShaderMaterial;
  private dof: THREE.ShaderMaterial;
  private soft: THREE.WebGLRenderTarget;
  private image: THREE.WebGLRenderTarget;
  /** Halo et profondeur de champ en service (coupés le temps d'une mesure). */
  effects = true;
  /** Faux pendant la préparation : rien n'est encore posé à l'écran. */
  shown = false;
  private quad: THREE.Mesh;
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(uniforms: Record<string, THREE.IUniform>, bg: THREE.Texture) {
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.vol = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.b1 = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.b2 = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.soft = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.image = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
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
    this.bloom.name = "halo";
    this.volume.name = "volume";
    this.grade = mk(GRADE_FRAG, {
      tScene: { value: this.scene.texture },
      tVol: { value: this.vol.texture },
      tBloom: { value: this.b1.texture },
      tDof: { value: this.soft.texture },
      tBg: { value: bg },
      uHalo: { value: 1 },
      uExpo: { value: 1 },
      uDof: { value: 0 },
      uBgMix: { value: 1 },
      uAspect: { value: 1.6 },
    });
    this.grade.name = "couleurs";
    const g = this.grade.uniforms;
    this.dof = mk(DOF_FRAG, { tScene: g.tScene, tVol: g.tVol, uDof: g.uDof, uPx: { value: new THREE.Vector2() } });
    this.dof.name = "flou";
    this.final = mk(FINAL_FRAG, { tImage: { value: this.image.texture }, tStage: { value: this.stage.texture }, uStage: { value: 1 }, uAspect: g.uAspect });
    this.final.name = "pose";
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
    this.soft.setSize(sw >> 1, sh >> 1);
    this.image.setSize(sw, sh);
    this.b1.setSize(sw >> 2, sh >> 2);
    this.b2.setSize(sw >> 2, sh >> 2);
    this.stage.setSize(w, h);
    this.final.uniforms.uAspect.value = w / h;
    this.dof.uniforms.uPx.value.set(1 / sw, 1 / sh);
  }

  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    r.setRenderTarget(t);
    r.render(this.qs, this.qc);
  }

  /** Prépare toutes les passes d'avance, une par morceau : aucune compilation pendant qu'on regarde. */
  warm(r: THREE.WebGLRenderer) {
    return [this.volume, this.bloom, this.dof, this.grade, this.final].map((m) => () => {
      this.quad.material = m;
      r.setRenderTarget(m === this.final ? null : m === this.grade ? this.image : this.soft);
      r.compile(this.qs, this.qc);
    });
  }

  /** `air` faux : la vue a bougé de moins d'une fraction de point, les nuages de l'image précédente servent encore. */
  render(r: THREE.WebGLRenderer, air = true) {
    if (air) this.pass(r, this.volume, this.vol);
    const g = this.grade.uniforms;
    g.uHalo.value = this.effects ? 1 : 0;
    if (!this.effects) g.uDof.value = 0;
    if (this.effects) this.glow(r);
    if (g.uDof.value > 0) this.pass(r, this.dof, this.soft);
    this.pass(r, this.grade, this.image);
    if (this.shown) this.pass(r, this.final, null);
  }

  private glow(r: THREE.WebGLRenderer) {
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
  }
}
