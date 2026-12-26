/* La peau du ciel · la matière de la membrane.
   L'épaisseur du film (en µm) vit sur la sphère, dans une carte octaédrique à liseré recopié (aucune couture : chaque bord recalcule son voisin replié).
   Écoulement à deux dimensions sur la sphère : tourbillon transporté, fonction de courant relaxée, poids (le mince monte, l'épais descend), doigt qui pousse.
   Repère attaché à la bulle : la caméra n'y entre jamais. BU.peau.GLSL donne octUv(dir) et epaisseur(dir). */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const N = 512, M = 96, PAS = 1 / 30, RELAX = 6;
  const OCT = `
vec2 octUv(vec3 n,float t){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 p=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return ((p*.5+.5)*(t-2.)+1.)/t;}
vec3 octDir(vec2 px,float t){vec2 p=(px-1.)/(t-2.)*2.-1.;
  if(abs(p.x)>1.){p.x=sign(p.x)*(2.-abs(p.x));p.y=-p.y;}if(abs(p.y)>1.){p.y=sign(p.y)*(2.-abs(p.y));p.x=-p.x;}
  float y=1.-abs(p.x)-abs(p.y);vec2 q=y>=0.?p:(1.-abs(p.yx))*vec2(p.x>=0.?1.:-1.,p.y>=0.?1.:-1.);return normalize(vec3(q.x,y,q.y));}
void repere(vec3 n,out vec3 t,out vec3 b){t=normalize(abs(n.y)<.95?cross(vec3(0.,1.,0.),n):cross(vec3(1.,0.,0.),n));b=cross(n,t);}`;
  const BRUIT = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float bruit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.;}`;
  /* profil au repos : presque rien en haut, quelques ordres de couleurs jusqu'au bas (µm) */
  const PROFIL = `float profil(float y){float s=clamp((1.-y)*.5,0.,1.);return .008+.505*pow(max(s-.045,0.),.68);}`;
  const P = BU.peau = { N, M, PAS, OCT, BRUIT, agitation: 0.7, fige: false, doigts: [], t: 0, vie: 1,
    GLSL: OCT + `
uniform sampler2D uPeau;const float uGrain=62.;
/* épaisseur en nanomètres dans la direction matérielle n ; lisse : quatre lectures (spline cubique), sinon une */
float epaisseur(vec3 n){vec2 e=texture(uPeau,octUv(n,${N}.)).rg;return max(0.,e.r*1000.+e.g*uGrain*smoothstep(.03,.16,e.r));}
float epaisseurLisse(vec3 n){vec2 p=octUv(n,${N}.)*${N}.-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/${N}.,b=(i+1.5+w3/g1)/${N}.;
  vec2 e=(texture(uPeau,vec2(a.x,a.y)).rg*g0.x+texture(uPeau,vec2(b.x,a.y)).rg*g1.x)*g0.y+(texture(uPeau,vec2(a.x,b.y)).rg*g0.x+texture(uPeau,vec2(b.x,b.y)).rg*g1.x)*g1.y;
  return max(0.,e.r*1000.+e.g*uGrain*smoothstep(.03,.16,e.r));}
` };
  let H, W, V, pNaitre, pVit, pTour, pCour, pEp, reste = 0;

  P.programmes = () => {
    if (pNaitre && BU.programmes.indexOf(pNaitre) >= 0) return;            /* une seule fois, quel que soit le lieu qui le demande */
    if (pNaitre) return;                       /* plusieurs lieux s'en servent : une seule fois */
    const T = OCT + BRUIT + PROFIL, tete = `out vec4 o;`;
    /* naissance : profil + ondulations, enroulés par une grande volute et quelques petites (rotations locales de la sphère) */
    pNaitre = BU.programme('peau naissance', null, tete + T + `uniform vec4 uG;
      vec3 tourne(vec3 n,vec3 c,float a,float s){float d=dot(n,c);float w=a*exp(-(1.-d)/s);float C=cos(w),S=sin(w);return n*C+cross(c,n)*S+c*d*(1.-C);}
      void main(){vec3 n=octDir(gl_FragCoord.xy,${N}.);vec3 g=uG.xyz;
        for(int i=0;i<7;i++){float k=float(i);vec3 c=normalize(vec3(sin(k*2.4+g.x),.75*sin(k*1.7+g.y)-.05,cos(k*2.4+g.x)));n=tourne(n,c,(mod(k,2.)<.5?1.:-1.)*(1.7+.7*sin(k*3.1+g.z)),.030+.022*sin(k*5.3+g.x));}
        n=tourne(n,normalize(vec3(-.42,.36,.83)),4.6,.085);n=tourne(n,normalize(vec3(.62,-.30,.72)),-3.9,.065);
        float y=n.y+.19*sin(atan(n.x,n.z)*2.+g.z+n.y*2.5)*(1.-n.y*n.y)+.22*bruit(n*vec3(1.7,2.6,1.7)+g)+.10*bruit(n*vec3(3.,8.,3.)+g)+.055*bruit(n*vec3(6.,20.,6.)-g);
        float e=profil(clamp(y,-1.,1.));
        o=vec4(e,bruit(vec3(n.x*4.,n.y*27.,n.z*4.)+g)*.6+bruit(vec3(n.x*8.,n.y*46.,n.z*8.)-g)*.4,0.,1.);}`);
    /* vitesse (rad/s) : courant + lente rotation d'ensemble + doigts */
    const DOIGT = `uniform vec4 uD[3];uniform vec4 uF[3];`;
    pVit = BU.programme('peau vitesse', null, tete + T + DOIGT + `uniform sampler2D uW;uniform float uT;uniform float uA;
      float psi(vec3 d){return texture(uW,octUv(normalize(d),${M}.)).g;}
      void main(){vec3 n=octDir(gl_FragCoord.xy,${M}.),t,b;repere(n,t,b);const float s=.045;
        vec3 g=(t*(psi(n+t*s)-psi(n-t*s))+b*(psi(n+b*s)-psi(n-b*s)))/(2.*s);vec3 v=cross(n,g);
        v+=uA*(.040+.020*sin(n.y*3.6+uT*.03))*cross(vec3(0.,1.,0.),n);
        for(int i=0;i<3;i++){float d=1.-dot(n,uD[i].xyz);vec3 f=uF[i].xyz-n*dot(n,uF[i].xyz);v+=f*exp(-d/uD[i].w);}
        float l=length(v);o=vec4(v*min(1.,3./max(l,1e-4)),1.);}`);
    /* tourbillon : transport, amortissement, poids du liquide, brassage lent, dipôle laissé par le doigt */
    pTour = BU.programme('peau tourbillon', null, tete + T + DOIGT + `uniform sampler2D uW,uV,uH;uniform float uDt,uT,uA;
      float ep(vec3 d){return texture(uH,octUv(normalize(d),${N}.)).r;}
      void main(){vec2 u=gl_FragCoord.xy;vec3 n=octDir(u,${M}.),t,b;repere(n,t,b);vec3 v=texture(uV,octUv(n,${M}.)).xyz;
        vec2 w=texture(uW,octUv(normalize(n-v*uDt),${M}.)).rg;const float s=.05;
        vec3 g=(t*(ep(n+t*s)-ep(n-t*s))+b*(ep(n+b*s)-ep(n-b*s)))/(2.*s);
        float z=w.r*exp(-uDt/7.)+uDt*1.1*dot(n,cross(vec3(0.,1.,0.),g));
        /* brassage : quelques courants d'air qui se déplacent, plus de petits remous au pied, là où la membrane touche l'anneau */
        z+=uDt*uA*(.42*bruit(n*1.7+vec3(0.,uT*.045,uT*.03))+.34*bruit(n*3.6+vec3(uT*.07,0.,-uT*.05))+.9*smoothstep(-.35,-.9,n.y)*bruit(n*7.+vec3(0.,-uT*.25,uT*.1)));
        for(int i=0;i<3;i++){float d=1.-dot(n,uD[i].xyz);z+=uDt*14.*dot(cross(n,uD[i].xyz),uF[i].xyz)*exp(-d/uD[i].w)/max(uD[i].w,.001)*.16;}
        o=vec4(clamp(z,-12.,12.),w.g,0.,1.);}`);
    /* fonction de courant : quelques relaxations par pas, reprises d'une image à l'autre */
    pCour = BU.programme('peau courant', null, tete + T + `uniform sampler2D uW;uniform float uS;
      vec2 l(vec3 d){return texture(uW,octUv(normalize(d),${M}.)).rg;}
      void main(){vec3 n=octDir(gl_FragCoord.xy,${M}.),t,b;repere(n,t,b);vec2 c=l(n);
        float p=(l(n+t*uS).g+l(n-t*uS).g+l(n+b*uS).g+l(n-b*uS).g-uS*uS*c.r)*.25;o=vec4(c.r,p*.9985,0.,1.);}`);
    /* épaisseur : remontée du courant avec relecture cubique nette (Catmull-Rom en cinq lectures), égouttage lent, plaques minces nées au pied */
    pEp = BU.programme('peau épaisseur', null, tete + T + DOIGT + `uniform sampler2D uH,uV;uniform float uDt,uT,uA,uVie;
      vec2 net(vec2 uv){vec2 p=uv*${N}.-.5,i=floor(p),f=p-i;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(i+.5+w2/w)/${N}.,a=(i-.5)/${N}.,b=(i+2.5)/${N}.;
        vec4 s=vec4(texture(uH,m).rg,1.,0.)*w.x*w.y;s+=vec4(texture(uH,vec2(m.x,a.y)).rg,1.,0.)*w.x*w0.y+vec4(texture(uH,vec2(a.x,m.y)).rg,1.,0.)*w0.x*w.y+vec4(texture(uH,vec2(b.x,m.y)).rg,1.,0.)*w3.x*w.y+vec4(texture(uH,vec2(m.x,b.y)).rg,1.,0.)*w.x*w3.y;
        return s.rg/s.b;}
      void main(){vec3 n=octDir(gl_FragCoord.xy,${N}.);vec3 v=texture(uV,octUv(n,${M}.)).xyz;
        vec3 a=normalize(n-v*uDt*.5);v=texture(uV,octUv(a,${M}.)).xyz;v-=n*dot(v,n);
        vec2 e=net(octUv(normalize(n-v*uDt),${N}.));
        float but=profil(n.y)*uVie;e.r+=(but-e.r)*uDt*.020;
        float pied=smoothstep(-.62,-.90,n.y);e.r+=uDt*uA*pied*(-.55*smoothstep(.15,.6,bruit(n*vec3(8.,5.,8.)+vec3(0.,uT*.22,0.)))+.10);
        e.r-=uDt*.02*smoothstep(.80,.97,n.y)*step(.03,e.r);                     /* la calotte s'amincit toujours un peu plus */
        e.g+=uDt*.05*(bruit(vec3(n.x*5.,n.y*46.+uT*.02,n.z*5.))-e.g);
        for(int i=0;i<3;i++){float d=1.-dot(n,uD[i].xyz);e.r-=uDt*uF[i].w*(5.*exp(-d/(uD[i].w*.40))-1.3*exp(-d/(uD[i].w*1.7)));}
        o=vec4(clamp(e.r,.004,1.15),clamp(e.g,-1.2,1.2),0.,1.);}`);
  };
  let ouvert = false;
  P.ouvrir = () => {
    if (ouvert) return; ouvert = true;
    if (H) return; const gl = BU.gl, f = [gl.RG16F, gl.RG, gl.HALF_FLOAT];
    if (!BU.sait.demi) throw new Error('Cette carte graphique ne sait pas dessiner en demi-flottants.');
    H = BU.double(N, N, f); W = BU.double(M, M, f); V = BU.cible(M, M, BU.sait.sim); P.naitre(1);
  };
  P.naitre = (graine) => {
    const gl = BU.gl, r = BU.hasard(graine); gl.disable(gl.BLEND);
    H.a.viser(); pNaitre.utiliser().f('uG', r() * 6.28, r() * 6.28, r() * 6.28, 0); BU.plein();
    for (const c of [W.a, W.b]) { c.viser(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    P.t = r() * 50; P.vie = 1; reste = 0;
  };
  /* doigt : { n: direction matérielle, f: vitesse tangentielle (rad/s), l: largeur } posé par le geste, oublié après chaque pas */
  P.pousser = (n, f, l, presse) => { if (P.doigts.length < 3) P.doigts.push({ n, f: f.map((v) => v * 0.38), l: l || 0.006, p: presse === undefined ? 1 : presse }); };
  const doigts = (p) => {
    for (let i = 0; i < 3; i++) { const d = P.doigts[i]; if (d) { p.f('uD[' + i + ']', d.n[0], d.n[1], d.n[2], d.l); p.f('uF[' + i + ']', d.f[0], d.f[1], d.f[2], d.p); } else { p.f('uD[' + i + ']', 0, 1, 0, 0.01); p.f('uF[' + i + ']', 0, 0, 0, 0); } }
  };
  P.pas = () => {
    const gl = BU.gl, dt = PAS, A = P.agitation; gl.disable(gl.BLEND); P.t += dt;
    V.viser(); pVit.utiliser().tex('uW', 0, W.a.t).f('uT', P.t).f('uA', A); doigts(pVit); BU.plein();
    W.b.viser(); pTour.utiliser().tex('uW', 0, W.a.t).tex('uV', 1, V.t).tex('uH', 2, H.a.t).f('uDt', dt).f('uT', P.t).f('uA', A); doigts(pTour); BU.plein(); W.echanger();
    pCour.utiliser(); for (let i = 0; i < RELAX; i++) { W.b.viser(); pCour.tex('uW', 0, W.a.t).f('uS', i < 2 ? 0.19 : i < 4 ? 0.09 : 0.045); BU.plein(); W.echanger(); }
    H.b.viser(); pEp.utiliser().tex('uH', 0, H.a.t).tex('uV', 1, V.t).f('uDt', dt).f('uT', P.t).f('uA', A).f('uVie', P.vie); doigts(pEp); BU.plein(); H.echanger();
    P.doigts.length = 0;
  };
  /* appelé une fois par image, avant le dessin ; dt en temps de la scène */
  P.avancer = (dt) => { if (P.fige) { reste = 0; return; } reste = Math.min(reste + dt, PAS * 3); let n = 0; while (reste >= PAS && n < 3) { P.pas(); reste -= PAS; n++; } };
  P.lier = (prog, u) => prog.tex('uPeau', u, H.a.t);
  P.lireTexture = () => H.a;
})(typeof window !== 'undefined' ? window : globalThis);
