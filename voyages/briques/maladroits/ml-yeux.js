/* Les maladroits — ml-yeux.js : les yeux autocollants.
 *
 *  1. LA PASTILLE est simulée, jamais dirigée : un disque noir libre dans une capsule ronde. Il ne connaît que la pesanteur, l'inertie
 *     (l'accélération et la rotation de l'objet sur lequel l'œil est collé), le frottement et le rebond amorti sur le bord.
 *       const o = ML.yeux.pastille({ r, rp, graine });         rayons en cm
 *       o.bouge(x, y, angle, dt)                               place l'œil (repère du monde), avance de dt par pas fixes de 1/480 s
 *       o.px, o.py                                             position de la pastille dans le repère de l'œil, en rayons d'œil
 *  2. LES PAUPIÈRES : ML.yeux.regard(n, graine) → regard ; regard.humeur({effort, peur, fatigue, joie}) ; regard.pas(dt) ;
 *       regard.ferme[i] (0 grande ouverte … 1 close) ; regard.incline[i] (radians, sourcil)
 *  3. LE DESSIN : ML.yeux.rendu(THREE, lumiere, max) → { groupe, poser(i, matrice, œil, regard, k, couleur), nombre(n) } : deux appels de
 *       dessin pour TOUS les yeux de la scène (la capsule, la paupière de feutre).
 *  Seul fichier utilisable sans la scène (l'atelier : coller un œil). */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const alea = (graine) => { let a = (graine >>> 0) || 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ——— 1. la pastille ——— */
  const PAS = 1 / 480;
  function pastille(o) {
    o = o || {};
    const h = alea(o.graine || 1), R = o.r || 0.9, rp = o.rp || R * (0.55 + 0.07 * h());
    const jeu = Math.max(0.02, R * 0.955 - rp);                 // course libre du centre
    const s = {
      r: R, rp, jeu, px: 0, py: 0, tour: h() * 6.28, choc: 0,
      g: o.gravite || ML.gravite || 981, rebond: 0.42 + 0.1 * h(), frotte: 0, accroche: 0.09 + 0.07 * h(), fro: 0.03 + 0.03 * h(),
    };
    s.frotte = s.fro * s.g; const lent = Math.sqrt(s.g / 981);           // seuils à l'échelle de la pesanteur du théâtre
    const a0 = -Math.PI / 2 + (h() - 0.5) * 0.35;
    let x = Math.cos(a0) * jeu, y = Math.sin(a0) * jeu, vx = 0, vy = 0;           // cm, repère de l'œil
    let ox = null, oy = 0, oa = 0, ovx = 0, ovy = 0, ow = 0, reste = 0;
    const pose = () => { s.px = x / R; s.py = y / R; };
    pose();
    s.repose = () => { ox = null; vx = vy = 0; reste = 0; };
    s.pousse = (dx, dy) => { vx += dx; vy += dy; };                              // le doigt qui secoue un œil dans l'atelier
    s.bouge = (nx, ny, na, dt) => {
      if (ox === null || !(dt > 0)) { ox = nx; oy = ny; oa = na; ovx = ovy = ow = 0; if (!(dt > 0)) return; }
      dt = Math.min(dt, 0.1);
      let da = na - oa; da -= Math.round(da / 6.283185307) * 6.283185307;
      const nvx = (nx - ox) / dt, nvy = (ny - oy) / dt, nw = da / dt;
      // un saut de scène (nouvel essai) n'est pas un choc
      const saut = Math.hypot(nx - ox, ny - oy) > 12;
      const ax = saut ? 0 : borne((nvx - ovx) / dt, -9000, 9000), ay = saut ? 0 : borne((nvy - ovy) / dt, -9000, 9000), al = saut ? 0 : borne((nw - ow) / dt, -2500, 2500);
      const a1 = oa;
      reste += dt;
      const n = Math.floor(reste / PAS); reste -= n * PAS;
      s.choc = 0;
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / n, th = a1 + da * f, w = saut ? 0 : ow + (nw - ow) * f, c = Math.cos(th), sn = Math.sin(th);
        // pesanteur + inertie, ramenées dans le repère de l'œil
        const gx = -ax, gy = -s.g - ay;
        let fx = gx * c + gy * sn + w * w * x + 2 * w * vy + al * y;
        let fy = -gx * sn + gy * c + w * w * y - 2 * w * vx - al * x;
        const d = Math.hypot(x, y), bord = d > jeu - 0.004;
        // fond de plastique : frottement sec faible + amortissement de l'air enfermé
        const v = Math.hypot(vx, vy);
        if (v > 1e-4) { const k = Math.min(v, (s.frotte * PAS)) / v; vx -= vx * k; vy -= vy * k; }
        vx *= 1 - 2.2 * PAS; vy *= 1 - 2.2 * PAS;
        if (bord) {
          // roule sur le bord : la composante tangente doit vaincre l'accroche ; un disque qui roule a 1,5 fois son inertie
          const nxr = x / (d || 1), nyr = y / (d || 1), app = Math.max(0, fx * nxr + fy * nyr), tx = -nyr, ty = nxr;
          let ft = fx * tx + fy * ty; const vt = vx * tx + vy * ty, tenu = s.accroche * app;
          if (Math.abs(vt) < 1.2 * lent && Math.abs(ft) < tenu) { vx -= tx * vt; vy -= ty * vt; ft = 0; } else ft -= Math.sign(Math.abs(vt) > 1.2 * lent ? vt : ft) * tenu * 0.6;
          const fn = fx * nxr + fy * nyr;
          fx = nxr * fn + tx * ft / 1.5; fy = nyr * fn + ty * ft / 1.5;
          s.tour += vt * PAS / rp;
        }
        vx += fx * PAS; vy += fy * PAS; x += vx * PAS; y += vy * PAS;
        const e = Math.hypot(x, y);
        if (e > jeu) {
          const nxr = x / e, nyr = y / e, vn = vx * nxr + vy * nyr;
          x = nxr * jeu; y = nyr * jeu;
          if (vn > 0) { const re = vn > 7 * lent ? s.rebond : 0; vx -= nxr * vn * (1 + re); vy -= nyr * vn * (1 + re); if (vn > s.choc) s.choc = vn; }
        }
      }
      ox = nx; oy = ny; oa = na; ovx = saut ? 0 : nvx; ovy = saut ? 0 : nvy; ow = saut ? 0 : nw;
      if (!(x === x && y === y)) { x = 0; y = -jeu; vx = vy = 0; }
      pose();
    };
    return s;
  }

  /* ——— 2. le regard : des paupières, rien d'autre ——— */
  function regard(n, graine) {
    const h = alea((graine || 1) * 7 + 3);
    const H = { effort: 0, peur: 0, fatigue: 0, joie: 0 }, H2 = Object.assign({}, H);
    const s = { ferme: new Float32Array(n), incline: new Float32Array(n), vf: new Float32Array(n), t: h() * 5, tremble: 0 };
    const perso = []; for (let i = 0; i < n; i++) perso.push({ f: (h() - 0.5) * 0.09, i: (h() - 0.5) * 0.12, d: h() * 0.05 });
    const naturel = 0.2 + h() * 0.06;
    let prochain = 1.2 + h() * 2.5, clin = -1, dur = 0.2, double = false;
    for (let i = 0; i < n; i++) { s.ferme[i] = naturel + perso[i].f; }
    s.humeur = (o) => { for (const k in H2) if (o && o[k] != null) H2[k] = borne(+o[k] || 0, 0, 1); };
    s.cligne = () => { if (clin < 0) { clin = 0; dur = 0.19; } };
    s.pas = (dt) => {
      dt = Math.min(dt, 0.1); s.t += dt;
      const vite = 1 - Math.exp(-dt * 16), lent = 1 - Math.exp(-dt * 3);
      H.peur += (H2.peur - H.peur) * (H2.peur > H.peur ? 1 - Math.exp(-dt * 30) : lent);
      H.effort += (H2.effort - H.effort) * vite * 0.6; H.fatigue += (H2.fatigue - H.fatigue) * lent; H.joie += (H2.joie - H.joie) * vite * 0.5;
      // clignements : deux yeux presque ensemble, plus lourds avec la fatigue, retenus par la peur
      prochain -= dt * (1 - 0.85 * H.peur);
      if (prochain < 0 && clin < 0) { clin = 0; dur = 0.17 + 0.05 * h() + H.fatigue * 0.55; double = h() < 0.16 + H.joie * 0.4; prochain = double ? 0.02 : 1.6 + h() * 3.6 - H.fatigue * 0.8; }
      if (clin >= 0) { clin += dt / dur; if (clin > 1.35) clin = -1; }
      for (let i = 0; i < n; i++) {
        const p = perso[i];
        let c = naturel + p.f;
        c += H.effort * (0.2 + 0.05 * Math.sin(s.t * 9 + i)) * (1 - H.peur);
        c += H.fatigue * (0.36 + 0.07 * Math.sin(s.t * 0.9 + i * 0.4)) * (1 - H.peur);
        c -= H.joie * 0.1;
        c = c * (1 - H.peur) - H.peur * (0.14 - 0.03 * Math.sin(s.t * 41 + i * 2));
        if (clin >= 0) { const u = borne(clin - p.d, 0, 1), k = u < 0.36 ? u / 0.36 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5; const kk = k * k * (3 - 2 * k); c = c + (1 - c) * kk; }
        // ressort de feutre, un peu mou
        const raide = clin >= 0 ? 2600 : 420, am = 2 * Math.sqrt(raide) * 0.82; let reste = dt;
        while (reste > 0) { const q = Math.min(reste, 0.008); s.vf[i] += ((c - s.ferme[i]) * raide - s.vf[i] * am) * q; s.ferme[i] += s.vf[i] * q; reste -= q; }
        s.ferme[i] = borne(s.ferme[i], -0.16, 1.02);
        // sourcil : coin intérieur levé au repos (un brin inquiet), baissé dans l'effort, très levé dans la peur
        const cote = n < 2 ? 0 : i / (n - 1) * 2 - 1;          // −1 : œil de gauche à l'écran, +1 : de droite
        const vise = cote * (-0.13 + H.effort * 0.34 * (1 - H.peur) - H.peur * 0.14 - H.fatigue * 0.1 - H.joie * 0.05) + p.i;
        s.incline[i] += (vise - s.incline[i]) * (1 - Math.exp(-dt * 9));
      }
    };
    return s;
  }

  /* ——— 3. le dessin ——— */
  const LUMIERE = `
    uniform vec3 uSoleil, uSoleilC, uCiel, uRebond, uContre, uContreC;
    vec3 ambiance(vec3 n){ return mix(uRebond, uCiel, smoothstep(-.9,.9,n.y)); }`;
  // la fenêtre à petits carreaux, vue dans un reflet (direction du monde)
  const FENETRE = `
    float bande(float x,float a,float b,float f){ return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x)); }
    float fenetre(vec3 r){
      vec3 w=normalize(vec3(-.40,.46,.80)), u=normalize(cross(vec3(0.,1.,0.),w)), v=cross(w,u);
      float d=dot(r,w); if(d<.05) return 0.;
      vec2 q=vec2(dot(r,u),dot(r,v))/d; q.x+=q.y*.12;
      float f=.05;
      float m=bande(q.x,-.36,-.03,f)+bande(q.x,.03,.36,f);
      float n=bande(q.y,-.52,-.2,f)+bande(q.y,-.13,.19,f)+bande(q.y,.26,.55,f);
      return clamp(m,0.,1.)*clamp(n,0.,1.);
    }
    vec3 piece(vec3 r){
      vec3 c=mix(vec3(.10,.052,.022),vec3(.16,.105,.06),smoothstep(-.1,.7,r.y));
      c=mix(c,vec3(.26,.13,.055),smoothstep(.05,-.6,r.y));
      c+=vec3(1.,.62,.28)*.32*smoothstep(.2,1.,dot(r,normalize(vec3(-.9,.25,.2))));
      return c;
    }`;
  const HAUT = 0.15, BOMBE = 0.44;      // hauteur du jonc et de la calotte, en rayons d'œil

  const SOMMET_OEIL = `
    attribute vec4 aA; attribute vec4 aB;
    varying vec3 vP, vO, vN; varying vec4 vA, vB; varying vec3 vMx, vMy, vMz; varying vec3 vCadre;
    void main(){
      vec3 p=position; float t=atan(p.y,p.x);
      p.xy*=1.+.010*sin(2.*t+aA.w*6.)+.006*sin(3.*t-aA.w*11.);
      mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(p,1.);
      mat3 m=mat3(M); float s2=dot(m[0],m[0]);
      vO=transpose(m)*(cameraPosition-M[3].xyz)/s2;
      float s=sqrt(s2); vMx=m[0]/s; vMy=m[1]/s; vMz=m[2]/s;
      vP=p; vN=normal; vA=aA; vB=aB; vCadre=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`;
  const FRAG_OEIL = `
    precision highp float;
    varying vec3 vP, vO, vN; varying vec4 vA, vB; varying vec3 vMx, vMy, vMz; varying vec3 vCadre;
    uniform float uOmbreSol;
    ${LUMIERE}${FENETRE}
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float bruit(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    void main(){
      mat3 M=mat3(vMx,vMy,vMz);
      vec3 rd=normalize(vP-vO), n=normalize(vN);
      vec3 L=normalize(transpose(M)*uSoleil), Nw=normalize(M*vec3(0.,0.,1.));
      vec3 amb=ambiance(Nw);
      float r=length(vP.xy);
      vec3 col;
      // ——— à travers la capsule : fond blanc, pastille épaisse, ombres
      vec3 r2=refract(rd,n,1./1.22); if(dot(r2,r2)<.5||r2.z>-.05) r2=normalize(vec3(rd.xy,min(rd.z,-.15)));
      const float zf=.035, zb=.07, zh=.20;
      vec2 qf=vP.xy+r2.xy*((zf-vP.z)/r2.z), qh=vP.xy+r2.xy*((zh-vP.z)/r2.z), qb=vP.xy+r2.xy*((zb-vP.z)/r2.z);
      float px=max(length(fwidth(vP.xy)),1e-4)*.8, rp=vA.z;
      vec2 c=vA.xy;
      // plastique blanc : à peine jauni, micro-rayures, léger creux près du bord
      float usure=bruit(qf*vec2(5.,37.)+vA.w*40.)*.5+bruit(qf*41.+vA.w*9.)*.5;
      vec3 blanc=mix(vec3(.86,.835,.77),vec3(.80,.77,.70),vB.w*.8)*(.965+.05*usure);
      float lam=max(L.z,0.);
      vec2 Lp=L.xy/max(L.z,.3);
      float bord=length(qf);
      // le jonc porte une ombre du côté de la lumière et ramasse une lueur de l'autre
      float ombreBord=smoothstep(.80,1.02,length(qf+Lp*.15));
      float lueur=smoothstep(.62,.97,length(qf-Lp*.09))*smoothstep(-.1,.8,dot(normalize(qf+1e-4),-normalize(Lp+1e-4)))*(1.-smoothstep(.93,1.,bord));
      // ombre de la pastille : courte, douce, décalée par le soleil, plus une occlusion tout autour
      float dO=length(qf+Lp*.13-c)-rp, dA=length(qf-c)-rp;
      float omb=(1.-smoothstep(-.09,.13,dO))*.88, occ=.45*exp(-max(dA,0.)*8.);
      // ombre de la paupière
      float cs=cos(vB.y), sn=sin(vB.y); vec2 qp=vec2(cs*qf.x+sn*qf.y,-sn*qf.x+cs*qf.y);
      float phi=mix(.46,2.96,vB.x), yb=cos(phi)*sqrt(max(1.-qp.x*qp.x,0.));
      float pau=smoothstep(yb-.26,yb+.05,qp.y+.05);
      float vis=(1.-omb)*(1.-ombreBord*.62)*(1.-pau*.72);
      vec3 fond=blanc*(uSoleilC*lam*vis*vB.z+amb*(1.-occ)*(1.-pau*.42)*(1.-.30*smoothstep(.75,1.,bord)));
      fond+=blanc*uSoleilC*lueur*.30*(1.-omb)*(1.-pau);
      // pastille : dessus mat, arête arrondie qui accroche la lumière, flanc visible de biais
      float dh=length(qh-c)-rp, db=length(qb-c)-rp;
      float dessus=1.-smoothstep(-px,px,dh), corps=1.-smoothstep(-px,px,min(dh,db));
      vec2 nr=normalize(qh-c+1e-5);
      float ar=smoothstep(-.085,-.01,dh);
      vec3 np=normalize(vec3(nr*ar*1.1,1.));
      float grain=.85+.3*bruit(qh*60.+vA.w*7.);
      vec3 noir=vec3(.0105,.0098,.0100)*grain*(uSoleilC*max(dot(np,L),0.)*(1.-pau*.7)+amb);
      vec3 hv=normalize(L-r2); noir+=uSoleilC*(.020*pow(max(dot(np,hv),0.),14.)+.05*ar*pow(max(dot(np,hv),0.),40.))*(1.-pau*.8);
      noir+=amb*.008;
      vec2 nb=normalize(qb-c+1e-5);
      vec3 flanc=vec3(.013)*(amb+uSoleilC*max(dot(nb,L.xy),0.)*.7)+amb*.012;
      col=mix(fond,flanc,corps); col=mix(col,noir,dessus);
      // ——— jonc : le plastique blanc roulé au bord
      float tr=smoothstep(.945,.985,r)*step(vP.z,${(HAUT + 0.09).toFixed(3)});
      vec3 nj=n; float lj=max(dot(nj,L),0.);
      vec3 jonc=blanc*.97*(uSoleilC*lj*.85+ambiance(M*nj)*(.55+.45*smoothstep(0.,.12,vP.z)));
      col=mix(col,jonc,tr*.92);
      // ——— la capsule : reflet de la fenêtre, de la pièce, liseré
      vec3 rw=M*reflect(rd,n); float nv=clamp(-dot(rd,n),0.,1.), F=.045+.955*pow(1.-nv,5.);
      float libre=1.-smoothstep(yb-.02,yb+.05,(-sn*vP.x+cs*vP.y)); // sous la paupière, pas de reflet
      float ray=smoothstep(.985,1.,bruit(vP.xy*vec2(9.,90.)+vP.yx*13.+vA.w*31.));
      col=col*(1.-F)*.985+piece(rw)*F*1.1;
      float fen=fenetre(rw);
      col+=vec3(1.,.90,.72)*fen*(.62+2.6*F)*libre*(.93+.07*usure);
      // petit éclat de la lampe, à l'opposé, et poussière
      vec3 w2=normalize(vec3(.72,.20,.66)); col+=vec3(1.,.80,.56)*.75*smoothstep(.9962,.9985,dot(rw,w2))*libre;
      col+=(uSoleilC*.02+amb*.015)*ray*libre;
      gl_FragColor=vec4(max(col,0.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const SOMMET_PAUP = `
    attribute vec4 aD; attribute float aBrin; attribute vec4 aA; attribute vec4 aB; attribute vec3 aC;
    varying vec3 vN, vW, vC; varying vec2 vU; varying vec3 vV; varying float vBr, vBas;
    uniform float uPx;
    vec3 surf(float al,float ph,float o){
      float ca=cos(al);
      return vec3(sin(al),ca*cos(ph),ca*sin(ph)*${BOMBE.toFixed(3)}/1.)*(1.035+o)+vec3(0.,0.,${HAUT.toFixed(3)}+o*.45);
    }
    void main(){
      float f=aB.x, ph=mix(-.16,mix(.46,2.96,f),position.y), al=position.x;
      ph+=.05*sin(al*3.+aA.w*20.)*position.y;                       // bord coupé aux ciseaux
      float ep=mix(.105,.065,clamp(f,0.,1.)), o=position.z*ep;
      vec3 p=surf(al,ph,o);
      vec3 dir=vec3(sin(al),cos(al)*cos(ph),cos(al)*sin(ph));
      vec3 n=normalize(vec3(dir.xy,dir.z/${BOMBE.toFixed(3)}));
      vec3 tp=normalize(vec3(0.,-sin(ph),cos(ph)*${BOMBE.toFixed(3)})+1e-4), ta=normalize(cross(tp,n)+1e-5);
      if(aBrin>.5){ p+=(ta*aD.x+tp*aD.y+n*aD.z); p+=ta*aD.w*max(1.,uPx); n=normalize(n+tp*.4*aD.y*10.); }
      else n=normalize(mix(n,tp,aD.x));
      float c=cos(aB.y), s=sin(aB.y); mat3 Z=mat3(c,s,0.,-s,c,0.,0.,0.,1.);
      p=Z*p; n=Z*n;
      mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(p,1.);
      vN=normalize(mat3(M)*n); vW=w.xyz; vV=cameraPosition-w.xyz; vC=aC; vU=vec2(al*.62,ph*.42)+aA.w*3.; vBr=aBrin*(length(aD.xyz)>.001?1.:.35); vBas=position.y;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`;
  const FRAG_PAUP = `
    precision highp float;
    varying vec3 vN, vW, vC; varying vec2 vU; varying vec3 vV; varying float vBr, vBas;
    uniform sampler2D uFeutre; uniform float uAFeutre;
    ${LUMIERE}
    void main(){
      vec3 n=normalize(vN), v=normalize(vV);
      vec3 tx=texture2D(uFeutre,vU).rgb; float lu=mix(.5,dot(tx,vec3(.33))*1.05,uAFeutre);
      // relief des fibres
      vec3 dx=dFdx(vW), dy=dFdy(vW); float hx=(dot(texture2D(uFeutre,vU+dFdx(vU)).rgb,vec3(.35))-dot(tx,vec3(.35)))*uAFeutre, hy=(dot(texture2D(uFeutre,vU+dFdy(vU)).rgb,vec3(.35))-dot(tx,vec3(.35)))*uAFeutre; vec3 r1=cross(dy,n), r2=cross(n,dx); float dt=dot(dx,r1);
      vec3 gr=sign(dt)*(hx*r1+hy*r2); n=normalize(abs(dt)*n-gr*.045+1e-9*n);
      float nl=dot(n,uSoleil), w=max((nl+.35)/1.35,0.); w*=w;
      vec3 alb=vC*(.20+.80*lu);
      float nv=clamp(dot(n,v),0.,1.), duvet=pow(1.-nv,2.5);
      vec3 col=alb*(uSoleilC*w*.95+ambiance(n)*(.75+.25*vBas));
      col+=(alb*.6+.05)*duvet*(uSoleilC*(.25+.5*max(dot(-v,uSoleil),0.))+ambiance(n)*.8)*.55;
      col+=alb*uContreC*pow(max(dot(n,uContre),0.),2.)*.5;
      col*=1.+vBr*.35;
      gl_FragColor=vec4(max(col,0.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  function lumiereDefaut(T) {
    return {
      uSoleil: { value: new T.Vector3(-0.46, 0.50, 0.73).normalize() }, uSoleilC: { value: new T.Color(2.75, 2.08, 1.42) },
      uCiel: { value: new T.Color(0.34, 0.27, 0.22) }, uRebond: { value: new T.Color(0.30, 0.16, 0.075) },
      uContre: { value: new T.Vector3(-0.55, 0.35, -0.76).normalize() }, uContreC: { value: new T.Color(1.5, 0.85, 0.38) },
    };
  }

  function geoOeil(T) {
    // profil tourné autour de z : semelle, jonc roulé, calotte bombée
    const pr = [[1.045, 0], [1.05, 0.03], [1.03, 0.055], [1.012, 0.075], [1.008, 0.11], [0.998, HAUT - 0.012], [0.985, HAUT + 0.008]];
    for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pr.push([0.985 * Math.cos(a), HAUT + 0.01 + (BOMBE - 0.03) * Math.sin(a)]); }
    const N = 42, pos = [], nor = [], idx = [];
    for (let j = 0; j < pr.length; j++) {
      const a = pr[Math.max(0, j - 1)], b = pr[Math.min(pr.length - 1, j + 1)]; let nr = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nr, nz) || 1; nr /= l; nz /= l;
      if (j > 6) { const A = (j - 6) / 10 * Math.PI / 2; nr = Math.cos(A) * BOMBE; nz = Math.sin(A); const q = Math.hypot(nr, nz); nr /= q; nz /= q; }
      for (let i = 0; i <= N; i++) { const t = i / N * 2 * Math.PI; pos.push(pr[j][0] * Math.cos(t), pr[j][0] * Math.sin(t), pr[j][1]); nor.push(nr * Math.cos(t), nr * Math.sin(t), nz); }
    }
    for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setIndex(idx); return G;
  }
  function geoPaupiere(T, brins) {
    const pos = [], D = [], B = [], idx = [], h = alea(77), NA = 26, AM = 1.40;
    const prof = [[0, 1, 0], [0.12, 1, 0], [0.3, 1, 0], [0.5, 1, 0], [0.68, 1, 0], [0.82, 1, 0], [0.91, 0.97, 0.15], [0.965, 0.82, 0.5], [0.995, 0.5, 0.85], [1.0, 0.18, 1], [0.985, -0.05, 1]];
    for (const [v, o, k] of prof) for (let i = 0; i <= NA; i++) { pos.push((i / NA * 2 - 1) * AM, v, o); D.push(k, 0, 0, 0); B.push(0); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    for (let q = 0; q < brins; q++) {
      const auBord = q < brins * 0.62, al = (h() * 2 - 1) * AM * 0.94, v = auBord ? 0.93 + 0.07 * h() : h(), o = auBord ? 0.2 + 0.8 * h() : 0.95;
      const L = (auBord ? 0.045 + 0.10 * h() * h() : 0.05 + 0.07 * h()), dx = (h() - 0.5) * 1.5 * L, dy = auBord ? L * (0.5 + h()) : (h() - 0.5) * L * 1.4, dz = L * (auBord ? h() * 0.7 : 0.35 + 0.4 * h());
      const w = 0.0032 + 0.0022 * h(), n = pos.length / 3;
      pos.push(al, v, o, al, v, o, al, v, o); D.push(0, 0, 0, -w, 0, 0, 0, w, dx, dy, dz, 0); B.push(1, 1, 1); idx.push(n, n + 1, n + 2);
    }
    const G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('aD', new T.Float32BufferAttribute(D, 4)); G.setAttribute('aBrin', new T.Float32BufferAttribute(B, 1)); G.setIndex(idx); return G;
  }

  function rendu(T, lumiere, max, o) {
    max = max || 32; o = o || {};
    const U = lumiere || lumiereDefaut(T), gr = new T.Group();
    const attr = (n) => { const a = new T.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(T.DynamicDrawUsage); return a; };
    const A = attr(4), B = attr(4), C = attr(3);
    const lum = { uSoleil: U.uSoleil, uSoleilC: U.uSoleilC, uCiel: U.uCiel, uRebond: U.uRebond, uContre: U.uContre, uContreC: U.uContreC };
    const mO = new T.ShaderMaterial({ vertexShader: SOMMET_OEIL, fragmentShader: FRAG_OEIL, uniforms: Object.assign({ uOmbreSol: { value: 1 } }, lum) });
    const vide = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); vide.needsUpdate = true;
    const mP = new T.ShaderMaterial({ vertexShader: SOMMET_PAUP, fragmentShader: FRAG_PAUP, side: T.DoubleSide, uniforms: Object.assign({ uFeutre: { value: vide }, uAFeutre: { value: 0 }, uPx: { value: 1 } }, lum) });
    const gO = geoOeil(T), gP = geoPaupiere(T, o.brins == null ? 620 : o.brins);
    for (const G of [gO, gP]) { G.setAttribute('aA', A); G.setAttribute('aB', B); }
    gP.setAttribute('aC', C);
    const yo = new T.InstancedMesh(gO, mO, max), pa = new T.InstancedMesh(gP, mP, max);
    pa.instanceMatrix = yo.instanceMatrix; yo.instanceMatrix.setUsage(T.DynamicDrawUsage); yo.castShadow = true;
    for (const m of [yo, pa]) { m.frustumCulled = false; m.count = 0; gr.add(m); }
    return {
      groupe: gr, max, capsules: yo, paupieres: pa,
      feutre: (tex) => { mP.uniforms.uFeutre.value = tex; mP.uniforms.uAFeutre.value = 1; },
      // k : rang de l'œil dans le regard ; tourne : angle de collage de l'œil sur l'objet ; ombre 0..1 : part de soleil reçue
      poser(i, matrice, oeil, reg, k, couleur, tourne, ombre, usure) {
        yo.setMatrixAt(i, matrice);
        A.setXYZW(i, oeil.px, oeil.py, oeil.rp / oeil.r, (oeil.graine || i * 0.37) % 1);
        B.setXYZW(i, reg ? reg.ferme[k] : -0.1, reg ? reg.incline[k] - (tourne || 0) : 0, ombre == null ? 1 : ombre, usure || 0);
        C.setXYZ(i, couleur.r, couleur.g, couleur.b);
      },
      nombre(n) { yo.count = pa.count = n; yo.instanceMatrix.needsUpdate = A.needsUpdate = B.needsUpdate = C.needsUpdate = true; },
      detruire() { gO.dispose(); gP.dispose(); mO.dispose(); mP.dispose(); vide.dispose(); yo.dispose(); pa.dispose(); },
    };
  }

  ML.yeux = { pastille, regard, rendu, lumiereDefaut, FENETRE, LUMIERE, HAUT, BOMBE, PAS };
})(typeof window !== 'undefined' ? window : globalThis);
