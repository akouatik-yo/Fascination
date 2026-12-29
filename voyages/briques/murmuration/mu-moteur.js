/* La murmuration — moteur : le script de la page reçue, remis en forme, puis modifié aux seuls endroits marqués MU.
   Dedans : three r170, la simulation (qn), les oiseaux en volume (Ua), les décors (Wu), le musée, la plume, le néon. */
window.MU = window.MU || {};
MU.lieux = MU.lieux || {};
MU.attendues = []; /* MU : les textures à envoyer avant la première image */
/* MU : les commandes du moteur gardent leurs identifiants dans des « coulisses » jamais affichées (le <template> de la page) ;
   les menus communs (mu-menu.js) les actionnent, et en sortent les panneaux quand on les ouvre. */
MU.coulisses = document.createElement("div");
MU.coulisses.append(document.getElementById("mu-coulisses").content.cloneNode(true));
MU.$ = (s) => document.querySelector(s) || MU.coulisses.querySelector(s);
MU.vitesseChoisie = 1;
MU.url = (nom) => (window.MU_DONNEES && window.MU_DONNEES[nom]) || nom; /* MU */
/* MU : décodée hors du fil (createImageBitmap), pour que l'envoi à la carte ne décode rien ; `retournee` : pour les textures en flipY.
   Si le navigateur refuse (fichier local), on retombe sur une image ordinaire : la promesse rend alors un HTMLImageElement. */
MU.image = (nom, retournee) => {
  const src = MU.url(nom.includes("/") ? nom : "images/" + nom),
    ordinaire = () =>
      new Promise((ok, non) => {
        const i = new Image();
        ((i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i))), (i.onerror = () => non(new Error("image absente : " + nom))), (i.src = src));
      });
  if (!window.createImageBitmap || !window.fetch || (location.protocol === "file:" && !src.startsWith("data:"))) return ordinaire();
  return fetch(src)
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: retournee ? "flipY" : "none" }))
    .catch(ordinaire);
};
MU.hasard = (graine) => {
  let a = graine >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
{
  const oreilles = {};
  MU.ecouter = (nom, f) => ((oreilles[nom] = oreilles[nom] || []).push(f), () => (oreilles[nom] = oreilles[nom].filter((g) => g !== f)));
  MU.dire = (nom, d = {}) => (oreilles[nom] || []).forEach((f) => f(d));
}
(() => {
  var { sin: Sf, cos: Jv, hypot: qa, max: Fc, min: Kv } = Math;
  function Oc(n) {
    return { x: -22, y: n ? 21 : 43, z: -14, u: 10, v: 0, w: 0, bank: 0, phase: 0, fold: 0, fan: 0, mode: 0, stage: "Guet", next: 6, serial: 0, path: null };
  }
  function ns(n, e, t, i) {
    let r = n.fal;
    if (r.path) return !1;
    let s = ++r.serial % 3 === 0,
      a = qa(e - r.x, t - r.y, i - r.z),
      o = Fc(1.45, a / 24),
      l = e - r.x,
      c = i - r.z,
      h = qa(l, c) || 1;
    ((l /= h), (c /= h));
    let f = e + (s ? c * 12 : 0),
      d = i - (s ? l * 12 : 0),
      m = Fc(1.65, t + 1.1) + (s ? 9 : 0);
    return (
      (r.path = {
        start: n.t,
        miss: s,
        duration: o,
        points: [
          [r.x, r.y, r.z],
          [r.x + (r.u * o) / 3, r.y + (r.v * o) / 3, r.z + (r.w * o) / 3],
          [f - l * o * 9, m + o * 5, d - c * o * 9],
          [f, m, d],
        ],
        dx: l,
        dz: c,
      }),
      (r.stage = "Approche"),
      !0
    );
  }
  function Xa(n, e, t) {
    let i = 1 - e;
    return i * i * i * n[0][t] + 3 * i * i * e * n[1][t] + 3 * i * e * e * n[2][t] + e * e * e * n[3][t];
  }
  function zc(n) {
    let e = n.fal,
      t = n.t,
      i = n.sea ? 21 : n.soie ? 78 : 43 /* MU */;
    if (e.mode === 2 && !e.path && t >= e.next && n.air && n.dusk < 0) {
      let a = (e.serial * 727 + 111) % n.n;
      for (; n.rest[a] && ((a = (a + 1) % n.n), !!a); );
      ns(n, n.x[a] + 1.15 * n.u[a], n.y[a], n.z[a] + 1.15 * n.w[a]);
    }
    let r = e.u,
      s = e.w;
    if (e.path) {
      let a = e.path,
        o = (t - a.start) / a.duration,
        l = Math.min(1, o),
        c = Xa(a.points, l, 0),
        h = Xa(a.points, l, 1),
        f = Xa(a.points, l, 2);
      if (
        (o > 0 && ((e.u = (c - e.x) * 30), (e.v = (h - e.y) * 30), (e.w = (f - e.z) * 30)),
        (e.x = c),
        (e.y = h),
        (e.z = f),
        (e.fold += ((a.back ? 0 : Math.min(1, o * 3) * Math.min(1, (1 - l) * 5)) - e.fold) * 0.28),
        (e.fan += ((a.back ? Math.max(0, 1 - o * 2.7) : Math.max(0, l * 7 - 6)) - e.fan) * 0.32),
        (e.stage = a.back ? (o < 0.32 ? "Ressource" : "Retour") : a.miss && o > 0.52 ? "Abandon" : o > 0.31 ? "Piqu\xE9" : "Approche"),
        o >= 1)
      )
        if (a.back) ((e.path = null), (e.next = t + 9 + (e.serial % 5)), (e.stage = "Guet"));
        else {
          let { dx: d, dz: m } = a;
          e.path = {
            start: t,
            back: !0,
            duration: 3.7,
            points: [
              [c, h, f],
              [c + d * 31, Math.max(1.3, h - 0.75), f + m * 31],
              [c + d * 29 - m * 25, i - 4, f + m * 29 + d * 25],
              [c + d * 6 - m * 31, i, f + m * 6 + d * 31],
            ],
          };
        }
    } else {
      let a = qa(e.x, e.z) || 1,
        o = ((n.soie ? 58 : 31) - a) * 0.68 /* MU */;
      ((e.u += ((-e.z * 12) / a + (o * e.x) / a - e.u) * 0.047),
        (e.w += ((e.x * 12) / a + (o * e.z) / a - e.w) * 0.047),
        (e.v += ((i + Sf(t * 0.72) * 2 - e.y) * 0.9 - e.v) * 0.05),
        (e.x += e.u / 30),
        (e.y += e.v / 30),
        (e.z += e.w / 30));
    }
    ((e.phase += 0.74), (e.bank += (Math.atan((e.u * s - e.w * r) * 0.13) - e.bank) * 0.2));
  }
  var wn = 9e3,
    Bt = 1 / 30,
    ft = (n, e, t) => Math.max(e, Math.min(n, t)),
    { sin: $t, cos: Li, sqrt: Nn, floor: is, abs: Bc } = Math,
    Ya = { coh: 1, align: 1, sep: 1, speed: 9, k: 7 };
  var nappe = MU.nappe, muF = new Float64Array(1944); /* MU : la soie du marais */
  function qn(n = !1) {
    let e = () => new Float32Array(wn),
      t = e(),
      i = e(),
      r = e(),
      s = e(),
      a = e(),
      o = e(),
      l = e(),
      c = e(),
      h = e(),
      f = e(),
      d = e(),
      m = e(),
      g = e(),
      v = e(),
      p = e(),
      u = e(),
      S = e(),
      b = new Int32Array(65536),
      y = new Int32Array(wn),
      P = new Int32Array(wn),
      E = new Int32Array(wn * 24),
      A = new Uint8Array(wn),
      I = new Float32Array(24),
      x = {
        sea: n,
        ids: E,
        count: A,
        legacy: !1,
        soie: +!n /* MU */,
        fal: Oc(n),
        ax: l,
        ay: c,
        az: h,
        land: v,
        resetGrid: () => A.fill(0),
        get rng() {
          return M;
        },
        set rng(O) {
          M = O;
        },
        seed: p,
        x: t,
        y: i,
        z: r,
        u: s,
        v: a,
        w: o,
        phase: f,
        bank: d,
        glide: m,
        rest: u,
        alarm: g,
        n: 0,
        air: 0,
        t: 0,
        hour: 0,
        hold: !1,
        dusk: -1,
        tick: 0,
        forces: [],
        center: [8, 44, 0] /* MU */,
        ...Ya,
        step: $,
        add: H,
        sleep: L,
        auto: !0,
        arrival: 16,
      },
      M = 75471;
    function R() {
      return ((M = (Math.imul(M, 1664525) + 1013904223) >>> 0), M / 4294967296);
    }
    function H(O, te, k = !1) {
      for (let ne = 0; ne < O && x.n < wn; ne++) {
        let ee = x.n++,
          C,
          he,
          we;
        do ((C = 2 * R() - 1), (he = 2 * R() - 1), (we = 2 * R() - 1));
        while (C * C + he * he + we * we > 1);
        ((p[ee] = R()),
          (f[ee] = R() * 6.28),
          (u[ee] = m[ee] = l[ee] = c[ee] = h[ee] = g[ee] = d[ee] = A[ee] = 0),
          (v[ee] = is((ee % 19) / 2) * 2.1 + R() * 2.2));
        let V;
        if (k && n)
          ((t[ee] = C * 31 - 10),
            (r[ee] = he * 8 + 5 * C),
            (V = -0.16 + he * 0.3 + C * 0.34),
            (i[ee] = 0.185),
            (a[ee] = 0),
            (u[ee] = 1),
            (v[ee] = ee % 26 === 0 ? 1e6 : 1.75 + 1.4 * C + p[ee] * 0.68));
        else if (k) {
          let j = ee < 4170 ? 0 : ee < 5400 ? 1 : 2;
          ((t[ee] = [-6, 16, -42][j] + C * [35, 20, 7][j]),
            (r[ee] = he * [11, 6, 3][j] + C * 7 + j * 3),
            (i[ee] = [25, 22, 17][j] + we * [2.4, 1.9, 1.4][j] + he * 5 + C * (j === 1 ? -6 : 6)),
            (V = -0.45 + 0.69 * C + 0.22 * he + j * 0.32),
            (a[ee] = 3.5 * Li(3 * C + j * 2) + we));
          x.soie && ((t[ee] = 8 + 68 * C), (r[ee] = 38 * he), (i[ee] = muNappeY(t[ee], r[ee], 200) + 2.4 * we * we * we), (V = 0.35 + 0.8 * $t(0.03 * t[ee]) + 0.02 * r[ee]), (a[ee] = 0)); /* MU */
        } else {
          let j = Math.max(1, Math.cbrt(O / 120)) * (x.soie ? 2.6 : 1) /* MU */;
          ((t[ee] = te.x + C * 6 * j),
            (i[ee] = Math.max(7, te.y + we * 2 * j)),
            (r[ee] = te.z + he * 5 * j),
            (V = Math.atan2((x.sameCenter || x.center)[2] - te.z, (x.sameCenter || x.center)[0] - te.x) + 0.15 * he),
            (a[ee] = we * 2));
        }
        ((S[ee] = V), (s[ee] = Li(V) * x.speed), (o[ee] = $t(V) * x.speed));
      }
      x.air = x.n - x.rest.slice(0, x.n).reduce((ne, ee) => ne + ee, 0);
    }
    function L() {
      x.dusk < 0 && (x.dusk = x.t);
    }
    function W(O) {
      let te = P[O],
        k = 0,
        ne = x.k,
        ee = 20;
      for (let C = -1; C <= 1; C++)
        for (let he = -263; he <= 263; he += 263)
          for (let we = -8191; we <= 8191; we += 8191) {
            let V = b[(te + C + he + we) & 65535] - 1;
            for (; V >= 0; V = y[V]) {
              if (V === O) continue;
              let j = t[V] - t[O],
                pe = i[V] - i[O],
                ce = r[V] - r[O],
                Te = j * j + pe * pe + ce * ce;
              if (Te >= ee) continue;
              let Ae = Math.min(k, ne - 1);
              for (; Ae && I[Ae - 1] > Te; ) ((I[Ae] = I[Ae - 1]), (E[O * 24 + Ae] = E[O * 24 + Ae - 1]), Ae--);
              ((I[Ae] = Te), (E[O * 24 + Ae] = V), k < ne && k++, k === ne && (ee = I[ne - 1]));
            }
          }
      A[O] = k;
    }
    function $() {
      let O = (x.t = x.tick++ * Bt);
      if ((x.sameFal ? (x.fal = structuredClone(x.sameFal)) : zc(x), n)) {
        for (let C = 0; C < x.n; C++)
          if (u[C]) {
            let he = p[C],
              we = he * 109 + $t(O * 0.63 + he * 7),
              V = $t(3 * O + he * 67) > 0.23;
            O > v[C] && x.dusk < 0
              ? ((u[C] = 0), (s[C] = x.speed * 0.86), (a[C] = 3 + 2 * he), (o[C] = 2 * $t(he * 37) - 1), (l[C] = c[C] = h[C] = 0), (A[C] = 0))
              : ((s[C] = Li(we) * (V ? 0.52 : 0.001)),
                (o[C] = $t(we) * (V ? 0.52 : 0.001)),
                (a[C] = 0),
                (t[C] += s[C] * Bt),
                (r[C] += o[C] * Bt),
                (f[C] = O * (V ? 20 : 5) + he * 27),
                (d[C] = 0),
                (m[C] = 1));
          }
      }
      (x.hold || ((x.hour = Math.min(1, x.hour + Bt / 300)), !n && x.hour > 0.87 && L()),
        x.auto &&
          x.n &&
          x.dusk < 0 &&
          O > x.arrival &&
          x.hour < 0.75 &&
          (H(35 + is(R() * 65), { x: (R() < 0.5 ? -60 : 60) * (x.soie ? 1.9 : 1), y: (14 + R() * 17) * (x.soie ? 1.7 : 1), z: R() * 25 }) /* MU */, (x.arrival = O + 15 + 45 * x.hour + R() * 9)),
        b.fill(0));
      for (let C = 0; C < x.n; C++)
        if (!u[C]) {
          let he = (P[C] = (is(t[C] / 2.25) + 263 * is(i[C] / 2.25) + 8191 * is(r[C] / 2.25)) & 65535);
          ((y[C] = b[he] - 1), (b[he] = C + 1));
        }
      let te = 0,
        k = 0,
        ne = 0,
        ee = 0;
      x.soie && muFoule(x, muF); /* MU */
      for (let C = 0; C < x.n; C++)
        if (!u[C]) {
          ((C + x.tick) % (x.soie ? 8 : 4) === 0 /* MU */ || x.tick === 1) && W(C);
          let he = 0,
            we = 0,
            V = 0,
            j = 0,
            pe = 0,
            ce = 0,
            Te = 0,
            Ae = 0,
            Re = 0,
            He = 0,
            Fe = g[C] * 0.95,
            We = t[C],
            D = i[C],
            pt = r[C],
            Xe = s[C],
            Be = a[C],
            Q = o[C],
            se = p[C];
          for (let me = 0; me < A[C]; me++) {
            let le = E[C * 24 + me];
            if (le >= x.n || u[le]) continue;
            let Ne = t[le] - We,
              Ce = i[le] - D,
              ke = r[le] - pt,
              U = Ne * Ne + Ce * Ce + ke * ke;
            if (U > 22) continue;
            x.used && (x.used[C * 24 + x.numUsed[C]++] = le);
            let fe = ft((U - 0.48) * 0.84, 0.045, 1);
            if (((he += Ne * fe), (we += Ce * fe), (V += ke * fe), (j += s[le] - Xe), (pe += a[le] - Be), (ce += o[le] - Q), He++, !x.legacy && U < 0.54)) {
              let Y = s[le] - Xe,
                ie = a[le] - Be,
                xe = o[le] - Q,
                _e = ft(-(Ne * Y + Ce * ie + ke * xe) / (0.05 + Y * Y + ie * ie + xe * xe), 0, 0.14),
                Ve = Ne + _e * Y,
                ht = Ce + _e * ie,
                Tt = ke + _e * xe,
                Ke = Ve * Ve + ht * ht + Tt * Tt;
              if (Ke < 0.123) {
                let en = Nn(Ke),
                  an = (41 * (0.351 - en)) / (en + 0.018);
                ((Te -= Ve * an), (Ae -= ht * an), (Re -= Tt * an));
              }
            }
            if (U < 0.6) {
              let Y = (Math.max(0, 0.66 - Nn(U)) * 19) / (Nn(U) + 0.03);
              ((Te -= Ne * Y), (Ae -= Ce * Y), (Re -= ke * Y));
            }
            if (x.soie && U < 6.2) {
              let Y = (2.49 - Nn(U)) * 1.5; /* MU : l'écart se tient, la nappe reste lisse */
              ((Te -= Ne * Y), (Ae -= Ce * Y), (Re -= ke * Y));
            }
            Fe = Math.max(Fe, g[le] * 0.79);
          }
          let ae = (x.coh * (x.soie ? 1.3 : 4.2)) / (He || 1) /* MU */,
            T = (x.align * 6.8) / (He || 1),
            _ = ae * he + T * j + Te * x.sep,
            F = ae * we + T * pe + Ae * x.sep,
            Z = ae * V + T * ce + Re * x.sep,
            J = x.speed,
            K = We + Xe * 1.35,
            Ee = pt + Q * 1.35,
            de = Nn(K * K + Ee * Ee),
            ve = (Math.max(0, de - 29) * 0.46 * J) / 9;
          x.soie && (ve = 0); /* MU */
          ((_ -= (ve * K) / (de + 0.1)), (Z -= (ve * Ee) / (de + 0.1)));
          let Oe = $t(0.092 * We + 0.08 * pt + O * 0.75) + 0.68 * Li(D * 0.21 - O * 0.53);
          if (
            ((_ += 1.55 * $t(0.15 * pt + 0.7 * O) + 0.85 * Li(O * 2 + 81 * se)),
            (Z += 2.35 * Li(0.1 * We - 0.45 * O) + $t(61 * se + O * 2)),
            n
              ? ((F += 1.55 * Oe + 1.38 * (3.25 - D) - 1.4 * Be + Math.max(0, 1.3 - D - Be * 0.49) * 8),
                (_ += 1.36 * Li(O * 1.6 + pt * 0.11)),
                (Z += 2.9 * $t(We * 0.124 - O * 1.17)))
              : x.soie
                ? (nappe(We, D, pt, Xe, Be, Q, O, se, (se * 57.31) % 1, muF), (_ += muF[0]), (F += muF[1] + 0.8 * $t(56 * se + O * 3)), (Z += muF[2])) /* MU */
                : ((F += Oe * 2.1 + 0.8 * $t(56 * se + O * 3) - 0.19 * Be + 0.14 * (23 - D)),
                (F += Math.max(0, 10 - D - Be) * 2 - Math.max(0, D + Be - 38) * 1.5)),
            x.fal.mode || x.fal.path)
          ) {
            let me = x.fal,
              le = We - me.x,
              Ne = D - me.y,
              Ce = pt - me.z,
              ke = le * le + Ne * Ne + Ce * Ce;
            if (ke < 155 && ke < 100 + 54 * se) {
              let U = Nn(ke) + 0.03,
                fe = (39 * (1 - U / 12.5)) / U;
              ((Fe = 1), (_ += le * fe), (F += Ne * fe + (n ? 9 : 3)), (Z += Ce * fe));
            }
          }
          for (let me of x.forces) {
            let le = We - me.x,
              Ne = D - me.y,
              Ce = pt - me.z,
              ke = le * me.nx + Ne * me.ny + Ce * me.nz;
            ((le -= ke * me.nx), (Ne -= ke * me.ny), (Ce -= ke * me.nz));
            let U = Nn(le * le + Ne * Ne + Ce * Ce + 0.02),
              fe = me.strength * Math.max(0, 1 - U / me.radius) * Math.max(0, 1 - Bc(ke) / (me.radius * 3));
            if (fe !== 0) {
              Fe = 1;
              let Y = fe / U;
              ((_ += le * Y), (F += Ne * Y), (Z += Ce * Y));
            }
          }
          if (
            ((g[C] = Fe),
            (F += Fe * 2 * $t(se * 36 + O * 2)),
            n && ((x.dusk >= 0 && O - x.dusk > (C % 11) * 0.78) || (x.dusk < 0 && O > 21 + (C % 13) * 0.83 && v[C] < 1e5 && O > v[C] + 18 && Fe < 0.28)))
          ) {
            if (((_ = -Xe * 1.35), (Z = -Q * 1.35), (F = 5 * (-Math.min(3, 0.45 + D * 0.8) - Be)), D < 0.23)) {
              ((i[C] = 0.185), (u[C] = 1), (v[C] = O + 4.5 + 2 * se));
              continue;
            }
          } else if (!n && x.dusk >= 0 && O - x.dusk > v[C]) {
            let me = O - x.dusk - v[C],
              le = $t(C * 18.37) * 26,
              Ne = 9 + 9 * $t(C * 7.6),
              Ce = 1 - Math.min(1, me / 3),
              ke = se < 0.12 && me < 6 && me > 3,
              U = Math.hypot(le - We, Ne - pt) > 12 && me < 14;
            if (
              ((_ = Ce * _ + 4 * (ft((le - We) * 1.6, -J, J) - Xe)),
              (Z = Ce * Z + 4 * (ft((Ne - pt) * 1.6, -J, J) - Q)),
              (F = 5 * ((ke ? 4 : U ? ft((5 - D) * 0.8, -6, 2) : -Math.min(7, 1 + D * 0.6)) - Be)),
              D < 1.6 && !ke && !U)
            ) {
              u[C] = 1;
              continue;
            }
          }
          let oe = Nn(_ * _ + F * F + Z * Z),
            ye = Math.min(1, (14 + Fe * 22 + J * 0.45) / (oe + 0.001)),
            Ue = 0.18 + se * 0.13;
          ((l[C] += (_ * ye - l[C]) * Ue), (c[C] += (F * ye - c[C]) * Ue), (h[C] += (Z * ye - h[C]) * Ue), (te += We), (k += D), (ne += pt), ee++);
        }
      ((x.air = ee), ee && (x.center = [te / ee, k / ee, ne / ee]));
      for (let C = 0; C < x.n; C++)
        if (!u[C]) {
          let he = s[C] + Bt * l[C],
            we = a[C] + Bt * c[C],
            V = o[C] + Bt * h[C],
            j = p[C];
          if (C === x.subject && x.left > 0) {
            let Te = Nn(s[C] * s[C] + a[C] * a[C] + o[C] * o[C]);
            if (Te > 0.001) {
              let Ae = Nn(he * he + we * we + V * V) / Te;
              ((he = s[C] * Ae), (we = a[C] * Ae), (V = o[C] * Ae));
            }
            (x.left--, x.held++);
          }
          let pe = Nn(he * he + we * we + V * V) + 0.001,
            ce =
              (n && (x.dusk >= 0 || (O > Math.max(21 + (C % 13) * 0.83, v[C] + 18) && g[C] < 0.28))) || (!n && x.dusk >= 0 && O - x.dusk > v[C])
                ? 1
                : 1 + 0.105 * ((x.speed * (0.97 + j * 0.06 + g[C] * 0.16)) / pe - 1);
          ((s[C] = he * ce),
            (a[C] = we * ce),
            (o[C] = V * ce),
            (t[C] += Bt * s[C]),
            (i[C] = Math.max(n ? 0.221 : 1.3, i[C] + Bt * a[C])),
            (r[C] += Bt * o[C]),
            n && i[C] <= 0.23 && a[C] < 0 && O < v[C] + 18 && x.dusk < 0 && (a[C] = 0.72),
            (d[C] += (ft(((V * l[C] - he * h[C]) / pe) * (n ? 0.175 : 0.105) + g[C] * 0.83 * $t(5 * O + 0.14 * t[C]), -1.23, 1.23) - d[C]) * 0.21),
            (f[C] += Bt * ((n ? 68 : 39) + 13 * j + g[C] * 10)),
            (m[C] += (+($t(O * 2.2 + 123 * j) > (n ? 0.97 : 0.78) && we < 2 && g[C] < 0.3) - m[C]) * 0.32));
        }
      for (let C of x.forces) C.end && ((C.strength *= 0.918), (C.x += C.dx * Bt), (C.y += C.dy * Bt), (C.z += C.dz * Bt));
      x.forces = x.forces.filter((C) => Bc(C.strength) > 0.3);
    }
    return (n && ((x.auto = !1), (x.speed = 11), (x.center = [-10, 3, 0])), H(n ? 2600 : 5600, null, !0), x);
  }
  function Ui(n, e, t) {
    return n.diff[e] >= t.mm * 0.001 || n.angle[e] >= t.deg;
  }
  function kc(n, e) {
    let { history: t, steps: i, id: r } = n,
      s = new Int16Array(9e3).fill(-1),
      a = -1,
      o = [],
      l = [];
    for (let c = 0; c <= i; c++) {
      let h = t[c];
      for (let f = 0; f < h.A.n; f++) s[f] < 0 && Ui(h, f, e) && ((s[f] = c), l.push(f), f !== r && a < 0 && (a = c), f !== r && a === c && o.push(f));
    }
    return { first: a, onset: s, peers: o, ids: l };
  }
  function rs(n, e, t) {
    let i = Math.cos(e.yaw),
      r = Math.sin(e.yaw),
      s = Math.cos(e.pitch),
      a = Math.sin(e.pitch),
      o = 1 / 0,
      l = 1 / 0,
      c = -1 / 0,
      h = -1 / 0,
      f = 1 / 0,
      d = -1 / 0,
      { history: m, steps: g } = n,
      v = [];
    for (let p of t)
      for (let u = 0; u < 2; u++) {
        let S = new Float32Array(4 * (g + 1)),
          b = g,
          y = 0;
        for (let P = 0; P <= g; P++) {
          let E = m[P];
          if (!Ui(E, p, e) || !E.diff[p]) continue;
          let { n: A, a: I } = u ? E.B : E.A,
            x = I[p],
            M = I[A + p],
            R = I[2 * A + p],
            H = x * i - R * r,
            L = x * r + R * i,
            W = L * a - M * s,
            $ = L * s + M * a;
          ((o = Math.min(o, H)),
            (c = Math.max(c, H)),
            (l = Math.min(l, W)),
            (h = Math.max(h, W)),
            (f = Math.min(f, $)),
            (d = Math.max(d, $)),
            (S[P * 4] = H),
            (S[P * 4 + 1] = W),
            (S[P * 4 + 2] = $),
            (S[P * 4 + 3] = E.diff[p]),
            (b = Math.min(b, P)),
            (y = P));
        }
        y >= b && v.push({ v: S, i: p, side: u, t0: b, t1: y });
      }
    return { paths: v, minX: o, minY: l, maxX: c, maxY: h, lo: f, hi: d };
  }
  function Vc(n, e, t, i) {
    let r = Math.min(e / (n.maxX - n.minX + 0.03), t / (n.maxY - n.minY + 0.03)) * 0.86 * i.mag;
    return { scale: r, ox: e * (0.5 + i.panX) - ((n.maxX + n.minX) * r) / 2, oy: t * (0.5 + i.panY) - ((n.maxY + n.minY) * r) / 2 };
  }
  function Hc(n, e, t, i, r, s) {
    let { scale: a, ox: o, oy: l } = Vc(n, e, t, i),
      c = [];
    for (let { v: h, i: f, side: d, t0: m, t1: g } of n.paths) {
      let v = null,
        p = null;
      for (let u = Math.max(m, i.t - i.exposure); u <= Math.min(g, i.t); u++) {
        let S = u * 4;
        if (!h[S + 3]) {
          v = null;
          continue;
        }
        let b = o + h[S] * a,
          y = l + h[S + 1] * a,
          P = v ? v.u - b : 0,
          E = v ? v.b - y : 0,
          A = ft(((r - b) * P + (s - y) * E) / (P * P + E * E + 1e-4), 0, 1),
          I = (b + P * A - r) ** 2 + (y + E * A - s) ** 2;
        (I < 100 && (!p || p.d > I) && (p = { i: f, side: d, t: u - Math.round(A), d: I }), I >= 100 && p && (c.push(p), (p = null)), (v = { u: b, b: y }));
      }
      p && c.push(p);
    }
    return c.sort((h, f) => h.d - f.d);
  }
  var Yn;
  function ss(n, e, t, i, r = !1) {
    let s = e.getContext("2d"),
      a = e.width,
      o = e.height;
    if (((s.globalCompositeOperation = "source-over"), (s.globalAlpha = 1), (s.fillStyle = "black"), s.fillRect(0, 0, a, o), !n.paths.length || t.t === 0))
      return;
    let { scale: l, ox: c, oy: h } = Vc(n, a, o, t),
      f = Math.max(0.56, Math.min(a / 1370, o / 890)),
      d = Math.min(1, Math.sqrt(70 / n.paths.length)),
      m = [];
    ((s.globalCompositeOperation = "source-over"), (s.lineCap = "round"), (s.lineJoin = "round"));
    for (let { v, i: p, side: u, t0: S, t1: b } of n.paths) {
      let y = Math.max(S, t.t - t.exposure),
        P = Math.min(b, t.t);
      if (y > P) continue;
      let E = !1;
      for (let A = y; A <= P; ) {
        let I = A * 4;
        if (!v[I + 3]) {
          A++;
          continue;
        }
        let x = Math.min(A + 7, P),
          M = (v[I + 2] - n.lo) / (n.hi - n.lo + 0.001),
          R = (A + t.exposure - t.t) / t.exposure,
          H = v[I + 3],
          L = Math.min(1, Math.sqrt(H) * 1.25),
          W = c + v[I] * l,
          $ = h + v[I + 1] * l,
          O = 0.42 + L * 0.42 + 0.16 * M,
          te = u ? [236, 16 + 117 * L + 53 * R, 8 + 144 * (1 - M) * (1 - R)] : [8 + 15 * L, 72 + 116 * M + 44 * R, 248 - 82 * M];
        (u && M < 0.41 && (te[2] += 85 * (0.41 - M) * 2.4),
          !u && M < 0.5 && (te[0] += 92 * (0.5 - M)),
          (te = te.map((ee) => Math.round(ee * O))),
          (s.strokeStyle = "rgb(" + te.join(",") + ")"));
        let k = i?.i === p && !r;
        ((s.lineWidth = f * (0.35 + 0.54 * L + 0.36 * M) * (k ? 2.45 : 1)),
          (s.globalAlpha = k ? 0.93 : ft((0.36 + 0.64 * R) * (0.48 + 0.64 * M) * (0.44 + L * 0.7) * (0.2 + 1.32 * d) * t.light, 0.014, 0.99)),
          s.beginPath(),
          s.moveTo(W, $));
        let ne = A + 1;
        for (; ne <= x && v[ne * 4 + 3]; ne++) s.lineTo(c + v[4 * ne] * l, h + v[4 * ne + 1] * l);
        (ne === A + 1 && !E && (s.lineTo(W + 0.1, $ + 0.1), (s.lineWidth += f)), s.stroke(), (E = !0), (A = ne > x && x < P ? x : ne));
      }
      if (P === t.t && v[P * 4 + 3] && p === t.origin) {
        let A = P * 4;
        ((s.globalAlpha = 0.94), (s.fillStyle = u ? "#ffcb71" : "#92fbff"), s.beginPath(), s.arc(c + v[A] * l, h + v[A + 1] * l, f * 2.15, 0, 7), s.fill());
      }
      i?.i === p && !r && v[4 * i.t + 3] && m.push([c + v[4 * i.t] * l, h + v[4 * i.t + 1] * l, u]);
    }
    ((Yn ??= document.createElement("canvas")),
      Yn.width !== Math.ceil(a / 3) && (Yn.width = Math.ceil(a / 3)),
      Yn.height !== Math.ceil(o / 3) && (Yn.height = Math.ceil(o / 3)),
      Yn.getContext("2d").drawImage(e, 0, 0, Yn.width, Yn.height),
      (s.globalCompositeOperation = "lighter"));
    for (let v of [1.1, 5, 13]) ((s.filter = "blur(" + Math.max(1, v * f) + "px)"), (s.globalAlpha = v === 1.1 ? 0.22 : 0.12), s.drawImage(Yn, 0, 0, a, o));
    ((s.filter = "none"), (s.globalCompositeOperation = "source-over"), (s.globalAlpha = 1));
    for (let [v, p, u] of m) ((s.strokeStyle = u ? "#ffaf70" : "#68eaff"), (s.lineWidth = 1.5), s.beginPath(), s.arc(v, p, u ? 11 : 7, 0, 7), s.stroke());
  }
  var Wl = "170";
  var bf = 0,
    Gc = 1,
    wf = 2;
  var Gh = 1,
    Tf = 2,
    Qn = 3,
    Si = 0,
    rn = 1,
    jt = 2,
    yi = 0,
    Sr = 1,
    oa = 2,
    Wc = 3,
    Xc = 4,
    Af = 5,
    Vi = 100,
    Ef = 101,
    Cf = 102,
    Rf = 103,
    If = 104,
    Pf = 200,
    Lf = 201,
    Uf = 202,
    Df = 203,
    Co = 204,
    Ro = 205,
    Nf = 206,
    Ff = 207,
    Of = 208,
    zf = 209,
    Bf = 210,
    kf = 211,
    Vf = 212,
    Hf = 213,
    Gf = 214,
    Io = 0,
    Po = 1,
    Lo = 2,
    Ar = 3,
    Uo = 4,
    Do = 5,
    No = 6,
    Fo = 7,
    Wh = 0,
    Wf = 1,
    Xf = 2,
    Mi = 0,
    qf = 1,
    Yf = 2,
    Zf = 3,
    $f = 4,
    Jf = 5,
    Kf = 6,
    jf = 7;
  var Xh = 300,
    Er = 301,
    Cr = 302,
    Oo = 303,
    zo = 304,
    Ta = 306,
    Bo = 1e3,
    Wi = 1001,
    ko = 1002,
    Rn = 1003,
    Qf = 1004;
  var Us = 1005;
  var On = 1006,
    Za = 1007;
  var Xi = 1008;
  var ri = 1009,
    qh = 1010,
    Yh = 1011,
    ps = 1012,
    Xl = 1013,
    qi = 1014,
    ti = 1015,
    Ms = 1016,
    ql = 1017,
    Yl = 1018,
    Rr = 1020,
    Zh = 35902,
    $h = 1021,
    Jh = 1022,
    Cn = 1023,
    Kh = 1024,
    jh = 1025,
    br = 1026,
    Ir = 1027,
    Qh = 1028,
    Zl = 1029,
    eu = 1030,
    $l = 1031;
  var Jl = 1033,
    na = 33776,
    ia = 33777,
    ra = 33778,
    sa = 33779,
    Vo = 35840,
    Ho = 35841,
    Go = 35842,
    Wo = 35843,
    Xo = 36196,
    qo = 37492,
    Yo = 37496,
    Zo = 37808,
    $o = 37809,
    Jo = 37810,
    Ko = 37811,
    jo = 37812,
    Qo = 37813,
    el = 37814,
    tl = 37815,
    nl = 37816,
    il = 37817,
    rl = 37818,
    sl = 37819,
    al = 37820,
    ol = 37821,
    aa = 36492,
    ll = 36494,
    cl = 36495,
    tu = 36283,
    hl = 36284,
    ul = 36285,
    fl = 36286;
  var la = 2300,
    dl = 2301,
    $a = 2302,
    qc = 2400,
    Yc = 2401,
    Zc = 2402;
  var ed = 3200,
    td = 3201;
  var nd = 0,
    id = 1,
    _i = "",
    xn = "srgb",
    Dr = "srgb-linear",
    Aa = "linear",
    lt = "srgb";
  var ar = 7680;
  var $c = 519,
    rd = 512,
    sd = 513,
    ad = 514,
    nu = 515,
    od = 516,
    ld = 517,
    cd = 518,
    hd = 519,
    Jc = 35044,
    Nr = 35048;
  var Kc = "300 es",
    ni = 2e3,
    ca = 2001,
    bi = class {
      addEventListener(e, t) {
        this._listeners === void 0 && (this._listeners = {});
        let i = this._listeners;
        (i[e] === void 0 && (i[e] = []), i[e].indexOf(t) === -1 && i[e].push(t));
      }
      hasEventListener(e, t) {
        if (this._listeners === void 0) return !1;
        let i = this._listeners;
        return i[e] !== void 0 && i[e].indexOf(t) !== -1;
      }
      removeEventListener(e, t) {
        if (this._listeners === void 0) return;
        let r = this._listeners[e];
        if (r !== void 0) {
          let s = r.indexOf(t);
          s !== -1 && r.splice(s, 1);
        }
      }
      dispatchEvent(e) {
        if (this._listeners === void 0) return;
        let i = this._listeners[e.type];
        if (i !== void 0) {
          e.target = this;
          let r = i.slice(0);
          for (let s = 0, a = r.length; s < a; s++) r[s].call(this, e);
          e.target = null;
        }
      }
    },
    Yt = [
      "00",
      "01",
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "08",
      "09",
      "0a",
      "0b",
      "0c",
      "0d",
      "0e",
      "0f",
      "10",
      "11",
      "12",
      "13",
      "14",
      "15",
      "16",
      "17",
      "18",
      "19",
      "1a",
      "1b",
      "1c",
      "1d",
      "1e",
      "1f",
      "20",
      "21",
      "22",
      "23",
      "24",
      "25",
      "26",
      "27",
      "28",
      "29",
      "2a",
      "2b",
      "2c",
      "2d",
      "2e",
      "2f",
      "30",
      "31",
      "32",
      "33",
      "34",
      "35",
      "36",
      "37",
      "38",
      "39",
      "3a",
      "3b",
      "3c",
      "3d",
      "3e",
      "3f",
      "40",
      "41",
      "42",
      "43",
      "44",
      "45",
      "46",
      "47",
      "48",
      "49",
      "4a",
      "4b",
      "4c",
      "4d",
      "4e",
      "4f",
      "50",
      "51",
      "52",
      "53",
      "54",
      "55",
      "56",
      "57",
      "58",
      "59",
      "5a",
      "5b",
      "5c",
      "5d",
      "5e",
      "5f",
      "60",
      "61",
      "62",
      "63",
      "64",
      "65",
      "66",
      "67",
      "68",
      "69",
      "6a",
      "6b",
      "6c",
      "6d",
      "6e",
      "6f",
      "70",
      "71",
      "72",
      "73",
      "74",
      "75",
      "76",
      "77",
      "78",
      "79",
      "7a",
      "7b",
      "7c",
      "7d",
      "7e",
      "7f",
      "80",
      "81",
      "82",
      "83",
      "84",
      "85",
      "86",
      "87",
      "88",
      "89",
      "8a",
      "8b",
      "8c",
      "8d",
      "8e",
      "8f",
      "90",
      "91",
      "92",
      "93",
      "94",
      "95",
      "96",
      "97",
      "98",
      "99",
      "9a",
      "9b",
      "9c",
      "9d",
      "9e",
      "9f",
      "a0",
      "a1",
      "a2",
      "a3",
      "a4",
      "a5",
      "a6",
      "a7",
      "a8",
      "a9",
      "aa",
      "ab",
      "ac",
      "ad",
      "ae",
      "af",
      "b0",
      "b1",
      "b2",
      "b3",
      "b4",
      "b5",
      "b6",
      "b7",
      "b8",
      "b9",
      "ba",
      "bb",
      "bc",
      "bd",
      "be",
      "bf",
      "c0",
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "c6",
      "c7",
      "c8",
      "c9",
      "ca",
      "cb",
      "cc",
      "cd",
      "ce",
      "cf",
      "d0",
      "d1",
      "d2",
      "d3",
      "d4",
      "d5",
      "d6",
      "d7",
      "d8",
      "d9",
      "da",
      "db",
      "dc",
      "dd",
      "de",
      "df",
      "e0",
      "e1",
      "e2",
      "e3",
      "e4",
      "e5",
      "e6",
      "e7",
      "e8",
      "e9",
      "ea",
      "eb",
      "ec",
      "ed",
      "ee",
      "ef",
      "f0",
      "f1",
      "f2",
      "f3",
      "f4",
      "f5",
      "f6",
      "f7",
      "f8",
      "f9",
      "fa",
      "fb",
      "fc",
      "fd",
      "fe",
      "ff",
    ];
  var Ja = Math.PI / 180,
    pl = 180 / Math.PI;
  function Ss() {
    let n = (Math.random() * 4294967295) | 0,
      e = (Math.random() * 4294967295) | 0,
      t = (Math.random() * 4294967295) | 0,
      i = (Math.random() * 4294967295) | 0;
    return (
      Yt[n & 255] +
      Yt[(n >> 8) & 255] +
      Yt[(n >> 16) & 255] +
      Yt[(n >> 24) & 255] +
      "-" +
      Yt[e & 255] +
      Yt[(e >> 8) & 255] +
      "-" +
      Yt[((e >> 16) & 15) | 64] +
      Yt[(e >> 24) & 255] +
      "-" +
      Yt[(t & 63) | 128] +
      Yt[(t >> 8) & 255] +
      "-" +
      Yt[(t >> 16) & 255] +
      Yt[(t >> 24) & 255] +
      Yt[i & 255] +
      Yt[(i >> 8) & 255] +
      Yt[(i >> 16) & 255] +
      Yt[(i >> 24) & 255]
    ).toLowerCase();
  }
  function kt(n, e, t) {
    return Math.max(e, Math.min(t, n));
  }
  function ud(n, e) {
    return ((n % e) + e) % e;
  }
  function Ka(n, e, t) {
    return (1 - t) * n + t * e;
  }
  function as(n, e) {
    switch (e.constructor) {
      case Float32Array:
        return n;
      case Uint32Array:
        return n / 4294967295;
      case Uint16Array:
        return n / 65535;
      case Uint8Array:
        return n / 255;
      case Int32Array:
        return Math.max(n / 2147483647, -1);
      case Int16Array:
        return Math.max(n / 32767, -1);
      case Int8Array:
        return Math.max(n / 127, -1);
      default:
        throw new Error("Invalid component type.");
    }
  }
  function nn(n, e) {
    switch (e.constructor) {
      case Float32Array:
        return n;
      case Uint32Array:
        return Math.round(n * 4294967295);
      case Uint16Array:
        return Math.round(n * 65535);
      case Uint8Array:
        return Math.round(n * 255);
      case Int32Array:
        return Math.round(n * 2147483647);
      case Int16Array:
        return Math.round(n * 32767);
      case Int8Array:
        return Math.round(n * 127);
      default:
        throw new Error("Invalid component type.");
    }
  }
  var st = class n {
      constructor(e = 0, t = 0) {
        ((n.prototype.isVector2 = !0), (this.x = e), (this.y = t));
      }
      get width() {
        return this.x;
      }
      set width(e) {
        this.x = e;
      }
      get height() {
        return this.y;
      }
      set height(e) {
        this.y = e;
      }
      set(e, t) {
        return ((this.x = e), (this.y = t), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), this);
      }
      divide(e) {
        return ((this.x /= e.x), (this.y /= e.y), this);
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      applyMatrix3(e) {
        let t = this.x,
          i = this.y,
          r = e.elements;
        return ((this.x = r[0] * t + r[3] * i + r[6]), (this.y = r[1] * t + r[4] * i + r[7]), this);
      }
      min(e) {
        return ((this.x = Math.min(this.x, e.x)), (this.y = Math.min(this.y, e.y)), this);
      }
      max(e) {
        return ((this.x = Math.max(this.x, e.x)), (this.y = Math.max(this.y, e.y)), this);
      }
      clamp(e, t) {
        return ((this.x = Math.max(e.x, Math.min(t.x, this.x))), (this.y = Math.max(e.y, Math.min(t.y, this.y))), this);
      }
      clampScalar(e, t) {
        return ((this.x = Math.max(e, Math.min(t, this.x))), (this.y = Math.max(e, Math.min(t, this.y))), this);
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return ((this.x = Math.floor(this.x)), (this.y = Math.floor(this.y)), this);
      }
      ceil() {
        return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), this);
      }
      round() {
        return ((this.x = Math.round(this.x)), (this.y = Math.round(this.y)), this);
      }
      roundToZero() {
        return ((this.x = Math.trunc(this.x)), (this.y = Math.trunc(this.y)), this);
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y;
      }
      cross(e) {
        return this.x * e.y - this.y * e.x;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      angle() {
        return Math.atan2(-this.y, -this.x) + Math.PI;
      }
      angleTo(e) {
        let t = Math.sqrt(this.lengthSq() * e.lengthSq());
        if (t === 0) return Math.PI / 2;
        let i = this.dot(e) / t;
        return Math.acos(kt(i, -1, 1));
      }
      distanceTo(e) {
        return Math.sqrt(this.distanceToSquared(e));
      }
      distanceToSquared(e) {
        let t = this.x - e.x,
          i = this.y - e.y;
        return t * t + i * i;
      }
      manhattanDistanceTo(e) {
        return Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return ((this.x += (e.x - this.x) * t), (this.y += (e.y - this.y) * t), this);
      }
      lerpVectors(e, t, i) {
        return ((this.x = e.x + (t.x - e.x) * i), (this.y = e.y + (t.y - e.y) * i), this);
      }
      equals(e) {
        return e.x === this.x && e.y === this.y;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), this);
      }
      rotateAround(e, t) {
        let i = Math.cos(t),
          r = Math.sin(t),
          s = this.x - e.x,
          a = this.y - e.y;
        return ((this.x = s * i - a * r + e.x), (this.y = s * r + a * i + e.y), this);
      }
      random() {
        return ((this.x = Math.random()), (this.y = Math.random()), this);
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y);
      }
    },
    Ye = class n {
      constructor(e, t, i, r, s, a, o, l, c) {
        ((n.prototype.isMatrix3 = !0), (this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]), e !== void 0 && this.set(e, t, i, r, s, a, o, l, c));
      }
      set(e, t, i, r, s, a, o, l, c) {
        let h = this.elements;
        return ((h[0] = e), (h[1] = r), (h[2] = o), (h[3] = t), (h[4] = s), (h[5] = l), (h[6] = i), (h[7] = a), (h[8] = c), this);
      }
      identity() {
        return (this.set(1, 0, 0, 0, 1, 0, 0, 0, 1), this);
      }
      copy(e) {
        let t = this.elements,
          i = e.elements;
        return ((t[0] = i[0]), (t[1] = i[1]), (t[2] = i[2]), (t[3] = i[3]), (t[4] = i[4]), (t[5] = i[5]), (t[6] = i[6]), (t[7] = i[7]), (t[8] = i[8]), this);
      }
      extractBasis(e, t, i) {
        return (e.setFromMatrix3Column(this, 0), t.setFromMatrix3Column(this, 1), i.setFromMatrix3Column(this, 2), this);
      }
      setFromMatrix4(e) {
        let t = e.elements;
        return (this.set(t[0], t[4], t[8], t[1], t[5], t[9], t[2], t[6], t[10]), this);
      }
      multiply(e) {
        return this.multiplyMatrices(this, e);
      }
      premultiply(e) {
        return this.multiplyMatrices(e, this);
      }
      multiplyMatrices(e, t) {
        let i = e.elements,
          r = t.elements,
          s = this.elements,
          a = i[0],
          o = i[3],
          l = i[6],
          c = i[1],
          h = i[4],
          f = i[7],
          d = i[2],
          m = i[5],
          g = i[8],
          v = r[0],
          p = r[3],
          u = r[6],
          S = r[1],
          b = r[4],
          y = r[7],
          P = r[2],
          E = r[5],
          A = r[8];
        return (
          (s[0] = a * v + o * S + l * P),
          (s[3] = a * p + o * b + l * E),
          (s[6] = a * u + o * y + l * A),
          (s[1] = c * v + h * S + f * P),
          (s[4] = c * p + h * b + f * E),
          (s[7] = c * u + h * y + f * A),
          (s[2] = d * v + m * S + g * P),
          (s[5] = d * p + m * b + g * E),
          (s[8] = d * u + m * y + g * A),
          this
        );
      }
      multiplyScalar(e) {
        let t = this.elements;
        return ((t[0] *= e), (t[3] *= e), (t[6] *= e), (t[1] *= e), (t[4] *= e), (t[7] *= e), (t[2] *= e), (t[5] *= e), (t[8] *= e), this);
      }
      determinant() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          r = e[2],
          s = e[3],
          a = e[4],
          o = e[5],
          l = e[6],
          c = e[7],
          h = e[8];
        return t * a * h - t * o * c - i * s * h + i * o * l + r * s * c - r * a * l;
      }
      invert() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          r = e[2],
          s = e[3],
          a = e[4],
          o = e[5],
          l = e[6],
          c = e[7],
          h = e[8],
          f = h * a - o * c,
          d = o * l - h * s,
          m = c * s - a * l,
          g = t * f + i * d + r * m;
        if (g === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
        let v = 1 / g;
        return (
          (e[0] = f * v),
          (e[1] = (r * c - h * i) * v),
          (e[2] = (o * i - r * a) * v),
          (e[3] = d * v),
          (e[4] = (h * t - r * l) * v),
          (e[5] = (r * s - o * t) * v),
          (e[6] = m * v),
          (e[7] = (i * l - c * t) * v),
          (e[8] = (a * t - i * s) * v),
          this
        );
      }
      transpose() {
        let e,
          t = this.elements;
        return ((e = t[1]), (t[1] = t[3]), (t[3] = e), (e = t[2]), (t[2] = t[6]), (t[6] = e), (e = t[5]), (t[5] = t[7]), (t[7] = e), this);
      }
      getNormalMatrix(e) {
        return this.setFromMatrix4(e).invert().transpose();
      }
      transposeIntoArray(e) {
        let t = this.elements;
        return ((e[0] = t[0]), (e[1] = t[3]), (e[2] = t[6]), (e[3] = t[1]), (e[4] = t[4]), (e[5] = t[7]), (e[6] = t[2]), (e[7] = t[5]), (e[8] = t[8]), this);
      }
      setUvTransform(e, t, i, r, s, a, o) {
        let l = Math.cos(s),
          c = Math.sin(s);
        return (this.set(i * l, i * c, -i * (l * a + c * o) + a + e, -r * c, r * l, -r * (-c * a + l * o) + o + t, 0, 0, 1), this);
      }
      scale(e, t) {
        return (this.premultiply(ja.makeScale(e, t)), this);
      }
      rotate(e) {
        return (this.premultiply(ja.makeRotation(-e)), this);
      }
      translate(e, t) {
        return (this.premultiply(ja.makeTranslation(e, t)), this);
      }
      makeTranslation(e, t) {
        return (e.isVector2 ? this.set(1, 0, e.x, 0, 1, e.y, 0, 0, 1) : this.set(1, 0, e, 0, 1, t, 0, 0, 1), this);
      }
      makeRotation(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, -i, 0, i, t, 0, 0, 0, 1), this);
      }
      makeScale(e, t) {
        return (this.set(e, 0, 0, 0, t, 0, 0, 0, 1), this);
      }
      equals(e) {
        let t = this.elements,
          i = e.elements;
        for (let r = 0; r < 9; r++) if (t[r] !== i[r]) return !1;
        return !0;
      }
      fromArray(e, t = 0) {
        for (let i = 0; i < 9; i++) this.elements[i] = e[i + t];
        return this;
      }
      toArray(e = [], t = 0) {
        let i = this.elements;
        return (
          (e[t] = i[0]),
          (e[t + 1] = i[1]),
          (e[t + 2] = i[2]),
          (e[t + 3] = i[3]),
          (e[t + 4] = i[4]),
          (e[t + 5] = i[5]),
          (e[t + 6] = i[6]),
          (e[t + 7] = i[7]),
          (e[t + 8] = i[8]),
          e
        );
      }
      clone() {
        return new this.constructor().fromArray(this.elements);
      }
    },
    ja = new Ye();
  function iu(n) {
    for (let e = n.length - 1; e >= 0; --e) if (n[e] >= 65535) return !0;
    return !1;
  }
  function ms(n) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", n);
  }
  function fd() {
    let n = ms("canvas");
    return ((n.style.display = "block"), n);
  }
  var jc = {};
  function us(n) {
    n in jc || ((jc[n] = !0), console.warn(n));
  }
  function dd(n, e, t) {
    return new Promise(function (i, r) {
      function s() {
        switch (n.clientWaitSync(e, n.SYNC_FLUSH_COMMANDS_BIT, 0)) {
          case n.WAIT_FAILED:
            r();
            break;
          case n.TIMEOUT_EXPIRED:
            setTimeout(s, t);
            break;
          default:
            i();
        }
      }
      setTimeout(s, t);
    });
  }
  function pd(n) {
    let e = n.elements;
    ((e[2] = 0.5 * e[2] + 0.5 * e[3]), (e[6] = 0.5 * e[6] + 0.5 * e[7]), (e[10] = 0.5 * e[10] + 0.5 * e[11]), (e[14] = 0.5 * e[14] + 0.5 * e[15]));
  }
  function md(n) {
    let e = n.elements;
    e[11] === -1 ? ((e[10] = -e[10] - 1), (e[14] = -e[14])) : ((e[10] = -e[10]), (e[14] = -e[14] + 1));
  }
  var Je = {
    enabled: !0,
    workingColorSpace: Dr,
    spaces: {},
    convert: function (n, e, t) {
      return (
        this.enabled === !1 ||
          e === t ||
          !e ||
          !t ||
          (this.spaces[e].transfer === lt && ((n.r = ii(n.r)), (n.g = ii(n.g)), (n.b = ii(n.b))),
          this.spaces[e].primaries !== this.spaces[t].primaries && (n.applyMatrix3(this.spaces[e].toXYZ), n.applyMatrix3(this.spaces[t].fromXYZ)),
          this.spaces[t].transfer === lt && ((n.r = wr(n.r)), (n.g = wr(n.g)), (n.b = wr(n.b)))),
        n
      );
    },
    fromWorkingColorSpace: function (n, e) {
      return this.convert(n, this.workingColorSpace, e);
    },
    toWorkingColorSpace: function (n, e) {
      return this.convert(n, e, this.workingColorSpace);
    },
    getPrimaries: function (n) {
      return this.spaces[n].primaries;
    },
    getTransfer: function (n) {
      return n === _i ? Aa : this.spaces[n].transfer;
    },
    getLuminanceCoefficients: function (n, e = this.workingColorSpace) {
      return n.fromArray(this.spaces[e].luminanceCoefficients);
    },
    define: function (n) {
      Object.assign(this.spaces, n);
    },
    _getMatrix: function (n, e, t) {
      return n.copy(this.spaces[e].toXYZ).multiply(this.spaces[t].fromXYZ);
    },
    _getDrawingBufferColorSpace: function (n) {
      return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace;
    },
    _getUnpackColorSpace: function (n = this.workingColorSpace) {
      return this.spaces[n].workingColorSpaceConfig.unpackColorSpace;
    },
  };
  function ii(n) {
    return n < 0.04045 ? n * 0.0773993808 : Math.pow(n * 0.9478672986 + 0.0521327014, 2.4);
  }
  function wr(n) {
    return n < 0.0031308 ? n * 12.92 : 1.055 * Math.pow(n, 0.41666) - 0.055;
  }
  var Qc = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06],
    eh = [0.2126, 0.7152, 0.0722],
    th = [0.3127, 0.329],
    nh = new Ye().set(0.4123908, 0.3575843, 0.1804808, 0.212639, 0.7151687, 0.0721923, 0.0193308, 0.1191948, 0.9505322),
    ih = new Ye().set(3.2409699, -1.5373832, -0.4986108, -0.9692436, 1.8759675, 0.0415551, 0.0556301, -0.203977, 1.0569715);
  Je.define({
    [Dr]: {
      primaries: Qc,
      whitePoint: th,
      transfer: Aa,
      toXYZ: nh,
      fromXYZ: ih,
      luminanceCoefficients: eh,
      workingColorSpaceConfig: { unpackColorSpace: xn },
      outputColorSpaceConfig: { drawingBufferColorSpace: xn },
    },
    [xn]: {
      primaries: Qc,
      whitePoint: th,
      transfer: lt,
      toXYZ: nh,
      fromXYZ: ih,
      luminanceCoefficients: eh,
      outputColorSpaceConfig: { drawingBufferColorSpace: xn },
    },
  });
  var or,
    ml = class {
      static getDataURL(e) {
        if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u") return e.src;
        let t;
        if (e instanceof HTMLCanvasElement) t = e;
        else {
          (or === void 0 && (or = ms("canvas")), (or.width = e.width), (or.height = e.height));
          let i = or.getContext("2d");
          (e instanceof ImageData ? i.putImageData(e, 0, 0) : i.drawImage(e, 0, 0, e.width, e.height), (t = or));
        }
        return t.width > 2048 || t.height > 2048
          ? (console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons", e), t.toDataURL("image/jpeg", 0.6))
          : t.toDataURL("image/png");
      }
      static sRGBToLinear(e) {
        if (
          (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement) ||
          (typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement) ||
          (typeof ImageBitmap < "u" && e instanceof ImageBitmap)
        ) {
          let t = ms("canvas");
          ((t.width = e.width), (t.height = e.height));
          let i = t.getContext("2d");
          i.drawImage(e, 0, 0, e.width, e.height);
          let r = i.getImageData(0, 0, e.width, e.height),
            s = r.data;
          for (let a = 0; a < s.length; a++) s[a] = ii(s[a] / 255) * 255;
          return (i.putImageData(r, 0, 0), t);
        } else if (e.data) {
          let t = e.data.slice(0);
          for (let i = 0; i < t.length; i++)
            t instanceof Uint8Array || t instanceof Uint8ClampedArray ? (t[i] = Math.floor(ii(t[i] / 255) * 255)) : (t[i] = ii(t[i]));
          return { data: t, width: e.width, height: e.height };
        } else return (console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."), e);
      }
    },
    gd = 0,
    ha = class {
      constructor(e = null) {
        ((this.isSource = !0),
          Object.defineProperty(this, "id", { value: gd++ }),
          (this.uuid = Ss()),
          (this.data = e),
          (this.dataReady = !0),
          (this.version = 0));
      }
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        if (!t && e.images[this.uuid] !== void 0) return e.images[this.uuid];
        let i = { uuid: this.uuid, url: "" },
          r = this.data;
        if (r !== null) {
          let s;
          if (Array.isArray(r)) {
            s = [];
            for (let a = 0, o = r.length; a < o; a++) r[a].isDataTexture ? s.push(Qa(r[a].image)) : s.push(Qa(r[a]));
          } else s = Qa(r);
          i.url = s;
        }
        return (t || (e.images[this.uuid] = i), i);
      }
    };
  function Qa(n) {
    return (typeof HTMLImageElement < "u" && n instanceof HTMLImageElement) ||
      (typeof HTMLCanvasElement < "u" && n instanceof HTMLCanvasElement) ||
      (typeof ImageBitmap < "u" && n instanceof ImageBitmap)
      ? ml.getDataURL(n)
      : n.data
        ? { data: Array.from(n.data), width: n.width, height: n.height, type: n.data.constructor.name }
        : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
  }
  var vd = 0,
    un = class n extends bi {
      constructor(e = n.DEFAULT_IMAGE, t = n.DEFAULT_MAPPING, i = Wi, r = Wi, s = On, a = Xi, o = Cn, l = ri, c = n.DEFAULT_ANISOTROPY, h = _i) {
        (super(),
          (this.isTexture = !0),
          Object.defineProperty(this, "id", { value: vd++ }),
          (this.uuid = Ss()),
          (this.name = ""),
          (this.source = new ha(e)),
          (this.mipmaps = []),
          (this.mapping = t),
          (this.channel = 0),
          (this.wrapS = i),
          (this.wrapT = r),
          (this.magFilter = s),
          (this.minFilter = a),
          (this.anisotropy = c),
          (this.format = o),
          (this.internalFormat = null),
          (this.type = l),
          (this.offset = new st(0, 0)),
          (this.repeat = new st(1, 1)),
          (this.center = new st(0, 0)),
          (this.rotation = 0),
          (this.matrixAutoUpdate = !0),
          (this.matrix = new Ye()),
          (this.generateMipmaps = !0),
          (this.premultiplyAlpha = !1),
          (this.flipY = !0),
          (this.unpackAlignment = 4),
          (this.colorSpace = h),
          (this.userData = {}),
          (this.version = 0),
          (this.onUpdate = null),
          (this.isRenderTargetTexture = !1),
          (this.pmremVersion = 0));
      }
      get image() {
        return this.source.data;
      }
      set image(e = null) {
        this.source.data = e;
      }
      updateMatrix() {
        this.matrix.setUvTransform(this.offset.x, this.offset.y, this.repeat.x, this.repeat.y, this.rotation, this.center.x, this.center.y);
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (
          (this.name = e.name),
          (this.source = e.source),
          (this.mipmaps = e.mipmaps.slice(0)),
          (this.mapping = e.mapping),
          (this.channel = e.channel),
          (this.wrapS = e.wrapS),
          (this.wrapT = e.wrapT),
          (this.magFilter = e.magFilter),
          (this.minFilter = e.minFilter),
          (this.anisotropy = e.anisotropy),
          (this.format = e.format),
          (this.internalFormat = e.internalFormat),
          (this.type = e.type),
          this.offset.copy(e.offset),
          this.repeat.copy(e.repeat),
          this.center.copy(e.center),
          (this.rotation = e.rotation),
          (this.matrixAutoUpdate = e.matrixAutoUpdate),
          this.matrix.copy(e.matrix),
          (this.generateMipmaps = e.generateMipmaps),
          (this.premultiplyAlpha = e.premultiplyAlpha),
          (this.flipY = e.flipY),
          (this.unpackAlignment = e.unpackAlignment),
          (this.colorSpace = e.colorSpace),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          (this.needsUpdate = !0),
          this
        );
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        if (!t && e.textures[this.uuid] !== void 0) return e.textures[this.uuid];
        let i = {
          metadata: { version: 4.6, type: "Texture", generator: "Texture.toJSON" },
          uuid: this.uuid,
          name: this.name,
          image: this.source.toJSON(e).uuid,
          mapping: this.mapping,
          channel: this.channel,
          repeat: [this.repeat.x, this.repeat.y],
          offset: [this.offset.x, this.offset.y],
          center: [this.center.x, this.center.y],
          rotation: this.rotation,
          wrap: [this.wrapS, this.wrapT],
          format: this.format,
          internalFormat: this.internalFormat,
          type: this.type,
          colorSpace: this.colorSpace,
          minFilter: this.minFilter,
          magFilter: this.magFilter,
          anisotropy: this.anisotropy,
          flipY: this.flipY,
          generateMipmaps: this.generateMipmaps,
          premultiplyAlpha: this.premultiplyAlpha,
          unpackAlignment: this.unpackAlignment,
        };
        return (Object.keys(this.userData).length > 0 && (i.userData = this.userData), t || (e.textures[this.uuid] = i), i);
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
      transformUv(e) {
        if (this.mapping !== Xh) return e;
        if ((e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1))
          switch (this.wrapS) {
            case Bo:
              e.x = e.x - Math.floor(e.x);
              break;
            case Wi:
              e.x = e.x < 0 ? 0 : 1;
              break;
            case ko:
              Math.abs(Math.floor(e.x) % 2) === 1 ? (e.x = Math.ceil(e.x) - e.x) : (e.x = e.x - Math.floor(e.x));
              break;
          }
        if (e.y < 0 || e.y > 1)
          switch (this.wrapT) {
            case Bo:
              e.y = e.y - Math.floor(e.y);
              break;
            case Wi:
              e.y = e.y < 0 ? 0 : 1;
              break;
            case ko:
              Math.abs(Math.floor(e.y) % 2) === 1 ? (e.y = Math.ceil(e.y) - e.y) : (e.y = e.y - Math.floor(e.y));
              break;
          }
        return (this.flipY && (e.y = 1 - e.y), e);
      }
      set needsUpdate(e) {
        e === !0 && (this.version++, (this.source.needsUpdate = !0));
      }
      set needsPMREMUpdate(e) {
        e === !0 && this.pmremVersion++;
      }
    };
  un.DEFAULT_IMAGE = null;
  un.DEFAULT_MAPPING = Xh;
  un.DEFAULT_ANISOTROPY = 1;
  var yt = class n {
      constructor(e = 0, t = 0, i = 0, r = 1) {
        ((n.prototype.isVector4 = !0), (this.x = e), (this.y = t), (this.z = i), (this.w = r));
      }
      get width() {
        return this.z;
      }
      set width(e) {
        this.z = e;
      }
      get height() {
        return this.w;
      }
      set height(e) {
        this.w = e;
      }
      set(e, t, i, r) {
        return ((this.x = e), (this.y = t), (this.z = i), (this.w = r), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), (this.z = e), (this.w = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setZ(e) {
        return ((this.z = e), this);
      }
      setW(e) {
        return ((this.w = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          case 2:
            this.z = t;
            break;
          case 3:
            this.w = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          case 2:
            return this.z;
          case 3:
            return this.w;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y, this.z, this.w);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), (this.z = e.z), (this.w = e.w !== void 0 ? e.w : 1), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), (this.z += e.z), (this.w += e.w), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), (this.z += e), (this.w += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), (this.z = e.z + t.z), (this.w = e.w + t.w), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), (this.z += e.z * t), (this.w += e.w * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), (this.z -= e.z), (this.w -= e.w), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), (this.z -= e), (this.w -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), (this.z = e.z - t.z), (this.w = e.w - t.w), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), (this.z *= e.z), (this.w *= e.w), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), (this.z *= e), (this.w *= e), this);
      }
      applyMatrix4(e) {
        let t = this.x,
          i = this.y,
          r = this.z,
          s = this.w,
          a = e.elements;
        return (
          (this.x = a[0] * t + a[4] * i + a[8] * r + a[12] * s),
          (this.y = a[1] * t + a[5] * i + a[9] * r + a[13] * s),
          (this.z = a[2] * t + a[6] * i + a[10] * r + a[14] * s),
          (this.w = a[3] * t + a[7] * i + a[11] * r + a[15] * s),
          this
        );
      }
      divide(e) {
        return ((this.x /= e.x), (this.y /= e.y), (this.z /= e.z), (this.w /= e.w), this);
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      setAxisAngleFromQuaternion(e) {
        this.w = 2 * Math.acos(e.w);
        let t = Math.sqrt(1 - e.w * e.w);
        return (t < 1e-4 ? ((this.x = 1), (this.y = 0), (this.z = 0)) : ((this.x = e.x / t), (this.y = e.y / t), (this.z = e.z / t)), this);
      }
      setAxisAngleFromRotationMatrix(e) {
        let t,
          i,
          r,
          s,
          l = e.elements,
          c = l[0],
          h = l[4],
          f = l[8],
          d = l[1],
          m = l[5],
          g = l[9],
          v = l[2],
          p = l[6],
          u = l[10];
        if (Math.abs(h - d) < 0.01 && Math.abs(f - v) < 0.01 && Math.abs(g - p) < 0.01) {
          if (Math.abs(h + d) < 0.1 && Math.abs(f + v) < 0.1 && Math.abs(g + p) < 0.1 && Math.abs(c + m + u - 3) < 0.1) return (this.set(1, 0, 0, 0), this);
          t = Math.PI;
          let b = (c + 1) / 2,
            y = (m + 1) / 2,
            P = (u + 1) / 2,
            E = (h + d) / 4,
            A = (f + v) / 4,
            I = (g + p) / 4;
          return (
            b > y && b > P
              ? b < 0.01
                ? ((i = 0), (r = 0.707106781), (s = 0.707106781))
                : ((i = Math.sqrt(b)), (r = E / i), (s = A / i))
              : y > P
                ? y < 0.01
                  ? ((i = 0.707106781), (r = 0), (s = 0.707106781))
                  : ((r = Math.sqrt(y)), (i = E / r), (s = I / r))
                : P < 0.01
                  ? ((i = 0.707106781), (r = 0.707106781), (s = 0))
                  : ((s = Math.sqrt(P)), (i = A / s), (r = I / s)),
            this.set(i, r, s, t),
            this
          );
        }
        let S = Math.sqrt((p - g) * (p - g) + (f - v) * (f - v) + (d - h) * (d - h));
        return (
          Math.abs(S) < 0.001 && (S = 1),
          (this.x = (p - g) / S),
          (this.y = (f - v) / S),
          (this.z = (d - h) / S),
          (this.w = Math.acos((c + m + u - 1) / 2)),
          this
        );
      }
      setFromMatrixPosition(e) {
        let t = e.elements;
        return ((this.x = t[12]), (this.y = t[13]), (this.z = t[14]), (this.w = t[15]), this);
      }
      min(e) {
        return ((this.x = Math.min(this.x, e.x)), (this.y = Math.min(this.y, e.y)), (this.z = Math.min(this.z, e.z)), (this.w = Math.min(this.w, e.w)), this);
      }
      max(e) {
        return ((this.x = Math.max(this.x, e.x)), (this.y = Math.max(this.y, e.y)), (this.z = Math.max(this.z, e.z)), (this.w = Math.max(this.w, e.w)), this);
      }
      clamp(e, t) {
        return (
          (this.x = Math.max(e.x, Math.min(t.x, this.x))),
          (this.y = Math.max(e.y, Math.min(t.y, this.y))),
          (this.z = Math.max(e.z, Math.min(t.z, this.z))),
          (this.w = Math.max(e.w, Math.min(t.w, this.w))),
          this
        );
      }
      clampScalar(e, t) {
        return (
          (this.x = Math.max(e, Math.min(t, this.x))),
          (this.y = Math.max(e, Math.min(t, this.y))),
          (this.z = Math.max(e, Math.min(t, this.z))),
          (this.w = Math.max(e, Math.min(t, this.w))),
          this
        );
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return ((this.x = Math.floor(this.x)), (this.y = Math.floor(this.y)), (this.z = Math.floor(this.z)), (this.w = Math.floor(this.w)), this);
      }
      ceil() {
        return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), (this.z = Math.ceil(this.z)), (this.w = Math.ceil(this.w)), this);
      }
      round() {
        return ((this.x = Math.round(this.x)), (this.y = Math.round(this.y)), (this.z = Math.round(this.z)), (this.w = Math.round(this.w)), this);
      }
      roundToZero() {
        return ((this.x = Math.trunc(this.x)), (this.y = Math.trunc(this.y)), (this.z = Math.trunc(this.z)), (this.w = Math.trunc(this.w)), this);
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), (this.w = -this.w), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return ((this.x += (e.x - this.x) * t), (this.y += (e.y - this.y) * t), (this.z += (e.z - this.z) * t), (this.w += (e.w - this.w) * t), this);
      }
      lerpVectors(e, t, i) {
        return ((this.x = e.x + (t.x - e.x) * i), (this.y = e.y + (t.y - e.y) * i), (this.z = e.z + (t.z - e.z) * i), (this.w = e.w + (t.w - e.w) * i), this);
      }
      equals(e) {
        return e.x === this.x && e.y === this.y && e.z === this.z && e.w === this.w;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), (this.z = e[t + 2]), (this.w = e[t + 3]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), (e[t + 2] = this.z), (e[t + 3] = this.w), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), (this.z = e.getZ(t)), (this.w = e.getW(t)), this);
      }
      random() {
        return ((this.x = Math.random()), (this.y = Math.random()), (this.z = Math.random()), (this.w = Math.random()), this);
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y, yield this.z, yield this.w);
      }
    },
    gl = class extends bi {
      constructor(e = 1, t = 1, i = {}) {
        (super(),
          (this.isRenderTarget = !0),
          (this.width = e),
          (this.height = t),
          (this.depth = 1),
          (this.scissor = new yt(0, 0, e, t)),
          (this.scissorTest = !1),
          (this.viewport = new yt(0, 0, e, t)));
        let r = { width: e, height: t, depth: 1 };
        i = Object.assign(
          {
            generateMipmaps: !1,
            internalFormat: null,
            minFilter: On,
            depthBuffer: !0,
            stencilBuffer: !1,
            resolveDepthBuffer: !0,
            resolveStencilBuffer: !0,
            depthTexture: null,
            samples: 0,
            count: 1,
          },
          i,
        );
        let s = new un(r, i.mapping, i.wrapS, i.wrapT, i.magFilter, i.minFilter, i.format, i.type, i.anisotropy, i.colorSpace);
        ((s.flipY = !1), (s.generateMipmaps = i.generateMipmaps), (s.internalFormat = i.internalFormat), (this.textures = []));
        let a = i.count;
        for (let o = 0; o < a; o++) ((this.textures[o] = s.clone()), (this.textures[o].isRenderTargetTexture = !0));
        ((this.depthBuffer = i.depthBuffer),
          (this.stencilBuffer = i.stencilBuffer),
          (this.resolveDepthBuffer = i.resolveDepthBuffer),
          (this.resolveStencilBuffer = i.resolveStencilBuffer),
          (this.depthTexture = i.depthTexture),
          (this.samples = i.samples));
      }
      get texture() {
        return this.textures[0];
      }
      set texture(e) {
        this.textures[0] = e;
      }
      setSize(e, t, i = 1) {
        if (this.width !== e || this.height !== t || this.depth !== i) {
          ((this.width = e), (this.height = t), (this.depth = i));
          for (let r = 0, s = this.textures.length; r < s; r++)
            ((this.textures[r].image.width = e), (this.textures[r].image.height = t), (this.textures[r].image.depth = i));
          this.dispose();
        }
        (this.viewport.set(0, 0, e, t), this.scissor.set(0, 0, e, t));
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.width = e.width),
          (this.height = e.height),
          (this.depth = e.depth),
          this.scissor.copy(e.scissor),
          (this.scissorTest = e.scissorTest),
          this.viewport.copy(e.viewport),
          (this.textures.length = 0));
        for (let i = 0, r = e.textures.length; i < r; i++) ((this.textures[i] = e.textures[i].clone()), (this.textures[i].isRenderTargetTexture = !0));
        let t = Object.assign({}, e.texture.image);
        return (
          (this.texture.source = new ha(t)),
          (this.depthBuffer = e.depthBuffer),
          (this.stencilBuffer = e.stencilBuffer),
          (this.resolveDepthBuffer = e.resolveDepthBuffer),
          (this.resolveStencilBuffer = e.resolveStencilBuffer),
          e.depthTexture !== null && (this.depthTexture = e.depthTexture.clone()),
          (this.samples = e.samples),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
    },
    si = class extends gl {
      constructor(e = 1, t = 1, i = {}) {
        (super(e, t, i), (this.isWebGLRenderTarget = !0));
      }
    },
    ua = class extends un {
      constructor(e = null, t = 1, i = 1, r = 1) {
        (super(null),
          (this.isDataArrayTexture = !0),
          (this.image = { data: e, width: t, height: i, depth: r }),
          (this.magFilter = Rn),
          (this.minFilter = Rn),
          (this.wrapR = Wi),
          (this.generateMipmaps = !1),
          (this.flipY = !1),
          (this.unpackAlignment = 1),
          (this.layerUpdates = new Set()));
      }
      addLayerUpdate(e) {
        this.layerUpdates.add(e);
      }
      clearLayerUpdates() {
        this.layerUpdates.clear();
      }
    };
  var vl = class extends un {
    constructor(e = null, t = 1, i = 1, r = 1) {
      (super(null),
        (this.isData3DTexture = !0),
        (this.image = { data: e, width: t, height: i, depth: r }),
        (this.magFilter = Rn),
        (this.minFilter = Rn),
        (this.wrapR = Wi),
        (this.generateMipmaps = !1),
        (this.flipY = !1),
        (this.unpackAlignment = 1));
    }
  };
  var wi = class {
      constructor(e = 0, t = 0, i = 0, r = 1) {
        ((this.isQuaternion = !0), (this._x = e), (this._y = t), (this._z = i), (this._w = r));
      }
      static slerpFlat(e, t, i, r, s, a, o) {
        let l = i[r + 0],
          c = i[r + 1],
          h = i[r + 2],
          f = i[r + 3],
          d = s[a + 0],
          m = s[a + 1],
          g = s[a + 2],
          v = s[a + 3];
        if (o === 0) {
          ((e[t + 0] = l), (e[t + 1] = c), (e[t + 2] = h), (e[t + 3] = f));
          return;
        }
        if (o === 1) {
          ((e[t + 0] = d), (e[t + 1] = m), (e[t + 2] = g), (e[t + 3] = v));
          return;
        }
        if (f !== v || l !== d || c !== m || h !== g) {
          let p = 1 - o,
            u = l * d + c * m + h * g + f * v,
            S = u >= 0 ? 1 : -1,
            b = 1 - u * u;
          if (b > Number.EPSILON) {
            let P = Math.sqrt(b),
              E = Math.atan2(P, u * S);
            ((p = Math.sin(p * E) / P), (o = Math.sin(o * E) / P));
          }
          let y = o * S;
          if (((l = l * p + d * y), (c = c * p + m * y), (h = h * p + g * y), (f = f * p + v * y), p === 1 - o)) {
            let P = 1 / Math.sqrt(l * l + c * c + h * h + f * f);
            ((l *= P), (c *= P), (h *= P), (f *= P));
          }
        }
        ((e[t] = l), (e[t + 1] = c), (e[t + 2] = h), (e[t + 3] = f));
      }
      static multiplyQuaternionsFlat(e, t, i, r, s, a) {
        let o = i[r],
          l = i[r + 1],
          c = i[r + 2],
          h = i[r + 3],
          f = s[a],
          d = s[a + 1],
          m = s[a + 2],
          g = s[a + 3];
        return (
          (e[t] = o * g + h * f + l * m - c * d),
          (e[t + 1] = l * g + h * d + c * f - o * m),
          (e[t + 2] = c * g + h * m + o * d - l * f),
          (e[t + 3] = h * g - o * f - l * d - c * m),
          e
        );
      }
      get x() {
        return this._x;
      }
      set x(e) {
        ((this._x = e), this._onChangeCallback());
      }
      get y() {
        return this._y;
      }
      set y(e) {
        ((this._y = e), this._onChangeCallback());
      }
      get z() {
        return this._z;
      }
      set z(e) {
        ((this._z = e), this._onChangeCallback());
      }
      get w() {
        return this._w;
      }
      set w(e) {
        ((this._w = e), this._onChangeCallback());
      }
      set(e, t, i, r) {
        return ((this._x = e), (this._y = t), (this._z = i), (this._w = r), this._onChangeCallback(), this);
      }
      clone() {
        return new this.constructor(this._x, this._y, this._z, this._w);
      }
      copy(e) {
        return ((this._x = e.x), (this._y = e.y), (this._z = e.z), (this._w = e.w), this._onChangeCallback(), this);
      }
      setFromEuler(e, t = !0) {
        let i = e._x,
          r = e._y,
          s = e._z,
          a = e._order,
          o = Math.cos,
          l = Math.sin,
          c = o(i / 2),
          h = o(r / 2),
          f = o(s / 2),
          d = l(i / 2),
          m = l(r / 2),
          g = l(s / 2);
        switch (a) {
          case "XYZ":
            ((this._x = d * h * f + c * m * g), (this._y = c * m * f - d * h * g), (this._z = c * h * g + d * m * f), (this._w = c * h * f - d * m * g));
            break;
          case "YXZ":
            ((this._x = d * h * f + c * m * g), (this._y = c * m * f - d * h * g), (this._z = c * h * g - d * m * f), (this._w = c * h * f + d * m * g));
            break;
          case "ZXY":
            ((this._x = d * h * f - c * m * g), (this._y = c * m * f + d * h * g), (this._z = c * h * g + d * m * f), (this._w = c * h * f - d * m * g));
            break;
          case "ZYX":
            ((this._x = d * h * f - c * m * g), (this._y = c * m * f + d * h * g), (this._z = c * h * g - d * m * f), (this._w = c * h * f + d * m * g));
            break;
          case "YZX":
            ((this._x = d * h * f + c * m * g), (this._y = c * m * f + d * h * g), (this._z = c * h * g - d * m * f), (this._w = c * h * f - d * m * g));
            break;
          case "XZY":
            ((this._x = d * h * f - c * m * g), (this._y = c * m * f - d * h * g), (this._z = c * h * g + d * m * f), (this._w = c * h * f + d * m * g));
            break;
          default:
            console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: " + a);
        }
        return (t === !0 && this._onChangeCallback(), this);
      }
      setFromAxisAngle(e, t) {
        let i = t / 2,
          r = Math.sin(i);
        return ((this._x = e.x * r), (this._y = e.y * r), (this._z = e.z * r), (this._w = Math.cos(i)), this._onChangeCallback(), this);
      }
      setFromRotationMatrix(e) {
        let t = e.elements,
          i = t[0],
          r = t[4],
          s = t[8],
          a = t[1],
          o = t[5],
          l = t[9],
          c = t[2],
          h = t[6],
          f = t[10],
          d = i + o + f;
        if (d > 0) {
          let m = 0.5 / Math.sqrt(d + 1);
          ((this._w = 0.25 / m), (this._x = (h - l) * m), (this._y = (s - c) * m), (this._z = (a - r) * m));
        } else if (i > o && i > f) {
          let m = 2 * Math.sqrt(1 + i - o - f);
          ((this._w = (h - l) / m), (this._x = 0.25 * m), (this._y = (r + a) / m), (this._z = (s + c) / m));
        } else if (o > f) {
          let m = 2 * Math.sqrt(1 + o - i - f);
          ((this._w = (s - c) / m), (this._x = (r + a) / m), (this._y = 0.25 * m), (this._z = (l + h) / m));
        } else {
          let m = 2 * Math.sqrt(1 + f - i - o);
          ((this._w = (a - r) / m), (this._x = (s + c) / m), (this._y = (l + h) / m), (this._z = 0.25 * m));
        }
        return (this._onChangeCallback(), this);
      }
      setFromUnitVectors(e, t) {
        let i = e.dot(t) + 1;
        return (
          i < Number.EPSILON
            ? ((i = 0),
              Math.abs(e.x) > Math.abs(e.z)
                ? ((this._x = -e.y), (this._y = e.x), (this._z = 0), (this._w = i))
                : ((this._x = 0), (this._y = -e.z), (this._z = e.y), (this._w = i)))
            : ((this._x = e.y * t.z - e.z * t.y), (this._y = e.z * t.x - e.x * t.z), (this._z = e.x * t.y - e.y * t.x), (this._w = i)),
          this.normalize()
        );
      }
      angleTo(e) {
        return 2 * Math.acos(Math.abs(kt(this.dot(e), -1, 1)));
      }
      rotateTowards(e, t) {
        let i = this.angleTo(e);
        if (i === 0) return this;
        let r = Math.min(1, t / i);
        return (this.slerp(e, r), this);
      }
      identity() {
        return this.set(0, 0, 0, 1);
      }
      invert() {
        return this.conjugate();
      }
      conjugate() {
        return ((this._x *= -1), (this._y *= -1), (this._z *= -1), this._onChangeCallback(), this);
      }
      dot(e) {
        return this._x * e._x + this._y * e._y + this._z * e._z + this._w * e._w;
      }
      lengthSq() {
        return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
      }
      length() {
        return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
      }
      normalize() {
        let e = this.length();
        return (
          e === 0
            ? ((this._x = 0), (this._y = 0), (this._z = 0), (this._w = 1))
            : ((e = 1 / e), (this._x = this._x * e), (this._y = this._y * e), (this._z = this._z * e), (this._w = this._w * e)),
          this._onChangeCallback(),
          this
        );
      }
      multiply(e) {
        return this.multiplyQuaternions(this, e);
      }
      premultiply(e) {
        return this.multiplyQuaternions(e, this);
      }
      multiplyQuaternions(e, t) {
        let i = e._x,
          r = e._y,
          s = e._z,
          a = e._w,
          o = t._x,
          l = t._y,
          c = t._z,
          h = t._w;
        return (
          (this._x = i * h + a * o + r * c - s * l),
          (this._y = r * h + a * l + s * o - i * c),
          (this._z = s * h + a * c + i * l - r * o),
          (this._w = a * h - i * o - r * l - s * c),
          this._onChangeCallback(),
          this
        );
      }
      slerp(e, t) {
        if (t === 0) return this;
        if (t === 1) return this.copy(e);
        let i = this._x,
          r = this._y,
          s = this._z,
          a = this._w,
          o = a * e._w + i * e._x + r * e._y + s * e._z;
        if ((o < 0 ? ((this._w = -e._w), (this._x = -e._x), (this._y = -e._y), (this._z = -e._z), (o = -o)) : this.copy(e), o >= 1))
          return ((this._w = a), (this._x = i), (this._y = r), (this._z = s), this);
        let l = 1 - o * o;
        if (l <= Number.EPSILON) {
          let m = 1 - t;
          return (
            (this._w = m * a + t * this._w),
            (this._x = m * i + t * this._x),
            (this._y = m * r + t * this._y),
            (this._z = m * s + t * this._z),
            this.normalize(),
            this
          );
        }
        let c = Math.sqrt(l),
          h = Math.atan2(c, o),
          f = Math.sin((1 - t) * h) / c,
          d = Math.sin(t * h) / c;
        return (
          (this._w = a * f + this._w * d),
          (this._x = i * f + this._x * d),
          (this._y = r * f + this._y * d),
          (this._z = s * f + this._z * d),
          this._onChangeCallback(),
          this
        );
      }
      slerpQuaternions(e, t, i) {
        return this.copy(e).slerp(t, i);
      }
      random() {
        let e = 2 * Math.PI * Math.random(),
          t = 2 * Math.PI * Math.random(),
          i = Math.random(),
          r = Math.sqrt(1 - i),
          s = Math.sqrt(i);
        return this.set(r * Math.sin(e), r * Math.cos(e), s * Math.sin(t), s * Math.cos(t));
      }
      equals(e) {
        return e._x === this._x && e._y === this._y && e._z === this._z && e._w === this._w;
      }
      fromArray(e, t = 0) {
        return ((this._x = e[t]), (this._y = e[t + 1]), (this._z = e[t + 2]), (this._w = e[t + 3]), this._onChangeCallback(), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this._x), (e[t + 1] = this._y), (e[t + 2] = this._z), (e[t + 3] = this._w), e);
      }
      fromBufferAttribute(e, t) {
        return ((this._x = e.getX(t)), (this._y = e.getY(t)), (this._z = e.getZ(t)), (this._w = e.getW(t)), this._onChangeCallback(), this);
      }
      toJSON() {
        return this.toArray();
      }
      _onChange(e) {
        return ((this._onChangeCallback = e), this);
      }
      _onChangeCallback() {}
      *[Symbol.iterator]() {
        (yield this._x, yield this._y, yield this._z, yield this._w);
      }
    },
    G = class n {
      constructor(e = 0, t = 0, i = 0) {
        ((n.prototype.isVector3 = !0), (this.x = e), (this.y = t), (this.z = i));
      }
      set(e, t, i) {
        return (i === void 0 && (i = this.z), (this.x = e), (this.y = t), (this.z = i), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), (this.z = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setZ(e) {
        return ((this.z = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          case 2:
            this.z = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          case 2:
            return this.z;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y, this.z);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), (this.z = e.z), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), (this.z += e.z), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), (this.z += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), (this.z = e.z + t.z), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), (this.z += e.z * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), (this.z -= e.z), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), (this.z -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), (this.z = e.z - t.z), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), (this.z *= e.z), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), (this.z *= e), this);
      }
      multiplyVectors(e, t) {
        return ((this.x = e.x * t.x), (this.y = e.y * t.y), (this.z = e.z * t.z), this);
      }
      applyEuler(e) {
        return this.applyQuaternion(rh.setFromEuler(e));
      }
      applyAxisAngle(e, t) {
        return this.applyQuaternion(rh.setFromAxisAngle(e, t));
      }
      applyMatrix3(e) {
        let t = this.x,
          i = this.y,
          r = this.z,
          s = e.elements;
        return ((this.x = s[0] * t + s[3] * i + s[6] * r), (this.y = s[1] * t + s[4] * i + s[7] * r), (this.z = s[2] * t + s[5] * i + s[8] * r), this);
      }
      applyNormalMatrix(e) {
        return this.applyMatrix3(e).normalize();
      }
      applyMatrix4(e) {
        let t = this.x,
          i = this.y,
          r = this.z,
          s = e.elements,
          a = 1 / (s[3] * t + s[7] * i + s[11] * r + s[15]);
        return (
          (this.x = (s[0] * t + s[4] * i + s[8] * r + s[12]) * a),
          (this.y = (s[1] * t + s[5] * i + s[9] * r + s[13]) * a),
          (this.z = (s[2] * t + s[6] * i + s[10] * r + s[14]) * a),
          this
        );
      }
      applyQuaternion(e) {
        let t = this.x,
          i = this.y,
          r = this.z,
          s = e.x,
          a = e.y,
          o = e.z,
          l = e.w,
          c = 2 * (a * r - o * i),
          h = 2 * (o * t - s * r),
          f = 2 * (s * i - a * t);
        return ((this.x = t + l * c + a * f - o * h), (this.y = i + l * h + o * c - s * f), (this.z = r + l * f + s * h - a * c), this);
      }
      project(e) {
        return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix);
      }
      unproject(e) {
        return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld);
      }
      transformDirection(e) {
        let t = this.x,
          i = this.y,
          r = this.z,
          s = e.elements;
        return (
          (this.x = s[0] * t + s[4] * i + s[8] * r),
          (this.y = s[1] * t + s[5] * i + s[9] * r),
          (this.z = s[2] * t + s[6] * i + s[10] * r),
          this.normalize()
        );
      }
      divide(e) {
        return ((this.x /= e.x), (this.y /= e.y), (this.z /= e.z), this);
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      min(e) {
        return ((this.x = Math.min(this.x, e.x)), (this.y = Math.min(this.y, e.y)), (this.z = Math.min(this.z, e.z)), this);
      }
      max(e) {
        return ((this.x = Math.max(this.x, e.x)), (this.y = Math.max(this.y, e.y)), (this.z = Math.max(this.z, e.z)), this);
      }
      clamp(e, t) {
        return (
          (this.x = Math.max(e.x, Math.min(t.x, this.x))),
          (this.y = Math.max(e.y, Math.min(t.y, this.y))),
          (this.z = Math.max(e.z, Math.min(t.z, this.z))),
          this
        );
      }
      clampScalar(e, t) {
        return ((this.x = Math.max(e, Math.min(t, this.x))), (this.y = Math.max(e, Math.min(t, this.y))), (this.z = Math.max(e, Math.min(t, this.z))), this);
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return ((this.x = Math.floor(this.x)), (this.y = Math.floor(this.y)), (this.z = Math.floor(this.z)), this);
      }
      ceil() {
        return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), (this.z = Math.ceil(this.z)), this);
      }
      round() {
        return ((this.x = Math.round(this.x)), (this.y = Math.round(this.y)), (this.z = Math.round(this.z)), this);
      }
      roundToZero() {
        return ((this.x = Math.trunc(this.x)), (this.y = Math.trunc(this.y)), (this.z = Math.trunc(this.z)), this);
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y + this.z * e.z;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y + this.z * this.z;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return ((this.x += (e.x - this.x) * t), (this.y += (e.y - this.y) * t), (this.z += (e.z - this.z) * t), this);
      }
      lerpVectors(e, t, i) {
        return ((this.x = e.x + (t.x - e.x) * i), (this.y = e.y + (t.y - e.y) * i), (this.z = e.z + (t.z - e.z) * i), this);
      }
      cross(e) {
        return this.crossVectors(this, e);
      }
      crossVectors(e, t) {
        let i = e.x,
          r = e.y,
          s = e.z,
          a = t.x,
          o = t.y,
          l = t.z;
        return ((this.x = r * l - s * o), (this.y = s * a - i * l), (this.z = i * o - r * a), this);
      }
      projectOnVector(e) {
        let t = e.lengthSq();
        if (t === 0) return this.set(0, 0, 0);
        let i = e.dot(this) / t;
        return this.copy(e).multiplyScalar(i);
      }
      projectOnPlane(e) {
        return (eo.copy(this).projectOnVector(e), this.sub(eo));
      }
      reflect(e) {
        return this.sub(eo.copy(e).multiplyScalar(2 * this.dot(e)));
      }
      angleTo(e) {
        let t = Math.sqrt(this.lengthSq() * e.lengthSq());
        if (t === 0) return Math.PI / 2;
        let i = this.dot(e) / t;
        return Math.acos(kt(i, -1, 1));
      }
      distanceTo(e) {
        return Math.sqrt(this.distanceToSquared(e));
      }
      distanceToSquared(e) {
        let t = this.x - e.x,
          i = this.y - e.y,
          r = this.z - e.z;
        return t * t + i * i + r * r;
      }
      manhattanDistanceTo(e) {
        return Math.abs(this.x - e.x) + Math.abs(this.y - e.y) + Math.abs(this.z - e.z);
      }
      setFromSpherical(e) {
        return this.setFromSphericalCoords(e.radius, e.phi, e.theta);
      }
      setFromSphericalCoords(e, t, i) {
        let r = Math.sin(t) * e;
        return ((this.x = r * Math.sin(i)), (this.y = Math.cos(t) * e), (this.z = r * Math.cos(i)), this);
      }
      setFromCylindrical(e) {
        return this.setFromCylindricalCoords(e.radius, e.theta, e.y);
      }
      setFromCylindricalCoords(e, t, i) {
        return ((this.x = e * Math.sin(t)), (this.y = i), (this.z = e * Math.cos(t)), this);
      }
      setFromMatrixPosition(e) {
        let t = e.elements;
        return ((this.x = t[12]), (this.y = t[13]), (this.z = t[14]), this);
      }
      setFromMatrixScale(e) {
        let t = this.setFromMatrixColumn(e, 0).length(),
          i = this.setFromMatrixColumn(e, 1).length(),
          r = this.setFromMatrixColumn(e, 2).length();
        return ((this.x = t), (this.y = i), (this.z = r), this);
      }
      setFromMatrixColumn(e, t) {
        return this.fromArray(e.elements, t * 4);
      }
      setFromMatrix3Column(e, t) {
        return this.fromArray(e.elements, t * 3);
      }
      setFromEuler(e) {
        return ((this.x = e._x), (this.y = e._y), (this.z = e._z), this);
      }
      setFromColor(e) {
        return ((this.x = e.r), (this.y = e.g), (this.z = e.b), this);
      }
      equals(e) {
        return e.x === this.x && e.y === this.y && e.z === this.z;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), (this.z = e[t + 2]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), (e[t + 2] = this.z), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), (this.z = e.getZ(t)), this);
      }
      random() {
        return ((this.x = Math.random()), (this.y = Math.random()), (this.z = Math.random()), this);
      }
      randomDirection() {
        let e = Math.random() * Math.PI * 2,
          t = Math.random() * 2 - 1,
          i = Math.sqrt(1 - t * t);
        return ((this.x = i * Math.cos(e)), (this.y = t), (this.z = i * Math.sin(e)), this);
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y, yield this.z);
      }
    },
    eo = new G(),
    rh = new wi(),
    Yi = class {
      constructor(e = new G(1 / 0, 1 / 0, 1 / 0), t = new G(-1 / 0, -1 / 0, -1 / 0)) {
        ((this.isBox3 = !0), (this.min = e), (this.max = t));
      }
      set(e, t) {
        return (this.min.copy(e), this.max.copy(t), this);
      }
      setFromArray(e) {
        this.makeEmpty();
        for (let t = 0, i = e.length; t < i; t += 3) this.expandByPoint(Tn.fromArray(e, t));
        return this;
      }
      setFromBufferAttribute(e) {
        this.makeEmpty();
        for (let t = 0, i = e.count; t < i; t++) this.expandByPoint(Tn.fromBufferAttribute(e, t));
        return this;
      }
      setFromPoints(e) {
        this.makeEmpty();
        for (let t = 0, i = e.length; t < i; t++) this.expandByPoint(e[t]);
        return this;
      }
      setFromCenterAndSize(e, t) {
        let i = Tn.copy(t).multiplyScalar(0.5);
        return (this.min.copy(e).sub(i), this.max.copy(e).add(i), this);
      }
      setFromObject(e, t = !1) {
        return (this.makeEmpty(), this.expandByObject(e, t));
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (this.min.copy(e.min), this.max.copy(e.max), this);
      }
      makeEmpty() {
        return ((this.min.x = this.min.y = this.min.z = 1 / 0), (this.max.x = this.max.y = this.max.z = -1 / 0), this);
      }
      isEmpty() {
        return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
      }
      getCenter(e) {
        return this.isEmpty() ? e.set(0, 0, 0) : e.addVectors(this.min, this.max).multiplyScalar(0.5);
      }
      getSize(e) {
        return this.isEmpty() ? e.set(0, 0, 0) : e.subVectors(this.max, this.min);
      }
      expandByPoint(e) {
        return (this.min.min(e), this.max.max(e), this);
      }
      expandByVector(e) {
        return (this.min.sub(e), this.max.add(e), this);
      }
      expandByScalar(e) {
        return (this.min.addScalar(-e), this.max.addScalar(e), this);
      }
      expandByObject(e, t = !1) {
        e.updateWorldMatrix(!1, !1);
        let i = e.geometry;
        if (i !== void 0) {
          let s = i.getAttribute("position");
          if (t === !0 && s !== void 0 && e.isInstancedMesh !== !0)
            for (let a = 0, o = s.count; a < o; a++)
              (e.isMesh === !0 ? e.getVertexPosition(a, Tn) : Tn.fromBufferAttribute(s, a), Tn.applyMatrix4(e.matrixWorld), this.expandByPoint(Tn));
          else
            (e.boundingBox !== void 0
              ? (e.boundingBox === null && e.computeBoundingBox(), Ds.copy(e.boundingBox))
              : (i.boundingBox === null && i.computeBoundingBox(), Ds.copy(i.boundingBox)),
              Ds.applyMatrix4(e.matrixWorld),
              this.union(Ds));
        }
        let r = e.children;
        for (let s = 0, a = r.length; s < a; s++) this.expandByObject(r[s], t);
        return this;
      }
      containsPoint(e) {
        return e.x >= this.min.x && e.x <= this.max.x && e.y >= this.min.y && e.y <= this.max.y && e.z >= this.min.z && e.z <= this.max.z;
      }
      containsBox(e) {
        return (
          this.min.x <= e.min.x && e.max.x <= this.max.x && this.min.y <= e.min.y && e.max.y <= this.max.y && this.min.z <= e.min.z && e.max.z <= this.max.z
        );
      }
      getParameter(e, t) {
        return t.set(
          (e.x - this.min.x) / (this.max.x - this.min.x),
          (e.y - this.min.y) / (this.max.y - this.min.y),
          (e.z - this.min.z) / (this.max.z - this.min.z),
        );
      }
      intersectsBox(e) {
        return (
          e.max.x >= this.min.x && e.min.x <= this.max.x && e.max.y >= this.min.y && e.min.y <= this.max.y && e.max.z >= this.min.z && e.min.z <= this.max.z
        );
      }
      intersectsSphere(e) {
        return (this.clampPoint(e.center, Tn), Tn.distanceToSquared(e.center) <= e.radius * e.radius);
      }
      intersectsPlane(e) {
        let t, i;
        return (
          e.normal.x > 0 ? ((t = e.normal.x * this.min.x), (i = e.normal.x * this.max.x)) : ((t = e.normal.x * this.max.x), (i = e.normal.x * this.min.x)),
          e.normal.y > 0 ? ((t += e.normal.y * this.min.y), (i += e.normal.y * this.max.y)) : ((t += e.normal.y * this.max.y), (i += e.normal.y * this.min.y)),
          e.normal.z > 0 ? ((t += e.normal.z * this.min.z), (i += e.normal.z * this.max.z)) : ((t += e.normal.z * this.max.z), (i += e.normal.z * this.min.z)),
          t <= -e.constant && i >= -e.constant
        );
      }
      intersectsTriangle(e) {
        if (this.isEmpty()) return !1;
        (this.getCenter(os),
          Ns.subVectors(this.max, os),
          lr.subVectors(e.a, os),
          cr.subVectors(e.b, os),
          hr.subVectors(e.c, os),
          di.subVectors(cr, lr),
          pi.subVectors(hr, cr),
          Di.subVectors(lr, hr));
        let t = [
          0,
          -di.z,
          di.y,
          0,
          -pi.z,
          pi.y,
          0,
          -Di.z,
          Di.y,
          di.z,
          0,
          -di.x,
          pi.z,
          0,
          -pi.x,
          Di.z,
          0,
          -Di.x,
          -di.y,
          di.x,
          0,
          -pi.y,
          pi.x,
          0,
          -Di.y,
          Di.x,
          0,
        ];
        return !to(t, lr, cr, hr, Ns) || ((t = [1, 0, 0, 0, 1, 0, 0, 0, 1]), !to(t, lr, cr, hr, Ns))
          ? !1
          : (Fs.crossVectors(di, pi), (t = [Fs.x, Fs.y, Fs.z]), to(t, lr, cr, hr, Ns));
      }
      clampPoint(e, t) {
        return t.copy(e).clamp(this.min, this.max);
      }
      distanceToPoint(e) {
        return this.clampPoint(e, Tn).distanceTo(e);
      }
      getBoundingSphere(e) {
        return (this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), (e.radius = this.getSize(Tn).length() * 0.5)), e);
      }
      intersect(e) {
        return (this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this);
      }
      union(e) {
        return (this.min.min(e.min), this.max.max(e.max), this);
      }
      applyMatrix4(e) {
        return this.isEmpty()
          ? this
          : (Zn[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e),
            Zn[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e),
            Zn[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e),
            Zn[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e),
            Zn[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e),
            Zn[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(e),
            Zn[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e),
            Zn[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e),
            this.setFromPoints(Zn),
            this);
      }
      translate(e) {
        return (this.min.add(e), this.max.add(e), this);
      }
      equals(e) {
        return e.min.equals(this.min) && e.max.equals(this.max);
      }
    },
    Zn = [new G(), new G(), new G(), new G(), new G(), new G(), new G(), new G()],
    Tn = new G(),
    Ds = new Yi(),
    lr = new G(),
    cr = new G(),
    hr = new G(),
    di = new G(),
    pi = new G(),
    Di = new G(),
    os = new G(),
    Ns = new G(),
    Fs = new G(),
    Ni = new G();
  function to(n, e, t, i, r) {
    for (let s = 0, a = n.length - 3; s <= a; s += 3) {
      Ni.fromArray(n, s);
      let o = r.x * Math.abs(Ni.x) + r.y * Math.abs(Ni.y) + r.z * Math.abs(Ni.z),
        l = e.dot(Ni),
        c = t.dot(Ni),
        h = i.dot(Ni);
      if (Math.max(-Math.max(l, c, h), Math.min(l, c, h)) > o) return !1;
    }
    return !0;
  }
  var xd = new Yi(),
    ls = new G(),
    no = new G(),
    gs = class {
      constructor(e = new G(), t = -1) {
        ((this.isSphere = !0), (this.center = e), (this.radius = t));
      }
      set(e, t) {
        return (this.center.copy(e), (this.radius = t), this);
      }
      setFromPoints(e, t) {
        let i = this.center;
        t !== void 0 ? i.copy(t) : xd.setFromPoints(e).getCenter(i);
        let r = 0;
        for (let s = 0, a = e.length; s < a; s++) r = Math.max(r, i.distanceToSquared(e[s]));
        return ((this.radius = Math.sqrt(r)), this);
      }
      copy(e) {
        return (this.center.copy(e.center), (this.radius = e.radius), this);
      }
      isEmpty() {
        return this.radius < 0;
      }
      makeEmpty() {
        return (this.center.set(0, 0, 0), (this.radius = -1), this);
      }
      containsPoint(e) {
        return e.distanceToSquared(this.center) <= this.radius * this.radius;
      }
      distanceToPoint(e) {
        return e.distanceTo(this.center) - this.radius;
      }
      intersectsSphere(e) {
        let t = this.radius + e.radius;
        return e.center.distanceToSquared(this.center) <= t * t;
      }
      intersectsBox(e) {
        return e.intersectsSphere(this);
      }
      intersectsPlane(e) {
        return Math.abs(e.distanceToPoint(this.center)) <= this.radius;
      }
      clampPoint(e, t) {
        let i = this.center.distanceToSquared(e);
        return (t.copy(e), i > this.radius * this.radius && (t.sub(this.center).normalize(), t.multiplyScalar(this.radius).add(this.center)), t);
      }
      getBoundingBox(e) {
        return this.isEmpty() ? (e.makeEmpty(), e) : (e.set(this.center, this.center), e.expandByScalar(this.radius), e);
      }
      applyMatrix4(e) {
        return (this.center.applyMatrix4(e), (this.radius = this.radius * e.getMaxScaleOnAxis()), this);
      }
      translate(e) {
        return (this.center.add(e), this);
      }
      expandByPoint(e) {
        if (this.isEmpty()) return (this.center.copy(e), (this.radius = 0), this);
        ls.subVectors(e, this.center);
        let t = ls.lengthSq();
        if (t > this.radius * this.radius) {
          let i = Math.sqrt(t),
            r = (i - this.radius) * 0.5;
          (this.center.addScaledVector(ls, r / i), (this.radius += r));
        }
        return this;
      }
      union(e) {
        return e.isEmpty()
          ? this
          : this.isEmpty()
            ? (this.copy(e), this)
            : (this.center.equals(e.center) === !0
                ? (this.radius = Math.max(this.radius, e.radius))
                : (no.subVectors(e.center, this.center).setLength(e.radius),
                  this.expandByPoint(ls.copy(e.center).add(no)),
                  this.expandByPoint(ls.copy(e.center).sub(no))),
              this);
      }
      equals(e) {
        return e.center.equals(this.center) && e.radius === this.radius;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    $n = new G(),
    io = new G(),
    Os = new G(),
    mi = new G(),
    ro = new G(),
    zs = new G(),
    so = new G(),
    xl = class {
      constructor(e = new G(), t = new G(0, 0, -1)) {
        ((this.origin = e), (this.direction = t));
      }
      set(e, t) {
        return (this.origin.copy(e), this.direction.copy(t), this);
      }
      copy(e) {
        return (this.origin.copy(e.origin), this.direction.copy(e.direction), this);
      }
      at(e, t) {
        return t.copy(this.origin).addScaledVector(this.direction, e);
      }
      lookAt(e) {
        return (this.direction.copy(e).sub(this.origin).normalize(), this);
      }
      recast(e) {
        return (this.origin.copy(this.at(e, $n)), this);
      }
      closestPointToPoint(e, t) {
        t.subVectors(e, this.origin);
        let i = t.dot(this.direction);
        return i < 0 ? t.copy(this.origin) : t.copy(this.origin).addScaledVector(this.direction, i);
      }
      distanceToPoint(e) {
        return Math.sqrt(this.distanceSqToPoint(e));
      }
      distanceSqToPoint(e) {
        let t = $n.subVectors(e, this.origin).dot(this.direction);
        return t < 0 ? this.origin.distanceToSquared(e) : ($n.copy(this.origin).addScaledVector(this.direction, t), $n.distanceToSquared(e));
      }
      distanceSqToSegment(e, t, i, r) {
        (io.copy(e).add(t).multiplyScalar(0.5), Os.copy(t).sub(e).normalize(), mi.copy(this.origin).sub(io));
        let s = e.distanceTo(t) * 0.5,
          a = -this.direction.dot(Os),
          o = mi.dot(this.direction),
          l = -mi.dot(Os),
          c = mi.lengthSq(),
          h = Math.abs(1 - a * a),
          f,
          d,
          m,
          g;
        if (h > 0)
          if (((f = a * l - o), (d = a * o - l), (g = s * h), f >= 0))
            if (d >= -g)
              if (d <= g) {
                let v = 1 / h;
                ((f *= v), (d *= v), (m = f * (f + a * d + 2 * o) + d * (a * f + d + 2 * l) + c));
              } else ((d = s), (f = Math.max(0, -(a * d + o))), (m = -f * f + d * (d + 2 * l) + c));
            else ((d = -s), (f = Math.max(0, -(a * d + o))), (m = -f * f + d * (d + 2 * l) + c));
          else
            d <= -g
              ? ((f = Math.max(0, -(-a * s + o))), (d = f > 0 ? -s : Math.min(Math.max(-s, -l), s)), (m = -f * f + d * (d + 2 * l) + c))
              : d <= g
                ? ((f = 0), (d = Math.min(Math.max(-s, -l), s)), (m = d * (d + 2 * l) + c))
                : ((f = Math.max(0, -(a * s + o))), (d = f > 0 ? s : Math.min(Math.max(-s, -l), s)), (m = -f * f + d * (d + 2 * l) + c));
        else ((d = a > 0 ? -s : s), (f = Math.max(0, -(a * d + o))), (m = -f * f + d * (d + 2 * l) + c));
        return (i && i.copy(this.origin).addScaledVector(this.direction, f), r && r.copy(io).addScaledVector(Os, d), m);
      }
      intersectSphere(e, t) {
        $n.subVectors(e.center, this.origin);
        let i = $n.dot(this.direction),
          r = $n.dot($n) - i * i,
          s = e.radius * e.radius;
        if (r > s) return null;
        let a = Math.sqrt(s - r),
          o = i - a,
          l = i + a;
        return l < 0 ? null : o < 0 ? this.at(l, t) : this.at(o, t);
      }
      intersectsSphere(e) {
        return this.distanceSqToPoint(e.center) <= e.radius * e.radius;
      }
      distanceToPlane(e) {
        let t = e.normal.dot(this.direction);
        if (t === 0) return e.distanceToPoint(this.origin) === 0 ? 0 : null;
        let i = -(this.origin.dot(e.normal) + e.constant) / t;
        return i >= 0 ? i : null;
      }
      intersectPlane(e, t) {
        let i = this.distanceToPlane(e);
        return i === null ? null : this.at(i, t);
      }
      intersectsPlane(e) {
        let t = e.distanceToPoint(this.origin);
        return t === 0 || e.normal.dot(this.direction) * t < 0;
      }
      intersectBox(e, t) {
        let i,
          r,
          s,
          a,
          o,
          l,
          c = 1 / this.direction.x,
          h = 1 / this.direction.y,
          f = 1 / this.direction.z,
          d = this.origin;
        return (
          c >= 0 ? ((i = (e.min.x - d.x) * c), (r = (e.max.x - d.x) * c)) : ((i = (e.max.x - d.x) * c), (r = (e.min.x - d.x) * c)),
          h >= 0 ? ((s = (e.min.y - d.y) * h), (a = (e.max.y - d.y) * h)) : ((s = (e.max.y - d.y) * h), (a = (e.min.y - d.y) * h)),
          i > a ||
          s > r ||
          ((s > i || isNaN(i)) && (i = s),
          (a < r || isNaN(r)) && (r = a),
          f >= 0 ? ((o = (e.min.z - d.z) * f), (l = (e.max.z - d.z) * f)) : ((o = (e.max.z - d.z) * f), (l = (e.min.z - d.z) * f)),
          i > l || o > r) ||
          ((o > i || i !== i) && (i = o), (l < r || r !== r) && (r = l), r < 0)
            ? null
            : this.at(i >= 0 ? i : r, t)
        );
      }
      intersectsBox(e) {
        return this.intersectBox(e, $n) !== null;
      }
      intersectTriangle(e, t, i, r, s) {
        (ro.subVectors(t, e), zs.subVectors(i, e), so.crossVectors(ro, zs));
        let a = this.direction.dot(so),
          o;
        if (a > 0) {
          if (r) return null;
          o = 1;
        } else if (a < 0) ((o = -1), (a = -a));
        else return null;
        mi.subVectors(this.origin, e);
        let l = o * this.direction.dot(zs.crossVectors(mi, zs));
        if (l < 0) return null;
        let c = o * this.direction.dot(ro.cross(mi));
        if (c < 0 || l + c > a) return null;
        let h = -o * mi.dot(so);
        return h < 0 ? null : this.at(h / a, s);
      }
      applyMatrix4(e) {
        return (this.origin.applyMatrix4(e), this.direction.transformDirection(e), this);
      }
      equals(e) {
        return e.origin.equals(this.origin) && e.direction.equals(this.direction);
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    Et = class n {
      constructor(e, t, i, r, s, a, o, l, c, h, f, d, m, g, v, p) {
        ((n.prototype.isMatrix4 = !0),
          (this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
          e !== void 0 && this.set(e, t, i, r, s, a, o, l, c, h, f, d, m, g, v, p));
      }
      set(e, t, i, r, s, a, o, l, c, h, f, d, m, g, v, p) {
        let u = this.elements;
        return (
          (u[0] = e),
          (u[4] = t),
          (u[8] = i),
          (u[12] = r),
          (u[1] = s),
          (u[5] = a),
          (u[9] = o),
          (u[13] = l),
          (u[2] = c),
          (u[6] = h),
          (u[10] = f),
          (u[14] = d),
          (u[3] = m),
          (u[7] = g),
          (u[11] = v),
          (u[15] = p),
          this
        );
      }
      identity() {
        return (this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
      }
      clone() {
        return new n().fromArray(this.elements);
      }
      copy(e) {
        let t = this.elements,
          i = e.elements;
        return (
          (t[0] = i[0]),
          (t[1] = i[1]),
          (t[2] = i[2]),
          (t[3] = i[3]),
          (t[4] = i[4]),
          (t[5] = i[5]),
          (t[6] = i[6]),
          (t[7] = i[7]),
          (t[8] = i[8]),
          (t[9] = i[9]),
          (t[10] = i[10]),
          (t[11] = i[11]),
          (t[12] = i[12]),
          (t[13] = i[13]),
          (t[14] = i[14]),
          (t[15] = i[15]),
          this
        );
      }
      copyPosition(e) {
        let t = this.elements,
          i = e.elements;
        return ((t[12] = i[12]), (t[13] = i[13]), (t[14] = i[14]), this);
      }
      setFromMatrix3(e) {
        let t = e.elements;
        return (this.set(t[0], t[3], t[6], 0, t[1], t[4], t[7], 0, t[2], t[5], t[8], 0, 0, 0, 0, 1), this);
      }
      extractBasis(e, t, i) {
        return (e.setFromMatrixColumn(this, 0), t.setFromMatrixColumn(this, 1), i.setFromMatrixColumn(this, 2), this);
      }
      makeBasis(e, t, i) {
        return (this.set(e.x, t.x, i.x, 0, e.y, t.y, i.y, 0, e.z, t.z, i.z, 0, 0, 0, 0, 1), this);
      }
      extractRotation(e) {
        let t = this.elements,
          i = e.elements,
          r = 1 / ur.setFromMatrixColumn(e, 0).length(),
          s = 1 / ur.setFromMatrixColumn(e, 1).length(),
          a = 1 / ur.setFromMatrixColumn(e, 2).length();
        return (
          (t[0] = i[0] * r),
          (t[1] = i[1] * r),
          (t[2] = i[2] * r),
          (t[3] = 0),
          (t[4] = i[4] * s),
          (t[5] = i[5] * s),
          (t[6] = i[6] * s),
          (t[7] = 0),
          (t[8] = i[8] * a),
          (t[9] = i[9] * a),
          (t[10] = i[10] * a),
          (t[11] = 0),
          (t[12] = 0),
          (t[13] = 0),
          (t[14] = 0),
          (t[15] = 1),
          this
        );
      }
      makeRotationFromEuler(e) {
        let t = this.elements,
          i = e.x,
          r = e.y,
          s = e.z,
          a = Math.cos(i),
          o = Math.sin(i),
          l = Math.cos(r),
          c = Math.sin(r),
          h = Math.cos(s),
          f = Math.sin(s);
        if (e.order === "XYZ") {
          let d = a * h,
            m = a * f,
            g = o * h,
            v = o * f;
          ((t[0] = l * h),
            (t[4] = -l * f),
            (t[8] = c),
            (t[1] = m + g * c),
            (t[5] = d - v * c),
            (t[9] = -o * l),
            (t[2] = v - d * c),
            (t[6] = g + m * c),
            (t[10] = a * l));
        } else if (e.order === "YXZ") {
          let d = l * h,
            m = l * f,
            g = c * h,
            v = c * f;
          ((t[0] = d + v * o),
            (t[4] = g * o - m),
            (t[8] = a * c),
            (t[1] = a * f),
            (t[5] = a * h),
            (t[9] = -o),
            (t[2] = m * o - g),
            (t[6] = v + d * o),
            (t[10] = a * l));
        } else if (e.order === "ZXY") {
          let d = l * h,
            m = l * f,
            g = c * h,
            v = c * f;
          ((t[0] = d - v * o),
            (t[4] = -a * f),
            (t[8] = g + m * o),
            (t[1] = m + g * o),
            (t[5] = a * h),
            (t[9] = v - d * o),
            (t[2] = -a * c),
            (t[6] = o),
            (t[10] = a * l));
        } else if (e.order === "ZYX") {
          let d = a * h,
            m = a * f,
            g = o * h,
            v = o * f;
          ((t[0] = l * h),
            (t[4] = g * c - m),
            (t[8] = d * c + v),
            (t[1] = l * f),
            (t[5] = v * c + d),
            (t[9] = m * c - g),
            (t[2] = -c),
            (t[6] = o * l),
            (t[10] = a * l));
        } else if (e.order === "YZX") {
          let d = a * l,
            m = a * c,
            g = o * l,
            v = o * c;
          ((t[0] = l * h),
            (t[4] = v - d * f),
            (t[8] = g * f + m),
            (t[1] = f),
            (t[5] = a * h),
            (t[9] = -o * h),
            (t[2] = -c * h),
            (t[6] = m * f + g),
            (t[10] = d - v * f));
        } else if (e.order === "XZY") {
          let d = a * l,
            m = a * c,
            g = o * l,
            v = o * c;
          ((t[0] = l * h),
            (t[4] = -f),
            (t[8] = c * h),
            (t[1] = d * f + v),
            (t[5] = a * h),
            (t[9] = m * f - g),
            (t[2] = g * f - m),
            (t[6] = o * h),
            (t[10] = v * f + d));
        }
        return ((t[3] = 0), (t[7] = 0), (t[11] = 0), (t[12] = 0), (t[13] = 0), (t[14] = 0), (t[15] = 1), this);
      }
      makeRotationFromQuaternion(e) {
        return this.compose(_d, e, yd);
      }
      lookAt(e, t, i) {
        let r = this.elements;
        return (
          ln.subVectors(e, t),
          ln.lengthSq() === 0 && (ln.z = 1),
          ln.normalize(),
          gi.crossVectors(i, ln),
          gi.lengthSq() === 0 && (Math.abs(i.z) === 1 ? (ln.x += 1e-4) : (ln.z += 1e-4), ln.normalize(), gi.crossVectors(i, ln)),
          gi.normalize(),
          Bs.crossVectors(ln, gi),
          (r[0] = gi.x),
          (r[4] = Bs.x),
          (r[8] = ln.x),
          (r[1] = gi.y),
          (r[5] = Bs.y),
          (r[9] = ln.y),
          (r[2] = gi.z),
          (r[6] = Bs.z),
          (r[10] = ln.z),
          this
        );
      }
      multiply(e) {
        return this.multiplyMatrices(this, e);
      }
      premultiply(e) {
        return this.multiplyMatrices(e, this);
      }
      multiplyMatrices(e, t) {
        let i = e.elements,
          r = t.elements,
          s = this.elements,
          a = i[0],
          o = i[4],
          l = i[8],
          c = i[12],
          h = i[1],
          f = i[5],
          d = i[9],
          m = i[13],
          g = i[2],
          v = i[6],
          p = i[10],
          u = i[14],
          S = i[3],
          b = i[7],
          y = i[11],
          P = i[15],
          E = r[0],
          A = r[4],
          I = r[8],
          x = r[12],
          M = r[1],
          R = r[5],
          H = r[9],
          L = r[13],
          W = r[2],
          $ = r[6],
          O = r[10],
          te = r[14],
          k = r[3],
          ne = r[7],
          ee = r[11],
          C = r[15];
        return (
          (s[0] = a * E + o * M + l * W + c * k),
          (s[4] = a * A + o * R + l * $ + c * ne),
          (s[8] = a * I + o * H + l * O + c * ee),
          (s[12] = a * x + o * L + l * te + c * C),
          (s[1] = h * E + f * M + d * W + m * k),
          (s[5] = h * A + f * R + d * $ + m * ne),
          (s[9] = h * I + f * H + d * O + m * ee),
          (s[13] = h * x + f * L + d * te + m * C),
          (s[2] = g * E + v * M + p * W + u * k),
          (s[6] = g * A + v * R + p * $ + u * ne),
          (s[10] = g * I + v * H + p * O + u * ee),
          (s[14] = g * x + v * L + p * te + u * C),
          (s[3] = S * E + b * M + y * W + P * k),
          (s[7] = S * A + b * R + y * $ + P * ne),
          (s[11] = S * I + b * H + y * O + P * ee),
          (s[15] = S * x + b * L + y * te + P * C),
          this
        );
      }
      multiplyScalar(e) {
        let t = this.elements;
        return (
          (t[0] *= e),
          (t[4] *= e),
          (t[8] *= e),
          (t[12] *= e),
          (t[1] *= e),
          (t[5] *= e),
          (t[9] *= e),
          (t[13] *= e),
          (t[2] *= e),
          (t[6] *= e),
          (t[10] *= e),
          (t[14] *= e),
          (t[3] *= e),
          (t[7] *= e),
          (t[11] *= e),
          (t[15] *= e),
          this
        );
      }
      determinant() {
        let e = this.elements,
          t = e[0],
          i = e[4],
          r = e[8],
          s = e[12],
          a = e[1],
          o = e[5],
          l = e[9],
          c = e[13],
          h = e[2],
          f = e[6],
          d = e[10],
          m = e[14],
          g = e[3],
          v = e[7],
          p = e[11],
          u = e[15];
        return (
          g * (+s * l * f - r * c * f - s * o * d + i * c * d + r * o * m - i * l * m) +
          v * (+t * l * m - t * c * d + s * a * d - r * a * m + r * c * h - s * l * h) +
          p * (+t * c * f - t * o * m - s * a * f + i * a * m + s * o * h - i * c * h) +
          u * (-r * o * h - t * l * f + t * o * d + r * a * f - i * a * d + i * l * h)
        );
      }
      transpose() {
        let e = this.elements,
          t;
        return (
          (t = e[1]),
          (e[1] = e[4]),
          (e[4] = t),
          (t = e[2]),
          (e[2] = e[8]),
          (e[8] = t),
          (t = e[6]),
          (e[6] = e[9]),
          (e[9] = t),
          (t = e[3]),
          (e[3] = e[12]),
          (e[12] = t),
          (t = e[7]),
          (e[7] = e[13]),
          (e[13] = t),
          (t = e[11]),
          (e[11] = e[14]),
          (e[14] = t),
          this
        );
      }
      setPosition(e, t, i) {
        let r = this.elements;
        return (e.isVector3 ? ((r[12] = e.x), (r[13] = e.y), (r[14] = e.z)) : ((r[12] = e), (r[13] = t), (r[14] = i)), this);
      }
      invert() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          r = e[2],
          s = e[3],
          a = e[4],
          o = e[5],
          l = e[6],
          c = e[7],
          h = e[8],
          f = e[9],
          d = e[10],
          m = e[11],
          g = e[12],
          v = e[13],
          p = e[14],
          u = e[15],
          S = f * p * c - v * d * c + v * l * m - o * p * m - f * l * u + o * d * u,
          b = g * d * c - h * p * c - g * l * m + a * p * m + h * l * u - a * d * u,
          y = h * v * c - g * f * c + g * o * m - a * v * m - h * o * u + a * f * u,
          P = g * f * l - h * v * l - g * o * d + a * v * d + h * o * p - a * f * p,
          E = t * S + i * b + r * y + s * P;
        if (E === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        let A = 1 / E;
        return (
          (e[0] = S * A),
          (e[1] = (v * d * s - f * p * s - v * r * m + i * p * m + f * r * u - i * d * u) * A),
          (e[2] = (o * p * s - v * l * s + v * r * c - i * p * c - o * r * u + i * l * u) * A),
          (e[3] = (f * l * s - o * d * s - f * r * c + i * d * c + o * r * m - i * l * m) * A),
          (e[4] = b * A),
          (e[5] = (h * p * s - g * d * s + g * r * m - t * p * m - h * r * u + t * d * u) * A),
          (e[6] = (g * l * s - a * p * s - g * r * c + t * p * c + a * r * u - t * l * u) * A),
          (e[7] = (a * d * s - h * l * s + h * r * c - t * d * c - a * r * m + t * l * m) * A),
          (e[8] = y * A),
          (e[9] = (g * f * s - h * v * s - g * i * m + t * v * m + h * i * u - t * f * u) * A),
          (e[10] = (a * v * s - g * o * s + g * i * c - t * v * c - a * i * u + t * o * u) * A),
          (e[11] = (h * o * s - a * f * s - h * i * c + t * f * c + a * i * m - t * o * m) * A),
          (e[12] = P * A),
          (e[13] = (h * v * r - g * f * r + g * i * d - t * v * d - h * i * p + t * f * p) * A),
          (e[14] = (g * o * r - a * v * r - g * i * l + t * v * l + a * i * p - t * o * p) * A),
          (e[15] = (a * f * r - h * o * r + h * i * l - t * f * l - a * i * d + t * o * d) * A),
          this
        );
      }
      scale(e) {
        let t = this.elements,
          i = e.x,
          r = e.y,
          s = e.z;
        return (
          (t[0] *= i),
          (t[4] *= r),
          (t[8] *= s),
          (t[1] *= i),
          (t[5] *= r),
          (t[9] *= s),
          (t[2] *= i),
          (t[6] *= r),
          (t[10] *= s),
          (t[3] *= i),
          (t[7] *= r),
          (t[11] *= s),
          this
        );
      }
      getMaxScaleOnAxis() {
        let e = this.elements,
          t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2],
          i = e[4] * e[4] + e[5] * e[5] + e[6] * e[6],
          r = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
        return Math.sqrt(Math.max(t, i, r));
      }
      makeTranslation(e, t, i) {
        return (e.isVector3 ? this.set(1, 0, 0, e.x, 0, 1, 0, e.y, 0, 0, 1, e.z, 0, 0, 0, 1) : this.set(1, 0, 0, e, 0, 1, 0, t, 0, 0, 1, i, 0, 0, 0, 1), this);
      }
      makeRotationX(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(1, 0, 0, 0, 0, t, -i, 0, 0, i, t, 0, 0, 0, 0, 1), this);
      }
      makeRotationY(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, 0, i, 0, 0, 1, 0, 0, -i, 0, t, 0, 0, 0, 0, 1), this);
      }
      makeRotationZ(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, -i, 0, 0, i, t, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
      }
      makeRotationAxis(e, t) {
        let i = Math.cos(t),
          r = Math.sin(t),
          s = 1 - i,
          a = e.x,
          o = e.y,
          l = e.z,
          c = s * a,
          h = s * o;
        return (
          this.set(
            c * a + i,
            c * o - r * l,
            c * l + r * o,
            0,
            c * o + r * l,
            h * o + i,
            h * l - r * a,
            0,
            c * l - r * o,
            h * l + r * a,
            s * l * l + i,
            0,
            0,
            0,
            0,
            1,
          ),
          this
        );
      }
      makeScale(e, t, i) {
        return (this.set(e, 0, 0, 0, 0, t, 0, 0, 0, 0, i, 0, 0, 0, 0, 1), this);
      }
      makeShear(e, t, i, r, s, a) {
        return (this.set(1, i, s, 0, e, 1, a, 0, t, r, 1, 0, 0, 0, 0, 1), this);
      }
      compose(e, t, i) {
        let r = this.elements,
          s = t._x,
          a = t._y,
          o = t._z,
          l = t._w,
          c = s + s,
          h = a + a,
          f = o + o,
          d = s * c,
          m = s * h,
          g = s * f,
          v = a * h,
          p = a * f,
          u = o * f,
          S = l * c,
          b = l * h,
          y = l * f,
          P = i.x,
          E = i.y,
          A = i.z;
        return (
          (r[0] = (1 - (v + u)) * P),
          (r[1] = (m + y) * P),
          (r[2] = (g - b) * P),
          (r[3] = 0),
          (r[4] = (m - y) * E),
          (r[5] = (1 - (d + u)) * E),
          (r[6] = (p + S) * E),
          (r[7] = 0),
          (r[8] = (g + b) * A),
          (r[9] = (p - S) * A),
          (r[10] = (1 - (d + v)) * A),
          (r[11] = 0),
          (r[12] = e.x),
          (r[13] = e.y),
          (r[14] = e.z),
          (r[15] = 1),
          this
        );
      }
      decompose(e, t, i) {
        let r = this.elements,
          s = ur.set(r[0], r[1], r[2]).length(),
          a = ur.set(r[4], r[5], r[6]).length(),
          o = ur.set(r[8], r[9], r[10]).length();
        (this.determinant() < 0 && (s = -s), (e.x = r[12]), (e.y = r[13]), (e.z = r[14]), An.copy(this));
        let c = 1 / s,
          h = 1 / a,
          f = 1 / o;
        return (
          (An.elements[0] *= c),
          (An.elements[1] *= c),
          (An.elements[2] *= c),
          (An.elements[4] *= h),
          (An.elements[5] *= h),
          (An.elements[6] *= h),
          (An.elements[8] *= f),
          (An.elements[9] *= f),
          (An.elements[10] *= f),
          t.setFromRotationMatrix(An),
          (i.x = s),
          (i.y = a),
          (i.z = o),
          this
        );
      }
      makePerspective(e, t, i, r, s, a, o = ni) {
        let l = this.elements,
          c = (2 * s) / (t - e),
          h = (2 * s) / (i - r),
          f = (t + e) / (t - e),
          d = (i + r) / (i - r),
          m,
          g;
        if (o === ni) ((m = -(a + s) / (a - s)), (g = (-2 * a * s) / (a - s)));
        else if (o === ca) ((m = -a / (a - s)), (g = (-a * s) / (a - s)));
        else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + o);
        return (
          (l[0] = c),
          (l[4] = 0),
          (l[8] = f),
          (l[12] = 0),
          (l[1] = 0),
          (l[5] = h),
          (l[9] = d),
          (l[13] = 0),
          (l[2] = 0),
          (l[6] = 0),
          (l[10] = m),
          (l[14] = g),
          (l[3] = 0),
          (l[7] = 0),
          (l[11] = -1),
          (l[15] = 0),
          this
        );
      }
      makeOrthographic(e, t, i, r, s, a, o = ni) {
        let l = this.elements,
          c = 1 / (t - e),
          h = 1 / (i - r),
          f = 1 / (a - s),
          d = (t + e) * c,
          m = (i + r) * h,
          g,
          v;
        if (o === ni) ((g = (a + s) * f), (v = -2 * f));
        else if (o === ca) ((g = s * f), (v = -1 * f));
        else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + o);
        return (
          (l[0] = 2 * c),
          (l[4] = 0),
          (l[8] = 0),
          (l[12] = -d),
          (l[1] = 0),
          (l[5] = 2 * h),
          (l[9] = 0),
          (l[13] = -m),
          (l[2] = 0),
          (l[6] = 0),
          (l[10] = v),
          (l[14] = -g),
          (l[3] = 0),
          (l[7] = 0),
          (l[11] = 0),
          (l[15] = 1),
          this
        );
      }
      equals(e) {
        let t = this.elements,
          i = e.elements;
        for (let r = 0; r < 16; r++) if (t[r] !== i[r]) return !1;
        return !0;
      }
      fromArray(e, t = 0) {
        for (let i = 0; i < 16; i++) this.elements[i] = e[i + t];
        return this;
      }
      toArray(e = [], t = 0) {
        let i = this.elements;
        return (
          (e[t] = i[0]),
          (e[t + 1] = i[1]),
          (e[t + 2] = i[2]),
          (e[t + 3] = i[3]),
          (e[t + 4] = i[4]),
          (e[t + 5] = i[5]),
          (e[t + 6] = i[6]),
          (e[t + 7] = i[7]),
          (e[t + 8] = i[8]),
          (e[t + 9] = i[9]),
          (e[t + 10] = i[10]),
          (e[t + 11] = i[11]),
          (e[t + 12] = i[12]),
          (e[t + 13] = i[13]),
          (e[t + 14] = i[14]),
          (e[t + 15] = i[15]),
          e
        );
      }
    },
    ur = new G(),
    An = new Et(),
    _d = new G(0, 0, 0),
    yd = new G(1, 1, 1),
    gi = new G(),
    Bs = new G(),
    ln = new G(),
    sh = new Et(),
    ah = new wi(),
    ai = class n {
      constructor(e = 0, t = 0, i = 0, r = n.DEFAULT_ORDER) {
        ((this.isEuler = !0), (this._x = e), (this._y = t), (this._z = i), (this._order = r));
      }
      get x() {
        return this._x;
      }
      set x(e) {
        ((this._x = e), this._onChangeCallback());
      }
      get y() {
        return this._y;
      }
      set y(e) {
        ((this._y = e), this._onChangeCallback());
      }
      get z() {
        return this._z;
      }
      set z(e) {
        ((this._z = e), this._onChangeCallback());
      }
      get order() {
        return this._order;
      }
      set order(e) {
        ((this._order = e), this._onChangeCallback());
      }
      set(e, t, i, r = this._order) {
        return ((this._x = e), (this._y = t), (this._z = i), (this._order = r), this._onChangeCallback(), this);
      }
      clone() {
        return new this.constructor(this._x, this._y, this._z, this._order);
      }
      copy(e) {
        return ((this._x = e._x), (this._y = e._y), (this._z = e._z), (this._order = e._order), this._onChangeCallback(), this);
      }
      setFromRotationMatrix(e, t = this._order, i = !0) {
        let r = e.elements,
          s = r[0],
          a = r[4],
          o = r[8],
          l = r[1],
          c = r[5],
          h = r[9],
          f = r[2],
          d = r[6],
          m = r[10];
        switch (t) {
          case "XYZ":
            ((this._y = Math.asin(kt(o, -1, 1))),
              Math.abs(o) < 0.9999999 ? ((this._x = Math.atan2(-h, m)), (this._z = Math.atan2(-a, s))) : ((this._x = Math.atan2(d, c)), (this._z = 0)));
            break;
          case "YXZ":
            ((this._x = Math.asin(-kt(h, -1, 1))),
              Math.abs(h) < 0.9999999 ? ((this._y = Math.atan2(o, m)), (this._z = Math.atan2(l, c))) : ((this._y = Math.atan2(-f, s)), (this._z = 0)));
            break;
          case "ZXY":
            ((this._x = Math.asin(kt(d, -1, 1))),
              Math.abs(d) < 0.9999999 ? ((this._y = Math.atan2(-f, m)), (this._z = Math.atan2(-a, c))) : ((this._y = 0), (this._z = Math.atan2(l, s))));
            break;
          case "ZYX":
            ((this._y = Math.asin(-kt(f, -1, 1))),
              Math.abs(f) < 0.9999999 ? ((this._x = Math.atan2(d, m)), (this._z = Math.atan2(l, s))) : ((this._x = 0), (this._z = Math.atan2(-a, c))));
            break;
          case "YZX":
            ((this._z = Math.asin(kt(l, -1, 1))),
              Math.abs(l) < 0.9999999 ? ((this._x = Math.atan2(-h, c)), (this._y = Math.atan2(-f, s))) : ((this._x = 0), (this._y = Math.atan2(o, m))));
            break;
          case "XZY":
            ((this._z = Math.asin(-kt(a, -1, 1))),
              Math.abs(a) < 0.9999999 ? ((this._x = Math.atan2(d, c)), (this._y = Math.atan2(o, s))) : ((this._x = Math.atan2(-h, m)), (this._y = 0)));
            break;
          default:
            console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
        }
        return ((this._order = t), i === !0 && this._onChangeCallback(), this);
      }
      setFromQuaternion(e, t, i) {
        return (sh.makeRotationFromQuaternion(e), this.setFromRotationMatrix(sh, t, i));
      }
      setFromVector3(e, t = this._order) {
        return this.set(e.x, e.y, e.z, t);
      }
      reorder(e) {
        return (ah.setFromEuler(this), this.setFromQuaternion(ah, e));
      }
      equals(e) {
        return e._x === this._x && e._y === this._y && e._z === this._z && e._order === this._order;
      }
      fromArray(e) {
        return ((this._x = e[0]), (this._y = e[1]), (this._z = e[2]), e[3] !== void 0 && (this._order = e[3]), this._onChangeCallback(), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this._x), (e[t + 1] = this._y), (e[t + 2] = this._z), (e[t + 3] = this._order), e);
      }
      _onChange(e) {
        return ((this._onChangeCallback = e), this);
      }
      _onChangeCallback() {}
      *[Symbol.iterator]() {
        (yield this._x, yield this._y, yield this._z, yield this._order);
      }
    };
  ai.DEFAULT_ORDER = "XYZ";
  var fa = class {
      constructor() {
        this.mask = 1;
      }
      set(e) {
        this.mask = ((1 << e) | 0) >>> 0;
      }
      enable(e) {
        this.mask |= (1 << e) | 0;
      }
      enableAll() {
        this.mask = -1;
      }
      toggle(e) {
        this.mask ^= (1 << e) | 0;
      }
      disable(e) {
        this.mask &= ~((1 << e) | 0);
      }
      disableAll() {
        this.mask = 0;
      }
      test(e) {
        return (this.mask & e.mask) !== 0;
      }
      isEnabled(e) {
        return (this.mask & ((1 << e) | 0)) !== 0;
      }
    },
    Md = 0,
    oh = new G(),
    fr = new wi(),
    Jn = new Et(),
    ks = new G(),
    cs = new G(),
    Sd = new G(),
    bd = new wi(),
    lh = new G(1, 0, 0),
    ch = new G(0, 1, 0),
    hh = new G(0, 0, 1),
    uh = { type: "added" },
    wd = { type: "removed" },
    dr = { type: "childadded", child: null },
    ao = { type: "childremoved", child: null },
    In = class n extends bi {
      constructor() {
        (super(),
          (this.isObject3D = !0),
          Object.defineProperty(this, "id", { value: Md++ }),
          (this.uuid = Ss()),
          (this.name = ""),
          (this.type = "Object3D"),
          (this.parent = null),
          (this.children = []),
          (this.up = n.DEFAULT_UP.clone()));
        let e = new G(),
          t = new ai(),
          i = new wi(),
          r = new G(1, 1, 1);
        function s() {
          i.setFromEuler(t, !1);
        }
        function a() {
          t.setFromQuaternion(i, void 0, !1);
        }
        (t._onChange(s),
          i._onChange(a),
          Object.defineProperties(this, {
            position: { configurable: !0, enumerable: !0, value: e },
            rotation: { configurable: !0, enumerable: !0, value: t },
            quaternion: { configurable: !0, enumerable: !0, value: i },
            scale: { configurable: !0, enumerable: !0, value: r },
            modelViewMatrix: { value: new Et() },
            normalMatrix: { value: new Ye() },
          }),
          (this.matrix = new Et()),
          (this.matrixWorld = new Et()),
          (this.matrixAutoUpdate = n.DEFAULT_MATRIX_AUTO_UPDATE),
          (this.matrixWorldAutoUpdate = n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE),
          (this.matrixWorldNeedsUpdate = !1),
          (this.layers = new fa()),
          (this.visible = !0),
          (this.castShadow = !1),
          (this.receiveShadow = !1),
          (this.frustumCulled = !0),
          (this.renderOrder = 0),
          (this.animations = []),
          (this.userData = {}));
      }
      onBeforeShadow() {}
      onAfterShadow() {}
      onBeforeRender() {}
      onAfterRender() {}
      applyMatrix4(e) {
        (this.matrixAutoUpdate && this.updateMatrix(), this.matrix.premultiply(e), this.matrix.decompose(this.position, this.quaternion, this.scale));
      }
      applyQuaternion(e) {
        return (this.quaternion.premultiply(e), this);
      }
      setRotationFromAxisAngle(e, t) {
        this.quaternion.setFromAxisAngle(e, t);
      }
      setRotationFromEuler(e) {
        this.quaternion.setFromEuler(e, !0);
      }
      setRotationFromMatrix(e) {
        this.quaternion.setFromRotationMatrix(e);
      }
      setRotationFromQuaternion(e) {
        this.quaternion.copy(e);
      }
      rotateOnAxis(e, t) {
        return (fr.setFromAxisAngle(e, t), this.quaternion.multiply(fr), this);
      }
      rotateOnWorldAxis(e, t) {
        return (fr.setFromAxisAngle(e, t), this.quaternion.premultiply(fr), this);
      }
      rotateX(e) {
        return this.rotateOnAxis(lh, e);
      }
      rotateY(e) {
        return this.rotateOnAxis(ch, e);
      }
      rotateZ(e) {
        return this.rotateOnAxis(hh, e);
      }
      translateOnAxis(e, t) {
        return (oh.copy(e).applyQuaternion(this.quaternion), this.position.add(oh.multiplyScalar(t)), this);
      }
      translateX(e) {
        return this.translateOnAxis(lh, e);
      }
      translateY(e) {
        return this.translateOnAxis(ch, e);
      }
      translateZ(e) {
        return this.translateOnAxis(hh, e);
      }
      localToWorld(e) {
        return (this.updateWorldMatrix(!0, !1), e.applyMatrix4(this.matrixWorld));
      }
      worldToLocal(e) {
        return (this.updateWorldMatrix(!0, !1), e.applyMatrix4(Jn.copy(this.matrixWorld).invert()));
      }
      lookAt(e, t, i) {
        e.isVector3 ? ks.copy(e) : ks.set(e, t, i);
        let r = this.parent;
        (this.updateWorldMatrix(!0, !1),
          cs.setFromMatrixPosition(this.matrixWorld),
          this.isCamera || this.isLight ? Jn.lookAt(cs, ks, this.up) : Jn.lookAt(ks, cs, this.up),
          this.quaternion.setFromRotationMatrix(Jn),
          r && (Jn.extractRotation(r.matrixWorld), fr.setFromRotationMatrix(Jn), this.quaternion.premultiply(fr.invert())));
      }
      add(e) {
        if (arguments.length > 1) {
          for (let t = 0; t < arguments.length; t++) this.add(arguments[t]);
          return this;
        }
        return e === this
          ? (console.error("THREE.Object3D.add: object can't be added as a child of itself.", e), this)
          : (e && e.isObject3D
              ? (e.removeFromParent(), (e.parent = this), this.children.push(e), e.dispatchEvent(uh), (dr.child = e), this.dispatchEvent(dr), (dr.child = null))
              : console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.", e),
            this);
      }
      remove(e) {
        if (arguments.length > 1) {
          for (let i = 0; i < arguments.length; i++) this.remove(arguments[i]);
          return this;
        }
        let t = this.children.indexOf(e);
        return (
          t !== -1 && ((e.parent = null), this.children.splice(t, 1), e.dispatchEvent(wd), (ao.child = e), this.dispatchEvent(ao), (ao.child = null)),
          this
        );
      }
      removeFromParent() {
        let e = this.parent;
        return (e !== null && e.remove(this), this);
      }
      clear() {
        return this.remove(...this.children);
      }
      attach(e) {
        return (
          this.updateWorldMatrix(!0, !1),
          Jn.copy(this.matrixWorld).invert(),
          e.parent !== null && (e.parent.updateWorldMatrix(!0, !1), Jn.multiply(e.parent.matrixWorld)),
          e.applyMatrix4(Jn),
          e.removeFromParent(),
          (e.parent = this),
          this.children.push(e),
          e.updateWorldMatrix(!1, !0),
          e.dispatchEvent(uh),
          (dr.child = e),
          this.dispatchEvent(dr),
          (dr.child = null),
          this
        );
      }
      getObjectById(e) {
        return this.getObjectByProperty("id", e);
      }
      getObjectByName(e) {
        return this.getObjectByProperty("name", e);
      }
      getObjectByProperty(e, t) {
        if (this[e] === t) return this;
        for (let i = 0, r = this.children.length; i < r; i++) {
          let a = this.children[i].getObjectByProperty(e, t);
          if (a !== void 0) return a;
        }
      }
      getObjectsByProperty(e, t, i = []) {
        this[e] === t && i.push(this);
        let r = this.children;
        for (let s = 0, a = r.length; s < a; s++) r[s].getObjectsByProperty(e, t, i);
        return i;
      }
      getWorldPosition(e) {
        return (this.updateWorldMatrix(!0, !1), e.setFromMatrixPosition(this.matrixWorld));
      }
      getWorldQuaternion(e) {
        return (this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(cs, e, Sd), e);
      }
      getWorldScale(e) {
        return (this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(cs, bd, e), e);
      }
      getWorldDirection(e) {
        this.updateWorldMatrix(!0, !1);
        let t = this.matrixWorld.elements;
        return e.set(t[8], t[9], t[10]).normalize();
      }
      raycast() {}
      traverse(e) {
        e(this);
        let t = this.children;
        for (let i = 0, r = t.length; i < r; i++) t[i].traverse(e);
      }
      traverseVisible(e) {
        if (this.visible === !1) return;
        e(this);
        let t = this.children;
        for (let i = 0, r = t.length; i < r; i++) t[i].traverseVisible(e);
      }
      traverseAncestors(e) {
        let t = this.parent;
        t !== null && (e(t), t.traverseAncestors(e));
      }
      updateMatrix() {
        (this.matrix.compose(this.position, this.quaternion, this.scale), (this.matrixWorldNeedsUpdate = !0));
      }
      updateMatrixWorld(e) {
        (this.matrixAutoUpdate && this.updateMatrix(),
          (this.matrixWorldNeedsUpdate || e) &&
            (this.matrixWorldAutoUpdate === !0 &&
              (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)),
            (this.matrixWorldNeedsUpdate = !1),
            (e = !0)));
        let t = this.children;
        for (let i = 0, r = t.length; i < r; i++) t[i].updateMatrixWorld(e);
      }
      updateWorldMatrix(e, t) {
        let i = this.parent;
        if (
          (e === !0 && i !== null && i.updateWorldMatrix(!0, !1),
          this.matrixAutoUpdate && this.updateMatrix(),
          this.matrixWorldAutoUpdate === !0 &&
            (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)),
          t === !0)
        ) {
          let r = this.children;
          for (let s = 0, a = r.length; s < a; s++) r[s].updateWorldMatrix(!1, !0);
        }
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string",
          i = {};
        t &&
          ((e = { geometries: {}, materials: {}, textures: {}, images: {}, shapes: {}, skeletons: {}, animations: {}, nodes: {} }),
          (i.metadata = { version: 4.6, type: "Object", generator: "Object3D.toJSON" }));
        let r = {};
        ((r.uuid = this.uuid),
          (r.type = this.type),
          this.name !== "" && (r.name = this.name),
          this.castShadow === !0 && (r.castShadow = !0),
          this.receiveShadow === !0 && (r.receiveShadow = !0),
          this.visible === !1 && (r.visible = !1),
          this.frustumCulled === !1 && (r.frustumCulled = !1),
          this.renderOrder !== 0 && (r.renderOrder = this.renderOrder),
          Object.keys(this.userData).length > 0 && (r.userData = this.userData),
          (r.layers = this.layers.mask),
          (r.matrix = this.matrix.toArray()),
          (r.up = this.up.toArray()),
          this.matrixAutoUpdate === !1 && (r.matrixAutoUpdate = !1),
          this.isInstancedMesh &&
            ((r.type = "InstancedMesh"),
            (r.count = this.count),
            (r.instanceMatrix = this.instanceMatrix.toJSON()),
            this.instanceColor !== null && (r.instanceColor = this.instanceColor.toJSON())),
          this.isBatchedMesh &&
            ((r.type = "BatchedMesh"),
            (r.perObjectFrustumCulled = this.perObjectFrustumCulled),
            (r.sortObjects = this.sortObjects),
            (r.drawRanges = this._drawRanges),
            (r.reservedRanges = this._reservedRanges),
            (r.visibility = this._visibility),
            (r.active = this._active),
            (r.bounds = this._bounds.map((o) => ({
              boxInitialized: o.boxInitialized,
              boxMin: o.box.min.toArray(),
              boxMax: o.box.max.toArray(),
              sphereInitialized: o.sphereInitialized,
              sphereRadius: o.sphere.radius,
              sphereCenter: o.sphere.center.toArray(),
            }))),
            (r.maxInstanceCount = this._maxInstanceCount),
            (r.maxVertexCount = this._maxVertexCount),
            (r.maxIndexCount = this._maxIndexCount),
            (r.geometryInitialized = this._geometryInitialized),
            (r.geometryCount = this._geometryCount),
            (r.matricesTexture = this._matricesTexture.toJSON(e)),
            this._colorsTexture !== null && (r.colorsTexture = this._colorsTexture.toJSON(e)),
            this.boundingSphere !== null && (r.boundingSphere = { center: r.boundingSphere.center.toArray(), radius: r.boundingSphere.radius }),
            this.boundingBox !== null && (r.boundingBox = { min: r.boundingBox.min.toArray(), max: r.boundingBox.max.toArray() })));
        function s(o, l) {
          return (o[l.uuid] === void 0 && (o[l.uuid] = l.toJSON(e)), l.uuid);
        }
        if (this.isScene)
          (this.background &&
            (this.background.isColor
              ? (r.background = this.background.toJSON())
              : this.background.isTexture && (r.background = this.background.toJSON(e).uuid)),
            this.environment &&
              this.environment.isTexture &&
              this.environment.isRenderTargetTexture !== !0 &&
              (r.environment = this.environment.toJSON(e).uuid));
        else if (this.isMesh || this.isLine || this.isPoints) {
          r.geometry = s(e.geometries, this.geometry);
          let o = this.geometry.parameters;
          if (o !== void 0 && o.shapes !== void 0) {
            let l = o.shapes;
            if (Array.isArray(l))
              for (let c = 0, h = l.length; c < h; c++) {
                let f = l[c];
                s(e.shapes, f);
              }
            else s(e.shapes, l);
          }
        }
        if (
          (this.isSkinnedMesh &&
            ((r.bindMode = this.bindMode),
            (r.bindMatrix = this.bindMatrix.toArray()),
            this.skeleton !== void 0 && (s(e.skeletons, this.skeleton), (r.skeleton = this.skeleton.uuid))),
          this.material !== void 0)
        )
          if (Array.isArray(this.material)) {
            let o = [];
            for (let l = 0, c = this.material.length; l < c; l++) o.push(s(e.materials, this.material[l]));
            r.material = o;
          } else r.material = s(e.materials, this.material);
        if (this.children.length > 0) {
          r.children = [];
          for (let o = 0; o < this.children.length; o++) r.children.push(this.children[o].toJSON(e).object);
        }
        if (this.animations.length > 0) {
          r.animations = [];
          for (let o = 0; o < this.animations.length; o++) {
            let l = this.animations[o];
            r.animations.push(s(e.animations, l));
          }
        }
        if (t) {
          let o = a(e.geometries),
            l = a(e.materials),
            c = a(e.textures),
            h = a(e.images),
            f = a(e.shapes),
            d = a(e.skeletons),
            m = a(e.animations),
            g = a(e.nodes);
          (o.length > 0 && (i.geometries = o),
            l.length > 0 && (i.materials = l),
            c.length > 0 && (i.textures = c),
            h.length > 0 && (i.images = h),
            f.length > 0 && (i.shapes = f),
            d.length > 0 && (i.skeletons = d),
            m.length > 0 && (i.animations = m),
            g.length > 0 && (i.nodes = g));
        }
        return ((i.object = r), i);
        function a(o) {
          let l = [];
          for (let c in o) {
            let h = o[c];
            (delete h.metadata, l.push(h));
          }
          return l;
        }
      }
      clone(e) {
        return new this.constructor().copy(this, e);
      }
      copy(e, t = !0) {
        if (
          ((this.name = e.name),
          this.up.copy(e.up),
          this.position.copy(e.position),
          (this.rotation.order = e.rotation.order),
          this.quaternion.copy(e.quaternion),
          this.scale.copy(e.scale),
          this.matrix.copy(e.matrix),
          this.matrixWorld.copy(e.matrixWorld),
          (this.matrixAutoUpdate = e.matrixAutoUpdate),
          (this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate),
          (this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate),
          (this.layers.mask = e.layers.mask),
          (this.visible = e.visible),
          (this.castShadow = e.castShadow),
          (this.receiveShadow = e.receiveShadow),
          (this.frustumCulled = e.frustumCulled),
          (this.renderOrder = e.renderOrder),
          (this.animations = e.animations.slice()),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          t === !0)
        )
          for (let i = 0; i < e.children.length; i++) {
            let r = e.children[i];
            this.add(r.clone());
          }
        return this;
      }
    };
  In.DEFAULT_UP = new G(0, 1, 0);
  In.DEFAULT_MATRIX_AUTO_UPDATE = !0;
  In.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
  var En = new G(),
    Kn = new G(),
    oo = new G(),
    jn = new G(),
    pr = new G(),
    mr = new G(),
    fh = new G(),
    lo = new G(),
    co = new G(),
    ho = new G(),
    uo = new yt(),
    fo = new yt(),
    po = new yt(),
    Hi = class n {
      constructor(e = new G(), t = new G(), i = new G()) {
        ((this.a = e), (this.b = t), (this.c = i));
      }
      static getNormal(e, t, i, r) {
        (r.subVectors(i, t), En.subVectors(e, t), r.cross(En));
        let s = r.lengthSq();
        return s > 0 ? r.multiplyScalar(1 / Math.sqrt(s)) : r.set(0, 0, 0);
      }
      static getBarycoord(e, t, i, r, s) {
        (En.subVectors(r, t), Kn.subVectors(i, t), oo.subVectors(e, t));
        let a = En.dot(En),
          o = En.dot(Kn),
          l = En.dot(oo),
          c = Kn.dot(Kn),
          h = Kn.dot(oo),
          f = a * c - o * o;
        if (f === 0) return (s.set(0, 0, 0), null);
        let d = 1 / f,
          m = (c * l - o * h) * d,
          g = (a * h - o * l) * d;
        return s.set(1 - m - g, g, m);
      }
      static containsPoint(e, t, i, r) {
        return this.getBarycoord(e, t, i, r, jn) === null ? !1 : jn.x >= 0 && jn.y >= 0 && jn.x + jn.y <= 1;
      }
      static getInterpolation(e, t, i, r, s, a, o, l) {
        return this.getBarycoord(e, t, i, r, jn) === null
          ? ((l.x = 0), (l.y = 0), "z" in l && (l.z = 0), "w" in l && (l.w = 0), null)
          : (l.setScalar(0), l.addScaledVector(s, jn.x), l.addScaledVector(a, jn.y), l.addScaledVector(o, jn.z), l);
      }
      static getInterpolatedAttribute(e, t, i, r, s, a) {
        return (
          uo.setScalar(0),
          fo.setScalar(0),
          po.setScalar(0),
          uo.fromBufferAttribute(e, t),
          fo.fromBufferAttribute(e, i),
          po.fromBufferAttribute(e, r),
          a.setScalar(0),
          a.addScaledVector(uo, s.x),
          a.addScaledVector(fo, s.y),
          a.addScaledVector(po, s.z),
          a
        );
      }
      static isFrontFacing(e, t, i, r) {
        return (En.subVectors(i, t), Kn.subVectors(e, t), En.cross(Kn).dot(r) < 0);
      }
      set(e, t, i) {
        return (this.a.copy(e), this.b.copy(t), this.c.copy(i), this);
      }
      setFromPointsAndIndices(e, t, i, r) {
        return (this.a.copy(e[t]), this.b.copy(e[i]), this.c.copy(e[r]), this);
      }
      setFromAttributeAndIndices(e, t, i, r) {
        return (this.a.fromBufferAttribute(e, t), this.b.fromBufferAttribute(e, i), this.c.fromBufferAttribute(e, r), this);
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (this.a.copy(e.a), this.b.copy(e.b), this.c.copy(e.c), this);
      }
      getArea() {
        return (En.subVectors(this.c, this.b), Kn.subVectors(this.a, this.b), En.cross(Kn).length() * 0.5);
      }
      getMidpoint(e) {
        return e
          .addVectors(this.a, this.b)
          .add(this.c)
          .multiplyScalar(1 / 3);
      }
      getNormal(e) {
        return n.getNormal(this.a, this.b, this.c, e);
      }
      getPlane(e) {
        return e.setFromCoplanarPoints(this.a, this.b, this.c);
      }
      getBarycoord(e, t) {
        return n.getBarycoord(e, this.a, this.b, this.c, t);
      }
      getInterpolation(e, t, i, r, s) {
        return n.getInterpolation(e, this.a, this.b, this.c, t, i, r, s);
      }
      containsPoint(e) {
        return n.containsPoint(e, this.a, this.b, this.c);
      }
      isFrontFacing(e) {
        return n.isFrontFacing(this.a, this.b, this.c, e);
      }
      intersectsBox(e) {
        return e.intersectsTriangle(this);
      }
      closestPointToPoint(e, t) {
        let i = this.a,
          r = this.b,
          s = this.c,
          a,
          o;
        (pr.subVectors(r, i), mr.subVectors(s, i), lo.subVectors(e, i));
        let l = pr.dot(lo),
          c = mr.dot(lo);
        if (l <= 0 && c <= 0) return t.copy(i);
        co.subVectors(e, r);
        let h = pr.dot(co),
          f = mr.dot(co);
        if (h >= 0 && f <= h) return t.copy(r);
        let d = l * f - h * c;
        if (d <= 0 && l >= 0 && h <= 0) return ((a = l / (l - h)), t.copy(i).addScaledVector(pr, a));
        ho.subVectors(e, s);
        let m = pr.dot(ho),
          g = mr.dot(ho);
        if (g >= 0 && m <= g) return t.copy(s);
        let v = m * c - l * g;
        if (v <= 0 && c >= 0 && g <= 0) return ((o = c / (c - g)), t.copy(i).addScaledVector(mr, o));
        let p = h * g - m * f;
        if (p <= 0 && f - h >= 0 && m - g >= 0) return (fh.subVectors(s, r), (o = (f - h) / (f - h + (m - g))), t.copy(r).addScaledVector(fh, o));
        let u = 1 / (p + v + d);
        return ((a = v * u), (o = d * u), t.copy(i).addScaledVector(pr, a).addScaledVector(mr, o));
      }
      equals(e) {
        return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
      }
    },
    ru = {
      aliceblue: 15792383,
      antiquewhite: 16444375,
      aqua: 65535,
      aquamarine: 8388564,
      azure: 15794175,
      beige: 16119260,
      bisque: 16770244,
      black: 0,
      blanchedalmond: 16772045,
      blue: 255,
      blueviolet: 9055202,
      brown: 10824234,
      burlywood: 14596231,
      cadetblue: 6266528,
      chartreuse: 8388352,
      chocolate: 13789470,
      coral: 16744272,
      cornflowerblue: 6591981,
      cornsilk: 16775388,
      crimson: 14423100,
      cyan: 65535,
      darkblue: 139,
      darkcyan: 35723,
      darkgoldenrod: 12092939,
      darkgray: 11119017,
      darkgreen: 25600,
      darkgrey: 11119017,
      darkkhaki: 12433259,
      darkmagenta: 9109643,
      darkolivegreen: 5597999,
      darkorange: 16747520,
      darkorchid: 10040012,
      darkred: 9109504,
      darksalmon: 15308410,
      darkseagreen: 9419919,
      darkslateblue: 4734347,
      darkslategray: 3100495,
      darkslategrey: 3100495,
      darkturquoise: 52945,
      darkviolet: 9699539,
      deeppink: 16716947,
      deepskyblue: 49151,
      dimgray: 6908265,
      dimgrey: 6908265,
      dodgerblue: 2003199,
      firebrick: 11674146,
      floralwhite: 16775920,
      forestgreen: 2263842,
      fuchsia: 16711935,
      gainsboro: 14474460,
      ghostwhite: 16316671,
      gold: 16766720,
      goldenrod: 14329120,
      gray: 8421504,
      green: 32768,
      greenyellow: 11403055,
      grey: 8421504,
      honeydew: 15794160,
      hotpink: 16738740,
      indianred: 13458524,
      indigo: 4915330,
      ivory: 16777200,
      khaki: 15787660,
      lavender: 15132410,
      lavenderblush: 16773365,
      lawngreen: 8190976,
      lemonchiffon: 16775885,
      lightblue: 11393254,
      lightcoral: 15761536,
      lightcyan: 14745599,
      lightgoldenrodyellow: 16448210,
      lightgray: 13882323,
      lightgreen: 9498256,
      lightgrey: 13882323,
      lightpink: 16758465,
      lightsalmon: 16752762,
      lightseagreen: 2142890,
      lightskyblue: 8900346,
      lightslategray: 7833753,
      lightslategrey: 7833753,
      lightsteelblue: 11584734,
      lightyellow: 16777184,
      lime: 65280,
      limegreen: 3329330,
      linen: 16445670,
      magenta: 16711935,
      maroon: 8388608,
      mediumaquamarine: 6737322,
      mediumblue: 205,
      mediumorchid: 12211667,
      mediumpurple: 9662683,
      mediumseagreen: 3978097,
      mediumslateblue: 8087790,
      mediumspringgreen: 64154,
      mediumturquoise: 4772300,
      mediumvioletred: 13047173,
      midnightblue: 1644912,
      mintcream: 16121850,
      mistyrose: 16770273,
      moccasin: 16770229,
      navajowhite: 16768685,
      navy: 128,
      oldlace: 16643558,
      olive: 8421376,
      olivedrab: 7048739,
      orange: 16753920,
      orangered: 16729344,
      orchid: 14315734,
      palegoldenrod: 15657130,
      palegreen: 10025880,
      paleturquoise: 11529966,
      palevioletred: 14381203,
      papayawhip: 16773077,
      peachpuff: 16767673,
      peru: 13468991,
      pink: 16761035,
      plum: 14524637,
      powderblue: 11591910,
      purple: 8388736,
      rebeccapurple: 6697881,
      red: 16711680,
      rosybrown: 12357519,
      royalblue: 4286945,
      saddlebrown: 9127187,
      salmon: 16416882,
      sandybrown: 16032864,
      seagreen: 3050327,
      seashell: 16774638,
      sienna: 10506797,
      silver: 12632256,
      skyblue: 8900331,
      slateblue: 6970061,
      slategray: 7372944,
      slategrey: 7372944,
      snow: 16775930,
      springgreen: 65407,
      steelblue: 4620980,
      tan: 13808780,
      teal: 32896,
      thistle: 14204888,
      tomato: 16737095,
      turquoise: 4251856,
      violet: 15631086,
      wheat: 16113331,
      white: 16777215,
      whitesmoke: 16119285,
      yellow: 16776960,
      yellowgreen: 10145074,
    },
    vi = { h: 0, s: 0, l: 0 },
    Vs = { h: 0, s: 0, l: 0 };
  function mo(n, e, t) {
    return (t < 0 && (t += 1), t > 1 && (t -= 1), t < 1 / 6 ? n + (e - n) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? n + (e - n) * 6 * (2 / 3 - t) : n);
  }
  var rt = class {
      constructor(e, t, i) {
        return ((this.isColor = !0), (this.r = 1), (this.g = 1), (this.b = 1), this.set(e, t, i));
      }
      set(e, t, i) {
        if (t === void 0 && i === void 0) {
          let r = e;
          r && r.isColor ? this.copy(r) : typeof r == "number" ? this.setHex(r) : typeof r == "string" && this.setStyle(r);
        } else this.setRGB(e, t, i);
        return this;
      }
      setScalar(e) {
        return ((this.r = e), (this.g = e), (this.b = e), this);
      }
      setHex(e, t = xn) {
        return (
          (e = Math.floor(e)),
          (this.r = ((e >> 16) & 255) / 255),
          (this.g = ((e >> 8) & 255) / 255),
          (this.b = (e & 255) / 255),
          Je.toWorkingColorSpace(this, t),
          this
        );
      }
      setRGB(e, t, i, r = Je.workingColorSpace) {
        return ((this.r = e), (this.g = t), (this.b = i), Je.toWorkingColorSpace(this, r), this);
      }
      setHSL(e, t, i, r = Je.workingColorSpace) {
        if (((e = ud(e, 1)), (t = kt(t, 0, 1)), (i = kt(i, 0, 1)), t === 0)) this.r = this.g = this.b = i;
        else {
          let s = i <= 0.5 ? i * (1 + t) : i + t - i * t,
            a = 2 * i - s;
          ((this.r = mo(a, s, e + 1 / 3)), (this.g = mo(a, s, e)), (this.b = mo(a, s, e - 1 / 3)));
        }
        return (Je.toWorkingColorSpace(this, r), this);
      }
      setStyle(e, t = xn) {
        function i(s) {
          s !== void 0 && parseFloat(s) < 1 && console.warn("THREE.Color: Alpha component of " + e + " will be ignored.");
        }
        let r;
        if ((r = /^(\w+)\(([^\)]*)\)/.exec(e))) {
          let s,
            a = r[1],
            o = r[2];
          switch (a) {
            case "rgb":
            case "rgba":
              if ((s = /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)))
                return (
                  i(s[4]),
                  this.setRGB(Math.min(255, parseInt(s[1], 10)) / 255, Math.min(255, parseInt(s[2], 10)) / 255, Math.min(255, parseInt(s[3], 10)) / 255, t)
                );
              if ((s = /^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)))
                return (
                  i(s[4]),
                  this.setRGB(Math.min(100, parseInt(s[1], 10)) / 100, Math.min(100, parseInt(s[2], 10)) / 100, Math.min(100, parseInt(s[3], 10)) / 100, t)
                );
              break;
            case "hsl":
            case "hsla":
              if ((s = /^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)))
                return (i(s[4]), this.setHSL(parseFloat(s[1]) / 360, parseFloat(s[2]) / 100, parseFloat(s[3]) / 100, t));
              break;
            default:
              console.warn("THREE.Color: Unknown color model " + e);
          }
        } else if ((r = /^\#([A-Fa-f\d]+)$/.exec(e))) {
          let s = r[1],
            a = s.length;
          if (a === 3) return this.setRGB(parseInt(s.charAt(0), 16) / 15, parseInt(s.charAt(1), 16) / 15, parseInt(s.charAt(2), 16) / 15, t);
          if (a === 6) return this.setHex(parseInt(s, 16), t);
          console.warn("THREE.Color: Invalid hex color " + e);
        } else if (e && e.length > 0) return this.setColorName(e, t);
        return this;
      }
      setColorName(e, t = xn) {
        let i = ru[e.toLowerCase()];
        return (i !== void 0 ? this.setHex(i, t) : console.warn("THREE.Color: Unknown color " + e), this);
      }
      clone() {
        return new this.constructor(this.r, this.g, this.b);
      }
      copy(e) {
        return ((this.r = e.r), (this.g = e.g), (this.b = e.b), this);
      }
      copySRGBToLinear(e) {
        return ((this.r = ii(e.r)), (this.g = ii(e.g)), (this.b = ii(e.b)), this);
      }
      copyLinearToSRGB(e) {
        return ((this.r = wr(e.r)), (this.g = wr(e.g)), (this.b = wr(e.b)), this);
      }
      convertSRGBToLinear() {
        return (this.copySRGBToLinear(this), this);
      }
      convertLinearToSRGB() {
        return (this.copyLinearToSRGB(this), this);
      }
      getHex(e = xn) {
        return (
          Je.fromWorkingColorSpace(Zt.copy(this), e),
          Math.round(kt(Zt.r * 255, 0, 255)) * 65536 + Math.round(kt(Zt.g * 255, 0, 255)) * 256 + Math.round(kt(Zt.b * 255, 0, 255))
        );
      }
      getHexString(e = xn) {
        return ("000000" + this.getHex(e).toString(16)).slice(-6);
      }
      getHSL(e, t = Je.workingColorSpace) {
        Je.fromWorkingColorSpace(Zt.copy(this), t);
        let i = Zt.r,
          r = Zt.g,
          s = Zt.b,
          a = Math.max(i, r, s),
          o = Math.min(i, r, s),
          l,
          c,
          h = (o + a) / 2;
        if (o === a) ((l = 0), (c = 0));
        else {
          let f = a - o;
          switch (((c = h <= 0.5 ? f / (a + o) : f / (2 - a - o)), a)) {
            case i:
              l = (r - s) / f + (r < s ? 6 : 0);
              break;
            case r:
              l = (s - i) / f + 2;
              break;
            case s:
              l = (i - r) / f + 4;
              break;
          }
          l /= 6;
        }
        return ((e.h = l), (e.s = c), (e.l = h), e);
      }
      getRGB(e, t = Je.workingColorSpace) {
        return (Je.fromWorkingColorSpace(Zt.copy(this), t), (e.r = Zt.r), (e.g = Zt.g), (e.b = Zt.b), e);
      }
      getStyle(e = xn) {
        Je.fromWorkingColorSpace(Zt.copy(this), e);
        let t = Zt.r,
          i = Zt.g,
          r = Zt.b;
        return e !== xn
          ? `color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${r.toFixed(3)})`
          : `rgb(${Math.round(t * 255)},${Math.round(i * 255)},${Math.round(r * 255)})`;
      }
      offsetHSL(e, t, i) {
        return (this.getHSL(vi), this.setHSL(vi.h + e, vi.s + t, vi.l + i));
      }
      add(e) {
        return ((this.r += e.r), (this.g += e.g), (this.b += e.b), this);
      }
      addColors(e, t) {
        return ((this.r = e.r + t.r), (this.g = e.g + t.g), (this.b = e.b + t.b), this);
      }
      addScalar(e) {
        return ((this.r += e), (this.g += e), (this.b += e), this);
      }
      sub(e) {
        return ((this.r = Math.max(0, this.r - e.r)), (this.g = Math.max(0, this.g - e.g)), (this.b = Math.max(0, this.b - e.b)), this);
      }
      multiply(e) {
        return ((this.r *= e.r), (this.g *= e.g), (this.b *= e.b), this);
      }
      multiplyScalar(e) {
        return ((this.r *= e), (this.g *= e), (this.b *= e), this);
      }
      lerp(e, t) {
        return ((this.r += (e.r - this.r) * t), (this.g += (e.g - this.g) * t), (this.b += (e.b - this.b) * t), this);
      }
      lerpColors(e, t, i) {
        return ((this.r = e.r + (t.r - e.r) * i), (this.g = e.g + (t.g - e.g) * i), (this.b = e.b + (t.b - e.b) * i), this);
      }
      lerpHSL(e, t) {
        (this.getHSL(vi), e.getHSL(Vs));
        let i = Ka(vi.h, Vs.h, t),
          r = Ka(vi.s, Vs.s, t),
          s = Ka(vi.l, Vs.l, t);
        return (this.setHSL(i, r, s), this);
      }
      setFromVector3(e) {
        return ((this.r = e.x), (this.g = e.y), (this.b = e.z), this);
      }
      applyMatrix3(e) {
        let t = this.r,
          i = this.g,
          r = this.b,
          s = e.elements;
        return ((this.r = s[0] * t + s[3] * i + s[6] * r), (this.g = s[1] * t + s[4] * i + s[7] * r), (this.b = s[2] * t + s[5] * i + s[8] * r), this);
      }
      equals(e) {
        return e.r === this.r && e.g === this.g && e.b === this.b;
      }
      fromArray(e, t = 0) {
        return ((this.r = e[t]), (this.g = e[t + 1]), (this.b = e[t + 2]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.r), (e[t + 1] = this.g), (e[t + 2] = this.b), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.r = e.getX(t)), (this.g = e.getY(t)), (this.b = e.getZ(t)), this);
      }
      toJSON() {
        return this.getHex();
      }
      *[Symbol.iterator]() {
        (yield this.r, yield this.g, yield this.b);
      }
    },
    Zt = new rt();
  rt.NAMES = ru;
  var Td = 0,
    Pr = class extends bi {
      static get type() {
        return "Material";
      }
      get type() {
        return this.constructor.type;
      }
      set type(e) {}
      constructor() {
        (super(),
          (this.isMaterial = !0),
          Object.defineProperty(this, "id", { value: Td++ }),
          (this.uuid = Ss()),
          (this.name = ""),
          (this.blending = Sr),
          (this.side = Si),
          (this.vertexColors = !1),
          (this.opacity = 1),
          (this.transparent = !1),
          (this.alphaHash = !1),
          (this.blendSrc = Co),
          (this.blendDst = Ro),
          (this.blendEquation = Vi),
          (this.blendSrcAlpha = null),
          (this.blendDstAlpha = null),
          (this.blendEquationAlpha = null),
          (this.blendColor = new rt(0, 0, 0)),
          (this.blendAlpha = 0),
          (this.depthFunc = Ar),
          (this.depthTest = !0),
          (this.depthWrite = !0),
          (this.stencilWriteMask = 255),
          (this.stencilFunc = $c),
          (this.stencilRef = 0),
          (this.stencilFuncMask = 255),
          (this.stencilFail = ar),
          (this.stencilZFail = ar),
          (this.stencilZPass = ar),
          (this.stencilWrite = !1),
          (this.clippingPlanes = null),
          (this.clipIntersection = !1),
          (this.clipShadows = !1),
          (this.shadowSide = null),
          (this.colorWrite = !0),
          (this.precision = null),
          (this.polygonOffset = !1),
          (this.polygonOffsetFactor = 0),
          (this.polygonOffsetUnits = 0),
          (this.dithering = !1),
          (this.alphaToCoverage = !1),
          (this.premultipliedAlpha = !1),
          (this.forceSinglePass = !1),
          (this.visible = !0),
          (this.toneMapped = !0),
          (this.userData = {}),
          (this.version = 0),
          (this._alphaTest = 0));
      }
      get alphaTest() {
        return this._alphaTest;
      }
      set alphaTest(e) {
        (this._alphaTest > 0 != e > 0 && this.version++, (this._alphaTest = e));
      }
      onBeforeRender() {}
      onBeforeCompile() {}
      customProgramCacheKey() {
        return this.onBeforeCompile.toString();
      }
      setValues(e) {
        if (e !== void 0)
          for (let t in e) {
            let i = e[t];
            if (i === void 0) {
              console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);
              continue;
            }
            let r = this[t];
            if (r === void 0) {
              console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);
              continue;
            }
            r && r.isColor ? r.set(i) : r && r.isVector3 && i && i.isVector3 ? r.copy(i) : (this[t] = i);
          }
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        t && (e = { textures: {}, images: {} });
        let i = { metadata: { version: 4.6, type: "Material", generator: "Material.toJSON" } };
        ((i.uuid = this.uuid),
          (i.type = this.type),
          this.name !== "" && (i.name = this.name),
          this.color && this.color.isColor && (i.color = this.color.getHex()),
          this.roughness !== void 0 && (i.roughness = this.roughness),
          this.metalness !== void 0 && (i.metalness = this.metalness),
          this.sheen !== void 0 && (i.sheen = this.sheen),
          this.sheenColor && this.sheenColor.isColor && (i.sheenColor = this.sheenColor.getHex()),
          this.sheenRoughness !== void 0 && (i.sheenRoughness = this.sheenRoughness),
          this.emissive && this.emissive.isColor && (i.emissive = this.emissive.getHex()),
          this.emissiveIntensity !== void 0 && this.emissiveIntensity !== 1 && (i.emissiveIntensity = this.emissiveIntensity),
          this.specular && this.specular.isColor && (i.specular = this.specular.getHex()),
          this.specularIntensity !== void 0 && (i.specularIntensity = this.specularIntensity),
          this.specularColor && this.specularColor.isColor && (i.specularColor = this.specularColor.getHex()),
          this.shininess !== void 0 && (i.shininess = this.shininess),
          this.clearcoat !== void 0 && (i.clearcoat = this.clearcoat),
          this.clearcoatRoughness !== void 0 && (i.clearcoatRoughness = this.clearcoatRoughness),
          this.clearcoatMap && this.clearcoatMap.isTexture && (i.clearcoatMap = this.clearcoatMap.toJSON(e).uuid),
          this.clearcoatRoughnessMap && this.clearcoatRoughnessMap.isTexture && (i.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid),
          this.clearcoatNormalMap &&
            this.clearcoatNormalMap.isTexture &&
            ((i.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid), (i.clearcoatNormalScale = this.clearcoatNormalScale.toArray())),
          this.dispersion !== void 0 && (i.dispersion = this.dispersion),
          this.iridescence !== void 0 && (i.iridescence = this.iridescence),
          this.iridescenceIOR !== void 0 && (i.iridescenceIOR = this.iridescenceIOR),
          this.iridescenceThicknessRange !== void 0 && (i.iridescenceThicknessRange = this.iridescenceThicknessRange),
          this.iridescenceMap && this.iridescenceMap.isTexture && (i.iridescenceMap = this.iridescenceMap.toJSON(e).uuid),
          this.iridescenceThicknessMap && this.iridescenceThicknessMap.isTexture && (i.iridescenceThicknessMap = this.iridescenceThicknessMap.toJSON(e).uuid),
          this.anisotropy !== void 0 && (i.anisotropy = this.anisotropy),
          this.anisotropyRotation !== void 0 && (i.anisotropyRotation = this.anisotropyRotation),
          this.anisotropyMap && this.anisotropyMap.isTexture && (i.anisotropyMap = this.anisotropyMap.toJSON(e).uuid),
          this.map && this.map.isTexture && (i.map = this.map.toJSON(e).uuid),
          this.matcap && this.matcap.isTexture && (i.matcap = this.matcap.toJSON(e).uuid),
          this.alphaMap && this.alphaMap.isTexture && (i.alphaMap = this.alphaMap.toJSON(e).uuid),
          this.lightMap && this.lightMap.isTexture && ((i.lightMap = this.lightMap.toJSON(e).uuid), (i.lightMapIntensity = this.lightMapIntensity)),
          this.aoMap && this.aoMap.isTexture && ((i.aoMap = this.aoMap.toJSON(e).uuid), (i.aoMapIntensity = this.aoMapIntensity)),
          this.bumpMap && this.bumpMap.isTexture && ((i.bumpMap = this.bumpMap.toJSON(e).uuid), (i.bumpScale = this.bumpScale)),
          this.normalMap &&
            this.normalMap.isTexture &&
            ((i.normalMap = this.normalMap.toJSON(e).uuid), (i.normalMapType = this.normalMapType), (i.normalScale = this.normalScale.toArray())),
          this.displacementMap &&
            this.displacementMap.isTexture &&
            ((i.displacementMap = this.displacementMap.toJSON(e).uuid),
            (i.displacementScale = this.displacementScale),
            (i.displacementBias = this.displacementBias)),
          this.roughnessMap && this.roughnessMap.isTexture && (i.roughnessMap = this.roughnessMap.toJSON(e).uuid),
          this.metalnessMap && this.metalnessMap.isTexture && (i.metalnessMap = this.metalnessMap.toJSON(e).uuid),
          this.emissiveMap && this.emissiveMap.isTexture && (i.emissiveMap = this.emissiveMap.toJSON(e).uuid),
          this.specularMap && this.specularMap.isTexture && (i.specularMap = this.specularMap.toJSON(e).uuid),
          this.specularIntensityMap && this.specularIntensityMap.isTexture && (i.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid),
          this.specularColorMap && this.specularColorMap.isTexture && (i.specularColorMap = this.specularColorMap.toJSON(e).uuid),
          this.envMap && this.envMap.isTexture && ((i.envMap = this.envMap.toJSON(e).uuid), this.combine !== void 0 && (i.combine = this.combine)),
          this.envMapRotation !== void 0 && (i.envMapRotation = this.envMapRotation.toArray()),
          this.envMapIntensity !== void 0 && (i.envMapIntensity = this.envMapIntensity),
          this.reflectivity !== void 0 && (i.reflectivity = this.reflectivity),
          this.refractionRatio !== void 0 && (i.refractionRatio = this.refractionRatio),
          this.gradientMap && this.gradientMap.isTexture && (i.gradientMap = this.gradientMap.toJSON(e).uuid),
          this.transmission !== void 0 && (i.transmission = this.transmission),
          this.transmissionMap && this.transmissionMap.isTexture && (i.transmissionMap = this.transmissionMap.toJSON(e).uuid),
          this.thickness !== void 0 && (i.thickness = this.thickness),
          this.thicknessMap && this.thicknessMap.isTexture && (i.thicknessMap = this.thicknessMap.toJSON(e).uuid),
          this.attenuationDistance !== void 0 && this.attenuationDistance !== 1 / 0 && (i.attenuationDistance = this.attenuationDistance),
          this.attenuationColor !== void 0 && (i.attenuationColor = this.attenuationColor.getHex()),
          this.size !== void 0 && (i.size = this.size),
          this.shadowSide !== null && (i.shadowSide = this.shadowSide),
          this.sizeAttenuation !== void 0 && (i.sizeAttenuation = this.sizeAttenuation),
          this.blending !== Sr && (i.blending = this.blending),
          this.side !== Si && (i.side = this.side),
          this.vertexColors === !0 && (i.vertexColors = !0),
          this.opacity < 1 && (i.opacity = this.opacity),
          this.transparent === !0 && (i.transparent = !0),
          this.blendSrc !== Co && (i.blendSrc = this.blendSrc),
          this.blendDst !== Ro && (i.blendDst = this.blendDst),
          this.blendEquation !== Vi && (i.blendEquation = this.blendEquation),
          this.blendSrcAlpha !== null && (i.blendSrcAlpha = this.blendSrcAlpha),
          this.blendDstAlpha !== null && (i.blendDstAlpha = this.blendDstAlpha),
          this.blendEquationAlpha !== null && (i.blendEquationAlpha = this.blendEquationAlpha),
          this.blendColor && this.blendColor.isColor && (i.blendColor = this.blendColor.getHex()),
          this.blendAlpha !== 0 && (i.blendAlpha = this.blendAlpha),
          this.depthFunc !== Ar && (i.depthFunc = this.depthFunc),
          this.depthTest === !1 && (i.depthTest = this.depthTest),
          this.depthWrite === !1 && (i.depthWrite = this.depthWrite),
          this.colorWrite === !1 && (i.colorWrite = this.colorWrite),
          this.stencilWriteMask !== 255 && (i.stencilWriteMask = this.stencilWriteMask),
          this.stencilFunc !== $c && (i.stencilFunc = this.stencilFunc),
          this.stencilRef !== 0 && (i.stencilRef = this.stencilRef),
          this.stencilFuncMask !== 255 && (i.stencilFuncMask = this.stencilFuncMask),
          this.stencilFail !== ar && (i.stencilFail = this.stencilFail),
          this.stencilZFail !== ar && (i.stencilZFail = this.stencilZFail),
          this.stencilZPass !== ar && (i.stencilZPass = this.stencilZPass),
          this.stencilWrite === !0 && (i.stencilWrite = this.stencilWrite),
          this.rotation !== void 0 && this.rotation !== 0 && (i.rotation = this.rotation),
          this.polygonOffset === !0 && (i.polygonOffset = !0),
          this.polygonOffsetFactor !== 0 && (i.polygonOffsetFactor = this.polygonOffsetFactor),
          this.polygonOffsetUnits !== 0 && (i.polygonOffsetUnits = this.polygonOffsetUnits),
          this.linewidth !== void 0 && this.linewidth !== 1 && (i.linewidth = this.linewidth),
          this.dashSize !== void 0 && (i.dashSize = this.dashSize),
          this.gapSize !== void 0 && (i.gapSize = this.gapSize),
          this.scale !== void 0 && (i.scale = this.scale),
          this.dithering === !0 && (i.dithering = !0),
          this.alphaTest > 0 && (i.alphaTest = this.alphaTest),
          this.alphaHash === !0 && (i.alphaHash = !0),
          this.alphaToCoverage === !0 && (i.alphaToCoverage = !0),
          this.premultipliedAlpha === !0 && (i.premultipliedAlpha = !0),
          this.forceSinglePass === !0 && (i.forceSinglePass = !0),
          this.wireframe === !0 && (i.wireframe = !0),
          this.wireframeLinewidth > 1 && (i.wireframeLinewidth = this.wireframeLinewidth),
          this.wireframeLinecap !== "round" && (i.wireframeLinecap = this.wireframeLinecap),
          this.wireframeLinejoin !== "round" && (i.wireframeLinejoin = this.wireframeLinejoin),
          this.flatShading === !0 && (i.flatShading = !0),
          this.visible === !1 && (i.visible = !1),
          this.toneMapped === !1 && (i.toneMapped = !1),
          this.fog === !1 && (i.fog = !1),
          Object.keys(this.userData).length > 0 && (i.userData = this.userData));
        function r(s) {
          let a = [];
          for (let o in s) {
            let l = s[o];
            (delete l.metadata, a.push(l));
          }
          return a;
        }
        if (t) {
          let s = r(e.textures),
            a = r(e.images);
          (s.length > 0 && (i.textures = s), a.length > 0 && (i.images = a));
        }
        return i;
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.name = e.name),
          (this.blending = e.blending),
          (this.side = e.side),
          (this.vertexColors = e.vertexColors),
          (this.opacity = e.opacity),
          (this.transparent = e.transparent),
          (this.blendSrc = e.blendSrc),
          (this.blendDst = e.blendDst),
          (this.blendEquation = e.blendEquation),
          (this.blendSrcAlpha = e.blendSrcAlpha),
          (this.blendDstAlpha = e.blendDstAlpha),
          (this.blendEquationAlpha = e.blendEquationAlpha),
          this.blendColor.copy(e.blendColor),
          (this.blendAlpha = e.blendAlpha),
          (this.depthFunc = e.depthFunc),
          (this.depthTest = e.depthTest),
          (this.depthWrite = e.depthWrite),
          (this.stencilWriteMask = e.stencilWriteMask),
          (this.stencilFunc = e.stencilFunc),
          (this.stencilRef = e.stencilRef),
          (this.stencilFuncMask = e.stencilFuncMask),
          (this.stencilFail = e.stencilFail),
          (this.stencilZFail = e.stencilZFail),
          (this.stencilZPass = e.stencilZPass),
          (this.stencilWrite = e.stencilWrite));
        let t = e.clippingPlanes,
          i = null;
        if (t !== null) {
          let r = t.length;
          i = new Array(r);
          for (let s = 0; s !== r; ++s) i[s] = t[s].clone();
        }
        return (
          (this.clippingPlanes = i),
          (this.clipIntersection = e.clipIntersection),
          (this.clipShadows = e.clipShadows),
          (this.shadowSide = e.shadowSide),
          (this.colorWrite = e.colorWrite),
          (this.precision = e.precision),
          (this.polygonOffset = e.polygonOffset),
          (this.polygonOffsetFactor = e.polygonOffsetFactor),
          (this.polygonOffsetUnits = e.polygonOffsetUnits),
          (this.dithering = e.dithering),
          (this.alphaTest = e.alphaTest),
          (this.alphaHash = e.alphaHash),
          (this.alphaToCoverage = e.alphaToCoverage),
          (this.premultipliedAlpha = e.premultipliedAlpha),
          (this.forceSinglePass = e.forceSinglePass),
          (this.visible = e.visible),
          (this.toneMapped = e.toneMapped),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
      onBuild() {
        console.warn("Material: onBuild() has been removed.");
      }
    },
    da = class extends Pr {
      static get type() {
        return "MeshBasicMaterial";
      }
      constructor(e) {
        (super(),
          (this.isMeshBasicMaterial = !0),
          (this.color = new rt(16777215)),
          (this.map = null),
          (this.lightMap = null),
          (this.lightMapIntensity = 1),
          (this.aoMap = null),
          (this.aoMapIntensity = 1),
          (this.specularMap = null),
          (this.alphaMap = null),
          (this.envMap = null),
          (this.envMapRotation = new ai()),
          (this.combine = Wh),
          (this.reflectivity = 1),
          (this.refractionRatio = 0.98),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          (this.wireframeLinecap = "round"),
          (this.wireframeLinejoin = "round"),
          (this.fog = !0),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          this.color.copy(e.color),
          (this.map = e.map),
          (this.lightMap = e.lightMap),
          (this.lightMapIntensity = e.lightMapIntensity),
          (this.aoMap = e.aoMap),
          (this.aoMapIntensity = e.aoMapIntensity),
          (this.specularMap = e.specularMap),
          (this.alphaMap = e.alphaMap),
          (this.envMap = e.envMap),
          this.envMapRotation.copy(e.envMapRotation),
          (this.combine = e.combine),
          (this.reflectivity = e.reflectivity),
          (this.refractionRatio = e.refractionRatio),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          (this.wireframeLinecap = e.wireframeLinecap),
          (this.wireframeLinejoin = e.wireframeLinejoin),
          (this.fog = e.fog),
          this
        );
      }
    };
  var At = new G(),
    Hs = new st(),
    hn = class {
      constructor(e, t, i = !1) {
        if (Array.isArray(e)) throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
        ((this.isBufferAttribute = !0),
          (this.name = ""),
          (this.array = e),
          (this.itemSize = t),
          (this.count = e !== void 0 ? e.length / t : 0),
          (this.normalized = i),
          (this.usage = Jc),
          (this.updateRanges = []),
          (this.gpuType = ti),
          (this.version = 0));
      }
      onUploadCallback() {}
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
      setUsage(e) {
        return ((this.usage = e), this);
      }
      addUpdateRange(e, t) {
        this.updateRanges.push({ start: e, count: t });
      }
      clearUpdateRanges() {
        this.updateRanges.length = 0;
      }
      copy(e) {
        return (
          (this.name = e.name),
          (this.array = new e.array.constructor(e.array)),
          (this.itemSize = e.itemSize),
          (this.count = e.count),
          (this.normalized = e.normalized),
          (this.usage = e.usage),
          (this.gpuType = e.gpuType),
          this
        );
      }
      copyAt(e, t, i) {
        ((e *= this.itemSize), (i *= t.itemSize));
        for (let r = 0, s = this.itemSize; r < s; r++) this.array[e + r] = t.array[i + r];
        return this;
      }
      copyArray(e) {
        return (this.array.set(e), this);
      }
      applyMatrix3(e) {
        if (this.itemSize === 2) for (let t = 0, i = this.count; t < i; t++) (Hs.fromBufferAttribute(this, t), Hs.applyMatrix3(e), this.setXY(t, Hs.x, Hs.y));
        else if (this.itemSize === 3)
          for (let t = 0, i = this.count; t < i; t++) (At.fromBufferAttribute(this, t), At.applyMatrix3(e), this.setXYZ(t, At.x, At.y, At.z));
        return this;
      }
      applyMatrix4(e) {
        for (let t = 0, i = this.count; t < i; t++) (At.fromBufferAttribute(this, t), At.applyMatrix4(e), this.setXYZ(t, At.x, At.y, At.z));
        return this;
      }
      applyNormalMatrix(e) {
        for (let t = 0, i = this.count; t < i; t++) (At.fromBufferAttribute(this, t), At.applyNormalMatrix(e), this.setXYZ(t, At.x, At.y, At.z));
        return this;
      }
      transformDirection(e) {
        for (let t = 0, i = this.count; t < i; t++) (At.fromBufferAttribute(this, t), At.transformDirection(e), this.setXYZ(t, At.x, At.y, At.z));
        return this;
      }
      set(e, t = 0) {
        return (this.array.set(e, t), this);
      }
      getComponent(e, t) {
        let i = this.array[e * this.itemSize + t];
        return (this.normalized && (i = as(i, this.array)), i);
      }
      setComponent(e, t, i) {
        return (this.normalized && (i = nn(i, this.array)), (this.array[e * this.itemSize + t] = i), this);
      }
      getX(e) {
        let t = this.array[e * this.itemSize];
        return (this.normalized && (t = as(t, this.array)), t);
      }
      setX(e, t) {
        return (this.normalized && (t = nn(t, this.array)), (this.array[e * this.itemSize] = t), this);
      }
      getY(e) {
        let t = this.array[e * this.itemSize + 1];
        return (this.normalized && (t = as(t, this.array)), t);
      }
      setY(e, t) {
        return (this.normalized && (t = nn(t, this.array)), (this.array[e * this.itemSize + 1] = t), this);
      }
      getZ(e) {
        let t = this.array[e * this.itemSize + 2];
        return (this.normalized && (t = as(t, this.array)), t);
      }
      setZ(e, t) {
        return (this.normalized && (t = nn(t, this.array)), (this.array[e * this.itemSize + 2] = t), this);
      }
      getW(e) {
        let t = this.array[e * this.itemSize + 3];
        return (this.normalized && (t = as(t, this.array)), t);
      }
      setW(e, t) {
        return (this.normalized && (t = nn(t, this.array)), (this.array[e * this.itemSize + 3] = t), this);
      }
      setXY(e, t, i) {
        return (
          (e *= this.itemSize),
          this.normalized && ((t = nn(t, this.array)), (i = nn(i, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          this
        );
      }
      setXYZ(e, t, i, r) {
        return (
          (e *= this.itemSize),
          this.normalized && ((t = nn(t, this.array)), (i = nn(i, this.array)), (r = nn(r, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          (this.array[e + 2] = r),
          this
        );
      }
      setXYZW(e, t, i, r, s) {
        return (
          (e *= this.itemSize),
          this.normalized && ((t = nn(t, this.array)), (i = nn(i, this.array)), (r = nn(r, this.array)), (s = nn(s, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          (this.array[e + 2] = r),
          (this.array[e + 3] = s),
          this
        );
      }
      onUpload(e) {
        return ((this.onUploadCallback = e), this);
      }
      clone() {
        return new this.constructor(this.array, this.itemSize).copy(this);
      }
      toJSON() {
        let e = { itemSize: this.itemSize, type: this.array.constructor.name, array: Array.from(this.array), normalized: this.normalized };
        return (this.name !== "" && (e.name = this.name), this.usage !== Jc && (e.usage = this.usage), e);
      }
    };
  var pa = class extends hn {
    constructor(e, t, i) {
      super(new Uint16Array(e), t, i);
    }
  };
  var ma = class extends hn {
    constructor(e, t, i) {
      super(new Uint32Array(e), t, i);
    }
  };
  var _n = class extends hn {
      constructor(e, t, i) {
        super(new Float32Array(e), t, i);
      }
    },
    Ad = 0,
    vn = new Et(),
    go = new In(),
    gr = new G(),
    cn = new Yi(),
    hs = new Yi(),
    Nt = new G(),
    Ti = class n extends bi {
      constructor() {
        (super(),
          (this.isBufferGeometry = !0),
          Object.defineProperty(this, "id", { value: Ad++ }),
          (this.uuid = Ss()),
          (this.name = ""),
          (this.type = "BufferGeometry"),
          (this.index = null),
          (this.indirect = null),
          (this.attributes = {}),
          (this.morphAttributes = {}),
          (this.morphTargetsRelative = !1),
          (this.groups = []),
          (this.boundingBox = null),
          (this.boundingSphere = null),
          (this.drawRange = { start: 0, count: 1 / 0 }),
          (this.userData = {}));
      }
      getIndex() {
        return this.index;
      }
      setIndex(e) {
        return (Array.isArray(e) ? (this.index = new (iu(e) ? ma : pa)(e, 1)) : (this.index = e), this);
      }
      setIndirect(e) {
        return ((this.indirect = e), this);
      }
      getIndirect() {
        return this.indirect;
      }
      getAttribute(e) {
        return this.attributes[e];
      }
      setAttribute(e, t) {
        return ((this.attributes[e] = t), this);
      }
      deleteAttribute(e) {
        return (delete this.attributes[e], this);
      }
      hasAttribute(e) {
        return this.attributes[e] !== void 0;
      }
      addGroup(e, t, i = 0) {
        this.groups.push({ start: e, count: t, materialIndex: i });
      }
      clearGroups() {
        this.groups = [];
      }
      setDrawRange(e, t) {
        ((this.drawRange.start = e), (this.drawRange.count = t));
      }
      applyMatrix4(e) {
        let t = this.attributes.position;
        t !== void 0 && (t.applyMatrix4(e), (t.needsUpdate = !0));
        let i = this.attributes.normal;
        if (i !== void 0) {
          let s = new Ye().getNormalMatrix(e);
          (i.applyNormalMatrix(s), (i.needsUpdate = !0));
        }
        let r = this.attributes.tangent;
        return (
          r !== void 0 && (r.transformDirection(e), (r.needsUpdate = !0)),
          this.boundingBox !== null && this.computeBoundingBox(),
          this.boundingSphere !== null && this.computeBoundingSphere(),
          this
        );
      }
      applyQuaternion(e) {
        return (vn.makeRotationFromQuaternion(e), this.applyMatrix4(vn), this);
      }
      rotateX(e) {
        return (vn.makeRotationX(e), this.applyMatrix4(vn), this);
      }
      rotateY(e) {
        return (vn.makeRotationY(e), this.applyMatrix4(vn), this);
      }
      rotateZ(e) {
        return (vn.makeRotationZ(e), this.applyMatrix4(vn), this);
      }
      translate(e, t, i) {
        return (vn.makeTranslation(e, t, i), this.applyMatrix4(vn), this);
      }
      scale(e, t, i) {
        return (vn.makeScale(e, t, i), this.applyMatrix4(vn), this);
      }
      lookAt(e) {
        return (go.lookAt(e), go.updateMatrix(), this.applyMatrix4(go.matrix), this);
      }
      center() {
        return (this.computeBoundingBox(), this.boundingBox.getCenter(gr).negate(), this.translate(gr.x, gr.y, gr.z), this);
      }
      setFromPoints(e) {
        let t = this.getAttribute("position");
        if (t === void 0) {
          let i = [];
          for (let r = 0, s = e.length; r < s; r++) {
            let a = e[r];
            i.push(a.x, a.y, a.z || 0);
          }
          this.setAttribute("position", new _n(i, 3));
        } else {
          for (let i = 0, r = t.count; i < r; i++) {
            let s = e[i];
            t.setXYZ(i, s.x, s.y, s.z || 0);
          }
          (e.length > t.count && console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),
            (t.needsUpdate = !0));
        }
        return this;
      }
      computeBoundingBox() {
        this.boundingBox === null && (this.boundingBox = new Yi());
        let e = this.attributes.position,
          t = this.morphAttributes.position;
        if (e && e.isGLBufferAttribute) {
          (console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.", this),
            this.boundingBox.set(new G(-1 / 0, -1 / 0, -1 / 0), new G(1 / 0, 1 / 0, 1 / 0)));
          return;
        }
        if (e !== void 0) {
          if ((this.boundingBox.setFromBufferAttribute(e), t))
            for (let i = 0, r = t.length; i < r; i++) {
              let s = t[i];
              (cn.setFromBufferAttribute(s),
                this.morphTargetsRelative
                  ? (Nt.addVectors(this.boundingBox.min, cn.min),
                    this.boundingBox.expandByPoint(Nt),
                    Nt.addVectors(this.boundingBox.max, cn.max),
                    this.boundingBox.expandByPoint(Nt))
                  : (this.boundingBox.expandByPoint(cn.min), this.boundingBox.expandByPoint(cn.max)));
            }
        } else this.boundingBox.makeEmpty();
        (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) &&
          console.error(
            'THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',
            this,
          );
      }
      computeBoundingSphere() {
        this.boundingSphere === null && (this.boundingSphere = new gs());
        let e = this.attributes.position,
          t = this.morphAttributes.position;
        if (e && e.isGLBufferAttribute) {
          (console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.", this),
            this.boundingSphere.set(new G(), 1 / 0));
          return;
        }
        if (e) {
          let i = this.boundingSphere.center;
          if ((cn.setFromBufferAttribute(e), t))
            for (let s = 0, a = t.length; s < a; s++) {
              let o = t[s];
              (hs.setFromBufferAttribute(o),
                this.morphTargetsRelative
                  ? (Nt.addVectors(cn.min, hs.min), cn.expandByPoint(Nt), Nt.addVectors(cn.max, hs.max), cn.expandByPoint(Nt))
                  : (cn.expandByPoint(hs.min), cn.expandByPoint(hs.max)));
            }
          cn.getCenter(i);
          let r = 0;
          for (let s = 0, a = e.count; s < a; s++) (Nt.fromBufferAttribute(e, s), (r = Math.max(r, i.distanceToSquared(Nt))));
          if (t)
            for (let s = 0, a = t.length; s < a; s++) {
              let o = t[s],
                l = this.morphTargetsRelative;
              for (let c = 0, h = o.count; c < h; c++)
                (Nt.fromBufferAttribute(o, c), l && (gr.fromBufferAttribute(e, c), Nt.add(gr)), (r = Math.max(r, i.distanceToSquared(Nt))));
            }
          ((this.boundingSphere.radius = Math.sqrt(r)),
            isNaN(this.boundingSphere.radius) &&
              console.error(
                'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',
                this,
              ));
        }
      }
      computeTangents() {
        let e = this.index,
          t = this.attributes;
        if (e === null || t.position === void 0 || t.normal === void 0 || t.uv === void 0) {
          console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");
          return;
        }
        let i = t.position,
          r = t.normal,
          s = t.uv;
        this.hasAttribute("tangent") === !1 && this.setAttribute("tangent", new hn(new Float32Array(4 * i.count), 4));
        let a = this.getAttribute("tangent"),
          o = [],
          l = [];
        for (let I = 0; I < i.count; I++) ((o[I] = new G()), (l[I] = new G()));
        let c = new G(),
          h = new G(),
          f = new G(),
          d = new st(),
          m = new st(),
          g = new st(),
          v = new G(),
          p = new G();
        function u(I, x, M) {
          (c.fromBufferAttribute(i, I),
            h.fromBufferAttribute(i, x),
            f.fromBufferAttribute(i, M),
            d.fromBufferAttribute(s, I),
            m.fromBufferAttribute(s, x),
            g.fromBufferAttribute(s, M),
            h.sub(c),
            f.sub(c),
            m.sub(d),
            g.sub(d));
          let R = 1 / (m.x * g.y - g.x * m.y);
          isFinite(R) &&
            (v.copy(h).multiplyScalar(g.y).addScaledVector(f, -m.y).multiplyScalar(R),
            p.copy(f).multiplyScalar(m.x).addScaledVector(h, -g.x).multiplyScalar(R),
            o[I].add(v),
            o[x].add(v),
            o[M].add(v),
            l[I].add(p),
            l[x].add(p),
            l[M].add(p));
        }
        let S = this.groups;
        S.length === 0 && (S = [{ start: 0, count: e.count }]);
        for (let I = 0, x = S.length; I < x; ++I) {
          let M = S[I],
            R = M.start,
            H = M.count;
          for (let L = R, W = R + H; L < W; L += 3) u(e.getX(L + 0), e.getX(L + 1), e.getX(L + 2));
        }
        let b = new G(),
          y = new G(),
          P = new G(),
          E = new G();
        function A(I) {
          (P.fromBufferAttribute(r, I), E.copy(P));
          let x = o[I];
          (b.copy(x), b.sub(P.multiplyScalar(P.dot(x))).normalize(), y.crossVectors(E, x));
          let R = y.dot(l[I]) < 0 ? -1 : 1;
          a.setXYZW(I, b.x, b.y, b.z, R);
        }
        for (let I = 0, x = S.length; I < x; ++I) {
          let M = S[I],
            R = M.start,
            H = M.count;
          for (let L = R, W = R + H; L < W; L += 3) (A(e.getX(L + 0)), A(e.getX(L + 1)), A(e.getX(L + 2)));
        }
      }
      computeVertexNormals() {
        let e = this.index,
          t = this.getAttribute("position");
        if (t !== void 0) {
          let i = this.getAttribute("normal");
          if (i === void 0) ((i = new hn(new Float32Array(t.count * 3), 3)), this.setAttribute("normal", i));
          else for (let d = 0, m = i.count; d < m; d++) i.setXYZ(d, 0, 0, 0);
          let r = new G(),
            s = new G(),
            a = new G(),
            o = new G(),
            l = new G(),
            c = new G(),
            h = new G(),
            f = new G();
          if (e)
            for (let d = 0, m = e.count; d < m; d += 3) {
              let g = e.getX(d + 0),
                v = e.getX(d + 1),
                p = e.getX(d + 2);
              (r.fromBufferAttribute(t, g),
                s.fromBufferAttribute(t, v),
                a.fromBufferAttribute(t, p),
                h.subVectors(a, s),
                f.subVectors(r, s),
                h.cross(f),
                o.fromBufferAttribute(i, g),
                l.fromBufferAttribute(i, v),
                c.fromBufferAttribute(i, p),
                o.add(h),
                l.add(h),
                c.add(h),
                i.setXYZ(g, o.x, o.y, o.z),
                i.setXYZ(v, l.x, l.y, l.z),
                i.setXYZ(p, c.x, c.y, c.z));
            }
          else
            for (let d = 0, m = t.count; d < m; d += 3)
              (r.fromBufferAttribute(t, d + 0),
                s.fromBufferAttribute(t, d + 1),
                a.fromBufferAttribute(t, d + 2),
                h.subVectors(a, s),
                f.subVectors(r, s),
                h.cross(f),
                i.setXYZ(d + 0, h.x, h.y, h.z),
                i.setXYZ(d + 1, h.x, h.y, h.z),
                i.setXYZ(d + 2, h.x, h.y, h.z));
          (this.normalizeNormals(), (i.needsUpdate = !0));
        }
      }
      normalizeNormals() {
        let e = this.attributes.normal;
        for (let t = 0, i = e.count; t < i; t++) (Nt.fromBufferAttribute(e, t), Nt.normalize(), e.setXYZ(t, Nt.x, Nt.y, Nt.z));
      }
      toNonIndexed() {
        function e(o, l) {
          let c = o.array,
            h = o.itemSize,
            f = o.normalized,
            d = new c.constructor(l.length * h),
            m = 0,
            g = 0;
          for (let v = 0, p = l.length; v < p; v++) {
            o.isInterleavedBufferAttribute ? (m = l[v] * o.data.stride + o.offset) : (m = l[v] * h);
            for (let u = 0; u < h; u++) d[g++] = c[m++];
          }
          return new hn(d, h, f);
        }
        if (this.index === null) return (console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this);
        let t = new n(),
          i = this.index.array,
          r = this.attributes;
        for (let o in r) {
          let l = r[o],
            c = e(l, i);
          t.setAttribute(o, c);
        }
        let s = this.morphAttributes;
        for (let o in s) {
          let l = [],
            c = s[o];
          for (let h = 0, f = c.length; h < f; h++) {
            let d = c[h],
              m = e(d, i);
            l.push(m);
          }
          t.morphAttributes[o] = l;
        }
        t.morphTargetsRelative = this.morphTargetsRelative;
        let a = this.groups;
        for (let o = 0, l = a.length; o < l; o++) {
          let c = a[o];
          t.addGroup(c.start, c.count, c.materialIndex);
        }
        return t;
      }
      toJSON() {
        let e = { metadata: { version: 4.6, type: "BufferGeometry", generator: "BufferGeometry.toJSON" } };
        if (
          ((e.uuid = this.uuid),
          (e.type = this.type),
          this.name !== "" && (e.name = this.name),
          Object.keys(this.userData).length > 0 && (e.userData = this.userData),
          this.parameters !== void 0)
        ) {
          let l = this.parameters;
          for (let c in l) l[c] !== void 0 && (e[c] = l[c]);
          return e;
        }
        e.data = { attributes: {} };
        let t = this.index;
        t !== null && (e.data.index = { type: t.array.constructor.name, array: Array.prototype.slice.call(t.array) });
        let i = this.attributes;
        for (let l in i) {
          let c = i[l];
          e.data.attributes[l] = c.toJSON(e.data);
        }
        let r = {},
          s = !1;
        for (let l in this.morphAttributes) {
          let c = this.morphAttributes[l],
            h = [];
          for (let f = 0, d = c.length; f < d; f++) {
            let m = c[f];
            h.push(m.toJSON(e.data));
          }
          h.length > 0 && ((r[l] = h), (s = !0));
        }
        s && ((e.data.morphAttributes = r), (e.data.morphTargetsRelative = this.morphTargetsRelative));
        let a = this.groups;
        a.length > 0 && (e.data.groups = JSON.parse(JSON.stringify(a)));
        let o = this.boundingSphere;
        return (o !== null && (e.data.boundingSphere = { center: o.center.toArray(), radius: o.radius }), e);
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.index = null), (this.attributes = {}), (this.morphAttributes = {}), (this.groups = []), (this.boundingBox = null), (this.boundingSphere = null));
        let t = {};
        this.name = e.name;
        let i = e.index;
        i !== null && this.setIndex(i.clone(t));
        let r = e.attributes;
        for (let c in r) {
          let h = r[c];
          this.setAttribute(c, h.clone(t));
        }
        let s = e.morphAttributes;
        for (let c in s) {
          let h = [],
            f = s[c];
          for (let d = 0, m = f.length; d < m; d++) h.push(f[d].clone(t));
          this.morphAttributes[c] = h;
        }
        this.morphTargetsRelative = e.morphTargetsRelative;
        let a = e.groups;
        for (let c = 0, h = a.length; c < h; c++) {
          let f = a[c];
          this.addGroup(f.start, f.count, f.materialIndex);
        }
        let o = e.boundingBox;
        o !== null && (this.boundingBox = o.clone());
        let l = e.boundingSphere;
        return (
          l !== null && (this.boundingSphere = l.clone()),
          (this.drawRange.start = e.drawRange.start),
          (this.drawRange.count = e.drawRange.count),
          (this.userData = e.userData),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
    },
    dh = new Et(),
    Fi = new xl(),
    Gs = new gs(),
    ph = new G(),
    Ws = new G(),
    Xs = new G(),
    qs = new G(),
    vo = new G(),
    Ys = new G(),
    mh = new G(),
    Zs = new G(),
    Ft = class extends In {
      constructor(e = new Ti(), t = new da()) {
        (super(), (this.isMesh = !0), (this.type = "Mesh"), (this.geometry = e), (this.material = t), this.updateMorphTargets());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          e.morphTargetInfluences !== void 0 && (this.morphTargetInfluences = e.morphTargetInfluences.slice()),
          e.morphTargetDictionary !== void 0 && (this.morphTargetDictionary = Object.assign({}, e.morphTargetDictionary)),
          (this.material = Array.isArray(e.material) ? e.material.slice() : e.material),
          (this.geometry = e.geometry),
          this
        );
      }
      updateMorphTargets() {
        let t = this.geometry.morphAttributes,
          i = Object.keys(t);
        if (i.length > 0) {
          let r = t[i[0]];
          if (r !== void 0) {
            ((this.morphTargetInfluences = []), (this.morphTargetDictionary = {}));
            for (let s = 0, a = r.length; s < a; s++) {
              let o = r[s].name || String(s);
              (this.morphTargetInfluences.push(0), (this.morphTargetDictionary[o] = s));
            }
          }
        }
      }
      getVertexPosition(e, t) {
        let i = this.geometry,
          r = i.attributes.position,
          s = i.morphAttributes.position,
          a = i.morphTargetsRelative;
        t.fromBufferAttribute(r, e);
        let o = this.morphTargetInfluences;
        if (s && o) {
          Ys.set(0, 0, 0);
          for (let l = 0, c = s.length; l < c; l++) {
            let h = o[l],
              f = s[l];
            h !== 0 && (vo.fromBufferAttribute(f, e), a ? Ys.addScaledVector(vo, h) : Ys.addScaledVector(vo.sub(t), h));
          }
          t.add(Ys);
        }
        return t;
      }
      raycast(e, t) {
        let i = this.geometry,
          r = this.material,
          s = this.matrixWorld;
        r !== void 0 &&
          (i.boundingSphere === null && i.computeBoundingSphere(),
          Gs.copy(i.boundingSphere),
          Gs.applyMatrix4(s),
          Fi.copy(e.ray).recast(e.near),
          !(Gs.containsPoint(Fi.origin) === !1 && (Fi.intersectSphere(Gs, ph) === null || Fi.origin.distanceToSquared(ph) > (e.far - e.near) ** 2)) &&
            (dh.copy(s).invert(),
            Fi.copy(e.ray).applyMatrix4(dh),
            !(i.boundingBox !== null && Fi.intersectsBox(i.boundingBox) === !1) && this._computeIntersections(e, t, Fi)));
      }
      _computeIntersections(e, t, i) {
        let r,
          s = this.geometry,
          a = this.material,
          o = s.index,
          l = s.attributes.position,
          c = s.attributes.uv,
          h = s.attributes.uv1,
          f = s.attributes.normal,
          d = s.groups,
          m = s.drawRange;
        if (o !== null)
          if (Array.isArray(a))
            for (let g = 0, v = d.length; g < v; g++) {
              let p = d[g],
                u = a[p.materialIndex],
                S = Math.max(p.start, m.start),
                b = Math.min(o.count, Math.min(p.start + p.count, m.start + m.count));
              for (let y = S, P = b; y < P; y += 3) {
                let E = o.getX(y),
                  A = o.getX(y + 1),
                  I = o.getX(y + 2);
                ((r = $s(this, u, e, i, c, h, f, E, A, I)), r && ((r.faceIndex = Math.floor(y / 3)), (r.face.materialIndex = p.materialIndex), t.push(r)));
              }
            }
          else {
            let g = Math.max(0, m.start),
              v = Math.min(o.count, m.start + m.count);
            for (let p = g, u = v; p < u; p += 3) {
              let S = o.getX(p),
                b = o.getX(p + 1),
                y = o.getX(p + 2);
              ((r = $s(this, a, e, i, c, h, f, S, b, y)), r && ((r.faceIndex = Math.floor(p / 3)), t.push(r)));
            }
          }
        else if (l !== void 0)
          if (Array.isArray(a))
            for (let g = 0, v = d.length; g < v; g++) {
              let p = d[g],
                u = a[p.materialIndex],
                S = Math.max(p.start, m.start),
                b = Math.min(l.count, Math.min(p.start + p.count, m.start + m.count));
              for (let y = S, P = b; y < P; y += 3) {
                let E = y,
                  A = y + 1,
                  I = y + 2;
                ((r = $s(this, u, e, i, c, h, f, E, A, I)), r && ((r.faceIndex = Math.floor(y / 3)), (r.face.materialIndex = p.materialIndex), t.push(r)));
              }
            }
          else {
            let g = Math.max(0, m.start),
              v = Math.min(l.count, m.start + m.count);
            for (let p = g, u = v; p < u; p += 3) {
              let S = p,
                b = p + 1,
                y = p + 2;
              ((r = $s(this, a, e, i, c, h, f, S, b, y)), r && ((r.faceIndex = Math.floor(p / 3)), t.push(r)));
            }
          }
      }
    };
  function Ed(n, e, t, i, r, s, a, o) {
    let l;
    if ((e.side === rn ? (l = i.intersectTriangle(a, s, r, !0, o)) : (l = i.intersectTriangle(r, s, a, e.side === Si, o)), l === null)) return null;
    (Zs.copy(o), Zs.applyMatrix4(n.matrixWorld));
    let c = t.ray.origin.distanceTo(Zs);
    return c < t.near || c > t.far ? null : { distance: c, point: Zs.clone(), object: n };
  }
  function $s(n, e, t, i, r, s, a, o, l, c) {
    (n.getVertexPosition(o, Ws), n.getVertexPosition(l, Xs), n.getVertexPosition(c, qs));
    let h = Ed(n, e, t, i, Ws, Xs, qs, mh);
    if (h) {
      let f = new G();
      (Hi.getBarycoord(mh, Ws, Xs, qs, f),
        r && (h.uv = Hi.getInterpolatedAttribute(r, o, l, c, f, new st())),
        s && (h.uv1 = Hi.getInterpolatedAttribute(s, o, l, c, f, new st())),
        a && ((h.normal = Hi.getInterpolatedAttribute(a, o, l, c, f, new G())), h.normal.dot(i.direction) > 0 && h.normal.multiplyScalar(-1)));
      let d = { a: o, b: l, c, normal: new G(), materialIndex: 0 };
      (Hi.getNormal(Ws, Xs, qs, d.normal), (h.face = d), (h.barycoord = f));
    }
    return h;
  }
  var vs = class n extends Ti {
    constructor(e = 1, t = 1, i = 1, r = 1, s = 1, a = 1) {
      (super(), (this.type = "BoxGeometry"), (this.parameters = { width: e, height: t, depth: i, widthSegments: r, heightSegments: s, depthSegments: a }));
      let o = this;
      ((r = Math.floor(r)), (s = Math.floor(s)), (a = Math.floor(a)));
      let l = [],
        c = [],
        h = [],
        f = [],
        d = 0,
        m = 0;
      (g("z", "y", "x", -1, -1, i, t, e, a, s, 0),
        g("z", "y", "x", 1, -1, i, t, -e, a, s, 1),
        g("x", "z", "y", 1, 1, e, i, t, r, a, 2),
        g("x", "z", "y", 1, -1, e, i, -t, r, a, 3),
        g("x", "y", "z", 1, -1, e, t, i, r, s, 4),
        g("x", "y", "z", -1, -1, e, t, -i, r, s, 5),
        this.setIndex(l),
        this.setAttribute("position", new _n(c, 3)),
        this.setAttribute("normal", new _n(h, 3)),
        this.setAttribute("uv", new _n(f, 2)));
      function g(v, p, u, S, b, y, P, E, A, I, x) {
        let M = y / A,
          R = P / I,
          H = y / 2,
          L = P / 2,
          W = E / 2,
          $ = A + 1,
          O = I + 1,
          te = 0,
          k = 0,
          ne = new G();
        for (let ee = 0; ee < O; ee++) {
          let C = ee * R - L;
          for (let he = 0; he < $; he++) {
            let we = he * M - H;
            ((ne[v] = we * S),
              (ne[p] = C * b),
              (ne[u] = W),
              c.push(ne.x, ne.y, ne.z),
              (ne[v] = 0),
              (ne[p] = 0),
              (ne[u] = E > 0 ? 1 : -1),
              h.push(ne.x, ne.y, ne.z),
              f.push(he / A),
              f.push(1 - ee / I),
              (te += 1));
          }
        }
        for (let ee = 0; ee < I; ee++)
          for (let C = 0; C < A; C++) {
            let he = d + C + $ * ee,
              we = d + C + $ * (ee + 1),
              V = d + (C + 1) + $ * (ee + 1),
              j = d + (C + 1) + $ * ee;
            (l.push(he, we, j), l.push(we, V, j), (k += 6));
          }
        (o.addGroup(m, k, x), (m += k), (d += te));
      }
    }
    copy(e) {
      return (super.copy(e), (this.parameters = Object.assign({}, e.parameters)), this);
    }
    static fromJSON(e) {
      return new n(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
    }
  };
  function Lr(n) {
    let e = {};
    for (let t in n) {
      e[t] = {};
      for (let i in n[t]) {
        let r = n[t][i];
        r && (r.isColor || r.isMatrix3 || r.isMatrix4 || r.isVector2 || r.isVector3 || r.isVector4 || r.isTexture || r.isQuaternion)
          ? r.isRenderTargetTexture
            ? (console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."), (e[t][i] = null))
            : (e[t][i] = r.clone())
          : Array.isArray(r)
            ? (e[t][i] = r.slice())
            : (e[t][i] = r);
      }
    }
    return e;
  }
  function Jt(n) {
    let e = {};
    for (let t = 0; t < n.length; t++) {
      let i = Lr(n[t]);
      for (let r in i) e[r] = i[r];
    }
    return e;
  }
  function Cd(n) {
    let e = [];
    for (let t = 0; t < n.length; t++) e.push(n[t].clone());
    return e;
  }
  function su(n) {
    let e = n.getRenderTarget();
    return e === null ? n.outputColorSpace : e.isXRRenderTarget === !0 ? e.texture.colorSpace : Je.workingColorSpace;
  }
  var Rd = { clone: Lr, merge: Jt },
    Id = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
    Pd = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,
    Vt = class extends Pr {
      static get type() {
        return "ShaderMaterial";
      }
      constructor(e) {
        (super(),
          (this.isShaderMaterial = !0),
          (this.defines = {}),
          (this.uniforms = {}),
          (this.uniformsGroups = []),
          (this.vertexShader = Id),
          (this.fragmentShader = Pd),
          (this.linewidth = 1),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          (this.fog = !1),
          (this.lights = !1),
          (this.clipping = !1),
          (this.forceSinglePass = !0),
          (this.extensions = { clipCullDistance: !1, multiDraw: !1 }),
          (this.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0] }),
          (this.index0AttributeName = void 0),
          (this.uniformsNeedUpdate = !1),
          (this.glslVersion = null),
          e !== void 0 && this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.fragmentShader = e.fragmentShader),
          (this.vertexShader = e.vertexShader),
          (this.uniforms = Lr(e.uniforms)),
          (this.uniformsGroups = Cd(e.uniformsGroups)),
          (this.defines = Object.assign({}, e.defines)),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          (this.fog = e.fog),
          (this.lights = e.lights),
          (this.clipping = e.clipping),
          (this.extensions = Object.assign({}, e.extensions)),
          (this.glslVersion = e.glslVersion),
          this
        );
      }
      toJSON(e) {
        let t = super.toJSON(e);
        ((t.glslVersion = this.glslVersion), (t.uniforms = {}));
        for (let r in this.uniforms) {
          let a = this.uniforms[r].value;
          a && a.isTexture
            ? (t.uniforms[r] = { type: "t", value: a.toJSON(e).uuid })
            : a && a.isColor
              ? (t.uniforms[r] = { type: "c", value: a.getHex() })
              : a && a.isVector2
                ? (t.uniforms[r] = { type: "v2", value: a.toArray() })
                : a && a.isVector3
                  ? (t.uniforms[r] = { type: "v3", value: a.toArray() })
                  : a && a.isVector4
                    ? (t.uniforms[r] = { type: "v4", value: a.toArray() })
                    : a && a.isMatrix3
                      ? (t.uniforms[r] = { type: "m3", value: a.toArray() })
                      : a && a.isMatrix4
                        ? (t.uniforms[r] = { type: "m4", value: a.toArray() })
                        : (t.uniforms[r] = { value: a });
        }
        (Object.keys(this.defines).length > 0 && (t.defines = this.defines),
          (t.vertexShader = this.vertexShader),
          (t.fragmentShader = this.fragmentShader),
          (t.lights = this.lights),
          (t.clipping = this.clipping));
        let i = {};
        for (let r in this.extensions) this.extensions[r] === !0 && (i[r] = !0);
        return (Object.keys(i).length > 0 && (t.extensions = i), t);
      }
    },
    ga = class extends In {
      constructor() {
        (super(),
          (this.isCamera = !0),
          (this.type = "Camera"),
          (this.matrixWorldInverse = new Et()),
          (this.projectionMatrix = new Et()),
          (this.projectionMatrixInverse = new Et()),
          (this.coordinateSystem = ni));
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          this.matrixWorldInverse.copy(e.matrixWorldInverse),
          this.projectionMatrix.copy(e.projectionMatrix),
          this.projectionMatrixInverse.copy(e.projectionMatrixInverse),
          (this.coordinateSystem = e.coordinateSystem),
          this
        );
      }
      getWorldDirection(e) {
        return super.getWorldDirection(e).negate();
      }
      updateMatrixWorld(e) {
        (super.updateMatrixWorld(e), this.matrixWorldInverse.copy(this.matrixWorld).invert());
      }
      updateWorldMatrix(e, t) {
        (super.updateWorldMatrix(e, t), this.matrixWorldInverse.copy(this.matrixWorld).invert());
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    xi = new G(),
    gh = new st(),
    vh = new st(),
    Kt = class extends ga {
      constructor(e = 50, t = 1, i = 0.1, r = 2e3) {
        (super(),
          (this.isPerspectiveCamera = !0),
          (this.type = "PerspectiveCamera"),
          (this.fov = e),
          (this.zoom = 1),
          (this.near = i),
          (this.far = r),
          (this.focus = 10),
          (this.aspect = t),
          (this.view = null),
          (this.filmGauge = 35),
          (this.filmOffset = 0),
          this.updateProjectionMatrix());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          (this.fov = e.fov),
          (this.zoom = e.zoom),
          (this.near = e.near),
          (this.far = e.far),
          (this.focus = e.focus),
          (this.aspect = e.aspect),
          (this.view = e.view === null ? null : Object.assign({}, e.view)),
          (this.filmGauge = e.filmGauge),
          (this.filmOffset = e.filmOffset),
          this
        );
      }
      setFocalLength(e) {
        let t = (0.5 * this.getFilmHeight()) / e;
        ((this.fov = pl * 2 * Math.atan(t)), this.updateProjectionMatrix());
      }
      getFocalLength() {
        let e = Math.tan(Ja * 0.5 * this.fov);
        return (0.5 * this.getFilmHeight()) / e;
      }
      getEffectiveFOV() {
        return pl * 2 * Math.atan(Math.tan(Ja * 0.5 * this.fov) / this.zoom);
      }
      getFilmWidth() {
        return this.filmGauge * Math.min(this.aspect, 1);
      }
      getFilmHeight() {
        return this.filmGauge / Math.max(this.aspect, 1);
      }
      getViewBounds(e, t, i) {
        (xi.set(-1, -1, 0.5).applyMatrix4(this.projectionMatrixInverse),
          t.set(xi.x, xi.y).multiplyScalar(-e / xi.z),
          xi.set(1, 1, 0.5).applyMatrix4(this.projectionMatrixInverse),
          i.set(xi.x, xi.y).multiplyScalar(-e / xi.z));
      }
      getViewSize(e, t) {
        return (this.getViewBounds(e, gh, vh), t.subVectors(vh, gh));
      }
      setViewOffset(e, t, i, r, s, a) {
        ((this.aspect = e / t),
          this.view === null && (this.view = { enabled: !0, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }),
          (this.view.enabled = !0),
          (this.view.fullWidth = e),
          (this.view.fullHeight = t),
          (this.view.offsetX = i),
          (this.view.offsetY = r),
          (this.view.width = s),
          (this.view.height = a),
          this.updateProjectionMatrix());
      }
      clearViewOffset() {
        (this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix());
      }
      updateProjectionMatrix() {
        let e = this.near,
          t = (e * Math.tan(Ja * 0.5 * this.fov)) / this.zoom,
          i = 2 * t,
          r = this.aspect * i,
          s = -0.5 * r,
          a = this.view;
        if (this.view !== null && this.view.enabled) {
          let l = a.fullWidth,
            c = a.fullHeight;
          ((s += (a.offsetX * r) / l), (t -= (a.offsetY * i) / c), (r *= a.width / l), (i *= a.height / c));
        }
        let o = this.filmOffset;
        (o !== 0 && (s += (e * o) / this.getFilmWidth()),
          this.projectionMatrix.makePerspective(s, s + r, t, t - i, e, this.far, this.coordinateSystem),
          this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (
          (t.object.fov = this.fov),
          (t.object.zoom = this.zoom),
          (t.object.near = this.near),
          (t.object.far = this.far),
          (t.object.focus = this.focus),
          (t.object.aspect = this.aspect),
          this.view !== null && (t.object.view = Object.assign({}, this.view)),
          (t.object.filmGauge = this.filmGauge),
          (t.object.filmOffset = this.filmOffset),
          t
        );
      }
    },
    vr = -90,
    xr = 1,
    _l = class extends In {
      constructor(e, t, i) {
        (super(), (this.type = "CubeCamera"), (this.renderTarget = i), (this.coordinateSystem = null), (this.activeMipmapLevel = 0));
        let r = new Kt(vr, xr, e, t);
        ((r.layers = this.layers), this.add(r));
        let s = new Kt(vr, xr, e, t);
        ((s.layers = this.layers), this.add(s));
        let a = new Kt(vr, xr, e, t);
        ((a.layers = this.layers), this.add(a));
        let o = new Kt(vr, xr, e, t);
        ((o.layers = this.layers), this.add(o));
        let l = new Kt(vr, xr, e, t);
        ((l.layers = this.layers), this.add(l));
        let c = new Kt(vr, xr, e, t);
        ((c.layers = this.layers), this.add(c));
      }
      updateCoordinateSystem() {
        let e = this.coordinateSystem,
          t = this.children.concat(),
          [i, r, s, a, o, l] = t;
        for (let c of t) this.remove(c);
        if (e === ni)
          (i.up.set(0, 1, 0),
            i.lookAt(1, 0, 0),
            r.up.set(0, 1, 0),
            r.lookAt(-1, 0, 0),
            s.up.set(0, 0, -1),
            s.lookAt(0, 1, 0),
            a.up.set(0, 0, 1),
            a.lookAt(0, -1, 0),
            o.up.set(0, 1, 0),
            o.lookAt(0, 0, 1),
            l.up.set(0, 1, 0),
            l.lookAt(0, 0, -1));
        else if (e === ca)
          (i.up.set(0, -1, 0),
            i.lookAt(-1, 0, 0),
            r.up.set(0, -1, 0),
            r.lookAt(1, 0, 0),
            s.up.set(0, 0, 1),
            s.lookAt(0, 1, 0),
            a.up.set(0, 0, -1),
            a.lookAt(0, -1, 0),
            o.up.set(0, -1, 0),
            o.lookAt(0, 0, 1),
            l.up.set(0, -1, 0),
            l.lookAt(0, 0, -1));
        else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " + e);
        for (let c of t) (this.add(c), c.updateMatrixWorld());
      }
      update(e, t) {
        this.parent === null && this.updateMatrixWorld();
        let { renderTarget: i, activeMipmapLevel: r } = this;
        this.coordinateSystem !== e.coordinateSystem && ((this.coordinateSystem = e.coordinateSystem), this.updateCoordinateSystem());
        let [s, a, o, l, c, h] = this.children,
          f = e.getRenderTarget(),
          d = e.getActiveCubeFace(),
          m = e.getActiveMipmapLevel(),
          g = e.xr.enabled;
        e.xr.enabled = !1;
        let v = i.texture.generateMipmaps;
        ((i.texture.generateMipmaps = !1),
          e.setRenderTarget(i, 0, r),
          e.render(t, s),
          e.setRenderTarget(i, 1, r),
          e.render(t, a),
          e.setRenderTarget(i, 2, r),
          e.render(t, o),
          e.setRenderTarget(i, 3, r),
          e.render(t, l),
          e.setRenderTarget(i, 4, r),
          e.render(t, c),
          (i.texture.generateMipmaps = v),
          e.setRenderTarget(i, 5, r),
          e.render(t, h),
          e.setRenderTarget(f, d, m),
          (e.xr.enabled = g),
          (i.texture.needsPMREMUpdate = !0));
      }
    },
    va = class extends un {
      constructor(e, t, i, r, s, a, o, l, c, h) {
        ((e = e !== void 0 ? e : []), (t = t !== void 0 ? t : Er), super(e, t, i, r, s, a, o, l, c, h), (this.isCubeTexture = !0), (this.flipY = !1));
      }
      get images() {
        return this.image;
      }
      set images(e) {
        this.image = e;
      }
    },
    yl = class extends si {
      constructor(e = 1, t = {}) {
        (super(e, e, t), (this.isWebGLCubeRenderTarget = !0));
        let i = { width: e, height: e, depth: 1 },
          r = [i, i, i, i, i, i];
        ((this.texture = new va(r, t.mapping, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.format, t.type, t.anisotropy, t.colorSpace)),
          (this.texture.isRenderTargetTexture = !0),
          (this.texture.generateMipmaps = t.generateMipmaps !== void 0 ? t.generateMipmaps : !1),
          (this.texture.minFilter = t.minFilter !== void 0 ? t.minFilter : On));
      }
      fromEquirectangularTexture(e, t) {
        ((this.texture.type = t.type),
          (this.texture.colorSpace = t.colorSpace),
          (this.texture.generateMipmaps = t.generateMipmaps),
          (this.texture.minFilter = t.minFilter),
          (this.texture.magFilter = t.magFilter));
        let i = {
            uniforms: { tEquirect: { value: null } },
            vertexShader: `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,
            fragmentShader: `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`,
          },
          r = new vs(5, 5, 5),
          s = new Vt({
            name: "CubemapFromEquirect",
            uniforms: Lr(i.uniforms),
            vertexShader: i.vertexShader,
            fragmentShader: i.fragmentShader,
            side: rn,
            blending: yi,
          });
        s.uniforms.tEquirect.value = t;
        let a = new Ft(r, s),
          o = t.minFilter;
        return (
          t.minFilter === Xi && (t.minFilter = On),
          new _l(1, 10, this).update(e, a),
          (t.minFilter = o),
          a.geometry.dispose(),
          a.material.dispose(),
          this
        );
      }
      clear(e, t, i, r) {
        let s = e.getRenderTarget();
        for (let a = 0; a < 6; a++) (e.setRenderTarget(this, a), e.clear(t, i, r));
        e.setRenderTarget(s);
      }
    },
    xo = new G(),
    Ld = new G(),
    Ud = new Ye(),
    ei = class {
      constructor(e = new G(1, 0, 0), t = 0) {
        ((this.isPlane = !0), (this.normal = e), (this.constant = t));
      }
      set(e, t) {
        return (this.normal.copy(e), (this.constant = t), this);
      }
      setComponents(e, t, i, r) {
        return (this.normal.set(e, t, i), (this.constant = r), this);
      }
      setFromNormalAndCoplanarPoint(e, t) {
        return (this.normal.copy(e), (this.constant = -t.dot(this.normal)), this);
      }
      setFromCoplanarPoints(e, t, i) {
        let r = xo.subVectors(i, t).cross(Ld.subVectors(e, t)).normalize();
        return (this.setFromNormalAndCoplanarPoint(r, e), this);
      }
      copy(e) {
        return (this.normal.copy(e.normal), (this.constant = e.constant), this);
      }
      normalize() {
        let e = 1 / this.normal.length();
        return (this.normal.multiplyScalar(e), (this.constant *= e), this);
      }
      negate() {
        return ((this.constant *= -1), this.normal.negate(), this);
      }
      distanceToPoint(e) {
        return this.normal.dot(e) + this.constant;
      }
      distanceToSphere(e) {
        return this.distanceToPoint(e.center) - e.radius;
      }
      projectPoint(e, t) {
        return t.copy(e).addScaledVector(this.normal, -this.distanceToPoint(e));
      }
      intersectLine(e, t) {
        let i = e.delta(xo),
          r = this.normal.dot(i);
        if (r === 0) return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
        let s = -(e.start.dot(this.normal) + this.constant) / r;
        return s < 0 || s > 1 ? null : t.copy(e.start).addScaledVector(i, s);
      }
      intersectsLine(e) {
        let t = this.distanceToPoint(e.start),
          i = this.distanceToPoint(e.end);
        return (t < 0 && i > 0) || (i < 0 && t > 0);
      }
      intersectsBox(e) {
        return e.intersectsPlane(this);
      }
      intersectsSphere(e) {
        return e.intersectsPlane(this);
      }
      coplanarPoint(e) {
        return e.copy(this.normal).multiplyScalar(-this.constant);
      }
      applyMatrix4(e, t) {
        let i = t || Ud.getNormalMatrix(e),
          r = this.coplanarPoint(xo).applyMatrix4(e),
          s = this.normal.applyMatrix3(i).normalize();
        return ((this.constant = -r.dot(s)), this);
      }
      translate(e) {
        return ((this.constant -= e.dot(this.normal)), this);
      }
      equals(e) {
        return e.normal.equals(this.normal) && e.constant === this.constant;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    Oi = new gs(),
    Js = new G(),
    xa = class {
      constructor(e = new ei(), t = new ei(), i = new ei(), r = new ei(), s = new ei(), a = new ei()) {
        this.planes = [e, t, i, r, s, a];
      }
      set(e, t, i, r, s, a) {
        let o = this.planes;
        return (o[0].copy(e), o[1].copy(t), o[2].copy(i), o[3].copy(r), o[4].copy(s), o[5].copy(a), this);
      }
      copy(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) t[i].copy(e.planes[i]);
        return this;
      }
      setFromProjectionMatrix(e, t = ni) {
        let i = this.planes,
          r = e.elements,
          s = r[0],
          a = r[1],
          o = r[2],
          l = r[3],
          c = r[4],
          h = r[5],
          f = r[6],
          d = r[7],
          m = r[8],
          g = r[9],
          v = r[10],
          p = r[11],
          u = r[12],
          S = r[13],
          b = r[14],
          y = r[15];
        if (
          (i[0].setComponents(l - s, d - c, p - m, y - u).normalize(),
          i[1].setComponents(l + s, d + c, p + m, y + u).normalize(),
          i[2].setComponents(l + a, d + h, p + g, y + S).normalize(),
          i[3].setComponents(l - a, d - h, p - g, y - S).normalize(),
          i[4].setComponents(l - o, d - f, p - v, y - b).normalize(),
          t === ni)
        )
          i[5].setComponents(l + o, d + f, p + v, y + b).normalize();
        else if (t === ca) i[5].setComponents(o, f, v, b).normalize();
        else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
        return this;
      }
      intersectsObject(e) {
        if (e.boundingSphere !== void 0) (e.boundingSphere === null && e.computeBoundingSphere(), Oi.copy(e.boundingSphere).applyMatrix4(e.matrixWorld));
        else {
          let t = e.geometry;
          (t.boundingSphere === null && t.computeBoundingSphere(), Oi.copy(t.boundingSphere).applyMatrix4(e.matrixWorld));
        }
        return this.intersectsSphere(Oi);
      }
      intersectsSprite(e) {
        return (Oi.center.set(0, 0, 0), (Oi.radius = 0.7071067811865476), Oi.applyMatrix4(e.matrixWorld), this.intersectsSphere(Oi));
      }
      intersectsSphere(e) {
        let t = this.planes,
          i = e.center,
          r = -e.radius;
        for (let s = 0; s < 6; s++) if (t[s].distanceToPoint(i) < r) return !1;
        return !0;
      }
      intersectsBox(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) {
          let r = t[i];
          if (
            ((Js.x = r.normal.x > 0 ? e.max.x : e.min.x),
            (Js.y = r.normal.y > 0 ? e.max.y : e.min.y),
            (Js.z = r.normal.z > 0 ? e.max.z : e.min.z),
            r.distanceToPoint(Js) < 0)
          )
            return !1;
        }
        return !0;
      }
      containsPoint(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) if (t[i].distanceToPoint(e) < 0) return !1;
        return !0;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    };
  function au() {
    let n = null,
      e = !1,
      t = null,
      i = null;
    function r(s, a) {
      (t(s, a), (i = n.requestAnimationFrame(r)));
    }
    return {
      start: function () {
        e !== !0 && t !== null && ((i = n.requestAnimationFrame(r)), (e = !0));
      },
      stop: function () {
        (n.cancelAnimationFrame(i), (e = !1));
      },
      setAnimationLoop: function (s) {
        t = s;
      },
      setContext: function (s) {
        n = s;
      },
    };
  }
  function Dd(n) {
    let e = new WeakMap();
    function t(o, l) {
      let c = o.array,
        h = o.usage,
        f = c.byteLength,
        d = n.createBuffer();
      (n.bindBuffer(l, d), n.bufferData(l, c, h), o.onUploadCallback());
      let m;
      if (c instanceof Float32Array) m = n.FLOAT;
      else if (c instanceof Uint16Array) o.isFloat16BufferAttribute ? (m = n.HALF_FLOAT) : (m = n.UNSIGNED_SHORT);
      else if (c instanceof Int16Array) m = n.SHORT;
      else if (c instanceof Uint32Array) m = n.UNSIGNED_INT;
      else if (c instanceof Int32Array) m = n.INT;
      else if (c instanceof Int8Array) m = n.BYTE;
      else if (c instanceof Uint8Array) m = n.UNSIGNED_BYTE;
      else if (c instanceof Uint8ClampedArray) m = n.UNSIGNED_BYTE;
      else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: " + c);
      return { buffer: d, type: m, bytesPerElement: c.BYTES_PER_ELEMENT, version: o.version, size: f };
    }
    function i(o, l, c) {
      let h = l.array,
        f = l.updateRanges;
      if ((n.bindBuffer(c, o), f.length === 0)) n.bufferSubData(c, 0, h);
      else {
        f.sort((m, g) => m.start - g.start);
        let d = 0;
        for (let m = 1; m < f.length; m++) {
          let g = f[d],
            v = f[m];
          v.start <= g.start + g.count + 1 ? (g.count = Math.max(g.count, v.start + v.count - g.start)) : (++d, (f[d] = v));
        }
        f.length = d + 1;
        for (let m = 0, g = f.length; m < g; m++) {
          let v = f[m];
          n.bufferSubData(c, v.start * h.BYTES_PER_ELEMENT, h, v.start, v.count);
        }
        l.clearUpdateRanges();
      }
      l.onUploadCallback();
    }
    function r(o) {
      return (o.isInterleavedBufferAttribute && (o = o.data), e.get(o));
    }
    function s(o) {
      o.isInterleavedBufferAttribute && (o = o.data);
      let l = e.get(o);
      l && (n.deleteBuffer(l.buffer), e.delete(o));
    }
    function a(o, l) {
      if ((o.isInterleavedBufferAttribute && (o = o.data), o.isGLBufferAttribute)) {
        let h = e.get(o);
        (!h || h.version < o.version) && e.set(o, { buffer: o.buffer, type: o.type, bytesPerElement: o.elementSize, version: o.version });
        return;
      }
      let c = e.get(o);
      if (c === void 0) e.set(o, t(o, l));
      else if (c.version < o.version) {
        if (c.size !== o.array.byteLength)
          throw new Error(
            "THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.",
          );
        (i(c.buffer, o, l), (c.version = o.version));
      }
    }
    return { get: r, remove: s, update: a };
  }
  var oi = class n extends Ti {
      constructor(e = 1, t = 1, i = 1, r = 1) {
        (super(), (this.type = "PlaneGeometry"), (this.parameters = { width: e, height: t, widthSegments: i, heightSegments: r }));
        let s = e / 2,
          a = t / 2,
          o = Math.floor(i),
          l = Math.floor(r),
          c = o + 1,
          h = l + 1,
          f = e / o,
          d = t / l,
          m = [],
          g = [],
          v = [],
          p = [];
        for (let u = 0; u < h; u++) {
          let S = u * d - a;
          for (let b = 0; b < c; b++) {
            let y = b * f - s;
            (g.push(y, -S, 0), v.push(0, 0, 1), p.push(b / o), p.push(1 - u / l));
          }
        }
        for (let u = 0; u < l; u++)
          for (let S = 0; S < o; S++) {
            let b = S + c * u,
              y = S + c * (u + 1),
              P = S + 1 + c * (u + 1),
              E = S + 1 + c * u;
            (m.push(b, y, E), m.push(y, P, E));
          }
        (this.setIndex(m), this.setAttribute("position", new _n(g, 3)), this.setAttribute("normal", new _n(v, 3)), this.setAttribute("uv", new _n(p, 2)));
      }
      copy(e) {
        return (super.copy(e), (this.parameters = Object.assign({}, e.parameters)), this);
      }
      static fromJSON(e) {
        return new n(e.width, e.height, e.widthSegments, e.heightSegments);
      }
    },
    Nd = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,
    Fd = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,
    Od = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,
    zd = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
    Bd = `#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,
    kd = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,
    Vd = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,
    Hd = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,
    Gd = `#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,
    Wd = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,
    Xd = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,
    qd = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,
    Yd = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,
    Zd = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,
    $d = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,
    Jd = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,
    Kd = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,
    jd = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,
    Qd = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,
    ep = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,
    tp = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,
    np = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,
    ip = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,
    rp = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,
    sp = `#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,
    ap = `vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,
    op = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,
    lp = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,
    cp = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,
    hp = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,
    up = "gl_FragColor = linearToOutputTexel( gl_FragColor );",
    fp = `vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,
    dp = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,
    pp = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,
    mp = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,
    gp = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,
    vp = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,
    xp = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,
    _p = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`,
    yp = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,
    Mp = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,
    Sp = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,
    bp = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,
    wp = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,
    Tp = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,
    Ap = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,
    Ep = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,
    Cp = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,
    Rp = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,
    Ip = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,
    Pp = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,
    Lp = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,
    Up = `struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,
    Dp = `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,
    Np = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,
    Fp = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,
    Op = `#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,
    zp = `#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
    Bp = `#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
    kp = `#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,
    Vp = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,
    Hp = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`,
    Gp = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,
    Wp = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
    Xp = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,
    qp = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,
    Yp = `#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,
    Zp = `#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,
    $p = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
    Jp = `#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,
    Kp = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,
    jp = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,
    Qp = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,
    em = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
    tm = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
    nm = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,
    im = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,
    rm = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,
    sm = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,
    am = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,
    om = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,
    lm = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,
    cm = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,
    hm = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,
    um = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
    fm = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,
    dm = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,
    pm = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,
    mm = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,
    gm = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,
    vm = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,
    xm = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,
    _m = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,
    ym = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,
    Mm = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,
    Sm = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,
    bm = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,
    wm = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,
    Tm = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,
    Am = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,
    Em = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,
    Cm = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,
    Rm = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
		
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
		
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		
		#else
		
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,
    Im = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
    Pm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
    Lm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,
    Um = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,
    Dm = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
    Nm = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    Fm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
    Om = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    zm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
    Bm = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    km = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,
    Vm = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,
    Hm = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,
    Gm = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,
    Wm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,
    Xm = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    qm = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
    Ym = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
    Zm = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,
    $m = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    Jm = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    Km = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    jm = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,
    Qm = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    eg = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,
    tg = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,
    ng = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    ig = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    rg = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,
    sg = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    ag = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    og = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    lg = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,
    cg = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
    hg = `#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    ug = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
    fg = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
    dg = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
    Ze = {
      alphahash_fragment: Nd,
      alphahash_pars_fragment: Fd,
      alphamap_fragment: Od,
      alphamap_pars_fragment: zd,
      alphatest_fragment: Bd,
      alphatest_pars_fragment: kd,
      aomap_fragment: Vd,
      aomap_pars_fragment: Hd,
      batching_pars_vertex: Gd,
      batching_vertex: Wd,
      begin_vertex: Xd,
      beginnormal_vertex: qd,
      bsdfs: Yd,
      iridescence_fragment: Zd,
      bumpmap_pars_fragment: $d,
      clipping_planes_fragment: Jd,
      clipping_planes_pars_fragment: Kd,
      clipping_planes_pars_vertex: jd,
      clipping_planes_vertex: Qd,
      color_fragment: ep,
      color_pars_fragment: tp,
      color_pars_vertex: np,
      color_vertex: ip,
      common: rp,
      cube_uv_reflection_fragment: sp,
      defaultnormal_vertex: ap,
      displacementmap_pars_vertex: op,
      displacementmap_vertex: lp,
      emissivemap_fragment: cp,
      emissivemap_pars_fragment: hp,
      colorspace_fragment: up,
      colorspace_pars_fragment: fp,
      envmap_fragment: dp,
      envmap_common_pars_fragment: pp,
      envmap_pars_fragment: mp,
      envmap_pars_vertex: gp,
      envmap_physical_pars_fragment: Ep,
      envmap_vertex: vp,
      fog_vertex: xp,
      fog_pars_vertex: _p,
      fog_fragment: yp,
      fog_pars_fragment: Mp,
      gradientmap_pars_fragment: Sp,
      lightmap_pars_fragment: bp,
      lights_lambert_fragment: wp,
      lights_lambert_pars_fragment: Tp,
      lights_pars_begin: Ap,
      lights_toon_fragment: Cp,
      lights_toon_pars_fragment: Rp,
      lights_phong_fragment: Ip,
      lights_phong_pars_fragment: Pp,
      lights_physical_fragment: Lp,
      lights_physical_pars_fragment: Up,
      lights_fragment_begin: Dp,
      lights_fragment_maps: Np,
      lights_fragment_end: Fp,
      logdepthbuf_fragment: Op,
      logdepthbuf_pars_fragment: zp,
      logdepthbuf_pars_vertex: Bp,
      logdepthbuf_vertex: kp,
      map_fragment: Vp,
      map_pars_fragment: Hp,
      map_particle_fragment: Gp,
      map_particle_pars_fragment: Wp,
      metalnessmap_fragment: Xp,
      metalnessmap_pars_fragment: qp,
      morphinstance_vertex: Yp,
      morphcolor_vertex: Zp,
      morphnormal_vertex: $p,
      morphtarget_pars_vertex: Jp,
      morphtarget_vertex: Kp,
      normal_fragment_begin: jp,
      normal_fragment_maps: Qp,
      normal_pars_fragment: em,
      normal_pars_vertex: tm,
      normal_vertex: nm,
      normalmap_pars_fragment: im,
      clearcoat_normal_fragment_begin: rm,
      clearcoat_normal_fragment_maps: sm,
      clearcoat_pars_fragment: am,
      iridescence_pars_fragment: om,
      opaque_fragment: lm,
      packing: cm,
      premultiplied_alpha_fragment: hm,
      project_vertex: um,
      dithering_fragment: fm,
      dithering_pars_fragment: dm,
      roughnessmap_fragment: pm,
      roughnessmap_pars_fragment: mm,
      shadowmap_pars_fragment: gm,
      shadowmap_pars_vertex: vm,
      shadowmap_vertex: xm,
      shadowmask_pars_fragment: _m,
      skinbase_vertex: ym,
      skinning_pars_vertex: Mm,
      skinning_vertex: Sm,
      skinnormal_vertex: bm,
      specularmap_fragment: wm,
      specularmap_pars_fragment: Tm,
      tonemapping_fragment: Am,
      tonemapping_pars_fragment: Em,
      transmission_fragment: Cm,
      transmission_pars_fragment: Rm,
      uv_pars_fragment: Im,
      uv_pars_vertex: Pm,
      uv_vertex: Lm,
      worldpos_vertex: Um,
      background_vert: Dm,
      background_frag: Nm,
      backgroundCube_vert: Fm,
      backgroundCube_frag: Om,
      cube_vert: zm,
      cube_frag: Bm,
      depth_vert: km,
      depth_frag: Vm,
      distanceRGBA_vert: Hm,
      distanceRGBA_frag: Gm,
      equirect_vert: Wm,
      equirect_frag: Xm,
      linedashed_vert: qm,
      linedashed_frag: Ym,
      meshbasic_vert: Zm,
      meshbasic_frag: $m,
      meshlambert_vert: Jm,
      meshlambert_frag: Km,
      meshmatcap_vert: jm,
      meshmatcap_frag: Qm,
      meshnormal_vert: eg,
      meshnormal_frag: tg,
      meshphong_vert: ng,
      meshphong_frag: ig,
      meshphysical_vert: rg,
      meshphysical_frag: sg,
      meshtoon_vert: ag,
      meshtoon_frag: og,
      points_vert: lg,
      points_frag: cg,
      shadow_vert: hg,
      shadow_frag: ug,
      sprite_vert: fg,
      sprite_frag: dg,
    },
    ge = {
      common: {
        diffuse: { value: new rt(16777215) },
        opacity: { value: 1 },
        map: { value: null },
        mapTransform: { value: new Ye() },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ye() },
        alphaTest: { value: 0 },
      },
      specularmap: { specularMap: { value: null }, specularMapTransform: { value: new Ye() } },
      envmap: {
        envMap: { value: null },
        envMapRotation: { value: new Ye() },
        flipEnvMap: { value: -1 },
        reflectivity: { value: 1 },
        ior: { value: 1.5 },
        refractionRatio: { value: 0.98 },
      },
      aomap: { aoMap: { value: null }, aoMapIntensity: { value: 1 }, aoMapTransform: { value: new Ye() } },
      lightmap: { lightMap: { value: null }, lightMapIntensity: { value: 1 }, lightMapTransform: { value: new Ye() } },
      bumpmap: { bumpMap: { value: null }, bumpMapTransform: { value: new Ye() }, bumpScale: { value: 1 } },
      normalmap: { normalMap: { value: null }, normalMapTransform: { value: new Ye() }, normalScale: { value: new st(1, 1) } },
      displacementmap: {
        displacementMap: { value: null },
        displacementMapTransform: { value: new Ye() },
        displacementScale: { value: 1 },
        displacementBias: { value: 0 },
      },
      emissivemap: { emissiveMap: { value: null }, emissiveMapTransform: { value: new Ye() } },
      metalnessmap: { metalnessMap: { value: null }, metalnessMapTransform: { value: new Ye() } },
      roughnessmap: { roughnessMap: { value: null }, roughnessMapTransform: { value: new Ye() } },
      gradientmap: { gradientMap: { value: null } },
      fog: { fogDensity: { value: 25e-5 }, fogNear: { value: 1 }, fogFar: { value: 2e3 }, fogColor: { value: new rt(16777215) } },
      lights: {
        ambientLightColor: { value: [] },
        lightProbe: { value: [] },
        directionalLights: { value: [], properties: { direction: {}, color: {} } },
        directionalLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } },
        directionalShadowMap: { value: [] },
        directionalShadowMatrix: { value: [] },
        spotLights: { value: [], properties: { color: {}, position: {}, direction: {}, distance: {}, coneCos: {}, penumbraCos: {}, decay: {} } },
        spotLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } },
        spotLightMap: { value: [] },
        spotShadowMap: { value: [] },
        spotLightMatrix: { value: [] },
        pointLights: { value: [], properties: { color: {}, position: {}, decay: {}, distance: {} } },
        pointLightShadows: {
          value: [],
          properties: {
            shadowIntensity: 1,
            shadowBias: {},
            shadowNormalBias: {},
            shadowRadius: {},
            shadowMapSize: {},
            shadowCameraNear: {},
            shadowCameraFar: {},
          },
        },
        pointShadowMap: { value: [] },
        pointShadowMatrix: { value: [] },
        hemisphereLights: { value: [], properties: { direction: {}, skyColor: {}, groundColor: {} } },
        rectAreaLights: { value: [], properties: { color: {}, position: {}, width: {}, height: {} } },
        ltc_1: { value: null },
        ltc_2: { value: null },
      },
      points: {
        diffuse: { value: new rt(16777215) },
        opacity: { value: 1 },
        size: { value: 1 },
        scale: { value: 1 },
        map: { value: null },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ye() },
        alphaTest: { value: 0 },
        uvTransform: { value: new Ye() },
      },
      sprite: {
        diffuse: { value: new rt(16777215) },
        opacity: { value: 1 },
        center: { value: new st(0.5, 0.5) },
        rotation: { value: 0 },
        map: { value: null },
        mapTransform: { value: new Ye() },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ye() },
        alphaTest: { value: 0 },
      },
    },
    Fn = {
      basic: {
        uniforms: Jt([ge.common, ge.specularmap, ge.envmap, ge.aomap, ge.lightmap, ge.fog]),
        vertexShader: Ze.meshbasic_vert,
        fragmentShader: Ze.meshbasic_frag,
      },
      lambert: {
        uniforms: Jt([
          ge.common,
          ge.specularmap,
          ge.envmap,
          ge.aomap,
          ge.lightmap,
          ge.emissivemap,
          ge.bumpmap,
          ge.normalmap,
          ge.displacementmap,
          ge.fog,
          ge.lights,
          { emissive: { value: new rt(0) } },
        ]),
        vertexShader: Ze.meshlambert_vert,
        fragmentShader: Ze.meshlambert_frag,
      },
      phong: {
        uniforms: Jt([
          ge.common,
          ge.specularmap,
          ge.envmap,
          ge.aomap,
          ge.lightmap,
          ge.emissivemap,
          ge.bumpmap,
          ge.normalmap,
          ge.displacementmap,
          ge.fog,
          ge.lights,
          { emissive: { value: new rt(0) }, specular: { value: new rt(1118481) }, shininess: { value: 30 } },
        ]),
        vertexShader: Ze.meshphong_vert,
        fragmentShader: Ze.meshphong_frag,
      },
      standard: {
        uniforms: Jt([
          ge.common,
          ge.envmap,
          ge.aomap,
          ge.lightmap,
          ge.emissivemap,
          ge.bumpmap,
          ge.normalmap,
          ge.displacementmap,
          ge.roughnessmap,
          ge.metalnessmap,
          ge.fog,
          ge.lights,
          { emissive: { value: new rt(0) }, roughness: { value: 1 }, metalness: { value: 0 }, envMapIntensity: { value: 1 } },
        ]),
        vertexShader: Ze.meshphysical_vert,
        fragmentShader: Ze.meshphysical_frag,
      },
      toon: {
        uniforms: Jt([
          ge.common,
          ge.aomap,
          ge.lightmap,
          ge.emissivemap,
          ge.bumpmap,
          ge.normalmap,
          ge.displacementmap,
          ge.gradientmap,
          ge.fog,
          ge.lights,
          { emissive: { value: new rt(0) } },
        ]),
        vertexShader: Ze.meshtoon_vert,
        fragmentShader: Ze.meshtoon_frag,
      },
      matcap: {
        uniforms: Jt([ge.common, ge.bumpmap, ge.normalmap, ge.displacementmap, ge.fog, { matcap: { value: null } }]),
        vertexShader: Ze.meshmatcap_vert,
        fragmentShader: Ze.meshmatcap_frag,
      },
      points: { uniforms: Jt([ge.points, ge.fog]), vertexShader: Ze.points_vert, fragmentShader: Ze.points_frag },
      dashed: {
        uniforms: Jt([ge.common, ge.fog, { scale: { value: 1 }, dashSize: { value: 1 }, totalSize: { value: 2 } }]),
        vertexShader: Ze.linedashed_vert,
        fragmentShader: Ze.linedashed_frag,
      },
      depth: { uniforms: Jt([ge.common, ge.displacementmap]), vertexShader: Ze.depth_vert, fragmentShader: Ze.depth_frag },
      normal: {
        uniforms: Jt([ge.common, ge.bumpmap, ge.normalmap, ge.displacementmap, { opacity: { value: 1 } }]),
        vertexShader: Ze.meshnormal_vert,
        fragmentShader: Ze.meshnormal_frag,
      },
      sprite: { uniforms: Jt([ge.sprite, ge.fog]), vertexShader: Ze.sprite_vert, fragmentShader: Ze.sprite_frag },
      background: {
        uniforms: { uvTransform: { value: new Ye() }, t2D: { value: null }, backgroundIntensity: { value: 1 } },
        vertexShader: Ze.background_vert,
        fragmentShader: Ze.background_frag,
      },
      backgroundCube: {
        uniforms: {
          envMap: { value: null },
          flipEnvMap: { value: -1 },
          backgroundBlurriness: { value: 0 },
          backgroundIntensity: { value: 1 },
          backgroundRotation: { value: new Ye() },
        },
        vertexShader: Ze.backgroundCube_vert,
        fragmentShader: Ze.backgroundCube_frag,
      },
      cube: { uniforms: { tCube: { value: null }, tFlip: { value: -1 }, opacity: { value: 1 } }, vertexShader: Ze.cube_vert, fragmentShader: Ze.cube_frag },
      equirect: { uniforms: { tEquirect: { value: null } }, vertexShader: Ze.equirect_vert, fragmentShader: Ze.equirect_frag },
      distanceRGBA: {
        uniforms: Jt([ge.common, ge.displacementmap, { referencePosition: { value: new G() }, nearDistance: { value: 1 }, farDistance: { value: 1e3 } }]),
        vertexShader: Ze.distanceRGBA_vert,
        fragmentShader: Ze.distanceRGBA_frag,
      },
      shadow: {
        uniforms: Jt([ge.lights, ge.fog, { color: { value: new rt(0) }, opacity: { value: 1 } }]),
        vertexShader: Ze.shadow_vert,
        fragmentShader: Ze.shadow_frag,
      },
    };
  Fn.physical = {
    uniforms: Jt([
      Fn.standard.uniforms,
      {
        clearcoat: { value: 0 },
        clearcoatMap: { value: null },
        clearcoatMapTransform: { value: new Ye() },
        clearcoatNormalMap: { value: null },
        clearcoatNormalMapTransform: { value: new Ye() },
        clearcoatNormalScale: { value: new st(1, 1) },
        clearcoatRoughness: { value: 0 },
        clearcoatRoughnessMap: { value: null },
        clearcoatRoughnessMapTransform: { value: new Ye() },
        dispersion: { value: 0 },
        iridescence: { value: 0 },
        iridescenceMap: { value: null },
        iridescenceMapTransform: { value: new Ye() },
        iridescenceIOR: { value: 1.3 },
        iridescenceThicknessMinimum: { value: 100 },
        iridescenceThicknessMaximum: { value: 400 },
        iridescenceThicknessMap: { value: null },
        iridescenceThicknessMapTransform: { value: new Ye() },
        sheen: { value: 0 },
        sheenColor: { value: new rt(0) },
        sheenColorMap: { value: null },
        sheenColorMapTransform: { value: new Ye() },
        sheenRoughness: { value: 1 },
        sheenRoughnessMap: { value: null },
        sheenRoughnessMapTransform: { value: new Ye() },
        transmission: { value: 0 },
        transmissionMap: { value: null },
        transmissionMapTransform: { value: new Ye() },
        transmissionSamplerSize: { value: new st() },
        transmissionSamplerMap: { value: null },
        thickness: { value: 0 },
        thicknessMap: { value: null },
        thicknessMapTransform: { value: new Ye() },
        attenuationDistance: { value: 0 },
        attenuationColor: { value: new rt(0) },
        specularColor: { value: new rt(1, 1, 1) },
        specularColorMap: { value: null },
        specularColorMapTransform: { value: new Ye() },
        specularIntensity: { value: 1 },
        specularIntensityMap: { value: null },
        specularIntensityMapTransform: { value: new Ye() },
        anisotropyVector: { value: new st() },
        anisotropyMap: { value: null },
        anisotropyMapTransform: { value: new Ye() },
      },
    ]),
    vertexShader: Ze.meshphysical_vert,
    fragmentShader: Ze.meshphysical_frag,
  };
  var Ks = { r: 0, b: 0, g: 0 },
    zi = new ai(),
    pg = new Et();
  function mg(n, e, t, i, r, s, a) {
    let o = new rt(0),
      l = s === !0 ? 0 : 1,
      c,
      h,
      f = null,
      d = 0,
      m = null;
    function g(S) {
      let b = S.isScene === !0 ? S.background : null;
      return (b && b.isTexture && (b = (S.backgroundBlurriness > 0 ? t : e).get(b)), b);
    }
    function v(S) {
      let b = !1,
        y = g(S);
      y === null ? u(o, l) : y && y.isColor && (u(y, 1), (b = !0));
      let P = n.xr.getEnvironmentBlendMode();
      (P === "additive" ? i.buffers.color.setClear(0, 0, 0, 1, a) : P === "alpha-blend" && i.buffers.color.setClear(0, 0, 0, 0, a),
        (n.autoClear || b) &&
          (i.buffers.depth.setTest(!0),
          i.buffers.depth.setMask(!0),
          i.buffers.color.setMask(!0),
          n.clear(n.autoClearColor, n.autoClearDepth, n.autoClearStencil)));
    }
    function p(S, b) {
      let y = g(b);
      y && (y.isCubeTexture || y.mapping === Ta)
        ? (h === void 0 &&
            ((h = new Ft(
              new vs(1, 1, 1),
              new Vt({
                name: "BackgroundCubeMaterial",
                uniforms: Lr(Fn.backgroundCube.uniforms),
                vertexShader: Fn.backgroundCube.vertexShader,
                fragmentShader: Fn.backgroundCube.fragmentShader,
                side: rn,
                depthTest: !1,
                depthWrite: !1,
                fog: !1,
              }),
            )),
            h.geometry.deleteAttribute("normal"),
            h.geometry.deleteAttribute("uv"),
            (h.onBeforeRender = function (P, E, A) {
              this.matrixWorld.copyPosition(A.matrixWorld);
            }),
            Object.defineProperty(h.material, "envMap", {
              get: function () {
                return this.uniforms.envMap.value;
              },
            }),
            r.update(h)),
          zi.copy(b.backgroundRotation),
          (zi.x *= -1),
          (zi.y *= -1),
          (zi.z *= -1),
          y.isCubeTexture && y.isRenderTargetTexture === !1 && ((zi.y *= -1), (zi.z *= -1)),
          (h.material.uniforms.envMap.value = y),
          (h.material.uniforms.flipEnvMap.value = y.isCubeTexture && y.isRenderTargetTexture === !1 ? -1 : 1),
          (h.material.uniforms.backgroundBlurriness.value = b.backgroundBlurriness),
          (h.material.uniforms.backgroundIntensity.value = b.backgroundIntensity),
          h.material.uniforms.backgroundRotation.value.setFromMatrix4(pg.makeRotationFromEuler(zi)),
          (h.material.toneMapped = Je.getTransfer(y.colorSpace) !== lt),
          (f !== y || d !== y.version || m !== n.toneMapping) && ((h.material.needsUpdate = !0), (f = y), (d = y.version), (m = n.toneMapping)),
          h.layers.enableAll(),
          S.unshift(h, h.geometry, h.material, 0, 0, null))
        : y &&
          y.isTexture &&
          (c === void 0 &&
            ((c = new Ft(
              new oi(2, 2),
              new Vt({
                name: "BackgroundMaterial",
                uniforms: Lr(Fn.background.uniforms),
                vertexShader: Fn.background.vertexShader,
                fragmentShader: Fn.background.fragmentShader,
                side: Si,
                depthTest: !1,
                depthWrite: !1,
                fog: !1,
              }),
            )),
            c.geometry.deleteAttribute("normal"),
            Object.defineProperty(c.material, "map", {
              get: function () {
                return this.uniforms.t2D.value;
              },
            }),
            r.update(c)),
          (c.material.uniforms.t2D.value = y),
          (c.material.uniforms.backgroundIntensity.value = b.backgroundIntensity),
          (c.material.toneMapped = Je.getTransfer(y.colorSpace) !== lt),
          y.matrixAutoUpdate === !0 && y.updateMatrix(),
          c.material.uniforms.uvTransform.value.copy(y.matrix),
          (f !== y || d !== y.version || m !== n.toneMapping) && ((c.material.needsUpdate = !0), (f = y), (d = y.version), (m = n.toneMapping)),
          c.layers.enableAll(),
          S.unshift(c, c.geometry, c.material, 0, 0, null));
    }
    function u(S, b) {
      (S.getRGB(Ks, su(n)), i.buffers.color.setClear(Ks.r, Ks.g, Ks.b, b, a));
    }
    return {
      getClearColor: function () {
        return o;
      },
      setClearColor: function (S, b = 1) {
        (o.set(S), (l = b), u(o, l));
      },
      getClearAlpha: function () {
        return l;
      },
      setClearAlpha: function (S) {
        ((l = S), u(o, l));
      },
      render: v,
      addToRenderList: p,
    };
  }
  function gg(n, e) {
    let t = n.getParameter(n.MAX_VERTEX_ATTRIBS),
      i = {},
      r = d(null),
      s = r,
      a = !1;
    function o(M, R, H, L, W) {
      let $ = !1,
        O = f(L, H, R);
      (s !== O && ((s = O), c(s.object)),
        ($ = m(M, L, H, W)),
        $ && g(M, L, H, W),
        W !== null && e.update(W, n.ELEMENT_ARRAY_BUFFER),
        ($ || a) && ((a = !1), y(M, R, H, L), W !== null && n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, e.get(W).buffer)));
    }
    function l() {
      return n.createVertexArray();
    }
    function c(M) {
      return n.bindVertexArray(M);
    }
    function h(M) {
      return n.deleteVertexArray(M);
    }
    function f(M, R, H) {
      let L = H.wireframe === !0,
        W = i[M.id];
      W === void 0 && ((W = {}), (i[M.id] = W));
      let $ = W[R.id];
      $ === void 0 && (($ = {}), (W[R.id] = $));
      let O = $[L];
      return (O === void 0 && ((O = d(l())), ($[L] = O)), O);
    }
    function d(M) {
      let R = [],
        H = [],
        L = [];
      for (let W = 0; W < t; W++) ((R[W] = 0), (H[W] = 0), (L[W] = 0));
      return {
        geometry: null,
        program: null,
        wireframe: !1,
        newAttributes: R,
        enabledAttributes: H,
        attributeDivisors: L,
        object: M,
        attributes: {},
        index: null,
      };
    }
    function m(M, R, H, L) {
      let W = s.attributes,
        $ = R.attributes,
        O = 0,
        te = H.getAttributes();
      for (let k in te)
        if (te[k].location >= 0) {
          let ee = W[k],
            C = $[k];
          if (
            (C === void 0 &&
              (k === "instanceMatrix" && M.instanceMatrix && (C = M.instanceMatrix), k === "instanceColor" && M.instanceColor && (C = M.instanceColor)),
            ee === void 0 || ee.attribute !== C || (C && ee.data !== C.data))
          )
            return !0;
          O++;
        }
      return s.attributesNum !== O || s.index !== L;
    }
    function g(M, R, H, L) {
      let W = {},
        $ = R.attributes,
        O = 0,
        te = H.getAttributes();
      for (let k in te)
        if (te[k].location >= 0) {
          let ee = $[k];
          ee === void 0 &&
            (k === "instanceMatrix" && M.instanceMatrix && (ee = M.instanceMatrix), k === "instanceColor" && M.instanceColor && (ee = M.instanceColor));
          let C = {};
          ((C.attribute = ee), ee && ee.data && (C.data = ee.data), (W[k] = C), O++);
        }
      ((s.attributes = W), (s.attributesNum = O), (s.index = L));
    }
    function v() {
      let M = s.newAttributes;
      for (let R = 0, H = M.length; R < H; R++) M[R] = 0;
    }
    function p(M) {
      u(M, 0);
    }
    function u(M, R) {
      let H = s.newAttributes,
        L = s.enabledAttributes,
        W = s.attributeDivisors;
      ((H[M] = 1), L[M] === 0 && (n.enableVertexAttribArray(M), (L[M] = 1)), W[M] !== R && (n.vertexAttribDivisor(M, R), (W[M] = R)));
    }
    function S() {
      let M = s.newAttributes,
        R = s.enabledAttributes;
      for (let H = 0, L = R.length; H < L; H++) R[H] !== M[H] && (n.disableVertexAttribArray(H), (R[H] = 0));
    }
    function b(M, R, H, L, W, $, O) {
      O === !0 ? n.vertexAttribIPointer(M, R, H, W, $) : n.vertexAttribPointer(M, R, H, L, W, $);
    }
    function y(M, R, H, L) {
      v();
      let W = L.attributes,
        $ = H.getAttributes(),
        O = R.defaultAttributeValues;
      for (let te in $) {
        let k = $[te];
        if (k.location >= 0) {
          let ne = W[te];
          if (
            (ne === void 0 &&
              (te === "instanceMatrix" && M.instanceMatrix && (ne = M.instanceMatrix), te === "instanceColor" && M.instanceColor && (ne = M.instanceColor)),
            ne !== void 0)
          ) {
            let ee = ne.normalized,
              C = ne.itemSize,
              he = e.get(ne);
            if (he === void 0) continue;
            let we = he.buffer,
              V = he.type,
              j = he.bytesPerElement,
              pe = V === n.INT || V === n.UNSIGNED_INT || ne.gpuType === Xl;
            if (ne.isInterleavedBufferAttribute) {
              let ce = ne.data,
                Te = ce.stride,
                Ae = ne.offset;
              if (ce.isInstancedInterleavedBuffer) {
                for (let Re = 0; Re < k.locationSize; Re++) u(k.location + Re, ce.meshPerAttribute);
                M.isInstancedMesh !== !0 && L._maxInstanceCount === void 0 && (L._maxInstanceCount = ce.meshPerAttribute * ce.count);
              } else for (let Re = 0; Re < k.locationSize; Re++) p(k.location + Re);
              n.bindBuffer(n.ARRAY_BUFFER, we);
              for (let Re = 0; Re < k.locationSize; Re++) b(k.location + Re, C / k.locationSize, V, ee, Te * j, (Ae + (C / k.locationSize) * Re) * j, pe);
            } else {
              if (ne.isInstancedBufferAttribute) {
                for (let ce = 0; ce < k.locationSize; ce++) u(k.location + ce, ne.meshPerAttribute);
                M.isInstancedMesh !== !0 && L._maxInstanceCount === void 0 && (L._maxInstanceCount = ne.meshPerAttribute * ne.count);
              } else for (let ce = 0; ce < k.locationSize; ce++) p(k.location + ce);
              n.bindBuffer(n.ARRAY_BUFFER, we);
              for (let ce = 0; ce < k.locationSize; ce++) b(k.location + ce, C / k.locationSize, V, ee, C * j, (C / k.locationSize) * ce * j, pe);
            }
          } else if (O !== void 0) {
            let ee = O[te];
            if (ee !== void 0)
              switch (ee.length) {
                case 2:
                  n.vertexAttrib2fv(k.location, ee);
                  break;
                case 3:
                  n.vertexAttrib3fv(k.location, ee);
                  break;
                case 4:
                  n.vertexAttrib4fv(k.location, ee);
                  break;
                default:
                  n.vertexAttrib1fv(k.location, ee);
              }
          }
        }
      }
      S();
    }
    function P() {
      I();
      for (let M in i) {
        let R = i[M];
        for (let H in R) {
          let L = R[H];
          for (let W in L) (h(L[W].object), delete L[W]);
          delete R[H];
        }
        delete i[M];
      }
    }
    function E(M) {
      if (i[M.id] === void 0) return;
      let R = i[M.id];
      for (let H in R) {
        let L = R[H];
        for (let W in L) (h(L[W].object), delete L[W]);
        delete R[H];
      }
      delete i[M.id];
    }
    function A(M) {
      for (let R in i) {
        let H = i[R];
        if (H[M.id] === void 0) continue;
        let L = H[M.id];
        for (let W in L) (h(L[W].object), delete L[W]);
        delete H[M.id];
      }
    }
    function I() {
      (x(), (a = !0), s !== r && ((s = r), c(s.object)));
    }
    function x() {
      ((r.geometry = null), (r.program = null), (r.wireframe = !1));
    }
    return {
      setup: o,
      reset: I,
      resetDefaultState: x,
      dispose: P,
      releaseStatesOfGeometry: E,
      releaseStatesOfProgram: A,
      initAttributes: v,
      enableAttribute: p,
      disableUnusedAttributes: S,
    };
  }
  function vg(n, e, t) {
    let i;
    function r(c) {
      i = c;
    }
    function s(c, h) {
      (n.drawArrays(i, c, h), t.update(h, i, 1));
    }
    function a(c, h, f) {
      f !== 0 && (n.drawArraysInstanced(i, c, h, f), t.update(h, i, f));
    }
    function o(c, h, f) {
      if (f === 0) return;
      e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i, c, 0, h, 0, f);
      let m = 0;
      for (let g = 0; g < f; g++) m += h[g];
      t.update(m, i, 1);
    }
    function l(c, h, f, d) {
      if (f === 0) return;
      let m = e.get("WEBGL_multi_draw");
      if (m === null) for (let g = 0; g < c.length; g++) a(c[g], h[g], d[g]);
      else {
        m.multiDrawArraysInstancedWEBGL(i, c, 0, h, 0, d, 0, f);
        let g = 0;
        for (let v = 0; v < f; v++) g += h[v] * d[v];
        t.update(g, i, 1);
      }
    }
    ((this.setMode = r), (this.render = s), (this.renderInstances = a), (this.renderMultiDraw = o), (this.renderMultiDrawInstances = l));
  }
  function xg(n, e, t, i) {
    let r;
    function s() {
      if (r !== void 0) return r;
      if (e.has("EXT_texture_filter_anisotropic") === !0) {
        let A = e.get("EXT_texture_filter_anisotropic");
        r = n.getParameter(A.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      } else r = 0;
      return r;
    }
    function a(A) {
      return !(A !== Cn && i.convert(A) !== n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT));
    }
    function o(A) {
      let I = A === Ms && (e.has("EXT_color_buffer_half_float") || e.has("EXT_color_buffer_float"));
      return !(A !== ri && i.convert(A) !== n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE) && A !== ti && !I);
    }
    function l(A) {
      if (A === "highp") {
        if (
          n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.HIGH_FLOAT).precision > 0 &&
          n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.HIGH_FLOAT).precision > 0
        )
          return "highp";
        A = "mediump";
      }
      return A === "mediump" &&
        n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.MEDIUM_FLOAT).precision > 0 &&
        n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.MEDIUM_FLOAT).precision > 0
        ? "mediump"
        : "lowp";
    }
    let c = t.precision !== void 0 ? t.precision : "highp",
      h = l(c);
    h !== c && (console.warn("THREE.WebGLRenderer:", c, "not supported, using", h, "instead."), (c = h));
    let f = t.logarithmicDepthBuffer === !0,
      d = t.reverseDepthBuffer === !0 && e.has("EXT_clip_control"),
      m = n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),
      g = n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
      v = n.getParameter(n.MAX_TEXTURE_SIZE),
      p = n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),
      u = n.getParameter(n.MAX_VERTEX_ATTRIBS),
      S = n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),
      b = n.getParameter(n.MAX_VARYING_VECTORS),
      y = n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),
      P = g > 0,
      E = n.getParameter(n.MAX_SAMPLES);
    return {
      isWebGL2: !0,
      getMaxAnisotropy: s,
      getMaxPrecision: l,
      textureFormatReadable: a,
      textureTypeReadable: o,
      precision: c,
      logarithmicDepthBuffer: f,
      reverseDepthBuffer: d,
      maxTextures: m,
      maxVertexTextures: g,
      maxTextureSize: v,
      maxCubemapSize: p,
      maxAttributes: u,
      maxVertexUniforms: S,
      maxVaryings: b,
      maxFragmentUniforms: y,
      vertexTextures: P,
      maxSamples: E,
    };
  }
  function _g(n) {
    let e = this,
      t = null,
      i = 0,
      r = !1,
      s = !1,
      a = new ei(),
      o = new Ye(),
      l = { value: null, needsUpdate: !1 };
    ((this.uniform = l),
      (this.numPlanes = 0),
      (this.numIntersection = 0),
      (this.init = function (f, d) {
        let m = f.length !== 0 || d || i !== 0 || r;
        return ((r = d), (i = f.length), m);
      }),
      (this.beginShadows = function () {
        ((s = !0), h(null));
      }),
      (this.endShadows = function () {
        s = !1;
      }),
      (this.setGlobalState = function (f, d) {
        t = h(f, d, 0);
      }),
      (this.setState = function (f, d, m) {
        let g = f.clippingPlanes,
          v = f.clipIntersection,
          p = f.clipShadows,
          u = n.get(f);
        if (!r || g === null || g.length === 0 || (s && !p)) s ? h(null) : c();
        else {
          let S = s ? 0 : i,
            b = S * 4,
            y = u.clippingState || null;
          ((l.value = y), (y = h(g, d, b, m)));
          for (let P = 0; P !== b; ++P) y[P] = t[P];
          ((u.clippingState = y), (this.numIntersection = v ? this.numPlanes : 0), (this.numPlanes += S));
        }
      }));
    function c() {
      (l.value !== t && ((l.value = t), (l.needsUpdate = i > 0)), (e.numPlanes = i), (e.numIntersection = 0));
    }
    function h(f, d, m, g) {
      let v = f !== null ? f.length : 0,
        p = null;
      if (v !== 0) {
        if (((p = l.value), g !== !0 || p === null)) {
          let u = m + v * 4,
            S = d.matrixWorldInverse;
          (o.getNormalMatrix(S), (p === null || p.length < u) && (p = new Float32Array(u)));
          for (let b = 0, y = m; b !== v; ++b, y += 4) (a.copy(f[b]).applyMatrix4(S, o), a.normal.toArray(p, y), (p[y + 3] = a.constant));
        }
        ((l.value = p), (l.needsUpdate = !0));
      }
      return ((e.numPlanes = v), (e.numIntersection = 0), p);
    }
  }
  function yg(n) {
    let e = new WeakMap();
    function t(a, o) {
      return (o === Oo ? (a.mapping = Er) : o === zo && (a.mapping = Cr), a);
    }
    function i(a) {
      if (a && a.isTexture) {
        let o = a.mapping;
        if (o === Oo || o === zo)
          if (e.has(a)) {
            let l = e.get(a).texture;
            return t(l, a.mapping);
          } else {
            let l = a.image;
            if (l && l.height > 0) {
              let c = new yl(l.height);
              return (c.fromEquirectangularTexture(n, a), e.set(a, c), a.addEventListener("dispose", r), t(c.texture, a.mapping));
            } else return null;
          }
      }
      return a;
    }
    function r(a) {
      let o = a.target;
      o.removeEventListener("dispose", r);
      let l = e.get(o);
      l !== void 0 && (e.delete(o), l.dispose());
    }
    function s() {
      e = new WeakMap();
    }
    return { get: i, dispose: s };
  }
  var Ml = class extends ga {
      constructor(e = -1, t = 1, i = 1, r = -1, s = 0.1, a = 2e3) {
        (super(),
          (this.isOrthographicCamera = !0),
          (this.type = "OrthographicCamera"),
          (this.zoom = 1),
          (this.view = null),
          (this.left = e),
          (this.right = t),
          (this.top = i),
          (this.bottom = r),
          (this.near = s),
          (this.far = a),
          this.updateProjectionMatrix());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          (this.left = e.left),
          (this.right = e.right),
          (this.top = e.top),
          (this.bottom = e.bottom),
          (this.near = e.near),
          (this.far = e.far),
          (this.zoom = e.zoom),
          (this.view = e.view === null ? null : Object.assign({}, e.view)),
          this
        );
      }
      setViewOffset(e, t, i, r, s, a) {
        (this.view === null && (this.view = { enabled: !0, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }),
          (this.view.enabled = !0),
          (this.view.fullWidth = e),
          (this.view.fullHeight = t),
          (this.view.offsetX = i),
          (this.view.offsetY = r),
          (this.view.width = s),
          (this.view.height = a),
          this.updateProjectionMatrix());
      }
      clearViewOffset() {
        (this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix());
      }
      updateProjectionMatrix() {
        let e = (this.right - this.left) / (2 * this.zoom),
          t = (this.top - this.bottom) / (2 * this.zoom),
          i = (this.right + this.left) / 2,
          r = (this.top + this.bottom) / 2,
          s = i - e,
          a = i + e,
          o = r + t,
          l = r - t;
        if (this.view !== null && this.view.enabled) {
          let c = (this.right - this.left) / this.view.fullWidth / this.zoom,
            h = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
          ((s += c * this.view.offsetX), (a = s + c * this.view.width), (o -= h * this.view.offsetY), (l = o - h * this.view.height));
        }
        (this.projectionMatrix.makeOrthographic(s, a, o, l, this.near, this.far, this.coordinateSystem),
          this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (
          (t.object.zoom = this.zoom),
          (t.object.left = this.left),
          (t.object.right = this.right),
          (t.object.top = this.top),
          (t.object.bottom = this.bottom),
          (t.object.near = this.near),
          (t.object.far = this.far),
          this.view !== null && (t.object.view = Object.assign({}, this.view)),
          t
        );
      }
    },
    yr = 4,
    xh = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582],
    Gi = 20,
    _o = new Ml(),
    _h = new rt(),
    yo = null,
    Mo = 0,
    So = 0,
    bo = !1,
    ki = (1 + Math.sqrt(5)) / 2,
    _r = 1 / ki,
    yh = [
      new G(-ki, _r, 0),
      new G(ki, _r, 0),
      new G(-_r, 0, ki),
      new G(_r, 0, ki),
      new G(0, ki, -_r),
      new G(0, ki, _r),
      new G(-1, 1, -1),
      new G(1, 1, -1),
      new G(-1, 1, 1),
      new G(1, 1, 1),
    ],
    _a = class {
      constructor(e) {
        ((this._renderer = e),
          (this._pingPongRenderTarget = null),
          (this._lodMax = 0),
          (this._cubeSize = 0),
          (this._lodPlanes = []),
          (this._sizeLods = []),
          (this._sigmas = []),
          (this._blurMaterial = null),
          (this._cubemapMaterial = null),
          (this._equirectMaterial = null),
          this._compileMaterial(this._blurMaterial));
      }
      fromScene(e, t = 0, i = 0.1, r = 100) {
        ((yo = this._renderer.getRenderTarget()),
          (Mo = this._renderer.getActiveCubeFace()),
          (So = this._renderer.getActiveMipmapLevel()),
          (bo = this._renderer.xr.enabled),
          (this._renderer.xr.enabled = !1),
          this._setSize(256));
        let s = this._allocateTargets();
        return ((s.depthBuffer = !0), this._sceneToCubeUV(e, i, r, s), t > 0 && this._blur(s, 0, 0, t), this._applyPMREM(s), this._cleanup(s), s);
      }
      fromEquirectangular(e, t = null) {
        return this._fromTexture(e, t);
      }
      fromCubemap(e, t = null) {
        return this._fromTexture(e, t);
      }
      compileCubemapShader() {
        this._cubemapMaterial === null && ((this._cubemapMaterial = bh()), this._compileMaterial(this._cubemapMaterial));
      }
      compileEquirectangularShader() {
        this._equirectMaterial === null && ((this._equirectMaterial = Sh()), this._compileMaterial(this._equirectMaterial));
      }
      dispose() {
        (this._dispose(),
          this._cubemapMaterial !== null && this._cubemapMaterial.dispose(),
          this._equirectMaterial !== null && this._equirectMaterial.dispose());
      }
      _setSize(e) {
        ((this._lodMax = Math.floor(Math.log2(e))), (this._cubeSize = Math.pow(2, this._lodMax)));
      }
      _dispose() {
        (this._blurMaterial !== null && this._blurMaterial.dispose(), this._pingPongRenderTarget !== null && this._pingPongRenderTarget.dispose());
        for (let e = 0; e < this._lodPlanes.length; e++) this._lodPlanes[e].dispose();
      }
      _cleanup(e) {
        (this._renderer.setRenderTarget(yo, Mo, So), (this._renderer.xr.enabled = bo), (e.scissorTest = !1), js(e, 0, 0, e.width, e.height));
      }
      _fromTexture(e, t) {
        (e.mapping === Er || e.mapping === Cr
          ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width)
          : this._setSize(e.image.width / 4),
          (yo = this._renderer.getRenderTarget()),
          (Mo = this._renderer.getActiveCubeFace()),
          (So = this._renderer.getActiveMipmapLevel()),
          (bo = this._renderer.xr.enabled),
          (this._renderer.xr.enabled = !1));
        let i = t || this._allocateTargets();
        return (this._textureToCubeUV(e, i), this._applyPMREM(i), this._cleanup(i), i);
      }
      _allocateTargets() {
        let e = 3 * Math.max(this._cubeSize, 112),
          t = 4 * this._cubeSize,
          i = { magFilter: On, minFilter: On, generateMipmaps: !1, type: Ms, format: Cn, colorSpace: Dr, depthBuffer: !1 },
          r = Mh(e, t, i);
        if (this._pingPongRenderTarget === null || this._pingPongRenderTarget.width !== e || this._pingPongRenderTarget.height !== t) {
          (this._pingPongRenderTarget !== null && this._dispose(), (this._pingPongRenderTarget = Mh(e, t, i)));
          let { _lodMax: s } = this;
          (({ sizeLods: this._sizeLods, lodPlanes: this._lodPlanes, sigmas: this._sigmas } = Mg(s)), (this._blurMaterial = Sg(s, e, t)));
        }
        return r;
      }
      _compileMaterial(e) {
        let t = new Ft(this._lodPlanes[0], e);
        this._renderer.compile(t, _o);
      }
      _sceneToCubeUV(e, t, i, r) {
        let o = new Kt(90, 1, t, i),
          l = [1, -1, 1, 1, 1, 1],
          c = [1, 1, 1, -1, -1, -1],
          h = this._renderer,
          f = h.autoClear,
          d = h.toneMapping;
        (h.getClearColor(_h), (h.toneMapping = Mi), (h.autoClear = !1));
        let m = new da({ name: "PMREM.Background", side: rn, depthWrite: !1, depthTest: !1 }),
          g = new Ft(new vs(), m),
          v = !1,
          p = e.background;
        p ? p.isColor && (m.color.copy(p), (e.background = null), (v = !0)) : (m.color.copy(_h), (v = !0));
        for (let u = 0; u < 6; u++) {
          let S = u % 3;
          S === 0
            ? (o.up.set(0, l[u], 0), o.lookAt(c[u], 0, 0))
            : S === 1
              ? (o.up.set(0, 0, l[u]), o.lookAt(0, c[u], 0))
              : (o.up.set(0, l[u], 0), o.lookAt(0, 0, c[u]));
          let b = this._cubeSize;
          (js(r, S * b, u > 2 ? b : 0, b, b), h.setRenderTarget(r), v && h.render(g, o), h.render(e, o));
        }
        (g.geometry.dispose(), g.material.dispose(), (h.toneMapping = d), (h.autoClear = f), (e.background = p));
      }
      _textureToCubeUV(e, t) {
        let i = this._renderer,
          r = e.mapping === Er || e.mapping === Cr;
        r
          ? (this._cubemapMaterial === null && (this._cubemapMaterial = bh()),
            (this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === !1 ? -1 : 1))
          : this._equirectMaterial === null && (this._equirectMaterial = Sh());
        let s = r ? this._cubemapMaterial : this._equirectMaterial,
          a = new Ft(this._lodPlanes[0], s),
          o = s.uniforms;
        o.envMap.value = e;
        let l = this._cubeSize;
        (js(t, 0, 0, 3 * l, 2 * l), i.setRenderTarget(t), i.render(a, _o));
      }
      _applyPMREM(e) {
        let t = this._renderer,
          i = t.autoClear;
        t.autoClear = !1;
        let r = this._lodPlanes.length;
        for (let s = 1; s < r; s++) {
          let a = Math.sqrt(this._sigmas[s] * this._sigmas[s] - this._sigmas[s - 1] * this._sigmas[s - 1]),
            o = yh[(r - s - 1) % yh.length];
          this._blur(e, s - 1, s, a, o);
        }
        t.autoClear = i;
      }
      _blur(e, t, i, r, s) {
        let a = this._pingPongRenderTarget;
        (this._halfBlur(e, a, t, i, r, "latitudinal", s), this._halfBlur(a, e, i, i, r, "longitudinal", s));
      }
      _halfBlur(e, t, i, r, s, a, o) {
        let l = this._renderer,
          c = this._blurMaterial;
        a !== "latitudinal" && a !== "longitudinal" && console.error("blur direction must be either latitudinal or longitudinal!");
        let h = 3,
          f = new Ft(this._lodPlanes[r], c),
          d = c.uniforms,
          m = this._sizeLods[i] - 1,
          g = isFinite(s) ? Math.PI / (2 * m) : (2 * Math.PI) / (2 * Gi - 1),
          v = s / g,
          p = isFinite(s) ? 1 + Math.floor(h * v) : Gi;
        p > Gi && console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${p} samples when the maximum is set to ${Gi}`);
        let u = [],
          S = 0;
        for (let A = 0; A < Gi; ++A) {
          let I = A / v,
            x = Math.exp((-I * I) / 2);
          (u.push(x), A === 0 ? (S += x) : A < p && (S += 2 * x));
        }
        for (let A = 0; A < u.length; A++) u[A] = u[A] / S;
        ((d.envMap.value = e.texture), (d.samples.value = p), (d.weights.value = u), (d.latitudinal.value = a === "latitudinal"), o && (d.poleAxis.value = o));
        let { _lodMax: b } = this;
        ((d.dTheta.value = g), (d.mipInt.value = b - i));
        let y = this._sizeLods[r],
          P = 3 * y * (r > b - yr ? r - b + yr : 0),
          E = 4 * (this._cubeSize - y);
        (js(t, P, E, 3 * y, 2 * y), l.setRenderTarget(t), l.render(f, _o));
      }
    };
  function Mg(n) {
    let e = [],
      t = [],
      i = [],
      r = n,
      s = n - yr + 1 + xh.length;
    for (let a = 0; a < s; a++) {
      let o = Math.pow(2, r);
      t.push(o);
      let l = 1 / o;
      (a > n - yr ? (l = xh[a - n + yr - 1]) : a === 0 && (l = 0), i.push(l));
      let c = 1 / (o - 2),
        h = -c,
        f = 1 + c,
        d = [h, h, f, h, f, f, h, h, f, f, h, f],
        m = 6,
        g = 6,
        v = 3,
        p = 2,
        u = 1,
        S = new Float32Array(v * g * m),
        b = new Float32Array(p * g * m),
        y = new Float32Array(u * g * m);
      for (let E = 0; E < m; E++) {
        let A = ((E % 3) * 2) / 3 - 1,
          I = E > 2 ? 0 : -1,
          x = [A, I, 0, A + 2 / 3, I, 0, A + 2 / 3, I + 1, 0, A, I, 0, A + 2 / 3, I + 1, 0, A, I + 1, 0];
        (S.set(x, v * g * E), b.set(d, p * g * E));
        let M = [E, E, E, E, E, E];
        y.set(M, u * g * E);
      }
      let P = new Ti();
      (P.setAttribute("position", new hn(S, v)), P.setAttribute("uv", new hn(b, p)), P.setAttribute("faceIndex", new hn(y, u)), e.push(P), r > yr && r--);
    }
    return { lodPlanes: e, sizeLods: t, sigmas: i };
  }
  function Mh(n, e, t) {
    let i = new si(n, e, t);
    return ((i.texture.mapping = Ta), (i.texture.name = "PMREM.cubeUv"), (i.scissorTest = !0), i);
  }
  function js(n, e, t, i, r) {
    (n.viewport.set(e, t, i, r), n.scissor.set(e, t, i, r));
  }
  function Sg(n, e, t) {
    let i = new Float32Array(Gi),
      r = new G(0, 1, 0);
    return new Vt({
      name: "SphericalGaussianBlur",
      defines: { n: Gi, CUBEUV_TEXEL_WIDTH: 1 / e, CUBEUV_TEXEL_HEIGHT: 1 / t, CUBEUV_MAX_MIP: `${n}.0` },
      uniforms: {
        envMap: { value: null },
        samples: { value: 1 },
        weights: { value: i },
        latitudinal: { value: !1 },
        dTheta: { value: 0 },
        mipInt: { value: 0 },
        poleAxis: { value: r },
      },
      vertexShader: Kl(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,
      blending: yi,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function Sh() {
    return new Vt({
      name: "EquirectangularToCubeUV",
      uniforms: { envMap: { value: null } },
      vertexShader: Kl(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,
      blending: yi,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function bh() {
    return new Vt({
      name: "CubemapToCubeUV",
      uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 } },
      vertexShader: Kl(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,
      blending: yi,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function Kl() {
    return `

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`;
  }
  function bg(n) {
    let e = new WeakMap(),
      t = null;
    function i(o) {
      if (o && o.isTexture) {
        let l = o.mapping,
          c = l === Oo || l === zo,
          h = l === Er || l === Cr;
        if (c || h) {
          let f = e.get(o),
            d = f !== void 0 ? f.texture.pmremVersion : 0;
          if (o.isRenderTargetTexture && o.pmremVersion !== d)
            return (
              t === null && (t = new _a(n)),
              (f = c ? t.fromEquirectangular(o, f) : t.fromCubemap(o, f)),
              (f.texture.pmremVersion = o.pmremVersion),
              e.set(o, f),
              f.texture
            );
          if (f !== void 0) return f.texture;
          {
            let m = o.image;
            return (c && m && m.height > 0) || (h && m && r(m))
              ? (t === null && (t = new _a(n)),
                (f = c ? t.fromEquirectangular(o) : t.fromCubemap(o)),
                (f.texture.pmremVersion = o.pmremVersion),
                e.set(o, f),
                o.addEventListener("dispose", s),
                f.texture)
              : null;
          }
        }
      }
      return o;
    }
    function r(o) {
      let l = 0,
        c = 6;
      for (let h = 0; h < c; h++) o[h] !== void 0 && l++;
      return l === c;
    }
    function s(o) {
      let l = o.target;
      l.removeEventListener("dispose", s);
      let c = e.get(l);
      c !== void 0 && (e.delete(l), c.dispose());
    }
    function a() {
      ((e = new WeakMap()), t !== null && (t.dispose(), (t = null)));
    }
    return { get: i, dispose: a };
  }
  function wg(n) {
    let e = {};
    function t(i) {
      if (e[i] !== void 0) return e[i];
      let r;
      switch (i) {
        case "WEBGL_depth_texture":
          r = n.getExtension("WEBGL_depth_texture") || n.getExtension("MOZ_WEBGL_depth_texture") || n.getExtension("WEBKIT_WEBGL_depth_texture");
          break;
        case "EXT_texture_filter_anisotropic":
          r =
            n.getExtension("EXT_texture_filter_anisotropic") ||
            n.getExtension("MOZ_EXT_texture_filter_anisotropic") ||
            n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
          break;
        case "WEBGL_compressed_texture_s3tc":
          r =
            n.getExtension("WEBGL_compressed_texture_s3tc") ||
            n.getExtension("MOZ_WEBGL_compressed_texture_s3tc") ||
            n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
          break;
        case "WEBGL_compressed_texture_pvrtc":
          r = n.getExtension("WEBGL_compressed_texture_pvrtc") || n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
          break;
        default:
          r = n.getExtension(i);
      }
      return ((e[i] = r), r);
    }
    return {
      has: function (i) {
        return t(i) !== null;
      },
      init: function () {
        (t("EXT_color_buffer_float"),
          t("WEBGL_clip_cull_distance"),
          t("OES_texture_float_linear"),
          t("EXT_color_buffer_half_float"),
          t("WEBGL_multisampled_render_to_texture"),
          t("WEBGL_render_shared_exponent"));
      },
      get: function (i) {
        let r = t(i);
        return (r === null && us("THREE.WebGLRenderer: " + i + " extension not supported."), r);
      },
    };
  }
  function Tg(n, e, t, i) {
    let r = {},
      s = new WeakMap();
    function a(f) {
      let d = f.target;
      d.index !== null && e.remove(d.index);
      for (let g in d.attributes) e.remove(d.attributes[g]);
      for (let g in d.morphAttributes) {
        let v = d.morphAttributes[g];
        for (let p = 0, u = v.length; p < u; p++) e.remove(v[p]);
      }
      (d.removeEventListener("dispose", a), delete r[d.id]);
      let m = s.get(d);
      (m && (e.remove(m), s.delete(d)), i.releaseStatesOfGeometry(d), d.isInstancedBufferGeometry === !0 && delete d._maxInstanceCount, t.memory.geometries--);
    }
    function o(f, d) {
      return (r[d.id] === !0 || (d.addEventListener("dispose", a), (r[d.id] = !0), t.memory.geometries++), d);
    }
    function l(f) {
      let d = f.attributes;
      for (let g in d) e.update(d[g], n.ARRAY_BUFFER);
      let m = f.morphAttributes;
      for (let g in m) {
        let v = m[g];
        for (let p = 0, u = v.length; p < u; p++) e.update(v[p], n.ARRAY_BUFFER);
      }
    }
    function c(f) {
      let d = [],
        m = f.index,
        g = f.attributes.position,
        v = 0;
      if (m !== null) {
        let S = m.array;
        v = m.version;
        for (let b = 0, y = S.length; b < y; b += 3) {
          let P = S[b + 0],
            E = S[b + 1],
            A = S[b + 2];
          d.push(P, E, E, A, A, P);
        }
      } else if (g !== void 0) {
        let S = g.array;
        v = g.version;
        for (let b = 0, y = S.length / 3 - 1; b < y; b += 3) {
          let P = b + 0,
            E = b + 1,
            A = b + 2;
          d.push(P, E, E, A, A, P);
        }
      } else return;
      let p = new (iu(d) ? ma : pa)(d, 1);
      p.version = v;
      let u = s.get(f);
      (u && e.remove(u), s.set(f, p));
    }
    function h(f) {
      let d = s.get(f);
      if (d) {
        let m = f.index;
        m !== null && d.version < m.version && c(f);
      } else c(f);
      return s.get(f);
    }
    return { get: o, update: l, getWireframeAttribute: h };
  }
  function Ag(n, e, t) {
    let i;
    function r(d) {
      i = d;
    }
    let s, a;
    function o(d) {
      ((s = d.type), (a = d.bytesPerElement));
    }
    function l(d, m) {
      (n.drawElements(i, m, s, d * a), t.update(m, i, 1));
    }
    function c(d, m, g) {
      g !== 0 && (n.drawElementsInstanced(i, m, s, d * a, g), t.update(m, i, g));
    }
    function h(d, m, g) {
      if (g === 0) return;
      e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i, m, 0, s, d, 0, g);
      let p = 0;
      for (let u = 0; u < g; u++) p += m[u];
      t.update(p, i, 1);
    }
    function f(d, m, g, v) {
      if (g === 0) return;
      let p = e.get("WEBGL_multi_draw");
      if (p === null) for (let u = 0; u < d.length; u++) c(d[u] / a, m[u], v[u]);
      else {
        p.multiDrawElementsInstancedWEBGL(i, m, 0, s, d, 0, v, 0, g);
        let u = 0;
        for (let S = 0; S < g; S++) u += m[S] * v[S];
        t.update(u, i, 1);
      }
    }
    ((this.setMode = r), (this.setIndex = o), (this.render = l), (this.renderInstances = c), (this.renderMultiDraw = h), (this.renderMultiDrawInstances = f));
  }
  function Eg(n) {
    let e = { geometries: 0, textures: 0 },
      t = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 };
    function i(s, a, o) {
      switch ((t.calls++, a)) {
        case n.TRIANGLES:
          t.triangles += o * (s / 3);
          break;
        case n.LINES:
          t.lines += o * (s / 2);
          break;
        case n.LINE_STRIP:
          t.lines += o * (s - 1);
          break;
        case n.LINE_LOOP:
          t.lines += o * s;
          break;
        case n.POINTS:
          t.points += o * s;
          break;
        default:
          console.error("THREE.WebGLInfo: Unknown draw mode:", a);
          break;
      }
    }
    function r() {
      ((t.calls = 0), (t.triangles = 0), (t.points = 0), (t.lines = 0));
    }
    return { memory: e, render: t, programs: null, autoReset: !0, reset: r, update: i };
  }
  function Cg(n, e, t) {
    let i = new WeakMap(),
      r = new yt();
    function s(a, o, l) {
      let c = a.morphTargetInfluences,
        h = o.morphAttributes.position || o.morphAttributes.normal || o.morphAttributes.color,
        f = h !== void 0 ? h.length : 0,
        d = i.get(o);
      if (d === void 0 || d.count !== f) {
        let x = function () {
          (A.dispose(), i.delete(o), o.removeEventListener("dispose", x));
        };
        d !== void 0 && d.texture.dispose();
        let m = o.morphAttributes.position !== void 0,
          g = o.morphAttributes.normal !== void 0,
          v = o.morphAttributes.color !== void 0,
          p = o.morphAttributes.position || [],
          u = o.morphAttributes.normal || [],
          S = o.morphAttributes.color || [],
          b = 0;
        (m === !0 && (b = 1), g === !0 && (b = 2), v === !0 && (b = 3));
        let y = o.attributes.position.count * b,
          P = 1;
        y > e.maxTextureSize && ((P = Math.ceil(y / e.maxTextureSize)), (y = e.maxTextureSize));
        let E = new Float32Array(y * P * 4 * f),
          A = new ua(E, y, P, f);
        ((A.type = ti), (A.needsUpdate = !0));
        let I = b * 4;
        for (let M = 0; M < f; M++) {
          let R = p[M],
            H = u[M],
            L = S[M],
            W = y * P * 4 * M;
          for (let $ = 0; $ < R.count; $++) {
            let O = $ * I;
            (m === !0 && (r.fromBufferAttribute(R, $), (E[W + O + 0] = r.x), (E[W + O + 1] = r.y), (E[W + O + 2] = r.z), (E[W + O + 3] = 0)),
              g === !0 && (r.fromBufferAttribute(H, $), (E[W + O + 4] = r.x), (E[W + O + 5] = r.y), (E[W + O + 6] = r.z), (E[W + O + 7] = 0)),
              v === !0 &&
                (r.fromBufferAttribute(L, $), (E[W + O + 8] = r.x), (E[W + O + 9] = r.y), (E[W + O + 10] = r.z), (E[W + O + 11] = L.itemSize === 4 ? r.w : 1)));
          }
        }
        ((d = { count: f, texture: A, size: new st(y, P) }), i.set(o, d), o.addEventListener("dispose", x));
      }
      if (a.isInstancedMesh === !0 && a.morphTexture !== null) l.getUniforms().setValue(n, "morphTexture", a.morphTexture, t);
      else {
        let m = 0;
        for (let v = 0; v < c.length; v++) m += c[v];
        let g = o.morphTargetsRelative ? 1 : 1 - m;
        (l.getUniforms().setValue(n, "morphTargetBaseInfluence", g), l.getUniforms().setValue(n, "morphTargetInfluences", c));
      }
      (l.getUniforms().setValue(n, "morphTargetsTexture", d.texture, t), l.getUniforms().setValue(n, "morphTargetsTextureSize", d.size));
    }
    return { update: s };
  }
  function Rg(n, e, t, i) {
    let r = new WeakMap();
    function s(l) {
      let c = i.render.frame,
        h = l.geometry,
        f = e.get(l, h);
      if (
        (r.get(f) !== c && (e.update(f), r.set(f, c)),
        l.isInstancedMesh &&
          (l.hasEventListener("dispose", o) === !1 && l.addEventListener("dispose", o),
          r.get(l) !== c && (t.update(l.instanceMatrix, n.ARRAY_BUFFER), l.instanceColor !== null && t.update(l.instanceColor, n.ARRAY_BUFFER), r.set(l, c))),
        l.isSkinnedMesh)
      ) {
        let d = l.skeleton;
        r.get(d) !== c && (d.update(), r.set(d, c));
      }
      return f;
    }
    function a() {
      r = new WeakMap();
    }
    function o(l) {
      let c = l.target;
      (c.removeEventListener("dispose", o), t.remove(c.instanceMatrix), c.instanceColor !== null && t.remove(c.instanceColor));
    }
    return { update: s, dispose: a };
  }
  var ya = class extends un {
      constructor(e, t, i, r, s, a, o, l, c, h = br) {
        if (h !== br && h !== Ir) throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
        (i === void 0 && h === br && (i = qi),
          i === void 0 && h === Ir && (i = Rr),
          super(null, r, s, a, o, l, h, i, c),
          (this.isDepthTexture = !0),
          (this.image = { width: e, height: t }),
          (this.magFilter = o !== void 0 ? o : Rn),
          (this.minFilter = l !== void 0 ? l : Rn),
          (this.flipY = !1),
          (this.generateMipmaps = !1),
          (this.compareFunction = null));
      }
      copy(e) {
        return (super.copy(e), (this.compareFunction = e.compareFunction), this);
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (this.compareFunction !== null && (t.compareFunction = this.compareFunction), t);
      }
    },
    ou = new un(),
    wh = new ya(1, 1),
    lu = new ua(),
    cu = new vl(),
    hu = new va(),
    Th = [],
    Ah = [],
    Eh = new Float32Array(16),
    Ch = new Float32Array(9),
    Rh = new Float32Array(4);
  function Fr(n, e, t) {
    let i = n[0];
    if (i <= 0 || i > 0) return n;
    let r = e * t,
      s = Th[r];
    if ((s === void 0 && ((s = new Float32Array(r)), (Th[r] = s)), e !== 0)) {
      i.toArray(s, 0);
      for (let a = 1, o = 0; a !== e; ++a) ((o += t), n[a].toArray(s, o));
    }
    return s;
  }
  function It(n, e) {
    if (n.length !== e.length) return !1;
    for (let t = 0, i = n.length; t < i; t++) if (n[t] !== e[t]) return !1;
    return !0;
  }
  function Pt(n, e) {
    for (let t = 0, i = e.length; t < i; t++) n[t] = e[t];
  }
  function Ea(n, e) {
    let t = Ah[e];
    t === void 0 && ((t = new Int32Array(e)), (Ah[e] = t));
    for (let i = 0; i !== e; ++i) t[i] = n.allocateTextureUnit();
    return t;
  }
  function Ig(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1f(this.addr, e), (t[0] = e));
  }
  function Pg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (n.uniform2f(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (It(t, e)) return;
      (n.uniform2fv(this.addr, e), Pt(t, e));
    }
  }
  function Lg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3f(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else if (e.r !== void 0)
      (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) && (n.uniform3f(this.addr, e.r, e.g, e.b), (t[0] = e.r), (t[1] = e.g), (t[2] = e.b));
    else {
      if (It(t, e)) return;
      (n.uniform3fv(this.addr, e), Pt(t, e));
    }
  }
  function Ug(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4f(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (It(t, e)) return;
      (n.uniform4fv(this.addr, e), Pt(t, e));
    }
  }
  function Dg(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (It(t, e)) return;
      (n.uniformMatrix2fv(this.addr, !1, e), Pt(t, e));
    } else {
      if (It(t, i)) return;
      (Rh.set(i), n.uniformMatrix2fv(this.addr, !1, Rh), Pt(t, i));
    }
  }
  function Ng(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (It(t, e)) return;
      (n.uniformMatrix3fv(this.addr, !1, e), Pt(t, e));
    } else {
      if (It(t, i)) return;
      (Ch.set(i), n.uniformMatrix3fv(this.addr, !1, Ch), Pt(t, i));
    }
  }
  function Fg(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (It(t, e)) return;
      (n.uniformMatrix4fv(this.addr, !1, e), Pt(t, e));
    } else {
      if (It(t, i)) return;
      (Eh.set(i), n.uniformMatrix4fv(this.addr, !1, Eh), Pt(t, i));
    }
  }
  function Og(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1i(this.addr, e), (t[0] = e));
  }
  function zg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (n.uniform2i(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (It(t, e)) return;
      (n.uniform2iv(this.addr, e), Pt(t, e));
    }
  }
  function Bg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3i(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else {
      if (It(t, e)) return;
      (n.uniform3iv(this.addr, e), Pt(t, e));
    }
  }
  function kg(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4i(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (It(t, e)) return;
      (n.uniform4iv(this.addr, e), Pt(t, e));
    }
  }
  function Vg(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1ui(this.addr, e), (t[0] = e));
  }
  function Hg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (n.uniform2ui(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (It(t, e)) return;
      (n.uniform2uiv(this.addr, e), Pt(t, e));
    }
  }
  function Gg(n, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (n.uniform3ui(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else {
      if (It(t, e)) return;
      (n.uniform3uiv(this.addr, e), Pt(t, e));
    }
  }
  function Wg(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4ui(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (It(t, e)) return;
      (n.uniform4uiv(this.addr, e), Pt(t, e));
    }
  }
  function Xg(n, e, t) {
    let i = this.cache,
      r = t.allocateTextureUnit();
    i[0] !== r && (n.uniform1i(this.addr, r), (i[0] = r));
    let s;
    (this.type === n.SAMPLER_2D_SHADOW ? ((wh.compareFunction = nu), (s = wh)) : (s = ou), t.setTexture2D(e || s, r));
  }
  function qg(n, e, t) {
    let i = this.cache,
      r = t.allocateTextureUnit();
    (i[0] !== r && (n.uniform1i(this.addr, r), (i[0] = r)), t.setTexture3D(e || cu, r));
  }
  function Yg(n, e, t) {
    let i = this.cache,
      r = t.allocateTextureUnit();
    (i[0] !== r && (n.uniform1i(this.addr, r), (i[0] = r)), t.setTextureCube(e || hu, r));
  }
  function Zg(n, e, t) {
    let i = this.cache,
      r = t.allocateTextureUnit();
    (i[0] !== r && (n.uniform1i(this.addr, r), (i[0] = r)), t.setTexture2DArray(e || lu, r));
  }
  function $g(n) {
    switch (n) {
      case 5126:
        return Ig;
      case 35664:
        return Pg;
      case 35665:
        return Lg;
      case 35666:
        return Ug;
      case 35674:
        return Dg;
      case 35675:
        return Ng;
      case 35676:
        return Fg;
      case 5124:
      case 35670:
        return Og;
      case 35667:
      case 35671:
        return zg;
      case 35668:
      case 35672:
        return Bg;
      case 35669:
      case 35673:
        return kg;
      case 5125:
        return Vg;
      case 36294:
        return Hg;
      case 36295:
        return Gg;
      case 36296:
        return Wg;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return Xg;
      case 35679:
      case 36299:
      case 36307:
        return qg;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return Yg;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return Zg;
    }
  }
  function Jg(n, e) {
    n.uniform1fv(this.addr, e);
  }
  function Kg(n, e) {
    let t = Fr(e, this.size, 2);
    n.uniform2fv(this.addr, t);
  }
  function jg(n, e) {
    let t = Fr(e, this.size, 3);
    n.uniform3fv(this.addr, t);
  }
  function Qg(n, e) {
    let t = Fr(e, this.size, 4);
    n.uniform4fv(this.addr, t);
  }
  function e0(n, e) {
    let t = Fr(e, this.size, 4);
    n.uniformMatrix2fv(this.addr, !1, t);
  }
  function t0(n, e) {
    let t = Fr(e, this.size, 9);
    n.uniformMatrix3fv(this.addr, !1, t);
  }
  function n0(n, e) {
    let t = Fr(e, this.size, 16);
    n.uniformMatrix4fv(this.addr, !1, t);
  }
  function i0(n, e) {
    n.uniform1iv(this.addr, e);
  }
  function r0(n, e) {
    n.uniform2iv(this.addr, e);
  }
  function s0(n, e) {
    n.uniform3iv(this.addr, e);
  }
  function a0(n, e) {
    n.uniform4iv(this.addr, e);
  }
  function o0(n, e) {
    n.uniform1uiv(this.addr, e);
  }
  function l0(n, e) {
    n.uniform2uiv(this.addr, e);
  }
  function c0(n, e) {
    n.uniform3uiv(this.addr, e);
  }
  function h0(n, e) {
    n.uniform4uiv(this.addr, e);
  }
  function u0(n, e, t) {
    let i = this.cache,
      r = e.length,
      s = Ea(t, r);
    It(i, s) || (n.uniform1iv(this.addr, s), Pt(i, s));
    for (let a = 0; a !== r; ++a) t.setTexture2D(e[a] || ou, s[a]);
  }
  function f0(n, e, t) {
    let i = this.cache,
      r = e.length,
      s = Ea(t, r);
    It(i, s) || (n.uniform1iv(this.addr, s), Pt(i, s));
    for (let a = 0; a !== r; ++a) t.setTexture3D(e[a] || cu, s[a]);
  }
  function d0(n, e, t) {
    let i = this.cache,
      r = e.length,
      s = Ea(t, r);
    It(i, s) || (n.uniform1iv(this.addr, s), Pt(i, s));
    for (let a = 0; a !== r; ++a) t.setTextureCube(e[a] || hu, s[a]);
  }
  function p0(n, e, t) {
    let i = this.cache,
      r = e.length,
      s = Ea(t, r);
    It(i, s) || (n.uniform1iv(this.addr, s), Pt(i, s));
    for (let a = 0; a !== r; ++a) t.setTexture2DArray(e[a] || lu, s[a]);
  }
  function m0(n) {
    switch (n) {
      case 5126:
        return Jg;
      case 35664:
        return Kg;
      case 35665:
        return jg;
      case 35666:
        return Qg;
      case 35674:
        return e0;
      case 35675:
        return t0;
      case 35676:
        return n0;
      case 5124:
      case 35670:
        return i0;
      case 35667:
      case 35671:
        return r0;
      case 35668:
      case 35672:
        return s0;
      case 35669:
      case 35673:
        return a0;
      case 5125:
        return o0;
      case 36294:
        return l0;
      case 36295:
        return c0;
      case 36296:
        return h0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return u0;
      case 35679:
      case 36299:
      case 36307:
        return f0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return d0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return p0;
    }
  }
  var Sl = class {
      constructor(e, t, i) {
        ((this.id = e), (this.addr = i), (this.cache = []), (this.type = t.type), (this.setValue = $g(t.type)));
      }
    },
    bl = class {
      constructor(e, t, i) {
        ((this.id = e), (this.addr = i), (this.cache = []), (this.type = t.type), (this.size = t.size), (this.setValue = m0(t.type)));
      }
    },
    wl = class {
      constructor(e) {
        ((this.id = e), (this.seq = []), (this.map = {}));
      }
      setValue(e, t, i) {
        let r = this.seq;
        for (let s = 0, a = r.length; s !== a; ++s) {
          let o = r[s];
          o.setValue(e, t[o.id], i);
        }
      }
    },
    wo = /(\w+)(\])?(\[|\.)?/g;
  function Ih(n, e) {
    (n.seq.push(e), (n.map[e.id] = e));
  }
  function g0(n, e, t) {
    let i = n.name,
      r = i.length;
    for (wo.lastIndex = 0; ; ) {
      let s = wo.exec(i),
        a = wo.lastIndex,
        o = s[1],
        l = s[2] === "]",
        c = s[3];
      if ((l && (o = o | 0), c === void 0 || (c === "[" && a + 2 === r))) {
        Ih(t, c === void 0 ? new Sl(o, n, e) : new bl(o, n, e));
        break;
      } else {
        let f = t.map[o];
        (f === void 0 && ((f = new wl(o)), Ih(t, f)), (t = f));
      }
    }
  }
  var Tr = class {
    constructor(e, t) {
      ((this.seq = []), (this.map = {}));
      let i = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
      for (let r = 0; r < i; ++r) {
        let s = e.getActiveUniform(t, r),
          a = e.getUniformLocation(t, s.name);
        g0(s, a, this);
      }
    }
    setValue(e, t, i, r) {
      let s = this.map[t];
      s !== void 0 && s.setValue(e, i, r);
    }
    setOptional(e, t, i) {
      let r = t[i];
      r !== void 0 && this.setValue(e, i, r);
    }
    static upload(e, t, i, r) {
      for (let s = 0, a = t.length; s !== a; ++s) {
        let o = t[s],
          l = i[o.id];
        l.needsUpdate !== !1 && o.setValue(e, l.value, r);
      }
    }
    static seqWithValue(e, t) {
      let i = [];
      for (let r = 0, s = e.length; r !== s; ++r) {
        let a = e[r];
        a.id in t && i.push(a);
      }
      return i;
    }
  };
  function Ph(n, e, t) {
    let i = n.createShader(e);
    return (n.shaderSource(i, t), n.compileShader(i), i);
  }
  var v0 = 37297,
    x0 = 0;
  function _0(n, e) {
    let t = n.split(`
`),
      i = [],
      r = Math.max(e - 6, 0),
      s = Math.min(e + 6, t.length);
    for (let a = r; a < s; a++) {
      let o = a + 1;
      i.push(`${o === e ? ">" : " "} ${o}: ${t[a]}`);
    }
    return i.join(`
`);
  }
  var Lh = new Ye();
  function y0(n) {
    Je._getMatrix(Lh, Je.workingColorSpace, n);
    let e = `mat3( ${Lh.elements.map((t) => t.toFixed(4))} )`;
    switch (Je.getTransfer(n)) {
      case Aa:
        return [e, "LinearTransferOETF"];
      case lt:
        return [e, "sRGBTransferOETF"];
      default:
        return (console.warn("THREE.WebGLProgram: Unsupported color space: ", n), [e, "LinearTransferOETF"]);
    }
  }
  function Uh(n, e, t) {
    let i = n.getShaderParameter(e, n.COMPILE_STATUS),
      r = n.getShaderInfoLog(e).trim();
    if (i && r === "") return "";
    let s = /ERROR: 0:(\d+)/.exec(r);
    if (s) {
      let a = parseInt(s[1]);
      return (
        t.toUpperCase() +
        `

` +
        r +
        `

` +
        _0(n.getShaderSource(e), a)
      );
    } else return r;
  }
  function M0(n, e) {
    let t = y0(e);
    return [`vec4 ${n}( vec4 value ) {`, `	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`, "}"].join(`
`);
  }
  function S0(n, e) {
    let t;
    switch (e) {
      case qf:
        t = "Linear";
        break;
      case Yf:
        t = "Reinhard";
        break;
      case Zf:
        t = "Cineon";
        break;
      case $f:
        t = "ACESFilmic";
        break;
      case Kf:
        t = "AgX";
        break;
      case jf:
        t = "Neutral";
        break;
      case Jf:
        t = "Custom";
        break;
      default:
        (console.warn("THREE.WebGLProgram: Unsupported toneMapping:", e), (t = "Linear"));
    }
    return "vec3 " + n + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
  }
  var Qs = new G();
  function b0() {
    Je.getLuminanceCoefficients(Qs);
    let n = Qs.x.toFixed(4),
      e = Qs.y.toFixed(4),
      t = Qs.z.toFixed(4);
    return ["float luminance( const in vec3 rgb ) {", `	const vec3 weights = vec3( ${n}, ${e}, ${t} );`, "	return dot( weights, rgb );", "}"].join(`
`);
  }
  function w0(n) {
    return [
      n.extensionClipCullDistance ? "#extension GL_ANGLE_clip_cull_distance : require" : "",
      n.extensionMultiDraw ? "#extension GL_ANGLE_multi_draw : require" : "",
    ].filter(fs).join(`
`);
  }
  function T0(n) {
    let e = [];
    for (let t in n) {
      let i = n[t];
      i !== !1 && e.push("#define " + t + " " + i);
    }
    return e.join(`
`);
  }
  function A0(n, e) {
    let t = {},
      i = n.getProgramParameter(e, n.ACTIVE_ATTRIBUTES);
    for (let r = 0; r < i; r++) {
      let s = n.getActiveAttrib(e, r),
        a = s.name,
        o = 1;
      (s.type === n.FLOAT_MAT2 && (o = 2),
        s.type === n.FLOAT_MAT3 && (o = 3),
        s.type === n.FLOAT_MAT4 && (o = 4),
        (t[a] = { type: s.type, location: n.getAttribLocation(e, a), locationSize: o }));
    }
    return t;
  }
  function fs(n) {
    return n !== "";
  }
  function Dh(n, e) {
    let t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
    return n
      .replace(/NUM_DIR_LIGHTS/g, e.numDirLights)
      .replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights)
      .replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps)
      .replace(/NUM_SPOT_LIGHT_COORDS/g, t)
      .replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights)
      .replace(/NUM_POINT_LIGHTS/g, e.numPointLights)
      .replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights)
      .replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows)
      .replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps)
      .replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows)
      .replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
  }
  function Nh(n, e) {
    return n.replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
  }
  var E0 = /^[ \t]*#include +<([\w\d./]+)>/gm;
  function Tl(n) {
    return n.replace(E0, R0);
  }
  var C0 = new Map();
  function R0(n, e) {
    let t = Ze[e];
    if (t === void 0) {
      let i = C0.get(e);
      if (i !== void 0) ((t = Ze[i]), console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, i));
      else throw new Error("Can not resolve #include <" + e + ">");
    }
    return Tl(t);
  }
  var I0 = /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  function Fh(n) {
    return n.replace(I0, P0);
  }
  function P0(n, e, t, i) {
    let r = "";
    for (let s = parseInt(e); s < parseInt(t); s++) r += i.replace(/\[\s*i\s*\]/g, "[ " + s + " ]").replace(/UNROLLED_LOOP_INDEX/g, s);
    return r;
  }
  function Oh(n) {
    let e = `precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;
    return (
      n.precision === "highp"
        ? (e += `
#define HIGH_PRECISION`)
        : n.precision === "mediump"
          ? (e += `
#define MEDIUM_PRECISION`)
          : n.precision === "lowp" &&
            (e += `
#define LOW_PRECISION`),
      e
    );
  }
  function L0(n) {
    let e = "SHADOWMAP_TYPE_BASIC";
    return (
      n.shadowMapType === Gh
        ? (e = "SHADOWMAP_TYPE_PCF")
        : n.shadowMapType === Tf
          ? (e = "SHADOWMAP_TYPE_PCF_SOFT")
          : n.shadowMapType === Qn && (e = "SHADOWMAP_TYPE_VSM"),
      e
    );
  }
  function U0(n) {
    let e = "ENVMAP_TYPE_CUBE";
    if (n.envMap)
      switch (n.envMapMode) {
        case Er:
        case Cr:
          e = "ENVMAP_TYPE_CUBE";
          break;
        case Ta:
          e = "ENVMAP_TYPE_CUBE_UV";
          break;
      }
    return e;
  }
  function D0(n) {
    let e = "ENVMAP_MODE_REFLECTION";
    if (n.envMap)
      switch (n.envMapMode) {
        case Cr:
          e = "ENVMAP_MODE_REFRACTION";
          break;
      }
    return e;
  }
  function N0(n) {
    let e = "ENVMAP_BLENDING_NONE";
    if (n.envMap)
      switch (n.combine) {
        case Wh:
          e = "ENVMAP_BLENDING_MULTIPLY";
          break;
        case Wf:
          e = "ENVMAP_BLENDING_MIX";
          break;
        case Xf:
          e = "ENVMAP_BLENDING_ADD";
          break;
      }
    return e;
  }
  function F0(n) {
    let e = n.envMapCubeUVHeight;
    if (e === null) return null;
    let t = Math.log2(e) - 2,
      i = 1 / e;
    return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 7 * 16)), texelHeight: i, maxMip: t };
  }
  function O0(n, e, t, i) {
    let r = n.getContext(),
      s = t.defines,
      a = t.vertexShader,
      o = t.fragmentShader,
      l = L0(t),
      c = U0(t),
      h = D0(t),
      f = N0(t),
      d = F0(t),
      m = w0(t),
      g = T0(s),
      v = r.createProgram(),
      p,
      u,
      S = t.glslVersion
        ? "#version " +
          t.glslVersion +
          `
`
        : "";
    (t.isRawShaderMaterial
      ? ((p = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(fs).join(`
`)),
        p.length > 0 &&
          (p += `
`),
        (u = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(fs).join(`
`)),
        u.length > 0 &&
          (u += `
`))
      : ((p = [
          Oh(t),
          "#define SHADER_TYPE " + t.shaderType,
          "#define SHADER_NAME " + t.shaderName,
          g,
          t.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "",
          t.batching ? "#define USE_BATCHING" : "",
          t.batchingColor ? "#define USE_BATCHING_COLOR" : "",
          t.instancing ? "#define USE_INSTANCING" : "",
          t.instancingColor ? "#define USE_INSTANCING_COLOR" : "",
          t.instancingMorph ? "#define USE_INSTANCING_MORPH" : "",
          t.useFog && t.fog ? "#define USE_FOG" : "",
          t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
          t.map ? "#define USE_MAP" : "",
          t.envMap ? "#define USE_ENVMAP" : "",
          t.envMap ? "#define " + h : "",
          t.lightMap ? "#define USE_LIGHTMAP" : "",
          t.aoMap ? "#define USE_AOMAP" : "",
          t.bumpMap ? "#define USE_BUMPMAP" : "",
          t.normalMap ? "#define USE_NORMALMAP" : "",
          t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
          t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
          t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "",
          t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
          t.anisotropy ? "#define USE_ANISOTROPY" : "",
          t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
          t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
          t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
          t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
          t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
          t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
          t.specularMap ? "#define USE_SPECULARMAP" : "",
          t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
          t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
          t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
          t.metalnessMap ? "#define USE_METALNESSMAP" : "",
          t.alphaMap ? "#define USE_ALPHAMAP" : "",
          t.alphaHash ? "#define USE_ALPHAHASH" : "",
          t.transmission ? "#define USE_TRANSMISSION" : "",
          t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
          t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
          t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
          t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
          t.mapUv ? "#define MAP_UV " + t.mapUv : "",
          t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "",
          t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "",
          t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "",
          t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "",
          t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "",
          t.normalMapUv ? "#define NORMALMAP_UV " + t.normalMapUv : "",
          t.displacementMapUv ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv : "",
          t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "",
          t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "",
          t.anisotropyMapUv ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv : "",
          t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv : "",
          t.clearcoatNormalMapUv ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv : "",
          t.clearcoatRoughnessMapUv ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv : "",
          t.iridescenceMapUv ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv : "",
          t.iridescenceThicknessMapUv ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv : "",
          t.sheenColorMapUv ? "#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv : "",
          t.sheenRoughnessMapUv ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv : "",
          t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "",
          t.specularColorMapUv ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv : "",
          t.specularIntensityMapUv ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv : "",
          t.transmissionMapUv ? "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv : "",
          t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "",
          t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
          t.vertexColors ? "#define USE_COLOR" : "",
          t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
          t.vertexUv1s ? "#define USE_UV1" : "",
          t.vertexUv2s ? "#define USE_UV2" : "",
          t.vertexUv3s ? "#define USE_UV3" : "",
          t.pointsUvs ? "#define USE_POINTS_UV" : "",
          t.flatShading ? "#define FLAT_SHADED" : "",
          t.skinning ? "#define USE_SKINNING" : "",
          t.morphTargets ? "#define USE_MORPHTARGETS" : "",
          t.morphNormals && t.flatShading === !1 ? "#define USE_MORPHNORMALS" : "",
          t.morphColors ? "#define USE_MORPHCOLORS" : "",
          t.morphTargetsCount > 0 ? "#define MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride : "",
          t.morphTargetsCount > 0 ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount : "",
          t.doubleSided ? "#define DOUBLE_SIDED" : "",
          t.flipSided ? "#define FLIP_SIDED" : "",
          t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
          t.shadowMapEnabled ? "#define " + l : "",
          t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "",
          t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
          t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
          t.reverseDepthBuffer ? "#define USE_REVERSEDEPTHBUF" : "",
          "uniform mat4 modelMatrix;",
          "uniform mat4 modelViewMatrix;",
          "uniform mat4 projectionMatrix;",
          "uniform mat4 viewMatrix;",
          "uniform mat3 normalMatrix;",
          "uniform vec3 cameraPosition;",
          "uniform bool isOrthographic;",
          "#ifdef USE_INSTANCING",
          "	attribute mat4 instanceMatrix;",
          "#endif",
          "#ifdef USE_INSTANCING_COLOR",
          "	attribute vec3 instanceColor;",
          "#endif",
          "#ifdef USE_INSTANCING_MORPH",
          "	uniform sampler2D morphTexture;",
          "#endif",
          "attribute vec3 position;",
          "attribute vec3 normal;",
          "attribute vec2 uv;",
          "#ifdef USE_UV1",
          "	attribute vec2 uv1;",
          "#endif",
          "#ifdef USE_UV2",
          "	attribute vec2 uv2;",
          "#endif",
          "#ifdef USE_UV3",
          "	attribute vec2 uv3;",
          "#endif",
          "#ifdef USE_TANGENT",
          "	attribute vec4 tangent;",
          "#endif",
          "#if defined( USE_COLOR_ALPHA )",
          "	attribute vec4 color;",
          "#elif defined( USE_COLOR )",
          "	attribute vec3 color;",
          "#endif",
          "#ifdef USE_SKINNING",
          "	attribute vec4 skinIndex;",
          "	attribute vec4 skinWeight;",
          "#endif",
          `
`,
        ].filter(fs).join(`
`)),
        (u = [
          Oh(t),
          "#define SHADER_TYPE " + t.shaderType,
          "#define SHADER_NAME " + t.shaderName,
          g,
          t.useFog && t.fog ? "#define USE_FOG" : "",
          t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
          t.alphaToCoverage ? "#define ALPHA_TO_COVERAGE" : "",
          t.map ? "#define USE_MAP" : "",
          t.matcap ? "#define USE_MATCAP" : "",
          t.envMap ? "#define USE_ENVMAP" : "",
          t.envMap ? "#define " + c : "",
          t.envMap ? "#define " + h : "",
          t.envMap ? "#define " + f : "",
          d ? "#define CUBEUV_TEXEL_WIDTH " + d.texelWidth : "",
          d ? "#define CUBEUV_TEXEL_HEIGHT " + d.texelHeight : "",
          d ? "#define CUBEUV_MAX_MIP " + d.maxMip + ".0" : "",
          t.lightMap ? "#define USE_LIGHTMAP" : "",
          t.aoMap ? "#define USE_AOMAP" : "",
          t.bumpMap ? "#define USE_BUMPMAP" : "",
          t.normalMap ? "#define USE_NORMALMAP" : "",
          t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
          t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
          t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
          t.anisotropy ? "#define USE_ANISOTROPY" : "",
          t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
          t.clearcoat ? "#define USE_CLEARCOAT" : "",
          t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
          t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
          t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
          t.dispersion ? "#define USE_DISPERSION" : "",
          t.iridescence ? "#define USE_IRIDESCENCE" : "",
          t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
          t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
          t.specularMap ? "#define USE_SPECULARMAP" : "",
          t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
          t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
          t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
          t.metalnessMap ? "#define USE_METALNESSMAP" : "",
          t.alphaMap ? "#define USE_ALPHAMAP" : "",
          t.alphaTest ? "#define USE_ALPHATEST" : "",
          t.alphaHash ? "#define USE_ALPHAHASH" : "",
          t.sheen ? "#define USE_SHEEN" : "",
          t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
          t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
          t.transmission ? "#define USE_TRANSMISSION" : "",
          t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
          t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
          t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
          t.vertexColors || t.instancingColor || t.batchingColor ? "#define USE_COLOR" : "",
          t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
          t.vertexUv1s ? "#define USE_UV1" : "",
          t.vertexUv2s ? "#define USE_UV2" : "",
          t.vertexUv3s ? "#define USE_UV3" : "",
          t.pointsUvs ? "#define USE_POINTS_UV" : "",
          t.gradientMap ? "#define USE_GRADIENTMAP" : "",
          t.flatShading ? "#define FLAT_SHADED" : "",
          t.doubleSided ? "#define DOUBLE_SIDED" : "",
          t.flipSided ? "#define FLIP_SIDED" : "",
          t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
          t.shadowMapEnabled ? "#define " + l : "",
          t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "",
          t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
          t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "",
          t.decodeVideoTextureEmissive ? "#define DECODE_VIDEO_TEXTURE_EMISSIVE" : "",
          t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
          t.reverseDepthBuffer ? "#define USE_REVERSEDEPTHBUF" : "",
          "uniform mat4 viewMatrix;",
          "uniform vec3 cameraPosition;",
          "uniform bool isOrthographic;",
          t.toneMapping !== Mi ? "#define TONE_MAPPING" : "",
          t.toneMapping !== Mi ? Ze.tonemapping_pars_fragment : "",
          t.toneMapping !== Mi ? S0("toneMapping", t.toneMapping) : "",
          t.dithering ? "#define DITHERING" : "",
          t.opaque ? "#define OPAQUE" : "",
          Ze.colorspace_pars_fragment,
          M0("linearToOutputTexel", t.outputColorSpace),
          b0(),
          t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "",
          `
`,
        ].filter(fs).join(`
`))),
      (a = Tl(a)),
      (a = Dh(a, t)),
      (a = Nh(a, t)),
      (o = Tl(o)),
      (o = Dh(o, t)),
      (o = Nh(o, t)),
      (a = Fh(a)),
      (o = Fh(o)),
      t.isRawShaderMaterial !== !0 &&
        ((S = `#version 300 es
`),
        (p =
          [m, "#define attribute in", "#define varying out", "#define texture2D texture"].join(`
`) +
          `
` +
          p),
        (u =
          [
            "#define varying in",
            t.glslVersion === Kc ? "" : "layout(location = 0) out highp vec4 pc_fragColor;",
            t.glslVersion === Kc ? "" : "#define gl_FragColor pc_fragColor",
            "#define gl_FragDepthEXT gl_FragDepth",
            "#define texture2D texture",
            "#define textureCube texture",
            "#define texture2DProj textureProj",
            "#define texture2DLodEXT textureLod",
            "#define texture2DProjLodEXT textureProjLod",
            "#define textureCubeLodEXT textureLod",
            "#define texture2DGradEXT textureGrad",
            "#define texture2DProjGradEXT textureProjGrad",
            "#define textureCubeGradEXT textureGrad",
          ].join(`
`) +
          `
` +
          u)));
    let b = S + p + a,
      y = S + u + o,
      P = Ph(r, r.VERTEX_SHADER, b),
      E = Ph(r, r.FRAGMENT_SHADER, y);
    (r.attachShader(v, P),
      r.attachShader(v, E),
      t.index0AttributeName !== void 0 ? r.bindAttribLocation(v, 0, t.index0AttributeName) : t.morphTargets === !0 && r.bindAttribLocation(v, 0, "position"),
      r.linkProgram(v));
    function A(R) {
      if (n.debug.checkShaderErrors) {
        let H = r.getProgramInfoLog(v).trim(),
          L = r.getShaderInfoLog(P).trim(),
          W = r.getShaderInfoLog(E).trim(),
          $ = !0,
          O = !0;
        if (r.getProgramParameter(v, r.LINK_STATUS) === !1)
          if ((($ = !1), typeof n.debug.onShaderError == "function")) n.debug.onShaderError(r, v, P, E);
          else {
            let te = Uh(r, P, "vertex"),
              k = Uh(r, E, "fragment");
            console.error(
              "THREE.WebGLProgram: Shader Error " +
                r.getError() +
                " - VALIDATE_STATUS " +
                r.getProgramParameter(v, r.VALIDATE_STATUS) +
                `

Material Name: ` +
                R.name +
                `
Material Type: ` +
                R.type +
                `

Program Info Log: ` +
                H +
                `
` +
                te +
                `
` +
                k,
            );
          }
        else H !== "" ? console.warn("THREE.WebGLProgram: Program Info Log:", H) : (L === "" || W === "") && (O = !1);
        O && (R.diagnostics = { runnable: $, programLog: H, vertexShader: { log: L, prefix: p }, fragmentShader: { log: W, prefix: u } });
      }
      (r.deleteShader(P), r.deleteShader(E), (I = new Tr(r, v)), (x = A0(r, v)));
    }
    let I;
    this.getUniforms = function () {
      return (I === void 0 && A(this), I);
    };
    let x;
    this.getAttributes = function () {
      return (x === void 0 && A(this), x);
    };
    let M = t.rendererExtensionParallelShaderCompile === !1;
    return (
      (this.isReady = function () {
        return (M === !1 && (M = r.getProgramParameter(v, v0)), M);
      }),
      (this.destroy = function () {
        (i.releaseStatesOfProgram(this), r.deleteProgram(v), (this.program = void 0));
      }),
      (this.type = t.shaderType),
      (this.name = t.shaderName),
      (this.id = x0++),
      (this.cacheKey = e),
      (this.usedTimes = 1),
      (this.program = v),
      (this.vertexShader = P),
      (this.fragmentShader = E),
      this
    );
  }
  var z0 = 0,
    Al = class {
      constructor() {
        ((this.shaderCache = new Map()), (this.materialCache = new Map()));
      }
      update(e) {
        let t = e.vertexShader,
          i = e.fragmentShader,
          r = this._getShaderStage(t),
          s = this._getShaderStage(i),
          a = this._getShaderCacheForMaterial(e);
        return (a.has(r) === !1 && (a.add(r), r.usedTimes++), a.has(s) === !1 && (a.add(s), s.usedTimes++), this);
      }
      remove(e) {
        let t = this.materialCache.get(e);
        for (let i of t) (i.usedTimes--, i.usedTimes === 0 && this.shaderCache.delete(i.code));
        return (this.materialCache.delete(e), this);
      }
      getVertexShaderID(e) {
        return this._getShaderStage(e.vertexShader).id;
      }
      getFragmentShaderID(e) {
        return this._getShaderStage(e.fragmentShader).id;
      }
      dispose() {
        (this.shaderCache.clear(), this.materialCache.clear());
      }
      _getShaderCacheForMaterial(e) {
        let t = this.materialCache,
          i = t.get(e);
        return (i === void 0 && ((i = new Set()), t.set(e, i)), i);
      }
      _getShaderStage(e) {
        let t = this.shaderCache,
          i = t.get(e);
        return (i === void 0 && ((i = new El(e)), t.set(e, i)), i);
      }
    },
    El = class {
      constructor(e) {
        ((this.id = z0++), (this.code = e), (this.usedTimes = 0));
      }
    };
  function B0(n, e, t, i, r, s, a) {
    let o = new fa(),
      l = new Al(),
      c = new Set(),
      h = [],
      f = r.logarithmicDepthBuffer,
      d = r.vertexTextures,
      m = r.precision,
      g = {
        MeshDepthMaterial: "depth",
        MeshDistanceMaterial: "distanceRGBA",
        MeshNormalMaterial: "normal",
        MeshBasicMaterial: "basic",
        MeshLambertMaterial: "lambert",
        MeshPhongMaterial: "phong",
        MeshToonMaterial: "toon",
        MeshStandardMaterial: "physical",
        MeshPhysicalMaterial: "physical",
        MeshMatcapMaterial: "matcap",
        LineBasicMaterial: "basic",
        LineDashedMaterial: "dashed",
        PointsMaterial: "points",
        ShadowMaterial: "shadow",
        SpriteMaterial: "sprite",
      };
    function v(x) {
      return (c.add(x), x === 0 ? "uv" : `uv${x}`);
    }
    function p(x, M, R, H, L) {
      let W = H.fog,
        $ = L.geometry,
        O = x.isMeshStandardMaterial ? H.environment : null,
        te = (x.isMeshStandardMaterial ? t : e).get(x.envMap || O),
        k = te && te.mapping === Ta ? te.image.height : null,
        ne = g[x.type];
      x.precision !== null &&
        ((m = r.getMaxPrecision(x.precision)),
        m !== x.precision && console.warn("THREE.WebGLProgram.getParameters:", x.precision, "not supported, using", m, "instead."));
      let ee = $.morphAttributes.position || $.morphAttributes.normal || $.morphAttributes.color,
        C = ee !== void 0 ? ee.length : 0,
        he = 0;
      ($.morphAttributes.position !== void 0 && (he = 1), $.morphAttributes.normal !== void 0 && (he = 2), $.morphAttributes.color !== void 0 && (he = 3));
      let we, V, j, pe;
      if (ne) {
        let Ke = Fn[ne];
        ((we = Ke.vertexShader), (V = Ke.fragmentShader));
      } else ((we = x.vertexShader), (V = x.fragmentShader), l.update(x), (j = l.getVertexShaderID(x)), (pe = l.getFragmentShaderID(x)));
      let ce = n.getRenderTarget(),
        Te = n.state.buffers.depth.getReversed(),
        Ae = L.isInstancedMesh === !0,
        Re = L.isBatchedMesh === !0,
        He = !!x.map,
        Fe = !!x.matcap,
        We = !!te,
        D = !!x.aoMap,
        pt = !!x.lightMap,
        Xe = !!x.bumpMap,
        Be = !!x.normalMap,
        Q = !!x.displacementMap,
        se = !!x.emissiveMap,
        ae = !!x.metalnessMap,
        T = !!x.roughnessMap,
        _ = x.anisotropy > 0,
        F = x.clearcoat > 0,
        Z = x.dispersion > 0,
        J = x.iridescence > 0,
        K = x.sheen > 0,
        Ee = x.transmission > 0,
        de = _ && !!x.anisotropyMap,
        ve = F && !!x.clearcoatMap,
        Oe = F && !!x.clearcoatNormalMap,
        oe = F && !!x.clearcoatRoughnessMap,
        ye = J && !!x.iridescenceMap,
        Ue = J && !!x.iridescenceThicknessMap,
        me = K && !!x.sheenColorMap,
        le = K && !!x.sheenRoughnessMap,
        Ne = !!x.specularMap,
        Ce = !!x.specularColorMap,
        ke = !!x.specularIntensityMap,
        U = Ee && !!x.transmissionMap,
        fe = Ee && !!x.thicknessMap,
        Y = !!x.gradientMap,
        ie = !!x.alphaMap,
        xe = x.alphaTest > 0,
        _e = !!x.alphaHash,
        Ve = !!x.extensions,
        ht = Mi;
      x.toneMapped && (ce === null || ce.isXRRenderTarget === !0) && (ht = n.toneMapping);
      let Tt = {
        shaderID: ne,
        shaderType: x.type,
        shaderName: x.name,
        vertexShader: we,
        fragmentShader: V,
        defines: x.defines,
        customVertexShaderID: j,
        customFragmentShaderID: pe,
        isRawShaderMaterial: x.isRawShaderMaterial === !0,
        glslVersion: x.glslVersion,
        precision: m,
        batching: Re,
        batchingColor: Re && L._colorsTexture !== null,
        instancing: Ae,
        instancingColor: Ae && L.instanceColor !== null,
        instancingMorph: Ae && L.morphTexture !== null,
        supportsVertexTextures: d,
        outputColorSpace: ce === null ? n.outputColorSpace : ce.isXRRenderTarget === !0 ? ce.texture.colorSpace : Dr,
        alphaToCoverage: !!x.alphaToCoverage,
        map: He,
        matcap: Fe,
        envMap: We,
        envMapMode: We && te.mapping,
        envMapCubeUVHeight: k,
        aoMap: D,
        lightMap: pt,
        bumpMap: Xe,
        normalMap: Be,
        displacementMap: d && Q,
        emissiveMap: se,
        normalMapObjectSpace: Be && x.normalMapType === id,
        normalMapTangentSpace: Be && x.normalMapType === nd,
        metalnessMap: ae,
        roughnessMap: T,
        anisotropy: _,
        anisotropyMap: de,
        clearcoat: F,
        clearcoatMap: ve,
        clearcoatNormalMap: Oe,
        clearcoatRoughnessMap: oe,
        dispersion: Z,
        iridescence: J,
        iridescenceMap: ye,
        iridescenceThicknessMap: Ue,
        sheen: K,
        sheenColorMap: me,
        sheenRoughnessMap: le,
        specularMap: Ne,
        specularColorMap: Ce,
        specularIntensityMap: ke,
        transmission: Ee,
        transmissionMap: U,
        thicknessMap: fe,
        gradientMap: Y,
        opaque: x.transparent === !1 && x.blending === Sr && x.alphaToCoverage === !1,
        alphaMap: ie,
        alphaTest: xe,
        alphaHash: _e,
        combine: x.combine,
        mapUv: He && v(x.map.channel),
        aoMapUv: D && v(x.aoMap.channel),
        lightMapUv: pt && v(x.lightMap.channel),
        bumpMapUv: Xe && v(x.bumpMap.channel),
        normalMapUv: Be && v(x.normalMap.channel),
        displacementMapUv: Q && v(x.displacementMap.channel),
        emissiveMapUv: se && v(x.emissiveMap.channel),
        metalnessMapUv: ae && v(x.metalnessMap.channel),
        roughnessMapUv: T && v(x.roughnessMap.channel),
        anisotropyMapUv: de && v(x.anisotropyMap.channel),
        clearcoatMapUv: ve && v(x.clearcoatMap.channel),
        clearcoatNormalMapUv: Oe && v(x.clearcoatNormalMap.channel),
        clearcoatRoughnessMapUv: oe && v(x.clearcoatRoughnessMap.channel),
        iridescenceMapUv: ye && v(x.iridescenceMap.channel),
        iridescenceThicknessMapUv: Ue && v(x.iridescenceThicknessMap.channel),
        sheenColorMapUv: me && v(x.sheenColorMap.channel),
        sheenRoughnessMapUv: le && v(x.sheenRoughnessMap.channel),
        specularMapUv: Ne && v(x.specularMap.channel),
        specularColorMapUv: Ce && v(x.specularColorMap.channel),
        specularIntensityMapUv: ke && v(x.specularIntensityMap.channel),
        transmissionMapUv: U && v(x.transmissionMap.channel),
        thicknessMapUv: fe && v(x.thicknessMap.channel),
        alphaMapUv: ie && v(x.alphaMap.channel),
        vertexTangents: !!$.attributes.tangent && (Be || _),
        vertexColors: x.vertexColors,
        vertexAlphas: x.vertexColors === !0 && !!$.attributes.color && $.attributes.color.itemSize === 4,
        pointsUvs: L.isPoints === !0 && !!$.attributes.uv && (He || ie),
        fog: !!W,
        useFog: x.fog === !0,
        fogExp2: !!W && W.isFogExp2,
        flatShading: x.flatShading === !0,
        sizeAttenuation: x.sizeAttenuation === !0,
        logarithmicDepthBuffer: f,
        reverseDepthBuffer: Te,
        skinning: L.isSkinnedMesh === !0,
        morphTargets: $.morphAttributes.position !== void 0,
        morphNormals: $.morphAttributes.normal !== void 0,
        morphColors: $.morphAttributes.color !== void 0,
        morphTargetsCount: C,
        morphTextureStride: he,
        numDirLights: M.directional.length,
        numPointLights: M.point.length,
        numSpotLights: M.spot.length,
        numSpotLightMaps: M.spotLightMap.length,
        numRectAreaLights: M.rectArea.length,
        numHemiLights: M.hemi.length,
        numDirLightShadows: M.directionalShadowMap.length,
        numPointLightShadows: M.pointShadowMap.length,
        numSpotLightShadows: M.spotShadowMap.length,
        numSpotLightShadowsWithMaps: M.numSpotLightShadowsWithMaps,
        numLightProbes: M.numLightProbes,
        numClippingPlanes: a.numPlanes,
        numClipIntersection: a.numIntersection,
        dithering: x.dithering,
        shadowMapEnabled: n.shadowMap.enabled && R.length > 0,
        shadowMapType: n.shadowMap.type,
        toneMapping: ht,
        decodeVideoTexture: He && x.map.isVideoTexture === !0 && Je.getTransfer(x.map.colorSpace) === lt,
        decodeVideoTextureEmissive: se && x.emissiveMap.isVideoTexture === !0 && Je.getTransfer(x.emissiveMap.colorSpace) === lt,
        premultipliedAlpha: x.premultipliedAlpha,
        doubleSided: x.side === jt,
        flipSided: x.side === rn,
        useDepthPacking: x.depthPacking >= 0,
        depthPacking: x.depthPacking || 0,
        index0AttributeName: x.index0AttributeName,
        extensionClipCullDistance: Ve && x.extensions.clipCullDistance === !0 && i.has("WEBGL_clip_cull_distance"),
        extensionMultiDraw: ((Ve && x.extensions.multiDraw === !0) || Re) && i.has("WEBGL_multi_draw"),
        rendererExtensionParallelShaderCompile: i.has("KHR_parallel_shader_compile"),
        customProgramCacheKey: x.customProgramCacheKey(),
      };
      return ((Tt.vertexUv1s = c.has(1)), (Tt.vertexUv2s = c.has(2)), (Tt.vertexUv3s = c.has(3)), c.clear(), Tt);
    }
    function u(x) {
      let M = [];
      if ((x.shaderID ? M.push(x.shaderID) : (M.push(x.customVertexShaderID), M.push(x.customFragmentShaderID)), x.defines !== void 0))
        for (let R in x.defines) (M.push(R), M.push(x.defines[R]));
      return (x.isRawShaderMaterial === !1 && (S(M, x), b(M, x), M.push(n.outputColorSpace)), M.push(x.customProgramCacheKey), M.join());
    }
    function S(x, M) {
      (x.push(M.precision),
        x.push(M.outputColorSpace),
        x.push(M.envMapMode),
        x.push(M.envMapCubeUVHeight),
        x.push(M.mapUv),
        x.push(M.alphaMapUv),
        x.push(M.lightMapUv),
        x.push(M.aoMapUv),
        x.push(M.bumpMapUv),
        x.push(M.normalMapUv),
        x.push(M.displacementMapUv),
        x.push(M.emissiveMapUv),
        x.push(M.metalnessMapUv),
        x.push(M.roughnessMapUv),
        x.push(M.anisotropyMapUv),
        x.push(M.clearcoatMapUv),
        x.push(M.clearcoatNormalMapUv),
        x.push(M.clearcoatRoughnessMapUv),
        x.push(M.iridescenceMapUv),
        x.push(M.iridescenceThicknessMapUv),
        x.push(M.sheenColorMapUv),
        x.push(M.sheenRoughnessMapUv),
        x.push(M.specularMapUv),
        x.push(M.specularColorMapUv),
        x.push(M.specularIntensityMapUv),
        x.push(M.transmissionMapUv),
        x.push(M.thicknessMapUv),
        x.push(M.combine),
        x.push(M.fogExp2),
        x.push(M.sizeAttenuation),
        x.push(M.morphTargetsCount),
        x.push(M.morphAttributeCount),
        x.push(M.numDirLights),
        x.push(M.numPointLights),
        x.push(M.numSpotLights),
        x.push(M.numSpotLightMaps),
        x.push(M.numHemiLights),
        x.push(M.numRectAreaLights),
        x.push(M.numDirLightShadows),
        x.push(M.numPointLightShadows),
        x.push(M.numSpotLightShadows),
        x.push(M.numSpotLightShadowsWithMaps),
        x.push(M.numLightProbes),
        x.push(M.shadowMapType),
        x.push(M.toneMapping),
        x.push(M.numClippingPlanes),
        x.push(M.numClipIntersection),
        x.push(M.depthPacking));
    }
    function b(x, M) {
      (o.disableAll(),
        M.supportsVertexTextures && o.enable(0),
        M.instancing && o.enable(1),
        M.instancingColor && o.enable(2),
        M.instancingMorph && o.enable(3),
        M.matcap && o.enable(4),
        M.envMap && o.enable(5),
        M.normalMapObjectSpace && o.enable(6),
        M.normalMapTangentSpace && o.enable(7),
        M.clearcoat && o.enable(8),
        M.iridescence && o.enable(9),
        M.alphaTest && o.enable(10),
        M.vertexColors && o.enable(11),
        M.vertexAlphas && o.enable(12),
        M.vertexUv1s && o.enable(13),
        M.vertexUv2s && o.enable(14),
        M.vertexUv3s && o.enable(15),
        M.vertexTangents && o.enable(16),
        M.anisotropy && o.enable(17),
        M.alphaHash && o.enable(18),
        M.batching && o.enable(19),
        M.dispersion && o.enable(20),
        M.batchingColor && o.enable(21),
        x.push(o.mask),
        o.disableAll(),
        M.fog && o.enable(0),
        M.useFog && o.enable(1),
        M.flatShading && o.enable(2),
        M.logarithmicDepthBuffer && o.enable(3),
        M.reverseDepthBuffer && o.enable(4),
        M.skinning && o.enable(5),
        M.morphTargets && o.enable(6),
        M.morphNormals && o.enable(7),
        M.morphColors && o.enable(8),
        M.premultipliedAlpha && o.enable(9),
        M.shadowMapEnabled && o.enable(10),
        M.doubleSided && o.enable(11),
        M.flipSided && o.enable(12),
        M.useDepthPacking && o.enable(13),
        M.dithering && o.enable(14),
        M.transmission && o.enable(15),
        M.sheen && o.enable(16),
        M.opaque && o.enable(17),
        M.pointsUvs && o.enable(18),
        M.decodeVideoTexture && o.enable(19),
        M.decodeVideoTextureEmissive && o.enable(20),
        M.alphaToCoverage && o.enable(21),
        x.push(o.mask));
    }
    function y(x) {
      let M = g[x.type],
        R;
      if (M) {
        let H = Fn[M];
        R = Rd.clone(H.uniforms);
      } else R = x.uniforms;
      return R;
    }
    function P(x, M) {
      let R;
      for (let H = 0, L = h.length; H < L; H++) {
        let W = h[H];
        if (W.cacheKey === M) {
          ((R = W), ++R.usedTimes);
          break;
        }
      }
      return (R === void 0 && ((R = new O0(n, M, x, s)), h.push(R)), R);
    }
    function E(x) {
      if (--x.usedTimes === 0) {
        let M = h.indexOf(x);
        ((h[M] = h[h.length - 1]), h.pop(), x.destroy());
      }
    }
    function A(x) {
      l.remove(x);
    }
    function I() {
      l.dispose();
    }
    return { getParameters: p, getProgramCacheKey: u, getUniforms: y, acquireProgram: P, releaseProgram: E, releaseShaderCache: A, programs: h, dispose: I };
  }
  function k0() {
    let n = new WeakMap();
    function e(a) {
      return n.has(a);
    }
    function t(a) {
      let o = n.get(a);
      return (o === void 0 && ((o = {}), n.set(a, o)), o);
    }
    function i(a) {
      n.delete(a);
    }
    function r(a, o, l) {
      n.get(a)[o] = l;
    }
    function s() {
      n = new WeakMap();
    }
    return { has: e, get: t, remove: i, update: r, dispose: s };
  }
  function V0(n, e) {
    return n.groupOrder !== e.groupOrder
      ? n.groupOrder - e.groupOrder
      : n.renderOrder !== e.renderOrder
        ? n.renderOrder - e.renderOrder
        : n.material.id !== e.material.id
          ? n.material.id - e.material.id
          : n.z !== e.z
            ? n.z - e.z
            : n.id - e.id;
  }
  function zh(n, e) {
    return n.groupOrder !== e.groupOrder
      ? n.groupOrder - e.groupOrder
      : n.renderOrder !== e.renderOrder
        ? n.renderOrder - e.renderOrder
        : n.z !== e.z
          ? e.z - n.z
          : n.id - e.id;
  }
  function Bh() {
    let n = [],
      e = 0,
      t = [],
      i = [],
      r = [];
    function s() {
      ((e = 0), (t.length = 0), (i.length = 0), (r.length = 0));
    }
    function a(f, d, m, g, v, p) {
      let u = n[e];
      return (
        u === void 0
          ? ((u = { id: f.id, object: f, geometry: d, material: m, groupOrder: g, renderOrder: f.renderOrder, z: v, group: p }), (n[e] = u))
          : ((u.id = f.id), (u.object = f), (u.geometry = d), (u.material = m), (u.groupOrder = g), (u.renderOrder = f.renderOrder), (u.z = v), (u.group = p)),
        e++,
        u
      );
    }
    function o(f, d, m, g, v, p) {
      let u = a(f, d, m, g, v, p);
      m.transmission > 0 ? i.push(u) : m.transparent === !0 ? r.push(u) : t.push(u);
    }
    function l(f, d, m, g, v, p) {
      let u = a(f, d, m, g, v, p);
      m.transmission > 0 ? i.unshift(u) : m.transparent === !0 ? r.unshift(u) : t.unshift(u);
    }
    function c(f, d) {
      (t.length > 1 && t.sort(f || V0), i.length > 1 && i.sort(d || zh), r.length > 1 && r.sort(d || zh));
    }
    function h() {
      for (let f = e, d = n.length; f < d; f++) {
        let m = n[f];
        if (m.id === null) break;
        ((m.id = null), (m.object = null), (m.geometry = null), (m.material = null), (m.group = null));
      }
    }
    return { opaque: t, transmissive: i, transparent: r, init: s, push: o, unshift: l, finish: h, sort: c };
  }
  function H0() {
    let n = new WeakMap();
    function e(i, r) {
      let s = n.get(i),
        a;
      return (s === void 0 ? ((a = new Bh()), n.set(i, [a])) : r >= s.length ? ((a = new Bh()), s.push(a)) : (a = s[r]), a);
    }
    function t() {
      n = new WeakMap();
    }
    return { get: e, dispose: t };
  }
  function G0() {
    let n = {};
    return {
      get: function (e) {
        if (n[e.id] !== void 0) return n[e.id];
        let t;
        switch (e.type) {
          case "DirectionalLight":
            t = { direction: new G(), color: new rt() };
            break;
          case "SpotLight":
            t = { position: new G(), direction: new G(), color: new rt(), distance: 0, coneCos: 0, penumbraCos: 0, decay: 0 };
            break;
          case "PointLight":
            t = { position: new G(), color: new rt(), distance: 0, decay: 0 };
            break;
          case "HemisphereLight":
            t = { direction: new G(), skyColor: new rt(), groundColor: new rt() };
            break;
          case "RectAreaLight":
            t = { color: new rt(), position: new G(), halfWidth: new G(), halfHeight: new G() };
            break;
        }
        return ((n[e.id] = t), t);
      },
    };
  }
  function W0() {
    let n = {};
    return {
      get: function (e) {
        if (n[e.id] !== void 0) return n[e.id];
        let t;
        switch (e.type) {
          case "DirectionalLight":
            t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new st() };
            break;
          case "SpotLight":
            t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new st() };
            break;
          case "PointLight":
            t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new st(), shadowCameraNear: 1, shadowCameraFar: 1e3 };
            break;
        }
        return ((n[e.id] = t), t);
      },
    };
  }
  var X0 = 0;
  function q0(n, e) {
    return (e.castShadow ? 2 : 0) - (n.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (n.map ? 1 : 0);
  }
  function Y0(n) {
    let e = new G0(),
      t = W0(),
      i = {
        version: 0,
        hash: {
          directionalLength: -1,
          pointLength: -1,
          spotLength: -1,
          rectAreaLength: -1,
          hemiLength: -1,
          numDirectionalShadows: -1,
          numPointShadows: -1,
          numSpotShadows: -1,
          numSpotMaps: -1,
          numLightProbes: -1,
        },
        ambient: [0, 0, 0],
        probe: [],
        directional: [],
        directionalShadow: [],
        directionalShadowMap: [],
        directionalShadowMatrix: [],
        spot: [],
        spotLightMap: [],
        spotShadow: [],
        spotShadowMap: [],
        spotLightMatrix: [],
        rectArea: [],
        rectAreaLTC1: null,
        rectAreaLTC2: null,
        point: [],
        pointShadow: [],
        pointShadowMap: [],
        pointShadowMatrix: [],
        hemi: [],
        numSpotLightShadowsWithMaps: 0,
        numLightProbes: 0,
      };
    for (let c = 0; c < 9; c++) i.probe.push(new G());
    let r = new G(),
      s = new Et(),
      a = new Et();
    function o(c) {
      let h = 0,
        f = 0,
        d = 0;
      for (let x = 0; x < 9; x++) i.probe[x].set(0, 0, 0);
      let m = 0,
        g = 0,
        v = 0,
        p = 0,
        u = 0,
        S = 0,
        b = 0,
        y = 0,
        P = 0,
        E = 0,
        A = 0;
      c.sort(q0);
      for (let x = 0, M = c.length; x < M; x++) {
        let R = c[x],
          H = R.color,
          L = R.intensity,
          W = R.distance,
          $ = R.shadow && R.shadow.map ? R.shadow.map.texture : null;
        if (R.isAmbientLight) ((h += H.r * L), (f += H.g * L), (d += H.b * L));
        else if (R.isLightProbe) {
          for (let O = 0; O < 9; O++) i.probe[O].addScaledVector(R.sh.coefficients[O], L);
          A++;
        } else if (R.isDirectionalLight) {
          let O = e.get(R);
          if ((O.color.copy(R.color).multiplyScalar(R.intensity), R.castShadow)) {
            let te = R.shadow,
              k = t.get(R);
            ((k.shadowIntensity = te.intensity),
              (k.shadowBias = te.bias),
              (k.shadowNormalBias = te.normalBias),
              (k.shadowRadius = te.radius),
              (k.shadowMapSize = te.mapSize),
              (i.directionalShadow[m] = k),
              (i.directionalShadowMap[m] = $),
              (i.directionalShadowMatrix[m] = R.shadow.matrix),
              S++);
          }
          ((i.directional[m] = O), m++);
        } else if (R.isSpotLight) {
          let O = e.get(R);
          (O.position.setFromMatrixPosition(R.matrixWorld),
            O.color.copy(H).multiplyScalar(L),
            (O.distance = W),
            (O.coneCos = Math.cos(R.angle)),
            (O.penumbraCos = Math.cos(R.angle * (1 - R.penumbra))),
            (O.decay = R.decay),
            (i.spot[v] = O));
          let te = R.shadow;
          if ((R.map && ((i.spotLightMap[P] = R.map), P++, te.updateMatrices(R), R.castShadow && E++), (i.spotLightMatrix[v] = te.matrix), R.castShadow)) {
            let k = t.get(R);
            ((k.shadowIntensity = te.intensity),
              (k.shadowBias = te.bias),
              (k.shadowNormalBias = te.normalBias),
              (k.shadowRadius = te.radius),
              (k.shadowMapSize = te.mapSize),
              (i.spotShadow[v] = k),
              (i.spotShadowMap[v] = $),
              y++);
          }
          v++;
        } else if (R.isRectAreaLight) {
          let O = e.get(R);
          (O.color.copy(H).multiplyScalar(L), O.halfWidth.set(R.width * 0.5, 0, 0), O.halfHeight.set(0, R.height * 0.5, 0), (i.rectArea[p] = O), p++);
        } else if (R.isPointLight) {
          let O = e.get(R);
          if ((O.color.copy(R.color).multiplyScalar(R.intensity), (O.distance = R.distance), (O.decay = R.decay), R.castShadow)) {
            let te = R.shadow,
              k = t.get(R);
            ((k.shadowIntensity = te.intensity),
              (k.shadowBias = te.bias),
              (k.shadowNormalBias = te.normalBias),
              (k.shadowRadius = te.radius),
              (k.shadowMapSize = te.mapSize),
              (k.shadowCameraNear = te.camera.near),
              (k.shadowCameraFar = te.camera.far),
              (i.pointShadow[g] = k),
              (i.pointShadowMap[g] = $),
              (i.pointShadowMatrix[g] = R.shadow.matrix),
              b++);
          }
          ((i.point[g] = O), g++);
        } else if (R.isHemisphereLight) {
          let O = e.get(R);
          (O.skyColor.copy(R.color).multiplyScalar(L), O.groundColor.copy(R.groundColor).multiplyScalar(L), (i.hemi[u] = O), u++);
        }
      }
      (p > 0 &&
        (n.has("OES_texture_float_linear") === !0
          ? ((i.rectAreaLTC1 = ge.LTC_FLOAT_1), (i.rectAreaLTC2 = ge.LTC_FLOAT_2))
          : ((i.rectAreaLTC1 = ge.LTC_HALF_1), (i.rectAreaLTC2 = ge.LTC_HALF_2))),
        (i.ambient[0] = h),
        (i.ambient[1] = f),
        (i.ambient[2] = d));
      let I = i.hash;
      (I.directionalLength !== m ||
        I.pointLength !== g ||
        I.spotLength !== v ||
        I.rectAreaLength !== p ||
        I.hemiLength !== u ||
        I.numDirectionalShadows !== S ||
        I.numPointShadows !== b ||
        I.numSpotShadows !== y ||
        I.numSpotMaps !== P ||
        I.numLightProbes !== A) &&
        ((i.directional.length = m),
        (i.spot.length = v),
        (i.rectArea.length = p),
        (i.point.length = g),
        (i.hemi.length = u),
        (i.directionalShadow.length = S),
        (i.directionalShadowMap.length = S),
        (i.pointShadow.length = b),
        (i.pointShadowMap.length = b),
        (i.spotShadow.length = y),
        (i.spotShadowMap.length = y),
        (i.directionalShadowMatrix.length = S),
        (i.pointShadowMatrix.length = b),
        (i.spotLightMatrix.length = y + P - E),
        (i.spotLightMap.length = P),
        (i.numSpotLightShadowsWithMaps = E),
        (i.numLightProbes = A),
        (I.directionalLength = m),
        (I.pointLength = g),
        (I.spotLength = v),
        (I.rectAreaLength = p),
        (I.hemiLength = u),
        (I.numDirectionalShadows = S),
        (I.numPointShadows = b),
        (I.numSpotShadows = y),
        (I.numSpotMaps = P),
        (I.numLightProbes = A),
        (i.version = X0++));
    }
    function l(c, h) {
      let f = 0,
        d = 0,
        m = 0,
        g = 0,
        v = 0,
        p = h.matrixWorldInverse;
      for (let u = 0, S = c.length; u < S; u++) {
        let b = c[u];
        if (b.isDirectionalLight) {
          let y = i.directional[f];
          (y.direction.setFromMatrixPosition(b.matrixWorld),
            r.setFromMatrixPosition(b.target.matrixWorld),
            y.direction.sub(r),
            y.direction.transformDirection(p),
            f++);
        } else if (b.isSpotLight) {
          let y = i.spot[m];
          (y.position.setFromMatrixPosition(b.matrixWorld),
            y.position.applyMatrix4(p),
            y.direction.setFromMatrixPosition(b.matrixWorld),
            r.setFromMatrixPosition(b.target.matrixWorld),
            y.direction.sub(r),
            y.direction.transformDirection(p),
            m++);
        } else if (b.isRectAreaLight) {
          let y = i.rectArea[g];
          (y.position.setFromMatrixPosition(b.matrixWorld),
            y.position.applyMatrix4(p),
            a.identity(),
            s.copy(b.matrixWorld),
            s.premultiply(p),
            a.extractRotation(s),
            y.halfWidth.set(b.width * 0.5, 0, 0),
            y.halfHeight.set(0, b.height * 0.5, 0),
            y.halfWidth.applyMatrix4(a),
            y.halfHeight.applyMatrix4(a),
            g++);
        } else if (b.isPointLight) {
          let y = i.point[d];
          (y.position.setFromMatrixPosition(b.matrixWorld), y.position.applyMatrix4(p), d++);
        } else if (b.isHemisphereLight) {
          let y = i.hemi[v];
          (y.direction.setFromMatrixPosition(b.matrixWorld), y.direction.transformDirection(p), v++);
        }
      }
    }
    return { setup: o, setupView: l, state: i };
  }
  function kh(n) {
    let e = new Y0(n),
      t = [],
      i = [];
    function r(h) {
      ((c.camera = h), (t.length = 0), (i.length = 0));
    }
    function s(h) {
      t.push(h);
    }
    function a(h) {
      i.push(h);
    }
    function o() {
      e.setup(t);
    }
    function l(h) {
      e.setupView(t, h);
    }
    let c = { lightsArray: t, shadowsArray: i, camera: null, lights: e, transmissionRenderTarget: {} };
    return { init: r, state: c, setupLights: o, setupLightsView: l, pushLight: s, pushShadow: a };
  }
  function Z0(n) {
    let e = new WeakMap();
    function t(r, s = 0) {
      let a = e.get(r),
        o;
      return (a === void 0 ? ((o = new kh(n)), e.set(r, [o])) : s >= a.length ? ((o = new kh(n)), a.push(o)) : (o = a[s]), o);
    }
    function i() {
      e = new WeakMap();
    }
    return { get: t, dispose: i };
  }
  var Cl = class extends Pr {
      static get type() {
        return "MeshDepthMaterial";
      }
      constructor(e) {
        (super(),
          (this.isMeshDepthMaterial = !0),
          (this.depthPacking = ed),
          (this.map = null),
          (this.alphaMap = null),
          (this.displacementMap = null),
          (this.displacementScale = 1),
          (this.displacementBias = 0),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.depthPacking = e.depthPacking),
          (this.map = e.map),
          (this.alphaMap = e.alphaMap),
          (this.displacementMap = e.displacementMap),
          (this.displacementScale = e.displacementScale),
          (this.displacementBias = e.displacementBias),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          this
        );
      }
    },
    Rl = class extends Pr {
      static get type() {
        return "MeshDistanceMaterial";
      }
      constructor(e) {
        (super(),
          (this.isMeshDistanceMaterial = !0),
          (this.map = null),
          (this.alphaMap = null),
          (this.displacementMap = null),
          (this.displacementScale = 1),
          (this.displacementBias = 0),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.map = e.map),
          (this.alphaMap = e.alphaMap),
          (this.displacementMap = e.displacementMap),
          (this.displacementScale = e.displacementScale),
          (this.displacementBias = e.displacementBias),
          this
        );
      }
    },
    $0 = `void main() {
	gl_Position = vec4( position, 1.0 );
}`,
    J0 = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;
  function K0(n, e, t) {
    let i = new xa(),
      r = new st(),
      s = new st(),
      a = new yt(),
      o = new Cl({ depthPacking: td }),
      l = new Rl(),
      c = {},
      h = t.maxTextureSize,
      f = { [Si]: rn, [rn]: Si, [jt]: jt },
      d = new Vt({
        defines: { VSM_SAMPLES: 8 },
        uniforms: { shadow_pass: { value: null }, resolution: { value: new st() }, radius: { value: 4 } },
        vertexShader: $0,
        fragmentShader: J0,
      }),
      m = d.clone();
    m.defines.HORIZONTAL_PASS = 1;
    let g = new Ti();
    g.setAttribute("position", new hn(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3));
    let v = new Ft(g, d),
      p = this;
    ((this.enabled = !1), (this.autoUpdate = !0), (this.needsUpdate = !1), (this.type = Gh));
    let u = this.type;
    this.render = function (E, A, I) {
      if (p.enabled === !1 || (p.autoUpdate === !1 && p.needsUpdate === !1) || E.length === 0) return;
      let x = n.getRenderTarget(),
        M = n.getActiveCubeFace(),
        R = n.getActiveMipmapLevel(),
        H = n.state;
      (H.setBlending(yi), H.buffers.color.setClear(1, 1, 1, 1), H.buffers.depth.setTest(!0), H.setScissorTest(!1));
      let L = u !== Qn && this.type === Qn,
        W = u === Qn && this.type !== Qn;
      for (let $ = 0, O = E.length; $ < O; $++) {
        let te = E[$],
          k = te.shadow;
        if (k === void 0) {
          console.warn("THREE.WebGLShadowMap:", te, "has no shadow.");
          continue;
        }
        if (k.autoUpdate === !1 && k.needsUpdate === !1) continue;
        r.copy(k.mapSize);
        let ne = k.getFrameExtents();
        if (
          (r.multiply(ne),
          s.copy(k.mapSize),
          (r.x > h || r.y > h) &&
            (r.x > h && ((s.x = Math.floor(h / ne.x)), (r.x = s.x * ne.x), (k.mapSize.x = s.x)),
            r.y > h && ((s.y = Math.floor(h / ne.y)), (r.y = s.y * ne.y), (k.mapSize.y = s.y))),
          k.map === null || L === !0 || W === !0)
        ) {
          let C = this.type !== Qn ? { minFilter: Rn, magFilter: Rn } : {};
          (k.map !== null && k.map.dispose(), (k.map = new si(r.x, r.y, C)), (k.map.texture.name = te.name + ".shadowMap"), k.camera.updateProjectionMatrix());
        }
        (n.setRenderTarget(k.map), n.clear());
        let ee = k.getViewportCount();
        for (let C = 0; C < ee; C++) {
          let he = k.getViewport(C);
          (a.set(s.x * he.x, s.y * he.y, s.x * he.z, s.y * he.w),
            H.viewport(a),
            k.updateMatrices(te, C),
            (i = k.getFrustum()),
            y(A, I, k.camera, te, this.type));
        }
        (k.isPointLightShadow !== !0 && this.type === Qn && S(k, I), (k.needsUpdate = !1));
      }
      ((u = this.type), (p.needsUpdate = !1), n.setRenderTarget(x, M, R));
    };
    function S(E, A) {
      let I = e.update(v);
      (d.defines.VSM_SAMPLES !== E.blurSamples &&
        ((d.defines.VSM_SAMPLES = E.blurSamples), (m.defines.VSM_SAMPLES = E.blurSamples), (d.needsUpdate = !0), (m.needsUpdate = !0)),
        E.mapPass === null && (E.mapPass = new si(r.x, r.y)),
        (d.uniforms.shadow_pass.value = E.map.texture),
        (d.uniforms.resolution.value = E.mapSize),
        (d.uniforms.radius.value = E.radius),
        n.setRenderTarget(E.mapPass),
        n.clear(),
        n.renderBufferDirect(A, null, I, d, v, null),
        (m.uniforms.shadow_pass.value = E.mapPass.texture),
        (m.uniforms.resolution.value = E.mapSize),
        (m.uniforms.radius.value = E.radius),
        n.setRenderTarget(E.map),
        n.clear(),
        n.renderBufferDirect(A, null, I, m, v, null));
    }
    function b(E, A, I, x) {
      let M = null,
        R = I.isPointLight === !0 ? E.customDistanceMaterial : E.customDepthMaterial;
      if (R !== void 0) M = R;
      else if (
        ((M = I.isPointLight === !0 ? l : o),
        (n.localClippingEnabled && A.clipShadows === !0 && Array.isArray(A.clippingPlanes) && A.clippingPlanes.length !== 0) ||
          (A.displacementMap && A.displacementScale !== 0) ||
          (A.alphaMap && A.alphaTest > 0) ||
          (A.map && A.alphaTest > 0))
      ) {
        let H = M.uuid,
          L = A.uuid,
          W = c[H];
        W === void 0 && ((W = {}), (c[H] = W));
        let $ = W[L];
        ($ === void 0 && (($ = M.clone()), (W[L] = $), A.addEventListener("dispose", P)), (M = $));
      }
      if (
        ((M.visible = A.visible),
        (M.wireframe = A.wireframe),
        x === Qn ? (M.side = A.shadowSide !== null ? A.shadowSide : A.side) : (M.side = A.shadowSide !== null ? A.shadowSide : f[A.side]),
        (M.alphaMap = A.alphaMap),
        (M.alphaTest = A.alphaTest),
        (M.map = A.map),
        (M.clipShadows = A.clipShadows),
        (M.clippingPlanes = A.clippingPlanes),
        (M.clipIntersection = A.clipIntersection),
        (M.displacementMap = A.displacementMap),
        (M.displacementScale = A.displacementScale),
        (M.displacementBias = A.displacementBias),
        (M.wireframeLinewidth = A.wireframeLinewidth),
        (M.linewidth = A.linewidth),
        I.isPointLight === !0 && M.isMeshDistanceMaterial === !0)
      ) {
        let H = n.properties.get(M);
        H.light = I;
      }
      return M;
    }
    function y(E, A, I, x, M) {
      if (E.visible === !1) return;
      if (
        E.layers.test(A.layers) &&
        (E.isMesh || E.isLine || E.isPoints) &&
        (E.castShadow || (E.receiveShadow && M === Qn)) &&
        (!E.frustumCulled || i.intersectsObject(E))
      ) {
        E.modelViewMatrix.multiplyMatrices(I.matrixWorldInverse, E.matrixWorld);
        let L = e.update(E),
          W = E.material;
        if (Array.isArray(W)) {
          let $ = L.groups;
          for (let O = 0, te = $.length; O < te; O++) {
            let k = $[O],
              ne = W[k.materialIndex];
            if (ne && ne.visible) {
              let ee = b(E, ne, x, M);
              (E.onBeforeShadow(n, E, A, I, L, ee, k), n.renderBufferDirect(I, null, L, ee, E, k), E.onAfterShadow(n, E, A, I, L, ee, k));
            }
          }
        } else if (W.visible) {
          let $ = b(E, W, x, M);
          (E.onBeforeShadow(n, E, A, I, L, $, null), n.renderBufferDirect(I, null, L, $, E, null), E.onAfterShadow(n, E, A, I, L, $, null));
        }
      }
      let H = E.children;
      for (let L = 0, W = H.length; L < W; L++) y(H[L], A, I, x, M);
    }
    function P(E) {
      E.target.removeEventListener("dispose", P);
      for (let I in c) {
        let x = c[I],
          M = E.target.uuid;
        M in x && (x[M].dispose(), delete x[M]);
      }
    }
  }
  var j0 = { [Io]: Po, [Lo]: No, [Uo]: Fo, [Ar]: Do, [Po]: Io, [No]: Lo, [Fo]: Uo, [Do]: Ar };
  function Q0(n, e) {
    function t() {
      let U = !1,
        fe = new yt(),
        Y = null,
        ie = new yt(0, 0, 0, 0);
      return {
        setMask: function (xe) {
          Y !== xe && !U && (n.colorMask(xe, xe, xe, xe), (Y = xe));
        },
        setLocked: function (xe) {
          U = xe;
        },
        setClear: function (xe, _e, Ve, ht, Tt) {
          (Tt === !0 && ((xe *= ht), (_e *= ht), (Ve *= ht)), fe.set(xe, _e, Ve, ht), ie.equals(fe) === !1 && (n.clearColor(xe, _e, Ve, ht), ie.copy(fe)));
        },
        reset: function () {
          ((U = !1), (Y = null), ie.set(-1, 0, 0, 0));
        },
      };
    }
    function i() {
      let U = !1,
        fe = !1,
        Y = null,
        ie = null,
        xe = null;
      return {
        setReversed: function (_e) {
          if (fe !== _e) {
            let Ve = e.get("EXT_clip_control");
            fe ? Ve.clipControlEXT(Ve.LOWER_LEFT_EXT, Ve.ZERO_TO_ONE_EXT) : Ve.clipControlEXT(Ve.LOWER_LEFT_EXT, Ve.NEGATIVE_ONE_TO_ONE_EXT);
            let ht = xe;
            ((xe = null), this.setClear(ht));
          }
          fe = _e;
        },
        getReversed: function () {
          return fe;
        },
        setTest: function (_e) {
          _e ? ce(n.DEPTH_TEST) : Te(n.DEPTH_TEST);
        },
        setMask: function (_e) {
          Y !== _e && !U && (n.depthMask(_e), (Y = _e));
        },
        setFunc: function (_e) {
          if ((fe && (_e = j0[_e]), ie !== _e)) {
            switch (_e) {
              case Io:
                n.depthFunc(n.NEVER);
                break;
              case Po:
                n.depthFunc(n.ALWAYS);
                break;
              case Lo:
                n.depthFunc(n.LESS);
                break;
              case Ar:
                n.depthFunc(n.LEQUAL);
                break;
              case Uo:
                n.depthFunc(n.EQUAL);
                break;
              case Do:
                n.depthFunc(n.GEQUAL);
                break;
              case No:
                n.depthFunc(n.GREATER);
                break;
              case Fo:
                n.depthFunc(n.NOTEQUAL);
                break;
              default:
                n.depthFunc(n.LEQUAL);
            }
            ie = _e;
          }
        },
        setLocked: function (_e) {
          U = _e;
        },
        setClear: function (_e) {
          xe !== _e && (fe && (_e = 1 - _e), n.clearDepth(_e), (xe = _e));
        },
        reset: function () {
          ((U = !1), (Y = null), (ie = null), (xe = null), (fe = !1));
        },
      };
    }
    function r() {
      let U = !1,
        fe = null,
        Y = null,
        ie = null,
        xe = null,
        _e = null,
        Ve = null,
        ht = null,
        Tt = null;
      return {
        setTest: function (Ke) {
          U || (Ke ? ce(n.STENCIL_TEST) : Te(n.STENCIL_TEST));
        },
        setMask: function (Ke) {
          fe !== Ke && !U && (n.stencilMask(Ke), (fe = Ke));
        },
        setFunc: function (Ke, en, an) {
          (Y !== Ke || ie !== en || xe !== an) && (n.stencilFunc(Ke, en, an), (Y = Ke), (ie = en), (xe = an));
        },
        setOp: function (Ke, en, an) {
          (_e !== Ke || Ve !== en || ht !== an) && (n.stencilOp(Ke, en, an), (_e = Ke), (Ve = en), (ht = an));
        },
        setLocked: function (Ke) {
          U = Ke;
        },
        setClear: function (Ke) {
          Tt !== Ke && (n.clearStencil(Ke), (Tt = Ke));
        },
        reset: function () {
          ((U = !1), (fe = null), (Y = null), (ie = null), (xe = null), (_e = null), (Ve = null), (ht = null), (Tt = null));
        },
      };
    }
    let s = new t(),
      a = new i(),
      o = new r(),
      l = new WeakMap(),
      c = new WeakMap(),
      h = {},
      f = {},
      d = new WeakMap(),
      m = [],
      g = null,
      v = !1,
      p = null,
      u = null,
      S = null,
      b = null,
      y = null,
      P = null,
      E = null,
      A = new rt(0, 0, 0),
      I = 0,
      x = !1,
      M = null,
      R = null,
      H = null,
      L = null,
      W = null,
      $ = n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
      O = !1,
      te = 0,
      k = n.getParameter(n.VERSION);
    k.indexOf("WebGL") !== -1
      ? ((te = parseFloat(/^WebGL (\d)/.exec(k)[1])), (O = te >= 1))
      : k.indexOf("OpenGL ES") !== -1 && ((te = parseFloat(/^OpenGL ES (\d)/.exec(k)[1])), (O = te >= 2));
    let ne = null,
      ee = {},
      C = n.getParameter(n.SCISSOR_BOX),
      he = n.getParameter(n.VIEWPORT),
      we = new yt().fromArray(C),
      V = new yt().fromArray(he);
    function j(U, fe, Y, ie) {
      let xe = new Uint8Array(4),
        _e = n.createTexture();
      (n.bindTexture(U, _e), n.texParameteri(U, n.TEXTURE_MIN_FILTER, n.NEAREST), n.texParameteri(U, n.TEXTURE_MAG_FILTER, n.NEAREST));
      for (let Ve = 0; Ve < Y; Ve++)
        U === n.TEXTURE_3D || U === n.TEXTURE_2D_ARRAY
          ? n.texImage3D(fe, 0, n.RGBA, 1, 1, ie, 0, n.RGBA, n.UNSIGNED_BYTE, xe)
          : n.texImage2D(fe + Ve, 0, n.RGBA, 1, 1, 0, n.RGBA, n.UNSIGNED_BYTE, xe);
      return _e;
    }
    let pe = {};
    ((pe[n.TEXTURE_2D] = j(n.TEXTURE_2D, n.TEXTURE_2D, 1)),
      (pe[n.TEXTURE_CUBE_MAP] = j(n.TEXTURE_CUBE_MAP, n.TEXTURE_CUBE_MAP_POSITIVE_X, 6)),
      (pe[n.TEXTURE_2D_ARRAY] = j(n.TEXTURE_2D_ARRAY, n.TEXTURE_2D_ARRAY, 1, 1)),
      (pe[n.TEXTURE_3D] = j(n.TEXTURE_3D, n.TEXTURE_3D, 1, 1)),
      s.setClear(0, 0, 0, 1),
      a.setClear(1),
      o.setClear(0),
      ce(n.DEPTH_TEST),
      a.setFunc(Ar),
      Xe(!1),
      Be(Gc),
      ce(n.CULL_FACE),
      D(yi));
    function ce(U) {
      h[U] !== !0 && (n.enable(U), (h[U] = !0));
    }
    function Te(U) {
      h[U] !== !1 && (n.disable(U), (h[U] = !1));
    }
    function Ae(U, fe) {
      return f[U] !== fe
        ? (n.bindFramebuffer(U, fe), (f[U] = fe), U === n.DRAW_FRAMEBUFFER && (f[n.FRAMEBUFFER] = fe), U === n.FRAMEBUFFER && (f[n.DRAW_FRAMEBUFFER] = fe), !0)
        : !1;
    }
    function Re(U, fe) {
      let Y = m,
        ie = !1;
      if (U) {
        ((Y = d.get(fe)), Y === void 0 && ((Y = []), d.set(fe, Y)));
        let xe = U.textures;
        if (Y.length !== xe.length || Y[0] !== n.COLOR_ATTACHMENT0) {
          for (let _e = 0, Ve = xe.length; _e < Ve; _e++) Y[_e] = n.COLOR_ATTACHMENT0 + _e;
          ((Y.length = xe.length), (ie = !0));
        }
      } else Y[0] !== n.BACK && ((Y[0] = n.BACK), (ie = !0));
      ie && n.drawBuffers(Y);
    }
    function He(U) {
      return g !== U ? (n.useProgram(U), (g = U), !0) : !1;
    }
    let Fe = { [Vi]: n.FUNC_ADD, [Ef]: n.FUNC_SUBTRACT, [Cf]: n.FUNC_REVERSE_SUBTRACT };
    ((Fe[Rf] = n.MIN), (Fe[If] = n.MAX));
    let We = {
      [Pf]: n.ZERO,
      [Lf]: n.ONE,
      [Uf]: n.SRC_COLOR,
      [Co]: n.SRC_ALPHA,
      [Bf]: n.SRC_ALPHA_SATURATE,
      [Of]: n.DST_COLOR,
      [Nf]: n.DST_ALPHA,
      [Df]: n.ONE_MINUS_SRC_COLOR,
      [Ro]: n.ONE_MINUS_SRC_ALPHA,
      [zf]: n.ONE_MINUS_DST_COLOR,
      [Ff]: n.ONE_MINUS_DST_ALPHA,
      [kf]: n.CONSTANT_COLOR,
      [Vf]: n.ONE_MINUS_CONSTANT_COLOR,
      [Hf]: n.CONSTANT_ALPHA,
      [Gf]: n.ONE_MINUS_CONSTANT_ALPHA,
    };
    function D(U, fe, Y, ie, xe, _e, Ve, ht, Tt, Ke) {
      if (U === yi) {
        v === !0 && (Te(n.BLEND), (v = !1));
        return;
      }
      if ((v === !1 && (ce(n.BLEND), (v = !0)), U !== Af)) {
        if (U !== p || Ke !== x) {
          if (((u !== Vi || y !== Vi) && (n.blendEquation(n.FUNC_ADD), (u = Vi), (y = Vi)), Ke))
            switch (U) {
              case Sr:
                n.blendFuncSeparate(n.ONE, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
                break;
              case oa:
                n.blendFunc(n.ONE, n.ONE);
                break;
              case Wc:
                n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
                break;
              case Xc:
                n.blendFuncSeparate(n.ZERO, n.SRC_COLOR, n.ZERO, n.SRC_ALPHA);
                break;
              default:
                console.error("THREE.WebGLState: Invalid blending: ", U);
                break;
            }
          else
            switch (U) {
              case Sr:
                n.blendFuncSeparate(n.SRC_ALPHA, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
                break;
              case oa:
                n.blendFunc(n.SRC_ALPHA, n.ONE);
                break;
              case Wc:
                n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
                break;
              case Xc:
                n.blendFunc(n.ZERO, n.SRC_COLOR);
                break;
              default:
                console.error("THREE.WebGLState: Invalid blending: ", U);
                break;
            }
          ((S = null), (b = null), (P = null), (E = null), A.set(0, 0, 0), (I = 0), (p = U), (x = Ke));
        }
        return;
      }
      ((xe = xe || fe),
        (_e = _e || Y),
        (Ve = Ve || ie),
        (fe !== u || xe !== y) && (n.blendEquationSeparate(Fe[fe], Fe[xe]), (u = fe), (y = xe)),
        (Y !== S || ie !== b || _e !== P || Ve !== E) && (n.blendFuncSeparate(We[Y], We[ie], We[_e], We[Ve]), (S = Y), (b = ie), (P = _e), (E = Ve)),
        (ht.equals(A) === !1 || Tt !== I) && (n.blendColor(ht.r, ht.g, ht.b, Tt), A.copy(ht), (I = Tt)),
        (p = U),
        (x = !1));
    }
    function pt(U, fe) {
      U.side === jt ? Te(n.CULL_FACE) : ce(n.CULL_FACE);
      let Y = U.side === rn;
      (fe && (Y = !Y),
        Xe(Y),
        U.blending === Sr && U.transparent === !1
          ? D(yi)
          : D(
              U.blending,
              U.blendEquation,
              U.blendSrc,
              U.blendDst,
              U.blendEquationAlpha,
              U.blendSrcAlpha,
              U.blendDstAlpha,
              U.blendColor,
              U.blendAlpha,
              U.premultipliedAlpha,
            ),
        a.setFunc(U.depthFunc),
        a.setTest(U.depthTest),
        a.setMask(U.depthWrite),
        s.setMask(U.colorWrite));
      let ie = U.stencilWrite;
      (o.setTest(ie),
        ie &&
          (o.setMask(U.stencilWriteMask), o.setFunc(U.stencilFunc, U.stencilRef, U.stencilFuncMask), o.setOp(U.stencilFail, U.stencilZFail, U.stencilZPass)),
        se(U.polygonOffset, U.polygonOffsetFactor, U.polygonOffsetUnits),
        U.alphaToCoverage === !0 ? ce(n.SAMPLE_ALPHA_TO_COVERAGE) : Te(n.SAMPLE_ALPHA_TO_COVERAGE));
    }
    function Xe(U) {
      M !== U && (U ? n.frontFace(n.CW) : n.frontFace(n.CCW), (M = U));
    }
    function Be(U) {
      (U !== bf
        ? (ce(n.CULL_FACE), U !== R && (U === Gc ? n.cullFace(n.BACK) : U === wf ? n.cullFace(n.FRONT) : n.cullFace(n.FRONT_AND_BACK)))
        : Te(n.CULL_FACE),
        (R = U));
    }
    function Q(U) {
      U !== H && (O && n.lineWidth(U), (H = U));
    }
    function se(U, fe, Y) {
      U ? (ce(n.POLYGON_OFFSET_FILL), (L !== fe || W !== Y) && (n.polygonOffset(fe, Y), (L = fe), (W = Y))) : Te(n.POLYGON_OFFSET_FILL);
    }
    function ae(U) {
      U ? ce(n.SCISSOR_TEST) : Te(n.SCISSOR_TEST);
    }
    function T(U) {
      (U === void 0 && (U = n.TEXTURE0 + $ - 1), ne !== U && (n.activeTexture(U), (ne = U)));
    }
    function _(U, fe, Y) {
      Y === void 0 && (ne === null ? (Y = n.TEXTURE0 + $ - 1) : (Y = ne));
      let ie = ee[Y];
      (ie === void 0 && ((ie = { type: void 0, texture: void 0 }), (ee[Y] = ie)),
        (ie.type !== U || ie.texture !== fe) && (ne !== Y && (n.activeTexture(Y), (ne = Y)), n.bindTexture(U, fe || pe[U]), (ie.type = U), (ie.texture = fe)));
    }
    function F() {
      let U = ee[ne];
      U !== void 0 && U.type !== void 0 && (n.bindTexture(U.type, null), (U.type = void 0), (U.texture = void 0));
    }
    function Z() {
      try {
        n.compressedTexImage2D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function J() {
      try {
        n.compressedTexImage3D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function K() {
      try {
        n.texSubImage2D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function Ee() {
      try {
        n.texSubImage3D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function de() {
      try {
        n.compressedTexSubImage2D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function ve() {
      try {
        n.compressedTexSubImage3D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function Oe() {
      try {
        n.texStorage2D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function oe() {
      try {
        n.texStorage3D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function ye() {
      try {
        n.texImage2D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function Ue() {
      try {
        n.texImage3D.apply(n, arguments);
      } catch (U) {
        console.error("THREE.WebGLState:", U);
      }
    }
    function me(U) {
      we.equals(U) === !1 && (n.scissor(U.x, U.y, U.z, U.w), we.copy(U));
    }
    function le(U) {
      V.equals(U) === !1 && (n.viewport(U.x, U.y, U.z, U.w), V.copy(U));
    }
    function Ne(U, fe) {
      let Y = c.get(fe);
      Y === void 0 && ((Y = new WeakMap()), c.set(fe, Y));
      let ie = Y.get(U);
      ie === void 0 && ((ie = n.getUniformBlockIndex(fe, U.name)), Y.set(U, ie));
    }
    function Ce(U, fe) {
      let ie = c.get(fe).get(U);
      l.get(fe) !== ie && (n.uniformBlockBinding(fe, ie, U.__bindingPointIndex), l.set(fe, ie));
    }
    function ke() {
      (n.disable(n.BLEND),
        n.disable(n.CULL_FACE),
        n.disable(n.DEPTH_TEST),
        n.disable(n.POLYGON_OFFSET_FILL),
        n.disable(n.SCISSOR_TEST),
        n.disable(n.STENCIL_TEST),
        n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),
        n.blendEquation(n.FUNC_ADD),
        n.blendFunc(n.ONE, n.ZERO),
        n.blendFuncSeparate(n.ONE, n.ZERO, n.ONE, n.ZERO),
        n.blendColor(0, 0, 0, 0),
        n.colorMask(!0, !0, !0, !0),
        n.clearColor(0, 0, 0, 0),
        n.depthMask(!0),
        n.depthFunc(n.LESS),
        a.setReversed(!1),
        n.clearDepth(1),
        n.stencilMask(4294967295),
        n.stencilFunc(n.ALWAYS, 0, 4294967295),
        n.stencilOp(n.KEEP, n.KEEP, n.KEEP),
        n.clearStencil(0),
        n.cullFace(n.BACK),
        n.frontFace(n.CCW),
        n.polygonOffset(0, 0),
        n.activeTexture(n.TEXTURE0),
        n.bindFramebuffer(n.FRAMEBUFFER, null),
        n.bindFramebuffer(n.DRAW_FRAMEBUFFER, null),
        n.bindFramebuffer(n.READ_FRAMEBUFFER, null),
        n.useProgram(null),
        n.lineWidth(1),
        n.scissor(0, 0, n.canvas.width, n.canvas.height),
        n.viewport(0, 0, n.canvas.width, n.canvas.height),
        (h = {}),
        (ne = null),
        (ee = {}),
        (f = {}),
        (d = new WeakMap()),
        (m = []),
        (g = null),
        (v = !1),
        (p = null),
        (u = null),
        (S = null),
        (b = null),
        (y = null),
        (P = null),
        (E = null),
        (A = new rt(0, 0, 0)),
        (I = 0),
        (x = !1),
        (M = null),
        (R = null),
        (H = null),
        (L = null),
        (W = null),
        we.set(0, 0, n.canvas.width, n.canvas.height),
        V.set(0, 0, n.canvas.width, n.canvas.height),
        s.reset(),
        a.reset(),
        o.reset());
    }
    return {
      buffers: { color: s, depth: a, stencil: o },
      enable: ce,
      disable: Te,
      bindFramebuffer: Ae,
      drawBuffers: Re,
      useProgram: He,
      setBlending: D,
      setMaterial: pt,
      setFlipSided: Xe,
      setCullFace: Be,
      setLineWidth: Q,
      setPolygonOffset: se,
      setScissorTest: ae,
      activeTexture: T,
      bindTexture: _,
      unbindTexture: F,
      compressedTexImage2D: Z,
      compressedTexImage3D: J,
      texImage2D: ye,
      texImage3D: Ue,
      updateUBOMapping: Ne,
      uniformBlockBinding: Ce,
      texStorage2D: Oe,
      texStorage3D: oe,
      texSubImage2D: K,
      texSubImage3D: Ee,
      compressedTexSubImage2D: de,
      compressedTexSubImage3D: ve,
      scissor: me,
      viewport: le,
      reset: ke,
    };
  }
  function Vh(n, e, t, i) {
    let r = ev(i);
    switch (t) {
      case $h:
        return n * e;
      case Kh:
        return n * e;
      case jh:
        return n * e * 2;
      case Qh:
        return ((n * e) / r.components) * r.byteLength;
      case Zl:
        return ((n * e) / r.components) * r.byteLength;
      case eu:
        return ((n * e * 2) / r.components) * r.byteLength;
      case $l:
        return ((n * e * 2) / r.components) * r.byteLength;
      case Jh:
        return ((n * e * 3) / r.components) * r.byteLength;
      case Cn:
        return ((n * e * 4) / r.components) * r.byteLength;
      case Jl:
        return ((n * e * 4) / r.components) * r.byteLength;
      case na:
      case ia:
        return Math.floor((n + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case ra:
      case sa:
        return Math.floor((n + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case Ho:
      case Wo:
        return (Math.max(n, 16) * Math.max(e, 8)) / 4;
      case Vo:
      case Go:
        return (Math.max(n, 8) * Math.max(e, 8)) / 2;
      case Xo:
      case qo:
        return Math.floor((n + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case Yo:
        return Math.floor((n + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case Zo:
        return Math.floor((n + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case $o:
        return Math.floor((n + 4) / 5) * Math.floor((e + 3) / 4) * 16;
      case Jo:
        return Math.floor((n + 4) / 5) * Math.floor((e + 4) / 5) * 16;
      case Ko:
        return Math.floor((n + 5) / 6) * Math.floor((e + 4) / 5) * 16;
      case jo:
        return Math.floor((n + 5) / 6) * Math.floor((e + 5) / 6) * 16;
      case Qo:
        return Math.floor((n + 7) / 8) * Math.floor((e + 4) / 5) * 16;
      case el:
        return Math.floor((n + 7) / 8) * Math.floor((e + 5) / 6) * 16;
      case tl:
        return Math.floor((n + 7) / 8) * Math.floor((e + 7) / 8) * 16;
      case nl:
        return Math.floor((n + 9) / 10) * Math.floor((e + 4) / 5) * 16;
      case il:
        return Math.floor((n + 9) / 10) * Math.floor((e + 5) / 6) * 16;
      case rl:
        return Math.floor((n + 9) / 10) * Math.floor((e + 7) / 8) * 16;
      case sl:
        return Math.floor((n + 9) / 10) * Math.floor((e + 9) / 10) * 16;
      case al:
        return Math.floor((n + 11) / 12) * Math.floor((e + 9) / 10) * 16;
      case ol:
        return Math.floor((n + 11) / 12) * Math.floor((e + 11) / 12) * 16;
      case aa:
      case ll:
      case cl:
        return Math.ceil(n / 4) * Math.ceil(e / 4) * 16;
      case tu:
      case hl:
        return Math.ceil(n / 4) * Math.ceil(e / 4) * 8;
      case ul:
      case fl:
        return Math.ceil(n / 4) * Math.ceil(e / 4) * 16;
    }
    throw new Error(`Unable to determine texture byte length for ${t} format.`);
  }
  function ev(n) {
    switch (n) {
      case ri:
      case qh:
        return { byteLength: 1, components: 1 };
      case ps:
      case Yh:
      case Ms:
        return { byteLength: 2, components: 1 };
      case ql:
      case Yl:
        return { byteLength: 2, components: 4 };
      case qi:
      case Xl:
      case ti:
        return { byteLength: 4, components: 1 };
      case Zh:
        return { byteLength: 4, components: 3 };
    }
    throw new Error(`Unknown texture type ${n}.`);
  }
  function tv(n, e, t, i, r, s, a) {
    let o = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null,
      l = typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent),
      c = new st(),
      h = new WeakMap(),
      f,
      d = new WeakMap(),
      m = !1;
    try {
      m = typeof OffscreenCanvas < "u" && new OffscreenCanvas(1, 1).getContext("2d") !== null;
    } catch {}
    function g(T, _) {
      return m ? new OffscreenCanvas(T, _) : ms("canvas");
    }
    function v(T, _, F) {
      let Z = 1,
        J = ae(T);
      if (((J.width > F || J.height > F) && (Z = F / Math.max(J.width, J.height)), Z < 1))
        if (
          (typeof HTMLImageElement < "u" && T instanceof HTMLImageElement) ||
          (typeof HTMLCanvasElement < "u" && T instanceof HTMLCanvasElement) ||
          (typeof ImageBitmap < "u" && T instanceof ImageBitmap) ||
          (typeof VideoFrame < "u" && T instanceof VideoFrame)
        ) {
          let K = Math.floor(Z * J.width),
            Ee = Math.floor(Z * J.height);
          f === void 0 && (f = g(K, Ee));
          let de = _ ? g(K, Ee) : f;
          return (
            (de.width = K),
            (de.height = Ee),
            de.getContext("2d").drawImage(T, 0, 0, K, Ee),
            console.warn("THREE.WebGLRenderer: Texture has been resized from (" + J.width + "x" + J.height + ") to (" + K + "x" + Ee + ")."),
            de
          );
        } else return ("data" in T && console.warn("THREE.WebGLRenderer: Image in DataTexture is too big (" + J.width + "x" + J.height + ")."), T);
      return T;
    }
    function p(T) {
      return T.generateMipmaps;
    }
    function u(T) {
      n.generateMipmap(T);
    }
    function S(T) {
      return T.isWebGLCubeRenderTarget
        ? n.TEXTURE_CUBE_MAP
        : T.isWebGL3DRenderTarget
          ? n.TEXTURE_3D
          : T.isWebGLArrayRenderTarget || T.isCompressedArrayTexture
            ? n.TEXTURE_2D_ARRAY
            : n.TEXTURE_2D;
    }
    function b(T, _, F, Z, J = !1) {
      if (T !== null) {
        if (n[T] !== void 0) return n[T];
        console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" + T + "'");
      }
      let K = _;
      if (
        (_ === n.RED && (F === n.FLOAT && (K = n.R32F), F === n.HALF_FLOAT && (K = n.R16F), F === n.UNSIGNED_BYTE && (K = n.R8)),
        _ === n.RED_INTEGER &&
          (F === n.UNSIGNED_BYTE && (K = n.R8UI),
          F === n.UNSIGNED_SHORT && (K = n.R16UI),
          F === n.UNSIGNED_INT && (K = n.R32UI),
          F === n.BYTE && (K = n.R8I),
          F === n.SHORT && (K = n.R16I),
          F === n.INT && (K = n.R32I)),
        _ === n.RG && (F === n.FLOAT && (K = n.RG32F), F === n.HALF_FLOAT && (K = n.RG16F), F === n.UNSIGNED_BYTE && (K = n.RG8)),
        _ === n.RG_INTEGER &&
          (F === n.UNSIGNED_BYTE && (K = n.RG8UI),
          F === n.UNSIGNED_SHORT && (K = n.RG16UI),
          F === n.UNSIGNED_INT && (K = n.RG32UI),
          F === n.BYTE && (K = n.RG8I),
          F === n.SHORT && (K = n.RG16I),
          F === n.INT && (K = n.RG32I)),
        _ === n.RGB_INTEGER &&
          (F === n.UNSIGNED_BYTE && (K = n.RGB8UI),
          F === n.UNSIGNED_SHORT && (K = n.RGB16UI),
          F === n.UNSIGNED_INT && (K = n.RGB32UI),
          F === n.BYTE && (K = n.RGB8I),
          F === n.SHORT && (K = n.RGB16I),
          F === n.INT && (K = n.RGB32I)),
        _ === n.RGBA_INTEGER &&
          (F === n.UNSIGNED_BYTE && (K = n.RGBA8UI),
          F === n.UNSIGNED_SHORT && (K = n.RGBA16UI),
          F === n.UNSIGNED_INT && (K = n.RGBA32UI),
          F === n.BYTE && (K = n.RGBA8I),
          F === n.SHORT && (K = n.RGBA16I),
          F === n.INT && (K = n.RGBA32I)),
        _ === n.RGB && F === n.UNSIGNED_INT_5_9_9_9_REV && (K = n.RGB9_E5),
        _ === n.RGBA)
      ) {
        let Ee = J ? Aa : Je.getTransfer(Z);
        (F === n.FLOAT && (K = n.RGBA32F),
          F === n.HALF_FLOAT && (K = n.RGBA16F),
          F === n.UNSIGNED_BYTE && (K = Ee === lt ? n.SRGB8_ALPHA8 : n.RGBA8),
          F === n.UNSIGNED_SHORT_4_4_4_4 && (K = n.RGBA4),
          F === n.UNSIGNED_SHORT_5_5_5_1 && (K = n.RGB5_A1));
      }
      return ((K === n.R16F || K === n.R32F || K === n.RG16F || K === n.RG32F || K === n.RGBA16F || K === n.RGBA32F) && e.get("EXT_color_buffer_float"), K);
    }
    function y(T, _) {
      let F;
      return (
        T
          ? _ === null || _ === qi || _ === Rr
            ? (F = n.DEPTH24_STENCIL8)
            : _ === ti
              ? (F = n.DEPTH32F_STENCIL8)
              : _ === ps &&
                ((F = n.DEPTH24_STENCIL8), console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment."))
          : _ === null || _ === qi || _ === Rr
            ? (F = n.DEPTH_COMPONENT24)
            : _ === ti
              ? (F = n.DEPTH_COMPONENT32F)
              : _ === ps && (F = n.DEPTH_COMPONENT16),
        F
      );
    }
    function P(T, _) {
      return p(T) === !0 || (T.isFramebufferTexture && T.minFilter !== Rn && T.minFilter !== On)
        ? Math.log2(Math.max(_.width, _.height)) + 1
        : T.mipmaps !== void 0 && T.mipmaps.length > 0
          ? T.mipmaps.length
          : T.isCompressedTexture && Array.isArray(T.image)
            ? _.mipmaps.length
            : 1;
    }
    function E(T) {
      let _ = T.target;
      (_.removeEventListener("dispose", E), I(_), _.isVideoTexture && h.delete(_));
    }
    function A(T) {
      let _ = T.target;
      (_.removeEventListener("dispose", A), M(_));
    }
    function I(T) {
      let _ = i.get(T);
      if (_.__webglInit === void 0) return;
      let F = T.source,
        Z = d.get(F);
      if (Z) {
        let J = Z[_.__cacheKey];
        (J.usedTimes--, J.usedTimes === 0 && x(T), Object.keys(Z).length === 0 && d.delete(F));
      }
      i.remove(T);
    }
    function x(T) {
      let _ = i.get(T);
      n.deleteTexture(_.__webglTexture);
      let F = T.source,
        Z = d.get(F);
      (delete Z[_.__cacheKey], a.memory.textures--);
    }
    function M(T) {
      let _ = i.get(T);
      if ((T.depthTexture && (T.depthTexture.dispose(), i.remove(T.depthTexture)), T.isWebGLCubeRenderTarget))
        for (let Z = 0; Z < 6; Z++) {
          if (Array.isArray(_.__webglFramebuffer[Z])) for (let J = 0; J < _.__webglFramebuffer[Z].length; J++) n.deleteFramebuffer(_.__webglFramebuffer[Z][J]);
          else n.deleteFramebuffer(_.__webglFramebuffer[Z]);
          _.__webglDepthbuffer && n.deleteRenderbuffer(_.__webglDepthbuffer[Z]);
        }
      else {
        if (Array.isArray(_.__webglFramebuffer)) for (let Z = 0; Z < _.__webglFramebuffer.length; Z++) n.deleteFramebuffer(_.__webglFramebuffer[Z]);
        else n.deleteFramebuffer(_.__webglFramebuffer);
        if (
          (_.__webglDepthbuffer && n.deleteRenderbuffer(_.__webglDepthbuffer),
          _.__webglMultisampledFramebuffer && n.deleteFramebuffer(_.__webglMultisampledFramebuffer),
          _.__webglColorRenderbuffer)
        )
          for (let Z = 0; Z < _.__webglColorRenderbuffer.length; Z++) _.__webglColorRenderbuffer[Z] && n.deleteRenderbuffer(_.__webglColorRenderbuffer[Z]);
        _.__webglDepthRenderbuffer && n.deleteRenderbuffer(_.__webglDepthRenderbuffer);
      }
      let F = T.textures;
      for (let Z = 0, J = F.length; Z < J; Z++) {
        let K = i.get(F[Z]);
        (K.__webglTexture && (n.deleteTexture(K.__webglTexture), a.memory.textures--), i.remove(F[Z]));
      }
      i.remove(T);
    }
    let R = 0;
    function H() {
      R = 0;
    }
    function L() {
      let T = R;
      return (
        T >= r.maxTextures && console.warn("THREE.WebGLTextures: Trying to use " + T + " texture units while this GPU supports only " + r.maxTextures),
        (R += 1),
        T
      );
    }
    function W(T) {
      let _ = [];
      return (
        _.push(T.wrapS),
        _.push(T.wrapT),
        _.push(T.wrapR || 0),
        _.push(T.magFilter),
        _.push(T.minFilter),
        _.push(T.anisotropy),
        _.push(T.internalFormat),
        _.push(T.format),
        _.push(T.type),
        _.push(T.generateMipmaps),
        _.push(T.premultiplyAlpha),
        _.push(T.flipY),
        _.push(T.unpackAlignment),
        _.push(T.colorSpace),
        _.join()
      );
    }
    function $(T, _) {
      let F = i.get(T);
      if ((T.isVideoTexture && Q(T), T.isRenderTargetTexture === !1 && T.version > 0 && F.__version !== T.version)) {
        let Z = T.image;
        if (Z === null) console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");
        else if (Z.complete === !1) console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");
        else {
          V(F, T, _);
          return;
        }
      }
      t.bindTexture(n.TEXTURE_2D, F.__webglTexture, n.TEXTURE0 + _);
    }
    function O(T, _) {
      let F = i.get(T);
      if (T.version > 0 && F.__version !== T.version) {
        V(F, T, _);
        return;
      }
      t.bindTexture(n.TEXTURE_2D_ARRAY, F.__webglTexture, n.TEXTURE0 + _);
    }
    function te(T, _) {
      let F = i.get(T);
      if (T.version > 0 && F.__version !== T.version) {
        V(F, T, _);
        return;
      }
      t.bindTexture(n.TEXTURE_3D, F.__webglTexture, n.TEXTURE0 + _);
    }
    function k(T, _) {
      let F = i.get(T);
      if (T.version > 0 && F.__version !== T.version) {
        j(F, T, _);
        return;
      }
      t.bindTexture(n.TEXTURE_CUBE_MAP, F.__webglTexture, n.TEXTURE0 + _);
    }
    let ne = { [Bo]: n.REPEAT, [Wi]: n.CLAMP_TO_EDGE, [ko]: n.MIRRORED_REPEAT },
      ee = {
        [Rn]: n.NEAREST,
        [Qf]: n.NEAREST_MIPMAP_NEAREST,
        [Us]: n.NEAREST_MIPMAP_LINEAR,
        [On]: n.LINEAR,
        [Za]: n.LINEAR_MIPMAP_NEAREST,
        [Xi]: n.LINEAR_MIPMAP_LINEAR,
      },
      C = { [rd]: n.NEVER, [hd]: n.ALWAYS, [sd]: n.LESS, [nu]: n.LEQUAL, [ad]: n.EQUAL, [cd]: n.GEQUAL, [od]: n.GREATER, [ld]: n.NOTEQUAL };
    function he(T, _) {
      if (
        (_.type === ti &&
          e.has("OES_texture_float_linear") === !1 &&
          (_.magFilter === On ||
            _.magFilter === Za ||
            _.magFilter === Us ||
            _.magFilter === Xi ||
            _.minFilter === On ||
            _.minFilter === Za ||
            _.minFilter === Us ||
            _.minFilter === Xi) &&
          console.warn(
            "THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.",
          ),
        n.texParameteri(T, n.TEXTURE_WRAP_S, ne[_.wrapS]),
        n.texParameteri(T, n.TEXTURE_WRAP_T, ne[_.wrapT]),
        (T === n.TEXTURE_3D || T === n.TEXTURE_2D_ARRAY) && n.texParameteri(T, n.TEXTURE_WRAP_R, ne[_.wrapR]),
        n.texParameteri(T, n.TEXTURE_MAG_FILTER, ee[_.magFilter]),
        n.texParameteri(T, n.TEXTURE_MIN_FILTER, ee[_.minFilter]),
        _.compareFunction &&
          (n.texParameteri(T, n.TEXTURE_COMPARE_MODE, n.COMPARE_REF_TO_TEXTURE), n.texParameteri(T, n.TEXTURE_COMPARE_FUNC, C[_.compareFunction])),
        e.has("EXT_texture_filter_anisotropic") === !0)
      ) {
        if (_.magFilter === Rn || (_.minFilter !== Us && _.minFilter !== Xi) || (_.type === ti && e.has("OES_texture_float_linear") === !1)) return;
        if (_.anisotropy > 1 || i.get(_).__currentAnisotropy) {
          let F = e.get("EXT_texture_filter_anisotropic");
          (n.texParameterf(T, F.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(_.anisotropy, r.getMaxAnisotropy())), (i.get(_).__currentAnisotropy = _.anisotropy));
        }
      }
    }
    function we(T, _) {
      let F = !1;
      T.__webglInit === void 0 && ((T.__webglInit = !0), _.addEventListener("dispose", E));
      let Z = _.source,
        J = d.get(Z);
      J === void 0 && ((J = {}), d.set(Z, J));
      let K = W(_);
      if (K !== T.__cacheKey) {
        (J[K] === void 0 && ((J[K] = { texture: n.createTexture(), usedTimes: 0 }), a.memory.textures++, (F = !0)), J[K].usedTimes++);
        let Ee = J[T.__cacheKey];
        (Ee !== void 0 && (J[T.__cacheKey].usedTimes--, Ee.usedTimes === 0 && x(_)), (T.__cacheKey = K), (T.__webglTexture = J[K].texture));
      }
      return F;
    }
    function V(T, _, F) {
      let Z = n.TEXTURE_2D;
      ((_.isDataArrayTexture || _.isCompressedArrayTexture) && (Z = n.TEXTURE_2D_ARRAY), _.isData3DTexture && (Z = n.TEXTURE_3D));
      let J = we(T, _),
        K = _.source;
      t.bindTexture(Z, T.__webglTexture, n.TEXTURE0 + F);
      let Ee = i.get(K);
      if (K.version !== Ee.__version || J === !0) {
        t.activeTexture(n.TEXTURE0 + F);
        let de = Je.getPrimaries(Je.workingColorSpace),
          ve = _.colorSpace === _i ? null : Je.getPrimaries(_.colorSpace),
          Oe = _.colorSpace === _i || de === ve ? n.NONE : n.BROWSER_DEFAULT_WEBGL;
        (n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, _.flipY),
          n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, _.premultiplyAlpha),
          n.pixelStorei(n.UNPACK_ALIGNMENT, _.unpackAlignment),
          n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, Oe));
        let oe = v(_.image, !1, r.maxTextureSize);
        oe = se(_, oe);
        let ye = s.convert(_.format, _.colorSpace),
          Ue = s.convert(_.type),
          me = b(_.internalFormat, ye, Ue, _.colorSpace, _.isVideoTexture);
        he(Z, _);
        let le,
          Ne = _.mipmaps,
          Ce = _.isVideoTexture !== !0,
          ke = Ee.__version === void 0 || J === !0,
          U = K.dataReady,
          fe = P(_, oe);
        if (_.isDepthTexture)
          ((me = y(_.format === Ir, _.type)),
            ke && (Ce ? t.texStorage2D(n.TEXTURE_2D, 1, me, oe.width, oe.height) : t.texImage2D(n.TEXTURE_2D, 0, me, oe.width, oe.height, 0, ye, Ue, null)));
        else if (_.isDataTexture)
          if (Ne.length > 0) {
            Ce && ke && t.texStorage2D(n.TEXTURE_2D, fe, me, Ne[0].width, Ne[0].height);
            for (let Y = 0, ie = Ne.length; Y < ie; Y++)
              ((le = Ne[Y]),
                Ce
                  ? U && t.texSubImage2D(n.TEXTURE_2D, Y, 0, 0, le.width, le.height, ye, Ue, le.data)
                  : t.texImage2D(n.TEXTURE_2D, Y, me, le.width, le.height, 0, ye, Ue, le.data));
            _.generateMipmaps = !1;
          } else
            Ce
              ? (ke && t.texStorage2D(n.TEXTURE_2D, fe, me, oe.width, oe.height),
                U && t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, oe.width, oe.height, ye, Ue, oe.data))
              : t.texImage2D(n.TEXTURE_2D, 0, me, oe.width, oe.height, 0, ye, Ue, oe.data);
        else if (_.isCompressedTexture)
          if (_.isCompressedArrayTexture) {
            Ce && ke && t.texStorage3D(n.TEXTURE_2D_ARRAY, fe, me, Ne[0].width, Ne[0].height, oe.depth);
            for (let Y = 0, ie = Ne.length; Y < ie; Y++)
              if (((le = Ne[Y]), _.format !== Cn))
                if (ye !== null)
                  if (Ce) {
                    if (U)
                      if (_.layerUpdates.size > 0) {
                        let xe = Vh(le.width, le.height, _.format, _.type);
                        for (let _e of _.layerUpdates) {
                          let Ve = le.data.subarray((_e * xe) / le.data.BYTES_PER_ELEMENT, ((_e + 1) * xe) / le.data.BYTES_PER_ELEMENT);
                          t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY, Y, 0, 0, _e, le.width, le.height, 1, ye, Ve);
                        }
                        _.clearLayerUpdates();
                      } else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY, Y, 0, 0, 0, le.width, le.height, oe.depth, ye, le.data);
                  } else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY, Y, me, le.width, le.height, oe.depth, 0, le.data, 0, 0);
                else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");
              else
                Ce
                  ? U && t.texSubImage3D(n.TEXTURE_2D_ARRAY, Y, 0, 0, 0, le.width, le.height, oe.depth, ye, Ue, le.data)
                  : t.texImage3D(n.TEXTURE_2D_ARRAY, Y, me, le.width, le.height, oe.depth, 0, ye, Ue, le.data);
          } else {
            Ce && ke && t.texStorage2D(n.TEXTURE_2D, fe, me, Ne[0].width, Ne[0].height);
            for (let Y = 0, ie = Ne.length; Y < ie; Y++)
              ((le = Ne[Y]),
                _.format !== Cn
                  ? ye !== null
                    ? Ce
                      ? U && t.compressedTexSubImage2D(n.TEXTURE_2D, Y, 0, 0, le.width, le.height, ye, le.data)
                      : t.compressedTexImage2D(n.TEXTURE_2D, Y, me, le.width, le.height, 0, le.data)
                    : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()")
                  : Ce
                    ? U && t.texSubImage2D(n.TEXTURE_2D, Y, 0, 0, le.width, le.height, ye, Ue, le.data)
                    : t.texImage2D(n.TEXTURE_2D, Y, me, le.width, le.height, 0, ye, Ue, le.data));
          }
        else if (_.isDataArrayTexture)
          if (Ce) {
            if ((ke && t.texStorage3D(n.TEXTURE_2D_ARRAY, fe, me, oe.width, oe.height, oe.depth), U))
              if (_.layerUpdates.size > 0) {
                let Y = Vh(oe.width, oe.height, _.format, _.type);
                for (let ie of _.layerUpdates) {
                  let xe = oe.data.subarray((ie * Y) / oe.data.BYTES_PER_ELEMENT, ((ie + 1) * Y) / oe.data.BYTES_PER_ELEMENT);
                  t.texSubImage3D(n.TEXTURE_2D_ARRAY, 0, 0, 0, ie, oe.width, oe.height, 1, ye, Ue, xe);
                }
                _.clearLayerUpdates();
              } else t.texSubImage3D(n.TEXTURE_2D_ARRAY, 0, 0, 0, 0, oe.width, oe.height, oe.depth, ye, Ue, oe.data);
          } else t.texImage3D(n.TEXTURE_2D_ARRAY, 0, me, oe.width, oe.height, oe.depth, 0, ye, Ue, oe.data);
        else if (_.isData3DTexture)
          Ce
            ? (ke && t.texStorage3D(n.TEXTURE_3D, fe, me, oe.width, oe.height, oe.depth),
              U && t.texSubImage3D(n.TEXTURE_3D, 0, 0, 0, 0, oe.width, oe.height, oe.depth, ye, Ue, oe.data))
            : t.texImage3D(n.TEXTURE_3D, 0, me, oe.width, oe.height, oe.depth, 0, ye, Ue, oe.data);
        else if (_.isFramebufferTexture) {
          if (ke)
            if (Ce) t.texStorage2D(n.TEXTURE_2D, fe, me, oe.width, oe.height);
            else {
              let Y = oe.width,
                ie = oe.height;
              for (let xe = 0; xe < fe; xe++) (t.texImage2D(n.TEXTURE_2D, xe, me, Y, ie, 0, ye, Ue, null), (Y >>= 1), (ie >>= 1));
            }
        } else if (Ne.length > 0) {
          if (Ce && ke) {
            let Y = ae(Ne[0]);
            t.texStorage2D(n.TEXTURE_2D, fe, me, Y.width, Y.height);
          }
          for (let Y = 0, ie = Ne.length; Y < ie; Y++)
            ((le = Ne[Y]), Ce ? U && t.texSubImage2D(n.TEXTURE_2D, Y, 0, 0, ye, Ue, le) : t.texImage2D(n.TEXTURE_2D, Y, me, ye, Ue, le));
          _.generateMipmaps = !1;
        } else if (Ce) {
          if (ke) {
            let Y = ae(oe);
            t.texStorage2D(n.TEXTURE_2D, fe, me, Y.width, Y.height);
          }
          U && t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, ye, Ue, oe);
        } else t.texImage2D(n.TEXTURE_2D, 0, me, ye, Ue, oe);
        (p(_) && u(Z), (Ee.__version = K.version), _.onUpdate && _.onUpdate(_));
      }
      T.__version = _.version;
    }
    function j(T, _, F) {
      if (_.image.length !== 6) return;
      let Z = we(T, _),
        J = _.source;
      t.bindTexture(n.TEXTURE_CUBE_MAP, T.__webglTexture, n.TEXTURE0 + F);
      let K = i.get(J);
      if (J.version !== K.__version || Z === !0) {
        t.activeTexture(n.TEXTURE0 + F);
        let Ee = Je.getPrimaries(Je.workingColorSpace),
          de = _.colorSpace === _i ? null : Je.getPrimaries(_.colorSpace),
          ve = _.colorSpace === _i || Ee === de ? n.NONE : n.BROWSER_DEFAULT_WEBGL;
        (n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, _.flipY),
          n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, _.premultiplyAlpha),
          n.pixelStorei(n.UNPACK_ALIGNMENT, _.unpackAlignment),
          n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, ve));
        let Oe = _.isCompressedTexture || _.image[0].isCompressedTexture,
          oe = _.image[0] && _.image[0].isDataTexture,
          ye = [];
        for (let ie = 0; ie < 6; ie++)
          (!Oe && !oe ? (ye[ie] = v(_.image[ie], !0, r.maxCubemapSize)) : (ye[ie] = oe ? _.image[ie].image : _.image[ie]), (ye[ie] = se(_, ye[ie])));
        let Ue = ye[0],
          me = s.convert(_.format, _.colorSpace),
          le = s.convert(_.type),
          Ne = b(_.internalFormat, me, le, _.colorSpace),
          Ce = _.isVideoTexture !== !0,
          ke = K.__version === void 0 || Z === !0,
          U = J.dataReady,
          fe = P(_, Ue);
        he(n.TEXTURE_CUBE_MAP, _);
        let Y;
        if (Oe) {
          Ce && ke && t.texStorage2D(n.TEXTURE_CUBE_MAP, fe, Ne, Ue.width, Ue.height);
          for (let ie = 0; ie < 6; ie++) {
            Y = ye[ie].mipmaps;
            for (let xe = 0; xe < Y.length; xe++) {
              let _e = Y[xe];
              _.format !== Cn
                ? me !== null
                  ? Ce
                    ? U && t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe, 0, 0, _e.width, _e.height, me, _e.data)
                    : t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe, Ne, _e.width, _e.height, 0, _e.data)
                  : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()")
                : Ce
                  ? U && t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe, 0, 0, _e.width, _e.height, me, le, _e.data)
                  : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe, Ne, _e.width, _e.height, 0, me, le, _e.data);
            }
          }
        } else {
          if (((Y = _.mipmaps), Ce && ke)) {
            Y.length > 0 && fe++;
            let ie = ae(ye[0]);
            t.texStorage2D(n.TEXTURE_CUBE_MAP, fe, Ne, ie.width, ie.height);
          }
          for (let ie = 0; ie < 6; ie++)
            if (oe) {
              Ce
                ? U && t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, 0, 0, ye[ie].width, ye[ie].height, me, le, ye[ie].data)
                : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, Ne, ye[ie].width, ye[ie].height, 0, me, le, ye[ie].data);
              for (let xe = 0; xe < Y.length; xe++) {
                let Ve = Y[xe].image[ie].image;
                Ce
                  ? U && t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe + 1, 0, 0, Ve.width, Ve.height, me, le, Ve.data)
                  : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe + 1, Ne, Ve.width, Ve.height, 0, me, le, Ve.data);
              }
            } else {
              Ce
                ? U && t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, 0, 0, me, le, ye[ie])
                : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, Ne, me, le, ye[ie]);
              for (let xe = 0; xe < Y.length; xe++) {
                let _e = Y[xe];
                Ce
                  ? U && t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe + 1, 0, 0, me, le, _e.image[ie])
                  : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, xe + 1, Ne, me, le, _e.image[ie]);
              }
            }
        }
        (p(_) && u(n.TEXTURE_CUBE_MAP), (K.__version = J.version), _.onUpdate && _.onUpdate(_));
      }
      T.__version = _.version;
    }
    function pe(T, _, F, Z, J, K) {
      let Ee = s.convert(F.format, F.colorSpace),
        de = s.convert(F.type),
        ve = b(F.internalFormat, Ee, de, F.colorSpace),
        Oe = i.get(_),
        oe = i.get(F);
      if (((oe.__renderTarget = _), !Oe.__hasExternalTextures)) {
        let ye = Math.max(1, _.width >> K),
          Ue = Math.max(1, _.height >> K);
        J === n.TEXTURE_3D || J === n.TEXTURE_2D_ARRAY
          ? t.texImage3D(J, K, ve, ye, Ue, _.depth, 0, Ee, de, null)
          : t.texImage2D(J, K, ve, ye, Ue, 0, Ee, de, null);
      }
      (t.bindFramebuffer(n.FRAMEBUFFER, T),
        Be(_)
          ? o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, Z, J, oe.__webglTexture, 0, Xe(_))
          : (J === n.TEXTURE_2D || (J >= n.TEXTURE_CUBE_MAP_POSITIVE_X && J <= n.TEXTURE_CUBE_MAP_NEGATIVE_Z)) &&
            n.framebufferTexture2D(n.FRAMEBUFFER, Z, J, oe.__webglTexture, K),
        t.bindFramebuffer(n.FRAMEBUFFER, null));
    }
    function ce(T, _, F) {
      if ((n.bindRenderbuffer(n.RENDERBUFFER, T), _.depthBuffer)) {
        let Z = _.depthTexture,
          J = Z && Z.isDepthTexture ? Z.type : null,
          K = y(_.stencilBuffer, J),
          Ee = _.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT,
          de = Xe(_);
        (Be(_)
          ? o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, de, K, _.width, _.height)
          : F
            ? n.renderbufferStorageMultisample(n.RENDERBUFFER, de, K, _.width, _.height)
            : n.renderbufferStorage(n.RENDERBUFFER, K, _.width, _.height),
          n.framebufferRenderbuffer(n.FRAMEBUFFER, Ee, n.RENDERBUFFER, T));
      } else {
        let Z = _.textures;
        for (let J = 0; J < Z.length; J++) {
          let K = Z[J],
            Ee = s.convert(K.format, K.colorSpace),
            de = s.convert(K.type),
            ve = b(K.internalFormat, Ee, de, K.colorSpace),
            Oe = Xe(_);
          F && Be(_) === !1
            ? n.renderbufferStorageMultisample(n.RENDERBUFFER, Oe, ve, _.width, _.height)
            : Be(_)
              ? o.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, Oe, ve, _.width, _.height)
              : n.renderbufferStorage(n.RENDERBUFFER, ve, _.width, _.height);
        }
      }
      n.bindRenderbuffer(n.RENDERBUFFER, null);
    }
    function Te(T, _) {
      if (_ && _.isWebGLCubeRenderTarget) throw new Error("Depth Texture with cube render targets is not supported");
      if ((t.bindFramebuffer(n.FRAMEBUFFER, T), !(_.depthTexture && _.depthTexture.isDepthTexture)))
        throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");
      let Z = i.get(_.depthTexture);
      ((Z.__renderTarget = _),
        (!Z.__webglTexture || _.depthTexture.image.width !== _.width || _.depthTexture.image.height !== _.height) &&
          ((_.depthTexture.image.width = _.width), (_.depthTexture.image.height = _.height), (_.depthTexture.needsUpdate = !0)),
        $(_.depthTexture, 0));
      let J = Z.__webglTexture,
        K = Xe(_);
      if (_.depthTexture.format === br)
        Be(_)
          ? o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, J, 0, K)
          : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, J, 0);
      else if (_.depthTexture.format === Ir)
        Be(_)
          ? o.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, J, 0, K)
          : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, J, 0);
      else throw new Error("Unknown depthTexture format");
    }
    function Ae(T) {
      let _ = i.get(T),
        F = T.isWebGLCubeRenderTarget === !0;
      if (_.__boundDepthTexture !== T.depthTexture) {
        let Z = T.depthTexture;
        if ((_.__depthDisposeCallback && _.__depthDisposeCallback(), Z)) {
          let J = () => {
            (delete _.__boundDepthTexture, delete _.__depthDisposeCallback, Z.removeEventListener("dispose", J));
          };
          (Z.addEventListener("dispose", J), (_.__depthDisposeCallback = J));
        }
        _.__boundDepthTexture = Z;
      }
      if (T.depthTexture && !_.__autoAllocateDepthBuffer) {
        if (F) throw new Error("target.depthTexture not supported in Cube render targets");
        Te(_.__webglFramebuffer, T);
      } else if (F) {
        _.__webglDepthbuffer = [];
        for (let Z = 0; Z < 6; Z++)
          if ((t.bindFramebuffer(n.FRAMEBUFFER, _.__webglFramebuffer[Z]), _.__webglDepthbuffer[Z] === void 0))
            ((_.__webglDepthbuffer[Z] = n.createRenderbuffer()), ce(_.__webglDepthbuffer[Z], T, !1));
          else {
            let J = T.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT,
              K = _.__webglDepthbuffer[Z];
            (n.bindRenderbuffer(n.RENDERBUFFER, K), n.framebufferRenderbuffer(n.FRAMEBUFFER, J, n.RENDERBUFFER, K));
          }
      } else if ((t.bindFramebuffer(n.FRAMEBUFFER, _.__webglFramebuffer), _.__webglDepthbuffer === void 0))
        ((_.__webglDepthbuffer = n.createRenderbuffer()), ce(_.__webglDepthbuffer, T, !1));
      else {
        let Z = T.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT,
          J = _.__webglDepthbuffer;
        (n.bindRenderbuffer(n.RENDERBUFFER, J), n.framebufferRenderbuffer(n.FRAMEBUFFER, Z, n.RENDERBUFFER, J));
      }
      t.bindFramebuffer(n.FRAMEBUFFER, null);
    }
    function Re(T, _, F) {
      let Z = i.get(T);
      (_ !== void 0 && pe(Z.__webglFramebuffer, T, T.texture, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, 0), F !== void 0 && Ae(T));
    }
    function He(T) {
      let _ = T.texture,
        F = i.get(T),
        Z = i.get(_);
      T.addEventListener("dispose", A);
      let J = T.textures,
        K = T.isWebGLCubeRenderTarget === !0,
        Ee = J.length > 1;
      if ((Ee || (Z.__webglTexture === void 0 && (Z.__webglTexture = n.createTexture()), (Z.__version = _.version), a.memory.textures++), K)) {
        F.__webglFramebuffer = [];
        for (let de = 0; de < 6; de++)
          if (_.mipmaps && _.mipmaps.length > 0) {
            F.__webglFramebuffer[de] = [];
            for (let ve = 0; ve < _.mipmaps.length; ve++) F.__webglFramebuffer[de][ve] = n.createFramebuffer();
          } else F.__webglFramebuffer[de] = n.createFramebuffer();
      } else {
        if (_.mipmaps && _.mipmaps.length > 0) {
          F.__webglFramebuffer = [];
          for (let de = 0; de < _.mipmaps.length; de++) F.__webglFramebuffer[de] = n.createFramebuffer();
        } else F.__webglFramebuffer = n.createFramebuffer();
        if (Ee)
          for (let de = 0, ve = J.length; de < ve; de++) {
            let Oe = i.get(J[de]);
            Oe.__webglTexture === void 0 && ((Oe.__webglTexture = n.createTexture()), a.memory.textures++);
          }
        if (T.samples > 0 && Be(T) === !1) {
          ((F.__webglMultisampledFramebuffer = n.createFramebuffer()),
            (F.__webglColorRenderbuffer = []),
            t.bindFramebuffer(n.FRAMEBUFFER, F.__webglMultisampledFramebuffer));
          for (let de = 0; de < J.length; de++) {
            let ve = J[de];
            ((F.__webglColorRenderbuffer[de] = n.createRenderbuffer()), n.bindRenderbuffer(n.RENDERBUFFER, F.__webglColorRenderbuffer[de]));
            let Oe = s.convert(ve.format, ve.colorSpace),
              oe = s.convert(ve.type),
              ye = b(ve.internalFormat, Oe, oe, ve.colorSpace, T.isXRRenderTarget === !0),
              Ue = Xe(T);
            (n.renderbufferStorageMultisample(n.RENDERBUFFER, Ue, ye, T.width, T.height),
              n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + de, n.RENDERBUFFER, F.__webglColorRenderbuffer[de]));
          }
          (n.bindRenderbuffer(n.RENDERBUFFER, null),
            T.depthBuffer && ((F.__webglDepthRenderbuffer = n.createRenderbuffer()), ce(F.__webglDepthRenderbuffer, T, !0)),
            t.bindFramebuffer(n.FRAMEBUFFER, null));
        }
      }
      if (K) {
        (t.bindTexture(n.TEXTURE_CUBE_MAP, Z.__webglTexture), he(n.TEXTURE_CUBE_MAP, _));
        for (let de = 0; de < 6; de++)
          if (_.mipmaps && _.mipmaps.length > 0)
            for (let ve = 0; ve < _.mipmaps.length; ve++) pe(F.__webglFramebuffer[de][ve], T, _, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + de, ve);
          else pe(F.__webglFramebuffer[de], T, _, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + de, 0);
        (p(_) && u(n.TEXTURE_CUBE_MAP), t.unbindTexture());
      } else if (Ee) {
        for (let de = 0, ve = J.length; de < ve; de++) {
          let Oe = J[de],
            oe = i.get(Oe);
          (t.bindTexture(n.TEXTURE_2D, oe.__webglTexture),
            he(n.TEXTURE_2D, Oe),
            pe(F.__webglFramebuffer, T, Oe, n.COLOR_ATTACHMENT0 + de, n.TEXTURE_2D, 0),
            p(Oe) && u(n.TEXTURE_2D));
        }
        t.unbindTexture();
      } else {
        let de = n.TEXTURE_2D;
        if (
          ((T.isWebGL3DRenderTarget || T.isWebGLArrayRenderTarget) && (de = T.isWebGL3DRenderTarget ? n.TEXTURE_3D : n.TEXTURE_2D_ARRAY),
          t.bindTexture(de, Z.__webglTexture),
          he(de, _),
          _.mipmaps && _.mipmaps.length > 0)
        )
          for (let ve = 0; ve < _.mipmaps.length; ve++) pe(F.__webglFramebuffer[ve], T, _, n.COLOR_ATTACHMENT0, de, ve);
        else pe(F.__webglFramebuffer, T, _, n.COLOR_ATTACHMENT0, de, 0);
        (p(_) && u(de), t.unbindTexture());
      }
      T.depthBuffer && Ae(T);
    }
    function Fe(T) {
      let _ = T.textures;
      for (let F = 0, Z = _.length; F < Z; F++) {
        let J = _[F];
        if (p(J)) {
          let K = S(T),
            Ee = i.get(J).__webglTexture;
          (t.bindTexture(K, Ee), u(K), t.unbindTexture());
        }
      }
    }
    let We = [],
      D = [];
    function pt(T) {
      if (T.samples > 0) {
        if (Be(T) === !1) {
          let _ = T.textures,
            F = T.width,
            Z = T.height,
            J = n.COLOR_BUFFER_BIT,
            K = T.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT,
            Ee = i.get(T),
            de = _.length > 1;
          if (de)
            for (let ve = 0; ve < _.length; ve++)
              (t.bindFramebuffer(n.FRAMEBUFFER, Ee.__webglMultisampledFramebuffer),
                n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + ve, n.RENDERBUFFER, null),
                t.bindFramebuffer(n.FRAMEBUFFER, Ee.__webglFramebuffer),
                n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + ve, n.TEXTURE_2D, null, 0));
          (t.bindFramebuffer(n.READ_FRAMEBUFFER, Ee.__webglMultisampledFramebuffer), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Ee.__webglFramebuffer));
          for (let ve = 0; ve < _.length; ve++) {
            if (
              (T.resolveDepthBuffer && (T.depthBuffer && (J |= n.DEPTH_BUFFER_BIT), T.stencilBuffer && T.resolveStencilBuffer && (J |= n.STENCIL_BUFFER_BIT)),
              de)
            ) {
              n.framebufferRenderbuffer(n.READ_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.RENDERBUFFER, Ee.__webglColorRenderbuffer[ve]);
              let Oe = i.get(_[ve]).__webglTexture;
              n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, Oe, 0);
            }
            (n.blitFramebuffer(0, 0, F, Z, 0, 0, F, Z, J, n.NEAREST),
              l === !0 &&
                ((We.length = 0),
                (D.length = 0),
                We.push(n.COLOR_ATTACHMENT0 + ve),
                T.depthBuffer && T.resolveDepthBuffer === !1 && (We.push(K), D.push(K), n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER, D)),
                n.invalidateFramebuffer(n.READ_FRAMEBUFFER, We)));
          }
          if ((t.bindFramebuffer(n.READ_FRAMEBUFFER, null), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), de))
            for (let ve = 0; ve < _.length; ve++) {
              (t.bindFramebuffer(n.FRAMEBUFFER, Ee.__webglMultisampledFramebuffer),
                n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + ve, n.RENDERBUFFER, Ee.__webglColorRenderbuffer[ve]));
              let Oe = i.get(_[ve]).__webglTexture;
              (t.bindFramebuffer(n.FRAMEBUFFER, Ee.__webglFramebuffer),
                n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + ve, n.TEXTURE_2D, Oe, 0));
            }
          t.bindFramebuffer(n.DRAW_FRAMEBUFFER, Ee.__webglMultisampledFramebuffer);
        } else if (T.depthBuffer && T.resolveDepthBuffer === !1 && l) {
          let _ = T.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT;
          n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER, [_]);
        }
      }
    }
    function Xe(T) {
      return Math.min(r.maxSamples, T.samples);
    }
    function Be(T) {
      let _ = i.get(T);
      return T.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === !0 && _.__useRenderToTexture !== !1;
    }
    function Q(T) {
      let _ = a.render.frame;
      h.get(T) !== _ && (h.set(T, _), T.update());
    }
    function se(T, _) {
      let F = T.colorSpace,
        Z = T.format,
        J = T.type;
      return (
        T.isCompressedTexture === !0 ||
          T.isVideoTexture === !0 ||
          (F !== Dr &&
            F !== _i &&
            (Je.getTransfer(F) === lt
              ? (Z !== Cn || J !== ri) && console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.")
              : console.error("THREE.WebGLTextures: Unsupported texture color space:", F))),
        _
      );
    }
    function ae(T) {
      return (
        typeof HTMLImageElement < "u" && T instanceof HTMLImageElement
          ? ((c.width = T.naturalWidth || T.width), (c.height = T.naturalHeight || T.height))
          : typeof VideoFrame < "u" && T instanceof VideoFrame
            ? ((c.width = T.displayWidth), (c.height = T.displayHeight))
            : ((c.width = T.width), (c.height = T.height)),
        c
      );
    }
    ((this.allocateTextureUnit = L),
      (this.resetTextureUnits = H),
      (this.setTexture2D = $),
      (this.setTexture2DArray = O),
      (this.setTexture3D = te),
      (this.setTextureCube = k),
      (this.rebindTextures = Re),
      (this.setupRenderTarget = He),
      (this.updateRenderTargetMipmap = Fe),
      (this.updateMultisampleRenderTarget = pt),
      (this.setupDepthRenderbuffer = Ae),
      (this.setupFrameBufferTexture = pe),
      (this.useMultisampledRTT = Be));
  }
  function nv(n, e) {
    function t(i, r = _i) {
      let s,
        a = Je.getTransfer(r);
      if (i === ri) return n.UNSIGNED_BYTE;
      if (i === ql) return n.UNSIGNED_SHORT_4_4_4_4;
      if (i === Yl) return n.UNSIGNED_SHORT_5_5_5_1;
      if (i === Zh) return n.UNSIGNED_INT_5_9_9_9_REV;
      if (i === qh) return n.BYTE;
      if (i === Yh) return n.SHORT;
      if (i === ps) return n.UNSIGNED_SHORT;
      if (i === Xl) return n.INT;
      if (i === qi) return n.UNSIGNED_INT;
      if (i === ti) return n.FLOAT;
      if (i === Ms) return n.HALF_FLOAT;
      if (i === $h) return n.ALPHA;
      if (i === Jh) return n.RGB;
      if (i === Cn) return n.RGBA;
      if (i === Kh) return n.LUMINANCE;
      if (i === jh) return n.LUMINANCE_ALPHA;
      if (i === br) return n.DEPTH_COMPONENT;
      if (i === Ir) return n.DEPTH_STENCIL;
      if (i === Qh) return n.RED;
      if (i === Zl) return n.RED_INTEGER;
      if (i === eu) return n.RG;
      if (i === $l) return n.RG_INTEGER;
      if (i === Jl) return n.RGBA_INTEGER;
      if (i === na || i === ia || i === ra || i === sa)
        if (a === lt)
          if (((s = e.get("WEBGL_compressed_texture_s3tc_srgb")), s !== null)) {
            if (i === na) return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;
            if (i === ia) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
            if (i === ra) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
            if (i === sa) return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
          } else return null;
        else if (((s = e.get("WEBGL_compressed_texture_s3tc")), s !== null)) {
          if (i === na) return s.COMPRESSED_RGB_S3TC_DXT1_EXT;
          if (i === ia) return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;
          if (i === ra) return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;
          if (i === sa) return s.COMPRESSED_RGBA_S3TC_DXT5_EXT;
        } else return null;
      if (i === Vo || i === Ho || i === Go || i === Wo)
        if (((s = e.get("WEBGL_compressed_texture_pvrtc")), s !== null)) {
          if (i === Vo) return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
          if (i === Ho) return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
          if (i === Go) return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
          if (i === Wo) return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
        } else return null;
      if (i === Xo || i === qo || i === Yo)
        if (((s = e.get("WEBGL_compressed_texture_etc")), s !== null)) {
          if (i === Xo || i === qo) return a === lt ? s.COMPRESSED_SRGB8_ETC2 : s.COMPRESSED_RGB8_ETC2;
          if (i === Yo) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : s.COMPRESSED_RGBA8_ETC2_EAC;
        } else return null;
      if (
        i === Zo ||
        i === $o ||
        i === Jo ||
        i === Ko ||
        i === jo ||
        i === Qo ||
        i === el ||
        i === tl ||
        i === nl ||
        i === il ||
        i === rl ||
        i === sl ||
        i === al ||
        i === ol
      )
        if (((s = e.get("WEBGL_compressed_texture_astc")), s !== null)) {
          if (i === Zo) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : s.COMPRESSED_RGBA_ASTC_4x4_KHR;
          if (i === $o) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : s.COMPRESSED_RGBA_ASTC_5x4_KHR;
          if (i === Jo) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : s.COMPRESSED_RGBA_ASTC_5x5_KHR;
          if (i === Ko) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : s.COMPRESSED_RGBA_ASTC_6x5_KHR;
          if (i === jo) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : s.COMPRESSED_RGBA_ASTC_6x6_KHR;
          if (i === Qo) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : s.COMPRESSED_RGBA_ASTC_8x5_KHR;
          if (i === el) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : s.COMPRESSED_RGBA_ASTC_8x6_KHR;
          if (i === tl) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : s.COMPRESSED_RGBA_ASTC_8x8_KHR;
          if (i === nl) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : s.COMPRESSED_RGBA_ASTC_10x5_KHR;
          if (i === il) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : s.COMPRESSED_RGBA_ASTC_10x6_KHR;
          if (i === rl) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : s.COMPRESSED_RGBA_ASTC_10x8_KHR;
          if (i === sl) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : s.COMPRESSED_RGBA_ASTC_10x10_KHR;
          if (i === al) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : s.COMPRESSED_RGBA_ASTC_12x10_KHR;
          if (i === ol) return a === lt ? s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : s.COMPRESSED_RGBA_ASTC_12x12_KHR;
        } else return null;
      if (i === aa || i === ll || i === cl)
        if (((s = e.get("EXT_texture_compression_bptc")), s !== null)) {
          if (i === aa) return a === lt ? s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : s.COMPRESSED_RGBA_BPTC_UNORM_EXT;
          if (i === ll) return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
          if (i === cl) return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
        } else return null;
      if (i === tu || i === hl || i === ul || i === fl)
        if (((s = e.get("EXT_texture_compression_rgtc")), s !== null)) {
          if (i === aa) return s.COMPRESSED_RED_RGTC1_EXT;
          if (i === hl) return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;
          if (i === ul) return s.COMPRESSED_RED_GREEN_RGTC2_EXT;
          if (i === fl) return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
        } else return null;
      return i === Rr ? n.UNSIGNED_INT_24_8 : n[i] !== void 0 ? n[i] : null;
    }
    return { convert: t };
  }
  var Il = class extends Kt {
      constructor(e = []) {
        (super(), (this.isArrayCamera = !0), (this.cameras = e));
      }
    },
    Mr = class extends In {
      constructor() {
        (super(), (this.isGroup = !0), (this.type = "Group"));
      }
    },
    iv = { type: "move" },
    ds = class {
      constructor() {
        ((this._targetRay = null), (this._grip = null), (this._hand = null));
      }
      getHandSpace() {
        return (
          this._hand === null &&
            ((this._hand = new Mr()),
            (this._hand.matrixAutoUpdate = !1),
            (this._hand.visible = !1),
            (this._hand.joints = {}),
            (this._hand.inputState = { pinching: !1 })),
          this._hand
        );
      }
      getTargetRaySpace() {
        return (
          this._targetRay === null &&
            ((this._targetRay = new Mr()),
            (this._targetRay.matrixAutoUpdate = !1),
            (this._targetRay.visible = !1),
            (this._targetRay.hasLinearVelocity = !1),
            (this._targetRay.linearVelocity = new G()),
            (this._targetRay.hasAngularVelocity = !1),
            (this._targetRay.angularVelocity = new G())),
          this._targetRay
        );
      }
      getGripSpace() {
        return (
          this._grip === null &&
            ((this._grip = new Mr()),
            (this._grip.matrixAutoUpdate = !1),
            (this._grip.visible = !1),
            (this._grip.hasLinearVelocity = !1),
            (this._grip.linearVelocity = new G()),
            (this._grip.hasAngularVelocity = !1),
            (this._grip.angularVelocity = new G())),
          this._grip
        );
      }
      dispatchEvent(e) {
        return (
          this._targetRay !== null && this._targetRay.dispatchEvent(e),
          this._grip !== null && this._grip.dispatchEvent(e),
          this._hand !== null && this._hand.dispatchEvent(e),
          this
        );
      }
      connect(e) {
        if (e && e.hand) {
          let t = this._hand;
          if (t) for (let i of e.hand.values()) this._getHandJoint(t, i);
        }
        return (this.dispatchEvent({ type: "connected", data: e }), this);
      }
      disconnect(e) {
        return (
          this.dispatchEvent({ type: "disconnected", data: e }),
          this._targetRay !== null && (this._targetRay.visible = !1),
          this._grip !== null && (this._grip.visible = !1),
          this._hand !== null && (this._hand.visible = !1),
          this
        );
      }
      update(e, t, i) {
        let r = null,
          s = null,
          a = null,
          o = this._targetRay,
          l = this._grip,
          c = this._hand;
        if (e && t.session.visibilityState !== "visible-blurred") {
          if (c && e.hand) {
            a = !0;
            for (let v of e.hand.values()) {
              let p = t.getJointPose(v, i),
                u = this._getHandJoint(c, v);
              (p !== null &&
                (u.matrix.fromArray(p.transform.matrix),
                u.matrix.decompose(u.position, u.rotation, u.scale),
                (u.matrixWorldNeedsUpdate = !0),
                (u.jointRadius = p.radius)),
                (u.visible = p !== null));
            }
            let h = c.joints["index-finger-tip"],
              f = c.joints["thumb-tip"],
              d = h.position.distanceTo(f.position),
              m = 0.02,
              g = 0.005;
            c.inputState.pinching && d > m + g
              ? ((c.inputState.pinching = !1), this.dispatchEvent({ type: "pinchend", handedness: e.handedness, target: this }))
              : !c.inputState.pinching &&
                d <= m - g &&
                ((c.inputState.pinching = !0), this.dispatchEvent({ type: "pinchstart", handedness: e.handedness, target: this }));
          } else
            l !== null &&
              e.gripSpace &&
              ((s = t.getPose(e.gripSpace, i)),
              s !== null &&
                (l.matrix.fromArray(s.transform.matrix),
                l.matrix.decompose(l.position, l.rotation, l.scale),
                (l.matrixWorldNeedsUpdate = !0),
                s.linearVelocity ? ((l.hasLinearVelocity = !0), l.linearVelocity.copy(s.linearVelocity)) : (l.hasLinearVelocity = !1),
                s.angularVelocity ? ((l.hasAngularVelocity = !0), l.angularVelocity.copy(s.angularVelocity)) : (l.hasAngularVelocity = !1)));
          o !== null &&
            ((r = t.getPose(e.targetRaySpace, i)),
            r === null && s !== null && (r = s),
            r !== null &&
              (o.matrix.fromArray(r.transform.matrix),
              o.matrix.decompose(o.position, o.rotation, o.scale),
              (o.matrixWorldNeedsUpdate = !0),
              r.linearVelocity ? ((o.hasLinearVelocity = !0), o.linearVelocity.copy(r.linearVelocity)) : (o.hasLinearVelocity = !1),
              r.angularVelocity ? ((o.hasAngularVelocity = !0), o.angularVelocity.copy(r.angularVelocity)) : (o.hasAngularVelocity = !1),
              this.dispatchEvent(iv)));
        }
        return (o !== null && (o.visible = r !== null), l !== null && (l.visible = s !== null), c !== null && (c.visible = a !== null), this);
      }
      _getHandJoint(e, t) {
        if (e.joints[t.jointName] === void 0) {
          let i = new Mr();
          ((i.matrixAutoUpdate = !1), (i.visible = !1), (e.joints[t.jointName] = i), e.add(i));
        }
        return e.joints[t.jointName];
      }
    },
    rv = `
void main() {

	gl_Position = vec4( position, 1.0 );

}`,
    sv = `
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,
    Pl = class {
      constructor() {
        ((this.texture = null), (this.mesh = null), (this.depthNear = 0), (this.depthFar = 0));
      }
      init(e, t, i) {
        if (this.texture === null) {
          let r = new un(),
            s = e.properties.get(r);
          ((s.__webglTexture = t.texture),
            (t.depthNear != i.depthNear || t.depthFar != i.depthFar) && ((this.depthNear = t.depthNear), (this.depthFar = t.depthFar)),
            (this.texture = r));
        }
      }
      getMesh(e) {
        if (this.texture !== null && this.mesh === null) {
          let t = e.cameras[0].viewport,
            i = new Vt({
              vertexShader: rv,
              fragmentShader: sv,
              uniforms: { depthColor: { value: this.texture }, depthWidth: { value: t.z }, depthHeight: { value: t.w } },
            });
          this.mesh = new Ft(new oi(20, 20), i);
        }
        return this.mesh;
      }
      reset() {
        ((this.texture = null), (this.mesh = null));
      }
      getDepthTexture() {
        return this.texture;
      }
    },
    Ll = class extends bi {
      constructor(e, t) {
        super();
        let i = this,
          r = null,
          s = 1,
          a = null,
          o = "local-floor",
          l = 1,
          c = null,
          h = null,
          f = null,
          d = null,
          m = null,
          g = null,
          v = new Pl(),
          p = t.getContextAttributes(),
          u = null,
          S = null,
          b = [],
          y = [],
          P = new st(),
          E = null,
          A = new Kt();
        A.viewport = new yt();
        let I = new Kt();
        I.viewport = new yt();
        let x = [A, I],
          M = new Il(),
          R = null,
          H = null;
        ((this.cameraAutoUpdate = !0),
          (this.enabled = !1),
          (this.isPresenting = !1),
          (this.getController = function (V) {
            let j = b[V];
            return (j === void 0 && ((j = new ds()), (b[V] = j)), j.getTargetRaySpace());
          }),
          (this.getControllerGrip = function (V) {
            let j = b[V];
            return (j === void 0 && ((j = new ds()), (b[V] = j)), j.getGripSpace());
          }),
          (this.getHand = function (V) {
            let j = b[V];
            return (j === void 0 && ((j = new ds()), (b[V] = j)), j.getHandSpace());
          }));
        function L(V) {
          let j = y.indexOf(V.inputSource);
          if (j === -1) return;
          let pe = b[j];
          pe !== void 0 && (pe.update(V.inputSource, V.frame, c || a), pe.dispatchEvent({ type: V.type, data: V.inputSource }));
        }
        function W() {
          (r.removeEventListener("select", L),
            r.removeEventListener("selectstart", L),
            r.removeEventListener("selectend", L),
            r.removeEventListener("squeeze", L),
            r.removeEventListener("squeezestart", L),
            r.removeEventListener("squeezeend", L),
            r.removeEventListener("end", W),
            r.removeEventListener("inputsourceschange", $));
          for (let V = 0; V < b.length; V++) {
            let j = y[V];
            j !== null && ((y[V] = null), b[V].disconnect(j));
          }
          ((R = null),
            (H = null),
            v.reset(),
            e.setRenderTarget(u),
            (m = null),
            (d = null),
            (f = null),
            (r = null),
            (S = null),
            we.stop(),
            (i.isPresenting = !1),
            e.setPixelRatio(E),
            e.setSize(P.width, P.height, !1),
            i.dispatchEvent({ type: "sessionend" }));
        }
        ((this.setFramebufferScaleFactor = function (V) {
          ((s = V), i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting."));
        }),
          (this.setReferenceSpaceType = function (V) {
            ((o = V), i.isPresenting === !0 && console.warn("THREE.WebXRManager: Cannot change reference space type while presenting."));
          }),
          (this.getReferenceSpace = function () {
            return c || a;
          }),
          (this.setReferenceSpace = function (V) {
            c = V;
          }),
          (this.getBaseLayer = function () {
            return d !== null ? d : m;
          }),
          (this.getBinding = function () {
            return f;
          }),
          (this.getFrame = function () {
            return g;
          }),
          (this.getSession = function () {
            return r;
          }),
          (this.setSession = async function (V) {
            if (((r = V), r !== null)) {
              if (
                ((u = e.getRenderTarget()),
                r.addEventListener("select", L),
                r.addEventListener("selectstart", L),
                r.addEventListener("selectend", L),
                r.addEventListener("squeeze", L),
                r.addEventListener("squeezestart", L),
                r.addEventListener("squeezeend", L),
                r.addEventListener("end", W),
                r.addEventListener("inputsourceschange", $),
                p.xrCompatible !== !0 && (await t.makeXRCompatible()),
                (E = e.getPixelRatio()),
                e.getSize(P),
                r.renderState.layers === void 0)
              ) {
                let j = { antialias: p.antialias, alpha: !0, depth: p.depth, stencil: p.stencil, framebufferScaleFactor: s };
                ((m = new XRWebGLLayer(r, t, j)),
                  r.updateRenderState({ baseLayer: m }),
                  e.setPixelRatio(1),
                  e.setSize(m.framebufferWidth, m.framebufferHeight, !1),
                  (S = new si(m.framebufferWidth, m.framebufferHeight, { format: Cn, type: ri, colorSpace: e.outputColorSpace, stencilBuffer: p.stencil })));
              } else {
                let j = null,
                  pe = null,
                  ce = null;
                p.depth && ((ce = p.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24), (j = p.stencil ? Ir : br), (pe = p.stencil ? Rr : qi));
                let Te = { colorFormat: t.RGBA8, depthFormat: ce, scaleFactor: s };
                ((f = new XRWebGLBinding(r, t)),
                  (d = f.createProjectionLayer(Te)),
                  r.updateRenderState({ layers: [d] }),
                  e.setPixelRatio(1),
                  e.setSize(d.textureWidth, d.textureHeight, !1),
                  (S = new si(d.textureWidth, d.textureHeight, {
                    format: Cn,
                    type: ri,
                    depthTexture: new ya(d.textureWidth, d.textureHeight, pe, void 0, void 0, void 0, void 0, void 0, void 0, j),
                    stencilBuffer: p.stencil,
                    colorSpace: e.outputColorSpace,
                    samples: p.antialias ? 4 : 0,
                    resolveDepthBuffer: d.ignoreDepthValues === !1,
                  })));
              }
              ((S.isXRRenderTarget = !0),
                this.setFoveation(l),
                (c = null),
                (a = await r.requestReferenceSpace(o)),
                we.setContext(r),
                we.start(),
                (i.isPresenting = !0),
                i.dispatchEvent({ type: "sessionstart" }));
            }
          }),
          (this.getEnvironmentBlendMode = function () {
            if (r !== null) return r.environmentBlendMode;
          }),
          (this.getDepthTexture = function () {
            return v.getDepthTexture();
          }));
        function $(V) {
          for (let j = 0; j < V.removed.length; j++) {
            let pe = V.removed[j],
              ce = y.indexOf(pe);
            ce >= 0 && ((y[ce] = null), b[ce].disconnect(pe));
          }
          for (let j = 0; j < V.added.length; j++) {
            let pe = V.added[j],
              ce = y.indexOf(pe);
            if (ce === -1) {
              for (let Ae = 0; Ae < b.length; Ae++)
                if (Ae >= y.length) {
                  (y.push(pe), (ce = Ae));
                  break;
                } else if (y[Ae] === null) {
                  ((y[Ae] = pe), (ce = Ae));
                  break;
                }
              if (ce === -1) break;
            }
            let Te = b[ce];
            Te && Te.connect(pe);
          }
        }
        let O = new G(),
          te = new G();
        function k(V, j, pe) {
          (O.setFromMatrixPosition(j.matrixWorld), te.setFromMatrixPosition(pe.matrixWorld));
          let ce = O.distanceTo(te),
            Te = j.projectionMatrix.elements,
            Ae = pe.projectionMatrix.elements,
            Re = Te[14] / (Te[10] - 1),
            He = Te[14] / (Te[10] + 1),
            Fe = (Te[9] + 1) / Te[5],
            We = (Te[9] - 1) / Te[5],
            D = (Te[8] - 1) / Te[0],
            pt = (Ae[8] + 1) / Ae[0],
            Xe = Re * D,
            Be = Re * pt,
            Q = ce / (-D + pt),
            se = Q * -D;
          if (
            (j.matrixWorld.decompose(V.position, V.quaternion, V.scale),
            V.translateX(se),
            V.translateZ(Q),
            V.matrixWorld.compose(V.position, V.quaternion, V.scale),
            V.matrixWorldInverse.copy(V.matrixWorld).invert(),
            Te[10] === -1)
          )
            (V.projectionMatrix.copy(j.projectionMatrix), V.projectionMatrixInverse.copy(j.projectionMatrixInverse));
          else {
            let ae = Re + Q,
              T = He + Q,
              _ = Xe - se,
              F = Be + (ce - se),
              Z = ((Fe * He) / T) * ae,
              J = ((We * He) / T) * ae;
            (V.projectionMatrix.makePerspective(_, F, Z, J, ae, T), V.projectionMatrixInverse.copy(V.projectionMatrix).invert());
          }
        }
        function ne(V, j) {
          (j === null ? V.matrixWorld.copy(V.matrix) : V.matrixWorld.multiplyMatrices(j.matrixWorld, V.matrix),
            V.matrixWorldInverse.copy(V.matrixWorld).invert());
        }
        this.updateCamera = function (V) {
          if (r === null) return;
          let j = V.near,
            pe = V.far;
          (v.texture !== null && (v.depthNear > 0 && (j = v.depthNear), v.depthFar > 0 && (pe = v.depthFar)),
            (M.near = I.near = A.near = j),
            (M.far = I.far = A.far = pe),
            (R !== M.near || H !== M.far) && (r.updateRenderState({ depthNear: M.near, depthFar: M.far }), (R = M.near), (H = M.far)),
            (A.layers.mask = V.layers.mask | 2),
            (I.layers.mask = V.layers.mask | 4),
            (M.layers.mask = A.layers.mask | I.layers.mask));
          let ce = V.parent,
            Te = M.cameras;
          ne(M, ce);
          for (let Ae = 0; Ae < Te.length; Ae++) ne(Te[Ae], ce);
          (Te.length === 2 ? k(M, A, I) : M.projectionMatrix.copy(A.projectionMatrix), ee(V, M, ce));
        };
        function ee(V, j, pe) {
          (pe === null ? V.matrix.copy(j.matrixWorld) : (V.matrix.copy(pe.matrixWorld), V.matrix.invert(), V.matrix.multiply(j.matrixWorld)),
            V.matrix.decompose(V.position, V.quaternion, V.scale),
            V.updateMatrixWorld(!0),
            V.projectionMatrix.copy(j.projectionMatrix),
            V.projectionMatrixInverse.copy(j.projectionMatrixInverse),
            V.isPerspectiveCamera && ((V.fov = pl * 2 * Math.atan(1 / V.projectionMatrix.elements[5])), (V.zoom = 1)));
        }
        ((this.getCamera = function () {
          return M;
        }),
          (this.getFoveation = function () {
            if (!(d === null && m === null)) return l;
          }),
          (this.setFoveation = function (V) {
            ((l = V), d !== null && (d.fixedFoveation = V), m !== null && m.fixedFoveation !== void 0 && (m.fixedFoveation = V));
          }),
          (this.hasDepthSensing = function () {
            return v.texture !== null;
          }),
          (this.getDepthSensingMesh = function () {
            return v.getMesh(M);
          }));
        let C = null;
        function he(V, j) {
          if (((h = j.getViewerPose(c || a)), (g = j), h !== null)) {
            let pe = h.views;
            m !== null && (e.setRenderTargetFramebuffer(S, m.framebuffer), e.setRenderTarget(S));
            let ce = !1;
            pe.length !== M.cameras.length && ((M.cameras.length = 0), (ce = !0));
            for (let Ae = 0; Ae < pe.length; Ae++) {
              let Re = pe[Ae],
                He = null;
              if (m !== null) He = m.getViewport(Re);
              else {
                let We = f.getViewSubImage(d, Re);
                ((He = We.viewport),
                  Ae === 0 && (e.setRenderTargetTextures(S, We.colorTexture, d.ignoreDepthValues ? void 0 : We.depthStencilTexture), e.setRenderTarget(S)));
              }
              let Fe = x[Ae];
              (Fe === void 0 && ((Fe = new Kt()), Fe.layers.enable(Ae), (Fe.viewport = new yt()), (x[Ae] = Fe)),
                Fe.matrix.fromArray(Re.transform.matrix),
                Fe.matrix.decompose(Fe.position, Fe.quaternion, Fe.scale),
                Fe.projectionMatrix.fromArray(Re.projectionMatrix),
                Fe.projectionMatrixInverse.copy(Fe.projectionMatrix).invert(),
                Fe.viewport.set(He.x, He.y, He.width, He.height),
                Ae === 0 && (M.matrix.copy(Fe.matrix), M.matrix.decompose(M.position, M.quaternion, M.scale)),
                ce === !0 && M.cameras.push(Fe));
            }
            let Te = r.enabledFeatures;
            if (Te && Te.includes("depth-sensing")) {
              let Ae = f.getDepthInformation(pe[0]);
              Ae && Ae.isValid && Ae.texture && v.init(e, Ae, r.renderState);
            }
          }
          for (let pe = 0; pe < b.length; pe++) {
            let ce = y[pe],
              Te = b[pe];
            ce !== null && Te !== void 0 && Te.update(ce, j, c || a);
          }
          (C && C(V, j), j.detectedPlanes && i.dispatchEvent({ type: "planesdetected", data: j }), (g = null));
        }
        let we = new au();
        (we.setAnimationLoop(he),
          (this.setAnimationLoop = function (V) {
            C = V;
          }),
          (this.dispose = function () {}));
      }
    },
    Bi = new ai(),
    av = new Et();
  function ov(n, e) {
    function t(p, u) {
      (p.matrixAutoUpdate === !0 && p.updateMatrix(), u.value.copy(p.matrix));
    }
    function i(p, u) {
      (u.color.getRGB(p.fogColor.value, su(n)),
        u.isFog ? ((p.fogNear.value = u.near), (p.fogFar.value = u.far)) : u.isFogExp2 && (p.fogDensity.value = u.density));
    }
    function r(p, u, S, b, y) {
      u.isMeshBasicMaterial || u.isMeshLambertMaterial
        ? s(p, u)
        : u.isMeshToonMaterial
          ? (s(p, u), f(p, u))
          : u.isMeshPhongMaterial
            ? (s(p, u), h(p, u))
            : u.isMeshStandardMaterial
              ? (s(p, u), d(p, u), u.isMeshPhysicalMaterial && m(p, u, y))
              : u.isMeshMatcapMaterial
                ? (s(p, u), g(p, u))
                : u.isMeshDepthMaterial
                  ? s(p, u)
                  : u.isMeshDistanceMaterial
                    ? (s(p, u), v(p, u))
                    : u.isMeshNormalMaterial
                      ? s(p, u)
                      : u.isLineBasicMaterial
                        ? (a(p, u), u.isLineDashedMaterial && o(p, u))
                        : u.isPointsMaterial
                          ? l(p, u, S, b)
                          : u.isSpriteMaterial
                            ? c(p, u)
                            : u.isShadowMaterial
                              ? (p.color.value.copy(u.color), (p.opacity.value = u.opacity))
                              : u.isShaderMaterial && (u.uniformsNeedUpdate = !1);
    }
    function s(p, u) {
      ((p.opacity.value = u.opacity),
        u.color && p.diffuse.value.copy(u.color),
        u.emissive && p.emissive.value.copy(u.emissive).multiplyScalar(u.emissiveIntensity),
        u.map && ((p.map.value = u.map), t(u.map, p.mapTransform)),
        u.alphaMap && ((p.alphaMap.value = u.alphaMap), t(u.alphaMap, p.alphaMapTransform)),
        u.bumpMap &&
          ((p.bumpMap.value = u.bumpMap), t(u.bumpMap, p.bumpMapTransform), (p.bumpScale.value = u.bumpScale), u.side === rn && (p.bumpScale.value *= -1)),
        u.normalMap &&
          ((p.normalMap.value = u.normalMap),
          t(u.normalMap, p.normalMapTransform),
          p.normalScale.value.copy(u.normalScale),
          u.side === rn && p.normalScale.value.negate()),
        u.displacementMap &&
          ((p.displacementMap.value = u.displacementMap),
          t(u.displacementMap, p.displacementMapTransform),
          (p.displacementScale.value = u.displacementScale),
          (p.displacementBias.value = u.displacementBias)),
        u.emissiveMap && ((p.emissiveMap.value = u.emissiveMap), t(u.emissiveMap, p.emissiveMapTransform)),
        u.specularMap && ((p.specularMap.value = u.specularMap), t(u.specularMap, p.specularMapTransform)),
        u.alphaTest > 0 && (p.alphaTest.value = u.alphaTest));
      let S = e.get(u),
        b = S.envMap,
        y = S.envMapRotation;
      (b &&
        ((p.envMap.value = b),
        Bi.copy(y),
        (Bi.x *= -1),
        (Bi.y *= -1),
        (Bi.z *= -1),
        b.isCubeTexture && b.isRenderTargetTexture === !1 && ((Bi.y *= -1), (Bi.z *= -1)),
        p.envMapRotation.value.setFromMatrix4(av.makeRotationFromEuler(Bi)),
        (p.flipEnvMap.value = b.isCubeTexture && b.isRenderTargetTexture === !1 ? -1 : 1),
        (p.reflectivity.value = u.reflectivity),
        (p.ior.value = u.ior),
        (p.refractionRatio.value = u.refractionRatio)),
        u.lightMap && ((p.lightMap.value = u.lightMap), (p.lightMapIntensity.value = u.lightMapIntensity), t(u.lightMap, p.lightMapTransform)),
        u.aoMap && ((p.aoMap.value = u.aoMap), (p.aoMapIntensity.value = u.aoMapIntensity), t(u.aoMap, p.aoMapTransform)));
    }
    function a(p, u) {
      (p.diffuse.value.copy(u.color), (p.opacity.value = u.opacity), u.map && ((p.map.value = u.map), t(u.map, p.mapTransform)));
    }
    function o(p, u) {
      ((p.dashSize.value = u.dashSize), (p.totalSize.value = u.dashSize + u.gapSize), (p.scale.value = u.scale));
    }
    function l(p, u, S, b) {
      (p.diffuse.value.copy(u.color),
        (p.opacity.value = u.opacity),
        (p.size.value = u.size * S),
        (p.scale.value = b * 0.5),
        u.map && ((p.map.value = u.map), t(u.map, p.uvTransform)),
        u.alphaMap && ((p.alphaMap.value = u.alphaMap), t(u.alphaMap, p.alphaMapTransform)),
        u.alphaTest > 0 && (p.alphaTest.value = u.alphaTest));
    }
    function c(p, u) {
      (p.diffuse.value.copy(u.color),
        (p.opacity.value = u.opacity),
        (p.rotation.value = u.rotation),
        u.map && ((p.map.value = u.map), t(u.map, p.mapTransform)),
        u.alphaMap && ((p.alphaMap.value = u.alphaMap), t(u.alphaMap, p.alphaMapTransform)),
        u.alphaTest > 0 && (p.alphaTest.value = u.alphaTest));
    }
    function h(p, u) {
      (p.specular.value.copy(u.specular), (p.shininess.value = Math.max(u.shininess, 1e-4)));
    }
    function f(p, u) {
      u.gradientMap && (p.gradientMap.value = u.gradientMap);
    }
    function d(p, u) {
      ((p.metalness.value = u.metalness),
        u.metalnessMap && ((p.metalnessMap.value = u.metalnessMap), t(u.metalnessMap, p.metalnessMapTransform)),
        (p.roughness.value = u.roughness),
        u.roughnessMap && ((p.roughnessMap.value = u.roughnessMap), t(u.roughnessMap, p.roughnessMapTransform)),
        u.envMap && (p.envMapIntensity.value = u.envMapIntensity));
    }
    function m(p, u, S) {
      ((p.ior.value = u.ior),
        u.sheen > 0 &&
          (p.sheenColor.value.copy(u.sheenColor).multiplyScalar(u.sheen),
          (p.sheenRoughness.value = u.sheenRoughness),
          u.sheenColorMap && ((p.sheenColorMap.value = u.sheenColorMap), t(u.sheenColorMap, p.sheenColorMapTransform)),
          u.sheenRoughnessMap && ((p.sheenRoughnessMap.value = u.sheenRoughnessMap), t(u.sheenRoughnessMap, p.sheenRoughnessMapTransform))),
        u.clearcoat > 0 &&
          ((p.clearcoat.value = u.clearcoat),
          (p.clearcoatRoughness.value = u.clearcoatRoughness),
          u.clearcoatMap && ((p.clearcoatMap.value = u.clearcoatMap), t(u.clearcoatMap, p.clearcoatMapTransform)),
          u.clearcoatRoughnessMap && ((p.clearcoatRoughnessMap.value = u.clearcoatRoughnessMap), t(u.clearcoatRoughnessMap, p.clearcoatRoughnessMapTransform)),
          u.clearcoatNormalMap &&
            ((p.clearcoatNormalMap.value = u.clearcoatNormalMap),
            t(u.clearcoatNormalMap, p.clearcoatNormalMapTransform),
            p.clearcoatNormalScale.value.copy(u.clearcoatNormalScale),
            u.side === rn && p.clearcoatNormalScale.value.negate())),
        u.dispersion > 0 && (p.dispersion.value = u.dispersion),
        u.iridescence > 0 &&
          ((p.iridescence.value = u.iridescence),
          (p.iridescenceIOR.value = u.iridescenceIOR),
          (p.iridescenceThicknessMinimum.value = u.iridescenceThicknessRange[0]),
          (p.iridescenceThicknessMaximum.value = u.iridescenceThicknessRange[1]),
          u.iridescenceMap && ((p.iridescenceMap.value = u.iridescenceMap), t(u.iridescenceMap, p.iridescenceMapTransform)),
          u.iridescenceThicknessMap &&
            ((p.iridescenceThicknessMap.value = u.iridescenceThicknessMap), t(u.iridescenceThicknessMap, p.iridescenceThicknessMapTransform))),
        u.transmission > 0 &&
          ((p.transmission.value = u.transmission),
          (p.transmissionSamplerMap.value = S.texture),
          p.transmissionSamplerSize.value.set(S.width, S.height),
          u.transmissionMap && ((p.transmissionMap.value = u.transmissionMap), t(u.transmissionMap, p.transmissionMapTransform)),
          (p.thickness.value = u.thickness),
          u.thicknessMap && ((p.thicknessMap.value = u.thicknessMap), t(u.thicknessMap, p.thicknessMapTransform)),
          (p.attenuationDistance.value = u.attenuationDistance),
          p.attenuationColor.value.copy(u.attenuationColor)),
        u.anisotropy > 0 &&
          (p.anisotropyVector.value.set(u.anisotropy * Math.cos(u.anisotropyRotation), u.anisotropy * Math.sin(u.anisotropyRotation)),
          u.anisotropyMap && ((p.anisotropyMap.value = u.anisotropyMap), t(u.anisotropyMap, p.anisotropyMapTransform))),
        (p.specularIntensity.value = u.specularIntensity),
        p.specularColor.value.copy(u.specularColor),
        u.specularColorMap && ((p.specularColorMap.value = u.specularColorMap), t(u.specularColorMap, p.specularColorMapTransform)),
        u.specularIntensityMap && ((p.specularIntensityMap.value = u.specularIntensityMap), t(u.specularIntensityMap, p.specularIntensityMapTransform)));
    }
    function g(p, u) {
      u.matcap && (p.matcap.value = u.matcap);
    }
    function v(p, u) {
      let S = e.get(u).light;
      (p.referencePosition.value.setFromMatrixPosition(S.matrixWorld),
        (p.nearDistance.value = S.shadow.camera.near),
        (p.farDistance.value = S.shadow.camera.far));
    }
    return { refreshFogUniforms: i, refreshMaterialUniforms: r };
  }
  function lv(n, e, t, i) {
    let r = {},
      s = {},
      a = [],
      o = n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS);
    function l(S, b) {
      let y = b.program;
      i.uniformBlockBinding(S, y);
    }
    function c(S, b) {
      let y = r[S.id];
      y === void 0 && (g(S), (y = h(S)), (r[S.id] = y), S.addEventListener("dispose", p));
      let P = b.program;
      i.updateUBOMapping(S, P);
      let E = e.render.frame;
      s[S.id] !== E && (d(S), (s[S.id] = E));
    }
    function h(S) {
      let b = f();
      S.__bindingPointIndex = b;
      let y = n.createBuffer(),
        P = S.__size,
        E = S.usage;
      return (
        n.bindBuffer(n.UNIFORM_BUFFER, y),
        n.bufferData(n.UNIFORM_BUFFER, P, E),
        n.bindBuffer(n.UNIFORM_BUFFER, null),
        n.bindBufferBase(n.UNIFORM_BUFFER, b, y),
        y
      );
    }
    function f() {
      for (let S = 0; S < o; S++) if (a.indexOf(S) === -1) return (a.push(S), S);
      return (console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."), 0);
    }
    function d(S) {
      let b = r[S.id],
        y = S.uniforms,
        P = S.__cache;
      n.bindBuffer(n.UNIFORM_BUFFER, b);
      for (let E = 0, A = y.length; E < A; E++) {
        let I = Array.isArray(y[E]) ? y[E] : [y[E]];
        for (let x = 0, M = I.length; x < M; x++) {
          let R = I[x];
          if (m(R, E, x, P) === !0) {
            let H = R.__offset,
              L = Array.isArray(R.value) ? R.value : [R.value],
              W = 0;
            for (let $ = 0; $ < L.length; $++) {
              let O = L[$],
                te = v(O);
              typeof O == "number" || typeof O == "boolean"
                ? ((R.__data[0] = O), n.bufferSubData(n.UNIFORM_BUFFER, H + W, R.__data))
                : O.isMatrix3
                  ? ((R.__data[0] = O.elements[0]),
                    (R.__data[1] = O.elements[1]),
                    (R.__data[2] = O.elements[2]),
                    (R.__data[3] = 0),
                    (R.__data[4] = O.elements[3]),
                    (R.__data[5] = O.elements[4]),
                    (R.__data[6] = O.elements[5]),
                    (R.__data[7] = 0),
                    (R.__data[8] = O.elements[6]),
                    (R.__data[9] = O.elements[7]),
                    (R.__data[10] = O.elements[8]),
                    (R.__data[11] = 0))
                  : (O.toArray(R.__data, W), (W += te.storage / Float32Array.BYTES_PER_ELEMENT));
            }
            n.bufferSubData(n.UNIFORM_BUFFER, H, R.__data);
          }
        }
      }
      n.bindBuffer(n.UNIFORM_BUFFER, null);
    }
    function m(S, b, y, P) {
      let E = S.value,
        A = b + "_" + y;
      if (P[A] === void 0) return (typeof E == "number" || typeof E == "boolean" ? (P[A] = E) : (P[A] = E.clone()), !0);
      {
        let I = P[A];
        if (typeof E == "number" || typeof E == "boolean") {
          if (I !== E) return ((P[A] = E), !0);
        } else if (I.equals(E) === !1) return (I.copy(E), !0);
      }
      return !1;
    }
    function g(S) {
      let b = S.uniforms,
        y = 0,
        P = 16;
      for (let A = 0, I = b.length; A < I; A++) {
        let x = Array.isArray(b[A]) ? b[A] : [b[A]];
        for (let M = 0, R = x.length; M < R; M++) {
          let H = x[M],
            L = Array.isArray(H.value) ? H.value : [H.value];
          for (let W = 0, $ = L.length; W < $; W++) {
            let O = L[W],
              te = v(O),
              k = y % P,
              ne = k % te.boundary,
              ee = k + ne;
            ((y += ne),
              ee !== 0 && P - ee < te.storage && (y += P - ee),
              (H.__data = new Float32Array(te.storage / Float32Array.BYTES_PER_ELEMENT)),
              (H.__offset = y),
              (y += te.storage));
          }
        }
      }
      let E = y % P;
      return (E > 0 && (y += P - E), (S.__size = y), (S.__cache = {}), this);
    }
    function v(S) {
      let b = { boundary: 0, storage: 0 };
      return (
        typeof S == "number" || typeof S == "boolean"
          ? ((b.boundary = 4), (b.storage = 4))
          : S.isVector2
            ? ((b.boundary = 8), (b.storage = 8))
            : S.isVector3 || S.isColor
              ? ((b.boundary = 16), (b.storage = 12))
              : S.isVector4
                ? ((b.boundary = 16), (b.storage = 16))
                : S.isMatrix3
                  ? ((b.boundary = 48), (b.storage = 48))
                  : S.isMatrix4
                    ? ((b.boundary = 64), (b.storage = 64))
                    : S.isTexture
                      ? console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group.")
                      : console.warn("THREE.WebGLRenderer: Unsupported uniform value type.", S),
        b
      );
    }
    function p(S) {
      let b = S.target;
      b.removeEventListener("dispose", p);
      let y = a.indexOf(b.__bindingPointIndex);
      (a.splice(y, 1), n.deleteBuffer(r[b.id]), delete r[b.id], delete s[b.id]);
    }
    function u() {
      for (let S in r) n.deleteBuffer(r[S]);
      ((a = []), (r = {}), (s = {}));
    }
    return { bind: l, update: c, dispose: u };
  }
  var Ma = class {
    constructor(e = {}) {
      let {
        canvas: t = fd(),
        context: i = null,
        depth: r = !0,
        stencil: s = !1,
        alpha: a = !1,
        antialias: o = !1,
        premultipliedAlpha: l = !0,
        preserveDrawingBuffer: c = !1,
        powerPreference: h = "default",
        failIfMajorPerformanceCaveat: f = !1,
        reverseDepthBuffer: d = !1,
      } = e;
      this.isWebGLRenderer = !0;
      let m;
      if (i !== null) {
        if (typeof WebGLRenderingContext < "u" && i instanceof WebGLRenderingContext)
          throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");
        m = i.getContextAttributes().alpha;
      } else m = a;
      let g = new Uint32Array(4),
        v = new Int32Array(4),
        p = null,
        u = null,
        S = [],
        b = [];
      ((this.domElement = t),
        (this.debug = { checkShaderErrors: !0, onShaderError: null }),
        (this.autoClear = !0),
        (this.autoClearColor = !0),
        (this.autoClearDepth = !0),
        (this.autoClearStencil = !0),
        (this.sortObjects = !0),
        (this.clippingPlanes = []),
        (this.localClippingEnabled = !1),
        (this._outputColorSpace = xn),
        (this.toneMapping = Mi),
        (this.toneMappingExposure = 1));
      let y = this,
        P = !1,
        E = 0,
        A = 0,
        I = null,
        x = -1,
        M = null,
        R = new yt(),
        H = new yt(),
        L = null,
        W = new rt(0),
        $ = 0,
        O = t.width,
        te = t.height,
        k = 1,
        ne = null,
        ee = null,
        C = new yt(0, 0, O, te),
        he = new yt(0, 0, O, te),
        we = !1,
        V = new xa(),
        j = !1,
        pe = !1,
        ce = new Et(),
        Te = new Et(),
        Ae = new G(),
        Re = new yt(),
        He = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: !0 },
        Fe = !1;
      function We() {
        return I === null ? k : 1;
      }
      let D = i;
      function pt(w, z) {
        return t.getContext(w, z);
      }
      try {
        let w = {
          alpha: !0,
          depth: r,
          stencil: s,
          antialias: o,
          premultipliedAlpha: l,
          preserveDrawingBuffer: c,
          powerPreference: h,
          failIfMajorPerformanceCaveat: f,
        };
        if (
          ("setAttribute" in t && t.setAttribute("data-engine", `three.js r${Wl}`),
          t.addEventListener("webglcontextlost", ie, !1),
          t.addEventListener("webglcontextrestored", xe, !1),
          t.addEventListener("webglcontextcreationerror", _e, !1),
          D === null)
        ) {
          let z = "webgl2";
          if (((D = pt(z, w)), D === null))
            throw pt(z) ? new Error("Error creating WebGL context with your selected attributes.") : new Error("Error creating WebGL context.");
        }
      } catch (w) {
        throw (console.error("THREE.WebGLRenderer: " + w.message), w);
      }
      let Xe, Be, Q, se, ae, T, _, F, Z, J, K, Ee, de, ve, Oe, oe, ye, Ue, me, le, Ne, Ce, ke, U;
      function fe() {
        ((Xe = new wg(D)),
          Xe.init(),
          (Ce = new nv(D, Xe)),
          (Be = new xg(D, Xe, e, Ce)),
          (Q = new Q0(D, Xe)),
          Be.reverseDepthBuffer && d && Q.buffers.depth.setReversed(!0),
          (se = new Eg(D)),
          (ae = new k0()),
          (T = new tv(D, Xe, Q, ae, Be, Ce, se)),
          (_ = new yg(y)),
          (F = new bg(y)),
          (Z = new Dd(D)),
          (ke = new gg(D, Z)),
          (J = new Tg(D, Z, se, ke)),
          (K = new Rg(D, J, Z, se)),
          (me = new Cg(D, Be, T)),
          (oe = new _g(ae)),
          (Ee = new B0(y, _, F, Xe, Be, ke, oe)),
          (de = new ov(y, ae)),
          (ve = new H0()),
          (Oe = new Z0(Xe)),
          (Ue = new mg(y, _, F, Q, K, m, l)),
          (ye = new K0(y, K, Be)),
          (U = new lv(D, se, Be, Q)),
          (le = new vg(D, Xe, se)),
          (Ne = new Ag(D, Xe, se)),
          (se.programs = Ee.programs),
          (y.capabilities = Be),
          (y.extensions = Xe),
          (y.properties = ae),
          (y.renderLists = ve),
          (y.shadowMap = ye),
          (y.state = Q),
          (y.info = se));
      }
      fe();
      let Y = new Ll(y, D);
      ((this.xr = Y),
        (this.getContext = function () {
          return D;
        }),
        (this.getContextAttributes = function () {
          return D.getContextAttributes();
        }),
        (this.forceContextLoss = function () {
          let w = Xe.get("WEBGL_lose_context");
          w && w.loseContext();
        }),
        (this.forceContextRestore = function () {
          let w = Xe.get("WEBGL_lose_context");
          w && w.restoreContext();
        }),
        (this.getPixelRatio = function () {
          return k;
        }),
        (this.setPixelRatio = function (w) {
          w !== void 0 && ((k = w), this.setSize(O, te, !1));
        }),
        (this.getSize = function (w) {
          return w.set(O, te);
        }),
        (this.setSize = function (w, z, X = !0) {
          if (Y.isPresenting) {
            console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");
            return;
          }
          ((O = w),
            (te = z),
            (t.width = Math.floor(w * k)),
            (t.height = Math.floor(z * k)),
            X === !0 && ((t.style.width = w + "px"), (t.style.height = z + "px")),
            this.setViewport(0, 0, w, z));
        }),
        (this.getDrawingBufferSize = function (w) {
          return w.set(O * k, te * k).floor();
        }),
        (this.setDrawingBufferSize = function (w, z, X) {
          ((O = w), (te = z), (k = X), (t.width = Math.floor(w * X)), (t.height = Math.floor(z * X)), this.setViewport(0, 0, w, z));
        }),
        (this.getCurrentViewport = function (w) {
          return w.copy(R);
        }),
        (this.getViewport = function (w) {
          return w.copy(C);
        }),
        (this.setViewport = function (w, z, X, q) {
          (w.isVector4 ? C.set(w.x, w.y, w.z, w.w) : C.set(w, z, X, q), Q.viewport(R.copy(C).multiplyScalar(k).round()));
        }),
        (this.getScissor = function (w) {
          return w.copy(he);
        }),
        (this.setScissor = function (w, z, X, q) {
          (w.isVector4 ? he.set(w.x, w.y, w.z, w.w) : he.set(w, z, X, q), Q.scissor(H.copy(he).multiplyScalar(k).round()));
        }),
        (this.getScissorTest = function () {
          return we;
        }),
        (this.setScissorTest = function (w) {
          Q.setScissorTest((we = w));
        }),
        (this.setOpaqueSort = function (w) {
          ne = w;
        }),
        (this.setTransparentSort = function (w) {
          ee = w;
        }),
        (this.getClearColor = function (w) {
          return w.copy(Ue.getClearColor());
        }),
        (this.setClearColor = function () {
          Ue.setClearColor.apply(Ue, arguments);
        }),
        (this.getClearAlpha = function () {
          return Ue.getClearAlpha();
        }),
        (this.setClearAlpha = function () {
          Ue.setClearAlpha.apply(Ue, arguments);
        }),
        (this.clear = function (w = !0, z = !0, X = !0) {
          let q = 0;
          if (w) {
            let B = !1;
            if (I !== null) {
              let ue = I.texture.format;
              B = ue === Jl || ue === $l || ue === Zl;
            }
            if (B) {
              let ue = I.texture.type,
                Me = ue === ri || ue === qi || ue === ps || ue === Rr || ue === ql || ue === Yl,
                Ie = Ue.getClearColor(),
                Pe = Ue.getClearAlpha(),
                Ge = Ie.r,
                qe = Ie.g,
                Le = Ie.b;
              Me
                ? ((g[0] = Ge), (g[1] = qe), (g[2] = Le), (g[3] = Pe), D.clearBufferuiv(D.COLOR, 0, g))
                : ((v[0] = Ge), (v[1] = qe), (v[2] = Le), (v[3] = Pe), D.clearBufferiv(D.COLOR, 0, v));
            } else q |= D.COLOR_BUFFER_BIT;
          }
          (z && (q |= D.DEPTH_BUFFER_BIT), X && ((q |= D.STENCIL_BUFFER_BIT), this.state.buffers.stencil.setMask(4294967295)), D.clear(q));
        }),
        (this.clearColor = function () {
          this.clear(!0, !1, !1);
        }),
        (this.clearDepth = function () {
          this.clear(!1, !0, !1);
        }),
        (this.clearStencil = function () {
          this.clear(!1, !1, !0);
        }),
        (this.dispose = function () {
          (t.removeEventListener("webglcontextlost", ie, !1),
            t.removeEventListener("webglcontextrestored", xe, !1),
            t.removeEventListener("webglcontextcreationerror", _e, !1),
            ve.dispose(),
            Oe.dispose(),
            ae.dispose(),
            _.dispose(),
            F.dispose(),
            K.dispose(),
            ke.dispose(),
            U.dispose(),
            Ee.dispose(),
            Y.dispose(),
            Y.removeEventListener("sessionstart", Cc),
            Y.removeEventListener("sessionend", Rc),
            Pi.stop());
        }));
      function ie(w) {
        (w.preventDefault(), console.log("THREE.WebGLRenderer: Context Lost."), (P = !0));
      }
      function xe() {
        (console.log("THREE.WebGLRenderer: Context Restored."), (P = !1));
        let w = se.autoReset,
          z = ye.enabled,
          X = ye.autoUpdate,
          q = ye.needsUpdate,
          B = ye.type;
        (fe(), (se.autoReset = w), (ye.enabled = z), (ye.autoUpdate = X), (ye.needsUpdate = q), (ye.type = B));
      }
      function _e(w) {
        console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ", w.statusMessage);
      }
      function Ve(w) {
        let z = w.target;
        (z.removeEventListener("dispose", Ve), ht(z));
      }
      function ht(w) {
        (Tt(w), ae.remove(w));
      }
      function Tt(w) {
        let z = ae.get(w).programs;
        z !== void 0 &&
          (z.forEach(function (X) {
            Ee.releaseProgram(X);
          }),
          w.isShaderMaterial && Ee.releaseShaderCache(w));
      }
      this.renderBufferDirect = function (w, z, X, q, B, ue) {
        z === null && (z = He);
        let Me = B.isMesh && B.matrixWorld.determinant() < 0,
          Ie = _f(w, z, X, q, B);
        Q.setMaterial(q, Me);
        let Pe = X.index,
          Ge = 1;
        if (q.wireframe === !0) {
          if (((Pe = J.getWireframeAttribute(X)), Pe === void 0)) return;
          Ge = 2;
        }
        let qe = X.drawRange,
          Le = X.attributes.position,
          je = qe.start * Ge,
          ut = (qe.start + qe.count) * Ge;
        (ue !== null && ((je = Math.max(je, ue.start * Ge)), (ut = Math.min(ut, (ue.start + ue.count) * Ge))),
          Pe !== null ? ((je = Math.max(je, 0)), (ut = Math.min(ut, Pe.count))) : Le != null && ((je = Math.max(je, 0)), (ut = Math.min(ut, Le.count))));
        let mt = ut - je;
        if (mt < 0 || mt === 1 / 0) return;
        ke.setup(B, q, Ie, X, Pe);
        let tn,
          nt = le;
        if ((Pe !== null && ((tn = Z.get(Pe)), (nt = Ne), nt.setIndex(tn)), B.isMesh))
          q.wireframe === !0 ? (Q.setLineWidth(q.wireframeLinewidth * We()), nt.setMode(D.LINES)) : nt.setMode(D.TRIANGLES);
        else if (B.isLine) {
          let De = q.linewidth;
          (De === void 0 && (De = 1),
            Q.setLineWidth(De * We()),
            B.isLineSegments ? nt.setMode(D.LINES) : B.isLineLoop ? nt.setMode(D.LINE_LOOP) : nt.setMode(D.LINE_STRIP));
        } else B.isPoints ? nt.setMode(D.POINTS) : B.isSprite && nt.setMode(D.TRIANGLES);
        if (B.isBatchedMesh)
          if (B._multiDrawInstances !== null) nt.renderMultiDrawInstances(B._multiDrawStarts, B._multiDrawCounts, B._multiDrawCount, B._multiDrawInstances);
          else if (Xe.get("WEBGL_multi_draw")) nt.renderMultiDraw(B._multiDrawStarts, B._multiDrawCounts, B._multiDrawCount);
          else {
            let De = B._multiDrawStarts,
              Xn = B._multiDrawCounts,
              it = B._multiDrawCount,
              bn = Pe ? Z.get(Pe).bytesPerElement : 1,
              sr = ae.get(q).currentProgram.getUniforms();
            for (let on = 0; on < it; on++) (sr.setValue(D, "_gl_DrawID", on), nt.render(De[on] / bn, Xn[on]));
          }
        else if (B.isInstancedMesh) nt.renderInstances(je, mt, B.count);
        else if (X.isInstancedBufferGeometry) {
          let De = X._maxInstanceCount !== void 0 ? X._maxInstanceCount : 1 / 0,
            Xn = Math.min(X.instanceCount, De);
          nt.renderInstances(je, mt, Xn);
        } else nt.render(je, mt);
      };
      function Ke(w, z, X) {
        w.transparent === !0 && w.side === jt && w.forceSinglePass === !1
          ? ((w.side = rn), (w.needsUpdate = !0), Ls(w, z, X), (w.side = Si), (w.needsUpdate = !0), Ls(w, z, X), (w.side = jt))
          : Ls(w, z, X);
      }
      ((this.compile = function (w, z, X = null) {
        (X === null && (X = w),
          (u = Oe.get(X)),
          u.init(z),
          b.push(u),
          X.traverseVisible(function (B) {
            B.isLight && B.layers.test(z.layers) && (u.pushLight(B), B.castShadow && u.pushShadow(B));
          }),
          w !== X &&
            w.traverseVisible(function (B) {
              B.isLight && B.layers.test(z.layers) && (u.pushLight(B), B.castShadow && u.pushShadow(B));
            }),
          u.setupLights());
        let q = new Set();
        return (
          w.traverse(function (B) {
            if (!(B.isMesh || B.isPoints || B.isLine || B.isSprite)) return;
            let ue = B.material;
            if (ue)
              if (Array.isArray(ue))
                for (let Me = 0; Me < ue.length; Me++) {
                  let Ie = ue[Me];
                  (Ke(Ie, X, B), q.add(Ie));
                }
              else (Ke(ue, X, B), q.add(ue));
          }),
          b.pop(),
          (u = null),
          q
        );
      }),
        (this.compileAsync = function (w, z, X = null) {
          let q = this.compile(w, z, X);
          return new Promise((B) => {
            function ue() {
              if (
                (q.forEach(function (Me) {
                  ae.get(Me).currentProgram.isReady() && q.delete(Me);
                }),
                q.size === 0)
              ) {
                B(w);
                return;
              }
              setTimeout(ue, 10);
            }
            Xe.get("KHR_parallel_shader_compile") !== null ? ue() : setTimeout(ue, 10);
          });
        }));
      let en = null;
      function an(w) {
        en && en(w);
      }
      function Cc() {
        Pi.stop();
      }
      function Rc() {
        Pi.start();
      }
      let Pi = new au();
      (Pi.setAnimationLoop(an),
        typeof self < "u" && Pi.setContext(self),
        (this.setAnimationLoop = function (w) {
          ((en = w), Y.setAnimationLoop(w), w === null ? Pi.stop() : Pi.start());
        }),
        Y.addEventListener("sessionstart", Cc),
        Y.addEventListener("sessionend", Rc),
        (this.render = function (w, z) {
          if (z !== void 0 && z.isCamera !== !0) {
            console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");
            return;
          }
          if (P === !0) return;
          if (
            (w.matrixWorldAutoUpdate === !0 && w.updateMatrixWorld(),
            z.parent === null && z.matrixWorldAutoUpdate === !0 && z.updateMatrixWorld(),
            Y.enabled === !0 && Y.isPresenting === !0 && (Y.cameraAutoUpdate === !0 && Y.updateCamera(z), (z = Y.getCamera())),
            w.isScene === !0 && w.onBeforeRender(y, w, z, I),
            (u = Oe.get(w, b.length)),
            u.init(z),
            b.push(u),
            Te.multiplyMatrices(z.projectionMatrix, z.matrixWorldInverse),
            V.setFromProjectionMatrix(Te),
            (pe = this.localClippingEnabled),
            (j = oe.init(this.clippingPlanes, pe)),
            (p = ve.get(w, S.length)),
            p.init(),
            S.push(p),
            Y.enabled === !0 && Y.isPresenting === !0)
          ) {
            let ue = y.xr.getDepthSensingMesh();
            ue !== null && Wa(ue, z, -1 / 0, y.sortObjects);
          }
          (Wa(w, z, 0, y.sortObjects),
            p.finish(),
            y.sortObjects === !0 && p.sort(ne, ee),
            (Fe = Y.enabled === !1 || Y.isPresenting === !1 || Y.hasDepthSensing() === !1),
            Fe && Ue.addToRenderList(p, w),
            this.info.render.frame++,
            j === !0 && oe.beginShadows());
          let X = u.state.shadowsArray;
          (ye.render(X, w, z), j === !0 && oe.endShadows(), this.info.autoReset === !0 && this.info.reset());
          let q = p.opaque,
            B = p.transmissive;
          if ((u.setupLights(), z.isArrayCamera)) {
            let ue = z.cameras;
            if (B.length > 0)
              for (let Me = 0, Ie = ue.length; Me < Ie; Me++) {
                let Pe = ue[Me];
                Pc(q, B, w, Pe);
              }
            Fe && Ue.render(w);
            for (let Me = 0, Ie = ue.length; Me < Ie; Me++) {
              let Pe = ue[Me];
              Ic(p, w, Pe, Pe.viewport);
            }
          } else (B.length > 0 && Pc(q, B, w, z), Fe && Ue.render(w), Ic(p, w, z));
          (I !== null && (T.updateMultisampleRenderTarget(I), T.updateRenderTargetMipmap(I)),
            w.isScene === !0 && w.onAfterRender(y, w, z),
            ke.resetDefaultState(),
            (x = -1),
            (M = null),
            b.pop(),
            b.length > 0 ? ((u = b[b.length - 1]), j === !0 && oe.setGlobalState(y.clippingPlanes, u.state.camera)) : (u = null),
            S.pop(),
            S.length > 0 ? (p = S[S.length - 1]) : (p = null));
        }));
      function Wa(w, z, X, q) {
        if (w.visible === !1) return;
        if (w.layers.test(z.layers)) {
          if (w.isGroup) X = w.renderOrder;
          else if (w.isLOD) w.autoUpdate === !0 && w.update(z);
          else if (w.isLight) (u.pushLight(w), w.castShadow && u.pushShadow(w));
          else if (w.isSprite) {
            if (!w.frustumCulled || V.intersectsSprite(w)) {
              q && Re.setFromMatrixPosition(w.matrixWorld).applyMatrix4(Te);
              let Me = K.update(w),
                Ie = w.material;
              Ie.visible && p.push(w, Me, Ie, X, Re.z, null);
            }
          } else if ((w.isMesh || w.isLine || w.isPoints) && (!w.frustumCulled || V.intersectsObject(w))) {
            let Me = K.update(w),
              Ie = w.material;
            if (
              (q &&
                (w.boundingSphere !== void 0
                  ? (w.boundingSphere === null && w.computeBoundingSphere(), Re.copy(w.boundingSphere.center))
                  : (Me.boundingSphere === null && Me.computeBoundingSphere(), Re.copy(Me.boundingSphere.center)),
                Re.applyMatrix4(w.matrixWorld).applyMatrix4(Te)),
              Array.isArray(Ie))
            ) {
              let Pe = Me.groups;
              for (let Ge = 0, qe = Pe.length; Ge < qe; Ge++) {
                let Le = Pe[Ge],
                  je = Ie[Le.materialIndex];
                je && je.visible && p.push(w, Me, je, X, Re.z, Le);
              }
            } else Ie.visible && p.push(w, Me, Ie, X, Re.z, null);
          }
        }
        let ue = w.children;
        for (let Me = 0, Ie = ue.length; Me < Ie; Me++) Wa(ue[Me], z, X, q);
      }
      function Ic(w, z, X, q) {
        let B = w.opaque,
          ue = w.transmissive,
          Me = w.transparent;
        (u.setupLightsView(X),
          j === !0 && oe.setGlobalState(y.clippingPlanes, X),
          q && Q.viewport(R.copy(q)),
          B.length > 0 && Ps(B, z, X),
          ue.length > 0 && Ps(ue, z, X),
          Me.length > 0 && Ps(Me, z, X),
          Q.buffers.depth.setTest(!0),
          Q.buffers.depth.setMask(!0),
          Q.buffers.color.setMask(!0),
          Q.setPolygonOffset(!1));
      }
      function Pc(w, z, X, q) {
        if ((X.isScene === !0 ? X.overrideMaterial : null) !== null) return;
        u.state.transmissionRenderTarget[q.id] === void 0 &&
          (u.state.transmissionRenderTarget[q.id] = new si(1, 1, {
            generateMipmaps: !0,
            type: Xe.has("EXT_color_buffer_half_float") || Xe.has("EXT_color_buffer_float") ? Ms : ri,
            minFilter: Xi,
            samples: 4,
            stencilBuffer: s,
            resolveDepthBuffer: !1,
            resolveStencilBuffer: !1,
            colorSpace: Je.workingColorSpace,
          }));
        let ue = u.state.transmissionRenderTarget[q.id],
          Me = q.viewport || R;
        ue.setSize(Me.z, Me.w);
        let Ie = y.getRenderTarget();
        (y.setRenderTarget(ue), y.getClearColor(W), ($ = y.getClearAlpha()), $ < 1 && y.setClearColor(16777215, 0.5), y.clear(), Fe && Ue.render(X));
        let Pe = y.toneMapping;
        y.toneMapping = Mi;
        let Ge = q.viewport;
        if (
          (q.viewport !== void 0 && (q.viewport = void 0),
          u.setupLightsView(q),
          j === !0 && oe.setGlobalState(y.clippingPlanes, q),
          Ps(w, X, q),
          T.updateMultisampleRenderTarget(ue),
          T.updateRenderTargetMipmap(ue),
          Xe.has("WEBGL_multisampled_render_to_texture") === !1)
        ) {
          let qe = !1;
          for (let Le = 0, je = z.length; Le < je; Le++) {
            let ut = z[Le],
              mt = ut.object,
              tn = ut.geometry,
              nt = ut.material,
              De = ut.group;
            if (nt.side === jt && mt.layers.test(q.layers)) {
              let Xn = nt.side;
              ((nt.side = rn), (nt.needsUpdate = !0), Lc(mt, X, q, tn, nt, De), (nt.side = Xn), (nt.needsUpdate = !0), (qe = !0));
            }
          }
          qe === !0 && (T.updateMultisampleRenderTarget(ue), T.updateRenderTargetMipmap(ue));
        }
        (y.setRenderTarget(Ie), y.setClearColor(W, $), Ge !== void 0 && (q.viewport = Ge), (y.toneMapping = Pe));
      }
      function Ps(w, z, X) {
        let q = z.isScene === !0 ? z.overrideMaterial : null;
        for (let B = 0, ue = w.length; B < ue; B++) {
          let Me = w[B],
            Ie = Me.object,
            Pe = Me.geometry,
            Ge = q === null ? Me.material : q,
            qe = Me.group;
          Ie.layers.test(X.layers) && Lc(Ie, z, X, Pe, Ge, qe);
        }
      }
      function Lc(w, z, X, q, B, ue) {
        (w.onBeforeRender(y, z, X, q, B, ue),
          w.modelViewMatrix.multiplyMatrices(X.matrixWorldInverse, w.matrixWorld),
          w.normalMatrix.getNormalMatrix(w.modelViewMatrix),
          B.onBeforeRender(y, z, X, q, w, ue),
          B.transparent === !0 && B.side === jt && B.forceSinglePass === !1
            ? ((B.side = rn),
              (B.needsUpdate = !0),
              y.renderBufferDirect(X, z, q, B, w, ue),
              (B.side = Si),
              (B.needsUpdate = !0),
              y.renderBufferDirect(X, z, q, B, w, ue),
              (B.side = jt))
            : y.renderBufferDirect(X, z, q, B, w, ue),
          w.onAfterRender(y, z, X, q, B, ue));
      }
      function Ls(w, z, X) {
        z.isScene !== !0 && (z = He);
        let q = ae.get(w),
          B = u.state.lights,
          ue = u.state.shadowsArray,
          Me = B.state.version,
          Ie = Ee.getParameters(w, B.state, ue, z, X),
          Pe = Ee.getProgramCacheKey(Ie),
          Ge = q.programs;
        ((q.environment = w.isMeshStandardMaterial ? z.environment : null),
          (q.fog = z.fog),
          (q.envMap = (w.isMeshStandardMaterial ? F : _).get(w.envMap || q.environment)),
          (q.envMapRotation = q.environment !== null && w.envMap === null ? z.environmentRotation : w.envMapRotation),
          Ge === void 0 && (w.addEventListener("dispose", Ve), (Ge = new Map()), (q.programs = Ge)));
        let qe = Ge.get(Pe);
        if (qe !== void 0) {
          if (q.currentProgram === qe && q.lightsStateVersion === Me) return (Dc(w, Ie), qe);
        } else ((Ie.uniforms = Ee.getUniforms(w)), w.onBeforeCompile(Ie, y), (qe = Ee.acquireProgram(Ie, Pe)), Ge.set(Pe, qe), (q.uniforms = Ie.uniforms));
        let Le = q.uniforms;
        return (
          ((!w.isShaderMaterial && !w.isRawShaderMaterial) || w.clipping === !0) && (Le.clippingPlanes = oe.uniform),
          Dc(w, Ie),
          (q.needsLights = Mf(w)),
          (q.lightsStateVersion = Me),
          q.needsLights &&
            ((Le.ambientLightColor.value = B.state.ambient),
            (Le.lightProbe.value = B.state.probe),
            (Le.directionalLights.value = B.state.directional),
            (Le.directionalLightShadows.value = B.state.directionalShadow),
            (Le.spotLights.value = B.state.spot),
            (Le.spotLightShadows.value = B.state.spotShadow),
            (Le.rectAreaLights.value = B.state.rectArea),
            (Le.ltc_1.value = B.state.rectAreaLTC1),
            (Le.ltc_2.value = B.state.rectAreaLTC2),
            (Le.pointLights.value = B.state.point),
            (Le.pointLightShadows.value = B.state.pointShadow),
            (Le.hemisphereLights.value = B.state.hemi),
            (Le.directionalShadowMap.value = B.state.directionalShadowMap),
            (Le.directionalShadowMatrix.value = B.state.directionalShadowMatrix),
            (Le.spotShadowMap.value = B.state.spotShadowMap),
            (Le.spotLightMatrix.value = B.state.spotLightMatrix),
            (Le.spotLightMap.value = B.state.spotLightMap),
            (Le.pointShadowMap.value = B.state.pointShadowMap),
            (Le.pointShadowMatrix.value = B.state.pointShadowMatrix)),
          (q.currentProgram = qe),
          (q.uniformsList = null),
          qe
        );
      }
      function Uc(w) {
        if (w.uniformsList === null) {
          let z = w.currentProgram.getUniforms();
          w.uniformsList = Tr.seqWithValue(z.seq, w.uniforms);
        }
        return w.uniformsList;
      }
      function Dc(w, z) {
        let X = ae.get(w);
        ((X.outputColorSpace = z.outputColorSpace),
          (X.batching = z.batching),
          (X.batchingColor = z.batchingColor),
          (X.instancing = z.instancing),
          (X.instancingColor = z.instancingColor),
          (X.instancingMorph = z.instancingMorph),
          (X.skinning = z.skinning),
          (X.morphTargets = z.morphTargets),
          (X.morphNormals = z.morphNormals),
          (X.morphColors = z.morphColors),
          (X.morphTargetsCount = z.morphTargetsCount),
          (X.numClippingPlanes = z.numClippingPlanes),
          (X.numIntersection = z.numClipIntersection),
          (X.vertexAlphas = z.vertexAlphas),
          (X.vertexTangents = z.vertexTangents),
          (X.toneMapping = z.toneMapping));
      }
      function _f(w, z, X, q, B) {
        (z.isScene !== !0 && (z = He), T.resetTextureUnits());
        let ue = z.fog,
          Me = q.isMeshStandardMaterial ? z.environment : null,
          Ie = I === null ? y.outputColorSpace : I.isXRRenderTarget === !0 ? I.texture.colorSpace : Dr,
          Pe = (q.isMeshStandardMaterial ? F : _).get(q.envMap || Me),
          Ge = q.vertexColors === !0 && !!X.attributes.color && X.attributes.color.itemSize === 4,
          qe = !!X.attributes.tangent && (!!q.normalMap || q.anisotropy > 0),
          Le = !!X.morphAttributes.position,
          je = !!X.morphAttributes.normal,
          ut = !!X.morphAttributes.color,
          mt = Mi;
        q.toneMapped && (I === null || I.isXRRenderTarget === !0) && (mt = y.toneMapping);
        let tn = X.morphAttributes.position || X.morphAttributes.normal || X.morphAttributes.color,
          nt = tn !== void 0 ? tn.length : 0,
          De = ae.get(q),
          Xn = u.state.lights;
        if (j === !0 && (pe === !0 || w !== M)) {
          let gn = w === M && q.id === x;
          oe.setState(q, w, gn);
        }
        let it = !1;
        q.version === De.__version
          ? ((De.needsLights && De.lightsStateVersion !== Xn.state.version) ||
              De.outputColorSpace !== Ie ||
              (B.isBatchedMesh && De.batching === !1) ||
              (!B.isBatchedMesh && De.batching === !0) ||
              (B.isBatchedMesh && De.batchingColor === !0 && B.colorTexture === null) ||
              (B.isBatchedMesh && De.batchingColor === !1 && B.colorTexture !== null) ||
              (B.isInstancedMesh && De.instancing === !1) ||
              (!B.isInstancedMesh && De.instancing === !0) ||
              (B.isSkinnedMesh && De.skinning === !1) ||
              (!B.isSkinnedMesh && De.skinning === !0) ||
              (B.isInstancedMesh && De.instancingColor === !0 && B.instanceColor === null) ||
              (B.isInstancedMesh && De.instancingColor === !1 && B.instanceColor !== null) ||
              (B.isInstancedMesh && De.instancingMorph === !0 && B.morphTexture === null) ||
              (B.isInstancedMesh && De.instancingMorph === !1 && B.morphTexture !== null) ||
              De.envMap !== Pe ||
              (q.fog === !0 && De.fog !== ue) ||
              (De.numClippingPlanes !== void 0 && (De.numClippingPlanes !== oe.numPlanes || De.numIntersection !== oe.numIntersection)) ||
              De.vertexAlphas !== Ge ||
              De.vertexTangents !== qe ||
              De.morphTargets !== Le ||
              De.morphNormals !== je ||
              De.morphColors !== ut ||
              De.toneMapping !== mt ||
              De.morphTargetsCount !== nt) &&
            (it = !0)
          : ((it = !0), (De.__version = q.version));
        let bn = De.currentProgram;
        it === !0 && (bn = Ls(q, z, B));
        let sr = !1,
          on = !1,
          es = !1,
          gt = bn.getUniforms(),
          Dn = De.uniforms;
        if ((Q.useProgram(bn.program) && ((sr = !0), (on = !0), (es = !0)), q.id !== x && ((x = q.id), (on = !0)), sr || M !== w)) {
          (Q.buffers.depth.getReversed()
            ? (ce.copy(w.projectionMatrix), pd(ce), md(ce), gt.setValue(D, "projectionMatrix", ce))
            : gt.setValue(D, "projectionMatrix", w.projectionMatrix),
            gt.setValue(D, "viewMatrix", w.matrixWorldInverse));
          let ui = gt.map.cameraPosition;
          (ui !== void 0 && ui.setValue(D, Ae.setFromMatrixPosition(w.matrixWorld)),
            Be.logarithmicDepthBuffer && gt.setValue(D, "logDepthBufFC", 2 / (Math.log(w.far + 1) / Math.LN2)),
            (q.isMeshPhongMaterial ||
              q.isMeshToonMaterial ||
              q.isMeshLambertMaterial ||
              q.isMeshBasicMaterial ||
              q.isMeshStandardMaterial ||
              q.isShaderMaterial) &&
              gt.setValue(D, "isOrthographic", w.isOrthographicCamera === !0),
            M !== w && ((M = w), (on = !0), (es = !0)));
        }
        if (B.isSkinnedMesh) {
          (gt.setOptional(D, B, "bindMatrix"), gt.setOptional(D, B, "bindMatrixInverse"));
          let gn = B.skeleton;
          gn && (gn.boneTexture === null && gn.computeBoneTexture(), gt.setValue(D, "boneTexture", gn.boneTexture, T));
        }
        B.isBatchedMesh &&
          (gt.setOptional(D, B, "batchingTexture"),
          gt.setValue(D, "batchingTexture", B._matricesTexture, T),
          gt.setOptional(D, B, "batchingIdTexture"),
          gt.setValue(D, "batchingIdTexture", B._indirectTexture, T),
          gt.setOptional(D, B, "batchingColorTexture"),
          B._colorsTexture !== null && gt.setValue(D, "batchingColorTexture", B._colorsTexture, T));
        let ts = X.morphAttributes;
        if (
          ((ts.position !== void 0 || ts.normal !== void 0 || ts.color !== void 0) && me.update(B, X, bn),
          (on || De.receiveShadow !== B.receiveShadow) && ((De.receiveShadow = B.receiveShadow), gt.setValue(D, "receiveShadow", B.receiveShadow)),
          q.isMeshGouraudMaterial &&
            q.envMap !== null &&
            ((Dn.envMap.value = Pe), (Dn.flipEnvMap.value = Pe.isCubeTexture && Pe.isRenderTargetTexture === !1 ? -1 : 1)),
          q.isMeshStandardMaterial && q.envMap === null && z.environment !== null && (Dn.envMapIntensity.value = z.environmentIntensity),
          on &&
            (gt.setValue(D, "toneMappingExposure", y.toneMappingExposure),
            De.needsLights && yf(Dn, es),
            ue && q.fog === !0 && de.refreshFogUniforms(Dn, ue),
            de.refreshMaterialUniforms(Dn, q, k, te, u.state.transmissionRenderTarget[w.id]),
            Tr.upload(D, Uc(De), Dn, T)),
          q.isShaderMaterial && q.uniformsNeedUpdate === !0 && (Tr.upload(D, Uc(De), Dn, T), (q.uniformsNeedUpdate = !1)),
          q.isSpriteMaterial && gt.setValue(D, "center", B.center),
          gt.setValue(D, "modelViewMatrix", B.modelViewMatrix),
          gt.setValue(D, "normalMatrix", B.normalMatrix),
          gt.setValue(D, "modelMatrix", B.matrixWorld),
          q.isShaderMaterial || q.isRawShaderMaterial)
        ) {
          let gn = q.uniformsGroups;
          for (let ui = 0, fi = gn.length; ui < fi; ui++) {
            let Nc = gn[ui];
            (U.update(Nc, bn), U.bind(Nc, bn));
          }
        }
        return bn;
      }
      function yf(w, z) {
        ((w.ambientLightColor.needsUpdate = z),
          (w.lightProbe.needsUpdate = z),
          (w.directionalLights.needsUpdate = z),
          (w.directionalLightShadows.needsUpdate = z),
          (w.pointLights.needsUpdate = z),
          (w.pointLightShadows.needsUpdate = z),
          (w.spotLights.needsUpdate = z),
          (w.spotLightShadows.needsUpdate = z),
          (w.rectAreaLights.needsUpdate = z),
          (w.hemisphereLights.needsUpdate = z));
      }
      function Mf(w) {
        return (
          w.isMeshLambertMaterial ||
          w.isMeshToonMaterial ||
          w.isMeshPhongMaterial ||
          w.isMeshStandardMaterial ||
          w.isShadowMaterial ||
          (w.isShaderMaterial && w.lights === !0)
        );
      }
      ((this.getActiveCubeFace = function () {
        return E;
      }),
        (this.getActiveMipmapLevel = function () {
          return A;
        }),
        (this.getRenderTarget = function () {
          return I;
        }),
        (this.setRenderTargetTextures = function (w, z, X) {
          ((ae.get(w.texture).__webglTexture = z), (ae.get(w.depthTexture).__webglTexture = X));
          let q = ae.get(w);
          ((q.__hasExternalTextures = !0),
            (q.__autoAllocateDepthBuffer = X === void 0),
            q.__autoAllocateDepthBuffer ||
              (Xe.has("WEBGL_multisampled_render_to_texture") === !0 &&
                (console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),
                (q.__useRenderToTexture = !1))));
        }),
        (this.setRenderTargetFramebuffer = function (w, z) {
          let X = ae.get(w);
          ((X.__webglFramebuffer = z), (X.__useDefaultFramebuffer = z === void 0));
        }),
        (this.setRenderTarget = function (w, z = 0, X = 0) {
          ((I = w), (E = z), (A = X));
          let q = !0,
            B = null,
            ue = !1,
            Me = !1;
          if (w) {
            let Pe = ae.get(w);
            if (Pe.__useDefaultFramebuffer !== void 0) (Q.bindFramebuffer(D.FRAMEBUFFER, null), (q = !1));
            else if (Pe.__webglFramebuffer === void 0) T.setupRenderTarget(w);
            else if (Pe.__hasExternalTextures) T.rebindTextures(w, ae.get(w.texture).__webglTexture, ae.get(w.depthTexture).__webglTexture);
            else if (w.depthBuffer) {
              let Le = w.depthTexture;
              if (Pe.__boundDepthTexture !== Le) {
                if (Le !== null && ae.has(Le) && (w.width !== Le.image.width || w.height !== Le.image.height))
                  throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");
                T.setupDepthRenderbuffer(w);
              }
            }
            let Ge = w.texture;
            (Ge.isData3DTexture || Ge.isDataArrayTexture || Ge.isCompressedArrayTexture) && (Me = !0);
            let qe = ae.get(w).__webglFramebuffer;
            (w.isWebGLCubeRenderTarget
              ? (Array.isArray(qe[z]) ? (B = qe[z][X]) : (B = qe[z]), (ue = !0))
              : w.samples > 0 && T.useMultisampledRTT(w) === !1
                ? (B = ae.get(w).__webglMultisampledFramebuffer)
                : Array.isArray(qe)
                  ? (B = qe[X])
                  : (B = qe),
              R.copy(w.viewport),
              H.copy(w.scissor),
              (L = w.scissorTest));
          } else (R.copy(C).multiplyScalar(k).floor(), H.copy(he).multiplyScalar(k).floor(), (L = we));
          if ((Q.bindFramebuffer(D.FRAMEBUFFER, B) && q && Q.drawBuffers(w, B), Q.viewport(R), Q.scissor(H), Q.setScissorTest(L), ue)) {
            let Pe = ae.get(w.texture);
            D.framebufferTexture2D(D.FRAMEBUFFER, D.COLOR_ATTACHMENT0, D.TEXTURE_CUBE_MAP_POSITIVE_X + z, Pe.__webglTexture, X);
          } else if (Me) {
            let Pe = ae.get(w.texture),
              Ge = z || 0;
            D.framebufferTextureLayer(D.FRAMEBUFFER, D.COLOR_ATTACHMENT0, Pe.__webglTexture, X || 0, Ge);
          }
          x = -1;
        }),
        (this.readRenderTargetPixels = function (w, z, X, q, B, ue, Me) {
          if (!(w && w.isWebGLRenderTarget)) {
            console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
            return;
          }
          let Ie = ae.get(w).__webglFramebuffer;
          if ((w.isWebGLCubeRenderTarget && Me !== void 0 && (Ie = Ie[Me]), Ie)) {
            Q.bindFramebuffer(D.FRAMEBUFFER, Ie);
            try {
              let Pe = w.texture,
                Ge = Pe.format,
                qe = Pe.type;
              if (!Be.textureFormatReadable(Ge)) {
                console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");
                return;
              }
              if (!Be.textureTypeReadable(qe)) {
                console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");
                return;
              }
              z >= 0 && z <= w.width - q && X >= 0 && X <= w.height - B && D.readPixels(z, X, q, B, Ce.convert(Ge), Ce.convert(qe), ue);
            } finally {
              let Pe = I !== null ? ae.get(I).__webglFramebuffer : null;
              Q.bindFramebuffer(D.FRAMEBUFFER, Pe);
            }
          }
        }),
        (this.readRenderTargetPixelsAsync = async function (w, z, X, q, B, ue, Me) {
          if (!(w && w.isWebGLRenderTarget)) throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
          let Ie = ae.get(w).__webglFramebuffer;
          if ((w.isWebGLCubeRenderTarget && Me !== void 0 && (Ie = Ie[Me]), Ie)) {
            let Pe = w.texture,
              Ge = Pe.format,
              qe = Pe.type;
            if (!Be.textureFormatReadable(Ge))
              throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");
            if (!Be.textureTypeReadable(qe))
              throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");
            if (z >= 0 && z <= w.width - q && X >= 0 && X <= w.height - B) {
              Q.bindFramebuffer(D.FRAMEBUFFER, Ie);
              let Le = D.createBuffer();
              (D.bindBuffer(D.PIXEL_PACK_BUFFER, Le),
                D.bufferData(D.PIXEL_PACK_BUFFER, ue.byteLength, D.STREAM_READ),
                D.readPixels(z, X, q, B, Ce.convert(Ge), Ce.convert(qe), 0));
              let je = I !== null ? ae.get(I).__webglFramebuffer : null;
              Q.bindFramebuffer(D.FRAMEBUFFER, je);
              let ut = D.fenceSync(D.SYNC_GPU_COMMANDS_COMPLETE, 0);
              return (
                D.flush(),
                await dd(D, ut, 4),
                D.bindBuffer(D.PIXEL_PACK_BUFFER, Le),
                D.getBufferSubData(D.PIXEL_PACK_BUFFER, 0, ue),
                D.deleteBuffer(Le),
                D.deleteSync(ut),
                ue
              );
            } else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.");
          }
        }),
        (this.copyFramebufferToTexture = function (w, z = null, X = 0) {
          w.isTexture !== !0 && (us("WebGLRenderer: copyFramebufferToTexture function signature has changed."), (z = arguments[0] || null), (w = arguments[1]));
          let q = Math.pow(2, -X),
            B = Math.floor(w.image.width * q),
            ue = Math.floor(w.image.height * q),
            Me = z !== null ? z.x : 0,
            Ie = z !== null ? z.y : 0;
          (T.setTexture2D(w, 0), D.copyTexSubImage2D(D.TEXTURE_2D, X, 0, 0, Me, Ie, B, ue), Q.unbindTexture());
        }),
        (this.copyTextureToTexture = function (w, z, X = null, q = null, B = 0) {
          w.isTexture !== !0 &&
            (us("WebGLRenderer: copyTextureToTexture function signature has changed."),
            (q = arguments[0] || null),
            (w = arguments[1]),
            (z = arguments[2]),
            (B = arguments[3] || 0),
            (X = null));
          let ue,
            Me,
            Ie,
            Pe,
            Ge,
            qe,
            Le,
            je,
            ut,
            mt = w.isCompressedTexture ? w.mipmaps[B] : w.image;
          (X !== null
            ? ((ue = X.max.x - X.min.x),
              (Me = X.max.y - X.min.y),
              (Ie = X.isBox3 ? X.max.z - X.min.z : 1),
              (Pe = X.min.x),
              (Ge = X.min.y),
              (qe = X.isBox3 ? X.min.z : 0))
            : ((ue = mt.width), (Me = mt.height), (Ie = mt.depth || 1), (Pe = 0), (Ge = 0), (qe = 0)),
            q !== null ? ((Le = q.x), (je = q.y), (ut = q.z)) : ((Le = 0), (je = 0), (ut = 0)));
          let tn = Ce.convert(z.format),
            nt = Ce.convert(z.type),
            De;
          (z.isData3DTexture
            ? (T.setTexture3D(z, 0), (De = D.TEXTURE_3D))
            : z.isDataArrayTexture || z.isCompressedArrayTexture
              ? (T.setTexture2DArray(z, 0), (De = D.TEXTURE_2D_ARRAY))
              : (T.setTexture2D(z, 0), (De = D.TEXTURE_2D)),
            D.pixelStorei(D.UNPACK_FLIP_Y_WEBGL, z.flipY),
            D.pixelStorei(D.UNPACK_PREMULTIPLY_ALPHA_WEBGL, z.premultiplyAlpha),
            D.pixelStorei(D.UNPACK_ALIGNMENT, z.unpackAlignment));
          let Xn = D.getParameter(D.UNPACK_ROW_LENGTH),
            it = D.getParameter(D.UNPACK_IMAGE_HEIGHT),
            bn = D.getParameter(D.UNPACK_SKIP_PIXELS),
            sr = D.getParameter(D.UNPACK_SKIP_ROWS),
            on = D.getParameter(D.UNPACK_SKIP_IMAGES);
          (D.pixelStorei(D.UNPACK_ROW_LENGTH, mt.width),
            D.pixelStorei(D.UNPACK_IMAGE_HEIGHT, mt.height),
            D.pixelStorei(D.UNPACK_SKIP_PIXELS, Pe),
            D.pixelStorei(D.UNPACK_SKIP_ROWS, Ge),
            D.pixelStorei(D.UNPACK_SKIP_IMAGES, qe));
          let es = w.isDataArrayTexture || w.isData3DTexture,
            gt = z.isDataArrayTexture || z.isData3DTexture;
          if (w.isRenderTargetTexture || w.isDepthTexture) {
            let Dn = ae.get(w),
              ts = ae.get(z),
              gn = ae.get(Dn.__renderTarget),
              ui = ae.get(ts.__renderTarget);
            (Q.bindFramebuffer(D.READ_FRAMEBUFFER, gn.__webglFramebuffer), Q.bindFramebuffer(D.DRAW_FRAMEBUFFER, ui.__webglFramebuffer));
            for (let fi = 0; fi < Ie; fi++)
              (es && D.framebufferTextureLayer(D.READ_FRAMEBUFFER, D.COLOR_ATTACHMENT0, ae.get(w).__webglTexture, B, qe + fi),
                w.isDepthTexture
                  ? (gt && D.framebufferTextureLayer(D.DRAW_FRAMEBUFFER, D.COLOR_ATTACHMENT0, ae.get(z).__webglTexture, B, ut + fi),
                    D.blitFramebuffer(Pe, Ge, ue, Me, Le, je, ue, Me, D.DEPTH_BUFFER_BIT, D.NEAREST))
                  : gt
                    ? D.copyTexSubImage3D(De, B, Le, je, ut + fi, Pe, Ge, ue, Me)
                    : D.copyTexSubImage2D(De, B, Le, je, ut + fi, Pe, Ge, ue, Me));
            (Q.bindFramebuffer(D.READ_FRAMEBUFFER, null), Q.bindFramebuffer(D.DRAW_FRAMEBUFFER, null));
          } else
            gt
              ? w.isDataTexture || w.isData3DTexture
                ? D.texSubImage3D(De, B, Le, je, ut, ue, Me, Ie, tn, nt, mt.data)
                : z.isCompressedArrayTexture
                  ? D.compressedTexSubImage3D(De, B, Le, je, ut, ue, Me, Ie, tn, mt.data)
                  : D.texSubImage3D(De, B, Le, je, ut, ue, Me, Ie, tn, nt, mt)
              : w.isDataTexture
                ? D.texSubImage2D(D.TEXTURE_2D, B, Le, je, ue, Me, tn, nt, mt.data)
                : w.isCompressedTexture
                  ? D.compressedTexSubImage2D(D.TEXTURE_2D, B, Le, je, mt.width, mt.height, tn, mt.data)
                  : D.texSubImage2D(D.TEXTURE_2D, B, Le, je, ue, Me, tn, nt, mt);
          (D.pixelStorei(D.UNPACK_ROW_LENGTH, Xn),
            D.pixelStorei(D.UNPACK_IMAGE_HEIGHT, it),
            D.pixelStorei(D.UNPACK_SKIP_PIXELS, bn),
            D.pixelStorei(D.UNPACK_SKIP_ROWS, sr),
            D.pixelStorei(D.UNPACK_SKIP_IMAGES, on),
            B === 0 && z.generateMipmaps && D.generateMipmap(De),
            Q.unbindTexture());
        }),
        (this.copyTextureToTexture3D = function (w, z, X = null, q = null, B = 0) {
          return (
            w.isTexture !== !0 &&
              (us("WebGLRenderer: copyTextureToTexture3D function signature has changed."),
              (X = arguments[0] || null),
              (q = arguments[1] || null),
              (w = arguments[2]),
              (z = arguments[3]),
              (B = arguments[4] || 0)),
            us('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),
            this.copyTextureToTexture(w, z, X, q, B)
          );
        }),
        (this.initRenderTarget = function (w) {
          ae.get(w).__webglFramebuffer === void 0 && T.setupRenderTarget(w);
        }),
        (this.initTexture = function (w) {
          (w.isCubeTexture
            ? T.setTextureCube(w, 0)
            : w.isData3DTexture
              ? T.setTexture3D(w, 0)
              : w.isDataArrayTexture || w.isCompressedArrayTexture
                ? T.setTexture2DArray(w, 0)
                : T.setTexture2D(w, 0),
            Q.unbindTexture());
        }),
        (this.resetState = function () {
          ((E = 0), (A = 0), (I = null), Q.reset(), ke.reset());
        }),
        typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this })));
    }
    get coordinateSystem() {
      return ni;
    }
    get outputColorSpace() {
      return this._outputColorSpace;
    }
    set outputColorSpace(e) {
      this._outputColorSpace = e;
      let t = this.getContext();
      ((t.drawingBufferColorspace = Je._getDrawingBufferColorSpace(e)), (t.unpackColorSpace = Je._getUnpackColorSpace()));
    }
  };
  var Sa = class extends In {
    constructor() {
      (super(),
        (this.isScene = !0),
        (this.type = "Scene"),
        (this.background = null),
        (this.environment = null),
        (this.fog = null),
        (this.backgroundBlurriness = 0),
        (this.backgroundIntensity = 1),
        (this.backgroundRotation = new ai()),
        (this.environmentIntensity = 1),
        (this.environmentRotation = new ai()),
        (this.overrideMaterial = null),
        typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this })));
    }
    copy(e, t) {
      return (
        super.copy(e, t),
        e.background !== null && (this.background = e.background.clone()),
        e.environment !== null && (this.environment = e.environment.clone()),
        e.fog !== null && (this.fog = e.fog.clone()),
        (this.backgroundBlurriness = e.backgroundBlurriness),
        (this.backgroundIntensity = e.backgroundIntensity),
        this.backgroundRotation.copy(e.backgroundRotation),
        (this.environmentIntensity = e.environmentIntensity),
        this.environmentRotation.copy(e.environmentRotation),
        e.overrideMaterial !== null && (this.overrideMaterial = e.overrideMaterial.clone()),
        (this.matrixAutoUpdate = e.matrixAutoUpdate),
        this
      );
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return (
        this.fog !== null && (t.object.fog = this.fog.toJSON()),
        this.backgroundBlurriness > 0 && (t.object.backgroundBlurriness = this.backgroundBlurriness),
        this.backgroundIntensity !== 1 && (t.object.backgroundIntensity = this.backgroundIntensity),
        (t.object.backgroundRotation = this.backgroundRotation.toArray()),
        this.environmentIntensity !== 1 && (t.object.environmentIntensity = this.environmentIntensity),
        (t.object.environmentRotation = this.environmentRotation.toArray()),
        t
      );
    }
  };
  var Ai = class extends hn {
    constructor(e, t, i, r = 1) {
      (super(e, t, i), (this.isInstancedBufferAttribute = !0), (this.meshPerAttribute = r));
    }
    copy(e) {
      return (super.copy(e), (this.meshPerAttribute = e.meshPerAttribute), this);
    }
    toJSON() {
      let e = super.toJSON();
      return ((e.meshPerAttribute = this.meshPerAttribute), (e.isInstancedBufferAttribute = !0), e);
    }
  };
  var Ul = class {
    constructor() {
      ((this.type = "Curve"), (this.arcLengthDivisions = 200));
    }
    getPoint() {
      return (console.warn("THREE.Curve: .getPoint() not implemented."), null);
    }
    getPointAt(e, t) {
      let i = this.getUtoTmapping(e);
      return this.getPoint(i, t);
    }
    getPoints(e = 5) {
      let t = [];
      for (let i = 0; i <= e; i++) t.push(this.getPoint(i / e));
      return t;
    }
    getSpacedPoints(e = 5) {
      let t = [];
      for (let i = 0; i <= e; i++) t.push(this.getPointAt(i / e));
      return t;
    }
    getLength() {
      let e = this.getLengths();
      return e[e.length - 1];
    }
    getLengths(e = this.arcLengthDivisions) {
      if (this.cacheArcLengths && this.cacheArcLengths.length === e + 1 && !this.needsUpdate) return this.cacheArcLengths;
      this.needsUpdate = !1;
      let t = [],
        i,
        r = this.getPoint(0),
        s = 0;
      t.push(0);
      for (let a = 1; a <= e; a++) ((i = this.getPoint(a / e)), (s += i.distanceTo(r)), t.push(s), (r = i));
      return ((this.cacheArcLengths = t), t);
    }
    updateArcLengths() {
      ((this.needsUpdate = !0), this.getLengths());
    }
    getUtoTmapping(e, t) {
      let i = this.getLengths(),
        r = 0,
        s = i.length,
        a;
      t ? (a = t) : (a = e * i[s - 1]);
      let o = 0,
        l = s - 1,
        c;
      for (; o <= l; )
        if (((r = Math.floor(o + (l - o) / 2)), (c = i[r] - a), c < 0)) o = r + 1;
        else if (c > 0) l = r - 1;
        else {
          l = r;
          break;
        }
      if (((r = l), i[r] === a)) return r / (s - 1);
      let h = i[r],
        d = i[r + 1] - h,
        m = (a - h) / d;
      return (r + m) / (s - 1);
    }
    getTangent(e, t) {
      let r = e - 1e-4,
        s = e + 1e-4;
      (r < 0 && (r = 0), s > 1 && (s = 1));
      let a = this.getPoint(r),
        o = this.getPoint(s),
        l = t || (a.isVector2 ? new st() : new G());
      return (l.copy(o).sub(a).normalize(), l);
    }
    getTangentAt(e, t) {
      let i = this.getUtoTmapping(e);
      return this.getTangent(i, t);
    }
    computeFrenetFrames(e, t) {
      let i = new G(),
        r = [],
        s = [],
        a = [],
        o = new G(),
        l = new Et();
      for (let m = 0; m <= e; m++) {
        let g = m / e;
        r[m] = this.getTangentAt(g, new G());
      }
      ((s[0] = new G()), (a[0] = new G()));
      let c = Number.MAX_VALUE,
        h = Math.abs(r[0].x),
        f = Math.abs(r[0].y),
        d = Math.abs(r[0].z);
      (h <= c && ((c = h), i.set(1, 0, 0)),
        f <= c && ((c = f), i.set(0, 1, 0)),
        d <= c && i.set(0, 0, 1),
        o.crossVectors(r[0], i).normalize(),
        s[0].crossVectors(r[0], o),
        a[0].crossVectors(r[0], s[0]));
      for (let m = 1; m <= e; m++) {
        if (((s[m] = s[m - 1].clone()), (a[m] = a[m - 1].clone()), o.crossVectors(r[m - 1], r[m]), o.length() > Number.EPSILON)) {
          o.normalize();
          let g = Math.acos(kt(r[m - 1].dot(r[m]), -1, 1));
          s[m].applyMatrix4(l.makeRotationAxis(o, g));
        }
        a[m].crossVectors(r[m], s[m]);
      }
      if (t === !0) {
        let m = Math.acos(kt(s[0].dot(s[e]), -1, 1));
        ((m /= e), r[0].dot(o.crossVectors(s[0], s[e])) > 0 && (m = -m));
        for (let g = 1; g <= e; g++) (s[g].applyMatrix4(l.makeRotationAxis(r[g], m * g)), a[g].crossVectors(r[g], s[g]));
      }
      return { tangents: r, normals: s, binormals: a };
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      return ((this.arcLengthDivisions = e.arcLengthDivisions), this);
    }
    toJSON() {
      let e = { metadata: { version: 4.6, type: "Curve", generator: "Curve.toJSON" } };
      return ((e.arcLengthDivisions = this.arcLengthDivisions), (e.type = this.type), e);
    }
    fromJSON(e) {
      return ((this.arcLengthDivisions = e.arcLengthDivisions), this);
    }
  };
  function jl() {
    let n = 0,
      e = 0,
      t = 0,
      i = 0;
    function r(s, a, o, l) {
      ((n = s), (e = o), (t = -3 * s + 3 * a - 2 * o - l), (i = 2 * s - 2 * a + o + l));
    }
    return {
      initCatmullRom: function (s, a, o, l, c) {
        r(a, o, c * (o - s), c * (l - a));
      },
      initNonuniformCatmullRom: function (s, a, o, l, c, h, f) {
        let d = (a - s) / c - (o - s) / (c + h) + (o - a) / h,
          m = (o - a) / h - (l - a) / (h + f) + (l - o) / f;
        ((d *= h), (m *= h), r(a, o, d, m));
      },
      calc: function (s) {
        let a = s * s,
          o = a * s;
        return n + e * s + t * a + i * o;
      },
    };
  }
  var ea = new G(),
    To = new jl(),
    Ao = new jl(),
    Eo = new jl(),
    xs = class extends Ul {
      constructor(e = [], t = !1, i = "centripetal", r = 0.5) {
        (super(),
          (this.isCatmullRomCurve3 = !0),
          (this.type = "CatmullRomCurve3"),
          (this.points = e),
          (this.closed = t),
          (this.curveType = i),
          (this.tension = r));
      }
      getPoint(e, t = new G()) {
        let i = t,
          r = this.points,
          s = r.length,
          a = (s - (this.closed ? 0 : 1)) * e,
          o = Math.floor(a),
          l = a - o;
        this.closed ? (o += o > 0 ? 0 : (Math.floor(Math.abs(o) / s) + 1) * s) : l === 0 && o === s - 1 && ((o = s - 2), (l = 1));
        let c, h;
        this.closed || o > 0 ? (c = r[(o - 1) % s]) : (ea.subVectors(r[0], r[1]).add(r[0]), (c = ea));
        let f = r[o % s],
          d = r[(o + 1) % s];
        if (
          (this.closed || o + 2 < s ? (h = r[(o + 2) % s]) : (ea.subVectors(r[s - 1], r[s - 2]).add(r[s - 1]), (h = ea)),
          this.curveType === "centripetal" || this.curveType === "chordal")
        ) {
          let m = this.curveType === "chordal" ? 0.5 : 0.25,
            g = Math.pow(c.distanceToSquared(f), m),
            v = Math.pow(f.distanceToSquared(d), m),
            p = Math.pow(d.distanceToSquared(h), m);
          (v < 1e-4 && (v = 1),
            g < 1e-4 && (g = v),
            p < 1e-4 && (p = v),
            To.initNonuniformCatmullRom(c.x, f.x, d.x, h.x, g, v, p),
            Ao.initNonuniformCatmullRom(c.y, f.y, d.y, h.y, g, v, p),
            Eo.initNonuniformCatmullRom(c.z, f.z, d.z, h.z, g, v, p));
        } else
          this.curveType === "catmullrom" &&
            (To.initCatmullRom(c.x, f.x, d.x, h.x, this.tension),
            Ao.initCatmullRom(c.y, f.y, d.y, h.y, this.tension),
            Eo.initCatmullRom(c.z, f.z, d.z, h.z, this.tension));
        return (i.set(To.calc(l), Ao.calc(l), Eo.calc(l)), i);
      }
      copy(e) {
        (super.copy(e), (this.points = []));
        for (let t = 0, i = e.points.length; t < i; t++) {
          let r = e.points[t];
          this.points.push(r.clone());
        }
        return ((this.closed = e.closed), (this.curveType = e.curveType), (this.tension = e.tension), this);
      }
      toJSON() {
        let e = super.toJSON();
        e.points = [];
        for (let t = 0, i = this.points.length; t < i; t++) {
          let r = this.points[t];
          e.points.push(r.toArray());
        }
        return ((e.closed = this.closed), (e.curveType = this.curveType), (e.tension = this.tension), e);
      }
      fromJSON(e) {
        (super.fromJSON(e), (this.points = []));
        for (let t = 0, i = e.points.length; t < i; t++) {
          let r = e.points[t];
          this.points.push(new G().fromArray(r));
        }
        return ((this.closed = e.closed), (this.curveType = e.curveType), (this.tension = e.tension), this);
      }
    };
  function ta(n, e, t) {
    return !n || (!t && n.constructor === e) ? n : typeof e.BYTES_PER_ELEMENT == "number" ? new e(n) : Array.prototype.slice.call(n);
  }
  function cv(n) {
    return ArrayBuffer.isView(n) && !(n instanceof DataView);
  }
  var Ur = class {
      constructor(e, t, i, r) {
        ((this.parameterPositions = e),
          (this._cachedIndex = 0),
          (this.resultBuffer = r !== void 0 ? r : new t.constructor(i)),
          (this.sampleValues = t),
          (this.valueSize = i),
          (this.settings = null),
          (this.DefaultSettings_ = {}));
      }
      evaluate(e) {
        let t = this.parameterPositions,
          i = this._cachedIndex,
          r = t[i],
          s = t[i - 1];
        n: {
          e: {
            let a;
            t: {
              i: if (!(e < r)) {
                for (let o = i + 2; ; ) {
                  if (r === void 0) {
                    if (e < s) break i;
                    return ((i = t.length), (this._cachedIndex = i), this.copySampleValue_(i - 1));
                  }
                  if (i === o) break;
                  if (((s = r), (r = t[++i]), e < r)) break e;
                }
                a = t.length;
                break t;
              }
              if (!(e >= s)) {
                let o = t[1];
                e < o && ((i = 2), (s = o));
                for (let l = i - 2; ; ) {
                  if (s === void 0) return ((this._cachedIndex = 0), this.copySampleValue_(0));
                  if (i === l) break;
                  if (((r = s), (s = t[--i - 1]), e >= s)) break e;
                }
                ((a = i), (i = 0));
                break t;
              }
              break n;
            }
            for (; i < a; ) {
              let o = (i + a) >>> 1;
              e < t[o] ? (a = o) : (i = o + 1);
            }
            if (((r = t[i]), (s = t[i - 1]), s === void 0)) return ((this._cachedIndex = 0), this.copySampleValue_(0));
            if (r === void 0) return ((i = t.length), (this._cachedIndex = i), this.copySampleValue_(i - 1));
          }
          ((this._cachedIndex = i), this.intervalChanged_(i, s, r));
        }
        return this.interpolate_(i, s, e, r);
      }
      getSettings_() {
        return this.settings || this.DefaultSettings_;
      }
      copySampleValue_(e) {
        let t = this.resultBuffer,
          i = this.sampleValues,
          r = this.valueSize,
          s = e * r;
        for (let a = 0; a !== r; ++a) t[a] = i[s + a];
        return t;
      }
      interpolate_() {
        throw new Error("call to abstract method");
      }
      intervalChanged_() {}
    },
    Dl = class extends Ur {
      constructor(e, t, i, r) {
        (super(e, t, i, r),
          (this._weightPrev = -0),
          (this._offsetPrev = -0),
          (this._weightNext = -0),
          (this._offsetNext = -0),
          (this.DefaultSettings_ = { endingStart: qc, endingEnd: qc }));
      }
      intervalChanged_(e, t, i) {
        let r = this.parameterPositions,
          s = e - 2,
          a = e + 1,
          o = r[s],
          l = r[a];
        if (o === void 0)
          switch (this.getSettings_().endingStart) {
            case Yc:
              ((s = e), (o = 2 * t - i));
              break;
            case Zc:
              ((s = r.length - 2), (o = t + r[s] - r[s + 1]));
              break;
            default:
              ((s = e), (o = i));
          }
        if (l === void 0)
          switch (this.getSettings_().endingEnd) {
            case Yc:
              ((a = e), (l = 2 * i - t));
              break;
            case Zc:
              ((a = 1), (l = i + r[1] - r[0]));
              break;
            default:
              ((a = e - 1), (l = t));
          }
        let c = (i - t) * 0.5,
          h = this.valueSize;
        ((this._weightPrev = c / (t - o)), (this._weightNext = c / (l - i)), (this._offsetPrev = s * h), (this._offsetNext = a * h));
      }
      interpolate_(e, t, i, r) {
        let s = this.resultBuffer,
          a = this.sampleValues,
          o = this.valueSize,
          l = e * o,
          c = l - o,
          h = this._offsetPrev,
          f = this._offsetNext,
          d = this._weightPrev,
          m = this._weightNext,
          g = (i - t) / (r - t),
          v = g * g,
          p = v * g,
          u = -d * p + 2 * d * v - d * g,
          S = (1 + d) * p + (-1.5 - 2 * d) * v + (-0.5 + d) * g + 1,
          b = (-1 - m) * p + (1.5 + m) * v + 0.5 * g,
          y = m * p - m * v;
        for (let P = 0; P !== o; ++P) s[P] = u * a[h + P] + S * a[c + P] + b * a[l + P] + y * a[f + P];
        return s;
      }
    },
    Nl = class extends Ur {
      constructor(e, t, i, r) {
        super(e, t, i, r);
      }
      interpolate_(e, t, i, r) {
        let s = this.resultBuffer,
          a = this.sampleValues,
          o = this.valueSize,
          l = e * o,
          c = l - o,
          h = (i - t) / (r - t),
          f = 1 - h;
        for (let d = 0; d !== o; ++d) s[d] = a[c + d] * f + a[l + d] * h;
        return s;
      }
    },
    Fl = class extends Ur {
      constructor(e, t, i, r) {
        super(e, t, i, r);
      }
      interpolate_(e) {
        return this.copySampleValue_(e - 1);
      }
    },
    Pn = class {
      constructor(e, t, i, r) {
        if (e === void 0) throw new Error("THREE.KeyframeTrack: track name is undefined");
        if (t === void 0 || t.length === 0) throw new Error("THREE.KeyframeTrack: no keyframes in track named " + e);
        ((this.name = e),
          (this.times = ta(t, this.TimeBufferType)),
          (this.values = ta(i, this.ValueBufferType)),
          this.setInterpolation(r || this.DefaultInterpolation));
      }
      static toJSON(e) {
        let t = e.constructor,
          i;
        if (t.toJSON !== this.toJSON) i = t.toJSON(e);
        else {
          i = { name: e.name, times: ta(e.times, Array), values: ta(e.values, Array) };
          let r = e.getInterpolation();
          r !== e.DefaultInterpolation && (i.interpolation = r);
        }
        return ((i.type = e.ValueTypeName), i);
      }
      InterpolantFactoryMethodDiscrete(e) {
        return new Fl(this.times, this.values, this.getValueSize(), e);
      }
      InterpolantFactoryMethodLinear(e) {
        return new Nl(this.times, this.values, this.getValueSize(), e);
      }
      InterpolantFactoryMethodSmooth(e) {
        return new Dl(this.times, this.values, this.getValueSize(), e);
      }
      setInterpolation(e) {
        let t;
        switch (e) {
          case la:
            t = this.InterpolantFactoryMethodDiscrete;
            break;
          case dl:
            t = this.InterpolantFactoryMethodLinear;
            break;
          case $a:
            t = this.InterpolantFactoryMethodSmooth;
            break;
        }
        if (t === void 0) {
          let i = "unsupported interpolation for " + this.ValueTypeName + " keyframe track named " + this.name;
          if (this.createInterpolant === void 0)
            if (e !== this.DefaultInterpolation) this.setInterpolation(this.DefaultInterpolation);
            else throw new Error(i);
          return (console.warn("THREE.KeyframeTrack:", i), this);
        }
        return ((this.createInterpolant = t), this);
      }
      getInterpolation() {
        switch (this.createInterpolant) {
          case this.InterpolantFactoryMethodDiscrete:
            return la;
          case this.InterpolantFactoryMethodLinear:
            return dl;
          case this.InterpolantFactoryMethodSmooth:
            return $a;
        }
      }
      getValueSize() {
        return this.values.length / this.times.length;
      }
      shift(e) {
        if (e !== 0) {
          let t = this.times;
          for (let i = 0, r = t.length; i !== r; ++i) t[i] += e;
        }
        return this;
      }
      scale(e) {
        if (e !== 1) {
          let t = this.times;
          for (let i = 0, r = t.length; i !== r; ++i) t[i] *= e;
        }
        return this;
      }
      trim(e, t) {
        let i = this.times,
          r = i.length,
          s = 0,
          a = r - 1;
        for (; s !== r && i[s] < e; ) ++s;
        for (; a !== -1 && i[a] > t; ) --a;
        if ((++a, s !== 0 || a !== r)) {
          s >= a && ((a = Math.max(a, 1)), (s = a - 1));
          let o = this.getValueSize();
          ((this.times = i.slice(s, a)), (this.values = this.values.slice(s * o, a * o)));
        }
        return this;
      }
      validate() {
        let e = !0,
          t = this.getValueSize();
        t - Math.floor(t) !== 0 && (console.error("THREE.KeyframeTrack: Invalid value size in track.", this), (e = !1));
        let i = this.times,
          r = this.values,
          s = i.length;
        s === 0 && (console.error("THREE.KeyframeTrack: Track is empty.", this), (e = !1));
        let a = null;
        for (let o = 0; o !== s; o++) {
          let l = i[o];
          if (typeof l == "number" && isNaN(l)) {
            (console.error("THREE.KeyframeTrack: Time is not a valid number.", this, o, l), (e = !1));
            break;
          }
          if (a !== null && a > l) {
            (console.error("THREE.KeyframeTrack: Out of order keys.", this, o, l, a), (e = !1));
            break;
          }
          a = l;
        }
        if (r !== void 0 && cv(r))
          for (let o = 0, l = r.length; o !== l; ++o) {
            let c = r[o];
            if (isNaN(c)) {
              (console.error("THREE.KeyframeTrack: Value is not a valid number.", this, o, c), (e = !1));
              break;
            }
          }
        return e;
      }
      optimize() {
        let e = this.times.slice(),
          t = this.values.slice(),
          i = this.getValueSize(),
          r = this.getInterpolation() === $a,
          s = e.length - 1,
          a = 1;
        for (let o = 1; o < s; ++o) {
          let l = !1,
            c = e[o],
            h = e[o + 1];
          if (c !== h && (o !== 1 || c !== e[0]))
            if (r) l = !0;
            else {
              let f = o * i,
                d = f - i,
                m = f + i;
              for (let g = 0; g !== i; ++g) {
                let v = t[f + g];
                if (v !== t[d + g] || v !== t[m + g]) {
                  l = !0;
                  break;
                }
              }
            }
          if (l) {
            if (o !== a) {
              e[a] = e[o];
              let f = o * i,
                d = a * i;
              for (let m = 0; m !== i; ++m) t[d + m] = t[f + m];
            }
            ++a;
          }
        }
        if (s > 0) {
          e[a] = e[s];
          for (let o = s * i, l = a * i, c = 0; c !== i; ++c) t[l + c] = t[o + c];
          ++a;
        }
        return (a !== e.length ? ((this.times = e.slice(0, a)), (this.values = t.slice(0, a * i))) : ((this.times = e), (this.values = t)), this);
      }
      clone() {
        let e = this.times.slice(),
          t = this.values.slice(),
          i = this.constructor,
          r = new i(this.name, e, t);
        return ((r.createInterpolant = this.createInterpolant), r);
      }
    };
  Pn.prototype.TimeBufferType = Float32Array;
  Pn.prototype.ValueBufferType = Float32Array;
  Pn.prototype.DefaultInterpolation = dl;
  var Zi = class extends Pn {
    constructor(e, t, i) {
      super(e, t, i);
    }
  };
  Zi.prototype.ValueTypeName = "bool";
  Zi.prototype.ValueBufferType = Array;
  Zi.prototype.DefaultInterpolation = la;
  Zi.prototype.InterpolantFactoryMethodLinear = void 0;
  Zi.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Ol = class extends Pn {};
  Ol.prototype.ValueTypeName = "color";
  var zl = class extends Pn {};
  zl.prototype.ValueTypeName = "number";
  var Bl = class extends Ur {
      constructor(e, t, i, r) {
        super(e, t, i, r);
      }
      interpolate_(e, t, i, r) {
        let s = this.resultBuffer,
          a = this.sampleValues,
          o = this.valueSize,
          l = (i - t) / (r - t),
          c = e * o;
        for (let h = c + o; c !== h; c += 4) wi.slerpFlat(s, 0, a, c - o, a, c, l);
        return s;
      }
    },
    ba = class extends Pn {
      InterpolantFactoryMethodLinear(e) {
        return new Bl(this.times, this.values, this.getValueSize(), e);
      }
    };
  ba.prototype.ValueTypeName = "quaternion";
  ba.prototype.InterpolantFactoryMethodSmooth = void 0;
  var $i = class extends Pn {
    constructor(e, t, i) {
      super(e, t, i);
    }
  };
  $i.prototype.ValueTypeName = "string";
  $i.prototype.ValueBufferType = Array;
  $i.prototype.DefaultInterpolation = la;
  $i.prototype.InterpolantFactoryMethodLinear = void 0;
  $i.prototype.InterpolantFactoryMethodSmooth = void 0;
  var kl = class extends Pn {};
  kl.prototype.ValueTypeName = "vector";
  var Hh = {
      enabled: !1,
      files: {},
      add: function (n, e) {
        this.enabled !== !1 && (this.files[n] = e);
      },
      get: function (n) {
        if (this.enabled !== !1) return this.files[n];
      },
      remove: function (n) {
        delete this.files[n];
      },
      clear: function () {
        this.files = {};
      },
    },
    Vl = class {
      constructor(e, t, i) {
        let r = this,
          s = !1,
          a = 0,
          o = 0,
          l,
          c = [];
        ((this.onStart = void 0),
          (this.onLoad = e),
          (this.onProgress = t),
          (this.onError = i),
          (this.itemStart = function (h) {
            (o++, s === !1 && r.onStart !== void 0 && r.onStart(h, a, o), (s = !0));
          }),
          (this.itemEnd = function (h) {
            (a++, r.onProgress !== void 0 && r.onProgress(h, a, o), a === o && ((s = !1), r.onLoad !== void 0 && r.onLoad()));
          }),
          (this.itemError = function (h) {
            r.onError !== void 0 && r.onError(h);
          }),
          (this.resolveURL = function (h) {
            return l ? l(h) : h;
          }),
          (this.setURLModifier = function (h) {
            return ((l = h), this);
          }),
          (this.addHandler = function (h, f) {
            return (c.push(h, f), this);
          }),
          (this.removeHandler = function (h) {
            let f = c.indexOf(h);
            return (f !== -1 && c.splice(f, 2), this);
          }),
          (this.getHandler = function (h) {
            for (let f = 0, d = c.length; f < d; f += 2) {
              let m = c[f],
                g = c[f + 1];
              if ((m.global && (m.lastIndex = 0), m.test(h))) return g;
            }
            return null;
          }));
      }
    },
    hv = new Vl(),
    _s = class {
      constructor(e) {
        ((this.manager = e !== void 0 ? e : hv),
          (this.crossOrigin = "anonymous"),
          (this.withCredentials = !1),
          (this.path = ""),
          (this.resourcePath = ""),
          (this.requestHeader = {}));
      }
      load() {}
      loadAsync(e, t) {
        let i = this;
        return new Promise(function (r, s) {
          i.load(e, r, t, s);
        });
      }
      parse() {}
      setCrossOrigin(e) {
        return ((this.crossOrigin = e), this);
      }
      setWithCredentials(e) {
        return ((this.withCredentials = e), this);
      }
      setPath(e) {
        return ((this.path = e), this);
      }
      setResourcePath(e) {
        return ((this.resourcePath = e), this);
      }
      setRequestHeader(e) {
        return ((this.requestHeader = e), this);
      }
    };
  _s.DEFAULT_MATERIAL_NAME = "__DEFAULT";
  var Hl = class extends _s {
    constructor(e) {
      super(e);
    }
    load(e, t, i, r) {
      (this.path !== void 0 && (e = this.path + e), (e = this.manager.resolveURL(e)));
      let s = this,
        a = Hh.get(e);
      if (a !== void 0)
        return (
          s.manager.itemStart(e),
          setTimeout(function () {
            (t && t(a), s.manager.itemEnd(e));
          }, 0),
          a
        );
      let o = ms("img");
      function l() {
        (h(), Hh.add(e, this), t && t(this), s.manager.itemEnd(e));
      }
      function c(f) {
        (h(), r && r(f), s.manager.itemError(e), s.manager.itemEnd(e));
      }
      function h() {
        (o.removeEventListener("load", l, !1), o.removeEventListener("error", c, !1));
      }
      return (
        o.addEventListener("load", l, !1),
        o.addEventListener("error", c, !1),
        e.slice(0, 5) !== "data:" && this.crossOrigin !== void 0 && (o.crossOrigin = this.crossOrigin),
        s.manager.itemStart(e),
        (o.src = e),
        o
      );
    }
  };
  var ys = class extends _s {
    constructor(e) {
      super(e);
    }
    load(e, t, i, r) {
      let s = new un(),
        a = new Hl(this.manager);
      return (
        a.setCrossOrigin(this.crossOrigin),
        a.setPath(this.path),
        a.load(
          e,
          function (o) {
            ((s.image = o), (s.needsUpdate = !0), t !== void 0 && t(s));
          },
          i,
          r,
        ),
        s
      );
    }
  };
  var Ei = class extends Ti {
    constructor() {
      (super(), (this.isInstancedBufferGeometry = !0), (this.type = "InstancedBufferGeometry"), (this.instanceCount = 1 / 0));
    }
    copy(e) {
      return (super.copy(e), (this.instanceCount = e.instanceCount), this);
    }
    toJSON() {
      let e = super.toJSON();
      return ((e.instanceCount = this.instanceCount), (e.isInstancedBufferGeometry = !0), e);
    }
  };
  var Ql = "\\[\\]\\.:\\/",
    uv = new RegExp("[" + Ql + "]", "g"),
    ec = "[^" + Ql + "]",
    fv = "[^" + Ql.replace("\\.", "") + "]",
    dv = /((?:WC+[\/:])*)/.source.replace("WC", ec),
    pv = /(WCOD+)?/.source.replace("WCOD", fv),
    mv = /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", ec),
    gv = /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", ec),
    vv = new RegExp("^" + dv + pv + mv + gv + "$"),
    xv = ["material", "materials", "bones", "map"],
    Gl = class {
      constructor(e, t, i) {
        let r = i || xt.parseTrackName(t);
        ((this._targetGroup = e), (this._bindings = e.subscribe_(t, r)));
      }
      getValue(e, t) {
        this.bind();
        let i = this._targetGroup.nCachedObjects_,
          r = this._bindings[i];
        r !== void 0 && r.getValue(e, t);
      }
      setValue(e, t) {
        let i = this._bindings;
        for (let r = this._targetGroup.nCachedObjects_, s = i.length; r !== s; ++r) i[r].setValue(e, t);
      }
      bind() {
        let e = this._bindings;
        for (let t = this._targetGroup.nCachedObjects_, i = e.length; t !== i; ++t) e[t].bind();
      }
      unbind() {
        let e = this._bindings;
        for (let t = this._targetGroup.nCachedObjects_, i = e.length; t !== i; ++t) e[t].unbind();
      }
    },
    xt = class n {
      constructor(e, t, i) {
        ((this.path = t),
          (this.parsedPath = i || n.parseTrackName(t)),
          (this.node = n.findNode(e, this.parsedPath.nodeName)),
          (this.rootNode = e),
          (this.getValue = this._getValue_unbound),
          (this.setValue = this._setValue_unbound));
      }
      static create(e, t, i) {
        return e && e.isAnimationObjectGroup ? new n.Composite(e, t, i) : new n(e, t, i);
      }
      static sanitizeNodeName(e) {
        return e.replace(/\s/g, "_").replace(uv, "");
      }
      static parseTrackName(e) {
        let t = vv.exec(e);
        if (t === null) throw new Error("PropertyBinding: Cannot parse trackName: " + e);
        let i = { nodeName: t[2], objectName: t[3], objectIndex: t[4], propertyName: t[5], propertyIndex: t[6] },
          r = i.nodeName && i.nodeName.lastIndexOf(".");
        if (r !== void 0 && r !== -1) {
          let s = i.nodeName.substring(r + 1);
          xv.indexOf(s) !== -1 && ((i.nodeName = i.nodeName.substring(0, r)), (i.objectName = s));
        }
        if (i.propertyName === null || i.propertyName.length === 0) throw new Error("PropertyBinding: can not parse propertyName from trackName: " + e);
        return i;
      }
      static findNode(e, t) {
        if (t === void 0 || t === "" || t === "." || t === -1 || t === e.name || t === e.uuid) return e;
        if (e.skeleton) {
          let i = e.skeleton.getBoneByName(t);
          if (i !== void 0) return i;
        }
        if (e.children) {
          let i = function (s) {
              for (let a = 0; a < s.length; a++) {
                let o = s[a];
                if (o.name === t || o.uuid === t) return o;
                let l = i(o.children);
                if (l) return l;
              }
              return null;
            },
            r = i(e.children);
          if (r) return r;
        }
        return null;
      }
      _getValue_unavailable() {}
      _setValue_unavailable() {}
      _getValue_direct(e, t) {
        e[t] = this.targetObject[this.propertyName];
      }
      _getValue_array(e, t) {
        let i = this.resolvedProperty;
        for (let r = 0, s = i.length; r !== s; ++r) e[t++] = i[r];
      }
      _getValue_arrayElement(e, t) {
        e[t] = this.resolvedProperty[this.propertyIndex];
      }
      _getValue_toArray(e, t) {
        this.resolvedProperty.toArray(e, t);
      }
      _setValue_direct(e, t) {
        this.targetObject[this.propertyName] = e[t];
      }
      _setValue_direct_setNeedsUpdate(e, t) {
        ((this.targetObject[this.propertyName] = e[t]), (this.targetObject.needsUpdate = !0));
      }
      _setValue_direct_setMatrixWorldNeedsUpdate(e, t) {
        ((this.targetObject[this.propertyName] = e[t]), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _setValue_array(e, t) {
        let i = this.resolvedProperty;
        for (let r = 0, s = i.length; r !== s; ++r) i[r] = e[t++];
      }
      _setValue_array_setNeedsUpdate(e, t) {
        let i = this.resolvedProperty;
        for (let r = 0, s = i.length; r !== s; ++r) i[r] = e[t++];
        this.targetObject.needsUpdate = !0;
      }
      _setValue_array_setMatrixWorldNeedsUpdate(e, t) {
        let i = this.resolvedProperty;
        for (let r = 0, s = i.length; r !== s; ++r) i[r] = e[t++];
        this.targetObject.matrixWorldNeedsUpdate = !0;
      }
      _setValue_arrayElement(e, t) {
        this.resolvedProperty[this.propertyIndex] = e[t];
      }
      _setValue_arrayElement_setNeedsUpdate(e, t) {
        ((this.resolvedProperty[this.propertyIndex] = e[t]), (this.targetObject.needsUpdate = !0));
      }
      _setValue_arrayElement_setMatrixWorldNeedsUpdate(e, t) {
        ((this.resolvedProperty[this.propertyIndex] = e[t]), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _setValue_fromArray(e, t) {
        this.resolvedProperty.fromArray(e, t);
      }
      _setValue_fromArray_setNeedsUpdate(e, t) {
        (this.resolvedProperty.fromArray(e, t), (this.targetObject.needsUpdate = !0));
      }
      _setValue_fromArray_setMatrixWorldNeedsUpdate(e, t) {
        (this.resolvedProperty.fromArray(e, t), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _getValue_unbound(e, t) {
        (this.bind(), this.getValue(e, t));
      }
      _setValue_unbound(e, t) {
        (this.bind(), this.setValue(e, t));
      }
      bind() {
        let e = this.node,
          t = this.parsedPath,
          i = t.objectName,
          r = t.propertyName,
          s = t.propertyIndex;
        if (
          (e || ((e = n.findNode(this.rootNode, t.nodeName)), (this.node = e)),
          (this.getValue = this._getValue_unavailable),
          (this.setValue = this._setValue_unavailable),
          !e)
        ) {
          console.warn("THREE.PropertyBinding: No target node found for track: " + this.path + ".");
          return;
        }
        if (i) {
          let c = t.objectIndex;
          switch (i) {
            case "materials":
              if (!e.material) {
                console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.", this);
                return;
              }
              if (!e.material.materials) {
                console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.", this);
                return;
              }
              e = e.material.materials;
              break;
            case "bones":
              if (!e.skeleton) {
                console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.", this);
                return;
              }
              e = e.skeleton.bones;
              for (let h = 0; h < e.length; h++)
                if (e[h].name === c) {
                  c = h;
                  break;
                }
              break;
            case "map":
              if ("map" in e) {
                e = e.map;
                break;
              }
              if (!e.material) {
                console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.", this);
                return;
              }
              if (!e.material.map) {
                console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.", this);
                return;
              }
              e = e.material.map;
              break;
            default:
              if (e[i] === void 0) {
                console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.", this);
                return;
              }
              e = e[i];
          }
          if (c !== void 0) {
            if (e[c] === void 0) {
              console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.", this, e);
              return;
            }
            e = e[c];
          }
        }
        let a = e[r];
        if (a === void 0) {
          let c = t.nodeName;
          console.error("THREE.PropertyBinding: Trying to update property for track: " + c + "." + r + " but it wasn't found.", e);
          return;
        }
        let o = this.Versioning.None;
        ((this.targetObject = e),
          e.needsUpdate !== void 0 ? (o = this.Versioning.NeedsUpdate) : e.matrixWorldNeedsUpdate !== void 0 && (o = this.Versioning.MatrixWorldNeedsUpdate));
        let l = this.BindingType.Direct;
        if (s !== void 0) {
          if (r === "morphTargetInfluences") {
            if (!e.geometry) {
              console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.", this);
              return;
            }
            if (!e.geometry.morphAttributes) {
              console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.", this);
              return;
            }
            e.morphTargetDictionary[s] !== void 0 && (s = e.morphTargetDictionary[s]);
          }
          ((l = this.BindingType.ArrayElement), (this.resolvedProperty = a), (this.propertyIndex = s));
        } else
          a.fromArray !== void 0 && a.toArray !== void 0
            ? ((l = this.BindingType.HasFromToArray), (this.resolvedProperty = a))
            : Array.isArray(a)
              ? ((l = this.BindingType.EntireArray), (this.resolvedProperty = a))
              : (this.propertyName = r);
        ((this.getValue = this.GetterByBindingType[l]), (this.setValue = this.SetterByBindingTypeAndVersioning[l][o]));
      }
      unbind() {
        ((this.node = null), (this.getValue = this._getValue_unbound), (this.setValue = this._setValue_unbound));
      }
    };
  xt.Composite = Gl;
  xt.prototype.BindingType = { Direct: 0, EntireArray: 1, ArrayElement: 2, HasFromToArray: 3 };
  xt.prototype.Versioning = { None: 0, NeedsUpdate: 1, MatrixWorldNeedsUpdate: 2 };
  xt.prototype.GetterByBindingType = [
    xt.prototype._getValue_direct,
    xt.prototype._getValue_array,
    xt.prototype._getValue_arrayElement,
    xt.prototype._getValue_toArray,
  ];
  xt.prototype.SetterByBindingTypeAndVersioning = [
    [xt.prototype._setValue_direct, xt.prototype._setValue_direct_setNeedsUpdate, xt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],
    [xt.prototype._setValue_array, xt.prototype._setValue_array_setNeedsUpdate, xt.prototype._setValue_array_setMatrixWorldNeedsUpdate],
    [xt.prototype._setValue_arrayElement, xt.prototype._setValue_arrayElement_setNeedsUpdate, xt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],
    [xt.prototype._setValue_fromArray, xt.prototype._setValue_fromArray_setNeedsUpdate, xt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate],
  ];
  var ix = new Float32Array(1);
  var wa = class {
    constructor(e = 1, t = 0, i = 0) {
      return ((this.radius = e), (this.phi = t), (this.theta = i), this);
    }
    set(e, t, i) {
      return ((this.radius = e), (this.phi = t), (this.theta = i), this);
    }
    copy(e) {
      return ((this.radius = e.radius), (this.phi = e.phi), (this.theta = e.theta), this);
    }
    makeSafe() {
      return ((this.phi = Math.max(1e-6, Math.min(Math.PI - 1e-6, this.phi))), this);
    }
    setFromVector3(e) {
      return this.setFromCartesianCoords(e.x, e.y, e.z);
    }
    setFromCartesianCoords(e, t, i) {
      return (
        (this.radius = Math.sqrt(e * e + t * t + i * i)),
        this.radius === 0 ? ((this.theta = 0), (this.phi = 0)) : ((this.theta = Math.atan2(e, i)), (this.phi = Math.acos(kt(t / this.radius, -1, 1)))),
        this
      );
    }
    clone() {
      return new this.constructor().copy(this);
    }
  };
  typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: { revision: Wl } }));
  typeof window < "u" && (window.__THREE__ ? console.warn("WARNING: Multiple instances of Three.js being imported.") : (window.__THREE__ = Wl));
  function uu(n, e) {
    let i = wn * 15,
      r = new Ei(),
      s = new oi(2, 2);
    ((r.index = s.index), r.setAttribute("position", s.attributes.position));
    let a = ["before", "after", "motion"].map((v) => {
        let p = new Ai(new Float32Array(3 * i), 3).setUsage(Nr);
        return (r.setAttribute(v, p), p);
      }),
      o = new Vt({
        uniforms: e,
        depthWrite: !1,
        transparent: !0,
        blending: oa,
        side: jt,
        vertexShader: `
 attribute vec3 before,after,motion;
 uniform float time,style,power,life;
 uniform vec2 lens;
 varying vec3 dye;varying float transverse;varying float gain;
 void main(){
 vec4 a=projectionMatrix*viewMatrix*vec4(before,1.),b=projectionMatrix*viewMatrix*vec4(after,1.);
 float q=position.y*.5+.5,age=(time-motion.z)/life;
 gl_Position=mix(a,b,q);
 if(age>1.||age<0.||min(a.w,b.w)<.1||motion.z<0.){gl_Position=vec4(0.,0.,3.,1.);return;}
 vec2 delta=(b.xy/b.w-a.xy/a.w)*lens;
 float tilt=motion.x,turn=min(1.,abs(tilt)*.79),alarm=motion.y;
 vec2 ortho=vec2(-delta.y,delta.x)/max(.000001,length(delta));
 gl_Position.xy+=ortho*position.x*clamp(a.w*.00165,.022,.21)*(.63+turn*.75+alarm*.7)/lens;
 vec3 ice=mix(vec3(.016,.16,.68),vec3(.11,.96,.93),.5+.5*sin(tilt*2.8));
 vec3 dusk=mix(vec3(.19,.035,.61),vec3(.97,.078,.32),turn);
 dye=style<1.5?mix(ice,vec3(1.,.92,.68),pow(turn,3.)):mix(dusk,vec3(1.,.61,.062),alarm);
 transverse=position.x;
 gain=power*(.22+turn*.36+alarm*.41)*pow(max(0.,1.-age),1.4);
 }`,
        fragmentShader: `varying vec3 dye;varying float transverse,gain;
 void main(){float v=abs(transverse);gl_FragColor=vec4(dye*(.21*exp(-2.*v)+.79*exp(-22.*v*v))*gain,1.);}`,
      }),
      l = new Ft(r, o);
    ((l.frustumCulled = !1), (l.visible = !1), (l.renderOrder = 2), n.add(l));
    let c = 0,
      h = 0,
      f = new Float32Array(wn * 3),
      d = -1,
      m = 0,
      g = null;
    return function (v, p, u) {
      if (
        ((!p || g !== v || v.t < d || v.n !== m) && ((l.visible = !1), (h = c = 0), (d = -1), (m = v.n), (g = v), !p)) ||
        ((l.visible = u && h > 0), v.t - d < 0.092)
      )
        return;
      let S = v.n,
        b = c * S;
      for (let y = 0; y < S; y++) {
        let P = y * 3,
          E = v.x[y],
          A = v.y[y],
          I = v.z[y];
        (d >= 0 &&
          (a[0].setXYZ(b + y, f[P], f[P + 1], f[P + 2]), a[1].setXYZ(b + y, E, A, I), a[2].setXYZ(b + y, v.bank[y], v.alarm[y], v.rest[y] ? -10 : v.t)),
          (f[P] = E),
          (f[P + 1] = A),
          (f[P + 2] = I));
      }
      if (d >= 0) {
        for (let y of a) (y.clearUpdateRanges(), y.addUpdateRange(b * 3, S * 3), (y.needsUpdate = !0));
        ((c = (c + 1) % 15), (h = Math.min(15, h + 1)), (r.instanceCount = S * h));
      }
      d = v.t;
    };
  }
  var Or = "x y z u v w phase bank glide alarm rest seed land ax ay az".split(" "),
    fu = "legacy soie n air t tick hour dusk hold auto arrival rng coh align sep speed k".split(" ");
  function Ji(n, e = {}) {
    let t = n.n;
    (!e.a || e.a.length < t * Or.length) && (e.a = new Float32Array(Or.length * Math.ceil(t / 500) * 500));
    for (let r = 0; r < Or.length; r++) e.a.set(n[Or[r]].subarray(0, t), r * t);
    for (let r of fu) e[r] = n[r];
    let i = t;
    for (let r = 0; r < t; r++) i += n.count[r];
    (!e.links || e.links.length < i) && (e.links = new Uint16Array(Math.ceil(i / 1024) * 1024));
    for (let r = 0, s = 0; r < t; r++) {
      let a = (e.links[s++] = n.count[r]);
      for (let o = 0; o < a; o++) e.links[s++] = n.ids[24 * r + o];
    }
    return ((e.fal = structuredClone(n.fal)), (e.center = n.center.slice()), (e.forces = structuredClone(n.forces)), e);
  }
  function Ca(n, e, t) {
    t = Math.max(0, Math.min(e.length - 1, t));
    let i = e[Math.floor(t)],
      r = e[Math.ceil(t)],
      s = t % 1;
    i.n !== r.n && ((i = s < 0.5 ? i : r), (r = i), (s = 0));
    let a = i.n,
      o = s > 0.5 ? r : i;
    for (let l of fu) n[l] = o[l];
    n.t = i.t + (r.t - i.t) * s;
    for (let l = 0; l < Or.length; l++) {
      let c = Or[l],
        h = n[c],
        f = l * a;
      if (!s || c === "rest" || c === "land" || c === "seed") h.set(o.a.subarray(f, f + a));
      else for (let d = 0; d < a; d++) h[d] = i.a[f + d] + (r.a[f + d] - i.a[f + d]) * s;
    }
    ((n.center = i.center.map((l, c) => l + (r.center[c] - l) * s)), (n.fal = structuredClone(o.fal)));
    for (let l of ["x", "y", "z", "u", "v", "w", "bank", "phase", "fold", "fan"]) n.fal[l] = i.fal[l] + (r.fal[l] - i.fal[l]) * s;
    ((n.forces = structuredClone(o.forces)), n.resetGrid());
    for (let l = 0, c = 0; l < a; l++) {
      let h = (n.count[l] = o.links[c++]);
      for (let f = 0; f < h; f++) n.ids[24 * l + f] = o.links[c++];
    }
  }
  function ws(n, e) {
    (e === 90 && ((n.fal.mode = 1), ns(n, 29, 2.4, -10)), n.step());
  }
  function tc(n) {
    return { state: Ji(n), sea: n.sea, ids: n.ids.slice(0, 24 * n.n), count: n.count.slice(0, n.n), legacy: n.legacy };
  }
  function Ra(n) {
    let e = qn(n.sea);
    return (
      Ca(e, [n.state], 0),
      e.ids.set(n.ids),
      e.count.set(n.count),
      (e.legacy = n.legacy),
      (e.used = new Uint16Array(24 * 9e3)),
      (e.numUsed = new Uint8Array(9e3)),
      e
    );
  }
  function mu(n) {
    let e = qn(n === 2);
    for (let s = 0; s < [68, 133, 126][n]; s++) n === 2 ? ws(e, s) : e.step();
    let t = -1 / 0,
      i = 0,
      r = new Uint16Array(e.n);
    for (let s = 0; s < e.n; s++) for (let a = 0; a < e.count[s]; a++) r[e.ids[s * 24 + a]]++;
    for (let s = 0; s < e.n; s++)
      if (!e.rest[s]) {
        let a = Math.hypot(e.x[s] - e.center[0], e.y[s] - e.center[1], e.z[s] - e.center[2]),
          o = Math.abs(e.bank[s]),
          l = Math.hypot(e.x[s] - e.fal.x, e.y[s] - e.fal.y, e.z[s] - e.fal.z),
          c = 0;
        for (let f = 0; f < e.count[s]; f++) {
          let d = e.ids[s * 24 + f];
          c += Math.hypot(e.x[s] - e.x[d], e.y[s] - e.y[d], e.z[s] - e.z[d]);
        }
        let h = [a + o * 4 - r[s] * 0.32, -c * 4 + o * 8 + r[s] * 0.45, -l + o * 3 + r[s] * 0.32][n];
        h > t && ((t = h), (i = s));
      }
    return { start: tc(e), id: i };
  }
  var gu = "x y z u v w phase bank glide rest".split(" ");
  function du(n) {
    let e = n.n,
      t = new Float32Array(e * 10);
    for (let i = 0; i < 10; i++) t.set(n[gu[i]].subarray(0, e), i * e);
    return { a: t, n: e, t: n.t, air: n.air, center: n.center.slice(), fal: structuredClone(n.fal), hour: n.hour, dusk: n.dusk };
  }
  function vu(n, e) {
    for (let t = 0; t < 10; t++) n[gu[t]].set(e.a.subarray(t * e.n, (t + 1) * e.n));
    for (let t of ["n", "t", "air", "center", "fal", "hour", "dusk"]) n[t] = e[t];
  }
  function pu(n, e) {
    return Array.from(n.used.subarray(24 * e, 24 * e + n.numUsed[e]));
  }
  function xu(n, e, t, i = () => {}) {
    let r = Ra(n),
      s = Ra(n);
    ((s.subject = e), (s.left = t), (s.held = 0));
    let a = r.n,
      o = Math.min(180, Math.floor(74e4 / a)),
      l = new Array(9e3),
      c = new Uint8Array(9e3),
      h = [],
      f = 0,
      d = 0,
      m = 0,
      g = 0,
      v = !0,
      p = -1,
      u = 0;
    for (let S = 0; S <= o; S++) {
      if (S) {
        if ((r.numUsed.fill(0), s.numUsed.fill(0), (s.sameCenter = r.center.slice()), r.step(), (s.sameFal = r.fal), s.step(), r.n !== s.n))
          throw Error("Effectifs incompatibles");
        v &&= r.fal.x === s.fal.x && r.fal.y === s.fal.y && r.fal.z === s.fal.z;
      }
      let b = r.n,
        y = new Float32Array(b),
        P = new Float32Array(b),
        E = [];
      for (let A = 0; A < b; A++) {
        m++;
        let I = r.x[A] - s.x[A],
          x = r.y[A] - s.y[A],
          M = r.z[A] - s.z[A],
          R = r.u[A],
          H = r.v[A],
          L = r.w[A],
          W = s.u[A],
          $ = s.v[A],
          O = s.w[A];
        if ((!t && r.phase[A] !== s.phase[A] && u++, !I && !x && !M && R === W && H === $ && L === O)) continue;
        let te = Math.sqrt(I * I + x * x + M * M),
          k = (Math.atan2(Math.hypot(H * O - L * $, L * W - R * O, R * $ - H * W), R * W + H * $ + L * O) * 180) / Math.PI;
        if (((y[A] = te), (P[A] = k), (f = Math.max(f, te)), (d = Math.max(d, k)), p < 0 && (p = S), !l[A])) {
          let ne = pu(r, A),
            ee = pu(s, A),
            C = [...new Set(ne.concat(ee))].filter((he) => c[he]);
          ((l[A] = { t: S, left: ne, right: ee, prior: C, dist: te, deg: k }), E.push(A));
        }
      }
      for (let A of E) c[A] = 1;
      ((g += E.length), h.push({ A: du(r), B: du(s), diff: y, angle: P }), S % 9 === 0 && i(S / o));
    }
    return {
      history: h,
      steps: o,
      first: l,
      id: e,
      delay: t,
      checks: m,
      maxD: f,
      maxR: d,
      phaseError: u,
      changed: g,
      sameHawk: v,
      held: s.held,
      firstStep: p,
      sea: r.sea,
    };
  }
  var Gt = Uint8Array,
    fn = Uint16Array,
    oc = Int32Array,
    lc = new Gt([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0]),
    cc = new Gt([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 0, 0]),
    _u = new Gt([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
    Tu = function (n, e) {
      for (var t = new fn(31), i = 0; i < 31; ++i) t[i] = e += 1 << n[i - 1];
      for (var r = new oc(t[30]), i = 1; i < 30; ++i) for (var s = t[i]; s < t[i + 1]; ++s) r[s] = ((s - t[i]) << 5) | i;
      return { b: t, r };
    },
    Au = Tu(lc, 2),
    _v = Au.b,
    ic = Au.r;
  ((_v[28] = 258), (ic[258] = 28));
  var Eu = Tu(cc, 0),
    dx = Eu.b,
    yu = Eu.r,
    rc = new fn(32768);
  for (et = 0; et < 32768; ++et)
    ((li = ((et & 43690) >> 1) | ((et & 21845) << 1)),
      (li = ((li & 52428) >> 2) | ((li & 13107) << 2)),
      (li = ((li & 61680) >> 4) | ((li & 3855) << 4)),
      (rc[et] = (((li & 65280) >> 8) | ((li & 255) << 8)) >> 1));
  var li,
    et,
    Es = function (n, e, t) {
      for (var i = n.length, r = 0, s = new fn(e); r < i; ++r) n[r] && ++s[n[r] - 1];
      var a = new fn(e);
      for (r = 1; r < e; ++r) a[r] = (a[r - 1] + s[r - 1]) << 1;
      var o;
      if (t) {
        o = new fn(1 << e);
        var l = 15 - e;
        for (r = 0; r < i; ++r)
          if (n[r]) for (var c = (r << 4) | n[r], h = e - n[r], f = a[n[r] - 1]++ << h, d = f | ((1 << h) - 1); f <= d; ++f) o[rc[f] >> l] = c;
      } else for (o = new fn(i), r = 0; r < i; ++r) n[r] && (o[r] = rc[a[n[r] - 1]++] >> (15 - n[r]));
      return o;
    },
    Ki = new Gt(288);
  for (et = 0; et < 144; ++et) Ki[et] = 8;
  var et;
  for (et = 144; et < 256; ++et) Ki[et] = 9;
  var et;
  for (et = 256; et < 280; ++et) Ki[et] = 7;
  var et;
  for (et = 280; et < 288; ++et) Ki[et] = 8;
  var et,
    Ia = new Gt(32);
  for (et = 0; et < 32; ++et) Ia[et] = 5;
  var et,
    yv = Es(Ki, 9, 0);
  var Mv = Es(Ia, 5, 0);
  var Cu = function (n) {
      return ((n + 7) / 8) | 0;
    },
    Ru = function (n, e, t) {
      return ((e == null || e < 0) && (e = 0), (t == null || t > n.length) && (t = n.length), new Gt(n.subarray(e, t)));
    };
  var Sv = [
      "unexpected EOF",
      "invalid block type",
      "invalid length/literal",
      "invalid distance",
      "stream finished",
      "no stream handler",
      ,
      "no callback",
      "invalid UTF-8 data",
      "extra field too long",
      "date not in range 1980-2099",
      "filename too long",
      "stream finishing",
      "invalid zip data",
    ],
    Pa = function (n, e, t) {
      var i = new Error(e || Sv[n]);
      if (((i.code = n), Error.captureStackTrace && Error.captureStackTrace(i, Pa), !t)) throw i;
      return i;
    };
  var ci = function (n, e, t) {
      t <<= e & 7;
      var i = (e / 8) | 0;
      ((n[i] |= t), (n[i + 1] |= t >> 8));
    },
    Ts = function (n, e, t) {
      t <<= e & 7;
      var i = (e / 8) | 0;
      ((n[i] |= t), (n[i + 1] |= t >> 8), (n[i + 2] |= t >> 16));
    },
    nc = function (n, e) {
      for (var t = [], i = 0; i < n.length; ++i) n[i] && t.push({ s: i, f: n[i] });
      var r = t.length,
        s = t.slice();
      if (!r) return { t: Pu, l: 0 };
      if (r == 1) {
        var a = new Gt(t[0].s + 1);
        return ((a[t[0].s] = 1), { t: a, l: 1 });
      }
      (t.sort(function (P, E) {
        return P.f - E.f;
      }),
        t.push({ s: -1, f: 25001 }));
      var o = t[0],
        l = t[1],
        c = 0,
        h = 1,
        f = 2;
      for (t[0] = { s: -1, f: o.f + l.f, l: o, r: l }; h != r - 1; )
        ((o = t[t[c].f < t[f].f ? c++ : f++]), (l = t[c != h && t[c].f < t[f].f ? c++ : f++]), (t[h++] = { s: -1, f: o.f + l.f, l: o, r: l }));
      for (var d = s[0].s, i = 1; i < r; ++i) s[i].s > d && (d = s[i].s);
      var m = new fn(d + 1),
        g = sc(t[h - 1], m, 0);
      if (g > e) {
        var i = 0,
          v = 0,
          p = g - e,
          u = 1 << p;
        for (
          s.sort(function (E, A) {
            return m[A.s] - m[E.s] || E.f - A.f;
          });
          i < r;
          ++i
        ) {
          var S = s[i].s;
          if (m[S] > e) ((v += u - (1 << (g - m[S]))), (m[S] = e));
          else break;
        }
        for (v >>= p; v > 0; ) {
          var b = s[i].s;
          m[b] < e ? (v -= 1 << (e - m[b]++ - 1)) : ++i;
        }
        for (; i >= 0 && v; --i) {
          var y = s[i].s;
          m[y] == e && (--m[y], ++v);
        }
        g = e;
      }
      return { t: new Gt(m), l: g };
    },
    sc = function (n, e, t) {
      return n.s == -1 ? Math.max(sc(n.l, e, t + 1), sc(n.r, e, t + 1)) : (e[n.s] = t);
    },
    Mu = function (n) {
      for (var e = n.length; e && !n[--e]; );
      for (
        var t = new fn(++e),
          i = 0,
          r = n[0],
          s = 1,
          a = function (l) {
            t[i++] = l;
          },
          o = 1;
        o <= e;
        ++o
      )
        if (n[o] == r && o != e) ++s;
        else {
          if (!r && s > 2) {
            for (; s > 138; s -= 138) a(32754);
            s > 2 && (a(s > 10 ? ((s - 11) << 5) | 28690 : ((s - 3) << 5) | 12305), (s = 0));
          } else if (s > 3) {
            for (a(r), --s; s > 6; s -= 6) a(8304);
            s > 2 && (a(((s - 3) << 5) | 8208), (s = 0));
          }
          for (; s--; ) a(r);
          ((s = 1), (r = n[o]));
        }
      return { c: t.subarray(0, i), n: e };
    },
    As = function (n, e) {
      for (var t = 0, i = 0; i < e.length; ++i) t += n[i] * e[i];
      return t;
    },
    Iu = function (n, e, t) {
      var i = t.length,
        r = Cu(e + 2);
      ((n[r] = i & 255), (n[r + 1] = i >> 8), (n[r + 2] = n[r] ^ 255), (n[r + 3] = n[r + 1] ^ 255));
      for (var s = 0; s < i; ++s) n[r + s + 4] = t[s];
      return (r + 4 + i) * 8;
    },
    Su = function (n, e, t, i, r, s, a, o, l, c, h) {
      (ci(e, h++, t), ++r[256]);
      for (
        var f = nc(r, 15), d = f.t, m = f.l, g = nc(s, 15), v = g.t, p = g.l, u = Mu(d), S = u.c, b = u.n, y = Mu(v), P = y.c, E = y.n, A = new fn(19), I = 0;
        I < S.length;
        ++I
      )
        ++A[S[I] & 31];
      for (var I = 0; I < P.length; ++I) ++A[P[I] & 31];
      for (var x = nc(A, 7), M = x.t, R = x.l, H = 19; H > 4 && !M[_u[H - 1]]; --H);
      var L = (c + 5) << 3,
        W = As(r, Ki) + As(s, Ia) + a,
        $ = As(r, d) + As(s, v) + a + 14 + 3 * H + As(A, M) + 2 * A[16] + 3 * A[17] + 7 * A[18];
      if (l >= 0 && L <= W && L <= $) return Iu(e, h, n.subarray(l, l + c));
      var O, te, k, ne;
      if ((ci(e, h, 1 + ($ < W)), (h += 2), $ < W)) {
        ((O = Es(d, m, 0)), (te = d), (k = Es(v, p, 0)), (ne = v));
        var ee = Es(M, R, 0);
        (ci(e, h, b - 257), ci(e, h + 5, E - 1), ci(e, h + 10, H - 4), (h += 14));
        for (var I = 0; I < H; ++I) ci(e, h + 3 * I, M[_u[I]]);
        h += 3 * H;
        for (var C = [S, P], he = 0; he < 2; ++he)
          for (var we = C[he], I = 0; I < we.length; ++I) {
            var V = we[I] & 31;
            (ci(e, h, ee[V]), (h += M[V]), V > 15 && (ci(e, h, (we[I] >> 5) & 127), (h += we[I] >> 12)));
          }
      } else ((O = yv), (te = Ki), (k = Mv), (ne = Ia));
      for (var I = 0; I < o; ++I) {
        var j = i[I];
        if (j > 255) {
          var V = (j >> 18) & 31;
          (Ts(e, h, O[V + 257]), (h += te[V + 257]), V > 7 && (ci(e, h, (j >> 23) & 31), (h += lc[V])));
          var pe = j & 31;
          (Ts(e, h, k[pe]), (h += ne[pe]), pe > 3 && (Ts(e, h, (j >> 5) & 8191), (h += cc[pe])));
        } else (Ts(e, h, O[j]), (h += te[j]));
      }
      return (Ts(e, h, O[256]), h + te[256]);
    },
    bv = new oc([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]),
    Pu = new Gt(0),
    wv = function (n, e, t, i, r, s) {
      var a = s.z || n.length,
        o = new Gt(i + a + 5 * (1 + Math.ceil(a / 7e3)) + r),
        l = o.subarray(i, o.length - r),
        c = s.l,
        h = (s.r || 0) & 7;
      if (e) {
        h && (l[0] = s.r >> 3);
        for (
          var f = bv[e - 1],
            d = f >> 13,
            m = f & 8191,
            g = (1 << t) - 1,
            v = s.p || new fn(32768),
            p = s.h || new fn(g + 1),
            u = Math.ceil(t / 3),
            S = 2 * u,
            b = function (D) {
              return (n[D] ^ (n[D + 1] << u) ^ (n[D + 2] << S)) & g;
            },
            y = new oc(25e3),
            P = new fn(288),
            E = new fn(32),
            A = 0,
            I = 0,
            x = s.i || 0,
            M = 0,
            R = s.w || 0,
            H = 0;
          x + 2 < a;
          ++x
        ) {
          var L = b(x),
            W = x & 32767,
            $ = p[L];
          if (((v[W] = $), (p[L] = W), R <= x)) {
            var O = a - x;
            if ((A > 7e3 || M > 24576) && (O > 423 || !c)) {
              ((h = Su(n, l, 0, y, P, E, I, M, H, x - H, h)), (M = A = I = 0), (H = x));
              for (var te = 0; te < 286; ++te) P[te] = 0;
              for (var te = 0; te < 30; ++te) E[te] = 0;
            }
            var k = 2,
              ne = 0,
              ee = m,
              C = (W - $) & 32767;
            if (O > 2 && L == b(x - C))
              for (var he = Math.min(d, O) - 1, we = Math.min(32767, x), V = Math.min(258, O); C <= we && --ee && W != $; ) {
                if (n[x + k] == n[x + k - C]) {
                  for (var j = 0; j < V && n[x + j] == n[x + j - C]; ++j);
                  if (j > k) {
                    if (((k = j), (ne = C), j > he)) break;
                    for (var pe = Math.min(C, j - 2), ce = 0, te = 0; te < pe; ++te) {
                      var Te = (x - C + te) & 32767,
                        Ae = v[Te],
                        Re = (Te - Ae) & 32767;
                      Re > ce && ((ce = Re), ($ = Te));
                    }
                  }
                }
                ((W = $), ($ = v[W]), (C += (W - $) & 32767));
              }
            if (ne) {
              y[M++] = 268435456 | (ic[k] << 18) | yu[ne];
              var He = ic[k] & 31,
                Fe = yu[ne] & 31;
              ((I += lc[He] + cc[Fe]), ++P[257 + He], ++E[Fe], (R = x + k), ++A);
            } else ((y[M++] = n[x]), ++P[n[x]]);
          }
        }
        for (x = Math.max(x, R); x < a; ++x) ((y[M++] = n[x]), ++P[n[x]]);
        ((h = Su(n, l, c, y, P, E, I, M, H, x - H, h)), c || ((s.r = (h & 7) | (l[(h / 8) | 0] << 3)), (h -= 7), (s.h = p), (s.p = v), (s.i = x), (s.w = R)));
      } else {
        for (var x = s.w || 0; x < a + c; x += 65535) {
          var We = x + 65535;
          (We >= a && ((l[(h / 8) | 0] = c), (We = a)), (h = Iu(l, h + 1, n.subarray(x, We))));
        }
        s.i = a;
      }
      return Ru(o, 0, i + Cu(h) + r);
    },
    Tv = (function () {
      for (var n = new Int32Array(256), e = 0; e < 256; ++e) {
        for (var t = e, i = 9; --i; ) t = (t & 1 && -306674912) ^ (t >>> 1);
        n[e] = t;
      }
      return n;
    })(),
    Av = function () {
      var n = -1;
      return {
        p: function (e) {
          for (var t = n, i = 0; i < e.length; ++i) t = Tv[(t & 255) ^ e[i]] ^ (t >>> 8);
          n = t;
        },
        d: function () {
          return ~n;
        },
      };
    };
  var Ev = function (n, e, t, i, r) {
      if (!r && ((r = { l: 1 }), e.dictionary)) {
        var s = e.dictionary.subarray(-32768),
          a = new Gt(s.length + n.length);
        (a.set(s), a.set(n, s.length), (n = a), (r.w = s.length));
      }
      return wv(
        n,
        e.level == null ? 6 : e.level,
        e.mem == null ? (r.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(n.length))) * 1.5) : 20) : 12 + e.mem,
        t,
        i,
        r,
      );
    },
    Lu = function (n, e) {
      var t = {};
      for (var i in n) t[i] = n[i];
      for (var i in e) t[i] = e[i];
      return t;
    };
  var Ht = function (n, e, t) {
    for (; t; ++e) ((n[e] = t), (t >>>= 8));
  };
  function Cv(n, e) {
    return Ev(n, e || {}, 0, 0);
  }
  var Uu = function (n, e, t, i) {
      for (var r in n) {
        var s = n[r],
          a = e + r,
          o = i;
        (Array.isArray(s) && ((o = Lu(i, s[1])), (s = s[0])), s instanceof Gt ? (t[a] = [s, o]) : ((t[(a += "/")] = [new Gt(0), o]), Uu(s, a, t, i)));
      }
    },
    bu = typeof TextEncoder < "u" && new TextEncoder(),
    Rv = typeof TextDecoder < "u" && new TextDecoder(),
    Iv = 0;
  try {
    (Rv.decode(Pu, { stream: !0 }), (Iv = 1));
  } catch {}
  function zr(n, e) {
    if (e) {
      for (var t = new Gt(n.length), i = 0; i < n.length; ++i) t[i] = n.charCodeAt(i);
      return t;
    }
    if (bu) return bu.encode(n);
    for (
      var r = n.length,
        s = new Gt(n.length + (n.length >> 1)),
        a = 0,
        o = function (h) {
          s[a++] = h;
        },
        i = 0;
      i < r;
      ++i
    ) {
      if (a + 5 > s.length) {
        var l = new Gt(a + 8 + ((r - i) << 1));
        (l.set(s), (s = l));
      }
      var c = n.charCodeAt(i);
      c < 128 || e
        ? o(c)
        : c < 2048
          ? (o(192 | (c >> 6)), o(128 | (c & 63)))
          : c > 55295 && c < 57344
            ? ((c = (65536 + (c & 1047552)) | (n.charCodeAt(++i) & 1023)),
              o(240 | (c >> 18)),
              o(128 | ((c >> 12) & 63)),
              o(128 | ((c >> 6) & 63)),
              o(128 | (c & 63)))
            : (o(224 | (c >> 12)), o(128 | ((c >> 6) & 63)), o(128 | (c & 63)));
    }
    return Ru(s, 0, a);
  }
  var ac = function (n) {
      var e = 0;
      if (n)
        for (var t in n) {
          var i = n[t].length;
          (i > 65535 && Pa(9), (e += i + 4));
        }
      return e;
    },
    wu = function (n, e, t, i, r, s, a, o) {
      var l = i.length,
        c = t.extra,
        h = o && o.length,
        f = ac(c);
      (Ht(n, e, a != null ? 33639248 : 67324752),
        (e += 4),
        a != null && ((n[e++] = 20), (n[e++] = t.os)),
        (n[e] = 20),
        (e += 2),
        (n[e++] = (t.flag << 1) | (s < 0 && 8)),
        (n[e++] = r && 8),
        (n[e++] = t.compression & 255),
        (n[e++] = t.compression >> 8));
      var d = new Date(t.mtime == null ? Date.now() : t.mtime),
        m = d.getFullYear() - 1980;
      if (
        ((m < 0 || m > 119) && Pa(10),
        Ht(n, e, (m << 25) | ((d.getMonth() + 1) << 21) | (d.getDate() << 16) | (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)),
        (e += 4),
        s != -1 && (Ht(n, e, t.crc), Ht(n, e + 4, s < 0 ? -s - 2 : s), Ht(n, e + 8, t.size)),
        Ht(n, e + 12, l),
        Ht(n, e + 14, f),
        (e += 16),
        a != null && (Ht(n, e, h), Ht(n, e + 6, t.attrs), Ht(n, e + 10, a), (e += 14)),
        n.set(i, e),
        (e += l),
        f)
      )
        for (var g in c) {
          var v = c[g],
            p = v.length;
          (Ht(n, e, +g), Ht(n, e + 2, p), n.set(v, e + 4), (e += 4 + p));
        }
      return (h && (n.set(o, e), (e += h)), e);
    },
    Pv = function (n, e, t, i, r) {
      (Ht(n, e, 101010256), Ht(n, e + 8, t), Ht(n, e + 10, t), Ht(n, e + 12, i), Ht(n, e + 16, r));
    };
  function Du(n, e) {
    e || (e = {});
    var t = {},
      i = [];
    Uu(n, "", t, e);
    var r = 0,
      s = 0;
    for (var a in t) {
      var o = t[a],
        l = o[0],
        c = o[1],
        h = c.level == 0 ? 0 : 8,
        f = zr(a),
        d = f.length,
        m = c.comment,
        g = m && zr(m),
        v = g && g.length,
        p = ac(c.extra);
      d > 65535 && Pa(11);
      var u = h ? Cv(l, c) : l,
        S = u.length,
        b = Av();
      (b.p(l),
        i.push(Lu(c, { size: l.length, crc: b.d(), c: u, f, m: g, u: d != a.length || (g && m.length != v), o: r, compression: h })),
        (r += 30 + d + p + S),
        (s += 76 + 2 * (d + p) + (v || 0) + S));
    }
    for (var y = new Gt(s + 22), P = r, E = s - r, A = 0; A < i.length; ++A) {
      var f = i[A];
      wu(y, f.o, f, f.f, f.u, f.c.length);
      var I = 30 + f.f.length + ac(f.extra);
      (y.set(f.c, f.o + I), wu(y, r, f, f.f, f.u, f.c.length, f.o, f.m), (r += 16 + I + (f.m ? f.m.length : 0)));
    }
    return (Pv(y, r, i.length, E, P), y);
  }
  var Nu = "/* MU */var muSin=" + window.muSin.toString() + ",muNappeY=" + window.muNappeY.toString() + ",muFoule=" + window.muFoule.toString() + ",nappe=" + MU.nappe.toString() + ",muF=new Float64Array(1944);" + `(()=>{var{sin:nt,cos:ot,hypot:He,max:We,min:st}=Math;function Xe(r){return{x:-22,y:r?21:43,z:-14,u:10,v:0,w:0,bank:0,phase:0,fold:0,fan:0,mode:0,stage:"Guet",next:6,serial:0,path:null}}function Ne(r,e,s,o){let n=r.fal;if(n.path)return!1;let a=++n.serial%3===0,f=He(e-n.x,s-n.y,o-n.z),i=We(1.45,f/24),d=e-n.x,p=o-n.z,M=He(d,p)||1;d/=M,p/=M;let x=e+(a?p*12:0),k=o-(a?d*12:0),C=We(1.65,s+1.1)+(a?9:0);return n.path={start:r.t,miss:a,duration:i,points:[[n.x,n.y,n.z],[n.x+n.u*i/3,n.y+n.v*i/3,n.z+n.w*i/3],[x-d*i*9,C+i*5,k-p*i*9],[x,C,k]],dx:d,dz:p},n.stage="Approche",!0}function Se(r,e,s){let o=1-e;return o*o*o*r[0][s]+3*o*o*e*r[1][s]+3*o*e*e*r[2][s]+e*e*e*r[3][s]}function Ye(r){let e=r.fal,s=r.t,o=r.sea?21:r.soie?78:43;if(e.mode===2&&!e.path&&s>=e.next&&r.air&&r.dusk<0){let f=(e.serial*727+111)%r.n;for(;r.rest[f]&&(f=(f+1)%r.n,!!f););Ne(r,r.x[f]+1.15*r.u[f],r.y[f],r.z[f]+1.15*r.w[f])}let n=e.u,a=e.w;if(e.path){let f=e.path,i=(s-f.start)/f.duration,d=Math.min(1,i),p=Se(f.points,d,0),M=Se(f.points,d,1),x=Se(f.points,d,2);if(i>0&&(e.u=(p-e.x)*30,e.v=(M-e.y)*30,e.w=(x-e.z)*30),e.x=p,e.y=M,e.z=x,e.fold+=((f.back?0:Math.min(1,i*3)*Math.min(1,(1-d)*5))-e.fold)*.28,e.fan+=((f.back?Math.max(0,1-i*2.7):Math.max(0,d*7-6))-e.fan)*.32,e.stage=f.back?i<.32?"Ressource":"Retour":f.miss&&i>.52?"Abandon":i>.31?"Piqu\\xE9":"Approche",i>=1)if(f.back)e.path=null,e.next=s+9+e.serial%5,e.stage="Guet";else{let{dx:k,dz:C}=f;e.path={start:s,back:!0,duration:3.7,points:[[p,M,x],[p+k*31,Math.max(1.3,M-.75),x+C*31],[p+k*29-C*25,o-4,x+C*29+k*25],[p+k*6-C*31,o,x+C*6+k*31]]}}}else{let f=He(e.x,e.z)||1,i=((r.soie?58:31)-f)*.68;e.u+=(-e.z*12/f+i*e.x/f-e.u)*.047,e.w+=(e.x*12/f+i*e.z/f-e.w)*.047,e.v+=((o+nt(s*.72)*2-e.y)*.9-e.v)*.05,e.x+=e.u/30,e.y+=e.v/30,e.z+=e.w/30}e.phase+=.74,e.bank+=(Math.atan((e.u*a-e.w*n)*.13)-e.bank)*.2}var de=9e3,N=1/30,he=(r,e,s)=>Math.max(e,Math.min(r,s)),{sin:D,cos:oe,sqrt:Q,floor:Me,abs:Ze}=Math,lt={coh:1,align:1,sep:1,speed:9,k:7};function Pe(r=!1){let e=()=>new Float32Array(de),s=e(),o=e(),n=e(),a=e(),f=e(),i=e(),d=e(),p=e(),M=e(),x=e(),k=e(),C=e(),P=e(),I=e(),W=e(),S=e(),T=e(),re=new Int32Array(65536),xe=new Int32Array(de),me=new Int32Array(de),_=new Int32Array(de*24),m=new Uint8Array(de),$=new Float32Array(24),l={sea:r,ids:_,count:m,legacy:!1,soie:+!r,fal:Xe(r),ax:d,ay:p,az:M,land:I,resetGrid:()=>m.fill(0),get rng(){return q},set rng(c){q=c},seed:W,x:s,y:o,z:n,u:a,v:f,w:i,phase:x,bank:k,glide:C,rest:S,alarm:P,n:0,air:0,t:0,hour:0,hold:!1,dusk:-1,tick:0,forces:[],center:[8,44,0],...lt,step:ue,add:ae,sleep:ie,auto:!0,arrival:16},q=75471;function F(){return q=Math.imul(q,1664525)+1013904223>>>0,q/4294967296}function ae(c,H,B=!1){for(let G=0;G<c&&l.n<de;G++){let u=l.n++,t,h,z;do t=2*F()-1,h=2*F()-1,z=2*F()-1;while(t*t+h*h+z*z>1);W[u]=F(),x[u]=F()*6.28,S[u]=C[u]=d[u]=p[u]=M[u]=P[u]=k[u]=m[u]=0,I[u]=Me(u%19/2)*2.1+F()*2.2;let y;if(B&&r)s[u]=t*31-10,n[u]=h*8+5*t,y=-.16+h*.3+t*.34,o[u]=.185,f[u]=0,S[u]=1,I[u]=u%26===0?1e6:1.75+1.4*t+W[u]*.68;else if(B){let w=u<4170?0:u<5400?1:2;s[u]=[-6,16,-42][w]+t*[35,20,7][w],n[u]=h*[11,6,3][w]+t*7+w*3,o[u]=[25,22,17][w]+z*[2.4,1.9,1.4][w]+h*5+t*(w===1?-6:6),y=-.45+.69*t+.22*h+w*.32,f[u]=3.5*oe(3*t+w*2)+z;l.soie&&(s[u]=8+68*t,n[u]=38*h,o[u]=muNappeY(s[u],n[u],200)+2.4*z*z*z,y=.35+.8*D(.03*s[u])+.02*n[u],f[u]=0)}else{let w=Math.max(1,Math.cbrt(c/120))*(l.soie?2.6:1);s[u]=H.x+t*6*w,o[u]=Math.max(7,H.y+z*2*w),n[u]=H.z+h*5*w,y=Math.atan2((l.sameCenter||l.center)[2]-H.z,(l.sameCenter||l.center)[0]-H.x)+.15*h,f[u]=z*2}T[u]=y,a[u]=oe(y)*l.speed,i[u]=D(y)*l.speed}l.air=l.n-l.rest.slice(0,l.n).reduce((G,u)=>G+u,0)}function ie(){l.dusk<0&&(l.dusk=l.t)}function se(c){let H=me[c],B=0,G=l.k,u=20;for(let t=-1;t<=1;t++)for(let h=-263;h<=263;h+=263)for(let z=-8191;z<=8191;z+=8191){let y=re[H+t+h+z&65535]-1;for(;y>=0;y=xe[y]){if(y===c)continue;let w=s[y]-s[c],ne=o[y]-o[c],ee=n[y]-n[c],X=w*w+ne*ne+ee*ee;if(X>=u)continue;let U=Math.min(B,G-1);for(;U&&$[U-1]>X;)$[U]=$[U-1],_[c*24+U]=_[c*24+U-1],U--;$[U]=X,_[c*24+U]=y,B<G&&B++,B===G&&(u=$[G-1])}}m[c]=B}function ue(){let c=l.t=l.tick++*N;if(l.sameFal?l.fal=structuredClone(l.sameFal):Ye(l),r){for(let t=0;t<l.n;t++)if(S[t]){let h=W[t],z=h*109+D(c*.63+h*7),y=D(3*c+h*67)>.23;c>I[t]&&l.dusk<0?(S[t]=0,a[t]=l.speed*.86,f[t]=3+2*h,i[t]=2*D(h*37)-1,d[t]=p[t]=M[t]=0,m[t]=0):(a[t]=oe(z)*(y?.52:.001),i[t]=D(z)*(y?.52:.001),f[t]=0,s[t]+=a[t]*N,n[t]+=i[t]*N,x[t]=c*(y?20:5)+h*27,k[t]=0,C[t]=1)}}l.hold||(l.hour=Math.min(1,l.hour+N/300),!r&&l.hour>.87&&ie()),l.auto&&l.n&&l.dusk<0&&c>l.arrival&&l.hour<.75&&(ae(35+Me(F()*65),{x:(F()<.5?-60:60)*(l.soie?1.9:1),y:(14+F()*17)*(l.soie?1.7:1),z:F()*25}),l.arrival=c+15+45*l.hour+F()*9),re.fill(0);for(let t=0;t<l.n;t++)if(!S[t]){let h=me[t]=Me(s[t]/2.25)+263*Me(o[t]/2.25)+8191*Me(n[t]/2.25)&65535;xe[t]=re[h]-1,re[h]=t+1}let H=0,B=0,G=0,u=0;l.soie&&muFoule(l,muF);for(let t=0;t<l.n;t++)if(!S[t]){((t+l.tick)%(l.soie?8:4)===0||l.tick===1)&&se(t);let h=0,z=0,y=0,w=0,ne=0,ee=0,X=0,U=0,be=0,we=0,le=P[t]*.95,Y=s[t],E=o[t],Z=n[t],ye=a[t],te=f[t],ke=i[t],fe=W[t];for(let b=0;b<m[t];b++){let g=_[t*24+b];if(g>=l.n||S[g])continue;let A=s[g]-Y,v=o[g]-E,j=n[g]-Z,R=A*A+v*v+j*j;if(R>22)continue;l.used&&(l.used[t*24+l.numUsed[t]++]=g);let O=he((R-.48)*.84,.045,1);if(h+=A*O,z+=v*O,y+=j*O,w+=a[g]-ye,ne+=f[g]-te,ee+=i[g]-ke,we++,!l.legacy&&R<.54){let J=a[g]-ye,ge=f[g]-te,ze=i[g]-ke,Be=he(-(A*J+v*ge+j*ze)/(.05+J*J+ge*ge+ze*ze),0,.14),Ge=A+Be*J,Ee=v+Be*ge,Re=j+Be*ze,Le=Ge*Ge+Ee*Ee+Re*Re;if(Le<.123){let Ve=Q(Le),De=41*(.351-Ve)/(Ve+.018);X-=Ge*De,U-=Ee*De,be-=Re*De}}if(R<.6){let J=Math.max(0,.66-Q(R))*19/(Q(R)+.03);X-=A*J,U-=v*J,be-=j*J}if(l.soie&&R<6.2){let J=(2.49-Q(R))*1.5;X-=A*J,U-=v*J,be-=j*J}le=Math.max(le,P[g]*.79)}let Ae=l.coh*(l.soie?1.3:4.2)/(we||1),ve=l.align*6.8/(we||1),K=Ae*h+ve*w+X*l.sep,L=Ae*z+ve*ne+U*l.sep,V=Ae*y+ve*ee+be*l.sep,ce=l.speed,je=Y+ye*1.35,Ce=Z+ke*1.35,Ue=Q(je*je+Ce*Ce),Je=l.soie?0:Math.max(0,Ue-29)*.46*ce/9;K-=Je*je/(Ue+.1),V-=Je*Ce/(Ue+.1);let Ke=D(.092*Y+.08*Z+c*.75)+.68*oe(E*.21-c*.53);if(K+=1.55*D(.15*Z+.7*c)+.85*oe(c*2+81*fe),V+=2.35*oe(.1*Y-.45*c)+D(61*fe+c*2),r?(L+=1.55*Ke+1.38*(3.25-E)-1.4*te+Math.max(0,1.3-E-te*.49)*8,K+=1.36*oe(c*1.6+Z*.11),V+=2.9*D(Y*.124-c*1.17)):l.soie?(nappe(Y,E,Z,ye,te,ke,c,fe,fe*57.31%1,muF),K+=muF[0],L+=muF[1]+.8*D(56*fe+c*3),V+=muF[2]):(L+=Ke*2.1+.8*D(56*fe+c*3)-.19*te+.14*(23-E),L+=Math.max(0,10-E-te)*2-Math.max(0,E+te-38)*1.5),l.fal.mode||l.fal.path){let b=l.fal,g=Y-b.x,A=E-b.y,v=Z-b.z,j=g*g+A*A+v*v;if(j<155&&j<100+54*fe){let R=Q(j)+.03,O=39*(1-R/12.5)/R;le=1,K+=g*O,L+=A*O+(r?9:3),V+=v*O}}for(let b of l.forces){let g=Y-b.x,A=E-b.y,v=Z-b.z,j=g*b.nx+A*b.ny+v*b.nz;g-=j*b.nx,A-=j*b.ny,v-=j*b.nz;let R=Q(g*g+A*A+v*v+.02),O=b.strength*Math.max(0,1-R/b.radius)*Math.max(0,1-Ze(j)/(b.radius*3));if(O!==0){le=1;let J=O/R;K+=g*J,L+=A*J,V+=v*J}}if(P[t]=le,L+=le*2*D(fe*36+c*2),r&&(l.dusk>=0&&c-l.dusk>t%11*.78||l.dusk<0&&c>21+t%13*.83&&I[t]<1e5&&c>I[t]+18&&le<.28)){if(K=-ye*1.35,V=-ke*1.35,L=5*(-Math.min(3,.45+E*.8)-te),E<.23){o[t]=.185,S[t]=1,I[t]=c+4.5+2*fe;continue}}else if(!r&&l.dusk>=0&&c-l.dusk>I[t]){let b=c-l.dusk-I[t],g=D(t*18.37)*26,A=9+9*D(t*7.6),v=1-Math.min(1,b/3),j=fe<.12&&b<6&&b>3,R=Math.hypot(g-Y,A-Z)>12&&b<14;if(K=v*K+4*(he((g-Y)*1.6,-ce,ce)-ye),V=v*V+4*(he((A-Z)*1.6,-ce,ce)-ke),L=5*((j?4:R?he((5-E)*.8,-6,2):-Math.min(7,1+E*.6))-te),E<1.6&&!j&&!R){S[t]=1;continue}}let at=Q(K*K+L*L+V*V),Fe=Math.min(1,(14+le*22+ce*.45)/(at+.001)),Ie=.18+fe*.13;d[t]+=(K*Fe-d[t])*Ie,p[t]+=(L*Fe-p[t])*Ie,M[t]+=(V*Fe-M[t])*Ie,H+=Y,B+=E,G+=Z,u++}l.air=u,u&&(l.center=[H/u,B/u,G/u]);for(let t=0;t<l.n;t++)if(!S[t]){let h=a[t]+N*d[t],z=f[t]+N*p[t],y=i[t]+N*M[t],w=W[t];if(t===l.subject&&l.left>0){let X=Q(a[t]*a[t]+f[t]*f[t]+i[t]*i[t]);if(X>.001){let U=Q(h*h+z*z+y*y)/X;h=a[t]*U,z=f[t]*U,y=i[t]*U}l.left--,l.held++}let ne=Q(h*h+z*z+y*y)+.001,ee=r&&(l.dusk>=0||c>Math.max(21+t%13*.83,I[t]+18)&&P[t]<.28)||!r&&l.dusk>=0&&c-l.dusk>I[t]?1:1+.105*(l.speed*(.97+w*.06+P[t]*.16)/ne-1);a[t]=h*ee,f[t]=z*ee,i[t]=y*ee,s[t]+=N*a[t],o[t]=Math.max(r?.221:1.3,o[t]+N*f[t]),n[t]+=N*i[t],r&&o[t]<=.23&&f[t]<0&&c<I[t]+18&&l.dusk<0&&(f[t]=.72),k[t]+=(he((y*d[t]-h*M[t])/ne*(r?.175:.105)+P[t]*.83*D(5*c+.14*s[t]),-1.23,1.23)-k[t])*.21,x[t]+=N*((r?68:39)+13*w+P[t]*10),C[t]+=(+(D(c*2.2+123*w)>(r?.97:.78)&&z<2&&P[t]<.3)-C[t])*.32}for(let t of l.forces)t.end&&(t.strength*=.918,t.x+=t.dx*N,t.y+=t.dy*N,t.z+=t.dz*N);l.forces=l.forces.filter(t=>Ze(t.strength)>.3)}return r&&(l.auto=!1,l.speed=11,l.center=[-10,3,0]),ae(r?2600:5600,null,!0),l}var pe="x y z u v w phase bank glide alarm rest seed land ax ay az".split(" "),Oe="legacy soie n air t tick hour dusk hold auto arrival rng coh align sep speed k".split(" ");function Qe(r,e={}){let s=r.n;(!e.a||e.a.length<s*pe.length)&&(e.a=new Float32Array(pe.length*Math.ceil(s/500)*500));for(let n=0;n<pe.length;n++)e.a.set(r[pe[n]].subarray(0,s),n*s);for(let n of Oe)e[n]=r[n];let o=s;for(let n=0;n<s;n++)o+=r.count[n];(!e.links||e.links.length<o)&&(e.links=new Uint16Array(Math.ceil(o/1024)*1024));for(let n=0,a=0;n<s;n++){let f=e.links[a++]=r.count[n];for(let i=0;i<f;i++)e.links[a++]=r.ids[24*n+i]}return e.fal=structuredClone(r.fal),e.center=r.center.slice(),e.forces=structuredClone(r.forces),e}function Te(r,e,s){s=Math.max(0,Math.min(e.length-1,s));let o=e[Math.floor(s)],n=e[Math.ceil(s)],a=s%1;o.n!==n.n&&(o=a<.5?o:n,n=o,a=0);let f=o.n,i=a>.5?n:o;for(let d of Oe)r[d]=i[d];r.t=o.t+(n.t-o.t)*a;for(let d=0;d<pe.length;d++){let p=pe[d],M=r[p],x=d*f;if(!a||p==="rest"||p==="land"||p==="seed")M.set(i.a.subarray(x,x+f));else for(let k=0;k<f;k++)M[k]=o.a[x+k]+(n.a[x+k]-o.a[x+k])*a}r.center=o.center.map((d,p)=>d+(n.center[p]-d)*a),r.fal=structuredClone(i.fal);for(let d of["x","y","z","u","v","w","bank","phase","fold","fan"])r.fal[d]=o.fal[d]+(n.fal[d]-o.fal[d])*a;r.forces=structuredClone(i.forces),r.resetGrid();for(let d=0,p=0;d<f;d++){let M=r.count[d]=i.links[p++];for(let x=0;x<M;x++)r.ids[24*d+x]=i.links[p++]}}function _e(r,e){e===90&&(r.fal.mode=1,Ne(r,29,2.4,-10)),r.step()}function ft(r){return{state:Qe(r),sea:r.sea,ids:r.ids.slice(0,24*r.n),count:r.count.slice(0,r.n),legacy:r.legacy}}function $e(r){let e=Pe(r.sea);return Te(e,[r.state],0),e.ids.set(r.ids),e.count.set(r.count),e.legacy=r.legacy,e.used=new Uint16Array(24*9e3),e.numUsed=new Uint8Array(9e3),e}function tt(r){let e=Pe(r===2);for(let a=0;a<[68,133,126][r];a++)r===2?_e(e,a):e.step();let s=-1/0,o=0,n=new Uint16Array(e.n);for(let a=0;a<e.n;a++)for(let f=0;f<e.count[a];f++)n[e.ids[a*24+f]]++;for(let a=0;a<e.n;a++)if(!e.rest[a]){let f=Math.hypot(e.x[a]-e.center[0],e.y[a]-e.center[1],e.z[a]-e.center[2]),i=Math.abs(e.bank[a]),d=Math.hypot(e.x[a]-e.fal.x,e.y[a]-e.fal.y,e.z[a]-e.fal.z),p=0;for(let x=0;x<e.count[a];x++){let k=e.ids[a*24+x];p+=Math.hypot(e.x[a]-e.x[k],e.y[a]-e.y[k],e.z[a]-e.z[k])}let M=[f+i*4-n[a]*.32,-p*4+i*8+n[a]*.45,-d+i*3+n[a]*.32][r];M>s&&(s=M,o=a)}return{start:ft(e),id:o}}var it="x y z u v w phase bank glide rest".split(" ");function qe(r){let e=r.n,s=new Float32Array(e*10);for(let o=0;o<10;o++)s.set(r[it[o]].subarray(0,e),o*e);return{a:s,n:e,t:r.t,air:r.air,center:r.center.slice(),fal:structuredClone(r.fal),hour:r.hour,dusk:r.dusk}}function et(r,e){return Array.from(r.used.subarray(24*e,24*e+r.numUsed[e]))}function rt(r,e,s,o=()=>{}){let n=$e(r),a=$e(r);a.subject=e,a.left=s,a.held=0;let f=n.n,i=Math.min(180,Math.floor(74e4/f)),d=new Array(9e3),p=new Uint8Array(9e3),M=[],x=0,k=0,C=0,P=0,I=!0,W=-1,S=0;for(let T=0;T<=i;T++){if(T){if(n.numUsed.fill(0),a.numUsed.fill(0),a.sameCenter=n.center.slice(),n.step(),a.sameFal=n.fal,a.step(),n.n!==a.n)throw Error("Effectifs incompatibles");I&&=n.fal.x===a.fal.x&&n.fal.y===a.fal.y&&n.fal.z===a.fal.z}let re=n.n,xe=new Float32Array(re),me=new Float32Array(re),_=[];for(let m=0;m<re;m++){C++;let $=n.x[m]-a.x[m],l=n.y[m]-a.y[m],q=n.z[m]-a.z[m],F=n.u[m],ae=n.v[m],ie=n.w[m],se=a.u[m],ue=a.v[m],c=a.w[m];if(!s&&n.phase[m]!==a.phase[m]&&S++,!$&&!l&&!q&&F===se&&ae===ue&&ie===c)continue;let H=Math.sqrt($*$+l*l+q*q),B=Math.atan2(Math.hypot(ae*c-ie*ue,ie*se-F*c,F*ue-ae*se),F*se+ae*ue+ie*c)*180/Math.PI;if(xe[m]=H,me[m]=B,x=Math.max(x,H),k=Math.max(k,B),W<0&&(W=T),!d[m]){let G=et(n,m),u=et(a,m),t=[...new Set(G.concat(u))].filter(h=>p[h]);d[m]={t:T,left:G,right:u,prior:t,dist:H,deg:B},_.push(m)}}for(let m of _)p[m]=1;P+=_.length,M.push({A:qe(n),B:qe(a),diff:xe,angle:me}),T%9===0&&o(T/i)}return{history:M,steps:i,first:d,id:e,delay:s,checks:C,maxD:x,maxR:k,phaseError:S,changed:P,sameHawk:I,held:a.held,firstStep:W,sea:n.sea}}self.onmessage=({data:r})=>{try{let{start:e,id:s,delay:o,which:n}=r;e||({start:e,id:s}=tt(n));let a=rt(e,s,o,i=>postMessage({p:i})),f=a.history.flatMap(i=>[i.A.a.buffer,i.B.a.buffer,i.diff.buffer,i.angle.buffer]);postMessage({result:a,start:e},f)}catch(e){postMessage({error:e.message})}};})();
`;
  var Se = (n) => MU.$(n) /* MU */,
    hc = G,
    zn = (n) => Math.round((n * 1e3) / 30) + " ms";
  function Fu(n, e) {
    let t = document.createElement("a");
    ((t.href = URL.createObjectURL(n)), (t.download = e), t.click(), setTimeout(() => URL.revokeObjectURL(t.href), 6e4));
  }
  function La(n, e) {
    let { a: t, n: i } = n;
    return new hc(t[e], t[e + i], t[e + i * 2]);
  }
  var Ou = (n, e) =>
    La(n, e)
      .toArray()
      .map((t) => t.toFixed(5))
      .join("  ");
  function zu(n) {
    let e = !1,
      t,
      i,
      r = -1,
      s,
      a = -1,
      o = !1,
      l = !1,
      c = 0.5,
      h,
      f,
      d,
      m,
      g = !0,
      v = !1,
      p = 0,
      u = -1,
      S = null,
      b = [],
      y = 0,
      P = null,
      E = new Map(),
      A = "select",
      I = !1,
      x = !1,
      M = 0,
      R = 0.09,
      H = 1,
      L = { t: 0, yaw: 0, pitch: 0.16, mag: 1, panX: 0, panY: 0, mm: 20, deg: 1.5, exposure: 180, light: 1.35 },
      W = Se("#ink"),
      $ = Se("#labinfo"),
      O = Se("#ui"),
      te = Se("#desk"),
      k = Se("#facts"),
      ne = Se("#options"),
      ee = Se("#progress");
    function C(Q) {
      $.textContent = Q;
    }
    function he() {
      ne.hidden = k.hidden = !0;
    }
    for (let Q of document.querySelectorAll("#lab .close")) Q.onclick = he;
    function we(Q) {
      ((A = Q),
        (g = !0),
        he(),
        (Se("#choices").hidden = Q === "result"),
        (Se("#tuning").hidden = Q === "result"),
        (Se("#results").hidden = Q !== "result"),
        (Se("#divider").hidden = Q !== "result" || o),
        (W.hidden = Q !== "result" || !o));
    }
    function V() {
      e || ((e = !0), (h = n.current()), (P = null), (Se("#lab").hidden = !1), document.body.classList.add("testing"), we("select"), j());
    }
    function j() {
      I ||
        ((a = -1),
        (r = h.selected),
        r >= 0 && h.s.rest[r] && (r = -1),
        we("select"),
        (i = null),
        (s = m = d = null),
        C(r < 0 ? "Touche un oiseau en vol ou choisis un essai." : "Oiseau \u2116 " + (r + 1) + " \xB7 r\xE8gle le d\xE9lai, puis calcule."));
    }
    function pe() {
      (t?.terminate(),
        (t = null),
        (I = !1),
        (ee.hidden = !0),
        E.clear(),
        (e = v = !1),
        (s = m = d = i = f = P = S = null),
        (b = []),
        (r = -1),
        (u = -1),
        (Se("#lab").hidden = W.hidden = !0),
        document.body.classList.remove("testing"),
        n.restore(),
        (h = null),
        ce(!0));
    }
    function ce(Q) {
      for (let se of te.querySelectorAll("button,input")) se.disabled = !Q && se.id !== "retreat";
    }
    ((Se("#quit").onclick = Se("#retreat").onclick = pe),
      (Se("#here").onclick = j),
      (Se("#lag").oninput = (Q) => (Se("#lagVal").textContent = zn(+Q.target.value))));
    function Te(Q, se = !1, ae = +Se("#lag").value) {
      if (I) return;
      if (Q < 0 && r < 0) {
        C("Touche un oiseau en vol avant de calculer.");
        return;
      }
      if (((Q !== a || A === "select") && (i = Q < 0 ? tc(h.s) : null), Q < 0 && h.s.rest[r])) {
        C("Choisis un oiseau en vol.");
        return;
      }
      ((a = Q),
        (v = !1),
        (I = !0),
        we("busy"),
        ce(!1),
        (ee.value = 0),
        (ee.hidden = !1),
        (s = m = d = f = null),
        (b = []),
        (S = null),
        C("Deux vols \xB7 pr\xE9paration de l\u2019\xE9tat commun\u2026"));
      let T = { start: i, id: r, which: Q, delay: ae };
      function _(J) {
        (t?.terminate(), (I = !1), ce(!0), (ee.hidden = !0), we("config"), C("Calcul interrompu \xB7 " + J));
      }
      function F(J) {
        if (e) {
          if (J.error) return _(J.error);
          if (!J.result) {
            ((ee.value = J.p), C("Calcul sur processeur \xB7 " + Math.round(J.p * 100) + " %"));
            return;
          }
          (t?.terminate(),
            (t = null),
            (I = !1),
            ce(!0),
            (ee.hidden = !0),
            (s = J.result),
            (i = J.start),
            (r = u = s.id),
            (f = Ra(i)),
            (L.origin = r),
            (L.panX = L.panY = 0),
            (L.yaw = se ? 0.2 : 0),
            (L.pitch = se ? 1.35 : 0.19),
            (L.mag = 1),
            (Se("#mag").value = 1),
            se && ((Se("#mm").value = 35), (Se("#deg").value = 3), (Se("#exposure").value = 180)),
            Ae(),
            (Se("#clock").max = s.steps),
            (l = !0),
            (c = 0.5),
            (M = 0.17),
            (R = 0.13),
            (H = 1),
            (o = se),
            we("result"),
            Fe(o),
            He(0),
            Re(!0),
            (p = se ? -12 : -3),
            (Se("#rate").value = se ? "30" : "3"));
        }
      }
      function Z() {
        (t?.terminate(),
          (t = null),
          setTimeout(() => {
            if (!(!e || !I))
              try {
                let J = i ? { start: i, id: r } : mu(Q);
                F({ start: J.start, result: xu(J.start, J.id, ae) });
              } catch (J) {
                _(J.message);
              }
          }, 50));
      }
      try {
        let J = URL.createObjectURL(new Blob([Nu], { type: "text/javascript" }));
        ((t = new Worker(J)),
          URL.revokeObjectURL(J),
          (t.onmessage = (K) => F(K.data)),
          (t.onerror = (K) => {
            (K.preventDefault(), Z());
          }),
          t.postMessage(T));
      } catch {
        Z();
      }
    }
    (["edge", "bend", "stoop", "gift"].forEach(
      (Q, se) =>
        (Se("#" + Q).onclick = () => {
          (se === 3 && ((Se("#lag").value = 12), Se("#lag").oninput({ target: Se("#lag") })), Te(Math.min(2, se), se === 3));
        }),
    ),
      (Se("#compute").onclick = () => Te(a)),
      (Se("#zero").onclick = () => {
        ((Se("#lag").value = 0), (Se("#lagVal").textContent = "0 ms"), Te(a));
      }),
      (Se("#another").onclick = () => {
        (Re(!1), we("config"), C("\u2116 " + (r + 1) + " \xB7 m\xEAme \xE9tat initial, nouveau d\xE9lai ou autre essai."));
      }));
    function Ae() {
      for (let [Q, se] of [
        ["mm", " mm"],
        ["deg", "\xB0"],
        ["mag", "\xD7"],
        ["exposure", ""],
        ["density", "\xD7"],
      ]) {
        let ae = Se("#" + Q);
        ((L[Q === "density" ? "light" : Q] = +ae.value),
          (ae.previousElementSibling.textContent = Q === "exposure" ? zn(Math.min(s.steps, +ae.value)) : ae.value + se));
      }
      ((d = kc(s, L)), (m = null), (g = !0));
    }
    for (let Q of ["mm", "deg", "mag", "exposure", "density"])
      Se("#" + Q).oninput = () => {
        (Ae(), He(L.t));
      };
    ((Se("#adjust").onclick = () => {
      ((k.hidden = !0), (ne.hidden = !ne.hidden));
    }),
      (Se("#centerInk").onclick = () => {
        ((L.panX = L.panY = L.yaw = 0), (L.pitch = 0.18), (Se("#mag").value = 1), Ae(), he());
      }));
    function Re(Q) {
      ((v = Q), (p = 0), (Se("#run").textContent = Q ? "Pause" : "Lecture"));
    }
    function He(Q) {
      ((L.t = ft(Q, 0, s.steps)), (Se("#clock").value = L.t), (Se("#moment").textContent = zn(L.t)), (g = !0));
      let se = s.history[L.t],
        ae = 0;
      for (let _ of d.ids) Ui(se, _, L) && ae++;
      let T =
        s.delay === 0
          ? s.changed || s.phaseError
            ? "D\xE9rive d\xE9tect\xE9e"
            : "T\xE9moin \xB7 0 \xE9cart sur " + s.checks.toLocaleString("fr-FR")
          : "\u2116 " + (r + 1) + " \xB7 " + zn(s.delay) + " \xB7 " + ae.toLocaleString("fr-FR") + " au seuil";
      C(T + (o ? " \xB7 A cyan / B ambre" : ""));
    }
    ((Se("#run").onclick = () => {
      (L.t === s.steps && He(0), (S = null), Re(!v));
    }),
      (Se("#clock").oninput = (Q) => {
        (Re(!1), (S = null), He(+Q.target.value));
      }),
      (Se("#goNext").onclick = () => {
        (Re(!1), (S = null), He(L.t + 1));
      }),
      (Se("#goBack").onclick = () => {
        (Re(!1), (S = null), He(L.t - 1));
      }));
    function Fe(Q) {
      ((o = Q),
        (W.hidden = !o),
        (Se("#divider").hidden = o),
        Se("#split").classList.toggle("on", !Q),
        Se("#print").classList.toggle("on", Q),
        (Se("#saveInk").hidden = !Q),
        (Se("#follow").hidden = Q),
        Se("#follow").classList.toggle("on", l),
        (g = !0),
        he());
    }
    ((Se("#split").onclick = () => {
      (S && (He(S.t), (S = null)), Fe(!1));
    }),
      (Se("#print").onclick = () => {
        (Fe(!0), !L.t && !v && He(s.steps));
      }),
      (Se("#first").onclick = () => {
        (Fe(!1), (u = r), (l = !0), (H = 0.54), He(0), (Se("#rate").value = "3"), Re(!0), (p = -2));
      }),
      (Se("#follow").onclick = () => {
        ((l = !l), Fe(!1));
      }),
      (Se("#source").onclick = () => {
        ((u = r), (S = null), (l = !0), (H = 1), Fe(!1), Re(!1), He(Math.max(0, s.firstStep)));
      }));
    function We() {
      u < 0 && (u = r);
      let Q = S?.t ?? L.t,
        se = s.history[Q],
        ae = s.first[u];
      u >= se.A.n && ((u = r), (ae = s.first[r]));
      let T = (Oe) => (Oe.length ? Oe.map((oe) => "\u2116 " + (oe + 1)).join(", ") : "aucun");
      function _({ a: Oe, n: oe }) {
        let ye = 1 / 0,
          Ue = -1 / 0;
        for (let me = 0; me < oe; me++) ((ye = Math.min(ye, Oe[me])), (Ue = Math.max(Ue, Oe[me])));
        return (Ue - ye).toFixed(5);
      }
      let F = 0;
      for (let Oe of se.diff) Oe >= 0.1 && F++;
      let Z =
          "<strong>La forme du ciel \xE0 " +
          zn(Q) +
          "</strong><p>" +
          F +
          " sur " +
          se.A.n +
          " \xE0 au moins 10 cm de leur position A. \xC9tendue selon X, oiseaux pos\xE9s compris, en m\xE8tres<br>A " +
          _(se.A) +
          " \xB7 B " +
          _(se.B) +
          "</p>",
        J = d.peers[0],
        K = d.onset[u],
        Ee =
          u === r
            ? "Seul sujet soumis au d\xE9lai."
            : ae
              ? ae.prior.length === 1
                ? "Un voisin d\xE9j\xE0 diff\xE9rent a \xE9t\xE9 consult\xE9. Son influence reste possible."
                : ae.prior.length > 1
                  ? "Plusieurs voisins \xE9taient d\xE9j\xE0 diff\xE9rents. Attribution incertaine."
                  : "Influence incertaine. Le groupe de voisins a pu changer."
              : "Aucun \xE9cart calcul\xE9.",
        de = -1,
        ve = [];
      (s.first.forEach((Oe, oe) => {
        !Oe || oe === r || ((de < 0 || Oe.t < de) && ((de = Oe.t), (ve = [])), de === Oe.t && ve.push(oe));
      }),
        (Se("#ledger").innerHTML =
          "<strong>\u2116 " +
          (u + 1) +
          (S ? (S.side ? " \xB7 B" : " \xB7 A") : "") +
          " \xB7 " +
          zn(Q) +
          "</strong><p>Distance " +
          (se.diff[u] * 1e3).toFixed(4) +
          " mm \xB7 angle " +
          se.angle[u].toFixed(5) +
          '\xB0</p><p class="loc">A ' +
          Ou(se.A, u) +
          "<br>B " +
          Ou(se.B, u) +
          "<br>x \xB7 y \xB7 z en m\xE8tres</p><p>" +
          Ee +
          "</p><p>Premier \xE9cart brut " +
          (ae ? zn(ae.t) : "absent") +
          " \xB7 au seuil " +
          (K >= 0 ? zn(K) : "absent") +
          "</p>" +
          (ae
            ? "<strong>Interactions lues avant ce premier \xE9cart brut</strong><p>A \xB7 " +
              T(ae.left) +
              "<br>B \xB7 " +
              T(ae.right) +
              "</p><p>D\xE9j\xE0 diff\xE9rents au pas pr\xE9c\xE9dent \xB7 " +
              T(ae.prior) +
              "</p>"
            : "") +
          Z +
          "<strong>Ensemble du vol</strong><p>Premier relais brut \xB7 " +
          (ve.length ? zn(de) + " \xB7 " + T(ve) : "aucun") +
          "</p><p>Premiers autres au seuil \xB7 " +
          (J !== void 0 ? zn(d.first) + " \xB7 " + T(d.peers) : "aucun") +
          "</p><p>" +
          s.held +
          " pas de cap maintenu sur un seul individu. P\xE8lerin " +
          (s.sameHawk ? "identique" : "divergent") +
          ". " +
          s.checks.toLocaleString("fr-FR") +
          " paires contr\xF4l\xE9es. Maxima sur la s\xE9quence \xB7 " +
          s.maxD.toFixed(5) +
          " m et " +
          s.maxR.toFixed(4) +
          "\xB0.</p>"),
        (Se("#nextHit").hidden = b.length < 2 || !S),
        (Se("#nextHit").textContent = "Passage " + (y + 1) + " / " + b.length + " \u203A"),
        (Se("#witness").hidden = !ve.length),
        (Se("#witness").onclick = () => {
          ((u = ve[0]), (S = null), He(de), We(), (k.scrollTop = 0));
        }),
        (k.hidden = !1),
        (ne.hidden = !0));
    }
    ((Se("#inspect").onclick = () => {
      (Re(!1), k.hidden ? We() : (k.hidden = !0));
    }),
      (Se("#jump").onclick = () => {
        (S && He(S.t), (S = null), (l = !0), (H = 1), Fe(!1));
      }),
      (Se("#nextHit").onclick = () => {
        ((y = (y + 1) % b.length), (S = b[y]), (u = S.i), (g = !0), We());
      }),
      (Se("#evidence").onclick = () => {
        let Q = ["pas;secondes;au_seuil;distance_max_m;angle_max_deg;origine_m;origine_deg"];
        s.history.forEach((T, _) => {
          let F = 0,
            Z = 0,
            J = 0;
          for (let K = 0; K < T.A.n; K++) ((Z = Math.max(Z, T.diff[K])), (J = Math.max(J, T.angle[K])), Ui(T, K, L) && F++);
          Q.push([_, _ / 30, F, Z, J, T.diff[r], T.angle[r]].join(";"));
        });
        let se = ["numero;pas;voisins_A;voisins_B;deja_differents;premier_pas_au_seuil"];
        s.first.forEach((T, _) => {
          T && se.push([_ + 1, T.t, ...[T.left, T.right, T.prior].map((F) => F.map((Z) => Z + 1).join(" ")), d.onset[_]].join(";"));
        });
        let ae = {
          origine: r + 1,
          essai: a,
          retard_pas: s.delay,
          tenu: s.held,
          seuil_mm: L.mm,
          seuil_degres: L.deg,
          controles: s.checks,
          changements: s.changed,
          phaseTemoin: s.phaseError,
          rapace_identique: s.sameHawk,
        };
        Fu(
          new Blob(
            [
              Du({
                "mesures.csv": zr(
                  Q.join(`
`),
                ),
                "interactions.csv": zr(
                  se.join(`
`),
                ),
                "essai.json": zr(JSON.stringify(ae, null, 2)),
              }),
            ],
            { type: "application/zip" },
          ),
          "Deux-soirs.zip",
        );
      }),
      (Se("#saveInk").onclick = () => {
        Re(!1);
        let Q = document.createElement("canvas"),
          se = 2400 / Math.max(innerWidth, innerHeight);
        ((Q.width = Math.round(innerWidth * se)),
          (Q.height = Math.round(innerHeight * se)),
          (m ??= rs(s, L, d.ids)),
          ss(m, Q, L, null, !0),
          Q.toBlob((ae) => {
            ae ? Fu(ae, "La-plume.png") : C("\xC9chec de l\u2019export PNG");
          }));
      }));
    function D(Q) {
      /* MU : un toucher sur la scène ne referme aucune feuille */
      let se = Q.clientX,
        ae = Q.clientY;
      if (A === "select") {
        let T = n.pick(se, ae);
        T >= 0 && !h.s.rest[T]
          ? ((r = T), (g = !0), C("\u2116 " + (r + 1) + " \xB7 s\xE9lectionn\xE9 \xE0 " + h.s.t.toFixed(2) + " s. R\xE8gle le d\xE9lai."))
          : C("S\xE9lectionne un oiseau en vol.");
        return;
      }
      A === "result" &&
        (Q.target.setPointerCapture(Q.pointerId), E.set(Q.pointerId, { x: se, y: ae, ox: se, oy: ae, swipe: !o && Math.abs(se - innerWidth * c) < 40 }));
    }
    function pt(Q) {
      let se = E.get(Q.pointerId);
      if (!se) return;
      let ae = Q.clientX - se.x,
        T = Q.clientY - se.y;
      ((se.x += ae),
        (se.y += T),
        !(Math.hypot(se.x - se.ox, se.y - se.oy) < 3) &&
          ((se.moved = !0),
          se.swipe
            ? (c = ft(se.x / innerWidth, 0.025, 0.975))
            : o
              ? (Re(!1),
                E.size > 1 ? ((L.panX += ae / innerWidth / 2), (L.panY += T / innerHeight / 2)) : ((L.yaw += ae * 0.006), (L.pitch += T * 0.006), (m = null)))
              : ((M -= ae * 0.006), (R = ft(R + T * 0.006, -1.47, 1.47))),
          (g = !0)));
    }
    function Xe(Q) {
      let se = E.get(Q.pointerId);
      if ((E.delete(Q.pointerId), !(!se || se.moved || se.swipe || !s))) {
        if ((Re(!1), o && m))
          ((b = Hc(m, innerWidth, innerHeight, L, se.x, se.y)),
            b.length ? ((S = b[(y = 0)]), (u = S.i), (g = !0), We()) : C("Aucun fil ici \xB7 touche un trait lumineux."));
        else if (!o) {
          let ae = s.history[L.t][se.x < innerWidth * c ? "A" : "B"],
            T = 28 * 28;
          for (let _ = 0; _ < ae.n; _++) {
            let F = La(ae, _).project(n.cam);
            if (F.z < 0 || F.z > 1) continue;
            let Z = (((F.x + 1) * innerWidth) / 2 - se.x) ** 2 + (((1 - F.y) * innerHeight) / 2 - se.y) ** 2;
            Z < T && ((T = Z), (u = _), (S = null));
          }
          ((g = !0), We());
        }
      }
    }
    function Be(Q) {
      if (!e) return;
      if (A !== "result") {
        g && (n.base(r), (g = !1));
        return;
      }
      if (v && ((p += Q * +Se("#rate").value), p >= 1)) {
        let _ = Math.floor(p);
        ((p -= _), He(L.t + _), L.t >= s.steps && Re(!1));
      }
      if (!g) return;
      g = !1;
      let se = innerWidth,
        ae = innerHeight,
        T = s.history[L.t];
      if (o) ((m ??= rs(s, L, d.ids)), (W.width !== se || W.height !== ae) && ((W.width = se), (W.height = ae)), ss(m, W, L, S), n.blank());
      else {
        let _ = u < T.A.n ? u : r,
          F = La(T.A, _).lerp(La(T.B, _), 0.5),
          Z = l ? F : new hc().fromArray(T.A.center),
          J = ((l ? Math.max(2.4, T.diff[_] * 2.3 + 1.5) * H : 85) * Math.max(1, ae / se)) / L.mag,
          K = new hc(Math.sin(M) * Math.cos(R), Math.sin(R), Math.cos(M) * Math.cos(R)).multiplyScalar(J).add(Z);
        ((K.y = Math.max(0.08, K.y)), n.view(K, Z), (Se("#divider").style.left = c * 100 + "%"));
        for (let Ee of ["A", "B"]) (vu(f, T[Ee]), n.half(f, Ee, c));
        n.mark(T, _, L, c);
      }
    }
    return {
      get active() {
        return e;
      },
      open: V,
      exit: pe,
      render: Be,
      move: pt,
      down: D,
      up: Xe,
      resize() {
        g = !0;
      },
      get data() {
        return { trial: s, o: L, which: a, analysis: d, picture: m, who: u, mode: A, ink: o, hits: b, hit: S };
      },
      get sound() {
        return A === "result" ? { ids: d.ids, f: s.history[L.t], mm: L.mm, deg: L.deg } : { ids: [] };
      },
    };
  }
  var Bu = `MIT License

Copyright (c) 2023 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
  var ji = Object.freeze({
      Linear: Object.freeze({
        None: function (n) {
          return n;
        },
        In: function (n) {
          return n;
        },
        Out: function (n) {
          return n;
        },
        InOut: function (n) {
          return n;
        },
      }),
      Quadratic: Object.freeze({
        In: function (n) {
          return n * n;
        },
        Out: function (n) {
          return n * (2 - n);
        },
        InOut: function (n) {
          return (n *= 2) < 1 ? 0.5 * n * n : -0.5 * (--n * (n - 2) - 1);
        },
      }),
      Cubic: Object.freeze({
        In: function (n) {
          return n * n * n;
        },
        Out: function (n) {
          return --n * n * n + 1;
        },
        InOut: function (n) {
          return (n *= 2) < 1 ? 0.5 * n * n * n : 0.5 * ((n -= 2) * n * n + 2);
        },
      }),
      Quartic: Object.freeze({
        In: function (n) {
          return n * n * n * n;
        },
        Out: function (n) {
          return 1 - --n * n * n * n;
        },
        InOut: function (n) {
          return (n *= 2) < 1 ? 0.5 * n * n * n * n : -0.5 * ((n -= 2) * n * n * n - 2);
        },
      }),
      Quintic: Object.freeze({
        In: function (n) {
          return n * n * n * n * n;
        },
        Out: function (n) {
          return --n * n * n * n * n + 1;
        },
        InOut: function (n) {
          return (n *= 2) < 1 ? 0.5 * n * n * n * n * n : 0.5 * ((n -= 2) * n * n * n * n + 2);
        },
      }),
      Sinusoidal: Object.freeze({
        In: function (n) {
          return 1 - Math.sin(((1 - n) * Math.PI) / 2);
        },
        Out: function (n) {
          return Math.sin((n * Math.PI) / 2);
        },
        InOut: function (n) {
          return 0.5 * (1 - Math.sin(Math.PI * (0.5 - n)));
        },
      }),
      Exponential: Object.freeze({
        In: function (n) {
          return n === 0 ? 0 : Math.pow(1024, n - 1);
        },
        Out: function (n) {
          return n === 1 ? 1 : 1 - Math.pow(2, -10 * n);
        },
        InOut: function (n) {
          return n === 0 ? 0 : n === 1 ? 1 : (n *= 2) < 1 ? 0.5 * Math.pow(1024, n - 1) : 0.5 * (-Math.pow(2, -10 * (n - 1)) + 2);
        },
      }),
      Circular: Object.freeze({
        In: function (n) {
          return 1 - Math.sqrt(1 - n * n);
        },
        Out: function (n) {
          return Math.sqrt(1 - --n * n);
        },
        InOut: function (n) {
          return (n *= 2) < 1 ? -0.5 * (Math.sqrt(1 - n * n) - 1) : 0.5 * (Math.sqrt(1 - (n -= 2) * n) + 1);
        },
      }),
      Elastic: Object.freeze({
        In: function (n) {
          return n === 0 ? 0 : n === 1 ? 1 : -Math.pow(2, 10 * (n - 1)) * Math.sin((n - 1.1) * 5 * Math.PI);
        },
        Out: function (n) {
          return n === 0 ? 0 : n === 1 ? 1 : Math.pow(2, -10 * n) * Math.sin((n - 0.1) * 5 * Math.PI) + 1;
        },
        InOut: function (n) {
          return n === 0
            ? 0
            : n === 1
              ? 1
              : ((n *= 2),
                n < 1
                  ? -0.5 * Math.pow(2, 10 * (n - 1)) * Math.sin((n - 1.1) * 5 * Math.PI)
                  : 0.5 * Math.pow(2, -10 * (n - 1)) * Math.sin((n - 1.1) * 5 * Math.PI) + 1);
        },
      }),
      Back: Object.freeze({
        In: function (n) {
          var e = 1.70158;
          return n === 1 ? 1 : n * n * ((e + 1) * n - e);
        },
        Out: function (n) {
          var e = 1.70158;
          return n === 0 ? 0 : --n * n * ((e + 1) * n + e) + 1;
        },
        InOut: function (n) {
          var e = 2.5949095;
          return (n *= 2) < 1 ? 0.5 * (n * n * ((e + 1) * n - e)) : 0.5 * ((n -= 2) * n * ((e + 1) * n + e) + 2);
        },
      }),
      Bounce: Object.freeze({
        In: function (n) {
          return 1 - ji.Bounce.Out(1 - n);
        },
        Out: function (n) {
          return n < 0.36363636363636365
            ? 7.5625 * n * n
            : n < 0.7272727272727273
              ? 7.5625 * (n -= 0.5454545454545454) * n + 0.75
              : n < 0.9090909090909091
                ? 7.5625 * (n -= 0.8181818181818182) * n + 0.9375
                : 7.5625 * (n -= 0.9545454545454546) * n + 0.984375;
        },
        InOut: function (n) {
          return n < 0.5 ? ji.Bounce.In(n * 2) * 0.5 : ji.Bounce.Out(n * 2 - 1) * 0.5 + 0.5;
        },
      }),
      generatePow: function (n) {
        return (
          n === void 0 && (n = 4),
          (n = n < Number.EPSILON ? Number.EPSILON : n),
          (n = n > 1e4 ? 1e4 : n),
          {
            In: function (e) {
              return Math.pow(e, n);
            },
            Out: function (e) {
              return 1 - Math.pow(1 - e, n);
            },
            InOut: function (e) {
              return e < 0.5 ? Math.pow(e * 2, n) / 2 : (1 - Math.pow(2 - e * 2, n)) / 2 + 0.5;
            },
          }
        );
      },
    }),
    Cs = function () {
      return performance.now();
    },
    Dv = (function () {
      function n() {
        for (var e = [], t = 0; t < arguments.length; t++) e[t] = arguments[t];
        ((this._tweens = {}), (this._tweensAddedDuringUpdate = {}), this.add.apply(this, e));
      }
      return (
        (n.prototype.getAll = function () {
          var e = this;
          return Object.keys(this._tweens).map(function (t) {
            return e._tweens[t];
          });
        }),
        (n.prototype.removeAll = function () {
          this._tweens = {};
        }),
        (n.prototype.add = function () {
          for (var e, t = [], i = 0; i < arguments.length; i++) t[i] = arguments[i];
          for (var r = 0, s = t; r < s.length; r++) {
            var a = s[r];
            ((e = a._group) === null || e === void 0 || e.remove(a),
              (a._group = this),
              (this._tweens[a.getId()] = a),
              (this._tweensAddedDuringUpdate[a.getId()] = a));
          }
        }),
        (n.prototype.remove = function () {
          for (var e = [], t = 0; t < arguments.length; t++) e[t] = arguments[t];
          for (var i = 0, r = e; i < r.length; i++) {
            var s = r[i];
            ((s._group = void 0), delete this._tweens[s.getId()], delete this._tweensAddedDuringUpdate[s.getId()]);
          }
        }),
        (n.prototype.allStopped = function () {
          return this.getAll().every(function (e) {
            return !e.isPlaying();
          });
        }),
        (n.prototype.update = function (e, t) {
          (e === void 0 && (e = Cs()), t === void 0 && (t = !0));
          var i = Object.keys(this._tweens);
          if (i.length !== 0)
            for (; i.length > 0; ) {
              this._tweensAddedDuringUpdate = {};
              for (var r = 0; r < i.length; r++) {
                var s = this._tweens[i[r]],
                  a = !t;
                s && s.update(e, a) === !1 && !t && this.remove(s);
              }
              i = Object.keys(this._tweensAddedDuringUpdate);
            }
        }),
        n
      );
    })(),
    Br = {
      Linear: function (n, e) {
        var t = n.length - 1,
          i = t * e,
          r = Math.floor(i),
          s = Br.Utils.Linear;
        return e < 0 ? s(n[0], n[1], i) : e > 1 ? s(n[t], n[t - 1], t - i) : s(n[r], n[r + 1 > t ? t : r + 1], i - r);
      },
      Bezier: function (n, e) {
        for (var t = 0, i = n.length - 1, r = Math.pow, s = Br.Utils.Bernstein, a = 0; a <= i; a++) t += r(1 - e, i - a) * r(e, a) * n[a] * s(i, a);
        return t;
      },
      CatmullRom: function (n, e) {
        var t = n.length - 1,
          i = t * e,
          r = Math.floor(i),
          s = Br.Utils.CatmullRom;
        return n[0] === n[t]
          ? (e < 0 && (r = Math.floor((i = t * (1 + e)))), s(n[(r - 1 + t) % t], n[r], n[(r + 1) % t], n[(r + 2) % t], i - r))
          : e < 0
            ? n[0] - (s(n[0], n[0], n[1], n[1], -i) - n[0])
            : e > 1
              ? n[t] - (s(n[t], n[t], n[t - 1], n[t - 1], i - t) - n[t])
              : s(n[r ? r - 1 : 0], n[r], n[t < r + 1 ? t : r + 1], n[t < r + 2 ? t : r + 2], i - r);
      },
      Utils: {
        Linear: function (n, e, t) {
          return (e - n) * t + n;
        },
        Bernstein: function (n, e) {
          var t = Br.Utils.Factorial;
          return t(n) / t(e) / t(n - e);
        },
        Factorial: (function () {
          var n = [1];
          return function (e) {
            var t = 1;
            if (n[e]) return n[e];
            for (var i = e; i > 1; i--) t *= i;
            return ((n[e] = t), t);
          };
        })(),
        CatmullRom: function (n, e, t, i, r) {
          var s = (t - n) * 0.5,
            a = (i - e) * 0.5,
            o = r * r,
            l = r * o;
          return (2 * e - 2 * t + s + a) * l + (-3 * e + 3 * t - 2 * s - a) * o + s * r + e;
        },
      },
    },
    ku = (function () {
      function n() {}
      return (
        (n.nextId = function () {
          return n._nextId++;
        }),
        (n._nextId = 0),
        n
      );
    })(),
    uc = new Dv(),
    bx = (function () {
      function n(e, t) {
        ((this._isPaused = !1),
          (this._pauseStart = 0),
          (this._valuesStart = {}),
          (this._valuesEnd = {}),
          (this._valuesStartRepeat = {}),
          (this._duration = 1e3),
          (this._isDynamic = !1),
          (this._initialRepeat = 0),
          (this._repeat = 0),
          (this._yoyo = !1),
          (this._isPlaying = !1),
          (this._reversed = !1),
          (this._delayTime = 0),
          (this._startTime = 0),
          (this._easingFunction = ji.Linear.None),
          (this._interpolationFunction = Br.Linear),
          (this._chainedTweens = []),
          (this._onStartCallbackFired = !1),
          (this._onEveryStartCallbackFired = !1),
          (this._id = ku.nextId()),
          (this._isChainStopped = !1),
          (this._propertiesAreSetUp = !1),
          (this._goToEnd = !1),
          (this._object = e),
          typeof t == "object" ? ((this._group = t), t.add(this)) : t === !0 && ((this._group = uc), uc.add(this)));
      }
      return (
        (n.prototype.getId = function () {
          return this._id;
        }),
        (n.prototype.isPlaying = function () {
          return this._isPlaying;
        }),
        (n.prototype.isPaused = function () {
          return this._isPaused;
        }),
        (n.prototype.getDuration = function () {
          return this._duration;
        }),
        (n.prototype.to = function (e, t) {
          if ((t === void 0 && (t = 1e3), this._isPlaying))
            throw new Error("Can not call Tween.to() while Tween is already started or paused. Stop the Tween first.");
          return ((this._valuesEnd = e), (this._propertiesAreSetUp = !1), (this._duration = t < 0 ? 0 : t), this);
        }),
        (n.prototype.duration = function (e) {
          return (e === void 0 && (e = 1e3), (this._duration = e < 0 ? 0 : e), this);
        }),
        (n.prototype.dynamic = function (e) {
          return (e === void 0 && (e = !1), (this._isDynamic = e), this);
        }),
        (n.prototype.start = function (e, t) {
          if ((e === void 0 && (e = Cs()), t === void 0 && (t = !1), this._isPlaying)) return this;
          if (((this._repeat = this._initialRepeat), this._reversed)) {
            this._reversed = !1;
            for (var i in this._valuesStartRepeat) (this._swapEndStartRepeatValues(i), (this._valuesStart[i] = this._valuesStartRepeat[i]));
          }
          if (
            ((this._isPlaying = !0),
            (this._isPaused = !1),
            (this._onStartCallbackFired = !1),
            (this._onEveryStartCallbackFired = !1),
            (this._isChainStopped = !1),
            (this._startTime = e),
            (this._startTime += this._delayTime),
            !this._propertiesAreSetUp || t)
          ) {
            if (((this._propertiesAreSetUp = !0), !this._isDynamic)) {
              var r = {};
              for (var s in this._valuesEnd) r[s] = this._valuesEnd[s];
              this._valuesEnd = r;
            }
            this._setupProperties(this._object, this._valuesStart, this._valuesEnd, this._valuesStartRepeat, t);
          }
          return this;
        }),
        (n.prototype.startFromCurrentValues = function (e) {
          return this.start(e, !0);
        }),
        (n.prototype._setupProperties = function (e, t, i, r, s) {
          for (var a in i) {
            var o = e[a],
              l = Array.isArray(o),
              c = l ? "array" : typeof o,
              h = !l && Array.isArray(i[a]);
            if (!(c === "undefined" || c === "function")) {
              if (h) {
                var f = i[a];
                if (f.length === 0) continue;
                for (var d = [o], m = 0, g = f.length; m < g; m += 1) {
                  var v = this._handleRelativeValue(o, f[m]);
                  if (isNaN(v)) {
                    ((h = !1), console.warn("Found invalid interpolation list. Skipping."));
                    break;
                  }
                  d.push(v);
                }
                h && (i[a] = d);
              }
              if ((c === "object" || l) && o && !h) {
                t[a] = l ? [] : {};
                var p = o;
                for (var u in p) t[a][u] = p[u];
                r[a] = l ? [] : {};
                var f = i[a];
                if (!this._isDynamic) {
                  var S = {};
                  for (var u in f) S[u] = f[u];
                  i[a] = f = S;
                }
                this._setupProperties(p, t[a], f, r[a], s);
              } else ((typeof t[a] > "u" || s) && (t[a] = o), l || (t[a] *= 1), h ? (r[a] = i[a].slice().reverse()) : (r[a] = t[a] || 0));
            }
          }
        }),
        (n.prototype.stop = function () {
          return (
            this._isChainStopped || ((this._isChainStopped = !0), this.stopChainedTweens()),
            this._isPlaying ? ((this._isPlaying = !1), (this._isPaused = !1), this._onStopCallback && this._onStopCallback(this._object), this) : this
          );
        }),
        (n.prototype.end = function () {
          return ((this._goToEnd = !0), this.update(this._startTime + this._duration), this);
        }),
        (n.prototype.pause = function (e) {
          return (e === void 0 && (e = Cs()), this._isPaused || !this._isPlaying ? this : ((this._isPaused = !0), (this._pauseStart = e), this));
        }),
        (n.prototype.resume = function (e) {
          return (
            e === void 0 && (e = Cs()),
            !this._isPaused || !this._isPlaying ? this : ((this._isPaused = !1), (this._startTime += e - this._pauseStart), (this._pauseStart = 0), this)
          );
        }),
        (n.prototype.stopChainedTweens = function () {
          for (var e = 0, t = this._chainedTweens.length; e < t; e++) this._chainedTweens[e].stop();
          return this;
        }),
        (n.prototype.group = function (e) {
          return e ? (e.add(this), this) : (console.warn("tween.group() without args has been removed, use group.add(tween) instead."), this);
        }),
        (n.prototype.remove = function () {
          var e;
          return ((e = this._group) === null || e === void 0 || e.remove(this), this);
        }),
        (n.prototype.delay = function (e) {
          return (e === void 0 && (e = 0), (this._delayTime = e), this);
        }),
        (n.prototype.repeat = function (e) {
          return (e === void 0 && (e = 0), (this._initialRepeat = e), (this._repeat = e), this);
        }),
        (n.prototype.repeatDelay = function (e) {
          return ((this._repeatDelayTime = e), this);
        }),
        (n.prototype.yoyo = function (e) {
          return (e === void 0 && (e = !1), (this._yoyo = e), this);
        }),
        (n.prototype.easing = function (e) {
          return (e === void 0 && (e = ji.Linear.None), (this._easingFunction = e), this);
        }),
        (n.prototype.interpolation = function (e) {
          return (e === void 0 && (e = Br.Linear), (this._interpolationFunction = e), this);
        }),
        (n.prototype.chain = function () {
          for (var e = [], t = 0; t < arguments.length; t++) e[t] = arguments[t];
          return ((this._chainedTweens = e), this);
        }),
        (n.prototype.onStart = function (e) {
          return ((this._onStartCallback = e), this);
        }),
        (n.prototype.onEveryStart = function (e) {
          return ((this._onEveryStartCallback = e), this);
        }),
        (n.prototype.onUpdate = function (e) {
          return ((this._onUpdateCallback = e), this);
        }),
        (n.prototype.onRepeat = function (e) {
          return ((this._onRepeatCallback = e), this);
        }),
        (n.prototype.onComplete = function (e) {
          return ((this._onCompleteCallback = e), this);
        }),
        (n.prototype.onStop = function (e) {
          return ((this._onStopCallback = e), this);
        }),
        (n.prototype.update = function (e, t) {
          var i = this,
            r;
          if ((e === void 0 && (e = Cs()), t === void 0 && (t = n.autoStartOnUpdate), this._isPaused)) return !0;
          var s;
          if (!this._goToEnd && !this._isPlaying)
            if (t) this.start(e, !0);
            else return !1;
          if (((this._goToEnd = !1), e < this._startTime)) return !0;
          (this._onStartCallbackFired === !1 && (this._onStartCallback && this._onStartCallback(this._object), (this._onStartCallbackFired = !0)),
            this._onEveryStartCallbackFired === !1 &&
              (this._onEveryStartCallback && this._onEveryStartCallback(this._object), (this._onEveryStartCallbackFired = !0)));
          var a = e - this._startTime,
            o = this._duration + ((r = this._repeatDelayTime) !== null && r !== void 0 ? r : this._delayTime),
            l = this._duration + this._repeat * o,
            c = function () {
              if (i._duration === 0 || a > l) return 1;
              var v = Math.trunc(a / o),
                p = a - v * o,
                u = Math.min(p / i._duration, 1);
              return u === 0 && a === i._duration ? 1 : u;
            },
            h = c(),
            f = this._easingFunction(h);
          if (
            (this._updateProperties(this._object, this._valuesStart, this._valuesEnd, f),
            this._onUpdateCallback && this._onUpdateCallback(this._object, h),
            this._duration === 0 || a >= this._duration)
          )
            if (this._repeat > 0) {
              var d = Math.min(Math.trunc((a - this._duration) / o) + 1, this._repeat);
              isFinite(this._repeat) && (this._repeat -= d);
              for (s in this._valuesStartRepeat)
                (!this._yoyo &&
                  typeof this._valuesEnd[s] == "string" &&
                  (this._valuesStartRepeat[s] = this._valuesStartRepeat[s] + parseFloat(this._valuesEnd[s])),
                  this._yoyo && this._swapEndStartRepeatValues(s),
                  (this._valuesStart[s] = this._valuesStartRepeat[s]));
              return (
                this._yoyo && (this._reversed = !this._reversed),
                (this._startTime += o * d),
                this._onRepeatCallback && this._onRepeatCallback(this._object),
                (this._onEveryStartCallbackFired = !1),
                !0
              );
            } else {
              this._onCompleteCallback && this._onCompleteCallback(this._object);
              for (var m = 0, g = this._chainedTweens.length; m < g; m++) this._chainedTweens[m].start(this._startTime + this._duration, !1);
              return ((this._isPlaying = !1), !1);
            }
          return !0;
        }),
        (n.prototype._updateProperties = function (e, t, i, r) {
          for (var s in i)
            if (t[s] !== void 0) {
              var a = t[s] || 0,
                o = i[s],
                l = Array.isArray(e[s]),
                c = Array.isArray(o),
                h = !l && c;
              h
                ? (e[s] = this._interpolationFunction(o, r))
                : typeof o == "object" && o
                  ? this._updateProperties(e[s], a, o, r)
                  : ((o = this._handleRelativeValue(a, o)), typeof o == "number" && (e[s] = a + (o - a) * r));
            }
        }),
        (n.prototype._handleRelativeValue = function (e, t) {
          return typeof t != "string" ? t : t.charAt(0) === "+" || t.charAt(0) === "-" ? e + parseFloat(t) : parseFloat(t);
        }),
        (n.prototype._swapEndStartRepeatValues = function (e) {
          var t = this._valuesStartRepeat[e],
            i = this._valuesEnd[e];
          (typeof i == "string" ? (this._valuesStartRepeat[e] = this._valuesStartRepeat[e] + parseFloat(i)) : (this._valuesStartRepeat[e] = this._valuesEnd[e]),
            (this._valuesEnd[e] = t));
        }),
        (n.autoStartOnUpdate = !1),
        n
      );
    })();
  var wx = ku.nextId,
    Bn = uc,
    Tx = Bn.getAll.bind(Bn),
    Ax = Bn.removeAll.bind(Bn),
    Ex = Bn.add.bind(Bn),
    Cx = Bn.remove.bind(Bn),
    Rx = Bn.update.bind(Bn);
  function Vu(n, e, t, i) {
    let r = G,
      s = n.phase[e] + i * ((n.sea ? 68 : 39) + 13 * n.seed[e] + 10 * n.alarm[e]),
      a = n.glide[e],
      o = 1 - a,
      l = o * (Math.sin(s) * 0.98 + 0.14) + a * 0.12,
      c = l + o * (Math.sin(s - 0.88) * 0.69 - 0.26),
      h = o * Math.max(0, Math.cos(s)) * 0.96,
      f = new r(n.u[e], n.v[e], n.w[e]).normalize(),
      d = f
        .clone()
        .cross(new r(0, 1, 0))
        .normalize()
        .applyAxisAngle(f, -n.bank[e]),
      m = d.clone().cross(f),
      g = new r(n.x[e] + i * n.u[e], n.y[e] + i * n.v[e], n.z[e] + i * n.w[e]);
    return [0.035, 0.111, 0.187, n.sea ? 0.393 : 0.358].map((v, p) => {
      let u = Math.min(0.187, v),
        S = v - u;
      return g
        .clone()
        .addScaledVector(d, t * (u * Math.cos(l) + S * Math.cos(c) * Math.cos(h)))
        .addScaledVector(m, 0.01 + u * Math.sin(l) + S * Math.sin(c))
        .addScaledVector(f, [0.037, -0.002, 0.048, -0.055][p] - S * Math.sin(h));
    });
  }
  function Ua(n, e, t, i = !1, r = !1) {
    let s = new Ei(),
      a = [],
      o = [],
      l = [];
    function c(p, u, S, b = 0, y = 0, P = 0, E = 0) {
      return (a.push(p, u, S), o.push(b, y, P, E), a.length / 3 - 1);
    }
    function h(p, u, S) {
      let b = a.length / 3;
      for (let y = 0; y <= p; y++)
        for (let P = 0; P <= u; P++) {
          S(y / p, P / u);
          let E = b + y * (u + 1) + P;
          y * P && l.push(E - u - 2, E - 1, E, E, E - u - 1, E - u - 2);
        }
    }
    function f(p, u, S, b, y, P, E = 2) {
      h(e === 2 ? 16 : 5, e === 2 ? 22 : 7, (A, I) => {
        let x = (A - 0.5) * Math.PI,
          M = Math.cos(x) * Math.cos(6.283 * I),
          R = Math.cos(x) * Math.sin(6.283 * I),
          H = Math.sin(x);
        c(p + b * M * (1 + 0.14 * H), u + y * R, S + P * H, E, M, R, H);
      });
    }
    if (e) {
      let u = [
        [-0.163, 0, 0, 0.005],
        [-0.139, 0.028, 0.026, 0.003],
        [-0.09, 0.049, 0.052, 0.002],
        [-0.035, 0.059, 0.067, 0],
        [0.015, 0.062, 0.07, 0.001],
        [0.053, 0.059, 0.064, 0.006],
        [0.077, 0.052, 0.053, 0.019],
        [0.099, 0.048, 0.049, 0.032],
        [0.12, 0.048, 0.047, 0.042],
        [0.139, 0.043, 0.043, 0.044],
        [0.155, 0.031, 0.034, 0.044],
        [0.167, 0.018, 0.02, 0.044],
        [0.172, 0, 0, 0.044],
      ].map(([S, b, y, P]) => new yt(S, b, y, P));
      (h(e === 2 ? 36 : 12, e === 2 ? 26 : 8, (S, b) => {
        let y = S * 12,
          P = Math.min(11, Math.floor(y)),
          E = y - P,
          A = u[Math.max(0, P - 1)],
          I = u[P],
          x = u[P + 1],
          M = u[Math.min(12, P + 2)];
        function R($) {
          return I[$] + 0.5 * E * (x[$] - A[$] + E * (2 * A[$] - 5 * I[$] + 4 * x[$] - M[$] + E * (3 * (I[$] - x[$]) + M[$] - A[$])));
        }
        let H = Math.cos(b * 2 * Math.PI),
          L = Math.sin(b * 2 * Math.PI),
          W = R("x");
        c(R("y") * H, R("w") + R("z") * L, W, 2, H, L, Math.sin((S - 0.5) * Math.PI) * 0.52);
      }),
        h(e === 2 ? 9 : 3, 8, (S, b) =>
          c(0.016 * (1 - S * 0.9) * Math.cos(b * 6.283), 0.041 + 0.011 * (1 - S * 0.88) * Math.sin(b * 6.283) - S * 0.013, 0.157 + S * 0.074, 3, S),
        ));
    } else {
      (c(0, 0, -0.16),
        c(-0.061, 0, 0),
        c(0, 0.073, 0.03),
        c(0.061, 0, 0),
        c(0, -0.07, 0),
        c(0, 0.04, 0.17),
        l.push(0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4));
      let p = c(0, 0.028, 0.231, 3, 1),
        u = c(-0.018, 0.04, 0.139, 3),
        S = c(0.018, 0.04, 0.139, 3),
        b = c(0, 0.056, 0.139, 3);
      l.push(u, b, p, S, b, p, u, S, p);
    }
    for (let p of [-1, 1]) {
      if (
        (e &&
          (i && f(0.041 * p, 0.055, 0.134, 0.009, 0.014, 0.014, 9),
          f(0.043 * p, 0.055, 0.134, 0.009, 0.01, 0.01, 4),
          e === 2 && f(0.0508 * p, 0.058, 0.137, 0.0021, 0.0021, 0.0021, 5),
          h(2, 5, (u, S) =>
            c(0.023 * p + 0.003 * Math.cos(6.283 * S), -0.044 - 0.141 * u, -0.016 - 0.024 * Math.sin(3.14 * u) + 0.003 * Math.sin(6.283 * S), 8, u, p),
          ),
          h(1, 1, (u, S) => c(0.023 * p + (S - 0.5) * 0.019 * u, -0.183, -0.016 + u * 0.045, 8, 1, p))),
        h(e ? 12 : 3, e ? 4 : 1, (u, S) => {
          let b = Math.max(0, u - 0.52) / 0.48;
          c(
            p * (0.028 + 0.33 * u),
            0.018 * (1 - u) + 0.013 * Math.sin(Math.PI * S),
            0.092 - 0.022 * u - 0.105 * b * b - S * (0.181 - 0.05 * u - 0.129 * b),
            1,
            u,
            S,
            0,
          );
        }),
        e === 2)
      )
        for (let u = 0; u < 17; u++) {
          let S = u / 16;
          h(5, 3, (b, y) => {
            let P = 0.063 + S * 0.184 + b * (0.016 + 0.09 * S),
              E = (y - 0.5) * (0.027 + 0.01 * b) * (1 - 0.83 * b ** 7);
            c(
              p * (P + E),
              0.004 + 0.005 * Math.sin(y * 3.14) - 0.009 * b + 45e-5 * u + 0.0026 * b * b * Math.sin(1.7 * u),
              0.035 - S * 0.02 - b * (0.174 - 0.034 * S - 0.081 * S ** 4) - E * S,
              1,
              (P - 0.028) / 0.33,
              y,
              1,
            );
          });
        }
      h(e ? 12 : 1, e ? 3 : 1, (u, S) => c(p * u * (0.031 + 0.031 * S), -0.006, -0.091 - S * (0.124 - 0.013 * u), 6, u, S, 0));
    }
    (s.setIndex(l), s.setAttribute("position", new _n(a, 3)), s.setAttribute("data", new _n(o, 4)));
    let d = ["origin", "flight", "wing", "pose"].map((p) => {
        let u = new Ai(new Float32Array((i ? 1 : wn) * 3), 3).setUsage(Nr);
        return (s.setAttribute(p, u), u);
      }),
      m = new Vt({
        uniforms: t,
        side: jt,
        transparent: r,
        depthWrite: !r,
        vertexShader: `
 uniform float sea,time;attribute vec3 origin,flight,wing,pose;attribute vec4 data;
 varying vec3 col,local;varying float tilt;varying vec4 info;varying float face;varying vec3 world;
 const bool hawk=${i},mirror=${r};
 ${MU.GLSL_JOUR}
 void main(){
 vec3 f=normalize(flight+vec3(.0000001)),r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f);
 float des=${i ? "0." : "smoothstep(6.,25.,distance(origin,cameraPosition))"}; /* MU : de loin, un peu de désordre */
 f=normalize(f+(sea>.5?.30:.10)*des*vec3(sin(pose.y*61.+time*.7),.8*sin(pose.y*83.+time*.9),0.));r=normalize(cross(f,vec3(0,1,0)));up=cross(r,f);
 float roll=wing.y+(sea>.5?.55:.16)*des*sin(time*(1.1+pose.y*1.5)+pose.y*97.);tilt=roll; r=r*cos(roll)+up*sin(roll);up=cross(r,f);
 vec3 p=position;float t=wing.x,flap=1.-wing.z;
 bool dun=sea>.5&&!hawk;
 vec3 normal=up;
 if(data.x==1.){
 if(dun)p.x*=1.098;
 if(hawk){p.x*=1.22;p.z+=.038*data.y;}
 float a=flap*(sin(t)*.98+.14)+wing.z*.12;
 float b=a+flap*(sin(t-.88)*.69-.26);
 float halfSpan=abs(p.x),elbow=min(.187,halfSpan),tip=halfSpan-elbow;
 float fold=flap*max(0.,cos(t))*.96;
 p.x=sign(p.x)*(elbow*cos(a)+tip*cos(b)*cos(fold));
 p.y+=elbow*sin(a)+tip*sin(b);p.z-=tip*sin(fold);
 float angle=mix(a,b,smoothstep(.145,.213,halfSpan));
 normal=up*cos(angle)-sign(p.x)*r*sin(angle);
 if(hawk){p.z-=abs(p.x)*pose.y*.85;p.x*=1.-pose.y*.59;p.y+=.048*pose.y;}
 if(pose.x>.5){p=vec3(sign(p.x)*(.046+.023*sin(data.y*3.14)),.022+.046*data.z-.036*data.y,.065-data.y*.231-.09*data.z);}
 }else if(data.x==6.){p.x*=.76+abs(roll)*.26+pose.z*.73;p.z+=data.z*.019*pow(data.y,4.);p.y+=data.z*(.018*sin(t*.4)+roll*p.x);if(dun)p.z*=.85;}
 else if(data.x==3.){
 if(dun){p.z+=.047*data.y;p.y-=.022*pow(data.y,3.);p.x*=.57;}
 if(hawk){p.z-=.028*data.y;p.y-=.023*pow(data.y,4.);p.x*=1.3;}
 }else if(data.x==8.){
 if(pose.x<.5){p.y*=.17;p.z-=data.y*.126;p.x=sign(p.x)*(.017+.28*(abs(p.x)-.023));}
 else{p.z+=data.z*.041*sin(t)*data.y;p.y+=.027*max(0.,data.z*cos(t))*data.y;}
 }else if(dun&&data.x==2.){p.z*=.98+.02*smoothstep(-.05,.08,p.z);p.y*=1.+.055*(1.-smoothstep(.0,.08,p.z));}
 if(pose.x>.5&&data.x!=8.){
 float probe=.87*pow(max(0.,sin(time*5.+pose.y*67.)),3.);
 p.yz=mat2(cos(probe),sin(probe),-sin(probe),cos(probe))*p.yz;}
 float d=distance(origin,cameraPosition);
 float scale=hawk?2.54:${MU.ECHELLE};
 vec3 offset=(r*p.x+up*p.y+f*p.z)*scale;
 world=origin+offset;
 if(mirror){world.y=-world.y;world.x+=.052*sin(53.*world.z+time*3.);}
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 info=data;local=position;
 vec3 n=normalize(r*data.y+up*data.z+f*data.w+.0001);
 vec3 view=normalize(cameraPosition-origin);
 face=dot(normal,view);
 float spec=dot(n,view);
 float light=max(0.,dot(n,normalize(vec3(.6,.9,-.35))));
 col=mix(vec3(.115,.073,.154),vec3(.035,.21,.172),.5+.5*sin(spec*7.+position.z*17.))*(.46+light*.85)+.12*pow(1.-abs(spec),4.);
 if(data.x==1.)col=mix(vec3(.144,.146,.16),vec3(.039,.032,.05),data.y)+.04*sin(data.z*3.14);
 if(data.x==6.)col=vec3(.084,.071,.086);
 if(dun){ /* MU : gris perle, éclairé par le couchant ; de loin, la moyenne d'un battement */
 float roulis=dot(up,view),moy=mix(face,roulis*.8,smoothstep(3.,12.,d));
 bool corps=data.x==2.||data.x==7.;
 vec3 creux=normalize(r*position.x+up*(position.y-.005)+f*position.z*.12+.0001);
 float dessous=corps?-data.z:data.x==0.?-dot(creux,up)*1.4:-moy*1.6;
 vec3 nn=corps?n:data.x==0.?creux:normalize(mix(normal,up,smoothstep(3.,12.,d))*(face>=0.?1.:-1.)+view*.35);
 vec3 plume=muPlume(dessous,pose.y);
 if(data.x==1.)plume*=(1.-.30*data.y*data.y)*(.80+.24*sin(3.14*clamp(data.z*.8+.12,0.,1.)))*(1.-.13*smoothstep(.45,.62,data.y));
 if(data.x==6.)plume*=.72+.2*data.y;
 col=muPerle(plume,nn);
 }
 if(hawk){
 vec3 back=hawk?vec3(.15,.193,.24):vec3(.37,.32,.28);
 vec3 white=hawk?vec3(.84,.72,.54):vec3(.99,.967,.91);
 float lower=data.x==2.||data.x==7.?-data.z:-face*3.;if(data.x==0.)lower=-face*1.6;
 col=mix(back,white,smoothstep(-.35,.35,lower))*(.78+.22*light);
 if(data.x==1.)col=mix(back*(1.-.41*data.y),white,smoothstep(-.035,.19,-face)*.91);
 if(hawk&&data.x==2.&&position.z>.071)col=mix(col,vec3(.051,.064,.095),smoothstep(.068,.1,position.z));
 if(hawk&&data.x==1.)col*=.44+.5*(1.-data.y);
 if(hawk&&data.x==6.)col=vec3(.19,.18,.17);
 if(data.x==9.)col=vec3(1.,.75,.24);
 }
 if(data.x==3.)col=hawk?vec3(.82,.56,.11)*(1.-data.y*.87):vec3(.12,.099,.085);
 if(data.x==4.||data.x==8.)col=vec3(.016,.012,.014);
 if(data.x==5.)col=vec3(.96,.91,.72);
 if(!dun&&!hawk&&data.x==2.){ /* MU : robe d'étourneau, pourpre au cou, verte au manteau, bleu-noir au ventre, bordée par le couchant */
 float cou=smoothstep(.045,.10,position.z),dos=smoothstep(-.5,.5,data.z);
 float jeu=.5+.5*sin(spec*6.+position.z*21.+data.y*2.);
 vec3 iris=mix(mix(vec3(.05,.10,.26),vec3(.03,.38,.25),dos),mix(vec3(.40,.10,.46),vec3(.13,.16,.42),jeu),cou*.85);
 iris=mix(iris,iris.zxy,.22*jeu);
 float ciel=.5+.5*n.y;
 col=vec3(.026,.022,.030)+iris*(.16+.52*ciel*ciel)*(.42+.95*pow(max(0.,spec),1.5));
 col+=vec3(1.,.50,.20)*pow(1.-abs(spec),2.5)*(.10+.55*max(0.,dot(n,muSoleil(0.))));
 }
 if(!dun&&!hawk&&data.x==1.&&face<0.)col=mix(col,vec3(.20,.155,.135),.5*(1.-.5*data.y));
 if(!dun&&!hawk)col=mix(col,vec3(.048,.038,.056),smoothstep(3.,21.,d));
 if(dun)col=mix(col,vec3(.72,.58,.5),min(.14,d*.0011));else col+=min(.075,d*.00032);
 }`,
        fragmentShader: `
 varying vec3 col,local,world;varying float tilt;varying vec4 info;varying float face;uniform float night,sea,time,style,power;
 void main(){vec3 c=col;float part=floor(info.x+.5);
 ${
   r
     ? `
 vec3 p=cameraPosition+(world-cameraPosition)*cameraPosition.y/(cameraPosition.y-world.y);
 float r=sin(72.*p.z+time*3.+sin(p.x*20.));
 float wet=sin(p.x*.087+1.2*sin(p.z*.087))+sin(p.z*.116-p.x*.02);
 if(wet+r*.6<-.22)discard;
 gl_FragColor=vec4(c*.76,.29+.11*r);return;`
     : ""
 }
 if(sea>.5&&part==1.&&${!i}&&info.w<.5&&face>0.){
 float bar=1.-smoothstep(.05,.12,abs(info.z-.63-.022*sin(info.y*58.)));
 c=mix(c,c*1.4+.04,bar*(1.-smoothstep(.68,.94,info.y)));}
 ${
   e === 2
     ? `
 if(part==2.||part==7.){
 vec2 uv=vec2(atan(info.y,info.z)*5.,local.z*71.);uv.x+=floor(uv.y)*.5;
 uv.y+=.21*sin(floor(uv.x)*73.);vec2 v=fract(uv)-.5;float l=length(v*vec2(1.7,1.));
 if(${i}){if(info.z<-.12&&part==2.)c*=.64+.29*sin(local.z*345.+abs(info.y)*4.);if(local.z>.075&&abs(info.y)>.54&&info.z<-.12&&abs(local.z-.121)>.013)c=vec3(.84,.77,.65);}
 else if(sea>.5){float mask=smoothstep(-.27,.1,info.z)*(1.-smoothstep(.06,.12,local.z));
 c*=1.+mask*(.13*smoothstep(.32,.54,l)-.065);
 if(local.z>.078&&abs(local.y-.068+.005*sin(46.*local.z))<.004)c+=.17;
 if(local.z>.075&&local.z<.163&&abs(local.y-.054)<.005)c*=.66;
 c+=.018*sin(local.z*1200.+90.*info.z);}
 else{ /* MU : points clairs d'automne, un par plume, en goutte ; serrés sur la tête, larges au flanc */
 vec2 id=floor(uv);float al=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);
 vec2 g=(v+vec2((al-.5)*.3,-.12+.2*fract(al*7.)))*vec2(1.9+1.3*max(0.,v.y+.2),1.15);
 float tache=(1.-smoothstep(.10,.21+.07*al,length(g)))*step(.16,al);
 float ombre=smoothstep(.30,.52,l);
 c*=1.-.42*ombre;c*=.9+.2*sin(uv.x*41.+v.y*5.);
 c=mix(c,vec3(.66,.56,.42)*(.40+.55*max(0.,.5+.5*info.z)),tache*(.86-.25*smoothstep(.12,.16,local.z)));}
 c+=.016*sin(l*17.);
 }
 if(part==1.||part==6.){float q=info.w>.5?info.z:fract(info.y*14.);float shaft=1.-smoothstep(.0,.06,abs(q-.51));
 c*=.93+.09*sin(q*3.14)-.19*pow(abs(q*2.-1.),6.);
 c+=.039*shaft+.016*sin(1650.*local.z+abs(q-.5)*18.);
 if(part==1.&&info.w<.5)c*=.78+.22*smoothstep(.0,.46,abs(local.x)*3.);
 if(sea<.5&&${!i}){ /* MU : liseré fauve des rémiges */
 float bord=smoothstep(.36,.47,abs(q-.5))*(part==1.&&info.w<.5?.35:1.);c=mix(c,vec3(.37,.25,.155),bord*(face>0.?.62:.3));}
 if(part==6.)c*=.75+.21*sin(info.y*32.);
 }
 `
     : ""
 }
 if(style>.5){
 float t=min(1.,abs(tilt)*.87);
 vec3 tint=style<1.5?mix(vec3(.025,.35,.92),vec3(.27,1.,.87),.5+.5*sin(tilt*2.8)):mix(vec3(.315,.12,.97),vec3(1.,.118,.34),t);
 if(style<1.5)tint=mix(tint,vec3(1.,.94,.76),smoothstep(.3,.96,-face));
 if(${i})tint=vec3(1.,.53,.1);
 c=power*tint*(.62+.51*abs(face)+.45*length(c));
 }
 gl_FragColor=vec4(c*(1.-.48*night),1.);}`,
      }),
      g = new Ft(s, m);
    ((g.frustumCulled = !1), n.add(g));
    let v = 0;
    return {
      push(p, u, S, X = 0, Y = 0, Z = 0, K = 0) {
        if (v >= wn) return; /* MU : X Y Z K = décalage d'un accompagnateur */
        if (i) {
          let b = p.fal;
          (d[0].setXYZ(0, b.x, b.y, b.z),
            d[1].setXYZ(0, b.u, b.v, b.w),
            d[2].setXYZ(0, b.phase, b.bank, b.path ? 0.91 : 0.58),
            d[3].setXYZ(0, 0, b.fold, b.fan),
            (v = 1));
          return;
        }
        (d[0].setXYZ(v, p.x[u] + S * p.u[u] + X, Math.max(0.14, p.y[u] + S * p.v[u] + Y), p.z[u] + S * p.w[u] + Z),
          d[1].setXYZ(v, p.u[u], p.v[u], p.w[u]),
          d[3].setXYZ(v, p.rest[u], p.seed[u], 0),
          d[2].setXYZ(v++, p.phase[u] + 2.1 * K + S * ((p.sea ? 68 : 39) + 13 * p.seed[u] + p.alarm[u] * 10), p.bank[u], p.glide[u]));
      },
      finish() {
        ((s.instanceCount = v), (g.visible = v > 0));
        for (let p of d) (p.clearUpdateRanges(), p.addUpdateRange(0, 3 * v), (p.needsUpdate = !0));
        v = 0;
      },
    };
  }
  var Hu = [
    [
      0.4322626644375096,
      137,
      48,
      2272,
      [20.433171704953878, 3.575583956885598, -3.7355599862104847],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [
      0.5070650792664841,
      139,
      1841,
      2352,
      [23.437861000418817, 3.6311267597629406, -3.8666580095345253],
      [28.841503581539687, 3.618158847556748, -10.14137748168661],
    ],
    [
      0.5270370736904996,
      139,
      1410,
      2126,
      [23.08702844437511, 3.1999051503996623, -2.9825695166764827],
      [28.841503581539687, 3.618158847556748, -10.14137748168661],
    ],
    [
      0.6923965664807256,
      141,
      1861,
      2594,
      [23.293918806815118, 4.84337063203983, -4.662628338244126],
      [29.616061765330155, 3.48336356809695, -9.44403977402934],
    ],
    [
      0.7071805444505712,
      135,
      749,
      1993,
      [15.920004309495484, 5.699604944564419, -1.9627848922800633],
      [26.212479325913755, 5.668375961271355, -12.605897026229519],
    ],
    [
      0.8358671601051285,
      131,
      2156,
      949,
      [18.593155761721103, 4.724512101580049, -1.2270686095724],
      [23.691072959693802, 7.778214833327901, -15.159467493119504],
    ],
    [
      0.8442089960901723,
      131,
      1487,
      2492,
      [15.633899797302552, 5.624740316235157, -2.3580441234158784],
      [23.691072959693802, 7.778214833327901, -15.159467493119504],
    ],
    [
      0.8512660646432698,
      129,
      2319,
      811,
      [9.246923184373335, 5.229416009642292, -6.659419450117584],
      [22.469967719708166, 8.8420988994652, -16.451859974462394],
    ],
    [
      0.8513429830634667,
      137,
      1841,
      2352,
      [22.78047827821062, 3.5321696253532795, -3.9572637306881817],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [
      0.8703693240953141,
      131,
      749,
      1993,
      [14.512892641859674, 5.756013660081717, -2.2315090750555253],
      [23.691072959693802, 7.778214833327901, -15.159467493119504],
    ],
    [
      0.8776489472222118,
      133,
      2141,
      2384,
      [12.341907484010102, 5.62911322313993, -2.231737604793632],
      [24.938475659708615, 6.718521383360719, -13.87510826397757],
    ],
    [
      0.8817659834288774,
      137,
      1011,
      1634,
      [22.336120793530146, 4.479392787248665, -3.8840828458552767],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [
      0.8834313041320488,
      127,
      362,
      2122,
      [8.673480156934396, 5.756421233967019, -2.526944344360092],
      [21.274856433590543, 9.904816170064947, -17.745170968813362],
    ],
    [
      0.8903588187666873,
      133,
      749,
      1993,
      [15.215597408309545, 5.7306591381658905, -2.0968082494926996],
      [24.938475659708615, 6.718521383360719, -13.87510826397757],
    ],
    [
      0.8974210336727854,
      137,
      1707,
      1011,
      [21.62799301118151, 4.390162242145115, -4.254103645178474],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [
      0.900081187178223,
      137,
      1410,
      2126,
      [22.402201745926632, 3.1153717128307266, -3.0575866730729575],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [
      0.9003587771198779,
      133,
      2156,
      949,
      [19.28910500257595, 4.704803504720722, -1.138693807832985],
      [24.938475659708615, 6.718521383360719, -13.87510826397757],
    ],
    [
      0.9034173938060778,
      129,
      115,
      2141,
      [10.443490273340792, 5.527363209577124, -3.0922299651481606],
      [22.469967719708166, 8.8420988994652, -16.451859974462394],
    ],
    [
      0.9133721208856733,
      135,
      1707,
      1011,
      [20.938184101129668, 4.361306754704379, -4.346964989378318],
      [26.212479325913755, 5.668375961271355, -12.605897026229519],
    ],
    [
      0.9356219564049743,
      137,
      1081,
      1849,
      [22.551355384336564, 4.73045424559499, -2.1290793342599033],
      [27.51338746447039, 4.633135978767472, -11.358948519068232],
    ],
    [0.943905196763499, 129, 1461, 671, [16.63235175561271, 5.44671810238487, -2.780260448187666], [22.469967719708166, 8.8420988994652, -16.451859974462394]],
    [
      0.9636040300040117,
      143,
      1410,
      2126,
      [24.45450320838731, 3.2942120521431586, -2.6961033823238765],
      [30.788559378108623, 3.4715614080113713, -8.33730145547884],
    ],
    [
      0.9895105543584358,
      131,
      2384,
      216,
      [12.107127373791467, 5.6289473957921246, -1.8122518462879897],
      [23.691072959693802, 7.778214833327901, -15.159467493119504],
    ],
    [
      1.0091899447359416,
      141,
      1410,
      2126,
      [23.801314968775372, 3.2409199321727273, -2.843032196515394],
      [29.616061765330155, 3.48336356809695, -9.44403977402934],
    ],
    [
      1.0198053819433017,
      133,
      1953,
      1062,
      [13.769915118224803, 5.224027361749463, -2.887743181731408],
      [24.938475659708615, 6.718521383360719, -13.87510826397757],
    ],
  ];
  var Gu = `The MIT License

Copyright (c) 2010-2012 Tween.js authors.

Easing equations Copyright (c) 2001 Robert Penner http://robertpenner.com/easing/

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
`;
  function Wu(n, e) {
    let photo = (nom) => { /* MU : décodée hors du fil ; envoyée avant la première image */
        const tx = new un();
        return ((tx.pret = MU.image(nom, !0).then((im) => { ((tx.image = im), (tx.flipY = !window.ImageBitmap || !(im instanceof ImageBitmap)), (tx.needsUpdate = !0)); }, () => {})), MU.attendues.push(tx), tx);
      },
      t = photo("images/marais.webp"),
      i = new Ft(
        new oi(2, 2),
        new Vt({
          depthWrite: !1,
          depthTest: !1,
          uniforms: { ...e, photo: { value: t }, beach: { value: photo("images/plage.webp") } },
          vertexShader: `
 varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
          fragmentShader: `
 varying vec2 st;uniform sampler2D photo,beach;uniform float sea,style;uniform float night,time,bend;uniform vec2 lens;
 float hash2(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float grain(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash2(a),hash2(a+vec2(1.,0.)),b.x),mix(hash2(a+vec2(0.,1.)),hash2(a+1.),b.x),b.y);}
 vec3 deltaMarsh(vec2 p){
 float islands=grain(p*.049)*.63+grain(p*.134)*.22+grain(p*.345)*.1+grain(p*1.52)*.05;
 float stream=abs(sin(.134*p.x+1.49*sin(.082*p.y)+islands*3.1));
 float reeds=smoothstep(.15,.23,stream+.54*(islands-.54))*smoothstep(.36,.43,islands);
 float rush=grain(p*vec2(3.2,1.67)+.13*sin(time+p.y));
 vec3 grass=mix(vec3(.052,.036,.03),vec3(.19,.12,.07),clamp(.65*rush+.45*grain(p*.46),0.,1.));
 vec3 channel=mix(vec3(.17,.14,.22),vec3(.50,.29,.24),.17+.54*grain(p*.032));
 channel+=.034*sin(5.1*p.y+sin(p.x*.62)+time*1.74)+.05*grain(p*vec2(1.,4.));
 return mix(channel,grass,reeds);
 }
 void main(){
 if(style>.5){gl_FragColor=vec4(.002,.003,.012,1.);return;}vec3 ray=mat3(transpose(viewMatrix))*vec3((st-.5)*lens,-1.);
 float lon=atan(ray.x,-ray.z),lat=atan(ray.y,length(ray.xz));
  if(sea>.5){
 float u=1.-abs(mod(.5+.69*lon,2.)-1.);
 float h=.496+lat*1.22;
 float shore=1.-smoothstep(.0,.52,abs(lon-.45));
 vec2 ground=cameraPosition.xz+ray.xz*cameraPosition.y/max(.0001,-ray.y);
 float roll=sin(h*820.+time*2.7+sin(u*32.))+sin(h*339.-time*1.7+u*50.);
 float water=1.-smoothstep(.454,.499,h);
 float y=h+water*.0012*roll;
 y=y<.075?.075*exp((y-.075)/.09):y;
 y=y>.91?.91+.086*(1.-exp(-12.*(y-.91))):y;
 vec3 c=texture2D(beach,vec2(u,y)).rgb;
 if(abs(lon)>.72){
 float fade=smoothstep(.72,1.05,abs(lon));
 c=mix(c,texture2D(beach,vec2(.13+.48*u,y)).rgb,fade);
 }
 float low=1.-smoothstep(-.42,.19,h);
 vec2 p=ground*.029;
 vec2 uv=vec2(.5,.205)+vec2(.415,.164)*(1.-2.*abs(fract(p*vec2(.24,.52)+vec2(.48,.45))-.5)*2.);
 uv+=vec2(.021*sin(p.y*3.),.012*sin(p.x*4.));
 float wet=sin(p.x*3.+1.2*sin(p.y*3.))+sin(p.y*4.-p.x*.7);
 vec3 sand=texture2D(beach,uv).rgb;
 sand=mix(sand,vec3(.47,.53,.6)+.035*sin(ground.y*11.+time*.8+p.x*8.),smoothstep(.2,1.6,wet)*.57);
 c=mix(c,sand,low);
 c=mix(c,vec3(.31,.52,.71),smoothstep(.98,1.92,h));
 c*=1.-.14*dot(st-.5,st-.5);
 gl_FragColor=vec4(mix(c,c*vec3(.38,.34,.58),night),1.);return;
 }
 float x=.5+lon*.63662;
 float u=1.-abs(mod(x,2.)-1.);
 // Change apparent depth and bank width on the far shore.
 float farBank=smoothstep(.72,1.08,abs(lon));
 u=mix(u,.07+.78*u+.065*sin(lon*4.),farBank);
 float h=.24+lat*1.41+farBank*.012*sin(9.*lon);
 if(h<.15)h=.15*exp((h-.15)/.19);
 float high=max(0.,h-.84);
 h=min(h,.84)+.154*(1.-exp(-high*6.49));
 float grass=(1.-smoothstep(.17,.41,h))*smoothstep(.24,.48,abs(u-.5));
 float wind=.65*sin(17.*u+time*1.8)+.33*sin(51.*u-time*2.7)+sin(7.*u-time*.74);
 u+=grass*(wind*.007+bend*.024)*h*3.+smoothstep(.36,1.,h)*.012*sin(time*.045+h*2.);
 float water=(1.-smoothstep(.16,.19,h))*(1.-smoothstep(.13,.25,abs(u-.59)));
 float ripple=(sin(672.*h+time*2.7+u*30.)+sin(487.*h-time*1.1+sin(u*70.)))*.0014;
 float sun=1.-smoothstep(.01,.13,abs(u-.70));
 float v=h+ripple*water+sun*.069*night*(1.-smoothstep(.29,.47,h))*smoothstep(.2,.26,h);
 
 vec3 c=texture2D(photo,vec2(u,clamp(v,.002,.998))).rgb;
 if(abs(lon)>.785){
 float cover=1.-smoothstep(.026,.085,length(vec2(u-.701,(h-.28)*.55)));
 c=mix(c,texture2D(photo,vec2(.52+(u-.70)*.48,v)).rgb,cover);
 c=mix(c,c.bgr*vec3(.69,.78,.92),.37*farBank);
 }
 vec2 sky=normalize(ray).xz;
 vec3 zenith=texture2D(photo,vec2(.5+sky.x*.45,.915+.078*sky.y)).rgb;
 c=mix(c,zenith*vec3(.84,.9,1.08),smoothstep(.11,.7,high));
 c=mix(c,vec3(.10,.09,.13),1.-smoothstep(.0,.04,h));
 if(lat<-.19){
 vec2 ground=cameraPosition.xz+ray.xz*cameraPosition.y/max(.0001,-ray.y);
 c=mix(c,deltaMarsh(ground),smoothstep(.19,.62,-lat));}
 float lum=dot(c,vec3(.30,.57,.13));
 vec3 dusk=vec3(.22,.19,.38)*lum+vec3(.50,.18,.13)*exp(-abs(h-.32)*6.)*lum;
 c=mix(c,dusk,night);c*=1.-.19*dot(st-.5,st-.5);
 gl_FragColor=vec4(c,1.);}`,
        }),
      );
    ((i.frustumCulled = !1), (i.renderOrder = -5), n.add(i));
  }
  function Xu(n) {
    let e = new Ei(),
      t = new oi(2, 2);
    ((e.index = t.index), e.setAttribute("position", t.attributes.position));
    let i = new Ai(new Float32Array(27e3), 3).setUsage(Nr);
    e.setAttribute("bird", i);
    let r = new Ft(
      e,
      new Vt({
        transparent: !0,
        depthWrite: !1,
        side: jt,
        vertexShader: `attribute vec3 bird;varying vec2 uv0;varying float strength;void main(){
 uv0=position.xy;strength=.31/(1.+bird.y*2.2);
 vec2 p=bird.xz+vec2(-.85,1.35)*bird.y+position.xy*(vec2(.21,.32)+bird.y*.065);
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.006,p.y,1.);
 }`,
        fragmentShader: `varying vec2 uv0;varying float strength;void main(){
 gl_FragColor=vec4(.042,.036,.059,strength*(1.-smoothstep(.0,1.,dot(uv0,uv0))));
 }`,
      }),
    );
    return (
      (r.frustumCulled = !1),
      n.add(r),
      (s) => {
        let a = 0;
        if (s.sea) for (let o = 0; o < s.n; o++) s.y[o] < 5 && i.setXYZ(a++, s.x[o], s.y[o], s.z[o]);
        ((e.instanceCount = a), (r.visible = !!a), a && (i.clearUpdateRanges(), i.addUpdateRange(0, a * 3), (i.needsUpdate = !0)));
      }
    );
  }
  /* MU : les bruits du milieu sont dans mu-sons.js. Ici ne reste que la musique des deux spectacles de néon : six voix, sans aucun bruit,
     créées au premier spectacle, muettes si le son est coupé, éteintes puis endormies en sortant. */
  var vt,
    kr,
    Yu = [],
    muFin = 0;
  function dc(n, e, jeu) {
    if (!vt && !jeu) return;
    if (!vt) {
      ((vt = new AudioContext()), (kr = vt.createGain()), (kr.gain.value = 0));
      let c = vt.createDynamicsCompressor();
      ((c.threshold.value = -12), (c.ratio.value = 8), kr.connect(c).connect(vt.destination));
      for (let t = 0; t < 6; t++) {
        let i = vt.createOscillator(),
          r = vt.createGain(),
          s = vt.createStereoPanner();
        ((i.type = t % 3 ? "sine" : "triangle"), (i.frequency.value = 110), (r.gain.value = 0), i.connect(r).connect(s).connect(kr), i.start(), Yu.push({ osc: i, gain: r, pan: s }));
      }
    }
    let s = vt.currentTime;
    if (!jeu) {
      muFin || ((muFin = performance.now()), kr.gain.setTargetAtTime(0, s, 0.12));
      performance.now() - muFin > 1200 && vt.state === "running" && vt.suspend();
      return;
    }
    (vt.state !== "running" && vt.resume(), (muFin = 0), kr.gain.setTargetAtTime(0.85, s, 0.12));
    let a = +MU.$("#music").value /* MU */,
      o = [0, 0, 0, 0, 0, 0],
      l = [0, 0, 0, 0, 0, 0];
    for (let m = 0; m < n.n; m++)
      if (!n.rest[m]) {
        let g = Math.max(0, Math.min(5, Math.floor(3 + (n.x[m] - n.center[0]) / (n.soie ? 20 : 8))));
        (o[g]++, (l[g] += Math.abs(n.bank[m]) + n.alarm[m]));
      }
    Yu.forEach(({ osc: m, gain: g, pan: v }, p) => {
      let u = o[p],
        S = l[p] / Math.max(u, 1),
        y = (n.sea ? 110 : 82.407) * [1, 1.5, 2, 2.5, 3, 4][p] * (1 + 0.009 * S),
        P = Math.min(0.082, u * 13e-5) * (0.26 + 0.58 * S);
      (m.frequency.setTargetAtTime(y, s, 0.18), v.pan.setTargetAtTime((p - 2.5) * 0.33, s, 0.15), g.gain.setTargetAtTime(a * P, s, 0.21));
    });
  }
  var $u = `The MIT License

Copyright \xA9 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
`;
  var re = (n) => MU.$(n) /* MU */,
    wt = G,
    nr = new Sa(),
    Qe = new Kt(36, 1, 0.025, 600),
    mc = re("#scene"),
    hi = re("#hud"),
    be = hi.getContext("2d"),
    Qt = re("#ui"),
    zt = re("#settings"),
    Oa = re("#badge"),
    Ci;
  try {
    Ci = new Ma({ canvas: mc, antialias: !0, alpha: !1, powerPreference: "high-performance" });
  } catch (n) {
    throw ((document.body.innerText = "WebGL 2 indisponible. Ouvre ce fichier dans Chrome avec l\u2019acc\xE9l\xE9ration graphique activ\xE9e."), n);
  }
  var Lt = {
    style: { value: 0 },
    power: { value: 1 },
    life: { value: 1 },
    sea: { value: 1 },
    time: { value: 0 },
    night: { value: 0 },
    bend: { value: 0 },
    lens: { value: new st() },
  };
  Wu(nr, Lt);
  var zv = Xu(nr),
    Ju = Ua(nr, 2, Lt, !0),
    Ku = Ua(nr, 0, Lt, !1, !0),
    ju = [0, 1, 2].map((n) => Ua(nr, n, Lt)),
    muSoie = MU.creerSoie({ InstancedBufferGeometry: Ei, Float32BufferAttribute: _n, InstancedBufferAttribute: Ai, DynamicDrawUsage: Nr, ShaderMaterial: Vt, Mesh: Ft, Vector2: st, Vector4: yt }, nr, Lt, wn) /* MU */,
    muO = new Float64Array(3),
    N = qn(!1) /* MU : on ouvre sur le marais */,
    tt,
    ot,
    St = !1,
    Rs = !1,
    Ct = "Trou\xE9e",
    Mn = 0,
    Ot = 0,
    $e = 1,
    ze = -1,
    er = 0,
    dn = new wt().fromArray(N.center) /* MU */,
    gc = 0,
    Zr = !1;
  var Qu,
    jr = 0,
    ef = 5600,
    Qi = -1,
    kn = new Map(),
    Gr = 0,
    tf = new wt(),
    Bv = new wt(),
    ct = new wt(),
    Mt = new wt();
  function nf() {
    ((tt = hi.width = innerWidth),
      (ot = hi.height = innerHeight),
      (Qe.aspect = tt / ot),
      Ci.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(235e4 / (tt * ot))) * MU.echelle()) /* MU */,
      Ci.setSize(tt, ot, !1));
  }
  /* MU : la définition suit la cadence (au temps) ; un juge par lieu, niveau retenu par appareil. 30 images/s au moins. */
  const muJuges = {};
  let muImposee = 0;
  const muJuge = () => {
    if (!window.QUALITE) return null;
    const cle = (MU.lieu === "plage" ? "marais" : MU.lieu) || "marais";
    return (muJuges[cle] ||= window.QUALITE.creer({
      niveaux: ["plein"], cle: "voyages-murmuration-" + cle, echelleMin: 0.75, intervalle: 2.5, prudence: !0,
      seuils: { med: 0.036, lent: 0.055, medHaut: 0.018, lentHaut: 0.0345 },
      surChange: () => muRegler(),
    }));
  };
  MU.echelle = () => muImposee || muJuge()?.echelle || 1;
  /* MU : un lieu fraîchement construit : ses nuanceurs ensemble, sans bloquer, puis une texture par image */
  MU.preparer = async (scenes) => {
    const trame = () => new Promise(requestAnimationFrame), textures = new Set();
    for (const [sc, cam] of scenes) {
      await Promise.race([Ci.compileAsync(sc, cam), new Promise((ok) => setTimeout(ok, 4000))]);
      sc.traverse((o) => { for (const u of Object.values(o.material?.uniforms || {})) u.value?.isTexture && textures.add(u.value); });
    }
    for (const t of textures) (await trame(), Ci.initTexture(t));
  };
  /* ne redimensionner que si la définition change vraiment : redimensionner efface l'image */
  const muRegler = () => Math.abs(Ci.getPixelRatio() - Math.min(2, devicePixelRatio, Math.sqrt(235e4 / (tt * ot))) * MU.echelle()) > 1e-3 && nf();
  MU.definition = (f) => ((muImposee = f || 0), muRegler()); /* le bouton « Mesurer » impose une définition ; 0 rend la main */
  MU.juger = (n) => { if (!muImposee) { const q = muJuge(); if (q) q.image(n); } };
  onresize = () => {
    (nf(), Ut.resize());
  };
  nf();
  /* MU : une caméra prêtée à un autre fichier (MU.vue) ; à la reprise, on glisse en deux secondes vers la vue de l'enfant */
  var muVue = null,
    muRetour = 0;
  const muPos = new wt(),
    muVise = new wt(),
    muCrochets = [];
  function muRegard(n) {
    if (Rt) return;
    if (muVue) (ct.copy(muPos), Mt.copy(muVise));
    else if (muRetour > 0) {
      muRetour = Math.max(0, muRetour - n / 2);
      let e = muRetour * muRetour * (3 - 2 * muRetour);
      (ct.lerp(muPos, e), Mt.lerp(muVise, e));
    }
  }
  function muApres(n) {
    let f = N.fal.stage,
      soir = N.dusk >= 0;
    muLieu || (muEtat.n === N && (f !== muEtat.f && (N.fal.mode || N.fal.path) && MU.dire("faucon", { etape: f, x: N.fal.x, y: N.fal.y, z: N.fal.z }), soir && !muEtat.soir && MU.dire("soir", {}), soir && !N.air && muEtat.air && MU.dire("coucher", { n: N.n })),
      (muEtat.n = N), (muEtat.f = f), (muEtat.soir = soir), (muEtat.air = N.air));
    for (let i = 0; i < muCrochets.length; i++) muCrochets[i](n, MU.temps);
  }
  var muEtat = { n: null, f: "", soir: !1, air: 0 };
  function rf(n) {
    if (Rt) Gv(n);
    else {
      ze >= 0 && (ze >= N.n || (!N.sea && N.rest[ze])) && (mn(), dt("L\u2019oiseau a rejoint les roseaux"));
      let e = St ? 0 : 1 - Math.exp(-n * 2.7);
      dn.lerp(Bv.fromArray(N.center), e);
      let t = Math.min(1, tt / ot / 1.53),
        i = (N.sea ? 63 : N.soie ? 164 : 94) / Math.pow(t, 0.84); /* MU */
      if (ze >= 0) {
        let r = ze;
        Mt.copy(Sn(r));
        let s = Math.atan2(N.u[r], N.w[r]);
        er += Math.atan2(Math.sin(s - er), Math.cos(s - er)) * e;
        let a = er + Mn + 1.86;
        ct.set(Math.sin(a), -0.107 + Ot, Math.cos(a))
          .normalize()
          .multiplyScalar(1.46 / Math.sqrt(t))
          .add(Mt);
      } else {
        let r = N.soie ? ft(dn.y, 25, 50) : ft(dn.y, 14, 27);
        if ((N.sea ? Mt.set(dn.x * 0.96, Math.max(1.6, dn.y), dn.z * 0.84) : Mt.set(dn.x * 0.68, r * 0.76, dn.z * 0.52), Ot > 0.5 && N.air)) {
          if (Qi < 0 || Qi >= N.n || N.rest[Qi]) {
            let a = 1 / 0;
            for (let o = 0; o < N.n; o++)
              if (!N.rest[o]) {
                let l = Sn(o).distanceToSquared(dn);
                l < a && ((a = l), (Qi = o));
              }
          }
          Qi >= 0 && Mt.lerp(Sn(Qi), Math.min(1, (Ot - 0.5) / 0.92));
        } else Qi = -1;
        let s = Math.asin((Mt.y - 1.6) / i) + Ot;
        if (
          (ct
            .set(Math.sin(Mn) * Math.cos(s), -Math.sin(s), Math.cos(Mn) * Math.cos(s))
            .multiplyScalar(i)
            .add(Mt),
          (ct.y = Math.max(N.sea ? 0.18 : 1.25, ct.y)),
          Ot > 0)
        ) {
          let a = Math.max(0.012, 1 - Ot / 1.42);
          ((ct.x = Mt.x + (ct.x - Mt.x) * a), (ct.z = Mt.z + (ct.z - Mt.z) * a), (ct.y = Math.min(ct.y, Math.max(1.25, Mt.y - 1))));
        }
      }
    }
    muRegard(n); /* MU */
    (Qe.position.copy(ct),
      Qe.lookAt(Mt),
      MU.roulis && Qe.rotateZ(MU.roulis) /* MU */,
      (Qe.zoom = muVue && !Rt ? muVue.zoom : $e * (!Rt && ze < 0 && Ot > 0 ? 1 - (0.69 * Ot) / 1.42 : 1)),
      Qe.updateProjectionMatrix(),
      Qe.updateMatrixWorld(),
      Lt.lens.value.set(2 / Qe.projectionMatrix.elements[0], 2 / Qe.projectionMatrix.elements[5]));
  }
  function Sn(n) {
    return tf.set(N.x[n] + N.u[n] * Dt, N.y[n] + N.v[n] * Dt, N.z[n] + N.w[n] * Dt);
  }
  function qr(n, e) {
    let t = -1,
      i = 1 / 0;
    for (let r = 0; r < N.n; r++)
      if (!N.rest[r] || N.sea) {
        let s = Sn(r).project(Qe);
        if (s.z > 1 || s.z < 0) continue;
        let a = ((s.x + 1) * tt * 0.5 - n) ** 2 + ((1 - s.y) * ot * 0.5 - e) ** 2;
        a < i && ((i = a), (t = r));
      }
    return t;
  }
  function sf(n, e) {
    return new wt((2 * n) / tt - 1, 1 - (2 * e) / ot, 0.5).unproject(Qe).sub(ct).normalize();
  }
  function vc(n, e, t) {
    return sf(n, e).multiplyScalar(t).add(ct);
  }
  function af(n, e, t, i) {
    let r = sf(e, t),
      s = i ? qr(e, t) : -1;
    if (i) {
      n.d = s < 0 ? ct.distanceTo(Mt) : ct.distanceTo(Sn(s));
      let l = (n.f = { strength: Ct === "Guider" ? -26 : 48, radius: ft((n.d * 0.094) / $e, 2, 16), dx: 0, dy: 0, dz: 0 });
      N.forces.push(l);
    }
    let a = n.f,
      o = vc(e, t, n.d);
    (Object.assign(a, { x: o.x, y: o.y, z: o.z, nx: r.x, ny: r.y, nz: r.z }),
      s >= 0 && Object.assign(a, { dx: N.u[s] * 0.54, dy: N.v[s] * 0.54, dz: N.w[s] * 0.54 }));
  }
  function kv(n) {
    n.f && ((n.f.end = !0), n.f.strength > 0 && performance.now() - n.start < 260 && ((n.f.strength = 70), (n.f.radius *= 1.22)));
  }
  function za() {
    let [n, e] = kn.values();
    return Math.hypot(n.x - e.x, n.y - e.y);
  }
  hi.onpointerdown = (n) => {
    if (Ut.active) {
      Ut.down(n);
      return;
    }
    if (pn) return;
    Gn && (Qr = !1) /* MU */;
    hi.setPointerCapture(n.pointerId);
    let e = n.clientX,
      t = n.clientY,
      i = { x: e, y: t, start: performance.now() };
    if ((kn.set(n.pointerId, i), Rt)) {
      if (Ha) {
        let r = qr(e, t);
        r >= 0 && pf(r);
      }
      kn.size === 2 && (Gr = za());
      return;
    }
    if (Ct === "Faucon") {
      let r = qr(e, t),
        s = vc(e, t, r < 0 ? ct.distanceTo(Mt) : ct.distanceTo(Sn(r)));
      dt(ns(N, s.x, ft(s.y, 1, 50), s.z) ? "Approche engag\xE9e" : "Le p\xE8lerin termine son passage");
      return;
    }
    if (Ct === "Suivre" && ze < 0) {
      let r = qr(e, t);
      r >= 0 ? ((jr = 0), (ze = r), (er = Math.atan2(N.u[r], N.w[r])), (Mn = Ot = 0), ($e = 1), Wn()) : dt("Le ciel est vide");
    } else if (Ct === "L\xE2che") {
      if (N.dusk >= 0) {
        dt("Relance une soir\xE9e pour les faire voler");
        return;
      }
      let r = Math.min(e, tt - e) / tt < Math.min(t, ot - t) / ot,
        s = vc(r ? (e < tt / 2 ? 0 : tt) : e, r ? t : t < ot / 2 ? 0 : ot, ct.distanceTo(Mt));
      s.y = ft(s.y, 9, 43);
      let a = N.n;
      (N.add(120, s), dt("+" + (N.n - a) + " oiseaux"), qt());
    } else (Ct === "Trou\xE9e" || Ct === "Guider") && af(i, e, t, !0);
    kn.size === 2 && (Gr = za());
  };
  hi.onpointermove = (n) => {
    if (Ut.active) {
      Ut.move(n);
      return;
    }
    let e = kn.get(n.pointerId);
    if (!e) return;
    let t = n.clientX,
      i = n.clientY,
      r = t - e.x,
      s = i - e.y;
    if (((e.x = t), (e.y = i), Rt)) {
      if (kn.size === 2) {
        let a = za();
        (yc(r * 0.35, s * 0.35, (Gr - a) * 0.011), (Gr = a));
      } else yc(r, s);
      return;
    }
    if (e.f) af(e, t, i, !1);
    else if (Ct === "Vue" || ze >= 0)
      if (kn.size >= 2) {
        let a = za();
        (($e = ft(($e * a) / Math.max(1, Gr), 0.55, 9)), (Gr = a));
      } else ((Mn -= (r / tt) * 5), (Ot = ft(Ot + (s / ot) * 2, -1.24, 1.42)));
  };
  hi.onpointerup = hi.onpointercancel = (n) => {
    if (Ut.active) {
      Ut.up(n);
      return;
    }
    let e = kn.get(n.pointerId);
    (e && kv(e), kn.delete(n.pointerId));
  };
  hi.onwheel = (n) => {
    if (!Ut.active) {
      if (Rt) return yc(0, 0, n.deltaY * 0.004);
      $e = ft($e * Math.exp(-n.deltaY * 0.001), 0.55, 9);
    }
  };
  function Ri(n, e, t, i) {
    let r = document.createElement("button");
    return (
      (r.title = e),
      r.setAttribute("aria-label", e),
      (r.innerHTML = i
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
          i +
          '"/></svg>'
        : e),
      (r.onclick = () => {
        (Ln(), t(r));
      }),
      re(n).append(r),
      r
    );
  }
  var ka = "#top",
    Va = "footer";
  Ri(ka, "Son", (n) => n.classList.toggle("on", !!MU.sons?.basculer()) /* MU */, "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14");
  Ri(
    ka,
    "Plein \xE9cran",
    () => {
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen
          ? document.documentElement.requestFullscreen().catch(() => dt("Plein \xE9cran indisponible"))
          : dt("Plein \xE9cran indisponible");
    },
    "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  );
  Ri(ka, "Masquer", lf, "M2 12Q12 -2 22 12Q12 26 2 12 M4 3l16 18");
  Ri(
    ka,
    "R\xE9glages et carnet",
    () => {
      ((sn.hidden = !0), (zt.hidden = !zt.hidden), qt());
    },
    "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10 M8 4h4v4H8z M14 10h4v4h-4z M7 16h4v4H7z",
  );
  var $r = Ri(Va, "Pause", (n) => {
      ((St = !St), (n.textContent = St ? "Reprise" : "Pause"), n.classList.toggle("on", St));
    }),
    of = Ri(Va, "\u2155 \xD7", (n) => n.classList.toggle("on", (Rs = !Rs))),
    Vv = ["Trou\xE9e", "Guider", "Vue", "Suivre", "L\xE2che"].map((n) =>
      Ri(Va, n, () => {
        (ze >= 0 && mn(),
          (Ct = n),
          Wn(),
          dt(
            {
              Trouée: "Pose un ou deux doigts dans la nu\xE9e",
              Guider: "Glisse doucement devant les oiseaux",
              Vue: "Tourne \xB7 pince pour zoomer \xB7 glisse vers le bas pour passer dessous",
              Suivre: "Touche un oiseau pour le suivre",
              Lâche: "Touche un bord pour l\xE2cher 120 oiseaux",
            }[n],
          ));
      }),
    );
  Ri(Va, "Rive", mn);
  function Wn() {
    Vv.forEach((n) => n.classList.toggle("on", Ct === n.title));
  }
  function mn() {
    ((ze = -1), (Mn = Ot = 0), ($e = 1), (Ct = "Trou\xE9e"), Wn());
  }
  /* MU : l'ancienne interface n'existe plus, rien à effacer ni à réveiller */
  function lf() {}
  function Ln() {}
  re("#restore").onclick = () => {
    ((Qt.hidden = !1), (re("#restore").hidden = !0), Ln());
  };
  function dt(n) {
    ((jr = performance.now() + 2950), (Oa.textContent = n), (Oa.hidden = !1));
  }
  zt.innerHTML = `<h2>La plume qui a chang\xE9 le ciel</h2>
<details open><summary>Un geste, deux vols</summary>Mets en pause ou choisis un instant du mus\xE9e. La plume g\xE8le le vol. Touche un oiseau, r\xE8gle le d\xE9lai et calcule. T\xE9moin conserve son cap naturel dans les deux copies. Les trois essais d\xE9marrent au d\xE9lai affich\xE9. Surprise compose une estampe avec le piqu\xE9 et 400 ms de retard.<p>Le volet partage une cam\xE9ra. Enqu\xEAte donne les interactions lues lors du premier \xE9cart de chaque individu. Les seuils de lecture se r\xE8glent s\xE9par\xE9ment. La direction est l\u2019angle entre les vitesses. Un seuil franchi suffit. La feuille ne trace que les identit\xE9s s\xE9par\xE9es dans l\u2019espace. Le cyan suit A, l\u2019ambre B.</p>Les essais ne pr\xE9jugent pas du comportement d\u2019une nu\xE9e r\xE9elle. La comparaison dure 2,7 \xE0 6 secondes selon l\u2019effectif. Elle se fait sur processeur, par pas de 1/30 s. La prise pr\xE9par\xE9e utilise le mod\xE8le de la manche II pour pr\xE9server le cadrage.</details>
<h2>Mus\xE9e d\u2019une seconde</h2>
<details open><summary>Visiter un instant</summary>Entre deux ailes ouvre un passage pr\xE9par\xE9. \xC0 0 ms, le faucon est enti\xE8rement d\xE9gag\xE9 pendant environ 30 ms autour de cet instant dans le cadrage paysage. Estimation sur poses interpol\xE9es, par comparaison des silhouettes tous les 2 ms. Essaie le triptyque \xE0 33 ms. Prise conserve les deux derni\xE8res secondes disponibles et les deux suivantes. Mus\xE9e retrouve la prise. Changer de paysage garde le m\xEAme film.<p>Fais d\xE9filer le temps ou utilise \u2212 et + par pas de 17 ms. Lecture en boucle au cinqui\xE8me. D\xE9placer lib\xE8re la cam\xE9ra. Glisse pour te d\xE9caler, \xE9carte les doigts pour avancer. Approcher puis une touche rejoint un individu. Orbite tourne autour du sujet et permet de passer du dos au ventre. Sous les plumes s\xE9lectionne un oiseau proche si n\xE9cessaire. Verrouiller fixe le regard. Fen\xEAtre retrouve le cadrage de d\xE9part.</p>Triptyque t\xE9l\xE9charge les trois images au m\xEAme endroit. Direct restitue la sc\xE8ne laiss\xE9e en attente. Reprendre ici poursuit la simulation \xE0 partir de la pose affich\xE9e.<p>Faucon active le ciblage tactile. Une deuxi\xE8me pression lance la chasse autonome, une troisi\xE8me ram\xE8ne le calme. Le passage engag\xE9 se termine avant la prochaine approche.</p></details>
<h2>Sur la rive</h2><div id="counter"></div><button id="numbers">Compteur</button><button id="freeze">Figer l\u2019heure</button><button id="sleep">Au dortoir !</button><button id="reset">Nouvelle soir\xE9e</button>
<label>Cr\xE9puscule <output></output><input id="hour" type="range" min="0" max="1" step=".001"></label>
<h2>Le vol</h2><select id="style"><option>Naturel</option><option>Chacun pour soi</option><option>Un seul voisin</option><option>Serr\xE9s comme jamais</option><option>Ballet rapide</option><option disabled>Personnel</option></select>
<div id="ranges"></div><button id="empty">Vider le ciel</button><button id="arrival">Arriv\xE9es</button>
<h2>Point de vue</h2><button id="side">Quart de tour</button><button id="below">Sous la nu\xE9e</button><button id="minus">\u2212</button><button id="plus">+</button>
<details open><summary>Gestes du promeneur</summary>Une touche br\xE8ve effraie. Maintiens deux doigts pour deux trou\xE9es. Avec Guider, avance moins vite que le vol. Dans Vue, glisse horizontalement pour tourner, verticalement pour changer de hauteur et pince pour grossir. Le zoom \xE0 deux doigts fonctionne aussi en suivi. Rive r\xE9tablit le cadrage. En pause, explore le m\xEAme instant. Pour retrouver les outils masqu\xE9s, touche l\u2019image. <p>Une soir\xE9e dure cinq minutes. Figer l\u2019heure prolonge le vol avant la descente. Nouvelle soir\xE9e retrouve le m\xEAme d\xE9part. Pour composer ta nu\xE9e, vide le ciel puis touche un bord en mode L\xE2che.</p></details>
<details><summary>Notes de terrain et cr\xE9dits</summary><p>\xC9tourneau sansonnet \xB7 Sturnus vulgaris. Ballerini et coll. (2008), <a href="https://arxiv.org/abs/0709.1916">voisinage topologique</a>. Attanasi et coll. (2014), <a href="https://arxiv.org/abs/1303.7097">propagation du virage</a>.</p><p>Sept voisins par d\xE9faut, cherch\xE9s dans 27 cases de 2,25 m, renouvel\xE9s par quarts (par huiti\xE8mes au marais) \xE0 30 pas/s. Voisinage approch\xE9, born\xE9 et parfois incomplet. Inertie filtr\xE9e et alarme locale, sans calibration de la vitesse des vagues. Le vent varie dans l\u2019espace, le p\xE9rim\xE8tre du marais infl\xE9chit le vol. Le dortoir attire par vagues. Des croisements restent possibles.</p>
<p>Paysage original g\xE9n\xE9r\xE9 avec OpenAI, prolong\xE9 par sym\xE9trie. Eau, brise et lumi\xE8re calcul\xE9es. D\xE9cor lointain sans parallaxe compl\xE8te. Plumage stylis\xE9, envergure major\xE9e au loin. En suivi, les voisins qui boucheraient l\u2019objectif sont omis \xE0 tr\xE8s courte distance. Sons synth\xE9tiques Web Audio.</p>
<p><a href="https://threejs.org/">Three.js</a> r170 \xB7 g\xE9om\xE9trie instanci\xE9e, cam\xE9ra et WebGL 2. <a href="https://threejs.org/examples/#webgl_gpgpu_birds">Exemple GPGPU</a> \xE9tudi\xE9, calcul des voisins r\xE9\xE9crit sur grille CPU. Simulation, mod\xE8les, shaders et composition sonore originaux.</p><p>B\xE9casseau variable \xB7 Calidris alpina. Dessus gris-brun, ventre clair, barre alaire blanche. Faucon p\xE8lerin \xB7 Falco peregrinus. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6123743/">Configurations du piqu\xE9</a>. <a href="https://doi.org/10.1007/s00265-015-1891-3">Hemelrijk et coll., 2015</a> proposent une explication des vagues par la r\xE9orientation. Notre mod\xE8le combine roulis et densit\xE9. Transposition aux limicoles exploratoire.</p><p><a href="https://github.com/tweenjs/tween.js">Tween.js 25.0.0</a> \xB7 acc\xE9l\xE9ration de la cam\xE9ra sur courbes de Catmull-Rom de Three.js. Prise en m\xE9moire \xE0 15 \xE9tats/s, interpolation des phases continues. Listes des voisins conserv\xE9es \xE0 la prise. Entre deux \xE9tats, la m\xE9moire du plus proche est utilis\xE9e. L\u2019estran est un d\xE9cor panoramique anim\xE9 avec reflets approch\xE9s. \xC9chelle des oiseaux amplifi\xE9e pour la lecture tactile.</p><p><a href="https://github.com/101arrowz/fflate">fflate 0.8.2</a>, Arjun Barrett, MIT \xB7 export ZIP des mesures. Web Worker et Canvas 2D natifs, trajectoires calcul\xE9es, rubans WebGL instanci\xE9s.</p><pre>${Bu}
${$u}
${Gu}</pre></details>`;
  var cf = [
    ["n", "Effectif", 0, 9e3, 1],
    ["coh", "Coh\xE9sion", 0, 3, 0.05],
    ["align", "Alignement", 0, 2, 0.05],
    ["sep", "S\xE9paration", 0, 3, 0.05],
    ["speed", "Vitesse \xB7 m/s", 4, 17, 0.5],
    ["k", "Voisins", 1, 24, 1],
  ];
  for (let [n, e, t, i, r] of cf)
    (re("#ranges").insertAdjacentHTML("beforeend", `<label>${e}<output></output><input id="${n}" type="range" min="${t}" max="${i}" step="${r}"></label>`),
      (re("#" + n).oninput = (s) => {
        let a = +s.target.value;
        (n === "n"
          ? ((N.auto = !1), a > N.n ? N.add(a - N.n, { x: -39, y: 24, z: 0 }) : (N.n = a), (N.air = N.n - N.rest.slice(0, N.n).reduce((o, l) => o + l, 0)))
          : ((N[n] = a), (re("#style").selectedIndex = 5)),
          qt());
      }));
  function qt() {
    if (muLieu) return; /* MU */
    (re("#coast").classList.toggle("on", N.sea),
      re("#reeds").classList.toggle("on", !N.sea),
      (re("#hunt").textContent = ["Faucon", "Cibler", "Chasse"][N.fal.mode]),
      re("#hunt").classList.toggle("on", !!N.fal.mode),
      (re("#sleep").textContent = N.sea ? "Retour au sol" : "Au dortoir !"),
      (re("#reset").textContent = N.sea ? "Nouvelle mar\xE9e" : "Nouvelle soir\xE9e"),
      (re("#mark").textContent = _t?.demo ? "Fen\xEAtre" : "Rep\xE8re"),
      Rt || (re("#take").textContent = Xt ? "\u25CF " + (Xt / 15).toFixed(1) + " s" : "\u25CF Prise"));
    for (let [n] of [...cf, ["hour"]]) {
      let e = re("#" + n);
      ((e.value = N[n]), (e.previousElementSibling.textContent = n === "hour" ? Math.round(N.hour * 100) + " %" : N[n]));
    }
    for (let [n, e] of [
      ["freeze", N.hold],
      ["arrival", N.auto],
      ["numbers", Zr],
      ["sleep", N.dusk >= 0],
    ])
      re("#" + n).classList.toggle("on", e);
  }
  re("#style").onchange = (n) => {
    (Object.assign(N, Ya, [{}, { coh: 0, align: 0, sep: 0.8 }, { k: 1 }, { coh: 2, sep: 0.46, k: 10 }, { speed: 15, align: 1.35 }][n.target.selectedIndex]),
      qt());
  };
  re("#hour").oninput = (n) => {
    ((N.hour = +n.target.value), qt());
  };
  re("#freeze").onclick = () => {
    ((N.hold = !N.hold), qt());
  };
  re("#arrival").onclick = () => {
    ((N.auto = !N.auto), qt());
  };
  re("#numbers").onclick = () => {
    ((Zr = !Zr), qt());
  };
  re("#sleep").onclick = () => {
    (N.sleep(), (zt.hidden = !0), qt());
  };
  re("#reset").onclick = () => {
    Xt ||
      (Ii(),
      (N = qn(N.sea)),
      (Wt = []),
      (Dt = 0),
      (jr = 0),
      dn.fromArray(N.center),
      (re("#style").selectedIndex = 0),
      St && $r.click(),
      Rs && of.click(),
      mn(),
      qt(),
      (zt.hidden = !0));
  };
  re("#empty").onclick = () => {
    Xt ||
      ((Wt = []),
      (N.n = N.air = 0),
      (N.forces = []),
      (N.auto = !1),
      (N.dusk = -1),
      (N.hour = Math.min(0.8, N.hour)),
      (N.hold = !0),
      mn(),
      (Ct = "L\xE2che"),
      Wn(),
      qt(),
      (zt.hidden = !0),
      dt("Touche un bord pour commencer"));
  };
  re("#side").onclick = () => {
    ((Ct = ze < 0 ? "Vue" : "Suivre"), (Mn += Math.PI / 2), Wn(), (zt.hidden = !0));
  };
  re("#below").onclick = () => {
    (mn(), (Ct = "Vue"), (Ot = 1.42), Wn(), (zt.hidden = !0));
  };
  re("#minus").onclick = () => ($e = Math.max(0.55, $e / 1.3));
  re("#plus").onclick = () => ($e = Math.min(9, $e * 1.3));
  onkeydown = (n) => {
    if (Ut.active) {
      n.key === "Escape" && Ut.exit();
      return;
    }
    if (!pn) {
      if (Rt) {
        (n.code === "Space" && re("#play").click(), n.key === "Escape" && wc(!1));
        return;
      }
      (n.code === "Space" && (n.preventDefault(), $r.click()), n.key === "Escape" && ((zt.hidden = !0), (Qt.hidden = !1), mn()));
    }
  };
  var Sc = !1,
    Wt = [],
    _t = null,
    Xt = 0,
    Rt = !1,
    xc = null,
    Vn = 0,
    tr = !1,
    Yr = !1,
    Wr = !1,
    Ha = !1,
    yn = null,
    Xr = null,
    pn = !1;
  var at = new wt(),
    bt = new wt(),
    _c = new Map();
  function Hv() {
    if (!(Xt ? (N.tick - _t.frames[_t.zero].tick) % 2 : N.tick % 2))
      if (Xt) (_t.frames.push(Ji(N)), --Xt || ((re("#take").textContent = "\u25CF Prise"), Ga()));
      else {
        let n = Wt.length >= 32 ? Wt.shift() : {};
        Wt.push(Ji(N, n));
      }
  }
  function bc(n) {
    if ((Gn && Ii(), Xt || pn)) return;
    _c.set(N.sea, { s: N, acc: Dt });
    let e = _c.get(n);
    ((N = e?.s || qn(n)), (Dt = e?.acc || 0), (Wt = []), mn(), dn.fromArray(N.center), (zt.hidden = !0), qt());
    ((muNom = n ? "plage" : "marais"), muBoutons()); /* MU */
  }
  re("#coast").onclick = () => MU.aller("plage"); /* MU */
  re("#reeds").onclick = () => MU.aller("marais"); /* MU */
  re("#hunt").onclick = () => {
    (N.fal.mode === 2
      ? ((N.fal.mode = 0), (Ct = "Trou\xE9e"), dt(N.fal.path ? "Calme apr\xE8s ce passage" : "Vol paisible"))
      : N.fal.mode === 1
        ? ((N.fal.mode = 2), (N.fal.next = N.t + 1), (Ct = "Trou\xE9e"), dt("Chasse autonome"))
        : (ze >= 0 && mn(), (N.fal.mode = 1), (Ct = "Faucon"), dt("Touche la nu\xE9e pour d\xE9signer une zone")),
      Wn(),
      qt());
  };
  function hf() {
    return !_t || confirm("Remplacer la prise conserv\xE9e dans le mus\xE9e ?");
  }
  re("#take").onclick = () => {
    Xt ||
      pn ||
      !hf() ||
      (Wt.length && N.tick - Wt.at(-1).tick === 1 && Wt.pop(),
      (!Wt.length || Wt.at(-1).tick !== N.tick) && Wt.push(Ji(N)),
      (_t = { frames: Wt, zero: Wt.length - 1, sea: N.sea, startEye: ct.clone(), startAt: Mt.clone(), z: $e }),
      (Wt = []),
      (Xt = 32),
      St && $r.click(),
      dt("Prise en cours \xB7 encore deux secondes de vol"));
  };
  re("#museum").onclick = () => {
    Xt || pn || (_t ? Ga() : uf());
  };
  re("#window").onclick = () => {
    Xt || pn || (_t?.demo ? Ga() : uf());
  };
  async function uf() {
    if (Xt || pn || !hf()) return;
    ((pn = !0), (Qt.inert = !0), (zt.hidden = !0), dt("Pr\xE9paration du passage au-dessus du chenal\u2026"));
    let n = qn(!0);
    ((n.legacy = !0), (_t = { frames: [], sea: !0, demo: !0, zero: 32 }));
    for (let e = 0; e <= 205; e++) (ws(n, e), e >= 75 && e % 2 === 1 && _t.frames.push(Ji(n)), e % 25 === 0 && (await new Promise((t) => setTimeout(t, 0))));
    ((pn = !1), (Qt.inert = !1), Ga());
  }
  function Ga() {
    ((sn.hidden = !0),
      (xc = { s: N, paused: St, acc: Dt, zoom: $e, yaw: Mn, pitch: Ot, mode: Ct, selected: ze, track: dn.clone(), followAngle: er }),
      ir(),
      re("#bones").classList.remove("on"),
      (N = qn(_t.sea)),
      (Dt = 0),
      (St = !0),
      (Rt = !0),
      (tr = !1),
      (ze = -1),
      (Ha = Wr = !1),
      (zt.hidden = !0),
      (Qt.hidden = !1),
      document.body.classList.add("review"),
      (re("#film").hidden = !1),
      (re("#scrub").max = _t.frames.length - 1),
      Hn(_t.zero),
      (jr = 0),
      ($e = 1),
      _t.demo
        ? ff(1)
        : (at.copy(_t.startEye),
          bt.copy(_t.startAt),
          ($e = _t.z),
          (Xr = { e: at.clone(), a: bt.clone(), t: Vn, z: $e }),
          Un(!0),
          dt("Glisse le curseur pour remonter le vol")),
      qt());
  }
  function wc(n) {
    let e = xc;
    ((Rt = !1),
      (tr = !1),
      (yn = null),
      (re("#film").hidden = !0),
      document.body.classList.remove("review"),
      n
        ? ((Wt = []), (Dt = 0), (St = !1), dn.fromArray(N.center), mn(), N.forces.forEach((t) => (t.end = !0)), _c.delete(N.sea))
        : ((N = e.s),
          (St = e.paused),
          (Dt = e.acc),
          ($e = e.zoom),
          (Mn = e.yaw),
          (Ot = e.pitch),
          (ze = e.selected),
          dn.copy(e.track),
          (Ct = e.mode),
          (er = e.followAngle)),
      (xc = null),
      ($r.textContent = St ? "Reprise" : "Pause"),
      $r.classList.toggle("on", St),
      (jr = 0),
      Wn(),
      qt(),
      Ln());
  }
  re("#exit").onclick = () => wc(!1);
  re("#branch").onclick = () => wc(!0);
  function Hn(n) {
    ((Vn = ft(n, 0, _t.frames.length - 1)),
      Ca(N, _t.frames, Vn),
      ze >= N.n && (ze = -1),
      (re("#scrub").value = Vn),
      (re("#stamp").textContent = ((N.t - _t.frames[_t.zero].t) * 1e3).toFixed(0) + " ms"));
  }
  function ir() {
    ((tr = !1), (re("#play").textContent = "\u25B6"));
  }
  re("#scrub").oninput = (n) => {
    (ir(), Hn(+n.target.value));
  };
  re("#back").onclick = () => {
    (ir(), Hn(Vn - 0.25));
  };
  re("#next").onclick = () => {
    (ir(), Hn(Vn + 0.25));
  };
  re("#play").onclick = () => {
    ((tr = !tr), (re("#play").textContent = tr ? "\u2161" : "\u25B6"));
  };
  function Un(n) {
    ((Sc = !1),
      re("#orbit").classList.remove("on"),
      (Yr = n),
      (yn = null),
      (Ha = !1),
      re("#locked").classList.toggle("on", Yr),
      re("#move").classList.toggle("on", !Yr),
      re("#focus").classList.remove("on"));
  }
  re("#locked").onclick = () => Un(!Yr);
  re("#move").onclick = () => Un(!1);
  re("#focus").onclick = () => {
    (Un(!1), (Ha = !0), re("#focus").classList.add("on"), dt("Touche un oiseau pour t\u2019en approcher"));
  };
  function ff(n) {
    let [, e, t, i, r, s] = Hu[n];
    (ir(),
      Hn((e - 75) / 2),
      at.fromArray(r),
      bt.fromArray(s),
      n === 1 && ((at.x += 0.053), (at.z += 0.047), (at.y -= 0.036)),
      (ze = -1),
      ($e = 0.93),
      (Xr = { e: at.clone(), a: bt.clone(), t: Vn, z: $e }),
      Un(!0));
  }
  re("#mark").onclick = () => {
    (ir(), Hn(Xr.t), at.copy(Xr.e), bt.copy(Xr.a), ($e = Xr.z), (ze = -1), Un(!0));
  };
  function Tc(n) {
    (Un(!1), (ze = -1), ($e = 1), bt.fromArray(N.center));
    let e = (N.sea ? 65 : 92) * Math.max(1, ot / tt);
    (at.copy(bt).add(new wt(...n).multiplyScalar(e)), (at.y = Math.max(1.25, at.y)));
  }
  re("#watch").onclick = () => Tc([0, -0.17, 1]);
  re("#quarter").onclick = () => Tc([1, -0.17, 0]);
  re("#dive").onclick = () => Tc([0, 0.88, 0.12]);
  function df(n, e, t) {
    (Un(!1), (yn = { p: new xs(n), a: new xs(e), elapsed: 0, duration: t }));
  }
  function pf(n) {
    ze = n;
    let e = Sn(n).clone(),
      t = new wt(N.u[n], 0, N.w[n]).normalize(),
      i = t.clone().cross(new wt(0, 1, 0)),
      r,
      s = 1 / 0;
    for (let o = 0; o < 32; o++) {
      let l = o * 2.4,
        c = o < 14 ? 1.18 : 0.91,
        h = new wt().copy(i).multiplyScalar(Math.cos(l)).addScaledVector(t, Math.sin(l));
      h.y = o === 0 ? 0.12 : 0.66 * Math.sin(o * 1.72);
      let f = e.clone().addScaledVector(h.normalize(), c);
      if (f.y < 0.14) continue;
      let d = Math.abs(Math.sin(l)) * 0.3 + 0.16 * Math.abs(h.y) + 0.018 * o;
      for (let m = 0; m < N.n; m++)
        if (m !== n) {
          let g = N.x[m] - e.x,
            v = N.y[m] - e.y,
            p = N.z[m] - e.z,
            u = g * h.x + v * h.y + p * h.z;
          if (u < -0.04 || u > c + 0.35) continue;
          let S = g * g + v * v + p * p - u * u;
          S < 0.32 && (d += 12 * Math.max(0, 0.27 - S));
        }
      d < s && ((s = d), (r = f));
    }
    r || (r = e.clone().add(new wt(1, 0.21, 0)));
    let a = at.clone().lerp(r, 0.7);
    ((a.y += Math.min(3, at.distanceTo(r) * 0.17)), ($e = 1), df([at.clone(), a, r], [bt.clone(), e.clone().addScaledVector(t, 0.2), e], 1.6));
  }
  re("#travel").onclick = () => {
    if (!N.air) return dt("Attends une envol\xE9e");
    let n = qr(tt * 0.5, ot * 0.5);
    if ((n < 0 && (n = N.rest.findIndex((s, a) => !s && a < N.n)), n < 0)) return;
    ((ze = -1), ($e = 0.91));
    let e = Sn(n).clone(),
      t = new wt(N.u[n], 0, N.w[n]).normalize(),
      i = t.clone().cross(new wt(0, 1, 0)),
      r = [-8, -4, 0, 4, 8].map((s, a) =>
        e
          .clone()
          .addScaledVector(t, s)
          .addScaledVector(i, 0.65 * Math.cos(a * 1.6)),
      );
    df(
      r,
      r.map((s) => s.clone().addScaledVector(t, 3)),
      10,
    );
  };
  re("#magic").onclick = () => {
    let n = N.fal;
    (Un(!1),
      (ze = -1),
      ($e = 0.85),
      n.mode
        ? (at.set(n.x, n.y, n.z).addScaledVector(new wt(n.u, n.v, n.w).normalize(), 0.7), bt.fromArray(N.center), dt("Dans le regard du p\xE8lerin"))
        : (bt.fromArray(N.center), at.copy(bt), (at.y = 0.07), (at.z += 0.45), dt("Au ras d\u2019une goutte")));
  };
  re("#bones").onclick = () => {
    if (((Wr = !Wr), Wr && ze < 0)) {
      let n = -1,
        e = 1 / 0;
      for (let t = 0; t < N.n; t++)
        if (!N.rest[t]) {
          let i = Sn(t),
            r = i.distanceTo(ct);
          if ((i.project(Qe), i.z > 1 || i.z < 0 || Math.abs(i.x) > 1.3 || Math.abs(i.y) > 1.3)) continue;
          let s = r + 0.8 * (i.x * i.x + i.y * i.y);
          s < e && ((e = s), (n = t));
        }
      n >= 0 ? pf(n) : dt("Choisis un oiseau en vol");
    }
    re("#bones").classList.toggle("on", Wr);
  };
  function Gv(n) {
    if (yn) {
      yn.elapsed += n;
      let e = ji.Sinusoidal.InOut(Math.min(1, yn.elapsed / yn.duration));
      (yn.p.getPoint(e, at), yn.a.getPoint(e, bt), e >= 1 && (yn = null));
    } else if (!Yr && ze >= 0) {
      let e = at.clone().sub(bt);
      (bt.copy(Sn(ze)), at.copy(bt).add(e));
    }
    (ct.copy(at), Mt.copy(bt));
  }
  re("#orbit").onclick = () => {
    (Un(!1), (Sc = !0), re("#orbit").classList.add("on"), re("#move").classList.remove("on"), dt("Glisse pour tourner autour du point vis\xE9"));
  };
  function yc(n, e, t = 0) {
    if (Yr) return;
    if (((yn = null), Sc)) {
      let l = new wa().setFromVector3(at.clone().sub(bt));
      ((l.theta -= (4 * n) / tt),
        (l.phi = ft(l.phi + (e * 3) / ot, 0.035, 3.105)),
        (l.radius = ft(l.radius * Math.exp(t * 0.34), 0.22, 175)),
        at.setFromSpherical(l).add(bt),
        (at.y = Math.max(0.035, at.y)));
      return;
    }
    ze = -1;
    let i = new wt().setFromMatrixColumn(Qe.matrixWorld, 0),
      r = new wt().setFromMatrixColumn(Qe.matrixWorld, 1),
      s = new wt().setFromMatrixColumn(Qe.matrixWorld, 2),
      a = ft(at.distanceTo(bt), 1, 12) / ot / $e,
      o = i
        .multiplyScalar(-n * a)
        .addScaledVector(r, e * a)
        .addScaledVector(s, t);
    ((o.y = Math.max(0.045 - at.y, o.y)), at.add(o), bt.add(o));
  }
  function Wv() {
    if (!(!Wr || ze < 0 || Qt.hidden || N.rest[ze]))
      for (let n of [-1, 1]) {
        let e = Vu(N, ze, n, 0)
          .map((t) => t.project(Qe))
          .map((t) => [((t.x + 1) * tt) / 2, ((1 - t.y) * ot) / 2]);
        ((be.lineWidth = 2),
          (be.strokeStyle = "#ffcb76"),
          be.beginPath(),
          e.forEach(([t, i]) => be.lineTo(t, i)),
          be.stroke(),
          e.forEach(([t, i], r) => {
            if ((be.beginPath(), (be.fillStyle = "#192334"), be.arc(t, i, 4, 0, 7), be.fill(), be.stroke(), n === 1 && r < 3)) {
              ((be.font = "bold 13px system-ui"), (be.lineWidth = 3), (be.strokeStyle = "#152331"));
              let s = ["\xC9paule", "Coude", "Poignet"][r];
              (be.strokeText(s, t + 7, i - 10 - r * 13),
                (be.fillStyle = "white"),
                be.fillText(s, t + 7, i - 10 - r * 13),
                (be.strokeStyle = "#ffcb76"),
                (be.lineWidth = 2));
            }
          }));
      }
  }
  re("#png").onclick = () => {
    ir();
    let n = Vn,
      e = +re("#interval").value * 15;
    if (n < e || n + e > _t.frames.length - 1) return dt("\xC9loigne le curseur du bord ou r\xE9duis l\u2019intervalle");
    ((yn = null), Un(!0));
    let t = document.createElement("canvas"),
      i = Math.min(1350, mc.width),
      r = Math.round((i * ot) / tt);
    ((t.width = 3 * i + 12), (t.height = r));
    let s = t.getContext("2d");
    ((s.fillStyle = "#131c25"), s.fillRect(0, 0, t.width, r));
    for (let a = 0; a < 3; a++) (Hn(n + (a - 1) * e), Kr(), s.drawImage(mc, a * (i + 6), 0, i, r));
    (Hn(n),
      Kr(),
      t.toBlob((a) => {
        if (!a) return dt("Export indisponible");
        let o = document.createElement("a");
        ((o.download = "Triptyque.png"),
          (o.href = URL.createObjectURL(a)),
          o.click(),
          setTimeout(() => URL.revokeObjectURL(o.href), 6e4),
          dt("Triptyque PNG \xB7 " + t.width + " \xD7 " + r));
      }));
  };
  var Jr = "",
    Is = 0,
    Gn = 0,
    Ac = 0,
    Qr = !1,
    mf = !1,
    gf = 0,
    Ba = !0,
    vf = 0,
    Xv = uu(nr, Lt),
    sn = re("#stage");
  function Ii() {
    (Gn && ((N.hold = mf), (N.fal.mode = gf), (Gn = 0), (Qr = !1)), (re("#pilot").hidden = !0), (re("#endShow").hidden = !0));
  }
  function rr(n) {
    ((Is = n),
      re("#lit").classList.toggle("on", !!n),
      re("#natural").classList.toggle("on", !n),
      re("#trail").classList.toggle("on", Ba),
      (re("#lights").textContent = n ? "\u2726 N\xE9on" : "N\xE9on"),
      (Jr = ""));
  }
  re("#lights").onclick = () => {
    ((zt.hidden = !0), (sn.hidden = !sn.hidden));
  };
  re("#stageClose").onclick = () => (sn.hidden = !0);
  re("#natural").onclick = () => {
    (Ii(), rr(0), (sn.hidden = !0));
  };
  re("#lit").onclick = () => {
    (Ii(), rr(N.sea ? 1 : 2), (sn.hidden = !0));
  };
  re("#trail").onclick = () => {
    ((Ba = !Ba), rr(Is));
  };
  re("#light").oninput = () => (Jr = "");
  re("#life").oninput = () => (Jr = "");
  function xf(n) {
    Xt ||
      pn ||
      (Ii(),
      N.sea !== (n === 1) && bc(n === 1),
      (N.dusk >= 0 || !N.n) && re("#reset").click(),
      St && $r.click(),
      Rs && of.click(),
      mn(),
      (Gn = n),
      (Qr = !0),
      (Ac = 0),
      (vf = N.t),
      (mf = N.hold),
      (gf = N.fal.mode),
      (N.hold = !0),
      n === 2 ? ((N.fal.mode = 2), (N.fal.next = N.t + 7)) : (N.fal.mode = 0),
      rr(n),
      (sn.hidden = !0),
      (re("#pilot").hidden = re("#endShow").hidden = !1),
      dt(n === 1 ? "I \xB7 Les mar\xE9es d\u2019argent" : "II \xB7 L\u2019onde et la braise"));
  }
  re("#silver").onclick = () => xf(1);
  re("#ember").onclick = () => xf(2);
  re("#pilot").onclick = () => {
    ((Qr = !0), (ze = -1), (sn.hidden = !0), (Ct = "Trou\xE9e"), Wn());
  };
  re("#endShow").onclick = () => {
    (Ii(), rr(0), mn(), (sn.hidden = !0));
  };
  function qv() {
    if (!Gn || Rt) return;
    let n = (Ac = Math.max(0, N.t - vf));
    if (n >= 180) {
      (Ii(), rr(0), mn(), dt("Fin du spectacle"));
      return;
    }
    if (!Qr || ze >= 0) return;
    let e = Math.sin;
    Gn === 1
      ? ((Mn = 0.64 * e(n * 0.09) + 0.31 * e(n * 0.027)), (Ot = -0.12 + 0.18 * e(n * 0.07)), ($e = 1.09 + 0.24 * e(0.134 * n) + 0.06 * e(n * 0.25)))
      : ((Mn = 0.052 * n + 0.31 * e(0.14 * n)), (Ot = -0.36 + 0.56 * e(n * 0.061)), ($e = 0.94 + 0.2 * e(n * 0.13)));
  }
  function Yv() {
    let n = Rt || Ut.active ? 0 : Is;
    ((Lt.style.value = n), (Lt.power.value = +re("#light").value), (Lt.life.value = +re("#life").value));
    let e = Ac;
    (Gn &&
      n &&
      ((Lt.life.value *= Gn === 1 ? 0.7 + 0.32 * Math.cos(e * 0.112) : 0.92 - 0.43 * Math.cos(e * 0.19)), (Lt.power.value *= 0.82 + 0.17 * Math.sin(e * 0.27))),
      Xv(N, n, Ba));
  }
  function Zv(n, e) {
    (ct.copy(n),
      Mt.copy(e),
      Qe.position.copy(ct),
      Qe.lookAt(Mt),
      (Qe.zoom = 1),
      Qe.updateProjectionMatrix(),
      Qe.updateMatrixWorld(),
      Lt.lens.value.set(2 / Qe.projectionMatrix.elements[0], 2 / Qe.projectionMatrix.elements[5]));
  }
  function pc(n, e, t = 10, i = "") {
    n.project(Qe);
    let r = ((n.x + 1) * tt) / 2,
      s = ((1 - n.y) * ot) / 2;
    n.z > 1 ||
      n.z < 0 ||
      (be.beginPath(),
      be.arc(r, s, t, 0, Math.PI * 2),
      (be.strokeStyle = "#111b"),
      (be.lineWidth = 3.5),
      be.stroke(),
      (be.strokeStyle = e),
      (be.lineWidth = 1.7),
      be.stroke(),
      i &&
        ((be.font = "bold 14px system-ui"),
        (be.lineWidth = 3),
        (be.strokeStyle = "#111"),
        be.strokeText(i, r + t + 4, s),
        (be.fillStyle = e),
        be.fillText(i, r + t + 4, s)));
  }
  var Ut = zu({
    current: () => ({ s: N, selected: ze }),
    cam: Qe,
    pick: qr,
    wake: Ln,
    restore() {
      ((zt.hidden = !0), (Jr = ""), Ci.setScissorTest(!1), Ln());
    },
    blank() {
      be.clearRect(0, 0, tt, ot);
    },
    base(n) {
      (rf(0), Kr(), be.clearRect(0, 0, tt, ot), n >= 0 && !Qt.hidden && pc(Sn(n), "#ffed97", 12, "\u2116 " + (n + 1)));
    },
    view: Zv,
    half(n, e, t) {
      let i = N,
        r = Dt,
        s = ze,
        a = $e;
      ((N = n), (Dt = 0), (ze = -1), ($e = 1));
      let o = Math.round(tt * t);
      (Ci.setScissorTest(!0),
        Ci.setScissor(e === "A" ? 0 : o, 0, e === "A" ? o : tt - o, ot),
        Kr(),
        Ci.setScissorTest(!1),
        (N = i),
        (Dt = r),
        (ze = s),
        ($e = a));
    },
    mark(n, e, t, i) {
      if ((be.clearRect(0, 0, tt, ot), !Qt.hidden))
        for (let r of ["A", "B"]) {
          let { n: s, a } = n[r],
            o = r === "A" ? "#65efff" : "#ffb05b";
          (be.save(), be.beginPath(), be.rect(r === "A" ? 0 : tt * i, 0, r === "A" ? tt * i : tt * (1 - i), ot), be.clip());
          for (let l = 0; l < s; l++) l !== e && Ui(n, l, t) && pc(new wt(a[l], a[l + s], a[l + s * 2]), o, 3);
          (pc(new wt(a[e], a[e + s], a[e + 2 * s]), o, 16, "\u2116 " + (e + 1)), be.restore());
        }
    },
  });
  re("#quill").onclick = () => {
    pn || Xt || ((sn.hidden = !0), (zt.hidden = !0), Ut.open());
  };
  Ii();
  rr(0);
  Qt.addEventListener("pointerdown", Ln, !0);
  Wn();
  Ln();
  qt();
  var Mc = performance.now(),
    Dt = 0,
    Na = 0,
    Fa = Mc;
  function Ec(n) {
    MU.juger(n); /* MU */
    let e = Math.min(0.1, (n - Mc) / 1e3);
    Mc = n;
    if (muLieu) {
      (muPas(e), muApres(e), requestAnimationFrame(Ec));
      return;
    }
    if (Ut.active) {
      (Ut.render(e), Na++ % 3 === 0 && dc(N, Qe, !1), requestAnimationFrame(Ec));
      return;
    }
    if ((qv(), !St && !pn)) for (Dt += e * (Rs ? 0.2 : MU.vitesseChoisie) * (MU.ralenti || 1) /* MU : le ralenti du faucon */; Dt >= Bt && !Rt; ) (N.step(), (Dt -= Bt), Hv());
    (Rt && tr && Hn((Vn + e * 3 * (Rs ? 0.2 : MU.vitesseChoisie)) % (_t.frames.length - 1)), muApres(e) /* MU */, rf(e));
    let t = St ? [N.sea, N.t, N.tick, N.n, N.hour, ze, N.fal.mode, tt, ot, $e, Qe.zoom, ...ct, ...Mt].join("/") : null;
    ((!St || t !== Jr || n - Fa > 750) && Kr(), (Jr = t), $v(n));
  }
  function Kr() {
    (Yv(),
      (Lt.sea.value = +N.sea),
      (Lt.time.value = N.t + Dt),
      (Lt.night.value = Math.max(N.hour, N.dusk < 0 ? 0 : Math.min(1, (N.t - N.dusk) / 33))),
      (Lt.bend.value = Rt ? 0 : Lt.bend.value * 0.9 + ft((ef - N.air) * 0.02, 0, 1) * 0.23),
      (ef = N.air));
    /* MU : au loin le grain, près de l'œil l'oiseau en volume, un fondu entre les deux */
    let suite = Rt && _t.demo ? 0 : Ut.active ? 0.4 : 1,
      loin = MU.FONDU[0],
      pres = MU.FONDU[1],
      prochesSuite = suite === 1 ? pres + 5 : 0,
      U = muSoie.uniformes;
    ((MU.soie = muSoie), (U.suite.value = suite), (U.loupe.value = Qe.zoom), U.ecran.value.set(mc.width, mc.height), (U.foyer.value = 0.5 * mc.height * Qe.projectionMatrix.elements[5]));
    let voir = (n, t, x, y, z, k) => {
      let e = tf.set(N.x[n] + N.u[n] * Dt + x, N.y[n] + N.v[n] * Dt + y, N.z[n] + N.w[n] * Dt + z);
      if (!Lt.style.value && N.sea && t < 15 && N.y[n] < 8 && ct.y > 0.1) Ku.push(N, n, Dt, x, y, z, k);
      if (MU.tropPres && t < MU.tropPres && !N.sea) return; /* MU : en vol, l'escorte de mu-vol.js tient la place des plus proches */
      e.project(Qe);
      if (
        (!Rt && ze >= 0 && (n !== ze || k) && t * $e < ct.distanceTo(Mt) + 0.14 && (t * $e < 0.62 || k || Math.hypot(e.x * Qe.aspect, e.y) < 0.6 + 0.38 / t)) ||
        e.z > 1 ||
        e.z < 0 ||
        Math.abs(e.x) > 1.3 ||
        Math.abs(e.y) > 1.3
      )
        return;
      ju[t < 2.7 || (n === ze && !k) ? 2 : t < 10 || (N.sea && N.rest[n] && t < 21) ? 1 : 0].push(N, n, Dt, x, y, z, k);
    };
    for (let n = 0; n < N.n; n++) {
      let pose = N.rest[n];
      if (pose && !N.sea) continue;
      let a = N.x[n] + N.u[n] * Dt - ct.x,
        b = N.y[n] + N.v[n] * Dt - ct.y,
        c = N.z[n] + N.w[n] * Dt - ct.z,
        t = Math.sqrt(a * a + b * b + c * c) / Qe.zoom;
      if (!pose && t > loin - 6) muSoie.pousse(N, n, Dt);
      if (pose || t < pres || n === ze) voir(n, t, 0, 0, 0, 0);
      if (!pose && t < prochesSuite)
        for (let k = 1; k < muSoie.nombre; k++) {
          MU.ecart(N, n, k, N.t + Dt, muO);
          let g = Math.hypot(a + muO[0], b + muO[1], c + muO[2]) / Qe.zoom;
          g < pres && N.y[n] > 1.2 && voir(n, g, muO[0], muO[1], muO[2], k);
        }
    }
    muSoie.finir(N.sea && !Lt.style.value && ct.y > 0.1);
    ((N.fal.mode || N.fal.path) && Ju.push(N, 0, 0), Ju.finish(), Ku.finish());
    for (let n of ju) n.finish();
    (zv(Lt.style.value ? { sea: !1 } : N), Ci.render(nr, Qe));
  }
  let muLents = 0;
  const muLent = (g) => { /* MU */
    muLents = g < 38 && !document.hidden ? muLents + 1 : 0;
    muLents > 3 && ((muLents = 0), muSoie.alleger());
  };
  function $v(n) {
    if ((be.clearRect(0, 0, tt, ot), !Qt.hidden)) {
      for (let t of N.forces)
        if (!t.end) {
          let i = tf.copy(t).project(Qe);
          ((be.strokeStyle = "#fff9"), (be.lineWidth = 1.5), be.beginPath(), be.arc(((i.x + 1) * tt) / 2, ((1 - i.y) * ot) / 2, 19, 0, 6.29), be.stroke());
        }
    }
    if ((Rt && Wv(), !N.sea && !Rt && N.t % 137 > 73 && N.t % 137 < 78 && ze < 0 && Math.abs(Mn) < 0.2 && Ot === 0)) {
      let t = ((N.t % 137) - 73) / 5;
      (be.save(),
        be.translate(tt * t, ot * (0.84 - 0.04 * Math.sin(6 * t))),
        be.rotate(-0.08),
        (be.fillStyle = "#13242a"),
        be.beginPath(),
        be.ellipse(0, 0, 11, 5, 0, 0, 7),
        be.fill(),
        (be.fillStyle = "#0097ab"),
        be.fillRect(-8, -4, 15, 3),
        (be.fillStyle = "#e9873c"),
        be.fillRect(2, 1, 6, 3),
        (be.fillStyle = "#151419"),
        be.beginPath(),
        be.moveTo(6, -4),
        be.lineTo(22, -3),
        be.lineTo(6, -1),
        be.fill(),
        be.beginPath(),
        be.moveTo(-7, 0),
        be.lineTo(-14, 17 * Math.sin(N.t * 66)),
        be.lineTo(4, 0),
        be.fill(),
        be.restore());
    }
    (Na++ % 2 === 0 && dc(N, Qe, !!(Gn && Is && !St && !Rt && MU.sons?.actif)) /* MU */, n - Fa > 750 && (St || ((gc = Math.round((Na * 1e3) / (n - Fa))), muLent(gc) /* MU */), (Fa = n), (Na = 0), qt()));
    let e = (N.fal.mode ? N.fal.stage + " \xB7 " : "") + N.air + " en vol \xB7 " + (N.n - N.air) + " pos\xE9s \xB7 " + (St ? "pause" : gc + " i/s");
    (re("#counter").textContent !== e && (re("#counter").textContent = e),
      n > jr &&
        ((Oa.hidden = !Zr && ze < 0),
        (Oa.textContent = (ze >= 0 ? (N.sea ? "B\xE9casseau \u2116 " : "Sansonnet \u2116 ") + (ze + 1) + "   " : "") + (Zr ? e : ""))),
      requestAnimationFrame(Ec));
  }
  window.inspectMarsh = () => ({
    paint: ss,
    plate: rs,
    labUI: Ut,
    style: Is,
    show: Gn,
    autoCam: Qr,
    s: N,
    cam: Qe,
    fps: gc,
    selected: ze,
    mode: Ct,
    paused: St,
    zoom: $e,
    step: N.step,
    review: Rt,
    clip: _t,
    seek: Hn,
    windowView: ff,
    viewEye: at,
    viewAt: bt,
    cursor: Vn,
    draw: Kr,
    ring: Wt,
    remaining: Xt,
    prepare: ws,
  });
  /* MU : l'interface du contrat. */
  var muLieu = null,
    muNom = "marais",
    muT = 0;
  var muDoigts = new Set();
  class DataTexture extends un {
    constructor(data = null, width = 1, height = 1, format, type) {
      (super(null, void 0, void 0, void 0, 1003, 1003, format, type),
        (this.isDataTexture = !0),
        (this.image = { data, width, height }),
        (this.generateMipmaps = !1),
        (this.flipY = !1),
        (this.unpackAlignment = 1));
    }
  }
  class CanvasTexture extends un {
    constructor(c) {
      (super(c), (this.isCanvasTexture = !0), (this.needsUpdate = !0));
    }
  }
  const muBoutons = () => {
    for (const nom of ["verger", "pre"]) {
      const l = MU.lieux[nom];
      if (!l || document.getElementById("lieu-" + nom)) continue;
      const b = document.createElement("button");
      ((b.id = "lieu-" + nom), (b.textContent = l.titre || nom), (b.onclick = () => MU.aller(nom)), re("#places").append(b));
    }
    for (const [id, nom] of [
      ["coast", "plage"],
      ["reeds", "marais"],
      ["lieu-verger", "verger"],
      ["lieu-pre", "pre"],
    ])
      document.getElementById(id)?.classList.toggle("on", nom === muNom);
  };
  function muSortir() {
    if (!muLieu) return;
    const l = muLieu;
    ((muLieu = null), muDoigts.clear(), document.body.classList.remove("ailleurs"), l.sortir?.());
    (Ci.setRenderTarget(null), Ci.setScissorTest(!1), (Ci.autoClear = !0), Ci.setClearColor(0, 1), nf(), (Mc = performance.now()));
  }
  Object.assign(MU, {
    T: {
      Scene: Sa, PerspectiveCamera: Kt, OrthographicCamera: Ml, Mesh: Ft, Group: Mr, Object3D: In, PlaneGeometry: oi, BufferGeometry: Ti, InstancedBufferGeometry: Ei,
      BufferAttribute: hn, InstancedBufferAttribute: Ai, Float32BufferAttribute: _n, ShaderMaterial: Vt, Texture: un, TextureLoader: ys, DataTexture, CanvasTexture,
      WebGLRenderTarget: si, Vector2: st, Vector3: G, Vector4: yt, Matrix3: Ye, Matrix4: Et, Quaternion: wi, Color: rt, CatmullRomCurve3: xs,
      FrontSide: 0, BackSide: 1, DoubleSide: 2, NoBlending: 0, NormalBlending: 1, AdditiveBlending: 2, MultiplyBlending: 4, CustomBlending: 5,
      ZeroFactor: 200, OneFactor: 201, SrcAlphaFactor: 204, OneMinusSrcAlphaFactor: 205, DstColorFactor: 208, AddEquation: 100,
      RepeatWrapping: 1000, ClampToEdgeWrapping: 1001, MirroredRepeatWrapping: 1002, NearestFilter: 1003, LinearFilter: 1006, LinearMipmapLinearFilter: 1008,
      UnsignedByteType: 1009, FloatType: 1015, HalfFloatType: 1016, RedFormat: 1028, RGBAFormat: 1023, StaticDrawUsage: 35044, DynamicDrawUsage: 35048,
      NoColorSpace: "", SRGBColorSpace: "srgb", LinearSRGBColorSpace: "srgb-linear",
    },
    rendu: Ci,
    camera: Qe,
    scene: nr,
    nuee: () => N,
    aller(nom) {
      if (nom === muNom || pn || Xt) return muNom;
      if (nom !== "marais" && nom !== "plage" && !MU.lieux[nom]) return muNom;
      (Rt && wc(!1), Ut.active && Ut.exit(), muSortir(), (muVue = null), (muRetour = 0));
      if (nom === "marais" || nom === "plage") {
        muNom = nom;
        N.sea !== (nom === "plage") && bc(nom === "plage");
      } else {
        (Is && (Ii(), rr(0)), (sn.hidden = zt.hidden = !0), kn.clear(), N.forces.forEach((f) => (f.end = !0)), be.clearRect(0, 0, tt, ot));
        ((muNom = nom), (muLieu = MU.lieux[nom]), document.body.classList.add("ailleurs"), (Qt.hidden = !1), (muT = 0), muLieu.entrer?.());
      }
      (muRegler(), muBoutons(), Ln(), MU.dire("lieu", { nom }));
      return muNom;
    },
  });
  Object.assign(MU, {
    /* suivre l'oiseau i (un simulé) ; -1 ou rien : on le quitte. Rend l'oiseau suivi. */
    suivre(i = -1) {
      if (muLieu || Rt || Ut.active) return -1;
      MU.vue();
      if (i < 0) (ze >= 0 && mn());
      else if (i < N.n && !(N.rest[i] && !N.sea)) ((ze = i), (er = Math.atan2(N.u[i], N.w[i])), (Mn = Ot = 0), ($e = 1), (Ct = "Suivre"), (jr = 0), Wn());
      return ze;
    },
    /* placer la caméra soi-même, à rappeler à chaque image si elle bouge ; MU.vue() rend la main en douceur */
    vue(position, cible, zoom = 1) {
      if (!position) {
        muVue && ((muVue = null), (muRetour = 1));
        return;
      }
      ((muVue = muVue || { zoom }), (muVue.zoom = zoom), (muRetour = 0));
      (Array.isArray(position) ? muPos.fromArray(position) : muPos.copy(position), Array.isArray(cible) ? muVise.fromArray(cible) : muVise.copy(cible));
    },
    cible: () => Mt,
    /* la soirée du marais : heure 0…1 (figer : elle n'avance plus seule), dortoir (true : tous aux roseaux), faucon (0, 1 = chasse seule, [x,y,z] = une attaque là), nouvelle (tout recommence) */
    soiree({ heure, figer, dortoir, faucon, nouvelle } = {}) {
      if (Rt || Ut.active || Xt || pn) return null;
      (nouvelle && re("#reset").click(), heure != null && (N.hour = ft(+heure, 0, 1)), figer != null && (N.hold = !!figer));
      dortoir === !0 ? N.sleep() : dortoir === !1 && (N.dusk = -1);
      Array.isArray(faucon) ? ns(N, faucon[0], ft(faucon[1], 1, 70), faucon[2]) : faucon != null && ((N.fal.mode = faucon ? 2 : 0), faucon && (N.fal.next = N.t + 1));
      muLieu || qt();
      return { heure: N.hour, dortoir: N.dusk >= 0, faucon: N.fal.mode, etape: N.fal.stage, enVol: N.air, poses: N.n - N.air };
    },
    /* f(dt, t) à chaque image, juste avant la caméra ; rend de quoi l'enlever */
    apresPas(f) {
      muCrochets.push(f);
      return () => {
        let i = muCrochets.indexOf(f);
        i >= 0 && muCrochets.splice(i, 1);
      };
    },
    outils: (oui) => (oui ? Ln() : lf()),
  });
  /* MU : pour les menus communs (mu-menu.js) et les profils */
  MU.etat = () => ({ pause: St, lent: Rs, outil: Ct, suivi: ze, faucon: N.fal.mode, prise: Xt, prepare: pn, musee: Rt, joue: tr, verrou: Yr, orbite: Sc, approche: Ha, os: Wr,
    neon: Is, spectacle: Gn, trainees: Ba, rive: Zr, mer: !!N.sea, labo: Ut.active, instant: Vn, film: Rt && _t ? _t.frames.length - 1 : 0, demo: !!_t?.demo, prisegardee: !!_t });
  MU.zoomer = (f) => ($e = ft($e * f, 0.55, 9));
  MU.neon = (oui) => (Ii(), rr(oui ? (N.sea ? 1 : 2) : 0));
  /* l'image à l'écran, peinte à l'instant (le canevas 3D ne se garde pas d'une image à l'autre) */
  MU.photo = () => {
    Ut.active ? Ut.render(0) : muLieu ? muLieu.rendre?.(Ci) : Kr();
    const c = document.createElement("canvas"), x = c.getContext("2d");
    ((c.width = hi.width), (c.height = hi.height), (x.fillStyle = "#000"), x.fillRect(0, 0, c.width, c.height));
    for (const id of ["#scene", "#ink", "#hud"]) {
      const v = document.querySelector(id);
      v && !v.hidden && v.width && x.drawImage(v, 0, 0, c.width, c.height);
    }
    return c;
  };
  Object.defineProperties(MU, {
    suivi: { get: () => ze },
    temps: { get: () => (muLieu ? muT : N.t + Dt) },
    lieu: { get: () => muNom },
    largeur: { get: () => tt },
    hauteur: { get: () => ot },
  });
  function muPas(e) {
    const v = St ? 0 : Math.min(2, Rs ? 0.2 : MU.vitesseChoisie); /* MU : pause et vitesse des menus */
    if (v > 0) for (let k = v > 1 ? v : 1, d = v > 1 ? e : e * v; k > 0; k--) ((muT += d), muLieu.pas?.(d, muT));
    (muLieu && muLieu.rendre?.(Ci), Na++ % 6 === 0 && dc(N, Qe, !1));
  }
  const muDoigt = (type, n) => {
    if (!muLieu) return (type === "bas" && MU.dire("main", { x: n.clientX, y: n.clientY }), !1);
    if (type === "bas") {
      (hi.setPointerCapture?.(n.pointerId), muDoigts.add(n.pointerId), Ln());
    } else if (!muDoigts.has(n.pointerId)) return !0;
    type === "haut" && muDoigts.delete(n.pointerId);
    muLieu.doigt?.(type, n.clientX, n.clientY, n.pointerId, n.timeStamp);
    return !0;
  };
  for (const [ev, type] of [["onpointerdown", "bas"], ["onpointermove", "bouge"], ["onpointerup", "haut"], ["onpointercancel", "haut"]]) {
    const avant = hi[ev];
    hi[ev] = (n) => muDoigt(type, n) || avant(n);
  }
  addEventListener("load", muBoutons);
  muBoutons();
  /* MU : tout ce qui bloque se fait avant la première image, en morceaux : nuanceurs lancés ensemble et attendus sans bloquer,
     puis une texture envoyée par image. Les autres fichiers ont ajouté leurs maillages entre-temps (MU.attendues). */
  MU.pret = (async () => {
    const trame = () => new Promise(requestAnimationFrame);
    try {
      /* les autres scripts d'abord (ils ajoutent leurs maillages et leurs textures) */
      if (document.readyState !== "complete") await new Promise((ok) => addEventListener("load", ok, { once: !0 }));
      await Promise.all(MU.attendues.map((t) => t.pret));
      await Promise.race([Ci.compileAsync(nr, Qe), new Promise((ok) => setTimeout(ok, 4000))]);
      for (const t of MU.attendues) if (t.image) (await trame(), Ci.initTexture(t));
    } catch (err) {
      console.warn(err);
    }
    Mc = performance.now();
    requestAnimationFrame(Ec);
  })();
})();
/*! Bundled license information:

three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2024 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
