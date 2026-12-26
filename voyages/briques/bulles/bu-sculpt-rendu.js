/* La peau du ciel · sculptures : le dessin. Nappes de film (maillages), laiton mouillé, arêtes liquides, gouttes, bain, établi peint.
   Lectures par point de film : table + ciel (2), plus 3 pour la matière procédurale ou 4 pour le champ du cadre. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const R = BU.sculptRendu = {};
  let gl, pFond, pFilm, pTube, pEau, pGoutte, pOmbre, pBain, pFin, texFond, texBruit, scene = null, demi, demib, profondeur = null, fbScene = null;
  const CAM = 'uniform mat4 uVP;uniform vec3 uOeil,uD,uH;uniform float uPx;';
  /* la « verrière » d'atelier derrière le spectateur : grande source douce à petits carreaux, c'est elle qu'on lit dans les films */
  const LUM = `
vec3 verriere(vec3 r){
  float fen=0.;vec3 s=vec3(0.);
  if(r.z>0.){vec2 q=r.xy/(r.z+.25);
    vec2 k=(q-vec2(-.34,.36))/vec2(.30,.24);vec2 g=abs(fract(k*vec2(2.,1.5)+.5)-.5);
    fen=smoothstep(1.02,.92,max(abs(k.x),abs(k.y)))*mix(.18,1.,smoothstep(.04,.09,min(g.x,g.y)));
    s=vec3(1.,.93,.80)*fen*5.5;
    vec2 k2=(q-vec2(.62,-.05))/vec2(.10,.42);s+=vec3(1.,.74,.42)*smoothstep(1.2,.6,max(abs(k2.x),abs(k2.y)))*2.2;}
  float haut=smoothstep(-.35,.75,r.y);s+=vec3(.86,.80,.72)*(.20+.75*haut);
  s+=vec3(.95,.55,.25)*smoothstep(-.1,-.9,r.y)*.55;
  return s;}`;
  const PASNEG = 'if(vP.y<uNiveau)discard;';

  R.programmes = () => {
    gl = BU.gl; const film = BU.film.GLSL;
    pFond = BU.programme('sculptures fond', null, `in vec2 vUv;out vec4 o;uniform sampler2D uImg;uniform vec4 uC;uniform float uSombre;
      void main(){vec3 c=texture(uImg,vec2(vUv.x*uC.x+uC.z,1.-(vUv.y*uC.y+uC.w))).rgb;o=vec4(c*uSombre,1.);}`);
    /* un film : réflectance × ce qu'il renvoie. uMode 0 : matière procédurale ; 1 : champ simulé du cadre */
    pFilm = BU.programme('sculptures film', `${CAM}uniform mat4 uM;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aM;layout(location=3) in vec2 aX;
      out vec3 vP,vN,vM;out vec2 vX;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;vM=aM;vX=aX;gl_Position=uVP*w;}`,
      `in vec3 vP,vN,vM;in vec2 vX;out vec4 o;uniform vec3 uOeil;uniform int uMode;uniform float uNiveau,uAlpha,uAge,uT,uRide,uGraine,uBas,uHaut,uDoux,uLampe,uNet;uniform vec3 uEp;uniform vec4 uTrou,uCadre;uniform sampler2D uBruit,uChamp;${film}${LUM}
      float br(vec2 p){return texture(uBruit,p).r-.5;}
      vec3 br3(vec2 p){return texture(uBruit,p).rgb-.5;}
      void main(){${PASNEG}
        vec3 d=normalize(vP-uOeil),n=normalize(vN);
        /* le film frémit : de grandes rides très molles, sans quoi un film plat serait un miroir muet */
        vec3 m=vM*.11+uGraine;n=normalize(n+uRide*br3(m.xy+vec2(uT*.011,m.z*1.7-uT*.009)));
        if(dot(n,d)>0.)n=-n;
        float trou=1e3;if(uTrou.w>0.){trou=length(vM-uTrou.xyz)-uTrou.w-br(vM.xy*.31+vM.z*.2)*.55-br(vM.yz*.9)*.2;if(trou<0.)discard;}
        float e;
        if(uMode==1){vec2 p=vM.xy*uCadre.xy+uCadre.zw;vec2 T=vec2(textureSize(uChamp,0));vec2 q=p*T-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f;
          vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,c0=(i-.5+w1/g0)/T,c1=(i+1.5+w3/g1)/T;
          vec2 h=(texture(uChamp,c0).rg*g0.x+texture(uChamp,vec2(c1.x,c0.y)).rg*g1.x)*g0.y+(texture(uChamp,vec2(c0.x,c1.y)).rg*g0.x+texture(uChamp,c1).rg*g1.x)*g1.y;
          e=max(0.,h.r*1000.+h.g*55.*smoothstep(.04,.2,h.r));}
        else{float bas=clamp((uHaut-vM.y)/(uHaut-uBas),0.,1.);
          vec2 q=vec2(vM.x+vM.z*.71,vM.y)*.062+uGraine;vec2 tord=br3(q*1.3+vec2(uT*.006,-uT*.008)).gb;
          float v=br(q*.9+tord*.55+vec2(0.,uT*.013))*1.5+br(q*2.7+tord*1.1)*.55;
          float s=clamp(bas+v*uEp.z,0.,1.2);
          e=uEp.x+uEp.y*pow(s,1.25)+v*90.;
          e*=1.+1.5*exp(-uAge/2.5);
          e*=smoothstep(-.02,.16,bas+v*.25+.14*exp(-uAge/9.))*.85+.15;}
        float c=clamp(-dot(d,n),0.,1.);vec3 r=d+2.*c*n;
        vec3 F=reflectance(e,c);
        vec3 env=cielNet(r,.004)*uNet+verriere(r)*uDoux+vec3(1.,.93,.82)*uLampe*(.75+.35*clamp(r.y*1.5+.3*r.x,-.6,1.));
        float g=.55+.45*smoothstep(.02,.45,c);
        vec3 L=F*env*g;float mm=dot(F,vec3(.2126,.7152,.0722));
        /* ménisque : au bord, le liquide s'accumule et accroche la lumière */
        float bord=vX.x;if(bord>.0){float w=pow(bord,10.);L+=w*(env*.035+vec3(.02,.016,.01));mm=mix(mm,.12,w*.5);}
        if(trou<.55){float k=exp(-trou*trou*22.);vec3 nb=normalize(n+(vM-uTrou.xyz)*.4);vec3 rr=reflect(d,nb);
          L+=k*(cielNet(rr,.01)*.30+verriere(rr)*.22+vec3(.10,.09,.07));mm=mix(mm,.55,k);}
        o=vec4(L*uAlpha,mm*uAlpha);}`);
    /* laiton mouillé, la matière de l'anneau de la grande bulle ; aT.w = rayon du tube, aT.xyz = son axe (nul sur une boule) */
    pTube = BU.programme('sculptures laiton', `${CAM}uniform mat4 uM;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aT;out vec3 vP,vN,vT;out float vR;
      void main(){float s=length(uM[0].xyz);vT=mat3(uM)*aT.xyz/s;vR=aT.w*s;vN=normalize(mat3(uM)*aN);vec4 w=uM*vec4(aP,1.);vP=w.xyz+vN*length(w.xyz-uOeil)*uPx*.8;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP,vN,vT;in float vR;out vec4 o;uniform vec3 uOeil;uniform float uPx,uNiveau,uAlpha;${film}${BU.peau.BRUIT}
      void main(){${PASNEG}
        vec3 n=normalize(vN),d=normalize(vP-uOeil);float g=bruit(vP*vec3(5.,9.,5.)),g2=bruit(vP*1.7+7.);vec3 nb=normalize(n+.022*vec3(g,bruit(vP*6.+9.),g2));float c=max(dot(-d,n),0.);
        vec3 r=reflect(d,nb);vec3 lai=mix(vec3(.90,.55,.19),vec3(.55,.30,.10),smoothstep(-.1,.8,g2)*.6);
        const vec3 S=vec3(-.6247,.6247,.4685);float cote=smoothstep(-.35,.95,dot(n,S));
        vec3 l=lai*(textureLod(uCiel,tourner(r),5.).rgb*.24+textureLod(uCiel,tourner(r),2.6).rgb*.15+textureLod(uCiel,tourner(n),7.).rgb*.07)*(.28+.72*cote);
        l+=vec3(.022,.010,.003)+vec3(.10,.040,.010)*max(-n.y,0.);
        /* le filet du soleil : une ligne nette, quelle que soit l'inclinaison du tube */
        vec3 h=normalize(S-d);float th=dot(vT,h),nh=clamp(dot(n,h)/sqrt(max(1.-th*th,.04)),0.,1.);
        l+=vec3(1.,.72,.30)*(pow(nh,70.)*1.25+pow(nh,12.)*.10);
        float f=.03+.97*pow(1.-c,5.);l+=min(ciel(reflect(d,n)),vec3(24.))*f*(.12+.30*cote);
        float dt=dot(d,vT),nd=c/sqrt(max(1.-dt*dt,.02)),a=clamp(1.1*nd*nd*vR/(length(vP-uOeil)*uPx),0.,1.)*uAlpha;
        o=vec4(l*a,a);}`);
    /* arête liquide : un fil d'eau transparent entre deux films (quatre sommets par segment) */
    pEau = BU.programme('sculptures eau', `${CAM}uniform mat4 uM;uniform float uLarge;layout(location=0) in vec3 aA;layout(location=1) in vec3 aB;out vec3 vP,vS,vV;out float vQ,vC;
      void main(){vec3 A=(uM*vec4(aA,1.)).xyz,B=(uM*vec4(aB,1.)).xyz;int i=gl_VertexID;vec3 p=(i&1)==1?B:A;float s=(i>>1)==1?1.:-1.;vec3 v=normalize(uOeil-p),t=normalize(B-A),c=normalize(cross(t,v));
        float px=length(uOeil-p)*uPx;float w=max(uLarge,px*.9);vC=uLarge/w;vP=p+c*s*w;vS=c;vV=v;vQ=s;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP,vS,vV;in float vQ,vC;out vec4 o;uniform vec3 uOeil;uniform float uNiveau,uAlpha;${film}${LUM}
      void main(){${PASNEG}
        vec3 n=normalize(vS*vQ+vV*sqrt(max(1.-vQ*vQ,0.))),d=normalize(vP-uOeil);float c=max(dot(-d,n),0.),f=.03+.97*pow(1.-c,4.);
        vec3 r=reflect(d,n);vec3 l=(min(ciel(r),vec3(30.))*.5+verriere(r)*.55)*f+verriere(refract(d,n,.75))*.03;
        float a=vC*uAlpha*(1.-smoothstep(.8,1.,abs(vQ)));o=vec4(l*a,(.10+.3*f)*a);}`);
    pGoutte = BU.programme('sculptures gouttes', `${CAM}layout(location=0) in vec4 aC;layout(location=1) in vec4 aX;out vec2 vQ;flat out vec4 fX;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q*=1.15;vQ=q;fX=aX;float y=q.y>0.?q.y*aX.x:q.y;vP=aC.xyz+(uD*q.x+uH*y)*aC.w;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec2 vQ;in vec3 vP;flat in vec4 fX;out vec4 o;uniform vec3 uOeil,uD,uH;uniform float uNiveau;uniform samplerCube uFlou;${film}
      void main(){${PASNEG}float e=fX.x>1.2&&vQ.y>0.?pow(max(1.-vQ.y,0.),.55)*.95+.12:1.;vec2 q=vec2(vQ.x/max(e,.1),vQ.y);if(e<1.)q.y*=.6;float r2=dot(q,q),a=clamp((1.-r2)/max(fwidth(r2),1e-4)+.5,0.,1.);if(a<=0.)discard;
        vec3 v=cross(uD,uH),d=normalize(vP-uOeil),n=normalize(uD*q.x+uH*q.y+v*sqrt(max(1.-r2,.001)));float c=max(dot(-d,n),0.),f=.02+.98*pow(1.-c,5.);
        vec3 nt=n-d*dot(n,d),i=normalize(d-nt*1.7);                     /* une bille d'eau montre le monde à l'envers */
        /* claire au travers, cernée de sombre, la lumière rassemblée en croissant à l'opposé de l'éclat */
        float bas=pow(max(-q.y*.85+q.x*.35,0.),2.)*(1.-smoothstep(.55,.95,r2)),eclat=pow(max(1.-length(q-vec2(-.30,.36))*3.,0.),1.5);
        vec3 l=min(ciel(reflect(d,n)),vec3(30.))*f*.55+texture(uFlou,tourner(i)).rgb*.16*(1.-f)+vec3(1.,.62,.24)*bas*.65+vec3(1.,.93,.80)*eclat*2.2;
        float vo=.05+.45*r2*r2*r2+.5*eclat;o=vec4(l*a,vo*a)*fX.y;}`);
    /* ombre de contact et rides sur le bois : quadrilatère posé sur l'établi */
    pOmbre = BU.programme('sculptures ombre', `${CAM}uniform vec4 uC;uniform float uL;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;gl_Position=uVP*vec4(uC.x+q.x*uC.z,uC.y,uC.w+q.y*uL,1.);}`,
      `in vec2 vQ;out vec4 o;uniform vec4 uF;void main(){float r=length(vQ);if(uF.x>1.5){float s=vQ.y*.5+.5,k=vQ.x*(1.6-.5*s);float a=exp(-k*k*5.)*(1.-s)*(1.-s)*smoothstep(0.,.10,s)*uF.z*(.9+.1*sin(s*47.));o=vec4(vec3(.62,.36,.12)*a,a*.25);return;}if(uF.x>.5){float k=(r-uF.y)*26.;float a=exp(-k*k)*(1.-uF.y)*uF.z;o=vec4(vec3(1.,.72,.42)*a*.5,a*.15);return;}
        float a=max(0.,1.-r);a=a*a*(3.-2.*a)*uF.z;o=vec4(0.,0.,0.,a);}`);
    /* la bassine de cuivre et son eau savonneuse */
    pBain = BU.programme('sculptures bain', `${CAM}uniform vec4 uC;uniform float uK,uZ;out vec3 vP,vN;out float vH;
      void main(){int i=gl_VertexID;int s=i/6,k=i%6;float a0=float(s)/96.*6.2831853,a1=float(s+1)/96.*6.2831853;
        float a=(k==0||k==2||k==3)?a0:a1;float h=(k==0||k==1||k==4)?0.:1.;vec3 n=vec3(sin(a),0.,cos(a));
        float R=uC.z,y=uC.y,r=R;
        if(uK<.5){y=mix(uC.y-uC.w,uC.y,h);r=R*mix(.72,1.,sqrt(h));vP=vec3(uC.x,y,0.)+vec3(n.x*r,0.,n.z*r*.6);vN=n;}
        else if(uK<1.5){float f=h*3.14159;r=R+.32*cos(f);vP=vec3(uC.x+n.x*r,y+.32*sin(f),n.z*r*.6);vN=normalize(n*cos(f)+vec3(0.,sin(f),0.));}
        else{r=h*R;vP=vec3(uC.x+n.x*r,y-.05,n.z*r*.6);vN=vec3(0.,1.,0.);}
        vH=h;vec3 q=vP+vec3(0.,0.,uZ);gl_Position=uVP*vec4(q,1.);vP=q;}`,
      `in vec3 vP,vN;in float vH;out vec4 o;uniform vec3 uOeil;uniform float uK,uT,uTrempe,uZ;uniform vec4 uC;${film}${LUM}${BU.peau.BRUIT}
      void main(){vec3 n=normalize(vN),d=normalize(vP-uOeil);
        vec3 key=normalize(vec3(-.55,.55,.62));
        if(uK>1.5){float t=uT,rd=length(vec2(vP.x-uC.x,(vP.z-uZ)/.6))/uC.z;n=normalize(vec3(bruit(vP*.7+vec3(t,0.,0.))*.05+sin(rd*38.-t*9.)*.07*uTrempe,1.,bruit(vP*.7+vec3(0.,t,5.))*.05));
          float c=max(dot(-d,n),0.),f=.02+.98*pow(1.-c,4.);vec3 r=reflect(d,n);
          vec3 l=vec3(.012,.016,.014)+(ciel(r)*.16+verriere(r)*.06)*(f+.06);
          l+=reflectance(330.+300.*bruit(vP*.45+vec3(t*.25,0.,0.))+120.*bruit(vP*1.3),c)*vec3(.45,.40,.33)*smoothstep(.1,.6,bruit(vP*.6+3.)+.45);
          /* un collier de petites bulles contre le bord */
          vec2 g=vec2(vP.x,vP.z/.6)*3.2,i=floor(g),q=fract(g)-.5;float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5);q+=(vec2(h,fract(h*17.))-.5)*.4;float ray=.22+.25*h,e=length(q)/ray;
          float m=step(.80-.3*bruit(vP*.9),rd+h*.08)*step(e,1.);l+=m*(vec3(.30,.24,.16)*pow(e,4.)+vec3(.9,.8,.6)*pow(max(1.-length(q/ray-vec2(-.35,.35))*2.,0.),2.));
          o=vec4(l,1.);return;}
        n=normalize(n+.035*vec3(bruit(vP*2.2),bruit(vP*2.2+9.),0.));vec3 r=reflect(d,n);
        vec3 cu=vec3(.80,.34,.13);float cote=smoothstep(-.3,.95,dot(n,key));vec3 l=cu*(.012+(textureLod(uCiel,tourner(r),5.).rgb*.22+textureLod(uCiel,tourner(r),2.6).rgb*.14)*(.3+.7*cote));
        vec2 nh=normalize(n.xz+vec2(1e-4));l+=vec3(1.,.66,.36)*(pow(max(dot(nh,normalize(vec2(-.6,.8))),0.),90.)*.9+pow(max(dot(nh,normalize(vec2(.75,.66))),0.),260.)*.35+cote*cote*.035);
        if(uK<.5)l*=.30+.70*vH;else l=l*1.5+vec3(1.,.66,.30)*pow(max(dot(r,key),0.),40.)*1.4;
        o=vec4(l,1.);}`);
    pFin = BU.programme('sculptures finition', null, `in vec2 vUv;out vec4 o;uniform sampler2D uS,uB;uniform vec2 uP;uniform float uMode;
      void main(){if(uMode>0.5){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec3 c=texture(uS,vUv+(vec2(i&1,i>>1)*2.-1.)*uP).rgb;s+=min(max(c-(uMode>1.5?0.:1.6),0.),vec3(4.))*.25;}o=vec4(s,1.);return;}
        vec3 c=texture(uS,vUv).rgb+texture(uB,vUv).rgb*.18;vec2 q=vUv-.5;c*=1.-.35*dot(q,q);
        vec3 x=max(c-.62,0.);c=min(c,.62)+x/(1.+x/.38);
        c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));o=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.);}`);
  };

  R.ouvrir = (image) => {
    texFond = BU.images.texture(image); R.formeFond = image.naturalWidth / image.naturalHeight;
    /* bruit raccordable 256², trois octaves */
    const N = 256, h = BU.hasard(77), d = new Uint8Array(N * N * 4), grilles = [8, 16, 32].map((n) => Array.from({ length: n * n }, () => h()));
    for (let c = 0; c < 3; c++) {
      const gr = c ? [8, 16, 32].map((n) => Array.from({ length: n * n }, () => h())) : grilles;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0, amp = 0.62;
        for (const g of gr) { const n = Math.sqrt(g.length), fx = x / N * n, fy = y / N * n, i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), L = (a, b) => g[((b + n) % n) * n + ((a + n) % n)];
          v += amp * ((L(i, j) * (1 - sx) + L(i + 1, j) * sx) * (1 - sy) + (L(i, j + 1) * (1 - sx) + L(i + 1, j + 1) * sx) * sy - 0.5); amp *= 0.42; }
        d[(y * N + x) * 4 + c] = Math.max(0, Math.min(255, 128 + v * 255)); d[(y * N + x) * 4 + 3] = 255;
      }
    }
    texBruit = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texBruit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    ouvrirGouttes();
  };

  /* ---- maillages ---- */
  /* nappe : n sommets, indices ; P et N et M (3), X (2) entrelacés en 11 flottants */
  R.nappe = (n, indices) => {
    const d = new Float32Array(n * 11), vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 12], [3, 24], [2, 36]].forEach(([t, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, 44, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const S = { n, d, vao, vbo, indices, ni: indices.length, sale: true,
      jeter() { gl.deleteVertexArray(vao); gl.deleteBuffer(vbo); gl.deleteBuffer(ibo); },
      envoyer() { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); S.sale = false; },
      /* normales lissées depuis les positions */
      normales() {
        for (let i = 0; i < n; i++) { d[11 * i + 3] = 0; d[11 * i + 4] = 0; d[11 * i + 5] = 0; }
        for (let t = 0; t < indices.length; t += 3) {
          const a = 11 * indices[t], b = 11 * indices[t + 1], c = 11 * indices[t + 2];
          const ux = d[b] - d[a], uy = d[b + 1] - d[a + 1], uz = d[b + 2] - d[a + 2], vx = d[c] - d[a], vy = d[c + 1] - d[a + 1], vz = d[c + 2] - d[a + 2];
          const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
          for (const k of [a, b, c]) { const s = x * d[k + 3] + y * d[k + 4] + z * d[k + 5] < 0 ? -1 : 1; d[k + 3] += s * x; d[k + 4] += s * y; d[k + 5] += s * z; }
        }
      }
    };
    return S;
  };
  /* grille (nu+1)×(nv+1) */
  R.grille = (nu, nv) => {
    const id = new Uint16Array(nu * nv * 6); let k = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; id.set([a, b, c, b, e, c], k); k += 6; }
    return R.nappe((nu + 1) * (nv + 1), id);
  };
  /* tube rond le long d'une polyligne */
  R.tube = (pts, r, cote, ferme, o) => {
    const s = o ? o.s : [], id = o ? o.id : [], n = pts.length, base = s.length / 10, nx = (i) => pts[ferme ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; let P0 = [0.577, 0.577, -0.577];
    for (let i = 0; i < n; i++) {
      const a = nx(i - 1), b = nx(i + 1), t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t.forEach((v, k) => { t[k] = v / l; });
      let d = P0[0] * t[0] + P0[1] * t[1] + P0[2] * t[2], u = [P0[0] - t[0] * d, P0[1] - t[1] * d, P0[2] - t[2] * d]; const lu = Math.hypot(...u) || 1; u = u.map((v) => v / lu); P0 = u;
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], rr = typeof r === 'function' ? r(i / (n - 1)) : r;
      for (let j = 0; j < cote; j++) { const f = j / cote * 6.2831853, c = Math.cos(f), q = Math.sin(f), N = [u[0] * c + w[0] * q, u[1] * c + w[1] * q, u[2] * c + w[2] * q]; s.push(pts[i][0] + N[0] * rr, pts[i][1] + N[1] * rr, pts[i][2] + N[2] * rr, N[0], N[1], N[2], t[0], t[1], t[2], rr); }
    }
    for (let i = 0; i < (ferme ? n : n - 1); i++) for (let j = 0; j < cote; j++) { const a = base + i * cote + j, b = base + i * cote + (j + 1) % cote, c = base + ((i + 1) % n) * cote + j, d = base + ((i + 1) % n) * cote + (j + 1) % cote; id.push(a, c, b, b, c, d); }
    return { s, id };
  };
  /* perle de laiton (boule aux coins) */
  R.boule = (c, r, o) => {
    const s = o.s, id = o.id, base = s.length / 10, n = 12, cote = 16;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, sa = Math.sin(a), ca = Math.cos(a); for (let j = 0; j < cote; j++) { const f = j / cote * 6.2831853, x = sa * Math.cos(f), y = -ca, z = -sa * Math.sin(f); s.push(c[0] + x * r, c[1] + y * r, c[2] + z * r, x, y, z, 0, 0, 0, r); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < cote; j++) { const a = base + i * cote + j, b = base + i * cote + (j + 1) % cote, q = a + cote, d = b + cote; id.push(a, q, b, b, q, d); }
    return o;
  };
  R.laiton = () => {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer(); let n = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, i < 2 ? 3 : 4, gl.FLOAT, false, 40, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bindVertexArray(null);
    return { poser(m) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.s), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.id), gl.DYNAMIC_DRAW); gl.bindVertexArray(null); n = m.id.length; }, get n() { return n; }, vao };
  };
  /* arêtes liquides : liste de segments [ax,ay,az,bx,by,bz] */
  R.fils = () => {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(); let n = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    return { poser(a) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, a instanceof Float32Array ? a : new Float32Array(a), gl.DYNAMIC_DRAW); n = a.length / 6; }, get n() { return n; }, vao };
  };
  let vaoG, vboG; const dG = new Float32Array(8 * 400); let nG = 0;
  function ouvrirGouttes() { vaoG = gl.createVertexArray(); vboG = gl.createBuffer(); gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, vboG); gl.bufferData(gl.ARRAY_BUFFER, dG.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); }
  R.goutte = (x, y, z, r, etire, alpha) => { if (nG < 400) { dG.set([x, y, z, r, etire || 1, alpha === undefined ? 1 : alpha, 0, 0], nG * 8); nG++; } };

  /* ---- caméra : fixe, avec décentrement pour que l'établi reste à sa place quel que soit le format ---- */
  R.camera = (l, h) => {
    const as = l / h, t = Math.tan(0.25), tang = 0.13, dist = 46;
    const ct = Math.cos(tang), st = Math.sin(tang), f = [0, -st, -ct], d = [1, 0, 0], u = [0, ct, -st], cible = [0, 7, 0];
    const o = [0, cible[1] + st * dist, cible[2] + ct * dist];
    /* l'image peinte est recadrée en « couvrir », ancrée vers le bas */
    const F = R.formeFond || 1.6; let sx = 1, sy = 1, dx = 0, dy = 0; if (as > F) { sy = F / as; dy = (1 - sy) * 0.84; } else { sx = as / F; dx = (1 - sx) / 2; }
    /* le pied des sculptures (y = 0, z = 0) doit tomber à 0,80 de la hauteur de l'IMAGE */
    const bas = 1 - (0.805 - dy) / sy;              /* ordonnée écran depuis le bas, 0..1 */
    const v = [-o[0], -o[1], -o[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], y = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
    const dec = (bas * 2 - 1) - y / (z * t);
    const n = 1, far = 300, A = -(far + n) / (far - n), B = -2 * far * n / (far - n), dot = (a) => a[0] * o[0] + a[1] * o[1] + a[2] * o[2];
    const V = [[...d, -dot(d)], [...u, -dot(u)], [-f[0], -f[1], -f[2], dot(f)]], m = new Float32Array(16);
    for (let c = 0; c < 4; c++) { m[c * 4] = V[0][c] / (t * as); m[c * 4 + 1] = V[1][c] / t - dec * V[2][c]; m[c * 4 + 2] = V[2][c] * A + (c === 3 ? B : 0); m[c * 4 + 3] = -V[2][c]; }
    const C = { vp: m, o, f, d, h: u, t, as, dec, l, hauteur: h, fond: [sx, sy, dx, dy] };
    /* point du monde → écran (0..1, y vers le bas) ; rayon depuis l'écran */
    C.ecran = (p) => { const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], z2 = q[0] * f[0] + q[1] * f[1] + q[2] * f[2]; return [((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (z2 * t * as) + 1) / 2, (1 - ((q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) / (z2 * t) + dec)) / 2, z2]; };
    C.rayon = (x, y2) => { const a = (x * 2 - 1) * t * as, b = (1 - y2 * 2 - dec) * t, r = [f[0] + d[0] * a + u[0] * b, f[1] + d[1] * a + u[1] * b, f[2] + d[2] * a + u[2] * b], lr = Math.hypot(...r); return r.map((q) => q / lr); };
    return C;
  };
  /* ---- une image ---- */
  R.tailler = (l, h) => {
    if (scene && scene.l === l && scene.h === h) return; if (scene) { scene.jeter(); demi.jeter(); demib.jeter(); gl.deleteRenderbuffer(profondeur); }
    scene = BU.cible(l, h, BU.sait.hdr); demi = BU.cible(Math.max(1, l >> 2), Math.max(1, h >> 2), BU.sait.hdr); demib = BU.cible(Math.max(1, l >> 3), Math.max(1, h >> 3), BU.sait.hdr);
    profondeur = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, profondeur); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, l, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, profondeur); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  let C = null;
  const cam = (p) => { gl.uniformMatrix4fv(p.u('uVP'), false, C.vp); p.f('uPx', 2 * C.t / C.hauteur).f('uOeil', ...C.o).f('uD', ...C.d).f('uH', ...C.h); };
  R.debut = (camera, sombre) => {
    C = camera; nG = 0; scene.viser(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    pFond.utiliser().tex('uImg', 0, texFond).f('uC', ...C.fond).f('uSombre', sombre === undefined ? 1 : sombre); BU.plein();
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  R.reflet = (x, z, large, long, a) => { gl.disable(gl.DEPTH_TEST); pOmbre.utiliser(); cam(pOmbre); pOmbre.f('uC', x, 0.015, large, z + long).f('uL', long).f('uF', 2, 0, a, 0); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  R.ombre = (x, z, r, a) => { gl.disable(gl.DEPTH_TEST); pOmbre.utiliser(); cam(pOmbre); pOmbre.f('uC', x, 0.02, r, z).f('uL', r * 1.5).f('uF', 0, 0, a, 0); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  R.ride = (x, z, r, k, a) => { pOmbre.utiliser(); cam(pOmbre); pOmbre.f('uC', x, 0.03, r, z).f('uL', r * 0.62).f('uF', 1, k, a, 0); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  R.dessinerLaiton = (L, M, o) => {
    if (!L.n) return; o = o || {}; pTube.utiliser(); cam(pTube); BU.film.lier(pTube, 0, 0.5);
    gl.uniformMatrix4fv(pTube.u('uM'), false, M); pTube.f('uNiveau', o.niveau === undefined ? -1e3 : o.niveau).f('uAlpha', o.alpha === undefined ? 1 : o.alpha);
    gl.bindVertexArray(L.vao); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
    gl.drawElements(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE);
  };
  R.dessinerFilm = (S, M, o) => {
    if (S.sale) S.envoyer(); pFilm.utiliser(); cam(pFilm); BU.film.lier(pFilm, 0, 0); gl.uniformMatrix4fv(pFilm.u('uM'), false, M);
    pFilm.tex('uBruit', 2, texBruit).tex('uChamp', 3, o.champ || texBruit).i('uMode', o.champ ? 1 : 0);
    pFilm.f('uNiveau', o.niveau === undefined ? -1e3 : o.niveau).f('uAlpha', o.alpha === undefined ? 1 : o.alpha).f('uAge', o.age === undefined ? 20 : o.age).f('uT', o.t || 0).f('uRide', o.ride === undefined ? 0.12 : o.ride).f('uGraine', o.graine || 0).f('uBas', o.bas || -4).f('uHaut', o.haut || 4).f('uDoux', o.doux === undefined ? 0.5 : o.doux).f('uLampe', o.lampe === undefined ? 0.5 : o.lampe).f('uNet', o.net === undefined ? 0.6 : o.net).f('uEp', ...(o.ep || [30, 600, 0.55]));
    pFilm.f('uTrou', ...(o.trou || [0, 0, 0, 0])).f('uCadre', ...(o.cadre || [1, 1, 0, 0]));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
    gl.bindVertexArray(S.vao); gl.drawElements(gl.TRIANGLES, S.ni, gl.UNSIGNED_SHORT, 0);
  };
  R.dessinerFils = (F, M, o) => {
    if (!F.n) return; o = o || {}; pEau.utiliser(); cam(pEau); BU.film.lier(pEau, 0, 0); gl.uniformMatrix4fv(pEau.u('uM'), false, M);
    pEau.f('uLarge', o.large || 0.06).f('uNiveau', o.niveau === undefined ? -1e3 : o.niveau).f('uAlpha', o.alpha === undefined ? 1 : o.alpha);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(F.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, F.n);
  };
  R.gouttes = (niveau) => {
    if (!nG) return; gl.bindBuffer(gl.ARRAY_BUFFER, vboG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dG, 0, nG * 8);
    pGoutte.utiliser(); cam(pGoutte); BU.film.lier(pGoutte, 0, 0); pGoutte.tex('uFlou', 2, BU.film.fond, gl.TEXTURE_CUBE_MAP); pGoutte.f('uNiveau', niveau === undefined ? -1e3 : niveau);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(vaoG); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nG); nG = 0;
  };
  R.bain = (x, z, y, rayon, haut, t, trempe, partie) => {
    pBain.utiliser(); cam(pBain); BU.film.lier(pBain, 0, 0); pBain.f('uZ', z).f('uC', x, y, rayon, haut).f('uT', t).f('uTrempe', trempe); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.bindVertexArray(BU.vide);
    for (const k of partie) { pBain.f('uK', k); gl.drawArrays(gl.TRIANGLES, 0, 576); }
  };
  R.fin = () => {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    demi.viser(); pFin.utiliser().tex('uS', 0, scene.t).tex('uB', 1, texBruit).f('uMode', 1).f('uP', 1 / scene.l, 1 / scene.h); BU.plein();
    demib.viser(); pFin.tex('uS', 0, demi.t).f('uMode', 2).f('uP', 1.5 / demi.l, 1.5 / demi.h); BU.plein();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, BU.canevas.width, BU.canevas.height); pFin.tex('uS', 0, scene.t).tex('uB', 1, demib.t).f('uMode', 0); BU.plein();
  };
})(typeof window !== 'undefined' ? window : globalThis);
