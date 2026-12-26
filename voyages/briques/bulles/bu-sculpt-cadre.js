/* La peau du ciel · sculptures : le film du cadre. Champ d'épaisseur (µm) sur un rectangle : il s'égoutte vers une loi en bandes
   (noir en haut), le poids le fait rouler quand on incline le cadre, le doigt y laisse des tourbillons.
   Écoulement à deux dimensions : tourbillon transporté, fonction de courant relaxée (bords collants). */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const W = 192, H = 240, w = 80, h = 100, PAS = 1 / 30;
  const P = BU.sculptCadre = { W, H, PAS, age: 0, t: 0, roulis: 0 };
  let gl, pN, pW, pC, pE, E, F, reste = 0; const doigts = [];
  const TETE = `out vec4 o;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y)*2.-1.;}
/* profil à l'équilibre : s = 0 en haut (contre la pesanteur), 1 en bas */
float profil(vec2 uv,vec2 g,float age){vec2 p=uv-.5;float s=clamp(.5+dot(p,g)/(abs(g.x)+abs(g.y)),0.,1.);
  float noir=.23*(1.-exp(-age/6.));
  float e=.04+.66*pow(clamp((s-noir)/(1.-noir),0.,1.),.85);
  e+=.09*smoothstep(noir-.01,noir+.01,s);e*=smoothstep(noir-.012,noir+.008,s)*.99+.01;
  return e*(1.+.8*exp(-age/3.5))+.008;}
/* le repère du cadre fait 1 × 1,25 */
`;
  P.programmes = () => {
    gl = BU.gl;
    pN = BU.programme('cadre naissance', null, TETE + `uniform vec2 uG;uniform float uGr;
      void main(){vec2 u=gl_FragCoord.xy/vec2(${W}.,${H}.);vec2 q=u*vec2(1.,1.25);
        for(int i=0;i<6;i++){float k=float(i)+uGr;vec2 c=vec2(h21(vec2(k,1.)),h21(vec2(k,2.))*1.25);vec2 d=q-c;float a=(h21(vec2(k,3.))-.5)*7.*exp(-dot(d,d)/(.012+.02*h21(vec2(k,4.))));float C=cos(a),S=sin(a);q=c+mat2(C,S,-S,C)*d;}
        vec2 v=q/vec2(1.,1.25);v.y+=.05*bruit(q*vec2(3.,7.)+uGr)+.018*bruit(q*vec2(9.,22.));
        o=vec4(profil(clamp(v,0.,1.),uG,0.),bruit(q*vec2(6.,44.))*.6+bruit(q*vec2(14.,90.))*.4,0.,1.);}`);
    /* tourbillon et fonction de courant, ensemble : r = ω, g = ψ */
    pW = BU.programme('cadre tourbillon', null, TETE + `uniform sampler2D uF,uE;uniform vec2 uG;uniform float uDt,uT;uniform vec4 uD[3];uniform vec2 uV[3];
      vec2 vit(vec2 u){vec2 e=1./vec2(${w}.,${h}.);return vec2((texture(uF,u+vec2(0.,e.y)).g-texture(uF,u-vec2(0.,e.y)).g)/(2.*e.y*1.25),-(texture(uF,u+vec2(e.x,0.)).g-texture(uF,u-vec2(e.x,0.)).g)/(2.*e.x))/vec2(1.,1.25);}
      void main(){vec2 u=gl_FragCoord.xy/vec2(${w}.,${h}.);vec2 a=u-vit(u)*uDt;
        float z=texture(uF,a).r*exp(-uDt/4.);
        vec2 e=vec2(.012,.012);float ex=(texture(uE,u+vec2(e.x,0.)).r-texture(uE,u-vec2(e.x,0.)).r)/(2.*e.x),ey=(texture(uE,u+vec2(0.,e.y)).r-texture(uE,u-vec2(0.,e.y)).r)/(2.*e.y*1.25);
        z+=uDt*5.0*(uG.y*ex-uG.x*ey);
        /* quelques courants d'air, et les gouttières le long des montants */
        z+=uDt*(1.1*bruit(u*vec2(4.,7.)+vec2(uT*.11,-uT*.07))+1.0*bruit(u*vec2(9.,14.)-vec2(uT*.13,uT*.21)));
        z+=uDt*3.*(exp(-u.x*u.x*700.)-exp(-(1.-u.x)*(1.-u.x)*700.))*(.6+.4*bruit(vec2(u.y*11.+uT*.8,3.)));
        for(int i=0;i<3;i++){vec2 d=(u-uD[i].xy)*vec2(1.,1.25);float r2=dot(d,d)/uD[i].z;z+=uDt*uD[i].w*(uV[i].y*d.x-uV[i].x*d.y)/uD[i].z*9.*exp(-r2);}
        o=vec4(clamp(z,-30.,30.),texture(uF,u).g,0.,1.);}`);
    pC = BU.programme('cadre courant', null, TETE + `uniform sampler2D uF;uniform float uS;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 c=texelFetch(uF,p,0).rg;
        if(p.x==0||p.y==0||p.x==${w - 1}||p.y==${h - 1}){o=vec4(c.r,0.,0.,1.);return;}
        float dx=uS/${w}.,dy=uS/${h}.*1.25;vec2 u=gl_FragCoord.xy/vec2(${w}.,${h}.);vec2 s=vec2(uS/${w}.,uS/${h}.);
        float q=(texture(uF,u+vec2(s.x,0.)).g+texture(uF,u-vec2(s.x,0.)).g)/(dx*dx)+(texture(uF,u+vec2(0.,s.y)).g+texture(uF,u-vec2(0.,s.y)).g)/(dy*dy);
        float p2=(q+c.r)/(2./(dx*dx)+2./(dy*dy));o=vec4(c.r,p2*.999,0.,1.);}`);
    pE = BU.programme('cadre épaisseur', null, TETE + `uniform sampler2D uF,uE;uniform vec2 uG;uniform float uDt,uT,uAge;uniform vec4 uD[3];uniform vec2 uV[3];
      vec2 vit(vec2 u){vec2 e=1./vec2(${w}.,${h}.);return vec2((texture(uF,u+vec2(0.,e.y)).g-texture(uF,u-vec2(0.,e.y)).g)/(2.*e.y*1.25),-(texture(uF,u+vec2(e.x,0.)).g-texture(uF,u-vec2(e.x,0.)).g)/(2.*e.x))/vec2(1.,1.25);}
      vec2 net(vec2 uv){vec2 T=vec2(${W}.,${H}.);vec2 p=uv*T-.5,i=floor(p),f=p-i;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),g=w1+w2,m=(i+.5+w2/g)/T,a=(i-.5)/T,b=(i+2.5)/T;
        vec3 s=vec3(texture(uE,m).rg,1.)*g.x*g.y+vec3(texture(uE,vec2(m.x,a.y)).rg,1.)*g.x*w0.y+vec3(texture(uE,vec2(a.x,m.y)).rg,1.)*w0.x*g.y+vec3(texture(uE,vec2(b.x,m.y)).rg,1.)*w3.x*g.y+vec3(texture(uE,vec2(m.x,b.y)).rg,1.)*g.x*w3.y;return s.xy/s.z;}
      void main(){vec2 u=gl_FragCoord.xy/vec2(${W}.,${H}.);vec2 v=vit(u-vit(u)*uDt*.5);vec2 e=net(u-v*uDt);
        float but=profil(u,uG,uAge);e.r+=(but-e.r)*uDt*(.30+.6*exp(-uAge/4.));
        /* au pied et aux montants naissent des plaques minces qui remontent */
        float bord=max(smoothstep(.09,.0,dot(u-.5,-uG)+.5),smoothstep(.04,0.,min(u.x,1.-u.x)));
        e.r+=uDt*bord*(-.9*smoothstep(.2,.7,bruit(u*vec2(26.,30.)+uG*uT*1.1))+.12);
        e.g+=uDt*.06*(bruit(vec2(u.x*5.,dot(u-.5,uG)*70.+uT*.3))-e.g);
        for(int i=0;i<3;i++){vec2 d=(u-uD[i].xy)*vec2(1.,1.25);e.r-=uDt*min(length(uV[i]),3.)*uD[i].w*.22*(exp(-dot(d,d)/(uD[i].z*.25))-.25*exp(-dot(d,d)/uD[i].z));}
        o=vec4(clamp(e.r,.006,1.3),clamp(e.g,-1.2,1.2),0.,1.);}`);
  };
  P.ouvrir = () => { const f = [gl.RG16F, gl.RG, gl.HALF_FLOAT]; E = BU.double(W, H, f); F = BU.double(w, h, f); P.naitre(3); };
  const pesanteur = () => [Math.sin(P.roulis), -Math.cos(P.roulis)];       /* pesanteur dans le repère du cadre */
  P.naitre = (graine) => {
    gl.disable(gl.BLEND); P.age = 0; reste = 0;
    E.a.viser(); pN.utiliser().f('uG', ...pesanteur()).f('uGr', (graine % 97) + 0.5); BU.plein();
    for (const c of [F.a, F.b]) { c.viser(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  };
  /* doigt sur le film : u, v (0..1, v vers le haut), vitesse en cadres par seconde */
  P.pousser = (u, v, vu, vv) => { if (doigts.length < 3) doigts.push([u, v, vu, vv]); };
  const mettre = (p) => { for (let i = 0; i < 3; i++) { const d = doigts[i]; if (d) p.f('uD[' + i + ']', d[0], d[1], 0.006, 1.2).f('uV[' + i + ']', d[2], d[3]); else p.f('uD[' + i + ']', 0, 0, 0.01, 0).f('uV[' + i + ']', 0, 0); } };
  P.pas = () => {
    const g = pesanteur(); P.t += PAS; P.age += PAS; gl.disable(gl.BLEND);
    F.b.viser(); pW.utiliser().tex('uF', 0, F.a.t).tex('uE', 1, E.a.t).f('uG', ...g).f('uDt', PAS).f('uT', P.t); mettre(pW); BU.plein(); F.echanger();
    pC.utiliser(); for (const s of [8, 8, 4, 4, 2, 2, 1, 1, 1, 1]) { F.b.viser(); pC.tex('uF', 0, F.a.t).f('uS', s); BU.plein(); F.echanger(); }
    E.b.viser(); pE.utiliser().tex('uF', 0, F.a.t).tex('uE', 1, E.a.t).f('uG', ...g).f('uDt', PAS).f('uT', P.t).f('uAge', P.age); mettre(pE); BU.plein(); E.echanger();
    doigts.length = 0;
  };
  P.avancer = (dt) => { reste = Math.min(reste + dt, PAS * 3); let n = 0; while (reste >= PAS && n < 3) { P.pas(); reste -= PAS; n++; } };
  Object.defineProperty(P, 'texture', { get: () => E && E.a.t });
})(typeof window !== 'undefined' ? window : globalThis);
