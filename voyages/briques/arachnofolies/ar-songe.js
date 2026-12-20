// Arachnofolies — le songe (agent E) : Iris, l'ourdisseuse d'infinis. Un seul songe, qui garde le rendu du rêve d'Iris
// (fond de rêve en nuanceur, jardin fongique procédural, tiges de verre, corps opalin et son petit jardin nocturne,
// trois dentelles physiques en lévitation, fleurs vibratoires, papillons de verre, lunes qui pèsent puis remontent,
// six tableaux en cinq minutes) et qui tisse, d'un tableau à l'autre, les quatre architectures imaginaires de l'ancien
// songe (Rosace d'or, Vortex de Fibonacci, Toile hyperbolique, Cathédrale stellaire : plans de ar-orbe.js, clé `arch`).
// Tout est imaginaire et dit comme tel. L'interface appelle SONGE.entrer(tiroir, { voyage }) / quitterMode() / quitter().
// Dépend de : ar-outils, ar-gl, ar-physique, ar-orbe, ar-soie, ar-araignee, ar-moteur (MOTEUR.crochets, world, builder,
// spider, cam, bgGL, RESEAU). Lit, s'ils existent : ARI (légende, toast), ESPECES (registre).
'use strict';

const SONGE = (() => {
  const $ = (id) => document.getElementById(id);
  const TAU2 = Math.PI * 2;
  const reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const legende = (t, ms) => { try { if (typeof ARI !== 'undefined' && ARI.legende) ARI.legende(t, ms); } catch (_) {} };
  const toast = (t, ms) => { try { if (typeof ARI !== 'undefined' && ARI.toast) ARI.toast(t, ms); } catch (_) {} };
  const masquee = () => (typeof ARAIGNEE !== 'undefined' && ARAIGNEE.masquee) ? ARAIGNEE.masquee() : !!(AR && AR.reglages && AR.reglages.araigneesMasquees);

  const M = {
    actif: false, branche: false, mode: false, blend: 0, veil: 0, time: 0, fieldClock: 0, elapsed: 0, running: true, repeat: true,
    pattern: 0, arch: undefined, cycle: 0, chapter: -1, soft: reduit, autocamera: !reduit, lastTouch: -100,
    recipes: [], plans: [], built: new Set(), buildIn: 0, needle: null, moths: [], seeds: [], sparks: [], moons: [],
    game: false, woken: 0, gifted: false, seedQuiet: 0, nextEvent: 1.8, irisPulse: 0, focus: null, guardian: 0,
    outil: 'chanter', uiIn: 0, faulted: false, avant: null, tiroir: null, voyage: false, lastCast: 0,
  };
  // Six tableaux (5 min) ; chacun choisit une dentelle d'Iris (motif) et une architecture : l'orbe d'Iris d'abord (le rêve
  // d'origine), puis les quatre architectures de l'ancien songe (Rosace, Vortex, Toile hyperbolique, Cathédrale).
  const CHAPTERS = [
    { at: 0, name: 'L’éclosion du velours', line: 'Quelque chose rêve, au milieu de la soie.', motif: 0, arch: null },
    { at: 45, name: 'La forêt écoute', line: 'Les fleurs ne s’ouvrent qu’à ceux qui les font chanter.', motif: 0, arch: 'rose' },
    { at: 95, name: 'Les papillons de verre', line: 'Chaque battement est un fil qui se souvient.', motif: 1, arch: 'vortex' },
    { at: 145, name: 'Un océan dans une goutte', line: 'Approche. Il y a un autre ciel à l’intérieur.', motif: 1, arch: 'vortex' },
    { at: 195, name: 'La pluie oublie de tomber', line: 'Ici, même la gravité peut changer d’avis.', motif: 2, arch: 'hyperbolic' },
    { at: 245, name: 'Le ciel tient dans sa patte', line: 'Retiens encore un instant. Le rêve va passer.', motif: 2, arch: 'cathedral' },
  ];
  const MOTIFS = ['Corolle d’infini', 'Entrelacs de lune', 'Ailes de lumière'];
  const ARCHS = [
    { key: null, name: 'Orbe d’Iris', desc: 'la toile d’une épeire, rêvée' },
    { key: 'rose', name: 'Rosace d’or', desc: 'pétales de rhodonée et stabilimentum étoilé' },
    { key: 'vortex', name: 'Vortex de Fibonacci', desc: 'deux spirales contraires, couronne d’or' },
    { key: 'hyperbolic', name: 'Toile hyperbolique', desc: 'festons de Poincaré, polygone résonant' },
    { key: 'cathedral', name: 'Cathédrale stellaire', desc: 'galeries et rosaces satellites' },
  ];
  const PALETTE = ['#79e9e0', '#e9a3d8', '#f2cc8a', '#b6a4ef', '#9ad4f4', '#dfacc7'];
  const HUES = [169, 316, 38, 266, 194, 329];
  const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

  // ── petits outils sur le réseau du moteur ──
  const hubPos = () => { const h = world.hubNode; return h && h.active ? h : (world.plan ? world.plan.hub : { x: 0, y: 0, z: 0 }); };
  const edgePoint = (e, t) => ({ x: lerp(e.a.x, e.b.x, t), y: lerp(e.a.y, e.b.y, t), z: lerp(e.a.z, e.b.z, t) });
  const rayons = () => (builder.radStrands || []).filter(s => s && s.active);
  function pointToile(prefRadial) { // une arête active au hasard (rayons de préférence pour les fleurs)
    const pool = [];
    if (prefRadial) for (const st of rayons()) for (const e of st.edges) if (e.active) pool.push(e);
    if (!pool.length) for (const e of world.edges) if (e.active && e.role !== 'iris' && e.role !== 'anchor') pool.push(e);
    if (!pool.length) return null;
    return { edge: pool[Math.floor(Math.random() * pool.length)], t: 0.25 + Math.random() * 0.5 };
  }
  const onde = (e, t, f) => { try { world.signalTransport.emit(e, t, f); } catch (_) {} };

  // ════════════════ Les trois toiles d'Iris : vraies contraintes, tenues dans des formes impossibles ════════════════
  function radialNode(index, u) {
    const a = rayons(); if (a.length < 4) return null;
    const st = a[((index % a.length) + a.length) % a.length], p = world.sampleStrand(st, u);
    let best = st.a, dist = Infinity;
    for (const n of st.nodes) { if (!n.active) continue; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < dist) { dist = d; best = n; } }
    return best;
  }
  function design(pattern) {
    const n = rayons().length; if (n < 4 || builder.stage < 4) return [];
    const plans = [];
    if (pattern === 0) {
      for (let k = 0; k < 10; k++) for (const sign of [-1, 1]) {
        const i = Math.floor(k * n / 10), a = radialNode(i, 0.22), b = radialNode(i, 0.88);
        if (a && b && a !== b) plans.push({ a, b, bulge: sign * (24 + 8 * Math.sin(k * 1.7)), height: 22, twist: 0, phase: k * 0.6, tint: k % 6 });
      }
      for (let k = 0; k < 10; k++) { const a = radialNode(Math.floor(k * n / 10), 0.68), b = radialNode(Math.floor((k + 2) * n / 10), 0.68); if (a && b && a !== b) plans.push({ a, b, bulge: 19, height: 35, twist: 1, phase: k * 0.5, tint: (k + 2) % 6 }); }
    } else if (pattern === 1) {
      for (let k = 0; k < 16; k++) for (const sign of [-1, 1]) {
        const a = radialNode(Math.floor(k * n / 16), k % 2 ? 0.76 : 0.42), b = radialNode(Math.floor((k + 5) * n / 16), k % 2 ? 0.42 : 0.76);
        if (a && b && a !== b) plans.push({ a, b, bulge: sign * (15 + 7 * Math.sin(k)), height: sign * 28, twist: 2, phase: k * 0.45, tint: (k + 1) % 6 });
      }
    } else {
      for (let k = 0; k < 12; k++) for (let j = 0; j < 3; j++) {
        const a = radialNode(Math.floor(k * n / 12), 0.18 + j * 0.14), b = radialNode(Math.floor((k + 2) * n / 12), 0.88 - j * 0.10);
        if (a && b && a !== b) plans.push({ a, b, bulge: (k % 2 ? 1 : -1) * (28 + j * 12), height: 14 + j * 18, twist: j % 2, phase: k * 0.8 + j * 0.2, tint: (k + j) % 6 });
      }
    }
    return plans;
  }
  function target(r, u) {
    const a = r.strand.a, b = r.strand.b;
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const arch = Math.sin(Math.PI * u), pulse = 1 + Math.sin(M.fieldClock * 0.38 + r.phase) * 0.055 * (M.soft ? 0.45 : 1);
    const fold = r.twist ? Math.sin(u * Math.PI * 2) * r.bulge * 0.35 : 0;
    return { x: lerp(a.x, b.x, u) - dy / L * (r.bulge * arch * pulse + fold), y: lerp(a.y, b.y, u) + dx / L * (r.bulge * arch * pulse + fold), z: lerp(a.z, b.z, u) + r.height * arch * Math.cos(r.twist * Math.PI * u + M.fieldClock * 0.12) * pulse };
  }
  function weave(plan, pattern, instant) {
    // extrémités propres, épinglées sur les nœuds de rayon qu'elles suivent : la dentelle flotte sans déformer la toile
    const ancre = (n) => { const q = world.addNode(n.x, n.y, n.z, 1, 'iris'); q.pinToPos(n.x, n.y, n.z); q.suit = n; return q; };
    const pa = ancre(plan.a), pb = ancre(plan.b);
    const str = world.addStrand(pa, pb, { kind: SILK_SIGIL, role: 'iris', ea: 4e4, nodeMass: 0.5, prestress: 0, radius: 0.32, subdivs: 16, populateDrops: false, alpha: 0 });
    const r = Object.assign({}, plan, { strand: str, pattern, grown: instant ? 1 : 0, broken: new Set() });
    try { world.markJunction(plan.a, 'Attache de soie onirique', false); world.markJunction(plan.b, 'Attache de soie onirique', false); } catch (_) {}
    r.ancres = [pa, pb];
    for (let i = 1; i < str.nodes.length - 1; i++) { const p = target(r, i / (str.nodes.length - 1)), v = str.nodes[i]; v.x = v.px = p.x; v.y = v.py = p.y; v.z = v.pz = p.z; }
    for (const e of str.edges) { const L = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z); e.rest = e.baseRest = Math.max(1, L * 1.0); e.alpha = instant ? 0.9 : 0; }
    M.recipes.push(r); M.needle = r;
    return r;
  }
  function montrerMotif(r, visible) {
    if (r.strand.active) for (const e of r.strand.edges) { if (e.active) r.broken.delete(e.id); else r.broken.add(e.id); }
    r.strand.active = visible;
    for (const e of r.strand.edges) e.active = visible && !r.broken.has(e.id);
    for (let i = 1; i < r.strand.nodes.length - 1; i++) { const n = r.strand.nodes[i]; if (visible && !n.active) { n.px = n.x; n.py = n.y; n.pz = n.z; n.vx = n.vy = n.vz = 0; } n.active = visible; }
  }
  function changePattern(p) {
    M.pattern = ((p % 3) + 3) % 3;
    for (const r of M.recipes) { const v = r.pattern === M.pattern; montrerMotif(r, v); if (r.ancres) for (const q of r.ancres) q.active = v; if (v) r.grown = 0.02; }
    const existing = M.recipes.filter(r => r.pattern === M.pattern).length, all = design(M.pattern);
    M.plans = all.slice(existing); if (all.length) M.built.add(M.pattern);
    M.buildIn = 0; if (typeof world.topology === 'number') world.topology++;
    if (M.game) plantSeeds();
  }
  function silkField(dt) {
    if (!M.built.has(M.pattern) && builder.stage >= 4 && rayons().length >= 8) changePattern(M.pattern);
    M.buildIn -= dt;
    if (M.plans.length && M.buildIn <= 0 && builder.stage >= 4) { M.buildIn = 0.65; weave(M.plans.shift(), M.pattern); }
    const g = world.gravity != null ? world.gravity : 1550;
    for (const r of M.recipes) {
      if (r.pattern !== M.pattern || !r.strand.active) continue;
      if (r.ancres) for (const q of r.ancres) if (q.suit) q.pinToPos(q.suit.x, q.suit.y, q.suit.z);
      r.grown = Math.min(1, r.grown + dt * 0.65);
      const nodes = r.strand.nodes, edges = r.strand.edges;
      for (let i = 0; i < edges.length; i++) { const e = edges[i]; if (!e.active) r.broken.add(e.id); else r.broken.delete(e.id); e.alpha = 0.85 * smoothstep(0, 0.12, r.grown - i / edges.length); }
      if (r.grown >= 1 && !r.sealed) { r.sealed = true; try { world.markJunction(r.strand.b, 'Iris : ' + MOTIFS[r.pattern], true); } catch (_) {} }
      for (let i = 1; i < nodes.length - 1; i++) {
        const n = nodes[i]; if (!n.active) continue;
        const p = target(r, i / (nodes.length - 1));
        // champ de lévitation inventé : ressort vers la forme rêvée, gravité compensée
        n.fx += clamp((p.x - n.x) * 2300 - (n.vx || 0) * 7, -35000, 35000);
        n.fy += clamp((p.y - n.y) * 2300 - (n.vy || 0) * 7, -35000, 35000) - g * (1 + (n.charge || 0));
        n.fz += clamp((p.z - n.z) * 2300 - (n.vz || 0) * 7, -35000, 35000);
      }
    }
  }
  // Champ de rêve : chaque segment de capture (brin à deux arêtes) est tenu droit, sans poids — la spirale d'Iris ne pend
  // pas en festons comme celle d'une épeire chargée de rosée. La Toile hyperbolique garde ses festons, c'est son dessin.
  function champReve() {
    if (M.arch === 'hyperbolic') return;
    const g = world.gravity != null ? world.gravity : 1550;
    for (const st of world.strands.values()) {
      if (!st.active || st.role === 'iris' || st.edges.length !== 2) continue;
      if (st.kind !== SILK_FLAG && st.kind !== SILK_SIGIL && st.kind !== SILK_CRIB) continue;
      const m = st.edges[0].b; if (!m || !m.active || !(m.invMass > 0)) continue;
      const a = st.edges[0].a, b = st.edges[1].b;
      m.fx += ((a.x + b.x) * 0.5 - m.x) * 1800 - (m.vx || 0) * 6;
      m.fy += ((a.y + b.y) * 0.5 - m.y) * 1800 - (m.vy || 0) * 6 - g * (1 + (m.charge || 0));
      m.fz += ((a.z + b.z) * 0.5 - m.z) * 1800 - (m.vz || 0) * 6;
    }
  }
  function resetWeaving() { M.recipes = []; M.plans = []; M.built.clear(); M.buildIn = 0; M.needle = null; M.seeds = []; M.focus = null; M.seedQuiet = 2; M.moons = []; }

  // ════════════════ Architecture du tableau (plans de ar-orbe : clé arch) ════════════════
  function especeIris(arch) {
    const base = (typeof ORBE !== 'undefined' && ORBE.ESPECES && ORBE.ESPECES.songe) || {};
    // l'orbe d'Iris garde l'air du rêve d'origine : une spirale plus lâche que celle d'une vraie épeire (imaginaire)
    // géométrie du songe d'origine (pas celle d'une épeire réelle) : 20–24 rayons, 8–12 tours largement espacés,
    // moyeu court, ni rayons secondaires ni irrégularités naturalistes
    const aere = arch ? { irregularite: 0 } : { rayons: [20, 24], secondaires: false, toursCapture: [8, 12], espacement: [9.5, 14.5], asymetrie: 1.22, irregularite: 0.04, retours: true, moyeu: { tours: 2, rayon: 14, trou: false }, zoneLibre: 26 };
    return Object.assign({}, base, aere, { nom: 'Iris', latin: 'araignée imaginaire', arch, morpho: base.morpho || 'epeire' });
  }
  function tisserArchitecture(arch, anime) {
    M.arch = arch;
    if (typeof ORBE === 'undefined' || !ORBE.choisir) return;
    if (M.echelle) spider.scale = M.echelle;
    ORBE.choisir(especeIris(arch));
    M.echelle = spider.scale;
    if (anime && !reduit) {
      // Iris retisse sous nos yeux : les rayons restent, la nouvelle spirale s'enroule vite
      builder.rebuild(0);
      if (builder.jumpToStage) builder.jumpToStage(4); else builder.jumpTo(0.45);
      builder.playing = true; builder.speed = 7;
    } else { builder.rebuild(1); builder.playing = false; }
    spider.snapToCue(builder.cue);
    const a = ARCHS.find(x => x.key === arch);
    if (a && M.actif && !M.voyage) toast('✦ ' + a.name + ' — ' + a.desc, 3200);
  }

  // ════════════════ Fond de rêve (nuanceur), soie d'Iris, jardin ════════════════
  let dreamProgram = null, dreamU = {}, prevBg = null, prevStem = null;
  function compileDream() {
    if (!bgGL || !bgGL.ok || dreamProgram) return;
    const i0 = BG_FS.indexOf('float psrdnoise('), i1 = BG_FS.indexOf('float hash21(');
    if (i0 < 0 || i1 < 0 || i1 <= i0) return;
    const noiseGLSL = BG_FS.slice(i0, i1);
    const DREAM_FS = `#version 300 es
    precision highp float;
    in vec2 vUv;out vec4 fragColor;
    uniform vec2 uRes;uniform vec2 uGaze;uniform float uClock;uniform float uAct;uniform float uBlend;uniform float uGentle;
    ${noiseGLSL}
    float speck(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 uv=vec2(vUv.x,1.0-vUv.y);float aspect=uRes.x/uRes.y;
      vec2 p=vec2((uv.x-.5)*aspect,uv.y-.5)+uGaze*.035;
      float t=uClock*.035;vec2 gr,gr2;
      float n=psrdnoise(p*2.1+vec2(t*.15,-t*.1),vec2(0.0),t*.13,gr);
      float n2=psrdnoise(p*4.2+gr*.11+vec2(-t*.09,t*.05),vec2(0.0),-t*.15,gr2);
      vec3 ink=vec3(.016,.012,.047);
      float left=exp(-dot(p-vec2(-.5,-.1),p-vec2(-.5,-.1))*2.8);
      float right=exp(-dot(p-vec2(.54,.16),p-vec2(.54,.16))*3.2);
      vec3 teal=vec3(.025,.28,.31),rose=vec3(.34,.07,.28),gold=vec3(.31,.16,.08);
      vec3 col=ink+teal*left*.35+rose*right*.34;
      float mist=smoothstep(-.7,.7,n*.65+n2*.35);
      col+=mix(vec3(.025,.018,.09),vec3(.13,.055,.18),mist)*(.25+right*.4);
      float ribbon=exp(-pow(abs(p.y+.04-sin(p.x*2.7+t*.3)*.18-n*.06),2.)*36.);
      float ribbon2=exp(-pow(abs(p.y-.05+sin(p.x*2.1-t*.19)*.22+n2*.025),2.)*28.);
      col+=teal*ribbon*.13+rose*ribbon2*.11;
      col+=gold*exp(-dot(p-vec2(.1,-.24),p-vec2(.1,-.24))*7.)*.12;
      for(int i=0;i<11;i++){
        float f=float(i),dep=.4+speck(vec2(f,3.))*1.5;
        vec2 c=vec2((speck(vec2(f,2.))-.5)*aspect*1.3,(speck(vec2(f,6.))-.5)*1.2);
        c-=uGaze*.08*dep;c+=vec2(sin(t*.3+f)*.016,cos(t*.2+f)*.012);
        float r=.02+speck(vec2(f,9.))*.055;
        float d=length(p-c);float b=exp(-d*d/(r*r));
        float centerMask=smoothstep(.2,.6,length(c));
        col+=mix(teal,rose,speck(vec2(f,1.)))*b*.18*centerMask;
      }
      float ocean=smoothstep(2.5,3.5,uAct)*(1.-smoothstep(3.7,4.7,uAct));
      col=mix(col,col*vec3(.60,1.24,1.32),ocean*.65);
      col*=.42+.58*(1.-smoothstep(.4,1.25,length(p*vec2(.8,1.1))));
      col*=1.-.25*uGentle;
      col+=vec3((speck(gl_FragCoord.xy)-.5)*.003);
      fragColor=vec4(max(col,vec3(0.0)),uBlend);
    }`;
    dreamProgram = createProgram(bgGL.gl, BG_VS, DREAM_FS);
    if (dreamProgram) for (const k of ['uRes', 'uGaze', 'uClock', 'uAct', 'uBlend', 'uGentle']) dreamU[k] = bgGL.gl.getUniformLocation(dreamProgram, k);
  }
  // Soie d'Iris : le prisme du rêve d'origine (teinte selon l'angle autour du moyeu), greffé sur le nuanceur de soie du moteur.
  // Si les lignes d'ancrage changent, on garde la soie des songes du moteur (cam.magic) : rien ne casse.
  let prisme = null;
  // Après un retour du contexte WebGL (Android) : les programmes créés à la demande sont à refaire (appelé par ar-socle.js).
  window.AR_SONGE_RAZ = (quoi) => { if (quoi !== 'soie') { dreamProgram = null; dreamU = {}; } if (quoi !== 'fond') prisme = null; };
  function greffePrisme() {
    if (prisme !== null || !silkGL || !silkGL.ok || typeof SILK_FS !== 'string') return;
    prisme = false;
    const A1 = 'uniform vec3 uTint;', A2 = '  float a = cov * vAlpha;';
    if (!SILK_FS.includes(A1) || !SILK_FS.includes(A2)) return;
    const fs = SILK_FS.replace(A1, A1 + '\nuniform float uIris;\nuniform float uDream;\nuniform float uIrisTime;\nuniform vec2 uHub;')
      .replace(A2, `  if (uIris > 0.001 && uInspect < 0.5) {
    float lace = (vKind > 3.5 && vKind < 4.5) ? 1.0 : 0.0;
    float ang = atan(vWorld.y - uHub.y, vWorld.x - uHub.x);
    float hue = ang * 0.42 + length(vWorld.xy - uHub) * 0.006 + uIrisTime * 0.035 + lace * 1.2;
    vec3 prism = 0.5 + 0.5 * cos(hue + vec3(0.0, 2.15, 4.0));
    float lum = dot(c, vec3(0.3, 0.5, 0.2));
    prism = mix(prism, vec3(0.82, 0.95, 1.0), clamp(lum * 0.12, 0.0, 0.25));
    c = mix(c, prism * mix(0.8 + 0.4 * clamp(lum, 0.0, 1.5), 1.1 + 0.45 * clamp(lum, 0.0, 1.5), lace), uIris * 0.97);
    float spir = (vKind > 1.5 && vKind < 2.5) ? 1.0 : 0.0;
    cov *= mix(1.0, mix(mix(1.15, 1.7, spir), 1.2, lace), uDream * uIris);
  }
` + A2);
    const gl = silkGL.gl, prog = createProgram(gl, SILK_VS, fs);
    if (!prog) return;
    const ancien = silkGL.prog; silkGL.prog = prog;
    if (silkGL.u) for (const k of Object.keys(silkGL.u)) silkGL.u[k] = gl.getUniformLocation(prog, k);
    prisme = { prog, ancien, uIris: gl.getUniformLocation(prog, 'uIris'), uDream: gl.getUniformLocation(prog, 'uDream'), uIrisTime: gl.getUniformLocation(prog, 'uIrisTime'), uHub: gl.getUniformLocation(prog, 'uHub') };
  }
  function reglerPrisme() {
    if (!prisme || !silkGL || silkGL.prog !== prisme.prog) return false;
    const gl = silkGL.gl, h = hubPos();
    gl.useProgram(prisme.prog);
    gl.uniform1f(prisme.uIris, M.blend * (M.soft ? 0.75 : 1)); gl.uniform1f(prisme.uDream, M.veil);
    gl.uniform1f(prisme.uIrisTime, M.time); gl.uniform2f(prisme.uHub, h.x, h.y);
    return true;
  }
  // La rosée réaliste du moteur (colliers de glu et gouttes) se tait pendant le rêve : Iris a ses perles colorées
  let roseeBranchee = false;
  function brancherRosee() {
    if (roseeBranchee || typeof ROSEE === 'undefined' || typeof ROSEE.dessiner !== 'function') return;
    roseeBranchee = true;
    const prev = ROSEE.dessiner;
    ROSEE.dessiner = function (gl, temps) { if (M.actif && M.veil > 0.6) { this.n = 0; return; } return prev.call(this, gl, temps); };
  }
  function brancherFond() {
    greffePrisme(); brancherRosee();
    if (!bgGL || prevBg) return;
    compileDream();
    prevBg = bgGL.render.bind(bgGL);
    bgGL.render = function (t) {
      if (M.veil < 0.995 || !dreamProgram) prevBg(t);
      if (!this.ok || !dreamProgram || M.veil < 0.001) return;
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(dreamProgram); gl.bindVertexArray(this.vao);
      gl.uniform2f(dreamU.uRes, this.canvas.width, this.canvas.height); gl.uniform2f(dreamU.uGaze, cam.gazeX || 0, cam.gazeY || 0);
      gl.uniform1f(dreamU.uClock, M.time); gl.uniform1f(dreamU.uAct, M.chapter); gl.uniform1f(dreamU.uBlend, M.veil); gl.uniform1f(dreamU.uGentle, M.soft ? 1 : 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    };
    // tiges de verre
    if (typeof drawStem === 'function') {
      prevStem = drawStem;
      drawStem = function (ctx, s, t, back) { if (M.veil > 0.98 && !supportMode) { drawGlassStem(ctx, s); return; } prevStem(ctx, s, t, back); }; // eslint-disable-line no-global-assign
    }
  }

  // Champignons procéduraux, dessinés une fois (aucune image téléchargée)
  function mushroomSprite(hue, seed) {
    const c = document.createElement('canvas'); c.width = 400; c.height = 650;
    const g = c.getContext('2d'), rand = mulberry32(seed);
    const trunk = g.createLinearGradient(168, 0, 240, 0);
    trunk.addColorStop(0, `hsla(${hue + 30},45%,12%,.15)`); trunk.addColorStop(0.35, `hsla(${hue + 18},45%,31%,.8)`); trunk.addColorStop(0.6, `hsla(${hue},65%,67%,.75)`); trunk.addColorStop(1, `hsla(${hue + 70},70%,20%,.15)`);
    g.fillStyle = trunk; g.beginPath(); g.moveTo(177, 213); g.bezierCurveTo(200, 340, 173, 495, 145, 650); g.lineTo(244, 650); g.bezierCurveTo(211, 477, 237, 331, 220, 213); g.closePath(); g.fill();
    for (let i = 0; i < 16; i++) { const x = 174 + i * 3; g.strokeStyle = `hsla(${hue},55%,75%,${0.04 + rand() * 0.09})`; g.lineWidth = 0.5 + rand(); g.beginPath(); g.moveTo(x, 225); g.bezierCurveTo(x + 16, 360, x - 12, 500, x - 20, 650); g.stroke(); }
    const trace = () => { g.beginPath(); g.moveTo(29, 221); g.bezierCurveTo(46, 161, 99, 56, 184, 49); g.bezierCurveTo(271, 29, 345, 139, 375, 222); g.bezierCurveTo(325, 268, 93, 279, 29, 221); g.closePath(); };
    const halo = g.createRadialGradient(201, 194, 80, 201, 194, 205); halo.addColorStop(0, `hsla(${hue},80%,55%,.10)`); halo.addColorStop(0.62, `hsla(${hue},80%,60%,.07)`); halo.addColorStop(1, `hsla(${hue},80%,60%,0)`);
    g.fillStyle = halo; g.fillRect(0, 0, 400, 430);
    trace(); const cap = g.createRadialGradient(153, 112, 10, 209, 169, 194);
    cap.addColorStop(0, `hsl(${hue},65%,64%)`); cap.addColorStop(0.28, `hsl(${hue + 10},59%,39%)`); cap.addColorStop(0.66, `hsl(${hue + 46},61%,20%)`); cap.addColorStop(1, `hsl(${hue + 84},56%,10%)`); g.fillStyle = cap; g.fill();
    g.save(); trace(); g.clip();
    for (let i = 0; i < 32; i++) { const x = 30 + i * 11; g.strokeStyle = `hsla(${hue + 15},58%,74%,${0.08 + rand() * 0.11})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(185 + (i - 16) * 0.7, 57); g.bezierCurveTo(188 + (i - 16) * 3, 118, x, 170, x, 235); g.stroke(); }
    for (let i = 0; i < 150; i++) { const x = 35 + rand() * 340, y = 65 + rand() * 190, r = 0.35 + rand() * 2.7; g.fillStyle = `hsla(${hue - 14},70%,84%,${0.13 + rand() * 0.43})`; g.beginPath(); g.ellipse(x, y, r * 1.3, r * 0.65, rand(), 0, TAU2); g.fill(); }
    g.restore();
    const under = g.createRadialGradient(200, 240, 3, 200, 240, 180); under.addColorStop(0, `hsl(${hue + 30},45%,10%)`); under.addColorStop(0.65, `hsl(${hue + 4},60%,24%)`); under.addColorStop(1, `hsl(${hue - 10},76%,70%)`);
    g.fillStyle = under; g.beginPath(); g.moveTo(29, 221); g.bezierCurveTo(105, 239, 304, 250, 375, 222); g.bezierCurveTo(315, 285, 89, 284, 29, 221); g.fill();
    for (let i = 0; i < 48; i++) { const t = i / 47, x = 30 + t * 345; g.strokeStyle = `hsla(${hue - 8},80%,81%,${0.17 + Math.sin(t * Math.PI) * 0.23})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(200 + (x - 200) * 0.1, 256); g.quadraticCurveTo(200 + (x - 200) * 0.56, 266, x, 223 + Math.sin(t * Math.PI) * 18); g.stroke(); }
    g.strokeStyle = `hsla(${hue - 8},85%,83%,.8)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(29, 221); g.bezierCurveTo(110, 251, 300, 255, 375, 222); g.stroke();
    return c;
  }
  let mushrooms = null;
  const garden = [
    { x: -570, y: -260, z: -210, s: 1.28, c: 2, a: 0.36, rot: 0.17 }, { x: 520, y: -220, z: -200, s: 1.18, c: 0, a: 0.31, rot: -0.15 },
    { x: -365, y: -230, z: -75, s: 0.96, c: 0, a: 0.95, rot: 0.11 }, { x: 362, y: -62, z: -110, s: 1.10, c: 1, a: 0.90, rot: -0.15 },
    { x: -192, y: 215, z: 10, s: 0.47, c: 1, a: 0.75, rot: 0.18 }, { x: 198, y: 240, z: -30, s: 0.42, c: 0, a: 0.72, rot: -0.26 },
    { x: 455, y: 227, z: 20, s: 0.57, c: 2, a: 0.70, rot: -0.10 },
  ];
  function drawGarden(ctx) {
    if (M.veil < 0.005) return;
    if (!mushrooms) mushrooms = [mushroomSprite(175, 812), mushroomSprite(305, 912), mushroomSprite(260, 1012)];
    const h = hubPos();
    ctx.save(); ctx.globalAlpha = M.veil;
    if (!dreamProgram) {
      const sky = ctx.createRadialGradient(cam.w * 0.68, cam.h * 0.36, 0, cam.w * 0.5, cam.h * 0.45, Math.max(cam.w, cam.h) * 0.72);
      sky.addColorStop(0, '#25203e'); sky.addColorStop(0.48, '#12142c'); sky.addColorStop(1, '#080816'); ctx.fillStyle = sky; ctx.fillRect(0, 0, cam.w, cam.h);
    }
    const q = (AR && AR.reglages && AR.reglages.qualite) || 1;
    for (let i = 0; i < garden.length; i++) {
      if (i < 2 && q < 0.75) continue;
      const o = garden[i], sway = Math.sin(M.time * 0.22 + i * 1.4) * 3;
      const p = worldToScreen(o.x + h.x * 0.22 + sway, o.y + h.y * 0.1, o.z), scale = cam.zoom * p.p * o.s;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(o.rot + Math.sin(M.time * 0.17 + i) * 0.009);
      ctx.globalAlpha = M.veil * o.a * 0.29 * (M.soft ? 0.75 : 1);
      ctx.drawImage(mushrooms[o.c], -200 * scale, -110 * scale, 400 * scale, 650 * scale);
      ctx.restore();
    }
    // frondes veinées qui encadrent le rêve, avec la parallaxe de la caméra
    for (const side of [-1, 1]) {
      const root = worldToScreen(side * 390, 390, -20), tip = worldToScreen(side * 430, -60, -50);
      ctx.strokeStyle = 'rgba(81,171,171,.21)'; ctx.lineWidth = Math.max(0.7, cam.zoom * 1.1);
      ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.quadraticCurveTo(root.x - side * 95 * cam.zoom, tip.y + 100 * cam.zoom, tip.x, tip.y); ctx.stroke();
      for (let i = 1; i < 12; i++) {
        const u = i / 13, bx = lerp(root.x, tip.x, u) - side * Math.sin(u * Math.PI) * 45 * cam.zoom, by = lerp(root.y, tip.y, u), L = Math.sin(u * Math.PI) * 53 * cam.zoom;
        for (const sg of [-1, 1]) { ctx.strokeStyle = `rgba(${sg > 0 ? '111,199,185' : '163,119,191'},${0.12 + u * 0.10})`; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sg * L * 0.8, by - L * 0.4, bx + sg * L, by - L * 0.9); ctx.stroke(); }
      }
    }
    ctx.restore();
    if (M.guardian > 0.002) drawMoth(ctx, { x: h.x + Math.sin(M.time * 0.045) * 150, y: h.y - 95, z: -140, angle: -0.14, scale: 6.5, phase: M.time * 0.35, opacity: M.guardian * 0.28, guardian: true }, M.time);
  }
  // Image du jardin nocturne (IMAGES_AR.fonds.songe) posée sur le nuanceur de rêve, comme dans le rêve d'origine
  let imgSonge = null, imgSrc = null;
  function imageSonge() {
    const I = (typeof IMAGES_AR !== 'undefined' && IMAGES_AR) || window.IMAGES_AR;
    const src = I && I.fonds && I.fonds.songe; if (!src) return null;
    if (src !== imgSrc) { imgSrc = src; if (typeof src === 'string') { imgSonge = new Image(); imgSonge.src = src; } else imgSonge = src; }
    return imgSonge && imgSonge.complete && imgSonge.naturalWidth ? imgSonge : null;
  }
  // une bande très large (3:1 et plus) est posée comme dans le rêve d'origine : nette au milieu, prolongée floue et
  // assombrie au-dessus et au-dessous (calculé une fois par taille d'écran)
  let bande = null;
  function bandeSonge(im) {
    const w = Math.ceil(cam.w), h = Math.ceil(cam.h);
    if (bande && bande.im === im && bande.w === w && bande.h === h) return bande.c;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d');
    const dest = Math.min(h, w / im.naturalWidth * im.naturalHeight * 1.52), top = (h - dest) * 0.46;
    q.drawImage(im, 0, top, w, dest);
    const mask = q.createLinearGradient(0, top, 0, top + dest);
    for (const [k, col] of [[0, 'rgba(0,0,0,0)'], [0.15, '#000'], [0.84, '#000'], [1, 'rgba(0,0,0,0)']]) mask.addColorStop(k, col);
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = mask; q.fillRect(0, 0, w, h);
    q.globalCompositeOperation = 'destination-over';
    const petit = document.createElement('canvas'); petit.width = 48; petit.height = 32; // flou bon marché : réduire puis agrandir
    petit.getContext('2d').drawImage(im, 0, 0, 48, 32);
    q.filter = 'brightness(65%)'; q.imageSmoothingQuality = 'high'; q.drawImage(petit, -40, -40, w + 80, h + 80); q.filter = 'none';
    bande = { im, w, h, c }; return c;
  }
  function dessinerImageSonge(ctx) {
    const im = imageSonge(); if (!im) return;
    if (im.naturalWidth / im.naturalHeight > 2.2) {
      ctx.save(); ctx.globalAlpha = M.veil * (M.soft ? 0.62 : 0.88);
      ctx.drawImage(bandeSonge(im), -cam.w * (0.04 + 0.026 * Math.sin(M.time * 0.12)), -cam.h * (0.04 + 0.025 * Math.cos(M.time * 0.17)), cam.w * 1.08, cam.h * 1.08);
      ctx.restore(); return;
    }
    const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(cam.w / iw, cam.h / ih) * 1.08;
    const dw = iw * k, dh = ih * k;
    ctx.save(); ctx.globalAlpha = M.veil * (M.soft ? 0.62 : 0.84);
    ctx.drawImage(im, (cam.w - dw) * 0.5 - cam.w * (0.02 * Math.sin(M.time * 0.12)), (cam.h - dh) * 0.5 - cam.h * (0.02 * Math.cos(M.time * 0.17)), dw, dh);
    ctx.restore();
  }
  // ── Champignons lumineux procéduraux (le jardin de la bande d'images d'origine, en attendant ar-songe.png) ──
  function grappeLumineuse(seed, teintes, n) {
    const W = 360, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), R = mulberry32(seed);
    const pieds = [];
    for (let i = 0; i < n; i++) pieds.push({ x: W * 0.25 + R() * W * 0.5, s: 0.35 + R() * 0.75, h: teintes[i % teintes.length] + (R() - 0.5) * 18, pen: (R() - 0.5) * 0.5 });
    pieds.sort((a, b) => a.s - b.s);
    for (const m of pieds) {
      const capW = 70 * m.s, capH = 34 * m.s, baseY = H - 6 - R() * 26, topY = baseY - (60 + 120 * m.s);
      const cx = m.x + Math.sin(m.pen) * 40 * m.s;
      // halo
      const hal = g.createRadialGradient(cx, topY, 0, cx, topY, capW * 1.6);
      hal.addColorStop(0, `hsla(${m.h},95%,70%,.45)`); hal.addColorStop(0.45, `hsla(${m.h},90%,60%,.14)`); hal.addColorStop(1, `hsla(${m.h},90%,60%,0)`);
      g.fillStyle = hal; g.fillRect(cx - capW * 1.7, topY - capW * 1.7, capW * 3.4, capW * 3.4);
      // pied translucide
      const st = g.createLinearGradient(cx - 6 * m.s, 0, cx + 6 * m.s, 0);
      st.addColorStop(0, `hsla(${m.h + 20},50%,30%,.35)`); st.addColorStop(0.5, `hsla(${m.h},70%,78%,.8)`); st.addColorStop(1, `hsla(${m.h + 20},50%,30%,.35)`);
      g.fillStyle = st; g.beginPath(); g.moveTo(cx - 4 * m.s, topY + capH * 0.4); g.quadraticCurveTo(m.x - 9 * m.s, (topY + baseY) / 2, m.x - 7 * m.s, baseY); g.lineTo(m.x + 7 * m.s, baseY); g.quadraticCurveTo(m.x + 9 * m.s, (topY + baseY) / 2, cx + 4 * m.s, topY + capH * 0.4); g.closePath(); g.fill();
      // lamelles lumineuses sous le chapeau
      g.strokeStyle = `hsla(${m.h - 10},100%,82%,.55)`; g.lineWidth = 0.7;
      for (let k = 0; k < 18; k++) { const t = k / 17, x = cx - capW * 0.5 + capW * t; g.beginPath(); g.moveTo(cx, topY + capH * 0.55); g.quadraticCurveTo((cx + x) / 2, topY + capH * 0.75, x, topY + capH * 0.35); g.stroke(); }
      // chapeau en dôme, cœur très lumineux
      const cap = g.createRadialGradient(cx - capW * 0.12, topY - capH * 0.15, 1, cx, topY + capH * 0.1, capW * 0.62);
      cap.addColorStop(0, `hsla(${m.h - 15},100%,92%,.98)`); cap.addColorStop(0.35, `hsla(${m.h},95%,68%,.95)`); cap.addColorStop(0.75, `hsla(${m.h + 25},85%,42%,.92)`); cap.addColorStop(1, `hsla(${m.h + 40},80%,22%,.85)`);
      g.fillStyle = cap; g.beginPath(); g.moveTo(cx - capW * 0.5, topY + capH * 0.38);
      g.bezierCurveTo(cx - capW * 0.5, topY - capH * 0.9, cx + capW * 0.5, topY - capH * 0.9, cx + capW * 0.5, topY + capH * 0.38);
      g.quadraticCurveTo(cx, topY + capH * 0.62, cx - capW * 0.5, topY + capH * 0.38); g.fill();
      g.strokeStyle = `hsla(${m.h - 20},100%,90%,.8)`; g.lineWidth = 1; g.stroke();
      // points brillants sur le chapeau
      for (let k = 0; k < 10 * m.s + 3; k++) { const a = R() * Math.PI, rr = R() * 0.42; g.fillStyle = `hsla(${m.h - 30},100%,94%,${0.4 + R() * 0.5})`; g.beginPath(); g.arc(cx + Math.cos(a) * capW * rr, topY - Math.sin(a) * capH * rr * 0.8, 0.6 + R() * 1.4 * m.s, 0, TAU2); g.fill(); }
    }
    // spores lumineuses au-dessus
    for (let k = 0; k < 40; k++) { g.fillStyle = `hsla(${teintes[k % teintes.length]},100%,85%,${0.25 + R() * 0.55})`; g.beginPath(); g.arc(R() * W, R() * H * 0.75, 0.5 + R() * 1.6, 0, TAU2); g.fill(); }
    return c;
  }
  let grappes = null;
  const JARDIN_LUMINEUX = [ // positions en fractions d'écran (x, y du pied), taille en fraction de min(w,h)
    { x: 0.03, y: 0.54, t: 0.5, i: 0, f: -1 }, { x: 0.98, y: 0.52, t: 0.46, i: 1, f: 1 },
    { x: 0.12, y: 0.63, t: 0.2, i: 2, f: -1 }, { x: 0.9, y: 0.61, t: 0.19, i: 3, f: 1 },
  ];
  function drawJardinLumineux(ctx) {
    if (!grappes) grappes = [grappeLumineuse(41, [248, 285, 205], 6), grappeLumineuse(77, [275, 190, 315], 5), grappeLumineuse(13, [180, 300], 3), grappeLumineuse(29, [260, 320], 3)];
    const u = Math.min(cam.w, cam.h * 0.75), dx = Math.tanh((cam.x || 0) / 300) * 0.02 * cam.w;
    ctx.save();
    for (const o of JARDIN_LUMINEUX) {
      const im = grappes[o.i], w = u * o.t * 1.35, h = w * im.height / im.width;
      const x = o.x * cam.w - w * 0.5 - dx * (1 + o.t), y = o.y * cam.h - h + Math.sin(M.time * 0.2 + o.i) * 2;
      const respire = 0.85 + 0.15 * Math.sin(M.time * 0.7 + o.i * 1.7) + 0.25 * M.irisPulse;
      const avecImage = !!imageSonge();
      ctx.globalAlpha = M.veil * (M.soft ? 0.6 : 0.95) * (avecImage ? 0.18 : 1);
      ctx.drawImage(im, x, y, w, h);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = M.veil * 0.32 * respire * (M.soft ? 0.5 : 1) * (avecImage ? 0.3 : 1);
      ctx.drawImage(im, x, y, w, h); ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
  // ── Perles colorées, scintillements et lucioles (le jardin constellé du rêve d'origine) ──
  const TEINTES_PERLES = [[48, 45, 90], [42, 75, 82], [172, 70, 76], [50, 30, 92], [318, 70, 80], [45, 60, 86], [268, 65, 82], [196, 80, 82]];
  let spritesPerles = null;
  function perleSprite(h, sat, lig) {
    const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d');
    const gr = g.createRadialGradient(15, 14, 1, 20, 20, 17);
    gr.addColorStop(0, 'rgba(255,252,240,1)'); gr.addColorStop(0.28, `hsla(${h},${sat}%,${lig}%,0.92)`); gr.addColorStop(0.72, `hsla(${h + 30},${sat}%,${lig - 38}%,0.75)`); gr.addColorStop(0.92, 'rgba(14,10,30,0.7)'); gr.addColorStop(1, 'rgba(14,10,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(20, 20, 18, 0, TAU2); g.fill();
    g.strokeStyle = `hsla(${(h + 150) % 360},80%,82%,0.8)`; g.lineWidth = 1.6; g.beginPath(); g.arc(20, 21.5, 14.5, Math.PI * 0.15, Math.PI * 0.95); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(14.5, 13.5, 2.2, 0, TAU2); g.fill();
    return c;
  }
  const hashF = (i) => { let n = Math.imul(i ^ 0x9e3779b9, 2654435761) >>> 0; n ^= n >>> 15; n = Math.imul(n, 2246822519) >>> 0; return (n >>> 0) / 4294967296; };
  function drawPerles(ctx) {
    if (M.sansPerles) return;
    if (!spritesPerles) spritesPerles = TEINTES_PERLES.map(([h, s2, l]) => perleSprite(h, s2, l));
    ctx.save();
    let n = 0;
    for (const st of world.strands.values()) {
      if (!st.active || st.role === 'iris' || st.role === 'anchor') continue;
      const cap = st.kind === SILK_FLAG || st.kind === SILK_SIGIL || st.kind === SILK_CRIB;
      for (let i = 0; i < st.edges.length; i++) {
        const e = st.edges[i]; if (!e.active) continue;
        const hsh = hashF(e.id * 7 + 3);
        if (hsh > (cap ? 0.3 : 0.16)) continue;
        const t = cap ? 0.5 + (hashF(e.id) - 0.5) * 0.5 : hashF(e.id + 11);
        const p = worldToScreen(lerp(e.a.x, e.b.x, t), lerp(e.a.y, e.b.y, t), lerp(e.a.z, e.b.z, t));
        if (p.x < -10 || p.y < -10 || p.x > cam.w + 10 || p.y > cam.h + 10) continue;
        const r = (cap ? 2.4 + 2.8 * hashF(e.id + 5) : 2.8 + 3.4 * hashF(e.id + 5)) * cam.zoom * p.p;
        if (r < 0.7) continue;
        const tw = 0.75 + 0.25 * Math.sin(M.time * (1.2 + hsh * 3) + e.id);
        ctx.globalAlpha = M.veil * tw;
        ctx.drawImage(spritesPerles[(e.id + (cap ? 0 : 2)) % spritesPerles.length], p.x - r, p.y - r, r * 2, r * 2);
        if (++n > 700) { ctx.restore(); return; }
      }
    }
    ctx.restore();
  }
  // scintillements : éclats en étoile qui naissent et meurent sur les nœuds (le « sparkle » du rêve d'origine)
  function drawScintillements(ctx) {
    const edges = world.edges; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 3; i < edges.length; i += 5) {
      const e = edges[i]; if (!e.active || !e.b) continue;
      let a = Math.sin(i * 12.254 + M.time * 0.94 + e.b.x * 0.019); if (a < 0.957) continue;
      const p = worldToScreen(e.b.x, e.b.y, e.b.z); if (p.x < 0 || p.y < 0 || p.x > cam.w || p.y > cam.h) continue;
      a = ((a - 0.957) / 0.043) ** 2; const r = Math.min(17, 4 + cam.zoom * 2) * a;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.15, i % 2 ? '#8adeff99' : '#f2b8ee99'); g.addColorStop(1, 'rgba(255,185,106,0)');
      ctx.globalAlpha = a * 0.72 * M.veil; ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
      if (i % 3 === 0) { ctx.beginPath(); ctx.moveTo(p.x - r, p.y + r * 0.2); ctx.lineTo(p.x + r, p.y - r * 0.2); ctx.moveTo(p.x - r * 0.24, p.y - r * 1.35); ctx.lineTo(p.x + r * 0.24, p.y + r * 1.35); ctx.strokeStyle = '#ffefd5aa'; ctx.lineWidth = 0.72; ctx.stroke(); }
    }
    ctx.restore();
  }
  const lucioles = Array.from({ length: 34 }, (_, i) => ({ x: hashF(i * 3 + 1), y: hashF(i * 3 + 2), ph: hashF(i * 3 + 3) * TAU2, v: 0.004 + 0.01 * hashF(i + 99), h: [52, 165, 300, 48][i % 4] }));
  function drawLucioles(ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const l of lucioles) {
      const x = ((l.x + Math.sin(M.time * l.v * 6 + l.ph) * 0.05 + M.time * l.v * 0.2) % 1) * cam.w, y = (l.y * 0.85 + 0.05 + Math.cos(M.time * l.v * 5 + l.ph) * 0.04) * cam.h;
      const on = Math.max(0, Math.sin(M.time * (0.6 + l.v * 40) + l.ph)) ** 3, r = 2 + 5 * on;
      if (on < 0.03) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, `hsla(${l.h},100%,88%,${0.9 * on})`); g.addColorStop(0.3, `hsla(${l.h},100%,65%,${0.35 * on})`); g.addColorStop(1, `hsla(${l.h},100%,60%,0)`);
      ctx.globalAlpha = M.veil; ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }
    ctx.restore();
  }
  function drawGlassStem(ctx, stem) {
    const pts = [];
    for (let i = 0; i <= 22; i++) { const p = stem.sample(i / 22); pts.push(worldToScreen(p.x, p.y, p.z)); }
    ctx.save(); ctx.globalAlpha = M.veil * 0.48; ctx.lineCap = 'round';
    const trace = () => { ctx.beginPath(); for (let i = 0; i < pts.length; i++) if (i) ctx.lineTo(pts[i].x, pts[i].y); else ctx.moveTo(pts[i].x, pts[i].y); };
    trace(); ctx.strokeStyle = stem.id % 2 ? 'rgba(112,62,128,.52)' : 'rgba(42,115,117,.46)'; ctx.lineWidth = Math.max(2, (stem.rBase || 3) * cam.zoom * 0.8); ctx.stroke();
    trace(); const glow = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[22].x, pts[22].y); glow.addColorStop(0, 'rgba(84,126,144,0)'); glow.addColorStop(0.58, stem.id % 2 ? 'rgba(221,148,204,.48)' : 'rgba(135,226,214,.48)'); glow.addColorStop(1, 'rgba(188,190,223,.10)');
    ctx.strokeStyle = glow; ctx.lineWidth = Math.max(0.55, cam.zoom * 0.7); ctx.stroke(); ctx.restore();
  }

  // ════════════════ Iris : les huit pattes du moteur, habillées d'opale ════════════════
  function drawIris(ctx, time) {
    const S = spider, center = worldToScreen(S.x, S.y, S.z), scale = cam.zoom * center.p * S.scale;
    const pulse = M.irisPulse;
    const poses = S.legs.map(l => { const q = S._solveLeg3D(l); return { l, s: worldToScreen(q.s.x, q.s.y, q.s.z), k: worldToScreen(q.k.x, q.k.y, q.k.z), a: worldToScreen(q.a.x, q.a.y, q.a.z), f: worldToScreen(q.f.x, q.f.y, q.f.z) }; });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 8; i++) {
      const p = poses[i], pts = [p.s, p.k, p.a, p.f], hue = HUES[(i + M.pattern) % 6];
      const contact = !p.l.swinging && p.l.edge && p.l.edge.active;
      for (let j = 0; j < 3; j++) {
        const a = pts[j], b = pts[j + 1], w = Math.max(0.55, (1.4 - j * 0.42) * scale);
        ctx.strokeStyle = 'rgba(12,9,30,.72)'; ctx.lineWidth = w + 1.1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, `hsl(${hue + 30},35%,26%)`); g.addColorStop(0.30, `hsl(${hue},65%,78%)`); g.addColorStop(0.48, '#e4ddf5'); g.addColorStop(0.61, `hsl(${hue + 50},48%,36%)`); g.addColorStop(1, `hsl(${hue},48%,62%)`);
        ctx.strokeStyle = g; ctx.lineWidth = w; ctx.stroke();
        if (scale > 1.7) {
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
          ctx.strokeStyle = 'rgba(219,220,245,.35)'; ctx.lineWidth = 0.4;
          for (let k = 1; k < 6; k++) { const t = k / 6, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), side = k % 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dy / len * side * scale * 2.2 + dx / len * scale, y + dx / len * side * scale * 2.2 + dy / len * scale); ctx.stroke(); }
        }
      }
      const st = world.ears && world.ears.states ? world.ears.states[i] : null, light = contact && st ? clamp((st.energy || 0) * 2.7, 0, 0.8) : 0;
      ctx.fillStyle = `hsla(${hue},82%,86%,${0.5 + light * 0.45})`; ctx.beginPath(); ctx.arc(p.k.x, p.k.y, Math.max(0.65, scale * 0.85), 0, TAU2); ctx.fill();
      if (light > 0.025) { const r = Math.max(3, scale * 3.5), g = ctx.createRadialGradient(p.f.x, p.f.y, 0, p.f.x, p.f.y, r); g.addColorStop(0, `hsla(${hue},90%,82%,${light})`); g.addColorStop(1, `hsla(${hue},85%,65%,0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.f.x, p.f.y, r, 0, TAU2); ctx.fill(); }
    }
    const ca = Math.cos(S.angle), sa = Math.sin(S.angle);
    const ped = worldToScreen(S.x - ca * 2 * S.scale, S.y - sa * 2 * S.scale, S.z + 0.7);
    ctx.save(); ctx.translate(ped.x, ped.y); ctx.rotate(S.angle + Math.PI + (S.abdomenYaw || 0));
    const s = scale * (1 + Math.sin(time * 1.7) * 0.013), outline = () => {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(0.5 * s, -6.6 * s, 5 * s, -10.1 * s, 8.2 * s, -9.1 * s); ctx.bezierCurveTo(13.2 * s, -8.2 * s, 18 * s, -3.8 * s, 18.7 * s, 0); ctx.bezierCurveTo(18 * s, 3.8 * s, 13.2 * s, 8.2 * s, 8.2 * s, 9.1 * s); ctx.bezierCurveTo(5 * s, 10.1 * s, 0.5 * s, 6.6 * s, 0, 0); ctx.closePath();
    };
    outline(); const body = ctx.createRadialGradient(6 * s, -3.8 * s, 1 * s, 9 * s, 0, 13 * s);
    body.addColorStop(0, '#f2d6de'); body.addColorStop(0.22, '#b8dce3'); body.addColorStop(0.43, '#748eaf'); body.addColorStop(0.67, '#554167'); body.addColorStop(0.84, '#211d40'); body.addColorStop(1, '#0d0d20'); ctx.fillStyle = body; ctx.fill();
    ctx.save(); outline(); ctx.clip();
    for (let i = 0; i < 14; i++) {
      const k = i / 13;
      ctx.strokeStyle = `hsla(${165 + k * 155 + Math.sin(M.time * 0.05) * 15},55%,73%,${0.22 + Math.sin(k * Math.PI) * 0.25})`; ctx.lineWidth = Math.max(0.4, s * 0.14);
      ctx.beginPath(); ctx.moveTo((1 + k * 1.8) * s, -2.2 * s); ctx.bezierCurveTo((5 + k * 4) * s, -(11 - k * 5) * s, (13 + k * 2) * s, -(9 - k * 3) * s, 18 * s, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((1 + k * 1.8) * s, 2.2 * s); ctx.bezierCurveTo((5 + k * 4) * s, (11 - k * 5) * s, (13 + k * 2) * s, (9 - k * 3) * s, 18 * s, 0); ctx.stroke();
    }
    // un petit jardin nocturne enfermé dans l'abdomen : la signature d'Iris
    const eye = ctx.createRadialGradient(9 * s, -0.3 * s, 0.3 * s, 9 * s, 0, 5.6 * s);
    eye.addColorStop(0, '#11122e'); eye.addColorStop(0.3, '#171c40'); eye.addColorStop(0.50, '#407681'); eye.addColorStop(0.64, '#b6ded5'); eye.addColorStop(0.76, '#cd9bc2'); eye.addColorStop(0.91, '#735a8d'); eye.addColorStop(1, 'rgba(25,18,45,0)');
    ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(9 * s, 0, 5.7 * s, 5.7 * s, 0, 0, TAU2); ctx.fill();
    ctx.translate(9 * s, 0); ctx.rotate(-S.angle * 0.5 + M.time * 0.06);
    for (let k = 0; k < 8; k++) {
      ctx.save(); ctx.rotate(k * TAU2 / 8);
      ctx.strokeStyle = `hsla(${160 + k * 22},65%,82%,${0.65 + pulse * 0.25})`; ctx.lineWidth = Math.max(0.45, 0.18 * s);
      ctx.beginPath(); ctx.moveTo(0.8 * s, 0); ctx.bezierCurveTo(2.7 * s, -1.8 * s, 5.0 * s, -1.5 * s, 4.7 * s, 0); ctx.bezierCurveTo(5.0 * s, 1.5 * s, 2.7 * s, 1.8 * s, 0.8 * s, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#10152b'; ctx.beginPath(); ctx.ellipse(0, 0, 1.15 * s, 1.85 * s, 0, 0, TAU2); ctx.fill();
    ctx.fillStyle = 'rgba(249,228,187,.9)'; ctx.beginPath(); ctx.arc(-0.28 * s, -0.55 * s, 0.46 * s, 0, TAU2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(238,213,191,.58)'; ctx.lineWidth = Math.max(0.6, 0.22 * s); outline(); ctx.stroke();
    ctx.fillStyle = 'rgba(238,239,243,.18)'; ctx.beginPath(); ctx.ellipse(5.4 * s, -3.6 * s, 3 * s, 1.3 * s, -0.4, 0, TAU2); ctx.fill();
    ctx.fillStyle = '#c4c9df'; ctx.beginPath(); ctx.ellipse(18.9 * s, -0.65 * s, 1.1 * s, 0.6 * s, 0, 0, TAU2); ctx.ellipse(18.9 * s, 0.65 * s, 1.1 * s, 0.6 * s, 0, 0, TAU2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(center.x, center.y); ctx.rotate(S.angle);
    const prosoma = ctx.createRadialGradient(4 * scale, -2 * scale, 0.3 * scale, 3 * scale, 0, 7 * scale);
    prosoma.addColorStop(0, '#eee1d0'); prosoma.addColorStop(0.4, '#a5bdc6'); prosoma.addColorStop(0.75, '#60576f'); prosoma.addColorStop(1, '#25213e');
    ctx.fillStyle = prosoma; ctx.beginPath(); ctx.ellipse(3 * scale, 0, 6.5 * scale, 4.8 * scale, 0, 0, TAU2); ctx.fill();
    ctx.strokeStyle = 'rgba(230,218,196,.65)'; ctx.lineWidth = Math.max(0.5, 0.2 * scale);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(-1 * scale, side * 2.8 * scale); ctx.quadraticCurveTo(4 * scale, side * 5 * scale, 8 * scale, side * 1.2 * scale); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7 * scale, side * 1.8 * scale); ctx.quadraticCurveTo(12 * scale, side * 4 * scale, 12.5 * scale, side * 1.7 * scale); ctx.stroke();
    }
    for (const [x, y, r] of [[8, -1, 0.6], [8, 1, 0.6], [7, -2.4, 0.42], [7, 2.4, 0.42]]) {
      ctx.fillStyle = '#12162b'; ctx.beginPath(); ctx.arc(x * scale, y * scale, r * scale, 0, TAU2); ctx.fill();
      ctx.fillStyle = '#d9f5e9'; ctx.beginPath(); ctx.arc((x + 0.15) * scale, (y - 0.18) * scale, r * 0.35 * scale, 0, TAU2); ctx.fill();
    }
    ctx.restore(); ctx.restore();
  }
  let drawSpiderProto = null;
  function habillerIris(on) {
    if (on) {
      if (spider.draw && spider.draw.__iris) return;
      drawSpiderProto = Object.getPrototypeOf(spider).draw;
      const f = function (ctx, time) {
        if (M.blend < 0.01 || M.faulted || masquee()) { drawSpiderProto.call(spider, ctx, time); return; }
        if (M.blend < 0.8) drawSpiderProto.call(spider, ctx, time);
        ctx.save(); ctx.globalAlpha = Math.min(1, M.blend * 1.3);
        try { drawIris(ctx, M.time); } catch (e) { fail(e); } finally { ctx.restore(); }
      };
      f.__iris = true; spider.draw = f;
    } else if (spider.draw && spider.draw.__iris) delete spider.draw;
  }

  // ════════════════ Papillons de verre, fleurs vibratoires, étincelles, lunes ════════════════
  function drawMoth(ctx, m, time) {
    const p = worldToScreen(m.x, m.y, m.z || 0), s = cam.zoom * p.p * (m.scale || 1), flap = 0.28 + Math.abs(Math.sin(m.phase + time * (m.guardian ? 0.42 : 2.0))) * 0.72;
    if (p.x < -220 || p.x > cam.w + 220 || p.y < -200 || p.y > cam.h + 200) return;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(m.angle || 0); ctx.globalAlpha = (m.opacity == null ? 0.8 : m.opacity) * M.veil;
    const wing = (sign) => {
      ctx.save(); ctx.scale(sign, flap);
      const g = ctx.createLinearGradient(0, 0, 38 * s, -18 * s); g.addColorStop(0, 'rgba(225,201,235,.28)'); g.addColorStop(0.6, 'rgba(113,227,216,.2)'); g.addColorStop(1, 'rgba(203,153,218,.1)');
      ctx.fillStyle = g; ctx.strokeStyle = 'rgba(184,224,230,.62)'; ctx.lineWidth = Math.max(0.45, 0.28 * s);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(10 * s, -25 * s, 42 * s, -42 * s, 40 * s, -13 * s); ctx.bezierCurveTo(44 * s, 7 * s, 21 * s, 30 * s, 6 * s, 13 * s); ctx.lineTo(0, 0); ctx.fill(); ctx.stroke();
      for (let k = 1; k < 7; k++) { const u = k / 7; ctx.strokeStyle = `rgba(${k % 2 ? '231,181,224' : '135,226,226'},.42)`; ctx.beginPath(); ctx.moveTo(1 * s, 1 * s); ctx.quadraticCurveTo((13 + u * 12) * s, (-23 + u * 35) * s, (38 - u * 13) * s, (-22 + u * 40) * s); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(249,221,169,.65)'; ctx.beginPath(); ctx.ellipse(24 * s, -10 * s, 5.2 * s, 8 * s, -0.5, 0, TAU2); ctx.stroke();
      ctx.restore();
    };
    wing(-1); wing(1);
    ctx.fillStyle = '#d2c4d9'; ctx.beginPath(); ctx.ellipse(0, 0, 1.1 * s, 7.5 * s, 0, 0, TAU2); ctx.fill();
    ctx.strokeStyle = 'rgba(243,214,224,.6)'; ctx.lineWidth = Math.max(0.45, 0.25 * s);
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -6 * s); ctx.quadraticCurveTo(side * 3 * s, -13 * s, side * 7 * s, -14 * s); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 7 * s); ctx.bezierCurveTo(10 * s, 22 * s, -10 * s, 31 * s, Math.sin(time) * 7 * s, 43 * s); ctx.stroke();
    ctx.restore();
  }
  const seedPoint = (seed) => seed.edge && seed.edge.active ? edgePoint(seed.edge, seed.t) : null;
  function plantSeeds() {
    M.seeds = []; M.woken = 0; M.gifted = false; M.seedQuiet = 1.5;
    const rads = rayons(); if (rads.length < 3) return;
    for (let i = 0; i < 3; i++) {
      const index = (Math.floor(i * rads.length / 3) + Math.floor(M.cycle + rads.length * 0.12)) % rads.length;
      const edges = rads[index].edges.filter(e => e.active), e = edges[Math.min(edges.length - 1, Math.floor(edges.length * (0.62 + i * 0.06)))];
      if (e) M.seeds.push({ edge: e, t: 0.53, charge: 0, open: 0, awake: false, hue: HUES[(i * 2 + M.cycle) % 6], index: i });
    }
  }
  function spawnMoth(x, y, z, scale) {
    if (M.moths.length >= 8) return;
    M.moths.push({ x, y, z: z || 0, phase: Math.random() * TAU2, angle: 0, scale: scale || 0.7, opacity: 0, age: 0, life: 18 + Math.random() * 12, visit: 2 + Math.random() * 3, orbit: Math.random() * TAU2 });
  }
  function blossom(seed) {
    if (seed.awake) return;
    seed.awake = true; seed.charge = 0.04; M.woken++;
    const p = seedPoint(seed); if (!p) return;
    M.irisPulse = Math.min(1, M.irisPulse + 0.4);
    for (let i = 0; i < 12 && M.sparks.length < 80; i++) { const a = Math.random() * TAU2, v = 9 + Math.random() * 18; M.sparks.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12, vz: 5 + Math.random() * 8, age: 0, life: 2 + Math.random() * 2, hue: seed.hue }); }
    if (!M.game) spawnMoth(p.x, p.y, p.z, 0.5 + Math.random() * 0.25);
    if (M.game && M.woken >= 3 && !M.gifted) {
      M.gifted = true;
      for (const s of M.seeds) { const q = seedPoint(s); if (q) spawnMoth(q.x, q.y, q.z, 0.7); }
      toast('Le jardin a reconnu ta musique. Trois songes prennent leur envol.', 4200);
    }
    syncUI();
  }
  function livingSeeds(dt) {
    M.seedQuiet = Math.max(0, M.seedQuiet - dt);
    for (const s of M.seeds) {
      if (!s.edge.active) {
        const st = world.strands.get(s.edge.strandId), cands = st ? st.edges.filter(e => e.active) : [];
        if (cands.length) { const p = edgePoint(s.edge, s.t); cands.sort((a, b) => Math.hypot(a.a.x - p.x, a.a.y - p.y) - Math.hypot(b.a.x - p.x, b.a.y - p.y)); s.edge = cands[0]; s.t = 0.5; s.charge = 0; s.open = 0; if (s.awake) M.woken = Math.max(0, M.woken - 1); s.awake = false; }
        continue;
      }
      if (!s.awake && M.seedQuiet <= 0) {
        let energy = 0;
        try { const v = world.signalTransport.sampleAt(s.edge, s.t); energy = Math.hypot(v.longitudinal || 0, v.lateral || 0, v.transverse || 0); } catch (_) {}
        s.charge = Math.max(0, s.charge - dt * 0.012);
        if (energy > 0.018) s.charge += energy * dt * 6;
        if (s.charge > 0.032) blossom(s);
      }
      s.open = lerp(s.open, s.awake ? 1 : Math.min(0.25, s.charge * 5), 1 - Math.exp(-dt * 1.7));
    }
    for (const p of M.sparks) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= Math.exp(-dt * 0.4); p.vy -= dt * 3; }
    M.sparks = M.sparks.filter(p => p.age < p.life);
  }
  function livingMoths(dt) {
    const h = hubPos();
    for (const m of M.moths) {
      m.age += dt; m.visit -= dt;
      const tx = h.x + Math.cos(m.orbit + M.time * 0.10) * 170 + Math.sin(m.phase + M.time * 0.3) * 45, ty = h.y - 60 + Math.sin(m.orbit + M.time * 0.10) * 95;
      const dx = tx - m.x, dy = ty - m.y;
      m.x += dx * dt * 0.23; m.y += dy * dt * 0.23; m.z = lerp(m.z, 18 + Math.sin(M.time * 0.38 + m.phase) * 22, dt * 0.8);
      m.angle = lerp(m.angle, Math.atan2(dy, dx) + Math.PI / 2, dt * 0.7);
      m.opacity = smoothstep(0, 2, m.age) * (1 - smoothstep(m.life - 4, m.life, m.age)) * 0.85;
      if (m.visit <= 0 && !M.game && M.running) {
        m.visit = 4 + Math.random() * 5;
        let best = null, dist = 45 * 45;
        for (const e of world.edges) { if (!e.active || e.role === 'iris') continue; const q = distToSegSq(m.x, m.y, e.a.x, e.a.y, e.b.x, e.b.y); if (q.d2 < dist) { dist = q.d2; best = { edge: e, t: q.t }; } }
        if (best) { onde(best.edge, best.t, 0.10); M.irisPulse = Math.min(1, M.irisPulse + 0.08); }
      }
    }
    M.moths = M.moths.filter(m => m.age < m.life);
  }
  // Lunes : de petites perles de verre posées sur un fil ; elles pèsent (vraie charge), puis peuvent remonter.
  function poserLune(edge, t, r) {
    if (!edge || M.moons.length > 40) return null;
    const lune = { edge, t, r: r || 3.2, falling: false, x: 0, y: 0, z: 0, vy: 0, lift: false, delay: 0, dead: false, age: 0 };
    const masse = 0.6 * (lune.r / 3) ** 3;
    try { if (typeof RESEAU !== 'undefined' && RESEAU.ajouterCharge) { RESEAU.ajouterCharge(edge.a, masse * (1 - t)); RESEAU.ajouterCharge(edge.b, masse * t); } } catch (_) {}
    lune.masse = masse; M.moons.push(lune); return lune;
  }
  function detacherLune(l) {
    if (l.falling) return;
    const p = edgePoint(l.edge, l.t); l.x = p.x; l.y = p.y; l.z = p.z; l.falling = true; l.vy = -40;
    try { if (typeof RESEAU !== 'undefined' && RESEAU.retirerCharge) { RESEAU.retirerCharge(l.edge.a, l.masse * (1 - l.t)); RESEAU.retirerCharge(l.edge.b, l.masse * l.t); } } catch (_) {}
    try { onde(l.edge, l.t, 0.2); } catch (_) {}
  }
  function lunesVivantes(dt) {
    const h = hubPos();
    for (const l of M.moons) {
      l.age += dt;
      if (!l.falling) { if (!l.edge.active) detacherLune(l); else if (l.lift && l.delay > 0) { l.delay -= dt; if (l.delay <= 0) detacherLune(l); } continue; }
      // elles remontent doucement au lieu de tomber : la pluie oublie de tomber
      l.vy = clamp(l.vy - 18 * dt, -18 - l.r * 3, 24); l.y += l.vy * dt; l.x += Math.sin(M.time * 0.6 + l.r) * dt * 5;
      if (l.y < h.y - 640) l.dead = true;
    }
    M.moons = M.moons.filter(l => !l.dead);
  }
  function drawSeeds(ctx) {
    ctx.save();
    for (const s of M.seeds) {
      const p = seedPoint(s); if (!p) continue;
      const q = worldToScreen(p.x, p.y, p.z + 2), size = cam.zoom * q.p, open = s.open, r = (4 + open * 7) * size;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(M.time * 0.06 + s.index * 1.9);
      if (open > 0.05) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5); g.addColorStop(0, `hsla(${s.hue},80%,71%,${0.18 * open})`); g.addColorStop(1, `hsla(${s.hue},70%,60%,0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2.5, 0, TAU2); ctx.fill(); }
      for (let i = 0; i < 7; i++) {
        ctx.save(); ctx.rotate(i * TAU2 / 7);
        const ext = r * (0.4 + open * 0.6), wid = r * (0.16 + open * 0.20), g = ctx.createLinearGradient(0, 0, ext, 0);
        g.addColorStop(0, `hsla(${s.hue + 35},65%,48%,.65)`); g.addColorStop(0.7, `hsla(${s.hue},70%,78%,.45)`); g.addColorStop(1, `hsla(${s.hue},80%,90%,.8)`);
        ctx.fillStyle = g; ctx.strokeStyle = `hsla(${s.hue},68%,85%,${0.38 + open * 0.45})`; ctx.lineWidth = Math.max(0.5, 0.3 * size);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(ext * 0.25, -wid, ext * 0.9, -wid, ext, 0); ctx.bezierCurveTo(ext * 0.9, wid, ext * 0.25, wid, 0, 0); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = s.awake ? '#f7e6c7' : '#c3a9cf'; ctx.beginPath(); ctx.arc(0, 0, Math.max(1.3, 1.4 * size), 0, TAU2); ctx.fill();
      ctx.restore();
    }
    for (const s of M.sparks) { const p = worldToScreen(s.x, s.y, s.z), a = (1 - s.age / s.life) * 0.7; ctx.fillStyle = `hsla(${s.hue},72%,82%,${a})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(0.5, cam.zoom * 0.7), Math.max(1, cam.zoom * 1.5), s.age * 0.7, 0, TAU2); ctx.fill(); }
    ctx.restore();
  }
  function drawCast(ctx) {
    const r = M.needle; if (!r || r.grown >= 1 || !r.strand.active) return;
    const index = Math.min(r.strand.nodes.length - 2, Math.floor(r.grown * (r.strand.nodes.length - 1))), u = r.grown * (r.strand.nodes.length - 1) - index;
    const a = r.strand.nodes[index], b = r.strand.nodes[index + 1], p = worldToScreen(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u));
    ctx.save(); const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 5 * cam.zoom); g.addColorStop(0, 'rgba(255,231,204,.88)'); g.addColorStop(0.2, 'rgba(215,186,244,.4)'); g.addColorStop(1, 'rgba(172,130,224,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * cam.zoom, 0, TAU2); ctx.fill(); ctx.restore();
  }
  function drawMoons(ctx) {
    ctx.save();
    for (const l of M.moons) {
      const wp = l.falling ? l : edgePoint(l.edge, l.t), p = worldToScreen(wp.x, wp.y, wp.z || 0), r = l.r * cam.zoom * p.p;
      if (r < 1 || p.x < -30 || p.x > cam.w + 30 || p.y < -40 || p.y > cam.h + 40) continue;
      const hue = 175 + Math.sin(l.r * 3 + M.time * 0.04) * 55;
      // perle de verre : cœur sombre, bord de lune, point brillant
      const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.08, p.x, p.y, r);
      g.addColorStop(0, 'rgba(250,246,255,.9)'); g.addColorStop(0.3, `hsla(${hue},45%,62%,.35)`); g.addColorStop(0.8, 'rgba(30,24,60,.45)'); g.addColorStop(1, `hsla(${hue},70%,85%,.7)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU2); ctx.fill();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = `hsla(${hue},65%,83%,.5)`; ctx.lineWidth = Math.max(0.5, r * 0.055);
      ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.3, r * 1.03, r * 1.09, -0.2, Math.PI * 0.15, Math.PI * 1.25); ctx.stroke();
      if (l.falling) {
        const L = clamp(Math.abs(l.vy) * 0.05, 3, 22) * cam.zoom, gg = ctx.createLinearGradient(p.x, p.y, p.x, p.y + L);
        gg.addColorStop(0, 'rgba(192,196,241,.36)'); gg.addColorStop(1, 'rgba(184,152,225,0)');
        ctx.strokeStyle = gg; ctx.lineWidth = 0.65; ctx.beginPath(); ctx.moveTo(p.x, p.y + r); ctx.quadraticCurveTo(p.x + Math.sin(M.time + l.r) * 3, p.y + L * 0.5, p.x, p.y + L); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  // ════════════════ Le spectacle : six tableaux, cinq minutes ════════════════
  function pulseDream(power) {
    const act = M.recipes.filter(r => r.pattern === M.pattern && r.strand.active && r.grown > 0.85);
    let at = null;
    if (act.length) { const r = act[Math.floor(Math.random() * act.length)], es = r.strand.edges.filter(e => e.active); if (es.length) at = { edge: es[Math.floor(Math.random() * es.length)], t: 0.45 }; }
    if (!at) at = pointToile(false);
    if (at) { onde(at.edge, at.t, power); M.irisPulse = Math.min(1, M.irisPulse + power * 0.8); }
    return at;
  }
  function souffle(force) { // rafale douce : impulsions sur les nœuds libres
    for (const n of world.nodes) if (n.active && n.invMass > 0 && Math.random() < 0.3) { try { world.impulse(n, force * (0.5 + Math.random()), force * 0.2 * (Math.random() - 0.5), force * 0.6 * (Math.random() - 0.5)); } catch (_) {} }
  }
  function changeChapter(index, manual) {
    M.chapter = clamp(index, 0, 5); M.nextEvent = 1.5;
    if (manual) { M.elapsed = CHAPTERS[M.chapter].at; M.running = true; M.game = false; M.autocamera = !reduit; }
    const c = CHAPTERS[M.chapter];
    if (c.arch !== M.arch) tisserArchitecture(c.arch, true);
    if (M.pattern !== c.motif || !M.built.has(c.motif)) changePattern(c.motif);
    if (index === 0) { M.focus = null; M.guardian = 0; plantSeeds(); }
    if (index === 1) { plantSeeds(); souffle(9); }
    if (index === 2) for (let i = 0; i < 3; i++) { const a = pointToile(false); if (a) { const p = edgePoint(a.edge, a.t); spawnMoth(p.x, p.y, p.z, 0.55 + i * 0.1); } }
    if (index === 3) { const at = pointToile(false); if (at) { const l = poserLune(at.edge, 0.63, 5.3); M.focus = l ? { lune: l } : null; onde(at.edge, at.t, 0.24); } }
    if (index === 4) { M.focus = null; for (const l of M.moons.filter(x => !x.falling).slice(0, 7)) detacherLune(l); }
    if (index === 5) { M.focus = null; for (const s of M.seeds) if (!s.awake) blossom(s); }
    legende(c.name + ' — ' + c.line, 9000);
    syncUI();
  }
  function spectacle(dt) {
    if (M.game) { livingSeeds(dt); livingMoths(dt); return; }
    if (M.running) {
      M.elapsed += dt;
      if (M.elapsed > 300) {
        if (M.repeat) { M.elapsed = 0; M.cycle++; M.chapter = -1; M.guardian = 0; }
        else { M.elapsed = 300; M.running = false; syncUI(); }
      }
      let chapter = 5; while (chapter > 0 && M.elapsed < CHAPTERS[chapter].at) chapter--;
      if (chapter !== M.chapter) changeChapter(chapter);
      M.nextEvent -= dt;
      if (M.nextEvent <= 0) {
        const c = M.chapter;
        if (c === 0) { pulseDream(0.10); M.nextEvent = 3 + Math.random() * 3; }
        if (c === 1) { const s = M.seeds.find(x => !x.awake); if (s && s.edge.active) onde(s.edge, s.t, 0.22); else pulseDream(0.18); M.nextEvent = 2.6 + Math.random() * 2; }
        if (c === 2) { const at = pulseDream(0.17); if (at && M.moths.length < 6) { const p = edgePoint(at.edge, at.t); spawnMoth(p.x, p.y, p.z, 0.5 + Math.random() * 0.3); } M.nextEvent = 1.7 + Math.random() * 2.5; }
        if (c === 3) { if (M.focus && M.focus.lune && !M.focus.lune.falling) onde(M.focus.lune.edge, M.focus.lune.t, 0.12); else pulseDream(0.12); M.nextEvent = 5 + Math.random() * 4; }
        if (c === 4) { const at = pointToile(false); if (at) { const l = poserLune(at.edge, at.t, 2.2 + Math.random() * 2); if (l) { onde(at.edge, at.t, 0.18); l.lift = true; l.delay = 3 + Math.random() * 5; } } M.nextEvent = 0.9 + Math.random() * 1.5; }
        if (c === 5) { pulseDream(0.08); M.nextEvent = 5 + Math.random() * 6; }
      }
    }
    const gt = M.chapter === 5 ? Math.sin(clamp((M.elapsed - 245) / 55, 0, 1) * Math.PI) : 0;
    M.guardian = lerp(M.guardian, gt, 1 - Math.exp(-dt * 0.6));
    livingSeeds(dt); livingMoths(dt);
  }

  // ════════════════ Crochets du moteur ════════════════
  function fail(err) {
    console.error('[Iris]', err); M.faulted = true; M.running = false; M.blend = 0; M.veil = 0;
    toast('Le rêve s’est mis en repos. Les autres scènes restent disponibles.', 5000);
  }
  function brancher() {
    if (M.branche || typeof MOTEUR === 'undefined') return;
    M.branche = true;
    const C = MOTEUR.crochets;
    C.avantPas.push((dt) => {
      if (M.faulted || (!M.actif && M.veil < 0.002 && M.blend < 0.002)) return;
      try {
        M.time += dt; M.blend = lerp(M.blend, M.actif ? 1 : 0, 1 - Math.exp(-dt * 1.8)); M.veil = lerp(M.veil, M.actif ? 1 : 0, 1 - Math.exp(-dt * 0.9));
        M.irisPulse *= Math.exp(-dt * 2.3); M.fieldClock += dt;
        const avecPrisme = reglerPrisme();
        cam.magic = avecPrisme ? M.blend * 0.25 : M.blend * (M.soft ? 0.75 : 1);
        if (M.actif) { AR.reglages.nuit = 0; AR.reglages.rosee = 0.04; silkField(dt); champReve(); }
        if (M.actif && M.echelle) spider.scale = M.echelle * (1 + M.blend * 0.25); // Iris, un peu plus grande que l'épeire
      } catch (e) { fail(e); }
    });
    C.apresPas.push((dt) => {
      if (M.faulted || !M.actif) return;
      try {
        spectacle(dt); lunesVivantes(dt);
        // Iris lance sa soie : la patte arrière tire le fil des dentelles en cours
        if (builder.done && M.needle && M.needle.grown < 1) {
          if (builder.cue) { builder.cue.abdomenYaw = Math.sin(M.time * 1.8) * 0.18; builder.cue.abdomenDip = 0.17 + Math.sin(M.time * 1.3) * 0.10; }
        }
      } catch (e) { fail(e); }
    });
    C.image.push((dt) => {
      if (M.faulted || !M.actif) return;
      // travelling doux quand personne ne touche (désactivé en lumières douces)
      if (M.autocamera && !M.soft && M.time - M.lastTouch > 10 && !(world.grabs && world.grabs.size)) {
        const h = hubPos(); let x = h.x, y = h.y + 10, z = (cam.fitZoom || 1) * 1.17;
        if (M.chapter === 3 && M.focus && M.focus.lune && !M.focus.lune.falling) { const p = edgePoint(M.focus.lune.edge, M.focus.lune.t); x = lerp(h.x, p.x, 0.56); y = lerp(h.y, p.y, 0.56); z = (cam.fitZoom || 1) * 1.65; }
        const k = Math.min(1, dt * 0.18);
        cam.tx = lerp(cam.tx, x, k); cam.ty = lerp(cam.ty, y, k); cam.tzoom = lerp(cam.tzoom, z, k);
        cam.tgazeX = Math.sin(M.time * 0.075) * 0.28; cam.tgazeY = Math.cos(M.time * 0.063) * 0.16;
      }
      M.uiIn -= dt; if (M.uiIn <= 0) { M.uiIn = 0.25; syncUI(); }
    });
    C.fond.push((ctx) => { if (M.faulted || M.veil < 0.005) return; try { dessinerImageSonge(ctx); drawGarden(ctx); drawJardinLumineux(ctx); } catch (e) { fail(e); } });
    C.objets.push((ctx) => { if (M.faulted || M.veil < 0.01) return; try { drawPerles(ctx); } catch (e) { fail(e); } });
    C.dessus.push((ctx) => {
      if (M.faulted || (M.veil < 0.01 && !M.actif)) return;
      try { if (M.actif) drawCast(ctx); drawScintillements(ctx); drawMoons(ctx); drawSeeds(ctx); for (const m of M.moths) drawMoth(ctx, m, M.time); drawLucioles(ctx); } catch (e) { fail(e); }
    });
    C.pincement.push((edge, t, force) => { if (M.actif) M.irisPulse = Math.min(1, M.irisPulse + Math.min(0.16, (force || 0.2) * 0.25)); });
    C.pointeur.push((e, type, pt) => {
      if (!M.actif) return false;
      if (type === 'down' || type === 'move') M.lastTouch = M.time;
      if (M.outil === 'lunes' && type === 'down' && pt) {
        const w = screenToWorld(pt.x, pt.y);
        let best = null, d2 = (28 / Math.max(0.3, cam.zoom)) ** 2;
        for (const ed of world.edges) { if (!ed.active || ed.role === 'iris') continue; const q = distToSegSq(w.x, w.y, ed.a.x, ed.a.y, ed.b.x, ed.b.y); if (q.d2 < d2) { d2 = q.d2; best = { edge: ed, t: q.t }; } }
        if (best) { poserLune(best.edge, best.t, 3.8); onde(best.edge, best.t, 0.2); return true; }
      }
      return false;
    });
    world.onClear.push(() => resetWeaving());
  }

  // ════════════════ Commandes (dans le tiroir que l'interface nous prête) ════════════════
  let UI = null;
  function bouton(txt, titre, fn, cls) { const b = document.createElement('button'); b.textContent = txt; if (titre) { b.title = titre; b.setAttribute('aria-label', titre); } if (cls) b.className = cls; b.onclick = fn; return b; }
  function rang(...els) { const r = document.createElement('div'); r.className = 'rang'; r.append(...els); return r; }
  function construireUI(t) {
    if (!t) { UI = null; return; }
    t.innerHTML = '';
    const lecture = bouton('', 'Suspendre ou laisser rêver', () => { M.game = false; M.running = !M.running; if (M.elapsed >= 300) { M.elapsed = 0; M.chapter = -1; M.running = true; M.cycle++; } syncUI(); });
    const fleurs = bouton('Éveiller les fleurs', 'Fais parvenir une vibration aux trois fleurs endormies', () => {
      if (M.game && M.woken >= 3) { plantSeeds(); syncUI(); return; }
      M.game = !M.game; if (M.game) { M.running = false; M.autocamera = false; plantSeeds(); legende('Pince ou gratte les fils : fais parvenir une vibration aux trois fleurs endormies.', 7000); } else M.running = true; syncUI();
    });
    const motif = bouton('Métamorphoser', 'Changer la dentelle d’Iris', () => { changePattern(M.pattern + 1); M.lastTouch = M.time; toast(MOTIFS[M.pattern]); });
    const archi = bouton('Architecture', 'Tisser l’architecture suivante', () => { const i = ARCHS.findIndex(a => a.key === M.arch); tisserArchitecture(ARCHS[(i + 1) % ARCHS.length].key, true); syncUI(); });
    const lunes = bouton('Semer des lunes', 'Toucher un fil y pose une petite lune qui pèse', () => { M.outil = M.outil === 'lunes' ? 'chanter' : 'lunes'; if (M.outil === 'lunes') toast('Pose une petite lune sur un fil. Son poids changera le rêve.'); syncUI(); });
    const douces = bouton('Lumières douces', 'Atténuer le décor, sans travelling', () => { M.soft = !M.soft; M.autocamera = !M.soft; syncUI(); });
    const chap = document.createElement('div'); chap.className = 'rang ar-songe-chapitres';
    const boutonsChap = CHAPTERS.map((c, i) => { const b = bouton(ROMAINS[i], 'Tableau ' + (i + 1) + ' : ' + c.name, () => changeChapter(i, true)); b.classList.add('petit'); return b; });
    const horloge = document.createElement('small'); horloge.className = 'ar-songe-horloge';
    chap.append(...boutonsChap, horloge);
    t.append(rang(lecture, fleurs, motif, archi), rang(lunes, douces), chap);
    UI = { lecture, fleurs, motif, archi, lunes, douces, boutonsChap, horloge };
    syncUI();
  }
  function syncUI() {
    if (!UI) return;
    const set = (el, txt) => { if (el.textContent !== txt) el.textContent = txt; };
    set(UI.lecture, M.running ? 'Suspendre le rêve' : 'Laisser rêver · 5 min');
    UI.fleurs.classList.toggle('on', M.game); set(UI.fleurs, M.game ? (M.woken >= 3 ? 'Faire refleurir' : 'Fleurs · ' + M.woken + '/3') : 'Éveiller les fleurs');
    const a = ARCHS.find(x => x.key === M.arch); set(UI.archi, '✦ ' + (a ? a.name : 'Architecture'));
    UI.lunes.classList.toggle('on', M.outil === 'lunes'); UI.douces.classList.toggle('on', M.soft);
    UI.boutonsChap.forEach((b, i) => b.classList.toggle('on', i === M.chapter));
    const t = Math.min(300, Math.floor(M.elapsed)); set(UI.horloge, Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + ' / 5:00');
  }

  // ════════════════ Entrer, sortir ════════════════
  function entrer(tiroir, opts) {
    opts = opts || {};
    if (typeof MOTEUR === 'undefined' || !MOTEUR.demarre) { if (tiroir) tiroir.innerHTML = '<small>Le songe d’Iris a besoin du moteur.</small>'; return false; }
    brancher(); brancherFond();
    M.voyage = !!opts.voyage; M.mode = true;
    if (!M.actif) {
      M.avant = { nuit: AR.reglages.nuit, rosee: AR.reglages.rosee, auto: MOTEUR.interaction, fond: MOTEUR.fondImage };
      AR.reglages.rosee = 0.04; if (typeof AR.doux === 'object') AR.doux.rosee = 0.04; // la rosée réaliste cède la place aux perles colorées d'Iris
      MOTEUR.fond(null); // le fond du rêve est le nuanceur (et l'image du jardin s'il y en a une), pas la photo de la scène précédente
      M.actif = true; M.faulted = false; M.running = true; M.elapsed = 0; M.chapter = -1; M.cycle = 0; M.game = false; M.outil = 'chanter'; M.lastTouch = M.time;
      habillerIris(true);
      resetWeaving();
      tisserArchitecture(CHAPTERS[0].arch, false);
      changePattern(CHAPTERS[0].motif); for (let i = 0; i < 6 && M.plans.length; i++) weave(M.plans.shift(), M.pattern, true);
      changeChapter(0);
      const h = hubPos(); cam.tx = h.x; cam.ty = h.y + 15; cam.tzoom = (cam.fitZoom || 1) * 1.12; MOTEUR.interaction = true;
      spawnMoth(h.x + 110, h.y - 65, -10, 0.66); spawnMoth(h.x - 90, h.y + 15, -20, 0.5);
      if (opts.instantane) { M.veil = 1; M.blend = 1; cam.x = cam.tx; cam.y = cam.ty; cam.zoom = cam.tzoom; }
    }
    construireUI(tiroir);
    return true;
  }
  function quitterMode() { M.mode = false; UI = null; }
  function quitter() {
    if (!M.actif) return;
    M.actif = false; M.mode = false; UI = null; M.game = false;
    habillerIris(false);
    if (M.echelle) { spider.scale = M.echelle; M.echelle = null; }
    for (const l of M.moons) if (!l.falling) detacherLune(l);
    M.moons = []; M.moths = []; M.seeds = []; M.sparks = [];
    for (const r of M.recipes) { montrerMotif(r, false); if (r.ancres) for (const q of r.ancres) q.active = false; }
    if (M.avant) { AR.reglages.nuit = M.avant.nuit; AR.reglages.rosee = M.avant.rosee; if (M.avant.fond && !MOTEUR.fondImage) MOTEUR.fond(M.avant.fond); }
    if (typeof ORBE !== 'undefined' && ORBE.choisir) ORBE.choisir('epeire');
    cam.magic = 0; M.veil = 0; M.blend = 0;
  }
  // si l'interface ouvre une autre scène sans passer par quitter()
  document.addEventListener('arachno:scene', (ev) => { const id = ev && ev.detail && ev.detail.id; if (M.actif && id && id !== 'songe') quitter(); });

  return {
    entrer, quitterMode, quitter, actif: () => M.actif,
    chapitres: CHAPTERS.map((c, i) => ({ id: i, nom: c.name, ligne: c.line, debut: c.at, architecture: c.arch })),
    architectures: ARCHS.map(a => ({ id: a.key, nom: a.name, desc: a.desc })),
    chapitre: (i) => changeChapter(i, true), architecture: (k) => tisserArchitecture(k, true),
    voyage(on) { M.running = on !== false; if (M.running && M.elapsed >= 300) M.elapsed = 0; syncUI(); },
    diagnostic: () => ({ prisme: !!(prisme && silkGL && silkGL.prog === prisme.prog), reve: !!dreamProgram, dentelles: M.recipes.length, voile: M.veil }),
    etat: () => ({ actif: M.actif, chapitre: M.chapter, temps: M.elapsed, architecture: M.arch, motif: M.pattern, lecture: M.running, jeu: M.game, fleurs: M.woken }),
    avancer(sec) { // pour les captures : avance le spectacle sans attendre (le moteur continue normalement)
      const p = 1 / 60; for (let t = 0; t < sec; t += p) { M.time += p; M.fieldClock += p; spectacle(p); lunesVivantes(p); }
    },
    M,
  };
})();
