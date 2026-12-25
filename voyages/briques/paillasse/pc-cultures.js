/* Paillasse & Compagnie · pc-cultures.js : toutes les cultures de l'étuve vivent dans un TRAVAILLEUR (aucun calcul de culture sur le fil de la page).
 *  Les moteurs de Cultures y sont chargés tels quels : leur source est mise en chaîne à la fabrication (PC.SOURCES_CULTURES).
 *  T = PC.cultures.demarrer(PC.ETUVE_CUITE, images) → { vers(msg, transferts), ecouter(fn) }
 *  Page → travailleur : temps {H} (heures écoulées à atteindre) · donne {id} · cond {T, eau, H} · neuve {id, sup} · semer {id, liste, u, v} · sonder {id, u, v, n} · remise {}
 *  Travailleur → page : moisi {id, f1, f2, f3, f4, sp, couverture, eau, t} · toile {id, bitmap} · levures {id, n, bourgeons} · rien {id} · sonde {n, id, espece, …} · pret {} · erreur {m}
 *  Chaque boîte n'avance que lorsqu'on la demande (à tour de rôle), de 36 pas d'une heure au plus : la boîte regardée est demandée une fois sur deux. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {};

function corps() {
  const self_ = self, P = new Map(); let H = 0, T = 24, eau = 'humide', cuite = [], images = {};
  const dire = (m, t) => self_.postMessage(m, t || []);
  async function degz(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  async function etat(e) { const b = await degz(e.d); if (e.genre !== 'moisi') return JSON.parse(new TextDecoder().decode(b));
    const n = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), o = { t: h.t, eau: h.eau, rs: h.rs, inhH: h.inhH }; let p = 4 + n;
    for (const [k, c, l] of h.champs) { const z = b.slice(p, p + l); o[k] = new self_[c](z.buffer); p += l; } return o; }
  function moisir(id, sup, graine, N) { return { id, genre: 'moisi', sup, N, graine, S: CUM_SIM.creer({ N, support: CUM_SUPPORTS.par[sup], graine }), h: H, sale: true }; }
  async function charger() { P.clear(); H = 0; T = 24; eau = 'humide';
    for (const e of cuite) { let b; const o = await etat(e);
      if (e.genre === 'moisi') { b = moisir(e.id, e.sup, e.graine, e.N); b.S.cond = Object.assign({}, e.cond); b.T0 = e.cond.T; b.S.restaurer(o); }
      else if (e.genre === 'bact') { const Q = CUB_SIM.creer({ milieu: e.milieu, T_C: e.T, graine: 77 }); Q.restaurer(o); Q.contam = null; const c = new OffscreenCanvas(512, 512); b = { id: e.id, genre: 'bact', Q, T0: e.T, c, r: CUB_RENDU.creer(c, Q, { img: images }), h: 0, sale: true }; }
      else { const S = CUC_SIM.creer(e.type, { graine: 31 }); S.restaurer(o); b = { id: e.id, genre: 'cel', type: e.type, S, h: 0, sale: true }; if (e.type === 'cicatrisation') { b.c = new OffscreenCanvas(64, 64); b.r = CUC_RENDU.creer(b.c, S, { mode: 'phase', resolution: .7 }); } }
      P.set(e.id, b); envoyer(b); }
  }
  /* la température de la boîte : le bouton donne la température de l'étuve ; le fromage garde ses huit degrés de moins tant qu'on n'y touche pas, les géloses de bactéries leur 37 */
  const tempDe = (b) => (T === 24 && b.T0 != null ? b.T0 : T);
  /* les microbes rares d'une peau saine se montrent tard : ils attendent leur heure */
  const poser = (b, id, u, v) => b.S.semer(u, v, CUM_ESPECES.par[id].num, 9), lever = (b, d) => { for (const a of b.attend) { a.dans -= d; if (a.dans <= 0) poser(b, a.e, a.u, a.v); } b.attend = b.attend.filter((a) => a.dans > 0); if (!b.attend.length) b.attend = null; };
  function avancer(b, max) { let du = H - b.h; if (du < .02) return false;
    if (b.genre === 'moisi') { let n = Math.min(max, Math.ceil(du)); if (du < 1) { if (du < .25) return false; n = 1; } b.S.cond.T = tempDe(b); b.S.cond.eau = eau; b.S.cond.couvert = true; let fait = 0; for (let i = 0; i < n && du - fait > .02; i++) { const d = Math.min(1, du - fait); b.S.pas(d); fait += d; if (b.attend) lever(b, d); } b.h += fait; }
    else if (b.genre === 'bact') { const d = Math.min(du, max / 4); if (d < .2) return false; b.Q.T_C = tempDe(b); if (b.Q.colonies.length || b.Q.lawns.length) b.Q.avancer(d); b.h += d; }
    else { const d = Math.min(du, b.type === 'levures' ? 2 : 4); if (d < .2) return false; b.S.reglage.T_C = T === 24 ? (b.type === 'levures' ? 30 : 37) : T; b.S.avancer(d * 3600); b.h += d; }
    b.sale = true; return true; }
  function envoyer(b) { b.sale = false;
    if (b.genre === 'moisi') { const S = b.S; S.emballer(); const f1 = S.f1.slice(), f2 = S.f2.slice(), f3 = S.f3.slice(), f4 = S.f4.slice(), sp = S.sp.slice(); dire({ t: 'moisi', id: b.id, sup: b.sup, N: b.N, f1, f2, f3, f4, sp, couverture: S.bilan().couverture, eau: S.eau, h: S.t }, [f1.buffer, f2.buffer, f3.buffer, f4.buffer, sp.buffer]); }
    else if (b.genre === 'bact') { b.r.dessiner({ cx: 0, cy: 0, z: 1 }); const im = b.c.transferToImageBitmap(); dire({ t: 'toile', id: b.id, bitmap: im }, [im]); }
    else if (b.type === 'levures') dire({ t: 'levures', id: b.id, n: b.S.cells.length });
    else { b.r.dessiner(b.h * 40, {}); const im = b.c.transferToImageBitmap(); dire({ t: 'toile', id: b.id, bitmap: im, trou: b.S.trou ? Math.min(.6, b.S.trou() / b.S.w_um) : 0 }, [im]); } }
  const tous = () => { for (const b of P.values()) for (let k = 0; k < 40 && b.h < H - .5; k++) if (!avancer(b, 96)) break; };
  /* à l'œil nu, qui est là ? */
  function sonder(b, u, v) {
    if (b.genre === 'moisi') { let s = null; for (const d of [0, .04, .09]) { for (let i = 0; i < (d ? 8 : 1) && !s; i++) s = b.S.sonder(u + Math.cos(i * .785) * d, v + Math.sin(i * .785) * d); if (s) break; } return s ? { espece: s.esp.id, genre: s.esp.genre, ageH: Math.max(1, s.ageH) } : null; }
    if (b.genre === 'bact') { const x = (u - .5) / .43 * 42, y = (v - .5) / .43 * 42; let m = null, md = 6; for (const c of b.Q.colonies) { const d = Math.hypot(c.x - x, c.y - y) - c.r; if (d < md && c.r > .2) { md = d; m = c.sp; } } if (!m && b.Q.lawns.length && Math.hypot(x, y) < 40) m = b.Q.lawns[0].sp; if (!m) for (const f of b.Q.films) if (f.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 4)) m = f.sp; return m ? { espece: m, genre: 'bacteries', ageH: Math.max(1, b.Q.t) } : null; }
    return { espece: b.type === 'levures' ? 'levure' : b.type === 'cicatrisation' ? 'fibroblaste' : 'cardiomyocyte', genre: b.type === 'levures' ? 'levures' : 'cellules', ageH: Math.max(1, b.S.age_s / 3600) };
  }
  async function ranger(b) { const o = b.S.instantane(), tete = { t: o.t, eau: o.eau, rs: o.rs, inhH: o.inhH, champs: [] }, blocs = [];
    for (const k of ['arr', 'hue', 'stainSp', 'sp', 'bio', 'spo', 'aer', 'nut', 'stain', 'drop', 'au', 'age']) { const a = o[k], q = new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice(); tete.champs.push([k, a.constructor.name, q.length]); blocs.push(q); }
    const h = new TextEncoder().encode(JSON.stringify(tete)), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, h.length, true);
    const z = new Uint8Array(await new Response(new Blob([n, h, ...blocs]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode.apply(null, z.subarray(i, i + 8192)); return btoa(s); }
  let file = Promise.resolve();
  const traiter = async (m) => {
    if (m.t === 'init') { cuite = m.cuite; images = m.images; await charger(); dire({ t: 'pret' }); }
    else if (m.t === 'temps') H = Math.max(H, m.H);
    else if (m.t === 'donne') { const b = P.get(m.id); if (b && (avancer(b, 36) || b.sale)) envoyer(b); else dire({ t: 'rien', id: m.id }); }
    else if (m.t === 'cond') { H = Math.max(H, m.H); tous(); T = m.T; eau = m.eau; }
    else if (m.t === 'neuve') { const b = moisir(m.id, m.sup, (Math.random() * 1e9) | 0, 128); b.S.cond = { eau, T, lumiere: true, couvert: true }; P.set(m.id, b); envoyer(b); }
    else if (m.t === 'semer') { const b = P.get(m.id); if (!b) return; if (b.genre !== 'moisi') return; for (const q of m.liste) { const [e, dans] = Array.isArray(q) ? q : [q, 0], id = e === 'air' ? ['penicillium', 'cladosporium', 'rhodotorula', 'niger', 'cladosporium'][(Math.random() * 5) | 0] : e, u = m.u + (Math.random() - .5) * .3, v = m.v + (Math.random() - .5) * .3; if (dans) (b.attend = b.attend || []).push({ dans, e: id, u, v }); else poser(b, id, u, v); } b.h = H; envoyer(b); }
    else if (m.t === 'sonder') { const b = P.get(m.id), s = b && sonder(b, m.u, m.v); dire({ t: 'sonde', n: m.n, id: m.id, s }); }
    else if (m.t === 'garder') { const b = P.get(m.id); if (b && b.genre === 'moisi') dire({ t: 'gardee', id: m.id, sup: b.sup, N: b.N, graine: b.graine, d: await ranger(b), attend: b.attend || undefined }); }
    else if (m.t === 'reprendre') { const e = m.boite, o = await etat({ genre: 'moisi', d: e.d }), b = moisir(e.id, e.sup, e.graine, e.N); b.S.cond = { eau, T, lumiere: true, couvert: true }; b.S.restaurer(o); if (e.attend && e.attend.length) b.attend = e.attend; P.set(e.id, b); envoyer(b); }
    else if (m.t === 'remise') { await charger(); dire({ t: 'remis' }); }
  };
  self_.onmessage = (e) => { file = file.then(() => traiter(e.data)).catch((x) => dire({ t: 'erreur', m: String(x && x.stack || x) })); };
}

PC.cultures = {
  demarrer(cuite, images) {
    const tete = 'var window = self; self.document = { createElement: function () { return new OffscreenCanvas(1, 1); } };\n';
    const url = URL.createObjectURL(new Blob([tete, PC.SOURCES_CULTURES, '\n;(' + corps.toString() + ')();'], { type: 'text/javascript' })), w = new Worker(url), oreilles = [];
    w.onmessage = (e) => { for (const f of oreilles) f(e.data); }; w.onerror = (e) => { for (const f of oreilles) f({ t: 'erreur', m: e.message + ' ligne ' + e.lineno }); };
    const bitmaps = Object.values(images);
    w.postMessage({ t: 'init', cuite, images }, bitmaps);
    return { vers: (m, t) => w.postMessage(m, t || []), ecouter: (f) => oreilles.push(f), arreter: () => { w.terminate(); URL.revokeObjectURL(url); } };
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
