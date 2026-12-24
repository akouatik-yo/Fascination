/* Voyages · boutique — la vie du décor : effets d'ambiance génériques sur un canevas 2D unique, posé sur la scène.
   Chaque effet est décrit par des données (type + paramètres) ; ils se dessinent dans le repère du monde, à la profondeur
   (« plan ») de leur choix, donc suivent la caméra et la parallaxe. Lumières additives (lighter), sprites de halo mis en cache,
   aucune allocation par image. Le nombre de particules s'adapte seul à la cadence mesurée (BT.ambiance.qualite).
   Types : poussiere, flamme, halo, vapeur, bulles, scintillement, yeux, braises.
   Éphémères (au toucher) : etincelles, zzz, onde, bulle, notes, poussiere. Ajouter un effet : BT.effets.nom = (p, m) => ({ maj(dt,t), dessiner(c,t) }). */
(function () {
  'use strict';
  const BT = window.BT;
  const A = (BT.ambiance = { qualite: 1, effets: [], ephemeres: [], monde: { l: 1000, h: 1000 }, canvas: null, ctx: null, dpr: 1, indices: null });

  /* ---- sprites de lumière (un par couleur), dessinés à la taille voulue ---- */
  const lueurs = new Map();
  const rgb = (c) => { c = String(c || '#ffffff').trim(); if (c[0] === '#') { if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; } const m = c.match(/\d+/g); return m ? [+m[0], +m[1], +m[2]] : [255, 255, 255]; };
  A.rgb = rgb;
  A.lueur = (couleur) => {
    let s = lueurs.get(couleur); if (s) return s;
    const [r, g, b] = rgb(couleur); s = document.createElement('canvas'); s.width = s.height = 96;
    const x = s.getContext('2d'), d = x.createRadialGradient(48, 48, 0, 48, 48, 48);
    d.addColorStop(0, `rgba(${r},${g},${b},1)`); d.addColorStop(0.18, `rgba(${r},${g},${b},.55)`); d.addColorStop(0.5, `rgba(${r},${g},${b},.14)`); d.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = d; x.fillRect(0, 0, 96, 96); lueurs.set(couleur, s); return s;
  };
  const halo = (c, couleur, x, y, r, a) => { c.globalAlpha = a; c.drawImage(A.lueur(couleur), x - r, y - r, r * 2, r * 2); };
  const bruit = (t, f, p) => Math.sin(t * f + p) * 0.5 + Math.sin(t * f * 2.31 + p * 1.7) * 0.3 + Math.sin(t * f * 5.17 + p * 0.6) * 0.2;
  const zoneDe = (z, m) => z || [0, 0, m.l, m.h];
  const nombre = (n) => Math.max(1, Math.round(n * A.qualite));

  const E = BT.effets;

  /* poussière dans l'air, et dans un rai de lumière : { zone:[x,y,l,h], n, couleur, taille, vitesse, derive:[vx,vy],
     rai:{ de:[x,y], vers:[x,y], largeur, couleur, force } } */
  E.poussiere = (p, m) => {
    const z = zoneDe(p.zone, m), N = p.n || 60, R = BT.hasard(p.graine || 11), rai = p.rai, vit = p.vitesse || 6, d = p.derive || [2, -1.5];
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], ph: R() * 6.28, f: 0.4 + R() * 1.4, r: (p.taille || 2.2) * (0.5 + R()), v: 0.5 + R() });
    let ax = 0, ay = 0, L = 1, nx = 0, ny = 0, W = 1;
    if (rai) { ax = rai.de[0]; ay = rai.de[1]; const dx = rai.vers[0] - ax, dy = rai.vers[1] - ay; L = Math.hypot(dx, dy); nx = -dy / L; ny = dx / L; W = rai.largeur || 120; }
    const forme = rai && rai.forme !== false ? () => rai : null;
    return {
      maj(dt, t) {
        for (const q of P) {
          q.x += (d[0] * q.v + Math.sin(t * q.f + q.ph) * vit) * dt; q.y += (d[1] * q.v + Math.cos(t * q.f * 0.8 + q.ph) * vit * 0.7) * dt;
          if (q.x < z[0]) q.x += z[2]; else if (q.x > z[0] + z[2]) q.x -= z[2];
          if (q.y < z[1]) q.y += z[3]; else if (q.y > z[1] + z[3]) q.y -= z[3];
        }
      },
      dessiner(c, t) {
        c.globalCompositeOperation = 'lighter';
        if (forme) { // le rai lui-même : un ruban très doux
          const [r, g, b] = rgb(rai.couleur || '#ffe2a8'), f = rai.force == null ? 0.16 : rai.force, w0 = W * 0.45, w1 = W * 0.5;
          const gr = c.createLinearGradient(ax, ay, ax + (rai.vers[0] - ax), ay + (rai.vers[1] - ay));
          gr.addColorStop(0, `rgba(${r},${g},${b},${f})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
          c.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.7); c.fillStyle = gr;
          c.beginPath(); c.moveTo(ax - nx * w0, ay - ny * w0); c.lineTo(ax + nx * w0, ay + ny * w0); c.lineTo(rai.vers[0] + nx * w1 * 1.6, rai.vers[1] + ny * w1 * 1.6); c.lineTo(rai.vers[0] - nx * w1 * 1.6, rai.vers[1] - ny * w1 * 1.6); c.closePath(); c.fill();
        }
        const n = nombre(P.length), col = p.couleur || '#fff1d2';
        for (let i = 0; i < n; i++) {
          const q = P[i]; let a = 0.18 + 0.12 * Math.sin(t * q.f * 1.7 + q.ph);
          if (forme) { const dx = q.x - ax, dy = q.y - ay; const along = (dx * (rai.vers[0] - ax) + dy * (rai.vers[1] - ay)) / (L * L), side = Math.abs(dx * nx + dy * ny) / (W * (0.5 + along * 0.6)); const dans = along > -0.05 && along < 1.05 ? Math.max(0, 1 - side * side) : 0; a = 0.05 + dans * (0.55 + 0.3 * Math.sin(t * q.f * 2.2 + q.ph)) * (1 - Math.max(0, along) * 0.5); }
          if (a < 0.02) continue; halo(c, col, q.x, q.y, q.r * 3.2, Math.min(1, a));
        }
      },
    };
  };

  /* flamme ou lueur de bougie : { x, y, r, couleur, vivacite, corps (dessine une petite flamme), hauteur, braises } */
  E.flamme = (p) => {
    const ph = (p.x * 0.013 + p.y * 0.007) % 6.28, viv = p.vivacite == null ? 1 : p.vivacite, r = p.r || 60, col = p.couleur || '#ff9a3c', corps = p.corps !== false, hh = p.hauteur || r * 0.7;
    const br = p.braises ? E.braises({ x: p.x, y: p.y - hh * 0.4, l: r * 0.3, n: p.braises, couleur: col, hauteur: r * 2.2 }) : null;
    let e = 0;
    return {
      maj(dt, t) { e = bruit(t, 7 * viv, ph) * 0.5 + bruit(t, 17 * viv, ph + 2) * 0.22; if (br) br.maj(dt, t); },
      dessiner(c, t) {
        c.globalCompositeOperation = 'lighter';
        halo(c, col, p.x, p.y - hh * 0.3, r * (2.6 + e * 0.5), 0.5 + e * 0.25);
        halo(c, '#ffd9a0', p.x, p.y - hh * 0.35, r * (0.9 + e * 0.18), 0.55 + e * 0.2);
        if (corps) {
          const sw = e * hh * 0.18, w = hh * 0.2 * (1 + e * 0.25), top = p.y - hh * (1 + e * 0.12);
          const g = c.createLinearGradient(0, p.y, 0, top); g.addColorStop(0, 'rgba(255,255,230,.95)'); g.addColorStop(0.35, 'rgba(255,196,96,.85)'); g.addColorStop(1, 'rgba(255,110,20,0)');
          c.globalAlpha = 0.9; c.fillStyle = g; c.beginPath(); c.moveTo(p.x - w, p.y); c.bezierCurveTo(p.x - w * 1.1, p.y - hh * 0.5, p.x + sw * 0.4 - w * 0.3, top + hh * 0.3, p.x + sw, top); c.bezierCurveTo(p.x + sw * 0.4 + w * 0.3, top + hh * 0.3, p.x + w * 1.1, p.y - hh * 0.5, p.x + w, p.y); c.closePath(); c.fill();
        }
        if (br) br.dessiner(c, t);
      },
    };
  };

  /* halo qui respire : { x, y, r, couleur, periode, min, max } */
  E.halo = (p) => {
    const T = p.periode || 5, mn = p.min == null ? 0.25 : p.min, mx = p.max == null ? 0.7 : p.max, ph = (p.x * 0.01) % 6.28;
    return { maj() {}, dessiner(c, t) { c.globalCompositeOperation = 'lighter'; const k = 0.5 + 0.5 * Math.sin(t * 6.283 / T + ph); halo(c, p.couleur || '#ffd890', p.x, p.y, (p.r || 120) * (0.92 + 0.1 * k), mn + (mx - mn) * k); } };
  };

  /* vapeur, fumée, brume qui monte : { x, y, l, n, couleur, hauteur, vitesse, taille, opacite, lumineuse } */
  E.vapeur = (p) => {
    const N = p.n || 14, R = BT.hasard(p.graine || 5), H = p.hauteur || 220, vit = p.vitesse || 22, L = p.l || 30, tail = p.taille || 34;
    const P = []; for (let i = 0; i < N; i++) P.push({ age: R(), v: 0.7 + R() * 0.6, dx: (R() - 0.5) * L, ph: R() * 6.28 });
    return {
      maj(dt) { for (const q of P) { q.age += dt * q.v * vit / H; if (q.age > 1) { q.age -= 1; q.dx = (R() - 0.5) * L; q.ph = R() * 6.28; } } },
      dessiner(c, t) {
        c.globalCompositeOperation = p.lumineuse ? 'lighter' : 'source-over';
        const n = nombre(P.length);
        for (let i = 0; i < n; i++) { const q = P[i], k = q.age, a = Math.sin(Math.min(1, k * 1.1) * Math.PI) * (p.opacite == null ? 0.2 : p.opacite); halo(c, p.couleur || '#e8e4f0', p.x + q.dx + Math.sin(t * 0.9 + q.ph + k * 5) * (10 + 30 * k), p.y - k * H, tail * (0.6 + k * 1.8), a); }
      },
    };
  };

  /* bulles qui montent : { zone, n, couleur, vitesse, taille } */
  E.bulles = (p, m) => {
    const z = zoneDe(p.zone, m), N = p.n || 18, R = BT.hasard(p.graine || 21), vit = p.vitesse || 34;
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], r: (p.taille || 7) * (0.4 + R() * 1.1), v: 0.6 + R() * 0.8, ph: R() * 6.28 });
    return {
      maj(dt, t) { for (const q of P) { q.y -= vit * q.v * dt * (0.6 + q.r / 12); q.x += Math.sin(t * 1.3 + q.ph) * 8 * dt; if (q.y < z[1] - 10) { q.y = z[1] + z[3] + 10; q.x = z[0] + R() * z[2]; } } },
      dessiner(c) {
        c.globalCompositeOperation = 'lighter'; const [r, g, b] = rgb(p.couleur || '#bfe9ff'), n = nombre(P.length);
        c.lineWidth = 1.4; for (let i = 0; i < n; i++) { const q = P[i]; c.globalAlpha = 0.5; c.strokeStyle = `rgba(${r},${g},${b},.8)`; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.stroke(); c.globalAlpha = 0.9; c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(q.x - q.r * 0.35, q.y - q.r * 0.38, Math.max(0.8, q.r * 0.18), 0, 6.283); c.fill(); }
      },
    };
  };

  /* scintillements : { zone, n, couleur, taille, rythme } — petites étoiles qui s'allument chacune à son tour */
  E.scintillement = (p, m) => {
    const z = zoneDe(p.zone, m), N = p.n || 14, R = BT.hasard(p.graine || 31), col = p.couleur || '#fff6d6', tail = p.taille || 14;
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], per: (p.rythme || 3.2) * (0.6 + R() * 1.2), ph: R() * 10, s: 0.5 + R() * 0.8 });
    return {
      maj() {},
      dessiner(c, t) {
        c.globalCompositeOperation = 'lighter'; const n = nombre(P.length);
        for (let i = 0; i < n; i++) {
          const q = P[i], k = ((t + q.ph) % q.per) / q.per, a = k < 0.22 ? Math.sin(k / 0.22 * Math.PI) : 0; if (a < 0.02) continue;
          const s = tail * q.s * (0.5 + a * 0.6); halo(c, col, q.x, q.y, s * 0.9, a * 0.6);
          c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(q.x - s, q.y); c.quadraticCurveTo(q.x, q.y, q.x, q.y - s * 1.2); c.quadraticCurveTo(q.x, q.y, q.x + s, q.y); c.quadraticCurveTo(q.x, q.y, q.x, q.y + s * 1.2); c.quadraticCurveTo(q.x, q.y, q.x - s, q.y); c.fill();
        }
      },
    };
  };

  /* yeux dans l'ombre : { postes:[[x,y],…], ecart, taille, couleur, rythme } — une paire apparaît, cligne, s'éteint */
  E.yeux = (p) => {
    const postes = p.postes || [[0, 0]], R = BT.hasard(p.graine || 41), ec = p.ecart || 22, tail = p.taille || 9, col = p.couleur || '#ffd23c', rythme = p.rythme || 9;
    let poste = postes[0], debut = -rythme * R(), duree = 0, regard = 0;
    return {
      maj(dt, t) { if (t > debut + duree) { debut = t + rythme * (0.5 + R()); duree = 2.2 + R() * 2.6; poste = postes[Math.floor(R() * postes.length)]; regard = (R() - 0.5) * 2; } },
      dessiner(c, t) {
        const k = (t - debut) / duree; if (k < 0 || k > 1) return;
        const a = Math.min(1, k * 6, (1 - k) * 6), clign = (k > 0.45 && k < 0.5) || (k > 0.72 && k < 0.76) ? 0.12 : 1;
        c.globalCompositeOperation = 'lighter';
        for (const s of [-1, 1]) { const x = poste[0] + s * ec / 2 + regard * 1.5; halo(c, col, x, poste[1], tail * 2.6, a * 0.5); c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, poste[1], tail * 0.75, tail * 0.42 * clign, s * -0.12, 0, 6.283); c.fill(); c.fillStyle = '#2a0a00'; c.beginPath(); c.ellipse(x + regard * 1.5, poste[1], tail * 0.18, tail * 0.4 * clign, 0, 0, 6.283); c.fill(); }
      },
    };
  };

  /* braises et étincelles qui montent : { x, y, l, n, couleur, hauteur } */
  E.braises = (p) => {
    const N = p.n || 10, R = BT.hasard(p.graine || 17), H = p.hauteur || 160, L = p.l || 30, col = p.couleur || '#ff9a3c';
    const P = []; for (let i = 0; i < N; i++) P.push({ age: R(), v: 0.6 + R() * 0.8, dx: (R() - 0.5) * L, ph: R() * 6.28, s: 1 + R() * 1.6 });
    return {
      maj(dt) { for (const q of P) { q.age += dt * q.v * 0.35; if (q.age > 1) { q.age -= 1; q.dx = (R() - 0.5) * L; q.ph = R() * 6.28; } } },
      dessiner(c, t) { c.globalCompositeOperation = 'lighter'; const n = nombre(P.length); for (let i = 0; i < n; i++) { const q = P[i], k = q.age, a = (1 - k) * Math.min(1, k * 8); halo(c, col, p.x + q.dx + Math.sin(t * 2.1 + q.ph) * (6 + 22 * k), p.y - k * H, q.s * 3.2 * (1 - k * 0.5), a * 0.9); } },
    };
  };

  /* ---- éphémères au toucher : A.jaillir('etincelles', x, y, { couleur }) ---- */
  const J = {
    etincelles(x, y, o) { const R = Math.random, n = 14, P = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, v = 60 + R() * 160; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, s: 1.5 + R() * 2.4 }); } return { vie: 0.9, d(c, k, dt) { c.globalCompositeOperation = 'lighter'; for (const q of P) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 160 * dt; q.vx *= 0.985; halo(c, o.couleur || '#ffe6a0', q.x, q.y, q.s * 3.5, (1 - k) * 0.9); } } }; },
    zzz(x, y, o) { const P = [0, 1, 2].map((i) => ({ dec: i * 0.5, s: 14 + i * 5 })); return { vie: 2.4, d(c, k) { c.globalCompositeOperation = 'source-over'; for (const q of P) { const kk = (k * 2.4 - q.dec) / 1.6; if (kk < 0 || kk > 1) continue; c.globalAlpha = Math.sin(kk * Math.PI) * 0.85; c.fillStyle = o.couleur || '#dfe8ff'; c.font = `italic bold ${q.s}px Georgia, serif`; c.textAlign = 'center'; c.fillText('z', x + 8 + kk * 26 + Math.sin(kk * 6) * 4, y - kk * 60); } } }; },
    onde(x, y, o) { return { vie: 1.1, d(c, k) { c.globalCompositeOperation = 'lighter'; const [r, g, b] = rgb(o.couleur || '#ffe6b0'); for (let i = 0; i < 2; i++) { const kk = Math.max(0, k - i * 0.18); if (!kk) continue; c.globalAlpha = (1 - kk) * 0.7; c.lineWidth = 3 * (1 - kk) + 0.6; c.strokeStyle = `rgb(${r},${g},${b})`; c.beginPath(); c.arc(x, y, 10 + kk * (o.rayon || 70), 0, 6.283); c.stroke(); } } }; },
    bulle(x, y, o) { return { vie: 0.5, d(c, k) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = o.couleur || '#cfeaff'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i * 1.047; c.beginPath(); c.arc(x + Math.cos(a) * (8 + k * 34), y + Math.sin(a) * (8 + k * 34), 3 * (1 - k) + 1, 0, 6.283); c.stroke(); } } }; },
    notes(x, y, o) { const P = [0, 1, 2].map((i) => ({ a: -0.6 + i * 0.6, v: 70 + i * 20 })); return { vie: 1.6, d(c, k) { c.globalCompositeOperation = 'lighter'; for (const q of P) { c.globalAlpha = Math.sin(k * Math.PI) * 0.9; c.fillStyle = o.couleur || '#ffe6a0'; c.font = 'bold 22px Georgia, serif'; c.textAlign = 'center'; c.fillText('♪', x + Math.sin(q.a) * q.v * k, y - Math.cos(q.a) * q.v * k * 1.2); } } }; },
    poussiere(x, y, o) { const R = Math.random, P = []; for (let i = 0; i < 18; i++) P.push({ x: x + (R() - 0.5) * 30, y: y + (R() - 0.5) * 20, vx: (R() - 0.5) * 36, vy: -R() * 30, s: 2 + R() * 3 }); return { vie: 1.8, d(c, k, dt) { c.globalCompositeOperation = 'lighter'; for (const q of P) { q.x += q.vx * dt; q.y += q.vy * dt; halo(c, o.couleur || '#fff1d2', q.x, q.y, q.s * 3, (1 - k) * 0.5); } } }; },
  };
  A.jaillir = (type, x, y, o) => { const f = J[type]; if (!f || A.ephemeres.length > 12) return; const e = f(x, y, o || {}); e.age = 0; A.ephemeres.push(e); BT.horloge.demarrer(); };

  /* ---- chargement et tracé ---- */
  A.init = (canvas) => { A.canvas = canvas; A.ctx = canvas.getContext('2d', { alpha: true }); };
  A.vider = () => { A.effets = []; A.ephemeres = []; };
  A.charger = (liste, monde) => {
    A.vider(); A.monde = monde;
    for (const def of liste || []) { const f = E[def.type]; if (!f) { console.warn('effet inconnu', def.type); continue; } const e = f(def, monde); e.def = def; e.plan = def.plan || 0; A.effets.push(e); }
  };
  A.taille = (vw, vh) => {
    A.dpr = Math.min(window.devicePixelRatio || 1, 1.5) * (A.qualite < 0.6 ? 0.75 : 1);
    A.canvas.width = Math.max(1, Math.round(vw * A.dpr)); A.canvas.height = Math.max(1, Math.round(vh * A.dpr));
  };
  /* la qualité baisse d'un cran si la cadence moyenne reste mauvaise (rendu logiciel, vieille tablette), et ne remonte pas */
  let mauvais = 0;
  A.regler = (dt) => {
    if (BT.horloge.moyenne > 26) mauvais += dt; else mauvais = Math.max(0, mauvais - dt * 0.5);
    if (mauvais > 3 && A.qualite > 0.45) { A.qualite = A.qualite > 0.8 ? 0.7 : 0.45; mauvais = 0; if (A.surQualite) A.surQualite(); }
  };
  // vue : { x, y, s, vw, vh, decalage(plan) → [dx, dy] }
  A.dessiner = (dt, t, vue) => {
    const c = A.ctx; if (!c) return;
    A.regler(dt);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, A.canvas.width, A.canvas.height);
    const k = A.dpr * vue.s, ox = A.dpr * (vue.vw / 2 - vue.x * vue.s), oy = A.dpr * (vue.vh / 2 - vue.y * vue.s);
    for (const e of A.effets) {
      e.maj(dt, t);
      const [dx, dy] = e.plan ? vue.decalage(e.plan) : [0, 0];
      c.setTransform(k, 0, 0, k, ox + dx * k, oy + dy * k); c.globalAlpha = 1; e.dessiner(c, t);
    }
    c.setTransform(k, 0, 0, k, ox, oy);
    for (let i = A.ephemeres.length - 1; i >= 0; i--) { const e = A.ephemeres[i]; e.age += dt; const kk = e.age / e.vie; if (kk >= 1) { A.ephemeres.splice(i, 1); continue; } c.globalAlpha = 1; e.d(c, kk, dt); }
    if (A.indices) A.indices(c, t, dt);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  };
})();
