/* La peau du ciel · le lieu « ville » : la mousse entre deux vitres, l'estampe, le vitrail (mêmes gestes que la page de preuve).
   La ville reste telle qu'on l'a laissée. Le papier (canevas 2D BU.papier) n'est montré qu'ici. */
(function (racine) {
  'use strict';
  const BU = racine.BU;
  let R = null, E, V, m = null, cx = null, W = 0, H = 0, ecart = 0;
  const etat = { outil: 'doigt', mode: 'mousse', anim: null, u: 0, trait: 0.5, A: null, B: null, ralenti: null, ru: 0, dernier: null };
  const doigts = new Map();
  const colonne = () => (H < 500 ? 82 : 88);
  const gauche = () => (H < 500 ? 68 : 74);          /* la place du bouton de retour : le cadre ne passe pas dessous */
  const rect = (marge) => {
    const k = R.vue.ech * R.vue.zoom, l = 2 * (m.a + 1.6) * k * marge, h = 2 * (m.b + 1.6) * k * marge;
    return { x: R.vue.px - l / 2, y: R.vue.py - h / 2, l, h };
  };
  const ouvrirMousse = (outil) => { etat.mode = 'mousse'; etat.outil = outil; etat.anim = null; etat.ralenti = null; cx.clearRect(0, 0, W, H); };
  const tirer = () => {
    if (etat.mode === 'anim') return;
    etat.mode = 'mousse'; etat.ralenti = null;
    etat.dernier = E.tirer(m); etat.mode = 'anim'; etat.u = 0; BU.dire('papier', { quoi: 'pose' });
  };
  const volet = () => {
    const n = E.tirages.length; if (n < 2) return;
    etat.A = E.tirages[n - 2]; etat.B = E.tirages[n - 1]; etat.mode = 'volet'; etat.ralenti = null; BU.dire('papier', { quoi: 'glisse' });
  };
  const vitrail = () => {
    if (etat.mode === 'vitrail') return ouvrirMousse(etat.outil);
    const t = etat.mode === 'volet' ? etat.B : E.tirages[E.tirages.length - 1];
    /* un vitrail déjà composé sur ce tirage garde ses couleurs choisies */
    const source = t || null;
    if (!V.mousse || !source || etat.source !== source) { V.composer(source ? source.json : m.exporter()); etat.source = source; }
    etat.mode = 'vitrail'; etat.ralenti = null; cx.clearRect(0, 0, W, H); BU.dire('verre', {});
  };
  const semer = (p) => { if (m.cellules().length >= 560) return -1; const i = m.semer(p.x, p.y, 0.85, 7); if (i >= 0) BU.dire('goutte', {}); return i; };
  const son = (x) => BU.borne(x / W * 2 - 1, -1, 1);
  const viser = (x, y) => {
    const p = R.versMonde(x, y), v = m.viser(p.x, p.y, Math.max(0.38, 9 / (R.vue.ech * R.vue.zoom)));
    if (!v) return;
    if (v.type === 'paroi') { m.rompre(v.id); BU.dire('cloison', { x: son(x) }); } else { const a = m.C[v.id] ? m.C[v.id].aire : 4; m.percer(v.id); BU.dire('percer', { aire: a, x: son(x) }); }
  };
  const rejouer = (x, y) => {
    const r = rect(1), id = E.trouver(etat.A, r, x, y);
    if (id < 0 || etat.B.cellules[id]) return false;
    const c = E.rejouer(etat.A, id, m.disparues[id]);
    if (!c) return false;
    etat.ralenti = c; etat.ru = 0; etat.mode = 'ralenti'; cx.clearRect(0, 0, W, H);
    return true;
  };
  const repeindre = () => { if (!m) return; W = BU.ecran.l; H = BU.ecran.h; R.cadrer(W, H, m, colonne(), gauche()); R.peindreFond({ fond: BU.images.villeFond, jardin: BU.images.villeJardin }, m, BU.ecran.k); };

  const bouton = (id, nom, icone, action, plus) => Object.assign({ id, nom, icone, action }, plus);
  const enMousse = (n) => () => etat.outil === n && etat.mode === 'mousse';
  const outils = [
    bouton('doigt', 'Toucher la mousse', '<path d="M9 11V5a1.6 1.6 0 0 1 3.2 0v5.5l5 1.2c1.2.3 1.9 1.4 1.7 2.6L18 19.5c-.2 1-1 1.7-2 1.7h-4.5c-.7 0-1.3-.3-1.7-.9L5.6 14.5c-.6-1 .5-2 1.5-1.4L9 14.8z"/>', () => ouvrirMousse('doigt'), { actif: enMousse('doigt') }),
    bouton('bulles', 'Pinceau de petites bulles', '<circle cx="8" cy="15" r="5"/><circle cx="16.5" cy="8.5" r="3.8"/><circle cx="16.5" cy="18" r="2.2"/><circle cx="8" cy="5" r="1.6"/>', () => ouvrirMousse('bulles'), { actif: enMousse('bulles') }),
    bouton('encre', 'Encrer', '<path d="M12 3c3.5 5 6 8 6 11.5a6 6 0 0 1-12 0C6 11 8.5 8 12 3z" fill="#2a1e56" stroke="#2a1e56"/>', () => ouvrirMousse('encre'), { actif: enMousse('encre') }),
    bouton('tirer', 'Poser le papier', '<path d="M5 3h14v12l-6 6H5z" fill="#f6ecd4"/><path d="M19 15h-6v6"/>', () => { if (etat.mode === 'vitrail') ouvrirMousse(etat.outil); tirer(); }),
    bouton('volet', 'Comparer deux tirages', '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M12 2v20M9 12H6M15 12h3"/>', () => (etat.mode === 'volet' ? ouvrirMousse(etat.outil) : volet()), { actif: () => etat.mode === 'volet' || etat.mode === 'ralenti', possible: () => E.tirages.length > 1, visible: () => etat.mode !== 'vitrail' }),
    bouton('poser', 'Installer le vitrail à la fenêtre', '<path d="M3 3h11v18H3z"/><path d="M8.5 3v18M3 12h11" /><path d="M16 7l5-2M16 12h6M16 17l5 2"/>', () => BU.vitrailLumiere.poser(!BU.vitrailLumiere.installe), { actif: () => !!(BU.vitrailLumiere && BU.vitrailLumiere.installe), visible: () => etat.mode === 'vitrail' && !!BU.vitrailLumiere }),
    bouton('vitrail', 'Vitrail', '<path d="M5 21V10a7 7 0 0 1 14 0v11z" fill="#d8a02a"/><path d="M12 3v18M5 12h14M5 17l7-5 7 5"/>', vitrail, { actif: () => etat.mode === 'vitrail' })
  ];

  BU.lieux.ville = {
    images: { villeFond: 'images/f2-lumiere.webp', villeJardin: 'images/t2-ombre.jpg' }, kMax: 1.6, lMax: 1600, outils,
    programmes() { R = BU.mousseRendu.creer(); E = BU.estampe; V = BU.vitrail; },
    async preparer() {
      cx = BU.papier.getContext('2d'); W = innerWidth; H = innerHeight;
      /* la plaque prend la forme de l'écran ; la ville se calme avant d'être montrée, par tranches */
      const b = 21, a = Math.round(b * Math.max(1.4, Math.min(2.1, (W - colonne() - gauche()) / H)) * 10) / 10;
      const v = BU.mousse.ville(a, b, 5, H < 500 ? 2.6 : 2.15);
      for (let i = 0; i < 6; i++) { for (let k = 0; k < 100; k++) v.pas(); BU.prepare('ville', i, 6); await new Promise((ok) => setTimeout(ok, 0)); }
      v.evenements.length = 0; m = v;
    },
    entrer() { BU.papier.style.display = 'block'; doigts.clear(); repeindre(); },
    sortir() { doigts.clear(); if (etat.mode === 'ralenti') { etat.mode = 'volet'; etat.ralenti = null; } if (BU.vitrailLumiere) BU.vitrailLumiere.finir(); },
    tailler() { repeindre(); },
    doigt(phase, d) {
      if (phase === 'pose') {
        const q = { x: d.x, y: d.y, x0: d.x, y0: d.y, t: d.t, bouge: false, long: false, seul: doigts.size === 0 };
        doigts.set(d.id, q);
        if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a.x - b.x, a.y - b.y); a.seul = b.seul = false; }
        if (etat.mode === 'mousse' && doigts.size === 1) {
          const p = R.versMonde(d.x, d.y);
          if (etat.outil === 'encre') E.poser(m, p.x, p.y, 1.6);
          if (etat.outil === 'bulles') semer(p);
        }
        return;
      }
      const q = doigts.get(d.id); if (!q) return;
      if (phase === 'bouge') {
        const dx = d.x - q.x, dy = d.y - q.y; q.x = d.x; q.y = d.y;
        if (Math.hypot(q.x - q.x0, q.y - q.y0) > 9) q.bouge = true;
        const k = R.vue.ech * R.vue.zoom, p = R.versMonde(q.x, q.y);
        if (etat.mode === 'volet') { const r = rect(1); if (q.bouge) etat.trait = BU.borne((q.x - r.x) / r.l, 0.02, 0.98); return; }
        if (etat.mode !== 'mousse') return;
        if (doigts.size === 2) {
          const [u, v] = [...doigts.values()], e = Math.hypot(u.x - v.x, u.y - v.y), c = R.versMonde((u.x + v.x) / 2, (u.y + v.y) / 2);
          m.comprimer(c.x, c.y, (ecart - e) / k * 0.02, Math.max(8, e / k));
          ecart = e; return;
        }
        if (!q.bouge) return;
        if (etat.outil === 'encre') E.poser(m, p.x, p.y, 1.6);
        else if (etat.outil === 'bulles') { if (!q.semis || Math.hypot(p.x - q.semis.x, p.y - q.semis.y) > 1.5) if (semer(p) >= 0) q.semis = p; }
        else m.pousser(p.x, p.y, dx / k, -dy / k, 5.5);
        return;
      }
      doigts.delete(d.id);
      if (phase === 'annule' || q.bouge || q.long || !q.seul || d.duree >= 450) return;
      const p = R.versMonde(q.x, q.y);
      if (etat.mode === 'mousse' && etat.outil === 'doigt') viser(q.x, q.y);
      else if (etat.mode === 'vitrail') { if (V.toucher(p.x, p.y) >= 0) BU.dire('verre', {}); }
      else if (etat.mode === 'volet') { if (!rejouer(q.x, q.y)) { const r = rect(1); if (q.x < r.x || q.x > r.x + r.l || q.y < r.y || q.y > r.y + r.h) ouvrirMousse(etat.outil); } }
      else if (etat.mode === 'anim' && etat.u > E.DUREE) { if (E.tirages.length > 1) volet(); else ouvrirMousse('encre'); }
      else if (etat.mode === 'ralenti') { etat.mode = 'volet'; etat.ralenti = null; }
    },
    simuler(dt) {
      for (const d of doigts.values()) {
        if (etat.mode === 'mousse' && etat.outil === 'doigt' && doigts.size === 1 && d.seul && !d.bouge && performance.now() - d.t > 420) {
          d.long = true; const p = R.versMonde(d.x, d.y), c = m.celluleEn(p.x, p.y);
          if (c >= 0) m.gonfler(c, (6 + m.C[c].a0 * 0.5) * dt);
        }
      }
      if (etat.mode === 'ralenti') {
        etat.ru += dt;
        if (etat.ru > 0.7) etat.ralenti.avancer(dt * 0.28);
        if (etat.ru > 5.5) { etat.mode = 'volet'; etat.ralenti = null; }
      } else if (etat.mode === 'mousse' || etat.mode === 'anim') {
        if (etat.mode === 'mousse') m.avancer(dt);
        E.couler(m);
      }
      if (etat.mode === 'anim') etat.u += dt;
    },
    dessiner(dt) {
      const vit = etat.mode === 'vitrail', mm = vit ? V.mousse : etat.mode === 'ralenti' ? etat.ralenti : m;
      R.encreDe = (p, u) => E.lire(p, u); R.encreSommet = (S) => S.encre || 0; R.couleurDe = (id) => V.couleur(id);
      R.effets(mm, etat.mode === 'ralenti' ? dt * 0.28 : dt); mm.evenements.length = 0;
      R.dessiner(mm, vit);
      cx.clearRect(0, 0, W, H);
      if (etat.mode === 'anim') {
        if (etat.u > 3.0) { cx.fillStyle = 'rgba(40,24,8,' + Math.min(0.4, (etat.u - 3) * 0.6) + ')'; cx.fillRect(0, 0, W, H); }
        E.animer(cx, etat.dernier, rect(1), etat.u);
      } else if (etat.mode === 'volet') {
        cx.fillStyle = 'rgba(40,24,8,.38)'; cx.fillRect(0, 0, W, H);
        E.volet(cx, etat.A, etat.B, rect(1), etat.trait);
      }
      if (BU.vitrailLumiere) BU.vitrailLumiere.suivre(dt);
    },
    mesures: [
      { nom: 'mousse', faire() { ouvrirMousse('doigt'); const c = BU.mousse.Mousse.importer(m.exporter()), t0 = performance.now(); for (let i = 0; i < 120; i++) c.pas(); return { 'simulation ms': ((performance.now() - t0) / 30).toFixed(2), cellules: m.cellules().length }; } },
      { nom: 'vitrail', faire() { if (etat.mode !== 'vitrail') vitrail(); } }
    ],
    essai: { etat, tirer, volet, vitrail, ouvrirMousse, rejouer, point: (x, y) => R.versEcran(x, y), get m() { return m; }, get R() { return R; } }
  };
})(window);
