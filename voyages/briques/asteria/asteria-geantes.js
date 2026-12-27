/* Astéria — GEANTES : atmosphères qui coulent et anneaux (Jupiter, Saturne, Uranus, Neptune, et tout astre de la Fabrique).

   MODE D'EMPLOI (P5)
   VISER UN POINT DES ANNEAUX (scène du système) : près d'un astre à anneaux, double touche ou pincement SUR l'anneau ; la visée
   glisse vers ce point, on descend (pincer encore) jusqu'aux blocs de glace ; reculer (retour, ou pincer vers l'extérieur) ramène
   à l'astre. Le moteur donne l'étendue par m.portee() ; la scène fait le reste (pointAnneau, entrerAnneau, sortirAnneau).
   GEANTES.brancher(renderer)              une fois ; la cuisson se fait sur la carte graphique, par tranches
   const m = GEANTES.creer(recette)        → moteur au contrat de GLOBE (asteria-accroche.js) :
                                             preparer(), pret, dessiner(etat), cacher(), oublier(), hauteur(dir), objet
   GLOBE.offrir("mon-id", m)               il se montre de près tout seul
   const l = m.loin()                      → THREE.Object3D léger pour la vue lointaine (planète aplatie, air, anneaux) ;
                                             l.userData.maj(etat) à chaque image, l.userData.dispose() à la fin
   etat : celui de la scène (FORMAT.md §3). Seuls cam, centre, rayon, rotation, soleil (ou lumieres), t, dt, pxRayon, fondu servent.
   recette = {
     palette    : [[latitude°, "#clair", "#sombre"], ...]   du sud au nord ; le mouvement mélange clair et sombre
     vents      : [[latitude°, m/s], ...]                   vent d'est positif ; 100 m/s ≈ 0,5° par seconde à l'écran (accéléré)
     turbulence : 0..2     (défaut 1)  force des tourbillons qui plissent les bandes ; 0 = voile lisse
     echelle    : 0,5..3   (1)         finesse des tourbillons
     poles      : 0..2     (défaut 1)  turbulence en plus au-delà de 60°
     contraste  : 0..1,5   (défaut 1)  écart entre clair et sombre dans les volutes
     detail     : 0..1,5   (défaut 1)  volutes fines vues de près ; 0,3 pour une géante de glace
     detailPoles: 0..1     (1)         part de ces volutes au-delà de 60° (0,1 pour laisser voir un hexagone)
     relief     : 0..2     (défaut 1)  hauteur des nuages et ombres rasantes
     taches     : [{ lat, lon, rayon (degrés, demi-hauteur), allonge (largeur/hauteur, 1,6), sens (1 anticyclone, -1 cyclone),
                     force (1), couleur "#...", teinte 0..1, cirrus (vrai : nuage blanc effilé) }], 24 au plus ; ou un nombre : autant de taches tirées de la graine
     brume      : { couleur "#...", epaisseur 0..1 (0,15), hauteur (0,004 rayon) }
     anneaux    : null, ou [{ rayon, largeur (rayons de l'astre), tau, couleur "#..." , poussiere 0..1 }, ...], ou { rmin, rmax, graine }
     ombreAnneaux : false si les anneaux sont trop minces pour porter ombre
     aplatissement : 0..0,2 (0,06)
     temperature : K. Au-delà de 900 K l'astre luit de lui-même entre ses nuages (Jupiter chaud, naine brune)
     eclairs    : 0..1 (0,5), aurores : null ou { couleur, couleur2, lat (75), force }
     hexagone   : null ou { lat: 78, cotes: 6 }
     finesse    : 0..2     (0,5) bandes très fines tirées de la graine
     graine     : entier ; même graine = même astre
   }
   Modèles prêts à copier : GEANTES.MODELES ("gazeuse", "glace", "jupiter-chaud", "naine-brune", "mini-neptune"),
   par exemple GEANTES.creer({ ...GEANTES.MODELES.gazeuse, graine: 12 }).

   Coût d'un gros plan : planète 1 appel, 82 000 triangles, 5 à 8 lectures de texture par pixel (+1 si les anneaux portent ombre) ; air 1 appel, 0 lecture ;
   anneaux 1 appel, 1 ou 2 lectures. Mémoire : 30 Mo pour l'astre regardé, 45 en qualité haute (rendus par oublier), et 25 Mo communs.

   COMMENT ÇA COULE. (1) Une fonction de courant (vents zonaux, tourbillons, taches, et pour Jupiter les contours de sa vraie carte)
   donne une vitesse sans source ni puits. (2) Chaque point du ciel est remonté dans le temps, 96 pas, jusqu'à la couleur d'où il
   vient : les bandes se plissent sans jamais devenir floues. (3) À l'affichage, deux copies décalées le long du courant se relaient
   sans saut. (4) De près, une vraie turbulence calculée d'avance (équations de Navier et Stokes en deux dimensions, traceur passif)
   prend le relais à toutes les échelles, portée par le même courant. */
const GEANTES = (() => {
  "use strict";
  const T = THREE, PI = Math.PI, RAD = PI / 180;
  const D = () => (typeof GEANTES_DONNEES === "undefined" ? null : GEANTES_DONNEES);
  let rendu = null, qualite = "auto";
  const lin = (hex) => { const c = parseInt(hex.slice(1), 16); return [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => Math.pow(v / 255, 2.2)); };
  const alea = (g) => { let a = (g * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const entre = (table, x, k = 1) => {
    if (x <= table[0][0]) return table[0][k];
    for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const a = table[i - 1], b = table[i], f = (x - a[0]) / (b[0] - a[0]); return a[k] + (b[k] - a[k]) * f; }
    return table[table.length - 1][k];
  };
  const dirDe = (lat, lon) => new T.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));

  /* ───────────── tâches de fond : une passe à la fois, jamais plus de quelques millisecondes par image ───────────── */
  const file = [];
  let enCours = false;
  function pousser(tache) { file.push(tache); if (!enCours) { enCours = true; requestAnimationFrame(tourner); } }
  /* La carte graphique travaille en différé : le temps passé ici ne dit rien du sien. On pose donc une borne (fenceSync) après chaque
     lot, on n'envoie le suivant que lorsqu'elle est franchie, et le lot grossit ou maigrit selon le temps qu'elle a demandé. */
  let borne = null, lot = 2, attente = 0, depart = 0;
  function tourner() {
    const gl = rendu && rendu.getContext();
    if (borne) {
      const e = gl.clientWaitSync(borne, 0, 0);
      if (e === gl.TIMEOUT_EXPIRED && attente < 600) { attente++; requestAnimationFrame(tourner); return; }
      gl.deleteSync(borne); borne = null;
      const d = performance.now() - depart; lot = d > 48 ? Math.max(2, lot * 0.6) : d < 36 ? Math.min(8, lot + 0.2) : lot; attente = 0;
    }
    const fin = performance.now() + (GEANTES.tranche ?? 5);
    for (let n = 0; file.length && n < (API.forcer || Math.floor(lot)) && (API.forcer || performance.now() < fin); n++) {
      const t = file[0];
      let reste = false;
      try { reste = !t.mort && t.pas(); } catch (e) { console.error("GEANTES", e); }
      if (!reste) file.shift();
    }
    if (gl && gl.fenceSync) { borne = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); depart = performance.now(); }
    if (file.length) requestAnimationFrame(tourner); else enCours = false;
  }
  const decoder = async (b64, type) => {
    const s = atob(b64), n = s.length, o = new Uint8Array(n);
    for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i);
    return createImageBitmap(new Blob([o], { type }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  };

  /* ───────────── nuanceurs de cuisson ───────────── */
  const VPLEIN = `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
  const COMMUN = `precision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;
  #define PI 3.14159265
  vec3 face(int f,vec2 st){vec2 q=st*2.-1.;
    if(f==0)return vec3(1.,-q.y,-q.x);if(f==1)return vec3(-1.,-q.y,q.x);if(f==2)return vec3(q.x,1.,q.y);
    if(f==3)return vec3(q.x,-1.,-q.y);if(f==4)return vec3(q.x,-q.y,1.);return vec3(-q.x,-q.y,-1.);}
  uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
  vec3 h3(ivec3 p){return vec3(pcg(uvec3(p+ivec3(4096)))&0xffffu)/32767.5-1.;}
  float bruit(vec3 p){ivec3 i=ivec3(floor(p));vec3 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
    #define G(a,b,c) dot(h3(i+ivec3(a,b,c)),f-vec3(a,b,c))
    return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}
  uniform vec3 uGraine;uniform sampler2D uZonal;uniform vec4 uHexa;
  float latH(vec3 p){float l=asin(clamp(p.y,-1.,1.));
    if(uHexa.y>0.){float a=atan(-p.z,p.x),s=PI/uHexa.y,m=mod(a,2.*s)-s,c=PI*.5-uHexa.x,r=PI*.5-l;
      float rh=mix(1.,cos(s)/cos(m),.8)*1.06;l=PI*.5-r/mix(1.,rh,exp(-pow((r-c)/(c*.45),2.)));}
    return l;}
  vec4 zone(float l){return texture(uZonal,vec2(.5,l/PI+.5));}
  uniform int uNb;uniform vec4 uTa[24],uTb[24],uTc[24];
  vec2 dansTache(int i,vec3 p){vec3 c=uTa[i].xyz,e=normalize(vec3(c.z,0.,-c.x)),n=cross(c,e),d=p-c;
    if(dot(p,c)<.3)return vec2(9.);return vec2(dot(d,e)/(uTa[i].w*uTb[i].y),dot(d,n)/uTa[i].w);}`;
  const FVITESSE = `${COMMUN}
  in vec2 vUv;out vec4 sortie;uniform int uFace;uniform float uTurb,uPoles,uReel,uEch;uniform sampler2D uCarte;
  vec2 uvDe(vec3 p){return vec2(atan(-p.z,p.x)/(2.*PI)+.5,.5-asin(clamp(p.y,-1.,1.))/PI);}
  float lum(vec2 u,float l){return dot(textureLod(uCarte,u,l).rgb,vec3(.3,.5,.2));}
  float psi(vec3 p){
    float l=latH(p);vec4 z=zone(l);float a=z.g*uTurb,s=0.,calme=1.;
    a*=1.+uPoles*smoothstep(.95,1.25,abs(l));
    vec3 pe=p*uEch;s=bruit(pe*vec3(5.,8.,5.)+uGraine)*1.1+bruit(pe*vec3(11.,17.,11.)+uGraine.yzx)*.55+bruit(pe*vec3(24.,34.,24.)+uGraine.zxy)*.24+bruit(pe*vec3(51.,66.,51.)+uGraine.xzy)*.10*max(0.,1.-.7*max(0.,uEch-1.));
    s*=a*.0016/uEch;
    if(uReel>0.){vec2 u=uvDe(p);float c=lum(u,2.6)+lum(u+vec2(.0015,.001),2.6)-lum(u,6.)-lum(u+vec2(.004,.003),6.);
      s=mix(s,c*.0006*clamp(p.y*5.,-1.,1.),(1.-smoothstep(1.12,1.3,abs(l)))*.8);}
    float zo=z.r;
    for(int i=0;i<uNb;i++){vec2 q=dansTache(i,p);float r=dot(q,q);if(r<9.){float m=exp(-r*r*.35);calme*=1.-.85*m;
      s-=0.;zo+=0.;s=s*(1.-.85*m)+uTb[i].x*sign(uTa[i].y)*uTb[i].z*uTa[i].w*.0085*exp(-r*.62);}}
    return s+zo;}
  void main(){vec3 p=normalize(face(uFace,vUv));float e=.0035;
    vec3 E=normalize(vec3(p.z,0.,-p.x)+vec3(1e-6,0.,0.)),N=cross(p,E);
    float gx=(psi(normalize(p+E*e))-psi(normalize(p-E*e)))/(2.*e),gy=(psi(normalize(p+N*e))-psi(normalize(p-N*e)))/(2.*e);
    vec3 v=cross(p,E*gx+N*gy);
    float l=asin(p.y),w=zone(l).b+bruit(p*7.+uGraine)*.5;
    sortie=vec4(v,smoothstep(.40,.60,w));}`;
  // remonte le courant ; uQ : position d'origine déjà atteinte
  const FREMONTE = `${COMMUN}
  in vec2 vUv;out vec4 sortie;uniform int uFace;uniform vec3 uTuile;uniform sampler2D uQ;uniform samplerCube uV;uniform float uPas,uDebut;
  void main(){vec3 p;if(uDebut>.5)p=normalize(face(uFace,uTuile.xy+vUv*uTuile.z));else p=texelFetch(uQ,ivec2(gl_FragCoord.xy),0).xyz;
    for(int i=0;i<PAS;i++){vec3 k=textureLod(uV,p,0.).xyz;vec3 m=p-k*uPas*.5;p=normalize(p-textureLod(uV,m,0.).xyz*uPas);}
    sortie=vec4(p,1.);}`.replace("PAS;", "16;");
  const FCOULEUR = `${COMMUN}
  in vec2 vUv;out vec4 sortie;uniform int uFace;uniform ivec2 uOrigine;uniform sampler2D uQ,uPal,uCarte;uniform float uContraste,uReel,uDetailCuit;
  float mb(vec3 p){return bruit(p)+.5*bruit(p*2.03+7.1);}
  vec4 cub(float v){vec4 n=vec4(1.,2.,3.,4.)-v,s=n*n*n;float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x;return vec4(x,y,z,6.-x-y-z)/6.;}
  vec3 lisse(vec2 u){vec2 t=vec2(textureSize(uCarte,0)),q=u*t-.5,f=fract(q);q-=f;vec4 x=cub(f.x),y=cub(f.y),c=q.xxyy+vec2(-.5,1.5).xyxy,s=vec4(x.xz+x.yw,y.xz+y.yw),o=(c+vec4(x.yw,y.yw)/s)/t.xxyy;
    float sx=s.x/(s.x+s.y),sy=s.z/(s.z+s.w);
    return mix(mix(textureLod(uCarte,o.yw,0.).rgb,textureLod(uCarte,o.xw,0.).rgb,sx),mix(textureLod(uCarte,o.yz,0.).rgb,textureLod(uCarte,o.xz,0.).rgb,sx),sy);}
  void main(){
    vec3 p=normalize(face(uFace,vUv)),q=normalize(texelFetch(uQ,ivec2(gl_FragCoord.xy)-uOrigine,0).xyz);
    float l0=latH(q),lp=latH(p);
    // là où le mélange est plus fin qu'un point de la carte, on rend sa moyenne : jamais de poivre et sel
    ivec2 iq=ivec2(gl_FragCoord.xy)-uOrigine,im=textureSize(uQ,0)-1;
    #define Q(a,b) texelFetch(uQ,clamp(iq+ivec2(a,b),ivec2(0),im),0).xyz
    float ex=(iq.x==0||iq.x==im.x)?1.:.5,ey=(iq.y==0||iq.y==im.y)?1.:.5,et=length(vec2(length(Q(1,0)-Q(-1,0))*ex,length(Q(0,1)-Q(0,-1))*ey));
    #define MF(v,k) (bruit(v)*exp(-pow(et*k,2.)*5.)+.5*bruit((v)*2.03+7.1)*exp(-pow(et*k*2.03,2.)*5.))
    // quatre prises par point, réparties le long du mélange
    vec3 gx=(Q(1,0)-Q(-1,0))*ex*.25,gy=(Q(0,1)-Q(0,-1))*ey*.25;float n1=0.,n2=0.,n3=0.;bool net=et<.0045;if(!net)et*=.62;int nj=net?1:4;if(net){gx=gy=vec3(0.);}
    for(int j=0;j<nj;j++){vec3 z=q+gx*(j==0||j==3?1.:-1.)*(j<2?1.:.4)+gy*(j<2?1.:-1.)*(j==0||j==3?.4:1.);
      n1+=MF(z*vec3(3.,15.,3.)+uGraine.zyx,13.);n2+=MF(z*vec3(17.,31.,17.)+uGraine,28.);n3+=MF(z*vec3(60.,88.,60.)+uGraine.yxz,80.);}
    n1/=float(nj);n2/=float(nj);n3/=float(nj);
    float tr=clamp(.5+(n1*.75+n2*.62+n3*.40)*uContraste*1.25,0.,1.);
    float y=(l0+.03*n1*uContraste+.012*n2)/PI+.5;
    vec3 a=texture(uPal,vec2(.25,y)).rgb,b=texture(uPal,vec2(.75,y)).rgb,c=mix(b,a,tr);
    float h=.35+.3*clamp(.5+(n1*.75+n2*.62+n3*.08)*uContraste*1.25,0.,1.)+.25*dot(c,vec3(.33));
    if(uReel>0.){
      vec2 u=vec2(atan(-p.z,p.x)/(2.*PI)+.5,.5-asin(p.y)/PI);
      vec3 r=lisse(u);r=r*r*(.35*r+.65);
      float pol=smoothstep(1.10,1.32,abs(lp));
      vec3 vr=r*(1.+(tr-.5)*uDetailCuit);
      vec3 pr=r*mix(vec3(.38,.52,.76),vec3(1.75,1.60,1.36),smoothstep(.14,.86,tr));
      c=mix(vr,pr,pol);
      float lu=dot(r,vec3(.3,.5,.2)),lf=dot(textureLod(uCarte,u,4.5).rgb,vec3(.3,.5,.2));
      h=clamp(.12+.55*sqrt(lu)+.35*(sqrt(lu)-lf)+.12*(tr-.5)*(1.-pol*.5),0.,1.);
    }
    vec3 c0=c,cs=vec3(0.);float h0=h,hs=0.;
    for(int j=0;j<nj;j++){c=c0;h=h0;vec3 z=q+(net?vec3(0.):gx*(j==0||j==3?1.6:-1.6)*(j<2?1.:.4)+gy*(j<2?1.6:-1.6)*(j==0||j==3?.4:1.));
    for(int i=0;i<uNb;i++){vec2 d=dansTache(i,uTb[i].w>.5?normalize(mix(p,z,.22)):z);float r=length(d);if(r<2.2){   // un nuage effilé s'étire, il ne se cisaille pas
      vec4 t=uTc[i];float m;
      if(uTb[i].w>.5){vec3 k=vec3(d.x*uTb[i].y*.55+n2*.15,d.y*2.6+d.x*.5+n2*.2,float(i)*7.);float ek=(.22*et+.002)*2.6/uTa[i].w;
        m=exp(-r*r*1.6)*smoothstep(.12,.85,.5+.9*mb(k)*exp(-ek*ek*4.)+.4*mb(k*vec3(3.,4.,1.))*exp(-ek*ek*60.));c=mix(c,t.rgb,m*t.a);h=mix(h,.85,m*t.a);continue;}
      m=1.-smoothstep(.72,1.0,r+n3*.12+n2*.10);
      c=mix(c,t.rgb*(.86+.34*n2+.22*n3+.12*r),m*t.a);
      float col=exp(-pow((r-1.12)/.16,2.))*t.a;c=mix(c,mix(c*1.22+.03,c*.62,step(uTb[i].z,0.)),col*.7);
      h=mix(h,.5+.32*uTb[i].z*(1.-.5*r*r),m*max(t.a,.35));}}
    cs+=c;hs+=h;}
    c=cs/float(nj);h=hs/float(nj);
    sortie=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),clamp(h,0.,1.));}`;
  // tuile de turbulence : R traceur, G hauteur, BA pentes. Trois tailles emboîtées : grands remous, remous, filaments enroulés autour
  // des grands ; par plages seulement, pour laisser du calme.
  const FTUILE = `precision highp float;in vec2 vUv;out vec4 sortie;uniform sampler2D uC,uP;
  vec2 tour(vec2 u,float k){float e=1./256.;return vec2(-(texture(uP,u*k+vec2(0.,e)).r-texture(uP,u*k-vec2(0.,e)).r),texture(uP,u*k+vec2(e,0.)).r-texture(uP,u*k-vec2(e,0.)).r)/(2.*e);}
  vec2 val(vec2 u){
    vec2 w1=tour(u,1.);float a=textureLod(uC,u,1.).r,agit=smoothstep(.38,.66,textureLod(uP,u.yx+.31,0.).r*.6+textureLod(uC,u+.5,4.5).r*.4);
    vec2 u2=u*2.+w1*.020+.21;float b=textureLod(uC,u2,0.).r;vec2 w2=tour(u2,1.);
    float c=textureLod(uC,u*5.+w1*.05+w2*.028+.47,0.).r;
    float t=.5+(a-.5)*.95+(b-.5)*.50*mix(.25,1.,agit)+(c-.5)*.24*mix(.10,1.,agit)*smoothstep(.2,.7,b);
    float h=.5+(texture(uP,u).r-.5)*.55+(a-.5)*.30+(texture(uP,u2).r-.5)*.22+(b-.5)*.20*agit+(c-.5)*.03*agit;
    return clamp(vec2(t,h),0.,1.);}
  void main(){sortie=vec4(val(vUv),0.,1.);}`;
  const FPENTE = `precision highp float;in vec2 vUv;out vec4 sortie;uniform sampler2D uT;
  void main(){float e=4./float(COTE);
    vec2 g=vec2(texture(uT,vUv+vec2(e,0.)).g-texture(uT,vUv-vec2(e,0.)).g,texture(uT,vUv+vec2(0.,e)).g-texture(uT,vUv-vec2(0.,e)).g)/(2.*e);
    sortie=vec4(texture(uT,vUv).rg,clamp(g/30.+.5,0.,1.));}`;

  const FCOLLE = `precision highp float;in vec2 vUv;out vec4 sortie;uniform sampler2D uC,uH;void main(){sortie=vec4(texture(uC,vUv).rgb,texture(uH,vUv).r);}`;
  const passe = (() => {
    let scene, cam, tri;
    return (mat, cible, face = 0) => {
      if (!scene) { scene = new T.Scene(); cam = new T.Camera(); tri = new T.Mesh(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); tri.frustumCulled = false; scene.add(tri); }
      tri.material = mat;
      const r = rendu, av = r.getRenderTarget(), avf = r.getActiveCubeFace(), ac = r.autoClear;
      r.autoClear = false; r.setRenderTarget(cible, face); r.render(scene, cam); r.setRenderTarget(av, avf); r.autoClear = ac;
    };
  })();
  const materiau = (frag, uniforms) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VPLEIN, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });

  /* les programmes se compilent à côté, avant de servir. Le moteur dessine toujours dans une cible : sans en désigner une ici,
     three préparait la variante « à l'écran », et la bonne se compilait d'un bloc au premier dessin (1,7 s sur la tablette) */
  let cibleEssai = null;
  const commeAuDessin = (sc, cam) => {
    cibleEssai ||= new T.WebGLRenderTarget(4, 4);
    const av = rendu.getRenderTarget(), face = rendu.getActiveCubeFace();
    rendu.setRenderTarget(cibleEssai);
    try { return rendu.compileAsync(sc, cam); } finally { rendu.setRenderTarget(av, face); }
  };
  const compiler = async (...mats) => {
    if (!rendu.compileAsync) return;
    const sc = new T.Scene(), g = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3));
    for (const m of mats) sc.add(new T.Mesh(g, m));
    await Promise.race([commeAuDessin(sc, new T.Camera()), new Promise((f) => setTimeout(f, 5000))]); g.dispose();
  };

  /* ───────────── ressources communes : les deux tuiles de turbulence ───────────── */
  const COTE = 1536;
  const commun = { etat: 0, iso: null, jet: null, attente: null };
  function preparerCommun() {
    if (commun.attente) return commun.attente;
    return (commun.attente = (async () => {
      for (let n = 0; !D(); n++) {   // le fichier de données arrive après l'ouverture
        if (n === 0 && typeof chargerDonnees === "function") { try { await chargerDonnees("asteria-geantes-donnees.js"); continue; } catch {} }
        await new Promise((f) => setTimeout(f, 200));
      }
      for (const nom of ["iso", "jet"]) {
        const [c, p] = await Promise.all([decoder(D()[nom], "image/webp"), decoder(D()[nom + "Psi"], "image/webp")]);
        const tx = (b) => { const t = new T.Texture(b); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.flipY = false; t.needsUpdate = true; return t; };
        const tc = tx(c), tp = tx(p), rep = { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false }, bande = COTE / 24;
        let k = 0, demi, rt; const m1 = materiau(FTUILE, { uC: { value: tc }, uP: { value: tp } }), m2 = materiau(FPENTE.replace("COTE", COTE.toFixed(1)), { uT: { value: null } });
        await compiler(m1, m2);
        await new Promise((fini) => pousser({ pas() {
          if (!k) { demi = new T.WebGLRenderTarget(COTE, COTE, { ...rep, type: T.HalfFloatType }); m2.uniforms.uT.value = demi.texture;
            rt = new T.WebGLRenderTarget(COTE, COTE, { ...rep, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, anisotropy: 2 }); demi.scissorTest = rt.scissorTest = true; }
          for (let j = 0; j < 2; j++, k++) {
            const v = k < 24 ? demi : rt; v.scissor.set(0, (k % 24) * bande, COTE, bande); if (k === 47) rt.texture.generateMipmaps = true;
            passe(k < 24 ? m1 : m2, v);
          }
          if (k < 48) return true;
          commun[nom] = rt; tc.dispose(); tp.dispose(); m1.dispose(); m2.dispose(); demi.dispose(); fini(); return false;
        } }));
      }
      commun.etat = 1;
    })());
  }

  /* ───────────── nuanceur d'affichage ───────────── */
  const VERT = `
  uniform vec3 uCam,uAx;uniform float uAl,uK,uRelief;uniform samplerCube uM;
  out vec3 vS;out vec3 vP;
  void main(){
    float r=position.x,al=uK>.01?uAl*(exp(uK*r)-1.)/(exp(uK)-1.):uAl*r;
    vec3 c=normalize(uCam),a=normalize(cross(abs(c.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),c)),b=cross(c,a);
    vec3 s=c*cos(al)+(a*position.y+b*position.z)*sin(al);float h=0.;
    #ifndef LOIN
    if(uRelief>0.)h=(textureLod(uM,s,2.).a-.5)*uRelief;
    #endif
    vS=s;vP=s*uAx*(1.+h);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`;
  const LUMIERE = `
  uniform vec3 uL,uL2,uC1,uC2,uBrume;uniform float uTau;
  float jour(float m){return smoothstep(-.10,.30,m)*(.25+.75*clamp(m*1.15+.1,0.,1.));}
  vec3 airEclaire(vec3 n){float m=dot(n,uL);
    vec3 c=uBrume*jour(m)*uC1+uBrume*vec3(1.25,.62,.36)*exp(-pow((m-.02)/.08,2.))*.07*uC1;
    return c+uBrume*jour(dot(n,uL2))*uC2;}
  // le liseré de l'air quand le Soleil est derrière
  vec3 lisere(vec3 n,vec3 d){float k=max(0.,dot(d,uL));return mix(uBrume,vec3(1.,.72,.45),.5)*uC1*(pow(k,7.)*.5+pow(k,40.)*2.6)*exp(-pow(dot(n,uL)/.30,2.));}
  vec3 tirer(vec3 c){c=c*1.16/(1.+.24*c);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
  const OMBRE_ANNEAU = `
  uniform sampler2D uAnneau;uniform vec3 uRing;   // rmin, 1/(rmax-rmin), présence
  float voileAnneau(vec3 P,float pas){
    float y=uL.y;if(uRing.z<.5||abs(y)<1e-3)return 1.;
    float t=-P.y/y;vec3 h=P+uL*t;float r=length(h.xz),u=(r-uRing.x)*uRing.y;
    if(t<=0.||u<=0.||u>=1.)return 1.;
    float tau=-log(max(textureLod(uAnneau,vec2(u,.75),clamp(log2(pas*uRing.y*4096.)+.6,0.,6.)).r,.012));
    return exp(-tau/max(abs(y),.06));}`;
  const FRAG = `precision highp float;precision highp int;precision highp samplerCube;precision highp sampler2D;
  in vec3 vS;in vec3 vP;out vec4 sortie;
  uniform vec3 uCam,uAx,uOeil,uNuA,uNuB,uBraise;uniform float uFondu,uDetail,uRel,uBr,uClairAnneau,uPix,uDetPol;
  ${LUMIERE}${OMBRE_ANNEAU}
  #ifdef LOIN
  uniform sampler2D uCarte;
  #else
  uniform samplerCube uM,uV;uniform sampler2D uIso,uJet;uniform vec4 uPh;   // a1,a2,w1,w2
  uniform vec4 uEcl[3];
  vec4 tuile(sampler2D t,vec2 u,vec2 dx,vec2 dy){return textureGrad(t,u,dx,dy);}
  // volutes à l'échelle K (tuiles par tour) : traceur, hauteur, pentes ; deux copies se relaient. Dans les courants, elles s'étirent.
  const vec2 ET=vec2(.5,1.);
  vec4 volutes(vec2 c,vec2 dx,vec2 dy,float K,vec2 v,float jet,vec2 sup){
    float k=K/6.2831853,f=pow(8./K,.72);vec2 b=c*k+vec2(0.,K*.137);dx*=k;dy*=k;vec2 d=v*k*f+sup;vec4 r=vec4(0.);
    if(jet<.995)r+=(1.-jet)*(uPh.z*tuile(uIso,b-d*uPh.x,dx,dy)+uPh.w*tuile(uIso,b-d*uPh.y+vec2(.37,.61),dx,dy));
    if(jet>.005){vec4 q=uPh.z*tuile(uJet,(b-d*uPh.x)*ET,dx*ET,dy*ET)+uPh.w*tuile(uJet,(b-d*uPh.y)*ET+vec2(.37,.61),dx*ET,dy*ET);q.b=.5+(q.b-.5)*.5;r+=jet*q;}
    return r;}
  // dans la grande tache : les filaments s'enroulent en spirale et tournent avec elle, sans fin
  uniform vec4 uSpot,uSpot2;   // direction, rayon ; allongement, tours par seconde, sens
  vec4 spirale(vec2 d,float r,vec2 ddx,vec2 ddy,float K){
    float N=max(1.,floor(K*uSpot.w*.36)),M=K*uSpot.w/6.2831853*1.0,a=atan(d.y,d.x)/6.2831853,r2=max(r*r,1e-4);
    float sp=1.7*uSpot2.z;vec2 u=vec2((a-uSpot2.y)*N-sp*r*N*.35,r*M+a*floor(M*.5+1.)*0.);
    vec2 gx=vec2((d.x*ddx.y-d.y*ddx.x)/r2/6.2831853,dot(d,ddx)/r),gy=vec2((d.x*ddy.y-d.y*ddy.x)/r2/6.2831853,dot(d,ddy)/r);
    vec4 q=tuile(uJet,u+K*.071,vec2(gx.x*N-sp*gx.y*N*.35,gx.y*M),vec2(gy.x*N-sp*gy.y*N*.35,gy.y*M));
    vec2 p=q.ba-.5,er=d/r;p=(er*p.y+vec2(-er.y,er.x)*p.x*.4)*.6;return vec4(mix(vec2(.5),q.rg,.72),p+.5);}
  #endif
  void main(){
    vec3 s=normalize(vS),n=normalize(s/uAx),V=normalize(uOeil-vP);
    vec3 E=normalize(vec3(s.z,0.,-s.x)+vec3(1e-7,0.,0.)),N=cross(s,E);
    vec3 dx=dFdx(vS),dy=dFdy(vS);float cl=max(sqrt(max(0.,1.-s.y*s.y)),1e-4),pas=length(uOeil-vP)*uPix;
    float m0=dot(n,uL),mu=clamp(dot(n,V),0.,1.);
    vec3 col;float pente=0.,h=.5;
    vec3 Lt=uL-n*m0;
    #ifdef LOIN
      vec2 u=vec2(atan(-s.z,s.x)/6.2831853+.5,.5-asin(clamp(s.y,-1.,1.))/3.14159265);
      col=textureGrad(uCarte,u,vec2(dot(dx,E)/cl/6.2831853,-dot(dx,N)/3.14159265),vec2(dot(dy,E)/cl/6.2831853,-dot(dy,N)/3.14159265)).rgb;
      col=pow(col,vec3(2.2));
    #else
      vec4 v=textureLod(uV,s,3.);   // courant lissé : l'étirement ne replie jamais la carte
      float l4=log2(max(6.2831853/(1536.*max(pas/mix(cl,.5+.5*abs(s.y),smoothstep(.80,.88,abs(s.y))),1e-7)*.80),1e-3))*.5;   // échelle ×4 : une volute par pixel environ
      float pol=smoothstep(.835,.86,abs(s.y)),pres=mix(smoothstep(.45,1.55,l4),smoothstep(.2,1.1,l4),smoothstep(.80,.93,abs(s.y)));
      float gl=smoothstep(2.5,1.9,l4);vec3 s1=s-v.xyz*uPh.x*gl,s2=s-v.xyz*uPh.y*gl;   // de près, la carte s'arrête et les volutes prennent le relais
      float lb=-.35+1.3*smoothstep(1.2,2.6,l4);vec3 g1=dx,g2=dy;vec4 a=texture(uM,s1,lb),b=a;if(gl>0.)b=textureGrad(uM,s2,g1*exp2(lb),g2*exp2(lb));vec4 m=a*uPh.z+b*uPh.w;h=m.a;
      col=pow(m.rgb,vec3(2.2));
      float dl=max(.0045,pas*2.);
      bool un=uPh.z>uPh.w;
      if(l4<3.2)pente=(textureLod(uM,(un?s1:s2)+Lt*dl,log2(max(1.,dl*600.))).a-(un?a.a:b.a))*uRel*(.0042/dl)*2.1*smoothstep(3.2,2.4,l4);
      // le calme et l'agité alternent : les volutes ne couvrent pas tout du même pas
      float ag=sin(s.x*9.3+3.*s.y)*sin(s.z*8.1-2.*s.x)+sin(s.y*27.+4.*s.x)*.6+sin(dot(s,vec3(21.,-13.,17.)))*sin(dot(s,vec3(-15.,8.,23.)))*.8;
      pres*=clamp(.62+.40*ag+.9*(.5-dot(m.rgb,vec3(.33)))+1.3*(h-.5),.34,1.25);
      vec2 sd=vec2(9.),sx=vec2(0.),sy=vec2(0.);float sr=9.;
      if(uSpot.w>0.){vec3 e=normalize(vec3(uSpot.z,0.,-uSpot.x)),o=cross(uSpot.xyz,e);vec2 z=1./vec2(uSpot.w*uSpot2.x,uSpot.w);
        if(dot(s,uSpot.xyz)>.8){sd=vec2(dot(s-uSpot.xyz,e),dot(s-uSpot.xyz,o))*z;sr=length(sd);sx=vec2(dot(dx,e),dot(dx,o))*z;sy=vec2(dot(dy,e),dot(dy,o))*z;}}
      pres*=mix(1.,uDetPol,smoothstep(.84,.94,abs(s.y)));
      float dedans=1.-smoothstep(.95,1.22,sr);
      pres=mix(pres,max(pres,.75*smoothstep(.7,1.6,l4))*smoothstep(.04,.22,sr),dedans);
      if(uDetail>.01&&pres>0.){
        // carte conforme : Mercator jusqu'à 58°, stéréographique polaire au-delà
        float jet=v.w*(1.-pol);vec2 ve=vec2(dot(v.xyz,E),dot(v.xyz,N))/cl;
        float n0=max(1.,floor(l4)),f=clamp(l4-n0,0.,1.);f=smoothstep(.30,.70,f);
        float K0=pow(4.,min(n0,7.))*2.,K1=K0*4.;
        vec4 A=vec4(0.);float creux=0.;
        if(dedans>0.){vec4 q=spirale(sd,max(sr,1e-3),sx,sy,K0),q1=q;if(f>0.)q1=spirale(sd,max(sr,1e-3),sx,sy,K1);A=mix(q,q1,f)*dedans;}
        if(pol<1.&&dedans<1.){vec2 c=vec2(atan(-s.z,s.x),atanh(clamp(s.y,-.999,.999))),gx=vec2(dot(dx,E),dot(dx,N))/cl,gy=vec2(dot(dy,E),dot(dy,N))/cl;
          vec4 q=vec4(.5);if(f<1.)q=volutes(c,gx,gy,K0,ve,jet,vec2(0.));
          vec4 q1=q;if(f>0.)q1=volutes(c,gx,gy,K1,ve,jet,f<1.?vec2(-(q.a-.5),q.b-.5)*.02:vec2(0.));
          q=mix(q,q1,f);A+=(1.-pol)*(1.-dedans)*q;
          // ombre portée : un sommet entre ce point et le Soleil
          float kd=(f<.5?K0:K1)/6.2831853;vec2 ls=vec2(dot(Lt,E),dot(Lt,N))/max(length(Lt),.05)*.016;bool u1=uPh.z>uPh.w;vec2 b0=c*kd+vec2(0.,(f<.5?K0:K1)*.137)-ve*kd*pow(8./(f<.5?K0:K1),.72)*(u1?uPh.x:uPh.y);
          vec2 et=jet>.5?ET:vec2(1.);float hs=jet>.5?textureLod(uJet,(b0+ls)*et+(u1?vec2(0.):vec2(.37,.61)),2.5).g:textureLod(uIso,b0+ls+(u1?vec2(0.):vec2(.37,.61)),2.5).g;
          creux=smoothstep(.0,.16,hs-q.g)*(1.-dedans)*smoothstep(.95,.35,m0);}
        if(pol>0.){float sg=sign(s.y),d=1.+abs(s.y);vec2 c=vec2(s.x,-s.z*sg)/d*2.;
          vec2 gx=(vec2(dx.x,-dx.z*sg)-c*.5*dx.y*sg)/d*2.,gy=(vec2(dy.x,-dy.z*sg)-c*.5*dy.y*sg)/d*2.,w=vec2(v.x,-v.z*sg)/d*2.;
          vec4 q=vec4(.5);if(f<1.)q=volutes(c,gx,gy,K0,w,0.,vec2(0.));
          vec4 q1=q;if(f>0.)q1=volutes(c,gx,gy,K1,w,0.,vec2(0.));
          q=mix(q,q1,f);A+=pol*q;
          vec2 g=q.ba-.5;vec3 dir=vec3(g.x,0.,-g.y*sg);pente+=dot(dir,Lt)*pres*pol*uRel*uDetail*.42;}
        pente+=((A.b-.5)*dot(Lt,E)+(A.a-.5)*dot(Lt,N))*(1.-pol)*pres*uRel*uDetail*.52;
        float t=(A.r-.5)*pres*uDetail*(1.+.45*pres);
        float lc=dot(col,vec3(.4,.45,.15)),gr=smoothstep(.45,.85,(col.r-col.b)/max(col.r,.05));
        col=t>0.?mix(col,mix(col,vec3(lc),.45*(1.-gr))*uNuA*1.08,min(1.3,t*2.6)):col*mix(vec3(1.),uNuB,min(1.3,-t*2.6));
        // bouffées claires qui percent le voile
        col=mix(col,vec3(dot(col,vec3(.4,.45,.15)))*1.45+.03,smoothstep(.74,.96,A.r)*.42*(1.-gr)*min(1.,pres*uDetail));
        // sommets clairs, creux sombres
        col*=mix(1.,.70+.62*A.g,min(1.,pres*uDetail));col*=1.-.42*creux*min(1.,pres*uRel*uDetail);
        h+=(A.g-.5)*.35*pres*uDetail;
      }
    #endif
    // lumière rasante : la pente vers le Soleil éclaire ou éteint ; les creux gardent un peu d'ombre près du terminateur
    pente/=1.+1.1*abs(pente);
    float mm=m0-pente*(.62+.08*m0),dj=smoothstep(-.09,.16,m0);
    mm=max(mm,m0*.22);float lum=pow(clamp(mm+.03*dj,0.,1.),.95)*pow(max(mu,.05),.24)*dj;
    float voile=voileAnneau(vP,length(dx)+length(dy));
    vec3 c=col*uC1*(lum*1.16*voile);
    c+=col*vec3(1.2,.55,.3)*uC1*exp(-pow((m0-.03)/.07,2.))*.028*voile;
    // nuit : jamais tout à fait noire ; les anneaux de Saturne l'éclairent
    c+=col*uC1*(1.-dj)*(.0014+uClairAnneau*(.35+.65*abs(s.y))*(1.-abs(s.y)*.6));
    float m2=dot(n,uL2);c+=col*uC2*max(0.,m2);
    c*=mix(1.,.80+.40*h,.6);
    // braise des astres chauds : la chaleur monte entre les nuages
    c+=uBraise*uBr*(.18+1.5*pow(clamp(1.-h,0.,1.),2.2))*(.15+.85*mu*mu)*(1.-.62*smoothstep(-.25,.65,m0))*(.45+1.1*(1.-smoothstep(.08,.45,dot(col,vec3(.4,.45,.15)))));   // bandes sombres plus ardentes, bord assombri
    #ifndef LOIN
      for(int i=0;i<3;i++)if(uEcl[i].w>0.){vec3 d=s-uEcl[i].xyz;float q=dot(d,d);if(q<.02)c+=uEcl[i].w*(vec3(.50,.60,.95)*exp(-q*900.)*.10+vec3(.85,.88,1.)*exp(-q*6500.)*.42)*(.25+1.6*2.2*pow(clamp(1.2-h,0.,1.),3.2))*(1.-dj);}
    #endif
    float br=1.-exp(-uTau/max(mu,.02));
    c=mix(c,airEclaire(n)*mix(1.,voile,.7)+lisere(n,-V),br);
    sortie=vec4(tirer(c),uFondu);}`;
  const VAIR = `uniform float uCoq;uniform vec3 uAx;out vec3 vA;void main(){vA=position*uCoq;gl_Position=projectionMatrix*modelViewMatrix*vec4(vA*uAx,1.);}`;
  const FAIR = `precision highp float;in vec3 vA;out vec4 sortie;uniform vec3 uCam,uAx;uniform float uH,uFondu;${LUMIERE}
  void main(){vec3 d=normalize(vA-uCam);float t=max(0.,-dot(uCam,d));vec3 q=uCam+d*t;float h=length(q)-1.;
    if(h<-.02)discard;vec3 n=normalize(q/uAx);float a=exp(-max(h,0.)/uH);
    // un voile haut, fondu (les anciens voiles détachés dessinaient des cercles concentriques), et un grain contre les paliers
    a+=smoothstep(0.,.12,t)*.07*exp(-max(h,0.)/(uH*3.));
    a*=1.+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.06;
    a=min(a,1.)*uFondu;vec3 c=airEclaire(n)+lisere(n,d);float e=clamp(max(c.r,max(c.g,c.b))*6.,0.,1.);
    sortie=vec4(tirer(c)*a,a*e);}`;
  const VANN = `out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const FANN = `precision highp float;precision highp sampler2D;in vec3 vP;out vec4 sortie;
  uniform sampler2D uAnneau,uJet;uniform vec3 uRing,uOeil,uAx;uniform float uFondu,uPoussiere,uGrain,uPenombre,uProche,uB0;${LUMIERE}
  void main(){
    float r=length(vP.xz),u=(r-uRing.x)*uRing.y;if(u<=0.||u>=1.)discard;
    float pas=max(fwidth(r),1e-6),lod=clamp(log2(pas*uRing.y*4096.)-.2,0.,6.);
    vec3 a=textureLod(uAnneau,vec2(u,.25),lod).rgb;float T0=textureLod(uAnneau,vec2(u,.75),lod).r;a*=a;
    vec3 V=uOeil-vP;float dist=length(V);V/=dist;
    float mv=max(abs(V.y),.02),ms=max(abs(uL.y),.035),tau=-log(max(T0,.004));
    float op=1.-exp(-tau/mv);
    // face éclairée : diffusion simple ; face à l'ombre : ce que la glace laisse passer (l'anneau B y devient sombre)
    float face=sign(V.y)*sign(uL.y),lum=0.;
    float recu=clamp(.35+.65*sqrt(ms*3.),0.,1.);
    if(face<=0.){float x=1./mv-1./ms;lum=(abs(x)<.05?tau/ms*exp(-tau/ms):(exp(-tau/ms)-exp(-tau/mv))/x/ms)/max(op,.02)*.62+.045;}
    float cp=max(0.,dot(V,-uL)),avant=pow(cp,5.)*.85+pow(cp,24.)*2.2;      // contre-jour : la poussière s'allume
    float opp=1.+.35*exp(-(1.+cp)*22.);
    vec3 c=face>0.?a*1.3*recu*opp*smoothstep(0.,.02,tau)/max(op,.06):a/max(1.-exp(-2.2*tau),.05)*lum*1.25;
    // vers le Soleil, le mince brille (anneau C, division de Cassini, bords) et l'épais reste sombre
    vec3 te=mix(vec3(1.),a/max(max(a.r,a.g),.004),.75)*vec3(1.,.93,.82);
    float mince=(1.-exp(-tau*9.))*exp(-tau*2.1)+.10*smoothstep(0.,.5,tau)*exp(-tau*.5);
    vec3 dev=te*mince*avant*uPoussiere;float al=clamp(op+dot(dev,vec3(.33)),0.,1.);c=(c*op+dev)/max(al,1e-3);
    // ombre de la planète, pénombre douce
    vec3 q=vP/uAx,l=uL/uAx;float ll=dot(l,l),b=-dot(q,l)/ll;float dd=length(q+l*b);
    float omb=b<0.?1.:smoothstep(1.-uPenombre,1.+uPenombre,dd);
    c*=mix(.012,1.,omb);
    #ifdef PRES
      // au plus près, la nappe cède la place aux blocs
      vec2 ec=abs(vP.xz-uOeil.xz)/uB0;al*=1.-.72*uProche*(1.-smoothstep(.15,.95,max(ec.x,ec.y)));
      if(uGrain>0.){// grain de la glace : la même matière à l'échelle du regard, étirée par la rotation (elle tourne plus vite dedans que dehors)
        vec2 g=vec2(atan(vP.z,vP.x),r);float lg=log2(1./(pas*700.))*.5,n0=floor(lg),f=smoothstep(.2,.8,lg-n0),k=pow(4.,n0);
        vec2 q0=vec2(g.x*floor(k*.12+1.)/6.2831853*2.,g.y*k*1.6),q1=vec2(g.x*floor(k*.5+1.)/6.2831853*2.,g.y*k*6.4);
        vec2 dx=dFdx(vP.xz),dy=dFdy(vP.xz),er=vP.xz/r,et=vec2(-er.y,er.x)/r;
        #define TG(q,a,b) textureGrad(uJet,q,vec2(dot(dx,et)*a,dot(dx,er)*b),vec2(dot(dy,et)*a,dot(dy,er)*b)).r
        float t=mix(TG(q0,floor(k*.12+1.)/3.14159,k*1.6),TG(q1,floor(k*.5+1.)/3.14159,k*6.4),f)-.5;
        c*=1.+uGrain*t*.9;al=clamp(al*(1.+uGrain*t*.5),0.,1.);}
    #endif
    c*=uC1+uC2*.6;
    sortie=vec4(tirer(c),al*uFondu);}`;

  /* aurores : un rideau dressé et un voile posé, le long d'un ovale autour du pôle magnétique */
  const VAUR = `uniform vec3 uAx;uniform vec4 uAur;uniform float uT;out vec3 vN;out vec2 vC;out float vG;
  void main(){float a=position.x*6.2831853,g=position.z,k=position.y,n=uAur.w;
    float c=radians(90.-uAur.x)*(1.+.10*sin(a*2.+uT*.05)+.05*sin(a*5.-uT*.09)+.010*sin(a*13.+uT*.21))+(g>.5?(k-.35)*.16:0.);
    vec3 s=vec3(sin(c)*cos(a),cos(c),sin(c)*sin(a));
    float i=uAur.y*.0174533;s=vec3(s.x*cos(i)+s.y*sin(i),-s.x*sin(i)+s.y*cos(i),s.z);float l=uAur.z*.0174533;s=vec3(s.x*cos(l)+s.z*sin(l),s.y*n,(-s.x*sin(l)+s.z*cos(l))*n);
    vN=s;vC=vec2(position.x,k);vG=g;gl_Position=projectionMatrix*modelViewMatrix*vec4(s*uAx*(1.004+(g>.5?0.:k*.045)),1.);}`;
  const FAUR = `precision highp float;in vec3 vN;in vec2 vC;in float vG;out vec4 sortie;uniform sampler2D uIso;uniform vec3 uL,uAuA,uAuB;uniform float uFondu,uT,uAuF;
  void main(){float nuit=smoothstep(.12,-.16,dot(normalize(vN),uL));if(nuit<=0.)discard;
    float x=vC.x*7.,r=texture(uIso,vec2(x+uT*.006,uT*.010)).r,f=texture(uIso,vec2(x*4.-uT*.011,.3+uT*.017)).r,b=texture(uIso,vec2(vC.x*2.-uT*.004,.7)).r;
    float e;vec3 c;
    if(vG>.5){float d=abs(vC.y-.35-.12*(r-.5));e=(exp(-d*d*150.)*.42+exp(-d*7.)*.20*(.6+.8*f))*smoothstep(1.,.7,vC.y)*smoothstep(0.,.1,vC.y)*(.35+.9*b);c=mix(uAuA,uAuB,.25+.4*f);}
    else{float k=vC.y;e=smoothstep(0.,.05,k)*exp(-k*3.4)*(1.-k)*(.12+.8*r*r+.6*f*f)*(.3+b);c=mix(uAuB,uAuA,smoothstep(.0,.45,k));}
    sortie=vec4(sqrt(c)*e*nuit*uAuF*uFondu,0.);}`;
  const rideau = () => { if (geo.rideau) return geo.rideau; const n = 220, p = [], ix = [];
    for (let g = 0; g < 2; g++) for (let i = 0; i <= n; i++) for (let k = 0; k < 5; k++) { p.push(i / n, k / 4, g); if (i < n && k < 4) { const o = g * (n + 1) * 5 + i * 5 + k; ix.push(o, o + 1, o + 5, o + 5, o + 1, o + 6); } }
    const b = new T.BufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute(p, 3)); b.setIndex(ix); return (geo.rideau = b); };
  /* blocs de glace : un nuage qui se replie autour de la caméra ; deux tailles se relaient quand on approche du plan */
  const VBLOC = `in vec3 aO;in vec4 aR;uniform vec3 uOeil,uAx,uL,uRing;uniform float uB,uT,uTaille;uniform sampler2D uAnneau;out vec3 vC,vP,vD,vH;out vec2 vQ;out vec4 vR;out float vO;
  void main(){
    vec2 c=uOeil.xz+(fract(aO.xz-uOeil.xz/uB+vec2(uT*.0022*(aR.w-.5),uT*.0016*(aO.y-.5)))-.5)*uB;
    float r=length(c),u=(r-uRing.x)*uRing.y,ep=aO.y+aR.z-1.;
    float tau=u>0.&&u<1.?1.-textureLod(uAnneau,vec2(u,.75),1.).r:0.;
    float bord=1.-smoothstep(.36,.5,max(abs(c.x-uOeil.x),abs(c.y-uOeil.z))/uB);
    // loi de taille des anneaux : beaucoup de grains, peu de gros blocs
    float e=uB*.0023*pow(1.-aR.x*.992,-.42)*bord*step(aR.y,tau*1.25+.02)*uTaille;
    vec3 C=vec3(c.x,ep*uB*.055,c.y),V=normalize(uOeil-C),D=normalize(cross(vec3(0.,1.,0.),V)+vec3(1e-5,0.,0.)),H=cross(V,D);
    float a=uT*(aR.z-.5)*.5+aR.w*6.28;vec2 q=position.xy;vQ=q*1.25;
    vD=D*cos(a)+H*sin(a);vH=H*cos(a)-D*sin(a);
    vec3 P=C+(vD*vQ.x+vH*vQ.y*(.72+.28*aR.y))*e;vP=P;vR=vec4(aR.xyz,aR.w);
    vC=textureLod(uAnneau,vec2(clamp(u,0.,1.),.25),2.).rgb;vC*=vC;
    vec3 z=P/uAx,l=uL/uAx;float t=-dot(z,l)/dot(l,l);vO=(t<0.?1.:smoothstep(.985,1.015,length(z+l*t)))*(.55+.45*clamp(.5+ep*sign(uL.y)*1.1,0.,1.));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}`;
  // boules de neige sale et de glace agglomérée : contour bosselé, grain, lumière qui traverse un peu les bords
  const FBLOC = `precision highp float;in vec3 vC,vP,vD,vH;in vec2 vQ;in vec4 vR;in float vO;out vec4 sortie;uniform vec3 uOeil;uniform float uFondu;uniform sampler2D uIso;${LUMIERE}
  void main(){vec2 o=vR.zw*7.3;vec4 g=textureLod(uIso,o+vQ*.075,5.6),f=textureLod(uIso,o.yx+vQ*.42,4.8),k=texture(uIso,o+vQ*1.3);
    float r=length(vQ)*(1.+(.5-g.g)*1.5+(.5-f.g)*.45);if(r>1.)discard;float al=1.;
    vec3 V=normalize(uOeil-vP);float z=sqrt(max(0.,1.-r*r));vec2 b=vQ/max(length(vQ),.001)*r;
    b-=(g.ba-.5)*3.+(f.ba-.5)*1.7+(k.ba-.5)*.08;vec3 n=normalize(vD*b.x+vH*b.y+V*(z+.12));
    float d=dot(n,uL),dir=max(0.,d*.82+.18),creux=(.60+.50*smoothstep(.3,.68,f.g*.6+g.g*.4))*(.86+.28*k.r);
    vec3 te=vC/max(max(vC.r,vC.g),.05),sale=mix(vec3(.60,.53,.45),te,.35),neige=mix(vec3(.97,.965,.95),te,.22);
    vec3 m=mix(sale,neige,smoothstep(.22,.55,f.r*.45+g.r*.3+vR.y*.25));
    float cp=max(0.,dot(-V,uL));
    vec3 c=m*creux*(dir*1.45+vec3(.23,.20,.165)+.10*max(0.,-n.y*sign(uL.y)));
    c+=vec3(.82,.90,.97)*(1.-z)*(.10+.9*pow(cp,3.))*(.4+.6*max(0.,d+.6))*.55;           // glace : le bord laisse passer le jour
    c+=vec3(1.)*pow(max(0.,dot(n,normalize(uL+V))),42.)*.35*smoothstep(.5,.8,f.r);
    sortie=vec4(tirer(c*uC1*mix(.02,1.,vO)*.6),al*uFondu);}`;
  const blocs = () => { if (geo.bloc) return geo.bloc; const a = alea(5), N = 5200, b = new T.InstancedBufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(N * 3), r = new Float32Array(N * 4); for (let i = 0; i < N * 3; i++) o[i] = a(); for (let i = 0; i < N * 4; i++) r[i] = a();
    b.setAttribute("aO", new T.InstancedBufferAttribute(o, 3)); b.setAttribute("aR", new T.InstancedBufferAttribute(r, 4)); b.instanceCount = N; return (geo.bloc = b); };

  /* ───────────── géométries partagées ───────────── */
  const geo = {};
  function calotte(anneaux, tours) {
    const cle = anneaux + "x" + tours;
    if (geo[cle]) return geo[cle];
    const p = new Float32Array((anneaux * tours + 1) * 3), ix = new Uint32Array((anneaux - 1) * tours * 6 + tours * 3);
    let k = 3;
    p[1] = 1;
    for (let i = 1; i <= anneaux; i++) for (let j = 0; j < tours; j++) { const a = ((j + (i & 1) * 0.5) / tours) * 2 * PI; p[k++] = i / anneaux; p[k++] = Math.cos(a); p[k++] = Math.sin(a); }
    k = 0;
    const id = (i, j) => 1 + (i - 1) * tours + (j % tours);
    for (let j = 0; j < tours; j++) { ix[k++] = 0; ix[k++] = id(1, j); ix[k++] = id(1, j + 1); }
    for (let i = 1; i < anneaux; i++) for (let j = 0; j < tours; j++) { const o = i & 1, a = id(i, j), b = id(i, j + 1), c = id(i + 1, j), d = id(i + 1, j + 1);
      if (o) { ix[k++] = a; ix[k++] = d; ix[k++] = b; ix[k++] = a; ix[k++] = c; ix[k++] = d; } else { ix[k++] = a; ix[k++] = c; ix[k++] = b; ix[k++] = b; ix[k++] = c; ix[k++] = d; } }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1.1); g.boundingBox = new T.Box3(new T.Vector3(-1.1, -1.1, -1.1), new T.Vector3(1.1, 1.1, 1.1));
    return (geo[cle] = g);
  }
  const coquille = () => geo.air || (geo.air = new T.IcosahedronGeometry(1, 24));
  function disque(a, b) {
    const n = 192, p = new Float32Array((n + 1) * 6), ix = [];
    const g = new T.BufferGeometry(), f = 1 / Math.cos(PI / n);
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * PI; p.set([Math.cos(t) * a * 0.995, 0, Math.sin(t) * a * 0.995, Math.cos(t) * b * f, 0, Math.sin(t) * b * f], i * 6); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setIndex(ix); return g;
  }

  /* ───────────── recette → tables ───────────── */
  const NP = 512;
  function tables(R) {
    const n = 512, z = new Float32Array(n * 4), al = alea((R.graine || 1) + 17), pal = new Uint8Array(NP * 2 * 4);
    let s = 0;
    const phi = al() * 9;
    for (let i = 0; i < n; i++) {
      const l = ((i + 0.5) / n - 0.5) * 180;
      s -= entre(R.vents, l) * 0.000088 * (PI / n);     // fonction de courant des vents : 100 m/s = 0,0088 rad/s à l'écran
      const cis = Math.abs(entre(R.vents, l + 1.5) - entre(R.vents, l - 1.5)) / 90;
      z[i * 4] = s; z[i * 4 + 1] = R.zoneTurbulence ? entre(R.zoneTurbulence, l) : 0.65 + Math.min(1, cis) * 0.6;
      z[i * 4 + 2] = R.filaments ? entre(R.filaments, l) : Math.abs(l) > 56 ? 0 : 0.62 + 0.3 * Math.sin(l * 0.33 + phi);
    }
    const tz = new T.DataTexture(z, 1, n, T.RGBAFormat, T.FloatType);
    // lecture filtrée : demi-flottants (filtrables partout)
    const hz = new Uint16Array(n * 4); for (let i = 0; i < n * 4; i++) hz[i] = T.DataUtils.toHalfFloat(z[i]);
    tz.image.data = hz; tz.type = T.HalfFloatType; tz.minFilter = tz.magFilter = T.LinearFilter; tz.needsUpdate = true;
    const P = R.palette.map(([l, a, b]) => [l, ...lin(a), ...lin(b || a)]);
    const lig = [];
    const fz = R.finesse ?? 0.5, on = Array.from({ length: 14 }, (_, k) => [3 * 1.42 ** k * (0.8 + 0.4 * al()), al() * 6.3]);
    for (let i = 0; i < NP; i++) { const l = ((i + 0.5) / NP - 0.5) * 180, c = [1, 2, 3, 4, 5, 6].map((k) => entre(P, l, k)); lig.push(c);
      // bandes fines : relevé réel (profil) ou tirage de la graine
      let f = 0; if (R.profil) { const x = Math.max(0, Math.min(358.999, ((i + 0.5) / NP) * 360 - 0.5)), j = Math.floor(x), v = (q) => (R.profil.charCodeAt(q) - 33) / 46.5 - 1; f = (v(j) + (v(j + 1) - v(j)) * (x - j)) * 0.5; } else for (const [k, p] of on) f += Math.sin(k * l * RAD * 2 + p) * 0.03;
      for (let k = 0; k < 6; k++) c[k] *= Math.max(0.3, 1 + f * fz * (k % 3 === 2 ? 1.35 : k % 3 === 1 ? 1.08 : 0.85));
      for (let k = 0; k < 3; k++) { pal[(i * 2) * 4 + k] = Math.min(255, c[k] * 255); pal[(i * 2 + 1) * 4 + k] = Math.min(255, c[k + 3] * 255); } pal[i * 8 + 3] = pal[i * 8 + 7] = 255; }
    const tp = new T.DataTexture(new Uint8Array(pal), 2, NP, T.RGBAFormat); tp.minFilter = tp.magFilter = T.LinearFilter; tp.needsUpdate = true;
    return { tz, tp, lig };
  }
  function taches(R) {
    let L = R.taches || [];
    if (typeof L === "number") {
      const a = alea((R.graine || 1) * 7 + 3), nb = Math.min(24, L); L = [];
      for (let i = 0; i < nb; i++) {
        const lat = (a() < 0.5 ? -1 : 1) * (12 + 50 * a()), grand = i === 0 ? 5 + 5 * a() : 1 + 2.6 * a() * a();
        const l = entre(R.palette.map(([x], k) => [x, k]), lat), p = R.palette[Math.round(l)];
        L.push({ lat, lon: a() * 360 - 180, rayon: grand, allonge: 1.3 + 0.7 * a(), sens: a() < 0.75 ? 1 : -1, couleur: a() < 0.55 ? p[1] : p[2] || p[1], teinte: 0.55 + 0.4 * a() });
      }
    }
    return L.slice(0, 24);
  }
  /* anneaux : texture 4096 × 2, première ligne la couleur (racine), seconde la transparence */
  function textureAnneaux(R) {
    let L = R.anneaux; if (!L) return null;
    if (L.texture) return L;
    if (!Array.isArray(L)) {
      const a = alea((L.graine ?? R.graine ?? 1) + 91), { rmin = 1.4, rmax = 2.3 } = L, l = []; let r = rmin;
      while (r < rmax) { const w = (0.02 + 0.22 * a() * a()) * (rmax - rmin) * 2, t = a() < 0.18 ? 0.02 : 0.1 + 1.6 * a() * a(); l.push({ rayon: r + w / 2, largeur: w, tau: t, couleur: L.couleur || "#cbb89a", poussiere: 0.1, plein: true }); r += w; }
      L = l;
    }
    const r0 = Math.max(1.03, Math.min(...L.map((x) => x.rayon - x.largeur)) - 0.01), r1 = Math.max(...L.map((x) => x.rayon + x.largeur)) + 0.01, n = 4096, o = new Uint8Array(n * 2 * 4), a = alea(77 + (R.graine || 0));
    const tau = new Float32Array(n), cc = new Float32Array(n * 3);
    for (const x of L) { const [cr, cv, cb] = lin(x.couleur || "#b0a898"), larg = Math.max(x.largeur, ((r1 - r0) / n) * 1.6), gain = x.largeur / larg;
      let on = 0; for (let i = 0; i < n; i++) { const r = r0 + ((i + 0.5) / n) * (r1 - r0), d = Math.abs(r - x.rayon) / (larg / 2); if (d > 1.3) continue;
        on = on * 0.8 + (a() - 0.5) * 0.4; const f = Math.min(1, Math.max(0, (1.12 - d) / 0.24)) * (x.plein ? Math.max(0.15, 1 + on) : 1), t = x.tau * f * (x.plein ? 1 : Math.max(gain, 0.35)); if (t <= 0) continue;
        const s = tau[i] + t; cc[i * 3] = (cc[i * 3] * tau[i] + cr * t) / s; cc[i * 3 + 1] = (cc[i * 3 + 1] * tau[i] + cv * t) / s; cc[i * 3 + 2] = (cc[i * 3 + 2] * tau[i] + cb * t) / s; tau[i] = s; } }
    // la couleur déborde dans les vides, pour que les niveaux réduits ne noircissent pas les bords
    let der = [0, 0, 0]; for (let i = 0; i < n; i++) { if (tau[i] > 0) { const e = 1 - Math.exp(-2.2 * tau[i]); der = [cc[i * 3] * e, cc[i * 3 + 1] * e, cc[i * 3 + 2] * e]; } for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.sqrt(der[k]) * 255; o[i * 4 + 3] = 255; const t = Math.exp(-tau[i]) * 255; o.set([t, t, t, 255], (n + i) * 4); }
    return { texture: anneauVersTexture(o), rmin: r0, rmax: r1, poussiere: Math.max(...L.map((x) => x.poussiere || 0)) };
  }
  /* Deux étages (couleur, transparence) répétés sur 128 lignes : leurs niveaux réduits ne se mélangent qu'après le sixième. */
  function anneauVersTexture(rgba4096x2) {
    const n = 4096, H = 128, o = new Uint8Array(n * H * 4);
    for (let y = 0; y < H; y++) o.set(rgba4096x2.subarray(y < H / 2 ? 0 : n * 4, y < H / 2 ? n * 4 : n * 8), y * n * 4);
    const t = new T.DataTexture(o, n, H, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  const base = { turbulence: 1, poles: 1, contraste: 1, detail: 1, relief: 1, aplatissement: 0.06, eclairs: 0.5, temperature: 120, graine: 1 };
  const VENTS = [[-90, 0], [-70, 20], [-60, 45], [-52, -5], [-43, 50], [-36, -15], [-27, 45], [-18, -40], [-8, 90], [0, 100], [8, 95], [16, -20], [24, 130], [32, -25], [40, 30], [47, -10], [56, 35], [64, -5], [72, 20], [90, 0]];
  function braise(K) {
    if (K < 900) return { c: new T.Vector3(1, 0.2, 0.05), f: 0 };
    const x = Math.min(1, (K - 900) / 1500);
    return { c: new T.Vector3(1, 0.13 + 0.45 * x, 0.02 + 0.28 * x * x), f: 0.10 + 1.0 * x };
  }

  /* ───────────── un astre ───────────── */
  const tmp = new T.Vector3(), tq = new T.Quaternion(), BLANC = new T.Color(1, 1, 1);
  function creer(recette) {
    const R = { ...base, ...recette }; R.vents = R.vents || VENTS;
    const b = 1 - R.aplatissement, moy = R.rayons || [1 / Math.cbrt(b), b / Math.cbrt(b)], ax = new T.Vector3(moy[0], moy[1], moy[0]);
    const brume = { couleur: R.palette ? R.palette[R.palette.length >> 1][1] : "#e0d0b0", epaisseur: 0.15, hauteur: 0.004, ...(R.brume || {}) };
    const be = braise(R.temperature);
    let tb = null, ann = null, carteLoin = null, carteAttente = null;
    const lesTables = () => tb || (tb = tables(R));
    const anneaux = () => { if (ann === null) { const a = R.anneaux ? (typeof R.anneaux === "function" ? R.anneaux() : textureAnneaux(R)) : false; ann = a; } return ann; };
    const communs = () => ({
      uCam: { value: new T.Vector3(0, 0, 9) }, uOeil: { value: new T.Vector3(0, 0, 9) }, uAx: { value: ax }, uL: { value: new T.Vector3(1, 0, 0) }, uL2: { value: new T.Vector3(1, 0, 0) },
      uC1: { value: new T.Vector3(1, 1, 1) }, uC2: { value: new T.Vector3() }, uBrume: { value: new T.Vector3(...lin(brume.couleur)) }, uTau: { value: brume.epaisseur * 0.55 }, uH: { value: brume.hauteur }, uCoq: { value: 1 + brume.hauteur * 8 },
      uT: { value: 0 }, uProche: { value: 0 }, uB0: { value: 1 }, uFondu: { value: 1 }, uAl: { value: 1 }, uK: { value: 0 }, uRelief: { value: 0 }, uAnneau: { value: null }, uRing: { value: new T.Vector3(0, 0, 0) }, uIso: { value: null },
      uPoussiere: { value: 0 }, uGrain: { value: 0 }, uPenombre: { value: R.penombre || 0.012 }, uBraise: { value: be.c }, uBr: { value: be.f }, uClairAnneau: { value: R.clairAnneaux || 0 }, uPix: { value: 0.001 }, uDetPol: { value: R.detailPoles ?? 1 },
    });
    const poserAnneau = (u) => { const a = anneaux(); if (a) { u.uAnneau.value = a.texture; u.uRing.value.set(a.rmin, 1 / (a.rmax - a.rmin), R.ombreAnneaux === false ? 0 : 1); u.uPoussiere.value = a.poussiere || 0; } return a; };
    const maillages = (u, frag, defs, g) => {
      const o = new T.Group(), V3 = T.GLSL3;
      const pl = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: V3, vertexShader: VERT, fragmentShader: frag, uniforms: u, defines: defs, transparent: true, polygonOffset: !defs.LOIN, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      const w = defs.LOIN ? { ...u, uFondu: (u.uFonduAir = { value: 1 }) } : u;   // au relais, le corps lointain reste plein dessous ; son air et ses anneaux s'effacent
      const mAir = new T.ShaderMaterial({ glslVersion: V3, vertexShader: VAIR, fragmentShader: FAIR, uniforms: w, transparent: true, depthWrite: false, side: T.BackSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
      const air = new T.Mesh(coquille(), mAir);
      pl.renderOrder = 1; air.renderOrder = 2; pl.frustumCulled = air.frustumCulled = false; o.add(pl, air);
      const a = poserAnneau(u);
      if (a) { const an = new T.Mesh(disque(a.rmin, a.rmax), new T.ShaderMaterial({ glslVersion: V3, vertexShader: VANN, fragmentShader: FANN, uniforms: w, defines: defs.LOIN ? {} : { PRES: 1 }, transparent: true, depthWrite: false, side: T.DoubleSide })); an.renderOrder = 3; an.name = "anneaux"; o.add(an); }
        if (!defs.LOIN && R.aurores && R.aurores.force > 0) {
        const A = { couleur2: R.aurores.couleur, lat: 75, inclinaison: 8, lon: 200, force: 1, ...R.aurores };
        const ca = new T.Vector3(...lin(A.couleur)), cb = new T.Vector3(...lin(A.couleur2));
        for (const sg of [1, -1]) { const z = new T.Mesh(rideau(), new T.ShaderMaterial({ glslVersion: V3, vertexShader: VAUR, fragmentShader: FAUR, uniforms: { ...u, uAur: { value: new T.Vector4(A.lat, A.inclinaison, A.lon, sg) }, uAuA: { value: ca }, uAuB: { value: cb }, uAuF: { value: A.force } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor })); z.frustumCulled = false; z.renderOrder = 2; z.name = "aurore"; o.add(z); }
      }
      if (!defs.LOIN && a && R.blocs !== false) for (const k of [0, 1]) { const z = new T.Mesh(blocs(), new T.ShaderMaterial({ glslVersion: V3, vertexShader: VBLOC, fragmentShader: FBLOC, uniforms: { ...u, uB: { value: 1 }, uTaille: { value: 0 } }, transparent: true, side: T.DoubleSide })); z.frustumCulled = false; z.renderOrder = 4; z.name = "blocs"; z.visible = false; z.userData.rang = k; o.add(z); }
      return o;
    };
    /* tout se calcule dans le repère du corps, en rayons */
    function majCommun(u, e) {
      if (e.qualite) qualite = e.qualite;
      tq.copy(e.rotation).invert();
      const oe = u.uOeil.value.copy(e.cam).sub(e.centre).applyQuaternion(tq).divideScalar(e.rayon), c = u.uCam.value.copy(oe).divide(ax);
      const l = e.lumieres;
      u.uL.value.copy(l?.[0]?.direction || e.soleil).applyQuaternion(tq).normalize();
      const c1 = l?.[0]?.couleur || BLANC, f1 = l?.[0]?.force ?? 1; const x1 = f1 * (R.exposition ?? 1); u.uC1.value.set(c1.r * x1, c1.g * x1, c1.b * x1);
      if (l?.[1]) { u.uL2.value.copy(l[1].direction).applyQuaternion(tq).normalize(); const k = l[1].couleur || BLANC, f = l[1].force ?? 0; u.uC2.value.set(k.r * f, k.g * f, k.b * f); } else u.uC2.value.set(0, 0, 0);
      let d = c.length(); if (d < 1.0015) { c.multiplyScalar(1.0015 / d); d = 1.0015; }
      // angle d'un point de l'écran : échelle des volutes, lisse sur tout l'astre
      u.uPix.value = e.camera && e.hauteur ? (2 * Math.tan(e.camera.fov * RAD / 2)) / e.hauteur : 1 / Math.max(1, (e.pxRayon || 300) * oe.length());
      const al = Math.acos(1 / d), h = d - 1;
      u.uAl.value = al + (u.uRelief.value > 0 ? Math.sqrt(u.uRelief.value) * 0.9 : 0);
      u.uK.value = Math.max(0, Math.log(al / Math.max(h, 1e-4)) * 1.1);
      u.uH.value = Math.max(brume.hauteur, 0.8 / Math.max(e.pxRayon || 300, 1)); u.uCoq.value = 1 + u.uH.value * 8;
      return { d, h };
    }
    const faireCarteLoin = () => {
      if (carteLoin || carteAttente) return;
      const t = new T.Texture(); carteLoin = t; t.wrapS = T.RepeatWrapping; t.flipY = false; t.anisotropy = 4;
      if (R.carteLoin && R.carteLoin()) { carteAttente = decoder(R.carteLoin(), "image/webp").then((im) => { t.image = im; t.needsUpdate = true; t.userData.pret = true; }); return; }
      // sinon : les bandes de la palette, doucement ondulées
      const w = 256, h = 256, d = new Uint8Array(w * h * 4), { lig } = lesTables(), a = alea(R.graine + 5), on = Array.from({ length: 10 }, () => [1 + Math.floor(a() * 9), a() * 6.28, 4 + a() * 26, a()]), L = taches(R).map((x) => ({ ...x, c: x.couleur ? lin(x.couleur) : null }));
      // sans tableau ni objet créé par point, et seules les taches de la bande sont lues : même image, plusieurs fois plus vite
      for (let y = 0; y < h; y++) {
        const lat = 90 - ((y + 0.5) / h) * 180, cl = Math.cos(lat * RAD), Ly = L.filter((q) => q.c && Math.abs(lat - q.lat) < 1.1 * q.rayon);
        for (let x = 0; x < w; x++) {
          const lon = ((x + 0.5) / w) * 360 - 180; let s = 0; for (let i = 0; i < 10; i++) { const o = on[i]; s += Math.sin(o[0] * lon * RAD + o[1] + lat * RAD * o[2]) * (0.3 + o[3]); }
          let lt = lat; if (R.hexagone && lat > 60) { const hh = R.hexagone, sc = PI / hh.cotes, m = ((((lon * RAD) % (2 * sc)) + 2 * sc) % (2 * sc)) - sc, co = 90 - hh.lat, r = 90 - lat, rh = (1 + (Math.cos(sc) / Math.cos(m) - 1) * 0.8) * 1.06; lt = 90 - r / (1 + (rh - 1) * Math.exp(-(((r - co) / (co * 0.45)) ** 2))); }
          const v = lig[Math.max(0, Math.min(NP - 1, Math.floor(((lt + s * 0.22 * R.turbulence) / 180 + 0.5) * NP)))], f = Math.max(0, Math.min(1, 0.5 + s * 0.055 * R.contraste));
          let c0 = v[3] + (v[0] - v[3]) * f, c1 = v[4] + (v[1] - v[4]) * f, c2 = v[5] + (v[2] - v[5]) * f;
          for (const q of Ly) { let dl = lon - q.lon; dl -= Math.round(dl / 360) * 360; const ex = (dl * cl) / (q.rayon * (q.allonge || 1.6)), ey = (lat - q.lat) / q.rayon, m = Math.max(0, Math.min(1, (1.1 - Math.sqrt(ex * ex + ey * ey)) / 0.35)) * (q.teinte ?? 0.8); if (m) { c0 += (q.c[0] - c0) * m; c1 += (q.c[1] - c1) * m; c2 += (q.c[2] - c2) * m; } }
          const i = (y * w + x) * 4;
          d[i] = Math.pow(Math.min(1, c0), 1 / 2.2) * 255; d[i + 1] = Math.pow(Math.min(1, c1), 1 / 2.2) * 255; d[i + 2] = Math.pow(Math.min(1, c2), 1 / 2.2) * 255; d[i + 3] = 255;
        }
      }
      const dt = new T.DataTexture(d, w, h, T.RGBAFormat); dt.wrapS = T.RepeatWrapping; dt.magFilter = T.LinearFilter; dt.minFilter = T.LinearMipmapLinearFilter; dt.generateMipmaps = true; dt.anisotropy = 4; dt.needsUpdate = true; dt.userData.pret = true; carteLoin = dt;
    };
    /* mémoire graphique : rendue quand plus personne ne s'en sert (three renvoie l'image si l'astre revient) */
    let vivants = 0;
    const rendre = () => { if (vivants <= 0) { carteLoin?.dispose(); if (!corps && ann) ann.texture.dispose(); } };
    function loin() {
      faireCarteLoin(); vivants++; let mort = false;
      const u = { ...communs(), uCarte: { value: carteLoin }, uDetail: { value: 0 }, uRel: { value: 0 }, uNuA: { value: new T.Vector3(1, 1, 1) }, uNuB: { value: new T.Vector3(1, 1, 1) } };
      const o = maillages(u, FRAG, { LOIN: 1 }, calotte(20, 96));
      o.userData.maj = (e) => { o.visible = !!carteLoin.userData.pret && (e.fondu || 0) < 0.999; if (o.visible) { u.uFonduAir.value = 1 - (e.fondu || 0); majCommun(u, e); } };
      o.userData.dispose = () => { if (mort) return; mort = true; vivants--; o.children.forEach((m) => { m.material.dispose(); if (m.name === "anneaux") m.geometry.dispose(); }); rendre(); };
      return o;
    }

    const u = { ...communs(), uM: { value: null }, uV: { value: null }, uJet: { value: null }, uPh: { value: new T.Vector4() }, uDetail: { value: R.detail }, uRel: { value: R.relief },
      uNuA: { value: new T.Vector3(...(R.nuances?.[0] || [1.36, 1.38, 1.42])) }, uNuB: { value: new T.Vector3(...(R.nuances?.[1] || [0.60, 0.50, 0.43])) }, uSpot: { value: new T.Vector4(0, 0, 0, 0) }, uSpot2: { value: new T.Vector4() }, uEcl: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] } };
    const objet = new T.Group(); objet.visible = false; let corps = null, cubes = null, etape = 0, horloge = 0, tache = null, prochain = 1;
    const L = taches(R), hz = alea(R.graine + 41), foyers = Array.from({ length: 28 }, () => dirDe((hz() < 0.5 ? -1 : 1) * (14 + 44 * hz()), hz() * 360));
    let petite = null;
    const reduire = () => { if (petite) { carteLoin.dispose(); carteLoin.image = petite; carteLoin.needsUpdate = true; petite = null; } };
    const gt = L.find((t) => t.rayon >= 4);
    async function preparer() {
      if (etape) return; etape = 1;
      const jeton = (preparer.jeton = {});
      const seul = () => preparer.jeton !== jeton;
      while (!rendu && !seul()) await new Promise((f) => setTimeout(f, 60));
      await preparerCommun(); if (seul()) return;
      // la cuisson des nuages donne toujours le même résultat : quand elle est livrée en images, on ne la refait pas
      const cuit = API.forcer ? null : D()?.cuit?.[R.id];
      let carte = null;
      if (R.carte) { const im = await decoder(await R.carte(), "image/webp"); if (seul()) return; if (carteLoin?.userData.pret) { // pendant la cuisson, la version lointaine montre déjà la carte fine
          petite = carteLoin.image; carteLoin.dispose(); carteLoin.image = im; carteLoin.needsUpdate = true; }
        carte = new T.Texture(im); carte.wrapS = T.RepeatWrapping; carte.flipY = false; carte.minFilter = T.LinearMipmapLinearFilter; carte.needsUpdate = true; }
      const { tz, tp } = lesTables(), taille = GEANTES.taille || (qualite === "high" ? 1024 : 768), tu = 256, nb = taille / tu;
      const nul = new T.Vector4(0, 0, 0, 0), g = alea(R.graine + 29);
      const com = { uGraine: { value: new T.Vector3(g() * 90, g() * 90, g() * 90) }, uZonal: { value: tz }, uHexa: { value: new T.Vector4(R.hexagone ? R.hexagone.lat * RAD : 0, R.hexagone ? R.hexagone.cotes : 0, 0, 0) }, uNb: { value: L.length },
        uTa: { value: Array.from({ length: 24 }, (_, i) => { const t = L[i]; if (!t) return nul; const d = dirDe(t.lat, t.lon); return new T.Vector4(d.x, d.y, d.z, t.rayon * RAD); }) },
        uTb: { value: Array.from({ length: 24 }, (_, i) => { const t = L[i]; return t ? new T.Vector4(t.force ?? 1, t.allonge || 1.6, t.sens || 1, t.cirrus ? 1 : 0) : nul; }) },
        uTc: { value: Array.from({ length: 24 }, (_, i) => { const t = L[i]; return t && t.couleur ? new T.Vector4(...lin(t.couleur), t.teinte ?? 0.8) : nul; }) }, uCarte: { value: carte }, uReel: { value: carte ? 1 : 0 } };
      const mV = materiau(FVITESSE, { ...com, uFace: { value: 0 }, uTurb: { value: R.turbulence }, uPoles: { value: R.poles }, uEch: { value: R.echelle || 1 } });
      const mR = materiau(FREMONTE, { ...com, uFace: { value: 0 }, uTuile: { value: new T.Vector3() }, uQ: { value: null }, uV: { value: null }, uPas: { value: (R.melange || 1) * 1.3 }, uDebut: { value: 1 } });
      const mC = materiau(FCOULEUR, { ...com, uFace: { value: 0 }, uOrigine: { value: new T.Vector2() }, uQ: { value: null }, uPal: { value: tp }, uContraste: { value: R.contraste }, uDetailCuit: { value: R.detailCuit ?? 0.35 } });
      await compiler(...(cuit ? [mV] : [mV, mR, mC])); const faces = cuit && await Promise.all([...cuit.faces, ...cuit.haut].map((b) => decoder(b, "image/webp"))); if (seul()) { [mV, mR, mC, tz, tp, carte].forEach((x) => x && x.dispose()); tb = null; return; }
      const flot = { depthBuffer: false, type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false };
      const q = [new T.WebGLRenderTarget(tu, tu, flot), new T.WebGLRenderTarget(tu, tu, flot)];
      const V = new T.WebGLCubeRenderTarget(384, { depthBuffer: false, type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
      const cote = cuit ? cuit.taille : taille;
      const M = new T.WebGLCubeRenderTarget(cote, { depthBuffer: false, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
      // nuages livrés cuits : couleur et hauteur de chaque face, réunies par la carte graphique (six petites passes)
      let colle = null; const images = [];
      if (faces) {
        const tx = (b) => { const t = new T.Texture(b); t.flipY = false; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; images.push(t); return t; };
        const tex = faces.map(tx);
        colle = materiau(FCOLLE, { uC: { value: tex[0] }, uH: { value: tex[6] } }); colle.userData.tex = tex;
      }
      const nettoyer = () => { [mV, mR, mC, q[0], q[1], tz, tp, carte, colle, ...images].forEach((x) => x && x.dispose()); images.forEach((t) => t.image.close?.()); tb = null; };
      cubes = { V, M };
      let k = 0; const nv = 96, np = 10, total = cuit ? nv + 6 : nv + 6 * nb * nb * np;
      tache = { mort: false, pas() {
        if (k < nv) {   // le courant : petites cases, quatre par pas
          for (let j = 0; j < 4; j++, k++) { const c = k & 15; mV.uniforms.uFace.value = k >> 4; V.scissorTest = true; V.scissor.set((c & 3) * 96, (c >> 2) * 96, 96, 96); if (k === nv - 1) V.texture.generateMipmaps = true; passe(mV, V, k >> 4); }
          if (k === nv) mR.uniforms.uV.value = V.texture;
          return true;
        }
        if (colle) {
          const f = k - nv; colle.uniforms.uC.value = colle.userData.tex[f]; colle.uniforms.uH.value = colle.userData.tex[6 + f];
          M.scissorTest = false; if (f === 5) M.texture.generateMipmaps = true; passe(colle, M, f);
          if (++k < total) return true;
          nettoyer(); tache = null; monter(); return false;
        }
        const i = k - nv, tuile = Math.floor(i / np), et = i % np, f = Math.floor(tuile / (nb * nb)), x = tuile % nb, y = Math.floor(tuile / nb) % nb;
        if (et < 6) { mR.uniforms.uFace.value = f; mR.uniforms.uTuile.value.set(x / nb, y / nb, 1 / nb); mR.uniforms.uDebut.value = et === 0 ? 1 : 0; mR.uniforms.uQ.value = et ? q[(et + 1) & 1].texture : null; passe(mR, q[et & 1]); }
        else { mC.uniforms.uFace.value = f; mC.uniforms.uOrigine.value.set(x * tu, y * tu); mC.uniforms.uQ.value = q[1].texture; M.scissorTest = true; { const c = et - 6; M.scissor.set(x * tu + (c & 1) * 128, y * tu + (c >> 1) * 128, 128, 128); } if (k === total - 1) M.texture.generateMipmaps = true; passe(mC, M, f); }
        if (++k < total) return true;
        nettoyer(); tache = null; monter(); return false;
      } };
      tache.nettoyer = nettoyer; pousser(tache);
    }
    function monter() {
      u.uM.value = cubes.M.texture; u.uV.value = cubes.V.texture; u.uIso.value = commun.iso.texture; u.uJet.value = commun.jet.texture;
      if (!corps) { corps = maillages(u, FRAG, {}, calotte(160, 256)); objet.add(corps); }
      const fini = () => { etape = 2; };
      // compilation sans figer
      if (rendu.compileAsync) { const s = new T.Scene(), c = new T.PerspectiveCamera(); objet.remove(corps); s.add(corps); const p = commeAuDessin(s, c); Promise.race([p, new Promise((f) => setTimeout(f, 4000))]).then(() => { objet.add(corps); fini(); }); } else fini();
    }
    const m = {
      recette: R, objet, preparer, loin, axes: ax,
      get pret() { return etape === 2; },
      get cuisson() { return cubes; },
      // étendue des anneaux, en rayons de l'astre : [intérieur, extérieur] ou null
      portee() { const a = anneaux(); return a ? [a.rmin, a.rmax] : null; },
      dessiner(e) {
        if (etape !== 2) return;
        objet.visible = true; u.uFondu.value = e.fondu ?? 1; if (petite && u.uFondu.value > 0.999) reduire();
        const dt = Math.min(e.dt || 0, 0.1) * (e.reduit ? 0.3 : 1); horloge += dt;
        const P = 11, x = (horloge / P) % 1, y = (x + 0.5) % 1, w = 1 - Math.abs(2 * x - 1), s = w * w * (3 - 2 * w);
        u.uPh.value.set((x - 0.5) * P, (y - 0.5) * P, s, 1 - s);
        const c = u.uOeil.value; tmp.copy(c);
        const h0 = Math.max(0, tmp.copy(e.cam).sub(e.centre).length() / e.rayon - 1);
        u.uRelief.value = R.relief * 0.006 * Math.max(0, Math.min(1, (0.9 - h0) / 0.6));
        majCommun(u, e);
        const an = corps.children.find((z) => z.name === "anneaux"); if (an) { const hp = Math.abs(u.uOeil.value.y); u.uGrain.value = Math.max(0, Math.min(1, (0.9 - hp) / 0.6)) * (R.grain ?? 0.34); }
        u.uT.value = horloge;
        if (gt) { const d = dirDe(gt.lat, gt.lon); u.uSpot.value.set(d.x, d.y, d.z, gt.rayon * RAD); const sn = (gt.sens || 1) * Math.sign(gt.lat); u.uSpot2.value.set(gt.allonge || 1.6, ((-sn * horloge * 0.012 * (gt.force ?? 1)) % 1 + 1) % 1, sn, 0); }
        { // blocs de glace : seulement à portée du plan des anneaux
          const o = u.uOeil.value, a = anneaux(), hp = Math.max(Math.abs(o.y), 0.0025), rr = Math.hypot(o.x, o.z), pres = a && hp < 0.22 && rr > a.rmin - 0.15 && rr < a.rmax + 0.15;
          const n = Math.log2(hp * 13), n0 = Math.floor(n), f = n - n0; u.uB0.value = 2 ** n0; u.uProche.value = pres ? Math.min(1, (0.22 - hp) / 0.12) : 0;
          for (const z of corps.children) if (z.name === "blocs") { z.visible = !!pres; if (pres) { const k = z.userData.rang; z.material.uniforms.uB.value = 2 ** (n0 + k); z.material.uniforms.uTaille.value = (k ? Math.min(1, 0.35 + f) : Math.min(1, (1 - f) * 2.2)) * u.uProche.value; } }
        }
        // éclairs : trois au plus à la fois, côté nuit, dans les zones agitées
        for (const v of u.uEcl.value) v.w = v.w > 0.02 ? Math.min(1.1, v.w * Math.exp(-dt * 3.4) * (Math.random() < dt * 5 ? 1.9 : 1)) : 0;
        if (R.eclairs > 0 && (prochain -= dt) < 0) {
          prochain = (0.25 + Math.random() * 1.1) / R.eclairs; const v = u.uEcl.value.find((z) => z.w === 0);
          if (v) { // des orages qui durent : quelques foyers dans les bandes agitées, à la même place d'un éclair à l'autre
            const z = tmp; let bon = false; for (let i = 0; i < 12 && !bon; i++) { z.copy(foyers[Math.floor(Math.random() * foyers.length)]); bon = z.dot(u.uL.value) < -0.02 && z.dot(u.uCam.value) > 1; }   // de nuit, et du côté qu'on regarde
            if (bon) { z.x += (Math.random() - 0.5) * 0.05; z.y += (Math.random() - 0.5) * 0.03; z.z += (Math.random() - 0.5) * 0.05; z.normalize(); v.set(z.x, z.y, z.z, 0.5 + Math.random() * 0.8); }
          } }
      },
      cacher() { objet.visible = false; },
      oublier() {
        preparer.jeton = null; objet.visible = false; etape = 0; reduire();
        if (tache) { tache.mort = true; tache.nettoyer(); tache = null; }
        if (corps) { corps.children.forEach((z) => { z.material.dispose(); if (z.name === "anneaux") z.geometry.dispose(); }); objet.clear(); corps = null; }
        if (cubes) { cubes.V.dispose(); cubes.M.dispose(); cubes = null; u.uM.value = u.uV.value = null; }
        rendre();
      },
      // altitude affichée (rayon moyen = 0) : ellipsoïde, plus la crête des nuages
      hauteur(d) { return 1 / Math.sqrt((d.x * d.x + d.z * d.z) / (ax.x * ax.x) + (d.y * d.y) / (ax.y * ax.y)) - 1 + R.relief * 0.0032; },
    };
    return m;
  }

  /* ───────────── modèles pour la Fabrique ───────────── */
  const MODELES = {
    gazeuse: { palette: [[-90, "#8d8578", "#6d655c"], [-55, "#c9b291", "#8f7355"], [-38, "#e8dcc2", "#b39268"], [-24, "#f0e8d6", "#cdb492"], [-14, "#c08a5e", "#8a4f33"], [-4, "#efe3cb", "#cfae84"], [6, "#f2e9d8", "#c7b08e"], [15, "#b87a50", "#7e452c"], [26, "#ecdfc6", "#c4a47a"], [44, "#c6ab86", "#8d7054"], [62, "#a89a86", "#776b5e"], [90, "#86807a", "#5f5b58"]], turbulence: 1.1, contraste: 1, taches: 14, aplatissement: 0.065, brume: { couleur: "#e8d8b8", epaisseur: 0.14 }, eclairs: 0.6 },
    glace: { palette: [[-90, "#8fc7d6", "#7db6c9"], [-50, "#86c0d4", "#6aa9c4"], [-20, "#7ab6d2", "#5f9fc0"], [0, "#8cc6d8", "#70b0c8"], [30, "#7ab4d0", "#5c9bbf"], [60, "#93cbd8", "#7cb6ca"], [90, "#a9d6dc", "#8fc4d0"]], vents: [[-90, 0], [-70, 220], [-45, 80], [0, -350], [45, 80], [70, 220], [90, 0]], turbulence: 0.45, contraste: 0.5, detail: 0.35, relief: 0.6, taches: 5, aplatissement: 0.02, brume: { couleur: "#a8d8e8", epaisseur: 0.32 }, eclairs: 0.15 },
    "jupiter-chaud": { relief: 1.6, palette: [[-90, "#4b3b46", "#2a2028"], [-62, "#35252c", "#191216"], [-48, "#9a6a55", "#5a3834"], [-36, "#3a232a", "#1d1014"], [-24, "#b98462", "#70463a"], [-13, "#4a2a2e", "#241318"], [-4, "#d9a878", "#8c5844"], [5, "#e0b284", "#96604a"], [14, "#41242a", "#20111a"], [27, "#ae785c", "#673f36"], [40, "#33222a", "#1a1014"], [52, "#8a6052", "#50343a"], [66, "#38282f", "#1d151a"], [90, "#4b3b46", "#2a2028"]], vents: [[-90, 0], [-45, -120], [-20, 60], [0, 420], [20, 60], [45, -120], [90, 0]], turbulence: 1.5, contraste: 1.3, taches: 6, aplatissement: 0.01, temperature: 1700, brume: { couleur: "#a86a5a", epaisseur: 0.2, hauteur: 0.012 }, eclairs: 0 },
    "naine-brune": { palette: [[-90, "#4a2a2c", "#1c1014"], [-30, "#6a3530", "#24131a"], [0, "#7a3d32", "#2b151a"], [30, "#6a3530", "#24131a"], [90, "#4a2a2c", "#1c1014"]], turbulence: 1.6, contraste: 1.4, taches: 10, aplatissement: 0.05, temperature: 1250, brume: { couleur: "#7a3a34", epaisseur: 0.12 }, eclairs: 0.4 },
    "mini-neptune": { palette: [[-90, "#c9d8dc", "#a5bcc6"], [-30, "#b9ccd6", "#8fabbb"], [0, "#d5dfe0", "#a9c0ca"], [30, "#b9ccd6", "#8fabbb"], [90, "#c9d8dc", "#a5bcc6"]], vents: [[-90, 0], [-50, 90], [0, 200], [50, 90], [90, 0]], turbulence: 0.6, contraste: 0.55, detail: 0.45, relief: 0.7, taches: 4, aplatissement: 0.015, brume: { couleur: "#cfe2ea", epaisseur: 0.4, hauteur: 0.008 }, eclairs: 0.1 },
  };
  const API = { creer, MODELES, taille: 0, tranche: 5, brancher(r) { rendu = r; }, forcer: 0, commun: () => (rendu ? preparerCommun() : null), anneauVersTexture, decoder, donnees: D };
  return API;
})();

/* ═════════════ JUPITER, SATURNE, URANUS, NEPTUNE ═════════════
   Rayons en rayons moyens (1 = 69 911, 58 232, 25 362 et 24 622 km). Crédits : Hubble / OPAL (NASA, ESA, A. Simon, M. Wong, STScI), CC BY 4.0, cartes modifiées ; Cassini UVIS et ISS (NASA, JPL, SSI, LASP).
   Vrai : carte de Jupiter (Hubble, programme OPAL, 2024, CC BY 4.0), aplatissements, vents zonaux (allure), place de la Grande Tache et des ovales de
   cette carte, cyclones polaires vus par Juno (9 au nord, 6 au sud), hexagone de Saturne, profil des anneaux de Saturne (occultations de Cassini, UVIS)
   et leurs couleurs (mosaïque de Cassini), rayons et largeurs des anneaux d'Uranus et de Neptune.
   incertain ou arrangé : nuances de Saturne, d'Uranus et de Neptune peintes d'après les photographies (pas une carte) ; petites volutes calculées, pas
   photographiées ; vitesse de l'atmosphère accélérée ; anneaux ténus de Jupiter, d'Uranus et de Neptune éclaircis pour rester visibles. */
(() => {
  const LOIN = {
    jupiter: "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",
    anneauSaturne: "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",
  };
  const G = GEANTES, km = (r) => (l) => l.map(([rayon, largeur, tau, couleur, poussiere = 0, plein = false]) => ({ rayon: rayon / r, largeur: largeur / r, tau, couleur, poussiere, plein }));
  const cyclones = (n, lat, rayon, sens, couleur, d = 0) => Array.from({ length: n }, (_, i) => ({ lat, lon: d + (i * 360) / n - 180, rayon, allonge: 1.05, sens, couleur, teinte: 0.32, force: 0.75 }));
  /* anneaux de Saturne : 4096 mesures de 66 900 à 141 000 km, une image PNG de deux lignes (couleur ; transparence) */
  const anneauSaturne = () => {
    const vide = new Uint8Array(4096 * 8).fill(255), a = { texture: G.anneauVersTexture(vide), rmin: 66900 / 58232, rmax: 141000 / 58232, poussiere: 0.9 };
    G.decoder(LOIN.anneauSaturne, "image/png").then((im) => {
      const c = document.createElement("canvas"); c.width = 4096; c.height = 2;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const t = G.anneauVersTexture(new Uint8Array(x.getImageData(0, 0, 4096, 2).data.buffer)); a.texture.image = t.image; a.texture.needsUpdate = true;
    });
    return a;
  };
  let anS = null;
  /* éclat des bandes fines de Saturne, du sud au nord, un demi-degré par signe (Hubble, OPAL 2018 au nord, 2026 au sud) */
  const PROFIL_SATURNE = "BBAA@ABDFIKMOPRSTTSRQPONNNNNMMLKKLMNNMMNOPQRSSSSRRRQQQPQRTUUUUUUTRQPPOOOOONOOOOOPPQRTTTSQONOPPPPPPPPPPPPQQQRRRPONMMMNNOOOOOOOPPOOONNNNNNNNNMMLLKKKJJIHGGHKNQTVVUTSQPONNNNPQSUVXWSSSSSSSPOOOOOOPQQRTUWYZ[[[[YVQLHFFFGGHIIJJJKLMNOPPQQQQPPPPPOONNNNOOPRSTTSRQPPOOOONNNOOPPPPONOPQQPPPPQPPPPQRRRRRRRSSRQNMMMNOPPQQQQRSTVWVUROMLKLLLMMNNNOOPPPPOPPPOMMMNNOOOOOOOONMLKJHHHIJK";
  const RECETTES = {
    jupiter: {
      rayons: [71492 / 69911, 66854 / 69911], graine: 4, carte: () => G.donnees().jupiter, carteLoin: () => LOIN.jupiter,
      palette: [[-90, "#9c9a96", "#6f6c69"], [-60, "#b8a68c", "#86735e"], [0, "#e8dcc4", "#b99a74"], [60, "#b8a68c", "#86735e"], [90, "#9aa0a6", "#696c72"]],
      vents: [[-90, 0], [-66, 10], [-60.6, 30], [-57, 5], [-52.5, 40], [-48, 0], [-43.5, 40], [-39, -8], [-36, 32], [-32, -20], [-26.5, 48], [-19.7, -60], [-13, 20], [-7, 140], [0, 80], [7, 115], [13, 20], [17.6, -30], [23.8, 150], [31, -30], [35, 25], [39, -12], [42, 18], [45, -5], [48, 30], [52, 0], [56, 18], [60, 0], [64, 20], [90, 0]],
      turbulence: 1, poles: 0.35, echelle: 1.5, melange: 0.4, contraste: 1, detail: 1, detailCuit: 0.42, relief: 1, eclairs: 0.8,
      taches: [
        { lat: -21.5, lon: -22.4, rayon: 5.6, allonge: 1.4, sens: 1, force: 1.5 },
        ...[[-38.4, -109], [-38.4, -65.4], [-38.4, -28], [-38.6, 11.5], [-38.2, 32.6], [-38.1, 59.5], [-38.7, 115]].map(([lat, lon]) => ({ lat, lon, rayon: 1.7, allonge: 1.25, sens: 1, force: 1.1 })),
        { lat: 90, lon: 0, rayon: 2.6, allonge: 1, sens: -1, couleur: "#a9b0b6", teinte: 0.32, force: 0.75 }, ...cyclones(8, 83.2, 2.4, -1, "#a4abb2"),
        { lat: -90, lon: 0, rayon: 3.2, allonge: 1, sens: -1, couleur: "#a9a8a4", teinte: 0.32, force: 0.75 }, ...cyclones(5, -83.6, 3.1, -1, "#a5a39f", 20),
      ],
      brume: { couleur: "#d9c6a4", epaisseur: 0.13, hauteur: 0.0032 },
      ombreAnneaux: false,
      anneaux: km(69911)([[125900, 6400, 0.012, "#9a6248", 1, true], [128600, 700, 0.012, "#a86a4c", 1]]),
      aurores: { lat: 74, couleur: "#5a62d8", couleur2: "#b48adf", force: 0.8 },
    },
    saturn: {
      rayons: [60268 / 58232, 54364 / 58232], graine: 9,
      palette: [[-90, "#bea079", "#937655"], [-72, "#c4a880", "#a1835b"], [-55, "#d2b285", "#b59363"], [-42, "#dbbc8d", "#c19f6c"], [-30, "#debf8d", "#caa673"], [-20, "#e4c698", "#cfac7a"], [-9, "#f1d5ac", "#debe8c"], [0, "#f6ddba", "#e8ca9c"], [9, "#f1d5ab", "#ddbc87"], [16, "#debc87", "#c5a16b"], [24, "#e5c593", "#cea975"], [33, "#d4b07b", "#ba9561"], [42, "#debe8d", "#c4a16c"], [52, "#cba979", "#ac8b5a"], [62, "#c7a87a", "#a18359"], [70, "#b49871", "#8e7655"], [77, "#aa936f", "#857155"], [80, "#90897f", "#746f64"], [90, "#807e77", "#5f5f58"]],
      vents: [[-90, 0], [-75, 35], [-68, 0], [-60, 30], [-54, 0], [-47, 38], [-40, 0], [-32, 20], [-26, 10], [-8, 130], [0, 140], [8, 130], [26, 10], [32, 22], [40, 0], [47, 40], [54, 0], [61, 34], [68, 0], [77, 45], [82, 0], [88, 60], [90, 0]],
      turbulence: 0.24, poles: 0, echelle: 2.6, melange: 1, contraste: 0.5, zoneTurbulence: [[-90, 0.4], [-60, 1], [-12, 1], [0, 0.6], [12, 1], [40, 1.2], [56, 0.9], [66, 0.4], [75, 0.12], [84, 0.12], [90, 0.2]], detail: 0.6, detailPoles: 0.1, relief: 0.55, melange: 1.2, finesse: 2.2, profil: PROFIL_SATURNE, eclairs: 0.35,
      nuances: [[1.22, 1.22, 1.20], [0.76, 0.70, 0.62]], hexagone: { lat: 77.5, cotes: 6 },
      taches: [{ lat: 90, lon: 0, rayon: 2.6, allonge: 1, sens: -1, couleur: "#4d514a", teinte: 0.75, force: 1.6 }, { lat: -90, lon: 0, rayon: 2.6, allonge: 1, sens: -1, couleur: "#7d6a53", teinte: 0.6, force: 1.6 },
        { lat: 41, lon: -60, rayon: 2.2, allonge: 2, sens: -1, couleur: "#f5dbb6", teinte: 0.4 }, { lat: -36, lon: 35, rayon: 1.8, allonge: 1.7, sens: 1, couleur: "#f2d7af", teinte: 0.45 }, { lat: 58, lon: 110, rayon: 1.5, allonge: 1.6, sens: 1, couleur: "#f1d8b6", teinte: 0.4 }, { lat: -42, lon: -120, rayon: 1.4, allonge: 1.6, sens: 1, couleur: "#aa885c", teinte: 0.4 }, { lat: 64, lon: -140, rayon: 1.2, allonge: 1.5, sens: 1, couleur: "#f1d8b6", teinte: 0.35 }, { lat: 70, lon: 20, rayon: 1.6, allonge: 1.4, sens: 1, couleur: "#e4cca9", teinte: 0.4 }],
      clairAnneaux: 0.02,
      brume: { couleur: "#e8cc98", epaisseur: 0.24, hauteur: 0.0045 },
      anneaux: () => anS || (anS = anneauSaturne()),
      aurores: { lat: 75, couleur: "#9a70d8", couleur2: "#e0709a", force: 0.6 },
    },
    uranus: {
      rayons: [25559 / 25362, 24973 / 25362], graine: 21, exposition: 0.64,
      palette: [[-90, "#a3cfd6", "#97c6cf"], [-45, "#9fd0d8", "#92c5cf"], [-10, "#a6d6dc", "#9accd4"], [15, "#a3d3da", "#96c9d2"], [40, "#b1dadd", "#a6d1d6"], [50, "#c6e4e3", "#bbdcdc"], [90, "#d3e9e6", "#cae2e0"]],
      vents: [[-90, 0], [-60, 90], [-30, 20], [0, -40], [30, 20], [60, 90], [90, 0]],
      turbulence: 0.5, poles: 0.3, contraste: 0.55, detail: 0.16, detailPoles: 0.4, relief: 0.35, finesse: 0.35, eclairs: 0.08, nuances: [[1.2, 1.18, 1.16], [0.84, 0.88, 0.9]],
      taches: [{ lat: 36, lon: 60, rayon: 1.6, allonge: 2.6, sens: 1, couleur: "#eef8f8", cirrus: true, teinte: 0.8 }, { lat: 28, lon: -100, rayon: 1.1, allonge: 3, sens: 1, couleur: "#eef8f8", cirrus: true, teinte: 0.7 }, { lat: 27, lon: -20, rayon: 2.2, allonge: 1.9, sens: 1, couleur: "#7fb4c4", teinte: 0.35 }],
      brume: { couleur: "#b4dfe4", epaisseur: 0.42, hauteur: 0.006 },
      anneaux: km(25362)([[38250, 2500, 0.0025, "#6c7076", 0.6, true], [41837, 14, 0.3, "#8c8c90"], [42234, 16, 0.5, "#8c8c90"], [42571, 16, 0.4, "#8c8c90"], [44718, 22, 0.45, "#929296"], [45661, 24, 0.4, "#929296"], [47176, 16, 0.4, "#8c8c90"], [47627, 18, 0.9, "#949498"], [48300, 20, 0.6, "#929296"], [50024, 14, 0.12, "#8c8c90", 0.5], [51149, 74, 1.6, "#a2a2a6"], [67300, 3800, 0.0012, "#8a5a4a", 0.8]]),
      aurores: { lat: 62, couleur: "#7ab4ff", couleur2: "#b0a0ff", force: 0.25 },
    },
    neptune: {
      rayons: [24764 / 24622, 24341 / 24622], graine: 33,
      palette: [[-90, "#7fb6da", "#6ba6d0"], [-65, "#6ea9d6", "#5b98ca"], [-40, "#639fd2", "#4f8cc2"], [-15, "#6faada", "#5a97cc"], [0, "#78b0dc", "#639fd0"], [20, "#6ba7d8", "#5692c8"], [45, "#639fd2", "#508dc3"], [70, "#74aed8", "#609dcd"], [90, "#7fb6da", "#6ba6d0"]],
      vents: [[-90, 0], [-72, 120], [-50, 20], [-25, -90], [0, -160], [25, -90], [50, 20], [72, 120], [90, 0]],
      turbulence: 0.42, poles: 0.4, echelle: 1.5, melange: 0.6, contraste: 0.75, detail: 0.3, detailPoles: 0.6, relief: 0.6, finesse: 0.7, eclairs: 0.15, nuances: [[1.34, 1.26, 1.18], [0.74, 0.8, 0.86]],
      taches: [{ lat: 23, lon: 20, rayon: 5.2, allonge: 1.9, sens: 1, couleur: "#3f78b4", teinte: 0.7, force: 1.2 }, { lat: 29.5, lon: 24, rayon: 2.0, allonge: 5, sens: 1, couleur: "#f2f8ff", teinte: 0.95, cirrus: true, force: 0.3 }, { lat: 17, lon: 10, rayon: 1.4, allonge: 5, sens: 1, couleur: "#e8f2ff", teinte: 0.95, cirrus: true, force: 0.2 },
        { lat: -42, lon: -30, rayon: 1.9, allonge: 7, sens: 1, couleur: "#f2f8ff", teinte: 0.95, cirrus: true, force: 0.2 }, { lat: -45, lon: 70, rayon: 1.5, allonge: 7, sens: 1, couleur: "#eaf4ff", teinte: 0.95, cirrus: true, force: 0.2 }, { lat: -33, lon: 150, rayon: 1.7, allonge: 8, sens: 1, couleur: "#f2f8ff", teinte: 0.95, cirrus: true, force: 0.2 }, { lat: 38, lon: -120, rayon: 1.7, allonge: 8, sens: 1, couleur: "#f2f8ff", teinte: 0.95, cirrus: true, force: 0.2 }, { lat: 26, lon: -50, rayon: 1.5, allonge: 8, sens: 1, couleur: "#f2f8ff", teinte: 0.9, cirrus: true, force: 0.2 }, { lat: -20, lon: 45, rayon: 1.2, allonge: 9, sens: 1, couleur: "#f2f8ff", teinte: 0.8, cirrus: true, force: 0.2 }, { lat: -48, lon: 10, rayon: 1.6, allonge: 9, sens: 1, couleur: "#f2f8ff", teinte: 0.9, cirrus: true, force: 0.2 }, { lat: 34, lon: 80, rayon: 1.6, allonge: 8, sens: 1, couleur: "#f2f8ff", teinte: 0.9, cirrus: true, force: 0.2 },
        { lat: -72, lon: 0, rayon: 1.1, allonge: 3, sens: 1, couleur: "#eaf4ff", teinte: 0.95, cirrus: true, force: 0.6 }],
      brume: { couleur: "#8fc4ec", epaisseur: 0.30, hauteur: 0.0055 },
      ombreAnneaux: false,
      anneaux: km(24622)([[41900, 2000, 0.0022, "#8a7f7c", 0.8, true], [53200, 113, 0.05, "#9a8f8a", 0.9], [55200, 4000, 0.0016, "#8a7f7c", 0.8, true], [57200, 100, 0.02, "#9a8f8a", 0.8], [62932, 60, 0.12, "#a89c96", 0.9]]),
      aurores: { lat: 60, couleur: "#7ab4ff", couleur2: "#b0a0ff", force: 0.2 },
    },
  };
  const moteurs = {};
  for (const id in RECETTES) { moteurs[id] = G.creer(Object.assign(RECETTES[id], { id })); if (typeof GLOBE !== "undefined") GLOBE.offrir(id, moteurs[id]); }
  G.RECETTES = RECETTES; G.moteurs = moteurs;
  G.loin = (id) => (moteurs[id] ? moteurs[id].loin() : null);
})();
