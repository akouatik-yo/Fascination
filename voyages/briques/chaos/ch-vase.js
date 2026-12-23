/* Le Tisserand du chaos · le vase : un motif de réaction-diffusion qui habille un objet.
   Le champ est calculé à plat (tore de 448 × 192 mailles, des taches en haut aux rayures en bas), puis enroulé sur la panse :
   un tour du vase = la largeur du champ, donc aucune couture ; là où le vase est plus étroit, le motif est un peu resserré.
   Rien n'est peint à la main : la forme est une surface de révolution tracée rayon par rayon, le décor ne fait que lire le champ.
   CH.vase.creer(gl) → r ; r.lire(moteur) ; r.dessiner({ cible, vue, tour, style, t, marges }) ; r.viser(px, py, …) → maille. */
(function (CH) {
  'use strict';
  const N = CH.noyau;
  const LARGE = 448, HAUT = 192;
  /* le profil : rayon à huit hauteurs égales, de −1 (pied) à 1 (lèvre) ; le décor occupe Y0..Y1 */
  const R = [0.40, 0.50, 0.68, 0.74, 0.69, 0.53, 0.36, 0.33, 0.45], Y0 = -0.86, Y1 = 0.48;
  const profil = (y) => {
    const x = Math.max(0, Math.min(7.999, (y + 1) * 4)), i = x | 0, f = x - i;
    const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(8, i + 2)];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };

  const FS_COPIE = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uS; out vec4 o;
void main(){ o = vec4(texelFetch(uS, ivec2(gl_FragCoord.xy), 0).g / .36, 0., 0., 1.); }`;

  const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uD; uniform vec2 uVue, uCadre; uniform float uTour, uT, uDist; uniform int uStyle;
out vec4 o;
const float R[9] = float[9](${R.map((v) => v.toFixed(3)).join(', ')});
const float Y0 = ${Y0.toFixed(3)}, Y1 = ${Y1.toFixed(3)}; const vec2 NC = vec2(${LARGE}., ${HAUT}.);
float profil(float y){
  float x = clamp((y + 1.) * 4., 0., 7.999); int i = int(x); float f = x - float(i);
  float a = R[max(0, i-1)], b = R[i], c = R[i+1], d = R[min(8, i+2)];
  return b + .5*f*(c - a + f*(2.*a - 5.*b + 4.*c - d + f*(3.*(b - c) + d - a)));
}
float forme(vec3 p){ return max((length(p.xz) - profil(p.y)) * .8, abs(p.y) - 1.); }
vec3 normale(vec3 p){ const vec2 e = vec2(.004, 0.);
  return normalize(vec3(forme(p+e.xyy) - forme(p-e.xyy), forme(p+e.yxy) - forme(p-e.yxy), forme(p+e.yyx) - forme(p-e.yyx))); }
/* rend la distance touchée, ou -1 ; frole : la plus petite distance rencontrée, en pixels (pour adoucir le contour) */
float tracer(vec3 ro, vec3 rd, float pix, out float frole){
  frole = 1e3;
  float b = dot(ro.xz, rd.xz), a = dot(rd.xz, rd.xz), c = dot(ro.xz, ro.xz) - .80*.80, h = b*b - a*c;
  if (h < 0.) return -1.;
  float t = (-b - sqrt(h)) / a, fin = (-b + sqrt(h)) / a; float tf = 0.;
  for (int i = 0; i < 80; i++){
    float d = forme(ro + rd*t), r = d / (t*pix);
    if (r < frole){ frole = r; tf = t; }
    if (d < .0006) return t;
    t += max(d, .002); if (t > fin) break;
  }
  if (frole < 1.) return -tf - 10.;
  return -1.;
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
/* le champ, lissé (B-spline en quatre lectures) */
float champ(vec2 c){
  vec2 st = c - .5, i = floor(st), f = st - i, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (3.*f3 - 6.*f2 + 4.)/6., w3 = f3/6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - 1. + w1/g0 + .5) / NC, h1 = (i + 1. + w3/g1 + .5) / NC;
  return (textureLod(uD, h0, 0.).r*g0.x + textureLod(uD, vec2(h1.x, h0.y), 0.).r*g1.x)*g0.y + (textureLod(uD, vec2(h0.x, h1.y), 0.).r*g0.x + textureLod(uD, h1, 0.).r*g1.x)*g1.y;
}
/* un atelier la nuit : deux hautes fenêtres qui dessinent les reflets du vernis */
vec3 studio(vec3 r){
  vec3 c = mix(vec3(.010,.009,.014), vec3(.10,.11,.17), smoothstep(-.2, .9, r.y));
  float az = atan(r.x, r.z), h = smoothstep(-.25, .0, r.y) * smoothstep(.85, .55, r.y);
  c += vec3(2.4, 2.05, 1.6) * smoothstep(.20, .09, abs(az + .85)) * h;
  c += vec3(.45, .75, 1.3) * smoothstep(.09, .03, abs(az - 1.25)) * h;
  c += vec3(.9, .65, .4) * pow(max(dot(r, normalize(vec3(-.5, .7, .5))), 0.), 30.);
  return c;
}
vec3 matiere(vec3 p, vec3 n, vec3 V){
  float u = atan(p.x, p.z) / 6.28318 + uTour, s = (p.y - Y0) / (Y1 - Y0);
  vec2 c = vec2(fract(u) * NC.x, clamp(s, 0., 1.) * NC.y);
  float dans = smoothstep(-.004, .004, p.y - Y0) * smoothstep(-.004, .004, Y1 - p.y);
  float v = champ(c), E = .8;
  vec2 g = vec2(champ(c + vec2(E,0)) - champ(c - vec2(E,0)), champ(c + vec2(0,E)) - champ(c - vec2(0,E))) / (2.*E);
  float fil = (v - .5) / max(length(g), .025);                                   // distance (en mailles) à la lisière
  float dedans = smoothstep(-.35, .35, fil) * dans;
  float or_ = (1. - smoothstep(.55, .95, abs(fil))) * dans;
  /* les filets d'or qui bordent le décor, le pied et la lèvre */
  float filet = max(max(smoothstep(.022, .014, abs(p.y - Y0)), smoothstep(.022, .014, abs(p.y - Y1))), max(smoothstep(.03, .02, abs(p.y - .985)), smoothstep(.02, .012, abs(p.y - (Y1 + .055)))));
  filet = max(filet, smoothstep(-.945, -.955, p.y));
  vec3 tg = normalize(vec3(p.z, 0., -p.x)), bt = normalize(cross(n, tg));
  vec3 nx = vec3(0.);
  float bombe = smoothstep(0., 3.2, abs(fil));
  nx = (tg * g.x + bt * -g.y) / max(length(g), .02) * (1. - bombe) * (fil > 0. ? -1. : 1.) * .5 * dans;
  vec3 nm = normalize(n + nx);
  float nv = max(dot(nm, V), 0.);
  vec3 L = normalize(vec3(-.6, .55, .6)); float dif = max(dot(nm, L), 0.) * .9 + .14 + .22 * max(dot(nm, normalize(vec3(.8,.1,.3))), 0.);
  float grain = bruit(vec2(u*520., p.y*150.)), nappe = bruit(vec2(u*14., p.y*4.)) ;
  vec3 fond, motif; float vernis = 1., metalMotif = 0.;
  if (uStyle == 0){        // émail cloisonné : lapis profond, nacre, or
    fond = mix(vec3(.002,.010,.085), vec3(.000,.045,.090), smoothstep(-1., 1., p.y)) * (.8 + .4*grain);
    float ph = fract(dot(nm.xy, vec2(.7,.5)) + u*2. + p.y*.45 + nappe*.45) * 3.;
    vec3 a = vec3(.03,.16,.62), b = vec3(.02,.50,.36), d = vec3(.68,.08,.33);
    vec3 iris = ph < 1. ? mix(a, b, ph) : ph < 2. ? mix(b, d, ph - 1.) : mix(d, a, ph - 2.);
    motif = (iris * 1.25 + vec3(.20,.18,.16)) * (.92 + .16*grain);
  } else if (uStyle == 1){ // porcelaine : bleu de cobalt sur blanc
    fond = vec3(.74,.75,.72) * (.97 + .06*grain);
    motif = mix(vec3(.010,.040,.30), vec3(.002,.008,.10), smoothstep(.6, 1.1, v + (nappe - .5)*.6));
  } else if (uStyle == 2){ // laque noire et or
    fond = vec3(.006,.004,.004); motif = vec3(.95,.62,.22) * (.85 + .3*grain); metalMotif = 1.;
  } else {                 // terre cuite à vernis noir
    fond = vec3(.45,.135,.040) * (.82 + .36*bruit(vec2(u*90., p.y*30.))); motif = vec3(.014,.008,.006); vernis = .45;
  }
  vec3 alb = mix(fond, motif, dedans);
  vec3 Rr = reflect(-V, nm);
  float F = .045 + .955 * pow(1. - nv, 5.);
  vec3 col = alb * dif * 1.25 + studio(Rr) * F * vernis + studio(Rr) * .035 * vernis;
  if (metalMotif > 0.) col = mix(col, motif * (studio(Rr) * .8 + .16 + .5*max(dot(nm, L), 0.)), dedans);
  float fils = uStyle == 1 || uStyle == 3 ? 0. : or_;
  vec3 orC = vec3(1.,.66,.26) * (studio(reflect(-V, normalize(n + nx*1.6))) * .85 + .12 + .55*max(dot(n, L), 0.));
  col = mix(col, orC, fils);
  col = mix(col, vec3(1.,.66,.26) * (studio(reflect(-V, n)) * .9 + .14 + .5*max(dot(n, L), 0.)), filet);
  col += vec3(1.,.95,.88) * pow(max(dot(nm, normalize(L + V)), 0.), 160.) * 1.4 * vernis;
  return col;
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03)) / (x*(2.43*x+.59)+.14), 0., 1.); }
void main(){
  /* uCadre : (ordonnée du centre du vase en px depuis le haut, hauteur en px d'une unité) */
  vec2 e = vec2(gl_FragCoord.x - .5*uVue.x, (uVue.y - gl_FragCoord.y) - uCadre.x) / uCadre.y;
  float D = uDist, el = .20;
  vec3 ro = vec3(0., D*sin(el), D*cos(el)), av = -normalize(ro), dr = vec3(1., 0., 0.), ht = cross(dr, av);
  vec3 rd = normalize(av*D + dr*e.x - ht*e.y);
  float pix = 1. / (uCadre.y * D);
  /* la nuit, une lueur chaude derrière le vase */
  vec2 q = vec2(e.x, e.y + .05);
  vec3 col = mix(vec3(.0018,.0022,.0055), vec3(.030,.018,.026), exp(-dot(q*vec2(.9,.6), q*vec2(.9,.6))*1.1));
  /* le plan de laque où il est posé : reflet et ombre */
  if (rd.y < 0.){
    float ts = (-1. - ro.y) / rd.y; vec3 s = ro + rd*ts; float r2 = dot(s.xz, s.xz);
    col = mix(col, vec3(.010,.008,.012), smoothstep(9., 1., r2));
    float fr; vec3 rr = vec3(rd.x, -rd.y, rd.z); float t2 = r2 < 3.2 ? tracer(s, rr, pix*3., fr) : -1.;
    if (t2 > 0.){ vec3 p = s + rr*t2; col += matiere(p, normale(p), -rr) * .22 * exp(-t2*1.6) * smoothstep(1.8, .9, sqrt(r2)); }
    col *= 1. - .75*exp(-max(0., sqrt(r2) - .36)*7.);
    col += vec3(.04,.028,.02) * exp(-dot(s.xz - vec2(.5,.35), s.xz - vec2(.5,.35))*2.);
  }
  float frole; float t = tracer(ro, rd, pix, frole);
  if (t > 0.){ vec3 p = ro + rd*t; col = matiere(p, normale(p), -rd); }
  else if (t < -5.){ vec3 p = ro + rd*(-t - 10.); col = mix(matiere(p, normale(p), -rd), col, clamp(frole, 0., 1.)); }
  col = pow(aces(col * 1.05), vec3(1./2.2));
  col += (hash(gl_FragCoord.xy + fract(uT)) - .5) / 255.;
  o = vec4(col, 1.);
}`;

  CH.vase = {
    programmes: () => [[null, FS_COPIE, 'vase-copie'], [null, FS, 'vase']],
    largeur: LARGE, hauteur: HAUT, profil, Y0, Y1,
    styles: { email: 0, marin: 1, soie: 2, velours: 3 },           // le choix « Matière » du tailleur donne le décor
    /* la règle : des taches en haut du vase, des rayures en bas */
    zones(x, y) { const k = Math.max(0, Math.min(1, (y / HAUT - 0.25) / 0.55 + 0.05 * Math.sin(6.2832 * 3 * x / LARGE))), w = k * k * (3 - 2 * k); return [0.030 + 0.007 * (1 - w), 0.0628 - 0.0028 * (1 - w)]; },
    creer(gl) {
      let PC, PV, tex, fbo, U;
      function monter() {
        const C = N.vgl(gl);
        PC = C.programme(null, FS_COPIE, 'vase-copie'); PV = C.programme(null, FS, 'vase');
        U = {}; for (const n of ['uD', 'uVue', 'uCadre', 'uTour', 'uT', 'uDist', 'uStyle']) U[n] = gl.getUniformLocation(PV.p || PV, n);
        U.uS = gl.getUniformLocation(PC.p || PC, 'uS');
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, LARGE, HAUT);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      }
      const poser = () => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); };
      /* cadrage commun au dessin et au doigt : le vase tient entre les marges */
      const cadre = (l, h, mg) => { const libre = h - mg.haut - mg.bas, u = Math.min(libre / 2.45, l / 1.72), D = 5.5; return { cy: mg.haut + libre * 0.47, u, D }; };
      monter();
      return {
        cadre,
        lire(m) {
          poser(); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, LARGE, HAUT);
          gl.useProgram(PC.p || PC); gl.uniform1i(U.uS, 0); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        /* o : { cible, vue: [l, h] px de la toile, marges: { haut, bas } en px de la toile, tour (tours), style, t } */
        dessiner(o) {
          const c = cadre(o.vue[0], o.vue[1], o.marges);
          poser(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(0, 0, o.vue[0], o.vue[1]);
          gl.useProgram(PV.p || PV); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uD, 0);
          gl.uniform2f(U.uVue, o.vue[0], o.vue[1]); gl.uniform2f(U.uCadre, c.cy, c.u); gl.uniform1f(U.uDist, c.D); gl.uniform1f(U.uTour, o.tour); gl.uniform1f(U.uT, o.t || 0); gl.uniform1i(U.uStyle, this.style(o.style));
          gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, null);
        },
        style: (id) => (CH.vase.styles[id] == null ? 0 : CH.vase.styles[id]),
        /* le point d'écran (mêmes unités que dessiner) → maille du champ, ou null hors du décor */
        viser(px, py, l, h, mg, tour) {
          const c = cadre(l, h, mg), ex = (px - l / 2) / c.u, ey = (py - c.cy) / c.u, el = 0.2, D = c.D;
          const ro = [0, D * Math.sin(el), D * Math.cos(el)], av = ro.map((v) => -v / D), ht = [0, Math.cos(el), -Math.sin(el)];
          const d = [av[0] * D + ex - ht[0] * ey, av[1] * D - ht[1] * ey, av[2] * D - ht[2] * ey], n = Math.hypot(...d), rd = d.map((v) => v / n);
          for (let t = D - 1.6; t < D + 1.6; t += 0.008) {
            const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t, z = ro[2] + rd[2] * t;
            if (y < -1 || y > 1 || Math.hypot(x, z) > profil(y)) continue;
            if (y < Y0 || y > Y1) return null;
            let u = Math.atan2(x, z) / (2 * Math.PI) + tour; u -= Math.floor(u);
            return [u * LARGE, (y - Y0) / (Y1 - Y0) * HAUT];
          }
          return null;
        },
        restaurer: monter,
        detruire() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); }
      };
    }
  };
})(window.CH);
