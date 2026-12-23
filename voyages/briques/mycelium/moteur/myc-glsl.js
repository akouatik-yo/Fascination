/* Le Mycélium (Voyages) — nuanceurs WebGL 2 du moteur. Script classique : window.MYC_GLSL.
   Accumulation persistante : les hyphes ne sont tracées qu'une fois, dans deux cibles flottantes
   (couleur ; poids et date de naissance), puis la composition finale calcule à chaque image l'âge de
   chaque pixel, la dérive des couleurs, le feutrage, les spores, les taches, les ondes et le halo.
   Passes de halo, respiration, vignette et grain d'après la page d'accueil de legeekdesbois.fr. */
window.MYC_GLSL = (function () {
  'use strict';
  var H = '#version 300 es\nprecision highp float;\n';
  var VS_PLEIN = H + 'out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}';

  /* bruits communs */
  var BRUIT =
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}\n' +
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.;a*=.5;}return s;}\n' +
    'vec3 teinte(vec3 c,float a){const vec3 k=vec3(.57735);float ca=cos(a);return c*ca+cross(k,c)*sin(a)+k*dot(k,c)*(1.-ca);}\n';

  /* dérive des couleurs avec l'âge, commune au halo et à la composition.
     uAmb : 0 forêt (vert → ocre → brun), 1 naturel (ternissement), 2 rêverie (teinte qui tourne). */
  var DERIVE =
    'uniform float uAmb,uAgeS,uT;uniform vec3 uOcre,uBrun;\n' +
    'vec3 serrer(vec3 a){float m=max(a.r,max(a.g,a.b));if(m<1e-4)return vec3(0.);vec3 h=a/m;float lo=min(h.r,min(h.g,h.b));float d=smoothstep(.35,2.6,m);\n' +
    ' h=mix(h,(h-lo*.88)/max(1.-lo*.88,.12),d*.9);return h*(1.-exp(-m*1.05))*mix(1.,.74,smoothstep(.6,3.5,m));}\n' +
    'vec3 deriver(vec3 g,float age,float nais){\n' +
    ' float l=dot(g,vec3(.3,.5,.2));\n' +
    ' if(uAmb<.5){float d=smoothstep(.12,1.5,age/uAgeS);vec3 o=uOcre/dot(uOcre,vec3(.3,.5,.2));vec3 b=uBrun/dot(uBrun,vec3(.3,.5,.2));\n' +
    '  vec3 c=mix(o,b,smoothstep(.45,1.,d))*l*mix(1.,.68,d);return mix(g,c,d*.82);}\n' +
    ' if(uAmb<1.5){float d=smoothstep(.2,2.,age/uAgeS);return mix(g,vec3(l)*vec3(1.,.93,.8)*.85,d*.45);}\n' +
    ' return teinte(g*mix(1.,.62,smoothstep(.4,.95,l)),uT*.045+nais*.021+age*.004)*(1.+.12*sin(nais*.4-uT*.5));\n' +
    '}\n';

  return {
    VS_PLEIN: VS_PLEIN,

    /* hyphes : quads antialiasés, deux sorties additionnées (couleur ; poids, poids × naissance) */
    SEG_VS: H + 'layout(location=0) in vec2 a_p;layout(location=1) in float a_n;layout(location=2) in vec4 a_c;layout(location=3) in float a_t;' +
      'uniform vec2 u_res;out float vn;out vec4 vc;out float vt;' +
      'void main(){vn=a_n;vc=a_c;vt=a_t;gl_Position=vec4(a_p.x/u_res.x*2.-1.,1.-a_p.y/u_res.y*2.,0.,1.);}',
    SEG_FS: H + 'in float vn;in vec4 vc;in float vt;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;' +
      'void main(){float k=1.-vn*vn;o0=vc*k;float w=k*(.25+vc.a);o1=vec4(w,w*vt,0.,0.);}',

    /* points lumineux (pointes, impulsions, perles, spores) : additifs sur l'écran.
       a_c.a < 0 : perle sombre (assombrit, à tracer avec un autre mélange) */
    PT_VS: H + 'layout(location=0) in vec2 a_p;layout(location=1) in float a_s;layout(location=2) in vec4 a_c;uniform vec2 u_res;uniform float u_dpr;out vec4 vc;' +
      'void main(){vc=a_c;gl_PointSize=a_s*u_dpr;gl_Position=vec4(a_p.x/u_res.x*2.-1.,1.-a_p.y/u_res.y*2.,0.,1.);}',
    PT_FS: H + 'in vec4 vc;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);' +
      'if(vc.a<0.){float a=smoothstep(1.,.55,r)*(-vc.a);o=vec4(0.,0.,0.,a);return;}' +
      'o=vec4(vc.rgb*vc.a*exp(-r*4.5),0.);}',
    /* anneau clair des perles sombres */
    PTR_FS: H + 'in vec4 vc;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float r=length(d);float a=smoothstep(.62,.78,r)*smoothstep(1.,.84,r);' +
      'float hl=smoothstep(.5,0.,length(d-vec2(-.35,-.4)));o=vec4(vc.rgb*(a*.55+hl*.5)*abs(vc.a),0.);}',

    /* gomme (gratter) : efface les deux cibles d'accumulation */
    GOMME_FS: H + 'layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){vec2 d=gl_PointCoord*2.-1.;float a=smoothstep(1.,.6,dot(d,d));o0=vec4(a);o1=vec4(a);}',

    /* voile : rien, la couleur constante du mélange fait le travail */
    VOILE_FS: H + 'layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){o0=vec4(1.);o1=vec4(1.);}',

    /* recopie avec changement d'échelle (redimensionnement) : deux textures vers deux cibles */
    RECOPIE_FS: H + 'in vec2 v;uniform sampler2D u_a;uniform sampler2D u_b;uniform vec4 u_m;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;' +
      'void main(){vec2 q=v*u_m.xy+u_m.zw;float k=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);o0=texture(u_a,q)*k;o1=texture(u_b,q)*k;}',

    /* encodage RGBA8 pour l'export : couleur en log, âge moyen et poids */
    ENC_FS: H + 'in vec2 v;uniform sampler2D u_a;uniform sampler2D u_b;uniform float u_mode;out vec4 o;' +
      'void main(){vec2 q=vec2(v.x,v.y);if(u_mode<.5){vec4 a=texture(u_a,q);o=vec4(1.-exp(-a.rgb*.5),1.);}' +
      'else{vec4 b=texture(u_b,q);float n=(b.r>1e-4?b.g/b.r:0.)/8.;o=vec4(1.-exp(-b.r*.25),fract(n*255.),floor(n*255.)/255.,1.);}}',
    DEC_FS: H + 'in vec2 v;uniform sampler2D u_a;uniform sampler2D u_b;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;' +
      'void main(){vec3 a=min(texture(u_a,v).rgb,vec3(.995));vec4 b=texture(u_b,v);o0=vec4(-log(1.-a)/.5,0.);' +
      'float w=-log(1.-min(b.r,.995))/.25;float n=(b.b+b.g/255.)*8.;o1=vec4(w,w*n,0.,0.);}',

    /* réduction + tonalité pour le halo (au quart de la résolution) */
    BAS_FS: H + BRUIT + DERIVE +
      'in vec2 v;uniform sampler2D u_t;uniform sampler2D u_g;out vec4 o;void main(){vec4 a=texture(u_t,v);vec4 b=texture(u_g,v);' +
      'float nais=b.r>1e-4?b.g/b.r*1000.:uT;vec3 g=uAmb>1.5?serrer(a.rgb)*.85:1.-exp(-a.rgb*1.3);g=deriver(g,max(0.,uT-nais),nais);o=vec4(g,1.-exp(-a.a*1.5));}',
    FLOU_FS: H + 'in vec2 v;uniform sampler2D u_t;uniform vec2 u_d;out vec4 o;void main(){' +
      'o=texture(u_t,v)*.2270270270+(texture(u_t,v+u_d*1.3846153846)+texture(u_t,v-u_d*1.3846153846))*.3162162162' +
      '+(texture(u_t,v+u_d*3.2307692308)+texture(u_t,v-u_d*3.2307692308))*.0702702703;}',

    /* composition finale */
    FIN_FS: H + BRUIT + DERIVE +
      'in vec2 v;out vec4 o;\n' +
      'uniform sampler2D u_t,u_g,u_b1,u_b2,u_grille;\n' +
      'uniform vec2 u_px,u_css;uniform float u_eclat,u_resp,u_vitre,u_fruit,u_lite,u_graine,u_RT,u_halo,u_bord;\n' +
      'uniform vec3 u_feutre,u_spore,u_reflet,u_tache,u_moisi;uniform vec4 u_ondes[8];uniform vec3 u_ondc[8];\n' +
      'void main(){\n' +
      ' vec2 pc=vec2(v.x,1.-v.y)*u_css;                                   // pixels CSS\n' +
      ' vec4 a=texture(u_t,v),b=texture(u_g,v);\n' +
      ' float nais=b.r>1e-4?b.g/b.r*1000.:uT;float age=max(0.,uT-nais);\n' +
      ' vec3 g=1.-exp(-a.rgb*1.05);\n' +
      ' // rêverie : les teintes s\'additionnent dans les faisceaux serrés et finiraient en blanc ; on compresse la clarté seule et on rend la teinte\n' +
      ' if(uAmb>1.5)g=serrer(a.rgb);\n' +
      ' g=deriver(g,age,nais);\n' +
      ' // zones de croissance : anneaux concentriques (date de passage du front)\n' +
      ' float an=.5+.5*cos(6.2832*nais/u_RT+fbm(pc*.02)*2.5);g*=1.+.16*(an-.5)*2.*smoothstep(8.,60.,age);\n' +
      ' float w=1.-exp(-a.a*u_eclat);\n' +
      ' vec3 c=g+w*vec3(1.,.96,.875);\n' +
      ' // grille de la simulation (densité, âge, sillons)\n' +
      ' vec2 gc=vec2(v.x,1.-v.y);vec4 G=texture(u_grille,gc);float D=G.r,A=G.g;\n' +
      ' // sillons et lignes de défense : lus avec un bord ondulé et adouci (la grille a des cases de 6 px, on ne doit pas les voir)\n' +
      ' float bar=0.;{vec2 on=(vec2(fbm(pc*.09+3.),fbm(pc*.09+21.))-.5)*13./u_css,pa=5./u_css;for(int i=0;i<4;i++){vec2 q=vec2(float(i&1),float(i>>1))*2.-1.;bar+=texture(u_grille,gc+on+q*pa*.8).b;}bar=smoothstep(.18,.78,bar*.25);}\n' +
      ' vec4 B=texture(u_b1,v)*.5+texture(u_b2,v)*.5;\n' +
      ' vec3 loc=B.rgb/max(.02,max(B.r,max(B.g,B.b)));     // teinte locale des hyphes\n' +
      ' float mat=smoothstep(.04,.42,A)*smoothstep(.12,.55,D);\n' +
      ' // feutrage cotonneux : mycélium aérien, fibres fines dans deux directions\n' +
      ' float f1=fbm(pc*.03+u_graine);\n' +
      ' float fz=u_lite>.5?.5:vn(mat2(.8,.6,-.6,.8)*pc*vec2(.9,.12))*.55+vn(mat2(.6,-.8,.8,.6)*pc*vec2(.85,.1)+7.)*.45;\n' +
      ' float feu=smoothstep(.42,.9,f1+.3*D+.2*A)*mat;\n' +
      ' c+=mix(loc*.6,u_feutre,.55)*feu*(.07+.18*fz)*(1.+u_fruit*.6);\n' +
      ' // colonies de moisissure tardives : disques poudreux cerclés de duvet, qui s\'élargissent et se rejoignent\n' +
      ' if(u_lite<.5){float cs=120.;vec2 id0=floor(pc/cs);float sp=0.,ri=0.,rad=1.;\n' +
      '  float w1=fbm(pc*.028+u_graine),w2=vn(pc*.11);float dist=1.+(w1-.5)*.62+(w2-.5)*.2;   // bord lobé, irrégulier\n' +
      '  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 id=id0+vec2(i,j);float h=h21(id+u_graine*.3);if(h>.55)continue;\n' +
      '   vec2 ce=(id+.2+.6*vec2(h21(id+1.3),h21(id+2.9)))*cs;float a0=.12+.75*h21(id+4.1);float rm=(.3+.45*h21(id+6.7))*cs;\n' +
      '   float r=max(clamp((A-a0)/.5,0.,1.)*rm,1e-3);vec2 dv=pc-ce;float an=atan(dv.y,dv.x);\n' +
      '   float d=length(dv)*dist*(1.+.1*sin(an*5.+h*40.)+.06*sin(an*9.+h*17.));\n' +
      '   float k=smoothstep(r,r*.45,d);if(k>sp){sp=k;rad=d/r;}ri=max(ri,smoothstep(r*.7,r*.97,d)*smoothstep(r*1.25,r*.97,d));}\n' +
      '  // poudre en relief (lumière rasante sur un bruit), feutre au bord, centre plus sombre et plus vieux\n' +
      '  float p0=vn(pc*.35),p1=vn(pc*.35+vec2(.7,.5));float rel=clamp((p0-p1)*2.2,-1.,1.);float gr=vn(pc*1.1);\n' +
      '  float m=smoothstep(.05,.35,D);sp*=m;ri*=m*(.5+.8*fz);\n' +
      '  vec3 mc=u_moisi*mix(.45,1.1,smoothstep(.05,.9,rad))*(.7+.35*rel+.3*gr);\n' +
      '  c=mix(c,mc*(.6+.5*D),sp*(.25+.25*smoothstep(.2,.8,gr+.3*p0)));c+=u_feutre*ri*(.05+.12*gr);}\n' +
      ' // taches et auréoles (vieilles zones)\n' +
      ' float tf=fbm(pc*.0065+u_graine*1.7);float tm=smoothstep(.2,.85,A)*smoothstep(.1,.5,D);\n' +
      ' float ta=smoothstep(.56,.66,tf)*tm;float tb=(smoothstep(.5,.56,tf)-smoothstep(.57,.63,tf))*tm;\n' +
      ' c*=1.-.32*ta;c+=u_tache*(ta*.05+tb*.09);\n' +
      ' // sporulation : têtes sombres cernées d\'un éclat, de plus en plus nombreuses\n' +
      ' {float cs=7.;vec2 id=floor(pc/cs),f=fract(pc/cs)-.5;float r=h21(id+u_graine);vec2 o2=(vec2(h21(id+3.1),h21(id+5.7))-.5)*.5;\n' +
      '  float p=(.75*smoothstep(.08,.8,A)*smoothstep(.3,.62,fbm(pc*.011+5.))+.5*u_fruit)*smoothstep(.15,.6,D);\n' +
      '  float on=step(r,p);float rad=(.15+.15*h21(id+9.2))*(1.+.4*u_fruit);float d=length(f-o2);\n' +
      '  float core=smoothstep(rad,rad*.55,d)*on;float rim=(smoothstep(rad*1.5,rad,d)*on-core);\n' +
      '  c=mix(c,u_spore*(.4+.6*D),core*.88);c+=u_reflet*rim*(.10+.25*u_fruit)*(.5+.5*D);}\n' +
      ' // gouttes d\'exsudat : rares, brillantes, au cœur des vieilles colonies\n' +
      ' if(u_lite<.5){float cs=23.;vec2 id=floor(pc/cs),f=fract(pc/cs)-.5;float r=h21(id+u_graine+.7);\n' +
      '  float on=step(r,.10*smoothstep(.35,1.,A)*smoothstep(.4,.9,D));float rad=.08+.1*h21(id+2.3);float d=length(f);\n' +
      '  float m=smoothstep(rad,rad*.7,d)*on;float s=smoothstep(rad*.5,0.,length(f-vec2(-.3,-.35)*rad))*on;\n' +
      '  c=mix(c,u_reflet*.35,m*.7);c+=vec3(1.,.95,.8)*s*.6;}\n' +
      ' // sillons tracés\n' +
      ' c*=1.-.86*bar;c+=vec3(.10,.085,.065)*bar*(1.-bar)*3.;\n' +
      ' // halo doux\n' +
      ' c+=B.rgb*.32*u_halo+B.a*vec3(1.,.96,.875)*.38*u_halo;\n' +
      ' // ondes : un anneau qui éclaire le réseau réel\n' +
      ' float hy=dot(g,vec3(.33))+B.r*.3+w;\n' +
      ' for(int i=0;i<8;i++){vec4 q=u_ondes[i];if(q.w<=0.)continue;float d=length(pc-q.xy);float r=q.z*150.;\n' +
      '  float bd=exp(-pow(abs((d-r)/(14.+q.z*6.)),2.))*q.w*exp(-q.z*.55);c+=u_ondc[i]*bd*(hy*2.6+.04);}\n' +
      ' // respiration lumineuse lente, bords, vignette\n' +
      ' vec2 rr=(v-.5)*vec2(u_css.x/u_css.y,1.);c*=1.+u_resp*sin(uT*.785398-length(rr)*9.);\n' +
      ' vec2 e=min(pc,u_css-pc);c*=smoothstep(0.,u_bord,min(e.x,e.y));\n' +
      ' vec2 q2=v-.5;c*=1.-smoothstep(.38,.98,length(q2*vec2(1.15,1.)))*.5;\n' +
      ' // vitre d\'écran (option)\n' +
      ' if(u_vitre>0.){float s=smoothstep(.2,1.,1.-length((v-vec2(.82,.85))*vec2(1.,1.4)))*.05;\n' +
      '  float sm=smoothstep(.55,.9,fbm(pc*.012+3.))*.018+smoothstep(.92,1.,h21(floor(pc*.5)))*.025*step(.5,fbm(pc*.05));\n' +
      '  float gr=(step(.82,fract(pc.x/2.))+step(.82,fract(pc.y/2.)))*.006;c=c*(1.-gr*u_vitre*8.)+u_vitre*(vec3(.75,.85,1.)*s+sm);}\n' +
      ' float l=dot(c,vec3(.3,.5,.2));c+=(h21(v/u_px+fract(uT*7.3))-.5)*(.012+.05*l);\n' +
      ' o=vec4(max(c,0.),1.);\n' +
      '}\n',
  };
})();
