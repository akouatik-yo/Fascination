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
  vec3 t=normalize(cross(v,vec3(.01,1.,.02))),b=normalize(cross(v,t));float r=.0072*length(v)*q,g=ig(gl_FragCoord.xy)*1.571;
#ifdef FIL /* le lissage au fil des images réunit les prises : deux suffisent, qui tournent à chaque image */
  g=fract(ig(gl_FragCoord.xy)+uZen.w*37.08)*6.2832;vec3 e1=(t*cos(g)+b*sin(g))*r;return(texture(uOmb,vec4(v+e1,z))+texture(uOmb,vec4(v-e1*.5,z)))*.5;
#endif
  float c=cos(g)*r,s=sin(g)*r;/* quatre prises en croix : un seul cosinus */vec3 e=t*c+b*s,f2=b*c-t*s;return(texture(uOmb,vec4(v+e,z))+texture(uOmb,vec4(v+f2,z))+texture(uOmb,vec4(v-e*.5,z))+texture(uOmb,vec4(v-f2*.5,z)))*.25;}
float ombreBateau(vec3 P){vec4 q=uMB*vec4(P,1.);if(q.w<.1)return 1.;vec3 s=q.xyz/q.w*.5+.5;if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;float o=0.,e=.0022;s.z-=.0012;
  o+=texture(uOmbB,s+vec3(e,e,0.));o+=texture(uOmbB,s+vec3(-e,e,0.));o+=texture(uOmbB,s+vec3(e,-e,0.));o+=texture(uOmbB,s+vec3(-e,-e,0.));return o*.25;}
/* E.rgb : lumière directe ; M : mémoire ; Ld : vers la lampe */
void lampe(vec3 P,out vec3 E,out vec3 M,out vec3 Ld,float sansB){vec3 v=P-uLampe;float d=length(v),h=length(v.xz);Ld=-v/d;float az=atan(v.x,-v.z),p=hauteur(atan(v.y,h))/(1.+d*d/520.);
  float r=rayon(az),D=dose(az);E=vec3(0.);M=vec3(0.);if(p>.001){p*=ombreIle(v,1.)*mix(ombreBateau(P),1.,sansB);E=vec3(1.,.84,.60)*((r*3.6+.10)*p*uFais.z);/* la lampe fuit un peu tout autour */M=remanent(D)*(p*1.7);}}
float ggx(vec3 N,vec3 V,vec3 Lu,float a){vec3 H=normalize(V+Lu);float n=max(dot(N,H),0.);a*=a;float a2=a*a,k=n*n*(a2-1.)+1.;float nl=max(dot(N,Lu),0.),nv=max(dot(N,V),.05);return a2/(3.1416*k*k)*nl/(4.*mix(nl,1.,a*.5)*mix(nv,1.,a*.5)+.02);}
/* la mer : l'ombre fixe de l'île est lue sur un plan déjà adouci (une prise), en suivant le rayon de la lampe jusqu'à la surface au repos */
#ifdef PLAN
uniform sampler2D uPlan;
void lampeMer(vec3 P,float loin,out vec3 E,out vec3 M,out vec3 Ld){vec3 v=P-uLampe;float d=length(v);Ld=-v/d;float az=atan(v.x,-v.z),p=hauteur(atan(v.y,length(v.xz)))/(1.+d*d/520.);
  float r=rayon(az),D=dose(az);E=vec3(0.);M=vec3(0.);if(p>.001){vec2 s=uLampe.xz+v.xz*(uLampe.y/max(uLampe.y-P.y,1.)),u=s/48.+.5;p*=texture(uPlan,u).r;if(loin>0.)p*=ombreBateau(P);E=vec3(1.,.84,.60)*((r*3.6+.10)*p*uFais.z);M=remanent(D)*(p*1.7);}}
#endif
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
  gl.uniform1i(u.uMem, 8); gl.uniform1i(u.uOmb, 9); if (u.uOmbB) gl.uniform1i(u.uOmbB, 10); if (u.uPlan) gl.uniform1i(u.uPlan, 11); };
L.feu = [0, -9, 0]; L.oeil = new Float32Array(3); L.mb = PH.m4.neuf();
const TC = 1024, TB = 512; let cube, cubeF, texB, fB, mem, PV, PR, PF, PL, PO, cib = null; let PG, PP, plan, planF; const faces = [], vue6 = PH.m4.neuf(), proj = PH.m4.neuf(), vb = PH.m4.neuf();
/* la distance à l'œil est rangée dans l'alpha de la couleur : positive sur la terre et les objets, au-delà de 256 sur le voilier, négative sur l'eau et dans le ciel */
const LOIN = 'float loinDe(float a){a=abs(a);return a>250.?a-256.:a;}\n';
L.projeteurs = []; // fonctions (gl, vp, bateau) dessinant les volumes qui font ombre
L.VSO = 'layout(location=0)in vec3 p;uniform mat4 uVP,uM;invariant gl_Position;void main(){vec3 P=(uM*vec4(p,1.)).xyz;gl_Position=uVP*vec4(P,1.);}'; L.FSO = 'void main(){}';
PH.preparer(async (gl) => {
  cube = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.DEPTH_COMPONENT24, TC, TC); cubeF = gl.createFramebuffer();
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, a, b);
  texB = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, TB, TB); fB = gl.createFramebuffer();
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texB, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  plan = PH.cible(gl, 1024, 1024, { format: gl.R8 });
  mem = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, mem); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, L.N, 1, 0, gl.RED, gl.FLOAT, L.dose);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
}, (gl) => {
  PO = L.PO = PH.programme(gl, L.VSO, L.FSO, 'ombre');
  /* le volume : le rayon de l'œil est coupé par le coin du faisceau, puis on y marche */
  PV = PH.programme(gl, PH.VS_PLEIN, L.GLSL + LOIN + `in vec2 v;out vec4 o;uniform sampler2D uZ,uBr;uniform mat4 uInv;uniform vec2 uPas;/* fond, nombre de pas */
    void main(){float z=loinDe(texelFetch(uZ,ivec2(v*vec2(textureSize(uZ,0))),0).a);vec4 q=uInv*vec4(v*2.-1.,1.,1.);vec3 R=q.xyz/q.w-uOeil;R*=z/uPas.x;float D=length(R);R/=D;D=min(D,75.);
    vec3 O=uOeil-uLampe;float w=uFais.y*1.35;vec3 c=vec3(0.);
    float a1=uFais.x-w,a2=uFais.x+w;vec2 n1=vec2(cos(a1),sin(a1)),n2=-vec2(cos(a2),sin(a2));/* demi-plans : azimut a -> direction (sin a,-cos a) */
    float t0=0.,t1=D;float s=dot(O.xz,n1),e=dot(R.xz,n1);if(abs(e)>1e-5){float t=-s/e;if(e>0.)t0=max(t0,t);else t1=min(t1,t);}else if(s<0.)t1=-1.;
    s=dot(O.xz,n2);e=dot(R.xz,n2);if(abs(e)>1e-5){float t=-s/e;if(e>0.)t0=max(t0,t);else t1=min(t1,t);}else if(s<0.)t1=-1.;
    if(R.y>1e-4)t1=min(t1,(4.-O.y)/R.y);else if(R.y<-1e-4)t0=max(t0,(4.-O.y)/R.y);
    if(t1>t0&&uFais.z>.02){int N=int(uPas.y);float dt=(t1-t0)/float(N),j=ig(gl_FragCoord.xy+fract(uZen.w*7.)*61.);float S=0.;vec2 ax=vec2(sin(uFais.x),-cos(uFais.x)),cx=vec2(-ax.y,ax.x);
      for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=O+R*t;float d=length(p),u=dot(p.xz,cx)/max(dot(p.xz,ax),1e-3);u-=u*u*u*.333;float ea=abs(u)/uFais.y;if(ea>1.35)continue;/* angles petits : le début de la série vaut l'arc tangente */
        float el=clamp(p.y/length(p.xz),-.95,.95),e2=el*el;el*=1.-e2*(.3333-e2*(.2-e2*.11));float r=(exp(-ea*ea*4.)*.55+.75*exp(-ea*ea*22.))*smoothstep(1.35,.9,ea);
        float ve=.75*exp(-pow((el+.135)/.105,2.))+.55*exp(-pow((el+.115)/.04,2.))+.24*exp(-pow((el+.27)/.17,2.));vec3 W=p+uLampe;
        float b=texture(uBr,W.xz*.035+vec2(W.y*.06-uZen.w*.011,uZen.w*.007)).b*texture(uBr,W.xz*.11+vec2(uZen.w*.02,W.y*.13)).b;
        float bas=1.+1.6*exp(-max(W.y,0.)*.9);float fi=texture(uBr,vec2(dot(W.xz,vec2(.8,.6))*.05+uZen.w*.013,W.y*.34+dot(W.xz,vec2(-.6,.8))*.02)).r;float de=(.62+1.5*b+.30*fi)*bas;
        float so=(i&1)==0||N<16||d<9.?texture(uOmb,vec4(p,(70.4/69.6-56./(69.6*(max(abs(p.x),max(abs(p.y),abs(p.z)))-.1)))*.5+.5)):1.;if(d<1.2)so=1.;
        S+=r*ve*de*so*exp(-d*.040)/(.22+d*.125)*dt;}
      float g=dot(R,normalize(vec3(sin(uFais.x),-.12,-cos(uFais.x))));S*=.62+.5*pow(max(g*.5+.5,0.),3.)-.75*pow(max(g,0.),14.)+.12*pow(max(-g*.5+.5,0.),6.);
      c=vec3(1.,.80,.50)*S*uFais.z*.165*(1.-.86*exp(-pow(ecart(atan(O.x,-O.z)-uFais.x)/.52,2.))*smoothstep(3.,9.,length(O.xz)));c=c/(1.+max(c.r-.16,0.)*1.6);c*=.90+.20*fract(sin(dot(gl_FragCoord.xy+uZen.w,vec2(12.9898,78.233)))*43758.5);}
    /* clarté du zénith : une colonne douce au-dessus de l'île */
    if(uZen.x>.01){float t=max(-O.y/ -R.y,0.);vec3 m=uOeil+R*min(D,40.)*.55;c+=vec3(1.,.82,.5)*uZen.x*.012*exp(-dot(m.xz,m.xz)*.012);}
    o=vec4(c,min(z,120.));}`, 'volume');
  /* le volume adouci : neuf voisins, sans passer d'un premier plan à un lointain */
  PL = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform sampler2D s;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(s,0)-1;vec4 c=texelFetch(s,p,0);vec3 a=c.rgb*4.;float w=4.;
    for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){if(i==0&&j==0)continue;vec4 q=texelFetch(s,clamp(p+ivec2(i,j),ivec2(0),m),0);float k=(i==0||j==0?2.:1.)*exp(-abs(q.a-c.a)/(.06*c.a+.05));a+=q.rgb*k;w+=k;}o=vec4(a/w,c.a);}`, 'volume doux');
  PR = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform sampler2D s,s2;uniform vec4 d;/* pas du flou, seuil, ajout du volume */
    void main(){vec3 c=vec3(0.);if(d.z<0.){vec2 e=d.xy;c=(texture(s,v+e).rgb+texture(s,v-e).rgb+texture(s,v+vec2(e.x,-e.y)).rgb+texture(s,v+vec2(-e.x,e.y)).rgb)*.25;if(d.w>0.)c+=texture(s2,v).rgb;c=min(c,vec3(6.));}
    else{c=texture(s,v).rgb*.227;c+=(texture(s,v+d.xy*1.385).rgb+texture(s,v-d.xy*1.385).rgb)*.316;c+=(texture(s,v+d.xy*3.231).rgb+texture(s,v-d.xy*3.231).rgb)*.0703;}o=vec4(c,1.);}`, 'flou');
  /* l'image réunie : lumière en volume, flou, halo et tons, à la définition du calcul ; puis le lissage des bords au fil des images.
     L'île, la jetée et le voilier sont dessinés chaque fois décalés d'une fraction de point ; la suite des images donne des bords lissés sans rien garder de multiple. La mer et le ciel ne bougent pas et ne traînent jamais. */
  PF = PH.programme(gl, PH.VS_PLEIN, LOIN + `in vec2 v;out vec4 o;uniform sampler2D s,vo,b1,b2,h;uniform vec4 k;/* part neuve, fond, distance nette, flou */uniform vec2 g;/* gain, rejouer l'histoire */uniform mat4 uInv,uA,uB;uniform vec3 uOeil;
    /* la lumière en volume est plus grossière que l'image : on ne prend que les voisins à la même distance */
    vec3 brume(float d){vec2 T=vec2(textureSize(vo,0)),p=v*T-.5,f=fract(p);ivec2 i=ivec2(floor(p)),m=textureSize(vo,0)-1;vec3 a=vec3(0.);float w=1e-4;d=min(d,120.);for(int j=0;j<4;j++){ivec2 e=ivec2(j&1,j>>1);vec4 q=texelFetch(vo,clamp(i+e,ivec2(0),m),0);float k=(e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)*(.002+exp(-abs(q.a-d)/(.08*d+.05)));a+=q.rgb*k;w+=k;}return a/w;}
    vec3 V,f;float cc;
    vec3 ton(vec3 c){c=mix(c+V,f,cc);c=c*g.x+vec3(.0011,.0016,.0017);c*=1.08;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.07);return pow(max(c,0.),vec3(1./2.2));}
    vec3 passe(vec2 u){vec2 T=vec2(textureSize(h,0)),p=u*T,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/T,a=(c-1.)/T,b=(c+2.)/T;
      float kc=w.x*w.y,kg=w0.x*w.y,kd=w3.x*w.y,kh=w.x*w0.y,kl=w.x*w3.y;return (texture(h,m).rgb*kc+texture(h,vec2(a.x,m.y)).rgb*kg+texture(h,vec2(b.x,m.y)).rgb*kd+texture(h,vec2(m.x,a.y)).rgb*kh+texture(h,vec2(m.x,b.y)).rgb*kl)/(kc+kg+kd+kh+kl);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(s,0)-1;vec4 c0=texelFetch(s,p,0);float d=loinDe(c0.a);V=brume(d);vec3 bl=texture(b2,v).rgb*.05;f=texture(b1,v).rgb;V+=bl+f*.02;f+=bl+f*.02;cc=smoothstep(.0,1.,abs(d-k.z)/(k.z*(d<k.z?.75:3.2))-.12)*k.w;
      vec3 c=ton(c0.rgb);float sec=c0.a>0.?1.:0.;/* terre et objets : leur grain sera rehaussé, pas celui de l'eau */if(g.y>.5){vec4 n1=texelFetch(s,min(p+ivec2(1,0),m),0),n2=texelFetch(s,max(p-ivec2(1,0),ivec2(0)),0),n3=texelFetch(s,min(p+ivec2(0,1),m),0),n4=texelFetch(s,max(p-ivec2(0,1),ivec2(0)),0);
        /* la surface solide la plus proche, ici ou à côté ; aucune : de l'eau ou du ciel, rien à lisser */
        float a=1e4;vec4 al=vec4(n1.a,n2.a,n3.a,n4.a);bool bat=false;if(c0.a>0.)a=c0.a;for(int i=0;i<4;i++)if(al[i]>0.&&loinDe(al[i])<loinDe(a))a=al[i];
        if(a<9e3){float z=loinDe(a);vec4 q=uInv*vec4(v*2.-1.,1.,1.);vec3 P=uOeil+(q.xyz/q.w-uOeil)*(z/k.y);vec4 av=a>250.?uB*vec4(P,1.):uA*vec4(P,1.);vec2 u=av.xy/av.w*.5+.5;
          if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec3 t1=ton(n1.rgb),t2=ton(n2.rgb),t3=ton(n3.rgb),t4=ton(n4.rgb),lo=min(c,min(min(t1,t2),min(t3,t4))),ha=max(c,max(max(t1,t2),max(t3,t4)));
            vec3 x=passe(u);x=clamp(x,lo,ha);c=mix(x,c,k.x);}}
        /* une crête devant une eau plus lointaine : pas d'histoire, mais son bord est fondu avec ses voisins */
        else{vec4 e=abs(abs(al)-d)/d;float j=max(max(e.x,e.y),max(e.z,e.w));if(j>.10)c=mix(c,(ton(n1.rgb)+ton(n2.rgb)+ton(n3.rgb)+ton(n4.rgb))*.25,.62*smoothstep(.10,.22,j));}}
      o=vec4(c,sec);}`, 'réunir');
  PG = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform sampler2D s;uniform vec4 k;/* temps, netteté, agrandir */
    /* agrandissement net : courbe de Catmull-Rom en cinq prises, bornée par les voisins pour ne pas border les traits d'un halo */
    vec3 net(vec2 u){vec2 T=vec2(textureSize(s,0)),p=u*T,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/T,a=(c-1.)/T,b=(c+2.)/T;
      vec4 C4=texture(s,m);vec3 C=C4.rgb,g=texture(s,vec2(a.x,m.y)).rgb,d=texture(s,vec2(b.x,m.y)).rgb,h=texture(s,vec2(m.x,a.y)).rgb,l=texture(s,vec2(m.x,b.y)).rgb;float kc=w.x*w.y,kg=w0.x*w.y,kd=w3.x*w.y,kh=w.x*w0.y,kl=w.x*w3.y;
      vec3 y=(C*kc+g*kg+d*kd+h*kh+l*kl)/(kc+kg+kd+kh+kl)+(C-(g+d+h+l)*.25)*(k.y+C4.a*k.w);return clamp(y,min(C,min(min(g,d),min(h,l))),max(C,max(max(g,d),max(h,l))));}
    void main(){vec3 c=k.z>.5||k.y>0.?net(v):texture(s,v).rgb;vec2 q=v-.5;c*=pow(1.-dot(q,q)*.62,.4545);
    float n=fract(sin(dot(gl_FragCoord.xy+k.x*17.,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.yx+k.x*31.,vec2(39.346,11.135)))*24634.63)-1.;c+=n*(.011+.012*(1.-c));o=vec4(c,1.);}`, 'final');
  PP = PH.programme(gl, PH.VS_PLEIN, L.GLSL + `in vec2 v;out vec4 o;void main(){vec3 p=vec3((v.x-.5)*48.,0.,(v.y-.5)*48.)-uLampe,a=abs(p);float m=max(a.x,max(a.y,a.z));const float n=.4,f=70.;float z=((f+n)/(f-n)-2.*f*n/((f-n)*(m-.08-.009*m)))*.5+.5;
    vec3 t=normalize(cross(p,vec3(.01,1.,.02))),b=normalize(cross(p,t));float r=.0072*length(p),s=0.;for(int i=0;i<8;i++){float g=float(i)*2.4,k=sqrt((float(i)+.5)/8.)*r;s+=texture(uOmb,vec4(p+(t*cos(g)+b*sin(g))*k,z));}o=vec4(s*.125);}`, 'ombre à plat');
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
const TOUTES = [0, 1, 2, 3, 4, 5], PARTS = [[[0, 1], []], [[3, 4], []], [[5], [0]], [[], [1]]]; let part = -1; // la face du haut (2) reste vide
L.ombres = (gl, voilier) => { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
  /* L'ombre de l'île : d'un coup à la pose ; pendant une métamorphose (ombreDouce) en quatre images (deux faces, deux faces, une face et le haut du plan, le bas du plan) */
  let faces = null, bandes = null;
  if (L.ombreSale && !L.ombreDouce) { L.ombreSale = false; part = -1; faces = TOUTES; bandes = [0, 1]; }
  else { if (L.ombreSale && part < 0) { L.ombreSale = false; part = 0; } if (part >= 0) { faces = PARTS[part][0]; bandes = PARTS[part][1]; part = part + 1 < PARTS.length ? part + 1 : -1; } }
  if (faces) { gl.bindFramebuffer(gl.FRAMEBUFFER, cubeF); gl.viewport(0, 0, TC, TC); const P = PH.phare; PH.m4.perspective(proj, Math.PI / 2, 1, 0.4, 70);
    for (const i of faces) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, cube, 0); gl.clear(gl.DEPTH_BUFFER_BIT); if (i === 2) continue; const d = DIR[i]; PH.m4.regarder(vue6, P.x, P.y, P.z, P.x + d[0], P.y + d[1], P.z + d[2], d[3], d[4], d[5]); PH.m4.mul(vpO, proj, vue6);
      for (const f of L.projeteurs) f(gl, vpO, false, PO); }
    if (bandes.length) { gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, plan.f); gl.viewport(0, 0, plan.l, plan.h); gl.useProgram(PP.p); L.lampe(gl, PP.u, 0); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(PH.vaoVide);
      if (bandes.length < 2) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bandes[0] * plan.h / 2, plan.l, plan.h / 2); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); } }
  if (voilier) { const b = PH.bateau, P = PH.phare, dx = b.x - P.x, dy = 1.2 - P.y, dz = b.z - P.z, d = Math.hypot(dx, dy, dz); PH.m4.perspective(proj, 2 * Math.atan(2.5 / d), 1, Math.max(0.5, d - 3.2), d + 45); PH.m4.regarder(vb, P.x, P.y, P.z, b.x, 1.2, b.z, 0, 1, 0); PH.m4.mul(L.mb, proj, vb);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.viewport(0, 0, TB, TB); gl.clear(gl.DEPTH_BUFFER_BIT); for (const f of L.projeteurs) f(gl, L.mb, true, PO); }
  gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
L.brancher = (gl) => { if (L.sale) { L.sale = false; gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, mem); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L.N, 1, gl.RED, gl.FLOAT, L.dose); }
  gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, mem); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, texB); gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, plan.t); gl.activeTexture(gl.TEXTURE0); };
/* ---- cibles et finition ---- */
L.cibles = (gl) => { const l = Math.max(2, Math.round(PH.l * PH.finesse)), h = Math.max(2, Math.round(PH.h * PH.finesse)), cle = l + 'x' + h + 'x' + PH.reglage.vol; if (cib && cib.cle === cle) return cib;
  L.neuf = true; if (cib) for (const k of ['S', 'V', 'W', 'T0', 'T1', 'T2', 'A', 'B', 'C', 'D', 'M']) PH.jeter(gl, cib[k]); const q = (n) => [Math.max(2, Math.round(l / n)), Math.max(2, Math.round(h / n))], R = gl.R11F_G11F_B10F, petit = gl.getExtension('EXT_color_buffer_float') ? R : gl.RGBA16F;
  const Z = PH.reglage; cib = { l, h, cle, S: PH.cible(gl, l, h, { prof: true }), T0: PH.cible(gl, l, h, { format: gl.RGB10_A2 }), T1: PH.cible(gl, l, h, { format: gl.RGB10_A2 }), T2: null, V: PH.cible(gl, ...q(Z.vol)), W: PH.cible(gl, ...q(Z.vol)), A: PH.cible(gl, ...q(4), { format: petit }), B: PH.cible(gl, ...q(4), { format: petit }), C: PH.cible(gl, ...q(10), { format: petit }), D: PH.cible(gl, ...q(10), { format: petit }), M: PH.cible(gl, ...q(3), { prof: true }) }; return cib; };
const lie = (gl, u, n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); };
L.finir = (gl, cam, tb) => { const c = cib; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(PH.vaoVide);
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.V.f); gl.viewport(0, 0, c.V.l, c.V.h); gl.useProgram(PV.p); L.lampe(gl, PV.u, 0); gl.uniformMatrix4fv(PV.u.uInv, false, cam.inv); gl.uniform2f(PV.u.uPas, cam.f, PH.reglage.pas); lie(gl, PV.u.uZ, 0, c.S.t); lie(gl, PV.u.uBr, 1, tb); if (PH.banc && PH.banc.faisceau) gl.clear(gl.COLOR_BUFFER_BIT); else gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.W.f); gl.useProgram(PL.p); lie(gl, PL.u.s, 0, c.V.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.useProgram(PR.p); const f = (dst, src, x, y, z, w, s2) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.l, dst.h); lie(gl, PR.u.s, 0, src.t); lie(gl, PR.u.s2, 1, (s2 || c.W).t === dst.t ? tb : (s2 || c.W).t); gl.uniform4f(PR.u.d, x, y, z, w); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  f(c.A, c.S, 1 / c.l, 1 / c.h, -1, 1); f(c.B, c.A, 1 / c.A.l, 0, 1, 0); f(c.A, c.B, 0, 1 / c.A.h, 1, 0);
  f(c.C, c.A, 1 / c.A.l, 1 / c.A.h, -1, 0); f(c.D, c.C, 1.3 / c.C.l, 0, 1, 0); f(c.C, c.D, 0, 1.3 / c.C.h, 1, 0); f(c.D, c.C, 2.6 / c.C.l, 0, 1, 0); f(c.C, c.D, 0, 2.6 / c.C.h, 1, 0);
  /* où était chaque point à l'image d'avant : par la caméra d'avant, et pour le voilier par sa place d'avant */
  const mc = PH.bateau.matrice, net = L.neuf || PH.sansHistoire || Math.hypot(cam.oeil[0] - oeilA[0], cam.oeil[1] - oeilA[1], cam.oeil[2] - oeilA[2]) > 3; L.neuf = false; if (net) { vpA.set(cam.vp); mcA.set(mc); }
  PH.m4.mul(vpB, vpA, PH.m4.mul(vpB, mcA, PH.m4.inverse(tmp, mc)));
  const src = c['T' + tour], dst = c['T' + (1 - tour)]; tour = 1 - tour; gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, c.l, c.h); gl.useProgram(PF.p); lie(gl, PF.u.s, 0, c.S.t); lie(gl, PF.u.vo, 1, c.W.t); lie(gl, PF.u.b1, 2, c.A.t); lie(gl, PF.u.b2, 3, c.C.t); lie(gl, PF.u.h, 4, src.t);
  gl.uniform4f(PF.u.k, 0.11, cam.f, cam.net, cam.flou); gl.uniform2f(PF.u.g, L.gain || 1, net || (PH.banc && PH.banc.fil) ? 0 : 1); gl.uniformMatrix4fv(PF.u.uInv, false, cam.inv); gl.uniform3fv(PF.u.uOeil, cam.oeil); gl.uniformMatrix4fv(PF.u.uA, false, vpA); gl.uniformMatrix4fv(PF.u.uB, false, vpB); gl.drawArrays(gl.TRIANGLES, 0, 3);
  vpA.set(cam.vp); mcA.set(mc); oeilA.set(cam.oeil); if (!PH.sansEcran) L.montrer(gl, dst); };
/* à l'écran : agrandi, vignetté, avec son grain */
L.montrer = (gl, T) => { T = T || cib['T' + tour]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(PH.vaoVide); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, PH.l, PH.h); gl.useProgram(PG.p); lie(gl, PG.u.s, 0, T.t); gl.uniform4f(PG.u.k, PH.t % 61, PH.reglage.net, T.l < PH.l ? 1 : 0, 0.55); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); };
/* une copie de l'image montrée, pour la remettre telle quelle (carte postale) */
L.garder = (gl) => { const T = cib['T' + tour]; if (!cib.T2) cib.T2 = PH.cible(gl, cib.l, cib.h, { format: gl.RGB10_A2 }); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cib.T2.f); gl.blitFramebuffer(0, 0, T.l, T.h, 0, 0, T.l, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return cib.T2; };
L.remettre = (gl) => { const T = cib['T' + tour], G = cib.T2; if (!G) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.f); gl.blitFramebuffer(0, 0, T.l, T.h, 0, 0, T.l, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); PH.jeter(gl, G); cib.T2 = null; };
let tour = 0; const vpA = PH.m4.neuf(), vpB = PH.m4.neuf(), mcA = PH.m4.neuf(), tmp = PH.m4.neuf(), oeilA = new Float32Array(3);
}
