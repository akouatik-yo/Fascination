/* La chambre de la lanterne : la sculpture, trois lampes, trois toiles où les ombres
   sont calculées à partir du volume, et le dessin au doigt. PH.vues.lanterne */
(function () {
'use strict';
var PH = window.PH = window.PH || {};
PH.vues = PH.vues || {};
var V = PH.volume, NX = V.NX, NY = V.NY, NZ = V.NZ;
var CLE = 'phare.dessins';
var ECRANS = [[177, 195, 735, 522], [809, 196, 1364, 522], [1440, 196, 2003, 522]];
/* la toile de chaque lampe : la lampe 0 (à droite) vise la gauche, la 1 (à gauche) la droite, la 2 (au milieu, qui monte) le centre */
var TOILE = [0, 2, 1];
/* taille du volume (celle de l'origine, ou o.taille), taille à l'écran, fenêtre de l'ombre en cases de 96×64×96 */
var T0 = [NX, NY, NZ], ECH = 0.76, FEN = 80, FENZ = 112, S45 = Math.SQRT1_2;
/* origine : les deux objets à 90° ; lacet de 45° = les deux à la fois */
var Q0 = [0, Math.sin(Math.PI / 8), 0, Math.cos(Math.PI / 8)];
var ORIGINE = { id: 'origine', nom: 'La première', depart: [0.42, -0.2, 0.33, 0.82], objets: [
  { id: 'chat', nom: 'Le chat', axe: [0, 0, -1], haut: [0, 1, 0] }, { id: 'voilier', nom: 'Le voilier', axe: [1, 0, 0], haut: [0, 1, 0] }] };
/* la table vue d'un peu plus haut */
var PENTE = 0.34, DIST = 620;

var gl, pr = {}, tampons = {}, textures = {}, fbos = [], images = {};
var W = 1333, H = 657, pret = false;
var elements = {}, nature = null;
var etat = {
  q: Q0.slice(), elan: [0, 0, 0], yaw: 0, zoom: 1, t: 0,
  lampes: [{ u: 0, v: 0 }, { u: 0, v: 0 }, { u: 0.55, v: -0.95 }],
  eteinte: [false, false, false], feu: [1, 1, 1], monte: 0, dore: [0, 0, 0],
  piece: { sortie: false, dx: 0, dy: 0, tenue: false, q: null }, sale: true,
  batir: 1, demande: false
};
var oeuvre = null, travail = null, voxels = null;
var doigts = {}, panneau = null;

/* ---------- ombrage ---------- */
var VS3 = '#version 300 es\nlayout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in float m;layout(location=3) in float o;' +
  'uniform mat4 M;uniform vec4 cam;uniform vec3 vue;uniform float batir;out vec3 P;out vec3 N;out vec3 L;flat out float mat;out float vis;out float occ;' +
  'void main(){vec4 q=M*vec4(p,1.);N=normalize(mat3(M)*n);P=q.xyz;L=p;mat=m;' +
  'float a=clamp((batir*1.2-o)/.18,0.,1.);vis=a;occ=o;q.y+=(1.-a)*(1.-a)*70.;' +
  'float c=cos(vue.x),s=sin(vue.x);float yb=q.y+32.;float Y=yb*c-q.z*s;float Z=yb*s+q.z*c;float w=(vue.y-Z)/vue.y;' +
  'vec2 e=cam.xy+vec2(cam.z*q.x,-cam.z*Y)/w;' +
  'gl_Position=vec4((e.x/vue.z*2.-1.)*w,(1.-e.y/cam.w*2.)*w,-Z/500.*w,w);}';
var FS3 = '#version 300 es\nprecision highp float;precision highp sampler3D;in vec3 P;in vec3 N;in vec3 L;flat in float mat;in float vis;in float occ;' +
  'uniform sampler3D vol;uniform sampler2D env,omb;uniform vec3 la[3],ld[3],lc[3],taille;uniform float li[3],t,af,zf,fz;uniform mat3 Rm;out vec4 o;' +
  /* bruit de valeur lu dans une grille de 32³ tirages : une prise au lieu de huit sinus */
  'uniform sampler3D grille;float bruit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(grille,(i+f+.5)/32.,0.).r;}' +
  'vec3 decor(vec3 r,float flou){vec2 u=vec2(.5+atan(r.x,r.z)*.155,clamp(.55-r.y*.5,.02,.98));vec3 k=textureLod(env,u,flou).rgb;return k*k*1.1+vec3(.9,.6,.3)*pow(max(dot(r,normalize(vec3(-.5,.6,.6))),0.),24.)*.6+vec3(.25,.35,.6)*smoothstep(.5,.95,r.y)*.25;}' +
  'void main(){if(vis<=0.)discard;vec3 n=normalize(N);vec3 v=normalize(vec3(0.,.34,1.));int m=int(mat+.5);' +
  'vec3 c;' +
  /* la sculpture : métal sombre, liseré chaud du côté de chaque lampe, creux noirs */
  'if(m<=5){float sc=taille.y/64.;vec3 nl=Rm*n;vec3 q0=L+taille*.5,Lv=L/sc;' +
  ' float oc=0.;for(int i=1;i<6;i++){oc+=texture(vol,(q0+nl*float(i)*1.7*sc)/taille).r/float(i);}float ao=clamp(1.-oc*.6,.06,1.);' +
  ' float g=bruit(Lv*.3),g2=bruit(Lv*1.6);vec3 alb=m==1?vec3(.3,.2,.13):m==2?vec3(.36,.25,.14):m==3?vec3(.2,.22,.23):m==4?vec3(.42,.31,.17):vec3(1.,.5,.24);' +
  ' alb*=.78+.4*g;alb=mix(alb,vec3(.07,.17,.14),smoothstep(.55,.82,bruit(Lv*.11))*(m==5?.1:.75));' +
  ' c=alb*.035*ao+alb*decor(reflect(-v,n),3.+g2*2.)*.32*ao;float bord=pow(1.-max(dot(n,v),0.),2.);' +
  ' for(int k=0;k<3;k++){if(li[k]<.01)continue;vec3 d=ld[k],dv=Rm*d;float om=1.;for(int i=1;i<6;i++){om*=1.-.6*texture(vol,(q0+(nl*1.3+dv*float(i)*3.4)*sc)/taille).r;}' +
  '  float nd=max(dot(n,d),0.),sp=pow(max(dot(n,normalize(d+v)),0.),26.+50.*g2);' +
  '  c+=li[k]*vec3(1.,.74,.44)*((alb*nd*1.5+mix(alb,vec3(.6),.3)*sp*1.35)*om+(alb*1.3+.07)*bord*smoothstep(-.1,.7,dot(n,lc[k]))*ao*.85);}' +
  ' c+=alb*vec3(.3,.5,1.)*pow(max(dot(n,normalize(vec3(.3,.9,-.3))),0.),2.)*.25*ao;' +
  ' if(m==5){c+=vec3(1.,.55,.25)*(.1+.08*sin(t*2.2))+vec3(1.,.85,.6)*pow(max(sin(dot(Lv,vec3(.2,.3,.1))-t*1.6),0.),30.)*.6;}}' +
  'else if(m==9){c=vec3(1.,.86,.56)*(.1+1.65*af)*(.75+.25*pow(max(dot(n,v),0.),2.));}' +
  'else if(m==10){c=mix(vec3(.35,.17,.05),vec3(1.,.72,.36),occ*occ)*(.12+1.05*af);}' +
  /* le mobilier : laiton patiné, cuivre, fonte */
  'else{float g=bruit(P*.16),g2=bruit(P*.75),g3=m==6?.5:bruit(P*2.4);' +
  ' vec3 alb=m==6?vec3(.78,.42,.23):m==7?vec3(.66,.47,.21):m==11?vec3(.3,.2,.1):vec3(.13,.11,.1);' +
  ' float usure=smoothstep(.42,.7,g*.65+g2*.35+(1.-occ)*.5)*(m==6?.15:1.);vec3 terni=mix(vec3(.11,.075,.035),vec3(.07,.12,.09),smoothstep(.6,.8,bruit(P*.09+7.)));' +
  ' float arete=smoothstep(1.02,1.1,occ);alb=mix(alb,terni,usure*(1.-arete)*.85);alb*=.82+.36*g3;float poli=1.-usure*.75;' +
  ' if(m==6){float r=length(L.xz),a=atan(L.z,L.x);if(n.y>.9){alb*=.9+.12*sin(r*190.+g*3.);float tk=step(.82,fract(a*36./3.14159));' +
  '  if(r>.83&&r<.95)alb*=1.-.75*tk;if(r>.72&&r<.95&&abs(fract(a*12./6.28318)-.5)>.485)alb*=.25;if(abs(r-.68)<.006||abs(r-.97)<.006)alb*=.4;}}' +
  ' if(m==6&&n.y<.9)alb*=.5;float ao=clamp(occ,0.,1.);vec3 refl=reflect(-v,n);c=alb*.04*ao+alb*decor(refl,2.+usure*3.5)*(.22+.5*poli)*ao;' +
  ' for(int i=0;i<3;i++){vec3 d=normalize(la[i]-P);float nd=max(dot(n,d),0.);float sp=pow(max(dot(n,normalize(d+v)),0.),18.+70.*poli);' +
  '  c+=li[i]*vec3(1.,.74,.42)*(alb*nd*.18+mix(alb,vec3(1),.3)*sp*.6*poli)*ao;}' +
  ' c+=alb*vec3(.25,.4,.8)*pow(1.-max(dot(n,v),0.),3.)*.6+mix(alb,vec3(1.,.8,.5),.5)*arete*.12;' +
  /* le plateau : la lueur de la lévitation, l'ombre douce ; et, la lampe en haut, la vraie ombre qui tombe */
  ' if(m==6&&n.y>.9){float r=length(L.xz);c*=1.-.6*exp(-r*r*7.)*(1.-zf);c+=vec3(.25,.55,.85)*(.13+.03*sin(t*1.3))*exp(-pow((r-.4)*8.,2.))*(1.-zf);' +
  '  if(zf>0.){vec2 u=P.xz/fz+.5;float s=texture(omb,vec2(u.x,1.-u.y)).r,lu=smoothstep(1.,.74,r)*(1.15-.35*r*r);' +
  '   c=mix(c,(vec3(1.25,.93,.55)*lu*(.9+.2*g2)+c*.25)*(1.-.93*s*lu),zf);}}}' +
  'c=c/(1.+c*.4);o=vec4(pow(c,vec3(.9)),1.);}';

var VSQ = '#version 300 es\nlayout(location=0) in vec2 a;uniform vec4 r;uniform vec2 ecr;out vec2 uv;void main(){uv=a;vec2 e=r.xy+a*r.zw;gl_Position=vec4(e.x/ecr.x*2.-1.,1.-e.y/ecr.y*2.,0.,1.);}';
var TETE = '#version 300 es\nprecision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;';
/* ombre portée : on traverse le volume le long du rayon qui va de la lampe à la toile (R : de la salle au volume) */
var FS_OMBRE = TETE + 'uniform sampler3D vol;uniform mat3 R;uniform vec3 c,ax,v,d,off,taille;uniform vec2 fen;uniform float div,pas;' +
  'void main(){vec3 w=ax*(uv.x-.5)*fen.x+v*(.5-uv.y)*fen.y;vec3 q=c+R*(w+off);vec3 dir=R*normalize(d+w*div);' +
  'vec3 inv=1./(dir+vec3(1e-5));vec3 a=(vec3(0)-q)*inv,b=(taille-q)*inv;vec3 mn=min(a,b),mx=max(a,b);' +
  'float t0=max(max(mn.x,mn.y),mn.z),t1=min(min(mx.x,mx.y),mx.z),m=0.;' +
  'for(float t=t0+.5;t<t1;t+=pas){m=max(m,texture(vol,(q+dir*t)/taille).r);if(m>.99)break;}o=vec4(m,0,0,1);}';
var FS_LISSE = TETE + 'uniform sampler2D s;uniform vec2 d;uniform float serre;' +
  'void main(){vec2 p=vec2(uv.x,1.-uv.y);float a=texture(s,p).r;/* onze voisins en sept prises : les voisins vont par paires */a+=1.5360*(texture(s,p+d*1.4174).r+texture(s,p-d*1.4174).r)+.5369*(texture(s,p+d*3.3148).r+texture(s,p-d*3.3148).r)+.0622*(texture(s,p+d*5.).r+texture(s,p-d*5.).r);a/=5.2702;' +
  'o=vec4(mix(a,smoothstep(.45,.56,a),serre),0,0,1);}';
/* la pénombre de l'ombre, en deux passes dans la petite image et non plus vingt-cinq prises par point d'écran */
var FS_PENOMBRE = TETE + 'uniform sampler2D s;uniform vec2 d;void main(){vec2 p=vec2(uv.x,1.-uv.y);float a=texture(s,p).r,w1=.70469,w2=.24660;a+=w1*(texture(s,p+d).r+texture(s,p-d).r)+w2*(texture(s,p+d*2.).r+texture(s,p-d*2.).r);o=vec4(a/(1.+2.*(w1+w2)),0,0,1);}';
/* le disque de la lampe sur une toile (s : 0..1 dans la toile), un peu plus haut qu'elle */
var DISQUE = 'float disque(vec2 s){vec2 q=(s-.5)/vec2(.485,.69);float d=length(q);return smoothstep(1.07,.86,d)*(1.-.42*d*d);}';
/* le mur de la chambre, sombre, avec le rebond chaud des toiles allumées */
var MUR = 'uniform sampler2D img;uniform vec4 im;uniform vec3 feu;' +
  'float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}' +
  'vec4 mur(vec2 px){vec2 q=(px-im.xy)/im.zw;vec3 k=texture(img,vec2(q.x,abs(q.y))).rgb;float l=dot(k,vec3(.33));' +
  ' float vit=(1.-smoothstep(.025,.07,l))*step(q.y,.2);' +
  ' vec3 ciel=mix(vec3(.02,.04,.09),vec3(.08,.15,.28),smoothstep(0.,.2,q.y));ciel+=step(.9985,h(floor(px/1.5)))*.4;' +
  ' float lat=exp(-length((q-vec2(.04,.3))*vec2(3.,2.))*1.6)+exp(-length((q-vec2(.96,.3))*vec2(3.,2.))*1.6);' +
  ' vec3 e=vec3(0);vec3 cx=vec3(.21,.5,.7925);for(int i=0;i<3;i++){vec2 d=(q-vec2(cx[i],.495))*vec2(2172.,724.)/vec2(400.,330.);e+=vec3(1.,.6,.3)*feu[i]*exp(-dot(d,d)*1.3);}' +
  ' vec3 m=k*(vec3(.13,.13,.19)+vec3(.62,.4,.2)*lat+e*.75);return vec4(mix(m,ciel,vit),mix((1.-q.y)*.35,1.,vit));}';
var FS_TOILE = TETE + 'uniform sampler2D omb;uniform vec4 src,R,r;uniform float lum,aFond,dore;uniform vec2 px,ecr;' + MUR + DISQUE +
  'void main(){vec2 p=r.xy+uv*r.zw,s2=(p-R.xy)/R.zw,u=vec2(s2.x,1.-s2.y),k=px*.33;' +
  'float s=(texture(omb,u+k).r+texture(omb,u-k).r+texture(omb,u+vec2(k.x,-k.y)).r+texture(omb,u+vec2(-k.x,k.y)).r)*.25;' +
  'vec2 q=(s2-.5)/vec2(.485,.69);float d=length(q),D=disque(s2);' +
  'vec3 chaud=vec3(1.16,.92,.62)*(.86+.34*exp(-d*d*3.2));' +
  'vec3 bague=vec3(exp(-pow((d-1.)*22.,2.)),exp(-pow((d-.965)*22.,2.)),exp(-pow((d-.93)*22.,2.)));' +
  'vec3 l=(chaud*D+bague*.11+vec3(.55,.35,.2)*.1*exp(-pow((d-1.05)*5.,2.)))*lum;' +
  'float e=0.;if(dore>0.){float a=texture(omb,u+vec2(px.x*4.,0.)).r,b=texture(omb,u-vec2(px.x*4.,0.)).r,c2=texture(omb,u+vec2(0.,px.y*4.)).r,e2=texture(omb,u-vec2(0.,px.y*4.)).r;e=(max(max(a,b),max(c2,e2))-min(min(a,b),min(c2,e2)))*dore;}' +
  'vec3 c;if(s2.x>0.&&s2.y>0.&&s2.x<1.&&s2.y<1.){' +
  ' vec3 toile=aFond>.5?texture(img,src.xy+s2*src.zw).rgb:vec3(.9,.86,.75);float g=.95+.05*h(floor(s2*vec2(260,160)))+.025*sin(s2.x*900.)*sin(s2.y*620.);' +
  ' c=toile*(vec3(.028,.032,.05)+l*(1.-.955*s))*g;vec2 b=min(s2,1.-s2);c*=.6+.4*smoothstep(0.,.045,min(b.x,b.y*.6));c+=vec3(1.,.74,.25)*e*1.3;}' +
  'else{vec4 m=mur(p);vec3 k3=texture(img,(p-im.xy)/im.zw).rgb;c=m.rgb+(k3*1.3+.03)*l*.42*(1.-.9*s)+vec3(1.,.74,.25)*e*.5;}' +
  'o=vec4(c,0);}';
var FS_FOND = TETE + 'uniform sampler2D planches;uniform vec2 ecr;uniform float aImg,sol,aBois;uniform vec4 pose[5];' + MUR +
  'void main(){vec2 px=uv*ecr;vec2 q=(px-im.xy)/im.zw;vec3 c=vec3(.012,.008,.008);float A=0.;' +
  'if(q.y<1.&&aImg>.5){vec4 m=mur(px);c=m.rgb;A=m.a;}' +
  'float d=px.y-sol;if(d>-10.){float e=max(d,0.);float prof=1./(.3+e/ecr.y*1.5);vec2 p=vec2((px.x-ecr.x*.5)/ecr.y*prof*.62,prof*.55);' +
  ' vec3 tx=aBois>.5?texture(planches,p.yx*.8,.4).rgb:vec3(.3);float l=dot(tx,vec3(.4,.45,.15));' +
  ' vec3 bois=mix(vec3(.15,.06,.032),vec3(.36,.165,.082),smoothstep(.02,.8,l));' +
  ' float lu=.2+.3*exp(-dot((px-vec2(ecr.x*.5,ecr.y*.84))/vec2(ecr.x*.34,ecr.y*.24),(px-vec2(ecr.x*.5,ecr.y*.84))/vec2(ecr.x*.34,ecr.y*.24)));' +
  ' lu+=.22*(exp(-length((px-vec2(ecr.x*.04,sol))/vec2(ecr.x*.16,ecr.y*.2)))+exp(-length((px-vec2(ecr.x*.96,sol))/vec2(ecr.x*.16,ecr.y*.2))));' +
  ' vec3 tab=bois*lu;vec3 cx=vec3(.21,.5,.7925);for(int i=0;i<3;i++){float dx=(q.x-cx[i])/.12;tab+=bois*vec3(1.,.66,.36)*feu[i]*(1.1+.8*l)*exp(-dx*dx-e/(ecr.y*.12));}' +
  ' for(int i=0;i<5;i++){vec2 q2=(px-pose[i].xy)/pose[i].zw;float om=exp(-pow(dot(q2,q2),1.6));tab*=1.-.82*om;}' +
  ' tab+=vec3(.2,.1,.045)*exp(-pow((d-3.)/2.2,2.))*lu;tab*=1.-.45*exp(-pow((d-12.)/8.,2.));' +
  ' float k=.55+.45*smoothstep(-10.,0.,-d-0.),l2=smoothstep(-9.,5.,d);c=mix(c*k,tab,l2);A*=k*(1.-l2);}' +
  'float vi=1.-.35*pow(length(uv-.5)*1.25,3.);o=vec4(c*vi,A*vi);}';
/* les faisceaux, calculés en petit quand une ombre ou une lampe bouge : rouge, vert, bleu = l'arrière de chaque lampe
   (des tranches, chacune le masque de lumière de sa toile, de la sculpture jusqu'à la toile), alpha = ce qui passe devant */
var FS_FAIS = TETE + 'uniform sampler2D m0,m1,m2;uniform vec2 ecr,B[3];uniform vec4 D[3],A[3];uniform vec3 I;uniform float zen;' + DISQUE +
  'float lampe(sampler2D m,vec2 p,vec2 b,vec4 d,vec4 a,inout float devant,float raide){' +
  ' vec2 lo=min(d.xy,a.xy)-d.zw*.25,hi=max(d.xy+d.zw,a.xy+a.zw)+d.zw*.25;float r=0.;d=vec4(d.xy+d.zw*.21,d.zw*.58);' +
  ' if(all(greaterThan(p,lo))&&all(lessThan(p,hi))){for(int i=0;i<30;i++){float s=(float(i)+.5)/30.;vec4 t=mix(d,a,s);vec2 u=(p-t.xy)/t.zw;' +
  '   float l=disque(u);if(l>0.)r+=l*(.72+.75*smoothstep(.6,.97,length((u-.5)/vec2(.485,.69))))*(1.-smoothstep(.2,.7,textureLod(m,vec2(u.x,1.-u.y),0.).r))*mix(1.35,.6,s)*(.4+.6*smoothstep(0.,.4,s));}r/=30.;}' +
  ' vec2 c=d.xy+d.zw*.5,ab=c-b;float L2=dot(ab,ab),t=clamp(dot(p-b,ab)/L2,0.,1.);vec2 n=vec2(-ab.y,ab.x)/sqrt(L2);' +
  ' float larg=mix(5.,min(d.z,d.w)*.6,t),x=dot(p-b-ab*t,n)/larg,f=smoothstep(1.12,.55,abs(x))*(.65+.35*exp(-x*x*5.))*smoothstep(.98,.62,t)*mix(1.9,.8,t)*step(0.,dot(p-b,ab));' +
  ' devant+=f*raide;return r;}' +
  'void main(){vec2 p=uv*ecr;float f0=0.,f1=0.,f2=0.;float a=lampe(m0,p,B[0],D[0],A[0],f0,I.x),b=lampe(m1,p,B[1],D[1],A[1],f1,I.y),c=lampe(m2,p,B[2],D[2],A[2],f2,I.z);' +
  'o=vec4(min(1.,a*I.x*2.7),min(1.,b*I.y*2.7),c*I.z*.7*(1.-zen),clamp(f0+f1+f2+c*I.z*zen*1.5,0.,1.));}';
/* l'image finale : le décor gardé, les faisceaux (brume et poussière lentes), le faisceau du phare dehors, puis les objets gardés */
var FS_FINI = TETE + 'uniform sampler2D F,O,B;uniform vec4 r,e[3];uniform vec2 ecr;uniform float az,t;uniform vec3 fr,te;' +
  'float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}' +
  'float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}' +
  'void main(){vec2 w=vec2(uv.x,1.-uv.y);vec4 c=texture(F,w),b=texture(O,w),f=texture(B,w);vec2 px=uv*ecr;float x=(px.x-r.x)/r.z-.5,de=smoothstep(-.1,.6,cos(az)),k=(x-sin(az)*.62)*(9.-5.*de);' +
  'c.rgb+=vec3(.225,.24,.18)*c.a*exp(-k*k)*(.25+.75*de);float att=1.;for(int i=0;i<3;i++){vec2 q=px-e[i].xy;if(q.x>0.&&q.y>0.&&q.x<e[i].z&&q.y<e[i].w){c.rgb*=fr[i];att=.36;}}' +
  'vec3 ray=vec3(1.,.73,.42)*f.r*te.x+vec3(1.,.73,.42)*f.g*te.y+vec3(1.,.73,.42)*f.b*te.z;float dv=f.a;' +
  'if(f.r+f.g+f.b+f.a>.004){float brume=.45+.75*br(px*.013+vec2(t*.05,t*.13))+.35*br(px*.045+vec2(-t*.11,t*.21));' +
  ' vec2 g=px+vec2(sin(t*.23+px.y*.011)*9.,t*5.);vec2 ce=floor(g/17.);float hz=h(ce);vec2 po=(fract(g/17.)-.5)*17.-(vec2(h(ce+3.1),h(ce+7.7))-.5)*11.;' +
  ' float grain=step(.86,hz)*smoothstep(1.7,.4,length(po))*(.6+.4*sin(t*(.6+hz)+hz*40.));ray*=brume+grain*3.5;dv*=brume+grain*3.;}' +
  'vec3 v=c.rgb*(1.-.12*min(1.,dv))+ray*1.15/(1.+.4*ray.r)*att;v=v*(1.-b.a)+b.rgb+vec3(1.,.74,.44)*dv*.34*(1.-.55*b.a);o=vec4(v,1);}';
var VSC = '#version 300 es\nlayout(location=0) in vec2 a;layout(location=1) in float f;uniform vec2 ecr;out float k;void main(){k=f;gl_Position=vec4(a.x/ecr.x*2.-1.,1.-a.y/ecr.y*2.,0.,1.);}';
var FSC = '#version 300 es\nprecision mediump float;in float k;uniform vec4 coul;out vec4 o;void main(){o=vec4(coul.rgb*coul.a*k*k,0);}';

/* lancé ici, relu par PH.verifier : les réglages sont rangés sur l'objet même */
function prog(vs, fs) { var P = PH.programme(gl, vs, fs, 'lanterne'); P.u = P; return P; }
/* sommets : position, normale, matière [, ordre d'apparition] */
function filet(data, pas, dyn) {
  var vao = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  var T = pas * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, T, 0);
  if (pas > 3) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, T, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, T, 24); }
  if (pas === 8) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, T, 28); }
  gl.bindVertexArray(null);
  return { vao: vao, b: b, n: data.length / pas };
}
function jeter(f) { if (f) { gl.deleteBuffer(f.b); gl.deleteVertexArray(f.vao); } }

/* ordre d'apparition d'un bloc de 12 cases : de bas en haut, un peu au hasard */
function ordre(x, y, z) {
  var i = Math.floor((x + 48) / 12), j = Math.floor((y + 32) / 12), k = Math.floor((z + 48) / 12);
  var h = Math.abs(Math.sin(i * 12.9 + j * 78.2 + k * 37.7) * 43758.5) % 1;
  return Math.min(0.99, j / 6 * 0.65 + h * 0.35);
}
function* avecOrdre(m, sc) {
  var nq = m.length / 42, out = new Float32Array(nq * 48), o = 0;
  for (var q = 0; q < nq; q++) {
    if (q % 5000 === 4999) yield;
    var x = 0, y = 0, z = 0, i, k;
    for (i = 0; i < 6; i++) { x += m[q * 42 + i * 7]; y += m[q * 42 + i * 7 + 1]; z += m[q * 42 + i * 7 + 2]; }
    var r = ordre(x / 6 / sc, y / 6 / sc, z / 6 / sc);
    for (i = 0; i < 6; i++) { for (k = 0; k < 7; k++) out[o++] = m[q * 42 + i * 7 + k]; out[o++] = r; }
  }
  return out;
}

/* pièces tournées (tour). profil : [rayon, hauteur, occlusion (1.15 = arête polie), cannelure] ; arêtes franches. */
function tour(profil, seg, m) {
  var out = [];
  for (var i = 0; i < profil.length - 1; i++) {
    var A = profil[i], B = profil[i + 1], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
    var oa = A[2] === undefined ? 1 : A[2], ob = B[2] === undefined ? 1 : B[2], molette = A[3] && B[3];
    var chanfrein = l < 0.09 && dr !== 0 && dy !== 0;
    if (chanfrein) oa = ob = 1.15;
    for (var s = 0; s < seg; s++) {
      var a = s * 2 * Math.PI / seg, b = (s + 1) * 2 * Math.PI / seg, k = molette && s % 2 ? 1 - (A[3] < 1 ? A[3] : 0.07) : 1;
      var P = function (p, ang, o) {
        var na = ang + (molette ? (s % 2 ? 0.55 : -0.55) : 0);
        out.push(p[0] * k * Math.cos(ang), p[1], p[0] * k * Math.sin(ang), nr * Math.cos(na), ny, nr * Math.sin(na), m, molette && s % 2 ? o * 0.6 : o);
      };
      P(A, a, oa); P(B, a, ob); P(B, b, ob); P(A, a, oa); P(B, b, ob); P(A, b, oa);
    }
  }
  return new Float32Array(out);
}

var I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), MM = new Float32Array(16);
function pose(x, y, z, sx, sy, sz, yaw) {
  var c = Math.cos(yaw || 0), s = Math.sin(yaw || 0);
  MM.set(I4); MM[0] = c * sx; MM[2] = -s * sx; MM[5] = sy; MM[8] = s * sz; MM[10] = c * sz; MM[12] = x; MM[13] = y; MM[14] = z; return MM;
}
/* un cylindre unité tendu de a vers b, de rayon r */
function entre(a, b, r) {
  var yx = b[0] - a[0], yy = b[1] - a[1], yz = b[2] - a[2], l = Math.hypot(yx, yy, yz) || 1, ux = yx / l, uy = yy / l, uz = yz / l;
  var rx = Math.abs(uy) > 0.95 ? 1 : 0, ry = 1 - rx;
  var ax = ry * uz, ay = -rx * uz, az = rx * uy - ry * ux, al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
  var bx = ay * uz - az * uy, by = az * ux - ax * uz, bz = ax * uy - ay * ux;
  MM[0] = ax * r; MM[1] = ay * r; MM[2] = az * r; MM[3] = 0; MM[4] = yx; MM[5] = yy; MM[6] = yz; MM[7] = 0;
  MM[8] = bx * r; MM[9] = by * r; MM[10] = bz * r; MM[11] = 0; MM[12] = a[0]; MM[13] = a[1]; MM[14] = a[2]; MM[15] = 1; return MM;
}

/* ---------- mise en place ---------- */
function image(nom) { return images[nom] || null; }
async function decoder(nom) {
  var bois = nom === 'planches', im = await PH.image(bois ? 'matieres.webp' : nom === 'table' ? 'table.webp' : nom + '.jpg'), src2 = im, w = bois ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
  if (bois) { src2 = document.createElement('canvas'); src2.width = src2.height = 512; src2.getContext('2d').drawImage(im, 0, 4 * 512, 512, 512, 0, 0, 512, 512); }
  await PH.trame();
  var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src2); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  await PH.carteLibre(gl); images[nom] = t; if (nom === 'table') elements.table = im; PH.avance(1);
}
/* Deux images gardées : le décor (chambre, toiles, table garnie) et les objets (lampes, plateau, sculpture, bords lissés). Elles ne sont refaites que si quelque chose y bouge ;
   au repos, une image ne coûte plus que leur superposition et le petit carré de la pièce qui luit. */
var decor = null, scene = null;
function detruire(o) { gl.deleteFramebuffer(o.fm); gl.deleteFramebuffer(o.f); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.z); gl.deleteTexture(o.t); }
function cibleLissee(l, h) {
  var n = Math.min(4, PH.echMax || gl.getParameter(gl.MAX_SAMPLES)), o = { l: l, h: h, fm: gl.createFramebuffer(), f: gl.createFramebuffer(), c: gl.createRenderbuffer(), z: gl.createRenderbuffer(), t: gl.createTexture() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.fm);
  gl.bindRenderbuffer(gl.RENDERBUFFER, o.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, o.z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.z);
  plate(o, l, h); return o;
}
function cible(l, h) {
  if (scene && scene.l === l && scene.h === h) return scene;
  if (scene) detruire(scene);
  scene = cibleLissee(l, h); etat.sig = ''; return scene;
}
function plate(o, l, h) {
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, l, h);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); }); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); });
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function cibleDecor(l, h) {
  if (decor && decor.l === l && decor.h === h) return decor;
  if (decor) { gl.deleteFramebuffer(decor.f); gl.deleteTexture(decor.t); }
  decor = { l: l, h: h, f: gl.createFramebuffer(), t: gl.createTexture(), sig: '', sigT: '' }; plate(decor, l, h); return decor;
}

function programmes(g) {
  gl = g;
  pr.s = prog(VS3, FS3, 'M cam vue batir vol grille env omb la[0] ld[0] lc[0] li[0] taille t af zf fz Rm');
  pr.ombre = prog(VSQ, FS_OMBRE, 'r ecr vol R c ax v d off taille fen div pas');
  pr.lisse = prog(VSQ, FS_LISSE, 'r ecr s d serre');
  pr.penombre = prog(VSQ, FS_PENOMBRE, 'r ecr s d');
  pr.toile = prog(VSQ, FS_TOILE, 'r ecr omb img im feu src R lum aFond dore px');
  pr.fais = prog(VSN.replace('uv=a;', 'uv=vec2(a.x,a.y);').replace('a.y*2.-1.', '1.-a.y*2.'), FS_FAIS, 'm0 m1 m2 ecr B[0] D[0] A[0] I zen');
  pr.fini = prog('#version 300 es\nlayout(location=0) in vec2 a;out vec2 uv;void main(){uv=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}', FS_FINI, 'F O B r e[0] ecr az t fr te');
  pr.fond = prog('#version 300 es\nlayout(location=0) in vec2 a;out vec2 uv;void main(){uv=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}', FS_FOND, 'im ecr img feu planches aImg sol aBois pose[0]');
  pr.cone = prog(VSC, FSC, 'ecr coul');
  pr.nature = prog(VSN, FSN, 's');
}
async function preparer() { PH.etape('lanterne');
  var q = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(q); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  tampons.quad = q;
  tampons.lueur = gl.createVertexArray(); tampons.lueurB = gl.createBuffer(); gl.bindVertexArray(tampons.lueur); gl.bindBuffer(gl.ARRAY_BUFFER, tampons.lueurB); gl.bufferData(gl.ARRAY_BUFFER, 16 * 36, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
  var cone = new Float32Array(36);
  tampons.coneData = cone; tampons.cone = gl.createVertexArray(); tampons.coneB = gl.createBuffer();
  gl.bindVertexArray(tampons.cone); gl.bindBuffer(gl.ARRAY_BUFFER, tampons.coneB); gl.bufferData(gl.ARRAY_BUFFER, cone.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
  gl.bindVertexArray(null);
  tampons.disque = filet(tour([[0, -7], [0.97, -7], [1, -5.5], [1, -2], [0.985, -0.4], [0.97, 0], [0, 0]], 96, 6), 8);
  await PH.souffle(); tampons.pied = filet(tour([[0, -23], [1.04, -23], [1.07, -21.6], [1.07, -18.6], [1.02, -17.4], [0.6, -17, 0.4], [0.3, -16, 0.3], [0.3, -7, 0.25]], 64, 8), 8);
  tampons.roue = filet(tour([[0, -1], [0.8, -1, 0.5], [1, -0.8, 1, 0.2], [1, 0.8, 1, 0.2], [0.8, 1, 0.6], [0.55, 1, 0.45], [0.5, 0.7, 0.5], [0.22, 0.7, 0.5], [0.2, 1.4], [0, 1.45]], 36, 7), 8);
  /* socle de lampe : galette chanfreinée, gorge, bouton */
  await PH.souffle(); tampons.socle = filet(tour([[0, 0], [0.96, 0, 0.6], [1, 0.08], [1, 0.34], [0.94, 0.42], [0.74, 0.44, 0.45], [0.72, 0.52, 0.5], [0.66, 0.6], [0.62, 0.8], [0.54, 0.9], [0.3, 0.92, 0.5], [0.28, 1.15, 0.6], [0.34, 1.22], [0.3, 1.32], [0, 1.34]], 40, 7), 8);
  tampons.cyl = filet(tour([[0, 0], [1, 0], [1.35, 0.01], [1.35, 0.07], [1, 0.08, 0.6], [1, 0.92, 0.6], [1.35, 0.93], [1.35, 0.99], [1, 1], [0, 1]], 16, 7), 8);
  await PH.souffle(); tampons.molette = filet(tour([[0, -1], [0.72, -1], [0.86, -0.82], [1, -0.7, 1, 1], [1, 0.7, 1, 1], [0.86, 0.82], [0.72, 1], [0.34, 1, 0.45], [0.3, 1.25], [0, 1.28]], 28, 7), 8);
  await PH.souffle(); tampons.tete = filet(tour([[0, -0.16], [0.14, -0.15], [0.18, -0.04, 0.5], [0.44, 0.0], [0.6, 0.1], [0.62, 0.16], [0.56, 0.18, 0.35], [0.56, 0.23, 0.35], [0.63, 0.25], [0.63, 0.31], [0.57, 0.33, 0.4], [0.62, 0.38], [0.68, 0.72], [0.74, 0.76, 0.5], [0.94, 0.94], [1.04, 0.97], [1.04, 1.03], [0.97, 1.06]], 32, 7), 8);
  tampons.fente = filet(tour([[0.668, 0.48, 0.7], [0.676, 0.52, 0.7]], 32, 10), 8);
  tampons.dedans = filet(tour([[0.97, 1.055, 1], [0.6, 0.86, 0.55], [0.3, 0.74, 0.2]], 32, 10), 8);
  var boule = []; for (var i = 0; i <= 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 10; boule.push([Math.max(0, Math.cos(a)), Math.sin(a)]); }
  await PH.souffle(); tampons.boule = filet(tour(boule, 16, 7), 8);
  tampons.ampoule = filet(tour(boule, 16, 9), 8);
  textures.vol = gl.createTexture();
  textures.grille = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, textures.grille); { var gr = new Uint8Array(32768), al = 9; for (i = 0; i < 32768; i++) { al = (al * 16807) % 2147483647; gr[i] = al >> 8; }
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, gr); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach(function (q) { gl.texParameteri(gl.TEXTURE_3D, q, gl.REPEAT); }); }
  /* 0 à 2 : les ombres nettes ; 3 et 4 : passages ; 5 à 7 : les ombres et leur pénombre ; 8 : le passage à demi pendant un geste */
  for (i = 0; i < 9; i++) {
    var t = gl.createTexture(), f = gl.createFramebuffer(), w = i === 8 ? 210 : 420, h = i === 8 ? 123 : 245;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    fbos.push({ f: f, t: t, w: w, h: h });
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  await PH.souffle(); await decoder('f1-chambre'); await decoder('planches'); await decoder('table');
  await PH.derouler(charger()); pret = true;
}

/* le volume tel qu'il est là : pour les ombres */
function taille(o) { return o.taille || T0; }
function* volumePas() {
  var v = oeuvre.vol, n = v.length, b = etat.batir, o = oeuvre, T = taille(o), cleC = o.numero + (etat.piece.sortie ? 's' : '');
  if (champ.cle !== cleC) { var x = yield* V.champPas(o, v, etat.piece.sortie ? V.PIECE : 0); if (o !== oeuvre) return; champ.v = x; champ.cle = cleC; }
  voxels = b < 1 ? champ.v.slice() : champ.v;
  if (b < 1) { var seuil = b * 1.2 - 0.09, R = rangs(T); for (var i = 0; i < n; i++) if (voxels[i] && R[i] > seuil) voxels[i] = 0; yield; }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, textures.vol);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, T[0], T[1], T[2], 0, gl.RED, gl.UNSIGNED_BYTE, voxels);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  etat.sale = true; etat.volume = (etat.volume || 0) + 1;
}
var champ = { cle: '', v: null };
function majTexture() { PH.plusTard('volume', volumePas(), true); }
/* le rang d'apparition de chaque case : le même pour tout un bloc de douze (en cases de 96×64×96) */
var rang = null;
function rangs(T) {
  if (rang && rang.cle === T.join()) return rang;
  var NX = T[0], NY = T[1], sc = T[1] / 64, c = {}; rang = new Float32Array(T[0] * T[1] * T[2]); rang.cle = T.join();
  for (var i = 0; i < rang.length; i++) { var x = (i % NX) / sc | 0, y = (i / NX | 0) % NY / sc | 0, z = (i / (NX * NY) | 0) / sc | 0, k = (x / 12 | 0) + 8 * (y / 12 | 0) + 64 * (z / 12 | 0); rang[i] = c[k] === undefined ? (c[k] = ordre(x - 48, y - 32, z - 48)) : c[k]; }
  return rang;
}

var numero = 0;
/* la nouvelle sculpture se prépare en tranches ; elle ne prend la place de l'ancienne qu'une fois prête */
function* montrerPas(o) {
  var T = taille(o), NX = T[0], NY = T[1], sc = NY / 64, B0 = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (var q = 0; q < o.vol.length; q++) if (o.vol[q]) {
    var c3 = [q % NX, (q / NX | 0) % NY, q / (NX * NY) | 0];
    for (var j = 0; j < 3; j++) { if (c3[j] < B0[j]) B0[j] = c3[j]; if (c3[j] >= B0[j + 3]) B0[j + 3] = c3[j] + 1; }
  }
  yield;
  /* elle tourne autour du milieu de sa boîte (cm : repère du maillage, centré) */
  o.cm = [0, 1, 2].map(function (j) { return (B0[j] + B0[j + 3]) / 2 - T[j] / 2; });
  var g = yield* V.maillagePas(o.vol, function (p) { return p > 0 && p !== V.PIECE; }, T), corps = yield* avecOrdre(g, sc), m = yield* V.maillagePas(o.vol, function (p) { return p === V.PIECE; }, T), piece = null;
  if (m.length) {
    var x = 0, y = 0, z = 0, n = m.length / 7, B = o.boitePiece = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (var i = 0; i < m.length; i += 7) { x += m[i]; y += m[i + 1]; z += m[i + 2]; for (var k = 0; k < 3; k++) { B[k] = Math.min(B[k], m[i + k]); B[k + 3] = Math.max(B[k + 3], m[i + k]); } }
    o.centrePiece = [x / n, y / n, z / n];
    piece = yield* avecOrdre(m, sc);
  } else o.centrePiece = null;
  oeuvre = o; o.numero = ++numero;
  jeter(tampons.sculpture); jeter(tampons.piece); tampons.sculpture = filet(corps, 8); tampons.piece = piece ? filet(piece, 8) : null;
  etat.piece.sortie = false; etat.piece.dx = etat.piece.dy = 0; etat.piece.q = null;
  /* départ brouillé ; un dessin, lui, se montre tout de suite */
  o.fiche = o.fiche || (o.original ? ficheDe('origine') : null) || { id: null, objets: [] };
  etat.q = o.dessin ? Q0.slice() : brouiller(o.fiche.depart || ORIGINE.depart, o.fiche.objets);
  etat.elan = [0, 0, 0]; etat.dore = [0, 0, 0]; tenu = {};
  yield* volumePas();
}
/* f() donne la sculpture (ou un générateur qui la rend) ; suite() : ce qu'on fait quand elle est là */
function montrer(f, suite) { PH.plusTard('sculpture', (function* () { var o = f(); if (o && o.next) o = yield* o; yield; yield* montrerPas(o); if (suite) suite(); })(), true); }
function ficheDe(id) {
  var S = PH.sculptures, l = S && S.liste;
  if (l) for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return id === 'origine' ? ORIGINE : null;
}

/* L'empreinte suit ce que la troisième ombre montre. */
function publierEmpreinte() {
  var t = V.projeter(oeuvre.vol, etat.piece.sortie ? V.PIECE : 0).t;
  PH.empreinte = V.empreinte(t);
  if (PH.dire) PH.dire('empreinte', PH.empreinte);
}

/* ---------- dessins gardés ---------- */
function code(m) { var s = ''; for (var i = 0; i < m.length; i++) s += m[i] ? '1' : '0'; return s; }
function decode(s) { var m = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) m[i] = s[i] === '1' ? 1 : 0; return m; }
function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
function garder(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* mémoire pleine ou interdite */ } }
function* charger() {
  var g = lire();
  if (g.a && g.b) travail = { a: decode(g.a), b: decode(g.b) };
  var o = g.applique && travail ? V.depuisDessins(travail.a, travail.b) : V.oeuvre(); if (g.applique && travail) o.dessin = true; yield; yield* montrerPas(o);
}

/* ---------- la table garnie : peinte une fois par taille d'écran ---------- */
var VSN = '#version 300 es\nlayout(location=0) in vec2 a;out vec2 uv;void main(){uv=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}';
var FSN = '#version 300 es\nprecision mediump float;in vec2 uv;uniform sampler2D s;out vec4 o;void main(){o=texture(s,uv);}';
function garnir() {
  var cle = W + 'x' + H + (images.table ? 'o' : '');
  if (nature && nature.cle === cle) return nature.t;
  var cv = document.createElement('canvas'), d = gl.canvas.width / W;
  cv.width = gl.canvas.width; cv.height = gl.canvas.height;
  var g = cv.getContext('2d'), u = H / 657, rnd = 5;
  function al() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
  g.scale(d, d);
  function X(x) { return W / 2 + (x - 666) * u; }
  function Y(y) { return y * u; }
  function ombre(x, y, rx, ry, force) {
    g.save(); g.translate(X(x), Y(y)); g.scale(rx * u, ry * u);
    var q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(8,3,0,' + force + ')'); q.addColorStop(0.65, 'rgba(8,3,0,' + force * 0.55 + ')'); q.addColorStop(1, 'rgba(8,3,0,0)');
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  }
  function forme(pts, style) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); }); g.closePath(); if (style) { g.fillStyle = style; g.fill(); } }
  /* la carte marine : côtes, sondes en points, rose et lignes de vent ; rien à lire */
  var C = [[912, 548], [1128, 538], [1172, 642], [906, 652]];
  ombre(1040, 602, 160, 68, 0.6);
  var gr = g.createLinearGradient(X(1000), Y(540), X(1060), Y(650)); gr.addColorStop(0, '#8d744c'); gr.addColorStop(0.5, '#b29a6c'); gr.addColorStop(1, '#6f5836');
  forme(C, gr);
  g.save(); forme(C); g.clip();
  function P(a, b) { var x0 = C[0][0] + (C[1][0] - C[0][0]) * a, y0 = C[0][1] + (C[1][1] - C[0][1]) * a, x1 = C[3][0] + (C[2][0] - C[3][0]) * a, y1 = C[3][1] + (C[2][1] - C[3][1]) * a; return [X(x0 + (x1 - x0) * b), Y(y0 + (y1 - y0) * b)]; }
  for (var i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (al() < 0.5 ? '70,45,20' : '235,215,170') + ',' + al() * 0.12 + ')'; var q = P(al(), al()); g.beginPath(); g.arc(q[0], q[1], (1 + al() * 9) * u, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(66,40,20,.38)'; g.lineWidth = 0.7 * u;
  for (i = 0; i < 16; i++) { var o = P(0.3, 0.55), a = i * Math.PI / 8; g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[0] + Math.cos(a) * 400 * u, o[1] + Math.sin(a) * 180 * u); g.stroke(); }
  for (i = 0; i < 3; i++) { g.beginPath(); g.ellipse(P(0.3, 0.55)[0], P(0.3, 0.55)[1], (10 + 9 * i) * u, (5 + 4 * i) * u, 0, 0, 7); g.stroke(); }
  g.lineWidth = 1.4 * u; g.strokeStyle = 'rgba(52,30,14,.7)';
  [[0.66, 0.3, 0.16], [0.82, 0.74, 0.11], [0.52, 0.86, 0.07]].forEach(function (I) {
    g.beginPath(); for (var k = 0; k <= 40; k++) { var an = k / 40 * 6.283, r = I[2] * (1 + 0.32 * Math.sin(an * 3 + I[0] * 9) + 0.2 * Math.sin(an * 7)); var q2 = P(I[0] + Math.cos(an) * r, I[1] + Math.sin(an) * r * 1.3); if (k) g.lineTo(q2[0], q2[1]); else g.moveTo(q2[0], q2[1]); }
    g.fillStyle = 'rgba(120,96,56,.45)'; g.fill(); g.stroke();
  });
  g.restore();
  g.strokeStyle = 'rgba(58,36,16,.7)'; g.lineWidth = 1.5 * u; forme(C); g.stroke();
  /* le livre, cuir et dorures */
  ombre(168, 594, 100, 34, 0.75);
  forme([[96, 578], [214, 562], [250, 588], [130, 606]], '#40180f');
  forme([[130, 606], [250, 588], [250, 600], [130, 619]], '#b59a6a');
  forme([[96, 578], [130, 606], [130, 619], [96, 591]], '#2a0f09');
  g.strokeStyle = 'rgba(196,152,78,.8)'; g.lineWidth = 1.6 * u; forme([[111, 579], [209, 566], [235, 586], [136, 601]]); g.stroke();
  g.strokeStyle = 'rgba(80,60,35,.6)'; g.lineWidth = 0.7 * u; for (i = 1; i < 4; i++) { g.beginPath(); g.moveTo(X(131), Y(606 + i * 3.1)); g.lineTo(X(249), Y(588 + i * 3)); g.stroke(); }
  var im = elements.table;
  if (im) {   /* lampe à huile, cordage, compas */
    var objet2 = function (sx, sy, sw, sh, x, y, w, teinte) {
      var h = w * sh / sw, t = document.createElement('canvas'); t.width = sw; t.height = sh;
      var c = t.getContext('2d'); c.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh); c.globalCompositeOperation = 'source-atop';
      var l = c.createLinearGradient(0, 0, sw, sh); l.addColorStop(0, teinte[0]); l.addColorStop(1, teinte[1]); c.fillStyle = l; c.fillRect(0, 0, sw, sh);
      g.drawImage(t, X(x - w / 2), Y(y - h), w * u, h * u);
    };
    var halo = g.createRadialGradient(X(62), Y(486), 0, X(62), Y(486), 90 * u); halo.addColorStop(0, 'rgba(255,170,70,.42)'); halo.addColorStop(1, 'rgba(255,150,60,0)');
    ombre(64, 548, 58, 16, 0.85); ombre(1276, 512, 72, 26, 0.7); ombre(1254, 632, 62, 24, 0.7);
    g.fillStyle = halo; g.fillRect(X(-30), Y(396), 184 * u, 180 * u);
    objet2(0, 0, 250, 436, 62, 552, 78, ['rgba(90,45,5,.3)', 'rgba(14,6,0,.5)']);
    var feu = g.createRadialGradient(X(62), Y(494), 0, X(62), Y(494), 17 * u); feu.addColorStop(0, 'rgba(255,230,160,.95)'); feu.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = feu; g.fillRect(X(44), Y(470), 36 * u, 44 * u);
    objet2(256, 0, 320, 197, 1276, 530, 126, ['rgba(60,28,4,.4)', 'rgba(10,4,0,.6)']);
    objet2(600, 0, 180, 121, 1250, 640, 92, ['rgba(40,18,0,.1)', 'rgba(10,4,0,.4)']);
  }
  var t = nature ? nature.t : gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  nature = { cle: cle, t: t };
  return t;
}

/* ---------- repères à l'écran ---------- */
function mise() {
  var c = gl.canvas;
  W = c.clientWidth || window.innerWidth; H = c.clientHeight || window.innerHeight;
  var h = Math.min(H, W / 2.08), dy = (H - h) * 0.55;
  var s = Math.max(W * 1.005 / 2172, h * 0.66 / 724);
  return { s: s, x: (W - 2172 * s) / 2, y: dy, w: 2172 * s, h: 724 * s, sol: dy + 724 * s - 4,
    cx: W / 2, cy: dy + h * 0.835, k: h / 657 * 3.35 * etat.zoom };
}
function ecran(i, m) { var e = ECRANS[i]; return [m.x + e[0] * m.s, m.y + e[1] * m.s, (e[2] - e[0]) * m.s, (e[3] - e[1]) * m.s]; }
function projeter3(p, m) {
  var c = Math.cos(PENTE), s = Math.sin(PENTE), yb = p[1] + 32, Y = yb * c - p[2] * s, Z = yb * s + p[2] * c, w = (DIST - Z) / DIST;
  return [m.cx + m.k * p[0] / w, m.cy - m.k * Y / w];
}
/* l'inverse : le point de la salle, à la profondeur z, qui se voit en (X, Y) */
function monde(X, Y, z, m) {
  var c = Math.cos(PENTE), s = Math.sin(PENTE), yd = (m.cy - Y) / m.k, yb = (yd * (DIST - z * c) + DIST * z * s) / (DIST * c + yd * s), w = (DIST - yb * s - z * c) / DIST;
  return [(X - m.cx) / m.k * w, yb - 32, z];
}
/* quaternions [x, y, z, w] : du volume à la salle */
function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
function qnorme(q) { var l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
function qaxe(x, y, z, a) { var l = Math.hypot(x, y, z); if (!l) return [0, 0, 0, 1]; var s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; }
/* tourner dans la salle d'un vecteur rotation (radians) */
function pousser(x, y, z) { var a = Math.hypot(x, y, z); if (a > 1e-6) { etat.q = qnorme(qmul(qaxe(x, y, z, a), etat.q)); etat.sale = true; } }
/* matrice rangée par lignes ; telle quelle dans un uniform mat3, elle va de la salle au volume */
function qmat(q) {
  var x = q[0], y = q[1], z = q[2], w = q[3];
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
function tournerV(R, p) { return [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]]; }
function scal(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vec(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function unit(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function melange(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }
function doux(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function zenith() { return Math.max(0, Math.min(1, 1 + etat.lampes[2].v / 0.95)); }
/* le décalage de la lampe i par rapport à son repos (celle du milieu a son repos bas à u = 0,55) */
function ecart2(i) { var l = etat.lampes[i], z = i === 2 ? zenith() : 0; return i === 2 ? [l.u - 0.55 * (1 - z), Math.max(0, -l.v - 0.95) + Math.min(0, -l.v)] : [l.u, l.v]; }
/* la lumière de la lampe i : d = sens du rayon, h et v = droite et haut de l'image sur la toile */
function rayon(i) {
  var a = i === 2 ? zenith() * Math.PI / 2 : 0, d = i === 0 ? [-S45, 0, -S45] : i === 1 ? [S45, 0, -S45] : [0, -Math.sin(a), -Math.cos(a)];
  var h = i === 0 ? [S45, 0, -S45] : i === 1 ? [S45, 0, S45] : [1, 0, 0], v = i === 2 ? [0, Math.cos(a), -Math.sin(a)] : [0, 1, 0], e = ecart2(i);
  d = unit([d[0] - (h[0] * e[0] + v[0] * e[1]) * 0.35, d[1] - (h[1] * e[0] + v[1] * e[1]) * 0.35, d[2] - (h[2] * e[0] + v[2] * e[1]) * 0.35]);
  return { d: d, h: h, v: v, e: e };
}
/* le milieu de la sculpture, qui flotte (et monte quand la lampe passe au-dessus) */
function milieu() { return [0, 2 + 24 * zenith(), 0]; }
/* où sont les bouches des lampes : alignées à l'écran avec la sculpture et leur toile */
function bouche(i, m) {
  var C = projeter3([0, 4, 0], m), R = ecran(TOILE[i], m), sx = R[0] + R[2] / 2, sy = R[1] + R[3] / 2, l = etat.lampes[i], e = ecart2(i);
  var k = i === 2 ? 1.1 : 0.9, X = C[0] + (C[0] - sx) * k, Y = C[1] + (C[1] - sy) * k;
  X = Math.max(W * 0.14, Math.min(W * 0.86, X)); Y = Math.min(H - (i === 2 ? 44 : 62) * Math.min(1, H / 657) - (H < 500 ? 12 : 0), Y);
  var p = monde(X, Y, i === 2 ? 100 : 72, m);
  if (i < 2) return [p[0] + l.u * 40, p[1] + l.v * 26, p[2]];
  var z = zenith(), haut = [0, 84, 14], b = Math.sin(Math.PI * z), q = melange([p[0] + e[0] * 40, p[1], p[2]], haut, z);
  q[0] += 70 * b + l.u * 30 * z; return q;
}
function pied(i, m) {
  if (i < 2) { var b = bouche(i, m); b = [b[0] - etat.lampes[i].u * 40, b[1], b[2]]; return auSol([b[0] * 1.24, -46, b[2] - 10], m); }
  var c = projeter3([0, 4, 0], m); return auSol([monde(c[0] + 135 * H / 657, H, 100, m)[0], -40, 96], m);
}

/* le socle reste dans l'image, même sur un petit écran */
function auSol(p, m) { var s = projeter3(p, m), bas = H - 20 * H / 657; return s[1] > bas ? monde(s[0], bas, p[2], m) : p; }

/* ---------- ce que les toiles montrent ---------- */
var tenu = {};
/* écart (axe, haut) entre l'objet et ce que la lampe i montre, et la rotation qui les accorderait */
function visee(q, i, obj) {
  var R = qmat(q), r = rayon(i), d = r.d, a = unit(tournerV(R, obj.axe)), s = scal(a, d) < 0 ? -1 : 1;
  var axe = Math.acos(Math.min(1, Math.abs(scal(a, d)))), h = tournerV(R, obj.haut), vd = scal(r.v, d), up = unit([r.v[0] - d[0] * vd, r.v[1] - d[1] * vd, r.v[2] - d[2] * vd]);
  var hd = scal(h, d); h = unit([h[0] - d[0] * hd, h[1] - d[1] * hd, h[2] - d[2] * hd]);
  var roul = Math.atan2(scal(vec(h, up), d), scal(h, up)), c = vec([a[0] * s, a[1] * s, a[2] * s], d), n = Math.hypot(c[0], c[1], c[2]) || 1;
  return { axe: axe, haut: Math.abs(roul), rot: [c[0] / n * axe + d[0] * roul, c[1] / n * axe + d[1] * roul, c[2] / n * axe + d[2] * roul] };
}
function brouiller(dep, objets) {
  var q = qnorme(dep.slice()), tout = objets || [];
  for (var essai = 0; essai < 24; essai++) {
    var net = tout.some(function (o) { return [0, 1, 2].some(function (i) { return visee(q, i, o).axe < 0.4; }); });
    if (!net) break;
    q = qnorme(qmul(qaxe(0.6, 0.3, 0.74, 0.7), q));
  }
  return q;
}
var noms = [];
function nommer(ecranI, nom) {
  var e = noms[ecranI];
  if (!e) { e = noms[ecranI] = document.createElement('div'); e.style.cssText = 'position:fixed;z-index:5;transform:translateX(-50%);font:italic 17px/1 Georgia,serif;color:#ffe2a0;text-shadow:0 1px 6px #000,0 0 12px #000;pointer-events:none;opacity:0;transition:opacity .5s;white-space:nowrap'; document.body.appendChild(e); }
  var R = ecran(ecranI, mise()), c = gl.canvas.getBoundingClientRect();
  e.textContent = nom; e.style.left = c.left + R[0] + R[2] / 2 + 'px'; e.style.top = c.top + R[1] + R[3] + 16 * H / 657 + 'px'; e.style.opacity = '1';
  clearTimeout(e.fin); e.fin = setTimeout(function () { e.style.opacity = '0'; }, 2000);
}
function cacherNoms() { noms.forEach(function (e) { if (e) e.style.opacity = '0'; }); }
function chercher(dt) {
  var f = oeuvre && oeuvre.fiche; if (!f || etat.batir < 1) return;
  var montre = [0, 0, 0];
  for (var i = 0; i < 3; i++) for (var j = 0; j < f.objets.length; j++) {
    var o = f.objets[j], k = i + ':' + o.id, v = !etat.eteinte[i] && (i < 2 || zenith() < 0.05 || o.axe[1]) ? visee(etat.q, i, o) : null;
    if (v && v.axe < 0.07 && v.haut < 0.122) {
      montre[i] = 1;
      if (tenu[k] !== true) {
        tenu[k] = (tenu[k] || 0) + dt;
        if (tenu[k] >= 0.5) {
          tenu[k] = true; etat.dore[TOILE[i]] = 1.6; nommer(TOILE[i], o.nom); cran2();
          if (PH.dire) PH.dire('trouve', { sculpture: f.id, objet: o.id, ecran: TOILE[i] });
          if (Object.keys(tenu).filter(function (x) { return tenu[x] === true; }).length > 1) etat.monte = 1.4;
        }
      }
    } else if (!v || v.axe > 0.2 || v.haut > 0.3) delete tenu[k];
  }
  if (montre[0] + montre[1] + montre[2] < 2) etat.deux = false; else if (!etat.deux) { etat.deux = true; etat.monte = 1.4; }
}
/* une note douce */
function cran2() { if (PH.sons && PH.sons.jouer) PH.sons.jouer('cuivre', { gain: 0.22, vitesse: 1.5 }); if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* sans vibreur */ } }
/* doigt levé, à moins de 4° d'une solution, elle s'ajuste doucement */
function aimant(dt) {
  var f = oeuvre && oeuvre.fiche, m = null; if (!f) return;
  for (var i = 0; i < 3; i++) if (!etat.eteinte[i]) f.objets.forEach(function (o) { var v = visee(etat.q, i, o); if (v.axe < 0.07 && v.haut < 0.122 && (!m || v.axe + v.haut < m.axe + m.haut)) m = v; });
  if (m && m.axe + m.haut > 0.004) { var k = Math.min(1, dt * 3.5); pousser(m.rot[0] * k, m.rot[1] * k, m.rot[2] * k); }
}

/* ---------- pas ---------- */
function pas(dt, t) {
  if (!pret) return;
  etat.t = t !== undefined ? t : etat.t + dt;
  var i, l, libre = !Object.keys(doigts).length;
  if (etat.yaw) { pousser(0, etat.yaw, 0); etat.yaw = 0; }
  if (libre) {
    var E = etat.elan, a = Math.hypot(E[0], E[1], E[2]);
    if (a > 0.03) { pousser(E[0] * dt, E[1] * dt, E[2] * dt); var am = Math.exp(-dt * 3.6); E[0] *= am; E[1] *= am; E[2] *= am; }
    if (a < 0.5 && etat.batir >= 1) aimant(dt);
    for (i = 0; i < 3; i++) {
      l = etat.lampes[i];
      var vu = i === 2 && l.v < -0.5 ? -0.95 : 0, uu = vu ? 0.55 : 0;
      if (l.vise) { uu = l.vise[0]; vu = l.vise[1]; }
      var d = Math.hypot(l.u - uu, l.v - vu);
      if (d > 0) {
        var k = Math.min(1, dt * 3); l.u += (uu - l.u) * k; l.v += (vu - l.v) * k;
        if (Math.hypot(l.u - uu, l.v - vu) < 0.004) { l.u = uu; l.v = vu; l.vise = null; }
        etat.sale = true;
      }
    }
  }
  /* les lampes s'allument et s'éteignent en douceur */
  for (i = 0; i < 3; i++) {
    var veut = etat.eteinte[i] ? 0 : 1, f = etat.feu[i];
    if (f !== veut) etat.feu[i] = veut > f ? Math.min(1, f + dt * 2.2) : Math.max(0, f - dt * 3);
    if (etat.dore[i] > 0) { etat.dore[i] = Math.max(0, etat.dore[i] - dt); etat.redore = true; }
  }
  if (etat.monte > 0) etat.monte = Math.max(0, etat.monte - dt);
  chercher(dt);
  if (etat.batir < 1) {
    etat.batir = Math.min(1, etat.batir + dt / 4.5);
    etat.compte = (etat.compte || 0) + dt;
    if (etat.batir === 1 || (etat.compte > 0.12 && !PH.enFile('volume'))) { etat.compte = 0; majTexture(); }
  }
  var p = etat.piece;
  if (!p.tenue) {
    var vx = p.sortie ? p.reposX : 0, vy = p.sortie ? p.reposY : 0, k2 = Math.min(1, dt * 7);
    p.dx += (vx - p.dx) * k2; p.dy += (vy - p.dy) * k2;
  }
  /* on n'écrit le zénith que lorsque notre lampe bouge : le film et la mer gardent la main */
  if (PH.phare && Math.abs(zenith() - (etat.zen || 0)) > 0.001) PH.phare.zenith = etat.zen = zenith();
}
function cran() { if (PH.dire) PH.dire('cran'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* sans vibreur */ } }

/* ---------- rendu ---------- */
/* la lumière utile de chaque toile (0 à 1) et du plateau */
function lumToile(i) { return i === 2 ? etat.feu[2] * (1 - doux(0, 0.35, zenith())) : etat.feu[i]; }
function lumPlateau() { return etat.feu[2] * doux(0.55, 1, zenith()); }
/* la fenêtre de l'ombre de la lampe i, en cases de 96×64×96 : celle de la toile, carrée quand elle tombe sur le plateau */
function fenetre(i) {
  var e = ECRANS[TOILE[i]], asp = (e[2] - e[0]) / (e[3] - e[1]), z = i === 2 ? doux(0.1, 0.55, zenith()) : 0;
  return [FEN * asp + (FENZ - FEN * asp) * z, FEN + (FENZ - FEN) * z];
}
function ombres(m, vif) {
  var u = pr.ombre, brute = vif ? 8 : 3; /* pendant un geste : un rayon sur quatre, au pas de 1,6 ; l'adoucissement qui suit rend le même bord */
  var T = taille(oeuvre), sc = T[1] / 64, R = qmat(etat.q), cm = oeuvre.cm;
  gl.useProgram(u.p); gl.bindVertexArray(tampons.quad); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, textures.vol); gl.uniform1i(u.vol, 1);
  gl.uniformMatrix3fv(u.R, false, R); gl.uniform3f(u.taille, T[0], T[1], T[2]); gl.uniform3f(u.c, cm[0] + T[0] / 2, cm[1] + T[1] / 2, cm[2] + T[2] / 2);
  for (var i = 0; i < 3; i++) {
    var B = rayon(i), F = fenetre(i), e = B.e, o = 20 * sc;
    gl.useProgram(u.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[brute].f); gl.viewport(0, 0, fbos[brute].w, fbos[brute].h); gl.uniform1f(u.pas, vif ? 1.6 * sc : 1);
    gl.uniform4f(u.r, 0, 0, 1, 1); gl.uniform2f(u.ecr, 1, 1);
    gl.uniform3fv(u.ax, B.h); gl.uniform3fv(u.v, B.v); gl.uniform3fv(u.d, B.d);
    gl.uniform3f(u.off, (B.h[0] * e[0] + B.v[0] * e[1]) * o, (B.h[1] * e[0] + B.v[1] * e[1]) * o, (B.h[2] * e[0] + B.v[2] * e[1]) * o);
    gl.uniform2f(u.fen, F[0] * sc, F[1] * sc);
    gl.uniform1f(u.div, Math.hypot(e[0], e[1]) * 0.004 / sc);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    var L = pr.lisse; gl.useProgram(L.p); gl.uniform4f(L.r, 0, 0, 1, 1); gl.uniform2f(L.ecr, 1, 1); gl.uniform1i(L.s, 2); gl.activeTexture(gl.TEXTURE2);
    var pasX = 0.9 / fbos[i].w, pasY = 0.9 / fbos[i].h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[4].f); gl.viewport(0, 0, fbos[4].w, fbos[4].h); gl.bindTexture(gl.TEXTURE_2D, fbos[brute].t); gl.uniform2f(L.d, pasX, 0); gl.uniform1f(L.serre, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[i].f); gl.bindTexture(gl.TEXTURE_2D, fbos[4].t); gl.uniform2f(L.d, 0, pasY); gl.uniform1f(L.serre, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    var P = pr.penombre, fl = 0.45 + Math.min(2.2, Math.hypot(e[0], e[1]) * 3); gl.useProgram(P.p); gl.uniform4f(P.r, 0, 0, 1, 1); gl.uniform2f(P.ecr, 1, 1); gl.uniform1i(P.s, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[4].f); gl.bindTexture(gl.TEXTURE_2D, fbos[i].t); gl.uniform2f(P.d, fl / fbos[i].w, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[5 + i].f); gl.bindTexture(gl.TEXTURE_2D, fbos[4].t); gl.uniform2f(P.d, 0, fl / fbos[i].h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/* les faisceaux dans une image au tiers : de la bouche à la sculpture, de la sculpture à la toile (ou au plateau) */
var fais = null, FB = new Float32Array(6), FD = new Float32Array(12), FA = new Float32Array(12);
function faisceaux(m, l, h) {
  if (!fais || fais.l !== l || fais.h !== h) { if (fais) { gl.deleteFramebuffer(fais.f); gl.deleteTexture(fais.t); } fais = { l: l, h: h, f: gl.createFramebuffer(), t: gl.createTexture() }; plate(fais, l, h); }
  var u = pr.fais, z = zenith(), C = projeter3(milieu(), m), i, I = [0, 0, 0];
  for (i = 0; i < 3; i++) {
    var b = projeter3(bouche(i, m), m), F = fenetre(i), fh = F[1] * ECH * m.k, fw = F[0] * ECH * m.k, R = ecran(TOILE[i], m);
    FB[i * 2] = b[0]; FB[i * 2 + 1] = b[1];
    if (i === 2 && z > 0) {
      var p = projeter3([0, -33, 0], m), w = FENZ * ECH * m.k, k = doux(0, 1, z);
      FD.set([C[0] - fw / 2, C[1] - fh / 2 * (1 - 0.6 * k), fw, fh * (1 - 0.6 * k)], 8);
      FA.set(melange(R, [p[0] - w / 2, p[1] - w * 0.17, w, w * 0.34], k), 8);
    } else { FD.set([C[0] - fw / 2, C[1] - fh / 2, fw, fh], i * 4); FA.set(R, i * 4); }
    I[i] = etat.feu[i];
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fais.f); gl.viewport(0, 0, l, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(u.p); gl.bindVertexArray(tampons.quad);
  [2, 3, 5].forEach(function (unite, j) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, fbos[5 + j].t); });
  gl.uniform1i(u.m0, 2); gl.uniform1i(u.m1, 3); gl.uniform1i(u.m2, 5);
  gl.uniform2f(u.ecr, W, H); gl.uniform2fv(u.B, FB); gl.uniform4fv(u.D, FD); gl.uniform4fv(u.A, FA); gl.uniform3fv(u.I, I); gl.uniform1f(u.zen, doux(0.1, 0.7, z));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null);
}
var LA = new Float32Array(9), LD = new Float32Array(9), LC = new Float32Array(9), LI = new Float32Array(3), POSE = new Float32Array(20), FEUX = new Float32Array(3);
function objet(f, M, batir) {
  gl.uniformMatrix4fv(pr.s.M, false, M); gl.uniform1f(pr.s.batir, batir === undefined ? 2 : batir);
  gl.bindVertexArray(f.vao); gl.drawArrays(gl.TRIANGLES, 0, f.n);
}
/* le décor : refait en entier si l'écran, l'approche, une image ou une lampe change ; sinon seules les trois toiles, quand une ombre bouge */
function peindreDecor(m, D, sales) {
  var i, u, fond = image('f1-chambre'), bois = image('planches'), nm = garnir();
  for (i = 0; i < 3; i++) FEUX[TOILE[i]] = lumToile(i);
  var sig = [m.x, m.y, m.s, m.k, W, H, !!fond, !!bois, nature.cle, FEUX[0].toFixed(3), FEUX[1].toFixed(3), FEUX[2].toFixed(3)].join(), tout = sig !== D.sig;
  if (!tout && !sales) return;
  D.sig = sig;
  gl.bindFramebuffer(gl.FRAMEBUFFER, D.f); gl.viewport(0, 0, D.l, D.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(tampons.quad);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fond);
  if (tout) {
    u = pr.fond; gl.useProgram(u.p); gl.uniform1i(u.img, 0); gl.uniform4f(u.im, m.x, m.y, m.w, m.h); gl.uniform3fv(u.feu, FEUX); gl.uniform2f(u.ecr, W, H); gl.uniform1f(u.aImg, fond ? 1 : 0); gl.uniform1f(u.sol, m.sol);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, bois || null); gl.uniform1i(u.planches, 3); gl.uniform1f(u.aBois, bois ? 1 : 0);
    for (i = 0; i < 4; i++) {
      var pb = i < 3 ? pied(i, m) : [0, -54, 6], pe = projeter3(pb, m), rx = (i < 3 ? 23 : 92) * m.k;
      POSE.set([pe[0] + 4 * m.k, pe[1] + (i < 3 ? 1 : 6) * m.k, rx, rx * (i < 3 ? 0.42 : 0.36)], i * 4);
    }
    POSE.set([-999, -999, 1, 1], 16); gl.uniform4fv(u.pose, POSE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  for (i = 0; i < 3; i++) {
    var j = TOILE[i], R = ecran(j, m), e = ECRANS[j], dx = D.l / W, dy = D.h / H, X = [R[0] - R[2] * 0.07, R[1] - R[3] * 0.11, R[2] * 1.14, R[3] * 1.22]; u = pr.toile; gl.useProgram(u.p);
    gl.uniform4f(u.r, X[0], X[1], X[2], X[3]); gl.uniform4f(u.R, R[0], R[1], R[2], R[3]); gl.uniform2f(u.ecr, W, H);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fbos[5 + i].t); gl.uniform1i(u.omb, 2);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fond); gl.uniform1i(u.img, 0); gl.uniform1f(u.aFond, fond ? 1 : 0);
    gl.uniform4f(u.im, m.x, m.y, m.w, m.h); gl.uniform3fv(u.feu, FEUX);
    gl.uniform4f(u.src, e[0] / 2172, e[1] / 724, (e[2] - e[0]) / 2172, (e[3] - e[1]) / 724);
    gl.uniform1f(u.lum, FEUX[j]); gl.uniform1f(u.dore, Math.min(1, etat.dore[j])); gl.uniform2f(u.px, 1 / fbos[i].w, 1 / fbos[i].h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!tout) { /* ce qui déborde de la table sur cette toile */
      gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(X[0] * dx), Math.floor(D.h - (X[1] + X[3]) * dy), Math.ceil(X[2] * dx) + 1, Math.ceil(X[3] * dy) + 1); garniture(nm); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
  }
  if (tout) garniture(nm);
  gl.disable(gl.BLEND);
}
function garniture(nm) {
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(pr.nature.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nm); gl.uniform1i(pr.nature.s, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
/* la matrice du volume dans la salle : tourné autour de son milieu C, à l'échelle 64/ny, plus un décalage */
function modele(o, q, C, dx, dy) {
  var R = qmat(q), k = ECH * 64 / taille(o)[1], c = tournerV(R, o.cm);
  return new Float32Array([R[0] * k, R[3] * k, R[6] * k, 0, R[1] * k, R[4] * k, R[7] * k, 0, R[2] * k, R[5] * k, R[8] * k, 0, C[0] - c[0] * k + dx, C[1] - c[1] * k + dy, C[2] - c[2] * k, 1]);
}
function dans(M, p) { return [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]]; }
function matPiece(m) {
  var p = etat.piece;
  return modele(oeuvre, p.q || etat.q, p.q ? p.C : milieu(), p.dx / m.k, -p.dy / m.k / Math.cos(PENTE));
}
/* le carré de l'écran où luit la pièce, en points de la cible (origine en bas) */
function carrePiece(m, S0) {
  var B = oeuvre.boitePiece, a = [1e9, 1e9, -1e9, -1e9], k, dx = S0.l / W, dy = S0.h / H, M = matPiece(m);
  for (k = 0; k < 8; k++) { var p = projeter3(dans(M, [B[k & 1 ? 3 : 0], B[k & 2 ? 4 : 1], B[k & 4 ? 5 : 2]]), m); a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); }
  var x0 = Math.max(0, Math.floor(a[0] * dx) - 14), x1 = Math.min(S0.l, Math.ceil(a[2] * dx) + 14), y0 = Math.max(0, Math.floor(S0.h - a[3] * dy) - 14), y1 = Math.min(S0.h, Math.ceil(S0.h - a[1] * dy) + 14);
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
}
/* le plateau et tout ce qui peut tourner dessus */
function carrePlateau(m, S0) {
  var a = [1e9, 1e9, -1e9, -1e9], k, dx = S0.l / W, dy = S0.h / H;
  for (k = 0; k < 48; k++) { var an = k * Math.PI / 12, p = projeter3([Math.cos(an) * 72, k < 24 ? -58 : 66, Math.sin(an) * 72], m); a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); }
  var x0 = Math.max(0, Math.floor(a[0] * dx)), x1 = Math.min(S0.l, Math.ceil(a[2] * dx)), y0 = Math.max(0, Math.floor(S0.h - a[3] * dy)), y1 = Math.min(S0.h, Math.ceil(S0.h - a[1] * dy));
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
}
/* une petite cible lissée, à la taille du plateau : ce qui tourne ne refait pas tout l'écran */
var petite = null;
function loupe(m, S0) {
  var q = carrePlateau(m, S0), l = q[2], h = q[3]; if (petite && petite.l === l && petite.h === h) return petite;
  if (petite) detruire(petite); petite = cibleLissee(l, h); return petite;
}
function rendre() {
  if (!pret) return;
  var m = mise(), c = gl.canvas, i, u, az = PH.phare ? PH.phare.azimut : etat.t * 0.5, sales = false;
  if (etat.yaw) { pousser(0, etat.yaw, 0); etat.yaw = 0; }
  if (etat.sale) { etat.gestes = (etat.gestes || 0) + 1; sales = true; ombres(m, etat.gestes > 2); etat.sale = false; }
  else if (etat.gestes) { sales = etat.gestes > 2; if (sales) ombres(m, false); etat.gestes = 0; } /* le geste est fini : les ombres au plus fin */
  gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(true);
  var redore = etat.redore; etat.redore = false;
  var D = cibleDecor(c.width, c.height); peindreDecor(m, D, sales || redore);
  var f = PH.reglage ? Math.min(1, PH.reglage.finesse / 0.7) : 1, S0 = cible(Math.round(c.width * f), Math.round(c.height * f)), L = etat.lampes, P = etat.piece;
  var sigL = [m.x, m.y, m.k, W, H, L[0].u, L[0].v, L[1].u, L[1].v, L[2].u, L[2].v, etat.feu.join(), P.dx, P.dy, etat.batir, oeuvre.numero, !!images['f1-chambre']].join(), sig = etat.q.join() + '/' + etat.volume, q;
  var lf = Math.round(S0.l * 0.4), hf = Math.round(S0.h * 0.4);
  if (sales || sigL !== etat.sigL || !fais || fais.l !== lf || fais.h !== hf) faisceaux(m, lf, hf);
  if (sigL !== etat.sigL || !etat.sig) objets(m, S0, null); /* une lampe, l'approche ou la pièce bouge : tout */
  else if (sig !== etat.sig) objets(m, S0, carrePlateau(m, S0)); /* la sculpture tourne : le plateau seul */
  else if (tampons.piece) { q = carrePiece(m, S0); if (q[2] && q[3]) objets(m, S0, q); }
  etat.sig = sig; etat.sigL = sigL;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  u = pr.fini; gl.useProgram(u.p); gl.bindVertexArray(tampons.quad);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, D.t); gl.uniform1i(u.F, 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, S0.t); gl.uniform1i(u.O, 2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, fais.t); gl.uniform1i(u.B, 3);
  gl.uniform4f(u.r, m.x, m.y, m.w, m.h); gl.uniform2f(u.ecr, W, H); gl.uniform1f(u.az, az); gl.uniform1f(u.t, etat.t % 600);
  /* deux objets à la fois : leurs faisceaux montent d'un ton */
  var ton = 1 + 0.6 * Math.sin(Math.PI * Math.min(1, etat.monte / 1.4));
  for (i = 0; i < 3; i++) { TOI.set(ecran(i, m), i * 4); FRE[i] = 1 + 0.012 * Math.sin(etat.t * 9 + i * 2); TE[i] = i < 2 || etat.monte ? ton : 1; } gl.uniform4fv(u.e, TOI); gl.uniform3fv(u.fr, FRE); gl.uniform3fv(u.te, TE);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
}
var TOI = new Float32Array(12), FRE = new Float32Array(3), TE = new Float32Array(3);
/* les objets, sur fond transparent ; `carre` : seulement ce morceau de l'image */
function objets(m, S0, carre) {
  var i, u, fond = image('f1-chambre');
  var O = carre ? loupe(m, S0) : S0;
  if (carre && (carre[2] > O.l || carre[3] > O.h)) carre[2] = Math.min(carre[2], O.l), carre[3] = Math.min(carre[3], O.h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, O.fm); gl.viewport(carre ? -carre[0] : 0, carre ? -carre[1] : 0, S0.l, S0.h);
  if (carre) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, carre[2], carre[3]); }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  u = pr.s; gl.useProgram(u.p);
  var T = taille(oeuvre), R = qmat(etat.q), C = milieu(), zf = lumPlateau(), B = [];
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fond || null); gl.uniform1i(u.env, 0);
  gl.uniform4f(u.cam, m.cx, m.cy, m.k, H); gl.uniform3f(u.vue, PENTE, DIST, W);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, textures.vol); gl.uniform1i(u.vol, 1); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, textures.grille); gl.uniform1i(u.grille, 4);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, fbos[7].t); gl.uniform1i(u.omb, 5);
  for (i = 0; i < 3; i++) {
    B[i] = bouche(i, m); var r = rayon(i).d;
    LA.set([B[i][0], B[i][1] + 14, B[i][2] + 26], i * 3); LD.set([-r[0], -r[1], -r[2]], i * 3); LC.set(unit([B[i][0] - C[0], B[i][1] - C[1] + 12, (B[i][2] - C[2]) * 0.25]), i * 3); LI[i] = etat.feu[i];
  }
  gl.uniform3fv(u.la, LA); gl.uniform3fv(u.ld, LD); gl.uniform3fv(u.lc, LC); gl.uniform1fv(u.li, LI); gl.uniform1f(u.t, etat.t); gl.uniformMatrix3fv(u.Rm, false, R); gl.uniform3f(u.taille, T[0], T[1], T[2]);
  gl.uniform1f(u.zf, zf); gl.uniform1f(u.fz, FENZ * ECH);
  objet(tampons.disque, pose(0, -33, 0, 66, 0.8, 66, 0));
  gl.uniform1f(u.zf, 0);
  objet(tampons.pied, pose(0, -33, 0, 62, 0.8, 62, 0));
  for (i = 0; i < 12; i++) {
    var ar = i * Math.PI / 6 + 0.26, rx = Math.cos(ar) * 58, rz = Math.sin(ar) * 58;
    if (i % 2) objet(tampons.cyl, pose(rx, -47, rz, 2.2, 9, 2.2));
    else {   /* roues debout, face au visiteur */
      var rr = i % 4 ? 7 : 9;
      objet(tampons.roue, entre([rx, -42, rz], [rx + Math.cos(ar) * 2, -42, rz + Math.sin(ar) * 2], rr));
    }
  }
  for (i = 0; i < 3; i++) { gl.uniform1f(u.af, etat.feu[i]); lampe(i, m, B[i], C); }
  gl.activeTexture(gl.TEXTURE0);
  objet(tampons.sculpture, modele(oeuvre, etat.q, C, 0, 0), etat.batir);
  if (tampons.piece) {
    if (etat.piece.q) gl.uniformMatrix3fv(u.Rm, false, qmat(etat.piece.q));
    objet(tampons.piece, matPiece(m), etat.batir);
  }
  lueurs(m);
  gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
  if (carre) gl.disable(gl.SCISSOR_TEST);
  var w2 = carre ? carre[2] : S0.l, h2 = carre ? carre[3] : S0.h;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, O.fm); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, O.f);
  gl.blitFramebuffer(0, 0, w2, h2, 0, 0, w2, h2, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
  if (carre) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, O.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S0.f); gl.blitFramebuffer(0, 0, w2, h2, carre[0], carre[1], carre[0] + w2, carre[1] + h2, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
var bouches = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
/* une lampe de laiton : sa bouche en B, tournée vers la sculpture */
function lampe(i, m, B, C) {
  var p = pied(i, m), z = i === 2 ? zenith() : 0;
  var d = unit([C[0] - B[0], C[1] - B[1], C[2] - B[2]]), dx = d[0], dy = d[1], dz = d[2];
  var arriere = [B[0] - dx * 21, B[1] - dy * 21, B[2] - dz * 21], h = [arriere[0] + dx * 5, arriere[1] + dy * 5, arriere[2] + dz * 5];
  var coude = [(p[0] + h[0]) / 2 + (i === 0 ? 17 : i === 1 ? -17 : 12 + 26 * z), (p[1] + h[1]) / 2 + 3, (p[2] + h[2]) / 2 + 4];
  var bas = [p[0], p[1] + 11, p[2]];
  objet(tampons.socle, pose(p[0], p[1], p[2], 13.5, 8, 13.5));
  for (var k = 0; k < 4; k++) { var an = k * 1.5708 + 0.5; objet(tampons.boule, pose(p[0] + Math.cos(an) * 11, p[1] + 3.6, p[2] + Math.sin(an) * 11, 1.3, 0.9, 1.3)); }
  /* bras double, rotules moletées */
  for (k = -1; k <= 1; k += 2) {
    objet(tampons.cyl, entre([bas[0], bas[1], bas[2] + k * 2.6], [coude[0], coude[1], coude[2] + k * 2.6], 1.25));
    objet(tampons.cyl, entre([coude[0], coude[1], coude[2] + k * 2.6], [arriere[0], arriere[1], arriere[2] + k * 2.6], 1.15));
  }
  objet(tampons.molette, entre([bas[0], bas[1], bas[2]], [bas[0], bas[1], bas[2] + 3.6], 4));
  objet(tampons.molette, entre([coude[0], coude[1], coude[2]], [coude[0], coude[1], coude[2] + 3.6], 4.2));
  objet(tampons.molette, entre([arriere[0], arriere[1], arriere[2]], [arriere[0], arriere[1], arriere[2] + 3.6], 3.6));
  var bout = [arriere[0] + dx * 20, arriere[1] + dy * 20, arriere[2] + dz * 20];
  var M = entre(arriere, bout, 9.4);
  objet(tampons.tete, M); objet(tampons.dedans, M); objet(tampons.fente, M);
  objet(tampons.ampoule, pose(arriere[0] + dx * 19, arriere[1] + dy * 19, arriere[2] + dz * 19, 4, 4, 4));
  bouches[i][0] = B[0]; bouches[i][1] = B[1]; bouches[i][2] = B[2];
}
/* la lueur autour de chaque ampoule */
var FAN = new Float32Array(16 * 9);
function lueurs(m) {
  var u = pr.cone; gl.useProgram(u.p); gl.uniform2f(u.ecr, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  gl.bindVertexArray(tampons.lueur); gl.bindBuffer(gl.ARRAY_BUFFER, tampons.lueurB);
  for (var i = 0; i < 3; i++) {
    var c = projeter3(bouches[i], m), R = 21 * m.k;
    for (var k = 0; k < 16; k++) {
      var a = k * Math.PI / 8, b = (k + 1) * Math.PI / 8;
      FAN.set([c[0], c[1], 1, c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, 0, c[0] + Math.cos(b) * R, c[1] + Math.sin(b) * R, 0], k * 9);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, FAN);
    gl.uniform4f(u.coul, 1, 0.74, 0.42, 0.75 * etat.feu[i]);
    gl.drawArrays(gl.TRIANGLES, 0, 48);
    for (k = 0; k < 16; k++) { a = k * Math.PI / 8; b = a + Math.PI / 8; var r1 = R * (k % 2 ? 0.16 : 0.42), r2 = R * (k % 2 ? 0.42 : 0.16); FAN.set([c[0], c[1], 1, c[0] + Math.cos(a) * r1, c[1] + Math.sin(a) * r1, 0, c[0] + Math.cos(b) * r2, c[1] + Math.sin(b) * r2, 0], k * 9); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, FAN); gl.uniform4f(u.coul, 1, 0.92, 0.75, etat.feu[i]); gl.drawArrays(gl.TRIANGLES, 0, 48);
  }
  gl.disable(gl.BLEND); gl.depthMask(true);
}

/* ---------- doigts ---------- */
function surPiece(x, y, m) {
  if (!oeuvre.centrePiece || !tampons.piece) return false;
  var p = projeter3(dans(matPiece(m), oeuvre.centrePiece), m);
  return Math.hypot(x - p[0], y - p[1]) < 34 * H / 657 * etat.zoom;
}
function quelleLampe(x, y, m) {
  for (var i = 0; i < 3; i++) {
    var b = projeter3(bouche(i, m), m), c = projeter3(milieu(), m), l = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1, t = 22 * H / 657;
    if (Math.hypot(x - b[0] - (b[0] - c[0]) / l * t, y - b[1] - (b[1] - c[1]) / l * t) < Math.max(34, 40 * H / 657)) return i;
  }
  return -1;
}
var dernier = 0;
function doigt(type, x, y, id) {
  if (!pret || panneau) return;
  var m = mise(), d = doigts[id];
  if (/down|debut|start|pose|bas/.test(type)) {
    d = doigts[id] = { x: x, y: y, x0: x, y0: y, quoi: 'tour', long: 0 };
    etat.elan = [0, 0, 0];
    var n = Object.keys(doigts).length;
    if (n > 1) { for (var k in doigts) doigts[k].quoi = 'pince'; return; }
    var l = quelleLampe(x, y, m);
    if (surPiece(x, y, m)) { d.quoi = 'piece'; etat.piece.tenue = true; d.px = etat.piece.dx; d.py = etat.piece.dy; }
    else if (l >= 0) { d.quoi = 'lampe'; d.l = l; etat.lampes[l].vise = null; }
    return;
  }
  if (!d) return;
  if (/move|bouge|glisse/.test(type)) {
    var dx = x - d.x, dy = y - d.y;
    d.long += Math.hypot(dx, dy);
    if (d.quoi === 'pince') {   /* écarter : approcher ; tordre : tourner dans le plan de l'écran */
      for (var o in doigts) if (+o !== +id && doigts[o] !== d) {
        var ax = d.x - doigts[o].x, ay = d.y - doigts[o].y, bx = x - doigts[o].x, by = y - doigts[o].y, av = Math.hypot(ax, ay);
        if (av > 20) {
          etat.zoom = Math.max(0.85, Math.min(1.35, etat.zoom * Math.hypot(bx, by) / av));
          pousser(0, 0, -Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
        }
        break;
      }
    } else if (d.quoi === 'tour') {   /* la boule sous le doigt */
      var k2 = 0.0085 * 657 / H, maint = performance.now(), dt = Math.max(0.008, Math.min(0.1, (maint - dernier) / 1000));
      pousser(dy * k2, dx * k2, 0); etat.elan = [dy * k2 / dt * 0.7, dx * k2 / dt * 0.7, 0]; dernier = maint;
    } else if (d.quoi === 'lampe' && d.long > 8) {
      var L = etat.lampes[d.l];
      L.u = Math.max(-0.7, Math.min(0.7, L.u + dx * 0.0042)); L.v = Math.max(d.l === 2 ? -1.1 : -0.6, Math.min(d.l === 2 ? 0 : 0.6, L.v - dy * 0.0042));
      if (d.l === 1 && PH.phare) PH.phare.azimut += dx * 0.01;
      etat.sale = true;
    } else if (d.quoi === 'piece') {
      var p = etat.piece, gx = d.px + x - d.x0, gy = d.py + y - d.y0, g = Math.hypot(gx, gy);
      if (!p.sortie && g < 70) { p.dx = gx * 0.16; p.dy = gy * 0.16; } /* elle résiste */
      else {
        if (!p.sortie) { p.sortie = true; p.q = etat.q.slice(); p.C = milieu(); majTexture(); cran(); }
        p.dx += (gx - p.dx) * 0.6; p.dy += (gy - p.dy) * 0.6;
      }
    }
    d.x = x; d.y = y;
    return;
  }
  /* levé */
  delete doigts[id];
  var P = etat.piece, court = d.long < 12;
  if (d.quoi === 'tour' && performance.now() - dernier > 90) etat.elan = [0, 0, 0];
  if (d.quoi === 'piece') {
    P.tenue = false;
    var loin = Math.hypot(P.dx, P.dy);
    if (P.sortie && (court || loin < 50)) { P.sortie = false; P.q = null; P.dx = P.dy = 0; majTexture(); cran(); }
    else if (P.sortie) {   /* lâchée, elle se pose */
      var dx0 = P.dx, dy0 = P.dy; P.dx = P.dy = 0;
      var ici = projeter3(dans(matPiece(m), oeuvre.centrePiece), m), sol = projeter3([0, -34, 58], m);
      P.dx = dx0; P.dy = dy0; P.reposX = P.dx; P.reposY = Math.max(0, sol[1] - ici[1]);
    }
    publierEmpreinte();
  } else if (d.quoi === 'lampe' && court) { etat.eteinte[d.l] = !etat.eteinte[d.l]; cran(); }
}

/* ---------- boutons et dessin au doigt ---------- */
function bouton(texte, parent, f) {
  var b = document.createElement('button'); b.textContent = texte;
  b.style.cssText = 'font:15px/1 Georgia,serif;color:#e9d8ad;background:rgba(24,15,10,.82);border:1px solid #8a6a37;border-radius:22px;padding:11px 18px;margin:0 5px;pointer-events:auto';
  PH.appui(b, f); parent.appendChild(b); return b;
}
/* les commandes de la chambre sont dans les menus communs (ph-menu.js) */
function boutons() { if (PH.surLanterne) PH.surLanterne(); }
function reposer() { etat.yaw = 0; etat.eteinte = [false, false, false]; etat.lampes.forEach(function (l) { l.u = l.v = 0; l.vise = null; }); cacherNoms(); }
function courante(id) { if (PH.sculptures) PH.sculptures.courante = id; }
function choisir(mien) {
  reposer(); courante('origine');
  if (!mien) etat.lampes[2].u = 0.55, etat.lampes[2].v = -0.95;
  montrer(function () { if (!mien) return V.oeuvre(); var o = V.depuisDessins(travail.a, travail.b); o.dessin = true; return o; }, function () { etat.batir = 0; publierEmpreinte(); if (PH.vue === 'lanterne') boutons(); });
  var g = lire(); g.applique = mien; garder(g);
}
/* une sculpture de la galerie, à son orientation de départ (l'île, elle, ne change pas) */
function sculpture(id) {
  var S = PH.sculptures, f = ficheDe(id); if (!f) return false;
  reposer(); courante(id); etat.lampes[2].u = 0.55; etat.lampes[2].v = -0.95;
  montrer(function () {
    var o = id === 'origine' ? V.oeuvre() : S.fabriquerPas ? S.fabriquerPas(id) : S.fabriquer(id);
    if (o.next) return (function* () { var r = yield* o; r.fiche = f; return r; })();
    o.fiche = f; return o;
  }, function () { etat.batir = 0; if (id === 'origine') publierEmpreinte(); if (PH.vue === 'lanterne') boutons(); });
  return true;
}


function dessiner() {
  if (panneau) return;
  doigts = {};
  var masques = [travail ? travail.a.slice() : new Uint8Array(NX * NY), travail ? travail.b.slice() : new Uint8Array(NZ * NY)];
  var gomme = false, propose = null;
  panneau = document.createElement('div');
  panneau.style.cssText = 'position:fixed;inset:0;z-index:30;background:rgba(5,8,14,.9);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#e9d8ad;font:16px Georgia,serif;touch-action:none';
  var rang = document.createElement('div'); rang.style.cssText = 'display:flex;gap:22px'; panneau.appendChild(rang);
  var toiles = masques.map(function (M, n) {
    var c = document.createElement('canvas'); c.width = 576; c.height = 384;
    c.style.cssText = 'width:min(45vw,108vh);border:7px solid #6d5230;border-radius:8px;background:#cfd6cc;touch-action:none;box-shadow:0 0 40px #000';
    rang.appendChild(c);
    var x2 = c.getContext('2d'), dernier = {};
    function peindre(ev) {
      var r = c.getBoundingClientRect(), x = (ev.clientX - r.left - 7) / (r.width - 14) * NX, y = NY - (ev.clientY - r.top - 7) / (r.height - 14) * NY;
      var a = dernier[ev.pointerId] || [x, y], ray = gomme ? 5 : 3, nb = Math.ceil(Math.hypot(x - a[0], y - a[1])) + 1;
      for (var s = 0; s <= nb; s++) {
        var px = a[0] + (x - a[0]) * s / nb, py = a[1] + (y - a[1]) * s / nb;
        for (var j = Math.max(0, py - ray | 0); j < Math.min(NY, py + ray + 1); j++)
          for (var i = Math.max(0, px - ray | 0); i < Math.min(NX, px + ray + 1); i++)
            if (Math.hypot(i + 0.5 - px, j + 0.5 - py) <= ray) M[j * NX + i] = gomme ? 0 : 1;
      }
      dernier[ev.pointerId] = [x, y]; propose = null; dire(''); peint(n);
    }
    c.addEventListener('pointerdown', function (ev) { ev.preventDefault(); c.setPointerCapture(ev.pointerId); delete dernier[ev.pointerId]; peindre(ev); });
    c.addEventListener('pointermove', function (ev) { if (dernier[ev.pointerId]) peindre(ev); });
    c.addEventListener('pointerup', function (ev) { delete dernier[ev.pointerId]; garderDessins(); });
    return { c: c, x: x2 };
  });
  var texte = document.createElement('div'); texte.style.cssText = 'min-height:20px;text-align:center'; panneau.appendChild(texte);
  var barre = document.createElement('div'); panneau.appendChild(barre);
  function dire(s) { texte.textContent = s; if (!propose) { oui.style.display = non.style.display = 'none'; } }
  function peint(n) {
    var x2 = toiles[n].x, M = masques[n];
    x2.clearRect(0, 0, 576, 384); x2.fillStyle = '#2a2430';
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) if (M[j * NX + i]) x2.fillRect(i * 6, (NY - 1 - j) * 6, 6.4, 6.4);
    if (propose) {
      var P = n ? propose.b : propose.a;
      x2.fillStyle = 'rgba(200,90,30,.85)';
      for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) if (P[j * NX + i] && !M[j * NX + i]) x2.fillRect(i * 6, (NY - 1 - j) * 6, 6, 6);
      x2.fillStyle = 'rgba(190,40,30,.16)';
      propose.bandes.forEach(function (b) { x2.fillRect(0, (NY - 1 - b.y1) * 6, 576, (b.y1 - b.y0 + 1) * 6); });
    }
  }
  function garderDessins() {
    if (!masques[0].some(Boolean) && !masques[1].some(Boolean)) return;
    travail = { a: masques[0].slice(), b: masques[1].slice() };
    var g = lire(); g.a = code(travail.a); g.b = code(travail.b); garder(g);
  }
  function fermer() { panneau.remove(); panneau = null; boutons(); }
  function batir() {
    garderDessins(); reposer();
    montrer(function () { var o = V.depuisDessins(travail.a, travail.b); o.dessin = true; return o; }, function () { etat.batir = 0; publierEmpreinte(); if (PH.vue === 'lanterne') boutons(); });
    etat.lampes[2].u = 0; etat.lampes[2].v = 0;
    var g = lire(); g.applique = true; garder(g);
    fermer();
  }
  var outil = bouton('Gomme', barre, function () { gomme = !gomme; outil.textContent = gomme ? 'Crayon' : 'Gomme'; });
  bouton('Effacer tout', barre, function () { masques[0].fill(0); masques[1].fill(0); propose = null; dire(''); peint(0); peint(1); });
  bouton('Construire', barre, function () {
    var na = masques[0].some(Boolean), nb = masques[1].some(Boolean);
    if (!na || !nb) { dire('Il faut un dessin sur chaque verre.'); return; }
    var co = V.contradictions(masques[0], masques[1]);
    if (co.ok) { batir(); return; }
    propose = co; oui.style.display = non.style.display = '';
    texte.textContent = 'Les hauteurs rouges n’existent que sur un verre. Ajouter les traits orange ?';
    peint(0); peint(1);
  });
  var oui = bouton('Oui, ajouter', barre, function () { masques[0].set(propose.a); masques[1].set(propose.b); batir(); });
  var non = bouton('Non, je corrige', barre, function () { dire(''); });
  oui.style.display = non.style.display = 'none';
  bouton('Fermer', barre, function () { garderDessins(); fermer(); });
  document.body.appendChild(panneau);
  peint(0); peint(1);
}

if (PH.preparer) PH.preparer(function () { return preparer(); }, programmes);
PH.vues.lanterne = {
  chauffer: function () { var tout = function () { etat.sale = true; etat.sig = ''; etat.sigL = ''; if (decor) decor.sig = ''; rendre(); etat.gestes = 0; }; tout.vue = true; return [function () { mise(); garnir(); }, tout]; },
  entrer: function () { etat.sale = true; doigts = {}; boutons(); },
  sortir: function () { if (panneau) { panneau.remove(); panneau = null; } doigts = {}; cacherNoms(); },
  pas: pas, rendre: rendre, doigt: doigt,
  actions: {
    dessiner: dessiner, choisir: choisir, sculpture: sculpture,
    /* rotation libre (radians) : autour de la verticale, de l'horizontale, de l'axe de l'écran (manette) */
    tourner: function (dx, dy, dz) { pousser(dy || 0, dx || 0, dz || 0); },
    original: function () { return !!(oeuvre && oeuvre.original); }, aDessin: function () { return !!travail; }, enDessin: function () { return !!panneau; },
    descendre: function () { if (oeuvre && oeuvre.dessin) publierEmpreinte(); if (PH.aller) PH.aller('mer'); }
  },
  /* pour les vérifications */
  etat: etat, repere: function () { var m = mise(); return { m: m, tete: [0, 1, 2].map(function (i) { return projeter3(bouche(i, m), m); }), piece: oeuvre.centrePiece ? projeter3(dans(matPiece(m), oeuvre.centrePiece), m) : null }; },
  dessins: function (a, b) { travail = { a: a, b: b }; choisir(true); PH.finirTravauxVite(); etat.batir = 1; etat.lampes[2].u = 0; etat.lampes[2].v = 0; majTexture(); PH.finirTravauxVite(); }
};
})();
