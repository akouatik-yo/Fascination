/* Astéria — la scène d'un système : le Système solaire (ouverture du module), Nyx et tout système de la Fabrique.
   Un seul zoom continu, du nuage d'Oort jusqu'au sol d'un astre. Contrat complet : NOTES.md, « Lot 10 ».
   Ce qui se branche s'il est là : GLOBE (astres vus de près), GEANTES, ROCHES, FABRIQUE (versions lointaines), CONFINS, MISSIONS, SOLEIL. */

/* ── corps ajoutés au Système solaire (éléments moyens J2000 des lunes : JPL, ssd.jpl.nasa.gov/sats/elem) ── */
(() => {
  const lune = (parentId, id, name, radiusKm, temperatureK, color, el, description) =>
      ye({
        id, name, parentId, kind: "moon", profile: "moon", radiusKm, temperatureK, color, accent: color, axialTiltDeg: 0,
        rotationHours: el[6] * 24,
        orbit: { a: el[0], e: el[1], argPeri: el[2], meanAnomaly: el[3], i: el[4], node: el[5], periodDays: el[6], unit: "km", frame: "laplace" },
        description, features: [],
      }),
    planete = (id) => xJ.planets.find((p) => p.id === id),
    trier = (p) => p.moons.sort((a, b) => a.orbit.a - b.orbit.a);
  planete("saturn").moons.push(
    lune("saturn", "mimas", "Mimas", 198.2, 64, "#c9ccd0", [186000, 0.02, 160.4, 275.3, 1.6, 66.2, 0.942422], "Petite lune de glace marquée d’un cratère immense, Herschel."),
    lune("saturn", "tethys", "Téthys", 531.1, 86, "#dfe3e6", [295000, 0.001, 335.3, 0, 1.1, 273, 1.887802], "Glace presque pure, fendue par la vallée d’Ithaca."),
    lune("saturn", "dione", "Dioné", 561.4, 87, "#cfd2d4", [377700, 0.002, 116, 212, 0, 0, 2.736916], "Falaises de glace claires sur une face sombre."),
    lune("saturn", "rhea", "Rhéa", 763.8, 76, "#c4c5c4", [527200, 0.001, 44.3, 31.5, 0.3, 133.7, 4.517503], "Deuxième lune de Saturne, couverte de cratères."),
    lune("saturn", "iapetus", "Japet", 734.5, 110, "#a89a86", [3561700, 0.028, 254.5, 74.8, 7.6, 86.5, 79.331002], "Une face noire, une face blanche et une crête à l’équateur."),
  );
  Object.assign(planete("saturn").moons.find((m) => m.id === "enceladus").orbit, { e: 0.005, argPeri: 119.5, meanAnomaly: 57, i: 0, node: 0 });
  planete("uranus").moons.push(
    lune("uranus", "ariel", "Ariel", 578.9, 60, "#c7c8c8", [190929, 0.001, 9.6, 193.5, 0, 0, 2.520379], "La plus claire des lunes d’Uranus, parcourue de failles."),
    lune("uranus", "umbriel", "Umbriel", 584.7, 75, "#77787a", [265986, 0.004, 183.4, 253, 0.1, 174.8, 4.144177], "Sombre et ancienne, avec un anneau clair dans un cratère."),
    lune("uranus", "oberon", "Obéron", 761.4, 75, "#a39a92", [583511, 0.002, 132.2, 143.6, 0.1, 76.8, 13.463237], "La plus lointaine des grandes lunes d’Uranus."),
  );
  // Triton et Charon : orbites rapportées à l'équateur de leur planète (JPL)
  Object.assign(planete("neptune").moons[0].orbit, { i: 157.3, node: 177.7, argPeri: 0, meanAnomaly: 63, frame: "laplace" });
  Object.assign(planete("pluto").moons[0].orbit, { a: 19600, i: 0, node: 0, argPeri: 0, meanAnomaly: 304.1, periodDays: 6.387222, frame: "laplace" });
  for (const id of ["saturn", "uranus"]) trier(planete(id));
  Object.assign(planete("jupiter"), { aplatissement: 0.0649 });
  Object.assign(planete("saturn"), { aplatissement: 0.098 });
  Object.assign(planete("uranus"), { aplatissement: 0.0229 });
  Object.assign(planete("neptune"), { aplatissement: 0.0171 });
  // Cérès (éléments du JPL, SBDB, époque 2461200,5 ; anomalie ramenée à J2000 depuis le passage au périhélie)
  xJ.planets.splice(4, 0, Ra({
    id: "ceres", name: "Cérès", kind: "dwarf", profile: "moon", radiusKm: 469.7, temperatureK: 168, color: "#8d8a86", accent: "#d6d3d1",
    axialTiltDeg: 4, rotationHours: 9.074,
    orbit: { a: 2.766, e: 0.0797, i: 10.6, node: 80.2, argPeri: 73.3, meanAnomaly: 5.8, periodDays: 1680.3, unit: "AU", frame: "ecliptic" },
    description: "Planète naine de la ceinture d’astéroïdes, tachée de sels brillants.", features: [],
  }));
  xJ.star = { ...xJ.star, name: "Soleil", ephemerisBody: "Sun", description: "Notre étoile : une surface qui bout, des taches, une couronne et des éruptions." };
})();

/* ── l'échelle affichée d'un système (voir ECHELLE pour le Système solaire) ── */
const estSolaire = (s) => s.echelle === "solaire" || (!s.echelle && !s.etoiles && !s.star?.fabrique);
function etoilesDe(s) {
  return s.etoiles?.length ? s.etoiles : [s.star];
}
class EchelleSysteme {
  constructor(s, lineaire = false) {
    this.lineaire = lineaire;
    this.solaire = estSolaire(s);
    this.foyers = new Map();
    this.fetoiles = new Map();
    if (this.solaire) return;
    // foyers emboîtés : le barycentre (""), des nœuds (centre d'un couple) et les étoiles elles-mêmes
    const etoiles = etoilesDe(s),
      noeuds = s.noeuds || [],
      loi = (corps, interieur, exterieur) => {
        const a = corps.map((c) => c.orbit?.a ?? 1).sort((x, y) => x - y),
          a1 = a[0] ?? 1,
          an = a[a.length - 1] ?? 1,
          e = Math.max(...corps.map((c) => c.orbit?.e || 0)),
          r1 = (interieur * 1.3 + 0.7) / (1 - 0.6 * e),
          rn = Math.max(r1 + 0.01, Math.min(exterieur, r1 + 2.6 * (a.length - 1))),
          p = a.length > 1 && an > a1 * 1.01 ? borne(Math.log(rn / r1) / Math.log(an / a1), 0.05, 1) : 0.5;
        return { r: (d) => r1 * Math.pow(d / a1, p), bord: r1 * Math.pow((an * (1 + e)) / a1, p) + 0.9 };
      },
      connus = new Set([...etoiles, ...noeuds].map((x) => x.id)),
      foyerDe = (c) => (connus.has(c.parentId) ? c.parentId : ""),
      large = etoiles.length > 1 ? 9 : 17.4,
      poser = (id) => {
        const e = etoiles.find((x) => x.id === id),
          compacts = [...etoiles, ...noeuds].filter((x) => x.id !== id && foyerDe(x) === id),
          planetes = s.planets.filter((p) => foyerDe(p) === id);
        let bord = e ? rayonAffiche(e) : 0;
        if (compacts.length) {
          const t = compacts.map((c) => ({ c, b: Math.max(poser(c.id), rayonAffiche2(c) * 1.25) })).sort((x, y) => (x.c.orbit?.a ?? 0) - (y.c.orbit?.a ?? 0));
          if (t.length === 1) (this.fetoiles.set(t[0].c.id, 0), (bord = Math.max(bord, t[0].b)));
          else {
            const [x, y] = t,
              ax = x.c.orbit?.a ?? 0,
              ay = y.c.orbit?.a ?? 1,
              e2 = Math.max(x.c.orbit?.e || 0, y.c.orbit?.e || 0),
              ecart = Math.max((x.b + y.b) * 1.28, x.b + y.b + 0.3) / (1 - 0.8 * e2);
            this.fetoiles.set(x.c.id, x.c.orbit?.affiche ?? (ecart * ax) / (ax + ay || 1));
            this.fetoiles.set(y.c.id, y.c.orbit?.affiche ?? (ecart * ay) / (ax + ay || 1));
            for (const k of [x, y]) bord = Math.max(bord, this.fetoiles.get(k.c.id) * (1 + e2) + k.b);
            for (const k of t.slice(2)) (this.fetoiles.set(k.c.id, k.c.orbit?.affiche ?? bord * 1.2 + k.b), (bord = this.fetoiles.get(k.c.id) + k.b));
          }
        }
        if (planetes.length) {
          const l = loi(planetes, bord, id === "" ? Math.max(17.4, bord * 1.6) : large);
          this.foyers.set(id, l);
          bord = l.bord;
        }
        return bord;
      },
      rayonAffiche2 = (c) => (etoiles.includes(c) ? rayonAffiche(c) : 0);
    this.etendue = poser("");
  }
  /* distance affichée d'une planète à d ua de son foyer */
  planete(def, d) {
    if (this.solaire) return this.lineaire ? d * 6 : ECHELLE.scene(d);
    if (def.orbit?.affiche) return (def.orbit.affiche * d) / def.orbit.a;
    return (this.foyers.get(this.foyers.has(def.parentId) ? def.parentId : "") ?? { r: (x) => x * 6 }).r(d);
  }
  etoile(def, d) {
    return this.fetoiles.has(def.id) ? (this.fetoiles.get(def.id) * d) / (def.orbit.a || 1) : 0;
  }
}

/* ── orientations réelles ── */
const _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  AXE_Y = new THREE.Vector3(0, 1, 0);
// les grandes terres, en gros : [latitude, longitude, poids] (pour choisir la face présentée)
const TERRES = [
  [48, 10, 1.4], [55, 35, 1.2], [40, -4, 1.2], [63, 15, 0.7], [58, 60, 1], [62, 95, 1], [63, 130, 0.8], [45, 70, 1], [40, 95, 1], [32, 110, 1.3],
  [22, 80, 1.3], [32, 52, 1.1], [23, 45, 1.2], [15, 105, 0.6], [0, 115, 0.4], [28, 5, 1.4], [12, -5, 1.3], [15, 30, 1.3], [0, 22, 1.2], [-15, 28, 1.2],
  [-28, 24, 0.9], [-20, 47, 0.4], [50, -100, 1], [62, -115, 0.6], [38, -90, 1.3], [40, -115, 1], [22, -100, 1], [72, -40, 0.5], [3, -65, 1.1],
  [-10, -50, 1.3], [-25, -62, 1.1], [-42, -70, 0.4], [-25, 134, 1.1], [-22, 147, 0.4], [36, 138, 0.4],
];
/* repère d'un corps : +Y pôle Nord, +X méridien 0, longitude est vers −Z. Écrit l'axe seul (nœud en X) et le corps qui tourne. */
function orienterReel(corps, date, axe, tourne) {
  const t = Astronomy.MakeTime(date),
    a = Astronomy.RotationAxis(Astronomy.Body[corps], t),
    v = (x, y, z, c) => {
      const e = Astronomy.RotateVector(jV, new Astronomy.Vector(x, y, z, t));
      return c.set(e.x, e.z, -e.y);
    },
    ra = a.ra * 15 * yr;
  v(a.north.x, a.north.y, a.north.z, _b);
  v(-Math.sin(ra), Math.cos(ra), 0, _a); // nœud ascendant de l'équateur du corps
  _c.crossVectors(_a, _b);
  axe.setFromRotationMatrix(_m.makeBasis(_a, _b, _c));
  tourne.copy(axe).multiply(_q.setFromAxisAngle(AXE_Y, a.spin * yr));
}
function orienterInvente(def, date, axe, tourne) {
  const g = hasardGraine([...def.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7))() * 6.283,
    tilt = def.axialTiltDeg * yr;
  axe.setFromAxisAngle(_a.set(Math.cos(g), 0, Math.sin(g)), tilt);
  const h = def.rotationHours || 24,
    jours = date.getTime() / gT;
  tourne.copy(axe).multiply(_q.setFromAxisAngle(AXE_Y, (((jours * 24) / h) % 1) * Math.PI * 2));
}
// une lune verrouillée : +Y sur la normale de son orbite, +X vers sa planète
function orienterVerrouillee(pos, pole, tourne) {
  _a.copy(pos).negate().normalize();
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  _c.crossVectors(_a, _b);
  tourne.setFromRotationMatrix(_m.makeBasis(_a, _b, _c));
}

/* ── le ciel : la vraie Voie lactée et les 9 096 étoiles du Bright Star Catalogue, à l'infini ── */
class CielReel {
  constructor(solaire) {
    this.groupe = new THREE.Group();
    this.eclat = { value: 1 };
    this.taille = { value: 1 };
    // équatorial J2000 -> scène ; un système inventé a son propre ciel (le même, tourné)
    const e = 23.4392911 * yr;
    this.rot = new THREE.Matrix3().set(1, 0, 0, 0, -Math.sin(e), Math.cos(e), 0, -Math.cos(e), -Math.sin(e));
    solaire || this.rot.premultiply(new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.1, 2.3, 0.6))));
    const nu = 64,
      nv = 32,
      pos = [],
      uv = [],
      idx = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          ra = (0.5 - u) * 2 * Math.PI,
          de = (0.5 - j / nv) * Math.PI;
        pos.push(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de));
        uv.push(u, 1 - j / nv);
        i < nu && j < nv && idx.push(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.fondu = { value: 0 };
    const carte = new THREE.TextureLoader().load(IMG_CIEL_VOIE_LACTEE, () => (this.pret = true));
    carte.wrapS = THREE.RepeatWrapping;
    carte.generateMipmaps = false;
    carte.minFilter = THREE.LinearFilter;
    this.carte = carte;
    const fond = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { carte: { value: carte }, uRot: { value: this.rot }, uEclat: this.eclat, uFondu: this.fondu },
        vertexShader: `uniform mat3 uRot;varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(uRot*position)*10.,1.);gl_Position.z=0.;}`,
        fragmentShader: `uniform sampler2D carte;uniform float uEclat,uFondu;varying vec2 v;
 float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){vec3 c=texture2D(carte,v).rgb;c*=c*(.42+.58*c);c=c*vec3(.60,.62,.70)+vec3(.0035,.0045,.009);
 gl_FragColor=vec4(c*uEclat*uFondu+(h(gl_FragCoord.xy)-.5)/255.,1.);}`,
      }),
    );
    fond.frustumCulled = false;
    fond.renderOrder = -100;
    this.groupe.add(fond);
    const brut = Uint8Array.from(atob(ETOILES_VRAIES), (c) => c.charCodeAt(0)),
      vue = new DataView(brut.buffer),
      n = brut.length / 6,
      p = new Float32Array(n * 3),
      m = new Float32Array(n),
      coul = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      const ra = (vue.getUint16(i * 6, true) / 65535) * 2 * Math.PI,
        de = (vue.getInt16(i * 6 + 2, true) / 32767) * (Math.PI / 2),
        bv = brut[i * 6 + 5] / 100 - 0.4;
      p.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], i * 3);
      m[i] = brut[i * 6 + 4] / 26 - 1.6;
      // B−V -> teinte (corps noir, adoucie)
      const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)),
        x = borne((T - 3200) / 8000, 0, 1);
      coul.set([255 * (1 - 0.3 * x * x), 255 * (0.74 + 0.22 * Math.min(1, x * 1.8)), 255 * (0.52 + 0.48 * Math.min(1, x * 1.45))], i * 3);
    }
    const ge = new THREE.BufferGeometry();
    ge.setAttribute("position", new THREE.BufferAttribute(p, 3));
    ge.setAttribute("mag", new THREE.BufferAttribute(m, 1));
    ge.setAttribute("teinte", new THREE.BufferAttribute(coul, 3, true));
    const pts = new THREE.Points(
      ge,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uRot: { value: this.rot }, uEclat: this.eclat, uTaille: this.taille },
        vertexShader: `uniform mat3 uRot;uniform float uTaille;attribute float mag;attribute vec3 teinte;varying vec3 c;varying float k;
 void main(){vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(uRot*position)*10.,1.);p.z=p.w*.999999;gl_Position=p;
 float f=pow(10.,-.4*(mag-2.));k=clamp(pow(f,.42)*.62,.05,1.);c=teinte;gl_PointSize=uTaille*(2.1+2.7*clamp(pow(f,.36),0.,2.6));}`,
        fragmentShader: `uniform float uEclat;varying vec3 c;varying float k;
 void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;float l=exp(-d*7.)*1.25+.16*exp(-d*2.2)*(1.-d);gl_FragColor=vec4(mix(c,vec3(1.),exp(-d*18.)*.6)*l*k*uEclat,1.);}`,
      }),
    );
    pts.frustumCulled = false;
    pts.renderOrder = -90;
    this.groupe.add(pts);
  }
  dispose() {
    this.carte.dispose();
  }
}

/* l'éclat d'une étoile vue de loin : cœur presque blanc, bord chaud, grand halo doux sans cerne ; taille minimale à l'écran, pour
   qu'elle reste une étoile quand on recule jusqu'au nuage d'Oort. Le plan passe devant le disque (uForce : halo ; uCoeur : cœur). */
function eclatEtoile(couleur, accent) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(couleur).convertLinearToSRGB() }, uA: { value: new THREE.Color(accent).convertLinearToSRGB() }, uTaille: { value: 1 }, uRayon: { value: 0.1 }, uAvance: { value: 0 }, uForce: { value: 1 }, uCoeur: { value: 0 } },
      vertexShader: `uniform float uTaille,uAvance;varying vec2 p;
 void main(){p=position.xy;vec3 c=modelMatrix[3].xyz,o=cameraPosition-c;float d=length(o);vec3 v=o/d,x=normalize(cross(vec3(0.,1.,.0001),v)),y=cross(v,x);
 gl_Position=projectionMatrix*viewMatrix*vec4(c+v*uAvance+(x*position.x+y*position.y)*uTaille*(1.-uAvance/d),1.);}`,
      fragmentShader: `uniform vec3 uC,uA;uniform float uRayon,uForce,uCoeur;varying vec2 p;
 void main(){float d=length(p);if(d>1.)discard;float x=max(0.,d-uRayon)/max(.02,1.-uRayon),mu=sqrt(max(0.,1.-d*d/(uRayon*uRayon)));
 float fin=(1.-smoothstep(.45,1.,d));
 float a=atan(p.y,p.x),rais=.5+.25*sin(a*5.+1.1)+.25*sin(a*11.-2.3);
 float halo=.34*exp(-x*22.)+.30*exp(-x*7.)+.17*exp(-x*2.4)*(.8+.4*rais);
 vec3 chaud=mix(uC*vec3(1.,.60,.42),uC*vec3(1.,.80,.60),smoothstep(.1,.8,halo));
 vec3 c=chaud*halo*fin*uForce*mix(1.,.22,smoothstep(0.,.45,mu));
 // sur le disque : le halo le recouvre en continu, le cœur monte au blanc
 c+=vec3(1.,.90,.74)*uCoeur*(.03+.92*pow(mu,3.))*step(d,uRayon);
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}
/* le contour des nuits : une lueur très faible au bord du disque, pour qu'un monde sombre se détache du ciel */
const MATERIAU_CONTOUR = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uK: { value: 0 }, uSoleil: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: `varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform float uK;uniform vec3 uSoleil;varying vec3 n,w;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float m=1.-clamp(dot(N,V),0.,1.),nuit=1.-smoothstep(-.1,.35,dot(N,uSoleil));
 gl_FragColor=vec4(vec3(.42,.55,.78)*(pow(m,3.)*.24+.008)*nuit*uK,1.);}`,
  });

/* une orbite : un trait fin (ligneDouce), plus vif juste derrière l'astre et qui s'éteint en faisant le tour */
function traitOrbite(points, couleur, opacite, largeur) {
  const m = ligneDouce(points, couleur, opacite, largeur),
    n = points.length,
    s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) s[i * 2] = s[i * 2 + 1] = i / (n - 1);
  m.geometry.setAttribute("phase", new THREE.BufferAttribute(s, 1));
  m.material.uniforms.uTete = { value: 0.5 };
  m.material.vertexShader = m.material.vertexShader.replace("attribute float cote;", "attribute float cote;attribute float phase;varying float vPhase;").replace("void main(){", "void main(){vPhase=phase;");
  m.material.fragmentShader = m.material.fragmentShader
    .replace("varying float vCote;", "varying float vCote;varying float vPhase;uniform float uTete;")
    .replace("gl_FragColor =", "float q=fract(uTete-vPhase);k*=.16+.84*pow(1.-q,2.6);\n   gl_FragColor =");
  m.frustumCulled = false;
  m.userData.opacite = opacite;
  return m;
}

class SceneSysteme {
  dprMultiplier = 1;
  echantillons = 2;
  records = new Map();
  playing = true;
  speedDaysPerSecond = 0.1;
  ephemerisAccumulator = 0;
  scaleMode = "compressed";
  // la visée : `base` est l'astre autour duquel on tourne (null : le centre du système), `cand` celui vers lequel le zoom nous porte
  base = null;
  cand = null;
  prise = 0;
  D0 = 40;
  D1 = 4;
  targetAzimuth = 0.62;
  currentAzimuth = 0.62;
  targetElevation = 0.52;
  currentElevation = 0.52;
  zoomFactor = 1;
  targetDistance = 38;
  currentDistance = 38;
  currentFocus = new THREE.Vector3();
  targetFocus = new THREE.Vector3();
  userInteracted = false;
  suivi = 2.45;
  velAz = 0;
  velEl = 0;
  velZoom = 0;
  labels = [];
  sonEclat = 0;
  reglages = { missions: true, noms: true };
  constructor(systeme, A = "auto") {
    this.system = typeof systeme == "string" ? HV(systeme) : systeme;
    this.systemId = this.system.id;
    this.solaire = estSolaire(this.system);
    this.vrai = this.system === xJ;
    this.factory = new FabriqueAstres(A);
    this.qualite = A;
    this.startDate = this.vrai ? new Date() : new Date(this.system.epochISO || "2026-01-01T00:00:00Z");
    this.date = new Date(this.startDate);
    this.selectedId = etoilesDe(this.system)[0].id;
  }
  get view() {
    return this.base === null && (this.cand === null || this.prise < 0.5) ? "system" : "body";
  }
  init(t, A, n) {
    this.canvas = t.domElement;
    this.renderer = t;
    this.largeur = A;
    this.hauteur = n;
    GLOBE.echelle(n);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, A / n, 0.01, 6000);
    this.camera.position.set(22, 18, 28);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.ciel = new CielReel(this.vrai);
    this.scene.add(this.ciel.groupe);
    // tablettes et téléphones : cartes de moitié (la Terre passe d'environ 340 à 140 Mo de mémoire graphique)
    GLOBE.sobre = this.qualite === "tablet" || (this.qualite !== "high" && (/Android/i.test(navigator.userAgent) || matchMedia("(pointer: coarse)").matches));
    GLOBE.brancher?.(t);
    for (const m of ["GEANTES", "ROCHES", "FABRIQUE"]) MODULES_ASTRES[m]()?.brancher?.(t);
    this.etat = {
      cam: new THREE.Vector3(), centre: new THREE.Vector3(), rayon: 1, rotation: new THREE.Quaternion(), soleil: new THREE.Vector3(1, 0, 0),
      lumieres: [], date: this.date, t: 0, pxRayon: 0, altitude: 0, dt: 0, qualite: this.qualite, reduit: false, fondu: 0, camera: this.camera, renderer: t, largeur: A, hauteur: n,
    };
    this.buildSystem();
    this.updateEphemerides();
    this.brancherConfins();
    this.vueOuverture();
  }
  /* La première image : on est tout près de Saturne, à demi éclairée, ses anneaux de biais ; plus loin le Soleil et les
     autres mondes, à leur vraie place du jour. La caméra dérive lentement. La visée est un point entre les deux
     (`decentre`) ; elle revient au Soleil dès qu'on recule. */
  vueOuverture() {
    if (!this.vrai) return;
    const { c, F, cote, vus } = this.composerOuverture(),
      D = c.distanceTo(F),
      d = c.clone().sub(F).normalize();
    const serre = {}; // tailles déjà exagérées : deux disques qui se touchent encore sont réduits jusqu'à se séparer
    for (let i = 0; i < vus.length; i++)
      for (let j = 0; j < i; j++) {
        const a = vus[i],
          b = vus[j],
          ecart = Math.hypot(a.x - b.x, a.y - b.y),
          ra = a.r * (serre[a.id] ?? 1),
          rb = b.r * (serre[b.id] ?? 1);
        if (a.id === "star-g" || b.id === "star-g" || ecart >= ra + rb + 3) continue;
        const k = borne((ecart - 4) / (ra + rb), 0.5, 1);
        for (const o of [a, b]) if (o.id !== "saturn") serre[o.id] = (serre[o.id] ?? 1) * k;
      }
    this.decentre = { v: F, D, az: Math.atan2(d.x, d.z), t: 0, serre };
    this.targetAzimuth = this.decentre.az;
    this.currentAzimuth = this.targetAzimuth - 0.2 * cote;
    this.targetElevation = Math.asin(d.y);
    this.currentElevation = this.targetElevation + 0.1;
    this.zoomFactor = D / this.distanceSysteme();
    this.currentDistance = D * 1.45;
    this.currentFocus.copy(F);
    this.suivi = 0.6;
    this.lent = 0.75;
    this.recaleChamp = false;
  }
  /* Les planètes bougent : pour que rien ne se superpose quel que soit le jour, on essaie quelques centaines de places de caméra
     autour de Saturne et l'on garde la plus lisible (quelques millisecondes, à l'ouverture). */
  composerOuverture() {
    const p = this.records.get("saturn").pos,
      R = rayonAffiche(this.records.get("saturn").def),
      vers = p.clone().negate().normalize(),
      L = this.largeur,
      H = this.hauteur,
      k = H / 2 / Math.tan(14.5 * yr),
      D = 9,
      pole = new THREE.Vector3(0, 1, 0).applyQuaternion(this.records.get("saturn").axe.quaternion),
      coteEclaire = Math.sign(pole.dot(vers)) || 1,
      astres = [...this.records.values()].filter((r) => !r.libre && r.def.kind !== "moon"),
      essai = (cote, phase, haut, recul, part, bas) => {
        const ph = phase * yr,
          c = p
            .clone()
            .addScaledVector(vers, recul * Math.cos(ph))
            .addScaledVector(new THREE.Vector3().crossVectors(AXE_Y, vers).multiplyScalar(cote).normalize(), recul * Math.sin(ph));
        c.y += haut;
        // on voit la face éclairée des anneaux, ouverte d'au moins une douzaine de degrés
        const ouvert = (pole.dot(c.clone().sub(p).normalize()) * coteEclaire) / Math.sin(13 * yr);
        const regard = c.clone().negate().normalize().lerp(p.clone().sub(c).normalize(), part).normalize(),
          F = c.clone().addScaledVector(regard, D);
        F.y -= bas;
        const z = F.clone().sub(c).normalize(),
          x = new THREE.Vector3().crossVectors(z, AXE_Y).normalize(),
          y = new THREE.Vector3().crossVectors(x, z);
        let note = -12 * Math.max(0, 1 - ouvert) - 1.5 * Math.max(0, ouvert - 2.2);
        const vus = [];
        for (const r of astres) {
          const v = r.pos.clone().sub(c),
            pz = v.dot(z);
          if (pz < 0.5) {
            note -= r.def.radiusKm > 2000 ? 0.8 : 0;
            continue;
          }
          const jour = r.def.kind === "star" ? 1 : (1 - r.pos.dot(c.clone().sub(r.pos)) / (r.pos.length() * r.pos.distanceTo(c))) / 2; // part éclairée
          const o = { id: r.def.id, jour, x: L / 2 + (k * v.dot(x)) / pz, y: H / 2 - (k * v.dot(y)) / pz, r: (k * rayonAffiche(r.def)) / pz, z: pz };
          const dedans = o.x > L * 0.04 && o.x < L * 0.96 && o.y > H * 0.07 && o.y < H * 0.9;
          if (!dedans) note -= r.def.radiusKm > 5000 ? 0.9 : 0.2;
          if (o.x > -80 && o.x < L + 80 && o.y > -80 && o.y < H + 60 && !dedans) vus.push(o);
          if (dedans) (vus.push(o), (note += (r.def.radiusKm > 2000 ? 1 : 0.3) * (0.25 + 0.75 * lisseEntre(0.12, 0.5, jour)) - (jour < 0.2 && o.r > 16 ? 0.5 : 0)));
          if (o.id === "star-g") {
            const bx = cote > 0 ? o.x / L : 1 - o.x / L;
            note -= 60 * (Math.max(0, 0.17 - bx) + Math.max(0, bx - 0.42)) + 60 * (Math.max(0, 0.27 - o.y / H) + Math.max(0, o.y / H - 0.6));
          } else if (o.id === "saturn") {
            const bx = cote > 0 ? o.x / L : 1 - o.x / L;
            // la planète et ses anneaux entiers, sous les boutons du haut
            note -= (0.05 * Math.max(0, H * 0.15 - (o.y - 1.5 * o.r)) + 0.03 * Math.max(0, Math.abs(o.x - L / 2) + 2.25 * o.r - L * 0.495) + 0.05 * Math.max(0, H * 0.13 - o.r)) * (600 / H);
            note -= 40 * (Math.max(0, 0.62 - bx) + Math.max(0, bx - 0.82)) + 40 * (Math.max(0, 0.4 - o.y / H) + Math.max(0, o.y / H - 0.68));
          } else if (o.y < H * 0.17 && (o.x < L * 0.24 || o.x > L * 0.79)) note -= 0.8; // sous le titre du module ou les boutons
        }
        // pas de disque noir près du Soleil
        const so = vus.find((o) => o.id === "star-g");
        for (const o of vus) if (so && o.jour < 0.32 && o.r > 9 && Math.hypot(o.x - so.x, o.y - so.y) < 4 * so.r) note -= 2.4;
        for (let i = 0; i < vus.length; i++)
          for (let j = 0; j < i; j++) {
            const a = vus[i],
              b = vus[j],
              soleil = a.id === "star-g" || b.id === "star-g",
              s = a.id === "saturn" ? a : b.id === "saturn" ? b : null,
              q = Math.max(0, a.r + b.r + (soleil ? 34 : 20) - Math.hypot(a.x - b.x, a.y - b.y));
            if (q > 0) note -= (soleil ? 1.4 : 0.8) + (1.8 * q) / Math.min(a.r + 6, b.r + 6);
            // les disques eux-mêmes se recouvrent ; et bien plus grave quand l'un est posé devant l'autre
            if (q > (soleil ? 34 : 20)) note -= 1.5 + (soleil ? 0 : 7 * borne((q - 20) / (2 * Math.min(a.r, b.r)) - 0.2, 0, 1));
            // les anneaux, grosso modo : une ellipse large
            if (s && !q) {
              const o = s === a ? b : a;
              if (Math.hypot((o.x - s.x) / 2.4, (o.y - s.y) / 1.05) < s.r + o.r * 0.6) note -= 0.8;
            }
          }
        // un peu de Voie lactée derrière, si le jour s'y prête (centre galactique : longitude écliptique 266,8°, latitude −5,5°)
        note += 1.1 * Math.max(0, z.dot(_c.set(-0.056, -0.096, 0.994)) - 0.2);
        return { note: note + (cote > 0 ? 0.9 : 0), c, F, D, cote, vus, g: [phase, haut, recul, part, bas] };
      };
    let choix = null;
    const meilleurs = [];
    for (const cote of [1, -1])
      for (let phase = 84; phase <= 116; phase += 4)
        for (let haut = -2.2; haut <= 4.4; haut += 0.6)
          for (const recul of [7.8, 10.2])
            for (const part of [0.42, 0.52])
              for (const bas of [-0.5, 0.5]) {
                const e = essai(cote, phase, haut, recul, part, bas);
                if (meilleurs.length < 6 || e.note > meilleurs[5].note) (meilleurs.push(e), meilleurs.sort((x, y) => y.note - x.note), (meilleurs.length = Math.min(6, meilleurs.length)));
              }
    // puis on affine les six meilleures
    const h = hasardGraine(7);
    for (let depart of meilleurs) {
      for (let i = 0; i < 260; i++) {
        const pas = 1 - i / 290,
          g = depart.g.map((v, j) => v + (h() - 0.5) * [16, 1.8, 2.6, 0.22, 1.1][j] * pas),
          e = essai(depart.cote, borne(g[0], 76, 120), g[1], borne(g[2], 6.8, 12.5), borne(g[3], 0.3, 0.7), g[4]);
        if (e.note > depart.note) depart = e;
      }
      if (!choix || depart.note > choix.note) choix = depart;
    }
    return choix;
  }
  brancherConfins() {
    this.confins = this.missions = undefined;
    if (!this.vrai) return;
    const opt = { echelle: ECHELLE.scene, versScene: ECHELLE.placer, orbite: ECHELLE.orbite, systeme: this.system };
    const essayer = (nom, f) => {
      try {
        return f();
      } catch (e) {
        console.warn("Astéria :", nom, e);
      }
    };
    this.confins = essayer("confins", () => MODULES_ASTRES.CONFINS()?.creer(opt));
    this.missions = essayer("missions", () => MODULES_ASTRES.MISSIONS()?.creer(opt));
    this.confins?.objet && this.root.add(this.confins.objet);
    for (const [src, l] of [["confins", this.confins], ["missions", this.missions]]) for (const a of l?.astres || []) this.ajouterAstreLibre(a, src);
    if (this.missions?.objet) this.root.add(this.missions.objet);
    for (const [id, o] of Object.entries(this.missions?.autour || {})) this.records.get(id)?.group.add(this.mettreEnRayons(o, id));
    essayer("missions", () => this.missions?.poser?.());
  }
  mettreEnRayons(o, id) {
    o.scale.setScalar(rayonAffiche(this.records.get(id).def));
    return o;
  }
  ajouterAstreLibre(a, source) {
    const def = {
        id: a.id, name: a.nom, kind: a.kind || "dwarf", radiusKm: a.rayonKm || 1, rayonAffiche: a.rayonAffiche, description: a.description || "",
        color: "#cbd5e1", accent: a.accent || "#93b4d8", axialTiltDeg: 0, rotationHours: a.rotationHours || 24, moons: [], features: [], orbit: a.orbit, libre: true, source,
      },
      group = new THREE.Group(),
      axe = new THREE.Group(),
      corps = new THREE.Group();
    group.add(axe, corps);
    corps.scale.setScalar(rayonAffiche(def));
    a.objet && corps.add(a.objet);
    this.root.add(group);
    const r = { def, group, axe, corps, loin: null, libre: a, pos: a.position, world: new THREE.Vector3(), rot: corps.quaternion, lumieres: [], pxRayon: 0 };
    this.records.set(a.id, r);
  }
  /* ── construction ── */
  buildSystem() {
    for (const r of this.records.values()) {
      r.orbitLine?.geometry.dispose();
      r.orbitLine?.material.dispose();
      if (r.def.fabrique) GLOBE.retirer(r.def.id);
      r.astre?.dispose?.();
      r.group.traverse((o) => {
        o.geometry && !this.factory.spheres.includes(o.geometry) && o.geometry.dispose();
        o.material?.dispose?.();
      });
    }
    this.root.clear();
    this.records.clear();
    this.echelle = new EchelleSysteme(this.system, this.scaleMode === "linear");
    this.etoiles = etoilesDe(this.system);
    const poser = (def, parent) => {
      const g = this.factory.create(def),
        r = { def, group: g, axe: g.userData.axe, corps: g.userData.corps, loin: g.userData.loin, astre: g.userData.astre, loinAutre: g.userData.loinAutre, eclat: g.userData.eclat, uniformes: g.userData.uniformes, pos: new THREE.Vector3(), local: new THREE.Vector3(), world: new THREE.Vector3(), lumieres: [], pxRayon: 0, parent };
      r.rot = r.corps.quaternion;
      this.records.set(def.id, r);
      (parent ? parent.group : this.root).add(g);
      return r;
    };
    // centres de gravité des couples : invisibles, mais ils portent leurs étoiles et leurs planètes
    this.noeuds = new Map((this.system.noeuds || []).map((n) => [n.id, { def: { ...n, kind: "noeud" }, group: new THREE.Group(), pos: new THREE.Vector3() }]));
    for (const n of this.noeuds.values()) this.root.add(n.group);
    for (const e of this.etoiles) poser(e);
    for (const p of this.system.planets) {
      const r = poser(p);
      for (const m of p.moons) poser(m, r);
    }
    this.buildOrbitLines();
  }
  pointsOrbite(def, n = 240) {
    if (def.kind === "moon") {
      const p = this.records.get(def.parentId),
        l = [];
      for (let i = 0; i <= n; i++) l.push(this.positionLocale(def, p, new Date(this.date.getTime() + (i / n - 0.5) * def.orbit.periodDays * gT), new THREE.Vector3()));
      return l;
    }
    // réparti selon l'anomalie excentrique plutôt que le temps : les orbites très allongées restent lisses au périhélie
    const l = [],
      o = def.orbit;
    for (let i = 0; i <= n; i++) {
      let f = i / n - 0.5;
      const e = o.e || 0,
        M0 = this.anomalieMoyenne(o, this.date),
        E = TV(M0, e) + f * 2 * Math.PI,
        M = E - e * Math.sin(E);
      f = (M - M0) / (2 * Math.PI);
      l.push(this.positionPlanete(def, new Date(this.date.getTime() + f * o.periodDays * gT), new THREE.Vector3()));
    }
    return l;
  }
  anomalieMoyenne(o, date) {
    const j = (date.getTime() - Date.UTC(2e3, 0, 1, 12)) / gT;
    return o.meanAnomaly * yr + ((j / o.periodDays) % 1) * Math.PI * 2;
  }
  positionPlanete(def, date, v) {
    if (def.kind === "star" || def.kind === "noeud") {
      if (!def.orbit || this.etoiles.length < 2) return v.set(0, 0, 0);
      v.copy(positionOrbiteFictive(def.orbit, date));
      const d = v.length();
      return d > 1e-9 ? v.multiplyScalar(this.echelle.etoile(def, d) / d) : v;
    }
    v.copy(positionCorps(this.vrai ? "solar" : this.systemId, def, date));
    const d = v.length();
    return d > 1e-9 ? v.multiplyScalar(this.echelle.planete(def, d) / d) : v;
  }
  positionLocale(def, parent, date, v) {
    v.copy(positionLune(this.vrai ? "solar" : this.systemId, def, date));
    // orbites données dans le plan de Laplace ou l'équateur de la planète : redressées par son axe
    if (def.orbit?.frame === "laplace" && !(this.vrai && ["io", "europa", "ganymede", "callisto"].includes(def.id))) v.applyQuaternion(parent.axe.quaternion);
    const d = v.length(),
      km = def.orbit?.a ?? 384400;
    return d > 1e-12 ? v.multiplyScalar((rayonAffiche(parent.def) * ECHELLE.orbite(km, parent.def.radiusKm) * ((d * vg) / km)) / d) : v;
  }
  buildOrbitLines() {
    for (const r of this.records.values()) {
      if (r.orbitLine) (r.orbitLine.removeFromParent(), r.orbitLine.geometry.dispose(), r.orbitLine.material.dispose(), (r.orbitLine = undefined));
    }
    for (const r of this.records.values()) {
      if (!r.def.orbit || r.def.kind === "star" || r.libre) continue; // les confins tracent eux-mêmes l'orbite choisie
      const lune = r.def.kind === "moon";
      if (lune) this.orienter(r.parent, this.date);
      r.orbitLine = traitOrbite(this.pointsOrbite(r.def, lune ? 128 : 260), r.def.accent, lune ? 0.3 : 0.34, lune ? 0.55 : 0.6);
      r.date0 = this.date.getTime();
      const foyer = this.records.get(r.def.parentId) ?? this.noeuds.get(r.def.parentId);
      // (autour d'une étoile : posée à la racine et suivie, son groupe change de taille)
      r.foyer = foyer && !lune ? foyer : null;
      (lune ? foyer.group : this.root).add(r.orbitLine);
    }
  }
  orienter(r, date) {
    const d = r.def;
    if (d.kind === "moon" && d.id !== "moon") {
      const pole = _c.copy(AXE_Y).applyQuaternion(r.parent.axe.quaternion).clone();
      if (d.orbit?.frame === "laplace" && d.orbit.i > 90) pole.negate();
      orienterVerrouillee(r.local, pole, r.corps.quaternion);
      r.axe.quaternion.copy(r.corps.quaternion);
    } else if (this.vrai && d.ephemerisBody && d.ephemerisBody in Astronomy.Body) {
      orienterReel(d.ephemerisBody, date, r.axe.quaternion, r.corps.quaternion);
    } else {
      orienterInvente(d, date, r.axe.quaternion, r.corps.quaternion);
      if (d.kind === "star" && d.fabrique) r.corps.quaternion.copy(r.axe.quaternion); // la Fabrique fait tourner ses étoiles
      else if (d.fabrique?.verrouillee) {
        // une face toujours tournée vers son étoile
        const e = this.records.get(d.parentId) ?? this.records.get(this.etoiles[0].id);
        orienterVerrouillee(_vPos.copy(r.pos).sub(e.pos), AXE_Y, r.corps.quaternion);
        r.axe.quaternion.copy(r.corps.quaternion);
      }
    }
    r.angle0 = undefined;
  }
  updateEphemerides() {
    for (const n of this.noeuds.values()) {
      this.positionPlanete(n.def, this.date, n.pos);
      const p = this.noeuds.get(n.def.parentId);
      p && n.pos.add(p.pos);
      n.group.position.copy(n.pos);
    }
    for (const r of this.records.values()) {
      if (r.libre) {
        r.group.position.copy(r.pos);
        continue;
      }
      if (r.def.kind === "moon") {
        this.positionLocale(r.def, r.parent, this.date, r.local);
        r.group.position.copy(r.local);
        r.pos.copy(r.local).multiplyScalar(r.parent.group.scale.x).add(r.parent.pos);
      } else {
        this.positionPlanete(r.def, this.date, r.pos);
        const foyer = this.records.get(r.def.parentId) ?? this.noeuds.get(r.def.parentId);
        foyer && r.pos.add(foyer.pos);
        r.group.position.copy(r.pos);
        r.foyer && r.orbitLine?.position.copy(r.foyer.pos);
      }
      this.orienter(r, this.date);
      if (r.orbitLine && r.def.orbit) {
        // la tête du trait suit l'astre (par l'anomalie excentrique pour une planète, le temps pour une lune)
        const o = r.def.orbit;
        r.orbitLine.material.uniforms.uTete.value =
          r.def.kind === "moon"
            ? (0.5 + (this.date.getTime() - r.date0) / (o.periodDays * gT)) % 1
            : (0.5 + (TV(this.anomalieMoyenne(o, this.date), o.e || 0) - TV(this.anomalieMoyenne(o, new Date(r.date0)), o.e || 0)) / (2 * Math.PI) + 2) % 1;
      }
    }
    this.eclairer();
  }
  /* deux lumières au plus par astre : les deux étoiles qui l'éclairent le plus */
  eclairer() {
    const e = this.etoiles.map((d) => this.records.get(d.id)),
      lum = (d) => d.luminosity ?? Math.max(1e-4, (d.radiusKm / 695700) ** 2 * ((d.temperatureK || 5772) / 5772) ** 4);
    for (const r of this.records.values()) {
      if (r.def.kind === "star") {
        r.lumieres[0] ||= { direction: new THREE.Vector3(1, 0, 0), couleur: new THREE.Color(1, 1, 1), force: 1 };
        continue;
      }
      const l = e
        .map((s) => ({ s, f: lum(s.def) / Math.max(1e-4, s.pos.distanceToSquared(r.pos)) }))
        .sort((x, y) => y.f - x.f)
        .slice(0, 2)
        .filter((x, i, t) => i === 0 || x.f > t[0].f * 0.02);
      const tot = l.reduce((n, x) => n + x.f, 0) || 1;
      r.lumieres.length = l.length;
      l.forEach((x, i) => {
        const L = (r.lumieres[i] ||= { direction: new THREE.Vector3(), couleur: new THREE.Color(1, 1, 1), force: 1 });
        L.direction.copy(x.s.pos).sub(r.pos).normalize();
        L.couleur.set(this.vrai ? "#ffffff" : x.s.def.color).lerp(_blanc, 0.55);
        L.force = x.f / tot;
      });
      const u = r.uniformes;
      if (u) for (const m of u) m.uSunDirection.value.copy(r.lumieres[0].direction);
    }
  }
  resize(t, A) {
    this.largeur = t;
    this.hauteur = A;
    GLOBE.echelle(A);
    this.camera.aspect = t / Math.max(1, A);
    this.camera.updateProjectionMatrix();
  }
  /* ── gestes ── */
  get focale() {
    return this.hauteur / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
  }
  // l'astre dont on mesure l'altitude
  get repere() {
    return this.records.get(this.cand !== null && this.prise > 0.5 ? this.cand : (this.base ?? (this.etoiles.length === 1 ? this.etoiles[0].id : "")));
  }
  get rayonRepere() {
    if (this.ann) return 0; // on tourne autour d'un point des anneaux : la distance est comptée depuis lui
    const r = this.repere;
    return r ? rayonAffiche(r.def) : 0;
  }
  onDrag(dx, dy) {
    this.userInteracted = true;
    this.tournerVers = undefined;
    this.crossing && !this.enVoyage && this.crossing.time > 0.5 && this.finirTrajet();
    const R = this.rayonRepere || 1,
      alt = Math.max(1e-3, this.currentDistance - R),
      pas = Math.min(0.006, (1.15 * alt) / (R * this.focale)),
      az = (-dx * pas) / Math.max(0.25, Math.cos(this.currentElevation)) ** (pas < 0.006 ? 1 : 0),
      el = dy * pas;
    this.targetAzimuth += az;
    this.targetElevation = borne(this.targetElevation + el, -1.45, 1.45);
    const maintenant = performance.now(),
      dt = Math.max(0.004, Math.min(0.1, (maintenant - (this.dernierGlisse || 0)) / 1e3)),
      k = 1 - Math.exp(-dt * 18);
    this.dernierGlisse = maintenant;
    this.velAz += (az / dt - this.velAz) * k;
    this.velEl += (el / dt - this.velEl) * k;
  }
  onHoldChange(tenu) {
    this.tenu = tenu;
    if (tenu) this.velAz = this.velEl = this.velZoom = 0;
    // le doigt s'est arrêté avant de se lever : pas d'élan
    else if (performance.now() - (this.dernierGlisse || 0) > 70) this.velAz = this.velEl = 0;
  }
  /* p : { rapport (écart des doigts ou cran de molette), x, y (pixels de la page) } ; sans p : ancien pincement (delta) */
  onPinch(d, p) {
    this.userInteracted = true;
    const q = Math.pow(p?.rapport ?? Math.exp(d), 1.35);
    this.pointPince = p;
    this.zoomer(q, p);
    this.suivi = 11;
    const maintenant = performance.now(),
      dt = Math.max(0.008, Math.min(0.12, (maintenant - (this.dernierPince || 0)) / 1e3));
    this.dernierPince = maintenant;
    if (p?.molette) this.velZoom = 0;
    else this.velZoom += (Math.log(q) / dt - this.velZoom) * Math.min(1, dt * 14);
  }
  /* un pas de zoom : q > 1 approche. Tout se fait sur l'altitude, donc la vitesse est proportionnelle à la hauteur. */
  zoomer(q, p) {
    if (!(q > 0) || !isFinite(q)) return;
    this.crossing && this.finirTrajet();
    if (this.ann) return this.zoomerAnneau(q, p);
    if (q > 1 && p?.x !== undefined) {
      const P = this.pointAnneau(p.x, p.y);
      if (P) return this.entrerAnneau(P, (Math.min(this.targetDistance, 1.3 * rayonAffiche(this.repere.def)) * 0.6) / q);
    }
    if (q > 1 && (this.cand === null || this.prise < 0.35)) this.viser(p);
    const R = this.rayonRepere,
      min = this.altitudeMin(),
      max = this.vrai ? 2600 : this.distanceSysteme() * 3.2;
    let alt = this.targetDistance - R;
    alt = Math.max(alt / q, min * R || 0.02);
    const avant = this.targetDistance;
    this.targetDistance = Math.min(max, R + alt);
    this.ancrer(p, avant, this.targetDistance);
    // on s'éloigne d'un astre : la visée retourne peu à peu vers ce qui l'entoure
    if (q < 1 && this.base !== null && this.cand === null && this.targetDistance > this.capture(this.base)) {
      const b = this.records.get(this.base);
      this.cand = this.base;
      this.base = b.def.kind === "moon" ? b.def.parentId : null;
      this.D1 = this.capture(this.cand);
      this.D0 = this.base ? Math.max(2.6 * b.group.position.length(), 1.6 * this.D1) : Math.max(30, 2.2 * this.D1);
      this.prise = 1;
    }
    this.recalerZoom();
  }
  // inclinaison de la caméra vers l'horizon, près du sol (alt : altitude en rayons)
  inclinaison(alt, r) {
    return 1.06 * (1 - lisseEntre(Math.log(0.075), Math.log(0.62), Math.log(alt))) * (r.def.kind === "star" ? 0.55 : 1);
  }
  /* le point du globe vu en (x, y) depuis la visée (az, el, D) ; direction unitaire depuis le centre, ou null */
  pointVu(x, y, az, el, D, r, cible) {
    const R = rayonAffiche(r.def),
      cam = (this.camPose ||= new THREE.PerspectiveCamera()),
      ce = Math.cos(el),
      dir = _a.set(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce).applyQuaternion(this.repereVue()),
      incl = this.inclinaison((D - R) / R, r),
      Rs = R * (1 + (incl > 0.001 ? this.sol || 0 : 0));
    cam.up.copy(this.haut);
    if (incl > 0.001) {
      const P = _b.copy(dir).multiplyScalar(Rs),
        nord = _c.copy(this.haut).addScaledVector(dir, -this.haut.dot(dir)).normalize();
      cam.position.copy(P).addScaledVector(dir, (D - R) * Math.cos(incl)).addScaledVector(nord, -(D - R) * Math.sin(incl));
      cam.lookAt(P);
    } else {
      cam.position.copy(dir).multiplyScalar(D);
      cam.lookAt(0, 0, 0);
    }
    cam.updateMatrixWorld(true);
    cam.projectionMatrixInverse.copy(this.camera.projectionMatrixInverse);
    const v = cible.set((x / this.largeur) * 2 - 1, 1 - (y / this.hauteur) * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld).sub(cam.position).normalize(),
      b = cam.position.dot(v),
      d = b * b - (cam.position.lengthSq() - Rs * Rs);
    if (d <= 0) return null;
    return v.multiplyScalar(-b - Math.sqrt(d)).add(cam.position).normalize();
  }
  /* comme sur une carte : après un pas de zoom (D0 → D1), on tourne pour que le point qui était sous les doigts y reste */
  ancrer(p, D0, D1) {
    const r = this.repere;
    if (p?.x === undefined || D0 === D1 || this.view !== "body" || this.cand !== null || this.base === null || this.crossing || this.decentre || !r) return;
    const R = rayonAffiche(r.def),
      w = D1 < D0 ? 1 : lisseEntre(3.5, 1.5, (D1 - R) / R); // loin, on ne fait plus rouler le globe en reculant
    if (w <= 0) return;
    const vise = this.pointVu(p.x, p.y, this.targetAzimuth, this.targetElevation, D0, r, new THREE.Vector3());
    if (!vise) return;
    let az = this.targetAzimuth,
      el = this.targetElevation;
    const h = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      d = new THREE.Vector3();
    for (let i = 0; i < 5; i++) {
      if (!this.pointVu(p.x, p.y, az, el, D1, r, h)) break;
      const repere = this.repereVue(),
        ce = Math.cos(el);
      d.set(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce).applyQuaternion(repere).applyQuaternion(q.setFromUnitVectors(h, vise)).applyQuaternion(repere.invert());
      const n = Math.atan2(d.x, d.z);
      az += Math.atan2(Math.sin(n - az), Math.cos(n - az));
      el = borne(Math.asin(borne(d.y, -1, 1)), -1.45, 1.45);
    }
    // un pas borné : près du limbe, le calcul peut demander un grand tour
    const da = borne(az - this.targetAzimuth, -0.3, 0.3) * w,
      de = borne(el - this.targetElevation, -0.25, 0.25) * w;
    this.targetAzimuth += da;
    this.targetElevation += de;
    if (R / Math.max(1e-6, D1) > 0.3) this.tournerVers = undefined;
  }
  // pas de zoom au-dessus des anneaux : le point entre les doigts reste en place ; trop loin, on revient à la planète
  zoomerAnneau(q, p) {
    const A = this.ann,
      avant = this.targetDistance,
      apres = Math.max(0.012 * A.R, avant / q);
    if (apres > 2.4 * A.R) return this.sortirAnneau();
    if (p?.x !== undefined && q !== 1) {
      const r = this.repere,
        n = new THREE.Vector3(0, 1, 0).applyQuaternion(r.axe.quaternion),
        o = this.camera.position.clone().sub(r.world),
        v = new THREE.Vector3((p.x / this.largeur) * 2 - 1, 1 - (p.y / this.hauteur) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize(),
        t = -o.dot(n) / (v.dot(n) || 1e-9);
      if (t > 0 && t < 40 * avant) {
        const h = o.addScaledVector(v, t).divideScalar(A.R).applyQuaternion(r.axe.quaternion.clone().invert()),
          portee = GLOBE.de(r.def.id).portee(),
          neuf = h.lerp(A.p, borne(apres / avant, 0, 1.6));
        neuf.y = 0;
        A.p.copy(neuf.setLength(borne(neuf.length(), portee[0] + 0.01, portee[1] - 0.01)));
      }
    }
    this.targetDistance = apres;
    this.recalerZoom();
  }
  altitudeMin(id = this.repere?.def.id) {
    const r = this.records.get(id);
    if (!r) return 0.02;
    if (r.def.kind === "star") return r.def.id === "star-g" ? 0.17 : 0.35;
    return GLOBE.de(id) ? 0.045 : r.libre ? 2 : 0.9;
  }
  // distance en deçà de laquelle l'astre est « pris » (ses lunes tiennent dans la vue)
  capture(id) {
    const r = this.records.get(id),
      R = rayonAffiche(r.def);
    if (r.def.kind === "moon") return Math.max(0.55, 5.4 * R);
    if (r.def.kind === "star") return 6.5 * R;
    const lunes = r.def.moons.reduce((m, l) => Math.max(m, ECHELLE.orbite(l.orbit?.a ?? 1, r.def.radiusKm)), 0);
    return Math.max(r.def.hasRings ? 10 * R : 7 * R, 2.4 * lunes * R, 1.2);
  }
  // l'astre vers lequel on part se prépare dès le départ
  prevenir(id) {
    if (!this.enVoyage && GLOBE.de(id)) GLOBE.preparer(id);
  }
  /* ── les anneaux : viser un de leurs points et descendre jusqu'aux blocs de glace ── */
  // le point des anneaux sous (x, y), en rayons de l'astre, dans le repère de son axe ; null si l'on touche la planète ou le ciel
  pointAnneau(x, y) {
    const r = this.repere,
      m = r && this.view === "body" && this.cand === null && this.base === r.def.id && !this.crossing && !this.enVoyage ? GLOBE.de(r.def.id) : null,
      portee = m?.pret && m.portee?.();
    if (!portee) return null;
    const R = rayonAffiche(r.def),
      cam = this.camera,
      o = cam.position.clone().sub(r.world),
      v = new THREE.Vector3((x / this.largeur) * 2 - 1, 1 - (y / this.hauteur) * 2, 0.5).unproject(cam).sub(cam.position).normalize(),
      n = new THREE.Vector3(0, 1, 0).applyQuaternion(r.axe.quaternion),
      pente = v.dot(n),
      t = -o.dot(n) / (pente || 1e-9);
    if (!(t > 0)) return null;
    const b = o.dot(v),
      d = b * b - (o.lengthSq() - R * R);
    if (d > 0 && -b - Math.sqrt(d) > 0 && -b - Math.sqrt(d) < t) return null; // la planète est devant
    const P = o.addScaledVector(v, t).divideScalar(R),
      rr = P.length();
    if (rr < portee[0] - 0.03 || rr > portee[1] + 0.03) return null;
    return P.setLength(borne(rr, portee[0] + 0.01, portee[1] - 0.01)).applyQuaternion(r.axe.quaternion.clone().invert());
  }
  entrerAnneau(P, distance) {
    const r = this.repere,
      R = rayonAffiche(r.def),
      n = new THREE.Vector3(0, 1, 0).applyQuaternion(r.axe.quaternion),
      cote = Math.sign(this.camera.position.clone().sub(r.world).dot(n)) || 1;
    this.ann = { p: P, cote, R };
    this.decentre = this.lent = this.tournerVers = this.focusVu = undefined;
    this.userInteracted = true;
    this.velZoom = this.velAz = this.velEl = 0;
    this.rouli = 1;
    this.tournerRepere(n); // le plan des anneaux devient l'horizontale
    // on regarde le point de trois quarts, la planète en arrière-plan
    const d = P.clone().applyQuaternion(r.axe.quaternion).normalize().applyQuaternion(this.repereVue().invert()),
      az = Math.atan2(d.x, d.z) + 0.75;
    this.targetAzimuth = this.currentAzimuth + Math.atan2(Math.sin(az - this.currentAzimuth), Math.cos(az - this.currentAzimuth));
    this.targetElevation = 0.24 * cote;
    this.targetDistance = distance;
    this.suivi = 2.4;
    this.recalerZoom();
  }
  quitterAnneau() {
    if (!this.ann) return;
    this.ann = null;
    this.rouli = 1;
    this.focusVu = undefined;
    this.tournerRepere(AXE_Y);
  }
  sortirAnneau() {
    this.quitterAnneau();
    this.selectBody(this.base, true);
    this.beginCrossing(true);
    this.targetDistance = this.distanceNaturelle(this.base);
    // du côté du jour et assez loin du plan pour que les anneaux s'ouvrent
    const r = this.records.get(this.base),
      sol = r.lumieres[0]?.direction,
      n = new THREE.Vector3(0, 1, 0).applyQuaternion(r.axe.quaternion);
    if (sol) {
      const d = sol.clone().addScaledVector(n, Math.sign(sol.dot(n) || 1) * 0.55).normalize(),
        az = Math.atan2(d.x, d.z) + 0.45;
      this.targetAzimuth = this.currentAzimuth + Math.atan2(Math.sin(az - this.currentAzimuth), Math.cos(az - this.currentAzimuth));
      this.targetElevation = borne(Math.asin(borne(d.y, -1, 1)), -1.1, 1.1);
    }
  }
  /* quel astre le geste désigne-t-il ? le plus proche des doigts à l'écran, sinon le Soleil */
  viser(p) {
    const D = this.currentDistance;
    let choix = null;
    if (p?.x !== undefined) {
      let note = Math.min(this.largeur, this.hauteur) * (this.base === null ? 0.2 : 0.12);
      // les doigts sur la planète elle-même : c'est elle qu'on approche, pas une lune qui passe
      const b = this.records.get(this.base);
      if (b?.ecran && Math.hypot(b.ecran.x - p.x, b.ecran.y - p.y) < b.pxRayon * 1.1 + 14) return;
      for (const r of this.records.values()) {
        const ok = this.base === null ? r.def.kind !== "moon" : r.def.parentId === this.base && r.def.kind === "moon";
        if (!ok || !r.ecran || (r.libre && !r.nomme)) continue;
        const d = Math.hypot(r.ecran.x - p.x, r.ecran.y - p.y) - r.pxRayon - (r.def.kind === "probe" ? 0 : 12);
        if (d < note) ((note = d), (choix = r.def.id));
      }
    }
    if (choix === null && this.base === null) {
      if (this.cand !== null) return;
      if (this.etoiles.length === 1 && D < 26) choix = this.etoiles[0].id;
    }
    if (choix === null || choix === this.cand) return;
    this.cand = choix;
    this.prevenir(choix);
    this.D1 = Math.min(this.capture(choix), D * 0.6);
    this.D0 = D * 0.985;
    this.prise = 0;
    this.tournerVers = this.azimutEclaire(choix);
  }
  /* la Terre se présente par une face éclairée qui montre des terres : on essaie quelques points de vue autour du Soleil */
  faceTerre(elevations) {
    const r = this.records.get("earth"),
      sol = r.lumieres[0]?.direction;
    if (!sol) return null;
    const terres = TERRES.map(([lat, lon, poids]) => [GLOBE.direction(lat, lon).applyQuaternion(r.corps.quaternion), poids]),
      azSol = Math.atan2(sol.x, sol.z),
      v = new THREE.Vector3();
    let choix = null,
      note = -1;
    for (const el of elevations)
      for (let o = -1.2; o <= 1.21; o += 0.15) {
        const az = azSol + o,
          ce = Math.cos(el);
        v.set(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce);
        let n = 0;
        for (const [d, poids] of terres) {
          const f = d.dot(v);
          if (f > 0) n += poids * f * f * f * lisseEntre(-0.05, 0.4, d.dot(sol));
        }
        n *= 1 - 0.22 * o * o; // à terres égales, plus de jour
        if (n > note) ((note = n), (choix = { az, el }));
      }
    return choix;
  }
  /* un azimut d'où l'astre montre sa face éclairée, le plus près de l'azimut actuel */
  azimutEclaire(id) {
    const r = this.records.get(id);
    if (r.def.kind === "star") return undefined;
    if (id === "earth" && this.vrai) return this.faceTerre([this.currentElevation])?.az;
    const l = r.lumieres[0]?.direction;
    if (!l) return undefined;
    const base = Math.atan2(l.x, l.z),
      ecart = Math.atan2(Math.sin(this.currentAzimuth - base), Math.cos(this.currentAzimuth - base));
    return base + (Math.abs(ecart) < 0.8 ? ecart : 0.8 * Math.sign(ecart || 1));
  }
  distanceSysteme() {
    return (1 / Math.min(1, this.camera.aspect)) * (this.scaleMode === "linear" ? (this.solaire && this.vrai ? 674 : 13) : (this.system.vue ?? (this.vrai ? 43 : this.solaire ? 12 : Math.max(9, this.echelle.etendue * 2.45))));
  }
  distanceNaturelle(id) {
    const r = this.records.get(id);
    return (1 / Math.min(1, this.camera.aspect)) * Math.max(r.def.libre ? 0.12 : 0.32, rayonAffiche(r.def) * (r.def.hasRings ? 8.35 : 4.52));
  }
  // zoomFactor reste la mesure commune (le Voyage l'écrit) : on le recale sur la distance voulue
  recalerZoom() {
    this.zoomFactor = this.targetDistance / this.distanceReference();
  }
  distanceReference() {
    return this.base === null ? this.distanceSysteme() : this.distanceNaturelle(this.base);
  }
  /* heures : { debut, fin } du toucher, prises sur les évènements (et non au moment où on les traite : une image lente
     ne doit pas faire manquer la double touche) */
  onTap(x, y, heures) {
    if (!this.canvas) return;
    const b = this.canvas.getBoundingClientRect(),
      px = x - b.left,
      py = y - b.top,
      fin = heures?.fin ?? performance.now(),
      debut = heures?.debut ?? fin,
      double = this.toucheT > 0 && debut - this.toucheT < 450 && Math.hypot(px - this.toucheX, py - this.toucheY) < 64;
    ((this.toucheT = double || fin - debut > 500 ? 0 : fin), (this.toucheX = px), (this.toucheY = py));
    if (double) return this.doubleTouche(px, py);
    let choix = null,
      note = 1e9;
    const surAnneau = !!this.ann || !!this.pointAnneau(px, py);
    for (const r of this.records.values()) {
      if (!r.ecran || !r.group.visible || (r.libre && !r.nomme && !(r.def.kind === "probe" && r.pxRayon > 2))) continue;
      if (r.def.kind === "moon" && this.view === "system") continue;
      const d = Math.hypot(r.ecran.x - px, r.ecran.y - py);
      // sur l'anneau (ou parmi les blocs), on ne prend un astre qu'en touchant son disque
      if (d > (surAnneau ? r.pxRayon : Math.max(r.pxRayon, 26))) continue;
      const n = (d < r.pxRayon ? 0 : 1000 + d) + r.ecran.z; // devant d'abord, sinon le plus proche du doigt
      if (n < note) ((note = n), (choix = r.def.id));
    }
    if (choix !== null && choix !== this.repereActif()) return this.selectBody(choix, true);
    this.engin = this.enginSous(px, py);
    if (this.engin) this.userInteracted = true;
  }
  /* un engin en orbite ou posé, sous le doigt : { nom, description, objet } ou null */
  enginSous(x, y) {
    const m = this.missions,
      r = this.view === "body" && this.repere;
    if (!m || !r || !this.reglages.missions) return null;
    const liste = [
      ...(m.orbiteurs || []).filter((o) => o.astre === r.def.id && m.autour[o.astre].visible).map((o) => ({ nom: o.nom, description: o.description, objet: o.o })),
      ...(m.poses?.[r.def.id] || []).map((p) => ({ nom: p.nom, description: p.description, objet: p.objet })),
    ];
    let choix = null,
      mieux = 36;
    for (const e of liste) {
      const p = this.ecranDe(e.objet);
      if (p && Math.hypot(p.x - x, p.y - y) < mieux) ((mieux = Math.hypot(p.x - x, p.y - y)), (choix = e));
    }
    return choix;
  }
  // place d'un objet à l'écran ; null s'il est retiré, caché ou derrière son astre
  ecranDe(o) {
    for (let p = o; p; p = p.parent) {
      if (!p.visible) return null;
      if (p === this.scene) break;
      if (!p.parent) return null;
    }
    const w = o.getWorldPosition(new THREE.Vector3()),
      r = this.repere,
      R = rayonAffiche(r.def),
      v = w.clone().sub(this.camera.position),
      long = v.length(),
      c = r.world.clone().sub(this.camera.position),
      t = c.dot(v.divideScalar(long));
    if (t > 0 && t < long && c.lengthSq() - t * t < R * R * 0.97) return null;
    w.project(this.camera);
    return w.z > -1 && w.z < 1 ? { x: (w.x + 1) * 0.5 * this.largeur, y: (1 - w.y) * 0.5 * this.hauteur } : null;
  }
  repereActif() {
    return this.view === "body" ? this.repere?.def.id : null;
  }
  doubleTouche(x, y) {
    this.userInteracted = true;
    this.crossing && this.finirTrajet(true);
    this.suivi = 3.4;
    const r = this.repere,
      P = this.pointAnneau(x, y);
    if (this.ann) {
      if (P) this.ann.p.copy(P);
      return this.zoomer(3);
    }
    if (P) return this.entrerAnneau(P, 0.45 * rayonAffiche(r.def));
    if (this.view === "body" && r) {
      // le point touché vient au centre
      const v = new THREE.Vector3((x / this.largeur) * 2 - 1, 1 - (y / this.hauteur) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize(),
        R = rayonAffiche(r.def),
        o = this.camera.position.clone().sub(r.world),
        bb = o.dot(v),
        dd = bb * bb - (o.lengthSq() - R * R);
      if (dd > 0) {
        const h = o.addScaledVector(v, -bb - Math.sqrt(dd)).normalize().applyQuaternion(this.repereVue().invert()),
          az = Math.atan2(h.x, h.z);
        this.targetElevation = borne(Math.asin(borne(h.y, -1, 1)), -1.45, 1.45);
        this.targetAzimuth = this.currentAzimuth + Math.atan2(Math.sin(az - this.currentAzimuth), Math.cos(az - this.currentAzimuth));
        this.tournerVers = undefined;
        return this.zoomer(3); // déjà centré sur le point touché
      }
    }
    this.zoomer(3, { x, y });
  }
  /* un cran en arrière (retour d'Android) : du sol au globe, de la lune à sa planète, de l'astre au système, des confins au système */
  reculer() {
    if (this.ann) return (this.sortirAnneau(), true);
    if (this.view === "body") {
      const r = this.repere;
      if (this.currentDistance < rayonAffiche(r.def) * 2.4 && this.altitudeMin(r.def.id) < 0.5) {
        this.suivi = 2.6;
        this.finirTrajet(true);
        this.zoomFactor = this.distanceNaturelle(r.def.id) / this.distanceReference();
        this.targetDistance = this.distanceNaturelle(r.def.id);
        return true;
      }
      if (r.def.kind === "moon") this.selectBody(r.def.parentId, true);
      else this.vueSysteme(true);
      return true;
    }
    if (this.currentDistance > this.distanceSysteme() * 1.5) return (this.vueSysteme(true), true);
    return false;
  }
  setOption(t, A) {
    if (t.startsWith("soleil:")) return this.optionSoleil(t.slice(7), A);
    if (t === "playing" && typeof A == "boolean") this.playing = A;
    else if (t === "speed" && typeof A == "number") ((this.speedDaysPerSecond = borne(A, 0, 1e3)), (this.libre = !this.enVoyage && this.view === "body"));
    else if (t === "resetTime") this.allerDate(new Date(this.startDate));
    else if (t === "date" && typeof A == "string") {
      const n = new Date(A);
      Number.isNaN(n.getTime()) || this.allerDate(n);
    } else if ((t === "selectBody" || t === "focusMoon") && typeof A == "string") this.selectBody(A, !this.enVoyage);
    else if (t === "systemView") this.vueSysteme(!this.enVoyage);
    else if (t === "scaleMode" && (A === "compressed" || A === "linear")) {
      this.scaleMode = A;
      this.zoomFactor = 1;
      this.echelle = new EchelleSysteme(this.system, A === "linear");
      this.updateEphemerides();
      this.buildOrbitLines();
      this.updateEphemerides();
      this.base === null && (this.cand = null);
      if (this.confins?.objet) this.confins.objet.visible = A !== "linear";
    } else if (t === "missions") this.montrerMissions(!!A);
    else if (t === "noms") this.reglages.noms = !!A;
    else if (t === "quality" && (A === "auto" || A === "tablet" || A === "high") && A !== this.qualite) {
      this.qualite = A;
      GLOBE.sobre = A === "tablet" || (A !== "high" && GLOBE.sobre);
      this.factory.setQuality(A);
      this.helios?.reglerQualite(A);
    }
  }
  montrerMissions(v) {
    this.reglages.missions = v;
    this.missions?.montrer?.(v);
    this.missions?.poser?.();
    for (const r of this.records.values()) if (r.def.source === "missions") r.group.visible = v;
  }
  allerDate(d) {
    this.date = d;
    this.updateEphemerides();
    this.buildOrbitLines();
    this.updateEphemerides();
  }
  /* remplace tout le système (la Fabrique) : même scène, même zoom ; un court fondu cache l'échange */
  changerSysteme(s) {
    this.fondu = { v: 0, suite: s };
  }
  poserSysteme(s) {
    this.ann = this.engin = null;
    this.system = s;
    this.systemId = s.id;
    this.solaire = estSolaire(s);
    this.vrai = s === xJ;
    this.startDate = new Date(s.epochISO || "2026-01-01T00:00:00Z");
    this.date = new Date(this.startDate);
    this.base = this.cand = null;
    this.crossing = undefined;
    this.selectedId = etoilesDe(s)[0].id;
    this.zoomFactor = 1;
    this.buildSystem();
    this.updateEphemerides();
    this.targetDistance = this.distanceSysteme();
    this.currentDistance = this.targetDistance * 1.35;
    this.currentFocus.set(0, 0, 0);
  }
  /* ── trajets ── */
  vueSysteme(rapide = false) {
    this.engin = null;
    this.quitterAnneau();
    // le Voyage garde son entrée de toujours, pas la composition d'ouverture
    if (this.enVoyage && this.decentre) {
      this.targetAzimuth = this.currentAzimuth = 0.62;
      this.targetElevation = this.currentElevation = 0.52;
      this.currentDistance = 38;
      this.currentFocus.set(0, 0, 0);
    }
    if (this.view !== "system" || this.base !== null || this.cand !== null || rapide) this.beginCrossing(rapide);
    this.base = this.cand = null;
    this.decentre = this.lent = undefined;
    this.prise = 0;
    this.userInteracted = false;
    this.libre = false;
    this.zoomFactor = 1;
    this.suivi = 2.45;
    if (rapide) this.targetElevation = borne(this.targetElevation, 0.24, 0.6);
  }
  beginCrossing(rapide) {
    this.crossing = {
      time: 0,
      rapide,
      origin: this.currentFocus.clone(),
      distance: this.currentDistance,
      rayon: this.rayonRepere,
      bearing: this.currentAzimuth,
      elevation: this.currentElevation,
    };
    this.velAz = this.velEl = this.velZoom = 0;
  }
  finirTrajet(net) {
    if (!this.crossing) return;
    // on reprend la main en plein vol : la visée finit son glissement toute seule
    this.crossing = undefined;
    net || (this.targetDistance = this.currentDistance);
  }
  selectBody(t, rapide = false) {
    const A = this.records.get(t);
    if (!A) return;
    const anneau = !!this.ann;
    this.engin = null;
    this.quitterAnneau();
    const ailleurs = anneau || this.base !== t || this.cand !== null;
    if (ailleurs) this.beginCrossing(rapide);
    // le repère de la caméra revient à celui de l'écliptique le temps du trajet
    this.base = t;
    this.cand = null;
    this.decentre = this.lent = undefined;
    this.prevenir(t);
    this.selectedId = t;
    this.libre = false;
    this.userInteracted = true;
    this.zoomFactor = 1;
    this.suivi = 2.45;
    this.tournerVers = undefined;
    if (A.def.kind !== "star") {
      const l = A.lumieres[0]?.direction ?? A.pos.clone().negate(),
        n = Math.atan2(l.x, l.z) + (rapide ? 0.62 : 0.49);
      this.targetAzimuth = this.currentAzimuth + Math.atan2(Math.sin(n - this.currentAzimuth), Math.cos(n - this.currentAzimuth));
    }
    this.targetElevation = A.def.hasRings ? 0.27 : 0.28;
    const face = t === "earth" && this.vrai && this.faceTerre([-0.1, 0.15, 0.4, 0.65]);
    if (face) {
      this.targetAzimuth = this.currentAzimuth + Math.atan2(Math.sin(face.az - this.currentAzimuth), Math.cos(face.az - this.currentAzimuth));
      this.targetElevation = face.el;
    }
  }
  /* ── le Soleil : Hélios prend le relais quand on l'approche ── */
  optionSoleil(k, v) {
    if (k === "zoom") {
      // curseur « Approche » : 0 globe entier, 1 au ras des granules
      const R = this.rayonRepere,
        min = this.altitudeMin("star-g");
      this.targetDistance = R * (1 + min * Math.pow(3.5 / min, 1 - borne(+v, 0, 1)));
      this.suivi = 5;
      return this.recalerZoom();
    }
    if (k === "reset") return this.selectBody("star-g", true);
    if (k === "coupe" || k === "guide" || (k === "cut" && v > 0.5)) {
      this.suivi = 2.6;
      this.targetDistance = this.distanceNaturelle("star-g") * 0.86;
      this.recalerZoom();
      this.targetElevation = 0.42;
    }
    if (this.helios) this.helios.setOption(k, v);
    else (this.heliosEnAttente ||= []).push([k, v]);
  }
  suivreHelios(r, dt) {
    const pres = r.pxRayon > this.hauteur * 0.185 && this.repereActif() === "star-g";
    if (r.pxRayon > this.hauteur * 0.09 && this.repereActif() === "star-g" && !this.helios && !this.enVoyage) {
      const h = new SOLEIL.SceneSoleil();
      h.pilote = { camera: this.camera, position: new THREE.Vector3(), axe: r.axe.quaternion, corps: r.corps.quaternion, fondu: 0 };
      h.date = this.date;
      if (this.qualite !== "auto") h.reglerQualite(this.qualite);
      h.init(this.renderer, this.largeur, this.hauteur);
      for (const [k, v] of this.heliosEnAttente || []) h.setOption(k, v);
      this.heliosEnAttente = undefined;
      this.helios = h;
      this.heliosPret = false;
      const fini = () => (this.heliosPret = true);
      h.coronaMesh.visible = h.photosphereMesh.visible = true;
      this.renderer.compileAsync ? this.renderer.compileAsync(h.scene, h.camera).then(fini, fini) : fini();
    }
    const h = this.helios;
    if (!h) return 0;
    const p = h.pilote,
      but = pres && this.heliosPret && !this.enVoyage ? 1 : 0;
    p.fondu = borne(p.fondu + borne(but - p.fondu, -dt * 1.8, dt * 1.8), 0, 1);
    h.el && (h.el.hidden = p.fondu < 0.5 || this.enTransition);
    if (p.fondu <= 0) {
      this.sonEclat = 0;
      // loin longtemps : la mémoire graphique est rendue
      if ((this.heliosLoin = (this.heliosLoin || 0) + dt) > GLOBE.OUBLI) (h.dispose(), (this.helios = undefined), (this.heliosLoin = 0));
      return 0;
    }
    this.heliosLoin = 0;
    this.sonEclat = h.sonEclat * p.fondu;
    return p.fondu;
  }
  /* ── une image ── */
  // le repère de visée : l'écliptique de loin, l'axe de l'astre de près
  repereVue() {
    return new THREE.Quaternion().setFromUnitVectors(AXE_Y, this.haut);
  }
  haut = new THREE.Vector3(0, 1, 0);
  tournerRepere(haut) {
    if (haut.distanceToSquared(this.haut) < 1e-12) return;
    const q0 = this.repereVue();
    this.haut.copy(haut);
    const q = this.repereVue().invert().multiply(q0);
    for (const [a, e] of [["currentAzimuth", "currentElevation"], ["targetAzimuth", "targetElevation"]]) {
      const c = Math.cos(this[e]),
        v = _a.set(Math.sin(this[a]) * c, Math.sin(this[e]), Math.cos(this[a]) * c).applyQuaternion(q),
        n = Math.atan2(v.x, v.z);
      this[e] = Math.asin(borne(v.y, -1, 1));
      this[a] += Math.atan2(Math.sin(n - this[a]), Math.cos(n - this[a]));
    }
  }
  positionVisee(id, v) {
    if (id !== null) return v.copy(this.records.get(id).pos);
    const d = this.decentre;
    return d ? v.copy(d.v).multiplyScalar(1 - lisseEntre(Math.log(d.D * 1.5), Math.log(30), Math.log(this.currentDistance))) : v.set(0, 0, 0);
  }
  update(t, A, n) {
    if (this.fondu) {
      this.fondu.v += this.fondu.suite ? t * 3.2 : -t * 2.2;
      if (this.fondu.suite && this.fondu.v >= 1) (this.poserSysteme(this.fondu.suite), (this.fondu.suite = null));
      else if (this.fondu.v <= 0) this.fondu = undefined;
    }
    const rep = this.repere,
      R = this.rayonRepere,
      altR = rep && R > 0 ? (this.currentDistance - R) / R : 9;
    /* le temps : il ralentit près d'un astre (4° de rotation par seconde au plus, presque rien au ras du sol) */
    let vit = this.speedDaysPerSecond;
    if (this.view === "body" && rep && !this.libre) {
      const h = rep.def.kind === "moon" ? 60 : Math.abs(rep.def.rotationHours || 24);
      vit = Math.min(vit, (4 / 360) * (h / 24) * borne(altR / 1.5, 0.004, 1));
      if (this.helios?.cutTarget > 0) vit *= 0.06;
    }
    const dJ = this.playing ? t * vit : 0;
    if (dJ) {
      this.date = new Date(this.date.getTime() + dJ * m2);
      this.ephemerisAccumulator += t;
      if (this.ephemerisAccumulator >= 1 / 15 || this.view === "body") ((this.ephemerisAccumulator = 0), this.updateEphemerides());
    }
    // en pause : la place des lunes suit quand même la taille de leur planète (sinon la visée reste à côté d'elles)
    else {
      let somme = 0,
        k = 1; // poids différents : une planète qui grandit ne doit pas compenser celle qui rétrécit
      for (const r of this.records.values()) r.def.moons?.length && (somme += r.group.scale.x * (k *= 1.37));
      if (Math.abs(somme - (this.tailleVue ?? 0)) > 2e-4) ((this.tailleVue = somme), this.updateEphemerides());
    }
    // temps très accéléré près d'un astre : on ne le fait pas tournoyer
    const tour = rep && this.view === "body" ? (dJ * 24 * 360) / Math.abs(rep.def.rotationHours || 24) / Math.max(1e-3, t) : 0;
    if (tour > 25 && rep.def.kind !== "moon") {
      this.angleDoux = (this.angleDoux || 0) + t * 0.07;
      rep.corps.quaternion.copy(rep.axe.quaternion).multiply(_q.setFromAxisAngle(AXE_Y, this.angleDoux));
    }
    // la Terre se prépare en fond, une fois l'ouverture passée et l'image calme : elle est prête quand on y va
    if (this.vrai && !this.terreDavance && !this.enVoyage && !this.enTransition && !this.crossing && !this.tenu && (this.calme = t < 0.07 && !this.velZoom ? (this.calme || 0) + t : 0) > 5) {
      this.terreDavance = true;
      GLOBE.avance("earth");
      if (typeof GEANTES !== "undefined") GEANTES.commun?.(); // les tuiles de turbulence communes aux géantes
    }
    /* la visée */
    this.targetDistance = this.distanceReference() * this.zoomFactor;
    if (this.cand === null && this.base === null) this.selectedId = this.etoiles[0].id;
    if (!this.crossing) {
      // l'élan du pincement et du doigt
      if (!this.tenu && Math.abs(this.velZoom) > 0.02 && performance.now() - this.dernierPince > 24) {
        const v = this.velZoom;
        this.zoomer(Math.exp(borne(v, -4.5, 4.5) * t), this.pointPince);
        this.velZoom = borne(v, -4.5, 4.5) * Math.exp(-t * 6.5);
      }
      if (!this.tenu && (this.velAz || this.velEl)) {
        this.targetAzimuth += this.velAz * t;
        this.targetElevation = borne(this.targetElevation + this.velEl * t, -1.45, 1.45);
        const f = Math.exp(-t * 3.6);
        this.velAz = Math.abs(this.velAz) < 1e-4 ? 0 : this.velAz * f;
        this.velEl = Math.abs(this.velEl) < 1e-4 ? 0 : this.velEl * f;
      }
    }
    const proche = rep && this.view === "body" ? 1 - lisseEntre(0.55, 1.5, altR) : 0;
    if (this.decentre && !this.userInteracted) {
      // l'ouverture respire : un va-et-vient très lent plutôt qu'un tour, pour garder la composition
      const o = this.decentre;
      o.t += t;
      this.targetAzimuth = o.az + (MOUVEMENT_REDUIT ? 0 : 0.11 * Math.sin(o.t * 0.09));
    } else this.userInteracted
      ? this.view === "body" && proche < 0.5 && !this.tenu && (this.targetAzimuth += t * 0.018)
      : (this.targetAzimuth += t * (this.vrai ? 0.02 : 0.045));
    // près du sol on tourne avec l'astre : le lieu regardé reste sous les yeux
    if (proche > 0 && rep.angleVu !== undefined) {
      const q = _q.copy(rep.angleVu).invert().multiply(rep.corps.quaternion),
        a = 2 * Math.atan2(q.y, q.w) * proche;
      const pas = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(pas) < 0.2) ((this.targetAzimuth += pas), (this.currentAzimuth += pas));
    }
    rep && (rep.angleVu = (rep.angleVu || new THREE.Quaternion()).copy(rep.corps.quaternion));
    if (!this.ann) this.tournerRepere(proche > 0 ? _b.copy(AXE_Y).applyQuaternion(rep.axe.quaternion).lerp(AXE_Y, 1 - proche).normalize().clone() : AXE_Y);
    if (this.userInteracted) this.lent = undefined;
    const rythme = this.tenu ? 14 : performance.now() - (this.dernierPince || -1e9) < 600 ? this.suivi : (this.lent ?? 6); // en pinçant, visée et distance ensemble
    this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, rythme, t);
    this.currentElevation = amortir(this.currentElevation, this.targetElevation, rythme, t);
    // la distance s'amortit en altitude relative : même sensation à 40 unités qu'au ras du sol
    {
      const a0 = Math.max(1e-4, this.currentDistance - R),
        a1 = Math.max(1e-4, this.targetDistance - R);
      this.currentDistance = R + Math.exp(amortir(Math.log(a0), Math.log(a1), this.suivi, t));
    }
    // où l'on regarde : du centre du système (ou de la planète) vers l'astre visé, à mesure qu'on approche
    this.positionVisee(this.base, this.targetFocus);
    if (this.ann) {
      this.targetFocus.add(_a.copy(this.ann.p).applyQuaternion(rep.axe.quaternion).multiplyScalar(this.ann.R));
      // on reste du même côté du plan
      if (this.targetElevation * this.ann.cote < 0.05) this.targetElevation = 0.05 * this.ann.cote;
    }
    if (this.cand !== null) {
      this.prise = 1 - lisseEntre(Math.log(this.D1), Math.log(this.D0), Math.log(this.currentDistance));
      this.targetFocus.lerp(this.positionVisee(this.cand, _a), this.prise);
      if (this.prise >= 0.5) this.selectedId = this.cand;
      else if (this.base !== null) this.selectedId = this.base;
      if (this.prise >= 1) {
        this.decentre = undefined;
        this.base = this.cand;
        this.cand = null;
        this.recalerZoom();
      } else if (this.prise <= 0 && this.targetDistance >= this.D0) ((this.cand = null), this.recalerZoom());
    }
    // on arrive du côté du jour : la caméra contourne doucement l'astre pendant l'approche (un glissement du doigt l'arrête)
    if (this.tournerVers !== undefined && (this.cand !== null || this.base !== null)) {
      const e = Math.atan2(Math.sin(this.tournerVers - this.targetAzimuth), Math.cos(this.tournerVers - this.targetAzimuth));
      this.targetAzimuth += e * Math.min(1, t * 2.6 * (this.cand !== null ? this.prise : 1));
      if (Math.abs(e) < 0.02) this.tournerVers = undefined;
    }
    const u = this.crossing;
    if (u) {
      const i = u.origin.distanceTo(this.targetFocus),
        g = u.rapide ? 1.55 + Math.min(0.75, Math.log1p(i) * 0.24) : 1.6 + Math.min(2.5, Math.log1p(i) * 0.78);
      u.time += t;
      const d = Math.min(1, u.time / g),
        O = (B) => B * B * (3 - 2 * B),
        I = O(borne((d - 0.12) / 0.76, 0, 1)),
        b = O(d),
        H = Math.sin(d * Math.PI) ** 2;
      this.currentFocus.lerpVectors(u.origin, this.targetFocus, I);
      this.currentDistance = u.rapide
        ? Math.exp(melange(Math.log(u.distance), Math.log(this.targetDistance), b)) + H * i * 0.42
        : u.distance * (1 - b) + this.targetDistance * b + H * i * 1.14;
      this.currentElevation = u.elevation * (1 - b) + this.targetElevation * b + H * (u.rapide ? 0.12 : 0.28);
      this.currentAzimuth = u.bearing * (1 - b) + this.targetAzimuth * b;
      d >= 1 && (this.crossing = undefined);
    } else {
      const k = this.cand !== null ? 9 : 3.85;
      this.currentFocus.lerp(this.targetFocus, 1 - Math.exp(-k * t));
      // l'astre suivi avance sur son orbite : pas de retard sur lui
      if (this.base !== null && this.cand === null) {
        const dep = _b.copy(this.targetFocus).sub(this.focusVu || this.targetFocus);
        if (dep.lengthSq() < 0.05) this.currentFocus.addScaledVector(dep, Math.exp(-k * t));
      }
    }
    this.focusVu = (this.focusVu || new THREE.Vector3()).copy(this.targetFocus);

    /* tailles : près d'un astre, les autres reprennent une taille discrète */
    const famille = rep && (rep.def.kind === "moon" ? rep.def.parentId : rep.def.id),
      w = this.base !== null ? 1 : this.cand !== null ? this.prise : 0;
    for (const r of this.records.values()) {
      if (r.def.kind === "moon" || r.libre) continue;
      const g = w > 0.02 && famille !== r.def.id && !(rep && r.def.id === rep.def.parentId),
        // en reculant vers les confins, le Soleil n'est plus un disque mais une étoile
        recul = r.def.kind === "star" && this.vrai ? melange(1, 0.12, lisseEntre(46, 120, this.currentDistance)) : 1,
        gros = r.def.kind === "star" || !this.solaire ? 1 : melange(1, 1.55, lisseEntre(13, 38, this.currentDistance) * (1 - lisseEntre(90, 260, this.currentDistance))),
        but = (g ? melange(1, r.def.kind === "star" ? 0.14 : 0.022, w) : recul * melange(gros, 1, w)) * (this.decentre?.serre[r.def.id] ?? 1);
      r.group.scale.setScalar(amortir(r.group.scale.x, but, 4.7, t));
      r.serre = 1 / Math.max(1, r.group.scale.x) ** 1.7;
    }
    for (const r of this.records.values())
      if (r.parent && !r.libre) (r.group.position.copy(r.local).multiplyScalar(r.parent.serre || 1), r.orbitLine?.scale.setScalar(r.parent.serre || 1));

    // l'ouverture se fait au téléobjectif (des mondes ronds jusqu'au bord de l'image) ; le champ s'ouvre dès qu'on part
    {
      const f = this.decentre ? melange(46, 29, 1 - lisseEntre(Math.log(this.decentre.D * 1.6), Math.log(30), Math.log(this.currentDistance))) : 46;
      if (Math.abs(f - this.camera.fov) > 0.004) ((this.camera.fov = this.recaleChamp ? amortir(this.camera.fov, f, 2.6, t) : f), this.camera.updateProjectionMatrix());
      this.recaleChamp = true;
    }

    /* la caméra, dans un repère centré sur la visée (origine flottante : précision au ras du sol) */
    const cam = this.camera,
      q = this.repereVue(),
      ce = Math.cos(this.currentElevation),
      dir = new THREE.Vector3(Math.sin(this.currentAzimuth) * ce, Math.sin(this.currentElevation), Math.cos(this.currentAzimuth) * ce).applyQuaternion(q),
      D = this.currentDistance;
    this.root.position.copy(this.currentFocus).negate();
    let incl = 0;
    const m = rep && this.view === "body" && !this.crossing ? GLOBE.de(rep.def.id) : null,
      alt = R > 0 ? (D - R) / R : 9;
    if (rep && this.view === "body" && proche > 0) incl = this.inclinaison(alt, rep);
    if (incl > 0.001) {
      const inv = rep.corps.quaternion.clone().invert(),
        haut = (v) => (m?.hauteur && rep.fonduProche > 0 ? +m.hauteur(_c.copy(v).applyQuaternion(inv)) || 0 : 0),
        sol = haut(dir) * borne(incl * 1.4, 0, 1);
      this.sol = amortir(this.sol ?? sol, sol, 6, t);
      const P = dir.clone().multiplyScalar(R * (1 + this.sol)),
        nord = this.haut.clone().addScaledVector(dir, -this.haut.dot(dir)).normalize();
      cam.position.copy(P).addScaledVector(dir, (D - R) * Math.cos(incl)).addScaledVector(nord, -(D - R) * Math.sin(incl));
      // jamais dans le relief
      const l = cam.position.length(),
        dc = cam.position.clone().divideScalar(l),
        plancher = R * (1 + haut(dc) + 0.012);
      this.leve = amortir(this.leve || 0, Math.max(0, plancher - l), plancher > l + (this.leve || 0) ? 30 : 3, t);
      cam.position.addScaledVector(dc, Math.max(this.leve, plancher - l, 0));
      cam.up.copy(this.haut);
      cam.lookAt(P);
    } else {
      this.sol = this.leve = undefined;
      cam.position.copy(dir).multiplyScalar(D);
      cam.up.copy(this.haut);
      cam.lookAt(0, 0, 0);
    }
    // en entrant dans le plan des anneaux (ou en le quittant), l'horizon bascule en douceur
    if (this.rouli > 0) {
      this.rouli -= t * 0.5;
      this.upDoux.lerp(this.haut, 1 - Math.exp(-4 * t)).normalize();
      cam.up.copy(this.upDoux);
      cam.lookAt(0, 0, 0); // pendant ces bascules on est toujours loin du sol
    } else (this.upDoux ||= new THREE.Vector3()).copy(this.haut);
    cam.updateMatrixWorld(true);
    this.root.updateMatrixWorld(true);

    /* mesures à l'écran, plans de coupe */
    const k = this.focale;
    let libre = 1e9;
    for (const r of this.records.values()) {
      if (r.libre) {
        r.group.position.copy(r.pos);
        r.world.copy(r.pos).sub(this.currentFocus);
        r.group.visible = !r.libre.cache && (r.def.source !== "missions" || this.reglages.missions);
      }
      else r.world.setFromMatrixPosition(r.group.matrixWorld);
      const Ra = rayonAffiche(r.def) * r.group.scale.x * (r.parent ? r.parent.group.scale.x : 1),
        d = r.world.distanceTo(cam.position);
      r.pxRayon = d > Ra * 1.0001 ? (k * Ra) / Math.sqrt(d * d - Ra * Ra) : 1e5;
      r.dist = d;
      if (r.group.visible && !(r.libre && r.pxRayon < 1) && !(r === rep && this.view === "body")) libre = Math.min(libre, d - Ra * 1.05);
      _a.copy(r.world).project(cam);
      r.ecran = _a.z > -1 && _a.z < 1 ? Object.assign(r.ecran || {}, { x: (_a.x + 1) * 0.5 * this.largeur, y: (1 - _a.y) * 0.5 * this.hauteur, z: d }) : null;
    }
    if (rep && this.view === "body") libre = Math.min(libre, cam.position.length() - R * (1 + (this.sol || 0)));
    const near = this.ann ? borne(D * 0.03, 1e-4, 0.05) : borne(libre * (alt < 1.2 ? 0.05 : 0.3), 1e-4, 0.4),
      far = D > 300 ? 14000 : 4200;
    if (near !== cam.near || far !== cam.far) ((cam.near = near), (cam.far = far), cam.updateProjectionMatrix());

    /* chacun se dessine */
    const res = n.getDrawingBufferSize(this.tmpRes || (this.tmpRes = new THREE.Vector2())),
      cible = n.getRenderTarget();
    cible && res.set(cible.width, cible.height);
    const e = this.etat;
    Object.assign(e, { date: this.date, t: A, dt: t, qualite: this.qualite, reduit: MOUVEMENT_REDUIT, largeur: res.x, hauteur: res.y });
    e.cam.copy(cam.position);
    let fHelios = 0;
    for (const r of this.records.values()) {
      const rayon = rayonAffiche(r.def);
      e.centre.copy(r.world);
      e.rayon = rayon * r.group.scale.x;
      e.rotation = r.corps.quaternion;
      e.lumieres = r.lumieres;
      r.lumieres[0] && e.soleil.copy(r.lumieres[0].direction);
      e.altitude = r === rep ? alt : r.dist / e.rayon - 1;
      e.pxRayon = r.pxRayon;
      e.fondu = 0;
      // un seul astre détaillé : celui qu'on regarde (pas pendant un trajet, sauf à l'arrivée)
      const moteur = GLOBE.de(r.def.id);
      if (moteur) {
        if (!r.accroche && moteur.objet) (r.corps.add(moteur.objet), moteur.objet.scale.setScalar(1), (r.accroche = true));
        const vedette = r === rep && this.view === "body" && !this.enTransition;
        e.pxRayon = vedette ? r.pxRayon : Math.min(r.pxRayon, r.def.id === this.selectedId ? GLOBE.MONTRER - 1 : GLOBE.PREPARER - 1);
        const f = (r.fonduProche = GLOBE.suivre(r.def.id, e));
        if (r.loin && !r.loinAutre) ((r.loin.visible = f < 1), r.loin.scale.setScalar(1 - 0.03 * f));
      }
      if (r.pxRayon > 0.6 && r.ecran) {
        r.loinAutre && r.loin.userData.maj?.(e);
        r.astre?.vivre && r.def.kind === "star" && r.astre.vivre(t, A, cam, r.lumieres);
      }
      if (r.uniformes) for (const x of r.uniformes) (x.uTime && (x.uTime.value = A), x.uPlanetCenter && x.uPlanetCenter.value.copy(r.world));
      if (r.def.id === "star-g" && this.vrai) {
        fHelios = this.suivreHelios(r, t);
        r.loin.visible = fHelios < 1;
        // de loin, un Soleil presque blanc, éblouissant ; ses granules et ses taches paraissent en approchant
        r.uniformesSoleil ||= r.loin.children[0].material.uniforms;
        r.uniformesSoleil.uEblouir.value = this.enVoyage ? 0 : 1 - lisseEntre(45, 190, r.pxRayon);
        r.uniformesSoleil.uTime.value = A;
      }
      if (r.eclat) {
        const m = r.eclat.material.uniforms,
          Rs = rayon * r.group.scale.x,
          vu = r.def.id === "star-g" && !this.enVoyage ? r.uniformesSoleil.uEblouir.value : 0,
          bord = (rayon * r.group.scale.x) / Math.sqrt(Math.max(0.02, 1 - ((rayon * r.group.scale.x) / r.dist) ** 2)), // rayon apparent du disque
          taille = Math.max(bord * 6.5, r.dist * 0.06);
        m.uTaille.value = taille;
        m.uRayon.value = borne(bord / taille, 0, 1);
        m.uAvance.value = Math.min(Rs * 1.02, r.dist * 0.5);
        m.uCoeur.value = vu * (1 - fHelios);
        m.uForce.value = 1 - fHelios;
        r.eclat.visible = m.uForce.value > 0.01;
      }
      // la finesse des sphères suit la taille à l'écran ; un point invisible ne se dessine pas
      r.corps.visible = r.pxRayon > 0.45 && !!(r.ecran || r === rep || r.pxRayon > 60);
      if (!r.loinAutre && r.loin && r.corps.visible) {
        const g = this.factory.finesse(r.pxRayon);
        if (r.finesse !== g) ((r.finesse = g), r.loin.traverse((o) => o.isMesh && (o.geometry = g)), r.contour && (r.contour.geometry = g));
      }
      // le contour des nuits
      const kc = r.def.kind === "star" || r.libre || r.pxRayon < 3 ? 0 : (1 - lisseEntre(0.25, 0.6, r.pxRayon / this.hauteur)) * (1 - (r.fonduProche || 0));
      if (kc > 0 && !r.contour) {
        r.contour = new THREE.Mesh(this.factory.finesse(r.pxRayon), MATERIAU_CONTOUR());
        const ap = r.def.aplatissement || 0;
        r.contour.scale.set(1.004 + ap / 3, 1.004 - (2 * ap) / 3, 1.004 + ap / 3);
        r.contour.renderOrder = 2.5;
        r.corps.add(r.contour);
      }
      if (r.contour) ((r.contour.visible = kc > 0), (r.contour.material.uniforms.uK.value = kc * (this.decentre ? 2.6 : 1.3)), r.lumieres[0] && r.contour.material.uniforms.uSoleil.value.copy(r.lumieres[0].direction));
      if (r.orbitLine) {
        // les orbites s'effacent près d'un astre et très loin ; celles des lunes ne se montrent que près de leur planète
        const lune = r.def.kind === "moon",
          fam = famille === r.def.parentId;
        let o;
        if (lune) o = fam && this.view === "body" ? lisseEntre(2.2, 3.4, D / rayonAffiche(r.parent.def)) * w * (r === rep ? 0.35 : 1) : 0;
        else o = (1 - w * lisseEntre(1, 0.4, D / Math.max(2, this.D1 * 2))) * (this.base !== null ? 0 : 1) * (1 - lisseEntre(110, 420, D));
        r.opaOrbite = amortir(r.opaOrbite || 0, o, 7, t);
        r.orbitLine.visible = r.opaOrbite > 0.01;
        r.orbitLine.material.uniforms.uOpacite.value = r.orbitLine.userData.opacite * r.opaOrbite;
        r.orbitLine.material.uniforms.uRes.value.copy(res);
        r.orbitLine.material.uniforms.uLargeur.value = (0.62 * res.x) / this.largeur;
      }
    }
    const ec = (this.etatConfins ||= { cam: new THREE.Vector3(), regarde: {} });
    if (this.confins || this.missions) {
      ec.cam.copy(cam.position).add(this.currentFocus);
      Object.assign(ec, { distSoleil: ec.cam.length(), date: this.date, t: A, dt: t, camera: cam, largeur: res.x, hauteur: res.y, pxParUnite: k, qualite: this.qualite, reduit: MOUVEMENT_REDUIT, choisi: this.selectedId, renderer: n });
      Object.assign(ec.regarde, { id: this.repereActif(), pxRayon: rep?.pxRayon ?? 0, altitude: alt });
      this.scaleMode === "linear" || this.confins?.majour(ec);
      this.missions?.majour?.(ec);
    }
    // l'œil s'habitue : devant une grande face éclairée, le ciel pâlit
    const gros = rep && this.view === "body" ? borne((rep.pxRayon * 2.2) / this.hauteur, 0, 1) : 0;
    this.ciel.eclat.value = amortir(this.ciel.eclat.value, (this.decentre ? 1.35 : 1) - (rep?.def.kind === "star" ? 0.86 : 0.55) * gros, 2, t);
    this.ciel.fondu.value = amortir(this.ciel.fondu.value, this.ciel.pret ? 1 : 0, 2.2, t);
    this.ciel.taille.value = res.x / this.largeur;
    this.updateLabels();
    n.render(this.scene, cam);
    if (fHelios > 0) {
      const h = this.helios,
        r = this.records.get("star-g");
      h.enTransition = this.enTransition;
      h.date = this.date;
      h.pilote.position.copy(cam.position).sub(r.world).divideScalar(rayonAffiche(r.def));
      h.update(t, A, n);
    }
    if (this.fondu) this.voiler(n, borne(this.fondu.v, 0, 1));
  }
  voiler(n, v) {
    if (!this.voile) {
      this.voile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { v: { value: 0 } }, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "uniform float v;void main(){gl_FragColor=vec4(0.,0.,0.,v);}" }));
      this.voile.frustumCulled = false;
      this.sceneVoile = new THREE.Scene().add(this.voile);
    }
    this.voile.material.uniforms.v.value = v;
    const auto = n.autoClear;
    n.autoClear = false;
    n.render(this.sceneVoile, this.camera);
    n.autoClear = auto;
  }
  updateLabels() {
    const t = [],
      sys = this.view === "system",
      D = this.currentDistance,
      rep = this.repere,
      fam = rep && (rep.def.kind === "moon" ? rep.def.parentId : rep.def.id),
      candidats = [];
    for (const r of this.records.values()) {
      r.nomme = false;
      if (!r.ecran || !r.group.visible) continue;
      const d = r.def;
      let rang;
      if (r.libre) {
        if (d.source === "missions" && !this.reglages.missions) continue;
        if (this.decentre) continue;
        if (d.id !== this.selectedId && !(sys && D > (d.kind === "dwarf" ? 36 : 46) && D < 420)) continue;
        // les plus parlants d'abord
        rang = { voyager1: 11, "voyager-1": 11, voyager2: 13, "voyager-2": 13, sedna: 12, eris: 14 }[d.id] ?? (d.kind === "dwarf" ? 40 : 60);
      } else if (d.kind === "moon") {
        if (sys || d.parentId !== fam) continue;
        rang = 20 - Math.log(d.radiusKm);
      } else {
        if (!sys && d.id !== fam) continue;
        if (this.decentre && (d.kind === "star" || d.kind === "dwarf")) continue;
        if (sys && D > 75 && d.kind !== "star") continue;
        rang = d.kind === "star" ? 0 : 10 - Math.log(d.radiusKm) * 0.5;
      }
      if (sys && D > 420 && d.kind !== "star") continue;
      candidats.push([d.id === this.selectedId && !sys ? -1 : rang, r]);
    }
    candidats.sort((a, b) => a[0] - b[0]);
    const etoile = this.records.get(this.etoiles[0].id),
      soleil = etoile.ecran && etoile;
    // loin, cinq noms au plus : les autres viennent en approchant
    const max = this.decentre ? 9 : sys && D > 46 ? 5 : 12;
    for (const [, r] of candidats) {
      if (t.length >= max && r.def.id !== this.selectedId) continue;
      const u = r.ecran.x / this.largeur,
        o = (r.ecran.y + Math.min(r.pxRayon, this.hauteur) * 0.92) / this.hauteur; // sous le disque
      // caché derrière plus gros que lui, ou noyé dans l'éclat du Soleil
      if (candidats.some(([, x]) => x !== r && x.dist < r.dist && Math.hypot(x.ecran.x - r.ecran.x, x.ecran.y - r.ecran.y) < x.pxRayon) || (sys && soleil && r !== soleil && Math.hypot(soleil.ecran.x - r.ecran.x, soleil.ecran.y - r.ecran.y) < soleil.pxRayon + r.pxRayon + 6)) continue;
      if (u < 0.03 || u > 0.97 || o < 0.1 || o > 0.86) continue;
      // le nom ne recouvre pas un autre astre : on doit pouvoir le toucher
      const nx = u * this.largeur,
        ny = o * this.hauteur + 14;
      if (candidats.some(([, x]) => x !== r && x.pxRayon > 9 && Math.abs(x.ecran.x - nx) < x.pxRayon + 26 && Math.abs(x.ecran.y - ny) < x.pxRayon + 14)) {
        r.nomme = !r.libre || r.pxRayon > 3;
        continue;
      }
      r.nomme = true;
      // un nom ne se pose pas sur un autre, et s'efface quand l'astre remplit l'écran
      if (r.pxRayon > this.hauteur * 0.36 || t.some((l) => Math.abs(l.x - u) * this.largeur < 24 + 3.7 * (l.name.length + r.def.name.length) && Math.abs(l.y - o) * this.hauteur < 27)) continue;
      const sel = r.def.id === this.selectedId;
      t.push({ id: r.def.id, name: r.def.name, kind: r.def.kind, x: u, y: o, opacity: sel ? 1 : this.decentre ? 0.92 : 0.76, selected: sel, radiusKm: r.def.radiusKm, pxRayon: r.pxRayon });
    }
    if (this.engin) {
      const p = this.ecranDe(this.engin.objet);
      if (p) t.push({ id: "engin", name: this.engin.nom, kind: "probe", x: p.x / this.largeur, y: (p.y + 14) / this.hauteur, opacity: 1, selected: false });
    }
    this.labels = t;
  }
  getTelemetry() {
    const t = this.records.get(this.selectedId) ?? this.records.get(this.etoiles[0].id),
      lune = t.def.kind === "moon",
      A = lune ? t.parent.def : undefined,
      u = ((A ?? (t.def.moons.length ? t.def : undefined))?.moons ?? []).map((I) => ({ id: I.id, name: I.name, kind: I.kind }));
    let o, i;
    if (t.def.kind === "star") o = 0;
    else if (t.libre) o = ECHELLE.au(t.pos.length());
    else if (lune) ((i = positionLune(this.vrai ? "solar" : this.systemId, t.def, this.date).length() * vg), (o = positionCorps(this.vrai ? "solar" : this.systemId, A, this.date).length()));
    else o = positionCorps(this.vrai ? "solar" : this.systemId, t.def, this.date).length();
    const d = this.camera.position.clone().sub(t.world).normalize(),
      O = borne((1 + (t.lumieres[0]?.direction.dot(d) ?? 1)) * 0.5, 0, 1),
      dernier = this.optionsCorps && this.optionsCorps.n === this.records.size;
    if (!dernier) {
      const l = [...this.records.values()].map(({ def: I }) => ({ id: I.id, name: I.name, kind: I.kind, parent: I.kind === "moon" ? I.parentId : undefined }));
      this.optionsCorps = { n: this.records.size, l };
    }
    return {
      soleil: this.vrai && this.view === "body" && t.def.id === "star-g" && this.helios ? { ...this.helios.getTelemetry().soleil, approche: borne(1 - Math.log((this.currentDistance / rayonAffiche(t.def) - 1) / 0.17) / Math.log(3.5 / 0.17), 0, 1) } : undefined,
      solar: {
        systemId: this.systemId,
        systemName: this.system.name,
        dateISO: this.date.toISOString(),
        startDateISO: this.startDate.toISOString(),
        daysSinceStart: (this.date.getTime() - this.startDate.getTime()) / m2,
        playing: this.playing,
        speedDaysPerSecond: this.speedDaysPerSecond,
        view: this.view,
        selectedBodyId: t.def.id,
        selectedBodyName: this.engin?.nom ?? t.def.name,
        selectedBodyKind: this.engin ? "probe" : t.def.kind,
        description: this.engin?.description ?? t.def.description,
        parentName: A?.name,
        bodyRadiusKm: t.def.radiusKm,
        distanceFromSunAU: o,
        distanceFromParentKm: i,
        phaseFraction: O,
        scaleMode: this.scaleMode,
        sizeNote:
          this.scaleMode === "compressed"
            ? "Distances logarithmiques (forme des orbites préservée) • Rayons exagérés"
            : "Distances linéaires en UA • Rayons exagérés",
        labels: this.reglages.noms ? this.labels : [],
        missions: this.missions ? this.reglages.missions : undefined,
        noms: this.reglages.noms,
        etendueUA: this.vrai && this.view === "system" ? ECHELLE.au(this.currentDistance * 0.42) : undefined,
        bodyOptions: this.optionsCorps.l,
        moonOptions: u,
      },
    };
  }
  dispose() {
    this.helios?.dispose();
    this.confins?.dispose?.();
    this.missions?.dispose?.();
    for (const r of this.records.values()) {
      r.accroche && GLOBE.de(r.def.id)?.objet?.removeFromParent();
      r.astre?.dispose?.();
      r.loinAutre && r.loin.removeFromParent();
    }
    GLOBE.toutOublier();
    this.ciel?.dispose();
    this.factory.dispose();
    this.scene?.traverse((t) => {
      t.geometry?.dispose();
      Array.isArray(t.material) ? t.material.forEach((p) => p.dispose()) : t.material?.dispose();
    });
  }
}
const _vPos = new THREE.Vector3();
const _blanc = new THREE.Color(1, 1, 1);
/* les briques des autres, si elles sont chargées (chacune est un `const` de premier niveau) */
const MODULES_ASTRES = {
  GEANTES: () => (typeof GEANTES !== "undefined" ? GEANTES : null),
  ROCHES: () => (typeof ROCHES !== "undefined" ? ROCHES : null),
  FABRIQUE: () => (typeof FABRIQUE !== "undefined" ? FABRIQUE : null),
  CONFINS: () => (typeof CONFINS !== "undefined" ? CONFINS : null),
  MISSIONS: () => (typeof MISSIONS !== "undefined" ? MISSIONS : null),
};
/* la version lointaine d'un astre fournie par quelqu'un d'autre que FabriqueAstres : { objet, astre } ou null */
function loinDAilleurs(def) {
  try {
    if (def.fabrique) {
      const a = MODULES_ASTRES.FABRIQUE()?.astre(def);
      if (a) return (def.fabrique.famille === "planete" && GLOBE.offrir(def.id, a), { objet: a.loin, astre: a });
    }
    for (const m of ["GEANTES", "ROCHES"]) {
      const o = MODULES_ASTRES[m]()?.loin?.(def.id);
      if (o) return { objet: o };
    }
    const o = GLOBE.loin?.(def.id);
    if (o) return { objet: o };
  } catch (e) {
    console.warn("Astéria : version lointaine de", def.id, e);
  }
  return null;
}
