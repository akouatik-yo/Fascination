/* La trouée peinte (« TROUEE ») — brique générique de Voyages.
   Un tableau (une image) creusé en tunnel : six anneaux de profondeur découpés en 128 secteurs le long d'un profil dessiné
   en huit directions autour d'une ouverture ; le tableau ondule au courant, est éclairé par des faisceaux et par des lumières
   ponctuelles, et se fond dans la brume. On le traverse ; on enchaîne les tableaux le long d'un chemin (z croissant vers la caméra).
   Sortie d'Abysses (escales du rail), à rendu identique. Script classique, aucune dépendance, WebGL 1 ou 2.

   Réglage d'un tableau : { centre:[cx,cy] (0–1, dans l'image, y vers le bas), profil:[8 distances relatives du centre au contour,
   sens horaire à partir de la droite], vivacite (0–1 : ondulation et lueur propre), graine (entier : variations organiques) }.

   const T = TROUEE.creer(gl, { lumiere, entete, programme })
     lumiere : GLSL qui définit  float beamAt(vec3 p, vec3 source, vec3 aim)  et  vec3 sparkLight(vec3 p)  (faisceaux et lueurs de l'hôte) ;
               par défaut TROUEE.LUMIERE (deux faisceaux, aucune lueur ponctuelle) ;
     entete  : en-tête du nuanceur de fragments (précision…) ; par défaut TROUEE.ENTETE ;
     programme(vs, fs, attributs) : compilateur de l'hôte (sinon celui de la brique) ; doit rendre { p, loc(nom) }.
   T.maillage(reglage) → { v, ix, n } (tampons WebGL, gardés en cache par réglage)
   T.dessiner(etat, liste)
     etat  : { vp (mat4), t, lamp (0–1), scatter, fog [r,g,b], D (direction des faisceaux), L [x,y,z,x,y,z], eye, phase, uniformes(loc) }
     liste : [{ maillage, texture, crop:[u,v,du,dv], z, drift, vivacite, id, ouvert (0/1), fade (0–1), eclat (0 : aucun ; 1–2 : les points
             saturés et clairs du tableau, lueurs vivantes peintes, brillent et scintillent d'eux-mêmes) }], du plus loin au plus proche.
   Deux passes : la couleur (mélange prémultiplié, sans écrire la profondeur), puis la profondeur seule (pour ce qui passe derrière).
   TROUEE.geometrie(reglage) → { sommets: Float32Array (8 flottants : uv, forme xyz, bande xyz), indices: Uint16Array } : sans WebGL.
   GPL-3.0, écrit pour Voyages. */
'use strict';
const TROUEE = (() => {
  const { sin, cos, abs } = Math, PI = Math.PI, TAU = 2 * PI;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const N = 128, W = 5, NIVEAUX = 6;

  // Huit secteurs par niveau, six niveaux creusés dans le relief (calcul d'origine, à l'identique).
  function geometrie(r) {
    const [cx, cy] = r.centre, profile = r.profil, i = r.graine || 0;
    const vs = [], idx = []; let n = 0;
    for (let l = 0; l < NIVEAUX; l++) {
      for (let k = 0; k <= N; k++) {
        let f = k / N, a = f * TAU, dx = cos(a), dy = sin(a), at = 8 * f, h = at | 0, b = sstep(0, 1, at - h);
        let inner = profile[h % 8] * (1 - b) + profile[(h + 1) % 8] * b;
        let edge = Math.min(abs((dx > 0 ? 1 - cx : cx) / (dx || .00001)), abs((dy > 0 ? 1 - cy : cy) / (dy || .00001)));
        let organic = .044 * sin(7 * a + i * 3) + .023 * sin(13 * a - i * 2) + .014 * cos(21 * a + i);
        inner = clamp(inner * (1 + organic), .165, .975);
        for (let j = 0; j <= W; j++) {
          let u = j / W, mask = (u * 1.65 - .325), v = (l + mask) / 6;
          let rr = inner + (1 - inner) * v + .065 * (1 - inner) * sin(v * PI) * sin(a * 5 + i + v * 2);
          let x = cx + dx * edge * rr, y = cy + dy * edge * rr;
          let depth = 12.9 - 4.4 * (l + .5) / 6 - .21 * mask + .23 * sin(a * 3 + v * 2 + i) + .1 * cos(9 * a - i * .5);
          let outerBend = 1 + .39 * sstep(.70, 1, v); let sx = (x - cx) * (depth - 1.9) * 1.62 * outerBend, sy = (cy - y) * (depth - 1.9) * .95 * outerBend; depth += .48 * sstep(.76, 1, v);
          vs.push(x, y, sx, sy, -depth, mask, v, l);
          if (k * j) idx.push(n - W - 2, n - 1, n, n - W - 2, n, n - W - 1);
          n++;
        }
      }
    }
    return { sommets: new Float32Array(vs), indices: new Uint16Array(idx) };
  }

  const ENTETE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
float sst(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.0,1.0); return t*t*(3.0-2.0*t); }
`;
  const LUMIERE = `
float beamAt(vec3 p,vec3 source,vec3 aim){
 vec3 l=normalize(p-source);
 float cosA=dot(l,aim);
 return .25*smoothstep(.815,.992,cosA)+.75*smoothstep(.93,.996,cosA);
}
vec3 sparkLight(vec3 p){ return vec3(0.); }
`;
  const VS = `
attribute vec2 uv;attribute vec3 shape,band;
uniform mat4 vp;uniform float z,t,drift,life;
varying vec2 coord;varying vec4 Q;varying vec3 world;
void main(){
 float w=sin(t*.72+uv.x*22.+uv.y*7.+z)+.65*sin(t*.43-uv.y*15.);
 float wind=w*life*(.032+.024*band.y)*(1.-.72*uv.y);
 vec3 p=shape+vec3(wind+drift,wind*.5,z+wind*.62);
 world=p;gl_Position=vp*vec4(p,1.);
 coord=uv;Q=vec4(gl_Position.w,band);
}`;
  const fs = (entete, lumiere) => entete + `
uniform sampler2D ink;
uniform vec4 crop;
uniform float t,lamp,life,id,scatter,phase,depthOnly,ouvert,fade,eclat;
uniform vec3 fog,eye,L[2],D;
varying vec2 coord;varying vec4 Q;varying vec3 world;
` + lumiere + `
void main(){
 float d=Q.x;
 vec2 p=coord;
 float wave=sin(p.x*53.+sin(p.y*18.-t*.56)+t*.83)+.6*sin(p.y*46.+t*.42);
 p+=vec2(.00062,.00041)*wave*scatter*(1.+life);
 vec3 c=texture2D(ink,crop.xy+crop.zw*clamp(p,.001,.999)).rgb;
 float hot=max(c.r,max(c.g,c.b));
 float rim=.06*wave+.19*(hot-.2);
 float a=smoothstep(-.33,.065,Q.y+rim)*smoothstep(1.33,.94,Q.y+rim);
 if(Q.w<.5)a*=smoothstep(-.055,.084,Q.z+rim*.06);
 if(Q.w>4.5)a*=smoothstep(1.02,.92,Q.z);
 vec2 borders=min(coord,1.-coord);
 float outer=min(borders.x,borders.y);
 float margin=.066+.223*smoothstep(8.,15.,d);
 float strand=.014*sin(18.*coord.x+id)+.009*sin(25.*coord.y+id*3.);
 a*=smoothstep(.002,margin+strand,outer);
 a*=1.-smoothstep(.66+strand,.98,Q.z)*smoothstep(7.,10.6,d)*.78;
 float clear=1.-smoothstep(.2,.76,hot);
 a*=1.-clear*.83*smoothstep(10.,15.,d);
 a*=1.-smoothstep(10.,17.2,d);a*=1.-.8*smoothstep(.71,1.,Q.z)*smoothstep(9.,14.,d);
 if(ouvert>.5&&coord.y<.39)a*=smoothstep(.02,.37,coord.y)+.8*smoothstep(.22,.6,hot);
 a=min(a,1.)*fade;
 if(depthOnly>.5){
   if(a<.48)discard;
   gl_FragColor=vec4(0.);return;
 }
 if(a<.009)discard;
 float beam=beamAt(world,L[0],D)+beamAt(world,L[1],D);
 float gleam=.5+.5*sin(p.x*24.+p.y*6.+t*.74+sin(p.y*12.+t*.48)+id);
 float glint=pow(abs(.5+.5*cos(p.y*28.+sin(p.x*7.+t*.26)-t*1.48)),6.);
 float glow=smoothstep(.22,.91,hot)*(1.12*life+.1);

 float lit=lamp*(.24+.56*beam)*exp(-.038*d);
 c*=.26+.19*life+.71*lit+glow*(.26+.32*gleam+.22*glint);
 c+=c.bgr*phase*gleam*glow*.23;
 if(eclat>0.){
  // éclat : les petites lueurs vivantes peintes dans le tableau (points clairs et saturés) brillent et scintillent d'elles-mêmes
  vec3 s0=texture2D(ink,crop.xy+crop.zw*clamp(p,.001,.999)).rgb;
  float h0=max(s0.r,max(s0.g,s0.b)),sat=h0-min(s0.r,min(s0.g,s0.b));
  float sp=eclat*smoothstep(.06,.25,sat)*smoothstep(.08,.4,h0)*(.6+.4*sin(t*1.7+p.x*61.+p.y*37.)*sin(t*.9+p.y*53.));
  c+=sp*s0/max(h0,.05)*.85;
 }
 c+=sparkLight(world)*(.13+.49*c);c=c/(1.+.44*max(c-.69,vec3(0.)));
 c=mix(c,fog,.83*smoothstep(9.8,20.,d));
 gl_FragColor=vec4(a*c,a);
}`;

  // Compilateur minimal (si l'hôte n'en fournit pas) : smoothstep défini aussi pour des bornes inversées (sst).
  function programmeParDefaut(gl) {
    return (vs, f, attr) => {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('TROUEE : ' + gl.getShaderInfoLog(s)); return s; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f.replace(/smoothstep\(/g, 'sst(')));
      attr.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('TROUEE : ' + gl.getProgramInfoLog(p));
      const u = {}; return { p, loc: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) };
    };
  }

  function creer(gl, opts = {}) {
    const compile = opts.programme || programmeParDefaut(gl);
    const prog = compile(VS, fs(opts.entete || ENTETE, opts.lumiere || LUMIERE), ['uv', 'shape', 'band']);
    const cache = new Map();
    function maillage(r) {
      const cle = JSON.stringify([r.centre, r.profil, r.graine || 0]);
      let m = cache.get(cle); if (m) return m;
      const g = geometrie(r);
      const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, g.sommets, gl.STATIC_DRAW);
      const ix = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.indices, gl.STATIC_DRAW);
      m = { v, ix, n: g.indices.length }; cache.set(cle, m); return m;
    }
    function oublier() { for (const m of cache.values()) { gl.deleteBuffer(m.v); gl.deleteBuffer(m.ix); } cache.clear(); }
    function dessiner(e, liste) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.useProgram(prog.p);
      gl.activeTexture(gl.TEXTURE0); const l = prog.loc;
      gl.uniformMatrix4fv(l('vp'), false, e.vp); gl.uniform1f(l('t'), e.t); gl.uniform1f(l('lamp'), e.lamp);
      gl.uniform1f(l('scatter'), e.scatter); gl.uniform3fv(l('fog'), e.fog); gl.uniform3fv(l('D'), e.D);
      gl.uniform3fv(l('L'), e.L); gl.uniform3fv(l('eye'), e.eye); if (e.uniformes) e.uniformes(l);
      gl.uniform1i(l('ink'), 0);
      for (let pass = 0; pass < 2; pass++) {
        gl.uniform1f(l('depthOnly'), pass);
        gl.depthMask(pass === 1); gl.colorMask(!pass, !pass, !pass, !pass);
        for (const o of liste) {
          const m = o.maillage;
          gl.bindTexture(gl.TEXTURE_2D, o.texture); gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
          for (let a = 0; a < 6; a++) { if (a < 3) gl.enableVertexAttribArray(a); else gl.disableVertexAttribArray(a); }
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 8); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ix);
          gl.uniform4fv(l('crop'), o.crop || [0, 0, 1, 1]); gl.uniform1f(l('phase'), e.phase || 0);
          gl.uniform1f(l('z'), o.z); gl.uniform1f(l('life'), o.vivacite);
          gl.uniform1f(l('drift'), o.drift || 0); gl.uniform1f(l('id'), o.id || 0); gl.uniform1f(l('ouvert'), o.ouvert ? 1 : 0);
          gl.uniform1f(l('fade'), o.fade ?? 1); gl.uniform1f(l('eclat'), o.eclat || 0);
          gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
        }
      }
      gl.colorMask(true, true, true, true);
    }
    return { maillage, dessiner, oublier, programme: prog };
  }
  // case d'une planche 2×2 (q = 0…3), ou l'image entière (q = −1)
  function caseUV(q) { return q === -1 ? [0, 0, 1, 1] : [(q & 1) * .5 + .003, (q >> 1) * .5 + .004, .494, .492]; }
  return { creer, geometrie, caseUV, VS, fs, ENTETE, LUMIERE, NIVEAUX };
})();
