/* La peau du ciel · ce qu'il y a dans les bulles : fumée, gigognes, et soi-même.
   Extension du lieu « bulle » : un bouton rond choisit ce que contient la prochaine (rien, fumée, bulles gigognes) ;
   pincer sur la grande jusqu'à sa peau la traverse sans la crever ; dedans, glisser regarde autour, toucher la crève, pincer dans l'autre sens ressort.
   BU.habitees.fumee / volute : dessin d'un petit nuage dans une boule, appelés par bu-bulles-rendu. */
(function (racine) {
  'use strict';
  const BU = racine.BU, H = BU.habitees = { dedans: false, genre: 'air' }; let gl, pF = null, bruit = null;
  /* bruit en volume qui se répète, trois canaux indépendants (déviation) + un (densité), fait une fois */
  const faireBruit = () => {
    const N = 40, r = BU.hasard(77), d = new Uint8Array(N * N * N * 4), oct = [[5, 0.62], [10, 0.27], [20, 0.11]], l = (t) => t * t * (3 - 2 * t), m = BU.melange;
    for (let c = 0; c < 4; c++) { const gr = oct.map(([n]) => Float32Array.from({ length: n * n * n }, () => r()));
      for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let o = 0; o < 3; o++) { const n = oct[o][0], g = gr[o], fx = x / N * n, fy = y / N * n, fz = z / N * n, i = fx | 0, j = fy | 0, k = fz | 0, u = l(fx - i), v = l(fy - j), w = l(fz - k), i1 = (i + 1) % n, j0 = j * n, j1 = ((j + 1) % n) * n, k0 = k * n * n, k1 = ((k + 1) % n) * n * n; s += oct[o][1] * m(m(m(g[k0 + j0 + i], g[k0 + j0 + i1], u), m(g[k0 + j1 + i], g[k0 + j1 + i1], u), v), m(m(g[k1 + j0 + i], g[k1 + j0 + i1], u), m(g[k1 + j1 + i], g[k1 + j1 + i1], u), v), w); } d[((z * N + y) * N + x) * 4 + c] = s * 255; } }
    bruit = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, bruit); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  };
  H.programmes = () => {
    if (pF) return; gl = BU.gl;
    /* un nuage dans une boule de rayon 1 : quelques pas le long du regard ; libre (uL > 0), il garde sa rondeur un instant, puis monte en volute et se défait */
    pF = BU.programme('fumée', `uniform mat4 uVP;uniform vec3 uOeil,uH;uniform vec4 uC;uniform float uBord;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=uC.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=uC.w*uBord;R*=d/sqrt(max(d*d-R*R,1.));vP=uC.xyz+(a*q.x+b*q.y)*R;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP;out vec4 o;precision highp sampler3D;uniform sampler3D uBr;uniform vec3 uOeil;uniform vec4 uC;uniform float uBord,uL,uT,uG,uS,uN,uDe;
      float dens(vec3 p,out float li){
        float r2=dot(p,p);vec3 q=p;if(uL>0.){q.y=(p.y-.10*uL)/(1.+.75*uL);q.xz/=1.+.16*uL;q.x+=.10*uL*sin(p.y*2.1+uG);q.z+=.10*uL*cos(p.y*1.7+uG);}
        float R2=dot(q,q);if(R2>1.5){li=0.;return 0.;}
        /* grand tourbillon : le cœur tourne plus vite que le bord ; un second, couché, le retourne lentement */
        float a=uS*(uT*.34+2.6*(1.-min(length(q.xz),1.))),c=cos(a),s=sin(a);q.xz=vec2(q.x*c-q.z*s,q.x*s+q.z*c);float a2=.9*sin(uT*.13+uG)+1.5*(1.-R2)*uS,c2=cos(a2),s2=sin(a2);q.xy=vec2(q.x*c2-q.y*s2,q.x*s2+q.y*c2);
        vec3 w=texture(uBr,q*.33+uG+vec3(0.,-uT*.012,0.)).rgb-.5;float n=texture(uBr,q*vec3(.62,.95,.62)+w*(.85+.25*uL)+uG*.37).a;
        float seuil=.41+.055*uL+.16*smoothstep(.2,1.4,p.y+.4);float de=smoothstep(seuil-.035*min(uL,1.),seuil+.17+.09*min(uL,1.),n);
        float bord=uL>0.?1.-smoothstep(.72-.12*min(uL,3.),1.28,R2+(n-.5)*1.4*min(uL,1.)):1.-smoothstep(.90,1.0,r2);li=clamp(.5+.5*dot(normalize(p+1e-3),vec3(-.70,.48,.30))-(n-.5)*1.6,0.,1.);return de*bord;}
      void main(){vec3 d=normalize(vP-uOeil),oc=(uOeil-uC.xyz)/uC.w;float t=-dot(oc,d);vec3 m=oc+d*t;float q=uBord*uBord-dot(m,m);if(q<=0.)discard;float k=sqrt(q),pas=2.*k/uN,j=.38+.24*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 L=vec3(0.);float T=1.;
        for(float i=0.;i<uN;i++){float li;float e=dens(m+d*(-k+pas*(i+j)),li);if(e<.004)continue;float a=1.-exp(-e*pas*uDe);vec3 c=mix(vec3(.10,.17,.30),vec3(1.35,.96,.60),li*li)+vec3(.05,.07,.10);L+=T*a*c;T*=1.-a;if(T<.04)break;}
        o=vec4(L,1.-T);}`);
  };
  const boule = (C, x, y, z, r, bord, libre, g, sens, pas, de, tv) => {
    if (!bruit) faireBruit(); pF.utiliser(); BU.rendu.camera(pF, C); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, bruit); pF.i('uBr', 0);
    pF.f('uC', x, y, z, r).f('uBord', bord).f('uL', libre).f('uT', tv + g).f('uG', g % 17).f('uS', sens).f('uN', pas).f('uDe', de); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  H.fumee = (C, b, x, y, z, tv) => boule(C, x, y, z, b.r * 0.985, 1, 0, b.fumee.g, b.fumee.sens, b.r > 6 ? 5 : BU.qualite && BU.qualite.niveau === 2 ? 10 : BU.qualite && BU.qualite.niveau === 0 ? 6 : 8, 3.4 * Math.min(1, b.age * 1.2), tv);
  H.volute = (C, v, tv) => boule(C, v.x, v.y, v.z, v.r, 1.25 + 0.42 * Math.min(v.t, 5), Math.max(1e-3, v.t * 0.9), v.g, v.sens, BU.qualite && BU.qualite.niveau === 0 ? 8 : 15, 3.4 * Math.pow(Math.max(0, 1 - v.t / 6), 1.6), tv);
  H.preparer = () => { if (!bruit) faireBruit(); };

  /* ======================== l'extension du lieu « bulle » ======================== */
  const L = BU.lieux && BU.lieux.bulle; if (!L || !L.extensions) return;
  const ICONES = { air: '<circle cx="12" cy="12" r="8"/><path d="M8 9c1-1.600 2-2.300 4-2.500"/>', fumee: '<circle cx="12" cy="12" r="8"/><path d="M8 15c-1-3 2-3 3-1s4 1 3-2-4-2-3-4 3-1 4 0"/>', poupees: '<circle cx="12" cy="12" r="8.500"/><circle cx="11.500" cy="13" r="5"/><circle cx="12" cy="13.500" r="2"/>' }, SUITE = { air: 'fumee', fumee: 'poupees', poupees: 'air' };
  const cam = () => L.contexte.cam; let voyage = null, serre = 0, rec = 0; const champ0 = 0.55;
  const grande = () => { const g = BU.bulles.grande; return g && g.fixe && BU.bulles.liste.includes(g) ? g : null; };
  const frisson = (f) => { const g = grande(), h = Math.random; if (!g) return; for (let i = 0; i < 6; i++) g.Qv[i] += (h() - 0.5) * 6 * f; g.Qv[1] += 2.4 * f; g.Qv[0] -= 1.2 * f; g.Qv[2] -= 1.2 * f; };
  const etouffer = (oui) => BU.dire('etouffe', { oui });
  H.entrer = () => { if (H.dedans || voyage || !grande()) return false; const c = cam(); voyage = { sens: 1, t: 0, d0: c.but.dist, g0: c.but.tangage, passe: false }; return true; };
  H.sortir = (vite) => { if (!H.dedans && !(voyage && voyage.sens > 0)) return; const c = cam(); voyage = { sens: -1, t: 0, d0: c.dist, g0: c.but.tangage, passe: false, vite: !!vite }; H.dedans = false; };
  const FIN = 0.9, DUREE = 1.5;
  L.extensions.push({
    /* après chaque image : on prépare la suivante */
    dessiner(C, dt) {
      const c = cam(), g = grande(); if (!c) return;
      if ((H.dedans || (voyage && voyage.sens > 0)) && !g) H.sortir(true);                    /* crevée autour de soi */
      if (voyage) {
        const v = voyage; v.t = Math.min(1, v.t + Math.min(dt, 0.1) / (v.vite ? 1.1 : DUREE)); const e = BU.lisse(0, 1, v.t); c.min = 0.5;
        if (v.sens > 0) { c.but.dist = c.dist = BU.melange(v.d0, FIN, e); c.but.tangage = BU.melange(v.g0, -0.32, e); c.bas = -1.25; c.haut = 1.1; }
        else { c.but.dist = c.dist = BU.melange(v.d0, 33, e); c.but.tangage = BU.melange(v.g0, 0.105, e); }
        c.champ = BU.melange(champ0, 1.02, v.sens > 0 ? e : 1 - e); BU.rendu.dedans = v.sens > 0 ? BU.lisse(0.5, 1, v.t) : 1 - BU.lisse(0, 0.6, v.t);
        if (!v.passe && (v.sens > 0) === (c.dist < 8.4)) { v.passe = true; frisson(v.sens > 0 ? 1 : 0.7); etouffer(v.sens > 0); }
        if (v.t >= 1) { H.dedans = v.sens > 0; if (v.sens < 0) { c.min = 17; c.bas = -0.22; c.haut = 0.62; } voyage = null; }
      }
      const P = BU.peau, but = H.dedans ? 1.25 : 0.7; P.agitation += (but - P.agitation) * Math.min(1, dt * 0.6); P.vie += ((H.dedans ? 1.18 : 1) - P.vie) * Math.min(1, dt * 0.4);
    },
    pince(k) {
      const c = cam(); if (voyage) return true;
      if (H.dedans) { if (k < 1) { rec += 1 - k; if (rec > 0.16) { rec = 0; H.sortir(); } } else rec = Math.max(0, rec - (k - 1)); return true; }
      /* contre la peau et l'on pince encore : elle cède sans se rompre */
      if (k > 1 && grande() && c.but.dist <= c.min + 0.2) { serre += k - 1; const g = grande(); g.Qv[0] += (k - 1) * 2; g.Qv[1] -= (k - 1) * 2; if (serre > 0.18) { serre = 0; H.entrer(); } return true; }
      if (k < 1) serre = 0; return false;
    },
    doigt(phase, d) {
      if (!H.dedans && !voyage) return false; const c = cam();
      if (phase === 'bouge') { if (Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.vu = true; if (d.vu) { const k = c.champ / BU.ecran.h * 1.15; c.but.lacet += d.dx * k; c.but.tangage -= d.dy * k; } }
      else if (phase === 'leve' && !d.vu && d.duree < 420 && H.dedans) {
        const g = grande(), C = L.contexte.C; if (g) { const r = L.contexte.rayon(d.x, d.y), o = [C.o[0] - g.x, C.o[1] - g.y, C.o[2] - g.z], h = o[0] * r[0] + o[1] * r[1] + o[2] * r[2], q = h * h - (o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - g.r * g.r), t = -h + Math.sqrt(Math.max(0, q)); L.contexte.eclater(g, o.map((v, i) => (v + r[i] * t) / g.r)); }
      }
      return true;
    },
    sortir() { const c = cam(); if (!c) return; if (H.dedans || voyage) { etouffer(false); H.dedans = false; voyage = null; Object.assign(c, { champ: champ0, min: 17, bas: -0.22, haut: 0.62, dist: 41, tangage: 0.105 }); c.but.dist = 41; c.but.tangage = 0.105; BU.rendu.dedans = 0; } BU.peau.agitation = 0.7; BU.peau.vie = 1; },
    get outil() { return { id: 'contenu-' + H.genre, nom: 'Dans la prochaine bulle', icone: ICONES[H.genre], action() { H.genre = SUITE[H.genre]; const B = BU.bulles; B.prochain = H.genre === 'air' ? null : H.genre; if (B.prochain && B.liste.length < B.max) B.volee(B.prochain); }, actif: () => H.genre !== 'air' }; }
  });
  const prog0 = L.programmes, prep0 = L.preparer; L.programmes = function () { prog0.call(this); H.programmes(); }; L.preparer = async function () { await prep0.call(this); H.preparer(); };
  L.mesures.push({ nom: 'dedans', faire() { const B = BU.bulles; if (!grande()) B.poserGrande(9.2); H.entrer(); } }, { nom: 'fumée et gigognes', faire() { L.extensions.forEach((x) => x.sortir && x.sortir()); for (let i = 0; i < 4; i++) BU.bulles.volee(i % 2 ? 'fumee' : 'poupees'); } });
})(typeof window !== 'undefined' ? window : globalThis);
