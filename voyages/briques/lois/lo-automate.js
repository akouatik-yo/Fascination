/* L'Aquarium des lois minuscules · automates discrets : les règles, les neuf univers et la référence en JavaScript.
   Aucun dessin ni DOM ici. Le moteur rapide (GPU, `lo-automate-gl.js`) est comparé à cette référence, cellule par cellule
   (`verif-automates.mjs`).

   Conventions : cellules (x, y), y vers le bas, tableaux ligne par ligne v[y*l + x] ; mise à jour synchrone ;
   voisinage de Moore (les 8 cases autour, sans la case elle-même).
   B/S : naissance d'une cellule vide entourée d'un nombre B de vivantes, survie d'une vivante avec un nombre S.
   Generations (B/S/C, C états) : une vivante qui ne survit pas passe par les états 2 … C-1 puis s'efface ; seules les
   cellules à l'état 1 comptent comme voisines, et une cellule en extinction ne peut pas renaître.
   Wireworld (Brian Silverman, 1987) : 0 vide, 1 tête d'électron, 2 queue, 3 cuivre (mêmes numéros que Golly). */
(function (LO) {
  'use strict';
  const A = (LO.automate = LO.automate || {});

  /* ── règles ── */
  const masque = (chiffres) => { let m = 0; for (const c of chiffres) m |= 1 << +c; return m; };
  const chiffres = (m) => { let s = ''; for (let i = 0; i <= 8; i++) if ((m >> i) & 1) s += i; return s; };
  A.masque = masque;

  /* 'B3/S23', 'B2/S345/C4', '23/3' (survie/naissance), '345/2/4' (survie/naissance/états), 'WireWorld' */
  A.lireRegle = function (texte) {
    const t = String(texte).replace(/\s+/g, '');
    if (/^wireworld$/i.test(t)) return { type: 'wireworld', naissance: 0, survie: 0, etats: 4, texte: 'WireWorld' };
    let m, b, s, c = 2;
    if ((m = /^B([0-8]*)\/S([0-8]*)(?:\/C?(\d{1,2}))?$/i.exec(t))) { b = m[1]; s = m[2]; if (m[3]) c = +m[3]; }
    else if ((m = /^S([0-8]*)\/B([0-8]*)(?:\/C?(\d{1,2}))?$/i.exec(t))) { s = m[1]; b = m[2]; if (m[3]) c = +m[3]; }
    else if ((m = /^([0-8]*)\/([0-8]*)(?:\/(\d{1,2}))?$/.exec(t))) { s = m[1]; b = m[2]; if (m[3]) c = +m[3]; }
    else throw new Error('règle illisible : « ' + texte + ' » (attendu : B3/S23, ou B2/S345/C4)');
    if (c < 2 || c > 9) throw new Error('règle : de 2 à 9 états (reçu ' + c + ')');
    const r = { type: 'bs', naissance: masque(b), survie: masque(s), etats: c };
    r.texte = 'B' + chiffres(r.naissance) + '/S' + chiffres(r.survie) + (c > 2 ? '/C' + c : '');
    return r;
  };
  A.ecrireRegle = (r) => (r.type === 'wireworld' ? 'WireWorld' : 'B' + chiffres(r.naissance) + '/S' + chiffres(r.survie) + (r.etats > 2 ? '/C' + r.etats : ''));
  A.listeChiffres = (m) => { const v = []; for (let i = 0; i <= 8; i++) if ((m >> i) & 1) v.push(i); return v; };

  /* ── le jeu de Conway et ses huit cousins (notations vérifiées sur les collections de motifs et LifeWiki) ── */
  A.univers = [
    { id: 'conway', nom: 'Conway', regle: 'B3/S23', phrase: 'Naître avec 3 voisines, survivre avec 2 ou 3.',
      histoire: 'John Conway, 1970. Assez simple pour tenir en une phrase, assez riche pour construire un ordinateur.' },
    { id: 'highlife', nom: 'HighLife', regle: 'B36/S23', phrase: 'Comme Conway, mais on naît aussi avec 6.',
      histoire: 'Nathan Thompson, 1994. Une petite figure s’y recopie elle-même.' },
    { id: 'daynight', nom: 'Jour et nuit', regle: 'B3678/S34678', phrase: 'Le vide et la vie obéissent à la même loi.',
      histoire: 'Si tu échanges vivantes et mortes, l’histoire se déroule à l’identique, en négatif.' },
    { id: 'seeds', nom: 'Graines', regle: 'B2/S', phrase: 'Personne ne survit : tout n’est que naissances.',
      histoire: 'Chaque cellule vit une seule génération, et pourtant tout se propage.' },
    { id: 'labyrinthe', nom: 'Labyrinthe', regle: 'B3/S12345', phrase: 'Presque tout survit : des couloirs se creusent.',
      histoire: 'Une poignée de cellules pousse en un dédale qui se fige.' },
    { id: 'corail', nom: 'Corail', regle: 'B3/S45678', phrase: 'Seules les mieux entourées survivent.',
      histoire: 'Des massifs poussent lentement, comme un récif.' },
    { id: 'diamoeba', nom: 'Diamoeba', regle: 'B35678/S5678', phrase: 'Des amibes en losange gonflent et se rétractent.',
      histoire: 'Dean Hickerson l’a étudiée : ses bords hésitent longtemps entre grandir et fondre.' },
    { id: 'brain', nom: 'Cerveau de Brian', regle: 'B2/S/C3', phrase: 'Allumée, puis fatiguée, puis éteinte.',
      histoire: 'Brian Silverman. Un état de repos forcé donne une direction à chaque éclair : tout file.' },
    { id: 'starwars', nom: 'Guerre des étoiles', regle: 'B2/S345/C4', phrase: 'Deux temps de fatigue : des flottes sur des rails.',
      histoire: 'Mirek Wójtowicz. Des vaisseaux sillonnent des structures en lignes.' },
  ];
  A.universDe = (regle) => { const t = A.lireRegle(regle).texte; return A.univers.find((u) => u.regle === t) || null; };

  /* ── référence dense : la définition, écrite le plus naïvement possible ── */
  A.reference = function (o) {
    const l = o.l, h = o.h;
    let regle = A.lireRegle(o.regle || 'B3/S23');
    let bord = o.bord || 'tore';
    let cur = new Uint8Array(l * h), nxt = new Uint8Array(l * h);
    const R = {
      l, h, generation: 0,
      regler(cle, v) { if (cle === 'regle') regle = A.lireRegle(v); else if (cle === 'bord') bord = v; },
      lire() { return cur.slice(); },
      ecrire(x, y, ll, hh, v) { for (let j = 0; j < hh; j++) for (let i = 0; i < ll; i++) cur[(y + j) * l + x + i] = v[j * ll + i]; },
      un(x, y) { return cur[y * l + x]; },
      pas(n = 1) {
        const tore = bord === 'tore';
        while (n-- > 0) {
          for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
            let k = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              let X = x + dx, Y = y + dy;
              if (tore) { X = (X + l) % l; Y = (Y + h) % h; } else if (X < 0 || Y < 0 || X >= l || Y >= h) continue;
              if (cur[Y * l + X] === 1) k++;
            }
            nxt[y * l + x] = A.suivant(regle, cur[y * l + x], k);
          }
          const t = cur; cur = nxt; nxt = t; R.generation++;
        }
      },
    };
    return R;
  };

  /* la loi elle-même, pour une cellule : son état et le nombre de voisines à l'état 1 */
  A.suivant = function (regle, etat, k) {
    if (regle.type === 'wireworld') {
      if (etat === 1) return 2;
      if (etat === 2) return 3;
      if (etat === 3) return k === 1 || k === 2 ? 1 : 3;
      return 0;
    }
    if (etat === 0) return (regle.naissance >> k) & 1;
    if (etat === 1) return (regle.survie >> k) & 1 ? 1 : (regle.etats > 2 ? 2 : 0);
    return etat + 1 >= regle.etats ? 0 : etat + 1;
  };

  /* ── référence rapide, sur le tore : les mêmes additionneurs bit à bit que la carte graphique, en JavaScript.
     Elle sert à préparer les départs (s'assurer qu'ils vivent des milliers de générations) et à les mesurer ;
     verif-automates.mjs la compare à la référence naïve. Largeur multiple de 32. ── */
  A.rapide = function (l, h, regleTexte) {
    const regle = A.lireRegle(regleTexte), ww = regle.type === 'wireworld', W = l >> 5;
    if (l % 32) throw new Error('largeur multiple de 32 attendue');
    let c = [0, 1, 2, 3].map(() => new Uint32Array(W * h)), n = [0, 1, 2, 3].map(() => new Uint32Array(W * h));
    const C = regle.etats, B = regle.naissance, S = regle.survie;
    const bits = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
    const R = {
      l, h, generation: 0, population: 0, changements: 0,
      poser(cells) {
        for (const [x0, y0, s] of cells) {
          const x = ((x0 % l) + l) % l, y = ((y0 % h) + h) % h, i = y * W + (x >> 5), m = 1 << (x & 31), e = s === undefined ? 1 : s;
          for (let p = 0; p < 4; p++) c[p][i] &= ~m;
          if (ww) { if (e === 1) c[0][i] |= m; if (e === 2) c[1][i] |= m; if (e) c[2][i] |= m; }
          else if (e === 1) c[0][i] |= m;
          else if (e > 1) { const d = e - 1; if (d & 1) c[1][i] |= m; if (d & 2) c[2][i] |= m; if (d & 4) c[3][i] |= m; }
        }
        return R;
      },
      un(x, y) {
        const i = y * W + (x >> 5), b = x & 31, r = (c[0][i] >>> b) & 1, g = (c[1][i] >>> b) & 1, bl = (c[2][i] >>> b) & 1;
        if (ww) return r ? 1 : g ? 2 : bl ? 3 : 0;
        if (r) return 1;
        const d = g | (bl << 1) | (((c[3][i] >>> b) & 1) << 2);
        return d ? d + 1 : 0;
      },
      pas(nb = 1) {
        while (nb-- > 0) {
          const a0 = c[0];
          let diff = 0, pop = 0;
          for (let y = 0; y < h; y++) {
            const yu = ((y + h - 1) % h) * W, yd = ((y + 1) % h) * W, ym = y * W;
            for (let x = 0; x < W; x++) {
              const xl = (x + W - 1) % W, xr = (x + 1) % W;
              const N = a0[yu + x], So = a0[yd + x], Wm = a0[ym + xl], E = a0[ym + xr], M = a0[ym + x];
              const a = (N << 1) | (a0[yu + xl] >>> 31), cc = (N >>> 1) | (a0[yu + xr] << 31), d = (M << 1) | (Wm >>> 31), e = (M >>> 1) | (E << 31);
              const f = (So << 1) | (a0[yd + xl] >>> 31), g = So, hh = (So >>> 1) | (a0[yd + xr] << 31);
              const s0 = a ^ N ^ cc, c0 = (a & N) | (cc & (a ^ N)), s1 = f ^ g ^ hh, c1 = (f & g) | (hh & (f ^ g)), s2 = d ^ e, c2 = d & e;
              const n0 = s0 ^ s1 ^ s2, c3 = (s0 & s1) | (s2 & (s0 ^ s1)), t = c0 ^ c1 ^ c2, f1 = (c0 & c1) | (c2 & (c0 ^ c1)), n1 = t ^ c3, f2 = t & c3, n2 = f1 ^ f2, n3 = f1 & f2;
              const i = ym + x;
              let nv;
              if (ww) {
                const cu = c[2][i], q = c[1][i];
                nv = cu & ~M & ~q & (n0 ^ n1) & ~n2 & ~n3;
                n[1][i] = M; n[2][i] = cu;
                diff += bits((nv | M | q) >>> 0);
              } else {
                let nait = 0, surv = 0;
                for (let k = 0; k <= 8; k++) {
                  const kb = (B >> k) & 1, ks = (S >> k) & 1;
                  if (!kb && !ks) continue;
                  const eg = ~((n0 ^ -(k & 1)) | (n1 ^ -((k >> 1) & 1)) | (n2 ^ -((k >> 2) & 1)) | (n3 ^ -((k >> 3) & 1)));
                  if (kb) nait |= eg;
                  if (ks) surv |= eg;
                }
                if (C <= 2) nv = (M & surv) | (~M & nait);
                else {
                  const g1 = c[1][i], g2 = c[2][i], g3 = c[3][i], D = g1 | g2 | g3;
                  nv = (M & surv) | (~M & ~D & nait);
                  const t0 = g1 ^ D, r0 = g1 & D, t1 = g2 ^ r0, r1 = g2 & r0, t2 = g3 ^ r1, fin = C - 1;
                  const eff = D & ~((t0 ^ -(fin & 1)) | (t1 ^ -((fin >> 1) & 1)) | (t2 ^ -((fin >> 2) & 1)));
                  n[1][i] = (t0 & ~eff) | (M & ~surv); n[2][i] = t1 & ~eff; n[3][i] = t2 & ~eff;
                }
                diff += bits((nv ^ M) >>> 0);
              }
              n[0][i] = nv;
              pop += bits(nv >>> 0);
            }
          }
          const tmp = c; c = n; n = tmp;
          R.generation++; R.population = pop; R.changements = diff;
        }
        return R;
      },
    };
    return R;
  };

  /* ── référence creuse : un plan sans bord, pour mesurer les motifs (périodes, vitesses, durées de vie).
     Les règles avec naissance à 0 voisine n'y ont pas de sens. ── */
  const DEC = 1 << 15, LARGE = 1 << 16;
  A.creux = function (regleTexte) {
    const regle = A.lireRegle(regleTexte);
    if (regle.type === 'bs' && regle.naissance & 1) throw new Error('plan sans bord impossible avec B0');
    let cel = new Map();
    const cle = (x, y) => (y + DEC) * LARGE + (x + DEC);
    const C = {
      generation: 0, regle,
      poser(liste, x0 = 0, y0 = 0) { for (const [x, y, s] of liste) cel.set(cle(x + x0, y + y0), s === undefined ? 1 : s); return C; },
      cellules() { const v = []; for (const [k, s] of cel) v.push([(k % LARGE) - DEC, Math.floor(k / LARGE) - DEC, s]); return v; },
      un(x, y) { return cel.get(cle(x, y)) || 0; },
      get taille() { return cel.size; },
      vivantes() { let n = 0; for (const s of cel.values()) if (s === 1) n++; return n; },
      pas(n = 1) {
        const vois = [-LARGE - 1, -LARGE, -LARGE + 1, -1, 1, LARGE - 1, LARGE, LARGE + 1];
        while (n-- > 0) {
          const compte = new Map();
          if (regle.type === 'bs') {
            for (const [k, s] of cel) if (s === 1) for (let i = 0; i < 8; i++) { const v = k + vois[i]; compte.set(v, (compte.get(v) || 0) + 1); }
          } else {
            for (const [k, s] of cel) if (s === 1) for (let i = 0; i < 8; i++) { const v = k + vois[i]; compte.set(v, (compte.get(v) || 0) + 1); }
          }
          const suite = new Map();
          for (const [k, s] of cel) { const t = A.suivant(regle, s, compte.get(k) || 0); if (t) suite.set(k, t); }
          if (regle.type === 'bs') for (const [k, nb] of compte) if (!cel.has(k) && (regle.naissance >> nb) & 1) suite.set(k, 1);
          cel = suite; C.generation++;
        }
        return C;
      },
      boite() {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const k of cel.keys()) { const x = (k % LARGE) - DEC, y = Math.floor(k / LARGE) - DEC; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        return cel.size ? { x: x0, y: y0, l: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, l: 0, h: 0 };
      },
      /* la forme à une translation près : { cle, x, y } */
      forme() {
        const b = C.boite(), v = [];
        for (const [k, s] of cel) { const x = (k % LARGE) - DEC - b.x, y = Math.floor(k / LARGE) - DEC - b.y; v.push(y * LARGE + x + s / 16); }
        v.sort((p, q) => p - q);
        return { cle: v.join(','), x: b.x, y: b.y };
      },
    };
    return C;
  };

  /* Période et déplacement d'un motif : la première génération où sa forme réapparaît, translatée.
     → { periode, dx, dy } ou null si rien ne revient en `max` générations. */
  A.periode = function (cellules, regle, max = 1200) {
    const c = A.creux(regle).poser(cellules);
    const f0 = c.forme();
    for (let p = 1; p <= max; p++) {
      c.pas(1);
      if (!c.taille) return null;
      const f = c.forme();
      if (f.cle === f0.cle) return { periode: p, dx: f.x - f0.x, dy: f.y - f0.y };
    }
    return null;
  };
})(window.LO);
