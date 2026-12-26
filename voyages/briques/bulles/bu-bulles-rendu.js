/* La peau du ciel · dessin des bulles.
   Chaque point du carré d'une bulle coupe l'ellipsoïde exact : nappe avant puis nappe arrière ; chacune = réflectance du film × ciel dans la direction réfléchie, posée sur le décor net.
   Lectures par point : 6 pour une bulle (2 × épaisseur, 2 × table, 2 × ciel), 12 pour l'immense (épaisseur lissée : 2 × 4), 18 pour deux accolées ; fond 1 à 2 ; finition 2. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const R = BU.rendu = { gain: 1.3, expo: 1, halo: 1, lumFond: 1.35, creux: 0.25, echelle: 1, bulles: 0, gouttes: 0 };
  const F = 28, MAXI = 90, FG = 8, MAXG = 1000; let gl, pB, pP, pA, pR, pG, pF, pH, pFin, pPou, scene, h4, h8, h8b, vaoB, tB, vaoG, tG, vaoA, nA, vaoR, nR, vaoPou, texFond = null; const dB = new Float32Array(F * MAXI), dG = new Float32Array(FG * MAXG);
  const CAM = 'uniform mat4 uVP;uniform vec3 uOeil,uD,uH;';
  /* somme de deux nappes : lumière ajoutée + part de décor masquée (très faible) */
  const VS_B = `${CAM}layout(location=0) in vec4 aC;layout(location=1) in vec4 aM;layout(location=2) in vec4 aM2;layout(location=3) in vec4 aPlan;layout(location=4) in vec4 aTrou;layout(location=5) in vec4 aFilm;layout(location=6) in vec4 aX;
flat out vec4 fC,fPlan,fTrou,fFilm,fX;flat out mat3 fM;out vec3 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=aC.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=aC.w*aX.z;R*=d/sqrt(max(d*d-R*R,1.));
vP=aC.xyz+(a*q.x+b*q.y)*R*1.02;fC=aC;fPlan=aPlan;fTrou=aTrou;fFilm=aFilm;fX=aX;fM=mat3(aM.x,aM.w,aM2.x,aM.w,aM.y,aM2.y,aM2.x,aM2.y,aM.z)/aC.w;gl_Position=uVP*vec4(vP,1.);}`;
  R.programmes = () => {
    gl = BU.gl; const film = BU.film.GLSL, peau = BU.peau.GLSL;
    pB = BU.programme('bulles', VS_B, `flat in vec4 fC,fPlan,fTrou,fFilm,fX;flat in mat3 fM;in vec3 vP;out vec4 o;uniform vec3 uOeil;uniform float uPx;${film}${peau}
      vec3 matiere(vec3 n){n=vec3(n.x*fX.y,n.y,n.z*fX.y);return normalize(vec3(n.x*fFilm.z+n.z*fFilm.w,n.y,n.z*fFilm.z-n.x*fFilm.w));}
      float reste(vec3 n,vec3 w,float px){float a=dot(w,fPlan.xyz)-fPlan.w;float v=clamp(a/px+.5,0.,1.);if(fTrou.w<1.5){float g=fTrou.w-dot(n,fTrou.xyz);v*=clamp(g/max(fwidth(g),1e-4)+.5,0.,1.);}return v;}
      void main(){vec3 d=normalize(vP-uOeil),oc=fM*(uOeil-fC.xyz),dd=fM*d;float A=dot(dd,dd),t=-dot(oc,dd)/A;vec3 p=oc+dd*t;float q=1.-dot(p,p),cov=clamp(q/max(fwidth(q),1e-5)+.5,0.,1.);if(cov<=0.)discard;
        float k=sqrt(max(q,2e-4)/A);vec3 n1=p-dd*k,n2=p+dd*k,N1=normalize(n1*fM),N2=normalize(n2*fM);float c1=abs(dot(d,N1)),c2=abs(dot(d,N2)),px=length(uOeil-fC.xyz)*uPx,pr=2.*px/fC.w;
        float v1=reste(n1,uOeil+d*(t-k),px),v2=reste(n2,uOeil+d*(t+k),px);
        float e1=(fX.x>.5?epaisseurLisse(matiere(n1)):epaisseur(matiere(n1)))*fFilm.y+fFilm.x,e2=(fX.x>.5?epaisseurLisse(matiere(n2)):epaisseur(matiere(n2)))*fFilm.y+fFilm.x;
        vec3 R1=reflectance(e1,c1),R2=reflectance(e2,c2);{float a=(dot(uOeil+d*(t-k),fPlan.xyz)-fPlan.w)/.11,b=(dot(uOeil+d*(t+k),fPlan.xyz)-fPlan.w)/.11;R1=mix(R1,vec3(.42),exp(-min(a*a,30.)));R2=mix(R2,vec3(.42),exp(-min(b*b,30.)));}R1*=v1;R2*=v2; /* ménisque au pied */
        const vec3 Y=vec3(.2126,.7152,.0722);
        /* au ras, la réflexion totale brûlerait le bord : on retient l'exposition comme le ferait la pellicule */
        float g1=.50+.50*smoothstep(.02,.50,c1),g2=.50+.50*smoothstep(.02,.50,c2);vec3 L=g1*R1*cielNet(d-2.*dot(d,N1)*N1,pr/max(c1,.05))+g2*(1.-R1)*R2*cielNet(d-2.*dot(d,N2)*N2,pr/max(c2,.05));float m=1.-(1.-dot(R1,Y))*(1.-dot(R2,Y));
        o=vec4(L*cov,m*cov)*fX.w;}`);
    /* deux accolées : trois calottes, chacune gardée du bon côté du cercle de jonction ; un liseré liquide au joint */
    pP = BU.programme('accolées', `${CAM}uniform vec4 uBo;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=uBo.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=uBo.w*d/sqrt(max(d*d-uBo.w*uBo.w,1.));vP=uBo.xyz+(a*q.x+b*q.y)*R*1.02;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP;out vec4 o;uniform float uPx;uniform vec3 uOeil,uU;uniform vec4 uS[3];uniform vec4 uFi[3];uniform float uJ,uLi;${film}${peau}
      vec3 L;float T;
      void nappe(vec3 d,vec3 n,float v,vec4 f,float j,float pr){float c=abs(dot(d,n));vec3 m=vec3(n.x*f.z+n.z*f.w,n.y,n.z*f.z-n.x*f.w);vec3 r=reflectance(epaisseur(m)*f.y+f.x,c)*v;r=mix(r,vec3(.42),j*v);L+=T*r*(.5+.5*smoothstep(.02,.5,c))*cielNet(d-2.*dot(d,n)*n,pr/max(c,.05));T*=1.-dot(r,vec3(.2126,.7152,.0722));}
      void main(){vec3 d=normalize(vP-uOeil);L=vec3(0.);T=1.;float cv=0.;
        for(int i=0;i<3;i++){vec3 oc=uOeil-uS[i].xyz;float t=-dot(oc,d);vec3 p=oc+d*t;float r=uS[i].w,q=(r*r-dot(p,p))/(r*r),fw=max(fwidth(q),1e-5),c=clamp(q/fw+.5,0.,1.),k=r*sqrt(max(q,i==2?1e-7:2e-4));
          for(int s=0;s<2;s++){float tt=s==0?t-k:t+k;vec3 w=uOeil+d*tt,n=(p+d*(s==0?-k:k))/r;float x=dot(w,uU)-uJ,g=max(fwidth(x),1e-4),v;
            if(i==0)v=clamp(-x/g+.5,0.,1.);else if(i==1)v=clamp(x/g+.5,0.,1.);else v=clamp(x/g+.5,0.,1.)*step(dot(w-uS[1].xyz,w-uS[1].xyz),uS[1].w*uS[1].w*1.002);
            float j=(i==2?0.:1.)*exp(-x*x/(uLi*uLi));nappe(d,normalize(n),v*c*step(1.,tt)*(i==2?.6:1.),uFi[i],j,2.*length(oc)*uPx/r);}}
        o=vec4(L,1.-T);}`);
    /* laiton mouillé : tube, seul volume modelé du module */
    pA = BU.programme('anneau', `${CAM}layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aT;out vec3 vP,vN,vT;uniform float uPx;void main(){vT=aT;vP=aP+aN*length(aP-uOeil)*uPx*.8;vN=aN;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP,vN,vT;out vec4 o;uniform vec3 uOeil;uniform float uPx;${film}${BU.peau.BRUIT}
      void main(){vec3 n=normalize(vN),d=normalize(vP-uOeil);float g=bruit(vP*vec3(5.,9.,5.)),g2=bruit(vP*1.7+7.);vec3 nb=normalize(n+.022*vec3(g,bruit(vP*6.+9.),g2));float c=max(dot(-d,n),0.);
        vec3 r=reflect(d,nb);vec3 lai=mix(vec3(.95,.62,.24),vec3(.62,.36,.13),smoothstep(-.1,.8,g2)*.6);
        vec3 l=lai*(textureLod(uCiel,tourner(r),5.).rgb*.26+textureLod(uCiel,tourner(r),2.6).rgb*.13+textureLod(uCiel,tourner(n),7.).rgb*.12);
        float f=.03+.97*pow(1.-c,5.);l+=min(ciel(reflect(d,n)),vec3(24.))*f*.55;          /* la pellicule d'eau */
        float dt=dot(d,normalize(vT)),nd=max(dot(-d,n),0.)/sqrt(max(1.-dt*dt,.02)),a=clamp(.5*nd*nd*.26/(length(vP-uOeil)*uPx),0.,1.);o=vec4(l*a,a);}`);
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
        vec3 c=textureLod(uImg,vec2(t,-clamp(y,-.985,.985))*.5+.5,0.).rgb*(1.-.9*smoothstep(.85,2.1,abs(y)));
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
    for (const b of B.liste) if (!b.paire) { const x = mi(b.ax, b.x), y = mi(b.ay, b.y), z = mi(b.az, b.z); I.push({ z: loin(x, y, z), g: 0, b, x, y, x3: z }); }
    for (const p of B.paires) { const xa = mi(p.a.ax, p.a.x), ya = mi(p.a.ay, p.a.y), za = mi(p.a.az, p.a.z); I.push({ z: loin(xa, ya, za), g: 1, p, x: xa, y: ya, x3: za }); }
    for (const e of E.liste) { const s = E.etat(e, t); if (s) I.push({ z: loin(e.b.x, e.b.y, e.b.z), g: 2, e, s }); }
    const zA = B.grande && B.grande.fixe ? loin(B.grande.x, B.grande.y, B.grande.z) - 0.01 : loin(0, 0, 0); I.push({ z: zA, g: 3 }); if (!(B.grande && B.grande.fixe) && !E.liste.some((e) => e.b.fixe && E.etat(e, t))) I.push({ z: zA + 0.005, g: 4 });
    I.sort((a, b) => b.z - a.z); nb = 0; let lot = 0;
    const plan = [0, 1, 0, 0]; const vider = () => { if (nb > lot) { lots.push([lot, nb - lot]); lot = nb; } }; const lots = [];
    for (const i of I) {
      if (i.g === 0) { const b = i.b, gr = b.grande; if (nb < MAXI) poser(b, al, i.x, i.y, i.x3, b.fixe ? plan : null, null, gr || b.r > 4, 1, Math.min(1, b.age * 3 + (gr ? 1 : 0))); }
      else if (i.g === 2) { const e = i.e; if (nb < MAXI) poser(e.b, 1, e.b.x, e.b.y, e.b.z, e.b.fixe ? plan : e.plan, [...e.dir, Math.cos(i.s.th)], e.b.r > 4, 1, 1); vider(); lots.push(i); }
      else if (i.g === 4) { const P = B.poche, c = BU.bulles.geo.calotte(P.h, W.a), bas = P.h < 0; const q = R.poche || (R.poche = { Q: new Float64Array(6), Qa: new Float64Array(6), Qc: new Float64Array(6), Qca: new Float64Array(6), a: 150, b: 0.9, rot: 0, fixe: true }); q.r = c.r; q.a = BU.melange(330, 150, BU.lisse(0.5, 4, Math.abs(P.h))); const cy = bas ? -c.cy : c.cy; if (nb < MAXI) poser(q, 1, 0, cy, 0, bas ? [0, -1, 0, 0] : plan, null, true, Math.max(1, c.r / W.a * 0.8), 1); }
      else { vider(); lots.push(i); }
    }
    vider(); gl.bindBuffer(gl.ARRAY_BUFFER, tB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dB, 0, nb * F); R.bulles = nb;
    for (const L of lots) {
      if (Array.isArray(L)) { pB.utiliser(); camU(pB, C); film.lier(pB, 0, -0.4); BU.peau.lier(pB, 2); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, tB); for (let i = 0; i < 7; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, L[0] * F * 4 + i * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L[1]); }
      else if (L.g === 1) paire(L, C); else if (L.g === 2) bourrelet(L, C); else if (L.g === 3) { pA.utiliser(); camU(pA, C); film.lier(pA, 0, 1); gl.bindVertexArray(vaoA); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, nA, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); }
    }
    gouttes(C, t, tVrai);
    gl.blendFunc(gl.ONE, gl.ONE); pPou.utiliser(); camU(pPou, C); pPou.f('uT', tVrai); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.POINTS, 0, 70); gl.disable(gl.BLEND);
    /* halo et finition */
    h4.viser(); pH.utiliser().tex('uS', 0, scene.t).f('uP', 1 / scene.l, 1 / scene.h, 0.95, 1); BU.plein(); h8.viser(); pH.tex('uS', 0, h4.t).f('uP', 1 / h4.l, 1 / h4.h, 0, 1); BU.plein();
    h8b.viser(); pH.tex('uS', 0, h8.t).f('uP', 1 / h8.l, 0, 0, 0); BU.plein(); h8.viser(); pH.tex('uS', 0, h8b.t).f('uP', 0, 1 / h8.h, 0, 0); BU.plein();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, C.larg, C.haut); pFin.utiliser().tex('uS', 0, scene.t).tex('uB', 1, h8.t).f('uP', R.expo, 0.34 * R.halo, 0); BU.plein();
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
  const gouttes = (C, t, tv) => {
    const E = BU.eclat, a = BU.bulles.anneau.a; let n = 0; const mettre = (x, y, z, r, et, al) => { if (n >= MAXG) return; dG.set([x, y, z, r, et, al, 0, 0], n * FG); n++; };
    for (const p of E.perles) { const s = BU.lisse(0, 0.25, t - p.t); if (s <= 0) continue; const y = p.r > 0.17 ? -R.TUBE - p.r * 0.55 : (p.phi * 7 % 1) * 0.3 - 0.12; mettre(Math.cos(p.phi) * (a + (p.r > 0.17 ? 0 : R.TUBE * 0.7)), y, Math.sin(p.phi) * (a + (p.r > 0.17 ? 0 : R.TUBE * 0.7)), p.r * s * 0.8, 1, 1); }
    /* la goutte qui pend sous l'anneau : elle grossit, s'étire, tombe, recommence */
    { const T = 9, k = (tv / T) % 1, y0 = -R.TUBE - 0.12; if (k < 0.93) { const g = Math.min(1, 0.35 + k * 0.75), s = 0.62 * g, et = 1.25 + 0.5 * BU.lisse(0.75, 0.93, k); mettre(0.4, y0 - s * (et - 0.35), a, s, et, 1); } else { const c = (k - 0.93) * T, s = 0.58; mettre(0.4, y0 - s * 1.4 - 490 * c * c * 0.35, a, s, 1.05, 1); mettre(0.4, y0 - 0.1, a, 0.16, 1.2, 1); } }
    for (const e of E.liste) for (const g of e.gouttes) { const age = t - e.t0 - g.t; if (age < 0) continue; const f = 1 - BU.lisse(0.5 * g.vie, g.vie, age); if (f <= 0) continue; E.position(g, age, po); mettre(po[0], po[1], po[2], g.r * (0.55 + 0.45 * f), 1, Math.min(1, f * 1.5)); }
    R.gouttes = n; if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, tG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dG, 0, n * FG);
    pG.utiliser(); camU(pG, C); BU.film.lier(pG, 0, 0); pG.tex('uFlou', 2, BU.film.fond, gl.TEXTURE_CUBE_MAP); gl.bindVertexArray(vaoG); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
})(typeof window !== 'undefined' ? window : globalThis);
