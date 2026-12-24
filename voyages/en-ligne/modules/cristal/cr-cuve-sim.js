/* Le Cristal · cuve et chaufferette : la simulation (CR.cuveSim).
   Champ de phase anisotrope de R. Kobayashi (Physica D 63, 1993) : un champ φ (0 liquide, 1 solide) couplé à la
   température T, chaleur latente rendue au front. Chaque grain garde l'orientation de son germe. Repris et étendu du
   « Cristal » de Fascinations (même auteur).
     τ ∂φ/∂t = ∂y(εε' ∂xφ) − ∂x(εε' ∂yφ) + ∇·(ε²∇φ) + φ(1−φ)(φ − ½ + m),  m = (α/π) atan(γ (Tf − T))
     ∂T/∂t = ∇²T + K ∂φ/∂t − r (T − Tbain)        (r plus fort dans la glace prise, qui touche l'air froid)
   Texture d'état : R = φ, G = T, B = orientation (rad), A = pas de naissance (−1 : liquide). */
(function (CR) {
  'use strict';

  const DX = 0.03, TAU_PF = 0.0003, ALPHA = 0.9, GAMMA = 10, TF = 1;
  const N_EV = 12;

  const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const FS_Q = H + `
uniform sampler2D uS; uniform float uJ, uDel, uEps; out vec4 o;
float P(ivec2 c){ ivec2 m = textureSize(uS, 0) - 1; return texelFetch(uS, clamp(c, ivec2(0), m), 0).r; }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uS, c, 0);
  vec2 g = vec2(P(c + ivec2(1,0)) - P(c - ivec2(1,0)), P(c + ivec2(0,1)) - P(c - ivec2(0,1))) * (.5 / ${DX});
  float th = dot(g, g) > 1e-9 ? atan(g.y, g.x) : 0.;
  float a = uJ * (th - s.b);
  float e = uEps * (1. + uDel * cos(a));
  float de = -uEps * uJ * uDel * sin(a);
  o = vec4(e * e, e * de * g.x, e * de * g.y, 0.);
}`;

  const FS_PAS = H + `
uniform sampler2D uS, uQ;
uniform float uK, uBain, uRappel, uRappelSol, uFonte, uPas, uBruit, uDt;
uniform vec4 uBoite;          // liquide : centre.xy, demi-côtés.zw (cases) ; z = 0 : toute la grille
uniform float uCoin, uIsole;  // paroi isolante : elle garde la chaleur du liquide qui la touche
uniform vec3 uRadial;         // aiguilles : centre.xy (cases), z = 1 pour orienter chaque nouvelle case vers l'extérieur
uniform int uNE; uniform vec4 uEv[${N_EV}]; uniform vec4 uEv2[${N_EV}];
out vec4 o;
uint h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; return v.x; }
float hasard(ivec2 c, float k){ return float(h3(uvec3(uvec2(c), uint(k))) >> 8u) / 16777216.; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(uS, 0) - 1;
  #define S(dx,dy) texelFetch(uS, clamp(p + ivec2(dx,dy), ivec2(0), m), 0)
  #define Q(dx,dy) texelFetch(uQ, clamp(p + ivec2(dx,dy), ivec2(0), m), 0)
  vec4 c = S(0,0), L = S(-1,0), R = S(1,0), B = S(0,-1), Tn_ = S(0,1);
  vec4 LB = S(-1,-1), RB = S(1,-1), LT = S(-1,1), RT = S(1,1);
  vec4 q = Q(0,0), qL = Q(-1,0), qR = Q(1,0), qB = Q(0,-1), qT = Q(0,1);
  const float id2 = 1. / (${DX} * ${DX}), i2 = .5 / ${DX};
  float phi = c.r;
  vec2 gp = vec2(R.r - L.r, Tn_.r - B.r) * i2;
  // laplacien à neuf points : la grille carrée se voit moins sous la symétrie à six
  float lap = (4. * (L.r + R.r + B.r + Tn_.r) + LB.r + RB.r + LT.r + RT.r - 20. * phi) * id2 / 6.;
  float t1 = (qT.g - qB.g) * i2;
  float t2 = (qR.b - qL.b) * i2;
  float div = q.r * lap + (qR.r - qL.r) * i2 * gp.x + (qT.r - qB.r) * i2 * gp.y;
  float chal = (${ALPHA} / 3.14159265) * atan(${GAMMA}. * (${TF}. - c.g));
  float nz = uBruit * phi * (1. - phi) * (hasard(p, uPas) - .5);
  float pn = phi + (uDt / ${TAU_PF}) * (t1 - t2 + div + phi * (1. - phi) * (phi - .5 + chal) + nz);
  pn = clamp(pn, 0., 1.);
  float lapT = (4. * (L.g + R.g + B.g + Tn_.g) + LB.g + RB.g + LT.g + RT.g - 20. * c.g) * id2 / 6.;
  // au-dessus du point de fusion, la glace fond jusque dans sa masse
  if (uFonte > 0.) pn = max(0., pn - uFonte * max(0., c.g - ${TF}.02) * (.15 + 2.2 * hasard(p / 9, 11.) * hasard(p / 4, 12.) + .5 * hasard(p, 13.)));
  float T = c.g + uDt * lapT + uK * (pn - phi) + uDt * (uRappel + uRappelSol * smoothstep(.9, 1., phi)) * (uBain - c.g);
  float ori = c.b, born = c.a;
  // une case qui gèle prend l'orientation du voisin le plus avancé
  if (phi < .5){
    float mx = phi + .002;
    #define G(N) if (N.r > mx){ mx = N.r; ori = N.b; }
    G(L) G(R) G(B) G(Tn_) G(LB) G(RB) G(LT) G(RT)
    if (uRadial.z > .5 && mx > .02){
      // aiguilles : chaque case hérite de sa voisine et se redresse un peu vers le dehors du déclic : des gerbes naissent
      vec2 d = vec2(p) - uRadial.xy;
      float a = atan(d.y, d.x) + .9 * (hasard(p / 5, 3.) - .5);
      ori = atan(mix(sin(ori), sin(a), .16), mix(cos(ori), cos(a), .16));
    }
  }
  if (phi < .5 && pn >= .5) born = uPas;
  if (pn < .5 && born >= 0.) born = -1.;
  // germes, chaleur et froid venus des doigts
  vec2 x = gl_FragCoord.xy;
  for (int i = 0; i < ${N_EV}; i++){
    if (i >= uNE) break;
    vec4 e = uEv[i], e2 = uEv2[i];
    float d = length(x - e.xy);
    if (e2.x > .5){ if (d < e.z){ pn = 1.; ori = e.w; born = uPas; T = max(T, .45); } }
    else T += e2.y * exp(-d * d / (e.z * e.z));
  }
  if (uBoite.z > 0.){
    vec2 r = abs(x - uBoite.xy) - uBoite.zw + uCoin;
    float sd = length(max(r, 0.)) + min(max(r.x, r.y), 0.) - uCoin;
    if (sd > 0.){
      pn = 0.; born = -1.; T = uBain;
      if (uIsole > .5) T = texelFetch(uS, clamp(ivec2(x + (uBoite.xy - x) * min(1., (sd + 1.5) / max(1., length(uBoite.xy - x)))), ivec2(0), m), 0).g;
    }
  }
  o = vec4(pn, clamp(T, -3., 4.), ori, born);
}`;

  /* départ cuit : R = φ, G = T (de −1,2 à 1,2), B = âge (part des pas faits) */
  const FS_CUIT = H + `
uniform sampler2D uD; uniform vec2 uN; uniform float uPasD, uOri; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uN;
  vec4 v = texture(uD, uv), n = texelFetch(uD, ivec2(uv * vec2(textureSize(uD, 0))), 0);
  float phi = v.r;
  o = vec4(phi, v.g * 2.4 - 1.2, phi > .002 ? uOri : 0., phi >= .5 ? floor(n.b * uPasD + .5) : -1.);
}`;

  /* mesure : un texel de sortie résume un pavé de la grille (part solide, température moyenne) */
  const FS_MES = H + `
uniform sampler2D uS; uniform vec2 uN; uniform vec4 uBoite; uniform float uCoin; out vec4 o;
void main(){
  vec2 sz = vec2(textureSize(uS, 0));
  vec2 pav = sz / uN, o0 = floor(gl_FragCoord.xy) * pav;
  float s = 0., t = 0., n = 0., chaud = 0.;
  for (int j = 0; j < 6; j++) for (int i = 0; i < 6; i++){
    vec2 x = o0 + (vec2(i, j) + .5) / 6. * pav;
    if (uBoite.z > 0.){
      vec2 r = abs(x - uBoite.xy) - uBoite.zw + uCoin;
      if (length(max(r, 0.)) + min(max(r.x, r.y), 0.) - uCoin > 0.) continue;
    }
    vec4 v = texelFetch(uS, ivec2(x), 0);
    s += step(.5, v.r); t += v.g; n += 1.;
  }
  o = vec4(s / 36., t / 36., n / 36., 1.);
}`;

  /* C : contexte VGL ; o : { l, h (cases), boite?: {cx, cy, hx, hy, coin} } */
  function creer(C, o) {
    const l = o.l | 0, h = o.h | 0;
    const pQ = C.programme(null, FS_Q, 'cuve-q'), pP = C.programme(null, FS_PAS, 'cuve-pas'), pM = C.programme(null, FS_MES, 'cuve-mesure');
    if (CR.noyau && CR.noyau.ecart) C.programme(null, FS_CUIT, 'cuve-cuit');   // demandé d'avance avec les autres (voir cuit)
    let etat = C.double(l, h, { format: 'rgba32f', filtre: 'proche' });
    let q = C.cible(l, h, { format: 'rgba32f', filtre: 'proche' });
    const MX = 16, MY = 22;
    const mes = C.cible(MX, MY, { format: 'rgba32f', filtre: 'proche' });
    let demande = null, tampon = null;
    const oublier = () => { if (demande && demande.s) C.gl.deleteSync(demande.s); demande = null; };
    const bilan = (d) => {
      let s = 0, t = 0, n = 0;
      const k = d instanceof Uint8Array ? 1 / 255 : 1;
      for (let i = 0; i < d.length; i += 4) { s += d[i] * k; t += d[i + 1] * k; n += d[i + 2] * k; }
      return n > 0 ? { solide: s / n, T: t / n } : { solide: 0, T: p.bain };
    };
    const uEv = new Float32Array(N_EV * 4), uEv2 = new Float32Array(N_EV * 4);
    const p = { rappelSol: 0, isole: 0, symetrie: 6, delta: 0.04, K: 1.6, eps: 0.01, dt: 0.0002, bain: 0, rappel: 0.03, fonte: 0, bruit: 0.01, radial: null };
    const boite = o.boite ? [o.boite.cx, o.boite.cy, o.boite.hx, o.boite.hy] : [0, 0, 0, 0];
    const coin = o.boite ? o.boite.coin : 0;
    const S = {
      l, h, p, pas: 0, evenements: [], curseur: 0,
      get etat() { return etat.lire; },
      /* eau neuve : tout liquide, à la température du bain */
      vider(T0) {
        const d = new Float32Array(l * h * 4);
        for (let i = 0; i < l * h; i++) { d[i * 4 + 1] = T0; d[i * 4 + 3] = -1; }
        for (const c of [etat.lire, etat.ecrire]) C.envoyer({ t: c.t, w: l, h, format: c.format }, d);
        oublier(); S.pas = 0; S.evenements.length = 0; S.curseur = 0;
      },
      /* un départ calculé d'avance (image), à la place de pas calculés sur l'appareil */
      cuit(tex, pas, ori) {
        const pc = C.programme(null, FS_CUIT, 'cuve-cuit');
        for (let i = 0; i < 2; i++) C.passe(pc, etat, { uD: tex, uN: [l, h], uPasD: pas, uOri: ori });
        C.liberer(pc);
        oublier(); S.pas = pas;
      },
      /* e : { r (cases), x, y, ori, germe: true } ou { x, y, r, chaleur } ; daté du prochain pas */
      evenement(e) { e.s = S.pas; S.evenements.push(e); },
      avancer(n) {
        for (let i = 0; i < n; i++) {
          const ev = S.evenements;
          let ne = 0;
          while (S.curseur < ev.length && ev[S.curseur].s <= S.pas && ne < N_EV) {
            const e = ev[S.curseur++];
            uEv.set([e.x, e.y, e.r, e.ori || 0], ne * 4);
            uEv2.set([e.germe ? 1 : 0, e.chaleur || 0, 0, 0], ne * 4);
            ne++;
          }
          C.passe(pQ, q, { uS: etat.lire, uJ: p.symetrie, uDel: p.delta, uEps: p.eps });
          C.passe(pP, etat, {
            uS: etat.lire, uQ: q, uK: p.K, uBain: p.bain, uRappel: p.rappel, uRappelSol: p.rappelSol, uFonte: p.fonte, uPas: S.pas, uBruit: p.bruit, uDt: p.dt,
            uBoite: boite, uCoin: coin, uIsole: p.isole, uRadial: p.radial ? [p.radial[0], p.radial[1], 1] : [0, 0, 0],
            uNE: ne, uEv, uEv2,
          });
          S.pas++;
        }
      },
      /* part solide et température moyenne (lecture d'une petite cible : à espacer) */
      mesurer() {
        C.passe(pM, mes, { uS: etat.lire, uN: [MX, MY], uBoite: boite, uCoin: coin });
        return bilan(C.lire(mes));
      },
      /* la même, sans attendre la carte : demandée à une image, rendue quelques images plus tard (null d'ici là ; à la dixième demande, on attend) */
      mesurerBientot() {
        const gl = C.gl; if (gl.isContextLost()) { demande = null; return null; }
        if (!demande) {
          C.passe(pM, mes, { uS: etat.lire, uN: [MX, MY], uBoite: boite, uCoin: coin });
          const reel = !(mes.format && /8/.test(mes.format)), o = mes.w * mes.h * 4 * (reel ? 4 : 1);
          if (!tampon) { tampon = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.bufferData(gl.PIXEL_PACK_BUFFER, o, gl.STREAM_READ); } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon);
          gl.bindFramebuffer(gl.FRAMEBUFFER, mes.f); gl.readPixels(0, 0, mes.w, mes.h, gl.RGBA, reel ? gl.FLOAT : gl.UNSIGNED_BYTE, 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          demande = { s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), n: 0, d: reel ? new Float32Array(o / 4) : new Uint8Array(o) }; gl.flush(); return null;
        }
        if (demande.s && gl.getSyncParameter(demande.s, gl.SYNC_STATUS) !== gl.SIGNALED && ++demande.n < 10) return null;
        const d = demande.d; if (demande.s) gl.deleteSync(demande.s); demande = null;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        return bilan(d);
      },
      /* une case : { phi, T, ori, ne } */
      sonder(x, y) {
        const d = C.lire(etat.lire, Math.max(0, Math.min(l - 1, x | 0)), Math.max(0, Math.min(h - 1, y | 0)), 1, 1);
        return { phi: d[0], T: d[1], ori: d[2], ne: d[3] };
      },
      lireTout() { return C.lire(etat.lire); },
      liberer() { C.liberer(etat); C.liberer(q); C.liberer(mes); C.liberer(pQ); C.liberer(pP); C.liberer(pM); },
    };
    return S;
  }

  CR.cuveSim = { creer, TF };
})(window.CR);
