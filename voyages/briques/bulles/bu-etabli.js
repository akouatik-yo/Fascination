/* La peau du ciel · l'établi : l'accueil. Une image peinte, six objets qu'on touche (on s'approche, puis le lieu s'ouvre),
   une vraie bulle sur l'anneau peint et quelques-unes qui dérivent. Rectangles mesurés sur h1-etabli (1586 × 992). */
(function (racine) {
  'use strict';
  const BU = racine.BU;
  const LI = 1586, HI = 992;
  /* boîte touchable [x0, y0, x1, y1] large, et boîte de l'objet (visée du zoom et lueur) */
  const OBJETS = [
    { id: 'defouloir', t: [0, 500, 320, 830], o: [20, 548, 290, 770] },
    { id: 'ville', t: [328, 490, 580, 830], o: [350, 528, 558, 768] },
    { id: 'bulle', t: [590, 420, 876, 830], o: [602, 588, 862, 766] },
    { id: 'sculptures', t: [878, 560, 1134, 830], o: [892, 630, 1108, 760] },
    { id: 'gel', t: [1140, 590, 1392, 830], o: [1158, 678, 1378, 765] },
    { id: 'geantes', t: [1394, 320, 1586, 830], o: [1404, 360, 1566, 766] }
  ];
  const ANNEAU = { x: 732, y: 611, a: 129, b: 21, r: 172 };
  let tex = null, pI, pB, t = 0, S = null, lueur = null, vers = null, retour = null, dernier = null;
  const bulles = [];
  const h = () => Math.random();
  const neuve = (i) => ({ x: 480 + h() * 640, y: 180 + h() * 320, r: 20 + h() * 30, vx: (h() - 0.5) * 14, vy: -3 - h() * 8, g: h() * 40, age: 0, mort: 0, att: i * 0.4 });

  /* l'image couvre l'écran ; z = approche, (cx, cy) = point de l'image au centre */
  const vue = () => {
    const l = BU.ecran.l, hh = BU.ecran.h, k = Math.max(l / LI, hh / HI) * S.z;
    const mx = l / 2 / k, my = hh / 2 / k, cx = BU.borne(S.cx, mx, LI - mx), cy = BU.borne(S.cy, my, HI - my);
    return { k, x: l / 2 - cx * k, y: hh / 2 - cy * k };
  };
  const repos = () => ({ z: 1, cx: LI / 2, cy: 590 });
  const sur = (o, z) => ({ z, cx: (o.o[0] + o.o[2]) / 2, cy: (o.o[1] + o.o[3]) / 2 - 20 });

  const aller = (o) => {
    if (vers) return;
    lueur = { x: (o.o[0] + o.o[2]) / 2, y: (o.o[1] + o.o[3]) / 2, r: Math.max(o.o[2] - o.o[0], o.o[3] - o.o[1]) * 0.62, t: 0 };
    BU.dire('verre', {});
    if (!BU.lieux[o.id]) return;                       /* pas encore là : un souffle de lumière, c'est tout */
    vers = { o, t: 0, de: Object.assign({}, S), a: sur(o, o.id === 'geantes' ? 1.9 : 2.5) }; dernier = o;
    BU.aller(o.id, { apres: 0.75, fondu: 0.6, sinon: () => { vers = null; retour = { t: 0, de: Object.assign({}, S) }; } });
  };

  BU.lieux.etabli = {
    images: { etabli: 'images/etabli.webp' }, bouton: false, kMax: 1.5, lMax: 1600,
    programmes() {
      pI = BU.programme('établi', null, `in vec2 vUv;out vec4 o;uniform sampler2D uImg;uniform vec4 uV,uL;uniform vec2 uE;
        void main(){vec2 p=vec2(vUv.x,1.-vUv.y)*uE;vec2 q=(p-uV.xy)/uV.z;vec3 c=texture(uImg,q/vec2(${LI}.,${HI}.)).rgb;
          if(uL.w>0.){vec2 d=(q-uL.xy)/uL.z;float a=exp(-dot(d,d)*1.6)*uL.w;c+=vec3(1.,.72,.34)*a*(.22+c*1.1);}
          o=vec4(c,1.);}`);
      pB = BU.programme('établi bulle', `uniform vec4 uB;uniform vec2 uE;out vec2 vQ;out vec2 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q*1.03;vP=uB.xy+vQ*uB.z;gl_Position=vec4(vP.x/uE.x*2.-1.,1.-vP.y/uE.y*2.,0.,1.);}`,
        `in vec2 vQ,vP;out vec4 o;uniform vec4 uB,uClip,uV;uniform float uT,uA;uniform sampler2D uImg;${BU.film.GLSL}${BU.peau.BRUIT}
        float epais(vec3 n,float g){vec3 w=vec3(bruit(n*1.7+g+uT*.05),bruit(n*1.9-g+uT*.04),bruit(n*1.5+g*2.-uT*.03));vec3 m=n+w*.85;
          float v=bruit(m*2.3+vec3(0.,uT*.03,g));return 330.-n.y*230.+v*190.+bruit(m*5.+g)*60.;}
        void main(){vec2 q=vQ;float r2=dot(q,q),fw=fwidth(r2),cov=clamp((1.-r2)/fw+.5,0.,1.);
          if(uClip.z>0.){float u=(vP.x-uClip.x)/uClip.z,bas=uClip.y+uClip.w*sqrt(max(0.,1.-u*u));cov*=smoothstep(0.,26.*uV.z,bas-vP.y);
            /* l'anneau peint reste tel quel : le film s'efface le long de son trait */
            vec2 e=(vP-uClip.xy)/uClip.zw;float k=max(length(e),1e-3),dist=(k-1.)/length(e/(k*uClip.zw));cov*=smoothstep(3.*uV.z,11.*uV.z,abs(dist));}
          if(cov<=0.)discard;float z=sqrt(max(1.-r2,.0004));vec3 n1=vec3(q.x,-q.y,z),n2=vec3(q.x,-q.y,-z);vec3 d=vec3(0.,0.,-1.);
          float c=z;vec3 R1=reflectance(epais(n1,uB.w),c),R2=reflectance(epais(n2,uB.w+7.),c);float g=.10+.90*smoothstep(.05,.65,c),pr=2.5/uB.z;
          vec3 L=g*(R1*cielNet(reflect(d,n1),pr)+(1.-R1)*R2*cielNet(reflect(d,-n2),pr));L*=.62;L=L/(1.+L*1.1);
          /* la lumière s'ajoute en linéaire au décor peint qu'on voit au travers : on rend l'écart */
          vec3 f=texture(uImg,(vP-uV.xy)/uV.z/vec2(${LI}.,${HI}.)).rgb;
          vec3 s=pow(pow(f,vec3(2.2))+L,vec3(.4545));o=vec4((s-f)*cov*uA,0.);}`);
    },
    async preparer() { await BU.ciel(); tex = BU.images.texture(BU.images.etabli, { brut: true }); for (let i = 0; i < 4; i++) bulles.push(neuve(i)); },
    entrer() {
      vers = null; lueur = null; S = repos(); retour = null;
      if (dernier) { S = sur(dernier, 1.7); retour = { t: 0, de: Object.assign({}, S) }; }
    },
    doigt(phase, d) {
      if (phase !== 'leve' || vers || d.duree > 600 || Math.hypot(d.x - d.x0, d.y - d.y0) > 24) return;
      const V = vue(), x = (d.x - V.x) / V.k, y = (d.y - V.y) / V.k;
      for (const b of bulles) if (!b.mort && b.att <= 0 && Math.hypot(x - b.x, y - b.y) < Math.max(b.r, 24 / V.k)) { b.mort = 2 + h() * 3; BU.dire('eclat', { r: b.r / 25, x: BU.borne(d.x / BU.ecran.l * 2 - 1, -1, 1), grande: false }); return; }
      if (Math.hypot(x - ANNEAU.x, y - (ANNEAU.y - 120)) < ANNEAU.r) return aller(OBJETS[2]);
      for (const o of OBJETS) if (x >= o.t[0] && x <= o.t[2] && y >= o.t[1] && y <= o.t[3]) return aller(o);
    },
    simuler(dt) {
      for (let i = 0; i < bulles.length; i++) {
        const b = bulles[i];
        if (b.mort) { if ((b.mort -= dt) <= 0) bulles[i] = neuve(0); continue; }
        if (b.att > 0) { b.att -= dt; continue; }
        b.age += dt; b.x += (b.vx + 9 * Math.sin(b.age * 0.6 + b.g)) * dt; b.y += (b.vy + 6 * Math.cos(b.age * 0.8 + b.g)) * dt;
        if (b.y < 60 || b.x < 250 || b.x > 1340) bulles[i] = Object.assign(neuve(0), { y: 400 + h() * 120 });
      }
    },
    dessiner(dt, tv) {
      t = tv; const gl = BU.gl, E = BU.ecran, ease = (x) => x * x * (3 - 2 * x);
      if (vers) { vers.t += dt; const u = ease(Math.min(1, vers.t / 0.9)); S = { z: BU.melange(vers.de.z, vers.a.z, u), cx: BU.melange(vers.de.cx, vers.a.cx, u), cy: BU.melange(vers.de.cy, vers.a.cy, u) }; }
      else if (retour) { retour.t += dt; const u = ease(Math.min(1, retour.t / 0.7)), a = repos(); S = { z: BU.melange(retour.de.z, a.z, u), cx: BU.melange(retour.de.cx, a.cx, u), cy: BU.melange(retour.de.cy, a.cy, u) }; if (retour.t >= 0.7) retour = null; }
      const V = vue();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, BU.canevas.width, BU.canevas.height); gl.disable(gl.BLEND);
      let l = 0; if (lueur) { lueur.t += dt; l = Math.min(1, lueur.t / 0.12) * Math.exp(-lueur.t * 1.9) * 0.9; if (lueur.t > 2.5) lueur = null; }
      pI.utiliser().tex('uImg', 0, tex).f('uV', V.x, V.y, V.k, 0).f('uE', E.l, E.h).f('uL', lueur ? lueur.x : 0, lueur ? lueur.y : 0, lueur ? lueur.r : 1, l); BU.plein();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pB.utiliser(); pB.tex('uImg', 0, tex).f('uV', V.x, V.y, V.k, 0); BU.film.tour = 0; BU.film.gain = 1.3; BU.film.lier(pB, 1, 0); gl.bindVertexArray(BU.vide);
      const dessin = (x, y, r, g, a, clip) => { pB.f('uB', x * V.k + V.x, y * V.k + V.y, r * V.k, g).f('uE', E.l, E.h).f('uT', tv).f('uA', a).f('uClip', ...(clip || [0, 0, 0, 0])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const respire = 1 + 0.012 * Math.sin(tv * 1.7), R = ANNEAU.r * respire, cy = ANNEAU.y - Math.sqrt(R * R - ANNEAU.a * ANNEAU.a);
      dessin(ANNEAU.x, cy, R, 3, 1, [ANNEAU.x * V.k + V.x, ANNEAU.y * V.k + V.y, ANNEAU.a * V.k, ANNEAU.b * V.k]);
      for (const b of bulles) if (!b.mort && b.att <= 0) dessin(b.x, b.y, b.r * (1 + 0.03 * Math.sin(tv * 3 + b.g)), b.g, Math.min(1, b.age * 2));
      gl.disable(gl.BLEND);
    },
    essai: { OBJETS, ecran: (x, y) => { const V = vue(); return { x: x * V.k + V.x, y: y * V.k + V.y }; } }
  };
})(window);
