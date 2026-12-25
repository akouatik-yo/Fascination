/* Paillasse & Compagnie · pc-fou-matieres.js : la peinture du repaire. On garde la géométrie et le contour de l'encre de Fracas (FC.encrer),
 * on remplace son remplissage : pierre gris-jaune fissurée et moussue, bois brûlé, taché et veiné, cuivre patiné et brossé, fonte usée ;
 * deux ou trois tons, hachures dans les ombres, grain de trame, très peu de brillance. Les textures sont peintes ici (grain repris de mur-repaire.webp). */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};

F.matieres = async function (k, mur, souffle) {
  const { T, FC } = k, N = 512;
  const toile = (peindre, graine) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), a = PC.hasard(graine); peindre(g, a); return { c, g }; };
  /* un dessin qui se raccorde : on le répète sur les neuf voisins */
  const raccord = (g, fn) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { g.save(); g.translate(i * N, j * N); fn(); g.restore(); } };
  const tache = (g, a, x, y, r, coul) => { const q = []; for (let i = 0; i < 16; i++) q.push(r * (.55 + a() * .65)); raccord(g, () => { g.fillStyle = coul; g.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16 * 6.283, d = q[i % 16]; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * d, y + Math.sin(t) * d * .75); } g.fill(); }); };
  const fissure = (g, a, x, y, n, pas, lg, coul) => { const p = [[x, y]]; let an = a() * 6.3; for (let i = 0; i < n; i++) { an += (a() - .5) * 1.3; x += Math.cos(an) * pas * (.4 + a()); y += Math.sin(an) * pas * (.4 + a()); p.push([x, y]); }
    raccord(g, () => { g.strokeStyle = coul; g.lineCap = 'round'; for (let i = 1; i < p.length; i++) { g.lineWidth = lg * (1 - i / p.length) + .6; g.beginPath(); g.moveTo(...p[i - 1]); g.lineTo(...p[i]); g.stroke(); } }); };
  const gris = (v) => `rgb(${v},${v},${v})`;

  /* pierre : r = ton (128 neutre), g = encre (fissures, éclats), b = mousse */
  const pierre = toile((g, a) => {
    g.fillStyle = gris(128); g.fillRect(0, 0, N, N);
    if (mur) { g.globalAlpha = .75; g.filter = 'grayscale(1) contrast(1.5) brightness(2.1)'; for (const [x, y, ox, oy] of [[640, 620, 0, 0], [130, 640, 256, 0], [860, 560, 0, 256], [420, 660, 256, 256]]) g.drawImage(mur, x, y, 160, 160, ox, oy, 256, 256); g.filter = 'none'; g.globalAlpha = 1; }
    for (let i = 0; i < 260; i++) tache(g, a, a() * N, a() * N, 4 + a() * 30, a() > .5 ? 'rgba(200,200,200,.10)' : 'rgba(50,50,50,.11)');
    for (let i = 0; i < 2600; i++) { g.fillStyle = a() > .5 ? 'rgba(220,220,220,.35)' : 'rgba(30,30,30,.35)'; g.fillRect(a() * N, a() * N, 1 + a() * 2, 1 + a() * 2); }
  }, 11);
  const pEncre = toile((g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) fissure(g, a, a() * N, a() * N, 5 + (a() * 9 | 0), 10, 3.4, 'rgb(255,0,0)');
    for (let i = 0; i < 260; i++) tache(g, a, a() * N, a() * N, 1 + a() * 3.5, 'rgb(200,0,0)');
    for (let i = 0; i < 90; i++) { const x = a() * N, y = a() * N, n = 3 + (a() * 4 | 0); raccord(g, () => { g.strokeStyle = 'rgb(150,0,0)'; g.lineWidth = 1.6; for (let j = 0; j < n; j++) { g.beginPath(); g.moveTo(x + j * 5, y); g.lineTo(x + j * 5 - 7, y + 12); g.stroke(); } }); }
  }, 23);
  const pMousse = toile((g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < 20; i++) { const x = a() * N, y = a() * N; for (let j = 0; j < 42; j++) tache(g, a, x + (a() - .5) * 90, y + (a() - .5) * 44, 2 + a() * 7, 'rgba(255,255,255,.7)'); } }, 31);
  const fondre = (canaux) => { const d = canaux.map((t) => t.g.getImageData(0, 0, N, N).data), out = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { for (let c = 0; c < canaux.length; c++) out[i * 4 + c] = d[c][i * 4]; if (canaux.length < 4) out[i * 4 + 3] = 255; } const t = new T.DataTexture(out, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  await souffle(); const tPierre = fondre([pierre, pEncre, pMousse]); await souffle();

  /* bois : r = ton, g = veines et entailles à l'encre, b = brûlures et taches */
  const bTon = toile((g, a) => { g.fillStyle = gris(128); g.fillRect(0, 0, N, N); for (let i = 0; i < 260; i++) { const y = a() * N, v = 70 + a() * 130 | 0; raccord(g, () => { g.strokeStyle = `rgba(${v},${v},${v},.4)`; g.lineWidth = 1 + a() * 7; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(N * .3, y + 9, N * .7, y - 9, N, y); g.stroke(); }); } }, 41);
  const bVeine = toile((g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < 46; i++) { const y = a() * N, x = a() * N, l = 80 + a() * 300, b = a() * 16 - 8; raccord(g, () => { g.strokeStyle = gris(120 + a() * 135 | 0); g.lineWidth = 1 + a() * 2.2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y + b, x + l * .7, y - b, x + l, y); g.stroke(); }); }
    for (let i = 0; i < 9; i++) { const x = a() * N, y = a() * N; raccord(g, () => { g.strokeStyle = gris(230); g.lineWidth = 2; for (let r = 3; r < 20; r += 5) { g.beginPath(); g.ellipse(x, y, r * 2.2, r * .7, 0, a(), 6 - a()); g.stroke(); } }); }
    for (let i = 0; i < 30; i++) fissure(g, a, a() * N, a() * N, 3, 9, 2.4, gris(255)); }, 43);
  const bBrule = toile((g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < 15; i++) { const x = a() * N, y = a() * N, r = 12 + a() * 42; for (let j = 3; j > 0; j--) tache(g, a, x, y, r * j / 2.4, 'rgba(255,255,255,.34)'); for (let j = 0; j < 8; j++) tache(g, a, x + (a() - .5) * r * 3.4, y + (a() - .5) * r * 2, 2 + a() * 5, 'rgba(255,255,255,.6)'); } }, 47);
  await souffle(); const tBois = fondre([bTon, bVeine, bBrule]); await souffle();

  /* métal : r = coups de brosse, g = patine, b = vert-de-gris */
  const mBrosse = toile((g, a) => { g.fillStyle = gris(128); g.fillRect(0, 0, N, N); for (let i = 0; i < 2400; i++) { const x = a() * N, y = a() * N, l = 10 + a() * 60; raccord(g, () => { g.strokeStyle = a() > .5 ? 'rgba(245,245,245,.24)' : 'rgba(15,15,15,.3)'; g.lineWidth = 1 + a() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + l); g.stroke(); }); } }, 53);
  const mPatine = toile((g, a) => { g.fillStyle = gris(110); g.fillRect(0, 0, N, N); for (let i = 0; i < 300; i++) tache(g, a, a() * N, a() * N, 8 + a() * 38, a() > .5 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.2)'); }, 59);
  const mVert = toile((g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < 46; i++) { const x = a() * N, y = a() * N; for (let j = 0; j < 14; j++) tache(g, a, x + (a() - .5) * 40, y + (a() - .2) * 70, 2 + a() * 9, 'rgba(255,255,255,.55)'); } }, 61);
  const tMetal = fondre([mBrosse, mPatine, mVert]);

  const uni = () => FC.uniformes({ tP: { value: tPierre }, tB: { value: tBois }, tM: { value: tMetal } });
  const vs = `attribute vec4 aC, aM; attribute vec2 aH; varying vec4 vC, vM; varying vec2 vH; varying vec3 vP, vN, vQ;
void main(){ vC = aC; vM = aM; vH = aH; vQ = position; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const fs = `varying vec4 vC, vM; varying vec2 vH; varying vec3 vP, vN, vQ; uniform sampler2D tP, tB, tM;
${FC.GLSL.commun}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(uCam - vP), base = vC.rgb; float m = floor(vM.x + .5), encre = 0., spec = 0., durete = 0.;
  vec3 an = abs(N); vec2 q = an.z > max(an.x, an.y) ? vP.xy : an.y > an.x ? vP.xz : vP.zy;
  if (m == 4.) { vec3 t = texture2D(tP, q * 1.15).rgb; float grand = texture2D(tP, q * .23 + .37).r;
    base *= .42 + t.r * 1.15; base *= .80 + grand * .42; base = mix(base, base * vec3(1.14, 1.04, .80), smoothstep(.50, .66, grand));
    float mo = texture2D(tP, q * .8 + .21).b * smoothstep(.40, .62, texture2D(tP, q * .31).r + max(0., N.y) * .35 + max(0., .9 - vP.y) * .25);
    base = mix(base, mix(vec3(.23, .29, .12), vec3(.45, .50, .20), t.r), mo * .85); encre = t.g * .88 * (1. - mo); }
  else if (m == 1.) { vec2 h = vH * vec2(.9, 1.9); vec3 t = texture2D(tB, h).rgb; float br = texture2D(tB, q * .62 + .3).b;
    base *= .45 + t.r * 1.1; base = mix(base, vec3(.09, .055, .045), clamp(br * 1.15, 0., .88)); base = mix(base, base * vec3(.72, .8, .9), smoothstep(.55, .75, texture2D(tP, q * .7).r) * .5); encre = t.g * .72; }
  else if (m == 3.) { vec2 h = an.y > .9 ? q * 1.6 : vec2((vP.x + vP.z) * 1.7, vP.y * 1.1); vec3 t = texture2D(tM, h).rgb; float pat = texture2D(tM, q * .9 + .13).g, vert = texture2D(tM, q * 1.5 + .4).b;
    bool cuivre = base.r > base.g * 1.22, laiton = !cuivre && base.r > base.b * 1.5;
    if (cuivre) { base = mix(vec3(.43, .27, .175), vec3(.555, .355, .23), smoothstep(.30, .70, pat)); base = mix(base, vec3(.60, .43, .34), smoothstep(.62, .82, pat) * .35); base = mix(base, vec3(.32, .39, .30), smoothstep(.62, .88, vert + max(0., -N.y) * .22) * .5); }
    else if (laiton) { base = mix(vec3(.45, .34, .14), vec3(.70, .55, .22), smoothstep(.32, .6, pat)); base = mix(base, vec3(.36, .45, .30), smoothstep(.35, .75, vert) * .6); }
    else { base = base * (.52 + pat * .34); base = mix(base, vec3(.33, .20, .12), smoothstep(.3, .7, vert) * .55); }
    base *= cuivre ? .84 + t.r * .34 : .70 + t.r * .62; encre = smoothstep(.33, .22, t.r) * (cuivre ? .16 : .35); spec = .75; durete = 22.; }
  else { base *= .86 + .28 * texture2D(tP, q * 2.1).r; if (vM.y > .5) { spec = .22; durete = 40.; } }
  /* la lumière, en trois tons */
  vec2 H = hachures(vH); float h = H.x, nl = dot(N, uSol) + (h - .5) * .16;
  float jour = smoothstep(-.03, .06, nl), plein = smoothstep(.62, .70, nl);
  vec3 amb = mix(uSolA, uCiel, N.y * .5 + .5), lu = lueurs(vP, N, h), lum = amb + uSolC * (jour * .50 + plein * .20) + lu * (m == 4. ? .72 : 1.);
  vec3 col = base * lum;
  if (spec > 0.) { vec3 Hh = normalize(uSol + V); float s = smoothstep(.55, .62, pow(max(dot(N, Hh), 0.), durete) + (h - .5) * .45); col = mix(col, base * 1.5 + vec3(.16, .14, .10), s * spec);
    float bord = smoothstep(.12, .0, abs(dot(N, normalize(vec3(.75, .1, .65))) - .30)); col += base * bord * spec * .28; }
  /* les hachures dans les ombres, l'assombrissement des bords, le grain de trame */
  float clair = dot(lum, vec3(.36, .42, .22)), nuit = clamp(1. - clair * .95 - nl * .16, 0., 1.);
  float ha = max(trait(h, nuit * 1.15 - .24, .09) * .80, trait(H.y, nuit * 1.15 - .50, .10) * .75);
  encre = max(encre, ha * (1. - vC.a));
  float nv = clamp(1. - abs(dot(N, V)), 0., 1.); if (m != 4.) col *= 1. - .48 * smoothstep(.50, .90, nv + (h - .5) * .35);
  col = mix(col, uEncre + base * .08, clamp(encre, 0., .93));
  vec2 g = gl_FragCoord.xy / max(uPx, .5); float tr = texture2D(uTrame, g / 190.).b; col *= 1. - .24 * (1. - smoothstep(.30, .48, tr)) * smoothstep(.15, .85, nuit + .2);
  col *= .93 + .14 * texture2D(uBruit, g / 310.).r;
  col = mix(col, vC.rgb * 1.08, vC.a);
  /* la hiérarchie : les niches des côtés un ton plus sombres, l'œil va au chaudron, à la bobine et à l'alambic */
  float travers = abs(vP.x) / max(.5, ${(F.geometrie.CZ).toFixed(3)} - vP.z);
  float cote = smoothstep(${(285 / F.geometrie.PF).toFixed(5)}, ${(350 / F.geometrie.PF).toFixed(5)}, travers) * (1. - smoothstep(-.52, -.40, vP.z)) * (1. - vC.a);
  col *= mix(vec3(1.), vec3(.70, .68, .76), cote);
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;
  const faire = (side) => { const x = new T.ShaderMaterial({ uniforms: uni(), vertexShader: vs, fragmentShader: fs, side }); x.toneMapped = false; return x; };
  const devant = faire(T.FrontSide), deux = faire(T.DoubleSide);
  /* le contour de Fracas écrit un alpha presque nul (il y range ses traits intérieurs, abandonnés ici) : la page se verrait au travers. Il écrit 1. */
  const pleins = new Map(), plein = (m) => { if (!m || !m.fragmentShader || !/vec4\([^;]*, 0\.0?2\);/.test(m.fragmentShader)) return m; let n = pleins.get(m); if (!n) { n = new T.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader.replace(/(vec4\([^;]*), 0\.0?2\);/, '$1, 1.0);'), side: m.side }); n.userData = m.userData; n.toneMapped = false; pleins.set(m, n); pleins.set(n, n); } return n; };
  return { peindre: (groupe) => groupe.traverse((o) => { if (!o.isMesh) return; if (o.userData.fondu && !o.userData.trait) o.material = o.material.side === T.DoubleSide ? deux : devant; else o.material = plein(o.material); }), textures: [tPierre, tBois, tMetal] };
};
})(typeof window !== 'undefined' ? window : globalThis);
