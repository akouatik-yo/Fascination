/* Astéria — les mondes de roche et de glace vus de près (Mercure, Vénus, Mars et ses lunes, Cérès, lunes des géantes, Pluton et Charon).
   Chaque astre est un GLOBE.terrain (asteria-globe.js) ; ses cartes arrivent au premier regard : asteria-roches-donnees-<id>.js.
   Données réelles et parts reconstituées : voir la note en tête de chaque fichier de données ; `incertain` ci-dessous les rappelle.
   Autour du terrain : nuages de Vénus et brume de Titan qui s'effacent en approchant, panaches d'Io, d'Encélade et de Triton. */
const ROCHES = (() => {
  "use strict";
  /* bruit fin lu dans le volume du grain (déjà lié), à des échelles fixes ; il s'efface quand il devient plus petit que le pixel */
  const MOTIFS = `
vec3 repere(vec3 N){return vec3(dot(N,vec3(.36,.48,-.8)),dot(N,vec3(-.8,.6,0.)),dot(N,vec3(.48,.64,.6)));}
float motif(vec3 q,float f,float fp){return mix(.5,textureLod(uGrain,q*f,0.).r,1.-smoothstep(.35,1.4,fp*f*14.));}
vec2 double2(float v,float l){float a=abs(v-.5);return vec2(1.-smoothstep(l*.25,l*.7,abs(a-l)),1.-smoothstep(l*.15,l*.55,a));}`;
  const LIGNES = (() => {
    let s = 4242; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const u = () => { const z = r() * 2 - 1, t = r() * 6.2832, c = Math.sqrt(1 - z * z); return [c * Math.cos(t), z, c * Math.sin(t)]; };
    const tab = (nom, l) => "const vec3 " + nom + "[24]=vec3[24](" + l.map((v) => "vec3(" + v.map((x) => x.toFixed(4)).join(",") + ")").join(",") + ");";
    const P = [], C = [];
    for (let i = 0; i < 24; i++) { const p = u(); let c = u(); const d = p[0] * c[0] + p[1] * c[1] + p[2] * c[2]; c = c.map((x, k) => x - d * p[k]); const l = Math.hypot(...c); P.push(p); C.push(c.map((x) => x / l)); }
    return "\n" + tab("LP", P) + "\n" + tab("LC", C);
  })();
  const APAISE = `float lu=dot(alb,vec3(.3,.59,.11));alb=max(mix(alb,vec3(lu),(1.-smoothstep(.0002,.0012,fp))*.3),0.);`;
  /* r : rayon (km) ; h : relief maximal (m) ; le reste passe tel quel à GLOBE.terrain */
  const AIR_MARS = { couleur: [0.6, 0.36, 0.3], soir: [0.22, 0.4, 0.8], epaisseur: 0.0045, force: 0.32, brume: 0.5 };
  const roche = { photometrie: "poudre", exposition: 0.66, ambiance: [0.055, 0.055, 0.06], ombre: 0.8, grain: { genre: "crateres", force: 0.22 } };
  const glace = { photometrie: "poudre", exposition: 0.62, ambiance: [0.055, 0.058, 0.07], ombre: 0.8, grain: { genre: "crateres", force: 0.16 } };
  const ASTRES = {
    mars: { r: 3389.5, h: 24000, exageration: 8, air: AIR_MARS, ambiance: [0.12, 0.075, 0.055], exposition: 0.86, grain: { genre: "mixte", force: 0.22 },
      glsl: { matiere: `
  // glace des calottes : claire, un peu bleutée, elle accroche la lumière ; ailleurs le grain fonce les creux (sables sombres)
  float glaceM=smoothstep(.34,.6,dot(alb,vec3(.3,.6,.1)))*smoothstep(1.0,1.2,abs(lat));
  alb=mix(alb*(1.+rug*.24),alb*vec3(.96,1.,1.07),glaceM);eclat=.22*glaceM;mat=.32;
  alb*=1.+creux*.1;
  // sur les parois raides la carte s'étire en coulures : on revient à la roche rouille
  alb=mix(alb,vec3(.25,.095,.042)*(1.+rug*.5),smoothstep(.06,.4,pente)*.6);
  float lu=dot(alb,vec3(.3,.59,.11));alb=max(mix(alb,vec3(lu)*vec3(1.35,.9,.66),(1.-smoothstep(.0002,.0014,fp))*.45),0.);` } },
    mercury: { r: 2440, h: 8000, exageration: 4.5, ...roche, exposition: 0.58, incertain: false },
    venus: { r: 6051.8, h: 12000, exageration: 14, air: { couleur: [0.92, 0.66, 0.34], soir: [0.85, 0.36, 0.12], epaisseur: 0.009, force: 0.5, brume: 0.18 },
      ambiance: [0.3, 0.19, 0.1], exposition: 0.95, grain: { genre: "lave", force: 0.13 },
      glsl: { entete: MOTIFS, matiere: APAISE + `
  // ni érosion ni petits cratères : coulées, rides serrées et fractures
  vec3 q=repere(N);
  float tor=motif(q+.4,6.,fp)-.5;
  float co=smoothstep(.45,.78,motif(q+tor*.12,5.,fp)),fr=double2(motif(q.yzx+tor*.05,17.,fp),.03).y;
  alb*=mix(.9,1.12,co)*(1.-.14*fr)*(1.+rug*.16);` } },
    io: { r: 1821.6, h: 18000, exageration: 5, ...roche, exposition: 0.72, incertain: true, grain: { genre: "lave", force: 0.12 },
      glsl: { entete: MOTIFS, matiere: APAISE + `
  // aucun cratère d'impact sur Io : coulées de lave sombres, givre de soufre clair, caldeiras au fond noir cerclé
  vec3 q=repere(N);
  float c1=motif(q,3.1,fp),c2=motif(q+.37,11.,fp),c3=motif(q+.71,37.,fp);
  float coulee=smoothstep(.6,.66,c2+(c1-.5)*.5);
  alb=mix(alb,alb*vec3(.72,.55,.42),coulee*.6);
  alb=mix(alb,vec3(.86,.78,.42),smoothstep(.64,.74,c1+(c3-.5)*.4)*.35);
  float fond=c2+(c3-.5)*.3,loin=smoothstep(.52,.38,c1);
  alb=mix(alb,vec3(.8,.76,.5),smoothstep(.4,.3,fond)*loin*.35);
  float trou=smoothstep(.275,.225,fond)*loin;
  alb=mix(alb,vec3(.07,.045,.03)*(.6+1.4*c3),trou*.92);
  alb=mix(alb,vec3(.55,.22,.04),(1.-smoothstep(.0,.025,abs(fond-.27)))*.45*loin);
  alb*=1.+(c3-.5)*.3+rug*.1;` } },
    europa: { r: 1560.8, h: 500, exageration: 3.5, ...glace, exposition: 0.66, incertain: true, grain: { genre: "glace", force: 0.14 },
      glsl: { entete: MOTIFS + LIGNES, matiere: APAISE + `
  // glace très lisse : longues lignes doubles en arcs de cercle (deux bourrelets clairs, un sillon brun), chaos par plaques
  vec3 q=repere(N);
  float tor=motif(q+.19,5.,fp)-.5;
  vec3 M2=normalize(N+vec3(tor,-tor*.7,.5*tor)*.03);
  float pres=smoothstep(.0022,.0006,fp);                                  // de près : glace unie sous les lignes, la carte est trop grosse
  if(pres>0.)alb=mix(alb,pow(textureLod(uTeinte,N,3.).rgb,vec3(2.2))*vec3(.96,1.,1.05),pres*.75);
  float brun=0.,clair=0.,c5=motif(q+.27,140.,fp)-.5,fin=(g3.r-.5)*.8;vec3 pli=vec3(0.);
  for(int i=0;i<24;i++){
    float large=i<6?.0065:(i<14?.003:.0013);
    float sg=dot(M2,LP[i])+(c5*.9+fin*.4)*large*.5,d=abs(sg),vis=smoothstep(.2,.55,dot(M2,LC[i]))*min(1.,large/max(fp,1e-6)*1.6),aa=fp*1.1;
    brun=max(brun,(1.-smoothstep(large*.35,large*.55+aa,d))*vis);
    brun=max(brun,(1.-smoothstep(large,large*3.+aa,d))*vis*.28);
    clair=max(clair,(1.-smoothstep(large*.16,large*.32+aa,abs(d-large*.85)))*vis);
    float x=(d-large*.8)/(large*.42);if(abs(x)<2.&&i<14){pli+=LP[i]*(sign(sg)*x*exp(-x*x)*vis);}
    if(i>=14){float d2=abs(dot(M2.zxy,LP[i])+c5*.0012);brun=max(brun,(1.-smoothstep(.0002,.0006+aa,d2))*vis*.55*smoothstep(.0022,.0008,fp));}
  }
  n=normalize(n+(pli-N*dot(pli,N))*.8*smoothstep(.0035,.0012,fp));
  brun*=clamp(.85+c5*1.1+fin*.8,0.,1.2);clair*=clamp(.9+fin*1.4,0.,1.);
  alb=mix(alb,vec3(.18,.07,.038),brun*.72);
  alb=mix(alb,vec3(.72,.75,.78),clair*.6);
  float ch=smoothstep(.1,.22,tor),c3=.5+rug*.5;
  alb=mix(alb,alb*vec3(.8,.64,.52)*(1.+(c3-.5)*1.3),ch*.65);
  alb*=1.+(c3-.5)*.1+rug*.06;eclat=.12*smoothstep(.3,.6,alb.g);mat=.4;` } },
    ganymede: { r: 2634, h: 3000, exageration: 12, ...glace, incertain: true },
    callisto: { r: 2410, h: 4000, exageration: 8, ...glace, exposition: 0.72, incertain: true },
    pluto: { r: 1188, h: 6000, exageration: 5, ...glace, grain: { genre: "bruit", force: 0.18 }, glsl: { entete: MOTIFS, matiere: APAISE + `
  // glaces d'azote : polygones de convection sur la plaine claire, sol piqué ailleurs
  vec3 q=repere(N);
  float clair=smoothstep(.34,.55,dot(alb,vec3(.3,.6,.1)));
  float tor=motif(q+.2,9.,fp)-.5;
  float p=double2(motif(q+tor*.03,13.,fp),.035).y*clair;
  float c3=motif(q+.6,60.,fp);
  alb*=(1.-.2*p)*(1.+(c3-.5)*.35*(1.-clair*.6)+rug*.16);` }, air: { couleur: [0.42, 0.55, 0.85], soir: [0.3, 0.42, 0.8], epaisseur: 0.018, force: 0.5, brume: 0.12 },
      ambiance: [0.012, 0.014, 0.022], exposition: 0.78, incertain: true },
    charon: { r: 606, h: 7000, exageration: 3.5, ...glace, incertain: true },
    ceres: { r: 469.7, h: 9000, exageration: 2.2, ...roche, exposition: 0.8 },
    titan: { r: 2574.7, h: 1500, exageration: 20, air: { couleur: [0.86, 0.56, 0.22], soir: [0.55, 0.3, 0.16], epaisseur: 0.022, force: 0.9, brume: 0.9 },
      ambiance: [0.3, 0.2, 0.09], exposition: 0.95, grain: { genre: "sable", force: 0.14 }, incertain: true },
    mimas: { r: 198, h: 6000, exageration: 2.4, ...glace, incertain: true },
    enceladus: { r: 252, h: 2000, exageration: 1.8, ...glace, exposition: 0.56, grain: { genre: "glace", force: 0.16 },
      glsl: { matiere: "alb*=1.+rug*.07;eclat=.18;mat=.36;" } },
    tethys: { r: 531, h: 6000, exageration: 3, ...glace, incertain: true },
    dione: { r: 561, h: 3500, exageration: 4, ...glace, incertain: true },
    rhea: { r: 763, h: 3500, exageration: 4.5, ...glace, incertain: true },
    iapetus: { r: 735, h: 12000, exageration: 2.4, ...glace, incertain: true },
    miranda: { r: 236, h: 9000, exageration: 1.5, ...glace, incertain: true },
    ariel: { r: 579, h: 3000, exageration: 4, ...glace, incertain: true },
    umbriel: { r: 585, h: 3000, exageration: 4, ...glace, exposition: 0.7, incertain: true },
    titania: { r: 789, h: 3000, exageration: 5, ...glace, incertain: true },
    oberon: { r: 761, h: 3000, exageration: 5, ...glace, incertain: true },
    triton: { r: 1353, h: 1200, exageration: 12, ...glace, incertain: true, grain: { genre: "glace", force: 0.12 },
      air: { couleur: [0.45, 0.55, 0.75], soir: [0.6, 0.5, 0.55], epaisseur: 0.012, force: 0.25, brume: 0.1 }, glsl: { matiere: "alb*=1.+rug*.14;eclat=.1;mat=.45;" } },
    phobos: { r: 11.1, h: 4500, exageration: 1, souplesse: 1, ...roche, incertain: false, grain: { genre: "crateres", force: 0.26 } },
    deimos: { r: 6.2, h: 2200, exageration: 1, souplesse: 1, ...roche, incertain: true, grain: { genre: "crateres", force: 0.14 } },
  };

  const chargements = {};
  function donnees(id) {
    if (GLOBE.donnees[id]) return GLOBE.donnees[id];
    const nom = "asteria-roches-donnees-" + id + ".js";
    const p = typeof chargerDonnees === "function" ? chargerDonnees(nom) : (chargements[id] ||= new Promise((ok, non) => {
      const s = document.createElement("script");
      s.src = (ROCHES.base || "") + nom; s.onload = ok; s.onerror = () => { delete chargements[id]; non(new Error("données absentes : " + nom)); };
      document.head.append(s);
    }));
    return p.then(() => GLOBE.donnees[id]);
  }

  /* ───────────── voiles : nuages de Vénus, brume haute de Titan. Ils s'effacent en approchant, le sol (radar) apparaît. ───────────── */
  let volume = null;
  function bruitVolume() {
    if (volume) return volume;
    const n = 48, d = new Uint8Array(n * n * n), g = 8, T = new Float32Array(g * g * g * 2);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < T.length; i++) T[i] = r();
    const L = (t) => t * t * (3 - 2 * t);
    const val = (x, y, z, m, dec) => {
      const i = x | 0, j = y | 0, k = z | 0, a = L(x - i), b = L(y - j), c = L(z - k);
      const at = (p, q, u) => T[dec + ((u % m) * m + (q % m)) * m + (p % m)];
      const l = (q, u) => at(i, q, u) + (at(i + 1, q, u) - at(i, q, u)) * a;
      const p0 = l(j, k) + (l(j + 1, k) - l(j, k)) * b, p1 = l(j, k + 1) + (l(j + 1, k + 1) - l(j, k + 1)) * b;
      return p0 + (p1 - p0) * c;
    };
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
      d[(z * n + y) * n + x] = 255 * (0.66 * val(x * 4 / n, y * 4 / n, z * 4 / n, 4, 0) + 0.34 * val(x * 8 / n, y * 8 / n, z * 8 / n, 8, g * g * g));
    volume = new THREE.Data3DTexture(d, n, n, n);
    volume.format = THREE.RedFormat; volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping;
    volume.minFilter = volume.magFilter = THREE.LinearFilter; volume.needsUpdate = true;
    return volume;
  }
  const VOILE_S = `out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const VOILE_P = `precision highp float;precision highp sampler3D;in vec3 vP;out vec4 sortie;
uniform sampler3D uB;uniform vec3 uCam,uSoleil,uC1,uC2,uC3,uLimbe;uniform float uT,uOpac,uFondu,uBandes,uContraste,uY,uBord;
void main(){
  vec3 N=normalize(vP),V=normalize(uCam-vP);
  float mu=dot(N,uSoleil),nv=abs(dot(N,V));
  // bandes entraînées : la rotation est plus rapide à l'équateur (Vénus : « super-rotation »)
  float a=uT*.014*(1.-.55*N.y*N.y)+ uBandes*.9*N.y*N.y;
  float c=cos(a),s=sin(a);vec3 q=vec3(c*N.x-s*N.z,N.y,s*N.x+c*N.z);
  vec3 w=vec3(texture(uB,q*.55+.13).r,texture(uB,q*.55+.71).r,texture(uB,q*.55+.37).r)-.5;
  float f=texture(uB,(q+w*.55)*vec3(.8,2.6,.8)).r,g=texture(uB,(q+w*.3)*vec3(2.3,6.,2.3)+uT*.002).r;
  float v=clamp(.5+((f-.5)*1.15+(g-.5)*.5)*uContraste,0.,1.);
  vec3 col=mix(uC1,uC2,smoothstep(.15,.6,v));col=mix(col,uC3,smoothstep(.55,.95,v));
  col=mix(col,uC3*.96,smoothstep(.62,.95,abs(N.y))*.5);
  float jour=smoothstep(-.22,.45,mu);
  col*=(.06+.94*jour*(.45+.55*max(mu,0.)))*(.62+.38*pow(nv,.35));
  col=mix(col,uLimbe,pow(1.-nv,3.)*smoothstep(-.15,.3,mu));
  col+=vec3(.55,.2,.06)*exp(-mu*mu*26.)*.16;                       // crépuscule roux
  float y=abs(N.y)-.4*smoothstep(-.7,1.,cos(atan(q.z,q.x))),bande=exp(-y*y*38.)*(.55+.45*cos(atan(q.z,q.x)*.5));
  col*=1.-uY*bande*(.6+.8*g);
  float al=clamp(uOpac+(1.-uOpac)*pow(1.-nv,2.2),0.,1.)*smoothstep(0.,uBord,nv)*uFondu;
  sortie=vec4(col,al);
}`;
  function voile(M, p) {
    const U = { uB: { value: bruitVolume() }, uCam: { value: new THREE.Vector3() }, uSoleil: { value: new THREE.Vector3(1, 0, 0) }, uT: { value: 0 },
      uOpac: { value: 1 }, uFondu: { value: 1 }, uBandes: { value: p.bandes }, uContraste: { value: p.contraste }, uY: { value: p.y || 0 }, uBord: { value: p.bord || 0.12 },
      uC1: { value: new THREE.Vector3(...p.c1) }, uC2: { value: new THREE.Vector3(...p.c2) }, uC3: { value: new THREE.Vector3(...p.c3) }, uLimbe: { value: new THREE.Vector3(...p.limbe) } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.rayon, 96, 64), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U,
      vertexShader: VOILE_S, fragmentShader: VOILE_P, transparent: true, depthWrite: false }));
    m.renderOrder = 4; m.frustumCulled = false;
    return { objet: m, majour(e, cam, soleil) {
      U.uCam.value.copy(cam); U.uSoleil.value.copy(soleil); U.uT.value = e.t || 0; U.uFondu.value = e.fondu ?? 1;
      const alt = Math.max(0, cam.length() - 1), k = Math.min(1, Math.max(0, (alt - p.bas) / (p.haut - p.bas)));
      U.uOpac.value = p.reste + (1 - p.reste) * k * k * (3 - 2 * k);
      m.visible = cam.length() > p.rayon * 1.002 || U.uOpac.value > 0.02;
      m.material.side = cam.length() > p.rayon ? THREE.FrontSide : THREE.BackSide;
    } };
  }

  /* ───────────── panaches : ombrelles d'Io (nappes balistiques translucides), jets d'Encélade et de Triton (lames face à la caméra) ───────────── */
  const OMB_S = `uniform vec3 uCam,uSoleil;out vec3 vP,vN;out vec2 vU;out float vL;
void main(){vP=position;vN=normal;vU=uv;
  float l=dot(position,uSoleil);vL=(l<0.)?smoothstep(.99,1.03,length(position-uSoleil*l)):1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const OMB_P = `precision highp float;uniform vec3 uCam,uSoleil,uCoul;uniform float uT,uFondu;in vec3 vP,vN;in vec2 vU;in float vL;out vec4 sortie;
void main(){
  vec3 V=normalize(uCam-vP);
  float bord=1.-abs(dot(normalize(vN),V)),t=vU.y;
  float a=vU.x*6.2832;
  float stries=.72+.14*sin(a*23.+sin(a*7.)*3.)+.14*sin(a*61.-uT*.3+t*9.);
  float grains=.85+.15*sin(t*46.-uT*2.2+sin(a*13.)*4.);
  float k=(.05+.4*pow(bord,2.))*stries*grains*(1.-smoothstep(.55,1.,t))*(.5+.5*smoothstep(0.,.35,t));
  k*=.6+1.6*pow(max(dot(-V,uSoleil),0.),5.);
  sortie=vec4(uCoul*k*vL*uFondu*2.6,1.);
}`;
  function ombrelles(M, p) {
    const pos = [], nor = [], uvs = [], idx = [], N = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), r = new THREE.Vector3(), q = new THREE.Vector3();
    const A = 96, T = 32;
    for (const [lat, lon, haut, portee] of p.sources) {
      GLOBE.direction(lat, lon, N); t1.set(-N.z, 0, N.x).normalize(); t2.crossVectors(N, t1);
      const deb = pos.length / 3;
      for (let j = 0; j <= T; j++) for (let i = 0; i <= A; i++) {
        const a = i / A * Math.PI * 2, t = j / T;
        r.copy(t1).multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a));
        const d = portee * t, h = haut * (1 - t * t);            // enveloppe balistique : sommet au-dessus de la source
        q.copy(N).multiplyScalar(Math.cos(d)).addScaledVector(r, Math.sin(d)).multiplyScalar(1 + h);
        pos.push(q.x, q.y, q.z);
        const dh = -2 * haut * t, l = Math.hypot(dh, portee);
        q.copy(N).multiplyScalar(portee / l).addScaledVector(r, -dh / l); nor.push(q.x, q.y, q.z);
        uvs.push(i / A, t);
      }
      for (let j = 0; j < T; j++) for (let i = 0; i < A; i++) { const k = deb + j * (A + 1) + i; idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    return nappe(g, OMB_S, OMB_P, p.couleur);
  }
  const JET_S = `uniform vec3 uCam,uSoleil;attribute vec3 base,dir;attribute vec4 p;out vec3 vA;
void main(){
  float a=position.y,x=position.x,L=p.x,l=p.y;
  vec3 c=base+dir*a*L;
  vec3 cote=normalize(cross(dir,uCam-c));
  vec3 q=c+cote*x*(l+a*l*5.);
  float s=dot(q,uSoleil);float jour=(s<0.)?smoothstep(.985,1.03,length(q-uSoleil*s)):1.;
  float avant=max(dot(normalize(q-uCam),uSoleil),0.);
  vA=vec3(x,a,jour*(.55+2.4*pow(avant,5.))*p.z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
}`;
  const JET_P = `precision highp float;uniform vec3 uCoul;uniform float uT,uFondu;in vec3 vA;out vec4 sortie;
void main(){
  float a=vA.y,k=exp(-vA.x*vA.x*5.)*(1.-abs(vA.x));
  k*=pow(1.-a,1.5)*smoothstep(0.,.03,a)*(.8+.2*sin(a*38.-uT*3.+vA.z*40.));
  sortie=vec4(uCoul*k*vA.z*uFondu*3.4,1.);
}`;
  function jets(M, p) {
    const base = [], dir = [], par = [], pos = [], idx = [], N = new THREE.Vector3(), N2 = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), w = new THREE.Vector3();
    let s = 12345; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let n = 0;
    for (const [lat0, lon0, lat1, lon1, nb, L, larg, force] of p.raies) {
      GLOBE.direction(lat0, lon0, N); GLOBE.direction(lat1, lon1, N2);
      for (let i = 0; i < nb; i++) {
        const b = N.clone().lerp(N2, (i + r() * 0.8) / nb).normalize();
        t1.set(-b.z, 0, b.x).normalize(); t2.crossVectors(b, t1);
        w.copy(b).addScaledVector(t1, (r() - 0.5) * p.ouverture).addScaledVector(t2, (r() - 0.5) * p.ouverture).normalize();
        if (p.vent) w.addScaledVector(t1, p.vent * 0.2).normalize();
        const long = L * (0.35 + r() * r() * 1.1), lg = larg * (0.6 + r()), f = force * (0.4 + r() * 0.9);
        for (const [x, y] of [[-1, 0], [1, 0], [-1, 0.34], [1, 0.34], [-1, 0.67], [1, 0.67], [-1, 1], [1, 1]]) { pos.push(x, y, 0); base.push(b.x, b.y, b.z); dir.push(w.x, w.y, w.z); par.push(long, lg, f, 0); }
        for (let j = 0; j < 3; j++) { const k = n + j * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        n += 8;
      }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("base", new THREE.Float32BufferAttribute(base, 3));
    g.setAttribute("dir", new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute("p", new THREE.Float32BufferAttribute(par, 4));
    return nappe(g, JET_S, JET_P, p.couleur);
  }
  function nappe(g, vs, fs, couleur) {
    const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSoleil: { value: new THREE.Vector3(1, 0, 0) }, uCoul: { value: new THREE.Vector3(...couleur) }, uFondu: { value: 1 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: vs, fragmentShader: fs,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.renderOrder = 5; m.frustumCulled = false;
    return { objet: m, majour(e, cam, soleil) { U.uCam.value.copy(cam); U.uSoleil.value.copy(soleil); U.uT.value = e.t || 0; U.uFondu.value = e.fondu ?? 1; } };
  }

  const AUTOUR = {
    venus: (M) => [voile(M, { rayon: 1.026, bas: 0.12, haut: 1.3, reste: 0.04, bandes: 2.4, contraste: 0.55, y: 0.13, bord: 0.1,
      c1: [0.83, 0.73, 0.52], c2: [0.9, 0.82, 0.62], c3: [0.95, 0.89, 0.72], limbe: [0.9, 0.87, 0.76] })],
    titan: (M) => [voile(M, { rayon: 1.06, bas: 0.14, haut: 1.5, reste: 0.1, bandes: 0.6, contraste: 0.28, bord: 0.42,
      c1: [0.77, 0.54, 0.18], c2: [0.88, 0.66, 0.25], c3: [0.94, 0.74, 0.33], limbe: [0.64, 0.5, 0.4] })],
    /* [lat, lon, hauteur (rayons), portée (radians)] : Pele, Loki, Prométhée, Tvashtar */
    io: (M) => [ombrelles(M, { couleur: [0.56, 0.66, 0.88], sources: [[-19, 104, 0.16, 0.34], [13, 51, 0.07, 0.13], [-2, -154, 0.055, 0.1], [62, -123, 0.19, 0.3]] }),
      jets(M, { couleur: [0.2, 0.25, 0.36], ouverture: 0.1, raies: [[-19, 104, -19.4, 104.4, 7, 0.14, 0.007, 0.7], [62, -123, 62.4, -122, 7, 0.17, 0.008, 0.7], [-2, -154, -2.3, -153.6, 5, 0.05, 0.003, 0.7]] })],
    /* les quatre « rayures de tigre » du pôle sud : [lat0, lon0, lat1, lon1, jets, longueur, largeur, force] */
    enceladus: (M) => [jets(M, { couleur: [0.5, 0.6, 0.72], ouverture: 0.22, raies: [
      [-74, 30, -83, -140, 46, 0.62, 0.006, 0.5], [-72, 60, -84, -165, 46, 0.75, 0.006, 0.5], [-76, 5, -82, -110, 38, 0.5, 0.006, 0.45], [-73, 85, -82, 175, 38, 0.55, 0.006, 0.45],
      [-78, 40, -86, -120, 16, 0.95, 0.022, 0.16]] })],
    triton: (M) => [jets(M, { couleur: [0.2, 0.2, 0.23], ouverture: 0.05, vent: 1, raies: [[-50, 10, -50.6, 11, 5, 0.035, 0.002, 1], [-57, -25, -57.5, -24, 4, 0.025, 0.002, 1]] })],
  };

  const moteurs = {};
  for (const [id, a] of Object.entries(ASTRES)) {
    const { r, h, incertain, ...opt } = a;
    const M = GLOBE.terrain({ id, rayonM: r * 1000, hautMax: h, donnees: () => donnees(id), ...opt,
      objets: AUTOUR[id] ? (moteur) => {
        const plus = AUTOUR[id](moteur), groupe = new THREE.Group();
        for (const p of plus) groupe.add(p.objet);
        moteur.objet.add(groupe);
        const q = new THREE.Quaternion(), cam = new THREE.Vector3(), soleil = new THREE.Vector3();
        moteur.suite = (e) => {
          moteur.objet.updateWorldMatrix(true, false);
          cam.setFromMatrixPosition((e.camera || e.cam).matrixWorld); moteur.objet.worldToLocal(cam);
          soleil.copy(e.soleil).applyQuaternion(moteur.objet.getWorldQuaternion(q).invert()).normalize();
          for (const p of plus) p.majour(e, cam, soleil);
        };
        moteur.surOubli = () => { moteur.objet.remove(groupe); for (const p of plus) { p.objet.geometry.dispose(); p.objet.material.dispose(); } moteur.suite = null; };
      } : undefined });
    M.incertain = !!incertain;
    moteurs[id] = M;
    GLOBE.offrir(id, M);
  }

  return { base: "", astres: ASTRES, moteurs, brancher: (r) => GLOBE.brancher(r), ids: Object.keys(ASTRES) };
})();
