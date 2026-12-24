/* Voyages · boutique — les étapes d'entrée et de retour des modules, telles que la conception les décrit
   (entree.etapes / retour.etapes : zoom, dezoom, geste, etat, anim, son, teinte, voile, iris, masque, plongee, sortie, ouvrir).
   Un crochet sur mesure (entree.crochet) l'emporte s'il est enregistré dans BT.entrees ; sinon les étapes sont jouées dans l'ordre.
   La plongée peint → maquette : l'image de l'objet laisse la place à l'intérieur (ou à la maquette) du module, déformée selon la matière
   traversée (verre, eau, chaleur, tunnel, encre, goutte, mise au point, iris, cadre de scène), puis le module apparaît dessous. */
(function () {
  'use strict';
  const BT = window.BT, { $ } = BT;
  const sec = (x, d) => (x == null ? d : x) * 1000;
  let teinteEl, plongeeEl, irisEl, gesteEl;
  const tout = () => { teinteEl = teinteEl || $('#teinte'); plongeeEl = plongeeEl || $('#plongee'); irisEl = irisEl || $('#iris'); gesteEl = gesteEl || $('#geste'); };

  /* déformations : état « traversé » (début de plongée / fin de sortie) → état net */
  const DEFORM = {
    verre: { filter: 'blur(16px) saturate(1.5) brightness(1.15)', transform: 'scale(1.35)' },
    eau: { filter: 'blur(12px) hue-rotate(35deg) saturate(1.3)', transform: 'scale(1.2) skewX(2deg)' },
    chaleur: { filter: 'blur(9px) sepia(.7) brightness(1.5)', transform: 'scale(1.15)' },
    tunnel: { filter: 'blur(10px) brightness(.7)', transform: 'scale(2.2)' },
    encre: { filter: 'grayscale(1) blur(12px) contrast(1.4)', transform: 'scale(1.1)' },
    goutte: { filter: 'blur(4px)', transform: 'scale(.4)', clip: 'circle(14% at 50% 50%)' },
    'mise-au-point': { filter: 'blur(28px)', transform: 'scale(1.05)' },
    iris: { filter: 'none', transform: 'scale(1)', clip: 'circle(0% at 50% 50%)' },
    'cadre-scene': { filter: 'none', transform: 'scale(.82)', clip: 'inset(12% 12% 12% 12% round 18px)' },
  };
  const NET = { filter: 'none', transform: 'scale(1)', clip: 'circle(150% at 50% 50%)' };

  function fond(ctx, nom) {
    const img = ctx.pt.def.images && (ctx.pt.def.images[nom] || ctx.pt.def.images.interieur || ctx.pt.def.images.maquette);
    return img || null;
  }
  function preparer(ctx, nom, def, debutNet) {
    tout(); plongeeEl.textContent = ''; plongeeEl.className = 'actif' + (def.passage === 'peint-maquette' ? ' maquette' : '');
    const src = fond(ctx, nom);
    plongeeEl.style.backgroundImage = src ? `url("${src}")` : '';
    // image absente (pas encore générée) : un fond sourd teinté par le module, pour que la séquence reste lisible
    if (src) { const t = new Image(); t.onerror = () => { plongeeEl.style.backgroundImage = ''; }; t.src = src; }
    const d = DEFORM[def.deformation] || DEFORM.verre, e = debutNet ? NET : d;
    plongeeEl.style.transition = 'none'; plongeeEl.style.opacity = debutNet ? 1 : 0; plongeeEl.style.filter = e.filter; plongeeEl.style.transform = e.transform; plongeeEl.style.clipPath = e.clip || NET.clip;
    void plongeeEl.offsetWidth; return d;
  }
  function vers(e, op, ms, fac) {
    plongeeEl.style.transition = `opacity ${ms}ms ${fac || 'ease-in-out'}, filter ${ms}ms ease-in-out, transform ${ms}ms cubic-bezier(.4,0,.2,1), clip-path ${ms}ms ease-in-out`;
    plongeeEl.style.opacity = op; plongeeEl.style.filter = e.filter; plongeeEl.style.transform = e.transform; plongeeEl.style.clipPath = e.clip || NET.clip;
    return BT.attendre(ms + 30);
  }

  async function etape(ctx, st) {
    const V = BT.vue, k = Object.keys(st).find((c) => c !== 'duree');
    const v = st[k], duree = sec(typeof v === 'object' && v && v.duree != null ? v.duree : st.duree, 0.6);
    switch (k) {
      case 'zoom': { let r = ctx.pt.rect; /* v.cible [x, y] dans la boîte de l'objet : on plonge vers ce point (la locomotive) */
        if (v.cible) r = [r[0] + r[2] * (v.cible[0] - 0.17), r[1] + r[3] * (v.cible[1] - 0.3), r[2] * 0.34, r[3] * 0.6];
        const f = V.cadreSur([r[0] - r[2] * 0.5, r[1] - r[3] * 0.4, r[2] * 2, r[3] * 1.8], 1); const base = ctx.camZoom || ctx.camAvant, s = Math.max(base.s, Math.min(base.s * (v.echelle || 1.8), f.s * 1.2)); return V.camVers({ x: f.x, y: f.y, s }, duree, 'douce'); }
      case 'dezoom': return V.camVers(ctx.camAvant, duree, 'sortie');
      case 'son': { const n = typeof v === 'string' ? v : v && v.id; BT.son.jouer(BT.nomSon(n) || 'pop', { niveau: 0.45, hauteur: BT.hauteurSon(n || '') }); return BT.attendre(120); }
      case 'etat': { const nom = typeof v === 'string' ? v : 'eveille'; const id = 'obj-' + ctx.pt.id; V.etat(id, nom, duree); if (nom === 'eveille') { V.eveilles.add(ctx.pt.id); BT.stock.ecrire('eveilles', Array.from(V.eveilles)); const ch = V.calques.find((q) => q.id === 'chiffon-' + ctx.pt.id); if (ch) { ch.el.style.transition = 'opacity .8s'; ch.el.style.opacity = 0; } } return BT.attendre(duree); }
      case 'teinte': teinte(v.couleur, v.force, duree); return BT.attendre(duree);
      case 'anim': return animer(ctx, v, duree);
      case 'voile': { const col = v.couleur || '#fff7e6'; await V.voile(1, duree * 0.35, col); await V.voile(0, duree * 0.65); return; }
      case 'geste': return geste(ctx, v);
      case 'iris': return iris(ctx, v, duree, false);
      case 'masque': return iris(ctx, v, duree, true);
      case 'plongee': { const d = preparer(ctx, v.image, v, false); await BT.attendre(20); await vers(NET, 1, duree); ctx.charger(); return; }
      case 'sortie': return null; // joué par le retour (la plongée à l'envers)
      case 'ouvrir': { ctx.charger(); await ctx.pret; ctx.montrer(); ctx.cacherBoutique && 0; tout(); plongeeEl.style.transition = 'opacity .5s'; plongeeEl.style.opacity = 0; irisEl.style.transition = 'opacity .5s'; irisEl.style.opacity = 0; await BT.attendre(520); plongeeEl.className = ''; irisEl.className = ''; return; }
      default: console.warn('étape inconnue', k);
    }
  }

  function teinte(couleur, force, ms) { tout(); teinteEl.style.background = couleur || '#ff8a30'; teinteEl.style.transition = `opacity ${ms}ms ease-in-out`; teinteEl.style.opacity = Math.min(0.7, (force == null ? 0.3 : force) * 1.4); }
  BT.teinteFin = (garder) => { tout(); teinteEl.style.transition = 'opacity 1.4s'; teinteEl.style.opacity = garder ? 0.14 : 0; };
  BT.ecouteursLieu.push(() => BT.surLieuEtapes());
  BT.surLieuEtapes = () => { tout(); teinteEl.style.transition = 'opacity .6s'; teinteEl.style.opacity = 0; };

  async function animer(ctx, a, ms) {
    const r = ctx.rect, V = BT.vue, [wx, wy] = V.versMonde(r.cx, r.cy), pt = ctx.pt, A = BT.ambiance, t = a.type;
    const f = { bulles: 'bulle', etincelles: 'etincelles', trace: 'etincelles', ondes: 'onde', flocons: 'poussiere', poussiere: 'poussiere', notes: 'notes' }[t] || 'onde';
    const calque = 'obj-' + pt.id;
    if (t === 'rotation' || t === 'respiration' || t === 'sprite' || t === 'trajet') V.joue(calque, t === 'rotation' ? 'bascule' : t === 'respiration' ? 'gonfle' : 'saut');
    const fin = performance.now() + ms; let n = 0;
    while (performance.now() < fin) { A.jaillir(f, wx + (Math.random() - 0.5) * pt.rect[2] * 0.6, wy + (Math.random() - 0.5) * pt.rect[3] * 0.4, { couleur: a.couleur, rayon: pt.rect[2] }); if (++n % 6 === 0) BT.son.jouer(t === 'bulles' ? 'glou' : 'tintement', { niveau: 0.15 }); await BT.attendre(130); }
  }

  function geste(ctx, g) {
    tout(); const max = sec(g.attenteMax, 2.5);
    return new Promise((fini) => {
      gesteEl.className = 'actif g-' + g.type; const r = ctx.rect; gesteEl.style.setProperty('--x', r.cx + 'px'); gesteEl.style.setProperty('--y', r.cy + 'px');
      let x0 = null, fait = false;
      const sortie = () => { if (fait) return; fait = true; window.removeEventListener('pointerdown', dn, true); window.removeEventListener('pointermove', mv, true); window.removeEventListener('devicemotion', mo); gesteEl.className = ''; fini(); };
      const dn = (e) => { x0 = [e.clientX, e.clientY]; if (g.type === 'secouer' || g.type === 'tourner') sortie(); };
      const mv = (e) => { if (x0 && Math.hypot(e.clientX - x0[0], e.clientY - x0[1]) > 50) sortie(); };
      const mo = (e) => { const a = e.accelerationIncludingGravity; if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 20) sortie(); };
      window.addEventListener('pointerdown', dn, true); window.addEventListener('pointermove', mv, true); window.addEventListener('devicemotion', mo);
      setTimeout(sortie, max);
    });
  }

  // iris / masque : un disque de lumière se referme (ou s'ouvre) sur l'objet ; « casque » : le disque a un liseré de métal
  function iris(ctx, o, ms, casque) {
    tout(); const r = ctx.rect, ouvre = o.sens === 'ouvre', max = Math.hypot(innerWidth, innerHeight);
    irisEl.className = 'actif' + (casque ? ' casque' : ''); irisEl.style.opacity = 1; irisEl.style.transition = 'none'; irisEl.style.setProperty('--x', r.cx + 'px'); irisEl.style.setProperty('--y', r.cy + 'px');
    const de = ouvre ? 0 : max, a = ouvre ? max : Math.max(0, Math.min(innerWidth, innerHeight) * 0.18 * (casque ? 1 : 0));
    return BT.tween({ duree: ms, facilite: 'douce', pas: (e) => irisEl.style.setProperty('--r', (de + (a - de) * e).toFixed(1) + 'px'), fin: () => { if (ouvre) { irisEl.className = ''; } } });
  }

  async function jouer(ctx, liste) { for (const st of liste || []) { await etape(ctx, st); if (st.iris || st.masque || st.voile) ctx.charger && ctx.charger(); } }

  BT.entrees.etapes = {
    async entrer(ctx) { await jouer(ctx, ctx.pt.def.entree && ctx.pt.def.entree.etapes); if (!ctx.conteneur.classList.contains('ouvert')) await etape(ctx, { ouvrir: true }); },
    async sortir(ctx) {
      tout(); const def = ctx.pt.def, retour = (def.retourDef && def.retourDef.etapes) || [], sortie = retour.find((s) => s.sortie);
      if (sortie) { // l'intérieur du module couvre l'écran, le module disparaît dessous, puis la plongée se défait
        const v = sortie.sortie; preparer(ctx, v.image, v, true); ctx.conteneur.classList.remove('ouvert'); await BT.attendre(30);
        const d = DEFORM[v.deformation] || DEFORM.verre; await vers(d, 0, sec(v.duree, 1), 'ease-in'); plongeeEl.className = '';
      } else ctx.conteneur.classList.remove('ouvert');
      await jouer(ctx, retour.filter((s) => !s.sortie));
      if (!retour.some((s) => s.dezoom)) await BT.vue.camVers(ctx.camAvant, 800, 'sortie');
      if (def.resteEveille) { BT.vue.eveilles.add(ctx.pt.id); BT.stock.ecrire('eveilles', Array.from(BT.vue.eveilles)); }
      BT.teinteFin(def.resteEveille);
      tout(); irisEl.className = ''; plongeeEl.className = '';
    },
  };
})();
