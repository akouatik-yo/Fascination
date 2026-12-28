/* Astéria — le cœur : outils communs (hasard à graine, bornes, lissages), gestes sur le canevas,
   qualité adaptative, transition « en hublot » entre deux destinations, bruit simplex, textures du ciel,
   matériau de points d'étoiles.
   Code du module reçu (lot 6), dé-minifié et découpé : les noms des variables locales sont ceux du paquet minifié,
   les noms de premier niveau ont été rendus lisibles.
   Bruit simplex : d'après simplex-noise 4.0.3 (J. Wagner, licence MIT, voir LICENCE-simplex-noise-MIT.txt).
   Rendu : three.js (THREE, global), voir CONTRAT-RENDU dans asteria-moteur.js. */
function hasardGraine(c) {
  let t = c >>> 0;
  return function () {
    ((t |= 0), (t = (t + 1831565813) | 0));
    let A = Math.imul(t ^ (t >>> 15), 1 | t);
    return ((A = (A + Math.imul(A ^ (A >>> 7), 61 | A)) ^ A), ((A ^ (A >>> 14)) >>> 0) / 4294967296);
  };
}
function borne(c, t, A) {
  return Math.max(t, Math.min(A, c));
}
function melange(c, t, A) {
  return c + (t - c) * A;
}
function amortir(c, t, A, n) {
  return melange(c, t, 1 - Math.exp(-A * n));
}
function lisseEntre(c, t, A) {
  const n = borne((A - c) / (t - c), 0, 1);
  return n * n * (3 - 2 * n);
}
// le doigt filtré « One Euro » (Casiez, Roussel, Vogel 2012), comme dans Nimbus, Lave et Sable
function unEuro(fc = 1.4, beta = 0.02, dc = 1) {
  let x = null,
    dx = 0,
    t0 = 0;
  const a = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
  return {
    f(v, t) {
      if (x === null) {
        x = v;
        t0 = t;
        return v;
      }
      const dt = Math.max(1e-3, (t - t0) / 1000);
      t0 = t;
      dx += a(dc, dt) * ((v - x) / dt - dx);
      x += a(fc + beta * Math.abs(dx), dt) * (v - x);
      return x;
    },
  };
}
function gestesSurCanevas(c, t) {
  const A = new Map();
  let n = 0,
    p = false,
    l = null;
  const u = () => {
      const O = Array.from(A.values());
      if (O.length < 2) return 0;
      const I = O[0].x - O[1].x,
        b = O[0].y - O[1].y;
      return Math.hypot(I, b);
    },
    o = (O) => {
      (O.button !== 0 && O.pointerType === "mouse") ||
        (c.setPointerCapture(O.pointerId),
        A.set(O.pointerId, {
          x: O.clientX,
          y: O.clientY,
          startX: O.clientX,
          startY: O.clientY,
          moved: false,
          debut: O.timeStamp,
        }),
        A.size === 1 && (l = { x: O.clientX, y: O.clientY, pointerId: O.pointerId }),
        t.onInteract?.(),
        A.size === 1
          ? ((p = true), t.onHoldChange?.(true))
          : A.size === 2 && ((l = null), (n = u()), p && ((p = false), t.onHoldChange?.(false))));
    },
    i = (O) => {
      const I = A.get(O.pointerId);
      if (!I) return;
      let b = 0,
        H = 0,
        fx = I.x,
        fy = I.y;
      if (A.size === 1) {
        // B2 : tous les points groupés du navigateur passent par le filtre One Euro, à leur heure ; le point prédit
        // avance un peu l'image sur le doigt (demi-avance, comme dans le ciel de Nimbus). Le déplacement envoyé à la
        // scène est celui du doigt filtré ; sans ces méthodes : le point brut, comme avant.
        let pts = [];
        try {
          pts = O.getCoalescedEvents ? O.getCoalescedEvents() : [];
        } catch {}
        if (!I.filtreX) {
          I.filtreX = unEuro();
          I.filtreY = unEuro();
          I.filtreX.f(I.x, O.timeStamp - 16);
          I.filtreY.f(I.y, O.timeStamp - 16);
          I.fx = I.x;
          I.fy = I.y;
        }
        for (const q of pts.length ? pts : [O]) {
          fx = I.filtreX.f(q.clientX, q.timeStamp);
          fy = I.filtreY.f(q.clientY, q.timeStamp);
        }
        let pr = null;
        try {
          const P = O.getPredictedEvents ? O.getPredictedEvents() : [];
          pr = P.length ? P[P.length - 1] : null;
        } catch {}
        if (pr) {
          fx += (pr.clientX - O.clientX) * 0.5;
          fy += (pr.clientY - O.clientY) * 0.5;
        }
        b = fx - I.fx;
        H = fy - I.fy;
        I.fx = fx;
        I.fy = fy;
      }
      if (
        (Math.hypot(O.clientX - I.startX, O.clientY - I.startY) > (O.pointerType === "touch" ? 12 : 7) && (I.moved = true),
        A.set(O.pointerId, { ...I, x: O.clientX, y: O.clientY }),
        A.size === 1)
      )
        t.onDrag?.(b, H);
      else if (A.size >= 2) {
        A.get(O.pointerId).filtreX = null; // au retour à un seul doigt, le filtre repart du doigt
        const B = u();
        if (n > 0 && B > 0) {
          const j = (B - n) / Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.45);
          const [P, Q] = A.values(),
            r = c.getBoundingClientRect();
          // le deuxième argument (écart réel des doigts, leur milieu) sert au zoom continu du système
          t.onPinch?.(j, { rapport: B / n, x: (P.x + Q.x) / 2 - r.left, y: (P.y + Q.y) / 2 - r.top });
        }
        n = B;
      }
    },
    g = (O) => {
      const I = A.get(O.pointerId);
      (I && !I.moved && l?.pointerId === O.pointerId && A.size === 1 && t.onTap?.(O.clientX, O.clientY, { debut: I.debut, fin: O.timeStamp }),
        A.size === 1 && (l = null),
        A.delete(O.pointerId));
      try {
        c.hasPointerCapture(O.pointerId) && c.releasePointerCapture(O.pointerId);
      } catch {}
      (A.size < 2 && (n = 0), A.size === 0 && p && ((p = false), t.onHoldChange?.(false)));
    },
    d = (O) => {
      (O.preventDefault(), t.onInteract?.());
      const I = borne(-O.deltaY / 600, -0.35, 0.35);
      const r = c.getBoundingClientRect();
      t.onPinch?.(I, { rapport: Math.exp(I * 0.9), x: O.clientX - r.left, y: O.clientY - r.top, molette: true });
    };
  return (
    c.addEventListener("pointerdown", o),
    c.addEventListener("pointermove", i),
    c.addEventListener("pointerup", g),
    c.addEventListener("pointercancel", g),
    c.addEventListener("wheel", d, { passive: false }),
    () => {
      (c.removeEventListener("pointerdown", o),
        c.removeEventListener("pointermove", i),
        c.removeEventListener("pointerup", g),
        c.removeEventListener("pointercancel", g),
        c.removeEventListener("wheel", d));
    }
  );
}
/* Données lourdes chargées après l'ouverture, un fichier à la fois (décodage étalé) : chargerDonnees("asteria-….js") rend une
   promesse. Fichiers séparés : une balise script. Page seule : le texte est dans un bloc inerte <script type="text/plain" data-fichier>
   compressé, défait dans un flux hors du fil principal. */
const chargerDonnees = (() => {
  const faits = new Map();
  let file = Promise.resolve();
  const poser = (src, revoquer) =>
    new Promise((ok, non) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => (revoquer && URL.revokeObjectURL(src), s.remove(), ok());
      s.onerror = () => (s.remove(), non(new Error("données introuvables : " + src)));
      document.head.append(s);
    });
  const un = async (nom) => {
    const bloc = document.querySelector(`script[data-fichier="${nom}"]`);
    if (!bloc) return poser(nom);
    const r = await fetch("data:application/octet-stream;base64," + bloc.textContent);
    const flux = r.body.pipeThrough(new DecompressionStream("gzip"));
    const b = await new Response(flux).blob();
    bloc.textContent = "";
    return poser(URL.createObjectURL(new Blob([b], { type: "text/javascript" })), true);
  };
  return (nom) => {
    if (!faits.has(nom)) {
      const p = file.then(() => un(nom));
      file = p.catch(() => {});
      p.catch(() => faits.delete(nom));
      faits.set(nom, p);
    }
    return faits.get(nom);
  };
})();
class QualiteAdaptative {
  currentDpr = 1.25;
  mode = "auto";
  frameAccum = 0;
  timeAccum = 0;
  lastFps = 60;
  sceneMultiplier = 1;
  constructor(t = "auto") {
    ((this.mode = t), (this.currentDpr = this.computeBaseDpr()));
  }
  computeBaseDpr() {
    const t = Math.min(window.devicePixelRatio || 1, 2),
      A = navigator.maxTouchPoints > 0;
    return this.mode === "tablet"
      ? Math.min(t, 1.1)
      : this.mode === "high"
        ? t
        : A
          ? Math.min(t, 1.35)
          : Math.min(t, 1.75);
  }
  setMode(t) {
    ((this.mode = t), (this.currentDpr = this.computeBaseDpr()), (this.plafond = 99), (this.durees = []), (this.temps = this.lentes = this.bloque = 0));
  }
  setSceneMultiplier(t) {
    this.sceneMultiplier = t;
  }
  getEffectiveDpr() {
    return borne(this.currentDpr * this.sceneMultiplier, Math.min(this.plancher(), this.currentDpr), 2);
  }
  getFps() {
    return this.lastFps;
  }
  /* Définition selon la cadence, même politique que le juge commun (briques/qualite) : 24 images par seconde suffisent. On ne
     descend que si l'image est lente pour de bon (moyenne sans les extrêmes sur 2 s, deux fois de suite, ou une fois très lente) ;
     on remonte dès qu'elle coule. Plancher : 0,55 de la toile (1100 points de large sur la tablette ; avant, 826) : Jupiter, Io et Europe étaient déjà à 30 à 826 ; le mode Économie garde 0,62. */
  durees = [];
  temps = 0;
  lentes = 0;
  horloge = 0;
  bloque = 0;
  plafond = 99;
  plancher() {
    return this.mode === "auto" ? Math.min(window.devicePixelRatio || 1, 1.85) * 0.55 : this.mode === "tablet" ? 0.62 : 0.48;
  }
  sample(t) {
    if (this.mode === "high") return false;
    this.horloge += Math.min(t, 0.25);
    if (this.horloge < 2 || !(t > 0 && t < 1)) return false; // l'ouverture et les gels (une seconde et plus) ne comptent pas
    this.durees.push(Math.min(t, 0.5));
    this.temps += Math.min(t, 0.5);
    if (this.temps < 2 || this.durees.length < 12) return false;
    const s = this.durees.sort((a, b) => a - b),
      c = s.slice(Math.floor(s.length * 0.1), Math.max(1, Math.ceil(s.length * 0.8))),
      m = c.reduce((a, b) => a + b, 0) / c.length;
    this.lastFps = Math.round(1 / m);
    this.durees = [];
    this.temps = 0;
    if (this.horloge > this.bloque + 20) this.plafond = 99; // un palier trop cher reste interdit une demi-minute
    const n = this.mode === "tablet" ? Math.min(window.devicePixelRatio || 1, 1.1) : Math.min(window.devicePixelRatio || 1, 1.85),
      bas = Math.min(this.plancher(), n),
      cur = this.currentDpr;
    if (m > 0.0425) {
      if (m < 0.068 && ++this.lentes < 2) return false;
      this.lentes = 0;
      if (cur <= bas + 0.001) return false;
      this.plafond = cur - 0.01;
      this.bloque = this.horloge + 10;
      return ((this.currentDpr = Math.max(bas, cur - (m > 0.068 ? 0.2 : 0.1))), true);
    }
    this.lentes = 0;
    const suite = Math.min(n, cur + 0.12);
    if (m < 0.029 && this.horloge >= this.bloque && suite > cur + 0.02 && suite <= this.plafond)
      return ((this.currentDpr = suite), true);
    return false;
  }
}
function creerTransition(c, t) {
  const A = (I) => {
      let b = new THREE.TextureLoader().load(I);
      return ((b.wrapS = b.wrapT = THREE.MirroredRepeatWrapping), b);
    },
    n = {
      a: { value: null },
      b: { value: null },
      m: { value: 0 },
      pixel: { value: new THREE.Vector2() },
      timer: { value: 0 },
      aspect: { value: 1 },
      thrust: { value: 0 },
      travel: { value: 0 },
      mask: { value: 0 },
      density: { value: 0 },
      course: { value: 0 },
      hd: { value: 1 },
      // contrat de rendu : 1 quand la scène A (ou B) rend de la lumière linéaire, tirée ici
      linA: { value: 0 },
      linB: { value: 0 },
      expoA: { value: 1 },
      expoB: { value: 1 },
      gainA: { value: 1 },
      gainB: { value: 1 },
      eclats: { value: 0 },
      doux: { value: 0 },
      nuitA: { value: 0.75 },
      nuitB: { value: 0.75 },
      far: { value: A(IMG_TRANSITION_VOIE_LACTEE) },
      dust: { value: A(IMG_TRANSITION_POUSSIERE) },
      veil: { value: A(IMG_TRANSITION_VOILE) },
    },
    p = new THREE.ShaderMaterial({
      uniforms: n,
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `
 varying vec2 v;uniform sampler2D a,b,far,dust,veil;uniform float m,timer,aspect,thrust,course,density,hd,mask,linA,linB,expoA,expoB,nuitA,nuitB,eclats,doux,gainA,gainB;uniform vec2 pixel;
 // TIRAGE COMMUN (contrat de rendu, B1) : appliqué aux seules scènes en lumière linéaire (linA, linB).
 // Même fin d'image que le ciel de Nimbus (nimbus-lumiere.js, « develop ») : AgX de jour (approximation adaptée de
 // three.js, MIT), épaule neutre de nuit qui garde les émissions étroites, mêlés par « nuit » (0 : AgX, 1 : épaule
 // de nuit ; le cosmos est une nuit, défaut .75). L'exposition multiplie la lumière avant la courbe (1 = neutre).
 vec3 agx(vec3 lightValue){
 const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
 const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
 const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
 const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
 vec3 x=inset*to2020*lightValue;
 x=clamp((log2(max(x,vec3(0.00001)))+12.47393)/16.5,0.,1.);
 vec3 q=x*x,r=q*q;
 vec3 s=15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
 vec3 y=toSRGB*pow(max(vec3(0.0),outset*s),vec3(2.2));
 float lum=dot(y,vec3(0.2126,0.7152,0.0722));
 return max(vec3(0.0),mix(vec3(lum),y,1.16));
 }
 vec3 tirage(vec3 c,float expo,float nuit){
 c=max(c*expo,vec3(0.));
 float peak=max(1e-6,max(c.r,max(c.g,c.b)));
 float excess=max(0.,peak-1.75);
 vec3 bounded=c*((peak-excess+excess/(1.+excess/2.8))/peak);
 vec3 jour=agx(bounded);
 jour*=min(1.,.923/max(1e-5,max(jour.r,max(jour.g,jour.b))));
 float over=max(0.,peak-.53);
 float mapped=peak-over+over/(1.+over/.47);
 vec3 n=mix(c*(mapped/peak),vec3(mapped),over/(over+6.4));
 return pow(max(mix(jour,n,nuit),vec3(0.)),vec3(1./2.2));
 }
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 mat2 rot(float w){return mat2(cos(w),sin(w),-sin(w),cos(w));}
 vec4 field(sampler2D tex,vec2 p){
 vec4 c=texture2D(tex,p);
 if(hd>.5){
 vec3 g=textureLod(tex,p,3.3).rgb;
 vec3 h=textureLod(tex,p,5.25).rgb;
 c.rgb+=max(g-.052,0.)*.095+max(h-.034,0.)*.085;
 }
 return c;
 }
 void main(){
 vec2 q=v-.5,p=q*vec2(aspect,1.);
 float l=length(p);
 float stepZ=m*m*(3.-2.*m),s=sin(m*3.14159265);
 vec2 axis=vec2(cos(course),sin(course));
 vec2 outUV=q;
 float reveal=0.;
 if(m>.0){
 float eye=smoothstep(.03,.81,m);
 outUV=rot(.075*axis.x*eye*(1.-doux))*q*(1.-.94*eye*(1.-.7*doux))+axis*.29*eye*(1.-.7*doux);
 }
 vec4 c=field(a,.5+outUV);
 if(linA>.5)c.rgb=tirage(c.rgb,expoA,nuitA);else c.rgb*=gainA;
 if(m>0.){
 float passage=smoothstep(.06,.98,m);
 float mag=.045+.955*passage+.025*sin(3.14159265*passage);
 vec2 center=axis*.135*(1.-passage);
 vec2 dest=rot(-.11*axis.y*(1.-passage))*(q-center)/mag;
 float d=length((q-center)*vec2(aspect,1.));
 float rim=max(abs(dest.x),abs(dest.y));
 float edge=1.-smoothstep(.5-max(.0001,.19*(1.-smoothstep(.53,1.,m))),.5,rim);
 float open=smoothstep(.968,1.,m);
 vec4 other=field(b,clamp(.5+dest,0.,1.));
 if(linB>.5)other.rgb=tirage(other.rgb,expoB,nuitB);else other.rgb*=gainB;
 float occlusion=1.-smoothstep(-.26,.24,d-.92*passage+.95*(1.-passage)*.26);
 float approach=smoothstep(.0,.32,m);
 float entry=approach*mix(edge,1.,open);
 float past=1.-smoothstep(.15,.83,m);
 c=c*past*(1.-occlusion*entry)+other*entry*(.32+.68*smoothstep(.18,.68,m));
 }
 vec2 gal=rot(.48+.25*sin(timer*.017)+course)*p;
 vec2 sky=vec2(.28+.19*sin(.013*timer+course),.46+.098*cos(.026*timer))+gal*vec2(.35,.68);
 vec3 background=texture2D(far,sky).rgb*vec3(.48,.53,.74);
 vec3 clouds=texture2D(dust,.52+rot(course*.4)*p*.46+vec2(.138*cos(.016*timer),.19*sin(.008*timer))).rgb;
 background+=clouds.bgr*vec3(.29,.25,.40);
 float air=(1.-clamp(c.a,0.,1.)*mask)*density;
 background*=vec3(.76,.71,.88);
 background=mix(background,background.bgr,.34+.32*cos(course));
 c.rgb+=background*air;
 if(m>.0001){
 float depth=m*m;
 vec2 ray=rot(course*.4+.057*m)*p;
 vec2 limb=.5+ray*(1.12-.91*depth);
 vec3 wisp=texture2D(veil,limb).rgb;
 float road=pow(s,2.4)*smoothstep(.025,.52,l);
 c.rgb+=road*(1.-.6*doux)*(.40*wisp*vec3(.65,.8,1.)+.29*background);
 }
 vec3 rgb=max(c.rgb,vec3(0.));
 rgb=pow(rgb,vec3(.948))*(1.035-.27*dot(q,q));
 // éclats limités : plafond doux de luminance (les blancs francs et les sauts de lumière sont adoucis)
 if(eclats>.001){float lu=dot(rgb,vec3(.2126,.7152,.0722));float cap=.74;float ex=max(lu-cap,0.);rgb*=mix(1.,(cap+ex/(1.+ex*7.))/max(lu,1e-4),eclats);}
 rgb+=vec3(.003,.007,.015)+.0038*(hash(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(rgb,1.);
 }`,
    }),
    l = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), p);
  ((l.renderOrder = -5), c.add(l));
  const u = new THREE.BufferGeometry(),
    o = hasardGraine(2590),
    i = 3200,
    g = new Float32Array(i * 3),
    d = new Float32Array(i * 2);
  for (let I = 0; I < i; I++)
    (g.set([(o() - 0.5) * 17, (o() - 0.5) * 10, o() * 10], 3 * I), d.set([o(), o()], 2 * I));
  (u.setAttribute("position", new THREE.BufferAttribute(g, 3)),
    u.setAttribute("mag", new THREE.BufferAttribute(d, 2)));
  const O = new THREE.Points(
    u,
    new THREE.ShaderMaterial({
      uniforms: n,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      transparent: true,
      vertexShader: `
 attribute vec2 mag;uniform float travel,aspect,thrust,timer;uniform vec2 pixel;varying vec3 colorStar;varying float strength;varying vec2 angle;
 void main(){
 vec3 pt=position;float z=mod(pt.z-travel,10.);
 pt.xy+=vec2(.11*cos(timer*.048+mag.x),.079*sin(timer*.061+mag.y));
 vec2 clip=pt.xy/vec2(aspect,1.)*2./max(.15,z);
 strength=smoothstep(.25,1.5,z)*(1.-smoothstep(8.,10.,z))*(.48+.52*mag.x)*thrust;
 float h=pow(abs(mag.y),8.);
 gl_PointSize=clamp((1.35+6.*h)*6./max(z,.3)/pixel.y/690.,1.,45.);
 angle=normalize(pt.xy);
 colorStar=mix(vec3(.48,.73,1.),vec3(1.,.75,.48),step(.74,mag.x));
 gl_Position=vec4(clip,.1,1.);
 }`,
      fragmentShader: `
 varying vec3 colorStar;varying float strength;varying vec2 angle;
 void main(){vec2 p=gl_PointCoord*2.-1.;p.y*=-1.;float d=dot(p,p);float across=dot(p,vec2(-angle.y,angle.x));
 float light=exp(-d*10.)+.17*exp(-d*3.)+.5*exp(-abs(across)*23.-d*3.);
 gl_FragColor=vec4(colorStar*light,strength);
 }`,
    }),
  );
  return ((O.frustumCulled = false), c.add(O), n);
}
const uJ = 1 / 3;
const mn = 1 / 6;
const zg = (c) => Math.floor(c) | 0;
const Lg = new Float64Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1,
  0, -1, -1,
]);
function creerBruitSimplex3D(c = Math.random) {
  const t = tablePermutation(c),
    A = new Float64Array(t).map((l) => Lg[(l % 12) * 3]),
    n = new Float64Array(t).map((l) => Lg[(l % 12) * 3 + 1]),
    p = new Float64Array(t).map((l) => Lg[(l % 12) * 3 + 2]);
  return function (u, o, i) {
    let g, d, O, I;
    const b = (u + o + i) * uJ,
      H = zg(u + b),
      B = zg(o + b),
      j = zg(i + b),
      T = (H + B + j) * mn,
      W = H - T,
      m = B - T,
      U = j - T,
      V = u - W,
      J = o - m,
      C = i - U;
    let y, K, P, M, E, z;
    V >= J
      ? J >= C
        ? ((y = 1), (K = 0), (P = 0), (M = 1), (E = 1), (z = 0))
        : V >= C
          ? ((y = 1), (K = 0), (P = 0), (M = 1), (E = 0), (z = 1))
          : ((y = 0), (K = 0), (P = 1), (M = 1), (E = 0), (z = 1))
      : J < C
        ? ((y = 0), (K = 0), (P = 1), (M = 0), (E = 1), (z = 1))
        : V < C
          ? ((y = 0), (K = 1), (P = 0), (M = 0), (E = 1), (z = 1))
          : ((y = 0), (K = 1), (P = 0), (M = 1), (E = 1), (z = 0));
    const R = V - y + mn,
      Z = J - K + mn,
      D = C - P + mn,
      Q = V - M + 2 * mn,
      nt = J - E + 2 * mn,
      et = C - z + 2 * mn,
      at = V - 1 + 3 * mn,
      h = J - 1 + 3 * mn,
      tt = C - 1 + 3 * mn,
      kt = H & 255,
      f = B & 255,
      ct = j & 255;
    let st = 0.6 - V * V - J * J - C * C;
    if (st < 0) g = 0;
    else {
      const Zt = kt + t[f + t[ct]];
      ((st *= st), (g = st * st * (A[Zt] * V + n[Zt] * J + p[Zt] * C)));
    }
    let Ct = 0.6 - R * R - Z * Z - D * D;
    if (Ct < 0) d = 0;
    else {
      const Zt = kt + y + t[f + K + t[ct + P]];
      ((Ct *= Ct), (d = Ct * Ct * (A[Zt] * R + n[Zt] * Z + p[Zt] * D)));
    }
    let Bt = 0.6 - Q * Q - nt * nt - et * et;
    if (Bt < 0) O = 0;
    else {
      const Zt = kt + M + t[f + E + t[ct + z]];
      ((Bt *= Bt), (O = Bt * Bt * (A[Zt] * Q + n[Zt] * nt + p[Zt] * et)));
    }
    let v = 0.6 - at * at - h * h - tt * tt;
    if (v < 0) I = 0;
    else {
      const Zt = kt + 1 + t[f + 1 + t[ct + 1]];
      ((v *= v), (I = v * v * (A[Zt] * at + n[Zt] * h + p[Zt] * tt)));
    }
    return 32 * (g + d + O + I);
  };
}
function tablePermutation(c) {
  const A = new Uint8Array(512);
  for (let n = 0; n < 512 / 2; n++) A[n] = n;
  for (let n = 0; n < 512 / 2 - 1; n++) {
    const p = n + ~~(c() * (256 - n)),
      l = A[n];
    ((A[n] = A[p]), (A[p] = l));
  }
  for (let n = 256; n < 512; n++) A[n] = A[n - 256];
  return A;
}
const IMAGES_CIEL = Object.assign({
  "../sky/bubble.webp": IMG_PHOTO_BULLE,
  "../sky/butterfly.webp": IMG_PHOTO_PAPILLON,
  "../sky/clouds.webp": IMG_CARTE_TERRE_NUAGES,
  "../sky/cluster.webp": IMG_PHOTO_NGC3603,
  "../sky/earth.webp": IMG_CARTE_TERRE,
  "../sky/relief.webp": IMG_CARTE_TERRE_RELIEF,
  "../sky/jupiter.webp": IMG_CARTE_JUPITER,
  "../sky/lagoon.webp": IMG_PHOTO_LAGUNE,
  "../sky/m104.webp": IMG_PHOTO_M104,
  "../sky/m13.webp": IMG_PHOTO_M13,
  "../sky/m31.webp": IMG_PHOTO_M31,
  "../sky/m51.webp": IMG_PHOTO_M51,
  "../sky/mars.webp": IMG_CARTE_MARS,
  "../sky/mercury.webp": IMG_CARTE_MERCURE,
  "../sky/moon.webp": IMG_CARTE_LUNE,
  "../sky/neptune.webp": IMG_CARTE_NEPTUNE,
  "../sky/night.webp": IMG_CARTE_TERRE_NUIT,
  "../sky/orion2.webp": IMG_PHOTO_ORION,
  "../sky/pillars.webp": IMG_PHOTO_PILIERS,
  "../sky/saturn.webp": IMG_CARTE_SATURNE,
  "../sky/sun.webp": IMG_CARTE_SOLEIL,
  "../sky/tarantula.webp": IMG_PHOTO_TARENTULE,
  "../sky/uranus.webp": IMG_CARTE_URANUS,
  "../sky/venus.webp": IMG_CARTE_VENUS,
});
function chargerTextureCiel(c) {
  const t = new THREE.TextureLoader().load(IMAGES_CIEL["../sky/" + c + ".webp"]);
  return ((t.anisotropy = 4), t);
}
const PHOTOS_EN_VOLUME = [
  "m31",
  "m51",
  "m104",
  "m13",
  "pillars",
  "lagoon",
  "butterfly",
  "bubble",
  "cluster",
  "tarantula",
  "orion2",
];
class MateriauPointsEtoiles extends THREE.PointsMaterial {
  constructor(t) {
    (super(t),
      (this.onBeforeCompile = (A) => {
        ((A.vertexShader =
          `varying float beam;
` +
          A.vertexShader.replace(
            "#include <logdepthbuf_vertex>",
            `
 float mag=fract(sin(dot(position,vec3(3.43,7.44,12.88)))*413.45);
 beam=smoothstep(.35,3.,-mvPosition.z)*(.53+.87*mag);
 gl_PointSize=clamp((1.8+9.*pow(mag,12.))*clamp(scale/320.,.72,2.)+.085*gl_PointSize,1.8,17.);
 #include <logdepthbuf_vertex>`,
          )),
          (A.fragmentShader =
            `varying float beam;
` +
            A.fragmentShader.replace(
              "#include <color_fragment>",
              `
 #include <color_fragment>
 vec2 q=gl_PointCoord*2.-1.;float rr=dot(q,q);
 diffuseColor.a*=beam*(1.55*exp(-rr*12.)+.21*exp(-rr*4.))*(1.-smoothstep(.72,1.,rr));`,
            )));
      }));
  }
}
function gaussien(c) {
  const t = Math.max(1e-9, c()),
    A = c();
  return Math.sqrt(-2 * Math.log(t)) * Math.cos(2 * Math.PI * A);
}
