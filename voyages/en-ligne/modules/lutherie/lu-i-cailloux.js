/* L'Orchestre impossible · La Chorale de cailloux.
   Cinq galets sur une planche. On leur fredonne (ou on leur dessine, ou on leur tapote) une phrase ; ils la reprennent, chacun à sa façon.
   Écoute → événement « phrase » (notes, forme, graine) → jouer → partition calculée (chanteurs, syllabes, gestes) → voix de formants datées et bouches de pierre.
   La bouche dessinée est celle que le moteur de son chante (v.aff). Même graine, même réponse : une chaise rejoue exactement ce qu'on a entendu. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = LU.atelier, PI = Math.PI;
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000, lis = (a, b, x) => { const t = born((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hasard = (s) => { let a = (s | 0) || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const N = 5, DOYEN = 0, NASI = 1, CHEV = 2, PETITE = 3, BOUGON = 4, ECH = .93, HP = .66;
  /* le caractère, dans la pierre : demi-axes, oeuf, nez, arcade ; bouche : hauteur (rad), demi-largeur au repos, sourire, pente ; note du crâne ; cristaux du dedans */
  const G = [
    { nom: 'le doyen', e: [.92, 1.16, .86], b: [.10, .03, .05, 1.2], m: [.20, .60, -.02, .02], lo: 58, hi: 112, c: 80, toc: 392, gain: .95, geode: [[.24, .05, .55], [.70, .42, 1.0]], base: -9 },
    { nom: 'le nasillard', e: [.70, 1.12, .70], b: [.14, .13, .02, 3.1], m: [.22, .52, .10, -.10], lo: 108, hi: 225, c: 160, toc: 620, gain: .74, geode: [[.70, .26, .02], [1.0, .78, .30]], base: 0 },
    { nom: 'le chevrotant', e: [.82, .98, .78], b: [.06, .02, .03, 4.4], m: [.16, .55, -.10, .05], lo: 178, hi: 355, c: 250, toc: 540, gain: .80, geode: [[.62, .20, .34], [1.0, .74, .80]], base: 2 },
    { nom: 'la petite', e: [.68, .80, .66], b: [.10, .02, .0, 5.7], m: [.14, .50, .16, .0], lo: 246, hi: 610, c: 400, toc: 880, gain: .72, geode: [[.02, .42, .44], [.45, .98, .82]], base: 5 },
    { nom: 'le bougon', e: [1.06, .80, .90], b: [.05, .02, .10, 2.2], m: [.04, .62, -.16, -.03], lo: 69, hi: 142, c: 104, toc: 330, gain: .82, geode: [[.70, .12, .02], [1.0, .55, .22]], base: -5 },
  ].map((g, i) => Object.assign(g, { i, e: g.e.map((x) => x * ECH) }));
  const PLACES = [BOUGON, NASI, DOYEN, CHEV, PETITE], X0 = []; { let x = -4.05; for (const i of PLACES) { x += G[i].e[0]; X0[i] = x; x += G[i].e[0] + .13; } const d = (x - .13 - 4.05) / 2; for (let i = 0; i < N; i++) X0[i] -= d; }
  const CLOUS = 9, xClou = (k) => (k - 4) * .80, dClou = (k) => k - 2;

  /* ---------------------------------------------------------------- la forme : la même formule ici et dans le nuanceur */
  const tri = (x) => { x -= Math.floor(x); return Math.abs(x - .5) * 2 - .5; };
  const fente = (g, p) => { const a = Math.abs(p), m = g.m, z = .060 * tri(p * 2.3 + g.i * .37) + .034 * tri(p * 5.9 + g.i * .71) + .016 * tri(p * 14.3 + g.i); return m[0] + (m[2] * p * p + m[3] * p) * lis(1.5, .5, a) + z * lis(1.05, .5, a); };
  function forme(g, p, t, o) { const ct = Math.cos(t), st = Math.sin(t), q = 1 - g.b[0] * st, w = g.b[3]; let b = .030 * Math.sin(p * 2 + w) * ct + .022 * Math.sin(t * 3 + p + w * 2) * ct; const dy = t - g.m[0]; b += g.b[1] * Math.exp(-(p * p * 22 + (dy - .34) * (dy - .34) * 14)) + g.b[2] * Math.exp(-(dy - .46) * (dy - .46) * 26 - p * p * 1.1) * ct; return o.set(Math.sin(p) * ct * g.e[0] * q, st * g.e[1], Math.cos(p) * ct * g.e[2] * q).multiplyScalar(1 + b); }
  const GLSL_FORME = `uniform vec3 uE;uniform vec4 uB,uM;uniform vec3 uK;attribute vec4 aA;attribute vec2 aP;varying vec4 vA;varying vec3 vP;varying float vY;varying vec3 vPv;
vec3 forme(float p,float t){float ct=cos(t),st=sin(t),q=1.-uB.x*st;float b=.030*sin(p*2.+uB.w)*ct+.022*sin(t*3.+p+uB.w*2.)*ct;float dy=t-uM.x;
b+=uB.y*exp(-(p*p*22.+(dy-.34)*(dy-.34)*14.))+uB.z*exp(-(dy-.46)*(dy-.46)*26.-p*p*1.1)*ct;float ap=abs(p)-.82;b-=uM.w*.24*exp(-(ap*ap*9.+dy*dy*6.));b+=uM.w*.17*exp(-(p*p*8.+dy*dy*10.));b+=uM.z*.05*exp(-(p*p*2.+(dy+.75)*(dy+.75)*4.));
return vec3(sin(p)*ct*uE.x*q,st*uE.y,cos(p)*ct*uE.z*q)*(1.+b);}
float ouvre(vec4 a){float u=a.x/max(uM.y,.02);float o=pow(max(1.-u*u,0.),uK.x);return a.y+a.w*uM.z*o*pow(1.-a.z,1.8)*(a.w>0.?uK.y:1.-uK.y);}
`;
  function coque(g, nc, nl) {   // colonnes, lignes par moitié ; 4 rangs de tranche cassée
    const P = [], NO = [], AA = [], AP = [], U = [], I = [], v = new T3.Vector3(), v1 = new T3.Vector3(), v2 = new T3.Vector3(); let base = 0;
    for (const cote of [1, -1]) {
      const rangs = 4 + nl + 1;
      for (let r = 0; r < rangs; r++) for (let c = 0; c <= nc; c++) {
        const k = c / nc * 2 - 1, p = PI * Math.sign(k) * Math.pow(Math.abs(k), 1.5), tc = fente(g, p), pr = r < 4 ? 1 - r / 3 : 0, s = r < 4 ? 0 : Math.pow((r - 4) / nl, 1.55), t = cote > 0 ? mel(tc, PI / 2 - .001, s) : mel(tc, -PI / 2 + .001, s);
        forme(g, p, t, v); forme(g, p + .01, t, v1).sub(v); forme(g, p, t + .01, v2).sub(v); v1.cross(v2).normalize(); if (pr) v.multiplyScalar(1 - .2 * pr);
        P.push(v.x, v.y, v.z); NO.push(v1.x, v1.y, v1.z); AA.push(p, t, s, cote); AP.push(pr, t - tc); U.push(.5 + p / (2 * PI), .5 + t / PI);
      }
      for (let r = 0; r < rangs - 1; r++) for (let c = 0; c < nc; c++) { const a = base + r * (nc + 1) + c, b = a + nc + 1; cote > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } base = P.length / 3;
    }
    const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new T3.Float32BufferAttribute(NO, 3)); q.setAttribute('aA', new T3.Float32BufferAttribute(AA, 4)); q.setAttribute('aP', new T3.Float32BufferAttribute(AP, 2)); q.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); q.setIndex(I); return q;
  }
  function peau(g, u) {
    const m = new T3.MeshStandardMaterial({ roughness: .5, metalness: 0 }), tc = A.texture('galet-' + (g.i + 1) + '-c', { attente: ['#4a4e54', '#d9c6a0', '#9c4430', '#7da07c', '#8c8a86'][g.i] }), tn = A.texture('galet-' + (g.i + 1) + '-n', { donnees: true, attente: '#808080' });
    Object.assign(u, { uC: { value: tc }, uN: { value: tn }, uCas: { value: new T3.Color(...[[.42, .43, .46], [.86, .74, .54], [.62, .27, .18], [.55, .68, .50], [.60, .57, .54]][g.i]) } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_FORME).replace('#include <beginnormal_vertex>', `float th=ouvre(aA);vec3 p0=forme(aA.x,th),d1=forme(aA.x+.012,th)-p0,d2=forme(aA.x,th+.012)-p0;vec3 objectNormal=normalize(cross(d1,d2));if(aP.x>.001)objectNormal=normalize(-aA.w*d2+objectNormal*.004);`).replace('#include <begin_vertex>', 'vec3 transformed=p0*(1.-.21*aP.x*(1.+.25*sin(aA.x*37.)));vA=vec4(aA.x,aP.y,aP.x,aA.y);vP=p0;vY=p0.y/uE.y;').replace('#include <project_vertex>', '#include <project_vertex>\nvPv=mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vA;varying vec3 vP;varying float vY;varying vec3 vPv;uniform sampler2D uC,uN;uniform vec3 uCas,uGeo;uniform vec4 uM;uniform float uFeu,uAo,uVie;vec3 mD;float mR;
vec3 perturbe(vec3 N,vec2 uv,vec2 nm){vec3 q0=dFdx(vPv),q1=dFdy(vPv);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 a=cross(q1,N),b=cross(N,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));float k=d<=1e-20?0.:inversesqrt(d);return (T*nm.x+B*nm.y)*k;}
float tr(float x){return abs(fract(x)-.5)*2.-.5;}`)
        .replace('#include <map_fragment>', `vec2 uv=vec2(.5+vA.x*.15915494,.5+vA.w*.31830989);vec3 te=texture2D(uC,uv).rgb,nn=texture2D(uN,uv).xyz;mR=nn.z;float ap=abs(vA.x),d=vA.y,ad=abs(d);
float bouche=smoothstep(uM.y+.10,uM.y-.04,ap)*(1.-vA.z);float fil=smoothstep(.026,.006,ad)*bouche;float ch=smoothstep(.085,.02,ad+.02*tr(vA.x*9.)+.02*tr(vA.x*23.+d*9.))*bouche;
te=mix(te,te*1.22+uCas*.10,ch*.6);te*=1.-.88*fil*(1.-min(uM.z*6.,.75));
{float L=.05+uM.z*.75;vec2 q=vec2(ap-uM.y+.03,d);for(int i=0;i<3;i++){float an=float(i)*.62-.72+.2*sin(uM.x*40.+float(i)*2.+sign(vA.x));vec2 e=vec2(cos(an),sin(an));float l=dot(q,e),c=dot(q,vec2(-e.y,e.x))+.022*tr(l*9.+float(i)*.3)+.012*tr(l*23.);float w=.0085*smoothstep(L*(1.-.25*float(i)),0.,l)*step(0.,l);te*=1.-.80*smoothstep(w,w*.35,abs(c))*step(.0005,w);}}
if(vA.z>.001){vec3 k=uCas*(.55+.75*te.g)*mix(1.,.16,vA.z)*(.8+.5*tr(vA.x*31.+vA.z*7.));te=mix(te,k,smoothstep(0.,.12,vA.z));mR=.75;}
diffuseColor.rgb=te;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mR*.86,.16,1.);').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+perturbe(normal,uv,(nn.xy*2.-1.)*vec2(-1.,-1.))*(vA.z>.001?.9:.62));')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uGeo*uFeu*(vA.z*.55+.10*smoothstep(.10,.0,ad)*bouche*step(.02,uM.z));')
        .replace('#include <aomap_fragment>', 'float ao=mix(1.,smoothstep(-1.06,-.45,vY),uAo);reflectedLight.indirectDiffuse*=.35+.65*ao;reflectedLight.indirectSpecular*=ao*(1.-.8*vA.z);reflectedLight.directDiffuse*=1.-.55*vA.z;');
    };
    m.customProgramCacheKey = () => 'galet'; return m;
  }
  /* le dedans : une géode. Des cristaux partout au fond, jamais au bord (ce ne sont pas des dents) */
  function geode(g, n) {
    const al = hasard(77 + g.i * 13), L = [], c = new T3.Vector3(0, Math.sin(g.m[0]) * g.e[1] * .6 - .05 * g.e[1], g.e[2] * .24), r = [g.e[0] * .64, g.e[1] * .50, g.e[2] * .60], C = [], but = new T3.Vector3(0, c.y, g.e[2] * 1.5), v = new T3.Vector3(), d = new T3.Vector3(), q = new T3.Quaternion(), m = new T3.Matrix4(), hautY = new T3.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const z = -1 + 1.18 * ((i + .5) / n), a = i * 2.39996 + al() * .4, s = Math.sqrt(Math.max(0, 1 - z * z)); v.set(Math.cos(a) * s * r[0] + c.x, Math.sin(a) * s * r[1] + c.y, z * r[2] + c.z); d.copy(but).sub(v).normalize(); d.x += (al() - .5) * .8; d.y += (al() - .5) * .8; d.z += (al() - .5) * .4; d.normalize(); q.setFromUnitVectors(hautY, d);
      const bord = lis(.12, -.5, z), l = (.07 + .20 * al() * al() * (.4 + .6 * bord)) * (.4 + .6 * bord) + .03, w = .030 + .038 * al() * (.4 + .6 * bord), k = new T3.CylinderGeometry(w, w * .92, l, 6, 1, true); k.translate(0, l / 2, 0); const p = new T3.ConeGeometry(w, w * (1.2 + al()), 6, 1, true); p.translate(0, l + p.parameters.height / 2, 0); m.compose(v, q, new T3.Vector3(1, 1, 1));
      for (const x of [k, p]) { const y = x.toNonIndexed(); y.computeVertexNormals(); y.applyMatrix4(m); const nb = y.attributes.position.count, py = x.attributes.position; void py; const f = .55 + .45 * al(); for (let j = 0; j < nb; j++) { const h = x === p ? 1 : (j % 3 ? .7 : .3); const t = born(h * f + (al() - .5) * .1, 0, 1); C.push(mel(g.geode[0][0], g.geode[1][0], t), mel(g.geode[0][1], g.geode[1][1], t), mel(g.geode[0][2], g.geode[1][2], t)); } L.push(y); } }
    const o = A.formes.fusion(L); o.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); return { cristaux: o, c, r };
  }

  const TAILLES = [], tailler = (i) => TAILLES[i] || (TAILLES[i] = { coque: coque(G[i], 84, 19), geode: geode(G[i], 100) });

  /* ================================================================ la partition : de travers, mais juste */
  const SYL = [
    [['m', 'ou'], ['b', 'ô'], ['', 'ô'], ['w', 'o'], ['m', 'a']],
    [['n', 'è'], ['n', 'a'], ['y', 'é'], ['t', 'è'], ['k', 'i'], ['g', 'è']],
    [['h', 'a'], ['v', 'eu'], ['l', 'è'], ['r', 'a'], ['h', 'eu']],
    [['l', 'a'], ['t', 'i'], ['p', 'i'], ['y', 'ou'], ['l', 'u'], ['b', 'i']],
    [['p', 'o'], ['b', 'eu'], ['g', 'ô'], ['p', 'ou'], ['m', 'm']],
  ];
  const FORMES = ['relais', 'canon', 'choral', 'solovole', 'dort', 'hoquet', 'raye', 'surenchere', 'envers', 'souvenir', 'murmure', 'fugue'];
  /** notes : [[début, durée, degré|null, force]…] → liste datée d'événements de chant et de gestes. o : { graine, forme, libres (galets de face), duos, voy, gam (LU.gamme), avant (phrase précédente), cairn } */
  function arranger(notes, o) {
    const al = hasard(o.graine), S = [], gam = o.gam, un = (L) => L[(al() * L.length) | 0], ici = (g) => o.libres.includes(g);
    const f0 = gam.degre(0); let OCT = 5; for (let n = 1; n < 14; n++) if (gam.degre(n) > f0 * 1.99) { OCT = n; break; }
    let der = notes[notes.length - 1], fin = der[0] + der[1];
    // hauteur inconnue : on garde le rythme, et une petite mélodie qui se tient
    let n0 = 0; { let c = un([0, 2, 4]); const inconnus = notes.some((n) => n[2] == null); notes = notes.map((n, i) => { if (n[2] != null) return { t: n[0], d: n[1], n: n[2], a: n[3] }; if (inconnus) { c += un([-1, 1, 1, 2, -2, 0]); c = born(c, -2, OCT + 2); if (i === notes.length - 1) c = un([0, 0, OCT]); } return { t: n[0], d: n[1], n: c, a: n[3] }; }); }
    n0 = notes.reduce((s, n) => s + n.n, 0) / notes.length; const nb = notes.length, pas = nb > 1 ? born((notes[nb - 1].t - notes[0].t) / (nb - 1), .16, .8) : .5, stable = (n) => { const m = ((n % OCT) + OCT) % OCT; return n - m + (m > OCT / 2 ? OCT : 0); };
    const HZ = (n) => gam.degre(n);
    const loge = (g, n) => { const q = G[g]; let k = 0; while (HZ(n + k * OCT) < q.lo && k < 6) k++; while (HZ(n + k * OCT) > q.hi && k > -6) k--; return n + k * OCT; };
    const octave = (g) => { let k = 0, m = 99; for (let i = -4; i <= 4; i++) { const e = Math.abs(Math.log2(HZ(Math.round(n0) + i * OCT) / G[g].c)); if (e < m) { m = e; k = i; } } return k * OCT; };
    const mots = SYL.map((L) => { const a = un(L), b = un(L), c = un(L); return al() < .5 ? [a, b] : [a, a, b, c]; });
    const act = (t, g, a, v) => S.push({ t, g, act: a, v });
    const note = (g, t, d, n, a, sy) => { if (!ici(g)) { return; } const m = sy || [un(SYL[g])[0], null]; S.push({ t: Math.max(0, t), g, d: Math.max(.09, d), n: loge(g, n), a: born(a, .1, 1), c: m[0], v: m[1] || un(SYL[g])[1] }); };
    /** g chante L à partir de t ; p : { vit, dec (degrés), a, mot, lie, fin } */
    const chante = (g, L, t, p) => { p = p || {}; if (!L.length) return t; const v = p.vit || 1, z = L[0].t, oc = p.oct == null ? octave(g) : p.oct, mot = p.mot || mots[g]; act(t - .42, g, 'respire', .36); let f = t; L.forEach((q, i) => { const tt = t + (q.t - z) * v + (p.flou ? (al() - .5) * p.flou : 0), dd = Math.max(.1, q.d * v * (p.court || .94)); note(g, tt, dd, q.n + oc + (p.dec || 0), (q.a * .6 + .3) * (p.a || 1), mot[i % mot.length]); f = tt + dd; }); return f; };
    const accord = (t, d, a, qui) => { const L = (qui || [DOYEN, BOUGON, NASI, CHEV, PETITE]).filter(ici), b = stable(notes[nb - 1].n), int = [0, 0, 2, OCT === 5 ? 3 : 4, OCT]; L.forEach((g, i) => { act(t - .4, g, 'respire', .34); note(g, t + i * .018, d * (1 - .04 * i), b + [0, int[3], 0, int[2], OCT][g] - OCT * 0, a, g === BOUGON ? ['m', 'ô'] : g === DOYEN ? ['', 'ô'] : ['', un(['a', 'o', 'a'])]); }); return t + d; };
    const L = [DOYEN, NASI, CHEV, PETITE, BOUGON].filter(ici), melange = () => { const q = L.slice(); for (let i = q.length - 1; i > 0; i--) { const j = (al() * (i + 1)) | 0; [q[i], q[j]] = [q[j], q[i]]; } return q; };
    const tete = notes.slice(0, Math.max(1, Math.ceil(nb * .45))), queue = notes.slice(-Math.min(3, nb)); let f = o.forme, t = 0; fin = notes[nb - 1].t + notes[nb - 1].d - notes[0].t;
    if (!L.length) return { S, fin: .5 };
    if (L.length === 1) f = al() < .5 ? 'seul' : 'raye'; else if (L.length === 2 && !['solovole', 'surenchere', 'canon'].includes(f)) f = 'canon';
    if (o.cairn && o.cairn.filter(ici).length > 2) f = 'cairn';
    const chef = (pref) => { for (const g of pref) if (ici(g)) return g; return L[0]; };
    const basse = (t0, d, a) => { for (const g of [DOYEN, BOUGON]) if (ici(g)) { act(t0 - .5, g, 'respire', .44); note(g, t0, d, stable(notes[0].n), a || .5, g === DOYEN ? ['m', 'ô'] : ['m', 'm']); return; } };
    switch (f) {
      case 'seul': t = chante(L[0], notes, 0, { flou: .04 }); act(t + .5, L[0], 'salue'); note(L[0], t + .35, .5, stable(notes[nb - 1].n), .5); t += 1; break;
      case 'relais': { const q = melange(), n = Math.min(q.length, nb, 4); let i = 0; const dep = notes[0].t; for (let k = 0; k < n; k++) { const j = Math.round((k + 1) * nb / n), M = notes.slice(i, j); if (!M.length) continue; for (const h of L) act(M[0].t - dep - .1, h, 'regarde', q[k]); chante(q[k], M, M[0].t - dep, { a: 1.05 }); i = j; } t = accord(fin + pas * .6, 1.5, .55); break; }
      case 'canon': { const q = melange().filter((g) => g !== DOYEN || L.length < 3), dec = born(notes[Math.min(nb - 1, Math.max(1, Math.round(nb / 3)))].t - notes[0].t, .3, 2.2); basse(0, Math.min(6, fin + dec), .42); q.slice(0, 4).forEach((g, k) => { t = Math.max(t, chante(g, notes, k * dec, { a: 1 - k * .06, flou: g === CHEV ? .07 : .02 })); }); t = accord(t + pas * .5, 1.6, .5); break; }
      case 'choral': { basse; const v = 1.15; for (const g of L) { const dec = g === PETITE ? 0 : g === CHEV ? -2 : g === NASI ? 0 : g === BOUGON ? -4 + (OCT > 5 ? 0 : 1) : 0; if (g === DOYEN) { let k = 0; while (k < nb) { const q = notes[k], s = notes[Math.min(nb - 1, k + 1)]; note(g, (q.t - notes[0].t) * v, (s.t + s.d - q.t) * v * .96, stable(q.n - 1), .7, k ? ['', 'ô'] : ['m', 'ô']); k += 2; } } else chante(g, notes, .03 * L.indexOf(g), { vit: v, dec, a: g === PETITE ? 1 : .72, flou: .03, court: 1, mot: g === PETITE ? [['l', 'a']] : g === NASI ? [['n', 'o']] : [['', 'a']] }); } t = fin * v; t = accord(t + .12, 1.9, .62); if (al() < .5 && ici(CHEV)) { note(CHEV, t + .25, .55, stable(notes[nb - 1].n) + 1, .3, ['h', 'a']); note(CHEV, t + .85, .5, stable(notes[nb - 1].n), .3, ['h', 'a']); for (const g of L) act(t + .4, g, 'regarde', CHEV); t += 1.4; } break; }
      case 'solovole': { const a = chef(al() < .5 ? [NASI, CHEV, DOYEN] : [CHEV, NASI, BOUGON]), b = chef([PETITE, NASI, CHEV].filter((g) => g !== a)), k = Math.max(1, Math.round(nb * .5)), tk = notes[k] ? notes[k].t - notes[0].t : fin; for (const g of L) act(0, g, 'regarde', a); chante(a, notes.slice(0, k), 0, { a: 1.05 }); act(tk - .05, a, 'sursaute'); note(a, tk, .13, notes[Math.min(nb - 1, k)].n + octave(a), .7, ['h', 'è']);
        act(tk - .1, b, 'bondit'); for (const g of L) act(tk + .15, g, 'regarde', b); let e = chante(b, notes.slice(k).length ? notes.slice(k) : queue, tk, { a: 1.35 }); const m = notes[nb - 1].n + octave(b); for (let i = 0; i < 6; i++) note(b, e + i * .085, .09, m + (i % 2) + (i > 3 ? 1 : 0), .7, [i % 3 ? '' : 'l', 'a']); note(b, e + .52, .9, stable(m) + OCT, .85, ['y', 'i']); act(e + 1.3, b, 'salue'); act(tk + .5, a, 'boude', 5); for (const g of L) if (g !== a && g !== b) note(g, e + .55, .8, stable(notes[nb - 1].n) + (g === CHEV ? 2 : 0), .3, ['m', 'm']); note(a, e + 2.0, .55, notes[nb - 1].n + octave(a), .32, ['m', 'm']); for (const g of L) if (g !== a) act(e + 2.05, g, 'regarde', a); t = e + 2.8; break; }
      case 'dort': { const d = chef([DOYEN, BOUGON]), reste = L.filter((g) => g !== d), g1 = reste[(al() * reste.length) | 0], g2 = reste.find((g) => g !== g1); let e = 0; for (let i = 0; i < Math.min(3, nb); i++) { note(d, e, .62, notes[i].n + octave(d), .7 - .2 * i, ['m', 'ô']); e += .68; } act(e - .4, d, 'dort', 1); let q = chante(g1, notes, .35, { a: .95 }); if (g2 != null) q = Math.max(q, chante(g2, notes, .35 + fin + .25, { dec: 2, a: .8 })); for (let i = 0; e + i * 1.5 < q; i++) { act(e + .3 + i * 1.5, d, 'respire', .7); note(d, e + 1.0 + i * 1.5, .4, stable(notes[0].n), .16, ['', 'm']); } for (const g of reste) act(q + .25, g, 'regarde', d); act(q + 1.0, reste[reste.length - 1], 'pousse', d); act(q + 1.12, d, 'reveil'); note(d, q + 1.28, 2.0, stable(notes[nb - 1].n), .95, ['b', 'ô']); for (const g of reste) act(q + 1.45, g, 'sursaute'); t = q + 3.4; break; }
      case 'hoquet': { const q = melange(), rate = al() < .7 ? (2 + ((al() * Math.max(1, nb - 2)) | 0)) : -1; let e = 0, dec = 0; notes.forEach((m, i) => { const g = q[i % q.length]; let tt = m.t - notes[0].t + dec; if (i === rate && nb > 3) { for (const h of L) act(tt + .12, h, 'regarde', g); act(tt + .55, g, 'sursaute'); dec += .85; tt += .85; note(g, tt, .22, m.n + octave(g), .55, ['p', 'o']); act(tt + .4, g, 'boude', 1.6); } else { act(tt - .06, g, 'bondit', .4); note(g, tt, Math.max(.16, m.d * .85), m.n + octave(g), .55 + .4 * m.a, [un(['p', 't', 'b', 'd', 'l']), un(['o', 'a', 'i', 'ou'])]); } e = tt + m.d; }); t = accord(e + pas * .7, .35, .8); t = accord(t + .28, 1.2, .5); break; }
      case 'raye': { const a = chef([NASI, PETITE, CHEV]), b = chef([BOUGON, DOYEN].filter((g) => g !== a)); let e = chante(a, notes, 0, { a: 1 }); const M = queue.slice(-2), du = M[M.length - 1].t + M[M.length - 1].d - M[0].t + .06; for (let i = 0; i < 3; i++) { chante(a, M, e + .04, { a: 1 - i * .05, court: .8 }); e += du; if (i === 1) for (const g of L) act(e, g, 'regarde', a); } if (a !== b) { act(e - .05, b, 'pousse', a); act(e + .03, a, 'sursaute'); note(a, e + .06, .1, notes[nb - 1].n + octave(a) + OCT, .7, ['k', 'i']); note(a, e + .75, .8, stable(notes[nb - 1].n) + octave(a), .5, ['n', 'a']); note(b, e + 1.0, .5, stable(notes[nb - 1].n), .6, ['p', 'o']); act(e + .9, b, 'salue'); } t = e + 1.8; break; }
      case 'surenchere': { const a = chef([PETITE, CHEV]), b = chef([NASI, BOUGON, DOYEN].filter((g) => g !== a)), M = queue, du = M[M.length - 1].t + M[M.length - 1].d - M[0].t + .10; let e = chante(b, fin > 2.6 ? tete : notes, 0, {}); for (let i = 0; i < 5; i++) { const g = i % 2 ? b : a; act(e, g, 'bondit', .3 + i * .16); act(e, g === a ? b : a, 'regarde', g); chante(g, M, e + .05, { dec: Math.ceil(i / 2), a: .75 + i * .13, vit: 1 - i * .06, court: .85 }); e += du * (1 - i * .06) + .03; } note(a, e, .9, stable(notes[nb - 1].n) + octave(a) + OCT + 2, 1, ['y', 'i']); for (const g of L) act(e + .1, g, 'sursaute'); const r = chef([CHEV, DOYEN, BOUGON].filter((g) => g !== a)); for (let i = 0; i < 6; i++) note(r, e + 1.05 + i * .15, .11, stable(notes[nb - 1].n) + octave(r) + 3 - (i >> 1), .5 - i * .04, ['h', i % 2 ? 'è' : 'a']); act(e + 1.6, a, 'boude', 2); t = accord(e + 2.3, 1.2, .4, L.filter((g) => g !== a)); break; }
      case 'envers': { const a = chef([CHEV, BOUGON, DOYEN]), b = chef([NASI, PETITE].filter((g) => g !== a)), z = notes[nb - 1].t + notes[nb - 1].d, R = notes.slice().reverse().map((m) => ({ t: z - m.t - m.d, d: m.d, n: m.n, a: m.a })); let e = chante(a, R, 0, { a: .9, flou: .05 }); act(e, a, 'salue'); for (const g of L) act(e + .2, g, 'regarde', a); note(b, e + .5, .16, notes[0].n + octave(b), .5, ['h', 'm']); act(e + .3, b, 'regarde', a); e = chante(b, notes, e + 1.0, { a: 1.2, court: .8 }); act(e - .4, a, 'penche', -.2); basse(e + .25, fin * 1.05 + .5, .4); chante(a, notes, e + .3, { a: .85, flou: .04 }); t = chante(b, notes, e + .3, { dec: 2, a: .8 }); if (ici(PETITE) && b !== PETITE) chante(PETITE, notes, e + .3, { a: .7 }); t = accord(t + .1, 1.4, .5); break; }
      case 'souvenir': { const V = o.avant && o.avant.length ? o.avant.map((n) => ({ t: n[0], d: n[1], n: n[2] == null ? un([0, 2, 4]) : n[2], a: n[3] })) : notes.map((m) => ({ t: m.t, d: m.d, n: m.n - 2, a: m.a })), vz = V[V.length - 1].t + V[V.length - 1].d - V[0].t, a = chef([BOUGON, DOYEN]), v = born(fin / Math.max(.3, vz), .5, 2); let e = chante(a, V, 0, { vit: v, a: .9 }); for (const g of L) act(.5, g, 'regarde', a); const R = L.filter((g) => g !== a); R.slice(0, 2).forEach((g, i) => chante(g, notes, .05 + e * .0 + fin * .5 * i, { a: .9, dec: 0 })); e = Math.max(e, fin * 1.5); chante(a, V, e + .2, { vit: v, a: .7 }); R.forEach((g, i) => { t = Math.max(t, chante(g, notes, e + .2 + i * .02, { a: .75, dec: [0, 2, 0][i % 3] })); }); t = accord(t + .15, 1.7, .6); break; }
      case 'murmure': { basse(0, fin * 1.1, .3); const q = melange().filter((g) => g !== DOYEN); q.slice(0, 3).forEach((g, i) => chante(g, notes, i * .05, { a: .34, dec: [0, 2, 0][i], court: 1, flou: .03, mot: [['m', 'm'], ['', 'ou']] })); t = fin + .5; for (const g of L) act(t - .2, g, 'penche', .10); t = accord(t + .5, .8, .78); for (const g of L) act(t - .8, g, 'bondit', .8); break; }
      case 'fugue': { const q = [chef([NASI, CHEV]), chef([PETITE, CHEV]), chef([CHEV, BOUGON]), chef([DOYEN, BOUGON])].filter((g, i, a) => a.indexOf(g) === i); let e = 0; q.forEach((g, k) => { chante(g, k % 2 ? notes.map((m) => Object.assign({}, m, { n: m.n + (OCT > 5 ? 4 : 3) })) : notes, e, { a: 1.05, flou: .015 }); for (const h of L) act(e, h, 'regarde', g); if (k + 1 < q.length) for (let j = 0; j < k + 1; j++) chante(q[j], queue, e + fin * .55, { dec: -1 - j, vit: 1.1, a: .45, mot: [['', 'o']] }); e += Math.max(.7, fin * .85); }); t = accord(e + fin * .25 + .1, 2, .6); break; }
      case 'cairn': { const C = o.cairn.filter(ici), b = stable(notes[0].n), f1 = HZ(loge(C[0], b)); act(-.0, C[0], 'respire', .6); C.forEach((g, i) => { if (i === C.length - 1) return; const h = [1, 2, 3, 4, 5][i]; let fr = f1 * h; while (fr > G[g].hi * 1.05) fr /= 2; while (fr < G[g].lo) fr *= 2; S.push({ t: .12 + i * .16, g, d: fin + 2.6 - i * .1, f: fr, a: .5 - .05 * i, c: 'm', v: i % 2 ? 'o' : 'ou', onde: 1 }); }); const h = C[C.length - 1]; chante(h, notes, .7 + C.length * .1, { a: 1.1, court: 1.05, mot: [['', 'a'], ['', 'o'], ['', 'è']] }); note(h, fin + 1.3 + C.length * .1, 1.5, stable(notes[nb - 1].n) + octave(h), .8, ['', 'i']); for (const g of L) if (!C.includes(g)) { act(.6, g, 'regarde', C[0]); note(g, fin + 3.3, .3, stable(notes[nb - 1].n), .4, ['p', 'a']); } t = fin + 3.2; break; }
      default: t = chante(L[0], notes, 0);
    }
    // les duos doublent leur voisin à la tierce, joue contre joue
    for (const [a, b] of o.duos || []) if (ici(a) && ici(b)) for (const s of S.slice()) if (s.g === a && s.n != null && !S.some((q) => q.g === b && q.n != null && Math.abs(q.t - s.t) < .2)) S.push(Object.assign({}, s, { g: b, n: loge(b, s.n + 2), a: s.a * .8, t: s.t + .012 }));
    // la fausse fin : le bougon a toujours le dernier mot (ou presque)
    if (o.coda && ici(BOUGON) && f !== 'cairn' && L.length > 1) { note(BOUGON, t + .75, .20, stable(notes[nb - 1].n), .8, ['p', 'o']); for (const g of L) if (g !== BOUGON) act(t + .95, g, 'regarde', BOUGON); act(t + 1.0, BOUGON, 'penche', .06); t += 1.4; if (o.coda > 1 && ici(PETITE)) { note(PETITE, t + .15, .16, stable(notes[nb - 1].n) + OCT, .5, ['p', 'i']); act(t + .1, PETITE, 'bondit', .5); t += .5; } }
    // chacun a sa façon de tenir : le chevrotant traîne, la petite se presse
    for (const s of S) if (s.d) { if (s.g === CHEV) s.t += .035; else if (s.g === PETITE) s.t = Math.max(0, s.t - .02); if (o.voy && o.voy[s.g] != null) s.v = o.voy[s.g]; if (s.f == null) s.f = HZ(s.n); }
    S.sort((a, b) => a.t - b.t); return { S, fin: t };
  }

  /* ================================================================ l'instrument */
  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, F = A.formes, ombrer = (m) => { m.castShadow = m.receiveShadow = true; return m; };
    const lum = A.lumieres(ctx, 'foret', { ombre: 5.4, cible: [0, 1.4, 0] }); sc.environmentIntensity = 1.05; lum.cle.intensity = 2.7; lum.cle.color.set(0xfff0d2); const decor = A.decor(ctx, 'riviere', { zoom: 1.05, y: .47, flou: .6, lumiere: .92, ombre: .22 });
    const O = new T3.Group(); sc.add(O);
    /* ---- la planche, ses incrustations, ses clous */
    const noyer = A.matieres.noyer({ fil: 'x', ech: .42, teinte: 0xbf9a80, rugosite: .56 }), laiton = A.matieres.laiton({ patine: .18 }), LP = 8.7;
    O.add(ombrer(new T3.Mesh(F.pose(F.pave(LP, .46, 2.1, .05), [0, HP - .23, -.05]), noyer)), ombrer(new T3.Mesh(F.fusion([-1, 1].map((s) => F.pose(F.extrusion([[-.62, .22], [.62, .22], [.52, .04], [.40, 0], [-.40, 0], [-.52, .04]], { ep: 1.9, biseau: .03 }), [s * 3.35, 0, -.05]))), noyer)));
    { const L = []; for (const s of [-1, 1]) for (const y of [.13, .33]) L.push(F.pose(F.pave(.52, .085, .05, .012), [s * (LP / 2 - .27), HP - y, 1.0]), F.pose(F.pave(.05, .085, .42, .012), [s * (LP / 2 - .005), HP - y, .82])); O.add(ombrer(new T3.Mesh(F.fusion(L), laiton))); }
    const clous = new T3.InstancedMesh(F.pose(F.piece('clou', .135), [0, 0, 0], [PI / 2, 0, 0]), laiton, CLOUS), feuC = Array.from({ length: CLOUS }, () => 0), mt = new T3.Matrix4(); clous.castShadow = true; O.add(clous); const rosaces = new T3.Mesh(F.fusion(feuC.map((_, k) => F.pose(new T3.TorusGeometry(.175, .016, 8, 30), [xClou(k), HP - .23, 1.003]))), laiton); O.add(rosaces);
    const luC = feuC.map((_, k) => { const l = A.lueur(0xffc870, .9, 0); l.position.set(xClou(k), HP - .23, 1.16); O.add(l); return l; });
    const sol = A.solOmbre(16, 9, .55); sc.add(sol); const om = A.ombreContact(5.0, 1.9, .85); sc.add(om);
    /* ---- les galets */
    const P = G.map((g, i) => {
      const u = { uE: { value: new T3.Vector3(...g.e) }, uB: { value: new T3.Vector4(...g.b) }, uM: { value: new T3.Vector4(g.m[0], g.m[1] * .8, 0, 0) }, uK: { value: new T3.Vector3(.7, .40, 0) }, uFeu: { value: 0 }, uGeo: { value: new T3.Color(...g.geode[1]) }, uAo: { value: 1 }, uVie: { value: 0 } };
      const gr = new T3.Group(), pret = tailler(i), corps = ombrer(new T3.Mesh(pret.coque, peau(g, u))); gr.add(corps); const ge = pret.geode;
      const mc = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .13, metalness: .05, envMapIntensity: .8 }); mc.onBeforeCompile = (s) => { s.uniforms.uFeu = u.uFeu; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ=position.z/' + g.e[2].toFixed(3) + ';'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFeu;varying float vZ;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat vD=smoothstep(-.75,.35,vZ);diffuseColor.rgb*=diffuseColor.rgb*(.25+.95*vD);').replace('#include <emissivemap_fragment>', 'float fr=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));totalEmissiveRadiance+=vColor.rgb*vColor.rgb*(.02+uFeu*.62)*(.12+1.1*fr*fr)*vD;'); }; mc.customProgramCacheKey = () => 'cristal' + i;
      const cr = new T3.Mesh(ge.cristaux, mc); gr.add(cr); const mb = new T3.MeshStandardMaterial({ color: new T3.Color(...g.geode[0]).multiplyScalar(.32), roughness: .7, side: T3.BackSide, envMapIntensity: .35 }), bol = new T3.Mesh(new T3.SphereGeometry(1, 28, 18), mb); bol.scale.set(ge.r[0] * 1.06, ge.r[1] * 1.08, ge.r[2] * 1.05); bol.position.copy(ge.c); gr.add(bol); const nuit = new T3.Mesh(new T3.SphereGeometry(1, 24, 16), new T3.MeshBasicMaterial({ color: 0x080506, side: T3.BackSide })); nuit.scale.set(g.e[0] * .84, g.e[1] * .86, g.e[2] * .84); gr.add(nuit);
      const lu = A.lueur(new T3.Color(...g.geode[1]), 1.5, 0); lu.position.set(0, Math.sin(g.m[0]) * g.e[1], g.e[2] * 1.12); gr.add(lu); sc.add(gr); const ombre = A.ombreContact(g.e[0] * .95, g.e[2] * .9, .9); ombre.position.y = HP + .004; ombre.renderOrder = 2; sc.add(ombre);
      if (i === PETITE) { const v = new T3.MeshStandardMaterial({ color: 0x5f8f3a, roughness: .55, side: T3.DoubleSide }), fe = (l, w) => { const q = new T3.PlaneGeometry(w, l, 4, 6), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const y = born(p.getY(k) / l + .5, 0, 1), x = p.getX(k) * Math.max(0, Math.sin(PI * Math.pow(y, .8))) ** .8; p.setXYZ(k, x, y * l, -y * y * l * .5 + Math.abs(x) * .35); } q.computeVertexNormals(); return q; }; const y = g.e[1] * .985, t = new T3.Group(); t.position.set(.03, y, 0); t.add(ombrer(new T3.Mesh(F.fusion([F.tube([[0, -.03, 0], [.01, .12, 0], [.05, .24, .02]], .014, { seg: 10, tour: 6 }), F.pose(fe(.27, .15), [.04, .19, .01], [.15, .7, -.75]), F.pose(fe(.24, .13), [.03, .17, .01], [.1, -.8, .85]), F.pose(fe(.17, .09), [.05, .23, .02], [-.1, .1, -.1])]), v))); gr.add(t); u.brin = t; }
      return { g, i, u, gr, lu, ombre, x: X0[i], y: 0, vx: 0, vy: 0, bx: 0, sur: -1, pris: null, rz: 0, vrz: 0, rx: 0, vrx: 0, lac: 0, vl: 0, lacC: 0, dos: 0, tours: 0, saut: 0, vs: 0, ouv: 0, larg: g.m[1] * .8, rond: 0, feu: 0, pince: 0, pinceC: 0, resp: 0, sommeil: 1, boude: 0, penche: 0, regard: 0, tReg: 0, dort: 0, voix: {}, tenus: new Map(), voyC: 0, fatigue: 0, etire: 1, chante: 0, toc: 0 };
    });
    /* ---- poussière de pierre, haleine, trait de craie lumineux */
    const NP = 80, pou = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 0), new T3.MeshStandardMaterial({ roughness: .9 }), NP), PO = Array.from({ length: NP }, () => ({ v: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: 0, a: 0 })); pou.frustumCulled = false; pou.instanceMatrix.setUsage(T3.DynamicDrawUsage); sc.add(pou); let np = 0; for (let i = 0; i < NP; i++) pou.setColorAt(i, new T3.Color(1, 1, 1));
    const COUL = [[.42, .43, .46], [.80, .70, .52], [.62, .30, .22], [.52, .66, .48], [.55, .53, .51]];
    const grain = (g, x, y, z, vx, vy, vz, r) => { const k = np++ % NP, q = PO[k]; q.v = 1; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.r = r; pou.setColorAt(k, tmpC.setRGB(...COUL[g])); pou.instanceColor.needsUpdate = true; }, tmpC = new T3.Color();
    const NT = 220, gT = new T3.BufferGeometry(), tP = new Float32Array(NT * 3), tA = new Float32Array(NT * 2), TR = []; gT.setAttribute('position', new T3.BufferAttribute(tP, 3).setUsage(T3.DynamicDrawUsage)); gT.setAttribute('aA', new T3.BufferAttribute(tA, 2).setUsage(T3.DynamicDrawUsage));
    const trait = new T3.Points(gT, new T3.ShaderMaterial({ uniforms: { uP: { value: 60 } }, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, vertexShader: 'attribute vec2 aA;varying float vA;uniform float uP;void main(){vA=aA.x;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(64.,uP*(.55+.9*aA.y)/max(-q.z,.5));gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(pow(max(0.,1.-r),2.2)+.9*smoothstep(.34,.18,r))*vA;gl_FragColor=vec4(vec3(1.,.80,.46)*a,a);\n#include <colorspace_fragment>\n}' })); trait.frustumCulled = false; trait.renderOrder = 50; sc.add(trait);
    const brume = A.poussiere(46, [-6, .6, -3, 6, 5, 2.5], 0xffd9a0, 46); sc.add(brume.points);

    /* ================================================================ état et son */
    const S = { t: 0, eveil: 0, file: [], finRep: {}, hist: [], avant: null, compte: 0, voy: [null, null, null, null, null], duos: [], demo: null, calme: false, ecoute: 0, capt: null, joue: false, prochain: 9, repond: false, vue: { px: 120 }, haut: 0, hautC: 0, entendu: 0, touche: 0, alea: hasard(Date.now() & 0xffffff) };
    const son = () => LU.son || ctx.son, gam = () => LU.gamme || ctx.gamme, muet = () => !(son() && son().maintenant && son().maintenant() > 0);
    const horloge = () => { const t = muet() ? 0 : son().maintenant(); return t > 0 ? t : performance.now() / 1000; };
    const essaie = (f) => { try { return f(); } catch (e) { return null; } };
    function voixDe(p, ch) { let v = p.voix[ch]; if (!v && son()) v = p.voix[ch] = essaie(() => son().voix('formants', { voix: 'galet' + (p.i + 1), f: p.g.c, pan: born(p.x / 5, -.8, .8), piece: .38, gain: p.g.gain })); return v; }
    const vToc = P.map(() => null); const tocDe = (i) => vToc[i] || (vToc[i] = son() && essaie(() => son().voix('galet', { f: G[i].toc, piece: .3, pan: born(X0[i] / 5, -.8, .8) })));
    let vBois = null, vCraie = {}; const bois = () => vBois || (vBois = son() && essaie(() => son().voix('lame', { matiere: 'bois', f: 294, piece: .25, gain: .8 }))), craie = (ch) => vCraie[ch] || (vCraie[ch] = son() && essaie(() => son().voix('formants', { voix: 'choral', f: 294, voyelle: 'm', piece: .5, gain: .55 })));
    const libres = () => P.filter((p) => !p.tours).map((p) => p.i);
    const pile = (i) => { const L = [i]; let k = i; for (let n = 0; n < N; n++) { const h = P.findIndex((p) => p.sur === k); if (h < 0) break; L.push(h); k = h; } return L; }, socle = (i) => { for (let n = 0; n < N && P[i].sur >= 0; n++) i = P[i].sur; return i; };
    const cairn = () => { let m = []; for (const p of P) if (p.sur < 0) { const L = pile(p.i); if (L.length > m.length) m = L; } return m; };
    const occupeJusque = () => Math.max(0, ...Object.values(S.finRep));

    /* une note de la partition : la voix à l'heure dite, la bouche suit */
    function chanter(s, ch, t) {
      const p = P[s.g]; if (p.tours) return; const v = voixDe(p, ch); S.eveil = S.t; p.sommeil = 0; p.dort = 0;
      if (v) essaie(() => v.attaque({ f: s.f, force: s.a, consonne: s.c || undefined, voyelle: s.v, duree: s.d, quand: t }));
      p.tenus.set(ch, { t0: t, t1: t + s.d, v: s.v, c: s.c, a: s.a, onde: s.onde, f: s.f, ch }); p.vrx -= .5 * s.a; p.vrz += (S.alea() - .5) * .5 * s.a; p.fatigue += s.d * .01;
    }
    const nomV = { m: 0, ou: .143, 'ô': .286, o: .43, a: .571, 'è': .714, 'é': .857, i: 1, u: .9, eu: .5 };
    function agir(s, ch) {
      const p = P[s.g]; if (!p) return; if (p.tours && s.act !== 'sursaute') return;
      switch (s.act) {
        case 'respire': { p.resp = 1; p.dResp = s.v; const v = voixDe(p, ch); if (v && s.v < .66) essaie(() => v.attaque({ respire: s.v })); break; }
        case 'regarde': if (s.v === s.g) { p.regard = 0; p.tReg = 0; } else { p.regard = born((P[s.v].x - p.x) * .32, -.75, .75) + Math.sign(P[s.v].x - p.x) * .16; p.tReg = 2.2 + S.alea(); } break;
        case 'sursaute': p.vs = Math.max(p.vs, 2.0); p.vrz += (S.alea() < .5 ? -1 : 1) * 2.4; p.dort = 0; break;
        case 'bondit': p.vs = Math.max(p.vs, 1.3 + 1.6 * (s.v == null ? .8 : s.v)); p.vrx += .8; break;
        case 'salue': p.vrx += 4.2; break;
        case 'boude': p.boude = s.v || 3; break;
        case 'penche': p.vrz += s.v * 14; break;
        case 'dort': p.dort = 1; break;
        case 'reveil': p.dort = 0; p.vs = 2.8; p.vrz += 3; for (let k = 0; k < 7; k++) grain(p.i, p.x + (S.alea() - .5) * p.g.e[0], base(p) + p.g.e[1] * 1.4, .5, (S.alea() - .5) * 1.5, 1.5 * S.alea(), .8, .015 + .02 * S.alea()); break;
        case 'pousse': { const q = P[s.v], d = Math.sign(q.x - p.x) || 1; p.vrz -= d * 4.5; q.vrz -= d * 3.2; q.vx += d * .5; choc(q.i, .5); break; }
      }
    }
    function choc(i, f, quand) { const v = tocDe(i), p = P[i]; if (v) essaie(() => v.attaque({ f: G[i].toc, force: f, durete: .5 + .3 * f, position: .4, quand })); p.toc = 1; }
    const base = (p) => HP + p.y;

    /* ================================================================ jouer : le seul chemin vers le son et l'image */
    function jouer(e) {
      const ch = e.chaise || 0, p = P[e.g], now = horloge();
      switch (e.type) {
        case 'phrase': {
          if (!e.n || !e.n.length) return; const t0 = (e.quand || now) + .42; vider(ch);
          const R = arranger(e.n, { graine: e.s, forme: e.forme, libres: libres(), duos: S.duos, voy: S.voy, gam: gam(), avant: e.avant, coda: e.coda, cairn: cairn() });
          for (const s of R.S) S.file.push(Object.assign({ ch, tt: t0 + Math.max(-.4, s.t) }, s)); S.file.sort((a, b) => a.tt - b.tt); S.finRep[ch] = t0 + R.fin; S.eveil = S.t; if (!ch) S.trait2 = { t0, d: Math.max(.5, R.fin * .6) }; break;
        }
        case 'toc': if (!p) return; { const hz = e.p == null ? .5 : e.p, f = born(e.f || .5, 0, 1), v = tocDe(e.g); if (v) essaie(() => v.attaque({ f: G[e.g].toc * (1 + .22 * (hz - .5)), force: .35 + .6 * f, durete: .35 + .5 * hz, position: .3 + .4 * hz, quand: e.quand })); p.toc = 1; p.vrz += (e.x || 0) * 3.4 + .2; p.vrx += 1.6 * f; S.eveil = S.t; p.sommeil = 0; p.dort = 0;
          for (let k = 0; k < 4; k++) grain(e.g, p.x + (e.x || 0) * p.g.e[0], base(p) + p.g.e[1] * (1 + .9 * hz), p.g.e[2] * .5, (S.alea() - .5) * 1.4, .6 + S.alea(), .6 * S.alea(), .010 + .014 * S.alea());
          // pendant qu'il chante : le hoquet
          for (const [c, q] of p.tenus) if (now < q.t1 && now > q.t0) { const w = p.voix[c]; if (w && q.f) essaie(() => w.attaque({ f: Math.min(q.f * 2, 900), force: .7, consonne: 'h', voyelle: 'i', duree: .10 })); q.t1 = now + .12; p.vs = 1.8; } } break;
        case 'planche': { const k = born(e.k, 0, CLOUS - 1), v = bois(); if (v) essaie(() => v.attaque({ f: gam().degre(dClou(k)), force: e.f || .5, durete: .45, position: .3, quand: e.quand })); feuC[k] = 1; for (const q of P) { q.vs = Math.max(q.vs, .25); } S.eveil = S.t; break; }
        case 'trait': { const v = craie(ch); if (e.fin) { if (v) v.lacher(.25); if (S.tr) S.tr.on = false; } else { if (v) { const f = gam().degre(e.n); essaie(() => v.regler({ f, chant: .22 + .45 * (e.f || .5), voyelle: .06 + .1 * (e.f || .5) })); } if (!S.tr || !S.tr.on) { if (!S.tr || S.t - S.tr.t > 1.3) TR.length = 0; S.tr = { on: true, t: S.t }; } S.tr.t = S.t; { const q = TR[TR.length - 1], d = q && q.a > .4 ? Math.hypot(e.x - q.x, e.y - q.y) : 0, n = d < 2.5 ? Math.min(24, Math.ceil(d / .055)) : 1; for (let i = 1; i <= n; i++) TR.push({ x: q && n > 1 ? mel(q.x, e.x, i / n) : e.x, y: q && n > 1 ? mel(q.y, e.y, i / n) : e.y, a: 1, f: e.f || .5, t: S.t }); } while (TR.length > NT) TR.shift(); for (const q of P) if (S.t - q.tReg0 > .4 || !q.tReg0) { q.tReg0 = S.t; } S.suit = { x: e.x, t: S.t }; } break; }
        case 'moule': if (!p) return; { const v = voixDe(p, ch + 'm'), k = 'm' + ch; if (e.fin) { if (v) v.lacher(.22); p.tenus.delete(k); if (e.garde != null && !p.tours) { S.voy[e.g] = e.garde; p.voyC = 3; } else p.pinceC = S.voy[e.g] == null ? 0 : born(1 - S.voy[e.g] * 1.3, 0, 1) * .6; } else { p.sommeil = 0; S.eveil = S.t; const f = gam().degre(e.n); if (v && !p.tours) essaie(() => v.regler({ f, chant: .35 + .5 * (e.f == null ? .6 : e.f), voyelle: e.v, ouverture: 1, vibrato: 1, effort: .55 })); else if (v) essaie(() => v.regler({ f, chant: .12, voyelle: 'm' })); p.tenus.set(k, { t0: p.tenus.has(k) ? p.tenus.get(k).t0 : now, t1: now + 9, v: e.v, a: .7, ch: ch + 'm', f }); p.pinceC = e.p == null ? born(1 - e.v * 1.5, 0, 1) : e.p; } } break;
        case 'tourne': if (!p) return; { p.tours = e.dos ? 1 : 0; p.lacC = PI * Math.round(e.k || (e.dos ? 1 : 2)); p.vl += (e.v || 1) * 2; const v = p.voix[ch]; if (e.dos && v) v.lacher(.05); if (p.tours) { S.file = S.file.filter((s) => s.g !== e.g || s.act); p.tenus.clear(); } S.eveil = S.t; p.sommeil = 0; choc(e.g, .25); break; }
        case 'prend': if (!p) return; prendre(p, e); break;
        case 'note': { const f = gam().degre(e.degre), d = e.duree || .5; let m = null, md = 99; for (const q of P) { if (q.tours || (e.g != null && q.i !== e.g)) continue; let x = f; while (x > q.g.hi) x /= 2; while (x < q.g.lo) x *= 2; const oc = [...q.tenus.values()].some((w) => w.t1 > (e.quand || now) + .03) ? .8 : 0, c = Math.abs(Math.log2(x / f)) + .3 * Math.abs(Math.log2(x / q.g.c)) + oc; if (c < md) { md = c; m = { q, x }; } } if (!m) return; const y = e.dit || SYL[m.q.i][Math.abs(Math.round(e.degre * 3 + S.compte++)) % SYL[m.q.i].length]; chanter({ g: m.q.i, f: m.x, a: born(e.force == null ? .5 : e.force, .15, 1), d: d * .96, c: y[0], v: S.voy[m.q.i] == null ? y[1] : S.voy[m.q.i] }, ch, e.quand || now); break; }
        case 'acte': if (P[e.g]) { S.file.push({ ch, tt: e.quand || now, g: e.g, act: e.act, v: e.v }); S.file.sort((a, b) => a.tt - b.tt); S.eveil = S.t; } break;   // un geste écrit (petit concert)
        case 'chut': vider(ch); for (const q of P) { const v = q.voix[ch]; if (q.tenus.has(ch)) { if (v) v.lacher(.07); q.tenus.delete(ch); q.vs = Math.max(q.vs, 1.3); q.vrz += (S.alea() - .5) * 2; } q.regard = 0; q.boude = 0; q.dort = 0; } break;   // on leur coupe la parole
        case 'relacher': vider(ch); for (const q of P) for (const k of [ch, ch + 'm']) { const v = q.voix[k]; if (v) v.lacher(.12); q.tenus.delete(k); q.tenus.delete('m' + ch); if (q.pris && q.pris.ch === ch) q.pris = null; } if (vCraie[ch]) vCraie[ch].lacher(.1); if (S.tr) S.tr.on = false; break;
      }
    }
    function vider(ch) { S.file = S.file.filter((s) => s.ch !== ch); S.finRep[ch] = 0; }
    /** attraper, soulever, poser : contre un voisin (duo), sur sa tête (cairn), ou à sa place */
    function prendre(p, e) {
      if (!e.fin) { if (!p.pris) { const h = P.findIndex((q) => q.sur === p.i); if (h >= 0) { P[h].sur = -1; P[h].vy = 0; } p.sur = -1; S.duos = S.duos.filter((d) => !d.includes(p.i)); p.sommeil = 0; } p.pris = { x: e.x, y: Math.max(0, e.y), ch: e.chaise || 0 }; S.eveil = S.t; return; }
      p.pris = null; let d = null; for (const q of P) if (q !== p && q.y >= 0 && !P.some((w) => w.sur === q.i) && q.sur !== p.i && Math.abs(q.x - e.x) < q.g.e[0] * .85 && e.y > q.y + q.g.e[1] * 1.0) if (!d || q.y > d.y) d = q;
      if (d) { p.sur = d.i; p.x = mel(d.x, e.x, .15); const L = cairn(); if (L.length >= 3 && !e.chaise && ctx.annoncer) ctx.annoncer(['', '', '', 'Trois étages. Ils retiennent leur souffle.', 'Quatre. Plus personne ne bouge.', 'Cinq ! Fredonne : ils n’ont plus qu’une seule voix.'][L.length]); }
      else { p.x = born(e.x, -LP / 2 + p.g.e[0] * .8, LP / 2 - p.g.e[0] * .8); let v = null, m = .42; for (const q of P) if (q !== p && q.sur < 0) { const j = Math.abs(q.x - p.x) - q.g.e[0] - p.g.e[0]; if (j < m) { m = j; v = q; } } if (v) { p.x = v.x + Math.sign(p.x - v.x || 1) * (v.g.e[0] + p.g.e[0]) * .97; if (!v.tours && !p.tours) { S.duos.push([v.i, p.i]); if (S.duos.length > 2) S.duos.shift(); duo(v, p, e); } } }
    }
    function duo(a, b, e) { const now = (e.quand || horloge()) + .5, ch = e.chaise || 0, g = gam(), L = [0, 2, 4, 2, 5]; const loge = (q, n) => { let f = g.degre(n); while (f > q.g.hi) f /= 2; while (f < q.g.lo) f *= 2; return f; }; L.forEach((n, i) => { const d = i === 4 ? 1.1 : .24, t = now + i * .27; S.file.push({ ch, tt: t, g: a.i, f: loge(a, n), a: .55, d, c: i ? 'l' : 'm', v: i === 4 ? 'a' : 'o' }, { ch, tt: t + .012, g: b.i, f: loge(b, n + 2), a: .5, d, c: i ? 'l' : 'm', v: i === 4 ? 'a' : 'o' }); }); S.file.push({ ch, tt: now - .4, g: a.i, act: 'respire', v: .34 }, { ch, tt: now - .4, g: b.i, act: 'respire', v: .34 }, { ch, tt: now + .1, g: a.i, act: 'regarde', v: b.i }, { ch, tt: now + .1, g: b.i, act: 'regarde', v: a.i }); const J = P.find((q) => q !== a && q !== b && !q.tours); if (J) S.file.push({ ch, tt: now + 1.0, g: J.i, act: 'boude', v: 5 }); S.file.sort((x, y) => x.tt - y.tt); S.finRep[ch] = Math.max(S.finRep[ch] || 0, now + 2.3); }

    /* ================================================================ l'oreille : chant, tapotement ou trait → une phrase */
    const emettre = (e) => { if (S.demo && !e.demo) arreterDemo(); if (ctx.noter) ctx.noter(e); jouer(e); };
    const vibre = (n) => { try { if (navigator.vibrate && ctx.enMain && ctx.enMain()) navigator.vibrate(n); } catch (e) { /* sans vibreur */ } };
    /** une note commence / continue / finit dans la phrase en cours */
    function noteOn(n, f, bref) { const t = horloge(); if (!S.capt) S.capt = { t0: t, L: [], q: null, der: t }; const c = S.capt; if (c.q) noteOff(); c.q = { t: t - c.t0, n, f }; c.der = t; if (bref) { c.q.d = bref; c.L.push(c.q); c.q = null; } }
    function noteOff() { const c = S.capt; if (!c || !c.q) return; const t = horloge(); c.q.d = Math.max(.08, t - c.t0 - c.q.t); c.L.push(c.q); c.q = null; c.der = t; }
    function clorePhrase() {
      const c = S.capt; S.capt = null; if (!c) return; let L = c.L.filter((n) => n.d > .06).slice(0, 36); if (!L.length) return; if (c.rythme && L.length < 3) return;
      // les tapotements : chaque note dure jusqu'à la suivante
      L = L.map((n, i) => { let d = n.d; if (c.rythme) d = i + 1 < L.length ? born((L[i + 1].t - n.t) * .9, .12, 1.2) : .5; return [r3(n.t), r3(d), n.n, r3(born(n.f == null ? .6 : n.f, .2, 1))]; });
      dire(L);
    }
    function dire(L) { let forme = S.compte === 0 ? 'relais' : null; const long = L[L.length - 1][0] - L[0][0] > 4.2, dispo = FORMES.filter((f) => !S.hist.includes(f) && !(long && ['surenchere', 'envers', 'souvenir', 'fugue', 'raye'].includes(f))); if (!dispo.length) dispo.push('relais'); if (!forme) forme = dispo[(S.alea() * dispo.length) | 0]; S.hist.push(forme); if (S.hist.length > 7) S.hist.shift(); S.compte++; const r = S.alea(); const e = { type: 'phrase', n: L, forme, s: (S.alea() * 1e9) | 0, coda: r < .22 ? 1 : r < .30 ? 2 : 0 }; if (forme === 'souvenir' && S.avant) e.avant = S.avant; S.avant = L; for (let i = 0; i < N; i++) if (S.voy[i] != null && --P[i].voyC < 0) { S.voy[i] = null; P[i].pinceC = 0; } emettre(e); }
    const oreille = { on: false, n: null, ch: 0, silence: 0, sfl: 0 };
    function ecouter(dt) {
      const K = LU.capteurs || ctx.capteurs, now = horloge(), oc = occupeJusque() > now - .25 || S.file.length > 0; const la = K && ctx.enMain && ctx.enMain() && K.etat && (K.etat.micro === 'actif' || K.voix.sur); S.ecoute = mel(S.ecoute, la && !oc ? 1 : 0, Math.min(1, dt * 3));
      if (oc && K && K.sourdine) K.sourdine(.35);
      if (la && !oc && !S.demo) {
        const v = K.voix; if (v.sur && v.force > .06) { const n = gam().rang ? gam().rang(v.f) : 0; S.entendu = v.force; S.suit = { x: 0, t: S.t }; if (!oreille.on) { oreille.on = true; oreille.n = Math.round(n); noteOn(Math.round(n), v.force); } else { if (S.capt && S.capt.q) { S.capt.q.f = Math.max(S.capt.q.f, v.force); S.capt.der = now; } if (Math.abs(n - oreille.n) > .62) { oreille.ch += dt; if (oreille.ch > .07) { oreille.n = Math.round(n); oreille.ch = 0; noteOn(oreille.n, v.force); } } else oreille.ch = 0; } oreille.silence = 0; }
        else if (oreille.on) { oreille.silence += dt; if (oreille.silence > .11) { oreille.on = false; oreille.ch = 0; noteOff(); } }
        // pas de hauteur sûre : un souffle, un « tchk », un claquement comptent pour du rythme
        const s = K.souffle || 0; if (!v.sur && s > .22 && oreille.sfl < .12 && !oreille.on) noteOn(null, s, .2); oreille.sfl = s;
      } else if (oreille.on) { oreille.on = false; noteOff(); }
      const c = S.capt; if (c && !c.q && now - c.der > (c.rythme ? 1.0 : .85)) clorePhrase(); else if (c && now - c.t0 > 14) { if (c.q) noteOff(); clorePhrase(); }
      S.entendu *= Math.exp(-dt * 5);
    }

    /* ================================================================ les doigts */
    const doigts = new Map(), p3 = new T3.Vector3(), ray = new T3.Vector3();
    const taille = () => (ctx.taille ? ctx.taille() : { l: innerWidth, h: innerHeight });
    const ecran = (x, y, z) => { const t = taille(); p3.set(x, y, z).project(cam); return { x: (p3.x * .5 + .5) * t.l, y: (.5 - p3.y * .5) * t.h }; };
    const surZ = (x, y, z) => { const t = taille(); ray.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam).sub(cam.position); const k = (z - cam.position.z) / ray.z; return { x: cam.position.x + ray.x * k, y: cam.position.y + ray.y * k }; };
    function galetSous(x, y) { let m = null; const q = surZ(x, y, .45); for (const p of P) { const dx = (q.x - p.x) / (p.g.e[0] * 1.04), dy = (q.y - base(p) - p.g.e[1]) / (p.g.e[1] * 1.04), d = dx * dx + dy * dy; if (d < 1 && (!m || d < m.d)) m = { p, d, dx, dy }; } return m; }
    const degreY = (y) => { const h = Math.max(3.9, S.hautC + .5); return Math.round(mel(-3, 9, born((y - 1.0) / (h - 1.0), 0, 1))); };
    function doigt(type, id, x, y, t) {
      if (type === 'bas') {
        if (S.demo) arreterDemo(); S.joue = true; S.calme = false; S.touche = S.t; const d = { id, x, y, x0: x, y0: y, t, t0: t, ts: S.t, mode: 'attend', bouge: 0, k: id % 10, L: [[t, x]] }; doigts.set(id, d); const g = galetSous(x, y), hp = ecran(0, HP, 1.0).y;
        if (g) { d.g = g.p.i; d.dx = g.dx; d.dy = g.dy; for (const q of doigts.values()) if (q !== d && q.g === d.g && (q.mode === 'attend' || q.mode === 'moule')) { d.mode = 'pince'; q.mode = 'pince'; d.avec = q; q.avec = d; d.e0 = Math.hypot(x - q.x, y - q.y); d.n = q.n != null ? q.n : noteDe(d.g); pincer(d); } }
        else if (y > hp - 4) { if (occupe()) emettre({ type: 'chut' }); d.mode = 'planche'; const q = surZ(x, y, 1.0), k = born(Math.round(q.x / .80 + 4), 0, CLOUS - 1); taper(k); d.kc = k; }
        else { if (occupe()) emettre({ type: 'chut' }); d.mode = 'trait'; d.n = null; tracer(d); }
        return;
      }
      const d = doigts.get(id); if (!d) return;
      if (type === 'bouge') {
        d.x = x; d.y = y; d.t = t; d.bouge = Math.max(d.bouge, Math.hypot(x - d.x0, y - d.y0)); d.L.push([t, x]); if (d.L.length > 8) d.L.shift();
        if (d.mode === 'attend' && d.bouge > 14) { d.mode = 'porte'; const p = P[d.g], q = surZ(d.x0, d.y0, .45); d.ox = p.x - q.x; d.oy = p.y - q.y; }
        if (d.mode === 'porte') { if (t - d.t0 > 130 && (!d.tv || t - d.tv > 14)) { d.tv = t; const q = surZ(x, y, .45); d.pris = true; emettre({ type: 'prend', g: d.g, x: r3(q.x + d.ox), y: r3(Math.max(0, q.y + d.oy)) }); } }
        else if (d.mode === 'moule') { if (!d.tv || t - d.tv > 14) { d.tv = t; mouler(d); } } else if (d.mode === 'pince') { if (!d.tv || t - d.tv > 14) { d.tv = t; pincer(d); } }
        else if (d.mode === 'trait') { if (!d.tv || t - d.tv > 14) { d.tv = t; tracer(d); } }
        else if (d.mode === 'planche') { const q = surZ(x, y, 1.0), k = born(Math.round(q.x / .80 + 4), 0, CLOUS - 1); if (k !== d.kc && Math.abs(q.x - xClou(k)) < .3) { d.kc = k; taper(k); } }
        return;
      }
      doigts.delete(id); const q = surZ(d.x, d.y, .45);
      if (d.mode === 'attend') { if (type === 'haut') { const hz = born(d.dy * .5 + .5, 0, 1); emettre({ type: 'toc', g: d.g, x: r3(-d.dx), p: r3(hz), f: .55 }); vibre(7); if (!occupe()) { if (!S.capt) S.capt = { t0: horloge(), L: [], q: null, der: horloge() }; S.capt.rythme = true; noteOn([-3, 1, 2, 4, 0][d.g], .7, .2); } } }
      else if (d.mode === 'porte') { const a = d.L[0], dt = Math.max(8, t - a[0]), v = (d.x - a[1]) / dt; if (t - d.t0 < 330 && Math.abs(v) * 1000 > 3.2 * S.vue.px && Math.abs(d.x - d.x0) > Math.abs(d.y - d.y0)) { const p = P[d.g]; if (d.pris) emettre({ type: 'prend', g: d.g, x: r3(p.x), y: 0, fin: 1 }); const dos = !p.tours, sens = Math.sign(v), force = born(Math.abs(v) * 1000 / (12 * S.vue.px), .3, 1.5); emettre({ type: 'tourne', g: d.g, dos: dos ? 1 : 0, k: sens * ((dos ? 1 : 2) + (force > .8 ? 2 : 0)), v: r3(sens * force * 4) }); vibre(12); if (dos && ctx.annoncer && !S.ditDos) { S.ditDos = 1; ctx.annoncer('Face au mur. Il n’en pense pas moins.'); } } else if (d.pris) emettre({ type: 'prend', g: d.g, x: r3(q.x + d.ox), y: r3(Math.max(0, q.y + d.oy)), fin: 1 }); }
      else if (d.mode === 'moule') emettre({ type: 'moule', g: d.g, d: d.k, fin: 1, garde: Math.abs(d.x - d.xm) > 26 ? r3(d.v) : undefined });
      else if (d.mode === 'pince') { const a = d.avec; if (a && doigts.has(a.id)) { a.mode = 'fini'; } emettre({ type: 'moule', g: d.g, d: d.k, fin: 1, garde: d.v == null ? undefined : r3(d.v) }); if (a) a.mode = 'fini'; }
      else if (d.mode === 'trait') { noteOff(); emettre({ type: 'trait', fin: 1 }); }
    }
    const occupe = () => occupeJusque() > horloge() - .1 || S.file.length > 0;
    const taper = (k) => { emettre({ type: 'planche', k, f: .6 }); vibre(6); if (occupe()) return; if (!S.capt) S.capt = { t0: horloge(), L: [], q: null, der: horloge() }; S.capt.rythme = true; noteOn(dClou(k), .7, .2); };
    const noteDe = (i) => { const g = gam(); let n = 0, m = 9; for (let k = -14; k < 14; k++) { const e = Math.abs(Math.log2(g.degre(k) / G[i].c)); if (e < m && (((k % 5) + 5) % 5 === [0, 0, 2, 0, 3][i] || e < .04)) { m = e; n = k; } } return n; };
    function mouler(d) { const dy = (d.ym - d.y) / (S.vue.px * .30), v = born(d.v0 + (d.x - d.xm) / (S.vue.px * 1.5), .05, 1); d.v = v; d.nn = d.n + Math.round(dy); const p = P[d.g]; while (gam().degre(d.nn) > p.g.hi * 1.3) d.nn--; while (gam().degre(d.nn) < p.g.lo * .9) d.nn++; emettre({ type: 'moule', g: d.g, d: d.k, n: d.nn, v: r3(v), f: .65 }); }
    function pincer(d) { const a = d.avec; if (!a) return; const e = Math.hypot(d.x - a.x, d.y - a.y), e0 = Math.max(30, d.e0 || a.e0 || 80), v = born(.52 + (e / e0 - 1) * .95, .10, 1); d.v = a.v = v; emettre({ type: 'moule', g: d.g, d: d.k, n: d.n != null ? d.n : a.n, v: r3(v), f: .7, p: r3(born(1.15 - v * 1.35, 0, 1)) }); }
    function tracer(d) { const q = surZ(d.x, d.y, 1.1), n = degreY(q.y), oc = occupe(); emettre({ type: 'trait', x: r3(q.x), y: r3(q.y), n, f: .6 }); if (oc) return; if (n !== d.n) { d.n = n; if (S.capt) S.capt.rythme = false; noteOn(n, .7); } else if (S.capt) S.capt.der = horloge(); }

    /* ================================================================ la vie quand personne ne chante */
    function oisivete(dt) {
      if (S.demo || occupe() || S.capt || !S.joue || S.calme || muet() || !ctx.enMain || !ctx.enMain()) { S.prochain = Math.max(S.prochain, S.t + 5); return; } if (S.t < S.prochain) return; S.prochain = S.t + 9 + 14 * S.alea(); const L = libres(); if (L.length < 2) return; const g = L[(S.alea() * L.length) | 0], h = L.filter((k) => k !== g)[(S.alea() * (L.length - 1)) | 0], now = horloge() + .2, m = (tt, o) => S.file.push(Object.assign({ ch: 0, tt: now + tt }, o)), r = S.alea(), nt = (k, n) => { let f = gam().degre(n); while (f > G[k].hi) f /= 2; while (f < G[k].lo) f *= 2; return f; };
      if (r < .30 && S.avant) { const q = L.includes(PETITE) ? PETITE : g; S.avant.slice(0, 5).forEach((n) => m(.4 + n[0] - S.avant[0][0], { g: q, f: nt(q, n[2] == null ? 2 : n[2]), a: .16, d: n[1] * .9, c: '', v: 'm' })); const c = L.find((k) => k !== q); m(1.8, { g: c, act: 'regarde', v: q }); m(2.2, { g: c, f: nt(c, 0), a: .22, d: .28, c: 'ch', v: 'u' }); m(2.3, { g: q, act: 'sursaute' }); }
      else if (r < .55) { m(0, { g, act: 'respire', v: .9 }); m(.2, { g, f: nt(g, 4), a: .20, d: .5, c: 'h', v: 'a' }); m(.75, { g, f: nt(g, 0), a: .14, d: .5, c: '', v: 'o' }); m(1.9, { g: h, act: 'respire', v: .9 }); m(2.1, { g: h, f: nt(h, 3), a: .16, d: .7, c: 'h', v: 'a' }); }
      else if (r < .8) { m(0, { g, act: 'regarde', v: h }); m(.7, { g: h, act: 'regarde', v: g }); m(1.5, { g, act: 'pousse', v: h }); m(1.75, { g: h, f: nt(h, 2), a: .3, d: .14, c: 'h', v: 'é' }); m(2.3, { g: h, act: 'boude', v: 3 }); }
      else { m(0, { g, f: nt(g, 0), a: .2, d: .3, c: 'm', v: 'm' }); m(.6, { g: h, f: nt(h, 4), a: .2, d: .3, c: 'm', v: 'm' }); m(.7, { g, act: 'regarde', v: h }); m(1.2, { g, f: nt(g, 2), a: .2, d: .4, c: 'm', v: 'm' }); }
      S.file.sort((a, b) => a.tt - b.tt);
    }

    /* ================================================================ la démonstration : une vraie petite répétition */
    function partition() {
      const L = [], ph = (t, n, forme, s, coda) => L.push([t, { type: 'phrase', n, forme, s, coda }]), tr = (t, n) => { n.forEach(([a, d, k], i) => { const m = Math.max(2, Math.round(d / .05)); for (let j = 0; j < m; j++) L.push([t + a + d * j / m, { type: 'trait', x: r3(-2.6 + (i + j / m) * 5.2 / n.length), y: r3(1.25 + (k + 3) / 12 * 2.9 + .04 * Math.sin(j)), n: k, f: .5 }]); }); L.push([t + n[n.length - 1][0] + n[n.length - 1][1], { type: 'trait', fin: 1 }]); };
      const A1 = [[0, .34, 0, .7], [.4, .34, 2, .7], [.8, .34, 3, .7], [1.2, .7, 5, .9], [2.0, .34, 3, .6], [2.4, .8, 2, .7]], B1 = [[0, .25, 5, .8], [.3, .25, 4, .6], [.6, .25, 3, .6], [.9, .5, 4, .8], [1.5, .25, 2, .6], [1.8, .7, 0, .8]];
      tr(.2, A1); ph(3.7, A1, 'relais', 4242); L.push([10.4, { type: 'planche', k: 7, f: .6 }], [10.7, { type: 'planche', k: 6, f: .5 }], [11.0, { type: 'planche', k: 5, f: .5 }], [11.3, { type: 'planche', k: 6, f: .6 }], [11.9, { type: 'planche', k: 4, f: .5 }], [12.2, { type: 'planche', k: 2, f: .6 }]); ph(13.1, B1, 'solovole', 77); L.push([21.2, { type: 'toc', g: 3, x: .2, p: .9, f: .6 }]); ph(22.4, A1, 'choral', 9, 1); return L;
    }
    function demo() { if (S.demo) { arreterDemo(); return false; } vider(0); S.joue = true; S.demo = { L: partition(), i: 0, t0: horloge() + .15 }; return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; jouer({ type: 'relacher', chaise: 0 }); }
    function avancer() {
      const h = horloge(); const D = S.demo; if (D) { while (D.i < D.L.length && D.L[D.i][0] + D.t0 < h + .04) { const [t, e] = D.L[D.i++]; const x = Object.assign({ demo: 1 }, e); if (!muet() && e.type !== 'trait') x.quand = Math.max(h, D.t0 + t); jouer(x); } if (D.i >= D.L.length && h > D.t0 + 31) S.demo = null; }
      while (S.file.length && S.file[0].tt < h + .11) { const s = S.file.shift(); if (s.act) { agir(s, s.ch); continue; } chanter(s, s.ch, Math.max(h, s.tt)); }
      for (const k in S.finRep) if (S.finRep[k] && S.finRep[k] < h - 1) S.finRep[k] = 0;
    }

    /* ================================================================ physique des pierres, à pas fixe */
    const PAS = 1 / 120; let reste = 0;
    function physique(h) {
      const dort = S.t - S.eveil > 28 || !S.joue;
      for (const p of P) {
        const g = p.g, k = (w) => 1 - Math.exp(-h * w); p.tReg -= h; if (p.tReg < 0 && p.regard) p.regard = mel(p.regard, 0, k(2)); p.boude = Math.max(0, p.boude - h); p.toc *= Math.exp(-h * 9); p.sommeil = mel(p.sommeil, dort && !p.chante ? 1 : p.dort, k(dort ? .7 : 3)); p.resp = Math.max(0, p.resp - h / ((p.dResp || .4) + .15));
        // où il est
        if (p.pris) { const x = p.pris.x, y = p.pris.y; p.vx = (x - p.x) * 16; p.x += p.vx * h; p.vy = (y + .06 - p.y) * 16; p.y += p.vy * h; }
        else {
          let sol = 0; if (p.sur >= 0) { const q = P[p.sur]; sol = q.y + q.saut + q.g.e[1] * 1.93; p.x = mel(p.x, q.x - q.rz * q.g.e[1] * 1.5, k(9)); if (q.pris) p.sur = -1; } else { p.x += p.vx * h; p.vx *= Math.exp(-h * 5); }
          if (p.y > sol + .001) { p.vy -= 15 * h; p.y += p.vy * h; if (p.y <= sol) { const f = born(-p.vy / 6, 0, 1); p.y = sol; if (f > .12) { choc(p.i, .25 + .7 * f); if (p.sur >= 0) choc(p.sur, .2 + .5 * f); p.vrz += (S.alea() - .5) * 3 * f; for (const q of P) if (q !== p) q.vs = Math.max(q.vs, .9 * f); for (let i = 0; i < 6; i++) grain(p.i, p.x + (S.alea() - .5) * g.e[0], base(p) + .04, g.e[2] * .6, (S.alea() - .5) * 2, .8 * S.alea(), .8 * S.alea(), .010 + .014 * S.alea()); } p.vy = 0; } } else { p.y = sol; p.vy = 0; }
        }
        // petit saut
        if (p.saut > 0 || p.vs > 0) { p.saut += p.vs * h; p.vs -= 14 * h; if (p.saut <= 0) { if (p.vs < -1.0) { const v = tocDe(p.i); if (v && !muet()) essaie(() => v.attaque({ f: g.toc * .8, force: born(-p.vs * .10, .05, .4), durete: .3 })); } p.saut = 0; p.vs = 0; } }
        // l'oeuf qui balance : couple de rappel, élans, écoute, bouderie, sommeil
        const ec = S.ecoute * .10 + (S.suit && S.t - S.suit.t < .8 ? .05 : 0), balance = p.chante * .10 * Math.sin(S.t * (2.1 + .13 * p.i) + p.i * 1.3), cz = balance + p.sommeil * [.10, -.16, .13, -.12, .05][p.i] + (p.boude > 0 ? (p.x > 0 ? -.10 : .10) : 0) + duoPenche(p) + born(-p.vx * .05, -.35, .35) * (p.pris ? 1 : .3), cx = ec - p.chante * .16 + p.sommeil * .12 + (p.boude > 0 ? .10 : 0) - lis(.0, .5, p.resp) * lis(1, .7, p.resp) * .16;
        const gz = p.sur >= 0 ? 60 : 34; p.vrz += ((cz - p.rz) * gz - p.vrz * 5.2) * h; p.rz += p.vrz * h; p.vrx += ((cx - p.rx) * 34 - p.vrx * 6) * h; p.rx += p.vrx * h; p.rz = born(p.rz, -.6, .6); p.rx = born(p.rx, -.5, .5);
        const suit = S.suit && S.t - S.suit.t < .9 && !p.chante ? born((S.suit.x - p.x) * .16, -.45, .45) : 0, cl = p.lacC + (p.tours ? 0 : p.regard + suit + (p.boude > 0 ? (p.x > 0 ? .85 : -.85) : 0)); p.vl += ((cl - p.lac) * 26 - p.vl * (Math.abs(cl - p.lac) > 2 ? 3 : 7.5)) * h; p.lac += p.vl * h;
        if (!p.tours && Math.abs(p.lacC) > 6 && Math.abs(p.lac - p.lacC) < 1.2) { const r = Math.round(p.lacC / (2 * PI)) * 2 * PI; p.lacC -= r; p.lac -= r; }
        p.pince = mel(p.pince, p.pinceC, k(11));
      }
      // les voisins se poussent
      for (let it = 0; it < 2; it++) for (const a of P) for (const b of P) if (a.i < b.i && a.sur < 0 && b.sur < 0 && a.y < .6 && b.y < .6) { const m = (a.g.e[0] + b.g.e[0]) * .965, d = b.x - a.x, s = d < 0 ? -1 : 1, e = m - Math.abs(d); if (e > 0) { const ma = a.pris ? 0 : b.pris ? 1 : .5; a.x -= s * e * ma; b.x += s * e * (1 - ma); const v = (a.vx - b.vx) * s; if (v > .8 && S.t - (a.tc || 0) > .15) { a.tc = S.t; const f = born(v * .10, .1, .7); choc(a.i, f); choc(b.i, f * .8); a.vrz += s * f * 2; b.vrz -= s * f * 2; } if (v > 0) { const mo = (a.vx + b.vx) / 2; a.vx = mel(a.vx, mo, .6); b.vx = mel(b.vx, mo, .6); } } }
      for (const a of P) if (!a.pris && a.sur < 0) { const l = LP / 2 - a.g.e[0] * .72; if (a.x > l) { a.x = l; a.vx = Math.min(0, a.vx); } if (a.x < -l) { a.x = -l; a.vx = Math.max(0, a.vx); } }
      for (const q of PO) if (q.v) { q.vy -= 5 * h; q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; q.a += h * 6; if (q.y < HP + q.r * .6 && Math.abs(q.x) < LP / 2 && q.z < 1) { q.y = HP + q.r * .6; q.vy *= -.25; q.vx *= .8; q.vz *= .8; q.v -= h * 3; } if (q.y < -.2) q.v = 0; q.v -= h * .35; if (q.v < 0) q.v = 0; }
    }
    const duoPenche = (p) => { for (const d of S.duos) { const o = d[0] === p.i ? d[1] : d[1] === p.i ? d[0] : -1; if (o >= 0) return P[o].x > p.x ? -.07 : .07; } return 0; };

    /* ================================================================ image */
    const VC = { m: .1, b: .1, p: .1 };
    function bouche(p, dt, now) {
      let q = null; for (const [k, s] of p.tenus) { if (now > s.t1 + .25) { p.tenus.delete(k); continue; } if (now >= s.t0 - .015 && now < s.t1 && (!q || s.a > q.a)) q = s; }
      let co = 0, cl = p.g.m[1] * .72, cr = 0, feu = 0;
      if (q) { let a = null; const v = p.voix[q.ch]; if (v && v.aff && !muet() && v.aff.ouverture > .015) { a = Math.min(1.05, 1.18 * Math.pow(v.aff.ouverture, .72)); const F2 = v.aff.F2 / [.8, .98, 1.1, 1.36, .88][p.i]; const et = lis(700, 2100, F2); cl = mel(.25, p.g.m[1] * 1.15, et); cr = 1 - et; if (VC[v.aff.consonne]) a *= .15; } else { const n = typeof q.v === 'number' ? q.v : nomV[q.v] == null ? .5 : nomV[q.v]; a = [0, .25, .4, .65, .95, .75, .45, .2][Math.round(n * 7)] * lis(0, .06, now - q.t0); cl = mel(.25, p.g.m[1] * 1.15, n); cr = 1 - n; }
        co = .05 + a * (.60 + .22 * q.a) + cr * .16 * lis(0, .3, a); feu = .35 + .65 * q.a * (.4 + a); if (q.onde && v && !muet()) essaie(() => v.regler({ voyelle: .22 + .20 * Math.sin(S.t * .9 + p.i * 1.4) + .10 * (p.i % 2) })); }
      else if (p.resp > .15) { co = .16 * lis(0, .4, p.resp); cl = .26; feu = .05; } else if (p.sommeil > .5) co = .012 + .035 * Math.max(0, Math.sin(S.t * 1.15 + p.i * 2)) * (p.i === DOYEN || p.i === BOUGON ? 1.5 : .7); if (p.tours) co = 0;
      const w = q ? 26 : 12, k = 1 - Math.exp(-dt * w); p.ouv = mel(p.ouv, co, k); p.larg = mel(p.larg, cl * (1 - .35 * p.pince), k); p.rond = mel(p.rond, cr, k); p.feu = mel(p.feu, feu, 1 - Math.exp(-dt * (feu > p.feu ? 18 : 4))); p.chante = mel(p.chante, q ? 1 : 0, 1 - Math.exp(-dt * 5));
      const U = p.u; U.uM.value.set(p.g.m[0], p.larg, p.ouv, p.pince); U.uK.value.set(mel(.62, .5, p.rond), .40, 0); U.uFeu.value = p.feu; p.lu.material.opacity = p.feu * .20 * lis(1.6, .6, Math.abs(p.lac)); p.lu.visible = p.lu.material.opacity > .01;
    }
    const eu = new T3.Euler();
    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; ecouter(dt);
      for (const d of doigts.values()) if (d.mode === 'attend' && S.t - d.ts > .30) { d.mode = 'moule'; d.xm = d.x; d.ym = d.y; d.n = noteDe(d.g); d.v0 = S.voy[d.g] == null ? .5 : S.voy[d.g]; mouler(d); }
      oisivete(dt); avancer(); const now = horloge();
      reste += dt; let n = 0; while (reste >= PAS && n < 44) { physique(PAS); reste -= PAS; n++; } if (n === 44) reste = 0;
      for (const p of P) {
        bouche(p, dt, now); const e = p.g.e, ry = e[1], so = Math.sin(S.t * (1.0 + .1 * p.i) + p.i * 1.9) * (.006 + .008 * p.sommeil) + .035 * lis(0, .6, p.resp) * lis(1, .8, p.resp), tl = Math.sin(p.rz), b = base(p) + p.saut;
        eu.set(p.rx, p.lac, p.rz, 'ZXY'); p.gr.rotation.copy(eu); p.gr.position.set(p.x - tl * ry * .62, b + ry * .985 * (.86 + .14 * Math.cos(p.rz)) + so * ry, .0 + Math.sin(p.rx) * ry * .4); p.gr.scale.set(1 + so, 1 + so * .8, 1 + so * 1.4);
        const ho = p.sur >= 0 ? 0 : p.y + p.saut; p.ombre.visible = p.sur < 0; p.ombre.position.x = p.x; p.ombre.material.opacity = .9 * Math.exp(-ho * 1.6); p.ombre.scale.set(e[0] * (.92 + ho * .3), e[2] * (.86 + ho * .3), 1); p.u.uAo.value = p.sur >= 0 ? .5 : Math.exp(-ho * 3); if (p.u.brin) p.u.brin.rotation.set(-p.vrx * .05 + .05 * Math.sin(S.t * 1.7), 0, -p.vrz * .06 + .06 * Math.sin(S.t * 1.3)); }
      for (let k = 0; k < CLOUS; k++) { feuC[k] *= Math.exp(-dt * 5); mt.makeTranslation(xClou(k), HP - .23, 1.005 - .035 * feuC[k]); clous.setMatrixAt(k, mt); const inv = !S.joue && !S.demo ? Math.max(0, Math.sin(S.t * 1.6 - k * .5)) ** 8 * .3 : 0; luC[k].material.opacity = Math.max(feuC[k] * .8, inv); luC[k].visible = luC[k].material.opacity > .01; } clous.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NP; i++) { const q = PO[i], r = q.v > 0 ? q.r * Math.min(1, q.v * 3) : 0; mt.makeRotationY(q.a).scale(p3.set(r, r * .8, r)).setPosition(q.x, q.y, q.z); pou.setMatrixAt(i, mt); } pou.instanceMatrix.needsUpdate = true;
      { const T2 = S.trait2, av = T2 && now < T2.t0 + T2.d ? (now - T2.t0) / T2.d : -1; for (let i = 0; i < NT; i++) { const q = TR[i]; if (!q) { tA[i * 2] = 0; continue; } const u = i / Math.max(1, TR.length - 1), l = av >= 0 ? Math.exp(-Math.pow((u - av) * 9, 2)) : 0; if (av > u + .05) q.a *= Math.exp(-dt * 2.2); else if (!S.tr || !S.tr.on) q.a *= Math.exp(-dt * (av >= 0 ? .02 : .22)); tP[i * 3] = q.x; tP[i * 3 + 1] = q.y + .02 * Math.sin(S.t * 3 + i * .4); tP[i * 3 + 2] = 1.1; tA[i * 2] = q.a * (.55 + .8 * l); tA[i * 2 + 1] = q.f * .7 + l; } gT.attributes.position.needsUpdate = gT.attributes.aA.needsUpdate = true; trait.visible = TR.length > 0; if (TR.length && TR[TR.length - 1].a < .02) TR.length = 0; }
      // on recule quand le cairn monte
      { let h = 0; for (const p of P) h = Math.max(h, HP + p.y + p.g.e[1] * 2); S.haut = h; const c = Math.max(3.35, h + .25), l = taille(); if (Math.abs(c - S.hautC) > .01 || !lt || lt.l !== l.l || lt.h !== l.h) { S.hautC = S.hautC ? mel(S.hautC, c, 1 - Math.exp(-dt * 2.2)) : c; if (Math.abs(c - S.hautC) < .012) S.hautC = c; cadre(); } }
      decor.maj(dt, 0, 0); brume.maj(dt, 0);
    }
    let lt = null;
    function cadre() { const t = taille(), petit = t.h < 520; lt = { l: t.l, h: t.h }; S.vue = A.cadrer(cam, t, [-4.40, petit ? .02 : -.30, 4.46, Math.max(petit ? 3.35 : 3.55, S.hautC || 3.35)], { haut: petit ? 56 : 74, bas: petit ? 10 : 34, gauche: petit ? 24 : 18, droite: petit ? 30 : 92 }, { incline: .20 }); trait.material.uniforms.uP.value = S.vue.px * S.vue.d * .26 * (window.devicePixelRatio > 1 ? 1.3 : 1); cam.updateMatrixWorld(true); }
    cadre(); S.hautC = 3.35; dessiner(0);
    return {
      doigt, jouer, demo, dessiner, taille: cadre,
      etat: () => ({ x: P.map((p) => r3(p.x)), dos: P.map((p) => p.tours), sur: P.map((p) => p.sur), voy: S.voy, duos: S.duos, avant: S.avant, compte: S.compte }),
      poser(e) { if (!e || !e.x) return; P.forEach((p, i) => { p.x = born(+e.x[i] || 0, -4, 4); p.tours = e.dos && e.dos[i] ? 1 : 0; p.lacC = p.lac = p.tours ? PI : 0; p.sur = e.sur && e.sur[i] >= 0 && e.sur[i] < N && e.sur[i] !== i ? e.sur[i] : -1; }); for (const p of P) { let k = p.i, n = 0; while (P[k].sur >= 0 && n++ < 9) k = P[k].sur; if (n > 8) for (const q of P) q.sur = -1; } for (let n = 0; n < N; n++) for (const p of P) if (p.sur >= 0) { p.x = P[p.sur].x; p.y = P[p.sur].y + P[p.sur].g.e[1] * 1.93; } if (Array.isArray(e.voy)) S.voy = e.voy.slice(0, N).map((v) => (typeof v === 'number' ? v : null)); S.duos = Array.isArray(e.duos) ? e.duos.filter((d) => d && d[0] < N && d[1] < N).slice(0, 2) : []; S.avant = Array.isArray(e.avant) ? e.avant : null; S.compte = +e.compte || 0; },
      quitter() { S.calme = true; S.capt = null; arreterDemo(); doigts.clear(); jouer({ type: 'relacher', chaise: 0 }); },
      debug: { S, P, G, ecran, arranger, dire, cairn, horloge, FORMES, noteOn, noteOff, doigts },
    };
  }

  /** miniature de l'accueil : la planche et les cinq, bouches entrouvertes */
  function maquette(T, at) {
    const F = at.formes, g = new T3.Group(), d = new T3.Group(); d.scale.setScalar(.158); g.add(d); const o = (x) => { x.castShadow = x.receiveShadow = true; d.add(x); return x; };
    o(new T3.Mesh(F.fusion([F.pose(F.pave(8.3, .5, 2.2, .05), [0, .5, 0]), F.pose(F.pave(1.1, .3, 2, .05), [-3.3, .14, 0]), F.pose(F.pave(1.1, .3, 2, .05), [3.3, .14, 0])]), at.matieres.noyer({ ech: .4 }))); o(new T3.Mesh(F.fusion([-1, 1].flatMap((s) => [.38, .6].map((y) => F.pose(F.pave(.6, .1, .06, .01), [s * 3.8, y, 1.1])))), at.matieres.laiton()));
    G.forEach((q, i) => { const u = { uE: { value: new T3.Vector3(...q.e) }, uB: { value: new T3.Vector4(...q.b) }, uM: { value: new T3.Vector4(q.m[0], q.m[1] * [.7, .9, .6, .5, .9][i], [.5, .28, .34, .5, .2][i], 0) }, uK: { value: new T3.Vector3(.6, .4, 0) }, uFeu: { value: .35 }, uGeo: { value: new T3.Color(...q.geode[1]) }, uAo: { value: 1 }, uVie: { value: 0 } }; const m = o(new T3.Mesh(coque(q, 26, 7), peau(q, u))); m.position.set(X0[i], .74 + q.e[1], 0); m.rotation.set(-.05, (X0[i]) * -.05, [.02, -.09, .06, -.1, .05][i]); const n = new T3.Mesh(new T3.SphereGeometry(1, 10, 8), new T3.MeshBasicMaterial({ color: new T3.Color(...q.geode[0]).multiplyScalar(.3), side: T3.BackSide })); n.scale.set(q.e[0] * .84, q.e[1] * .86, q.e[2] * .84); m.add(n); });
    return g;
  }
  const preparer = [() => A.ciel('foret'), (rendu) => rendu && A.environnement(rendu, 'foret'), ...G.map((g, i) => () => tailler(i))];
  LU.instruments.push({ maquette, preparer, id: 'galets', nom: 'La Chorale de cailloux', geste: 'Fredonne, ou trace un air au-dessus d’eux. Ils vont le reprendre. À leur façon.', capteurs: ['micro'], creer, outils: { arranger, G, FORMES },
    raisons: { micro: { titre: 'Ta chanson pour les galets', raison: 'Pour que les galets reprennent ce que tu fredonnes, il faut que j’entende ta voix.', sans: 'Sans micro, trace ta mélodie du doigt au-dessus d’eux, ou tape-la sur les clous de la planche.' } } });
})();
