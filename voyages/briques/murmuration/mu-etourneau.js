/* L'étourneau en volume : une peau modelée sur les silhouettes peintes, habillée par la planche
   (images/etourneau.webp), irisation et ponctuation calculées dans le shader. Instancié, deux détails.
   Repère de l'oiseau : x vers l'avant, y vers le haut, z vers sa droite ; unité : le décimètre ; origine sous les pattes. */
(function () {
  'use strict';
  const K = 0.00477, OX = 232, OY = 460, LP = 1536, HP = 1024;
  const X = px => (OX - px) * K, Y = py => (OY - py) * K;
  // anneaux [dessus, dessous] relevés sur la planche : adulte, automne, jeune
  const AD = [[96,103,103,124],[105,92,112,135],[122,81,112,148],[148,76,103,165],[175,82,97,190],[196,95,96,218],[211,118,101,255],[219,145,112,292],[240,175,135,330],[272,212,165,358],[305,250,205,378],[335,290,245,386],[362,325,290,388],[375,355,325,390],[390,378,355,402],[398,428,385,433]];
  const AU = [[75,608,78,628],[88,597,88,636],[102,587,92,650],[125,581,82,668],[150,585,74,692],[168,598,70,715],[181,620,72,750],[190,648,80,788],[213,672,100,825],[242,702,125,850],[270,738,160,872],[295,775,200,885],[318,815,245,885],[328,850,285,885],[340,868,315,895],[356,915,343,916]];
  const JE = [[743,610,748,627],[752,597,755,633],[768,588,762,645],[792,583,752,665],[820,592,743,695],[840,608,743,718],[852,630,748,752],[862,658,758,785],[885,680,780,822],[915,710,805,848],[945,745,838,868],[975,785,875,878],[1000,818,920,880],[1012,848,960,880],[1025,870,995,892],[1045,915,1030,917]];
  const LARGE = [9,24,36,45,50,54,65,79,85,80,66,49,33,25,27,20];          // demi-largeurs (vue de face)
  const DOS = [85,66,52,50,60,80,105,140,185,240,290,340,385,412,432,450]; // hauteur sur la vue de dos
  const TETE = [1,1,1,1,1,.8,.5,.2,0,0,0,0,0,0,0,0];
  const lerp = (a, b, t) => a + (b - a) * t;
  const cr = (a, b, c, d, t) => .5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t*t*t);
  function anneau(tab, f) {                       // interpolation lisse le long du corps
    const n = tab.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(f))), t = f - i;
    const p = k => tab[Math.min(n, Math.max(0, k))];
    if (typeof tab[0] === 'number') return lerp(tab[i], tab[i+1], t);
    return [0,1,2,3].map(j => cr(p(i-1)[j], p(i)[j], p(i+1)[j], p(i+2)[j], t));
  }
  const point = (tab, f, s) => { const a = anneau(tab, f); return [lerp(a[0], a[2], s), lerp(a[1], a[3], s)]; };
  // (anneau, profondeur) du point de profil le plus proche
  function situer(px, py) {
    let best = 1e9, bf = 0, bs = 0;
    for (let f = 0; f <= 15; f += .1) {
      const a = anneau(AD, f), dx = a[2]-a[0], dy = a[3]-a[1];
      const s = Math.max(0, Math.min(1, ((px-a[0])*dx + (py-a[1])*dy) / (dx*dx + dy*dy || 1)));
      const d = Math.hypot(a[0]+dx*s-px, a[1]+dy*s-py);
      if (d < best) { best = d; bf = f; bs = s; }
    }
    return [bf, bs, best];
  }
  const demi = (f, s) => anneau(LARGE, f) * Math.pow(Math.max(0, 1 - Math.pow(2*s - 1, 2)), .5);

  function geometrie(T, fin, menu) {   // menu : le troisième détail, pour les oiseaux d'une cinquantaine de points au plus
    const P = [], A = [], B = [], C = [], I = [], idx = [], N = [];
    const v = (p, a, b, c, inf, n) => { P.push(...p); A.push(...a); B.push(...b); C.push(...c); I.push(...inf); N.push(...(n || [0,0,0])); return P.length/3 - 1; };
    const grille = (nu, nv, f, envers) => {
      const d = P.length/3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) f(i/nu, j/nv);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = d + i*(nv+1) + j, b = a + nv + 1;
        if (envers) idx.push(a, a+1, b, b, a+1, b+1); else idx.push(a, b, a+1, b, b+1, a+1);
      }
    };
    const uvs = (f, s, z) => {
      const bas = lerp(.95, .68, Math.max(0, Math.min(1, (f - 7.5) / 3)));
      const s2 = .045 + s * (bas - .045);
      const a = point(AD, f, s2), j = point(JE, f, s2), u = point(AU, f, s2), pa = point(AD, f, s);
      return {
        a: [a[0]/LP, a[1]/HP, (576 - z*.93)/LP, (62 + (pa[1]-76)*1.03)/HP],
        b: [j[0]/LP, j[1]/HP, u[0]/LP, u[1]/HP],
        c: [(912 + z*.9)/LP, anneau(DOS, f)/HP]
      };
    };
    // --- corps d'une seule peau
    const nr = fin ? 46 : menu ? 12 : 18, nt = fin ? 30 : menu ? 8 : 12;
    grille(nr, nt, (u, w) => {
      const f = u * 15, th = w * Math.PI * 2;
      const s = (1 - Math.cos(th)) / 2, side = Math.sin(th);
      const p = point(AD, f, s), z = anneau(LARGE, f) * Math.sign(side) * Math.pow(Math.abs(side), .9) * (f > 14.9 ? .7 : 1);
      const q = uvs(f, s, z);
      v([X(p[0]), Y(p[1]), z*K], q.a, q.b, q.c, [0, anneau(TETE, f), s, f]);
    });
    // bouts fermés
    for (const [ring, f] of [[0, 0], [nr, 15]]) {
      const p = point(AD, f, .5), q = uvs(f, .5, 0);
      const c = v([X(p[0]), Y(p[1]), 0], q.a, q.b, q.c, [0, anneau(TETE, f), .5, f]);
      for (let j = 0; j < nt; j++) { const a = ring*(nt+1)+j; if (ring) idx.push(c, a+1, a); else idx.push(c, a, a+1); }
    }
    // --- ailes pliées : une coque sur le flanc, les rémiges dépassent sur la queue
    const HAUT = [[166,190],[200,169],[238,186],[288,224],[338,294],[386,368],[398,401]];
    const BAS = [[163,196],[176,238],[212,290],[258,330],[308,357],[354,379],[395,403]];
    const ligne = (l, t) => { const n = l.length-1, i = Math.min(n-1, Math.floor(t*n)), k = t*n - i; return [lerp(l[i][0], l[i+1][0], k), lerp(l[i][1], l[i+1][1], k)]; };
    for (const cote of [1, -1]) grille(fin ? 22 : menu ? 6 : 9, fin ? 9 : menu ? 3 : 4, (u, w) => {
      const h = ligne(HAUT, u), b = ligne(BAS, u), px = lerp(h[0], b[0], w), py = lerp(h[1], b[1], w);
      const [f, s] = situer(px, py);
      const bombe = Math.sin(Math.PI * Math.min(.97, Math.max(.03, w)));
      const z = cote * (Math.max(demi(f, s), lerp(22, 5, u)) + 1.5 + 6*bombe*(1-u*.6));
      const j = point(JE, f, s), au = point(AU, f, s);
      v([X(px), Y(py), z*K], [px/LP, py/HP, px/LP, py/HP], [j[0]/LP, j[1]/HP, au[0]/LP, au[1]/HP], [px/LP, py/HP], [1, 0, cote, u]);
    }, cote < 0);
    // --- ailes ouvertes (vue de dessous de la planche)
    const AV = [[1326,692],[1385,668],[1426,645],[1461,601],[1494,560],[1521,532]];
    const AR = [[1334,806],[1383,830],[1431,808],[1474,765],[1505,690],[1524,540]];
    for (const cote of [1, -1]) grille(fin ? 24 : menu ? 6 : 9, fin ? 8 : menu ? 2 : 3, (s, c) => {
      const h = ligne(AV, s), b = ligne(AR, s), ix = lerp(h[0], b[0], c), iy = lerp(h[1], b[1], c);
      // [recul du bord d'attaque, recul du bord de fuite, envergure] : bras, avant-bras, main en pointe
      const PL = [[0,.24,-1.12],[.25,.3,-1.06],[.45,.27,-.95],[.65,.08,-.86],[.82,-.24,-.8],[1,-.76,-.79]];
      let i = 0; while (i < PL.length - 2 && PL[i+1][0] < s) i++;
      const p0 = PL[i], p1 = PL[i+1], k = (s - p0[0]) / (p1[0] - p0[0]);
      const av = lerp(p0[1], p1[1], k), ar = lerp(p0[2], p1[2], k);
      const x = X(178) + lerp(av, ar, c), z = cote * (.2 + s*1.85);
      const y = Y(212) + .11*Math.sin(Math.PI*Math.min(1, c*1.25))*(1 - s*.6) - .03*c;
      const uv = [ix/LP, iy/HP];
      const dh = ligne(HAUT, .08 + s*.9), db = ligne(BAS, .08 + s*.9), du = lerp(dh[0], db[0], .12 + c*.8)/LP, dv = lerp(dh[1], db[1], .12 + c*.8)/HP;
      v([x, y, z], [...uv, du, dv], [...uv, du, dv], uv, [2, c, cote, s]);
    }, cote < 0);
    // --- tube (bec, pattes, doigts) : points [x,y,z(px), ry, rz, k]
    const tube = (pts, part, cote, nc) => {
      grille(pts.length - 1, nc, (u, w) => {
        const i = Math.round(u * (pts.length-1)), p = pts[i], q = pts[Math.min(pts.length-1, i+1)], o = pts[Math.max(0, i-1)];
        let tx = X(q[0]) - X(o[0]), ty = Y(q[1]) - Y(o[1]), tz = (q[2]-o[2])*K; const l = Math.hypot(tx,ty,tz) || 1; tx/=l; ty/=l; tz/=l;
        // base normale à la tangente
        let ax = -ty, ay = tx, az = 0; if (Math.hypot(ax, ay) < .2) { ax = 1; ay = 0; }
        let m = Math.hypot(ax, ay); ax /= m; ay /= m;
        const bx = ty*az - tz*ay, by = tz*ax - tx*az, bz = tx*ay - ty*ax;
        const th = w * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const n = [ax*c + bx*s, ay*c + by*s, az*c + bz*s];
        v([X(p[0]) + (ax*c*p[3] + bx*s*p[4])*K, Y(p[1]) + (ay*c*p[3] + by*s*p[4])*K, p[2]*K + (az*c*p[3] + bz*s*p[4])*K],
          [0,0,0,0], [0,0,0,0], [0,0], [part, p[5], cote, w], n);
      });
    };
    const nb = fin ? 10 : menu ? 4 : 6;
    tube([[108,108,0,9,7.5,0],[94,108.5,0,7.6,5.6,.12],[72,111,0,5,3.6,.45],[50,113.5,0,3.1,2.2,.7],[29,117.5,0,.4,.4,1]], 4, 0, nb);
    tube([[108,117,0,4.6,6,0],[92,117,0,3.4,4.2,.2],[70,117,0,2.2,2.4,.5],[31,118,0,.4,.4,1]], 5, 0, nb);
    for (const cote of [1, -1]) {
      const zc = 31 * cote, dx = cote > 0 ? -20 : 14;
      tube([[258+dx*.3,352,zc*.8,14,14,1],[250+dx*.5,378,zc,9.5,9.5,.8],[240+dx*.7,398,zc,6.2,5.8,.62],[225+dx,423,zc,5.4,5,.3],[214+dx,446,zc,6,6.2,0]], 3, cote, fin ? 8 : menu ? 4 : 5);
      for (const [ex, ez, ep] of [[-62, 3, 1], [-44, 34, .92], [-46, -26, .92], [42, 4, 1.05]]) {
        const F = [214+dx, 447, zc], pts = [];
        for (const [t, h, r, k] of [[0,0,5.8,0],[.35,4,4.3,.3],[.7,7,3.6,.65],[.9,7,2.7,.84],[1.02,11,1.9,.9],[1.1,15,.3,1]])
          pts.push([F[0] + ex*t, F[1] + h*ep + (k > .9 ? 0 : 1), F[2] + ez*t, r, r, k]);
        tube(menu ? [pts[0], pts[2], pts[3], pts[5]] : pts, 7, cote, fin ? 6 : menu ? 3 : 4);
      }
      // l'œil
      const [f, s] = situer(127, 111), r = 10, zc2 = (demi(f, s) - 8.5) * cote;
      grille(fin ? 10 : menu ? 3 : 5, fin ? 14 : menu ? 5 : 7, (u, w) => {
        const a = u * Math.PI, b = w * Math.PI * 2, n = [Math.sin(a)*Math.cos(b), Math.sin(a)*Math.sin(b), Math.cos(a)*cote];
        v([X(127) + n[0]*r*K, Y(111) + n[1]*r*K, zc2*K + n[2]*r*K*.8], [0,0,0,0], [0,0,0,0], [0,0], [6, 1, cote, u], n);
      }, cote > 0);
    }
    // normales des surfaces
    const nn = new Float32Array(P.length);
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t]*3, idx[t+1]*3, idx[t+2]*3];
      const ux = P[b]-P[a], uy = P[b+1]-P[a+1], uz = P[b+2]-P[a+2], wx = P[c]-P[a], wy = P[c+1]-P[a+1], wz = P[c+2]-P[a+2];
      const n = [uy*wz-uz*wy, uz*wx-ux*wz, ux*wy-uy*wx];
      for (const k of [a, b, c]) { nn[k] += n[0]; nn[k+1] += n[1]; nn[k+2] += n[2]; }
    }
    // raccord de la couture du corps
    for (let i = 0; i <= nr; i++) { const a = i*(nt+1)*3, b = a + nt*3; for (let k = 0; k < 3; k++) nn[a+k] = nn[b+k] = nn[a+k] + nn[b+k]; }
    for (let k = 0; k < P.length/3; k++) if (I[k*4] < 3) { N[k*3] = nn[k*3]; N[k*3+1] = nn[k*3+1]; N[k*3+2] = nn[k*3+2]; }
    const g = new T.InstancedBufferGeometry();
    const at = (nom, d, n) => g.setAttribute(nom, new T.BufferAttribute(new Float32Array(d), n));
    at('position', P, 3); at('normal', N, 3); at('uvA', A, 4); at('uvB', B, 4); at('uvC', C, 2); at('info', I, 4);
    g.setIndex(idx);
    return g;
  }

  const f3 = p => `vec3(${p[0].toFixed(4)},${p[1].toFixed(4)},0.)`;
  const VS = `
  attribute vec3 normal2; attribute vec4 uvA, uvB, info; attribute vec2 uvC;
  attribute vec4 iPos, iRot, iA, iB, iC;
  varying vec4 vA, vB, vInfo; varying vec2 vC; varying vec3 vN, vL, vNo, vVue; varying vec3 vVar;
  mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  void main(){
    vec3 p = position, n = normalize(normal + vec3(1e-6));
    float part = info.x, var = floor(iRot.w + .01), prise = fract(iRot.w) > .35 ? 1. : 0., sombre = clamp(mod(fract(iRot.w), .5)*5., 0., 1.);
    float ouv = iB.x, battre = iB.y, retard = iB.z, accroupi = iB.w;
    float tete = part < .5 ? info.y : 0.;
    if (part > 3.5 && part < 6.5) tete = 1.;
    vA = uvA; vB = uvB; vC = uvC; vInfo = info; vL = position;
    if (part < .5) {                                  // gorge hérissée
      float g = iC.z * smoothstep(1.5,4.,info.w) * (1.-smoothstep(6.,9.,info.w)) * smoothstep(.45,.85,info.z);
      p += n * g * (.006 + .03*h(floor(position*38.)));
      p += n * iC.z * .012;
      p.z *= 1. + ouv * .35 * smoothstep(12.5,15.,info.w);      // queue en éventail
    }
    float vol = iC.w;
    if (vol > 0. && (part < 1.5 || (part > 3.5 && part < 6.5))) {   // corps fuselé, cou tendu, queue serrée
      vec2 c = vec2(${X(250).toFixed(4)}, ${Y(280).toFixed(4)}), ax = vec2(.70,.714), pe = vec2(-.714,.70), q = p.xy - c;
      float a = dot(q, ax), b = dot(q, pe), t = part < .5 ? info.y : (part > 3.5 ? 1. : 0.);
      a = a*(1. - .03*vol) + .08*vol*t;
      b *= 1. - .18*vol;
      p.xy = c + ax*a + pe*b; p.z *= 1. - .1*vol - (part < .5 ? .22*vol*smoothstep(11.5,14.,info.w) : 0.);
    }
    if (part > .5 && part < 1.5 && ouv > .3) p.z *= .15, p.xy = mix(p.xy, ${f3([X(230),Y(280)])}.xy, .5);
    if (part > 1.5 && part < 2.5) {
      float s = info.w, cote = info.z;
      vec3 r = vec3(${X(178).toFixed(4)}, ${Y(212).toFixed(4)}, cote*.2);
      vec3 q = p - r;
      float o = smoothstep(.3,1.,ouv), plie = 1. - o;
      q.z *= mix(.55, 1., o); q.x -= plie * s * s * 1.5 + plie*s*.25;   // la main se replie vers l'arrière
      q *= step(.3, ouv);
      float tors = .2*o - .34*s*o + 1.05*plie;                                       // vrillage
      q.xy = rot(tors - .28*sin(battre*1.6)*vol) * q.xy;
      float a = -battre * cote;
      q.yz = rot(a) * q.yz;
      float main = smoothstep(.4,.62,s);                                 // le poignet
      vec2 pg = rot(a) * vec2(0., cote*.95*mix(.55,1.,o));
      q.yz = mix(q.yz, pg + rot(-retard*cote) * (q.yz - pg), main);
      n = vec3(0., cos(a - main*retard*cote), sin(a - main*retard*cote));
      float leve = iA.z * vol;                            // l'aile reste à plat quand le corps s'allonge
      q.xy = rot(leve) * q.xy; n.xy = rot(leve) * n.xy;
      p = r + q;
    }
    if (part > 4.5 && part < 5.5) { vec3 m = ${f3([X(106),Y(116)])}; vec3 q = p - m; q.xy = rot(-iA.w*.55)*q.xy; p = m + q; }
    if (part > 3.5 && part < 4.5) { vec3 m = ${f3([X(106),Y(108)])}; vec3 q = p - m; q.xy = rot(iA.w*.14)*q.xy; p = m + q; }
    if (tete > 0.) {                                  // cou et tête
      vec3 c = ${f3([X(172),Y(185)])}; vec3 q = p - c;
      float tang = -iA.y * tete, lac = iA.x * tete;
      q.xy = rot(tang) * q.xy; n.xy = rot(tang) * n.xy;
      q.xz = rot(lac) * q.xz; n.xz = rot(lac) * n.xz;
      p = c + q; p.x += tete * iC.y * .08 * sin(iC.x*2.);
    }
    float ph = iC.x + (info.z < 0. ? 3.14159 : 0.);
    if (part < 2.5 || (part > 3.5 && part < 6.5)) {
      vec3 c = ${f3([X(250),Y(340)])}; vec3 q = p - c;
      q.xy = rot(-iA.z) * q.xy; n.xy = rot(-iA.z) * n.xy;
      p = c + q; p.y += -accroupi*.24 + iC.y*.03*abs(sin(iC.x));
    } else {                                          // pattes
      float k = part < 3.5 ? info.y : 0.;
      p.y -= accroupi * .24 * k;
      p.x += iC.y * .3 * sin(ph) * (1.-k);
      p.y += iC.y * .2 * max(0., cos(ph)) * (1.-k);
      if (part > 6.5) p.y -= prise * .13 * info.y * info.y, p.x = mix(p.x, p.x*.75 + .02, prise*info.y);
      vec3 c = ${f3([X(256),Y(355)])}; vec3 q = p - c;            // repliées en vol
      q.xy = rot(-vol * 1.3) * q.xy; q *= 1. - .92*smoothstep(.0,.8,vol); p = c + q;
    }
    // roulis, tangage, lacet, place
    p.yz = rot(iRot.z)*p.yz; n.yz = rot(iRot.z)*n.yz;
    p.xy = rot(iRot.y)*p.xy; n.xy = rot(iRot.y)*n.xy;
    float cy = cos(iRot.x), sy = sin(iRot.x);
    mat3 Ry = mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
    vec3 w = Ry*p*iPos.w + iPos.xyz;
    vN = Ry*n; vNo = normal; vVue = cameraPosition - w;
    vVar = vec3(var, sombre, ouv);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }`.replace('attribute vec3 normal2; ', '');

  const FS = `
  uniform sampler2D plan; uniform vec3 soleil, ciel, lumiere, brume; uniform float brumeK, lisere, brumeL, eclat, mouche;
  varying vec4 vA, vB, vInfo; varying vec2 vC; varying vec3 vN, vL, vNo, vVue; varying vec3 vVar;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float points(vec3 p){
    vec3 g = p*vec3(17.,22.,17.), i = floor(g); float m = 0.;
    for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){
      vec3 j = i + vec3(a,b,c);
      // une case dont le point, même au plus près (décalage .35, rayon .30), ne peut pas atteindre ici : ni tirage ni racine
      vec3 loin = max(abs(g-j) - .35, 0.)*vec3(1.1,.65,1.1); if (dot(loin,loin) >= .09) continue;
      vec3 q = j + (vec3(h(j),h(j+7.),h(j+13.))-.5)*.7;
      float r = .08 + .22*h(j+3.);
      m = max(m, 1.-smoothstep(r*.55,r,length((g-q)*vec3(1.1,.65,1.1))));
    }
    return m;
  }
  void main(){
    float part = vInfo.x, var = vVar.x;
    vec3 n = normalize(vN), v = normalize(vVue);
    if (!gl_FrontFacing && part < 2.5) n = -n;
    vec3 col; float brillant = 0., opac = 1.;
    vec2 uvS = var < .5 ? vA.xy : (var < 1.5 ? vB.xy : vB.zw);
    if (part < .5) {
      vec3 m = normalize(vNo + 1e-6);
      float wf = pow(max(m.x*.9 - m.y*.55,0.),2.5)*1.8, wd = pow(max(-m.x*.6+m.y*.8,0.),3.)*1.4, wc = pow(abs(m.z),3.) + .03;
      if (vInfo.w > 11.5) wf = 0., wd = max(wd, smoothstep(11.5,13.,vInfo.w)*.8);
      float pt = var > 1.5 && mouche > 0. ? points(vL) : 0.;
      vec3 cote = texture2D(plan, uvS).rgb, face = texture2D(plan, vA.zw).rgb, dos = texture2D(plan, vC).rgb;
      if (var > .5) {                                   // jeunes et automne : la face et le dos repris de l'adulte, reteints
        float lf = dot(face, vec3(.33)), ld = dot(dos, vec3(.33));
        vec3 t = var < 1.5 ? vec3(.36,.29,.22) : vec3(.13,.15,.15);
        face = t*(.55 + 1.7*lf); dos = t*(.55 + 1.4*ld);
        if (var > 1.5) { face = mix(face, vec3(.8,.73,.6), pt*.85); dos = mix(dos, vec3(.72,.63,.46), pt*.7); }
      }
      col = (cote*wc + face*wf + dos*wd) / (wc+wf+wd);
      if (vVar.z > .3) {
        vec2 q = vec2(${OX}. - vL.x/${K}, ${OY}. - vL.y/${K});
        float haut = 182. + max(0., q.x-235.)*1.2, bas = 196. + max(0., q.x-165.)*1.15;
        float msk = smoothstep(150.,185.,q.x) * smoothstep(haut-22., haut+4., q.y) * (1.-smoothstep(bas, bas+26., q.y)) * smoothstep(.3,.5,vVar.z);
        vec3 flanc = texture2D(plan, vec2((576. - vL.z/${K}*.5)/1536., (150. + q.y*.5 + fract(q.x/90.)*14.)/1024.)).rgb;
        if (var > .5) flanc = (var < 1.5 ? vec3(.36,.29,.22) : vec3(.13,.15,.15)) * (.55 + 1.6*dot(flanc, vec3(.33)));
        if (var > 1.5) flanc = mix(flanc, vec3(.75,.68,.55), pt*.8);
        col = mix(col, flanc, msk);
      }
      if (var > 1.5 && eclat > 0.) {
        float lum = dot(col, vec3(.33));
        col = max(vec3(0.), (col - .2)*(1. + .35*eclat) + .18);
        col = mix(col, vec3(1.,.9,.7), smoothstep(.34,.58,lum)*.6*eclat);
      }
      brillant = 1.;
    } else if (part < 2.5) {
      vec4 t = texture2D(plan, uvS);
      if (part > 1.5) {
        t = texture2D(plan, vA.xy);
        if (t.a < .2) discard;
        opac = smoothstep(.2,.8,t.a);
        bool dessus = dot(vN, vVue) > 0.;
        n = normalize(vN) * (dessus ? 1. : -1.);
        col = dessus ? mix(texture2D(plan, vA.zw).rgb, vec3(.14,.12,.11), .35) : t.rgb * vec3(.68,.66,.64);
        if (var > .5 && var < 1.5) col = vec3(.34,.27,.20) * (.55 + 1.9*dot(col, vec3(.33)));
        if (var < .5) col = mix(col*.3, col, smoothstep(.0,.3,vInfo.w));
        col *= 1. - .35*(1.-smoothstep(.0,.3,vInfo.y));           // petites couvertures sombres au bord d'attaque
      } else {
        if (texture2D(plan, vA.xy).a < .5 && vInfo.w > .7) discard;
        col = t.rgb; brillant = .7;
      }
    } else if (part < 3.5 || part > 6.5) {             // pattes
      float ec = .955 + .045*sin(vL.y*230.);
      col = vec3(.80,.55,.45) * ec;
      if (var > .5 && var < 1.5) col = vec3(.62,.44,.36)*ec;
      if (part > 6.5) col = mix(col, vec3(.16,.12,.1), smoothstep(.78,.88,vInfo.y));
    } else if (part < 5.5) {                            // bec
      float bout = vInfo.y;
      col = var < .5 ? mix(vec3(.86,.70,.34), vec3(.90,.72,.28), bout) : vec3(.19,.17,.16);
      col = mix(vec3(.27,.23,.2), col, smoothstep(.0,.38,bout));
      col *= .92 + .16*smoothstep(-.3,.8,n.y);
      col *= 1. - .28*smoothstep(.93,.99,vNo.y);                 // arête du bec
      col += pow(max(dot(reflect(-v,n), normalize(soleil)),0.),18.)*.3;
      if (part > 4.5 && n.y > .7) col = vec3(.45,.2,.18);
    } else {                                            // œil
      col = vec3(.045,.03,.025);
      vec3 hh = normalize(v + normalize(vec3(.3,.8,.2)));
      float d = dot(n, hh);
      col += vec3(.95) * smoothstep(.945,.975,d);
      col += vec3(.16,.09,.05) * pow(max(dot(n, normalize(v - vec3(0.,.7,0.))),0.),6.);
    }
    float l = max(dot(n, normalize(soleil)), 0.);
    float ndv = abs(dot(n, v));
    vec3 ecl = mix(vec3(1.), ciel, .5 - .5*n.y) * (.79 + .3*l) * lumiere;
    if (brillant > 0.) {
      if (var < .5 || var > 1.5) {                      // irisation : le vert et le pourpre glissent avec l'angle
        float sombre = 1. - smoothstep(.18,.5, dot(col, vec3(.33)));
        float g = .5 + .5*sin(ndv*7. + vL.x*5. - vL.y*4. + dot(n, normalize(soleil))*4.);
        vec3 ir = mix(vec3(.02,.20,.13), vec3(.17,.04,.24), g);
        float refl = pow(max(dot(reflect(-v,n), normalize(soleil)),0.),3.);
        float pres = eclat * (1. - smoothstep(30.,75.,length(vVue)));
        col += ir * sombre * brillant * (.08 + .62*refl) * (var < .5 ? 1. : .5 + .7*pres) + ir*sombre*pres*.14;
      }
      col += vec3(.20,.19,.17) * pow(1.-ndv, 3.) * brillant;     // duvet en bordure
    }
    col *= ecl * (1. - .5*vVar.y);
    col += lisere * vec3(1.,.86,.55) * pow(1.-ndv, 2.) * smoothstep(.0,.7,n.x*sign(soleil.x)) * (1.-vVar.y);
    col += eclat * vec3(1.,.62,.28) * pow(1.-ndv, 1.6) * smoothstep(.1,.8, n.y*.8 + n.x*.5) * .75 * (1. - .6*vVar.y);
    col = mix(col, brume, max(brumeK, brumeL*smoothstep(45.,140.,length(vVue))));
    gl_FragColor = vec4(col, opac);
  }`;

  /* Troupe instanciée. o : { x,y,z, taille, lacet, tangage, roulis, var (0 adulte, 1 jeune, 2 automne), prise,
     tl (tête lacet), tt (tête tangage), ct (corps tangage), bec, aile (0..1), bat (angle), lag, acc, marche, ampl, gorge, replie } */
  function creer(T, tex, max = 160) {
    const u = { plan: { value: tex }, soleil: { value: new T.Vector3(-.4, .8, .5) }, ciel: { value: new T.Vector3(.72, .8, .95) },
      lumiere: { value: new T.Vector3(1.04, 1.01, .97) }, brume: { value: new T.Vector3(.7, .75, .7) }, brumeK: { value: 0 }, lisere: { value: 0 }, brumeL: { value: 0 }, eclat: { value: 0 }, mouche: { value: 1 } };
    const mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, side: 2 });
    mat.alphaToCoverage = true;
    const niveaux = [0, 1, 2].map(d => {
      const g = geometrie(T, d === 0, d === 2), noms = ['iPos','iRot','iA','iB','iC'];
      const tab = noms.map(nom => { const a = new T.InstancedBufferAttribute(new Float32Array(max*4), 4); a.setUsage(35048); g.setAttribute(nom, a); return a; });
      const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; g.instanceCount = 0;
      return { g, tab, mesh, n: 0 };
    });
    return {
      uniforms: u, maillages: niveaux.map(l => l.mesh),
      debut() { niveaux[0].n = niveaux[1].n = niveaux[2].n = 0; },
      ecrire(o, loin) {                    // loin : 0 ou faux (de près), 1 ou vrai, 2 (très loin)
        const l = niveaux[+loin]; if (l.n >= max) return;
        const k = l.n++ * 4, t = l.tab;
        const met = (a, x, y, z, w) => { const d = a.array; d[k] = x; d[k+1] = y; d[k+2] = z; d[k+3] = w; };
        met(t[0], o.x, o.y, o.z, o.taille || 1);
        met(t[1], o.lacet || 0, o.tangage || 0, o.roulis || 0, (o.var || 0) + (o.prise ? .5 : 0) + (o.sombre || 0)*.19 + .001);
        met(t[2], o.tl || 0, o.tt || 0, o.ct || 0, o.bec || 0);
        met(t[3], o.aile || 0, o.bat || 0, o.lag || 0, o.acc || 0);
        met(t[4], o.marche || 0, o.ampl || 0, o.gorge || 0, o.replie || 0);
      },
      fin() { for (const l of niveaux) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; for (const a of l.tab) a.needsUpdate = true; } }
    };
  }

  /* Poses : remplit les paramètres d'un oiseau selon son geste. t : secondes depuis le début du geste, g : graine 0..1 */
  const doux = (a, b, x) => { const k = Math.min(1, Math.max(0, (x-a)/(b-a))); return k*k*(3-2*k); };
  const alea = n => { const s = Math.sin(n * 91.345) * 47453.5453; return s - Math.floor(s); };
  function poser(o, geste, t, g = 0) {
    o.tl = o.tt = o.ct = o.bec = o.aile = o.bat = o.lag = o.acc = o.ampl = o.gorge = o.replie = o.roulis = 0;
    o.tangage = 0;
    const souffle = Math.sin(t*2.6 + g*9) * .012;
    o.ct = souffle;
    // la tête tourne par à-coups
    const saccade = (vit, amp) => { const x = t*vit + g*17, i = Math.floor(x), a = alea(i + g*31) - .5, b = alea(i + 1 + g*31) - .5; return lerp(a, b, doux(.86, 1, x - i)) * amp; };
    if (geste === 'pose' || geste === 'attente') { o.tl = saccade(1.7, 1.9); o.tt = saccade(1.1, .45); }
    else if (geste === 'toilette') { const k = doux(0, .4, t); o.tl = k * (g > .5 ? 2.3 : -2.3); o.tt = k * (.75 + .2*Math.sin(t*19)); o.gorge = .3*k; o.ct = .1*k; }
    else if (geste === 'picore') { const c = (t*1.15 + g) % 1, k = doux(0, .25, c) * (1 - doux(.55, .8, c)); o.ct = .1 + .65*k; o.tt = .1 + .95*k; o.acc = .35*k; o.bec = 0; o.tl = saccade(2, .5)*(1-k); }
    else if (geste === 'marche') { o.marche = t*11 + g*6; o.ampl = 1; o.ct = .12; o.tt = .08 + .08*Math.sin(t*22); o.tl = saccade(1.2, .6); }
    else if (geste === 'alerte') { const k = doux(0, .2, t); o.tt = -.42*k; o.ct = -.22*k; o.tl = saccade(2.4, .9); }
    else if (geste === 'chant') { const k = doux(0, .5, t); o.gorge = k; o.tt = -.5*k + .05*Math.sin(t*7); o.bec = k*(.45 + .4*Math.abs(Math.sin(t*9.3 + Math.sin(t*3.7)*2))); o.aile = .78*k; o.bat = -.5*k + .14*Math.sin(t*31)*k; o.lag = -.45*k; o.ct = -.12*k; o.tl = .25*Math.sin(t*1.3); }
    else if (geste === 'dispute') { o.ct = .42 + .12*Math.sin(t*9+g*4); o.tt = -.3 + .25*Math.max(0, Math.sin(t*13+g*6)); o.bec = .45 + .35*Math.sin(t*17+g); o.gorge = .7; o.aile = .64; o.bat = -.72 + .18*Math.sin(t*23+g*3); o.lag = -.35 + .15*Math.sin(t*23+g*3-1); o.acc = .25; }
    else if (geste === 'envol') {                       // accroupi, bond, premiers battements
      o.acc = doux(0, .1, t) * (1 - doux(.14, .2, t));
      o.ct = .4*o.acc - .45*doux(.14, .25, t) + .7*doux(.4, .9, t);
      o.aile = doux(.08, .18, t); const w = (t - .12) * 40; o.bat = -.06 + .6*Math.cos(Math.max(0, w)); o.lag = .3*Math.sin(Math.max(0, w));
      o.replie = doux(.14, .3, t); o.ct = lerp(.4*o.acc - .2*doux(.1, .18, t), .76, o.replie); o.tt = -.74*o.replie;
    } else if (geste === 'vol') {                       // battements par salves puis ailes serrées
      const w = t*34 + g*9, glisse = doux(.72, .92, Math.sin(t*3.1 + g*5));
      o.aile = 1 - .42*Math.max(0, -Math.sin(w))*(1-glisse); o.bat = lerp(.78*Math.cos(w), .06, glisse); o.lag = .4*Math.sin(w)*(1-glisse); o.replie = 1; o.ct = .76; o.tt = -.74;
    } else if (geste === 'atterrit') {                  // t de 0 à 1
      const w = t*22; o.aile = 1 - doux(.88, 1, t); o.bat = .12 + .6*Math.cos(w); o.lag = .3*Math.sin(w); o.replie = 1 - doux(.2, .65, t);
      o.ct = lerp(.76, -.4, doux(0, .6, t)) * (1 - doux(.8, 1, t)); o.acc = .7*doux(.82, .93, t)*(1-doux(.93, 1, t)); o.tt = -o.ct*.9;
    }
    return o;
  }
  window.MUEtourneau = { creer, poser };
})();
