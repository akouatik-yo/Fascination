/* Le refuge vivant — rf-corps.js (agent R : le corps)
   Le corps sans yeux ni membres : une surface étoilée autour du centre, p = n · r(n), dont douze formes de base se
   mélangent ; des plans de contact qui l'aplatissent (sol, paroi, voisine) ; trois ressorts ; et, pendant une fusion
   ou une mitose, un champ de « métaballes » (minimum lisse exponentiel de sphères) sur lequel chaque participant
   projette sa propre peau et ses propres poils : on voit les pelages se mêler, les cols s'amincir et céder.

   ── CONTRAT : la créature telle que le rendu la lit à chaque image (champs facultatifs entre crochets)
     id, x, y, z              y = BAS du corps (point d'appui, le sol sous la créature), en unités du monde
     lacet, tangage, roulis   radians (ordre YXZ de three.js) ; lacet 0 : l'avant (axe +x local) regarde +x du monde ;
                              pour regarder vers (dx, dz) : lacet = atan2(−dz, dx) = RF.corps.lacetVers(dx, dz)
     taille                   facteur (1 = adulte ordinaire ≈ 0,5 unité de diamètre ; rayon monde = 0,25 × taille)
     formes                   Float32Array(12) ou tableau, poids 0..1, ordre RF.corps.FORMES (boule = neutre)
     contacts                 jusqu'à 4 plans du monde : [nx, ny, nz, d] ou { n: [..], d } ; n·p + d = 0 OU n·p = d
                              (les deux sont reconnus : le rendu garde celle qui pose le plan contre le corps),
                              normale tournée VERS la créature ; le corps s'y aplatit et gonfle autour.
                              Le sol sous la créature est ajouté d'office (léger tassement), sauf [sansSol].
     ressort                  [écrasement (-0,5 étiré .. 0,6 aplati), penche avant x, penche côté z]
     enduit, [enduitCouleur]  purée des fruits 0..1 (poils agglutinés, brillants) ; couleur '#rrggbb' ou [r,g,b]
     herisse                  -1 (lissé) .. 1 (hérissé)
     [teinte]                 lueur de la toison qui accompagne la parole : '#rrggbb' ou [r,g,b], [teinteForce] 0..1
     profil                   clés de pelage de l'ancien module (root, mid, tip, otherColor, pattern, gradient, furType,
                              furOther, marking, twoTone, twoTexture, length, density, softness, wave, tuft, shape)
     brosses                  doigts qui caressent : [{ id, x, y, z, vx, vy, vz, force }] (point et vitesse du monde),
                              ou l'ancien format [{ n: [..], d: [..], press }] (sphère locale)
     fusion                   null ou { membres: [ids d'origine], [pelages: [profils des membres]] } : individu
                              fusionné, plus gros (taille donnée par l'esprit) ; pelage mêlé en volutes si pelages
     [morph]                  { evt, type: 'fusion' | 'mitose', phase: 0..1 } sur CHAQUE participant d'un même
                              évènement (au plus 6 participants, 2 évènements à la fois) :
                                fusion N → 1 : les N participants s'approchent (positions données par l'esprit) ;
                                  le rendu les fond en une masse dont le centre glisse vers le barycentre et le
                                  rayon vers celui du fusionné (∛Σr³) ; à phase 1 l'esprit remplace les N par
                                  l'individu fusionné (fusion.membres, fusion.pelages) au barycentre : bascule invisible.
                                mitose 1 → 1 + (N − 1) : l'individu fusionné issu de N participants donne N − 1 petits.
                                  L'esprit crée les petits au début (morph sur le fusionné ET les petits, positions
                                  finales des petits autour de lui) ; à phase 0 les petits sont cachés dans le parent,
                                  ils bourgeonnent, les cols s'amincissent et cèdent ; à phase 1, on retire morph.
                              Aide : RF.corps.morph(liste, evt, type, phase).
     [_absent] ou [visible === false]  : non dessinée.
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  const FORMES = ['boule', 'galette', 'colonne', 'goutte', 'coupe', 'pseudopode', 'arche', 'etoile', 'coeur', 'vague', 'tortillon', 'bourgeon'];
  const F = {}; FORMES.forEach((n, i) => (F[n] = i));
  const ECHELLE = 0.25; // rayon monde d'une créature de taille 1

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

  /* ── Géométrie CPU, miroir approché du nuanceur (collisions, caméra, sélection) ── */
  function poids(c, i) { const f = c.formes; return f ? +f[i] || 0 : 0; }
  // Demi-axes locaux (x avant, y haut, z côté) du corps au repos, en unités du monde.
  function demiAxes(c, out) {
    out = out || [0, 0, 0];
    const r = ECHELLE * (c.taille || 1), p = c.profil || {}, sh = +p.shape || 0;
    const ga = poids(c, 1), co = poids(c, 2), go = poids(c, 3), ar = poids(c, 6), ps = poids(c, 5);
    const s = c.ressort ? clamp(+c.ressort[0] || 0, -0.5, 0.6) : 0;
    let x = (1 + sh * 0.2) * (1 + ga * 0.28 - co * 0.16 + go * 0.22 + ar * 0.3 + ps * 0.25);
    let y = (0.94 - sh * 0.09) * (1 - ga * 0.48 + co * 0.62 - ar * 0.05) * (1 - s);
    let z = (0.96 - sh * 0.055) * (1 + ga * 0.28 - co * 0.16);
    const k = 1 / Math.sqrt(Math.max(0.3, 1 - s)); x *= k; z *= k;
    out[0] = x * r; out[1] = y * r; out[2] = z * r;
    return out;
  }
  const _ax = [0, 0, 0];
  // Hauteur du centre au-dessus de y (le bas), compte tenu de l'orientation.
  function demiHauteur(c) {
    demiAxes(c, _ax);
    const cp = Math.cos(c.tangage || 0), roll = c.roulis || 0;
    return Math.hypot(_ax[0] * cp * Math.sin(roll), _ax[1] * cp * Math.cos(roll), _ax[2] * Math.sin(c.tangage || 0)) * 0.97;
  }
  function rayon(c) { return ECHELLE * (c.taille || 1); }
  function rayonHorizontal(c) { demiAxes(c, _ax); return Math.max(_ax[0], _ax[2]); }
  function centre(c, out) { out = out || { x: 0, y: 0, z: 0 }; out.x = c.x; out.y = c.y + demiHauteur(c); out.z = c.z; return out; }

  // Ressorts amortis (écrasement, penche x, penche z) : facultatif pour l'esprit.
  // choc : impulsion verticale (vitesse d'arrivée au sol, positive) ; accel : [ax, az] accélération horizontale locale.
  function amortir(c, dt, choc, accel) {
    if (!c.ressort) c.ressort = [0, 0, 0];
    const v = c._vres || (c._vres = [0, 0, 0]);
    if (choc) v[0] += clamp(choc / 7.8, 0, 1) * 6.5;
    if (accel) { v[1] -= accel[0] * 0.05; v[2] -= accel[1] * 0.05; }
    const k = [120, 60, 60], amort = [9, 6, 6];
    for (let i = 0; i < 3; i++) {
      v[i] += (-k[i] * c.ressort[i] - amort[i] * v[i]) * dt;
      c.ressort[i] = clamp(c.ressort[i] + v[i] * dt, i ? -0.5 : -0.4, i ? 0.5 : 0.6);
    }
    return c.ressort;
  }

  // Pose d'un évènement de fusion ou de mitose sur ses participants (aide pour l'esprit).
  function morph(liste, evt, type, phase) {
    for (const c of liste) { if (!c) continue; c.morph = phase == null ? null : { evt, type, phase: clamp(phase) }; }
  }
  // Rayon du fusionné qui conserve le volume (pour l'esprit : taille du fusionné = ∛Σ taille³).
  function tailleFusion(tailles) { let s = 0; for (const t of tailles) s += t * t * t; return Math.cbrt(s); }

  // Pelage mêlé d'un fusionné (aide facultative pour l'esprit : un profil moyen pour les réglages de fibre).
  function melanger(profils) {
    const out = Object.assign({}, profils[0]);
    const num = ['size', 'shape', 'length', 'density', 'softness', 'wave', 'tuft', 'gradient'];
    for (const k of num) { let s = 0, n = 0; for (const p of profils) if (Number.isFinite(p[k])) { s += p[k]; n++; } if (n) out[k] = s / n; }
    out.length = Math.min(1.45, (out.length || 1) * 1.08);
    return out;
  }

  // Rayon contre la créature (ellipsoïde orienté) : rend { t, local: [x,y,z] sur la sphère unité } ou null.
  // o, d : origine et direction du rayon (objets {x,y,z} ou THREE.Vector3). q : quaternion (x,y,z,w) du corps.
  function toucheEllipsoide(o, d, cx, cy, cz, q, ax, marge) {
    // rotation inverse (conjugué) des vecteurs
    const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
    const rot = (x, y, z, out) => {
      const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
      out[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
      out[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
      out[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
      return out;
    };
    const lo = rot(o.x - cx, o.y - cy, o.z - cz, [0, 0, 0]), ld = rot(d.x, d.y, d.z, [0, 0, 0]);
    const m = marge || 1;
    const sx = ax[0] * m, sy = ax[1] * m, sz = ax[2] * m;
    const ox = lo[0] / sx, oy = lo[1] / sy, oz = lo[2] / sz, dx = ld[0] / sx, dy = ld[1] / sy, dz = ld[2] / sz;
    const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, cc = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - a * cc;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / a;
    if (t < 0) return null;
    const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t, l = Math.hypot(px, py, pz) || 1;
    return { t, local: [px / l, py / l, pz / l] };
  }

  // Icosphère indexée (subdivision par milieux) : pas de pôles pincés.
  const _icos = new Map();
  function icosphere(niveau) {
    if (_icos.has(niveau)) return _icos.get(niveau);
    const t = (1 + Math.sqrt(5)) / 2;
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; });
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let s = 0; s < niveau; s++) {
      const cache = new Map(), nf = [];
      const mid = (a, b) => {
        const k = a < b ? a * 1e6 + b : b * 1e6 + a;
        if (cache.has(k)) return cache.get(k);
        const p = v[a], q = v[b], m = [p[0] + q[0], p[1] + q[1], p[2] + q[2]], l = Math.hypot(...m);
        v.push([m[0] / l, m[1] / l, m[2] / l]); cache.set(k, v.length - 1); return v.length - 1;
      };
      for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
      f = nf;
    }
    const pos = new Float32Array(v.length * 3); v.forEach((p, i) => pos.set(p, i * 3));
    const idx = v.length > 65535 ? new Uint32Array(f.length * 3) : new Uint16Array(f.length * 3); f.forEach((tri, i) => idx.set(tri, i * 3));
    const r = { position: pos, index: idx, sommets: v.length, faces: f.length };
    _icos.set(niveau, r);
    return r;
  }

  /* ── GLSL du corps (GLSL ES 3.0, lu par rf-fourrure.js) ──
     Les paramètres de chaque créature sont dans une texture de données RGBA32F (une ligne par créature, 32 texels).
     Disposition d'une ligne (texel : contenu) :
       0 centre.xyz, rayon      1 quaternion xyzw          2 formes 1..4 (galette, colonne, goutte, coupe)
       3 formes 5..8            4 formes 9..11, herisse    5..8 plans de contact (n.xyz, d), n nul = absent
       9 ressort.xyz, inertie   10 shape, length, density, softness     11 wave, tuft, gradient, pattern
       12 furType, furOther, marking, twoTone + 2·twoTexture             13 root.rgb, enduit
       14 mid.rgb, décalage de temps     15 tip.rgb, nombre de pelages mêlés     16 other.rgb, sélection
       17 enduitCouleur.rgb, teinteForce 18 teinte.rgb, (libre)
       19 brosse A n.xyz, appui A   20 brosse A d.xyz, appui B   21 brosse B n.xyz   22 brosse B d.xyz
       23 morph : évènement (−1 aucun), indice du participant, phase, type (0 fusion, 1 mitose)
       24..26 pelage mêlé 2 (root, mid, tip)   27..29 pelage mêlé 3   30 (libre)  31 (libre)
     Les évènements de morph sont des uniformes : uMorphC[12] (centre affiché.xyz, rayon affiché), uMorphK[2]
     (lissage), uMorphN[2] (nombre de participants) ; participant j de l'évènement e : indice e·6 + j.          */
  const GLSL = /* glsl */ `
uniform highp sampler2D uDonnees;
uniform float uTemps;
uniform vec4 uMorphC[12];
uniform vec2 uMorphK;
uniform vec2 uMorphN;
vec4 rfT(int row, int k){ return texelFetch(uDonnees, ivec2(k,row), 0); }
// état du corps courant (chargé par rfCharger)
vec3 cC; float cR; vec4 cQ; vec4 cF0, cF1, cF2; vec4 cP0, cP1, cP2, cP3; vec4 cRes; vec4 cPr; vec4 cMorph; float cHer;
void rfCharger(int row){
  vec4 a=rfT(row,0); cC=a.xyz; cR=a.w; cQ=rfT(row,1);
  cF0=rfT(row,2); cF1=rfT(row,3); cF2=rfT(row,4); cHer=cF2.w;
  cP0=rfT(row,5); cP1=rfT(row,6); cP2=rfT(row,7); cP3=rfT(row,8);
  cRes=rfT(row,9); cPr=rfT(row,10); cMorph=rfT(row,23);
}
vec3 rfRot(vec4 q, vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
vec3 rfRotInv(vec4 q, vec3 v){ return rfRot(vec4(-q.xyz,q.w),v); }
float rfGrain(vec3 n){
  return sin(n.x*4.2+n.z*3.1)*sin(n.y*4.7-n.z*3.4)*.024 + cos(n.x*6.2+n.y*3.1+n.z*4.8)*.010;
}
float rfBosse(vec3 n, vec3 d, float k){ return pow(max(dot(n,d),0.), k); }
// Forme locale (rayon 1 au repos) : n unité → point local. g : grain de surface.
vec3 rfForme(vec3 n, float g){
  vec3 p=n*(1.+g);
  float ga=cF0.x, co=cF0.y, go=cF0.z, cu=cF0.w;
  float ps=cF1.x, ar=cF1.y, et=cF1.z, ce=cF1.w;
  float va=cF2.x, to=cF2.y, bo=cF2.z;
  // bourgeon : un col au milieu, deux lobes (mitose de l'ancien module)
  if(bo>.001){ float lobes=1.-bo*.73*exp(-n.x*n.x*23.); p.yz*=lobes; p.x*=1.+bo*.32; }
  // galette (sieste, soleil) et colonne (guet, fierté)
  p.y*=1.-ga*.48+co*.62; p.xz*=1.+ga*.28-co*.16;
  p.y-=ga*.08*(1.-n.y*n.y);
  // goutte (course) : pointe vers l'arrière, avant plus rond et plus bas
  if(go>.001){ float queue=smoothstep(.1,-1.,n.x); p.x-=go*.55*queue*queue; p.yz*=1.-go*.32*queue; p.y-=go*.06; }
  // coupe : un creux sur le dessus pour porter des fruits, rebord relevé
  if(cu>.001){ float h=smoothstep(.35,1.,n.y); p.y-=cu*.95*h*h; p.y+=cu*.22*exp(-pow((n.y-.42)/.18,2.)); p.xz*=1.+cu*.16; p.y-=cu*.05; }
  // pseudopode : un doigt souple vers l'avant et un peu vers le haut (montrer, toucher, cueillir)
  if(ps>.001){ vec3 d=normalize(vec3(1.,.35,0.)); float b=rfBosse(n,d,7.); p+=d*ps*(.95*b)+n*ps*.06*b; p.yz*=1.-ps*.14*(1.-b); }
  // arche : le ventre se creuse, le dos s'allonge (enjamber, faire pont pour un petit)
  if(ar>.001){ p.x*=1.+ar*.32; float creux=exp(-n.x*n.x*5.)*smoothstep(.05,-.9,n.y); p.y+=ar*.72*creux; p.y+=ar*.12*(1.-n.x*n.x); }
  // étoile : cinq branches autour du corps et une vers le haut (joie, fête)
  if(et>.001){
    float th=atan(n.z,n.x);
    float bras=pow(max(cos(5.*th+1.57),0.),2.)*(1.-abs(n.y)*.55);
    float haut=pow(max(n.y,0.),6.);
    p*=1.+et*(.62*bras+.45*haut); p.y*=1.-et*.18;
  }
  // cœur (tendresse, amour) dans le plan avant-haut (x, y) : deux lobes en haut, une encoche, une pointe en bas
  if(ce>.001){
    float ph=atan(n.x,n.y);                 // 0 en haut, ±π en bas
    float a=abs(ph);
    float f=-.42*exp(-a*a/.035)+.30*exp(-pow(a-.72,2.)/.10)+.42*exp(-pow(a-3.1416,2.)/.10)-.10*exp(-pow(a-2.,2.)/.3);
    float plan=1.-n.z*n.z;
    p.xy*=1.+ce*f*plan; p.z*=1.-ce*.3; p.y+=ce*.08;
  }
  // vague (danse) : une onde qui court le long du corps
  if(va>.001){ p.y+=va*.16*sin(n.x*5.-uTemps*4.2)*(.5+.5*n.y); p.z+=va*.08*cos(n.x*4.-uTemps*4.2); }
  // ellipsoïde de base (boule ↔ haricot)
  float sh=cPr.x;
  p.x*=1.+sh*.20; p.y*=.94-sh*.09; p.z*=.96-sh*.055;
  // ressorts : écrasement à volume constant, puis penche (cisaillement du haut)
  float s=clamp(cRes.x,-.5,.6);
  p.y*=1.-s; p.xz*=inversesqrt(max(.3,1.-s));
  float haut=clamp(p.y*.5+.5,0.,1.);
  p.x+=cRes.y*haut*haut*.9; p.z+=cRes.z*haut*haut*.9;
  // tortillon : torsion autour de l'axe avant
  if(to>.001){ float a=to*2.2*p.x; p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz; }
  return p;
}
// Normale locale par différences finies sur la forme.
vec3 rfNormale(vec3 n){
  vec3 t=normalize(cross(n,abs(n.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 b=cross(n,t);
  vec3 s=normalize(n+t*.015), r=normalize(n+b*.015);
  vec3 d=rfForme(n,rfGrain(n));
  return normalize(cross(rfForme(s,rfGrain(s))-d,rfForme(r,rfGrain(r))-d));
}
// Plans de contact : aplatir ce qui dépasse, gonfler la bande voisine (le monde). Rend le facteur d'aplatissement.
float rfUnContact(vec4 pl, inout vec3 pw, inout vec3 nw){
  if(dot(pl.xyz,pl.xyz)<.25) return 0.;
  float dc=dot(pl.xyz,cC)+pl.w;            // distance du centre au plan
  if(dc<cR*.2) return 0.;                  // plan aberrant (centre derrière ou presque) : ne pas écraser le corps
  float pen=clamp(1.-dc/max(cR,1e-4),0.,1.);
  float s=dot(pl.xyz,pw)+pl.w;
  vec3 rad=pw-cC; vec3 tg=rad-pl.xyz*dot(rad,pl.xyz); float lt=length(tg);
  float bande=exp(-pow(s/(cR*.55),2.));
  if(lt>1e-5) pw+=tg/lt*cR*pen*.32*bande;
  float a=0.;
  if(s<0.){ pw-=pl.xyz*s; a=clamp(-s/(cR*.15),0.,1.); nw=normalize(mix(nw,-pl.xyz,a)); }
  return a;
}
float rfContacts(inout vec3 pw, inout vec3 nw){
  float a=rfUnContact(cP0,pw,nw); a=max(a,rfUnContact(cP1,pw,nw)); a=max(a,rfUnContact(cP2,pw,nw)); a=max(a,rfUnContact(cP3,pw,nw));
  return a;
}
// Champ de fusion / mitose : minimum lisse exponentiel des sphères affichées de l'évènement.
float rfChamp(int e, vec3 p, out float wSoi, int soi){
  float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int n=int(e==0?uMorphN.x:uMorphN.y);
  float s=0., ws=0.;
  for(int j=0;j<6;j++){ if(j>=n) break; vec4 m=uMorphC[e*6+j]; float d=length(p-m.xyz)-m.w; float w=exp(-d/k); s+=w; if(j==soi) ws=w; }
  wSoi=ws/max(s,1e-20);
  return -k*log(max(s,1e-20));
}
vec3 rfGradChamp(int e, vec3 p, int soi){
  float w; float h=.004; float f=rfChamp(e,p,w,soi);
  return vec3(rfChamp(e,p+vec3(h,0,0),w,soi)-f, rfChamp(e,p+vec3(0,h,0),w,soi)-f, rfChamp(e,p+vec3(0,0,h),w,soi)-f)/h;
}
// Projette un point du participant sur la surface de la masse commune : on part du centre affiché du participant
// dans la direction du point et on cherche le premier passage du champ par zéro (encadrement puis dichotomie).
// La surface est ainsi couverte sans repli ; rend le poids propre du participant.
float rfProjeter(inout vec3 pw, inout vec3 nw){
  if(cMorph.x<-.5) return 1.;
  int e=int(cMorph.x+.5), soi=int(cMorph.y+.5);
  vec4 me=uMorphC[e*6+soi];
  vec3 d=pw-me.xyz; float l=length(d); d=l>1e-6?d/l:nw;
  float w; float r=max(me.w,1e-3);
  float a=0., b=r*.5, fb=rfChamp(e,me.xyz+d*b,w,soi);
  for(int i=0;i<10;i++){ if(fb>0.) break; a=b; b+=r*.42; fb=rfChamp(e,me.xyz+d*b,w,soi); }
  for(int i=0;i<6;i++){ float m=.5*(a+b); float fm=rfChamp(e,me.xyz+d*m,w,soi); if(fm>0.) b=m; else a=m; }
  pw=me.xyz+d*.5*(a+b);
  rfChamp(e,pw,w,soi);
  nw=normalize(rfGradChamp(e,pw,soi));
  return w;
}
// Tourne v de la direction a vers la direction b (unitaires).
vec3 rfTournerVers(vec3 v, vec3 a, vec3 b){
  vec3 k=cross(a,b); float s=length(k), c=dot(a,b);
  if(s<1e-5) return c>0.?v:-v;
  k/=s; return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}
`;

  RF.corps = {
    FORMES, F, ECHELLE, GLSL,
    demiAxes, demiHauteur, rayon, rayonHorizontal, centre, amortir, morph, tailleFusion, melanger,
    toucheEllipsoide, icosphere,
    lacetVers: (dx, dz) => Math.atan2(-dz, dx),
    // Nombre de petits d'une mitose : un fusionné issu de N participants en donne N − 1.
    petitsDeMitose: (c) => Math.max(1, ((c && c.fusion && c.fusion.membres && c.fusion.membres.length) || 2) - 1),
  };
})();
