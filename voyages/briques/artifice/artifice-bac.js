/* Voyages — briques/artifice · le bac à sable des feux (liaison entre bac-a-sable.js et le moteur)
   ARTIFICE_BAC.creer(M, hote, o) → { bac, activer(on), poserPiece(id, x, z), camera(nom|facteur), donnees(id) }
   - dessine l'atlas des pièces posées (mortiers, gâteaux, fontaines, fusées, roues…) au canevas 2D ;
   - le décor « plage » : une plage de nuit au bord du lac, la caméra haute de quelques mètres, réglable ;
   - chaque pièce posée part par le modèle de pièce (artifice-pieces.js), avec sa pose vivante : si elle
     bascule pendant qu'elle tire, ses coups partent de travers ;
   - la propagation : la grille de chaleur de la simulation (étincelles près du sol) et les explosions,
     départs et coups rapportés par l'interprète sont transmis au bac à sable générique.
   Les corps sont dessinés plus grands que nature (×3 à ×4) et les effets réduits (échelle 0,6) : sinon une
   pièce de 20 cm serait un point quand ses étoiles montent à 40 m. */
(function () {
  'use strict';
  const FORMES = ['mortier', 'fusee', 'tube', 'gateau', 'cone', 'rampe', 'roue', 'disque', 'helice', 'bougie', 'cierge', 'petard', 'chapelet', 'boite', 'cadre'];
  const ECH_EFFETS = 0.5;

  // ───── l'atlas : une cellule par forme, 64 × 128, le corps remplit la cellule (étiré à ses dimensions) ─────
  function dessinerAtlas() {
    const NX = 8, NY = 2, CW = 64, CH = 128;
    const cv = document.createElement('canvas'); cv.width = NX * CW; cv.height = NY * CH;
    const c = cv.getContext('2d');
    const papier = (x, y, w, h, base, raies) => {
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, ombre(base, 0.55)); g.addColorStop(0.35, base); g.addColorStop(0.6, eclaire(base, 0.25)); g.addColorStop(1, ombre(base, 0.5));
      c.fillStyle = g; c.fillRect(x, y, w, h);
      if (raies) { c.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < raies; k++) c.fillRect(x, y + h * (0.2 + 0.6 * k / Math.max(1, raies - 1)) - 2, w, 3); }
    };
    FORMES.forEach((f, i) => {
      const x0 = (i % NX) * CW + 2, y0 = Math.floor(i / NX) * CH + 2, w = CW - 4, h = CH - 4;
      c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
      if (f === 'mortier') {           // un tube de carton épais, cerclé, sur une planche
        papier(x0 + 4, y0 + 6, w - 8, h - 14, '#8a8f98', 3);
        c.fillStyle = '#1a1a1c'; c.fillRect(x0 + 8, y0 + 4, w - 16, 6);
        c.fillStyle = '#5b4632'; c.fillRect(x0, y0 + h - 10, w, 10);
      } else if (f === 'fusee') {      // la fusée et sa baguette
        c.fillStyle = '#8b6b44'; c.fillRect(x0 + w / 2 - 2, y0 + h * 0.35, 4, h * 0.65);
        papier(x0 + w * 0.3, y0 + 14, w * 0.4, h * 0.38, '#ffffff', 2);
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x0 + w * 0.3, y0 + 16); c.lineTo(x0 + w / 2, y0); c.lineTo(x0 + w * 0.7, y0 + 16); c.fill();
      } else if (f === 'tube' || f === 'bougie' || f === 'cierge') {
        if (f === 'cierge') { c.fillStyle = '#9c9c9c'; c.fillRect(x0 + w / 2 - 2, y0, 4, h); c.fillStyle = '#5a5a5a'; c.fillRect(x0 + w / 2 - 5, y0, 10, h * 0.55); }
        else { papier(x0 + 6, y0 + 2, w - 12, h - 4, '#ffffff', f === 'tube' ? 5 : 1); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 + 6, y0 + 2, w - 12, 5); }
      } else if (f === 'gateau') {     // la batterie : une boîte, ses tubes visibles en haut, une étiquette
        papier(x0, y0 + 10, w, h - 10, '#ffffff', 0);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x0, y0 + 10, w, 6);
        c.fillStyle = '#e8d9b0'; c.fillRect(x0 + 6, y0 + h * 0.45, w - 12, h * 0.22);
        c.fillStyle = 'rgba(40,20,10,.55)'; for (let k = 0; k < 5; k++) c.fillRect(x0 + 10 + k * (w - 20) / 4 - 3, y0 + h * 0.5, 6, h * 0.1);
        c.fillStyle = '#2b2b2b'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x0 + 6 + k * (w - 12) / 5, y0 + 8, 4, 3, 0, 0, 7); c.fill(); }
      } else if (f === 'cone') {       // la fontaine : un cône sur un socle
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x0 + w / 2 - 6, y0 + 4); c.lineTo(x0 + w / 2 + 6, y0 + 4); c.lineTo(x0 + w, y0 + h - 12); c.lineTo(x0, y0 + h - 12); c.fill();
        const g = c.createLinearGradient(x0, 0, x0 + w, 0); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
        c.fillStyle = g; c.beginPath(); c.moveTo(x0 + w / 2 - 6, y0 + 4); c.lineTo(x0 + w / 2 + 6, y0 + 4); c.lineTo(x0 + w, y0 + h - 12); c.lineTo(x0, y0 + h - 12); c.fill();
        c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x0 + w * 0.2, y0 + h * 0.55, w * 0.6, 5);
        c.fillStyle = '#3c3026'; c.fillRect(x0 - 2, y0 + h - 12, w + 4, 12);
      } else if (f === 'rampe') {      // une planche et sa rangée de tubes
        c.fillStyle = '#5b4632'; c.fillRect(x0, y0 + h * 0.75, w, h * 0.25);
        for (let k = 0; k < 7; k++) papier(x0 + 2 + k * (w - 4) / 7, y0 + h * 0.25, (w - 4) / 7 - 2, h * 0.5, '#ffffff', 0);
      } else if (f === 'roue') {       // le poteau et la roue
        c.fillStyle = '#6b5236'; c.fillRect(x0 + w / 2 - 3, y0 + h * 0.3, 6, h * 0.7);
        c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.arc(x0 + w / 2, y0 + h * 0.22, w * 0.42, 0, 7); c.stroke();
        c.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.beginPath(); c.moveTo(x0 + w / 2, y0 + h * 0.22); c.lineTo(x0 + w / 2 + Math.cos(a) * w * 0.42, y0 + h * 0.22 + Math.sin(a) * w * 0.42); c.stroke(); }
      } else if (f === 'disque' || f === 'helice') {
        papier(x0, y0 + h * 0.3, w, h * 0.7, '#ffffff', 0);
        if (f === 'helice') { c.fillStyle = '#ffffff'; c.fillRect(x0, y0 + h * 0.15, w, h * 0.15); }
      } else if (f === 'petard' || f === 'boite') {
        papier(x0 + 4, y0 + 8, w - 8, h - 8, '#ffffff', f === 'boite' ? 1 : 0);
        c.fillStyle = '#ece3cc'; c.fillRect(x0 + w / 2 - 2, y0, 4, 10);
      } else if (f === 'chapelet') {   // une tresse de petits pétards
        for (let k = 0; k < 9; k++) { papier(x0 + (k % 2) * w * 0.5, y0 + k * h / 9, w * 0.5, h / 9 - 2, '#ffffff', 0); }
        c.fillStyle = '#d7c9a6'; c.fillRect(x0 + w / 2 - 1, y0, 2, h);
      } else if (f === 'cadre') {      // le cadre de bois des lances
        c.strokeStyle = '#6b5236'; c.lineWidth = 4; c.strokeRect(x0 + 4, y0 + 4, w - 8, h * 0.7);
        c.beginPath(); c.moveTo(x0 + w / 2, y0 + h * 0.7); c.lineTo(x0 + w / 2, y0 + h); c.stroke();
        c.fillStyle = '#e9e2d0'; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; c.fillRect(x0 + w / 2 + Math.cos(a) * w * 0.28 - 2, y0 + h * 0.37 + Math.sin(a) * h * 0.2 - 2, 4, 4); }
      }
      c.restore();
    });
    return { canvas: cv, nx: NX, ny: NY };
  }
  function ombre(hex, k) { const v = parseInt(hex.slice(1), 16); const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; return 'rgb(' + Math.round(r * k) + ',' + Math.round(g * k) + ',' + Math.round(b * k) + ')'; }
  function eclaire(hex, k) { const v = parseInt(hex.slice(1), 16); const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; return 'rgb(' + Math.round(r + (255 - r) * k) + ',' + Math.round(g + (255 - g) * k) + ',' + Math.round(b + (255 - b) * k) + ')'; }
  const rgb = (hex) => { const v = parseInt(hex.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

  function creer(M, hote, opt) {
    opt = opt || {};
    const PZ = window.ARTIFICE_PIECES, MAG = window.ARTIFICE_MAGASIN, sim = M.sim;
    const at = dessinerAtlas();
    M.atlas(at.canvas, at.nx, at.ny);
    // une pièce posée garde ses réglages : { id, couleurs, calibre }
    const piece = (d) => { const p = MAG.PAR_ID[d.id] || MAG.PAR_ID.fontaine; const n = PZ.normaliser(Object.assign({}, p, d.calibre ? { calibre: d.calibre } : {})); return n; };
    function corpsVisible(p) {
      const c = p.corps, h0 = c.h || 0.3, l0 = c.l || 0.1;
      const h = Math.max(1.3, Math.min(4.8, h0 * 9)), l = Math.min(4.8, l0 * h / h0);
      return { h, l: Math.max(0.34, l) };
    }
    function gabarit(d) {
      const p = piece(d), cv = corpsVisible(p), k = PZ.echelle(p.calibre);
      const masse = { bombe: 2 + 8 * k, salve: 6, batterie: 1.2 + 4 * k, chandelle: 0.4, fusee: 0.3, fontaine: 0.6, mine: 1.2, comete: 0.8, rampe: 4, cascade: 3, roue: 2, tourbillon: 0.08, girandole: 0.1, bengale: 0.2, cierge: 0.05, petard: 0.05, chapelet: 0.3, fumigene: 0.3, lance: 6 }[p.type] || 1;
      return { r: cv.l / 2, h: cv.h, masse, expo: p.meche.expo, meche: p.meche.retard, empilable: true };
    }
    const bac = window.BAC_A_SABLE.creer({
      hote, cle: 'voyages-artifice-bac', limites: { x: [-28, 28], z: [24, 80] },      // le fond : avant la ligne d'eau (≈ 85 à 115 m)
      projeter: (x, y, z) => M.projeter(x, y, z),
      versSol: (sx, sy) => M.versSol(sx, sy),
      gabarit,
      declencher(o) {
        const p = Object.assign({}, piece(o.donnees)); const cv = corpsVisible(p);
        p.corps = Object.assign({}, p.corps, { h: cv.h, l: cv.l }); p.__norm = true;
        return PZ.tirer(sim, p, { couleurs: o.donnees.couleurs, echelle: ECH_EFFETS, eclat: 0.55, pose: () => bac.pose(o), rapport: (e) => bac.evenement(e, o) });
      },
      surAllumage(o) { if (sim.son && !sim.silence) sim.son('meche', o.x, o.y, o.z, { duree: Math.min(3, o.retard) }); },
      surPince(k) { zoom(1 / k); },
      surSelection: opt.surSelection, surChange: opt.surChange,
    });

    // ───── la caméra du bac à sable : trois cadrages, et le pincement entre eux ─────
    // l : largeur du sol vue à la distance cible, relative au cadrage moyen ; plus large = plus de ciel au-dessus des pièces
    let cam = { l: 1 };
    function appliquer() {
      const v = M.vue(), r = hote.getBoundingClientRect(), portrait = r.width < r.height;
      void v;
      M.regler({ camera: { hauteur: 3.6 + 3.2 * cam.l, cible: 50, largeur: (portrait ? 21 : 38) * cam.l, horizon: portrait ? 0.44 - 0.04 * (cam.l - 1) : 0.4 - 0.05 * (cam.l - 1) } });
    }
    function zoom(k) { cam.l = Math.max(0.6, Math.min(3, cam.l * k)); appliquer(); }
    function camera(nom) { cam.l = typeof nom === 'number' ? nom : nom === 'large' ? 2.6 : nom === 'proche' ? 0.7 : 1; appliquer(); }

    // ───── à chaque image : mèches qui crépitent, propagation, pièces vers le rendu ─────
    let actif = false;
    const C = window.ARTIFICE_COULEURS;
    M.abonner((dt) => {
      if (!actif) return;
      // étincelles des mèches qui brûlent, et du pied des pièces allumées
      for (const m of bac.meches) if (m.etat === 'brule') { const q = bac.pointMeche(m, m.avance); for (let k = 0; k < 2; k++) sim.etoile(sim.rec('debris'), q.x, 0.06, q.z, (Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3, 0.25, 0.7, 1.2, C.coul('or'), null, 2, 0, 2300, 1400); }
      for (const o of bac.objets) if (o.etat === 'meche' && Math.random() < 0.7) sim.etoile(sim.rec('debris'), o.x + o.r * 0.6, o.y + 0.1, o.z, (Math.random() - 0.5) * 2, Math.random() * 2.5, (Math.random() - 0.5) * 2, 0.22, 0.7, 1.1, C.coul('or'), null, 2, 0, 2300, 1400);
      bac.maj(dt, { chaleur: (x, z, r) => sim.chaleurEn(x, z, r) });
      M.objets(bac.objets.map((o) => {
        const d = o.donnees, p = piece(d), forme = p.corps.forme, teinte = rgb(p.corps.teinte || '#999999');
        return { x: o.x, y: o.y, z: o.z, axe: bac.axe(o), h: o.h, l: o.r * 2, cellule: Math.max(0, FORMES.indexOf(forme)), brule: o.brule * 0.9, meche: o.etat === 'meche' ? 1 : 0, teinte, sel: bac.sel.has(o.id) };
      }));
    });
    function activer(on) {
      actif = !!on; bac.activer(on);
      if (on) { sim.activerGrille({ x0: -45, z0: 10, pas: 0.5, nx: 180, nz: 260, h: 1.8 }); M.regler({ decor: 'plage', spectacle: false }); appliquer(); }
      else { sim.activerGrille(null); M.objets([]); }
    }
    return {
      bac, activer, camera, zoom, gabarit, piece, FORMES, projeter: (x, y, z) => M.projeter(x, y, z),
      poserPiece(id, x, z, d) { return bac.poser(Object.assign({ id }, d || {}), x, z); },
      donnees: (id, d) => Object.assign({ id }, d || {}),
      actif: () => actif,
    };
  }
  window.ARTIFICE_BAC = { creer, FORMES, ECH_EFFETS };
})();
