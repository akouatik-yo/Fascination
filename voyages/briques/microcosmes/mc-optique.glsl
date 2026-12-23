#version 300 es
precision highp float;
// Microcosmes — nuanceur unique des appareils. Une lame (albedo + hauteur + fluo, un ou deux niveaux) devient l'image d'un appareil.
// Optique (type 0 droit, 1 inversé, 7 loupe binoculaire) : flou = diffraction (0,61 λ/ON) + défaut de mise au point (|Δz|·ON/n) ; Köhler ; huile ;
// contrastes clair / fond noir / oblique / phase / polarisation / fluorescence.
// MEB (6) : signal SE (loi en 1/cos de l'angle faisceau-surface) ou BSE, inclinaison, stigmateur, charge, bruit de balayage.
// MET (5) : transmission, diaphragme d'objectif, franges de défocalisation, faisceau (C2), grille, écran vert.
uniform sampler2D uA0, uH0, uF0, uA1, uH1, uF1;
uniform vec4 uNiv;          // x nb de niveaux, y largeur niveau 0 (µm), z largeur niveau 1 (µm), w 1 si lame répétée (miroir)
uniform vec2 uSz;           // taille en pixels des niveaux
uniform vec4 uHas;          // x H0, y F0, z H1, w F1 présents
uniform vec2 uRes, uC;      // canvas (px), centre du champ (µm)
uniform float uChamp, uRot, uZ, uZ0, uRelief, uHdir, uNA, uN, uOuv, uCh, uCondH, uPolRot, uLamp, uOilBad, uPhaseOK, uPolAng, uAnalyseur, uBire, uT, uRond, uDust;
uniform vec3 uTeinte, uFond;
uniform int uType, uMode, uDet;
uniform vec4 uFluo;         // x cube (0 aucun, 1 DAPI, 2 GFP, 3 RFP), y obturateur, z intensité, w photoblanchiment 0..1
uniform float uKV, uTilt, uBright, uContr, uFocusErr, uNoise, uCharge, uScan, uFausse;
uniform vec2 uStig;         // erreur d'astigmatisme (x, y)
uniform vec4 uK0, uK1, uK2; // carrés de contamination : cx, cy, demi-côté (µm), force
uniform float uBeam, uAp, uDef, uDamage, uPhos;
uniform vec2 uGrid;         // pas et barre de la grille (µm), 0 = aucune
uniform vec2 uView; uniform float uEcl, uLAng;
uniform sampler2D uVie;       // cultures vivantes : déplacement (µm), présence, éclat ; même repère que la photo
uniform vec2 uVieL;           // x échelle de l'image de fluorescence (elle n'a pas toujours le même champ que la photo), y 1 si la photo est en champ clair
uniform vec4 uVieK;           // x 1 si présent, y 1 si la photo est déjà en contraste de phase, z clarté du fond vide, w contraste
out vec4 frag;

float hash(vec2 p){ vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float L(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// ---- lecture de la lame : deux niveaux mêlés selon le champ, flou gaussien approché (mip + 4 points) ----
float poidsFin(vec2 P){
  if(uNiv.x < 1.5) return 0.;
  float w1 = uNiv.z;
  float dans = 1. - smoothstep(.42, .5, max(abs(P.x), abs(P.y)) / w1);
  float champ = 1. - smoothstep(.85, 1.6, uChamp / w1);
  return dans * champ;
}
float bord(vec2 P, float w){            // 1 dans l'image, 0 dehors (lames non répétées)
  if(uNiv.w > .5) return 1.;
  vec2 q = abs(P) / w;  float f = .004 + .0;
  return 1. - smoothstep(.5 - f, .5 + f, max(q.x, q.y));
}
vec4 tap(int k, vec2 uv, float lod){
  if(k==0) return textureLod(uA0, uv, lod);
  if(k==1) return textureLod(uH0, uv, lod);
  if(k==2) return textureLod(uF0, uv, lod);
  if(k==3) return textureLod(uA1, uv, lod);
  if(k==4) return textureLod(uH1, uv, lod);
  return textureLod(uF1, uv, lod);
}
vec4 lisse(int k, float lvl, vec2 P, float sig){
  float w = lvl < .5 ? uNiv.y : uNiv.z, sz = lvl < .5 ? uSz.x : uSz.y;
  float texel = w / sz;
  float lod = max(0., log2(max(sig, 1e-6) / texel) + .35);
  vec2 uv = P / w + .5;
  vec4 vie = vec4(0., 0., 1., 1.);
  if(uVieK.x > .5 && lvl < .5 && k != 1){
    vec2 b = fract(uv * .5) * 2., g = step(1., b); b = mix(b, 2. - b, g);   // la photo se répète en miroir : la vie aussi
    vie = textureLod(uVie, b, 0.); uv += vie.xy / w * (1. - 2. * g);
  }
  int kk = lvl < .5 ? k : k + 3;
  vec4 c = tap(kk, uv, lod);
  if(sig > texel * 1.2){
    float r = sig * .85 / w;
    c = c * .36 + .16 * (tap(kk, uv + vec2(r,0.), lod) + tap(kk, uv - vec2(r,0.), lod) + tap(kk, uv + vec2(0.,r), lod) + tap(kk, uv - vec2(0.,r), lod));
  }
  if(uVieK.x > .5 && lvl < .5 && k != 1){ c.rgb = mix(k == 2 ? vec3(0.) : vec3(uVieK.z), c.rgb, vie.z); c.rgb = k == 2 ? c.rgb * vie.w : (c.rgb - uVieK.z) * vie.w + uVieK.z; }
  return c;
}
vec3 alb(vec2 P, float sig){
  float f = poidsFin(P); vec3 c = vec3(0.);
  if(f < .999) c += (1.-f) * lisse(0, 0., P, sig).rgb;
  if(f > .001) c += f * lisse(0, 1., P, sig).rgb;
  return c;
}
float haut(vec2 P, float sig){
  float f = poidsFin(P); float h = 0.;
  if(f < .999){ h += (1.-f) * (uHas.x > .5 ? lisse(1, 0., P, sig).r : 0.); }
  if(f > .001){ h += f * (uHas.z > .5 ? lisse(1, 1., P, sig).r : 0.); }
  bool aucun = (f < .5) ? uHas.x < .5 : uHas.z < .5;
  if(aucun){ float l = L(alb(P, max(sig, (uNiv.y / uSz.x) * 2.))); h = uHdir > 0. ? l : 1. - l; h = clamp(.5 + (h - .5) * 1.4, 0., 1.); }
  return h;
}
vec3 fluor(vec2 P, float sig){
  float f = poidsFin(P); vec3 c = vec3(0.);
  bool a0 = uHas.y > .5, a1 = uHas.w > .5;
  float fs = uVieK.x > .5 ? uVieL.x : 1.;
  if(f < .999 && a0) c += (1.-f) * lisse(2, 0., P * fs, sig * fs).rgb;
  if(f > .001 && a1) c += f * lisse(2, 1., P, sig).rgb;
  bool present = (f < .5) ? a0 : a1;
  // marquage dérivé de l'image : noyaux sombres et compacts → DAPI ; cytoplasme et prolongements (structure fine) → GFP ; contours → RFP
  vec3 a = alb(P, sig), b = alb(P, sig * 3. + (uNiv.y / uSz.x) * 4.);
  float sat = max(a.r, max(a.g, a.b)) - min(a.r, min(a.g, a.b));
  float struc = clamp(abs(L(a) - L(b)) * 5., 0., 1.);
  vec3 d = vec3(smoothstep(.12, .38, L(b) - L(a)) * .9 + smoothstep(.55, .25, L(b)) * .3, smoothstep(.2, .6, struc) * .75 + smoothstep(.1, .3, sat) * .3, smoothstep(.3, .8, struc) * .4);
  if(!present) return uVieK.y > .5 ? d * vec3(0., .07, 0.) : d;   // rien n'a été marqué : à peine une lueur propre
  if(uVieK.y > .5) return c;                                  // vraie image de fluorescence : rien à deviner
  return vec3(c.r, max(c.g, d.g * .8), max(c.b, d.b * .8));
}
// ---- masques du poste : diaphragme de champ, œilleton, poussières, grille ----
float ouvert(vec2 s){
  float rr = length(s) * 2.;
  float ang = atan(s.y, s.x);
  float seg = 6.2831853 / 8.;
  float poly = rr * cos(mod(ang + uPolRot, seg) - seg * .5) / cos(seg * .5);
  float edge = uCh * 1.3;
  float soft = .004 + abs(uCondH - .5) * .14;
  return 1. - smoothstep(edge - soft, edge + soft, poly);
}
vec3 poussiere(vec2 s){
  vec2 g = s * 38.; vec2 i = floor(g); float h = hash(i);
  if(h > .965){ vec2 c = i + .5 + (vec2(hash(i + 3.1), hash(i + 7.7)) - .5) * .6; float d = length(g - c);
    return vec3(smoothstep(.28, .05, d) * uDust * (.2 + .5 * h)); }
  return vec3(0.);
}
float grille(vec2 P, out float dans){
  dans = 1.;
  if(uGrid.x <= 0.) return 1.;
  vec2 g = mod(P + uGrid.x * .5, uGrid.x) - uGrid.x * .5;     // distance au centre du carreau
  float inner = (uGrid.x - uGrid.y) * .5, f = max(uChamp * .004, .05);
  float m = 1. - smoothstep(inner - f, inner + f, max(abs(g.x), abs(g.y)));    // 1 dans le carreau, 0 sur la barre de cuivre
  dans = m; return m;
}
float contam(vec4 k, vec2 P){
  if(k.w <= 0.) return 0.;
  vec2 q = abs(P - k.xy) / max(k.z, 1e-6);
  return k.w * (1. - smoothstep(.9, 1., max(q.x, q.y))) * (.55 + .45 * smoothstep(.6, 1., max(q.x, q.y)));
}

void main(){
  vec2 pix = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 s = (pix - .5 * uRes) / min(uRes.x, uRes.y);          // −0,5…0,5 sur le petit côté
  float rr = length(s) * 2.;
  vec2 P = uC + rot(uRot) * (s * uChamp);
  vec3 col; float masque = 1.;

  if(uType == 6){
    // ================= MEB =================
    float ct = cos(uTilt), st = sin(uTilt);
    vec2 Ps = P; Ps.y /= max(ct, .35);
    float hh0 = haut(Ps, uChamp * .004);
    Ps.y -= (hh0 - .5) * uRelief * st;                       // parallaxe due à l'inclinaison
    float dEcole = uBeam;
    // flou : taille de la sonde + défaut de mise au point ; astigmatisme = flou allongé
    float sonde = .004 * (1.9 - uKV / 20. * .9);
    float err = abs(uFocusErr);
    float sig = sqrt(sonde * sonde + pow(err * uChamp, 2.) * .25);
    float a = length(uStig), ang = atan(uStig.y, uStig.x) * .5;
    vec2 dir = vec2(cos(ang), sin(ang)) * a * uChamp * .06;
    float bruit = uNoise;
    vec3 a0 = alb(Ps, sig);
    // lecture le long de la direction d'astigmatisme
    float lum = 0.;
    for(int i = -3; i <= 3; i++) lum += L(alb(Ps + dir * (float(i) / 3.) * .5, sig)) * (i == 0 ? .28 : .12);
    float e = max(uChamp * .008, (uNiv.y / uSz.x) * 2.);
    float hs = e * 1.1;
    float hx = haut(Ps + vec2(e,0.), hs) - haut(Ps - vec2(e,0.), hs);
    float hy = haut(Ps + vec2(0.,e), hs) - haut(Ps - vec2(0.,e), hs);
    float k = min(uRelief / (2. * e), 6.) * .5;
    vec3 n = normalize(vec3(-hx * k, -hy * k, 1.));
    vec3 beam = vec3(0., st, ct);
    float cs = clamp(dot(n, beam), .12, 1.);
    float v;
    float pen = clamp((uKV - 5.) / 15., 0., 1.);
    if(uDet == 0){                                           // SE : les arêtes brillent, un côté est dans l'ombre du détecteur
      float sec = pow(1. / cs, mix(1.15, .55, pen));
      float det = .72 + .5 * max(0., dot(n, normalize(vec3(.6, -.5, .6))));
      v = (.3 + .7 * mix(lum, L(alb(Ps, uChamp * .02 + sig)), pen * .5)) * sec * det * .62;
    } else {                                                 // BSE : numéro atomique (proxy : clarté), peu d'ombrage
      v = (.12 + .85 * pow(lum, 1.15)) * (.82 + .3 * cs) * mix(1., .9, pen);
    }
    // charge : bandes claires horizontales et dérive
    float rowc = floor(pix.y * .5);
    float burst = step(.82, hash(vec2(rowc, floor(uT * 9.)))) * uCharge;
    v += burst * .45 + uCharge * .12 * (vnoise(vec2(pix.y * .05, uT * 2.)) - .5);
    v *= 1. - .55 * (contam(uK0, P) + contam(uK1, P) + contam(uK2, P));
    // bruit de balayage
    v += (hash(pix + floor(uT * 30.)) - .5) * bruit + (hash(vec2(rowc, floor(uT*30.))) - .5) * bruit * .35;
    v = (v - .5) * uContr + .5 + uBright;
    col = vec3(clamp(v, 0., 1.));
    if(uFausse > .5){ float t = clamp(v, 0., 1.); col = vec3(.1 + 1.1*t*t, .15 + .9*t, .55 + .5*sin(t*3.1)) * (.3 + .8*t); }
    masque = bord(P, uNiv.y);
    col = mix(vec3(uFond.r) * (.8 + .4 * (hash(floor(P / (uChamp*.02))) - .5) * 0. ) , col, masque);
    if(uScan < 1.5){                                          // balayage lent : les lignes se dessinent de haut en bas
      float y = pix.y / uRes.y;
      if(y > uScan + .003) discard;
      col += vec3(.7, 1., .7) * smoothstep(.01, 0., abs(y - uScan)) * .6;
    }
    // bandeau d'écran sombre autour (le cadre est dessiné en CSS)
    frag = vec4(col, 1.); return;
  }

  if(uType == 5){
    // ================= MET =================
    vec2 Pt = P;
    float sig = max(.0004, abs(uDef) * uChamp * .003) ;
    float dans; float g = grille(Pt, dans);
    float dmg = uDamage;
    vec3 a = alb(Pt, sig);
    float I = L(a);
    float gam = 1. + (1. - uAp) * 1.9;                       // petit diaphragme d'objectif = plus de contraste
    I = pow(clamp(I, 0., 1.), gam);
    // franges de Fresnel : le défaut de mise au point dessine des liserés aux bords, de signe contraire sous et sur le foyer
    float r1 = uChamp * .004 * (1. + abs(uDef) * 3.);
    float lo = L(alb(Pt, r1)), lo2 = L(alb(Pt, r1 * 2.6));
    I += uDef * (lo - lo2) * 3.2 * (1. + 2. * (lo2 - I)) - uDef * (I - lo) * 1.4;
    // résine qui bulle quand le faisceau est trop concentré
    float bul = smoothstep(.45, 1., dmg) * smoothstep(.55, .75, vnoise(Pt / max(uChamp * .06, 1e-3) + uT * .08));
    I -= bul * .35;
    // film de support entre les barres de la grille
    float film = .84 + .05 * vnoise(Pt / max(uChamp * .02, 1e-3)) ;
    float dansImg = bord(Pt, uNiv.y);
    float T = mix(film, I, dansImg);
    T = mix(.02, T, g);                                      // barre de cuivre = opaque
    // faisceau : disque lumineux dont la taille dépend de C2
    float ray = uBeam;                                       // rayon du faisceau en fraction du champ
    float lum = 1. - smoothstep(ray * .92, ray * 1.06, rr);
    float dens = uLamp / max(.18, ray * ray * 4.);
    T = (T - .5) * uContr + .5;
    float lecture = clamp(T * dens * lum + (hash(pix + floor(uT * 24.)) - .5) * (.06 + .08 / max(dens, .3)) * lum, 0., 1.);
    col = uPhos > .5 ? vec3(.14, .96, .38) * lecture * 1.05 + vec3(.01, .05, .02) : vec3(lecture * .97, lecture, lecture * 1.03);
    col += vec3(0., .035, .01) * uPhos;
    frag = vec4(col * (1. - .35 * pow(rr, 3.)), 1.); return;
  }

  // ================= optique : droit, inversé, loupe =================
  vec2 Pp = P;
  float N = uN;
  float NAe = uNA * (1. + uOuv) * .5;
  if(uType == 7) NAe = uNA;
  NAe *= 1. - .5 * uOilBad;
  float sres = .61 * .55 / max(NAe, .005) * .42;
  float h0 = haut(Pp, uChamp * .004 + sres * .5);
  if(uType == 7){ // parallaxe de la loupe : l'œil gauche et l'œil droit voient la hauteur décalée
    Pp += uView * (h0 - .5) * uRelief * 1.1;
    h0 = haut(Pp, uChamp * .004 + sres * .5);
  }
  float zd = uZ0 + (h0 - .5) * uRelief;
  float dz = abs(uZ - zd);
  float sdef = dz * NAe / N * .45;
  float sig = sqrt(sres * sres + sdef * sdef);
  vec3 a = alb(Pp, sig);
  float lumA = L(a);
  float mf = uNiv.w;
  vec3 c = a;
  // Köhler : diaphragme d'ouverture fermé = plus de contraste, liseré de diffraction
  float kc = 1. + (1. - uOuv) * 1.15;
  if(uType != 7){
    c = (c - .66) * kc + .66;
    if(uOuv < .4){ float ring = (lumA - L(alb(Pp, sig * 2.6 + .3))) * (.4 - uOuv) * 1.8; c += ring; }
  }
  float lamp = uLamp * (.32 + .68 * mix(uOuv, 1., .35));
  if(uType == 7) lamp = uLamp;
  if(uMode == 1 && uType != 7){            // fond noir : le sujet brille sur du noir (bords et diffusion)
    float lg = L(alb(Pp, sig * 2.4 + .4));
    float bordv = abs(lumA - lg);
    float diff = 1. - dot(a, vec3(.33));
    c = vec3(.012, .02, .035) + a * (.15 + 1.4 * bordv * 3.) * diff * 1.6 + vec3(bordv * 6.) * a;
    lamp *= 1.25;
  } else if(uMode == 2 && uType != 7){     // contraste oblique : relief éclairé par un côté
    float e = max(sig * 1.2, uChamp * .003);
    float gx = L(alb(Pp + vec2(e, 0.), sig)) - L(alb(Pp - vec2(e, 0.), sig));
    float gh = haut(Pp + vec2(e, 0.), sig) - haut(Pp - vec2(e, 0.), sig);
    c = mix(c, vec3(.55), .6) + (gx * 1.9 + gh * 2.4) * vec3(1., .96, .9);
  } else if(uMode == 3 && uType != 7 && uVieK.y > .5){   // la photo EST l'image de phase : on règle seulement son contraste
    float net = lumA - L(alb(Pp, sig * 2.2 + uChamp * .0016));
    c = vec3(.56 + (lumA - uVieK.z) * mix(.38, 1.55, uPhaseOK) * uVieK.w + net * .55 * uPhaseOK) * vec3(1., 1., .97);
  } else if(uMode == 0 && uType != 7 && uVieK.y > .5 && uVieL.y < .5){   // champ clair : des cellules vivantes, sans colorant, sont presque invisibles
    c = vec3(.83, .84, .81) + (lumA - uVieK.z) * .26;
  } else if(uMode == 3 && uType != 7){     // contraste de phase : phase ≈ épaisseur, halo clair au bord, centre sombre ; anneau mal assorti = image terne
    float ph = (.62 - lumA) * 1.2 + (h0 - .5) * .5;
    float pb = (.62 - L(alb(Pp, sig * 3.5 + uChamp * .006))) * 1.2;
    float v = .62 - (ph - pb) * 3.2 * (.25 + .75 * uPhaseOK) - ph * .6 * uPhaseOK;
    float halo = smoothstep(.0, .2, pb - ph + .08 * abs(lumA - L(alb(Pp, sig * 2.)))) * .3 * uPhaseOK;
    float vv = v + halo - (1. - uPhaseOK) * .08;
    c = vec3(vv) * vec3(1.02, 1.0, .96) + a * (.04) ;
  } else if(uMode == 4 && uType != 7){     // polarisation : amidon, cristaux = croix de Malte ; sans analyseur on voit le champ clair
    if(uAnalyseur > .5){
      float e = max(sig * 1.2, uChamp * .004);
      vec2 g = vec2(haut(Pp + vec2(e,0.), sig) - haut(Pp - vec2(e,0.), sig), haut(Pp + vec2(0.,e), sig) - haut(Pp - vec2(0.,e), sig));
      float th = atan(g.y, g.x) - uPolAng;
      float mag = length(g) * 14.;
      float ret = clamp(uBire * (.35 + 1.1 * (1. - lumA)) * (.4 + clamp(mag, 0., 1.4) * .9), 0., 2.2);
      float inten = pow(sin(2. * th), 2.) * clamp(ret, 0., 1.3);
      vec3 mich = .5 + .5 * cos(6.2831853 * (ret * 1.2 + vec3(0., .33, .67)));
      c = vec3(.01, .012, .018) + mich * inten * 1.1;
    } else c = a;
  } else if(uMode == 5 && uType != 7){     // épifluorescence : fond noir, seul ce qui est marqué brille ; s'éteint avec la lumière reçue
    vec3 f = pow(max(fluor(Pp, sig) - .012, 0.), vec3(.6)) * 2.9;     // les couches de marquage sont peu lumineuses : on relève comme le ferait la caméra
    float cube = uFluo.x;
    vec3 em = cube < 1.5 ? vec3(.2, .4, 1.) * f.r : cube < 2.5 ? vec3(.25, 1., .35) * f.g : cube < 3.5 ? vec3(1., .22, .18) * f.b : vec3(.2, .4, 1.) * f.r + vec3(.25, 1., .35) * f.g + vec3(1., .22, .18) * f.b;
    if(uVieK.y > .5){ f = max(fluor(Pp, sig) - .02, 0.); f = pow(f, vec3(.86)) * 1.15; em = cube < .5 ? vec3(0.) : cube < 1.5 ? vec3(.22, .42, 1.) * f.r : cube < 2.5 ? vec3(.22, 1., .34) * f.g : cube < 3.5 ? vec3(1., .22, .16) * f.b : vec3(.16, .34, 1.) * f.r + vec3(.10, .92, .26) * f.g + vec3(1., .16, .12) * f.b; em *= 1. / (1. + .28 * max(em.r, max(em.g, em.b))); }
    if(cube < .5) em = vec3(0.);
    c = vec3(.006, .008, .012) + em * uFluo.z * uFluo.y * (1. - uFluo.w * .8) * 1.7;
    lamp = 1.;
  } else if(uType == 7){                   // loupe binoculaire : lumière du dessus (ombrage) ou du dessous (transparence)
    float e = max(uChamp * .003, sig);
    float hx = haut(Pp + vec2(e,0.), sig) - haut(Pp - vec2(e,0.), sig);
    float hy = haut(Pp + vec2(0.,e), sig) - haut(Pp - vec2(0.,e), sig);
    float k = uRelief / (2. * e);
    vec3 n = normalize(vec3(-hx * k, -hy * k, 1.));
    vec3 Ld = normalize(vec3(cos(uLAng) * .7, sin(uLAng) * .7, .75));
    float ombre = .38 + .85 * max(0., dot(n, Ld)) + .12 * n.z;
    vec3 epi = a * ombre * 1.05 + vec3(.9, .95, 1.) * pow(max(0., dot(reflect(-Ld, n), vec3(0., 0., 1.))), 28.) * .1;
    vec3 dia = pow(clamp(a, 0., 1.), vec3(1.9)) * 1.15 + vec3(.05) * (1. - lumA);
    c = mix(dia, epi, uEcl);
    c = mix(c, vec3(.9, .88, .82) * (1. - .35 * dz / (dz + 3000.)), 0.);
  }
  // la lame finit : hors de l'image, on voit le verre (ou la table de la loupe)
  float m = bord(Pp, uNiv.y);
  float fondLum = (uMode == 1 || uMode == 5) && uType != 7 ? .01 : 1.;
  vec3 fond = uFond * (uMode == 3 ? .85 : 1.) * fondLum;
  if(uMode == 4 && uAnalyseur > .5 && uType != 7) fond = vec3(.008, .01, .014);
  c = mix(fond, c, m);
  // éclairage : couleur de la lampe, diaphragme de champ, œilleton rond, poussières de l'oculaire
  c *= lamp * uTeinte;
  float lit = uType == 7 ? 1. : ouvert(s);
  c = mix(vec3(.012, .012, .016), c, lit);
  c *= 1. - .22 * pow(rr, 3.);
  c += poussiere(s * 1.3) * .5;
  if(uRond > .5) c *= 1. - smoothstep(.985, 1., rr);
  c += (hash(pix + floor(uT * 20.)) - .5) * .018;
  frag = vec4(max(c, 0.), 1.);
}
