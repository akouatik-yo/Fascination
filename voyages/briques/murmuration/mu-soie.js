/* La murmuration — la soie du marais.
   MU.nappe : la force qui tend la nuée en grandes nappes continues (lue par la simulation du moteur ET par sa copie du laboratoire).
   MU.compagnons : décalage des accompagnateurs. MU.creerSoie : la nuée lointaine en grains lissés. */
window.MU = window.MU || {};
/* Sinus rapide (au millième), assez pour des houles. */
window.muSin = function muSin(x) {
  x *= 0.15915494309189535;
  x -= Math.floor(x + 0.5);
  const y = x * (8 - 16 * (x < 0 ? -x : x));
  return y * (0.775 + 0.225 * (y < 0 ? -y : y));
};
/* La foule vue d'en haut, en cases de 6 m (o[8…]) : là où elle se tasse, elle pousse vers les côtés ; jamais de boule. */
window.muFoule = function muFoule(s, o) {
  o.fill(0, 8);
  for (let i = 0; i < s.n; i++)
    if (!s.rest[i]) {
      const a = Math.floor(s.x[i] / 6) + 22, b = Math.floor(s.z[i] / 6) + 22;
      if (a >= 0 && b >= 0 && a < 44 && b < 44) o[8 + a + 44 * b]++;
    }
};
/* La surface tendue dans le ciel : trois houles lentes. */
window.muNappeY = function muNappeY(p, q, t) {
  return (
    43.5 + 11.5 * muSin(0.044 * p + 0.21 * t + 1.2 * muSin(0.034 * q - 0.15 * t)) + 7.5 * muSin(0.079 * p - 0.075 * q - 0.27 * t) + 5.5 * muSin(0.11 * q + 0.04 * p + 0.36 * t)
  );
};
/* x y z u v w : l'oiseau ; t : l'heure ; se, sf : ses deux hasards ; o : la force ajoutée [0..2], puis ce qui ne dépend que de l'heure. */
MU.nappe = function nappe(x, y, z, u, v, w, t, se, sf, o) {
  t += 200; /* l'heure de départ des houles : choisie pour de grands plis dès la première image */
  if (o[7] !== t + 1) {
    o[7] = t + 1;
    o[3] = 20 * muSin(0.061 * t + 0.4);
    o[4] = 9 * muSin(0.047 * t);
    o[5] = 1 / (72 * (1 + 0.16 * muSin(0.083 * t)));
    o[6] = 38 * (1 - 0.1 * muSin(0.09 * t));
  }
  const p = x - o[3], q = z - o[4], pa = p + 0.45 * u, qa = q + 0.45 * w, ta = t + 0.45;
  /* la surface, lue un peu en avant de l'oiseau */
  const g = 2 * sf - 1, g2 = g * g;
  const s = muNappeY(pa, qa, ta) + 1.7 * g + 9 * g * g2 * g2;
  o[1] = 1.9 * (s - y - 0.45 * v) - 0.5 * v;
  /* le contour, qui respire : deux lobes larges, des bords très doux */
  const e = p * o[5], f = q / (o[6] * (1 + 0.22 * muSin(0.052 * p + 0.13 * t))), d = Math.sqrt(e * e + f * f) + 1e-4;
  let trop = d - 0.42 - 0.62 * se;
  trop = trop > 0 ? (30 * trop) / d : 0;
  /* un rappel très faible vers une place vagabonde, propre à chacun : la nappe reste étalée, jamais en corde ni en boule */
  const h1 = se * 7.13, h2 = se * 23.7;
  const px = 74 * (2 * (h1 - Math.floor(h1)) - 1) + 14 * muSin(0.11 * t + 40 * sf), pz = 40 * (2 * (h2 - Math.floor(h2)) - 1) + 9 * muSin(0.13 * t + 60 * se);
  o[0] = 0.085 * (px - p) - trop * e + 4.6 * muSin(0.088 * p + 0.05 * q - 0.7 * t + muSin(0.05 * q));
  o[2] = 0.085 * (pz - q) - trop * f + 1.6 * muSin(0.1 * q - 0.045 * p + 0.6 * t);
  const a = Math.floor(x / 6) + 22, b = Math.floor(z / 6) + 22;
  if (a > 0 && b > 0 && a < 43 && b < 43) {
    const c = 8 + a + 44 * b, m = 30;
    let gx = Math.max(m, o[c + 1]) - Math.max(m, o[c - 1]), gz = Math.max(m, o[c + 44]) - Math.max(m, o[c - 44]);
    gx *= 0.16;
    gz *= 0.16;
    o[0] -= gx > 7 ? 7 : gx < -7 ? -7 : gx;
    o[2] -= gz > 7 ? 7 : gz < -7 ? -7 : gz;
  }
};
/* Quatre accompagnateurs par oiseau simulé. Même calcul ici et dans le shader : de près, ils deviennent des oiseaux en volume au même endroit. */
MU.suite = 4;
MU.ecart = (n, i, k, t, o) => {
  const s = n.seed[i], f = (v) => v - Math.floor(v);
  const a = f(s * 91.7 + k * 0.377) * 2 - 1, b = f(s * 311.3 + k * 0.713) * 2 - 1, c = f(s * 73.1 + k * 0.191) * 2 - 1;
  let y = (n.y[i] - 0.4) / 5; y = y < 0 ? 0 : y > 1 ? 1 : y;
  const L = y * (n.sea ? 2.3 : 4.3);
  const u = n.u[i], w = n.w[i], h = Math.sqrt(u * u + w * w) + 1e-4;
  const p = L * (a + 0.3 * Math.sin(t * 0.61 + 40 * a + k)), q = L * (b + 0.3 * Math.sin(t * 0.47 + 50 * b));
  o[0] = (p * u - q * w) / h;
  o[1] = 0.3 * L * (c + 0.35 * Math.sin(t * 0.8 + 60 * c));
  o[2] = (p * w + q * u) / h;
};
/* Lumières communes aux oiseaux : direction du soleil, plumage. Les bécasseaux sont gris perle ; rien n'est blanc. */
MU.GLSL_JOUR = `
 vec3 muSoleil(float sea){return sea>.5?vec3(.435,.07,-.9):vec3(.315,.06,-.947);}
 vec3 muPerle(vec3 albedo,vec3 n){
 float s=dot(n,muSoleil(1.));
 vec3 ciel=mix(vec3(.74,.70,.72),vec3(.76,.86,1.02),clamp(.5+.8*n.y,0.,1.));
 return albedo*(ciel+vec3(1.05,.62,.30)*(max(0.,s)*.95+max(0.,-s)*.10));}
 vec3 muPlume(float dessous,float s){return mix(vec3(.325,.28,.245),vec3(.775,.77,.765),smoothstep(-.5,.5,dessous))*(.91+.18*s);}
`;
/* T0…T1 : le grain s'efface quand l'oiseau en volume est là (distance / grossissement). */
MU.FONDU = [24, 38];
MU.creerSoie = function (T, scene, uniformes, capacite) {
  const K = MU.suite + 1, g = new T.InstancedBufferGeometry(), coins = [], num = [], idx = [];
  for (let k = 0; k < K; k++) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) (coins.push(a, b, k), num.push(0));
    idx.push(4 * k, 4 * k + 1, 4 * k + 2, 4 * k, 4 * k + 2, 4 * k + 3);
  }
  g.setIndex(idx);
  g.setAttribute('position', new T.Float32BufferAttribute(coins, 3));
  const att = ['lieu', 'vol', 'aile'].map((nom) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(capacite * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute(nom, a);
    return a;
  });
  MU.TROUS = { trou: [new T.Vector4(), new T.Vector4()], anneau: [new T.Vector2(), new T.Vector2()] };
  const U = { ...uniformes, trou: { value: MU.TROUS.trou }, anneau: { value: MU.TROUS.anneau }, foyer: { value: 1000 }, loupe: { value: 1 }, suite: { value: 1 }, ecran: { value: new T.Vector2(1, 1) } };
  const mat = (miroir) => new T.ShaderMaterial({
    uniforms: U, transparent: !0, depthWrite: !1,
    vertexShader: `
 uniform float sea,time,style,night,power,foyer,loupe,suite;uniform vec2 ecran;
 attribute vec4 lieu,vol,aile;
 varying vec2 q,ga,gb,ta,tb,ep;varying vec4 teinte;varying vec3 monde;
 uniform vec4 trou[2];uniform vec2 anneau[2];
 ${MU.GLSL_JOUR}
 void main(){
 float k=position.z,s=lieu.w,opac=1.;
 vec3 P=lieu.xyz,f=normalize(vol.xyz+vec3(.0000001));
 if(k>.5){
 vec3 h=fract(vec3(s*91.7+k*.377,s*311.3+k*.713,s*73.1+k*.191))*2.-1.;
 float L=clamp((P.y-.4)/5.,0.,1.)*(sea>.5?2.3:4.3);opac=suite*smoothstep(.02,.25,L);
 vec2 p=L*(h.xy+.3*vec2(sin(time*.61+40.*h.x+k),sin(time*.47+50.*h.y)));
 vec2 cap=normalize(vol.xz+.00001);
 P+=vec3(p.x*cap.x-p.y*cap.y,.3*L*(h.z+.35*sin(time*.8+60.*h.z)),p.x*cap.y+p.y*cap.x);
 P.y=max(P.y,.25);}
 /* les trous (faucon, doigt) : vus de l'œil, la nuée se fend autour et se tasse sur le bord ; une bande sombre s'en éloigne */
 float bande=0.;
 for(int j=0;j<2;j++){
 float H=trou[j].w,A=anneau[j].y;if(H<.05&&A<.02)continue;
 vec3 axe=trou[j].xyz-cameraPosition;float loinT=max(1.,length(axe));axe/=loinT;
 vec3 rel=P-cameraPosition;float z=max(.1,dot(rel,axe));vec3 perp=rel-axe*z;float ech=z/loinT,d0=length(perp)/ech;
 vec3 dehors=d0>.01?normalize(perp):normalize(cross(axe,vec3(0,1,0)));
 float th=atan(dot(dehors,vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])),dot(dehors,vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])));H*=1.+.17*sin(2.*th+time*1.7+float(j))+.09*sin(5.*th-time*2.9);
 if(H>.05){float d1=mix(sqrt(d0*d0+H*H*(1.+.5*fract(s*13.7+k*.31))),d0,smoothstep(1.7*H,3.4*H,d0));P+=dehors*(d1-d0)*ech;}
 float e1=(d0-anneau[j].x)/3.2;bande=max(bande,A*exp(-e1*e1));}
 vec3 r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f);
 float dist0=distance(P,cameraPosition),des=smoothstep(6.,25.,dist0);
 float roll=aile.y+(sea>.5?.55:.16)*des*sin(time*(1.1+s*1.5)+s*97.+k*2.3);
 f=normalize(f+(sea>.5?.30:.10)*des*vec3(sin(s*61.+k*1.7+time*.7),.8*sin(s*83.+k*2.9+time*.9),0.));r=normalize(cross(f,vec3(0,1,0)));up=cross(r,f);
 r=r*cos(roll)+up*sin(roll);up=cross(r,f);
 float d=distance(P,cameraPosition),e=MU_ECHELLE;
 /* l'onde d'agitation : de longues bandes où les oiseaux s'inclinent ensemble et montrent toute l'aile ; la nappe y devient presque noire */
 float onde=sea>.5?0.:smoothstep(.0,1.,sin(.026*P.x+.105*P.z-.06*P.y-.9*time+1.3*sin(.047*P.x+.17*time)))*smoothstep(35.,90.,d);
 onde=max(onde,bande);
 e*=1.+.32*onde+.35*bande;
 ${miroir ? 'P.y=-P.y;f.y=-f.y;r.y=-r.y;up.y=-up.y;d=distance(P,cameraPosition);' : ''}
 vec4 vue=viewMatrix*vec4(P,1.);
 float m=foyer/max(.1,-vue.z)*e;
 opac*=smoothstep(${MU.FONDU[0].toFixed(1)},${MU.FONDU[1].toFixed(1)},d/loupe);
 if(vue.z>-1.||opac<.004||vol.w>.5){gl_Position=vec4(0.,0.,3.,1.);return;}
 vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 regard=normalize(cameraPosition-P);
 /* le battement ne se lit que si l'aile fait plus de quelques points d'écran ; sinon, sa moyenne */
 float lu=smoothstep(7.,17.,.72*m),t=aile.x+2.1*k,bat=1.-aile.z;
 float a=mix(.12+(sea>.5?.34:.10)*sin(sea>.5?s*51.+k*1.9+time*1.3:t),bat*(sin(t)*.98+.14)+aile.z*.12,lu),rep=mix(.36,bat*max(0.,cos(t))*.8,lu);
 vec3 bout=r*cos(a)*(.34-.10*rep)+up*sin(a)*.34-f*(.035+.13*rep),bg=bout-2.*r*dot(r,bout);
 vec3 ep3=f*.045;
 #define ECR(v) vec2(dot(v,X),dot(v,Y))*m
 ga=ECR(ep3);ta=ECR(bout);tb=ECR(bg);gb=ECR(f*.17);
 float face=dot(up,regard);
 /* largeur vue de l'aile : le roulis l'ouvre ou la ferme, c'est la bande sombre qui court dans la nuée */
 float corde=m*.056*max(.24+.76*abs(face),onde),corps=m*.052;
 vec2 vrai=vec2(corde,corps);ep=max(vrai,vec2(.62,.68));
 float la=length(ta-ga)+length(tb-ga),lb=2.*length(gb);
 float net=(la*2.*vrai.x+lb*2.*vrai.y+3.*vrai.y*vrai.y),dess=(la*2.*ep.x+lb*2.*ep.y+3.14*ep.y*ep.y+.6);
 opac*=clamp(net/dess*(sea>.5?1.35:1.5+.8*onde),0.,1.);
 float R=max(max(length(ta),length(tb)),length(gb)*1.2)+ep.y+1.2;
 q=position.xy*R;
 gl_Position=projectionMatrix*vue;gl_Position.xy+=q/ecran*2.*gl_Position.w;
 monde=P;
 vec3 c=vec3(.047,.031,.047)*(1.-.4*onde)+min(.05,d*.00022);
 if(sea>.5){
 vec3 n=up*(face>=0.?1.:-1.);
 c=muPerle(muPlume(-face,fract(s*17.3+k*.37)),normalize(n+regard*.35));c=mix(c,vec3(.72,.58,.5),min(.14,d*.0011));}
 if(style>.5){
 float v=min(1.,abs(roll)*.87);
 vec3 tint=style<1.5?mix(vec3(.025,.35,.92),vec3(.27,1.,.87),.5+.5*sin(roll*2.8)):mix(vec3(.315,.12,.97),vec3(1.,.118,.34),v);
 if(style<1.5)tint=mix(tint,vec3(1.,.94,.76),smoothstep(.3,.96,-face));
 c=power*tint*(.75+.51*abs(face));}
 teinte=vec4(c*(1.-.48*night),opac);
 }`.replace('MU_ECHELLE', MU.ECHELLE),
    fragmentShader: `
 uniform float time;
 varying vec2 q,ga,gb,ta,tb,ep;varying vec4 teinte;varying vec3 monde;
 float trait(vec2 p,vec2 a,vec2 b,float w,float bout){vec2 u=b-a,v=p-a;float h=clamp(dot(v,u)/(dot(u,u)+.0001),0.,1.);return w*mix(1.,bout,h)-length(v-u*h);}
 void main(){
 float a=max(trait(q,ga,ta,ep.x*1.25,.45),trait(q,ga,tb,ep.x*1.25,.45));
 a=max(a,trait(q,-gb,gb*1.15,ep.y,.7));
 float c=smoothstep(-.62,.62,a)*teinte.a;
 ${miroir ? `
 float r=sin(72.*monde.z+time*3.+sin(monde.x*20.));
 float wet=sin(monde.x*.087+1.2*sin(monde.z*.087))+sin(monde.z*.116-monde.x*.02);
 c*=smoothstep(-.5,.1,wet+r*.25)*(.27+.07*r);` : ''}
 if(c<.004)discard;
 gl_FragColor=vec4(teinte.rgb${miroir ? '*.72' : ''},c);}`,
  });
  const nappe = new T.Mesh(g, mat(!1)), reflet = new T.Mesh(g, mat(!0));
  for (const m of [nappe, reflet]) ((m.frustumCulled = !1), scene.add(m));
  ((nappe.renderOrder = 1), (reflet.renderOrder = 0));
  let v = 0, nombre = K;
  const [A, B, C] = att.map((a) => a.array);
  return {
    uniformes: U,
    /* la tablette peine : un accompagnateur de moins (jamais sous deux) */
    get nombre() { return nombre; },
    alleger() { nombre > 3 && (nombre--, g.setDrawRange(0, 6 * nombre)); },
    pousse(n, i, dt) {
      if (v >= capacite) return;
      const j = 4 * v++;
      ((A[j] = n.x[i] + dt * n.u[i]), (A[j + 1] = n.y[i] + dt * n.v[i]), (A[j + 2] = n.z[i] + dt * n.w[i]), (A[j + 3] = n.seed[i]));
      ((B[j] = n.u[i]), (B[j + 1] = n.v[i]), (B[j + 2] = n.w[i]), (B[j + 3] = n.rest[i]));
      ((C[j] = n.phase[i] + dt * ((n.sea ? 68 : 39) + 13 * n.seed[i] + n.alarm[i] * 10)), (C[j + 1] = n.bank[i]), (C[j + 2] = n.glide[i]), (C[j + 3] = n.alarm[i]));
    },
    finir(mer) {
      ((g.instanceCount = v), (nappe.visible = v > 0), (reflet.visible = v > 0 && mer));
      if (v) for (const a of att) (a.clearUpdateRanges(), a.addUpdateRange(0, 4 * v), (a.needsUpdate = !0));
      v = 0;
    },
  };
};
/* La taille : vraie au loin, celle du musée tout près. */
MU.ECHELLE = '(sea>.5?mix(1.,.56,smoothstep(7.,52.,d)):mix(1.,.62,smoothstep(8.,75.,d)))';
