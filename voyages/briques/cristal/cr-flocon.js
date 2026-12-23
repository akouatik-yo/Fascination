/* Le Cristal · le flocon : le banc (agent A). Réunit la croissance (cr-flocon-sim.js, dans un travailleur), l'image
   (cr-flocon-rendu.js), la coupe du ciel (cr-flocon-ciel.js) et la vie de la scène : le cristal pousse, la lampe tourne,
   un autre germe naît dans le regard qui plonge. Un jumeau, rejoué avec un autre air, se compare de part et d'autre d'un volet. */
(function (CR) {
  'use strict';
  const TAU = Math.PI * 2, RZ = 0.13, borne = (v, a, b) => (v < a ? a : v > b ? b : v), mele = (a, b, t) => a + (b - a) * t;
  const doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
  const LUMIERES = ['velours', 'couleurs', 'clair'], NOMS = { velours: 'Velours', couleurs: 'Couleurs', clair: 'Fond clair' };
  const FORMES = { plaque: 'plaque', secteurs: 'plaque à secteurs', etoile: 'étoile', fougere: 'fougère', colonnes: 'colonne' };
  const icone = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const OUTILS = [
    { id: 'observer', nom: 'Observer', icone: icone('<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>') },
    { id: 'assecher', nom: 'Assécher', icone: icone('<path d="M12 3.5c3 4 5.5 6.8 5.5 10a5.5 5.5 0 0 1-11 0c0-3.2 2.5-6 5.5-10z"/><path d="M4 20 20 4"/>') },
    { id: 'humidifier', nom: 'Humidifier', icone: icone('<path d="M12 3.5c3 4 5.5 6.8 5.5 10a5.5 5.5 0 0 1-11 0c0-3.2 2.5-6 5.5-10z"/><path d="M12 10.5v6M9 13.5h6"/>') }
  ];

  /* ── octets ↔ texte, serrés quand le navigateur sait le faire ── */
  const enTexte = (o) => { let s = ''; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); };
  const enOctets = (t) => { const s = atob(t), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
  const passer = async (o, flux) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(flux)).arrayBuffer());
  const serrer = async (e) => ({ bord: e.bord, pas: e.pas, b64: enTexte(await passer(e.octets, new CompressionStream('deflate-raw'))) });
  const desserrer = async (e) => ({ bord: e.bord, pas: e.pas, octets: await passer(enOctets(e.b64), new DecompressionStream('deflate-raw')) });
  const saitSerrer = () => typeof DecompressionStream === 'function' && typeof CompressionStream === 'function';

  let noyau = null;
  function creer(hote, ctx) {
    const K = noyau || (noyau = CR.floconNoyau()), V = CR.floconVoyages, N = ctx.noyau;
    const toile = N.toile(hote, { budget: 1.9e6, dprMax: 2 });
    let perdu = false;
    const gardees = [null, null], rayons = [0, 0];          // dernières cellules reçues : pour la plaque, et pour rendre l'image après une perte
    const R = CR.floconRendu.creer(toile.canvas, K, (p) => { perdu = p; if (!p) for (const q of [0, 1]) if (gardees[q]) R.matiere(q, gardees[q], null, rayons[q]); });
    if (!R) throw new Error('WebGL 2 manque');
    const etiquette = N.el('div', 'cr-etiquette cr-flocon-lecture'), volet = N.el('div', 'cr-flocon-volet');
    etiquette.style.cssText = 'opacity:0;transition:opacity .5s;font-size:14px;line-height:1.35;z-index:2;padding:7px 12px;border-radius:12px;background:rgba(7,11,24,.62)';
    volet.style.cssText = 'position:absolute;top:0;bottom:0;left:0;width:0;border-left:1.5px solid rgba(255,214,160,.85);pointer-events:none;display:none;z-index:1';
    volet.innerHTML = '<i style="position:absolute;left:-17px;top:62%;width:34px;height:34px;border-radius:50%;background:rgba(7,11,24,.7);border:1.5px solid #ffd6a0;box-sizing:border-box;display:grid;place-items:center;font:normal 15px/1 sans-serif;color:#ffd6a0">↔</i>';
    hote.append(volet, etiquette);
    N.image('flocon-velours').then((i) => { if (i && !mort) R.velours(i); });

    /* ── état ── */
    let mort = false, eveil = true, pause = false, L = 1, H = 1, k = 1, T = 0, calme = 0, dernDpr = 1, ajuster = false, derniereVue = null;
    let voyage = V.liste[0], graine = voyage.graine, meteo = voyage.meteo, gestes = [], gen = 0, gensVus = [-1, -1], pret = false, info = { phase: 0, rayon: 120, fini: false, pas: 0, air: { T: -15, sigma: 40 } };
    let edite = null, depuis = 1, jum = null, dernier = null;       // météo en attente d'un jumeau ; le jumeau ; dernier état serré
    let lumiere = 'velours', lum = [1, 0, 0], renouveler = true, nettete = 'photo', vitesse = 1, vite = 0, outil = 'observer';
    let fini = 0, passage = null, main = false, rayonVu = 140, presence = 0, lueur = 0, surprise = 1, lu = null, effacer = 0, loupe = null;
    const lampe = { az: 2.45, el: 0.27, libre: 0 }, cam = { x: 0, y: 0, zoom: 1 }, vue = { x: 0, y: 0, zoom: 1 }, pente = { x: 0.2, y: -0.12, main: false };
    let details = detailsDe(graine, meteo), detailsVieux = details;
    if (ctx.reduit) renouveler = false;

    /* cernes et bulles de la plaque du cœur : au plus deux ralentissements, deux ou trois bulles, tirés de la graine */
    function detailsDe(g, m) {
      let p = 0.01; while (p < 1) { const w = K.meteoLire(m, p), f = K.decrire(w.T, w.sigma); if (f !== 'plaque' && f !== 'secteurs') break; p += 0.01; }
      const h = V.alea(g ^ 0x5bd1), ray = p * K.BUT, creux = [p * (0.30 + 0.1 * h()), p * 0.05 + 0.002, p * (0.60 + 0.1 * h()), p * 0.045 + 0.002], bulles = new Array(12).fill(0);
      if (ray > 9) for (let i = 0; i < 3; i++) { const a = (Math.floor(h() * 6) + 0.5 + (h() - 0.5) * 0.5) * Math.PI / 3 + RZ, r = ray * (0.34 + 0.34 * h()); if (i < 2 || h() < 0.5) { bulles[i * 4] = Math.cos(a) * r; bulles[i * 4 + 1] = Math.sin(a) * r; bulles[i * 4 + 2] = borne(ray * (0.05 + 0.04 * h()), 0.8, 3.4); } }
      return { creux, bulles };
    }

    /* ── la croissance ── */
    const attentes = {}; let numero = 0;
    const demander = (m, delai) => new Promise((ok) => { const id = ++numero; attentes[id] = ok; coureur.envoyer(Object.assign({ id }, m)); setTimeout(() => { if (attentes[id]) { delete attentes[id]; ok(null); } }, delai || 4000); });
    const recevoir = (m) => {
      if (mort) return;
      if (m.type === 'image') {
        const nait = passage && passage.gen === m.gen, q = m.qui === 1 || nait ? 1 : 0;
        if (m.gen !== gen || (m.qui === 1 && !jum)) { coureur.envoyer({ type: 'rendre', cellules: m.cellules }, [m.cellules.buffer]); return; }
        const cle = m.gen * 2 + (m.qui || 0); if (!perdu) R.matiere(q, m.cellules, gensVus[q] === cle ? m.lignes : null, m.rayon); gensVus[q] = cle;
        const a = gardees[q]; gardees[q] = m.cellules; rayons[q] = m.rayon; if (a) coureur.envoyer({ type: 'rendre', cellules: a }, [a.buffer]);
        if (m.qui === 1) { jum.la = true; jum.phase = m.phase; jum.air = m.air; } else { info = m; if (nait) passage.la = true; if (!pret) { pret = true; if (!passage) rayonVu = Math.max(24, m.rayon + 6); } }
      } else if (m.type === 'lu') dire(m.r);
      else if (m.type === 'etat') {
        if (attentes[m.id]) { attentes[m.id](m); delete attentes[m.id]; }
        if (m.gen === gen && saitSerrer()) { const g0 = gen; serrer(m.etat).then((e) => { if (!mort && gen === g0 && !jum) dernier = { graine: m.graine, meteo: m.meteo, gestes: m.gestes, phase: m.phase, serre: e }; }).catch(() => {}); }
      }
    };
    const coureur = TRAVAILLEUR.coureur(recevoir, {
      source: TRAVAILLEUR.source({ fabriques: [], amorce: 'const N = (' + CR.floconNoyau.toString() + ')(); const B = N.boucle((m, t) => postMessage(m, t || []), 24); onmessage = (e) => B.handle(e.data);' }),
      repli: (rec) => K.boucle((m) => rec(m), 9), delai: 9000
    });
    const allure = () => (pause || !eveil ? 0 : vitesse * (vite > 0 ? 0.055 : toucheAir() ? 0.012 : 0.0030));
    let allureDite = -1;
    function semer(o) {
      gen++; graine = o.graine; meteo = o.meteo; gestes = o.gestes || []; edite = null; depuis = 1; dernier = o.serre ? { graine, meteo, gestes, phase: o.phase, serre: o.serre } : null; pret = false; fini = 0; vite = o.etat ? 0 : (o.jusqu == null ? 0.5 : o.jusqu); allureDite = allure();
      if (!passage) { details = detailsDe(graine, meteo); info = { phase: o.phase || 0, rayon: 0, fini: false, pas: 0, air: { T: -15, sigma: 4 } }; }
      coureur.demarrer({ type: 'semer', gen, graine, meteo, gestes, etat: o.etat || null, allure: allureDite });
    }
    async function ouvrir() {
      const d = CR.floconDepart;
      if (d && saitSerrer()) try { const e = await desserrer(d); if (!mort && !gen) semer({ graine: d.graine, meteo: d.meteo, etat: e, phase: 0.66, serre: { bord: d.bord, pas: d.pas, b64: d.b64 } }); return; } catch (e) { console.warn(e); }
      if (!mort && !gen) semer({ graine, meteo });
    }
    ouvrir();

    /* ── d'un flocon au suivant : le regard plonge à travers celui qui s'en va, et le germe naît déjà là, au centre ── */
    function suivant(o) { if (passage) { passage.suite = o; return; } if (jum) fermerJumeau(false); poser(null); R.choisir(2, -1); lueur = 0; loupe = null; passage = { t: 0, o, la: false, gen: 0 }; }
    function neuf() { surprise++; const g = (graine * 1103515245 + 12345 + surprise * 7919) >>> 0; return { graine: g, meteo: V.surprise(g), voyage: { id: 'surprise', nom: 'Un ciel inconnu', phrase: '' } }; }

    /* ── le jumeau ── */
    function lancerJumeau() {
      if (!edite || passage) return; jum = { meteo: edite, depuis, la: false, x: 0.5, phase: 0 }; gensVus[1] = -1; volet.style.display = 'block'; loupe = null; lueur = 0;
      coureur.envoyer({ type: 'jumeau', meteo: edite, depuis }); ctx.son.jouer('germe', { force: 0.4 }); main = false; ctx.toast('Le passé se rejoue avec ton air…'); ctx.emettre('neuf');
    }
    function fermerJumeau(garder) {
      if (!jum) return; const j = jum; jum = null; volet.style.display = 'none'; loupe = null;
      coureur.envoyer({ type: 'finJumeau', garder: garder && j.la, depuis: j.depuis });
      if (garder && j.la) { meteo = j.meteo; R.echanger(); gardees.reverse(); rayons.reverse(); gensVus = [-1, -1]; dernier = null; voyage = { id: 'jumeau', nom: 'Le jumeau', phrase: '' }; }
      edite = null; depuis = 1; ctx.emettre('neuf');
    }

    /* ── la coupe du ciel ── */
    const ciel = CR.floconCiel.creer(hote, ctx, K, {
      changer(m, de) {
        if (jum) return;
        if (!edite && de > info.phase + 0.003) { meteo = m; dernier = null; coureur.envoyer({ type: 'meteo', meteo: m }); ctx.toast('Il traversera ce ciel-là en descendant.'); }
        else { edite = m; depuis = Math.min(depuis, de); coureur.envoyer({ type: 'preparer' }); ctx.toast('Tu as changé son passé. « Rejouer » en fait un jumeau.'); }
        ctx.emettre('reglages');
      },
      choisir(a, b) { poserPassage(a, b); }
    });
    function poserPassage(a, b) { clearTimeout(effacer); etiquette.style.opacity = 0; if (a == null) { lueur = 0; R.choisir(2, -1); } else { R.choisir(a, Math.max(b, a + 0.004)); lueur = 1; } }
    function poser(p) { if (!p) { ciel.oublier(); poserPassage(null); } }
    const taillerCiel = () => ciel.taille(L, H, dernDpr, ctx.marges());

    /* ── la vie ── */
    function vivre(dt) {
      T += dt; calme += dt;
      const lent = ctx.reduit ? 0.3 : 1; let but = Math.max(20, info.rayon + 6), v = 1.0;
      if (passage) {
        const p = passage; p.t += dt;
        if (!p.gen && p.t >= 0.45) { voyage = p.o.voyage || voyage; detailsVieux = details; p.gen = gen + 1; semer(p.o); p.details = detailsDe(graine, meteo); gensVus[1] = -1; vue.x = vue.y = 0; vue.zoom = 1; main = false; }
        but = p.t < 0.45 ? rayonVu : p.la && p.t > 1.9 ? Math.max(24, rayons[1] + 6) : 24; v = p.t < 1.9 ? 1.9 : 1.3;
        if (p.t > 3.2 && p.la) { R.echanger(); gardees.reverse(); rayons.reverse(); gensVus.reverse(); details = p.details; passage = null; presence = 1; ctx.emettre('neuf'); if (p.suite) suivant(p.suite); }
      } else if (pret && presence < 1) presence = Math.min(1, presence + dt / 0.5);
      if (vite > 0 && pret && info.phase >= vite) vite = 0;
      if (info.fini && pret) { fini += dt; if (renouveler && fini > 28 && !passage && !jum && !edite && !ciel.ouvert && calme > 14) suivant(neuf()); }
      // cadrage : l'image recule avec la croissance, le flocon reste entier
      rayonVu *= Math.exp(Math.log(but / rayonVu) * (1 - Math.exp(-dt * v)));
      if (!main || (calme > 50 && !jum)) {
        main = false; let z = 0.985 + 0.025 * Math.sin(T * 0.09), x = 0, y = 0;
        // en largeur, il y a la place de s'approcher un moment d'une branche
        if (L > H * 1.15 && !jum && !ciel.ouvert && !passage && !ctx.reduit) { const c = (T / 90) % 1, u = doux((c - 0.38) / 0.16) * (1 - doux((c - 0.72) / 0.16)); z *= 1 + 0.75 * u; x = 0.34 * u; y = 0.20 * u; }
        const e = 1 - Math.exp(-dt * 0.8 * lent); vue.zoom += (z - vue.zoom) * e; vue.x += (x - vue.x) * e; vue.y += (y - vue.y) * e;
      }
      suivreVue(dt);
      if (lampe.libre > 0) lampe.libre -= dt; else { lampe.az += dt * lent * (TAU / 72) * (0.75 + 0.45 * Math.sin(T * 0.21)); lampe.el += (0.27 + 0.085 * Math.sin(T * 0.13) - lampe.el) * (1 - Math.exp(-dt * 0.3)); }
      if (!pente.main) { const e = 1 - Math.exp(-dt * 0.5); pente.x += (0.19 + 0.09 * Math.sin(T * 0.117) - pente.x) * e; pente.y += (0.16 * Math.sin(T * 0.083 - 0.9) - pente.y) * e; }
    }
    function suivreVue(dt) {
      const s = 1 - Math.exp(-dt * 7); cam.zoom += (vue.zoom - cam.zoom) * s; cam.x += (vue.x - cam.x) * s; cam.y += (vue.y - cam.y) * s;
      const c = CR.floconRendu.LUMIERES[lumiere].p, e = 1 - Math.exp(-dt * 2.6); for (let i = 0; i < 3; i++) lum[i] = Math.abs(c[i] - lum[i]) < 0.004 ? c[i] : lum[i] + (c[i] - lum[i]) * e;
    }

    /* ── la vue ── */
    function vueRendu(w, h, marges, propre) {
      const libre = Math.max(80, h - marges.haut - marges.bas), px = 2 * rayonVu / (Math.min(w, libre) * 0.94) / cam.zoom;
      const cx = Math.cos(pente.x), sx = Math.sin(pente.x), cy = Math.cos(pente.y), sy = Math.sin(pente.y);
      // colonnes : axes du flocon ; il penche en arrière et de côté ; son angle dans son plan (RZ) est donné à la carte de matière
      const m = (v) => { let [x, y, z] = v; [y, z] = [y * cx + z * sx, -y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; return [x, y, z]; };
      const Z = m([0, 0, 1]), f = m([cam.x * rayonVu, cam.y * rayonVu, 0]), el = lampe.el, az = lampe.az, q = ctx.qualite.niveau, incline = Math.hypot(pente.x, pente.y);
      const o = {
        px, cam: [f[0], f[1]], decale: [0, (marges.bas - marges.haut) / 2], repere: [...m([1, 0, 0]), ...m([0, 1, 0]), ...Z], tour: [Math.cos(RZ), Math.sin(RZ)], lampe: [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)],
        lum, t: T, D: 1150, ep: 8.5, zf: f[2], ouverture: nettete === 'nette' || jum ? 0 : q === 'eco' ? 0.03 : 0.04, gros: Math.max(8, w * 0.018), pas: incline > 0.5 ? (q === 'eco' ? 10 : 20) : incline > 0.28 ? 6 : 3, couches: 52, ecart: 16, lueur,
        finesse: q === 'eco' ? 0.6 : q === 'beau' ? 1.3 : 1, volet: null, loupe: null, doigts: new Array(8).fill(0), flocons: null
      };
      const p = passage;
      if (p) {
        const a = doux(p.t / 3.0); o.flocons = [{ qui: 0, loin: -420 * a * a, brume: 4.5 * a, presence: 1 - doux((p.t - 1.0) / 1.7), creux: detailsVieux.creux, bulles: detailsVieux.bulles }];
        if (p.la) { const b = doux((p.t - 1.1) / 1.0); if (b > 0.002) o.flocons.push({ qui: 1, brume: 2 * (1 - b), presence: b, creux: p.details.creux, bulles: p.details.bulles }); }
        if (!p.gen) o.flocons[0].creux = details.creux, o.flocons[0].bulles = details.bulles;
      } else {
        o.flocons = [{ qui: 0, presence, creux: details.creux, bulles: details.bulles }];
        if (jum && jum.la) { o.flocons.push({ qui: 1, creux: details.creux, bulles: details.bulles }); o.volet = jum.x * w; }
        if (loupe && !propre) { const r = Math.min(w * 0.235, h * 0.17), P = [loupe.x * w / L, h - loupe.y * w / L], gx = (P[0] - w / 2) * px + f[0], gy = (P[1] - h / 2 - o.decale[1]) * px + f[1]; o.loupe = { x: jum && jum.la ? borne(P[0], 2 * r + 10, w - 2 * r - 10) : borne(P[0], r + 6, w - r - 6), y: borne(P[1] + r * 1.5, marges.bas + r, h - marges.haut - r), r, px: px / 4, cam: [gx, gy] }; }
      }
      if (!propre && outil !== 'observer') { let i = 0; for (const d of doigts.values()) if (i < 2) { o.doigts[i * 4] = f[0] + (d.p[0] * w / L - w / 2) * px; o.doigts[i * 4 + 1] = f[1] + (h - d.p[1] * w / L - h / 2 - o.decale[1]) * px; o.doigts[i * 4 + 2] = 15; o.doigts[i * 4 + 3] = (outil === 'humidifier' ? 1 : -1) * Math.min(1, (T - d.nee) * 3 + 0.2); i++; } }
      return o;
    }
    function image(t, dt) {
      if (mort || perdu) return; dt = Math.min(dt || 0, 0.5);
      if (ajuster) { ajuster = false; tailler(); }
      if (!pause) vivre(dt); else { calme += dt; suivreVue(dt); }
      const al = allure(); if (al !== allureDite) { allureDite = al; coureur.envoyer({ type: 'allure', v: al }); }
      soufflerDoigts();
      const mg = ctx.marges(); derniereVue = vueRendu(toile.canvas.width, toile.canvas.height, { haut: mg.haut * k, bas: (mg.bas + ciel.hauteur()) * k });
      R.dessiner(derniereVue);
      ciel.image(meteo, edite || (jum && jum.meteo), info.phase);
      if (jum) volet.style.transform = 'translateX(' + (jum.la ? jum.x * L : L) + 'px)';
    }
    function tailler() { const r = toile.tailler(L, H, dernDpr, ctx.qualite.echelle * (ctx.qualite.niveau === 'eco' ? 0.8 : 1)); k = r.k; R.taille(r.w, r.h); taillerCiel(); }
    const retirer = ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { ajuster = true; }) : null;

    /* ── gestes. Observer : un doigt tient la lampe, deux doigts déplacent et approchent, un toucher lit la branche ;
       avec un jumeau, le doigt tient le volet ou la loupe. Assécher, humidifier : chaque doigt agit sur sa région. ── */
    const doigts = new Map(); let bas = null, tenu = null, dit = 0, avant = 0;
    const toucheAir = () => outil !== 'observer' && doigts.size > 0;
    const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function versCellule(x, y) {
      const v = derniereVue; if (!v) return null; const w = toile.canvas.width, h = toile.canvas.height, m = v.repere;
      const ex = (x * k - w / 2 - v.decale[0]) * v.px, ey = (h / 2 - y * k - v.decale[1]) * v.px, d = [ex, ey, -v.D], O = [v.cam[0], v.cam[1], v.D];
      const s = (a, i) => a[0] * m[i] + a[1] * m[i + 1] + a[2] * m[i + 2], t = -s(O, 6) / s(d, 6);
      const X = s(O, 0) + t * s(d, 0), Y = s(O, 3) + t * s(d, 3), [c, n] = v.tour; return [X * c + Y * n, Y * c - X * n];
    }
    function soufflerDoigts() {
      const n = toucheAir() && !passage && !jum ? Math.min(2, doigts.size) : 0; if (!n && !avant) return; const t = performance.now(); if (n && n === avant && t - dit < 60) return; dit = t; avant = n;
      const l = []; if (n) for (const d of doigts.values()) if (l.length < 2) { const c = versCellule(d.p[0], d.p[1]); if (c) l.push({ x: +c[0].toFixed(1), y: +c[1].toFixed(1), r: 15, f: 0.4, sec: outil === 'assecher' }); }
      coureur.envoyer({ type: 'doigts', liste: l }); if (l.length) dernier = null;
      ctx.son.continu && ctx.son.continu('souffle', n && outil === 'humidifier' ? 0.5 : 0);
    }
    const prendreLoupe = (p) => { loupe = { x: p[0], y: p[1] }; };
    toile.canvas.addEventListener('pointerdown', (e) => {
      try { toile.canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointeur déjà levé */ }
      const p = local(e); doigts.set(e.pointerId, { p, nee: T }); calme = 0; bas = doigts.size === 1 ? { p, t: e.timeStamp, bouge: false } : null;
      if (toucheAir()) { if (info.fini) ctx.toast('Il s’est posé : sème un autre flocon pour agir sur son air.'); ctx.emettre('action'); }
      else if (jum && doigts.size === 1) { tenu = Math.abs(p[0] - jum.x * L) < 30 ? 'volet' : 'loupe'; if (tenu === 'loupe') prendreLoupe(p); }
      else if (doigts.size > 1) { tenu = null; loupe = null; }
    });
    toile.canvas.addEventListener('pointermove', (e) => {
      const q = doigts.get(e.pointerId); if (!q) return; const p = local(e), dx = p[0] - q.p[0], dy = p[1] - q.p[1]; calme = 0;
      if (outil !== 'observer') { q.p = p; return; }
      if (doigts.size === 1) {
        if (bas && Math.hypot(p[0] - bas.p[0], p[1] - bas.p[1]) > 9) bas.bouge = true;
        if (tenu === 'volet') jum && (jum.x = borne(p[0] / L, 0.04, 0.96));
        else if (tenu === 'loupe') prendreLoupe(p);
        else if (!bas || bas.bouge) {
          // le doigt pousse la lampe autour du flocon ; vers lui, elle se lève
          const c = Math.min(L, H), s = Math.sin(lampe.az), o = Math.cos(lampe.az); lampe.az += (-dy * o - dx * s) / c * 3.4; lampe.el = borne(lampe.el - (dx * o - dy * s) / c * 0.8, 0.12, 0.95); lampe.libre = 9;
        }
      } else if (doigts.size === 2) {
        const a = [...doigts.values()].filter((x) => x !== q)[0], d0 = Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1]), d1 = Math.hypot(p[0] - a.p[0], p[1] - a.p[1]);
        main = true; if (d0 > 8) vue.zoom = borne(vue.zoom * d1 / d0, 0.7, 14); const c = (derniereVue ? derniereVue.px * k : 1) / rayonVu; vue.x = borne(vue.x - dx / 2 * c, -1.1, 1.1); vue.y = borne(vue.y + dy / 2 * c, -1.1, 1.1);
      }
      q.p = p;
    });
    const lever = (e) => {
      const q = doigts.get(e.pointerId); if (!q) return; doigts.delete(e.pointerId);
      if (outil === 'observer' && e.type === 'pointerup' && bas && !bas.bouge && e.timeStamp - bas.t < 450 && !passage && !jum) toucher(bas.p);
      if (!doigts.size) { tenu = null; loupe = null; } bas = null;
    };
    for (const n of ['pointerup', 'pointercancel']) toile.canvas.addEventListener(n, lever);
    toile.canvas.addEventListener('wheel', (e) => { e.preventDefault(); main = true; calme = 0; vue.zoom = borne(vue.zoom * Math.exp(-e.deltaY * 0.0015), 0.7, 14); }, { passive: false });
    function toucher(p) { const c = versCellule(p[0], p[1]); if (!c) return; lu = p; ctx.son.jouer('touche', { force: 0.3 }); coureur.envoyer({ type: 'lire', id: ++numero, x: c[0], y: c[1] }); }
    const airDit = (s) => (s < 15 ? 'air presque sec' : s < 30 ? 'un peu de vapeur' : 'beaucoup de vapeur');
    function dire(r) {
      if (!r || !lu) { etiquette.style.opacity = 0; if (!ciel.choix()) poserPassage(null); return; }
      etiquette.innerHTML = '<b>' + N.nombre(r.T, 0.1).replace('-', '−') + ' °C</b> · ' + airDit(r.sigma) + '<br>née à ' + Math.round(r.phase * 100) + ' % du voyage · ' + (FORMES[K.decrire(r.T, r.sigma)] || '');
      const x = borne(lu[0] + 16, 12, L - 250), y = borne(lu[1] - 66, ctx.marges().haut + 8, H - ctx.marges().bas - ciel.hauteur() - 66);
      poserPassage(Math.max(0, r.phase - 0.012), r.phase + 0.012); etiquette.style.transform = 'translate(' + x + 'px,' + y + 'px)'; etiquette.style.opacity = 1;
      effacer = setTimeout(() => { etiquette.style.opacity = 0; const c = ciel.choix(); if (c) poserPassage(c[0], c[1]); else poserPassage(null); }, 5200);
    }

    /* ── la plaque : la carte vient des cellules de la simulation, dans leur repère ── */
    function carteDe(c, rayon, fin) {
      const n = 512, M = K.N, e = (rayon + 5) * 2 / n, ep = new Float32Array(n * n), ag = new Uint8Array(n * n), SQ3 = K.SQ3;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (i + 0.5 - n / 2) * e, y = (n / 2 - j - 0.5) * e, r = y / SQ3, q = x - r / 2, q0 = Math.floor(q) , r0 = Math.floor(r), fq = q - q0, fr = r - r0, bas2 = fq + fr < 1; let p = 0, h = 0, a = 0, w = 0;
        const t = bas2 ? [[0, 0, 1 - fq - fr], [1, 0, fq], [0, 1, fr]] : [[1, 1, fq + fr - 1], [0, 1, 1 - fq], [1, 0, 1 - fr]];
        for (const [dq, dr, k1] of t) { const Q = q0 + dq + K.C, S = r0 + dr + K.C; if (Q < 0 || S < 0 || Q >= M || S >= M) continue; const o = (S * M + Q) * 4; p += k1 * c[o]; if (c[o] > 65000) { h += k1 * c[o + 1]; a += k1 * c[o + 2]; w += k1; } }
        if (p > 29000 && w > 0) { ep[j * n + i] = 0.3 + 0.7 * h / w / 65535 * 1.5; ag[j * n + i] = Math.round(Math.min(1, a / w / 65535 / fin) * 255); }
      }
      // la nervure : plus épais que ses voisins à 9 cellules à la ronde
      const f = Math.max(2, Math.round(9 / e)), S = new Float64Array((n + 1) * (n + 1)), P = new Float64Array((n + 1) * (n + 1)), out = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j + 1) * (n + 1) + i + 1, v = ep[j * n + i]; S[o] = v + S[o - 1] + S[o - n - 1] - S[o - n - 2]; P[o] = (v > 0 ? 1 : 0) + P[o - 1] + P[o - n - 1] - P[o - n - 2]; }
      const som = (A, x0, y0, x1, y1) => A[y1 * (n + 1) + x1] - A[y0 * (n + 1) + x1] - A[y1 * (n + 1) + x0] + A[y0 * (n + 1) + x0];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = ep[j * n + i]; if (!v) continue; const x0 = Math.max(0, i - f), y0 = Math.max(0, j - f), x1 = Math.min(n, i + f + 1), y1 = Math.min(n, j + f + 1), m = som(S, x0, y0, x1, y1) / Math.max(1, som(P, x0, y0, x1, y1)); out[j * n + i] = borne(0.62 * v + 1.6 * (v - m), 0.12, 1); }
      return { n, ep: out, ag };
    }
    function journalDe(m, fin) {
      const l = []; for (let i = 0; i < 200; i++) { const f = (i + 0.5) / 200; if (f > fin) break; const w = K.meteoLire(m, f), a = K.decrire(w.T, w.sigma), d = l[l.length - 1]; if (d && d.air === a) { d.a = (i + 1) / 200; d.T += w.T; d.vapeur += w.sigma; d.n++; } else l.push({ de: i / 200, a: (i + 1) / 200, air: a, T: w.T, vapeur: w.sigma, n: 1 }); }
      // les pentes entre deux couches ne sont pas des couches
      for (let i = l.length - 1; i >= 0 && l.length > 1; i--) if (l[i].n < 5) { if (i) l[i - 1].a = l[i].a; else l[1].de = l[0].de; l.splice(i, 1); if (i && l[i] && l[i].air === l[i - 1].air) { const x = l[i - 1], y = l[i]; x.a = y.a; x.T += y.T; x.vapeur += y.vapeur; x.n += y.n; l.splice(i, 1); } }
      return l.map((d) => ({ de: d.de, a: Math.min(d.a, fin), air: d.air, T: +(d.T / d.n).toFixed(1), vapeur: Math.round(d.vapeur / d.n) }));
    }
    async function plaque() {
      for (let i = 0; i < 40 && (passage || !pret); i++) await new Promise((ok) => setTimeout(ok, 100));
      if (!gardees[0] || rayons[0] < 4) return null;
      // la carte d'abord : l'état demandé ensuite peut avoir quelques pas de plus, jamais de moins
      const c = carteDe(gardees[0], rayons[0], Math.max(0.01, info.phase)), m = await demander({ type: 'etat' }), e = api.etat();
      if (m && saitSerrer()) { e.serre = await serrer(m.etat); e.phase = m.phase; e.gestes = m.gestes; }
      const mots = ['Aurore', 'Givre', 'Minuit', 'Halo', 'Brume', 'Éclat', 'Silence', 'Aile', 'Nacre', 'Écume'], h = V.alea(graine ^ 0x51ab);
      return N.plaqueCreer({ type: 'flocon', nom: mots[Math.floor(h() * mots.length)] + ' ' + (graine % 9973), graine, l: c.n, h: c.n, epaisseur: c.ep, age: c.ag, journal: journalDe(meteo, info.phase), etat: e });
    }

    const api = {
      taille(l, h, dpr) { L = l; H = h; dernDpr = dpr || 1; tailler(); },
      image,
      actif(oui) { eveil = !!oui; doigts.clear(); loupe = null; coureur.envoyer({ type: 'veille', oui: !eveil }); },
      pause(oui) { pause = !!oui; }, enPause: () => pause,
      recommencer() { suivant({ graine, meteo, voyage }); },
      actions() {
        const l = [{ id: 'lumiere', nom: 'Lumière' }, { id: 'ciel', nom: 'Le ciel', actif: ciel.ouvert }];
        return jum ? l.concat([{ id: 'garder', nom: 'Garder le jumeau' }, { id: 'fermer', nom: 'Fermer' }]) : l.concat(edite ? [{ id: 'rejouer', nom: 'Rejouer', actif: true }] : [], [{ id: 'semer', nom: 'Semer' }]);
      },
      action(id) {
        calme = 0;
        if (id === 'lumiere') api.regler('lumiere', LUMIERES[(LUMIERES.indexOf(lumiere) + 1) % 3]);
        else if (id === 'ciel') { ciel.ouvrir(!ciel.ouvert); taillerCiel(); if (ciel.ouvert) coureur.envoyer({ type: 'preparer' }); else if (!jum) { edite = null; depuis = 1; } ctx.emettre('reglages'); }
        else if (id === 'rejouer') lancerJumeau(); else if (id === 'garder') fermerJumeau(true); else if (id === 'fermer') fermerJumeau(false);
        else if (id === 'semer') suivant(neuf());
      },
      outils: () => OUTILS.map((o) => Object.assign({ actif: o.id === outil }, o)),
      outil(id) { if (!OUTILS.some((o) => o.id === id)) return; outil = id; doigts.clear(); loupe = null; ctx.emettre('reglages'); if (id !== 'observer') ctx.toast(id === 'assecher' ? 'Pose un ou deux doigts devant les pointes : l’air s’y assèche.' : 'Pose un ou deux doigts devant les pointes : l’air s’y charge.'); },
      reglages: () => [
        { cle: 'lumiere', nom: 'Lumière', type: 'choix', valeur: lumiere, options: LUMIERES.map((id) => ({ id, nom: NOMS[id] })), groupe: 'matiere' },
        { cle: 'vitesse', nom: 'Croissance', type: 'curseur', min: 0, max: 8, pas: 0.5, valeur: vitesse, unite: '×', groupe: 'temps' },
        { cle: 'nettete', nom: 'Mise au point', type: 'choix', valeur: nettete, options: [{ id: 'photo', nom: 'Photographie' }, { id: 'nette', nom: 'Tout net' }], groupe: 'avance' },
        { cle: 'renouveler', nom: 'Un autre flocon ensuite', type: 'bascule', valeur: renouveler, groupe: 'avance' }
      ],
      regler(c, v) { if (c === 'lumiere' && NOMS[v]) { lumiere = v; ctx.emettre('reglages'); } else if (c === 'vitesse') vitesse = borne(+v || 0, 0, 12); else if (c === 'nettete') nettete = v; else if (c === 'renouveler') renouveler = !!v; },
      prereglages: () => V.liste.map((v) => ({ id: v.id, nom: v.nom, phrase: v.phrase })).concat([{ id: 'surprise', nom: 'Un ciel inconnu', phrase: 'Un voyage tiré au hasard.' }]),
      appliquer(id) { const v = V.liste.find((x) => x.id === id); calme = 0; suivant(v ? { graine: v.graine, meteo: v.meteo, voyage: v } : neuf()); },
      legende() {
        if (jum) return { titre: 'Deux destins', texte: 'Avant ' + Math.round(jum.depuis * 100) + ' % du voyage, ils ne font qu’un. À droite, ton air. Glisse le volet, ou pose le doigt pour la loupe.' };
        const a = info.air || {}, f = K.decrire(a.T, a.sigma);
        return { titre: voyage.nom, texte: f === 'colonnes' ? 'Ici naîtraient des colonnes, que ce modèle plat ne sait pas faire : il montre la plaque équivalente.' : info.fini ? 'Il s’est posé. Déplace la lampe avec le doigt.' : 'Il traverse un air à ' + N.nombre(a.T || 0, 1).replace('-', '−') + ' °C, ' + (a.sigma < 15 ? 'presque sec : des facettes.' : a.sigma < 30 ? 'un peu humide : des éventails.' : 'très humide : des branches.') };
      },
      etat() {
        const d = dernier, o = { v: 1, banc: 'flocon', graine, meteo, gestes, voyage: voyage.id, phase: info.phase, lumiere, nettete, vitesse, renouveler, lampe: [lampe.az, lampe.el] };
        if (d) { o.meteo = d.meteo; o.gestes = d.gestes; o.phase = d.phase; o.serre = d.serre; } return JSON.parse(JSON.stringify(o));
      },
      restaurer(e) {
        if (!e) return; if (e.lumiere) api.regler('lumiere', e.lumiere); if (e.nettete) nettete = e.nettete; if (e.vitesse != null) vitesse = e.vitesse; if (e.renouveler != null) renouveler = !!e.renouveler; if (e.lampe) { lampe.az = e.lampe[0]; lampe.el = e.lampe[1]; }
        if (!e.meteo || (dernier && e.serre && e.serre.b64 === dernier.serre.b64 && e.graine === graine)) return;
        if (jum) fermerJumeau(false); passage = null; edite = null; voyage = V.liste.find((x) => x.id === e.voyage) || { id: 'garde', nom: 'Le flocon gardé', phrase: '' };
        const o = { graine: e.graine, meteo: e.meteo, gestes: e.gestes || [], phase: e.phase };
        if (!e.serre || !saitSerrer()) { semer(Object.assign(o, { jusqu: e.phase })); return; }
        const attendu = ++gen; dernier = Object.assign({ serre: e.serre }, o);      // tout de suite dans son état, sans repousser
        desserrer(e.serre).then((x) => { if (!mort && gen === attendu) semer(Object.assign(o, { etat: x, serre: e.serre })); }).catch(() => { if (!mort && gen === attendu) semer(Object.assign(o, { jusqu: e.phase })); });
      },
      plaque,
      doux(oui) { if (oui) renouveler = false; },
      ouvrirSur() { },
      annuler() { if (ciel.ouvert) api.action('ciel'); if (outil !== 'observer') outil = 'observer'; },
      async photo(largeur) {
        const l = Math.min(largeur || 2048, 2048), h = Math.min(2600, Math.round(l * H / L)), X = R.contexte(), w0 = toile.canvas.width, h0 = toile.canvas.height, c = N.el('canvas'); c.width = l; c.height = h;
        R.taille(l, h); const cb = X.cible(l, h, { format: 'rgba8' }), mg = ctx.marges(), v = vueRendu(l, h, { haut: mg.haut * l / L, bas: mg.bas * l / L }, true); v.finesse = 2; R.dessiner(v, cb);
        const o = X.lire(cb), im = new ImageData(l, h); for (let y = 0; y < h; y++) im.data.set(o.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);
        X.liberer(cb); R.taille(w0, h0); c.getContext('2d').putImageData(im, 0, 0); return c;
      },
      detruire() { mort = true; clearTimeout(effacer); if (retirer) retirer(); coureur.detruire(); R.detruire(); ciel.detruire(); toile.canvas.remove(); etiquette.remove(); volet.remove(); },
      // essais
      _: {
        info: () => info, lampe, vue, cam, pente, R, semer, suivant, ciel, pret: () => pret, passage: () => passage, jumeau: () => jum, edite: () => edite, dernier: () => dernier, versCellule, coureur,
        poser(o) { if (o.zoom) vue.zoom = cam.zoom = o.zoom; if (o.x != null) vue.x = cam.x = o.x; if (o.y != null) vue.y = cam.y = o.y; if (o.az != null) { lampe.az = o.az; lampe.libre = 1e9; } if (o.el != null) lampe.el = o.el; if (o.px != null) { pente.x = o.px; pente.main = true; } if (o.py != null) pente.y = o.py; if (o.lumiere) { api.regler('lumiere', o.lumiere); lum = CR.floconRendu.LUMIERES[o.lumiere].p.slice(); } main = true; calme = 0; }
      }
    };
    return api;
  }

  CR.bancs.flocon = { id: 'flocon', nom: 'Le flocon', phrase: 'Un cristal de neige qui pousse, et le ciel qu’il raconte.', creer };
})(window.CR);
