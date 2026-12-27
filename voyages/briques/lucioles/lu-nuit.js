/* Les lucioles — la nuit : la lumière des lucioles s'accumule dans un tampon flottant réduit, une couche par profondeur,
   puis éclaire la matière (le pré, les rameaux, les herbes). Deux passes : la lumière, puis l'image. */
'use strict';
(function () {
  const IW = 1536, IH = 1024, NL = 1400, K = Math.log(0.9), KL = Math.log(30) - Math.log(0.9);
  /* commun à tous les nuanceurs d'image */
  const COMMUN = `
uniform vec4 uVue; uniform vec2 uRes; uniform sampler2D uL; uniform float uEch, uT, uP, uVille, uFondu;
const vec3 LUC = vec3(0.86, 0.92, 0.17);
vec3 eclaire(vec3 a){ return mix(a, vec3(dot(a, vec3(0.3,0.55,0.15))), 0.48); }   /* sous la lueur, l'herbe garde sa teinte de nuit */
vec4 poids(float z){ float x = clamp(log(z/1.35)/0.72, 0.0, 3.0); return clamp(1.0 - abs(vec4(x) - vec4(0.,1.,2.,3.)), 0.0, 1.0); }
float lumiere(vec2 uv, float z){ return dot(texture(uL, uv), poids(z)) * uEch; }
vec2 versLampe(vec2 uv, float z){ vec2 e = vec2(5.0)/uRes; vec4 w = poids(z);
  vec2 g = vec2(dot(texture(uL, uv+vec2(e.x,0.)) - texture(uL, uv-vec2(e.x,0.)), w), dot(texture(uL, uv+vec2(0.,e.y)) - texture(uL, uv-vec2(0.,e.y)), w));
  return g / (length(g) + 1e-4); }
uniform float uVallee;
vec3 ambiante(float z){ return mix(vec3(0.0035, 0.0085, 0.017), vec3(0.006, 0.013, 0.036), smoothstep(1.3, 5.0, z)) * (1.0 + uP*0.25) + vec3(0.006,0.002,0.0)*uP*smoothstep(4.0, 22.0, z); }
vec3 brumeCoul(){ return mix(vec3(0.0035, 0.0085, 0.022), vec3(0.008, 0.009, 0.018), uP*0.55); }
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
/* deux nappes basses et lentes (vallée seulement) ; les lucioles qui passent dedans les éclairent */
vec3 nappes(vec3 c, vec2 p, float z, vec2 st){
  if (uVallee < 0.5) return c;
  float a = exp(-pow((p.y - 548.0 - 9.0*sin(p.x*0.007 + uT*0.05))/24.0, 2.0)) * smoothstep(0.30, 0.80, bruit(vec2(p.x*0.007 - uT*0.045, p.y*0.030))) * smoothstep(3.0, 4.5, z);
  float b = exp(-pow((p.y - 652.0 - 14.0*sin(p.x*0.005 - uT*0.04 + 2.0))/34.0, 2.0)) * smoothstep(0.42, 0.88, bruit(vec2(p.x*0.0055 + uT*0.035 + 7.0, p.y*0.022))) * smoothstep(1.7, 2.6, z);
  float d = a*0.75 + b*0.55; if (d < 0.015) return c;
  vec2 e = vec2(26.0, 14.0)/uVue.zw; float L = 0.0;
  for (int k=0;k<6;k++){ vec2 o = vec2(float(k%3) - 1.0, k < 3 ? -0.6 : 0.6); L += dot(texture(uL, st + o*e), vec4(0.25, 0.8, 1.0, 1.0)); }
  return mix(c, vec3(0.006, 0.013, 0.028)*(1.0 + 0.3*uP) + LUC*L*uEch*0.030, min(d, 0.8)*0.62);
}
`;
  const DEV = `
vec3 developper(vec3 c){ c = 1.0 - exp(-c*1.15); c = pow(max(c,0.0), vec3(1.0/2.2)); return c*uFondu + (h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0; }
`;
  const VS_PLEIN = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  const FS_PAYS = COMMUN + DEV + `
uniform sampler2D uA, uD, uCiel; uniform vec4 uLampe[8]; out vec4 o;
/* la lisière du sol : la lueur s'y fond au lieu de s'arrêter sur une ligne */
float lisiere(float x){ return x < 480.0 ? mix(415.0, 505.0, clamp(x/480.0, 0.0, 1.0)) : x < 1060.0 ? 521.0 : mix(520.0, 440.0, clamp((x-1060.0)/450.0, 0.0, 1.0)); }
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 q = vec2(st.x, 1.0-st.y); vec2 p = uVue.xy + q*uVue.zw;
  vec2 uv = p/vec2(${IW}.0, ${IH}.0);
  vec4 a = texture(uA, uv);
  float z = exp(${K.toFixed(5)} + ${KL.toFixed(5)}*texture(uD, uv).r);
  /* ciel : dernière clarté froide, étoiles, Voie lactée, lueur du hameau */
  float h = clamp((440.0 - p.y)/440.0, 0.0, 1.0);
  vec3 ciel = mix(vec3(0.018,0.062,0.20), vec3(0.0012,0.0042,0.022), pow(h, 0.55));
  if (a.a < 0.995) {
    float clair = 1.0 - 0.88*uVille;
    float voie = 0.0;
    vec3 ct = pow(texture(uCiel, vec2(p.x/1536.0, p.y/900.0 + 0.27)).rgb, vec3(2.2));
    ciel += max(ct - 0.005, 0.0)*vec3(0.60,0.85,1.3)*(0.28 + 1.45*(1.0-uVille)*(1.0-uVille))*smoothstep(0.02, 0.35, h);
    for (int k=0;k<2;k++){ float g = k==0 ? 9.0 : 3.6; vec2 c = floor(p/g); float r = h21(c + float(k)*17.0);
      float seuil = k==0 ? 0.93 : 0.975 - voie;
      if (r > seuil){ vec2 d = p - (c + 0.2 + 0.6*vec2(h21(c+3.1), h21(c+7.7)))*g; float e = pow(h21(c+1.3), 6.0);
        ciel += vec3(0.75,0.83,1.0) * exp(-dot(d,d)*1.7) * (0.04 + (k==0?1.0:0.25)*e) * clair * smoothstep(0.0,0.3,h+0.05) * (0.85+0.15*sin(uT*2.0+r*90.0)); } }
  }
  vec2 dv = (p - vec2(1030.0, 455.0)) * vec2(1.0, 2.3);
  float lueur = uVille*(0.7*exp(-length(dv)/150.0) + 0.16*exp(-length(dv)/380.0));
  ciel += vec3(0.075, 0.026, 0.002)*lueur;
  /* la matière, éclairée */
  vec3 alb = pow(a.rgb, vec3(2.2));
  float l = lumiere(st, z);
  vec2 e = vec2(1.6/${IW}.0, 1.6/${IH}.0);
  vec2 n = -vec2(texture(uA, uv+vec2(e.x,0.)).g - texture(uA, uv-vec2(e.x,0.)).g, texture(uA, uv+vec2(0.,e.y)).g - texture(uA, uv-vec2(0.,e.y)).g);
  vec2 g = versLampe(st, z); g.y = -g.y;
  float relief = clamp(1.0 + 4.5*dot(n, g), 0.12, 3.0);
  float fin = dot(alb, vec3(0.3,0.6,0.1));
  l *= 0.45 + 1.1*smoothstep(0.2, 0.8, bruit(p*vec2(0.085, 0.028))*0.65 + bruit(p*vec2(0.21,0.09))*0.35);   /* la lumière se prend dans les touffes, pas en bulles */
  float proche = 1.0 - smoothstep(2.0, 6.0, z);
  vec3 c = alb * ambiante(z) * (0.42 + 0.58*smoothstep(1.0, 4.0, z)); c += eclaire(alb) * LUC * l * 0.33 * relief * (0.22 + 1.5*smoothstep(0.02, 0.30, fin));
  c += alb.g * vec3(0.004,0.010,0.026) * max(-n.y*4.0, 0.0);                    /* le ciel accroche les arêtes */
  float brume = 1.0 - exp(-max(z - 2.5, 0.0)*0.05);
  l *= 1.0 - 0.8*smoothstep(3.2, 9.0, z);
  l *= mix(1.0, 0.12 + 0.88*smoothstep(-8.0, 75.0, p.y - lisiere(p.x) + (bruit(p*0.03)-0.5)*30.0), smoothstep(2.6, 4.6, z)*uVallee);
  c = mix(c, brumeCoul()*(z > 20.0 ? 1.0 : 0.6) + alb*0.012, brume);
  c += LUC*l*0.008*smoothstep(1.8, 6.0, z)*(0.4+bruit(p*0.02+uT*0.03));
  c = nappes(c, p, z, st);
  /* le hameau : murs et toits sous les lampes */
  for (int i=0;i<8;i++){ if (uLampe[i].z <= 0.0) continue; vec2 d = p - uLampe[i].xy - vec2(0.0, uLampe[i].w > 0.5 ? 7.0 : 0.0);
    if (z > 8.0) c += (alb*1.3+0.012) * vec3(1.0,0.46,0.12) * uLampe[i].z * exp(-dot(d,d*vec2(1.0,2.0))/(uLampe[i].w > 0.5 ? 420.0 : 70.0)) * 0.55; }
  c = mix(ciel, c, a.a);
  o = vec4(developper(c), 1.0);
}`;
  /* rameaux et herbes : des quads tirés d'une planche */
  const VS_PLANTE = COMMUN + `
layout(location=0) in vec4 aPos; /* pied x,y ; largeur, hauteur */
layout(location=1) in vec4 aUv;  layout(location=2) in vec4 aVar; /* angle, z, teinte, miroir */
out vec2 vP; out vec2 vUv; flat out vec4 vR; flat out vec2 vVar; flat out float vAng;
void main(){
  vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)/5.0); float h = c.y;
  float ang = aVar.x + (0.05*sin(uT*1.1 + aPos.x*0.013 + aPos.y*0.007) + 0.03*sin(uT*2.3 + aPos.x*0.05))*(0.4+h*h)*h;
  vec2 q = vec2((c.x-0.5)*aPos.z, -h*aPos.w); float s = sin(ang), k = cos(ang); q = vec2(k*q.x - s*q.y, s*q.x + k*q.y);
  vec2 p = aPos.xy + q; vP = p; vec2 e = (p - uVue.xy)/uVue.zw;
  float d = clamp((log(aVar.y) - (${K.toFixed(5)}))/${KL.toFixed(5)}, 0.0, 1.0);
  gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, d*2.0-1.0, 1.0);
  float u = aVar.w > 0.5 ? 1.0-c.x : c.x; vUv = aUv.xy + vec2(u, 1.0-h)*aUv.zw; vR = aUv; vVar = aVar.yz; vAng = ang * 1.0;
}`;
  const FS_PLANTE = COMMUN + DEV + `
uniform sampler2D uA; in vec2 vP; in vec2 vUv; flat in vec4 vR; flat in vec2 vVar; flat in float vAng; out vec4 o;
void main(){
  vec4 a = texture(uA, vUv, -0.35); if (a.a < 0.04) discard;
  float z = vVar.x; vec2 st = gl_FragCoord.xy/uRes;
  float haut = clamp(a.a - texture(uA, clamp(vUv - vec2(0.0, 2.5/853.0), vR.xy, vR.xy+vR.zw)).a, 0.0, 1.0);
  vec3 alb = pow(a.rgb, vec3(2.2)); float brut = lumiere(st, z); float bord = 0.0;
  if (brut > 0.003) { vec2 g = versLampe(st, z); vec2 gi = vec2(g.x, -g.y); float s = sin(-vAng), k = cos(vAng); gi = vec2(k*gi.x - s*gi.y, s*gi.x + k*gi.y);
    bord = clamp(a.a - texture(uA, clamp(vUv + gi*vec2(3.5/1280.0, 3.5/853.0), vR.xy, vR.xy+vR.zw)).a, 0.0, 1.0); }
  float l = brut * (1.0 - 0.8*smoothstep(3.2, 9.0, z)) * (0.3 + 1.4*pow(h21(vec2(vVar.x*91.7, vVar.y*53.3) + vR.xy*7.0), 2.0));
  vec3 c = alb*ambiante(z)*vVar.y*0.8 + eclaire(alb)*LUC*l*(0.55*vVar.y+0.25)*0.34 + LUC*l*bord*0.06 + vec3(0.004,0.013,0.040)*haut*vVar.y*vVar.y;
  /* la rosée : quelques perles sur les arêtes, qui renvoient la lumière proche */
  if (z < 2.2 && bord > 0.25) { vec2 cel = floor((vUv*vec2(1280.0,853.0))/3.0); if (h21(cel) > 0.955) c += (LUC*0.6+0.4*vec3(0.5,0.8,0.6))*(l*0.9 + 0.012)*bord; }
  c = mix(c, brumeCoul()*0.6, 1.0 - exp(-max(z - 3.0, 0.0)*0.05));
  c = nappes(c, vP, z, st);
  o = vec4(developper(c), a.a);
}`;
  /* le tout premier plan (facultatif : sc.devant) : grandes feuilles, gouttes, et les lucioles posées qui les éclairent de près */
  const VS_DEVANT = COMMUN + `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aUv; layout(location=2) in vec4 aVar; /* angle, miroir, genre, ancrage */
out vec2 vP; out vec2 vUv; flat out vec4 vR; flat out vec4 vV;
void main(){
  vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)); vec2 q = (c - 0.5)*aPos.zw; float s = sin(aVar.x), k = cos(aVar.x);
  if (aVar.z < 0.5) q.x += sin(uT*0.8 + aPos.x*0.02)*5.0*(1.0 - c.y);
  if (aVar.z < -0.5) { q.y *= 1.0 - 0.55*(c.x - 0.5); q.x *= 0.66; q.y += q.x*0.34; }
  vec2 p = aPos.xy + vec2(k*q.x - s*q.y, s*q.x + k*q.y); p.y += aVar.w > 0.5 ? uVue.y - 37.0 : uVue.y + uVue.w - 997.0;
  vP = p; vUv = aUv.xy + vec2(aVar.y > 0.5 ? 1.0-c.x : c.x, c.y)*aUv.zw; vR = aUv; vV = aVar;
  vec2 e = (p - uVue.xy)/uVue.zw; float d = clamp((log(1.0) - (${K.toFixed(5)}))/${KL.toFixed(5)}, 0.0, 1.0);
  gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, d*2.0-1.0, 1.0);
}`;
  const FS_DEVANT = COMMUN + DEV + `
uniform sampler2D uA; uniform vec4 uF[6]; in vec2 vP; in vec2 vUv; flat in vec4 vR; flat in vec4 vV; out vec4 o;
void main(){
  vec4 a = texture(uA, vUv, -0.3);
  if (vV.z > 2.5) { /* une tige, sans image */ float v = vUv.y, x = mix(0.25, 0.75, pow(v, 1.6));
    float al = 1.0 - smoothstep(0.035 + 0.03*v, 0.075 + 0.03*v, abs(vUv.x - x)); a = vec4(0.20, 0.30, 0.10, al); }
  if (a.a < 0.05) discard;
  vec2 st = gl_FragCoord.xy/uRes; vec3 alb = pow(a.rgb, vec3(2.2)), L3 = vec3(0.3,0.6,0.1);
  float lum = dot(alb, L3), lm = dot(pow(textureLod(uA, vUv, 3.0).rgb, vec3(2.2)), L3);
  vec2 t = vec2(2.0/1536.0, 2.0/1024.0);
  vec2 n = -vec2(texture(uA, vUv+vec2(t.x,0)).g - texture(uA, vUv-vec2(t.x,0)).g, texture(uA, vUv+vec2(0,t.y)).g - texture(uA, vUv-vec2(0,t.y)).g);
  if (vV.y > 0.5) n.x = -n.x;
  float s = sin(vV.x), k = cos(vV.x); n = vec2(k*n.x - s*n.y, s*n.x + k*n.y);
  float L = 0.0, Lm = 0.0;
  vec2 off = vec2(0.0, uVue.y + uVue.w - 997.0);
  float posee = step(vV.z, -0.5);   /* la feuille d'une posée : chute plus vive depuis la lanterne */
  for (int i=0;i<6;i++){ if (uF[i].z <= 0.0) continue; vec2 d = uF[i].xy + off - vP; float q = dot(d,d)/(uF[i].w*uF[i].w); if (q >= 1.0) continue;
    float f = uF[i].z*(1.0-q)*(1.0-q)/(1.0+mix(6.0, 17.0, posee)*q)*1.7; L += f*clamp(1.0 + 4.5*dot(n, d/(length(d)+1.0)), 0.12, 3.0); Lm += f; }
  float det = clamp(pow((lum+0.015)/(lm+0.015), 1.6), 0.4, 2.6);
  vec3 c = alb*ambiante(1.0)*(vV.z > 0.5 && vV.z < 1.5 ? 0.14 : (vV.z < -0.5 ? 0.8 : 0.55));
  float haut = clamp(a.a - texture(uA, clamp(vUv - vec2(0.0, 3.0/1024.0), vR.xy, vR.xy+vR.zw)).a, 0.0, 1.0);
  if (vV.z < 0.5 || vV.z > 2.5) c += vec3(0.0006,0.0018,0.006)*haut;
  if (vV.z < 0.5 || vV.z > 2.5) { vec3 lp = eclaire(alb)*LUC*L*det*1.5;
    /* moitié moins de lumière, les nervures gardées, et un bord du haut qui se perd par places */
    if (posee > 0.5) lp *= 0.5*clamp(det*det, 0.25, 1.9)*(0.30 + 1.1*bruit(vP*0.055)*bruit(vP*0.021 + 3.0) + 0.45*bruit(vP*0.17));
    c += lp;
    float sat = (max(a.r,max(a.g,a.b)) - min(a.r,min(a.g,a.b)))/(max(a.r,max(a.g,a.b))+0.01);
    float perle = smoothstep(0.52, 0.82, a.g) * smoothstep(0.62, 0.30, sat) * step(vV.z, 0.5);
    c += (LUC*0.7 + vec3(0.25,0.3,0.25))*perle*(Lm*3.0 + 0.004);
  } else if (vV.z < 1.5) c += eclaire(alb)*LUC*lumiere(st, 1.0)*0.02;
  else { float lant = smoothstep(0.55,0.75,a.r)*smoothstep(0.55,0.75,a.g)*smoothstep(0.6,0.35,a.b); c += alb*LUC*Lm*0.35 + vec3(0.9,1.0,0.3)*lant*min(Lm, 1.0)*2.2; }
  o = vec4(developper(c), a.a);
}`;
  const VS_TACHE = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; out vec2 vq; flat out vec4 vI; flat out float vg;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vec2 p = a.xy + c*a.z*vec2(1.0, 0.85); vec2 e = (p-uVue.xy)/uVue.zw;
  float x = clamp(log(b.x/1.35)/0.72, 0.0, 3.0); vI = clamp(1.0-abs(vec4(x)-vec4(0.,1.,2.,3.)), 0.0, 1.0)*a.w; vg = b.y; vq = c; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_TACHE = `uniform float uEch; in vec2 vq; flat in vec4 vI; flat in float vg; out vec4 o;
void main(){ float an = atan(vq.y, vq.x); float q = dot(vq,vq)*(1.0 + 0.30*sin(3.0*an + vg) + 0.20*sin(5.0*an + vg*2.3)); if (q >= 1.0) discard; float m = 1.0-q; float f = m*m*(1.0/(1.0+14.0*q) + 0.05); o = vI*f/uEch; }`;
  /* le point : un cœur net, un halo fin ; type 1 : lampe orangée ; type 2 : goutte de rosée */
  const VS_POINT = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; out vec2 vq; flat out vec4 vb; flat out float vr;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vec2 p = a.xy + c*a.z*7.0; vec2 e = (p-uVue.xy)/uVue.zw;
  float d = clamp((log(b.x) - (${K.toFixed(5)}))/${KL.toFixed(5)} - 0.015, 0.0, 1.0);
  vq = c*7.0; vr = a.z; vb = vec4(a.w, b.y, b.z, 0); gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, d*2.0-1.0, 1); }`;
  const FS_POINT = `uniform float uFondu; in vec2 vq; flat in vec4 vb; flat in float vr; out vec4 o;
void main(){ float r = length(vq); if (r > 7.0) discard;
  float coeur = 1.0 - smoothstep(0.55, 1.35, r), halo = 0.20*exp(-r*r*0.26) + 0.028*exp(-r*0.75)*(1.0 - r/7.0);
  vec3 c = vec3(0.90,1.0,0.22); vec3 blanc = vec3(1.0,1.0,0.80);
  if (vb.y > 0.5) { c = vec3(1.0,0.55,0.16); blanc = vec3(1.0,0.86,0.55); coeur = exp(-r*r*1.1); }
  if (vb.y > 1.5) { c = vec3(0.90,1.0,0.22); blanc = vec3(1.0,0.99,0.74); coeur = exp(-r*r*1.1); halo = 0.30*exp(-r*r*0.14) + 0.075*exp(-r*0.55)*(1.0 - r/7.0); }
  o = vec4((mix(c, blanc, coeur*0.92)*coeur + c*halo)*min(vb.x,1.0)*uFondu, 1.0); }`;

  function creer(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 absent');
    const flottant = !!gl.getExtension('EXT_color_buffer_float');
    const N = { gl, flottant, ech: flottant ? 1 : 4, fondu: 1, P: 1, ville: 1 };
    const P = { pays: LU.programme(gl, VS_PLEIN, FS_PAYS), plante: LU.programme(gl, VS_PLANTE, FS_PLANTE), tache: LU.programme(gl, VS_TACHE, FS_TACHE), point: LU.programme(gl, VS_POINT, FS_POINT), devant: LU.programme(gl, VS_DEVANT, FS_DEVANT) };
    N.P0 = P;
    N.taches = LU.lot(gl, NL, 2); N.points = LU.lot(gl, NL + 400, 2);
    const texL = gl.createTexture(), fbo = gl.createFramebuffer(); let lw = 0, lh = 0;
    N.taille = (w, h) => {
      canvas.width = w; canvas.height = h; lw = Math.max(2, w >> 2); lh = Math.max(2, h >> 2);
      gl.bindTexture(gl.TEXTURE_2D, texL); gl.texImage2D(gl.TEXTURE_2D, 0, flottant ? gl.RGBA16F : gl.RGBA8, lw, lh, 0, gl.RGBA, flottant ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texL, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      N.lumiere = [lw, lh];
    };
    const commun = (p, vue, t) => { const u = p.u; gl.useProgram(p.p);
      if (u.uVue) gl.uniform4fv(u.uVue, vue); if (u.uRes) gl.uniform2f(u.uRes, canvas.width, canvas.height); if (u.uL) gl.uniform1i(u.uL, 1);
      if (u.uEch) gl.uniform1f(u.uEch, N.ech); if (u.uT) gl.uniform1f(u.uT, t); if (u.uP) gl.uniform1f(u.uP, N.P); if (u.uVille) gl.uniform1f(u.uVille, N.ville); if (u.uFondu) gl.uniform1f(u.uFondu, N.fondu); if (u.uVallee) gl.uniform1f(u.uVallee, N.vallee); };
    const tex = (unite, t) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); };
    /* scene = { vue, fond:{a,d}, lampes, plantes:[{lot,tex}] } */
    N.rendre = (sc, t) => {
      const vue = sc.vue; N.vallee = sc.vallee ? 1 : 0;
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, lw, lh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); tex(1, null); commun(P.tache, vue, t); N.taches.dessiner();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND); tex(1, texL);
      commun(P.pays, vue, t); tex(0, sc.fond.a); gl.uniform1i(P.pays.u.uA, 0); tex(2, sc.fond.d); gl.uniform1i(P.pays.u.uD, 2); gl.uniform4fv(P.pays.u.uLampe, sc.lampes); tex(3, sc.fond.ciel); gl.uniform1i(P.pays.u.uCiel, 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      commun(P.plante, vue, t); gl.uniform1i(P.plante.u.uA, 0);
      for (const pl of sc.plantes) { tex(0, pl.tex); pl.lot.dessiner(12); }
      if (sc.devant) { commun(P.devant, vue, t); gl.uniform1i(P.devant.u.uA, 0); gl.uniform4fv(P.devant.u.uF, sc.devant.f); tex(0, sc.devant.tex); sc.devant.lot.dessiner(4); }
      gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); commun(P.point, vue, t); N.points.dessiner();
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    return N;
  }
  LU.nuit = { creer, COMMUN, VS_PLEIN };
})();
