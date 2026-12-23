/* L'Herbier de l'infini — fr-orbite.js : nombres à grande précision et orbites de référence.
   FR.hp : virgule fixe en BigInt (natif, aucune bibliothèque). Un nombre est un BigInt v valant v / 2^b ; b (bits de fraction)
   est choisi selon la profondeur (FR.hp.bits(h)).
   FR.orbite.calculer({ fam, cx, cy, cr, ci, b, maxIt }) → Promise<{ Z: Float32Array [x0, y0, x1, y1, …], len, echappe, ms }>
     Mandelbrot : z0 = 0, c = (cx, cy). Julia : z0 = (cx, cy), c = (cr, ci). Tous en BigInt à b bits.
   Le calcul tourne dans un travailleur fabriqué depuis la source de la fonction (marche en file://), repli dans la page.
   Méthode : perturbation (K. I. Martin, 2013) ; l'orbite n'a pas besoin d'aller loin grâce au rebasage (Zhuoran, 2021). */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});

  // ---------- virgule fixe ----------
  const hp = {
    bits(h) { return Math.max(64, Math.ceil(-Math.log2(Math.max(h, 1e-300))) + 64); },
    lire(s, b) {                                   // chaîne décimale (ou nombre) → BigInt à b bits
      if (typeof s === 'bigint') return s;
      s = String(s).trim();
      if (/e/i.test(s)) {                          // notation scientifique : mantisse et exposant décimal
        const [m, ex] = s.toLowerCase().split('e');
        const neg = m[0] === '-', mm = m.replace(/^[-+]/, ''), [ip, fp = ''] = mm.split('.');
        const dig = BigInt(ip + fp || '0'), pw = Number(ex) - fp.length;
        let v = pw >= 0 ? (dig * 10n ** BigInt(pw)) << BigInt(b) : (dig << BigInt(b)) / 10n ** BigInt(-pw);
        return neg ? -v : v;
      }
      const neg = s[0] === '-'; if (neg || s[0] === '+') s = s.slice(1);
      const [ip, fp = ''] = s.split('.');
      let v = BigInt(ip || '0') << BigInt(b);
      if (fp) v += (BigInt(fp) << BigInt(b)) / 10n ** BigInt(fp.length);
      return neg ? -v : v;
    },
    texte(v, b, chiffres) {                        // BigInt à b bits → chaîne décimale
      chiffres = chiffres || Math.ceil(b * 0.30103) + 2;
      const neg = v < 0n; if (neg) v = -v;
      const B = BigInt(b), ip = v >> B, f = ((v - (ip << B)) * 10n ** BigInt(chiffres) + (1n << (B - 1n))) >> B;
      let fs = f.toString().padStart(chiffres, '0');
      if (fs.length > chiffres) return (neg ? '-' : '') + (ip + 1n) + '.' + '0'.repeat(chiffres);
      fs = fs.replace(/0+$/, '');
      return (neg ? '-' : '') + ip + (fs ? '.' + fs : '');
    },
    nombre(v, b) {                                 // → Number (précision double, petits nombres compris)
      if (v < 0n) return -hp.nombre(-v, b);
      if (v === 0n) return 0;
      const nb = v.toString(2).length, sh = nb - 62;  // garder 62 bits significatifs
      return sh > 0 ? Number(v >> BigInt(sh)) * 2 ** (sh - b) : Number(v) * 2 ** -b;
    },
    ajouter(v, b, d) {                             // v + d (d Number, petit ou grand)
      if (!d || !isFinite(d)) return v;
      const e = Math.floor(Math.log2(Math.abs(d))) - 52;
      const m = BigInt(Math.round(d / 2 ** e)), sh = e + b;
      return v + (sh >= 0 ? m << BigInt(sh) : m >> BigInt(-sh));
    },
    ecart(a, b0, b) { return hp.nombre(a - b0, b); },   // (a − b0) en Number : exact pour un petit écart
    changer(v, de, vers) { return vers >= de ? v << BigInt(vers - de) : v >> BigInt(de - vers); },
    chiffres(h) { return Math.max(8, Math.ceil(-Math.log10(Math.max(h, 1e-300))) + 6); }
  };
  FR.hp = hp;

  // ---------- orbite (fonction autonome : copiée telle quelle dans le travailleur) ----------
  function ORBITE_NOYAU() {
    // m : { fam: 'M' | 'J', cx, cy, cr, ci (BigInt), b, maxIt, rayon } → { Z: Float32Array, len, echappe }
    function calculer(m) {
      const B = BigInt(m.b), N = m.maxIt | 0, Z = new Float32Array(2 * (N + 1)), R2 = m.rayon || 1e8;
      let x, y, cr, ci;
      if (m.fam === 'J') { x = m.cx; y = m.cy; cr = m.cr; ci = m.ci; } else { x = 0n; y = 0n; cr = m.cx; ci = m.cy; }
      const sh = m.b > 60 ? BigInt(m.b - 60) : 0n, k = m.b > 60 ? 2 ** -60 : 2 ** -m.b;
      // un point de l'orbite qui repasse tout près de zéro garde ses chiffres : 60 bits après la virgule n'en laisseraient aucun
      const fin = m.b <= 1000 ? 2 ** -m.b : 0, num = (v) => { const q = Number(m.b > 60 ? v >> sh : v) * k; return fin && q < 1e-6 && q > -1e-6 ? Number(v) * fin : q; };
      let n = 0, echappe = false;
      // Départ avancé (série de degré 3) : pour tout point à moins de m.R du point de référence, δ_n = a t + b t² + c t³ avec
      // t = d / m.R, tant que le terme suivant est négligeable. Ces itérations-là, communes à toute la clé, ne se calculent qu'ici.
      const T = 2 ** -13; let ouvert = m.R > 0, ar = m.fam === 'J' ? m.R : 0, ai = 0, br = 0, bi = 0, c3 = 0, c4 = 0, ry = 0.5, ryP = 0.5, serie = null;
      for (; n <= N; n++) {
        const a = num(x), bb = num(y);
        Z[2 * n] = a; Z[2 * n + 1] = bb;
        if (a * a + bb * bb > R2) { echappe = true; n++; break; }
        if (ouvert) {
          const X = 2 * a, Y = 2 * bb, m2 = a * a + bb * bb;
          const nar = X * ar - Y * ai + (m.fam === 'J' ? 0 : m.R), nai = X * ai + Y * ar;
          const nbr = X * br - Y * bi + ar * ar - ai * ai, nbi = X * bi + Y * br + 2 * ar * ai;
          const ncr = X * c3 - Y * c4 + 2 * (ar * br - ai * bi), nci = X * c4 + Y * c3 + 2 * (ar * bi + ai * br);
          const A = Math.hypot(nar, nai), Bb = Math.hypot(nbr, nbi), Cc = Math.hypot(ncr, nci);
          if (m2 > 9 || !(A < 0.02) || Cc > T * A || Bb * Bb > T * A * A) ouvert = false;
          else {
            ar = nar; ai = nai; br = nbr; bi = nbi; c3 = ncr; c4 = nci;
            const u = m2 > 1e-300 ? 2 * a * bb / m2 : 0, w = m2 > 1e-300 ? (a * a - bb * bb) / m2 : 0;      // rayures (même moyenne glissante que le nuanceur)
            ryP = ry; ry = 0.7 * ry + 0.3 * (0.5 + w * u);
            const e = Math.floor(Math.log2(A)), q = 2 ** -e;
            serie = n > 2 ? { n: n + 1, e, a: [ar * q, ai * q], b: [br * q, bi * q], c: [c3 * q, c4 * q], R: m.R, ry, ryP } : null;
          }
        }
        const nx = ((x * x - y * y) >> B) + cr;
        y = ((x * y) >> (B - 1n)) + ci; x = nx;
      }
      const len = Math.min(n, N + 1);
      if (serie && serie.n > len - 2) serie = null;
      return { Z: len * 2 < Z.length ? Z.slice(0, len * 2) : Z, len, echappe, serie, tremplin: m.R > 0 && m.fam !== 'J' && serie ? tremplin(Z, len, m.R) : null };
    }
    // Tremplin : quand un point revient tout près de zéro, il repart au début de l'orbite avec un écart δ1 minuscule ; tant que δ reste
    // petit devant Z, n itérations se font d'un coup : δ_n = P_n δ1 + Q_n d, valable si |δ1| ≤ r_n. Deux texels par n :
    // (P, exposant, log2 r_n) et (Q, exposant, rayures). Très au fond, c'est l'essentiel du calcul. (Bilinéaire, d'après Zhuoran, 2021.)
    function tremplin(Z, len, R) {
      const N = Math.min(len - 1, 1023), T = new Float32Array(2048 * 4), E = 2 ** -12; let px = 1, py = 0, pe = 0, qx = 0, qy = 0, qe = 0, lr = 1e6, ry = 0.5, n = 1;
      const poser = (n) => { T[4 * n] = px; T[4 * n + 1] = py; T[4 * n + 2] = pe; T[4 * n + 3] = lr; const o = 4 * (1024 + n); T[o] = qx; T[o + 1] = qy; T[o + 2] = qe; T[o + 3] = ry; };
      poser(1);
      for (; n < N; n++) {
        const a = Z[2 * n], b = Z[2 * n + 1], m2 = a * a + b * b, X = 2 * a, Y = 2 * b;
        const q = Math.hypot(qx, qy), r = E * 2 * Math.sqrt(m2) - (q > 0 ? 2 ** Math.min(900, Math.log2(q) + qe + Math.log2(R)) : 0);
        if (m2 > 9 || !(r > 0)) break;
        lr = Math.min(lr, Math.log2(r) - Math.log2(Math.hypot(px, py)) - pe);
        let x = X * px - Y * py; py = X * py + Y * px; px = x; let e = Math.floor(Math.log2(Math.hypot(px, py))); px *= 2 ** -e; py *= 2 ** -e; pe += e;
        x = X * qx - Y * qy + 2 ** -qe; qy = X * qy + Y * qx; qx = x; e = Math.floor(Math.log2(Math.hypot(qx, qy) || 1)); qx *= 2 ** -e; qy *= 2 ** -e; qe += e;
        ry = 0.7 * ry + 0.3 * (0.5 + (m2 > 1e-300 ? (a * a - b * b) * 2 * a * b / (m2 * m2) : 0));
        poser(n + 1);
      }
      return n > 24 ? { T, n } : null;
    }
    return { calculer };
  }
  FR.ORBITE_NOYAU = ORBITE_NOYAU;

  // ---------- travailleur ----------
  // Il n'est employé qu'une fois PROUVÉ vivant (il répond « pret ») : d'ici là, les orbites courtes se calculent dans la page.
  // Une demande sans réponse au bout de DELAI repasse dans la page ; deux silences, et le travailleur est abandonné.
  let travailleur = null, essaye = false, pret = false, suivant = 1, silences = 0, repli = '';
  const DELAI = 2500, attente = new Map(), noyau = ORBITE_NOYAU();
  function abandonner(raison) {
    if (travailleur) { try { travailleur.terminate(); } catch (e) { /* rien */ } }
    travailleur = null; pret = false; repli = raison;
    for (const [id, p] of attente) { attente.delete(id); clearTimeout(p.fin); p.ok(dansLaPage(p.m)); }
  }
  function lancer() {
    essaye = true;
    try {
      const src = 'const K = (' + ORBITE_NOYAU.toString() + ')();\n' +
        'onmessage = (e) => { const t0 = performance.now(); const r = K.calculer(e.data); r.id = e.data.id; r.ms = performance.now() - t0; postMessage(r, [r.Z.buffer]); };\npostMessage({ pret: true });';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      travailleur = new Worker(url);
      travailleur.onmessage = (e) => {
        if (e.data.pret) { pret = true; return; }
        silences = 0; nTravailleur++;
        const p = attente.get(e.data.id); if (p) { attente.delete(e.data.id); clearTimeout(p.fin); p.ok(e.data); }
      };
      travailleur.onerror = () => abandonner('travailleur refusé');
      setTimeout(() => { if (travailleur && !pret) repli = 'travailleur muet'; }, DELAI);   // il pourra encore se réveiller
    } catch (e) { abandonner('travailleur refusé'); }
  }
  let nTravailleur = 0, nPage = 0;
  function dansLaPage(m) { nPage++; const t0 = performance.now(); const r = noyau.calculer(m); r.ms = performance.now() - t0; return r; }

  FR.orbite = {
    // Promise ; m.cx… peuvent être des chaînes (lues à m.b bits) ou des BigInt.
    calculer(m) {
      const b = m.b || 128;
      const q = { fam: m.fam || 'M', b, maxIt: m.maxIt || 1000, rayon: m.rayon, R: m.R || 0,
        cx: hp.lire(m.cx, b), cy: hp.lire(m.cy, b), cr: m.cr != null ? hp.lire(m.cr, b) : 0n, ci: m.ci != null ? hp.lire(m.ci, b) : 0n };
      if (m.synchrone) return Promise.resolve(dansLaPage(q));
      if (!essaye && typeof Worker !== 'undefined') lancer();
      if (!travailleur || !pret) return new Promise((ok) => setTimeout(() => ok(dansLaPage(q)), 0));
      return new Promise((ok) => {
        const id = suivant++, p = { ok, m: q };
        q.id = id; attente.set(id, p);
        p.fin = setTimeout(() => {
          if (!attente.delete(id)) return;
          if (++silences >= 2) abandonner('travailleur muet');
          ok(dansLaPage(q));
        }, DELAI);
        try { travailleur.postMessage(q); } catch (e) { abandonner('travailleur refusé'); }
      });
    },
    // Orbite en double précision (vues peu profondes : carte de c, morphoses de Julia à chaque image)
    double(fam, x0, y0, cr, ci, maxIt, rayon) {
      const Z = new Float32Array(2 * (maxIt + 1)), R2 = rayon || 1e8;
      let x = fam === 'J' ? x0 : 0, y = fam === 'J' ? y0 : 0; if (fam !== 'J') { cr = x0; ci = y0; }
      let n = 0;
      for (; n <= maxIt; n++) {
        Z[2 * n] = x; Z[2 * n + 1] = y;
        if (x * x + y * y > R2) { n++; break; }
        const nx = x * x - y * y + cr; y = 2 * x * y + ci; x = nx;
      }
      const len = Math.min(n, maxIt + 1);
      return { Z: Z.subarray(0, len * 2), len, echappe: n <= maxIt };
    },
    get releve() { return { travailleur: nTravailleur, page: nPage, etat: travailleur ? (pret ? 'vivant' : 'en attente') : essaye ? 'absent' : 'non lancé' }; },
    get repli() { return pret ? '' : repli; },     // '' : tout va bien ; sinon la raison (diagnostic)
    fermer() { if (travailleur) travailleur.terminate(); travailleur = null; essaye = pret = false; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
