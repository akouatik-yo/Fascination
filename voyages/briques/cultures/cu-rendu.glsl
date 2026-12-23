#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
// Cultures / moisissures : le tableau vu de dessus. Un seul passage plein cadre.
// Les champs de la simulation (espèce, biomasse, sporulation, mycélium aérien, épaisseur, gouttes) pilotent des textures macro
// posées sur la photo du support ; relief par carte de hauteur → normales → lumière rasante, ombres de contact, duvet par coquilles.
in vec2 vUv; out vec4 oc;
uniform sampler2D uSup, uSp, uF1, uF2; uniform sampler2DArray uTex;
uniform vec3 uView;          // centre x, centre y, demi-hauteur visible (en unités du support)
uniform float uN, uT, uMm, uCond, uLitDuv, uAsp; uniform vec3 uL, uStain;
uniform vec4 uSpA[13];       // couche jeune, couche sporulée, échelle de texture, duvet
uniform vec4 uSpB[13];       // brillance, exsudat, relief, -
uniform vec3 uSpC[13];       // couleur moyenne de spore ; uDuv : couleur du duvet
uniform vec3 uDuv[13];
uniform vec2 uSel; uniform sampler2D uF3, uF4; uniform float uLite, uDry; uniform vec3 uHalo[13];
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float a=h21(p); return vec2(a,h21(p+a*17.3)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
float hgt(vec2 q){ return texture(uF1,q).a; }
// deux échelles tournées, mêlées par un bruit : casse le motif répété
vec3 smp(float layer, vec2 uv, float lod, float m){
  vec3 a=textureLod(uTex,vec3(uv,layer),lod).rgb;
  vec2 r=mat2(0.82,-0.57,0.57,0.82)*uv*0.47+vec2(.31,.17);
  vec3 b=textureLod(uTex,vec3(r,layer),max(lod-1.,0.)).rgb;
  return mix(a,b,m);
}
// gouttes : motif cellulaire, tailles très inégales ; renvoie (masque, nx, ny, hauteur)
vec4 gouttes(vec2 q, float seuil, float rs){
  vec2 i=floor(q), f=fract(q); vec4 best=vec4(0);
  for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++){
    vec2 g=vec2(dx,dy), id=i+g; vec2 r=h22(id); float h3=h21(id+7.1); float rad=(0.05+0.34*h3*h3*h3)*rs;
    vec2 c=(g+0.15+0.7*r-f)*vec2(1.,0.8+0.4*h21(id+1.7)); 
    float pres=step(h21(id+3.3),seuil*(1.2-0.9*h3)); float d=length(c)/rad;
    if(d<1.&&pres>0.){ float hz=sqrt(1.-d*d); if(hz>best.w) best=vec4(1.,-c.x/rad,-c.y/rad,hz); }
  }
  return best;
}
// fils de mycélium : crêtes d'un bruit déformé, fines et courbes, comme des hyphes couchées les unes sur les autres
float fils(vec2 q){
  vec2 w=vec2(vn(q*0.6+3.),vn(q*0.6+21.))*2.6; float a=1.-abs(2.*vn(q*vec2(1.,1.35)+w)-1.), b=1.-abs(2.*vn(q.yx*vec2(1.7,1.25)+w.yx*1.3+9.)-1.);
  a*=a; a*=a; a*=a; b*=b; b*=b; b*=b; return clamp(a*a*0.9+b*b*0.7,0.,1.);
}
// sporanges de Rhizopus et Mucor : des touffes de deux à six pieds partent d'un même noeud, dans toutes les directions ;
// chaque pied est courbé, plus ou moins penché vers nous (donc plus ou moins court), sa tête mûrit du blanc au noir.
// q en touffes ; renvoie (couverture, nx, ny, nz) de la tête la plus haute ; pied : couverture du fil ; mur : maturité ; omb : ombre portée
vec4 touffes(vec2 q, float seuil, float px, out float pied, out float mur, out float omb){
  vec2 i=floor(q), f=fract(q); vec4 best=vec4(0); pied=0.; mur=1.; omb=0.; float zb=-1.; float lite=uLite;
  for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++){
    vec2 id=i+vec2(dx,dy); vec2 r=h22(id+3.7); float amas=vn(id*0.16+5.)*0.6+vn(id*0.45+15.)*0.28+0.12*r.y; amas=0.5+(amas-0.5)*1.7;       // les noeuds se groupent
    float pr=smoothstep(1.-seuil,1.35-seuil,amas+0.25*h21(id+8.)); if(pr<=0.02) continue;
    vec2 o=vec2(dx,dy)+0.1+0.8*r-f; int n=2+int(4.*h21(id+1.9)*pr+0.5); float a0=h21(id+6.3)*6.2832;
    for(int k=0;k<6;k++){
      if(k>=n||(lite>0.5&&k>2)) break; vec2 s=h22(id*1.7+float(k)*7.13+0.5); float s3=h21(id+float(k)*3.31+11.);
      float a=a0+(float(k)+0.75*s.x)*6.2832/float(n); vec2 d=vec2(cos(a),sin(a)); vec2 t=vec2(-d.y,d.x);
      float L=(0.16+0.62*s.y*s.y+0.14*s3); float cr=(s.x-0.5)*0.9*L; float R=max((0.036+0.030*s3)*(0.55+0.45*pr),px*0.85);
      vec2 v=-o; float u=clamp(dot(v,d)/L,0.,1.); vec2 pt=d*L*u+t*cr*u*u; float dl=length(v-pt);  // pied courbe
      float ep=max(0.0065,px*0.55); float w=smoothstep(ep*1.7,ep*0.5,dl)*(0.25+0.75*u)*step(0.001,dot(v,d)); pied=max(pied,w*(0.55+0.45*s3));
      vec2 c=v-(d*L+t*cr); float dd=length(c)/R; float z=0.4+L*0.4+s3*0.5;
      omb=max(omb,smoothstep(2.2,0.6,length(c-vec2(0.6,-0.8)*R*1.3)/R)*0.6);
      if(dd<1.12&&z>zb){ float hz=sqrt(max(1.-dd*dd,0.)); best=vec4(smoothstep(1.12,0.9,dd),c.x/R,c.y/R,hz); zb=z; mur=smoothstep(0.12,0.3,pr*0.6+s.x*0.5-0.12); }
    }
  }
  return best;
}
void main(){
  vec2 uv = uView.xy + (vUv-0.5)*vec2(uAsp,1.)*uView.z*vec2(1.,-1.);
  float N=uN; float magn=1./uView.z;
  vec3 sup = texture(uSup, uv).rgb;
  sup *= 1.0 + (vn(uv*N*8.)-0.5)*0.05*clamp(magn,0.,6.)/3. + (fbm(uv*N*2.)-0.5)*0.05;
  vec2 w = (vec2(fbm(uv*N*0.2),fbm(uv*N*0.2+9.))-0.5)*(4.2/N);
  vec2 p = uv + w;
  vec2 dd=dFdx(uv), ee=dFdy(uv); float lodB = 0.5*log2(max(max(dot(dd,dd),dot(ee,ee)),1e-12));
  vec2 g = p*N-0.5; float BL=2.; vec2 gb=g/BL; ivec2 i0=ivec2(floor(gb)*BL); vec2 f=fract(gb); int Ni=int(N);
  int s[4]; float b[4]; float so[4]; float ae[4]; float wt[4];
  wt[0]=(1.-f.x)*(1.-f.y); wt[1]=f.x*(1.-f.y); wt[2]=(1.-f.x)*f.y; wt[3]=f.x*f.y;
  float D=0.;
  for(int k=0;k<4;k++){
    ivec2 c=clamp(i0+ivec2(k&1,k>>1)*int(BL),ivec2(0),ivec2(Ni-1));
    s[k]=int(texelFetch(uSp,c,0).r*255.+.5); vec4 a=texelFetch(uF1,c,0); b[k]=a.r; so[k]=a.g; ae[k]=a.b;
    if(b[k]<0.1) b[k]=0.;
    D+=wt[k]*b[k];
  }
  D=max(D*0.0,texture(uF1,p).r*step(0.0,1.));
  vec4 F3=texture(uF3,p); float ageH=F3.b*480.; float hueV=F3.a; float phi=atan(F3.g-.5,F3.r-.5);
  float nz = fbm(p*N*1.3+3.); float nz2 = fbm(p*N*3.1+11.);
  // bord : hyphes en plumes, rayonnant depuis la colonie
  float e2=2.5/N; vec2 gD=vec2(texture(uF1,p+vec2(e2,0)).r-texture(uF1,p-vec2(e2,0)).r, texture(uF1,p+vec2(0,e2)).r-texture(uF1,p-vec2(0,e2)).r);
  // présence d'une colonie aux alentours (frange) et sa direction, mesurées large : la direction reste douce là où le gradient fin est nul
  float Df=0.; vec2 gW=vec2(0); for(int k=0;k<6;k++){ float a=float(k)*1.0472; vec2 o=vec2(cos(a),sin(a)); float v6=texture(uF1,p+o*6./N).r, v13=texture(uF1,p+o*13./N).r; Df+=v6+v13; gW+=o*(v6*0.6+v13); } Df/=12.;
  gD=gD*0.6+gW*0.35; float gl2=length(gD); vec2 rad=gD/max(gl2,1e-3);
  // plumes : un bruit fin étiré par moyenne le long du rayon (jamais par rotation des coordonnées, qui dessinait des lignes de niveau)
  float streak=0.; { float hz=0.; for(int i=0;i<7;i++){ float d=float(i)-3.; hz+=vn(uv*N*1.5+rad*d*0.95)*0.55+vn(uv*N*3.7+rad*d*1.0+13.)*0.45; } streak=clamp(0.5+(hz/7.-0.5)*2.1,0.,1.); }
  float edgy=1.-smoothstep(0.35,0.95,D);
  float cov = smoothstep(0.05,0.62,D + (nz-0.5)*0.30 + (nz2-0.5)*0.16 + (streak-0.5)*0.5*edgy);
  float mAT = smoothstep(0.3,0.7,fbm(p*N*0.21+4.));
  vec3 col=vec3(0); float wsum=0.; float spoM=0.,aerM=0.,glM=0.,exM=0.,fibM=0.; float domW=0.; int dom=1;
  for(int k=0;k<4;k++){
    if(s[k]==0) continue; bool vu=false; for(int j=0;j<k;j++) if(s[j]==s[k]) vu=true; if(vu) continue;
    float wk=0., sk=0., ak=0.; for(int m=k;m<4;m++) if(s[m]==s[k]){ float q=wt[m]*b[m]; wk+=q; sk+=q*so[m]; ak+=q*ae[m]; }
    if(wk<1e-4) continue; sk/=wk; ak/=wk; int si=s[k];
    vec4 A=uSpA[si]; vec2 tuv=uv*A.z; float lod=max(lodB+log2(512.*A.z),0.);
    tuv += (vec2(vn(tuv*0.8),vn(tuv*0.8+5.))-0.5)*0.12;
    vec3 cy=smp(A.x,tuv,lod,mAT), cs=smp(A.y,tuv*1.07+0.31,lod,mAT);
    float sl = smoothstep(0.0,1.0, sk*1.1 + (nz2-0.5)*0.5 + (nz-0.5)*0.3);
    vec3 cc = mix(cy,cs,sl)*(0.76+0.5*fbm(p*N*0.5+float(si)*3.))*(0.88+0.24*fbm(p*N*0.16+float(si)));
    { float gz=smoothstep(1.,6.,magn); float gr=vn(uv*N*34.)*0.55+vn(uv*N*81.)*0.45; cc*=1.+(gr-0.5)*(0.25+0.35*gz)*(1.-uSpB[si].x*0.7); }
    // zonation : anneaux de croissance (un par jour d'arrivée)
    float ring=0.5+0.5*sin(phi+1.6*(nz2-0.5)+2.0*(nz-0.5)); float amp=(0.3-0.2*uSpB[si].x)*(1.-0.55*uSpB[si].w);
    cc*=1.+amp*(ring-0.5)*2.*smoothstep(0.1,0.5,sk);
    col += wk*cc; wsum+=wk; spoM+=wk*sk; aerM+=wk*ak; glM+=wk*uSpB[si].x; exM+=wk*uSpB[si].y; fibM+=wk*uSpB[si].w;
    if(wk>domW){ domW=wk; dom=si; }
  }
  if(wsum>0.){ col/=wsum; spoM/=wsum; aerM/=wsum; glM/=wsum; exM/=wsum; fibM/=wsum; } else col=sup;
  // l'âge : centre plus sombre et brun ; teinte propre à chaque colonie
  float old=smoothstep(110.,340.,ageH);
  col*=mix(vec3(1.),vec3(0.74,0.69,0.62),old*0.8);
  col*=vec3(1.+(hueV-.5)*0.28,1.+(hueV-.5)*0.06,1.-(hueV-.5)*0.24);
  col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.+0.3*spoM*(1.-0.5*old));
  float young=smoothstep(6.,70.,ageH);
  { float yw=pow(1.-smoothstep(8.,200.,ageH+(nz2-0.5)*70.),1.6)*(1.-glM*0.8); vec3 wh=uDuv[dom]*(1.0+0.3*fbm(p*N*0.8)); col=mix(col,wh,yw*0.92); }
  { float lm=dot(col,vec3(.3,.59,.11)); col=mix(vec3(lm),col,0.58+0.25*glM); col=mix(col,vec3(lm)*vec3(0.95,1.0,0.88),0.12); if(glM>0.4&&glM<0.7){ col=mix(col,uSpC[dom]*clamp(lm*2.2,0.5,1.3),0.55); } }
  float opac=mix(0.55,1.,smoothstep(30.,260.,ageH));
  float alpha=cov*0.95*mix(mix(0.5,1.,fibM),1.,young)*mix(opac,1.,0.35*fibM)*(1.-0.22*(1.-young)*(0.5+0.5*sin(phi*1.0+nz*3.)));
  // relief
  float e=1.1/N; float H=hgt(p);
  float K=5.0; vec3 n=normalize(vec3(-(hgt(p+vec2(e,0))-hgt(p-vec2(e,0)))*K, (hgt(p+vec2(0,e))-hgt(p-vec2(0,e)))*K, 1.));
  float lum=dot(col,vec3(.3,.59,.11));
  vec2 bm=vec2(dFdx(lum),dFdy(lum))*(0.35+uSpB[dom].z*0.5); n.xy -= bm*min(1.,0.35/(length(bm)+1e-4));
  n=normalize(n);
  vec3 L=normalize(uL); float diff=clamp(dot(n,L),0.,1.);
  float bl=(hgt(p+vec2(3.*e,0))+hgt(p-vec2(3.*e,0))+hgt(p+vec2(0,3.*e))+hgt(p-vec2(0,3.*e)))*0.25;
  float ao=clamp(1.-(bl-H)*2.4,0.55,1.);
  float sh=0.; vec2 ld=normalize(L.xy+1e-4);
  for(int i=1;i<=5;i++){ float d=float(i)*1.5/N; float hh=hgt(p+vec2(ld.x,-ld.y)*d); sh=max(sh,hh-(H+float(i)*0.05*L.z/(length(L.xy)+.2))); }
  float shade=1.-0.38*clamp(sh*6.,0.,1.);
  float lit=(0.52*ao+0.78*diff)*mix(1.,shade,0.9);
  float epais=smoothstep(0.45,1.,D);
  float sl2=dot(sup,vec3(.3,.59,.11));
  float mv=0.; vec3 cl=col*(0.35+0.85*lit)*mix(clamp(sl2/0.62,0.5,1.4),1.,0.35+0.65*smoothstep(0.,1.,epais*opac));
  vec3 hv=normalize(L+vec3(0,0,1)); float ndh=clamp(dot(n,hv),0.,1.);
  cl += pow(ndh,36.)*glM*(0.5+0.5*spoM)*0.8 + pow(ndh,10.)*0.04;
  cl += pow(1.-n.z,2.)*0.16*fibM*(0.4+aerM);   // reflet velouté
  // marge vivante : coton blanc peigné vers l'extérieur
  mv=(1.-smoothstep(10.,58.,ageH+(nz-0.5)*26.))*(1.-0.85*glM)*step(1e-3,wsum); alpha=mix(alpha,cov*(0.70+0.30*streak),mv*0.9);
  { vec3 blanc=mix(vec3(0.93,0.92,0.88),uDuv[dom],0.6)*(0.46+0.50*lit)*(0.70+0.62*streak); cl=mix(cl,blanc,mv*0.72); }
  // duvet : coquilles décalées en parallaxe (touffes hautes pour Mucor et Rhizopus)
  if(aerM>0.03){
    vec3 dc=uDuv[dom]; float dens=clamp(aerM*1.5,0.,1.); float hi=smoothstep(0.6,0.95,uSpB[dom].w);
    cl=mix(cl,dc*(0.55+0.3*lit),0.3*dens*hi);
    int nsh=(uLite>0.5)?3:(hi>0.5?7:4);
    for(int k=1;k<=7;k++){
      if(k>nsh) break; float fk=float(k);
      vec2 q=uv+vec2(0.30,-0.55)*(fk*(0.0034+0.0075*hi))+L.xy*(-fk*0.0016);
      float d=smp(uSpA[0].w,q*15.*(1.+0.13*fk),max(lodB+log2(512.*15.),0.)+0.3,mAT).r;
      float al=smoothstep(0.28+0.06*fk-0.03*hi,0.76,d+ (nz-0.5)*0.3)*dens*(1.-0.12*fk*(1.-0.5*hi))*mix(1.,0.5,spoM*(1.-uSpB[dom].w))*(1.-0.75*mv);
      vec3 sc=dc*(0.34+0.06*fk+0.03*hi*fk)*(0.62+0.5*(diff*0.7+0.3))*mix(vec3(1.),vec3(1.05,1.02,0.95),old);
      cl=mix(cl,sc,al*(0.5+0.15*hi));
    }
    if(hi>0.5){
      float mg=uMm/0.55*max(1.,1.); float lodF=exp2(lodB)*mg; float fin=smoothstep(0.9,0.25,lodF);   // fils : seulement quand un fil dépasse le point d'écran
      vec3 clair=dc*(0.72+0.28*lit)*mix(vec3(1.),vec3(1.03,1.,0.94),old);
      cl*=1.-0.20*fin*dens*smoothstep(0.3,0.75,fbm(uv*uMm*1.1+31.));
      if(fin>0.01){ float f1=fils(uv*mg), f2=fils(uv*mg*0.53+7.3), f3=(uLite>0.5)?0.:fils(uv*mg*1.9+2.1); cl=mix(cl,clair,clamp(f2*0.55+f1*0.5+f3*0.28,0.,0.85)*fin*dens); }
      if(spoM>0.12){
        float ech=2.3, px=exp2(lodB)*uMm/ech, mt=smoothstep(0.12,0.7,spoM); float pied,mur,omb,p2,m2,o2;
        // têtes profondes, floues, noyées dans le coton
        if(uLite<0.5){ vec4 s2=touffes(uv*uMm/1.7+vec2(41.3,17.9),0.58*mt,px*1.6+0.03,p2,m2,o2); cl=mix(cl,vec3(0.17,0.165,0.16)*(0.6+0.5*lit),0.42*s2.x*m2*smoothstep(0.,0.7,s2.w)); cl=mix(cl,clair*0.9,p2*0.25*fin); }
        vec4 sg=touffes(uv*uMm/ech+vec2(5.3,1.9),0.70*mt,px,pied,mur,omb);
        cl*=1.-0.35*omb*(1.-sg.x);
        cl=mix(cl,clair*1.08+0.05,pied*0.85*smoothstep(1.1,0.25,px*22.)*smoothstep(0.,0.3,aerM));
        if(sg.x>0.){ vec3 nn=normalize(vec3(sg.y,-sg.z,sg.w+0.05)); float df=clamp(dot(nn,L),0.,1.); float sp3=pow(clamp(dot(nn,normalize(L+vec3(0,0,1))),0.,1.),38.);
          float gr=0.75+0.5*vn(sg.yz*7.+uv*uMm*9.); vec3 tete=mix(vec3(0.80,0.78,0.72)*(0.45+0.6*df),vec3(0.075,0.068,0.062)*gr*(0.55+1.5*df)+vec3(0.05,0.055,0.065)*pow(1.-nn.z,2.),mur);
          cl=mix(cl,tete+sp3*mix(0.15,0.34,mur),sg.x*0.96); }
      }
    }
  }
  // exsudat : quelques gouttes irrégulières, brillantes, au cœur des colonies mûres
  float dro = texture(uF2,p).a*exM*smoothstep(0.7,1.,epais)*old;
  if(dro>0.04){
    float cluster=smoothstep(0.38,0.62,fbm(uv*uMm*0.35+2.));
    vec4 gt=gouttes(p*uMm/0.95,clamp(dro*0.8,0.,0.85)*(0.15+0.85*cluster),1.0);
    if(gt.x>0.){ vec3 nn=normalize(vec3(gt.y,-gt.z,gt.w)); float df=clamp(dot(nn,L),0.,1.); float sp2=pow(clamp(dot(nn,normalize(L+vec3(0,0,1))),0.,1.),70.);
      vec3 dcol=mix(vec3(0.95,0.83,0.46),cl*1.15,0.5)*(0.6+0.6*df); dcol+=sp2*1.2+0.22*pow(1.-nn.z,3.)*vec3(1.,.95,.8);
      cl=mix(cl,dcol,0.66*smoothstep(0.0,0.25,gt.w)); }
  }
  // le pain réagit : auréole colorée, humide et luisante, autour et sous les colonies
  // (uF4 : pigments qui diffusent dans le support, calculés par la simulation ; rgb prémultipliés, a = quantité)
  vec4 au=texture(uF4,uv+w*0.6); float halo=smoothstep(0.004,0.26,au.a*(0.78+0.44*fbm(uv*N*0.33+7.))); vec3 ht=au.a>0.004?au.rgb/au.a:uStain;
  halo=clamp(halo+0.20*smoothstep(0.08,0.2,halo)*smoothstep(0.5,0.26,halo),0.,1.);   // cerne de séchage
  vec3 su=mix(sup,sup*(ht*0.97+0.06),halo*0.92);
  { float wr=fbm(uv*N*0.7)*0.6+fbm(uv*N*1.9+3.)*0.4; su*=1.-uDry*(0.16*smoothstep(0.35,0.75,wr)*(1.-halo)+0.05); su=mix(su,vec3(dot(su,vec3(.33)))*vec3(1.04,1.0,0.9),0.1*uDry*(1.-halo)); }
  su*=1.-0.09*halo*(1.-cov); su+=pow(ndh,30.)*0.05*halo;
  float casse=hgt(p+vec2(ld.x,-ld.y)*0.014)-0.02;
  su*=(0.86+0.18*clamp(L.z,0.,1.))*(1.-0.17*clamp(casse*3.,0.,1.)*(1.-cov));
  su*=1.-0.05*cov;
  // frange de mycélium qui déborde, en plumes
  float fa=clamp(uSpA[dom].w*1.3,0.,1.); float pres=smoothstep(0.10,0.34,max(D,Df*1.8)); float fr=smoothstep(0.012,0.22,max(D,Df*1.8)+((nz-0.5)*0.1+(streak-0.5)*0.35)*pres)*pres*(1.-cov)*fa;
  if(fr>0.01){ float lf=max(lodB+log2(512.*24.),0.), d=0.; for(int i=0;i<4;i++) d+=textureLod(uTex,vec3(uv*24.+rad*(float(i)-1.5)*0.045,uSpA[0].w),lf).r; d=clamp(0.42+(d*0.25-0.42)*1.7+(streak-0.5)*0.5,0.,1.); su=mix(su,uDuv[dom]*(0.42+0.42*lit)*(0.8+0.4*streak),fr*smoothstep(0.28,0.72,d)*0.85); }
  cl=min(cl,vec3(0.80))+0.19*(1.-exp(-max(cl-0.80,0.)/0.42));   // épaule : le coton blanc garde son relief
  vec3 res=mix(su,cl,alpha);
  // spores dormantes : petits points colorés
  vec2 gn=floor(g+0.5); vec2 dv=g-gn; ivec2 cc2=clamp(ivec2(gn),ivec2(0),ivec2(Ni-1)); int sd=int(texelFetch(uSp,cc2,0).r*255.+.5); float bd=texelFetch(uF1,cc2,0).r;
  if(sd>0 && bd<0.1){ float dsk=smoothstep(0.34,0.12,length(dv)); res=mix(res,uSpC[sd]*0.8+0.1,dsk*0.8*(1.-cov)); }
  // condensation (sous couvercle, humide)
  if(uCond>0.02){
    vec4 g2=gouttes(uv*uMm/2.6+vec2(3.1,7.7),uCond*0.55*(0.4+0.6*smoothstep(0.25,0.0,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)))*2.),1.);
    if(g2.x>0.){ vec3 nn=normalize(vec3(g2.y,-g2.z,g2.w)); float sp3=pow(clamp(dot(nn,normalize(L+vec3(0,0,1))),0.,1.),55.); float rim=pow(1.-nn.z,2.5);
      res=mix(res,res*0.82+vec3(0.5,0.55,0.6)*0.06,0.5)+sp3*0.8+rim*0.1; }
    res=mix(res,vec3(dot(res,vec3(.33))) + 0.03,uCond*0.06);
  }
  if(uSel.x>0.){ float dsel=length((uv-uSel)*uMm); res=mix(res,vec3(1.,.9,.5),smoothstep(0.7,0.,abs(dsel-3.5))*0.9); }
  float vg=1.-0.18*pow(length(vUv-0.5)*1.6,2.);
  oc=vec4(clamp(res*vg,0.,1.),1.);
}
