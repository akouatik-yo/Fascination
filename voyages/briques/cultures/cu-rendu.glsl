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
uniform vec2 uSel; uniform sampler2D uF3; uniform float uLite, uDry; uniform vec3 uHalo[13];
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
// sporanges : tête noire + tige fine ; taille minimale d'un point d'écran
vec4 sporan(vec2 q, float seuil, float rs, vec2 dir, out float tige){
  vec2 i=floor(q), f=fract(q); vec4 best=vec4(0); tige=0.;
  for(int dy=-1;dy<=1;dy++) for(int dx=-1;dx<=1;dx++){
    vec2 g=vec2(dx,dy), id=i+g; vec2 r=h22(id); float h3=h21(id+7.1); float rad=(0.07+0.07*h3)*rs;
    vec2 c=g+0.15+0.7*r-f; float pres=step(h21(id+3.3),seuil);
    if(pres<0.5) continue;
    float d=length(c)/rad; if(d<1.){ float hz=sqrt(1.-d*d); if(hz>best.w) best=vec4(1.,-c.x/rad,-c.y/rad,hz); }
    float ang=(h3-0.5)*1.1; vec2 dj=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*dir; vec2 a=c, bb=c-dj*(0.5+0.9*h3); vec2 pa=-a, ba=bb-a; float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float dl=length(pa-ba*hh);
    tige=max(tige,smoothstep(0.03*rs+0.012,0.006,dl)*(1.-0.3*hh));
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
  float gl2=length(gD); vec2 rad=gl2>1e-4?gD/gl2:vec2(1.,0.); vec2 tg=vec2(-rad.y,rad.x);
  float streak=vn(vec2(dot(uv,tg)*N*1.6,dot(uv,rad)*N*0.09))*0.6+vn(vec2(dot(uv,tg)*N*4.2,dot(uv,rad)*N*0.22+7.))*0.4;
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
  vec3 cl=col*(0.35+0.85*lit)*mix(clamp(sl2/0.62,0.5,1.4),1.,0.35+0.65*smoothstep(0.,1.,epais*opac));
  vec3 hv=normalize(L+vec3(0,0,1)); float ndh=clamp(dot(n,hv),0.,1.);
  cl += pow(ndh,36.)*glM*(0.5+0.5*spoM)*0.8 + pow(ndh,10.)*0.04;
  cl += pow(1.-n.z,2.)*0.16*fibM*(0.4+aerM);   // reflet velouté
  // duvet : coquilles décalées en parallaxe (touffes hautes pour Mucor et Rhizopus)
  if(aerM>0.03){
    vec3 dc=uDuv[dom]; float dens=clamp(aerM*1.5,0.,1.); float hi=smoothstep(0.6,0.95,uSpB[dom].w);
    cl=mix(cl,dc*(0.55+0.3*lit),0.3*dens*hi);
    int nsh=(uLite>0.5)?3:(hi>0.5?7:4);
    for(int k=1;k<=7;k++){
      if(k>nsh) break; float fk=float(k);
      vec2 q=uv+vec2(0.30,-0.55)*(fk*(0.0034+0.0075*hi))+L.xy*(-fk*0.0016);
      float d=smp(uSpA[0].w,q*15.*(1.+0.13*fk),max(lodB+log2(512.*15.),0.)+0.3,mAT).r;
      float al=smoothstep(0.28+0.06*fk-0.03*hi,0.76,d+ (nz-0.5)*0.3)*dens*(1.-0.12*fk*(1.-0.5*hi))*mix(1.,0.5,spoM*(1.-uSpB[dom].w));
      vec3 sc=dc*(0.34+0.06*fk+0.03*hi*fk)*(0.62+0.5*(diff*0.7+0.3))*mix(vec3(1.),vec3(1.05,1.02,0.95),old);
      cl=mix(cl,sc,al*(0.5+0.15*hi));
    }
    // sporanges noirs au bout de tiges fines (Mucor, Rhizopus) : visibles à toutes les échelles
    if(hi>0.5 && spoM>0.25){
      float foot=exp2(lodB)*uMm/0.8; float rs2=max(0.8,1.0*foot);
      float tg2; vec4 sg=sporan(uv*uMm/0.7+vec2(5.3,1.9),0.55*spoM,rs2,normalize(vec2(0.35,-0.65)),tg2);
      cl=mix(cl,vec3(0.78,0.76,0.72)*(0.6+0.4*lit),tg2*0.8*smoothstep(0.,0.4,aerM));
      if(sg.x>0.){ vec3 nn=normalize(vec3(sg.y,-sg.z,sg.w)); float df=clamp(dot(nn,L),0.,1.); float sp3=pow(clamp(dot(nn,normalize(L+vec3(0,0,1))),0.,1.),50.);
        cl=mix(cl,vec3(0.04,0.04,0.045)*(0.8+0.8*df)+sp3*0.7,0.92*smoothstep(0.0,0.2,sg.w)); }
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
  float st=texture(uF2,p).r, inhv=texture(uF2,p).g; float hs=0.;
  for(int k=0;k<8;k++){ float a=float(k)*0.785398; vec2 o=vec2(cos(a),sin(a)); hs+=texture(uF2,p+o*5./N).r+texture(uF2,p+o*12./N).r+texture(uF2,p+o*22./N).r; }
  hs/=24.; float halo=clamp(max(st,hs*2.6),0.,1.);
  ivec2 hc=clamp(ivec2(floor(p*N)),ivec2(0),ivec2(Ni-1));
  float hsp=0.; for(int k=0;k<5;k++){ ivec2 q=clamp(hc+ivec2((k-2)*3,((k*2)%5-2)*3),ivec2(0),ivec2(Ni-1)); float v=texelFetch(uF2,q,0).b; if(v>0.5) hsp=v; }
  vec3 ht=(hsp>0.5)?uHalo[int(hsp*255.+0.5)]:uStain; 
  vec3 su=mix(sup,sup*(ht*0.95+0.1),clamp(halo*0.95,0.,0.9));
  { float wr=fbm(uv*N*0.7)*0.6+fbm(uv*N*1.9+3.)*0.4; su*=1.-uDry*(0.16*smoothstep(0.35,0.75,wr)*(1.-halo)+0.05); su=mix(su,vec3(dot(su,vec3(.33)))*vec3(1.04,1.0,0.9),0.1*uDry*(1.-halo)); }
  su*=1.-0.09*halo*(1.-cov); su+=pow(ndh,30.)*0.05*halo;
  float casse=hgt(p+vec2(ld.x,-ld.y)*0.014)-0.02;
  su*=(0.86+0.18*clamp(L.z,0.,1.))*(1.-0.3*clamp(casse*3.,0.,1.)*(1.-cov));
  su*=1.-0.18*cov;
  // frange de mycélium qui déborde, en plumes
  float Df=0.; for(int k=0;k<6;k++){ float a=float(k)*1.0472; vec2 o=vec2(cos(a),sin(a)); Df+=texture(uF1,p+o*6./N).r+texture(uF1,p+o*13./N).r; } Df/=12.;
  float fa=clamp(uSpA[dom].w*1.3,0.,1.); float fr=smoothstep(0.012,0.22,max(D,Df*1.8)+(nz-0.5)*0.1+(streak-0.5)*0.35)*(1.-cov)*fa;
  if(fr>0.01){ float d=smp(uSpA[0].w,vec2(dot(uv,tg),dot(uv,rad)*0.35)*24.,max(lodB+log2(512.*24.),0.),mAT).r; su=mix(su,uDuv[dom]*(0.95+0.2*lit),fr*smoothstep(0.28,0.72,d+(streak-0.5)*0.4)*0.85); }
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
