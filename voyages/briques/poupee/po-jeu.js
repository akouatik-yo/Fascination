/* Poupée · la maison de poupée à l'écran : jeu `poupee` de la brique `jouer` (JX). three ne sert que de contexte ; les nuanceurs sont les nôtres.
   Tout le décor est en images calculées, posées dans le plan de la façade avec leurs distances (la tête qui bouge donne le relief) et leurs parts de lumière ;
   la petite salle de jeu contient la même image, réduite : la descente reboucle au point près. Par-dessus, en vrai : le petit personnage, le train, les flammes.
   Hôte, avant JX.ouvrir('poupee', …) : PO.hote.images (voir NOTES.md), PO.hote.vues = { salon: { champ, pano, loin }, … }, avatar, surEffet(nom, val, prof), surSortie() ; PO.effet(nom, val). */
(function (r) {
  'use strict';
  const PO = r.PO, JX = r.JX, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
  let G = null;
  PO.hote = PO.hote || {};
  const FINIES = ['salon', 'bibliotheque', 'cathedrale', 'verriere'], BOITES = ['cuisine', 'bains', 'chambre', 'horloge', 'observatoire', 'galerie'];

  /* ---------- nuanceurs ---------- */
  /* un point (u, v) d'un niveau : ramené au niveau 0 (uN.z = échelle, uN.xy = décalage), puis à l'écran (uVue = centre, demi-largeur, demi-hauteur) */
  const ECRAN = `uniform vec3 uN;uniform vec4 uVue;uniform float uGlisse;
vec4 ecran(vec2 p){vec2 q=(p*uN.z+uN.xy-uVue.xy)/uVue.zw;return vec4(q.x+uGlisse,q.y,0.,1.);}
`;
  const VS_Q = ECRAN + `uniform vec4 uRect;varying vec2 vP;varying vec2 vS;
void main(){vec2 lo=max(uRect.xy,(uVue.xy-uVue.zw-uN.xy)/uN.z),hi=min(uRect.zw,(uVue.xy+uVue.zw-uN.xy)/uN.z);hi=max(hi,lo);vP=mix(lo,hi,position.xy*.5+.5);gl_Position=ecran(vP);vS=gl_Position.xy;}`;
  /* mode 0 : un rendu (cadre uCadre = centre, taille) ; 1 : une petite pièce en boîte ; 2 : le panorama d'une vraie pièce */
  const FS_Q = `uniform sampler2D uImg,uParts,uLoin,uMasque,uMasqueN;uniform vec4 uCadre,uParent,uBoiteM,uNiche,uSouffle[4],uLueur[3];uniform vec3 uN,uLum,uPiece,uEcl;uniform vec2 uDelta,uCam;uniform float uSerre,uD,uMode,uAlpha,uDansParent,uDansNiche,uPlume,uT,uChamp,uSecoue;varying vec2 vP,vS;
vec2 uvDe(vec2 p){
 if(uMode>1.5){vec2 q=(p-uNiche.xy)/max(uNiche.z*.5,uNiche.w*.72)*uChamp;float a=atan(q.x),e=atan(q.y/sqrt(1.+q.x*q.x));return vec2(.5+a/2.617994,.5-e/1.466077);}
 return vec2(.5+(p.x-uCadre.x)/uCadre.z,.5-(p.y-uCadre.y)/uCadre.w);}
float prof(vec2 p){vec2 u=uvDe(p),c=floor(texture2D(uLoin,u).rg*255.+.5);
 if(uMode>1.5){float q=(c.r*16.+floor(c.g/16.))/4095.;float d=1./max(2.*q*q,1e-4);return uD+(1.-1./(1.+max(0.,d-1.2)/4.))*.9;}
 float d=1./max(2.*(c.r*256.+c.g)/65535.,.02);
 if(uMode>.5){vec2 m=(u-.5)*uPiece.xy/uPiece.z;return uD+(d/length(vec3(m,1.))-uPiece.z)*(uCadre.z/uPiece.x);}
 return d/length(vec3((p-uCam)/uD,1.));}
void main(){
 if(uDansParent>.5){vec2 q=vP*uParent.z+uParent.xy;vec2 m=(q-uBoiteM.xy)/uBoiteM.zw;if(m.x<0.||m.x>1.||m.y<0.||m.y>1.||texture2D(uMasque,vec2(m.x,1.-m.y)).r<.5)discard;}
 float a=uAlpha;
 if(uDansNiche>.5){vec2 m=(vP-uNiche.xy)/uNiche.zw+.5;a*=texture2D(uMasqueN,vec2(m.x,1.-m.y)).r;if(a<.004)discard;}
 vec2 p=vP;for(int i=0;i<3;i++){float d=max(prof(p),.3);p=mix(p,vP-uDelta*clamp(1.-uD/d,-1.2,.7),.8);}
 vec2 u=uvDe(p);
 if(uPlume>0.){vec2 e=min(u,1.-u)/uPlume;a*=clamp(min(e.x,e.y),0.,1.);}
 vec3 c=texture2D(uImg,u).rgb;
 if(uMode<1.5){vec3 s=texture2D(uParts,u).rgb;float rr=max(0.,1.-s.r-s.g-s.b);float b=uLum.x,v=uLum.y,l=uLum.z;
  for(int i=0;i<4;i++){vec2 d=vP-uSouffle[i].xy;float q=uSouffle[i].w*exp(-dot(d,d)/(uSouffle[i].z*uSouffle[i].z));b*=1.-.92*q;c*=1.-.45*q;}
  float gl=0.;for(int i=0;i<3;i++){vec2 d=vP-uLueur[i].xy;gl+=uLueur[i].w*exp(-dot(d,d)/(uLueur[i].z*uLueur[i].z));}
  c*=s.r*b+s.g*(v+gl*2.2)+s.b*l+rr;c+=vec3(1.,.72,.3)*gl*.10;}
 else{c*=1.04;
  /* la serre garde ses fers de cuivre verdi devant la vraie verrière */
  if(uSerre>.5){vec2 q=(vP-uNiche.xy)/uNiche.zw;float yc=q.y-.17,r=length(vec2(q.x,max(yc,0.)*uNiche.w/uNiche.z));float f=smoothstep(.014,.006,abs(fract(q.x*5.6+.5)-.5)/5.6*(1.+2.*max(yc,0.)*max(yc,0.)))+smoothstep(.009,.003,abs(q.y-.17))+smoothstep(.009,.003,abs(q.y+.14))+smoothstep(.012,.005,abs(r-.22));
   c=mix(c,vec3(.10,.27,.17)+.22*vec3(.9,.7,.35)*smoothstep(.5,-.5,q.x),clamp(f,0.,1.)*.92);}}
 c*=uEcl;
 /* l'ombre du chambranle : ce qu'on a mis dans une niche est bien au fond */
 if(uDansNiche>.5){vec2 m=(vP-uNiche.xy)/uNiche.zw+.5;m.y=1.-m.y;float o=texture2D(uMasqueN,m+vec2(.045,0.)).r+texture2D(uMasqueN,m-vec2(.045,0.)).r+texture2D(uMasqueN,m-vec2(0.,.06)).r+texture2D(uMasqueN,m+vec2(0.,.03)).r;o*=step(.02,m.x)*.5+.5;c*=.42+.145*o;}
 gl_FragColor=vec4(c,a);}`;
  /* ce qui est en volumes (personnage, train) : uModele mène au repère de la caméra (droite, haut, profondeur) ; le plan de façade est à la distance uD */
  const VS_V = ECRAN + `uniform mat4 uModele;uniform vec2 uCam,uDelta;uniform float uD,uT,uJig;attribute vec3 normale,couleur;attribute vec2 matiere;varying vec3 vC,vN,vL;varying float vM,vW;varying vec2 vP;
void main(){vec3 q=(uModele*vec4(position,1.)).xyz;q.y+=abs(sin(uT*27.))*uJig*.06;vL=position;vN=normalize(mat3(uModele)*normale);vC=couleur;vM=matiere.x;vW=q.z;
 vec2 p=uCam+q.xy*uD/max(q.z,.2)+uDelta*clamp(1.-uD/q.z,-1.2,.7);vP=p;gl_Position=ecran(p);gl_Position.z=clamp(q.z/30.,0.,1.)*2.-1.;}`;
  const FS_V = `uniform sampler2D uLoin,uMasque;uniform vec4 uCadre,uParent,uBoiteM;uniform vec2 uCam;uniform float uD,uCache,uDansParent,uLum;uniform vec3 uCle,uEcl;varying vec3 vC,vN,vL;varying float vM,vW;varying vec2 vP;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float br(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
void main(){
 if(uDansParent>.5){vec2 q=vP*uParent.z+uParent.xy;vec2 m=(q-uBoiteM.xy)/uBoiteM.zw;if(m.x<0.||m.x>1.||m.y<0.||m.y>1.||texture2D(uMasque,vec2(m.x,1.-m.y)).r<.5)discard;}
 if(uCache>.5){vec2 u=vec2(.5+(vP.x-uCadre.x)/uCadre.z,.5-(vP.y-uCadre.y)/uCadre.w),c=floor(texture2D(uLoin,u).rg*255.+.5);float d=1./max(2.*(c.r*256.+c.g)/65535.,.02)/length(vec3((vP-uCam)/uD,1.));if(d<vW-.12)discard;}
 vec3 n=normalize(vN);vec3 v=vec3(0.,0.,-1.);if(dot(n,v)<0.)n=-n;
 float laine=step(1.5,vM)*step(vM,2.5),verni=step(.5,vM)*step(vM,1.5),oeil=step(2.5,vM)*step(vM,3.5),orr=step(3.5,vM);
 vec3 c=vC;float grain=br(vL*70.),maille=sin(vL.y*210.+br(vL*30.)*3.)*sin((vL.x+vL.z)*170.);
 if(laine>.5){n=normalize(n+(vec3(br(vL*90.),br(vL*90.+7.),br(vL*90.+13.))-.5)*.32);c*=.93+.1*grain+.07*maille;}
 if(verni>.5)c*=.93+.12*br(vec3(vL.x*9.,vL.y*60.,vL.z*9.));
 /* la lumière de la pièce : les bougies de la maison (devant lui, un peu à droite), la flamme au sol à gauche, la nuit bleue des fenêtres en liseré */
 vec3 L1=normalize(vec3(.45,.35,.72)),L2=normalize(vec3(-.75,.15,-.25)),L3=normalize(uCle);
 float d1=max(dot(n,L1)*.6+.4,0.),d2=max(dot(n,L2),0.),d3=max(dot(n,L3)*.5+.5,0.);
 vec3 l=vec3(.20,.19,.30)+vec3(1.05,.66,.32)*d1*d1*1.05*uLum+vec3(1.,.55,.22)*d2*.55*uLum+vec3(.55,.5,.62)*d3*.42;
 vec3 col=c*l;
 float fr=pow(1.-max(dot(n,v),0.),3.);col+=vec3(.18,.32,.70)*fr*max(n.y*.5+.5-n.x*.3,0.)*.5+vec3(1.,.62,.28)*fr*max(dot(n,L1),0.)*1.1*uLum;
 if(laine>.5)col+=c*pow(1.-abs(dot(n,v)),2.)*.35;
 vec3 h1=normalize(L1+v),h2=normalize(L2+v),h3=normalize(vec3(-.2,.75,-.62));
 float s=verni*(pow(max(dot(n,h1),0.),60.)*.7+pow(max(dot(n,h3),0.),30.)*.22)+oeil*(pow(max(dot(n,h1),0.),200.)*1.5+pow(max(dot(n,h3),0.),90.)*.8)+orr*(pow(max(dot(n,h1),0.),28.)*.9+pow(max(dot(n,h2),0.),14.)*.5);
 col+=mix(vec3(1.,.86,.62),c*2.2,orr)*s;
 if(orr>.5)col*=.72+.5*br(vec3(n.x*3.,n.y*3.,n.z*3.));
 col=col/(1.+max(col-.72,0.)*.7);gl_FragColor=vec4(col*uEcl,1.);}`;
  /* les lueurs : flammes vives, ampoules, poussières */
  const VS_L = ECRAN + `uniform vec2 uDelta;uniform float uD,uT;attribute vec4 place;attribute vec4 teinte;varying vec2 vQ,vPl;varying vec4 vC;
void main(){float k=1.+.12*sin(uT*11.+place.x*31.)+.08*sin(uT*23.+place.y*17.);vec2 p=place.xy+uDelta*clamp(1.-uD/place.z,-1.2,.7)+position.xy*place.w*k*vec2(1.,teinte.w);vQ=position.xy;vC=vec4(teinte.rgb*k,1.);vPl=p;gl_Position=ecran(p);}`;
  const FS_L = `uniform sampler2D uMasque;uniform vec4 uParent,uBoiteM;uniform float uDansParent,uForce;varying vec2 vQ,vPl;varying vec4 vC;
void main(){if(uDansParent>.5){vec2 q=vPl*uParent.z+uParent.xy;vec2 m=(q-uBoiteM.xy)/uBoiteM.zw;if(m.x<0.||m.x>1.||m.y<0.||m.y>1.||texture2D(uMasque,vec2(m.x,1.-m.y)).r<.5)discard;}
 float a=max(0.,1.-length(vQ));a=a*a*(1.6-.6*a);gl_FragColor=vec4(vC.rgb*a*uForce,1.);}`;
  /* le grand sablier du hall, au milieu de la maison : verre, sable qui coule et qui luit, monture de laiton (dessiné : il vit) */
  const FS_S = `uniform sampler2D uMasque;uniform vec4 uParent,uBoiteM,uPose;uniform float uDansParent,uT,uVif,uFlux;varying vec2 vP;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){if(uDansParent>.5){vec2 q=vP*uParent.z+uParent.xy;vec2 m=(q-uBoiteM.xy)/uBoiteM.zw;if(m.x<0.||m.x>1.||m.y<0.||m.y>1.||texture2D(uMasque,vec2(m.x,1.-m.y)).r<.5)discard;}
 vec2 p=(vP-uPose.xy)/uPose.zw;float x=p.x,y=p.y,ax=abs(x);          /* x : -1 à 1 ; y : 0 (pied) à 1 (tête) */
 float t=(y-.5)/.405,r=.035+.66*pow(max(0.,sin(min(abs(t),1.)*2.45)),.8)*step(abs(t),1.);
 vec4 c=vec4(0.);
 if(abs(t)<1.&&ax<r){float b=ax/r;
  /* le verre : presque rien au milieu, clair sur les bords, deux reflets */
  c=vec4(vec3(.55,.70,.90),.07+.5*pow(b,5.));c.rgb+=vec3(.5,.42,.3)*smoothstep(.09,0.,abs(x/r+.55))*.8+vec3(.3)*smoothstep(.04,0.,abs(x/r-.72));c.a+=.25*smoothstep(.09,0.,abs(x/r+.55));
  /* le sable : un creux en haut, un cône en bas, le filet entre les deux */
  float haut=.5+.22-.06*(1.-b*b),bas=.095+.20+.12*(1.-b)+.008*h(vec2(floor(x*90.),1.));float sable=max(step(.5,y)*step(y,haut),step(y,bas))*step(b,.93);
  float filet=step(ax,.018)*step(y,.5)*uFlux*step(.35,h(vec2(floor(x*200.),floor(y*120.+uT*22.))));sable=max(sable,filet);
  if(sable>.5){float g=h(floor(vec2(x*110.,y*210.)));vec3 s=mix(vec3(.80,.47,.12),vec3(1.,.80,.36),g)*(.85+.45*(1.-b*b));s+=vec3(1.,.8,.4)*step(.965,h(floor(vec2(x*70.,y*140.))+floor(uT*5.)))*.9;c=vec4(s*(1.+.5*uVif),1.);}}
 /* la monture : deux plateaux, quatre colonnes tournées, des boules */
 float laiton=0.;
 if(ax<.86&&(abs(y-.062)<.03||abs(y-.938)<.03))laiton=1.;
 if(ax<.74&&(abs(y-.022)<.022||abs(y-.978)<.022))laiton=1.;
 float col=abs(ax-.76),ep=.038+.022*pow(abs(sin(y*31.)),6.)+.02*exp(-pow((y-.5)*14.,2.));if(col<ep&&y>.06&&y<.94)laiton=1.;
 if(length(vec2((ax-.76)*.45,y-.985))<.026||length(vec2(x*.5,y-1.012))<.03)laiton=1.;
 if(laiton>.5){float q=ax<.74&&(y<.1||y>.9)?x/.86:(ax-.76)/max(ep,.04);float l=.45+.55*max(0.,1.-pow(q+.35,2.))+.35*pow(max(0.,1.-abs(q+.45)*3.),2.);c=vec4(vec3(.72,.48,.16)*l+vec3(.4,.32,.18)*pow(max(0.,1.-abs(q+.45)*4.),3.),1.);}
 /* sa lueur tout autour */
 float lu=exp(-dot(vec2(x*.9,(y-.34)*2.2),vec2(x*.9,(y-.34)*2.2))*1.3)*(.16+.3*uVif);
 gl_FragColor=vec4(c.rgb*c.a+vec3(1.,.66,.24)*lu,c.a);}`;
  /* se retourner : le mur de la petite salle, et dans sa fenêtre, l'œil */
  const VS_D = `uniform vec4 uCouvre;uniform float uGlisse;varying vec2 vU;void main(){vU=position.xy*uCouvre.xy+vec2(.5,.5)+uCouvre.zw;vU.y=1.-vU.y;gl_Position=vec4(position.x+uGlisse,position.y,0.,1.);}`;
  const FS_D = `uniform sampler2D uImg,uLoin,uSalle;uniform float uT,uCligne,uForme;uniform vec2 uVise,uDec;uniform vec3 uIris,uEcl;varying vec2 vU;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return br(p)*.55+br(p*2.1)*.28+br(p*4.3)*.17;}
vec3 oeil(vec2 p){float L=2.3,x=p.x/L,q=max(0.,1.-x*x),o=1.-uCligne;float haut=mix(-.46,1.22,o)*q+.05*x,bas=-.88*q*(.9+.1*o)+.07*x*x;
 /* la peau : grain, rougeurs, taches de rousseur, et la lumière d'une bougie qui vient de la gauche */
 float pore=fbm(p*11.),grand=fbm(p*1.6+3.);vec3 peau=mix(vec3(.66,.40,.31),vec3(.86,.62,.49),grand);peau*=.9+.2*pore;
 peau=mix(peau,vec3(.86,.40,.36),.4*exp(-dot(p-vec2(-2.,-1.45),p-vec2(-2.,-1.45))*1.1)+.4*exp(-dot(p-vec2(2.,-1.45),p-vec2(2.,-1.45))*1.1));
 {vec2 g=floor(p*6.5),f=fract(p*6.5)-vec2(.3+.4*h(g+3.),.3+.4*h(g+7.));peau*=1.-.16*step(.86,h(g))*smoothstep(.24,.05,length(f))*smoothstep(2.2,.7,abs(p.y+1.25));}
 float pli=haut+.36*q+.08+.12*(1.-o);
 peau*=1.-.36*exp(-pow((p.y-pli)*7.,2.))*smoothstep(1.15,.7,abs(x));peau*=1.+.18*exp(-pow((p.y-pli+.22)*5.,2.))*q;
 peau*=1.-.22*smoothstep(1.5,0.,length((p-vec2(sign(p.x)*2.55,.55))*vec2(1.2,1.)));
 peau*=1.-.2*exp(-pow((p.y-(bas-.34))*4.2,2.))*q;peau*=1.+.12*exp(-pow((p.y-(bas-.16))*8.,2.))*q;
 float sy=p.y-(2.0+.45*(1.-x*x*.9)+o*.1);float so=smoothstep(.30,.06,abs(sy+(br(vec2(p.x*26.+p.y*9.,p.y*2.))-.5)*.28))*smoothstep(1.3,.8,abs(x));peau=mix(peau,vec3(.30,.16,.09)*(1.+br(p*30.)),so*.9);
 vec3 c=peau;float dedans=smoothstep(-.01,.04,haut-p.y)*smoothstep(-.01,.04,p.y-bas)*step(abs(x),1.);
 if(dedans>0.){vec3 s=vec3(.93,.90,.88)*(1.-.34*x*x*x*x);
  s=mix(s,vec3(.80,.42,.40),smoothstep(.55,1.,abs(x))*.4+smoothstep(.72,.9,br(p*vec2(9.,22.)))*smoothstep(.4,1.,abs(x))*.35);
  s*=1.-.55*exp(-(haut-p.y)*2.6);
  vec2 d=p-uVise-vec2(0.,.06);float rr=length(d),an=atan(d.y,d.x);
  if(rr<1.04){
   /* l'iris : des fibres fines, une collerette d'or autour de la pupille, un anneau sombre au bord, plus clair en bas (la lumière le traverse) */
   float fib=br(vec2(an*22.,rr*2.4))*.5+br(vec2(an*55.,rr*7.))*.5;
   vec3 i=mix(uIris*1.9,uIris*.62,smoothstep(.45,.95,rr));i*=.62+.76*fib;
   float coll=.60+.07*br(vec2(an*9.,1.));i=mix(i,vec3(.98,.66,.20)*(.7+.6*fib),smoothstep(coll+.08,coll-.14,rr)*.85);
   i+=uIris*.55*smoothstep(.05,0.,abs(rr-coll-.03))*(.5+fib);
   i*=1.-.75*smoothstep(.84,1.01,rr);i*=1.+.65*smoothstep(-.1,-.85,d.y)*(1.-smoothstep(.82,1.,rr))*smoothstep(.45,.7,rr);
   float pup=.40+.012*sin(uT*.8);i=mix(i,vec3(.012,.008,.016),smoothstep(pup+.025,pup-.015,rr));
   /* dans l'iris, net : la petite salle qu'il regarde, dans une baie en arc, et le dos du petit personnage devant sa maison */
   vec2 k=(d-vec2(.30,-.30))/vec2(.40,.34);float baie=max(abs(k.x),-k.y);baie=k.y>0.?length(k):baie;
   if(baie<1.06){vec2 ur=vec2(.5,.50)+k*vec2(.27,-.23)*(1.+.12*dot(k,k));vec3 sal=texture2D(uSalle,ur).rgb;sal=pow(sal,vec3(.85))*1.25;
    vec2 t=k-vec2(-.52,-.40);float perso=max(smoothstep(.22,.18,length(t)),max(smoothstep(.31,.27,length((t+vec2(0.,.42))*vec2(1.,.9))),smoothstep(.09,.06,length(t-vec2(0.,.25)))));
    sal=mix(sal,vec3(.035,.02,.03),perso);sal+=vec3(1.,.62,.25)*smoothstep(.04,0.,abs(length(t)-.2))*step(0.,t.x+t.y)*.7;
    i=mix(i,sal*.92+i*.12,smoothstep(1.,.9,baie));i+=vec3(1.,.82,.52)*smoothstep(.06,0.,abs(baie-1.))*.22;}
   s=mix(s,i,smoothstep(1.04,.98,rr));}
  vec2 g=d-vec2(-.36,.38);float f=smoothstep(.2,.17,max(abs(g.x)*1.35+g.y*g.y,abs(g.y)))*step(.018,abs(g.x))*step(.018,abs(g.y));s=mix(s,vec3(1.,.97,.9),f*.85);
  vec2 g2=d-vec2(.42,.22);s+=vec3(1.,.66,.28)*exp(-dot(g2,g2)*160.)*(1.+.2*sin(uT*9.));
  s+=vec3(.5,.55,.7)*exp(-pow((p.y-bas-.09)*26.,2.))*q*.4;c=mix(c,s,dedans);}
 /* les paupières : leur bord, la ligne humide en bas, la caroncule au coin, les cils */
 float bord=exp(-pow((p.y-haut)*14.,2.))*step(abs(x),1.02);c=mix(c,vec3(.24,.10,.08),bord*.85);
 float ligne=exp(-pow((p.y-bas+.03)*20.,2.))*step(abs(x),.98);c=mix(c,vec3(.80,.45,.42),ligne*.8);c+=vec3(1.,.9,.8)*exp(-pow((p.y-bas)*48.,2.))*smoothstep(.4,.9,br(vec2(p.x*7.,1.)))*step(abs(x),.9)*.55;
 {vec2 k=(p-vec2(-L*.9*sign(uDec.x+.001),bas*0.))*vec2(3.4,6.);c=mix(c,vec3(.78,.36,.36),smoothstep(1.,.5,length(k))*dedans);}
 for(int k=0;k<2;k++){float fk=float(k);float cx=p.x*(8.5+fk*3.)+(p.y-haut)*(-x*6.)+fk*.47;float lg=.34+.16*br(vec2(floor(cx),fk));float cil=smoothstep(.30,.05,abs(fract(cx)-.5+(p.y-haut)*(p.y-haut)*x*3.))*step(haut-.02,p.y)*smoothstep(lg*q+.12,0.,p.y-haut)*step(abs(x),.99);c=mix(c,vec3(.10,.05,.04),cil*.9);}
 float cxb=p.x*15.+(bas-p.y)*x*14.;float cilb=smoothstep(.15,.03,abs(fract(cxb)-.5))*step(p.y,bas-.01)*smoothstep(.11*q,0.,bas-p.y)*step(abs(x),.85);c=mix(c,vec3(.24,.12,.09),cilb*.4);
 float bougie=.62+.62*smoothstep(4.5,-2.5,p.x+p.y*.35)*(1.+.04*sin(uT*9.)+.03*sin(uT*23.));c*=vec3(1.12,.92,.78)*bougie;c+=vec3(.05,.09,.2)*smoothstep(.5,3.,p.x)*(1.-dedans*.6);
 return c;}
void main(){vec2 cc=floor(texture2D(uLoin,vU).rg*255.+.5);float d=1./max(2.*(cc.r*256.+cc.g)/65535.,.001);
 vec3 c=texture2D(uImg,vU).rgb;
 if(d>20.&&abs(vU.x-.5)>.37)c=vec3(.006,.012,.028);else if(d>20.){vec2 p=(vU-vec2(.5,.44))*vec2(1.,-1./uForme)*10.6;c=oeil(p);
  /* l'ombre du cadre sur la peau, et le reflet de la vitre */
  float om=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*.012;vec2 t=floor(texture2D(uLoin,vU+o).rg*255.+.5);om+=step(1./max(2.*(t.r*256.+t.g)/65535.,.001),20.);}c*=1.-om*.13;c+=vec3(.05,.07,.13)*smoothstep(.09,0.,abs(vU.x+vU.y*.5-.72))+vec3(.03,.04,.08)*smoothstep(.03,0.,abs(vU.x+vU.y*.5-.85));}
 gl_FragColor=vec4(c*uEcl,1.);}`;

  /* ---------- textures et objets ---------- */
  const image = (s) => new Promise((ok) => { if (!s) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  function texture(g, im, o = {}) {
    const T = r.THREE; if (!im) return g.vide;
    const t = new T.Texture(im); t.flipY = false; t.needsUpdate = true;
    if (o.dist) { t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; } else if (o.net) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } else { t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; }
    g.textures.push(t); return t;
  }
  /* le contour d'une niche, en noir et blanc, dans sa boîte */
  function masque(g, c) {
    const T = r.THREE, cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.beginPath(); c.poly.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] - c.x0) / c.w * 256, (c.y1 - p[1]) / c.h * 256)); x.closePath(); x.fill();
    const t = new T.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; g.textures.push(t); return t;
  }
  function volumes(T, lot, mat) {
    const g = new T.BufferGeometry(), a = (n, d, t) => g.setAttribute(n, new T.Float32BufferAttribute(d, t));
    a('position', lot.p, 3); a('normale', lot.n, 3); a('couleur', lot.c, 3); a('matiere', lot.e.filter((_, i) => i % 2 === 0).flatMap((v) => [v, 0]), 2); const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }
  /* des lueurs : [u, v, profondeur, taille, r, v, b, allongement] */
  function lueurs(T, mat, n) {
    const pos = new Float32Array(n * 12), place = new Float32Array(n * 16), teinte = new Float32Array(n * 16), idx = [], coins = [-1, -1, 1, -1, 1, 1, -1, 1];
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) pos.set([coins[k * 2], coins[k * 2 + 1], 0], (i * 4 + k) * 3); const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('place', new T.BufferAttribute(place, 4)); g.setAttribute('teinte', new T.BufferAttribute(teinte, 4)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.frustumCulled = false;
    m.poser = (i, l) => { for (let k = 0; k < 4; k++) { place.set([l[0], l[1], l[2], l[3]], (i * 4 + k) * 4); teinte.set([l[4], l[5], l[6], l[7] || 1], (i * 4 + k) * 4); } };
    m.fin = () => { g.attributes.place.needsUpdate = true; g.attributes.teinte.needsUpdate = true; };
    return m;
  }

  /* ---------- la scène ---------- */
  function construire(g) {
    const T = r.THREE, I = PO.hote.images, P = I.plan; PO.regler(P);
    g.vide = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); g.vide.needsUpdate = true; g.textures.push(g.vide);
    const V2 = () => new T.Vector2(), V3 = (a = 0, b = 0, c = 0) => new T.Vector3(a, b, c), V4 = () => new T.Vector4();
    const U = g.U = { uN: { value: V3(0, 0, 1) }, uVue: { value: V4() }, uGlisse: { value: 0 }, uT: { value: 0 }, uD: { value: P.camera.dist }, uCam: { value: new T.Vector2(P.camera.pos[1], P.camera.pos[2]) }, uDelta: { value: V2() }, uDansParent: { value: 0 }, uParent: { value: V4() }, uBoiteM: { value: V4() }, uMasque: { value: g.vide }, uEcl: { value: V3(1, 1, 1) } };
    const matiere = (vs, fs, u, o) => { const m = new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, u), vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, side: T.DoubleSide }, o)); g.matieres.push(m); return m; };
    g.cam = new T.Camera();
    /* une seule feuille, réglée à chaque dessin */
    const q = g.q = { uRect: { value: V4() }, uCadre: { value: V4() }, uImg: { value: g.vide }, uParts: { value: g.vide }, uLoin: { value: g.vide }, uMasqueN: { value: g.vide }, uNiche: { value: V4() }, uPiece: { value: V3() }, uLum: { value: V3(1, 1, 1) }, uSouffle: { value: [V4(), V4(), V4(), V4()] }, uLueur: { value: [V4(), V4(), V4()] }, uMode: { value: 0 }, uAlpha: { value: 1 }, uDansNiche: { value: 0 }, uPlume: { value: 0 }, uSerre: { value: 0 }, uChamp: { value: 1 }, uSecoue: { value: 0 } };
    g.scQ = new T.Scene(); const feuille = new T.Mesh(new T.PlaneGeometry(2, 2), g.matQ = matiere(VS_Q, FS_Q, q, { transparent: true })); feuille.frustumCulled = false; g.scQ.add(feuille);
    /* les volumes */
    const v = g.v = { uModele: { value: new T.Matrix4() }, uLoin: { value: g.vide }, uCadre: { value: V4() }, uCache: { value: 0 }, uLum: { value: 1 }, uCle: { value: V3(0, 1, -.4) }, uJig: { value: 0 } };
    g.matV = matiere(VS_V, FS_V, v, { depthTest: true, depthWrite: true });
    const av = g.avatar, groupe = (f, fin) => { PO.finesse = fin; const S = new PO.Lot(); f(S); PO.finesse = 1; return volumes(T, S, g.matV); };
    const deux = (f) => { const s = new T.Scene(), a = groupe(f, 1), b = groupe(f, .36); s.add(a, b); s.fin = a; s.loin = b; return s; };
    g.corps = deux((S) => { PO.corps(S, av); PO.pile(S); }); g.bougeoir = deux(PO.bougeoir); g.tete = deux((S) => PO.tete(S, av)); g.chat = deux(PO.chat); g.train = deux(PO.train);
    /* le sablier */
    g.sabU = { uRect: { value: V4() }, uPose: { value: V4() }, uVif: { value: 0 }, uFlux: { value: 1 } };
    g.scS = new T.Scene(); const sab = new T.Mesh(new T.PlaneGeometry(2, 2), g.matS = matiere(VS_Q, FS_S, g.sabU, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); sab.frustumCulled = false; g.scS.add(sab);
    /* les lueurs */
    g.matL = matiere(VS_L, FS_L, { uForce: { value: 1 } }, { transparent: true, blending: T.AdditiveBlending });
    g.scL = new T.Scene(); g.lue = lueurs(T, g.matL, 96); g.scL.add(g.lue);
    /* les quatre bougies que l'on souffle, au bord de la commode : leur place dans le plan de façade */
    const c = P.camera.pos; g.flammes = P.flammes.map((f) => ({ ...f, t: Math.min(f.t, .06) }));
    g.bougies = PO.CHANDELLES.map((w) => { const e = P.camera.dist / (c[0] - w[0]); return { w, p: [c[1] + (w[1] - c[1]) * e, c[2] + (w[2] + .29 - c[2]) * e, c[0] - w[0]] }; });
    /* l'œil */
    g.dosU = { uCouvre: { value: V4() }, uImg: { value: g.vide }, uSalle: { value: g.vide }, uCligne: { value: 0 }, uForme: { value: 1.75 }, uVise: { value: V2() }, uDec: { value: V2() }, uIris: { value: V3(.20, .50, .42) }, uLoin: { value: g.vide } };
    g.scD = new T.Scene(); const d = new T.Mesh(new T.PlaneGeometry(2, 2), matiere(VS_D, FS_D, g.dosU)); d.frustumCulled = false; g.scD.add(d);
    /* les images : calques de la salle, petites pièces, vraies pièces ; chacune arrive quand elle est prête */
    g.calques = {}; g.contenus = {}; g.masques = {};
    /* le lanternon : une baie en anse, pas un rectangle */
    { const o = PO.case('observatoire'); o.poly = [[o.x0, o.y0], [o.x1, o.y0]]; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI; o.poly.push([o.x + Math.cos(a) * o.w / 2, o.y0 + o.h * .62 + Math.sin(a) ** .6 * o.h * .38]); } }
    { const o = PO.case('verriere'), r = o.w * .44, bas = o.y0 + o.h * .04, cote = o.y1 - r - .04; o.poly = [[o.x - r, bas], [o.x + r, bas]]; for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI; o.poly.push([o.x + Math.cos(a) * r, cote + Math.sin(a) * r]); } }
    for (const c of PO.CASES) g.masques[c.id] = masque(g, c);
    const charger = async (d, o) => { const [a, b, c] = await Promise.all([image(d.img), image(d.parts), image(d.loin)]); if (G !== g || !a) return null; g.J.demander(); return Object.assign({ img: texture(g, a, o), parts: texture(g, b, { net: 1 }), loin: texture(g, c, { dist: 1 }) }, o); };
    const promesses = [];
    for (const [n, d] of Object.entries(I.calques)) promesses.push(charger(d).then((t) => { if (t) g.calques[n] = Object.assign(t, { cadre: P.cadres[n] }); }));
    for (const n of BOITES.concat('dos')) { const d = (I.pieces || {})[n]; if (d) promesses.push(charger(d).then((t) => { if (t) g.contenus[n] = Object.assign(t, { mode: 1, w: d.w, h: d.h, dist: d.dist }); })); }
    for (const n of FINIES) { const d = (PO.hote.vues || {})[n]; if (d) promesses.push(charger({ img: d.pano, loin: d.loin }).then((t) => { if (t) g.contenus[n] = Object.assign(t, { mode: 2, champ: Math.tan(d.champ * Math.PI / 180) * .95 }); })); }
    g.pret = Promise.all(promesses);
  }

  /* ---------- le dessin ---------- */
  const niveau = (i) => { const K = PO.K, q = Math.pow(K, i), m = (1 - q) / (1 - K); return { s: q, x: PO.JEU.x * m, y: PO.JEU.y * m }; };
  /* un point d'un niveau sur l'écran, en points de la page */
  function ecran(g, p, i = 0) { const N = niveau(i), V = g.vue; return [((p[0] * N.s + N.x - V.x) / V.w + 1) / 2 * g.J.L, (1 - (p[1] * N.s + N.y - V.y) / V.h) / 2 * g.J.H]; }
  function regler(g) {
    const f = g.visite.f, a = g.visite.a, trem = g.etat.v.secousse * f.w * .012;
    g.vue = { x: f.cx + Math.sin(g.t * 47) * trem, y: f.cy + Math.cos(g.t * 53) * trem, w: f.w, h: f.w / a };
    g.U.uVue.value.set(g.vue.x, g.vue.y, g.vue.w, g.vue.h); g.U.uT.value = g.t % 600;
  }
  function feuille(g, t, o) {
    const q = g.q, c = o.cadre;
    q.uImg.value = t.img; q.uParts.value = t.parts; q.uLoin.value = t.loin; q.uMode.value = o.mode || 0; q.uAlpha.value = o.alpha === undefined ? 1 : o.alpha; q.uPlume.value = o.plume || 0;
    q.uCadre.value.set(c[0], c[1], c[2], c[3]); q.uRect.value.set(o.rect[0], o.rect[1], o.rect[2], o.rect[3]); q.uDansNiche.value = o.niche ? 1 : 0;
    if (o.niche) { const n = o.niche; q.uMasqueN.value = g.masques[n.id]; q.uNiche.value.set(n.x, n.y, n.w, n.h); }
    g.matQ.uniformsNeedUpdate = true; g.J.rendu.render(g.scQ, g.cam);
  }
  function dessiner(J) {
    const g = G, R = J.rendu, U = g.U, q = g.q, V = g.visite, E = g.etat, P = PO.plan;
    regler(g); const vue = g.vue, K = PO.K, s0 = PO.salle(V.a), u = V.u();
    R.autoClear = false; R.setClearColor(0x05040c, 1); R.clear();
    const k = lisse(g.dos_); g.glisse = -2.05 * k; U.uGlisse.value = g.glisse;
    const J_ = PO.case('jeu'); let vus = 0;
    if (k < 1) for (let i = 0; i <= 4; i++) {
      const N = niveau(i), large = P.image.w * N.s / (2 * vue.w) * J.L; if (large < 4) break;
      /* rien à dessiner si ce niveau est hors de l'écran */
      const x0 = (P.image.c[0] - P.image.w / 2) * N.s + N.x, y0 = (P.image.c[1] - P.image.h / 2) * N.s + N.y; if (x0 > vue.x + vue.w || x0 + P.image.w * N.s < vue.x - vue.w || y0 > vue.y + vue.h || y0 + P.image.h * N.s < vue.y - vue.h) continue;
      vus++;
      const d = V.prof + i, va = PO.variante(d);
      U.uN.value.set(N.x, N.y, N.s); U.uDansParent.value = i ? 1 : 0;
      if (i) { U.uParent.value.set(PO.JEU.x, PO.JEU.y, K, 0); U.uBoiteM.value.set(J_.x0, J_.y0, J_.w, J_.h); U.uMasque.value = g.masques.jeu; }
      /* le relief : la tête qui bouge ; un niveau plus petit bouge d'autant moins (f = K^(i−u), au plus 1) : continu d'un étage à l'autre */
      const f = Math.min(1, Math.pow(K, i - u)), dx = g.tete3[0] * f * 2 * vue.w / N.s, dy = g.tete3[1] * f * 2 * vue.w / N.s; U.uDelta.value.set(dx, dy);
      /* les lumières de ce niveau */
      const b = [E.lire('b0', d), E.lire('b1', d), E.lire('b2', d), E.lire('b3', d)], fl = 1 + .035 * Math.sin(g.t * 9) + .025 * Math.sin(g.t * 23);
      q.uLum.value.set(fl, 1, 1); b.forEach((on, j) => { const p = g.bougies[j].p; q.uSouffle.value[j].set(p[0], p[1] + .15, 1.35, 1 - on); });
      q.uLueur.value[0].set(P.sablier[0], P.sablier[1], .45, E.lire('sablier', d)); q.uLueur.value[1].set(P.rosace[0], P.rosace[1], .35, va === 'rosace' ? .8 : 0); q.uLueur.value[2].set(PO.case('cuisine').x, PO.case('cuisine').y0 + .2, .5, g.feu);
      U.uEcl.value.set(1, 1, 1); if (va === 'bleue') U.uEcl.value.set(.90, .97, 1.10);
      /* 1. la salle, de la moins fine à la plus fine */
      const plein = (n, plume) => { const t = g.calques[n]; if (!t) return; const c = t.cadre; feuille(g, t, { cadre: [c.c[0], c.c[1], c.w, c.h], rect: [c.c[0] - c.w / 2, c.c[1] - c.h / 2, c.c[0] + c.w / 2, c.c[1] + c.h / 2], plume }); };
      plein('a0', 0);
      const gros = (c) => c.w * N.s / (2 * vue.w) * J.L;
      if (P.image.w * N.s / (2 * vue.w) * J.L > 2048 * 1.15) { plein('maison', .05); plein('a1', .06); plein('a2', .06); }
      /* 2. dans les niches */
      g.couvert = {};
      /* le hall : la même maison rendue de plus près (avant les niches, qu'il recouvrirait) */
      { const h = g.calques['n-hall'], c = PO.case('hall'), part = c.h * N.s / (2 * vue.h); if (h && part > .3) { const a = h.cadre; feuille(g, h, { cadre: [a.c[0], a.c[1], a.w, a.h], rect: [a.c[0] - a.w / 2, a.c[1] - a.h / 2, a.c[0] + a.w / 2, a.c[1] + a.h / 2], plume: .08, alpha: lisse((part - .3) / .3) }); } }
      for (const c of PO.CASES) {
        if (c.id === 'jeu') continue;
        const x = c.x * N.s + N.x, y = c.y * N.s + N.y; if (Math.abs(x - vue.x) > vue.w + c.w * N.s / 2 || Math.abs(y - vue.y) > vue.h + c.h * N.s / 2) continue;
        const t = g.contenus[c.id], part = c.h * N.s / (2 * vue.h);
        if (c.id === 'hall') continue;
        if (!t || gros(c) < 3) continue;
        const rect = [c.x0, c.y0, c.x1, c.y1], niche = c;
        if (t.mode === 1) {
          const e = Math.max(c.w / t.w, c.h / t.h);
          q.uPiece.value.set(t.w, t.h, t.dist); const eteinte = c.id === 'chambre' && i === 0 && !g.lampeOn; if (eteinte) U.uEcl.value.set(.58, .6, .86);
          q.uLueur.value[2].set(c.x, c.y0 + c.h * .3, c.w * .35, c.id === 'cuisine' ? g.feu : 0);
          const sauve = q.uSouffle.value.map((v) => v.w); q.uSouffle.value.forEach((v) => { v.w = 0; });
          g.couvert[c.id] = 1; feuille(g, t, { mode: 1, cadre: [c.x, c.y, t.w * e, t.h * e], rect, niche });
          q.uSouffle.value.forEach((v, j) => { v.w = sauve[j]; }); U.uEcl.value.set(1, 1, 1); if (va === 'bleue') U.uEcl.value.set(.90, .97, 1.10);
        } else {
          const al = lisse((part - .3) / .4); g.couvert[c.id] = al; if (al > .004) { q.uChamp.value = t.champ; q.uSerre.value = c.id === 'verriere' ? 1 : 0; feuille(g, t, { mode: 2, cadre: [c.x, c.y, c.w, c.h], rect, niche, alpha: al }); }
        }
      }
      sablierDe(g, i, d);
      /* 3. en vrai : le train, le personnage */
      volumesDe(g, i, N, d, va, large);
      /* 4. les flammes, les ampoules, les poussières */
      lueursDe(g, i, d, va, b);
    }
    U.uEcl.value.set(1, 1, 1);
    if (k > 0) retourne(g, k);
    g.vuNiveaux = vus;
  }
  /* son pied sur le parquet du hall ; il bouge avec la tête comme ce qui est un peu derrière la façade */
  function sablierDe(g, i, d) {
    const c = PO.case('hall'), w = c.w * .25, h = c.h * .62, D = g.U.uD.value, par = Math.min(.7, 1 - D / (D + .55)), x = c.x + g.U.uDelta.value.x * par, y = c.y0 + c.h * .07 + g.U.uDelta.value.y * par;
    const u = g.sabU; u.uPose.value.set(x, y, w, h); u.uRect.value.set(x - w * 1.6, y - h * .08, x + w * 1.6, y + h * 1.08); const vif = g.etat.lire('sablier', d); u.uVif.value = vif; u.uFlux.value = 1;
    g.matS.uniformsNeedUpdate = true; g.J.rendu.render(g.scS, g.cam);
  }
  const M4 = () => new r.THREE.Matrix4();
  /* du repère du modèle (droite, haut, vers nous) à celui de la caméra (droite, haut, profondeur) */
  function place(m, rx, u, d, s, ry = 0, rxr = 0, rz = 0) {
    const T = r.THREE, rot = M4().makeRotationFromEuler(new T.Euler(rxr, ry, rz, 'YXZ'));
    m.set(s, 0, 0, rx, 0, s, 0, u, 0, 0, -s, d, 0, 0, 0, 1); return m.multiply(rot);
  }
  /* le détail suit la taille à l'écran, jamais le rang du niveau : au rebouclage rien ne change */
  function montrer(g, sc, i, large) { sc.fin.visible = large > g.J.L * .85; sc.loin.visible = !sc.fin.visible; g.matV.uniformsNeedUpdate = true; g.J.rendu.render(sc, g.cam); }
  function volumesDe(g, i, N, d, va, large) {
    const P = PO.plan, cam = P.camera.pos, v = g.v, R = g.J.rendu, E = g.etat;
    if (P.image.w * N.s / (2 * g.vue.w) * g.J.L < 40) return;
    v.uJig.value = E.lire('secousse', d); v.uLum.value = .55 + .45 * (E.lire('b0', d) + E.lire('b1', d) + E.lire('b2', d) + E.lire('b3', d)) / 4;
    R.clearDepth();
    g.bougies.forEach((f) => { const w = f.w; place(v.uModele.value, w[1] - cam[1], w[2] - cam[2], cam[0] - w[0], 1); montrer(g, g.bougeoir, i, large); });
    /* le train suit sa voie à travers la maison, et se cache derrière elle */
    const t = E.lire('train', d) % 1, voie = g.voie;
    if (voie.length > 1) {
      const j = (t === 0 ? .52 : (t + .52) % 1) * (voie.length - 1), a = voie[Math.floor(j)], b = voie[Math.min(voie.length - 1, Math.floor(j) + 1)], w = j % 1, p = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
      const e = p[2] / P.camera.dist, cap = b[0] >= a[0] ? 0 : Math.PI;
      place(v.uModele.value, (p[0] - cam[1]) * e, (p[1] - cam[2]) * e - .02, p[2], .68, cap);
      const a0 = g.calques.a0; if (a0) { v.uCache.value = 1; v.uLoin.value = a0.loin; const c = a0.cadre; v.uCadre.value.set(c.c[0], c.c[1], c.w, c.h); }
      g.trainPos = [p[0], p[1] + .06]; montrer(g, g.train, i, large); v.uCache.value = 0;
    }
    /* le personnage, assis sur son coussin, regarde la maison ; il fait nos gestes, un peu plus tard */
    const Q = PO.PERSO, rx = Q[1] - cam[1], dd = cam[0] - Q[0], h = g.suit, s = PO.ECHELLE;
    place(v.uModele.value, rx, Q[2] - cam[2], dd, s, -.22); montrer(g, g.corps, i, large);
    const regard = va === 'regard' ? 1.15 : 0, part = i === 0 ? g.adieu : 0;
    place(v.uModele.value, rx + h[0] * .09 * s, Q[2] - cam[2] + .63 * s, dd + h[2] * .12 * s, s * 1.06, -h[0] * .55 - .2 + regard + part * 2.5, h[1] * .4 - .02, -h[0] * .3); montrer(g, g.tete, i, large);
    if (va === 'chat' || va === 'chaussette') { place(v.uModele.value, rx + 1.15, Q[2] - cam[2], dd + .2, s, .5); montrer(g, g.chat, i, large); }
  }
  function lueursDe(g, i, d, va, b) {
    const L = g.lue, P = PO.plan; let n = 0; const poser = (l) => { if (n < 96) L.poser(n++, l); };
    for (const f of g.flammes) {
      if (PO.CASES.some((c) => (g.couvert[c.id] || 0) > .3 && dedans(f.p, c.poly))) continue;   // la flamme est derrière ce qu'on a mis dans la niche
      const t = Math.max(.012, f.t * .45);
      poser([f.p[0], f.p[1] + t * .8, f.p[2], t * .8, 1.15, .82, .45, 1.9]); poser([f.p[0], f.p[1] + t, f.p[2], t * 4, .24, .15, .07, 1]);
    }
    g.bougies.forEach((f, j) => { if (!b[j]) return; const c = va === 'bleue' && j === 0 ? [.45, .7, 1.4] : [1.2, .86, .46]; poser([f.p[0], f.p[1] + .035, f.p[2], .03, ...c, 2]); poser([f.p[0], f.p[1] + .04, f.p[2], .24, c[0] * .26, c[1] * .17, c[2] * .09, 1]); });
    const gu = g.etat.lire('guirlande', d), vive = g.t - g.tGuirlande < 2.5;
    P.guirlande.forEach((p, k) => { if (!gu || k % 1) return; const o = vive ? .6 + .8 * Math.max(0, Math.sin(k * .5 - g.t * 9)) : .55 + .18 * Math.sin(g.t * 2.3 + k * 1.7); poser([p[0], p[1], p[2], .05, .5 * o, .34 * o, .13 * o, 1]); });
    /* les poussières géantes, au ras de l'objectif */
    for (let k = 0; k < 14; k++) { const a = k * 2.399, x = ((k * .381 + g.t * .008 * (1 + k % 3)) % 1) * 7 - 3.5, y = .6 + ((k * .618 + g.t * .005) % 1) * 4; poser([x + Math.sin(g.t * .3 + a) * .1, y, P.camera.dist * (.72 + (k % 4) * .06), .012 + (k % 5) * .006, .34, .27, .15, 1]); }
    for (; n < 96; n++) L.poser(n, [0, 0, 1, 0, 0, 0, 0, 1]);
    L.fin(); g.matL.uniformsNeedUpdate = true; g.J.rendu.render(g.scL, g.cam);
  }
  /* se retourner : la vue glisse, et derrière nous, le mur de la petite salle et sa fenêtre */
  function retourne(g, k) {
    const t = g.contenus.dos, J = g.J; if (!t) return;
    const a = J.L / J.H, forme = t.w / t.h, ex = Math.min(1, a / forme), ey = Math.min(1, forme / a), dec = [g.tx * .012, -g.ty * .01];
    g.U.uGlisse.value = 2.05 * (1 - k); g.dosU.uCouvre.value.set(ex * .485, ey * .485, dec[0], dec[1]); g.dosU.uImg.value = t.img; g.dosU.uLoin.value = t.loin; g.dosU.uForme.value = forme;
    g.dosU.uSalle.value = g.calques.a0 ? g.calques.a0.img : g.vide; g.dosU.uVise.value.set(g.vise[0], g.vise[1]);
    J.rendu.render(g.scD, g.cam);
    /* le personnage, vu de face, entre nous et la fenêtre */
    const D = g.U.uD.value, cam = g.U.uCam.value, vue = g.U.uVue.value, sauve = [D, cam.x, cam.y, vue.x, vue.y, vue.z, vue.w];
    g.U.uD.value = t.dist; cam.set(0, 0); vue.set(0, 0, t.w / 2 * Math.min(1, a / forme), t.w / 2 / a * Math.min(1, a / forme)); g.U.uN.value.set(0, 0, 1); g.U.uDansParent.value = 0; g.U.uDelta.value.set(0, 0);
    J.rendu.clearDepth(); g.v.uJig.value = 0; g.v.uLum.value = 1;
    const x = t.w * .28, y = -t.h / 2 + .2, d = t.dist * .74, s = 1.15;
    place(g.v.uModele.value, x, y, d, s, Math.PI - .35); montrer(g, g.corps, 0, 9e9);
    place(g.v.uModele.value, x, y + .63 * s, d, s * 1.06, Math.PI - .45 - g.suit[0] * .5, -g.suit[1] * .35 - .05, g.suit[0] * .3); montrer(g, g.tete, 0, 9e9);
    g.U.uD.value = sauve[0]; cam.set(sauve[1], sauve[2]); vue.set(sauve[3], sauve[4], sauve[5], sauve[6]);
  }

  /* ---------- les sons ---------- */
  const S = {
    note: (f, d, v, forme, f2) => JX.son.note({ f, f2, d, v, forme }), bruit: (o) => JX.son.bruit(o),
    tinte: (n = 5) => { for (let i = 0; i < n; i++) setTimeout(() => G && S.note([1568, 1760, 2093, 2349, 2637][(i * 3 + n) % 5], .5, .045, 'sine'), i * 65); },
    souffle: () => S.bruit({ f: 900, q: .7, d: .35, v: .18, type: 'bandpass', f2: 300, attaque: .04 }), allume: () => { S.bruit({ f: 3000, q: 1, d: .12, v: .08, type: 'highpass' }); S.note(660, .25, .05, 'triangle', 990); },
    sifflet: () => { S.note(880, .5, .07, 'triangle', 930); S.note(1108, .5, .05, 'triangle', 1170); for (let i = 0; i < 22; i++) setTimeout(() => G && S.bruit({ f: 1500, q: 2, d: .07, v: .05, type: 'bandpass' }), 500 + i * 260); },
    bois: (f = 180) => S.note(f, .09, .12, 'triangle', f * .6), pas: () => { for (let i = 0; i < 4; i++) setTimeout(() => G && S.bois(150 + i * 22), i * 240); }, glisse: () => S.bruit({ f: 500, q: .8, d: .8, v: .06, type: 'lowpass', attaque: .2 }),
    sable: () => S.bruit({ f: 2600, q: .6, d: 1.6, v: .07, type: 'bandpass', attaque: .3 }), feu: () => { for (let i = 0; i < 9; i++) setTimeout(() => G && S.bruit({ f: 900 + Math.random() * 2000, q: 3, d: .05, v: .09, type: 'bandpass' }), i * 70); },
  };

  /* ---------- le doigt ---------- */
  function dedans(p, poly) { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > p[1]) !== (poly[j][1] > p[1]) && p[0] < (poly[j][0] - poly[i][0]) * (p[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) d = !d; return d; }
  /* point de l'écran → plan de la façade */
  const plan = (g, x, y) => [g.vue.x + (x / g.J.L * 2 - 1) * g.vue.w, g.vue.y + (1 - y / g.J.H * 2) * g.vue.h];
  /* sa tête dans le plan de la façade */
  function tetePlan() { const P = PO.plan, c = P.camera.pos, Q = PO.PERSO, f = P.camera.dist / (c[0] - Q[0]); return [c[1] + (Q[1] - c[1]) * f, c[2] + (Q[2] + .66 * PO.ECHELLE - c[2]) * f, .27 * PO.ECHELLE * f]; }
  function trouver(g, x, y) {
    const p = plan(g, x, y), P = PO.plan, pt = g.vue.w * 2 / g.J.L, pres = (q, ray, min) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.max(ray, min * pt);
    /* les bougies de la petite salle, vues dans la maison */
    const N = niveau(1); for (let i = 0; i < 4; i++) { const q = g.bougies[i].p; if (Math.hypot(q[0] * N.s + N.x - p[0], q[1] * N.s + N.y - p[1]) < 11 * pt && g.vue.w < 3.6) return { quoi: 'bougie', i, niv: 1 }; }
    for (let i = 0; i < 4; i++) { const q = g.bougies[i].p; if (pres([q[0], q[1] + .06], .14, 24)) return { quoi: 'bougie', i, niv: 0 }; }
    const t = tetePlan(); if (pres(t, t[2], 22) || pres([t[0], t[1] - t[2] * 1.7], t[2], 22)) return { quoi: 'perso', niv: 0 };
    if (g.trainPos && pres(g.trainPos, .22, 24)) return { quoi: 'train', niv: 0 };
    if (P.guirlande.some((q) => pres(q, .07, 14))) return { quoi: 'guirlande', niv: 0 };
    for (const c of PO.CASES) if (dedans(p, c.poly)) return { quoi: 'case', c };
    if (pres(P.cadran, .22, 22)) return { quoi: 'cadran', niv: 0 };
    if (p[0] > -3.4 && p[0] < 3.9 && p[1] > .4 && p[1] < 5.6) return { quoi: 'maison' };
    return null;
  }
  function effet(g, nom, val, prof) { if (!g.etat.effet(nom, val, prof)) return false; g.J.garder(); return true; }
  function toucher(g, x, y) {
    const V = g.visite;
    if (g.dos_ > .5 || g.veutDos) { g.cligne = 1e-3; S.bois(90); return; }
    const h = trouver(g, x, y); if (!h) { S.note(1200 + Math.random() * 500, .15, .025, 'sine'); return; }
    const prof = V.prof + (h.niv || 0);
    if (h.quoi === 'bougie') { effet(g, 'bougie', { i: h.i }, prof); g.etat.v['b' + h.i] ? S.allume() : S.souffle(); }
    else if (h.quoi === 'train') { if (effet(g, 'train', 1, prof)) S.sifflet(); }
    else if (h.quoi === 'guirlande') { effet(g, 'guirlande', g.t - g.tGuirlande < 2.5 ? undefined : 1, prof); g.tGuirlande = g.t; S.tinte(7); }
    else if (h.quoi === 'perso') { V.aller('jeu', 3.4); S.tinte(3); }
    else if (h.quoi === 'cadran') { V.aller('horloge'); S.bois(900); }
    else if (h.quoi === 'maison') { V.aller('facade'); S.bois(); }
    else if (h.quoi === 'case') {
      const c = h.c;
      if (V.ou === c.id) { /* on est déjà devant : les habitants répondent */
        if (c.id === 'chambre') { g.lampeForce = !g.lampeOn; S.bois(700); } else if (c.id === 'cuisine') { g.feu = 1.6; S.feu(); } else if (c.id === 'hall') { effet(g, 'sablier', 1, prof + 1); S.sable(); S.pas(); } else { effet(g, 'secousse', 1, prof + 1); S.tinte(4); } }
      else { V.aller(c.id, c.id === 'jeu' ? 2.8 : undefined); S.bois(260); if (c.id === 'hall') { S.pas(); effet(g, 'sablier', 1, prof + 1); S.sable(); } g.lampeForce = undefined; }
    }
  }

  /* ---------- la vie de chaque image ---------- */
  function pas(dt, J) {
    const g = G, V = g.visite; g.t += dt; V.aspect(J.L / J.H);
    const avantProf = V.prof;
    /* doigt posé sur la petite salle (ou sur le petit personnage) : la descente, d'un seul mouvement, tant qu'on le garde */
    if (g.appui && !g.appui.bouge && !g.appui.long && performance.now() - g.appui.ms > 340) { g.appui.long = true; if (g.appui.plonge) { V.plonger(true); g.veutDos = false; S.glisse(); } }
    V.pas(dt); if (V.prof > avantProf) S.tinte(3);
    if (g.inc) { const v = g.inc.valeur(); if (v.actif && !g.appui) { g.bx = v.x * 1.3; g.by = v.y * 1.1; } }
    if (!g.appui) { g.bx *= Math.exp(-dt / 5); g.by *= Math.exp(-dt / 5); }
    g.tx += (g.bx - g.tx) * (1 - Math.exp(-dt / .18)); g.ty += (g.by - g.ty) * (1 - Math.exp(-dt / .18));
    /* la tête : le doigt ou l'appareil, plus un souffle ; en parts de la largeur de l'écran */
    g.tete3 = [borne(g.tx, -1.2, 1.2) * .016 + Math.sin(g.t * .43) * .0022, borne(g.ty, -1, 1) * .011 + Math.sin(g.t * .31) * .0015];
    /* il se penche quand on s'approche : nul aux deux bouts de la descente, sinon le rebouclage se verrait */
    g.suit = g.retard.pas(dt, g.tx, g.ty, Math.max(0, Math.sin(Math.PI * borne(V.u(), 0, 1))));
    g.dos_ = borne(g.dos_ + (g.veutDos ? dt : -dt) / 1.4, 0, 1);
    g.etat.pas(dt); g.feu *= Math.exp(-dt / 1.6);
    g.vise[0] += (-g.tx * .4 + Math.sin(g.t * .7) * .06 - g.vise[0]) * .08; g.vise[1] += (g.ty * .2 + Math.sin(g.t * .47) * .03 - g.vise[1]) * .08;
    if (g.cligne > 0) { g.cligne += dt / .42; if (g.cligne >= 1) g.cligne = 0; } else if (g.dos_ >= 1 && (g.prochain -= dt) < 0) { g.cligne = 1e-3; g.prochain = 4 + Math.random() * 4; }
    g.dosU.uCligne.value = g.cligne > 0 ? Math.sin(Math.PI * g.cligne) : 0;
    /* les habitants */
    const devant = (id) => { const p = PO.piece(id, V.a); return V.f.w < p.w * 1.7 && Math.abs(V.f.cx - p.cx) < p.w * .5 && Math.abs(V.f.cy - p.cy) < p.w * .5; };
    const lampe = g.lampeForce ?? !devant('chambre'); if (lampe !== g.lampeOn) { g.lampeOn = lampe; S.bois(lampe ? 900 : 600); }
    if (devant('hall') && (g.marche -= dt) < 0) { S.pas(); g.marche = 7 + Math.random() * 6; }
    if (g.partir) { g.partir += dt; g.adieu = lisse((g.partir - .1) / .7); if (g.partir > 1.7) { g.partir = 0; g.adieu = 0; if (PO.hote.surSortie) { PO.hote.surSortie(); return false; } } }
    boutons(g);
    return true;
  }
  function boutons(g) {
    const V = g.visite, peut = !V.tr && !V.plonge && V.vit < .01 && (V.ou === 'salle' ? V.prof > 0 && V.u() < .15 : V.ou !== 'facade');
    const cle = (peut || g.veutDos) + '|' + g.veutDos; if (cle === g.cleB) return; g.cleB = cle; g.bDos.hidden = !(peut || g.veutDos); g.bDos.setAttribute('aria-pressed', String(g.veutDos)); g.bDos.setAttribute('aria-label', g.veutDos ? 'Regarder de nouveau la petite pièce' : 'Se retourner vers la fenêtre');
  }
  PO.reculer = () => {
    const g = G; if (!g || g.partir) return; if (g.veutDos) { g.veutDos = false; return; }
    if (g.visite.reculer()) { S.bois(200); return; }
    /* une fois sur dix, juste avant qu'on ne parte, il se retourne */
    if ((PO.essai.adieu ?? Math.random() < .1)) { g.partir = 1e-3; S.tinte(2); } else if (PO.hote.surSortie) PO.hote.surSortie();
  };
  PO.retourner = (oui) => { const g = G; if (!g) return; g.veutDos = oui === undefined ? !g.veutDos : oui; if (g.veutDos) { S.glisse(); S.tinte(3); g.prochain = 2.2; } };
  PO.effet = (nom, val) => { if (G) { G.etat.effet(nom, val, 0, true); G.J.demander(); } };

  const bouton = (cote, svg, nom, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'po-rond'; b.setAttribute('aria-label', nom); b.innerHTML = `<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
    b.style.cssText = `position:absolute;bottom:14px;${cote}:14px;width:54px;height:54px;border-radius:50%;border:1.5px solid #d9a648;background:rgba(22,16,40,.72);color:#ffdf9a;display:grid;place-items:center;padding:0;cursor:pointer;z-index:2`; b.addEventListener('click', () => { JX.son.eveiller(); f(); }); return b; };

  /* le coussin, dans la pièce (x est, y nord, z haut) : devant la maison, à gauche */
  PO.PERSO = [-5.55, -2.2, .72]; PO.ECHELLE = 1.3;
  PO.CHANDELLES = [[-6.88, -2.75, .87], [-6.88, -1.02, .87], [-6.88, .98, .87], [-6.88, 2.6, .87]];

  JX.jeu({
    nom: 'poupee',
    objet: { dist: 5, el: -4, champ: 30, cible: [0, 2, 0] },
    preparer(J) {
      const ancien = J.lire() || {};
      const g = G = { J, matieres: [], textures: [], t: 0, tx: 0, ty: 0, bx: 0, by: 0, suit: [0, 0, 0], tete3: [0, 0], dos_: 0, veutDos: false, cligne: 0, prochain: 3, vise: [0, 0], lampeOn: true, couvert: {}, marche: 1, feu: 0, tGuirlande: -9, adieu: 0, partir: 0, appui: null };
      g.avatar = PO.hote.avatar || profil() || { coiffe: 'c-bonnet', habit: 'h-salopette' };
      J.rendu.toneMapping = r.THREE.NoToneMapping;
      construire(g);
      g.visite = new PO.Visite(J.L / J.H); g.visite.profMax = ancien.profMax || 0; g.etat = new PO.Etat(ancien.v); g.retard = new PO.Retard(.5);
      /* la voie qui traverse la maison, de gauche à droite à l'écran */
      g.voie = PO.plan.voie.filter((p) => Math.abs(p[0]) < 5.6 && p[1] > 2.9 && p[1] < 3.5 && p[2] > 4).sort((a, b) => a[0] - b[0]);
      g.etat.ecoutes.push((nom, val, prof) => { if (PO.hote.surEffet) PO.hote.surEffet(nom, val, prof); });
      /* on se penche : la petite maison prend la place de la grande en un fondu, le temps de s'approcher */
      J.toile.style.opacity = '0'; J.toile.style.transition = 'opacity .9s ease'; g.pret.then(() => { if (G !== g) return; J.toile.style.opacity = '1'; g.visite.aller('facade', 2.4); });
      g.bRec = bouton('left', '<path d="M19 7 10 16l9 9"/>', 'Reculer', () => PO.reculer());
      g.bDos = bouton('right', '<path d="M8 13a9 8 0 0 1 17 3c0 4-3 7-8 7M8 13V6M8 13h7"/>', 'Se retourner vers la fenêtre', () => PO.retourner()); g.bDos.hidden = true;
      J.hote.append(g.bRec, g.bDos);
      g.voile = document.createElement('div'); g.voile.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 72% 72% at 50% 48%,transparent 62%,rgba(8,4,18,.45));z-index:1'; J.hote.append(g.voile);
      g.secoue = (ev) => { const a = ev.acceleration; if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 13 && G.etat.v.secousse < .2) { effet(G, 'secousse', 1, G.visite.prof); S.tinte(9); } };
      r.addEventListener('devicemotion', g.secoue);
    },
    reveiller() {}, endormir() { if (G) { G.appui = null; G.visite.plonger(false); } },
    pas, dessiner,
    etat() { return { v: G.etat.garder(), profMax: G.visite.profMax }; },
    bas(p, J) {
      const g = G; if (g.appui || !g.vue) return;
      const h = g.dos_ > .5 ? null : trouver(g, p.x, p.y), jeu = PO.case('jeu');
      g.appui = { id: p.id, x: p.x, y: p.y, ms: performance.now(), plonge: g.dos_ < .5 && ((h && h.quoi === 'perso') || dedans(plan(g, p.x, p.y), jeu.poly)), bx: g.bx, by: g.by, bouge: false, long: false, sens: 0, lx: p.x, revers: [] };
      if (!g.inc && r.INCLINAISON) { g.inc = r.INCLINAISON.creer({}); g.inc.capteur(true); }
    },
    bouge(p, J) {
      const g = G, a = g.appui; if (!a || a.id !== p.id) return; const dx = p.x - a.x, dy = p.y - a.y; if (Math.hypot(dx, dy) > 12) a.bouge = true; if (!a.bouge || (a.long && a.plonge)) return;
      g.bx = borne(a.bx - dx / (J.L * .25), -1.2, 1.2); g.by = borne(a.by + dy / (J.H * .3), -1, 1);
      /* va-et-vient : on secoue la maison */
      const s = Math.sign(p.x - a.lx); if (Math.abs(p.x - a.lx) > 18) { if (a.sens && s !== a.sens) { a.revers.push(g.t); a.revers = a.revers.filter((t) => g.t - t < 1.2); if (a.revers.length >= 3) { effet(g, 'secousse', 1, g.visite.prof); S.tinte(9); a.revers = []; } } a.sens = s; a.lx = p.x; }
      /* un grand geste de côté : on se retourne */
      if (Math.abs(dx) > J.L * .55 && !a.revers.length && !g.bDos.hidden && !a.retourne) { a.retourne = true; PO.retourner(); }
    },
    haut(p, J, annule) {
      const g = G, a = g.appui; if (!a || a.id !== p.id) return; g.appui = null;
      if (a.long && a.plonge) { g.visite.plonger(false); return; }
      if (!annule && !a.bouge) toucher(g, p.x, p.y);
    },
    fermer() {
      const g = G; if (!g) return; r.removeEventListener('devicemotion', g.secoue); if (g.inc) g.inc.detruire(); g.bRec.remove(); g.bDos.remove(); g.voile.remove();
      for (const s of [g.scQ, g.scS, g.scL, g.scD, g.corps, g.tete, g.chat, g.train, g.bougeoir]) s.traverse((m) => m.geometry && m.geometry.dispose()); g.matieres.forEach((m) => m.dispose()); g.textures.forEach((t) => t.dispose()); G = null;
    },
  });
  function profil() { try { const P = r.PF; if (!P || !P.liste) return null; const id = P.courant(), p = P.liste().find((x) => x.id === (id && id.id || id)); return p && p.avatar; } catch (e) { return null; } }
  /* pour les essais */
  PO.essai = { g: () => G, trouver: (x, y) => trouver(G, x, y), ecran: (p, i) => ecran(G, p, i), toucher: (x, y) => toucher(G, x, y), tetePlan,
    rendre: () => { dessiner(G.J); G.J.rendu.render(G.J.scene, G.J.cam); }, pas: (dt, n = 1) => { for (let i = 0; i < n; i++) pas(dt, G.J); PO.essai.rendre(); } };
})(window);
