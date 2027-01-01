/* Le manoir · l'ANCIEN dessin (preuve du 1er janvier 2027), gardé pour la page d'essai seulement : décor projeté sur la géométrie, lissage à quatre échantillons, sablier à pleine définition.
   Sert à « Mesurer » l'avant et l'après sur le même appareil, et à comparer les images. Absent de la page normale (construire.mjs --ancien) ; à supprimer avec cette option une fois la preuve faite.
   MANOIR.options.ancien = true après await MR.Ancien.preparer(). Code d'origine, non remanié. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, ancien = { MR: Object.create(MR) }, { borne, lisse } = MR;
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
  const FS_VERRE = VERRE + `uniform sampler2D uS,uB;uniform vec2 uR;uniform mat4 uVP;uniform vec3 uF;uniform float uK;out vec4 o;
vec3 ton(vec3 c){float m=max(c.r,max(c.g,c.b));if(m>.75){float k=.75+.25*(1.-exp(-(m-.75)/.45));c*=k/m;c=mix(c,vec3(k),.32*smoothstep(1.2,5.,m));}return c;}
vec3 ecr(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec2 uv=gl_FragCoord.xy*uR;vec4 s=texture(uS,uv);vec3 V=vP-uO;float D=dot(V,uF),dd=length(V);V/=dd;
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
x+=texture(uB,uv).rgb;float al=smoothstep(0.,max(fwidth(c)*1.2,.004),c)*devant;o=vec4(ecr(ton(x))+(ha(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.,al);}`;

  /* ---- sable : la même matière pour le flanc (contre le verre) et la surface ---- */
  const SABLE_COMMUN = `uniform sampler2D uTas,uProfil;uniform vec3 uN,uE2;uniform float uD,uA,uCote;
vec2 tas(vec2 p){return texture(uTas,p/${(2 * MR.TAS_L).toFixed(2)}+.5).rg;}
float dedans(float y){return texture(uProfil,vec2(y/${(2 * MR.BOUT).toFixed(2)}+.5,.5)).r;}
`;
  const VS_FLANC = VS_VERRE;
  const VS_SURFACE = SABLE_COMMUN + `uniform mat4 uVP,uM;uniform vec2 uH;out vec3 vP,vN,vG;out vec2 vQ;void main(){const int K=112;int c=gl_VertexID/6,k=gl_VertexID%6;ivec2 i=ivec2(c%K,c/K)+ivec2(k==1||k==2||k==4?1:0,k==2||k==4||k==5?1:0);vec2 g=vec2(i)/float(K)*2.-1.;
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
  const FS_FILET = MR.BRUIT + `in vec3 vP;in float vX,vS;uniform float uT,uFlux,uPx,uLong;uniform vec3 uO;out vec4 o;void main(){float ch=sqrt(.5+2.*5.2*vS),t=ch/5.2;/* temps de chute : les paquets de grains s'étirent en accélérant */
float px=length(vP-uO)*uPx;float w=.052+.020*exp(-vS*3.)+.012*sin(vS*2.3-uT*1.1)*smoothstep(0.,4.,vS);w*=.82+.3*br(vec2((t-uT)*9.,1.));w=max(w,px*.9);
float r=vX/w,g=br(vec2(vX/max(.011,px*1.1),(t-uT)*46.)),g2=br(vec2(vX/max(.03,px)+9.,(t-uT)*19.));
float c=exp(-r*r*1.35)*(.85+.7*g*g2+.25*g2),v=exp(-abs(vX)*5.2)*.16+exp(-abs(vX)*17.)*.34;/* voile de poussière */v*=.55+.7*br(vec2(vX*7.,(t-uT*.8)*5.));
float bout=smoothstep(0.,.10,vS)*smoothstep(uLong+.02,uLong-.1,vS),z=exp(-pow((uLong-vS)*1.7,2.))*exp(-vX*vX*7.)*.5+exp(-vS*1.6)*exp(-vX*vX*14.)*.35;
vec3 x=mix(vec3(1.,.50,.10),vec3(1.,.83,.45),clamp(c*1.1,0.,1.))*c*2.1+vec3(1.,.48,.10)*(v+z);o=vec4(x*uFlux*bout,0.);}`;
  const VS_GRAINS = MR.BRUIT + `uniform mat4 uVP;uniform vec3 uO;uniform float uT,uFlux,uReve,uHp,uSol,uDepart,uTaille;uniform sampler2D uProfil;out vec3 vC;
float dedans(float y){return texture(uProfil,vec2(y/${(2 * MR.BOUT).toFixed(2)}+.5,.5)).r;}
void main(){float i=float(gl_VertexID);vec4 h=vec4(ha(vec2(i,1.7)),ha(vec2(i,5.3)),ha(vec2(i,9.1)),ha(vec2(i*.37,3.3)));float a=h.x*6.2831853;vec3 p;float e=1.,ta=1.;
if(uReve<.5){float L=max(.5,${COL.toFixed(1)}-.5-uSol),tc=(sqrt(.5+10.4*L)-.707)/5.2,sa=.75*h.w+.25,T=tc+sa,t=mod(uT*(.9+.2*h.y)+h.z*T,T);float vr=.02+.16*h.y*h.y*h.y+.03*h.y;
if(t<tc){float y=.707*t+2.6*t*t;p=vec3(cos(a),0.,sin(a))*(.03+.03*h.w+vr*t*1.6);p.y=${COL.toFixed(1)}-.45-y;e=.9;}else{float q=t-tc,v=.25+1.1*h.w;p=vec3(cos(a),0.,sin(a))*(.05+vr*tc*1.6+v*.62*q);p.y=uSol+v*1.5*q-2.6*q*q-length(p.xz)*.42+.03;e=(1.-q/sa)*1.1;ta=.8;if(p.y<uSol-length(p.xz)*.56)e=0.;}
}else if(h.w<.16){/* du tertre au col */float L=${COL.toFixed(1)}-uDepart,t=fract(uT*(.20+.1*h.y)+h.z);p=vec3(cos(a+t*5.),0.,sin(a+t*5.))*(.04+.55*h.y*h.y*(1.-t)*(1.-t));p.y=uDepart+L*t*t*.9+L*.1*t;e=.9*smoothstep(0.,.1,t);
}else if(h.w<.80){/* palmes : la gerbe s'ouvre et retombe en courbes */float f=floor(h.x*9.),k=floor(h.y*3.),H=k<1.?5.15:k<2.?4.0:2.75,R=k<1.?1.25:k<2.?1.75:1.55,c=f/9.*6.2831+k*.35+.10*sin(uT*.13+f);float t=fract(uT*(.13+.02*k)+h.z)*1.62,s=(ha(vec2(i,13.))-.5);c+=s*.16*(1.+t);H*=.96+.08*ha(vec2(i,15.));R*=.94+.14*ha(vec2(i,17.));
float y=H*(1.-(1.-t)*(1.-t)),r=R*pow(t/1.62,1.55)*1.05+.03+abs(s)*.10;r=min(r,dedans(y)-.09);p=vec3(cos(c)*r,${COL.toFixed(1)}+max(y,.03),sin(c)*r);e=1.9*smoothstep(1.62,1.2,t)*(1.-.45*smoothstep(.2,1.3,t));
}else{/* nuée sous le ciel du verre */float y=5.95-1.9*h.y*h.y,r=sqrt(h.z)*(dedans(y)-.12);a+=uT*.05*(.5+h.w);p=vec3(cos(a)*r,${COL.toFixed(1)}+y+.1*sin(uT*.4+h.x*30.),sin(a)*r);e=1.2;}
float s=.5+.5*sin(uT*(2.+7.*h.y)+h.z*40.);e*=(.35+1.5*s*s*s)*uFlux;vC=mix(vec3(1.,.52,.12),vec3(1.,.82,.45),h.z)*e;vec4 w=uVP*vec4(p,1.);gl_Position=e<=.001?vec4(2.,2.,2.,1.):w;float m=(.008+.012*h.w*h.w)*ta*uHp/w.w;gl_PointSize=max(m*uTaille,1.6);vC*=min(1.,m/1.6)*1.9;}`;
  const FS_GRAINS = `in vec3 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p*vec2(1.25,1.),p*vec2(1.25,1.));o=vec4(vC*smoothstep(1.,.1,r),0.);}`;

  /* ---- laiton ---- */
  const VS_LAITON = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;uniform mat4 uVP,uM;out vec3 vP,vN,vG;out vec2 vU;void main(){vG=aP;vU=aU;vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;gl_Position=uVP*w;}`;
  const FS_LAITON = SALLE + `in vec3 vP,vN,vG;in vec2 vU;uniform vec3 uO,uF;uniform sampler2D uGrave;uniform float uPx;out vec4 o;
void main(){vec3 n=normalize(vN),v=normalize(vP-uO);if(dot(n,v)>0.)n=-n;float H=.5,cr=0.;
if(vU.y>-.001){vec2 u=vec2(vU.x*.25,vU.y),d=vec2(1./1024.,1./512.)*1.6;H=texture(uGrave,u).r;vec2 g=vec2(texture(uGrave,u+vec2(d.x,0.)).r-texture(uGrave,u-vec2(d.x,0.)).r,texture(uGrave,u+vec2(0.,d.y)).r-texture(uGrave,u-vec2(0.,d.y)).r);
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
      if (arguments[0]) return;
      /* le verre : révolution fine ; moitié −Y puis moitié +Y */
      { const A = 144, B = 220, P = [], N = [], I = []; for (let j = 0; j <= B; j++) { const u = j / B * 2 - 1, y = MR.BOUT * u * (.55 + .45 * Math.abs(u)), r = MR.rayonVerre(y), e = .01, d = (MR.rayonVerre(Math.min(MR.BOUT, y + e)) - MR.rayonVerre(Math.max(-MR.BOUT, y - e))) / (Math.min(MR.BOUT, y + e) - Math.max(-MR.BOUT, y - e)), l = Math.hypot(1, d); for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, c = Math.cos(a), s = Math.sin(a); P.push(r * c, y, r * s); N.push(c / l, -d / l, s / l); } } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i, w = q + A + 1; I.push(q, w, q + 1, q + 1, w, w + 1); } this.mVerre = MR.maillage({ p: [0, 3, new Float32Array(P)], n: [1, 3, new Float32Array(N)] }, new Uint16Array(I)); }
      const L = MR.laiton(), mk = (G) => MR.maillage({ p: [0, 3, G.pos], n: [1, 3, G.nor], u: [2, 2, G.uv] }, G.ind); this.mTournant = mk(L.tournant); this.mFixe = mk(L.fixe);
      { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, MR.gravure()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.tGrave = t; }
      { const n = 512, d = new Float32Array(n * 2); for (let i = 0; i < n; i++) d[2 * i] = MR.rayonDedans(((i + .5) / n - .5) * 2 * MR.BOUT); this.tProfil = MR.texture(n, 1, [gl.RG16F, gl.RG, gl.FLOAT], gl.LINEAR, d); }
      this.tGrains = this.grains();
      this.tasS = new MR.Tas('cou', h); this.tasR = new MR.Tas('fond', h); const F = [gl.RG16F, gl.RG, gl.FLOAT], n = MR.TAS_N; this.tS = MR.texture(n, n, F); this.tR = MR.texture(n, n, F);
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
    envoyer(lesquels = 3) { const gl = MR.gl, n = MR.TAS_N, e = (t, T, ref) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RG, gl.FLOAT, T.remplir(ref)); }; if (lesquels & 1) e(this.tS, this.tasS, this.refS); if (lesquels & 2) e(this.tR, this.tasR, this.refR); }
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
      this.reste = Math.min(this.reste + dt, .12);
      while (this.reste >= 1 / 30 && !this.occupe) {
        this.reste -= 1 / 30; this.pas++; const d = 1 / 30, q = .034 * this.flux * borne((this.frac - .2) / .215, 0, 1) * d; this.frac -= q / MR.volumeBulbe;
        const a = this.hasard() * 2 * PI, r = .22 * this.hasard();
        if (this.reve) { if (this.pas & 1) this.tasS.dresser(this.refS, 2 * d); } else this.tasS.verser(-q, .27);
        this.tasR.verser(q, .30, r * Math.cos(a), r * Math.sin(a)); this.tasR.calmer(d); this.tasS.calmer(d);
        if (this.pas & 1) { this.tasR.couler(); if (this.pas & 2) this.tasR.couler(); } else if (!this.reve) this.tasS.couler();
        this.envoyer(this.pas & 1 ? 2 : 1);
      }
      this.placer();
    }
    commun(P, C) { P.utiliser().m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).f('uT', C.t % 600).f('uPx', C.px).f('uFlux', this.flux).f('uEnvM', C.envM).tex('uEnvA', 0, C.envA).tex('uEnvB', 1, C.envB); return P; }
    opaques(C) {
      const gl = MR.gl; gl.disable(gl.CULL_FACE); let P = this.commun(this.pLaiton, C); P.tex('uGrave', 2, this.tGrave); P.m4('uM', this.M); this.mTournant.dessiner(); P.m4('uM', this.Mf); this.mFixe.dessiner();
      const masses = [[this.tS, this.nS, this.eS, this.dS, this.releve, 1], [this.tR, [0, 1, 0], [0, 0, 1], this.refR - MR.BOUT, 1, -1]], demi = this.mVerre.ni / 2;
      for (const [t, n, e, d, a, cote] of masses) {
        P = this.commun(this.pFlanc, C); P.m4('uM', this.M).f('uRentre', MR.EPAIS + .006).tex('uTas', 2, t).tex('uProfil', 3, this.tProfil).tex('uGrains', 4, this.tGrains).v('uN', n).v('uE2', e).f('uD', d).f('uA', a).f('uCote', cote); this.mVerre.dessiner(cote > 0 ? demi : 0, demi);
        P = this.commun(this.pSurface, C); P.m4('uM', this.M).tex('uTas', 2, t).tex('uProfil', 3, this.tProfil).tex('uGrains', 4, this.tGrains).v('uN', n).v('uE2', e).f('uD', d).f('uA', a).f('uCote', cote).f('uH', 2.2, 2.2 + 1.25 * Math.abs(e[1])); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 112 * 112 * 6);
      }
    }
    /* mélange additif, profondeur lue seulement */
    arriere(C) {
      const gl = MR.gl; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); let P = this.commun(this.pArriere, C); P.m4('uM', this.M).f('uRentre', MR.EPAIS); this.mVerre.dessiner(); gl.disable(gl.CULL_FACE);
      if (this.flux < .01) return;
      const re = this.reve, sol = COL - MR.BOUT + this.tasR.centre(), dep = COL - MR.BOUT + (re ? this.tasS.centre() : 0);
      P = this.commun(this.pFilet, C); const y0 = re ? dep - .05 : COL - .05, y1 = re ? COL + .6 : sol - .03; P.f('uY', y0, y1).f('uLong', Math.abs(y1 - y0)); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 6);
      P = this.commun(this.pGrains, C); P.f('uReve', re ? 1 : 0).f('uHp', C.H / C.ty / 2).f('uSol', sol).f('uDepart', dep).f('uTaille', re ? 2.7 : 2.2).tex('uProfil', 3, this.tProfil); gl.drawArrays(gl.POINTS, 0, re ? 15000 : 2600);
    }
    /* sur l'image finale : uS = la scène (alpha = profondeur), uB = le halo */
    verre(C) { const gl = MR.gl; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); const P = this.commun(this.pVerre, C); P.m4('uM', this.M).f('uRentre', 0).f('uK', MR.EPAIS).f('uR', 1 / C.L, 1 / C.Hc).tex('uS', 2, C.scene).tex('uB', 3, C.halo); this.mVerre.dessiner(); gl.disable(gl.CULL_FACE); }
  };
})(ancien);
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, RAD = MR.RAD, LARGE = 150 * RAD, HAUT = 84 * RAD;
  const PANO = `uniform vec3 uC;uniform mat3 uBase;vec2 pano(vec3 d){d=normalize(d*uBase);return vec2(.5+atan(d.x,d.z)/${LARGE.toFixed(6)},.5-asin(clamp(d.y,-1.,1.))/${HAUT.toFixed(6)});}
`;
  const VS = `layout(location=0)in vec3 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}`;
  const FS = MR.BRUIT + PANO + `in vec3 vP;uniform sampler2D uPano,uParts,uLoin;uniform sampler3D uZones;uniform vec3 uO,uF,uDelta,uZm,uZt;uniform vec4 uFlammes;uniform vec3 uMods;uniform float uT,uFo,uSens,uMonte,uModule,uFilet;uniform vec2 uRes,uCs;uniform float uBalai;out vec4 o;
/* fondu en grains, parti du sablier */
float front(vec2 f){vec2 p=(f-uCs)/uRes.y;return clamp(length(p*vec2(.62,.8))*.62+(br(f/uRes.y*9.)*.26+br(f/uRes.y*34.)*.13)+ha(floor(f/2.))*.16,0.,1.2);}
/* un filet de sable qui court au sol */
float ruisseau(vec2 p){float s=p.x-(.55*sin(p.y*.72+.6)+.22*sin(p.y*1.9+uT*.05)-1.15),l=.020+.022*br(vec2(p.y*1.7,uT*.07))+.02*smoothstep(4.,1.5,p.y);float d=abs(s)/l,g=ha(floor(p*vec2(150.,110.)+vec2(0.,-uT*26.)));return smoothstep(1.35,.55,d+.55*(g-.5))*smoothstep(3.2,3.45,p.y)*smoothstep(8.6,6.8,p.y);}
void main(){vec3 d=vP-uC;float e=0.,k=0.;vec2 gr=floor(gl_FragCoord.xy/2.);
/* le sablier pivote : ce qui est dans son passage lui cède la place (l'image reste la même, portée par ce qu'il y a derrière) */
if(uBalai>0.){vec3 q=vP-vec3(0.,6.8,0.);if(dot(q,q)<50.&&abs(dot(q,vec3(.866,0.,-.5)))<3.1&&ha(gr+1.)<uBalai)discard;}
if(uFo>=0.){e=front(gl_FragCoord.xy);k=uFo*1.36-.08;if(uSens<.5?e<k:e>=k)discard;if(uSens<.5){float f=clamp((k-e+.20)*5.,0.,1.);d.y+=uMonte*f*f*length(d)*.07*ha(gr+3.);d.xz*=1.+f*f*.05*(ha(gr+8.)-.5);}}
vec2 u=pano(d);float l=length(d);
/* caché depuis l'endroit du rendu ? on cherche, du côté où la tête est allée, le premier point visible, et on reflète au-delà */
float m=length(uDelta);vec2 pr=texture(uLoin,u).rg;vec2 b=smoothstep(vec2(0.),vec2(.004),u)*smoothstep(vec2(0.),vec2(.004),1.-u);vec3 x=texture(uPano,clamp(u,.0008,.9992)).rgb;
if(m>.002&&uBalai<.5&&l>pr.r*1.02+.04){float a=l*.90,c=l*.975-.02,vis=smoothstep(a,c,pr.r);if(vis<.99){vec4 s=vec4(0.);
/* le voisinage immédiat : au ras des bords */for(int i=0;i<4;i++){vec2 q=u+(i<2?vec2(i==0?1.:-1.,0.):vec2(0.,i==2?1.:-1.))*vec2(1.5/2048.,1.5/1147.);s+=vec4(texture(uPano,q).rgb,1.)*smoothstep(a,c,texture(uLoin,q).r)*.8;}
/* plus loin : de l'autre côté du bord, là où la tête est allée */float w=m*max(l-pr.r,0.)/pr.r+.006*l;vec3 dd=uDelta/m;for(int i=1;i<=8;i++){float k=float(i)/8.;vec2 q=pano(d+dd*w*k*2.1);s+=vec4(texture(uPano,q).rgb,1.)*smoothstep(a,c,texture(uLoin,q).r)*exp(-k*2.);}
if(s.a>.02)x=mix(x,mix(s.rgb/s.a,x,vis),smoothstep(.002,.010,m)*smoothstep(.02,.12,s.a));}}
x*=.25+.75*b.x*b.y;
if(uModule>.5){vec3 p=texture(uParts,u).rgb;float z=dot(texture(uZones,(vP-uZm)*uZt),uFlammes)+1.;/* les bougies font presque toute la lumière chaude : chacune sa zone */
float nuit=max(1.-p.r-p.g-p.b,0.);vec3 a=vec3(p.r*uMods.r*z,p.g*uMods.g,p.b*uMods.b);x*=a.r+a.g+a.b+nuit;}
if(uFilet>.5&&vP.y<.12&&vP.z>0.){float f=ruisseau(vP.xz);if(f>.003){float g=ha(floor(vP.xz*vec2(170.,120.)+vec2(0.,-uT*26.)));x=mix(x,vec3(.95,.58,.17)*(.35+1.2*dot(x,vec3(.4))+.55*g*g),f*.9);x+=vec3(1.,.75,.35)*f*step(.985,g)*1.6;}}
if(uFo>=0.&&uFo<1.){float a=abs(k-e),n=ha(gr+floor(uT*14.)),c=smoothstep(.070,0.,a);x+=vec3(1.,.57,.17)*(c*c*.40+c*c*step(.72,n)*1.9)*smoothstep(0.,.06,uFo)*smoothstep(1.,.9,uFo);}
o=vec4(x,dot(vP-uO,uF));}`;
  /* distances depuis l'endroit du rendu : six faces, puis remises dans l'image du panorama avec le plus proche des voisins */
  const FS_LOIN = `in vec3 vP;uniform vec3 uC;out vec4 o;void main(){o=vec4(length(vP-uC));}`;
  const FS_CARTE = `in vec2 vUv;uniform sampler2D uFace;uniform mat3 uFB;uniform vec2 uPas;out vec4 o;float l(vec2 u){float a=(u.x-.5)*${LARGE.toFixed(6)},b=(.5-u.y)*${HAUT.toFixed(6)};vec3 d=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b))*uFB;if(d.z<=.01||max(abs(d.x),abs(d.y))>d.z)return 99.;return textureLod(uFace,d.xy/d.z*.5+.5,0.).r;}
void main(){float c=l(vUv),m=c;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)m=min(m,l(vUv+vec2(i,j)*uPas));o=vec4(m,c,0.,1.);}`;

  MR.Decor = class {
    constructor() { this.p = MR.programme('décor', VS, FS); this.pLoin = MR.programme('distances', VS, FS_LOIN); this.pCarte = MR.programme('carte', null, FS_CARTE); this.scenes = new Map(); }
    async scene(chemin) {
      if (this.scenes.has(chemin)) return this.scenes.get(chemin);
      const pr = (async () => {
        const gl = MR.gl, [lieux, oct, env] = await Promise.all([MR.json(chemin + '/lieux.json'), MR.octets(chemin + '/decor.glb'), MR.image(chemin + '/env.webp')]), G = MR.glb(oct), S = { chemin, lieux, vues: new Map(), triangles: G.ind.length / 3 };
        S.maille = MR.maillage({ p: [0, 3, G.pos] }, G.ind); S.env = await MR.televerser(env, { mips: true, tour: true }); this.zones(S);
        for (const v of lieux.vues) S.vues.set(v.id, { id: v.id, pos: v.pos, az: v.az * RAD, el: v.el * RAD, B: MR.base(v.az * RAD, v.el * RAD) });
        return S;
      })();
      this.scenes.set(chemin, pr); pr.then((s) => this.scenes.set(chemin, s), () => this.scenes.delete(chemin)); return pr;
    }
    /* quelle bougie éclaire quel endroit : volume de quatre familles de tremblement */
    zones(S) {
      const gl = MR.gl, [X, Y, Z] = [28, 26, 28], m = [-11, -1, -11], t = [22, 27, 22], d = new Uint8Array(X * Y * Z * 4), F = S.lieux.flammes.filter((f) => f.g !== 'lampe').map((f, i) => [f.p[0], f.p[1], f.p[2], (i * 7 + (i >> 2)) % 4]); S.zm = m; S.zt = t.map((v) => 1 / v);
      for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o += 4) { const p = [m[0] + (i + .5) / X * t[0], m[1] + (j + .5) / Y * t[1], m[2] + (k + .5) / Z * t[2]], w = [0, 0, 0, 0]; let s = 1e-6; for (const f of F) { const a = p[0] - f[0], b = p[1] - f[1], c = p[2] - f[2], q = a * a + b * b + c * c + .35, v = 1 / (q * q); w[f[3]] += v; s += v; } for (let c = 0; c < 4; c++) d[o + c] = 255 * w[c] / s; }
      S.zones = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, S.zones); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, X, Y, Z, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    }
    /* charge une vue ; doux = par petites bandes, sans gêner l'image en cours */
    vue(S, id, doux) {
      const v = S.vues.get(id); if (!v) return Promise.reject(new Error('vue inconnue : ' + id)); v.vu = performance.now();
      if (!v.charge) v.charge = (async () => { const [a, b] = await Promise.all([MR.image(S.chemin + '/' + id + '.webp'), MR.image(S.chemin + '/' + id + '-parts.webp')]); v.pano = await MR.televerser(a, { doux }); v.parts = await MR.televerser(b, { brut: true, doux }); this.distances(S, v); v.prete = true; return v; })().catch((e) => { v.charge = null; throw e; });
      return v.charge;
    }
    oublier(v) { const gl = MR.gl; if (!v.prete) return; for (const k of ['pano', 'parts', 'loin']) gl.deleteTexture(v[k]); v.prete = false; v.charge = null; }
    base3(B) { return new Float32Array([...B.d, ...B.h, ...B.f]); }
    distances(S, v) {
      const gl = MR.gl, n = Math.min(2048, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)), L = 2048, H = 1147, f = MR.cible(n, n, MR.sait.flottant ? [gl.R32F, gl.RED, gl.FLOAT] : MR.sait.hdr, { prof: true, filtre: gl.NEAREST }), c = MR.cible(L, H, MR.sait.flottant ? [gl.RG16F, gl.RG, gl.HALF_FLOAT] : MR.sait.hdr), proj = MR.perspective(1, 1, .05, 60), { d, h, f: a } = v.B, moins = (x) => x.map((y) => -y);
      c.viser(); gl.clearColor(99, 99, 99, 99); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LESS); gl.depthMask(true);
      /* cinq faces (devant, côtés, dessus, dessous), dans le repère incliné de la vue */
      for (const [x, y, z, l] of [[d, h, a, [1, 0, 0, 0, 1, 0, 0, 0, 1]], [moins(a), h, d, [0, 0, -1, 0, 1, 0, 1, 0, 0]], [a, h, moins(d), [0, 0, 1, 0, 1, 0, -1, 0, 0]], [d, moins(a), h, [1, 0, 0, 0, 0, -1, 0, 1, 0]], [d, a, moins(h), [1, 0, 0, 0, 0, 1, 0, -1, 0]]]) {
        f.viser(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clearColor(99, 99, 99, 99); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.pLoin.utiliser().v('uC', v.pos).m4('uVP', MR.mul(proj, MR.vue({ d: x, h: y, f: z }, v.pos))); S.maille.dessiner();
        c.viser(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE); this.pCarte.utiliser().m3('uFB', new Float32Array(l)).f('uPas', 1 / L, 1 / H).tex('uFace', 0, f.t); MR.plein();
      }
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); v.loin = c.t; gl.deleteFramebuffer(c.fb); f.jeter(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    /* o : { fondu (-1 = aucun), sens (0 : s'en va, 1 : arrive), monte, flammes[4], mods[3], module } */
    dessiner(C, S, v, o) {
      const gl = MR.gl, P = this.p.utiliser(); P.m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).v('uC', v.pos).v('uDelta', MR.V3.moins(C.o, v.pos)).m3('uBase', this.base3(v.B)).f('uT', C.t % 600).f('uRes', C.l, C.h).f('uCs', C.cs[0] * C.l, C.cs[1] * C.h).f('uFo', o.fondu).f('uSens', o.sens).f('uMonte', o.monte).f('uModule', o.module ? 1 : 0).f('uBalai', o.balai || 0).f('uFilet', o.filet ? 1 : 0).v('uFlammes', o.flammes).v('uMods', o.mods).v('uZm', S.zm).v('uZt', S.zt);
      P.tex('uPano', 0, v.pano).tex('uParts', 1, v.parts).tex('uLoin', 2, v.loin).tex('uZones', 3, S.zones, gl.TEXTURE_3D); S.maille.dessiner();
    }
  };
})(ancien);
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {};
  const QUAD = 'vec2 coin(){int i=gl_VertexID%6;return vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);}\n';
  /* cote : 0 tout, 1 derrière le verre, 2 devant (les flammes devant le verre sont peintes après lui) */
  const VS_FLAMME = QUAD + `layout(location=0)in vec4 aF;layout(location=1)in vec2 aG;uniform mat4 uVP;uniform vec3 uO,uD,uF;uniform float uPlan,uCote,uT,uLampe;out vec2 vQ;out float vG,vI,vL;void main(){vec2 c=coin();float d=dot(aF.xyz-uO,uF);float s=aF.w*(aG.x>.5?1.5:1.);vQ=c*5.;vG=aG.y;vL=aG.x;vI=aG.x>.5?uLampe:1.;
vec3 p=aF.xyz+uD*c.x*s*5.+vec3(0.,1.,0.)*c.y*s*5.;vec4 w=uVP*vec4(p,1.);/* rapprochée pour ne pas couper le halo sur le mur */vec3 v=normalize(uO-aF.xyz);vec4 z=uVP*vec4(p+v*min(.45,d*.3),1.);w.z=z.z/z.w*w.w;bool devant=d<uPlan;if(d<.1||(uCote>1.5&&!devant)||(uCote>.5&&uCote<1.5&&devant))w=vec4(2.,2.,2.,1.);gl_Position=w;}`;
  const FS_FLAMME = MR.BRUIT + `in vec2 vQ;in float vG,vI,vL;uniform float uT,uEcran;out vec4 o;void main(){float t=uT*(.8+.5*fract(vG*7.3))+vG*50.;vec2 q=vQ;float y=q.y+.5;/* 0 au pied, 1 à la pointe (en tailles) */
float tr=(br(vec2(t*1.7,vG*9.))-.5),h=1.+.22*(br(vec2(t*2.9,vG*5.+2.))-.5);float yy=y/h;q.x-=tr*.34*yy*yy+.05*sin(t*7.)*yy*yy*yy;
float w=.235*pow(max(yy,0.),.42)*pow(max(1.-yy,0.),.62)*1.55;float d=abs(q.x)/max(w,.001);float f=yy>0.&&yy<1.?smoothstep(1.,.45,d):0.;
float coeur=f*smoothstep(0.,.35,yy);vec3 x=mix(vec3(1.,.36,.05),vec3(1.,.80,.42),smoothstep(.15,.95,f)*smoothstep(1.05,.35,yy))*coeur*2.6;x+=vec3(.10,.22,.75)*f*smoothstep(.34,.05,yy)*.5;
float r=length(vec2(vQ.x,vQ.y-.05));float ha_=exp(-r*1.25)*.30+exp(-r*3.2)*.42;ha_*=smoothstep(5.,2.6,r)*(.9+.35*tr);if(vL>.5){x=vec3(0.);ha_*=.55;}x+=vec3(1.,.47,.13)*ha_;o=vec4(x*vI*uEcran,0.);}`;
  const VS_POUSSIERE = MR.BRUIT + `uniform mat4 uVP;uniform vec3 uO,uF;uniform float uPlan,uCote,uT,uHp,uMonte;out vec3 vC;out float vFl;void main(){float i=float(gl_VertexID);vec4 h=vec4(ha(vec2(i,2.1)),ha(vec2(i,6.7)),ha(vec2(i,8.9)),ha(vec2(i*.41,4.7)));
float pres=step(h.w,.42);vec3 p=pres>.5?uO+(h.xyz-.5)*vec3(7.,5.,7.):vec3((h.x-.5)*16.,h.y*17.,(h.z-.5)*16.);vec3 e=vec3(sin(uT*.07+h.y*40.)+.5*sin(uT*.19+h.z*30.),0.,cos(uT*.06+h.x*40.)+.5*cos(uT*.17+h.y*20.))*.55;p+=e;float H=pres>.5?5.:17.,b=pres>.5?uO.y-2.5:0.;p.y=b+mod(p.y-b+uMonte*uT*(.03+.05*h.w)+.15*sin(uT*.3+h.x*9.),H);
vec4 w=uVP*vec4(p,1.);float d=dot(p-uO,uF);bool devant=d<uPlan;if(d<.35||(uCote>1.5&&!devant)||(uCote>.5&&uCote<1.5&&devant))w=vec4(2.,2.,2.,1.);gl_Position=w;
/* nette vers 5 m, ronde et pâle de tout près */float fl=abs(1./d-1./5.)*.030,ta=.005+.004*h.x;float m=(ta/d+fl)*uHp*1.6;vFl=clamp(fl*d/ta,0.,8.);gl_PointSize=clamp(m,1.4,60.);float s=.5+.5*sin(uT*(.5+1.5*h.y)+h.z*40.);
float ax=length(p.xz);float dore=exp(-ax*.33)*1.1+.18;vC=mix(vec3(1.,.62,.24),vec3(.55,.72,.9),step(.86,h.y)*.7)*dore*(.18+s*s*s)*min(1.,(m*m)/2.)/(1.+vFl*vFl*1.3)*.8*smoothstep(.35,.9,d);}`;
  const FS_POUSSIERE = `in vec3 vC;in float vFl;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=mix(smoothstep(1.,0.,r),smoothstep(1.,.78,r)*(.75+.35*r),clamp(vFl*.5,0.,1.));o=vec4(vC*a,0.);}`;
  /* cercle de sable : anneau de grains pâles, vu couché au sol ; c = centre (points du canevas, y vers le haut), r = rayon, a = aplatissement, p = approche du doigt, f = force */
  const VS_CERCLE = QUAD + `uniform vec4 uCe;uniform vec2 uR;out vec2 vQ;void main(){vec2 c=coin()*1.9;vQ=c;vec2 p=uCe.xy+c*vec2(uCe.z,uCe.z*uCe.w);gl_Position=vec4(p*uR*2.-1.,0.,1.);}`;
  const FS_CERCLE = MR.BRUIT + `in vec2 vQ;uniform float uT,uP,uForce,uRay;out vec4 o;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x),n=br(vec2(a*3.2+uT*.25,r*3.))*.5+br(vec2(a*9.-uT*.4,r*7.+3.))*.5;
float e=max(1.6/uRay,.018);vec2 g=floor(vec2(a*(9.+uRay*.22)+uT*(.55+.6*uP)+floor(r/e)*1.7,r/e));float h=ha(g),an=exp(-pow((r-.86-.10*(n-.5))/(.105+.05*uP),2.)),c=exp(-r*r*(5.-2.*uP))*(.16+.5*uP),d=exp(-pow((r-.52)/.05,2.))*.18;
float gr=smoothstep(.30,.95,h)*(.55+.45*sin(uT*2.+h*40.));float v=an*(.28+1.05*gr)+c*(.5+.6*gr)+d*gr+exp(-abs(r-.86)*4.5)*.13;v*=smoothstep(1.85,1.2,r);vec3 x=mix(vec3(1.,.70,.34),vec3(1.,.93,.76),clamp(an*gr+.25,0.,1.));o=vec4(x*v*uForce*(.85+.35*uP),0.);}`;
  MR.Vivant = class {
    constructor() { this.pFlamme = MR.programme('flammes', VS_FLAMME, FS_FLAMME); this.pPoussiere = MR.programme('poussière', VS_POUSSIERE, FS_POUSSIERE); this.pCercle = MR.programme('cercles de sable', VS_CERCLE, FS_CERCLE); }
    flammesDe(S) { if (S.mFlammes) return S.mFlammes; const F = S.lieux.flammes, a = new Float32Array(F.length * 4), b = new Float32Array(F.length * 2), h = MR.hasard(3); F.forEach((f, i) => { a.set([...f.p, f.t], i * 4); b.set([f.g === 'lampe' ? 1 : 0, h()], i * 2); }); S.nF = F.length; return (S.mFlammes = MR.maillage({ f: [0, 4, a, 1], g: [1, 2, b, 1] })); }
    flammes(C, S, cote, lampe, force = 1) { const gl = MR.gl, M = this.flammesDe(S); if (!S.nF) return; const P = this.pFlamme.utiliser(); P.m4('uVP', C.VP).v('uO', C.o).v('uD', C.d).v('uF', C.f).f('uPlan', C.plan).f('uCote', cote).f('uT', C.t % 600).f('uLampe', lampe).f('uEcran', force); gl.bindVertexArray(M.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.nF); }
    poussiere(C, cote, monte, force = 1) { const gl = MR.gl, P = this.pPoussiere.utiliser(); P.m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).f('uPlan', C.plan).f('uCote', cote).f('uT', C.t % 3600).f('uHp', C.H / C.ty / 2).f('uMonte', monte); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.POINTS, 0, Math.round(1100 * force)); }
    cercle(C, c) { const gl = MR.gl, P = this.pCercle.utiliser(); P.f('uCe', c.x, c.y, c.r, c.a).f('uR', 1 / C.L, 1 / C.Hc).f('uT', C.t % 600).f('uP', c.p).f('uForce', c.f).f('uRay', c.r); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 6); }
  };
})(ancien);
  const TON = MR.BRUIT + `vec3 ton(vec3 c){float m=max(c.r,max(c.g,c.b));if(m>.75){float k=.75+.25*(1.-exp(-(m-.75)/.45));c*=k/m;c=mix(c,vec3(k),.32*smoothstep(1.2,5.,m));}return c;}
vec3 ecr(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
`;
  const FS_COMPOSE = TON + 'in vec2 vUv;uniform sampler2D uS,uB;uniform vec2 uPas;uniform float uT,uNet;out vec4 o;void main(){vec4 s=texture(uS,vUv);vec3 x=s.rgb;if(uNet>0.){vec3 v=texture(uS,vUv+vec2(uPas.x,0.)).rgb+texture(uS,vUv-vec2(uPas.x,0.)).rgb+texture(uS,vUv+vec2(0.,uPas.y)).rgb+texture(uS,vUv-vec2(0.,uPas.y)).rgb;x=max(x+(x-v*.25)*uNet*smoothstep(1.5,.6,max(x.r,x.g)),x*.6);}x+=texture(uB,vUv).rgb;vec2 q=vUv-.5;x*=1.-.34*dot(q,q);o=vec4(ecr(ton(x))+(ha(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.,clamp(s.a/40.,0.,1.));}';
  const A = ancien.MR, N = (MR.Ancien = { ech: 1, lisse: 4 }); let D, V, S, pC, T = null;
  N.pret = (v) => !!(v && v.ancien);
  /* la géométrie et la carte des distances de la vue, comme avant */
  N.preparer = async (v) => {
    if (D && D.gl !== MR.gl) D = null; const gl = MR.gl;
    if (!D) { D = new A.Decor(); D.gl = gl; V = new A.Vivant(); S = new A.Sablier(true); N.propres = { ...S }; const L = MR.laiton(), mk = (G) => MR.maillage({ p: [0, 3, G.pos], n: [1, 3, G.nor], u: [2, 2, G.uv] }, G.ind); N.propres.mTournant = mk(L.tournant); N.propres.mFixe = mk(L.fixe); pC = MR.programme('ancienne composition', null, FS_COMPOSE); await MR.programmesPrets(); }
    for (const q of [v].flat()) { const sc = q.scene; if (!sc.maille) { const G = MR.glb(await MR.octets(sc.chemin + '/decor.glb')); sc.maille = MR.maillage({ p: [0, 3, G.pos] }, G.ind); sc.triangles = G.ind.length / 3; } if (!q.ancien) { const w = { pos: q.pos, B: q.B }; D.distances(sc, w); q.ancien = w.loin; } }
  };
  N.jeter = () => { if (T) { [T.ms, T.sc, ...T.hal].forEach((c) => c && c.jeter()); T = null; } };
  const tailler = (e) => { const l = Math.round(e.L * N.ech), h = Math.round(e.H * N.ech), q = N.lisse > 1 ? MR.sait.ech : 0; if (T && T.l === l && T.h === h && T.q === q) return; N.jeter(); T = { l, h, q }; T.ms = q ? MR.cible(l, h, MR.sait.hdr, { ech: q, prof: true }) : null; T.sc = MR.cible(l, h, MR.sait.hdr, { prof: !q }); T.hal = []; for (let i = 0, a = l, c = h; i < 5; i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); T.hal.push(MR.cible(a, c, MR.sait.mince)); } };
  N.dessiner = (E, v, cible) => {
    tailler(E); const e = E, gl = MR.gl, O = MANOIR.options, C = MANOIR.contexte(v), autre = e.passage, vue = (q) => ({ ...q, loin: q.ancien }); Object.assign(S, e.sablier, N.propres); C.l = T.l; C.h = T.h; C.H = T.h; C.px = 2 * e.ty / T.h;
    if (autre) { C.envA = autre.de.env; C.envB = e.scene.env; C.envM = autre.p; } const t = e.t, sf = MANOIR.souffler(), op = { fondu: -1, sens: 1, monte: 0, flammes: sf.flammes, mods: sf.mods, module: O.module, filet: O.filet && !e.reve, balai: O.sablier ? S.balai : 0 };
    const B = T.ms || T.sc; B.viser(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 40); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (autre) { const m = e.reve ? 1 : -1; D.dessiner(C, autre.de, vue(autre.vue), { ...op, fondu: autre.p, sens: 0, monte: -m, filet: !e.reve ? false : O.filet }); D.dessiner(C, e.scene, vue(v), { ...op, fondu: autre.p, sens: 1, monte: -m }); } else D.dessiner(C, e.scene, vue(v), op);
    if (O.sablier) S.opaques(C);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); if (O.sablier) S.arriere(C);
    const cote = O.sablier ? 1 : 0, scF = autre && autre.p < .5 ? autre.de : e.scene, fF = autre ? Math.abs(1 - 2 * lisse(.2, .8, autre.p)) : 1;
    if (O.flammes) V.flammes(C, scF, cote, e.lampe, fF); if (O.poussiere) V.poussiere(C, cote, e.reve ? 1 : -1);
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.sc.fb); gl.blitFramebuffer(0, 0, T.l, T.h, 0, 0, T.l, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); MANOIR.halo(T.sc.t, T.hal, T.l, T.h); C.scene = T.sc.t; C.halo = T.hal[0].t;
    if (cible) cible.viser(); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); } gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    pC.utiliser().tex('uS', 0, T.sc.t).tex('uB', 1, T.hal[0].t).f('uPas', 1 / T.l, 1 / T.h).f('uT', t % 600).f('uNet', .28); MR.plein();
    if (O.sablier) { gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); S.verre(C); gl.disable(gl.DEPTH_TEST); }
    C.H = e.H; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE); if (cote) { if (O.flammes) V.flammes(C, scF, 2, e.lampe, fF * .9); if (O.poussiere) V.poussiere(C, 2, e.reve ? 1 : -1); }
    gl.disable(gl.BLEND); return C;
  };
})(typeof window !== 'undefined' ? window : globalThis);
