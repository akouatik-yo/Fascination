/* Le Tisserand du chaos · la chambre de Turing : une instabilité née de la diffusion (modèle de Schnakenberg, 1979).
     ∂u/∂t = Du ∇²u + γ (a − u + u² v)        ∂v/∂t = Dv ∇²v + γ (b − u² v)
   Équilibre uniforme u* = a + b, v* = b / (a + b)². Avec a = 0,1 et b = 0,9 il est stable sans diffusion
   (trace −0,2 γ, déterminant γ²) ; avec diffusion il devient instable à certaines longueurs d'onde dès que
   Dv / Du > 8,6 (condition de Turing, J. D. Murray, « Mathematical Biology »). Deux cuves partent du même équilibre
   et de la même petite perturbation ; seul le rapport Dv / Du diffère.
   Schéma : Euler explicite, pas 1, maille 1, tore, même laplacien à neuf points que le tailleur ; stable tant que Dv · 1,6 < 2. */
(function (CH) {
  'use strict';
  const N = CH.noyau;
  const A = 0.1, B = 0.9, US = A + B, VS = B / (US * US), DV = 1;
  const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uS; uniform vec3 uLoi; // γ, Du, Dv
out vec4 o;
void main(){
  ivec2 n = textureSize(uS, 0), p = ivec2(gl_FragCoord.xy);
  int x0 = p.x == 0 ? n.x-1 : p.x-1, x1 = p.x == n.x-1 ? 0 : p.x+1, y0 = p.y == 0 ? n.y-1 : p.y-1, y1 = p.y == n.y-1 ? 0 : p.y+1;
  vec2 c = texelFetch(uS, p, 0).rg;
  vec2 lap = .2 * (texelFetch(uS, ivec2(x0,p.y),0).rg + texelFetch(uS, ivec2(x1,p.y),0).rg + texelFetch(uS, ivec2(p.x,y0),0).rg + texelFetch(uS, ivec2(p.x,y1),0).rg)
           + .05 * (texelFetch(uS, ivec2(x0,y0),0).rg + texelFetch(uS, ivec2(x1,y0),0).rg + texelFetch(uS, ivec2(x0,y1),0).rg + texelFetch(uS, ivec2(x1,y1),0).rg) - c;
  float uuv = c.r * c.r * c.g;
  o = vec4(c.r + uLoi.y * lap.r + uLoi.x * (.1 - c.r + uuv), c.g + uLoi.z * lap.g + uLoi.x * (.9 - uuv), 0., 1.);
}`;

  CH.schnakenberg = {
    A, B, US, VS, DV,
    /* condition de Turing : la diffusion déstabilise-t-elle l'équilibre à ce rapport Dv / Du ? */
    seuil: () => { const fu = -1 + 2 * US * VS, fv = US * US, gu = -2 * US * VS, gv = -US * US; let d = 1; while (d < 100 && !(d * fu + gv > 0 && (d * fu + gv) ** 2 > 4 * d * (fu * gv - fv * gu))) d += 0.01; return d; },
    creer(gl, o) {
      const l = o.l, h = o.h, loi = { gamma: o.gamma || 0.006, rapport: o.rapport || 40 };
      let PP, a, b, U;
      const faire = () => {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, l, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, f };
      };
      function monter() { PP = N.vgl(gl).programme(null, FS, 'schnakenberg'); U = { s: gl.getUniformLocation(PP.p || PP, 'uS'), loi: gl.getUniformLocation(PP.p || PP, 'uLoi') }; a = faire(); b = faire(); }
      monter();
      const m = {
        l, h, loi, generation: 0,
        get tex() { return a.tex; },
        pas(n = 1) {
          gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.viewport(0, 0, l, h); gl.activeTexture(gl.TEXTURE0);
          gl.useProgram(PP.p || PP); gl.uniform1i(U.s, 0); gl.uniform3f(U.loi, loi.gamma, DV / loi.rapport, DV);
          for (let i = 0; i < n; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.drawArrays(gl.TRIANGLES, 0, 3); const x = a; a = b; b = x; if ((i & 255) === 255) gl.flush(); }
          m.generation += n;
        },
        lire() { const t = new Float32Array(l * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, t); const s = new Float32Array(l * h * 2); for (let i = 0; i < l * h; i++) { s[2 * i] = t[4 * i]; s[2 * i + 1] = t[4 * i + 1]; } return s; },
        ecrire(uv) { const t = new Float32Array(l * h * 4); for (let i = 0; i < l * h; i++) { t[4 * i] = uv[2 * i]; t[4 * i + 1] = uv[2 * i + 1]; t[4 * i + 3] = 1; } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, h, gl.RGBA, gl.FLOAT, t); },
        /* l'équilibre uniforme et une perturbation d'au plus 1 %, tirée d'une graine */
        semer(graine) { const al = N.alea(graine), uv = new Float32Array(l * h * 2); for (let i = 0; i < l * h; i++) { uv[2 * i] = US * (1 + 0.02 * (al() - 0.5)); uv[2 * i + 1] = VS; } m.ecrire(uv); m.generation = 0; },
        /* le doigt : une petite bosse dans u */
        bosse(x, y, r, force) {
          const uv = m.lire();
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const q = 1 - (dx * dx + dy * dy) / (r * r); if (q <= 0) continue; const i = 2 * ((((Math.floor(y) + dy) % h + h) % h) * l + (((Math.floor(x) + dx) % l + l) % l)); uv[i] += force * q; }
          m.ecrire(uv);
        },
        /* écart à l'uniforme : écart type de u */
        ecart() { const uv = m.lire(); let s = 0, s2 = 0; const n = l * h; for (let i = 0; i < n; i++) { s += uv[2 * i]; s2 += uv[2 * i] * uv[2 * i]; } return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)); },
        restaurerGL: monter,
        detruire() { for (const x of [a, b]) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.f); } }
      };
      return m;
    }
  };

  CH.bancs.turing = {
    partagee: true, programmes: () => [[null, FS, 'schnakenberg'], ...CH.matieres.etoffe.programmes()],
    id: 'turing', nom: 'Deux cuves', phrase: 'le même départ : une seule se couvre de motifs',
    creer(hote, ctx) {
      const P = N.partage(), gl = P.gl, cv = P.canvas; P.prendre(hote);
      const R = [CH.matieres.etoffe.creer(gl), CH.matieres.etoffe.creer(gl)];
      let M = null, L = 2, H = 2, dim = { w: 2, h: 2, k: 1 }, pause = false, eveil = true, sale = true, champSale = true, t = 0, vitesse = 420;
      let matiere = 'velours', rapports = [40, 5], gamma = 0.006, courbes = [[], []], depuis = 0, mesures = [0, 0], secours = null;
      const voile = N.el('div', 'ch-turing'), graphe = N.el('canvas', 'ch-turing-courbe'), textes = [N.el('span'), N.el('span')];
      voile.append(textes[0], textes[1], graphe); hote.appendChild(voile);
      const bornes = { canal: 0, bas: 0.55, haut: 1.75 };
      const champ = (i) => Object.assign({ tex: M[i].tex, l: M[i].l, h: M[i].h }, bornes);
      const place = (i) => (H >= L ? [0, i * H / 2, L, H / 2 - 1] : [i * L / 2, 0, L / 2 - 1, H]);
      const zoom = () => { const [, , w, h] = place(0); return Math.max(w / M[0].l, h / M[0].h) * 1.02; };
      /* on arrive quand les premiers motifs pointent (la naissance se revoit avec « Recommencer ») : des pas calculés d'un
         trait sur une grille petite, jusqu'à ce que l'écart à l'uni de la première cuve soit visible */
      function depart(naissance) {
        const [, , w, h] = place(0), a = w / h, long = 176, l = a >= 1 ? long : Math.round(long * a / 8) * 8, hh = a >= 1 ? Math.round(long / a / 8) * 8 : long;
        if (!M || M[0].l !== l || M[0].h !== hh) { if (M) M.forEach((m) => m.detruire()); M = [0, 1].map(() => CH.schnakenberg.creer(gl, { l, h: hh })); }
        M.forEach((m, i) => { m.loi.rapport = rapports[i]; m.loi.gamma = gamma; m.semer(3); });
        courbes = [[], []]; mesurer();
        if (!naissance) while (M[0].generation < 3000) { M.forEach((m) => m.pas(200)); mesurer(); if (mesures[0] > 0.3) break; }
        R.forEach((r) => r.oublier()); champSale = sale = true; secours = null;
      }
      function mesurer() {
        for (let i = 0; i < 2; i++) { mesures[i] = M[i].ecart(); courbes[i].push([M[i].generation, mesures[i]]); if (courbes[i].length > 160) courbes[i] = courbes[i].filter((_, k) => k % 2 === 0); }
        /* en mots : le rapport des vitesses d'étalement, et ce que la mesure montre ; les chiffres sont dans « Les chiffres » */
        for (let i = 0; i < 2; i++) {
          const x = N.nombre(rapports[i], rapports[i] % 1 ? 0.1 : 1);
          textes[i].innerHTML = '<b>L’une des deux substances voyage ' + x + ' fois plus vite que l’autre</b>' +
            (mesures[i] > 0.15 ? 'des motifs sont nés' : rapports[i] > CH.schnakenberg.seuil() ? 'quelque chose se prépare' : 'l’étoffe reste unie');
        }
        tracer(); ctx.son.mesure('turing', { activite: mesures[0] });
      }
      function tracer() {
        const w = graphe.width = 352, h = graphe.height = 144, c = graphe.getContext('2d');
        c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(12,13,26,.74)'; c.fillRect(0, 0, w, h);
        const gmax = Math.max(1, M[0].generation), vmax = Math.max(0.05, ...courbes[0].map((p) => p[1]), ...courbes[1].map((p) => p[1]));
        c.lineWidth = 2.5;
        ['#f0c479', '#6fd8ff'].forEach((col, i) => { c.strokeStyle = col; c.beginPath(); courbes[i].forEach(([g, v], k) => { const x = 8 + (w - 16) * g / gmax, y = h - 8 - (h - 46) * v / vmax; k ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); });
        c.fillStyle = '#f1ecdf'; c.font = '24px system-ui, sans-serif'; c.fillText('les motifs grandissent', 12, 28);
      }
      function dessiner(cible) {
        const k = dim.w / L;
        for (let i = 0; i < 2; i++) {
          const [x, y, w, h] = place(i), ch = champ(i);
          if (champSale) R[i].lire(ch);
          R[i].dessiner(ch, { cible, coin: [Math.round(x * k), Math.round(dim.h - (y + h) * k)], vue: [Math.round(w * k), Math.round(h * k)], centre: [M[i].l / 2, M[i].h / 2], zoom: zoom() * k, style: matiere, t, incline: 0.22 });
        }
        champSale = false;
      }
      function cadrer() { voile.className = 'ch-turing ' + (H >= L ? 'ch-pile' : 'ch-cote'); graphe.style.bottom = (ctx.marges().bas + 4) + 'px'; }

      /* le doigt pose la même bosse au même endroit des deux cuves */
      let bas = false, dernier = null;
      const toucher = (e) => {
        const r = hote.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, i = H >= L ? (py > H / 2 ? 1 : 0) : (px > L / 2 ? 1 : 0), [x, y, w, h] = place(i);
        const cx = M[0].l / 2 + (px - x - w / 2) / zoom(), cy = M[0].h / 2 + (py - y - h / 2) / zoom();
        if (dernier && Math.hypot(cx - dernier[0], cy - dernier[1]) < 3) return; dernier = [cx, cy];
        M.forEach((m) => m.bosse(cx, cy, 6, 0.5)); champSale = sale = true;
      };
      const poser = (e) => { bas = true; dernier = null; toucher(e); }, glisser = (e) => { if (bas) toucher(e); }, lever = () => { if (bas) ctx.emettre('action'); bas = false; };
      const ECOUTES = [['pointerdown', poser], ['pointermove', glisser], ['pointerup', lever], ['pointercancel', lever]];
      let branche = false;
      const brancher = (o) => { if (o === branche) return; branche = o; for (const [n, f] of ECOUTES) hote[o ? 'addEventListener' : 'removeEventListener'](n, f); };
      brancher(true);
      const lacher = P.garde({ perdu() { eveil = false; }, restaure() { M.forEach((m) => m.restaurerGL()); R.forEach((r) => r.restaurer()); if (secours) M.forEach((m, i) => m.ecrire(secours[i])); else depart(); eveil = true; champSale = sale = true; } });
      const retirer = ctx.qualite.ecouter(() => { if (eveil) tailler(); });
      function tailler() { dim = P.tailler(L, H, window.devicePixelRatio || 1, ctx.qualite.echelle); sale = true; }

      const PRE = [
        { id: 'turing', nom: 'La condition de Turing', phrase: 'quarante fois plus vite d’un côté, cinq fois de l’autre : une seule cuve se couvre', r: [40, 5], g: 0.006 },
        { id: 'fin', nom: 'Motif serré', phrase: 'réactions plus rapides : les taches se serrent', r: [40, 5], g: 0.012 },
        { id: 'large', nom: 'Motif large', phrase: 'réactions plus lentes : le motif s’agrandit', r: [40, 5], g: 0.0025 },
        { id: 'seuil', nom: 'Tout près du seuil', phrase: 'de part et d’autre de 8,6 : l’une hésite puis se décide, l’autre reste unie', r: [11, 7], g: 0.012 }
      ];
      let choisi = 'turing';

      const inst = {
        taille(l, h) {
          const tourne = M && (h >= l) !== (H >= L);
          L = Math.max(1, l); H = Math.max(1, h); tailler(); cadrer(); if (!M || tourne) depart();
        },
        image(temps, dt) {
          if (!eveil || !M) return; t = temps;
          if (!pause) { const n = Math.max(1, Math.min(24 * Math.max(1, Math.min(2.5, dt * 60)), Math.round(vitesse * Math.min(dt, 0.5)))) | 0; M.forEach((m) => m.pas(n)); champSale = sale = true; }
          depuis += dt; if (depuis > 0.7 && !pause) { depuis = 0; mesurer(); }
          if (sale) { dessiner(null); sale = false; }
        },
        pause(o) { pause = !!o; }, enPause: () => pause,
        recommencer() { depart(true); },
        revoir: 'Recommencer : revoir la naissance des motifs',
        mesures: () => mesures.slice(),                 // écart à l'uni de chaque cuve
        avancer(n) { M.forEach((m) => m.pas(n)); champSale = sale = true; mesurer(); },
        regler(c, v) {
          if (c === 'matiere') { matiere = v; sale = true; }
          else if (c === 'rapport' || c === 'temoin') { const i = c === 'rapport' ? 0 : 1; rapports[i] = +v; M[i].loi.rapport = +v; mesurer(); }
          else if (c === 'gamma') { gamma = +v / 1000; M.forEach((m) => { m.loi.gamma = gamma; }); }
          else if (c === 'vitesse') vitesse = +v;
        },
        reglages: () => [
          { cle: 'matiere', nom: 'Matière', type: 'choix', valeur: matiere, options: CH.matieres.etoffe.styles.map((s) => ({ id: s.id, nom: s.nom })), groupe: 'matiere' },
          { cle: 'rapport', nom: 'Première cuve : combien de fois plus vite', type: 'curseur', min: 1, max: 60, pas: 0.5, valeur: rapports[0], groupe: 'loi' },
          { cle: 'temoin', nom: 'Seconde cuve : combien de fois plus vite', type: 'curseur', min: 1, max: 60, pas: 0.5, valeur: rapports[1], groupe: 'loi' },
          { cle: 'gamma', nom: 'Rapidité des réactions', type: 'curseur', min: 1.5, max: 16, pas: 0.5, valeur: gamma * 1000, groupe: 'loi' },
          { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 0, max: 1500, pas: 30, valeur: vitesse, unite: 'pas/s', groupe: 'temps' }
        ],
        prereglages: () => PRE.map((p) => ({ id: p.id, nom: p.nom, phrase: p.phrase })),
        appliquer(id) { const p = PRE.find((q) => q.id === id) || PRE[0]; choisi = p.id; rapports = p.r.slice(); gamma = p.g; depart(); ctx.emettre('neuf'); ctx.emettre('reglages'); },
        actions: () => [{ id: 'chiffres', nom: 'Les chiffres', phrase: 'Les mesures des deux cuves.', actif: false }],
        action() {
          const q = (z) => N.nombre(z, 0.001), seuil = N.nombre(CH.schnakenberg.seuil(), 0.01);
          ctx.feuille('Les chiffres', N.el('div', 'ch-sonde', '<table><tr><th></th><th>première cuve</th><th>seconde cuve</th></tr>' +
            '<tr><td>rapport Dv / Du</td><td>' + q(rapports[0]).replace(/,?0+$/, (z) => (z[0] === ',' ? '' : z)) + '</td><td>' + q(rapports[1]).replace(/,?0+$/, (z) => (z[0] === ',' ? '' : z)) + '</td></tr>' +
            '<tr><td>écart à l’uni (écart type de u)</td><td>' + q(mesures[0]) + '</td><td>' + q(mesures[1]) + '</td></tr></table>' +
            '<p>Modèle de Schnakenberg, a = 0,1 et b = 0,9. Des motifs ne peuvent naître que si Dv / Du dépasse ' + seuil + ' (condition de Turing).</p>'));
        },
        legende: () => ({ titre: 'La chambre de Turing', texte: 'Même départ, presque uni. Seule change la vitesse à laquelle les substances s’étalent.' }),
        etat: () => ({ v: 1, banc: 'turing', choisi, rapports: rapports.slice(), gamma, matiere, l: M[0].l, h: M[0].h, generation: M[0].generation, cuves: M.map((m) => N.coder(m.lire())) }),
        restaurer(e) {
          if (!e) return;
          if (e.matiere) matiere = e.matiere;
          if (e.rapports) rapports = e.rapports.slice(); if (e.gamma) gamma = e.gamma;
          if (e.cuves) {
            if (!M || M[0].l !== e.l || M[0].h !== e.h) { if (M) M.forEach((m) => m.detruire()); M = [0, 1].map(() => CH.schnakenberg.creer(gl, { l: e.l, h: e.h })); }
            M.forEach((m, i) => { m.loi.rapport = rapports[i]; m.loi.gamma = gamma; m.ecrire(N.decoder(e.cuves[i])); m.generation = e.generation || 0; });
            courbes = [[], []]; R.forEach((r) => r.oublier()); champSale = true; mesurer();
          }
          sale = true; ctx.emettre('reglages');
        },
        actif(o) { eveil = !!o; brancher(eveil); if (o) { P.prendre(hote); tailler(); cadrer(); champSale = sale = true; } },
        photo(largeur) {
          const w0 = cv.width, h0 = cv.height, d0 = dim, w = Math.min(4096, largeur || 2000), h = Math.round(w * H / L);
          cv.width = w; cv.height = h; dim = { w, h, k: w / L }; dessiner(null);
          const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0);
          cv.width = w0; cv.height = h0; dim = d0; sale = true; return Promise.resolve(c);
        },
        detruire() { brancher(false); retirer(); lacher(); if (M) M.forEach((m) => m.detruire()); R.forEach((r) => r.detruire()); voile.remove(); }
      };
      return inst;
    }
  };
})(window.CH);
