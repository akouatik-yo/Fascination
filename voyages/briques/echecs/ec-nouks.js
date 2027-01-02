/* echecs · les nouks du damier : de vrais nouks, une boule de poils vivante, sans yeux, sans bouche, sans membres.
   La toison est celle du refuge en version légère : une peau duveteuse et un millier de longs poils fins, clairs au bout,
   que la lumière traverse. Tout le caractère passe par la forme, le poil et le mouvement.
   Deux appels en tout (les peaux, les poils), quel que soit leur nombre. */
(function (r) {
  'use strict';
  const EC = r.EC = r.EC || {};
  EC.nouks = (T, JX, parent, MAX = 28, BRINS = 1500) => {
    /* la forme : commune à la peau et aux racines des poils. forme = (rayon, hauteur, fuselage, houppe) ; vers = (penchant de la houppe) */
    const FORME = `
attribute vec4 iForme; attribute vec4 iHumeur; attribute vec2 iVers; attribute vec3 iFond; attribute vec3 iPointe;
vec3 corps(vec3 d){
  float R=iForme.x,H=iForme.y,bas=H*.38;
  float h=max(d.y,0.), serre=1.-iForme.z*h*h;
  vec3 p=vec3(d.x*R*serre, d.y<0. ? bas+d.y*bas : bas+d.y*(H-bas), d.z*R*serre);
  float k=h*h*h*h;
  p.y+=k*h*h*iForme.w*H*.2; p.xz+=iVers*(h*h*R*.45+k*R*.7);
  p.xz*=1.+.05*sin(d.y*7.+d.x*3.)*(1.-h);
  p*=1.+.035*sin(d.x*9.+d.z*4.)*sin(d.y*8.+d.z*6.);
  return p;
}
float alea(float n){ return fract(sin(n*91.3458)*47453.5453); }`;
    const LUMIERE = `
vec3 lumiere(vec3 n, vec3 vue, vec3 c, vec3 pointe, float haut){
  vec3 cle=normalize(vec3(-.45,.78,.44)), froid=normalize(vec3(.7,.25,-.5));
  float enveloppe=clamp((dot(n,cle)+.55)/1.55,0.,1.);
  vec3 l=c*(vec3(.10,.10,.17)+vec3(1.25,1.02,.78)*enveloppe*enveloppe+vec3(.10,.15,.34)*max(dot(n,froid),0.));
  float bord=pow(1.-clamp(dot(n,vue),0.,1.),2.2);
  l+=pointe*vec3(1.,.82,.62)*bord*(.2+.75*haut)*(.45+.55*max(dot(n,vec3(0.,1.,0.))+.3,0.));
  return l;
}`;
    const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    const peauM = new T.ShaderMaterial({
      vertexShader: FORME + `
varying vec3 vD,vN,vV,vFond,vPointe;
void main(){
  vec3 d=normalize(position);
  vec3 a=normalize(cross(d,abs(d.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.))), b=cross(d,a);
  vec3 transformed=corps(d);
  vec3 n=normalize(cross(corps(normalize(d+a*.04))-transformed, corps(normalize(d+b*.04))-transformed));
  if(dot(n,d)<0.) n=-n;
  vD=d; vFond=iFond; vPointe=iPointe;
  vec4 w=modelMatrix*instanceMatrix*vec4(transformed,1.);
  vN=normalize(mat3(modelMatrix*instanceMatrix)*n); vV=cameraPosition-w.xyz;
  #include <project_vertex>
}`,
      fragmentShader: `
varying vec3 vD,vN,vV,vFond,vPointe;
` + LUMIERE + `
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float bruit(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 d=normalize(vD);
  float duvet=bruit(d*vec3(22.,11.,22.)+bruit(d*6.)*3.)*.7+bruit(d*vec3(48.,26.,48.))*.3;
  float haut=smoothstep(-.8,.9,d.y);
  vec3 c=mix(vFond*.62, mix(vFond,vPointe,.2), haut)*(.93+.14*duvet);
  gl_FragColor=vec4(lumiere(normalize(vN),normalize(vV),c,vPointe,duvet),1.);` + FIN + `}`
    });
    const poilM = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      uniforms: { uPx: { value: new T.Vector2(1 / 844, 1 / 390) } },
      vertexShader: FORME + `
attribute vec3 aDir; attribute vec4 aGrain; attribute vec2 aBrin;
uniform vec2 uPx;
varying vec3 vC; varying float vA,vCote;
` + LUMIERE + `
void main(){
  vec3 d=aDir; float f=aBrin.x, cote=aBrin.y;
  float herisse=iHumeur.x, rabattu=iHumeur.y, longueur=iHumeur.z, t=iHumeur.w;
  vec3 racine=corps(d)*.97;
  vec3 n=normalize(vec3(d.x/iForme.x, d.y/(iForme.y*.62), d.z/iForme.x));
  vec3 tour=normalize(cross(n,vec3(0.,1.,.001)));
  vec3 bas=normalize(vec3(0.,-1.,0.)-n*dot(n,vec3(0.,-1.,0.))+1e-4);
  vec3 couche=bas*(.7+.6*aGrain.x)+tour*(aGrain.y-.5)*1.5;
  couche+=vec3(0.,1.1,0.)*smoothstep(.8,.99,d.y)+vec3(iVers.x,0.,iVers.y)*1.2*smoothstep(.55,.95,d.y);
  vec3 sortie=normalize(n+(aGrain.xyz-.5)*.5);
  float her=clamp(herisse,0.,1.), plat=clamp(rabattu,0.,1.);
  vec3 dir=normalize(mix(mix(sortie, couche, .68), sortie, her*.85));
  dir=normalize(mix(dir, bas+n*.25, plat));
  vec3 pli=mix(couche*.95+tour*sin(aGrain.w*31.)*.5, sortie*.1+bas*.3, her*.8)*(1.-plat*.5);
  float L=iForme.x*(.32+.28*aGrain.w+.2*step(.95,aGrain.z))*longueur*(1.-.3*plat);
  vec3 p=racine+L*(dir*f+pli*f*f*.6);
  p+=tour*sin(t*38.+aGrain.x*40.)*her*.0007*f*step(.001,t);
  vec3 q=racine+L*(dir*(f+.06)+pli*(f+.06)*(f+.06)*.6);
  vec3 transformed=p;
  #include <project_vertex>
  vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
  vec3 N=normalize(mat3(modelMatrix*instanceMatrix)*n), V=normalize(cameraPosition-w.xyz);
  vec4 b=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.);
  vec2 sens=normalize((b.xy/b.w-gl_Position.xy/gl_Position.w)/uPx+1e-5), travers=vec2(-sens.y,sens.x);
  float large=(2.4-1.9*f)*(1.+.5*aGrain.y);
  gl_Position.xy+=travers*cote*large*uPx*gl_Position.w;
  vec3 c=mix(iFond, iPointe, smoothstep(.25,1.,f)*(.4+.5*aGrain.y))*(.86+.2*aGrain.x)*(.6+.4*smoothstep(-.8,.5,d.y))*(.86+.24*f);
  vec3 T=normalize(mat3(modelMatrix*instanceMatrix)*dir);
  vec3 H=normalize(normalize(vec3(-.45,.78,.44))+V); float th=dot(T,H);
  vC=lumiere(N,V,c,iPointe,f)+iPointe*pow(max(0.,1.-th*th),24.)*.16*f*max(dot(N,H),0.);
  vA=pow(1.-f*.93,1.15)*(dot(N,V)<-.35?0.:.82);
  vCote=cote;
}`,
      fragmentShader: `
varying vec3 vC; varying float vA,vCote;
void main(){
  float a=vA*(1.-vCote*vCote*.85); if(a<.015) discard;
  gl_FragColor=vec4(vC,a);` + FIN + `}`
    });
    JX.cachable(peauM); JX.cachable(poilM); peauM.userData.jx = poilM.userData.jx = 1;

    const attr = (g, nom, n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(T.DynamicDrawUsage); g.setAttribute(nom, a); return a; };
    const peauG = new T.SphereGeometry(1, 30, 22);
    const brinG = new T.BufferGeometry();
    {
      const dirs = [], grains = [], brins = [], idx = [], SEG = 3; let graine = 3; const al = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < BRINS; i++) {
        const y = 1 - 2 * (i + .5) / BRINS, s = Math.sqrt(1 - y * y), t = i * 2.39996 + al() * .5, g = [al(), al(), al(), al()], base = dirs.length / 3;
        for (let k = 0; k <= SEG; k++) for (const c of [-1, 1]) { dirs.push(Math.cos(t) * s, y, Math.sin(t) * s); grains.push(...g); brins.push(k / SEG, c); }
        for (let k = 0; k < SEG; k++) { const a = base + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      brinG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(dirs.length), 3));
      brinG.setAttribute('aDir', new T.Float32BufferAttribute(dirs, 3)); brinG.setAttribute('aGrain', new T.Float32BufferAttribute(grains, 4)); brinG.setAttribute('aBrin', new T.Float32BufferAttribute(brins, 2)); brinG.setIndex(idx);
    }
    const jeux = [peauG, brinG].map((g) => ({ forme: attr(g, 'iForme', 4), humeur: attr(g, 'iHumeur', 4), vers: attr(g, 'iVers', 2), fond: attr(g, 'iFond', 3), pointe: attr(g, 'iPointe', 3) }));
    const peaux = new T.InstancedMesh(peauG, peauM, MAX), poils = new T.InstancedMesh(brinG, poilM, MAX);
    for (const m of [peaux, poils]) { m.frustumCulled = false; m.count = 0; parent.add(m); }
    peaux.renderOrder = 1.5; poils.renderOrder = 3;
    const couleurs = {}, couleur = (h) => couleurs[h] || (couleurs[h] = new T.Color(h));
    const liste = [];
    return {
      peaux, poils,
      vider() { liste.length = 0; },
      /* o : { M (matrice), R, H, fuse, houppe, herisse, rabattu, longueur, frisson, vx, vz, fond, pointe } */
      poser(o) { if (liste.length < MAX) liste.push(o); },
      /* les plus loin d'abord : les poils se mêlent dans le bon ordre */
      envoyer(distance, largeur, hauteur) {
        poilM.uniforms.uPx.value.set(2 / largeur, 2 / hauteur);
        liste.sort((a, b) => distance(b) - distance(a));
        liste.forEach((o, i) => {
          for (const m of [peaux, poils]) m.setMatrixAt(i, o.M);
          const f = couleur(o.fond), p = couleur(o.pointe);
          for (const j of jeux) { j.forme.setXYZW(i, o.R, o.H, o.fuse, o.houppe); j.humeur.setXYZW(i, o.herisse, o.rabattu, o.longueur, o.frisson); j.vers.setXY(i, o.vx, o.vz); j.fond.setXYZ(i, f.r, f.g, f.b); j.pointe.setXYZ(i, p.r, p.g, p.b); }
        });
        for (const m of [peaux, poils]) { m.count = liste.length; m.instanceMatrix.needsUpdate = true; }
        for (const j of jeux) for (const k in j) j[k].needsUpdate = true;
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
