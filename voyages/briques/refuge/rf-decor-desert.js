/* Le refuge vivant — rf-decor-desert.js (agent D) : le village des grès.
   Une falaise de grès ocre en amphithéâtre, ouverte sur les dunes. Seize niches familiales sur quatre étages
   (et la salle commune au pied) sont creusées dans une tranche verticale : le plan de coupe z = −5 passe par le
   milieu des niches ; devant lui, la « peau » naturelle de la falaise (strates, alvéoles, vernis) se dissout
   quand on regarde dedans. Corniches, talus de sable, coulée, marches de rochers et cheminées relient les étages.
   Au pied : place de sable damé, bauge dans sa cuvette d'argile craquelée, source qui suinte et sa mare aux joncs,
   dattiers, figuiers de Barbarie, melons ; agrès d'aspect naturel ; un éperon percé d'un tunnel mène aux dunes
   (route des voyageurs). Contrat du décor et du kit : scratchpad refuge/p1/D/KIT.md.

   Agrès (decor.agres[k] = { id, type, nom, ancres: [{x,y,z,role}], etat, animer(t, etat) }) :
   - glissade   « La coulée de sable »    ancres haut, bas              état { glisse 0..1 } (traînée de sable)
   - arche      « L'arche »               ancres avant, apres, sommet   —
   - bascule    « La pierre branlante »   ancres boutA, boutB, pivot    état { inclinaison −1..1 } (−1 : bout A en bas)
   - empilement « L'éboulis de galets »   ancres = galets               état { galets: [{x,y,z}] } (posés par l'esprit)
   - guet       « La dalle du guet »      ancres bout                   —
   - chanteuse  « La pierre qui chante »  ancres trou, devant           état { chant 0..1 } (lueur et souffle de sable)
   - tourbillon « Le tourbillon »         ancres centre                 état { force 0..1 } (grains qui tournent)
   - ballon     « La coloquinte »         ancres position               état { x, z, angle } (on la pousse)
   - balancoire « La racine suspendue »   ancres accroche, siege        état { angle (rad) }
   - tunnel     « Le tunnel de l'éperon » ancres entree, sortie         —
   Sources : dattiers (dattes tombées au pied ; secouer() en fait tomber), figuiers de Barbarie (figues au bord des
   raquettes), melons (au frais près de la source). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.decors = RF.decors || {};
  const ZC = -5;                 // plan de coupe (face avant de la tranche des niches)
  const CADRE = { x0: -15, x1: 15, y0: -2, y1: 8.4 };   // fenêtre de la peau avant (dissoluble)
  const H0 = 10;                 // hauteur de la falaise au droit des niches
  const S0 = 16, RA = 11, SMAX = 32;   // partie droite puis ailes en arc (rayon RA)
  const BAUGE = { x: 0, z: 1.4, r: 1.45, prof: .42, fond: .04 };
  const MARE = { x: -3.8, z: ZC + 1.75, r: .95 };

  // ─── les niches (cellules familiales) ───
  const N_SOL = [.18, 2.55, 4.95, 7.15];
  const NICHES = [
    // étage 0 (de plain-pied)
    { e: 0, x: -12.2, w: 2.8, h: 1.25 }, { e: 0, x: -7.3, w: 3.0, h: 1.3 }, { e: 0, x: 7.3, w: 3.0, h: 1.3 }, { e: 0, x: 12.2, w: 2.8, h: 1.25 },
    // étage 1
    { e: 1, x: -12.6, w: 2.7, h: 1.2 }, { e: 1, x: -7.6, w: 3.0, h: 1.3 }, { e: 1, x: -2.6, w: 2.9, h: 1.25 }, { e: 1, x: 2.6, w: 2.9, h: 1.25 }, { e: 1, x: 7.6, w: 3.0, h: 1.3 }, { e: 1, x: 12.6, w: 2.7, h: 1.2 },
    // étage 2
    { e: 2, x: -10.2, w: 3.0, h: 1.3 }, { e: 2, x: -3.6, w: 3.0, h: 1.25 }, { e: 2, x: 3.6, w: 3.0, h: 1.25 }, { e: 2, x: 10.2, w: 3.0, h: 1.3 },
    // étage 3 (sous le rebord)
    { e: 3, x: -6.0, w: 2.6, h: .92 }, { e: 3, x: 6.0, w: 2.6, h: .92 },
  ];
  const SALLE = { e: 0, x: 0, w: 4.4, h: 1.75, salle: true };
  // cheminées (verticales : saut) et passages (tubes) entre niches, en coordonnées de bas et de haut
  const CHEMINEES = [
    { a: 1, b: 5, xa: -7.0, xb: -7.3 }, { a: 2, b: 8, xa: 7.0, xb: 7.3 }, { a: 'salle', b: 7, xa: 1.3, xb: 2.1 },
    { a: 6, b: 11, xa: -2.9, xb: -3.3 }, { a: 9, b: 13, xa: 12.1, xb: 10.9 }, { a: 11, b: 14, xa: -4.2, xb: -5.3 },
  ];
  const PASSAGES = [{ a: 4, b: 5 }, { a: 7, b: 8 }, { a: 12, b: 13 }];
  // corniches : [x0, x1, étage, profondeur]
  const CORNICHES = [[-15.6, -5.0, 1, .95], [-4.3, 14.8, 1, .9], [-14.2, -1.9, 2, .85], [1.9, 12.4, 2, .85], [-7.6, -4.4, 3, .75], [4.4, 7.8, 3, .75]];
  const entreeDe = (n) => ({ x: n.x + (n.salle ? 0 : (n.e % 2 ? .25 : -.2)), y: N_SOL[n.e] + (n.salle ? .62 : .5), rx: n.salle ? .78 : .46, ry: n.salle ? .64 : .52 });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const fract = (x) => x - Math.floor(x);
  const h1 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

  // ═════════ textures du désert (provisoires, remplacées par les images générées) ═════════
  function textures(KIT) {
    if (KIT._texDesert) return; KIT._texDesert = true;
    const pal = (A, l) => l.map((h) => A.hex(h));
    KIT.enregistrerGenerateur('rf-gres-paroi', (N, A) => {
      const n1 = A.perlin(2, 4, .5, 1), n2 = A.perlin(5, 4, .5, 2), gr = A.perlin(96, 2, .55, 3), w = A.worley(3, 4, .8), fin = A.perlin(24, 3, .5, 5);
      const c0 = A.hex('#c58457'), c1 = A.hex('#b06a40'), c2 = A.hex('#d8a679');
      const dirs = [[0, 1], [1, 4], [-1, 4], [1, 5], [-1, 5], [0, 1]];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, u = i / N, v = j / N;
        const d = dirs[Math.floor(w.id[k] * 6)]; const ph = (d[0] * u + d[1] * v) * 9 + n2[k] * 1.6;
        const lam = Math.sin(Math.PI * 2 * ph) * .5 + Math.sin(Math.PI * 2 * ph * 2.03 + 1.3) * .25;
        const t = clamp(n1[k] * .9 + .5); const m = clamp(n2[k] * .8 + .5);
        let r = mix(c1[0], c0[0], t), g = mix(c1[1], c0[1], t), b = mix(c1[2], c0[2], t);
        r = mix(r, c2[0], m * .35); g = mix(g, c2[1], m * .35); b = mix(b, c2[2], m * .35);
        const joint = (1 - lisse(0, .025, w.f2[k] - w.f1[k])) * .5;
        const sp = Math.random(); const v2 = (1 + lam * .045 + gr[k] * .09 + fin[k] * .05 - joint * .06) * (sp < .03 ? .86 : sp > .98 ? 1.1 : 1);
        A.mettre(k, r * v2, g * v2, b * v2, .5 + lam * .05 + gr[k] * .12 + fin[k] * .12 + n2[k] * .12 - joint * .1);
      }
    }, { relief: 2.6 });
    KIT.enregistrerGenerateur('rf-gres-alveoles', (N, A) => {
      const w = A.worley(6, 1, .9), w2 = A.worley(15, 2, .9), n = A.perlin(8, 3, .5, 3), gr = A.perlin(64, 2, .5, 4);
      const c0 = A.hex('#d39a63'), c1 = A.hex('#9a5734'), c2 = A.hex('#e6c08e');
      for (let k = 0; k < N * N; k++) {
        const pit = Math.pow(clamp(1 - w.f1[k] / .62), 1.4), pit2 = Math.pow(clamp(1 - w2.f1[k] / .6), 1.6) * (1 - pit);
        const rim = 1 - lisse(0, .07, w.f2[k] - w.f1[k]);
        const p = clamp(pit * .85 + pit2 * .5); const v = 1 + gr[k] * .06 + n[k] * .08;
        A.mettre(k, mix(mix(c0[0], c1[0], p), c2[0], rim * .5) * v, mix(mix(c0[1], c1[1], p), c2[1], rim * .5) * v, mix(mix(c0[2], c1[2], p), c2[2], rim * .5) * v, 1 - p * .9 + rim * .1 + gr[k] * .03);
      }
    }, { relief: 4 });
    KIT.enregistrerGenerateur('rf-gres-coupe', (N, A) => {
      const nl = A.perlin(2, 3, .5, 1), gr = A.perlin(96, 2, .5, 2), nm = A.perlin(6, 3, .5, 3), fin = A.perlin(32, 2, .5, 4);
      const P = pal(A, ['#d4a47a', '#cc9468', '#d39e80', '#c48a5e', '#dcb08a', '#c08460']);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, u = i / N, v = j / N;
        const t = v * 9 + nl[k] * .35; const b = Math.floor(t), f = t - b; const bb = ((b % 9) + 9) % 9; const c = P[Math.floor(h1(bb) * 6)], c2 = P[Math.floor(h1(((b + 1) % 9 + 9) % 9) * 6)];
        const tr = lisse(.85, 1, f); const col = [mix(c[0], c2[0], tr), mix(c[1], c2[1], tr), mix(c[2], c2[2], tr)];
        const lam = h1(bb + 3.3) > .5 ? Math.sin((u * 2 + v * 9 * 3) * Math.PI * 2 + nm[k] * 1.5) : Math.sin(v * 9 * 7 * Math.PI * 2 + nm[k] * 2);
        const vv = 1 + lam * .035 + gr[k] * .06 + fin[k] * .04;
        A.mettre(k, col[0] * vv, col[1] * vv, col[2] * vv, .5 + gr[k] * .06 + lam * .04);
      }
    }, { relief: 1.2 });
    KIT.enregistrerGenerateur('rf-vernis-desert', (N, A) => {
      const n = A.perlin(3, 4, .5, 1), gr = A.perlin(64, 2, .5, 2); const base = A.hex('#b9733f'), dk = A.hex('#2e1c14');
      const S = []; const r = A.r; for (let q = 0; q < 26; q++) S.push([3 + Math.floor(r() * 40), r() * 6.28, .3 + r()]);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, u = i / N; let s = 0; for (const [f, ph, a] of S) s += Math.sin(u * f * Math.PI * 2 + ph + n[k] * .8) * a / f * 6;
        const m = lisse(.2, .9, s * .35 + n[k] * .9 + .15); const v = 1 + gr[k] * .06;
        A.mettre(k, mix(base[0], dk[0], m) * v, mix(base[1], dk[1], m) * v, mix(base[2], dk[2], m) * v, .5 - m * .05 + gr[k] * .05);
      }
    }, { relief: 1.6 });
    KIT.enregistrerGenerateur('rf-sable-sol', (N, A) => {
      const n = A.perlin(4, 4, .5, 1), gr = A.perlin(128, 1, .5, 2), nr = A.perlin(8, 2, .5, 3); const c = A.hex('#e0a95c'), cd = A.hex('#b88044'), cl = A.hex('#f2cc8a');
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, u = i / N, v = j / N; const r = fract((u * 2 + v * 11) + nr[k] * .9 + n[k] * .4); const p = r < .72 ? r / .72 : (1 - r) / .28;
        const sp = Math.random(); let rr = mix(cd[0], cl[0], p * .7 + .15 + n[k] * .3), g = mix(cd[1], cl[1], p * .7 + .15 + n[k] * .3), b = mix(cd[2], cl[2], p * .7 + .15 + n[k] * .3);
        const vv = 1 + gr[k] * .08 + (sp < .015 ? -.35 : sp > .99 ? .2 : 0); rr = mix(rr, c[0], .3) * vv; g = mix(g, c[1], .3) * vv; b = mix(b, c[2], .3) * vv;
        A.mettre(k, rr, g, b, p * .35 + gr[k] * .1 + n[k] * .1);
      }
    }, { relief: 2.2 });
    KIT.enregistrerGenerateur('rf-argile-craquelee', (N, A) => {
      const w = A.worley(7, 1, .95), w2 = A.worley(19, 2, .95), n = A.perlin(16, 3, .5, 3); const c = A.hex('#c9a084'), dk = A.hex('#5a3c2c');
      for (let k = 0; k < N * N; k++) {
        const e = w.f2[k] - w.f1[k], e2 = w2.f2[k] - w2.f1[k]; const cr = 1 - lisse(0, .035, e), cr2 = (1 - lisse(0, .025, e2)) * .5;
        const bord = 1 - lisse(0, .18, e); const t = .9 + w.id[k] * .15 + n[k] * .08;
        const k2 = Math.max(cr, cr2);
        A.mettre(k, mix(c[0] * t, dk[0], k2), mix(c[1] * t, dk[1], k2), mix(c[2] * t, dk[2], k2), .55 + bord * .25 - cr * .7 - cr2 * .3 + n[k] * .05);
      }
    }, { relief: 3 });
    KIT.enregistrerGenerateur('rf-ecorce-palmier', (N, A) => {
      const n = A.perlin(6, 3, .5, 1), gr = A.perlin(96, 2, .5, 2), fib = A.perlin(48, 2, .5, 3); const c = A.hex('#8a7558'), cl = A.hex('#a99272'), dk = A.hex('#4a3a2c');
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, u = i / N, v = j / N; const row = v * 5, rb = Math.floor(row), off = (rb % 2) * .5; const cu = fract(u * 4 + off), cv = fract(row);
        const ec = Math.hypot((cu - .5) * 1.1, (cv - .7) * 1.6); const base = lisse(.62, .35, ec) * (cv > .25 ? 1 : lisse(0, .25, cv));
        const joint = lisse(.12, 0, cv) + lisse(.9, 1, cv) * .5; const f = fib[k] * .5 + .5;
        let t = (.7 + base * .35 - joint * .35) * (.88 + f * .2) * (1 + gr[k] * .08 + n[k] * .1); const col = [mix(c[0], cl[0], base), mix(c[1], cl[1], base), mix(c[2], cl[2], base)];
        A.mettre(k, mix(dk[0], col[0], clamp(t)), mix(dk[1], col[1], clamp(t)), mix(dk[2], col[2], clamp(t)), base * .5 - joint * .3 + f * .15);
      }
    }, { relief: 3 });
    KIT.enregistrerGenerateur('rf-opuntia', (N, A) => {
      const w = A.worley(12, 1, .7), n = A.perlin(6, 3, .5, 2); const c = A.hex('#6e8c5a'), cl = A.hex('#8fa88a');
      for (let k = 0; k < N * N; k++) {
        const ar = lisse(.12, .05, w.f1[k]); const t = .92 + n[k] * .12; const g = mix(c[1], cl[1], n[k] * .5 + .5);
        A.mettre(k, mix(c[0] * t, .78, ar), mix(g * t, .72, ar), mix(c[2] * t, .52, ar), .5 + ar * .4 + n[k] * .05);
      }
    }, { relief: 2 });
  }
  // palme de dattier (carte RGBA) : rachis et folioles
  function cartePalme(THREE) {
    const W = 128, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
    for (let q = 0; q < 2; q++) {
      const n = 46;
      for (let i = 0; i < n; i++) {
        const v = i / n, y = H * (1 - v) - 4; const L = W * .5 * Math.sin(Math.PI * Math.pow(v, .8)) * (.85 + Math.random() * .2) + 6;
        for (const sg of [-1, 1]) {
          const g = ctx.createLinearGradient(W / 2, y, W / 2 + sg * L, y - L * .7);
          g.addColorStop(0, '#55702f'); g.addColorStop(1, Math.random() < .2 ? '#a3a65a' : '#7d9446'); ctx.strokeStyle = g; ctx.lineWidth = 3.2 - v * 1.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(W / 2, y); ctx.quadraticCurveTo(W / 2 + sg * L * .5, y - L * .25, W / 2 + sg * L, y - L * .75); ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = '#8a8a4a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 4); ctx.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    // l'image générée (planche de palmes sur fond blanc) : une palme détourée, redressée à la verticale
    const src = RF.kit && RF.kit.image && RF.kit.image('rf-palmes-decoupe');
    if (src) RF.kit.chargerImage(src, { detourer: true, raccord: false, aplatir: false, taille: 1024 }).then((r) => {
      if (!r) return; const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x2 = c2.getContext('2d');
      const S = r.couleur.width / 3; // case (colonne 1, rangée 0) : palme en diagonale, base en bas à gauche
      x2.translate(W / 2, H / 2); x2.rotate(-Math.PI / 4); const k = H / (S * 1.36);
      x2.drawImage(r.couleur, S, 0, S, S, -S * k / 2, -S * k / 2, S * k, S * k);
      t.dispose(); t.image = c2; t.needsUpdate = true;
    });
    return t;
  }
  function carteSpirale(THREE) {
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d');
    for (let b = 0; b < 3; b++) { ctx.beginPath(); for (let a = 0; a < 14; a += .05) { const r = a / 14 * N * .48; const x = N / 2 + Math.cos(a + b * 2.09) * r, y = N / 2 + Math.sin(a + b * 2.09) * r; if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(120,80,40,.35)'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = 'rgba(255,235,200,.35)'; ctx.lineWidth = 2; ctx.stroke(); }
    const g = ctx.createRadialGradient(N / 2, N / 2, N * .3, N / 2, N / 2, N * .5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // ═════════ géographie ═════════
  // pied de falaise : (x, z) → { sd (distance signée, > 0 côté village), s (abscisse le long de la falaise) }
  function pied(x, z) {
    const ax = Math.abs(x), sg = Math.sign(x) || 1;
    if (ax <= S0) return { sd: z - ZC, s: x };
    const dx = ax - S0, dz = z - (ZC + RA); const th = Math.atan2(dx, -dz); const r = Math.hypot(dx, dz);
    return { sd: RA - r, s: sg * (S0 + RA * Math.max(0, th)) };
  }
  function base(s) {
    const a = Math.abs(s), sg = Math.sign(s) || 1;
    if (a <= S0) return { x: s, z: ZC, nx: 0, nz: 1 };
    const th = (a - S0) / RA; return { x: sg * (S0 + RA * Math.sin(th)), z: ZC + RA * (1 - Math.cos(th)), nx: -sg * Math.sin(th), nz: Math.cos(th) };
  }
  function creerGeo(KIT) {
    const { fbm2, bruit2, worley2 } = KIT;
    const Hs = (s) => { const a = Math.abs(s); const k = lisse(16, 20, a); const crete = fbm2(s * .18, 1.7, 3) * .9 + Math.max(0, fbm2(s * .05, 7.7, 2)) * 1.6; return Math.max(1.4, (H0 + .2 + crete * (1 - k) + k * (fbm2(s * .07, 3.1, 3) * 3.2 + 1.2)) * lisse(SMAX, SMAX - 6.5, a)); };
    const ENT = NICHES.concat([SALLE]).map(entreeDe);
    const RAVINES = [[-15.4, .5, .25], [-9.9, .35, .22], [-5.0, .3, .18], [5.0, .32, .2], [9.8, .4, .24], [15.3, .5, .26], [19.5, .7, .35], [-21, .8, .4], [25, .6, .3]];
    // relief de la paroi (décalage vers l'avant) et masque des alvéoles
    function relief(s, y) {
      const dOut = Math.max(Math.abs(s) - 15, y - 8.4, 0); const amp = mix(.7, 1.15, lisse(0, 2.5, dOut));
      const b = (y + s * .035 + fbm2(s * .05, y * .05, 2) * .7) / .62, f = fract(b); const ra = .4 + h1(Math.floor(b)) * .9;
      const rib = lisse(0, .18, f) * (1 - lisse(.55, .92, f)) * ra;
      const large = fbm2(s * .09, y * .11, 3) * .75 + fbm2(s * .3 + 7, y * .3, 2) * .2;
      const [w1] = worley2(s * .85, y * 1.05); const msk = lisse(-.05, .2, fbm2(s * .07 + 5, y * .07 + 2, 2));
      const taff = Math.pow(clamp(1 - w1 / .55), 2) * msk;
      let rav = 0; for (const g of RAVINES) rav += Math.exp(-(((s - g[0]) / g[1]) ** 2)) * g[2] * lisse(-1, 2, y);
      let rel = .66 + amp * (large * .95 + rib * .22 - taff * .5) - rav;
      if (Math.abs(s) <= 15.2 && y <= 8.6) rel = clamp(rel, .2, .86);
      else if (Math.abs(s) <= 17.5) rel = Math.min(rel, .85 + lisse(15.5, 17.5, Math.abs(s)) * .6);   // au droit des niches : rien ne dépasse z = −4,15 (plan proche de la vue Coupe)
      let qmin = 9;
      if (Math.abs(s) < 16) for (const e of ENT) { const dx = (s - e.x) / e.rx, dy = (y - e.y) / e.ry; const q = dy < 0 ? Math.pow(Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dy), 3.2), .5) : Math.hypot(dx, dy); if (q < qmin) qmin = q; if (q < 2.3) rel = mix(.06, rel, lisse(1.0, 2.2, q)); }
      return { rel, taff, qmin };
    }
    // sol : place, cuvette de la bauge, mare, talus, coulée, dunes
    function hauteur(x, z) {
      const p = pied(x, z); let h = .18 + fbm2(x * .12, z * .12, 3) * .1 * lisse(2, 6, p.sd);
      // dunes au loin
      const d = Math.hypot(x / 23, (z - 2) / 15);
      if (d > .9) {
        const gauchi = fbm2(x * .02, z * .02, 2) * 9; const c = Math.pow(1 - Math.abs(Math.sin(x * .11 + z * .045 + gauchi * .3)), 2.2);
        const m = .45 + .55 * (fbm2(x * .03 + 4, z * .03, 2) * .5 + .5);
        h += lisse(.9, 2.4, d) * (c * 2.6 * m + fbm2(x * .1, z * .1, 2) * .5 + 1.2 * lisse(1.5, 4, d));
      }
      // tablier de sable au pied (moins sous les niches)
      if (p.sd > -1 && p.sd < 4) h += .3 * lisse(3.2, 0, p.sd) * mix(.15, 1, lisse(14, 17, Math.abs(p.s))) + .05 * lisse(1.5, 0, p.sd);
      // dans la roche : plus bas que les planchers
      if (p.sd < 0 && p.sd > -12 && Math.abs(p.s) < SMAX - 1) h -= lisse(0, -.7, p.sd) * .7;
      // talus de sable à gauche (rampe vers la corniche de l'étage 1)
      { const dx = x + 15.7, dz = z - (ZC + 1.0); const r = Math.hypot(dx / (dx > 0 ? 1.6 : 4.4), dz / 3.8); if (r < 1) h = Math.max(h, 2.62 * Math.pow(clamp(1 - r), 1.05) + fbm2(x, z, 2) * .05); }
      // coulée de sable à droite (de la corniche de l'étage 1 au sol)
      { const ax = 15.4, az = ZC + 1.0, bx = 20.4, bz = -.2; const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz; const t = clamp(((x - ax) * vx + (z - az) * vz) / L2); const qx = ax + vx * t, qz = az + vz * t; const lat = Math.hypot(x - qx, z - qz);
        const top = mix(2.6, .1, Math.pow(t, .85)); const prof = Math.exp(-(lat * lat) / 1.3) * top - (lat < .5 ? .1 * (1 - lat / .5) * Math.sin(Math.PI * t) : 0); if (t > 0 && t < 1) h = Math.max(h, prof + .05); }
      // cuvette de la bauge et son bourrelet
      // (le sol passe juste sous la cuvette d'argile modelée par le kit)
      { const r = Math.hypot(x - BAUGE.x, z - BAUGE.z); if (r < BAUGE.r + .8) { const cu = r < BAUGE.r ? BAUGE.fond + BAUGE.prof * Math.pow(r / BAUGE.r, 2.2) * .95 : BAUGE.fond + BAUGE.prof + .04; h = mix(h, cu - .05, lisse(BAUGE.r + .78, BAUGE.r + .56, r)); } }
      // mare de la source
      { const r = Math.hypot(x - MARE.x, z - MARE.z); if (r < MARE.r + .5) h = mix(h, -.12 + .22 * (r / MARE.r) ** 2, lisse(MARE.r + .5, MARE.r - .1, r)); }
      return h;
    }
    return { Hs, relief, hauteur, ENT };
  }

  // ═════════ la création ═════════
  function creer(THREE, KIT, graine) {
    KIT = KIT && KIT.materiau ? KIT : RF.kit; KIT.init(THREE); textures(KIT);
    const t0 = performance.now(); const etapes = {}; let tEt = t0; const etape = (n) => { const t = performance.now(); etapes[n] = Math.round(t - tEt); tEt = t; };
    const r = KIT.alea(graine ?? 7);
    const geo = creerGeo(KIT); const { Hs, relief, hauteur } = geo;
    const racine = new THREE.Group(); racine.name = 'village-des-gres';
    const jetables = [];
    const ajouter = (m, nom) => { if (nom) m.name = nom; racine.add(m); jetables.push(m); return m; };
    const uCoupe = KIT.uniforme(0);

    // ─── matériaux ───
    const trous = geo.ENT.map((e) => ({ x: e.x, y: e.y, rx: e.rx, ry: e.ry }));
    const strGres = { couleurs: ['#ffffff', '#f6d6bc', '#dc9f7c', '#fff0d8'], periode: .58, inclinaison: [.035, .05], force: .42, ondulation: .3 };
    const matFalaise = KIT.materiau({ texture: 'rf-gres-paroi', echelle: 3.2, strates: strGres, coulures: { texture: 'rf-vernis-desert', couleur: '#3a2418', force: .6, echelle: 1 },
      dessus: { texture: 'rf-sable-sol', echelle: 2.6, seuil: .74, douceur: .1, bruit: .2 }, melange: { texture: 'rf-gres-alveoles', echelle: 1.6 },
      dissolution: true, coupe: uCoupe, cadre: new THREE.Vector4(CADRE.x0, CADRE.x1, CADRE.y0, CADRE.y1), trous });
    const matRoche = KIT.materiau({ texture: 'rf-gres-paroi', echelle: 2.4, strates: strGres, dessus: { texture: 'rf-sable-sol', echelle: 2.2, seuil: .7, douceur: .12, bruit: .25 }, coulures: { couleur: '#4a2c1c', force: .35 } });
    const matCoupe = KIT.materiau({ texture: 'rf-gres-coupe', echelle: 2.8, projection: 'xy', strates: { couleurs: ['#ffffff', '#f8e8d8', '#f2dcc6', '#fff8ee'], periode: .9, inclinaison: [.02, 0], force: .08, ondulation: .05 }, rugosite: .96, couleursSommets: false, teinte: '#f2d4b8' });
    // même grès que la face coupée (on creuse dans la même roche), un peu plus sombre ; la lueur du dedans reste discrète le jour
    const matCavite = KIT.materiau({ texture: 'rf-gres-coupe', echelle: 2.8, teinte: '#e6c4a6', strates: { couleurs: ['#ffffff', '#f8e8d8', '#f2dcc6', '#fff8ee'], periode: .9, inclinaison: [.02, 0], force: .08, ondulation: .05 }, dessus: { texture: 'rf-litiere-nid', echelle: 1.4, seuil: .8, douceur: .07, bruit: .12, teinte: '#fff2d6', rugosite: 1 }, interieur: { couleur: '#ffb070', jour: .1, nuit: .6 } });
    const matSol = KIT.materiau({ texture: 'rf-sable-sol', echelle: 2.2, macro: { echelle: 26, force: .6 }, melange: { texture: 'rf-argile-craquelee', echelle: 2.4, rugosite: .9 }, rugosite: .97, normaleForce: 1.4 });
    for (const m of [matFalaise, matRoche, matCoupe, matCavite, matSol]) jetables.push(m);

    // ─── sol ───
    let meshSol;
    {
      const NX = 168, NZ = 136;
      const mapX = (u) => 110 * Math.sign(u) * (.21 * Math.abs(u) + .79 * Math.abs(u) ** 3);
      const mapZ = (v) => (v >= 0 ? 1 + 40 * (.5 * v + .5 * v * v * v) : 1 - 125 * (.17 * -v + .83 * (-v) ** 3));
      const cache = (i, j) => { const x = mapX((i + .5) / NX * 2 - 1), z = mapZ((j + .5) / NZ * 2 - 1); return !(Math.abs(x) < S0 - 1 && z < ZC - 1.6 && z > -70); };
      const g = KIT.grille(NX, NZ, (u, v) => { const x = mapX(u * 2 - 1), z = mapZ(v * 2 - 1); return [x, hauteur(x, z), z]; }, { garder: cache });
      const p = g.attributes.position, n = p.count; const mel = new Float32Array(n);
      KIT.teinter(g, (x, y, z, nx, ny) => {
        const pd = pied(x, z); let ao = 1 - .35 * lisse(1.6, 0, pd.sd) * (pd.sd > -0.5 ? 1 : 0);
        const rM = Math.hypot(x - MARE.x, z - MARE.z); const humide = lisse(MARE.r + 1.6, MARE.r, rM);
        const rB = Math.hypot(x - BAUGE.x, z - BAUGE.z); ao *= 1 - .12 * lisse(BAUGE.r + .1, BAUGE.r - .6, rB);
        const macro = .9 + .1 * KIT.fbm2(x * .21, z * .21, 3) + .05 * KIT.fbm2(x * .9 + 3, z * .25, 2);
        const t = ao * macro * (1 - humide * .38) * (.94 + .06 * ny);
        return [t, t * (1 - humide * .04) * (1.0 + .02 * (macro - .9)), t * (1 + humide * .03)];
      });
      for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); const rB = Math.hypot(x - BAUGE.x, z - BAUGE.z); mel[i] = lisse(BAUGE.r + .75, BAUGE.r + .1, rB); }
      g.setAttribute('aMelange', new THREE.BufferAttribute(mel, 1));
      const m = ajouter(new THREE.Mesh(g, matSol), 'sol'); m.receiveShadow = true; meshSol = m;
    }

    etape('sol');
    // ─── la falaise : peau (dissoluble au droit des niches) et roche permanente ───
    const NI = 320, NF = 50;
    {
      const cols = NI + 1; const rows = [];
      for (let j = 0; j <= NF; j++) rows.push({ t: 'f', j });
      for (let j = 1; j <= 6; j++) rows.push({ t: 'a', k: j / 6 });
      for (let j = 1; j <= 14; j++) rows.push({ t: 'p', k: j });
      for (let j = 1; j <= 3; j++) rows.push({ t: 'd', k: j });
      const NR = rows.length; const pos = new Float32Array(cols * NR * 3), col = new Float32Array(cols * NR * 3), mel = new Float32Array(cols * NR);
      const relNode = new Float32Array(cols * (NF + 1));
      for (let i = 0; i < cols; i++) {
        const s = -SMAX + i * (2 * SMAX / NI); const b = base(s); const H = Hs(s), rr = Math.min(.9, H * .2);
        const yF = (j) => (j <= 47 ? -1 + j * .2 : 8.4 + (j - 47) / 3 * (H - rr - 8.4));
        const top = relief(s, H - rr); let lastD = 0;
        for (let q = 0; q < NR; q++) {
          const R = rows[q]; let d, y, taff = 0, qm = 9;
          if (R.t === 'f') { y = yF(R.j); const rl = relief(s, y); d = rl.rel; taff = rl.taff; qm = rl.qmin; relNode[R.j * cols + i] = d; }
          else if (R.t === 'a') { const a = R.k * Math.PI / 2; d = top.rel - rr + rr * Math.cos(a); y = H - rr + rr * Math.sin(a) + KIT.fbm2(s * .4, 9, 2) * .08 * R.k; }
          else if (R.t === 'p') { d = top.rel - rr - R.k * .62; y = H + KIT.fbm2(s * .2, R.k * .3, 3) * .25 * Math.min(1, R.k / 3); }
          else { d = top.rel - rr - 14 * .62 - R.k * .4; y = H - R.k * 2.2; }
          lastD = d;
          const k = q * cols + i; pos[k * 3] = b.x + b.nx * d; pos[k * 3 + 1] = y; pos[k * 3 + 2] = b.z + b.nz * d; mel[k] = taff;
          // couleur : pied plus sombre, fond des alvéoles, suintement de la source, seuils des entrées
          let ao = (.72 + .28 * lisse(-.6, 1.6, y)) * (1 - taff * .22) * (qm < 1.6 ? .7 + .3 * lisse(1.0, 1.6, qm) : 1);
          const hum = Math.abs(s - MARE.x) < 1.2 && y < 2.2 ? (1 - Math.abs(s - MARE.x) / 1.2) * lisse(2.2, .6, y) * (.6 + .4 * Math.sin(s * 9 + y * 3) ** 2) : 0;
          col[k * 3] = ao * (1 - hum * .45); col[k * 3 + 1] = ao * (1 - hum * .42); col[k * 3 + 2] = ao * (1 - hum * .36);
        }
      }
      const idx = []; for (let q = 0; q < NR - 1; q++) for (let i = 0; i < NI; i++) { const a = q * cols + i, b2 = a + 1, c = a + cols, d = c + 1; idx.push(a, b2, c, b2, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMelange', new THREE.BufferAttribute(mel, 1));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals();
      const m = ajouter(new THREE.Mesh(g, matFalaise), 'falaise'); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = KIT.materiauOmbre(matFalaise);
      // bords de la fenêtre (épaisseur de la peau), le long de la grille
      const iA = Math.round((CADRE.x0 + SMAX) / (2 * SMAX / NI)), iB = Math.round((CADRE.x1 + SMAX) / (2 * SMAX / NI)), jT = Math.round((8.4 + 1) / ((H0 - 1 + 1) / NF));
      const bp = [], bc = [], bi = [];
      const quad = (P0, P1, P2, P3) => { const o = bp.length / 3; bp.push(...P0, ...P1, ...P2, ...P3); bc.push(.55, .55, .55, .55, .55, .55, .8, .8, .8, .8, .8, .8); bi.push(o, o + 1, o + 2, o, o + 2, o + 3); };
      const node = (i, j) => { const k = j * cols + i; return [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; };
      const plan = (P) => [P[0], P[1], ZC];
      for (let j = 2; j < jT; j++) { const A0 = node(iA, j), A1 = node(iA, j + 1); quad(plan(A0), plan(A1), A1, A0); const B0 = node(iB, j), B1 = node(iB, j + 1); quad(plan(B0), B0, B1, plan(B1)); }
      for (let i = iA; i < iB; i++) { const T0 = node(i, jT), T1 = node(i + 1, jT); quad(plan(T0), plan(T1), T1, T0); }
      const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gb.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); gb.setIndex(bi); gb.computeVertexNormals();
      ajouter(new THREE.Mesh(gb, matRoche), 'bords-fenetre').receiveShadow = true;
    }

    etape('falaise');
    // ─── la tranche des niches : champ de distance des creux ───
    const toutes = NICHES.concat([SALLE]);
    const prims = []; let meshCorniches = null, matChaud = null;
    // une niche peut être agrandie par ses creuseurs (creuse 0..4) : plus large, plus haute, plus profonde
    const dimNiche = (n) => { const c = n.creuse || 0; return { rx: n.w / 2 * (1 + .065 * c), ry: n.h * (1 + .05 * c), rz: 1.35 * (1 + .08 * c) }; };
    toutes.forEach((n, k) => { const sol = N_SOL[n.e]; const d = dimNiche(n); const p = { t: 'niche', k, n, x: n.x, sol, rx: d.rx, ry: d.ry, rz: d.rz, zc: ZC + .15, bb: [n.x - d.rx - .55, n.x + d.rx + .55, sol - .3, sol + d.ry * 1.15 + .45] }; n._prim = p; prims.push(p); });
    const nicheDe = (id) => (id === 'salle' ? SALLE : NICHES[id]);
    for (const c of CHEMINEES) { const A = nicheDe(c.a), B = nicheDe(c.b); const ya = N_SOL[A.e] + A.h * .55, yb = N_SOL[B.e] + .32; prims.push({ t: 'cap', a: [c.xa, ya, ZC + .02], b: [c.xb, yb, ZC + .02], r: .34, bb: [Math.min(c.xa, c.xb) - .6, Math.max(c.xa, c.xb) + .6, ya - .6, yb + .6] }); }
    for (const p of PASSAGES) { const A = NICHES[p.a], B = NICHES[p.b]; const y = N_SOL[A.e] + .3; const xa = A.x + A.w / 2 - .4, xb = B.x - B.w / 2 + .4; prims.push({ t: 'cap', a: [xa, y, ZC + .02], b: [xb, y, ZC + .02], r: .3, plancher: N_SOL[A.e] + .02, bb: [xa - .5, xb + .5, y - .5, y + .5] }); }
    const seaux = new Map(); for (let q = 0; q < prims.length; q++) { const b = prims[q].bb; for (let xi = Math.floor(b[0]); xi <= Math.floor(b[1]); xi++) { if (!seaux.has(xi)) seaux.set(xi, []); seaux.get(xi).push(q); } }
    const { sd } = KIT;
    function nicheA(x, y) { const l = seaux.get(Math.floor(x)); if (!l) return null; for (const q of l) { const p = prims[q]; if (p.t === 'niche' && Math.abs(x - p.x) < p.rx + .2 && y > p.sol - .2 && y < p.sol + p.ry * 1.2) return p; } return null; }
    function creux(x, y, z) {
      const l = seaux.get(Math.floor(x)); if (!l) return .6; let d = .6;
      for (const q of l) {
        const p = prims[q]; const b = p.bb; if (x < b[0] || x > b[1] || y < b[2] || y > b[3]) continue; let e;
        if (p.t === 'niche') {
          // une petite pièce : sol plat, fond presque plat, plafond voûté, angles arrondis (maison de poupée creusée dans le grès)
          const hy = p.ry / 2, cz = ZC + .9 - (p.rz + .9) / 2, hz = (p.rz + .9) / 2;
          e = sd.boite(x - p.x, y - (p.sol + hy), z - cz, p.rx, hy, hz, Math.min(.42, hy * .7));
          e = sd.umin(e, sd.ellipsoide(x - p.x, y - (p.sol + p.ry * .62), z - cz, p.rx * .96, p.ry * .5, hz), .1);
          if (e < .45) { const nb = KIT.fbm3(x * .8 + p.k, y * .8, z * .8, 2) * .22 + KIT.fbm3(x * 3.1, y * 3.1, z * 3.1, 2) * .06; e += y > p.sol + p.ry * .8 ? Math.max(0, nb) : nb; }   // pas de bosse vers le haut : les pièces restent sous la crête de la fenêtre   // creusée à la main : parois bosselées, irrégulières
          e = sd.umax(e, p.sol - y, .08);
        } else { e = sd.capsule(x, y, z, p.a[0], p.a[1], p.a[2], p.b[0], p.b[1], p.b[2], p.r); if (p.plancher !== undefined) e = Math.max(e, p.plancher - y); if (e < .4) e += KIT.fbm3(x * 1.4, y * 1.4, z * 1.4, 2) * .14 + KIT.fbm3(x * 4, y * 4, z * 4, 1) * .04; }
        d = sd.umin(d, e, .22);   // les boyaux s'évasent en entrant dans les pièces
      }
      // bord taillé : l'ouverture s'évase sur les 30 derniers centimètres avant la coupe (on voit l'épaisseur du grès)
      if (z > ZC - .32 && d < .5) d -= .14 * lisse(ZC - .32, ZC, z) * (1 - lisse(7.9, 8.3, y));
      return d;
    }
    etape('prims');
    let meshCreux = null, meshFace = null, meshTrait = null;
    function construireCreux() {
      const g = KIT.mailler(creux, [CADRE.x0 - .2, -.4, ZC - 2.05], [CADRE.x1 + .2, 8.55, ZC + .13], .11, {
        aoPortee: .6, aoForce: 1.2, serrer: (x, y, z) => [x, y, Math.min(z, ZC - .003)],
        // éclairage cuit : le fond et le sol sont clairs (la lumière douce vient du dedans), le plafond et les joues près de la coupe plus sombres
        couleur: (x, y, z, nx, ny, nz, ao) => {
          const fond = lisse(ZC - .2, ZC - 1.15, z); const plafond = lisse(.15, -.8, ny); const sol = lisse(.55, .9, ny);
          // vignette : le fond de la pièce est éclairé au milieu, en bas (là où est le nid), les coins et le haut s'assombrissent
          let vig = 1; const pr = nicheA(x, y); if (pr) { const u = (x - pr.x) / pr.rx, v = (y - pr.sol) / pr.ry; vig = 1 - .5 * lisse(.45, 1.05, Math.hypot(u * .95, (v - .25) * 1.15)); }
          const t = (.3 + .7 * Math.pow(ao, 1.3)) * (1 - plafond * .55) * (.62 + .45 * fond) * (1 + sol * .2) * vig; return [Math.min(1, t * 1.05), t * .94, t * .82]; },
      });
      if (meshCreux) { meshCreux.geometry.dispose(); meshCreux.geometry = g; }
      else { meshCreux = ajouter(new THREE.Mesh(g, matCavite), 'niches'); meshCreux.castShadow = true; meshCreux.receiveShadow = true; }   // l'ombre des bords de la coupe dans la pièce donne la profondeur ; la lueur du dedans l'adoucit
      // face coupée : contour de la fenêtre, trous = section des creux au plan z = ZC (un peu plus petits)
      // la face descend sous le sol : en vue Coupe, le rendu écarte le premier plan, on voit alors la tranche du sous-sol
      // la face monte jusque sous la crête (8,8) : si le plan proche de la vue Coupe rogne la peau du haut, on voit encore la roche, pas le ciel
      const ex = [[CADRE.x0 - .05, -.7], [CADRE.x1 + .05, -.7], [CADRE.x1 + .05, 8.8], [CADRE.x0 - .05, 8.8]];
      const tr = KIT.contours((x, y) => creux(x, y, ZC) + .03, CADRE.x0, -.7, CADRE.x1, 8.42, .05, .012).filter((b) => b.length > 3);
      const gf = KIT.facePlane(ex, tr, ZC);
      // le bord de la coupe, souligné d'un trait brun qui s'estompe : on lit tout de suite l'ouverture de chaque pièce
      { const pos = [], col = [], idx = []; const W = .34;
        for (const b of tr) { const n = b.length; const o0 = pos.length / 3;
          for (let i = 0; i < n; i++) { const a = b[(i - 1 + n) % n], c = b[(i + 1) % n], p = b[i]; let dx = c[0] - a[0], dy = c[1] - a[1]; const L = Math.hypot(dx, dy) || 1; let nx = dy / L, ny = -dx / L;
            if (creux(p[0] + nx * .05, p[1] + ny * .05, ZC) < creux(p[0] - nx * .05, p[1] - ny * .05, ZC)) { nx = -nx; ny = -ny; }
            pos.push(p[0], p[1], ZC + .004, p[0] + nx * W, p[1] + ny * W, ZC + .004); col.push(.6, .54, .5, 1, 1, 1); }   // multiplie la couleur de la face : un léger assombrissement autour de chaque ouverture, de jour comme de nuit
          for (let i = 0; i < n; i++) { const a = o0 + i * 2, c = o0 + ((i + 1) % n) * 2; idx.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 1, a + 1, c, c + 1); } }
        const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gb.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gb.setIndex(idx);
        if (meshTrait) { meshTrait.geometry.dispose(); meshTrait.geometry = gb; }
        else { meshTrait = ajouter(new THREE.Mesh(gb, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor })), 'trait-coupe'); meshTrait.renderOrder = 1; jetables.push(meshTrait.material); } }
      if (meshFace) { meshFace.geometry.dispose(); meshFace.geometry = gf; }
      else { meshFace = ajouter(new THREE.Mesh(gf, matCoupe), 'face-coupee'); meshFace.receiveShadow = false; meshFace.castShadow = true; }
    }
    construireCreux();
    // sous la face coupée : le sous-sol (sable tassé, lits d'argile, grès à la base) jusqu'à y = −3 et au-delà
    {
      const matSous = KIT.materiau({ texture: 'rf-sable-sol', echelle: 2.2, projection: 'xy', melange: { texture: 'rf-gres-coupe', echelle: 2.8 }, strates: { couleurs: ['#ffffff', '#e8d0b0', '#d8b894', '#f4e4cc'], periode: .32, inclinaison: [.015, 0], force: .25, ondulation: .08 }, rugosite: 1 });
      jetables.push(matSous);
      const gs = KIT.grille(24, 10, (u, v) => [mix(CADRE.x0 - .05, CADRE.x1 + .05, u), mix(-7, -.68, v), ZC], { inverse: true });
      const pp = gs.attributes.position, mel = new Float32Array(pp.count), cs = new Float32Array(pp.count * 3);
      for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); mel[i] = lisse(-1.6, -3.4, y); const t = .7 + .3 * lisse(-6, -.7, y); cs[i * 3] = t; cs[i * 3 + 1] = t * .97; cs[i * 3 + 2] = t * .94; }
      gs.setAttribute('aMelange', new THREE.BufferAttribute(mel, 1)); gs.setAttribute('color', new THREE.BufferAttribute(cs, 3));
      const ns = gs.attributes.normal; for (let i = 0; i < ns.count; i++) ns.setXYZ(i, 0, 0, 1);
      ajouter(new THREE.Mesh(gs, matSous), 'sous-sol');
    }

    etape('niches');
    // ─── corniches (strates dures en saillie) ───
    {
      const geos = [];
      for (const [xa, xb, e, prof] of CORNICHES) {
        const sol = N_SOL[e], zb = ZC + .03, zf = ZC + .58 + prof;
        const f = (x, y, z) => {
          const cx = (xa + xb) / 2, hx = (xb - xa) / 2; const av = KIT.fbm2(x * .45, e * 3.1, 2) * .32 + KIT.fbm2(x * 1.6, e, 2) * .08;
          let d = sd.boite(x - cx, y - (sol - .3), z - (zb + zf + av) / 2, hx - Math.abs(KIT.bruit2(y * 2, e)) * .2, .3, (zf + av - zb) / 2, .12);
          if (d < .3) d += KIT.fbm3(x * 1.7, y * 1.7, z * 1.7, 2) * .13 * lisse(sol - .05, sol - .2, y);
          d = Math.max(d, y - sol); d = Math.max(d, (sol - .34 - (zf - z) * .3) - y); d = Math.max(d, zb - z);
          return d;
        };
        geos.push(KIT.mailler(f, [xa - .35, sol - 1.0, ZC - .05], [xb + .35, sol + .12, zf + .5], .115, { inverse: true, aoPortee: .5, couleur: (x, y, z, nx, ny, nz, ao) => { const t = (.8 + .2 * ao) * (ny < -.3 ? .75 : 1); return [t, t, t]; } }));
      }
      const m = ajouter(new THREE.Mesh(KIT.fusionner(geos), matRoche), 'corniches'); m.castShadow = true; m.receiveShadow = true; meshCorniches = m;
    }

    etape('corniches');
    // ─── l'éperon percé (route des voyageurs) ───
    const EP = { x: 22.6, z: .6 };
    {
      const f = (x, y, z) => {
        let d = sd.ellipsoide(x - EP.x, y - 1.4, z - EP.z, 2.3, 2.6, 2.2) + KIT.fbm3(x * .7, y * .7, z * .7, 3) * .35;
        d = sd.umin(d, sd.ellipsoide(x - (EP.x + 1.6), y - 2.4, z - (EP.z - 2.2), 2.6, 3.6, 2.6) + KIT.fbm3(x * .5 + 3, y * .5, z * .5, 2) * .3, .8);
        const st = Math.sin((y + x * .04) / .55 * Math.PI) * .05; d += st;
        let t = sd.capsule(x, y, z, EP.x - 3.2, .78, EP.z + .55, EP.x + 3.4, .78, EP.z + 1.15, .62); t = Math.max(t, .14 - y);
        return Math.max(d, -t);
      };
      const g = KIT.mailler(f, [EP.x - 3.2, -.3, EP.z - 5.4], [EP.x + 4.6, 6.4, EP.z + 2.6], .17, { inverse: true, aoPortee: .8 });
      const m = ajouter(new THREE.Mesh(g, matRoche), 'eperon'); m.castShadow = true; m.receiveShadow = true;
    }

    etape('eperon');
    // ─── rochers : éboulis au pied, marches, blocs épars ───
    const obstacles = [];
    const geoRoc = [0, 1, 2].map((k) => KIT.rocher({ graine: 11 + k * 7, sx: 1, sy: .72, sz: .9, rugosite: .2 + k * .05, facettes: 5 + k, niveau: k === 0 ? 3 : 2 }));
    const rocs = [[], [], []];
    const poserRoc = (x, z, s, y, obst = true, ry) => { const k = rocs.reduce((a, l, i) => (l.length < rocs[a].length ? i : a), 0); const yy = y ?? hauteur(x, z) - s * .12; rocs[k].push(KIT.matrice(x, yy, z, ry ?? r() * 6.28, s, s * (.7 + r() * .5))); if (obst && y === undefined) obstacles.push({ x, z, r: s * .85 }); };
    // blocs tombés au pied des ailes et aux bouts de falaise
    for (let q = 0; q < 26; q++) { const s = r.entre(-30, 30); if (Math.abs(s) < 15.5) continue; const b = base(s); const d = r.entre(.6, 3.2); poserRoc(b.x + b.nx * d, b.z + b.nz * d, r.entre(.25, .9)); }
    for (let q = 0; q < 14; q++) { const x = r.signe() * r.entre(18, 30), z = r.entre(4, 16); poserRoc(x, z, r.entre(.3, 1.1)); }
    // marches de rochers entre étages
    const MARCHES = [
      { de: [-15.2, 2.55, ZC + 1.0], vers: [-14.4, 4.95, ZC + .95], blocs: [[-15.1, 3.15, ZC + 1.05, .42], [-14.75, 3.95, ZC + .95, .38]] },
      { de: [8.3, 4.95, ZC + 1.0], vers: [7.75, 7.15, ZC + .95], blocs: [[8.25, 5.6, ZC + 1.0, .4], [8.05, 6.45, ZC + .95, .36]] },
      { de: [7.75, 7.15, ZC + .95], vers: [9.7, 10.1, ZC + .5], blocs: [[8.35, 7.75, ZC + .95, .4], [8.95, 8.6, ZC + .85, .42], [9.5, 9.45, ZC + .7, .4]] },
    ];
    for (const M of MARCHES) for (const [x, y, z, s] of M.blocs) poserRoc(x, z, s, y - s * .55, false);
    // éboulis au pied des marches de gauche
    for (let q = 0; q < 5; q++) poserRoc(-14.5 + r.entre(-1, 1), ZC + 1.6 + r.entre(0, 1.2), r.entre(.18, .4));

    etape('rochers');
    // ─── la bauge ───
    const yFond = BAUGE.fond;
    const matArg = KIT.materiau({ texture: 'rf-argile-craquelee', echelle: 1.5, rugosite: .88, teinte: '#f0d8c6', normaleForce: 1.3 }); jetables.push(matArg);
    const bauge = KIT.creerBauge({ centre: { x: BAUGE.x, y: yFond, z: BAUGE.z }, rayon: BAUGE.r, profondeur: BAUGE.prof, capacite: 40, types: ['datte', 'figue', 'datte', 'figue', 'merise'], hauteur, places: 90, cuvette: { materiau: matArg } });
    ajouter(bauge.groupe, 'bauge'); bauge.groupe.userData.bauge = true;

    etape('bauge');
    // ─── la source : suintement, mare, joncs ───
    {
      const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; const rr = MARE.r * (.92 + KIT.bruit2(Math.cos(a) * 1.6 + 3, Math.sin(a) * 1.6) * .2); pts.push(new THREE.Vector2(MARE.x + Math.cos(a) * rr, -(MARE.z + Math.sin(a) * rr))); }
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts), 1); g.rotateX(-Math.PI / 2); g.translate(0, .02, 0);
      ajouter(KIT.creerEau({ geometrie: g, couleur: 0x3d6660, couleurFond: 0x7a6a4a, opacite: .8 }), 'mare');
      // filet d'eau qui brille sur la paroi
      const gs = KIT.grille(6, 14, (u, v) => { const y = .05 + v * 1.9, x = MARE.x + (u - .5) * (.5 + .4 * (1 - v)) + Math.sin(v * 7) * .06; const rl = relief(x, y).rel; return [x, y, ZC + rl + .012]; });
      const ms = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: .08, metalness: 0, transparent: true, opacity: .35, depthWrite: false }); jetables.push(ms);
      ajouter(new THREE.Mesh(gs, ms), 'suintement').renderOrder = 1;
      obstacles.push({ x: MARE.x, z: MARE.z, r: MARE.r * .9 });
    }
    // ─── touffes : joncs à la source, herbes sèches çà et là ───
    {
      const cJ = KIT.carteBrins({ brins: 30, couleurs: ['#3f5a24', '#8aa04a'], largeur: 3.5, courbure: .25, epis: '#6a4a2a', graine: 5 });
      const pJ = []; for (let q = 0; q < 34; q++) { const a = r() * 6.28, d = MARE.r * r.entre(.85, 1.5); const x = MARE.x + Math.cos(a) * d, z = MARE.z + Math.sin(a) * d * .9; if (z < ZC + .5) continue; pJ.push({ x, y: hauteur(x, z) - .02, z, s: r.entre(.8, 1.4), r: r() * 6.28 }); }
      ajouter(KIT.creerTouffes({ carte: cJ, positions: pJ, largeur: .7, hauteur: .95, souplesse: .5, nom: 'joncs' }));
      const cH = KIT.carteBrins({ brins: 40, couleurs: ['#9a8050', '#ecd8a0'], largeur: 2.4, courbure: .9, graine: 9 });
      const pH = []; for (let q = 0; q < 420; q++) {
        const x = r.entre(-34, 34), z = r.entre(-6, 20); const p = pied(x, z); if (p.sd < .6) continue; const rB = Math.hypot(x - BAUGE.x, z - BAUGE.z); if (rB < BAUGE.r + 1.6) continue;
        const place = Math.hypot(x / 15, (z - 2) / 6) < 1; if (place && r() < .85) continue; if (Math.abs(x) < 17 && Math.abs(x + 16.6) < 4.5 && z < 0) continue;
        pH.push({ x, y: hauteur(x, z) - .02, z, s: r.entre(.5, 1.2), r: r() * 6.28 });
      }
      ajouter(KIT.creerTouffes({ carte: cH, positions: pH, largeur: .8, hauteur: .55, souplesse: .9, nom: 'herbes' }));
    }

    etape('source-touffes');
    // ─── fruits (réservoir commun : sources et fruits portés) ───
    const fruits = KIT.creerFruits({ max: 280, detail: 1 }); ajouter(fruits.mesh, 'fruits');

    // ─── dattiers ───
    const sources = []; let troncPenche = null; const premierPlan = [], ombrantes = [];
    {
      const tPalme = cartePalme(THREE); const tE = KIT.texture('rf-ecorce-palmier');
      const matT = new THREE.MeshStandardMaterial({ map: tE.couleur, normalMap: tE.normale, roughness: .95 }); const matP = KIT.materiauVegetal({ carte: tPalme, souplesse: .05, translucide: .5, couleursSommets: true, alphaTest: .4 });
      jetables.push(matT, matP);
      const gT = [], gP = [], gTa = [], gPa = [];
      const DATTIERS = [[-15.8, 1.4, 5.4, [.2, .1]], [-11.4, 7.2, 4.7], [-17.4, 6.4, 4.1], [15.2, 2.6, 5.2, [-1.1, .5]], [17.6, 6.8, 4.8], [10.6, 8.0, 4.2], [-20.5, 2.2, 3.6]];
      const AVANT = new Set([1, 5]);
      DATTIERS.forEach(([x, z, Ht, pen], k) => {
        const surCorniche = false; const zz = z; const y0 = hauteur(x, zz) - .1;
        const lean = pen || [r.entre(-.35, .35), r.entre(-.2, .35)];
        const pts = []; for (let i = 0; i <= 14; i++) { const f = i / 14; pts.push({ x: x + lean[0] * (f * .6 + f * f * .4) * Ht * .3, y: y0 + f * Ht * (1 - Math.abs(lean[0]) * .08 * f), z: zz + lean[1] * (f * .6 + f * f * .4) * Ht * .3 }); }
        if (k === 3) troncPenche = pts;
        const GT = AVANT.has(k) ? gTa : gT, GP = AVANT.has(k) ? gPa : gP;
        GT.push(KIT.tube(pts, (f) => .24 - f * .06 + .14 * Math.pow(1 - f, 6), 10, { bosse: (f, a) => .05 * Math.abs(Math.sin(f * Ht * 7.5)) }));
        const top = pts[14]; obstacles.push({ x, z: zz, r: .32 });
        // couronne de palmes
        const nf = 26;
        for (let q = 0; q < nf; q++) {
          const vieille = q < 6; const phi = q * 2.39996 + r() * .3; const e0 = vieille ? -1.0 - r() * .35 : 1.05 - ((q - 6) / (nf - 6)) * 1.35 + r() * .15;
          const L = vieille ? r.entre(1.2, 1.7) : r.entre(2.0, 2.9); const W = vieille ? .4 : .72; const droop = vieille ? .2 : r.entre(.8, 1.4);
          const sp = []; let px = top.x, py = top.y - .05, pz = top.z, e = e0;
          for (let i = 0; i <= 10; i++) { sp.push([px, py, pz, e]); const dl = L / 10; px += Math.cos(e) * Math.cos(phi) * dl; py += Math.sin(e) * dl; pz += Math.cos(e) * Math.sin(phi) * dl; e -= droop * .1 * (1 + i * .1); }
          const pos = [], uv = [], cl = [], idx = []; const side = [-Math.sin(phi), 0, Math.cos(phi)];
          sp.forEach(([sx, sy, sz, se], i) => {
            const f = i / 10; const w = W * Math.sin(Math.PI * Math.min(1, f * 1.15 + .05)) * (f < .08 ? f / .08 : 1); const up = [-Math.sin(se) * Math.cos(phi), Math.cos(se), -Math.sin(se) * Math.sin(phi)];
            const fold = .38; for (const sg of [-1, 0, 1]) { const ww = w * Math.abs(sg); pos.push(sx + side[0] * ww * sg * Math.cos(fold) + up[0] * ww * Math.sin(fold), sy + up[1] * ww * Math.sin(fold), sz + side[2] * ww * sg * Math.cos(fold) + up[2] * ww * Math.sin(fold)); uv.push(.5 + sg * .5, f); const c = vieille ? [.62, .45, .26] : [.85 + r() * .1, .95, .82]; cl.push(...c); }
          });
          for (let i = 0; i < 10; i++) for (let c = 0; c < 2; c++) { const a = i * 3 + c, b2 = a + 1, cc = a + 3, d = cc + 1; idx.push(a, cc, b2, b2, cc, d); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
          const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { nn.setY(i, Math.abs(nn.getY(i)) * .6 + .4); } // lumière douce
          GP.push(g);
        }
        // grappes de dattes sous la couronne et dattes tombées au pied
        const grappe = []; for (let gq = 0; gq < 2; gq++) { const a = r() * 6.28; for (let q = 0; q < 7; q++) { const i = fruits.ajouter('datte', top.x + Math.cos(a) * (.28 + q * .02) + r.entre(-.06, .06), top.y - .35 - q * .07, top.z + Math.sin(a) * (.28 + q * .02) + r.entre(-.06, .06), .9); if (i >= 0) grappe.push(i); } }
        if (surCorniche) return;
        const src = { id: 'dattier' + k, type: 'dattier', nom: 'Le dattier', fruit: 'datte', pos: { x, y: hauteur(x, zz), z: zz }, max: 6, stock: 0, au: [], grappe, cueillette: [] };
        for (let q = 0; q < 4; q++) { const a = q / 4 * 6.28 + .4; src.cueillette.push({ x: x + Math.cos(a) * .7, y: hauteur(x + Math.cos(a) * .7, zz + Math.sin(a) * .7), z: zz + Math.sin(a) * .7 }); }
        src._tomber = () => { if (src.au.length >= src.max) return false; const a = r() * 6.28, d = r.entre(.4, 1.0); const fx = x + Math.cos(a) * d, fz = zz + Math.sin(a) * d; const i = fruits.ajouter('datte', fx, hauteur(fx, fz) - .02, fz, 1); if (i < 0) return false; src.au.push(i); src.stock = src.au.length; return true; };
        src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; fruits.retirer(i); src.stock = src.au.length; return 'datte'; };
        src.secouer = () => { let n = 0; for (let q = 0; q < 3; q++) if (src._tomber()) n++; return n; };
        src._repousse = r.entre(14, 26); src._t = 0;
        for (let q = 0; q < 3; q++) src._tomber();
        sources.push(src);
      });
      const dPalme = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tPalme, alphaTest: .4 }); jetables.push(dPalme);
      for (const [lt, lp, nom] of [[gT, gP, ''], [gTa, gPa, '-avant']]) {
        if (!lt.length) continue; const grp = new THREE.Group(); ajouter(grp, 'dattiers' + nom);
        const mT = new THREE.Mesh(KIT.fusionner(lt), matT); mT.castShadow = true; mT.receiveShadow = true; grp.add(mT);
        const mP = new THREE.Mesh(KIT.fusionner(lp), matP); mP.castShadow = true; mP.receiveShadow = true; mP.customDepthMaterial = dPalme; grp.add(mP);
        if (nom) premierPlan.push(grp); ombrantes.push(mT, mP);
      }
    }
    etape('dattiers');
    // ─── figuiers de Barbarie ───
    {
      const matO = KIT.materiau({ texture: 'rf-opuntia', echelle: .55, rugosite: .62, normaleForce: .8 }); jetables.push(matO);
      const raq = new THREE.IcosahedronGeometry(1, 1); raq.deleteAttribute('uv');
      const gs = [];
      [[-13.2, 8.6], [11.6, 8.7], [-17.6, 4.6]].forEach(([x, z], k) => {
        const y0 = hauteur(x, z) - .05; const figues = [];
        const pousser = (px, py, pz, ang, rot, niv) => {
          const s = .36 - niv * .05; const m = new THREE.Matrix4().compose(new THREE.Vector3(px, py + s * 1.1 * Math.cos(ang), pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, ang, 'YXZ')), new THREE.Vector3(s * .8, s * 1.12, s * .11));
          gs.push(KIT.transformer(raq, m));
          const tip = new THREE.Vector3(0, 1.05, 0).applyMatrix4(m);
          if (niv < 3) { const n = niv === 0 ? 3 : 1 + (r() < .6 ? 1 : 0); for (let q = 0; q < n; q++) pousser(tip.x, tip.y - .05, tip.z, ang + r.entre(-.75, .75), rot + r.entre(-.9, .9), niv + 1); }
          else for (let q = 0; q < 2; q++) { const i = fruits.ajouter('figue', tip.x + r.entre(-.08, .08), tip.y - .02, tip.z + r.entre(-.05, .05), .85); if (i >= 0) figues.push(i); }
        };
        for (let q = 0; q < 3; q++) pousser(x + r.entre(-.3, .3), y0, z + r.entre(-.3, .3), r.entre(-.3, .3), r() * 6.28, 0);
        obstacles.push({ x, z, r: 1.0 });
        const src = { id: 'figuier' + k, type: 'figuier', nom: 'Le figuier de Barbarie', fruit: 'figue', pos: { x, y: y0, z }, max: figues.length, stock: figues.length, au: figues.slice(), cache: [], cueillette: [] };
        for (let q = 0; q < 4; q++) { const a = q / 4 * 6.28; src.cueillette.push({ x: x + Math.cos(a) * 1.25, y: hauteur(x + Math.cos(a) * 1.25, z + Math.sin(a) * 1.25), z: z + Math.sin(a) * 1.25 }); }
        src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; const e = fruits.etat(i); src.cache.push([e.x, e.y, e.z]); fruits.retirer(i); src.stock = src.au.length; return 'figue'; };
        src._tomber = () => { const p = src.cache.pop(); if (!p) return false; const i = fruits.ajouter('figue', p[0], p[1], p[2], .85); if (i >= 0) src.au.push(i); src.stock = src.au.length; return true; };
        src._repousse = r.entre(20, 34); src._t = 0;
        sources.push(src);
      });
      const g = KIT.fusionner(gs); KIT.teinter(g, (x, y, z, nx, ny) => { const t = .8 + .2 * ny; return [t, t, t]; });
      const m = ajouter(new THREE.Mesh(g, matO), 'figuiers'); m.castShadow = true; m.receiveShadow = true;
    }
    etape('figuiers');
    // ─── melons au frais près de la source ───
    {
      const x = -1.9, z = -2.1; const au = [];
      for (let q = 0; q < 4; q++) { const fx = x + r.entre(-.8, .8), fz = z + r.entre(-.5, .5); const i = fruits.ajouter('melon', fx, hauteur(fx, fz) - .05, fz, r.entre(.85, 1.05)); if (i >= 0) au.push(i); }
      const tige = KIT.tube(Array.from({ length: 12 }, (_, i) => { const f = i / 11; const xx = x - 1 + f * 2, zz = z + Math.sin(f * 7) * .35; return { x: xx, y: hauteur(xx, zz) + .02, z: zz }; }), .018, 5);
      const mtg = new THREE.MeshStandardMaterial({ color: 0x5a7a30, roughness: .7 }); jetables.push(mtg); ajouter(new THREE.Mesh(tige, mtg), 'tige-melon');
      const cF = KIT.carteBrins({ brins: 8, couleurs: ['#4a6a28', '#7a9a40'], largeur: 14, courbure: 1.2, graine: 13 });
      const pf = []; for (let q = 0; q < 9; q++) { const fx = x + r.entre(-1.1, 1.1), fz = z + r.entre(-.6, .6); pf.push({ x: fx, y: hauteur(fx, fz) - .03, z: fz, s: r.entre(.6, 1), r: r() * 6.28 }); }
      ajouter(KIT.creerTouffes({ carte: cF, positions: pf, largeur: .55, hauteur: .3, plans: 2, souplesse: .3, nom: 'feuilles-melon' }));
      const src = { id: 'melons', type: 'melons', nom: 'Les melons', fruit: 'melon', pos: { x, y: hauteur(x, z), z }, max: 4, stock: au.length, au, cache: [], cueillette: [{ x: x - .4, y: hauteur(x - .4, z + .9), z: z + .9 }, { x: x + .6, y: hauteur(x + .6, z + .9), z: z + .9 }] };
      src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; const e = fruits.etat(i); src.cache.push([e.x, e.y, e.z]); fruits.retirer(i); src.stock = src.au.length; return 'melon'; };
      src._tomber = () => { const p = src.cache.pop(); if (!p) return false; const i = fruits.ajouter('melon', p[0], p[1], p[2], .95); if (i >= 0) src.au.push(i); src.stock = src.au.length; return true; };
      src._repousse = 40; src._t = 0; sources.push(src);
    }

    etape('melons');
    // ═════════ agrès ═════════
    const agres = [];
    const A = (o) => { o.etat = o.etat || {}; o.animer = o.animer || (() => {}); if (o.objet) o.objet.userData.agres = o.id; agres.push(o); return o; };
    const pt = (x, z, dy = 0, role) => ({ x, y: hauteur(x, z) + dy, z, role });
    // coulée de sable
    A({ id: 'coulee', type: 'glissade', famille: 'glisse', nom: 'La coulée de sable', ancres: [{ x: 15.5, y: N_SOL[1], z: ZC + 1.05, role: 'haut' }, pt(20.3, -.15, 0, 'bas')] });
    // arche de roche
    {
      const ax = 9.4, az = 3.8;
      const f = (x, y, z) => {
        const dx = (x - ax) / 1.0, dz = z - az; const rr = Math.hypot(dx * .92, (y + .5) * .78);
        let d = Math.max(Math.abs(rr - 1.55) - .42 - (y > 1.2 ? .12 : 0), Math.abs(dz) - .46 - .12 * (1 - lisse(0, 1.4, y)));
        d = sd.umin(d, sd.ellipsoide(x - ax - 1.62, y - .15, z - az, .62, .5, .62), .3); d = sd.umin(d, sd.ellipsoide(x - ax + 1.62, y - .1, z - az, .66, .45, .6), .3);
        d += KIT.fbm3(x * 1.2, y * 1.2, z * 1.2, 3) * .16 + Math.sin((y + .3) / .3 * Math.PI) * .025;
        return Math.max(d, -.25 - y);
      };
      const g = KIT.mailler(f, [ax - 2.6, -.35, az - 1], [ax + 2.6, 2.4, az + 1], .095, { inverse: true, aoPortee: .45 });
      const m = ajouter(new THREE.Mesh(g, matRoche), 'arche'); m.castShadow = true; m.receiveShadow = true;
      obstacles.push({ x: ax - 1.62, z: az, r: .62 }, { x: ax + 1.62, z: az, r: .62 });
      A({ id: 'arche', type: 'arche', famille: 'franchir', nom: "L'arche", ancres: [pt(ax, az + 1.4, 0, 'avant'), pt(ax, az - 1.4, 0, 'apres'), { x: ax, y: hauteur(ax, az) + 1.55, z: az, role: 'sommet' }] });
    }
    // pierre branlante
    {
      const bx = -7.6, bz = 4.2, y0 = hauteur(bx, bz);
      poserRoc(bx, bz, .42, y0 - .12, false); obstacles.push({ x: bx, z: bz, r: .5 });
      const dalle = new THREE.Mesh(KIT.rocher({ graine: 41, sx: 1.25, sy: .15, sz: .46, rugosite: .12, facettes: 3, assise: false }), matRoche);
      const pivot = new THREE.Group(); pivot.position.set(bx, y0 + .42, bz); pivot.add(dalle); ajouter(pivot, 'pierre-branlante'); dalle.castShadow = true; dalle.receiveShadow = true;
      A({ id: 'bascule', type: 'bascule', famille: 'bascule', nom: 'La pierre branlante', ancres: [{ x: bx - 1.1, y: y0 + .45, z: bz, role: 'boutA' }, { x: bx + 1.1, y: y0 + .45, z: bz, role: 'boutB' }, { x: bx, y: y0 + .5, z: bz, role: 'pivot' }],
        etat: { inclinaison: .35 }, objet: pivot,
        animer(t, e) { e = e || this.etat; pivot.rotation.z = e.inclinaison !== undefined ? -clamp(e.inclinaison, -1, 1) * .24 : -clamp(e.angle ?? 0, -.3, .3); },
        hauteurBout(cote, e) { e = e || this.etat; const a = -clamp(e.inclinaison ?? 0, -1, 1) * .24; return y0 + .45 + (cote === 'A' ? -1 : 1) * Math.sin(a) * 1.1; } });
      agres[agres.length - 1].animer(0);
    }
    // éboulis de galets à empiler
    {
      const gx = -9.8, gz = ZC + 1.7; const gal = KIT.rocher({ graine: 53, sx: .2, sy: .15, sz: .18, rugosite: .1, facettes: 2, niveau: 2, assise: false });
      const mG = new THREE.InstancedMesh(gal, matRoche, 9); mG.castShadow = true; mG.receiveShadow = true; ajouter(mG, 'galets');
      const galets = []; for (let q = 0; q < 9; q++) { const x = gx + r.entre(-.9, .9), z = gz + r.entre(-.4, .6); galets.push({ x, y: hauteur(x, z) + .1, z, ry: r() * 6.28 }); }
      const ag = A({ id: 'eboulis', type: 'empilement', famille: 'escalade', nom: "L'éboulis de galets", ancres: galets.map((g) => ({ x: g.x, y: g.y, z: g.z, role: 'galet' })), etat: { galets: galets.map((g) => ({ x: g.x, y: g.y, z: g.z })) }, objet: mG,
        animer(t, e) { e = e || this.etat; e.galets.forEach((g, q) => { if (q < 9) mG.setMatrixAt(q, KIT.matrice(g.x, g.y, g.z, galets[q].ry, 1)); }); mG.instanceMatrix.needsUpdate = true; } });
      ag.animer(0); obstacles.push({ x: gx, z: gz, r: .9 });
    }
    // dalle du guet
    {
      const g = KIT.rocher({ graine: 61, sx: 1.25, sy: .2, sz: 1.0, rugosite: .14, facettes: 4, assise: false });
      const m = new THREE.Mesh(g, matRoche); m.position.set(10.9, H0 + .08, ZC + .55); m.rotation.y = .15; m.castShadow = true; m.receiveShadow = true; ajouter(m, 'dalle-du-guet');
      A({ id: 'guet', type: 'guet', famille: 'guet', nom: 'La dalle du guet', ancres: [{ x: 11.1, y: H0 + .28, z: ZC + 1.25, role: 'bout' }] });
    }
    // pierre qui chante
    let lueurChant;
    {
      const cx = 5.6, cz = 5.4, y0 = hauteur(cx, cz);
      const f = (x, y, z) => { let d = sd.ellipsoide(x - cx, y - (y0 + .28), z - cz, .82, .62, .68) + KIT.fbm3(x * 1.3, y * 1.3, z * 1.3, 3) * .2 + KIT.fbm3(x * 4, y * 4, z * 4, 2) * .04; d = Math.max(d, (y - (y0 + .66)) + (x - cx) * .18 + (z - cz) * .1); const t = sd.capsule(x, y, z, cx - 1, y0 + .42, cz + .1, cx + 1, y0 + .48, cz - .1, .17); return Math.max(d, -t, y0 - .1 - y); };
      const g = KIT.mailler(f, [cx - 1.1, y0 - .15, cz - 1], [cx + 1.1, y0 + 1.1, cz + 1], .06, { inverse: true, aoPortee: .35 });
      const m = ajouter(new THREE.Mesh(g, matRoche), 'pierre-qui-chante'); m.castShadow = true; m.receiveShadow = true;
      const ml = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); jetables.push(ml);
      lueurChant = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), ml); lueurChant.scale.set(4, 1, 1); lueurChant.position.set(cx, y0 + .45, cz); ajouter(lueurChant, 'lueur-chant');
      obstacles.push({ x: cx, z: cz, r: .75 });
      A({ id: 'chanteuse', type: 'chanteuse', famille: 'chante', nom: 'La pierre qui chante', ancres: [{ x: cx - .95, y: y0 + .3, z: cz + .1, role: 'trou' }, pt(cx, cz + 1.1, 0, 'devant')], etat: { chant: 0 },
        animer(t, e) { e = e || this.etat; ml.opacity = clamp(e.chant ?? e.souffle ?? e.force ?? 0) * (.35 + .1 * Math.sin(t * 9)); } });
    }
    // tourbillon de sable
    let tourb;
    {
      const cx = -3.2, cz = 6.6; const disque = new THREE.Mesh(new THREE.CircleGeometry(.9, 32), new THREE.MeshStandardMaterial({ map: carteSpirale(THREE), transparent: true, depthWrite: false, roughness: 1 }));
      disque.rotation.x = -Math.PI / 2; disque.position.set(cx, hauteur(cx, cz) + .015, cz); disque.renderOrder = 1; ajouter(disque, 'spirale'); jetables.push(disque.material);
      const N = 90; const pp = new Float32Array(N * 3); const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      const mp = new THREE.PointsMaterial({ color: 0xe8c896, size: .035, transparent: true, opacity: 0, depthWrite: false }); jetables.push(mp);
      const pts = new THREE.Points(gP, mp); pts.frustumCulled = false; ajouter(pts, 'grains-tourbillon');
      const ph = Array.from({ length: N }, () => [r() * 6.28, r(), r()]); const y0 = hauteur(cx, cz);
      tourb = A({ id: 'tourbillon', type: 'tourbillon', famille: 'tourne', nom: 'Le tourbillon', ancres: [{ x: cx, y: y0, z: cz, role: 'centre' }], etat: { force: 0 },
        animer(t, e) { e = e || this.etat; const f = clamp(e.force ?? 0); mp.opacity = f * .8; if (f < .01) return; disque.rotation.z = t * 2 * f;
          for (let q = 0; q < N; q++) { const [a0, h, rr] = ph[q]; const a = a0 + t * (3 + 4 * (1 - h)) * f; const R = (.15 + rr * .55) * (.4 + h * .9); pp[q * 3] = cx + Math.cos(a) * R; pp[q * 3 + 1] = y0 + h * 1.4 * f; pp[q * 3 + 2] = cz + Math.sin(a) * R; }
          gP.attributes.position.needsUpdate = true; } });
    }
    // coloquinte (qu'on pousse) et deux autres au repos
    {
      const cx = 2.6, cz = 6.6; const iC = fruits.ajouter('melon', cx, hauteur(cx, cz) - .02, cz, .8);
      for (const [x, z] of [[3.4, 7.3], [1.8, 7.5]]) fruits.ajouter('melon', x, hauteur(x, z) - .03, z, .7);
      A({ id: 'coloquinte', type: 'ballon', famille: 'pousse', nom: 'La coloquinte', rayon: .2, ancres: [{ x: cx, y: hauteur(cx, cz), z: cz, role: 'position' }], etat: { x: cx, z: cz, angle: 0 },
        animer(t, e) { e = e || this.etat; if (e.x === undefined) return; fruits.placer(iC, e.x, hauteur(e.x, e.z) - .02, e.z, e.angle ?? e.rx ?? 0); } });
    }
    // racine suspendue : un faisceau de fibres qui pend du grand dattier penché
    {
      const tp = troncPenche[7]; const ax = tp.x, ay = tp.y - .1, az = tp.z, L = Math.max(1.2, ay - .62);
      const pts = []; for (let i = 0; i <= 18; i++) { const f = i / 18; pts.push({ x: Math.sin(f * 9) * .03, y: -f * L, z: Math.sin(f * 5) * .03 }); }
      const g = KIT.tube(pts, (f) => .04 + .018 * Math.sin(f * 30) ** 2 + (f > .92 ? .06 * (f - .92) / .08 : 0), 6, { bosse: (f, a) => .25 * Math.sin(a * 6.28 * 3 + f * 20) });
      const mR = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: .9 }); jetables.push(mR);
      const pivot = new THREE.Group(); pivot.position.set(ax, ay, az); const mr = new THREE.Mesh(g, mR); mr.castShadow = true; pivot.add(mr); ajouter(pivot, 'racine-suspendue');
      A({ id: 'racine', type: 'balancoire', famille: 'balance', nom: 'La racine suspendue', ancres: [{ x: ax, y: ay, z: az, role: 'accroche' }, { x: ax, y: ay - L, z: az, role: 'siege' }], etat: { angle: 0 }, longueur: L, objet: pivot,
        animer(t, e) { e = e || this.etat; pivot.rotation.x = e.angle || Math.sin(t * .7) * .03; pivot.rotation.z = e.angleX || 0; } });
    }
    // tunnel de l'éperon
    A({ id: 'tunnel', type: 'tunnel', famille: 'tunnel', nom: "Le tunnel de l'éperon", ancres: [pt(EP.x - 3.3, EP.z + .5, 0, 'entree'), pt(EP.x + 3.6, EP.z + 1.2, 0, 'sortie')] });

    etape('agres');
    // les rochers posés plus haut (blocs, marches, pivots) en trois modèles instanciés, puis les cailloux
    rocs.forEach((l, k) => { if (l.length) ajouter(KIT.instances(geoRoc[k], matRoche, l), 'rochers' + k); });
    {
      const gC = KIT.rocher({ graine: 71, sx: 1, sy: .6, sz: .85, rugosite: .15, facettes: 3, niveau: 1 }); const lc = [];
      for (let q = 0; q < 190; q++) {
        let x, z; if (q < 120) { const s0 = r.entre(-28, 28), b = base(s0), d = r.entre(.4, 2.6) ** 1.5; x = b.x + b.nx * d; z = b.z + b.nz * d; } else { x = r.entre(-24, 24); z = r.entre(-3, 14); }
        if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + .4 || Math.hypot(x - MARE.x, z - MARE.z) < MARE.r) continue;
        const sc = r.entre(.04, .14) * (q < 120 ? 1.4 : 1); lc.push(KIT.matrice(x, hauteur(x, z) - sc * .25, z, r() * 6.28, sc, sc * r.entre(.6, 1)));
      }
      const mc = ajouter(KIT.instances(gC, matRoche, lc, { ombre: false }), 'cailloux'); mc.castShadow = false;
    }

    // ═════════ cellules et graphe de déplacement ═════════
    const nav = KIT.creerGraphe(); const cellules = [];
    const porteDe = new Map();
    const ground = (x, z) => ({ x, y: hauteur(x, z), z });
    const marcheSol = (a, b) => { const A0 = nav.points[a], B0 = nav.points[b]; const L = Math.hypot(B0.x - A0.x, B0.z - A0.z); const n = Math.max(2, Math.ceil(L / .5)); const ch = []; for (let i = 0; i <= n; i++) { const t = i / n, x = mix(A0.x, B0.x, t), z = mix(A0.z, B0.z, t); ch.push({ x, y: i === 0 ? A0.y : i === n ? B0.y : hauteur(x, z), z }); } return nav.relier(a, b, 'walk', { chemin: ch }); };
    const coupeObstacle = (A0, B0) => { for (const o of obstacles) { const vx = B0.x - A0.x, vz = B0.z - A0.z, L2 = vx * vx + vz * vz || 1; const t = clamp(((o.x - A0.x) * vx + (o.z - A0.z) * vz) / L2); const d = Math.hypot(A0.x + vx * t - o.x, A0.z + vz * t - o.z); if (d < o.r * .9 && t > .05 && t < .95) return true; } const mB = Math.hypot((A0.x + B0.x) / 2 - BAUGE.x, (A0.z + B0.z) / 2 - BAUGE.z); return mB < BAUGE.r * .8; };
    // portes et intérieurs des niches
    toutes.forEach((n, k) => {
      const e = entreeDe(n), sol = N_SOL[n.e];
      const porte = nav.point({ x: e.x, y: sol, z: ZC + .22 }, 'porte'); porteDe.set(n.salle ? 'salle' : k, porte);
      const places = []; const rangs = [ZC - .32, ZC - .82]; const nx = Math.max(2, Math.floor((n.w - .7) / .55) + 1);
      for (const zz of rangs) for (let q = 0; q < nx; q++) { const xx = n.x - (n.w / 2 - .42) + q * ((n.w - .84) / Math.max(1, nx - 1)); const sh = zz < ZC - .5 ? .85 : 1; places.push({ x: n.x + (xx - n.x) * sh, y: sol, z: zz }); }
      const cel = { id: n.salle ? 'salle' : 'niche' + k, nom: n.salle ? 'La salle commune' : 'Niche ' + (k + 1), etage: n.e, famille: null, entree: porte, centre: { x: n.x, y: sol + .5, z: ZC - .5 }, rayon: n.w / 2 + .2, sol, places, capacite: places.length,
        bornes: { x0: n.x - n.w / 2 + .25, x1: n.x + n.w / 2 - .25, y0: sol, y1: sol + n.h, z0: ZC - 1.1, z1: ZC + .1 } };
      if (n.salle) cel.commune = true; else cellules.push(cel);
      n._cel = cel;
    });
    // nids de fibres au fond des niches, et quelques dattes en réserve
    {
      const matNid = KIT.materiau({ texture: 'rf-litiere-nid', echelle: .9, rugosite: 1, teinte: '#ffe8b8', interieur: { couleur: '#ffc890', jour: .3, nuit: .6 } }); jetables.push(matNid);
      const gN = []; const rN = KIT.alea(31);
      toutes.forEach((n, k) => {
        const sol = N_SOL[n.e]; const nb = n.salle ? 0 : 1 + (n.w > 2.9 ? 1 : 0);
        for (let q = 0; q < nb; q++) {
          const cx = n.x + (nb > 1 ? (q - .5) * n.w * .44 : rN.entre(-.3, .3)), cz = ZC - .62 + rN.entre(-.08, .08), R = rN.entre(.42, .52);
          const pts = Array.from({ length: 29 }, (_, i) => { const a = i / 28 * Math.PI * 2; const rr = R * (1 + KIT.bruit2(Math.cos(a) * 2 + k, Math.sin(a) * 2) * .12); return { x: cx + Math.cos(a) * rr, y: sol + .05, z: cz + Math.sin(a) * rr * .8 }; });
          const g = KIT.tube(pts, (f) => .11 + .025 * Math.sin(f * 41), 7); const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) pp.setY(i, sol + Math.max(0, (pp.getY(i) - sol)) * .75 + .005);
          g.computeVertexNormals(); KIT.teinter(g, (x, y) => { const t = .7 + .3 * clamp((y - sol) / .1); return [t, t, t]; }); gN.push(g);
          const disque = new THREE.CircleGeometry(R * .95, 18); disque.rotateX(-Math.PI / 2); disque.scale(1, 1, .8); disque.translate(cx, sol + .012, cz); KIT.teinter(disque, () => [.78, .78, .78]); gN.push(disque);
        }
        if (!n.salle) for (let q = 0; q < 2 + (k % 3); q++) fruits.ajouter('datte', n.x + n.w * .3 - q * .09, sol + .03, ZC - .7 + (q % 2) * .08, .95);
      });
      const mN = ajouter(new THREE.Mesh(KIT.fusionner(gN), matNid), 'nids'); mN.receiveShadow = false;
      // une pierre chaude dans chaque niche : elle luit doucement le jour, plus fort la nuit (la maison est habitée)
      const gPc = KIT.rocher({ graine: 77, sx: 1, sy: .7, sz: .85, rugosite: .12, facettes: 3, niveau: 1 }); const lPc = [];
      toutes.forEach((n, k) => { if (n.salle) return; const sol = N_SOL[n.e]; lPc.push(KIT.matrice(n.x - n.w * .36, sol + .02, ZC - .95, rN() * 6, .085)); lPc.push(KIT.matrice(n.x - n.w * .3, sol + .02, ZC - 1.0, rN() * 6, .06)); });
      matChaud = new THREE.MeshStandardMaterial({ color: 0xd08048, roughness: .55, emissive: 0xff8a3a, emissiveIntensity: .4 }); jetables.push(matChaud);
      ajouter(KIT.instances(gPc, matChaud, lPc, { ombre: false }), 'pierres-chaudes');
    }
    // corniches : un point devant chaque porte de l'étage, et aux bouts
    const ptsCorniche = [];
    CORNICHES.forEach(([xa, xb, e]) => {
      const sol = N_SOL[e]; const zl = ZC + .98; const xs = [xa + .3, xb - .3];
      toutes.forEach((n, k) => { if (n.e === e && !n.salle) { const ex = entreeDe(n).x; if (ex > xa + .2 && ex < xb - .2) xs.push(ex); } });
      xs.sort((a, b) => a - b); const ids = xs.map((x) => nav.point({ x, y: sol, z: zl }, 'corniche'));
      for (let i = 0; i < ids.length - 1; i++) nav.relier(ids[i], ids[i + 1], 'walk');
      ids.forEach((id) => ptsCorniche.push({ id, e, x: nav.points[id].x }));
    });
    // portes des étages ↔ corniche (ou sol pour l'étage 0)
    toutes.forEach((n, k) => {
      const p = porteDe.get(n.salle ? 'salle' : k);
      if (n.e === 0) { const d = nav.point(ground(entreeDe(n).x, ZC + 1.7), 'sol'); nav.relier(d, p, 'walk'); n._devant = d; }
      else { let best = null, bd = 9; for (const c of ptsCorniche) if (c.e === n.e && Math.abs(c.x - nav.points[p].x) < bd) { bd = Math.abs(c.x - nav.points[p].x); best = c.id; } if (best !== null) nav.relier(best, p, 'walk'); }
    });
    // saut au-dessus de la brèche de la corniche de l'étage 1
    { const a = nav.plusProche(-5.3, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche'), b = nav.plusProche(-4.0, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche'); if (a !== b) nav.relier(a, b, 'saut'); }
    // cheminées et passages (points dans les niches)
    const dansNiche = (id, x, y) => { const n = nicheDe(id); const q = nav.point({ x, y: N_SOL[n.e], z: ZC - .3 }, 'cellule'); nav.points[q].cellule = n._cel.id; nav.relier(porteDe.get(id), q, 'walk'); return q; };
    for (const c of CHEMINEES) { const a = dansNiche(c.a, c.xa), b = dansNiche(c.b, c.xb); const A0 = nav.points[a], B0 = nav.points[b]; nav.relier(a, b, Math.abs(c.xa - c.xb) < .7 ? 'saut' : 'tube', { chemin: [A0, { x: c.xa, y: A0.y + .4, z: ZC - .2 }, { x: c.xb, y: B0.y - .3, z: ZC - .2 }, B0] }); }
    for (const p of PASSAGES) { const A0 = NICHES[p.a], B0 = NICHES[p.b]; const xa = A0.x + A0.w / 2 - .5, xb = B0.x - B0.w / 2 + .5; nav.relier(dansNiche(p.a, xa), dansNiche(p.b, xb), 'tube'); }
    // marches de rochers
    for (const M of MARCHES) {
      const a = nav.plusProche(M.de[0], M.de[1], M.de[2], (p) => p.genre === 'corniche' && Math.abs(p.y - M.de[1]) < .2);
      let b = nav.plusProche(M.vers[0], M.vers[1], M.vers[2], (p) => p.genre === 'corniche' && Math.abs(p.y - M.vers[1]) < .2 && Math.hypot(p.x - M.vers[0], p.z - M.vers[2]) < 1.2);
      if (b < 0) b = nav.point({ x: M.vers[0], y: M.vers[1], z: M.vers[2] }, M.vers[1] > 9 ? 'agres' : 'corniche');
      nav.relier(a, b, 'steps', { chemin: [nav.points[a]].concat(M.blocs.map(([x, y, z, s]) => ({ x, y: y + s * .1, z }))).concat([nav.points[b]]) });
      if (M.vers[1] > 9) { nav.points[b].agres = 'guet'; const g = nav.point({ x: 11.1, y: H0 + .28, z: ZC + 1.2 }, 'agres'); nav.points[g].agres = 'guet'; nav.relier(b, g, 'walk'); }
    }
    // talus (monter, descendre) et coulée (descendre seulement)
    const cG = nav.plusProche(-15.3, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche');
    const piedTalus = nav.point(ground(-19.6, -1.0), 'sol');
    { const ch = []; for (let i = 0; i <= 12; i++) { const t = i / 12; const x = mix(-15.3, -19.6, t), z = mix(ZC + .98, -1.0, t); ch.push({ x, y: Math.max(i ? hauteur(x, z) : N_SOL[1], 0), z }); } nav.relier(cG, piedTalus, 'walk', { chemin: ch }); }
    const cD = nav.plusProche(15.0, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche');
    const piedCoulee = nav.point(ground(20.5, -.1), 'sol');
    { const ch = []; for (let i = 0; i <= 14; i++) { const t = i / 14; const x = mix(15.4, 20.5, t), z = mix(ZC + 1.0, -.1, t); ch.push({ x, y: i ? hauteur(x, z) + .02 : N_SOL[1], z }); } nav.relier(cD, piedCoulee, 'chute', { chemin: ch, sens: 1 }); }
    // sol : bauge, sources, agrès, semis de points
    const ptsSol = [piedTalus, piedCoulee];
    toutes.forEach((n) => { if (n._devant !== undefined) ptsSol.push(n._devant); });
    const pBauge = []; for (let q = 0; q < 8; q++) { const a = q / 8 * 6.28; const id = nav.point(ground(BAUGE.x + Math.cos(a) * (BAUGE.r + .7), BAUGE.z + Math.sin(a) * (BAUGE.r + .7)), 'bauge'); pBauge.push(id); ptsSol.push(id); }
    const pCentre = nav.point({ x: BAUGE.x, y: yFond + .05, z: BAUGE.z }, 'bauge'); nav.points[pCentre].dansBauge = true;
    pBauge.forEach((id, q) => { if (q % 2 === 0) nav.relier(id, pCentre, 'walk'); });
    for (const s of sources) { const c = s.cueillette[0]; const id = nav.point(c, 'source'); nav.points[id].source = s.id; s.nav = id; ptsSol.push(id); }
    for (const a of agres) for (const an of a.ancres) { if (Math.abs(an.y - hauteur(an.x, an.z)) > .3 || an.role === 'trou' || an.role === 'sommet' || an.role === 'pivot') continue; const id = nav.point(an, 'agres'); nav.points[id].agres = a.id; nav.points[id].role = an.role; an.nav = id; ptsSol.push(id); }
    const voyage = nav.point(ground(EP.x + 5.4, EP.z + 1.8), 'voyage'); const tE = agres.find((a) => a.id === 'tunnel');
    nav.relier(tE.ancres[0].nav, tE.ancres[1].nav, 'tube', { chemin: [tE.ancres[0], { x: EP.x, y: .2, z: EP.z + .85 }, tE.ancres[1]] }); marcheSol(tE.ancres[1].nav, voyage);
    for (let x = -18; x <= 18; x += 3.6) for (let z = -2.2; z <= 9.2; z += 2.85) {
      const xx = x + r.entre(-.6, .6), zz = z + r.entre(-.5, .5); if (obstacles.some((o) => Math.hypot(o.x - xx, o.z - zz) < o.r + .4)) continue; if (Math.hypot(xx - BAUGE.x, zz - BAUGE.z) < BAUGE.r + .9) continue; if (pied(xx, zz).sd < 1.2) continue;
      ptsSol.push(nav.point(ground(xx, zz), 'sol'));
    }
    // liaisons au sol : voisins proches sans obstacle, puis on garantit la connexité
    const deja = new Set(nav.aretes.map((e) => Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b)));
    const lier = (a, b) => { const k2 = Math.min(a, b) + ':' + Math.max(a, b); if (deja.has(k2) || a === b) return false; deja.add(k2); marcheSol(a, b); return true; };
    for (const a of ptsSol) {
      const A0 = nav.points[a]; const proches = ptsSol.filter((b) => b !== a).map((b) => [b, Math.hypot(nav.points[b].x - A0.x, nav.points[b].z - A0.z)]).sort((p, q) => p[1] - q[1]);
      let n = 0; for (const [b, d] of proches) { if (d > 5.2 || n >= 4) break; if (coupeObstacle(A0, nav.points[b])) continue; if (lier(a, b)) n++; else n++; }
    }
    { // connexité (on relie chaque composante à la principale par sa paire la plus proche)
      const comp = () => { const c = new Int32Array(nav.points.length).fill(-1); let k = 0; for (let s = 0; s < nav.points.length; s++) { if (c[s] >= 0) continue; const pile = [s]; c[s] = k; while (pile.length) { const u = pile.pop(); for (const e of nav.aretes) { const v = e.a === u ? e.b : e.b === u ? e.a : -1; if (v >= 0 && c[v] < 0) { c[v] = k; pile.push(v); } } } k++; } return c; };
      for (let it = 0; it < 12; it++) { const c = comp(); const solC = ptsSol.filter((p) => c[p] !== c[ptsSol[0]]); if (!solC.length) break; let best = null; for (const a of solC) for (const b of ptsSol) if (c[b] === c[ptsSol[0]]) { const d = Math.hypot(nav.points[a].x - nav.points[b].x, nav.points[a].z - nav.points[b].z); if (!best || d < best[2]) best = [a, b, d]; } if (best) lier(best[0], best[1]); else break; }
    }

    etape('graphe');
    // pistes damées : le sable est plus sombre et plus lisse là où l'on passe souvent
    {
      const segs = []; for (const e of nav.aretes) { if (e.style !== 'walk') continue; const A0 = nav.points[e.a], B0 = nav.points[e.b]; if (A0.genre === 'corniche' || B0.genre === 'corniche' || A0.genre === 'cellule') continue; if (Math.abs(A0.y - hauteur(A0.x, A0.z)) > .35 || Math.abs(B0.y - hauteur(B0.x, B0.z)) > .35) continue; segs.push([A0.x, A0.z, B0.x, B0.z]); }
      const g = meshSol.geometry, p = g.attributes.position, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); if (x < -24 || x > 24 || z < ZC - .5 || z > 14) continue; let dm = 9;
        for (const [ax, az, bx, bz] of segs) { const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; const t = clamp(((x - ax) * vx + (z - az) * vz) / L2); const d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < dm) dm = d; }
        const k = lisse(.75, .1, dm + KIT.bruit2(x * 1.7, z * 1.7) * .25) * .16; if (k > 0) { c.setXYZ(i, c.getX(i) * (1 - k), c.getY(i) * (1 - k * 1.05), c.getZ(i) * (1 - k * 1.1)); }
      }
      c.needsUpdate = true;
    }

    // ═════════ lointain : le ciel (son panorama montre déjà les mesas au loin ; les dunes du sol vont jusqu'à l'horizon) ═════════
    const ciel = KIT.creerCiel({ image: 'rf-desert-ciel', imageNuit: 'rf-desert-crepuscule', horizonV: .95, hautV: .9, horizonVNuit: .69, hautVNuit: .62, tours: 2 });
    ajouter(ciel.mesh);

    etape('lointain');
    // ═════════ lumière du jour ═════════
    const tableAmb = KIT.ambiances([
      { h: 0.00, soleilCouleur: '#7186b8', soleilIntensite: .32, cielHaut: '#202a48', cielZenith: '#070d22', cielHorizon: '#1b2546', cielBas: '#141a26', hemiIntensite: .32, brumeCouleur: '#18203a', brumeDensite: .006, expo: 1.15, nuit: 1, expoCiel: .5 },
      { h: 0.21, soleilCouleur: '#7186b8', soleilIntensite: .3, cielHaut: '#262c46', cielZenith: '#0d1530', cielHorizon: '#2a3050', cielBas: '#1a1c28', hemiIntensite: .3, brumeCouleur: '#232a44', brumeDensite: .006, expo: 1.15, nuit: .9, expoCiel: .55 },
      { h: 0.27, soleilCouleur: '#ffad78', soleilIntensite: 1.3, cielHaut: '#8a8aa0', cielZenith: '#46659c', cielHorizon: '#f0b088', cielBas: '#8a6a58', hemiIntensite: .55, brumeCouleur: '#d8a888', brumeDensite: .0045, expo: 1, nuit: .12, expoCiel: .9 },
      { h: 0.36, soleilCouleur: '#ffeed6', soleilIntensite: 2.7, cielHaut: '#a8b4c4', cielZenith: '#3d72bd', cielHorizon: '#d6dde0', cielBas: '#b89c78', hemiIntensite: .5, brumeCouleur: '#d8d4c8', brumeDensite: .0032, expo: .95, nuit: 0, expoCiel: 1 },
      { h: 0.50, soleilCouleur: '#fff5e6', soleilIntensite: 3.2, cielHaut: '#a8b8c8', cielZenith: '#3876c4', cielHorizon: '#dfe4e2', cielBas: '#c4a47a', hemiIntensite: .52, brumeCouleur: '#e0dccc', brumeDensite: .003, expo: .9, nuit: 0, expoCiel: 1 },
      { h: 0.66, soleilCouleur: '#ffe0ae', soleilIntensite: 2.9, cielHaut: '#b4b4b4', cielZenith: '#3a70b8', cielHorizon: '#eed6b2', cielBas: '#c49e74', hemiIntensite: .5, brumeCouleur: '#e6d2b0', brumeDensite: .0035, expo: .92, nuit: 0, expoCiel: 1 },
      { h: 0.75, soleilCouleur: '#ffb26a', soleilIntensite: 2.5, cielHaut: '#b4a49c', cielZenith: '#41689f', cielHorizon: '#f4bc88', cielBas: '#b88660', hemiIntensite: .42, brumeCouleur: '#e8b88c', brumeDensite: .004, expo: 1, nuit: 0, expoCiel: 1 },
      { h: 0.81, soleilCouleur: '#ff8448', soleilIntensite: 1.4, cielHaut: '#8a6e74', cielZenith: '#2e4c84', cielHorizon: '#ee8a5c', cielBas: '#7a5446', hemiIntensite: .45, brumeCouleur: '#c87c62', brumeDensite: .0045, expo: 1.05, nuit: .3, expoCiel: .85 },
      { h: 0.87, soleilCouleur: '#6a70a8', soleilIntensite: .45, cielHaut: '#3a3a58', cielZenith: '#141f44', cielHorizon: '#4a3e5e', cielBas: '#262230', hemiIntensite: .34, brumeCouleur: '#2e2c46', brumeDensite: .0055, expo: 1.12, nuit: .8, expoCiel: .6 },
    ]);
    const vSoleil = new THREE.Vector3();
    function ambiance(h) {
      const a = tableAmb(h);
      const jour = (h - .25) / .55; // 0 lever, 1 coucher
      if (jour > -.06 && jour < 1.06) { const ang = clamp(jour, 0, 1) * Math.PI; vSoleil.set(-Math.cos(ang), Math.max(.04, Math.sin(ang) * 1.25), .62 + .25 * Math.sin(ang)).normalize(); }
      else vSoleil.set(-.35, .85, .55).normalize(); // la lune
      a.soleilDir = vSoleil.clone(); return a;
    }

    // ═════════ animation et coupe ═════════
    let temps = 0;
    function animer(dt, t, h) {
      dt = Math.min(dt || 0, .1); temps = t ?? temps + dt; KIT.u.temps.value = temps;
      if (!KIT.u.vent.value) KIT.u.vent.value = new THREE.Vector2(.6, .25);
      const raf = .45 + .35 * Math.sin(temps * .21) + .2 * Math.sin(temps * .73); KIT.u.vent.value.set(.7 * raf, .25 * raf);
      if (h !== undefined) { const a = ambiance(h); ciel.regler(a); KIT.u.nuit.value = a.nuit; if (matChaud) matChaud.emissiveIntensity = .35 + .9 * a.nuit + .05 * Math.sin(temps * 1.1); }
      bauge.animer(dt);
      for (const ag of agres) if (ag.type === 'balancoire' || ag.type === 'tourbillon' || ag.type === 'chanteuse') ag.animer(temps);
      for (const s of sources) { if (!s._tomber) continue; s._t += dt; if (s._t > s._repousse) { s._t = 0; s._tomber(); } }
    }
    // vue en coupe : la peau avant se dissout ; les deux dattiers du premier plan s'effacent pour ne rien cacher
    // un creuseur agrandit la niche de sa famille (niveau 0..4) : on remaille les creux et la face coupée, on ajoute des places
    let creuserEnAttente = null;
    function creuser(id, niveau) {
      const n = toutes.find((q) => q._cel && q._cel.id === id); if (!n) return false;
      const c = Math.max(0, Math.min(4, Math.round(niveau ?? ((n.creuse || 0) + 1)))); if (c === (n.creuse || 0)) return false;
      n.creuse = c; const d = dimNiche(n); Object.assign(n._prim, { rx: d.rx, ry: d.ry, rz: d.rz, bb: [n.x - d.rx - .55, n.x + d.rx + .55, n._prim.sol - .3, n._prim.sol + d.ry * 1.15 + .45] });
      for (let xi = Math.floor(n._prim.bb[0]); xi <= Math.floor(n._prim.bb[1]); xi++) { if (!seaux.has(xi)) seaux.set(xi, []); const l = seaux.get(xi); if (l.indexOf(prims.indexOf(n._prim)) < 0) l.push(prims.indexOf(n._prim)); }
      const cel = n._cel; const sol = N_SOL[n.e]; const larg = d.rx * 2;
      cel.places.length = 0; const nx = Math.max(2, Math.floor((larg - .7) / .55) + 1);
      for (const zz of [ZC - .32, ZC - .82, ZC - 1.25].slice(0, c >= 3 ? 3 : 2)) for (let q = 0; q < nx; q++) { const xx = n.x - (larg / 2 - .42) + q * ((larg - .84) / Math.max(1, nx - 1)); cel.places.push({ x: n.x + (xx - n.x) * (zz < ZC - .5 ? .85 : 1), y: sol, z: zz }); }
      cel.capacite = cel.places.length; cel.rayon = d.rx + .2; cel.creuse = c;
      try { decor._navE = null; } catch (e) {}
      clearTimeout(creuserEnAttente); creuserEnAttente = setTimeout(construireCreux, 30);   // hors de l'image en cours
      return true;
    }
    function coupe(k) { uCoupe.value = clamp(k); for (const g of premierPlan) g.visible = k < .5; if (meshCorniches) meshCorniches.castShadow = k < .5; for (const m of ombrantes) m.castShadow = k < .5; }   // en coupe, plus de grandes ombres noires des corniches sur la face

    // repos des agrès
    for (const ag of agres) ag.animer(0);
    ambiance(.74); ciel.regler(ambiance(.74));
    const ms = performance.now() - t0;

    const decor = {
      racine, village: 'desert', nom: 'Le village des grès',
      hauteur, bornes: { x0: -19, x1: 19, z0: ZC + 1.2, z1: 10 }, obstacles,
      nav, cellules, commune: SALLE._cel, bauge, agres, sources, fruits,
      creuser,
      secouer(id) { const s = sources.find((q) => q.id === id); return s && s.secouer ? s.secouer() : 0; },
      coupe, plan: { z: ZC, x0: CADRE.x0, x1: CADRE.x1, y0: 0, y1: CADRE.y1 },
      cameras: { village: { position: { x: 0, y: 9.5, z: 25 }, cible: { x: 0, y: 3.2, z: -1 }, fov: 34 }, coupe: { position: { x: 0, y: 4.3, z: 13 }, cible: { x: 0, y: 4.2, z: ZC }, fov: 30 }, bauge: { position: { x: 0, y: 3.4, z: 8 }, cible: { x: 0, y: .4, z: BAUGE.z }, fov: 36 } },
      ombre: { centre: { x: 0, y: 3, z: -1 }, rayon: 24 },
      ambiance, ciel, animer, accent: '#c8814a',
      mesures: { ms: Math.round(ms), triangles: 0, etapes },
      detruire() { racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of jetables) if (m.dispose && m.isMaterial) m.dispose(); racine.removeFromParent(); },
    };
    let tri = 0; racine.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index) tri += o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); }); decor.mesures.triangles = Math.round(tri);
    return decor;
  }

  RF.decors.desert = { creer, nom: 'Le village des grès', ZC };

  // ═════════ Le refuge : le coin intime (v2, low poly doux) ═════════
  // Une alcôve creusée dans le grès, ouverte vers le spectateur (+z) : voûte en surplomb, lèvre aux arêtes adoucies et
  // éclairées, intérieur plus chaud et plus sombre au fond. Au creux, un nid de tresses à demi enfoui dans un bourrelet de
  // sable, du duvet, des brins épars ; un rai de soleil tombe d'une fente de la voûte sur le nid. Au premier plan, des
  // touffes d'herbes sèches et des plantes grasses qui débordent du cadre ; une palme sèche pend de la voûte. Hors du
  // champ serré : deux blocs de grès, la coupelle (bauge), des galets ; au loin la toile peinte (ciel doré, mesas, dunes).
  // Composé pour le cadrage « refuge » : Nouk au centre, hauteur vue ≈ 3 (portrait 390 : Nouk ≈ 35 % de la largeur).
  // Matériau commun du kit (KIT-LOWPOLY.md), aucune ombre portée : contacts peints dans le sable et cuits aux sommets.
  // Échelle du monde : rayon d'une créature adulte ≈ 0,25.

  // peinture du sable (canevas 1024², une texture) : fond chaud, taches douces, flaque de soleil, creux et bourrelet du nid,
  // rides de vent, grains, ombres de contact (liste de taches { x, z, rx, rz, k }) et pied des roches (pres(x, z) < 1)
  function peindreSable(THREE, R, pres, NID, contacts, rnd) {
    const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { alpha: false });
    const X = (x) => (x - R[0]) / (R[2] - R[0]) * N, Z = (z) => (R[3] - z) / (R[3] - R[1]) * N, S = N / (R[2] - R[0]);   // flipY : la rangée 0 est z = R[3]
    c.fillStyle = '#ecd2a6'; c.fillRect(0, 0, N, N);
    const tache = (x, z, rx, rz, rgb, a, a1 = 0) => { c.save(); c.translate(X(x), Z(z)); c.scale(rx * S, rz * S); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.55, `rgba(${rgb},${a * .55})`); g.addColorStop(1, `rgba(${rgb},${a1})`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < 30; i++) tache(R[0] + rnd() * 9, R[1] + rnd() * 9, .4 + rnd() * 1.2, .3 + rnd() * .8, rnd() < .5 ? '248,226,186' : '214,174,128', rnd() < .5 ? .5 : .3);
    // l'ombre douce de l'alcôve sur le sable du fond, puis la flaque du rai de soleil
    tache(0, -.9, 1.5, .75, '176,120,84', .45);
    tache(NID.x - .12, NID.z + .35, 1.15, .8, '255,238,200', .9);
    tache(NID.x - .05, NID.z + .28, .55, .4, '255,248,226', .7);
    // pied des roches
    const im = c.getImageData(0, 0, N, N), d = im.data;
    for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) {
      const x = R[0] + (i + 1) / N * (R[2] - R[0]), z = R[3] - (j + 1) / N * (R[3] - R[1]); const p = pres(x, z); if (p > 1.3) continue;
      const k = 1 - .3 * (1 - Math.min(1, Math.max(0, (p - .88) / .4))) ** 1.7;
      for (const o of [0, 4, N * 4, N * 4 + 4]) { const q = (j * N + i) * 4 + o; d[q] *= k; d[q + 1] *= k * .96; d[q + 2] *= k * .9; }
    }
    c.putImageData(im, 0, 0);
    // rides de vent, plus marquées loin du nid
    c.lineCap = 'round';
    for (let i = 0; i < 700; i++) {
      const x = rnd() * N, y = rnd() * N, L = 14 + rnd() * 44, a = -.2 + (rnd() - .5) * .35, w = 1 + rnd() * 2; const dx = Math.cos(a) * L, dy = Math.sin(a) * L, bend = (rnd() - .5) * 14;
      c.strokeStyle = 'rgba(255,244,218,.24)'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + bend, x + dx, y + dy); c.stroke();
      c.strokeStyle = 'rgba(170,122,82,.14)'; c.lineWidth = w * .8; c.beginPath(); c.moveTo(x, y + w * 1.6); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + bend + w * 1.6, x + dx, y + dy + w * 1.6); c.stroke();
    }
    // le nid : creux plus sombre au centre, bourrelet clair autour, ombre de la tresse
    tache(NID.x, NID.z, NID.r * .95, NID.r * .85, '150,98,62', .45);
    c.save(); c.translate(X(NID.x), Z(NID.z)); c.scale(1, .88);
    for (const [rr, w, col] of [[NID.r + .02, .07, 'rgba(120,76,48,.45)'], [NID.r + .14, .11, 'rgba(255,240,210,.4)'], [NID.r + .26, .1, 'rgba(200,150,104,.12)']]) { c.strokeStyle = col; c.lineWidth = w * S; c.beginPath(); c.arc(0, 0, rr * S, 0, 6.283); c.stroke(); }
    c.restore();
    // ombres de contact des objets (galets, plantes, coupelle)
    for (const t of contacts) tache(t.x + .02, t.z + .015, t.rx, t.rz, '110,70,44', t.k);
    // grains et petits débris
    for (let i = 0; i < 6400; i++) { c.fillStyle = rnd() < .5 ? `rgba(150,108,72,${.12 + rnd() * .2})` : `rgba(255,248,230,${.2 + rnd() * .3})`; const s = .8 + rnd() * 2; c.fillRect(rnd() * N, rnd() * N, s, s); }
    for (let i = 0; i < 140; i++) { const x = rnd() * N, y = rnd() * N, s = 2 + rnd() * 5; c.fillStyle = 'rgba(120,80,50,.25)'; c.beginPath(); c.ellipse(x + s * .4, y + s * .4, s, s * .6, 0, 0, 6.283); c.fill(); c.fillStyle = rnd() < .5 ? 'rgba(170,140,110,.7)' : 'rgba(210,186,156,.7)'; c.beginPath(); c.ellipse(x, y, s, s * .7, rnd() * 3, 0, 6.283); c.fill(); c.fillStyle = 'rgba(255,250,235,.45)'; c.beginPath(); c.ellipse(x - s * .25, y - s * .25, s * .4, s * .3, 0, 0, 6.283); c.fill(); }
    // bords fondus dans la couleur de fond (la carte est étirée au-delà de son rectangle)
    for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [N, 0, N - 60, 0], [0, 0, 0, 60], [0, N, 0, N - 60]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(236,210,166,1)'); g.addColorStop(1, 'rgba(236,210,166,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;   // sans mipmaps ni anisotropie : moins cher, la carte est vue à peu près à sa taille
  }
  // peinture du grès (canevas 1024 × 512, projetée de face, plan xy) : strates horizontales d'épaisseurs inégales aux
  // bords ondulés, fines lignes sombres entre les bancs, litages obliques, coulures verticales, mouchetures claires
  function peindreGres(THREE, R, rnd) {
    const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false });
    const Y = (y) => H - (y - R[1]) / (R[3] - R[1]) * H;
    const teintes = ['#f2d2b2', '#f8e2c8', '#eab894', '#f6dcc0', '#e4ad8c', '#f4d8bc', '#edc3a2', '#fae8d2', '#dea080'];
    let y = R[1], k = 0; const bancs = [];
    while (y < R[3]) { const e = .07 + rnd() * rnd() * .38; bancs.push([y, y + e, y > .7 && rnd() < .85 ? (rnd() < .5 ? '#f8e6ce' : '#f2dcc0') : teintes[Math.floor(rnd() * teintes.length)]]); y += e; k++; }
    const bord = (x, y0, ph) => y0 + Math.sin(x * .009 + ph) * 5 + Math.sin(x * .031 + ph * 2) * 2.5 + Math.sin(x * .002 + ph * 3) * 7;
    for (const [y0, y1, col] of bancs.reverse()) {   // du haut vers le bas : chaque banc couvre ce qui est sous lui
      const ph = rnd() * 9; c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph)); c.lineTo(W, H); c.closePath(); c.fill();
      // ligne sombre douce au toit du banc, liseré clair dessous
      c.strokeStyle = `rgba(150,88,62,${.12 + rnd() * .26})`; c.lineWidth = 1.4 + rnd() * 1.6; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph)); c.stroke();
      c.strokeStyle = 'rgba(255,240,220,.25)'; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph) + 3); c.stroke();
      // litages obliques dans les bancs épais
      if (y1 - y0 > .22) for (let i = 0; i < 14; i++) { const x = rnd() * W, a = Y(y0) - 3, b = Y(y1) + 4; c.strokeStyle = 'rgba(160,104,74,.12)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, a); c.quadraticCurveTo(x + 30, (a + b) / 2, x + 70 + rnd() * 30, b); c.stroke(); }
    }
    // coulures et lavis
    for (let i = 0; i < 40; i++) { const x = rnd() * W, y0 = rnd() * H * .6, L = 40 + rnd() * 160; const g = c.createLinearGradient(0, y0, 0, y0 + L); g.addColorStop(0, 'rgba(140,84,60,.16)'); g.addColorStop(1, 'rgba(140,84,60,0)'); c.fillStyle = g; c.fillRect(x, y0, 3 + rnd() * 9, L); }
    for (let i = 0; i < 30; i++) { const x = rnd() * W, y0 = rnd() * H; const g = c.createRadialGradient(x, y0, 0, x, y0, 40 + rnd() * 90); const cl = rnd() < .5; g.addColorStop(0, cl ? 'rgba(255,236,210,.22)' : 'rgba(170,110,80,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < .5 ? `rgba(255,246,228,${.15 + rnd() * .25})` : `rgba(140,90,62,${.08 + rnd() * .14})`; const s = .8 + rnd() * 1.8; c.fillRect(rnd() * W, rnd() * H, s, s); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;   // sans mipmaps ni anisotropie : moins cher, la carte est vue à peu près à sa taille
  }
  function creerRefuge(THREE, KIT, graine) {
    KIT = KIT && KIT.materiauLP ? KIT : RF.kit; KIT.init(THREE); KIT.assurerU();
    const t0 = performance.now(); const LP = KIT.lp, C = LP.couleur;
    const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], kC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const r = KIT.alea(graine ?? 3); const racine = new THREE.Group(); racine.name = 'refuge';
    const ajouter = (m, nom) => { if (nom) m.name = nom; racine.add(m); return m; };
    // poser des copies d'une géométrie dans un lot (au lieu d'instances : un appel de moins par famille d'objets)
    const semer = (L, geo, mats, cols) => { const b = geo.index ? geo.toNonIndexed() : geo; mats.forEach((m, i) => { const h = b.clone().applyMatrix4(m); if (cols) { if (!h.attributes.color) LP.colorer(h, () => [1, 1, 1]); const c = h.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * cols[i][0], c.getY(k) * cols[i][1], c.getZ(k) * cols[i][2]); } L.ajouter(h); }); };
    const NID = { x: 0, z: -.2, r: .4 };
    const EL = .47;                                      // élévation de la caméra (27°)
    const ALC = { x: 0, z0: -.02, W: 1.0, H: 1.5, D: .9, lean: .22 };   // l'alcôve (ellipsoïde creusé)
    // ─ sol : creux du nid, bourrelet de sable autour, dunes douces sur les côtés et au loin
    const hauteur = (x, z) => {
      const d = Math.hypot(x - NID.x, (z - NID.z) / .88);
      const creux = d < NID.r ? -.03 * (1 - (d / NID.r) ** 2) : 0;
      const bourrelet = .04 * Math.exp(-(((d - NID.r - .12) / .11) ** 2));
      const dune = lisse(1.8, 4.5, Math.abs(x)) * (.12 + .1 * KIT.bruit2(x * .5, z * .5)) + lisse(2.8, 6, z) * .08 * (1 + KIT.bruit2(x * .7, 3));
      return creux + bourrelet + dune + .006 * KIT.bruit2(x * 3, z * 3);
    };
    // blocs extérieurs (masse de la falaise autour de l'alcôve, et deux blocs détachés)
    const BLOCS = [
      { x: 0, y: -.2, z: -2.4, sx: 2.9, sy: 2.4, sz: 1.1, lean: .15, niveau: 3, g: 31 },
      { x: -2.25, y: -.2, z: -.75, sx: .9, sy: 1.05, sz: .95, lean: .15, niveau: 3, g: 47, ry: .5 },
      { x: 2.3, y: -.2, z: -.6, sx: .95, sy: .9, sz: 1.0, lean: .1, niveau: 3, g: 59, ry: -.4 },
    ];
    const presBloc = (x, z) => { let d = 9; for (const q of BLOCS) d = Math.min(d, Math.hypot((x - q.x) / (q.sx + .2), (z - q.z) / (q.sz + .2))); return d; };
    // l'alcôve compte comme une roche pour le sable : sa paroi au sol suit une demi-ellipse ouverte vers +z
    const presAlc = (x, z) => { const dx = x / ALC.W, dz = (z - ALC.z0) / ALC.D; if (dz > -.1) return Math.abs(dx) > .95 ? .9 + Math.max(0, z - ALC.z0) * 2.2 : 9; return Math.max(.6, 2 - Math.hypot(dx, dz)); };
    const pres = (x, z) => Math.min(presBloc(x, z), presAlc(x, z));

    // couleurs
    const PAILLE = [C('#d6ad6c'), C('#e8c88e'), C('#c39256'), C('#b8874c')];
    const lot = KIT.lot('refuge-statique'), lotGres = KIT.lot('gres');
    const contacts = [];

    // ─ l'alcôve : une demi-coupole creusée (quart d'ellipsoïde), ouverte vers +z ; l'ouverture est une arche
    //   (demi-ellipse W × H) dont le haut avance en surplomb ; paroi plus sombre et plus chaude au fond
    const ouvZ = (y) => ALC.z0 + ALC.lean * clamp(y / ALC.H) ** 1.5;          // plan de l'ouverture (penché en surplomb)
    const O = (s) => { const n = 1 + .05 * KIT.bruit2(s * 3.1, 4); const x = ALC.W * Math.cos(s) * n, y = Math.max(0, ALC.H * Math.sin(s) * n) - .06; return [x, y, ouvZ(y)]; };
    const NS = 40, NT = 14; const corniches = [];
    {
      const P = (i, j) => { const s = Math.PI * i / NS, tau = (j / NT) * Math.PI / 2 * .97; const o = O(s); const n = 1 + .06 * KIT.bruit3(Math.cos(s) * 2, Math.sin(s) * 2, tau * 2);
        let x = o[0] * Math.cos(tau) * n, y = (o[1] + .06) * Math.cos(tau) * n - .06, z = o[2] - ALC.D * Math.sin(tau) * n;
        if (y > .15) y = .15 + Math.round((y - .15) / .2) * .2 * .3 + (y - .15) * .7;     // paliers de strates
        return [x, y, z]; };
      const pos = [];
      for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const A = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A, ...Cc, ...B, ...B, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      { const n = g.attributes.normal; let sz = 0; for (let i = 0; i < n.count; i++) sz += n.getZ(i); if (sz < 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), cc = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, cc); } g.computeVertexNormals(); } }
      LP.lisser(g, .85);
      LP.colorer(g, (x, y, z, nx, ny) => {
        const prof = clamp((ouvZ(y) - z) / ALC.D), haut = lisse(.45, 1.1, y);
        let k = 1.02 - .42 * prof - .3 * haut * (1 - prof * .3) - .12 * clamp(-ny);
        k *= 1 - .2 * (1 - lisse(0, .22, y));
        const bande = .94 + .06 * Math.sin(y * 21 + KIT.bruit2(x * 2, z * 2) * 2);
        return kC(C('#e2b48e'), k * bande);
      });
      LP.lueur(g, (x, y, z) => clamp((ouvZ(y) - z) / ALC.D) * .35);
      lot.ajouter(g);
    }
    // la lèvre de l'arche : un boudin lisse, plus clair (le soleil l'accroche)
    const bord = []; for (let i = 0; i <= NS; i++) { const o = O(Math.PI * i / NS); bord.push({ x: o[0], y: o[1], z: o[2] + .03 }); }
    {
      const g0 = KIT.tube(bord, (q) => .07 + .025 * KIT.bruit2(q * 6, 2), 7);
      const g = LP.facettes(g0); LP.lisser(g, 1);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { const k = 1.12 + .2 * clamp(nz * .7 + ny * .5) - .2 * clamp(-ny); return [k * 1.03, k * .97, k * .9]; });
      lotGres.ajouter(g);
    }
    // la façade : une couronne de roche autour de l'arche, qui s'évase vers l'extérieur et recule un peu
    {
      const NF = 8; const pos = [];
      const F = (i, t) => { const s = Math.PI * i / NS, p = bord[i]; let dx = Math.cos(s), dy = Math.sin(s) * 1.1; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
        const w = (.04 + 1.7 * t * t + .5 * t) * (1 + .22 * KIT.bruit2(i * .25, t * 3));
        return [p.x + dx * w, Math.max(-.08, p.y + dy * w + .06 * KIT.bruit2(i * .5 + 3, t * 4) * t), p.z - .03 - .5 * t * t + .1 * Math.sin(t * 3.1) + .04 * KIT.bruit2(i * .7, t * 5 + 9)]; };
      for (let i = 0; i < NS; i++) for (let j = 0; j < NF; j++) { const A = F(i, j / NF), B = F(i + 1, j / NF), Cc = F(i, (j + 1) / NF), D = F(i + 1, (j + 1) / NF); pos.push(...A, ...B, ...Cc, ...B, ...D, ...Cc); }
      const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gf.computeVertexNormals();
      { const n = gf.attributes.normal; let sz = 0; for (let i = 0; i < n.count; i++) sz += n.getZ(i); if (sz < 0) { const p = gf.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), cc = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, cc); } gf.computeVertexNormals(); } }
      LP.terrasses(gf, .24, .25, 0); LP.lisser(gf, .8);
      { const p = gf.attributes.position, n = gf.attributes.normal; for (let i = 0; i < p.count && corniches.length < 10; i += 37) if (n.getY(i) > .55 && p.getY(i) > 1.55 && p.getY(i) < 3 && Math.abs(p.getX(i)) < 1.4) corniches.push({ x: p.getX(i), y: p.getY(i) - .02, z: p.getZ(i) }); }
      LP.colorer(gf, (x, y, z, nx, ny, nz) => { const k = (1.08 + .12 * clamp(nz) + .1 * clamp(ny)) * (1 - .22 * (1 - lisse(0, .3, y))) * (1 - .3 * lisse(1.7, 3.2, y)) * (.94 + .1 * KIT.bruit3(x * 2.5, y * 2.5, z * 2.5)); return [k * 1.02, k * .98, k * .93]; });
      lotGres.ajouter(gf);
    }
    // blocs extérieurs : icosphères bosselées en superellipsoïdes, paliers, arêtes adoucies
    for (const q of BLOCS) {
      let g = LP.galet(q.g, 1, 1, 1, q.niveau, .15);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        { const L = Math.hypot(x, y, z) || 1, P = 2.7; const k = L / Math.pow(Math.abs(x) ** P + Math.abs(y) ** P + Math.abs(z) ** P, 1 / P); x *= k; y *= k; z *= k; }
        if (y > .62) y = .62 + (y - .62) * .55 + KIT.bruit2(x * 2.2, z * 2.2) * .04;
        const h = clamp((y + .35) / 1.35); z += q.lean * h * h; x *= 1 + .12 * Math.sin(y * 3.1 + q.g);
        p.setXYZ(i, x, y, z);
      }
      g.scale(q.sx, q.sy, q.sz); if (q.ry) g.rotateY(q.ry); g.translate(q.x, q.y, q.z);
      LP.terrasses(g, .26, .45, 0); g = LP.facettes(g); LP.lisser(g, .75);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { let c = ny > .72 ? [1.2, 1.17, 1.12] : [1.1 + .1 * clamp(nz), 1.06 + .08 * clamp(nz), 1.02 + .05 * clamp(nz)]; c = kC(c, 1 - .3 * clamp(-ny) - .2 * (1 - lisse(.05, .4, y))); return kC(c, .95 + .1 * KIT.bruit3(x * 2.6, y * 2.6, z * 2.6)); });
      lotGres.ajouter(g);
    }
    const RECT_G = [-4.4, -.3, 4.4, 3.7];
    const matGres = KIT.materiauLP({ carte: peindreGres(THREE, RECT_G, KIT.alea(57)), carteRect: RECT_G, carteAxe: 'xy' });

    // ─ le nid : trois tresses à demi enfouies, duvet bombé, flocons de duvet, brins épars
    for (let b = 0; b < 3; b++) {
      const segR = 48, segT = 6, R0 = NID.r, rr = .058; const pos = [];
      const P = (i, j) => { const a = i / segR * 6.2832, tw = a * 8 + b * 2.094, v = j / segT * 6.2832; const Rb = R0 * (1 + KIT.bruit2(Math.cos(a) * 2, Math.sin(a) * 2) * .05) + Math.cos(tw) * .03;
        const cx = NID.x + Math.cos(a) * Rb, cz = NID.z + Math.sin(a) * Rb * .88, cy = .035 + Math.sin(tw) * .024;
        return [cx + Math.cos(a) * Math.cos(v) * rr, cy + Math.sin(v) * rr * .85, cz + Math.sin(a) * Math.cos(v) * rr * .88]; };
      for (let i = 0; i < segR; i++) for (let j = 0; j < segT; j++) { const A = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A, ...Cc, ...B, ...B, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); LP.lisser(g, .9);
      LP.colorer(g, (x, y, z) => { const a = Math.atan2(z - NID.z, x - NID.x); return kC(mixC(PAILLE[b], PAILLE[(b + 1) % 4], .5 + .5 * Math.sin(a * 26 + b)), (.66 + .42 * clamp((y + .01) / .11)) * (.94 + .08 * Math.sin(a * 71 + b * 3))); });
      lot.ajouter(g);
    }
    { // duvet : disque bombé, crème, plus sombre au bord (dans le creux)
      const NA = 16, NR = 4, pos = []; const P = (a, t) => [NID.x + Math.cos(a) * t * NID.r * .9, .01 + .05 * (1 - t * t) + KIT.bruit2(Math.cos(a) * t * 3, Math.sin(a) * t * 3) * .012, NID.z + Math.sin(a) * t * NID.r * .8];
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a0 = i / NA * 6.2832, a1 = (i + 1) / NA * 6.2832, t0 = j / NR, t1 = (j + 1) / NR; const A = P(a0, t0), B = P(a1, t0), Cc = P(a0, t1), D = P(a1, t1); if (j === 0) pos.push(...A, ...D, ...Cc); else pos.push(...A, ...D, ...B, ...A, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); LP.lisser(g, .8);
      LP.colorer(g, (x, y, z) => { const t = Math.hypot(x - NID.x, (z - NID.z) / .9) / NID.r; return kC(mixC(C('#f6ead4'), C('#d4bc96'), t * t), .95 + .07 * KIT.bruit2(x * 11, z * 11)); });
      lot.ajouter(g);
    }
    { // flocons de duvet accrochés au bord intérieur et quelques-uns envolés sur le sable
      const g = LP.galet(3, 1, .7, 1, 1, .3); LP.lisser(g, 1); LP.colorer(g, (x, y) => kC(C('#fbf2e2'), .85 + .2 * clamp(y + .5)));
      const mats = [];
      for (let q = 0; q < 16; q++) { const a = r() * 6.28, d = q < 11 ? NID.r * r.entre(.62, .9) : NID.r * r.entre(1.3, 2.6); const x = NID.x + Math.cos(a) * d, z = NID.z + Math.sin(a) * d * .88; const s = r.entre(.018, .034); mats.push(KIT.matrice(x, (q < 11 ? .04 : hauteur(x, z)) + s * .4, z, r() * 6, s)); }
      semer(lot, g, mats);
    }
    { // brins de paille épars, couchés sur le sable autour du nid
      const g = LP.lame(1, .045, .05); g.rotateX(-Math.PI / 2 + .08); const cols = [], mats = [];
      for (let q = 0; q < 46; q++) { const a = r() * 6.28, d = NID.r + r.entre(.05, .55) * (1 + r() * r() * 2); const x = NID.x + Math.cos(a) * d, z = NID.z + Math.sin(a) * d * .88; const L = r.entre(.08, .2);
        mats.push(KIT.matrice(x, hauteur(x, z) + .004, z, r() * 6.28, L, L)); cols.push(kC(PAILLE[q % 4], .9 + r() * .2)); }
      { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } semer(lot, g, mats, cols);
    }

    // ─ le rai de soleil : deux plans croisés additifs, d'une fente de la voûte (en haut à gauche) jusqu'au nid
    const rai = (() => {
      const H = 1.7, Wb = .42, Wt = .16; const geos = [];
      for (let k = 0; k < 1; k++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-Wb / 2, 0, 0, Wb / 2, 0, 0, -Wt / 2, H, 0, Wb / 2, 0, 0, Wt / 2, H, 0, -Wt / 2, H, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1], 2)); g.rotateY(k * Math.PI / 2); geos.push(g); }
      const g = KIT.fusionner(geos);
      const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit };
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uT, uNuit; varying vec2 vU;
void main(){ float bord = smoothstep(0., .35, vU.x) * smoothstep(1., .65, vU.x); float h = smoothstep(0., .25, vU.y) * smoothstep(1., .7, vU.y);
  float grain = .85 + .15 * sin(vU.y * 23. - uT * .7 + sin(vU.x * 9. + uT * .4) * 2.);
  gl_FragColor = vec4(vec3(1., .86, .58) * bord * h * grain * .16 * (1. - uNuit), 1.); }` });
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 6; mesh.frustumCulled = false; mesh.name = 'rai';
      mesh.position.set(NID.x - .08, -.02, NID.z + .05); mesh.rotation.set(0, 0, .36); mesh.rotateX(-.12);
      return mesh;
    })();
    ajouter(rai);

    // ─ galets et cailloux
    const GALETS = [[-.78, .55, .1, 11], [.82, -.12, .075, 23], [-.42, 1.05, .06, 37], [.78, 2.3, .2, 41], [-1.25, 1.9, .2, 43], [-.62, -.55, .07, 17], [.3, .95, .05, 19]];
    for (const [x, z, s, gg] of GALETS) {
      const g = LP.galet(gg, s * 1.25, s * .7, s, 1, .12); LP.lisser(g, .6); g.rotateY(gg); g.translate(x, hauteur(x, z) + s * .15, z);
      LP.colorer(g, (px, py, pz, nx, ny) => kC(mixC(C('#a89a86'), C('#ddd0b8'), clamp(ny * .5 + .5)), 1 - .25 * (1 - lisse(0, s * .5, py - hauteur(x, z))))); lot.ajouter(g);
      contacts.push({ x, z, rx: s * 1.7, rz: s * 1.1, k: .5 });
    }
    { const g = LP.galet(5, 1, .6, .85, 0, .2); LP.colorer(g, () => [1, 1, 1], true); const mats = [], cols = [];
      for (let q = 0; q < 90; q++) { const a = r() * 6.28, d = r.entre(.55, 3.8); const x = Math.cos(a) * d * 1.3, z = .3 + Math.sin(a) * d; if (pres(x, z) < .95 || Math.hypot(x - NID.x, z - NID.z) < NID.r + .2) continue; const s = r.entre(.012, .04); mats.push(KIT.matrice(x, hauteur(x, z), z, r() * 6.28, s, s * .7)); cols.push(r() < .5 ? C('#c8a982') : C('#a99a86')); if (s > .028) contacts.push({ x, z, rx: s * 1.6, rz: s, k: .35 }); }
      semer(lot, g, mats, cols); }

    // ─ végétation : touffes d'herbes sèches (premier plan, débordant du cadre), plantes grasses, fleurs, palme qui pend
    const ph = [], phG = [];
    const touffe = (x, z, s) => { ph.push({ x, y: hauteur(x, z) - .01, z, s, r: r() * 6.28 }); contacts.push({ x, z, rx: .16 * s, rz: .1 * s, k: .4 }); };
    // premier plan (portrait : coins bas ; paysage : bords)
    for (const [x, z, s] of [[-.62, 1.85, 1.6], [-.85, 2.1, 1.9], [-.45, 2.3, 1.3], [.66, 2.0, 1.7], [.9, 1.75, 1.3], [.5, 2.35, 1.5], [-1.4, 1.1, 1.3], [1.45, 1.0, 1.2], [-1.05, .2, 1.0], [1.1, .25, .9]]) touffe(x, z, s);
    // au pied des parois de l'alcôve
    for (let q = 0; q < 240 && ph.length < 30; q++) { const a = -.1 + r() * (Math.PI + .2); const x = Math.cos(a) * ALC.W * .9, z = ALC.z0 - Math.sin(a) * ALC.D * .85; if (Math.hypot(x - NID.x, z - NID.z) < NID.r + .25) continue; touffe(x, z, r.entre(.6, 1)); }
    // plus loin, épars
    for (let q = 0; q < 14; q++) { const x = r.entre(-4, 4), z = r.entre(1.2, 4.2); if (Math.abs(x) < 1.6 && z < 2.6) continue; touffe(x, z, r.entre(.7, 1.2)); }
    const phHaut = [];
    for (const c of corniches) phHaut.push({ x: c.x, y: c.y, z: c.z, s: r.entre(.6, 1), r: r() * 6.28 });
    for (const x of [-.85, -.5, -.15, .3, .62, .9]) { const s0 = Math.acos(clamp(x / (ALC.W + .12), -1, 1)); const o = O(s0); const w = .12; phHaut.push({ x: x + Math.cos(s0) * w, y: o[1] + Math.sin(s0) * w + .02, z: o[2] - .02, s: r.entre(.7, 1.1), r: r() * 6.28 }); }
    { const gT = KIT.creerTouffes({ geometrie: true, couleurs: ['#94723e', '#efd69c'], brins: 9, hauteur: .26, largeur: .32, graine: 21 }); semer(lot, gT, phHaut.map((p) => KIT.matrice(p.x, p.y, p.z, p.r, p.s))); }
    // herbes plus vertes, plus rares, dans l'ombre de l'alcôve
    for (const [x, z] of [[-.85, -.35], [.92, -.3], [-.7, .05], [.62, -.62]]) ph.push({ x, y: hauteur(x, z) - .01, z, s: r.entre(.8, 1.1), r: r() * 6.28, teinte: [.72, .92, .55] });
    ajouter(KIT.creerTouffes({ positions: ph, couleurs: ['#94723e', '#efd69c'], brins: 9, hauteur: .26, largeur: .32, souplesse: 3, graine: 21, nom: 'herbes', fusion: true }));
    void phG;
    // plantes grasses : rosettes de feuilles charnues (cônes aplatis), une fleur jaune ou rose au centre
    {
      const feuille = LP.prisme(.06, .0, .3, 5); feuille.rotateX(-1.05); feuille.scale(1, .7, 1);
      const lotR = lot;
      const ROS = [[-1.0, .95, 1.1], [1.02, .7, 1], [-.95, -.62, .8], [.38, 1.55, .9], [-1.7, .55, 1.2], [1.8, 1.55, 1.3], [-.3, 2.1, 1.2], [-.55, 1.25, .7]];
      for (const [x, z, s] of ROS) {
        const y0 = hauteur(x, z); const nF = 9;
        for (let f = 0; f < nF; f++) { const a = f / nF * 6.283 + r() * .3, sc = s * (f < 3 ? .7 : 1) * r.entre(.85, 1.1); const m = KIT.matrice(x, y0, z, a, sc); const g = feuille.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(f < 3 ? .5 : 0)).applyMatrix4(m);
          LP.colorer(g, (px, py) => { const t = clamp((py - y0) / (.12 * s)); return kC(mixC(C('#5e7a4c'), C('#a8b878'), t), 1); }); lotR.ajouter(g); }
        const fl = LP.galet(Math.round(x * 31), .03 * s, .02 * s, .03 * s, 1, .3); fl.translate(x, y0 + .07 * s, z); LP.colorer(fl, () => (x > 0 ? C('#f2b8a8') : C('#f4d46a'))); lotR.ajouter(fl);
        contacts.push({ x, z, rx: .2 * s, rz: .13 * s, k: .45 });
      }
    }
    // petites fleurs de sable sur tige (instances)
    { const g = LP.galet(8, 1, .5, 1, 0, .1); LP.colorer(g, () => [1, 1, 1], true); const mats = [], cols = []; const pal = [C('#fff2d0'), C('#f6c6b4'), C('#f8dc80')];
      for (let q = 0; q < 26; q++) { const base = ph[q % 12]; const x = base.x + r.entre(-.12, .12), z = base.z + r.entre(-.1, .1); const s = r.entre(.014, .022); mats.push(KIT.matrice(x, hauteur(x, z) + .1 + r() * .08, z, r() * 6, s)); cols.push(pal[q % 3]); }
      semer(lot, g, mats, cols); }
    // la palme sèche qui pend de la voûte (en haut à gauche) et une seconde plus courte à droite
    {
      const lotP = KIT.lot('palmes');
      const palme = (x0, y0, z0, dirx, L, n, teinte) => {
        let px = x0, py = y0, pz = z0, e = .2; const pts = [];
        for (let i = 0; i <= n; i++) { pts.push([px, py, pz]); px += dirx * L / n * Math.cos(e) * .9; py -= L / n * Math.sin(e) * .8; pz += L / n * .3; e = Math.min(1.25, e + .13); }
        for (let i = 1; i < n; i++) { const [x, y, z] = pts[i], [x2, y2, z2] = pts[i + 1]; const t = i / n;
          for (const sg of [-1, 1]) { const Lf = .16 * Math.sin(Math.PI * Math.min(1, t * 1.2 + .1)) + .03; const g = LP.lame(Lf, .028, .1);
            g.rotateZ(sg * (1.1 + t * .3)); g.rotateY(Math.atan2(z2 - z, x2 - x)); g.translate(x, y, z);
            LP.colorer(g, () => kC(teinte, .85 + .25 * t)); lotP.ajouter(g); } }
        const tube = KIT.tube(pts.map(([x, y, z]) => ({ x, y, z })), (q) => .012 * (1 - q * .7), 4); const tg = LP.facettes(tube); LP.colorer(tg, () => kC(teinte, .7)); lotP.ajouter(tg);
      };
      { const top = (x) => { const s = Math.acos(clamp(x / ALC.W, -1, 1)); const o = O(s); return [x, o[1] + .04, o[2] + .06]; };
        let q = top(-.62); palme(q[0], q[1], q[2], 1, .6, 10, C('#c9a565'));
        q = top(.55); palme(q[0], q[1], q[2], -1, .45, 8, C('#b39050'));
        q = top(-.35); palme(q[0], q[1], q[2], .5, .42, 9, C('#8d9a5a')); }
      ajouter(lotP.maillage(KIT.materiauLP({ souple: .6, double: true })), 'palmes');
    }

    // ─ fruits : le fruit de jeu (une figue) près du nid ; la coupelle (bauge) à droite
    const fruits = KIT.creerFruits({ max: 24, detail: 2 }); ajouter(fruits.mesh, 'fruits');
    const JOUET0 = { x: .5, z: .3 };
    const jouet = { type: 'figue', i: -1, pos: { x: JOUET0.x, y: 0, z: JOUET0.z }, rayon: KIT.FRUITS.figue.taille * 1.3,
      poser(x, z, ry, rx, rz) { if (jouet.i < 0) return; const y = hauteur(x, z); jouet.pos.x = x; jouet.pos.y = y; jouet.pos.z = z; fruits.placer(jouet.i, x, y, z, ry, rx, rz); } };
    function remettreJouet() { if (jouet.i >= 0 && fruits.etat(jouet.i) && fruits.etat(jouet.i).actif) return jouet.i; jouet.i = fruits.ajouter('figue', JOUET0.x, hauteur(JOUET0.x, JOUET0.z), JOUET0.z, 1.3); jouet.poser(JOUET0.x, JOUET0.z, .6, .25, 0); return jouet.i; }
    remettreJouet();
    contacts.push({ x: JOUET0.x, z: JOUET0.z, rx: .1, rz: .06, k: .4 });
    const BG = { x: 1.3, z: .55 };
    const bauge = KIT.creerBauge({ centre: { x: BG.x, y: .005, z: BG.z }, rayon: .24, profondeur: .08, capacite: 8, types: ['datte', 'figue'], hauteur, places: 10, visuel: 2, echelleFruits: 1.1, pasPlaces: .5, tailleGouttes: .03, cuvette: { couleur: '#c0906a' } });
    ajouter(bauge.groupe, 'coupelle'); bauge.groupe.userData.bauge = true; bauge.remplir(.5);
    contacts.push({ x: BG.x, z: BG.z, rx: .42, rz: .26, k: .45 });

    // ─ le sable peint (avec toutes les ombres de contact) et le sol
    const RECT = [-4.5, -3.2, 4.5, 5.8];
    const matSol = KIT.materiauLP({ carte: peindreSable(THREE, RECT, pres, NID, contacts, KIT.alea(91)), carteRect: RECT });
    const sol = KIT.creerSol({ x0: -14, x1: 14, z0: -3.4, z1: 15, nx: 40, nz: 30, hauteur, materiau: matSol,
      couleur: (x, z) => { const ao = .88 + .12 * lisse(.9, 1.25, pres(x, z)); return [ao, ao, ao]; } });
    ajouter(sol, 'sol');
    ajouter(lot.maillage(KIT.materiauLP()), 'nid');
    ajouter(lotGres.maillage(matGres), 'gres');

    // ─ grains de poussière dans le rai de lumière (un appel, additif)
    const poussiere = (() => {
      const n = 60, pos = new Float32Array(n * 3); const rr = KIT.alea(721);
      for (let i = 0; i < n; i++) { const t = rr(); pos[i * 3] = NID.x - .1 - t * .65 + rr.entre(-.2, .2); pos[i * 3 + 1] = .1 + t * 1.6; pos[i * 3 + 2] = NID.z + rr.entre(-.3, .4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit, uPx: { value: 60 } };
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: `uniform float uT, uNuit, uPx; varying float vA;
void main(){ vec3 p = position; float ph = p.x * 5. + p.y * 4.; p.x += .06 * sin(uT * .31 + ph); p.z += .05 * cos(uT * .23 + ph); p.y += .05 * cos(uT * .4 + ph);
  vA = pow(.5 + .5 * sin(uT * (.7 + .3 * cos(ph)) + ph), 3.) * (1. - uNuit * .7);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(uPx * .012, 1., 7.); }`,
        fragmentShader: `varying float vA; void main(){ vec2 v = gl_PointCoord - .5; float r = dot(v, v); gl_FragColor = vec4(1., .9, .62, vA * (exp(-r * 60.) + .35 * exp(-r * 12.)) * .9); }` });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'poussiere';
      const vt = new THREE.Vector2();
      pts.onBeforeRender = (rd, s, cam) => { rd.getDrawingBufferSize(vt); const h = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * Math.tan(cam.fov * Math.PI / 360) * 4; U.uPx.value = vt.y / Math.max(.1, h); };
      return pts;
    })();
    ajouter(poussiere);

    // ─ la toile de fond : ciel doré, soleil voilé, mesas lointaines, dunes (vue quand on recule, et sur les côtés en paysage)
    const toile = KIT.creerToile({ px: [1024, 512], largeur: 40, hauteur: 11, decalage: [0, 4.3], parallaxe: [.3, .3], graine: 17,
      reference: { cible: { x: 0, y: .25, z: -.2 }, elevation: EL }, nuit: { teinte: [.14, .17, .3], etoiles: true },
      peindre(c, W, H, rnd) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9b98a'); g.addColorStop(.35, '#f6d2a2'); g.addColorStop(.62, '#ffe7bf'); g.addColorStop(.75, '#f3cf9e'); g.addColorStop(1, '#e2b588');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        const sol = c.createRadialGradient(W * .28, H * .42, 0, W * .28, H * .42, W * .32); sol.addColorStop(0, 'rgba(255,246,214,.95)'); sol.addColorStop(.12, 'rgba(255,236,190,.6)'); sol.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = sol; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,${235 + rnd() * 20 | 0},${200 + rnd() * 40 | 0},${.05 + rnd() * .08})`; c.beginPath(); c.ellipse(rnd() * W, H * (.1 + rnd() * .45), 20 + rnd() * 120, 2 + rnd() * 7, 0, 0, 6.283); c.fill(); }
        const horizon = H * .72;
        const crete = (base, amp, f, ph, col, plat) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) { let y = base - amp * (.55 + .45 * Math.sin(x * f + ph) * Math.cos(x * f * .43 + ph * 2)); if (plat) { const m = Math.sin(x * f * .7 + ph); if (m > .35) y = base - amp * 1.25 - plat * (m - .35); } c.lineTo(x, y + rnd() * 1.2); } c.lineTo(W, H); c.fill(); };
        crete(horizon - 6, 46, .009, 1.3, 'rgba(203,150,132,.75)', 34);
        crete(horizon + 2, 26, .014, 4.1, 'rgba(214,160,124,.85)', 0);
        c.fillStyle = 'rgba(255,232,196,.35)'; c.fillRect(0, horizon - 30, W, 34);
        crete(horizon + 26, 22, .006, 2.2, '#e3b585', 0); crete(horizon + 54, 18, .0045, .7, '#e8c294', 0); crete(horizon + 92, 14, .0035, 5.2, '#ebc99c', 0);
        for (let i = 0; i < 260; i++) { const x = rnd() * W, y = horizon + 20 + rnd() * (H - horizon); c.strokeStyle = `rgba(${rnd() < .5 ? '255,236,200' : '190,140,100'},${.06 + rnd() * .08})`; c.lineWidth = 1 + rnd() * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 3, x + 40 + rnd() * 40, y + rnd() * 2); c.stroke(); }
      } });
    ajouter(toile.mesh);

    // ─ lumière : jour doré (0,40) → nuit (0,95) ; clés v1 pour le pelage + clés lp* pour le matériau commun
    const tableAmb = KIT.ambiances([
      { h: 0.0, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
      { h: 0.22, soleilCouleur: '#ffc89a', soleilIntensite: 1.6, cielHaut: '#c8a890', cielZenith: '#7a8aa8', cielHorizon: '#f0c4a0', cielBas: '#8a6a50', hemiIntensite: .6, brumeCouleur: '#e8c0a0', brumeDensite: 0, expo: 1, nuit: .35,
        lpSoleil: '#a47e60', lpCiel: '#8a7a70', lpSol: '#4a3a2a', lpContre: '#304060', lpBrume: '#d8b090' },
      { h: 0.3, soleilCouleur: '#ffe2b8', soleilIntensite: 2.3, cielHaut: '#f2dcbc', cielZenith: '#9ab4d4', cielHorizon: '#ffe6c0', cielBas: '#a08060', hemiIntensite: .75, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#c8a888', lpCiel: '#b2a492', lpSol: '#6a5a40', lpContre: '#26324a', lpBrume: '#ebc99c' },
      { h: 0.4, soleilCouleur: '#ffdcaa', soleilIntensite: 2.35, cielHaut: '#f4d8b0', cielZenith: '#a0b4cc', cielHorizon: '#ffe2b6', cielBas: '#a88462', hemiIntensite: .78, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#d8b898', lpCiel: '#c0b4a4', lpSol: '#706048', lpContre: '#283452', lpBrume: '#ebc99c' },
      { h: 0.66, soleilCouleur: '#ffd29a', soleilIntensite: 2.2, cielHaut: '#f0cca0', cielZenith: '#98aac4', cielHorizon: '#ffd8a8', cielBas: '#a07c5a', hemiIntensite: .72, brumeCouleur: '#e8c090', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#cc9c70', lpCiel: '#b09c84', lpSol: '#6a5438', lpContre: '#24304a', lpBrume: '#e8c090' },
      { h: 0.8, soleilCouleur: '#ff9e6a', soleilIntensite: 1.7, cielHaut: '#b07e74', cielZenith: '#4a4a6a', cielHorizon: '#e89a70', cielBas: '#6a4a3a', hemiIntensite: .5, brumeCouleur: '#c08070', brumeDensite: 0, expo: 1, nuit: .3,
        lpSoleil: '#a86848', lpCiel: '#7a6670', lpSol: '#3e2c22', lpContre: '#2a3456', lpBrume: '#b07a6a' },
      { h: 0.88, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
    ]);
    const dirJour = new THREE.Vector3(-5.4, 8.5, 4.2).normalize(), dirLune = new THREE.Vector3(-.3, .9, .35).normalize();
    const GAIN = { lpSoleil: 1.25, lpCiel: 1.12, lpSol: 1.0, lpContre: .9, lpBrume: 1 };
    function ambiance(h) { const a = tableAmb(h); a.soleilDir = dirJour.clone().lerp(dirLune, a.nuit).normalize(); for (const k in GAIN) if (a[k]) a[k].multiplyScalar(GAIN[k]); return a; }
    const LANTERNE = { x: .1, y: .85, z: .1 };
    function eclairer(h) {
      const a = ambiance(h); KIT.reglerLumiere(a); const u = KIT.u, n = a.nuit;
      u.lueurs.value[0].set(LANTERNE.x, LANTERNE.y, LANTERNE.z, 1.6); u.lueursC.value[0].setRGB(1.05 * n, .62 * n, .3 * n);
      u.lueurs.value[1].set(NID.x - .3, .5, NID.z + .1, .9); u.lueursC.value[1].setRGB(.35 * (1 - n), .24 * (1 - n), .1 * (1 - n));   // le rai de soleil éclaire un peu le creux
      for (let k = 2; k < 4; k++) u.lueursC.value[k].setRGB(0, 0, 0);
      u.flaque.value.set(NID.x, NID.z + .15, .7, .5 * n);
      u.brume.value.copy(a.lpBrume); u.brumeZ.value.set(-2.8, -3.6, .55);
      return a;
    }
    eclairer(.4);

    // ─ places sur le nid, petit graphe
    const places = []; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283; places.push({ x: NID.x + Math.cos(a) * .2, y: .03, z: NID.z + Math.sin(a) * .17 }); } places.push({ x: NID.x, y: .04, z: NID.z });
    const nav = KIT.creerGraphe(); const c0 = nav.point({ x: 0, y: hauteur(0, .55), z: .55 }, 'porte');
    const anneau = []; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283 + .3; const x = Math.cos(a) * 1.0, z = .3 + Math.sin(a) * .65; anneau.push(nav.point({ x, y: hauteur(x, z), z }, 'sol')); }
    anneau.forEach((id, q) => { nav.relier(id, anneau[(q + 1) % 6], 'walk'); if (q % 2 === 0) nav.relier(id, c0, 'walk'); });
    const pB = nav.point({ x: BG.x - .05, y: hauteur(BG.x, BG.z + .36), z: BG.z + .36 }, 'bauge'); nav.relier(pB, anneau[0], 'walk'); nav.relier(pB, c0, 'walk');

    const ms = performance.now() - t0;
    let temps = 0;
    const decor = {
      version: 2, style: 'lowpoly',
      racine, village: 'refuge', nom: 'Le refuge', hauteur,
      bornes: { x0: -1.4, x1: 1.6, z0: -.75, z1: 1.4, y1: 2 },
      obstacles: [{ x: BG.x, z: BG.z, r: .32 }, ...GALETS.map(([x, z, s]) => ({ x, z, r: s * 1.3 })), ...BLOCS.map((q) => ({ x: q.x, z: q.z + q.sz * .3, r: Math.min(q.sx, q.sz) * .9 }))],
      nav, cellules: [{ id: 'nid', nom: 'Le nid', etage: 0, famille: null, entree: c0, centre: { x: NID.x, y: .15, z: NID.z }, rayon: NID.r, sol: .02, places, capacite: places.length, bornes: { x0: -.45, x1: .45, y0: 0, y1: .6, z0: -.6, z1: .2 } }],
      bauge, agres: [], sources: [], fruits, jouet, remettreJouet, coupe() {}, plan: null,
      secouer() { return 0; }, creuser() {},
      cameras: {
        // hauteur vue visée : 3,0 en portrait (Nouk ≈ 35 % de la largeur à 390), 1,9 en paysage
        refuge: { cible: { x: NID.x, y: .2, z: NID.z }, hauteur: 3.0, hauteurPaysage: 1.9, angle: EL, elevation: EL },
        gros: { cible: { x: NID.x, y: .2, z: NID.z }, hauteur: 2.4, hauteurPaysage: 1.5, angle: EL, elevation: EL },
        village: { cible: { x: 0, y: .4, z: -.3 }, hauteur: 4.2, angle: EL, elevation: EL, position: { x: 0, y: 2.6, z: 6.8 }, fov: 36 },
        bauge: { cible: { x: BG.x, y: .05, z: BG.z }, hauteur: 1.4, angle: EL, elevation: EL, position: { x: 2.4, y: 1.6, z: 3.2 }, fov: 34 },
      },
      heureDoree: .40, heureNuit: .95,
      ambiance, toile, accent: '#c8814a',
      lumiere: { fond: '#e9c49a', lueurs: [{ x: LANTERNE.x, y: LANTERNE.y, z: LANTERNE.z, portee: 1.6, couleur: [1, .62, .3] }] },
      ciel: { mesh: toile.mesh, regler() {} },
      mesures: { ms: Math.round(ms) },
      animer(dt, t, h) {
        dt = Math.min(dt || 0, .1); temps = t ?? temps + dt; KIT.u.temps.value = temps;
        KIT.u.vent.value.set(.06 + .05 * Math.sin(temps * .3) + .03 * Math.sin(temps * 1.1), .02);
        if (h !== undefined && h !== null) eclairer(h);
        rai.visible = KIT.u.nuit.value < .98;
        bauge.animer(dt);
      },
      detruire() { racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.lowpoly && o.material.dispose) o.material.dispose(); }); toile.detruire(); racine.removeFromParent(); },
    };
    Object.assign(decor.mesures, KIT.mesurer(racine));
    return decor;
  }
  RF.decors.refuge = { creer: creerRefuge, nom: 'Le refuge' };
})();
