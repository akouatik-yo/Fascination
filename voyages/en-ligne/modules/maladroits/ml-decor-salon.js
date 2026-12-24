/* Les maladroits — ml-decor-salon.js : le salon à hauteur de bouton (image seulement ; la physique est dans ml-obstacles.js).
 *  ML.decors.salon(THREE, sc) → même forme que ML.decors.table (il s'appuie sur elle pour les lumières, les ombres de contact et la poussière), plus :
 *    D.terrain(terrain, { pistes, ecart }) : parquet, tapis, rainure ; D.copie(terrain, z, rang) → { groupe, maj(objets, t), detruire } : une copie visible des obstacles
 *    D.appuis([[x, z, rayon, y]…]) : là où les fibres du tapis se couchent (huit au plus) · D.souffle(0..1) : le courant d'air se voit à ses poussières
 *    D.reflet(scene, vedette, dt) : la petite silhouette dans le creux de la cuillère (une vue de plus, 192 px, une image sur deux, seulement de près)
 *  Le mur du fond glisse d'un bout à l'autre du salon pendant la traversée : la commode au départ, la porte et sa lumière à l'arrivée. */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  ML.decors = ML.decors || {};
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, lisse = (a, b, x) => { const u = borne((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const alea = (n) => { let a = n >>> 0 || 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ————————————————————————————————————————————————————————————————— les images peintes ici (papier, cartes, boîtes, règle…)
  function peindre(l, h, f) { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); return c; }
  const grain = (x, l, h, im, a) => { if (!im) return; x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = a; x.drawImage(im, 0, 0, l, h); x.restore(); };
  const vieillir = (x, l, h, r, n) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${90 + r() * 40 | 0},${60 + r() * 20 | 0},30,${0.02 + r() * 0.05})`; x.beginPath(); x.ellipse(r() * l, r() * h, 6 + r() * 40, 4 + r() * 26, r() * 3, 0, TAU); x.fill(); } };
  const DESSINS = {
    enveloppe: (im) => peindre(1024, 512, (x, l, h) => {
      const r = alea(11); x.fillStyle = '#efe2c4'; x.fillRect(0, 0, l, h); grain(x, l, h, im.papier, 0.9);
      // le liseré « par avion »
      const b = 26; for (let i = 0; i < 60; i++) { x.fillStyle = i % 2 ? '#a8402f' : '#33507a'; const u = i * 40; x.save(); x.beginPath(); x.rect(0, 0, l, b); x.rect(0, h - b, l, b); x.clip(); x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 22, 0); x.lineTo(u - 4, b); x.lineTo(u - 26, b); x.fill(); x.beginPath(); x.moveTo(u, h - b); x.lineTo(u + 22, h - b); x.lineTo(u - 4, h); x.lineTo(u - 26, h); x.fill(); x.restore(); }
      // une adresse à la plume, illisible exprès
      x.strokeStyle = '#2b2a4a'; x.lineWidth = 4.2; x.lineCap = 'round'; [[0.36, 0.44, 0.30], [0.36, 0.60, 0.40], [0.36, 0.76, 0.24]].forEach(([X, Y, w], k) => { x.beginPath(); let p = X * l; x.moveTo(p, Y * h); while (p < (X + w) * l) { const d = 7 + r() * 10; x.quadraticCurveTo(p + d * 0.2, Y * h - 12 - r() * 26, p + d * 0.55, Y * h + 2); x.quadraticCurveTo(p + d * 0.8, Y * h + 7, p + d, Y * h - 2); p += d; if (r() < 0.16) { p += 16; x.moveTo(p, Y * h); } } x.stroke(); void k; });
      // le timbre et son cachet
      x.save(); x.translate(l * 0.80, h * 0.13); x.fillStyle = '#f6efe0'; x.fillRect(0, 0, 148, 176); for (let i = 0; i <= 12; i++) for (const [a, c] of [[i * 12.3, 0], [i * 12.3, 176]]) { x.fillStyle = '#d8c9a6'; x.beginPath(); x.arc(a, c, 4, 0, TAU); x.fill(); } for (let i = 0; i <= 14; i++) for (const a of [0, 148]) { x.beginPath(); x.arc(a, i * 12.6, 4, 0, TAU); x.fill(); }
      x.fillStyle = '#3f7a74'; x.fillRect(12, 12, 124, 152); x.fillStyle = '#f0d58a'; x.beginPath(); x.arc(96, 52, 20, 0, TAU); x.fill(); x.fillStyle = '#21413f'; x.beginPath(); x.moveTo(12, 164); x.lineTo(12, 120); x.quadraticCurveTo(50, 84, 84, 122); x.quadraticCurveTo(106, 98, 136, 124); x.lineTo(136, 164); x.fill(); x.restore();
      x.strokeStyle = 'rgba(40,30,30,.6)'; x.lineWidth = 5; for (const q of [66, 50]) { x.beginPath(); x.arc(l * 0.79, h * 0.36, q, 0, TAU); x.stroke(); } for (let i = 0; i < 4; i++) { x.beginPath(); for (let k = 0; k < 18; k++) x.lineTo(l * 0.50 + k * 14, h * (0.24 + i * 0.05) + 7 * Math.sin(k * 0.9)); x.stroke(); }
      vieillir(x, l, h, r, 26);
    }),
    dame: (im) => peindre(512, 340, (x, l, h) => { // couchée : la longueur de la carte suit la marche
      const r = alea(5); x.fillStyle = '#f3e9d2'; x.fillRect(0, 0, l, h); grain(x, l, h, im.papier, 0.7); x.strokeStyle = '#8f3026'; x.lineWidth = 3; x.strokeRect(46, 40, l - 92, h - 80);
      const coeur = (X, Y, s, a) => { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = '#a92f25'; x.beginPath(); x.moveTo(0, s * 0.8); x.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.6, -s, 0, -s * 0.35); x.bezierCurveTo(s * 0.6, -s, s * 1.3, -s * 0.1, 0, s * 0.8); x.fill(); x.restore(); };
      coeur(26, 62, 13, -Math.PI / 2); coeur(l - 26, h - 62, 13, Math.PI / 2); coeur(92, 86, 24, -Math.PI / 2); coeur(l - 92, h - 86, 24, Math.PI / 2);
      x.fillStyle = '#a92f25'; x.font = '700 34px Georgia, serif'; x.save(); x.translate(34, 34); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillText('D', 0, 0); x.restore();
      for (const s of [-1, 1]) { x.save(); x.translate(l / 2, h / 2); x.scale(s, s); x.fillStyle = '#33507a'; x.fillRect(-8, -92, 150, 92); x.fillStyle = '#c9963a'; for (let i = 0; i < 6; i++) x.fillRect(6 + i * 24, -92, 9, 92); x.fillStyle = '#ecd3b0'; x.beginPath(); x.arc(72, -28, 30, 0, TAU); x.fill(); x.fillStyle = '#7a3b1e'; x.beginPath(); x.arc(80, -28, 34, -1.1, 1.1); x.lineTo(74, -28); x.fill(); x.fillStyle = '#2a1a12'; x.beginPath(); x.arc(66, -38, 3, 0, TAU); x.arc(66, -20, 3, 0, TAU); x.fill(); x.fillStyle = '#8f3026'; x.fillRect(-8, -92, 26, 92); x.restore(); }
      vieillir(x, l, h, r, 14);
    }),
    dos: (im) => peindre(512, 340, (x, l, h) => { x.fillStyle = '#f1e6cf'; x.fillRect(0, 0, l, h); x.fillStyle = '#8b2f2a'; x.fillRect(20, 20, l - 40, h - 40); x.strokeStyle = '#efd9b8'; x.lineWidth = 3; for (let i = -12; i < 40; i++) { x.save(); x.beginPath(); x.rect(26, 26, l - 52, h - 52); x.clip(); x.beginPath(); x.moveTo(i * 22, 0); x.lineTo(i * 22 + h, h); x.moveTo(i * 22 + h, 0); x.lineTo(i * 22, h); x.stroke(); x.restore(); } x.lineWidth = 5; x.strokeRect(30, 30, l - 60, h - 60); grain(x, l, h, im.papier, 0.8); vieillir(x, l, h, alea(8), 14); }),
    boite: (im) => peindre(512, 384, (x, l, h) => { const r = alea(3); x.fillStyle = '#c4531f'; x.fillRect(0, 0, l, h); x.fillStyle = '#f0d9a4'; x.fillRect(22, 22, l - 44, h - 44); x.fillStyle = '#1f3d4a'; x.fillRect(34, 34, l - 68, h - 68); x.fillStyle = '#f0c65a'; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; x.beginPath(); x.moveTo(l / 2 + Math.cos(a) * 58, h * 0.42 + Math.sin(a) * 58); x.lineTo(l / 2 + Math.cos(a + 0.07) * 118, h * 0.42 + Math.sin(a + 0.07) * 118); x.lineTo(l / 2 + Math.cos(a + 0.13) * 58, h * 0.42 + Math.sin(a + 0.13) * 58); x.fill(); } x.beginPath(); x.arc(l / 2, h * 0.42, 50, 0, TAU); x.fill(); x.fillStyle = '#1f3d4a'; x.beginPath(); x.arc(l / 2 - 17, h * 0.40, 6, 0, TAU); x.arc(l / 2 + 17, h * 0.40, 6, 0, TAU); x.fill(); x.fillStyle = '#f0d9a4'; x.font = 'italic 700 46px Georgia, serif'; x.textAlign = 'center'; x.fillText('Allumettes', l / 2, h - 58); grain(x, l, h, im.papier, 0.8); vieillir(x, l, h, r, 20); }),
    frottoir: () => peindre(256, 64, (x, l, h) => { x.fillStyle = '#5a2c1c'; x.fillRect(0, 0, l, h); const r = alea(2); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? '#3a1a10' : '#7d4630'; x.fillRect(r() * l, r() * h, 2, 2); } x.strokeStyle = 'rgba(230,190,150,.35)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(r() * l, r() * h); x.lineTo(r() * l, r() * h); x.stroke(); } x.fillStyle = '#d9b97a'; x.fillRect(0, 0, l, 6); x.fillRect(0, h - 6, l, 6); }),
    regle: (im) => peindre(2048, 330, (x, l, h) => { if (im.hetre) { x.save(); x.rotate(Math.PI / 2); for (let i = 0; i < 6; i++) x.drawImage(im.hetre, 0, -(i + 1) * 360, 360, 360); x.restore(); } else { x.fillStyle = '#d9a066'; x.fillRect(0, 0, l, h); } x.fillStyle = 'rgba(120,64,16,.20)'; x.fillRect(0, 0, l, h); const k = l / 26, d = 0.5 * k; x.fillStyle = '#241206'; for (let i = 0; i <= 250; i++) { const X = d + i * k / 10, t = i % 10 === 0 ? 92 : i % 5 === 0 ? 66 : 42; x.fillRect(X - 1.6, h - t, i % 10 === 0 ? 4 : 2.6, t); } x.font = '700 52px Georgia, serif'; x.textAlign = 'center'; for (let i = 0; i <= 25; i++) x.fillText(String(i), d + i * k + (i ? 0 : 14) - (i === 25 ? 14 : 0), h - 106); x.fillStyle = 'rgba(60,20,8,.45)'; x.font = 'italic 40px Georgia, serif'; x.fillText('école primaire', l * 0.5, 66); vieillir(x, l, h, alea(9), 46); }),
    domino: (n) => peindre(128, 256, (x, l, h) => { x.fillStyle = '#efe4cb'; x.fillRect(0, 0, l, h); const r = alea(n + 20); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(150,110,60,${0.03 + 0.05 * r()})`; x.fillRect(r() * l, 0, 1 + r() * 6, h); } x.fillStyle = '#2a1a12'; x.fillRect(12, h / 2 - 3, l - 24, 6); const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }; [n % 6 + 1, (n * 3 + 1) % 6 + 1].forEach((v, k) => { for (const [a, b] of P[v]) { x.fillStyle = '#1c1210'; x.beginPath(); x.arc(l / 2 + a * 34, h * (0.25 + 0.5 * k) + b * 36, 13, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,240,210,.22)'; x.beginPath(); x.arc(l / 2 + a * 34 + 3, h * (0.25 + 0.5 * k) + b * 36 + 4, 8, 0, TAU); x.fill(); } }); }),
    livre: (im) => peindre(512, 384, (x, l, h) => { x.fillStyle = '#22443f'; x.fillRect(0, 0, l, h); x.strokeStyle = '#c69a48'; x.lineWidth = 6; x.strokeRect(26, 26, l - 52, h - 52); x.lineWidth = 2; x.strokeRect(38, 38, l - 76, h - 76); x.fillStyle = '#c69a48'; x.textAlign = 'center'; x.font = 'italic 40px Georgia, serif'; x.fillText('Voyage autour', l / 2, h / 2 - 14); x.fillText('de ma chambre', l / 2, h / 2 + 36); grain(x, l, h, im.lin, 0.6); }),
    tranche: () => peindre(256, 64, (x, l, h) => { x.fillStyle = '#e8d6ae'; x.fillRect(0, 0, l, h); const r = alea(4); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(110,70,30,${0.12 + 0.25 * r()})`; x.beginPath(); const y = r() * h; x.moveTo(0, y); x.lineTo(l, y + r() * 3); x.stroke(); } x.fillStyle = '#22443f'; x.fillRect(0, 0, l, 6); x.fillRect(0, h - 6, l, 6); }),
  };

  ML.decors.salon = function (T, sc) {
    let seau = null; const B = ML.decors.table(T, sc), gr = new T.Group(), jeter = []; gr.add(B.groupe);
    const L = B.lumiere, gardeT = (o) => { jeter.push(o); return o; }, garde = (o) => { (seau || jeter).push(o); return o; }, BRUIT = ML.GLSL_BRUIT;
    const soleil0 = B.soleil.intensity, cS0 = L.uSoleilC.value.clone();
    B.table.visible = false; B.fond.visible = false;
    const U = { uClair: { value: 0 }, uTps: { value: 0 }, uFlou: { value: new T.Vector2(0, 8) }, uTap: { value: [new T.Vector4(1e6, 1e6, 0, 0), new T.Vector4(1e6, 1e6, 0, 0)] }, uBut: { value: 1e6 }, uPis: { value: new T.Vector3(1, 11, 0) }, uSouffle: { value: 0 }, uVent: { value: new T.Vector2(1e6, 1e6) }, uAppui: { value: Array.from({ length: 8 }, () => new T.Vector4(1e6, 0, 1, 0)) }, uSol: L.uSoleil };

    // ————— le parquet : des chevrons cirés, une lame de lumière, la lueur de la porte
    const mp = garde(new T.MeshLambertMaterial({ color: 0xffffff }));
    mp.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uB: { value: mp.userData.t || null } }); mp.userData.sh = s;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uB; uniform vec2 uFlou; uniform vec4 uTap[2]; uniform float uBut,uTps,uSouffle,uClair; uniform vec3 uPis; uniform vec3 uSol; vec3 mlCire; float mlLum; float mlJ;' + BRUIT)
        .replace('#include <map_fragment>', `
          float dz=abs(vW.z-uFlou.x), F=clamp(smoothstep(uFlou.y,uFlou.y+30.,dz)+smoothstep(7.,26.,vW.z-uFlou.x)*.8,0.,1.);
          // chevrons : bandes de 24 cm, lames de 7 cm couchées à 33 degrés, une bande sur deux en miroir
          float ba=vW.z+31., nb=floor(ba/24.), xb=ba-nb*24., s=mod(nb,2.)*2.-1.; float pn=.65, q=vW.x+s*(xb-12.)*pn; float np=floor(q/8.4), fq=q-np*8.4;
          float id=mlH(vec2(np,nb+7.)); vec2 dir=normalize(vec2(-s*pn,1.)); vec2 loc=vec2(dot(vec2(vW.x,vW.z),dir),dot(vec2(vW.x,vW.z),vec2(dir.y,-dir.x)));
          vec2 uv=vec2(loc.y,loc.x)/24.+vec2(id*7.3,id*3.1); vec3 c=texture2D(uB,uv,F*4.5-.6).rgb; mlLum=dot(c,vec3(.33));
          c=mix(vec3(mlLum),c,.62+.2*id)*mix(vec3(.40,.315,.25),vec3(.62,.50,.385),id);
          float px=length(fwidth(vW.xz)); float jo=min(min(fq,8.4-fq)*.84,min(xb,24.-xb)); mlJ=smoothstep(.0,.07+px*.9+F*.25,jo); c*=mix(.16+.42*F,1.,mlJ);
          float us=mlB(vW.xz*vec2(.13,.21)+3.); c*=.80+.36*us; c*=1.-.35*smoothstep(.60,.84,mlB(vW.xz*vec2(.06,.10)+17.));
          c*=1.+.35*smoothstep(.62,.8,mlB(vec2(loc.x*.4,loc.y*9.)))*(1.-F);
          // la rainure du bouton
          float r=abs(vW.x-uBut); c*=mix(1.,.10+.32*smoothstep(.2,1.4,r),1.-smoothstep(1.25,1.45,r)); c*=1.+.4*(smoothstep(1.4,1.5,r)-smoothstep(1.5,1.75,r));
          // la craie du départ
          float cr=smoothstep(.2,.55,mlB(vW.xz*vec2(11.,15.))*.6+mlB(vW.xz*37.)*.4), pi=step(-uPis.z*uPis.y-uPis.y*.5,vW.z)*step(vW.z,uPis.y*.42);
          c=mix(c,vec3(.62,.54,.42),(1.-smoothstep(.16,.16+px,abs(vW.x+5.2)))*cr*pi*.8);
          diffuseColor.rgb=c; float rug=.40+.34*(1.-us)+.1*F;`)
        .replace('#include <normal_fragment_maps>', `
          { vec3 px2=dFdx(-vViewPosition), py2=dFdy(-vViewPosition); float hx=dFdx(mlLum)+dFdx(mlJ)*.12, hy=dFdy(mlLum)+dFdy(mlJ)*.12; vec3 r1=cross(py2,normal), r2=cross(normal,px2); float d=dot(px2,r1); normal=normalize(abs(d)*normal-sign(d)*(hx*r1+hy*r2)*.03*(1.-F)); }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { float u=vW.x+vW.z*.80; float k=1.6+.05*max(0.,-vW.z);
            // la lame de lumière traverse le parquet en biais, coupée par les petits bois de la fenêtre
            float lame=smoothstep(82.-k,82.+k,u)*(1.-smoothstep(121.-k,121.+k,u)); lame*=1.-.75*(1.-smoothstep(.5,.5+k,abs(u-101.)));
            float lame2=smoothstep(188.-k,188.+k,u)*(1.-smoothstep(203.-k,203.+k,u))*.7;
            float ombreF=(1.-smoothstep(10.,38.,vW.x+vW.z*.5*(1.-uClair*2.)))*(1.-uClair);                                                 // sous le fauteuil
            float porte=exp(-pow((vW.x-(uBut<1e5?uBut:350.)-vW.z*.25-14.)/34.,2.))*(.55+.45*smoothstep(-70.,-6.,-vW.z*-1.));
            float c1=mix(.40+uClair*.5,1.75,max(lame,lame2)); c1=mix(c1,1.15,clamp(porte,0.,1.)); c1*=mix(1.,.34,ombreF);
            reflectedLight.directDiffuse*=c1; reflectedLight.indirectDiffuse*=mix(1.,.55,ombreF);
            vec3 v=normalize(vViewPosition), sV=normalize((viewMatrix*vec4(-.35,.5,-.79,0.)).xyz); float nv=clamp(dot(normal,v),0.,1.), fr=.04+.5*pow(1.-nv,4.), br=1.-clamp(rug,0.,1.);
            float sp=pow(clamp(dot(normal,normalize(sV+v)),0.,1.),mix(9.,46.,br));
            // la cire boit la lumière de la pièce : bleu du mur au loin, or de la fenêtre, éclat de la porte
            vec3 piece=mix(vec3(.30,.19,.10),vec3(.10,.14,.15),smoothstep(-10.,-60.,vW.z));
            mlCire=(piece*fr*(.4+br)*mix(1.,.3,ombreF)+vec3(2.6,1.75,.95)*sp*br*.16*mix(.35,1.5,max(lame,porte*.8)))*mlJ; }`)
        .replace('#include <opaque_fragment>', `
          outgoingLight+=mlCire; outgoingLight*=1.-.55*smoothstep(6.,34.,vW.z); outgoingLight=mix(outgoingLight,outgoingLight*vec3(.62,.66,.70),smoothstep(-24.,-74.,vW.z)*.7);
          #include <opaque_fragment>`);
    };
    mp.customProgramCacheKey = () => 'ml-parquet';
    const parquet = new T.Mesh(garde(new T.PlaneGeometry(620, 320)), mp); parquet.rotation.x = -Math.PI / 2; parquet.position.z = 0; parquet.receiveShadow = true; parquet.renderOrder = -5; parquet.visible = false; gr.add(parquet);

    // ————— le mur du fond (image floue), qui glisse au fil de la traversée
    const mf = garde(new T.ShaderMaterial({
      depthWrite: false, uniforms: { uT: { value: null }, uF: { value: new T.Vector4(0, 0, 1, 1) }, uTps: U.uTps, uNoir: { value: 0 }, uSouffle: U.uSouffle },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D uT; uniform vec4 uF; uniform float uTps,uNoir,uSouffle;` + BRUIT + ` void main(){ vec2 p=uF.xy+vU*uF.zw; vec3 c=texture2D(uT,vec2(p.x,clamp(p.y,.012,.985))).rgb;
        // le rayon de poussière respire ; la fente de la porte s'avive quand le vent passe
        float ray=smoothstep(.10,.16,p.x)*(1.-smoothstep(.36,.46,p.x))*smoothstep(.0,.5,p.y); c*=1.+ray*.16*(mlB(vec2(p.x*9.-uTps*.05,p.y*4.+uTps*.07))-.4);
        float fente=smoothstep(.70,.74,p.x)*(1.-smoothstep(.93,.96,p.x))*exp(-abs(p.y-.02)*38.); c+=vec3(1.,.62,.24)*fente*(.35+.5*uSouffle);
        c=mix(c,c*vec3(.30,.24,.2),smoothstep(.90,1.15,p.y)); c*=mix(1.,.42,uNoir); gl_FragColor=vec4(pow(max(c,0.),vec3(1.12))*vec3(1.12,1.2,1.3),1.);
        #include <colorspace_fragment>
      }` }));
    const mur = new T.Mesh(garde(new T.PlaneGeometry(1, 1)), mf); mur.renderOrder = -10; mur.visible = false; gr.add(mur);

    // ————— la lame de lumière dans l'air
    const ml = garde(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTps: U.uTps },
      vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: 'varying vec3 vW; uniform float uTps;' + BRUIT + ` void main(){ float u=vW.x+vW.z*.80+vW.y*.92; float a=smoothstep(80.,88.,u)*(1.-smoothstep(114.,124.,u)); a*=1.-.5*(1.-smoothstep(.5,2.6,abs(u-101.))); float b=smoothstep(186.,191.,u)*(1.-smoothstep(200.,206.,u))*.6; a=max(a,b);
        a*=smoothstep(-.5,3.,vW.y)*(1.-smoothstep(26.,40.,vW.y)); a*=.62+.55*mlB(vec2(u*.10+uTps*.05,vW.y*.09-uTps*.04)); gl_FragColor=vec4(vec3(1.,.70,.36)*a*.15,1.); }` }));
    const lames = new T.Group(); for (const z of [-26, -15, -5.5]) { const m = new T.Mesh(garde(new T.PlaneGeometry(190, 42)), ml); m.position.set(140, 21, z); m.renderOrder = 4; lames.add(m); } gr.add(lames);

    // ————— le dessous du fauteuil : la toile, ses fils, deux pieds tournés à roulette
    const fauteuil = new T.Group(), toile = []; gr.add(fauteuil);
    const mBois = garde(new T.MeshStandardMaterial({ color: 0x8a5a38, roughness: 0.42, envMapIntensity: 0.9 })), mLaiton = garde(new T.MeshStandardMaterial({ color: 0x9a7436, metalness: 0.85, roughness: 0.36 })), mToile = garde(new T.MeshStandardMaterial({ color: 0x3a2416, roughness: 1, side: T.DoubleSide }));
    { const p0 = [[0, 0], [2.1, 0], [2.3, 0.5], [2.2, 1], [2.9, 1.5], [3.4, 2.4], [3.2, 3.2], [2.5, 3.8], [2.4, 4.3], [3.3, 6.2], [4.3, 8.4], [4.7, 10.6], [4.2, 12.4], [3.2, 13.4], [3, 13.9], [4.1, 14.6], [4.5, 15.6], [4, 16.6], [3.6, 17.2], [4.4, 18], [4.4, 26]].map(([x, y]) => new T.Vector2(x, y + 4.4)), p = new T.SplineCurve(p0).getPoints(90), geo = garde(new T.LatheGeometry(p, 40)), roue = garde(new T.CylinderGeometry(2.3, 2.3, 1.7, 30)), moy = garde(new T.CylinderGeometry(0.6, 0.6, 2.5, 16)), eq = garde(new T.BoxGeometry(2.6, 3, 2.5));
      for (const [x, z] of [[33, -15], [-29, -17]]) { const q = new T.Group(), a = new T.Mesh(geo, mBois), b = new T.Mesh(roue, garde(new T.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.5 }))), c = new T.Mesh(moy, mLaiton), d = new T.Mesh(eq, mLaiton); b.rotation.x = c.rotation.x = Math.PI / 2; b.position.set(0.7, 2.3, 0); c.position.set(0.7, 2.3, 0); d.position.set(-0.2, 4, 0); q.add(a, b, c, d); for (const m of q.children) { m.castShadow = true; m.receiveShadow = true; } q.position.set(x, 0, z); fauteuil.add(q); }
      const t = new T.Mesh(garde(new T.PlaneGeometry(74, 44, 24, 10)), mToile), pt = t.geometry.attributes.position; for (let i = 0; i < pt.count; i++) pt.setZ(i, Math.sin(pt.getX(i) * 0.13) * 0.8 + Math.sin(pt.getY(i) * 0.2) * 0.7); t.geometry.computeVertexNormals(); t.rotation.x = Math.PI / 2; t.position.set(-1, 17.4, -8); fauteuil.add(t); toile.push(t);
      // les fils qui pendent au bord de la toile
      const r = alea(31), n = 230, V = [], I = [], C = []; for (let i = 0; i < n; i++) { let x = 36 - r() * 74, z = -30 + r() * 3, y = 17.2; if (i % 3 === 0) { x = 35 + r() * 1.5; z = -30 + r() * 43; } const l = 0.8 + r() * r() * 5.5, w = 0.035 + r() * 0.05; let dx = 0; const b = V.length / 3; for (let k = 0; k < 5; k++) { const u = k / 4; dx += (r() - 0.5) * 0.5; V.push(x + dx - w, y - l * u, z, x + dx + w, y - l * u, z); const e = 0.4 + 0.6 * u; C.push(0.62 * e, 0.36 * e, 0.16 * e, 0.62 * e, 0.36 * e, 0.16 * e); if (k) I.push(b + 2 * k - 2, b + 2 * k - 1, b + 2 * k, b + 2 * k, b + 2 * k - 1, b + 2 * k + 1); } }
      const gf = garde(new T.BufferGeometry()); gf.setAttribute('position', new T.Float32BufferAttribute(V, 3)); gf.setAttribute('color', new T.Float32BufferAttribute(C, 3)); gf.setIndex(I); const fi = new T.Mesh(gf, garde(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); fauteuil.add(fi); toile.push(fi); }

    // ————— le tapis : une dalle de laine au dessin persan, et une forêt de brins par-dessus
    const DESSIN = `vec3 mlPersan(vec2 p, vec4 t){ // p : x, z ; t : x0, x1, haut, poil
        float bx=min(p.x-t.x,t.y-p.x); vec3 rouge=vec3(.165,.018,.014), nuit=vec3(.018,.030,.062), creme=vec3(.36,.27,.165), or=vec3(.25,.115,.026); vec3 c=rouge;
        float m=step(3.,bx)*step(bx,4.); c=mix(c,creme,m); m=step(4.,bx)*step(bx,8.6); c=mix(c,nuit,m);
        vec2 q=vec2(bx-6.3,mod(p.y+3.,6.)-3.); float d=abs(q.x)+abs(q.y)*.9; c=mix(c,or,m*step(d,1.9)); c=mix(c,creme,m*step(d,.8)); m=step(8.6,bx)*step(bx,9.4); c=mix(c,creme,m);
        if(bx>9.4){ vec2 g=vec2(mod(p.x-t.x-9.4,9.)-4.5,mod(p.y+4.5,9.)-4.5); float e=abs(g.x)+abs(g.y); c=mix(c,nuit,step(e,3.3)); c=mix(c,or,step(e,2.3)); c=mix(c,rouge*1.2,step(e,1.3)); c=mix(c,creme,step(abs(e-4.3),.22)); } return c; }`;
    const mt = garde(new T.MeshLambertMaterial({ color: 0xffffff })), NB = 14500;
    const dalle = new T.Group(), foret = new T.Group(), franges = new T.Group(); gr.add(dalle, foret, franges);
    mt.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec4 uTap[2];' + BRUIT + DESSIN).replace('#include <map_fragment>', 'vec4 tp=vW.x<uTap[0].y+1.?uTap[0]:uTap[1]; vec3 c=mlPersan(vW.xz,tp); float n=mlB(vW.xz*vec2(5.,6.)); diffuseColor.rgb=c*(.34+.5*n)*(.55+.7*mlB(vW.xz*14.));').replace('#include <opaque_fragment>', 'outgoingLight*=1.-.7*smoothstep(5.,28.,vW.z);\n#include <opaque_fragment>'); };
    mt.customProgramCacheKey = () => 'ml-dalle';
    const mb = garde(new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }));
    mb.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aI; attribute vec2 aJ; uniform vec4 uTap[2]; uniform vec4 uAppui[8]; uniform float uTps,uSouffle; uniform vec2 uVent; varying vec3 vC; varying float vH;' + BRUIT + DESSIN)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(aI.w)*.35,.9,.45+cos(aI.w)*.2));')
        .replace('#include <begin_vertex>', `
          vec4 tp=aI.x<uTap[0].y+1.?uTap[0]:uTap[1]; float h=position.y, H=aI.z; float ca=cos(aI.w), sa=sin(aI.w);
          vec3 b=vec3(position.x*ca+position.z*sa,0.,-position.x*sa+position.z*ca)*(1.-h*.55)*aJ.x;
          vec2 pl=vec2(cos(aI.w*3.1),sin(aI.w*3.1))*.30*H; pl+=vec2(sin(uTps*1.3+aI.x*.6+aI.y),cos(uTps*1.1+aI.y*.7))*.03; float ecr=1.;
          for(int i=0;i<8;i++){ vec2 d=aI.xy-uAppui[i].xy; float l=length(d), r=uAppui[i].z; float k=(1.-smoothstep(r*.45,r*1.35,l))*(1.-smoothstep(.2,2.2,uAppui[i].w)); pl+=d/max(l,.05)*k*.75*H; ecr=min(ecr,1.-.68*k); }
          float vv=uSouffle*smoothstep(uVent.x-4.,uVent.x,aI.x)*(1.-smoothstep(uVent.y,uVent.y+4.,aI.x)); pl.x-=vv*.5*(1.+.4*sin(uTps*19.+aI.x*2.));
          vec3 transformed=vec3(aI.x,tp.z,aI.y)+b+vec3(pl.x*h*h,H*h*ecr,pl.y*h*h);
          vH=h; vec3 c0=mlPersan(aI.xy,tp); vC=mix(c0,vec3(dot(c0,vec3(.4))),.18)*(.65+.8*aJ.y)*mix(.22,1.6,h*h)+vec3(.030,.018,.010)*h;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vH;').replace('#include <map_fragment>', 'diffuseColor.rgb=vC;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=mix(.45,1.15,vH);').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.6,.3)*pow(vH,4.)*.35;\n#include <opaque_fragment>');
    };
    mb.customProgramCacheKey = () => 'ml-brins';
    const brinGeo = () => { const q = new T.InstancedBufferGeometry(), p = [], I = []; for (let c = 0; c < 2; c++) { const b = p.length / 3, w = 0.115; for (let k = 0; k < 4; k++) { const h = k / 3, x = w * (1 - h * 0.35); c ? p.push(0, h, -x, 0, h, x) : p.push(-x, h, 0, x, h, 0); if (k) I.push(b + 2 * k - 2, b + 2 * k - 1, b + 2 * k, b + 2 * k, b + 2 * k - 1, b + 2 * k + 1); } } q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(I); return q; };
    let gTapis = [];
    const mFrange = garde(new T.MeshStandardMaterial({ color: 0xcdb48a, roughness: 0.95 }));
    function tapis(liste, zAv, zAr, n) {
      for (const o of gTapis) o.dispose(); gTapis = []; for (const q of [dalle, foret, franges]) while (q.children.length) q.remove(q.children[0]);
      liste.slice(0, 2).forEach((t, k) => {
        U.uTap.value[k].set(t.x, t.x + t.l, t.y + t.h, t.poil); const g2 = new T.BoxGeometry(t.l - 0.3, t.h, zAv - zAr); gTapis.push(g2); const m = new T.Mesh(g2, mt); m.position.set(t.x + t.l / 2, t.y + t.h / 2, (zAv + zAr) / 2); m.receiveShadow = true; m.castShadow = true; dalle.add(m);
        const r = alea(77 + k), q = brinGeo(), N = Math.round(n * Math.min(1, t.l / 46)), a = new Float32Array(N * 4), b = new Float32Array(N * 2);
        for (let i = 0; i < N; i++) { const u = r(), z = zAv - (zAv - zAr) * (0.55 * u + 0.45 * u * u); a[i * 4] = t.x + 0.3 + r() * (t.l - 0.6); a[i * 4 + 1] = z; a[i * 4 + 2] = t.poil * (0.95 + 0.75 * r()); a[i * 4 + 3] = r() * TAU; b[i * 2] = 1 + 0.9 * u + 0.5 * r(); b[i * 2 + 1] = r(); }
        q.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); q.setAttribute('aJ', new T.InstancedBufferAttribute(b, 2)); q.instanceCount = Math.round(N * dens); q.userData = { N }; gTapis.push(q); const f = new T.Mesh(q, mb); f.frustumCulled = false; f.receiveShadow = true; f.userData.x = [t.x, t.x + t.l]; foret.add(f);
        // les franges : des mèches nouées, posées sur le parquet
        const gm = new T.InstancedMesh(frangeGeo(), mFrange, 2 * Math.ceil((zAv - zAr) / 0.95)), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), E = new T.Vector3(1, 1, 1), Y = new T.Vector3(0, 1, 0); gTapis.push(gm.geometry); let i = 0;
        for (const s of [-1, 1]) for (let z = zAv - 0.4; z > zAr && i < gm.count; z -= 0.95) { Q.setFromAxisAngle(Y, (s < 0 ? Math.PI : 0) + (r() - 0.5) * 0.7); P.set(s < 0 ? t.x + 0.25 : t.x + t.l - 0.25, 0.16, z + (r() - 0.5) * 0.2); E.setScalar(0.85 + r() * 0.3); gm.setMatrixAt(i++, M.compose(P, Q, E)); } gm.count = i; gm.castShadow = gm.receiveShadow = true; franges.add(gm);
      });
      for (let k = liste.length; k < 2; k++) U.uTap.value[k].set(1e6, 1e6, 0, 0);
    }
    function frangeGeo() { // une torsade qui se défait
      const p = [], I = []; for (let m = 0; m < 3; m++) { const b = p.length / 3, a0 = m / 3 * TAU, S = 9; for (let k = 0; k <= S; k++) { const u = k / S, x = u * 3.1, d = 0.12 + 0.34 * u * u, a = a0 + u * 5 * (1 - u * 0.6), cy = Math.max(-0.06, Math.sin(a) * d * 0.5 + 0.12 * (1 - u)), cz = Math.cos(a) * d + Math.sin(u * 4 + m) * 0.12 * u, w = 0.115 * (1 - 0.45 * u); for (let j = 0; j < 5; j++) { const t = j / 5 * TAU; p.push(x, cy + Math.sin(t) * w, cz + Math.cos(t) * w); if (k) { const j2 = (j + 1) % 5, A = b + (k - 1) * 5, C = b + k * 5; I.push(A + j, C + j, A + j2, A + j2, C + j, C + j2); } } } } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(I); q.computeVertexNormals(); return q; }

    // ————— le vent : des fils de poussière couchés, rasant le sol
    const NV = 90, gv = garde(new T.InstancedBufferGeometry()); { const p = new T.PlaneGeometry(1, 1); gv.setAttribute('position', p.attributes.position); gv.setAttribute('uv', p.attributes.uv); gv.setIndex(p.index); const a = new Float32Array(NV * 4), r = alea(12); for (let i = 0; i < NV; i++) { a[i * 4] = r(); a[i * 4 + 1] = 0.2 + r() * r() * 7.5; a[i * 4 + 2] = -26 + r() * 34; a[i * 4 + 3] = r(); } gv.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); gv.instanceCount = NV; }
    const mv = garde(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTps: U.uTps, uSouffle: U.uSouffle, uVent: U.uVent },
      vertexShader: 'attribute vec4 aI; uniform float uTps,uSouffle; uniform vec2 uVent; varying vec2 vU; varying float vA; void main(){ vU=uv; float l=uVent.y-uVent.x+10., v=38.+26.*aI.w, x=uVent.y+4.-mod(aI.x*l+uTps*v,l); float b=sin((x-uVent.x)*.35+aI.w*20.)*.35; vec3 p=vec3(x+position.x*(2.6+4.*aI.w),aI.y+b+position.y*(.05+.07*aI.w),aI.z); vA=uSouffle*(.35+.65*aI.w)*smoothstep(uVent.x-6.,uVent.x+4.,x)*(1.-smoothstep(uVent.y,uVent.y+4.,x)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'varying vec2 vU; varying float vA; void main(){ float a=smoothstep(0.,.25,vU.x)*pow(1.-vU.x,1.3)*(1.-abs(vU.y-.5)*2.); gl_FragColor=vec4(vec3(1.,.82,.58)*a*vA*.55,1.); }' }));
    const vent = new T.Mesh(gv, mv); vent.frustumCulled = false; vent.renderOrder = 7; vent.visible = false; gr.add(vent);

    // ————————————————————————————————————————————————————————————— les obstacles, en relief
    const mats = {}; const std = (nom, o) => (mats[nom] = garde(new T.MeshStandardMaterial(Object.assign({ roughness: 0.8, envMapIntensity: 0.7 }, o))));
    std('lin', { color: 0xd8cdb8, roughness: 1, side: T.DoubleSide }); std('papier', { roughness: 0.86, side: T.DoubleSide }); std('dame', { roughness: 0.5, side: T.DoubleSide }); std('dos', { roughness: 0.5, side: T.DoubleSide }); std('boite', { roughness: 0.75 }); std('frottoir', { roughness: 0.95 }); std('regle', { roughness: 0.5 }); std('hetre', { color: 0xc98a50, roughness: 0.6 }); std('gomme', { color: 0xc8646c, roughness: 0.78 }); std('ivoire', { color: 0xe2d2ae, roughness: 0.34 }); std('livre', { roughness: 0.7 }); std('tranche', { roughness: 0.9 }); std('carton', { color: 0xb78a58, roughness: 0.9 });
    std('laque', { color: 0x2f6b4a, roughness: 0.28, envMapIntensity: 1 }); std('taille', { color: 0xdca56a, roughness: 0.75 }); std('mine', { color: 0x1c1b1e, roughness: 0.35 }); std('virole', { color: 0xc09a48, metalness: 0.9, roughness: 0.3 }); std('nacre', { color: 0xf2ece2, roughness: 0.2, metalness: 0.05, envMapIntensity: 1.5 }); std('trou', { color: 0x120a06, roughness: 1 }); std('scotch', { color: 0xe8d8a0, transparent: true, opacity: 0.5, roughness: 0.2 });
    // l'argent de la cuillère : la pièce s'y reflète, et la petite silhouette qui approche
    const UR = { uRef: { value: null }, uRefM: { value: new T.Matrix4() }, uRefK: { value: 0 } };
    std('argent', { color: 0xe6e0d4, metalness: 1, roughness: 0.24, envMapIntensity: 3.6, side: T.DoubleSide });
    mats.argent.onBeforeCompile = (s) => { Object.assign(s.uniforms, UR); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uRef; uniform mat4 uRefM; uniform float uRefK;' + BRUIT)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.10*smoothstep(.3,.9,mlB(vW.xz*vec2(.35,.5))),.05,1.);')
      .replace('#include <opaque_fragment>', `if(uRefK>0.){ vec3 nW=inverseTransformDirection(normal,viewMatrix), I=normalize(vW-cameraPosition), R=reflect(I,nW); vec4 q=uRefM*vec4(R,0.); if(q.w>0.){ vec2 u=q.xy/q.w; float b=(1.-smoothstep(.72,1.,abs(u.x)))*(1.-smoothstep(.72,1.,abs(u.y))); vec3 r=texture2D(uRef,u*.5+.5).rgb; outgoingLight=mix(outgoingLight,r*vec3(.98,.93,.86)*1.1,b*uRefK*.82); } }
      #include <opaque_fragment>`); };
    mats.argent.customProgramCacheKey = () => 'ml-argent';
    const ombre = (m) => { m.castShadow = m.receiveShadow = true; return m; };
    const boiteGeo = (l, h, p, b) => { const s = new T.Shape(), r = b || 0.08, x = l / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const q = new T.ExtrudeGeometry(s, { depth: p - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 2, curveSegments: 3 }); q.translate(0, 0, -p / 2 + r); return q; };
    // boîte aux faces peintes : dessus, dessous, avant, arrière, côtés (matières dans l'ordre de three : +x −x +y −y +z −z)
    const boite = (l, h, p, m) => ombre(new T.Mesh(garde(new T.BoxGeometry(l, h, p)), m));

    // une feuille : papier ou carte qui suit des points (x, y), pliée ou courbée ; dessus, dessous et tranche dans le même maillage
    function feuille(n, prof, ep, mat, u0, u1) {
      const S = (n - 1) * 4 + 1, q = new T.BufferGeometry(), p = new Float32Array(S * 6 * 3), no = new Float32Array(S * 6 * 3), uv = new Float32Array(S * 6 * 2), I = [];
      for (let i = 0; i < S; i++) { const u = (u0 || 0) + ((u1 == null ? 1 : u1) - (u0 || 0)) * i / (S - 1); [[u, 1], [u, 0], [u, 1], [u, 0], [u, 0.004], [u, 0.004]].forEach((e, k) => { uv[(i * 6 + k) * 2] = e[0]; uv[(i * 6 + k) * 2 + 1] = e[1]; }); if (i) { const a = (i - 1) * 6, b = i * 6; I.push(a, a + 1, b, b, a + 1, b + 1, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3, a + 4, a + 5, b + 4, b + 4, a + 5, b + 5); } }
      q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('normal', new T.BufferAttribute(no, 3)); q.setAttribute('uv', new T.BufferAttribute(uv, 2)); q.setIndex(I); garde(q); const m = ombre(new T.Mesh(q, mat)); m.frustumCulled = false; const X = new Float32Array(S), Y = new Float32Array(S);
      m.suivre = (pts, raide) => {
        const N = pts.length; for (let i = 0; i < S; i++) { const w = i / (S - 1) * (N - 1), k = Math.min(N - 2, w | 0), f = w - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(N - 1, k + 2)], h = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f), li = (j) => b[j] + (c[j] - b[j]) * f, r = raide || 0; X[i] = li(0) * r + h(0) * (1 - r); Y[i] = li(1) * r + h(1) * (1 - r); }
        for (let i = 0; i < S; i++) { const a = Math.max(0, i - 1), b = Math.min(S - 1, i + 1); let tx = X[b] - X[a], ty = Y[b] - Y[a]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = -ty, ny = tx, e = ep / 2, z = prof / 2; [[1, -z, 0], [1, z, 0], [-1, -z, 0], [-1, z, 0], [1, z, 1], [-1, z, 1]].forEach(([s, zz, c], k) => { const j = (i * 6 + k) * 3; p[j] = X[i] + nx * e * s; p[j + 1] = Y[i] + ny * e * s; p[j + 2] = zz; no[j] = c ? 0 : nx * s; no[j + 1] = c ? 0 : ny * s; no[j + 2] = c; }); }
        q.attributes.position.needsUpdate = q.attributes.normal.needsUpdate = true; if (!q.boundingSphere) q.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
      };
      return m;
    }
    const bouts = (o, l) => { const c = Math.cos(o.a) * l / 2, s = Math.sin(o.a) * l / 2; return [[o.x - c, o.y - s], [o.x + c, o.y + s]]; };
    const noeuds = (lst, l) => { const e = lst.map((o) => bouts(o, l)), r = [e[0][0]]; for (let i = 0; i + 1 < e.length; i++) r.push([(e[i][1][0] + e[i + 1][0][0]) / 2, (e[i][1][1] + e[i + 1][0][1]) / 2]); r.push(e[e.length - 1][1]); return r; };
    const suivre = (m, o, z) => { m.position.set(o.x, o.y, z || 0); m.rotation.z = o.a; };

    const FAIRE = {
      enveloppe(ob, P) { const l = ob.l / 4, f = feuille(5, P.large * 1.25, 0.3, mats.papier), gr2 = new T.Group(); gr2.add(f); return { groupe: gr2, maj: (o) => f.suivre(noeuds(o, l), 0.35) }; },
      crayon(ob, P) { const r = ob.l / 2, L2 = P.large * 1.35, q = new T.Group(), k = new T.Group(), hexa = (a, b, h, s) => garde(new T.CylinderGeometry(a, b, h, s || 6)); q.add(k); const co = new T.Mesh(hexa(r * 1.04, r * 1.04, L2 - 2.6), mats.laque), bo = new T.Mesh(hexa(r * 0.36, r * 1.03, 1.3, 18), mats.taille), mi = new T.Mesh(hexa(0.03, r * 0.36, 0.55, 12), mats.mine), vi = new T.Mesh(hexa(r * 1.03, r * 1.03, 0.9, 20), mats.virole), go = new T.Mesh(hexa(r * 0.96, r * 0.98, 0.9, 20), mats.gomme); bo.position.y = (L2 - 2.6) / 2 + 0.65; mi.position.y = (L2 - 2.6) / 2 + 1.55; vi.position.y = -(L2 - 2.6) / 2 - 0.4; go.position.y = -(L2 - 2.6) / 2 - 1.2; k.add(co, bo, mi, vi, go); k.children.forEach(ombre); k.rotation.x = Math.PI / 2; k.position.z = 0; return { groupe: q, maj: (o) => suivre(q, o[0]) }; },
      cuillere(ob) {
        const G = ML.parcours.galbe, k = ob.l / 24.8, S = 46, R2 = 14, p = [], I = [], uv = [], larg = (x) => { const u = borne(x / 14.2, 0, 1); const cuv = 4.7 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs((x - 7.9) / 5.62), 2.2))); void u; return Math.max(cuv, x > 9 ? 0.62 + 0.55 * lisse(15, 23.5, x) - 0.2 * lisse(23.6, 24.8, x) : 0.5); };
        const haut = (x) => { let i = 0; while (i < G.length - 2 && G[i + 1][0] < x) i++; const a = G[Math.max(0, i - 1)], b = G[i], c = G[i + 1], d = G[Math.min(G.length - 1, i + 2)], f = borne((x - b[0]) / (c[0] - b[0]), 0, 1); return Math.max(0.02, 0.5 * (2 * b[1] + (c[1] - a[1]) * f + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * f * f + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * f * f * f)); };
        const x0 = 2.34, face = (ep) => { const b = p.length / 3; for (let i = 0; i <= S; i++) { const x = x0 + (24.75 - x0) * i / S, w = larg(x), y = haut(x), cu = lisse(2.3, 4.4, x) * (1 - lisse(10.5, 13.2, x)); for (let j = 0; j <= R2; j++) { const v = j / R2 * 2 - 1, bord = Math.pow(Math.abs(v), 2.6); p.push(x * k, (y + (cu * 0.72 - (1 - cu) * 0.22) * bord) * k - ep, v * w * (ep ? 1.0 : 1)); uv.push(i / S, j / R2); if (i && j) { const A = b + (i - 1) * (R2 + 1) + j - 1, C = b + i * (R2 + 1) + j - 1; I.push(...(ep ? [A, C, A + 1, A + 1, C, C + 1] : [A, A + 1, C, C, A + 1, C + 1])); } } } };
        face(0); face(0.13); { const B2 = (S + 1) * (R2 + 1); for (let i = 1; i <= S; i++) for (const j of [0, R2]) { const A = (i - 1) * (R2 + 1) + j, C = i * (R2 + 1) + j; I.push(...(j ? [A, A + B2, C, C, A + B2, C + B2] : [A, C, A + B2, A + B2, C, C + B2])); } }
        const q = garde(new T.BufferGeometry()); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); q.setIndex(I); q.computeVertexNormals(); const m = ombre(new T.Mesh(q, mats.argent)), gr2 = new T.Group(); gr2.add(m);
        // le coin d'un mouchoir, sous le bout de la cuillère : c'est par là qu'on monte
        const li = feuille(5, 8.4, 0.16, mats.lin); li.suivre([[-1.5, 0.05], [0.25, 0.10], [0.95, 0.40], [2, 0.98], [3, 1.02]].map(([x, y]) => [x * k, y * k]), 0.2); gr2.add(li); gr2.position.set(ob.miroir ? ob.x + ob.l : ob.x, ob.y, 0); if (ob.miroir) gr2.rotation.y = Math.PI; return { groupe: gr2, maj() {}, cuillere: true };
      },
      regle(ob, P) { const q = new T.Group(), m = boite(ob.l, 0.42, P.large * 0.62, [mats.hetre, mats.hetre, mats.regle, mats.hetre, mats.hetre, mats.hetre]), gm = ombre(new T.Mesh(garde(boiteGeo(2.5, ob.h - 0.26, 3.4, 0.16)), mats.gomme)); q.add(m, gm); gm.position.set(ob.x + ob.l / 2 + 0.7 * (ob.miroir ? -1 : 1), ob.y + (ob.h - 0.26) / 2, 0); return { groupe: q, maj: (o) => suivre(m, o[0]) }; },
      cartes(ob, P) {
        const q = new T.Group(), h = ob.h, rl = ob.rampe, bl = ob.boite, l = (ob.l - 2 * (rl + bl)) / 4, pr = P.large * 0.72, xb = ob.x + ob.l - rl - bl, e = 0.12;
        for (const [x, s] of [[ob.x + rl + bl / 2, 1], [xb + bl / 2, -1]]) { const b = boite(bl - 0.1, h - 0.1, pr + 1.2, [mats.carton, mats.carton, mats.boite, mats.carton, mats.frottoir, mats.frottoir]); b.position.set(x, ob.y + (h - 0.1) / 2, 0); q.add(b); const c = feuille(3, pr, e, s > 0 ? mats.dos : mats.dame); const A = [ob.x, ob.y + 0.06], C = [ob.x + rl, ob.y + h - 0.02], D2 = [xb + bl, ob.y + h - 0.02], E = [ob.x + ob.l, ob.y + 0.06]; c.suivre(s > 0 ? [A, [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2 + 0.03], C] : [D2, [(D2[0] + E[0]) / 2, (D2[1] + E[1]) / 2 + 0.03], E], 1); q.add(c); }
        const c1 = feuille(3, pr, e, mats.dame), c2 = feuille(3, pr, e, mats.dos), sco = feuille(3, 1.5, 0.05, mats.scotch); q.add(c1, c2, sco); sco.castShadow = false;
        return { groupe: q, maj(o) { const a = noeuds([o[1], o[2]], l), b = noeuds([o[3], o[4]], l); for (const p2 of a) p2[1] += 0.06; for (const p2 of b) p2[1] += 0.06; c1.suivre(a, 0.15); c2.suivre(b, 0.15); sco.visible = !o[0].rompu; if (sco.visible) { const m2 = [(a[2][0] + b[0][0]) / 2, (a[2][1] + b[0][1]) / 2 + 0.09], d = (P2, Q2, t) => [P2[0] + (Q2[0] - P2[0]) * t, P2[1] + (Q2[1] - P2[1]) * t + 0.09]; sco.suivre([d(a[2], a[1], 0.22), m2, d(b[0], b[1], 0.22)], 0.3); } } };
      },
      dominos(ob, P) { const q = new T.Group(), l = []; for (let i = 0; i < ob.nombre; i++) { const m = new T.Group(), c = ombre(new T.Mesh(dominoGeo(ob, P), mats.ivoire)), f = [1, -1].map((s) => { const a = new T.Mesh(garde(new T.PlaneGeometry(P.large * 0.36, ob.h * 0.9)), matDomino(i)); a.rotation.y = s * Math.PI / 2; a.position.x = s * (ob.ep / 2 + 0.008); a.receiveShadow = true; return a; }); m.add(c, ...f); q.add(m); l.push(m); } return { groupe: q, maj: (o) => l.forEach((m, i) => suivre(m, o[i])) }; },
      bouton(ob) { const q = new T.Group(), r = ob.l / 2, s = new T.Shape(); s.absarc(0, 0, r - 0.09, 0, TAU); for (let i = 0; i < 4; i++) { const h = new T.Path(), a = (i + 0.5) / 4 * TAU; h.absarc(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.17, 0, TAU, true); s.holes.push(h); } const c = garde(new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 3, curveSegments: 40 })); c.translate(0, 0, -0.1); { const u = c.attributes.uv, p = c.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / ob.l + 0.5, p.getY(i) / ob.l + 0.5); } const cr = garde(new T.TorusGeometry(r * 0.72, 0.09, 8, 40)); const m = ombre(new T.Mesh(c, mats.nacre)), t = ombre(new T.Mesh(cr, mats.nacre)); t.position.z = 0.19; q.add(m, t); q.rotation.order = 'YXZ'; return { groupe: q, maj: (o) => { suivre(q, o[0]); q.rotation.y = -0.22; }, bouton: q }; },
      support(ob, P) {
        const q = new T.Group(), pr = P.large * (ob.modele === 'livre' ? 1.3 : 0.9); let m;
        if (ob.modele === 'cale') { const s = new T.Shape(), x = ob.l / 2; if (ob.miroir) { s.moveTo(-x, 0); s.lineTo(x, 0); s.lineTo(-x, ob.h); } else { s.moveTo(-x, 0); s.lineTo(x, 0); s.lineTo(x, ob.h); } m = ombre(new T.Mesh(garde(new T.ExtrudeGeometry(s, { depth: pr, bevelEnabled: false })), mats.carton)); m.position.z = -pr / 2; } else { const j = ob.modele === 'livre' ? [mats.livre, mats.tranche, mats.livre, mats.livre, mats.tranche, mats.tranche] : [mats.carton, mats.carton, mats.boite, mats.carton, mats.frottoir, mats.frottoir]; m = boite(ob.l, ob.h, pr, j); m.position.y = ob.h / 2; }
        q.add(m); q.position.set(ob.x + ob.l / 2, ob.y, 0); return { groupe: q, maj() {} };
      },
    };
    const gDom = {}, mDom = {}; const dominoGeo = (ob, P) => { const k = ob.ep + '|' + ob.h + '|' + P.large; return gDom[k] || (gDom[k] = gardeT(boiteGeo(ob.ep - 0.12, ob.h - 0.12, P.large * 0.42, 0.1))); };
    const matDomino = (i) => mDom[i] || (mDom[i] = gardeT(new T.MeshStandardMaterial({ map: canvasTex(DESSINS.domino(i)), roughness: 0.34, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -1 })));
    const grainsV = (v) => { vent.visible = v && U.uVent.value.x < 1e5; return v; };
    const canvasTex = (c) => { const t = gardeT(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

    // ————— la poussière sous le fauteuil et quelques objets perdus au fond (de vraies figurines, sans yeux)
    let dens = 1, terrainActuel = null, noirceur = 0, arrivee = 350, refl = null, nRef = 0; const copies = [];
    const D = Object.assign({}, B, {
      groupe: gr, salon: true,
      charger: () => { const im = {}; const prend = (k, n) => sc.image(n).then((i) => { im[k] = i; }, () => {});
        return Promise.all([sc.textures('table-chene'), sc.textures('salon-mur').catch(() => sc.textures('fond-salon')), sc.textures('mat-nacre'), sc.textures('mat-hetre'), sc.textures('mat-gomme'), sc.textures('mat-carton'), sc.textures('mat-lin').then((t) => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; mats.lin.map = t; mats.lin.needsUpdate = true; }, () => {}), prend('papier', 'mat-papier'), prend('hetre', 'mat-hetre'), prend('lin', 'mat-lin')]).then(([a, b, na, he, go, ca]) => {
          for (const t of [a, na, he, go]) t.wrapS = t.wrapT = T.RepeatWrapping; mp.userData.t = a; if (mp.userData.sh) mp.userData.sh.uniforms.uB.value = a; parquet.visible = true; mf.uniforms.uT.value = b; mur.visible = true;
          const met = (m, t) => { m.map = t; m.needsUpdate = true; }; met(mBois, a); mBois.color.set(0xb98a62); met(mats.nacre, na); met(mats.hetre, he); mats.hetre.color.set(0xc79a66); met(mats.gomme, go); mats.gomme.color.set(0xd89a9a); void ca;
          for (const k of ['dame', 'dos', 'boite', 'frottoir', 'regle', 'livre', 'tranche']) met(mats[k], canvasTex(DESSINS[k](im))); met(mats.papier, canvasTex(DESSINS.enveloppe(im)));
          D.pret = true;
        }); },
      terrain(t, o) {
        o = o || {}; terrainActuel = t; const n = o.pistes || 1, e = o.ecart || 11, zAr = -(n - 1) * e - 26, zAv = 24; arrivee = t.arrivee < 1e8 ? t.arrivee : 1e6; U.uBut.value = arrivee; U.uPis.value.set(n, e, n - 1); if (t.decale) U.uPis.value.set(0, e, -9);
        tapis(t.objets.filter((q) => q.sorte === 'tapis'), zAv, zAr, NB); const v = t.objets.find((q) => q.sorte === 'courant'); vent.visible = !!v; if (v) U.uVent.value.set(v.x, v.x + v.l); else U.uVent.value.set(1e6, 1e6);
        const d = -(t.decale || 0); fauteuil.position.set(d, 0, n > 1 ? -(n - 1) * e - 2 : 0); lames.position.x = d; U.uClair.value = n > 1 ? 0.45 : 0;
      },
      copie(t, z, rang, o) {
        const q = new T.Group(), P = { large: (o && o.large) || 9.6 }, l = [], mien2 = []; q.position.z = z || 0; gr.add(q); seau = mien2;
        for (const ob of t.objets) { const f = FAIRE[ob.sorte]; if (!f) continue; const r = f(ob, P); r.ob = ob; r.x0 = ob.x; r.x1 = ob.x + ob.l; q.add(r.groupe); l.push(r); }
        seau = null;
        const C = { groupe: q, z: z || 0, liste: l, maj(objets, vise, demi) { for (const r of l) { const mien = objets.filter((x) => x.objet.id === r.ob.id); let x0 = r.x0, x1 = r.x1; if (r.ob.sorte === 'crayon' || r.ob.sorte === 'bouton') x0 = x1 = mien[0].x; r.groupe.visible = vise == null || (x1 > vise - demi && x0 < vise + demi); if (r.groupe.visible) r.maj(mien); } }, detruire() { q.removeFromParent(); for (const x of mien2) x.dispose(); mien2.length = 0; const i = copies.indexOf(C); if (i >= 0) copies.splice(i, 1); } };
        copies.push(C); return C;
      },
      appuis(l) { for (let i = 0; i < 8; i++) { const a = l[i], u = U.uAppui.value[i]; if (a) u.set(a[0], a[1], a[2], a[3] || 0); else u.set(1e6, 0, 1, 9); } },
      souffle(k) { U.uSouffle.value = k; },
      bouffee(x, y, z, f) { const q = x + (terrainActuel && terrainActuel.decale || 0); B.bouffee(x, y, z, f * (U.uClair.value > 0 ? 0.4 : 0.22 + 0.4 * lisse(14, 50, q))); },
      densite(k) { dens = k; for (const f of foret.children) f.geometry.instanceCount = Math.round(f.geometry.userData.N * dens); },
      reflet(scene, f, dt) {
        const c = copies.find((q) => Math.abs(q.z - (f ? f.z0 || 0 : 0)) < 1), r = c && c.liste.find((q) => q.cuillere); UR.uRefK.value *= Math.exp(-dt * 3); if (!r || !f || !f.pret || !r.groupe.visible) return; const b = f.boite(), x = (b.x0 + b.x1) / 2, xc = r.x0 + r.ob.l * 0.30, d = Math.abs(x - xc); if (d > 24) return;
        UR.uRefK.value = Math.min(1, UR.uRefK.value + dt * 2) * 1; if (++nRef % 2) return;
        if (!refl) { refl = { rt: gardeT(new T.WebGLRenderTarget(192, 192, { type: T.HalfFloatType })), cam: new T.PerspectiveCamera(112, 1, 0.4, 110), v: new T.Vector3() }; UR.uRef.value = refl.rt.texture; }
        const K = refl.cam; K.position.set(xc, r.ob.y + 0.9, c.z + 0.6); refl.v.set(xc + (x - xc) * 0.55, r.ob.y + 6.5, c.z - 4.5); K.lookAt(refl.v); K.updateMatrixWorld(); UR.uRefM.value.copy(K.projectionMatrix).multiply(K.matrixWorldInverse);
        const R = scene.rendu, om = R.shadowMap.autoUpdate, tm = R.toneMapping; const caches = []; for (const q of copies) for (const w of q.liste) if (w.cuillere && w.groupe.visible) { caches.push(w.groupe); w.groupe.visible = false; } foret.visible = franges.visible = grainsV(false); R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping; R.setRenderTarget(refl.rt); R.clear(); R.render(scene.monde, K); R.setRenderTarget(null); R.toneMapping = tm; R.shadowMap.autoUpdate = om; for (const w of caches) w.visible = true; foret.visible = franges.visible = true; grainsV(true);
      },
      // sous le fauteuil il fait sombre ; dans la lame de lumière, plein soleil ; près de la porte, une lueur d'or
      ambiance(x) { const f = x + (terrainActuel && terrainActuel.decale || 0), k = Math.max(0.70 + 0.30 * lisse(8, 36, f), U.uClair.value * 2.2) + 0.22 * lisse(74, 90, f) * (1 - lisse(112, 128, f)) + 0.12 * lisse(300, 345, f); return k; },
      cadre(x, demi, a, b) { B.cadre(x, demi, a, b); },
      flou(z, net) { U.uFlou.value.set(z, net); B.flou && B.flou(z, net); },
      pas(t, dt, cam, vise) {
        B.pas(t, dt, cam, vise); B.table.visible = B.fond.visible = false; U.uTps.value = t; parquet.position.x = vise.x;
        const f = vise.x + (terrainActuel && terrainActuel.decale || 0), am = D.ambiance(vise.x); B.soleil.intensity = soleil0 * am; L.uSoleilC.value.copy(cS0).multiplyScalar(am); noirceur = 1 - lisse(16, 50, f); mf.uniforms.uNoir.value = noirceur;
        // le mur : toujours au même endroit de l'écran, une fenêtre de l'image qui glisse
        const zf = -78 - Math.max(0, -vise.z) * 0.6, dz = cam.position.z - zf, h = 2 * dz * Math.tan(cam.fov * Math.PI / 360), asp = cam.aspect, l = h * asp, pl = 0.66 * h, img = 1504 / 384;   // hauteur d'image montrée : du plancher à la toile
        const tg = Math.abs((vise.x - cam.position.x) / Math.max(1, cam.position.z - vise.z)), W2 = l * (1.16 + 1.5 * tg), part = Math.min(0.96, W2 / (pl * img * 1.25)), y0 = 0; mur.scale.set(W2, pl * 1.25, 1); mur.position.set(cam.position.x + (vise.x - cam.position.x) * (dz / Math.max(1, cam.position.z - vise.z)), y0 + pl * 1.25 / 2, zf); mur.rotation.y = 0;
        const u = borne((f + 6) / 356, 0, 1); mf.uniforms.uF.value.set((1 - part) * u, 0, part, 1.0);
        const vis = (g2, a, b) => { g2.visible = b > vise.x - vise.large && a < vise.x + vise.large; }; for (const q of foret.children) vis(q, q.userData.x[0], q.userData.x[1]); lames.visible = f > 40 && f < 250; fauteuil.visible = f < 95 || vise.large > 60; const dessous = cam.position.y < 13.5; for (const q of toile) q.visible = dessous;
      },
      detruire() { while (copies.length) copies[0].detruire(); for (const o of gTapis) o.dispose(); jeter.forEach((o) => o.dispose()); B.detruire(); },
    });
    return D;
  };
})(typeof window !== 'undefined' ? window : globalThis);
