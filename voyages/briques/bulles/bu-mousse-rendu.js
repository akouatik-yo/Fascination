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
/* vRel : position rapportée au rayon de la cellule, bord (0 centre, 1 paroi) ; vInfo : graine, rayon cm, gonflement, encre */
void main(){
  vec2 q=vRel.xy;float t=vRel.z,R=vInfo.y,g=vInfo.x;
  vec2 uv=gl_FragCoord.xy/uEcran;
  float t2=t*t,t6=t2*t2*t2;
  vec2 dir=q/max(length(q),1e-4);
  if(uMode<.5){
    /* lentille : chaque bulle grossit un peu le jardin, surtout contre sa paroi */
    vec2 dec=-dir*(t6*.9+t2*.12)*min(R,5.)*uCam.xy*.5*.34;
    vec3 c=texture(uFond,uv+dec).rgb;
    float tour=bruit(vM*.23+vec2(g*31.,uTemps*.035))-.5;
    float tour2=bruit(vM*.61+vec2(tour*3.,g*17.-uTemps*.05))-.5;
    float e=250.+g*260.-(vM.y/uDemi.y)*150.+tour*330.+tour2*150.+t6*430.;
    vec3 r=reflectance(e,.93)/.085;
    float bas=max(0.,dot(dir,vec2(.6,-.8))),haut=max(0.,dot(dir,vec2(-.62,.78)));
    float grande=smoothstep(1.6,4.,R);
    float irid=.05+.20*t6+.42*smoothstep(.62,.97,t)*(bas*bas*bas+.35*haut*haut)*(.45+.55*grande);
    irid*=.6+.8*bruit(vM*.17+g*9.);
    c=c*(1.-irid*.12)+r*irid*vec3(1.05,1.,.97)*.8;
    /* les arcs-en-ciel des grandes places : courbes, sur un quart de tour, et pas sur toutes */
    float cap=-1.0+(g-.5)*2.6+step(.6,fract(g*5.3))*3.1;
    float quart=pow(max(0.,dot(dir,vec2(cos(cap),sin(cap)))),7.);
    float rond=mix(t,length(q)*.93,.8)+tour*.07;
    float bande=smoothstep(.66,.82,rond)*(1.-smoothstep(.86,.98,rond))*(1.-smoothstep(.95,1.,t));
    vec3 arcc=reflectance(270.+(rond-.66)*1500.+tour*120.,.93)/.085;
    arcc=max(vec3(0.),mix(vec3(dot(arcc,vec3(.33))),arcc,1.5));
    c+=arcc*clamp(bande*quart*grande*.5,0.,.42)*step(.25,fract(g*13.7))*.75;
    /* bord : le film vu au ras se densifie */
    c=mix(c,vec3(1.,.90,.72),t6*t6*.20);
    c*=1.-.10*smoothstep(.55,.86,t)*(1.-smoothstep(.9,1.,t));
    /* la fenêtre, deux fois : droite et petite à l'avant, renversée à l'arrière */
    float tr=mix(t,min(1.,length(q)*.95),.55*grande);
    float arc=smoothstep(mix(.55,.72,grande),mix(.72,.80,grande),tr)*(1.-smoothstep(mix(.76,.82,grande),mix(.90,.90,grande),tr))*(1.-smoothstep(.9,.97,t));
    float f1=arc*smoothstep(.84,.98,haut),f2=arc*smoothstep(.93,.995,bas);
    float barre=1.-.55*(1.-smoothstep(.02,.06,abs(dot(dir,vec2(.78,.62)))));
    c+=vec3(1.,.96,.86)*(f1*barre*mix(.38,.42,grande)*(.4+.8*fract(g*7.3))+f2*.16);
    c=mix(c,vec3(.85,.90,.95),.025);
    if(vInfo.z>.5)c=mix(c,vec3(1.,.83,.42),.22+.45*t6);
    o=vec4(c,1.);
  }else{
    /* verre soufflé : transparent, teinté, ondé ; le soleil au travers */
    /* ondes larges du verre soufflé, et quelques bulles d'air */
    float a1=g*6.283;vec2 w=mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*vM;
    vec2 tor=vec2(bruit(w*.45+g*9.),bruit(w*.45+21.));
    float n1=bruit(w*vec2(.5,1.9)+tor*2.6),n2=bruit(w*vec2(1.1,3.6)+tor*3.4),n3=bruit(vM*.33+g*7.);
    vec2 onde=vec2(n1-.5,n2-.5);
    vec3 d=texture(uFond,uv+onde*.045-dir*t2*.015,.6).rgb;
    vec2 soleil=vec2(-uDemi.x*.72,uDemi.y*.55);
    float s=exp(-dot(vM-soleil,vM-soleil)/(uDemi.x*uDemi.x*.22));
    float blanc=smoothstep(.55,.85,min(vCoul.r,min(vCoul.g,vCoul.b)));
    vec3 lumiere=d*(.92+.55*(n1-.5)+.3*(n3-.5))+vec3(1.,.68,.25)*s*.75;
    vec3 teinte=vCoul*vCoul*(2.-vCoul);
    teinte=mix(teinte,vec3(.97,.96,.91),blanc);
    vec3 c=lumiere*teinte*1.18+teinte*(.06+.10*s)*(1.-blanc);
    c*=.9+.3*(n2-.5)+.12*g;
    /* filets brillants dans la matière, épaisseur près du plomb, bulles, reflet de la face */
    c+=mix(vec3(1.),teinte,.6)*pow(1.-abs(n2-.5)*2.,8.)*.10;
    c*=1.-.42*t6;
    c+=vec3(1.,.95,.82)*pow(max(0.,bruit(vM*5.+g*3.)-.84)*6.,2.)*.3;
    float biais=smoothstep(.45,.75,t)*max(0.,dot(dir,vec2(-.6,.8)));
    c+=vec3(1.,.93,.8)*(.22*biais*n1+s*s*.45);
    o=vec4(1.-exp(-c*c*1.35-c*.55),1.);
  }
}`;
  /* ---- parois ---- */
  const VS_P = COMMUN + `layout(location=0)in vec2 aPos;layout(location=1)in vec4 aInfo;layout(location=2)in vec2 aNorm;
out float vS;out float vEncre;out vec2 vM;out vec2 vN;flat out float vLarg;
void main(){vS=aInfo.x;vEncre=aInfo.y;vLarg=aInfo.z;vM=aPos;vN=aNorm;gl_Position=place(aPos);}`;
  const FS_P = () => COMMUN + BU.film.GLSL + `
uniform float uMode;in float vS;in float vEncre;in vec2 vM;in vec2 vN;flat in float vLarg;out vec4 o;
void main(){
  float s=abs(vS),aa=clamp(1.3/vLarg,.08,.6);
  float a=1.-smoothstep(1.-aa,1.,s);
  float cote=dot(vN*sign(vS),vec2(-.6,.8));
  vec3 c;
  if(uMode<.5){
    vec3 r=reflectance(330.+bruit(vM*.9)*480.+uTemps*3.,.55)/.14;
    /* au milieu un fil clair, sur les flancs une ligne sombre et nette */
    vec3 clair=mix(vec3(1.,.82,.50),r,.14)+vec3(.12)*max(0.,cote);
    vec3 sombre=mix(vec3(.36,.17,.07),r*.5,.14);
    sombre=mix(sombre,vec3(.86,.50,.14),max(0.,-cote)*.7);
    float m=smoothstep(.34,.66,s);
    c=mix(clair,sombre,m);
    c=mix(c,vec3(1.,.98,.90),(1.-smoothstep(.08,.24,abs(vS+.36*sign(dot(vN,vec2(-.6,.8))))))*.85);
    a*=mix(.97,.88,m);
    if(vEncre>.01){
      float k=clamp(vEncre*1.5,0.,1.)*(.8+.2*bruit(vM*5.));
      vec3 encre=mix(vec3(.24,.16,.78),vec3(.62,.20,.66),bruit(vM*.7)*.7)+vec3(.6,.6,.8)*(1.-smoothstep(.05,.25,abs(vS+.4)))*.5;
      c=mix(c,encre,k);a=max(a,(1.-smoothstep(1.-aa,1.,s))*k);
    }
  }else{
    /* plomb : sombre, arrondi, un filet de lumière, un peu martelé */
    float h=sqrt(max(0.,1.-s*s));
    c=vec3(.10,.085,.08)+vec3(.22,.19,.15)*h*h*(.4+.9*bruit(vM*3.2));
    c+=vec3(.95,.72,.38)*pow(max(0.,1.-abs(s-.72)*3.2),2.)*max(0.,cote)*.75;
    c+=vec3(.5,.45,.38)*pow(max(0.,cote*s),3.)*.3;
  }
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
    c=vec3(.15,.13,.11)+vec3(.4,.34,.25)*n.z*n.z*.6+vec3(1.,.82,.5)*spec*.8;
  }
  o=vec4(min(c,1.)*a,a);
}`;

  const tampon = (n) => ({ f: new Float32Array(n), n: 0 });
  const grandir = (T, besoin) => { if (T.n + besoin <= T.f.length) return; const f = new Float32Array(Math.max(T.f.length * 2, T.n + besoin)); f.set(T.f.subarray(0, T.n)); T.f = f; };

  function Rendu() {
    const gl = BU.gl;
    const pC = BU.programme('mousse films', VS_C, FS_C()), pP = BU.programme('mousse parois', VS_P, FS_P()), pG = BU.programme('mousse gouttes', VS_G, FS_G());
    const pF = BU.programme('mousse fond', null, 'in vec2 vUv;out vec4 o;uniform sampler2D uFond;void main(){o=texture(uFond,vUv);}');
    const objet = (tailles) => {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(), pas = tailles.reduce((a, b) => a + b, 0) * 4;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      let dec = 0; tailles.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, pas, dec); dec += t * 4; });
      gl.bindVertexArray(null);
      return { vao, vbo, pas: pas / 4, T: tampon(1 << 16) };
    };
    const oC = objet([2, 4, 4, 3]), oP = objet([2, 4, 2]), oG = objet([2, 4]);
    const texFond = gl.createTexture(), texSombre = gl.createTexture(), toile = document.createElement('canvas'), nuit = document.createElement('canvas');
    this.expo = 0.45;             // exposition du jardin derrière la ville (le vitrail, lui, garde le plein jour)
    let enMode = 0;
    const V = this.vue = { l: 1, h: 1, ech: 10, cx: 0, cy: 0, zoom: 1, px: 0, py: 0 };
    this.encreDe = null;          // fonction (paroi, i) -> quantité d'encre
    this.encreSommet = null;
    this.couleurDe = null;        // vitrail : identité -> [r,v,b]
    this.gouttes = []; this.fils = [];

    /* cadrage : la plaque prend presque tout l'écran, une colonne reste libre à droite pour les outils */
    this.cadrer = (l, h, m, colonne) => {
      V.l = l; V.h = h;
      V.ech = Math.min((l - colonne - 8) / (2 * m.a + 2.6), (h - 4) / (2 * m.b + 2.6));
      V.px = (l - colonne) / 2 + 2; V.py = h / 2;
    };
    this.versMonde = (x, y) => ({ x: (x - V.px) / (V.ech * V.zoom) + V.cx, y: -(y - V.py) / (V.ech * V.zoom) + V.cy });
    this.versEcran = (x, y) => ({ x: (x - V.cx) * V.ech * V.zoom + V.px, y: -(y - V.cy) * V.ech * V.zoom + V.py });

    /* le fond : une image claire et floue, et un simple bord de laiton */
    this.peindreFond = (image, m, ratio, dejaFlou) => {
      const L = Math.round(V.l * ratio), H = Math.round(V.h * ratio);
      toile.width = L; toile.height = H;
      const c = toile.getContext('2d');
      const k = Math.max(L / image.width, H / image.height) * 1.08;
      c.filter = dejaFlou ? 'none' : 'blur(' + (H * 0.0065).toFixed(1) + 'px) saturate(1.08)';
      c.drawImage(image, (L - image.width * k) * (dejaFlou ? 0.5 : 0.22), (H - image.height * k) / 2, image.width * k, image.height * k);
      c.filter = 'none';
      if (!dejaFlou) { c.fillStyle = 'rgba(255,236,196,.10)'; c.fillRect(0, 0, L, H); }
      const s = V.ech * V.zoom * ratio;
      const chemin = (marge) => {
        c.beginPath();
        const rayon = (t) => Math.pow(Math.pow(Math.abs(Math.cos(t)) / (m.a + marge), 24) + Math.pow(Math.abs(Math.sin(t)) / (m.b + marge), 24), -1 / 24);
        for (let i = 0; i <= 720; i++) { const t = i / 720 * Math.PI * 2, r = rayon(t), x = (Math.cos(t) * r - V.cx) * s + V.px * ratio, y = -(Math.sin(t) * r - V.cy) * s + V.py * ratio; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.closePath();
      };
      /* la vitre : un voile clair sous la mousse */
      chemin(0.1); c.fillStyle = 'rgba(232,238,232,.10)'; c.fill();
      const or = c.createLinearGradient(0, 0, L * 0.35, H);
      [[0, '#fbe6a8'], [0.12, '#c79a4a'], [0.35, '#8d662c'], [0.55, '#e0bb6c'], [0.72, '#9a712f'], [1, '#6e4c20']].forEach(([p, k2]) => or.addColorStop(p, k2));
      c.save(); c.shadowColor = 'rgba(70,40,10,.45)'; c.shadowBlur = 1.2 * s; c.shadowOffsetY = 0.45 * s;
      c.lineWidth = 1.05 * s; chemin(0.52); c.strokeStyle = or; c.stroke(); c.restore();
      chemin(0.86); c.lineWidth = 0.16 * s; c.strokeStyle = 'rgba(255,240,190,.75)'; c.stroke();
      chemin(0.30); c.lineWidth = 0.12 * s; c.strokeStyle = 'rgba(80,52,18,.55)'; c.stroke();
      chemin(0.04); c.lineWidth = 0.13 * s; c.strokeStyle = 'rgba(52,32,12,.85)'; c.stroke();
      chemin(1.04); c.lineWidth = 0.08 * s; c.strokeStyle = 'rgba(70,45,14,.8)'; c.stroke();
      for (const [x, y] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
        const X = (x * (m.a + 0.55) - V.cx) * s + V.px * ratio, Y = -(y * (m.b + 0.55) - V.cy) * s + V.py * ratio, r = 0.36 * s;
        const g = c.createRadialGradient(X - r * 0.35, Y - r * 0.4, 0, X, Y, r);
        g.addColorStop(0, '#fff3c8'); g.addColorStop(0.45, '#c79a4a'); g.addColorStop(1, '#5c3f18');
        c.fillStyle = g; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill();
      }
      const verser = (tex, source) => {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      };
      verser(texFond, toile);
      /* la ville : le jardin baisse nettement derrière la vitre, et un peu autour ; le laiton garde sa lumière */
      nuit.width = L; nuit.height = H;
      const d = nuit.getContext('2d'), e = this.expo;
      d.drawImage(toile, 0, 0);
      const contour = (p, marge) => {
        const rayon = (t) => Math.pow(Math.pow(Math.abs(Math.cos(t)) / (m.a + marge), 24) + Math.pow(Math.abs(Math.sin(t)) / (m.b + marge), 24), -1 / 24);
        for (let i = 0; i <= 720; i++) { const t = i / 720 * Math.PI * 2, r = rayon(t), x = (Math.cos(t) * r - V.cx) * s + V.px * ratio, y = -(Math.sin(t) * r - V.cy) * s + V.py * ratio; if (i) p.lineTo(x, y); else p.moveTo(x, y); }
        p.closePath();
      };
      const voile = (a) => 'rgba(16,20,26,' + a.toFixed(3) + ')';
      /* dans le cadre : on baisse la lumière sans griser, couleurs et contrastes gardés */
      d.save(); d.beginPath(); contour(d, 0.03); d.clip();
      d.filter = 'brightness(' + e + ') saturate(1.3) contrast(1.08)'; d.drawImage(toile, 0, 0); d.filter = 'none';
      /* le soleil bas du matin reste là, en haut à gauche ; le bas de la vitre fraîchit */
      d.globalCompositeOperation = 'lighter';
      const sol = d.createRadialGradient(L * 0.1, H * 0.12, 0, L * 0.1, H * 0.12, L * 0.55);
      sol.addColorStop(0, 'rgba(150,100,36,' + (0.75 * e).toFixed(3) + ')'); sol.addColorStop(1, 'rgba(150,100,36,0)');
      d.fillStyle = sol; d.fillRect(0, 0, L, H);
      const frais = d.createLinearGradient(0, H * 0.35, 0, H);
      frais.addColorStop(0, 'rgba(14,30,44,0)'); frais.addColorStop(1, 'rgba(14,30,44,.55)');
      d.fillStyle = frais; d.fillRect(0, 0, L, H);
      d.restore();
      d.beginPath(); d.rect(0, 0, L, H); contour(d, 1.07); d.fillStyle = voile((1 - e) * 0.45); d.fill('evenodd');
      verser(texSombre, nuit);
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

    const films = (m, mode) => {
      const T = oC.T; T.n = 0;
      for (const C of m.C) {
        if (!C) continue;
        const o = m.centre(C.id), R = Math.sqrt(Math.max(C.aire, 0.1) / Math.PI), g = ((C.id * 0.61803398875) % 1 + 1) % 1;
        const col = mode && this.couleurDe ? this.couleurDe(C.id) : [1, 1, 1];
        const mettre = (x, y, t) => {
          const f = T.f; let n = T.n;
          f[n++] = x; f[n++] = y; f[n++] = (x - o.x) / R; f[n++] = (y - o.y) / R; f[n++] = t; f[n++] = 0;
          f[n++] = g; f[n++] = R; f[n++] = C.mort ? 1 : 0; f[n++] = 0; f[n++] = col[0]; f[n++] = col[1]; f[n++] = col[2]; T.n = n;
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
          f[n++] = 0.37; f[n++] = 1.4; f[n++] = 0; f[n++] = 0; f[n++] = 0.62; f[n++] = 0.84; f[n++] = 0.9; T.n = n;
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
      const base = Math.max((mode ? 0.25 : 0.145) * s, mode ? 3.2 : 1.9) / s;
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
          /* la paroi s'évase vers le carrefour (bord de Plateau) */
          let w = base * (rive ? 1.35 : 1) * (!mode && p.long > 4 ? 1.22 : 1) * (1 + (mode ? 0.45 : rive ? 0.3 : 1.15) * Math.exp(-d / 0.24)) * (1 + Math.min(encre, 1) * 0.55);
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
    const gouttes = (m, mode) => {
      const T = oG.T; T.n = 0;
      const s = V.ech * V.zoom * V.ratio;
      const quad = (x, y, r, encre, genre) => {
        grandir(T, 36); const f = T.f;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { let k = T.n; f[k++] = x + u * r; f[k++] = y + v * r; f[k++] = u; f[k++] = v; f[k++] = encre; f[k++] = genre; T.n = k; }
      };
      const rb = Math.max((mode ? 0.30 : 0.27) * s, mode ? 3.6 : 2.8) / s;
      for (let i = 0; i < m.S.length; i++) {
        const S = m.S[i]; if (!S || S.bord === 1) continue;
        let long = 0; for (const e of S.par) long = Math.max(long, m.P[e].long);
        const encre = this.encreSommet && !mode ? this.encreSommet(S) : 0;
        quad(S.x, S.y, rb * (long > 3.5 ? 1.45 : long < 0.7 ? 0.85 : 1) * (1 + Math.min(encre, 1.3) * 0.7), encre, 0);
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
      tracer(oG, pG, mode, gl.TRIANGLES, gouttes(m, mode), m);
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
    };
  }
  BU.mousseRendu = { creer: () => new Rendu() };
})(window);
