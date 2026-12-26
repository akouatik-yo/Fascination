/* La peau du ciel · le dessin de la ville de savon (et, avec les mêmes cellules, du vitrail).
   Trois passes par image : les films (chaque pixel de la plaque une seule fois), les parois, les gouttes des carrefours.
   Le fond (jardin clair et bord de laiton) est peint une fois par taille d'écran. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};

  const COMMUN = `uniform vec4 uCam;uniform vec2 uEcran;uniform sampler2D uFond;uniform float uTemps;
vec4 place(vec2 m){return vec4(m*uCam.xy+uCam.zw,0.,1.);}
float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+vec2(1,1)),f.x),f.y);}
`;
  /* ---- films ---- */
  const VS_C = COMMUN + `layout(location=0)in vec2 aPos;layout(location=1)in vec4 aRel;layout(location=2)in vec4 aInfo;layout(location=3)in vec3 aCoul;
out vec2 vM;out vec4 vRel;flat out vec4 vInfo;flat out vec3 vCoul;
void main(){vM=aPos;vRel=aRel;vInfo=aInfo;vCoul=aCoul;gl_Position=place(aPos);}`;
  const FS_C = () => COMMUN + BU.film.GLSL + `
uniform float uMode;uniform vec2 uDemi;
in vec2 vM;in vec4 vRel;flat in vec4 vInfo;flat in vec3 vCoul;out vec4 o;
/* vRel : position rapportée au rayon de la cellule, bord (0 centre, 1 paroi) ; vInfo : graine, rayon cm, se ferme, richesse du film */
float entre(float a,float b,float x,float f){return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));}
void main(){
  vec2 q=vRel.xy;float t=vRel.z,R=vInfo.y,g=vInfo.x;
  vec2 uv=gl_FragCoord.xy/uEcran;
  float t2=t*t,t6=t2*t2*t2,rho=length(q);
  vec2 dir=q/max(rho,1e-4);
  if(uMode<.5){
    vec2 dec=-dir*(t6*.35+t2*.08)*min(R,5.)*uCam.xy*.5*.3;
    vec3 c=texture(uFond,uv+dec).rgb;
    /* le film : de larges bandes souples, à peu près horizontales, saturées par endroits ; chaque bulle a son épaisseur */
    float grande=smoothstep(1.7,2.5,R);
    float houle=bruit(vec2(vM.x*.16+g*13.,vM.y*.22+uTemps*.02))-.5;
    float houle2=bruit(vec2(vM.x*.34+g*29.,vM.y*.40-uTemps*.015))-.5;
    float tour=bruit(vec2(vM.x*.23+g*17.+houle*2.2,vM.y*.5+houle2*2.8-uTemps*.012))-.5;
    float e=250.+g*190.-q.y*mix(80.,150.,grande)+houle*200.+houle2*90.+tour*230.;
    vec3 r=reflectance(e,.93)/.085;
    r=max(vec3(0.),mix(vec3(dot(r,vec3(.3,.5,.2))),r,1.12));
    float endroit=smoothstep(.34,.78,bruit(vec2(vM.x*.055+g*31.,vM.y*.30+houle*.6)));
    float a=vInfo.w*(.16+.84*endroit)*mix(.45,.72,grande);
    c=c*(1.-min(a,1.)*.22)+r*a*.62;
    /* le film vu au ras, tout autour : à peine */
    c+=vec3(.80,.90,1.)*smoothstep(.55,1.15,rho)*.045;
    float px=1./(R*uCam.x*uEcran.x*.5);
    /* grandes places : la fenêtre, nette et courbe, dans un coin, jamais tout à fait la même ; son renversement, faible, en face */
    float ang=atan(q.y,q.x),h1=fract(g*3.7),h2=fract(g*11.3);
    float r0=.60+.10*h1,ep=.085+.06*h2,a0=2.02+.30*h2,a1=a0+.34+.34*h1;
    float v=entre(r0,r0+ep,rho,px*1.3)*smoothstep(a0-.10,a0+.08,ang)*(1.-smoothstep(a1-.22,a1+.10,ang));
    v*=1.-.75*entre(a0+.17,a0+.215,ang,px/.66);
    float v2=entre(.70,.735,rho,px*2.)*entre(-1.02,-.70,ang,.10);
    c=mix(c,vec3(1.,.97,.90),grande*(v*(.62+.38*smoothstep(a0,a1,ang))*(.75+.25*h2)+v2*.34));
    /* petites : un point clair, chacune à sa façon */
    float k1=fract(g*17.1),k2=fract(g*29.7);
    vec2 dp=q-vec2(-.34-.12*k1,.34+.12*k2);
    dp=vec2(dp.x*.7+dp.y*.7,(dp.y*.7-dp.x*.7)*1.8);
    float pt=1.-smoothstep(.03,.14+.07*k2,length(dp));
    c=mix(c,vec3(1.,.98,.93),pt*(.30+.60*k1)*(1.-grande)*step(.18,k2));
    if(vInfo.z>.5)c=mix(c,vec3(1.,.83,.42),.18+.35*t6);
    o=vec4(c,1.);
  }else{
    /* verre soufflé : teinte profonde, épaisseur inégale, le soleil au travers */
    float a1=g*6.283;vec2 w=mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*vM;
    vec2 tor=vec2(bruit(w*.45+g*9.),bruit(w*.45+21.));
    float n1=bruit(w*vec2(.5,1.9)+tor*2.6),n2=bruit(w*vec2(1.1,3.6)+tor*3.4),n3=bruit(w*.55+g*7.);
    vec3 d=texture(uFond,uv+vec2(n1-.5,n2-.5)*.045,1.5).rgb;
    vec2 ds=vM-vec2(-uDemi.x*.66,uDemi.y*.52);
    float r2=dot(ds,ds)/(uDemi.x*uDemi.x);
    float coeur=exp(-r2/.055),halo=exp(-r2/.55);
    float ep=max(.35,.55+1.25*n3+.55*(n1-.5)+.25*(n2-.5)+.45*t6+q.y*(g-.5)*.7);
    vec3 passe=pow(max(vCoul,vec3(.006)),vec3(ep));
    float blanc=smoothstep(.6,.85,min(vCoul.r,min(vCoul.g,vCoul.b)));
    float lum=(.66+.52*halo+.70*coeur)*(.72+.56*dot(d,vec3(.3,.55,.15)));
    vec3 c=passe*lum*mix(vec3(.93,.95,1.04),vec3(1.22,1.02,.74),halo);
    c*=mix(1.,.80+.34*n2,blanc);
    c+=mix(vec3(1.),passe,.55)*pow(max(0.,1.-abs(n2-.5)*2.),8.)*.09*(.4+halo);
    c+=vec3(1.,.95,.82)*pow(max(0.,bruit(vM*5.+g*3.)-.85)*6.,2.)*.25*(.3+halo);
    c+=vec3(1.,.78,.40)*(coeur*coeur*.55+halo*halo*.07);
    c+=vec3(1.,.93,.80)*.13*smoothstep(.45,.75,t)*max(0.,dot(dir,vec2(-.6,.8)))*n1*(.3+halo);
    o=vec4(c/(1.+max(c-vec3(.78),0.)*.75),1.);
  }
}`;
  /* ---- parois ---- */
  const VS_P = COMMUN + `layout(location=0)in vec2 aPos;layout(location=1)in vec4 aInfo;layout(location=2)in vec2 aNorm;
out float vS;out float vEncre;out vec2 vM;out vec2 vN;flat out float vLarg;
void main(){vS=aInfo.x;vEncre=aInfo.y;vLarg=aInfo.z;vM=aPos;vN=aNorm;gl_Position=place(aPos);}`;
  /* à la ville, un filet d'EAU : transparent, il ne fait que dévier le fond ; un trait sombre d'un côté, un éclat rompu de l'autre */
  const FS_P = () => COMMUN + `
uniform float uMode;in float vS;in float vEncre;in vec2 vM;in vec2 vN;flat in float vLarg;out vec4 o;
void main(){
  float s=abs(vS),aa=clamp(1.1/vLarg,.1,.7);
  float a=1.-smoothstep(1.-aa,1.,s);
  float face=dot(vN,vec2(-.6,.8)),u=vS*sign(face+1e-5),k=abs(face);
  vec3 c;
  if(uMode<.5){
    vec2 uv=gl_FragCoord.xy/uEcran;
    c=texture(uFond,uv-vN*vS*vLarg*2.6/uEcran).rgb*1.35+vec3(.14,.17,.19);
    float sombre=smoothstep(-.02,.55,-u);
    c*=1.-.80*sombre;
    float rompu=smoothstep(.24,.54,bruit(vM*.85+3.));
    float eclat=smoothstep(.05,.42,u)*(1.-smoothstep(.72,1.,u));
    c=mix(c,vec3(.97,.99,1.),eclat*(.40+.60*rompu*(.55+.45*k)));
    a*=.94;
    if(vEncre>.01){
      float e=clamp(vEncre*1.4,0.,1.)*(.85+.15*bruit(vM*5.));
      c=mix(c,vec3(.025,.05,.19),e*.80*(1.-eclat*rompu*.55));
    }
  }else{
    /* plomb : sombre, mince, arrondi, un filet de lumière */
    float h=sqrt(max(0.,1.-s*s));
    c=vec3(.040,.034,.032)+vec3(.085,.072,.062)*h*h*(.4+.9*bruit(vM*3.2));
    c+=vec3(.85,.62,.32)*pow(max(0.,1.-abs(u-.55)*3.),2.)*k*.34;
  }
  o=vec4(c*a,a);
}`;
  /* ---- carrefours : un petit triangle d'eau aux côtés creux, un seul point de lumière ---- */
  const VS_J = COMMUN + `layout(location=0)in vec2 aPos;layout(location=1)in vec4 aInfo;layout(location=2)in vec3 aNorm;
out vec2 vRel;out float vE;out vec2 vN;flat out float vEncre;flat out float vPx;
void main(){vRel=aInfo.xy;vE=aInfo.z;vEncre=aInfo.w;vN=aNorm.xy;vPx=aNorm.z;gl_Position=place(aPos);}`;
  const FS_J = () => COMMUN + `
in vec2 vRel;in float vE;in vec2 vN;flat in float vEncre;flat in float vPx;out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uEcran,L=vec2(-.6,.8);
  float face=dot(vN/max(length(vN),1e-4),L);
  vec3 c=texture(uFond,uv-vRel*vPx*1.5/uEcran).rgb*1.35+vec3(.13,.16,.18);
  float bord=smoothstep(.38,.98,vE);
  c*=1.-.78*bord*smoothstep(-.45,.65,-face);
  c=mix(c,vec3(.95,.98,1.),smoothstep(.45,.72,vE)*(1.-smoothstep(.80,1.,vE))*smoothstep(.35,.95,face)*.75);
  float e=clamp(vEncre,0.,1.);
  c=mix(c,vec3(.02,.04,.17),e*.90);
  float r=max(.11,1.15/vPx);
  c=mix(c,vec3(1.),1.-smoothstep(r*.55,r*1.35,length(vRel-L*.17)));
  float a=(1.-smoothstep(1.-clamp(1.4/vPx,.05,.35),1.,vE))*.97;
  o=vec4(c*a,a);
}`;
  /* ---- gouttes aux carrefours, gouttelettes ---- */
  const VS_G = COMMUN + `layout(location=0)in vec2 aPos;layout(location=1)in vec4 aInfo;
out vec2 vU;out float vEncre;flat out float vGenre;flat out float vPx;
void main(){vU=aInfo.xy;vEncre=aInfo.z;vGenre=aInfo.w;vPx=0.;gl_Position=place(aPos);}`;
  const FS_G = () => COMMUN + `uniform float uMode;in vec2 vU;in float vEncre;flat in float vGenre;out vec4 o;
void main(){
  float d=length(vU);float a=1.-smoothstep(.80,1.,d);
  vec3 n=vec3(vU,sqrt(max(0.,1.-d*d)));
  float spec=pow(max(0.,dot(n,normalize(vec3(-.55,.66,.52)))),24.);
  vec3 c;
  if(vGenre>.5){ /* gouttelette qui file */
    c=vec3(1.,.97,.9)*(.6+spec);a*=vEncre;
  }else if(uMode<.5){
    c=mix(vec3(.16,.13,.22),vec3(.42,.34,.34),smoothstep(.3,.95,d));
    c+=vec3(1.,.74,.36)*pow(max(0.,dot(n.xy,vec2(.55,-.75))),2.)*.85;
    c=mix(c,vec3(.27,.14,.72),clamp(vEncre,0.,1.));
    c+=vec3(1.,.72,.38)*smoothstep(.62,.92,d)*.45*(1.-clamp(vEncre,0.,1.));
    c+=vec3(1.)*spec*1.2;
    a*=.95;
  }else{
    c=vec3(.05,.043,.038)+vec3(.16,.13,.10)*n.z*n.z*.6+vec3(1.,.82,.5)*spec*.45;
  }
  o=vec4(min(c,1.)*a,a);
}`;

  const tampon = (n) => ({ f: new Float32Array(n), n: 0 });
  const grandir = (T, besoin) => { if (T.n + besoin <= T.f.length) return; const f = new Float32Array(Math.max(T.f.length * 2, T.n + besoin)); f.set(T.f.subarray(0, T.n)); T.f = f; };

  function Rendu() {
    const gl = BU.gl;
    const pC = BU.programme('mousse films', VS_C, FS_C()), pP = BU.programme('mousse parois', VS_P, FS_P()), pG = BU.programme('mousse gouttes', VS_G, FS_G());
    const pJ = BU.programme('mousse carrefours', VS_J, FS_J());
    const pF = BU.programme('mousse fond', null, 'in vec2 vUv;out vec4 o;uniform sampler2D uFond;void main(){o=texture(uFond,vUv);}');
    const objet = (tailles) => {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(), pas = tailles.reduce((a, b) => a + b, 0) * 4;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      let dec = 0; tailles.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, pas, dec); dec += t * 4; });
      gl.bindVertexArray(null);
      return { vao, vbo, pas: pas / 4, T: tampon(1 << 16) };
    };
    const oC = objet([2, 4, 4, 3]), oP = objet([2, 4, 2]), oG = objet([2, 4]), oJ = objet([2, 4, 3]);
    const texFond = gl.createTexture(), texSombre = gl.createTexture(), toile = document.createElement('canvas'), nuit = document.createElement('canvas');
    this.expo = 1.15;             // exposition du jardin derrière la ville (le vitrail, lui, garde le plein jour)
    let enMode = 0;
    const V = this.vue = { l: 1, h: 1, ech: 10, cx: 0, cy: 0, zoom: 1, px: 0, py: 0 };
    this.encreDe = null;          // fonction (paroi, i) -> quantité d'encre
    this.encreSommet = null;
    this.couleurDe = null;        // vitrail : identité -> [r,v,b]
    this.gouttes = []; this.fils = [];

    /* cadrage : la plaque prend presque tout l'écran, une colonne reste libre à droite pour les outils */
    this.cadrer = (l, h, m, colonne, gauche) => {
      gauche = gauche || 0;
      V.l = l; V.h = h;
      V.ech = Math.min((l - colonne - gauche - 8) / (2 * m.a + 2.6), (h - 4) / (2 * m.b + 2.6));
      V.px = gauche + (l - colonne - gauche) / 2 + 2; V.py = h / 2;
    };
    this.versMonde = (x, y) => ({ x: (x - V.px) / (V.ech * V.zoom) + V.cx, y: -(y - V.py) / (V.ech * V.zoom) + V.cy });
    this.versEcran = (x, y) => ({ x: (x - V.cx) * V.ech * V.zoom + V.px, y: -(y - V.cy) * V.ech * V.zoom + V.py });

    /* deux fonds peints une fois : le jour clair derrière le vitrail ; derrière la ville, le jardin qu'on devine,
       assombri et franc (l'arbre, l'étang, les fleurs). Et dans les deux cas un simple bord de laiton. */
    this.peindreFond = (images, m, ratio) => {
      const L = Math.round(V.l * ratio), H = Math.round(V.h * ratio), s = V.ech * V.zoom * ratio;
      const contour = (c, marge) => {
        const rayon = (t) => Math.pow(Math.pow(Math.abs(Math.cos(t)) / (m.a + marge), 24) + Math.pow(Math.abs(Math.sin(t)) / (m.b + marge), 24), -1 / 24);
        for (let i = 0; i <= 720; i++) { const t = i / 720 * Math.PI * 2, r = rayon(t), x = (Math.cos(t) * r - V.cx) * s + V.px * ratio, y = -(Math.sin(t) * r - V.cy) * s + V.py * ratio; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.closePath();
      };
      const chemin = (c, marge) => { c.beginPath(); contour(c, marge); };
      const cadre = (c) => {
        const or = c.createLinearGradient(0, 0, L * 0.35, H);
        [[0, '#fbe6a8'], [0.12, '#c79a4a'], [0.35, '#8d662c'], [0.55, '#e0bb6c'], [0.72, '#9a712f'], [1, '#6e4c20']].forEach(([p, k]) => or.addColorStop(p, k));
        c.save(); c.shadowColor = 'rgba(30,18,4,.55)'; c.shadowBlur = 1.2 * s; c.shadowOffsetY = 0.45 * s;
        c.lineWidth = 1.05 * s; chemin(c, 0.52); c.strokeStyle = or; c.stroke(); c.restore();
        for (const [marge, large, ton] of [[0.86, 0.16, 'rgba(255,240,190,.75)'], [0.30, 0.12, 'rgba(80,52,18,.55)'], [0.04, 0.13, 'rgba(52,32,12,.85)'], [1.04, 0.08, 'rgba(70,45,14,.8)']]) { chemin(c, marge); c.lineWidth = large * s; c.strokeStyle = ton; c.stroke(); }
        for (const [x, y] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
          const X = (x * (m.a + 0.55) - V.cx) * s + V.px * ratio, Y = -(y * (m.b + 0.55) - V.cy) * s + V.py * ratio, r = 0.36 * s;
          const g = c.createRadialGradient(X - r * 0.35, Y - r * 0.4, 0, X, Y, r);
          g.addColorStop(0, '#fff3c8'); g.addColorStop(0.45, '#c79a4a'); g.addColorStop(1, '#5c3f18');
          c.fillStyle = g; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill();
        }
      };
      const verser = (tex, source) => {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      };
      /* le jour (vitrail) */
      toile.width = L; toile.height = H;
      const c = toile.getContext('2d'), jour = images.fond;
      const k = Math.max(L / jour.width, H / jour.height) * 1.08;
      c.drawImage(jour, (L - jour.width * k) / 2, (H - jour.height * k) / 2, jour.width * k, jour.height * k);
      cadre(c); verser(texFond, toile);
      /* le jardin (ville) : la partie qui a l'étang, les fleurs et l'arbre, à peine resserrée */
      nuit.width = L; nuit.height = H;
      const d = nuit.getContext('2d'), im = images.jardin, e = this.expo;
      const sx = 0, sl = im.width, bord = Math.round(H * 0.02);
      d.filter = 'blur(' + (H * 0.0055).toFixed(1) + 'px) brightness(' + e + ') contrast(1.05) saturate(1.1)';
      d.drawImage(im, sx, 0, sl, im.height, -bord, -bord, L + 2 * bord, H + 2 * bord);
      d.filter = 'none';
      cadre(d); verser(texSombre, nuit);
      this.ratio = ratio;
    };

    /* ligne lissée (Catmull-Rom) d'une paroi */
    const lisse = new Float32Array(1024);
    const adoucir = (p) => {
      const q = p.q, n = p.n, d = p.long > 4 ? 3 : 2; let k = 0;
      for (let i = 0; i < n - 1; i++) {
        const i0 = i > 0 ? i - 1 : 0, i3 = i < n - 2 ? i + 2 : n - 1;
        const x0 = q[2 * i0], y0 = q[2 * i0 + 1], x1 = q[2 * i], y1 = q[2 * i + 1], x2 = q[2 * i + 2], y2 = q[2 * i + 3], x3 = q[2 * i3], y3 = q[2 * i3 + 1];
        const mx1 = i > 0 ? (x2 - x0) / 2 : x2 - x1, my1 = i > 0 ? (y2 - y0) / 2 : y2 - y1, mx2 = i < n - 2 ? (x3 - x1) / 2 : x2 - x1, my2 = i < n - 2 ? (y3 - y1) / 2 : y2 - y1;
        for (let j = 0; j < d; j++) {
          const t = j / d, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, e = t3 - t2;
          lisse[k++] = a * x1 + b * mx1 + c * x2 + e * mx2; lisse[k++] = a * y1 + b * my1 + c * y2 + e * my2;
        }
      }
      lisse[k++] = q[2 * n - 2]; lisse[k++] = q[2 * n - 1];
      return k / 2;
    };

    const RICHES = [0.09, 0.52, 1.15, 0.22, 0.75, 0.34, 1.0, 0.05, 0.46, 0.18, 0.62];
    const films = (m, mode) => {
      const T = oC.T; T.n = 0;
      for (const C of m.C) {
        if (!C) continue;
        const o = m.centre(C.id), R = Math.sqrt(Math.max(C.aire, 0.1) / Math.PI), g = ((C.id * 0.61803398875) % 1 + 1) % 1;
        const col = mode && this.couleurDe ? this.couleurDe(C.id) : [1, 1, 1];
        /* les grandes places : certaines presque nues, une ou deux somptueuses */
        const riche = R > 1.9 ? RICHES[C.id % RICHES.length] : 0.06 + 0.50 * ((g * 7.77) % 1) ** 2;
        const mettre = (x, y, t) => {
          const f = T.f; let n = T.n;
          f[n++] = x; f[n++] = y; f[n++] = (x - o.x) / R; f[n++] = (y - o.y) / R; f[n++] = t; f[n++] = 0;
          f[n++] = g; f[n++] = R; f[n++] = C.mort ? 1 : 0; f[n++] = riche; f[n++] = col[0]; f[n++] = col[1]; f[n++] = col[2]; T.n = n;
        };
        for (const e of C.par) {
          const p = m.P[e], n = adoucir(p);
          grandir(T, n * 3 * 13);
          const sens = p.g === C.id;
          for (let i = 0; i < n - 1; i++) {
            const a = sens ? i : i + 1, b = sens ? i + 1 : i;
            mettre(o.x, o.y, 0); mettre(lisse[2 * a], lisse[2 * a + 1], 1); mettre(lisse[2 * b], lisse[2 * b + 1], 1);
          }
        }
      }
      if (mode && m.ruelle) {
        const N = 80; grandir(T, N * 12 * 13);
        const v = (y, u) => {
          const x0 = m.rive(y, 2), x1 = m.rive(y, 4), f = T.f; let n = T.n;
          f[n++] = x0 + (x1 - x0) * u; f[n++] = y; f[n++] = u * 2 - 1; f[n++] = 0; f[n++] = Math.abs(u * 2 - 1); f[n++] = 0;
          f[n++] = 0.37; f[n++] = 1.4; f[n++] = 0; f[n++] = 0; f[n++] = 0.42; f[n++] = 0.74; f[n++] = 0.72; T.n = n;
        };
        for (let i = 0; i < N; i++) {
          const y0 = -m.b + 2 * m.b * i / N, y1 = -m.b + 2 * m.b * (i + 1) / N;
          for (const [u0, u1] of [[0, 0.5], [0.5, 1]]) { v(y0, u0); v(y0, u1); v(y1, u1); v(y0, u0); v(y1, u1); v(y1, u0); }
        }
      }
      return T.n / oC.pas;
    };
    const parois = (m, mode) => {
      const T = oP.T; T.n = 0;
      const s = V.ech * V.zoom * V.ratio;
      const base = Math.max((mode ? 0.175 : 0.088) * s, mode ? 2.4 : 1.55) / s;
      for (let e = 0; e < m.P.length; e++) {
        const p = m.P[e]; if (!p || p.rive === 1) continue;
        const n = adoucir(p), rive = p.rive > 1;
        grandir(T, (n + 3) * 2 * 8);
        const f = T.f;
        let total = 0; const cum = [0];
        for (let i = 1; i < n; i++) { total += Math.hypot(lisse[2 * i] - lisse[2 * i - 2], lisse[2 * i + 1] - lisse[2 * i - 1]); cum.push(total); }
        const fa = !m.S[p.a].bord || m.S[p.a].bord > 1, fb = !m.S[p.b].bord || m.S[p.b].bord > 1;
        let debut = true;
        for (let i = 0; i < n; i++) {
          const x = lisse[2 * i], y = lisse[2 * i + 1];
          const i0 = i > 0 ? i - 1 : i, i1 = i < n - 1 ? i + 1 : i;
          let nx = -(lisse[2 * i1 + 1] - lisse[2 * i0 + 1]), ny = lisse[2 * i1] - lisse[2 * i0];
          const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
          const da = fa ? cum[i] : 9, db = fb ? total - cum[i] : 9, d = Math.min(da, db);
          const encre = this.encreDe && !mode ? this.encreDe(p, total ? cum[i] / total : 0, m) : 0;
          /* à la ville l'évasement est fait par le triangle du carrefour ; le plomb, lui, s'empâte un peu */
          let w = base * (rive ? 1.3 : 1) * (mode ? 1 + 0.3 * Math.exp(-d / 0.24) : p.long > 4 ? 1.2 : 1);
          if (p.long < 0.6) w *= 0.9;
          const wp = w * s;
          const pousser = (c) => { let k = T.n; f[k++] = x + nx * w * c; f[k++] = y + ny * w * c; f[k++] = c; f[k++] = encre; f[k++] = wp; f[k++] = 0; f[k++] = nx; f[k++] = ny; T.n = k; };
          if (debut && T.n) { f.copyWithin(T.n, T.n - 8, T.n); T.n += 8; pousser(1); }
          debut = false;
          pousser(1); pousser(-1);
        }
      }
      /* parois rompues qui se rétractent en perles */
      for (const fil of this.fils) {
        const l = fil.ligne, n = l.length / 2, k = fil.age / 0.22;
        const de = Math.floor(k * (n - 1) / 2), a = n - 1 - de;
        for (const [i0, i1] of [[0, de + 1], [a - 1, n - 1]]) {
          if (k >= 1 || i1 <= i0) continue;
          grandir(T, 80);
          const x0 = l[2 * Math.max(0, i0)], y0 = l[2 * Math.max(0, i0) + 1], x1 = l[2 * Math.min(n - 1, i1)], y1 = l[2 * Math.min(n - 1, i1) + 1];
          const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, w = base * (1 - k * 0.6), f = T.f;
          const v = [[x0, y0, 1], [x0, y0, -1], [x1, y1, 1], [x1, y1, -1]];
          const un = ([x, y, c]) => { let j = T.n; f[j++] = x + nx * w * c; f[j++] = y + ny * w * c; f[j++] = c; f[j++] = 0; f[j++] = w * s; f[j++] = 0; f[j++] = nx; f[j++] = ny; T.n = j; };
          if (T.n) { f.copyWithin(T.n, T.n - 8, T.n); T.n += 8; un(v[0]); }
          v.forEach(un);
        }
      }
      return T.n / oP.pas;
    };
    const bras = [];
    const carrefours = (m) => {
      const T = oJ.T; T.n = 0;
      const s = V.ech * V.zoom * V.ratio, hw = Math.max(0.088 * s, 1.55) / s;
      for (let i = 0; i < m.S.length; i++) {
        const S = m.S[i]; if (!S || S.bord === 1 || S.fixe) continue;
        let aire = 0, n = 0, court = 1e9;
        for (const e of S.par) { const p = m.P[e]; court = Math.min(court, p.long); for (const c of [p.g, p.d]) if (c >= 0) { aire += Math.max(0.3, m.C[c].aire); n++; } }
        /* la taille suit les bulles voisines */
        const r = Math.max(hw * 2.6, Math.min(0.95, 0.19 * Math.sqrt(aire / n), court * 0.48));
        bras.length = 0;
        for (const e of S.par) {
          const p = m.P[e], q = p.q, sens = p.a === i;
          let x = S.x, y = S.y, reste = r;
          for (let k = 1; k < p.n; k++) {
            const j = sens ? k : p.n - 1 - k, dx = q[2 * j] - x, dy = q[2 * j + 1] - y, d = Math.hypot(dx, dy);
            if (d >= reste) { x += dx * reste / d; y += dy * reste / d; break; }
            reste -= d; x = q[2 * j]; y = q[2 * j + 1];
          }
          const d = Math.hypot(x - S.x, y - S.y) || 1e-6, w = hw * (p.rive ? 1.3 : p.long > 4 ? 1.2 : 1) * 0.92;
          bras.push({ x, y, ux: (x - S.x) / d, uy: (y - S.y) / d, w, ang: Math.atan2(y - S.y, x - S.x) });
        }
        bras.sort((u, v) => u.ang - v.ang);
        const encre = this.encreSommet ? Math.min(1, this.encreSommet(S)) : 0, px = r * s;
        grandir(T, bras.length * 8 * 3 * 9);
        const f = T.f;
        const mettre = (x, y, e) => {
          let k = T.n; const rx = (x - S.x) / r, ry = (y - S.y) / r;
          f[k++] = x; f[k++] = y; f[k++] = rx; f[k++] = ry; f[k++] = e; f[k++] = encre; f[k++] = rx; f[k++] = ry; f[k++] = px; T.n = k;
        };
        for (let a = 0; a < bras.length; a++) {
          const A = bras[a], B = bras[(a + 1) % bras.length];
          const ax = A.x - A.uy * A.w, ay = A.y + A.ux * A.w, bx = B.x + B.uy * B.w, by = B.y - B.ux * B.w;
          /* le bout du bras, raccordé à la paroi */
          mettre(S.x, S.y, 0); mettre(A.x + A.uy * A.w, A.y - A.ux * A.w, 0.9); mettre(A.x, A.y, 0.35);
          mettre(S.x, S.y, 0); mettre(A.x, A.y, 0.35); mettre(ax, ay, 0.9);
          /* le côté creux, en courbe, jusqu'au bras suivant */
          let mx = A.ux + B.ux, my = A.uy + B.uy; const l = Math.hypot(mx, my);
          const cx = S.x + (l > 0.05 ? mx / l * A.w * 1.7 : -A.uy * A.w), cy = S.y + (l > 0.05 ? my / l * A.w * 1.7 : A.ux * A.w);
          let x0 = ax, y0 = ay;
          for (let k = 1; k <= 6; k++) {
            const t = k / 6, u = 1 - t, x = u * u * ax + 2 * u * t * cx + t * t * bx, y = u * u * ay + 2 * u * t * cy + t * t * by;
            mettre(S.x, S.y, 0); mettre(x0, y0, 1); mettre(x, y, 1); x0 = x; y0 = y;
          }
        }
      }
      return T.n / oJ.pas;
    };
    const gouttes = (m, mode) => {
      const T = oG.T; T.n = 0;
      const s = V.ech * V.zoom * V.ratio;
      const quad = (x, y, r, encre, genre) => {
        grandir(T, 36); const f = T.f;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { let k = T.n; f[k++] = x + u * r; f[k++] = y + v * r; f[k++] = u; f[k++] = v; f[k++] = encre; f[k++] = genre; T.n = k; }
      };
      const rb = Math.max(0.215 * s, 2.8) / s;
      if (mode) for (let i = 0; i < m.S.length; i++) {
        const S = m.S[i]; if (!S || S.bord === 1) continue;
        let long = 0; for (const e of S.par) long = Math.max(long, m.P[e].long);
        const encre = this.encreSommet && !mode ? this.encreSommet(S) : 0;
        quad(S.x, S.y, rb * (long < 0.7 ? 0.85 : 1), encre, 0);
      }
      for (const g of this.gouttes) quad(g.x, g.y, g.r, Math.max(0, 1 - g.age / g.vie), 1);
      return T.n / oG.pas;
    };
    const tracer = (o, prog, mode, type, n, m) => {
      prog.utiliser();
      prog.f('uCam', V.cam[0], V.cam[1], V.cam[2], V.cam[3]).f('uEcran', gl.drawingBufferWidth, gl.drawingBufferHeight).f('uTemps', m.temps % 1000);
      prog.f('uMode', mode).f('uDemi', m.a, m.b);
      prog.tex('uFond', 0, enMode ? texFond : texSombre);
      const l = prog.u('uFilm'); if (l !== null) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, BU.film.texture()); gl.uniform1i(l, 1); }
      gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, o.T.f.subarray(0, o.T.n), gl.STREAM_DRAW);
      gl.drawArrays(type, 0, n);
    };
    /* les effets des événements : gouttelettes qui volent, fil qui se rétracte */
    this.effets = (m, dt) => {
      const h = this.hasard || (this.hasard = BU.hasard(31));
      for (const e of m.evenements) {
        if (e.type !== 'perce' && e.type !== 'rupture' && e.type !== 'seme') continue;
        if (e.ligne) this.fils.push({ ligne: e.ligne, age: 0 });
        const n = e.type === 'seme' ? 3 : 14;
        for (let i = 0; i < n; i++) {
          const a = h() * 6.283, v = 2 + h() * 9;
          this.gouttes.push({ x: e.x + Math.cos(a) * 0.4, y: e.y + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, r: 0.07 + h() * 0.1, age: 0, vie: 0.25 + h() * 0.45 });
        }
      }
      for (const g of this.gouttes) { g.age += dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vy -= 22 * dt; g.vx *= 1 - 2 * dt; }
      this.gouttes = this.gouttes.filter(g => g.age < g.vie);
      for (const f of this.fils) f.age += dt;
      this.fils = this.fils.filter(f => f.age < 0.22);
    };
    this.dessiner = (m, mode) => {
      mode = mode ? 1 : 0;
      const l = gl.drawingBufferWidth, h = gl.drawingBufferHeight, r = V.ratio = this.ratio;
      const sx = 2 * V.ech * V.zoom * r / l, sy = 2 * V.ech * V.zoom * r / h;
      V.cam = [sx, sy, V.px * r / l * 2 - 1 - V.cx * sx, 1 - V.py * r / h * 2 - V.cy * sy];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, l, h); gl.disable(gl.BLEND);
      enMode = mode; pF.utiliser(); pF.tex('uFond', 0, mode ? texFond : texSombre); BU.plein();
      m.mesurer();
      tracer(oC, pC, mode, gl.TRIANGLES, films(m, mode), m);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      tracer(oP, pP, mode, gl.TRIANGLE_STRIP, parois(m, mode), m);
      if (!mode) tracer(oJ, pJ, mode, gl.TRIANGLES, carrefours(m), m);
      tracer(oG, pG, mode, gl.TRIANGLES, gouttes(m, mode), m);
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
    };
  }
  BU.mousseRendu = { creer: () => new Rendu() };
})(window);
