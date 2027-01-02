/* Voyages — briques/raccord · la troisième preuve : la rosace de la cathédrale. On tourne la grande roue, les verres glissent, toute la nef change de couleur.
   Trois choses, sans toucher au manoir (options avant, dessiner, lumiere de MANOIR.ouvrir) :
   · le dessin : un kaléidoscope à douze secteurs, fonction de l'angle de la roue (au repos, le dessin de départ : rien n'est touché) ;
   · la lumière : la mise au ton du rendu est défaite, la part « sable » des -parts (la lumière de la rosace) change de verre, puis le ton est refait.
     Cela donne une carte de correction par vue, refaite seulement quand le dessin change (petite pendant qu'on tourne), appliquée à la vue entière ;
   · le verre lui-même, la couronne, les pignons et la poussière colorée, dessinés dans la pièce.
   ROSACE.ouvrir(hote, { images: { verre, masque }, vue }) → promesse. */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, RACCORD = racine.RACCORD, R = racine.ROSACE = {};
  const borne = MR.borne, lisse = MR.lisse, TAU = Math.PI * 2;
  const DENT = TAU / 96, CRAN = DENT * 2;   // la couronne a 96 dents ; le cliquet tombe toutes les deux
  const CENTRE = [0, 10.6, -26.24], RAYON = 4.7, CARTES = { petite: [512, 287], pleine: [1024, 573] };

  /* ---------- nuanceurs ---------- */
  const COMMUN = `
const vec3 Y=vec3(.2126,.7152,.0722);
vec3 ecr(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 lin(vec3 c){return mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c));}
/* la mise au ton du rendu (finir.py, dosage de la cathédrale) */
const mat3 AG=mat3(.842479062253094,.0423282422610123,.0423756549057051, .0784335999999992,.878468636469772,.0784336, .0792237451477643,.0791661274605434,.879142973793104);
const float EXPO=1.9725,SAT=1.13,PUIS=2.05;
vec3 agx(vec3 t){vec3 x=clamp((log2(max(AG*t,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=x*x,x4=x2*x2;vec3 v=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
v=pow(max(v,0.),vec3(PUIS));float l=dot(v,Y);v=clamp(inverse(AG)*(l+(v-l)*SAT),0.,1.);vec3 r=1.-v;return v+r*r*r*vec3(.016,.030,.038);}
/* la pierre et le verre sont gauchis à la construction (forge.gauchir) : on retire ce déplacement ; q = (est, hauteur) */
vec2 droit(vec2 q){float x=q.x,z=q.y,y=26.24;return q-vec2(.085*sin(.42*z+.31*y+.6)+.05*sin(.93*z-.7*x+2.),.075*sin(.62*x+.4*z+1.)+.06*sin(.71*y-.35*z+.4)+.022*sin(1.9*(x-y)));}
vec3 sature(vec3 c,float k){float V=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b));if(V<1e-5)return c;float s=(V-m)/V,s2=min(s*k,1.);return max(V-(V-c)*(s2/max(s,1e-5)),0.);}
`;
  /* le dessin : des éclats dans une chambre qui tourne devant deux miroirs (douze secteurs) */
  const FS_DESSIN = MR.BRUIT + COMMUN + `in vec2 vUv;uniform float uA,uPx;out vec4 o;
vec2 h2(vec2 p){return vec2(ha(p+1.7),ha(p+9.2));}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
/* les teintes : quatre familles de verres, qui se relaient lentement quand la roue tourne */
vec3 teinte(float k,float fam){int i=int(fract(k)*6.);int f=int(mod(fam,4.));
vec3 c;
if(f==0)c=i==0?vec3(.08,.22,.86):i==1?vec3(.05,.66,.72):i==2?vec3(.95,.16,.42):i==3?vec3(1.,.72,.10):i==4?vec3(.52,.16,.82):vec3(.10,.70,.34);
else if(f==1)c=i==0?vec3(.86,.07,.10):i==1?vec3(1.,.46,.04):i==2?vec3(1.,.80,.16):i==3?vec3(.70,.05,.36):i==4?vec3(.98,.90,.66):vec3(.46,.03,.18);
else if(f==2)c=i==0?vec3(.04,.20,.70):i==1?vec3(.08,.58,.90):i==2?vec3(.04,.62,.48):i==3?vec3(.55,.92,.80):i==4?vec3(.22,.16,.66):vec3(.90,.95,.96);
else c=i==0?vec3(.20,.62,.16):i==1?vec3(.72,.84,.14):i==2?vec3(.98,.60,.12):i==3?vec3(.05,.44,.40):i==4?vec3(.90,.30,.48):vec3(.40,.20,.60);
return c;}
vec3 verre(float k){float s=uA*.16+fract(k*7.3)*.6,f=floor(s),m=smoothstep(.42,.58,fract(s));   // chaque verre change de famille à son heure : jamais de teintes boueuses
return mix(teinte(k,f),teinte(k,f+1.),m);}
void main(){
vec2 p=vec2(vUv.x*2.-1.,1.-vUv.y*2.);float r=length(p);if(r>1.){o=vec4(0.,0.,0.,1.);return;}
float w=.5235988,q=abs(mod(atan(p.x,p.y)+w*.5,w)-w*.5);       // douze secteurs en miroir, un pétale en haut
vec2 c=r*vec2(sin(q),cos(q));
/* le fond : des verres sertis au plomb, qui glissent dans la chambre tournante */
vec2 o0=vec2(.09,.52),g=rot(uA*.9)*(c-o0)+o0+vec2(.05*sin(uA*.37),.04*cos(uA*.53));
g+=(vec2(br(g*9.),br(g*9.+31.))-.5)*.022;
vec2 s=g*10.5,i=floor(s);float d1=9.,d2=9.;vec2 id=vec2(0.),v1=vec2(0.),v2=vec2(0.);
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=i+vec2(float(x),float(y)),h=h2(k);vec2 v=k+.5+.38*sin(h*6.283+uA*(1.1+h.yx))-s;float d=dot(v,v);if(d<d1){d2=d1;v2=v1;d1=d;v1=v;id=k;}else if(d<d2){d2=d;v2=v;}}
float bord=dot(.5*(v1+v2),normalize(v2-v1+1e-5))/10.5;          // distance au joint, en rayons de rosace
vec3 col=verre(ha(id+3.));
/* l'épaisseur : verre coulé, stries, cœur plus mince et plus clair, bourrelet près du plomb */
float stries=br(rot(ha(id)*6.28)*s*vec2(1.4,7.)),onde=br(s*2.3+id);
col*=.34+.62*stries+.52*onde;
/* chaque verre a sa densité, et un dégradé d'un bord à l'autre (verre coulé à la main) */
col*=.55+.75*ha(id+13.);col*=clamp(1.+dot(s-floor(s)-.5,vec2(cos(ha(id)*6.28),sin(ha(id)*6.28)))*.55,.5,1.4);
if(ha(id+29.)>.86)col=mix(col,vec3(.86,.90,.84),.55*br(s*3.));col=mix(col,col*col*1.15,smoothstep(.09,0.,bord)*.7);
col+=vec3(.10)*smoothstep(.028,.014,bord)*smoothstep(.008,.014,bord);
/* le chanfrein : un côté de chaque verre accroche la lumière, l'autre reste dans l'ombre */
{float cote=dot(normalize(v2-v1+1e-5),vec2(-.6,.8)),pres=smoothstep(.036,.012,bord);col=col*(1.-.45*pres*max(-cote,0.))+(col*.9+.07)*pres*max(cote,0.);}
col*=.86+.28*br(g*95.);
float plomb=1.-smoothstep(.0085-uPx,.0085+uPx,bord);
/* les éclats libres, posés les uns sur les autres : ils tombent, tournent, se croisent */
for(int n=0;n<22;n++){float fn=float(n);vec2 h=h2(vec2(fn,3.)),j=h2(vec2(fn,11.));
 float ray=.10+.88*sqrt(fract(h.x+.031*sin(uA*.6+fn))),an=j.x*6.283+uA*(.25+.9*h.y)*(mod(fn,2.)<1.?1.:-.7);
 vec2 ce=ray*vec2(sin(an),cos(an));ce=vec2(abs(ce.x)*.9,ce.y<0.?-ce.y:ce.y);
 float t=.024+.050*j.y*j.y+.014*ray;vec2 d=rot(uA*(j.x-.5)*3.+fn)*(c-ce);if(dot(d,d)>t*t*4.)continue;
 float cotes=3.+floor(h.y*3.),a=atan(d.x,d.y),pas=6.283/cotes;float dist=cos(floor(.5+a/pas)*pas-a)*length(d*vec2(1.,.72+.5*j.x))-t*.8;
 if(dist<.008){float dedans=1.-smoothstep(-uPx,uPx,dist);vec3 e=verre(j.x+.37*h.x);
  e*=.45+1.0*br(rot(fn)*d*vec2(28.,90.));e*=.75+.5*smoothstep(-t,t,dot(d,vec2(-.6,.8)));
  col=mix(col,mix(e,e*col*2.6,.45),dedans*.9);plomb*=1.-dedans;
  col+=vec3(.5,.52,.55)*smoothstep(.004,0.,abs(dist+.006))*.45*smoothstep(-.3,.8,dot(normalize(d+1e-5),vec2(-.6,.8)));
  plomb=max(plomb,1.-smoothstep(.0050-uPx,.0050+uPx,abs(dist)));}}
/* la rose : un cœur et deux couronnes de pétales qui respirent avec la roue */
{float rc=.185+.012*sin(uA*.8);float l=length(vec2((q-.0)*r*2.0,r-rc*.62))-rc*.38;if(r<rc){float cle=r<.065?.62:.30+.25*step(0.,l);cle+=.17*step(.125,r);vec3 e=verre(cle+.05*floor(uA*.5));if(r<.065)e=mix(e,vec3(1.,.92,.62),.45);
 e*=.55+.75*br(c*40.)+.25*br(c*9.);col=e;plomb=max(1.-smoothstep(.006-uPx,.006+uPx,abs(l)),1.-smoothstep(.006-uPx,.006+uPx,abs(r-.065)));}
 plomb=max(plomb,1.-smoothstep(.011-uPx,.011+uPx,abs(r-rc)));}
{float t=mod(q*r,.052)-.026;float rb=.905;if(abs(r-rb)<.036){float cle=floor(q*r/.052);vec3 e=verre(ha(vec2(cle,floor(uA*1.3+cle*.37)))*.999);float rond=length(vec2(t,r-rb))-.020;
 col=mix(col*.55,mix(e,vec3(1.),.18),1.-smoothstep(-uPx,uPx,rond));plomb=1.-smoothstep(.004-uPx,.004+uPx,abs(rond));}
 plomb=max(plomb,1.-smoothstep(.007-uPx,.007+uPx,abs(abs(r-rb)-.038)));}
/* petites bulles prises dans le verre */
{vec2 b=(rot(uA*.9)*(c-o0)+o0)*31.,k=floor(b);vec2 h=h2(k+5.);if(ha(k+41.)>.80){vec2 d=b-k-.25-.5*h;float t=.07+.12*h.x*h.x,l=length(d);
 float an=smoothstep(t,t*.75,l);col=mix(col,col*.72,an*smoothstep(t*.2,t*.8,l));col+=vec3(.55)*smoothstep(t*.45,0.,length(d-vec2(-.35,.35)*t))*an+vec3(.14)*an*smoothstep(t*.6,t,l);}}
col=mix(col,vec3(.018,.016,.022),clamp(plomb,0.,1.));
col*=1.-.22*smoothstep(.96,1.,r);
o=vec4(lin(clamp(col,0.,1.)),1.);}`;

  /* la carte de correction d'une vue : rapport (nouveau / ancien) de chaque point de son panorama */
  const FS_CARTE = COMMUN + `in vec2 vUv;uniform sampler2D uPano,uParts,uLoin,uC0,uC1,uInv;uniform mat3 uBase;uniform vec3 uPos;uniform float uM,uLod1;out vec4 o;
vec3 agxInv(vec3 d){vec3 v=d;for(int i=0;i<5;i++){vec3 r=1.-v;v=clamp(d-r*r*r*vec3(.016,.030,.038),0.,1.);}
v=AG*v;float l=dot(v,Y);v=clamp(l+(v-l)/SAT,0.,1.);v=pow(v,vec3(1./PUIS));
vec3 x;for(int i=0;i<3;i++){float f=clamp(v[i],0.,1.)*1023.;int k=int(min(f,1022.));x[i]=mix(texelFetch(uInv,ivec2(k,0),0).r,texelFetch(uInv,ivec2(k+1,0),0).r,f-float(k));}
return max(inverse(AG)*exp2(x*16.5-12.47393),0.);}
vec3 flou(sampler2D T,vec2 u,float lod){float e=exp2(lod)/1024.*.6;return (textureLod(T,u+vec2(e,e),lod).rgb+textureLod(T,u+vec2(-e,e),lod).rgb+textureLod(T,u+vec2(e,-e),lod).rgb+textureLod(T,u+vec2(-e,-e),lod).rgb)*.25;}
void main(){
vec3 ancien=texture(uPano,vUv).rgb;float g=texture(uParts,vUv).g;vec4 un=vec4(.5,.5,.5,1.);if(g<.004||uM<=0.){o=un;return;}
float a=(vUv.x-.5)*2.617994,b=(.5-vUv.y)*1.466077;vec3 d=uBase*vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
float dist=1./max(texture(uLoin,vUv).r,1e-3);if(dist>45.&&d.y<-.02)dist=-uPos.y/d.y;   // le sol de la nef manque à la carte des distances
vec3 P=uPos+d*dist,Pb=vec3(P.x,-P.z,P.y);const vec3 S=vec3(6.5,72.,41.);
float k=(26.24-S.y)/min(Pb.y-S.y,-1.);vec2 q=droit(vec2(S.x+(Pb.x-S.x)*k,S.z+(Pb.z-S.z)*k))-vec2(0.,10.6);vec2 n=q/${RAYON.toFixed(2)};
float mm=clamp((1.03-length(n))/.06,0.,1.)*step(Pb.y,25.45);
/* les vitraux des côtés luisent de leur propre verre : ni leur dessin ni leur couleur ne bougent */
float vitre=smoothstep(.80,.92,g);if(abs(Pb.x)>7.7&&Pb.z>2.5)mm*=1.-vitre;
if(Pb.y>23.&&length(Pb.xz-vec2(0.,10.6))<5.6)mm*=.4;   // la nacelle et ses cordes, à contre-jour
float loin=clamp((26.-Pb.y)/30.,0.,1.);vec2 u=vec2((n.x+1.)*.5,(1.-n.y)*.5);
vec3 moy0=sature(textureLod(uC0,vec2(.5),11.).rgb,1.35),moy1=sature(textureLod(uC1,vec2(.5),11.).rgb,1.35);
float gain=dot(moy0,Y)/max(dot(moy1,Y),1e-4);              // même énergie totale que le dessin de départ
vec3 c0=mix(sature(flou(uC0,u,2.8),1.35),sature(flou(uC0,u,4.4),1.35),loin);
vec3 c1=mix(sature(flou(uC1,u,max(2.8-uLod1,0.)),1.35),sature(flou(uC1,u,max(4.4-uLod1,0.)),1.35),loin)*gain;
c1=mix(vec3(dot(c1,Y)),c1,.86);
vec3 t=agxInv(ecr(ancien))/EXPO;float Ls=g*dot(t,Y),y0=dot(c0,Y);
vec3 s0=min(Ls*c0/max(y0,1e-4),t),s1=min(Ls/max(y0,.012),45.*Ls)*c1;
float r=dot(s1,Y)/max(Ls,1e-6);if(r>1.)s1*=(1.+.6*(1.-exp(-(r-1.)/.6)))/r;   // les vifs un peu tassés : rien ne brûle
vec3 dedans=max(t-s0,0.)+s1,dehors=max(t+Ls*(1.-vitre)*(moy1*gain/max(moy0,1e-3)-1.),0.);
vec3 neuf=lin(mix(ecr(ancien),agx(mix(dehors,dedans,mm)*EXPO),uM));
o=vec4(sqrt(clamp((neuf+.004)/(ancien+.004)/4.,0.,1.)),1.);}`;
  const FS_APPLIQUE = 'in vec2 vUv;uniform sampler2D uPano,uCarte;out vec4 o;void main(){vec3 k=texture(uCarte,vUv).rgb;k*=k*4.;o=vec4(max((texture(uPano,vUv).rgb+.004)*k-.004,0.),1.);}';

  /* le verre dans la pièce, la couronne et les pignons au poste */
  const FS_VERRE = () => MR.PANO + MR.BRUIT + COMMUN + `uniform vec3 uO,uD,uH,uF,uPos;uniform vec2 uT,uR;uniform mat3 uBase;uniform sampler2D uPano,uParts,uLoin,uC0,uC1,uMasque;uniform sampler2D uZones;uniform vec4 uFl;uniform float uM,uPoste,uA,uTemps;out vec4 o;
const vec3 CAM=vec3(0.,10.6,-17.9);const float TX=.965689;
float masqueDir(vec3 r){if(r.z>-.01)return 0.;vec2 m=vec2(.5+r.x/-r.z/(2.*TX),.5-r.y/-r.z/(2.*TX/1.5));if(m.x<0.||m.x>1.||m.y<0.||m.y>1.)return 0.;return textureLod(uMasque,m,0.).r;}
vec3 dirDe(vec2 u){float a=(u.x-.5)*2.617994,b=(.5-u.y)*1.466077;return uBase*vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));}
/* le panorama éclairé comme le décor (les bougies tremblent) */
vec3 decor(vec2 u){vec3 x=textureLod(uPano,u,0.).rgb,p=textureLod(uParts,u,0.).rgb;float z=dot(textureLod(uZones,u,0.),uFl)+1.;return x*(p.r*z+p.g+p.b+max(1.-p.r-p.g-p.b,0.));}
/* ailleurs, la part V sépare le verre de la pierre, sauf là où une lanterne s'y reflète : on reprend alors le masque du poste (sa moitié sans nacelle, en miroir), un peu rentré */
float jour(vec2 p){vec2 w=droit(p);w.x=-abs(w.x);vec2 d=p-droit(p);float a=1.;for(int i=0;i<5;i++){vec2 e=i==0?vec2(0.):.09*vec2(i<3?float(i*2-3):0.,i>2?float(i*2-7):0.);a=min(a,masqueDir(vec3(w+d*vec2(-1.,1.)+e,${CENTRE[2].toFixed(2)})-CAM));}return a;}
void main(){
vec2 nd=gl_FragCoord.xy/uR*2.-1.;vec3 ray=uF+uD*nd.x*uT.x+uH*nd.y*uT.y;if(ray.z>-.05)discard;
float t=(${CENTRE[2].toFixed(2)}-uO.z)/ray.z;if(t<0.)discard;vec3 q=uO+ray*t;
vec2 w=droit(q.xy)-vec2(0.,10.6);float rho=length(w)/${RAYON.toFixed(2)};
vec3 rel=q-uPos;vec2 uv=pano(rel,uBase);if(uv.x<.001||uv.x>.999||uv.y<.001||uv.y>.999)discard;
float devant=step(textureLod(uLoin,uv,0.).r*length(rel),1.045);
if(rho<1.02&&uM>0.){
 float a=uPoste>.5?smoothstep(.08,.6,masqueDir(rel)):max(smoothstep(.70,.90,textureLod(uParts,uv,0.).g),jour(q.xy))*devant;a*=uM;if(a<.004)discard;
 vec2 u=vec2(w.x/${RAYON.toFixed(2)}+1.,1.-w.y/${RAYON.toFixed(2)})*.5;
 vec3 moy0=textureLod(uC0,vec2(.5),11.).rgb,moy1=textureLod(uC1,vec2(.5),11.).rgb;float gain=clamp(dot(moy0,Y)/max(dot(moy1,Y),1e-4),.6,1.6);
 vec3 c=textureGrad(uC1,u,dFdx(u),dFdy(u)).rgb*gain;
 /* la lampe du dehors, plus forte au milieu ; le verre ondule : des reflets qui glissent */
 float vague=br(w*2.3+vec2(uTemps*.05,0.)),lampe=1.75*(.78+.44*br(w*.9+7.))*(1.14-.34*rho*rho);
 vec3 e=c*lampe+vec3(.055,.062,.075)+vec3(.20,.22,.26)*pow(max(0.,br(w*5.+vague*2.+uA*.7)-.55)*2.2,3.)*smoothstep(0.,.06,dot(c,Y));
 vec3 vu=lin(agx(e*EXPO));o=vec4(vu*a,a);return;}
if(uPoste<.5)discard;
/* la couronne dentée tourne avec la roue */
float tour=mod(uA,${DENT.toFixed(6)});
if(rho>1.035&&rho<1.185&&tour>1e-4){
 float ca=cos(tour),sa=sin(tour);vec2 v=q.xy-vec2(0.,10.6),v2=vec2(ca*v.x-sa*v.y,sa*v.x+ca*v.y)+vec2(0.,10.6);
 vec3 r2=vec3(v2,q.z)-uPos;float m2=masqueDir(r2),m=masqueDir(rel);
 if(m2>.5)o=vec4(decor(pano(r2,uBase)),1.);else if(m>.5)o=vec4(decor(pano(vec3(v*1.075+vec2(0.,10.6),q.z)-uPos,uBase))*.62,1.);else discard;return;}
/* les deux pignons (peints dans la vue du poste), à l'envers et plus vite */
vec2 px=uv*vec2(2048.,1147.);
for(int i=0;i<2;i++){vec2 ce=i==0?vec2(613.,961.):vec2(681.,953.);float ry=i==0?25.:42.,da=i==0?mod(-uA*9.6,.628318):mod(uA*5.6,.523599);
 vec2 v=px-ce;float l=length(v);if(l<ry&&(i==1||length(px-vec2(681.,953.))>30.)&&abs(da)>1e-4){float ca=cos(da),sa=sin(da);vec2 u2=(ce+vec2(ca*v.x-sa*v.y,sa*v.x+ca*v.y))/vec2(2048.,1147.);
  if(masqueDir(dirDe(u2))>.5){o=vec4(decor(u2),1.);return;}
  if(masqueDir(rel)>.5){o=vec4(decor(uv)*.5,1.);return;}}}
discard;}`;

  /* la poussière dans la lumière de la rosace : elle prend la couleur du verre qu'elle a traversé */
  const VS_GRAINS = `uniform mat4 uVP;uniform vec3 uO,uPos;uniform mat3 uBase;uniform sampler2D uLoin,uC0,uC1;uniform float uT,uM,uHp;out vec3 vC;
float h(float n){return fract(sin(n*91.7+4.1)*43758.5453);}
`;
  const FS_GRAINS = 'in vec3 vC;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(d,d));o=vec4(vC*a*a,0.);}';
  const VS_POUSSIERE = () => MR.PANO + VS_GRAINS + `void main(){float i=float(gl_VertexID);
float r=sqrt(h(i))*.96,an=h(i+.13)*6.2832;vec2 n=r*vec2(sin(an),cos(an));vec3 p0=vec3(n.x*${RAYON.toFixed(2)},10.6+n.y*${RAYON.toFixed(2)},${CENTRE[2].toFixed(2)});
vec3 dir=normalize(p0-vec3(6.5,41.,-72.));float s=fract(h(i+.31)+uT*(.0025+.004*h(i+.57)));
vec3 p=p0+dir*s*40.+.16*vec3(sin(uT*.31+i),sin(uT*.23+i*1.7),sin(uT*.27+i*2.3));
vec3 rel=p-uPos;float vu=step(textureLod(uLoin,pano(rel,uBase),0.).r*length(rel),1.01)*step(.05,p.y);
vec2 u=vec2(n.x+1.,1.-n.y)*.5;vec3 c=mix(textureLod(uC0,u,4.).rgb,textureLod(uC1,u,3.).rgb,uM);
float scint=.35+.65*pow(.5+.5*sin(uT*(.6+1.7*h(i+.77))+i),3.);
vC=(c*1.6+.04)*scint*smoothstep(0.,.06,s)*smoothstep(1.,.75,s)*vu*.55;
gl_Position=uVP*vec4(p,1.);if(vu<.5)gl_Position=vec4(2.,2.,2.,1.);
gl_PointSize=clamp((.014+.024*h(i+.9)*h(i+.9))*uHp/max(distance(p,uO),.8),1.5,7.);}`;

  /* ---------- la mise au ton à l'envers : la courbe d'AgX, lue à rebours ---------- */
  const courbeInverse = () => {
    const poly = (x) => 15.5 * x ** 6 - 40.14 * x ** 5 + 31.96 * x ** 4 - 6.868 * x ** 3 + .4298 * x ** 2 + .1191 * x - .00232;
    const N = 4096, ys = new Float64Array(N); let m = -1; for (let i = 0; i < N; i++) { m = Math.max(m, poly(i / (N - 1))); ys[i] = m; }
    const out = new Float32Array(1024); let j = 0; for (let i = 0; i < 1024; i++) { const y = i / 1023; while (j < N - 2 && ys[j + 1] < y) j++; const d = ys[j + 1] - ys[j]; out[i] = borne((j + (d > 0 ? borne((y - ys[j]) / d, 0, 1) : 0)) / (N - 1), 0, 1); } return out;
  };

  /* ---------- l'expérience ---------- */
  const T = R.etat = { a: 0, w: 0, vise: 0, tenu: null, fait: 0, m: 0, pret: false, dessinA: null, dessinM: 0, cle: '', calme: 0, crans: 0, cartes: 0, dernierMs: 0 };
  let sources = null, gl = null, P = null, C0 = null, masque = null, inv = null, dessins = {}, cartes = {}, dessin = null, son = null, dit = null;

  const textureImage = async (src, mips) => { const i = new Image(); i.src = src; await i.decode(); const t = await MR.televerser(i, { mips }); return t; };
  const creerDessin = (n) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.log2(n) + 1, gl.SRGB8_ALPHA8, n, n);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, n, c: MR.reunir(n, n, [t]) };
  };
  const preparer = async (images) => {
    gl = MR.gl; sources = images;
    P = { dessin: MR.programme('rosace, dessin', null, FS_DESSIN), carte: MR.programme('rosace, carte', null, FS_CARTE), applique: MR.programme('rosace, application', null, FS_APPLIQUE), verre: MR.programme('rosace, verre', null, FS_VERRE()), grains: MR.programme('rosace, poussière', VS_POUSSIERE(), FS_GRAINS) };
    inv = MR.texture(1024, 1, [gl.R32F, gl.RED, gl.FLOAT], gl.NEAREST, courbeInverse());
    C0 = await textureImage(images.verre, true); const im = new Image(); im.src = images.masque; await im.decode(); masque = await MR.televerser(im, { brut: true });
    dessins = { petit: creerDessin(512), grand: creerDessin(1024) };
    for (const [n, [l, h]] of Object.entries(CARTES)) cartes[n] = MR.cible(l, h, [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV]);
    await new Promise((ok) => { const voir = () => (Object.values(P).every((p) => p.fini()) ? ok() : setTimeout(voir, 30)); voir(); });
    Object.values(P).forEach((p) => p.verifier());
    T.pret = true;
  };
  const net = () => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); };
  const dessiner = (petit) => {
    const d = dessins[petit ? 'petit' : 'grand']; net(); d.c.viser(); P.dessin.utiliser().f('uA', T.a).f('uPx', 1.4 / d.n); MR.plein();
    gl.bindTexture(gl.TEXTURE_2D, d.t); gl.generateMipmap(gl.TEXTURE_2D); dessin = d; T.dessinA = T.a;
  };
  /* recolorer une vue : la carte de correction, puis la vue entière. La vue d'origine est gardée telle quelle */
  const recolorer = (v, petit) => {
    const K = cartes[petit ? 'petite' : 'pleine'], E = MANOIR.interne();
    if (v.teint && v.pano !== v.teint) { gl.deleteTexture(v.teint); v.teint = null; v.origine = null; }   // la vue a été rechargée
    if (!v.origine) v.origine = v.pano;
    if (T.m <= 0) { v.pano = v.origine; if (v.teint) { gl.deleteTexture(v.teint); v.teint = null; } v.cle = T.cle; E.decor.cle = ''; return; }
    if (!v.teint) { const t = MR.texture(2048, 1147, [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE]); v.teint = t; v.cibleTeinte = MR.reunir(2048, 1147, [t]); }
    const t0 = performance.now(); net(); K.viser();
    P.carte.utiliser().tex('uPano', 0, v.origine).tex('uParts', 1, v.parts).tex('uLoin', 2, v.loin).tex('uC0', 3, C0).tex('uC1', 4, dessin.t).tex('uInv', 5, inv).m3('uBase', v.b3).v('uPos', v.pos).f('uM', T.m).f('uLod1', Math.log2(1024 / dessin.n)); MR.plein();
    v.cibleTeinte.viser(); P.applique.utiliser().tex('uPano', 0, v.origine).tex('uCarte', 1, K.t); MR.plein();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); v.pano = v.teint; v.cle = T.cle; v.fin = !petit; E.decor.cle = ''; T.cartes++; T.dernierMs = performance.now() - t0;
  };
  const oublier = (v) => { if (v.teint) gl.deleteTexture(v.teint); if (v.cibleTeinte) gl.deleteFramebuffer(v.cibleTeinte.fb); if (v.origine && v.origine !== v.pano && gl.isTexture(v.origine)) gl.deleteTexture(v.origine); v.teint = v.origine = v.cibleTeinte = null; v.cle = ''; };

  /* la roue : lourde, avec un cliquet */
  const rouler = (dt) => {
    const avant = T.a;
    if (T.tenu) T.w += ((T.vise - T.a) * 16 - T.w * 6.5) * dt;
    else if (T.a !== T.vise || T.w) {
      T.w *= Math.exp(-dt * 1.1);
      if (Math.abs(T.w) < .22) { const c = Math.round((T.a + T.w * .3) / CRAN) * CRAN; T.w += ((c - T.a) * 40 - T.w * 7) * dt; if (Math.abs(c - T.a) < 4e-4 && Math.abs(T.w) < 6e-3) { T.a = c; T.w = 0; } }
    }
    T.w = borne(T.w, -1.5, 1.5); T.a += T.w * dt; if (!T.tenu) T.vise = T.a;
    const d = T.a - avant; if (!d) return;
    T.fait += Math.abs(d); T.m = lisse(0, .55, T.fait);
    if (son) { son.frotte(d * .8); if (Math.floor(T.a / CRAN + .5) !== Math.floor(avant / CRAN + .5)) { son.clic(.55 + .3 * Math.min(1, Math.abs(T.w))); T.crans++; } }
  };
  R.tourner = (da) => { T.vise += da; T.w += da * 1.5; };

  /* ce que le manoir appelle avant chaque image */
  const avancer = (dt) => {
    const E = MANOIR.interne(); if (!T.pret || !E || !E.vue) return;
    /* contexte perdu puis rendu : le manoir se rouvre, la roue garde son angle et nous refaisons nos textures */
    if (gl !== MR.gl) { T.pret = false; dessin = null; T.dessinA = null; preparer(sources); return; }
    if (roue && !roue.isConnected) E.hote.append(roue, dit);
    rouler(dt);
    const bouge = !!T.tenu || Math.abs(T.w) > .03; T.calme = bouge ? 0 : T.calme + dt;
    const petit = bouge || T.calme < .12;
    const change = T.dessinA === null || Math.abs(T.a - T.dessinA) > 4e-4 || Math.abs(T.m - T.dessinM) > .004 || (!petit && dessin.n < 1024);
    if (change) { dessiner(petit); T.dessinM = T.m; T.cle = T.a.toFixed(4) + ':' + T.m.toFixed(3); }
    for (const S of E.decor.scenes.values()) if (S.vues) for (const v of S.vues.values()) if (!v.prete && v.origine) oublier(v);
    const v = E.vue; if (v.prete && (v.cle !== T.cle || v.teint && v.pano !== v.teint || !petit && T.m > 0 && !v.fin)) recolorer(v, petit);
    /* au repos, les autres vues en mémoire sont mises à jour, une de temps en temps : on y arrive sans attendre */
    else if (T.calme > 1.2 && !E.trans) for (const S of E.decor.scenes.values()) { if (!S.vues) continue; const u = [...S.vues.values()].find((x) => x.prete && (x.cle !== T.cle || T.m > 0 && !x.fin)); if (u) { recolorer(u, false); T.calme = .6; } }
    manivelle(E);
  };

  /* ce que le manoir appelle en dessinant la pièce, après le décor éclairé (mélange prémultiplié déjà posé) */
  const peindre = (C, v) => {
    const E = MANOIR.interne(); if (!T.pret || !dessin || !v.prete) return;
    const vie = MANOIR.souffler();
    P.verre.utiliser().v('uO', C.o).v('uD', C.d).v('uH', C.h3).v('uF', C.f).v('uPos', v.pos).f('uT', C.tx, C.ty).f('uR', C.L, C.Hc).m3('uBase', v.b3).v('uFl', vie.flammes).f('uM', T.m).f('uPoste', v.id === 'verre' ? 1 : 0).f('uA', T.a).f('uTemps', C.t % 600)
      .tex('uPano', 0, v.pano).tex('uParts', 1, v.parts).tex('uLoin', 2, v.loin).tex('uC0', 3, C0).tex('uC1', 4, dessin.t).tex('uMasque', 5, masque).tex('uZones', 6, v.zones); MR.plein();
    P.grains.utiliser().m4('uVP', C.VP).v('uO', C.o).v('uPos', v.pos).m3('uBase', v.b3).f('uT', C.t % 3600).f('uM', T.m).f('uHp', C.H / C.ty / 2).tex('uLoin', 0, v.loin).tex('uC0', 1, C0).tex('uC1', 2, dessin.t);
    gl.bindVertexArray(MR.vide); gl.drawArrays(gl.POINTS, 0, 1500);
    gl.activeTexture(gl.TEXTURE0);
  };

  /* ---------- les gestes ---------- */
  let roue = null;
  const manivelle = (E) => {
    if (!roue) return; const ici = E.vue.id === 'verre' && !E.trans;
    if (roue.hidden === ici) roue.hidden = !ici;
    if (ici) roue.firstElementChild.style.transform = 'rotate(' + (T.a * 5) + 'rad)';
  };
  /* le disque à l'écran : centre et rayon en points */
  const disque = () => {
    const E = MANOIR.interne(), C = E && E.C; if (!C) return null;
    const c = C.ecran(CENTRE), h = C.ecran([CENTRE[0], CENTRE[1] + RAYON, CENTRE[2]]);
    if (c[2] < .5) return null;
    const x = c[0] * E.w, y = (1 - c[1]) * E.hh; return { x, y, r: Math.hypot(h[0] * E.w - x, (1 - h[1]) * E.hh - y) };
  };
  R.disque = disque;
  const sonner = () => { if (!son && RACCORD.son) { son = RACCORD.son(); son.allumer(true); } };
  const montrer = (texte) => { if (!dit) return; dit.textContent = texte; dit.classList.add('la'); clearTimeout(dit._t); dit._t = setTimeout(() => dit.classList.remove('la'), 2600); };

  const ecouter = (hote) => {
    const pos = (e) => { const b = hote.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const angle = (p, c) => Math.atan2(c.y - p.y, p.x - c.x);
    let clic = null;
    const prendre = (e) => {
      const E = MANOIR.interne(); if (!E || !T.pret) return;
      const surRoue = roue && e.target.closest && e.target.closest('.rz-manivelle'), surToile = e.target === E.toile;
      if (!surRoue && !surToile) return;
      const p = pos(e), D = disque(); sonner();
      let c = null;
      if (surRoue) { const b = roue.getBoundingClientRect(), h = hote.getBoundingClientRect(); c = { x: b.left - h.left + b.width / 2, y: b.top - h.top + b.height / 2, r: b.width / 2 }; }
      else if (E.vue.id === 'verre' && !E.trans && D && Math.hypot(p.x - D.x, p.y - D.y) < D.r * 1.12) c = D;
      if (!c) { clic = { id: e.pointerId, x: p.x, y: p.y, t: performance.now() }; return; }
      e.stopPropagation(); e.preventDefault();
      T.tenu = { id: e.pointerId, c, a: angle(p, c), x: p.x, y: p.y, x0: p.x, y0: p.y, t: performance.now(), roue: !!surRoue }; T.vise = T.a;
    };
    const bouger = (e) => {
      const q = T.tenu; if (!q || q.id !== e.pointerId) return; e.stopPropagation();
      const p = pos(e), a = angle(p, q.c); let d = a - q.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      /* tout près du moyeu, l'angle s'affole : le doigt y pousse comme sur le bord */
      const l = Math.hypot(p.x - q.c.x, p.y - q.c.y), k = borne(l / (q.c.r * (q.roue ? .35 : .3)), 0, 1);
      T.vise += d * k * (q.roue ? .55 : 1); T.vise = borne(T.vise, T.a - .7, T.a + .7); q.a = a; q.x = p.x; q.y = p.y;
    };
    const lacher = (e) => {
      const q = T.tenu;
      if (q && q.id === e.pointerId) { e.stopPropagation(); T.tenu = null; if (Math.hypot(q.x - q.x0, q.y - q.y0) < 8 && performance.now() - q.t < 400) T.w += .9; return; }
      if (!clic || clic.id !== e.pointerId) return;
      const p = pos(e), court = e.type === 'pointerup' && Math.hypot(p.x - clic.x, p.y - clic.y) < 9 && performance.now() - clic.t < 450; clic = null;
      const E = MANOIR.interne(), D = disque();
      /* de loin, toucher la rosace : on va se mettre devant */
      if (court && E && E.vue.id !== 'verre' && D && Math.hypot(p.x - D.x, p.y - D.y) < D.r && E.scene.vues.has('verre')) MANOIR.aller('verre');
    };
    const ecoutes = [['pointerdown', prendre], ['pointermove', bouger], ['pointerup', lacher], ['pointercancel', lacher]];
    for (const [n, f] of ecoutes) racine.addEventListener(n, f, true);
    hote.addEventListener('manoir-touche', (e) => { const t = e.detail; if (t.id === 'manivelle') { sonner(); MANOIR.aller('verre'); } else montrer(t.etiquette); });
    racine.addEventListener('keydown', (e) => { const E = MANOIR.interne(); if (!E || E.vue.id !== 'verre') return; if (e.key === 'e' || e.key === 'Enter') { sonner(); R.tourner(CRAN * 2); } else if (e.key === 'a') { sonner(); R.tourner(-CRAN * 2); } });
  };
  const ROUE = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="34" fill="none" stroke="#caa15a" stroke-width="7"/><circle r="38" fill="none" stroke="#6b4a1e" stroke-width="1.6"/><circle r="30" fill="none" stroke="#6b4a1e" stroke-width="1.6"/><g stroke="#b98c46" stroke-width="5" stroke-linecap="round"><path d="M0-31V31M-27-15.5L27 15.5M-27 15.5L27-15.5"/></g><circle r="9" fill="#d8b266" stroke="#6b4a1e" stroke-width="2"/><circle cx="0" cy="-36" r="9" fill="#5a3216" stroke="#e8c780" stroke-width="2.4"/></svg>';

  R.ouvrir = async (hote, o) => {
    await MANOIR.ouvrir(hote, { scene: 'scenes/cathedrale', vue: o.vue || 'verre', titre: 'La cathédrale', champs: { verre: 51 }, espaceCercles: 120, tete: (id) => (id === 'verre' ? 0 : 1), avant: avancer, dessiner: peindre, lumiere: () => ({ force: 1, teinte: [1, 1, 1] }) });
    roue = document.createElement('button'); roue.type = 'button'; roue.className = 'rz-manivelle'; roue.setAttribute('aria-label', 'La manivelle de la rosace'); roue.innerHTML = ROUE; roue.hidden = true; hote.append(roue);
    dit = document.createElement('div'); dit.className = 'rz-dit'; dit.setAttribute('role', 'status'); hote.append(dit);
    ecouter(hote);
    await preparer(o.images);
    return R;
  };
})(typeof window !== 'undefined' ? window : globalThis);
