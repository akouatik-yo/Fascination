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
      const num = (v) => Number(m.b > 60 ? v >> sh : v) * k;
      let n = 0, echappe = false;
      for (; n <= N; n++) {
        const a = num(x), bb = num(y);
        Z[2 * n] = a; Z[2 * n + 1] = bb;
        if (a * a + bb * bb > R2) { echappe = true; n++; break; }
        const nx = ((x * x - y * y) >> B) + cr;
        y = ((x * y) >> (B - 1n)) + ci; x = nx;
      }
      const len = Math.min(n, N + 1);
      return { Z: len * 2 < Z.length ? Z.slice(0, len * 2) : Z, len, echappe };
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
      const q = { fam: m.fam || 'M', b, maxIt: m.maxIt || 1000, rayon: m.rayon,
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
