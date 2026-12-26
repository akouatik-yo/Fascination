/* La peau du ciel · la glace : croissance et dessin.
   Croissance : des pointes avancent sur la sphère (rayon 1, tout en radians) et se ramifient à ±60° ; un quadrillage d'occupation les arrête l'une devant l'autre,
   comme de vraies dendrites qui se disputent le liquide. Les étoiles poussent d'abord dans leur propre repère, libres, puis se soudent.
   Chaque pas de pointe est UN petit rectangle gravé dans une carte cube (R hauteur, G naissance × hauteur, BA pente) : le calcul prend de l'avance, l'image révèle au bon instant.
   La nappe (carte octaédrique 128²) est la glace mince et claire qui ferme les vides derrière les fougères.
   BU.gel : graine(n), avancer(dt, chaleur), graver(), dessiner(...) ; se charge dans Node pour les essais de croissance. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const TMAX = 60, AVANCE = 0.8, GRILLE = 384, MB = 60000, MS = 1400, NE = 14;
  const G = BU.gel = { T: 0, Tc: 0, part: 0, etoiles: [], taille: 1024, solMin: -0.92, TMAX, compte: 0, faces: [[], [], [], [], [], []], fini: false };
  let h = null, occ = null, gros = null, grosN = 0, grosT = 0, act = [], nb = 0, semis = [], agenda = [];

  /* ---- sphère ---- */
  const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tourner = (d, n, a) => { const c = Math.cos(a), s = Math.sin(a), k = croix(n, d); return [d[0] * c + k[0] * s, d[1] * c + k[1] * s, d[2] * c + k[2] * s]; };
  const tangente = (n, d) => { const k = pt(n, d); return norme([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); };
  const mul = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  const caseDe = (x, y, z, N) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); let f, u, v, m; if (a >= b && a >= c) { m = a; f = x > 0 ? 0 : 1; u = y; v = z; } else if (b >= c) { m = b; f = y > 0 ? 2 : 3; u = x; v = z; } else { m = c; f = z > 0 ? 4 : 5; u = x; v = y; } return f * N * N + Math.min(N - 1, ((v / m * 0.5 + 0.5) * N) | 0) * N + Math.min(N - 1, ((u / m * 0.5 + 0.5) * N) | 0); };

  /* ---- réglages d'une dendrite, par rang : 0 bras, 1 rameau, 2 barbe, 3 barbule ---- */
  const PAS = [0.013, 0.012, 0.0095, 0.006], ESP = [0.038, 0.0230, 0.0135, 9], LARG = [0.0098, 0.0058, 0.0034, 0.0023], VIT = [0.074, 0.038, 0.027, 0.02], LONG = [9, 9, 0.060, 0.016];
  /* branche : p position, d direction, r rang, m étoile libre ou null */
  const branche = (p, d, r, id0, c, m, t, lim) => {
    if (nb >= MB) return null; const b = { p, d, r, id: ++nb, pere: id0, c, m, t, reste: LONG[r] * h.entre(0.6, 1.2), v: VIT[r] * c.vif * h.entre(0.8, 1.2), ac: 0, esp: ESP[r] * c.esp * h.entre(0.35, 0.8), cote: h() < 0.5 ? 1 : -1, courbe: r === 0 ? c.courbe * h.entre(0.3, 1) : 0, lim: lim || 9, fait: 0, force: 1, dep: t, n0: h() * 100 };
    act.push(b); return b;
  };
  const cristal = (o) => Object.assign({ vif: h.entre(0.9, 1.12), esp: h.entre(0.85, 1.25), courbe: h.entre(-0.55, 0.55), rap: h.entre(0.8, 1.15), g: h() * 100, id: nb + 1 }, o);

  const marquer = (a, b, id) => { for (let i = 0; i < 3; i++) { const k = i / 2, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k, q = caseDe(x, y, z, GRILLE); if (!occ[q]) occ[q] = id; } const q = caseDe(b[0], b[1], b[2], 26); if (!gros[q]) { gros[q] = 1; if (b[1] > G.solMin) grosN++; } };
  /* un segment : 12 nombres. Collé : posé dans la file de chaque face touchée ; libre : gardé avec son étoile */
  const segment = (a, b, wa, wb, ta, tb, g, r, m) => {
    G.compte++; const s = [a[0], a[1], a[2], wa, b[0], b[1], b[2], wb, ta, tb, g, r];
    if (m) { if (m.n < MS) { m.seg.set(s, m.n * 12); m.n++; } return; } ranger(s);
  };
  const ranger = (s) => {
    const x = (s[0] + s[4]) / 2, y = (s[1] + s[5]) / 2, z = (s[2] + s[6]) / 2, M = 0.03, a = [x, -x, y, -y, z, -z], F = G.faces;
    for (let f = 0; f < 6; f++) { if (a[f] <= 0.2) continue; const k = a[f] * (1 + M) + M, o = f >> 1; if ((o === 0 || Math.abs(x) <= k) && (o === 1 || Math.abs(y) <= k) && (o === 2 || Math.abs(z) <= k)) for (let i = 0; i < 12; i++) F[f].push(s[i]); }
  };

  const avancerBranche = (b, dt) => {
    const ds = PAS[b.r]; b.ac += b.v * dt * (0.75 + 0.5 * Math.sin(b.n0 + G.Tc * 1.7) ** 2); let tour = 0;
    while (b.ac >= ds && tour++ < 6) {
      b.ac -= ds; const p = b.p; let d = b.d; if (b.courbe) d = tourner(d, p, b.courbe * ds);
      const q = norme([p[0] + d[0] * ds, p[1] + d[1] * ds, p[2] + d[2] * ds]); d = tangente(q, d);
      if (!b.m) {
        if (q[1] < G.solMin - 0.01) return false;
        const av = b.r === 0 ? 0.016 : b.r === 1 ? 0.0115 : 0.0075, o = occ[caseDe(q[0] + d[0] * av, q[1] + d[1] * av, q[2] + d[2] * av, GRILLE)], o2 = occ[caseDe(q[0], q[1], q[2], GRILLE)];
        if ((o && o !== b.id && o !== b.pere) || (o2 && o2 !== b.id && o2 !== b.pere)) return false;
        marquer(p, q, b.id);
      } else if (b.fait > b.lim) return false;
      const t1 = G.Tc, t0 = Math.max(b.dep, t1 - ds / b.v), w = LARG[b.r] * b.c.rap * b.force * (0.42 + 0.58 / (1 + b.fait * (b.r ? 6 : 2.6))); b.fait += ds;
      /* la pointe est effilée ; l'âge l'élargira au dessin */
      segment(p, q, w * 1.04, w, t0, t1, b.c.g + (b.n0 % 1) * 0.35, b.r, b.m); b.p = q; b.d = d; b.dep = t1;
      if ((b.reste -= ds) <= 0) return false;
      if (b.r < 3 && (b.esp -= ds) <= 0) {
        b.esp += ESP[b.r] * b.c.esp * h.entre(0.72, 1.28); const pair = b.r < 2 ? 2 : 1;
        for (let k = 0; k < pair; k++) {
          const s = pair === 2 ? (k ? 1 : -1) : (b.cote = -b.cote); if (h() < 0.05 + 0.06 * b.r) continue; if (b.m && b.r > 1) continue;
          const lim = b.m ? (b.r === 0 ? 0.40 * b.fait : 0.5 * ESP[0] * b.c.esp) : 9; const dn = tourner(d, q, s * (1.0 + h.entre(-0.09, 0.09)));
          if (!b.m) { const e = b.r === 0 ? 0.022 : b.r === 1 ? 0.0125 : 0.0085, o = occ[caseDe(q[0] + dn[0] * e, q[1] + dn[1] * e, q[2] + dn[2] * e, GRILLE)]; if (o && o !== b.id) continue; }
          const n = branche(q, dn, b.r + 1, b.id, b.c, b.m, t1, lim); if (!n || b.m) continue;
          /* rien de régulier dans une vraie fougère : des rameaux s'essoufflent, quelques-uns s'emportent et deviennent des bras ; tous se redressent un peu vers la pointe */
          if (b.r === 0) { const k = h(); n.courbe = -s * h.entre(0.2, 1.5); if (k < 0.09) { n.force = 1.45; n.v *= 1.5; n.esp *= 0.7; } else if (k < 0.42) { n.reste = h.entre(0.04, 0.16); n.force = 0.8; } else n.v *= h.entre(0.7, 1.1); }
          else if (b.r === 1) { n.courbe = -s * h.entre(0, 3); n.reste *= h.entre(0.4, 1.2); }
        }
      }
    }
    return true;
  };

  /* ---- étoiles libres ---- */
  const etoile = (t) => {
    const f = h() * 6.283, y = h.entre(-0.72, -0.5), s = Math.sqrt(1 - y * y), n = [Math.cos(f) * s, y, Math.sin(f) * s], a = tangente(n, [0, 1, 0]), b = croix(a, n);
    const e = { m: [...b, ...n, ...a], seg: new Float32Array(MS * 12), n: 0, envoye: 0, rayon: 0.01, vrot: h.entre(-0.5, 0.5), g: h() * 100, w: [0, 0, 0], collee: 0, t, but: h.entre(-0.2, 0.92), age: 0, max: h.entre(0.13, 0.26) };
    const c = cristal({ courbe: 0, vif: h.entre(0.85, 1.1), esp: h.entre(0.62, 0.85), rap: 0.85 }), a0 = h() * 6.283;
    for (let i = 0; i < 6; i++) { const a = a0 + i * 1.0472; const br = branche([0, 1, 0], [Math.cos(a), 0, Math.sin(a)], 0, 0, c, e, t, 9); if (br) { br.v *= 0.30 * h.entre(0.92, 1.08); br.esp = 0.022; } }
    G.etoiles.push(e); return e;
  };
  const centre = (e) => [e.m[3], e.m[4], e.m[5]];
  const coller = (e) => {
    e.collee = 1; const ici = (v) => mul(e.m, v);
    for (let i = 0; i < e.n; i++) { const s = e.seg.subarray(i * 12, i * 12 + 12), a = ici([s[0], s[1], s[2]]), b = ici([s[4], s[5], s[6]]); ranger([...a, s[3], ...b, s[7], s[8], s[9], s[10], s[11]]); marquer(a, b, 65000); }
    for (const b of act) if (b.m === e) { b.p = ici(b.p); b.d = tangente(b.p, ici(b.d)); b.m = null; b.lim = 9; b.pere = 65000; if (b.r === 0) b.v = VIT[0] * h.entre(0.75, 1); b.reste = Math.max(b.reste, b.r === 0 ? 9 : b.r === 1 ? 9 : 0.03); }
    /* les bouts de rameaux déjà finis repartent */
  };
  const flotter = (dt) => {
    const E = G.etoiles, T = G.Tc;
    for (const e of E) {
      if (e.collee) { e.collee++; continue; } e.age += dt; e.rayon = Math.min(e.max * 1.3, 0.012 + 0.028 * e.age);
      const n = centre(e), k = G.brassage; let v = [0, 0, 0]; const aj = (d, s) => { v[0] += d[0] * s; v[1] += d[1] * s; v[2] += d[2] * s; };
      /* le liquide monte le long des flancs, tourne, redescend : la boule à neige */
      aj(tangente(n, [0, 1, 0]), k * (0.30 * (e.but - n[1]) + 0.10 * Math.sin(T * 0.8 + e.g))); aj(croix([0, 1, 0], n), k * 0.16 * Math.sin(n[1] * 3 + T * 0.35 + e.g * 0.2));
      aj(croix(norme([Math.sin(T * 0.21), 0.3, Math.cos(T * 0.17)]), n), k * 0.12);
      for (const o of E) if (o !== e) { const q = centre(o), c = pt(n, q); if (c < 0.5) continue; const a = Math.acos(Math.min(1, c)), s = e.rayon + o.rayon + 0.05; if (a < s) aj(tangente(n, [n[0] - q[0], n[1] - q[1], n[2] - q[2]]), 0.9 * (s - a)); }
      const w = croix(n, v), kk = 1 - Math.exp(-dt * 2.5); for (let i = 0; i < 3; i++) e.w[i] += (w[i] + n[i] * e.vrot * k - e.w[i]) * kk;
      for (let c = 0; c < 9; c += 3) { const x = [e.m[c], e.m[c + 1], e.m[c + 2]], y = croix(e.w, x); for (let i = 0; i < 3; i++) e.m[c + i] += y[i] * dt; }
      const N = norme(centre(e)), A = tangente(N, [e.m[6], e.m[7], e.m[8]]), B = croix(A, N); e.m = [...B.map((x) => x), ...N, ...A];
      /* touche-t-elle la glace déjà prise ? */
      let prise = T > e.t + 13 || T > 14.5 + e.g * 0.02 || e.rayon >= e.max; if (!prise && e.age > 1.5) for (let i = 0; i < 12 && !prise; i++) { const a = i * 0.5236, q = norme(mul(e.m, [Math.cos(a) * e.rayon, 1, Math.sin(a) * e.rayon])); if (occ[caseDe(q[0], q[1], q[2], GRILLE)]) prise = true; }
      if (prise) coller(e);
    }
  };

  G.graine = (n) => {
    h = BU.hasard(n); occ = occ || new Uint16Array(6 * GRILLE * GRILLE); occ.fill(0); gros = gros || new Uint8Array(6 * 26 * 26); gros.fill(0); grosN = 0; act = []; nb = 0; G.T = 0; G.Tc = 0; G.part = 0; G.compte = 0; G.etoiles = []; G.faces.forEach((f) => { f.length = 0; }); G.brassage = 1; G.fini = false; G.propre = false; agenda = [];
    if (!grosT || G.solVu !== G.solMin) { G.solVu = G.solMin; const vu = new Uint8Array(6 * 26 * 26); grosT = 0; for (let i = 0; i < 60000; i++) { const y = G.solMin + (1 - G.solMin) * (i + 0.5) / 60000, s = Math.sqrt(1 - y * y), f = i * 2.39996, q = caseDe(Math.cos(f) * s, y, Math.sin(f) * s, 26); if (!vu[q]) { vu[q] = 1; grosT++; } } }
    /* au pied : la membrane prend d'abord là où elle touche le givre */
    const np = 7 + (h() * 3 | 0), f0 = h() * 6.283; for (let i = 0; i < np; i++) agenda.push([0.3 + h() * 2.6, 'pied', f0 + (i + h.entre(-0.28, 0.28)) / np * 6.283]); for (let i = 0; i < 26; i++) agenda.push([0.2 + h() * 3, 'touffe', h() * 6.283]);
    for (let i = 0; i < NE; i++) agenda.push([1.6 + 8.2 * Math.pow((i + h()) / NE, 1.15), 'etoile', 0]); agenda.sort((a, b) => a[0] - b[0]);
  };
  const semer = (a) => {
    if (a[1] === 'etoile') return etoile(a[0]); const y = G.solMin + 0.004, s = Math.sqrt(1 - y * y), p = [Math.cos(a[2]) * s, y, Math.sin(a[2]) * s], haut = tangente(p, [0, 1, 0]), gd = a[1] === 'pied', c = cristal(gd ? { vif: h.entre(0.92, 1.18) } : { vif: h.entre(0.55, 0.8), esp: 0.7 });
    const inc = h.entre(-0.3, 0.3); for (const k of gd ? [0, -1, 1] : [0]) branche(p, tourner(haut, p, inc + k * 1.0472), 0, 0, c, null, a[0], 9);
  };
  /* dt : temps de la glace (déjà accéléré par le souffle) */
  G.avancer = (dt) => {
    const PASF = 1 / 30, h0 = racine.performance ? racine.performance.now() : 0; let n = 0; G.T += dt;
    while (G.Tc < G.T + AVANCE && G.Tc < TMAX - 1 && n++ < 24) {
      /* jamais plus de quelques millisecondes : l'avance absorbe les moments chargés, au pire la glace ralentit */
      if (n > 1 && G.Tc > G.T - PASF && racine.performance && racine.performance.now() - h0 > 4) break;
      G.Tc += PASF; while (agenda.length && agenda[0][0] <= G.Tc) semer(agenda.shift());
      G.brassage = 1 - BU.lisse(9, 16, G.Tc) * 0.7; flotter(PASF);
      const L = act, garde = []; act = []; for (const b of L) if (avancerBranche(b, PASF)) garde.push(b); act = act.length ? garde.concat(act) : garde;
    }
    if (G.Tc < TMAX - 1) G.T = Math.min(G.T, G.Tc - 0.02);
    G.part = Math.min(1, grosN / Math.max(1, grosT) * 1.02); G.pointes = act.length;
    if (!G.fini && G.T > 12 && (act.length < 130 || G.T > 30)) { G.fini = true; G.tFini = G.T; }
  };
  G.etat = () => ({ T: G.T, part: G.part, pointes: act.length, branches: nb, segments: G.compte, etoiles: G.etoiles.filter((e) => !e.collee).length });
  Object.assign(G, { norme, croix, pt, tourner, tangente, mul });

  /* ======================== côté carte graphique ======================== */
  let gl, pGrav, pNap, pBulle, pEto, pVider, cube = null, prof = null, fbs = null, vaoS, tS, vaoE, tE, nappe = null, tour = 0, sale = false, resteN = 0;
  /* la glace dans la lumière : une nappe claire presque invisible, et des arêtes fines qui prennent le ciel comme de petits prismes */
  const GLACE = `
/* gv : hauteur, naissance, pente ; n : normale du monde, d : regard, t1,b1 : repère matériel ramené au monde ; rend couleur et part cachée */
vec4 glace(float ht,float age,vec2 pente,float dos,vec3 n,vec3 d,vec3 t1,vec3 b1){
  float bord=.62*exp(-max(age,0.)*.62)+.03,v=smoothstep(0.,.22,age)*smoothstep(bord,bord+.20,ht);if(v<=.002)return vec4(0.);
  vec3 N=normalize(n+(t1*pente.x+b1*pente.y)*1.15),M=dot(N,d)>0.?-N:N;float c=abs(dot(n,d));
  /* prisme : le ciel derrière, dévié par la pente ; miroir : la facette ; et le premier soleil, d'or à gauche, que l'ombre du jardin rattrape en bleu à droite */
  vec3 tr=textureLod(uCiel,tourner(normalize(d+(t1*pente.x+b1*pente.y)*.55)),5.).rgb,re=cielNet(reflect(d,M),.03);
  float or=max(dot(N,vec3(-.74,.50,.45)),0.),de=max(dot(N,vec3(-.52,.28,-.80)),0.),bl=max(dot(N,vec3(.72,.10,.68)),0.);
  vec3 L=tr*.20+min(re,vec3(16.))*(.030+.30*pow(1.-abs(dot(M,d)),4.))+vec3(2.0,1.08,.42)*(or*or*1.1+de*de*.7)+vec3(.22,.46,.95)*(bl*bl*.70+.18);
  float a=v*(.13+.78*ht)*(1.+.4*exp(-max(age,0.)*2.))*(dos>.5?.50:1.);return vec4(L*a*uGl.y,a*.80);}`;
  G.GLACE = GLACE;
  G.programmes = () => {
    gl = BU.gl; const oct = BU.peau.OCT, film = BU.film.GLSL, peau = BU.peau.GLSL;
    const SEG = 'layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aT;';
    const COIN = `vec3 coin(out vec2 q,out vec3 cote){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 d=normalize(aB.xyz-aA.xyz);float e=q.y;vec3 p=e<0.?aA.xyz-d*aA.w*.6:aB.xyz+d*aB.w*.6;cote=normalize(cross(p,d));return p+cote*q.x*mix(aA.w,aB.w,e*.5+.5);}`;
    pGrav = BU.programme('givre gravé', `${SEG}uniform int uFace;out vec2 vQ;out vec3 vP;flat out vec3 fC;flat out vec4 fT;${COIN}
      void main(){vec2 q;vec3 c;vec3 p=coin(q,c);vQ=q;vP=p;fC=c;fT=aT;gl_Position=uFace==0?vec4(-p.z,-p.y,0.,p.x):uFace==1?vec4(p.z,-p.y,0.,-p.x):uFace==2?vec4(p.x,p.z,0.,p.y):uFace==3?vec4(p.x,-p.z,0.,-p.y):uFace==4?vec4(p.x,-p.y,0.,p.z):vec4(-p.x,-p.y,0.,-p.z);}`,
      `in vec2 vQ;in vec3 vP;flat in vec3 fC;flat in vec4 fT;out vec4 o;${oct}
      void main(){float s=abs(vQ.x);float f=(1.-s)*(fT.w<.5?1.:fT.w<1.5?.80:fT.w<2.5?.52:.40);if(f<=.02)discard;gl_FragDepth=1.-f*.95;vec3 t,b;repere(normalize(vP),t,b);
        /* deux versants et, pour chaque rameau, une inclinaison qui lui est propre : les facettes scintillent l'une après l'autre */
        float ps=(vQ.x<0.?-1.:1.)*(.45+.35*s);vec2 pe=vec2(dot(fC,t),dot(fC,b))*ps+.42*vec2(sin(fT.z*1.3),cos(fT.z*2.9));
        o=vec4(f,f*mix(fT.x,fT.y,vQ.y*.5+.5)/${TMAX}.,clamp(pe*f*.5+.5,0.,1.));}`);
    /* la nappe : moyenne de la gravure visible, étalée lentement ; ce qu'elle a pris, elle le garde */
    pNap = BU.programme('nappe de glace', null, `out vec4 o;uniform samplerCube uGivre;uniform sampler2D uN;uniform float uDt,uT,uFin,uPas;${oct}
      float g(vec3 n){vec4 v=textureLod(uGivre,n,uPas);float t=v.g/max(v.r,.01)*${TMAX}.;return v.r*smoothstep(.0,1.3,uT-t);}
      void main(){vec3 n=octDir(gl_FragCoord.xy,128.),t,b;repere(n,t,b);const float s=.036;float a=(g(n)*2.+g(normalize(n+t*s))+g(normalize(n-t*s))+g(normalize(n+b*s))+g(normalize(n-b*s)))/6.;
        #define L(d) texture(uN,octUv(normalize(d),128.)).r
        float v=L(n),m=(L(n+t*.03)+L(n-t*.03)+L(n+b*.03)+L(n-b*.03))*.25;v+=uDt*(1.6*max(0.,smoothstep(.035,.16,a)-v)+1.1*max(0.,m-v)*smoothstep(.4,.9,m)+uFin*.5*(1.-v));o=vec4(clamp(v,0.,1.),0.,0.,1.);}`);
    /* la bulle posée : film encore liquide, nappe, fougères ; deux nappes comme partout */
    pBulle = BU.programme('bulle de givre', `uniform mat4 uVP;uniform vec3 uOeil,uH;uniform vec4 uC;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 v=uC.xyz-uOeil;float d=length(v);v/=d;vec3 a=normalize(cross(v,uH)),b=cross(a,v);float R=uC.w*1.08;R*=d/sqrt(max(d*d-R*R,1.));vP=uC.xyz+(a*q.x+b*q.y)*R*1.02;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vP;out vec4 o;uniform vec3 uOeil;uniform vec4 uC,uGl;uniform mat3 uM;uniform vec2 uRot;uniform float uPx,uT,uSol,uTrou;uniform samplerCube uGivre;uniform sampler2D uNap;${film}${peau}${GLACE}
      vec3 mat(vec3 n){return vec3(n.x*uRot.x+n.z*uRot.y,n.y,n.z*uRot.x-n.x*uRot.y);}vec3 dem(vec3 n){return vec3(n.x*uRot.x-n.z*uRot.y,n.y,n.z*uRot.x+n.x*uRot.y);}
      vec3 L;float T;
      void pellicule(vec3 p,vec3 d,float k,float px){
        vec3 w=uC.xyz+inverse(uM)*p*1.;float v=smoothstep(uSol-px*.5,uSol+px*.5,w.y);if(v<=0.)return;
        vec3 n=normalize(p*uM),m=normalize(mat(p));float c=abs(dot(n,d));float nap=texture(uNap,octUv(m,128.)).r;
        float lod=clamp(log2(px/uC.w*.5*uGl.x/max(c,.22))+uGl.z+.5*k,0.,6.);vec4 g=textureLod(uGivre,m,lod);
        float e=nap<.92&&uGl.w>.5?epaisseurLisse(m):epaisseur(m);
        vec3 r=reflectance(e,c)*v;float fr=.035+.965*pow(1.-c,5.);
        /* prise, la pellicule ne coule plus : ses couleurs pâlissent en un gris d'argent, elle garde son éclat au ras */
        r=mix(r,mix(r*.30,vec3(fr)*.55,.72),nap)*v;
        vec3 tm,bm;repere(m,tm,bm);vec3 t1=dem(tm),b1=dem(bm);
        L+=T*r*(.5+.5*smoothstep(.02,.5,c))*cielNet(d-2.*dot(d,n)*n,(2.*px/uC.w+.05*nap)/max(c,.05));T*=1.-dot(r,vec3(.2126,.7152,.0722));
        float ht=g.r,ag=uT-g.g/max(ht,.02)*${TMAX}.;vec4 gl=glace(ht,ag,(g.ba*2.-1.)/max(ht,.25),k,n,d,t1,b1)*v;
        /* la glace claire entre les fougères : un souffle de lumière, jamais un voile */
        float cl=nap*v*(.052+.26*pow(1.-c,2.5)),ga=max(dot(n,vec3(-.74,.50,.45)),0.);vec3 di=vec3(1.7,1.02,.46)*ga*ga+vec3(.13,.25,.48);
        L+=T*(gl.rgb+di*cl*uGl.y);T*=(1.-gl.a)*(1.-cl);
        /* au pied, le givre de l'assiette mord la membrane */
        float he=(w.y-uSol)/uC.w,di2=.010+.022*pow(abs(sin(m.x*41.+sin(m.z*23.)*2.)*sin(m.z*37.+sin(m.x*29.)*2.)),.6);float me=(1.-smoothstep(di2*.4,di2,he))*v*.62;L+=T*me*(di*.55+vec3(.10,.15,.24));T*=1.-me*.7;}
      void main(){vec3 d=normalize(vP-uOeil),oc=uM*(uOeil-uC.xyz)/uC.w,dd=uM*d/uC.w;float A=dot(dd,dd),t=-dot(oc,dd)/A;vec3 p=oc+dd*t;float q=1.-dot(p,p),cov=clamp(q/max(fwidth(q),1e-5)+.5,0.,1.);if(cov<=0.)discard;
        float k=sqrt(max(q,2e-4)/A),px=length(uOeil-uC.xyz)*uPx;L=vec3(0.);T=1.;pellicule(p-dd*k,d,0.,px);pellicule(p+dd*k,d,1.,px);o=vec4(L*cov,(1.-T)*cov);}`.replace(/inverse\(uM\)\*p\*1\./g, 'uMi*p').replace('uniform mat3 uM;', 'uniform mat3 uM,uMi;'));
    /* étoiles encore libres : les mêmes arêtes, dessinées en vrai sur la membrane */
    pEto = BU.programme('étoiles de givre', `${SEG}uniform mat4 uVP;uniform vec3 uOeil;uniform vec4 uC;uniform mat3 uMi,uE;uniform vec2 uRot;uniform float uPx,uDos;out vec2 vQ;out float vT;flat out vec3 fC;flat out vec4 fT;out vec3 vP,vN;${COIN}
      void main(){vec2 q;vec3 c;vec3 p=coin(q,c);float m=uPx*length(uC.xyz-uOeil)/uC.w*.75;p+=c*q.x*max(0.,m-aA.w);vec3 n=uE*normalize(p);n=vec3(n.x*uRot.x-n.z*uRot.y,n.y,n.z*uRot.x+n.x*uRot.y);c=uE*c;c=vec3(c.x*uRot.x-c.z*uRot.y,c.y,c.z*uRot.x+c.x*uRot.y);
        vQ=q;vT=mix(aT.x,aT.y,q.y*.5+.5);fC=c;fT=aT;vN=n;vP=uC.xyz+uMi*n;gl_Position=uVP*vec4(vP,1.);if((dot(n,vP-uOeil)>0.)!=(uDos>.5))gl_Position=vec4(2.,2.,2.,1.);}`,
      `in vec2 vQ;in float vT;flat in vec3 fC;flat in vec4 fT;in vec3 vP,vN;out vec4 o;uniform vec3 uOeil;uniform vec4 uGl;uniform float uT,uDos;${film}${GLACE}
      void main(){float s=abs(vQ.x),f=(1.-s)*(fT.w<.5?1.:.8);vec3 n=normalize(vN),d=normalize(vP-uOeil);vec4 g=glace(f,uT-vT,vec2((vQ.x<0.?-1.:1.)*(.45+.35*s),.4*sin(fT.z*1.3)),uDos,n,d,fC,cross(n,fC));o=g;}`);
  };
  G.ouvrir = () => {
    const N = G.taille = BU.qualite && BU.qualite.niveau === 0 ? 768 : 1024; cube = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 8, gl.RGBA8, N, N);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
    fbs = []; for (let f = 0; f < 6; f++) { const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); fbs.push(fb); }
    nappe = BU.double(128, 128, [gl.R16F, gl.RED, gl.HALF_FLOAT]);
    const seg = (n) => { const v = gl.createVertexArray(), t = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, t); gl.bufferData(gl.ARRAY_BUFFER, n * 48, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return [v, t]; };
    [vaoS, tS] = seg(6000); [vaoE, tE] = seg(MS * NE);
  };
  const tamp = new Float32Array(6000 * 12);
  const mips = () => { gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); };
  /* grave ce qui attend : deux faces par image au plus ; dtT : temps de glace écoulé (pour la nappe) */
  G.graver = (dtT, tout) => {
    if (!G.propre) { G.propre = true; for (const fb of fbs) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(0, 0, 0.5, 0.5); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } for (const c of [nappe.a, nappe.b]) { c.viser(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } mips(); }
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); let faits = 0;
    for (let i = 0; i < 6 && faits < (tout ? 6 : 2); i++) {
      const f = (tour + i) % 6, F = G.faces[f]; if (!F.length) continue; faits++;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbs[f]); gl.viewport(0, 0, G.taille, G.taille); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); pGrav.utiliser().i('uFace', f); gl.bindVertexArray(vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, tS);
      for (let o = 0; o < F.length; o += 72000) { const n = Math.min(72000, F.length - o); for (let k = 0; k < n; k++) tamp[k] = F[o + k]; gl.bufferSubData(gl.ARRAY_BUFFER, 0, tamp, 0, n); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / 12); }
      F.length = 0; sale = true;
    }
    tour = (tour + 2) % 6; gl.disable(gl.DEPTH_TEST); if (sale && (tour === 0 || tout)) { mips(); sale = false; }
    resteN = Math.min(resteN + dtT, 0.4); if (resteN >= 1 / 30 || tout) {
      nappe.b.viser(); pNap.utiliser().tex('uGivre', 0, cube, gl.TEXTURE_CUBE_MAP).tex('uN', 1, nappe.a.t).f('uDt', Math.min(0.12, resteN)).f('uT', G.T).f('uFin', G.fini ? BU.lisse(0, 2, G.T - G.tFini) : 0).f('uPas', Math.log2(G.taille) - 5.6); BU.plein(); nappe.echanger(); resteN = 0;
    }
    for (let i = 0; i < G.etoiles.length; i++) { const e = G.etoiles[i]; if (e.envoye < e.n) { gl.bindBuffer(gl.ARRAY_BUFFER, tE); gl.bufferSubData(gl.ARRAY_BUFFER, (i * MS + e.envoye) * 48, e.seg, e.envoye * 12, (e.n - e.envoye) * 12); e.envoye = e.n; } }
  };
  G.textures = () => ({ cube, nappe: nappe.a.t });
  G.reglage = { lumiere: 1, biais: -0.55 };
  /* b : { x, y, z, r, rot, Mi: matrice de forme (3×3, colonnes) } ; C : vue */
  G.lierGlace = (p, u) => { p.tex('uGivre', u, cube, gl.TEXTURE_CUBE_MAP).tex('uNap', u + 1, nappe.a.t).f('uGl', G.taille, G.reglage.lumiere, G.reglage.biais, BU.qualite && BU.qualite.niveau === 0 ? 0 : 1).f('uT', G.T); };
  G.dessiner = (b, C) => {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), R = BU.rendu; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const etoiles = (dos) => {
      const L = G.etoiles.filter((e) => e.collee < 12); if (!L.length) return; pEto.utiliser(); R.camera(pEto, C); BU.film.lier(pEto, 0, 0); pEto.f('uC', b.x, b.y, b.z, b.r).f('uRot', c, s).f('uT', G.T).f('uDos', dos ? 1 : 0).f('uGl', G.taille, G.reglage.lumiere, 0, 0); gl.uniformMatrix3fv(pEto.u('uMi'), false, b.Mi); gl.bindVertexArray(vaoE); gl.bindBuffer(gl.ARRAY_BUFFER, tE);
      for (const e of L) { const i = G.etoiles.indexOf(e); gl.uniformMatrix3fv(pEto.u('uE'), false, e.m); for (let k = 0; k < 3; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, i * MS * 48 + k * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, e.envoye); }
    };
    etoiles(true); pBulle.utiliser(); R.camera(pBulle, C); BU.film.lier(pBulle, 0, 0); BU.peau.lier(pBulle, 2); G.lierGlace(pBulle, 3); pBulle.f('uC', b.x, b.y, b.z, b.r).f('uRot', c, s).f('uSol', b.sol); gl.uniformMatrix3fv(pBulle.u('uM'), false, b.M); gl.uniformMatrix3fv(pBulle.u('uMi'), false, b.Mi);
    gl.bindVertexArray(BU.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); etoiles(false);
  };

  /* ======================== la fin : éclats minces, ou papier froissé, ou simple pluie d'étincelles ======================== */
  const NEC = 84, K = G.casse = { genre: null, t: 0, ecl: [], etin: null }; let pEcl, pPap, pEti, vaoC = null, tC, nC = 0, vaoP, nP, vaoD; const uP4 = new Float32Array(NEC * 4), uQ4 = new Float32Array(NEC * 4);
  const MATIERE = `
      uniform vec3 uOeil;uniform vec4 uGl;uniform float uT,uAl,uSolM;uniform samplerCube uGivre;uniform sampler2D uNap;
      vec4 lame(vec3 m,vec3 n,vec3 d,float px,float bord){vec3 t,b;repere(m,t,b);float nap=texture(uNap,octUv(m,128.)).r,c=abs(dot(n,d));vec4 g=textureLod(uGivre,m,clamp(log2(px*.5*uGl.x/max(c,.25))+uGl.z,0.,6.));
        /* repère ramené sur la lame telle qu'elle est tournée */
        vec3 t1=normalize(cross(vec3(.3,1.,.2),n)),b1=cross(n,t1);float ht=g.r;vec4 gl=glace(ht,uT-g.g/max(ht,.02)*${TMAX}.,(g.ba*2.-1.)/max(ht,.25),0.,n,d,t1,b1);
        float ga=max(dot(n,vec3(-.74,.50,.45)),0.),cl=nap*(.020+.07*pow(1.-c,3.));vec3 di=vec3(1.7,1.02,.46)*ga*ga+vec3(.13,.25,.48);bord*=smoothstep(.02,.4,c);
        vec3 r=mix(reflectance(150.+120.*m.y,c),vec3(.035+.30*pow(1.-c,5.)),.6);gl*=.50;vec3 L=r*min(cielNet(reflect(d,n),.02),vec3(7.))*.45+gl.rgb+di*(cl+bord*.42)+bord*vec3(.10,.14,.2);
        float a=clamp(gl.a+cl+bord*.35,0.,1.);return vec4(L,a);}`;
  const avant = G.programmes; G.programmes = () => {
    if (pGrav) return; avant(); const tete = BU.film.GLSL + BU.peau.OCT + GLACE.replace('/* gv', '/* gv');
    const corps = MATIERE.replace('uniform vec4 uGl;', '') , f = `uniform vec4 uGl;` + tete + corps;
    pEcl = BU.programme('éclats de givre', `layout(location=0) in vec4 aN;layout(location=1) in float aE;uniform mat4 uVP;uniform vec4 uC;uniform vec4 uP4[${NEC}],uQ4[${NEC}],uC4[${NEC}];out vec3 vM,vN,vP;out float vE,vA;
      vec3 q(vec4 r,vec3 v){return v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}
      void main(){int i=int(aN.w+.5);vec3 l=aN.xyz-uC4[i].xyz;vM=aN.xyz;vN=q(uQ4[i],aN.xyz);vE=aE;vA=uP4[i].w;vP=uP4[i].xyz+q(uQ4[i],l)*uC.w;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vM,vN,vP;in float vE,vA;out vec4 o;uniform float uPx;uniform vec4 uC;${f}
      void main(){vec3 m=normalize(vM);if(m.y<uSolM||vA<=0.)discard;vec3 d=normalize(vP-uOeil),n=normalize(vN);if(dot(n,d)>0.)n=-n;float px=length(vP-uOeil)*uPx/uC.w,e=1.-smoothstep(0.,max(px*1.6,.004),vE);o=lame(m,n,d,px,e)*vA*vec4(vec3(1.-.45*abs(n.y)),1.);}`);
    pPap = BU.programme('givre froissé', `layout(location=0) in vec2 aA;uniform mat4 uVP;uniform vec4 uC;uniform vec3 uF;uniform vec2 uRot;out vec3 vM,vP;
      float s3(vec3 p){return sin(p.x+1.7*sin(p.y*.7+uF.z))*sin(p.y*1.1+1.3*sin(p.z*.9))+sin(p.z*1.2+1.9*sin(p.x*.8+uF.z*2.));}
      void main(){float f=aA.x,y=aA.y,s=sqrt(max(1.-y*y,0.));vec3 m=vec3(cos(f)*s,y,sin(f)*s);vM=m;float H=(y+${'0.915'}),k=uF.x*smoothstep(0.,.25,uF.x*(1.6+.5*sin(f*2.+uF.z))-(1.-y)*.22*(1.-uF.x));k=clamp(k,0.,1.);
        float a=s3(m*3.1),b=s3(m*6.7+4.),c=s3(m*13.+9.);
        /* le haut s'affale, les flancs s'écartent, des plis vifs se creusent */
        float h=mix(H,mix(.26*sqrt(H),.05+.05*min(H,1.),uF.y)*(1.+.35*a)+.07*(1.-abs(b))*min(H*2.,1.),k);float R=s*(1.+k*(.10+.16*a*(H*.5)))+k*.10*(y>0.?y:0.)*sin(f*3.+uF.z);vec3 p=vec3(cos(f)*R,h,sin(f)*R);
        p+=k*(1.-.5*k*H)*vec3(.09*b*cos(f*5.),.06*(1.-abs(c))*min(H*3.,1.),.09*b*sin(f*4.+1.));p.y=max(p.y,.012*(1.+c));
        p=vec3(p.x*uRot.x-p.z*uRot.y,p.y,p.z*uRot.x+p.x*uRot.y);vP=vec3(uC.x,0.,uC.z)+p*uC.w;gl_Position=uVP*vec4(vP,1.);}`,
      `in vec3 vM,vP;out vec4 o;uniform float uPx;uniform vec4 uC;uniform vec3 uF;${f}
      void main(){vec3 m=normalize(vM);if(m.y<uSolM)discard;float na=texture(uNap,octUv(m,128.)).r,re=smoothstep(.22,.50,na+.15*sin(m.x*31.)*sin(m.z*27.+m.y*19.));if(re<=0.)discard;vec3 d=normalize(vP-uOeil),n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,d)>0.)n=-n;
        float px=length(vP-uOeil)*uPx/uC.w;o=lame(m,n,d,px,(1.-smoothstep(.25,.8,re))*.8)*re*uAl;o.rgb*=1.;}`);
    pEti = BU.programme('étincelles de givre', `uniform mat4 uVP;uniform vec4 uC;uniform vec3 uF;uniform vec3 uO;out float vA;float h(float n){return fract(sin(n)*43758.5453);}
      void main(){float i=float(gl_VertexID)+uF.z,t=uF.x;vec3 n=normalize(vec3(h(i*1.3)-.5,h(i*2.1)-.42,h(i*3.7)-.5));n=normalize(mix(n,uO,.35*h(i*5.1)));vec3 v=(n*.4+(n-uO)*.35)*mix(8.,46.,h(i*7.7)*h(i*4.3));float k=.55*(1.-exp(-t/.55)),l=2.2+3.2*h(i*9.7);
        vec3 p=uC.xyz+n*uC.w*(.80+.2*h(i))+v*k-vec3(0.,(6.+16.*h(i*6.1))*max(0.,t-.25),0.)+vec3(sin(t*2.+i),0.,cos(t*1.7+i))*.4*t;gl_Position=uVP*vec4(p,1.);
        float tw=pow(.5+.5*sin(t*(9.+14.*h(i*8.3))+i),6.);vA=(.12+tw)*smoothstep(l,l*.4,t)*step(0.,p.y+.3);gl_PointSize=1.6+3.4*tw*h(i*1.9)+uF.y;}`,
      `in float vA;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(q,q));o=vec4(vec3(1.,.90,.74)*a*a*vA*1.3,0.);}`);
  };
  const ouvrir0 = G.ouvrir; G.ouvrir = () => {
    if (cube) return; ouvrir0(); vaoC = gl.createVertexArray(); tC = gl.createBuffer(); gl.bindVertexArray(vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, tC); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    const g = [], id = [], nf = 84, ny = 46; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nf; i++) g.push(i / nf * 6.2831853, -Math.cos(j / ny * Math.PI)); for (let j = 0; j < ny; j++) for (let i = 0; i < nf; i++) { const a = j * (nf + 1) + i; id.push(a, a + 1, a + nf + 1, a + 1, a + nf + 2, a + nf + 1); }
    vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(id), gl.STATIC_DRAW); nP = id.length; gl.bindVertexArray(null);
  };
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qrot = (q, v) => { const c = croix(q, v), d = croix(q, [c[0] + q[3] * v[0], c[1] + q[3] * v[1], c[2] + q[3] * v[2]]); return [v[0] + 2 * d[0], v[1] + 2 * d[1], v[2] + 2 * d[2]]; };
  const cen4 = new Float32Array(NEC * 4);
  /* lames : cellules de Voronoï de la sphère, serrées autour du choc ; m0 direction matérielle touchée */
  K.briser = (b, m0) => {
    const a = Math.random, S = [], [e1, e2] = [tangente(m0, [0.3, 1, 0.2]), 0]; const f1 = croix(m0, e1);
    for (let i = 0; i < 30; i++) { const r = 0.06 + 0.62 * Math.pow((i + a()) / 30, 0.8), f = i * 2.39996 + a(); S.push(norme([0, 1, 2].map((k) => m0[k] * Math.cos(r) + (e1[k] * Math.cos(f) + f1[k] * Math.sin(f)) * Math.sin(r)))); }
    for (let i = 0; S.length < NEC; i++) { const y = 0.98 - (1.94 * (i + a() * 0.9)) / (NEC - 24), f = i * 2.39996 + a() * 0.7; if (y < -0.97) { S.push(norme([a() - 0.5, a() - 0.3, a() - 0.5])); continue; } const s = Math.sqrt(1 - y * y), n = [Math.cos(f) * s, y, Math.sin(f) * s]; if (pt(n, m0) > 0.80) { if (i > 400) S.push(n); continue; } S.push(n); }
    const V = []; K.ecl = []; const c0 = Math.cos(b.rot), s0 = Math.sin(b.rot), q0 = [0, -Math.sin(b.rot / 2), 0, Math.cos(b.rot / 2)];
    S.forEach((s, i) => {
      const u = tangente(s, [0.31, 0.8, 0.51]), v = croix(s, u); let P = [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]];
      for (let j = 0; j < S.length && P.length; j++) { if (j === i) continue; const o = S[j], k = pt(s, o); if (k < 0.1) continue; const A = -pt(u, o), B = -pt(v, o), D = 1 - k, N = []; for (let q = 0; q < P.length; q++) { const x = P[q], y = P[(q + 1) % P.length], fx = A * x[0] + B * x[1] + D, fy = A * y[0] + B * y[1] + D; if (fx >= 0) N.push(x); if ((fx >= 0) !== (fy >= 0)) { const t = fx / (fx - fy); N.push([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]); } } P = N; }
      if (P.length < 3) { K.ecl.push(null); return; }
      const E = []; let gx = 0, gy = 0, per = 0; for (let q = 0; q < P.length; q++) { const x = P[q], y = P[(q + 1) % P.length], l = Math.hypot(y[0] - x[0], y[1] - x[1]), n = Math.max(1, Math.min(5, Math.round(l / 0.055))); per += l; for (let k = 0; k < n; k++) { const t = k / n, w = k ? 1 - 0.06 * a() : 1; E.push([(x[0] + (y[0] - x[0]) * t) * w, (x[1] + (y[1] - x[1]) * t) * w]); } }
      for (const e of E) { gx += e[0] / E.length; gy += e[1] / E.length; } const en = (x, y) => norme([s[0] + u[0] * x + v[0] * y, s[1] + u[1] * x + v[1] * y, s[2] + u[2] * x + v[2] * y]), ray = per / 6.28;
      const met = (e, k) => { const n = en(gx + (e[0] - gx) * k, gy + (e[1] - gy) * k); V.push(n[0], n[1], n[2], i, (1 - k) * ray * 0.9); };
      for (let q = 0; q < E.length; q++) { const x = E[q], y = E[(q + 1) % E.length]; for (let k = 0; k < 3; k++) { const k0 = k / 3, k1 = (k + 1) / 3; met(x, k0); met(x, k1); met(y, k1); if (k) { met(x, k0); met(y, k1); met(y, k0); } } }
      const cm = en(gx, gy), cw = [cm[0] * c0 - cm[2] * s0, cm[1], cm[2] * c0 + cm[0] * s0], mo = [m0[0] * c0 - m0[2] * s0, m0[1], m0[2] * c0 + m0[0] * s0], d = Math.acos(BU.borne(pt(cm, m0), -1, 1)); cen4.set([cm[0], cm[1], cm[2], 0], i * 4);
      const ch = Math.exp(-d * 2.2); K.ecl.push({ p: [b.x + cw[0] * b.r, b.y + cw[1] * b.r, b.z + cw[2] * b.r], q: q0.slice(), v: [0, 1, 2].map((k) => -mo[k] * 26 * ch + cw[k] * (1 + 7 * a() * a()) - (k === 1 ? 0 : cw[k] * 9 * Math.max(0, 1 - Math.abs(cw[1]) * 1.6)) + (a() - 0.5) * 9), w: [0, 1, 2].map(() => (a() - 0.5) * (3 + 9 * ch)), t0: 0.02 + d * 0.055 + Math.max(0, cw[1] + 0.9) * 0.05 * a() + (cw[1] < -0.6 ? 0.25 : 0), ray: ray * b.r, al: cm[1] < G.solMin - 0.05 ? 0 : 1, pose: 0, n: cm, son: 0 });
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, tC); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); nC = V.length / 5; Object.assign(K, { genre: 'eclats', t: 0, b: { x: b.x, y: b.y, z: b.z, r: b.r, rot: b.rot }, o: [m0[0] * c0 - m0[2] * s0, m0[1], m0[2] * c0 + m0[0] * s0], g: a() * 50, dernier: 0 });
  };
  K.froisser = (b, m0) => { const c0 = Math.cos(b.rot), s0 = Math.sin(b.rot); Object.assign(K, { genre: 'papier', t: 0, b: { x: b.x, y: b.y, z: b.z, r: b.r, rot: b.rot }, o: [m0[0] * c0 - m0[2] * s0, m0[1], m0[2] * c0 + m0[0] * s0], g: Math.random() * 6 }); };
  K.simuler = (dt) => {
    if (!K.genre) return; K.t += dt; if (K.genre !== 'eclats') { if (K.t > 9) K.genre = null; return; }
    /* des lames plus minces que du papier : l'air les freine, elles planent, tintent, se couchent */
    for (const e of K.ecl) {
      if (!e || K.t < e.t0 || !e.al) continue; const N = qrot(e.q, e.n), plat = Math.abs(N[1]); e.v[1] -= 520 * dt; const f = 1 - Math.exp(-dt * (2.0 + 5.5 * plat)), g = 1 - Math.exp(-dt * 1.4); e.v[1] -= e.v[1] * f; e.v[0] -= e.v[0] * g; e.v[2] -= e.v[2] * g;
      if (!e.pose) { const ce = Math.hypot(e.p[0], e.p[2]) > 8.5 ? 2.2 : 0; e.v[0] += (N[0] * N[1] * 120 - e.p[0] * ce) * dt; e.v[2] += (N[2] * N[1] * 120 - e.p[2] * ce) * dt; } for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
      const loin = Math.hypot(e.p[0], e.p[2]) > 11.4, sol = (loin ? -1.5 : 0.04) + e.ray * 0.55 * Math.sqrt(Math.max(0, 1 - plat * plat));
      if (e.p[1] < sol) { e.p[1] = sol; if (e.v[1] < -9) { if (K.t - K.dernier > 0.035 && !e.son) { K.dernier = K.t; BU.dire('brise', { r: e.ray * 0.35, x: BU.borne(e.p[0] / 14, -1, 1), petit: true }); } e.son = 1; e.v[1] *= -0.24; for (let k = 0; k < 3; k++) e.w[k] = e.w[k] * 0.5 + (Math.random() - 0.5) * 5; } else { e.v[1] = 0; e.pose = 1; } }
      if (e.p[1] < sol + 0.4) { const fr = Math.exp(-dt * 7); e.v[0] *= fr; e.v[2] *= fr; const s = N[1] >= 0 ? 1 : -1, c = croix(N, [0, s, 0]); for (let k = 0; k < 3; k++) e.w[k] = (e.w[k] + c[k] * 70 * dt) * Math.exp(-dt * 7); }
      const dq = qmul([e.w[0] * dt / 2, e.w[1] * dt / 2, e.w[2] * dt / 2, 0], e.q); for (let k = 0; k < 4; k++) e.q[k] += dq[k]; const l = Math.hypot(...e.q); for (let k = 0; k < 4; k++) e.q[k] /= l;
    }
    if (K.t > 8) K.genre = null;
  };
  K.dessiner = (C) => {
    if (!K.genre) return; const b = K.b, R = BU.rendu, lier = (p) => { p.utiliser(); R.camera(p, C); BU.film.lier(p, 0, 0); G.lierGlace(p, 3); p.f('uC', b.x, b.y, b.z, b.r).f('uSolM', G.solMin).f('uRot', Math.cos(b.rot), Math.sin(b.rot)); };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (K.genre === 'eclats') {
      const al = 1 - BU.lisse(5, 7.6, K.t); for (let i = 0; i < NEC; i++) { const e = K.ecl[i]; if (!e) { uP4.set([0, -99, 0, 0], i * 4); continue; } uP4.set([e.p[0], e.p[1], e.p[2], e.al * al], i * 4); uQ4.set(e.q, i * 4); }
      lier(pEcl); gl.uniform4fv(pEcl.u('uP4[0]'), uP4); gl.uniform4fv(pEcl.u('uQ4[0]'), uQ4); gl.uniform4fv(pEcl.u('uC4[0]'), cen4); gl.bindVertexArray(vaoC); gl.drawArrays(gl.TRIANGLES, 0, nC);
    } else if (K.genre === 'papier') { const k = 1 - Math.exp(-Math.max(0, K.t - 0.05) * 2.1) * Math.cos(Math.min(1.5, K.t * 1.4)); lier(pPap); pPap.f('uF', BU.borne(k, 0, 1), BU.lisse(0.3, 2.6, K.t), K.g).f('uAl', 1 - BU.lisse(5.5, 8.6, K.t)); gl.bindVertexArray(vaoP); gl.drawElements(gl.TRIANGLES, nP, gl.UNSIGNED_SHORT, 0); }
    if (K.t < 6) { gl.blendFunc(gl.ONE, gl.ONE); pEti.utiliser(); R.camera(pEti, C); pEti.f('uC', b.x, b.y, b.z, b.r).f('uF', K.t, C.haut / 900, K.g).f('uO', ...K.o); gl.bindVertexArray(BU.vide); gl.drawArrays(gl.POINTS, 0, K.genre === 'eclats' ? 420 : 200); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
