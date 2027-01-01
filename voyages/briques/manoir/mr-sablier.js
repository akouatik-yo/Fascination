/* Le manoir · le sablier vivant : verre soufflé (épaisseur, réfraction, reflets de la salle, franges, bulles), sable qui coule et s'éboule, filet, grains, monture, retournement.
   S = new MR.Sablier() ; S.avancer(dt) ; C = contexte d'image (voir mr-manoir.js).
   Dans la petite image (mr-couche.js) : S.laiton(C), S.sable(C), S.dos(C) (fond du verre, en lumière ajoutée), S.verre(C). À pleine définition : S.pluie(C, o) (filet et grains, qui bougent trop vite pour être recomposés).
   La masse « source » et la masse « reçue » gardent toujours leur bulbe : au réel la source est en haut et s'écoule ; retourné (rêve), elle repose en bas et monte. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, PI = Math.PI, { borne, lisse } = MR;
  const COL = MR.COL = 6.8, AXE = 30 * MR.RAD; /* l'axe de la monture regarde l'azimut 60° : ni devant l'entrée, ni devant la galerie */
  const DUREE = 7.2;

  /* ---- lumière commune : la salle en image, recalée sur ses murs ---- */
  const SALLE = MR.SALLE = MR.BRUIT + `uniform sampler2D uEnvA,uEnvB;uniform float uEnvM;
vec2 eu(vec3 d){return vec2(atan(d.x,-d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/3.14159265);}
vec3 salle(vec3 p,vec3 d,float l){float a=dot(d.xz,d.xz),b=dot(p.xz,d.xz),c=dot(p.xz,p.xz)-92.,t=(-b+sqrt(max(b*b-a*c,0.)))/max(a,1e-5);t=min(t,d.y>0.?(23.-p.y)/max(d.y,1e-4):p.y/max(-d.y,1e-4));
vec3 w=p+d*t;if(w.y<.1)l=max(l,4.5*smoothstep(4.4,3.2,length(w.xz)));/* l'anneau du sol, trop près pour être vu d'un seul point : adouci */vec2 u=eu(normalize(w-vec3(0.,${COL.toFixed(1)},0.)));vec3 e=uEnvM<1.?textureLod(uEnvA,u,l).rgb:vec3(0.);if(uEnvM>0.)e=mix(e,textureLod(uEnvB,u,l).rgb,uEnvM);float m=max(e.r,max(e.g,e.b));return e*(1.+3.5*smoothstep(.45,.95,m));}
uniform float uFlux;/* lueur du sable : col, filet, grille */
vec3 lueur(vec3 p,vec3 n){vec3 s=vec3(0.);for(int i=0;i<3;i++){vec3 l=vec3(0.,i==0?7.4:i==1?4.2:.35,0.)-p;float d=dot(l,l);s+=(max(dot(l/sqrt(d),n),0.)*.8+.2)*vec3(1.,.56,.14)*(i==0?2.2:i==1?1.3*uFlux:1.6)/(1.+d*.55);}return s;}
`;

  /* ---- verre ---- */
  const VS_VERRE = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;uniform mat4 uVP,uM;uniform float uRentre;out vec3 vP,vN,vG;void main(){vec3 g=aP-aN*uRentre;vG=g;vec4 w=uM*vec4(g,1.);vP=w.xyz;vN=mat3(uM)*aN;gl_Position=uVP*w;}`;
  const VERRE = SALLE + `in vec3 vP,vN,vG;uniform vec3 uO;uniform float uT;
/* verre soufflé : ondes très douces, bulles rares */
vec3 souffle(vec3 n,out float bulle){float a=atan(vG.z,vG.x);vec2 q=vec2(a*1.6,vG.y*.55);vec2 d=vec2(br(q*2.1+3.)-br(q*2.1+vec2(.35,3.)),br(q*2.1+7.)-br(q*2.1+vec2(7.,.35)));n=normalize(n+vec3(d.x*-sin(a),d.y,d.x*cos(a))*.035);
bulle=0.;vec2 b=vec2(a*3.5,vG.y*1.9),i=floor(b);float h=ha(i+17.);if(h>.72){vec2 c=i+.25+.5*vec2(ha(i+3.),ha(i+9.));vec2 e=(b-c)/vec2(3.5,1.9);e.x*=length(vG.xz);float r=.006+.016*ha(i+5.)*ha(i+5.),l=length(e*vec2(1.,.8))/r;bulle=smoothstep(1.,.75,l)*(.25+.9*smoothstep(.45,.9,l))+.8*smoothstep(.45,.1,length(e/r-vec2(-.3,.4)));}return n;}
vec3 franges(float c,float y){float e=1.1+.5*br(vec2(y*.8,2.))+.25*y*.1;vec3 f=.5+.5*cos(6.2831*(e*2.2*sqrt(1.-.43*(1.-c*c))*vec3(1.,1.18,1.42)+vec3(0.,.08,.2)));return mix(vec3(1.),f*1.5,.10+.10*smoothstep(.5,.1,c));}
`;
  const FS_VERRE_ARRIERE = VERRE + `out vec4 o;void main(){float b;vec3 n=-souffle(normalize(vN),b),v=normalize(vP-uO);float c=abs(dot(n,v)),F=.04+.96*pow(1.-c,5.);vec3 r=reflect(v,n);
o=vec4(salle(vP,r,.6)*F*1.5*franges(c,vG.y)+b*.05*vec3(1.,.8,.5)+vec3(.9,.5,.16)*pow(1.-c,4.)*.10*(.5+uFlux),0.);}`;
  /* codage de la lumière sur huit chiffres, jusqu'à quatre fois le blanc ; une racine et rien de plus : les éclats gardent leur force quand on réunit les images */
  MR.CODE = `vec3 coder(vec3 c){return sqrt(clamp(c*.25,0.,1.));}vec3 decoder(vec3 e){return e*e*4.;}
`;
  const FS_VERRE = VERRE + MR.CODE + `uniform sampler2D uS;uniform vec2 uR;uniform mat4 uVP;uniform vec3 uF;uniform float uK;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy*uR;vec4 s=texelFetch(uS,ivec2(gl_FragCoord.xy),0);vec3 V=vP-uO;float D=dot(V,uF),dd=length(V);V/=dd;
float devant=smoothstep(-.05,.02,s.a-D);if(devant<.01)discard;/* laiton devant le verre */
float bu;vec3 n=souffle(normalize(vN),bu);float c=max(dot(n,-V),0.),sn=sqrt(max(1.-c*c,1e-6));vec3 t=(V+n*c)/sn;
float k=1.+uK/max(length(vG.xz),.25)*(1.+.8*exp(-abs(vG.y)));/* rayon dehors / dedans */
float bord=smoothstep(.985,1.012,sn*k);/* au-delà, la lumière reste dans l'épaisseur */
float pres=1.-smoothstep(.25,1.,s.a-D);bord*=1.-pres;/* le sable qui touche le verre se voit à travers, même de biais */
float s2=min(sn*k,.9995),dev=2.*((asin(s2)-asin(sn))-(asin(s2/1.5)-asin(sn/1.5)));
float th=asin(min(sn,1.))+dev;vec3 v2=-n*cos(th)+t*sin(th);
/* la salle derrière, relue là où le rayon dévié la rencontre */
float loin=clamp(s.a-D,.06,9.);vec4 q=uVP*vec4(vP+v2*loin,1.);vec4 q0=uVP*vec4(vP+V*loin,1.);vec2 u2=uv+(q.xy/q.w-q0.xy/q0.w)*.5;
u2=abs(u2);u2=1.-abs(1.-u2);vec4 f=texture(uS,u2);bool garde=f.a<D-.05;if(garde)f=s;
/* dispersion discrète près du bord */
vec2 ec=clamp((u2-uv)*.03,-.0016,.0016);vec4 fr=texture(uS,u2+ec),fb=texture(uS,u2-ec);vec3 fond=!garde&&min(fr.a,fb.a)>D-.05?vec3(fr.r,f.g,fb.b):f.rgb;
float tr=asin(min(sn/1.5,1.)),t2=asin(min(sn,1.))-2.*(asin(min(sn,1.))-tr);vec3 v3=-n*cos(t2)+t*sin(t2);
vec3 epais=salle(vP,v3,2.)*.85+lueur(vP,-n)*vec3(.20,.17,.15);
float chemin=2.*uK/max(sqrt(1.-sn*sn/2.25*k*k*.98),.12);fond*=exp(-chemin*vec3(.62,.66,.58));
vec3 x=mix(fond,epais,bord*.82);
float F=.04+.96*pow(1.-c,5.);F=min(2.*F/(1.+F),.9);vec3 r=reflect(V,n);
vec3 re=salle(vP,r,.4)*.72+salle(vP,normalize(reflect(V,normalize(n+t*.05+vec3(0.,.02,0.)))),1.2)*.4;
x=x*(1.-F)+re*F*1.35*franges(c,vG.y);
/* la lueur du sable court dans l'épaisseur et sort par les bords */
float pr=pow(sn,10.)*(1.-bord*.35);x+=vec3(1.,.55,.15)*pr*(.10+.5*exp(-abs(vG.y)*.9)+.30*exp(-(vP.y-.3)*.7))*(.5+.5*uFlux);
x+=vec3(.50,.42,.62)*pow(sn,6.)*.035;x+=bu*(re*.3+vec3(.10,.07,.04));
float al=smoothstep(0.,max(fwidth(c)*1.2,.004),c)*devant;o=vec4(coder(x)*al,al);}`;

  /* ---- sable : la même matière pour le flanc (contre le verre) et la surface ---- */
  const SABLE_COMMUN = `uniform sampler2D uTas,uProfil;uniform vec3 uN,uE2;uniform float uD,uA,uCote;
vec2 tas(vec2 p){return texture(uTas,p/${(2 * MR.TAS_L).toFixed(2)}+.5).rg;}
float dedans(float y){return texture(uProfil,vec2(y/${(2 * MR.BOUT).toFixed(2)}+.5,.5)).r;}
`;
  const VS_FLANC = VS_VERRE;
  const VS_SURFACE = SABLE_COMMUN + `uniform mat4 uVP,uM;uniform vec2 uH;out vec3 vP,vN,vG;out vec2 vQ;void main(){const int K=112;vec2 g=vec2(gl_VertexID%(K+1),gl_VertexID/(K+1))/float(K)*2.-1.;
vQ=vec2(g.x*uH.x,uE2.y*3.2*uCote+g.y*uH.y);vec3 G=vec3(1.,0.,0.)*vQ.x+uE2*vQ.y+uN*(uD+uA*tas(vQ).x);vG=G;vN=uN;vec4 w=uM*vec4(G,1.);vP=w.xyz;gl_Position=uVP*w;}`;
  const SABLE = SALLE + SABLE_COMMUN + `in vec3 vP,vN,vG;uniform vec3 uO,uF;uniform mat4 uM;uniform float uT,uPx;uniform sampler2D uGrains;out vec4 o;
/* grains : une case par grain à l'échelle du point d'écran ; éclats qui s'allument quand l'œil ou le temps bougent */
float eclat(vec2 p,float px,vec3 v){float l=log2(max(px*2.6,.004)),f=fract(l),s=0.;for(int i=0;i<2;i++){float t=exp2(floor(l)+float(i));vec2 q=p/t,c=floor(q);float h=ha(c+float(i)*19.+floor(l)*7.),h2=ha(c+5.);vec2 d=fract(q)-.5-.3*(vec2(h2,ha(c+8.))-.5);
float a=pow(.5+.5*sin(h*437.+dot(v,vec3(41.,67.,53.))*(3.+5.*h2)+uT*(.5+2.5*h2)),26.);s+=(i==0?1.-f:f)*step(.74,h)*a*smoothstep(.42,.1,length(d));}return s;}
vec3 matiere(vec3 n,vec3 g,vec3 ng,float vif,vec2 coule,float flanc){vec3 v=normalize(vP-uO);float dist=length(vP-uO),px=dist*uPx;
vec3 a=abs(ng);float h=ha3(floor(g*90.))*.5;vec2 p=a.y+.1>max(a.x,a.z)+h*.4?g.xz:(a.x+h*.35>a.z+.17?g.zy:g.xy);p+=coule;
float lod=log2(max(px*512./.46,1.));vec4 k=textureLod(uGrains,p/.46,lod),k2=textureLod(uGrains,p/.19+.37,max(lod+1.28,0.)),k3=textureLod(uGrains,p.yx/1.3+.13,max(lod-1.5,0.));
/* le sable contre le verre a une épaisseur : deux couches plus profondes, plus sombres, décalées par le regard */
float fin=smoothstep(3.6,1.2,lod),cr=mix(k3.r*.4+k3.a*.3+k.a*.3,k.a*.42+k.r*.36+k2.a*.22,fin);if(flanc>.5){vec3 vg=transpose(mat3(uM))*v;vec2 dv=(a.y>.6?vg.xz:a.x>a.z?vg.zy:vg.xy);float c1=textureLod(uGrains,(p+dv*.035)/.46+.21,lod).a,c2=textureLod(uGrains,(p+dv*.08)/.46+.57,lod+.5).a;cr=mix(cr,max(cr,max(c1*.86,c2*.72)),fin);}
vec3 N=normalize(n+mat3(uM)*(vec3(k.g-.5,0.,k.b-.5)*.9+vec3(k2.g-.5,k2.b-.5,0.)*.5+vec3(k3.g-.5,k3.b-.5,k3.g-.5)*.8*(1.-fin*.6)));
float w=clamp(.5+(cr-.5)*1.7,0.,1.);vec3 al=mix(vec3(.30,.120,.012),vec3(.90,.475,.082),w);al=mix(al,vec3(1.,.74,.27),smoothstep(.62,1.,w)*.75);
vec3 lum=salle(vP,normalize(n+vec3(0.,.25,0.)),7.)*1.5+salle(vP,N,5.)*.5;
/* il luit : du cœur, du col, et de ce qui bouge */
float col=exp(-max(abs(g.y)-.5,0.)*.62);vec3 in_=vec3(1.,.68,.26)*(.40+.72*col+.8*vif)+lueur(vP,n)*.38;
vec3 x=al*(lum+in_);vec3 dem=normalize(-v+vec3(0.,.6,0.));x+=al*pow(max(dot(N,dem),0.),8.)*.55*(.4+lum);
float e=eclat(p+coule*.3,px,v);x+=vec3(1.,.83,.47)*e*(3.2+2.6*vif+1.2*col)*(.6+.4*flanc);
return x;}
`;
  const FS_FLANC = SABLE + `void main(){vec2 q=vec2(vG.x,dot(vG,uE2));if(vG.y*uCote<0.)discard;vec2 t=tas(q);float r=uD+uA*t.x-dot(vG,uN);float gr=textureLod(uGrains,vG.xy*3.+vG.z,0.).r;if(r<(gr-.5)*.018)discard;
vec3 n=normalize(vN);float a=atan(vG.z,vG.x);/* coulées verticales contre le verre */float fl=br(vec2(a*16.,vG.y*.7+uT*.10*uFlux))*.6+br(vec2(a*41.,vG.y*1.3+uT*.21*uFlux))*.4;
vec3 x=matiere(n,vG,normalize(vG*vec3(1.,0.,1.)+vec3(0.,.001,0.)),t.y*.5*smoothstep(.5,0.,r),vec2(0.),1.);x*=.52+.92*fl;x*=1.+.35*smoothstep(.10,.0,r);
o=vec4(x,dot(vP-uO,uF));}`;
  const FS_SURFACE = SABLE + `in vec2 vQ;void main(){if(vG.y*uCote<0.||abs(vG.y)>${MR.BOUT.toFixed(1)}||length(vG.xz)>dedans(vG.y)-.004)discard;const float e=.07;vec2 t=tas(vQ);vec2 gr=vec2(tas(vQ+vec2(e,0.)).x-tas(vQ-vec2(e,0.)).x,tas(vQ+vec2(0.,e)).x-tas(vQ-vec2(0.,e)).x)*uA/(2.*e);
vec3 ng=normalize(uN-gr.x*vec3(1.,0.,0.)-gr.y*uE2),n=mat3(uM)*ng;vec2 bas=gr/max(length(gr),.05);/* l'éboulement : des traînées qui descendent la pente */
float s=dot(vQ,bas),l=dot(vQ,vec2(-bas.y,bas.x));float tr=br(vec2(l*34.,s*5.+uT*3.2))*br(vec2(l*13.+4.,s*2.2+uT*2.1));float vif=t.y*smoothstep(.12,.55,tr);
vec3 x=matiere(n,vG,abs(ng)+vec3(0.,.3,0.),vif,vec2(0.),0.);x*=.82+.5*br(vQ*3.1)+.12*sin(vQ.y*7.+br(vQ*2.)*5.)*(1.-t.y);x*=1.+vif*.5;
o=vec4(x,dot(vP-uO,uF));}`;

  /* ---- filet et grains ---- */
  const VS_FILET = `uniform mat4 uVP;uniform vec3 uO;uniform vec2 uY;uniform float uTirer;out vec3 vP;out float vX,vS;void main(){int i=gl_VertexID%6;vec2 c=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:0.);float y=mix(uY.x,uY.y,c.y);vec3 d=normalize(vec3(-uO.z,0.,uO.x));vX=c.x*1.1;vS=abs(y-uY.x);vP=vec3(0.,y,0.)+d*vX-normalize(vec3(uO.x,0.,uO.z))*-.12;gl_Position=uVP*vec4(vP,1.);}`;
  /* posés à pleine définition sur l'image finie (uLoupe = 0) : uOp = distances de la petite image (le sable et le laiton cachent), uA = ce qui passe devant le sablier (alpha) ; le verre en retient un dixième.
     Près du col, le verre épais et serré fait loupe : là, ils sont dessinés dans la petite image (uLoupe = 1) et vus au travers */
  const CACHE = `uniform sampler2D uOp,uA;uniform vec3 uF;uniform vec2 uEcr;uniform float uLoupe,uCol;float pres(float y){return smoothstep(1.5,.7,abs(y-${COL.toFixed(1)}));}float cache(vec2 f,float d,float y){float l=pres(y);if(uLoupe>.5)return l;return (1.-l*uCol)*smoothstep(d-.12,d-.02,textureLod(uOp,f*uEcr,0.).a)*(1.-texelFetch(uA,ivec2(f),0).a)*.9;}
`;
  const FS_FILET = MR.BRUIT + CACHE + `in vec3 vP;in float vX,vS;uniform float uT,uFlux,uPx,uLong;uniform vec3 uO;out vec4 o;void main(){float visible=cache(gl_FragCoord.xy,dot(vP-uO,uF),vP.y);if(visible<.004)discard;float ch=sqrt(.5+2.*5.2*vS),t=ch/5.2;/* temps de chute : les paquets de grains s'étirent en accélérant */
float px=length(vP-uO)*uPx;float w=.052+.020*exp(-vS*3.)+.012*sin(vS*2.3-uT*1.1)*smoothstep(0.,4.,vS);w*=.82+.3*br(vec2((t-uT)*9.,1.));w=max(w,px*.9);if(uLoupe<.5)w*=1.+1.4*pres(vP.y);/* au col : une colonne de lumière diffuse, à travers la loupe */
float r=vX/w,g=br(vec2(vX/max(.011,px*1.1),(t-uT)*46.)),g2=br(vec2(vX/max(.03,px)+9.,(t-uT)*19.));
float c=exp(-r*r*1.35)*(.85+.7*g*g2+.25*g2),v=exp(-abs(vX)*5.2)*.16+exp(-abs(vX)*17.)*.34;/* voile de poussière */v*=.55+.7*br(vec2(vX*7.,(t-uT*.8)*5.));
float bout=smoothstep(0.,.10,vS)*smoothstep(uLong+.02,uLong-.1,vS),z=exp(-pow((uLong-vS)*1.7,2.))*exp(-vX*vX*7.)*.5+exp(-vS*1.6)*exp(-vX*vX*14.)*.35;
vec3 x=mix(vec3(1.,.50,.10),vec3(1.,.83,.45),clamp(c*1.1,0.,1.))*c*2.1+vec3(1.,.48,.10)*(v+z);o=vec4(x*uFlux*bout*visible,0.);}`;
  const VS_GRAINS = MR.BRUIT + CACHE + `uniform mat4 uVP;uniform vec3 uO;uniform float uT,uFlux,uReve,uHp,uSol,uDepart,uTaille;uniform sampler2D uProfil;out vec3 vC;
float dedans(float y){return texture(uProfil,vec2(y/${(2 * MR.BOUT).toFixed(2)}+.5,.5)).r;}
void main(){float i=float(gl_VertexID);vec4 h=vec4(ha(vec2(i,1.7)),ha(vec2(i,5.3)),ha(vec2(i,9.1)),ha(vec2(i*.37,3.3)));float a=h.x*6.2831853;vec3 p;float e=1.,ta=1.;
if(uReve<.5){float L=max(.5,${COL.toFixed(1)}-.5-uSol),tc=(sqrt(.5+10.4*L)-.707)/5.2,sa=.75*h.w+.25,T=tc+sa,t=mod(uT*(.9+.2*h.y)+h.z*T,T);float vr=.02+.16*h.y*h.y*h.y+.03*h.y;
if(t<tc){float y=.707*t+2.6*t*t;p=vec3(cos(a),0.,sin(a))*(.03+.03*h.w+vr*t*1.6);p.y=${COL.toFixed(1)}-.45-y;e=.9;}else{float q=t-tc,v=.25+1.1*h.w;p=vec3(cos(a),0.,sin(a))*(.05+vr*tc*1.6+v*.62*q);p.y=uSol+v*1.5*q-2.6*q*q-length(p.xz)*.42+.03;e=(1.-q/sa)*1.1;ta=.8;if(p.y<uSol-length(p.xz)*.56)e=0.;}
}else if(h.w<.16){/* du tertre au col */float L=${COL.toFixed(1)}-uDepart,t=fract(uT*(.20+.1*h.y)+h.z);p=vec3(cos(a+t*5.),0.,sin(a+t*5.))*(.04+.55*h.y*h.y*(1.-t)*(1.-t));p.y=uDepart+L*t*t*.9+L*.1*t;e=.9*smoothstep(0.,.1,t);
}else if(h.w<.80){/* palmes : la gerbe s'ouvre et retombe en courbes */float f=floor(h.x*9.),k=floor(h.y*3.),H=k<1.?5.15:k<2.?4.0:2.75,R=k<1.?1.25:k<2.?1.75:1.55,c=f/9.*6.2831+k*.35+.10*sin(uT*.13+f);float t=fract(uT*(.13+.02*k)+h.z)*1.62,s=(ha(vec2(i,13.))-.5);c+=s*.16*(1.+t);H*=.96+.08*ha(vec2(i,15.));R*=.94+.14*ha(vec2(i,17.));
float y=H*(1.-(1.-t)*(1.-t)),r=R*pow(t/1.62,1.55)*1.05+.03+abs(s)*.10;r=min(r,dedans(y)-.09);p=vec3(cos(c)*r,${COL.toFixed(1)}+max(y,.03),sin(c)*r);e=1.9*smoothstep(1.62,1.2,t)*(1.-.45*smoothstep(.2,1.3,t));
}else{/* nuée sous le ciel du verre */float y=5.95-1.9*h.y*h.y,r=sqrt(h.z)*(dedans(y)-.12);a+=uT*.05*(.5+h.w);p=vec3(cos(a)*r,${COL.toFixed(1)}+y+.1*sin(uT*.4+h.x*30.),sin(a)*r);e=1.2;}
float s=.5+.5*sin(uT*(2.+7.*h.y)+h.z*40.);e*=(.35+1.5*s*s*s)*uFlux;vC=mix(vec3(1.,.52,.12),vec3(1.,.82,.45),h.z)*e;vec4 w=uVP*vec4(p,1.);gl_Position=e<=.001?vec4(2.,2.,2.,1.):w;float m=(.008+.012*h.w*h.w)*ta*uHp/w.w;gl_PointSize=max(m*uTaille,1.6);vC*=min(1.,m/1.6)*1.9;
/* caché par le sable ou par ce qui passe devant ; et près du bord, le verre ne laisse plus voir dedans */vec2 f=(w.xy/w.w*.5+.5)/uEcr;if(e>.001)vC*=w.w>.1&&all(greaterThan(f,vec2(1.)))&&all(lessThan(f*uEcr,vec2(1.)))?cache(f,dot(p-uO,uF),p.y):0.;if(uLoupe>.5)return;vec2 lo=normalize(uO.xz);float bo=abs(p.x*lo.y-p.z*lo.x)/max(dedans(p.y-${COL.toFixed(1)})+${MR.EPAIS.toFixed(2)},.01);vC*=smoothstep(1.,.95,bo);}`;
  const FS_GRAINS = `in vec3 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p*vec2(1.25,1.),p*vec2(1.25,1.));o=vec4(vC*smoothstep(1.,.1,r),0.);}`;

  /* ---- laiton ---- */
  const VS_LAITON = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;uniform mat4 uVP,uM;out vec3 vP,vN,vG;out vec2 vU;void main(){vG=aP;vU=aU;vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;gl_Position=uVP*w;}`;
  const FS_LAITON = SALLE + `in vec3 vP,vN,vG;in vec2 vU;uniform vec3 uO,uF;uniform sampler2D uGrave;uniform float uPx,uBiais;out vec4 o;
void main(){vec3 n=normalize(vN),v=normalize(vP-uO);if(dot(n,v)>0.)n=-n;float H=.5,cr=0.;
if(vU.y>-.001){vec2 u=vec2(vU.x*.25,vU.y),d=vec2(1./1024.,1./512.)*1.6;H=texture(uGrave,u,uBiais).r;vec2 g=vec2(texture(uGrave,u+vec2(d.x,0.),uBiais).r-texture(uGrave,u-vec2(d.x,0.),uBiais).r,texture(uGrave,u+vec2(0.,d.y),uBiais).r-texture(uGrave,u-vec2(0.,d.y),uBiais).r);
vec3 px=dFdx(vP),py=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T=px*uy.y-py*ux.y,B=py*ux.x-px*uy.x;float q=ux.x*uy.y-uy.x*ux.y;T=normalize(T*sign(q)+1e-6);B=normalize(B*sign(q)+1e-6);n=normalize(n-T*g.x*2.0-B*g.y*2.0);cr=smoothstep(.52,.24,H);}
/* usure : taches mates, rayures fines, creux bruns */
float ta=br(vG.xy*9.+vG.z*7.)*.6+br(vG.zy*23.+4.)*.4;n=normalize(n+(vec3(br(vP.xy*60.),br(vP.yz*60.),br(vP.zx*60.))-.5)*.07);
float ru=.22+.34*ta*ta+.3*cr;vec3 r=reflect(v,n);float c=max(dot(n,-v),0.);vec3 F0=mix(vec3(.87,.66,.31),vec3(.50,.33,.14),ta*ta*.8+cr*.6);vec3 F=F0+(1.-F0)*pow(1.-c,5.)*.6;
vec3 sp=salle(vP,r,.6+ru*6.)*1.15+salle(vP,n,6.)*.16;vec3 x=F*sp;
/* la lueur du sable l'éclaire, large et nette */x+=F0*F0*lueur(vP,n)*.30+F*pow(max(dot(r,normalize(vec3(0.,vP.y*.55+2.6,0.)-vP)),0.),14.)*vec3(1.,.66,.28)*.5;
x*=1.-.72*cr;x+=F0*.018;o=vec4(x,dot(vP-uO,uF));}`;

  MR.Sablier = class {
    constructor() {
      const gl = MR.gl, h = this.hasard = MR.hasard(11);
      this.pVerre = MR.programme('verre', VS_VERRE, FS_VERRE); this.pArriere = MR.programme('verre arrière', VS_VERRE, FS_VERRE_ARRIERE); this.pFlanc = MR.programme('sable contre le verre', VS_FLANC, FS_FLANC); this.pSurface = MR.programme('surface du sable', VS_SURFACE, FS_SURFACE);
      this.pFilet = MR.programme('filet', VS_FILET, FS_FILET); this.pGrains = MR.programme('grains', VS_GRAINS, FS_GRAINS); this.pLaiton = MR.programme('laiton', VS_LAITON, FS_LAITON);
      /* le verre : révolution fine ; moitié −Y puis moitié +Y */
      { const A = 144, B = 220, P = [], N = [], I = []; for (let j = 0; j <= B; j++) { const u = j / B * 2 - 1, y = MR.BOUT * u * (.55 + .45 * Math.abs(u)), r = MR.rayonVerre(y), e = .01, d = (MR.rayonVerre(Math.min(MR.BOUT, y + e)) - MR.rayonVerre(Math.max(-MR.BOUT, y - e))) / (Math.min(MR.BOUT, y + e) - Math.max(-MR.BOUT, y - e)), l = Math.hypot(1, d); for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, c = Math.cos(a), s = Math.sin(a); P.push(r * c, y, r * s); N.push(c / l, -d / l, s / l); } } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i, w = q + A + 1; I.push(q, w, q + 1, q + 1, w, w + 1); } this.mVerre = MR.maillage({ p: [0, 3, new Float32Array(P)], n: [1, 3, new Float32Array(N)] }, new Uint16Array(I)); }
      const L = MR.laiton(.62), mk = this.mailler = (G) => MR.maillage({ p: [0, 3, G.pos], n: [1, 3, G.nor], u: [2, 2, G.uv] }, G.ind); this.mTournant = mk(L.tournant); this.mFixe = mk(L.fixe);
      { const K = 112, I = new Uint16Array(K * K * 6); let o = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const q = j * (K + 1) + i, w = q + K + 1; I[o++] = q; I[o++] = q + 1; I[o++] = w + 1; I[o++] = q; I[o++] = w + 1; I[o++] = w; } this.mSurface = MR.maillage({}, I); }
      { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, MR.gravure()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.tGrave = t; }
      { const n = 512, d = new Float32Array(n * 2); for (let i = 0; i < n; i++) d[2 * i] = MR.rayonDedans(((i + .5) / n - .5) * 2 * MR.BOUT); this.tProfil = MR.texture(n, 1, [gl.RG16F, gl.RG, gl.FLOAT], gl.LINEAR, d); }
      this.tGrains = this.grains();
      this.tasS = new MR.Tas('cou', h); this.tasR = new MR.Tas('fond', h); const F = [gl.RG16F, gl.RG, gl.FLOAT], n = MR.TAS_N; /* trois images par tas, à tour de rôle : ne jamais récrire celle que la puce est en train de lire */ this.aS = [0, 1, 2].map(() => MR.texture(n, n, F)); this.aR = [0, 1, 2].map(() => MR.texture(n, n, F)); this.iS = this.iR = 0;
      this.phi = 0; this.psi = 0; this.reve = false; this.tourne = 0; this.flux = 1; this.vivacite = 1; this.reste = 0; this.pas = 0; this.t = 0;
      this.frac = .415; this.poserSource(); this.refR = .5; this.tasR.poser('fond', .0); this.tasR.verser(3.2, 1.35); for (let i = 0; i < 260; i++) { this.tasR.couler(); if (i < 130) { this.tasS.verser(-.024, .3); this.tasS.couler(); } } this.tasR.vif.fill(0); this.tasS.vif.fill(0); this.envoyer();
      this.M = new Float32Array(16); this.placer();
    }
    /* une tuile de grains : hauteur, pente, hasard (512 × 512, répétée) */
    grains() {
      const gl = MR.gl, n = 512, C = 64, h = MR.hasard(5), px = new Uint8Array(n * n * 4), cell = n / C, K = []; for (let i = 0; i < C * C; i++) K.push([h(), h(), .5 + .75 * h(), h(), h() * PI]);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const cx = Math.floor(x / cell), cy = Math.floor(y / cell); let m = -1, nx = 0, ny = 0, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = ((cy + j + C) % C) * C + (cx + i + C) % C, k = K[q]; let dx = x / cell - (cx + i + k[0]), dy = y / cell - (cy + j + k[1]); const c = Math.cos(k[4]), s = Math.sin(k[4]), u = (dx * c + dy * s) * 1.25, w = -dx * s + dy * c, r2 = (u * u + w * w) / (k[2] * k[2]), z = Math.sqrt(Math.max(0, 1 - r2)) * (.55 + .45 * k[3]); if (z > m) { m = z; nx = dx / k[2]; ny = dy / k[2]; id = k[3]; } } const o = (y * n + x) * 4; px[o] = 255 * borne(m * (.45 + .6 * id) + .08, 0, 1); px[o + 1] = 128 + 110 * borne(nx, -1, 1); px[o + 2] = 128 + 110 * borne(ny, -1, 1); px[o + 3] = id * 255; }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
    }
    poserSource() { /* dunes douces, et un creux déjà commencé au-dessus du col */ this.dS = this.refS = MR.niveau(1, 0, this.frac); this.tasS.poser('cou', this.refS, (x, y, r) => .20 * Math.sin(x * 1.35 + y * .8 + .9) + .10 * Math.sin(y * 2.1 - x * .7 + 2.) + .03 * Math.sin(x * 5.1 + Math.sin(y * 3.) * 1.3) - .34 * Math.exp(-r * r / .5) + .05); }
    envoyer(lesquels = 3) { const gl = MR.gl, n = MR.TAS_N, e = (t, T, ref) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RG, gl.FLOAT, T.remplir(ref)); return t; }; if (lesquels & 1) this.tS = e(this.aS[this.iS = (this.iS + 1) % 3], this.tasS, this.refS); if (lesquels & 2) this.tR = e(this.aR[this.iR = (this.iR + 1) % 3], this.tasR, this.refR); }
    placer() { const c = Math.cos(this.phi), s = Math.sin(this.phi), C = Math.cos(AXE), S = Math.sin(AXE); /* Ry · Rx, col à 6,8 m */ this.M.set([C, 0, -S, 0, S * s, c, C * s, 0, S * c, -s, C * c, 0, 0, COL, 0, 1]); if (!this.Mf) this.Mf = new Float32Array([C, 0, -S, 0, 0, 1, 0, 0, S, 0, C, 0, 0, COL, 0, 1]); }
    get occupe() { return this.tourne > 0; }
    /* part faite du retournement, pour que la pièce suive (0 à 1) */
    get part() { return this.tourne > 0 ? borne(this.tourne / DUREE, 0, 1) : 1; }
    /* combien la pièce s'écarte pendant le passage (0 à 1) */
    get balai() { return this.tourne > 0 ? lisse(.05, .9, this.tourne) * (1 - lisse(DUREE - 1.1, DUREE - .1, this.tourne)) * 1.01 : 0; }
    retourner() { if (this.occupe) return false; this.tourne = 1e-4; this.phi0 = this.phi; this.refS = this.reve ? MR.niveau(-1, 0, this.frac) + MR.BOUT : MR.niveau(1, 0, this.frac); this.envoyer(1); this.reve = !this.reve; return true; }
    avancer(dt) {
      this.t += dt;
      if (this.occupe) {
        this.tourne += dt; const u = borne(this.tourne / DUREE, 0, 1), e = u * u * u * (u * (6 * u - 15) + 10), q = this.tourne - DUREE * .9; this.phi = this.phi0 + PI * e + (q > 0 ? .012 * Math.sin(q * 5.5) * Math.exp(-q * 1.5) * lisse(0, .5, q) : 0);
        /* le sable tient jusqu'à ~31° puis suit ; à l'arrêt il finit de s'étaler */
        this.psi = Math.max(this.psi, this.phi - .54); if (u > .8) this.psi += (this.phi0 + PI - this.psi) * (1 - Math.exp(-dt / .55));
        if (this.tourne > DUREE + 1.6) { const reste = this.phi0 + PI - this.psi; this.tourne = 0; this.phi = this.phi0 + PI; if (this.phi > 6.2) this.phi = 0; this.psi = this.phi; this.refS = this.reve ? MR.niveau(-1, 0, this.frac) + MR.BOUT : MR.niveau(1, 0, this.frac); const k = Math.tan(borne(reste, 0, .5)); this.tasS.poser(this.reve ? 'fond' : 'cou', this.refS, (x, y) => k * y * .9 + .012 * Math.sin(x * 4 + y * 3)); this.tasS.phase = 0; this.envoyer(1); this.placer(); }
      }
      const a = this.phi - this.phi0 || 0; this.releve = this.occupe ? 1 - lisse(.35, 1.1, a) : 1;
      const ny = Math.cos(this.psi), nz = -Math.sin(this.psi); this.nS = [0, ny, nz]; this.eS = [0, Math.sin(this.psi), Math.cos(this.psi)];
      this.dS = this.occupe ? MR.niveau(ny, nz, this.frac) : this.reve ? this.refS - MR.BOUT : this.refS;
      const coule = this.occupe ? 0 : 1; this.flux += (coule - this.flux) * (1 - Math.exp(-dt / (coule ? .9 : .22)));
      /* tas : trente pas par seconde, un tas à la fois */
      this.reste = Math.min(this.reste + dt, .12); let change = 0;
      while (this.reste >= 1 / 30 && !this.occupe) {
        this.reste -= 1 / 30; this.pas++; const d = 1 / 30, q = .034 * this.flux * borne((this.frac - .2) / .215, 0, 1) * d; this.frac -= q / MR.volumeBulbe;
        const a = this.hasard() * 2 * PI, r = .22 * this.hasard();
        if (this.reve) { if (this.pas & 1) this.tasS.dresser(this.refS, 2 * d); } else this.tasS.verser(-q, .27);
        this.tasR.verser(q, .30, r * Math.cos(a), r * Math.sin(a)); this.tasR.calmer(d); this.tasS.calmer(d);
        if (this.pas & 1) { this.tasR.couler(); if (this.pas & 2) this.tasR.couler(); } else if (!this.reve) this.tasS.couler();
        change |= this.pas & 1 ? 2 : 1;
      }
      if (change) this.envoyer(change);
      this.placer();
    }
    commun(P, C) { P.utiliser().m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).f('uT', C.t % 600).f('uPx', C.px).f('uFlux', this.flux).f('uEnvM', C.envM).tex('uEnvA', 0, C.envA).tex('uEnvB', 1, C.envB); return P; }
    laiton(C) { MR.gl.disable(MR.gl.CULL_FACE); const P = this.commun(this.pLaiton, C); P.tex('uGrave', 2, this.tGrave).f('uBiais', C.biais || 0); P.m4('uM', this.M); this.mTournant.dessiner(); P.m4('uM', this.Mf); this.mFixe.dessiner(); }
    /* le sable contre le verre (la face tournée vers nous suffit : c'est un solide), puis sa surface */
    sable(C) {
      const gl = MR.gl, masses = [[this.tS, this.nS, this.eS, this.dS, this.releve, 1], [this.tR, [0, 1, 0], [0, 0, 1], this.refR - MR.BOUT, 1, -1]], demi = this.mVerre.ni / 2;
      for (const surface of [0, 1]) { const P = this.commun(surface ? this.pSurface : this.pFlanc, C).m4('uM', this.M).f('uRentre', MR.EPAIS + .006).tex('uProfil', 3, this.tProfil).tex('uGrains', 4, this.tGrains); surface ? gl.disable(gl.CULL_FACE) : (gl.enable(gl.CULL_FACE), gl.cullFace(gl.BACK));
        for (const [t, n, e, d, a, cote] of masses) { P.tex('uTas', 2, t).v('uN', n).v('uE2', e).f('uD', d).f('uA', a).f('uCote', cote); if (surface) { P.f('uH', 2.2, 2.2 + 1.25 * Math.abs(e[1])); this.mSurface.dessiner(); } else this.mVerre.dessiner(cote > 0 ? demi : 0, demi); } }
    }
    /* mélange additif, profondeur lue seulement */
    dos(C) { const gl = MR.gl; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.commun(this.pArriere, C).m4('uM', this.M).f('uRentre', MR.EPAIS); this.mVerre.dessiner(); gl.disable(gl.CULL_FACE); }
    /* C.op = la petite image avant le verre (alpha = distance) ; sortie codée et multipliée par la couverture */
    verre(C) { const gl = MR.gl; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); this.commun(this.pVerre, C).m4('uM', this.M).f('uRentre', 0).f('uK', MR.EPAIS).f('uR', 1 / C.l, 1 / C.h).tex('uS', 2, C.op); this.mVerre.dessiner(); gl.disable(gl.CULL_FACE); }
    /* mélange additif ; o : { op, devant } à pleine définition, nul dans la petite image (la profondeur y cache déjà) */
    pluie(C, o) {
      if (this.flux < .01) return; const gl = MR.gl, re = this.reve, sol = COL - MR.BOUT + this.tasR.centre(), dep = COL - MR.BOUT + (re ? this.tasS.centre() : 0), y0 = re ? dep - .05 : COL - .05, y1 = re ? COL + .6 : sol - .03; gl.bindVertexArray(MR.vide);
      const lier = (P) => { P.f('uLoupe', o ? 0 : 1).f('uEcr', 1 / C.L, 1 / C.Hc).tex('uProfil', 3, this.tProfil); if (o) P.tex('uOp', 2, o.op).tex('uA', 5, o.devant); else P.f('uEcr', 1 / C.l, 1 / C.h).tex('uOp', 2, this.tProfil).tex('uA', 5, this.tProfil); return P; };
      lier(this.commun(this.pFilet, C)).f('uCol', .8).f('uY', y0, y1).f('uLong', Math.abs(y1 - y0)); gl.drawArrays(gl.TRIANGLES, 0, 6);
      lier(this.commun(this.pGrains, C)).f('uCol', 1).f('uReve', re ? 1 : 0).f('uHp', (o ? C.Hc : C.h) / C.ty / 2).f('uSol', sol).f('uDepart', dep).f('uTaille', re ? 2.7 : 2.2); gl.drawArrays(gl.POINTS, 0, re ? 15000 : 2600);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
