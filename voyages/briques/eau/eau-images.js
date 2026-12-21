/*
 * L'Eau — les images générées (agent D). Global `EAU_IMAGES`. Script classique, sans dépendance.
 * Les 38 images vivent dans `images/` en WebP (préparées par `eau-detourer.py` : planches et décors détourés en alpha).
 *
 *   EAU_IMAGES.charger(['eau-planche-vie-lagon', …], 'images/')  → Promise<{ id: HTMLImageElement }>   (sans réseau : file://)
 *   EAU_IMAGES.sprite(id, index)   → { id, sx, sy, sw, sh, nom }   (case d'une planche, en pixels de l'image)
 *   EAU_IMAGES.dessiner(ctx, img, sprite, x, y, hauteur, miroir?)  (pied du sprite posé en (x, y), hauteur en pixels)
 *   EAU_IMAGES.par(usage)          → ids ('ecume', 'sol', 'decor', 'planche', 'bassin', 'roche')
 *   EAU_IMAGES.decorDe(lieu)       → id du décor d'un lieu (lieu.decor)
 */
(function (root) {
  'use strict';
  const T = (id, usage, note) => ({ id, type: 'texture', taille: 1024, usage, note });
  const D = (id, note) => ({ id, type: 'decor', taille: [1536, 1024], usage: 'decor', note, horizon: 0.7 });
  const P = (id, cols, rows, noms, note) => ({ id, type: 'planche', taille: [1536, 1024], cols, rows, noms: noms || null, usage: 'planche', note });
  const LISTE = [
    T('eau-ecume-fine', 'ecume', 'dentelle fine, raccordable'), T('eau-ecume-epaisse', 'ecume', 'nappe épaisse'),
    T('eau-ecume-bulles', 'ecume', 'bulles sous l\'eau'), T('eau-ecume-trainees', 'ecume', 'traînées étirées par le courant'),
    T('eau-sable-mouille', 'sol', 'sable mouillé'), T('eau-sable-rides-sous-eau', 'sol', 'rides sous l\'eau'),
    T('eau-sable-coquillier', 'sol', 'sable coquillier'), T('eau-sable-dune-rides', 'sol', 'dune'),
    T('eau-galets-mouilles', 'sol', 'galets'), T('eau-laisse-de-mer', 'sol', 'laisse de mer'),
    T('eau-vase-estuaire', 'sol', 'vase'), T('eau-herbier-posidonie', 'sol', 'herbier'),
    T('eau-basalte-noir', 'roche', 'basalte'), T('eau-granite-lichens', 'roche', 'granite'),
    T('eau-recif-corail', 'roche', 'récif'), T('eau-dalle-corallienne', 'roche', 'platier'),
    T('eau-beton-bassin', 'bassin', 'béton du canal'), T('eau-metal-brosse', 'bassin', 'acier du cadre'), T('eau-bois-flotte', 'sol', 'bois flotté'),
    D('eau-decor-lagon-motu', 'lagon'), D('eau-decor-dunes-landes', 'Landes'), D('eau-decor-falaise-basque', 'Belharra'),
    D('eau-decor-montagne-tahiti', 'Teahupoʻo'), D('eau-decor-cote-maui', 'Jaws, Pipeline'), D('eau-decor-promontoire-nazare', 'Nazaré'),
    D('eau-decor-cote-californie', 'Mavericks, baie'), D('eau-decor-estuaire', 'Mundaka, mascaret'), D('eau-decor-hall-canal', 'le hall du bassin (non détouré)'),
    P('eau-planche-vie-lagon', 6, 4, ['noix de coco', 'noix germée', 'palme', 'bernard-l\'ermite', 'crabe fantôme', 'crabe violoniste', 'étoile bleue', 'concombre de mer', 'bénitier', 'porcelaine', 'cône', 'corail mort', 'branche de corail', 'éponge', 'pierre ponce', 'algue', 'tiaré', 'hibiscus', 'pirogue', 'pagaie', 'bois blanchi', 'racine de pandanus', 'petite tortue', 'sterne posée']),
    P('eau-planche-laisse-de-mer', 5, 5), P('eau-planche-rochers-recifs', 6, 4), P('eau-planche-plantes-dune', 6, 4),
    P('eau-planche-oiseaux-poses', 6, 4, ['goéland', 'goéland de dos', 'goéland criant', 'jeune goéland', 'bécasseau 1', 'bécasseau 2', 'bécasseau 3', 'bécasseau 4', 'bécasseau picore', 'bécasseau ailes', 'huîtrier', 'huîtrier fouille', 'gravelot', 'tournepierre', 'aigrette', 'aigrette marche', 'héron', 'cormoran', 'sterne', 'mouette', 'trois bécasseaux', 'trois goélands', 'bernache', 'pélican']),
    P('eau-planche-oiseaux-vol', 6, 4, ['goéland 1', 'goéland 2', 'goéland 3', 'goéland 4', 'goéland 5', 'goéland 6', 'goéland 7', 'goéland 8', 'goéland 9', 'goéland 10', 'goéland 11', 'goéland 12', 'sterne 1', 'sterne 2', 'sterne 3', 'sterne 4', 'sterne 5', 'sterne 6', 'goéland plané', 'goéland incliné g', 'goéland incliné d', 'fou en piqué', 'fou plané', 'cormoran bas'], 'cycle de battement du goéland : cases 0 à 11 ; sterne : 12 à 17'),
    P('eau-planche-poissons-recif', 6, 4), P('eau-planche-equipements-cote', 6, 4),
    P('eau-planche-instruments-canal', 6, 4, ['sonde à deux fils', 'sonde sur potence', 'capteur de pression', 'courantomètre', 'batteur à piston', 'batteur à volet', 'plage absorbante', 'échelle graduée', 'flotteur', 'caméra sur rail', 'chariot', 'pont roulant', 'panneau de verre', 'vanne', 'pompe', 'pupitre', 'tuyau', 'colorant', 'pipette', 'règle', 'plot', 'digue en blocs', 'maison', 'brise-lames']),
    P('eau-planche-silhouettes-surf', 6, 4, ['rame', 'assis', 'rame vite', 'se lève', 'descente', 'sous la lèvre', 'dans le tube', 'virage bas', 'virage haut', 'cutback', 'en vol', 'chute avant', 'chute arrière', 'planche seule', 'planche dressée', 'deux qui rament', 'remorqué', 'jet-ski', 'bodyboard', 'sauveteur', 'pagaie debout', 'kitesurf', 'plongeur', 'salut'], 'silhouettes d\'échelle seulement (choix du commanditaire) : jamais dans le tube de Teahupoʻo')
  ];
  const PAR_ID = {}; LISTE.forEach(e => { PAR_ID[e.id] = e; });

  function charger(ids, base) {
    base = base == null ? 'images/' : base;
    const out = {};
    return Promise.all(ids.map(id => new Promise(res => {
      const im = new Image(); im.onload = () => { out[id] = im; res(); }; im.onerror = () => res(); im.src = base + id + '.webp';
    }))).then(() => out);
  }
  function sprite(id, index) {
    const e = PAR_ID[id]; if (!e || e.type !== 'planche') return null;
    const cw = e.taille[0] / e.cols, ch = e.taille[1] / e.rows, c = index % e.cols, r = Math.floor(index / e.cols);
    return { id, sx: Math.round(c * cw), sy: Math.round(r * ch), sw: Math.round(cw), sh: Math.round(ch), nom: e.noms ? e.noms[index] : null };
  }
  // Boîte utile (alpha > 0) d'une case : évite les marges ; calculée une fois, mise en cache.
  const boites = {};
  function boite(img, sp) {
    const k = sp.id + ':' + sp.sx + ':' + sp.sy; if (boites[k]) return boites[k];
    const c = document.createElement('canvas'); c.width = sp.sw; c.height = sp.sh; const g = c.getContext('2d');
    g.drawImage(img, sp.sx, sp.sy, sp.sw, sp.sh, 0, 0, sp.sw, sp.sh);
    const d = g.getImageData(0, 0, sp.sw, sp.sh).data; let x0 = sp.sw, y0 = sp.sh, x1 = 0, y1 = 0;
    for (let y = 0; y < sp.sh; y++) for (let x = 0; x < sp.sw; x++) if (d[(y * sp.sw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return (boites[k] = x1 >= x0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w: sp.sw, h: sp.sh });
  }
  function dessiner(ctx, img, sp, x, y, hauteur, miroir) {
    const b = boite(img, sp), k = hauteur / b.h, w = b.w * k;
    ctx.save(); ctx.translate(x, y); if (miroir) ctx.scale(-1, 1);
    ctx.drawImage(img, sp.sx + b.x, sp.sy + b.y, b.w, b.h, -w / 2, -hauteur, w, hauteur); ctx.restore();
  }
  const API = { manifeste: LISTE, charger, sprite, dessiner, boite,
    par: u => LISTE.filter(e => e.usage === u).map(e => e.id), decorDe: l => (typeof l === 'string' ? (root.EAU_LIEUX && root.EAU_LIEUX.lieu(l)) : l).decor };
  root.EAU_IMAGES = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
