/* Le phare — la lumière : une seule lampe. Éclairement, ombres portées (cube fixe pour l'île, carte serrée pour le voilier), volume dans les embruns, mémoire de lumière.
   La mémoire est rangée par azimut autour de la lampe (1024 directions) : chaque surface retrouve la dose reçue dans SA direction, derrière la même ombre. Elle est donc accrochée au monde, jamais à l'écran. */
'use strict';
{
const L = PH.lumiere = { N: 1024, dose: new Float32Array(1024), force: 1, zenMem: 0, ciel: 1 };
/* ---- le morceau de shader commun ---- */
L.GLSL = `
uniform vec3 uLampe,uOeil;uniform vec4 uFais;/* azimut, demi-largeur, force, avance du reflet */uniform vec4 uZen;/* zénith, sa mémoire, ciel, temps */
uniform sampler2D uMem;uniform samplerCubeShadow uOmb;uniform sampler2DShadow uOmbB;uniform mat4 uMB;uniform vec4 uProue,uFeu;
float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float ecart(float a){return abs(mod(a+3.14159265,6.2831853)-3.14159265);}
float rayon(float az){float d=ecart(az-uFais.x-uFais.w);return 1.-smoothstep(uFais.y*.45,uFais.y*1.3,d);}
float hauteur(float el){return mix(.10,1.,smoothstep(-1.15,-.42,el))*(1.-smoothstep(.05,.17,el));}
float dose(float az){return texture(uMem,vec2(az/6.2831853,.5)).r;}
vec3 remanent(float D){vec3 c=mix(vec3(.004,.075,.045),vec3(.05,.34,.15),smoothstep(.02,.35,D));c=mix(c,vec3(.95,.66,.32),smoothstep(.45,1.,D));return c*D;}
float ombreIle(vec3 v,float q){vec3 a=abs(v);float m=max(a.x,max(a.y,a.z));const float n=.4,f=70.;float z=((f+n)/(f-n)-2.*f*n/((f-n)*(m-.08-.009*m)))*.5+.5;
  vec3 t=normalize(cross(v,vec3(.01,1.,.02))),b=normalize(cross(v,t));float r=.0024*length(v)*q,s=0.,g=ig(gl_FragCoord.xy)*1.571;
  for(int i=0;i<4;i++){float w=g+float(i)*1.571;float k=i<2?1.:.5;s+=texture(uOmb,vec4(v+(t*cos(w)+b*sin(w))*r*k*3.,z));}return s*.25;}
float ombreBateau(vec3 P){vec4 q=uMB*vec4(P,1.);if(q.w<.1)return 1.;vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;float o=0.,e=.0022;s.z-=.0012;
  o+=texture(uOmbB,s+vec3(e,e,0.));o+=texture(uOmbB,s+vec3(-e,e,0.));o+=texture(uOmbB,s+vec3(e,-e,0.));o+=texture(uOmbB,s+vec3(-e,-e,0.));return o*.25;}
/* E.rgb : lumière directe ; M : mémoire ; Ld : vers la lampe */
void lampe(vec3 P,out vec3 E,out vec3 M,out vec3 Ld,float sansB){vec3 v=P-uLampe;float d=length(v),h=length(v.xz);Ld=-v/d;float az=atan(v.x,-v.z),p=hauteur(atan(v.y,h))/(1.+d*d/520.);
  float r=rayon(az),D=dose(az);E=vec3(0.);M=vec3(0.);if(p>.001){p*=ombreIle(v,1.)*mix(ombreBateau(P),1.,sansB);E=vec3(1.,.84,.60)*((r*3.6+.10)*p*uFais.z);/* la lampe fuit un peu tout autour */M=remanent(D)*(p*1.7);}}
float ggx(vec3 N,vec3 V,vec3 Lu,float a){vec3 H=normalize(V+Lu);float n=max(dot(N,H),0.);a*=a;float a2=a*a,k=n*n*(a2-1.)+1.;float nl=max(dot(N,Lu),0.),nv=max(dot(N,V),.05);return a2/(3.1416*k*k)*nl/(4.*mix(nl,1.,a*.5)*mix(nv,1.,a*.5)+.02);}
vec3 eclairer(vec3 P,vec3 N,vec3 V,vec3 alb,float rug,float metal,float ao,float voile,float sansB){
  vec3 E,M,Ld;lampe(P,E,M,Ld,sansB);float nl=dot(N,Ld);float w=max(nl,0.);vec3 dif=alb*(1.-metal*.75);
  vec3 F=mix(vec3(.04),alb,metal);vec3 sp=(F+(1.-F)*pow(1.-max(dot(V,normalize(V+Ld)),0.),5.))*ggx(N,V,Ld,rug);
  vec3 c=dif*(E*w+M*(w*.75+.25*ao))+sp*(E+M*.6);
  if(voile>0.){c+=dif*vec3(.95,.90,.80)*(E+M)*max(-nl,0.)*voile;}
  float zd=length(P.xz);float zz=(1.-smoothstep(9.,19.,zd))*max(N.y,0.)*ao*ao;c+=dif*zz*(vec3(1.,.83,.55)*uZen.x*.78+remanent(uZen.y)*1.1);
  c+=dif*vec3(.094,.132,.142)*uZen.z*ao*ao*(.45+.35*N.y+1.1*max(dot(N,vec3(-.62,.42,-.66)),0.));
  {vec3 lu=vec3(-.72,.34,-.60);c+=vec3(.085,.125,.145)*uZen.z*ao*min(ggx(N,V,lu,max(rug,.36)),2.2)*.17;}
  vec3 gl=uLampe-vec3(0.,.35,0.)-P;float gd=dot(gl,gl);c+=dif*vec3(1.,.70,.36)*uFais.z*.95/(1.+gd*.30)*(.30+.70*max(dot(N,gl)/sqrt(gd),0.))*ao;
  vec3 q=uProue.xyz-P;float pd=dot(q,q);if(pd<30.){c+=dif*vec3(1.,.52,.18)*uProue.w*max(dot(N,q)/sqrt(pd)*.7+.3,0.)/(.12+pd*2.6)*(1.-pd/30.);}
  q=uFeu.xyz-P;pd=dot(q,q);if(pd<16.){c+=dif*vec3(1.,.50,.16)*uFeu.w*max(dot(N,q)/sqrt(pd)*.75+.25,0.)/(.10+pd*2.2)*(1.-pd/16.);}
  return c;}
`;
L.lampe = (gl, u, avance) => { const P = PH.phare; // pose les valeurs communes ; unités 8 à 10 réservées
  gl.uniform3f(u.uLampe, P.x, P.y, P.z); gl.uniform4f(u.uFais, P.azimut, P.largeur, L.force * (1 - 0.92 * P.zenith), avance || 0); gl.uniform4f(u.uZen, P.zenith * P.zenith, L.zenMem, L.ciel, PH.t);
  const b = PH.bateau, p = b.prou; if (u.uProue) gl.uniform4f(u.uProue, p ? p[0] : 0, p ? p[1] : -9, p ? p[2] : 0, p ? 0.5 * (1 + 0.12 * Math.sin(PH.t * 7.3) * Math.sin(PH.t * 3.1)) : 0);
  if (u.uFeu) { const q = L.feu; gl.uniform4f(u.uFeu, q[0], q[1], q[2], 0.34 * (1 + 0.10 * Math.sin(PH.t * 9.1) * Math.sin(PH.t * 2.3))); }
  if (u.uMB) gl.uniformMatrix4fv(u.uMB, false, L.mb); if (u.uOeil) gl.uniform3f(u.uOeil, L.oeil[0], L.oeil[1], L.oeil[2]);
  gl.uniform1i(u.uMem, 8); gl.uniform1i(u.uOmb, 9); if (u.uOmbB) gl.uniform1i(u.uOmbB, 10); };
L.feu = [0, -9, 0]; L.oeil = new Float32Array(3); L.mb = PH.m4.neuf();
const TC = 1024, TB = 512; let cube, cubeF, texB, fB, mem, PV, PR, PF, PC, PO, cib = null; const faces = [], vue6 = PH.m4.neuf(), proj = PH.m4.neuf(), vb = PH.m4.neuf();
L.projeteurs = []; // fonctions (gl, vp, bateau) dessinant les volumes qui font ombre
L.VSO = 'layout(location=0)in vec3 p;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(p,1.);}'; L.FSO = 'void main(){}';
PH.preparer(async (gl) => {
  cube = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.DEPTH_COMPONENT24, TC, TC); cubeF = gl.createFramebuffer();
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, a, b);
  texB = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, TB, TB); fB = gl.createFramebuffer();
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texB, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  mem = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, mem); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, L.N, 1, 0, gl.RED, gl.FLOAT, L.dose);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  PO = PH.programme(gl, L.VSO, L.FSO, 'ombre');
  /* le volume : le rayon de l'œil est coupé par le coin du faisceau, puis on y marche */
  PV = PH.programme(gl, PH.VS_PLEIN, L.GLSL + `in vec2 v;out vec4 o;uniform sampler2D uZ,uBr;uniform mat4 uInv;
    void main(){float z=texture(uZ,v).r;vec4 q=uInv*vec4(v*2.-1.,z*2.-1.,1.);vec3 P=q.xyz/q.w,R=P-uOeil;float D=length(R);R/=D;D=min(D,75.);
    vec3 O=uOeil-uLampe;float w=uFais.y*1.35;vec3 c=vec3(0.);
    float a1=uFais.x-w,a2=uFais.x+w;vec2 n1=vec2(cos(a1),sin(a1)),n2=-vec2(cos(a2),sin(a2));/* demi-plans : azimut a -> direction (sin a,-cos a) */
    float t0=0.,t1=D;float s=dot(O.xz,n1),e=dot(R.xz,n1);if(abs(e)>1e-5){float t=-s/e;if(e>0.)t0=max(t0,t);else t1=min(t1,t);}else if(s<0.)t1=-1.;
    s=dot(O.xz,n2);e=dot(R.xz,n2);if(abs(e)>1e-5){float t=-s/e;if(e>0.)t0=max(t0,t);else t1=min(t1,t);}else if(s<0.)t1=-1.;
    if(R.y>1e-4)t1=min(t1,(4.-O.y)/R.y);else if(R.y<-1e-4)t0=max(t0,(4.-O.y)/R.y);
    if(t1>t0&&uFais.z>.02){const int N=18;float dt=(t1-t0)/float(N),j=ig(gl_FragCoord.xy+fract(uZen.w*7.)*61.);float S=0.;
      for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=O+R*t;float h=length(p.xz),d=length(p),el=atan(p.y,h),az=atan(p.x,-p.z);float ea=ecart(az-uFais.x)/uFais.y,r=(exp(-ea*ea*4.)*.55+.75*exp(-ea*ea*22.))*smoothstep(1.35,.9,ea);
        float ve=.75*exp(-pow((el+.135)/.105,2.))+.55*exp(-pow((el+.115)/.04,2.))+.24*exp(-pow((el+.27)/.17,2.));vec3 W=p+uLampe;
        float b=texture(uBr,W.xz*.035+vec2(W.y*.06-uZen.w*.011,uZen.w*.007)).b*texture(uBr,W.xz*.11+vec2(uZen.w*.02,W.y*.13)).b;
        float bas=1.+1.6*exp(-max(W.y,0.)*.9);float fi=texture(uBr,vec2(dot(W.xz,vec2(.8,.6))*.05+uZen.w*.013,W.y*.34+dot(W.xz,vec2(-.6,.8))*.02)).r;float de=(.62+1.5*b+.30*fi)*bas;
        float so=i%2==0||d<9.?texture(uOmb,vec4(p,(70.4/69.6-56./(69.6*(max(abs(p.x),max(abs(p.y),abs(p.z)))-.1)))*.5+.5)):1.;if(d<1.2)so=1.;
        S+=r*ve*de*so*exp(-d*.040)/(.22+d*.125)*dt;}
      float g=dot(R,normalize(vec3(sin(uFais.x),-.12,-cos(uFais.x))));S*=.62+.5*pow(max(g*.5+.5,0.),3.)-.75*pow(max(g,0.),14.)+.12*pow(max(-g*.5+.5,0.),6.);
      c=vec3(1.,.80,.50)*S*uFais.z*.165*(1.-.86*exp(-pow(ecart(atan(O.x,-O.z)-uFais.x)/.52,2.))*smoothstep(3.,9.,length(O.xz)));c=c/(1.+max(c.r-.16,0.)*1.6);c*=.90+.20*fract(sin(dot(gl_FragCoord.xy+uZen.w,vec2(12.9898,78.233)))*43758.5);}
    /* clarté du zénith : une colonne douce au-dessus de l'île */
    if(uZen.x>.01){float t=max(-O.y/ -R.y,0.);vec3 m=uOeil+R*min(D,40.)*.55;c+=vec3(1.,.82,.5)*uZen.x*.012*exp(-dot(m.xz,m.xz)*.012);}
    o=vec4(c,1.);}`, 'volume');
  PR = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform sampler2D s,s2;uniform vec4 d;/* pas du flou, seuil, ajout du volume */
    void main(){vec3 c=vec3(0.);if(d.z<0.){vec2 e=d.xy;c=(texture(s,v+e).rgb+texture(s,v-e).rgb+texture(s,v+vec2(e.x,-e.y)).rgb+texture(s,v+vec2(-e.x,e.y)).rgb)*.25;if(d.w>0.)c+=texture(s2,v).rgb;c=min(c,vec3(6.));}
    else{c=texture(s,v).rgb*.227;c+=(texture(s,v+d.xy*1.385).rgb+texture(s,v-d.xy*1.385).rgb)*.316;c+=(texture(s,v+d.xy*3.231).rgb+texture(s,v-d.xy*3.231).rgb)*.0703;}o=vec4(c,1.);}`, 'flou');
  PF = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform sampler2D s,vo,b1,b2,z;uniform vec4 k;/* n, f, distance nette, temps */uniform vec4 r;/* pas x,y, flou, chaleur */uniform vec2 g;/* gain, voile */
    vec3 ton(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){float d=texture(z,v).r;d=2.*k.x*k.y/(k.y+k.x-(d*2.-1.)*(k.y-k.x));vec3 c=texture(s,v).rgb;
    vec3 V=(texture(vo,v+r.xy).rgb+texture(vo,v-r.xy).rgb+texture(vo,v+vec2(r.x,-r.y)).rgb+texture(vo,v+vec2(-r.x,r.y)).rgb)*.25;c+=V;
    vec3 f=texture(b1,v).rgb;float cc=smoothstep(.0,1.,abs(d-k.z)/(k.z*(d<k.z?.75:3.2))-.12)*r.z;c=mix(c,f,cc);
    c+=texture(b2,v).rgb*.05+f*.02;c=c*g.x+vec3(.0011,.0016,.0017);c=ton(c*1.08);c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.07);
    vec2 q=v-.5;c*=1.-dot(q,q)*.62;c=pow(c,vec3(1./2.2));
    float n=fract(sin(dot(gl_FragCoord.xy+k.w*17.,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.yx+k.w*31.,vec2(39.346,11.135)))*24634.63)-1.;c+=n*(.011+.012*(1.-c));o=vec4(c,1.);}`, 'final');
});
/* ---- la mémoire et la marche de la lampe ---- */
for (let i = 0; i < L.N; i++) { const e = PH.angle((i + 0.5) * 2 * Math.PI / L.N - 0.62); L.dose[i] = 0.62 * Math.exp(-e * e * 3.2); } // à l'ouverture, le premier plan garde un reste de lueur
let vit = null;
L.pas = (dt) => { const P = PH.phare, N = L.N; if (vit === null) vit = P.vitesse * P.sens;
  if (P.guide && P.cible !== undefined) { const e = PH.angle(P.cible - P.azimut); vit += (PH.borne(e * 5, -2.6, 2.6) - vit) * Math.min(1, dt * 7); } else vit += (P.vitesse * P.sens * (1 - 0.85 * P.zenith) - vit) * Math.min(1, dt * 1.1);
  P.azimut = PH.angle(P.azimut + vit * dt); P.allure = vit;
  const tau = Math.max(0.05, P.remanence / 3.1), ex = Math.exp(-dt / tau), D = L.dose, w = P.largeur, f = L.force * (1 - 0.92 * P.zenith), pas = 2 * Math.PI / N;
  for (let i = 0; i < N; i++) D[i] *= ex;
  const large = Math.ceil(w * 1.3 / pas), c = Math.round(P.azimut / pas), gain = Math.min(1, dt * 9 * Math.max(1, Math.abs(vit) * 2.5)) * f;
  for (let k = -large; k <= large; k++) { const i = ((c + k) % N + N) % N, e = Math.abs(PH.angle((i + 0.5) * pas - P.azimut)), r = 1 - PH.lisse(w * 0.45, w * 1.3, e); if (r > D[i]) D[i] += (r - D[i]) * gain; }
  L.zenMem = L.zenMem * ex + (Math.max(P.zenith * P.zenith, L.zenMem * ex) - L.zenMem * ex) * Math.min(1, dt * 3);
  L.sale = true; };
L.doseVers = (x, z) => { const a = Math.atan2(x - PH.phare.x, -(z - PH.phare.z)); return L.dose[((Math.floor(a / (2 * Math.PI) * L.N)) % L.N + L.N) % L.N]; };
L.directVers = (x, z) => { const P = PH.phare, e = Math.abs(PH.angle(Math.atan2(x - P.x, -(z - P.z)) - P.azimut)); return 1 - PH.lisse(P.largeur * 0.45, P.largeur * 1.3, e); };
/* ---- ombres ---- */
const DIR = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
L.ombreSale = true; const vpO = PH.m4.neuf();
L.ombres = (gl) => { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
  if (L.ombreSale) { L.ombreSale = false; gl.bindFramebuffer(gl.FRAMEBUFFER, cubeF); gl.viewport(0, 0, TC, TC); const P = PH.phare; PH.m4.perspective(proj, Math.PI / 2, 1, 0.4, 70);
    for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, cube, 0); gl.clear(gl.DEPTH_BUFFER_BIT); if (i === 2) continue; const d = DIR[i]; PH.m4.regarder(vue6, P.x, P.y, P.z, P.x + d[0], P.y + d[1], P.z + d[2], d[3], d[4], d[5]); PH.m4.mul(vpO, proj, vue6);
      for (const f of L.projeteurs) f(gl, vpO, false, PO); } }
  const b = PH.bateau, P = PH.phare, dx = b.x - P.x, dy = 1.2 - P.y, dz = b.z - P.z, d = Math.hypot(dx, dy, dz); PH.m4.perspective(proj, 2 * Math.atan(2.5 / d), 1, Math.max(0.5, d - 3.2), d + 45); PH.m4.regarder(vb, P.x, P.y, P.z, b.x, 1.2, b.z, 0, 1, 0); PH.m4.mul(L.mb, proj, vb);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.viewport(0, 0, TB, TB); gl.clear(gl.DEPTH_BUFFER_BIT); for (const f of L.projeteurs) f(gl, L.mb, true, PO);
  gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
L.brancher = (gl) => { if (L.sale) { L.sale = false; gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, mem); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L.N, 1, gl.RED, gl.FLOAT, L.dose); }
  gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, mem); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, texB); gl.activeTexture(gl.TEXTURE0); };
/* ---- cibles et finition ---- */
L.cibles = (gl) => { const l = Math.max(2, Math.round(PH.l * PH.finesse)), h = Math.max(2, Math.round(PH.h * PH.finesse)); if (cib && cib.l === l && cib.h === h) return cib;
  if (cib) for (const k of ['S', 'V', 'A', 'B', 'C', 'D', 'M']) PH.jeter(gl, cib[k]); const q = (n) => [Math.max(2, Math.round(l / n)), Math.max(2, Math.round(h / n))], R = gl.R11F_G11F_B10F, petit = gl.getExtension('EXT_color_buffer_float') ? R : gl.RGBA16F;
  const ech = PH.finesse < 0.8 ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); cib = { l, h, S: PH.cible(gl, l, h, { prof: true, ech }), V: PH.cible(gl, ...q(2), { format: petit }), A: PH.cible(gl, ...q(4), { format: petit }), B: PH.cible(gl, ...q(4), { format: petit }), C: PH.cible(gl, ...q(10), { format: petit }), D: PH.cible(gl, ...q(10), { format: petit }), M: PH.cible(gl, ...q(3), { prof: true }) }; return cib; };
const lie = (gl, u, n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); };
L.finir = (gl, cam, tb) => { const c = cib; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(PH.vaoVide);
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.V.f); gl.viewport(0, 0, c.V.l, c.V.h); gl.useProgram(PV.p); L.lampe(gl, PV.u, 0); gl.uniformMatrix4fv(PV.u.uInv, false, cam.inv); lie(gl, PV.u.uZ, 0, c.S.z); lie(gl, PV.u.uBr, 1, tb); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.useProgram(PR.p); const f = (dst, src, x, y, z, w, s2) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.l, dst.h); lie(gl, PR.u.s, 0, src.t); lie(gl, PR.u.s2, 1, (s2 || c.V).t === dst.t ? tb : (s2 || c.V).t); gl.uniform4f(PR.u.d, x, y, z, w); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  f(c.A, c.S, 1 / c.l, 1 / c.h, -1, 1); f(c.B, c.A, 1 / c.A.l, 0, 1, 0); f(c.A, c.B, 0, 1 / c.A.h, 1, 0);
  f(c.C, c.A, 1 / c.A.l, 1 / c.A.h, -1, 0); f(c.D, c.C, 1.3 / c.C.l, 0, 1, 0); f(c.C, c.D, 0, 1.3 / c.C.h, 1, 0); f(c.D, c.C, 2.6 / c.C.l, 0, 1, 0); f(c.C, c.D, 0, 2.6 / c.C.h, 1, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, PH.l, PH.h); gl.useProgram(PF.p); lie(gl, PF.u.s, 0, c.S.t); lie(gl, PF.u.vo, 1, c.V.t); lie(gl, PF.u.b1, 2, c.A.t); lie(gl, PF.u.b2, 3, c.C.t); lie(gl, PF.u.z, 4, c.S.z);
  gl.uniform4f(PF.u.k, cam.n, cam.f, cam.net, PH.t % 61); gl.uniform4f(PF.u.r, 0.5 / c.V.l, 0.5 / c.V.h, cam.flou, 0); gl.uniform2f(PF.u.g, L.gain || 1, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); };
}
