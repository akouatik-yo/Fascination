/* Voyages — briques/raccord · la première preuve « sans couture » : le feu du module (briques/feu) brûle dans l'âtre du salon,
   en flammes chaudes dans le réel, froides et lentes en rêve (on y jette les mêmes choses, qui répondent autrement).
   SALONFEU.ouvrir(hote, { vue }) → promesse. La caméra de référence est la vue « foyer » (cotes : calques de la cheminée). */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, RACCORD = racine.RACCORD, SALONFEU = racine.SALONFEU = {};
  const borne = MR.borne, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---- les cotes, en fraction de l'image 3:2 des calques ---- */
  const ARCHE = { cx: 0.5, demi: 0.1695, naissance: 0.609, sommet: 0.372, sole: 0.857 };
  const CADRE = [0.322, 0.362, 0.678, 0.878];
  const Wm = 1534, Hm = Wm / 1.5, ux = (x) => (x - CADRE[0]) * Wm, uy = (y) => (y - CADRE[1]) * Hm;   // unités du moteur
  const ATRE = { ox: ux(ARCHE.cx - ARCHE.demi), ow: 2 * ARCHE.demi * Wm, oy: uy(ARCHE.sommet), floor: uy(0.808), yF: uy(0.835), yB: uy(0.79), cx: ux(0.5), L: 278 };
  ATRE.oh = ATRE.floor - ATRE.oy;
  function forme(g, col) {
    const cx = ux(ARCHE.cx), rx = ARCHE.demi * Wm, n = uy(ARCHE.naissance), ry = n - uy(ARCHE.sommet), sole = uy(ARCHE.sole);
    g.beginPath(); g.moveTo(cx - rx, sole); g.lineTo(cx - rx, n);
    if (col) { const a = Math.asin(Math.min(0.9, col / rx)); g.ellipse(cx, n, rx, ry, 0, Math.PI, 1.5 * Math.PI - a); g.lineTo(cx - col, -12); g.lineTo(cx + col, -12); g.ellipse(cx, n, rx, ry, 0, 1.5 * Math.PI + a, 2 * Math.PI); }
    else g.ellipse(cx, n, rx, ry, 0, Math.PI, 2 * Math.PI);
    g.lineTo(cx + rx, sole); g.closePath();
  }
  /* de près du feu le cadre est plus serré que celui de la pièce : les trois cercles de sol de la vue « foyer » se placent selon la forme de l'écran,
     de part et d'autre de la chouette en paysage, sur le tapis en portrait */
  const CERCLES = { paysage: { chouette: [-7.2, 0.35, 3.9], tapis: [-7.2, 0.35, -4.1], ras: [-7.2, 0.35, 4.9] }, portrait: { chouette: [-5.3, 0.03, 0.98], tapis: [-3.9, 0.03, 0], ras: [-5.3, 0.03, -0.98] } };
  const PRES = { foyer: 0.95, ras: 0.75, tapis: 0.6 };   // vues où l'on touche ; et le volume qu'on y entend
  const NOMINAL = { lum: 0.15, teinte: [2.25, 0.58, 0.08] };   // ce qu'émet le feu ordinaire (mesuré) : la pièce est peinte pour lui

  /* une lettre cachetée, que le tiroir du module brûle comme du papier */
  function lettre() {
    const c = document.createElement('canvas'); c.width = 200; c.height = 132; const g = c.getContext('2d');
    g.fillStyle = '#eee2c4'; g.beginPath(); g.roundRect(3, 3, 194, 126, 5); g.fill();
    g.strokeStyle = '#b7a27a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(5, 126); g.lineTo(82, 68); g.moveTo(195, 126); g.lineTo(118, 68); g.stroke();
    g.fillStyle = '#e3d3ac'; g.beginPath(); g.moveTo(4, 5); g.lineTo(100, 82); g.lineTo(196, 5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9e1f1c'; g.beginPath(); g.arc(100, 78, 20, 0, 7); g.fill(); g.strokeStyle = '#6d100f'; g.beginPath(); g.arc(100, 78, 12, 0, 7); g.stroke();
    return c;
  }

  /* ---- le feu de rêve : des langues froides qui montent trop haut, se détachent, et redescendent en neige lumineuse ----
     Tout se calcule dans le nuanceur à partir de l'heure : rien à faire avancer, rien à garder. En fractions de l'image des calques. */
  const NL = 14, NF = 260, NG = 4, NP = 64;   // langues, flocons, gerbes (ce qu'on a jeté) et leurs grains
  const VS_NEIGE = () => MR.PANO + `uniform mat4 uVP;uniform vec3 uO,uX,uY,uCam,uC;uniform mat3 uBase;uniform sampler2D uLoin;uniform float uT,uK,uF;uniform vec4 uG[${NG}],uGC[${NG}];out vec2 vQ;out vec4 vC;flat out int vS;flat out float vH;
float h(float n){return fract(sin(n*91.3458+7.13)*47453.5453);}
void main(){int q=gl_VertexID/6,k=gl_VertexID%6;vec2 c=vec2(k==1||k==2||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.);float i=float(q),h1=h(i),h2=h(i+.31),h3=h(i+.57),h4=h(i+.83);
vec2 p=vec2(0.),t=vec2(0.);float a=0.,rot=0.;vec3 col=vec3(0.);vS=0;vH=h1;
if(q<${NL}){/* une langue : elle naît au-dessus du brasier, s'étire, quitte l'âtre et s'amenuise */
float u=fract(uT/(3.8+2.6*h2)+h1),m=1.-pow(1.-u,1.8);p=vec2(.5+(h3-.5)*.15+.022*sin(uT*.8+i*2.4+u*5.)*(.3+u),mix(.72-h4*.05,.285+h2*.13,m));
float g=sin(min(u*1.25,1.)*3.1416)*(.55+.6*h4);t=vec2(.019,.066)*g*(1.+.35*sin(uT*1.7+i));rot=.25*sin(uT*1.1+i*3.+u*4.);a=smoothstep(0.,.18,u)*(1.-smoothstep(.62,.95,u))*1.15;
col=mix(vec3(.04,.62,.66),vec3(.06,.34,.85),smoothstep(.2,.75,u));}
else if(q<${NL + NF}){/* un flocon : détaché en haut, il redescend en se balançant et se pose sur la sole */
vS=1;float u=fract(uT/(8.+7.*h2)+h1),d=min(u/.92,1.);vec2 n=vec2(.5+(h3-.5)*.17,.30+h4*h4*.26);
float sole=.838+h(i+2.)*.04;p=vec2(n.x+(h(i+5.)-.5)*.34*sqrt(d)+.018*sin(uT*(.5+h2*.6)+i)*(1.-d*d),mix(n.y,sole,pow(d,1.25))-.075*sin(min(u*7.,1.)*1.5708)*(1.-min(u*2.2,1.)));
float gros=pow(h(i+9.),3.);t=vec2(1.,1.5)*(.0034+.0085*gros);rot=uT*(h2-.5)*1.6+i;a=smoothstep(0.,.07,u)*(1.-smoothstep(.86,1.,u))*(.62+.38*sin(uT*(1.3+2.*h3)+i));
col=mix(vec3(.75,1.15,1.20),mix(vec3(.06,.80,.70),vec3(.16,.42,1.10),step(.6,h(i+4.))),smoothstep(0.,.45,d));}
else{/* une gerbe : ce qu'on vient de jeter */
int n=q-${NL + NF},b=n/${NP};vec4 G=uG[b],C=uGC[b];float age=uT-G.z-h2*.45,vie=3.2+2.8*h3;
if(G.w<.5||age<0.||age>vie){gl_Position=vec4(2.,2.,2.,1.);return;}
float u=age/vie,an=h1*6.2832,e=1.-exp(-age*1.7);vS=1;col=mix(C.rgb,vec3(.9,1.15,1.2),step(.82,h4)*.8);a=smoothstep(0.,.04,u)*(1.-smoothstep(.55,1.,u));t=vec2(1.,1.5)*(.0035+.0065*h4*h4);rot=uT*(h2-.5)*4.+i;
if(G.w<1.5){/* la lettre : des papillons de papier qui montent en spirale, puis neigent */
vS=2;float r=.02+.10*e*h4;p=G.xy+vec2(r*cos(an+age*2.2),r*.45*sin(an+age*2.2))+vec2(0.,-.30*e*(.4+h3)+.020*age*age);t=vec2(.0085,.009)*(.6+h4);col=mix(vec3(1.05,1.15,1.05),C.rgb,h3);}
else if(G.w<2.5){/* un sel : des anneaux qui s'ouvrent, puis des hélices */
float anneau=floor(h4*3.);float r=(.035+.055*anneau)*e;p=G.xy+vec2(r*cos(an+age*(1.6-anneau*.4)),r*.55*sin(an+age*(1.6-anneau*.4))-.07*age*(1.-anneau*.25)+.012*age*age);}
else{/* le reste : une fontaine d'étoiles */
p=G.xy+vec2(cos(an)*(.02+.11*h4)*e,-(.08+.26*h3)*e+.022*age*age);}
p.y=min(p.y,.872);}
vQ=c;vec2 s=vec2(cos(rot),sin(rot));vec2 o=vec2(c.x*s.x-c.y*s.y,c.x*s.y+c.y*s.x);if(vS==0)o=vec2(c.x*s.x-c.y*s.y*.25,c.x*s.y*4.+c.y*s.x);
vec2 f=p+o*t;vec3 P=uO+uX*f.x+uY*f.y;P=uCam+(P-uCam)*.93;/* un peu devant le plan : la neige passe devant la pierre de la chouette */
vec3 r=P-uC;vec3 Pc=uO+uX*p.x+uY*p.y;vec3 rc=uCam+(Pc-uCam)*.80-uC;/* seuls les meubles du devant la cachent, pas la chouette */float cache=step(1./length(rc)*1.03,textureLod(uLoin,pano(rc,uBase),0.).r);
vC=vec4(col,a*uK*uF*(1.-cache));gl_Position=uVP*vec4(P,1.);if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);}`;
  const FS_NEIGE = MR.BRUIT + `uniform float uT;in vec2 vQ;in vec4 vC;flat in int vS;flat in float vH;out vec4 o;
void main(){vec2 q=vQ;float l=0.;
if(vS==0){/* la langue : une goutte effilée vers le haut, rongée par le bruit */
float y=q.y*.5+.5;vec2 n=q*vec2(1.6,2.6)+vec2(vH*40.,-uT*1.7-vH*9.);q.x+=(br(n)-.5)*.75*y+.18*sin(y*5.-uT*2.4+vH*30.)*y;float w=.78*sqrt(max(1.-pow((y-.34)/(y<.34?.34:.66),2.),0.))*(1.-y*.35);float d=abs(q.x)/max(w,.02);l=(1.-smoothstep(.15,1.,d))*(.45+.75*br(n*2.1));l+=pow(max(1.-d*1.7,0.),3.)*.7*(1.-y);}
else if(vS==1){/* le flocon : six branches dans un halo */
float r=length(q),a=atan(q.y,q.x);float br6=pow(abs(cos(a*3.)),24.);l=exp(-r*r*14.)*1.5+br6*(1.-smoothstep(.35,1.,r))*.75+exp(-r*r*3.5)*.22;l*=1.-smoothstep(.8,1.,r);}
else{/* le papillon de papier : deux ailes qui battent */
float bat=.25+.75*abs(sin(uT*7.+vH*40.));vec2 w=vec2(abs(q.x)/bat,q.y);float d=length((w-vec2(.48,.12-w.x*.25))*vec2(1.,1.45));float d2=length((w-vec2(.34,-.40))*vec2(1.5,1.7));l=(1.-smoothstep(.40,.52,d))+(1.-smoothstep(.36,.50,d2))*.75;l+=(1.-smoothstep(.02,.07,abs(q.x)))*(1.-smoothstep(.5,.65,abs(q.y)));}
float v=l*vC.a;if(v<.003)discard;o=vec4(vC.rgb*v,0.);}`;
  /* chaque sel, en rêve, donne une autre couleur que dans le réel ; chaque chose jetée, sa gerbe */
  const REVE_SELS = [[1.0, 0.20, 0.75], [0.55, 0.25, 1.15], [0.15, 1.05, 0.40], [0.20, 0.55, 1.20], [1.10, 0.75, 0.15], [1.10, 0.30, 0.35], [0.85, 0.95, 1.10]];

  SALONFEU.ouvrir = async (hote, opts = {}) => {
    const S = { m: null, tiroir: null, plan: null, masque: null, lueur: { lum: 0, t: NOMINAL.teinte.slice() }, force: 0.14, teinte: [1, 1, 1], C: null, vue: '', large: 0, n: 0, du: 0, palier: 0, lent: 0, vif: 0, braise: 1, depuis: 0, monte: 0, t: 0, cadence: [], reve: 0, gerbes: [], ng: 0, flash: 0, teintR: [0.4, 1, 1] };
    let imN = 0, imT = 0;
    const son = racine.FEU_SON ? racine.FEU_SON.creer() : null;
    const tete = document.createElement('div'); tete.className = 'rc-hud';

    const vie = RACCORD.vie({
      preparer: async () => {
        const e = MANOIR.interne();
        await racine.FEU.preparer(e.toile);   // les nuanceurs d'abord, un par un : la pièce continue de vivre
        /* le moteur du module, sur le même contexte ; une braise d'abord, puis le feu prend sous les yeux */
        S.m = racine.FEU.creer(tete, {
          scene: 'foyer', son, qualite: 'normale', auto: false, qualiteAuto: false, intensite: 0.75,
          calque: { canvas: e.toile, W: Math.round((CADRE[2] - CADRE[0]) * Wm), H: Math.round((CADRE[3] - CADRE[1]) * Hm), U: 600, atre: ATRE, forme, echelle: { legere: 0.66, normale: 0.92, haute: 1.1 }, duree: 3, braises: 0.13, dureeSel: 75,
            ampleur: 1.25, braisier: 1.9,
            /* deux bûches en croix et une par-dessus ; le lit de braises plus bas qu'elles, là où la grille le laisse voir */
            buches: [['chene', -0.29, -0.9, 1.05, 0.25], ['chene', 0.31, -0.95, 1.0, -0.27], ['bouleau', 0.02, -2.25, 0.92, -0.07]],
            lit: { y: uy(0.818), w: 310, h: 40 } },
        });
        for (const b of S.m.buches) { b.glow = 0.75; b.char = Math.max(b.char, 0.3); }
        S.tiroir = racine.FEU_OBJETS.creer(S.m, { son, plus: { lettre: {
          n: 'Lettre cachetée', dessin: lettre(), t: 0.15, al: 0.5, d: 9, mo: 0.5, br: 0.4, co: 1, no: 1, reste: 'cendre', cr: 4, quand: 4,
          f: { n: 5, g: 1.9, c: 0.95, s: 0.6, r: 0.42, et: 6 }, s: { d: 0.5, c: [0.34, 0.32, 0.3] }, note: '',
          p(o, A) { if (o.tf > 0.6 && o.tf < 6 && A.cadence(o, 'floc', 0.16)) A.debris({ img: 'flocon', x: o.x + rnd(-0.5, 0.5) * o.hw, y: o.y - rnd(0, 0.5) * o.hh, vx: rnd(-40, 40), vy: -rnd(110, 260), w: rnd(0.016, 0.03) * A.U(), braise: 0.6, noirci: 0.5, vie: rnd(0.9, 2), vole: 1 }); if (A.a(o, 0.2)) A.son('wouf', 0.4); },
        } } });
      },
      reveiller: (dormi) => { if (dormi > 1) S.m.vieillir(dormi); if (dormi > 60) S.tiroir.vider(); S.du = 0.035; },   // après une minute, les choses lancées ont fini de brûler
    });

    /* ---- chaque image de la pièce : faire avancer le feu s'il se voit, puis suivre sa lumière ---- */
    const avant = (dt) => {
      const e = MANOIR.interne(), C = e.C; if (!C) return; S.C = C; S.vue = e.vue.id;
      S.large = S.plan.voit(C, e.w, e.hh) || (e.trans && S.large) || 0;
      const pres = S.vue in PRES;
      S.t += dt;
      /* où en est le rêve : le passage du manoir, suivi sans à-coup (hors de vue, on s'y met d'un coup) */
      const vise = e.passage ? (e.reve ? e.passage.p : 1 - e.passage.p) : /-reve\/?$/.test(e.scene.chemin) ? 1 : 0;
      S.reve = S.large > 0 ? S.reve + borne(vise - S.reve, -dt / 1.6, dt / 1.6) : vise;
      S.flash *= Math.exp(-dt / 0.9);
      /* la cadence réellement montrée, par tranches de deux secondes (elle part avec chaque remarque) */
      const h = performance.now(); if (!imT || h - imT > 5000) { imT = h; imN = 0; } imN++; if (h - imT >= 2000) { S.cadence.push(Math.round(imN * 1000 / (h - imT))); if (S.cadence.length > 30) S.cadence.shift(); imT = h; imN = 0; }
      /* la braise d'attente s'efface quand le vrai feu prend */
      /* le passage ne doit pas se voir : le vrai feu (bûches et flammes) monte en fondu sur le tas, qui ne s'efface qu'ensuite */
      if (S.depuis > 0 || S.lueur.lum > NOMINAL.lum * 0.04) S.depuis += Math.min(dt, 0.1);
      S.monte = borne(S.depuis / 3.5, 0, 1); S.braise = 1 - borne((S.depuis - 2.5) / 3.5, 0, 1);
      if (S.vue === 'foyer') for (const c of e.cercles) { const p = CERCLES[e.w < e.hh ? 'portrait' : 'paysage'][c.vers]; if (p) c.pos = p; }
      if (vie.suivre(S.large > 0)) {
        S.du += dt; S.n++;
        const loin = !pres && S.large < 260; if (loin !== S.loin) S.m.leger(S.loin = loin);
        /* de loin, le même feu, moins souvent ; en dernier recours, une image sur deux de près aussi */
        const pas = pres ? (S.palier > 1 ? 2 : 1) : S.large > 150 ? 2 : 3;
        if (S.n % pas === 0 || S.du > 0.2) { S.m.tracer(Math.min(0.035, S.du) * (1 - 0.5 * S.reve)); S.du = 0; }   // en rêve, tout est deux fois plus lent
        const c = S.m.lueur, lum = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
        const k = 1 - Math.exp(-dt / 0.18); S.lueur.lum += (lum - S.lueur.lum) * k;
        if (lum > 0.002) for (let i = 0; i < 3; i++) S.lueur.t[i] += (c[i] / lum - S.lueur.t[i]) * k;
        juger(e, dt, pres);
      } else if (vie.etat === 'endormie' && son) { S.m.vieillir(dt); }
      /* la pièce répond : puissance et teinte réelles du feu, lissées ; sans feu, il reste la braise */
      if (vie.etat === 'eveillee' || vie.etat === 'endormie') {
        const r = S.lueur.lum / NOMINAL.lum, vise = borne(0.14 + 0.82 * Math.pow(r, 0.6), 0.14, 1.5);
        const k = 1 - Math.exp(-dt / 0.25); S.force += (vise - S.force) * k;
        for (let i = 0; i < 3; i++) { const t = borne(1 + (S.lueur.t[i] / NOMINAL.teinte[i] - 1) * 0.55 * Math.min(1, r * 2), 0.45, 2.1); S.teinte[i] += (t - S.teinte[i]) * k; }
        const n = 0.3 * S.teinte[0] + 0.55 * S.teinte[1] + 0.15 * S.teinte[2]; for (let i = 0; i < 3; i++) S.teinte[i] /= Math.max(0.6, n);
      }
      if (S.braise > 0.001) { const b = S.braise, f = 0.3 + 0.05 * Math.sin(S.t * 1.7), rouge = [1.45, 0.74, 0.5]; S.force = Math.max(S.force * (1 - b), f * b); for (let i = 0; i < 3; i++) S.teinte[i] += (rouge[i] - S.teinte[i]) * b * 0.25; }
      /* la lumière de rêve : turquoise, qui respire lentement, et s'allume à ce qu'on jette */
      S.force1 = S.force; S.teinte1 = S.teinte.slice();
      if (S.reve > 0) {
        const r = S.reve, f = 1.22 + 0.16 * Math.sin(S.t * 0.62) + 0.07 * Math.sin(S.t * 1.9 + 1) + 0.9 * S.flash, b = Math.min(1, S.flash);
        S.force1 += (f - S.force) * r;
        for (let i = 0; i < 3; i++) S.teinte1[i] += ([0.22, 1.12, 1.5][i] * (1 - b) + S.teintR[i] * 1.3 * b - S.teinte[i]) * r;
      }
      if (son) son.volume((1 - 0.65 * S.reve) * PRES[S.vue] || (S.large > 0 ? (1 - 0.65 * S.reve) * borne(S.large / 500, 0.22, 0.5) : 0.14));
      hud(e); barre.classList.toggle('la', pres);
      e.o.marges = { bas: pres ? 100 : 0 };
    };
    /* paliers : si la pièce traîne près du feu, calcul plus léger, puis une image sur deux */
    const juger = (e, dt, pres) => {
      if (!pres || e.trans || S.palier > 1 || navigator.webdriver) { S.lent = 0; return; }
      if (S.vif < 5) { S.vif += dt; return; }
      S.lent = e.cadence > 46 ? S.lent + dt : Math.max(0, S.lent - dt);
      if (S.lent > 4) { S.lent = S.vif = 0; if (++S.palier === 1) S.m.regler({ qualite: 'legere' }); }
    };
    /* visée et traînées des lancers : la toile du moteur étalée sur son plan */
    const hud = (e) => {
      if (!S.m) return;
      const W = Math.round((CADRE[2] - CADRE[0]) * Wm), H = Math.round((CADRE[3] - CADRE[1]) * Hm);
      if (!(S.vue in PRES) || e.trans || !S.large) { tete.style.display = 'none'; return; }
      tete.style.display = '';
      tete.style.transform = RACCORD.matrice(W, H, [[CADRE[0], CADRE[1]], [CADRE[2], CADRE[1]], [CADRE[0], CADRE[3]], [CADRE[2], CADRE[3]]].map(([x, y]) => S.plan.ecran(e.C, x, y, e.w, e.hh)));
    };

    tete.style.width = Math.round((CADRE[2] - CADRE[0]) * Wm) + 'px'; tete.style.height = Math.round((CADRE[3] - CADRE[1]) * Hm) + 'px';
    S.plan = RACCORD.plan({ camera: { pos: [0.27, 2.16, 0], az: 270, demi: 26.3, aspect: 1.5 }, profondeur: 8.1, cadre: CADRE, arche: ARCHE, suie: 0.68, plaque: { cx: 0.5, demi: 0.094, naissance: 0.665, sommet: 0.546 } });

    const ouverture = MANOIR.ouvrir(hote, {
      scene: 'scenes/salon', vue: opts.vue || 'foyer', titre: 'Le salon', champs: { foyer: 32 }, espaceCercles: 240,
      avant, lumiere: () => (S.force1 === undefined ? { force: S.force, teinte: S.teinte } : { force: S.force1, teinte: S.teinte1 }),
      dessiner: (C, v) => {
        const masque = v.id === 'foyer' ? S.masque : null;
        /* le feu d'abord, la braise par-dessus ; la suie n'est posée qu'une fois : par la braise tant qu'elle est là, par le feu ensuite */
        const feu = S.m && S.m.sortie && S.lueur.lum > 0 && (vie.etat === 'eveillee' || vie.etat === 'endormie');
        if (feu && S.monte > 0) S.plan.dessiner(C, v, S.m.sortie.tex, { masque, force: 0.76, voile: S.monte * S.monte * (3 - 2 * S.monte), sansSuie: S.braise > 0.001, reve: S.reve, teinte: teinteFeu(), t: S.t });
        if (S.braise > 0.001) S.plan.dessiner(C, v, null, { masque, braise: S.braise, t: S.t, reve: S.reve });   // la suie vient d'elle tant qu'elle est là
        if (S.reve > 0.001) neiger(C, v);
      },
    });
    const teinteFeu = () => [S.teintR[0], S.teintR[1], S.teintR[2], Math.min(0.8, S.flash) * S.reve];
    let neige = null, glNeige = null;
    const uniNeige = () => {
      if (!neige || glNeige !== MR.gl) { glNeige = MR.gl; neige = MR.programme('neige de rêve', VS_NEIGE(), FS_NEIGE); }
      return neige;
    };
    const neiger = (C, v) => {
      const P = uniNeige().utiliser(), gl = MR.gl, o = S.plan.monde(0, 0), x = S.plan.monde(1, 0), y = S.plan.monde(0, 1), G = new Float32Array(NG * 4), K = new Float32Array(NG * 4);
      S.gerbes.forEach((g, i) => { G.set([g.x, g.y, g.t, g.sorte], i * 4); K.set([...g.c, 1], i * 4); });
      P.m4('uVP', C.VP).v('uO', o).v('uX', MR.V3.moins(x, o)).v('uY', MR.V3.moins(y, o)).v('uCam', S.plan.camera).v('uC', v.pos).m3('uBase', v.b3).tex('uLoin', 0, v.loin).f('uT', S.t).f('uK', S.reve * S.reve).f('uF', 1);
      let l = P.u('uG[0]'); if (l !== null) gl.uniform4fv(l, G); l = P.u('uGC[0]'); if (l !== null) gl.uniform4fv(l, K);
      gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 6 * (NL + NF + NG * NP));
    };
    /* un petit carillon de verre : ce que le feu froid répond */
    let carillon = null;
    const tinter = (notes) => {
      if (!sonner) return;
      try {
        const AC = racine.AudioContext || racine.webkitAudioContext; if (!AC) return; carillon = carillon || new AC(); if (carillon.resume) carillon.resume();
        const t0 = carillon.currentTime;
        notes.forEach((f, i) => { for (const [h, a] of [[1, 0.075], [2.76, 0.022]]) { const o = carillon.createOscillator(), g = carillon.createGain(), t = t0 + i * 0.13; o.frequency.value = f * h; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2 / h); o.connect(g); g.connect(carillon.destination); o.start(t); o.stop(t + 2.3); } });
      } catch (err) { /* sans son */ }
    };
    /* sorte : 1 lettre, 2 sel, 3 autre ; le point est en unités du moteur */
    const gerbe = (sorte, x, y, c, retard = 0) => {
      S.gerbes[S.ng++ % NG] = { x: CADRE[0] + x / Wm, y: CADRE[1] + y / Hm, t: S.t + retard, sorte, c };
      S.teintR = c.slice(); S.flash = 1.2;
    };
    hote.append(tete);
    const barre = document.createElement('div'); barre.className = 'rc-barre';
    await ouverture;
    uniNeige();
    MR.image('raccord/salon-atre.png').then((im) => MR.televerser(im, { brut: true })).then((t) => { S.masque = t; });
    /* contexte graphique perdu (appli mise de côté) : le manoir se rouvre seul, pas le moteur du feu ; on recharge la page */
    MANOIR.interne().toile.addEventListener('webglcontextrestored', () => location.reload());
    hote.append(tete, barre);
    S.plan.preparer();

    /* ---- le tiroir de la barre du bas ---- */
    const bouton = (parent, nom, contenu, faire, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-b' + (cls ? ' ' + cls : ''); b.setAttribute('aria-label', nom); b.title = nom; if (contenu instanceof Node) b.append(contenu); else b.textContent = contenu; b.onclick = faire; parent.append(b); return b; };
    const pret = () => vie.etat === 'eveillee';
    /* un point au hasard de l'âtre, en unités du moteur */
    const auFeu = () => [ATRE.cx + rnd(-0.16, 0.16) * ATRE.ow, ATRE.floor - rnd(0.14, 0.24) * ATRE.oh];
    const lancer = (id) => {
      if (!pret()) return; const [x, y] = auFeu(); S.tiroir.lancerVers(id, x, y);
      if (S.reve > 0.5) { const lettreJetee = id === 'lettre'; gerbe(lettreJetee ? 1 : 3, x, y, lettreJetee ? [0.75, 0.45, 1.15] : { pommedepin: [0.25, 1.1, 0.5], guimauve: [1.15, 0.45, 0.8], mais: [1.15, 0.85, 0.25], boisflotte: [0.25, 0.55, 1.25], sapin: [0.35, 1.15, 0.85] }[id] || [0.6, 1, 1.1], 0.55); tinter(lettreJetee ? [880, 1319, 1760, 2637] : [659, 988, 1319]); }
    };
    const saler = (sel) => { if (!pret()) return; const [x, y] = auFeu(); S.m.regler({ outil: 'sels', sel }); S.m.pointeur('bas', x, y); S.m.pointeur('haut', x, y); S.m.regler({ outil: 'souffle' });
      if (S.reve > 0.5) { const i = racine.FEU_SPECTRE.ORDRE.indexOf(sel), c = REVE_SELS[((i % REVE_SELS.length) + REVE_SELS.length) % REVE_SELS.length]; gerbe(2, x, y - 0.1 * ATRE.oh, c, 0.15); tinter([1047 * Math.pow(2, i / 12), 1568 * Math.pow(2, i / 12)]); }
    };
    const rang = document.createElement('div'); rang.className = 'rc-rang';
    const tiroirs = document.createElement('div'); tiroirs.className = 'rc-tiroir'; barre.append(rang, tiroirs);
    const vignette = (id) => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      if (id === 'lettre') { g.drawImage(lettre(), 2, 12, 60, 40); return c; }
      const im = new Image(); im.onload = () => { const [x, y, l, h] = racine.FEU_OBJETS.CASES[id], k = 60 / Math.max(l, h); g.drawImage(im, x, y, l, h, 32 - l * k / 2, 32 - h * k / 2, l * k, h * k); }; im.src = racine.FEU_IMAGES2.objets; return c;
    };
    for (const [id, nom] of [['lettre', 'Une lettre'], ['pommedepin', 'Une pomme de pin'], ['guimauve', 'Une guimauve'], ['mais', 'Un épi de maïs'], ['boisflotte', 'Du bois flotté'], ['sapin', 'Une branche de sapin']]) bouton(tiroirs, nom, vignette(id), () => lancer(id)).dataset.id = id;
    const sp = racine.FEU_SPECTRE;
    for (const k of sp.ORDRE) { const i = document.createElement('i'); i.style.background = sp.SELS[k].css; bouton(tiroirs, 'Sel de ' + sp.SELS[k].nom, i, () => saler(k), 'rc-sel').dataset.sel = k; }
    const ouvrirTiroir = bouton(rang, 'Lancer quelque chose dans le feu', 'Lancer', () => ouvrir(!barre.classList.contains('ouvert')));
    const ouvrir = (o) => { barre.classList.toggle('ouvert', o); ouvrirTiroir.setAttribute('aria-expanded', o); ouvrirTiroir.textContent = o ? '✕' : 'Lancer'; };
    S.fermerTiroir = () => ouvrir(false);
    bouton(rang, 'Ajouter une bûche', 'Une bûche', () => { if (pret()) S.m.ajouterBuche(); });
    let sonner = false, voulu = true;
    const bSon = bouton(rang, 'Son', 'Son', () => { voulu = !sonner; allumerSon(voulu); });
    const allumerSon = (on) => { if (!son || on === sonner) return; sonner = on; son.allumer(on); bSon.setAttribute('aria-pressed', on); };

    /* ---- le doigt : de près on touche au feu, de loin on s'en approche ---- */
    const ou = (x) => { const e = MANOIR.interne(), b = hote.getBoundingClientRect(), p = S.C && S.plan.image(S.C, x.clientX - b.left, x.clientY - b.top, e.w, e.hh); return p && { x: p[0], y: p[1], u: [ux(p[0]), uy(p[1])] }; };
    let pris = null, toque = null;
    const surToile = (x) => x.target === MANOIR.interne().toile;
    hote.addEventListener('pointerdown', (x) => {
      if (voulu && x.isTrusted) allumerSon(true);
      if (!surToile(x) || pris !== null) return;
      const p = ou(x); if (!p || !S.large || !S.plan.dans(p.x, p.y, 0.008)) return;
      S.fermerTiroir();
      if (!(S.vue in PRES) || !pret()) { toque = { id: x.pointerId, x: x.clientX, y: x.clientY }; return; }
      x.stopPropagation(); x.preventDefault(); pris = x.pointerId;
      if (S.reve > 0.5) { gerbe(3, ...p.u, [0.5, 1.05, 1.15]); S.flash = 0.35; tinter([1568]); }
      try { MANOIR.interne().toile.setPointerCapture(x.pointerId); } catch (err) { /* rien */ }
      S.m.regler({ outil: S.m.surBuche(...p.u) ? 'buches' : 'souffle' });   // sur une bûche : on tisonne ; ailleurs : on souffle
      S.m.pointeur('bas', ...p.u, x.timeStamp);
    }, true);
    hote.addEventListener('pointermove', (x) => { if (x.pointerId !== pris) return; x.stopPropagation(); const p = ou(x); if (p) S.m.pointeur('bouge', ...p.u); }, true);
    const fin = (x) => {
      if (x.pointerId === pris) { pris = null; x.stopPropagation(); const p = ou(x) || { u: [0, 0] }; S.m.pointeur(x.type === 'pointerup' ? 'haut' : 'annule', ...p.u, x.timeStamp); }
      if (toque && x.pointerId === toque.id) { if (x.type === 'pointerup' && Math.hypot(x.clientX - toque.x, x.clientY - toque.y) < 10 && !(S.vue in PRES)) MANOIR.aller('foyer'); toque = null; }
    };
    hote.addEventListener('pointerup', fin, true); hote.addEventListener('pointercancel', fin, true);
    vie.preparer();
    SALONFEU.etat = S; SALONFEU.vie = vie; SALONFEU.lancer = lancer; SALONFEU.saler = saler;
    return SALONFEU;
  };
})(typeof window !== 'undefined' ? window : globalThis);
