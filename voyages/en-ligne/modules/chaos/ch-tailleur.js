/* Le Tisserand du chaos · le bassin du tailleur : réaction-diffusion de Gray-Scott.
     ∂u/∂t = Du ∇²u − u v² + f (1 − u)        ∂v/∂t = Dv ∇²v + u v² − (f + k) v
   Schéma : Euler explicite, pas 1, maille 1, tore. Laplacien à neuf points (voisins 0,2 ; diagonales 0,05 ; centre −1),
   la convention répandue par Karl Sims. Stabilité : la plus grande valeur propre de −∇² est 1,6, donc Du·1,6 < 2.
   Aucune valeur n'est écrêtée. Flottants 32 bits. Gray et Scott (1984) ; Pearson (1993) pour la carte des régimes.
   CH.grayscott (le moteur seul) et le banc CH.bancs.tailleur. */
(function (CH) {
  'use strict';
  const N = CH.noyau;

  const FS_PAS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uS, uC; uniform vec4 uLoi; // f, k, Du, Dv
uniform int uCarte; uniform ivec2 uTuile; uniform vec2 uDecal;
out vec4 o;
void main(){
  ivec2 n = textureSize(uS, 0), p = ivec2(gl_FragCoord.xy);
  /* bords : le tore entier, ou un tore par tuile (la carte des régimes) */
  ivec2 b = (p / uTuile) * uTuile, q = p - b;
  int x0 = b.x + (q.x == 0 ? uTuile.x-1 : q.x-1), x1 = b.x + (q.x == uTuile.x-1 ? 0 : q.x+1), y0 = b.y + (q.y == 0 ? uTuile.y-1 : q.y-1), y1 = b.y + (q.y == uTuile.y-1 ? 0 : q.y+1);
  vec2 fk = (uCarte == 1 ? texelFetch(uC, p, 0).rg : uLoi.xy) + uDecal;
  vec2 c = texelFetch(uS, p, 0).rg;
  vec2 lap = .2 * (texelFetch(uS, ivec2(x0,p.y),0).rg + texelFetch(uS, ivec2(x1,p.y),0).rg + texelFetch(uS, ivec2(p.x,y0),0).rg + texelFetch(uS, ivec2(p.x,y1),0).rg)
           + .05 * (texelFetch(uS, ivec2(x0,y0),0).rg + texelFetch(uS, ivec2(x1,y0),0).rg + texelFetch(uS, ivec2(x0,y1),0).rg + texelFetch(uS, ivec2(x1,y1),0).rg) - c;
  float uvv = c.r * c.g * c.g;
  o = vec4(c.r + (uLoi.z * lap.r - uvv + fk.x * (1. - c.r)),
           c.g + (uLoi.w * lap.g + uvv - (fk.x + fk.y) * c.g), 0., 1.);
}`;
  /* le doigt : un trait épais, sur le tore. Semer ajoute du v ; effacer rend le milieu neuf. */
  const FS_TRAIT = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uS; uniform vec4 uAB; uniform float uR, uForce, uGraine; uniform int uGenre;
out vec4 o;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 n = vec2(textureSize(uS, 0)), p = gl_FragCoord.xy;
  vec4 s = texelFetch(uS, ivec2(p), 0);
  vec2 a = uAB.xy, ab = uAB.zw - uAB.xy, q = mod(p - a - ab*.5 + n*.5, n) - n*.5 + ab*.5;
  float t = clamp(dot(q, ab) / max(dot(ab, ab), 1e-6), 0., 1.), d = length(q - ab*t);
  if (d < uR){
    float w = uForce * smoothstep(uR, uR*.6, d);
    if (uGenre == 0){ if (hash(floor(p/2.) + uGraine) < .7) s.rg = mix(s.rg, vec2(.5, .25 + .1*hash(p + uGraine)), w); }
    else s.rg = mix(s.rg, vec2(1., 0.), w);
  }
  o = s;
}`;

  /* la greffe : un disque recopié d'une cuve dans sa jumelle */
  const FS_GREFFE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uS, uDe; uniform vec3 uDisque;
out vec4 o;
void main(){
  vec2 n = vec2(textureSize(uS, 0)), d = mod(gl_FragCoord.xy - uDisque.xy + n*.5, n) - n*.5;
  ivec2 p = ivec2(gl_FragCoord.xy);
  o = length(d) < uDisque.z ? texelFetch(uDe, p, 0) : texelFetch(uS, p, 0);
}`;

  CH.grayscott = {
    programmes: () => [[null, FS_PAS, 'gs-pas'], [null, FS_TRAIT, 'gs-trait'], [null, FS_GREFFE, 'gs-greffe']],
    creer(gl, o) {
      o = o || {};
      const l = o.l || 320, h = o.h || 320, loi = Object.assign({ f: 0.0545, k: 0.062, Du: 1, Dv: 0.5 }, o.loi);
      if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('flottants 32 bits indisponibles');
      let PP, PT, PG, a, b, carte = null, tuile = [l, h], zonesFn = null, graine = 1;
      const faire = () => {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, l, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, f };
      };
      let U = {};
      function monter() {
        const C = N.vgl(gl);
        PP = C.programme(null, FS_PAS, 'gs-pas'); PT = C.programme(null, FS_TRAIT, 'gs-trait'); PG = C.programme(null, FS_GREFFE, 'gs-greffe'); carte = null;
        const u = (P, n) => gl.getUniformLocation(P.p || P, n);
        U = { s: u(PP, 'uS'), loi: u(PP, 'uLoi'), c: u(PP, 'uC'), carte: u(PP, 'uCarte'), tuile: u(PP, 'uTuile'), decal: u(PP, 'uDecal'), gs: u(PG, 'uS'), gde: u(PG, 'uDe'), gd: u(PG, 'uDisque'), ts: u(PT, 'uS'), ab: u(PT, 'uAB'), r: u(PT, 'uR'), force: u(PT, 'uForce'), graine: u(PT, 'uGraine'), genre: u(PT, 'uGenre') };
        a = faire(); b = faire();
        if (zonesFn) cuireZones();
      }
      function cuireZones() {
        const t = new Float32Array(l * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const v = zonesFn(x, y, l, h), i = 4 * (y * l + x); t[i] = v[0]; t[i + 1] = v[1]; }
        if (!carte) carte = faire();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, carte.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, h, gl.RGBA, gl.FLOAT, t);
      }
      const poser = () => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.viewport(0, 0, l, h); gl.activeTexture(gl.TEXTURE0); };
      const echanger = () => { const x = a; a = b; b = x; };
      monter();
      const m = {
        type: 'grayscott', l, h, loi, generation: 0, decal: [0, 0],
        /* des règles qui changent d'un endroit à l'autre : fn(x, y, l, h) → [f, k] ; null : la même partout */
        zones(fn) { zonesFn = fn || null; if (zonesFn) cuireZones(); },
        enZones: () => !!zonesFn,
        loiEn(x, y) { const v = zonesFn ? zonesFn(x, y, l, h) : [loi.f, loi.k]; return [v[0] + m.decal[0], v[1] + m.decal[1]]; },
        tuiles(tw, th) { tuile = [tw, th]; },
        greffer(de, x, y, r) {
          poser(); gl.useProgram(PG.p || PG); gl.uniform1i(U.gs, 0); gl.uniform1i(U.gde, 1); gl.uniform3f(U.gd, x, y, r);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, de.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
          gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.drawArrays(gl.TRIANGLES, 0, 3); echanger();
        },
        /* (u, v) d'une cellule, sur le tore */
        cellule(x, y) { const t = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.readPixels(((x % l) + l) % l, ((y % h) + h) % h, 1, 1, gl.RGBA, gl.FLOAT, t); return [t[0], t[1]]; },
        get tex() { return a.tex; },
        pas(n = 1) {
          poser(); gl.useProgram(PP.p || PP); gl.uniform1i(U.s, 0); gl.uniform4f(U.loi, loi.f, loi.k, loi.Du, loi.Dv);
          gl.uniform1i(U.c, 1); gl.uniform1i(U.carte, zonesFn ? 1 : 0); gl.uniform2i(U.tuile, tuile[0], tuile[1]); gl.uniform2f(U.decal, m.decal[0], m.decal[1]);
          /* l’unité 1 ne doit jamais garder la texture d’une autre passe, qui pourrait être la cible de celle-ci */
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, zonesFn ? carte.tex : null); gl.activeTexture(gl.TEXTURE0);
          for (let i = 0; i < n; i++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.tex);
            gl.drawArrays(gl.TRIANGLES, 0, 3); echanger();
            if ((i & 255) === 255) gl.flush();
          }
          m.generation += n;
        },
        germe(n) { graine = n % 997; },             // le grain d’un trait, pour rejouer à l’identique
        trait(x0, y0, x1, y1, r, genre, force) {
          poser(); gl.useProgram(PT.p || PT); gl.uniform1i(U.ts, 0);
          gl.uniform4f(U.ab, x0, y0, x1, y1); gl.uniform1f(U.r, r); gl.uniform1f(U.force, force == null ? 1 : force);
          gl.uniform1f(U.graine, (graine = (graine * 31 + 7) % 997)); gl.uniform1i(U.genre, genre === 'effacer' ? 1 : 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.drawArrays(gl.TRIANGLES, 0, 3); echanger();
        },
        /* u, v entrelacés (2 valeurs par cellule), ligne 0 en haut */
        lire() {
          const t = new Float32Array(l * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, t);
          const s = new Float32Array(l * h * 2); for (let i = 0; i < l * h; i++) { s[2 * i] = t[4 * i]; s[2 * i + 1] = t[4 * i + 1]; }
          return s;
        },
        ecrire(uv) {
          const t = new Float32Array(l * h * 4); for (let i = 0; i < l * h; i++) { t[4 * i] = uv[2 * i]; t[4 * i + 1] = uv[2 * i + 1]; t[4 * i + 3] = 1; }
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, h, gl.RGBA, gl.FLOAT, t);
        },
        /* départ reproductible : milieu neuf (u = 1) et des taches de v tirées d'une graine */
        semer(o2) {
          const al = N.alea(o2.graine || 1), uv = new Float32Array(l * h * 2);
          for (let i = 0; i < l * h; i++) uv[2 * i] = 1;
          const tache = (cx, cy, r) => {
            for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
              if (x * x + y * y > r * r) continue;
              const i = ((((cy + y) % h) + h) % h) * l + ((((cx + x) % l) + l) % l);
              uv[2 * i] = 0.5 + 0.04 * (al() - 0.5); uv[2 * i + 1] = 0.25 + 0.1 * al();
            }
          };
          if (o2.genre === 'centre') { tache(l >> 1, h >> 1, 9); for (let i = 0; i < 5; i++) tache((al() * l) | 0, (al() * h) | 0, 4); }
          else for (let i = 0, n = Math.round((o2.taches || 60) * l * h / 102400); i < n; i++) tache((al() * l) | 0, (al() * h) | 0, 2 + ((al() * 5) | 0));
          m.ecrire(uv); m.generation = 0;
        },
        etat() { return { type: m.type, l, h, generation: m.generation, lois: Object.assign({}, loi), donnees: N.coder(m.lire()) }; },
        restaurer(e) { if (e.lois) Object.assign(loi, e.lois); if (e.donnees) m.ecrire(N.decoder(e.donnees)); m.generation = e.generation || 0; },
        restaurerGL() { monter(); },
        detruire() { for (const x of carte ? [a, b, carte] : [a, b]) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.f); } }
      };
      return m;
    }
  };

  /* huit régimes, chacun avec son départ (comportements observés avec ces conventions) */
  const REGIMES = [
    /* l'étoffe de départ : des taches qui, en descendant, s'allongent en rayures (t : 0 → 1 le long du grand côté) */
    { id: 'metamorphose', nom: 'Métamorphose', phrase: 'd’un bout à l’autre la règle change doucement : les taches deviennent rayures', f: 0.033, k: 0.061, taches: 130, chauffe: 4200,
      zones: [[0.030, 0.0628], [0.037, 0.060]] },
    { id: 'corail', nom: 'Corail', phrase: 'des branches poussent, se fourchent et se cherchent une place', f: 0.0545, k: 0.062, taches: 22, chauffe: 3000 },
    { id: 'labyrinthe', nom: 'Labyrinthe', phrase: 'des rayures se replient en empreinte', f: 0.029, k: 0.057, taches: 45, chauffe: 3600 },
    { id: 'mitose', nom: 'Divisions', phrase: 'des taches enflent, puis se coupent en deux', f: 0.0367, k: 0.0649, taches: 55, chauffe: 3800 },
    { id: 'trous', nom: 'Perforations', phrase: 'une nappe percée d’alvéoles', f: 0.039, k: 0.058, taches: 70, chauffe: 3200 },
    { id: 'vers', nom: 'Segments', phrase: 'des bâtonnets s’allongent sans jamais se toucher', f: 0.078, k: 0.061, taches: 140, chauffe: 5000 },
    { id: 'solitons', nom: 'Traits et grains', phrase: 'des points et des traits qui se poussent lentement', f: 0.062, k: 0.0609, taches: 40, chauffe: 4200 },
    { id: 'battements', nom: 'Battements', phrase: 'des taches qui naissent et meurent sans fin', f: 0.025, k: 0.06, taches: 40, chauffe: 2600 },
    { id: 'ondes', nom: 'Remous', phrase: 'un réseau qui ne se pose jamais : il s’ouvre et se referme', f: 0.018, k: 0.051, taches: 20, chauffe: 3000 }
  ];
  CH.regimes = REGIMES;

  /* la règle qui varie dans l'espace : lisse, et refermée sur le tore (le retour se fait hors de la vue) */
  const zonesDe = (r) => (x, y, l, h) => {
    const long = h >= l, t = long ? y / h : x / l, s = long ? x / l : y / h;
    const e = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
    const w = e(0.2, 0.72, t + 0.05 * Math.sin(6.2832 * 2 * s) + 0.03 * Math.sin(6.2832 * (3 * s + 2 * t))) * (1 - e(0.94, 1, t));
    const [A, B] = r.zones;
    return [A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w];
  };
  CH.zonesDe = zonesDe;

  const I = (d) => '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    main: I('<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>'),
    semer: I('<path d="M4 20c3-1 4-3 5-6l8-9a2 2 0 0 1 3 3l-9 8c-3 1-4 3-7 4z"/>'),
    effacer: I('<path d="M4 15l9-10 7 7-8 8H9zM9 20h11"/>'),
    sonde: I('<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M10 7.5v5M7.5 10h5"/>'),
    greffe: I('<circle cx="8" cy="12" r="5"/><path d="M12 12h9M17 8l4 4-4 4"/>')
  };
  const GRILLE = { eco: 512, normal: 640, beau: 768 };
  const TUILE = 48;

  CH.bancs.tailleur = {
    partagee: true, programmes: () => [...CH.grayscott.programmes(), ...CH.matieres.etoffe.programmes()],
    id: 'tailleur', nom: 'Le tailleur', phrase: 'deux substances brodent seules une étoffe',
    creer(hote, ctx) {
      const P = N.partage(), gl = P.gl, cv = P.canvas, R = CH.matieres.etoffe.creer(gl);
      P.prendre(hote);
      let M = null, B = null, RB = null, atlas = null, vase = null, voile = null;
      let regime = 'metamorphose', matiere = 'email', outil = 'semer', brosse = 9, vitesse = 480, incline = 0.34, voir = 'matiere', ecart = 0.0015;
      let pause = false, eveil = true, sale = true, champSale = true, t = 0, reste = 0, secours = null, photoEnCours = false, aTisser = 0, bloc = 24;
      let L = 2, H = 2, dim = { w: 2, h: 2, k: 1 };
      const vue = { cx: 0, cy: 0, z: 1 };                                // z : multiple du zoom de base
      /* au départ la grille couvre l'écran : une étoffe entière */
      const zoomBase = () => Math.max(L / M.l, H / M.h) * 1.02;
      const champ = (m) => voir === 'u' ? { tex: m.tex, l: m.l, h: m.h, canal: 0, bas: 0, haut: 1 } : { tex: m.tex, l: m.l, h: m.h, canal: 1, bas: 0, haut: voir === 'v' ? 0.4 : 0.36 };
      const style = () => (voir === 'matiere' ? matiere : 'releve');
      const def = () => REGIMES.find((x) => x.id === regime);

      function grille() {
        const long = GRILLE[ctx.qualite.niveau] || 640, a = Math.min(2.2, Math.max(L, H) / Math.min(L, H)), court = Math.round(long / a / 8) * 8;
        return H >= L ? [court, long] : [long, court];
      }
      function moteur() {
        const [l, h] = grille();
        if (M && M.l === l && M.h === h) return;
        if (M) M.detruire();
        M = CH.grayscott.creer(gl, { l, h }); inst.moteur = M; vue.cx = l / 2; vue.cy = h / 2;
      }
      /* un départ : quelques pas d'un coup, le reste se tisse sous les yeux, image après image */
      function cuire(id) {
        const r = REGIMES.find((x) => x.id === id);
        quitter();
        regime = r ? r.id : 'libre';
        moteur();
        if (r) { M.loi.f = r.f; M.loi.k = r.k; }
        M.loi.Du = 1; M.loi.Dv = 0.5;
        M.zones(r && r.zones ? zonesDe(r) : null);
        M.semer({ graine: 7, genre: r && r.genre, taches: r ? r.taches : 60 });
        const total = r ? r.chauffe : 3000, debut = Math.min(160, total);
        M.pas(debut); aTisser = total - debut; bloc = 24;
        R.oublier(); sale = champSale = true; secours = null;
      }
      /* l'appareil a tourné : l'étoffe tourne avec lui (le champ est transposé, rien n'est recalculé) */
      function tourner() {
        const uv = M.lire(), l = M.l, h = M.h, x = new Float32Array(uv.length);
        for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) { x[2 * (i * h + j)] = uv[2 * (j * l + i)]; x[2 * (i * h + j) + 1] = uv[2 * (j * l + i) + 1]; }
        const anc = M; M = CH.grayscott.creer(gl, { l: h, h: l, loi: anc.loi }); inst.moteur = M;
        const r = def(); if (anc.enZones() && r) M.zones(zonesDe(r));
        M.ecrire(x); M.generation = anc.generation; anc.detruire();
        [vue.cx, vue.cy] = [vue.cy, vue.cx]; R.oublier(); champSale = true; secours = null;
      }

      /* ── cuves jumelles : la même étoffe, deux règles ── */
      function jumeler() {
        quitter(); outil = outil === 'sonde' ? 'semer' : outil;
        B = CH.grayscott.creer(gl, { l: M.l, h: M.h, loi: Object.assign({}, M.loi) });
        const r = def(); if (M.enZones() && r) B.zones(zonesDe(r));
        B.ecrire(M.lire()); B.generation = M.generation; B.decal[1] = ecart;
        RB = CH.matieres.etoffe.creer(gl); champSale = sale = true;
        etiquettes();
      }
      function etiquettes() {
        if (voile) { voile.remove(); voile = null; }
        if (!B) return;
        voile = N.el('div', 'ch-voile ' + (H >= L ? 'ch-pile' : 'ch-cote'), '<span>La règle d’origine</span><span>k ' + (ecart >= 0 ? '+ ' : '− ') + N.nombre(Math.abs(ecart), 0.0001) + '</span>');
        hote.appendChild(voile);
      }
      /* ── la carte des régimes : un atlas de petites cuves, même départ, même durée ── */
      const loiCarte = (i, j, nc, nr) => {
        const f = 0.012 + (0.062 * j) / (nr - 1), kc = Math.sqrt(f) * 0.5 - f, dk = -0.0015 + (0.0065 * i) / (nc - 1);
        return [Math.round(f * 1e4) / 1e4, Math.round((kc + dk) * 1e4) / 1e4];
      };
      function ouvrirCarte() {
        quitter();
        const nc = H >= L ? 6 : 10, nr = H >= L ? 9 : 5;
        const m = CH.grayscott.creer(gl, { l: nc * TUILE, h: nr * TUILE });
        m.tuiles(TUILE, TUILE); m.zones((x, y) => loiCarte((x / TUILE) | 0, (y / TUILE) | 0, nc, nr));
        /* le même semis dans chaque tuile */
        const al = N.alea(5), motif = new Float32Array(TUILE * TUILE * 2);
        for (let i = 0; i < TUILE * TUILE; i++) motif[2 * i] = 1;
        for (let q = 0; q < 7; q++) {
          const cx = (al() * TUILE) | 0, cy = (al() * TUILE) | 0;
          for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { if (x * x + y * y > 9) continue; const i = ((cy + y + TUILE) % TUILE) * TUILE + ((cx + x + TUILE) % TUILE); motif[2 * i] = 0.5; motif[2 * i + 1] = 0.25 + 0.1 * al(); }
        }
        const uv = new Float32Array(m.l * m.h * 2);
        for (let y = 0; y < m.h; y++) for (let x = 0; x < m.l; x++) { const i = 2 * (y * m.l + x), j = 2 * ((y % TUILE) * TUILE + (x % TUILE)); uv[i] = motif[j]; uv[i + 1] = motif[j + 1]; }
        m.ecrire(uv); m.pas(200);
        atlas = { m, r: CH.matieres.etoffe.creer(gl), nc, nr, reste: 4800, rect: null };
        voile = N.el('div', 'ch-carte-grille'); hote.appendChild(voile);
        sale = true; cadrerCarte();
        ctx.toast('Touche un carré : sa règle devient celle de ton étoffe.');
      }
      function cadrerCarte() {
        const mg = ctx.marges(), hh = Math.max(100, H - mg.haut - mg.bas), ll = L - 16;
        const c = Math.min(ll / atlas.m.l, hh / atlas.m.h), w = atlas.m.l * c, h = atlas.m.h * c;
        atlas.rect = [(L - w) / 2, mg.haut + (hh - h) / 2, w, h];
        const [x, y] = atlas.rect;
        voile.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;background-size:' + w / atlas.nc + 'px ' + h / atlas.nr + 'px';
        voile.innerHTML = '<b>apport f : de haut en bas, il augmente</b><i>retrait k →</i>';
      }
      /* ── le vase : une cuve à sa mesure, qui se tisse pendant qu'il tourne ── */
      function ouvrirVase() {
        quitter();
        const V = CH.vase, m = CH.grayscott.creer(gl, { l: V.largeur, h: V.hauteur });
        m.zones((x, y) => V.zones(x, y)); m.semer({ graine: 7, taches: 150 }); m.pas(900);
        vase = { m, r: V.creer(gl), tour: 0.1, reste: 3300 }; sale = true;
      }
      const margesToile = () => { const mg = ctx.marges(), k = dim.w / L; return { haut: mg.haut * k * 0.8, bas: mg.bas * k * 0.8 }; };
      const viserVase = (p) => { const k = dim.w / L; return vase.r.viser(p[0] * k, p[1] * k, dim.w, dim.h, margesToile(), vase.tour); };
      function quitter() {
        if (vase) { vase.m.detruire(); vase.r.detruire(); vase = null; champSale = true; }
        if (B) { B.detruire(); RB.detruire(); B = RB = null; champSale = true; }
        if (atlas) { atlas.m.detruire(); atlas.r.detruire(); atlas = null; }
        if (voile) { voile.remove(); voile = null; }
        sale = true;
      }

      /* ── caméra et dessin ── */
      /* la place d'une cuve à l'écran, en px CSS : [x, y, l, h] */
      const place = (i) => (!B ? [0, 0, L, H] : H >= L ? [0, i * H / 2, L, H / 2 - 1] : [i * L / 2, 0, L / 2 - 1, H]);
      /* écran (px CSS) → cellule : même caméra que la matière (plan moyen du relief) */
      function cellule(px, py) {
        const i = !B ? 0 : H >= L ? (py > H / 2 ? 1 : 0) : (px > L / 2 ? 1 : 0), [x0, y0, pl, ph] = place(i), k = dim.k;
        const w = pl * k, hh = ph * k, ex = (px - x0) * k - w / 2, ey = (py - y0) * k - hh / 2;
        const D = 1.45 * Math.max(w, hh), c = Math.cos(incline), s = Math.sin(incline), z = zoomBase() * vue.z * k;
        const oy = D * s, oz = D * c, dy = ey * c - oy, dz = -ey * s - oz, u = (1.4 * z - oz) / dz;
        return [vue.cx + ex * u / z, vue.cy + (oy + dy * u) / z, i];
      }
      function dessiner(cible) {
        const k = dim.w / L;
        if (vase) {
          vase.r.lire(vase.m);
          vase.r.dessiner({ cible, vue: [dim.w, dim.h], marges: margesToile(), tour: vase.tour, style: matiere, t });
          return;
        }
        if (atlas) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, cible || null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0.012, 0.016, 0.04, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          const [x, y, w, h] = atlas.rect, ch = champ(atlas.m);
          atlas.r.lire(ch);
          atlas.r.dessiner(ch, { cible, coin: [Math.round(x * k), Math.round(dim.h - (y + h) * k)], vue: [Math.round(w * k), Math.round(h * k)], centre: [atlas.m.l / 2, atlas.m.h / 2], zoom: w * k / atlas.m.l, style: 'releve', t, incline: 0 });
          return;
        }
        for (let i = 0; i < (B ? 2 : 1); i++) {
          const m = i ? B : M, r = i ? RB : R, [x, y, w, h] = place(i), ch = champ(m);
          if (champSale) r.lire(ch);
          r.dessiner(ch, { cible, coin: [Math.round(x * k), Math.round(dim.h - (y + h) * k)], vue: [Math.round(w * k), Math.round(h * k)], centre: [vue.cx, vue.cy], zoom: zoomBase() * vue.z * k, style: style(), t, incline });
        }
        champSale = false;
      }

      /* ── la sonde : ce qui va se passer au prochain pas, dans une cellule ── */
      function sonder(x, y, m) {
        x = Math.floor(x); y = Math.floor(y);
        const c = m.cellule(x, y), lap = [0, 0];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const v = m.cellule(x + dx, y + dy), p = dx && dy ? 0.05 : 0.2; lap[0] += p * v[0]; lap[1] += p * v[1]; }
        lap[0] -= c[0]; lap[1] -= c[1];
        const [f, k] = m.loiEn(((x % m.l) + m.l) % m.l, ((y % m.h) + m.h) % m.h), [u, v] = c, uvv = u * v * v;
        const d = [m.loi.Du * lap[0], m.loi.Dv * lap[1]], chim = [-uvv, uvv], ext = [f * (1 - u), -(f + k) * v];
        const n = (q) => (q >= 0 ? '+' : '−') + Math.abs(q).toFixed(5).replace('.', ',');
        const q = (z) => z.toFixed(4).replace('.', ',');
        const boite = N.el('div', 'ch-sonde', '<p>Ici, au pas suivant (f = ' + q(f) + ', k = ' + q(k) + ') :</p><table><tr><th></th><th>nourriture u</th><th>produit v</th></tr>' +
          '<tr><td>maintenant</td><td>' + q(u) + '</td><td>' + q(v) + '</td></tr><tr><td>les voisines apportent</td><td>' + n(d[0]) + '</td><td>' + n(d[1]) + '</td></tr>' +
          '<tr><td>la réaction</td><td>' + n(chim[0]) + '</td><td>' + n(chim[1]) + '</td></tr><tr><td>l’apport et le retrait</td><td>' + n(ext[0]) + '</td><td>' + n(ext[1]) + '</td></tr>' +
          '<tr><th>après</th><th>' + q(u + d[0] + chim[0] + ext[0]) + '</th><th>' + q(v + d[1] + chim[1] + ext[1]) + '</th></tr></table><p><small>Rien n’est conservé : la cuve reçoit de la nourriture et perd du produit sans arrêt.</small></p>');
        inst.derniereSonde = { x, y, u, v, apres: [u + d[0] + chim[0] + ext[0], v + d[1] + chim[1] + ext[1]] };
        ctx.feuille('La sonde', boite);
      }

      /* ── gestes ── */
      const doigts = new Map(); let pince = null, trait = null, dernierSon = 0;
      const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      let prise = null;
      const bas = (e) => {
        if (atlas) return;
        if (vase) {
          try { cv.setPointerCapture(e.pointerId); } catch (x) { /* pointeur factice */ }
          const p = local(e), c = outil === 'main' ? null : viserVase(p); prise = { id: e.pointerId, p, c };
          if (c) vase.m.trait(c[0], c[1], c[0], c[1], outil === 'effacer' ? 11 : 5, outil === 'effacer' ? 'effacer' : 'semer', 1);
          sale = true; return;
        }
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* pointeur factice */ }
        const p = local(e); doigts.set(e.pointerId, p);
        if (doigts.size === 1) { trait = outil === 'main' ? null : { c: cellule(p[0], p[1]), p, parti: false }; }   // rien avant que le doigt glisse ou se lève : le second doigt d’un pincement ne laisse pas de trace
        else { trait = null; const [a, b] = [...doigts.values()]; pince = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z: vue.z }; }
      };
      const peindre = (a, b) => {
        if (outil === 'sonde') return;
        if (outil === 'greffe') { if (B) { const de = b[2] ? M : B, vers = b[2] ? B : M; vers.greffer(de, b[0], b[1], brosse * 2.2); } }
        else for (const m of B ? [M, B] : [M]) m.trait(a[0], a[1], b[0], b[1], outil === 'effacer' ? brosse * 1.8 : brosse, outil === 'effacer' ? 'effacer' : 'semer', 1);
        champSale = sale = true;
        if (t - dernierSon > 0.12) { dernierSon = t; ctx.son.jouer(outil === 'effacer' ? 'efface' : 'caresse', { force: 0.4 }); }
      };
      const bouge = (e) => {
        if (vase) {
          if (!prise || prise.id !== e.pointerId) return;
          const p = local(e), c = prise.c ? viserVase(p) : null;
          if (c) { if (Math.abs(c[0] - prise.c[0]) < CH.vase.largeur / 2) vase.m.trait(prise.c[0], prise.c[1], c[0], c[1], outil === 'effacer' ? 11 : 5, outil === 'effacer' ? 'effacer' : 'semer', 1); prise.c = c; }
          else if (!prise.c) vase.tour -= (p[0] - prise.p[0]) / (L * 1.4);
          prise.p = p; sale = true; return;
        }
        if (!doigts.has(e.pointerId)) return;
        const avant = doigts.get(e.pointerId), p = local(e); doigts.set(e.pointerId, p);
        if (pince && doigts.size >= 2) {
          const [a, b] = [...doigts.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c0 = cellule(pince.m[0], pince.m[1]);
          vue.z = Math.max(0.7, Math.min(16, pince.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pince.d));
          const c1 = cellule(m[0], m[1]); vue.cx += c0[0] - c1[0]; vue.cy += c0[1] - c1[1]; pince.m = m; sale = true;
        } else if (trait) { if (!trait.parti && Math.hypot(p[0] - trait.p[0], p[1] - trait.p[1]) < 7) return; trait.parti = true; const c = cellule(p[0], p[1]); peindre(trait.c, c); trait.c = c; }
        else if (!pince) { const a = cellule(avant[0], avant[1]), b = cellule(p[0], p[1]); vue.cx += a[0] - b[0]; vue.cy += a[1] - b[1]; sale = true; }
      };
      const haut = (e) => {
        if (vase) { prise = null; return; }
        if (atlas) {
          if (e.type !== 'pointerup') return;
          const p = local(e), [x, y, w, h] = atlas.rect, i = Math.floor((p[0] - x) / w * atlas.nc), j = Math.floor((p[1] - y) / h * atlas.nr);
          if (i < 0 || j < 0 || i >= atlas.nc || j >= atlas.nr) return;
          const [f, k] = loiCarte(i, j, atlas.nc, atlas.nr);
          cuire('libre'); M.loi.f = f; M.loi.k = k; M.semer({ graine: 7, taches: 80 }); M.pas(160); aTisser = 4000;
          ctx.toast('f = ' + N.nombre(f, 0.0001) + ', k = ' + N.nombre(k, 0.0001)); ctx.emettre('neuf'); ctx.emettre('reglages');
          return;
        }
        if (!doigts.delete(e.pointerId)) return;
        if (!doigts.size) {
          if (trait && e.type === 'pointerup') {
            if (outil === 'sonde') { pause = true; sonder(trait.c[0], trait.c[1], trait.c[2] ? B : M); ctx.emettre('reglages'); }
            else if (!trait.parti) peindre(trait.c, trait.c);
            ctx.emettre('action');
          }
          trait = null; pince = null;
        } else if (doigts.size < 2) { pince = null; trait = null; }
      };
      const roue = (e) => {
        e.preventDefault(); if (atlas || vase) return;
        const p = local(e), c0 = cellule(p[0], p[1]);
        vue.z = Math.max(0.7, Math.min(16, vue.z * Math.exp(-e.deltaY * 0.0012)));
        const c1 = cellule(p[0], p[1]); vue.cx += c0[0] - c1[0]; vue.cy += c0[1] - c1[1]; sale = true;
      };
      const ECOUTES = [['pointerdown', bas], ['pointermove', bouge], ['pointerup', haut], ['pointercancel', haut], ['wheel', roue]];
      let branche = false;
      function brancher(o) {
        if (o === branche) return; branche = o;
        for (const [n, f] of ECOUTES) hote[o ? 'addEventListener' : 'removeEventListener'](n, f, { passive: false });
      }
      brancher(true);

      /* perte de contexte : tout se recrée, le champ revient de sa dernière copie */
      const lacher = P.garde({
        perdu() { eveil = false; },
        restaure() { quitter(); M.restaurerGL(); R.restaurer(); if (secours) M.ecrire(secours); else cuire(regime); eveil = true; sale = champSale = true; }
      });
      let depuisCopie = 0;
      const retirer = ctx.qualite.ecouter(() => { if (eveil) tailler(); });
      function tailler() { dim = P.tailler(L, H, window.devicePixelRatio || 1, ctx.qualite.echelle); sale = true; }
      /* le tissage avance par blocs, réglés sur la durée des images */
      function tisser(m, reste2, dt) {
        bloc = dt < 0.024 ? Math.min(90, bloc * 1.15) : dt > 0.045 ? Math.max(16, bloc * 0.8) : bloc;
        const n = Math.min(reste2, Math.round(bloc)); m.pas(n); return reste2 - n;
      }

      const inst = {
        moteur: null,
        taille(l, h) {
          const tourne = M && (h >= l) !== (H >= L);
          L = Math.max(1, l); H = Math.max(1, h); tailler();
          if (!M) cuire(regime);
          else if (tourne) { quitter(); tourner(); }
          else if (atlas) cadrerCarte();
        },
        image(temps, dt) {
          if (!eveil || photoEnCours || !M) return;
          t = temps;
          if (vase) {
            if (!pause) {
              if (vase.reste > 0) vase.reste = tisser(vase.m, vase.reste, dt); else vase.m.pas(4);
              if (!ctx.reduit && !prise) vase.tour += dt * 0.022;
              sale = true;
            }
          }
          else if (atlas) { if (atlas.reste > 0) { atlas.reste = tisser(atlas.m, atlas.reste, dt); sale = true; } }
          else if (!pause) {
            if (aTisser > 0) { aTisser = tisser(M, aTisser, dt); champSale = sale = true; }
            else {
              reste += vitesse * Math.min(dt, 0.5); const n = Math.min(24, Math.floor(reste)); reste -= Math.floor(reste);
              if (n > 0) { M.pas(n); if (B) B.pas(n); champSale = sale = true; ctx.son.mesure('etoffe', { activite: n / 24 }); }
            }
          }
          depuisCopie += dt;
          if (depuisCopie > 20 && aTisser <= 0) { depuisCopie = 0; secours = M.lire(); }
          if (sale) { dessiner(null); sale = false; }
        },
        pause(o) { pause = !!o; }, enPause: () => pause,
        recommencer() { cuire(regime); },
        avancer(n) { M.pas(n); if (B) B.pas(n); champSale = sale = true; },
        finir() { if (vase && vase.reste > 0) { vase.m.pas(vase.reste); vase.reste = 0; sale = true; } if (aTisser > 0) { M.pas(aTisser); aTisser = 0; champSale = sale = true; } if (atlas && atlas.reste > 0) { atlas.m.pas(atlas.reste); atlas.reste = 0; sale = true; } },
        regler(cle, v) {
          if (cle === 'matiere') matiere = v;
          else if (cle === 'voir') { voir = v; champSale = true; }
          else if (cle === 'f' || cle === 'k') { if (M.enZones()) { M.zones(null); regime = 'libre'; } M.loi[cle] = +v; }
          else if (cle === 'Du' || cle === 'Dv') { M.loi[cle] = +v; if (B) B.loi[cle] = +v; }
          else if (cle === 'ecart') { ecart = +v; if (B) { B.decal[1] = ecart; etiquettes(); } }
          else if (cle === 'brosse') brosse = +v;
          else if (cle === 'vitesse') vitesse = +v;
          else if (cle === 'incline') incline = +v;
          sale = true;
        },
        reglages: () => [
          { cle: 'matiere', nom: 'Matière', type: 'choix', valeur: matiere, options: CH.matieres.etoffe.styles.map((s) => ({ id: s.id, nom: s.nom })), groupe: 'matiere' },
          { cle: 'voir', nom: 'Ce qu’on regarde', type: 'choix', valeur: voir, options: [{ id: 'matiere', nom: 'L’étoffe' }, { id: 'u', nom: 'La nourriture u' }, { id: 'v', nom: 'Le produit v' }], groupe: 'matiere' },
          { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 0, max: 1500, pas: 30, valeur: vitesse, unite: 'pas/s', groupe: 'temps' },
          { cle: 'brosse', nom: 'Largeur du doigt', type: 'curseur', min: 3, max: 40, pas: 1, valeur: brosse, unite: 'mailles', groupe: 'outil' },
          ...(B ? [{ cle: 'ecart', nom: 'Jumelle : écart de retrait k', type: 'curseur', min: -0.006, max: 0.006, pas: 0.0001, valeur: ecart, groupe: 'loi' }] : []),
          { cle: 'f', nom: 'f : apport de nourriture', type: 'curseur', min: 0.006, max: 0.09, pas: 0.0005, valeur: M.loi.f, groupe: 'loi' },
          { cle: 'k', nom: 'k : retrait du produit', type: 'curseur', min: 0.04, max: 0.07, pas: 0.0001, valeur: M.loi.k, groupe: 'loi' },
          { cle: 'Du', nom: 'Du : étalement de la nourriture', type: 'curseur', min: 0.4, max: 1.2, pas: 0.01, valeur: M.loi.Du, groupe: 'loi' },
          { cle: 'Dv', nom: 'Dv : étalement du produit', type: 'curseur', min: 0.2, max: 0.6, pas: 0.01, valeur: M.loi.Dv, groupe: 'loi' },
          { cle: 'incline', nom: 'Inclinaison du métier', type: 'curseur', min: 0, max: 0.6, pas: 0.02, valeur: incline, groupe: 'avance' }
        ],
        prereglages: () => REGIMES.map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase })),
        appliquer(id) { cuire(id); vue.cx = M.l / 2; vue.cy = M.h / 2; vue.z = 1; voir = 'matiere'; ctx.emettre('neuf'); ctx.emettre('reglages'); },
        actions: () => [{ id: 'carte', nom: 'La carte des règles', court: 'Carte', phrase: 'Toutes les règles côte à côte : touche un carré.', actif: !!atlas }, { id: 'jumelles', nom: 'Cuves jumelles', court: 'Jumelles', phrase: 'La même étoffe sous deux règles à peine différentes.', actif: !!B }, { id: 'vase', nom: 'Sur un vase', court: 'Vase', phrase: 'Le motif habille un vase et s’y tisse pendant qu’il tourne.', actif: !!vase }],
        action(id) {
          if (id === 'vase') { if (vase) quitter(); else { ouvrirVase(); if (outil === 'sonde' || outil === 'greffe') outil = 'main'; } }
          else if (id === 'carte') { if (atlas) quitter(); else ouvrirCarte(); }
          else if (B) { quitter(); if (outil === 'greffe') outil = 'semer'; } else jumeler();
          champSale = true; ctx.emettre('reglages'); ctx.emettre('neuf');
        },
        outils: () => {
          const o = [['main', 'Regarder'], ['semer', 'Caresser'], ['effacer', 'Effacer'], ['sonde', 'Sonder']];
          if (B) o.push(['greffe', 'Greffer']);
          return atlas ? [] : (vase ? o.slice(0, 3) : o).map(([id, nom]) => ({ id, nom, icone: IC[id], actif: id === outil }));
        },
        outil(id) { outil = id; },
        /* le regard seul (défilé, carnet) : centre en fractions de la grille, z en multiple du cadrage */
        regarder(q) { if (q.z) vue.z = q.z; if (q.x != null) vue.cx = q.x * M.l; if (q.y != null) vue.cy = q.y * M.h; sale = true; },
        legende() {
          if (vase) return { titre: 'Sur un vase', texte: 'Des taches en haut, des rayures en bas : le motif se tisse sur la panse. Glisse à côté pour le tourner.' };
          if (atlas) return { titre: 'La carte des règles', texte: 'Même départ, même durée, une règle par carré.' };
          if (B) return { titre: 'Cuves jumelles', texte: 'La même étoffe, deux règles à peine différentes. Tes gestes touchent les deux.' };
          const r = def(); if (!r) return { titre: 'Ta règle', texte: 'f = ' + N.nombre(M.loi.f, 0.0001) + ', k = ' + N.nombre(M.loi.k, 0.0001) + '.' };
          return { titre: r.nom, texte: r.phrase.charAt(0).toUpperCase() + r.phrase.slice(1) + '. Personne ne le dessine.' };
        },
        etat: () => ({ v: 1, banc: 'tailleur', regime, matiere, incline, vue: Object.assign({}, vue), vitesse, moteur: M.etat() }),
        restaurer(e) {
          if (!e) return;
          quitter();
          if (e.matiere) matiere = e.matiere;
          if (e.incline != null) incline = e.incline;
          if (e.vitesse != null) vitesse = e.vitesse;
          if (e.moteur) {
            if (e.regime) regime = e.regime;
            const m = e.moteur;
            if (!M || M.l !== m.l || M.h !== m.h) { if (M) M.detruire(); M = CH.grayscott.creer(gl, { l: m.l, h: m.h }); inst.moteur = M; }
            const r = def(); M.zones(r && r.zones ? zonesDe(r) : null);
            M.restaurer(m); aTisser = 0; R.oublier(); champSale = true; secours = null;
          }
          if (e.vue) Object.assign(vue, e.vue);
          sale = true; ctx.emettre('reglages');
        },
        actif(o) { eveil = !!o; brancher(eveil); if (o) { P.prendre(hote); tailler(); champSale = sale = true; } else doigts.clear(); },
        photo(largeur) {
          photoEnCours = true;
          const w0 = cv.width, h0 = cv.height, k0 = dim.k;
          const w = Math.min(4096, largeur || 2000), h = Math.round(w * H / L);
          cv.width = w; cv.height = h; dim = { w, h, k: w / L };
          dessiner(null);
          const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0);
          cv.width = w0; cv.height = h0; dim = { w: w0, h: h0, k: k0 }; photoEnCours = false; sale = true;
          return Promise.resolve(c);
        },
        detruire() { brancher(false); retirer(); lacher(); quitter(); if (M) M.detruire(); R.detruire(); }
      };
      return inst;
    }
  };
})(window.CH);
