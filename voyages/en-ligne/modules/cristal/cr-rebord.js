/* Le Cristal · le rebord : la cabane. Une vue large qu'on fait glisser ; la fenêtre au givre vivant ; les objets posés,
   chacun relié à une expérience. Toucher un objet : on s'en approche, puis on y entre ; le retour fait le chemin inverse.
   Tout est composé en WebGL 2 sur une seule toile : paysage (vue réduite de la vitre) → boiserie → ombres → objets →
   flammes, vapeurs, éclats, poussières. Les lumières sont celles de la photo : froide par la fenêtre, chaude à droite. */
(function (CR) {
  'use strict';
  const N = CR.noyau;
  const L0 = 2048, H0 = 1152;                                   // repère : la photo de la boiserie
  const FEN = [330, 48, 1390, 646];                             // la fenêtre (x, y, l, h)

  /* objets posés : nom d'image « rebord-obj-<img> », point d'appui (x, y), hauteur h ; banc et cible s'ils se touchent */
  const OBJETS = [
    { id: 'bougie', img: 'bougie', x: 1836, y: 880, h: 215 },
    { id: 'lanterne', img: 'lanterne', x: 1622, y: 884, h: 300, banc: 'lanterne', cible: 'lanterne', nom: 'La lanterne' },
    { id: 'jardin', img: 'verres', x: 1286, y: 862, h: 196, banc: 'jardin', cible: 'jardin', nom: 'Les verres' },
    { id: 'cuve', img: 'cuve', x: 926, y: 868, h: 178, banc: 'cuve', cible: 'cuve', nom: 'La cuve' },
    { id: 'bismuth', img: 'creuset', x: 600, y: 858, h: 122, banc: 'jardin', cible: 'bismuth', nom: 'Le creuset' },
    { id: 'bouilloire', img: 'bouilloire', x: 214, y: 880, h: 228 },
    { id: 'sapin', img: 'sapin', x: 408, y: 872, h: 62, plat: 1.9 },
    { id: 'glands', img: 'glands', x: 760, y: 884, h: 52 },
    { id: 'fluorite', img: 'caillou-gris', x: 232, y: 984, h: 122, banc: 'pierre', cible: 'fluorite', nom: 'Le caillou gris' },
    { id: 'geode', img: 'geode', x: 410, y: 976, h: 158, banc: 'pierre', cible: 'geode', nom: 'La géode' },
    { id: 'cailloux', img: 'cailloux', x: 582, y: 994, h: 78, banc: 'pierre', cible: 'caillou', nom: 'Les cailloux' },
    { id: 'noire', img: 'pierre-noire', x: 720, y: 990, h: 88, banc: 'pierre', cible: 'noire', nom: 'La roche noire', dessus: true },
    { id: 'blanche', img: 'pierre-blanche', x: 808, y: 986, h: 98, banc: 'pierre', cible: 'blanche', nom: 'La roche blanche' },
    { id: 'flocon', img: 'coffret', x: 948, y: 990, h: 120, banc: 'flocon', cible: 'flocon', nom: 'Le flocon' },
    { id: 'chaufferette', img: 'chaufferette', x: 1146, y: 994, h: 118, banc: 'cuve', cible: 'chaufferette', nom: 'La chaufferette' },
    { id: 'plaques', img: 'boite-plaques', x: 1376, y: 982, h: 142, action: 'plaques', nom: 'Les plaques' },
    { id: 'pomme', img: 'pomme-pin', x: 1512, y: 996, h: 76 },
    { id: 'loupe', img: 'loupe', x: 1482, y: 1004, h: 62, plat: 1.5 },
    { id: 'plume', img: 'plume', x: 1282, y: 1006, h: 50, plat: 2.2 },
    { id: 'carnet', img: 'carnet', x: 1652, y: 994, h: 104, action: 'atlas', nom: 'Le carnet' },
    { id: 'tasse', img: 'tasse', x: 1820, y: 986, h: 116 }
  ];
  /* rapport largeur / hauteur de secours, tant que l'image manque */
  const RAPPORTS = { bougie: 0.55, lanterne: 1.05, verres: 1.35, cuve: 1.55, creuset: 1.15, bouilloire: 1.0, sapin: 2.6, 'caillou-gris': 1.3, geode: 1.15, cailloux: 2.2, 'pierre-noire': 1.05, 'pierre-blanche': 1.1, coffret: 1.45, chaufferette: 2.0, 'boite-plaques': 1.35, 'pomme-pin': 1.1, glands: 1.05, loupe: 0.75, plume: 0.73, carnet: 1.7, tasse: 1.05 };

  /* ── sprites de secours (provisoires) : des silhouettes peintes, lisibles en attendant les photos ── */
  function secours(nom, r) {
    const h = 240, l = Math.round(h * r), cv = document.createElement('canvas'); cv.width = l; cv.height = h;
    const c = cv.getContext('2d'), al = N.alea(nom.length * 977 + nom.charCodeAt(0));
    const degrade = (a, b) => { const g = c.createLinearGradient(0, 0, l, h); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    const bloc = (x, y, w, t, rr, a, b) => { c.fillStyle = degrade(a, b); c.beginPath(); c.roundRect(x, y, w, t, rr); c.fill(); };
    const roc = (cx, cy, rx, ry, a, b) => {
      c.fillStyle = degrade(a, b); c.beginPath();
      for (let k = 0; k <= 16; k++) { const u = k / 16 * Math.PI * 2, q = 0.86 + al() * 0.16; const x = cx + Math.cos(u) * rx * q, y = cy + Math.sin(u) * ry * q; k ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.fill();
    };
    if (nom === 'cuve' || nom === 'verres') {
      const n = nom === 'cuve' ? 1 : 3, w = l / n;
      for (let i = 0; i < n; i++) {
        const x = i * w + w * 0.06, ww = w * 0.88, y0 = nom === 'verres' ? h * (0.1 + 0.08 * (i % 2)) : h * 0.12;
        c.fillStyle = 'rgba(150,190,220,.16)'; c.fillRect(x, y0, ww, h - y0 - 4);
        c.fillStyle = i === 2 ? 'rgba(40,110,220,.55)' : 'rgba(170,210,235,.22)'; c.fillRect(x + 3, y0 + h * 0.2, ww - 6, h * 0.78 - y0);
        c.strokeStyle = 'rgba(220,240,255,.8)'; c.lineWidth = 3; c.strokeRect(x, y0, ww, h - y0 - 4);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(x, y0 + h * 0.2); c.lineTo(x + ww, y0 + h * 0.2); c.stroke();
        if (nom === 'verres') { c.beginPath(); c.moveTo(x + ww / 2, y0 - 8); c.lineTo(x + ww / 2, h * 0.7); c.stroke(); c.fillStyle = '#eaf6ff'; for (let k = 0; k < 7; k++) c.fillRect(x + ww / 2 - 8 + al() * 12, h * 0.6 + al() * 26, 9, 9); }
      }
    } else if (nom === 'lanterne') {
      bloc(l * 0.2, h * 0.34, l * 0.55, h * 0.5, 14, '#d8ad5e', '#4a2f12');
      bloc(l * 0.34, h * 0.06, l * 0.14, h * 0.3, 6, '#2b2b30', '#0c0c10');
      bloc(l * 0.7, h * 0.46, l * 0.26, h * 0.24, 10, '#f0cd7c', '#6a4716');
      c.fillStyle = '#cfe6ff'; c.beginPath(); c.ellipse(l * 0.95, h * 0.58, l * 0.035, h * 0.1, 0, 0, 7); c.fill();
      bloc(l * 0.14, h * 0.84, l * 0.7, h * 0.14, 5, '#5a3a20', '#24150a');
    } else if (nom === 'geode') {
      roc(l * 0.5, h * 0.58, l * 0.48, h * 0.42, '#8a7360', '#2e231c');
      roc(l * 0.34, h * 0.45, l * 0.16, h * 0.15, '#a08c78', '#3a2e26');
    } else if (nom === 'caillou-gris') roc(l * 0.5, h * 0.55, l * 0.47, h * 0.44, '#a9adb4', '#3b3e47');
    else if (nom === 'cailloux') { roc(l * 0.2, h * 0.64, l * 0.18, h * 0.34, '#9c7a5c', '#3d2a1c'); roc(l * 0.55, h * 0.52, l * 0.22, h * 0.45, '#8d6a50', '#352417'); roc(l * 0.84, h * 0.72, l * 0.14, h * 0.27, '#a5876a', '#453020'); }
    else if (nom === 'coffret') {
      bloc(l * 0.03, h * 0.36, l * 0.94, h * 0.62, 12, '#7a5232', '#2c1a0e');
      bloc(l * 0.1, h * 0.2, l * 0.8, h * 0.44, 8, '#1b2a5a', '#070c22');
      c.strokeStyle = '#dff0ff'; c.lineWidth = 3; c.lineCap = 'round';
      for (let k = 0; k < 6; k++) { const u = k * Math.PI / 3; const x = l * 0.5, y = h * 0.42, R = h * 0.19; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(u) * R * 1.5, y + Math.sin(u) * R * 0.8); for (const d of [0.45, 0.7]) for (const s of [-1, 1]) { const px = x + Math.cos(u) * R * 1.5 * d, py = y + Math.sin(u) * R * 0.8 * d; c.moveTo(px, py); c.lineTo(px + Math.cos(u + s) * R * 0.42, py + Math.sin(u + s) * R * 0.24); } c.stroke(); }
    } else if (nom === 'chaufferette') {
      bloc(l * 0.02, h * 0.3, l * 0.96, h * 0.68, 60, 'rgba(200,225,240,.75)', 'rgba(90,130,170,.55)');
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.beginPath(); c.roundRect(l * 0.07, h * 0.39, l * 0.86, h * 0.5, 46); c.stroke();
      c.fillStyle = '#e9eef2'; c.beginPath(); c.ellipse(l * 0.3, h * 0.64, l * 0.07, h * 0.11, 0, 0, 7); c.fill();
    } else if (nom === 'creuset') { bloc(l * 0.12, h * 0.3, l * 0.76, h * 0.68, 26, '#8b929e', '#23262e'); c.fillStyle = degrade('#e9d0f0', '#4d8fa0'); c.beginPath(); c.ellipse(l * 0.5, h * 0.3, l * 0.38, h * 0.14, 0, 0, 7); c.fill(); }
    else if (nom === 'boite-plaques') { bloc(l * 0.04, h * 0.5, l * 0.92, h * 0.48, 8, '#8a5c34', '#301c0c'); for (let k = 0; k < 7; k++) { c.fillStyle = 'rgba(190,220,240,.45)'; c.fillRect(l * (0.1 + k * 0.115), h * (0.14 + (k % 3) * 0.05), l * 0.07, h * 0.4); c.strokeStyle = '#d8ac5c'; c.lineWidth = 3; c.strokeRect(l * (0.1 + k * 0.115), h * (0.14 + (k % 3) * 0.05), l * 0.07, h * 0.4); } }
    else if (nom === 'carnet') { bloc(l * 0.03, h * 0.45, l * 0.94, h * 0.5, 14, '#7d3f26', '#2a120a'); bloc(l * 0.06, h * 0.82, l * 0.9, h * 0.1, 4, '#efe2c4', '#a08c66'); }
    else if (nom === 'bougie') { bloc(l * 0.2, h * 0.86, l * 0.6, h * 0.12, 14, '#c99b52', '#4a3014'); bloc(l * 0.36, h * 0.3, l * 0.28, h * 0.58, 8, '#f6ead0', '#b79f72'); }
    else if (nom === 'bouilloire') { roc(l * 0.46, h * 0.66, l * 0.36, h * 0.34, '#4a4f58', '#101218'); c.strokeStyle = '#2b2e36'; c.lineWidth = 13; c.beginPath(); c.arc(l * 0.46, h * 0.38, l * 0.24, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(l * 0.74, h * 0.64); c.lineTo(l * 0.96, h * 0.4); c.stroke(); }
    else if (nom === 'tasse') { bloc(l * 0.14, h * 0.36, l * 0.56, h * 0.62, 16, '#e6e9ee', '#7f8a9c'); c.strokeStyle = '#c3cad4'; c.lineWidth = 12; c.beginPath(); c.arc(l * 0.72, h * 0.64, h * 0.17, -1.4, 1.4); c.stroke(); c.fillStyle = '#35507c'; c.fillRect(l * 0.14, h * 0.36, l * 0.56, 8); }
    else if (nom === 'pomme-pin') for (let k = 0; k < 46; k++) { const t = k / 46; c.fillStyle = 'hsl(24,38%,' + (16 + al() * 22) + '%)'; c.beginPath(); c.ellipse(l * 0.5 + (al() - 0.5) * l * 0.75 * Math.sin(t * 2.6 + 0.4), h * (0.12 + t * 0.8), l * 0.14, h * 0.07, al() - 0.5, 0, 7); c.fill(); }
    else if (nom === 'sapin') { c.strokeStyle = '#4a3018'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, h * 0.8); c.quadraticCurveTo(l * 0.5, h * 0.5, l, h * 0.7); c.stroke(); c.lineWidth = 2.4; for (let k = 0; k < 260; k++) { const t = al(), x = t * l, y = h * 0.8 - Math.sin(t * 3.14) * h * 0.22; c.strokeStyle = 'hsl(150,34%,' + (14 + al() * 22) + '%)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + al() * 40 - 8, y + (al() - 0.6) * 90); c.stroke(); } }
    return cv;
  }

  /* ── la vitre de secours, tant que celle du banc « vitre » manque : aube sur la forêt, fougères de givre aux bords ── */
  function vitreSecours(l, h) {
    const cv = document.createElement('canvas'); cv.width = l; cv.height = h;
    const fond = document.createElement('canvas'); fond.width = l; fond.height = h;
    const gel = document.createElement('canvas'); gel.width = l; gel.height = h;
    const c = fond.getContext('2d'), al = N.alea(1912);
    let g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1c2f5e'); g.addColorStop(0.45, '#5d76ab'); g.addColorStop(0.66, '#c99aa6'); g.addColorStop(0.74, '#f4c58e'); g.addColorStop(0.75, '#8d9bc2'); g.addColorStop(1, '#4d6292');
    c.fillStyle = g; c.fillRect(0, 0, l, h);
    for (let plan = 0; plan < 3; plan++) {
      const base = h * (0.74 + plan * 0.05), ton = ['rgba(92,100,140,.55)', 'rgba(48,56,90,.8)', 'rgba(20,24,40,.96)'][plan];
      c.strokeStyle = ton; c.fillStyle = ton; c.lineCap = 'round';
      const branche = (x, y, a, long, ep, n) => {
        const x2 = x + Math.cos(a) * long, y2 = y + Math.sin(a) * long;
        c.lineWidth = ep; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
        if (n > 0) for (let k = 0; k < 2; k++) branche(x2, y2, a + (k ? 1 : -1) * (0.25 + al() * 0.5), long * (0.62 + al() * 0.18), ep * 0.62, n - 1);
      };
      for (let i = 0; i < 9 - plan * 2; i++) branche(al() * l, base + al() * h * 0.08, -Math.PI / 2 + (al() - 0.5) * 0.2, h * (0.09 + plan * 0.05) * (0.7 + al()), 2 + plan * 3.4, 5);
      c.fillStyle = ['#8694bd', '#9fb0d4', '#c3d2ee'][plan]; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= l; x += l / 12) c.lineTo(x, base + h * 0.05 + Math.sin(x * 0.013 + plan * 2) * h * 0.02);
      c.lineTo(l, h); c.fill();
    }
    const d = gel.getContext('2d');
    d.lineCap = 'round';
    const fougere = (x, y, a, long, ep, n) => {
      let px = x, py = y, u = a;
      const pas = 9;
      for (let i = 0; i < pas && long > 3; i++) {
        u += (al() - 0.5) * 0.22 + 0.03;
        const nx = px + Math.cos(u) * long / pas, ny = py + Math.sin(u) * long / pas;
        d.strokeStyle = 'rgba(220,236,255,' + (0.16 + 0.34 * al()) + ')'; d.lineWidth = ep * (1 - i / pas * 0.7);
        d.beginPath(); d.moveTo(px, py); d.lineTo(nx, ny); d.stroke();
        if (n > 0 && i > 0) for (const s of [-1, 1]) fougere(nx, ny, u + s * 0.95, long * 0.34 * (1 - i / pas * 0.6), ep * 0.55, n - 1);
        px = nx; py = ny;
      }
    };
    const panneaux = [[0, 0, 0.475, 0.47], [0.522, 0, 0.478, 0.47], [0, 0.525, 0.475, 0.475], [0.522, 0.525, 0.478, 0.475]];
    for (const [ax, ay, al2, ah] of panneaux) {
      const x = ax * l, y = ay * h, w = al2 * l, t = ah * h;
      for (const [cx, cy, a0] of [[x, y + t, -0.75], [x + w, y + t, -2.4]]) for (let k = 0; k < 4; k++) fougere(cx, cy, a0 + (al() - 0.5) * 1.3, h * (0.12 + al() * 0.2), 2.4, 2);
      let v = d.createLinearGradient(0, y + t, 0, y + t * 0.55); v.addColorStop(0, 'rgba(215,232,255,.55)'); v.addColorStop(1, 'rgba(215,232,255,0)');
      d.fillStyle = v; d.fillRect(x, y + t * 0.5, w, t * 0.5);
    }
    const x = cv.getContext('2d');
    let prec = -1;
    /* la photo de la forêt, si le banc de la vitre l'a apportée */
    N.image('vitre-foret').then((img) => {
      if (!img) return;
      const k = Math.max(l / img.width, h / img.height);
      c.drawImage(img, (l - img.width * k) / 2, (h - img.height * k) * 0.62, img.width * k, img.height * k);
      prec = -1;
    });
    return {
      canvas: cv,
      image(t) {
        if (prec >= 0 && t - prec < 0.4) return false;
        prec = t;
        x.drawImage(fond, 0, 0);
        const lueur = 0.5 + 0.5 * Math.sin(t * 0.05);
        g = x.createRadialGradient(l * 0.6, h * 0.75, 4, l * 0.6, h * 0.75, l * 0.4);
        g.addColorStop(0, 'rgba(255,190,130,' + (0.16 + 0.2 * lueur) + ')'); g.addColorStop(1, 'rgba(255,190,130,0)');
        x.fillStyle = g; x.fillRect(0, 0, l, h);
        x.drawImage(gel, 0, 0);
        return true;
      },
      detruire() {}
    };
  }

  const VS = `#version 300 es
  layout(location=0) in vec2 a;               // coin (0..1)
  uniform vec2 uC[4];                         // quatre coins dans le repère de la photo : haut-g, haut-d, bas-g, bas-d
  uniform vec4 uVue;                          // échelle (px écran / unité), décalage x, y, rapport inutile
  uniform vec2 uEcran;
  uniform vec4 uUV;
  out vec2 vUV; out vec2 vM; out vec2 vQ;
  void main(){
    vec2 p = mix(mix(uC[0],uC[1],a.x), mix(uC[2],uC[3],a.x), a.y);
    vM = p; vQ = a; vUV = uUV.xy + a * uUV.zw;
    vec2 s = p * uVue.x + uVue.yz;
    gl_Position = vec4(s.x / uEcran.x * 2.0 - 1.0, 1.0 - s.y / uEcran.y * 2.0, 0.0, 1.0);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 vUV; in vec2 vM; in vec2 vQ;
  uniform sampler2D uT;
  uniform int uMode;          // 0 image · 1 objet éclairé · 2 ombre (silhouette) · 3 tache douce · 4 flamme · 5 vignettage
  uniform vec4 uTeinte;
  uniform vec2 uTex;          // un texel
  uniform float uFeu, uAube, uT0, uPresse;
  out vec4 o;
  void main(){
    if(uMode==0){ vec4 c = texture(uT, vUV);
      /* lueur du poêle qui respire sur la boiserie, à droite */
      float d = length((vM - vec2(2150.0, 760.0)) / vec2(820.0, 640.0));
      float chaud = exp(-min(d*d*2.2, 30.0));
      c.rgb *= 1.0 + vec3(0.42, 0.2, 0.05) * chaud * (uFeu - 0.55);
      float froid = exp(-min(dot((vM - vec2(1020.0, 800.0)) / vec2(900.0, 260.0), (vM - vec2(1020.0, 800.0)) / vec2(900.0, 260.0)), 30.0));
      c.rgb *= 1.0 + vec3(0.02, 0.05, 0.1) * froid * uAube;
      o = c * uTeinte; return; }
    if(uMode==1){ vec4 c = texture(uT, vUV);
      if(c.a < 0.003) discard;
      vec3 col = c.rgb / max(c.a, 0.004);
      /* couleur d'ensemble : la nuit de la cabane, un jour froid par derrière, le poêle à droite */
      float droite = clamp((vM.x - 500.0) / 1500.0, 0.0, 1.0);
      vec3 amb = mix(vec3(0.66, 0.75, 0.93), vec3(1.02, 0.84, 0.68), droite * droite * (0.6 + 0.5 * uFeu));
      col *= amb * (0.92 + 0.16 * (1.0 - vQ.y));
      /* liseré : là où la silhouette s'arrête vers la fenêtre (haut) ou vers le poêle (droite) */
      float haut = c.a - texture(uT, vUV - vec2(0.0, uTex.y * 3.0)).a;
      float dr = c.a - texture(uT, vUV + vec2(uTex.x * 3.0, 0.0)).a;
      col += vec3(0.45, 0.6, 0.9) * max(haut, 0.0) * 0.55 * (0.7 + 0.3 * uAube);
      col += vec3(1.0, 0.55, 0.2) * max(dr, 0.0) * droite * 0.8 * uFeu;
      col *= 1.0 - 0.22 * smoothstep(0.82, 1.0, vQ.y);       // le pied s'assombrit au contact du bois
      col += vec3(0.16, 0.14, 0.1) * uPresse;
      o = vec4(col * c.a, c.a) * uTeinte.a; return; }
    if(uMode==2){ float a = texture(uT, vUV).a; o = vec4(0.0, 0.0, 0.0, a * uTeinte.a * (1.0 - 0.6 * (1.0 - vQ.y))); return; }
    if(uMode==3){ float d = length(vQ * 2.0 - 1.0); float a = smoothstep(1.0, 0.0, d); a *= a;
      o = vec4(uTeinte.rgb * a * uTeinte.a, a * uTeinte.a); return; }
    if(uMode==4){ vec2 p = vQ * 2.0 - 1.0;                    // flamme : goutte qui danse
      p.x += sin(uT0 * 7.3 + p.y * 2.4) * 0.09 * (1.0 - p.y) + sin(uT0 * 13.1) * 0.03 * (1.0 - p.y);
      float l = 0.42 * sqrt(max(0.0, 1.0 - (p.y - 0.25) * (p.y - 0.25) * 1.8)) * smoothstep(-1.05, 0.5, p.y);
      float a = l > 0.004 ? 1.0 - smoothstep(l * 0.35, l, abs(p.x)) : 0.0;
      vec3 col = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.94, 0.72), smoothstep(-0.2, 0.55, p.y));
      col = mix(col, vec3(0.3, 0.45, 1.0), smoothstep(0.68, 0.9, p.y));
      o = vec4(col * a * 1.15, a * 0.8); return; }
    vec2 p = vQ * 2.0 - 1.0; float a = smoothstep(0.55, 1.45, length(p * vec2(0.92, 1.0)));
    o = vec4(0.012, 0.014, 0.03, 1.0) * a * uTeinte.a;
  }`;

  CR.bancs.rebord = {
    id: 'rebord', nom: 'La cabane', phrase: 'Tout est posé près de la même fenêtre.',
    creer(hote, ctx) {
      const toile = N.toile(hote, { budget: 2.0e6, dprMax: 2 }), cv = toile.canvas;
      const gl = N.gl(cv, { premultipliedAlpha: false });
      const calque = N.el('div', 'cr-rebord-noms'); hote.appendChild(calque);
      let prog, vao, texFond = null, texVitre, fondPret = false, vivant = true, actif = true;
      const objets = OBJETS.map((o, i) => Object.assign({ i, tex: null, ombre: null, r: RAPPORTS[o.img] || 1, presse: 0 }, o));
      let vitre = null, vitreMienne = false, vitreT = -9, vitreNeuve = true;
      let l = 1, h = 1, dims = null, K = 1;                    // K : px CSS par unité de la photo
      let cx = 960, cy = H0 / 2, zoom = 1, vit = 0;            // centre regardé, approche
      let anim = null, touche = null, dernier = 0, temps = 0, sens = 1;
      const hasard = N.alea(77);
      const poussieres = Array.from({ length: 46 }, () => ({ x: 340 + hasard() * 1500, y: 250 + hasard() * 760, v: 0.4 + hasard(), p: hasard() * 7, r: 1.4 + hasard() * 2.6 }));
      const neige = Array.from({ length: 90 }, () => ({ x: hasard() * FEN[2], y: hasard() * FEN[3], v: 14 + hasard() * 30, p: hasard() * 7, r: 1.2 + hasard() * 3 }));

      const texture = (source, o) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        const mip = !(o && o.lisse);
        if (mip) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      /* silhouette floutée d'un objet, pour son ombre (par réductions successives, sans filtre du canvas 2D) */
      const silhouette = (img, w, ht) => {
        const petit = document.createElement('canvas'); petit.width = 40; petit.height = Math.max(8, Math.round(40 * ht / w));
        const c = petit.getContext('2d'); c.drawImage(img, 3, 3, petit.width - 6, petit.height - 6);
        const grand = document.createElement('canvas'); grand.width = 96; grand.height = Math.max(8, Math.round(96 * ht / w));
        const d = grand.getContext('2d'); d.imageSmoothingQuality = 'high'; d.drawImage(petit, 0, 0, grand.width, grand.height);
        return grand;
      };
      const imagesObjets = {};
      function preparerObjet(o, img) {
        const w = img.width, ht = img.height;
        imagesObjets[o.id] = img;
        o.r = w / ht * (o.plat || 1); o.tw = w; o.th = ht;
        o.tex = texture(img); o.ombre = texture(silhouette(img, w, ht), { lisse: true });
      }
      let images = {};
      function batir() {
        prog = N.programme(gl, VS, FS);
        vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        texVitre = texture(vitre.canvas, { lisse: true }); vitreNeuve = false;
        fondPret = false; texFond = null;
        if (images.fond) { texFond = texture(images.fond); fondPret = true; }
        for (const o of objets) preparerObjet(o, images[o.img] || secours(o.img, RAPPORTS[o.img] || 1));
      }
      try { if (CR.vitreVignette) vitre = CR.vitreVignette(768, 356); } catch (e) { console.warn('vitre : ' + e.message); vitre = null; }
      if (!vitre) { vitre = vitreSecours(768, 356); vitreMienne = true; }
      if (gl) batir();
      const garde = gl && window.SOCLE && SOCLE.gardeGL ? SOCLE.gardeGL(cv, { perdu() {}, restaure() { batir(); } }) : null;
      const lues = []; lues.push(N.image('rebord-fond').then((img) => { if (!vivant || !img) return; images.fond = img; if (gl) { texFond = texture(img); fondPret = true; } }));
      for (const nom of [...new Set(objets.map((o) => o.img))]) lues.push(N.image('rebord-obj-' + nom).then((img) => {
        if (!vivant || !img || !gl) return;
        images[nom] = img;
        objets.filter((o) => o.img === nom).forEach((o) => preparerObjet(o, img));
      }));

      /* ── étiquettes : le nom de chaque chose, tant que l'interface est là ── */
      const noms = objets.filter((o) => o.nom).map((o) => {
        const e = N.el('span', 'cr-etiquette cr-rebord-nom', N.esc(o.nom)); calque.appendChild(e); return { o, e };
      });

      /* ── caméra ── */
      const echelleBase = () => Math.max(l / L0, h / H0);
      const borne = (v, demi, max) => (demi * 2 >= max ? max / 2 : Math.max(demi, Math.min(max - demi, v)));
      function vue() {
        K = echelleBase() * zoom;
        const px = borne(cx, l / K / 2, L0), py = borne(cy, h / K / 2, H0);
        return { k: K, dx: l / 2 - px * K, dy: h / 2 - py * K, px, py };
      }
      /* la barre des lieux couvre le bas de l'écran : on regarde le rebord aussi bas que la boiserie le permet, pour que les objets
         du premier rang restent au-dessus d'elle (téléphone couché : la photo est plus haute que l'écran) */
      const assise = () => borne(H0, h / echelleBase() / 2, H0);
      const boite = (o) => { const w = o.h * o.r; return [o.x - w / 2, o.y - o.h, w, o.h]; };
      function sous(x, y) {
        const v = vue(), u = (x - v.dx) / v.k, w = (y - v.dy) / v.k, marge = 12 / v.k;
        let pris = null, mieux = 1e9;
        for (const o of objets) {
          if (!o.banc && !o.action) continue;
          const [bx, by, bl, bh] = boite(o);
          const d = Math.max(bx - u, u - bx - bl, by - w, w - by - bh, 0) + (u > bx + bl * 0.2 && u < bx + bl * 0.8 ? 0 : 0.01); // dedans, puis au plus près ; à égalité, le dernier dessiné est devant
          if (d < marge && (!pris || d <= mieux)) { pris = o; mieux = d; }
        }
        if (!pris) for (const { o, e } of noms) { if (e.style.display === 'none') continue; const r = e.getBoundingClientRect(), q = hote.getBoundingClientRect(); if (x + q.left > r.left && x + q.left < r.right && y + q.top > r.top - 4 && y + q.top < r.bottom + 4) return o; } // l'étiquette aussi se touche
        if (!pris && u > FEN[0] && u < FEN[0] + FEN[2] && w > FEN[1] && w < FEN[1] + FEN[3]) return { id: 'fenetre', banc: 'vitre', cible: 'fenetre', x: Math.max(FEN[0] + 300, Math.min(FEN[0] + FEN[2] - 300, u)), y: FEN[1] + FEN[3] / 2 + 1, h: 2 };
        return pris;
      }

      /* ── gestes ── */
      const pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const bas = (e) => {
        if (anim || touche) return;
        const [x, y] = pos(e), o = sous(x, y);
        cx = vue().px;
        touche = { id: e.pointerId, x, y, x0: x, y0: y, t: e.timeStamp, te: e.timeStamp, bouge: false, o };
        vit = 0; dernier = temps;
        if (o) o.presse = 1;
        try { hote.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
      };
      const bouge = (e) => {
        if (!touche || e.pointerId !== touche.id) return;
        const [x, y] = pos(e);
        if (!touche.bouge && Math.hypot(x - touche.x0, y - touche.y0) > 10) { touche.bouge = true; if (touche.o) touche.o.presse = 0; }
        if (touche.bouge) {
          const d = -(x - touche.x) / K, dtm = Math.max(8, e.timeStamp - touche.te) / 1000;
          cx = borne(cx + d, l / K / 2, L0);
          vit = vit * 0.4 + (d / dtm) * 0.6;
        }
        touche.x = x; touche.y = y; touche.te = e.timeStamp; dernier = temps;
      };
      const haut = (e) => {
        if (!touche || e.pointerId !== touche.id) return;
        const t = touche; touche = null; dernier = temps;
        if (t.o) t.o.presse = 0;
        if (e.type === 'pointercancel') { vit = 0; return; }
        if (e.timeStamp - t.te > 90) vit = 0;
        if (!t.bouge && e.timeStamp - t.t < 700 && t.o) entrer(t.o);
      };
      hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', bouge);
      hote.addEventListener('pointerup', haut); hote.addEventListener('pointercancel', haut);
      const molette = (e) => { cx = borne(vue().px + (e.deltaX || e.deltaY) / K, l / K / 2, L0); dernier = temps; };
      hote.addEventListener('wheel', molette, { passive: true });

      const but = (o) => ({ x: o.x, y: o.y - o.h / 2, z: o.id === 'fenetre' ? 1.9 : Math.max(1.8, Math.min(4.2, (h * 0.34) / (o.h * echelleBase()))) });
      function entrer(o) {
        ctx.son.jouer(o.banc === 'cuve' || o.banc === 'jardin' ? 'verre' : o.banc === 'pierre' ? 'pierre' : o.banc === 'lanterne' ? 'metal' : 'bois', { force: 0.5 });
        /* après le « click » que le toucher va encore émettre, sinon il referme la feuille à peine ouverte */
        if (o.action) { setTimeout(() => ctx.action && ctx.action(o.action), 80); return; }
        const v = vue(), b = but(o);
        retourX = v.px;
        anim = { k: 0, duree: ctx.reduit ? 0.25 : 0.85, de: { x: v.px, y: v.py, z: zoom }, a: b, apres: () => ctx.aller(o.banc, o.cible) };
      }
      let retourX = 1024;

      /* ── dessin ── */
      function quad(x, y, w, ht) { return [x, y, x + w, y, x, y + ht, x + w, y + ht]; }
      function dessiner(t, v, W, H) {
        const k = W / l;
        gl.viewport(0, 0, W, H);
        gl.clearColor(0.02, 0.028, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog); gl.bindVertexArray(vao);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform4f(prog.u('uVue'), v.k * k, v.dx * k, v.dy * k, 0);
        gl.uniform2f(prog.u('uEcran'), W, H);
        gl.uniform1i(prog.u('uT'), 0);
        const doux = ctx.reduit ? 0.25 : 1;
        const feu = 0.82 + doux * (0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 5.9 + 1.3) + 0.04 * Math.sin(t * 11.7));
        const aube = 0.5 + 0.5 * Math.sin(t * 0.045);
        gl.uniform1f(prog.u('uFeu'), feu); gl.uniform1f(prog.u('uAube'), aube); gl.uniform1f(prog.u('uT0'), t);
        const trace = (coins, mode, teinte, uv) => {
          gl.uniform1i(prog.u('uMode'), mode);
          gl.uniform2fv(prog.u('uC[0]'), coins);
          gl.uniform4f(prog.u('uTeinte'), teinte[0], teinte[1], teinte[2], teinte[3]);
          const q = uv || [0, 0, 1, 1];
          gl.uniform4f(prog.u('uUV'), q[0], q[1], q[2], q[3]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        const tache = (x, y, rx, ry, c, a) => trace(quad(x - rx, y - ry, rx * 2, ry * 2), 3, [c[0], c[1], c[2], a]);
        /* 1. dehors */
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texVitre);
        trace(quad(FEN[0], FEN[1], FEN[2], FEN[3]), 0, [1, 1, 1, 1]);
        /* neige qui tombe derrière les carreaux */
        for (const f of neige) {
          const y = (f.y + t * f.v) % FEN[3], x = (f.x + Math.sin(t * 0.5 + f.p) * 16 + FEN[2]) % FEN[2];
          tache(FEN[0] + x, FEN[1] + y, f.r * 1.6, f.r * 1.6, [0.85, 0.9, 1], 0.5);
        }
        /* 2. la boiserie */
        if (fondPret) { gl.bindTexture(gl.TEXTURE_2D, texFond); trace(quad(0, 0, L0, H0), 0, [1, 1, 1, 1]); }
        /* 3. ombres : au contact, puis portées vers l'avant (le jour vient de derrière, le poêle de la droite) */
        for (const o of objets) {
          const [bx, by, bl, bh] = boite(o);
          tache(o.x - bl * 0.03, o.y - 3, bl * 0.62, Math.max(12, bl * 0.085), [0, 0, 0], 0.72);
          gl.bindTexture(gl.TEXTURE_2D, o.ombre);
          const d = Math.min(96, bh * 0.34), g = bl * 0.1 + bh * 0.28;
          trace([bx - g, o.y + d, bx + bl - g, o.y + d, bx + 4, o.y - 8, bx + bl - 4, o.y - 8], 2, [0, 0, 0, 0.5]);
        }
        /* 4. les objets, et ce qui vit dessus */
        for (const o of objets) {
          const [bx, by, bl, bh] = boite(o), souleve = o.presse ? 5 : 0;
          gl.bindTexture(gl.TEXTURE_2D, o.tex);
          gl.uniform2f(prog.u('uTex'), 1 / o.tw, 1 / o.th);
          gl.uniform1f(prog.u('uPresse'), o.presse);
          trace(quad(bx, by - souleve, bl, bh), 1, [1, 1, 1, 1]);
          gl.blendFunc(gl.ONE, gl.ONE);
          if (o.img === 'bougie') {
            tache(o.x, by + 4, 230, 190, [1, 0.55, 0.2], 0.2 * feu);
            trace(quad(o.x - 17, by - 48 + Math.sin(t * 9) * 1.5, 34, 62), 4, [1, 1, 1, 1]);
            tache(o.x, by - 16, 46, 52, [1, 0.66, 0.25], 0.55 * feu);
          } else if (o.img === 'lanterne') {
            tache(bx + bl * 0.9, by + bh * 0.56, 66, 60, [1, 0.78, 0.45], 0.3 * feu);
            tache(bx + bl * 0.45, by + bh * 0.62, 34, 26, [1, 0.6, 0.2], 0.28 * feu);
          } else if (o.img === 'tasse' || o.img === 'bouilloire') {
            const bx0 = o.img === 'tasse' ? o.x - bl * 0.08 : o.x + bl * 0.42, by0 = o.img === 'tasse' ? by + bh * 0.22 : by + bh * 0.3;
            for (let n = 0; n < 9; n++) {
              const u = (t * 0.13 * doux + n / 9 + o.i * 0.37) % 1;
              tache(bx0 + Math.sin(u * 7 + n + t * 0.4) * 22 * u, by0 - u * 190, 14 + 44 * u, 20 + 52 * u, [0.62, 0.68, 0.8], 0.11 * Math.sin(u * 3.14159));
            }
          } else if (o.img === 'coffret') {
            const e = Math.pow(Math.max(0, Math.sin(t * 0.9 + 1)), 8);
            tache(o.x, by + bh * 0.38, bl * 0.34, bh * 0.26, [0.3, 0.5, 1], 0.12 + 0.12 * e);
            tache(o.x + bl * 0.08, by + bh * 0.34, 7 + 20 * e, 7 + 20 * e, [0.9, 0.97, 1], 0.9 * e);
          }
          if (o.img === 'verres' || o.img === 'cuve' || o.img === 'chaufferette' || o.img === 'boite-plaques' || o.img === 'geode' || o.img === 'creuset') {
            for (let n = 0; n < 3; n++) {
              const ph = t * (0.5 + n * 0.17) + o.i * 1.9 + n * 2.3, e = Math.pow(Math.max(0, Math.sin(ph)), 24);
              if (e > 0.01) {
                const px = bx + bl * (0.2 + 0.6 * ((o.i * 0.31 + n * 0.41 + Math.floor(ph / 6.283) * 0.23) % 1)), py = by + bh * (0.25 + 0.5 * ((n * 0.57 + o.i * 0.13) % 1));
                tache(px, py, 26 * e, 4, [0.8, 0.9, 1], e); tache(px, py, 4, 20 * e, [0.8, 0.9, 1], e);
              }
            }
          }
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        /* 5. poussières dans le jour */
        gl.blendFunc(gl.ONE, gl.ONE);
        for (const p of poussieres) {
          const x = p.x + Math.sin(t * 0.11 * p.v + p.p) * 46, y = p.y + Math.sin(t * 0.07 * p.v + p.p * 2) * 30 + ((t * 3 * p.v) % 60);
          tache(x, y, p.r * 1.7, p.r * 1.7, [0.7, 0.8, 1], 0.14 + 0.2 * Math.max(0, Math.sin(t * p.v * 0.8 + p.p)));
        }
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform4f(prog.u('uVue'), 1, 0, 0, 0);
        trace(quad(0, 0, W, H), 5, [0, 0, 0, 0.82]);
        gl.disable(gl.BLEND);
      }

      function placerNoms(v) {
        const cache = !!anim || zoom > 1.05;
        for (const { o, e } of noms) {
          const x = o.x * v.k + v.dx, y = o.y * v.k + v.dy;
          const vu = !cache && x > 24 && x < l - 24;
          e.style.display = vu ? '' : 'none';
          if (vu) {
            /* premier rang : sous l'objet ; sur un écran bas, où la barre des lieux est juste dessous, sur son pied (en quinconce) */
            const py = o.y > 920 && !o.dessus ? (h > 430 ? y + 5 : y - (o.id === 'blanche' || o.id === 'fluorite' ? 40 : 21)) : (o.y - o.h) * v.k + v.dy - 22;
            e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translateX(-50%)';
          }
        }
      }

      return {
        taille(L, Ht, dpr) {
          const premier = l === 1;
          l = Math.max(1, L); h = Math.max(1, Ht);
          dims = toile.tailler(l, h, dpr, ctx.qualite.echelle);
          if (premier) cx = 1024;
          cx = borne(cx, l / echelleBase() / 2, L0); cy = assise();
        },
        image(t, dt) {
          if (!gl || gl.isContextLost() || !dims || !actif) return;
          temps = t;
          if (vitre && t - vitreT > 0.12) {
            vitreT = t;
            let neuf = false;
            try { neuf = vitre.image(t, Math.min(0.5, t - dernierVitre || 0.12)); }
            catch (e) { console.warn('vitre : ' + e.message); vitre = vitreSecours(768, 356); vitreMienne = true; vitre.image(t, 0.1); neuf = true; }
            dernierVitre = t;
            if (neuf !== false || vitreNeuve) {
              vitreNeuve = false;
              gl.bindTexture(gl.TEXTURE_2D, texVitre);
              gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vitre.canvas);
            }
          }
          if (anim) {
            anim.k = Math.min(1, anim.k + dt / anim.duree);
            const u = anim.k * anim.k * (3 - 2 * anim.k);
            cx = anim.de.x + (anim.a.x - anim.de.x) * Math.min(1, u * 1.35);
            cy = anim.de.y + (anim.a.y - anim.de.y) * Math.min(1, u * 1.35);
            zoom = anim.de.z * Math.pow(anim.a.z / anim.de.z, u);
            if (anim.k >= 1) { const f = anim.apres; anim = null; if (f) f(); if (!actif) return; }
          } else if (!touche) {
            if (Math.abs(vit) > 4) { cx = borne(cx + vit * dt, l / K / 2, L0); vit *= Math.exp(-dt * 3.2); }
            else if (!ctx.reduit && t - dernier > 14 && l / K < L0 - 4) {   // la pièce se laisse regarder : un lent va-et-vient
              const demi = l / K / 2, avant = borne(cx, demi, L0);
              cx = borne(avant + sens * 11 * Math.min(1, (t - dernier - 14) / 4) * dt, demi, L0);
              if (cx >= L0 - demi - 0.5) sens = -1; else if (cx <= demi + 0.5) sens = 1;
            }
          }
          const v = vue();
          dessiner(t, v, dims.w, dims.h);
          placerNoms(v);
        },
        pretes: () => Promise.all([...lues, vitre && vitre.pretes && vitre.pretes()]).then(() => { vitreT = -9; }),
        actif(oui) { actif = !!oui; if (!oui) { touche = null; anim = null; } else { objets.forEach((o) => (o.presse = 0)); dernier = temps; } },
        /* arrivée depuis un banc : on repart de l'objet et l'on recule */
        ouvrirSur(cible, donnees) {
          if (cible !== 'retour') return;
          anim = null; zoom = 1; cy = assise(); cx = retourX; vit = 0;
          const o = donnees.banc === 'vitre' ? { id: 'fenetre', x: FEN[0] + FEN[2] / 2, y: FEN[1] + FEN[3] / 2 + 1, h: 2 } : objets.find((x) => x.banc === donnees.banc && x.cible === donnees.cible) || objets.find((x) => x.banc === donnees.banc);
          if (!o) return;
          const b = but(o);
          /* on revient à la vue quittée ; si l'objet n'y est pas, on se centre sur lui */
          const demi = l / echelleBase() / 2;
          cx = borne(cx, demi, L0);
          if (o.id !== 'fenetre' && Math.abs(o.x - cx) > demi - 110) cx = borne(o.x, demi, L0);
          anim = { k: 0, duree: ctx.reduit ? 0.2 : 0.8, de: { x: b.x, y: b.y, z: b.z }, a: { x: cx, y: assise(), z: 1 }, apres: null };
          cx = b.x; cy = b.y; zoom = b.z;
        },
        regarder(x) { cx = borne(x, l / echelleBase() / 2, L0); dernier = temps; },
        /* pour les contrôles : où se trouve un objet à l'écran (px CSS) */
        ou(id) { const o = objets.find((x) => x.id === id), v = vue(); if (!o) return null; return { x: o.x * v.k + v.dx, y: (o.y - o.h / 2) * v.k + v.dy, h: o.h * v.k, l: o.h * o.r * v.k }; },
        regler() {}, reglages: () => [], prereglages: () => [], appliquer() {},
        etat: () => ({ v: 1, banc: 'rebord', x: Math.round(vue().px) }),
        restaurer(e) { if (e && e.x) cx = e.x; },
        legende: () => null,
        photo(largeur) {
          const c = document.createElement('canvas'), w = Math.round(largeur || l), ht = Math.round(w * h / l);
          c.width = w; c.height = ht;
          if (gl && !gl.isContextLost() && dims) { dessiner(temps, vue(), dims.w, dims.h); c.getContext('2d').drawImage(cv, 0, 0, w, ht); }
          return Promise.resolve(c);
        },
        detruire() {
          vivant = false;
          hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', bouge);
          hote.removeEventListener('pointerup', haut); hote.removeEventListener('pointercancel', haut); hote.removeEventListener('wheel', molette);
          if (vitre && vitre.detruire) vitre.detruire();
          if (garde && garde.detruire) garde.detruire();
          if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
          calque.remove(); cv.remove();
        },
        memoriser() { retourX = vue().px; },
        annuler() { if (anim && anim.apres) { anim = null; zoom = 1; cy = assise(); cx = retourX; } }
      };
    }
  };
  let dernierVitre = 0;
})(window.CR);
