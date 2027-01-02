/* Voyages — briques/raccord (a) : une expérience dessinée DANS une vue du manoir (CONTRAT.md).
   L'expérience rend une image (couleur prémultipliée, valeurs linéaires d'affichage) dans le contexte du manoir ;
   ici on la pose dans son plan, à sa place dans la pièce, pour toutes les vues, derrière ce qui passe devant elle.
   RACCORD.plan({ camera: { pos, az, demi, aspect }, profondeur, cadre: [x0, y0, x1, y1], arche }) → plan
     .monde(x, y) · .image(C, sx, sy) (point de l'écran → fraction de l'image de référence) · .ecran(C, x, y) · .voit(C) · .dessiner(C, v, tex, { masque, force }) */
(function (racine) {
  'use strict';
  const MR = racine.MR, RACCORD = racine.RACCORD = racine.RACCORD || {};

  const VS = `uniform mat4 uVP;uniform vec3 uCoins[4];uniform vec4 uCadre;out vec2 vS,vI;out vec3 vP;
void main(){int i=gl_VertexID;vec2 c=vec2(float(i&1),float(i>>1));vS=vec2(c.x,1.-c.y);vI=mix(uCadre.xy,uCadre.zw,c);vP=uCoins[i];gl_Position=uVP*vec4(vP,1.);}`;
  const fs = () => MR.PANO + MR.BRUIT + `in vec2 vS,vI;in vec3 vP;uniform sampler2D uTex,uMasque,uLoin;uniform mat3 uBase;uniform vec3 uC,uD,uH;uniform vec4 uArche;uniform float uSole,uAspect,uAvecMasque,uForce,uSuie,uBraise,uT,uVoile,uReve;uniform vec4 uPlaque,uTein;out vec4 o;
/* en rêve, le même feu en flammes froides : sa clarté seule est gardée, reteinte du bleu de nuit au vert d'eau, puis au blanc */
vec3 froid(vec3 c){float l=dot(c,vec3(.36,.5,.14));vec3 p=mix(vec3(.006,.03,.16),vec3(.01,.30,.42),smoothstep(.03,.30,l));p=mix(p,vec3(.08,.92,.74),smoothstep(.28,.68,l));p=mix(p,vec3(.80,1.25,1.28),smoothstep(.68,1.25,l));p=mix(p,uTein.rgb*(.15+1.3*l),uTein.a*smoothstep(.06,.5,l));return p*smoothstep(0.,.09,l);}
float cache(vec3 p){vec3 r=p-uC;return step((1./length(r))*1.012,textureLod(uLoin,pano(r,uBase),0.).r);}
void main(){
/* le passage réel ↔ rêve monte du foyer vers les pointes, en langues ; en rêve les flammes s'étirent et ondulent lentement */
float ev=clamp((vI.y-.40)/.46,0.,1.),eR=(1.-ev)*.65+br(vI*vec2(34.,23.)+vec2(0.,uT*.9))*.35,kR=uReve<=0.?0.:smoothstep(eR-.07,eR+.07,uReve*1.18-.08);
float haut=max(vS.y-.22,0.);vec2 us=vec2(vS.x+kR*haut*(.030*sin(vS.y*11.-uT*.9)+.018*sin(vS.y*23.-uT*1.6+vS.x*9.)),vS.y-haut*.34*kR);
vec4 t=uBraise<0.?texture(uTex,us)*vec4(vec3(uVoile*uVoile)*mix(vec3(1.,.5,.2),vec3(1.),uVoile*uVoile),uVoile*uVoile*uVoile):vec4(0.);if(kR>0.){t.rgb=mix(t.rgb,froid(t.rgb),kR);}
if(uReve>0.&&uReve<1.)t.rgb+=vec3(1.,.72,.30)*exp(-pow((uReve*1.18-.08-eR)/.045,2.))*min(dot(t.rgb,vec3(1.2))+t.a*.12,1.2);
if(uSuie<=0.&&uBraise<0.&&t.a+dot(t.rgb,vec3(1.))<.002)discard;
/* l'ouverture : jambages droits puis demi-ellipse ; rien n'en sort */
float dx=(vI.x-uArche.x)/uArche.y,dy=max(uArche.z-vI.y,0.)/(uArche.z-uArche.w),d=length(vec2(dx,dy)),e=fwidth(d);float a=(1.-smoothstep(1.-2.*e,1.,d))*(1.-smoothstep(uSole-.003,uSole+.003,vI.y));
/* ce qui passe devant : le masque calculé de la vue de référence, ou la carte des distances de cette vue-ci */
if(uAvecMasque>.5)a*=texture(uMasque,vec2(vS.x,1.-vS.y)).r;if(uAvecMasque<.5||uReve>.5){/* en rêve, la théière flotte devant l'âtre : le masque ne la connaît pas */vec3 i=dFdx(vP)*.6,j=dFdy(vP)*.6;a*=1.-.25*(cache(vP+i)+cache(vP-i)+cache(vP+j)+cache(vP-j));}
if(a<=0.)discard;
/* l'inverse de l'épaule de la mise au ton du manoir (au-delà de 0,75), pour que la flamme garde l'éclat qu'elle a chez elle */
float m=max(t.r,max(t.g,t.b));if(m>.75)t.rgb*=(.75-.45*log(1.-min((m-.75)/.25,.6)))/m;
/* la suie du fond de l'âtre : derrière les flammes, le décor s'assombrit (sans quoi une pierre claire les noie) ; au ras du sol et sur les bords, la pierre reste éclairée */
float s=uSuie*(1.-.45*smoothstep(uSole-.14,uSole-.02,vI.y))*(1.-.4*smoothstep(.72,1.,d));
/* la plaque de fonte, noire de suie (elle sortait en disque pâle derrière les flammes) */
vec2 q=vec2((vI.x-uPlaque.x)/uPlaque.y,max(uPlaque.z-vI.y,0.)/(uPlaque.z-uPlaque.w));float pl=(1.-smoothstep(.85,1.15,length(q)))*(1.-smoothstep(uSole-.05,uSole-.02,vI.y));
s=1.-(1.-s)*(1.-pl*(1.-kR)*min(uSuie,.7)*(.55+.5*br(vI*vec2(55.,40.))));
o=vec4(t.rgb*a*uForce,(t.a+(1.-t.a)*s)*a);
/* avant le feu : un tas de braises, dessiné sans le moteur. Des charbons irréguliers : cœur clair, croûte sombre, cendre posée dessus, chacun respirant à son pas */
if(uBraise>0.){vec2 q=vI*vec2(1534.,1022.7)/21.;q+=(vec2(br(q*1.3),br(q*1.3+31.))-.5)*.55+(vec2(br(q*4.),br(q*4.+17.))-.5)*.16;
vec2 base=vec2(uArche.x,uSole-.022)*vec2(1534.,1022.7)/21.;float demi=uArche.y*.70*1534./21.;
vec2 g=floor(q);float meilleur=1e3,ch=0.,h2=0.;vec2 rel=vec2(0.);
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=g+vec2(float(i),float(j));vec2 c=k+vec2(ha(k+3.1),ha(k+7.7));vec2 m=(c-base)/vec2(demi,1.);
/* le tas : bombé au milieu, quelques charbons roulés sur les bords */
float haut=1.75*(1.-m.x*m.x)+.9*(ha(k+19.)-.5);if(abs(m.x)>1.||m.y<-haut||m.y>.55)continue;
vec2 d=(q-c)*vec2(.86,1.22);float r=.62+.34*ha(k+11.);float n=length(d)/r-.06*ha(k+c);n+=.35*clamp((c.y-q.y)*.25,0.,.3)-.1*ha(k+5.)*step(.0,base.y-c.y);if(n<meilleur){meilleur=n;ch=ha(k+23.);h2=ha(k+41.);rel=d/r;}}
float fin=br(q*5.5)*.6+br(q*11.+9.)*.4;float couvre=1.-smoothstep(.72,1.22,meilleur+(fin-.5)*.34);
float souffle=.5+.5*sin(uT*(.55+.6*h2)+ch*6.28);float general=.86+.14*sin(uT*.9);
/* chaud au cœur, éteint sur les bords ; des veines claires courent dans les fentes de la croûte */
float veine=1.-smoothstep(.02,.16,abs(br(q*3.1+ch*9.)-.5));
float chaud=clamp((.20+.46*ch+.34*souffle)*general*(1.08-.98*meilleur*meilleur)+(fin-.5)*.5+veine*.20*(1.-meilleur),0.,1.);
vec3 c=vec3(.016,.007,.005);c=mix(c,vec3(.20,.014,.003),smoothstep(.14,.40,chaud));c=mix(c,vec3(.62,.085,.005),smoothstep(.38,.66,chaud));c=mix(c,vec3(.95,.27,.022),smoothstep(.64,.86,chaud));c=mix(c,vec3(1.15,.58,.14),smoothstep(.85,1.,chaud));
float cendre=smoothstep(.36,.66,br(q*2.4+ch*40.)*.65+br(q*6.+3.)*.35)*smoothstep(.55,-.6,rel.y)*(1.-.4*souffle*ch);
c=mix(c,vec3(.105,.082,.072)*(.4+1.2*br(q*8.)*br(q*3.+5.)*1.6),cendre*.88);
c=mix(c,froid(c),kR);float ca=couvre*uBraise*a;o=vec4(o.rgb*(1.-ca)+c*ca,o.a+(1.-o.a)*ca);
/* ce que le tas rayonne : une lueur sur la sole et un peu plus haut sur la plaque */
vec2 l=(vI-vec2(uArche.x,uSole-.04))/vec2(uArche.y*.85,.05),h=(vI-vec2(uArche.x,uSole-.09))/vec2(uArche.y*.95,.13);
o.rgb+=(mix(vec3(.13,.022,.003),vec3(.004,.08,.10),kR)*exp(-dot(l,l)*1.5)*(1.-.6*couvre)+mix(vec3(.075,.012,.002),vec3(.003,.045,.065),kR)*exp(-dot(h,h)*1.4))*(.75+.25*sin(uT*.9+br(vec2(uT*.7,2.))*3.))*uBraise*a;}}`;

  RACCORD.plan = (d) => {
    const { pos, az, demi, aspect } = d.camera, B = MR.base(az * MR.RAD, 0), D = d.profondeur, tx = Math.tan(demi * MR.RAD), ty = tx / aspect;
    const monde = (x, y) => [0, 1, 2].map((k) => pos[k] + D * (B.f[k] + (2 * x - 1) * tx * B.d[k] + (1 - 2 * y) * ty * B.h[k]));
    const [x0, y0, x1, y1] = d.cadre, coins = new Float32Array([...monde(x0, y0), ...monde(x1, y0), ...monde(x0, y1), ...monde(x1, y1)]);
    const dot = MR.V3.dot, moins = MR.V3.moins, p0 = monde(0.5, 0.5);
    let P = null, gl = null;
    const plan = {
      cadre: d.cadre, monde, arche: d.arche, camera: pos,
      /* préparer : compiler sans dessiner */
      preparer() { if (!P || gl !== MR.gl) { gl = MR.gl; P = MR.programme('raccord', VS, fs()); } return plan; },
      /* rayon de l'écran (sx, sy en points de page dans la toile, w × h) coupé par le plan */
      image(C, sx, sy, w, h) {
        const nx = (sx / w) * 2 - 1, ny = 1 - (sy / h) * 2, r = [0, 1, 2].map((k) => C.f[k] + nx * C.tx * C.d[k] + ny * C.ty * C.h3[k]), den = dot(r, B.f);
        if (den <= 0.01) return null;
        const t = dot(moins(p0, C.o), B.f) / den; if (t <= 0) return null;
        const q = moins([C.o[0] + r[0] * t, C.o[1] + r[1] * t, C.o[2] + r[2] * t], pos);
        return [0.5 + dot(q, B.d) / (2 * tx * D), 0.5 - dot(q, B.h) / (2 * ty * D)];
      },
      ecran(C, x, y, w, h) { const s = C.ecran(monde(x, y)); return [s[0] * w, (1 - s[1]) * h, s[2]]; },
      dans(x, y, marge = 0) { const a = d.arche, dx = (x - a.cx) / (a.demi + marge), dy = Math.max(a.naissance - y, 0) / (a.naissance - a.sommet + marge); return dx * dx + dy * dy <= 1 && y <= a.sole + marge; },
      /* l'ouverture est-elle dans le champ, vue de devant ? rend sa largeur à l'écran en points (0 : non) */
      voit(C, w, h) {
        if (dot(moins(C.o, p0), B.f) > -0.3) return 0;
        const a = d.arche, pts = [[a.cx, a.sommet], [a.cx - a.demi, a.sole], [a.cx + a.demi, a.sole], [a.cx - a.demi, a.naissance], [a.cx + a.demi, a.naissance]].map(([x, y]) => plan.ecran(C, x, y, w, h));
        if (pts.some((p) => p[2] <= 0.05)) return 0;
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
        return r < 0 || l > w || b < 0 || t > h ? 0 : r - l;
      },
      dessiner(C, v, tex, o = {}) {
        if (dot(moins(C.o, p0), B.f) > -0.3) return;
        const braise = tex ? -1 : o.braise || 0, pl = d.plaque || { cx: 0, demi: 1e-3, naissance: -1, sommet: -2 }; tex = tex || o.masque || v.loin;
        plan.preparer(); P.utiliser(); const a = d.arche; P.f('uVoile', o.voile == null ? 1 : o.voile).f('uSuie', o.sansSuie ? 0 : d.suie || 0).f('uBraise', braise).f('uReve', o.reve || 0).f('uTein', ...(o.teinte || [0, 0, 0, 0])).f('uT', (o.t || 0) % 600).f('uPlaque', pl.cx, pl.demi, pl.naissance, pl.sommet);
        P.m4('uVP', C.VP).v('uCadre', d.cadre).m3('uBase', v.b3).v('uC', v.pos).f('uArche', a.cx, a.demi, a.naissance, a.sommet).f('uSole', a.sole).f('uAvecMasque', o.masque ? 1 : 0).f('uForce', o.force == null ? 1 : o.force)
          .tex('uTex', 0, tex).tex('uMasque', 1, o.masque || tex).tex('uLoin', 2, v.loin);
        const l = P.u('uCoins[0]'); if (l !== null) gl.uniform3fv(l, coins);
        gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
    return plan;
  };

  /* la matrice CSS qui étale un rectangle w × h (posé en 0, 0) sur quatre points de l'écran (haut gauche, haut droit, bas gauche, bas droit) */
  RACCORD.matrice = (w, h, q) => {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x3, dx2 = x2 - x3, dy1 = y1 - y3, dy2 = y2 - y3, sx = x0 - x1 + x3 - x2, sy = y0 - y1 + y3 - y2, den = dx1 * dy2 - dx2 * dy1 || 1;
    const g = (sx * dy2 - dx2 * sy) / den, i = (dx1 * sy - sx * dy1) / den;
    return `matrix3d(${(x1 - x0 + g * x1) / w},${(y1 - y0 + g * y1) / w},0,${g / w},${(x2 - x0 + i * x2) / h},${(y2 - y0 + i * y2) / h},0,${i / h},0,0,1,0,${x0},${y0},0,1)`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
