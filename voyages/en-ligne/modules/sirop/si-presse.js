/* La Lettre dans le sirop · la presse : on pose une feuille sur la cuve, on la soulève, elle a bu l'instant.
   Banc `presse` (CONTRAT.md, 4 et 10). Trois tirages, tous faits du champ de la cuve : le monotype (les concentrations),
   les deux vents (la vorticité de chaque signe), l'écriture des passages (des traceurs emportés pendant une pose).
   presse.poser(source) · source = { banc, titre(), champ(o), etat(), vivre(dt) } ; sans source : SI.essai. */
(function (SI) {
  'use strict';
  const N = SI.noyau, el = N.el, esc = N.esc;
  const TECHS = [{ id: 'monotype', nom: 'Monotype' }, { id: 'vents', nom: 'Deux vents' }, { id: 'passages', nom: 'Passages' }];
  const TAILLES = [{ id: 'petite', nom: 'Petite', m: [.04, .11] }, { id: 'moyenne', nom: 'Moyenne', m: [.075, .165] }, { id: 'grande', nom: 'Grande marge', m: [.16, .28] }];
  const FOV = 28 * Math.PI / 180;
  const planches = [];

  const doux = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => a + (b - a) * k;
  function mult(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; }

  function creer(hote, ctx) {
    const t = N.toile(hote, { budget: 2.4e6, dprMax: 2 });
    const gl = t.canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw new Error('WebGL 2 absent');
    let C = N.vgl(gl);
    const G = SI.presseGL;
    let P = {}, tex = {}, maille = {}, ombre = null, page = null, trace = null, champTex = { vue: null, prise: null }, essai = null;
    let L = 390, H = 780, K = 1;
    let source = null, lumiere = 'blanc', actif = true, enPause = false;
    let force = 1, retouche = false, aPrendre = 0, encrage = null, revele = 1, avant = 0;
    let technique = 'monotype', seuil = 0.10, duree = 3.5, tourner = 0, miroir = true, taille = 'moyenne';
    let phase = 'cuve', tps = 0, pli = 0, vol = 0, poseK = 0, mouille = 0, tire = null, autoLever = false;
    let hPan = 100, ratio = 4 / 3, rot = false, D = null, cam = null, prise = null, loupe = null, vueQuand = 0, legende = null, passages = null, titreInstant = '', etatPris = null, resumePris = '', garde = null;

    /* ───── ressources ───── */
    function image(chemin, repli) {
      const tx = C.texture(1, 1, { donnees: new Uint8Array(repli), repete: true });
      const o = { tx, pret: false };
      const im = new Image();
      im.onload = () => {
        try { o.tx = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); C.liberer(tx); o.pret = true; } catch (e) { console.warn('image illisible depuis un fichier local : ' + chemin); }
        if (chemin.includes('papier') && prise) composer();
      };
      im.src = chemin;
      return o;
    }
    function fabriquer() {
      P = {
        bois: C.programme(G.VS, G.FS_BOIS, 'bois'), table: C.programme(G.VS, G.FS_TABLE, 'table'), cuve: C.programme(G.VS, G.FS_CUVE, 'cuve'),
        verre: C.programme(G.VS, G.FS_VERRE, 'verre'), feuille: C.programme(G.VS_FEUILLE, G.FS_FEUILLE, 'feuille'), ombre: C.programme(G.VS_FEUILLE, G.FS_OMBRE, 'ombre'),
        page: C.programme(null, G.FS_PAGE, 'page'), trait: C.programme(G.VS_TRAIT, G.FS_TRAIT, 'trait'), loupe: C.programme(null, G.FS_LOUPE, 'loupe')
      };
      tex = {
        noyer: image('images/noyer.webp', [86, 42, 18, 255]), chene: image('images/chene.webp', [150, 96, 45, 255]),
        papier: image('images/papier.webp', [250, 246, 236, 255]), laiton: image('images/laiton.webp', [168, 135, 70, 255])
      };
      ombre = C.cible(512, 512, { format: 'rgba8', mip: true });
      /* la nappe de la feuille */
      const nx = 120, ny = 200, v = new Float32Array((nx + 1) * (ny + 1) * 2), ix = new Uint32Array(nx * ny * 6);
      for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { v[k++] = i / nx; v[k++] = j / ny; }
      for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.set([a, a + nx + 2, a + 1, a, a + nx + 1, a + nx + 2], k); k += 6; }
      maille.feuille = vao(v, ix, [2]);
    }
    function vao(sommets, indices, tailles) {
      const a = gl.createVertexArray(); gl.bindVertexArray(a);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, sommets, gl.STATIC_DRAW);
      const pas = tailles.reduce((s, x) => s + x, 0) * 4; let dec = 0;
      tailles.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, pas, dec); dec += n * 4; });
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { a, b, e, n: indices.length };
    }
    const forme = () => ({ v: [], i: [] });
    const cuire = (F) => vao(new Float32Array(F.v), new Uint32Array(F.i), [3, 3, 2]);
    function libererMaille(m) { if (!m) return; gl.deleteVertexArray(m.a); gl.deleteBuffer(m.b); gl.deleteBuffer(m.e); }

    /* les dimensions de la cuve suivent le champ et l'écran */
    function dimensions() {
      const r = Math.max(ratio, 1 / ratio);
      rot = ratio > 1.05 && H > L * 1.1;
      const TW = rot || ratio < 1 ? 1 / r : 1, TH = rot || ratio < 1 ? 1 : 1 / r;
      const SW = TW + .085, SH = TH + .135, cy = -.022;
      if (D && D.TW === TW && D.TH === TH) return;
      D = { TW, TH, SW, SH, cy, z: .044, cadre: [(SW - TW) / 2 / SW, (cy + SH / 2 - TH / 2) / SH, TW / SW, TH / SH] };
      ['table', 'bois', 'laiton', 'cuve', 'verre'].forEach((k) => libererMaille(maille[k]));
      const table = forme(); G.pave(table, 0, 0, -.06, 7, 7, .1, .004, 0, 1); maille.table = cuire(table);
      const rim = .016, fw = .062, ix = TW / 2 + rim, iy = TH / 2 + rim;
      const bois = forme();
      for (const s of [-1, 1]) {
        G.pave(bois, 0, s * (iy + fw / 2), .012, 2 * (ix + fw), fw, .05, .012, 0, 1.6);
        G.pave(bois, s * (ix + fw / 2), 0, .012, fw, 2 * iy - .003, .05, .012, 1, 1.6);
      }
      G.pave(bois, 0, -iy - fw - .022, -.004, TW * .5, .03, .018, .008, 0, 1.6);       // la poignée du plateau
      maille.bois = cuire(bois);
      const lait = forme();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const X = sx * (ix + fw / 2), Y = sy * (iy + fw / 2);
        G.pave(lait, X - sx * .012, Y, .039, .072, .040, .005, .002, 0, 3);
        G.pave(lait, X, Y - sy * .026, .0392, .040, .030, .005, .002, 1, 3);
        G.tour(lait, X + sx * .004, Y + sy * .002, [[.0095, .040], [.0085, .045], [.005, .048], [0, .049]], 20, 3);
      }
      for (const sx of [-1, 1]) G.tour(lait, sx * TW * .27, iy + fw * .5, [[0, .036], [.016, .036], [.017, .048], [.012, .055], [0, .057]].reverse().reverse(), 24, 3);
      maille.laiton = cuire(lait);
      const sol = forme();
      for (const [x, y, a, b] of [[-1, 1, 0, 0], [1, 1, 1, 0], [1, -1, 1, 1], [-1, -1, 0, 1]]) sol.v.push(x * TW / 2, y * TH / 2, .006, 0, 0, 1, a, b);
      sol.i.push(0, 3, 2, 0, 2, 1); maille.cuve = cuire(sol);
      const verre = forme();
      for (const s of [-1, 1]) {
        G.pave(verre, 0, s * (TH / 2 + rim / 2), .018, TW + 2 * rim, rim, .034, .0075, 0, 1);
        G.pave(verre, s * (TW / 2 + rim / 2), 0, .018, rim, TH - .001, .034, .0075, 1, 1);
      }
      maille.verre = cuire(verre);
    }

    /* ───── champ → textures ───── */
    function envoyer(nom, ch) {
      const n = ch.l * ch.h;
      let o = champTex[nom];
      if (!o || o.l !== ch.l || o.h !== ch.h) {
        if (o) { C.liberer(o.c0); C.liberer(o.c1); C.liberer(o.v); }
        const f = () => C.texture(ch.l, ch.h, { format: 'rgba16f' });
        o = champTex[nom] = { l: ch.l, h: ch.h, c0: f(), c1: f(), v: f(), b0: new Float32Array(n * 4), b1: new Float32Array(n * 4), bv: new Float32Array(n * 4) };
      }
      const c = ch.c;
      for (let i = 0; i < n; i++) {
        o.b0[i * 4] = c[i * 5]; o.b0[i * 4 + 1] = c[i * 5 + 1]; o.b0[i * 4 + 2] = c[i * 5 + 2]; o.b0[i * 4 + 3] = c[i * 5 + 3];
        o.b1[i * 4] = c[i * 5 + 4]; o.b1[i * 4 + 3] = ch.solide ? ch.solide[i] : 0;
        o.bv[i * 4] = ch.vort ? ch.vort[i] : 0;
      }
      C.envoyer(o.c0, o.b0); C.envoyer(o.c1, o.b1); C.envoyer(o.v, o.bv);
      return o;
    }
    const src = () => source || essai || (essai = SI.essai.creer(C));
    /* la vue de la cuve, lue sans attendre la carte quand la cuve le permet ; la mise en page n'a besoin que de ses proportions */
    let attente = null, neuve = false;
    function cadrer(r) { if (Math.abs(r - ratio) > .01 || !D) { ratio = r; D = null; dimensions(); } }
    function rafraichir(largeur) {
      const s = src();
      attente = s.champDiffere ? s.champDiffere({ largeur, quoi: ['encre'] }) : null;
      if (attente) cadrer(attente.l / attente.h); else montrer(s.champ({ largeur, quoi: ['encre'] }));
    }
    function montrer(ch) { cadrer(ch.l / ch.h); envoyer('vue', ch); neuve = true; }

    /* ───── la prise : ce que la feuille a bu ───── */
    function prendre() {
      const s = src();
      const largeur = ctx.qualite.niveau === 'beau' ? 960 : ctx.qualite.niveau === 'eco' ? 480 : 640;
      const ch = s.champ({ largeur, quoi: ['encre', 'vorticite'] });
      prise = envoyer('prise', ch);
      let vmax = 1;
      if (ch.vort) {
        const a = [];
        for (let i = 0; i < ch.vort.length; i += 7) { const x = Math.abs(ch.vort[i]); if (x > 1e-3 && !(ch.solide && ch.solide[i])) a.push(x); }
        a.sort((x, y) => x - y); vmax = a.length ? a[Math.floor(a.length * .965)] : 1;
      }
      prise.vmax = vmax || 1; prise.temps = ch.temps || 0;
      titreInstant = s.titre ? s.titre() : 'Cuve';
      etatPris = null;
      resumePris = s.resume ? s.resume() : '';
    }
    /* calculer l'état d'une cuve prend parfois une seconde : on ne le fait qu'à la demande, après l'avoir dit */
    const etatDe = () => etatPris || (etatPris = src().etat ? src().etat() : null);
    const instant = () => (prise ? 't = ' + N.nombre(prise.temps, .1) + ' s' : '');

    function dimsPage() {
      const m = TAILLES.find((x) => x.id === taille).m, quart = tourner % 2;
      const iw = quart ? D.TH : D.TW, ih = quart ? D.TW : D.TH;
      const base = Math.min(iw, ih);
      const mc = m[0] * base, mb = m[1] * base + .02;
      const PW = iw + 2 * mc, PH = ih + mc + mb;
      return { PW, PH, cadre: [mc / PW, mc / PH, iw / PW, ih / PH] };
    }
    /* la feuille sur la cuve a exactement la forme du plateau ; présentée, elle prend ses marges */
    function preparerPage() {
      const d = phase === 'feuille' ? dimsPage() : { PW: D.SW, PH: D.SH, cadre: D.cadre };
      const niv = ctx.qualite.niveau, grand = niv === 'eco' ? 1200 : niv === 'beau' ? 2048 : 1600;
      const w = Math.round(d.PW >= d.PH ? grand : grand * d.PW / d.PH), h = Math.round(d.PW >= d.PH ? grand * d.PH / d.PW : grand);
      if (!page || page.w !== w || page.h !== h) { if (page) C.liberer(page); page = C.cible(w, h, { format: 'rgba8', mip: true }); gl.bindTexture(gl.TEXTURE_2D, page.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      page.d = d;
    }
    function preparerEncre() {
      const d = page.d, w = page.w, h = page.h;
      /* la légende, au crayon */
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), bas = d.cadre[1] + d.cadre[3], yl = (bas + (1 - bas) * .52) * h, x0 = d.cadre[0] * w, lg = d.cadre[2] * w;
      let corps = Math.min((1 - bas) * h * .30, Math.min(w, h) * .038);
      const police = (p) => 'italic ' + p + 'px "Voyages Serif", Gelasio, Georgia, serif';
      g.fillStyle = '#000'; g.textBaseline = 'middle'; g.font = police(corps);
      const droite = (TECHS.find((x) => x.id === technique).nom.toLowerCase()) + ' · ' + instant();
      const titre = titreInstant.replace(/ \(champ d’essai\)/, ' · essai');
      while (g.measureText(titre).width > lg && corps > 14) { corps -= 1; g.font = police(corps); }
      g.fillText(titre, x0, yl - corps * .62);
      g.font = police(corps * .82); g.textAlign = 'right'; g.fillText(droite, x0 + lg, yl + corps * .66);
      g.textAlign = 'left'; g.fillText('1/1', x0, yl + corps * .66);
      if (legende) C.liberer(legende);
      legende = C.texture(w, h, { source: cv });
      const A = [], E = [];
      N.ENCRES.forEach((e) => { A.push(...e.A); E.push(...e.E); });
      encrage = {
        uC0: prise.c0, uC1: prise.c1, uV: prise.v, uTrace: trace || tex.vide, uPapier: tex.papier.tx, uLegende: legende, uA: A,
        uTech: TECHS.findIndex((x) => x.id === technique), uTour: phase === 'feuille' ? tourner : 0, uMiroir: phase === 'feuille' && !miroir ? 0 : 1,
        uCuveRot: rot ? 1 : 0, uCadre: d.cadre, uDim: [d.PW, d.PH], uSeuil: Math.max(.02, Math.min(.7, seuil / Math.pow(force, 1.5))), uVmax: prise.vmax, uForce: force
      };
    }
    function peindreBande(k, n) {
      const y0 = Math.floor(page.h * k / n), y1 = Math.floor(page.h * (k + 1) / n);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, page.w, y1 - y0);
      C.passe(P.page, page, encrage);
      gl.disable(gl.SCISSOR_TEST);
      if (k === n - 1) { gl.bindTexture(gl.TEXTURE_2D, page.t); gl.generateMipmap(gl.TEXTURE_2D); }
    }
    function composer() {
      if (!prise || !D) return;
      preparerPage(); preparerEncre(); peindreBande(0, 1); revele = 1;
    }

    /* ───── l'écriture des passages : des traceurs laissent leur chemin sur une plaque vierge ───── */
    function commencerPose() {
      const s = src(), ch = s.champ({ largeur: 200, quoi: ['vitesse'] });
      if (!ch.vit) { ctx.toast('Cette cuve ne donne pas sa vitesse : le monotype reste possible.'); technique = 'monotype'; return false; }
      const lw = 1024, lh = Math.round(lw * ch.h / ch.l);
      if (trace) C.liberer(trace);
      trace = C.cible(lw, lh, { format: 'rgba16f' });
      C.versCible(trace); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const r = N.alea(1234), n = ctx.qualite.niveau === 'eco' ? 700 : 1100, p = new Float32Array(n * 2), col = new Float32Array(n * 3);
      /* le sens du courant, mesuré : les grains du râteau partent d'amont, en long du courant (écran debout : vers le bas) */
      let mx = 0, my = 0; for (let i = 0; i < ch.l * ch.h; i++) { mx += ch.vit[i * 2]; my += ch.vit[i * 2 + 1]; }
      const bas = Math.abs(my) > Math.abs(mx), signe = (bas ? my : mx) >= 0 ? 1 : -1;
      const placer = (i, long, travers) => { const u = signe > 0 ? long : 1 - long; p[i * 2] = bas ? travers : u; p[i * 2 + 1] = bas ? u : travers; };
      const E = N.ENCRES, encre = (a, ka, b, kb) => [0, 1, 2].map((j) => E[a].A[j] * ka + E[b].A[j] * kb);
      for (let i = 0; i < n; i++) {
        /* un grain sur trois au râteau, les autres là où le courant se tord */
        const rateau = i % 3 === 0;
        placer(i, rateau ? (i % 2 ? r() * .12 : r()) : r(), rateau ? (Math.floor(r() * 23) + .5) / 23 : .5 + (r() - .5) * (r() + .25) * .5);
        const c = i % 7 === 0 ? encre(1, .9, 2, .15) : i % 3 === 0 ? encre(2, .65, 3, .12) : encre(3, .7, 2, .3);
        col.set(c.map((x) => x * (rateau ? .26 : .24)), i * 3);
      }
      const vb = gl.createBuffer(), a = gl.createVertexArray(), data = new Float32Array(n * 2 * 5 * 2);
      gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.STREAM_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
      gl.bindVertexArray(null);
      passages = { n, p, col, data, vb, a, t: 0, longueur: 0, w: lw, h: lh, placer };
      phase = 'pose'; commandes();
      return true;
    }
    function poserPassages(dt) {
      const s = src(), q = passages;
      const pas = Math.max(.025, dt);
      for (let r = pas; r > 1e-4; r -= .04) s.vivre(Math.min(.04, r));
      const ch = s.champ({ largeur: 200, quoi: ['vitesse'] }), l = ch.l, h = ch.h, v = ch.vit;
      const lire = (x, y, c) => {
        const fx = Math.min(l - 1.001, Math.max(0, x * l - .5)), fy = Math.min(h - 1.001, Math.max(0, y * h - .5)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = (j * l + i) * 2 + c;
        return (v[k] * (1 - a) + v[k + 2] * a) * (1 - b) + (v[k + l * 2] * (1 - a) + v[k + l * 2 + 2] * a) * b;
      };
      let m = 0;
      const d = q.data, sub = Math.max(2, Math.ceil(pas / .02)), ds = pas / sub;
      const tirer = () => {
        gl.bindBuffer(gl.ARRAY_BUFFER, q.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, m);
        C.versCible(trace); C.utiliser(P.trait, {}); C.melange('add'); gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(q.a);
        for (const [ox, oy] of [[0, 0], [0, 1]]) { gl.viewport(ox, oy, q.w, q.h); gl.drawArrays(gl.LINES, 0, m / 5); }
        C.melange(null); m = 0;
      };
      for (let k = 0; k < sub; k++) {
        for (let i = 0; i < q.n; i++) {
          let x = q.p[i * 2], y = q.p[i * 2 + 1];
          const mx = x + lire(x, y, 0) / l * ds * .5, my = y + lire(x, y, 1) / h * ds * .5;
          const nx = x + lire(mx, my, 0) / l * ds, ny = y + lire(mx, my, 1) / h * ds;
          if (nx > 1.005 || nx < -.005 || ny < -.005 || ny > 1.005) { q.placer(i, .002, (i * .6180339) % 1); continue; }
          d[m] = x; d[m + 1] = y; d[m + 2] = q.col[i * 3]; d[m + 3] = q.col[i * 3 + 1]; d[m + 4] = q.col[i * 3 + 2];
          d[m + 5] = nx; d[m + 6] = ny; d[m + 7] = q.col[i * 3]; d[m + 8] = q.col[i * 3 + 1]; d[m + 9] = q.col[i * 3 + 2];
          m += 10; q.p[i * 2] = nx; q.p[i * 2 + 1] = ny;
          q.longueur += Math.hypot((nx - x) * q.w, (ny - y) * q.h);
        }
        tirer();
      }
      q.t += pas;
      /* la pose s'arrête avant que la plaque ne sature */
      if (q.t >= duree || q.longueur / (q.w * q.h) > .6) finirPose();
    }
    function libererPassages() { if (!passages) return; gl.deleteBuffer(passages.vb); gl.deleteVertexArray(passages.a); passages = null; }
    function finirPose() { libererPassages(); descendre(); }

    /* ───── les gestes de la presse ───── */
    const BANDES = 6;
    let gardee = null, enCours = false;
    let bande = BANDES, rendues = 0;
    function descendre() {
      phase = 'descente'; tps = 0; vol = 1; pli = 0; poseK = 0; mouille = 0;
      prise = null; gardee = null; preparerPage(); revele = 0; bande = 0; aPrendre = 1; rendues = 0; commandes();
    }
    /* une image montre d'abord la feuille qui part ; la cuve est ensuite lue (elle ne bouge plus), puis la page
       s'imprime bande par bande pendant que la feuille repose : le papier la montre à mesure */
    function imprimer(reel) {
      if (aPrendre) { if (rendues < 1) return; aPrendre = 0; prendre(); preparerEncre(); C.versCible(page); gl.clearColor(.97, .945, .885, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
      if (bande < BANDES && encrage) { peindreBande(bande, BANDES); bande++; }
      if (prise) revele = Math.min(revele + reel / 1.5, bande / BANDES);
    }
    function poserFeuille() {
      if (phase !== 'cuve') return;
      if (technique === 'passages') { commencerPose(); return; }
      descendre();
    }
    function lever() { if (phase === 'posee') { autoLever = true; ctx.son.jouer('feuille', { force: .7 }); } }
    function presenter() { retouche = false; phase = 'envol'; tps = 0; autoLever = false; tire = null; commandes(); }
    function arriver() { phase = 'feuille'; poseK = 1; if (aPrendre) { aPrendre = 0; prendre(); } composer(); commandes(); ctx.son.jouer('feuille', { force: .4 }); }
    function revenir() { phase = 'cuve'; loupe = null; retouche = false; aPrendre = 0; pli = vol = poseK = 0; libererPassages(); if (trace) { C.liberer(trace); trace = null; } commandes(); }
    /* la planche telle qu'on la garde : l'image tirée, son cadre, ses réglages et de quoi rouvrir la cuve */
    function planche() {
      if (phase !== 'feuille' || !prise) return null;
      const cv = photoPage(820);
      return {
        titre: titreInstant, technique, instant: prise.temps, banc: source ? source.banc : null, etat: etatDe(), image: cv.toDataURL('image/jpeg', .84),
        cadre: page.d.cadre.slice(), tour: tourner, miroir, rot, resume: resumePris, reglages: { seuil, force, tourner, miroir, taille }, date: Date.now()
      };
    }
    const reprise = () => (SI.app && SI.app.reprise && source && SI.app.reprise.banc === source.banc ? SI.app.reprise : null);
    function garder() {
      if (gardee || enCours) { ctx.toast('Cette feuille est déjà dans le livre.'); return; }
      if (phase !== 'feuille' || !prise) return;
      /* on le dit d'abord, on range après une image affichée */
      enCours = true; ctx.toast('La feuille est prise : elle va dans le livre.');
      setTimeout(ranger, 80);
    }
    function ranger() {
      enCours = false; const pl = planche(); if (!pl) return;
      gardee = pl;
      const r = reprise(); if (r) pl.parent = r.id || null;
      planches.push(pl); if (planches.length > 12) planches.shift();
      if (SI.livre && SI.livre.ajouter) SI.livre.ajouter(pl);
      ctx.emettre('action', { planche: pl });
    }
    function superposer() { const a = reprise(), b = planche(); if (a && b && SI.livre) SI.livre.superposer(a, b); }
    function retrouver() {
      if (!source || !source.banc) { if (!etatDe()) return; }
      try { localStorage.setItem('sirop:volute', '1'); } catch (e) { /* sans stockage */ }
      voluteVue = true;
      if (source && source.banc && SI.app) SI.app.rouvrir(gardee || planche());
      else { src().restaurer(etatPris); revenir(); }
    }
    function photoPage(largeur) {
      const px = C.lire(page), cv = document.createElement('canvas');
      const brut = document.createElement('canvas'); brut.width = page.w; brut.height = page.h;
      brut.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), page.w, page.h), 0, 0);
      cv.width = Math.min(largeur || page.w, page.w); cv.height = Math.round(cv.width * page.h / page.w);
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(brut, 0, 0, cv.width, cv.height);
      return cv;
    }

    /* ───── les commandes de la presse : elles font partie du geste ───── */
    const dit = el('div', 'si-presse-dit'), pan = el('div', 'si-presse-bas');
    hote.append(dit, pan);
    const bouton = (ou, nom, fn, cls, presse) => {
      const b = el('button', 'si-puce' + (cls ? ' ' + cls : ''), esc(nom), { type: 'button' });
      if (presse != null) b.setAttribute('aria-pressed', String(presse));
      b.addEventListener('click', fn); ou.appendChild(b); return b;
    };
    const rang = () => { const r = el('div', 'si-presse-rang'); pan.appendChild(r); return r; };
    function curseur(ou, nom, min, max, pas, val, fn) {
      const l = el('label', 'si-presse-curseur', '<span>' + esc(nom) + '</span>'), c = el('input', '', null, { type: 'range', min, max, step: pas });
      c.value = val; c.addEventListener('input', () => fn(+c.value)); l.appendChild(c); ou.appendChild(l);
    }
    function changerTechnique(id) {
      if (phase !== 'cuve') { technique = id; if (phase === 'feuille') revenir(); else return; }
      technique = id; commandes(); ctx.emettre('reglages');
    }
    let voluteVue = false;
    try { voluteVue = !!localStorage.getItem('sirop:volute'); } catch (e) { /* */ }
    const TEXTES = {
      cuve: { monotype: 'Le courant continue. Choisis ton instant.', vents: 'Deux planches : chaque sens de rotation a sa couleur.', passages: 'Une plaque vierge : des grains emportés vont y écrire leur chemin.' },
      pose: 'La plaque s’écrit. Elle s’arrête avant d’être noire.', descente: 'La feuille se pose.', posee: 'Tire la feuille vers le haut, doucement.', envol: ''
    };
    function commandes() {
      pan.innerHTML = '';
      requestAnimationFrame(() => { hPan = pan.offsetHeight || 100; });
      const t2 = phase === 'cuve' ? TEXTES.cuve[technique] : phase === 'feuille' ? (voluteVue ? '' : 'Touche une volute : retour. Appui long : loupe.') : TEXTES[phase];
      dit.textContent = t2; dit.hidden = !t2;
      if (phase === 'cuve') {
        const r = rang(); r.classList.add('si-seg');
        TECHS.forEach((x) => bouton(r, x.nom, () => changerTechnique(x.id), '', technique === x.id));
        if (technique === 'passages') curseur(rang(), 'Durée de la pose', 1.5, 8, .5, duree, (v) => { duree = v; });
        const r2 = rang();
        if (source && source.banc) bouton(r2, 'La cuve', () => SI.app && SI.app.ouvrir(source.banc));
        bouton(r2, technique === 'passages' ? 'Commencer la pose' : 'Poser la feuille', poserFeuille, 'si-fort');
      } else if (phase === 'pose') { bouton(rang(), 'Arrêter la pose', finirPose, 'si-fort'); }
      else if (phase === 'posee') { bouton(rang(), 'Lever la feuille', lever, 'si-fort'); }
      else if (phase === 'feuille') {
        if (retouche) {
          const r = rang();
          bouton(r, 'Tourner', () => { tourner = (tourner + 1) % 4; loupe = null; composer(); });
          bouton(r, miroir ? 'Miroir' : 'Direct', (e) => { miroir = !miroir; e.currentTarget.textContent = miroir ? 'Miroir' : 'Direct'; composer(); });
          bouton(r, 'Image', () => { const cv = photoPage(); cv.toBlob((b) => window.SOCLE && window.SOCLE.exporter && window.SOCLE.exporter(b, 'planche-sirop.png')); });
          curseur(rang(), 'Force', .4, 1.8, .05, force, (v) => { force = v; composer(); });
        }
        const r = rang();
        bouton(r, 'Retoucher', () => { retouche = !retouche; loupe = null; commandes(); }, '', retouche);
        if (reprise()) bouton(r, 'Superposer', superposer);
        bouton(r, 'Garder', garder, 'si-fort');
        bouton(r, 'Une autre', revenir);
      }
    }

    /* ───── le doigt ───── */
    const point = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let doigt = null, appui = null, rond = null;
    const dansImage = (s) => { const c = page.d.cadre; return s && s.u > c[0] && s.u < c[0] + c[2] && s.v > c[1] && s.v < c[1] + c[3]; };
    function ouvrirLoupe() { if (!appui || appui.loupe) return; clearTimeout(appui.minuteur); appui.loupe = true; if (surFeuille(appui.x, appui.y)) loupe = { x: appui.x, y: appui.y - 70 }; }
    t.canvas.style.touchAction = 'none';
    t.canvas.addEventListener('pointerdown', (e) => {
      if (doigt != null) return;
      doigt = e.pointerId; try { t.canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const [x, y] = point(e);
      if (phase === 'posee') { tire = { y, pli }; autoLever = false; ctx.son.jouer('feuille', { force: .4 }); }
      else if (phase === 'feuille') { appui = { x, y, x0: x, y0: y, t: e.timeStamp, ouverte: !!loupe, loupe: false }; loupe = null; const a = appui; a.minuteur = setTimeout(() => requestAnimationFrame(() => setTimeout(() => { if (appui === a) ouvrirLoupe(); }, 0)), 330); }
    });
    t.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== doigt) return;
      const [x, y] = point(e);
      if (phase === 'posee' && tire) pli = Math.min(1, Math.max(0, tire.pli + (tire.y - y) / (H * .55)));
      else if (phase === 'feuille' && appui) {
        appui.x = x; appui.y = y;
        if (!appui.loupe && Math.hypot(x - appui.x0, y - appui.y0) > 10) ouvrirLoupe(); else if (appui.loupe) loupe = { x, y: y - 70 };
      }
    });
    const lacher = (e) => {
      if (e.pointerId !== doigt) return;
      doigt = null;
      if (phase === 'posee' && tire) { tire = null; if (pli > .42) autoLever = true; }
      if (appui) {
        clearTimeout(appui.minuteur);
        /* loupe ouverte : elle reste ; un toucher la referme ; sinon le toucher d'une volute y retourne */
        const bref = e.timeStamp - appui.t < 330 && Math.hypot(appui.x - appui.x0, appui.y - appui.y0) <= 10;
        if (bref && appui.loupe) { appui.loupe = false; loupe = null; }
        if (e.type === 'pointerup' && !appui.loupe && !appui.ouverte && phase === 'feuille' && dansImage(surFeuille(appui.x, appui.y))) {
          rond = { t: 0 }; const b = el('i', 'si-onde'); b.style.left = appui.x + 'px'; b.style.top = appui.y + 'px'; hote.appendChild(b);
          setTimeout(() => { b.remove(); if (phase === 'feuille') retrouver(); }, 420);
        }
        appui = null;
      }
    };
    t.canvas.addEventListener('pointerup', lacher); t.canvas.addEventListener('pointercancel', lacher);

    /* ───── la caméra ───── */
    const zone = () => {
      const bas = ctx.marges().bas + hPan + 10, haut = ctx.marges().haut + 44;
      const paysage = L > H * 1.25;
      return paysage ? { x0: 12, x1: L - Math.min(340, L * .4) - 8, y0: 46, y1: H - ctx.marges().bas + 4 } : { x0: 6, x1: L - 6, y0: haut, y1: H - bas };
    };
    function camera(cible) {
      const z = zone(), asp = L / H, f = 1 / Math.tan(FOV / 2);
      const nx = (z.x0 + z.x1) / L - 1, ny = 1 - (z.y0 + z.y1) / H, demiX = (z.x1 - z.x0) / L, demiY = (z.y1 - z.y0) / H;
      const tilt = 17 * Math.PI / 180 * (1 - cible);
      const bx = D.TW / 2 + .10, by = D.TH / 2 + .115;
      let dist = Math.max(bx * f / asp / demiX, by * f / demiY) * 1.02 + .02;
      dist *= 1 + .36 * doux(pli) * (1 - cible);
      const dFin = 2.6;
      dist = mix(dist, dFin, cible);
      const s = Math.sin(tilt), c = Math.cos(tilt), oeil = [0, -s * dist, c * dist];
      const vue = new Float32Array([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, -dist, 1]);
      const n = .05, lo = 30, proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, -nx, -ny, (lo + n) / (n - lo), -1, 0, 0, 2 * lo * n / (n - lo), 0]);
      return { m: mult(proj, vue), oeil, dist, f, asp, nx, ny, demiX, demiY, z };
    }
    /* la feuille présentée : sa taille dans le monde, pour tenir dans la place libre */
    function presentee() {
      const d = page && page.d ? page.d : { PW: D.SW, PH: D.SH };
      const dFin = 2.6, z = .25, prof = dFin - z, f = 1 / Math.tan(FOV / 2), zo = zone();
      const demiH = prof / f * (zo.y1 - zo.y0) / H, demiL = prof / f * (L / H) * (zo.x1 - zo.x0) / L;
      const s = Math.min(2 * demiL / d.PW, 2 * demiH / d.PH) * .975;
      return { w: d.PW * s, h: d.PH * s, z, PW: d.PW, PH: d.PH };
    }
    function surFeuille(x, y) {
      if (!cam || !page) return null;
      const q = presentee(), prof = cam.dist - q.z;
      const ndx = x / L * 2 - 1, ndy = 1 - y / H * 2;
      const wx = (ndx - cam.nx) * prof * cam.asp / cam.f, wy = (ndy - cam.ny) * prof / cam.f;
      const u = wx / q.w + .5, v = .5 - wy / q.h;
      return u > -.02 && u < 1.02 && v > -.02 && v < 1.02 ? { u, v, pxW: q.w / (prof * cam.asp / cam.f) * L / 2, pxH: q.h / (prof / cam.f) * H / 2 } : null;
    }

    /* ───── le dessin ───── */
    function dessinerMaille(m) { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    function uniFeuille(q) {
      const pose = phase === 'feuille';
      return {
        uPV: cam.m, uDim: pose ? [q.PW, q.PH] : [D.SW, D.SH], uCentre: [0, D.cy], uPli: pli, uZ: D.z, uVol: vol, uPose: [0, 0, q.z, 0], uPoseDim: [q.w, q.h], uPoseK: poseK
      };
    }
    function dessiner() {
      const lum = lumiere === 'noir' ? 1 : lumiere === 'atelier' ? 2 : 0;
      cam = camera(doux(poseK));
      dit.style.opacity = phase === 'posee' && pli > .2 ? 0 : 1;
      const avecFeuille = phase !== 'cuve' && phase !== 'pose' && page;
      const q = presentee();
      /* l'ombre de la feuille, vue d'en haut */
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      C.versCible(ombre); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (avecFeuille) { C.utiliser(P.ombre, Object.assign(uniFeuille(q), { uOmbrer: 1 })); dessinerMaille(maille.feuille); }
      gl.bindTexture(gl.TEXTURE_2D, ombre.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, t.canvas.width, t.canvas.height);
      gl.clearColor(.1, .05, .02, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      const commun = { uPV: cam.m, uOeil: cam.oeil, uLum: lum, uOmbre: ombre };
      const cadre = [0, 0, D.TW / 2 + .078, D.TH / 2 + .078];
      C.utiliser(P.table, Object.assign({ uTex: tex.noyer.tx, uCadre: cadre }, commun)); dessinerMaille(maille.table);
      C.utiliser(P.bois, Object.assign({ uTex: tex.chene.tx, uTeinte: [.80, .72, .66], uMetal: 0 }, commun)); dessinerMaille(maille.bois);
      C.utiliser(P.bois, Object.assign({ uTex: tex.laiton.tx, uTeinte: [1.15, 1.05, .85], uMetal: 1 }, commun)); dessinerMaille(maille.laiton);
      const vue = champTex.vue, A = [], E = [];
      N.ENCRES.forEach((e) => { A.push(...e.A); E.push(...e.E); });
      const vierge = technique === 'passages' && phase !== 'feuille' ? 1 : 0;
      if (neuve) C.utiliser(P.cuve, Object.assign({ uC0: vue.c0, uC1: vue.c1, uTrace: trace || vue.v, uVierge: vierge, uRot: rot ? 1 : 0, uDim: [D.TW, D.TH], uTexel: [1 / vue.l, 1 / vue.h], uA: A, uE: E, uT: tps }, commun));
      if (neuve) dessinerMaille(maille.cuve);
      C.utiliser(P.verre, commun); C.melange('alpha'); gl.depthMask(false); dessinerMaille(maille.verre); gl.depthMask(true); C.melange(null);
      /* la cuve s'éloigne dans l'ombre quand la feuille vient à l'œil */
      if (avecFeuille) {
        if (poseK > 0) {
          if (!P.voile) P.voile = C.programme(null, '#version 300 es\nprecision mediump float; uniform float uA; out vec4 o; void main(){ o = vec4(.07, .035, .015, uA); }', 'voile');
          gl.disable(gl.DEPTH_TEST); C.utiliser(P.voile, { uA: .55 * doux(poseK) }); C.melange('alpha'); C.plein(); C.melange(null); gl.enable(gl.DEPTH_TEST);
        }
        gl.clear(gl.DEPTH_BUFFER_BIT);
        if (poseK < 1) { gl.colorMask(false, false, false, false); C.utiliser(P.table, commun); dessinerMaille(maille.table); C.utiliser(P.bois, commun); dessinerMaille(maille.bois); gl.colorMask(true, true, true, true); }
        /* l'ombre portée de la feuille présentée sur l'établi */
        if (poseK > .9) {
          if (!P.portee) P.portee = C.programme(null, '#version 300 es\nprecision mediump float; uniform vec4 uR; out vec4 o; void main(){ vec2 q = abs(gl_FragCoord.xy - uR.xy - vec2(9., -16.)) - uR.zw; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); o = vec4(.05, .02, 0., .55 * (1. - smoothstep(-14., 30., d))); }', 'portee');
          const prof = cam.dist - q.z, W = t.canvas.width, Hc = t.canvas.height;
          const pw = q.w / (prof * cam.asp / cam.f) * W / 2, ph = q.h / (prof / cam.f) * Hc / 2;
          gl.disable(gl.DEPTH_TEST); C.utiliser(P.portee, { uR: [(cam.nx + 1) * W / 2, (cam.ny + 1) * Hc / 2, pw / 2, ph / 2] }); C.melange('alpha'); C.plein(); C.melange(null); gl.enable(gl.DEPTH_TEST);
        }
        C.utiliser(P.feuille, Object.assign(uniFeuille(q), { uOmbrer: 0, uPage: page, uPapier: tex.papier.tx, uOeil: cam.oeil, uMouille: mouille, uRevele: phase === 'feuille' ? 1 : revele, uLum: lum, uOmbre: ombre, uPresente: phase === 'feuille' ? 1 : 0 }));
        C.melange('alpha'); dessinerMaille(maille.feuille); C.melange(null);
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
      if (loupe && phase === 'feuille') {
        const s = surFeuille(loupe.x, loupe.y);
        if (s) {
          const R = Math.min(96, L * .23);
          C.utiliser(P.loupe, { uPage: page, uTex: tex.laiton.tx, uC: [loupe.x * K, (H - loupe.y) * K], uUv: [s.u, s.v], uEch: [1 / (s.pxW * K * 3.2), 1 / (s.pxH * K * 3.2)], uR: R * K, uLum: lum });
          C.melange('alpha'); C.plein(); C.melange(null);
        }
      }
    }

    function avancer(dt) {
      const now = performance.now(), reel = avant ? Math.min(.6, (now - avant) / 1000) : dt; avant = now;
      tps += reel;
      const s = src();
      if (phase === 'pose') { poserPassages(Math.min(.2, reel * 1.3)); return; }
      if (phase === 'cuve') {
        if (!enPause) s.vivre(dt);
        vueQuand -= reel;
        if (attente) { const ch = attente(); if (ch) { attente = null; const d1 = performance.now(); montrer(ch); vueQuand = Math.max(.12, Math.min(.8, (performance.now() - d1) / 1000 * 5)); } }
        else if (vueQuand <= 0 && !enPause) {
          const d0 = performance.now();
          rafraichir(ctx.qualite.niveau === 'eco' ? 320 : 480);
          vueQuand = Math.min(.8, (performance.now() - d0) / 1000 * 5);
        }
        return;
      }
      if (phase !== 'feuille') imprimer(reel);
      if (phase === 'descente') {
        vol = 1 - doux(tps / 1.15); mouille = doux((tps - .9) / .9);
        if (tps >= 1.15) { phase = 'posee'; tps = 0; commandes(); ctx.son.jouer('feuille', { force: .5 }); }
      } else if (phase === 'posee') {
        mouille = Math.max(mouille, doux(tps / .7));
        if (autoLever) pli = Math.min(1, pli + reel * .62);
        if (pli >= 1) presenter();
        else if (!tire && !autoLever && pli > 0) pli = Math.max(0, pli - reel * 1.4);
      } else if (phase === 'envol') {
        poseK = Math.min(1, tps / 1.25);
        if (tps >= 1.25) arriver();
      }
    }

    fabriquer();
    if (window.SOCLE && window.SOCLE.gardeGL) garde = window.SOCLE.gardeGL(t.canvas, {
      perdu() { actif = false; },
      restaure() { attente = null; neuve = false; champTex = { vue: null, prise: null }; maille = {}; page = trace = legende = essai = null; prise = null; D = null; C = N.vgl(gl); fabriquer(); phase = 'cuve'; pli = vol = poseK = 0; rafraichir(400); commandes(); actif = true; }
    });
    const inst = {
      poser(s) { source = s || null; technique = technique || 'monotype'; loupe = null; if (trace) { C.liberer(trace); trace = null; } D = null; avant = 0; neuve = false; revenir(); rafraichir(480); },
      taille(l, h, dpr) {
        L = Math.max(1, l); H = Math.max(1, h);
        K = t.tailler(L, H, dpr, ctx.qualite.echelle).k;
        const ancien = rot; D = null;
        if (source && !neuve && !attente) rafraichir(400); else dimensions();      // sans source, la première image la demandera
        if (rot !== ancien) loupe = null;
        hote.classList.toggle('si-presse-large', L > H * 1.25);
        const b = ctx.marges().bas; pan.style.bottom = (L > H * 1.25 ? b : b + 2) + 'px'; dit.style.top = ctx.marges().haut + 'px';
        if (prise && phase !== 'cuve' && !aPrendre) composer();
      },
      image(tt, dt) { if (!actif || !D) return; avancer(Math.min(.05, dt)); dessiner(); rendues++; },
      pause(o) { enPause = !!o; }, enPause: () => enPause,
      regler(cle, v) {
        if (cle === 'lumiere') { lumiere = v; return; }
        if (cle === 'technique') changerTechnique(v);
        if (cle === 'seuil') seuil = +v; if (cle === 'pose') duree = +v; if (cle === 'orientation') tourner = +v; if (cle === 'miroir') miroir = !!v; if (cle === 'taille') taille = v;
        if (phase === 'feuille') composer();
        commandes();
      },
      reglages: () => [
        { cle: 'technique', nom: 'Tirage', type: 'choix', valeur: technique, options: TECHS, groupe: 'matiere' },
        { cle: 'seuil', nom: 'Seuil des deux vents', type: 'curseur', min: .03, max: .55, pas: .01, valeur: seuil, groupe: 'loi' },
        { cle: 'pose', nom: 'Durée de la pose', type: 'curseur', min: 1.5, max: 8, pas: .5, unite: 's', valeur: duree, groupe: 'loi' },
        { cle: 'miroir', nom: 'Tirage en miroir', type: 'bascule', valeur: miroir, groupe: 'avance' },
        { cle: 'taille', nom: 'Marges de la feuille', type: 'choix', valeur: taille, options: TAILLES, groupe: 'avance' }
      ],
      prereglages: () => [], appliquer() {}, remettre: revenir,
      etat: () => ({ v: 1, banc: 'presse', technique, seuil, pose: duree, orientation: tourner, miroir, taille, lumiere }),
      restaurer(e) { if (!e) return; technique = e.technique || technique; seuil = e.seuil != null ? e.seuil : seuil; duree = e.pose || duree; tourner = e.orientation || 0; miroir = e.miroir !== false; taille = e.taille || taille; lumiere = e.lumiere || lumiere; revenir(); },
      champ: null, titre: () => 'La presse',
      actif(o) { actif = !!o; avant = 0; },
      photo(largeur) {
        if (phase === 'feuille' && page) return Promise.resolve(photoPage(largeur));
        dessiner(); const c = document.createElement('canvas'); c.width = largeur || t.canvas.width; c.height = Math.round(c.width * t.canvas.height / t.canvas.width);
        c.getContext('2d').drawImage(t.canvas, 0, 0, c.width, c.height); return Promise.resolve(c);
      },
      detruire() { actif = false; C.toutLiberer(); Object.values(maille).forEach(libererMaille); const x = gl.getExtension('WEBGL_lose_context'); if (garde && garde.detruire) garde.detruire(); if (x) x.loseContext(); t.canvas.remove(); dit.remove(); pan.remove(); },
      /* essais */
      phase: () => phase, poserFeuille, lever, garder, technique(t) { changerTechnique(t); }, planche, pret: () => revele, retoucher(o) { retouche = o; commandes(); }, plier(v) { if (phase === 'posee') { pli = v; tire = { y: 0, pli: v }; } }, loupe(x, y) { loupe = { x, y }; }
    };
    commandes();
    return inst;
  }

  SI.presse = { planches };
  SI.bancs.presse = { id: 'presse', nom: 'La presse', phrase: 'Garder un instant sur du papier.', creer };
})(window.SI);
