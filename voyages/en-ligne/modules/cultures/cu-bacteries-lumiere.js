/* Voyages — Cultures : la lumière des boîtes de Petri (WebGL 2, hors écran).
   Les colonies deviennent un RELIEF en millimètres (dômes, plateaux, plis, traits d'öse qui confluent), puis une seule passe l'éclaire :
   gélose vue à travers les bords minces, reflet de fenêtre sur le mucus, ombre et lueur sur la gélose, pigments et hémolyse qui diffusent.
   CUB_LUM.dessiner(ctx2d, W, H, vue, pxParMm, P, images, couleur) → true si la boîte est peinte ; false : l'appelant garde son rendu 2D.
   Un seul contexte pour toute la page ; perdu ou refusé, on rend false et rien ne casse. */
(function (g) {
  'use strict';
  var FORME = { // k : hauteur du dôme (part du rayon) ; p : 2 = dôme, plus = plateau ; luis : brillance ; tau : épaisseur (mm) où l'on ne voit plus la gélose ; irr : bord ; pli : plis (mm)
    ecoli: [0.24, 2.6, 0.75, 0.11, 0.05, 0], staph: [0.40, 2.2, 0.8, 0.07, 0.012, 0], pseudomonas: [0.09, 3.4, 0.6, 0.30, 0.17, 0.02], serratia: [0.34, 2.3, 0.95, 0.09, 0.03, 0],
    bacillus: [0.09, 4, 0.12, 0.07, 0.24, 0.16], proteus: [0.10, 3, 0.5, 0.2, 0.08, 0], micrococcus: [0.44, 2.1, 0.7, 0.05, 0.015, 0], strepto: [0.42, 2, 0.95, 0.38, 0.01, 0] };
  var BRUIT = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}';
  var VS = '#version 300 es\nprecision highp float;layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aC;layout(location=3) in vec4 aD;layout(location=4) in vec4 aE;' +
    'uniform vec4 uV;out vec2 m;flat out vec4 A,B,C,D,E;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;A=aA;B=aB;C=aC;D=aD;E=aE;float R=max(aA.z,aB.z)*1.42+.12;vec2 lo=min(aA.xy,aB.xy)-R,hi=max(aA.xy,aB.xy)+R;m=mix(lo,hi,q*.5+.5);vec2 c=(m-uV.xy)*uV.zw;gl_Position=vec4(c.x,-c.y,0,1);}';
  // A : x y r graine ; B : x2 y2 r2 (trait) ; C : couleur, opacité ; D : k p luis tau ; E : irr pli age type(0 colonie, 1 trait, 2 essaim)
  var FCHAMP = '#version 300 es\nprecision highp float;in vec2 m;flat in vec4 A,B,C,D,E;out vec4 o;uniform float uPx;uniform int uQuoi;' + BRUIT +
    'void main(){vec2 d;float r;if(E.w>.5&&E.w<1.5){vec2 ba=B.xy-A.xy;float u=clamp(dot(m-A.xy,ba)/max(dot(ba,ba),1e-6),0.,1.);d=m-(A.xy+ba*u);r=mix(A.z,B.z,u);r*=.72+.62*vn(m*.9+A.w*3.)*(.6+.8*vn(m*2.3+A.w));}else{d=m-A.xy;r=A.z;float a=atan(d.y,d.x),s=A.w*6.2832;' +
    'float w=sin(3.*a+s)*.42+sin(5.*a+s*3.1)*.3+sin(8.*a+s*5.7)*.18;vec2 e=vec2(cos(a),sin(a));w+=(vn(e*3.2+s*9.)-.5)*1.3+(vn(e*7.5+s*5.)-.5)*.6;r*=1.+E.x*w*.8*smoothstep(.25,.95,length(d)/r);}' +
    'float t=length(d)/max(r,1e-3);if(t>1.){discard;}float cov=clamp((1.-t)*r/uPx,0.,1.);float h=D.x*r*(1.-pow(t,D.y));' +
    'if(E.w>.5&&E.w<1.5)h=min(D.x*1.5,.3)*sqrt(max(1.-t*t,0.))*(.55+.9*fbm(m*1.6));' +
    'if(E.w>1.5){float q=t*A.z/8.2;float f=fract(q+.10*sin(atan(d.y,d.x)*5.+A.w*6.)+.12*vn(m*.3));h=.018+.085*smoothstep(0.,.75,f)*smoothstep(1.,.82,f)+.01*vn(m*3.);h*=smoothstep(1.,.985,t);}' +
    // plis du bacille du foin : crêtes sinueuses, plus serrées vers le bord
    'if(E.y>0.){vec2 w=vec2(fbm(m*.7+A.w*9.),fbm(m*.7+A.w*9.+31.))*3.;float c1=1.-abs(2.*vn(m*1.5+w)-1.),c2=1.-abs(2.*vn(m*3.1+w*1.6+5.)-1.);float mur=smoothstep(10.,60.,E.z);h+=E.y*(c1*c1*.75+c2*c2*.35-.25)*smoothstep(1.,.78,t)*(.3+.7*mur)+E.y*.45*smoothstep(.7,.9,t)*smoothstep(1.,.95,t);}' +
    'if(uQuoi==0){o=vec4(max(h,0.),D.z*cov,cov,0.);}else if(uQuoi==1){float coeur=smoothstep(1.,.2,t);vec3 c=C.rgb*mix(1.05,.93,coeur*.6);o=vec4(c,cov*C.a);}else{o=vec4(D.w,0.,0.,cov);}}';
  var FZONE = '#version 300 es\nprecision highp float;in vec2 m;flat in vec4 A,B,C,D,E;out vec4 o;' + BRUIT + 'void main(){float t=length(m-A.xy)/A.z*(1.+.05*(vn(m*1.3)-.5));if(t>1.35)discard;float s=smoothstep(D.y,D.x,t);o=vec4(C.rgb*C.a*s,D.z*s);}';
  var FLUM = '#version 300 es\nprecision highp float;out vec4 o;uniform sampler2D uH,uC,uZ,uG,uT,uK;uniform vec4 uV;uniform vec2 uRes;uniform float uPx,uImg,uSec,uGr,uMilieu;uniform vec4 uDisc[7];uniform vec4 uNap[4],uNapD[4];uniform int uNb,uNn;uniform vec4 uMoi;' + BRUIT +
    'const float RP=42.;vec2 uvde(vec2 m){return (m-uV.xy)*uV.zw*vec2(.5,-.5)+.5;}' +
    'float zone(vec2 m,int n){float z=1.;for(int i=0;i<uNb;i++){float R=n==0?uDisc[i].z:uDisc[i].w;if(n>1)R=uDisc[i].z;float d=length(m-uDisc[i].xy)+(fbm(m*1.1+float(i)*7.)-.5)*1.1;z*=smoothstep(R-.55,R+.75,d);}return z;}' +
    // nappe : gazon de colonies soudées, finement grenu, plus dense juste au bord des zones claires
    'float nappe(vec2 m){float h=0.;for(int n=0;n<uNn;n++){float z=zone(m,n);h=max(h,uNap[n].w*z*(.075+.030*fbm(m*.35+float(n)*9.)+.026*vn(m*5.5)+.016*vn(m*13.)+.02*smoothstep(.2,.8,z)*(1.-z)*4.));}return h*smoothstep(RP-.4,RP-1.7,length(m));}' +
    'float haut(vec2 m){return max(texture(uH,uvde(m)).r,uNn>0?nappe(m):0.);}' +
    'vec3 gelose(vec2 m){float r=length(m);vec3 c=texture(uG,m/uImg+.5).rgb;float it=smoothstep(RP-2.6,RP-5.,r);if(it>0.)c=mix(c,textureLod(uG,m/uImg+.5,4.3).rgb,it);if(r<RP-3.)c*=.985+.03*fbm(m*.22)+.012*vn(m*31.)*smoothstep(.12,.03,uPx);return c;}' +
    'float fenetre(vec3 r,vec3 L){vec3 X=normalize(cross(vec3(0,0,1),L)),Y=cross(L,X);float z=dot(r,L);if(z<.2)return 0.;vec2 q=vec2(dot(r,X),dot(r,Y))/z;vec2 a=smoothstep(vec2(.30,.40),vec2(.22,.31),abs(q));float mon=smoothstep(.015,.04,abs(q.x))*smoothstep(.015,.04,abs(q.y-.05));return a.x*a.y*(.35+.65*mon);}' +
    'void main(){vec2 f=gl_FragCoord.xy/uRes;vec2 m=(vec2(f.x,1.-f.y)*2.-1.)/uV.zw+uV.xy;float rr=length(m);vec3 L=normalize(vec3(-.52,-.62,.78));' +
    'vec3 fond=gelose(m);if(rr>RP-.25){o=vec4(fond,1.);return;}' +
    'vec4 Z=texture(uZ,f);float e=max(uPx,.03)*.9;float h=haut(m),hx=haut(m+vec2(e,0))-haut(m-vec2(e,0)),hy=haut(m+vec2(0,e))-haut(m-vec2(0,e));vec3 n=normalize(vec3(-hx/(2.*e),-hy/(2.*e),1.));' +
    // gélose : pigments, hémolyse, séchage ; elle reçoit l'ombre des colonies et, à l'opposé de la lampe, la lueur qui les a traversées
    'vec3 ag=gelose(m-n.xy*min(h,.5)*.55);float lys=Z.a;if(uMilieu>.5&&uMilieu<1.5){vec3 clair=vec3(.80,.50,.26)*(.86+.25*fbm(m*.5+3.));ag=mix(ag,clair,lys*.80);ag*=1.-.16*smoothstep(.12,.4,lys)*smoothstep(.75,.45,lys);}ag*=1.-Z.rgb*.86;' +
    'float bord=smoothstep(RP*.55,RP,rr);ag*=1.-uSec*(.10+.42*bord*bord);if(uSec>.5){float cr=1.-abs(2.*vn(m*vec2(.55,.6)+fbm(m*.4)*3.)-1.);ag*=1.-(uSec-.5)*.5*smoothstep(.94,.99,cr)*bord;}' +
    'float om=0.,lu=0.;for(int i=1;i<=7;i++){float d=float(i)*float(i)*.028+.03;float ho=haut(m+L.xy*d/L.z*.9);om=max(om,smoothstep(0.,.10,ho-h-d*.55));lu+=haut(m+L.xy*(d*.8+.05))*smoothstep(1.,.3,float(i)/8.);}' +
    'vec3 lc=texture(uC,uvde(m+L.xy*.28)).rgb;ag*=1.-.42*om;ag+=ag*lc*min(lu,.6)*.35*(1.-om);' +
    // reflet large et doux du couvercle et du plafond sur la gélose humide
    'float hum=1.-uSec;ag+=.030*hum*smoothstep(-.2,1.,dot(normalize(m+vec2(26.,30.))*0.+vec2(1.),vec2(1.-length(m-vec2(-15.,-19.))/30.)*.5));' +
    'vec3 col=ag;vec4 K=texture(uC,f);vec4 H=texture(uH,f);float tau=max(texture(uK,f).r,.03);float gl=H.g,cv=H.b;float nz=0.;' +
    'if(uNn>0){float hn=nappe(m);if(hn>H.r){vec3 cn=vec3(0);float w=0.,tn=0.,gn=0.;for(int i=0;i<uNn;i++){float q=uNap[i].w*(.6+.8*vn(m*.8+float(i)*13.));cn+=uNap[i].rgb*q;tn+=uNapD[i].x*q;gn+=uNapD[i].y*q;w+=q;}cn/=max(w,1e-3);K=vec4(cn*(.95+.1*fbm(m*2.)),1.);tau=tn/max(w,1e-3)*.62;gl=gn/max(w,1e-3)*.55;cv=smoothstep(.002,.02,hn);nz=1.;}}' +
    'if(cv>.003&&K.a>.003){vec3 c=K.a>0.?K.rgb:vec3(.9);float op=1.-exp(-max(h,.0)/tau);op=mix(op,1.,.12);' +
    'float df=clamp(dot(n,L),0.,1.);float en=clamp((dot(n,L)+.55)/1.55,0.,1.);' +   // lumière qui diffuse dans l'épaisseur : l'ombre propre n'est jamais noire
    'float oh=0.;for(int i=1;i<=5;i++){float d=float(i)*.07;oh=max(oh,smoothstep(0.,.12,haut(m+L.xy*d)-h-d*.7));}' +
    'float creux=clamp((haut(m+vec2(.16,0.))+haut(m-vec2(.16,0.))+haut(m+vec2(0.,.16))+haut(m-vec2(0.,.16)))*.25-h,-.05,.12);' +
    'vec3 mat=c*(.30+.40*df+.36*en)*(1.-.32*oh)*(1.-creux*3.2);mat=mix(mat,mat*c*1.12,.14);mat+=c*ag*.30*(1.-op);' +
    'float liss=mix(1.,.96+.08*vn(m*22.),1.-gl);col=mix(ag*(1.-.10*op),mat*liss,op*cv*K.a);' +
    'vec3 r=reflect(vec3(0,0,-1),n);float fr=.03+.5*pow(1.-clamp(n.z,0.,1.),4.);float fl=max(uPx*2.4,.0);float fen=fenetre(r,normalize(L+vec3(0,0,.35)));vec3 hv=normalize(L+vec3(0,0,1));float nh=clamp(dot(n,hv),0.,1.);' +
    'float large=pow(nh,14.),fin=pow(nh,160.);col+=cv*gl*(fen*.62*gl*smoothstep(.16,.05,uPx)+fin*.55*smoothstep(.04,.14,uPx)*(1.-nz)+large*.10)+cv*fr*gl*vec3(.75,.8,.85)*.32;}' +
    // la moisissure tombée du couvercle : feutre peigné du centre vers le bord, bleu-vert au coeur quand elle sporule
    'if(uMoi.z>0.){vec2 d=m-uMoi.xy;float R=uMoi.z,l=length(d);if(l<R*1.35){vec2 e2=d/max(l,1e-3);float s=0.;for(int i=0;i<7;i++){float q=(float(i)-3.)*.22;s+=vn((m+e2*q)*3.4)*.55+vn((m+e2*q)*8.+7.)*.45;}s=clamp(.5+(s/7.-.5)*2.6,0.,1.);float t=l/R+(fbm(e2*2.3+4.)-.5)*.34;float dens=smoothstep(1.12,.45,t+(s-.5)*.42);float du=fbm(m*2.6)*.6+fbm(m*6.+3.)*.4;float ce=smoothstep(.72,.30,t+(du-.5)*.5)*uMoi.w;' +
    'vec3 fe=mix(vec3(.90,.90,.86),mix(vec3(.36,.49,.44),vec3(.50,.58,.42),vn(m*1.3)),ce)*(.52+.62*du)*(.86+.3*s);float bo=clamp((l*0.+dot(-e2,-L.xy))*.5+.5,0.,1.);fe*=.82+.3*bo*smoothstep(.2,.9,t);col*=1.-.25*smoothstep(1.25,.8,t)*(1.-dens);col=mix(col,fe,dens*.95);}}' +
    'o=vec4(clamp(col,0.,1.),1.);}';
  var VPLEIN = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  var G = null, mort = false;

  function demarrer() {
    var cv = document.createElement('canvas'), gl = null; try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch (e) { /* rien */ }
    if (!gl) return null; var flot = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); if (!flot) return null; gl.getExtension('OES_texture_float_linear');
    function prog(v, f) { var p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), u = {}; for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p: p, u: u }; }
    var o = { cv: cv, gl: gl, champ: prog(VS, FCHAMP), zone: prog(VS, FZONE), lum: prog(VPLEIN, FLUM), W: 0, H: 0, gel: new Map(), vide: gl.createVertexArray(), vao: gl.createVertexArray(), buf: gl.createBuffer(), cap: 0 };
    gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); for (var i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(i, 1); }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (G === o) G = null; }, false);
    return o;
  }
  function cibles(o, W, H) {
    if (o.W === W && o.H === H) return; var gl = o.gl; o.cv.width = W; o.cv.height = H; o.W = W; o.H = H; if (o.t) o.t.forEach(function (t) { gl.deleteTexture(t); }); if (!o.f) o.f = [0, 1, 2, 3].map(function () { return gl.createFramebuffer(); });
    o.t = [[gl.RGBA16F, gl.HALF_FLOAT], [gl.RGBA8, gl.UNSIGNED_BYTE], [gl.RGBA8, gl.UNSIGNED_BYTE], [gl.RGBA8, gl.UNSIGNED_BYTE]].map(function (x, i) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, x[0], W, H, 0, gl.RGBA, x[1], null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f[i]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return t; });
  }
  function gelose(o, img) {
    var t = o.gel.get(img); if (t) return t; var gl = o.gl; t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); o.gel.set(img, t); return t;
  }
  function h1(seed, k) { var s = (seed ^ (k * 2654435761)) >>> 0; s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; }
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };

  function dessiner(ctx, W, H, vue, s, P, img, imgMm, couleur) {
    if (mort || !img) return false; if (!G) { try { G = demarrer(); } catch (e) { if (g.console) console.warn('Boîtes de Petri : rendu simple (' + e.message + ')'); G = null; } if (!G) { mort = true; return false; } }
    var o = G, gl = o.gl; if (gl.isContextLost()) { G = null; return false; }
    var ESP = g.CUB_SIM.ESP, L = [], Z = [], RP = 42, fT = g.CUB_SIM.facteurT;
    function pousser(t, a, b, c, d, e) { t.push(a[0], a[1], a[2], a[3], b[0], b[1], b[2], 0, c[0], c[1], c[2], c[3], d[0], d[1], d[2], d[3], e[0], e[1], e[2], e[3]); }
    function coul(c) { var q = couleur(c); if (c.sp === 'pseudomonas') { var gr = (q[0] + q[1] + q[2]) / 3 * 1.06; q = [q[0] + (gr - q[0]) * 0.5, q[1] + (gr - q[1]) * 0.5, q[2] + (gr - q[2]) * 0.5]; } return [q[0] / 255, q[1] / 255, q[2] / 255]; }
    // essaims (les deux premiers), traits d'öse, puis colonies de la plus grande à la plus petite
    var nes = 0; P.colonies.forEach(function (c) { var e = P.essaim(c); if (!e || nes++ >= 2) return; var k = coul(c); pousser(L, [c.x, c.y, e.R, h1(c.seed, 1)], [c.x, c.y, e.R], [k[0], k[1], k[2], 1], [0.1, 3, 0.4, 0.17], [0.05, 0, P.t - c.t0, 2]); });
    P.films.forEach(function (f) {
      var e = ESP[f.sp], F = FORME[f.sp], ff = Math.max(fT(P.T_C, e), 0), age = (P.t - f.t0 - f.lag / Math.max(ff, 0.2)) * ff * f.vit, gr = clamp(age / 14, 0, 1); if (gr <= 0.02 || f.pts.length < 2) return;
      var k = coul({ sp: f.sp, t0: f.t0, seed: f.seed, x: 0, y: 0 }), ech = gr * (e.rmax > 1 ? 1 : 0.72) * 0.86;
      for (var i = 1; i < f.pts.length; i++) { var a = f.pts[i - 1], b = f.pts[i]; pousser(L, [a[0], a[1], a[2] * ech, (f.seed % 97) / 97], [b[0], b[1], b[2] * ech], [k[0], k[1], k[2], 1], [F[0] * (0.6 + 0.4 * gr), 2.4, F[2] * 0.8, F[3]], [0, F[5] * 0.6, age, 1]); }
    });
    function colonie(c) { if (c.r < 0.03) return; var F = FORME[c.sp] || FORME.ecoli, k = coul(c), age = P.t - c.t0, vieux = clamp((age - 150) / 400, 0, 1); pousser(L, [c.x, c.y, c.r, h1(c.seed, 1)], [c.x, c.y, c.r], [k[0], k[1], k[2], c.mort ? 0.6 : 1], [F[0] * (1 - 0.25 * vieux) * (c.r < 0.35 ? 0.8 : 1), F[1], F[2] * (1 - 0.6 * vieux) * (c.mort ? 0.3 : 1), F[3]], [F[4], F[5], age, 0]); }
    P.colonies.slice().sort(function (a, b) { return b.r - a.r; }).forEach(colonie);
    // mutants résistants dans les zones claires
    P.discs.forEach(function (d) { P.lawns.forEach(function (lw) { var z = P.zoneDisque(d, lw.sp), q = d.jit * 1e6 | 0; if (z <= 6 || P.t - lw.t0 < 34 || h1(q, 3) > 0.6) return; var n = 1 + Math.floor(h1(q, 4) * 3); for (var i = 0; i < n; i++) { var a = h1(q, 10 + i) * 6.2832, rr = z / 2 * (0.45 + h1(q, 20 + i) * 0.4); colonie({ sp: lw.sp, x: d.x + Math.cos(a) * rr, y: d.y + Math.sin(a) * rr, r: clamp((P.t - lw.t0 - 34) * 0.02, 0, 0.55), t0: lw.t0, seed: (d.jit * 1e9 | 0) + i }); } }); });
    // zones de la gélose : pigment qui diffuse (absorption = complément de la couleur), hémolyse, précipité rose
    P.colonies.forEach(function (c) {
      var e = ESP[c.sp], age = P.t - c.t0; if (c.r < 0.25) return;
      if (e.pigment && c.r > 0.5) { var al = clamp((age - 14) / 40, 0, 0.62); if (al > 0) { var R = c.r + clamp((age - 14) * 0.14, 0, 12), pg = e.pigment; pousser(Z, [c.x, c.y, R, 0], [c.x, c.y, R], [1 - pg[0] / 255, 1 - pg[1] / 255, 1 - pg[2] / 255, al], [0.02, 1.25, 0, 0], [0, 0, 0, 0]); } }
      if (P.milieu === 'macconkey' && c.sp === 'ecoli') pousser(Z, [c.x, c.y, c.r + 1.8, 0], [c.x, c.y, c.r + 1.8], [0.12, 0.5, 0.3, 0.6], [0.3, 1.2, 0, 0], [0, 0, 0, 0]);
      var hz = P.milieu === 'sang' ? P.hemolyse(c) : 0; if (hz) { var R2 = c.r + hz * 0.9; pousser(Z, [c.x, c.y, R2, 0], [c.x, c.y, R2], [0, 0, 0, 0], [0.88, 1.10, 1, 0], [0, 0, 0, 0]); }
    });
    if (P.milieu === 'sang') P.films.forEach(function (f) { var e = ESP[f.sp]; if (!e.hemo) return; var ff = Math.max(fT(P.T_C, e), 0), gr = clamp((P.t - f.t0 - f.lag) * ff * f.vit / 24, 0, 1), pas = Math.max(1, Math.floor(f.pts.length / 60)); if (gr > 0.2) for (var i = 0; i < f.pts.length; i += pas) { var q = f.pts[i], R = q[2] + gr * 1.5 * e.hemoR; pousser(Z, [q[0], q[1], R, 0], [q[0], q[1], R], [0, 0, 0, 0], [0.88, 1.10, 1, 0], [0, 0, 0, 0]); } });

    cibles(o, W, H); var px = 1 / s, V = [vue.cx, vue.cy, 2 * s / W, 2 * s / H];
    gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf);
    function lot(t, p) { var n = t.length / 20; if (!n) return; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    function vider(i) { gl.bindFramebuffer(gl.FRAMEBUFFER, o.f[i]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    for (var u = 0; u < 4; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.enable(gl.BLEND); gl.useProgram(o.champ.p); gl.uniform4fv(o.champ.u.uV, V); gl.uniform1f(o.champ.u.uPx, px);
    vider(0); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1i(o.champ.u.uQuoi, 0); lot(L);
    vider(1); gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(o.champ.u.uQuoi, 1); lot(L);
    vider(3); gl.uniform1i(o.champ.u.uQuoi, 2); lot(L);
    vider(2); gl.useProgram(o.zone.p); gl.uniform4fv(o.zone.u.uV, V); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); lot(Z); gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(o.lum.p); var U = o.lum.u; gl.bindVertexArray(o.vide);
    var gt = gelose(o, img); [o.t[0], o.t[1], o.t[2], gt, o.t[3]].forEach(function (t, i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(U.uH, 0); gl.uniform1i(U.uC, 1); gl.uniform1i(U.uZ, 2); gl.uniform1i(U.uG, 3); gl.uniform1i(U.uK, 4);
    gl.uniform4fv(U.uV, V); gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uPx, px); gl.uniform1f(U.uImg, imgMm); gl.uniform1f(U.uSec, P.sec || 0); gl.uniform1f(U.uMilieu, { nutritive: 0, sang: 1, mh: 2, macconkey: 3 }[P.milieu] || 0);
    var D = new Float32Array(28), N = new Float32Array(16), ND = new Float32Array(16), la = P.lawns.slice(0, 4);
    P.discs.slice(0, 7).forEach(function (d, i) { D[i * 4] = d.x; D[i * 4 + 1] = d.y; [0, 1].forEach(function (n) { D[i * 4 + 2 + n] = Math.max(3.1, la[n] ? P.zoneDisque(d, la[n].sp) / 2 : 3.1); }); });
    la.forEach(function (lw, i) { var e = ESP[lw.sp], f = Math.max(fT(P.T_C, e), 0), age = (P.t - lw.t0 - e.lag) * f * lw.vit, al = 1 / (1 + Math.exp(-(age - 9) / 2.6)), k = coul({ sp: lw.sp, t0: lw.t0, seed: lw.seed, x: 0, y: 0 }); if (age <= 0) al = 0; N.set([k[0], k[1], k[2], al], i * 4); ND.set([(FORME[lw.sp] || FORME.ecoli)[3], (FORME[lw.sp] || FORME.ecoli)[2], 0, 0], i * 4); });
    gl.uniform4fv(U.uDisc, D); gl.uniform4fv(U.uNap, N); gl.uniform4fv(U.uNapD, ND); gl.uniform1i(U.uNb, Math.min(7, P.discs.length)); gl.uniform1i(U.uNn, la.length);
    var am = P.contam ? P.t - P.contam.t : 0; gl.uniform4f(U.uMoi, am > 0 ? P.contam.x : 0, am > 0 ? P.contam.y : 0, am > 0 ? Math.min(13, 0.3 + am * 0.11) : 0, clamp((am - 45) / 60, 0, 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.isContextLost()) { G = null; return false; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(o.cv, 0, 0); ctx.restore(); return true;
  }
  g.CUB_LUM = { dessiner: dessiner, FORME: FORME, etat: function () { return { actif: !!G, refuse: mort }; } };
})(typeof window !== 'undefined' ? window : globalThis);
