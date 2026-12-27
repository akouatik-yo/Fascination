/* Les lucioles — la nuit : la lumière des lucioles s'accumule dans un tampon flottant réduit, une couche par profondeur,
   puis éclaire la matière (le pré, les rameaux, les herbes).
   Rien de caché n'est calculé en beau : les cœurs opaques d'abord, du plus près au plus loin, qui n'écrivent que ce qui se voit ;
   puis le pays, là où rien ne le couvre ; puis les bords fins, du plus loin au plus près. Ce qui ne change jamais (relief des
   peintures, touffes, bords des feuilles) est calculé une fois au départ, dans des textures. */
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
vec2 versLampe(vec2 uv, float z){ vec2 e = vec2(10.0)/uRes; vec4 w = poids(z), c = texture(uL, uv);
  vec2 g = vec2(dot(texture(uL, uv+vec2(e.x,0.)) - c, w), dot(texture(uL, uv+vec2(0.,e.y)) - c, w));
  return g / (length(g) + 1e-4); }
uniform float uVallee;
vec3 ambiante(float z){ return mix(vec3(0.0035, 0.0085, 0.017), vec3(0.006, 0.013, 0.036), smoothstep(1.3, 5.0, z)) * (1.0 + uP*0.25) + vec3(0.006,0.002,0.0)*uP*smoothstep(4.0, 22.0, z); }
vec3 brumeCoul(){ return mix(vec3(0.0035, 0.0085, 0.022), vec3(0.008, 0.009, 0.018), uP*0.55); }
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/* le même bruit, lu dans une petite texture (une lecture au lieu de quatre hachages) */
uniform sampler2D uBruit;
float bruit(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(uBruit, (i + f*f*(3.0-2.0*f) + 0.5)/256.0, 0.0).r; }
/* deux nappes basses et lentes (vallée seulement) ; les lucioles qui passent dedans les éclairent */
vec4 nappe(vec2 p, float z, vec2 st){   /* couleur, part */
  if (uVallee < 0.5 || z < 1.7 || p.y < 470.0 || p.y > 770.0) return vec4(0.0);
  float a = exp(-pow((p.y - 548.0 - 9.0*sin(p.x*0.007 + uT*0.05))/24.0, 2.0)) * smoothstep(0.30, 0.80, bruit(vec2(p.x*0.007 - uT*0.045 + 40.0, p.y*0.030))) * smoothstep(3.0, 4.5, z);
  float b = exp(-pow((p.y - 652.0 - 14.0*sin(p.x*0.005 - uT*0.04 + 2.0))/34.0, 2.0)) * smoothstep(0.42, 0.88, bruit(vec2(p.x*0.0055 + uT*0.035 + 7.0, p.y*0.022))) * smoothstep(1.7, 2.6, z);
  float d = a*0.75 + b*0.55; if (d < 0.015) return vec4(0.0);
  vec2 e = vec2(26.0, 14.0)/uVue.zw; float L = 0.0;
  for (int k=0;k<6;k++){ vec2 o = vec2(float(k%3) - 1.0, k < 3 ? -0.6 : 0.6); L += dot(textureLod(uL, st + o*e, 0.0), vec4(0.25, 0.8, 1.0, 1.0)); }
  return vec4(vec3(0.006, 0.013, 0.028)*(1.0 + 0.3*uP) + LUC*L*uEch*0.030, min(d, 0.8)*0.62);
}
`;
  const DEV = `
uniform float uGrain;
vec3 developper(vec3 c){ c = 1.0 - exp(-c*1.15); c = pow(max(c,0.0), vec3(1.0/2.2)); return c*uFondu + uGrain*(h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0; }
`;
  const VS_PLEIN = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  const VS_FOND = `void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 1.0, 1.0); }`;
  /* une fois pour toutes : relief (rg), profondeur (b), touffes (a) */
  const FS_CUIT_PAYS = COMMUN + `
uniform sampler2D uA, uD; out vec4 o;
void main(){ vec2 ts = vec2(${IW}.0, ${IH}.0), uv = gl_FragCoord.xy/ts, p = gl_FragCoord.xy, e = 1.6/ts;
  vec2 n = -vec2(textureLod(uA, uv+vec2(e.x,0.), 0.0).g - textureLod(uA, uv-vec2(e.x,0.), 0.0).g, textureLod(uA, uv+vec2(0.,e.y), 0.0).g - textureLod(uA, uv-vec2(0.,e.y), 0.0).g);
  float touffes = 0.45 + 1.1*smoothstep(0.2, 0.8, bruit(p*vec2(0.085, 0.028))*0.65 + bruit(p*vec2(0.21,0.09))*0.35);   /* la lumière se prend dans les touffes, pas en bulles */
  o = vec4(n + 0.5, texture(uD, uv).r, touffes/1.6); }`;
  const FS_PAYS = COMMUN + DEV + `
uniform sampler2D uA, uN, uCiel; uniform vec4 uLampe[8]; out vec4 o;
/* la lisière du sol : la lueur s'y fond au lieu de s'arrêter sur une ligne */
float lisiere(float x){ return x < 480.0 ? mix(415.0, 505.0, clamp(x/480.0, 0.0, 1.0)) : x < 1060.0 ? 521.0 : mix(520.0, 440.0, clamp((x-1060.0)/450.0, 0.0, 1.0)); }
void main(){
  vec2 st = gl_FragCoord.xy/uRes; vec2 q = vec2(st.x, 1.0-st.y); vec2 p = uVue.xy + q*uVue.zw;
  vec2 uv = p/vec2(${IW}.0, ${IH}.0);
  vec4 a = texture(uA, uv), m = texture(uN, uv);
  float z = exp(${K.toFixed(5)} + ${KL.toFixed(5)}*m.b);
  vec3 c = vec3(0.0);
  if (a.a > 0.004) {
    /* la matière, éclairée */
    vec3 alb = pow(a.rgb, vec3(2.2));
    vec4 w = poids(z), l0 = texture(uL, st); vec2 e = vec2(10.0)/uRes; float l = dot(l0, w)*uEch;
    vec2 n = m.rg - 0.5; float relief = 1.0;
    if (l > 0.0015) { vec2 g = vec2(dot(texture(uL, st+vec2(e.x,0.)) - l0, w), dot(texture(uL, st+vec2(0.,e.y)) - l0, w)); g /= length(g) + 1e-4; g.y = -g.y; relief = clamp(1.0 + 4.5*dot(n, g), 0.12, 3.0); }
    float fin = dot(alb, vec3(0.3,0.6,0.1)); l *= m.a*1.6;
    c = alb * ambiante(z) * (0.42 + 0.58*smoothstep(1.0, 4.0, z)) + eclaire(alb) * LUC * l * 0.33 * relief * (0.22 + 1.5*smoothstep(0.02, 0.30, fin));
    c += alb.g * vec3(0.004,0.010,0.026) * max(-n.y*4.0, 0.0);                    /* le ciel accroche les arêtes */
    float brume = 1.0 - exp(-max(z - 2.5, 0.0)*0.05);
    if (l > 0.0015 && z > 1.8) { l *= 1.0 - 0.8*smoothstep(3.2, 9.0, z);
      if (z > 2.6) l *= mix(1.0, 0.12 + 0.88*smoothstep(-8.0, 75.0, p.y - lisiere(p.x) + (bruit(p*0.03)-0.5)*30.0), smoothstep(2.6, 4.6, z)*uVallee); }
    c = mix(c, brumeCoul()*(z > 20.0 ? 1.0 : 0.6) + alb*0.012, brume);
    if (l > 0.0015 && z > 1.8) c += LUC*l*0.008*smoothstep(1.8, 6.0, z)*(0.4+bruit(p*0.02+uT*0.03));
    vec4 np = nappe(p, z, st); c = mix(c, np.rgb, np.a);
    /* le hameau : murs et toits sous les lampes */
    if (z > 8.0) for (int i=0;i<8;i++){ if (uLampe[i].z <= 0.0) continue; vec2 d = p - uLampe[i].xy - vec2(0.0, uLampe[i].w > 0.5 ? 7.0 : 0.0);
      c += (alb*1.3+0.012) * vec3(1.0,0.46,0.12) * uLampe[i].z * exp(-dot(d,d*vec2(1.0,2.0))/(uLampe[i].w > 0.5 ? 420.0 : 70.0)) * 0.55; }
  }
  if (a.a < 0.995) {
    /* ciel : dernière clarté froide, étoiles, Voie lactée, lueur du hameau */
    float h = clamp((440.0 - p.y)/440.0, 0.0, 1.0);
    vec3 ciel = mix(vec3(0.018,0.062,0.20), vec3(0.0012,0.0042,0.022), pow(h, 0.55));
    float clair = 1.0 - 0.88*uVille;
    vec3 ct = pow(texture(uCiel, vec2(p.x/1536.0, p.y/900.0 + 0.27)).rgb, vec3(2.2));
    ciel += max(ct - 0.005, 0.0)*vec3(0.60,0.85,1.3)*(0.28 + 1.45*(1.0-uVille)*(1.0-uVille))*smoothstep(0.02, 0.35, h);
    for (int k=0;k<2;k++){ float g = k==0 ? 9.0 : 3.6; vec2 q2 = floor(p/g); float r = h21(q2 + float(k)*17.0);
      if (r > (k==0 ? 0.93 : 0.975)){ vec2 d = p - (q2 + 0.2 + 0.6*vec2(h21(q2+3.1), h21(q2+7.7)))*g; float e = pow(h21(q2+1.3), 6.0);
        ciel += vec3(0.75,0.83,1.0) * exp(-dot(d,d)*1.7) * (0.04 + (k==0?1.0:0.25)*e) * clair * smoothstep(0.0,0.3,h+0.05) * (0.85+0.15*sin(uT*2.0+r*90.0)); } }
    vec2 dv = (p - vec2(1030.0, 455.0)) * vec2(1.0, 2.3); float ld = length(dv);
    ciel += vec3(0.075, 0.026, 0.002)*uVille*(0.7*exp(-ld/150.0) + 0.16*exp(-ld/380.0));
    c = mix(ciel, c, a.a);
  }
  o = vec4(developper(c), 1.0);
}`;
  /* les touffes du fond du pré, cuites dans sa matière */
  const VS_CUIT_HERBE = `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aUv; layout(location=2) in vec4 aVar; out vec2 vUv;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)); vec2 q = vec2((c.x-0.5)*aPos.z, -c.y*aPos.w); float s = sin(aVar.x), k = cos(aVar.x); vec2 p = aPos.xy + vec2(k*q.x - s*q.y, s*q.x + k*q.y);
  vUv = aUv.xy + vec2(mod(aVar.w, 2.0) > 0.5 ? 1.0-c.x : c.x, 1.0-c.y)*aUv.zw; gl_Position = vec4(p/vec2(${IW}.0, ${IH}.0)*2.0 - 1.0, 0.0, 1.0); }`;
  const FS_CUIT_HERBE = `uniform sampler2D uA; in vec2 vUv; out vec4 o; void main(){ vec4 a = texture(uA, vUv, -0.5); o = vec4(a.rgb, a.a*0.9); }`;
  const FS_COPIE = `uniform sampler2D uA; out vec4 o; void main(){ o = texture(uA, gl_FragCoord.xy/vec2(${IW}.0, ${IH}.0)); }`;
  /* les bords d'une planche : ce que l'opacité perd à 3,5 points, à droite, à gauche, en bas ; en haut, à 2,5 */
  const FS_CUIT_BORDS = `uniform sampler2D uA; out vec4 o; void main(){ vec2 ts = vec2(textureSize(uA, 0)), uv = gl_FragCoord.xy/ts, e = 3.5/ts; float a = textureLod(uA, uv, 0.0).a;
  o = clamp(vec4(a - textureLod(uA, uv+vec2(e.x,0.), 0.0).a, a - textureLod(uA, uv-vec2(e.x,0.), 0.0).a, a - textureLod(uA, uv+vec2(0.,e.y), 0.0).a, a - textureLod(uA, uv-vec2(0.,e.y*0.7), 0.0).a), 0.0, 1.0); }`;
  /* le premier plan : relief (rg), clarté moyenne (b), bord du haut (a) */
  const FS_CUIT_PROCHE = `uniform sampler2D uA; out vec4 o; void main(){ vec2 ts = vec2(textureSize(uA, 0)), uv = gl_FragCoord.xy/ts, t = 2.0/ts;
  vec2 n = -vec2(textureLod(uA, uv+vec2(t.x,0), 0.0).g - textureLod(uA, uv-vec2(t.x,0), 0.0).g, textureLod(uA, uv+vec2(0,t.y), 0.0).g - textureLod(uA, uv-vec2(0,t.y), 0.0).g);
  float lm = dot(pow(textureLod(uA, uv, 3.0).rgb, vec3(2.2)), vec3(0.3,0.6,0.1));
  o = vec4(n + 0.5, sqrt(lm), clamp(textureLod(uA, uv, 0.0).a - textureLod(uA, uv - vec2(0.0, 3.0/ts.y), 0.0).a, 0.0, 1.0)); }`;
  /* rameaux et herbes : des quads tirés d'une planche */
  /* le contour de chaque plante de la planche : à onze hauteurs, du pied à la pointe, la gauche et la droite de ce qui est peint (en 255es).
     Les bandes suivent la plante : on ne parcourt presque plus de vide. Haie (10 cases), puis herbes (15). */
  const CONTOURS = '709e26dd26dd01e401e417bb17b61ab62bf043f2a2f2367f21b514de14de19cb04d100d100da0ada36d83cd85b6f21a212bc00bc00d71fe015e310e310d52fd559d03f9425940ba50be508e508ff0bff0bb112d82ed876d258b151ce16d016ed1bef00ef00e500e51cde1cb444946976299a29c830c80dff0dff17ee19ee19da4fd255d23aa71eaf1ee41be400ff00ff10ff12d412d448cf65cf4c8f13b410c804c900c900b600a300a32ac02ac05abb36720f9c0f9c0dbc0dda0bda00b900b900d13fd13fca50970a990ab200ce00cf23f605f605e712c412c437c06a9e5cda1fda1fd82cff46ff3cf23cf25acc5acc76af339132a832b828da00ff00ff1bf521f924f926b43da7668b319631a901f501f50ce706bf06e114e71fe783bb6b945da435c200c200d00adf11df19de19d3249f5d945e8e4c9c1dbf01cb01d125d125cf2acf2ec72ec960c9639751c10ace0ad50dff33ff2cfe0ee80ee73ae93ae950901cc00bff0bff31ff2ae614ee14ee1deb27da3bd751831db202e902f223f223b025b025bc2ad22ad236c85f7c4fa130bc28bc28a619e000ec00ec0ec926c926be6d83518522dd22dd33e301e301e301e039cc39a85ba340ce1ed81af914f914f814f201f101e80ae222c355bf02e602e603f307ff07ff07e027e05cb550b550a9557b728272836ed50dd70dd71aea19ea00f000f010e42aa24976308200d300d311d220d62fd62fc12fa33597469701f601f601f503f005e205fa07fa11f91af826f23ae2';
  const VS_PLANTE = COMMUN + `
uniform sampler2D uContour;
layout(location=0) in vec4 aPos; /* pied x,y ; largeur, hauteur */
layout(location=1) in vec4 aUv;  layout(location=2) in vec4 aVar; /* angle, z, teinte, miroir + 2 × case */
out vec2 vUv; out vec2 vG; out vec4 vN; flat out vec4 vVar; flat out vec3 vAmb;
void main(){
  int rang = gl_VertexID/2; float h = float(rang)/10.0; bool mir = mod(aVar.w, 2.0) > 0.5;
  float u = texelFetch(uContour, ivec2(rang*2 + gl_VertexID%2, int(aVar.w*0.5)), 0).r; vec2 c = vec2(mir ? 1.0 - u : u, h);
  float ang = aVar.x + (0.05*sin(uT*1.1 + aPos.x*0.013 + aPos.y*0.007) + 0.03*sin(uT*2.3 + aPos.x*0.05))*(0.4+h*h)*h;
  vec2 q = vec2((c.x-0.5)*aPos.z, -h*aPos.w); float s = sin(ang), k = cos(ang); q = vec2(k*q.x - s*q.y, s*q.x + k*q.y);
  vec2 p = aPos.xy + q; vec2 e = (p - uVue.xy)/uVue.zw;
  float z = aVar.y, d = clamp((log(z) - (${K.toFixed(5)}))/${KL.toFixed(5)}, 0.0, 1.0);
  gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, d*2.0-1.0, 1.0);
  vUv = aUv.xy + vec2(u, 1.0-h)*aUv.zw;
  /* d'où vient la lueur, dans le repère de la peinture ; les nappes ; ce qui ne dépend que de la profondeur */
  vec2 st = vec2(e.x, 1.0-e.y), g = versLampe(st, z); g.y = -g.y; g = vec2(k*g.x + s*g.y, k*g.y - s*g.x); if (mir) g.x = -g.x;
  vG = g / (abs(g.x) + abs(g.y) + 1e-3); vN = nappe(p, z, st);
  vVar = vec4(z, aVar.z, (1.0 - 0.8*smoothstep(3.2, 9.0, z))*(0.3 + 1.4*pow(h21(vec2(z*91.7, aVar.z*53.3) + aUv.xy*7.0), 2.0)), 1.0 - exp(-max(z - 3.0, 0.0)*0.05));
  vAmb = ambiante(z)*aVar.z*0.8;
}`;
  const FS_PLANTE = COMMUN + DEV + `
uniform sampler2D uA, uB; uniform float uCoeur; in vec2 vUv; in vec2 vG; in vec4 vN; flat in vec4 vVar; flat in vec3 vAmb; out vec4 o;
void main(){
  vec4 a = texture(uA, vUv, -0.35); if (a.a < uCoeur) discard;
  float z = vVar.x, t = vVar.y; vec4 bd = texture(uB, vUv);
  vec3 alb = pow(a.rgb, vec3(2.2)); float l = lumiere(gl_FragCoord.xy/uRes, z)*vVar.z;
  float bord = min(dot(max(vec4(vG.x, -vG.x, vG.y, -vG.y), 0.0), bd), 1.0);
  vec3 c = alb*vAmb + eclaire(alb)*LUC*l*(0.55*t+0.25)*0.34 + LUC*l*bord*0.06 + vec3(0.004,0.013,0.040)*bd.a*t*t;
  /* la rosée : quelques perles sur les arêtes, qui renvoient la lumière proche */
  if (z < 2.2 && bord > 0.25) { vec2 cel = floor((vUv*vec2(1280.0,853.0))/3.0); if (h21(cel) > 0.955) c += (LUC*0.6+0.4*vec3(0.5,0.8,0.6))*(l*0.9 + 0.012)*bord; }
  c = mix(c, brumeCoul()*0.6, vVar.w); c = mix(c, vN.rgb, vN.a);
  o = vec4(developper(c), uCoeur > 0.5 ? 1.0 : a.a);
}`;
  /* le tout premier plan (facultatif : sc.devant) : grandes feuilles, gouttes, et les lucioles posées qui les éclairent de près */
  const VS_DEVANT = COMMUN + `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aUv; layout(location=2) in vec4 aVar; /* angle, miroir, genre, ancrage */
out vec2 vP; out vec2 vUv; flat out vec4 vV;
void main(){
  vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2)); vec2 q = (c - 0.5)*aPos.zw; float s = sin(aVar.x), k = cos(aVar.x);
  if (aVar.z < 0.5) q.x += sin(uT*0.8 + aPos.x*0.02)*5.0*(1.0 - c.y);
  if (aVar.z < -0.5) { q.y *= 1.0 - 0.55*(c.x - 0.5); q.x *= 0.66; q.y += q.x*0.34; }
  vec2 p = aPos.xy + vec2(k*q.x - s*q.y, s*q.x + k*q.y); p.y += aVar.w > 0.5 ? uVue.y - 37.0 : uVue.y + uVue.w - 997.0;
  vP = p; vUv = aUv.xy + vec2(aVar.y > 0.5 ? 1.0-c.x : c.x, c.y)*aUv.zw; vV = aVar;
  vec2 e = (p - uVue.xy)/uVue.zw; float d = clamp((log(1.0) - (${K.toFixed(5)}))/${KL.toFixed(5)}, 0.0, 1.0);
  gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, (d - float(gl_InstanceID)*0.00004)*2.0-1.0, 1.0);   /* chacune un rien devant la précédente */
}`;
  const FS_DEVANT = COMMUN + DEV + `
uniform sampler2D uA, uB; uniform float uCoeur; uniform vec4 uF[6]; in vec2 vP; in vec2 vUv; flat in vec4 vV; out vec4 o;
void main(){
  vec4 a = texture(uA, vUv, -0.3);
  if (vV.z > 2.5) { /* une tige, sans image */ float v = vUv.y, x = mix(0.25, 0.75, pow(v, 1.6));
    float al = 1.0 - smoothstep(0.035 + 0.03*v, 0.075 + 0.03*v, abs(vUv.x - x)); a = vec4(0.20, 0.30, 0.10, al); }
  if (a.a < uCoeur) discard;
  vec4 m = texture(uB, vUv);
  vec2 st = gl_FragCoord.xy/uRes; vec3 alb = pow(a.rgb, vec3(2.2)), L3 = vec3(0.3,0.6,0.1);
  float lum = dot(alb, L3), lm = m.b*m.b; vec2 n = m.rg - 0.5;
  if (vV.y > 0.5) n.x = -n.x;
  float s = sin(vV.x), k = cos(vV.x); n = vec2(k*n.x - s*n.y, s*n.x + k*n.y);
  float L = 0.0, Lm = 0.0;
  vec2 off = vec2(0.0, uVue.y + uVue.w - 997.0);
  float posee = step(vV.z, -0.5);   /* la feuille d'une posée : chute plus vive depuis la lanterne */
  for (int i=0;i<6;i++){ if (uF[i].z <= 0.0) continue; vec2 d = uF[i].xy + off - vP; float q = dot(d,d)/(uF[i].w*uF[i].w); if (q >= 1.0) continue;
    float f = uF[i].z*(1.0-q)*(1.0-q)/(1.0+mix(6.0, 17.0, posee)*q)*1.7; L += f*clamp(1.0 + 4.5*dot(n, d/(length(d)+1.0)), 0.12, 3.0); Lm += f; }
  float det = clamp(pow((lum+0.015)/(lm+0.015), 1.6), 0.4, 2.6);
  vec3 c = alb*ambiante(1.0)*(vV.z > 0.5 && vV.z < 1.5 ? 0.14 : (vV.z < -0.5 ? 0.8 : 0.55));
  float haut = m.a;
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
  o = vec4(developper(c), uCoeur > 0.5 ? 1.0 : a.a);
}`;
  const VS_TACHE = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; out vec2 vq; flat out vec4 vI; flat out vec4 vg;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vec2 p = a.xy + c*a.z*vec2(1.0, 0.85); vec2 e = (p-uVue.xy)/uVue.zw;
  float x = clamp(log(b.x/1.35)/0.72, 0.0, 3.0); vI = clamp(1.0-abs(vec4(x)-vec4(0.,1.,2.,3.)), 0.0, 1.0)*a.w; vg = vec4(sin(b.y), cos(b.y), sin(b.y*2.3), cos(b.y*2.3)); vq = c; gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, 0, 1); }`;
  const FS_TACHE = `uniform float uEch; in vec2 vq; flat in vec4 vI; flat in vec4 vg; out vec4 o;
void main(){ float q = dot(vq,vq); vec2 d = vq/sqrt(q + 1e-6), d2 = d*d;   /* sinus et cosinus de 3 et 5 fois l'angle, par produits */
  vec2 t = d*vec2(4.0*d2.x - 3.0, 3.0 - 4.0*d2.y), k = d*vec2((16.0*d2.x - 20.0)*d2.x + 5.0, (16.0*d2.y - 20.0)*d2.y + 5.0);
  q *= 1.0 + 0.30*(t.y*vg.y + t.x*vg.x) + 0.20*(k.y*vg.w + k.x*vg.z); if (q >= 1.0) discard; float m = 1.0-q; float f = m*m*(1.0/(1.0+14.0*q) + 0.05); o = vI*f/uEch; }`;
  /* le point : un cœur net, un halo fin ; type 1 : lampe orangée ; type 2 : goutte de rosée */
  const VS_POINT = `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uVue; out vec2 vq; flat out vec4 vb; flat out float vr;
void main(){ vec2 c = vec2(float(gl_VertexID%2), float(gl_VertexID/2))*2.0-1.0; vec2 p = a.xy + c*a.z*7.0; vec2 e = (p-uVue.xy)/uVue.zw;
  float d = clamp((log(b.x) - (${K.toFixed(5)}))/${KL.toFixed(5)} - 0.015, 0.0, 1.0);
  vq = c*7.0; vr = a.z; vb = vec4(a.w, b.y, b.z, d); gl_Position = vec4(e.x*2.0-1.0, 1.0-e.y*2.0, d*2.0-1.0, 1); }`;
  const FS_POINT = `uniform float uFondu, uLit; uniform sampler2D uProf; uniform vec2 uRes; in vec2 vq; flat in vec4 vb; flat in float vr; out vec4 o;
void main(){ float r = length(vq); if (r > 7.0) discard; if (uLit > 0.5 && textureLod(uProf, gl_FragCoord.xy/uRes, 0.0).r < vb.w) discard;
  float coeur = 1.0 - smoothstep(0.55, 1.35, r), halo = 0.20*exp(-r*r*0.26) + 0.028*exp(-r*0.75)*(1.0 - r/7.0);
  vec3 c = vec3(0.90,1.0,0.22); vec3 blanc = vec3(1.0,1.0,0.80);
  if (vb.y > 0.5) { c = vec3(1.0,0.55,0.16); blanc = vec3(1.0,0.86,0.55); coeur = exp(-r*r*1.1); }
  if (vb.y > 1.5) { c = vec3(0.90,1.0,0.22); blanc = vec3(1.0,0.99,0.74); coeur = exp(-r*r*1.1); halo = 0.30*exp(-r*r*0.14) + 0.075*exp(-r*0.55)*(1.0 - r/7.0); }
  o = vec4((mix(c, blanc, coeur*0.92)*coeur + c*halo)*min(vb.x,1.0)*uFondu, 1.0); }`;

  /* le même point pour la longue pose : il se mêle lui-même au décor, lu dans une texture */
  const FS_POINT_POSE = FS_POINT.replace('uniform float uFondu,', 'uniform sampler2D uDecor; uniform float uPart; uniform float uFondu,').replace(/\}\s*$/, ' vec3 g = texelFetch(uDecor, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(uPart*g + o.rgb*(1.0 - g), uPart); }');
  /* agrandir : la scène calculée plus petite, remontée par un filtre qui garde les bords (Catmull-Rom en cinq lectures), le grain remis ensuite */
  const FS_REMONTE = `uniform sampler2D uS; uniform vec2 uRes, uTaille; uniform float uT; out vec4 o;
float h21(vec2 p){ vec3 q = fract(p.xyx*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 p = gl_FragCoord.xy/uRes*uTaille, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f*f, f3 = f2*f;
  vec2 w0 = f2 - 0.5*(f3 + f), w1 = 1.5*f3 - 2.5*f2 + 1.0, w3 = 0.5*(f3 - f2), w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2, tc = (c + w2/w12)/uTaille, t0 = (c - 1.0)/uTaille, t3 = (c + 2.0)/uTaille;
  vec3 s = texture(uS, vec2(tc.x, tc.y)).rgb*(w12.x*w12.y), v = s; float k = w12.x*w12.y, q;
  q = w12.x*w0.y; v += texture(uS, vec2(tc.x, t0.y)).rgb*q; k += q; q = w0.x*w12.y; v += texture(uS, vec2(t0.x, tc.y)).rgb*q; k += q;
  q = w3.x*w12.y; v += texture(uS, vec2(t3.x, tc.y)).rgb*q; k += q; q = w12.x*w3.y; v += texture(uS, vec2(tc.x, t3.y)).rgb*q; k += q;
  o = vec4(v/k + (h21(gl_FragCoord.xy + fract(uT)*71.0) - 0.5)/255.0, 1.0); }`;

  function creer(canvas) {
    /* sans antialiasing ; un tampon de profondeur (le chemin et l'arbre ne s'en servent pas) */
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 absent');
    const flottant = !!gl.getExtension('EXT_color_buffer_float');
    const N = { gl, flottant, ech: flottant ? 1 : 4, fondu: 1, P: 1, ville: 1, echelle: 1, sans: {} };   /* sans : ce que « Mesurer » coupe */
    const P = { pays: LU.programme(gl, VS_FOND, FS_PAYS), plante: LU.programme(gl, VS_PLANTE, FS_PLANTE), tache: LU.programme(gl, VS_TACHE, FS_TACHE), point: LU.programme(gl, VS_POINT, FS_POINT), devant: LU.programme(gl, VS_DEVANT, FS_DEVANT), remonte: LU.programme(gl, VS_PLEIN, FS_REMONTE), pointPose: LU.programme(gl, VS_POINT, FS_POINT_POSE),
      cuitPays: LU.programme(gl, VS_PLEIN, FS_CUIT_PAYS), cuitHerbe: LU.programme(gl, VS_CUIT_HERBE, FS_CUIT_HERBE), copie: LU.programme(gl, VS_PLEIN, FS_COPIE), bords: LU.programme(gl, VS_PLEIN, FS_CUIT_BORDS), proche: LU.programme(gl, VS_PLEIN, FS_CUIT_PROCHE) };
    N.P0 = P;
    N.taches = LU.lot(gl, NL, 2); N.points = LU.lot(gl, NL + 400, 2);
    const texL = gl.createTexture(), fbo = gl.createFramebuffer(); let lw = 0, lh = 0;
    /* le bruit : les mêmes hachages que le calcul, 256 × 256 */
    const tBruit = gl.createTexture(); { const d = new Uint8Array(65536), fr = Math.fround, f1 = (x) => x - Math.floor(x); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let a = f1(x * 0.1031), b = f1(y * 0.1031), c = a; const q = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += q; b += q; c += q; d[y * 256 + x] = f1((a + b) * c) * 255; }
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tBruit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); }
    N.tBruit = tBruit;
    const tContour = gl.createTexture(); { const d = Uint8Array.from(CONTOURS.match(/../g), (x) => parseInt(x, 16)); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tContour); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 22, 25, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0); }
    N.taille = (w, h) => {
      canvas.width = w; canvas.height = h; lw = Math.max(2, w >> 2); lh = Math.max(2, h >> 2);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texL); gl.texImage2D(gl.TEXTURE_2D, 0, flottant ? gl.RGBA16F : gl.RGBA8, lw, lh, 0, gl.RGBA, flottant ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texL, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      N.lumiere = [lw, lh];
    };
    /* une toile hors écran : couleur et profondeur */
    const jeter = (R) => { if (R) { gl.deleteTexture(R.c); gl.deleteTexture(R.z); gl.deleteFramebuffer(R.f); } };
    const toile = (w, h) => {
      const neuve = (interne, format, type, filtre) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, interne, w, h, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filtre], [gl.TEXTURE_MAG_FILTER, filtre], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      const R = { w, h, c: neuve(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), z: neuve(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), f: gl.createFramebuffer() };
      gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.z, 0); return R;
    };
    /* celle des paliers, refaite seulement quand la taille change */
    let petite = null;
    const reduite = (w, h) => { if (!petite || petite.w !== w || petite.h !== h) { jeter(petite); petite = toile(w, h); } return petite; };
    let rw = 0, rh = 0, grain = 1;
    const commun = (p, vue, t) => { const u = p.u; gl.useProgram(p.p);
      if (u.uVue) gl.uniform4fv(u.uVue, vue); if (u.uRes) gl.uniform2f(u.uRes, rw, rh); if (u.uL) gl.uniform1i(u.uL, 1); if (u.uBruit) gl.uniform1i(u.uBruit, 4); if (u.uGrain) gl.uniform1f(u.uGrain, grain);
      if (u.uEch) gl.uniform1f(u.uEch, N.ech); if (u.uT) gl.uniform1f(u.uT, t); if (u.uP) gl.uniform1f(u.uP, N.P); if (u.uVille) gl.uniform1f(u.uVille, N.ville); if (u.uFondu) gl.uniform1f(u.uFondu, N.fondu); if (u.uVallee) gl.uniform1f(u.uVallee, N.vallee); };
    const tex = (unite, t) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); };
    /* les matières calculées une fois : le pays (avec ses touffes lointaines), les bords des planches, le premier plan */
    const fixe = (p, src) => (u) => { tex(0, src); gl.uniform1i(u.uA, 0); if (u.uBruit) gl.uniform1i(u.uBruit, 4); };
    N.cuirePays = (peint, prof, herbes, touffes) => {
      const a = LU.cuire(gl, P.copie, IW, IH, fixe(P.copie, peint), () => { if (!touffes.n) return; gl.useProgram(P.cuitHerbe.p); tex(0, herbes); gl.uniform1i(P.cuitHerbe.u.uA, 0); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); touffes.dessiner(4); gl.disable(gl.BLEND); });
      const n = LU.cuire(gl, P.cuitPays, IW, IH, (u) => { tex(2, prof); gl.uniform1i(u.uD, 2); fixe(P.cuitPays, a)(u); }); return { a, n };
    };
    N.cuireBords = (t, w, h) => LU.cuire(gl, P.bords, w, h, fixe(P.bords, t)); N.cuireProche = (t) => LU.cuire(gl, P.proche, 1536, 1024, fixe(P.proche, t));
    const plante = (vue, t, coeur, lots) => { commun(P.plante, vue, t); const u = P.plante.u; gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 2); tex(7, tContour); gl.uniform1i(u.uContour, 7); gl.uniform1f(u.uCoeur, coeur); for (const pl of lots) { tex(0, pl.tex); tex(2, pl.bords); pl.lot.dessiner(22); } };
    const devant = (vue, t, coeur, d) => { if (!d) return; commun(P.devant, vue, t); const u = P.devant.u; gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 2); gl.uniform1f(u.uCoeur, coeur); gl.uniform4fv(u.uF, d.f); tex(0, d.tex); tex(2, d.relief); d.lot.dessiner(4); };
    const COEUR = 0.93, vide = [];
    /* scene = { vue, fond:{a,n,ciel}, lampes, coeurs:[…du plus près au plus loin], bords:[…du plus loin au plus près], devant, betes(t) } */
    const lueurs = (sc, t) => { gl.disable(gl.DEPTH_TEST); tex(4, tBruit); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, lw, lh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); tex(1, null); commun(P.tache, sc.vue, t); if (!N.sans.taches) N.taches.dessiner(); };
    /* le décor (sans les points ni les insectes), dans la toile f de w × h ; tout ce qui l'entoure est rendu tel quel */
    const decor = (sc, t, f, w, h, avecGrain) => {
      const vue = sc.vue; rw = w; rh = h; grain = avecGrain;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL); tex(1, texL);
      const X = N.sans, dv = X.devant ? null : sc.devant, tri = !X.tri;
      if (tri) { devant(vue, t, COEUR, dv); plante(vue, t, COEUR, X.plantes ? vide : sc.coeurs); }
      gl.depthMask(false);
      commun(P.pays, vue, t); const u = P.pays.u; tex(0, sc.fond.a); gl.uniform1i(u.uA, 0); tex(2, sc.fond.n); gl.uniform1i(u.uN, 2); gl.uniform4fv(u.uLampe, sc.lampes); tex(3, sc.fond.ciel); gl.uniform1i(u.uCiel, 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthFunc(gl.LESS);
      plante(vue, t, 0.04, X.plantes ? vide : sc.bords); devant(vue, t, 0.05, dv);
      gl.depthFunc(gl.LEQUAL);
    };
    const insectes = (sc, t) => { if (sc.betes && !N.sans.betes) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); sc.betes(t); } };
    N.rendre = (sc, t) => {
      const W = canvas.width, H = canvas.height, q = N.echelle < 0.995 ? N.echelle : 1; N.vallee = sc.vallee ? 1 : 0;
      lueurs(sc, t);
      const R = q < 1 ? reduite(Math.max(2, Math.round(W * q)), Math.max(2, Math.round(H * q))) : null;
      decor(sc, t, R ? R.f : null, R ? R.w : W, R ? R.h : H, R ? 0 : 1);
      if (R) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.remonte.p); const v = P.remonte.u; tex(5, R.c); gl.uniform1i(v.uS, 5); gl.uniform2f(v.uRes, W, H); gl.uniform2f(v.uTaille, R.w, R.h); gl.uniform1f(v.uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      insectes(sc, t); if (!R) gl.enable(gl.DEPTH_TEST);
      rw = W; rh = H; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); commun(P.point, sc.vue, t); gl.uniform1i(P.point.u.uProf, 5); gl.uniform1f(P.point.u.uLit, R ? 1 : 0); if (R) tex(5, R.z); N.points.dessiner(); if (R) tex(5, null);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    /* pour la longue pose : une bande [bas, hauteur] du décor dans R (couleur et profondeur, à la taille de la toile), insectes compris ;
       puis les points, mêlés à ce décor comme à l'écran, vers une toile f (part 1 : l'image entière ; part 0 : ce qu'ils ajoutent au décor) */
    N.toile = toile; N.jeter = jeter;
    N.bande = (sc, t, R, bas, haut) => { N.vallee = sc.vallee ? 1 : 0; lueurs(sc, t); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bas, R.w, haut); decor(sc, t, R.f, R.w, R.h, 1); insectes(sc, t); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); };
    N.pointsPose = (sc, t, R, f, part) => { const p = P.pointPose, u = p.u; rw = R.w; rh = R.h; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, R.w, R.h); commun(p, sc.vue, t); tex(5, R.z); gl.uniform1i(u.uProf, 5); gl.uniform1f(u.uLit, 1); tex(3, R.c); gl.uniform1i(u.uDecor, 3); gl.uniform1f(u.uPart, part); N.points.dessiner(); tex(3, null); tex(5, null); };
    /* les points posés en pixels d'écran, sans profondeur */
    N.point2D = (w, h) => { gl.useProgram(P.point.p); gl.uniform4f(P.point.u.uVue, 0, 0, w, h); gl.uniform1f(P.point.u.uFondu, 1); gl.uniform1f(P.point.u.uLit, 0); gl.uniform1i(P.point.u.uProf, 5); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); N.points.dessiner(); };
    N.noir = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    return N;
  }
  LU.nuit = { creer, COMMUN, VS_PLEIN };
})();
