/* La peau du ciel · dessin des bulles.
   Chaque point du carré d'une bulle coupe l'ellipsoïde exact : nappe avant puis nappe arrière ; chacune = réflectance du film × ciel dans la direction réfléchie, posée sur le décor net.
   Lectures par point : 6 pour une bulle (2 × épaisseur, 2 × table, 2 × ciel), 12 pour l'immense (épaisseur lissée : 2 × 4), 18 pour deux accolées ; fond 1 à 2 ; finition 2. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const R = BU.rendu = { gain: 1.3, expo: 1, halo: 1, lumFond: 1.35, creux: 0.25, echelle: 1, bulles: 0, gouttes: 0, dedans: 0, sansAnneau: false, ajout: null };   /* ajout(C, t, tVrai) : dessin de plus, dans la scène, avant la finition */   /* dedans : 0 dehors, 1 dans la grande (l'œil s'habitue : un peu plus de lumière) */
  const F = 28, MAXI = 90, FG = 8, MAXG = 1000; let gl, pM, vaoM, tM, iM, nM = [0, 0], pB, pD, pP, pA, pR, pG, pF, pH, pFin, pPou, scene, h4, h8, h8b, vaoB, tB, vaoG, tG, vaoA, nA, vaoR, nR, vaoPou, texFond = null; const dB = new Float32Array(F * MAXI), dG = new Float32Array(FG * MAXG);
  const CAM = 'uniform mat4 uVP;uniform vec3 uOeil,uD,uH;';
  /* somme de deux nappes : lumière ajoutée + part de décor masquée (très faible) */
  const VS_B = `${CAM}layout(location=0) in vec4 aC;layout(location=1) in vec4 aM;layout(location=2) in vec4 aM2;layout(location=3) in vec4 aPlan;layout(location=4) in vec4 aTrou;layout(location=5) in vec4 aFilm;layout(location=6) in vec4 aX;
flat out vec4 fC,fPlan,fTrou,fFilm,fX;flat out mat3 fM;out vec3 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=aC.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=aC.w*aX.z;R*=d/sqrt(max(d*d-R*R,1.));
vP=aC.xyz+(a*q.x+b*q.y)*R*1.02;fC=aC;fPlan=aPlan;fTrou=aTrou;fFilm=aFilm;fX=aX;fM=mat3(aM.x,aM.w,aM2.x,aM.w,aM.y,aM2.y,aM2.x,aM2.y,aM.z)/aC.w;gl_Position=uVP*vec4(vP,1.);}`;
  R.programmes = () => {
    if (pB && BU.programmes.indexOf(pB) >= 0) return;
    if (pB) return; gl = BU.gl; const film = BU.film.GLSL, peau = BU.peau.GLSL;
    const FS_B = (pres) => `flat in vec4 fC,fPlan,fTrou,fFilm,fX;flat in mat3 fM;in vec3 vP;out vec4 o;uniform vec3 uOeil;uniform float uPx,uDed;${film}${peau}
      vec3 matiere(vec3 n){${pres?'/* dedans, la matière a basculé : ses couleurs passent au-dessus de soi, la calotte noire dans le dos */float ro=uDed*1.25,cr=cos(ro),sr=sin(ro);n=vec3(n.x,n.y*cr+n.z*sr,n.z*cr-n.y*sr);':''}n=vec3(n.x*fX.y,n.y,n.z*fX.y);return normalize(vec3(n.x*fFilm.z+n.z*fFilm.w,n.y,n.z*fFilm.z-n.x*fFilm.w));}
      float reste(vec3 n,vec3 w,float px){float a=dot(w,fPlan.xyz)-fPlan.w;float v=clamp(a/px+.5,0.,1.);if(fTrou.w<1.5){float g=fTrou.w-dot(n,fTrou.xyz);v*=clamp(g/max(fwidth(g),1e-4)+.5,0.,1.);}return v;}
      void main(){vec3 d=normalize(vP-uOeil),oc=fM*(uOeil-fC.xyz),dd=fM*d;float A=dot(dd,dd),t=-dot(oc,dd)/A;vec3 p=oc+dd*t;float q=1.-dot(p,p),cov=clamp(q/max(fwidth(q),1e-5)+.5,0.,1.);if(cov<=0.)discard;
        float k=sqrt(max(q,2e-4)/A);vec3 n1=p-dd*k,n2=p+dd*k,N1=normalize(n1*fM),N2=normalize(n2*fM);float c1=abs(dot(d,N1)),c2=abs(dot(d,N2)),px=length(uOeil-fC.xyz)*uPx,pr=2.*px/fC.w;
        float v1=reste(n1,uOeil+d*(t-k),px),v2=reste(n2,uOeil+d*(t+k),px);${pres?'v1*=smoothstep(.05,1.,t-k);v2*=smoothstep(.05,1.,t+k);':''}
        float e1=(fX.x>.5?epaisseurLisse(matiere(n1)):epaisseur(matiere(n1)))*fFilm.y+fFilm.x,e2=(fX.x>.5?epaisseurLisse(matiere(n2)):epaisseur(matiere(n2)))*fFilm.y+fFilm.x;
        vec3 R1=reflectance(e1,c1),R2=reflectance(e2,c2);if(fPlan.w==0.){float a=(dot(uOeil+d*(t-k),fPlan.xyz)-fPlan.w)/.11,b=(dot(uOeil+d*(t+k),fPlan.xyz)-fPlan.w)/.11;R1=mix(R1,vec3(.42),exp(-min(a*a,30.)));R2=mix(R2,vec3(.42),exp(-min(b*b,30.)));}R1*=v1;R2*=v2; /* ménisque au pied, sur l'anneau seulement */
        const vec3 Y=vec3(.2126,.7152,.0722);
        /* au ras, la réflexion totale brûlerait le bord : on retient l'exposition comme le ferait la pellicule */
        float g1=.50+.50*smoothstep(.02,.50,c1),g2=.50+.50*smoothstep(.02,.50,c2);vec3 L=g1*R1*cielNet(d-2.*dot(d,N1)*N1,pr/max(c1,.05))+g2*(1.-R1)*R2*cielNet(d-2.*dot(d,N2)*N2,pr/max(c2,.05));float m=1.-(1.-dot(R1,Y))*(1.-dot(R2,Y));
        ${pres?'L*=1.+uDed*1.1;L+=uDed*R2*mix(vec3(1.5,1.2,.95),vec3(1.0,1.25,1.5),smoothstep(-.4,.6,n2.x))*smoothstep(-.7,.4,n2.y)*1.5;':''}o=vec4(L*cov,m*cov)*fX.w;}`;
    pB = BU.programme('bulles', VS_B, FS_B(false));
    pD = BU.programme('bulle vue du dedans', VS_B.replace('uniform vec3 uOeil,uD,uH;', 'uniform vec3 uOeil,uD,uH,uAv;uniform vec2 uCh;').replace(/vec3 v=aC[\s\S]*?vP=aC\.xyz\+[^;]*;/, 'vP=uOeil+(uAv+uD*q.x*uCh.x+uH*q.y*uCh.y)*20.;').replace('gl_Position=uVP*vec4(vP,1.)', 'gl_Position=vec4(q,0.,1.)'), FS_B(true));
    /* deux accolées : trois calottes, chacune gardée du bon côté du cercle de jonction ; un liseré liquide au joint */
    pP = BU.programme('accolées', `${CAM}uniform vec4 uBo;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=uBo.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=uBo.w*d/sqrt(max(d*d-uBo.w*uBo.w,1.));vP=uBo.xyz+(a*q.x+b*q.y)*R*1.02;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP;out vec4 o;uniform float uPx;uniform vec3 uOeil,uU;uniform vec4 uS[3];uniform vec4 uFi[3];uniform float uJ,uLi;${film}${peau}
      vec3 L;float T;
      void nappe(vec3 d,vec3 n,float v,vec4 f,float j,float pr){float c=abs(dot(d,n));vec3 m=vec3(n.x*f.z+n.z*f.w,n.y,n.z*f.z-n.x*f.w);vec3 r=reflectance(epaisseur(m)*f.y+f.x,c)*v;r=mix(r,vec3(.42),j*v);L+=T*r*(.5+.5*smoothstep(.02,.5,c))*cielNet(d-2.*dot(d,n)*n,pr/max(c,.05));T*=1.-dot(r,vec3(.2126,.7152,.0722));}
      void main(){vec3 d=normalize(vP-uOeil);L=vec3(0.);T=1.;float cv=0.;
        for(int i=0;i<3;i++){vec3 oc=uOeil-uS[i].xyz;float t=-dot(oc,d);vec3 p=oc+d*t;float r=uS[i].w,q=(r*r-dot(p,p))/(r*r),fw=max(fwidth(q),1e-5),c=clamp(q/fw+.5,0.,1.),k=r*sqrt(max(q,i==2?1e-7:2e-4));
          for(int s=0;s<2;s++){float tt=s==0?t-k:t+k;vec3 w=uOeil+d*tt,n=(p+d*(s==0?-k:k))/r;float x=dot(w,uU)-uJ,g=max(fwidth(x),1e-4),v;
            if(i==0)v=clamp(-x/g+.5,0.,1.);else if(i==1)v=clamp(x/g+.5,0.,1.);else v=clamp(x/g+.5,0.,1.)*step(dot(w-uS[1].xyz,w-uS[1].xyz),uS[1].w*uS[1].w*1.002);
            float j=(i==2?0.:1.)*exp(-x*x/(uLi*uLi));nappe(d,normalize(n),v*c*step(1.,tt)*(i==2?.38:1.),uFi[i],j,2.*length(oc)*uPx/r);}}
        o=vec4(L,1.-T);}`);
    /* laiton mouillé : tube, seul volume modelé du module */
    pA = BU.programme('anneau', `${CAM}layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aT;out vec3 vP,vN,vT;uniform float uPx;void main(){vT=aT;vP=aP+aN*length(aP-uOeil)*uPx*.8;vN=aN;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP,vN,vT;out vec4 o;uniform vec3 uOeil;uniform float uPx;${film}${BU.peau.BRUIT}
      void main(){vec3 n=normalize(vN),d=normalize(vP-uOeil);float g=bruit(vP*vec3(5.,9.,5.)),g2=bruit(vP*1.7+7.);vec3 nb=normalize(n+.022*vec3(g,bruit(vP*6.+9.),g2));float c=max(dot(-d,n),0.);
        vec3 r=reflect(d,nb);vec3 lai=mix(vec3(.95,.62,.24),vec3(.62,.36,.13),smoothstep(-.1,.8,g2)*.6);
        vec3 l=lai*(textureLod(uCiel,tourner(r),5.).rgb*.26+textureLod(uCiel,tourner(r),2.6).rgb*.13+textureLod(uCiel,tourner(n),7.).rgb*.12);
        float f=.03+.97*pow(1.-c,5.);l+=min(ciel(reflect(d,n)),vec3(24.))*f*.55;          /* la pellicule d'eau */
        float dt=dot(d,normalize(vT)),nd=max(dot(-d,n),0.)/sqrt(max(1.-dt*dt,.02)),a=clamp(.5*nd*nd*.26/(length(vP-uOeil)*uPx),0.,1.);o=vec4(l*a,a);}`);
    /* film en maillage (tunnel, col qui se pince) : une seule traversée par point, réflectance × ciel, les deux nappes se suivent toutes seules */
    pM = BU.programme('film en maille', `${CAM}layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aM;out vec3 vP,vN,vM;void main(){vP=aP;vN=aN;vM=aM;gl_Position=uVP*vec4(aP,1.);}`,
      `in vec3 vP,vN,vM;out vec4 o;uniform vec3 uOeil;uniform float uPx,uT,uAl,uRi;uniform vec4 uRg;${film}${peau}${BU.peau.BRUIT}
      void main(){vec3 d=normalize(vP-uOeil),n=normalize(vN);if(dot(n,d)>0.)n=-n;float c=abs(dot(d,n));vec3 m=normalize(vM+1e-4);float e=epaisseur(m)*uRg.y+uRg.x;
        if(uRi>0.){vec3 q=vP*vec3(.10,.17,.10)+vec3(uT*.21,-uT*.10,uT*.13);float w=bruit(q*1.3+m*1.1);e+=uRi*(150.*bruit(q+w*1.1+m*2.)+70.*bruit(q*2.7+w*1.6));}
        vec3 r=reflectance(max(e,8.),c);float g=.5+.5*smoothstep(.02,.5,c);vec3 L=r*g*min(cielNet(reflect(d,n),(uPx*length(vP-uOeil)*.35+.004)/max(c,.06)),vec3(40.));float a=dot(r,vec3(.2126,.7152,.0722));o=vec4(L,a)*uAl*smoothstep(0.,.10,c);}`);
    /* bourrelet du trou */
    pR = BU.programme('bourrelet', `${CAM}layout(location=0) in vec2 aA;uniform vec3 uC,uDir,uA1,uA2;uniform mat3 uMf;uniform vec4 uE;uniform vec2 uG;out vec3 vP,vN;out float vC;
      void main(){float f=aA.x,s=aA.y,w=f*uG.x+2.4*sin(f*3.+uG.y)+1.7*sin(f*7.-uG.y*2.)+uG.y,pl=pow(.5+.5*sin(w),3.)*(.5+.32*sin(f*floor(uG.x*.37)+uG.y*1.7)+.26*sin(f*5.+uG.y*3.))*uE.z;float th=uE.x-uE.z*min(1.,uE.x*2.)*(.030*pl+.012*sin(f*3.+uG.y)+.010*sin(f*7.-uG.y));
        vec3 q=uA1*cos(f)+uA2*sin(f),n=uDir*cos(th)+q*sin(th),t=-uDir*sin(th)+q*cos(th);float r=uE.y*(.72+1.9*pl);
        vN=normalize(n*cos(s)+t*sin(s));vP=uC+uMf*n*uE.w+vN*r;vC=pl;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP,vN;out vec4 o;uniform vec3 uOeil;uniform float uPx;uniform vec4 uE;uniform float uSol;uniform samplerCube uFlou;${film}
      void main(){vec3 n=normalize(vN),d=normalize(vP-uOeil);float c=max(dot(-d,n),0.),f=.02+.98*pow(1.-c,5.);
        vec3 nt=n-d*dot(n,d),i=normalize(d-nt*1.6);
        vec3 l=min(ciel(reflect(d,n)),vec3(30.))*f*1.3+(texture(uFlou,tourner(i)).rgb+textureLod(uCiel,tourner(i),3.).rgb*.12)*(1.-f)*smoothstep(-.1,.7,c);float m=.92-.35*c;
        float nd=max(dot(-d,n),0.),a=clamp(.7*nd*nd*uE.y/(length(vP-uOeil)*uPx),0.,1.)*smoothstep(uSol-.1,uSol+.1,vP.y);o=vec4(l*a,m*a);}`);
    /* gouttelettes et perles : petites sphères d'eau, le monde renversé dedans */
    pG = BU.programme('gouttes', `${CAM}layout(location=0) in vec4 aC;layout(location=1) in vec4 aX;out vec2 vQ;flat out vec4 fX;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q*=1.15;vQ=q;fX=aX;float y=q.y>0.?q.y*aX.x:q.y;vP=aC.xyz+(uD*q.x+uH*y)*aC.w;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec2 vQ;in vec3 vP;flat in vec4 fX;out vec4 o;uniform vec3 uOeil,uD,uH;uniform samplerCube uFlou;${film}
      void main(){float e=fX.x>1.2&&vQ.y>0.?pow(max(1.-vQ.y,0.),.55)*.95+.12:1.;vec2 q=vec2(vQ.x/max(e,.1),vQ.y);if(e<1.)q.y*=.6;float r2=dot(q,q),a=clamp((1.-r2)/max(fwidth(r2),1e-4)+.5,0.,1.);if(a<=0.)discard;
        vec3 v=cross(uD,uH),d=normalize(vP-uOeil),n=normalize(uD*q.x+uH*q.y+v*sqrt(max(1.-r2,.001)));float c=max(dot(-d,n),0.),f=.02+.98*pow(1.-c,5.);
        vec3 nt=n-d*dot(n,d),i=normalize(d-nt*1.7);                     /* une bille d'eau montre le monde à l'envers */
        vec3 l=min(ciel(reflect(d,n)),vec3(40.))*f*1.2+(texture(uFlou,tourner(i)).rgb*1.05+textureLod(uCiel,tourner(i),3.).rgb*.10)*(1.-f)*smoothstep(-.1,.75,c);float vo=.93-.25*c;o=vec4(l*a,vo*a)*fX.y;}`);
    /* fond : le tableau peint, un peu flou, entouré du panorama flou ; un seul calcul par point */
    pF = BU.programme('fond', null, `in vec2 vUv;out vec4 o;uniform vec3 uAv,uD,uH;uniform vec2 uCh;uniform samplerCube uFlou;uniform sampler2D uImg;uniform vec4 uIm,uCielTour;uniform float uLum,uCreux;
      void main(){vec2 p=vUv*2.-1.;vec3 d=normalize(uAv+uD*p.x*uCh.x+uH*p.y*uCh.y);vec3 m=vec3(d.x*uCielTour.x+d.z*uCielTour.y,d.y,-d.x*uCielTour.y+d.z*uCielTour.x);
        /* la peinture est enroulée quatre fois autour de l'atelier, une fois sur deux en miroir : aucune couture */
        float az=atan(d.x,-d.z)*uIm.x,t=mod(az+1.,4.);t=t<2.?t-1.:3.-t;float y=(atan(d.y,length(d.xz))-uIm.w)*uIm.y;
        float ho=smoothstep(.70,1.35,abs(y));vec3 c=textureLod(uImg,vec2(t,-clamp(y,-.985+.12*ho,.985-.12*ho))*.5+.5,ho*8.5).rgb;
        /* au-dessus et au-dessous de la peinture (vus du dedans de la bulle) : ses couleurs se fondent en une nuit bleue */
        c=mix(c,(y>0.?mix(vec3(.020,.060,.090),vec3(.008,.018,.034),smoothstep(1.2,4.,y)):c*.35+vec3(.02,.012,.006)),smoothstep(.95,2.3,abs(y)));
        vec2 q=vec2(d.x,d.y)/max(-d.z,.05);
        /* exposé comme en photographie : le fond baissé, surtout au centre et en bas, là où la membrane doit parler ; l'or reste sur les bords */
        vec2 k=(q-vec2(.02,-.05))/vec2(.40,.34);float cr=d.z<0.?uCreux*exp(-dot(k,k)*dot(k,k)):0.;o=vec4(c*(1.-cr)*uLum,1.);}`);
    pPou = BU.programme('poussière', `${CAM}uniform float uT;out float vA;float h(float n){return fract(sin(n)*43758.5453);}void main(){float i=float(gl_VertexID);vec3 p=vec3(h(i*1.7)*52.-26.,mod(h(i*2.9)*30.-uT*(.25+.5*h(i*4.1)),30.)-12.,h(i*7.3)*34.-22.);p.x+=2.*sin(uT*.17+i);p.z+=1.5*sin(uT*.13+i*2.);gl_Position=uVP*vec4(p,1.);gl_PointSize=1.5+2.6*h(i*9.1);vA=(.25+.75*h(i*3.3))*(.4+.6*sin(uT*.9*h(i)+i*5.))*smoothstep(26.,4.,length(p-vec3(-9.,6.,-8.)));}`,
      `in float vA;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(q,q));o=vec4(vec3(1.,.78,.42)*a*a*max(vA,0.)*.55,0.);}`);
    pH = BU.programme('halo', null, `in vec2 vUv;out vec4 o;uniform sampler2D uS;uniform vec4 uP;void main(){vec3 s=vec3(0.);
      if(uP.w>.5){for(int i=0;i<4;i++){vec3 c=texture(uS,vUv+(vec2(i&1,i>>1)*2.-1.)*uP.xy).rgb;s+=min(max(c-uP.z,0.),vec3(9.))*.25;}}
      else{const float w[5]=float[5](.2041,.1802,.1238,.0663,.0276);s=texture(uS,vUv).rgb*w[0];for(int i=1;i<5;i++){vec2 e=uP.xy*float(i)*1.6;s+=(texture(uS,vUv+e).rgb+texture(uS,vUv-e).rgb)*w[i];}}o=vec4(s,1.);}`);
    pFin = BU.programme('finition', null, `in vec2 vUv;out vec4 o;uniform sampler2D uS,uB;uniform vec3 uP;void main(){vec3 c=texture(uS,vUv).rgb*uP.x+texture(uB,vUv).rgb*uP.y;vec2 q=vUv-.5;c*=1.-.55*dot(q,q);
      vec3 x=max(c-.62,0.);c=min(c,.62)+x/(1.+x/.38);                      /* le bas intact, une épaule douce */
      c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));o=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.);}`);
  };
  const tampon = (vao, buf, pas, n) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); };
  const tube = (pts, r, cote, ferme) => { /* pts : points de l'axe, tube rond */
    const s = [], n = pts.length, id = [], nx = (i) => pts[ferme ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; let P0 = [0, 1, 0];
    for (let i = 0; i < n; i++) { const a = nx(i - 1), b = nx(i + 1), t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t.forEach((v, k) => { t[k] = v / l; }); let d = P0[0] * t[0] + P0[1] * t[1] + P0[2] * t[2], u = [P0[0] - t[0] * d, P0[1] - t[1] * d, P0[2] - t[2] * d]; const lu = Math.hypot(...u); u = u.map((v) => v / lu); P0 = u; const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const rr = typeof r === 'function' ? r(i / (n - 1)) : r; for (let j = 0; j < cote; j++) { const f = j / cote * 6.2831853, c = Math.cos(f), q = Math.sin(f), N = [u[0] * c + w[0] * q, u[1] * c + w[1] * q, u[2] * c + w[2] * q]; s.push(pts[i][0] + N[0] * rr, pts[i][1] + N[1] * rr, pts[i][2] + N[2] * rr, ...N, ...t); } }
    for (let i = 0; i < (ferme ? n : n - 1); i++) for (let j = 0; j < cote; j++) { const a = i * cote + j, b = i * cote + (j + 1) % cote, c = ((i + 1) % n) * cote + j, d = ((i + 1) % n) * cote + (j + 1) % cote; id.push(a, c, b, b, c, d); }
    return { s, id };
  };
  R.TUBE = 0.24;
  R.ouvrir = () => {
    if (tB) return;
    if (vaoB) return;
    tB = gl.createBuffer(); vaoB = gl.createVertexArray(); gl.bindBuffer(gl.ARRAY_BUFFER, tB); gl.bufferData(gl.ARRAY_BUFFER, dB.byteLength, gl.DYNAMIC_DRAW); tampon(vaoB, tB, F, 7);
    tG = gl.createBuffer(); vaoG = gl.createVertexArray(); gl.bindBuffer(gl.ARRAY_BUFFER, tG); gl.bufferData(gl.ARRAY_BUFFER, dG.byteLength, gl.DYNAMIC_DRAW); tampon(vaoG, tG, FG, 2);
    gl.bindVertexArray(vaoG); for (let i = 0; i < 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FG * 4, i * 16);
    /* l'anneau, sa bague et sa tige qui descend */
    const a = BU.bulles.anneau.a, cercle = []; for (let i = 0; i < 128; i++) { const f = i / 128 * 6.2831853; cercle.push([Math.cos(f) * a, 0, Math.sin(f) * a]); }
    const tige = []; for (let i = 0; i <= 40; i++) { const t = i / 40; const s = t * 19; const c = Math.min(1, s / 5), q = Math.max(0, s - 2.2); tige.push([a + 0.05 + Math.min(s, 2.2) + (1 - Math.exp(-q * 0.7)) * 1.5, -Math.pow(Math.max(0, q), 1.25) * 0.9 * c, 0]); }
    const tout = { s: [], id: [] }; for (const m of [tube(tige, 0.23, 16, false), tube(Array.from({ length: 13 }, (_, i) => [a + 0.12 + i * 0.08, 0, 0]), (t) => 0.27 + 0.16 * Math.sin(Math.PI * t) ** 0.6 * (0.8 + 0.2 * Math.cos(t * 12.5)), 24, false), tube(cercle, R.TUBE, 18, true)]) { const d = tout.s.length / 9; tout.s.push(...m.s); tout.id.push(...m.id.map((v) => v + d)); }
    vaoA = gl.createVertexArray(); gl.bindVertexArray(vaoA); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tout.s), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tout.id), gl.STATIC_DRAW); nA = tout.id.length;
    /* grille du bourrelet */
    const g = [], ig = [], nf = 420, ns = 8; for (let i = 0; i <= nf; i++) for (let j = 0; j <= ns; j++) g.push(i / nf * 6.2831853, j / ns * 6.2831853); for (let i = 0; i < nf; i++) for (let j = 0; j < ns; j++) { const p = i * (ns + 1) + j; ig.push(p, p + 1, p + ns + 1, p + 1, p + ns + 2, p + ns + 1); }
    vaoR = gl.createVertexArray(); gl.bindVertexArray(vaoR); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ig), gl.STATIC_DRAW); nR = ig.length;
    gl.bindVertexArray(null);
  };
  R.decor = (im, cadre) => { texFond = BU.images.texture(im); R.cadre = cadre || null; R.forme = im.naturalHeight / im.naturalWidth; };
  R.tailler = (l, h) => {
    if (scene && scene.l === l && scene.h === h) return; for (const c of [scene, h4, h8, h8b]) if (c) c.jeter();
    scene = BU.cible(l, h, BU.sait.hdr); const m = Math.max(1, l >> 2), n = Math.max(1, h >> 2); h4 = BU.cible(m, n, BU.sait.hdr); h8 = BU.cible(m >> 1, n >> 1, BU.sait.hdr); h8b = BU.cible(m >> 1, n >> 1, BU.sait.hdr);
  };
  /* inverse de M = I + Q + Qc (symétrique), six valeurs */
  const inv = new Float64Array(6); const inverser = (b, al) => {
    const k = b.fixe ? 0.25 : 1, q = (i) => (b.Qa[i] + (b.Q[i] - b.Qa[i]) * al) * k + b.Qca[i] + (b.Qc[i] - b.Qca[i]) * al, a = 1 + q(0), c = 1 + q(1), f = 1 + q(2), d = q(3), e = q(4), g = q(5);
    const A = c * f - g * g, D = e * g - d * f, E = d * g - c * e, t = 1 / Math.max(1e-3, a * A + d * D + e * E); inv[0] = A * t; inv[1] = (a * f - e * e) * t; inv[2] = (a * c - d * d) * t; inv[3] = D * t; inv[4] = E * t; inv[5] = (d * e - a * g) * t; return inv;
  };
  let nb = 0; const RIEN = [0, 1, 0, 2], LOIN = [0, 1, 0, -1e3];
  const poser = (b, al, x, y, z, plan, trou, lisse, plat, alpha) => {
    const o = nb * F, I = inverser(b, al), c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0); plan = plan || LOIN; trou = trou || RIEN;
    let gros = 1.0; for (let i = 0; i < 3; i++) gros = Math.max(gros, 1 / Math.max(0.5, I[i]) + Math.abs(I[3]) + Math.abs(I[4]) + Math.abs(I[5]));
    dB.set([x, y, z, b.r, I[0], I[1], I[2], I[3], I[4], I[5], 0, 0, plan[0], plan[1], plan[2], plan[3], trou[0], trou[1], trou[2], trou[3], b.a, b.b, c, s, lisse ? 1 : 0, plat || 1, gros, alpha === undefined ? 1 : alpha], o); nb++;
  };
  const camU = (p, C) => { gl.uniformMatrix4fv(p.u('uVP'), false, C.vp); p.f('uPx', 2 * C.ty / C.haut).f('uOeil', ...C.o).f('uD', ...C.d).f('uH', ...C.h); };
  /* matrice vue-projection à partir de la base de la caméra ; champ = demi-hauteur en tangente */
  R.vue = (cam, l, h) => {
    const b = cam.base(), t = Math.tan(cam.champ / 2), as = l / h, n = 1, f = 400, z = (v) => v[0] * b.o[0] + v[1] * b.o[1] + v[2] * b.o[2], A = -(f + n) / (f - n), B = -2 * f * n / (f - n), V = [[...b.d, -z(b.d)], [...b.h, -z(b.h)], [-b.f[0], -b.f[1], -b.f[2], z(b.f)]], P = [1 / (t * as), 1 / t];
    const m = new Float32Array(16); for (let c = 0; c < 4; c++) { m[c * 4] = V[0][c] * P[0]; m[c * 4 + 1] = V[1][c] * P[1]; m[c * 4 + 2] = V[2][c] * A + (c === 3 ? B : 0); m[c * 4 + 3] = -V[2][c]; }
    return Object.assign(b, { vp: m, tx: t * as, ty: t, larg: l, haut: h });
  };
  const rayon = R.rayon = (C, x, y) => { const p = [x * 2 - 1, 1 - y * 2], d = [0, 1, 2].map((i) => C.f[i] + C.d[i] * p[0] * C.tx + C.h[i] * p[1] * C.ty), l = Math.hypot(...d); return d.map((v) => v / l); };

  R.dessiner = (C, al, t, tVrai) => {
    const B = BU.bulles, E = BU.eclat, film = BU.film, W = B.anneau; film.gain = R.gain; R.C = C;
    scene.viser(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    pF.utiliser().f('uAv', ...C.f).f('uD', ...C.d).f('uH', ...C.h).f('uCh', C.tx, C.ty).tex('uFlou', 0, film.fond, gl.TEXTURE_CUBE_MAP).tex('uImg', 1, texFond).f('uIm', ...(R.cadre || (() => { const k = 4 / Math.PI; return [k, k / R.forme, 0, -0.045]; })())).f('uCielTour', Math.cos(film.tour), Math.sin(film.tour), 1, 0).f('uLum', R.lumFond).f('uCreux', R.creux); BU.plein();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    /* tout ce qui se dessine, du plus loin au plus près */
    const loin = (x, y, z) => (x - C.o[0]) * C.f[0] + (y - C.o[1]) * C.f[1] + (z - C.o[2]) * C.f[2], I = [], mi = (a, b) => a + (b - a) * al;
    for (const b of B.liste) if (!b.paire) { const x = mi(b.ax, b.x), y = mi(b.ay, b.y), z = mi(b.az, b.z); I.push({ z: loin(x, y, z), g: b.cic ? 9 : 0, b, x, y, x3: z }); }
    for (const p of B.paires) { const xa = mi(p.a.ax, p.a.x), ya = mi(p.a.ay, p.a.y), za = mi(p.a.az, p.a.z); I.push({ z: loin(xa, ya, za), g: 1, p, x: xa, y: ya, x3: za }); }
    for (const e of E.liste) { const s = E.etat(e, t); if (s) I.push({ z: loin(e.b.x, e.b.y, e.b.z), g: 2, e, s }); }
    if (!R.sansAnneau) { const zA = B.grande && B.grande.fixe ? loin(B.grande.x, B.grande.y, B.grande.z) - 0.01 : loin(0, 0, 0); I.push({ z: zA, g: 3 }); if (!B.col && !(B.grande && B.grande.fixe) && !E.liste.some((e) => e.b.fixe && E.etat(e, t))) I.push({ z: zA + 0.005, g: 4 }); }
    if (BU.habitees) for (const v of B.volutes) I.push({ z: loin(v.x, v.y, v.z), g: 6, v });
    I.sort((a, b) => b.z - a.z); nb = 0; let lot = 0;
    const plan = [0, 1, 0, 0]; const vider = () => { if (nb > lot) { lots.push([lot, nb - lot]); lot = nb; } }; const lots = [];
    for (const i of I) {
      if (i.g === 0) { const b = i.b, gr = b.grande; if (b.dedans && b.dedans.length) { const P = [[i.x, i.y, i.x3]]; for (const c of b.dedans) { const q = P[P.length - 1]; P.push([0, 1, 2].map((k) => q[k] + mi(c.oa[k], c.o[k]))); } for (let k = b.dedans.length; k--;) if (nb < MAXI) poser(b.dedans[k], al, ...P[k + 1], null, null, b.dedans[k].r > 4, 1, Math.min(1, b.age * 3)); }
        if (b.fumee && BU.habitees) { vider(); lots.push({ g: 5, b, x: i.x, y: i.y, z3: i.x3 }); }
        const pres = gr && Math.hypot(C.o[0] - i.x, C.o[1] - i.y, C.o[2] - i.x3) < b.r * 1.3; if (pres) vider();
        if (nb < MAXI) { const col = B.col && B.col.b === b ? colDe(B.col, i, al) : null; poser(b, al, i.x, i.y, i.x3, b.fixe ? plan : col ? [0, 1, 0, col.y] : null, null, gr || b.r > 4, 1, Math.min(1, b.age * 3 + (gr ? 1 : 0))); if (pres) { lots.push({ g: 7, o: nb - 1 }); lot = nb; } if (col) { vider(); lots.push({ g: 8, col, b }); } } }
      else if (i.g === 2) { const e = i.e; if (nb < MAXI) poser(e.b, 1, e.b.x, e.b.y, e.b.z, e.b.fixe ? plan : e.plan, [...e.dir, Math.cos(i.s.th)], e.b.r > 4, 1, 1); vider(); lots.push(i); }
      else if (i.g === 4) { const P = B.poche, c = BU.bulles.geo.calotte(P.h, W.a), bas = P.h < 0; const q = R.poche || (R.poche = { Q: new Float64Array(6), Qa: new Float64Array(6), Qc: new Float64Array(6), Qca: new Float64Array(6), a: 150, b: 0.9, rot: 0, fixe: true }); q.r = c.r; q.a = BU.melange(330, 150, BU.lisse(0.5, 4, Math.abs(P.h))); const cy = bas ? -c.cy : c.cy; if (nb < MAXI) poser(q, 1, 0, cy, 0, bas ? [0, -1, 0, 0] : plan, null, true, Math.max(1, c.r / W.a * 0.8), BU.melange(0.35, 1, BU.lisse(0.5, 5, Math.abs(P.h)))); }
      else { vider(); lots.push(i); }
    }
    vider(); gl.bindBuffer(gl.ARRAY_BUFFER, tB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dB, 0, nb * F); R.bulles = nb;
    for (const L of lots) {
      if (Array.isArray(L)) lotB(C, L[0], L[1]);
      else if (L.g === 5) BU.habitees.fumee(C, L.b, L.x, L.y, L.z3, tVrai); else if (L.g === 6) BU.habitees.volute(C, L.v, tVrai); else if (L.g === 7) lotB(C, L.o, 1, true); else if (L.g === 8) colDessine(C, L); else if (L.g === 9) cicatrice(L, C);
      else if (L.g === 1) paire(L, C); else if (L.g === 2) bourrelet(L, C); else if (L.g === 3) { pA.utiliser(); camU(pA, C); film.lier(pA, 0, 1); gl.bindVertexArray(vaoA); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, nA, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); }
    }
    if (R.ajout) R.ajout(C, t, tVrai);
    gouttes(C, t, tVrai, R.sansAnneau);
    gl.blendFunc(gl.ONE, gl.ONE); pPou.utiliser(); camU(pPou, C); pPou.f('uT', tVrai); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.POINTS, 0, 70); gl.disable(gl.BLEND);
    R.finir(C);
  };
  /* les seules ruptures (pour un lieu qui dessine lui-même ses bulles) : ce qui reste de membrane, le bourrelet, les gouttelettes */
  R.rupture = (C, t, tv) => {
    const E = BU.eclat; if (!E.liste.length) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const e of E.liste) { const s = E.etat(e, t); if (!s) continue; nb = 0; poser(e.b, 1, e.b.x, e.b.y, e.b.z, e.plan, [...e.dir, Math.cos(s.th)], true, 1, 1); gl.bindBuffer(gl.ARRAY_BUFFER, tB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dB, 0, F); lotB(C, 0, 1); bourrelet({ e, s }, C); }
    gouttes(C, t, tv, true);
  };
  const lotB = (C, o, n, pres) => { const p = pres ? pD : pB; p.utiliser(); camU(p, C); if (pres) p.f('uAv', ...C.f).f('uCh', C.tx, C.ty).f('uDed', R.dedans * 0.7); BU.film.lier(p, 0, -0.4); BU.peau.lier(p, 2); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, tB); for (let i = 0; i < 7; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, o * F * 4 + i * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
  /* grille : (ni+1)×nj sommets de 9 nombres (position, normale, direction matérielle), refermée dans le sens j */
  R.maille = (C, grille, ni, nj, o) => {
    if (!vaoM) { vaoM = gl.createVertexArray(); tM = gl.createBuffer(); iM = gl.createBuffer(); gl.bindVertexArray(vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, tM); gl.bufferData(gl.ARRAY_BUFFER, 4000 * 36, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iM); gl.bindVertexArray(null); }
    gl.bindVertexArray(vaoM); if (nM[0] !== ni || nM[1] !== nj) { nM = [ni, nj]; const id = new Uint16Array(ni * nj * 6); let k = 0; for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const a = i * nj + j, b = i * nj + (j + 1) % nj; id[k++] = a; id[k++] = b; id[k++] = a + nj; id[k++] = b; id[k++] = b + nj; id[k++] = a + nj; } gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.DYNAMIC_DRAW); }
    gl.bindBuffer(gl.ARRAY_BUFFER, tM); gl.bufferSubData(gl.ARRAY_BUFFER, 0, grille, 0, (ni + 1) * nj * 9); pM.utiliser(); camU(pM, C); BU.film.lier(pM, 0, -0.3); BU.peau.lier(pM, 2); pM.f('uT', o.t || 0).f('uAl', o.alpha === undefined ? 1 : o.alpha).f('uRi', o.riche || 0).f('uRg', o.a || 0, o.b === undefined ? 1 : o.b, 0, 0); gl.drawElements(gl.TRIANGLES, ni * nj * 6, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
  };
  /* normales d'une grille refermée, par différences ; pôles compris */
  R.normales = (g, ni, nj) => {
    for (let i = 0; i <= ni; i++) for (let j = 0; j < nj; j++) { const a = Math.max(0, i - 1), b = Math.min(ni, i + 1), l = (j + nj - 1) % nj, r = (j + 1) % nj, o = (i * nj + j) * 9, p = (a * nj + j) * 9, q = (b * nj + j) * 9; let k = i; if (i === 0) k = 1; else if (i === ni) k = ni - 1; const s = (k * nj + l) * 9, t = (k * nj + r) * 9;
      const ux = g[q] - g[p], uy = g[q + 1] - g[p + 1], uz = g[q + 2] - g[p + 2], vx = g[t] - g[s], vy = g[t + 1] - g[s + 1], vz = g[t + 2] - g[s + 2]; const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, m = Math.hypot(x, y, z) || 1; g[o + 3] = x / m; g[o + 4] = y / m; g[o + 5] = z / m; }
  };
  /* laiton ou fil quelconque : m = R.tube(points, rayon, côtés, fermé) */
  let vaoL, tL, iL; R.laiton = (C, m) => {
    if (!vaoL) { vaoL = gl.createVertexArray(); tL = gl.createBuffer(); iL = gl.createBuffer(); gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, tL); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iL); }
    gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, tL); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.s), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.id), gl.DYNAMIC_DRAW); pA.utiliser(); camU(pA, C); BU.film.lier(pA, 0, 1); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, m.id.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
  };
  R.poserFond = (t, forme) => { texFond = t; R.cadre = null; R.forme = forme; };
  /* halo et finition, puis pose sur le canevas ; commun à tous les lieux à bulles (la scène est la cible R.scene()) */
  R.scene = () => scene; R.camera = (p, C) => camU(p, C); R.inverser = (b, al) => inverser(b, al); R.tube = (...a) => tube(...a);
  R.finir = (C) => {
    gl.disable(gl.BLEND); h4.viser(); pH.utiliser().tex('uS', 0, scene.t).f('uP', 1 / scene.l, 1 / scene.h, 0.95, 1); BU.plein(); h8.viser(); pH.tex('uS', 0, h4.t).f('uP', 1 / h4.l, 1 / h4.h, 0, 1); BU.plein();
    h8b.viser(); pH.tex('uS', 0, h8.t).f('uP', 1 / h8.l, 0, 0, 0); BU.plein(); h8.viser(); pH.tex('uS', 0, h8b.t).f('uP', 0, 1 / h8.h, 0, 0); BU.plein();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, C.larg, C.haut); pFin.utiliser().tex('uS', 0, scene.t).tex('uB', 1, h8.t).f('uP', R.expo, 0.34 * R.halo, 0); BU.plein();
  };
  /* le col : une surface de révolution tangente à la bulle, posée sur l'anneau, qui se creuse jusqu'à rompre */
  const NCI = 26, NCJ = 40, gC = new Float32Array((NCI + 1) * NCJ * 9);
  const colDe = (k, i, al) => { const q = BU.bulles.geo.col(k, k.t), b = k.b, sy = 1 + b.Q[1], sx = 1 + (b.Q[0] + b.Q[2]) / 2; return { q, x: i.x, z: i.x3, y: i.y - b.r * sy * Math.cos(q.th), rj: b.r * sx * Math.sin(q.th) }; };
  const colDessine = (C, L) => {
    const { q, x, y, z, rj } = L.col, a = BU.bulles.anneau.a, H = Math.max(0.3, y), ct = Math.cos(q.th), st = Math.sin(q.th), k = Math.hypot(a - rj, H) * 1.3;
    for (let i = 0; i <= NCI; i++) { const s = i / NCI, s2 = s * s, s3 = s2 * s, h0 = 2 * s3 - 3 * s2 + 1, h1 = s3 - 2 * s2 + s, h2 = -2 * s3 + 3 * s2, h3 = s3 - s2; let r = h0 * a + h1 * -k * 0.75 + h2 * rj + h3 * ct * k; const yy = h1 * k * 0.55 + h2 * y + h3 * st * k; const e = (s - 0.52) / 0.24; r = Math.max(0.03, r * (1 - q.p * Math.exp(-e * e)));
      for (let j = 0; j < NCJ; j++) { const f = j / NCJ * 6.2831853, o = (i * NCJ + j) * 9, c = Math.cos(f), n = Math.sin(f); gC[o] = x * s + c * r; gC[o + 1] = yy; gC[o + 2] = z * s + n * r; gC[o + 6] = c * (0.35 + 0.4 * s); gC[o + 7] = -0.9; gC[o + 8] = n * (0.35 + 0.4 * s); } }
    R.normales(gC, NCI, NCJ); R.maille(C, gC, NCI, NCJ, { a: L.b.a, b: L.b.b });
  };
  /* bulle qui vient de perdre sa voisine : la sphère d'un côté du plan, l'ancienne paroi qui regonfle de l'autre */
  const cicatrice = (L, C) => {
    const b = L.b, k = b.cic, hf = b.r - Math.min(k.c, b.r * 0.98), av = BU.borne((k.h - k.h0) / Math.max(1e-3, hf - k.h0), 0, 1), r = k.r0 + (b.r - k.r0) * av, c = Math.min(k.c, r * 0.985), rho2 = Math.max(1e-4, r * r - c * c), h = Math.abs(k.h) < 0.02 ? 0.02 : k.h, Rc = (rho2 + h * h) / (2 * Math.abs(h)), S = [L.x, L.y, L.x3], u = k.u, pt = (x) => [S[0] + u[0] * x, S[1] + u[1] * x, S[2] + u[2] * x], pj = pt(c), cc = pt(c + (h > 0 ? h - Rc : h + Rc)), non = [...pj, 1e-3], R1 = [b.a, b.b, Math.cos(b.rot), Math.sin(b.rot)];
    pP.utiliser(); camU(pP, C); BU.film.lier(pP, 0, -0.3); BU.peau.lier(pP, 2);
    pP.f('uBo', ...S, Math.max(r, c + Math.max(0, h)) * 1.01).f('uS[0]', ...(h > 0 ? [...cc, Rc] : non)).f('uS[1]', ...S, r).f('uS[2]', ...(h > 0 ? non : [...cc, Rc])).f('uU', -u[0], -u[1], -u[2]).f('uJ', -(pj[0] * u[0] + pj[1] * u[1] + pj[2] * u[2])).f('uLi', 0.022 * Math.sqrt(r) * (1 - 0.9 * av)).f('uFi[0]', ...R1).f('uFi[1]', ...R1).f('uFi[2]', 170, 0.9, 1, 0);
    gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const paire = (L, C) => {
    const p = L.p, g = p.g, u = p.u, a = p.a, b = p.b, S = [L.x, L.y, L.x3], pt = (x) => [S[0] + u[0] * x, S[1] + u[1] * x, S[2] + u[2] * x], c2 = pt(g.d), cw = pt(g.cw), pj = pt(g.x1), g0 = -a.r, g1 = g.d + b.r, ce = pt((g0 + g1) / 2);
    pP.utiliser(); camU(pP, C); BU.film.lier(pP, 0, -0.3); BU.peau.lier(pP, 2); const R1 = (b2) => [b2.a, b2.b, Math.cos(b2.rot), Math.sin(b2.rot)];
    pP.f('uBo', ...ce, (g1 - g0) / 2).f('uS[0]', ...S, a.r).f('uS[1]', ...c2, b.r).f('uS[2]', ...cw, g.rw).f('uU', ...u).f('uJ', pj[0] * u[0] + pj[1] * u[1] + pj[2] * u[2]).f('uLi', 0.022 * Math.sqrt(a.r)).f('uFi[0]', ...R1(a)).f('uFi[1]', ...R1(b)).f('uFi[2]', 170, 0.9, 1, 0);
    gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const Mf = new Float32Array(9);
  const bourrelet = (L, C) => {
    const e = L.e, b = e.b, k = b.fixe ? 0.25 : 1, q = (i) => b.Q[i] * k + b.Qc[i]; Mf.set([1 + q(0), q(3), q(4), q(3), 1 + q(1), q(5), q(4), q(5), 1 + q(2)]);
    pR.utiliser(); camU(pR, C); BU.film.lier(pR, 0, 0); pR.tex('uFlou', 2, BU.film.fond, gl.TEXTURE_CUBE_MAP).f('uC', b.x, b.y, b.z).f('uDir', ...e.dir).f('uA1', ...e.a).f('uA2', ...e.c).f('uE', L.s.th, L.s.bourrelet, L.s.pli, e.r).f('uG', e.m, e.g).f('uSol', b.fixe ? 0 : -1e3); gl.uniformMatrix3fv(pR.u('uMf'), false, Mf);
    gl.bindVertexArray(vaoR); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES, nR, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE);
  };
  const po = [0, 0, 0];
  const gouttes = (C, t, tv, libres) => {
    const E = BU.eclat, a = BU.bulles.anneau.a; let n = 0; const mettre = (x, y, z, r, et, al) => { if (n >= MAXG) return; dG.set([x, y, z, r, et, al, 0, 0], n * FG); n++; };
    if (!libres) for (const p of E.perles) { const s = BU.lisse(0, 0.25, t - p.t); if (s <= 0) continue; const y = p.r > 0.17 ? -R.TUBE - p.r * 0.55 : (p.phi * 7 % 1) * 0.3 - 0.12; mettre(Math.cos(p.phi) * (a + (p.r > 0.17 ? 0 : R.TUBE * 0.7)), y, Math.sin(p.phi) * (a + (p.r > 0.17 ? 0 : R.TUBE * 0.7)), p.r * s * 0.8, 1, 1); }
    /* la goutte qui pend sous l'anneau : elle grossit, s'étire, tombe, recommence */
    if (!libres) { const T = 9, k = (tv / T) % 1, y0 = -R.TUBE - 0.12; if (k < 0.93) { const g = Math.min(1, 0.35 + k * 0.75), s = 0.62 * g, et = 1.25 + 0.5 * BU.lisse(0.75, 0.93, k); mettre(0.4, y0 - s * (et - 0.35), a, s, et, 1); } else { const c = (k - 0.93) * T, s = 0.58; mettre(0.4, y0 - s * 1.4 - 490 * c * c * 0.35, a, s, 1.05, 1); mettre(0.4, y0 - 0.1, a, 0.16, 1.2, 1); } }
    for (const e of E.liste) for (const g of e.gouttes) { const age = t - e.t0 - g.t; if (age < 0) continue; const f = 1 - BU.lisse(0.5 * g.vie, g.vie, age); if (f <= 0) continue; E.position(g, age, po); mettre(po[0], po[1], po[2], g.r * (0.55 + 0.45 * f), 1, Math.min(1, f * 1.5)); }
    R.gouttes = n; if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, tG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dG, 0, n * FG);
    pG.utiliser(); camU(pG, C); BU.film.lier(pG, 0, 0); pG.tex('uFlou', 2, BU.film.fond, gl.TEXTURE_CUBE_MAP); gl.bindVertexArray(vaoG); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
})(typeof window !== 'undefined' ? window : globalThis);
