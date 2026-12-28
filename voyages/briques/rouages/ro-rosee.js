/* Le Temps des rouages — la Goutte de rosée : toute une machine de nuit (serpentin givré, alambic, chaîne à godets, balance, rouages) travaille
   jusqu'à l'aube pour poser UNE goutte sur une feuille. 1. Calcul pur (essai-futiles.mjs) : forme des gouttes par Young-Laplace, rouages, cycle.
   2. Outils de dessin partagés avec « la roue qui attend » (RO.futiles) : ce que le métal ne sait pas faire, dessiné dans son image avant le flou.
   3. La scène. Sons : RO.dire('son', { genre, force, hauteur }). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const PI = Math.PI, T = 2 * PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t, mod = (x, n) => ((x % n) + n) % n;
const hasard = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], k: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mel: (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)], len: (a) => Math.hypot(a[0], a[1], a[2]) };
const R = RO.rosee = {};

/* ================= 1. CALCUL PUR ================= */
/* l'eau : longueur capillaire sqrt(γ/ρg) = 2,71 mm à 10 °C. La goutte est à sa vraie taille. */
const CAP = R.CAP = 2.71;
/* Young-Laplace à symétrie de révolution, depuis le sommet : dφ/ds = 2/R0 + signe·h/a² − sinφ/x. signe = −1 pendante (h vers le haut), +1 posée (h vers le bas). */
const profil = R.profil = (R0, signe, fin) => { const ds = R0 / 160, L = [[0, 0, 0]]; let x = 0, h = 0, f = 0, vol = 0;
  for (let i = 0; i < 1400; i++) { const d = (f_, x_, h_) => [Math.cos(f_), Math.sin(f_), x_ < 1e-6 ? 1 / R0 : 2 / R0 + signe * h_ / (CAP * CAP) - Math.sin(f_) / x_];
    const a = d(f, x, h), b = d(f + a[2] * ds / 2, x + a[0] * ds / 2, h + a[1] * ds / 2); const nx = x + b[0] * ds, nh = h + b[1] * ds; f += b[2] * ds; vol += PI * ((x + nx) / 2) ** 2 * (nh - h); x = nx; h = nh; L.push([x, h, f]);
    if (fin(x, h, f, vol, L) || x <= 0) break; }
  return { L, vol, R0 }; };
/* la goutte pendue à un bec de rayon rb : la famille des formes, du volume nul au plus grand volume qui tienne */
R.pendantes = (rb) => { const F = [];
  /* les deux premiers passages du profil par le rayon du bec */
  const passages = (R0) => { let prev = 0; const c = []; profil(R0, -1, (x, h, f, vol, L) => { if ((prev < rb) !== (x < rb)) c.push({ monte: x > prev, vol, n: L.length, L }); prev = x; return c.length > 1 || f > 3.1 || f < 0 || h > 4 * CAP; }); return c.map((q) => ({ monte: q.monte, vol: q.vol, R0, L: q.L.slice(0, q.n) })); };
  /* on balaie les rayons au sommet : les petites gouttes sont des calottes (premier passage), les grosses se referment en col (second passage) */
  const petites = [], grosses = [];
  for (let R0 = rb * 3; R0 > rb * 0.88; R0 *= 0.996) { const c = passages(R0); if (c[1] && !c[1].monte) grosses.push(c[1]); if (c[0] && c[0].monte && c[0].vol < 2.6 * rb * rb * rb) petites.push(c[0]); }
  for (const q of petites.concat(grosses).sort((a, b) => a.vol - b.vol)) if (!F.length || q.vol > F[F.length - 1].vol + 0.2) F.push(q);
  return F; };
/* la goutte posée de volume donné (angle de contact : feuille velue, hydrophobe) */
R.posee = (vol, contact) => { let a = 0.05, b = 12, p = null; for (let k = 0; k < 36; k++) { const R0 = (a + b) / 2; p = profil(R0, 1, (x, h, f) => f >= contact); if (p.vol > vol) b = R0; else a = R0; } return p; };
/* un profil → n+1 points (x, y) réguliers le long de l'arc, y = 0 au point le plus bas */
R.points = (p, n, pendante) => { const L = p.L, H = L[L.length - 1][1], o = []; for (let i = 0; i <= n; i++) { const t = i / n * (L.length - 1), k = Math.min(L.length - 2, Math.floor(t)), u = t - k, x = mel(L[k][0], L[k + 1][0], u), h = mel(L[k][1], L[k + 1][1], u); o.push([Math.max(0, x), pendante ? h : H - h]); } if (!pendante) o.reverse(); return o; }; // toujours de bas en haut

/* le cycle d'une nuit : 6 minutes */
const C = R.CYCLE = { duree: 360, naissance: 150, hesite: 298, chute: 330, pose: 333.4, rayon: 341, fige: 339, evapore: 357 };
/* volume de la goutte au bec, en part du plus grand volume possible */
R.volume = (t) => { if (t < C.naissance || t >= C.chute) return 0; if (t < C.hesite) return 0.7 * Math.pow((t - C.naissance) / (C.hesite - C.naissance), 0.8); const u = (t - C.hesite) / (C.chute - C.hesite); return borne(0.7 + 0.3 * u + 0.045 * Math.sin(u * 17) * (1 - u), 0, 1); };
R.aube = (t) => (t < 16 ? 1 - lisse(1, 16, t) : lisse(284, 346, t));
R.allure = (t) => 1 - lisse(C.fige - 3, C.fige + 1, t) * (1 - lisse(C.evapore, C.evapore + 3, t)); // la machine s'arrête pour regarder

/* les rouages du fond : chaque roue engrène sa mère à la distance exacte m(z1+z2)/2, ou partage son arbre */
R.MODULE = 2.2;
R.rouages = (graine, n) => { const h = hasard(graine), m = R.MODULE, L = [{ x: 0, y: 270, z: 40, plan: 0, a0: 0, k: 1, mere: -1 }];
  const rayon = (z) => m * z / 2, libre = (x, y, z, plan, mere) => x > -188 + rayon(z) && x < 188 - rayon(z) && y > 36 + rayon(z) && y < 600 - rayon(z) && L.every((q, i) => i === mere || q.plan !== plan || Math.hypot(q.x - x, q.y - y) > rayon(q.z) + rayon(z) + 2.6 * m);
  for (let essai = 0; essai < 30000 && L.length < n; essai++) { const i = h() < 0.6 ? L.length - 1 : Math.floor(h() * L.length), p = L[i];
    if (h() < 0.28) { const plan = (p.plan + 1 + Math.floor(h() * 3)) % 4, z = p.z > 30 ? 14 + Math.floor(h() * 8) : 36 + Math.floor(h() * 26); if (libre(p.x, p.y, z, plan, i)) L.push({ x: p.x, y: p.y, z, plan, a0: p.a0, k: p.k, mere: i, arbre: true }); continue; }
    const z = h() < 0.35 ? 14 + Math.floor(h() * 10) : 26 + Math.floor(h() * 34), d = m * (p.z + z) / 2, phi = h() * T, x = p.x - Math.sin(phi) * d, y = p.y + Math.cos(phi) * d;
    if (!libre(x, y, z, p.plan, i)) continue; const a0 = phi + PI - (0.5 - (phi - p.a0) * p.z / T) * T / z; L.push({ x, y, z, plan: p.plan, a0, k: -p.k * p.z / z, mere: i }); }
  return L; };

/* la chaîne sans fin : deux pignons de 14 dents, pas de 15 mm */
const CH = R.CHAINE = { x: 0, y0: 342, droit: 9, dents: 14, pas: 11 }; CH.r = CH.dents * CH.pas / T; CH.n = CH.droit * 2 + CH.dents; CH.L = CH.n * CH.pas; CH.H = CH.droit * CH.pas;
R.surChaine = (s) => { s = mod(s, CH.L); const H = CH.H, r = CH.r, arc = PI * r; // on monte à gauche, on descend à droite
  if (s < H) return [CH.x - r, CH.y0 + s, 0, 1]; s -= H; if (s < arc) { const a = PI - s / r; return [CH.x + Math.cos(a) * r, CH.y0 + H + Math.sin(a) * r, Math.sin(a), -Math.cos(a)]; } s -= arc;
  if (s < H) return [CH.x + r, CH.y0 + H - s, 0, -1]; s -= H; const a = -s / r; return [CH.x + Math.cos(a) * r, CH.y0 + Math.sin(a) * r, Math.sin(a), -Math.cos(a)]; };

/* ================= 2. OUTILS DE DESSIN (partagés) ================= */
const Fu = RO.futiles = RO.futiles || {};
let gl = null, prog = null, progG = null, copie = null;
const VS = (RO.metal ? RO.metal.INVITE_VS : '') + `uniform mat4 uIV;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;uniform mat4 uVP,uM;uniform int uMode;out vec3 vP,vN;out vec2 vU;out vec3 vL;
void main(){vU=aU;vL=aP;if(uMode==0){vP=aP;vN=vec3(0.);gl_Position=vec4(aP.xy,.999995,1.);vec4 w=uIV*vec4(aP.xy,1.,1.);vA=(uVPa*vec4(w.xyz/w.w,1.)).xyw;return;}vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*aN;gl_Position=uVP*p;vA=(uVPa*(uMa*vec4(aP,1.))).xyw;}`;
const COMMUN = (RO.metal ? RO.metal.INVITE_FS : '') + `in vec3 vP,vN,vL;in vec2 vU;layout(location=0)out vec4 o;uniform int uMode;uniform vec3 uO,uAv,uCle,uCleC,uAmb,uSol;uniform vec2 uFo;uniform float uAube,uT;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float br(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
/* le ciel : nuit bleue, étoiles, puis aube rose au ras de l'horizon */
vec3 ciel(vec3 d){float y=d.y;vec3 nuit=mix(vec3(.007,.019,.066),vec3(.0016,.0042,.022),smoothstep(-.15,.55,y));vec3 aube=mix(vec3(.34,.27,.27),mix(vec3(.24,.22,.27),vec3(.085,.12,.21),smoothstep(.08,.5,y)),smoothstep(-.12,.14,y));vec3 c=mix(nuit,aube,uAube*uAube);
 vec2 q=vec2(atan(d.x,-d.z),asin(clamp(y,-1.,1.)))*95.;vec2 i=floor(q),f=fract(q)-.5;float a=h(vec3(i,1.)),b=h(vec3(i,2.)),e=h(vec3(i,3.));float r=length(f-vec2(a-.5,b-.5)*.7);if(e>.88)c+=mix(vec3(.6,.75,1.3),vec3(1.3,1.,.7),a)*smoothstep(.115,.03,r)*(.35+pow(h(vec3(i,4.)),3.)*7.)*(1.-smoothstep(.1,.8,uAube))*(.8+.2*sin(uT*2.+a*40.));return c;}
vec4 sortie(vec3 c,float a,bool fondu){float zz=dot(vP-uO,uAv),k=(zz-uFo.x)/max(zz,1e-3);k=clamp(sign(k)*max(0.,abs(k)-.10)*uFo.y,-1.,1.);return vec4(c/(1.+max(c.r,max(c.g,c.b))),fondu?a:k);}
`;
const FS = COMMUN + `uniform mat4 uIV;uniform vec4 uC,uG;uniform sampler2D uTx;uniform float uFl;
void main(){mv=mouvement(vA,uId,uMode==0?5.9e4:dot(vP-uO,uAv));
if(uMode==0){vec4 p=uIV*vec4(vP.xy,1.,1.);vec3 d=normalize(p.xyz/p.w-uO);vec3 c=vec3(.0016,.0019,.0032);
 /* la grande verrière au fond : on voit le ciel entre ses plombs */
 float t=(uG.x-uO.z)/min(d.z,-1e-4);if(d.z<0.&&uG.w>.5){vec2 w=uO.xy+d.xy*t;float L=uG.y,H=uG.z;float dedans=step(abs(w.x),L)*step(w.y,H+sqrt(max(0.,1.-w.x*w.x/(L*L)))*L*.55)*step(-60.,w.y);
  if(dedans>.5){vec3 s=ciel(d);
   /* la campagne au loin : trois lignes de collines dans la brume, floues */
   float au=smoothstep(0.,1.,uAube);vec3 jour=mix(vec3(.36,.29,.28),mix(vec3(.25,.25,.30),vec3(.10,.15,.25),smoothstep(330.,640.,w.y)),smoothstep(150.,360.,w.y));jour+=vec3(.16,.09,.04)*exp(-dot((w-vec2(-250.,200.))*vec2(1.,1.9),(w-vec2(-250.,200.))*vec2(1.,1.9))/22000.);s=mix(s,jour,au*.92);
   for(int k=0;k<3;k++){float fk=float(k);float cr=190.-fk*52.+(br(vec3(w.x*.0085+fk*17.,fk*3.,0.))-.5)*(64.+fk*14.)+(br(vec3(w.x*.06,fk,5.))-.5)*7.*fk;float m=smoothstep(cr+12.-fk*3.,cr-12.+fk*3.,w.y);vec3 col=mix(vec3(.004,.008,.022)*(1.-fk*.22),mix(vec3(.19,.19,.24),vec3(.045,.062,.075),fk*.5),au);float brume=exp(-pow((w.y-cr+46.)/26.,2.))*au;col=mix(col,vec3(.33,.31,.33),brume*.75);s=mix(s,col,m);}
  vec2 g=abs(fract(vec2(w.x/150.+.5,w.y/190.+.3))-.5)*vec2(150.,190.);float plomb=smoothstep(3.,5.,min(g.x,g.y));float bord=smoothstep(0.,14.,L-abs(w.x));c=mix(vec3(.004,.004,.006),s,plomb*bord);}}
 else if(uG.w<.5){vec2 q=vP.xy*vec2(.5,.5);float hh=exp(-dot(q-vec2(0.,.08),q-vec2(0.,.08))*5.);c=vec3(.0085,.0125,.026)*hh*1.6+vec3(.0012,.0013,.002);}
 o=vec4(c/(1.+max(c.r,max(c.g,c.b))),uFl);return;}
vec3 E=normalize(uO-vP),N=normalize(vN);if(dot(N,E)<0.)N=-N;vec3 L=uCle;float nl=dot(N,L),nv=max(dot(N,E),0.),fr=pow(1.-nv,4.);vec3 H=normalize(L+E),Re=reflect(-E,N);vec3 c;float a=1.;bool f=false;
if(uMode==1){/* la feuille : nervures, velours, transparence */float u=vU.x,v=vU.y,av=abs(v);
 float mid=exp(-av*av*520./(1.+(1.-u)*2.));float ph=fract((u-av*.34-av*av*.16)*7.2),sec=exp(-pow((ph-.5)*(11.+av*9.),2.))*smoothstep(.96,.35,av)*smoothstep(.02,.1,av);
 vec3 q=vL*.85;float ret=abs(br(q)-.5)+abs(br(q*2.3+7.)-.5)*.5;float fin=smoothstep(.13,.02,ret)*.55;float ner=clamp(mid+sec*.75+fin*.35,0.,1.);
 float taches=br(vL*.11),g=br(vL*4.2);vec3 base=mix(vec3(.020,.085,.016),vec3(.055,.17,.022),taches);base=mix(base,vec3(.17,.30,.055),ner*.85);base*=.86+.28*g;
 vec3 ng=normalize(N+(vec3(br(vL*1.7),br(vL*1.7+31.),br(vL*1.7+57.))-.5)*.55*(1.-ner));float d=max(0.,(dot(ng,L)+.25)/1.25);
 float proj=exp(-dot(vP.xz-vec2(-6.,218.),vP.xz-vec2(-6.,218.))/24000.);c=base*(uAmb*2.2+uCleC*d*(1.+.55*proj)+vec3(.58,.78,1.05)*proj*(1.-uAube*.75));c+=base*vec3(1.6,2.2,.5)*max(0.,-dot(N,L)+.2)*uAube*.7;/* velours : un duvet qui s'allume en rasance */float poil=step(.74,br(vL*7.))*br(vL*2.);c+=(uAmb*1.2+uCleC*.09)*pow(1.-nv,2.6)*(.45+1.1*poil)*vec3(.8,1.,.75);c+=uCleC*pow(max(0.,dot(ng,H)),22.)*.05;
 /* sous la goutte : son ombre, et au cœur la lumière qu'elle concentre */vec3 g0=vP-uG.xyz;g0.y*=.3;float dd=length(g0-vec3(-L.x,0.,-L.z)*uG.w*.5)/max(uG.w,.001);if(uG.w>0.){c*=1.-.8*exp(-dd*dd*.8);c+=(uCleC*.45+uSol*1.4)*vec3(.55,1.,.25)*exp(-dd*dd*9.)*.55;}}
else if(uMode==2){/* verre soufflé */vec3 env=ciel(Re)*1.6+vec3(1.4,1.5,1.9)*smoothstep(.90,.975,dot(Re,normalize(vec3(-.65,.35,.66))))*(.35+.65*uAube)+vec3(.5,.7,1.3)*smoothstep(.9,.985,dot(Re,normalize(vec3(.9,.1,.35))))*.8+uCleC*pow(max(0.,dot(N,H)),120.)*2.;c=env+vec3(.10,.15,.24)*fr+uC.rgb*.01;a=clamp(.035+.55*fr+dot(env,vec3(.35))*.6,0.,.9)*uC.a;c/=max(a,.2);f=true;}
else if(uMode==3){/* eau dans les vases */c=uC.rgb*(uAmb+uCleC*.3)+ciel(Re)*(.3+fr)+uCleC*pow(max(0.,dot(N,H)),90.)*1.5;a=clamp(uC.a+fr*.5,0.,.92);c/=1.;f=true;}
else if(uMode==4){/* givre */float g=br(vP*.55)*.55+br(vP*1.6)*.45;float k=smoothstep(.78-uC.a*.45,.86-uC.a*.3,g);if(k<.02)discard;float sc=step(.93,br(vP*3.3+floor(uT*1.5)));c=vec3(.62,.72,.9)*(uAmb*3.+uCleC*max(0.,nl*.6+.4))*.8+sc*vec3(1.5,1.8,2.4)*.5;a=k;f=true;}
else if(uMode==5){/* lueur douce */float r=length(vU*2.-1.);float k=smoothstep(1.,0.,r);float grain=mix(1.,br(vec3(vU*7.,uT*.25+uC.r*9.))*1.6,uG.x);a=clamp(uC.a*k*k*grain,0.,1.);c=uC.rgb;f=true;}
else if(uMode==6){/* gravé : une image de texte */vec4 t=texture(uTx,vU);c=t.rgb*t.rgb*(uAmb*1.5+uCleC*(.25+.6*max(0.,nl)))*uC.rgb+uCleC*pow(max(0.,dot(N,H)),30.)*.12;}
else if(uMode==7){/* porcelaine blanche à filet d'or */float or_=smoothstep(.03,.012,abs(vU.y-uC.x))+smoothstep(.022,.008,abs(vU.y-uC.y));vec3 bl=vec3(.80,.77,.70);c=bl*(uAmb*.9+uCleC*pow(max(0.,(nl+.35)/1.35),2.)*1.05)*(.72+.28*smoothstep(0.,.5,nv));vec3 env=vec3(.9,.85,.75)*smoothstep(.86,.96,dot(Re,normalize(vec3(-.6,.4,.7))))+vec3(.3,.45,.8)*smoothstep(.85,.97,dot(Re,normalize(vec3(.9,.15,.3))));c+=env*(.06+.6*fr);if(or_>.01)c=mix(c,vec3(1.,.66,.22)*(.15+max(0.,nl)*.7)+env*vec3(1.,.7,.3),min(1.,or_));}
else if(uMode==8){/* le thé */float r=length(vU);c=mix(vec3(.22,.055,.002),vec3(.62,.24,.010),smoothstep(.45,1.,r))*(uAmb+uCleC*.75);c+=vec3(1.,.8,.55)*smoothstep(.93,.985,dot(Re,normalize(vec3(-.45,.75,.45))))*.7+vec3(.30,.20,.10)*fr;}
else if(uMode==9){/* biscuit doré */float g=br(vL*.9)*.6+br(vL*2.7)*.4;vec3 b=mix(vec3(.50,.25,.06),vec3(.80,.52,.19),g);float r=length(vU);b=mix(b,vec3(.30,.11,.02),smoothstep(.72,1.02,r));vec3 ng=normalize(N+(vec3(br(vL*1.3),br(vL*1.3+9.),br(vL*1.3+21.))-.5)*.8);c=b*(uAmb*1.5+uCleC*max(0.,(dot(ng,L)+.3)/1.3)*.8);}
else if(uMode==11){/* noyer sombre : le fil et les veines, sans reflet bleu */vec3 q=vec3(vP.x*.006,0.,vP.z*.055);float o1=br(q*1.7)*2.2;float veine=br(vec3(vP.x*.004,0.,vP.z*.22+o1*3.))*.65+br(vec3(vP.x*.02,3.,vP.z*.9+o1*7.))*.35;c=mix(uC.rgb*.45,uC.rgb*1.7,smoothstep(.3,.72,veine))*(uAmb*1.5+uCleC*max(0.,nl)*.85)+uCleC*pow(max(0.,dot(N,H)),22.)*.006;}
else{a=uC.a*(.3+.7*fr);c=uC.rgb+vec3(1.,.8,.5)*pow(max(0.,dot(N,H)),20.);f=true;}
o=sortie(c,a,f);}`;
/* la goutte : deux réfractions, ce qu'il y a derrière vu à l'envers, le ciel et la lampe en reflet */
const FS_GOUTTE = COMMUN + `uniform mat4 uVP;uniform vec4 uG;uniform sampler2D uTx,uLo;uniform vec3 uLr;uniform float uLt,uOk;
/* la machine, renversée dans la boule comme dans un objectif : le haut de la goutte montre le bas, la gauche montre la droite */
vec3 image(vec2 n){float r2=dot(n,n);vec2 m=.5-n*vec2(uLt/uLr.x,uLt)*(.82+.62*r2*r2);vec3 t=texture(uLo,m).rgb;t=t*t;t=t/(1.04-.78*min(t,vec3(.98)))*.72;float bord=smoothstep(.0,.04,min(min(m.x,1.-m.x),min(m.y,1.-m.y)));return mix(vec3(.01,.012,.02),t,bord);}
void main(){mv=mouvement(vA,uId,uMode==0?5.9e4:dot(vP-uO,uAv));vec3 E=normalize(uO-vP),N=normalize(vN);if(dot(N,E)<0.)N=normalize(N-E*dot(N,E)*2.);float nv=max(dot(N,E),0.);
 vec3 d1=refract(-E,N,.75);vec3 r=vP-uG.xyz;float t=max(0.,-2.*dot(d1,r));vec3 q=vP+d1*t;vec3 n2=normalize(q-uG.xyz);vec3 d2=refract(d1,-n2,1.333);if(dot(d2,d2)<.01)d2=reflect(d1,-n2);
 vec3 dr=normalize(cross(-E,vec3(0.,1.,0.))),ha=cross(dr,-E);vec2 n=vec2(dot(N,dr),dot(N,ha));
 vec3 c=(uOk>.5?image(n):ciel(normalize(d2))*1.3+vec3(.004,.006,.012))*vec3(.92,.98,1.03);
 /* au travers on voit aussi la feuille, renversée, au bas de la boule */
 vec4 pr=uVP*vec4(q+d2*uG.w*2.2,1.);vec2 m=pr.xy/pr.w*.5+.5;vec4 s=texture(uTx,clamp(m,0.,1.));vec3 dv=s.rgb/(1.-min(.97,max(s.r,max(s.g,s.b))));float bas=smoothstep(-.52,-.86,n.y)*step(.0,m.y)*step(m.y,1.);c=mix(c,dv*1.25,bas*.85);
 float fr=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-E,N);vec3 env=ciel(R)*1.4+vec3(2.6,2.4,2.2)*smoothstep(.965,.99,dot(R,normalize(vec3(-.55,.55,.62))))+vec3(.5,.75,1.5)*smoothstep(.93,.99,dot(R,normalize(vec3(.85,.2,-.1))));c=c*(1.-fr)+env*fr;
 c+=env*.035;c*=1.-.45*smoothstep(.45,.08,nv)*(1.-fr);/* le cerne sombre des gouttes */
 vec3 H=normalize(uCle+E);c+=uCleC*pow(max(0.,dot(N,H)),600.)*9.;
 /* le premier rayon la traverse : l'éclat d'un côté, la flamme concentrée de l'autre */
 float tr=pow(max(0.,dot(normalize(d2),uCle)),24.);c+=uSol*(tr*14.+pow(max(0.,dot(N,H)),300.)*30.+pow(max(0.,-dot(N,uCle)*.8+.2),3.)*1.6*nv);
 o=sortie(c,1.,false);}`;
const maillage = (P, N, U, I, vivant) => { const n = P.length / 3, B = new Float32Array(n * 8); for (let i = 0; i < n; i++) B.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 8); const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, B, vivant ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, k, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 32, d); }); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, ib, n: I.length, B }; };
/* nappe paramétrée : f(u,v) rend le point ; les normales sont prises par différences */
Fu.nappe = (nu, nv, f, uv) => { const P = [], N = [], U = [], I = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), du = V.sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = V.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))), n = V.n(V.x(du, dv)); P.push(...p); N.push(...n); U.push(...(uv ? uv(u, v, p) : [u, v])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } return maillage(P, N, U, I); };
/* un tube le long d'une ligne brisée lissée */
Fu.tube = (pts, r, n) => { const L = []; for (let i = 0; i < pts.length - 1; i++) { const g = (j) => pts[borne(j, 0, pts.length - 1)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let q = 0; q < 10; q++) { const t = q / 10; L.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } } L.push(pts[pts.length - 1]); return L; };
Fu.id = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const Mm = new Float32Array(16);
Fu.mat = (x, y, z, o) => { Mm.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]); return Mm; };
const VPm = RO.m4 && RO.m4.neuf(), PPm = RO.m4 && RO.m4.neuf(), VVm = RO.m4 && RO.m4.neuf(), IVm = RO.m4 && RO.m4.neuf();
Fu.V = V; Fu.hasard = hasard; Fu.borne = borne; Fu.lisse = lisse; Fu.mel = mel; Fu.mod = mod;
/* le dessin en cours : posé par la scène, appelé juste avant que le métal ne résolve son image (avant la profondeur de champ) */
let enCours = null;
if (RO.resoudre) { const r0 = RO.resoudre; RO.resoudre = (g, c) => { if (enCours && (c.fm || c.rz)) dessiner(g, c); r0(g, c); }; }
const dessiner = (g, cible) => { const { cam, f, lum } = enCours, sc = RO.metal.scene, bo = sc.boite, E = cam.oeil, W = cam.vise, dist = Math.hypot(E[0] - W[0], E[1] - W[1], E[2] - W[2]), av = V.n(V.sub(W, E));
  RO.m4.perspective(PPm, cam.fov || 0.6, RO.l / RO.h, Math.max(0.5, dist * 0.02), dist + ((bo[5] - bo[2]) + sc.rayon) * 3 + 200); RO.metal.decaler(PPm); const I = RO.metal.invites; RO.m4.regarder(VVm, E[0], E[1], E[2], W[0], W[1], W[2], 0, 1, 0); RO.m4.mul(VPm, PPm, VVm); RO.m4.inverse(IVm, VPm);
  const net = cam.net || dist, fo0 = (cam.ouverture === undefined ? 1 : cam.ouverture) * 0.72 * Math.min(1, Math.pow(300 / net, 1.7));
  const commun = (p) => { gl.useProgram(p.p); const u = p.u; gl.uniformMatrix4fv(u.uVP, false, VPm); gl.uniform3fv(u.uO, E); gl.uniform3fv(u.uAv, av); gl.uniform2f(u.uFo, net, fo0 < 0.05 ? 0 : fo0); gl.uniform3fv(u.uCle, lum.cle); gl.uniform3fv(u.uCleC, lum.cleC); gl.uniform3fv(u.uAmb, lum.amb); gl.uniform3fv(u.uSol, lum.sol || [0, 0, 0]); gl.uniform1f(u.uAube, lum.aube); gl.uniform1f(u.uT, lum.t); };
  commun(prog); I.debut(prog); const u = prog.u; gl.uniformMatrix4fv(u.uIV, false, IVm); gl.uniform1f(u.uFl, fo0 < 0.05 || net > 700 ? 0 : Math.min(0.22, fo0 * 0.35)); gl.uniform1i(u.uTx, 0);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  const D = { cible, l: cible.l, h: cible.h, VP: VPm, E, av, droite: V.n(V.x(av, [0, 1, 0])), haut: null,
    tracer(m, mode, mat, coul, gg, tex) { gl.uniform1i(u.uMode, mode); gl.uniformMatrix4fv(u.uM, false, mat || Fu.id); gl.uniform4fv(u.uC, coul || [1, 1, 1, 1]); gl.uniform4fv(u.uG, gg || [0, 0, 0, 0]); if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); } I.place(prog, mat || Fu.id, m); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); },
    fondu(oui, addi) { I.fondre(!!oui); if (oui) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, addi ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } },
    /* une lueur, face à l'œil */
    lueur(p, rx, ry, coul, grain) { const d = V.n(V.sub(E, p)), r = V.n(V.x([0, 1, 0], d)), h = V.x(d, r); this.tracer(Fu.quad, 5, Fu.mat(V.k(r, rx), V.k(h, ry), d, p), coul, [grain || 0, 0, 0, 0]); },
    ciel(g0) { gl.depthMask(false); this.tracer(Fu.plein, 0, null, null, g0); gl.depthMask(true); },
    /* copie de ce qui est déjà peint, pour voir au travers */
    copier() { if (!copie || copie.l !== cible.l || copie.h !== cible.h) { if (copie) RO.jeter(gl, copie); copie = RO.cible(gl, cible.l, cible.h); } const f = cible.fm || cible.f; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copie.f); gl.blitFramebuffer(0, 0, cible.l, cible.h, 0, 0, cible.l, cible.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); return copie.t; },
    goutte(m, centre, rayon, lentille) { const t = this.copier(); commun(progG); I.regler(progG); const v = progG.u; gl.uniformMatrix4fv(v.uM, false, Fu.id); gl.uniform1i(v.uMode, 1); gl.uniform4f(v.uG, centre[0], centre[1], centre[2], rayon); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(v.uTx, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lentille && lentille.pret ? lentille.t : t); gl.uniform1i(v.uLo, 1); gl.uniform1f(v.uOk, lentille && lentille.pret ? 1 : 0); if (lentille) { gl.uniform3fv(v.uLr, lentille.r); gl.uniform1f(v.uLt, lentille.tan); }
      I.place(progG, Fu.id, m); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.activeTexture(gl.TEXTURE0); commun(prog); } };
  D.haut = V.x(D.droite, av); f(D); gl.depthMask(true); gl.disable(gl.BLEND); I.fondre(false); gl.bindVertexArray(null); };
/* rendre : la caméra, ce qu'on ajoute au métal, les lumières */
Fu.rendre = (cam, f, lum, o) => { enCours = { cam, f, lum }; try { RO.metal.rendre(cam, o); } finally { enCours = null; } };
/* le studio prêté : on change les couleurs des lampes, on les rend en partant */
let lampes0 = null;
Fu.lampes = (teintes) => { const X = RO.metal.BOITES; if (!lampes0) lampes0 = X.map((b) => b.l.slice()); X.forEach((b, i) => { const q = teintes[i] || [1, 1, 1]; b.l[0] = lampes0[i][0] * q[0]; b.l[1] = lampes0[i][1] * q[1]; b.l[2] = lampes0[i][2] * q[2]; }); };
Fu.rendreLampes = () => { if (lampes0) { RO.metal.BOITES.forEach((b, i) => { b.l[0] = lampes0[i][0]; b.l[1] = lampes0[i][1]; b.l[2] = lampes0[i][2]; }); lampes0 = null; } };
/* les pièces de métal d'une scène : toutes sur mesure, placées par leur matrice */
Fu.atelier = () => {
  const L = [], fiches = {}; let entrees = null;
  return { L,
    /* id, centre, rayon d'encombrement, dessin(M, fin) ; extra : dents, module */
    piece(id, c, r, dessin, extra) { fiches[id] = { c: c.slice(), r }; L.push(Object.assign({ id, type: 'surmesure', p: [c[0], c[1]], z: c[2], ep: 8, r, module: borne(r * 0.08, 2, 10), dessin: (M, fin) => { dessin(M, fin); for (let i = 0; i < M.D.length; i++) M.I.push(M.D[i]); M.D.length = 0; } }, extra || {})); },
    poser() { const F = RO.formes; if (!F.surmesure) F.surmesure = (M, o, fin) => o.dessin(M, fin); const sc = RO.metal.poser({ pieces: L, arbres: [], cadrans: [], bati: [] }, { angle: () => 0 }); entrees = {}; for (const e of sc.liste) { entrees[e.id] = e; const q = fiches[e.id]; e.matrice = new Float32Array(12); this.placer(e.id, q.c); } return sc; },
    /* place : point, angle autour de z, puis lacet autour de y */
    placer(id, p, a, lacet) { const e = entrees && entrees[id]; if (!e) return; const c = Math.cos(a || 0), s = Math.sin(a || 0), k = Math.cos(lacet || 0), q = Math.sin(lacet || 0), m = e.matrice; m[0] = k * c; m[1] = -k * s; m[2] = q; m[3] = p[0]; m[4] = s; m[5] = c; m[6] = 0; m[7] = p[1]; m[8] = -q * c; m[9] = q * s; m[10] = k; m[11] = p[2]; e.cx = p[0]; e.cy = p[1]; e.z0 = p[2] - 12; e.z1 = p[2] + 12; e.z = p[2]; },
    matrice(id, m, p) { const e = entrees && entrees[id]; if (!e) return; e.matrice.set(m); e.cx = p[0]; e.cy = p[1]; e.z0 = p[2] - 12; e.z1 = p[2] + 12; e.z = p[2]; },
    oublier() { entrees = null; } }; };
/* outils de taille */
Fu.T = { mat(M, nom, fini) { M.mat = RO.formes.mat(nom); M.fini = RO.formes.FINIS[fini || 'trait']; },
  tube(M, pts, r, n) { RO.formes.tube(M, pts, r, n || 10); },
  boite(M, x0, y0, x1, y1, z0, z1, c) { RO.formes.plaque(M, [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], z0, z1, c || 1.5, 0); },
  /* solide de révolution d'axe vertical : profil [rayon, hauteur] */
  tour(M, x, y, z, pr, n) { RO.formes.vers(M, RO.formes.debout(x, y, z), () => RO.formes.revolution(M, pr.map((p) => [p[0], p[1], p[2] || 0]), n || 24)); },
  barre(M, a, b, r, n) { RO.formes.tube(M, [a, b], r, n || 8); },
  anneau(M, x, y, z, R0, r, plan, n) { const L = []; for (let i = 0; i < (n || 32); i++) { const a = T * i / (n || 32); L.push(plan === 'h' ? [x + Math.cos(a) * R0, y, z + Math.sin(a) * R0] : [x + Math.cos(a) * R0, y + Math.sin(a) * R0, z]); } RO.formes.tube(M, L, r, 8, true); } };
Fu.preparer = async (g) => { if (gl === g && prog) return; gl = g; copie = null; prog = RO.programme(g, VS, FS, 'futiles'); progG = RO.programme(g, VS, FS_GOUTTE, 'goutte');
  Fu.quad = Fu.nappe(1, 1, (u, v) => [u * 2 - 1, v * 2 - 1, 0], (u, v) => [u, v]); Fu.plein = maillage([-1, -1, 0, 3, -1, 0, -1, 3, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 2, 0, 0, 2], [0, 1, 2]); Fu.maillage = maillage; Fu.gl = g; };
if (RO.preparer) RO.preparer(Fu.preparer);

/* ================= 3. LA SCÈNE ================= */
const son = (genre, force, hauteur) => RO.dire && RO.dire('son', { genre, force, hauteur: hauteur || 1 });
const BEC = R.BEC = [-30, 186, 236], RB = 1.9, G_ = R.GROSSI = 3.6; // le bec d'argent d'où tombe la goutte ; G_ : la goutte, sa feuille et son bec sont montrés grossis
/* la feuille : u de la queue à la pointe, v d'un bord à l'autre */
const FE = R.FEUILLE = { base: [148, 90, 196], pointe: [-150, 114, 240], creux: 0.47, demi: 84, chute: 0.6 };
R.nervure = (u) => [mel(FE.base[0], FE.pointe[0], u), mel(FE.base[1], FE.pointe[1], u) - 46 * u * (1 - u) - 17 * Math.exp(-((u - FE.creux) ** 2) * 22) + 40 * u ** 6, mel(FE.base[2], FE.pointe[2], u) + 14 * Math.sin(u * PI)];
const largeur = (u) => FE.demi * Math.pow(Math.max(0, Math.sin(PI * Math.pow(u, 0.72))), 0.82) * (1 + 0.045 * (mod(u * 17, 1) - 0.5) * Math.sin(PI * u));
R.feuille = (u, v) => { const p = R.nervure(u), d = V.n(V.sub(FE.pointe, FE.base)), s = V.n(V.x(d, [0, 1, 0])), w = largeur(u), av = Math.abs(v), ph = mod((u - av * 0.34 - av * av * 0.16) * 7.2, 1);
  const y = p[1] + 13 * v * v * (w / FE.demi) + 3 * v * v * v * v * Math.sin(u * 14 + v * 2) - 1.3 * Math.exp(-((ph - 0.5) ** 2) * 60) * (1 - av) + 2 * Math.sin(ph * PI) * av * (1 - av) * 1.6 - 0.5 * Math.exp(-v * v * 420);
  return [p[0] + s[0] * v * w, y, p[2] + s[2] * v * w]; };
/* le point le plus bas de la nervure : le creux où la goutte s'arrête */
R.plusBas = () => { let b = 0, y = 1e9; for (let u = 0; u <= 1; u += 0.001) { const h = R.nervure(u)[1]; if (h < y) { y = h; b = u; } } return b; };

const A = Fu.atelier(), mailles = {}, S = R.etat = { t: 148, vu: 0, elan: 0, xm: 0, /* la première visite arrive peu avant la naissance de la goutte */ pousse: null, buee: [], ondes: 0, roule: { u: FE.chute, v: 0, du: 0, dv: 0, choc: 0 }, pret: false, dejaTombe: false, lent: 0 };
let famille = null, poseeRef = null, volMax = 0, goutte = null, rouages = null, sc = null, lentille = null, plan = null;

/* ---- le métal ---- */
const construire = () => { const F = RO.formes, K = Fu.T; A.L.length = 0; rouages = R.rouages(11, 92);
  /* le socle et son filet */
  A.piece('socle', [0, 0, 40], 320, (M) => { K.mat(M, 'noyer', 'mat'); K.boite(M, -222, 2, 222, 26, -178, 236, 5); K.mat(M, 'acier-bleui'); K.boite(M, -228, -8, 228, 2, -184, 242, 3); K.mat(M, 'argent', 'rond'); for (const z of [237, -179]) K.barre(M, [-218, 14, z - 40], [218, 14, z - 40], 1.6); for (const x of [-202, -68, 68, 202]) K.tour(M, x, -40, 160, [[0, 32], [13, 30], [8, 22], [14, 10], [17, 2], [0, 0]], 20); });
  /* les rouages de nuit : quatre plans, serrés derrière l'axe */
  const PLANS_Z = [-52, -70, -88, -106];
  rouages.forEach((q, i) => { const z = PLANS_Z[q.plan], m = R.MODULE, mat = i % 3 === 0 ? 'argent' : i % 3 === 1 ? 'acier-bleui' : 'acier';
    A.piece('roue' + i, [q.x, q.y, z], m * q.z / 2 + 4, (M, fin) => { K.mat(M, mat, 'rond'); F.roue(M, { dents: q.z, module: m, ep: q.z < 24 ? 11 : 7, rayons: q.z < 24 ? 0 : 3 + (i % 4), alesage: 3, matiere: mat }, fin); }, { dents: q.z, module: m });
    if (!q.arbre) A.piece('axe' + i, [q.x, q.y, -86], 14, (M, fin) => { K.mat(M, 'argent', 'trait'); K.barre(M, [0, 0, -36], [0, 0, 40], 2.2, 8); K.mat(M, 'acier-bleui', 'rond'); F.vis(M, 0, 0, 41, 4, fin, i); }); });
  /* la nef qui porte tout : deux paires de colonnes et deux arcs */
  for (const [i, q] of [[-206, -122, 620], [-122, -130, 640], [122, -130, 640], [206, -122, 620]].entries()) A.piece('montant' + i, [q[0], 320, q[1]], 340, (M) => { const h = q[2] - 26; K.mat(M, 'acier-bleui'); K.tour(M, 0, -294, 0, [[0, h + 26], [3, h + 20], [8, h + 8], [4, h], [5.5, h * 0.66], [9, h * 0.64], [5.5, h * 0.62], [6, h * 0.34], [9, h * 0.32], [6, h * 0.3], [7, 20], [12, 10], [14, 0], [0, 0]], 16); K.mat(M, 'argent', 'rond'); for (const k of [0.12, 0.5, 0.86]) K.anneau(M, 0, -294 + h * k, 0, 7.4, 1.6, 'h', 20); });
  A.piece('arc', [0, 620, -126], 280, (M) => { for (const [r, h, e] of [[206, 70, 3.6], [122, 92, 2.6]]) { const L = []; for (let i = 0; i <= 48; i++) { const a = PI * i / 48; L.push([-Math.cos(a) * r, Math.sin(a) * h + (r > 150 ? -6 : 14), 0]); } K.mat(M, r > 150 ? 'argent' : 'acier-bleui'); K.tube(M, L, e, 10); } K.mat(M, 'argent'); for (let i = 1; i < 12; i++) { const a = PI * i / 12; K.barre(M, [-Math.cos(a) * 122, Math.sin(a) * 92 + 14, 0], [-Math.cos(a) * 206, Math.sin(a) * 70 - 6, 0], 1.1, 6); } K.mat(M, 'or', 'poli'); RO.formes.boule(M, 0, 112, 0, 8, 1); });
  for (const [i, y] of [60, 205, 455].entries()) A.piece('traverse' + i, [0, y, -130], 230, (M) => { K.mat(M, 'argent'); K.barre(M, [-206, 0, 0], [206, 0, 0], 3, 10); K.mat(M, 'acier-bleui'); for (const x of [-206, -122, 0, 122, 206]) F.vis(M, x, 0, 4, 5, 1, x); });
  /* en haut, le serpentin d'argent sur l'axe, sous sa cloche ; deux tuyaux en descendent vers les alambics */
  A.piece('serpentin', [0, 0, -10], 640, (M, fin) => { K.mat(M, 'argent'); K.tube(M, serpentin(fin > 1 ? 40 : 18), 5, fin > 1 ? 14 : 8); K.tube(M, [[0, 590, 0], [0, 610, 0], [0, 626, 0]], 4, 8); K.tube(M, Fu.tube([[58, 478, 0], [34, 470, 6], [8, 466, 10], [0, 456, 10]]), 3.4, 10);
    K.mat(M, 'acier-bleui', 'rond'); K.anneau(M, 0, 468, 0, 76, 4.4, 'h', 48); K.anneau(M, 0, 588, 0, 66, 2.8, 'h', 48); K.mat(M, 'argent'); for (let k = 0; k < 6; k++) { const a = k * T / 6 + 0.3; K.barre(M, [Math.cos(a) * 68, 468, Math.sin(a) * 68], [Math.cos(a) * 64, 588, Math.sin(a) * 64], 1.8); }
    for (const c of [-1, 1]) { K.barre(M, [c * 76, 468, 0], [c * 200, 455, -112], 3); K.tube(M, Fu.tube([[c * 70, 466, 0], [c * 120, 440, 10], [c * 156, 340, 20], [c * 150, 230, 30], [c * 150, 160, 40]]), 3.2, 10); }
    K.mat(M, 'acier-bleui', 'rond'); K.tour(M, 0, 626, 0, [[0, 16], [6, 14], [10, 6], [24, 2], [26, 0], [0, 0]], 24); K.tour(M, 0, 444, 10, [[0, 0], [3, 1], [15, 12], [17, 13], [14, 13], [2, 3], [0, 3]], 24); });
  /* les deux alambics, sur leurs trépieds */
  for (const c of [-1, 1]) A.piece('alambic' + (c + 1), [c * 150, 0, 40], 180, (M) => { K.mat(M, 'argent', 'rond'); K.anneau(M, 0, 70, 0, 32, 2.8, 'h', 40); for (let k = 0; k < 3; k++) { const a = k * T / 3 + 2; K.tube(M, Fu.tube([[Math.cos(a) * 32, 70, Math.sin(a) * 32], [Math.cos(a) * 42, 48, Math.sin(a) * 42], [Math.cos(a) * 46, 26, Math.sin(a) * 46]]), 2.8, 8); }
    K.mat(M, 'argent'); K.tube(M, Fu.tube([[-c * 30, 68, 4], [-c * 62, 50, 6], [-c * 100, 40, -10], [-c * 150, 48, -60]]), 3, 10); K.mat(M, 'acier-bleui', 'rond'); K.tour(M, 0, 140, 0, [[0, 18], [11, 15], [13, 4], [8, 0], [0, 0]], 24); });
  /* la chaîne à godets : elle descend l'eau de l'entonnoir à la balance */
  for (const [k, y] of [CH.y0, CH.y0 + CH.H].entries()) { A.piece('pignon' + k, [CH.x, y, 0], CH.r + 8, (M, fin) => { K.mat(M, 'acier', 'rond'); for (const z of [-9, 9]) F.vers(M, F.place(0, 0, z), () => F.roue(M, { dents: CH.dents, module: 2 * CH.r / CH.dents * 0.94, ep: 4, rayons: 4, alesage: 3.4 }, fin)); K.mat(M, 'argent'); K.barre(M, [0, 0, -52], [0, 0, 19], 3.4, 12); K.mat(M, 'acier-bleui', 'rond'); F.vis(M, 0, 0, 19, 6, fin, 1); }, { dents: CH.dents, module: CH.r * 2 / CH.dents }); }
  for (let i = 0; i < CH.n; i++) A.piece('maillon' + i, [CH.x, CH.y0, 0], 12, (M) => { K.mat(M, i % 2 ? 'argent' : 'acier'); for (const z of i % 2 ? [-12.5, 12.5] : [-10, 10]) K.boite(M, -2.2, -6.6, 2.2, 6.6, z - 0.7, z + 0.7, 0.5); K.mat(M, 'acier-bleui'); K.barre(M, [0, -5.5, -14], [0, -5.5, 14], 1.4, 6); });
  for (let i = 0; i < CH.n / 4; i++) A.piece('godet' + i, [CH.x, CH.y0, 0], 18, (M) => { K.mat(M, 'argent', 'rond'); F.vers(M, F.debout(-10, -6, 0), () => F.revolution(M, [[0, 0, 0], [4.6, 0.4, 0], [7.2, 4.6, 0.3], [8, 10.6, 0.8], [8.6, 11, 1], [7.3, 11, 0], [6.6, 5.4, -0.6], [3.8, 1.5, -1], [0, 1.2, 0]], 18)); K.mat(M, 'acier-bleui'); K.barre(M, [-10, 3, 0], [0, 0, 0], 1.1, 6); });
  A.piece('rigole', [0, 340, 0], 120, (M) => { K.mat(M, 'argent'); K.tube(M, Fu.tube([[-30, -18, 4], [-54, -24, 6], [-82, -34, 4], [-103, -50, 0]]), 2.6, 10); K.tour(M, -30, -26, 4, [[0, 0], [3, 1], [13, 11], [15, 12], [12, 12], [2, 3], [0, 3]], 24); });
  /* la balance, en travers de l'axe, d'une finesse absurde */
  A.piece('colonne', [0, 26, -34], 320, (M, fin) => { K.mat(M, 'acier-bleui'); K.tour(M, 0, 0, 0, [[0, 280], [2, 278], [3, 270], [2.2, 262], [3.6, 200], [6.4, 192], [3.8, 184], [5, 60], [9, 52], [5, 44], [14, 24], [28, 8], [32, 0], [0, 0]], 28); K.mat(M, 'argent', 'rond'); for (const y of [90, 140, 236]) K.anneau(M, 0, y, 0, 6, 1.2, 'h', 20); K.mat(M, 'rubis', 'poli'); F.boule(M, 0, 283, 0, 3.2, fin); K.mat(M, 'argent'); K.barre(M, [0, 283, 0], [0, 283, 34], 1.6, 8); });
  A.piece('fleau', [0, 310, 0], 130, (M, fin) => { K.mat(M, 'argent'); K.tube(M, [[-108, 0, 0], [-54, 1.6, 0], [0, 3, 0], [54, 1.6, 0], [108, 0, 0]], 1.6, 8); K.tube(M, Fu.tube([[-108, 0, 0], [-56, -10, 0], [-12, -3, 0]]), 0.8, 6); K.tube(M, Fu.tube([[12, -3, 0], [56, -10, 0], [108, 0, 0]]), 0.8, 6); for (const x of [-80, -54, -28, 28, 54, 80]) K.barre(M, [x, 1.6 - Math.abs(x) * 0.012, 0], [x * 0.93, -9 + Math.abs(x - Math.sign(x) * 56) * 0.15, 0], 0.5, 5);
    K.mat(M, 'acier-bleui'); K.barre(M, [0, 2, 8], [0, -96, 8], 0.9, 6); K.tour(M, 0, -104, 8, [[0, 10], [0.9, 8], [3.6, 2], [0, 0]], 10); K.mat(M, 'or', 'poli'); for (const x of [-108, 108]) K.anneau(M, x, -3, 0, 3.4, 0.7, 'v', 16); F.boule(M, 0, 8, 0, 4, fin); });
  A.piece('secteur', [0, 214, 12], 60, (M) => { K.mat(M, 'argent', 'rond'); const L = []; for (let i = 0; i <= 30; i++) { const a = -0.34 + 0.68 * i / 30; L.push([Math.sin(a) * 92, 96 - Math.cos(a) * 92, 0]); } K.tube(M, L, 1.3, 6); K.mat(M, 'acier-bleui'); for (let i = -8; i <= 8; i++) { const a = i * 0.04, l = i % 4 ? 4 : 8; K.barre(M, [Math.sin(a) * 92, 96 - Math.cos(a) * 92, 1], [Math.sin(a) * (92 - l), 96 - Math.cos(a) * (92 - l), 1], 0.5, 5); } });
  for (const k of [0, 1]) A.piece('plateau' + k, [k ? 108 : -108, 307, 0], 90, (M) => { K.mat(M, 'argent'); for (let j = 0; j < 3; j++) { const a = j * T / 3 + 0.4; K.barre(M, [0, -4, 0], [Math.cos(a) * 24, -60, Math.sin(a) * 24], 0.55, 5); } K.mat(M, 'argent', 'rond'); K.tour(M, 0, -68, 0, [[0, 0], [12, 0.6], [22, 4], [27, 9], [28, 9.6], [25.4, 9.6], [20, 5.4], [0, 2]], 32);
    if (k) { K.mat(M, 'or', 'poli'); for (let j = 0; j < 5; j++) K.tour(M, -12 + j * 6, -64, (j % 2) * 8 - 4, [[0, 6 - j * 0.6], [1, 5.4 - j * 0.6], [2.6 - j * 0.25, 4 - j * 0.6], [2.6 - j * 0.25, 0], [0, 0]], 10); } });
  /* de la balance au réservoir, du réservoir au bec : le col de cygne vient vers nous */
  A.piece('cygne', [BEC[0], BEC[1], BEC[2]], 280, (M) => { const p = (x, y, z) => [x - BEC[0], y - BEC[1], z - BEC[2]], b = RB * G_;
    K.mat(M, 'argent'); K.tube(M, Fu.tube([p(-108, 238, 0), p(-90, 222, 8), p(-52, 226, 16), p(-20, 244, 26)]), 2.6, 10); K.tube(M, Fu.tube([p(-20, 204, 30), p(-20, 206, 76), p(-22, 216, 160), p(-28, 216, 218), p(BEC[0], BEC[1] + 18, BEC[2] - 1), p(BEC[0], BEC[1] + 9, BEC[2])]), 3.4, 12);
    K.mat(M, 'argent', 'rond'); K.tour(M, 0, 0, 0, [[b * 0.7, 0.4], [b, 0], [b + 1.1, 1, 1], [b + 0.3, 6], [4.4, 13], [5.4, 17], [3.6, 19]], 36); K.mat(M, 'acier-bleui', 'rond'); K.tour(M, p(-20, 244, 26)[0], p(-20, 244, 26)[1], p(-20, 244, 26)[2], [[0, 16], [6, 13], [9, 4], [4, 0], [0, 0]], 20); K.tour(M, p(-20, 200, 28)[0], p(-20, 200, 28)[1], p(-20, 200, 28)[2], [[0, 8], [7, 6], [8, 0], [0, 0]], 20); });
  /* le support de la feuille */
  A.piece('tige', [0, 0, 0], 260, (M) => { const b = FE.base; K.mat(M, 'bronze-vert'); K.tube(M, Fu.tube([[b[0] - 3, b[1] + 1, b[2]], [b[0] + 24, b[1] - 8, b[2] - 4], [b[0] + 40, b[1] - 36, b[2] - 6], [b[0] + 38, 30, b[2] - 4]]), (t) => 2.6 + t * 2.4, 12);
    K.mat(M, 'argent', 'rond'); K.tour(M, b[0] + 38, 26, b[2] - 4, [[0, 18], [6, 15], [8, 8], [17, 3], [20, 0], [0, 0]], 24); K.anneau(M, b[0] + 39, b[1] - 38, b[2] - 6, 6, 1.6, 'h', 20); });
  /* deux volants silencieux au sommet */
  for (const c of [-1, 1]) A.piece('volant' + (c + 1), [c * 164, 540, -44], 60, (M) => { K.mat(M, 'argent'); for (let k = 0; k < 4; k++) { const a = k * T / 4; K.barre(M, [0, 0, 0], [Math.cos(a) * 34, Math.sin(a) * 34, 0], 1.1, 6); F.vers(M, F.tourne(a, 0, 0, 0), () => K.boite(M, 17, -2, 36, 10, -0.6, 0.6, 0.4)); } K.mat(M, 'acier-bleui', 'rond'); F.vis(M, 0, 0, 3, 5, 1, 0); });
};
const serpentin = (par) => { const L = [], tours = 6; for (let i = 0; i <= tours * par; i++) { const t = i / (tours * par), a = t * tours * T; L.push([Math.cos(a) * 56, 582 - t * 104, Math.sin(a) * 56]); } return L; };
/* le chemin de l'eau, de haut en bas : serpentin, entonnoir, godets, rigole, plateau, réservoir, bec */
const CHEMIN = [[0, 478, -10], [0, 456, 0], [-6, 440, 4], [-24, 420, 4], [-25, 342, 4], [-30, 322, 4], [-54, 316, 6], [-82, 306, 4], [-103, 290, 0], [-108, 244, 0], [-90, 222, 8], [-52, 226, 16], [-20, 240, 26], [-20, 204, 30], [-20, 208, 90], [-22, 216, 160], [-28, 214, 218], [-30, 196, 236]];

/* ---- ce qui n'est pas du métal ---- */
const tailler = () => { const gv = Fu.nappe(96, 40, (u, v) => R.feuille(u * 0.996 + 0.002, v * 2 - 1), (u, v) => [u, v * 2 - 1]); mailles.feuille = gv;
  const rev = (pr, x, y, z, n) => Fu.nappe(n || 48, pr.length - 1, (u, v) => { const i = v * (pr.length - 1), k = Math.min(pr.length - 2, Math.floor(i)), t = i - k, r = mel(pr[k][0], pr[k + 1][0], t), h = mel(pr[k][1], pr[k + 1][1], t); return [x + Math.cos(u * T) * r, y + h, z + Math.sin(u * T) * r]; });
  const cloche = [[78, 0], [79, 8]]; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI / 2; cloche.push([76 * Math.cos(a) + 0.5, 112 + 46 * Math.sin(a)]); } mailles.cloche = rev(cloche, 0, 466, -10, 64);
  const ballon = [[0, 0]]; for (let i = 1; i <= 16; i++) { const a = -PI / 2 + i / 16 * PI * 0.86; ballon.push([Math.cos(a) * 40, 40 + Math.sin(a) * 40]); } ballon.push([10, 82], [10, 100]);
  mailles.ballons = [-150, 150].map((x) => rev(ballon, x, 46, 40, 48)); mailles.eaux = [-150, 150].map((x) => [0.12, 0.3, 0.5, 0.68].map((k) => { const pr = [[0, 2]], h = 4 + 50 * k; for (let i = 1; i <= 12; i++) { const y = 2 + (h - 2) * i / 12, q = (y - 40) / 40; pr.push([Math.sqrt(Math.max(0, 1 - q * q)) * 37, y]); } pr.push([0, h]); return rev(pr, x, 46, 40, 36); }));
  mailles.reservoir = rev([[0, 0], [12, 2], [21, 13], [22, 22], [17, 34], [7, 38], [7, 44]], -20, 200, 27, 36);
  mailles.givre = Fu.nappe(360, 10, (u, v) => { const g = u * 6 * T, a = v * T, c = Math.cos(g), q = Math.sin(g), r = 56 + Math.cos(a) * 6.4; return [c * r, 582 - u * 104 + Math.sin(a) * 6.4, -10 + q * r]; });
  mailles.filets = [[[0, 470, 10], [0, 456, 10], [-6, 440, 6], [-24, 420, 4]]].map((q) => { const L = Fu.tube(q); return Fu.nappe(L.length - 1, 8, (u, v) => { const k = Math.min(L.length - 2, Math.floor(u * (L.length - 1))), p = V.mel(L[k], L[k + 1], u * (L.length - 1) - k), a = v * T; return [p[0] + Math.cos(a) * 3.4, p[1], p[2] + Math.sin(a) * 3.4]; }); });
  /* la goutte : un maillage de révolution qu'on remet en forme à chaque image */
  goutte = Fu.nappe(56, 40, (u, v) => [Math.cos(u * T) * Math.sin(v * PI), -Math.cos(v * PI), -Math.sin(u * T) * Math.sin(v * PI)]); };
/* former : profil [x, y] (41 points, de bas en haut), centre, déformations */
const former = (pts, o, sx, sy, modes, pente) => { const B = goutte.B, NU = 56, NV = 40; let q = 0;
  for (let j = 0; j <= NV; j++) { const x = pts[j][0], y = pts[j][1], a = pts[Math.max(0, j - 1)], b = pts[Math.min(NV, j + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nr = j === 0 || j === NV ? 0 : ty, ny = j === 0 ? -1 : j === NV ? 1 : -tx;
    for (let i = 0; i <= NU; i++) { const g = i / NU * T, c = Math.cos(g), s = -Math.sin(g); let k = 1; if (modes) { const mu = (j / NV) * 2 - 1; k += modes[0] * (1.5 * mu * mu - 0.5) + modes[1] * (2.5 * mu * mu * mu - 1.5 * mu) * c + (modes[2] || 0) * Math.sin(g * 3) * (1 - mu * mu); }
      const X = x * c * sx * k, Y = y * sy * (modes ? 1 + modes[0] * 0.4 : 1), Z = x * s * sx * k; B[q] = o[0] + X + (pente || 0) * (Y / (pts[NV][1] || 1)); B[q + 1] = o[1] + Y; B[q + 2] = o[2] + Z; B[q + 3] = nr * c / sx; B[q + 4] = ny / sy; B[q + 5] = nr * s / sx; q += 8; } }
  gl.bindBuffer(gl.ARRAY_BUFFER, goutte.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B); };
const G3 = (L) => L.map((p) => [p[0] * G_, p[1] * G_]);
const lireFamille = () => { if (famille) return; famille = R.pendantes(RB); volMax = famille[famille.length - 1].vol; poseeRef = R.posee(volMax * 0.96, 2.45); };
const pendanteDe = (part) => { const v = volMax * part; let i = 0; while (i < famille.length - 2 && famille[i + 1].vol < v) i++; const a = famille[i], b = famille[i + 1], u = borne((v - a.vol) / (b.vol - a.vol || 1), 0, 1), A_ = R.points(a, 40, true), B_ = R.points(b, 40, true), o = A_.map((p, k) => [mel(p[0], B_[k][0], u), mel(p[1], B_[k][1], u)]); return G3(o); };
const boule = (r) => Array.from({ length: 41 }, (_, j) => [Math.sin(j / 40 * PI) * r, r - Math.cos(j / 40 * PI) * r]);
/* où est la goutte à l'instant t, et de quelle forme : { pts (bas → haut), o (point le plus bas), sx, sy, modes, rayon, posee } */
R.etatGoutte = (t, roule) => { lireFamille(); const part = R.volume(t), R3 = G_ * Math.cbrt(3 * volMax * 0.96 / (4 * PI));
  if (t < C.naissance) return null;
  if (t < C.chute) { const k = Math.max(0.05, part), pts = pendanteDe(k), h = pts[40][1], tr = lisse(C.hesite + 8, C.chute, t); const petit = lisse(0, 0.16, part); const P = k < 0.16 ? pts.map((p) => [p[0], p[1]]) : pts; return { pts: P, o: [BEC[0] + Math.sin(t * 31) * 0.09 * tr, BEC[1] - h * petit + 0.1, BEC[2]], sx: petit < 1 ? mel(0.45, 1, petit) : 1, sy: petit, modes: [0.012 * tr * Math.sin(t * 23), 0.02 * tr * Math.sin(t * 17), 0], rayon: h / 2, fixe: false }; }
  const cible = R.nervure(FE.chute), rp = G3(R.points(poseeRef, 40, false)), hp = rp[40][1], depart = BEC[1] - pendanteDe(1)[40][1], sol = cible[1] - 0.9;
  if (t < C.pose) { const u = (t - C.chute) / (C.pose - C.chute), y = mel(depart, sol, u * u), m = lisse(0, 0.22, u), a = pendanteDe(1), b = boule(R3); const pts = a.map((p, k) => [mel(p[0], b[k][0], m), mel(p[1], b[k][1], m)]); const w = (t - C.chute) * 9.5, e = 0.3 * Math.exp(-u * 1.3) * m; return { pts, o: [BEC[0], y, mel(BEC[2], cible[2], u)], sx: 1, sy: 1, modes: [e * Math.cos(w), e * 0.25 * Math.sin(w * 1.7), 0], rayon: R3, vole: u }; }
  const d = t - C.pose, ev = lisse(C.evapore - 1.5, C.duree - 0.3, t); if (ev >= 0.995) return null;
  const q = roule || R.roulis(d), p = R.nervure(q.u), lat = R.feuille(q.u, q.v); const choc = (roule ? q.choc : 0.55 * Math.exp(-d * 2.6)) * Math.cos(d * 13); const sy = 1 - choc * 0.6 - 0.02 * Math.exp(-d * 0.3) * Math.sin(d * 9), sx = 1 / Math.sqrt(sy), k = Math.cbrt(1 - ev * 0.985);
  return { pts: rp, o: [lat[0], lat[1] + 0.3 - Math.max(0, choc) * 0.4, lat[2]], sx: sx * k * (1 + ev * 0.5), sy: sy * k * (1 - ev * 0.45), modes: [0, 0.03 * Math.exp(-d * 0.7) * Math.sin(d * 11), 0], rayon: hp / 2 * k, posee: true, ev }; };
/* le roulis après la chute : un pendule amorti qui descend au creux */
R.roulis = (d) => { const bas = R.plusBas(), k = Math.exp(-d * 0.55); return { u: bas + (FE.chute - bas) * k * (Math.cos(d * 1.9) + 0.29 * Math.sin(d * 1.9)), v: 0.05 * k * Math.sin(d * 3.1), choc: 0.5 * Math.exp(-d * 2.6) }; };

/* ---- la vie ---- */
const poserMetal = () => { const t = S.xm;
  rouages.forEach((q, i) => { const a = q.a0 + q.k * t * 0.22; A.placer('roue' + i, [q.x, q.y, [-64, -82, -100][q.plan]], a); });
  const s = -t * 8, ang = -s / CH.r; for (let k = 0; k < 2; k++) A.placer('pignon' + k, [CH.x, k ? CH.y0 + CH.H : CH.y0, 0], ang);
  for (let i = 0; i < CH.n; i++) { const p = R.surChaine(s + i * CH.pas); A.placer('maillon' + i, [p[0], p[1], 0], Math.atan2(-p[2], p[3])); }
  for (let i = 0; i < CH.n / 4; i++) { const p = R.surChaine(s + i * 4 * CH.pas + CH.pas / 2); A.placer('godet' + i, [p[0], p[1], 0], Math.atan2(-p[2], p[3])); }
  /* la balance : elle s'emplit goutte à goutte, verse, et recommence */
  const plein = mod(t / 46, 1), verse = lisse(0.9, 0.94, plein) * (1 - lisse(0.95, 1, plein)), beta = 0.06 * (lisse(0, 0.9, plein) - 0.5) * (1 - verse) - 0.07 * verse + 0.005 * Math.sin(S.t * 2.3) + S.ondes * 0.02 * Math.sin(S.t * 11);
  A.placer('fleau', [0, 310, 0], beta); for (const k of [0, 1]) { const x = k ? 108 : -108; A.placer('plateau' + k, [Math.cos(beta) * x, 310 + Math.sin(beta) * x - 3, 0], 0.012 * Math.sin(S.t * 1.7 + k * 2) + S.ondes * 0.03 * Math.sin(S.t * 9 + k)); }
  for (const c of [-1, 1]) A.placer('volant' + (c + 1), [c * 164, 540, -44], c * t * 7.3); };
const lumieres = () => { const a = R.aube(S.t), ray = lisse(C.rayon, C.rayon + 2.5, S.t) * (1 - lisse(C.rayon + 9, C.rayon + 16, S.t));
  Fu.lampes([[mel(0.26, 0.78, a) + ray * 0.4, mel(0.38, 0.64, a) + ray * 0.25, mel(0.74, 0.66, a)], [mel(0.35, 0.9, a), mel(0.5, 0.55, a), mel(0.9, 0.6, a)], [0.85, mel(0.95, 0.75, a), 1.05], [0.85, mel(0.95, 0.75, a), 1.05], [0.8, 0.8, 1.1], [mel(0.4, 1.4, a), mel(0.55, 0.8, a), mel(1, 0.8, a)]]);
  const cle = V.n([-0.62, mel(0.66, 0.42, ray), mel(0.55, -0.06, ray * 0.6)]);
  return { aube: a, ray, cle, cleC: [mel(0.30, 0.80, a), mel(0.44, 0.70, a), mel(0.85, 0.66, a)], amb: [mel(0.030, 0.085, a), mel(0.045, 0.078, a), mel(0.10, 0.10, a)], sol: [ray * 1.6, ray * 0.95, ray * 0.45], t: S.t }; };

/* ---- la caméra ---- */
const PLANS = R.PLANS = {
  ensemble: { v: [0, 286, 60], d: 830, az: -0.05, el: 0.1, fov: 0.84, ouv: 0.45 },
  serpentin: { v: [0, 528, -10], d: 390, az: 0.34, el: 0.02, fov: 0.46, ouv: 1.1 },
  alambic: { v: [-126, 120, 30], d: 360, az: -0.34, el: 0.18, fov: 0.46, ouv: 1.1 },
  chaine: { v: [-12, 385, 0], d: 340, az: 0.46, el: 0.08, fov: 0.48, ouv: 1.1 },
  balance: { v: [-6, 272, 0], d: 500, az: -0.3, el: 0.04, fov: 0.48, ouv: 1.1 },
  rouages: { v: [50, 250, -70], d: 430, az: 0.6, el: -0.04, fov: 0.55, ouv: 1.1 },
  feuille: { v: [-6, 120, 214], d: 600, az: 0.2, el: 0.33, fov: 0.42, ouv: 0.9 },
  bec: { v: [BEC[0], BEC[1] - 10, BEC[2]], d: 250, az: -0.2, el: 0.06, fov: 0.36, ouv: 0.8 },
  chute: { suit: 1, d: 420, az: 0.04, el: 0.2, fov: 0.4, ouv: 0.8 },
  pres: { suit: 1, d: 156, az: 0.14, el: 0.46, fov: 0.36, ouv: 0.8 } };
const MONTAGE = ['ensemble', 'serpentin', 'chaine', 'balance', 'alambic', 'rouages', 'feuille', 'ensemble'];
R.plan = (t) => (t < 30 ? 'ensemble' : t >= C.naissance + 14 && t < C.naissance + 34 ? 'bec' /* la goutte vient de naître : on la montre */ : t < 278 ? MONTAGE[Math.floor((t - 30) / 24) % MONTAGE.length] : t < 290 ? 'ensemble' : t < 306 ? 'feuille' : t < 329 ? 'bec' : t < 333 ? 'chute' : t < 351 ? 'pres' : t < 355 ? 'feuille' : t < 357 ? 'pres' : 'feuille');
const cam = { oeil: [0, 0, 0], vise: [0, 0, 0], fov: 0.5, net: 1000, ouverture: 1, zone: 520, echelle: 190, studio: { c: [0, 280, 30], e: 420, chaud: 0, froid: 1.4 } };
let pose = null, posG = [-30, 150, 236];
const viser = (dt, net) => { const nom = plan || (S.pousse && S.t < S.pousse.fin ? 'pres' : S.vu < 16 && S.t < 278 ? 'ensemble' : R.plan(S.t)), /* en arrivant, d'abord toute la machine */ P = PLANS[nom], v = P.suit ? posG : P.v, proche = P.d < 400;
  const paysage = Math.min(1.15, Math.max(1, 1.6 / Math.max(1.2, (RO.l || 1280) / (RO.h || 800))));
  const but = [v[0], v[1] - (RO.hp < 500 && (nom === 'ensemble' || nom === 'feuille') ? 30 : 0), v[2], Math.log(P.d), P.az + 0.035 * Math.sin(S.t * 0.09), P.el, P.fov * paysage, P.ouv];
  if (!pose || net) pose = but.slice(); else { const k = 1 - Math.exp(-dt * (proche ? 1.5 : 0.8)), kv = P.suit ? 1 - Math.exp(-dt * 7) : k; for (let i = 0; i < 8; i++) pose[i] += (but[i] - pose[i]) * (i < 3 ? kv : k); }
  const M = S.main, d = Math.exp(pose[3]) * (M ? M.zoom : 1), az = pose[4] + (M ? M.az : 0), el = borne(pose[5] + (M ? M.el : 0), -0.2, 0.9);
  for (let i = 0; i < 3; i++) cam.vise[i] = pose[i]; cam.oeil[0] = pose[0] + Math.sin(az) * Math.cos(el) * d; cam.oeil[1] = pose[1] + Math.sin(el) * d; cam.oeil[2] = pose[2] + Math.cos(az) * Math.cos(el) * d; cam.fov = pose[6]; cam.net = d; cam.ouverture = pose[7]; R.nom = nom;
  if (M && S.t - M.t > 8) { const k = Math.exp(-dt); M.az *= k; M.el *= k; M.zoom = 1 + (M.zoom - 1) * k; } };

/* ---- le dessin ajouté ---- */
const dessinA = (avecGoutte) => (D) => { const t = S.t, G = avecGoutte ? S.goutte : null, lum = S.lum;
  D.ciel([-250, 560, 700, 1]);
  /* le dessus de la table : noyer sombre, sans le reflet bleu du contre-jour */ D.tracer(Fu.quad, 11, Fu.mat([221, 0, 0], [0, 0, -206], [0, 1, 0], [0, 26.5, 69]), [0.062, 0.026, 0.010, 1]);
  D.tracer(mailles.feuille, 1, null, null, G && G.posee ? [G.o[0], G.o[1], G.o[2], 3.1 * G_ * G.sx] : [0, 0, 0, 0]);
  /* rosée fine sur le serpentin : le givre gagne toute la nuit et fond à l'aube */
  D.fondu(true); D.tracer(mailles.givre, 4, null, [1, 1, 1, (lisse(5, 200, t) * (1 - lisse(300, 355, t)))]); D.fondu(false);
  D.fondu(true);
  { const k = lisse(0, 300, t), i = Math.min(3, Math.floor(k * 4)); for (const m of mailles.eaux) D.tracer(m[i], 3, null, [0.30, 0.50, 0.70, 0.22]); }
  D.tracer(mailles.reservoir, 2, null, [1, 1, 1, 1]); for (const m of mailles.filets) D.tracer(m, 2, null, [1, 1, 1, 0.9]);
  for (const m of mailles.ballons) D.tracer(m, 2, null, [1, 1, 1, 1]); D.tracer(mailles.cloche, 2, null, [1, 1, 1, 0.7]);
  D.fondu(false);
  if (G && G.sy > 0.05) { former(G.pts, G.o, G.sx, G.sy, G.modes, 0); const h = G.pts[40][1] * G.sy, c = [G.o[0], G.o[1] + h * 0.52, G.o[2]]; D.goutte(goutte, c, Math.max(h / 2, G.rayon), S.lentille); }
  commeAvant(D, t, G, lum, avecGoutte); };
const long = (() => { const L = [0]; return (C) => { if (L.length < 2) for (let i = 1; i < C.length; i++) L.push(L[i - 1] + V.len(V.sub(C[i], C[i - 1]))); return L; }; })();
const surChemin = (d) => { const L = long(CHEMIN); let i = 1; while (i < L.length - 1 && L[i] < d) i++; return V.mel(CHEMIN[i - 1], CHEMIN[i], borne((d - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1)); };
const commeAvant = (D, t, G, lum, avecGoutte) => {
  /* ce qui luit : les gouttelettes qui tombent des godets, les reflets, le rayon */
  D.fondu(true, true);
  const tm = S.xm, tout = long(CHEMIN).at(-1); /* les perles d'eau qui descendent, de haut en bas */ for (let i = 0; i < 22; i++) { const d = mod(tm * 26 + i * tout / 22, tout), p = surChemin(d); D.lueur([p[0], p[1] - 1, p[2] + 6], 3.4 * (1 + S.ondes * 2), 4.6 * (1 + S.ondes * 2), [0.55, 0.80, 1.25, 0.8]); }
  if (G && (R.nom === 'ensemble' || R.nom === 'feuille')) D.lueur([G.o[0] - 6, G.o[1] + 15, G.o[2] + 12], 14, 14, [0.75, 0.88, 1.3, 0.5 + 0.25 * Math.sin(t * 3)]);
  if (lum.ray > 0.01 && G) { const c = [G.o[0], G.o[1] + G.pts[40][1] * G.sy * 0.55, G.o[2]], d = V.n([-0.45, 0.44, -0.78]) /* il vient de la verrière, derrière */, r = V.n(V.x(d, V.sub(D.E, c))), n = V.n(V.x(r, d));
    /* un seul rayon, de la verrière jusqu'à elle */ D.tracer(Fu.quad, 5, Fu.mat(V.k(r, 30), V.k(d, 330), n, V.add(c, V.k(d, 312))), [1.5, 1.05, 0.62, 0.27 * lum.ray], [0.3, 0, 0, 0]);
    const q = V.add(c, V.k(V.n([d[0], 0.8, d[2]]), 6)); D.lueur(q, 6 * lum.ray, 6 * lum.ray, [3, 2.2, 1.2, 0.5 * lum.ray]); D.lueur(q, 19 * lum.ray, 0.35, [3, 2.2, 1.2, 0.7 * lum.ray]); }
  if (G && G.ev > 0.05) for (let i = 0; i < 9; i++) { const u = mod(t * 0.35 + i * 0.111, 1); D.lueur([G.o[0] + Math.sin(i * 2.4 + t) * 6 * u, G.o[1] + u * 42, G.o[2] + Math.cos(i * 1.7) * 5 * u], 2.6 + u * 8, 2.6 + u * 8, [0.8, 0.65, 0.6, 0.13 * G.ev * (1 - u)], 0.6); }
  D.fondu(false);
  /* la buée du souffle, sur la vitre qui nous sépare */
  if (S.buee.length && avecGoutte) { D.fondu(true); gl.disable(gl.DEPTH_TEST); for (const b of S.buee) { const d = cam.net * 0.5, tn = Math.tan(cam.fov / 2), x = (b.x / RO.lp * 2 - 1) * d * tn * RO.lp / RO.hp, y = (1 - b.y / RO.hp * 2) * d * tn, p = V.add(V.add(V.add(D.E, V.k(D.av, d)), V.k(D.droite, x)), V.k(D.haut, y)), r = b.r * d * tn, a = b.a * lisse(9, 3, b.age); D.lueur(p, r, r * 0.8, [0.46, 0.54, 0.70, a * 1.6], 0.85); } gl.enable(gl.DEPTH_TEST); D.fondu(false); } };

/* ce que la goutte renverse : la machine entière, photographiée depuis sa place */
const photographier = (lum) => { const G = S.goutte; if (!G) return;
  if (!lentille) { lentille = { t: gl.createTexture(), pret: false, r: [1.6, 0, 0], tan: 0.52 }; }
  const but = [0, 340, -30], p = V.add(but, V.k(V.n(V.sub([G.o[0], 300, G.o[2] + 300], but)), 640)), c = { oeil: p, vise: but, fov: 0.98, net: 640, ouverture: 0, zone: cam.zone, echelle: cam.echelle, studio: cam.studio };
  const e0 = RO.metal.scene.liste.map((e) => [e.niv, e.f]), seuil = RO.metal.scene.seuil;
  Fu.rendre(c, dessinA(false), lum, { aPart: true, flou: 0, eclat: S.eclat * 1.15 });
  RO.metal.scene.liste.forEach((e, i) => { e.niv = e0[i][0]; e.f = e0[i][1]; }); RO.metal.scene.seuil = seuil;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lentille.t); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 0, 0, RO.l, RO.h, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const asp = RO.l / RO.h; Object.assign(lentille, { r: [asp, 0, 0], tan: 0.52, pret: true, age: 0, t0: S.t }); };

const faire = () => { gl = RO.gl; lireFamille(); if (!sc || RO.metal.scene !== sc) { construire(); sc = A.poser(); } if (!mailles.feuille) tailler(); S.pret = true; };
R.pas = (dt) => { if (!S.pret) return; const avant = S.t; S.t += dt * S.vite(); if (S.t >= C.duree) { S.t -= C.duree; S.roule.choc = 0; S.pousse = null; }
  S.vu += dt; S.xm += dt * (R.allure(S.t) + S.elan); S.ondes *= Math.exp(-dt * 1.6); S.elan *= Math.exp(-dt * 0.8); if (S.elan < 0.02) S.elan = 0;
  for (const b of S.buee) { b.age += dt; } S.buee = S.buee.filter((b) => b.age < 9);
  if (avant < C.chute && S.t >= C.chute) son('goutte', 0.5, 1.5); if (avant < C.pose && S.t >= C.pose) son('goutte', 0.9, 1); if (avant < C.rayon && S.t >= C.rayon) son('timbre', 0.25, 1.6);
  if (Math.floor(avant * R.allure(avant) * 0.6) !== Math.floor(S.t * R.allure(S.t) * 0.6)) son('clic', 0.06, 0.8);
  /* le doigt a poussé la goutte : elle roule sans se rompre, puis revient au creux */
  if (S.pousse) { const q = S.pousse, bas = R.plusBas(); q.du += (-(q.u - bas) * 5 - q.du * 0.8) * dt; q.dv += (-q.v * 9 - q.dv * 1.1) * dt; q.u = borne(q.u + q.du * dt, 0.16, 0.86); q.v = borne(q.v + q.dv * dt, -0.6, 0.6); q.choc *= Math.exp(-dt * 2); if (S.t > q.fin + 20 || S.t < C.pose || S.t > C.evapore) S.pousse = null; }
  S.goutte = R.etatGoutte(S.t, S.pousse && S.t >= C.pose ? S.pousse : null); if (S.goutte) posG = [S.goutte.o[0], S.goutte.o[1] + 9, S.goutte.o[2]];
  viser(dt, false); };
S.vite = () => 1;
R.rendre = (o) => { if (!S.pret) return; if (RO.metal.scene !== sc) faire(); poserMetal(); const lum = S.lum = lumieres(), a = lum.aube; cam.studio.chaud = 0.55 * a; cam.studio.froid = 1.5 - 0.5 * a; S.eclat = mel(0.8, 0.95, a);
  if (S.goutte === undefined) S.goutte = R.etatGoutte(S.t);
  if (S.goutte && R.nom !== 'ensemble' && S.t > C.hesite - 12 && (!lentille || !lentille.pret || Math.abs(S.t - lentille.t0) > (R.nom === 'pres' ? 2.2 : 4))) { photographier(lum); S.lentille = lentille; }
  Fu.rendre(cam, dessinA(true), lum, Object.assign({ flou: R.nom === 'pres' || R.nom === 'bec' ? 1.35 : 1, eclat: S.eclat }, o || {})); };
/* aller à un instant de la nuit (essais, films) */
R.aller = (t, nom) => { if (!S.pret) faire(); plan = nom || null; S.t = t; S.vu = 99; S.pousse = null; S.buee.length = 0; S.xm = Math.min(t, C.fige - 1) + Math.max(0, t - C.evapore); S.goutte = R.etatGoutte(t); if (S.goutte) posG = [S.goutte.o[0], S.goutte.o[1] + 9, S.goutte.o[2]]; else posG = [0, 80, 214]; if (lentille) lentille.pret = false; viser(1, true); };
const projeter = (p) => { const E = cam.oeil, f = V.n(V.sub(cam.vise, E)), r = V.n(V.x(f, [0, 1, 0])), u = V.x(r, f), d = V.sub(p, E), z = V.dot(d, f), tn = Math.tan(cam.fov / 2); return z > 1 ? [(V.dot(d, r) / z / tn / (RO.lp / RO.hp) + 1) / 2 * RO.lp, (1 - V.dot(d, u) / z / tn) / 2 * RO.hp] : [-9999, -9999]; };
R.projeter = projeter;
R.souffler = (x, y) => { for (let i = 0; i < 6; i++) S.buee.push({ x: x + (Math.random() - 0.5) * 90, y: y + (Math.random() - 0.5) * 60, r: 0.16 + Math.random() * 0.16, a: 0.3, age: -i * 0.05 }); if (S.buee.length > 40) S.buee.splice(0, S.buee.length - 40); };
R.tinter = () => { S.ondes = 1; S.elan = 6; /* toute la machine prend son élan et les perles d'eau brillent : le doigt se voit */ son('timbre', 0.45, 1.9); };
R.toucher = (sens) => { const G = S.goutte; if (!G) return false; if (!G.posee) { S.ondes = 1; son('goutte', 0.3, 1.8); return true; } const q = S.pousse || (S.pousse = Object.assign({ du: 0, dv: 0 }, R.roulis(S.t - C.pose))); q.du += 0.55 * (sens || 1) * (q.u > R.plusBas() ? 1 : -1); q.dv += (Math.random() - 0.5) * 1.6; q.choc = 0.22; q.fin = S.t + 5; son('goutte', 0.4, 1.4); return true; };
R.retarder = () => { S.t = S.t > 240 ? 170 : Math.max(0, S.t - 60); S.pousse = null; if (lentille) lentille.pret = false; };
R.versAube = () => { if (S.t < 292) S.t = 292; };
let prise = null;
R.doigt = (type, x, y, id) => { if (!S.pret) return;
  if (type === 'pose') { const G = S.goutte; let sur = false; if (G) { const q = projeter([G.o[0], G.o[1] + 10, G.o[2]]); sur = Math.hypot(q[0] - x, q[1] - y) < Math.max(34, 11 / (cam.net * Math.tan(cam.fov / 2)) * RO.hp / 2); } prise = { x, y, x0: x, y0: y, t: performance.now(), sur, id, souffle: 0 }; return; }
  if (!prise || prise.id !== id) return;
  if (type === 'glisse') { const dx = x - prise.x, dy = y - prise.y; prise.x = x; prise.y = y; if (Math.hypot(x - prise.x0, y - prise.y0) < 10) return; const M = S.main || (S.main = { az: 0, el: 0, zoom: 1, t: S.t });
    const autres = [...RO.doigts.entries()].filter((e) => e[0] !== id); M.t = S.t; if (autres.length) { const o = autres[0][1], a = Math.hypot(x - dx - o.x, y - dy - o.y), b = Math.hypot(x - o.x, y - o.y); if (b > 12) M.zoom = borne(M.zoom * a / b, 0.45, 1.9); } else { M.az = borne(M.az - dx * 0.004, -0.7, 0.7); M.el = borne(M.el + dy * 0.003, -0.25, 0.5); } return; }
  if (type === 'leve') { const court = Math.hypot(x - prise.x0, y - prise.y0) < 12, long = performance.now() - prise.t > 380; if (court && long) R.souffler(x, y); else if (court) { if (prise.sur) R.toucher(1); else R.tinter(); } prise = null; } };

const vue = { entrer: () => { faire(); S.vu = 0; S.elan = 0; S.main = null; pose = null; R.pas(1 / 60);
    if (RO.coquille && RO.coquille.bouton) { RO.coquille.bouton('Retarder l’aube', R.retarder); RO.coquille.bouton('Vers l’aube', R.versAube); RO.coquille.bouton('Souffler', () => R.souffler(RO.lp / 2, RO.hp / 2)); } },
  sortir: () => { prise = null; Fu.rendreLampes(); if (lentille) { gl.deleteTexture(lentille.t); lentille = null; S.lentille = null; } if (copie) { RO.jeter(gl, copie); copie = null; } for (const m of Object.values(mailles).flat(2).concat(goutte ? [goutte] : [])) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } for (const k of Object.keys(mailles)) delete mailles[k]; goutte = null; A.oublier(); sc = null; plan = null; S.buee.length = 0; },
  pas: (dt) => R.pas(dt), rendre: () => R.rendre(), doigt: (t, x, y, id) => R.doigt(t, x, y, id) };
(RO.objets = RO.objets || []).push({ id: 'rosee', nom: 'La goutte de rosée', creer: function* () { gl = RO.gl; lireFamille(); yield; }, entrer: vue.entrer, sortir: vue.sortir, pas: vue.pas, rendre: vue.rendre, doigt: vue.doigt });
}
