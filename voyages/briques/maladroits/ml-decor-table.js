/* Les maladroits — ml-decor-table.js : la table de bois, la lumière de fin d'après-midi, le fond flou, la poussière, les traces.
 *  ML.decors.table(THREE, sc) → { groupe, lumiere (uniformes partagés), pas(t, dt, cam), taches(i, x, z, l, p, haut), trace(x, z, l, force), bouffee(x, y, z, force), ruban(bool), sol(terrain), detruire }
 *  `ML.decors[id]` : tout autre décor (le salon) suit la même forme ; `sc` donne { rendu, textures(nom) → promesse, qualite }.
 *  La table suit la caméra : elle n'a pas de bout. Ses planches, ses joints et le mètre ruban sont dessinés en coordonnées du monde (1 cm = 1 cm). */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  ML.decors = ML.decors || {};

  const BRUIT = `
    float mlH(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float mlB(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mlH(i),mlH(i+vec2(1,0)),f.x),mix(mlH(i+vec2(0,1)),mlH(i+vec2(1,1)),f.x),f.y); }`;
  ML.GLSL_BRUIT = BRUIT;

  // une petite pièce pour les reflets : fenêtre à carreaux à gauche, murs bruns, table chaude dessous
  function environnement(T, rendu) {
    const s = new T.Scene(), mk = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide });
    const boite = new T.Mesh(new T.BoxGeometry(20, 12, 20), [mk(0x5a3a22, 0.55), mk(0x6b4526, 0.7), mk(0x4a3a2c, 0.8), mk(0x8a4e22, 0.62), mk(0x4c3624, 0.62), mk(0x3a2a1c, 0.35)]);
    boite.material.forEach((m) => { m.side = T.BackSide; }); s.add(boite);
    const pan = (x, y, z, l, h, ry, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), mk(c, k)); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) pan(-6.4 + i * 1.75, 2.2 + j * 1.75, 6.6 + i * 1.4, 1.75, 1.5, -0.82 + Math.PI, 0xffd9a0, 15);
    pan(-9.6, 1.5, -3, 5, 5, Math.PI / 2, 0xffa040, 3.2);           // la fenêtre du fond, derrière à gauche
    pan(8, 1.8, 4, 3, 4, -Math.PI / 2 - 0.4, 0x9a6a40, 1.1);        // un mur clair renvoie un peu de jour à droite
    pan(0, 3.4, 9.6, 12, 4, Math.PI, 0x6a5a4c, 0.9);
    const p = new T.PMREMGenerator(rendu), rt = p.fromScene(s, 0.012, 0.1, 60);
    s.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); p.dispose();
    return rt;
  }
  ML.environnement = environnement;

  // le mètre ruban de couturière : d'un seul tenant, de 60 cm derrière le départ à 340 cm devant (le zéro est sur la ligne de départ)
  const RUBAN0 = -60, RUBAN1 = 340;
  function imageRuban(maxi) {
    const W = Math.min(8192, maxi || 8192), c = document.createElement('canvas'); c.width = W; c.height = 64; const x = c.getContext('2d'), k = W / (RUBAN1 - RUBAN0), X = (cm) => (cm - RUBAN0) * k;
    x.fillStyle = '#d9a63a'; x.fillRect(0, 0, W, 64); x.fillStyle = 'rgba(90,40,10,.55)'; x.fillRect(0, 2, W, 1.5); x.fillRect(0, 60, W, 1.5);
    for (let i = RUBAN0; i <= RUBAN1; i++) { const h = i % 10 === 0 ? 28 : i % 5 === 0 ? 21 : 11; x.fillStyle = i < 0 ? '#7a4a1c' : '#2a1608'; x.fillRect(X(i) - 1, 4, i % 5 === 0 ? 2.6 : 1.6, h); }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '700 ' + Math.round(Math.min(34, k * 4.2)) + 'px Georgia, serif';
    x.fillStyle = '#2a1608'; for (let i = 0; i <= RUBAN1; i += 10) x.fillText(String(i), X(i), 58);
    x.font = '600 ' + Math.round(Math.min(24, k * 3)) + 'px Georgia, serif'; for (let i = 5; i < RUBAN1; i += 10) x.fillText(String(i), X(i), 52);
    x.fillStyle = '#a02818'; x.fillRect(X(0) - 2, 2, 4, 60);
    return c;
  }

  ML.decors.table = function (T, sc) {
    const gr = new T.Group(), jeter = [];
    const L = ML.yeux.lumiereDefaut(T);
    // ——— lumières
    const soleil = new T.DirectionalLight(0xffffff, Math.PI); soleil.color.copy(L.uSoleilC.value); soleil.castShadow = true;
    const om = soleil.shadow; om.mapSize.set(1536, 1536); om.bias = -0.0006; om.normalBias = 0.035; om.radius = 3.2; om.camera.near = 1; om.camera.far = 90;
    gr.add(soleil, soleil.target);
    const contre = new T.DirectionalLight(0xffffff, Math.PI * 0.7); contre.color.copy(L.uContreC.value); gr.add(contre, contre.target);
    const ciel = new T.HemisphereLight(0xffffff, 0xffffff, 1.6); ciel.color.setRGB(0.36, 0.30, 0.26); ciel.groundColor.setRGB(0.46, 0.25, 0.11); gr.add(ciel);

    // ——— la table
    const UT = { uMlFlou: { value: new T.Vector4(0, 9, 1, 0) }, uMlProf: { value: 0 }, uMlPiste: { value: new T.Vector4(0, 8, 0, 0) }, uMlDep2: { value: 1e5 }, uMlFond: { value: new T.Color(0.045, 0.020, 0.008) }, uMlAvant: { value: 20 } };
    const mt = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UT, { uMlSoleil: L.uSoleil, uMlT: { value: mt.userData.tex } }); mt.userData.sh = s;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMlW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvMlW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMlW; uniform sampler2D uMlT; uniform vec4 uMlFlou; uniform vec3 uMlFond; uniform float uMlAvant; uniform vec3 uMlSoleil; uniform float uMlProf; uniform vec4 uMlPiste; uniform float uMlDep2; vec3 mlCire;' + BRUIT)
        .replace('#include <map_fragment>', `
          float mlZ=vMlW.z, mlDist=abs(mlZ-uMlFlou.x), mlF=smoothstep(uMlFlou.y,uMlFlou.y+22.,mlDist)+smoothstep(6.,24.,mlZ-uMlFlou.x)*.8;
          float mlP=floor((mlZ+5.2)/11.5), mlQ=(mlZ+5.2)/11.5-mlP;
          vec2 mlUv=vec2(vMlW.z,vMlW.x)/26.+vec2(mlH(vec2(mlP,3.)),mlH(vec2(mlP,7.))*3.);
          vec3 mlC=texture2D(uMlT,mlUv,mlF*4.5-.4).rgb;
          float mlL=dot(mlC,vec3(.33));
          float mlTon=mlH(vec2(mlP,1.));
          mlC=mix(vec3(mlL),mlC,.28+.22*mlTon)*mix(vec3(.31,.295,.285),vec3(.54,.515,.465),mlTon);
          // le bois a vécu : des zones délavées, des auréoles sombres, quelques coups de couteau
          mlC=mix(mlC,vec3(mlL)*vec3(.60,.59,.55),smoothstep(.52,.84,mlB(vMlW.xz*vec2(.055,.09)+11.))*.65);
          mlC*=1.-.20*smoothstep(.62,.9,mlB(vMlW.xz*.11+31.));
          float mlE=mlB(vec2(vMlW.x*.35,vMlW.z*7.)+5.)*mlB(vec2(vMlW.x*.11,vMlW.z*.4)); mlC*=1.+.55*smoothstep(.50,.66,mlE);
          // joints des planches, usure cirée, une trace de tasse
          float mlJ=smoothstep(0.,.004+mlF*.02,mlQ)*smoothstep(1.,.996-mlF*.02,mlQ);
          mlC*=mix(.18+.3*mlF,1.,mlJ);
          float mlU=mlB(vMlW.xz*vec2(.17,.30)+3.);
          mlC*=.78+.42*mlU;
          vec2 mlT0=vec2(vMlW.x-floor(vMlW.x/61.+.5)*61.-17.,vMlW.z+8.5); float mlA=abs(length(mlT0)-3.7); mlC*=1.-.22*smoothstep(.34,.05,mlA);
          // les pistes : un couloir sur deux un peu plus clair, des filets de craie, la ligne de départ, un repère tous les dix centimètres
          if(uMlPiste.x>0.){ float u=(uMlPiste.z-mlZ)/uMlPiste.y, xr=vMlW.x-(vMlW.x>uMlDep2-7.?uMlDep2:uMlPiste.w); float dedans=step(-.5,u)*(1.-step(uMlPiste.x-.5,u));
            mlC*=1.+dedans*.24*step(.5,mod(floor(u+.5),2.));
            float gr=mlB(vMlW.xz*vec2(11.,17.))*.65+mlB(vMlW.xz*43.)*.35, craie=smoothstep(.16,.55,gr);
            float bord=abs(fract(u)-.5)*uMlPiste.y, dansB=step(-.62,u)*(1.-step(uMlPiste.x-.38,u)), pix=fwidth(vMlW.z)+1e-4;
            float filet=(1.-smoothstep(.06,.06+pix,bord))*dansB*.46;
            float depart=(1.-smoothstep(.24,.24+fwidth(vMlW.x),abs(xr)))*dansB*.95;
            float tiret=(1.-smoothstep(.09,.09+fwidth(vMlW.x),abs(mod(xr+5.,10.)-5.)))*step(5.,abs(xr))*(1.-smoothstep(.6,.6+pix,bord))*dansB*.4;
            filet*=1.-step(uMlDep2-9.,vMlW.x)*(1.-step(uMlDep2-6.,vMlW.x));
            mlC=mix(mlC,vec3(.66,.57,.44),max(max(filet,depart),tiret)*craie); }
          diffuseColor.rgb=mlC;
          float mlRug=.46+.30*(1.-mlU)+.16*(1.-smoothstep(.1,.5,mlL))+.1*mlF;`)
        .replace('#include <normal_fragment_maps>', `
          { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=dFdx(mlL), hy=dFdy(mlL);
            vec3 r1=cross(py,normal), r2=cross(normal,px); float d=dot(px,r1); normal=normalize(abs(d)*normal-sign(d)*(hx*r1+hy*r2)*.035*(1.-min(mlF,1.))*mlJ); }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { // la fenêtre se couche sur la table : des carreaux de lumière, larges et doux
            vec2 q=vec2(vMlW.x+vMlW.z*.62,vMlW.z); float k=1.2+.05*max(0.,-q.y); q.x=q.x-floor((q.x+23.)/46.)*46.; 
            float cx=smoothstep(-12.6-k,-12.6+k,q.x)*(1.-smoothstep(12.6-k,12.6+k,q.x))*(1.-.62*(1.-smoothstep(.35,.35+k,abs(q.x))));
            float cz=smoothstep(-31.+uMlProf-k*3.,-31.+uMlProf+k*3.,q.y)*(1.-smoothstep(5.4-k,5.4+k,q.y))*(1.-.55*(1.-smoothstep(.3,.3+k,abs(q.y+9.2))));
            float c=cx*cz; reflectedLight.directDiffuse*=mix(.62,1.20,c);
            // cire : la pièce s'y reflète un peu, surtout au ras de la table ; le soleil y traîne une lueur
            vec3 v=normalize(vViewPosition), sV=normalize((viewMatrix*vec4(uMlSoleil,0.)).xyz); float nv=clamp(dot(normal,v),0.,1.), fr=.04+.42*pow(1.-nv,4.), br=1.-clamp(mlRug,0.,1.);
            float sp=pow(clamp(dot(normal,normalize(sV+v)),0.,1.),mix(10.,60.,br));
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.050,.036,.026);
            mlCire=(vec3(.34,.20,.10)*fr*(.35+br)+vec3(2.7,1.9,1.1)*sp*br*.10*mix(.4,1.,c))*(1.-.6*mlF*0.)*mlJ; }`)
        .replace('#include <opaque_fragment>', `
          float mlLoin=smoothstep(uMlAvant,uMlAvant+25.,-mlZ);
          outgoingLight+=mlCire; diffuseColor.a=1.-mlLoin;
          outgoingLight*=1.-.72*smoothstep(4.,26.,mlZ);
          #include <opaque_fragment>`);
    };
    mt.customProgramCacheKey = () => 'ml-table';
    const table = new T.Mesh(new T.PlaneGeometry(260, 236, 1, 1), mt); table.rotation.x = -Math.PI / 2; table.position.z = -42; table.receiveShadow = true; table.visible = false; table.renderOrder = -5; gr.add(table); jeter.push(mt, table.geometry);

    // ——— le fond flou
    const mf = new T.ShaderMaterial({
      depthWrite: false, uniforms: { uT: { value: null }, uX: { value: 0 }, uV: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D uT; uniform float uX,uV; void main(){ vec3 c=texture2D(uT,vec2(vU.x+uX,vU.y)).rgb; c=pow(max(c,0.),vec3(1.05))*mix(.0,1.,uV);
        gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
      }`.replace('#include', '\n#include'),
    });
    const fond = new T.Mesh(new T.PlaneGeometry(128, 72), mf); fond.renderOrder = -10; gr.add(fond); jeter.push(mf, fond.geometry);

    // ——— taches d'ombre au contact (multiplient la table)
    const NT = 160, gt = new T.InstancedBufferGeometry(); { const q = new T.PlaneGeometry(2, 2); gt.setAttribute('position', q.attributes.position); gt.setIndex(q.index); }
    const aT = new T.InstancedBufferAttribute(new Float32Array(NT * 4), 4), aF = new T.InstancedBufferAttribute(new Float32Array(NT * 2), 2); aT.setUsage(T.DynamicDrawUsage); aF.setUsage(T.DynamicDrawUsage);
    gt.setAttribute('aT', aT); gt.setAttribute('aF', aF); gt.instanceCount = 0;
    const mo = new T.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec4 aT; attribute vec2 aF; varying vec2 vU; varying vec2 vF; void main(){ vU=position.xy; vF=aF; vec4 w=vec4(aT.x+position.x*aT.z,.012,aT.y+position.y*aT.w,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying vec2 vU; varying vec2 vF; void main(){ float r=length(vU); float a=1.-smoothstep(mix(.62,.0,vF.y),1.,r); a*=a*vF.x; gl_FragColor=vec4(.016,.007,.002,a); }',
    });
    const taches = new T.Mesh(gt, mo); taches.frustumCulled = false; taches.renderOrder = 1; gr.add(taches); jeter.push(gt, mo);

    // ——— traces laissées dans la poussière de la table
    const NR = 90, gs = new T.InstancedBufferGeometry(); gs.setAttribute('position', gt.attributes.position); gs.setIndex(gt.index);
    const aR = new T.InstancedBufferAttribute(new Float32Array(NR * 4), 4), aA = new T.InstancedBufferAttribute(new Float32Array(NR * 2), 2); gs.setAttribute('aT', aR); gs.setAttribute('aF', aA); gs.instanceCount = NR;
    const ms = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTps: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'attribute vec4 aT; attribute vec2 aF; uniform float uTps; varying vec2 vU; varying float vA; varying float vG; void main(){ vU=position.xy; float age=uTps-aF.y; vA=aF.x*(1.-smoothstep(14.,40.,age))*step(.001,aF.x); vG=aT.x; vec4 w=vec4(aT.x+position.x*aT.z,.008,aT.y+position.y*aT.w,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: BRUIT + 'varying vec2 vU; varying float vA; varying float vG; void main(){ float r=length(vU); float b=mlB(vU*vec2(5.,9.)+vG*7.); float a=(1.-smoothstep(.55,1.,r+b*.25)); float lev=smoothstep(.5,.85,r)*(1.-smoothstep(.85,1.05,r)); vec3 c=mix(vec3(.05,.022,.008),vec3(.36,.22,.12),lev*.6); gl_FragColor=vec4(c,(a*.20+lev*.05)*vA*(.5+.5*b)); }',
    });
    const traces = new T.Mesh(gs, ms); traces.frustumCulled = false; gr.add(traces); jeter.push(gs, ms); let ir = 0;

    // ——— traits de craie : le départ, puis un point tous les cinq centimètres, un tiret tous les dix
    const NC = 16, NG = 13, gc = new T.InstancedBufferGeometry(); { const p = [], q = [], I = []; for (let i = 0; i < NG; i++) { const x = i * 5, w = i === 0 ? 0.15 : i % 2 ? 0.10 : 0.06, d = i === 0 ? 2.3 : i % 2 ? 0.10 : 0.55, b = p.length / 3; p.push(x - w, 0, -d, x + w, 0, -d, x + w, 0, d, x - w, 0, d); for (const u of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(u[0], u[1], i); I.push(b, b + 2, b + 1, b, b + 3, b + 2); } gc.setAttribute('position', new T.Float32BufferAttribute(p, 3)); gc.setAttribute('aQ', new T.Float32BufferAttribute(q, 3)); gc.setIndex(I); }
    const aK = new T.InstancedBufferAttribute(new Float32Array(NC * 2), 2); aK.setUsage(T.DynamicDrawUsage); gc.setAttribute('aK', aK); gc.instanceCount = 0;
    const mc = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'attribute vec3 aQ; attribute vec2 aK; varying vec3 vQ; varying vec2 vP; void main(){ vQ=aQ; vec3 p=position+vec3(aK.x,.006,aK.y); vP=p.xz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: BRUIT + 'varying vec3 vQ; varying vec2 vP; void main(){ float b=mlB(vP*vec2(14.,9.))*.6+mlB(vP*31.)*.4; float a=smoothstep(.18,.5,b)*(1.-smoothstep(.7,1.,abs(vQ.x)))*(1.-smoothstep(.85,1.,abs(vQ.y))); gl_FragColor=vec4(.62,.52,.40,a*(vQ.z<.5?.95:.6)); }' });
    const craies = new T.Mesh(gc, mc); craies.frustumCulled = false; gr.add(craies); jeter.push(gc, mc); let nCr = 0;

    // ——— poussière : grains suspendus dans la lumière + bouffées des chocs
    const NP = 64, NB = 120, N = NP + NB, pp = new Float32Array(N * 3), pt = new Float32Array(N * 3), vit = new Float32Array(NB * 4);
    for (let i = 0; i < NP; i++) { pp[i * 3] = (Math.random() - 0.5) * 60; pp[i * 3 + 1] = Math.random() * 20 + 0.6; pp[i * 3 + 2] = -22 + Math.random() * 32; pt[i * 3] = 0.05 + Math.random() * 0.09; pt[i * 3 + 1] = 0.25 + 0.6 * Math.random(); pt[i * 3 + 2] = Math.random() * 6.28; }
    const gp = new T.BufferGeometry(), aP = new T.BufferAttribute(pp, 3), aQ = new T.BufferAttribute(pt, 3); aP.setUsage(T.DynamicDrawUsage); aQ.setUsage(T.DynamicDrawUsage); gp.setAttribute('position', aP); gp.setAttribute('aQ', aQ);
    const mp = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 800 }, uTps: { value: 0 } },
      vertexShader: 'attribute vec3 aQ; uniform float uH,uTps; varying float vA; varying float vM; void main(){ vec4 v=viewMatrix*vec4(position,1.); float s=aQ.x*uH*projectionMatrix[1][1]*.5/-v.z*2.; vM=step(aQ.x,.16); vA=aQ.y*(vM>.5?(.45+.55*sin(uTps*.7+aQ.z*3.)):1.)*smoothstep(0.,1.6,s); gl_PointSize=clamp(max(s,1.5),0.,220.); gl_Position=projectionMatrix*v; if(aQ.y<=.001) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: 'varying float vA; varying float vM; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); a*=a; vec3 c=vM>.5?vec3(1.,.74,.42):vec3(.60,.42,.26); float k=vA*a*(vM>.5?.5:.36); gl_FragColor=vec4(c*k,vM>.5?0.:k*.7); }',
    });
    const grains = new T.Points(gp, mp); grains.frustumCulled = false; grains.renderOrder = 6; gr.add(grains); jeter.push(gp, mp); let ib = 0;

    // ——— le mètre ruban
    const cr = new T.CanvasTexture(imageRuban(sc.rendu && sc.rendu.capabilities.maxTextureSize)); cr.colorSpace = T.SRGBColorSpace; cr.anisotropy = 8;
    const mr = new T.MeshStandardMaterial({ map: cr, color: 0xb0a898, roughness: 0.8, envMapIntensity: 0.4 }); const grb = new T.PlaneGeometry(RUBAN1 - RUBAN0, 1.9, 220, 1);
    const ruban = new T.Mesh(grb, mr); ruban.rotation.x = -Math.PI / 2; ruban.position.set(0, 0.03, 3.6); ruban.receiveShadow = true; ruban.visible = false; gr.add(ruban); jeter.push(cr, mr, grb); let ruban2 = null;
    { const p = grb.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (RUBAN0 + RUBAN1) / 2; p.setX(i, x); p.setY(i, p.getY(i) + 0.10 * Math.sin(x * 0.11) + 0.04 * Math.sin(x * 0.37)); p.setZ(i, 0.02 * Math.sin(x * 0.5)); } grb.computeBoundingSphere(); }

    const D = {
      groupe: gr, lumiere: L, soleil, table, fond, pret: false, nTaches: 0,
      charger: () => Promise.all([sc.textures('table-chene', true), sc.textures('fond-table', true)]).then(([a, b]) => {
        a.wrapS = a.wrapT = T.RepeatWrapping; mt.userData.tex = a; if (mt.userData.sh) mt.userData.sh.uniforms.uMlT.value = a; table.visible = true;
        b.wrapS = T.MirroredRepeatWrapping; mf.uniforms.uT.value = b; mf.uniforms.uV.value = 1; D.pret = true;
      }),
      // cadre des ombres : le rectangle utile autour de la caméra
      cadre(x, demi, zAv, zAr) {
        const c = om.camera, zc = (zAv + zAr) / 2, ex = demi + 1, r = Math.min(46, Math.hypot(ex, (zAv - zAr) / 2 * 0.8) + 2);
        soleil.target.position.set(x, 1, zc); soleil.position.copy(L.uSoleil.value).multiplyScalar(45).add(soleil.target.position);
        if (Math.abs(c.right - r) > 0.4) { c.left = -r; c.right = r; c.top = r * 0.8; c.bottom = -r * 0.8; c.updateProjectionMatrix(); om.radius = Math.max(1.5, 60 / r * 0.5); }
        contre.target.position.copy(soleil.target.position); contre.position.copy(L.uContre.value).multiplyScalar(40).add(contre.target.position);
      },
      debut() { D.nTaches = 0; nCr = 0; },
      craie(x, z) { if (nCr < NC) aK.setXY(nCr++, x, z); },
      tache(x, z, l, p, haut, f) {
        if (D.nTaches >= NT || haut > 9) return; const i = D.nTaches++, k = Math.exp(-Math.max(0, haut) * 0.62);
        aT.setXYZW(i, x + haut * 0.12, z - haut * 0.10, l * (1.02 + haut * 0.10) + 0.12 + haut * 0.16, p * (1.02 + haut * 0.10) + 0.12 + haut * 0.16); aF.setXY(i, (f == null ? 0.86 : f) * k, Math.min(1, 0.55 + haut * 0.4));
      },
      trace(x, z, l, p, force) { aR.setXYZW(ir, x, z, l, p); aA.setXY(ir, Math.min(1, force), D.t || 0); ir = (ir + 1) % NR; aR.needsUpdate = aA.needsUpdate = true; },
      bouffee(x, y, z, force) {
        const n = Math.min(14, 2 + Math.round(force * 12));
        for (let i = 0; i < n; i++) { const k = NP + ib, a = Math.random() * 6.28, v = (1.5 + 5 * Math.random()) * (0.4 + force); pp[k * 3] = x + Math.cos(a) * 0.4; pp[k * 3 + 1] = y + 0.08; pp[k * 3 + 2] = z + Math.sin(a) * 0.4; vit[ib * 4] = Math.cos(a) * v; vit[ib * 4 + 1] = (0.6 + Math.random() * 1.6) * (0.4 + force); vit[ib * 4 + 2] = Math.sin(a) * v * 0.7; vit[ib * 4 + 3] = 1; pt[k * 3] = 0.3 + 0.5 * Math.random() * (0.6 + force); pt[k * 3 + 1] = 0.3 + 0.4 * force; pt[k * 3 + 2] = a; ib = (ib + 1) % NB; }
      },
      // vu d'en haut, un soleil plus haut : les ombres restent sous les pieds
      soleilHaut(pas, but) { const k = D.hs = but ? Math.min(1, (D.hs || 0) + Math.max(pas, 0.04)) : 0; L.uSoleil.value.set(-0.46 + 0.16 * k, 0.50 + 0.52 * k, 0.73 - 0.2 * k).normalize(); },
      ruban(v, z, x1) {
        ruban.visible = !!v; if (z != null) ruban.position.z = z;
        const deux = !!v && x1 != null; if (deux && !ruban2) { ruban2 = new T.Mesh(grb.clone(), mr); ruban2.rotation.x = -Math.PI / 2; ruban2.position.y = 0.03; ruban2.receiveShadow = true; gr.add(ruban2); jeter.push(ruban2.geometry); }
        const seg = (x) => Math.max(0, Math.min(220, Math.round((x - RUBAN0) / (RUBAN1 - RUBAN0) * 220)));
        ruban.geometry.setDrawRange(0, deux ? seg(x1 - 9) * 6 : Infinity);
        if (ruban2) { ruban2.visible = deux; if (deux) { ruban2.position.x = x1; ruban2.position.z = ruban.position.z; const a = seg(-7); ruban2.geometry.setDrawRange(a * 6, (220 - a) * 6); } }
      },
      // n pistes espacées de `ecart`, la première en z = z0, départ en x = x0 (n = 0 : plus de pistes)
      pistes(n, ecart, z0, x0, x1) { UT.uMlPiste.value.set(n || 0, ecart || 8, z0 || 0, x0 || 0); UT.uMlDep2.value = x1 == null ? 1e5 : x1; },
      // jusqu'où la table doit rester nette et éclairée (z le plus lointain occupé, négatif)
      profondeur(z) { const p = Math.min(0, z + 14); UT.uMlProf.value = p; UT.uMlAvant.value = Math.max(20, -z + 26); },
      flou(z, net) { UT.uMlFlou.value.x = z; UT.uMlFlou.value.y = net; },
      pas(t, dt, cam, vise) {
        D.t = t; ms.uniforms.uTps.value = t; mp.uniforms.uTps.value = t; mp.uniforms.uH.value = sc.hauteurPx();
        table.position.x = vise.x;
        // le fond glisse moins vite que la table (il est loin)
        const zf = -72, dz = cam.position.z - zf; fond.position.set(vise.x, 0, zf);
        const h = 2 * dz * Math.tan(cam.fov * Math.PI / 360), l = h * cam.aspect, ech = Math.max(1, l / 128, h / 80) * 1.22; fond.scale.setScalar(ech); mf.uniforms.uX.value = vise.x * 0.0011 / ech;
        fond.position.y = 72 * ech * (0.5 - 0.41) - 1.0;                               // la ligne de table de l'image tombe derrière la nôtre
        for (let i = 0; i < NP; i++) { pp[i * 3] += (0.35 + 0.3 * Math.sin(t * 0.21 + i)) * dt; pp[i * 3 + 1] += 0.22 * Math.sin(t * 0.3 + i * 1.7) * dt; let q = pp[i * 3] - vise.x; if (q > 32) pp[i * 3] -= 64; else if (q < -32) pp[i * 3] += 64; }
        for (let i = 0; i < NB; i++) { const k = NP + i; if (vit[i * 4 + 3] <= 0) { pt[k * 3 + 1] = 0; continue; } vit[i * 4 + 3] -= dt * 0.75; const f = Math.exp(-dt * 3.2); vit[i * 4] *= f; vit[i * 4 + 2] *= f; vit[i * 4 + 1] = vit[i * 4 + 1] * f + 0.25 * dt; pp[k * 3] += vit[i * 4] * dt; pp[k * 3 + 1] += vit[i * 4 + 1] * dt; pp[k * 3 + 2] += vit[i * 4 + 2] * dt; pt[k * 3] += dt * 0.9; pt[k * 3 + 1] *= Math.exp(-dt * 1.5); }
        aP.needsUpdate = aQ.needsUpdate = true;
        gc.instanceCount = nCr; aK.needsUpdate = true;
        gt.instanceCount = D.nTaches; aT.needsUpdate = aF.needsUpdate = true;
      },
      detruire() { jeter.forEach((o) => o.dispose()); soleil.dispose(); },
    };
    return D;
  };
})(typeof window !== 'undefined' ? window : globalThis);
