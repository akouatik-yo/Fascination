/* La peau du ciel · le film mince air-eau-air.
   Réflectance exacte (réflexions multiples, deux polarisations, déphasage de π à la première face) intégrée de 380 à 780 nm sous D65,
   passée en sRVB linéaire : table (épaisseur 0–1200 nm) × (racine du cosinus d'incidence). R = 1 donne (1,1,1).
   BU.film.couleur(nm, cos) → [r,v,b] linéaire · BU.film.GLSL : reflectance(nm, cos), ciel(direction) · BU.film.lier(programme, unité)
   Le ciel : panorama de l'atelier relevé en grande dynamique, cuit une fois dans deux cubes (net pour les reflets, flou pour le fond). */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const L = 384, H = 48, MAX = 1200;
  const D65 = [49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.80, 104.79, 107.69, 104.41, 104.05, 100, 96.33, 95.79, 88.69, 90.01, 89.60, 87.70, 83.29, 83.70, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61, 74.35, 61.60, 69.89, 75.09, 63.59, 46.42, 66.81, 63.38];
  /* observateur CIE 1931, ajustement par gaussiennes de Wyman, Sloan et Shirley (2013) */
  const g = (x, m, a, b) => { const t = (x - m) / (x < m ? a : b); return Math.exp(-0.5 * t * t); };
  const cmf = (l) => [
    1.056 * g(l, 599.8, 37.9, 31) + 0.362 * g(l, 442, 16, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2),
    0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1),
    1.217 * g(l, 437, 11.8, 36) + 0.681 * g(l, 459, 26, 13.8)];
  const versRVB = (X, Y, Z) => [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  /* poids de chaque longueur d'onde sur R, V, B ; la somme vaut 1 par canal */
  const ONDES = D65.map((s, i) => { const l = 380 + 10 * i, c = cmf(l), r = versRVB(c[0] * s, c[1] * s, c[2] * s); return { l, n: 1.324 + 3046 / (l * l), r }; });
  { const t = [0, 0, 0]; ONDES.forEach((o) => o.r.forEach((v, k) => { t[k] += v; })); ONDES.forEach((o) => { o.r = o.r.map((v, k) => v / t[k]); }); }

  /* réflectance spectrale d'un film d'épaisseur e (nm), cosinus d'incidence c, dans l'air */
  const spectre = (e, c, l, n) => {
    const ct = Math.sqrt(1 - (1 - c * c) / (n * n));
    const rs = (c - n * ct) / (c + n * ct), rp = (n * c - ct) / (n * c + ct);
    const s = Math.sin(2 * Math.PI * n * e * ct / l), s2 = s * s; let R = 0;
    for (const r of [rs * rs, rp * rp]) { const F = 4 * r * s2, d = (1 - r) * (1 - r) + F; R += d > 0 ? F / d : 1; }
    return R / 2;
  };
  const calcul = (e, c) => {
    let r = 0, v = 0, b = 0; for (const o of ONDES) { const R = spectre(e, c, o.l, o.n); r += R * o.r[0]; v += R * o.r[1]; b += R * o.r[2]; }
    /* hors du domaine affichable : on désature juste assez, sans changer la luminance */
    const m = Math.min(r, v, b); if (m < 0) { const y = 0.2126 * r + 0.7152 * v + 0.0722 * b, t = y / Math.max(1e-9, y - m); r = y + (r - y) * t; v = y + (v - y) * t; b = y + (b - y) * t; }
    return [Math.max(0, r), Math.max(0, v), Math.max(0, b)];
  };
  let table = null;
  const faireTable = () => {
    if (table) return table; table = new Float32Array(L * H * 4);
    /* géométrie sortie des boucles : sinus par récurrence sur l'épaisseur */
    for (let j = 0; j < H; j++) {
      const v = j / (H - 1), c = Math.max(1e-4, v * v);
      for (const o of ONDES) {
        const ct = Math.sqrt(1 - (1 - c * c) / (o.n * o.n)), rs = (c - o.n * ct) / (c + o.n * ct), rp = (o.n * c - ct) / (o.n * c + ct), a = rs * rs, b = rp * rp;
        const pas = 4 * Math.PI * o.n * ct / o.l * (MAX / (L - 1)), cp = Math.cos(pas), sp = Math.sin(pas); let C = 1, S = 0;
        for (let i = 0, k = j * L * 4; i < L; i++, k += 4) {
          const s2 = (1 - C) / 2, Fa = 4 * a * s2, Fb = 4 * b * s2, R = 0.5 * (Fa / ((1 - a) * (1 - a) + Fa) + Fb / ((1 - b) * (1 - b) + Fb));
          table[k] += R * o.r[0]; table[k + 1] += R * o.r[1]; table[k + 2] += R * o.r[2];
          const C2 = C * cp - S * sp; S = S * cp + C * sp; C = C2;
        }
      }
    }
    for (let k = 0; k < table.length; k += 4) {
      let r = table[k], v = table[k + 1], b = table[k + 2]; const m = Math.min(r, v, b);
      if (m < 0) { const y = 0.2126 * r + 0.7152 * v + 0.0722 * b, t = y / Math.max(1e-9, y - m); r = y + (r - y) * t; v = y + (v - y) * t; b = y + (b - y) * t; }
      table[k] = Math.max(0, r); table[k + 1] = Math.max(0, v); table[k + 2] = Math.max(0, b); table[k + 3] = 1;
    }
    return table;
  };

  const GLSL = `
uniform sampler2D uFilm;uniform samplerCube uCiel;uniform vec4 uCielTour;
/* part de lumière réfléchie par un film de e nanomètres sous l'incidence c = |cos| ; environ 0,08 au plus de face, 1 au ras */
vec3 reflectance(float e,float c){return texture(uFilm,vec2(clamp(e,0.,${MAX}.)*${((L - 1) / L / MAX).toExponential(6)}+${(0.5 / L).toFixed(6)},sqrt(clamp(c,0.,1.))*${((H - 1) / H).toFixed(6)}+${(0.5 / H).toFixed(6)})).rgb;}
/* lumière de l'atelier dans une direction du monde (y en haut) ; 1 = blanc du décor, la fenêtre et le soleil montent bien plus haut */
vec3 tourner(vec3 d){return vec3(d.x*uCielTour.x+d.z*uCielTour.y,d.y,-d.x*uCielTour.y+d.z*uCielTour.x);}
vec3 ciel(vec3 d){return texture(uCiel,tourner(d),uCielTour.w).rgb*uCielTour.z;}
/* même chose avec l'empreinte du point (en radians) : aucune dérivée, donc aucun grain au bord d'une bulle */
vec3 cielNet(vec3 d,float a){return textureLod(uCiel,tourner(d),clamp(log2(max(a,1e-5)*652.)+uCielTour.w,0.,9.)).rgb*uCielTour.z;}
`;

  /* ---- côté carte graphique ---- */
  let texFilm = null, texCiel = null, texFond = null; const lieux = new WeakMap();
  const film = BU.film = {
    MAX, L, H, GLSL, couleur: calcul, spectre, tour: 0, gain: 1,
    get table() { return faireTable(); },
    texture() {
      if (texFilm) return texFilm; const gl = BU.gl; texFilm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texFilm);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, L, H, 0, gl.RGBA, gl.FLOAT, faireTable());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return texFilm;
    },
    /* branche la table et le ciel sur un programme déjà utilisé (gl.useProgram) ; prend les unités u et u+1 */
    lier(prog, u, biais) {
      const gl = BU.gl, p = prog.p || prog; u = u || 0; let l = lieux.get(p);
      if (!l) lieux.set(p, l = { f: gl.getUniformLocation(p, 'uFilm'), c: gl.getUniformLocation(p, 'uCiel'), t: gl.getUniformLocation(p, 'uCielTour') });
      gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, film.texture()); gl.uniform1i(l.f, u);
      gl.activeTexture(gl.TEXTURE0 + u + 1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, texCiel || film.cielGris()); gl.uniform1i(l.c, u + 1);
      gl.uniform4f(l.t, Math.cos(film.tour), Math.sin(film.tour), film.gain, biais || 0);
    },
    get ciel() { return texCiel; }, get fond() { return texFond; },
    /* en attendant le panorama : un dégradé clair en haut, brun en bas */
    cielGris() {
      const gl = BU.gl, t = texCiel = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      for (let f = 0; f < 6; f++) { const d = new Uint8Array(64); for (let i = 0; i < 16; i++) { const h = f === 2 ? 1 : f === 3 ? 0 : 1 - (i >> 2) / 3; d.set([90 + 150 * h, 60 + 180 * h, 40 + 200 * h, 255], i * 4); } gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); }
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t;
    }
  };

  /* ---- le ciel en grande dynamique : BU.film.preparerCiel({pano, fond}) après BU.programmesPrets() ---- */
  const FACE = `vec3 dirFace(vec2 u,int f){vec2 p=u*2.-1.;return normalize(f==0?vec3(1.,-p.y,-p.x):f==1?vec3(-1.,-p.y,p.x):f==2?vec3(p.x,1.,p.y):f==3?vec3(p.x,-1.,-p.y):f==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.));}`;
  let pNet = null, pFlou = null;
  film.REGLAGE = { fenetre: 5.2, soleil: 190, ambiance: 0.18, verriere: 9, seconde: 0.72, astre: [-0.62, 0.30] };   /* astre : azimut et hauteur du soleil dans le panorama */
  film.programmesCiel = () => {
    if (pNet && BU.programmes.indexOf(pNet) >= 0) return;          /* une seule fois, quel que soit le lieu qui le demande */
    pNet = BU.programme('ciel net', null, `in vec2 vUv;out vec4 o;uniform sampler2D uPano,uVit;uniform float uPorte;uniform int uFace;uniform vec4 uR;uniform float uR2;uniform vec3 uAs;${FACE}
      vec3 lire(vec3 d,float l){vec2 e=vec2(atan(d.x,-d.z)*.15915494+.5,acos(clamp(d.y,-1.,1.))*.31830989);vec3 c=textureLod(uPano,e,l).rgb;
        /* le vitrail posé dans la fenêtre : la même ouverture du panorama, pièce pour pièce */
        if(uPorte>.5&&l<1.){vec2 q=(e-vec2(.380,.213))/vec2(.245,.400);float w=smoothstep(0.,.012,q.x)*smoothstep(1.,.988,q.x)*smoothstep(0.,.015,q.y)*smoothstep(1.,.985,q.y);
          if(w>0.){vec3 v=pow(textureLod(uVit,q,0.).rgb,vec3(2.2));c=mix(c,v*1.35,w);}}
        return c;}
      void main(){vec3 d=dirFace(vUv,uFace);vec3 c=lire(d,0.);vec3 qs=d;float av=.13,ou=1.;
        /* la verrière d'en face : la même fenêtre, derrière le spectateur et penchée vers le toit ; c'est elle qu'on reconnaît deux fois dans la bulle */
        if(uR2>0.){vec3 e=vec3(-d.x,d.y*cos(uR2)-d.z*sin(uR2),-(d.y*sin(uR2)+d.z*cos(uR2)));float a=abs(atan(e.x,-e.z)),h=asin(clamp(e.y,-1.,1.));
          float w=smoothstep(1.19,1.13,a)*smoothstep(-.42,-.37,h)*smoothstep(1.02,.96,h);if(w>0.){c=mix(c,lire(e,0.),w);qs=e;av=mix(av,1.,w);ou=1.-.8*w;}}
        float y=dot(c,vec3(.2126,.7152,.0722)),m=max(c.r,max(c.g,c.b));
        float w=smoothstep(.30,.96,m);                       /* ce qui est clair est dehors : la fenêtre monte */
        vec3 e=c*(.30+uR.x*w*w*av*vec3(1.16,1.,.76))+vec3(1.,.80,.50)*uR.y*(smoothstep(.040,.026,acos(clamp(dot(qs,uAs),-1.,1.)))+.07*exp(-acos(clamp(dot(qs,uAs),-1.,1.))*10.));  /* et le soleil bien plus haut */
        vec3 a=lire(d,7.);if(uPorte>.5)a*=.7;e+=a*uR.z*(1.+1.5*max(0.,d.y));      /* grande lumière diffuse de la pièce */
        e+=ou*vec3(1.08,.92,.66)*uR.w*smoothstep(.20,.80,d.y)*(.05+.95*smoothstep(-.55,.30,d.z))*(1.-.55*smoothstep(.80,1.,d.y));        /* la verrière voilée de brume : la grande source douce qui allume les volutes */
        o=vec4(min(e,vec3(200.)),1.);}`);
    pFlou = BU.programme('ciel flou', null, `in vec2 vUv;out vec4 o;uniform samplerCube uNet;uniform int uFace;uniform float uRayon;${FACE}
      void main(){vec3 d=dirFace(vUv,uFace),t=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(d,t);vec3 s=vec3(0.);
        for(int i=0;i<96;i++){float r=sqrt((float(i)+.5)/96.),a=float(i)*2.39996323;s+=min(textureLod(uNet,d+(t*cos(a)+b*sin(a))*r*uRayon,1.).rgb,vec3(5.));}
        s/=96.;o=vec4(s/(1.+max(s-.55,0.)),1.);}`);
  };
  const cube = (n, mips) => {
    const gl = BU.gl, f = BU.sait.hdr, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, mips ? Math.floor(Math.log2(n)) + 1 : 1, f[0], n, n);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  film.FACE = FACE;
  const souffler = () => new Promise((ok) => setTimeout(ok, 0));
  let faitPour = null, enCours = null;
  film.preparerCiel = (pano, o) => {
    const cle = pano && (pano.src || pano);
    if (enCours && faitPour === cle && !(o && o.encore)) return enCours;
    faitPour = cle; lePano = pano; lesOptions = o; return (enCours = cuire(pano, o));
  };
  /* porter(texture du vitrail | null) : la fenêtre de la carte le porte ; le ciel est recuit une fois, l'ancien reste en place jusque-là */
  let lePano = null, lesOptions = null, vitre = null;
  film.porter = (tex) => { vitre = tex; if (!enCours) return Promise.resolve(); return (enCours = enCours.then(() => cuire(lePano, lesOptions))); };
  const cuire = async (pano, o) => {
    const gl = BU.gl, R = film.REGLAGE; o = o || {}; const n = o.taille || 1024, nf = 256;
    const src = BU.images.texture(pano, { tour: true }), net = cube(n, true), flou = cube(nf, false), fb = gl.createFramebuffer();
    const faces = (P, t, taille, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, taille, taille); gl.disable(gl.BLEND); P.utiliser(); u(P); };
    for (let f = 0; f < 6; f++) { faces(pNet, net, n, (P) => { P.tex('uPano', 0, src); P.f('uPorte', vitre ? 1 : 0); if (vitre) P.tex('uVit', 1, vitre); else P.i('uVit', 0); P.f('uR', R.fenetre, R.soleil, R.ambiance, R.verriere).f('uR2', R.seconde).f('uAs', Math.sin(R.astre[0]) * Math.cos(R.astre[1]), Math.sin(R.astre[1]), -Math.cos(R.astre[0]) * Math.cos(R.astre[1])); P.i('uFace', f); }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, net, 0); BU.plein(); await souffler(); }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, net); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); await souffler();
    for (let f = 0; f < 6; f++) { faces(pFlou, flou, nf, (P) => { P.tex('uNet', 0, net, gl.TEXTURE_CUBE_MAP); P.f('uRayon', 0.042); P.i('uFace', f); }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, flou, 0); BU.plein(); await souffler(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(src); if (texCiel) gl.deleteTexture(texCiel); if (texFond) gl.deleteTexture(texFond);
    texCiel = net; texFond = flou; return net;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
