/* Les Îles de la casserole · banc « Quand la mer reprend son île » (il-temps.js).
   La même île, de la roche fumante à l'anneau de corail. Les âges sont calculés une fois (il-terrain.js : éruptions, rivières, houle,
   enfoncement, corail, forêt), gardés en images serrées, et le curseur glisse de l'un à l'autre : entre deux âges calculés, le relief est
   interpolé. Le temps passe de 0 à 4,5 millions d'années ; l'éclairage, lui, reste celui de l'heure choisie. */
window.IL.module('temps', function (IL) {
  'use strict';
  const N = IL.noyau, B = N.borne;
  /* âges calculés (années après la fin des éruptions) */
  const AGES = [0, 1e5, 2.5e5, 5e5, 7.5e5, 1e6, 1.4e6, 1.9e6, 2.5e6, 3.3e6, 4.5e6];

  /* un instantané serré, sur la fenêtre où l'île change : altitudes au décimètre, couches en octets */
  const PAS = { sable: 15, recif: 15, foret: 36, jeune: 30, riv: 51 }, COUCHES = ['sable', 'recif', 'foret', 'jeune', 'riv'];
  function serrer(c, an) {
    const F = IL.terrain.fenetre(c, 1560), n = (F[2] - F[0] + 1) * (F[3] - F[1] + 1), i = { an, F, z: new Int16Array(n), chutes: an > 5e4 && an < 2.6e6 ? IL.terrain.cascades(c, 3) : [] }, r = c.plus.riviere; for (const k of COUCHES) i[k] = new Uint8Array(n); let q = 0;
    for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++, q++) { const k = y * c.l + x; i.z[q] = Math.round(B(N.altitude(c, k) * 10, -32000, 32000)); i.sable[q] = Math.min(255, c.sable[k] * 60); i.recif[q] = Math.min(255, c.recif[k] * 60); i.foret[q] = c.foret[k] * 255; i.jeune[q] = c.roche[k] + c.sable[k] > 0.01 ? 255 * Math.exp(-Math.max(0, c.an - c.ne[k]) / 14000) : 0; i.riv[q] = i.chutes.length ? r[k] * 255 : 0; }
    return i;
  }
  /* mise en colis pour l'embarquer dans la page (outil ages.mjs) puis relecture : écarts au voisin, rangés par octets, comprimés */
  const plier = (v) => { const a = Math.abs(v); return v < 0 ? -(a <= 120 ? a : 120 + Math.round((a - 120) / 6)) : a <= 120 ? a : 120 + Math.round((a - 120) / 6); }, deplier = (v) => { const a = Math.abs(v), w = a <= 120 ? a : 120 + (a - 120) * 6; return v < 0 ? -w : w; };
  function empaqueter(liste) {
    const w = liste[0].F[2] - liste[0].F[0] + 1, n = liste[0].z.length, o = new Uint8Array(liste.length * n * 7); let p = 0;
    for (const i of liste) { const v = Int32Array.from(i.z, plier), g = (k) => (k % w ? v[k - 1] : 0) + (k >= w ? v[k - w] : 0) - (k % w && k >= w ? v[k - w - 1] : 0); for (let k = 0; k < n; k++) { const d = v[k] - (k ? g(k) : 0), z = d >= 0 ? 2 * d : -2 * d - 1; o[p + k] = z & 255; o[p + n + k] = z >> 8; } p += 2 * n;
      for (const nom of COUCHES) { const pas = PAS[nom], s = i[nom]; let av = 0; for (let k = 0; k < n; k++) { const x = Math.round(s[k] / pas), h = k >= w ? Math.round(s[k - w] / pas) : 0; o[p + k] = (x - h) & 255; av = x; } p += n; } }
    return o;
  }
  function deballer(o, tete) {
    const n = tete.n, w = tete.F[2] - tete.F[0] + 1; let p = 0; return tete.ages.map((an, q) => { const i = { an, F: tete.F, z: new Int16Array(n), chutes: tete.chutes[q] }, v = new Int32Array(n); for (let k = 0; k < n; k++) { const z = o[p + k] | (o[p + n + k] << 8), d = z & 1 ? -((z + 1) >> 1) : z >> 1; v[k] = d + (k % w ? v[k - 1] : 0) + (k >= w ? v[k - w] : 0) - (k % w && k >= w ? v[k - w - 1] : 0); i.z[k] = deplier(v[k]); } { const s = i.z.slice(); for (let k = w + 1; k < n - w - 1; k++) if (Math.abs(s[k]) > 130) i.z[k] = Math.round(s[k] * 0.52 + 0.12 * (s[k - 1] + s[k + 1] + s[k - w] + s[k + w])); } p += 2 * n;
      for (const nom of COUCHES) { const pas = PAS[nom], s = (i[nom] = new Uint8Array(n)), x = new Uint8Array(n); for (let k = 0; k < n; k++) { x[k] = (o[p + k] + (k >= w ? x[k - w] : 0)) & 255; s[k] = Math.min(255, x[k] * pas); } p += n; } return i; });
  }
  let deplies = null;   // les âges, dépliés par le travailleur
  IL.metiers.ages = (E) => embarques(E);
  async function embarques(E) {
    if (deplies) return deplies; E = E || IL.agesEmbarques; if (!E || typeof DecompressionStream === 'undefined') return null;
    try { const b = Uint8Array.from(atob(E.b64), (x) => x.charCodeAt(0)), f = new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))); return deballer(new Uint8Array(await f.arrayBuffer()), E.tete); } catch (e) { console.warn('âges embarqués illisibles', e); return null; }
  }
  /* la suite des âges, un par appel (le premier appel bâtit l'île) */
  function histoire(depart) {
    const T = IL.terrain, h = { ages: [], neuve: null, i: -2, fini: false }; let c = null;
    h.suivant = function () {
      if (h.fini) return false;
      if (h.i === -2) { c = depart ? N.champDe(N.champEtat(depart)) : T.neuve(7); c.plus.graine = depart && depart.plus.graine || 7; h.neuve = serrer(c, -3e5); h.neuve.jeune.fill(255); h.i = -1; }
      else if (h.i === -1) { T.batir(c); h.base = c.an; h.ages.push(serrer(c, 0)); h.i = 0; }
      else { const a = AGES[h.i + 1] - AGES[h.i]; T.vieillir(c, a, { pas: 25000 }); h.ages.push(serrer(c, AGES[h.i + 1])); h.i++; if (h.i >= AGES.length - 1) h.fini = true; }
      return !h.fini;
    };
    h.champ = () => c;
    return h;
  }

  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: IL.rendu.budget(ctx.qualite) }), gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    let rendu = IL.rendu.creer(gl, { qualite: ctx.qualite, pano: creer.pano }), W = 1, H = 1, mort = false, eveille = true, pause = true, tt = 0, dernier = -99, neuve = true;
    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { rendu = null; }, restaure() { rendu = IL.rendu.creer(gl, { qualite: ctx.qualite }); rendu.taille(W, H); } }) : null;
    const reg = { age: 0.75, heure: 18.35, vitesse: 1, vent: 5, mer: 0, oiseaux: true, vue: 'large', brume: 1 };
    const cam = { cible: [0, 150, 0], dist: 2550, azimut: 0.62, elev: 0.042, fov: 0.72, decale: 0 };
    const c = IL.terrain.plancher(7), base = c.fond.slice(); c.plus.fenetre = IL.terrain.fenetre(c, 1560); let h = histoire(null), montre = null, vise = reg.age, colis = null;
    const suite = () => colis || [h.neuve].concat(h.ages);
    function jusqua(ma) { if (colis) return; while (!h.fini && !(h.ages.length && h.ages[h.ages.length - 1].an >= ma * 1e6 - 1)) h.suivant(); }
    /* pose l'âge (en millions d'années ; négatif : pendant les éruptions) dans le champ */
    function poser(ma) {
      jusqua(ma); const s = suite(), an = ma * 1e6; let i = 0; while (i < s.length - 2 && s[i + 1].an <= an) i++; const a = s[i], b = s[Math.min(s.length - 1, i + 1)], u = b.an > a.an ? B((an - a.an) / (b.an - a.an), 0, 1) : 0, v = 1 - u, { fond, roche, sable, recif, foret, ne } = c, F = a.F, R = c.plus.riviere || (c.plus.riviere = new Float32Array(c.l * c.h)), pr = u > 0.5 ? b : a;
      const enf = Math.max(0, an) * 1e-4; for (let k = 0; k < fond.length; k++) fond[k] = base[k] - 60 - enf;   // autour de la fenêtre : le plancher, qui s'enfonce
      let q = 0; for (let y = F[1]; y <= F[3]; y++) for (let x = F[0]; x <= F[2]; x++, q++) { const k = y * c.l + x, sa = (a.sable[q] * v + b.sable[q] * u) / 60, re = (a.recif[q] * v + b.recif[q] * u) / 60; sable[k] = sa; recif[k] = re; roche[k] = 5; fond[k] = (a.z[q] * v + b.z[q] * u) * 0.1 - sa - re - 5; foret[k] = (a.foret[q] * v + b.foret[q] * u) / 255; const j = (a.jeune[q] * v + b.jeune[q] * u) / 255; ne[k] = j > 0.003 ? an + 14000 * Math.log(j) : -9e9; R[k] = pr.riv[q] / 255; }
      c.an = an; c.mer = reg.mer; c.plus.cascades = pr.chutes; c.plus.graine = 7; c.plus.semis = 's' + Math.max(0, i) + (u > 0.5 ? 'b' : ''); c.version++; montre = ma;
    }
    const VUES = { large: { dist: 2250, elev: 0.042, y: 185 }, lagon: { dist: 2500, elev: 0.03, y: 170 }, vallee: { dist: 1500, elev: 0.16, y: 230 }, ciel: { dist: 4300, elev: 0.80, y: 0 }, eau: { dist: 190, elev: 0.026, y: 5, bord: -30 }, plongee: { dist: 40, elev: 0.09, y: 0, bord: -190 }, coupe: { dist: 2700, elev: 0.10, y: -150 } };
    /* le tombant du récif (ou le rivage) dans l'azimut du regard : point { x, z, y du fond } décalé de `dec` m vers le large */
    function rivage(az, dec) { let r = 2900; const s = Math.sin(az), q = Math.cos(az), h = (R) => c.fond[k0(R)] + c.roche[k0(R)] + c.sable[k0(R)] + c.recif[k0(R)], k0 = (R) => Math.round((q * R - c.z0) / c.cote) * c.l + Math.round((s * R - c.x0) / c.cote); while (r > 200 && h(r) < c.mer - 4) r -= 12; r = Math.max(120, r + dec); return { x: s * r, z: q * r, y: h(r) }; }
    /* dans le lagon : du récif vers l'île, le premier endroit assez profond pour nager au-dessus du fond */
    function lagon(az) { const e = rivage(az, 0), d = Math.hypot(e.x, e.z), s = Math.sin(az), q = Math.cos(az); let n = 0; for (let r = d - 20; r > 150; r -= 10) { const y = N.lireChamp(c, c.plus.alt, s * r, q * r); n = y < c.mer - 7 ? n + 1 : 0; if (n > 6) return { x: s * r, z: q * r, y }; } const r = d + 60; return { x: s * r, z: q * r, y: N.lireChamp(c, c.plus.alt, s * r, q * r) }; }
    let bord = null;
    function camera(dt) {
      const v = VUES[reg.vue] || VUES.large, etroit = B(1.15 / Math.max(0.35, W / H), 1, 1.75);
      if (tt - dernier > 25 && !orb.touche()) { const k = dernier < 0 ? 1 : 1 - Math.exp(-(dt || 0.016) * 0.5), d = v.dist * (1 + 0.42 * (v.bord != null ? 0 : N.doux(0.55, 0, Math.max(0, montre)))) * (1 + (etroit - 1) * (v.bord != null ? 0.2 : 0.62)); cam.dist += (d - cam.dist) * k; cam.elev += (v.elev + (reg.vue === 'lagon' && W < H ? 0.10 : 0) - cam.elev) * k; cam.cible[1] += (v.y * (1 + (v.bord != null ? 0 : 0.8) * N.doux(0.55, 0, Math.max(0, montre))) - cam.cible[1]) * k; if (v.bord != null && (!bord || bord.vue !== reg.vue || bord.age !== montre)) { if (reg.vue === 'plongee') c.plus.alt = N.altitudes(c, c.plus.alt); bord = Object.assign(reg.vue === 'plongee' ? lagon(cam.azimut) : rivage(cam.azimut, v.bord), { vue: reg.vue, age: montre }); } { const q = v.bord != null ? [bord.x, bord.z] : [0, 0]; if (reg.vue === 'plongee') cam.cible[1] = Math.max(bord.y + 2.5, c.mer - 24); cam.cible[0] += (q[0] - cam.cible[0]) * k; cam.cible[2] += (q[1] - cam.cible[2]) * k; } if (dernier < 0) dernier = tt - 26; { const v2 = { dist: d, elev: v.elev + (reg.vue === 'lagon' && W < H ? 0.10 : 0) }; if (Math.abs(v2.dist - cam.dist) < 0.8 && Math.abs(v2.elev - cam.elev) < 0.0006) { cam.dist = v2.dist; cam.elev = v2.elev; if (v.bord == null && Math.hypot(cam.cible[0], cam.cible[2]) < 0.8) cam.cible[0] = cam.cible[2] = 0; } }   // arrivée : la caméra se pose pour de bon
        if (!ctx.reduit) { const u = tt % 40; if (tt > 12 && u < 15) cam.azimut += (dt || 0) * 0.022 * Math.sin(u / 15 * Math.PI) * (Math.floor(tt / 40) % 2 ? -1 : 1); } }
      cam.fov = 0.72 + 0.22 * N.doux(0.9, 1.5, W / H); const m = ctx.marges(); cam.decale = B((m.bas - m.haut) / H * 0.6, -0.2, 0.2) - (W < H ? 0.10 : 0.02); return cam;
    }
    const orb = N.orbite(hote, cam, { elev: [0.012, 1.4], dist: [30, 9000], touche() { dernier = tt; ctx.emettre('geste'); } });
    const scene = (dt) => ({ coupe: reg.vue === 'coupe' ? { normale: [0.35, 0.937], d: 60, plancher: base, dec: -Math.max(0, montre) * 100 } : null, sousMer: reg.vue === 'plongee', champ: c, cam: camera(dt), heure: reg.heure, t: tt, dt, couv: 0.30, voile: 0.9, graine: 0.23, vent: [-reg.vent, -reg.vent * 0.4], houle: 0.75, brume: reg.brume * 0.85, vallee: 0.25 * reg.brume * B(montre * 3, 0, 1), panaches: (c.plus.cascades || []).map((q) => ({ x: q.x, y: Math.max(c.mer, q.bas) + 2, z: q.z, q: 0.20, r: 12, h: 46, rouge: 0, noir: 0 })), oiseaux: reg.oiseaux ? B(0.25 + montre * 1.2, 0, 1) : 0 });
    const PRE = [
      { id: 'foret', nom: 'La forêt au couchant', phrase: '750 000 ans : vallées, brume et oiseaux.', age: 0.75, heure: 18.35, vue: 'large', az: 0.62 },
      { id: 'noire', nom: 'La grande île noire', phrase: 'Les éruptions viennent de finir.', age: 0, heure: 7.6, vue: 'large', az: 0.62 },
      { id: 'vallees', nom: 'Les rivières creusent', phrase: '250 000 ans.', age: 0.25, heure: 16.6, vue: 'vallee', az: -0.7 },
      { id: 'lagon', nom: 'Le lagon', phrase: '1,4 million d’années : l’île s’enfonce, le corail monte.', age: 1.4, heure: 11.5, vue: 'lagon', az: 0.3 },
      { id: 'anneau', nom: 'L’anneau', phrase: '4,5 millions d’années : il ne reste que le corail.', age: 4.5, heure: 17.6, vue: 'lagon', az: 0.6 }
    ];
    const horloge = IL.rendu.horloge();
    let cadre = null; const sourd = ctx.qualite.ecouter(() => { if (cadre && !mort) inst.taille(...cadre); });
    const inst = {
      taille(l, hh, dpr) { cadre = [l, hh, dpr]; const q = toile.tailler(l, hh, dpr, ctx.qualite.echelle); W = q.w; H = q.h; if (rendu) rendu.taille(W, H); if (neuve) { neuve = false; if (W < H) cam.azimut = 0.95; } },
      image(t, dt) {
        if (!eveille || mort || montre == null) return; dt = horloge(t, dt); tt += dt;
        if (!pause) { vise = Math.min(4.5, Math.max(vise, 0) + dt * 0.09 * reg.vitesse); if (vise >= 4.5) { pause = true; ctx.emettre('reglages'); } reg.age = vise; }
        if (Math.abs(vise - montre) > 1e-4) { const e = vise - montre; poser(Math.abs(e) < 0.004 || !pause ? vise : montre + e * (1 - Math.exp(-dt * 2.4))); }
        if (rendu && !(garde && garde.estPerdu())) rendu.dessiner(scene(dt));
        if (ctx.son.ambiance) { ctx.son.ambiance('mer', 0.42); ctx.son.ambiance('vent', 0.24 * B(reg.vent / 5, 0, 2)); ctx.son.ambiance('oiseaux', reg.oiseaux ? B(0.25 + montre * 1.2, 0, 1) * 0.8 : 0); }
      },
      pause(o) { pause = !!o; if (!pause && vise >= 4.5) { vise = 0; } }, enPause: () => pause,
      regler(k, v) { reg[k] = v; if (k === 'age') { vise = v; pause = true; } if (k === 'mer' && montre != null) poser(montre); if (k === 'vue') dernier = -99; },
      reglages: () => [
        { cle: 'age', nom: 'Âge de l’île', type: 'curseur', min: -0.3, max: 4.5, pas: 0.01, valeur: reg.age, unite: 'million d’années', groupe: 'principal' },
        { cle: 'heure', nom: 'Heure', type: 'curseur', min: 0, max: 24, pas: 0.1, valeur: reg.heure, unite: 'h', groupe: 'principal' },
        { cle: 'vue', nom: 'Regard', type: 'choix', valeur: reg.vue, groupe: 'principal', options: [{ id: 'large', nom: 'Au large' }, { id: 'lagon', nom: 'Au ras du lagon' }, { id: 'vallee', nom: 'Vers les crêtes' }, { id: 'ciel', nom: 'Du ciel' }, { id: 'eau', nom: 'Au ras de l’eau' }, { id: 'plongee', nom: 'Sous la mer' }, { id: 'coupe', nom: 'En coupe' }] },
        { cle: 'vitesse', nom: 'Vitesse du temps', type: 'curseur', min: 0.2, max: 4, pas: 0.1, valeur: reg.vitesse, unite: '×', groupe: 'temps' },
        { cle: 'mer', nom: 'Niveau de la mer', type: 'curseur', min: -60, max: 60, pas: 1, valeur: reg.mer, unite: 'm', groupe: 'avance' },
        { cle: 'brume', nom: 'Brume', type: 'curseur', min: 0, max: 3, pas: 0.1, valeur: reg.brume, unite: '×', groupe: 'avance' },
        { cle: 'oiseaux', nom: 'Oiseaux', type: 'bascule', valeur: reg.oiseaux, groupe: 'avance' }
      ],
      prereglages: () => PRE,
      appliquer(id) { const p = PRE.find((q) => q.id === id) || PRE[0]; reg.age = vise = p.age; reg.heure = p.heure; reg.vue = p.vue; reg.mer = 0; cam.azimut = p.id === 'foret' && W < H ? 0.95 : p.az; dernier = -99; pause = true; ctx.emettre('neuf'); ctx.emettre('reglages'); },
      legende() { const a = montre == null ? vise : montre; if (reg.vue === 'coupe') return 'En coupe : épaisseur calculée, dessin des couches schématique'; return a < 0 ? 'Les éruptions bâtissent l’île' : a < 0.001 ? 'Les éruptions s’arrêtent' : (a < 1 ? Math.round(a * 1000).toLocaleString('fr') + ' 000 ans' : N.nombre(a, 0.01) + ' millions d’années').replace('1 000 000 ans', '1 million d’années'); },
      etat: () => ({ v: 1, banc: 'temps', reg: Object.assign({}, reg), cam: JSON.parse(JSON.stringify(cam)) }),
      restaurer(e) { if (!e) return; Object.assign(reg, e.reg || {}); if (e.cam) { Object.assign(cam, e.cam); dernier = tt; } vise = reg.age; if (montre != null) poser(vise); ctx.emettre('neuf'); },
      actif(o) { eveille = !!o; },
      async photo(largeur) { const w0 = W, h0 = H, w = Math.min(4096, largeur || 2048), hh = Math.round(w * h0 / w0), k = document.createElement('canvas'); toile.canvas.width = w; toile.canvas.height = hh; W = w; H = hh; rendu.taille(w, hh, 2); rendu.dessiner(Object.assign(scene(0), { finesse: 'posee' })); k.width = w; k.height = hh; k.getContext('2d').drawImage(toile.canvas, 0, 0); toile.canvas.width = w0; toile.canvas.height = h0; W = w0; H = h0; rendu.taille(w0, h0); rendu.dessiner(scene(0)); return k; },
      detruire() { mort = true; sourd && sourd(); orb.retirer(); if (garde) garde.detruire(); if (rendu) rendu.detruire(); toile.canvas.remove(); },
      cam, get rendu() { return rendu; }, get champ() { return c; }, get temps() { return montre; }
    };
    /* les âges embarqués arrivent en un clin d'œil ; sans eux, on les calcule ici (quelques secondes) */
    if (IL.agesEmbarques && window.DecompressionStream) inst.pret = embarques().then((l) => { colis = l; if (!mort) poser(vise); }); else poser(reg.age);
    return inst;
  }
  IL.bancs.temps = { id: 'temps', nom: 'La mer reprend son île', phrase: 'De la roche noire à l’anneau de corail : quatre millions d’années sous le doigt.', creer, programmes: () => [...IL.rendu.programmes(), ...IL.rendu.programmes(true)], donnees: async () => { const l = deplies || !IL.agesEmbarques ? null : N.travail('ages', IL.agesEmbarques); await IL.bancs.ile.donnees(); const r = l && await l; if (r) deplies = r; } };
  IL.temps = { histoire, AGES, empaqueter, serrer, embarques };
});
