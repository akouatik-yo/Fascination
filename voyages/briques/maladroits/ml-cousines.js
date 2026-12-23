/* Les maladroits — ml-cousines.js : « Les cousines impossibles ».
 *  Deux jumelles (même corps, même commande, même départ), puis deux familles à tirages indépendants. « Laissons faire » ou « Je choisis ».
 *  L'arbre (ml-arbre.js), le moment où tout bascule (mère et fille rejouées, ralenti, image par image, le genou rendu), le cabinet des démarches, le tapis.
 *  Tout ce qu'on voit est recalculé par la même physique, au même pas, que l'entraînement. ML.vues.cousines */
(function (g) {
  'use strict';
  const ML = g.ML, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };
  const bouton = (texte, faire, classe) => { const b = el('button', classe || '', texte); b.type = 'button'; b.onclick = faire; return b; };
  const cm = (v) => Math.round(v) + ' cm';
  const DUREE = 16, ECART = 11.5, TEINTES = ['brique', 'canard'], NOMS = [['Les Rouille', 'Les Lagune'], ['Les Coquelicot', 'Les Canard'], ['La maison du haut', 'La maison du bas']];
  const TAPIS = { id: 'tapis', sol: [{ x0: -90, x1: 9, y0: 0, y1: 0, matiere: 'bois' }, { x0: 9, x1: 10, y0: 0, y1: 0.75, matiere: 'tapis' }, { x0: 10, x1: 30, y0: 0.75, y1: 0.75, matiere: 'tapis' }, { x0: 30, x1: 31, y0: 0.75, y1: 0, matiere: 'tapis' }, { x0: 31, x1: 320, y0: 0, y1: 0, matiere: 'bois' }], objets: [] };

  const CSS = `
  .mc-noms{position:absolute;left:10px;top:10px;display:flex;flex-direction:column;gap:6px;transition:opacity .7s;max-width:calc(100% - 140px)}
  .mc-nom{display:flex;align-items:center;gap:9px;min-height:44px;padding:4px 14px 4px 10px;border-radius:22px;border:1px solid #d9b98a44;background:#1d0f07b8;text-align:left;white-space:nowrap}
  .mc-nom i{width:14px;height:14px;border-radius:7px;background:var(--c);flex:none}
  .mc-nom b{font-weight:normal;font-style:italic;overflow:hidden;text-overflow:ellipsis}
  .mc-nom span{color:#cfb48c;font-size:13px}
  .mc-nom.vue{border-color:var(--c);box-shadow:0 0 0 1px var(--c)}
  body[data-ml-vue=cousines] .ml-titre{display:none}
  .mc-nom.seule{border-color:var(--c);background:#3a1e0ee0}
  .mc-gen{font-size:13px;color:#d9c3a0;padding-left:12px;text-shadow:0 1px 4px #000}
  .mc-mot{position:absolute;left:50%;transform:translateX(-50%);bottom:132px;width:max-content;max-width:calc(100% - 24px);text-align:center;font-style:italic;padding:6px 14px;border-radius:14px;background:#1d0f07c4;pointer-events:none!important}
  @media (max-width:600px){.mc-mot{bottom:176px}}
  .mc-mot:empty{display:none}
  .mc-dessus{position:absolute;inset:0;width:100%;height:100%;pointer-events:none!important}
  .mc-feuille{position:absolute;left:8px;right:8px;top:64px;max-height:calc(100% - 200px);overflow:auto;border-radius:18px;background:#1c0f08ee;border:1px solid #d9b98a55;box-shadow:0 14px 40px #000b;padding:10px 12px;z-index:4;overscroll-behavior:contain;touch-action:pan-y}
  .mc-feuille.bas{top:auto;bottom:128px;max-height:52%}
  .mc-feuille.haut{max-height:47%}
  .mc-feuille h2{margin:2px 0 8px;font-size:18px;font-weight:normal;font-style:italic;text-align:center}
  .mc-feuille .mc-ligne{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:stretch}
  .mc-feuille button{min-height:44px;border-radius:14px;border:1px solid #d9b98a55;background:#2c180c;padding:6px 14px}
  .mc-carte{display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px!important;min-width:100px}
  .mc-carte.oui{border-color:var(--c)!important;background:#5a2f17!important;box-shadow:0 0 0 2px var(--c) inset}
  .mc-carte b{font-weight:normal;font-style:italic;font-size:13px;line-height:1.15;max-width:130px}
  .mc-carte span{font-size:12px;color:#cfb48c}
  .mc-carte canvas{display:block}
  .mc-doux{color:#cfb48c;text-align:center;font-size:13px;margin:4px 0}
  .mc-trouvaille{margin:4px auto 10px;max-width:520px;text-align:center;border:1px dashed #e0b35c;border-radius:14px;padding:8px 12px}
  .mc-fermer{position:sticky;top:0;float:right;min-width:44px;padding:0!important;border-radius:22px!important;font-size:20px;z-index:2}
  .mc-rejeu{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 20px);display:flex;flex-direction:column;align-items:center;gap:6px;transition:opacity .7s}
  .mc-rejeu .mc-titre{font-style:italic;text-align:center;text-shadow:0 1px 6px #000}
  .mc-rejeu .mc-ligne{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
  .mc-rejeu button{min-height:44px;border-radius:22px;border:1px solid #d9b98a55;background:#1d0f07c8;padding:4px 13px}
  .mc-rejeu button.oui{background:#8a4a22e0;border-color:#ffdcaa}
  @media(max-width:700px){.mc-rejeu{top:64px}.mc-rejeu button{padding:4px 9px;font-size:13px}.mc-noms{max-width:calc(100% - 120px)}.mc-nom{font-size:13px;min-height:40px;gap:7px}.mc-nom span em{display:none}.mc-feuille.haut{max-height:64%}.mc-feuille .mc-carte{min-width:0;width:calc(25% - 7px);padding:2px!important}.mc-feuille .mc-carte b{font-size:11.5px}.mc-feuille h2{font-size:16px;padding:0 40px}}
  .ml-hote .ml-branche{display:flex;gap:4px;justify-content:center;align-items:flex-end;flex-wrap:nowrap;position:relative}
  .ml-hote .ml-branche::before{content:"";position:absolute;left:5%;right:5%;top:50%;height:3px;background:var(--c);opacity:.75;border-radius:2px}
  .ml-hote .ml-noeud{position:relative;display:flex;flex-direction:column;align-items:center;padding:3px 3px 17px!important;min-width:0;background:#2c180cf0!important}
  .ml-hote .ml-noeud.fort{border-color:var(--c)!important}
  .ml-hote .ml-noeud.bascule{border:2px solid #f2c46a!important;background:#4a2a12!important}
  .ml-hote .ml-gen{font-size:12px;font-style:italic}.ml-hote .ml-cm{font-size:12px;color:#cfb48c}
  .ml-hote .ml-etoile{font-size:11px;color:#f2c46a;line-height:1.1;max-width:110px}
  .ml-hote .ml-points{position:absolute;left:8px;right:8px;bottom:1px;height:16px;display:flex;justify-content:space-between}
  .ml-hote .ml-points i{position:relative;width:5px;height:5px;border-radius:3px;background:#8a7458;align-self:flex-end}
  .ml-hote .ml-points i.vif{width:7px;height:7px;background:var(--c)}
  .ml-hote .ml-rang{margin:2px 0 10px}.ml-hote .ml-rang h3{margin:0 0 4px;font-size:15px;font-weight:normal;font-style:italic;text-align:center}
  .ml-hote .ml-doux{color:#cfb48c;text-align:center;font-size:13px}
  .ml-efface .mc-noms,.ml-efface .mc-rejeu{opacity:.55}
  `;

  function creer(ctx) {
    const S = ctx.scene;
    if (!document.getElementById('mc-style')) { const s = el('style'); s.id = 'mc-style'; s.textContent = CSS; document.head.append(s); }
    const noms = el('div', 'mc-noms'), mot = el('div', 'mc-mot'), dessus = el('canvas', 'mc-dessus'), haut = el('div', 'mc-rejeu'), feuille = el('div', 'mc-feuille');
    feuille.hidden = true; haut.hidden = true; ctx.hote.append(dessus, noms, haut, mot, feuille);

    let E = null, phase = 'jumeaux', coureurs = [], T = 0, vitesse = 1, pause = false, fini = 0, calcul = null, actif = false, animation = null, rejeu = null, seule = -1, tapisMaillage = null, finMot = 0, W = 1, H = 1, choixEnCours = null;
    const dire = (t, s) => { mot.textContent = t || ''; clearTimeout(finMot); if (t) finMot = setTimeout(() => { mot.textContent = ''; }, (s || 6) * 1000); };

    // ——————————————————————————————— les coureurs : la vraie physique, un monde par créature
    function poser(liste) {
      retirer();
      coureurs = liste.map((q, k) => {
        const M = ML.monde(q.terrain || null, 1), A = M.poser(q.plan, q.commande);
        const f = S.ajouter(q.plan, { teinte: q.teinte, index: q.index == null ? k * 5 : q.index, graine: 3 + (q.index == null ? k * 5 : q.index) * 97 });
        f.xLibre = 0; f.zLibre = q.z; f.poses(A.precedentes, A.poses, 1);
        return Object.assign({ M, A, f, tombe: false, moment: '' }, q);
      });
      T = 0; fini = 0; alterne = -1; signature = '';
    }
    function retirer() { for (const c of coureurs) S.retirer(c.f); coureurs = []; }
    const rejouer = () => { poser(coureurs.map((c) => ({ plan: c.plan, commande: c.commande, z: c.z, teinte: c.teinte, index: c.index, terrain: c.terrain, cle: c.cle }))); };
    const pan = (c, x) => borne((x - S.vue.x) / (S.vue.large * 0.5 || 20), -1, 1);
    function avancer(jusqua, bruit) {
      const n = Math.floor(jusqua / ML.pasFixe + 1e-6);
      coureurs.forEach((c, k) => {
        while (c.M.n < n) {
          c.M.pas();
          if (!bruit) continue;
          for (const q of c.M.contacts) if (q.neuf && q.sol && q.acteur && q.impulsion > 0.05) c.f.choc(q.piece, q.impulsion, q.x, q.y, q.glisse);
          if (ctx.son.actif() && (seule < 0 || seule === k)) ctx.son.contacts(c.M.contacts, (q) => pan(c, q.x));
        }
      });
    }
    function dessinerCoureurs(al) {
      coureurs.forEach((c, k) => {
        c.f.poses(c.A.precedentes, c.A.poses, al); c.f.humeur(c.A.humeur());
        const e = c.A.etat;
        if (!pause && ctx.son.actif() && (seule < 0 || seule === k)) { if (e.tombe && !c.tombe) ctx.son.souffle('depit', pan(c, e.centre[0]), 1); else if (e.moment === 'pousse' && c.moment === 'ramasse') ctx.son.souffle('effort', pan(c, e.centre[0]), 1); }
        c.tombe = e.tombe; c.moment = e.moment;
      });
    }
    const port = () => W / H < 0.9;
    // ce qu'on montre reste entier : les deux si l'écart tient dans le cadre, sinon un plan franc sur chacune, à tour de rôle
    let cadreur = null, vedettes = [], alterne = -1, depuisPlan = 0, signature = '';
    function zoneLibre(p) {
      let h = 0; const haute = phase === 'rejeu' ? haut : noms; if (haute.offsetHeight) h = haute.offsetTop + haute.offsetHeight;
      const barre = document.querySelector('.ml-actions'); let y = barre && barre.offsetHeight ? barre.getBoundingClientRect().top : H - 120; if (mot.textContent) y = Math.min(y, mot.offsetTop);
      return { g: 0.045, d: 0.045, h: borne(h / H + 0.02, 0.05, 0.55), b: borne(1 - Math.min(y, H - 60) / H + 0.015, 0.05, p ? 0.3 : 0.28) };
    }
    function cadrer(vif, dt) {
      if (!coureurs.length) return;
      cadreur = cadreur || ML.cadreur(S); dt = dt || 0; depuisPlan += dt;
      const p = port(), asp = W / Math.max(1, H), sup = phase === 'rejeu' && rejeu && rejeu.superposer, zone = zoneLibre(p);
      for (const c of coureurs) { const v = c.A.etat.vitesse || 0; c.vx = vif ? 0 : (c.vx || 0) + (v - (c.vx || 0)) * Math.min(1, dt * 1.4); }
      const base = { y: p ? 2.2 : phase === 'rejeu' ? 4.4 : 3.4, haut: p ? 30 : H < 560 ? 17 : 23, cote: p ? -4 : -8 };
      const plan = (liste, z, large) => { const xs = liste.map((c) => c.A.etat.centre[0]), v = liste.reduce((t, c) => t + c.vx, 0) / liste.length; return Object.assign({ x: (Math.min(...xs) + Math.max(...xs)) / 2 + borne(v * 0.8, -0.14 * large, 0.18 * large), z, large }, base); };
      const points = (c) => cadreur.points(c.f, false, sup ? 0 : null);
      const tous = []; for (const c of coureurs) tous.push(...points(c));
      const ensemble = plan(coureurs, sup ? 0 : -ECART / 2, sup ? (p ? 20 : 30) : p ? 22 : 36), max = sup ? 70 : p ? 36 : 56, faut = cadreur.besoin(ensemble, tous, asp, zone);
      if (coureurs.length < 2 || sup) alterne = -1;
      else if (alterne < 0 && faut > max) { alterne = coureurs[0].A.etat.centre[0] >= coureurs[1].A.etat.centre[0] ? 0 : 1; depuisPlan = 0; }
      else if (alterne >= 0 && faut < max * 0.82 && depuisPlan > 3) alterne = -1;
      else if (alterne >= 0 && depuisPlan > 4) { alterne = 1 - alterne; depuisPlan = 0; }
      let but = ensemble, pts = tous; vedettes = coureurs.map((c, i) => i);
      if (alterne >= 0) { const c = coureurs[alterne]; vedettes = [alterne]; but = plan([c], c.z, p ? 17 : 29); pts = points(c); }
      coureurs.forEach((c, i) => { c.f.visible = vedettes.includes(i) && !(sup && i === 0); });
      noms.querySelectorAll('.mc-nom').forEach((b, i) => b.classList.toggle('vue', alterne === i));
      const s = vedettes.join() + phase + (sup ? 's' : ''), franc = vif || s !== signature; signature = s;
      cadreur.viser(but, pts, { asp, dt, vite: 2.6, coupe: franc, zone });
    }

    // ——————————————————————————————— les familles
    const origineDefaut = () => { const p = ML.pensionnaire('galet'); return { nom: 'Le galet', plan: p.plan, commande: (p.etapes && (p.etapes.ouverture || p.etapes.premiere[0])) || ML.commande.neuve(p.plan, 5) }; };
    const champion = (k) => (E.L[k] && E.L[k].record) || null;
    const commandeDe = (k) => { const c = champion(k); return c ? c.commande : E.origine.commande; };
    const nouveau = (origine) => ({ paire: Date.now().toString(36), origine: origine || origineDefaut(), noms: NOMS[0].slice(), mode: 'libre', seules: [false, false], L: [null, null], Lt: null, avant: [] });
    function separerFamilles() {
      const graine = (Math.random() * 1e9) >>> 0;
      E.L = [0, 1].map((k) => ML.lignee(E.origine.plan, { graine: (graine + k * 7919 + 1) >>> 0, base: E.origine.commande, nom: E.noms[k], varier: false }));
    }
    function garder() {
      if (!E || !E.L[0] || !ctx.memoire.garder) return;
      // une seule paire de cousines en mémoire (l'ancienne laisse la place)
      const l = ctx.memoire.familles; for (let i = l.length - 1; i >= 0; i--) if (l[i].cousines && l[i].cousines.paire !== E.paire) l.splice(i, 1);
      E.L.forEach((L, k) => { if (!L) return; ctx.memoire.garder(Object.assign(L.exporter(), { nom: E.noms[k], type: 'lignee', cousines: { paire: E.paire, cote: k, mode: E.mode, seules: E.seules, origine: { nom: E.origine.nom, commande: E.origine.commande } } })); });
    }
    function reprendre() {
      const l = (ctx.memoire.familles || []).filter((f) => f.cousines && f.plan);
      if (l.length < 2) return null;
      const a = l.filter((f) => f.cousines.paire === l[l.length - 1].cousines.paire).sort((p, q) => p.cousines.cote - q.cousines.cote); if (a.length < 2) return null;
      try {
        const c = a[0].cousines, e = nouveau({ nom: c.origine.nom, plan: a[0].plan, commande: c.origine.commande });
        e.paire = c.paire; e.mode = c.mode || 'libre'; e.seules = c.seules || [false, false]; e.noms = a.map((f) => f.nom);
        e.L = a.map((f) => (f.gen ? ML.lignee.depuis(f) : ML.lignee(f.plan, { graine: f.graine, base: c.origine.commande, nom: f.nom })));
        return e;
      } catch (x) { console.error(x); return null; }
    }
    function demo() {
      const d = ML.acquis && ML.acquis.cousines; if (!d) return false;
      arreter(); const p = ML.pensionnaire(d.id || 'galet');
      E = nouveau({ nom: p.nom, plan: p.plan, commande: d.origine }); E.paire = 'celebres'; E.noms = d.familles.map((f) => f.nom); E.demo = d;
      E.L = d.familles.map((f) => ML.lignee.depuis(JSON.parse(JSON.stringify(f.lignee))));
      garder(); aller('familles'); dire(d.phrase, 9);
      return true;
    }

    // ——————————————————————————————— les phases
    function aller(p, q) {
      phase = p; pause = false; vitesse = 1; rejeu = null; fermer(); haut.hidden = true; haut.replaceChildren(); seule = -1;
      tapis(p === 'tapis');
      if (p === 'jumeaux') {
        const o = E.origine; poser([0, 1].map((k) => ({ plan: o.plan, commande: o.commande, z: k ? -ECART : 0, teinte: TEINTES[0], index: 0 })));
      } else if (p === 'familles') {
        poser([0, 1].map((k) => ({ plan: E.L[k].plan, commande: commandeDe(k), z: k ? -ECART : 0, teinte: TEINTES[k], cle: champion(k) && champion(k).id })));
      } else if (p === 'tapis') {
        poser([0, 1].map((k) => ({ plan: E.L[k].plan, commande: E.Lt && E.Lt[k].record ? E.Lt[k].record.commande : commandeDe(k), z: k ? -ECART : 0, teinte: TEINTES[k], terrain: TAPIS })));
      }
      S.ruban(true, 4.4); cadrer(true); chips(); ctx.actualiser();
    }

    // ——————————————————————————————— le tapis : un relief, une matière, des fibres
    function tapis(v) {
      const T3 = S.THREE;
      if (!v) { if (tapisMaillage) { tapisMaillage.visible = false; } return; }
      if (!tapisMaillage) {
        const gr = new T3.Group(), forme = new T3.Shape(); forme.moveTo(9, 0); forme.quadraticCurveTo(9.3, 0.75, 10.2, 0.75); forme.lineTo(29.8, 0.75); forme.quadraticCurveTo(30.7, 0.75, 31, 0); forme.lineTo(9, 0);
        const geo = new T3.ExtrudeGeometry(forme, { depth: 24, bevelEnabled: false, curveSegments: 8 }); geo.translate(0, 0.01, -16.5);
        const mat = new T3.MeshStandardMaterial({ color: 0x5a2a1e, roughness: 1, envMapIntensity: 0.1 }), m = new T3.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = true; gr.add(m);
        const n = 9000, brin = new T3.ConeGeometry(0.1, 0.55, 4); brin.translate(0, 0.25, 0);
        const poils = new T3.InstancedMesh(brin, new T3.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), n), o = new T3.Object3D(), c = new T3.Color(), h = ML.hasard(11);
        for (let i = 0; i < n; i++) { const x = 10 + h() * 20, z = -16.4 + h() * 23.8; o.position.set(x, 0.6, z); o.rotation.set(h.n() * 0.5, h() * 6.28, h.n() * 0.5); o.scale.set(1, 0.4 + h() * 0.6, 1); o.updateMatrix(); poils.setMatrixAt(i, o.matrix); const bord = x < 12 || x > 28; c.setHSL(bord ? 0.085 : 0.02 + 0.02 * h(), bord ? 0.5 : 0.55, (bord ? 0.3 : 0.07) + h() * 0.12 + (Math.abs(((x + z * 0.5) % 5) - 2.5) < 0.45 && !bord ? 0.12 : 0)); poils.setColorAt(i, c); }
        poils.receiveShadow = true; gr.add(poils);
        ML.image && ML.image('mat-tapis').then((im) => { const t = new T3.Texture(im); t.colorSpace = T3.SRGBColorSpace; t.wrapS = t.wrapT = T3.MirroredRepeatWrapping; t.repeat.set(0.09, 0.09); t.needsUpdate = true; mat.map = t; mat.color.set(0x9a7a6c); mat.needsUpdate = true; }, () => {});
        tapisMaillage = gr;
      }
      if (!tapisMaillage.parent) S.monde.add(tapisMaillage);
      tapisMaillage.visible = true;
    }

    // ——————————————————————————————— les générations
    function arreter() { if (calcul) { calcul.stop = true; for (const L of calcul.lignees) L.annuler(); calcul = null; } choixEnCours = null; }
    async function evoluer(n) {
      if (calcul) return;
      const surTapis = phase === 'tapis';
      if (surTapis && !E.Lt) E.Lt = [0, 1].map((k) => ML.lignee(E.L[k].plan, { graine: (E.L[k].graine ^ 0x5bd1e995) >>> 0, base: commandeDe(k), terrain: TAPIS, nom: E.noms[k] }));
      const lignees = surTapis ? E.Lt : E.L, q = (calcul = { stop: false, lignees, n, fait: 0 }), e = E;
      if (!surTapis) instantane();
      const avant = lignees.map((L) => L.record && L.record.id);
      ctx.actualiser();
      try {
        for (let g = 0; g < n && !q.stop; g++) {
          for (let k = 0; k < 2 && !q.stop; k++) { dire('Les petits ' + e.noms[k].replace(/^Les /, '') + ' essaient… génération ' + (lignees[k].gen + 1), 4); await lignees[k].generation(); }
          q.fait = g + 1; chips();
          await new Promise((r) => setTimeout(r, 0));
        }
      } catch (x) { if (x.message !== 'annule') { console.error(x); dire('Le calcul s’est arrêté.'); } }
      if (calcul !== q || E !== e || !actif) return;
      calcul = null; if (!surTapis) garder(); ctx.actualiser();
      if (E.mode === 'choisir' && !surTapis) { choisir(0); return; }
      const nouveaux = lignees.map((L, k) => (L.record && L.record.id !== avant[k] ? k : -1)).filter((k) => k >= 0);
      if (surTapis) { aller('tapis'); dire('Elles se sont faites au tapis. Retourne au parquet pour voir ce qu’elles ont gardé.', 7); } else {
        aller('familles');
        const d = [0, 1].map((k) => (champion(k) && champion(k).mesures ? champion(k).allure : null));
        dire(!nouveaux.length || !d[0] || !d[1] ? 'Rien de neuf cette fois. L’obstination continue.' : d[0].genre === d[1].genre ? 'Pour l’instant les deux familles ont eu une idée voisine : « ' + d[0].nom + ' » et « ' + d[1].nom + ' ». Elles en avaient le droit.' : 'Même corps, mêmes pièces : « ' + d[0].nom + ' » d’un côté, « ' + d[1].nom + ' » de l’autre.', 8);
      }
    }
    function instantane() { E.avant.push(E.L.map((L) => JSON.stringify(L.exporter()))); if (E.avant.length > 6) E.avant.shift(); }
    function revenir() {
      const s = E.avant.pop(); if (!s) return dire('Rien à défaire pour l’instant.');
      arreter(); E.L = s.map((t) => { const j = JSON.parse(t); return j.gen ? ML.lignee.depuis(j) : ML.lignee(j.plan, { graine: j.graine, base: E.origine.commande, nom: j.nom }); });
      garder(); aller('familles'); dire('Revenues à la génération ' + E.L[0].gen + '.');
    }

    // ——————————————————————————————— « je choisis » : les huit, en miniature vivante
    function choisir(k) {
      if (k > 1) { aller('familles'); dire('C’est noté. « Une génération » : leurs petits naîtront.'); return; }
      if (E.seules[k] || !E.L[k].individus.length) return choisir(k + 1);
      const L = E.L[k], elus = new Set(); choixEnCours = k;
      if (phase !== 'familles') aller('familles');
      const f = ouvrir('haut'); f.style.setProperty('--c', ML.arbre.couleurs[TEINTES[k]]);
      f.append(el('h2', '', E.noms[k] + ' : lesquels auront des petits ?'));
      const ligne = el('div', 'mc-ligne'), minis = [], p = W < 700;
      for (const i of L.individus) {
        const b = bouton('', () => { if (elus.has(i.id)) elus.delete(i.id); else if (elus.size < 3) elus.add(i.id); b.classList.toggle('oui', elus.has(i.id)); ok.textContent = elus.size ? 'C’est choisi (' + elus.size + ')' : 'Au mérite'; }, 'mc-carte'); b.dataset.ind = i.id;
        const c = ML.mini.toile(L.plan, p ? 72 : 128, p ? 58 : 92, { teinte: TEINTES[k], film: ML.mini.enregistrer(L.plan, i.commande, { duree: 8, parTranches: true }) }); minis.push(c);
        b.append(c, el('b', '', i.allure.nom), el('span', '', cm(i.mesures.distance)));
        ligne.append(b);
      }
      const ok = bouton('Au mérite', () => { L.choisir(elus.size ? [...elus] : null); garder(); fermer(); choisir(k + 1); });
      const bas = el('div', 'mc-ligne'); bas.style.marginTop = '8px';
      bas.append(ok, bouton('Cette famille se débrouille seule', () => { E.seules[k] = true; L.choisir(null); garder(); fermer(); choisir(k + 1); }));
      f.append(ligne, bas); animation = ML.mini.animer(minis);
    }

    // ——————————————————————————————— les feuilles (arbre, cabinet, départ)
    function fermer() { if (animation) { animation.arreter(); animation = null; } feuille.hidden = true; feuille.replaceChildren(); noms.style.visibility = ''; choixEnCours = null; }
    function ouvrir(classe) { fermer(); if (!classe) noms.style.visibility = 'hidden'; feuille.className = 'mc-feuille' + (classe ? ' ' + classe : ''); feuille.hidden = false; feuille.scrollTop = 0; const x = bouton('×', () => { fermer(); ctx.actualiser(); }, 'mc-fermer'); x.setAttribute('aria-label', 'Fermer'); feuille.append(x); return feuille; }
    function arbre() {
      const f = ouvrir(); f.append(el('h2', '', 'L’arbre des deux familles'), el('p', 'mc-doux', 'Touche une créature : elle repart à côté de sa mère, au même instant.'));
      const hote = el('div'); f.append(hote);
      const bas = el('div', 'mc-ligne'); bas.append(bouton('Séparer d’autres jumelles', () => depart()), bouton('Les cousines célèbres', () => demo())); f.append(bas);
      animation = ML.arbre.dessiner(hote, [0, 1].map((k) => ({ L: E.L[k], nom: E.noms[k] + ' · génération ' + E.L[k].gen, teinte: TEINTES[k], champion: champion(k), k })), (fam, fille, mere) => { if (!mere) { dire('C’est l’aïeule : elle n’a pas de mère ici.'); fermer(); return; } voirRejeu(fam.k, mere, fille); });
    }
    function cabinet() {
      const f = ouvrir(); f.append(el('h2', '', 'Le cabinet des démarches'));
      const tous = [];
      for (let k = 0; k < 2; k++) for (const cle in E.L[k].archive) tous.push({ k, i: E.L[k].archive[cle].individu });
      if (!tous.length) { f.append(el('p', 'mc-doux', 'Il se remplira dès la première génération.')); return; }
      const t = trouvaille(); if (t) { const d = el('div', 'mc-trouvaille'); d.append(el('div', '', 'À ne pas manquer : « ' + t.i.allure.nom + ' » (' + E.noms[t.k] + ')'), el('div', 'mc-doux', 'Elle n’est pas la plus rapide, mais ' + t.phrase + '.')); f.append(d); }
      const minis = [], p = W < 700;
      for (let k = 0; k < 2; k++) {
        const h = el('h2', '', E.noms[k]); h.style.color = ML.arbre.couleurs[TEINTES[k]]; const ligne = el('div', 'mc-ligne'); ligne.style.setProperty('--c', ML.arbre.couleurs[TEINTES[k]]); f.append(h, ligne);
        for (const q of tous.filter((q) => q.k === k).sort((a, b) => b.i.note - a.i.note).slice(0, 8)) {
          const i = q.i, b = bouton('', () => { E.L[k].choisir([i.id]); garder(); fermer(); aller('familles'); const c = coureurs[k]; poser([0, 1].map((n) => ({ plan: E.L[n].plan, commande: n === k ? i.commande : commandeDe(n), z: n ? -ECART : 0, teinte: TEINTES[n] }))); void c; dire('« ' + i.allure.nom + ' » est remise en lice : les prochains petits ' + E.noms[k].replace(/^Les /, '') + ' seront les siens.', 7); ctx.actualiser(); }, 'mc-carte' + (t && t.i === i ? ' oui' : '')); b.dataset.ind = i.id;
          const c = ML.mini.toile(E.L[k].plan, p ? 72 : 130, p ? 62 : 94, { teinte: TEINTES[k], t0: Math.random() * 4, film: ML.mini.enregistrer(E.L[k].plan, i.commande, { duree: 9, parTranches: true }) }); minis.push(c);
          b.append(c, el('b', '', i.allure.nom), el('span', '', cm(i.mesures.distance) + ' · gén. ' + i.gen)); ligne.append(b);
        }
      }
      f.append(el('p', 'mc-doux', 'Touche une démarche pour la remettre en lice.'));
      animation = ML.mini.animer(minis);
    }
    // l'invention que le classement aurait laissée passer : mesurée, jamais inventée
    function trouvaille() {
      const traits = [
        { v: (m) => m.releves, min: 2, phrase: (m) => 'elle sait se relever : ' + m.releves + ' fois en douze secondes' },
        { v: (m) => m.tenueMax, min: 2, phrase: (m) => 'elle tient debout ' + m.tenueMax.toFixed(1).replace('.', ',') + ' secondes d’affilée' },
        { v: (m) => m.air / m.duree, min: 0.08, phrase: (m) => 'elle décolle vraiment : ' + (m.air).toFixed(1).replace('.', ',') + ' secondes en l’air' },
        { v: (m) => Math.abs(m.rotation) / 6.283, min: 1, phrase: (m) => 'elle tourne sur elle-même, ' + Math.round(Math.abs(m.rotation) / 6.283) + ' tour(s) entiers' },
        { v: (m) => m.hautMax, min: 1.15, phrase: () => 'elle se hisse plus haut que toutes les autres' },
      ];
      let best = null;
      for (const t of traits) for (let k = 0; k < 2; k++) for (const cle in E.L[k].archive) {
        const i = E.L[k].archive[cle].individu, r = champion(k); if (!r || i === r || !i.mesures || i.note > r.note * 0.9) continue;
        const v = t.v(i.mesures), rv = t.v(r.mesures); if (v < t.min || v <= rv) continue;
        const gain = v / Math.max(t.min * 0.5, rv); if (!best || gain > best.gain) best = { k, i, gain, phrase: t.phrase(i.mesures) };
      }
      return best;
    }
    function depart() {
      const f = ouvrir(); f.append(el('h2', '', 'Qui va se diviser en deux ?'));
      const ligne = el('div', 'mc-ligne'), liste = [];
      for (const p of ML.pensionnaires) liste.push({ nom: p.nom, plan: p.plan, commande: (p.etapes && (p.id === 'galet' ? p.etapes.ouverture || p.etapes.premiere[0] : p.etapes.premiere[0])) || ML.commande.neuve(p.plan, 5) });
      for (const fa of ctx.memoire.familles || []) { if (fa.cousines || !fa.plan || !fa.ids) continue; const r = (fa.gardes || []).find((i) => i.id === fa.ids.record); if (r) liste.push({ nom: fa.nom || fa.plan.nom, plan: fa.plan, commande: r.commande, favorite: true }); }
      for (const c of ctx.memoire.creatures || []) { const plan = c.plan || c; if (plan && plan.pieces) liste.push({ nom: plan.nom || 'Ta créature', plan, commande: c.commande || ML.commande.neuve(plan, ML.graineDe(plan.id || plan.nom || 'x')), favorite: true }); }
      liste.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0));
      for (const o of liste.slice(0, 20)) { const b = bouton('', () => { arreter(); E = nouveau({ nom: o.nom, plan: o.plan, commande: o.commande }); aller('jumeaux'); intro(); }, 'mc-carte'); const c = ML.vignette(o.plan, W < 700 ? 72 : 96, { large: W < 700 ? 92 : 124 }); b.append(c, el('b', '', o.nom)); if (o.favorite) b.append(el('span', '', 'à toi')); ligne.append(b); }
      f.append(ligne);
    }
    const intro = () => dire('Deux cousines exactement pareilles. Même élan, même chute, au même instant.', 9);

    // ——————————————————————————————— le moment où tout bascule
    function voirRejeu(k, mere, fille) {
      fermer(); tapis(false); phase = 'rejeu'; vitesse = 0.35; pause = false; seule = 1;
      const L = E.L[k], ch = ML.arbre.changements(L.plan, mere.commande, fille.commande), genou = ch.find((c) => /genou/.test(c.nom) && c.force > 0.03) || ch[0];
      rejeu = { k, mere, fille, ch, lien: genou && genou.lien, rendu: false, superposer: false, contacts: false, liste: false };
      lancerRejeu(); panneau(); cadrer(true); ctx.actualiser(); chips();
    }
    const commandeFille = () => { if (!rejeu.rendu) return rejeu.fille.commande; const c = ML.copie(rejeu.fille.commande); c.liens[rejeu.lien] = ML.copie(rejeu.mere.commande.liens[rejeu.lien]); return c; };
    function lancerRejeu() {
      const L = E.L[rejeu.k];
      poser([{ plan: L.plan, commande: rejeu.mere.commande, z: -ECART, teinte: 'creme', index: rejeu.k * 5, terrain: L.terrain }, { plan: L.plan, commande: commandeFille(), z: 0, teinte: TEINTES[rejeu.k], index: rejeu.k * 5, terrain: L.terrain }]);
      coureurs[0].f.visible = !rejeu.superposer;
    }
    const mesurer = (c) => ML.essayer(E.L[rejeu.k].plan, c, { duree: 12, terrain: E.L[rejeu.k].terrain }).mesures.distance;
    function panneau() {
      const r = rejeu; haut.hidden = false; haut.replaceChildren();
      const dm = mesurer(r.mere.commande), df = mesurer(r.fille.commande), dr = r.rendu ? mesurer(commandeFille()) : null, nom = (ML.arbre.changements(E.L[r.k].plan, r.mere.commande, r.fille.commande).find((c) => c.lien === r.lien) || {}).nom || 'le réglage';
      r.mesures = { mere: dm, fille: df, retouchee: dr };
      haut.append(el('div', 'mc-titre', r.rendu ? 'Avec ' + nom + ' de sa mère : ' + cm(dr) + ' au lieu de ' + cm(df) : 'La mère (au fond) ' + cm(dm) + ' · la fille (devant) ' + cm(df) + ' en 12 s'));
      const l = el('div', 'mc-ligne');
      const bascule = (texte, cle, faire) => { const b = bouton(texte, () => { r[cle] = !r[cle]; if (faire) faire(); else panneau(); }, r[cle] ? 'oui' : ''); b.dataset.r = cle; return b; };
      l.append(bascule('Superposer', 'superposer'));
      if (r.lien) { const b = bouton(r.rendu ? 'Lui rendre le sien' : 'Rends-lui ' + nom + ' de sa mère', () => { r.rendu = !r.rendu; lancerRejeu(); panneau(); cadrer(true); }, r.rendu ? 'oui' : ''); b.dataset.r = 'rendu'; l.append(b); }
      l.append(bascule('Ce qui a changé', 'liste'));
      haut.append(l);
      if (r.liste) {
        const t = el('div', 'mc-ligne'); const c = ML.arbre.cadence(r.mere.commande, r.fille.commande); if (c) t.append(el('div', 'mc-titre', c + ' ·'));
        t.append(bascule('Les contacts', 'contacts'));
        for (const q of r.ch) t.append(bouton(q.nom + ' : ' + q.mot, () => { r.lien = q.lien; if (r.rendu) lancerRejeu(); panneau(); }, q.lien === r.lien ? 'oui' : ''));
        haut.append(t, el('div', 'mc-titre', 'Touche une articulation, puis rends-la à sa fille.'));
      }
    }
    function image_(dir) { // image par image (1/30 s), en avant comme en arrière : on recalcule depuis le départ
      pause = true; const n = Math.max(0, Math.round(T * 30) + dir);
      if (dir < 0) { lancerRejeu(); }
      T = n / 30; avancer(T, dir > 0); ctx.actualiser();
    }

    // ——— silhouettes de la mère et points de contact, dessinés par-dessus
    const V = { v: null };
    function projeter(x, y, z) { V.v = V.v || new S.THREE.Vector3(); V.v.set(x, y, z).project(S.cam); return [(V.v.x + 1) / 2 * W, (1 - V.v.y) / 2 * H]; }
    function calque() {
      const x = dessus.getContext('2d'), k = Math.min(2, g.devicePixelRatio || 1);
      if (dessus.width !== Math.round(W * k) || dessus.height !== Math.round(H * k)) { dessus.width = Math.round(W * k); dessus.height = Math.round(H * k); }
      x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
      if (phase !== 'rejeu' || !rejeu || !coureurs.length) return;
      if (rejeu.superposer) {
        const c = coureurs[0], al = c.al == null ? 1 : c.al;
        x.lineWidth = 2; x.setLineDash([6, 4]); x.strokeStyle = 'rgba(255,240,205,.95)'; x.fillStyle = 'rgba(255,230,180,.13)';
        c.plan.pieces.forEach((p, i) => {
          const a0 = c.A.precedentes[3 * i + 2], a = a0 + (c.A.poses[3 * i + 2] - a0) * al, px = c.A.precedentes[3 * i] + (c.A.poses[3 * i] - c.A.precedentes[3 * i]) * al, py = c.A.precedentes[3 * i + 1] + (c.A.poses[3 * i + 1] - c.A.precedentes[3 * i + 1]) * al, co = Math.cos(a), si = Math.sin(a);
          x.beginPath(); ML.plan.contour(p).forEach(([u, v], n) => { const q = projeter(px + co * u - si * v, py + si * u + co * v, (p.cote || 0) * 1.2 + 1.6); if (n) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.fill(); x.stroke();
        });
        x.setLineDash([]);
      }
      if (rejeu.contacts) coureurs.forEach((c, n) => {
        if (n === 0 && rejeu.superposer) return;
        x.strokeStyle = n ? ML.arbre.couleurs[TEINTES[rejeu.k]] : '#ffe9bc'; x.lineWidth = 2.5;
        for (const q of c.M.contacts) { if (!q.acteur) continue; const e = projeter(q.x, q.y, c.z + 1.6), r = 5 + Math.min(16, Math.sqrt(Math.max(0, q.impulsion)) * 14); x.beginPath(); x.ellipse(e[0], e[1], r, r * 0.45, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(e[0], e[1]); x.lineTo(e[0], e[1] + 3); x.stroke(); }
      });
    }

    // ——————————————————————————————— les noms et les mesures
    function chips() {
      noms.replaceChildren();
      if (phase === 'rejeu' || !E) return;
      if (phase === 'jumeaux') { noms.append(el('div', 'mc-gen', 'Deux jumelles · ' + E.origine.nom)); return; }
      for (let k = 0; k < 2; k++) {
        const b = bouton('', () => renommer(k), 'mc-nom' + (seule === k ? ' seule' : '')); b.style.setProperty('--c', ML.arbre.couleurs[TEINTES[k]]); b.title = 'Renommer';
        const n = el('b', '', E.noms[k]), s = el('span'); s.dataset.k = k; b.append(el('i'), n, s); noms.append(b);
      }
      noms.append(el('div', 'mc-gen', 'génération ' + E.L[0].gen + (phase === 'tapis' ? ' · sur le tapis' + (E.Lt ? ', ' + E.Lt[0].gen + ' de plus' : '') : ' · parquet') + (E.mode === 'choisir' ? ' · je choisis' : '')));
    }
    function mesuresDirectes() {
      for (const s of noms.querySelectorAll('span[data-k]')) { const c = coureurs[+s.dataset.k]; if (!c) continue; const L = phase === 'tapis' && E.Lt ? E.Lt[+s.dataset.k] : E.L[+s.dataset.k]; const t = cm(c.A.mesures.distance), a = L.record && L.record.allure ? ' · ' + L.record.allure.nom : ''; if (s.dataset.t !== t + a) { s.dataset.t = t + a; s.replaceChildren(t, el('em', '', a)); s.lastChild.style.fontStyle = 'normal'; } }
    }
    function renommer(k) {
      const f = ouvrir('bas'); f.append(el('h2', '', 'Comment s’appelle cette famille ?'));
      const i = el('input'); i.value = E.noms[k]; i.maxLength = 24; i.style.cssText = 'font:inherit;min-height:44px;border-radius:12px;border:1px solid #d9b98a;background:#fff4e0;color:#2a1608;padding:4px 12px;width:min(320px,90%);display:block;margin:0 auto 8px';
      const autre = E.noms[1 - k];
      const ok = () => { let n = i.value.trim() || E.noms[k]; if (n === autre) n += ' bis'; const l = ctx.memoire.familles; const j = l.findIndex((q) => q.cousines && q.nom === E.noms[k]); if (j >= 0) l.splice(j, 1); E.noms[k] = n; if (E.L[k]) E.L[k].nom = n; garder(); fermer(); chips(); };
      i.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
      const l = el('div', 'mc-ligne'); l.append(bouton('C’est leur nom', ok), bouton(E.seules[k] ? 'Je la choisis à nouveau' : 'N’écouter qu’elle', () => { if (E.seules[k]) { E.seules[k] = false; garder(); } else seule = seule === k ? -1 : k; fermer(); chips(); }));
      f.append(i, l);
    }

    // ——————————————————————————————— la vue
    return {
      entrer(donnees) {
        actif = true;
        if (donnees && donnees.plan) { E = nouveau({ nom: donnees.nom || donnees.plan.nom, plan: donnees.plan, commande: donnees.commande || ML.commande.neuve(donnees.plan, ML.graineDe(donnees.plan.id || 'x')) }); aller('jumeaux'); intro(); return; }
        if (!E) E = reprendre();
        if (E && E.L[0]) aller('familles'); else { E = E || nouveau(); aller('jumeaux'); intro(); }
        if (donnees && donnees.demo) demo();
      },
      sortir() { actif = false; arreter(); fermer(); garder(); retirer(); tapis(false); if (tapisMaillage) S.monde.remove(tapisMaillage); haut.hidden = true; rejeu = null; const x = dessus.getContext('2d'); x.clearRect(0, 0, dessus.width, dessus.height); dire(''); S.camera({ vite: 3.2 }); },
      taille(l, h) { W = l; H = h; if (actif && coureurs.length) cadrer(true); },
      image(t, dt) {
        if (!coureurs.length) return;
        const pret = coureurs.every((c) => c.f.pret);           // le départ attend les images : les deux partent ensemble
        const masque = !feuille.hidden && !feuille.classList.contains('haut') && !feuille.classList.contains('bas');
        const court = phase !== 'rejeu';
        const D = phase === 'rejeu' ? 12 : phase === 'jumeaux' ? 13 : DUREE;
        if (pret && !pause && !masque) {
          if (T >= D) { fini += dt; if (fini > (phase === 'rejeu' ? 2.5 : 4)) rejouer(), rejeu && (coureurs[0].f.visible = !rejeu.superposer); else if (court && fini - dt <= 0 && phase !== 'jumeaux') dire('Après ' + D + ' secondes : ' + E.noms[0] + ' ' + cm(coureurs[0].A.mesures.distance) + ', ' + E.noms[1] + ' ' + cm(coureurs[1].A.mesures.distance) + '.', 4); }
          else { T = Math.min(D, T + Math.min(dt, 0.06) * vitesse); avancer(T, true); }
        }
        const al = borne(T / ML.pasFixe - Math.floor(T / ML.pasFixe + 1e-6), 0, 1);
        for (const c of coureurs) c.al = pause || T >= D ? 1 : al;
        dessinerCoureurs(pause || T >= D ? 1 : al);
        cadrer(false, Math.min(dt, 0.1)); mesuresDirectes(); calque();
      },
      pointeur(type, e, x, y) {
        if (type !== 'bas') return;
        if (!feuille.hidden) { fermer(); return; }
        const t = S.toucher(x, y);
        let k = t ? coureurs.findIndex((c) => c.f === t.figurine) : -1;
        if (k < 0) return;
        coureurs[k].f.regard.cligne();
        if (phase === 'familles' || phase === 'tapis') { seule = seule === k ? -1 : k; chips(); dire(seule < 0 ? 'On écoute les deux.' : 'On n’écoute que les pas de ' + E.noms[k] + '.', 3); }
      },
      actions() {
        if (!E) return [];
        const a = (id, nom, faire, o) => Object.assign({ id, nom, faire }, o || {});
        if (phase === 'jumeaux') return [
          a('separer', 'Séparer les familles', () => { separerFamilles(); garder(); aller('familles'); dire('Elles ne se verront plus. Chacune aura ses petits, et ses hasards.', 4); evoluer(10); }),
          a('revoir', 'Revoir la chute', () => rejouer()),
          a('choisir-depart', 'D’autres jumelles', depart),
          ...(ML.acquis && ML.acquis.cousines ? [a('celebres', 'Les cousines célèbres', () => demo())] : [])];
        if (phase === 'rejeu') return [
          a('pause', pause ? 'Reprendre' : 'Pause', () => { pause = !pause; }),
          a('arriere', 'Image −', () => image_(-1)),
          a('avant', 'Image +', () => image_(1)),
          a('ralenti', 'Ralenti', () => { vitesse = vitesse < 1 ? 1 : 0.35; pause = false; }, { actif: vitesse < 1 }),
          a('retour', 'Retour', () => { aller('familles'); arbre(); })];
        if (phase === 'tapis') return [
          calcul ? a('stop', 'Arrêter', () => { arreter(); aller('tapis'); }, { actif: true }) : a('adapter', 'S’y adapter (10 gén.)', () => evoluer(10)),
          a('revoir', 'Rejouer', () => rejouer()),
          a('parquet', 'Retour au parquet', () => {
            arreter(); if (!E.Lt || !E.Lt[0].record) { aller('familles'); return; }
            const d = [0, 1].map((k) => ({ a: champion(k) ? champion(k).mesures.distance : 0, b: ML.essayer(E.L[k].plan, E.Lt[k].record.commande, { duree: 12 }).mesures.distance }));
            aller('familles'); poser([0, 1].map((k) => ({ plan: E.L[k].plan, commande: E.Lt[k].record.commande, z: k ? -ECART : 0, teinte: TEINTES[k] })));
            dire('Après le tapis, sur le parquet, en 12 secondes : ' + [0, 1].map((k) => E.noms[k] + ' ' + cm(d[k].b) + ' (avant ' + cm(d[k].a) + ')').join(' ; ') + '. Les anciens records restent les leurs.', 12);
          })];
        const c = calcul ? a('stop', 'Arrêter', () => { arreter(); garder(); aller('familles'); }, { actif: true })
          : E.mode === 'choisir' ? a('generation', 'Une génération', () => evoluer(1)) : a('generations', '10 générations', () => evoluer(10));
        return [c,
          E.mode === 'choisir' ? a('mode', 'Laissons faire', () => { E.mode = 'libre'; E.L.forEach((L) => L.choisir(null)); garder(); chips(); dire('Même but, même budget, des hasards séparés.'); }) : a('mode', 'Je choisis', () => { E.mode = 'choisir'; E.seules = [false, false]; garder(); chips(); if (E.L[0].individus.length && !calcul) choisir(0); else dire('Après chaque génération, tu pourras désigner les parents.'); }),
          a('arbre', 'L’arbre', () => arbre()),
          a('cabinet', 'Les démarches', () => cabinet()),
          E.mode === 'choisir' ? a('revenir', 'Revenir en arrière', revenir, { gris: !E.avant.length }) : a('tapis', 'Le tapis', () => { arreter(); aller('tapis'); dire('Le même corps, la même façon de bouger, un tapis épais. Qu’est-ce qui reste ?', 7); })];
      },
      voir(id) { // pour les essais et l'assemblage
        if (id === 'jumeaux') { E = nouveau(); aller('jumeaux'); intro(); }
        else if (id === 'celebres') demo();
        else if (id === 'arbre') arbre(); else if (id === 'cabinet') cabinet(); else if (id === 'depart') depart(); else if (id === 'tapis') aller('tapis');
        else if (id === 'choisir') { E.mode = 'choisir'; choisir(0); }
        else if (id === 'bascule') { if (!E.L[0]) demo(); const k = 0, ch = ML.arbre.branche(E.L[k], champion(k)), b = ML.arbre.bascules(ch, 1)[0]; if (b) voirRejeu(k, ch[b.k - 1], ch[b.k]); }
      },
      etat: () => ({ phase, gen: E && E.L[0] && E.L.map((L) => L.gen), rec: E && E.L[0] && E.L.map((L) => L.record && +L.record.note.toFixed(2)), x: coureurs.map((c) => +c.A.mesures.distance.toFixed(2)), T: +T.toFixed(2), rejeu: rejeu && rejeu.mesures, calcul: !!calcul }),
    };
  }
  ML.vues = ML.vues || {};
  ML.vues.cousines = { id: 'cousines', nom: 'Les cousines', creer };
})(typeof window !== 'undefined' ? window : globalThis);
