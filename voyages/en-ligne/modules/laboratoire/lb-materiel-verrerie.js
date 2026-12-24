/* Voyages — Laboratoire : verrerie et récipients. Catalogue + contenu (liquides, solides, gaz, température).
   LB.TYPES[type] = { nom, famille, img, hCm, vol (mL, 0 = pas de contenance), verre (dessin « blanc → transparent »), ouvert, bouchon, poudre, pose (modes où il existe) }
   Un objet de la scène : { id, type, x, y, angle, contenu:{liquides:[{id,volume}], solides:[{id,masse}], gaz:[…], T}, bouche:bool, reactif?, sur? }
   Le profil intérieur (lb-profils.js, calculé depuis la photo) donne la forme où le contenu peut se tenir. */
(function () {
  'use strict';
  var LB = window.LB, T = LB.TYPES;
  function def(id, nom, fam, hCm, vol, o) { T[id] = Object.assign({ id: id, nom: nom, famille: fam, img: 'materiel/' + id, hCm: hCm, vol: vol, verre: true, ouvert: true, bouchon: false, poudre: false, pose: 'sfm' }, o || {}); }
  // sérieux (s), savant fou (f), maison (m) : lettres de `pose`
  def('becher', 'Bécher 250 mL', 'verre', 9.5, 250, { pose: 'sfm' });
  def('erlenmeyer', 'Erlenmeyer 250 mL', 'verre', 13, 250, { bouchon: true });
  def('ballon-rond', 'Ballon à fond rond', 'verre', 15, 250, { bouchon: true });
  def('eprouvette', 'Éprouvette 100 mL', 'verre', 22, 100, {});
  def('tube-essai', 'Tube à essai', 'verre', 15, 20, { bouchon: true, pose: 'sfm' });
  def('fiole-jaugee', 'Fiole jaugée', 'verre', 18, 100, { bouchon: true });
  def('burette', 'Burette', 'verre', 40, 25, { pose: 's' });
  def('entonnoir', 'Entonnoir et filtre', 'verre', 11, 60, { filtre: true });
  def('verre-montre', 'Verre de montre', 'verre', 2.5, 15, {});
  def('capsule', 'Capsule en porcelaine', 'verre', 4, 40, { verre: false });
  def('cristallisoir', 'Cristallisoir', 'verre', 6, 300, {});
  def('boite-petri', 'Boîte de Petri', 'verre', 2, 20, { boite: true });
  def('ampoule-decanter', 'Ampoule à décanter', 'verre', 24, 250, { bouchon: true, pose: 's' });
  def('portoir', 'Portoir à tubes', 'support', 9, 0, { verre: false, pose: 'sf', dessus: { y: 0.28, x0: 0.1, x1: 0.9 } });
  // flacons de réactifs : le contenu et l'étiquette viennent du réactif
  def('flacon-ambre', 'Flacon ambré', 'flacon', 12, 500, { bouchon: true, verre: false, flacon: true, pose: 'sf' });
  def('flacon-clair', 'Flacon', 'flacon', 12, 500, { bouchon: true, flacon: true, pose: 'sf' });
  def('flacon-poudre', 'Pot de poudre', 'flacon', 9, 400, { bouchon: true, verre: false, flacon: true, poudre: true, pose: 'sfm' });
  def('spatule', 'Spatule', 'outil', 14, 0, { verre: false, outil: 'spatule', pose: 'sfm' });
  // savant fou
  def('ballon-tordu', 'Ballon tordu', 'verre', 16, 250, { bouchon: true, pose: 'f' });
  def('alambic-cuivre', 'Alambic de cuivre', 'verre', 18, 300, { verre: false, pose: 'f', bouchon: true });
  def('flacon-bulbeux', 'Flacon bulbeux', 'verre', 18, 200, { bouchon: true, pose: 'f' });
  def('eprouvette-torsadee', 'Éprouvette torsadée', 'verre', 20, 80, { pose: 'f' });
  def('bocal-etiquette', 'Gros bocal', 'verre', 18, 800, { bouchon: true, pose: 'f' });
  def('fiole-serpentin', 'Fiole à serpentin', 'verre', 15, 200, { bouchon: true, pose: 'f' });
  def('becher-fou', 'Bécher cerclé', 'verre', 10, 300, { pose: 'f' });
  def('flacon-carre-fou', 'Flacon carré', 'flacon', 13, 500, { bouchon: true, flacon: true, pose: 'f' });
  // maison
  def('verre', 'Verre', 'verre', 10, 250, { pose: 'm' });
  def('bol', 'Bol', 'verre', 5.5, 500, { verre: false, pose: 'm', etiq: true });
  def('bouteille', 'Bouteille', 'verre', 22, 500, { bouchon: true, pose: 'm', etiq: true });
  def('bocal-maison', 'Bocal', 'verre', 12, 450, { img: 'materiel/bocal-etiquette', bouchon: true, pose: 'm', etiq: true });
  def('pince', 'Pince', 'outil', 14, 0, { img: 'materiel/spatule', verre: false, outil: 'spatule', pose: 'sf' });
  def('cuillere', 'Cuillère', 'outil', 14, 0, { img: 'materiel/spatule', verre: false, outil: 'spatule', pose: 'm' });
  def('pipette', 'Pipette', 'outil', 17, 3, { outil: 'pipette', pipette: 3, pose: 'sfm', verre: true });

  /* ---------- profil intérieur ---------- */
  // LB.PROFILS[type] = { r: h/l de l'image recadrée, n: nombre de rangées, g:[…], d:[…] (xg, xd normalisés 0..1 par rangée, -1 = rien), haut: première rangée de contenance, bas: dernière }
  LB.profil = function (type) {
    var nom = (T[type] ? T[type].img : 'materiel/' + type).replace('materiel/', ''); if (!(LB.PROFILS || {})[nom] && LB.DESSIN && LB.DESSIN[nom] && !LB.aPhoto(nom)) LB.dessin(nom);
    var p = (LB.PROFILS || {})[nom]; if (p) return p;
    var t = T[type], n = 40, g = [], d = []; for (var i = 0; i < n; i++) { g.push(i < 2 ? -1 : 0.14); d.push(i < 2 ? -1 : 0.86); }
    return { r: 1.2, n: n, g: g, d: d, haut: 2, bas: n - 2, vide: true };
  };
  /* hauteur (fraction 0 haut..1 bas de l'image) de la surface pour un volume donné */
  LB.surfaceY = function (type, vol) {
    var t = T[type], p = LB.profil(type), f = LB.clamp(vol / (t.vol || 1), 0, 1.02), n = p.n;
    // volume cumulé ∝ aire des rangées ; on remplit du bas vers le haut jusqu'à la fraction f de l'aire utile
    var tot = 0, i, a = []; for (i = p.bas; i >= p.haut; i--) { var w = p.g[i] < 0 ? 0 : (p.d[i] - p.g[i]); tot += w * w; a.push([i, w * w]); }
    var cible = tot * f, c = 0; for (i = 0; i < a.length; i++) { if (c + a[i][1] >= cible) return (a[i][0] + 1 - (a[i][1] ? (cible - c) / a[i][1] : 0)) / n; c += a[i][1]; }
    return p.haut / n;
  };

  /* ---------- contenu ---------- */
  LB.contenu = {
    neuf: function () { return { liquides: [], solides: [], gaz: [], T: 20 }; },
    volume: function (c) { return c.liquides.reduce(function (s, l) { return s + l.volume; }, 0); },
    masseSolide: function (c) { return c.solides.reduce(function (s, l) { return s + l.masse; }, 0); },
    vide: function (c) { return !c.liquides.length && !c.solides.length; },
    copie: function (c) { return JSON.parse(JSON.stringify(c)); },
    reactif: function (id) {
      var C = window.LBCHIMIE, R = (C && C.REACTIFS && C.REACTIFS[id]) || (window.LB_REACTIFS && window.LB_REACTIFS[id]);
      if (R) { if (R.danger == null) R.danger = R.d ? R.d[0] : 0; if (R.opacite == null) R.opacite = R.trouble != null ? Math.max(R.trouble, R.teinte ? 0.25 + R.teinte * 0.5 : 0.06) : 0.3; if (R.densite == null && R.dens != null) R.densite = R.dens; return R; }
      return (LB.REACTIFS_SECOURS || {})[id] || { nom: id, etat: 'liquide', couleur: '#cfe9f1', opacite: 0.35, danger: 0 };
    },
    /* couleur moyenne (pondérée par le volume) et opacité du liquide, pour le dessin de secours */
    teinte: function (c) {
      var V = 0, r = 0, g = 0, b = 0, o = 0; c.liquides.forEach(function (l) { var R = LB.contenu.reactif(l.id), h = R.couleur || '#cfe9f1', k = l.volume; V += k; r += parseInt(h.substr(1, 2), 16) * k; g += parseInt(h.substr(3, 2), 16) * k; b += parseInt(h.substr(5, 2), 16) * k; o += (R.opacite == null ? 0.4 : R.opacite) * k; });
      return V ? { r: r / V | 0, g: g / V | 0, b: b / V | 0, a: Math.min(0.95, o / V + 0.15) } : null;
    },
    /* ajoute un réactif ; passe par la chimie de C si elle existe, sinon mélange simple. Renvoie { effets, messages } */
    ajouter: function (obj, id, q, ctx) {
      var C = window.LBCHIMIE, R = LB.contenu.reactif(id), res = { effets: [], messages: [] };
      if (C && C.ajouter && C.REACTIFS && C.REACTIFS[id]) { try { var r = C.ajouter(obj.contenu, id, q, Object.assign({ obj: obj, bouche: obj.bouche, mode: LB.mode }, ctx || {})); if (r) { if (r.contenu) obj.contenu = r.contenu; res.effets = r.effets || []; res.messages = r.messages || []; return res; } } catch (e) { /* repli */ } }
      var c = obj.contenu, solide = R.etat === 'solide' || R.etat === 'poudre', liste = solide ? c.solides : c.liquides, cle = solide ? 'masse' : 'volume', e = liste.filter(function (x) { return x.id === id; })[0];
      if (e) e[cle] += q; else { var o = { id: id }; o[cle] = q; liste.push(o); }
      return res;
    },
    /* retire une fraction/quantité de liquide, proportionnellement ; renvoie [{id,volume}] */
    prelever: function (obj, vol) {
      var c = obj.contenu, V = LB.contenu.volume(c), out = []; if (V <= 0) return out; var k = Math.min(1, vol / V);
      c.liquides.forEach(function (l) { var q = l.volume * k; l.volume -= q; out.push({ id: l.id, volume: q }); });
      c.liquides = c.liquides.filter(function (l) { return l.volume > 1e-4; }); return out;
    },
    preleverSolide: function (obj, m) { var c = obj.contenu, out = [], M = LB.contenu.masseSolide(c); if (M <= 0) return out; var k = Math.min(1, m / M); c.solides.forEach(function (s) { var q = s.masse * k; s.masse -= q; out.push({ id: s.id, masse: q }); }); c.solides = c.solides.filter(function (s) { return s.masse > 1e-4; }); return out; },
    texte: function (c) {
      var p = []; c.liquides.forEach(function (l) { p.push(Math.round(l.volume * 10) / 10 + ' mL de ' + LB.contenu.reactif(l.id).nom.toLowerCase()); });
      c.solides.forEach(function (s) { p.push(Math.round(s.masse * 100) / 100 + ' g de ' + LB.contenu.reactif(s.id).nom.toLowerCase()); }); return p.length ? p.join(', ') : 'vide';
    }
  };
  // quelques réactifs de secours (la chimie complète vient de lb-chimie-reactifs.js)
  LB.REACTIFS_SECOURS = {
    eau: { nom: 'Eau', etat: 'liquide', couleur: '#bfe4f2', opacite: 0.25, danger: 0, formule: 'H₂O' },
    colorant: { nom: 'Colorant bleu', etat: 'liquide', couleur: '#2a6bd6', opacite: 0.7, danger: 0 },
    sel: { nom: 'Sel', etat: 'poudre', couleur: '#f4f4f0', danger: 0, formule: 'NaCl' }
  };
})();
