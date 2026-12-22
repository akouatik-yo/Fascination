/* L'Aquarium des lois minuscules · moteurs « automate » (B/S et Generations) et « wireworld » sur la carte graphique.
   Contrat : CONTRAT.md §3. Tout est en entiers : exact au bit près, comparé à la référence de `lo-automate.js`.

   Empaquetage : un texel RGBA32UI porte 32 cellules voisines (bit 0 = la plus à gauche).
     automate  : R = vivantes (état 1), G B A = compteur d'extinction (état - 1, de 1 à 7)
     wireworld : R = têtes, G = queues, B = tout le cuivre (têtes et queues comprises)
   Les 8 voisines de 32 cellules se comptent d'un coup par des additionneurs bit à bit : une grille 1024 × 1024 ne coûte
   que 32 768 fragments par génération. La largeur est arrondie au multiple de 32 supérieur.

   En plus du contrat : m.version (change à chaque modification de l'état), m.poser(cellules, x0, y0) (liste [x, y, état],
   qui se replie sur le tore), m.populations(), m.vider(). */
(function (LO) {
  'use strict';

  const VS = `#version 300 es
void main(){ vec2 p = gl_VertexID==0 ? vec2(-1.,-1.) : (gl_VertexID==1 ? vec2(3.,-1.) : vec2(-1.,3.)); gl_Position = vec4(p,0.,1.); }`;

  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D;
uniform usampler2D uE; uniform ivec2 uT; uniform int uTore;
uvec4 lire(ivec2 p){
  if (uTore == 1) p = (p + uT) % uT;
  else if (p.x < 0 || p.y < 0 || p.x >= uT.x || p.y >= uT.y) return uvec4(0u);
  return texelFetch(uE, p, 0);
}
/* compte des 8 voisines, en quatre plans de bits (n0 + 2 n1 + 4 n2 + 8 n3), pour le plan R */
void compter(ivec2 p, uint M, out uint n0, out uint n1, out uint n2, out uint n3){
  uint N  = lire(p + ivec2( 0,-1)).r, S  = lire(p + ivec2( 0, 1)).r;
  uint W  = lire(p + ivec2(-1, 0)).r, E  = lire(p + ivec2( 1, 0)).r;
  uint NW = lire(p + ivec2(-1,-1)).r, NE = lire(p + ivec2( 1,-1)).r;
  uint SW = lire(p + ivec2(-1, 1)).r, SE = lire(p + ivec2( 1, 1)).r;
  uint a = (N << 1u) | (NW >> 31u), b = N, c = (N >> 1u) | (NE << 31u);
  uint d = (M << 1u) | (W >> 31u),           e = (M >> 1u) | (E << 31u);
  uint f = (S << 1u) | (SW >> 31u), g = S, h = (S >> 1u) | (SE << 31u);
  uint s0 = a ^ b ^ c, c0 = (a & b) | (c & (a ^ b));
  uint s1 = f ^ g ^ h, c1 = (f & g) | (h & (f ^ g));
  uint s2 = d ^ e,     c2 = d & e;
  n0 = s0 ^ s1 ^ s2;
  uint c3 = (s0 & s1) | (s2 & (s0 ^ s1));
  uint t = c0 ^ c1 ^ c2, f1 = (c0 & c1) | (c2 & (c0 ^ c1));
  n1 = t ^ c3;
  uint f2 = t & c3;
  n2 = f1 ^ f2; n3 = f1 & f2;
}
out uvec4 o;
`;

  const FS_BS = TETE + `
uniform int uB, uS, uC;
uint bit(int k, int i){ return ((k >> i) & 1) == 1 ? 0xffffffffu : 0u; }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  uvec4 c = texelFetch(uE, p, 0);
  uint n0, n1, n2, n3; compter(p, c.r, n0, n1, n2, n3);
  uint nait = 0u, survit = 0u;
  for (int k = 0; k <= 8; k++) {
    bool b = ((uB >> k) & 1) == 1, s = ((uS >> k) & 1) == 1;
    if (!b && !s) continue;
    uint eg = ~((n0 ^ bit(k,0)) | (n1 ^ bit(k,1)) | (n2 ^ bit(k,2)) | (n3 ^ bit(k,3)));
    if (b) nait |= eg;
    if (s) survit |= eg;
  }
  uint v = c.r;
  if (uC <= 2) { o = uvec4((v & survit) | (~v & nait), 0u, 0u, 0u); return; }
  uint D = c.g | c.b | c.a;                                  // cellules en extinction
  uint nv = (v & survit) | (~v & ~D & nait);
  uint t0 = c.g ^ D,  r0 = c.g & D;                          // leur compteur avance de 1
  uint t1 = c.b ^ r0, r1 = c.b & r0;
  uint t2 = c.a ^ r1;
  int fin = uC - 1;
  uint efface = D & ~((t0 ^ bit(fin,0)) | (t1 ^ bit(fin,1)) | (t2 ^ bit(fin,2)));
  o = uvec4(nv, (t0 & ~efface) | (v & ~survit), t1 & ~efface, t2 & ~efface);
}`;

  const FS_WW = TETE + `
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  uvec4 c = texelFetch(uE, p, 0);
  uint n0, n1, n2, n3; compter(p, c.r, n0, n1, n2, n3);
  uint unOuDeux = (n0 ^ n1) & ~n2 & ~n3;
  o = uvec4(c.b & ~c.r & ~c.g & unOuDeux, c.r, c.b, 0u);
}`;

  /* état → un octet par cellule, pour les matières (valeur = texel.r × 255) */
  const FS_DEPLI = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D;
uniform usampler2D uE; uniform int uWW; out vec4 o;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy);
  uvec4 m = texelFetch(uE, ivec2(q.x >> 5, q.y), 0);
  uint b = uint(q.x & 31);
  uint r = (m.r >> b) & 1u, g = (m.g >> b) & 1u, bl = (m.b >> b) & 1u, a = (m.a >> b) & 1u;
  uint s;
  if (uWW == 1) s = r == 1u ? 1u : (g == 1u ? 2u : (bl == 1u ? 3u : 0u));
  else { uint d = g | (bl << 1) | (a << 2); s = r == 1u ? 1u : (d > 0u ? d + 1u : 0u); }
  o = vec4(float(s) / 255., 0., 0., 1.);
}`;

  const PROG = new WeakMap(); // programmes partagés par contexte
  function programmes(gl) {
    let P = PROG.get(gl);
    if (P && gl.isProgram(P.bs.p)) return P;
    const nuanceur = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('nuanceur automate : ' + gl.getShaderInfoLog(s));
      return s;
    };
    const lier = (fs, noms) => {
      const p = gl.createProgram();
      gl.attachShader(p, nuanceur(gl.VERTEX_SHADER, VS)); gl.attachShader(p, nuanceur(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('programme automate : ' + gl.getProgramInfoLog(p));
      const u = {}; for (const n of noms) u[n] = gl.getUniformLocation(p, n);
      return { p, u };
    };
    P = { bs: lier(FS_BS, ['uE', 'uT', 'uTore', 'uB', 'uS', 'uC']), ww: lier(FS_WW, ['uE', 'uT', 'uTore']), depli: lier(FS_DEPLI, ['uE', 'uWW']), vao: gl.createVertexArray() };
    PROG.set(gl, P);
    return P;
  }

  function texture(gl, interne, format, type, w, h) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, interne, w, h, 0, format, type, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f };
  }

  const bits = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };

  /* suites d'octets identiques → (état, longueur en base 128) : un jardin presque vide tient en quelques kilo-octets */
  function plier(v) {
    const s = [];
    for (let i = 0; i < v.length;) {
      const e = v[i]; let n = 1; while (i + n < v.length && v[i + n] === e) n++;
      i += n; s.push(e);
      while (n >= 128) { s.push((n & 127) | 128); n >>>= 7; }
      s.push(n);
    }
    return Uint8Array.from(s);
  }
  function deplier(c, total) {
    const v = new Uint8Array(total);
    let j = 0;
    for (let i = 0; i < c.length;) {
      const e = c[i++]; let n = 0, d = 0, o;
      do { o = c[i++]; n |= (o & 127) << d; d += 7; } while (o & 128);
      if (j + n > total) throw new Error('état abîmé');
      v.fill(e, j, j + n); j += n;
    }
    if (j !== total) throw new Error('état abîmé');
    return v;
  }

  function creer(type, gl, o) {
    o = o || {};
    const A = LO.automate, ww = type === 'wireworld';
    const borne = (v, d) => Math.max(32, Math.min(4096, Math.round(v || d)));
    let l = Math.ceil(borne(o.l, 1024) / 32) * 32, h = borne(o.h, 1024), W = l / 32;
    let regle = A.lireRegle(ww ? 'WireWorld' : (o.regle || 'B3/S23'));
    if (!ww && regle.type !== 'bs') throw new Error('le moteur automate attend une règle B/S');
    let bord = o.bord === 'mort' ? 'mort' : 'tore';
    const P = programmes(gl);
    let paire = null, courant = 0, octets = null, octetsVersion = -1, precedentValide = false;

    function allouer() {
      liberer();
      paire = [texture(gl, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, W, h), texture(gl, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, W, h)];
      courant = 0; precedentValide = false;
    }
    function liberer() {
      if (paire) for (const x of paire) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
      if (octets) { gl.deleteTexture(octets.t); gl.deleteFramebuffer(octets.f); }
      paire = null; octets = null; octetsVersion = -1;
    }
    function preparer() {
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
      gl.colorMask(true, true, true, true); gl.bindVertexArray(P.vao); gl.activeTexture(gl.TEXTURE0);
    }
    function lireMots(wx, y, wn, hn, tampon) {
      const v = tampon || new Uint32Array(wn * hn * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, paire[courant].f);
      gl.readPixels(wx, y, wn, hn, gl.RGBA_INTEGER, gl.UNSIGNED_INT, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return v;
    }
    function envoyerMots(wx, y, wn, hn, v) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, paire[courant].t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, wx, y, wn, hn, gl.RGBA_INTEGER, gl.UNSIGNED_INT, v);
    }
    /* un mot de 4 × 32 bits en position i (indice du texel), le bit b */
    function etatDe(v, i, b) {
      const r = (v[i] >>> b) & 1, g = (v[i + 1] >>> b) & 1, bl = (v[i + 2] >>> b) & 1;
      if (ww) return r ? 1 : g ? 2 : bl ? 3 : 0;
      if (r) return 1;
      const d = g | (bl << 1) | (((v[i + 3] >>> b) & 1) << 2);
      return d ? d + 1 : 0;
    }
    function mettre(v, i, b, s) {
      const m = 1 << b;
      v[i] &= ~m; v[i + 1] &= ~m; v[i + 2] &= ~m; v[i + 3] &= ~m;
      if (ww) {
        if (s > 3) s = 0;
        if (s === 1) v[i] |= m;
        if (s === 2) v[i + 1] |= m;
        if (s) v[i + 2] |= m;
      } else {
        if (s >= regle.etats) s = 0;
        if (s === 1) v[i] |= m;
        else if (s > 1) { const d = s - 1; if (d & 1) v[i + 1] |= m; if (d & 2) v[i + 2] |= m; if (d & 4) v[i + 3] |= m; }
      }
    }
    function empaqueter(valeurs) {
      const v = new Uint32Array(W * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const s = valeurs[y * l + x]; if (s) mettre(v, (y * W + (x >> 5)) * 4, x & 31, s); }
      return v;
    }
    function lireEtats(x, y, ll, hh) {
      const out = new Uint8Array(ll * hh);
      const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(l, x + ll), y1 = Math.min(h, y + hh);
      if (x1 <= x0 || y1 <= y0) return out;
      const wx = x0 >> 5, wn = ((x1 - 1) >> 5) - wx + 1, v = lireMots(wx, y0, wn, y1 - y0);
      for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) {
        out[(cy - y) * ll + cx - x] = etatDe(v, ((cy - y0) * wn + (cx >> 5) - wx) * 4, cx & 31);
      }
      return out;
    }
    function change() { m.version++; }

    const m = {
      type, l, h, generation: 0, dt: 1, version: 0,
      pas(n = 1) {
        n = Math.floor(n); if (n <= 0 || gl.isContextLost()) return;
        preparer();
        const Q = ww ? P.ww : P.bs;
        gl.useProgram(Q.p);
        gl.uniform1i(Q.u.uE, 0); gl.uniform2i(Q.u.uT, W, h); gl.uniform1i(Q.u.uTore, bord === 'tore' ? 1 : 0);
        if (!ww) { gl.uniform1i(Q.u.uB, regle.naissance); gl.uniform1i(Q.u.uS, regle.survie); gl.uniform1i(Q.u.uC, regle.etats); }
        gl.viewport(0, 0, W, h);
        for (let i = 0; i < n; i++) {
          gl.bindTexture(gl.TEXTURE_2D, paire[courant].t);
          gl.bindFramebuffer(gl.FRAMEBUFFER, paire[1 - courant].f);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          courant = 1 - courant;
          if ((i & 63) === 63) gl.flush();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        m.generation += n; precedentValide = true; change();
      },
      lire(x = 0, y = 0, ll = l, hh = h) { return lireEtats(x, y, ll, hh); },
      ecrire(x, y, ll, hh, valeurs) {
        const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(l, x + ll), y1 = Math.min(h, y + hh);
        if (x1 <= x0 || y1 <= y0) return;
        const wx = x0 >> 5, wn = ((x1 - 1) >> 5) - wx + 1, v = lireMots(wx, y0, wn, y1 - y0);
        for (let cy = y0; cy < y1; cy++) for (let cx = x0; cx < x1; cx++) {
          mettre(v, ((cy - y0) * wn + (cx >> 5) - wx) * 4, cx & 31, valeurs[(cy - y) * ll + cx - x]);
        }
        envoyerMots(wx, y0, wn, y1 - y0, v);
        precedentValide = false; change();
      },
      /* des cellules éparses, sur le tore (ou coupées au bord mort) ; seuls les rectangles utiles sont relus */
      poser(cellules, x0 = 0, y0 = 0) {
        const lignes = new Map();
        for (const [cx, cy, s] of cellules) {
          let x = cx + x0, y = cy + y0;
          if (bord === 'tore') { x = ((x % l) + l) % l; y = ((y % h) + h) % h; } else if (x < 0 || y < 0 || x >= l || y >= h) continue;
          const bloc = (y >> 6) * W + (x >> 5); // tuiles d'un mot sur 64 lignes
          let t = lignes.get(bloc);
          if (!t) lignes.set(bloc, (t = []));
          t.push(x, y, s === undefined ? 1 : s);
        }
        for (const [bloc, t] of lignes) {
          const wx = bloc % W, y1 = Math.floor(bloc / W) * 64, hn = Math.min(64, h - y1), v = lireMots(wx, y1, 1, hn);
          for (let i = 0; i < t.length; i += 3) mettre(v, (t[i + 1] - y1) * 4, t[i] & 31, t[i + 2]);
          envoyerMots(wx, y1, 1, hn, v);
        }
        precedentValide = false; change();
      },
      vider() { envoyerMots(0, 0, W, h, new Uint32Array(W * h * 4)); m.generation = 0; precedentValide = false; change(); },
      /* un autre monde : nouvelle taille (largeur arrondie au multiple de 32), vide, génération 0 */
      redimensionner(ll, hh) {
        ll = Math.ceil(borne(ll, l) / 32) * 32; hh = borne(hh, h);
        if (ll !== l || hh !== h) { l = ll; h = hh; W = l / 32; m.l = l; m.h = h; allouer(); }
        m.vider();
      },
      /* la valeur d'une cellule dans un instantané, sans rien relire sur la carte graphique */
      valeur(i, x, y) { return etatDe(i.donnees, (y * (i.l / 32) + (x >> 5)) * 4, x & 31); },
      regler(cle, v) {
        if (cle === 'bord') { bord = v === 'mort' ? 'mort' : 'tore'; return; }
        if (cle === 'regle' && !ww) {
          const r = A.lireRegle(v);
          if (r.type !== 'bs') throw new Error('règle B/S attendue');
          if (r.etats < regle.etats) { // les états qui n'existent plus s'éteignent
            const e = lireEtats(0, 0, l, h);
            for (let i = 0; i < e.length; i++) if (e[i] >= r.etats) e[i] = 0;
            regle = r; envoyerMots(0, 0, W, h, empaqueter(e)); change();
          } else regle = r;
          precedentValide = false;
        }
      },
      reglages() {
        const bordR = { cle: 'bord', nom: 'Bords', type: 'choix', valeur: bord, groupe: 'avance', options: [{ id: 'tore', nom: 'Qui se rejoignent' }, { id: 'mort', nom: 'Vide autour' }] };
        if (ww) return [bordR];
        return [{ cle: 'regle', nom: 'Loi', type: 'choix', valeur: regle.texte, groupe: 'loi', options: A.univers.map((u) => ({ id: u.regle, nom: u.nom })) }, bordR];
      },
      get lois() { return ww ? { bord } : { regle: regle.texte, bord }; },
      instantane() {
        return { type, l, h, generation: m.generation, lois: m.lois, donnees: lireMots(0, 0, W, h) };
      },
      revenir(i) {
        if (i.type !== type) throw new Error('instantané d’un autre type de moteur');
        if (i.l !== l || i.h !== h) { l = i.l; h = i.h; W = l / 32; m.l = l; m.h = h; allouer(); }
        if (!ww && i.lois && i.lois.regle) regle = A.lireRegle(i.lois.regle);
        if (i.lois && i.lois.bord) bord = i.lois.bord;
        envoyerMots(0, 0, W, h, i.donnees);
        m.generation = i.generation; precedentValide = false; change();
      },
      etat() {
        return { type, l, h, generation: m.generation, lois: m.lois, codage: 'plages', donnees: LO.noyau.coder(plier(lireEtats(0, 0, l, h))) };
      },
      restaurer(e) {
        if (e.type !== type) throw new Error('état d’un autre type de moteur');
        const ll = e.l | 0, hh = e.h | 0;
        if (ll < 32 || hh < 32 || ll > 4096 || hh > 4096 || ll % 32) throw new Error('dimensions impossibles');
        let v = LO.noyau.decoder(e.donnees);
        if (e.codage === 'plages') v = deplier(v, ll * hh);
        else if (v.length !== ll * hh) throw new Error('état abîmé');
        if (ll !== l || hh !== h) { l = ll; h = hh; W = l / 32; m.l = l; m.h = h; allouer(); }
        if (!ww && e.lois && e.lois.regle) regle = A.lireRegle(e.lois.regle);
        if (e.lois && e.lois.bord) bord = e.lois.bord;
        envoyerMots(0, 0, W, h, empaqueter(v));
        m.generation = e.generation | 0; precedentValide = false; change();
      },
      texture() {
        if (!octets) { octets = texture(gl, gl.R8, gl.RED, gl.UNSIGNED_BYTE, l, h); octetsVersion = -1; }
        if (octetsVersion !== m.version && !gl.isContextLost()) {
          preparer();
          gl.useProgram(P.depli.p); gl.uniform1i(P.depli.u.uE, 0); gl.uniform1i(P.depli.u.uWW, ww ? 1 : 0);
          gl.bindTexture(gl.TEXTURE_2D, paire[courant].t);
          gl.bindFramebuffer(gl.FRAMEBUFFER, octets.f); gl.viewport(0, 0, l, h);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          octetsVersion = m.version;
        }
        return { tex: octets.t, echelle: 255 };
      },
      masse() {
        const v = lireMots(0, 0, W, h); let n = 0;
        for (let i = 0; i < v.length; i += 4) if (v[i]) n += bits(v[i]);
        return n;
      },
      /* populations de la génération courante, et ce qui vient de naître ou de disparaître au dernier pas */
      populations() {
        const v = lireMots(0, 0, W, h);
        let a = null;
        if (precedentValide) { a = new Uint32Array(W * h * 4); courant = 1 - courant; lireMots(0, 0, W, h, a); courant = 1 - courant; }
        const r = { vivantes: 0, mourantes: 0, naissances: null, disparitions: null };
        let nais = 0, disp = 0;
        for (let i = 0; i < v.length; i += 4) {
          r.vivantes += bits(v[i]);
          if (!ww) r.mourantes += bits(v[i + 1] | v[i + 2] | v[i + 3]); else r.mourantes += bits(v[i + 1]);
          if (a) { nais += bits(v[i] & ~a[i]); disp += bits(a[i] & ~v[i]); }
        }
        if (a) { r.naissances = nais; r.disparitions = disp; }
        return r;
      },
      loi() {
        if (ww) return { type: 'wireworld' };
        return { type: 'bs', regle: regle.texte, naissance: A.listeChiffres(regle.naissance), survie: A.listeChiffres(regle.survie), etats: regle.etats };
      },
      verite(x, y) {
        const pos = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
        const lu = (dx, dy) => {
          let X = x + dx, Y = y + dy;
          if (bord === 'tore') { X = (X + l) % l; Y = (Y + h) % h; } else if (X < 0 || Y < 0 || X >= l || Y >= h) return 0;
          return lireEtats(X, Y, 1, 1)[0];
        };
        const valeur = lu(0, 0), voisins = pos.map(([dx, dy]) => lu(dx, dy)), compte = voisins.filter((s) => s === 1).length;
        return { x, y, generation: m.generation, valeur, voisins, compte, prochain: A.suivant(regle, valeur, compte) };
      },
      detruire() { liberer(); },
    };
    allouer(); m.l = l; m.h = h;
    envoyerMots(0, 0, W, h, new Uint32Array(W * h * 4));
    return m;
  }

  LO.moteurs.automate = { type: 'automate', creer: (gl, o) => creer('automate', gl, o) };
  LO.moteurs.wireworld = { type: 'wireworld', creer: (gl, o) => creer('wireworld', gl, o) };
})(window.LO);
