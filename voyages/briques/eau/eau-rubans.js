/* Voyages — L'Eau : les rubans des vagues qui déferlent (global EAU_RUBANS). Brique du rendu (B).
   Méthode de Thürey, Müller-Fischer, Schirm et Gross (« Real-time breaking waves for shallow water simulations », 2007) :
   là où le noyau dit « ça déferle », on pose sur la surface un ruban maillé dont la section est un profil de vague
   (EAU_PROFILS), mis à l'échelle de la hauteur H et réglé par l'âge local du déferlement. L'âge court le long de la crête
   (le « peel ») : à un bout l'épaule encore lisse, au milieu le tube, à l'autre bout l'écume qui roule.
   - Chaque colonne du ruban suit un point de crête (LAMES, CONTRAT.md § 3) : position, direction, H, âge. Le prototype P0
     fabrique ces crêtes lui-même (`lamesP0`) : une houle de période T dont la crête oblique franchit le bord du récif ;
     le point de déferlement court le long de la crête à c / sin θ, exactement comme sur un récif réel.
   - Le corps du ruban (arrière, face, paroi du tube) est dessiné d'abord ; la lèvre ensuite, en lisant l'image déjà faite
     (on voit la paroi du tube ou le ciel à travers la lèvre, assombris et teintés selon son épaisseur).
   - La mer n'est pas dessinée dans le couloir du ruban (`dansCouloir` dans eau-rendu.js) ; les bouts du profil sont au repos
     (ζ = 0) et partagent l'éclairage de la mer : pas de couture.
   - L'écume du ruban suit l'âge : franges à la pointe de la lèvre, nappe à l'impact, rouleau du ressaut, traînées au dos.
   Dépend de : gl/gl.js, eau-profils.js, le GLSL commun d'eau-rendu.js (passé à `creer`). Écrit pour Voyages (GPL-3.0).

   const RB = EAU_RUBANS.creer(C, { GLSL })
   RB.lamesP0(vague, t, fondY) → LAMES_P0 { inst: [ { k, tRef, Ppk, a, d, c, l0, l1, x, z, H, age, h } ], table, NV }
   RB.uniformesMer(lames)      // couloirs et écume de passage, pour la mer
   RB.dessiner(U, lames, 'corps' | 'levre') */
(function () {
  'use strict';

  const NV = 168;                 // colonnes le long de la crête
  const MAXR = 4;                 // rubans dessinés au plus (les plus hautes lames du noyau)
  const L0 = -105, L1 = 105;      // étendue du ruban le long de la crête (m, autour du pic)

  function creer(C, opts) {
    const gl = C.gl;
    const TAB = EAU_PROFILS.tables();          // toutes les familles empilées (plongeant, grande)
    const NF = TAB.familles.length;
    const NS = TAB.NS, NA = TAB.NA, B = TAB.bornes, R = TAB.reperes;
    const jDe = (s) => Math.round(s * (NS - 1));
    // la lèvre : du dessus de la lèvre (point 5) au haut de la paroi (point 10)
    const jL0 = jDe(B[5]), jL1 = jDe(B[10]);

    const VS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform mat4 uVP; uniform sampler2D uProfil, uCrete, uBruit, uChamps; uniform int uK; uniform float uT, uNoyau, uDl; uniform vec4 uDom; uniform vec2 uDomN;   // uDl : pas entre deux colonnes le long de la crête (m)
out vec3 vP, vN; out vec4 vD; out vec3 vL; out float vW;
` + (opts.CHAMPS || '') + `
const int NV = ${NV}, NS = ${NS};
const float A0 = ${TAB.AGE0.toFixed(4)}, A1 = ${TAB.AGE1.toFixed(4)}, NA = ${NA}.;
const float SP = ${R.pointe.toFixed(5)}, SC = ${R.crete.toFixed(5)}, SCR = ${R.creux.toFixed(5)}, SB2 = ${B[2].toFixed(5)}, SF1 = ${B[13].toFixed(5)};
float gFam = 0.;   // famille de profils de la colonne (0 plongeant, 1 grosse vague)
float gW = 1.;     // poids du ruban le long de la crête (0 aux bouts : la surface du noyau)
vec4 profil(int j, float age){
  float v = (gFam * NA + clamp((age - A0) / (A1 - A0), 0., 1.) * (NA - 1.) + .5) / (NA * ${NF}.);
  return texture(uProfil, vec2((float(j) + .5) / float(NS), v));
}
vec3 pos(int i, int j, out vec4 pr, out vec4 c1){
  i = clamp(i, 0, NV - 1); j = clamp(j, 0, NS - 1);
  vec4 c0 = texelFetch(uCrete, ivec2(i, uK * 2), 0); c1 = texelFetch(uCrete, ivec2(i, uK * 2 + 1), 0);
  gFam = floor(c1.w * .5 + .001); gW = clamp(c1.w - 2. * gFam, 0., 1.);
  pr = profil(j, c1.y);
  // la lèvre n'est jamais une règle : sa pointe avance et recule un peu le long de la crête
  float s = float(j) / float(NS - 1);
  float w = exp(-pow((s - SP) / .07, 2.)) * smoothstep(.15, .45, c1.y) * (1. - smoothstep(.6, .85, c1.y));
  float l = float(i) * uDl;
  pr.x += (texture(uBruit, vec2(l / 9., .37)).r - .5) * .22 * w + (texture(uBruit, vec2(l / 2.7, .71)).g - .5) * .07 * w;
  // le rouleau d'écume n'est pas lisse : des bosses qui roulent vers l'avant
  float rb = smoothstep(.8, 1., c1.y) * smoothstep(SC - .06, SC, s) * (1. - smoothstep(SCR - .02, SCR + .06, s));
  pr.y += (texture(uBruit, vec2(l / 2.3, s * 7. - uT * .5)).r - .45) * .16 * rb + (texture(uBruit, vec2(l / .9, s * 19. - uT * .9)).g - .5) * .05 * rb;
  vec3 P = vec3(c0.x, 0., c0.y) + vec3(c0.z, 0., c0.w) * pr.x * c1.x;
  // aux bouts du profil, le ruban rejoint la surface du noyau (η) : pas de marche au bord du couloir
  float wMid = smoothstep(0., SB2, s) * (1. - smoothstep(SF1, 1., s));
  P.y = mix(champEta(P.xz), pr.y * c1.x, wMid * (uNoyau > .5 ? gW : 1.));
  return P;
}
void main(){
  int i = gl_VertexID % NV, j = gl_VertexID / NV;
  vec4 pr, c1, q, cq;
  vec3 P = pos(i, j, pr, c1);
  vec3 Ts = pos(i, j + 1, q, cq) - pos(i, j - 1, q, cq);
  vec3 Tl = pos(i + 1, j, q, cq) - pos(i - 1, j, q, cq);
  vec4 c0 = texelFetch(uCrete, ivec2(i, uK * 2), 0);
  vec3 d = vec3(c0.z, 0., c0.w);
  vec3 n2 = d * (-Ts.y) + vec3(0., 1., 0.) * dot(Ts, d);
  vec3 n = cross(Tl, Ts);
  if (dot(n, n) < 1e-10) n = n2;
  if (dot(n, n2) < 0.) n = -n;
  if (dot(n, n) < 1e-10) n = vec3(0., 1., 0.);
  vP = P; vN = normalize(n); vW = uNoyau > .5 ? gW : 1.;
  float s = float(j) / float(NS - 1);
  vD = vec4(min(pr.z * c1.x, 60.), pr.w, s, c1.y);
  vL = vec3(float(i) * uDl, s * 14. * max(c1.x, .3), c1.x);
  gl_Position = uVP * vec4(P, 1.);
}`;

    const FS = (levre) => opts.GLSL + `
#define LEVRE ${levre ? 1 : 0}
uniform sampler2D uCopie; uniform vec2 uEcran;
in vec3 vP, vN; in vec4 vD; in vec3 vL; in float vW; out vec4 o;
// bosses de l'écume épaisse : bruit de valeur lu sur trois plans (selon la normale), qui roule lentement
float bosse(vec3 P, vec3 an){
  vec3 Q = P / 1.6 + vec3(0., uT * .25, 0.);
  float a = texture(uBruit, Q.zy * .5).r, b = texture(uBruit, Q.xy * .5 + .31).r, c2 = texture(uBruit, Q.xz * .5 + .67).r;
  float g = texture(uBruit, Q.zy * 1.6).b * an.x + texture(uBruit, Q.xy * 1.6 + .2).b * an.z + texture(uBruit, Q.xz * 1.6 + .5).b * an.y;
  return (a * an.x + b * an.z + c2 * an.y) * .75 + g * .25;
}
const float SC = ${R.crete.toFixed(5)}, SP = ${R.pointe.toFixed(5)}, SD = ${R.dessous.toFixed(5)}, SPA = ${R.paroi.toFixed(5)}, SCR = ${R.creux.toFixed(5)};
const float SB1 = ${B[1].toFixed(5)}, SB2 = ${B[2].toFixed(5)}, SF1 = ${B[13].toFixed(5)}, SF2 = ${B[14].toFixed(5)};
void main(){
  vec3 P = vP; vec3 n = normalize(vN);
  vec3 dv = uCamP - P; float dist = length(dv); vec3 V = dv / dist;
  float s = vD.z, age = vD.w, H = vL.z, ouv = mix(.3, 1., vD.y);
  // détail de la face : stries du flux qui monte la face, rides du vent ; plus doux dans la lèvre (vent de terre : face lisse)
  vec2 w = vec2(vL.x, vL.y);
  vec2 st = (texture(uBruit, w / vec2(3.1, 9.) + vec2(0., uT * .05)).rg - .5) * .2;
  vec2 rd = (texture(uBruit, P.xz / 4.3 + vec2(uT * .02, -uT * .03)).ba - .5) * .12;
  vec3 tl = normalize(vec3(n.z, 0., -n.x) + 1e-5), ts = normalize(cross(n, tl));
  float lisse = mix(1., .45, smoothstep(SC - .04, SC + .02, s) * (1. - smoothstep(SC + .02, SP - .05, s)) * (1. - smoothstep(SPA, SCR, s)));
  // là où la lèvre existe (pas sur l'épaule encore lisse), elle est remuée : surface rugueuse, reflets brouillés
  float lev = smoothstep(.12, .4, age) * smoothstep(SC - .02, SC + .04, s);
#if LEVRE
  lisse = mix(lisse, 1.2, lev);
  vec2 tb = (texture(uBruit, w / vec2(1.3, 2.1) + vec2(uT * .11, -uT * .07)).rg - .5) * .18 * lev;
  st += tb;
#endif
  n = normalize(n + (tl * (st.x + rd.x) + ts * (st.y * 1.6 + rd.y)) * lisse);
  if (dot(n, V) < .02) n = normalize(n + V * (.02 - dot(n, V)));
  float s2 = .0016 + .004 * uVent.x / 8. * lisse;
  // les bouts plats du profil sont la mer : même normale, même rugosité, même écume (aucune couture au bord du couloir)
  float wMer = max(max((1. - smoothstep(SB1, SB2, s)) + smoothstep(SF1, SF2, s), 1. - smoothstep(.15, .5, H)), 1. - smoothstep(.05, .6, vW));
  wMer = clamp(wMer, 0., 1.);
  float pied = dist * uPix / max(V.y, .015);
  if (wMer > 0.){
    float s2m; vec2 gm = penteSurface(P.xz, pied, max(.3, P.y - fondY(P.xz)), s2m);
    n = normalize(mix(n, normalize(vec3(-gm.x, 1., -gm.y)), wMer)); s2 = mix(s2, s2m, wMer);
  }
  gCorps = 1. - wMer;
  gPied = clamp(1. - P.y / max(H, .3), 0., 1.);
#if LEVRE
  s2 = mix(s2, .03 + .04 * smoothstep(.3, .8, age), lev);
#endif
  // l'épaisseur : celle du profil, bornée par le fond sous le point
  float ep = min(vD.x, max(.05, P.y - fondY(P.xz)) / max(.25, -n.y + 1.));
  // là où le ruban est redevenu la mer (bouts fondus dans η), c'est une eau profonde, pas une tranche mince vue en transparence
  ep = mix(ep, max(ep, max(.3, P.y - fondY(P.xz)) * 4.), wMer);
#if LEVRE
  // la lèvre est une eau chargée de bulles et plus épaisse qu'un trait : elle diffuse davantage
  ep = ep * 1.8 + .12 * H;
#endif
  float tr;
  // l'eau qui déferle est brassée : des bulles diffusent la lumière (la lèvre n'est jamais du verre)
  gBulles = mix(.02, .12, smoothstep(SC - .06, SP, s) * (1. - smoothstep(SPA, SCR, s))) * smoothstep(-.3, .3, age) + .6 * smoothstep(.7, 1.1, age);
#if LEVRE
  vec3 nv = normalize((uVP * vec4(n, 0.)).xyz);
  vec2 dec = nv.xy * mix(.01, .02, lev) * clamp(ep / max(H * .1, .05), .3, 1.6);
  vec3 der = texture(uCopie, clamp(gl_FragCoord.xy / uEcran + dec, .001, .999)).rgb / max(uExpo, 1e-4);
#else
  vec3 der = derriereVue(-V);
#endif
  vec3 c = eauOmbrer(P, n, V, ep, ouv, s2, der, tr);
  // écume du ruban
  float nb = texture(uBruit, vec2(vL.x / 11., .13)).r;
  float a2 = age + (nb - .5) * .08;
  float q = 0., fa = 0., trn = 0.;
  // franges à la pointe de la lèvre (le jet se défait en ligaments)
  float kH = clamp(2.6 / max(H, .3), .22, 1.);   // franges et plume : une largeur en mètres, pas en fraction du profil
  q = max(q, .75 * exp(-pow((s - SP) / (.035 * kH), 2.)) * smoothstep(.22, .45, a2) * (1. - smoothstep(.8, .95, a2)));
  // impact : la nappe blanche part de la pointe et de la paroi, gagne la lèvre (rebond) puis avance devant la vague
  float avant = SCR + .02 + .12 * smoothstep(.75, 1.3, a2);
  float qi = smoothstep(.6, .78, a2) * smoothstep(SP - .12, SP - .03, s) * (1. - smoothstep(avant, avant + .04, s));
  qi = max(qi, smoothstep(.68, .9, a2) * smoothstep(SC - .02, SC + .06, s) * (1. - smoothstep(avant, avant + .04, s)));
  // ressaut : le rouleau d'écume
  qi = max(qi, smoothstep(.9, 1.05, a2) * smoothstep(SC - .04, SC, s) * (1. - smoothstep(avant, avant + .04, s)));
  // les traînées laissées sur le dos
  float back = .65 * smoothstep(.95, 1.25, a2) * smoothstep(SC - .3, SC - .02, s) * (1. - smoothstep(SC - .02, SC + .01, s));
  if (back > q){ q = back; trn = .8; }
  // plume au sommet avant le déferlement (vent de terre)
  q = max(q, .3 * uVent.x / 8. * exp(-pow((s - SC) / (.02 * kH), 2.)) * smoothstep(-.4, -.05, a2) * (1. - smoothstep(.15, .35, a2)));
  q *= .8 + .4 * nb;
  qi *= 1. - wMer;
  fa = clamp((a2 - .75) / 1.1, 0., 1.);
  // l'écume laissée par les ressauts précédents, comme sur la mer autour
  vec2 ef = ecumeIci(P.xz);
  float covM = ef.x > .015 ? ecumeMotif(P.xz, ef.x, ef.y, 0., uOndeD) * wMer : 0.;
  if (covM > 0.) c = mix(c, ecumeLumiere(n, 1., 1.) * (.65 + .4 * covM), covM * (.5 + .4 * smoothstep(.2, .9, covM)));
  q *= 1. - wMer * .7;
  // écume fine (franges, traînées, plume) : le motif, aux bords qui s'effilochent
  float cov = q > .01 ? smoothstep(.18, .55, ecumeMotif(w * vec2(1., .8), q, fa, trn, vec2(0., 1.))) : 0.;
  // écume fraîche de l'impact et du rouleau : blanche, opaque, mate ; un volume de grosses bosses en coordonnées du monde
  // (triplanaire : aucune texture étirée sur le ruban, donc aucune strie), qui roulent vers l'avant, ombrées doucement
  float plein = smoothstep(.25, .6, qi);
  cov = max(cov * (1. - plein), plein * smoothstep(-.2, .15, qi - .25 + (texture(uBruit, P.xz / 3.1 + P.y * .2).g - .5) * .5));
  if (cov > .003){
    vec3 an = abs(n); an = an * an; an = an * an; an /= an.x + an.y + an.z;   // poids triplanaires resserrés : pas de projection étirée
    float b0 = bosse(P, an), bx = bosse(P + tl * .18, an), by = bosse(P + ts * .18, an);
    // l'écume diffuse dans son volume : sa lumière dépend peu de la normale fine du ruban (dont les plis feraient des traits)
    vec3 nf = normalize(normalize(n + V * .7 + vec3(0., .5, 0.)) - (tl * (bx - b0) + ts * (by - b0)) * 3.2);
    float ao = mix(.74, 1.05, smoothstep(.3, .75, b0));
    // l'écume au soleil est d'un blanc mat ; à l'ombre (dans le tube, sous le soleil rasant) d'un gris doux, jamais métallique
    c = mix(c, ecumeLumiere(nf, ouv, 1.) * ao, cov);
  }
  c = mix(c, uCielHor, (1. - exp(-dist / 14000.)) * .7);
  if (any(isnan(c)) || any(isinf(c))) c = uCielHor * .2;
  o = vec4(max(c, vec3(0.)) * uExpo, 1.);
}`;

    let P = {}, tP = null, tC = null, vao = null, eb = null, nCorps = 0, nLevre = 0, offLevre = 0;
    const donnees = new Float32Array(NV * 2 * MAXR * 4);

    function init() {
      P = { corps: C.programme(VS, FS(false), 'eau ruban corps'), levre: C.programme(VS, FS(true), 'eau ruban lèvre') };
      tP = C.texture(NS, NA * NF, { format: 'rgba16f', donnees: TAB.data });
      tC = C.texture(NV, 2 * MAXR, { format: 'rgba32f', filtre: 'proche', donnees: donnees });
      const corps = [], levre = [];
      for (let j = 0; j < NS - 1; j++) for (let i = 0; i < NV - 1; i++) {
        const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1;
        const L = (j >= jL0 && j < jL1) ? levre : corps;
        L.push(a, c, b, b, c, d);
      }
      nCorps = corps.length; nLevre = levre.length; offLevre = nCorps * 4;
      const idx = new Uint32Array(nCorps + nLevre); idx.set(corps); idx.set(levre, nCorps);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
    init();

    /* ── crêtes synthétiques (P0) ── */
    let cleTau = '', tau = new Float64Array(NV), jit = new Float64Array(NV);
    function lamesP0(vg, t, fondY) {
      const th = vg.angle * Math.PI / 180;
      const a = [Math.cos(th), Math.sin(th)], d = [Math.sin(th), -Math.cos(th)];
      const bord = (X) => 34 + 5 * Math.exp(-Math.pow((X - vg.xPic) / 15, 2)) + 1.2 * Math.sin(X * 0.05 + 1);
      const Ppk = [vg.xPic, bord(vg.xPic) + vg.marge];
      const cle = [vg.angle, vg.c, vg.marge, vg.xPic].join(':');
      if (cle !== cleTau) {
        cleTau = cle;
        // τ(l) : instant (relatif) où la crête franchit le bord du récif à l'abscisse l
        for (let i = 0; i < NV; i++) {
          const l = L0 + (L1 - L0) * i / (NV - 1);
          let lo = -60, hi = 60;
          for (let it = 0; it < 40; it++) {
            const m = (lo + hi) / 2, x = Ppk[0] + a[0] * l + d[0] * vg.c * m, z = Ppk[1] + a[1] * l + d[1] * vg.c * m;
            if (z - (bord(x) + vg.marge) > 0) lo = m; else hi = m;
          }
          tau[i] = (lo + hi) / 2;
          jit[i] = Math.sin(l * 0.11 + 2) * 0.012;
        }
      }
      const T = vg.T, decal = 6;
      const n = Math.floor((t - decal) / T);
      const inst = [];
      for (let k = 0; k < 3; k++) {
        const tRef = decal + (n + k - 1) * T;
        const x = new Float32Array(NV), z = new Float32Array(NV), Hh = new Float32Array(NV), age = new Float32Array(NV), h = new Float32Array(NV);
        for (let i = 0; i < NV; i++) {
          const l = L0 + (L1 - L0) * i / (NV - 1);
          const dt = t - tRef;
          x[i] = Ppk[0] + a[0] * l + d[0] * vg.c * dt; z[i] = Ppk[1] + a[1] * l + d[1] * vg.c * dt;
          const ag = (dt - tau[i]) / vg.Tb + jit[i];
          age[i] = ag;
          const env = (0.62 + 0.38 * Math.exp(-Math.pow(l / 45, 2))) * sm(L0, L0 + 22, l) * sm(L1, L1 - 22, l);
          const grow = 0.42 + 0.58 * sm(-2.4, 0, ag);
          const decay = ag > 1 ? Math.exp(-(ag - 1) * 0.5) : 1;
          const lagon = sm(3, 16, z[i]);
          Hh[i] = vg.H * env * grow * decay * lagon;
          h[i] = -fondY(x[i], z[i], vg.xPic);
        }
        inst.push({ k: k - 1, tRef, Ppk, a, d, c: vg.c, l0: L0, l1: L1, x, z, H: Hh, age, h, dx: new Float32Array(NV).fill(d[0]), dz: new Float32Array(NV).fill(d[1]), Tb: vg.Tb, dl: (L1 - L0) / (NV - 1) });
      }
      // texture des crêtes : les deux vagues dessinées (la vague du moment, la suivante)
      for (let r = 0; r < 2; r++) {
        const I = inst[r + 1];
        for (let i = 0; i < NV; i++) {
          const o0 = ((r * 2) * NV + i) * 4, o1 = ((r * 2 + 1) * NV + i) * 4;
          donnees[o0] = I.x[i]; donnees[o0 + 1] = I.z[i]; donnees[o0 + 2] = d[0]; donnees[o0 + 3] = d[1];
          donnees[o1] = I.H[i]; donnees[o1 + 1] = Math.max(TAB.AGE0, Math.min(TAB.AGE1, I.age[i])); donnees[o1 + 2] = I.h[i]; donnees[o1 + 3] = 0.999;
        }
      }
      C.envoyer(tC, donnees);
      return { inst, dessinees: [inst[1], inst[2]], table: TAB.parFamille[0], NV, vague: vg, d, a };
    }
    const sm = (e0, e1, x) => { const u = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };

    /* ── les crêtes du noyau (LAMES, CONTRAT.md § 3) ── */
    let masque = null, tM = null, mN = '';
    const AGE_S = (H) => 2.7 * Math.sqrt(Math.max(H, 0.4) / 2.2);   // durée du déferlement plongeant (âge 0 → 1) pour une hauteur H
    // Une seule vague en ruban : la crête dominante qui casse (celle que la caméra cadre) ; les autres restent dans η avec leur écume.
    // Le ruban court sur toute la crête ; ses deux bouts (35 % de chaque côté) se fondent dans η : âge ramené au repos,
    // hauteur prise à la surface du noyau (poids wL, transmis au shader dans la 4e composante : famille·2 + wL).
    // Hauteur et âge sont lissés dans le temps ; un changement de crête se fait par fondu (wRub), jamais par saut.
    const suivi = { id: null, wRub: 0, cols: null, perdu: 0 };
    function choisirLame(lames, idPref) {
      const ok = (l) => l && l.points && l.points.length >= 3;
      const ageMax = (l) => l.points.reduce((m, p) => Math.max(m, p.H || 0), 0);
      const casse = (l) => l.points.some((p) => { const a = (p.age != null ? p.age : l.age) / AGE_S(p.H); return a > -0.5 && a < 2; });
      let L = (lames || []).find((l) => ok(l) && l.id === idPref && casse(l));
      if (!L) L = (lames || []).find((l) => ok(l) && l.id === suivi.id && casse(l));
      if (!L) { let hb = 0; for (const l of lames || []) if (ok(l) && casse(l)) { const h = ageMax(l); if (h > hb) { hb = h; L = l; } } }
      return L || null;
    }
    function colonnes(l) {
      const pts = l.points, n = pts.length, cum = [0];
      for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      const len = cum[n - 1] || 1;
      const o = { x: new Float32Array(NV), z: new Float32Array(NV), H: new Float32Array(NV), age: new Float32Array(NV), h: new Float32Array(NV), dx: new Float32Array(NV), dz: new Float32Array(NV), w: new Float32Array(NV), len, c: 0, Tb: 0 };
      let k = 0;
      for (let i = 0; i < NV; i++) {
        const u = i / (NV - 1), sv = u * len;
        while (k < n - 2 && cum[k + 1] < sv) k++;
        const f = Math.min(1, Math.max(0, (sv - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k])));
        const A = pts[k], Bp = pts[k + 1], lerp = (a, b) => a + (b - a) * f;
        o.x[i] = lerp(A.x, Bp.x); o.z[i] = lerp(A.y, Bp.y);
        const ddx = lerp(A.dirX, Bp.dirX), ddz = lerp(A.dirY, Bp.dirY), dl = Math.hypot(ddx, ddz) || 1; o.dx[i] = ddx / dl; o.dz[i] = ddz / dl;
        const Hp = lerp(A.H, Bp.H), Tb = AGE_S(Hp);
        o.H[i] = Hp; o.h[i] = lerp(A.h, Bp.h);
        let a = (A.age != null ? lerp(A.age, Bp.age) : l.age) / Tb;
        if (l.famille === 'ressaut') a = Math.min(1.25, Math.max(a, 1.0));
        // déversant : pas de tube ; la crête s'arrondit en un rouleau d'écume plafonné (âge 0,9 → 1,15), jamais un pavé
        else if (l.famille === 'deversant' && a > -0.1) a = 0.9 + 0.25 * sm(0, 1.5, a);
        else if (l.famille === 'sage' || l.famille === 'gonflant') a = Math.min(a, -0.05);
        o.age[i] = Math.min(a, 1.45);
        o.w[i] = sm(0, 0.35, u) * sm(1, 0.65, u);
        o.c += lerp(A.c || 5, Bp.c || 5) / NV; o.Tb += Tb / NV;
      }
      return o;
    }
    function lamesNoyau(lames, ch, idPref, dt) {
      dt = Math.min(0.1, Math.max(0.001, dt || 0.016));
      const nx = ch.nx, ny = ch.ny, dxc = ch.dx, ox = ch.origine ? ch.origine.x : 0, oy = ch.origine ? ch.origine.y : 0;
      if (mN !== nx + 'x' + ny) { mN = nx + 'x' + ny; masque = new Uint8Array(nx * ny); if (tM) C.liberer(tM); tM = C.texture(nx, ny, { format: 'r8', donnees: masque }); }
      masque.fill(0);
      const L = choisirLame(lames, idPref);
      if (L && L.id !== suivi.id) {
        // nouvelle crête : on éteint l'ancienne d'abord, puis on allume la nouvelle
        if (suivi.wRub > 0.05 && suivi.cols) suivi.wRub = Math.max(0, suivi.wRub - dt * 2.5);
        else { suivi.id = L.id; suivi.cols = colonnes(L); suivi.wRub = 0; }
      } else if (L) {
        const nv = colonnes(L), S = suivi.cols, kH = 1 - Math.exp(-dt * 3), kA = 1 - Math.exp(-dt * 5);
        for (let i = 0; i < NV; i++) {
          // la position suit le noyau (la crête avance de c·dt entre deux pas du noyau) ; H et l'âge glissent
          S.x[i] = nv.x[i]; S.z[i] = nv.z[i]; S.dx[i] = nv.dx[i]; S.dz[i] = nv.dz[i]; S.h[i] = nv.h[i]; S.w[i] = nv.w[i];
          S.H[i] += (nv.H[i] - S.H[i]) * kH;
          S.age[i] = S.age[i] + dt / Math.max(0.5, nv.Tb) + (nv.age[i] - S.age[i] - dt / Math.max(0.5, nv.Tb)) * kA;
        }
        S.c = nv.c; S.Tb = nv.Tb; S.len = nv.len;
        suivi.wRub = Math.min(1, suivi.wRub + dt * 1.25); suivi.perdu = 0;
      } else if (suivi.cols) {
        suivi.wRub = Math.max(0, suivi.wRub - dt * 1.5);
        if (suivi.wRub <= 0) { suivi.cols = null; suivi.id = null; }
      }
      const dessinees = [];
      const S = suivi.cols;
      if (S && suivi.wRub > 0) {
        const wr = sm(0, 1, suivi.wRub);
        for (let i = 0; i < NV; i++) {
          if (S.w[i] * wr < 0.01) continue;
          const H5 = 4.7 * S.H[i]; if (H5 < dxc * 0.5) continue;
          for (let e = -H5; e <= H5; e += dxc * 0.5) {
            const qx = S.x[i] + S.dx[i] * e, qz = S.z[i] + S.dz[i] * e;
            const ix = Math.floor((qx - ox) / dxc), iy = Math.floor((qz - oy) / dxc);
            if (ix >= 0 && iy >= 0 && ix < nx && iy < ny) masque[iy * nx + ix] = 255;
          }
        }
        const hMax = S.H.reduce((m, v) => Math.max(m, v), 0), fam = hMax > 6 ? 1 : 0;
        const ageE = new Float32Array(NV), wE = new Float32Array(NV);
        for (let i = 0; i < NV; i++) { wE[i] = Math.min(0.999, S.w[i] * wr); ageE[i] = -0.7 + (S.age[i] + 0.7) * wE[i]; }
        dessinees.push({ k: 0, id: suivi.id, x: S.x, z: S.z, H: S.H, age: ageE, w: wE, h: S.h, dx: S.dx, dz: S.dz, c: S.c, Tb: S.Tb, dl: S.len / (NV - 1), famille: L ? L.famille : '', fam, table: TAB.parFamille[fam] });
        for (let i = 0; i < NV; i++) {
          const o0 = i * 4, o1 = (NV + i) * 4;
          donnees[o0] = S.x[i]; donnees[o0 + 1] = S.z[i]; donnees[o0 + 2] = S.dx[i]; donnees[o0 + 3] = S.dz[i];
          donnees[o1] = S.H[i]; donnees[o1 + 1] = Math.max(TAB.AGE0, Math.min(TAB.AGE1, ageE[i])); donnees[o1 + 2] = S.h[i]; donnees[o1 + 3] = fam * 2 + wE[i];
        }
      }
      C.envoyer(tC, donnees); C.envoyer(tM, masque);
      return { inst: dessinees, dessinees, table: TAB.parFamille[0], NV, noyau: true, d: [0, -1], a: [1, 0], id: suivi.id };
    }

    /* ── MODE RÉALISATEUR ──
       Le noyau ne pilote plus la géométrie image par image : il donne les STATISTIQUES du lieu, mesurées en continu sur la zone
       `cadre.y` (hauteur au déferlement, famille, ξ, vitesse du peel et son sens, direction, célérité, période entre séries,
       position de la casse). Le réalisateur en tire des vagues héros façon P0 : un ruban propre par vague, qui naît, se creuse,
       se jette et déroule le long de la crête, au rythme des séries. Modeler le fond change les statistiques, donc les vagues. */
    function statistiques() {
      const ev = [], vus = new Map();
      let tPrec = null;
      const med = (a) => { if (!a.length) return 0; const b = a.slice().sort((u, v) => u - v); return b[b.length >> 1]; };
      function maj(lames, lieu, t) {
        const cy = lieu && lieu.cadre && lieu.cadre.y ? lieu.cadre.y : [-1e9, 1e9];
        for (const l of lames || []) {
          if (!l.points || l.points.length < 3 || vus.has(l.id)) continue;
          // la première fois que la crête casse dans le cadre : un « événement »
          let best = -1, hb = 0;
          l.points.forEach((p, i) => { const a = (p.age != null ? p.age : l.age) / AGE_S(p.H); if (a > -0.1 && a < 0.8 && p.y > cy[0] && p.y < cy[1] && p.H > hb) { hb = p.H; best = i; } });
          if (best < 0) continue;
          vus.set(l.id, t);
          const p = l.points[best], q = l.points[Math.min(l.points.length - 1, best + 1)], o = l.points[Math.max(0, best - 1)];
          const ux = q.x - o.x, uy = q.y - o.y, ul = Math.hypot(ux, uy) || 1;
          ev.push({ t, H: p.H, x: p.x, y: p.y, dx: p.dirX || 0, dy: p.dirY || -1, c: p.c || Math.sqrt(9.81 * 1.6 * p.H),
            pv: [(p.peel || 0) * ux / ul, (p.peel || 0) * uy / ul], fam: l.famille, xi: l.xi || 0 });
          if (ev.length > 14) ev.shift();
        }
        if (vus.size > 400) { for (const [k, v] of vus) if (t - v > 120 || v > t) vus.delete(k); }
        tPrec = t;
      }
      function etat(lieu, ch) {
        const hou = (lieu && lieu.houle) || { Hs: 1.5, Tp: 12 };
        const cy = lieu && lieu.cadre && lieu.cadre.y ? lieu.cadre.y : [0, 200];
        const X0 = ch ? (ch.origine ? ch.origine.x : 0) + ch.nx * ch.dx / 2 : 0;
        if (!ev.length) {
          const H = hou.Hs * 1.3;
          return { n: 0, H, Hmax: H * 1.3, P: [X0, (cy[0] + cy[1]) / 2], d: [0, -1], c: Math.sqrt(9.81 * 1.6 * H), vp: 3 * Math.sqrt(9.81 * 1.6 * H), sens: 1, fam: 'plongeant', xi: 0.6, T: Math.max(10, hou.Tp) };
        }
        const Hs = ev.map((e) => e.H), Hmed = med(Hs), Hmax = Math.max(...Hs);
        const gros = ev.filter((e) => e.H >= 0.7 * Hmed);
        let sw = 0, x = 0, y = 0, dx = 0, dy = 0, px = 0, py = 0;
        for (const e of gros) { const w = e.H; sw += w; x += e.x * w; y += e.y * w; dx += e.dx * w; dy += e.dy * w; px += e.pv[0] * w; py += e.pv[1] * w; }
        x /= sw; y /= sw; px /= sw; py /= sw;
        const dl = Math.hypot(dx, dy) || 1, d = [dx / dl, dy / dl], a = [-d[1], d[0]];
        const c = med(gros.map((e) => e.c)), vpm = med(gros.map((e) => Math.hypot(e.pv[0], e.pv[1])));
        const sp = px * a[0] + py * a[1];
        const cnt = {}; for (const e of gros) cnt[e.fam] = (cnt[e.fam] || 0) + 1;
        // plongeante dès qu'une part notable des casses plonge, ou que ξ le dit (Battjes : ξ > 0,5) ; sinon la famille dominante
        const xiM = med(gros.map((e) => e.xi));
        let fam = Object.keys(cnt).sort((u, v) => cnt[v] - cnt[u])[0];
        if ((cnt.plongeant || 0) >= 0.25 * gros.length || xiM > 0.5) fam = 'plongeant';
        // période entre les vagues de série (les grosses), sinon la période de la houle
        const tg = gros.map((e) => e.t), dts = []; for (let i = 1; i < tg.length; i++) if (tg[i] - tg[i - 1] > 3) dts.push(tg[i] - tg[i - 1]);
        const T = dts.length ? med(dts) : Math.max(10, hou.Tp);
        return { n: ev.length, H: Hmed, Hmax, P: [x, y], d, c, vp: vpm, sens: sp >= 0 ? 1 : -1, fam, xi: xiM, T, parts: cnt };
      }
      return { maj, etat, get n() { return ev.length; } };
    }

    // les vagues héros : P0 généralisé (crête droite qui avance à c ; le point de déferlement court le long de la crête à vp)
    const lissH = { st: null };
    function lamesHeros(st0, t, ch, dt) {
      // statistiques lissées (un nouvel événement ne fait pas sauter la vague en cours)
      const now = performance.now(), dtr = Math.min(0.5, Math.max(0, (now - (lissH.t || now)) / 1000)); lissH.t = now;   // temps réel
      const k = 1 - Math.exp(-dtr / 3);
      if (lissH.cle !== st0.cle) { lissH.st = null; lissH.cle = st0.cle; }   // un autre lieu : on repart de zéro
      if (!lissH.st) lissH.st = JSON.parse(JSON.stringify(st0));
      const S = lissH.st;
      ['H', 'Hmax', 'c', 'vp', 'T', 'xi'].forEach((q) => { S[q] += (st0[q] - S[q]) * k; });
      for (let i = 0; i < 2; i++) { S.P[i] += (st0.P[i] - S.P[i]) * k; S.d[i] += (st0.d[i] - S.d[i]) * k; }
      // le sens du déroulement est une propriété du lieu : fixé dès qu'on a assez de casses (sinon la caméra sauterait d'un côté à l'autre)
      if (S.sensFixe == null && st0.n >= 6) S.sensFixe = st0.sens;
      S.sens = S.sensFixe != null ? S.sensFixe : st0.sens; S.fam = (S.xi >= 0.38 || st0.fam === 'plongeant') ? 'plongeant' : st0.fam;   // Battjes : la limite déversant / plongeant est vers ξ ≈ 0,4
      const dl = Math.hypot(S.d[0], S.d[1]) || 1, d = [S.d[0] / dl, S.d[1] / dl], a = [-d[1], d[0]];
      const H0 = Math.max(0.6, S.H), c = Math.max(2, S.c || Math.sqrt(9.81 * 1.6 * H0));
      const vp = Math.min(2.2 * c, Math.max(1.1 * c, S.vp || 1.5 * c));   // un déroulement « surfable », comme P0 (1,25 c) : plus vite, la vague fermerait
      const T = Math.min(18, Math.max(9, S.T)), Lr = Math.min(48 * H0, 520);
      const nx = ch.nx, ny = ch.ny, dxc = ch.dx, ox = ch.origine ? ch.origine.x : 0, oy = ch.origine ? ch.origine.y : 0;
      const prof = (x, y) => { const i = Math.floor((x - ox) / dxc), j = Math.floor((y - oy) / dxc); if (i < 0 || j < 0 || i >= nx || j >= ny) return 50; return -ch.b[j * nx + i]; };
      const decal = 4, n = Math.floor((t - decal) / T);
      const hash = (q) => { const v = Math.sin(q * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      const heros = [];
      for (const kk of [n, n + 1]) {
        const tRef = decal + kk * T, Hk = Math.min(S.Hmax || H0 * 1.3, H0 * (0.9 + 0.25 * hash(kk)));
        const Tb = AGE_S(Hk), dtk = t - tRef;
        const o = { x: new Float32Array(NV), z: new Float32Array(NV), H: new Float32Array(NV), age: new Float32Array(NV), h: new Float32Array(NV), dx: new Float32Array(NV).fill(d[0]), dz: new Float32Array(NV).fill(d[1]), w: new Float32Array(NV) };
        for (let i = 0; i < NV; i++) {
          const u = i / (NV - 1), l = -Lr + 2 * Lr * u, ls = l * S.sens;
          const tau = ls / vp;   // comme P0 : d'un côté la vague a déjà cassé (elle roule), de l'autre l'épaule attend ; le point de casse court à vp
          o.x[i] = S.P[0] + a[0] * l + d[0] * c * dtk; o.z[i] = S.P[1] + a[1] * l + d[1] * c * dtk;
          let ag = (dtk - tau) / Tb + Math.sin(l * 0.11 + kk) * 0.012;
          const env = 0.62 + 0.38 * Math.exp(-Math.pow(l / (20 * H0), 2));
          const grow = 0.42 + 0.58 * sm(-2.4, 0, ag), decay = (ag > 1 ? Math.exp(-(ag - 1) * 0.7) : 1) * sm(2.8, 1.9, ag);   // cassée, la vague se fond dans l'écume du noyau (comme P0 sur le lagon)
          const h = prof(o.x[i], o.z[i]);
          // la vague meurt sur le sable (ou se reforme en ressaut) : pas de ruban hors de l'eau
          let Hi = Hk * env * grow * decay * sm(-0.6, 0, h);   // seulement hors de l'eau : sur un récif à 1 m, la vague se jette quand même
          if (S.fam === 'deversant' && ag > -0.1) ag = 0.9 + 0.25 * sm(0, 1.5, ag);
          o.H[i] = Hi; o.age[i] = Math.min(ag, 1.45); o.h[i] = Math.max(0, h);
          o.w[i] = sm(0, 0.35, u) * sm(1, 0.65, u);
        }
        heros.push({ cols: o, Hk, Tb, c, dl: 2 * Lr / (NV - 1), tRef, d, a });
      }
      // texture et couloirs
      masque && masque.fill(0);
      if (mN !== nx + 'x' + ny) { mN = nx + 'x' + ny; masque = new Uint8Array(nx * ny); if (tM) C.liberer(tM); tM = C.texture(nx, ny, { format: 'r8', donnees: masque }); }
      const dessinees = [];
      heros.forEach((Hh, r) => {
        const S2 = Hh.cols, fam = Hh.Hk > 6 ? 1 : 0;
        for (let i = 0; i < NV; i++) {
          if (S2.w[i] < 0.01) continue;
          const H5 = 4.7 * S2.H[i]; if (H5 < dxc * 0.5) continue;
          // le couloir couvre aussi l'intervalle entre deux colonnes (sinon des bandes de mer passent entre elles)
          const pas = Hh.dl * 0.5;
          for (let f = -pas; f <= pas; f += dxc * 0.5) for (let e = -H5; e <= H5; e += dxc * 0.5) {
            const qx = S2.x[i] + S2.dx[i] * e - S2.dz[i] * f, qz = S2.z[i] + S2.dz[i] * e + S2.dx[i] * f;
            const ix = Math.floor((qx - ox) / dxc), iy = Math.floor((qz - oy) / dxc);
            if (ix >= 0 && iy >= 0 && ix < nx && iy < ny) masque[iy * nx + ix] = 255;
          }
        }
        const ageE = new Float32Array(NV);
        for (let i = 0; i < NV; i++) {
          const wE = Math.min(0.999, S2.w[i]); ageE[i] = -0.7 + (S2.age[i] + 0.7) * wE;
          const o0 = ((r * 2) * NV + i) * 4, o1 = ((r * 2 + 1) * NV + i) * 4;
          donnees[o0] = S2.x[i]; donnees[o0 + 1] = S2.z[i]; donnees[o0 + 2] = S2.dx[i]; donnees[o0 + 3] = S2.dz[i];
          donnees[o1] = S2.H[i]; donnees[o1 + 1] = Math.max(TAB.AGE0, Math.min(TAB.AGE1, ageE[i])); donnees[o1 + 2] = S2.h[i]; donnees[o1 + 3] = fam * 2 + wE;
        }
        dessinees.push({ k: r, id: 'heros' + r, x: S2.x, z: S2.z, H: S2.H, age: ageE, w: S2.w, h: S2.h, dx: S2.dx, dz: S2.dz, c: Hh.c, Tb: Hh.Tb, dl: Hh.dl, famille: S.fam, fam, table: TAB.parFamille[fam] });
      });
      C.envoyer(tC, donnees); C.envoyer(tM, masque);
      const H1 = heros[0];
      return { inst: dessinees, dessinees, table: TAB.parFamille[0], NV, noyau: true, heros: true, d, a: [a[0], a[1]],
        // pour la caméra : la vague héros du moment (son pic, sa hauteur, le sens où elle déroule)
        pic: [S.P[0], S.P[1]], H: H1.Hk, sens: S.sens, c, T, vp, tRef: H1.tRef, Tb: H1.Tb, fam: S.fam, n: st0.n, xi: S.xi, parts: st0.parts };
    }

    function uniformesMer(L) {
      if (L.noyau) return { uCrete: tC, uMasque: tM, uNRub: 0, uNV: NV, uOnde: new Float32Array(12), uOndeD: [0, -1] };
      const rub = new Float32Array(8);
      L.dessinees.forEach((I, k) => { rub[k * 4] = I.Ppk[0]; rub[k * 4 + 1] = I.Ppk[1]; rub[k * 4 + 2] = I.l0; rub[k * 4 + 3] = I.l1; });
      // le couloir suit la crête qui avance : décaler Ppk de d·c·(t − tRef) est déjà fait dans la texture ; ici l est mesuré
      // depuis la droite de la crête, qui est parallèle à a et passe par Ppk à tout instant (projection sur a)
      const onde = new Float32Array(12);
      L.inst.forEach((I, k) => { onde[k * 4] = I.Ppk[0]; onde[k * 4 + 1] = I.Ppk[1]; onde[k * 4 + 2] = I.tRef; onde[k * 4 + 3] = I.c; });
      return { uCrete: tC, uRub: rub, uRubA: [L.a[0], L.a[1], L.d[0], L.d[1]], uNRub: 2, uNV: NV, uOnde: onde, uOndeD: L.d };
    }

    function dessiner(U, L, part) {
      const Pg = part === 'levre' ? P.levre : P.corps;
      if (!Pg) return;
      for (let k = 0; k < L.dessinees.length; k++) {
        if (!L.dessinees[k]) continue;
        C.utiliser(Pg, Object.assign({}, U, U.__onde || {}, { uProfil: tP, uCrete: tC, uK: k, uDl: L.dessinees[k].dl || (L1 - L0) / (NV - 1) }));
        gl.bindVertexArray(vao);
        if (part === 'levre') gl.drawElements(gl.TRIANGLES, nLevre, gl.UNSIGNED_INT, offLevre);
        else gl.drawElements(gl.TRIANGLES, nCorps, gl.UNSIGNED_INT, 0);
      }
      gl.bindVertexArray(null);
    }

    return {
      lamesP0, lamesNoyau, lamesHeros, statistiques, uniformesMer, dessiner, table: TAB.parFamille[0], NV,
      // l'instant où l'âge vaut `age` à l'abscisse l (m le long de la crête) pour la vague du cycle n (curseur d'âge)
      tempsPourAge(vg, l, age, n) { lamesP0(vg, 0, () => 0); const i = Math.round((l - L0) / (L1 - L0) * (NV - 1)); return 6 + (n || 0) * vg.T + tau[Math.max(0, Math.min(NV - 1, i))] + (age - jit[Math.max(0, Math.min(NV - 1, i))]) * vg.Tb; },
      restaurer() { mN = ''; tM = null; init(); },
      liberer() { C.liberer(P.corps); C.liberer(P.levre); C.liberer(tP); C.liberer(tC); if (tM) C.liberer(tM); gl.deleteBuffer(eb); gl.deleteVertexArray(vao); },
    };
  }

  window.EAU_RUBANS = { creer, NV, L0, L1 };
})();
