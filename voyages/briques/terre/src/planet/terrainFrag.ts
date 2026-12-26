/** Les matières du maître : résine, flocage, herbes, sables, roche, neige, glace, ampoules. */
import { COMMON, HEIGHT } from "./shaders";

export const TERRAIN_FRAG = /* glsl */ `
${COMMON}
flat in vec3 vTile;
${HEIGHT}
uniform mediump sampler2DArray uMA;
uniform mediump sampler2DArray uMB;
uniform vec4 uFlashes[6];    // xyz dir, w intensité
uniform float uFlashOn;      // un éclair au moins est allumé
uniform mediump float uSeason;
uniform mediump float uAutumn;
uniform float uTime;
uniform mediump float uNear;       // 0 = globe, 1 = plongée
uniform mediump float uFill;
in vec3 vDir;
in vec2 vFuv;
in vec2 vPuv;
in vec3 vRel;
in mediump float vShadow;
in mediump float vSkirt;
in float vLat;
in mediump vec4 vWA;
in mediump vec4 vWB;
out vec4 outColor;

/** Finesse d'un point d'écran, en cases de bruit : au-delà d'une quinzaine de cases, il ne reste que la moyenne. */
float gFp;
mediump vec4 nzAt(vec3 N, float f, float o){
  float k = gFp*f;
  return k > 16.0 ? vec4(0.5) : textureLod(uNoise, (N*f + o)*(1.0/64.0), log2(max(k, 1.0)));
}
vec3 grad(vec4 n){ return n.gba*2.0-1.0; }
float hash13(vec3 p){
  uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  return float(n) * (1.0/4294967295.0);
}

void main(){
  vec3 N = normalize(vDir);
  float dist = length(vRel);
  vec3 V = -vRel/dist;
  // empreinte d'un pixel au sol, en rayons terrestres
  float fp = max(length(fwidth(vDir)), 1e-7);
  gFp = fp*0.75;

  vec2 fu = faceUv(vFuv);
  float pw = patchW(vPuv);
  // Au cœur d'un encart, le globe n'apprend plus rien : on ne lit ses textures qu'au large ou sur les bords
  vec4 g = vec4(0.0), gp = vec4(0.0);
  float lodG = max(0.0, log2(fp/0.00077));
  float h = pw<1.0 ? textureLod(uH, vec3(fu,uFace), lodG).r : 0.0;
  float pwS = 0.0;
  if(uPatch < -0.5) g = texture(uG, vec3(fu,uFace));
  else {
    // La distance à la côte de l'encart plafonne à huit mailles : vue de plus loin elle ferait écume et terre en pleine mer, on garde alors celle du globe
    pwS = pw * (1.0 - smoothstep(0.18, 0.42, fp*EARTH_R*0.8/(uTexelP*8.0)));
    float lp = max(0.0, log2(gFp*EARTH_R/uTexelP));
    gp = textureLod(uP, vec3(vPuv,uPatch), lp);
    if(pwS < 0.999 || gp.g < 0.502) g = textureLod(uG, vec3(fu,uFace), max(0.0, log2(gFp/0.00077)));
    else g = gp;
    h = mix(h, textureLod(uPH, vec3(vPuv,uPatch), lp).r, pw);
  }
  float sdf = (g.g*255.0-128.0)/16.0*4890.0;    // mètres
  float gsdf = sdf;
  float riverD = (1.0-g.b)*255.0/64.0*4890.0;
  float lights = g.a;
  if(uPatch > -0.5){
    sdf = mix(sdf, (gp.g*255.0-128.0)/16.0*uTexelP, pwS);
    riverD = mix(riverD, (1.0-gp.b)*255.0/64.0*uTexelP, pwS);
    lights = mix(lights, gp.a, pw);
  }

  // ---- repère tangent de la face et pente ----
  int f = int(uFace+0.5);
  vec3 Tu = normalize(FR[f] - N*dot(FR[f],N));
  vec3 Tv = normalize(FU[f] - N*dot(FU[f],N) - Tu*dot(FU[f],Tu));
  // ---- bruits d'atelier (du continent au brin) ----
  mediump vec4 n1 = nzAt(N, 190.0, 0.0);     // ~33 km
  mediump vec4 n2 = nzAt(N, 850.0, 7.3);     // ~7 km
  mediump float a3 = 1.0 - smoothstep(0.35, 1.4, fp*3600.0);
  mediump float a4 = 1.0 - smoothstep(0.35, 1.4, fp*14000.0);
  mediump float a2 = 1.0 - smoothstep(0.35, 1.4, fp*850.0);
  // les deux trames fines ne se lisent que là où elles se voient : pas au large, ni de trop haut
  mediump vec4 n3 = sdf > -30000.0 || abs(vLat) > 58.0 ? nzAt(N, 3600.0, 3.1) : vec4(0.5);   // ~1,8 km
  mediump vec4 n4 = a4 > 0.0 ? nzAt(N, 14000.0, 11.7) : vec4(0.5);                            // ~450 m

  // côte nette, découpée par un détail fractal qui prend le relais des données
  float coastTexel = mix(4890.0, uTexelP, pwS);
  float csdf = sdf + ((n2.r-0.5)*0.55*a2 + (n3.r-0.5)*0.28*a3 + (n4.r-0.5)*0.12*a4) * coastTexel*1.2;
  float cw = max(fp*EARTH_R*0.8, 60.0);
  mediump float land = smoothstep(-cw, cw, csdf);

  float lat = vLat;
  float alat = abs(lat);
  float muRaw = dot(N,uSun);
  float mu = mix(muRaw, -0.35, uNightMode);
  mediump float shadow = mix(vShadow, 1.0, uNightMode);
  mediump vec3 sunC = sunColor(mu)*2.35;
  mediump vec3 amb = skyLight(mu);
  mediump float moonK = smoothstep(0.02,-0.15,mu);

  // Champs météo vivants en ce point
  mediump vec4 wA = vWA;
  mediump vec4 wB = vWB;
  mediump float dynSnow = wA.a;
  mediump float fogAmt = wB.r;
  mediump float dustAmt = wB.g;
  mediump float waveAmt = wB.b;
  float tempC = wB.a * 100.0 - 50.0;
  // Lueur des éclairs actifs côté nuit
  mediump float flashGlow = 0.0;
  if(uFlashOn > 0.5) for(int i=0; i<6; i++){
    if(uFlashes[i].w > 0.01){
      float d = length(N - uFlashes[i].xyz);
      flashGlow += uFlashes[i].w * exp(-sq(d / 0.042));
    }
  }

  // fleuves
  float rw = max(700.0, fp*EARTH_R*0.75);
  mediump float river = (1.0 - smoothstep(rw*0.55, rw, riverD + (n2.r-0.5)*2400.0*a2)) * clamp(1800.0/rw,0.0,1.0) * land;
  if(riverD > coastTexel*3.0) river = 0.0;

  mediump vec3 col = vec3(0.0);
  mediump vec3 spec = vec3(0.0);
  float exN = uExag*(0.9 + (1.0-uNear)*0.5);

  // ================= TERRE =================
  if(land>0.001){
    // ---- pente du relief ----
    vec3 slope = vec3(0.0);
    if(pw<1.0){
      float se = 1.3/2047.0*exp2(lodG);
      vec2 ou = vec2(se,0.0), ov = vec2(0.0,se);
      float du = textureLod(uH,vec3(fu+ou,uFace),lodG).r - textureLod(uH,vec3(fu-ou,uFace),lodG).r;
      float dv = textureLod(uH,vec3(fu+ov,uFace),lodG).r - textureLod(uH,vec3(fu-ov,uFace),lodG).r;
      slope = (Tu*du + Tv*dv)/(se*PI*EARTH_R);
    }
    float lodP = max(0.0, log2(fp*EARTH_R/uTexelP));
    if(pw>0.0){
      float pe = exp2(lodP)/1024.0;
      float pd = 2.0*pe*1024.0*uTexelP;
      vec3 E = normalize(vec3(N.z, 0.0, -N.x));
      vec3 No = cross(N,E);
      float de = textureLod(uPH,vec3(vPuv+vec2(pe,0),uPatch),lodP).r - textureLod(uPH,vec3(vPuv-vec2(pe,0),uPatch),lodP).r;
      float dn = textureLod(uPH,vec3(vPuv-vec2(0,pe),uPatch),lodP).r - textureLod(uPH,vec3(vPuv+vec2(0,pe),uPatch),lodP).r;
      slope = mix(slope, (E*de + No*dn)/pd, pw);
    }

    vec2 mw = (vec2(n1.r,n1.g)-0.5)*2.2/1024.0 + (vec2(n2.r,n2.g)-0.5)*0.9/1024.0;
    vec2 muv = ((vFuv*0.5+0.5)*1023.0+0.5)/1024.0 + mw;
    mediump vec4 A = texture(uMA, vec3(muv,uFace));
    mediump vec4 B = texture(uMB, vec3(muv,uFace));
    mediump float red = texture(uG, vec3(faceUv(muv*2.0*1024.0/1023.0-1.0-1.0/1023.0),uFace)).r;

    float steep = length(slope);
    // détail sculpté : arêtes et ravines proportionnelles au relief
    mediump float rough = clamp(steep*7.0 + h/14000.0, 0.03, 1.0);
    mediump vec3 gr = grad(n2)*0.55*a2 + grad(n3)*0.45*a3 + grad(n4)*0.30*a4 + grad(n1)*0.2;
    mediump vec3 ridge = gr * (n2.r>0.5?1.0:-1.0);
    mediump vec3 bump = ridge*rough*0.085;
    vec3 sl = slope + bump - N*dot(bump,N);
    mediump vec3 n = normalize(N - sl*exN);

    // roche nue stratifiée
    mediump float strata = sin(h*0.0105 + n1.r*9.0 + n2.r*3.0)*0.5+0.5;
    mediump vec3 rock = mix(vec3(0.105,0.088,0.074), vec3(0.235,0.185,0.135), strata*a2*0.8+0.1);
    rock = mix(rock, vec3(0.30,0.125,0.060), red*(0.45+0.4*strata));
    rock = mix(rock, vec3(0.19,0.18,0.175), smoothstep(3200.0,5200.0,h)*0.7);
    rock *= 0.82 + n3.g*0.36;
    mediump vec3 alb = mix(vec3(0.112,0.118,0.048), vec3(0.27,0.17,0.09), smoothstep(0.12,0.62,red));   // terre / steppe nue
    alb = mix(alb, rock, smoothstep(0.012,0.05,steep+ (h-1500.0)/90000.0));

    // herbes rases
    mediump vec3 grass = mix(vec3(0.060,0.078,0.026), vec3(0.21,0.150,0.052), clamp(red*0.85 + (n1.g-0.5)*1.0 + (alat<25.0?0.22:0.0),0.0,1.0));
    grass *= 0.78 + n3.r*0.3*a3 + n4.g*0.3*a4 + n2.b*0.22;
    grass = mix(grass, vec3(0.16,0.13,0.075), smoothstep(55.0,68.0,alat));
    alb = mix(alb, grass, smoothstep(0.08,0.62,A.a + (n2.g-0.5)*0.35));

    // sables et dunes orientées
    mediump float sand = smoothstep(0.2,0.7,B.r + (n1.b-0.5)*0.25);
    if(sand>0.0){
      mediump vec3 sc = mix(vec3(0.37,0.235,0.110), vec3(0.34,0.125,0.048), smoothstep(0.30,0.90,red));
      // hamadas caillouteuses et regs sombres entre les ergs
      mediump vec4 n0 = nzAt(N, 62.0, 31.0);
      sc = mix(sc, vec3(0.17,0.105,0.060), smoothstep(0.50,0.72,n0.r*0.6+n1.g*0.4)*0.85);
      sc = mix(sc, vec3(0.30,0.135,0.055), smoothstep(0.55,0.75,n0.g)*0.6);
      sc *= 0.84 + n2.g*0.32;
      sc = mix(sc, vec3(0.50,0.36,0.18), smoothstep(0.45,0.75,n0.a*0.65+n1.a*0.35)*0.7);
      vec3 wind = normalize(cross(N, normalize(vec3(0.3,1.0,0.2))) + vec3(0.0,0.35,0.0));
      float ph = dot(N,wind)*2600.0 + n2.r*9.0 + n1.r*12.0;
      mediump float da = 1.0 - smoothstep(0.6,2.2,fp*2600.0);
      mediump float erg = smoothstep(0.42,0.62,n1.g)*da*(1.0-smoothstep(0.01,0.04,steep));
      mediump float crest = pow(abs(sin(ph*0.5)),0.6);
      sc *= 1.0 + (crest-0.6)*0.28*erg;
      n = normalize(mix(n, normalize(n - wind*cos(ph)*0.5*erg), sand));
      sc *= 0.92 + n4.r*0.16*a4;
      sc = mix(sc, rock*1.5, smoothstep(0.015,0.05,steep));
      alb = mix(alb, sc, sand);
    }

    // flocage des forêts : touffes individuelles
    mediump float wt = A.r, wc = A.g, wd = A.b;
    mediump float forest = clamp((wt+wc+wd)*1.25,0.0,1.0) * (1.0-smoothstep(0.05,0.12,steep)*0.7) * (1.0 - smoothstep(3800.0 - alat*30.0, 4400.0 - alat*30.0, h));
    mediump float tuft = n3.r*0.65 + n4.r*0.45*a4 + (1.0-a4)*0.22;
    mediump float fmask = smoothstep(0.62-forest*0.7, 0.78-forest*0.45, tuft*0.55 + n2.r*0.45)*smoothstep(0.03,0.2,forest);
    if(fmask>0.0){
      mediump float s = wt+wc+wd+1e-4;
      mediump vec3 ct = mix(vec3(0.005,0.033,0.010), vec3(0.020,0.072,0.015), n2.g);
      mediump vec3 cc = mix(vec3(0.010,0.033,0.022), vec3(0.028,0.062,0.032), n2.b);
      mediump vec3 cd = mix(vec3(0.020,0.048,0.011), vec3(0.062,0.085,0.020), n2.a);
      mediump float aut = uAutumn*step(0.0,lat)*smoothstep(32.0,45.0,alat);
      cd = mix(cd, mix(vec3(0.145,0.048,0.010), vec3(0.205,0.135,0.020), n3.g), aut*0.75*smoothstep(0.62,0.90,n2.b*0.8+n3.b*0.45));
      mediump vec3 fc = (ct*wt + cc*wc + cd*wd)/s;
      fc *= 0.55 + tuft*0.85;
      // relief piquant du flocage (plus aigu pour la taïga)
      mediump vec3 gf = grad(n3)*a3*0.9 + grad(n4)*a4*(0.6 + wc/s*0.9);
      gf -= n*dot(gf,n);
      n = normalize(mix(n, normalize(n - gf*(0.75+uNear*0.25)), fmask));
      alb = mix(alb, fc, fmask);
    }

    // proéminence locale (sommets isolés comme le mont Fuji ou le Kilimandjaro)
    float hm = pw<1.0 ? textureLod(uH, vec3(fu,uFace), lodG+3.2).r : 0.0;
    if(pw>0.0) hm = mix(hm, textureLod(uPH, vec3(vPuv,uPatch), lodP+3.6).r, pw);
    mediump float tpi = clamp((h-hm)/(420.0+abs(h)*0.12), -1.0, 1.0);

    // neige et glaces
    mediump float seasonSnow = mix(B.b, B.a, uSeason);
    float peakBonus = smoothstep(0.32, 0.85, tpi) * smoothstep(2600.0, 3400.0, h) * 1450.0;
    float snowline = 6500.0 - alat*alat*1.5 - peakBonus + (lat>0.0 ? (uSeason-0.5) : (0.5-uSeason))*900.0 + (n2.r-0.5)*900.0*a2 + (n1.r-0.5)*600.0;
    mediump float alpine = smoothstep(snowline-280.0, snowline+320.0, h - steep*4200.0 + 280.0);
    mediump float snow = max(smoothstep(0.22,0.72, seasonSnow + (n2.g-0.5)*0.5 + (n3.g-0.5)*0.3 - steep*2.5), alpine);
    snow = max(snow, smoothstep(0.35,0.65,B.g + (n2.b-0.5)*0.3));
    // Neige dynamique tombée des perturbations (blanchit réellement le relief puis fond quand T remonte)
    // aux latitudes douces elle tient sur les hauteurs, et son bord se déchire au lieu de suivre la grille
    mediump float cling = 0.50 + 0.35*smoothstep(200.0, 1500.0, h) + 0.45*smoothstep(42.0, 54.0, alat);
    mediump float freshSnow = smoothstep(0.16, 0.62, dynSnow*min(cling,1.0) + (n2.r - 0.5) * 0.30 + (n1.b - 0.5) * 0.55 * step(0.02, dynSnow) - steep * 1.4) * smoothstep(5.0, -1.0, tempC);
    snow = max(snow, freshSnow);
    if(snow>0.0){
      mediump vec3 sn = vec3(0.79,0.81,0.84);
      sn *= 0.94 + n3.b*0.1*a3;
      // bords et crevasses bleutés des calottes
      mediump float edge = (1.0-smoothstep(0.0,14000.0,csdf))*B.g;
      mediump float crev = (1.0-smoothstep(0.02,0.09,abs(n2.r-0.5)))*B.g*a2;
      sn = mix(sn, vec3(0.20,0.48,0.62), clamp(edge*0.9 + crev*0.35 + steep*B.g*6.0,0.0,0.85));
      mediump vec3 sns = slope*0.75 + (bump - N*dot(bump,N))*0.6;
      n = normalize(mix(n, normalize(N - sns*exN), snow));
      alb = mix(alb, sn, snow);
      mediump float gl = step(0.985, hash13(floor(N*30000.0))) * a4;
      spec += sunC*gl*snow*pow(max(dot(reflect(-uSun,n),V),0.0),6.0)*1.5*shadow;
    }
    // liseré de sable
    mediump float beach = (1.0-smoothstep(150.0,900.0,csdf))*(1.0-snow)*step(h,120.0);
    alb = mix(alb, vec3(0.50,0.39,0.22), beach*0.8*smoothstep(40.0,50.0,60.0-alat));

    // le geste du maquettiste : jus sombre dans les creux, brossage à sec sur les crêtes
    alb *= 1.0 + tpi*(tpi>0.0 ? 0.62 : 0.44)*(1.0-snow*0.72);
    // moutonnement de matière à toutes les échelles
    alb *= 0.90 + n1.a*0.20*(1.0-snow);
    // versants arides entaillés : les strates à nu (ocre, brique, crème)
    mediump float gorge = smoothstep(0.08,0.55,-tpi + steep*6.0 - 0.1) * smoothstep(0.12,0.55,red) * (1.0-forest) * (1.0-snow);
    if(gorge>0.0){
      float b1 = sin(h*0.021 + n2.r*2.0), b2 = sin(h*0.0085 + 1.7);
      mediump vec3 st = mix(vec3(0.30,0.085,0.035), vec3(0.44,0.215,0.085), smoothstep(-0.5,0.5,b1));
      st = mix(st, vec3(0.46,0.36,0.22), smoothstep(0.55,0.95,b2));
      alb = mix(alb, st*(0.85+n4.g*0.3*a4), gorge*0.9);
    }
    mediump float dif = max(dot(n,uSun),0.0);
    mediump float wrap = max(dot(n,uSun)*0.6+0.4,0.0)*0.08;
    mediump float hemi = 0.6 + 0.4*dot(n,N);
    // occlusion des vallées : creux plus sombres
    mediump float ao = 1.0 - clamp(steep*3.5,0.0,0.45) + clamp((h-1200.0)/14000.0,0.0,0.22);
    // clair de lune, complété d'une veilleuse d'atelier rasante pour toujours lire les reliefs
      mediump vec3 moon = vec3(0.060,0.095,0.170)*(max(dot(n,uMoon)*0.8+0.2,0.0)*1.6 + max(dot(n,normalize(N+vec3(-0.6,0.5,0.3))),0.0)*0.50)*moonK;
    mediump float rasant = 1.0 + 0.35*exp(-sq((mu-0.08)/0.14))*(1.0-uNightMode);
    // Sol légèrement assombri/humide sous forte pluie
    alb *= 1.0 - smoothstep(0.25, 0.85, wA.b) * (1.0 - snow) * 0.24;
    mediump vec3 lc = alb*(sunC*(dif+wrap*smoothstep(-0.05,0.2,mu))*shadow + amb*hemi*ao*1.52*rasant + moon);
    // Tempête de sable : voile ocre rasant le relief
    if(dustAmt > 0.05){
      mediump vec3 dCol = vec3(0.56, 0.36, 0.16) * (sunC * max(mu, 0.05) + amb * 1.3);
      lc = mix(lc, dCol, clamp(dustAmt * 0.58 * (0.75 + n2.r * 0.5), 0.0, 0.72));
    }
    // Brouillard dans les vallées et sur les côtes
    mediump float valFog = fogAmt * smoothstep(1400.0, 120.0, h) * (0.6 + 0.4 * n2.g);
    if(valFog > 0.04){
      mediump vec3 fCol = mix(vec3(0.05, 0.07, 0.11), vec3(0.68, 0.74, 0.82), smoothstep(-0.05, 0.28, mu));
      lc = mix(lc, fCol * (0.35 + max(mu, 0.0) * 0.9), clamp(valFog * 0.55, 0.0, 0.62));
    }
    lc += alb * vec3(0.55, 0.68, 1.0) * flashGlow * 0.95 * smoothstep(0.10, -0.05, mu);
    lc += alb*uFill*max(dot(n,V),0.0);
    col += lc*land;
  }

  // ================= EAUX (résine) =================
  mediump float water = max(1.0-land, river);
  if(water>0.001){
    mediump float lakeK = lat > -60.0 ? smoothstep(25.0,160.0,h) : 0.0;
    bool lake = lakeK > 0.999;
    vec3 tang = V - N*dot(V,N);
    float depth = lake ? 90.0 + smoothstep(0.0,9000.0,-csdf)*350.0 : max(-h, 4.0);
    // parallaxe : on regarde le fond à travers la résine
    float shift = min(depth,6000.0)*uExag*0.30/EARTH_R/(PI/4.0)*0.5;
    vec2 rfu = fu - vec2(dot(tang,Tu),dot(tang,Tv))*shift;
    float lodB = max(lodG + 0.3, 0.8);
    float hb = textureLod(uH,vec3(rfu,uFace),lodB).r;
    float be = 1.8/2047.0*exp2(lodG);
    float bdu = textureLod(uH,vec3(rfu+vec2(be,0),uFace),lodB).r - textureLod(uH,vec3(rfu-vec2(be,0),uFace),lodB).r;
    float bdv = textureLod(uH,vec3(rfu+vec2(0,be),uFace),lodB).r - textureLod(uH,vec3(rfu-vec2(0,be),uFace),lodB).r;
    vec3 bsl = (Tu*bdu + Tv*bdv)/(2.0*be*(PI/2.0)*EARTH_R);
    if(!lake){
      depth = max(-hb,4.0);
      // près de la côte, la résine est toujours mince
      float off = max(0.0, -gsdf + (csdf - sdf));
      depth = min(depth, max(8.0, off*0.09 + max(0.0,off-9000.0)*1.5));
    }
    mediump vec3 bn = normalize(N - (bsl + (grad(n2)*a2*0.008 + grad(n1)*0.006))*uExag*1.25);

    float d = depth;
    mediump vec3 wc = mix(vec3(0.070,0.270,0.230), vec3(0.008,0.120,0.170), smoothstep(5.0,140.0,d));
    wc = mix(wc, vec3(0.004,0.058,0.125), smoothstep(150.0,2200.0,d));
    wc = mix(wc, vec3(0.0028,0.034,0.092), smoothstep(2200.0,4600.0,d));
    wc = mix(wc, vec3(0.0008,0.008,0.028), smoothstep(5200.0,8000.0,d));
    mediump vec3 bed = mix(vec3(0.42,0.36,0.22), vec3(0.10,0.13,0.14), smoothstep(10.0,400.0,d))*(0.8+n3.r*0.4*a3);
    wc = mix(wc, bed*vec3(0.34,0.70,0.68), exp(-d/26.0));
    // relief des fonds : dorsales, fosses, monts
    mediump vec3 bl = normalize(N*0.75 + normalize(uSun - N*mu + vec3(1e-4))*0.66);
    mediump float sculpt = dot(bn,bl) - dot(N,bl);
    wc *= clamp(1.0 + sculpt*1.25, 0.45, 1.9);
    wc = mix(wc, mix(vec3(0.02,0.14,0.17), vec3(0.006,0.055,0.10), smoothstep(90.0,400.0,d)), lakeK);

    // surface : frissons calmes ou houle creusée selon les vagues réelles
    mediump float seaRough = clamp(waveAmt * 1.45, 0.0, 1.35);
    float t = uTime*(0.35 + seaRough * 0.55);
    mediump float wa1 = 1.0 - smoothstep(0.22,1.0,fp*2300.0);
    mediump float wa2 = 1.0 - smoothstep(0.22,1.0,fp*7200.0);
    // de loin, les vagues sont plus fines qu'un point : on ne les lit pas
    mediump vec4 w1 = wa1>0.0 ? textureLod(uNoise, (N*2300.0 + vec3(t,0.0,t*0.6))*(1.0/64.0), 0.0) : vec4(0.5);
    mediump vec4 w2 = wa1>0.0 ? textureLod(uNoise, (N*7200.0 - vec3(t*1.7,t,0.0))*(1.0/64.0), log2(max(gFp*7200.0, 1.0))) : vec4(0.5);
    mediump float swellBoost = 1.0 + seaRough * 2.1;
    mediump vec3 rip = (grad(w1)*0.075*wa1 + grad(w2)*0.060*wa2)*swellBoost + grad(n1)*0.006;
    vec3 wn = normalize(N + rip - N*dot(rip,N));
    float NV = max(dot(wn,V),0.001);
    mediump float fres = 0.02 + 0.98*pow(max(1.0-NV,0.0),5.0);
    vec3 H = normalize(uSun+V);
    float NH = max(dot(wn,H),0.0);
    float rgh = 0.060 + 0.10*(1.0-wa1) + (n1.a-0.5)*0.035;
    float a2r = rgh*rgh;
    float ddd = NH*NH*(a2r-1.0)+1.0;
    float D = a2r/(PI*ddd*ddd);
    mediump vec3 glint = sunC*min(D*0.030, 3.5)*shadow*smoothstep(-0.02,0.12,mu);
    mediump vec3 sky = skyLight(mu)*1.25 + sunColor(mu)*0.04;

    mediump vec3 wlit = wc*(sunC*(0.20 + 0.24*max(mu,0.0))*mix(1.0,shadow,0.75) + amb*1.6 + vec3(0.02,0.035,0.07)*moonK*2.0) + wc*uFill*0.8;
    wlit = mix(wlit, sky, fres*0.8) + glint*(0.3+fres*2.0);
    vec3 MH = normalize(uMoon+V);
    wlit += vec3(0.20,0.27,0.40)*pow(max(dot(wn,MH),0.0),180.0)*moonK*0.5;

    // écume au rivage + moutons d'écume en pleine mer par gros temps (se calme dans l'œil !)
    mediump float foam = (1.0-smoothstep(0.0,max(1400.0,cw*1.6),-csdf)) * smoothstep(0.42,0.75,n4.r*0.5+n3.r*0.5+0.12*sin(uTime*0.9+n2.r*20.0)) * clamp(2200.0/cw,0.0,1.0);
    mediump float whitecaps = smoothstep(0.32, 0.92, waveAmt) * smoothstep(0.56, 0.84, w1.r*0.55 + w2.r*0.45) * wa1 * wa1;
    if(!lake) wlit += vec3(0.58,0.65,0.68)*(foam + whitecaps*0.85)*(sunC*max(mu,0.0)*0.48 + amb*1.25)*0.85;
    wlit += vec3(0.35, 0.48, 0.80) * flashGlow * 0.45 * smoothstep(0.10, -0.05, mu);

    // banquise craquelée
    float north = 79.0 - (1.0-uSeason)*11.0, south = 70.0 - uSeason*9.0;
    float iceEdge = lat>0.0 ? north : south;
    mediump float ice = smoothstep(iceEdge-2.0, iceEdge+3.0, alat + (n1.r-0.5)*9.0 + (n2.r-0.5)*3.0*a2);
    mediump float shelf = smoothstep(73.0,75.5,-lat + (n1.g-0.5)*3.0);
    ice = max(ice, shelf);
    if(ice>0.0 && !lake){
      mediump vec4 n0 = nzAt(N, 55.0, 2.0);
      mediump float lead = 1.0-smoothstep(0.008,0.035,abs(n0.g-0.5));
      mediump float c1 = 1.0-smoothstep(0.012,0.055,abs(n2.g-0.5));
      mediump float c2 = 1.0-smoothstep(0.015,0.07,abs(n3.g-0.5));
      mediump float crack = max(max(c1*a2, c2*a3*0.7), lead*0.55);
      mediump float floe = smoothstep(0.05,0.85, ice*0.95 + ((n3.r-0.5)*a3 + (n2.r-0.5)*0.6*a2)*(1.0-ice));
      mediump vec3 ic = mix(vec3(0.55,0.66,0.74), vec3(0.78,0.80,0.83), clamp(n2.a*0.6+n1.a*0.8-0.2,0.0,1.0));
      ic = mix(ic, vec3(0.045,0.20,0.30), crack*0.85);
      mediump vec3 ni = normalize(N - (grad(n3)*a3*0.12 - N*dot(grad(n3)*a3*0.12,N)));
      mediump vec3 il = ic*(sunC*max(dot(ni,uSun),0.0)*shadow + amb*1.1 + vec3(0.03,0.05,0.09)*moonK);
      wlit = mix(wlit, il, max(floe, shelf));
    }
    col = mix(col, wlit, land<0.999 ? clamp(water/(water+land*(1.0-river)+1e-4),0.0,1.0) : river);
  }

  // ================= LUMIÈRES DE LA NUIT =================
  mediump float night = smoothstep(0.03,-0.07,mu);
  if(night>0.0){
    mediump float glow = textureLod(uG, vec3(fu,uFace), 4.2).a;
    // À l'arête de deux faces du cube, les niveaux flous ne se raccordent pas d'eux-mêmes : on lit aussi la voisine
    vec2 fe = 1.0 - abs(vFuv);
    float eg = min(fe.x, fe.y);
    if(eg < 0.035){
      vec3 To = fe.x < fe.y ? Tu*sign(vFuv.x) : Tv*sign(vFuv.y);
      int f2; vec2 s2;
      dirToFace(normalize(N + To*(max(eg,0.0)*PI/4.0 + 0.0012)), f2, s2);
      glow = mix(glow, textureLod(uG, vec3(faceUv(s2),float(f2)), 4.2).a, 0.5*(1.0-smoothstep(0.0,0.035,eg)));
    }
    mediump float L = lights;
    mediump vec3 emit = vec3(0.0);
    // sous ce seuil de lumière, aucune ampoule ne peut s'allumer ; la seconde trame n'existe que de près
    int trames = L > 0.004 ? (uNear > 0.0 ? 2 : 1) : 0;
    for(int k=0;k<trames;k++){
      float freq = k==0 ? 1700.0 : 6500.0;
      vec3 p = N*freq;
      vec3 c = floor(p);
      mediump float r1 = hash13(c+17.0), r2 = hash13(c+53.0), r3 = hash13(c+91.0);
      vec3 q = p - c - (vec3(0.08)+0.84*vec3(r1,fract(r2*7.31),fract(r3*5.17)));
      q -= N*dot(q,N);
      float foot = fp*freq;
      float on = smoothstep(-0.015,-0.06, mu - (r2-0.5)*0.07);   // allumage une à une
      mediump float lit = step(r3, pow(L,1.35)*1.15 - 0.015) * on * (0.25 + 1.6*r1*r1);
      mediump float rad = 0.08 + 0.13*r2*r2;
      float soft = max(rad, foot*0.8);
      float dot_ = exp(-dot(q,q)/(soft*soft)) * (rad*rad)/(soft*soft);
      mediump float avg = L*0.055*night;
      mediump float m = smoothstep(0.35,0.9,foot);
      mediump vec3 lc = mix(vec3(1.0,0.50,0.14), vec3(1.0,0.80,0.52), r1*r1);
      mediump float amp = (k==0 ? 6.5 : 4.0*uNear);
      emit += mix(lc*dot_*lit*amp, vec3(1.0,0.62,0.24)*avg*(k==0?7.0:0.0), m);
    }
    emit += vec3(1.0,0.55,0.18)*(pow(L,1.6)*0.26 + pow(glow,1.2)*0.45)*night;
    // Les éclairages se devinent en halo doux à travers le brouillard
    mediump float fogAtten = 1.0 - clamp(fogAmt * 0.58, 0.0, 0.62);
    mediump vec3 fogHalo = vec3(1.0, 0.62, 0.25) * glow * fogAmt * 0.55 * night;
    col += (emit * fogAtten + fogHalo)*(1.0-smoothstep(0.0,0.12,vSkirt));
  }

  col += spec;
  outColor = vec4(col,1.0);
}
`;
