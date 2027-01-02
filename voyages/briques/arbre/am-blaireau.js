/* Arbre-Monde — am-blaireau.js : la vie du blaireau horloger.
   Chaque activité est un petit SCÉNARIO (fonction génératrice) qui donne des consignes au pantin et attend ; le pantin fait le reste.
   Un scénario peut être suspendu à tout instant (le joueur, un bruit), puis repris où il en était.
   const v = AM.Blaireau(scene, corps, son) ; v.pas(dt) ; v.touche('vitre' | 'lui') ; v.objets, v.lueurs, v.occ : pour l'image. */
(function () {
  'use strict';
  const AM = window.AM, { V, R, borne, lis, mele } = AM, PI = Math.PI, TAU = PI * 2;
  AM.Blaireau = (scene, corps, son) => {
    // il contourne les meubles par l'allée du fond (y ≈ .16) ou par l'avant
    const ALLEE = .16, chemin = (a, b) => { const [x, y] = b, L = [], av = a[1] < -.25, bv = y < -.25; if (Math.hypot(x - a[0], y - a[1]) < .30) return [[x, y]]; if (av || bv || Math.abs(a[1] - y) > .18 || Math.abs(x - a[0]) > .5) { if (av && Math.abs(a[0]) > .2) L.push([borne(a[0], -.35, -.12), a[1]]); if (av !== bv) L.push([-.24, a[1] * .5]); if (Math.abs(a[1] - ALLEE) > .1 && !av) L.push([mele(a[0], x, .15), ALLEE]); if (!bv) L.push([mele(a[0], x, .88), ALLEE]); } L.push([x, y]); return L; };
    const F = scene.F, A = AM.Acteur(scene, corps, son, { graine: 21, chemin }), { P, S, al, h, attend, jusque, va, tourneVers, mine, neutre, tend, prend, creux, angle, dit, bruit } = A;
    const [TX, TY, zt] = F.table.p, [ST, SG] = F.tabourets, TH = [TX - .02, TY + .17], T1 = [TX - .20, TY + .05], T2 = [TX + .19, TY + .05], AS = [TX + .01, TY - .065], SI = F.pendules.find((p) => p.id === 'sienne').c, CX = F.pendules.find((p) => p.id === 'coucou').c[0], OEIL = () => V.plus(scene.o || F.oeil.p, [v.doigt[0] * 1.1, 0, v.doigt[1] * .8]);
    const v = { P, heure: 16 * 60 + 49, allure: 1 / 5, doigt: [0, 0], journal: [], humeur: 1, vu: 0, regards: 0, nuit: 0, urgence: null, acte: '', T: 0, rideau: 0, rideauC: 0, fente: 0, feu: 1, ventre: 0 };
    const pend = F.pendules.map((p, i) => ({ ...p, i, dec: p.id === 'sienne' ? 0 : Math.round(h(-9, 9)) + (al() < .5 ? .5 : -.5), ph: al() * TAU, per: p.b ? .55 + 1.05 * Math.sqrt(p.b) : 1, err: 0, dit: 0, sens: 1 })); const par = (id) => pend.find((p) => p.id === id);
    const C = 1.24, CA = [.096 * C, 0, .058 * C];   // vaisselle un peu grande : elle doit se lire dans ses grosses pattes
    const M = { montre: null, theiere: { p: [...TH, zt], a: PI, t: 0 }, tasses: [{ p: [...T1, zt], a: .6, q: 0 }, { p: [...T2, zt], a: 2.2, q: 0 }], biscuits: [], tenu: null, plumeau: 0, coucou: 0, coucouC: 0, coucouV: 0, miettes: [], vapeur: [] }; v.M = M;
    const rangeBiscuits = () => { M.biscuits = [0, 1, 2, 3, 4, 5].map((i) => { const a = i * TAU / 6 + .3; return { x: AS[0] + .052 * Math.cos(a), y: AS[1] + .052 * Math.sin(a), z: zt + .014, a: h(0, 6), c: 0, tx: AS[0] + .052 * Math.cos(a), ty: AS[1] + .052 * Math.sin(a) }; }); }; rangeBiscuits();

    // ---------------------------------------------------------------- outils des scénarios
    const aigP = (p, r = .62) => { const a = (v.heure + p.dec) / 60 * TAU; return [p.c[0] + Math.sin(a) * p.r * r, p.c[1] - .012, p.c[2] + Math.cos(a) * p.r * r]; };
    const tire = function* () { P.main('p', () => P.local([.07, -.23 + S.by.v, .42]), { u: [-.5, -.2, -.8], n: [0, 1, .1], f: 3, poing: .5 }); P.main('m', () => P.local([-.07, -.23, .42]), { u: [.5, -.2, -.8], n: [0, 1, .1], f: 3, poing: .5 }); yield* attend(.38); P.vise({ dt: -.10, ep: .8 }); P.coup('ventre', 5); bruit('plumeau', { v: .8 }); yield* attend(.28); P.vise({ dt: 0, ep: 0 }); P.main('p', null); P.main('m', null); };

    // ---------------------------------------------------------------- régler une pendule
    // il se tient à DROITE de la pendule, tourné vers elle et vers la lampe : on voit le cadran, le geste et le profil
    const LAT = 1.98, reglables = () => pend.filter((p) => p.id !== 'sienne' && p.id !== 'coucou' && p.c[2] < 1.27 && p.c[2] > .9 && p.c[0] > -.75 && p.c[0] < .6);
    function* regler(p) {
      v.acte = 'règle une pendule'; const cote = -1, pl = [p.c[0] + .355, .42]; P.regarde(p.c, .9); mine({ sh: .4, oh: .6 }); yield* attend(h(.5, 1)); dit('hm'); P.regarde(p.c, .5); yield* va(pl[0], pl[1], cote * LAT);
      P.regarde(p.c, 1); mine({ sa: -.35, sh: .1, paup: .22, tr: -.10 * cote }); yield* attend(h(.6, 1.1));
      // la montre de gousset
      const mm = 'm', ma = mm === 'p' ? 'm' : 'p', em = mm === 'p' ? 1 : -1; P.main(mm, () => P.local([.09 * em, -.22, .46]), { u: [-.6 * em, -.3, -.5], n: [0, 1, 0], f: 2.6, poing: .5 }); yield* attend(.45); M.montre = mm; bruit('declic', { v: .35 });
      P.main(mm, () => P.local([.13 * em, -.30, .645]), { u: [-.45 * em, -.55, .45], n: [-.25 * em, .55, .75], f: 2.2, poing: .55 }); const montre = () => creux(mm, .05); P.regarde(montre, .9); yield* attend(h(1, 1.5)); P.regarde(p.c, 1); yield* attend(h(.5, .8)); mine({ sd: .8, sa: -.2, sh: .3, paup: .1 }); P.regarde(montre, .9); yield* attend(.6); P.regarde(p.c, 1); yield* attend(.3); dit('hmhm');
      // il pousse l'aiguille du bout du doigt
      const haut = p.c[2] > 1.16 ? .035 : 0; if (haut) P.vise({ bz: .035, bt: .05 }); const u = [-.10, -.80, .50], n = [-.45, -.25, -.85]; tend(ma, () => V.plus(aigP(p), [0, -.02, 0]), u, n, { f: 2.3, poing: .28 }); P.vise({ dt: .10 }); P.regarde(() => aigP(p), 1); mine({ paup: .25, sa: -.4, mach: .12 }); yield* attend(.9);
      const de = p.dec, trop = -Math.sign(de) * h(2.5, 4.5); bruit('declic', { v: .25 }); let t = 0; const T = borne(Math.abs(de) * .17, .8, 2); while (t < T) { t += yield; const a = lis(0, T, t); p.dec = mele(de, trop, a); if (Math.floor(t * 9) !== Math.floor((t - .03) * 9)) bruit('tic', { f: 3400, v: .5 }); }
      yield* attend(.25); mine({ sh: .9, sa: .3, mach: .2 }); P.vise({ dt: -.06 }); dit('oh'); yield* attend(.55); mine({ sa: -.3, paup: .3, mach: 0 }); P.vise({ dt: .12 }); t = 0; while (t < 1.1) { t += yield; p.dec = mele(trop, 0, lis(0, 1.1, t)); } bruit('declic', { v: .5 }); p.dec = 0; yield* attend(.3);
      // il recule pour juger
      P.main(ma, null); M.montre = null; P.main(mm, null); P.vise({ bz: -.012, dt: -.04, bt: 0 }); P.regarde(p.c, 1); yield* va(pl[0] + .13, pl[1] - .16, undefined, { v: .28 }); tourneVers(cote * LAT); mine({ tr: .16, sh: .5, sa: .1 }); yield* attend(.6); P.vise({ tr: -.16 }); yield* attend(.7); mine({ sh: .6, sa: .25, paup: .35, tt: -.08 }); dit('hmhm'); P.vise({ tt: .18 }, 3); yield* attend(.22); P.vise({ tt: 0 }); yield* tire();
      if (al() < .55 || !v.gag) { v.gag = 1;     // elle se dérègle dès qu'il a le dos tourné
        tourneVers(.35); P.regarde([.3, -3, 1], .7); yield* attend(.9); bruit('declic', { v: .9 }); p.sauteA = -7.5; yield* attend(.12); P.vise({ oh: 1, ol: -.6 }, 6); mine({ oh: 1, paup: -.1, sh: .2 }); yield* attend(.55); P.regarde(() => null); mine({ paup: .55, sa: -.5, sh: -.3, oh: -.1 }); yield* attend(.7); dit('ronchon'); P.regarde(p.c, 1); yield* attend(.35); tourneVers(cote * LAT); yield* va(pl[0], pl[1], cote * LAT); yield* attend(.35);
        tend(ma, () => [p.c[0], p.c[1] - .02, p.c[2] - p.r * .25], u, n, { f: 4, poing: .55 }); yield* attend(.5); mine({ sa: -.8, sh: -.4, paup: .35 }); P.main(ma, () => V.plus(p.c, [.02, -.22, .0]), { u, n, f: 5, poing: .55 }); yield* attend(.22); tend(ma, () => [p.c[0], p.c[1] - .01, p.c[2] - p.r * .25], u, n, { f: 7, poing: .55 }); yield* attend(.13); bruit('toc', { v: .8 }); p.sauteA = 0; bruit('declic', { dans: .25 }); yield* attend(.45); mine({ sh: .5, sd: .6 }); yield* attend(.5); P.main(ma, null); dit('hm'); yield* attend(.3); }
      neutre();
    }

    // ---------------------------------------------------------------- le coucou
    function* coucou() {
      const p = par('coucou'), trou = [p.c[0], p.c[1] - .03, p.c[2] + p.r * 1.85]; v.acte = 'écoute le coucou'; P.regarde(trou, .7); yield* va(CX + .27, .37, -1.80); P.regarde(trou, 1); mine({ sh: .3, oh: .5, tr: .12 }); yield* attend(.7); dit('hein'); yield* attend(.5);
      // il se hausse, l'œil presque dans le trou
      P.vise({ bz: .035, dt: -.05, bt: .12, tl: -.05 }); P.main('m', () => P.buste([-.10, -.26, .40]), { u: [.5, -.5, -.5], n: [0, 1, 0], f: 2, poing: .5 }); mine({ paup: .3, sd: .8, oh: .9, tt: -.05 }); yield* attend(1.5); P.vise({ tr: -.12 }); yield* attend(.9);
      M.coucouC = 1; bruit('declic'); bruit('coucou', { dans: .08, x: p.c[0] }); P.regarde(() => oiseau(), 1);                                            // droit sur le museau
      mine({ sh: 1.3, sa: .5, mach: 1, oh: 1.3, paup: -.25 }, 9); P.vise({ dt: -.32, bt: -.08, bz: -.03 }, 4.5); A.sursaute(.24, -.06, 1.25); P.main('p', () => P.local([.36, -.20, .80]), { u: [.5, -.3, .8], n: [-.2, -.9, 0], f: 5, poing: 0, pouce: -.4 }); P.main('m', () => P.local([-.34, -.20, .84]), { u: [-.5, -.3, .8], n: [.2, -.9, 0], f: 5, poing: 0, pouce: -.4 }); dit('ah'); yield* attend(.42); bruit('hop'); yield* attend(.5); S.x.f = S.y.f = 0;
      bruit('coucou', { x: p.c[0] }); mine({ sh: 1.1, mach: .35, oh: 1, paup: -.15 }); P.vise({ dt: -.14, bt: 0, bz: -.012 }); yield* attend(.9); P.cligne = 0; yield* attend(.5);
      // quelqu'un a vu ?
      P.main('p', null); P.main('m', null); mine({ sh: .2, paup: .1, oh: .1 }); P.vise({ dt: 0 }); yield* attend(.35); P.regarde(OEIL, 1); tourneVers(-.95); yield* attend(.9); P.cligne = 0; mine({ paup: .25, sh: .3, sd: .4 }); yield* attend(.5); yield* tire(); dit('hm'); yield* attend(.25);
      // du bout du doigt, il le remet chez lui
      P.regarde(() => oiseau(), 1); tourneVers(-1.9); yield* va(CX + .36, .36, -1.9, { v: .3 }); mine({ paup: .45, sa: -.3, sh: -.1 }); const bec = () => V.plus(oiseau(), [.015, -.065, .03]); tend('p', bec, [-.25, -.80, .25], [-.9, .1, -.2], { f: 3, poing: .3 }); yield* attend(.7); M.coucouMain = 1; let t = 0; while (t < 1.2) { t += yield; M.coucou = M.coucouC = 1 - lis(0, 1.2, t) * .98; } M.coucouC = 0; M.coucouMain = 0; bruit('declic', { v: .7 }); yield* attend(.25); P.main('p', null); P.vise({ bz: -.012 }); mine({ sh: .5, tt: .06 }); yield* attend(.5);
      if (al() < .75) { tourneVers(-1.3); P.regarde([.6, -1.5, 1], .7); yield* attend(.55); tend('p', [p.c[0] + .03, p.c[1] - .09, trou[2] + .01], [-.5, -.7, .2], [-.8, .3, -.2], { f: 5, poing: .2 }); yield* attend(.5); M.coucouC = .24; bruit('declic'); bruit('toc', { v: .4, dans: .05 }); yield* attend(.25); mine({ paup: .5, sh: .7, sa: .1, oh: .3 }); yield* attend(.9); M.coucouC = 0; bruit('declic', { v: .5 }); yield* attend(.3); dit('hmhm'); P.main('p', null); }
      neutre();
    }

    // ---------------------------------------------------------------- le thé pour deux, et le biscuit
    function* the() {
      v.acte = 'prépare le thé pour deux'; P.regarde([...TH, zt + .1], .6); yield* va(TX, TY + .555, 0); mine({ sh: .25 }); P.vise({ dt: .22, bt: .06 }); const t = M.theiere, cm = 'm', anse = () => { const r = R.z(t.a); return V.plus(t.p, R.v(r, CA)); };
      P.regarde(() => V.plus(t.p, [0, 0, .07]), .9); prend(cm, anse, [.35, -.85, -.25], [.9, .3, -.1], {}); yield* attend(.95); bruit('tasse', { f: 1900, v: .5 }); t.main = cm;
      for (const i of [0, 1]) {
        const c = M.tasses[i], sens = i ? 0 : PI, bec = [c.p[0] + (i ? -.105 : .105), c.p[1] + .01, zt + .125]; t.a2 = sens; const mainT = () => t.v; t.v = [...t.p]; t.vise = [bec[0] + (i ? -.05 : .05), bec[1] + .02, bec[2] + .025]; prend(cm, () => { const r = R.z(t.a); return V.plus(t.v, R.v(r, CA)); }, i ? [.5, -.8, -.1] : [.2, -.9, -.1], i ? [.6, .6, -.2] : [-.3, .6, -.3], { f: 5 }); P.regarde(() => c.p, .9); yield* attend(i ? 1.15 : .85); t.t2 = .62; yield* attend(.35); bruit('the', { d: 1.5, x: c.p[0] }); v.verse = i + 1; mine({ paup: .35, sh: .3, mach: .05, tr: i ? -.08 : .08 }); let q = 0; while (q < 1.5) { q += yield; c.q = Math.min(1, q / 1.4); } v.verse = 0; t.t2 = 0; yield* attend(.45); mine({ sh: .4 }); if (!i) yield* attend(.15); }
      t.a2 = PI; t.vise = [...TH, zt + .03]; yield* attend(.8); t.vise = [...TH, zt]; yield* attend(.35); t.main = null; t.v = null; t.p = [...TH, zt]; bruit('tasse', { f: 1700, v: .6 }); P.main(cm, null); yield* attend(.5);
      // il aligne l'anse de la tasse de l'invité, au millimètre
      const c2 = M.tasses[1]; P.regarde(() => c2.p, 1); P.vise({ dt: .34, tr: .1 }); mine({ paup: .3, sa: -.25, tr: .16 }); tend('p', () => { const a = c2.a; return V.plus(c2.p, [.062 * Math.cos(a), .062 * Math.sin(a), .042]); }, [-.15, -.9, -.35], [-.2, .3, -.9], { poing: .25 }); yield* attend(.8); for (const a of [1.2, .4, .62]) { const a0 = c2.a; let q = 0; while (q < .45) { q += yield; c2.a = mele(a0, a, lis(0, .45, q)); } bruit('tasse', { v: .25, f: 2700 }); yield* attend(.3); } P.main('p', null); P.vise({ dt: 0 }); mine({ sh: .6, sa: .3, paup: .15 }); yield* attend(.5); dit('hm'); yield* attend(.4);
      if (M.biscuits.length > 2) yield* biscuit(); neutre();
    }
    function* biscuit() {
      v.acte = 'vole un biscuit'; P.regarde([...AS, zt], .55); yield* attend(.9); dit('snif'); P.vise({ mus: 1 }); yield* attend(.5); P.vise({ mus: 0, dt: .12 }); yield* attend(.5); mine({ sh: .1, sd: .7, paup: .2 });
      // à gauche, à droite, la fenêtre
      P.regarde([-1.4, -.4, .9], .9); yield* attend(.65); P.regarde([2.2, -.2, .9], .9); yield* attend(.65); P.regarde(OEIL, .35); yield* attend(.7); P.regarde([TX, -1, 1.35], .7); mine({ sh: .8, paup: .2 }); v.coupable = 1; if (al() < .7) { dit('siffle'); mine({ sh: .8, mach: .16 }); } const b = M.biscuits.reduce((a, c) => (c.y > a.y ? c : a)); tend('m', () => [b.x, b.y, b.z + .01], [.1, -.85, -.45], [0, .2, -1], { f: 1.7, a: .125, poing: .30, pouce: .7 }); yield* attend(1.35); M.biscuits.splice(M.biscuits.indexOf(b), 1); M.tenu = { b, c: 'm', r: 0 }; bruit('tasse', { v: .2, f: 3100 });
      P.main('m', () => P.buste([-.075, -.33, .70]), { u: [.45, -.15, .75], n: [.3, .95, 0], f: 2.0, poing: .42, pouce: .7 }); P.regarde([TX, -2, .9], .8); mine({ sh: .6, mach: .9 }); P.vise({ dt: .10, tt: .12 }); yield* attend(.75);
      const bouche = () => P.point('machoire', V.plus(tete0, [0, -.235, -.062])); P.main('m', () => V.plus(bouche(), P.dirLocal([-.035, -.055, -.125])), { u: [.28, .30, .9], n: [.3, .9, -.2], f: 3.2, poing: .42, pouce: .7 }); yield* attend(.5); P.vise({ mach: 0 }, 9); bruit('croc'); M.tenu.r = 1; miettes(bouche()); yield* attend(.22);
      const mache = function* (n) { for (let i = 0; i < n; i++) { P.vise({ mach: .38, mus: .6 }, 8); yield* attend(.13); P.vise({ mach: 0, mus: 0 }, 8); if (i % 2 === 0) bruit('croc', { v: .35 }); yield* attend(.15); } }; mine({ paup: .75, sh: .7, sa: .5, oh: -.25 }); dit('miam'); yield* mache(5); P.vise({ mach: .8 }); yield* attend(.25); M.tenu = null; bruit('croc', { v: .8 }); miettes(bouche()); P.vise({ mach: 0 }); P.main('m', null); mine({ paup: .6, sh: .6, sa: .5 }); yield* mache(4); bruit('gorge'); yield* attend(.4);
      // il voit le trou, et resserre les autres
      P.regarde([...AS, zt], 1); mine({ sh: 1, oh: .6, paup: -.1 }); yield* attend(.6); dit('oh'); yield* attend(.4); mine({ paup: .25, sa: -.3, mach: .08 }); P.vise({ dt: .36 }); const n = M.biscuits.length, tri = [...M.biscuits].sort((a, c) => Math.atan2(a.y - AS[1], a.x - AS[0]) - Math.atan2(c.y - AS[1], c.x - AS[0])); const a0 = Math.atan2(tri[0].y - AS[1], tri[0].x - AS[0]);
      for (let i = 1; i < n; i++) { const q = tri[i], a = a0 + i * TAU / n; tend('p', () => [q.x + .01, q.y + .01, q.z + .008], [-.25, -.85, -.4], [0, .25, -1], { f: 5, poing: .45 }); P.regarde(() => [q.x, q.y, q.z], 1); yield* attend(.34); q.tx = AS[0] + .050 * Math.cos(a); q.ty = AS[1] + .050 * Math.sin(a); bruit('tasse', { v: .14, f: 3300 }); yield* attend(.2); }
      P.main('p', null); P.vise({ dt: 0 }); yield* attend(.3); mine({ sh: .5, paup: .3 }); P.vise({ tr: .15 }); yield* attend(.5); v.coupable = 0; P.regarde(OEIL, .8); yield* attend(.55); P.cligne = 0; mine({ sh: 1, sa: .2 }); yield* attend(.6);      // moi ? non.
      P.main('m', () => P.buste([-.05, -.34, .76]), { u: [.9, -.1, .25], n: [0, .95, .1], f: 3.5, poing: .4 }); yield* attend(.3); P.main('m', () => P.buste([.06, -.34, .755]), { u: [.9, -.1, .1], n: [0, .95, .1], f: 4, poing: .4 }); yield* attend(.28); P.main('m', null); dit('hm'); yield* attend(.3);
    }
    const tete0 = [0, -.035, .920], miettes = (p) => { for (let i = 0; i < 9; i++) M.miettes.push({ p: [...p], v: [h(-.25, .25), h(-.35, 0), h(0, .5)], t: 0, z: zt }); };

    // ---------------------------------------------------------------- 17 h 12
    const PORTE = [F.porte[0], .74, .70], RDV = 17 * 60 + 12;
    function* rendezvous() {
      v.acte = '17 h 12'; v.rdv = 1; const si = par('sienne'); mine({ sh: .9, oh: 1, paup: -.1 }); P.regarde(si.c, 1); yield* attend(.5); dit('ah'); yield* va(.12, .12, .25, { v: .62 });
      // vite : le nœud papillon, les moustaches, le gilet
      P.regarde([.12, -3, 1.0], .6); P.vise({ tt: -.22 }); mine({ tt: -.24, sh: .5, paup: .3 }); for (const [c, e] of [['p', 1], ['m', -1]]) P.main(c, () => P.buste([e * .075, -.235, .715]), { u: [-e * .6, .5, .6], n: [-e * .5, .6, -.5], f: 3, poing: .45 }); yield* attend(.55); corps.montrer('noeud', true); bruit('plumeau'); for (let i = 0; i < 2; i++) { P.vise({ tr: .1, dr: .04 }); yield* attend(.2); P.vise({ tr: -.1, dr: -.04 }); yield* attend(.2); } P.vise({ tr: 0, dr: 0 });
      mine({ sh: .6, paup: .55, tt: .05 }); for (const [c, e] of [['p', 1], ['m', -1]]) P.main(c, () => P.buste([e * .16, -.30, .775]), { u: [-e * .5, -.1, .85], n: [-e * .6, .75, .1], f: 3.4, poing: .1 }); yield* attend(.4); for (const [c, e] of [['p', 1], ['m', -1]]) P.main(c, () => P.buste([e * .24, -.20, .80]), { u: [-e * .4, .1, .9], n: [-e * .7, .6, .1], f: 2.2, poing: .1 }); yield* attend(.5); yield* tire();
      P.regarde(PORTE, .9); yield* va(F.porte[0] - .33, .44, 2.2, { v: .5 }); v.heure = Math.max(v.heure, RDV - .15); v.allure = 0; P.regarde([F.porte[0], .9, .72], 1); P.vise({ bz: .035, dt: .05 }); mine({ sh: .8, sa: .2, oh: 1 }); yield* attend(1.1);
      // puis il se tourne vers nous, l'oreille contre la porte : on voit tout sur son visage
      tourneVers(.34); P.vise({ bz: 0, dt: -.02 }); P.regarde([F.porte[0] + .3, -2.2, 1.15], .55); S.x.f = S.y.f = 1.4; S.x.c = F.porte[0] - .27; S.y.c = .50; yield* attend(.75); P.vise({ tr: .20, dr: .05, bt: -.03 }); P.main('p', () => P.buste([.17, .05, .80]), { u: [.35, .35, .9], n: [.5, .8, 0], f: 2, poing: .05 }); P.main('m', () => P.buste([-.03, -.25, .60]), { u: [.8, .1, .4], n: [0, 1, 0], f: 2, poing: .35 }); S.x.f = S.y.f = 0; S.x.c = S.x.v; S.y.c = S.y.v; yield* attend(.35);
      v.heure = RDV; sonne(3); v.attente = 1; mine({ sh: 1, sa: .55, oh: 1.3, tr: .20, mach: .10 }); P.regarde([-.2, .5, 1.35], .22); yield* attend(1.7); P.regarde([F.porte[0] + .5, -1.6, 1.2], .5); P.cligne = 0; yield* attend(1.5);      // toutes les pendules sonnent, chacune à son heure
      P.vise({ oh: 1.7, tr: .30, sh: 1.2, mach: .22 }, 4); bruit('bois', { x: 1.2 }); P.regarde([F.porte[0] + .9, -.9, 1.0], .6); yield* attend(.9); P.vise({ mach: 0 }); yield* attend(1.4); P.cligne = 0; yield* attend(.8); v.espoir = 0;
      // rien.
      v.attente = 0; P.regarde([F.porte[0] - .1, -2.4, .75], .45); P.vise({ tr: .10 }, .7); yield* attend(.6); P.vise({ ep: -1.2, dt: .10, bz: -.03 }, .9); P.vise({ oh: -1.1 }, .8); P.vise({ sh: .1, sa: 1.15, paup: .30 }, 1); P.main('m', null); yield* attend(1.3); dit('soupir'); P.regarde([F.porte[0] - .5, -1.1, .15], .8); yield* attend(1.7); P.cligne = 0; yield* attend(.7);
      P.main('p', null); P.mains.p.f = 1.1; tourneVers(.9); P.regarde([F.porte[0] - .05, .74, .62], .8); yield* attend(.5); tend('p', [F.porte[0] - .10, .735, .66], [.5, .1, .8], [.3, .9, -.1], { f: 1.2, poing: .02, a: .07, c: .01 }); yield* attend(1.3); P.main('p', null, {}); P.mains.p.f = 1.1; yield* attend(.5);
      // la petite pendule arrêtée : un coup de manche, tout doux
      yield* va(SI[0] + .345, .42, -LAT, { v: .24 }); P.regarde(si.c, 1); P.vise({ tr: .14, paup: .3, sa: .8 }, 1.2); for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; tend('p', [si.c[0] + s * .05, si.c[1] - .012, si.c[2] + .02 - i * .008], [-.15, -.75, .55], [-.5, -.5, -.6], { f: 1.7, poing: .15, a: .09 }); yield* attend(.42); if (i % 2) bruit('plumeau', { v: .5 }); } P.vise({ sh: .2 }, 1); yield* attend(.7); P.main('p', null); P.mains.p.f = 1.4; yield* attend(.5); v.allure = 1 / 5;
      // le thé, devant la tasse pleine
      if (M.tasses[0].q < .5) M.tasses[0].q = M.tasses[1].q = 1; yield* assieds(); P.vise({ oh: -.7, sa: .7, sh: 0 }, 1.5); P.regarde(() => M.tasses[1].p, .9); yield* attend(1.3); const c = M.tasses[0], anse = () => V.plus(c.p, [0, 0, .034]); prend('p', anse, [-.1, -.95, 0], [-1, 0, .1], { f: 2, a: .072, c: .046 }); yield* attend(.95); bruit('tasse'); c.main = 'p';
      P.main('p', () => P.buste([.02, -.36, .56]), { u: [-.35, -.85, .1], n: [-.85, .4, .1], f: 1.6, poing: .6, pouce: .8 }); P.regarde([SG[0] + .05, SG[1], .82], 1); mine({ sh: .5, sa: .6, oh: -.3 }); yield* attend(.9); P.main('p', () => P.buste([-.02, -.43, .66]), { u: [-.35, -.85, .1], n: [-.85, .4, .1], f: 2.4, poing: .6, pouce: .8 }); P.vise({ tt: .14 }, 2); yield* attend(.55); P.vise({ tt: 0 }); dit('hm'); yield* attend(.5);      // à la tienne
      for (let i = 0; i < 2; i++) { P.main('p', () => P.buste([.055, -.315, .715]), { u: [-.45, -.45, .35], n: [-.8, .5, -.1], f: 1.9, poing: .6, pouce: .8 }); P.vise({ paup: .8, tt: -.10 }, 2.5); yield* attend(.8); P.vise({ mach: .18 }); c.pen = .5; bruit('gorge'); yield* attend(.7); c.q = Math.max(0, c.q - .3); c.pen = 0; P.vise({ mach: 0, tt: 0, paup: .2 }); P.main('p', () => P.buste([.02, -.36, .55]), { u: [-.35, -.85, .1], n: [-.85, .4, .1], f: 1.5, poing: .6, pouce: .8 }); P.regarde(i ? OEIL : [SG[0] + .05, SG[1], .82], i ? .8 : 1); yield* attend(i ? 1.2 : 1.4); }
      if (v.vu > 0) { P.cligne = 0; mine({ sh: .6, sa: .5, oh: .2 }); P.vise({ tt: .1 }, 2.5); yield* attend(.5); P.vise({ tt: 0 }); yield* attend(.6); }
      c.vise = [...T1, zt]; P.main('p', () => V.plus([...T1, zt], [.0, .03, .03]), { u: [-.1, -.95, 0], n: [-1, 0, .1], f: 2, poing: .5 }); yield* attend(.7); c.main = null; c.p = [...T1, zt]; bruit('tasse'); P.main('p', null); P.regarde(null); yield* attend(.6); P.main('p', () => P.buste([.05, -.235, .715]), { u: [-.6, .5, .6], n: [-.5, .6, -.5], f: 2.4, poing: .4 }); yield* attend(.6); corps.montrer('noeud', false); bruit('plumeau'); P.main('p', null); yield* attend(.4); yield* releve(); v.rdv = 2; neutre(); M.tasses.forEach((q) => (q.q = Math.min(q.q, .35)));
    }
    function* assieds() { yield* va(ST[0] - .28, ST[1] + .08, Math.PI / 2, { v: .36 }); yield* A.assieds(ST[0] - .02, ST[1], .400, 1.02); }
    function* releve() { yield* A.releve(ST[0] - .30, ST[1] + .12, .2); }

    // ---------------------------------------------------------------- petits riens, entre deux choses
    const RIENS = {
      *ventre() { P.main('p', () => P.buste([.06 + .03 * Math.sin(P.t * 9), -.24, .44]), { u: [-.8, -.2, -.3], n: [0, 1, .1], f: 2.6, poing: .3 }); mine({ paup: .5, sh: .3 }); yield* attend(1.3); P.main('p', null); },
      *oreille() { P.main('m', () => P.buste([-.165 + .01 * Math.sin(P.t * 24), -.02, .985]), { u: [.55, .1, .8], n: [.8, .3, -.3], f: 3.2, poing: .5 }); mine({ tr: -.24, paup: .6, sa: .3 }); yield* attend(1.1); P.main('m', null); },
      *chantonne() { dit('chantonne'); for (let i = 0; i < 4; i++) { P.vise({ br: i % 2 ? .07 : -.07, tr: i % 2 ? .08 : -.08, bx: i % 2 ? .02 : -.02 }, 1.5); yield* attend(.42); } },
      *baille() { mine({ paup: .8, sh: .8, sa: .5, oh: -.6, tt: -.2 }); P.vise({ mach: 1.25, dt: -.12, ep: 1 }, 1.4); dit('soupir'); P.main('p', () => P.buste([.01, -.36, .83]), { u: [-.85, -.1, .45], n: [.1, .95, 0], f: 2 }); yield* attend(1.5); P.vise({ mach: 0, dt: 0, ep: 0 }, 2); P.main('p', null); yield* attend(.5); P.cligne = 0; },
      *renifle() { dit('snif'); mine({ tt: -.16, paup: .3 }); for (let i = 0; i < 4; i++) { P.vise({ mus: i % 2 ? 0 : 1 }); yield* attend(.15); } P.vise({ mus: 0 }); yield* attend(.3); },
      *ecoute() { mine({ oh: 1.2, sh: .3, tr: .15 }); P.regarde([-1.5, .2, .9], .9); yield* attend(1.4); dit('hein'); yield* attend(.5); },
      *pendules() { const q = pend[(al() * pend.length) | 0]; P.regarde(q.c, 1); mine({ sh: .5, tr: h(-.15, .15) }); yield* attend(h(.9, 1.6)); },
    };
    function* rien() { const n = Object.keys(RIENS).filter((x) => x !== v.dernierRien); v.dernierRien = n[(al() * n.length) | 0]; if (al() < .5) P.regarde([h(-1, 1), -3, h(.6, 1.3)], .5); yield* attend(h(.3, .9)); yield* RIENS[v.dernierRien](); neutre(); yield* attend(h(.2, .7)); }

    // ---------------------------------------------------------------- le joueur
    function* salut() { P.main('p', () => P.buste([.36 + .035 * Math.sin(P.t * 11), -.18, .88]), { u: [.1 + .25 * Math.sin(P.t * 11), -.2, .95], n: [0, -1, .1], f: 3.4, poing: .02, pouce: -.3 }); mine({ sh: .8, sa: .15, oh: .8 }); P.vise({ tr: .10 }); yield* attend(.35); dit('hmhm'); yield* attend(.85); P.vise({ tt: .16 }, 3); yield* attend(.25); P.vise({ tt: 0 }); P.main('p', null); yield* attend(.4); }
    function* innocent() { mine({ sh: .9, paup: .15 }); P.regarde([.9, -2.5, 2.1], .9); P.main('p', () => P.buste([.05, .24, .42]), { u: [-.7, .1, -.5], n: [0, -1, 0], f: 2 }); P.main('m', () => P.buste([-.05, .24, .42]), { u: [.7, .1, -.5], n: [0, -1, 0], f: 2 }); yield* attend(.3); dit('siffle'); P.vise({ mach: .15 }); for (let i = 0; i < 4; i++) { P.vise({ bz: i % 2 ? -.012 : .025 }, 2.2); if (i === 2) P.regarde(OEIL, .25); yield* attend(.42); } P.vise({ mach: 0, bz: -.012 }); P.regarde(OEIL, .5); yield* attend(.5); }
    function* surpris() {                                          // le biscuit à la main
      P.vise({ oh: 1.2 }, 7); mine({ sh: 1.1, sa: .7, oh: 1.2, paup: -.15, mach: P.S.mach.c }); yield* attend(.3); P.regarde(OEIL, 1); yield* attend(1.1); P.cligne = 0; yield* attend(.5); P.main('m', () => P.buste([-.16, .10, .48]), { u: [.3, .8, -.3], n: [.6, -.4, 0], f: 1.6, poing: .5, pouce: .7 }); mine({ sh: .7, sa: .3, paup: .1, mach: .05 }); yield* attend(.9); P.vise({ tr: .14 }); dit('hm'); yield* attend(1.1);
    }
    function* fauxEspoir() { P.vise({ oh: 1.7 }, 7); mine({ sh: 1.3, sa: .1, oh: 1.6, mach: .35, paup: -.15, tr: .12 }); P.regarde([F.porte[0], .9, .72], 1); tourneVers(1.5, 3); P.main('p', null); dit('oh'); yield* attend(1.1); P.regarde(OEIL, 1); tourneVers(.25); yield* attend(.9); P.cligne = 0; P.vise({ oh: -.8, sh: .1, sa: 1, ep: -.8, mach: 0 }, 1.2); yield* attend(1.3); P.main('m', () => P.buste([-.30, -.24, .80]), { u: [-.1, -.3, .9], n: [0, -1, 0], f: 1.8, poing: .1 }); yield* attend(.8); P.main('m', null); P.vise({ ep: 0 }); yield* attend(.4); }
    function* rideau() {
      v.acte = 'tire le rideau'; mine({ sa: -1, sh: -.5, paup: .35, pench: -.3, oh: -.2 }); P.regarde(OEIL, 1); dit('ronchon'); yield* attend(.9); yield* va(-.02, -.86, 0, { v: .5 }); P.regarde(OEIL, 1); P.main('p', () => P.local([.43, -.20, .80]), { u: [.8, -.4, .4], n: [-.3, -.9, 0], f: 3, poing: .5 }); P.main('m', () => P.local([-.43, -.20, .80]), { u: [-.8, -.4, .4], n: [.3, -.9, 0], f: 3, poing: .5 }); yield* attend(.55); v.rideauC = 1; bruit('tissu'); P.main('p', () => P.local([.05, -.36, .74]), { u: [-.1, -.8, .5], n: [-1, 0, 0], f: 2.8, poing: .6 }); P.main('m', () => P.local([-.05, -.36, .74]), { u: [.1, -.8, .5], n: [1, 0, 0], f: 2.8, poing: .6 }); yield* attend(.9); P.main('p', null); P.main('m', null); dit('ronchon');
      tourneVers(1.6); yield* attend(.5); yield* va(-.30, -.60, -1.2, { v: .35 }); yield* attend(h(1.6, 2.6)); mine({ sh: .5 }); tourneVers(-.2); yield* attend(.9); yield* va(.015, -.84, 0, { v: .22 }); yield* attend(.5);
      // une fente, un œil
      P.vise({ dt: .10 }); tend('p', [.085, -1.24, .80], [-.5, -.8, .2], [-.8, .5, 0], { f: 2, poing: .2 }); yield* attend(.5); v.fente = 1; bruit('plumeau'); P.regarde(OEIL, 1); mine({ sh: .6, sd: .9, paup: .05, oh: .5 }); yield* attend(1.9); P.cligne = 0; yield* attend(.8); dit('hein'); yield* attend(.7);
      v.fente = 0; v.rideauC = 0; bruit('tissu'); P.main('p', () => P.local([.42, -.22, .78]), { u: [.8, -.4, .4], n: [-.3, -.9, 0], f: 2.6 }); P.main('m', () => P.local([-.42, -.22, .78]), { u: [-.8, -.4, .4], n: [.3, -.9, 0], f: 2.6 }); mine({ sh: .7, sa: .2, paup: .2 }); yield* attend(.8); P.main('p', null); P.main('m', null); dit('rit'); P.coup('ventre', 5); for (let i = 0; i < 3; i++) { P.vise({ ep: 1, dt: -.05 }, 5); yield* attend(.12); P.vise({ ep: 0, dt: .02 }, 5); yield* attend(.12); } yield* attend(.3); P.vise({ tt: .14 }, 3); yield* attend(.25); P.vise({ tt: 0 }); v.humeur = 1; neutre(); yield* attend(.3);
    }
    function* remarque(quoi) {
      v.regards++; const st = P.assis; P.vitesse = [0, 0]; if (quoi === 'toc') { if (v.attente) { v.espoir = 1; yield* fauxEspoir(); return; } P.vise({ oh: 1.3 }, 7); P.vise({ sh: .6, paup: -.1 }, 6); yield* attend(.22); P.regarde(v.rdv === 1 ? PORTE : OEIL, 1); } else { P.vise({ oh: .8, od: .4 }); yield* attend(.5); P.vise({ od: 0 }); yield* attend(.45); P.regarde(OEIL, .45); yield* attend(.6); P.regarde(OEIL, 1); }
      if (v.rdv === 1) { yield* attend(.7); P.regarde(OEIL, 1); yield* attend(1.1); return; }
      if (M.tenu || v.coupable) { yield* surpris(); return; }
      if (M.theiere.main) { yield* attend(1.1); P.cligne = 0; mine({ sh: .7 }); P.vise({ tt: .12 }, 3); yield* attend(.3); P.vise({ tt: 0 }); yield* attend(.4); return; }
      if (!st) tourneVers(borne(angle(S.cap.v), -.55, .55), 1.5); yield* attend(.8); P.cligne = 0; mine({ sh: .4, paup: .12, sd: .5 }); yield* attend(h(.5, .9));
      if (v.insiste >= 3 && !st) { v.insiste = 0; v.apres = 'rideau'; return; }
      yield* (v.regards % 2 ? salut() : innocent());
    }

    // ---------------------------------------------------------------- le fil de la journée
    const sonne = (n) => { pend.forEach((p, i) => { if (p.id === 'sienne') return; for (let j = 0; j < n; j++) son.jouer('cloche', { x: p.c[0], f: 420 + 900 * (.13 / p.r - 1) + i * 23, v: .35 + p.r * 2, dans: Math.abs(p.dec) * .16 + j * .62 + i * .021 }); }); };
    function* journee(suite) {
      yield* attend(suite ? .4 : 1.2); const prem = [() => regler(par('grande')), () => coucou(), () => the()]; let i = suite ? Math.min(3, v.faits || 0) : 0;
      for (;;) {
        if (v.apres === 'rideau') { v.apres = null; yield* rideau(); continue; }
        if (v.urgence === 'rdv') { v.urgence = null; yield* rendezvous(); continue; }
        if (v.urgence === 'nuit') { v.urgence = null; v.acte = 'éteint'; yield* nuit(); i = 0; continue; }
        if (i < prem.length) { v.faits = i + 1; yield* prem[i++](); } else { const L = [['regler', 3], ['coucou', 1.2], ['the', M.tasses[0].q < .4 && v.heure < RDV ? 2.5 : .3], ['rien', 2]].filter((q) => q[0] !== v.dernier); let s = L.reduce((a, q) => a + q[1], 0) * al(), c = L[0][0]; for (const q of L) { s -= q[1]; if (s <= 0) { c = q[0]; break; } } v.dernier = c; if (c === 'regler') { const r = reglables().filter((p) => p !== v.reglee); v.reglee = r.reduce((a, p) => (Math.abs(p.dec) + al() * 3 > Math.abs(a.dec) ? p : a), r[0]); if (Math.abs(v.reglee.dec) < 1) v.reglee.dec = h(3, 9) * (al() < .5 ? 1 : -1); yield* regler(v.reglee); } else if (c === 'coucou') yield* coucou(); else if (c === 'the') { if (M.biscuits.length < 4) rangeBiscuits(); M.tasses.forEach((q) => (q.q = 0)); yield* the(); } }
        yield* rien(); if (al() < .35 && !v.urgence) yield* rien();
      }
    }
    function* nuit() { yield* va(-.24, .06, -.3); mine({ paup: .4 }); yield* RIENS.baille(); v.nuitC = 1; yield* attend(4); v.heure = 16 * 60 + 49; v.rdv = 0; for (const p of pend) if (p.id !== 'sienne') p.dec = Math.round(h(-9, 9)) + .5; rangeBiscuits(); M.tasses.forEach((q) => (q.q = 0)); neutre(); S.cap.c = -.4; yield* attend(1.5); v.nuitC = 0; yield* attend(2.5); dit('hmhm'); }

    // ---------------------------------------------------------------- une image
    const oiseau = () => { const p = par('coucou'); return [p.c[0], p.c[1] - .035 - .19 * M.coucou, p.c[2] + p.r * 1.85]; }; v.oiseau = oiseau;
    neutre(); A.place(-.3, .15, -.6);
    v.touche = (quoi) => { bruit('toc'); bruit('toc', { dans: .16 }); v.insiste = (v.insiste || 0) + 1; v.derToc = v.T; if (!A.occupe() && !/rideau/.test(v.acte) && !v.nuitC) { regard('toc'); v.vu = 0; } };
    const regard = (q) => A.coupe(remarque(q), () => (v.apres === 'rideau' ? journee2() : null));
    v.avancer = () => { if (v.heure < RDV - 2.5) v.heure = RDV - 1.6; else if (v.rdv === 2) v.urgence = 'nuit'; };
    v.scenario = (n) => { A.fil((function* () { yield* ({ regler: () => regler(par('grande')), coucou, the, biscuit, rdv: rendezvous, rideau, salut, innocent, rien, assieds })[n](); yield* journee(); })()); };      // essais
    v.pas = (dt) => {
      dt = Math.min(dt, .1); v.T += dt; v.heure += dt * v.allure; if (v.insiste && v.T - v.derToc > 9) v.insiste = 0;
      if (!v.rdv && v.heure > RDV - 1.9) { v.rdv = .5; v.urgence = 'rdv'; } if (v.rdv === .5 && v.heure > RDV - .3) v.heure = RDV - .3; if (v.rdv === 2 && v.heure > RDV + 22) v.urgence = 'nuit';
      // il sent qu'on le regarde
      v.vu += dt; if (!A.occupe() && v.vu > (v.seuil = v.seuil || h(26, 44)) && !v.attente && v.rideau < .05 && !v.nuitC && !/rideau/.test(v.acte)) { v.vu = 0; v.seuil = h(30, 60); regard('vu'); }
      A.avancer(dt); A.corpsPas(dt);
      v.rideau += (v.rideauC - v.rideau) * (1 - Math.exp(-dt * 5)); v.fenteV = mele(v.fenteV || 0, v.fente, 1 - Math.exp(-dt * 7)); v.nuit = mele(v.nuit, v.nuitC || 0, 1 - Math.exp(-dt * 1.3));
      // pendules
      for (const p of pend) { p.ph += dt * TAU / p.per; const q = Math.sin(p.ph); if (p.b && q * p.sens < 0) { p.sens = -p.sens; if (p.b) son.jouer('tic', { x: p.c[0], f: 1500 + 900 * (.1 / p.r) + p.i * 70, v: .10 + p.r * .6 }); } if (p.sauteA !== undefined) { p.dec += (p.sauteA - p.dec) * (1 - Math.exp(-dt * 22)); if (Math.abs(p.dec - p.sauteA) < .05) { p.dec = p.sauteA; p.sauteA = undefined; } } }
      if (Math.floor(v.heure / 60) > Math.floor((v.heure - dt * v.allure) / 60)) { sonne(5); if (!/coucou/.test(v.acte)) v.cc = 5.2; } if (v.cc > 0) { v.cc -= dt; const u = v.cc % 1.04; M.coucouC = u > .45 ? 1 : .0; if (u > .45 && !v.ccD) { v.ccD = 1; son.jouer('coucou', { x: CX, v: .7 }); } if (u < .4) v.ccD = 0; if (v.cc <= 0) M.coucouC = 0; }
      if (!M.coucouMain) { M.coucouV += ((M.coucouC - M.coucou) * 420 - M.coucouV * 15) * dt; M.coucou += M.coucouV * dt; if (M.coucou < 0) { M.coucou = 0; M.coucouV = 0; } } else M.coucouV = 0;
      // la théière suit sa consigne, la main la tient
      const t = M.theiere; if (t.v) { const w = 1 - Math.exp(-dt * 4.2); t.v = V.mele(t.v, t.vise || t.p, w); t.a = t.a + angle(t.a2 - t.a) * (1 - Math.exp(-dt * 5)); t.t += ((t.t2 || 0) - t.t) * (1 - Math.exp(-dt * 7)); t.p = t.v; }
      for (const b of M.biscuits) { const w = 1 - Math.exp(-dt * 12); b.x = mele(b.x, b.tx, w); b.y = mele(b.y, b.ty, w); }
      for (const m of M.miettes) { m.t += dt; m.v[2] -= 5 * dt; m.p = V.plus(m.p, V.fois(m.v, dt)); if (m.p[2] < m.z + .004) { m.p[2] = m.z + .004; m.v = [0, 0, 0]; } } M.miettes = M.miettes.filter((m) => m.t < 7);
      for (const c of M.tasses) { c.penV = mele(c.penV || 0, c.pen || 0, 1 - Math.exp(-dt * 6)); if (c.main) { const g = creux(c.main, .046); c.p = V.moins(g, [0, 0, .034]); } if (c.q > .3 && al() < dt * 5) M.vapeur.push({ p: V.plus(c.p, [h(-.012, .012), h(-.01, .01), .05]), t: 0, d: h(1.6, 2.6), g: al() * 9 }); } if (M.theiere && al() < dt * 3) { const r = R.z(t.a); M.vapeur.push({ p: V.plus(t.p, R.v(r, [-.115 * C, 0, .11 * C])), t: 0, d: h(1.2, 2), g: al() * 9 }); } for (const q of M.vapeur) q.t += dt; M.vapeur = M.vapeur.filter((q) => q.t < q.d);
      scene.feux = [(1 + .025 * Math.sin(v.T * 7.3) * Math.sin(v.T * 2.1)) * (1 - .93 * v.nuit), (1 + .10 * Math.sin(v.T * 11) * Math.sin(v.T * 4.7)) * (1 - .97 * v.nuit), 1]; v.flamme = 1 - v.nuit;
    };
    function* journee2() { M.tenu = M.montre = null; M.coucouMain = v.coupable = v.verse = 0; M.coucouC = 0; v.attente = 0; const t = M.theiere; if (t.main) { t.main = null; t.v = null; t.p = [...TH, zt]; t.t = 0; } neutre(); v.apres = null; yield* rideau(); yield* journee(true); }
    // ---------------------------------------------------------------- dessin
    const mod = {}; for (const n of ['aiguille', 'moyeu', 'tasse', 'the', 'soucoupe', 'theiere', 'assiette', 'biscuit', 'croque', 'montre', 'oiseau', 'volet']) mod[n] = AM.Obj[n](); mod.fine = AM.Obj.aiguille(true); const bal = new Map(), I3 = R.id(); for (const p of pend) if (p.b) bal.set(p, AM.Obj.balancier(p.b, Math.min(.034, .018 + p.r * .12))); const ressort = AM.Obj.croisillon(10), miette = AM.Modele().boite([1, 1, 1], [.45, .24, .08, .05]).fin(), jet = AM.Modele().tube([[0, 0, 0], [0, 0, 1]], [1, .7], [.30, .10, .02, .22], 6).fin();
    v.objets = (L) => {
      let n = 0; const po = (m, r, p, e) => { n = AM.poserObjet(L, n, m, r, p, e); };
      // d'abord ce qui porte ombre
      const t = M.theiere, Rt = R.de(R.z(t.a), R.y(-t.t)); po(mod.theiere, Rt, t.p, C); M.tasses.forEach((c, i) => { const q = c.main ? null : c; const r = R.de(R.z(c.a), I3), rp = c.main ? R.de(R.z(S.cap.v), R.x(-(c.penV || 0)), R.z(-S.cap.v), R.z(c.a)) : r; po(mod.soucoupe, r, i ? [...T2, zt] : [...T1, zt], C); po(mod.tasse, rp, V.plus(c.p, [0, 0, q ? .009 : 0]), C); if (c.q > .02) po(mod.the, rp, V.plus(c.p, R.v(rp, [0, 0, .015 + .037 * c.q + (q ? .009 : 0)])), [(.72 + .28 * c.q) * C, (.72 + .28 * c.q) * C, 1]); });
      po(mod.assiette, I3, [...AS, zt], 1.12); for (const b of M.biscuits) po(mod.biscuit, R.de(R.z(b.a), R.x(.16)), [b.x, b.y, b.z], 1.18);
      if (M.tenu) { const c = M.tenu.c, w = P.os('main' + c), m = P.mains[c], A = R.fois(w.r, m.R0), g = P.point('main' + c, [0, 1, 2].map((i) => m.po[i] + m.R0[i * 3] * .128 + m.R0[i * 3 + 1] * .020)); po(M.tenu.r ? mod.croque : mod.biscuit, R.cols(R.v(A, [-1, 0, 0]), R.v(A, [0, 0, -1]), R.v(A, [0, -1, 0])), g, 1.3); }
      if (M.montre) { const g = creux(M.montre, .046), w = P.os('main' + M.montre), A = R.fois(w.r, P.mains[M.montre].R0), fa = R.v(A, [0, 1, 0]), ha = R.v(A, [1, 0, 0]), y = V.fois(fa, -1); po(mod.montre, R.cols(V.vec(y, ha), y, ha), g, 1.25); }
      v.ombres = n;
      if (v.verse) { const r = Rt, b = V.plus(t.p, R.v(r, [-.118 * C, 0, .106 * C])), c = M.tasses[v.verse - 1]; const dz = b[2] - c.p[2] - .02; po(jet, [1, 0, 0, 0, 1, 0, 0, 0, 1], [b[0], b[1], c.p[2] + .02], [.0036, .0036, dz]); }
      for (const m of M.miettes) po(miette, R.z(m.t * 3), m.p, .004);
      for (const p of pend) { const T = p.id === 'sienne' ? RDV : v.heure + p.dec, a = T / 60 * TAU, b = T / 720 * TAU, rp = R.y(p.p); po(mod.fine, R.fois(rp, R.y(b)), V.plus(p.c, [0, -.004, 0]), [p.r * .62, p.r * .5, p.r * .50]); po(mod.aiguille, R.fois(rp, R.y(a)), V.plus(p.c, [0, -.008, 0]), [p.r * .62, p.r * .5, p.r * .76]); po(mod.moyeu, I3, V.plus(p.c, [0, -.010, 0]), p.r * .9); if (p.b) po(bal.get(p), R.y(.13 * Math.sin(p.ph) + p.p), [p.c[0], p.by - .004, p.c[2] - p.r * .55]); }
      { const p = par('coucou'), o = oiseau(), k = M.coucou; if (k > .02) { po(ressort, I3, [o[0], o[1] + .016, o[2] - .008], [1.4, k * 1.19, 1.4]); po(mod.oiseau, R.de(R.z(Math.sin(v.T * 17) * .1 * (1 - k)), R.x(Math.sin(v.T * 26) * .05)), o, 1.75); } const g = p.r * .36; for (const s of [-1, 1]) po(mod.volet, R.z(s > 0 ? PI + 1.9 * lis(0, .3, k) : -1.9 * lis(0, .3, k)), [p.c[0] + s * g, p.c[1] - .012, p.c[2] + p.r * 1.85], [g, .1, g * 1.7]); }
      n = tenture(L, n); return n;
    };
    // le rideau : deux pans de lin, plissés ; la lampe les traverse et y pose son ombre à lui
    const tenture = (L, n) => { const d = L.d, NX = 40, NZ = 17; const pan = (s) => { const P0 = (i, j) => { const u = i / NX, z = -.02 + 1.70 * j / NZ, ou = 1 - v.rideau, lien = ou * Math.exp(-(((z - .62) / .20) ** 2)), x0 = 1.42, ouv = mele(1.215 + .025 * Math.cos(z * 3), -.012, v.rideau) + .125 * lien + .105 * (v.fenteV || 0) * Math.exp(-(((z - .78) / .30) ** 2)), x = mele(x0, ouv, u); const ph = u * 9 * TAU + s * 1.3 + Math.sin(z * 2.1 + s) * .5, y = -1.225 + (.012 + .034 * ou) * Math.sin(ph) * (1 - .55 * lien) + .012 * Math.sin(v.T * 1.1 + u * 4 + z * 2) * (.3 + v.rideau); return [s * x, y, z, Math.cos(ph)]; }; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = [P0(i, j), P0(i + 1, j), P0(i + 1, j + 1), P0(i, j + 1)]; if (n + 6 > L.max) return; for (const c of [0, 1, 2, 0, 2, 3]) { const p = q[c], o = n * 10, lu = mele(.46, .78, v.rideau) + mele(.40, .22, v.rideau) * p[3]; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = -s * p[3] * .45; d[o + 4] = .85; d[o + 5] = .25; d[o + 6] = .70 * lu; d[o + 7] = .62 * lu; d[o + 8] = .50 * lu; d[o + 9] = 0; n++; } } }; pan(-1); pan(1); return n; };
    v.lueurs = (L) => { let n = 0; for (const f of F.flammes) { const k = v.flamme * (1 + .08 * Math.sin(v.T * 13) * Math.sin(v.T * 5.1)), b = Math.sin(v.T * 3.1) * .004; n = AM.lueur(L, n, [f[0] + b, f[1], f[2] + .026 * k], .034 * k, 1, [1.1, .62, .16, .95], .62); n = AM.lueur(L, n, [f[0] + b * .5, f[1] - .002, f[2] + .018 * k], .018 * k, 1, [.9, .8, .5, .8], .6); n = AM.lueur(L, n, [f[0], f[1] - .01, f[2] + .02], .20, 0, [.55, .24, .07, .30 * k]); } n = AM.lueur(L, n, [F.lampe[0], F.lampe[1] - .36, F.lampe[2]], .60, 0, [.60, .26, .07, .16 * (1 - v.nuit)]);
      for (const q of M.vapeur) { const u = q.t / q.d; n = AM.lueur(L, n, [q.p[0] + Math.sin(q.g + q.t * 2.3) * .012 * u, q.p[1], q.p[2] + u * .13], .012 + .034 * u, 2, [.55, .42, .30, .30 * Math.sin(Math.min(1, u * 1.1) * PI) * (1 - .8 * v.nuit)]); }
      for (let i = 0; i < 46; i++) { const a = i * 12.9898, f = (x) => x - Math.floor(x), x = -1.2 + 2.4 * f(a * .137 + v.T * .004 * (1 + i % 3)), z = .12 + 1.35 * f(a * .0713 + v.T * .006 * (i % 2 ? 1 : -1)), y = -.95 + 1.3 * f(a * .0391), b = Math.exp(-Math.pow(Math.hypot(x + .7, z - 1.0) / .8, 2)); n = AM.lueur(L, n, [x + .03 * Math.sin(v.T * .5 + i), y, z], .0035 + .0022 * (i % 3), 0, [1, .66, .30, (.10 + .8 * b) * (.6 + .4 * Math.sin(v.T * .9 + i * 2)) * (1 - v.nuit)]); } return n; };
    v.occ = () => [...A.occ(), ...['p', 'm'].map((c) => [...creux(c, 0), .045]), [M.theiere.p[0], M.theiere.p[1], M.theiere.p[2] + .03, .065]];
    v.centre = A.centre; v.centres = () => [A.centre()]; v.corps = [corps]; v.ou = () => [A.occupe() ? 'remarque' : 'fil']; A.surFin = () => A.fil(journee(true)); A.fil(journee());
        return v;
  };
})();
